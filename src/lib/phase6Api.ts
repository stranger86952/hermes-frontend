// File: src/lib/phase6Api.ts
import { apiClient } from "./apiClient";
import type {
  Event,
  EventListResponse,
  OrderPreviewRequest,
  OrderPreviewResponse,
  PointsSummaryResponse,
  ReferralSummaryResponse,
  WalletTransactionListResponse,
} from "../types/api";

export async function fetchEvents(
  activeOnly = false,
  signal?: AbortSignal,
): Promise<Event[]> {
  const res = await apiClient.get<EventListResponse | Event[]>(
    "/events",
    activeOnly ? { activeOnly: true } : undefined,
    signal,
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function fetchEventDetail(
  eventId: string,
  signal?: AbortSignal,
): Promise<Event> {
  return apiClient.get<Event>(`/events/${eventId}`, undefined, signal);
}

export async function fetchPointsSummary(
  params?: { limit?: number; cursor?: string },
  signal?: AbortSignal,
): Promise<PointsSummaryResponse> {
  const res = await apiClient.get<PointsSummaryResponse>(
    "/me/points",
    {
      limit: params?.limit,
      cursor: params?.cursor,
    },
    signal,
  );
  return {
    points: typeof res?.points === "number" ? res.points : 0,
    balance: typeof res?.balance === "number" ? res.balance : 0,
    rewardRatePercent:
      typeof res?.rewardRatePercent === "number" ? res.rewardRatePercent : 1,
    activePointMultiplier:
      typeof res?.activePointMultiplier === "number"
        ? res.activePointMultiplier
        : 1,
    items: Array.isArray(res?.items) ? res.items : [],
    nextCursor: res?.nextCursor ?? null,
  };
}

export async function fetchWalletTransactions(
  params?: {
    currencyType?: "points" | "balance";
    limit?: number;
    cursor?: string;
  },
  signal?: AbortSignal,
): Promise<WalletTransactionListResponse> {
  const res = await apiClient.get<WalletTransactionListResponse>(
    "/me/wallet-transactions",
    {
      currencyType: params?.currencyType,
      limit: params?.limit,
      cursor: params?.cursor,
    },
    signal,
  );
  return {
    items: Array.isArray(res?.items) ? res.items : [],
    nextCursor: res?.nextCursor ?? null,
  };
}

export async function fetchReferrals(
  signal?: AbortSignal,
): Promise<ReferralSummaryResponse> {
  const res = await apiClient.get<ReferralSummaryResponse>(
    "/me/referrals",
    undefined,
    signal,
  );
  return {
    inviteCode: typeof res?.inviteCode === "string" ? res.inviteCode : "",
    inviterRewardPoints:
      typeof res?.inviterRewardPoints === "number"
        ? res.inviterRewardPoints
        : 0,
    inviteeRewardPoints:
      typeof res?.inviteeRewardPoints === "number"
        ? res.inviteeRewardPoints
        : 0,
    invitedCount:
      typeof res?.invitedCount === "number" ? res.invitedCount : 0,
    totalEarnedPoints:
      typeof res?.totalEarnedPoints === "number" ? res.totalEarnedPoints : 0,
    referrals: Array.isArray(res?.referrals) ? res.referrals : [],
  };
}

export async function previewOrder(
  payload: OrderPreviewRequest,
  signal?: AbortSignal,
): Promise<OrderPreviewResponse> {
  return apiClient.post<OrderPreviewResponse>(
    "/orders/preview",
    payload,
    signal,
  );
}

export function getEffectivePointMultiplier(event: Event): number | null {
  if (
    typeof event.pointMultiplier === "number" &&
    Number.isFinite(event.pointMultiplier) &&
    event.pointMultiplier > 1
  ) {
    return event.pointMultiplier;
  }
  const fromParsed = event.parsedConditions?.pointMultiplier;
  if (
    typeof fromParsed === "number" &&
    Number.isFinite(fromParsed) &&
    fromParsed > 1
  ) {
    return fromParsed;
  }
  const rawFromConditions = event.conditions?.pointMultiplier;
  if (
    typeof rawFromConditions === "number" &&
    Number.isFinite(rawFromConditions) &&
    rawFromConditions > 1
  ) {
    return rawFromConditions;
  }
  return null;
}

export function formatEventBenefitBadge(event: Event): string {
  const parts: string[] = [];

  if (
    typeof event.discountRate === "number" &&
    Number.isFinite(event.discountRate) &&
    event.discountRate > 0
  ) {
    const percent = Math.round(event.discountRate * 100);
    if (percent > 0) {
      parts.push(`${percent}% OFF`);
    }
  }

  const multiplier = getEffectivePointMultiplier(event);
  if (multiplier !== null) {
    parts.push(`ポイント${multiplier}倍`);
  }

  if (
    typeof event.bonusPoints === "number" &&
    Number.isFinite(event.bonusPoints) &&
    event.bonusPoints > 0
  ) {
    parts.push(`+${event.bonusPoints.toLocaleString("ja-JP")} pt`);
  }

  if (parts.length > 0) {
    return parts.join(" / ");
  }

  switch (event.eventType) {
    case "discount":
      return "割引キャンペーン";
    case "point_multiplier":
      return "ポイント倍率アップ";
    case "bonus_points":
      return "ボーナスポイント";
    default:
      return "開催中キャンペーン";
  }
}

export function formatEventPeriod(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startsAt} 〜 ${endsAt}`;
  }
  const formatter = new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${formatter.format(start)} 〜 ${formatter.format(end)}`;
}