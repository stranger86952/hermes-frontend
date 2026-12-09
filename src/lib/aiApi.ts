// File: src/lib/aiApi.ts
import { apiClient } from "./apiClient";
import type {
  AiChatRequest,
  AiChatResponse,
  AiMessage,
  AiSession,
  AiSettings,
  CompareReferenceObject,
  EstimateSizeRequest,
  EstimateSizeResponse,
  ListResponse,
  UiAction,
  UpdateAiSettingsRequest,
} from "../types/api";

export const COMPARE_OBJECT_OPTIONS: Array<{
  value: CompareReferenceObject;
  label: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
}> = [
  {
    value: "a4_paper",
    label: "A4用紙",
    shortLabel: "A4用紙",
    widthMm: 210,
    heightMm: 297,
  },
  {
    value: "clear_file",
    label: "A4クリアファイル",
    shortLabel: "クリアファイル",
    widthMm: 220,
    heightMm: 310,
  },
  {
    value: "ruler_15cm",
    label: "15cm定規",
    shortLabel: "15cm定規",
    widthMm: 25,
    heightMm: 150,
  },
  {
    value: "smartphone",
    label: "スマートフォン",
    shortLabel: "スマホ",
    widthMm: 71,
    heightMm: 147,
  },
  {
    value: "pet_bottle_500ml",
    label: "500mlペットボトル",
    shortLabel: "500mlペット",
    widthMm: 65,
    heightMm: 205,
  },
  {
    value: "credit_card",
    label: "クレジットカード",
    shortLabel: "カード",
    widthMm: 85.6,
    heightMm: 54,
  },
];

function isCompareReferenceObject(
  value: string | null | undefined,
): value is CompareReferenceObject {
  return COMPARE_OBJECT_OPTIONS.some((opt) => opt.value === value);
}

export function resolveCompareReferenceObject(
  value: string | null | undefined,
  fallback: CompareReferenceObject = "a4_paper",
): CompareReferenceObject {
  if (isCompareReferenceObject(value)) {
    return value;
  }
  return fallback;
}

export function extractMessageUiActions(message: AiMessage): UiAction[] {
  if (Array.isArray(message.uiActions)) {
    return message.uiActions;
  }
  if (Array.isArray(message.uiAction)) {
    return message.uiAction;
  }
  if (message.uiAction && typeof message.uiAction === "object") {
    return [message.uiAction];
  }
  return [];
}

export async function fetchAiSettings(
  signal?: AbortSignal,
): Promise<AiSettings> {
  return apiClient.get<AiSettings>("/ai/settings", undefined, signal);
}

export async function updateAiSettings(
  payload: UpdateAiSettingsRequest,
): Promise<AiSettings> {
  return apiClient.patch<AiSettings>("/ai/settings", payload);
}

export async function fetchAiSessions(
  signal?: AbortSignal,
): Promise<AiSession[]> {
  const res = await apiClient.get<ListResponse<AiSession> | AiSession[]>(
    "/ai/sessions",
    undefined,
    signal,
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function fetchAiSessionMessages(
  sessionId: string,
  signal?: AbortSignal,
): Promise<AiMessage[]> {
  const res = await apiClient.get<ListResponse<AiMessage> | AiMessage[]>(
    `/ai/sessions/${sessionId}/messages`,
    undefined,
    signal,
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function deleteAiSession(sessionId: string): Promise<void> {
  await apiClient.delete<void>(`/ai/sessions/${sessionId}`);
}

export async function deleteAiSessionMessage(
  sessionId: string,
  messageId: string,
): Promise<void> {
  await apiClient.delete<void>(
    `/ai/sessions/${sessionId}/messages/${messageId}`,
  );
}

export async function sendAiChat(
  payload: AiChatRequest,
): Promise<AiChatResponse> {
  const res = await apiClient.post<AiChatResponse>("/ai/chat", payload);
  return {
    sessionId: res.sessionId,
    message: res.message,
    uiActions: Array.isArray(res.uiActions) ? res.uiActions : [],
  };
}

export async function estimateItemSize(
  payload: EstimateSizeRequest,
): Promise<EstimateSizeResponse> {
  return apiClient.post<EstimateSizeResponse>("/ai/estimate-size", payload);
}