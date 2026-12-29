import { useEffect, useState } from "react";
import { Check, Undo2 } from "lucide-react";
import { localDay, reminderDates } from "./metrics";
import { date } from "./sample";
import type { Row } from "./data";
import "./reminders.css";

export function useToday() {
  const [day, setDay] = useState(() => date());
  useEffect(() => {
    let timer: number;
    function refresh() {
      clearTimeout(timer);
      setDay(date());
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, Math.max(1, +midnight - Date.now()));
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return day;
}

export function ReminderFields({
  entry,
  today,
}: {
  entry: Row;
  today: string;
}) {
  const [day, pick] = useState(entry.date || today);
  return (
    <>
      <label>
        Reminder text
        <input name="text" required defaultValue={entry.text || "Catch up"} />
      </label>
      <div className="duePresets" role="group" aria-label="Due date shortcuts">
        {Object.entries(reminderDates(today)).map(([label, value]) => (
          <button
            key={label}
            type="button"
            className="outline"
            aria-pressed={day === value}
            onClick={() => pick(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <label>
        Due date
        <input
          name="date"
          type="date"
          required
          value={day}
          onChange={(e) => pick(e.target.value)}
        />
      </label>
      {!entry.done && day && day < today && (
        <small className="danger">Overdue · This date has passed.</small>
      )}
    </>
  );
}
export function reminderClass(r: Row, today: string) {
  return r.done
    ? "done"
    : r.date < today
      ? "pastDue"
      : r.date === today
        ? "commitment"
        : "task";
}
export type ReminderActions = {
  today: string;
  busy: boolean;
  toggle: (r: Row) => void;
  edit: (r: Row) => void;
};
export function ReminderRow({
  item,
  today,
  busy,
  toggle,
  edit,
  name,
  visit,
}: ReminderActions & {
  item: Row;
  name?: string;
  visit?: (id: string) => void;
}) {
  const status = item.done
    ? "Completed"
    : item.date < today
      ? "Overdue"
      : item.date === today
        ? "Due today"
        : "Upcoming";
  return (
    <div className="reminderRow">
      <div>
        {name && (
          <button className="link" onClick={() => visit?.(item.person)}>
            {name}
          </button>
        )}
        <button className="reminderEdit" onClick={() => edit(item)}>
          <b>{item.text}</b>
          <small>
            <em className={reminderClass(item, today)}>{status}</em>
            <time dateTime={item.date}>
              {localDay(item.date).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </time>
          </small>
        </button>
      </div>
      <button
        className="outline"
        disabled={busy}
        title={item.done ? "Reopen reminder" : "Complete reminder"}
        onClick={() => toggle(item)}
      >
        {item.done ? <Undo2 /> : <Check />}
      </button>
    </div>
  );
}
