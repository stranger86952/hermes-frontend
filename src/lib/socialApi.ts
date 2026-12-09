// File: src/lib/socialApi.ts
import { apiClient } from "./apiClient";
import type {
  AddWishlistRequest,
  ItemSummary,
  CreateCommentRequest,
  ItemComment,
  LikeListResponse,
  LikeResponse,
  ListResponse,
  MarkNotificationReadResponse,
  NegotiationMessage,
  NegotiationMessagesResponse,
  NegotiationThreadDetail,
  NegotiationThreadListResponse,
  NegotiationThreadSummary,
  NotificationListResponse,
  OfferDecision,
  RespondOfferRequest,
  RespondOfferResponse,
  SendNegotiationMessageRequest,
  WishlistItem,
  WishlistListResponse,
} from "../types/api";

export async function fetchItemComments(
  itemId: string,
  signal?: AbortSignal,
): Promise<ItemComment[]> {
  const res = await apiClient.get<ListResponse<ItemComment> | ItemComment[]>(
    `/items/${itemId}/comments`,
    undefined,
    signal,
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function createItemComment(
  itemId: string,
  payload: CreateCommentRequest,
): Promise<ItemComment> {
  return apiClient.post<ItemComment>(`/items/${itemId}/comments`, payload);
}

export async function deleteItemComment(
  itemId: string,
  commentId: string,
): Promise<void> {
  await apiClient.delete<void>(`/items/${itemId}/comments/${commentId}`);
}

export async function likeItem(itemId: string): Promise<LikeResponse> {
  return apiClient.post<LikeResponse>(`/items/${itemId}/like`);
}

export async function unlikeItem(itemId: string): Promise<LikeResponse> {
  return apiClient.delete<LikeResponse>(`/items/${itemId}/like`);
}

export async function fetchLikes(
  signal?: AbortSignal,
): Promise<ItemSummary[]> {
  const res = await apiClient.get<LikeListResponse | ItemSummary[]>(
    "/likes",
    undefined,
    signal,
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function fetchWishlists(
  signal?: AbortSignal,
): Promise<WishlistItem[]> {
  const res = await apiClient.get<WishlistListResponse | WishlistItem[]>(
    "/wishlists",
    undefined,
    signal,
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function addWishlist(
  payload: AddWishlistRequest,
): Promise<WishlistItem> {
  return apiClient.post<WishlistItem>("/wishlists", payload);
}

export async function removeWishlist(itemId: string): Promise<void> {
  await apiClient.delete<void>(`/wishlists/${itemId}`);
}

export async function fetchNegotiationThreads(
  signal?: AbortSignal,
): Promise<NegotiationThreadSummary[]> {
  const res = await apiClient.get<
    NegotiationThreadListResponse | NegotiationThreadSummary[]
  >("/negotiations", undefined, signal);
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function startOrGetNegotiation(
  itemId: string,
): Promise<NegotiationThreadDetail> {
  const res = await apiClient.post<
    NegotiationThreadDetail | { thread: NegotiationThreadDetail }
  >(`/items/${itemId}/negotiations`);

  if (
    typeof res === "object" &&
    res !== null &&
    "thread" in res &&
    res.thread
  ) {
    return res.thread;
  }
  return res as NegotiationThreadDetail;
}

export async function fetchNegotiationMessages(
  threadId: string,
  after?: string,
  signal?: AbortSignal,
): Promise<NegotiationMessagesResponse> {
  const res = await apiClient.get<NegotiationMessagesResponse>(
    `/negotiations/${threadId}/messages`,
    after ? { after } : undefined,
    signal,
  );
  return {
    thread: res.thread,
    items: Array.isArray(res.items) ? res.items : [],
  };
}

export async function sendNegotiationMessage(
  threadId: string,
  payload: SendNegotiationMessageRequest,
): Promise<NegotiationMessage> {
  return apiClient.post<NegotiationMessage>(
    `/negotiations/${threadId}/messages`,
    payload,
  );
}

export async function respondNegotiationOffer(
  threadId: string,
  messageId: string,
  decision: OfferDecision,
): Promise<RespondOfferResponse> {
  const body: RespondOfferRequest = { decision };
  return apiClient.post<RespondOfferResponse>(
    `/negotiations/${threadId}/offers/${messageId}/respond`,
    body,
  );
}

export async function fetchNotifications(
  unreadOnly = false,
  signal?: AbortSignal,
): Promise<NotificationListResponse> {
  const res = await apiClient.get<NotificationListResponse>(
    "/notifications",
    unreadOnly ? { unreadOnly: true } : undefined,
    signal,
  );
  const items = Array.isArray(res?.items) ? res.items : [];
  const unreadCount =
    typeof res?.unreadCount === "number"
      ? res.unreadCount
      : items.filter((n) => !n.isRead).length;
  return { items, unreadCount };
}

export async function markNotificationRead(
  notificationId: string,
): Promise<MarkNotificationReadResponse> {
  return apiClient.patch<MarkNotificationReadResponse>(
    `/notifications/${notificationId}/read`,
  );
}