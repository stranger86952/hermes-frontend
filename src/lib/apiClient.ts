// File: src/lib/apiClient.ts
import type { ApiErrorResponse, UploadImageResponse } from "../types/api";

const API_BASE = "/api/v1";
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isApiClientError(value: unknown): value is ApiClientError {
  return value instanceof ApiClientError;
}

type QueryValue = string | number | boolean | null | undefined;

interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const normalizedPath = path.startsWith(API_BASE)
    ? path
    : path.startsWith("/")
      ? `${API_BASE}${path}`
      : `${API_BASE}/${path}`;

  if (!query) {
    return normalizedPath;
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }

  const queryString = params.toString();
  return queryString ? `${normalizedPath}?${queryString}` : normalizedPath;
}

function fallbackErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "入力内容を確認してください。";
    case 401:
      return "ログインが必要です。";
    case 403:
      return "この操作を行う権限がありません。";
    case 404:
      return "対象のデータが見つかりませんでした。";
    case 409:
      return "処理が競合しました。最新の状態を確認してください。";
    default:
      return "サーバーとの通信中にエラーが発生しました。";
  }
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const maybeError = (value as { error?: unknown }).error;
  if (typeof maybeError !== "object" || maybeError === null) {
    return false;
  }
  const record = maybeError as Record<string, unknown>;
  return typeof record.code === "string" && typeof record.message === "string";
}

async function request<T>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = buildUrl(path, options.query);
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body,
      credentials: "include",
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "通信に失敗しました。ネットワーク接続またはサーバー稼働状況を確認してください。",
    );
  }

  const rawText = await response.text();
  let parsed: unknown = undefined;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = undefined;
    }
  }

  if (!response.ok) {
    if (isApiErrorResponse(parsed)) {
      throw new ApiClientError(
        response.status,
        parsed.error.code,
        parsed.error.message,
        parsed.error.details,
      );
    }
    throw new ApiClientError(
      response.status,
      `HTTP_${response.status}`,
      fallbackErrorMessage(response.status),
    );
  }

  if (response.status === 204 || !rawText) {
    return undefined as T;
  }

  return parsed as T;
}

export async function uploadImage(
  file: File,
  signal?: AbortSignal,
): Promise<UploadImageResponse> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new ApiClientError(
      400,
      "INVALID_IMAGE_TYPE",
      "JPEG・PNG・WebP形式の画像を選択してください。",
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new ApiClientError(
      400,
      "IMAGE_TOO_LARGE",
      "画像サイズは3MB以下にしてください。",
    );
  }

  const formData = new FormData();
  formData.append("file", file);

  return request<UploadImageResponse>("POST", "/uploads/images", {
    body: formData,
    signal,
  });
}

export const apiClient = {
  get: <T>(
    path: string,
    query?: Record<string, QueryValue>,
    signal?: AbortSignal,
  ) => request<T>("GET", path, { query, signal }),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    request<T>("POST", path, { body, signal }),
  patch: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    request<T>("PATCH", path, { body, signal }),
  put: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    request<T>("PUT", path, { body, signal }),
  delete: <T>(path: string, signal?: AbortSignal) =>
    request<T>("DELETE", path, { signal }),
  uploadImage,
};