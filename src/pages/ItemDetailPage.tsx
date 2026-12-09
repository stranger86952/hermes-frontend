// File: src/pages/ItemDetailPage.tsx
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ArrowLeftIcon,
  BookmarkIcon,
  EditIcon,
  HeartIcon,
  ImageIcon,
  MessageIcon,
  RulerIcon,
  StarIcon,
  TagIcon,
  TrashIcon,
} from "../components/ui/Icons";
import { Input, Textarea } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { LoadingState } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import {
  formatConditionLabel,
  formatDateTime,
  formatPrice,
  formatSaleStatusLabel,
  formatVisibilityLabel,
  getEffectivePrice,
} from "../lib/formatters";
import {
  deleteItem,
  fetchCategories,
  fetchItemDetail,
  fetchPublicUser,
  updateItem,
} from "../lib/commerceApi";
import {
  addWishlist,
  createItemComment,
  fetchItemComments,
  likeItem,
  removeWishlist,
  startOrGetNegotiation,
  unlikeItem,
  deleteItemComment,
} from "../lib/socialApi";
import { clearItemSale, setItemSale } from "../lib/supportApi";
import type {
  Category,
  ItemComment,
  ItemDetail,
  ItemVisibility,
  PublicUser,
  SaleStatus,
} from "../types/api";
import { ImageLightbox } from "../components/items/ImageLightbox";
import "./ItemDetailPage.css";

function toLocalDateTimeInputValue(isoOrDate?: string | Date | null): string {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function getDefaultSaleEndsAtInput(): string {
  const sevenDaysLater = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  sevenDaysLater.setMinutes(0, 0, 0);
  return toLocalDateTimeInputValue(sevenDaysLater);
}

export function ItemDetailPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const { user } = useAuth();
  const { showToast, openSizeCompare } = useUiActions();
  const navigate = useNavigate();

  const [item, setItem] = useState<ItemDetail | null>(null);
  const [seller, setSeller] = useState<PublicUser | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isTogglingLike, setIsTogglingLike] = useState(false);
  const [isTogglingWishlist, setIsTogglingWishlist] = useState(false);
  const [isStartingNegotiation, setIsStartingNegotiation] = useState(false);

  const [comments, setComments] = useState<ItemComment[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(true);
  const [commentBody, setCommentBody] = useState("");
  const [confirmingCommentId, setConfirmingCommentId] = useState<
    string | null
  >(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // 出品者セール設定用ステート
  const [isSalePanelOpen, setIsSalePanelOpen] = useState(false);
  const [saleMode, setSaleMode] = useState<"price" | "percent">("price");
  const [salePriceInput, setSalePriceInput] = useState("");
  const [discountPercentInput, setDiscountPercentInput] = useState("10");
  const [saleStartsAtInput, setSaleStartsAtInput] = useState("");
  const [saleEndsAtInput, setSaleEndsAtInput] = useState(() =>
    getDefaultSaleEndsAtInput(),
  );
  const [saleFormError, setSaleFormError] = useState<string | null>(null);
  const [isSavingSale, setIsSavingSale] = useState(false);
  const [isClearingSale, setIsClearingSale] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then(setCategories)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!itemId) {
      setErrorMessage("商品IDが指定されていません。");
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setIsLoadingComments(true);
      setErrorMessage(null);
      setSelectedImageIndex(0);

      try {
        const [detail, commentList] = await Promise.all([
          fetchItemDetail(itemId, controller.signal),
          fetchItemComments(itemId, controller.signal).catch(() => []),
        ]);

        setItem(detail);
        setIsLiked(Boolean(detail.isLiked));
        setLikeCount(detail.likeCount ?? 0);
        setIsWishlisted(Boolean(detail.isWishlisted));
        setComments(commentList);

        if (detail.salePrice && detail.salePrice < detail.basePrice) {
          setSalePriceInput(String(detail.salePrice));
          const pct = Math.max(
            1,
            Math.min(
              99,
              Math.round(
                ((detail.basePrice - detail.salePrice) / detail.basePrice) * 100,
              ),
            ),
          );
          setDiscountPercentInput(String(pct));
          setSaleStartsAtInput(
            detail.saleStartsAt
              ? toLocalDateTimeInputValue(detail.saleStartsAt)
              : "",
          );
          setSaleEndsAtInput(
            detail.saleEndsAt
              ? toLocalDateTimeInputValue(detail.saleEndsAt)
              : getDefaultSaleEndsAtInput(),
          );
        } else {
          setSalePriceInput(
            String(Math.max(1, Math.floor(detail.basePrice * 0.9))),
          );
          setDiscountPercentInput("10");
          setSaleStartsAtInput("");
          setSaleEndsAtInput(getDefaultSaleEndsAtInput());
        }

        if (detail.seller) {
          setSeller(detail.seller);
        } else if (detail.sellerId) {
          try {
            const publicSeller = await fetchPublicUser(
              detail.sellerId,
              controller.signal,
            );
            setSeller(publicSeller);
          } catch {
            setSeller(null);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "商品情報の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsLoadingComments(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [itemId]);

  const sortedImages = useMemo(() => {
    if (!item) {
      return [];
    }
    if (item.images && item.images.length > 0) {
      return [...item.images].sort((a, b) => a.displayOrder - b.displayOrder);
    }
    if (item.thumbnailUrl) {
      return [
        {
          id: "thumb",
          imageUrl: item.thumbnailUrl,
          displayOrder: 0,
          widthPx: null,
          heightPx: null,
        },
      ];
    }
    return [];
  }, [item]);

  const categoryLabel = useMemo(() => {
    if (!item) {
      return "-";
    }
    if (item.categoryName) {
      return item.categoryName;
    }
    const found = categories.find((cat) => cat.id === item.categoryId);
    return found ? found.name : `カテゴリ #${item.categoryId}`;
  }, [categories, item]);

  if (isLoading) {
    return <LoadingState message="商品詳細を読み込んでいます..." />;
  }

  if (errorMessage || !item) {
    return (
      <section className="item-detail-error">
        <h1 className="item-detail-error__title">商品を表示できません</h1>
        <p className="item-detail-error__desc">
          {errorMessage ?? "指定された商品は見つかりませんでした。"}
        </p>
        <Link to="/items">
          <Button variant="secondary" size="sm">
            商品一覧へ戻る
          </Button>
        </Link>
      </section>
    );
  }

  const isOwner = Boolean(user && user.id === item.sellerId);
  const { currentPrice, isOnSale, discountPercent } = getEffectivePrice(item);
  const activeImage = sortedImages[selectedImageIndex] ?? sortedImages[0];
  const canCompareSize =
    [item.widthMm, item.heightMm, item.depthMm].filter(
      (v) => typeof v === "number" && v > 0,
    ).length >= 2;

  const hasScheduledOrActiveSale =
    typeof item.salePrice === "number" &&
    item.salePrice >= 1 &&
    item.salePrice < item.basePrice;

  // セール設定プレビュー計算
  const previewSalePrice = (() => {
    if (saleMode === "price") {
      const parsed = Math.floor(Number(salePriceInput));
      if (!Number.isFinite(parsed) || parsed < 1 || parsed >= item.basePrice) {
        return null;
      }
      return parsed;
    }
    const pct = Math.floor(Number(discountPercentInput));
    if (!Number.isFinite(pct) || pct < 1 || pct > 99) {
      return null;
    }
    const calculated = Math.floor((item.basePrice * (100 - pct)) / 100);
    return calculated >= 1 && calculated < item.basePrice ? calculated : null;
  })();

  const previewDiscountAmount =
    previewSalePrice !== null ? item.basePrice - previewSalePrice : null;
  const previewDiscountPercent =
    previewDiscountAmount !== null
      ? Math.round((previewDiscountAmount / item.basePrice) * 100)
      : null;

  const requireLoginRedirect = (fromPath: string) => {
    navigate("/login", { state: { from: fromPath } });
  };

  const handleToggleLike = async () => {
    if (!user) {
      requireLoginRedirect(`/items/${item.id}`);
      return;
    }
    if (isTogglingLike) {
      return;
    }

    setIsTogglingLike(true);
    try {
      const res = isLiked
        ? await unlikeItem(item.id)
        : await likeItem(item.id);
      const nextLiked =
        typeof res?.isLiked === "boolean" ? res.isLiked : !isLiked;
      setIsLiked(nextLiked);
      setLikeCount(
        typeof res?.likeCount === "number"
          ? res.likeCount
          : Math.max(0, likeCount + (nextLiked ? 1 : -1)),
      );
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "いいねの更新に失敗しました。",
        "danger",
      );
    } finally {
      setIsTogglingLike(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) {
      requireLoginRedirect(`/items/${item.id}`);
      return;
    }
    if (isTogglingWishlist) {
      return;
    }

    setIsTogglingWishlist(true);
    try {
      if (isWishlisted) {
        await removeWishlist(item.id);
        setIsWishlisted(false);
        showToast("ほしい物リストから外しました。");
      } else {
        await addWishlist({ itemId: item.id });
        setIsWishlisted(true);
        showToast("ほしい物リストに保存しました。", "success");
      }
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "ほしい物リストの更新に失敗しました。",
        "danger",
      );
    } finally {
      setIsTogglingWishlist(false);
    }
  };

  const handleStartNegotiation = async () => {
    if (!user) {
      requireLoginRedirect(`/items/${item.id}`);
      return;
    }
    setIsStartingNegotiation(true);
    try {
      const thread = await startOrGetNegotiation(item.id);
      navigate(`/negotiations/${thread.id}`);
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "交渉を開始できませんでした。",
        "danger",
      );
    } finally {
      setIsStartingNegotiation(false);
    }
  };

  const handleSubmitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = commentBody.trim();
    if (!trimmed || isSubmittingComment) {
      return;
    }

    setIsSubmittingComment(true);
    try {
      const created = await createItemComment(item.id, { body: trimmed });
      setComments((prev) => [...prev, created]);
      setCommentBody("");
      showToast("コメントを投稿しました。", "success");
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "コメントの投稿に失敗しました。",
        "danger",
      );
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleToggleVisibility = async () => {
    const nextVisibility = item.visibility === "public" ? "private" : "public";
    setIsTogglingVisibility(true);
    try {
      const updated = await updateItem(item.id, { visibility: nextVisibility });
      setItem((prev) =>
        prev ? { ...prev, ...updated, visibility: nextVisibility } : prev,
      );
      showToast(
        nextVisibility === "public"
          ? "商品を公開に設定しました。"
          : "商品を非公開に設定しました。",
        "success",
      );
    } catch (err) {
      // APIの details に項目別の理由 (例: 画像必須) が入っている場合は、
      // 汎用メッセージではなくそちらを優先して伝える
      const detailMessage =
        isApiClientError(err) && err.details
          ? Object.values(err.details).find((v) => typeof v === "string")
          : undefined;
      showToast(
        typeof detailMessage === "string"
          ? detailMessage
          : isApiClientError(err)
            ? err.message
            : "公開設定の変更に失敗しました。",
        "danger",
      );
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  const handleSaveSale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaleFormError(null);

    if (!saleEndsAtInput) {
      setSaleFormError("セール終了日時を指定してください。");
      return;
    }
    const endDate = new Date(saleEndsAtInput);
    if (Number.isNaN(endDate.getTime()) || endDate.getTime() <= Date.now()) {
      setSaleFormError("セール終了日時は現在より未来の日時を指定してください。");
      return;
    }

    let startIso: string | undefined;
    if (saleStartsAtInput) {
      const startDate = new Date(saleStartsAtInput);
      if (Number.isNaN(startDate.getTime())) {
        setSaleFormError("セール開始日時の形式が正しくありません。");
        return;
      }
      if (startDate.getTime() >= endDate.getTime()) {
        setSaleFormError("セール開始日時は終了日時より前に設定してください。");
        return;
      }
      startIso = startDate.toISOString();
    }

    if (saleMode === "price") {
      const parsedPrice = Math.floor(Number(salePriceInput));
      if (
        !Number.isFinite(parsedPrice) ||
        parsedPrice < 1 ||
        parsedPrice >= item.basePrice
      ) {
        setSaleFormError(
          `セール価格は 1円以上、通常価格（${formatPrice(item.basePrice)}）未満で入力してください。`,
        );
        return;
      }

      setIsSavingSale(true);
      try {
        const updated = await setItemSale(item.id, {
          salePrice: parsedPrice,
          ...(startIso ? { startsAt: startIso } : {}),
          endsAt: endDate.toISOString(),
        });
        setItem((prev) => (prev ? { ...prev, ...updated } : updated));
        setIsSalePanelOpen(false);
        showToast("セール価格を設定しました。", "success");
      } catch (err) {
        setSaleFormError(
          isApiClientError(err)
            ? err.message
            : "セール設定の保存に失敗しました。",
        );
      } finally {
        setIsSavingSale(false);
      }
      return;
    }

    const parsedPercent = Math.floor(Number(discountPercentInput));
    if (
      !Number.isFinite(parsedPercent) ||
      parsedPercent < 1 ||
      parsedPercent > 99
    ) {
      setSaleFormError("割引率は 1%〜99% の整数で入力してください。");
      return;
    }

    setIsSavingSale(true);
    try {
      const updated = await setItemSale(item.id, {
        discountPercent: parsedPercent,
        ...(startIso ? { startsAt: startIso } : {}),
        endsAt: endDate.toISOString(),
      });
      setItem((prev) => (prev ? { ...prev, ...updated } : updated));
      setIsSalePanelOpen(false);
      showToast("セールを設定しました。", "success");
    } catch (err) {
      setSaleFormError(
        isApiClientError(err) ? err.message : "セール設定の保存に失敗しました。",
      );
    } finally {
      setIsSavingSale(false);
    }
  };

  const handleClearSale = async () => {
    setSaleFormError(null);
    setIsClearingSale(true);
    try {
      const updated = await clearItemSale(item.id);
      setItem((prev) =>
        prev
          ? {
              ...prev,
              ...updated,
              salePrice: null,
              saleStartsAt: null,
              saleEndsAt: null,
            }
          : updated,
      );
      setIsSalePanelOpen(false);
      showToast("セールを解除しました。");
    } catch (err) {
      setSaleFormError(
        isApiClientError(err) ? err.message : "セール解除に失敗しました。",
      );
    } finally {
      setIsClearingSale(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteItem(item.id);
      setIsDeleteModalOpen(false);
      showToast("商品を削除しました。");
      navigate("/items?sellerId=me", { replace: true });
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "商品の削除に失敗しました。",
        "danger",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGoToCheckout = () => {
    if (!user) {
      requireLoginRedirect(`/items/${item.id}/checkout`);
      return;
    }
    navigate(`/items/${item.id}/checkout`);
  };

  const handleReportOrContact = () => {
    const target = `/support?category=report_item&itemId=${encodeURIComponent(item.id)}`;
    if (!user) {
      requireLoginRedirect(target);
      return;
    }
    navigate(target);
  };

  const handleOpenSizeCompare = () => {
    openSizeCompare({
      itemId: item.id,
      title: item.title,
      imageUrl: activeImage?.imageUrl ?? item.thumbnailUrl,
      objectBbox: activeImage?.objectBbox ?? null,
      widthMm: item.widthMm ?? null,
      depthMm: item.depthMm ?? null,
      heightMm: item.heightMm ?? null,
    });
  };

  // 表示用ステータスは backend の displayStatus を正とし、無い場合は従来の2軸から導出する
  const displayStatus =
    item.displayStatus ??
    (item.visibility !== "public" ? item.visibility : item.saleStatus);
  const displayStatusLabel =
    displayStatus === "draft" ||
    displayStatus === "private" ||
    displayStatus === "deleted"
      ? formatVisibilityLabel(displayStatus as ItemVisibility)
      : formatSaleStatusLabel(displayStatus as SaleStatus);

  const dimensionParts = [
    item.widthMm ? `幅 ${item.widthMm}` : null,
    item.depthMm ? `奥行 ${item.depthMm}` : null,
    item.heightMm ? `高さ ${item.heightMm}` : null,
  ].filter(Boolean);

  return (
    <div>
      <Link to="/items" className="item-detail-back">
        <ArrowLeftIcon size={15} />
        <span>商品一覧へ戻る</span>
      </Link>

      <div className="item-detail">
        <section className="item-gallery" aria-label="商品画像">
          <div className="item-gallery__main">
            {activeImage ? (
              <img
                src={activeImage.imageUrl}
                alt={item.title}
                className="item-gallery__main-img"
                onClick={() => setIsLightboxOpen(true)}
                title="クリックで拡大表示"
              />
            ) : (
              <div className="item-gallery__empty">
                <ImageIcon size={28} />
                <span>登録された画像はありません</span>
              </div>
            )}
          </div>

          {sortedImages.length > 0 ? (
            <div className="item-gallery__thumbs">
              {sortedImages.map((img, index) => (
                <button
                  key={img.id || img.imageUrl}
                  type="button"
                  className={`item-gallery__thumb ${
                    index === selectedImageIndex
                      ? "item-gallery__thumb--active"
                      : ""
                  }`}
                  onClick={() => setSelectedImageIndex(index)}
                  aria-label={`画像 ${index + 1} を表示`}
                >
                  <img src={img.imageUrl} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </section>

        {isLightboxOpen && sortedImages.length > 0 ? (
          <ImageLightbox
            images={sortedImages}
            initialIndex={selectedImageIndex}
            onClose={() => setIsLightboxOpen(false)}
          />
        ) : null}

        <section className="item-info">
          <div>
            <div className="item-info__badges">
              <Link
                to={`/items?categoryId=${item.categoryId}`}
                className="item-badge item-badge--link"
                title={`${categoryLabel} の商品一覧を見る`}
              >
                {categoryLabel}
              </Link>
              <span
                className={`item-badge ${
                  displayStatus !== "on_sale" ? "item-badge--ink" : ""
                }`}
              >
                {displayStatusLabel}
              </span>
              {isOnSale ? (
                <span className="item-badge tabular-nums">
                  {discountPercent ? `SALE ${discountPercent}% OFF` : "SALE"}
                </span>
              ) : null}
            </div>
            <h1 className="item-info__title">{item.title}</h1>
          </div>

          <div>
            <div className="item-info__price-row">
              <span className="item-info__price tabular-nums">
                {formatPrice(currentPrice)}
              </span>
              {isOnSale ? (
                <span className="item-info__strike tabular-nums">
                  {formatPrice(item.basePrice)}
                </span>
              ) : null}
            </div>
            {isOnSale && item.saleEndsAt ? (
              <p className="item-info__sale-period tabular-nums">
                セール終了予定: {formatDateTime(item.saleEndsAt)}
              </p>
            ) : null}
            {isOwner && !isOnSale && hasScheduledOrActiveSale && item.saleStartsAt ? (
              <p className="item-info__sale-period tabular-nums">
                セール予約中: {formatPrice(item.salePrice!)}（
                {formatDateTime(item.saleStartsAt)} 〜{" "}
                {item.saleEndsAt ? formatDateTime(item.saleEndsAt) : ""}）
              </p>
            ) : null}
          </div>

          <div className="item-social-row">
            <button
              type="button"
              className="item-social-btn"
              disabled={isTogglingLike}
              aria-pressed={isLiked}
              onClick={() => void handleToggleLike()}
            >
              <span
                className={isLiked ? "item-social-btn__heart--liked" : ""}
              >
                <HeartIcon size={15} filled={isLiked} />
              </span>
              <span className="tabular-nums">いいね {likeCount}</span>
            </button>

            <button
              type="button"
              className={`item-social-btn ${
                isWishlisted ? "item-social-btn--saved" : ""
              }`.trim()}
              disabled={isTogglingWishlist}
              aria-pressed={isWishlisted}
              onClick={() => void handleToggleWishlist()}
            >
              <BookmarkIcon size={15} filled={isWishlisted} />
              <span>{isWishlisted ? "ほしい物保存済み" : "ほしい物に保存"}</span>
            </button>
          </div>

          <div className="item-info__actions">
            {isOwner ? (
              <div className="item-info__owner-actions">
                <Link to={`/items/${item.id}/edit`}>
                  <Button variant="primary">
                    <EditIcon size={14} />
                    <span>編集する</span>
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSaleFormError(null);
                    setIsSalePanelOpen((prev) => !prev);
                  }}
                  disabled={item.saleStatus !== "on_sale"}
                >
                  <TagIcon size={14} />
                  <span>
                    {hasScheduledOrActiveSale ? "セール変更・解除" : "セール設定"}
                  </span>
                </Button>
                <Button
                  variant="secondary"
                  isLoading={isTogglingVisibility}
                  onClick={() => void handleToggleVisibility()}
                  disabled={item.saleStatus === "sold"}
                >
                  {item.visibility === "public" ? "非公開にする" : "公開する"}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => setIsDeleteModalOpen(true)}
                  disabled={item.saleStatus === "sold"}
                >
                  <TrashIcon size={14} />
                  <span>削除</span>
                </Button>
              </div>
            ) : item.saleStatus === "on_sale" ? (
              <div className="item-info__buyer-actions">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  className="item-buy-cta"
                  onClick={handleGoToCheckout}
                >
                  {user ? "購入手続きへ" : "ログインして購入"}
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  isLoading={isStartingNegotiation}
                  onClick={() => void handleStartNegotiation()}
                >
                  <MessageIcon size={15} />
                  <span>出品者に交渉する</span>
                </Button>
              </div>
            ) : (
              <Button variant="secondary" size="lg" fullWidth disabled>
                {formatSaleStatusLabel(item.saleStatus)}
              </Button>
            )}
          </div>

          {isOwner && item.saleStatus === "on_sale" && isSalePanelOpen ? (
            <form
              className="item-sale-panel"
              onSubmit={handleSaveSale}
              noValidate
            >
              <div className="item-sale-panel__head">
                <h2 className="item-info__section-title">
                  出品者セール設定（通常価格:{" "}
                  <span className="tabular-nums">
                    {formatPrice(item.basePrice)}
                  </span>
                  ）
                </h2>
              </div>

              <div className="item-sale-panel__modes" role="group" aria-label="指定方法">
                <button
                  type="button"
                  className={`item-sale-mode-btn ${
                    saleMode === "price" ? "item-sale-mode-btn--active" : ""
                  }`}
                  onClick={() => {
                    setSaleMode("price");
                    setSaleFormError(null);
                  }}
                >
                  セール価格で指定
                </button>
                <button
                  type="button"
                  className={`item-sale-mode-btn ${
                    saleMode === "percent" ? "item-sale-mode-btn--active" : ""
                  }`}
                  onClick={() => {
                    setSaleMode("percent");
                    setSaleFormError(null);
                  }}
                >
                  割引率（%）で指定
                </button>
              </div>

              {saleMode === "price" ? (
                <Input
                  label="セール価格（円）"
                  type="number"
                  min={1}
                  max={Math.max(1, item.basePrice - 1)}
                  tabularNums
                  value={salePriceInput}
                  onChange={(e) => setSalePriceInput(e.target.value)}
                  required
                />
              ) : (
                <Input
                  label="割引率（1〜99%）"
                  type="number"
                  min={1}
                  max={99}
                  tabularNums
                  value={discountPercentInput}
                  onChange={(e) => setDiscountPercentInput(e.target.value)}
                  required
                />
              )}

              <div className="item-sale-panel__dates">
                <Input
                  label="開始日時（任意・空欄で即時開始）"
                  type="datetime-local"
                  tabularNums
                  value={saleStartsAtInput}
                  onChange={(e) => setSaleStartsAtInput(e.target.value)}
                />
                <Input
                  label="終了日時（必須）"
                  type="datetime-local"
                  tabularNums
                  value={saleEndsAtInput}
                  onChange={(e) => setSaleEndsAtInput(e.target.value)}
                  required
                />
              </div>

              <div className="item-sale-panel__preview tabular-nums">
                {previewSalePrice !== null &&
                previewDiscountAmount !== null &&
                previewDiscountPercent !== null ? (
                  <span>
                    プレビュー: {formatPrice(previewSalePrice)}（
                    {formatPrice(previewDiscountAmount)}引き /{" "}
                    {previewDiscountPercent}% OFF）
                  </span>
                ) : (
                  <span>
                    有効なセール価格または割引率を入力すると割引内訳が表示されます
                  </span>
                )}
              </div>

              {saleFormError ? (
                <p className="item-sale-panel__error" role="alert">
                  {saleFormError}
                </p>
              ) : null}

              <div className="item-sale-panel__actions">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isSavingSale}
                >
                  セールを適用する
                </Button>
                {hasScheduledOrActiveSale ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    isLoading={isClearingSale}
                    onClick={() => void handleClearSale()}
                  >
                    セールを解除
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsSalePanelOpen(false)}
                >
                  閉じる
                </Button>
              </div>
            </form>
          ) : null}

          <div className="item-info__section">
            <h2 className="item-info__section-title">商品の説明</h2>
            <p className="item-info__description">{item.description}</p>
          </div>

          <div className="item-info__section">
            <h2 className="item-info__section-title">商品情報・サイズ</h2>
            <dl className="item-spec-list">
              <dt>商品の状態</dt>
              <dd>{formatConditionLabel(item.itemCondition)}</dd>

              <dt>カテゴリ</dt>
              <dd>{categoryLabel}</dd>

              <dt>サイズ</dt>
              <dd className="tabular-nums">
                表記: {item.sizeLabel || "未設定"}
                {" ／ "}
                寸法:{" "}
                {dimensionParts.length > 0
                  ? `${dimensionParts.join(" × ")} mm`
                  : "未設定"}
                {item.sizeSource === "ai_estimated" ? (
                  <span className="item-size-source-badge">AI推定</span>
                ) : null}
              </dd>

              <dt>重量</dt>
              <dd className="tabular-nums">
                {item.weightG
                  ? `${item.weightG.toLocaleString("ja-JP")} g`
                  : "未設定"}
              </dd>
            </dl>

            {canCompareSize ? (
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleOpenSizeCompare}
                >
                  <RulerIcon size={14} />
                  <span>身の回りのものとサイズを比較する</span>
                </Button>
              </div>
            ) : null}
          </div>

          <div className="item-info__section">
            <h2 className="item-info__section-title">出品者</h2>
            <div className="seller-card">
              <div className="seller-card__avatar">
                {seller?.avatarUrl ? (
                  <img src={seller.avatarUrl} alt={seller.displayName} />
                ) : (
                  <span>
                    {(seller?.displayName || "U").charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div>
                <div className="seller-card__name">
                  <Link
                    to={`/users/${item.sellerId}`}
                    className="seller-card__name-link"
                  >
                    {seller?.displayName ?? "出品者"}
                  </Link>
                </div>
                <div className="seller-card__rating tabular-nums">
                  <StarIcon size={13} filled={Boolean(seller?.ratingCount)} />
                  <span>
                    {seller && seller.ratingCount > 0
                      ? `${seller.ratingAvg.toFixed(1)} (${seller.ratingCount}件の評価)`
                      : "評価はまだありません"}
                  </span>
                </div>
              </div>
            </div>

            <Link
              to={`/users/${item.sellerId}`}
              className="seller-card__profile-link"
            >
              プロフィールを見る
            </Link>

            {!isOwner ? (
              <div className="item-info__report-row">
                <button
                  type="button"
                  className="item-info__report-link"
                  onClick={handleReportOrContact}
                >
                  この商品について運営へ通報・問い合わせる
                </button>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="item-comments-section" aria-label="公開コメント">
        <div className="item-comments__head">
          <h2 className="item-comments__title">公開コメント</h2>
          <span className="item-comments__count tabular-nums">
            {comments.length}件
          </span>
        </div>

        {isLoadingComments ? (
          <LoadingState message="コメントを読み込んでいます..." inline />
        ) : comments.length === 0 ? (
          <p className="item-comments__empty">
            コメントはまだありません。状態や発送時期など気になる点があれば質問できます。
          </p>
        ) : (
          <div className="item-comments__list">
            {comments.map((comment) => {
              const authorName =
                comment.author?.displayName ??
                comment.user?.displayName ??
                comment.displayName ??
                (comment.userId === item.sellerId
                  ? seller?.displayName ?? "出品者"
                  : comment.userId === user?.id
                    ? user.displayName
                    : "ユーザー");
              const isSellerComment = comment.userId === item.sellerId;

              return (
                <article key={comment.id} className="comment-card">
                  <div className="comment-card__meta">
                    <span className="comment-card__author">
                      <Link
                        className="comment-card__author-link"
                        to={`/users/${comment.userId}`}
                      >
                        {authorName}
                      </Link>
                      {isSellerComment ? (
                        <span className="comment-card__seller-tag">出品者</span>
                      ) : null}
                    </span>
                    <span className="comment-card__time tabular-nums">
                      {formatDateTime(comment.createdAt)}
                    </span>
                    {user && comment.userId === user.id && !comment.isDeleted ? (
                      confirmingCommentId === comment.id ? (
                        <button
                          type="button"
                          className="comment-card__delete comment-card__delete--confirm"
                          onClick={() => {
                            void (async () => {
                              try {
                                await deleteItemComment(item.id, comment.id);
                                setComments((prev) =>
                                  prev.map((c) =>
                                    c.id === comment.id
                                      ? { ...c, isDeleted: true }
                                      : c,
                                  ),
                                );
                                setConfirmingCommentId(null);
                              } catch {
                                showToast(
                                  "コメントの削除に失敗しました。",
                                  "danger",
                                );
                              }
                            })();
                          }}
                        >
                          本当に削除
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="comment-card__delete"
                          aria-label="このコメントを削除"
                          onClick={() => setConfirmingCommentId(comment.id)}
                        >
                          <TrashIcon size={12} />
                        </button>
                      )
                    ) : null}
                  </div>
                  <p
                    className={`comment-card__body ${
                      comment.isDeleted ? "comment-card__body--deleted" : ""
                    }`.trim()}
                  >
                    {comment.isDeleted
                      ? "このコメントは削除されました。"
                      : comment.body}
                  </p>
                </article>
              );
            })}
          </div>
        )}

        {user ? (
          <form
            className="item-comments__form"
            onSubmit={handleSubmitComment}
            noValidate
          >
            <Textarea
              label="コメントを投稿"
              hideRequiredLabel
              value={commentBody}
              onChange={(event) => setCommentBody(event.target.value)}
              placeholder="商品に関する質問を入力してください（公開されます）"
              required
            />
            <div className="item-comments__form-actions">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmittingComment}
                disabled={!commentBody.trim()}
              >
                コメントを送信
              </Button>
            </div>
          </form>
        ) : (
          <div className="item-comments__login-prompt">
            <span>コメントを投稿するにはログインが必要です。</span>
            <Link to="/login" state={{ from: `/items/${item.id}` }}>
              <Button variant="secondary" size="sm">
                ログインする
              </Button>
            </Link>
          </div>
        )}
      </section>

      <Modal
        isOpen={isDeleteModalOpen}
        title="商品の削除"
        onClose={() => setIsDeleteModalOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsDeleteModalOpen(false)}
            >
              キャンセル
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isDeleting}
              onClick={() => void handleDelete()}
            >
              削除する
            </Button>
          </>
        }
      >
        「{item.title}」を削除します。この操作は取り消せません。
      </Modal>
    </div>
  );
}