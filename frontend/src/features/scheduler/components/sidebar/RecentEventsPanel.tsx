import { useEffect, useState } from "react";
import {
  loadRecentEvents,
  removeRecentEvent,
  type RecentEvent,
} from "@/features/event/utils/recentEvents";

export function RecentEventsPanel() {
  const [events, setEvents] = useState<RecentEvent[]>(() => loadRecentEvents());

  // 別のタブで開いたり消したりした分も反映する
  useEffect(() => {
    const reload = () => setEvents(loadRecentEvents());
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);

  if (events.length === 0) {
    return null;
  }

  const handleRemove = (linkId: string) => {
    removeRecentEvent(linkId);
    setEvents(loadRecentEvents());
  };

  return (
    <section className="tsu-panel tsu-recent-events-panel">
      <h2>最近開いた日程調整</h2>
      <ul className="tsu-recent-events-list">
        {events.map((event) => (
          <li className="tsu-recent-events-item" key={event.linkId}>
            <a
              className="tsu-recent-events-title"
              href={`/event/${encodeURIComponent(event.linkId)}`}
              title={event.title}
            >
              {event.title}
            </a>
            <span className="tsu-recent-events-actions">
              <a
                className="tsu-recent-events-results"
                href={`/event/${encodeURIComponent(event.linkId)}/results`}
              >
                回答一覧
              </a>
              <button
                aria-label={`${event.title}を一覧から削除`}
                className="tsu-recent-events-remove"
                onClick={() => handleRemove(event.linkId)}
                type="button"
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
