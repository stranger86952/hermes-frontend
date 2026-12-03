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
import type { ToastItem, ToastTone } from "../components/ui/Toast";
import type {
  AiChatRequest,
  ConfirmActionUiAction,
  UiAction,
} from "../types/api";

export interface RouteNotice {
  announcement: string;
  previousPath: string | null;
  targetPathWithSearch: string;
}

export interface AssistantMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface PendingConfirmationItem {
  id: string;
  action: ConfirmActionUiAction["payload"];
}

interface UiActionContextValue {
  dispatchUiActions: (actions: UiAction[]) => void;
  showToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  toasts: ToastItem[];
  routeNotice: RouteNotice | null;
  clearRouteNotice: () => void;
  goBackFromNotice: () => void;
  isAssistantOpen: boolean;
  openAssistant: () => void;
  closeAssistant: () => void;
  toggleAssistant: () => void;
  assistantMessages: AssistantMessageItem[];
  pendingConfirmations: PendingConfirmationItem[];
  isAssistantSending: boolean;
  sendAssistantMessage: (text: string) => Promise<void>;
  confirmPendingAction: (id: string) => Promise<void>;
  dismissPendingAction: (id: string) => void;
}

const UiActionContext = createContext<UiActionContextValue | null>(null);

function createLocalId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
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

export function UiActionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [routeNotice, setRouteNotice] = useState<RouteNotice | null>(null);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [isAssistantSending, setIsAssistantSending] = useState(false);
  const [assistantSessionId] = useState<string | null>(null);
  const [assistantMessages, setAssistantMessages] = useState<
    AssistantMessageItem[]
  >([]);
  const [pendingConfirmations, setPendingConfirmations] = useState<
    PendingConfirmationItem[]
  >([]);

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

  // ユーザーが別の画面へ手動遷移した場合は前回の自動遷移通知バーを静かに閉じる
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

  const dispatchUiActions = useCallback(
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
                previousPath: currentFullPath !== target ? currentFullPath : null,
                targetPathWithSearch: target,
              });
              navigate(target);
            }
            break;
          }
          case "SHOW_TOAST": {
            showToast(action.payload.message);
            break;
          }
          case "CONFIRM_ACTION": {
            setPendingConfirmations((prev) => [
              ...prev,
              {
                id: createLocalId("confirm"),
                action: action.payload,
              },
            ]);
            setIsAssistantOpen(true);
            break;
          }
          case "SHOW_ITEM_CARDS":
          case "OPEN_SIZE_COMPARE":
          case "FILL_LISTING_FORM": {
            // Phase 2 / Phase 4 で専用ビュー・フォームストアへ接続する受け口
            if (action.announcement) {
              showToast(action.announcement);
            }
            break;
          }
        }
      }
    },
    [location.pathname, location.search, navigate, showToast],
  );

  const sendAssistantMessage = useCallback(
    async (text: string): Promise<void> => {
      const trimmed = text.trim();
      if (!trimmed || isAssistantSending) {
        return;
      }

      const requestPayload: AiChatRequest = {
        sessionId: assistantSessionId,
        message: trimmed,
        imageUrls: [],
        currentPath: `${location.pathname}${location.search}`,
      };

      setAssistantMessages((prev) => [
        ...prev,
        { id: createLocalId("msg"), role: "user", content: trimmed },
      ]);
      setIsAssistantSending(true);

      try {
        // Phase 4 で以下を POST /api/v1/ai/chat へ接続する:
        // const res = await apiClient.post<AiChatResponse>("/ai/chat", requestPayload);
        // setAssistantSessionId(res.sessionId);
        // setAssistantMessages((prev) => [...prev, { id: createLocalId("msg"), role: "assistant", content: res.message }]);
        // dispatchUiActions(res.uiActions);
        void requestPayload;

        setAssistantMessages((prev) => [
          ...prev,
          {
            id: createLocalId("msg"),
            role: "assistant",
            content:
              "アシスタントの応答機能は現在準備中です。上部の検索バーからキーワードで商品を絞り込むことができます。",
          },
        ]);
      } finally {
        setIsAssistantSending(false);
      }
    },
    [assistantSessionId, isAssistantSending, location.pathname, location.search],
  );

  const dismissPendingAction = useCallback((id: string) => {
    setPendingConfirmations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const confirmPendingAction = useCallback(
    async (id: string): Promise<void> => {
      const target = pendingConfirmations.find((item) => item.id === id);
      if (!target) {
        return;
      }
      // Phase 4 で target.action.apiMethod / apiEndpoint / apiBody を実行する受け口
      dismissPendingAction(id);
      showToast("この確認操作は次フェーズで有効になります。");
    },
    [dismissPendingAction, pendingConfirmations, showToast],
  );

  const openAssistant = useCallback(() => setIsAssistantOpen(true), []);
  const closeAssistant = useCallback(() => setIsAssistantOpen(false), []);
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
      isAssistantOpen,
      openAssistant,
      closeAssistant,
      toggleAssistant,
      assistantMessages,
      pendingConfirmations,
      isAssistantSending,
      sendAssistantMessage,
      confirmPendingAction,
      dismissPendingAction,
    }),
    [
      dispatchUiActions,
      showToast,
      dismissToast,
      toasts,
      routeNotice,
      clearRouteNotice,
      goBackFromNotice,
      isAssistantOpen,
      openAssistant,
      closeAssistant,
      toggleAssistant,
      assistantMessages,
      pendingConfirmations,
      isAssistantSending,
      sendAssistantMessage,
      confirmPendingAction,
      dismissPendingAction,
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