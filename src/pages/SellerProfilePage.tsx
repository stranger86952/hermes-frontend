// File: src/pages/SellerProfilePage.tsx
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ItemCard } from "../components/items/ItemCard";
import { ArrowLeftIcon, StarIcon } from "../components/ui/Icons";
import { LoadingState } from "../components/ui/Spinner";
import { isApiClientError } from "../lib/apiClient";
import { fetchItems, fetchPublicUser } from "../lib/commerceApi";
import type { ItemSummary, PublicUser } from "../types/api";
import "./SellerProfilePage.css";

export function SellerProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const [seller, setSeller] = useState<PublicUser | null>(null);
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      return;
    }
    const controller = new AbortController();
    (async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const [user, list] = await Promise.all([
          fetchPublicUser(userId, controller.signal),
          fetchItems({ sellerId: userId }, controller.signal),
        ]);
        if (controller.signal.aborted) {
          return;
        }
        setSeller(user);
        setItems(Array.isArray(list.items) ? list.items : []);
      } catch (err) {
        if (!controller.signal.aborted) {
          setErrorMessage(
            isApiClientError(err)
              ? err.message
              : "プロフィールを読み込めませんでした。",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();
    return () => controller.abort();
  }, [userId]);

  if (isLoading) {
    return (
      <div className="seller-profile">
        <LoadingState message="プロフィールを読み込んでいます..." />
      </div>
    );
  }

  if (errorMessage || !seller) {
    return (
      <div className="seller-profile">
        <Link to="/items" className="seller-profile__back">
          <ArrowLeftIcon size={14} />
          <span>商品一覧へ戻る</span>
        </Link>
        <p className="seller-profile__error" role="alert">
          {errorMessage ?? "ユーザーが見つかりませんでした。"}
        </p>
      </div>
    );
  }

  return (
    <div className="seller-profile">
      <Link to="/items" className="seller-profile__back">
        <ArrowLeftIcon size={14} />
        <span>商品一覧へ戻る</span>
      </Link>

      <section className="seller-profile__card">
        <div className="seller-profile__avatar">
          {seller.avatarUrl ? (
            <img src={seller.avatarUrl} alt={seller.displayName} />
          ) : (
            <span>{seller.displayName.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <div className="seller-profile__info">
          <h1 className="seller-profile__name">{seller.displayName}</h1>
          <div className="seller-profile__rating tabular-nums">
            <StarIcon size={14} filled={seller.ratingCount > 0} />
            <span>
              {seller.ratingCount > 0
                ? `${seller.ratingAvg.toFixed(1)} (${seller.ratingCount}件の評価)`
                : "評価はまだありません"}
            </span>
          </div>
          {seller.bio ? (
            <p className="seller-profile__bio">{seller.bio}</p>
          ) : null}
        </div>
      </section>

      <section aria-label="この出品者の商品">
        <h2 className="seller-profile__section-title">
          この出品者の商品
          <span className="seller-profile__count tabular-nums">
            {items.length}件
          </span>
        </h2>
        {items.length === 0 ? (
          <p className="seller-profile__empty">
            現在出品中の商品はありません。
          </p>
        ) : (
          <div className="seller-profile__grid">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
