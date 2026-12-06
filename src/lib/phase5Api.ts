// File: src/lib/phase5Api.ts
import { apiClient } from "./apiClient";
import type {
  AgentActionMode,
  AgentActionTaken,
  AgentExecutionLog,
  AgentTask,
  CreateAgentTaskRequest,
  ListResponse,
  UpdateAgentTaskRequest,
} from "../types/api";

export const AGENT_ACTION_MODE_OPTIONS: Array<{
  value: "notify" | "wishlist" | "negotiate" | "auto_purchase";
  label: string;
  description: string;
}> = [
  {
    value: "notify",
    label: "通知のみ",
    description: "条件に合う商品が見つかったときに通知でお知らせします。",
  },
  {
    value: "wishlist",
    label: "ウィッシュリストに追加",
    description: "一致した商品を自動でほしい物リストへ保存します。",
  },
  {
    value: "negotiate",
    label: "自動交渉",
    description: "希望額で出品者へ自動で値下げ交渉オファーを送信します。",
  },
  {
    value: "auto_purchase",
    label: "自動購入",
    description: "上限金額以内で一致した商品を仮想残高から自動購入します。",
  },
];

export const AGENT_INTERVAL_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 15, label: "15分ごと" },
  { value: 60, label: "1時間ごと" },
  { value: 360, label: "6時間ごと" },
  { value: 1440, label: "24時間ごと" },
];

export function normalizeActionMode(
  mode: AgentActionMode,
): "notify" | "wishlist" | "negotiate" | "auto_purchase" {
  switch (mode) {
    case "wishlist":
    case "add_wishlist":
      return "wishlist";
    case "negotiate":
    case "auto_negotiate":
      return "negotiate";
    case "auto_purchase":
    case "purchase":
      return "auto_purchase";
    default:
      return "notify";
  }
}

export function formatAgentActionModeLabel(mode: AgentActionMode): string {
  switch (normalizeActionMode(mode)) {
    case "notify":
      return "通知のみ";
    case "wishlist":
      return "ウィッシュリストに追加";
    case "negotiate":
      return "自動交渉";
    case "auto_purchase":
      return "自動購入";
  }
}

export function formatAgentIntervalLabel(minutes: number): string {
  const safeMinutes =
    typeof minutes === "number" && Number.isFinite(minutes) && minutes > 0
      ? Math.round(minutes)
      : 60;
  if (safeMinutes < 60) {
    return `${safeMinutes}分ごと`;
  }
  if (safeMinutes % 60 === 0) {
    const hours = safeMinutes / 60;
    return `${hours}時間ごと`;
  }
  return `${safeMinutes}分ごと`;
}

export function formatAgentLogStatusLabel(status: string): string {
  switch ((status ?? "").toLowerCase()) {
    case "success":
    case "completed":
    case "ok":
      return "完了";
    case "no_match":
    case "empty":
      return "該当なし";
    case "skipped":
      return "見送り";
    case "partial":
      return "一部完了";
    case "error":
    case "failed":
      return "失敗";
    default:
      return status;
  }
}

export function formatActionTakenEntry(entry: AgentActionTaken): {
  text: string;
  itemId?: string;
} {
  if (typeof entry === "string") {
    return { text: entry };
  }

  const labelMap: Record<string, string> = {
    notify: "通知を送信",
    notified: "通知を送信",
    wishlist: "ウィッシュリストに追加",
    added_wishlist: "ウィッシュリストに追加",
    negotiate: "値下げ交渉を送信",
    negotiated: "値下げ交渉を送信",
    auto_purchase: "自動購入を実行",
    purchase: "自動購入を実行",
    purchased: "自動購入を実行",
    skipped: "権限設定により見送り",
  };

  const rawType = entry.type ?? entry.action ?? "";
  const actionLabel = labelMap[rawType.toLowerCase()] ?? rawType;
  const itemName = entry.itemTitle ?? entry.title;
  const detail = entry.detail ?? entry.message ?? entry.summary;
  const price = entry.proposedPrice ?? entry.price;

  const parts = [
    actionLabel || null,
    itemName ? `「${itemName}」` : null,
    typeof price === "number" ? `¥${price.toLocaleString("ja-JP")}` : null,
    detail || null,
  ].filter(Boolean);

  return {
    text: parts.length > 0 ? parts.join(" / ") : "アクションを記録しました",
    itemId: entry.itemId,
  };
}

export async function fetchAgentTasks(
  signal?: AbortSignal,
): Promise<AgentTask[]> {
  const res = await apiClient.get<ListResponse<AgentTask> | AgentTask[]>(
    "/agents/tasks",
    undefined,
    signal,
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function createAgentTask(
  payload: CreateAgentTaskRequest,
): Promise<AgentTask> {
  return apiClient.post<AgentTask>("/agents/tasks", payload);
}

export async function updateAgentTask(
  taskId: string,
  payload: UpdateAgentTaskRequest,
): Promise<AgentTask> {
  return apiClient.patch<AgentTask>(`/agents/tasks/${taskId}`, payload);
}

export async function deleteAgentTask(taskId: string): Promise<void> {
  await apiClient.delete<void>(`/agents/tasks/${taskId}`);
}

export async function fetchAgentTaskLogs(
  taskId: string,
  signal?: AbortSignal,
): Promise<AgentExecutionLog[]> {
  const res = await apiClient.get<
    ListResponse<AgentExecutionLog> | AgentExecutionLog[]
  >(`/agents/tasks/${taskId}/logs`, undefined, signal);
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export interface RunAgentTaskResult {
  log: AgentExecutionLog | null;
  summary: string;
}

export async function runAgentTask(
  taskId: string,
): Promise<RunAgentTaskResult> {
  const raw = await apiClient.post<
    | AgentExecutionLog
    | { log?: AgentExecutionLog; executionLog?: AgentExecutionLog; summary?: string }
  >(`/agents/tasks/${taskId}/run`);

  if (raw && typeof raw === "object") {
    if ("log" in raw && raw.log) {
      return {
        log: raw.log,
        summary: raw.log.summary || raw.summary || "探索を実行しました。",
      };
    }
    if ("executionLog" in raw && raw.executionLog) {
      return {
        log: raw.executionLog,
        summary:
          raw.executionLog.summary || raw.summary || "探索を実行しました。",
      };
    }
    if ("id" in raw && "executedAt" in raw) {
      const log = raw as AgentExecutionLog;
      return {
        log,
        summary: log.summary || "探索を実行しました。",
      };
    }
    if ("summary" in raw && typeof raw.summary === "string") {
      return { log: null, summary: raw.summary };
    }
  }

  return { log: null, summary: "探索を実行しました。" };
}