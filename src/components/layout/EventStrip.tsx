// File: src/components/layout/EventStrip.tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchEvents } from "../../lib/phase6Api";
import type { Event } from "../../types/api";
import "./EventStrip.css";

/**
 * ヘッダー直下に表示する、開催中イベントの横スクロール帯。
 * 開催中のイベントが無いときは何も表示しない。
 */
export function EventStrip() {
  const [events, setEvents] = useState<Event[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchEvents(true, controller.signal)
      .then((list) => {
        setEvents(
          list.filter((event) => event.isCurrentlyActive).slice(0, 8),
        );
      })
      .catch(() => {
        setEvents([]);
      });
    return () => controller.abort();
  }, []);

  if (events.length === 0) {
    return null;
  }

  return (
    <div className="event-strip" aria-label="開催中のイベント">
      <div className="event-strip__inner">
        <Link to="/events" className="event-strip__label">
          イベント
        </Link>
        <div className="event-strip__scroller">
          {events.map((event) => (
            <Link
              key={event.id}
              to={`/events/${event.id}`}
              className="event-strip__chip"
            >
              <span className="event-strip__title">{event.title}</span>
              {typeof event.discountRate === "number" && event.discountRate > 0 ? (
                <span className="event-strip__badge">
                  {Math.round(event.discountRate * 100)}% OFF
                </span>
              ) : null}
              {typeof event.bonusPoints === "number" && event.bonusPoints > 0 ? (
                <span className="event-strip__badge">
                  +{event.bonusPoints}pt
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
