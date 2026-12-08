// File: src/pages/OrderDetailPage.tsx
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ArrowLeftIcon,
  CheckIcon,
  PackageIcon,
  StarIcon,
} from "../components/ui/Icons";
import { Textarea } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { LoadingState } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import {
  formatDateTime,
  formatPaymentMethodLabel,
  formatPrice,
  formatShippingStatusLabel,
  getPrimaryThumbnailUrl,
} from "../lib/formatters";
import {
  createOrderReview,
  fetchItemDetail,
  fetchOrderDetail,
  updateOrderStatus,
} from "../lib/commerceApi";
import type { ItemDetail, OrderDetail } from "../types/api";
import "./OrderDetailPage.css";
import "./OrderAgentBadge.css";

const STEPS = [
  { key: "pending_shipment", label: "発送待ち" },
  { key: "shipped", label: "発送済み" },
  { key: "completed", label: "取引完了" },
] as const;

function getStepIndex(status: OrderDetail["shippingStatus"]): number {
  switch (status) {
    case "pending_shipment":
      return 0;
    case "shipped":
    case "delivered":
      return 1;
    case "completed":
      return 2;
    case "cancelled":
      return -1;
  }
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { user, refreshMe } = useAuth();
  const { showToast } = useUiActions();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [fallbackItem, setFallbackItem] = useState<ItemDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [confirmModal, setConfirmModal] = useState<
    "complete" | "cancel" | null
  >(null);

  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittedLocalReview, setSubmittedLocalReview] = useState(false);

  const loadOrder = useCallback(
    async (signal?: AbortSignal) => {
      if (!orderId) {
        setErrorMessage("取引IDが指定されていません。");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      try {
        const detail = await fetchOrderDetail(orderId, signal);
        setOrder(detail);

        if (!detail.itemTitle && !detail.item?.title && detail.itemId) {
          try {
            const itemDetail = await fetchItemDetail(detail.itemId, signal);
            setFallbackItem(itemDetail);
          } catch {
            setFallbackItem(null);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "取引詳細の読み込みに失敗しました。",
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [orderId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOrder(controller.signal);
    return () => controller.abort();
  }, [loadOrder]);

  if (isLoading) {
    return <LoadingState message="取引情報を読み込んでいます..." />;
  }

  if (errorMessage || !order || !user) {
    return (
      <section className="item-detail-error">
        <h1 className="item-detail-error__title">取引を表示できません</h1>
        <p className="item-detail-error__desc">
          {errorMessage ?? "対象の取引が見つかりませんでした。"}
        </p>
        <Link to="/orders">
          <Button variant="secondary" size="sm">
            取引一覧へ戻る
          </Button>
        </Link>
      </section>
    );
  }

  const isSeller = user.id === order.sellerId;
  const isBuyer = user.id === order.buyerId;
  const currentStep = getStepIndex(order.shippingStatus);

  const itemTitle =
    order.itemTitle ??
    order.item?.title ??
    fallbackItem?.title ??
    "取引商品";
  const itemThumb =
    order.itemThumbnailUrl ??
    order.item?.thumbnailUrl ??
    (fallbackItem ? getPrimaryThumbnailUrl(fallbackItem) : null);

  const existingReviews = order.reviews ?? [];
  const hasMyReview =
    submittedLocalReview ||
    Boolean(order.hasReviewed) ||
    existingReviews.some((rev) => rev.reviewerId === user.id);

  const handleStatusChange = async (
    nextStatus: "shipped" | "completed" | "cancelled",
  ) => {
    setIsUpdatingStatus(true);
    try {
      const updated = await updateOrderStatus(order.id, {
        status: nextStatus,
      });
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              ...updated,
              shippingStatus: updated?.shippingStatus ?? nextStatus,
            }
          : prev,
      );
      setConfirmModal(null);

      if (nextStatus === "completed" || nextStatus === "cancelled") {
        await refreshMe();
      }

      const labelMap = {
        shipped: "発送を通知しました。",
        completed: "受取を完了し、取引を終了しました。",
        cancelled: "取引をキャンセルしました。",
      };
      showToast(labelMap[nextStatus], "success");
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "ステータスの更新に失敗しました。",
        "danger",
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleSubmitReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setReviewError(null);
    setIsSubmittingReview(true);
    try {
      const created = await createOrderReview(order.id, {
        rating,
        comment: reviewComment.trim() || undefined,
      });
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              hasReviewed: true,
              reviews: [...(prev.reviews ?? []), created],
            }
          : prev,
      );
      setSubmittedLocalReview(true);
      setReviewComment("");
      showToast("評価を送信しました。", "success");
    } catch (err) {
      setReviewError(
        isApiClientError(err) ? err.message : "評価の送信に失敗しました。",
      );
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <div className="order-detail">
      <Link
        to={isSeller ? "/orders?role=seller" : "/orders?role=buyer"}
        className="item-detail-back"
      >
        <ArrowLeftIcon size={15} />
        <span>取引一覧へ戻る</span>
      </Link>

      <header className="order-detail-header">
        <div>
          <h1 className="order-detail-header__title">取引詳細</h1>
          <div className="order-detail-header__id tabular-nums">
            取引ID: {order.id}
          </div>
        </div>
        <div className="order-detail-header__badges">
          {order.purchasedBy === "agent" ? (
            <span className="order-agent-pill">自動購入</span>
          ) : null}
          <span
            className={`order-status-pill ${
              order.shippingStatus === "completed"
                ? "order-status-pill--completed"
                : order.shippingStatus === "cancelled"
                  ? "order-status-pill--cancelled"
                  : ""
            }`}
          >
            {formatShippingStatusLabel(order.shippingStatus)}
          </span>
        </div>
      </header>

      {order.shippingStatus === "cancelled" ? (
        <div className="order-cancelled-bar">
          この取引はキャンセルされました。
        </div>
      ) : (
        <section className="order-stepper" aria-label="取引ステータス">
          {STEPS.map((step, index) => {
            const isDone = currentStep > index;
            const isCurrent = currentStep === index;
            return (
              <div
                key={step.key}
                className={`order-step ${
                  isDone
                    ? "order-step--done"
                    : isCurrent
                      ? "order-step--current"
                      : ""
                }`}
              >
                <span className="order-step__circle tabular-nums">
                  {isDone ? <CheckIcon size={13} /> : index + 1}
                </span>
                <span>{step.label}</span>
              </div>
            );
          })}
        </section>
      )}

      {(isSeller && order.shippingStatus === "pending_shipment") ||
      (isBuyer &&
        (order.shippingStatus === "shipped" ||
          order.shippingStatus === "delivered")) ? (
        <section className="order-card">
          <h2 className="order-card__title">次のアクション</h2>
          <div className="order-action-row">
            {isSeller && order.shippingStatus === "pending_shipment" ? (
              <>
                <Button
                  variant="primary"
                  isLoading={isUpdatingStatus}
                  onClick={() => void handleStatusChange("shipped")}
                >
                  発送を通知する
                </Button>
                <Button
                  variant="danger"
                  disabled={isUpdatingStatus}
                  onClick={() => setConfirmModal("cancel")}
                >
                  取引をキャンセル
                </Button>
              </>
            ) : null}

            {isBuyer &&
            (order.shippingStatus === "shipped" ||
              order.shippingStatus === "delivered") ? (
              <Button
                variant="primary"
                isLoading={isUpdatingStatus}
                onClick={() => setConfirmModal("complete")}
              >
                受取完了・取引を終了する
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="order-card">
        <h2 className="order-card__title">取引商品</h2>
        <div className="checkout-item-row">
          <div className="checkout-item-thumb">
            {itemThumb ? (
              <img src={itemThumb} alt={itemTitle} />
            ) : (
              <PackageIcon size={20} />
            )}
          </div>
          <div>
            <Link to={`/items/${order.itemId}`} className="checkout-item-title">
              {itemTitle}
            </Link>
            <div className="checkout-item-meta">
              あなたの立場: {isSeller ? "出品者" : "購入者"}
            </div>
            <div className="checkout-item-price tabular-nums">
              {formatPrice(order.itemPrice)}
            </div>
          </div>
        </div>
      </section>

      <section className="order-card">
        <h2 className="order-card__title">決済内訳・配送先</h2>
        <dl className="order-dl">
          <dt>商品価格</dt>
          <dd className="tabular-nums">{formatPrice(order.itemPrice)}</dd>

          {order.discountAmount > 0 ? (
            <>
              <dt>割引額</dt>
              <dd className="tabular-nums">
                -{formatPrice(order.discountAmount)}
              </dd>
            </>
          ) : null}

          <dt>利用ポイント</dt>
          <dd className="tabular-nums">
            {order.pointsUsed.toLocaleString("ja-JP")} pt
          </dd>

          <dt>支払い合計</dt>
          <dd className="tabular-nums">{formatPrice(order.totalPaidAmount)}</dd>

          <dt>支払い手段</dt>
          <dd>{formatPaymentMethodLabel(order.paymentMethod)}</dd>

          {order.purchasedBy === "agent" ? (
            <>
              <dt>購入経路</dt>
              <dd>自動購入</dd>
            </>
          ) : null}

          {isSeller ? (
            <>
              <dt>販売手数料</dt>
              <dd className="tabular-nums">
                {formatPrice(order.platformFeeAmount)}
              </dd>

              <dt>受取売上</dt>
              <dd className="tabular-nums">
                {formatPrice(order.sellerPayoutAmount)}
              </dd>
            </>
          ) : null}

          <dt>配送先</dt>
          <dd className="tabular-nums">
            {order.shippingAddressSnapshot?.postalCode ||
            order.shippingAddressSnapshot?.address
              ? `〒${order.shippingAddressSnapshot.postalCode ?? ""} ${order.shippingAddressSnapshot.address ?? ""}`.trim()
              : "未登録"}
          </dd>

          <dt>購入日時</dt>
          <dd className="tabular-nums">{formatDateTime(order.createdAt)}</dd>

          {order.shippedAt ? (
            <>
              <dt>発送日時</dt>
              <dd className="tabular-nums">{formatDateTime(order.shippedAt)}</dd>
            </>
          ) : null}

          {order.completedAt ? (
            <>
              <dt>完了日時</dt>
              <dd className="tabular-nums">
                {formatDateTime(order.completedAt)}
              </dd>
            </>
          ) : null}
        </dl>
      </section>

      {order.shippingStatus === "completed" ? (
        <section className="order-card">
          <h2 className="order-card__title">取引の評価</h2>

          {!hasMyReview ? (
            <form
              className="review-form"
              onSubmit={handleSubmitReview}
              noValidate
            >
              {reviewError ? (
                <div className="checkout-warning" role="alert">
                  {reviewError}
                </div>
              ) : null}

              <div>
                <div className="review-stars" role="radiogroup" aria-label="評価段階">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={`${value}点`}
                      className={`review-star-btn ${
                        value <= rating ? "review-star-btn--active" : ""
                      }`}
                      onClick={() => setRating(value)}
                    >
                      <StarIcon size={17} filled={value <= rating} />
                    </button>
                  ))}
                  <span className="review-rating-text tabular-nums">
                    {rating} / 5
                  </span>
                </div>
              </div>

              <Textarea
                label="評価コメント"
                optionalLabel="任意"
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder="取引の感想を記入してください。"
              />

              <div>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSubmittingReview}
                >
                  評価を送信する
                </Button>
              </div>
            </form>
          ) : (
            <p className="checkout-note">あなたの評価は送信済みです。</p>
          )}

          {existingReviews.length > 0 ? (
            <div className="review-list">
              {existingReviews.map((review) => (
                <div key={review.id} className="review-item">
                  <div className="review-item__head">
                    <span className="review-item__score tabular-nums">
                      <StarIcon size={13} filled />
                      <span>{review.rating} / 5</span>
                      <span>
                        （{review.reviewerId === user.id ? "あなたの評価" : "取引相手の評価"}）
                      </span>
                    </span>
                    <span className="tabular-nums">
                      {formatDateTime(review.createdAt)}
                    </span>
                  </div>
                  {review.comment ? (
                    <p className="review-item__comment">{review.comment}</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <Modal
        isOpen={confirmModal === "complete"}
        title="受取完了の確認"
        onClose={() => setConfirmModal(null)}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmModal(null)}
            >
              キャンセル
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isUpdatingStatus}
              onClick={() => void handleStatusChange("completed")}
            >
              受取を完了する
            </Button>
          </>
        }
      >
        商品を受け取り、取引を完了します。完了後は相互評価を送信できるようになります。
      </Modal>

      <Modal
        isOpen={confirmModal === "cancel"}
        title="取引キャンセルの確認"
        onClose={() => setConfirmModal(null)}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmModal(null)}
            >
              戻る
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isUpdatingStatus}
              onClick={() => void handleStatusChange("cancelled")}
            >
              キャンセルする
            </Button>
          </>
        }
      >
        この取引をキャンセルします。よろしいですか。
      </Modal>
    </div>
  );
}