// File: src/pages/EventDetailPage.tsx
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ItemCard } from "../components/items/ItemCard";
import { Button } from "../components/ui/Button";
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  TagIcon,
} from "../components/ui/Icons";
import { LoadingState } from "../components/ui/Spinner";
import { isApiClientError } from "../lib/apiClient";
import { formatPrice } from "../lib/formatters";
import { fetchItems } from "../lib/commerceApi";
import {
  fetchEventDetail,
  formatEventBenefitBadge,
  formatEventPeriod,
  getEffectivePointMultiplier,
} from "../lib/eventsApi";
import type { Event, ItemSummary } from "../types/api";
import "./EventDetailPage.css";

export function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();

  const [event, setEvent] = useState<Event | null>(null);
  const [featuredItems, setFeaturedItems] = useState<ItemSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) {
      setErrorMessage("イベントIDが指定されていません。");
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const [detail, itemsRes] = await Promise.all([
          fetchEventDetail(eventId, controller.signal),
          fetchItems({ saleStatus: "on_sale" }, controller.signal).catch(
            () => ({ items: [], nextCursor: null }),
          ),
        ]);
        if (controller.signal.aborted) {
          return;
        }
        setEvent(detail);
        setFeaturedItems(itemsRes.items.slice(0, 4));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "イベント詳細の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [eventId]);

  if (isLoading) {
    return <LoadingState message="イベント詳細を読み込んでいます..." />;
  }

  if (errorMessage || !event) {
    return (
      <section className="event-detail-error">
        <h1 className="event-detail-error__title">
          イベントを表示できません
        </h1>
        <p className="event-detail-error__desc">
          {errorMessage ?? "指定されたイベントは見つかりませんでした。"}
        </p>
        <Link to="/events">
          <Button variant="secondary" size="sm">
            イベント一覧へ戻る
          </Button>
        </Link>
      </section>
    );
  }

  const benefitBadge = formatEventBenefitBadge(event);
  const multiplier = getEffectivePointMultiplier(event);
  const minItemPrice =
    event.parsedConditions?.minItemPrice ??
    (typeof event.conditions?.minItemPrice === "number"
      ? event.conditions.minItemPrice
      : null);

  return (
    <div className="event-detail-page">
      <Link to="/events" className="event-detail-back">
        <ArrowLeftIcon size={15} />
        <span>イベント一覧へ戻る</span>
      </Link>

      <article className="event-detail-card">
        <div className="event-detail-card__badges">
          <span
            className={`event-detail-status ${
              event.isCurrentlyActive ? "event-detail-status--active" : ""
            }`.trim()}
          >
            {event.isCurrentlyActive ? "開催中" : "開催期間外"}
          </span>
          <span className="event-detail-benefit tabular-nums">
            <TagIcon size={13} />
            <span>{benefitBadge}</span>
          </span>
        </div>

        <h1 className="event-detail-card__title">{event.title}</h1>

        <div className="event-detail-card__period tabular-nums">
          <ClockIcon size={14} />
          <span>開催期間: {formatEventPeriod(event.startsAt, event.endsAt)}</span>
        </div>

        {event.description ? (
          <p className="event-detail-card__desc">{event.description}</p>
        ) : null}

        <dl className="event-detail-specs">
          {typeof event.discountRate === "number" && event.discountRate > 0 ? (
            <>
              <dt>割引特典</dt>
              <dd className="tabular-nums">
                商品代金から {Math.round(event.discountRate * 100)}% 割引
              </dd>
            </>
          ) : null}

          {multiplier !== null ||
          (typeof event.bonusPoints === "number" && event.bonusPoints > 0) ? (
            <>
              <dt>ポイント特典</dt>
              <dd className="tabular-nums">
                {multiplier !== null
                  ? `取引完了時の獲得ポイントが通常の ${multiplier} 倍`
                  : null}
                {multiplier !== null &&
                typeof event.bonusPoints === "number" &&
                event.bonusPoints > 0
                  ? " ／ "
                  : null}
                {typeof event.bonusPoints === "number" && event.bonusPoints > 0
                  ? `追加で +${event.bonusPoints.toLocaleString("ja-JP")} pt 付与`
                  : null}
              </dd>
            </>
          ) : null}

          <dt>適用条件</dt>
          <dd className="tabular-nums">
            {minItemPrice && minItemPrice > 0
              ? `商品価格 ${formatPrice(minItemPrice)} 以上の購入`
              : "購入手続き時に自動判定・適用されます"}
          </dd>
        </dl>

        <div className="event-detail-card__cta">
          <Link to="/items">
            <Button variant="primary" size="lg">
              対象商品を探す
            </Button>
          </Link>
        </div>
      </article>

      {featuredItems.length > 0 ? (
        <section className="event-detail-items" aria-label="販売中の商品">
          <div className="event-detail-items__head">
            <h2 className="event-detail-items__title">販売中の商品</h2>
            <Link to="/items" className="event-detail-items__link">
              <span>すべて見る</span>
              <ChevronRightIcon size={15} />
            </Link>
          </div>
          <div className="event-detail-items__grid">
            {featuredItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}