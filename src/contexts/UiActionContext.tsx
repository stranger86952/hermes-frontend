// File: src/contexts/UiActionContext.tsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { SizeCompareTarget } from "../components/items/SizeCompareModal";
import type { ToastItem, ToastTone } from "../components/ui/Toast";
import { apiClient, isApiClientError } from "../lib/apiClient";
import {
  sendNegotiationMessage,
  startOrGetNegotiation,
} from "../lib/socialApi";
import {
  deleteAiSession,
  deleteAiSessionMessage,
  extractMessageUiActions,
  fetchAiSessionMessages,
  fetchAiSessions,
  fetchAiSettings,
  resolveCompareReferenceObject,
  sendAiChat,
} from "../lib/aiApi";
import type {
  AiChatRequest,
  AiSession,
  CompareReferenceObject,
  ConfirmActionUiAction,
  FillListingFormUiAction,
  ItemSummary,
  UiAction,
} from "../types/api";
import { useAuth } from "./AuthContext";
import { useListingDraft } from "./ListingDraftContext";

const SESSION_NEW_SENTINEL = "__new__";

function getSessionStorageKey(userId: string): string {
  return `hermes_ai_active_session_${userId}`;
}

function readStoredSessionId(userId: string): string | null {
  try {
    return window.sessionStorage.getItem(getSessionStorageKey(userId));
  } catch {
    return null;
  }
}

function writeStoredSessionId(userId: string, value: string): void {
  try {
    window.sessionStorage.setItem(getSessionStorageKey(userId), value);
  } catch {
    // ストレージ無効環境ではスキップ
  }
}

export interface RouteNotice {
  announcement: string;
  previousPath: string | null;
  targetPathWithSearch: string;
}

export type ActionCardStatus = "pending" | "executing" | "done" | "dismissed";

export interface AssistantConfirmCard {
  id: string;
  kind: "confirm_action";
  payload: ConfirmActionUiAction["payload"];
  status: ActionCardStatus;
  resultLinkPath?: string;
  resultLinkLabel?: string;
  errorMessage?: string;
}

export interface AssistantFillListingCard {
  id: string;
  kind: "fill_listing_form";
  payload: FillListingFormUiAction["payload"];
  status: ActionCardStatus;
}

export interface AssistantNavLink {
  id: string;
  label: string;
  path: string;
}

export type AssistantActionCard =
  | AssistantConfirmCard
  | AssistantFillListingCard;

export interface AssistantMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrls?: string[];
  itemCards?: ItemSummary[];
  actionCards?: AssistantActionCard[];
  navLinks?: AssistantNavLink[];
}

interface UiActionContextValue {
  dispatchUiActions: (actions: UiAction[]) => void;
  showToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  toasts: ToastItem[];
  routeNotice: RouteNotice | null;
  clearRouteNotice: () => void;
  goBackFromNotice: () => void;
  sizeCompareTarget: SizeCompareTarget | null;
  defaultCompareObject: CompareReferenceObject;
  openSizeCompare: (target: SizeCompareTarget) => void;
  closeSizeCompare: () => void;
  refreshAiSettings: () => Promise<void>;
  isAssistantOpen: boolean;
  openAssistant: () => void;
  closeAssistant: () => void;
  toggleAssistant: () => void;
  isAssistantExpanded: boolean;
  setAssistantExpanded: (expanded: boolean) => void;
  deleteSession: (sessionId: string) => Promise<void>;
  deleteAssistantMessage: (messageId: string) => Promise<void>;
  sessions: AiSession[];
  activeSessionId: string | null;
  isLoadingSessions: boolean;
  isLoadingHistory: boolean;
  assistantMessages: AssistantMessageItem[];
  isAssistantSending: boolean;
  selectSession: (sessionId: string) => Promise<void>;
  startNewSession: () => void;
  sendAssistantMessage: (text: string, imageUrls?: string[]) => Promise<void>;
  askAssistantFromHeader: (text: string) => Promise<void>;
  executeActionCard: (messageId: string, cardId: string) => Promise<void>;
  dismissActionCard: (messageId: string, cardId: string) => void;
}

const UiActionContext = createContext<UiActionContextValue | null>(null);

function createLocalId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildTargetPath(
  path: string,
  query?: Record<string, string | number | boolean | undefined>,
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (!query) {
    return normalizedPath;
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }

  const queryString = params.toString();
  return queryString ? `${normalizedPath}?${queryString}` : normalizedPath;
}

function buildInlineVisuals(actions: UiAction[]): {
  itemCards: ItemSummary[];
  actionCards: AssistantActionCard[];
  navLinks: AssistantNavLink[];
} {
  const itemCards: ItemSummary[] = [];
  const actionCards: AssistantActionCard[] = [];
  const navLinks: AssistantNavLink[] = [];

  for (const action of actions) {
    if (action.type === "SHOW_ITEM_CARDS" && Array.isArray(action.payload.items)) {
      itemCards.push(...action.payload.items);
    } else if (action.type === "NAVIGATE") {
      // AI本文が「ボタンから開けます」と案内しても実物が無い、という不整合を防ぐため
      // 遷移先リンクをチャット内にも必ず表示する (自動遷移後でも履歴から辿れる)。
      navLinks.push({
        id: createLocalId("nav"),
        label: action.announcement ?? "画面を開く",
        path: buildTargetPath(action.payload.path, action.payload.query),
      });
    } else if (action.type === "FILL_LISTING_FORM") {
      actionCards.push({
        id: createLocalId("fill"),
        kind: "fill_listing_form",
        payload: action.payload,
        status: "pending",
      });
    } else if (action.type === "CONFIRM_ACTION") {
      actionCards.push({
        id: createLocalId("confirm"),
        kind: "confirm_action",
        payload: action.payload,
        status: "pending",
      });
    }
  }

  return { itemCards, actionCards, navLinks };
}

function extractNegotiationParams(
  payload: ConfirmActionUiAction["payload"],
): { itemId: string | null; proposedPrice?: number; body: string } {
  const apiBody = payload.apiBody ?? {};
  let itemId =
    payload.itemId ??
    (typeof apiBody.itemId === "string" ? apiBody.itemId : null);

  if (!itemId && payload.apiEndpoint) {
    const match = payload.apiEndpoint.match(/\/items\/([^/]+)/);
    if (match?.[1]) {
      itemId = match[1];
    }
  }

  const rawPrice = payload.proposedPrice ?? apiBody.proposedPrice;
  const parsedPrice =
    typeof rawPrice === "number"
      ? rawPrice
      : typeof rawPrice === "string" && rawPrice.trim() !== ""
        ? Number(rawPrice)
        : undefined;

  const rawBody =
    payload.body ??
    payload.message ??
    (typeof apiBody.body === "string" ? apiBody.body : undefined) ??
    (typeof apiBody.message === "string" ? apiBody.message : undefined);

  const body =
    rawBody && rawBody.trim()
      ? rawBody.trim()
      : parsedPrice
        ? `${parsedPrice.toLocaleString("ja-JP")}円での購入を検討しています。ご検討いただけますと幸いです。`
        : "購入を検討しています。お値下げのご相談は可能でしょうか。";

  return {
    itemId,
    proposedPrice:
      parsedPrice !== undefined && Number.isFinite(parsedPrice)
        ? Math.round(parsedPrice)
        : undefined,
    body,
  };
}

export function UiActionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refreshMe } = useAuth();
  const { setListingDraft } = useListingDraft();

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [routeNotice, setRouteNotice] = useState<RouteNotice | null>(null);
  const [sizeCompareTarget, setSizeCompareTarget] =
    useState<SizeCompareTarget | null>(null);
  const [defaultCompareObject, setDefaultCompareObject] =
    useState<CompareReferenceObject>("a4_paper");

  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [isAssistantExpanded, setIsAssistantExpanded] = useState(false);
  const [sessions, setSessions] = useState<AiSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isAssistantSending, setIsAssistantSending] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<
    AssistantMessageItem[]
  >([]);

  const hasAutoRestoredRef = useRef(false);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof window.setTimeout>>>(
    new Map(),
  );

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "default") => {
      const id = createLocalId("toast");
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
      toastTimersRef.current.set(id, timer);
    },
    [],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const refreshAiSettings = useCallback(async () => {
    if (!user) {
      setDefaultCompareObject("a4_paper");
      return;
    }
    try {
      const settings = await fetchAiSettings();
      setDefaultCompareObject(
        resolveCompareReferenceObject(settings.defaultCompareObject, "a4_paper"),
      );
    } catch {
      // 未設定・未取得時は既定の a4_paper を維持
    }
  }, [user]);

  const selectSession = useCallback(
    async (sessionId: string) => {
      if (!user) {
        return;
      }
      setActiveSessionId(sessionId);
      writeStoredSessionId(user.id, sessionId);
      setIsLoadingHistory(true);
      try {
        const list = await fetchAiSessionMessages(sessionId);
        const mapped: AssistantMessageItem[] = list.map((msg) => {
          const actions = extractMessageUiActions(msg);
          const { itemCards, actionCards, navLinks } = buildInlineVisuals(actions);
          return {
            id: msg.id,
            role: msg.role === "user" ? "user" : "assistant",
            content: msg.content,
            imageUrls:
              Array.isArray(msg.attachedImageUrls) &&
              msg.attachedImageUrls.length > 0
                ? msg.attachedImageUrls
                : undefined,
            itemCards: itemCards.length > 0 ? itemCards : undefined,
            actionCards: actionCards.length > 0 ? actionCards : undefined,
            navLinks: navLinks.length > 0 ? navLinks : undefined,
          };
        });
        setAssistantMessages(mapped);
      } catch (err) {
        showToast(
          isApiClientError(err)
            ? err.message
            : "会話履歴の読み込みに失敗しました。",
          "danger",
        );
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [showToast, user],
  );

  const loadSessions = useCallback(
    async (allowAutoRestore = false) => {
      if (!user) {
        return;
      }
      setIsLoadingSessions(true);
      try {
        const list = await fetchAiSessions();
        setSessions(list);

        if (allowAutoRestore && !hasAutoRestoredRef.current) {
          hasAutoRestoredRef.current = true;
          const stored = readStoredSessionId(user.id);
          if (stored === SESSION_NEW_SENTINEL || list.length === 0) {
            return;
          }
          const matched = stored
            ? list.find((s) => s.id === stored)
            : list[0];
          const target = matched ?? list[0];
          if (target) {
            void selectSession(target.id);
          }
        }
      } catch {
        // セッション取得失敗時は静かに継続
      } finally {
        setIsLoadingSessions(false);
      }
    },
    [selectSession, user],
  );

  useEffect(() => {
    hasAutoRestoredRef.current = false;
    if (!user) {
      setDefaultCompareObject("a4_paper");
      setSessions([]);
      setActiveSessionId(null);
      setAssistantMessages([]);
      return;
    }
    void refreshAiSettings();
  }, [user, refreshAiSettings]);

  useEffect(() => {
    if (isAssistantOpen && user) {
      void loadSessions(true);
    }
  }, [isAssistantOpen, user, loadSessions]);

  // 手動画面遷移時に前回の自動遷移通知バーを閉じる
  useEffect(() => {
    if (!routeNotice) {
      return;
    }
    const currentFullPath = `${location.pathname}${location.search}`;
    if (currentFullPath !== routeNotice.targetPathWithSearch) {
      setRouteNotice(null);
    }
  }, [location.pathname, location.search, routeNotice]);

  const clearRouteNotice = useCallback(() => {
    setRouteNotice(null);
  }, []);

  const goBackFromNotice = useCallback(() => {
    if (!routeNotice) {
      return;
    }
    const destination = routeNotice.previousPath;
    setRouteNotice(null);
    if (destination) {
      navigate(destination);
    } else {
      navigate(-1);
    }
  }, [navigate, routeNotice]);

  const openSizeCompare = useCallback((target: SizeCompareTarget) => {
    setSizeCompareTarget(target);
  }, []);

  const closeSizeCompare = useCallback(() => {
    setSizeCompareTarget(null);
  }, []);

  const executeAutoUiActions = useCallback(
    (actions: UiAction[]) => {
      const currentFullPath = `${location.pathname}${location.search}`;

      for (const action of actions) {
        switch (action.type) {
          case "NAVIGATE": {
            if (action.executionMode === "auto") {
              const target = buildTargetPath(
                action.payload.path,
                action.payload.query,
              );
              setRouteNotice({
                announcement:
                  action.announcement ?? "条件に合わせて画面を切り替えました",
                previousPath:
                  currentFullPath !== target ? currentFullPath : null,
                targetPathWithSearch: target,
              });
              navigate(target);
            }
            break;
          }
          case "OPEN_SIZE_COMPARE": {
            setSizeCompareTarget({
              itemId: action.payload.itemId,
              title: action.payload.title,
              imageUrl: action.payload.imageUrl,
              widthMm: action.payload.widthMm,
              depthMm: action.payload.depthMm,
              heightMm: action.payload.heightMm,
              referenceObject: action.payload.referenceObject,
            });
            break;
          }
          case "SHOW_TOAST": {
            showToast(action.payload.message);
            break;
          }
          case "SET_ASSISTANT_DISPLAY": {
            setIsAssistantOpen(true);
            setIsAssistantExpanded(action.payload.mode === "full");
            break;
          }
          default:
            break;
        }
      }
    },
    [location.pathname, location.search, navigate, showToast],
  );

  const dispatchUiActions = useCallback(
    (actions: UiAction[]) => {
      executeAutoUiActions(actions);
      const { itemCards, actionCards, navLinks } = buildInlineVisuals(actions);
      if (itemCards.length > 0 || actionCards.length > 0 || navLinks.length > 0) {
        setAssistantMessages((prev) => [
          ...prev,
          {
            id: createLocalId("msg"),
            role: "assistant",
            content:
              actions.find((a) => a.announcement)?.announcement ??
              "確認事項があります。",
            itemCards: itemCards.length > 0 ? itemCards : undefined,
            actionCards: actionCards.length > 0 ? actionCards : undefined,
            navLinks: navLinks.length > 0 ? navLinks : undefined,
          },
        ]);
        setIsAssistantOpen(true);
      }
    },
    [executeAutoUiActions],
  );

  const startNewSession = useCallback(() => {
    hasAutoRestoredRef.current = true;
    setActiveSessionId(null);
    setAssistantMessages([]);
    if (user) {
      writeStoredSessionId(user.id, SESSION_NEW_SENTINEL);
    }
  }, [user]);

  const deleteSession = useCallback(
    async (sessionId: string) => {
      await deleteAiSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (sessionId === activeSessionId) {
        startNewSession();
      }
    },
    [activeSessionId, startNewSession],
  );

  const deleteAssistantMessage = useCallback(
    async (messageId: string) => {
      // サーバー保存済みメッセージ（履歴から読み込んだもの）は API で消す。
      // 送信直後のローカルメッセージはサーバー側の ID が分からないため、
      // 画面からだけ取り除く（セッションを開き直すと再表示される）。
      if (activeSessionId && !messageId.startsWith("msg_")) {
        await deleteAiSessionMessage(activeSessionId, messageId);
      }
      setAssistantMessages((prev) => prev.filter((m) => m.id !== messageId));
    },
    [activeSessionId],
  );

  const sendAssistantMessage = useCallback(
    async (text: string, imageUrls: string[] = []): Promise<void> => {
      const trimmed = text.trim();
      if ((!trimmed && imageUrls.length === 0) || isAssistantSending) {
        return;
      }

      const displayMessage = trimmed || "添付した画像について相談します。";

      const requestPayload: AiChatRequest = {
        sessionId: activeSessionId,
        message: displayMessage,
        imageUrls,
        currentPath: `${location.pathname}${location.search}`,
      };

      hasAutoRestoredRef.current = true;
      setAssistantMessages((prev) => [
        ...prev,
        {
          id: createLocalId("msg"),
          role: "user",
          content: displayMessage,
          imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
        },
      ]);
      setIsAssistantSending(true);

      try {
        const res = await sendAiChat(requestPayload);
        if (res.sessionId) {
          setActiveSessionId(res.sessionId);
          if (user) {
            writeStoredSessionId(user.id, res.sessionId);
          }
        }

        const { itemCards, actionCards, navLinks } = buildInlineVisuals(res.uiActions);
        setAssistantMessages((prev) => [
          ...prev,
          {
            id: createLocalId("msg"),
            role: "assistant",
            content: res.message,
            itemCards: itemCards.length > 0 ? itemCards : undefined,
            actionCards: actionCards.length > 0 ? actionCards : undefined,
            navLinks: navLinks.length > 0 ? navLinks : undefined,
          },
        ]);

        executeAutoUiActions(res.uiActions);

        if (user) {
          void loadSessions(false);
        }
      } catch (err) {
        const errorText =
          isApiClientError(err) && err.status === 401
            ? "アシスタントを利用するにはログインが必要です。"
            : isApiClientError(err)
              ? err.message
              : "応答の取得に失敗しました。少し時間をおいてお試しください。";

        setAssistantMessages((prev) => [
          ...prev,
          {
            id: createLocalId("msg"),
            role: "assistant",
            content: errorText,
          },
        ]);
      } finally {
        setIsAssistantSending(false);
      }
    },
    [
      activeSessionId,
      executeAutoUiActions,
      isAssistantSending,
      loadSessions,
      location.pathname,
      location.search,
      user,
    ],
  );

  const askAssistantFromHeader = useCallback(
    async (text: string) => {
      setIsAssistantOpen(true);
      await sendAssistantMessage(text, []);
    },
    [sendAssistantMessage],
  );

  const updateActionCard = useCallback(
    (
      messageId: string,
      cardId: string,
      updater: (card: AssistantActionCard) => AssistantActionCard,
    ) => {
      setAssistantMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.actionCards) {
            return msg;
          }
          return {
            ...msg,
            actionCards: msg.actionCards.map((card) =>
              card.id === cardId ? updater(card) : card,
            ),
          };
        }),
      );
    },
    [],
  );

  const dismissActionCard = useCallback(
    (messageId: string, cardId: string) => {
      updateActionCard(messageId, cardId, (card) => ({
        ...card,
        status: "dismissed",
      }));
    },
    [updateActionCard],
  );

  const executeActionCard = useCallback(
    async (messageId: string, cardId: string): Promise<void> => {
      const targetMsg = assistantMessages.find((m) => m.id === messageId);
      const targetCard = targetMsg?.actionCards?.find((c) => c.id === cardId);
      if (!targetCard || targetCard.status !== "pending") {
        return;
      }

      if (targetCard.kind === "fill_listing_form") {
        setListingDraft(targetCard.payload);
        updateActionCard(messageId, cardId, (card) => ({
          ...card,
          status: "done",
        }));
        showToast("出品フォームに下書きを反映しました。", "success");
        navigate("/sell");
        return;
      }

      if (!user) {
        showToast("この操作を実行するにはログインが必要です。", "danger");
        navigate("/login", {
          state: { from: `${location.pathname}${location.search}` },
        });
        return;
      }

      updateActionCard(messageId, cardId, (card) => ({
        ...card,
        status: "executing",
      }));

      try {
        const { payload } = targetCard;

        if (payload.actionType === "SEND_NEGOTIATION_OFFER") {
          const { itemId, proposedPrice, body } =
            extractNegotiationParams(payload);
          if (!itemId) {
            throw new Error("交渉対象の商品IDが特定できませんでした。");
          }

          const thread = await startOrGetNegotiation(itemId);
          await sendNegotiationMessage(thread.id, {
            body,
            ...(proposedPrice !== undefined ? { proposedPrice } : {}),
          });

          updateActionCard(messageId, cardId, (card) =>
            card.kind === "confirm_action"
              ? {
                  ...card,
                  status: "done",
                  resultLinkPath: `/negotiations/${thread.id}`,
                  resultLinkLabel: "交渉スレッドを見る",
                }
              : card,
          );
          showToast("交渉オファーを送信しました。", "success");
          return;
        }

        if (!payload.apiEndpoint || !payload.apiMethod) {
          throw new Error("実行先のエンドポイントが指定されていません。");
        }

        switch (payload.apiMethod) {
          case "POST":
            await apiClient.post(payload.apiEndpoint, payload.apiBody);
            break;
          case "PATCH":
            await apiClient.patch(payload.apiEndpoint, payload.apiBody);
            break;
          case "PUT":
            await apiClient.put(payload.apiEndpoint, payload.apiBody);
            break;
          case "DELETE":
            await apiClient.delete(payload.apiEndpoint);
            break;
        }

        await refreshMe();
        updateActionCard(messageId, cardId, (card) =>
          card.kind === "confirm_action"
            ? { ...card, status: "done", errorMessage: undefined }
            : card,
        );
        showToast("操作を完了しました。", "success");
      } catch (err) {
        const errMsg = isApiClientError(err)
          ? err.message
          : err instanceof Error
            ? err.message
            : "操作の実行に失敗しました。";
        updateActionCard(messageId, cardId, (card) =>
          card.kind === "confirm_action"
            ? { ...card, status: "pending", errorMessage: errMsg }
            : card,
        );
        showToast(errMsg, "danger");
      }
    },
    [
      assistantMessages,
      location.pathname,
      location.search,
      navigate,
      refreshMe,
      setListingDraft,
      showToast,
      updateActionCard,
      user,
    ],
  );

  const openAssistant = useCallback(() => setIsAssistantOpen(true), []);
  const closeAssistant = useCallback(() => {
    setIsAssistantOpen(false);
    setIsAssistantExpanded(false);
  }, []);
  const setAssistantExpanded = useCallback((expanded: boolean) => {
    setIsAssistantExpanded(expanded);
  }, []);
  const toggleAssistant = useCallback(
    () => setIsAssistantOpen((prev) => !prev),
    [],
  );

  const value = useMemo<UiActionContextValue>(
    () => ({
      dispatchUiActions,
      showToast,
      dismissToast,
      toasts,
      routeNotice,
      clearRouteNotice,
      goBackFromNotice,
      sizeCompareTarget,
      defaultCompareObject,
      openSizeCompare,
      closeSizeCompare,
      refreshAiSettings,
      isAssistantOpen,
      openAssistant,
      closeAssistant,
      isAssistantExpanded,
      setAssistantExpanded,
      deleteSession,
      deleteAssistantMessage,
      toggleAssistant,
      sessions,
      activeSessionId,
      isLoadingSessions,
      isLoadingHistory,
      assistantMessages,
      isAssistantSending,
      selectSession,
      startNewSession,
      sendAssistantMessage,
      askAssistantFromHeader,
      executeActionCard,
      dismissActionCard,
    }),
    [
      dispatchUiActions,
      showToast,
      dismissToast,
      toasts,
      routeNotice,
      clearRouteNotice,
      goBackFromNotice,
      sizeCompareTarget,
      defaultCompareObject,
      openSizeCompare,
      closeSizeCompare,
      refreshAiSettings,
      isAssistantOpen,
      openAssistant,
      closeAssistant,
      isAssistantExpanded,
      setAssistantExpanded,
      deleteSession,
      deleteAssistantMessage,
      toggleAssistant,
      sessions,
      activeSessionId,
      isLoadingSessions,
      isLoadingHistory,
      assistantMessages,
      isAssistantSending,
      selectSession,
      startNewSession,
      sendAssistantMessage,
      askAssistantFromHeader,
      executeActionCard,
      dismissActionCard,
    ],
  );

  return (
    <UiActionContext.Provider value={value}>
      {children}
    </UiActionContext.Provider>
  );
}

export function useUiActions(): UiActionContextValue {
  const ctx = useContext(UiActionContext);
  if (!ctx) {
    throw new Error("useUiActions must be used within UiActionProvider");
  }
  return ctx;
}