import { useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Users,
  MessagesSquare,
  UserPlus,
  Handshake,
  Check,
  ArrowUpRight,
  Network,
  Clock3,
  Heart,
  NotebookPen,
} from "lucide-react";
import type { Row } from "./data";
import { localDay, shift, measure, interaction } from "./metrics";
import { date } from "./sample";
import "./network.css";
const fmt = (s: string) =>
  localDay(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const title = (s: string) =>
  localDay(s).toLocaleDateString("en-US", { month: "long", year: "numeric" });
const labels = [
  ["context", "How you met", "Where did you meet? What brought you together?"],
  [
    "personality",
    "Personality & communication",
    "What have you noticed about how they prefer to connect?",
  ],
  ["interests", "Interests", "What do they enjoy talking about?"],
  ["goal", "Current priorities", "What are they working toward?"],
  ["appreciate", "Appreciation", "What specific contribution did you value?"],
  [
    "ask",
    "Ask next time",
    "What did they tell you that you want to follow up on?",
  ],
  [
    "offer",
    "Ways to help",
    "Who or what could help them, with their permission?",
  ],
];
export const searchable = labels.map((l) => l[0]);
type Props = { people: Row[]; events: Row[]; visit: (id: string) => void };
export function ProfileForm({ r, people }: { r: Row; people: Row[] }) {
  return (
    <>
      <p>
        Keep this grounded in what {r.name} has shared. Update observations as
        you learn more.
      </p>
      <label>
        First met
        <input type="date" name="met" defaultValue={r.met} max={date()} />
      </label>
      <label>
        Introduced by
        <select name="introducer" defaultValue={r.introducer || ""}>
          <option value="">No recorded introduction</option>
          {people
            .filter((p) => p.id !== r.id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Check in every (days)
        <input
          name="cadence"
          type="number"
          min="1"
          max="3650"
          placeholder="90"
          defaultValue={r.cadence}
        />
      </label>
      {labels.map(([k, label, hint]) => (
        <label key={k}>
          {label}
          <textarea
            className="observation"
            name={k}
            defaultValue={r[k]}
            placeholder={hint}
          />
        </label>
      ))}
      <button className="primary">Save relationship</button>
    </>
  );
}
export function Relationship({
  r,
  people,
  events,
  visit,
  edit,
}: { r: Row; edit: () => void } & Props) {
  const intro = people.find((p) => p.id === r.introducer),
    introduced = people.filter((p) => p.introducer === r.id);
  const last = events.find(
    (e) => e.person === r.id && interaction(e) && e.date <= date(),
  );
  return (
    <>
      <h3>
        <Heart />
        Relationship
        <button className="link" onClick={edit}>
          Edit relationship
        </button>
      </h3>
      <section className="bio">
        <small>First met</small>
        {r.met || "Unknown"}
        <small>Check-in interval</small>Every {r.cadence || 90} days
        <small>Next check-in</small>
        {last || r.met
          ? shift(last?.date || r.met, Number(r.cadence || 90))
          : "Log a conversation to start"}
        {intro && (
          <>
            <small>Introduced by</small>
            <button onClick={() => visit(intro.id)}>
              {intro.name}
              <ArrowUpRight />
            </button>
          </>
        )}
        {!!introduced.length && (
          <>
            <small>Introduced you to</small>
            {introduced.map((p) => (
              <button key={p.id} onClick={() => visit(p.id)}>
                {p.name}
                <ArrowUpRight />
              </button>
            ))}
          </>
        )}
        {labels.map(
          ([k, label]) =>
            r[k] && (
              <div key={k}>
                <small>{label}</small>
                {r[k]}
              </div>
            ),
        )}
        {!labels.some(([k]) => r[k]) && (
          <button className="link" onClick={edit}>
            <Plus />
            Add interests, personality and priorities
          </button>
        )}
      </section>
    </>
  );
}
export function Dashboard({
  people,
  events,
  visit,
  add,
}: { add: () => void } & Props) {
  const [days, range] = useState(84),
    [focus, setFocus] = useState(""),
    today = date();
  function focusOn(s: string) {
    setFocus(s);
    if (s)
      requestAnimationFrame(() =>
        document
          .querySelector(".workspace .detail")
          ?.scrollIntoView({ block: "nearest" }),
      );
  }
  const { interactions, reached, met, promises, kept, weeks, sources } =
    measure(people, events, today, days);
  const ids = new Map(people.map((p) => [p.id, p]));
  const coverage = people.length
    ? Math.round((reached.size * 100) / people.length)
    : 0;
  const overdue = events
    .filter((e) => e.kind === "Reminder" && !e.done && e.date < today)
    .reverse();
  const prior = new Map<string, string>();
  for (const e of events)
    if (interaction(e) && e.date <= today && !prior.has(e.person))
      prior.set(e.person, e.date);
  const dormant = people
    .filter(
      (p) =>
        prior.has(p.id) &&
        shift(prior.get(p.id)!, Number(p.cadence || 90)) <= today,
    )
    .sort((a, b) => prior.get(a.id)!.localeCompare(prior.get(b.id)!));
  const week = weeks.find((w) => w.from === focus);
  const details: Record<string, Row[]> = {
    "Check-ins due": dormant,
    "People reached": people.filter((p) => reached.has(p.id)),
    "New connections": met,
    Conversations: interactions,
    "Promises on time": promises,
    "Not reached": people.filter((p) => !reached.has(p.id)),
  };
  const records = week
    ? people.filter((p) => week.contacts.has(p.id))
    : details[focus];
  const max = Math.max(1, ...weeks.map((w) => w.contacts.size));
  const metrics = [
    ["People reached", reached.size, Users],
    ["New connections", met.length, UserPlus],
    ["Conversations", interactions.length, MessagesSquare],
    [
      "Promises on time",
      promises.length ? kept.length + " / " + promises.length : "—",
      Handshake,
    ],
  ] as const;
  const row = (e: Row) => (
    <button className="jump" key={e.id} onClick={() => visit(e.person || e.id)}>
      <div>
        <b>{e.name || ids.get(e.person)?.name}</b>
        <small>
          {e.text || [e.role, e.company].filter(Boolean).join(" · ")}
        </small>
      </div>
      <small>{e.date || e.met}</small>
      <ChevronRight />
    </button>
  );
  return (
    <div className="workspace">
      <header>
        <h1>Network overview</h1>
        <select
          aria-label="Reporting period"
          value={days}
          onChange={(e) => {
            range(+e.target.value);
            focusOn("");
          }}
        >
          {[28, 84, 168].map((d) => (
            <option key={d} value={d}>
              Last {d / 7} weeks
            </option>
          ))}
        </select>
        <button className="primary" onClick={add}>
          <Plus />
          New contact
        </button>
      </header>
      <div className="stats">
        {metrics.map(([label, value, Icon]) => (
          <button
            className={focus === label ? "chosen" : ""}
            key={label}
            onClick={() => focusOn(focus === label ? "" : label)}
          >
            <Icon />
            <span>{label}</span>
            <b>{value}</b>
          </button>
        ))}
      </div>
      {records && (
        <section className="tile detail">
          <h3>
            {week ? fmt(week.from) + " – " + fmt(week.to) : focus}
            <button onClick={() => focusOn("")}>Close</button>
          </h3>
          {records.map(row)}
          {!records.length && <p>No records in this period.</p>}
        </section>
      )}
      <div className="panels">
        <section className="tile">
          <h3>Weekly reach</h3>
          <p>Distinct people you spoke with in each seven-day period</p>
          <div className="chart">
            {weeks.map((w, i) => (
              <button
                key={w.from}
                title={fmt(w.from) + " – " + fmt(w.to) + ": " + w.contacts.size}
                onClick={() => focusOn(focus === w.from ? "" : w.from)}
              >
                <b>{w.contacts.size}</b>
                <i
                  style={{
                    height: Math.max(2, (w.contacts.size / max) * 105),
                    background: focus === w.from ? "#103f78" : undefined,
                  }}
                />
                <small>
                  {i % Math.ceil(weeks.length / 4) === 0 ? fmt(w.from) : ""}
                </small>
              </button>
            ))}
          </div>
        </section>
        <section className="tile">
          <h3>Network coverage</h3>
          <div className="coverage">
            <div
              className="ring"
              style={{
                background:
                  "conic-gradient(#087f84 " + coverage + "%,#e6edf5 0)",
              }}
            >
              <b>{people.length ? coverage + "%" : "—"}</b>
            </div>
            <div>
              {["People reached", "Not reached"].map((s) => (
                <button key={s} onClick={() => focusOn(s)}>
                  <i />
                  {s}
                  <b>{details[s].length}</b>
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="tile">
          <h3>
            <Clock3 />
            Overdue follow-ups
          </h3>
          {overdue.map(row)}
          {!overdue.length && <p>No outstanding reminders before today.</p>}
        </section>
        <section className="tile">
          <h3>
            <Network />
            Introductions
          </h3>
          <p>Who helped you meet new people this period</p>
          {[...sources]
            .filter(([id]) => ids.has(id))
            .sort((a, b) => b[1].length - a[1].length)
            .map(([id, links]) => (
              <div key={id} className="referral">
                <button onClick={() => visit(id)}>{ids.get(id)?.name}</button>
                <ChevronRight />
                {links.map((p) => (
                  <button key={p.id} onClick={() => visit(p.id)}>
                    {p.name}
                  </button>
                ))}
              </div>
            ))}
          {!sources.size && (
            <p>Record a first meeting and introducer in Relationship.</p>
          )}
        </section>
      </div>
      <section className="tile revive">
        <h3>
          <MessagesSquare />
          Pick up the conversation
        </h3>
        <p>
          Past conversations beyond your chosen check-in interval. Start with
          something they care about.
        </p>
        {dormant.slice(0, 4).map((p) => (
          <button key={p.id} className="jump" onClick={() => visit(p.id)}>
            <div>
              <b>{p.name}</b>
              <small>
                {p.ask ||
                  p.goal ||
                  p.interests ||
                  "Review your last conversation"}
              </small>
            </div>
            <small>Last contact · {fmt(prior.get(p.id)!)}</small>
            <ChevronRight />
          </button>
        ))}
        {!dormant.length && (
          <p>No check-ins due for people with recorded conversations.</p>
        )}
        {dormant.length > 4 && (
          <button className="link" onClick={() => focusOn("Check-ins due")}>
            View all {dormant.length}
          </button>
        )}
      </section>
      <details>
        <summary>How these measures work</summary>
        <p>
          The period ends today. Reach counts unique people with logged
          conversations, including calls and messages. Notes, future entries and
          reminders are excluded. Coverage divides reach by all saved contacts.
          New connections use first meeting dates, not imports. Promises count
          commitments due in the period before today, completed by their due
          date. Missing logs can understate any measure.
        </p>
      </details>
    </div>
  );
}
type CalendarProps = Props & {
  day: string;
  pick: (d: string) => void;
  edit: (e: Row) => void;
  finish: (e: Row) => void;
};
export function Calendar({
  people,
  events,
  day,
  pick,
  edit,
  visit,
  finish,
}: CalendarProps) {
  const today = date(),
    first = day.slice(0, 8) + "01",
    start = shift(first, -((localDay(first).getDay() + 6) % 7));
  const index = new Map(people.map((p) => [p.id, p.name]));
  const byDay = new Map<string, Row[]>();
  for (const e of events) {
    if (e.kind === "Note") continue;
    const group = byDay.get(e.date) || [];
    group.push(e);
    byDay.set(e.date, group);
  }
  const selected = byDay.get(day) || [];
  const cells = Array.from({ length: 42 }, (_, i) => shift(start, i));
  const tone = (e: Row) =>
    e.kind !== "Reminder"
      ? "conversation"
      : e.done
        ? "done"
        : e.promise
          ? "commitment"
          : "task";
  return (
    <div className="workspace planner">
      <header>
        <h1>Calendar</h1>
        <button className="outline" onClick={() => pick(today)}>
          Today
        </button>
        <button
          className="primary"
          disabled={!people.length}
          onClick={() => edit({ date: day, kind: "Reminder" })}
        >
          <Plus />
          Reminder
        </button>
      </header>
      <div className="schedule">
        <section className="tile month">
          <h3>
            <button
              title="Previous month"
              onClick={() => pick(shift(first, -1).slice(0, 8) + "01")}
            >
              <ChevronLeft />
            </button>
            {title(day)}
            <button
              title="Next month"
              onClick={() => pick(shift(first, 32).slice(0, 8) + "01")}
            >
              <ChevronRight />
            </button>
          </h3>
          <div className="grid">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((s) => (
              <b key={s}>{s}</b>
            ))}
            {cells
              .slice(0, cells[35].slice(0, 7) === day.slice(0, 7) ? 42 : 35)
              .map((d) => {
                const entries = byDay.get(d) || [];
                return (
                  <button
                    key={d}
                    aria-label={d + " · " + entries.length + " entries"}
                    aria-pressed={d === day}
                    className={
                      (d === today ? "today " : "") +
                      (d.slice(0, 7) !== day.slice(0, 7) ? "outside" : "")
                    }
                    onClick={() => pick(d)}
                  >
                    <strong>{+d.slice(8)}</strong>
                    <div>
                      {entries.slice(0, 2).map((e) => (
                        <span className={tone(e)} key={e.id}>
                          {index.get(e.person)}
                        </span>
                      ))}
                      {entries.length > 2 && (
                        <small>+{entries.length - 2}</small>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>
          <div className="legend">
            <span className="conversation">Conversation</span>
            <span className="task">Reminder</span>
            <span className="commitment">Promise</span>
            <span className="done">Done</span>
          </div>
        </section>
        <section className="tile agenda">
          <h3>
            <CalendarDays />
            {localDay(day).toLocaleDateString("en-US", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </h3>
          {!selected.length && (
            <p>
              {people.length
                ? "Nothing scheduled or logged."
                : "Add a contact first to schedule a follow-up."}
            </p>
          )}
          {selected.map((e) => (
            <div className="event" key={e.id}>
              <button className="link" onClick={() => visit(e.person)}>
                {index.get(e.person)}
                <ArrowUpRight />
              </button>
              <button className="eventText" onClick={() => edit(e)}>
                <span className={tone(e)}>
                  {e.done ? "Completed" : e.promise ? "Promise" : e.kind}
                </span>
                {e.text}
              </button>
              {e.kind === "Reminder" && (
                <button className="outline" onClick={() => finish(e)}>
                  <Check />
                  {e.done ? "Reopen" : "Complete"}
                </button>
              )}
            </div>
          ))}
          {day <= today && !!people.length && (
            <button
              className="link"
              onClick={() => edit({ date: day, kind: "Interaction" })}
            >
              <NotebookPen />
              Log interaction
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
