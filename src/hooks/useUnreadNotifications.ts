// File: src/hooks/useUnreadNotifications.ts
import { useCallback, useEffect, useState } from "react";
import { isApiClientError } from "../lib/apiClient";
import { fetchNotifications } from "../lib/socialApi";
import type { NotificationItem } from "../types/api";

const POLL_INTERVAL_MS = 20_000;

export function useUnreadNotifications(enabled: boolean) {
  const [unreadItems, setUnreadItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnread = useCallback(
    async (signal?: AbortSignal) => {
      if (!enabled) {
        return;
      }
      try {
        const res = await fetchNotifications(true, signal);
        if (signal?.aborted) {
          return;
        }
        setUnreadItems(res.items);
        setUnreadCount(res.unreadCount);
      } catch (err) {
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
    },
    [enabled],
  );

  useEffect(() => {
    if (!enabled) {
      setUnreadItems([]);
      setUnreadCount(0);
      return;
    }

    let currentController: AbortController | null = null;

    const runFetch = () => {
      currentController?.abort();
      const controller = new AbortController();
      currentController = controller;
      void refreshUnread(controller.signal);
    };

    runFetch();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        runFetch();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        runFetch();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      currentController?.abort();
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, refreshUnread]);

  return {
    unreadItems,
    unreadCount,
    setUnreadCount,
    refreshUnread,
  };
}