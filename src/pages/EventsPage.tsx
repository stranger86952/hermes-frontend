// File: src/pages/EventsPage.tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  TagIcon,
} from "../components/ui/Icons";
import { LoadingState } from "../components/ui/Spinner";
import { isApiClientError } from "../lib/apiClient";
import {
  fetchEvents,
  formatEventBenefitBadge,
  formatEventPeriod,
} from "../lib/eventsApi";
import type { Event } from "../types/api";
import "./EventsPage.css";

export function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const list = await fetchEvents(!showAll, controller.signal);
        setEvents(list);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage(
          isApiClientError(err)
            ? err.message
            : "イベント情報の読み込みに失敗しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [showAll]);

  return (
    <div className="events-page">
      <Link to="/items" className="events-back">
        <ArrowLeftIcon size={15} />
        <span>商品一覧へ戻る</span>
      </Link>

      <header className="events-header">
        <div>
          <h1 className="events-header__title">イベント・キャンペーン</h1>
          <p className="events-header__subtitle">
            購入時の割引やポイント還元率アップの対象キャンペーン一覧です。
          </p>
        </div>

        <div className="events-filter-tabs" role="tablist" aria-label="表示切替">
          <button
            type="button"
            role="tab"
            aria-selected={!showAll}
            className={`events-filter-tab ${
              !showAll ? "events-filter-tab--active" : ""
            }`.trim()}
            onClick={() => setShowAll(false)}
          >
            開催中のみ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={showAll}
            className={`events-filter-tab ${
              showAll ? "events-filter-tab--active" : ""
            }`.trim()}
            onClick={() => setShowAll(true)}
          >
            すべて表示
          </button>
        </div>
      </header>

      {errorMessage ? (
        <div className="events-error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState message="イベント情報を読み込んでいます..." />
      ) : events.length === 0 ? (
        <section className="events-empty">
          <h2 className="events-empty__title">
            {showAll
              ? "登録されているイベントはまだありません"
              : "現在開催中のイベントはありません"}
          </h2>
          <p className="events-empty__desc">
            通常のお買い物でも商品代金に応じた基本ポイントが付与されます。
          </p>
          <Link to="/items">
            <Button variant="primary" size="sm">
              商品一覧を見る
            </Button>
          </Link>
        </section>
      ) : (
        <div className="events-list">
          {events.map((ev) => {
            const benefitLabel = formatEventBenefitBadge(ev);
            return (
              <article key={ev.id} className="event-card">
                <div className="event-card__top">
                  <div className="event-card__badges">
                    <span
                      className={`event-status-badge ${
                        ev.isCurrentlyActive
                          ? "event-status-badge--active"
                          : ""
                      }`.trim()}
                    >
                      {ev.isCurrentlyActive ? "開催中" : "開催期間外"}
                    </span>
                    <span className="event-benefit-badge tabular-nums">
                      <TagIcon size={12} />
                      <span>{benefitLabel}</span>
                    </span>
                  </div>

                  <div className="event-card__period tabular-nums">
                    <ClockIcon size={13} />
                    <span>{formatEventPeriod(ev.startsAt, ev.endsAt)}</span>
                  </div>
                </div>

                <div className="event-card__body">
                  <h2 className="event-card__title">
                    <Link to={`/events/${ev.id}`}>{ev.title}</Link>
                  </h2>
                  {ev.description ? (
                    <p className="event-card__desc">{ev.description}</p>
                  ) : null}
                </div>

                <div className="event-card__actions">
                  <Link to={`/events/${ev.id}`}>
                    <Button variant="secondary" size="sm">
                      <span>詳細を見る</span>
                      <ChevronRightIcon size={14} />
                    </Button>
                  </Link>
                  <Link to="/items">
                    <Button variant="primary" size="sm">
                      商品を探す
                    </Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}