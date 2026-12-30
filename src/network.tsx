import { ReminderRow, reminderClass, type ReminderActions } from "./Reminders";
import { Picker } from "./Picker";
import { useState } from "react";
import {
  CalendarDays,
  Bell,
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
import { ProfileSummary, searchable, nextPrompt } from "./prompts";
type Props = { people: Row[]; events: Row[]; visit: (id: string) => void };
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
        {r.personalRole && (
          <>
            <small>Relationship to me</small>
            <div>{r.personalRole}</div>
          </>
        )}
        <small>First met</small>
        {r.met || "Unknown"}
        <small>Check-in interval</small>
        <div>Every {r.cadence || 90} days</div>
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
        <ProfileSummary r={r} />
        {!searchable.some((k) => r[k]) && (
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
  const { interactions, reached, met, weeks, sources } = measure(
    people,
    events,
    today,
    days,
  );
  const ids = new Map(people.map((p) => [p.id, p]));
  const coverage = people.length
    ? Math.round((reached.size * 100) / people.length)
    : 0;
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
    ["Not reached", people.length - reached.size, Clock3],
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
        <Picker
          label="Reporting period"
          value={String(days)}
          onChange={(v) => {
            range(+v);
            focusOn("");
          }}
          options={[28, 84, 168].map((d) => ({
            value: String(d),
            label: "Last " + d / 7 + " weeks",
          }))}
        />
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
                    background:
                      focus === w.from ? "var(--active-gradient)" : undefined,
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
                  "conic-gradient(var(--teal) " + coverage + "%,var(--line) 0)",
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
              <small>{nextPrompt(p) || "Review your last conversation"}</small>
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
          conversations, including calls and messages. Notes and future entries
          are excluded. Coverage divides reach by all saved contacts. New
          connections use first meeting dates. Missing logs can understate any
          measure.
        </p>
      </details>
    </div>
  );
}
type CalendarProps = Props &
  ReminderActions & {
    reminders: Row[];
    day: string;
    pick: (d: string) => void;
  };
export function Calendar({
  today,
  reminders,
  busy,
  toggle,
  people,
  events,
  day,
  pick,
  edit,
  visit,
}: CalendarProps) {
  const first = day.slice(0, 8) + "01",
    start = shift(first, -((localDay(first).getDay() + 6) % 7));
  const index = new Map(people.map((p) => [p.id, p.name]));
  const byDay = new Map<string, Row[]>();
  const queue = reminders.filter((r) => !r.done && r.date !== day);
  const renderReminder = (item: Row) => (
    <ReminderRow
      key={item.id}
      item={item}
      name={index.get(item.person)}
      visit={visit}
      today={today}
      busy={busy}
      toggle={toggle}
      edit={edit}
    />
  );
  for (const e of [
    ...reminders.filter((r) => !r.done),
    ...events,
    ...reminders.filter((r) => r.done),
  ]) {
    if (e.kind === "Note") continue;
    const group = byDay.get(e.date) || [];
    group.push(e);
    byDay.set(e.date, group);
  }
  const selected = byDay.get(day) || [];
  const cells = Array.from({ length: 42 }, (_, i) => shift(start, i));
  return (
    <div className="workspace planner">
      <header>
        <h1>Calendar</h1>
        <button className="outline" onClick={() => pick(today)}>
          Today
        </button>
        <button
          className="primary"
          disabled={!people.length || day > today}
          onClick={() => edit({ date: day, kind: "Interaction" })}
        >
          <Plus />
          Log interaction
        </button>
        <button
          className="outline"
          disabled={!people.length}
          onClick={() => edit({ kind: "Reminder", date: day })}
        >
          <Bell />
          Remind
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
                        <span
                          className={
                            e.kind === "Reminder"
                              ? reminderClass(e, today)
                              : "conversation"
                          }
                          key={e.id}
                        >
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
            <span className="commitment">Due today</span>
            <span className="pastDue">Overdue</span>
            <span className="done">Completed</span>
          </div>
        </section>
        <div className="agendaStack">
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
                  ? "No entries for this day."
                  : "Add a contact first to log a conversation."}
              </p>
            )}
            {selected.map((e) =>
              e.kind === "Reminder" ? (
                renderReminder(e)
              ) : (
                <div className="event" key={e.id}>
                  <button className="link" onClick={() => visit(e.person)}>
                    {index.get(e.person)}
                    <ArrowUpRight />
                  </button>
                  <button className="eventText" onClick={() => edit(e)}>
                    <span className="conversation">{e.kind}</span>
                    {e.text}
                  </button>
                </div>
              ),
            )}
          </section>
          {queue.length > 0 && (
            <section className="tile">
              <h3>
                <Bell />
                Other reminders · {queue.length}
              </h3>
              <div className="reminderQueue">{queue.map(renderReminder)}</div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
