// File: src/hooks/useUnreadNotifications.ts
import { useEffect, useState } from "react";
import { apiClient, isApiClientError } from "../lib/apiClient";
import type { ListResponse, NotificationItem } from "../types/api";

const POLL_INTERVAL_MS = 20_000;

export function useUnreadNotifications(enabled: boolean) {
  const [unreadItems, setUnreadItems] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!enabled) {
      setUnreadItems([]);
      return;
    }

    let isMounted = true;
    let currentController: AbortController | null = null;

    const fetchUnread = async () => {
      currentController?.abort();
      const controller = new AbortController();
      currentController = controller;

      try {
        const response = await apiClient.get<
          ListResponse<NotificationItem> | NotificationItem[]
        >("/notifications", { unreadOnly: true }, controller.signal);

        if (!isMounted) {
          return;
        }

        const items = Array.isArray(response)
          ? response
          : Array.isArray(response?.items)
            ? response.items
            : [];
        setUnreadItems(items);
      } catch (err) {
        if (!isMounted) {
          return;
        }
        // Phase 3 未実装時の 404 や通信中断・未認証はUIエラーを出さず静かに無視する
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (
          isApiClientError(err) &&
          (err.status === 404 || err.status === 401 || err.status === 0)
        ) {
          return;
        }
      }
    };

    void fetchUnread();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchUnread();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchUnread();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      currentController?.abort();
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled]);

  return {
    unreadItems,
    unreadCount: unreadItems.length,
  };
}