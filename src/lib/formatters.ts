// File: src/lib/formatters.ts
import type {
  ItemSummary,
  ItemVisibility,
  PaymentMethod,
  SaleStatus,
  ShippingStatus,
} from "../types/api";

export const ITEM_CONDITION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "new", label: "新品・未使用" },
  { value: "like_new", label: "未使用に近い" },
  { value: "good", label: "目立った傷や汚れなし" },
  { value: "fair", label: "やや傷や汚れあり" },
  { value: "poor", label: "傷や汚れあり" },
];

const CONDITION_LABEL_MAP = new Map(
  ITEM_CONDITION_OPTIONS.map((opt) => [opt.value, opt.label]),
);

export function formatConditionLabel(condition?: string | null): string {
  if (!condition) {
    return "状態未設定";
  }
  return CONDITION_LABEL_MAP.get(condition) ?? condition;
}

export function formatVisibilityLabel(visibility?: ItemVisibility): string {
  switch (visibility) {
    case "public":
      return "公開中";
    case "draft":
      return "下書き";
    case "private":
      return "非公開";
    case "deleted":
      return "削除済み";
    default:
      return "公開中";
  }
}

export function formatSaleStatusLabel(saleStatus: SaleStatus): string {
  switch (saleStatus) {
    case "on_sale":
      return "販売中";
    case "reserved":
      return "取引中";
    case "sold":
      return "売り切れ";
    default:
      return saleStatus || "販売中";
  }
}

export function formatShippingStatusLabel(status: ShippingStatus): string {
  switch (status) {
    case "pending_shipment":
      return "発送待ち";
    case "shipped":
      return "発送済み";
    case "delivered":
      return "配達済み";
    case "completed":
      return "取引完了";
    case "cancelled":
      return "キャンセル済み";
    default:
      return status || "-";
  }
}

export function formatPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case "wallet_balance":
      return "仮想残高";
    case "mock_card":
      return "モックカード";
    default:
      return method || "-";
  }
}

export function formatPrice(amount: number): string {
  const safe = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return `¥${Math.round(safe).toLocaleString("ja-JP")}`;
}

export function getEffectivePrice(item: {
  basePrice: number;
  salePrice: number | null;
  saleStartsAt?: string | null;
  saleEndsAt?: string | null;
}): { currentPrice: number; isOnSale: boolean; discountPercent: number | null } {
  const now = Date.now();
  const startsOk =
    !item.saleStartsAt || new Date(item.saleStartsAt).getTime() <= now;
  const endsOk = !item.saleEndsAt || new Date(item.saleEndsAt).getTime() >= now;

  const isOnSale =
    typeof item.salePrice === "number" &&
    item.salePrice < item.basePrice &&
    startsOk &&
    endsOk;

  if (isOnSale && typeof item.salePrice === "number") {
    const percent = Math.round(
      ((item.basePrice - item.salePrice) / item.basePrice) * 100,
    );
    return {
      currentPrice: item.salePrice,
      isOnSale: true,
      discountPercent: percent > 0 ? percent : null,
    };
  }

  return {
    currentPrice: item.basePrice,
    isOnSale: false,
    discountPercent: null,
  };
}

export function getPrimaryThumbnailUrl(item: ItemSummary): string | null {
  if (item.thumbnailUrl) {
    return item.thumbnailUrl;
  }
  if (item.images && item.images.length > 0) {
    const sorted = [...item.images].sort(
      (a, b) => a.displayOrder - b.displayOrder,
    );
    return sorted[0]?.imageUrl ?? null;
  }
  return null;
}

export function formatCompactDimensions(item: {
  widthMm?: number | null;
  depthMm?: number | null;
  heightMm?: number | null;
  sizeLabel?: string | null;
}): string | null {
  const parts: string[] = [];
  if (item.sizeLabel) {
    parts.push(item.sizeLabel);
  }
  const dims = [item.widthMm, item.depthMm, item.heightMm].filter(
    (v): v is number => typeof v === "number" && v > 0,
  );
  if (dims.length >= 2) {
    parts.push(`${dims.join("×")}mm`);
  }
  return parts.length > 0 ? parts.join(" ") : null;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return "-";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}