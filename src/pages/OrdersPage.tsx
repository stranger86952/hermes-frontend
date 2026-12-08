// File: src/pages/OrdersPage.tsx
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { ChevronRightIcon, PackageIcon } from "../components/ui/Icons";
import { LoadingState } from "../components/ui/Spinner";
import { isApiClientError } from "../lib/apiClient";
import {
  formatDateTime,
  formatPrice,
  formatShippingStatusLabel,
} from "../lib/formatters";
import { fetchOrders } from "../lib/commerceApi";
import type { OrderSummary } from "../types/api";
import "./OrdersPage.css";
import "./OrderAgentBadge.css";

export function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role: "buyer" | "seller" =
    searchParams.get("role") === "seller" ? "seller" : "buyer";

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const res = await fetchOrders(role, undefined, controller.signal);
        setOrders(res.items);
        setNextCursor(res.nextCursor);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "取引一覧の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [role]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) {
      return;
    }
    setIsLoadingMore(true);
    try {
      const res = await fetchOrders(role, nextCursor);
      setOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...res.items.filter((o) => !seen.has(o.id))];
      });
      setNextCursor(res.nextCursor);
    } catch (err) {
      setErrorMessage(
        isApiClientError(err)
          ? err.message
          : "追加の取引を読み込めませんでした。",
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const setRoleTab = (nextRole: "buyer" | "seller") => {
    const next = new URLSearchParams(searchParams);
    next.set("role", nextRole);
    setSearchParams(next);
  };

  return (
    <div className="orders-page">
      <header className="orders-header">
        <h1 className="orders-header__title">取引一覧</h1>
        <div className="orders-tabs" role="tablist" aria-label="取引種別">
          <button
            type="button"
            role="tab"
            aria-selected={role === "buyer"}
            className={`orders-tab ${role === "buyer" ? "orders-tab--active" : ""}`}
            onClick={() => setRoleTab("buyer")}
          >
            購入した商品
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === "seller"}
            className={`orders-tab ${role === "seller" ? "orders-tab--active" : ""}`}
            onClick={() => setRoleTab("seller")}
          >
            出品した商品
          </button>
        </div>
      </header>

      {errorMessage ? (
        <div className="home-error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState message="取引履歴を読み込んでいます..." />
      ) : orders.length === 0 ? (
        <section className="orders-empty">
          {role === "buyer"
            ? "購入した商品の取引はまだありません。"
            : "購入された出品商品の取引はまだありません。"}
        </section>
      ) : (
        <>
          <div className="orders-list">
            {orders.map((order) => {
              const title =
                order.itemTitle ??
                order.item?.title ??
                `商品 (${order.itemId.slice(0, 8)})`;
              const thumb =
                order.itemThumbnailUrl ?? order.item?.thumbnailUrl ?? null;
              const statusClass =
                order.shippingStatus === "completed"
                  ? "order-status-pill order-status-pill--completed"
                  : order.shippingStatus === "cancelled"
                    ? "order-status-pill order-status-pill--cancelled"
                    : "order-status-pill";

              return (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="order-row"
                >
                  <div className="order-row__left">
                    <div className="order-row__thumb">
                      {thumb ? (
                        <img src={thumb} alt={title} />
                      ) : (
                        <PackageIcon size={18} />
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="order-row__title">{title}</div>
                      <div className="order-row__meta">
                        <span className={statusClass}>
                          {formatShippingStatusLabel(order.shippingStatus)}
                        </span>
                        {order.purchasedBy === "agent" ? (
                          <span className="order-agent-pill">自動購入</span>
                        ) : null}
                        <span className="tabular-nums">
                          {formatDateTime(order.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="order-row__right">
                    <span className="order-row__price tabular-nums">
                      {formatPrice(order.itemPrice)}
                    </span>
                    <ChevronRightIcon size={16} />
                  </div>
                </Link>
              );
            })}
          </div>

          {nextCursor ? (
            <div className="orders-pagination">
              <Button
                variant="secondary"
                pill
                isLoading={isLoadingMore}
                loadingLabel="読み込み中..."
                onClick={() => void handleLoadMore()}
              >
                もっと見る
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}