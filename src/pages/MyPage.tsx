// File: src/pages/MyPage.tsx
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ItemCard } from "../components/items/ItemCard";
import { Button } from "../components/ui/Button";
import {
  ChevronRightIcon,
  CopyIcon,
  EditIcon,
  LogOutIcon,
  StarIcon,
} from "../components/ui/Icons";
import { Modal } from "../components/ui/Modal";
import { LoadingState } from "../components/ui/Spinner";
import { useAuth } from "../contexts/AuthContext";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import { fetchItems } from "../lib/commerceApi";
import { formatPrice } from "../lib/formatters";
import type { ItemSummary } from "../types/api";
import "./MyPage.css";

export function MyPage() {
  const { user, logout } = useAuth();
  const { showToast } = useUiActions();
  const navigate = useNavigate();

  const [myItems, setMyItems] = useState<ItemSummary[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (!user) {
      return;
    }

    const controller = new AbortController();
    const loadMyItems = async () => {
      setIsLoadingItems(true);
      try {
        const res = await fetchItems({ sellerId: "me" }, controller.signal);
        setMyItems(res.items.slice(0, 4));
      } catch {
        if (!controller.signal.aborted) {
          setMyItems([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingItems(false);
        }
      }
    };

    void loadMyItems();
    return () => controller.abort();
  }, [user]);

  if (!user) {
    return null;
  }

  const handleCopyInviteCode = async () => {
    if (!user.inviteCode) {
      return;
    }
    try {
      await navigator.clipboard.writeText(user.inviteCode);
      showToast("招待コードをコピーしました。", "success");
    } catch {
      showToast("招待コードのコピーに失敗しました。", "danger");
    }
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setIsLogoutModalOpen(false);
      showToast("ログアウトしました。");
      navigate("/", { replace: true });
    } catch (err) {
      showToast(
        isApiClientError(err) ? err.message : "ログアウトに失敗しました。",
        "danger",
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="mypage">
      <section className="mypage-profile-card" aria-label="プロフィール">
        <div className="mypage-profile-top">
          <div className="mypage-identity">
            <div className="mypage-avatar">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.displayName} />
              ) : (
                <span>
                  {(user.displayName.trim() || user.email)
                    .charAt(0)
                    .toUpperCase()}
                </span>
              )}
            </div>

            <div className="mypage-identity__text">
              <h1 className="mypage-identity__name">{user.displayName}</h1>
              <div className="mypage-identity__meta">
                <span className="mypage-identity__rating tabular-nums">
                  <StarIcon size={14} filled={user.ratingCount > 0} />
                  <span>
                    {user.ratingCount > 0
                      ? `${user.ratingAvg.toFixed(1)} (${user.ratingCount}件)`
                      : "評価はまだありません"}
                  </span>
                </span>
                <span>{user.email}</span>
              </div>
            </div>
          </div>

          <div className="mypage-profile-actions">
            <Link to="/settings">
              <Button variant="secondary" size="sm">
                <EditIcon size={14} />
                <span>設定を編集</span>
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="mypage-logout-btn"
              onClick={() => setIsLogoutModalOpen(true)}
            >
              <LogOutIcon size={14} />
              <span>ログアウト</span>
            </Button>
          </div>
        </div>

        <p
          className={`mypage-bio ${user.bio ? "" : "mypage-bio--empty"}`.trim()}
        >
          {user.bio || "自己紹介は未設定です。「設定を編集」から登録できます。"}
        </p>
      </section>

      <section className="mypage-summary-grid" aria-label="残高とポイント">
        <div className="summary-card">
          <div className="summary-card__label">残高</div>
          <div className="summary-card__value tabular-nums">
            {formatPrice(user.wallet.balance)}
          </div>
          <div className="summary-card__sub">
            <span>購入・取引に使用可能</span>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-card__label">保有ポイント</div>
          <div className="summary-card__value tabular-nums">
            {user.wallet.points.toLocaleString("ja-JP")} pt
          </div>
          <div className="summary-card__sub">
            <span>1 pt = ¥1 相当</span>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-card__label">招待コード</div>
          <div className="summary-card__value tabular-nums">
            {user.inviteCode || "未発行"}
          </div>
          <div className="summary-card__sub">
            {user.inviteCode ? (
              <>
                <span>友人に共有できます</span>
                <button
                  type="button"
                  className="summary-card__copy"
                  onClick={() => void handleCopyInviteCode()}
                >
                  <CopyIcon size={12} />
                  <span>コピー</span>
                </button>
              </>
            ) : (
              <span>コードは自動で発行されます</span>
            )}
          </div>
        </div>
      </section>

      <section className="mypage-nav-grid" aria-label="アカウントメニュー">
        <Link to="/items?sellerId=me" className="mypage-nav-card">
          <span>
            <span className="mypage-nav-card__title">出品管理</span>
            <span className="mypage-nav-card__desc">
              出品中・売り切れ・下書きの管理
            </span>
          </span>
          <ChevronRightIcon size={16} />
        </Link>

        <Link to="/orders" className="mypage-nav-card">
          <span>
            <span className="mypage-nav-card__title">取引履歴</span>
            <span className="mypage-nav-card__desc">
              購入・発送状況の確認と相互評価
            </span>
          </span>
          <ChevronRightIcon size={16} />
        </Link>

        <Link to="/settings" className="mypage-nav-card">
          <span>
            <span className="mypage-nav-card__title">設定</span>
            <span className="mypage-nav-card__desc">
              プロフィール・住所・通知・決済設定
            </span>
          </span>
          <ChevronRightIcon size={16} />
        </Link>
        <Link to="/support" className="mypage-nav-card">
          <span>
            <span className="mypage-nav-card__title">運営への連絡</span>
            <span className="mypage-nav-card__desc">
              お問い合わせ作成・対応履歴の確認
            </span>
          </span>
          <ChevronRightIcon size={16} />
        </Link>
      </section>

      <section className="mypage-items-section" aria-label="最近の出品">
        <div className="mypage-items-head">
          <h2 className="mypage-items-head__title">最近の出品</h2>
          <Link to="/items?sellerId=me" className="mypage-items-head__link">
            <span>出品管理をすべて見る</span>
            <ChevronRightIcon size={15} />
          </Link>
        </div>

        {isLoadingItems ? (
          <LoadingState message="出品を読み込んでいます..." inline />
        ) : myItems.length === 0 ? (
          <div className="mypage-items-empty">
            <span>まだ出品している商品はありません。</span>
            <Link to="/sell">
              <Button variant="accent" size="sm">
                商品を出品する
              </Button>
            </Link>
          </div>
        ) : (
          <div className="mypage-items-grid">
            {myItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <Modal
        isOpen={isLogoutModalOpen}
        title="ログアウトの確認"
        onClose={() => setIsLogoutModalOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsLogoutModalOpen(false)}
            >
              キャンセル
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isLoggingOut}
              onClick={() => void handleConfirmLogout()}
            >
              ログアウトする
            </Button>
          </>
        }
      >
        現在のアカウントからログアウトします。よろしいですか。
      </Modal>
    </div>
  );
}