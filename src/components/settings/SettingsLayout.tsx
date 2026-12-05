// File: src/components/settings/SettingsLayout.tsx
import { Link, NavLink, Outlet } from "react-router-dom";
import { ArrowLeftIcon } from "../ui/Icons";
import "./SettingsLayout.css";

export function SettingsLayout() {
  const tabClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? "settings-shell__tab settings-shell__tab--active"
      : "settings-shell__tab";

  return (
    <div className="settings-shell">
      <Link to="/mypage" className="settings-shell__back">
        <ArrowLeftIcon size={15} />
        <span>マイページへ戻る</span>
      </Link>

      <header className="settings-shell__head">
        <h1 className="settings-shell__title">設定</h1>
        <nav className="settings-shell__tabs" aria-label="設定カテゴリ">
          <NavLink to="/settings" end className={tabClass}>
            アカウント設定
          </NavLink>
          <NavLink to="/settings/ai" className={tabClass}>
            AI設定
          </NavLink>
        </nav>
      </header>

      <Outlet />
    </div>
  );
}