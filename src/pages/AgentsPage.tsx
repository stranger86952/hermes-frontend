// File: src/pages/AgentsPage.tsx
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ChevronDownIcon,
  EditIcon,
  PlayIcon,
  PlusIcon,
  SlidersIcon,
  TrashIcon,
} from "../components/ui/Icons";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { LoadingState } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import { formatDateTime, formatPrice } from "../lib/formatters";
import { fetchCategories } from "../lib/phase2Api";
import { fetchAiSettings } from "../lib/phase4Api";
import {
  AGENT_ACTION_MODE_OPTIONS,
  AGENT_INTERVAL_OPTIONS,
  createAgentTask,
  deleteAgentTask,
  fetchAgentTaskLogs,
  fetchAgentTasks,
  formatActionTakenEntry,
  formatAgentActionModeLabel,
  formatAgentIntervalLabel,
  formatAgentLogStatusLabel,
  normalizeActionMode,
  runAgentTask,
  updateAgentTask,
} from "../lib/phase5Api";
import type {
  AgentActionMode,
  AgentExecutionLog,
  AgentFilterConditions,
  AgentTask,
  AiSettings,
  Category,
  CreateAgentTaskRequest,
} from "../types/api";
import "./AgentsPage.css";

interface AgentFormState {
  name: string;
  searchQuery: string;
  categoryId: string;
  maxPrice: string;
  maxWidthMm: string;
  actionMode: "notify" | "wishlist" | "negotiate" | "auto_purchase";
  targetNegotiationPrice: string;
  intervalMinutes: string;
}

const INITIAL_FORM: AgentFormState = {
  name: "",
  searchQuery: "",
  categoryId: "",
  maxPrice: "",
  maxWidthMm: "",
  actionMode: "notify",
  targetNegotiationPrice: "",
  intervalMinutes: "60",
};

function parseOptionalPositiveInt(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

function getPermissionWarning(
  mode: AgentActionMode,
  settings: AiSettings | null,
): string | null {
  if (!settings) {
    return null;
  }
  const normalized = normalizeActionMode(mode);
  if (normalized === "wishlist" && !settings.allowAutoWishlist) {
    return "現在AI設定でウィッシュリストへの自動追加がOFFのため、実行時は追加が見送られます。";
  }
  if (normalized === "negotiate" && !settings.allowAutoNegotiation) {
    return "現在AI設定で自動交渉がOFFのため、実行時は交渉が見送られます。";
  }
  if (normalized === "auto_purchase" && !settings.allowAutoPurchase) {
    return "現在AI設定で自動購入がOFFのため、実行時は購入が見送られます。";
  }
  return null;
}

export function AgentsPage() {
  const { refreshMe } = useAuth();
  const { showToast } = useUiActions();

  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [aiSettings, setAiSettings] = useState<AiSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);
  const [runningTaskId, setRunningTaskId] = useState<string | null>(null);
  const [expandedLogIds, setExpandedLogIds] = useState<Set<string>>(new Set());
  const [logsByTaskId, setLogsByTaskId] = useState<
    Record<string, AgentExecutionLog[]>
  >({});
  const [loadingLogIds, setLoadingLogIds] = useState<Set<string>>(new Set());
  const [latestSummaryByTaskId, setLatestSummaryByTaskId] = useState<
    Record<string, string>
  >({});

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AgentTask | null>(null);
  const [form, setForm] = useState<AgentFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingForm, setIsSavingForm] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AgentTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [taskList, settings, categoryList] = await Promise.all([
        fetchAgentTasks(signal),
        fetchAiSettings(signal).catch(() => null),
        fetchCategories(signal).catch(() => []),
      ]);
      if (!signal?.aborted) {
        setTasks(taskList);
        setAiSettings(settings);
        setCategories(categoryList);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setErrorMessage(
        isApiClientError(err)
          ? err.message
          : "自動探索タスクの読み込みに失敗しました。",
      );
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat.name])),
    [categories],
  );

  const categoryGroups = useMemo(() => {
    const sorted = [...categories].sort(
      (a, b) => a.displayOrder - b.displayOrder || a.id - b.id,
    );
    const parents = sorted.filter((cat) => cat.parentId === null);
    const parentIds = new Set(parents.map((p) => p.id));
    return {
      groups: parents.map((parent) => ({
        parent,
        children: sorted.filter((cat) => cat.parentId === parent.id),
      })),
      orphans: sorted.filter(
        (cat) => cat.parentId !== null && !parentIds.has(cat.parentId),
      ),
    };
  }, [categories]);

  const loadTaskLogs = useCallback(async (taskId: string) => {
    setLoadingLogIds((prev) => new Set(prev).add(taskId));
    try {
      const logs = await fetchAgentTaskLogs(taskId);
      setLogsByTaskId((prev) => ({ ...prev, [taskId]: logs }));
      if (logs[0]?.summary) {
        setLatestSummaryByTaskId((prev) => ({
          ...prev,
          [taskId]: logs[0].summary ?? "",
        }));
      }
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "実行履歴の取得に失敗しました。",
        "danger",
      );
    } finally {
      setLoadingLogIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  }, [showToast]);

  const handleToggleLogs = (taskId: string) => {
    const isCurrentlyOpen = expandedLogIds.has(taskId);
    setExpandedLogIds((prev) => {
      const next = new Set(prev);
      if (isCurrentlyOpen) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });

    if (!isCurrentlyOpen) {
      void loadTaskLogs(taskId);
    }
  };

  const handleToggleActive = async (task: AgentTask) => {
    if (togglingTaskId) {
      return;
    }
    const nextActive = !task.isActive;
    setTogglingTaskId(task.id);
    try {
      const updated = await updateAgentTask(task.id, { isActive: nextActive });
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? { ...item, ...updated, isActive: nextActive }
            : item,
        ),
      );
      showToast(
        nextActive ? "自動探索を有効にしました。" : "自動探索を停止しました。",
      );
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "状態の切り替えに失敗しました。",
        "danger",
      );
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleRunNow = async (task: AgentTask) => {
    if (runningTaskId) {
      return;
    }
    setRunningTaskId(task.id);
    try {
      const result = await runAgentTask(task.id);
      showToast(result.summary, "success");

      setLatestSummaryByTaskId((prev) => ({
        ...prev,
        [task.id]: result.summary,
      }));
      setExpandedLogIds((prev) => new Set(prev).add(task.id));

      const [updatedTasks, updatedLogs] = await Promise.all([
        fetchAgentTasks().catch(() => null),
        fetchAgentTaskLogs(task.id).catch(() => null),
      ]);

      if (updatedTasks) {
        setTasks(updatedTasks);
      }
      if (updatedLogs) {
        setLogsByTaskId((prev) => ({ ...prev, [task.id]: updatedLogs }));
      } else if (result.log) {
        setLogsByTaskId((prev) => ({
          ...prev,
          [task.id]: [result.log!, ...(prev[task.id] ?? [])],
        }));
      }

      if (normalizeActionMode(task.actionMode) === "auto_purchase") {
        void refreshMe();
      }
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "タスクの即時実行に失敗しました。",
        "danger",
      );
    } finally {
      setRunningTaskId(null);
    }
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (task: AgentTask) => {
    const fc = task.filterConditions ?? {};
    setEditingTask(task);
    setForm({
      name: task.name,
      searchQuery: task.searchQuery,
      categoryId: fc.categoryId ? String(fc.categoryId) : "",
      maxPrice:
        fc.maxPrice !== null && fc.maxPrice !== undefined
          ? String(fc.maxPrice)
          : "",
      maxWidthMm:
        fc.maxWidthMm !== null && fc.maxWidthMm !== undefined
          ? String(fc.maxWidthMm)
          : "",
      actionMode: normalizeActionMode(task.actionMode),
      targetNegotiationPrice:
        task.targetNegotiationPrice !== null &&
        task.targetNegotiationPrice !== undefined
          ? String(task.targetNegotiationPrice)
          : "",
      intervalMinutes: String(task.intervalMinutes || 60),
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSaveForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError("タスク名を入力してください。");
      return;
    }
    if (!form.searchQuery.trim()) {
      setFormError("探したい条件（キーワード）を入力してください。");
      return;
    }

    const parsedCategoryId = form.categoryId ? Number(form.categoryId) : null;
    const parsedMaxPrice = parseOptionalPositiveInt(form.maxPrice);
    const parsedMaxWidthMm = parseOptionalPositiveInt(form.maxWidthMm);
    const parsedNegotiationPrice =
      form.actionMode === "negotiate"
        ? parseOptionalPositiveInt(form.targetNegotiationPrice)
        : null;
    const parsedInterval = Number(form.intervalMinutes) || 60;

    if (form.actionMode === "negotiate" && parsedNegotiationPrice === null) {
      setFormError("自動交渉を選択した場合は希望交渉額を入力してください。");
      return;
    }

    const filterConditions: AgentFilterConditions = {};
    if (parsedCategoryId && Number.isInteger(parsedCategoryId)) {
      filterConditions.categoryId = parsedCategoryId;
    }
    if (parsedMaxPrice !== null) {
      filterConditions.maxPrice = parsedMaxPrice;
    }
    if (parsedMaxWidthMm !== null) {
      filterConditions.maxWidthMm = parsedMaxWidthMm;
    }

    const payload: CreateAgentTaskRequest = {
      name: form.name.trim(),
      searchQuery: form.searchQuery.trim(),
      filterConditions:
        Object.keys(filterConditions).length > 0 ? filterConditions : null,
      actionMode: form.actionMode,
      targetNegotiationPrice: parsedNegotiationPrice,
      intervalMinutes: parsedInterval,
      isActive: editingTask ? editingTask.isActive : true,
    };

    setIsSavingForm(true);
    try {
      if (editingTask) {
        await updateAgentTask(editingTask.id, payload);
        showToast("自動探索タスクを更新しました。", "success");
      } else {
        await createAgentTask(payload);
        showToast("自動探索タスクを登録しました。", "success");
      }
      setIsFormOpen(false);
      const updated = await fetchAgentTasks();
      setTasks(updated);
    } catch (err) {
      setFormError(
        isApiClientError(err)
          ? err.message
          : "タスクの保存に失敗しました。",
      );
    } finally {
      setIsSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteAgentTask(deleteTarget.id);
      setTasks((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast("自動探索タスクを削除しました。");
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "タスクの削除に失敗しました。",
        "danger",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const selectedModeMeta = AGENT_ACTION_MODE_OPTIONS.find(
    (opt) => opt.value === form.actionMode,
  );
  const modalPermissionWarning = getPermissionWarning(
    form.actionMode,
    aiSettings,
  );

  return (
    <div className="agents-page">
      <header className="agents-head">
        <div>
          <h1 className="agents-head__title">自動探索</h1>
          <p className="agents-head__desc">
            探したい条件を登録しておくと、定期的に新着商品を探索して通知・ウィッシュリスト追加・交渉・購入を行います。
          </p>
        </div>
        <Button variant="primary" onClick={openCreateModal}>
          <PlusIcon size={15} />
          <span>新しい条件を登録</span>
        </Button>
      </header>

      {aiSettings ? (
        <section className="agents-perm-bar" aria-label="自動実行の権限設定">
          <div className="agents-perm-list">
            <span className="agents-perm-item">
              <span
                className={`agents-perm-dot ${
                  aiSettings.allowAutoWishlist ? "agents-perm-dot--on" : ""
                }`.trim()}
              />
              <span>
                自動ウィッシュリスト：
                {aiSettings.allowAutoWishlist ? "許可" : "OFF"}
              </span>
            </span>

            <span className="agents-perm-item">
              <span
                className={`agents-perm-dot ${
                  aiSettings.allowAutoNegotiation ? "agents-perm-dot--on" : ""
                }`.trim()}
              />
              <span>
                自動交渉：{aiSettings.allowAutoNegotiation ? "許可" : "OFF"}
              </span>
            </span>

            <span className="agents-perm-item tabular-nums">
              <span
                className={`agents-perm-dot ${
                  aiSettings.allowAutoPurchase ? "agents-perm-dot--on" : ""
                }`.trim()}
              />
              <span>
                自動購入：
                {aiSettings.allowAutoPurchase
                  ? typeof aiSettings.maxAutoPurchasePrice === "number"
                    ? `許可（上限 ${formatPrice(aiSettings.maxAutoPurchasePrice)}）`
                    : "許可"
                  : "OFF"}
              </span>
            </span>
          </div>

          <Link to="/settings/ai" className="agents-perm-link">
            <SlidersIcon size={13} />
            <span>AI設定を変更</span>
          </Link>
        </section>
      ) : null}

      {errorMessage ? (
        <div className="agents-error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState message="自動探索タスクを読み込んでいます..." />
      ) : tasks.length === 0 ? (
        <section className="agents-empty">
          <h2 className="agents-empty__title">
            登録された自動探索タスクはまだありません
          </h2>
          <p className="agents-empty__desc">
            探したいキーワード・上限価格・サイズ条件を登録するか、右下の「アシスタント」から自然言語で登録できます。
          </p>
          <Button variant="primary" size="sm" onClick={openCreateModal}>
            <PlusIcon size={14} />
            <span>最初のタスクを登録する</span>
          </Button>
        </section>
      ) : (
        <section className="agents-list" aria-label="登録済みタスク一覧">
          {tasks.map((task) => {
            const fc = task.filterConditions ?? {};
            const categoryName = fc.categoryId
              ? categoryNameMap.get(fc.categoryId) ?? `カテゴリ #${fc.categoryId}`
              : null;
            const permWarn = task.isActive
              ? getPermissionWarning(task.actionMode, aiSettings)
              : null;
            const isExpanded = expandedLogIds.has(task.id);
            const isLoadingLogs = loadingLogIds.has(task.id);
            const logs = logsByTaskId[task.id] ?? [];
            const recentSummary =
              latestSummaryByTaskId[task.id] ??
              task.latestLog?.summary ??
              task.lastSummary ??
              null;

            return (
              <article
                key={task.id}
                className={`agent-card ${
                  task.isActive ? "" : "agent-card--inactive"
                }`.trim()}
              >
                <div className="agent-card__top">
                  <div className="agent-card__identity">
                    <div className="agent-card__title-row">
                      <h2 className="agent-card__name">{task.name}</h2>
                      <span
                        className={`agent-badge ${
                          task.isActive ? "agent-badge--active" : ""
                        }`.trim()}
                      >
                        {task.isActive ? "稼働中" : "停止中"}
                      </span>
                      <span className="agent-badge agent-badge--mode">
                        {formatAgentActionModeLabel(task.actionMode)}
                      </span>
                    </div>
                    <p className="agent-card__query">
                      探す条件：「{task.searchQuery}」
                    </p>
                  </div>

                  <label className="agent-toggle-label">
                    <input
                      type="checkbox"
                      className="agent-toggle-input"
                      checked={task.isActive}
                      disabled={togglingTaskId === task.id}
                      onChange={() => void handleToggleActive(task)}
                    />
                    <span>{task.isActive ? "有効" : "停止"}</span>
                  </label>
                </div>

                <div className="agent-card__chips tabular-nums">
                  {categoryName ? (
                    <span className="agent-chip">カテゴリ：{categoryName}</span>
                  ) : null}
                  {fc.minPrice !== null && fc.minPrice !== undefined ? (
                    <span className="agent-chip">
                      下限：{formatPrice(fc.minPrice)}
                    </span>
                  ) : null}
                  {fc.maxPrice !== null && fc.maxPrice !== undefined ? (
                    <span className="agent-chip">
                      上限：{formatPrice(fc.maxPrice)}
                    </span>
                  ) : null}
                  {fc.maxWidthMm !== null && fc.maxWidthMm !== undefined ? (
                    <span className="agent-chip">
                      幅：{fc.maxWidthMm} mm以下
                    </span>
                  ) : null}
                  {normalizeActionMode(task.actionMode) === "negotiate" &&
                  typeof task.targetNegotiationPrice === "number" ? (
                    <span className="agent-chip">
                      希望交渉額：{formatPrice(task.targetNegotiationPrice)}
                    </span>
                  ) : null}
                </div>

                {permWarn ? (
                  <div className="agent-card__warn">
                    <span>{permWarn}</span>
                    <Link to="/settings/ai" className="agents-perm-link">
                      AI設定を開く
                    </Link>
                  </div>
                ) : null}

                <div className="agent-card__schedule tabular-nums">
                  <span>
                    実行間隔：{formatAgentIntervalLabel(task.intervalMinutes)}
                  </span>
                  <span>
                    前回実行：
                    {task.lastRunAt ? formatDateTime(task.lastRunAt) : "未実行"}
                  </span>
                  {task.nextRunAt && task.isActive ? (
                    <span>次回予定：{formatDateTime(task.nextRunAt)}</span>
                  ) : null}
                </div>

                {recentSummary ? (
                  <div className="agent-card__summary">
                    直近の結果：{recentSummary}
                  </div>
                ) : null}

                <div className="agent-card__actions">
                  <div className="agent-card__actions-left">
                    <Button
                      variant="secondary"
                      size="sm"
                      isLoading={runningTaskId === task.id}
                      loadingLabel="実行中..."
                      onClick={() => void handleRunNow(task)}
                    >
                      <PlayIcon size={13} />
                      <span>今すぐ実行</span>
                    </Button>

                    <button
                      type="button"
                      className="agent-logs-toggle"
                      aria-expanded={isExpanded}
                      onClick={() => handleToggleLogs(task.id)}
                    >
                      <span>実行履歴を見る</span>
                      <span
                        className={`agent-logs-chevron ${
                          isExpanded ? "agent-logs-chevron--open" : ""
                        }`.trim()}
                      >
                        <ChevronDownIcon size={14} />
                      </span>
                    </button>
                  </div>

                  <div className="agent-card__actions-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(task)}
                    >
                      <EditIcon size={13} />
                      <span>編集</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="agent-delete-btn"
                      onClick={() => setDeleteTarget(task)}
                    >
                      <TrashIcon size={13} />
                      <span>削除</span>
                    </Button>
                  </div>
                </div>

                {isExpanded ? (
                  <div className="agent-logs-panel" aria-label="実行履歴">
                    {isLoadingLogs ? (
                      <LoadingState
                        message="実行履歴を読み込んでいます..."
                        inline
                      />
                    ) : logs.length === 0 ? (
                      <p className="agent-logs-empty">
                        まだ実行履歴はありません。「今すぐ実行」から動作を確認できます。
                      </p>
                    ) : (
                      logs.map((log) => {
                        const matchedCount = Array.isArray(log.matchedItemIds)
                          ? log.matchedItemIds.length
                          : 0;
                        const actions = Array.isArray(log.actionsTaken)
                          ? log.actionsTaken
                          : [];
                        const statusLower = (log.status ?? "").toLowerCase();
                        const statusClass =
                          statusLower === "error" || statusLower === "failed"
                            ? "agent-log-status agent-log-status--error"
                            : statusLower === "success" ||
                                statusLower === "completed" ||
                                statusLower === "ok"
                              ? "agent-log-status agent-log-status--ok"
                              : "agent-log-status";

                        return (
                          <div key={log.id} className="agent-log-item">
                            <div className="agent-log-item__head">
                              <span className="agent-log-item__meta tabular-nums">
                                <span className={statusClass}>
                                  {formatAgentLogStatusLabel(log.status)}
                                </span>
                                <span>一致 {matchedCount}件</span>
                              </span>
                              <span className="agent-log-item__time tabular-nums">
                                {formatDateTime(log.executedAt)}
                              </span>
                            </div>

                            {log.summary ? (
                              <p className="agent-log-item__summary">
                                {log.summary}
                              </p>
                            ) : null}

                            {actions.length > 0 ? (
                              <ul className="agent-log-actions">
                                {actions.map((entry, idx) => {
                                  const formatted =
                                    formatActionTakenEntry(entry);
                                  return (
                                    <li key={`${log.id}_act_${idx}`}>
                                      <span>{formatted.text}</span>
                                      {formatted.itemId ? (
                                        <Link to={`/items/${formatted.itemId}`}>
                                          商品を見る
                                        </Link>
                                      ) : null}
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : null}
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </section>
      )}

      <Modal
        isOpen={isFormOpen}
        title={
          editingTask
            ? "自動探索タスクを編集"
            : "新しい自動探索タスクを登録"
        }
        onClose={() => {
          if (!isSavingForm) {
            setIsFormOpen(false);
          }
        }}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isSavingForm}
              onClick={() => setIsFormOpen(false)}
            >
              キャンセル
            </Button>
            <Button
              type="submit"
              form="agent-task-form"
              variant="primary"
              size="sm"
              isLoading={isSavingForm}
            >
              {editingTask ? "変更を保存" : "タスクを登録"}
            </Button>
          </>
        }
      >
        <form
          id="agent-task-form"
          className="agent-form"
          onSubmit={handleSaveForm}
          noValidate
        >
          {formError ? (
            <div className="agents-error" role="alert">
              {formError}
            </div>
          ) : null}

          <Input
            label="タスク名"
            type="text"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder="例: 数学の参考書を3000円以下で探す"
            required
          />

          <Input
            label="探したい条件（キーワード）"
            type="text"
            value={form.searchQuery}
            onChange={(event) =>
              setForm({ ...form, searchQuery: event.target.value })
            }
            placeholder="例: 高校数学 チャート式 青チャート"
            required
          />

          <div className="agent-form-select-field">
            <label
              htmlFor="agent-category"
              className="agent-form-select-label"
            >
              <span>カテゴリ</span>
              <span className="ui-field__optional">任意</span>
            </label>
            <select
              id="agent-category"
              className="agent-form-select"
              value={form.categoryId}
              onChange={(event) =>
                setForm({ ...form, categoryId: event.target.value })
              }
            >
              <option value="">すべてのカテゴリ</option>
              {categoryGroups.groups.map(({ parent, children }) =>
                children.length > 0 ? (
                  <optgroup key={parent.id} label={parent.name}>
                    <option value={String(parent.id)}>
                      {parent.name}（全般）
                    </option>
                    {children.map((child) => (
                      <option key={child.id} value={String(child.id)}>
                        {child.name}
                      </option>
                    ))}
                  </optgroup>
                ) : (
                  <option key={parent.id} value={String(parent.id)}>
                    {parent.name}
                  </option>
                ),
              )}
              {categoryGroups.orphans.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="agent-form-grid-2">
            <Input
              label="上限価格（円）"
              optionalLabel="任意"
              type="number"
              min={0}
              step={1}
              tabularNums
              value={form.maxPrice}
              onChange={(event) =>
                setForm({ ...form, maxPrice: event.target.value })
              }
              placeholder="3000"
            />
            <Input
              label="最大幅（mm）"
              optionalLabel="任意"
              type="number"
              min={0}
              step={1}
              tabularNums
              value={form.maxWidthMm}
              onChange={(event) =>
                setForm({ ...form, maxWidthMm: event.target.value })
              }
              placeholder="210"
            />
          </div>

          <div className="agent-form-select-field">
            <label
              htmlFor="agent-action-mode"
              className="agent-form-select-label"
            >
              <span>発見時のアクション</span>
              <span className="ui-field__required">必須</span>
            </label>
            <select
              id="agent-action-mode"
              className="agent-form-select"
              value={form.actionMode}
              onChange={(event) =>
                setForm({
                  ...form,
                  actionMode: normalizeActionMode(event.target.value),
                })
              }
            >
              {AGENT_ACTION_MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {selectedModeMeta ? (
              <span className="agent-form-mode-hint">
                {selectedModeMeta.description}
              </span>
            ) : null}
          </div>

          {modalPermissionWarning ? (
            <div className="agent-form-perm-notice" role="status">
              <span>{modalPermissionWarning}</span>
              <Link
                to="/settings/ai"
                onClick={() => setIsFormOpen(false)}
              >
                AI設定で権限を変更する
              </Link>
            </div>
          ) : null}

          {form.actionMode === "negotiate" ? (
            <Input
              label="希望交渉額（円）"
              type="number"
              min={100}
              step={1}
              tabularNums
              value={form.targetNegotiationPrice}
              onChange={(event) =>
                setForm({ ...form, targetNegotiationPrice: event.target.value })
              }
              placeholder="2500"
              required
            />
          ) : null}

          <div className="agent-form-select-field">
            <label
              htmlFor="agent-interval"
              className="agent-form-select-label"
            >
              <span>実行間隔</span>
              <span className="ui-field__required">必須</span>
            </label>
            <select
              id="agent-interval"
              className="agent-form-select tabular-nums"
              value={form.intervalMinutes}
              onChange={(event) =>
                setForm({ ...form, intervalMinutes: event.target.value })
              }
            >
              {AGENT_INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        title="自動探索タスクの削除"
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
          }
        }}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
            >
              キャンセル
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              削除する
            </Button>
          </>
        }
      >
        「{deleteTarget?.name}」を削除します。この操作は取り消せません。
      </Modal>
    </div>
  );
}