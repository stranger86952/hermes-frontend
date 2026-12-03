// File: src/components/layout/RootLayout.tsx
import { useEffect, useState } from "react";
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
import {
  ArrowRightIcon,
  BellIcon,
  MessageIcon,
  SearchIcon,
} from "../ui/Icons";
import { ToastViewport } from "../ui/Toast";
import { AssistantSheet } from "./AssistantSheet";
import "./RootLayout.css";

function getInitial(displayName: string, email: string): string {
  const source = displayName.trim() || email.trim() || "U";
  return source.charAt(0).toUpperCase();
}

export function RootLayout() {
  const { user, isLoading } = useAuth();
  const {
    toasts,
    dismissToast,
    routeNotice,
    goBackFromNotice,
    toggleAssistant,
    showToast,
  } = useUiActions();
  const { unreadCount } = useUnreadNotifications(Boolean(user));

  const location = useLocation();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");

  useEffect(() => {
    if (location.pathname === "/" || location.pathname === "/items") {
      const params = new URLSearchParams(location.search);
      setSearchInput(params.get("q") ?? "");
    }
  }, [location.pathname, location.search]);

  const handleOmniSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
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
    const targetBase = location.pathname === "/items" ? "/items" : "/";
    navigate(queryString ? `${targetBase}?${queryString}` : targetBase);
  };

  const handleNotificationClick = () => {
    if (unreadCount > 0) {
      showToast(`未読の通知が${unreadCount}件あります。`);
    } else {
      showToast("新しい通知はありません。");
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? "app-nav__link app-nav__link--active" : "app-nav__link";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <Link to="/" className="app-logo" aria-label="Hermes ホーム">
            <span className="app-logo__dot" aria-hidden="true" />
            <span>Hermes</span>
          </Link>

          <form
            className="omni-bar"
            role="search"
            onSubmit={handleOmniSubmit}
          >
            <span className="omni-bar__icon">
              <SearchIcon size={16} />
            </span>
            <input
              type="search"
              className="omni-bar__input"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="キーワードで探す、または条件を相談"
              aria-label="商品を検索"
            />
            <button
              type="button"
              className="omni-bar__assistant-btn"
              onClick={toggleAssistant}
              aria-label="アシスタントを開閉"
            >
              <MessageIcon size={14} />
              <span className="omni-bar__assistant-label">相談</span>
            </button>
            <button
              type="submit"
              className="omni-bar__submit"
              aria-label="検索を実行"
            >
              <ArrowRightIcon size={14} />
            </button>
          </form>

          <div className="app-header__actions">
            <nav className="app-nav" aria-label="メインナビゲーション">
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

            <Link to="/sell" className="app-sell-link">
              出品する
            </Link>

            {isLoading ? (
              <span className="app-avatar-skeleton" aria-hidden="true" />
            ) : user ? (
              <>
                <button
                  type="button"
                  className="app-icon-btn"
                  onClick={handleNotificationClick}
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
                <Link
                  to="/mypage"
                  className="app-avatar-link"
                  aria-label="マイページ"
                  title={user.displayName}
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.displayName}
                      className="app-avatar-link__img"
                    />
                  ) : (
                    <span>{getInitial(user.displayName, user.email)}</span>
                  )}
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="app-nav__link">
                  ログイン
                </Link>
                <Link to="/signup" className="app-nav__link">
                  新規登録
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="app-main">
        {routeNotice ? (
          <div className="route-notice" role="status">
            <span>{routeNotice.announcement}</span>
            <button
              type="button"
              className="route-notice__back"
              onClick={goBackFromNotice}
            >
              前の画面に戻る
            </button>
          </div>
        ) : null}

        <Outlet />
      </main>

      <AssistantSheet />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}