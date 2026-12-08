// File: src/lib/commerceApi.ts
import { apiClient } from "./apiClient";
import type {
  Category,
  CreateItemRequest,
  CreateOrderRequest,
  CreateReviewRequest,
  ItemDetail,
  ItemSummary,
  ItemsQueryParams,
  ListResponse,
  OrderDetail,
  OrderSummary,
  PublicUser,
  Review,
  UpdateItemRequest,
  UpdateOrderStatusRequest,
} from "../types/api";

function normalizeListResponse<T>(
  raw: ListResponse<T> | T[],
): ListResponse<T> {
  if (Array.isArray(raw)) {
    return { items: raw, nextCursor: null };
  }
  return {
    items: Array.isArray(raw?.items) ? raw.items : [],
    nextCursor: raw?.nextCursor ?? null,
  };
}

export async function fetchCategories(
  signal?: AbortSignal,
): Promise<Category[]> {
  const res = await apiClient.get<ListResponse<Category> | Category[]>(
    "/categories",
    undefined,
    signal,
  );
  return normalizeListResponse(res).items;
}

export async function fetchItems(
  params: ItemsQueryParams,
  signal?: AbortSignal,
): Promise<ListResponse<ItemSummary>> {
  const res = await apiClient.get<ListResponse<ItemSummary> | ItemSummary[]>(
    "/items",
    {
      q: params.q,
      categoryId: params.categoryId,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      saleStatus: params.saleStatus,
      sellerId: params.sellerId,
      searchMode: params.searchMode,
      sort: params.sort,
      cursor: params.cursor,
    },
    signal,
  );
  return normalizeListResponse(res);
}

export async function fetchItemDetail(
  itemId: string,
  signal?: AbortSignal,
): Promise<ItemDetail> {
  return apiClient.get<ItemDetail>(`/items/${itemId}`, undefined, signal);
}

export async function createItem(
  payload: CreateItemRequest,
): Promise<ItemDetail> {
  return apiClient.post<ItemDetail>("/items", payload);
}

export async function updateItem(
  itemId: string,
  payload: UpdateItemRequest,
): Promise<ItemDetail> {
  return apiClient.patch<ItemDetail>(`/items/${itemId}`, payload);
}

export async function deleteItem(itemId: string): Promise<void> {
  await apiClient.delete<void>(`/items/${itemId}`);
}

export async function fetchPublicUser(
  userId: string,
  signal?: AbortSignal,
): Promise<PublicUser> {
  return apiClient.get<PublicUser>(`/users/${userId}`, undefined, signal);
}

export async function createOrder(
  payload: CreateOrderRequest,
): Promise<OrderDetail> {
  return apiClient.post<OrderDetail>("/orders", payload);
}

export async function fetchOrders(
  role: "buyer" | "seller",
  cursor?: string,
  signal?: AbortSignal,
): Promise<ListResponse<OrderSummary>> {
  const res = await apiClient.get<ListResponse<OrderSummary> | OrderSummary[]>(
    "/orders",
    { role, cursor },
    signal,
  );
  return normalizeListResponse(res);
}

export async function fetchOrderDetail(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderDetail> {
  return apiClient.get<OrderDetail>(`/orders/${orderId}`, undefined, signal);
}

export async function updateOrderStatus(
  orderId: string,
  payload: UpdateOrderStatusRequest,
): Promise<OrderDetail> {
  return apiClient.patch<OrderDetail>(`/orders/${orderId}/status`, payload);
}

export async function createOrderReview(
  orderId: string,
  payload: CreateReviewRequest,
): Promise<Review> {
  return apiClient.post<Review>(`/orders/${orderId}/reviews`, payload);
}