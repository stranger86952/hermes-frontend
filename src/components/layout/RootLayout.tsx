// File: src/components/layout/RootLayout.tsx
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useUiActions } from "../../contexts/UiActionContext";
import { useUnreadNotifications } from "../../hooks/useUnreadNotifications";
import { isApiClientError } from "../../lib/apiClient";
import { formatDateTime } from "../../lib/formatters";
import { fetchNotifications, markNotificationRead } from "../../lib/socialApi";
import type { NotificationItem } from "../../types/api";
import { SizeCompareModal } from "../items/SizeCompareModal";
import {
  ArrowRightIcon,
  BellIcon,
  ClockIcon,
  CloseIcon,
  LogOutIcon,
  MessageIcon,
  SearchIcon,
} from "../ui/Icons";
import { LoadingState } from "../ui/Spinner";
import { ToastViewport } from "../ui/Toast";
import { AppFooter } from "./AppFooter";
import { EventStrip } from "./EventStrip";
import { AssistantSheet } from "./AssistantSheet";
import hermesLogo from "../../assets/hermes-logo.svg";
import "./RootLayout.css";

function getInitial(displayName: string, email: string): string {
  const source = displayName.trim() || email.trim() || "U";
  return source.charAt(0).toUpperCase();
}

export function RootLayout() {
  const { user, isLoading, logout } = useAuth();
  const {
    toasts,
    dismissToast,
    routeNotice,
    clearRouteNotice,
    goBackFromNotice,
    sizeCompareTarget,
    defaultCompareObject,
    closeSizeCompare,
    toggleAssistant,
    askAssistantFromHeader,
    showToast,
  } = useUiActions();
  const { unreadCount, setUnreadCount, refreshUnread } = useUnreadNotifications(
    Boolean(user),
  );

  const location = useLocation();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem("hermes:search-history");
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed
            .filter((v): v is string => typeof v === "string")
            .slice(0, 10)
        : [];
    } catch {
      return [];
    }
  });
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const saveSearchHistory = (next: string[]) => {
    setSearchHistory(next);
    try {
      window.localStorage.setItem(
        "hermes:search-history",
        JSON.stringify(next),
      );
    } catch {
      // 保存できなくても検索自体は継続できる
    }
  };
  const [openMenu, setOpenMenu] = useState<"account" | "notifications" | null>(
    null,
  );
  const [allNotifications, setAllNotifications] = useState<NotificationItem[]>(
    [],
  );
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (location.pathname === "/" || location.pathname === "/items") {
      const params = new URLSearchParams(location.search);
      setSearchInput(params.get("q") ?? "");
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    setOpenMenu(null);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!openMenu) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        actionsRef.current &&
        !actionsRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    if (openMenu !== "notifications" || !user) {
      return;
    }

    const controller = new AbortController();
    const loadAll = async () => {
      setIsLoadingNotifications(true);
      try {
        const res = await fetchNotifications(false, controller.signal);
        if (!controller.signal.aborted) {
          setAllNotifications(res.items);
          setUnreadCount(res.unreadCount);
        }
      } catch {
        if (!controller.signal.aborted) {
          setAllNotifications([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingNotifications(false);
        }
      }
    };

    void loadAll();
    return () => controller.abort();
  }, [openMenu, user, setUnreadCount]);

  const handleOmniSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed) {
      saveSearchHistory(
        [trimmed, ...searchHistory.filter((h) => h !== trimmed)].slice(0, 10),
      );
      setIsHistoryOpen(false);
    }
    const isCatalogPath =
      location.pathname === "/" || location.pathname === "/items";
    const params = isCatalogPath
      ? new URLSearchParams(location.search)
      : new URLSearchParams();

    if (trimmed) {
      params.set("q", trimmed);
    } else {
      params.delete("q");
    }

    const queryString = params.toString();
    navigate(queryString ? `/items?${queryString}` : "/items");
  };

  const handleSelectHistory = (term: string) => {
    setSearchInput(term);
    setIsHistoryOpen(false);
    saveSearchHistory(
      [term, ...searchHistory.filter((h) => h !== term)].slice(0, 10),
    );
    navigate(`/items?q=${encodeURIComponent(term)}`);
  };

  const handleRemoveHistory = (term: string) => {
    saveSearchHistory(searchHistory.filter((h) => h !== term));
  };

  const handleClearHistory = () => {
    saveSearchHistory([]);
    try {
      window.localStorage.removeItem("hermes:search-history");
    } catch {
      // ignore
    }
  };

  const handleHeaderConsultClick = () => {
    const trimmed = searchInput.trim();
    if (trimmed) {
      setSearchInput("");
      void askAssistantFromHeader(trimmed);
      return;
    }
    toggleAssistant();
  };

  const handleLogout = async () => {
    setOpenMenu(null);
    try {
      await logout();
      showToast("ログアウトしました。");
      navigate("/", { replace: true });
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "ログアウトに失敗しました。",
        "danger",
      );
    }
  };

  const handleNotificationSelect = async (item: NotificationItem) => {
    setOpenMenu(null);
    if (!item.isRead) {
      try {
        const res = await markNotificationRead(item.id);
        setAllNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        );
        setUnreadCount(res.unreadCount);
      } catch {
        // 既読化に失敗しても該当画面への遷移自体は継続する
      }
    }
    if (item.linkUrl && item.linkUrl.startsWith("/")) {
      navigate(item.linkUrl);
    }
  };

  const handleMarkAllRead = async () => {
    const targets = allNotifications.filter((n) => !n.isRead);
    if (targets.length === 0 || isMarkingAllRead) {
      return;
    }

    setIsMarkingAllRead(true);
    try {
      await Promise.allSettled(
        targets.map((item) => markNotificationRead(item.id)),
      );
      setAllNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      await refreshUnread();
    } finally {
      setIsMarkingAllRead(false);
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? "app-nav__link app-nav__link--active" : "app-nav__link";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <Link to="/" className="app-logo" aria-label="Hermes ホーム">
            <img src={hermesLogo} alt="Hermes" className="app-logo__img" />
          </Link>

          <form
            className="omni-bar"
            role="search"
            onSubmit={handleOmniSubmit}
            onFocus={() => setIsHistoryOpen(true)}
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              ) {
                setIsHistoryOpen(false);
              }
            }}
          >
            <span className="omni-bar__icon">
              <SearchIcon size={16} />
            </span>
            <input
              type="search"
              className="omni-bar__input"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="キーワードで探す"
              aria-label="商品を検索またはアシスタントに相談"
            />
            <button
              type="button"
              className="omni-bar__assistant-btn"
              onClick={handleHeaderConsultClick}
              aria-label={
                searchInput.trim()
                  ? "入力内容をアシスタントに相談"
                  : "アシスタントを開閉"
              }
            >
              <span className="omni-bar__assistant-icon">
                <MessageIcon size={14} />
              </span>
              <span className="omni-bar__assistant-label">相談</span>
            </button>
            <button
              type="submit"
              className="omni-bar__submit"
              aria-label="検索を実行"
            >
              <ArrowRightIcon size={14} />
            </button>

            {isHistoryOpen &&
            searchHistory.filter(
              (h) =>
                !searchInput.trim() || h.includes(searchInput.trim()),
            ).length > 0 ? (
              <div className="search-history" aria-label="検索履歴">
                <div className="search-history__head">
                  <span>検索履歴</span>
                  <button
                    type="button"
                    className="search-history__clear"
                    onClick={handleClearHistory}
                  >
                    すべて削除
                  </button>
                </div>
                {searchHistory
                  .filter(
                    (h) =>
                      !searchInput.trim() ||
                      h.includes(searchInput.trim()),
                  )
                  .map((term) => (
                    <div key={term} className="search-history__item">
                      <button
                        type="button"
                        className="search-history__term"
                        onClick={() => handleSelectHistory(term)}
                      >
                        <ClockIcon size={13} />
                        <span>{term}</span>
                      </button>
                      <button
                        type="button"
                        className="search-history__remove"
                        aria-label={`${term} を履歴から削除`}
                        onClick={() => handleRemoveHistory(term)}
                      >
                        <CloseIcon size={12} />
                      </button>
                    </div>
                  ))}
              </div>
            ) : null}
          </form>

          <div className="app-header__actions" ref={actionsRef}>
            {isLoading ? (
              <span className="app-avatar-skeleton" aria-hidden="true" />
            ) : user ? (
              <>
                <nav className="app-nav" aria-label="メインナビゲーション">
                  <NavLink to="/events" className={navLinkClass}>
                    イベント
                  </NavLink>
                  <NavLink to="/negotiations" className={navLinkClass}>
                    交渉
                  </NavLink>
                  <NavLink to="/wishlists" className={navLinkClass}>
                    ほしい物
                  </NavLink>
                  <NavLink to="/agents" className={navLinkClass}>
                    自動探索
                  </NavLink>
                </nav>

                <span className="app-header__sep" aria-hidden="true" />

                <div className="app-menu-anchor">
                  <button
                    type="button"
                    className="app-icon-btn"
                    aria-haspopup="menu"
                    aria-expanded={openMenu === "notifications"}
                    onClick={() =>
                      setOpenMenu((prev) =>
                        prev === "notifications" ? null : "notifications",
                      )
                    }
                    aria-label={
                      unreadCount > 0
                        ? `未読通知 ${unreadCount}件`
                        : "通知を確認"
                    }
                  >
                    <BellIcon size={17} />
                    {unreadCount > 0 ? (
                      <span className="app-icon-btn__dot" aria-hidden="true" />
                    ) : null}
                  </button>

                  {openMenu === "notifications" ? (
                    <div
                      className="header-dropdown header-dropdown--wide"
                      role="menu"
                      aria-label="通知一覧"
                    >
                      <div className="header-notif__head">
                        <span className="tabular-nums">
                          通知
                          {unreadCount > 0 ? `（未読 ${unreadCount}件）` : ""}
                        </span>
                        {unreadCount > 0 ? (
                          <button
                            type="button"
                            className="header-notif__read-all"
                            disabled={isMarkingAllRead}
                            onClick={() => void handleMarkAllRead()}
                          >
                            {isMarkingAllRead
                              ? "更新中..."
                              : "すべて既読にする"}
                          </button>
                        ) : null}
                      </div>

                      {isLoadingNotifications ? (
                        <LoadingState
                          message="通知を読み込んでいます..."
                          inline
                        />
                      ) : allNotifications.length === 0 ? (
                        <div className="header-notif__empty">
                          通知はまだありません。
                        </div>
                      ) : (
                        <div className="header-notif__list">
                          {allNotifications.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              className={`header-notif__item ${
                                item.isRead ? "" : "header-notif__item--unread"
                              }`.trim()}
                              role="menuitem"
                              onClick={() =>
                                void handleNotificationSelect(item)
                              }
                            >
                              <div className="header-notif__row">
                                <span className="header-notif__title-wrap">
                                  {!item.isRead ? (
                                    <span
                                      className="header-notif__unread-dot"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  <span className="header-notif__title">
                                    {item.title}
                                  </span>
                                </span>
                                <span className="header-notif__time tabular-nums">
                                  {formatDateTime(item.createdAt)}
                                </span>
                              </div>
                              <span className="header-notif__body">
                                {item.body}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="app-menu-anchor">
                  <button
                    type="button"
                    className="app-avatar-btn"
                    aria-haspopup="menu"
                    aria-expanded={openMenu === "account"}
                    aria-label="アカウントメニュー"
                    title={user.displayName}
                    onClick={() =>
                      setOpenMenu((prev) =>
                        prev === "account" ? null : "account",
                      )
                    }
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.displayName}
                        className="app-avatar-btn__img"
                      />
                    ) : (
                      <span>{getInitial(user.displayName, user.email)}</span>
                    )}
                  </button>

                  {openMenu === "account" ? (
                    <div
                      className="header-dropdown"
                      role="menu"
                      aria-label="アカウントメニュー"
                    >
                      <Link
                        to={`/users/${user.id}`}
                        className="header-dropdown__profile header-dropdown__profile-link"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                      >
                        <div className="header-dropdown__name">
                          {user.displayName}
                        </div>
                        <div className="header-dropdown__email">
                          {user.email}
                        </div>
                      </Link>

                      <Link
                        to="/mypage"
                        className="header-dropdown__item"
                        role="menuitem"
                      >
                        マイページ
                      </Link>
                      <Link
                        to="/points"
                        className="header-dropdown__item"
                        role="menuitem"
                      >
                        ポイント・友達招待
                      </Link>
                      <Link
                        to="/items?sellerId=me"
                        className="header-dropdown__item"
                        role="menuitem"
                      >
                        出品管理
                      </Link>
                      <Link
                        to="/orders"
                        className="header-dropdown__item"
                        role="menuitem"
                      >
                        取引履歴
                      </Link>
                      <Link
                        to="/settings"
                        className="header-dropdown__item"
                        role="menuitem"
                      >
                        アカウント設定
                      </Link>
                      <Link
                        to="/settings/ai"
                        className="header-dropdown__item"
                        role="menuitem"
                      >
                        AI設定
                      </Link>

                      <div className="header-dropdown__mobile-group">
                        <div className="header-dropdown__divider" />
                        <Link
                          to="/negotiations"
                          className="header-dropdown__item"
                          role="menuitem"
                        >
                          交渉
                        </Link>
                        <Link
                          to="/wishlists"
                          className="header-dropdown__item"
                          role="menuitem"
                        >
                          ほしい物
                        </Link>
                        <Link
                          to="/agents"
                          className="header-dropdown__item"
                          role="menuitem"
                        >
                          自動探索
                        </Link>
                      </div>

                      <div className="header-dropdown__divider" />
                      <button
                        type="button"
                        className="header-dropdown__item header-dropdown__item--danger"
                        role="menuitem"
                        onClick={() => void handleLogout()}
                      >
                        <span>ログアウト</span>
                        <LogOutIcon size={14} />
                      </button>
                    </div>
                  ) : null}
                </div>

                <Link to="/sell" className="app-sell-link">
                  出品する
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="app-nav__link">
                  ログイン
                </Link>
                <Link to="/signup" className="app-signup-link">
                  新規登録
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <EventStrip />

      <main className="app-main">
        {routeNotice ? (
          <div className="route-notice" role="status">
            <span>{routeNotice.announcement}</span>
            <div className="route-notice__actions">
              <button
                type="button"
                className="route-notice__back"
                onClick={goBackFromNotice}
              >
                前の画面に戻る
              </button>
              <button
                type="button"
                className="route-notice__close"
                onClick={clearRouteNotice}
                aria-label="通知を閉じる"
              >
                <CloseIcon size={14} />
              </button>
            </div>
          </div>
        ) : null}

        <Outlet />
      </main>

      <AppFooter />

      <AssistantSheet />
      <SizeCompareModal
        target={sizeCompareTarget}
        defaultReferenceObject={defaultCompareObject}
        onClose={closeSizeCompare}
      />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}