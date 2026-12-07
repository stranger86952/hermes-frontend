// File: src/components/items/ItemCard.tsx
import { Link } from "react-router-dom";
import {
  formatCompactDimensions,
  formatConditionLabel,
  formatDateTime,
  formatPrice,
  getEffectivePrice,
  getPrimaryThumbnailUrl,
} from "../../lib/formatters";
import type { ItemSummary } from "../../types/api";
import { BookmarkIcon, HeartIcon, ImageIcon, RulerIcon } from "../ui/Icons";
import "./ItemCard.css";

export interface ItemCardProps {
  item: ItemSummary;
}

export function ItemCard({ item }: ItemCardProps) {
  const thumbnailUrl = getPrimaryThumbnailUrl(item);
  const { currentPrice, isOnSale, discountPercent } = getEffectivePrice(item);
  const compactDimensions = formatCompactDimensions(item);
  const subLine = [
    formatConditionLabel(item.itemCondition),
    compactDimensions,
  ]
    .filter(Boolean)
    .join(" ・ ");

  const overlayTag =
    item.saleStatus === "sold"
      ? { label: "売り切れ", variant: "solid" as const }
      : item.saleStatus === "reserved"
        ? { label: "取引中", variant: "solid" as const }
        : item.visibility === "draft"
          ? { label: "下書き", variant: "subtle" as const }
          : item.visibility === "private"
            ? { label: "非公開", variant: "subtle" as const }
            : isOnSale
              ? {
                  label: discountPercent ? `SALE ${discountPercent}% OFF` : "SALE",
                  variant: "subtle" as const,
                }
              : null;

  return (
    <Link to={`/items/${item.id}`} className="item-card">
      <div className="item-card__photo">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={item.title}
            className="item-card__img"
            loading="lazy"
          />
        ) : (
          <div className="item-card__placeholder">
            <ImageIcon size={22} />
            <span>画像なし</span>
          </div>
        )}

        {overlayTag ? (
          <span
            className={
              overlayTag.variant === "solid"
                ? "item-card__sold-tag"
                : "item-card__discount-tag tabular-nums"
            }
          >
            {overlayTag.label}
          </span>
        ) : null}

        {item.isLiked || item.isWishlisted ? (
          <span className="item-card__marks" aria-hidden="true">
            {item.isLiked ? (
              <span className="item-card__mark item-card__mark--liked">
                <HeartIcon size={12} filled />
              </span>
            ) : null}
            {item.isWishlisted ? (
              <span className="item-card__mark item-card__mark--saved">
                <BookmarkIcon size={12} filled />
              </span>
            ) : null}
          </span>
        ) : null}
      </div>

      <div className="item-card__meta">
        <div className="item-card__title">{item.title}</div>
        <div className="item-card__sub tabular-nums">{subLine}</div>
        {item.sizeSource === "ai_estimated" ? (
          <div>
            <span className="item-card__ai-badge">
              <RulerIcon size={11} />
              AIサイズ推定済み
            </span>
          </div>
        ) : null}
        <div className="item-card__price tabular-nums">
          {formatPrice(currentPrice)}
          {isOnSale ? (
            <span className="item-card__strike tabular-nums">
              {formatPrice(item.basePrice)}
            </span>
          ) : null}
        </div>
        {isOnSale && item.saleEndsAt ? (
          <div className="item-card__sale-end tabular-nums">
            SALE 〜 {formatDateTime(item.saleEndsAt)}
          </div>
        ) : null}
      </div>
    </Link>
  );
}