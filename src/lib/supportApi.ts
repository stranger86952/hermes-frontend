// File: src/lib/supportApi.ts
import { apiClient } from "./apiClient";
import type {
  CreateSupportMessagePayload,
  CreateSupportTicketPayload,
  ItemDetail,
  SetItemSalePayload,
  SupportMessage,
  SupportTicketDetail,
  SupportTicketListResponse,
  SupportTicketStatus,
} from "../types/api";

/* --- A. 出品者によるセール --- */

export async function setItemSale(
  itemId: string,
  payload: SetItemSalePayload,
  signal?: AbortSignal,
): Promise<ItemDetail> {
  return apiClient.put<ItemDetail>(`/items/${itemId}/sale`, payload, signal);
}

export async function clearItemSale(
  itemId: string,
  signal?: AbortSignal,
): Promise<ItemDetail> {
  return apiClient.delete<ItemDetail>(`/items/${itemId}/sale`, signal);
}

/* --- B. 運営への連絡（サポートチケット） --- */

export async function createSupportTicket(
  payload: CreateSupportTicketPayload,
  signal?: AbortSignal,
): Promise<SupportTicketDetail> {
  return apiClient.post<SupportTicketDetail>(
    "/support/tickets",
    payload,
    signal,
  );
}

export async function fetchSupportTickets(
  params?: {
    status?: SupportTicketStatus | "all";
    limit?: number;
    cursor?: string;
  },
  signal?: AbortSignal,
): Promise<SupportTicketListResponse> {
  const res = await apiClient.get<SupportTicketListResponse>(
    "/support/tickets",
    {
      status: params?.status,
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

export async function fetchSupportTicketDetail(
  ticketId: string,
  signal?: AbortSignal,
): Promise<SupportTicketDetail> {
  return apiClient.get<SupportTicketDetail>(
    `/support/tickets/${ticketId}`,
    undefined,
    signal,
  );
}

export async function createSupportTicketMessage(
  ticketId: string,
  payload: CreateSupportMessagePayload,
  signal?: AbortSignal,
): Promise<SupportMessage> {
  return apiClient.post<SupportMessage>(
    `/support/tickets/${ticketId}/messages`,
    payload,
    signal,
  );
}