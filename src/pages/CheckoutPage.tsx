// File: src/pages/CheckoutPage.tsx
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { ArrowLeftIcon, ImageIcon } from "../components/ui/Icons";
import { Input } from "../components/ui/Input";
import { LoadingState } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { apiClient, isApiClientError } from "../lib/apiClient";
import {
  formatConditionLabel,
  formatDateTime,
  formatPrice,
  getEffectivePrice,
  getPrimaryThumbnailUrl,
} from "../lib/formatters";
import { createOrder, fetchItemDetail } from "../lib/phase2Api";
import { useZipcodeAutofill } from "../lib/zipcode";
import { fetchNegotiationMessages } from "../lib/phase3Api";
import { previewOrder } from "../lib/phase6Api";
import type {
  ItemDetail,
  NegotiationThreadDetail,
  OrderPreviewResponse,
  PaymentMethod,
} from "../types/api";
import "./CheckoutPage.css";

export function CheckoutPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const [searchParams] = useSearchParams();
  const negotiationThreadId = searchParams.get("negotiationThreadId") ?? "";

  const { user, refreshMe } = useAuth();
  const { showToast } = useUiActions();
  const navigate = useNavigate();

  const [item, setItem] = useState<ItemDetail | null>(null);
  const [agreedThread, setAgreedThread] =
    useState<NegotiationThreadDetail | null>(null);
  const [negotiationWarning, setNegotiationWarning] = useState<string | null>(
    null,
  );
  const [preview, setPreview] = useState<OrderPreviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("wallet_balance");
  const [pointsInput, setPointsInput] = useState("0");
  const [postalCode, setPostalCode] = useState(
    user?.privateProfile.postalCode ?? "",
  );
  const [address, setAddress] = useState(user?.privateProfile.address ?? "");
  const handlePostalCodeChange = useZipcodeAutofill({
    setPostalCode,
    address,
    setAddress,
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setPostalCode((prev) => prev || user.privateProfile.postalCode || "");
      setAddress((prev) => prev || user.privateProfile.address || "");
    }
  }, [user]);

  useEffect(() => {
    if (!itemId) {
      setLoadError("商品IDが指定されていません。");
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      setAgreedThread(null);
      setNegotiationWarning(null);
      setPreview(null);

      try {
        const detail = await fetchItemDetail(itemId, controller.signal);
        setItem(detail);

        let validThreadId: string | undefined;
        if (negotiationThreadId) {
          try {
            const threadRes = await fetchNegotiationMessages(
              negotiationThreadId,
              undefined,
              controller.signal,
            );
            const thread = threadRes.thread;
            if (
              thread.itemId === detail.id &&
              thread.status === "agreed" &&
              typeof thread.agreedPrice === "number" &&
              (!user || thread.buyerId === user.id)
            ) {
              setAgreedThread(thread);
              validThreadId = thread.id;
            } else {
              setNegotiationWarning(
                "指定された交渉スレッドの合意価格を適用できませんでした。現在の有効価格で表示しています。",
              );
            }
          } catch {
            setNegotiationWarning(
              "交渉情報の取得に失敗したため、現在の有効価格で表示しています。",
            );
          }
        }

        if (detail.saleStatus === "on_sale" && user && detail.sellerId !== user.id) {
          try {
            const initialPreview = await previewOrder(
              {
                itemId: detail.id,
                pointsToUse: 0,
                ...(validThreadId ? { negotiationThreadId: validThreadId } : {}),
              },
              controller.signal,
            );
            setPreview(initialPreview);
          } catch {
            // プレビュー取得失敗時はローカル計算へフォールバック
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setLoadError(
          isApiClientError(err)
            ? err.message
            : "商品情報の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [itemId, negotiationThreadId, user]);

  // ポイント変更時に Backend プレビューと内訳を同期
  useEffect(() => {
    if (!item || !user || item.saleStatus !== "on_sale" || item.sellerId === user.id) {
      return;
    }

    const rawPoints = Math.max(0, Math.floor(Number(pointsInput) || 0));
    const cappedPoints = Math.min(user.wallet.points, rawPoints);

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      previewOrder(
        {
          itemId: item.id,
          pointsToUse: cappedPoints,
          ...(agreedThread ? { negotiationThreadId: agreedThread.id } : {}),
        },
        controller.signal,
      )
        .then((res) => {
          if (!controller.signal.aborted) {
            setPreview(res);
          }
        })
        .catch(() => {
          // ネットワーク一時エラー時は直前の計算値を維持
        });
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [agreedThread, item, pointsInput, user]);

  if (isLoading) {
    return <LoadingState message="購入手続きを準備しています..." />;
  }

  if (loadError || !item || !user) {
    return (
      <section className="item-detail-error">
        <h1 className="item-detail-error__title">購入手続きを進められません</h1>
        <p className="item-detail-error__desc">
          {loadError ?? "対象の商品が見つかりませんでした。"}
        </p>
        <Link to="/items">
          <Button variant="secondary" size="sm">
            商品一覧へ戻る
          </Button>
        </Link>
      </section>
    );
  }

  const isOwnItem = item.sellerId === user.id;
  const isPurchasable = item.saleStatus === "on_sale" && !isOwnItem;
  const { currentPrice: fallbackEffectivePrice, isOnSale: fallbackIsOnSale } =
    getEffectivePrice(item);

  const hasAgreedPrice =
    agreedThread !== null && typeof agreedThread.agreedPrice === "number";

  const priceSource =
    preview?.priceSource ??
    (hasAgreedPrice
      ? "negotiation"
      : fallbackIsOnSale
        ? "seller_sale"
        : "base");

  const resolvedItemPrice =
    preview?.itemPrice ??
    (hasAgreedPrice ? agreedThread.agreedPrice! : fallbackEffectivePrice);

  const isSellerSaleApplied =
    priceSource === "seller_sale" || Boolean(preview?.isSellerSaleApplied);
  const resolvedSaleEndsAt = preview?.saleEndsAt ?? item.saleEndsAt ?? null;
  const eventDiscountAmount = preview?.discountAmount ?? 0;
  const priceAfterEventDiscount = Math.max(
    0,
    resolvedItemPrice - eventDiscountAmount,
  );

  const maxUsablePoints = Math.min(user.wallet.points, priceAfterEventDiscount);
  const parsedPoints =
    preview?.pointsUsed ??
    Math.max(
      0,
      Math.min(maxUsablePoints, Math.floor(Number(pointsInput) || 0)),
    );

  const totalPayable =
    preview?.totalPaidAmount ??
    Math.max(0, priceAfterEventDiscount - parsedPoints);

  const isBalanceShort =
    paymentMethod === "wallet_balance" && totalPayable > user.wallet.balance;

  const thumbnailUrl = getPrimaryThumbnailUrl(item);
  const mockCard = user.privateProfile.paymentMethodInfo;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!isPurchasable) {
      setSubmitError("この商品は現在購入できません。");
      return;
    }

    if (!postalCode.trim() || !address.trim()) {
      setSubmitError("配送先の郵便番号と住所を入力してください。");
      return;
    }

    if (isBalanceShort) {
      setSubmitError(
        "仮想残高が不足しています。ポイントを利用するか、モックカードを選択してください。",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const addressChanged =
        postalCode.trim() !== (user.privateProfile.postalCode ?? "") ||
        address.trim() !== (user.privateProfile.address ?? "");

      if (addressChanged) {
        setSubmitPhase("配送先情報を保存しています...");
        await apiClient.patch<unknown>("/me/profile", {
          postalCode: postalCode.trim(),
          address: address.trim(),
        });
      }

      setSubmitPhase("注文を確定しています（在庫・割引・ポイントを計算中）...");
      const order = await createOrder({
        itemId: item.id,
        paymentMethod,
        pointsToUse: parsedPoints,
        shippingAddressSnapshot: {
          postalCode: postalCode.trim(),
          address: address.trim(),
          recipientName: user.displayName,
        },
        ...(hasAgreedPrice ? { negotiationThreadId: agreedThread.id } : {}),
        ...(preview?.appliedEventId
          ? { eventId: preview.appliedEventId }
          : {}),
      });

      setSubmitPhase("残高とポイントを更新しています...");
      await refreshMe();
      showToast("購入を確定しました。", "success");
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      setSubmitError(
        isApiClientError(err) ? err.message : "購入処理に失敗しました。",
      );
    } finally {
      setIsSubmitting(false);
      setSubmitPhase(null);
    }
  };

  return (
    <div className="checkout-page">
      <Link to={`/items/${item.id}`} className="item-detail-back">
        <ArrowLeftIcon size={15} />
        <span>商品詳細へ戻る</span>
      </Link>

      <header className="checkout-header">
        <h1 className="checkout-header__title">購入手続き</h1>
      </header>

      {!isPurchasable ? (
        <section className="item-detail-error">
          <h2 className="item-detail-error__title">この商品は購入できません</h2>
          <p className="item-detail-error__desc">
            {isOwnItem
              ? "ご自身が出品した商品は購入できません。"
              : "この商品はすでに売り切れ、または取引中です。"}
          </p>
          <Link to={`/items/${item.id}`}>
            <Button variant="secondary" size="sm">
              商品詳細へ戻る
            </Button>
          </Link>
        </section>
      ) : (
        <form className="checkout-layout" onSubmit={handleSubmit} noValidate>
          <div className="checkout-main">
            {negotiationWarning ? (
              <div className="checkout-warning" role="alert">
                {negotiationWarning}
              </div>
            ) : null}

            <section className="checkout-card">
              <h2 className="checkout-card__title">購入商品</h2>
              <div className="checkout-item-row">
                <div className="checkout-item-thumb">
                  {thumbnailUrl ? (
                    <img src={thumbnailUrl} alt={item.title} />
                  ) : (
                    <ImageIcon size={20} />
                  )}
                </div>
                <div>
                  <div className="checkout-item-title">{item.title}</div>
                  <div className="checkout-item-meta tabular-nums">
                    {formatConditionLabel(item.itemCondition)}
                    {priceSource === "negotiation"
                      ? " ・ 交渉合意価格を優先適用"
                      : isSellerSaleApplied
                        ? ` ・ SALE${resolvedSaleEndsAt ? `（〜 ${formatDateTime(resolvedSaleEndsAt)}）` : ""}`
                        : ""}
                  </div>
                  <div className="checkout-item-price tabular-nums">
                    {formatPrice(resolvedItemPrice)}
                    {resolvedItemPrice < item.basePrice ? (
                      <span className="item-card__strike tabular-nums">
                        {formatPrice(item.basePrice)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            <section className="checkout-card">
              <h2 className="checkout-card__title">お支払い方法</h2>
              <div className="checkout-radio-group">
                <label
                  className={`checkout-radio ${
                    paymentMethod === "wallet_balance"
                      ? "checkout-radio--selected"
                      : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="wallet_balance"
                    checked={paymentMethod === "wallet_balance"}
                    onChange={() => setPaymentMethod("wallet_balance")}
                  />
                  <span>
                    <span className="checkout-radio__label">仮想残高</span>
                    <span className="checkout-radio__sub tabular-nums">
                      現在の残高: {formatPrice(user.wallet.balance)}
                    </span>
                  </span>
                </label>

                <label
                  className={`checkout-radio ${
                    paymentMethod === "mock_card"
                      ? "checkout-radio--selected"
                      : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="mock_card"
                    checked={paymentMethod === "mock_card"}
                    onChange={() => setPaymentMethod("mock_card")}
                  />
                  <span>
                    <span className="checkout-radio__label">
                      モックカード（検証用）
                    </span>
                    <span className="checkout-radio__sub tabular-nums">
                      {mockCard?.last4
                        ? `${mockCard.brand || "CARD"} 末尾 ${mockCard.last4}`
                        : "デモ用の擬似カード決済で確定します"}
                    </span>
                  </span>
                </label>
              </div>
            </section>

            <section className="checkout-card">
              <h2 className="checkout-card__title">ポイント利用</h2>
              <div className="checkout-points-row">
                <Input
                  label="利用ポイント（1 pt = ¥1）"
                  type="number"
                  min={0}
                  max={maxUsablePoints}
                  tabularNums
                  value={pointsInput}
                  onChange={(event) => setPointsInput(event.target.value)}
                  hint={`保有ポイント: ${user.wallet.points.toLocaleString("ja-JP")} pt（最大 ${maxUsablePoints.toLocaleString("ja-JP")} pt）`}
                />
                <Button
                  variant="secondary"
                  size="md"
                  disabled={maxUsablePoints === 0}
                  onClick={() => setPointsInput(String(maxUsablePoints))}
                >
                  すべて使う
                </Button>
              </div>
            </section>

            <section className="checkout-card">
              <h2 className="checkout-card__title">配送先住所</h2>
              <Input
                label="郵便番号"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                tabularNums
                value={postalCode}
                onChange={(event) => handlePostalCodeChange(event.target.value)}
                placeholder="150-0001"
                hint="7桁の数字を入力すると住所を自動入力します"
                required
              />
              <Input
                label="住所"
                type="text"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="東京都渋谷区..."
                required
              />
              <p className="checkout-note">
                マイページの配送先を初期値としています。ここで変更した内容はプロフィールにも反映されます。
              </p>
            </section>
          </div>

          <aside className="checkout-summary">
            <h2 className="checkout-card__title">お支払い内訳</h2>

            <div className="checkout-breakdown">
              {priceSource === "negotiation" ? (
                <>
                  <div className="checkout-breakdown__row">
                    <span>通常価格</span>
                    <span className="tabular-nums">
                      {formatPrice(item.basePrice)}
                    </span>
                  </div>
                  <div className="checkout-breakdown__row">
                    <span>交渉合意価格（優先適用）</span>
                    <span className="tabular-nums">
                      {formatPrice(resolvedItemPrice)}
                    </span>
                  </div>
                </>
              ) : isSellerSaleApplied ? (
                <>
                  <div className="checkout-breakdown__row">
                    <span>通常価格</span>
                    <span className="tabular-nums">
                      {formatPrice(item.basePrice)}
                    </span>
                  </div>
                  <div className="checkout-breakdown__row">
                    <span>出品者セール価格（SALE）</span>
                    <span className="tabular-nums">
                      {formatPrice(resolvedItemPrice)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="checkout-breakdown__row">
                  <span>商品代金</span>
                  <span className="tabular-nums">
                    {formatPrice(resolvedItemPrice)}
                  </span>
                </div>
              )}

              {eventDiscountAmount > 0 ? (
                <div className="checkout-breakdown__row">
                  <span>
                    イベント割引
                    {preview?.appliedEvent?.title
                      ? `（${preview.appliedEvent.title}）`
                      : ""}
                  </span>
                  <span className="tabular-nums">
                    -{formatPrice(eventDiscountAmount)}
                  </span>
                </div>
              ) : null}

              <div className="checkout-breakdown__row">
                <span>ポイント利用</span>
                <span className="tabular-nums">
                  -{formatPrice(parsedPoints)}
                </span>
              </div>

              <div className="checkout-breakdown__total">
                <span>お支払い金額</span>
                <span className="tabular-nums">{formatPrice(totalPayable)}</span>
              </div>

              {typeof preview?.estimatedRewardPoints === "number" &&
              preview.estimatedRewardPoints > 0 ? (
                <div className="checkout-breakdown__row">
                  <span>獲得予定ポイント</span>
                  <span className="tabular-nums">
                    +{preview.estimatedRewardPoints.toLocaleString("ja-JP")} pt
                  </span>
                </div>
              ) : null}
            </div>

            {isBalanceShort ? (
              <div className="checkout-warning" role="alert">
                仮想残高が{" "}
                <span className="tabular-nums">
                  {formatPrice(totalPayable - user.wallet.balance)}
                </span>{" "}
                不足しています。
              </div>
            ) : null}

            {submitError ? (
              <div className="checkout-warning" role="alert">
                {submitError}
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              loadingLabel="購入を確定しています..."
              disabled={isBalanceShort}
            >
              購入を確定する
            </Button>
            {isSubmitting && submitPhase ? (
              <p className="checkout-phase" role="status">
                {submitPhase}
              </p>
            ) : null}
          </aside>
        </form>
      )}
    </div>
  );
}