// File: src/pages/WishlistsPage.tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ItemCard } from "../components/items/ItemCard";
import { Button } from "../components/ui/Button";
import { LoadingState } from "../components/ui/Spinner";
import { useUiActions } from "../contexts/UiActionContext";
import { isApiClientError } from "../lib/apiClient";
import { fetchWishlists, removeWishlist } from "../lib/phase3Api";
import type { WishlistItem } from "../types/api";
import "./WishlistsPage.css";

export function WishlistsPage() {
  const { showToast } = useUiActions();

  const [entries, setEntries] = useState<WishlistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [removingItemId, setRemovingItemId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const list = await fetchWishlists(controller.signal);
        setEntries(list);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "ほしい物リストの読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, []);

  const handleRemove = async (itemId: string) => {
    if (removingItemId) {
      return;
    }
    setRemovingItemId(itemId);
    try {
      await removeWishlist(itemId);
      setEntries((prev) => prev.filter((entry) => entry.itemId !== itemId));
      showToast("ほしい物リストから削除しました。");
    } catch (err) {
      showToast(
        isApiClientError(err)
          ? err.message
          : "ほしい物リストの削除に失敗しました。",
        "danger",
      );
    } finally {
      setRemovingItemId(null);
    }
  };

  return (
    <div className="wishlists-page">
      <header className="wishlists-header">
        <h1 className="wishlists-header__title">ほしい物リスト</h1>
        {!isLoading ? (
          <span className="wishlists-header__count tabular-nums">
            {entries.length}件
          </span>
        ) : null}
      </header>

      {errorMessage ? (
        <div className="home-error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState message="ほしい物リストを読み込んでいます..." />
      ) : entries.length === 0 ? (
        <section className="home-empty">
          <h2 className="home-empty__title">保存された商品はまだありません</h2>
          <p className="home-empty__desc">
            気になる商品の詳細ページから「ほしい物に保存」すると、ここに一覧表示されます。
          </p>
          <div className="home-empty__actions">
            <Link to="/items">
              <Button variant="primary" size="sm">
                商品を探す
              </Button>
            </Link>
          </div>
        </section>
      ) : (
        <section className="wishlists-grid" aria-label="保存済み商品">
          {entries
            .filter((entry) => Boolean(entry.item))
            .map((entry) => (
            <div key={entry.id} className="wishlist-entry">
              <ItemCard item={entry.item} />
              <div className="wishlist-entry__footer">
                {entry.note ? (
                  <div className="wishlist-entry__note" title={entry.note}>
                    {entry.note}
                  </div>
                ) : null}
                <div className="wishlist-entry__meta-row">
                  <span className="wishlist-entry__source">
                    {entry.addedBy === "agent" ? "自動探索で追加" : ""}
                  </span>
                  <button
                    type="button"
                    className="wishlist-entry__remove"
                    disabled={removingItemId === entry.itemId}
                    onClick={() => void handleRemove(entry.itemId)}
                  >
                    {removingItemId === entry.itemId ? "解除中..." : "リストから外す"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}