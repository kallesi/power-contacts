import { Plans } from "./Plans";
import type { Commit } from "./Circles";
import { useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChartNoAxesCombined,
  ChevronRight,
  Clock3,
  Copy,
  Handshake,
  Link2,
  MessagesSquare,
  Network,
  Plus,
  Route,
  Target,
  Trash2,
  Users,
} from "lucide-react";
import { Dashboard } from "./network";
import { connections, matches, path, plan } from "./connections";
import { date } from "./sample";
import { shift, localDay } from "./metrics";
import { nextPrompt } from "./prompts";
import type { Row } from "./data";

type Props = {
  commit: Commit;
  all: Row[];
  people: Row[];
  events: Row[];
  busy: boolean;
  visit: (id: string) => void;
  save: (id: string, fields: Row) => Promise<boolean | undefined>;
  add: () => void;
  openEntry: (r: Row) => void;
  notify: (s: string) => void;
};
const sections = [
  ["Overview", ChartNoAxesCombined],
  ["Outreach", Target],
  ["Introductions", Handshake],
  ["Paths", Route],
  ["Plans", CalendarCheck],
] as const;
const fmt = (s: string) =>
  localDay(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
function initials(p: Row) {
  return p.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
}
function Person({ p, visit }: { p: Row; visit: Props["visit"] }) {
  return (
    <button className="personLink" onClick={() => visit(p.id)}>
      <span>{initials(p)}</span>
      <div>
        <b>{p.name}</b>
        <small>{[p.role, p.company].filter(Boolean).join(" · ")}</small>
      </div>
    </button>
  );
}
export function NetworkHub(props: Props) {
  const { people, events, visit, add } = props;
  const [section, go] = useState(0);
  return (
    <>
      <div className="hubNav">
        {sections.map(([label, Icon], i) => (
          <button
            key={label}
            aria-pressed={section === i}
            onClick={() => go(i)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      {section === 0 ? (
        <Dashboard people={people} events={events} visit={visit} add={add} />
      ) : (
        <div key={section} className="workspace hub">
          {section === 4 ? (
            <Plans {...props} />
          ) : section === 1 ? (
            <Outreach {...props} />
          ) : people.length < 2 ? (
            <section className="tile">
              <h3>Start with two people</h3>
              <button className="primary" onClick={add}>
                New contact
              </button>
            </section>
          ) : (
            <Connections {...props} mapping={section === 3} />
          )}
        </div>
      )}
    </>
  );
}
function Outreach({
  people,
  all,
  events,
  save,
  openEntry,
  visit,
  busy,
  notify,
}: Props) {
  const today = date();
  const { queue, reached, week } = plan(people, events, today);
  const goal = Number(all.find((r) => r.id === "outreachGoal")?.target || 5);
  const [filter, set] = useState("All");
  const [limit, more] = useState(20);
  const items = queue.filter(
    ({ action }) =>
      filter === "All" || (filter === "Tasks" ? !!action : !action),
  );
  return (
    <>
      <header>
        <h1>Weekly outreach</h1>
        <small>
          {fmt(week)} – {fmt(shift(week, 6))}
        </small>
      </header>
      <section className="tile weekly">
        <div
          className="meter"
          style={{
            background:
              "conic-gradient(#42dfcd " +
              Math.min(100, (reached.size / goal) * 100) +
              "%,#ffffff30 0)",
          }}
        >
          <b>
            {reached.size}/{goal}
          </b>
        </div>
        <div>
          <h2>
            {reached.size >= goal
              ? "Weekly goal reached"
              : goal - reached.size + " more to reach your goal"}
          </h2>
          <p>
            Each person counts once from Monday to Sunday. Log a conversation to
            count it.
          </p>
        </div>
        <label>
          Weekly goal
          <select
            aria-label="Weekly goal"
            disabled={busy}
            value={goal}
            onChange={(e) =>
              save("outreachGoal", {
                kind: "preferences",
                target: e.target.value,
              })
            }
          >
            {[1, 3, 5, 7, 10, 15, 20, 25, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </section>
      <div className="toolRow">
        <h2>Who to contact</h2>
        <div className="picks">
          {["All", "Tasks", "Check-ins"].map((s) => (
            <button key={s} onClick={() => set(s)} aria-pressed={filter === s}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <p>
        Open reminders through {fmt(shift(today, 6))} come first, then check-ins
        past your chosen interval.
      </p>
      <div className="queue">
        {items.slice(0, limit).map(({ p, action, previous, when }) => (
          <section className="tile" key={p.id}>
            <div className="pair">
              <Person p={p} visit={visit} />
              <small className={when < today ? "late" : ""}>
                {action?.promise ? "Promise" : action ? "Task" : "Check-in"} ·{" "}
                {fmt(when)}
              </small>
            </div>
            <p className="brief">
              {action?.text || nextPrompt(p) || "Pick up where you left off."}
            </p>
            {previous && (
              <p>
                Last {previous.kind.toLowerCase()} · {fmt(previous.date)} ·{" "}
                {previous.text}
              </p>
            )}
            {!!p.channelChoices && (
              <small>Prefers {p.channelChoices.split("|").join(", ")}</small>
            )}
            <div className="tools">
              <button
                className="outline"
                onClick={() =>
                  openEntry({ kind: "Interaction", date: today, person: p.id })
                }
              >
                <MessagesSquare />
                Log conversation
              </button>
              {action ? (
                <button
                  className="link"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await save(action.id, { done: "yes", completed: today })
                    )
                      notify("Task completed");
                  }}
                >
                  <Check />
                  Complete
                </button>
              ) : (
                <button
                  className="link"
                  disabled={busy}
                  onClick={async () => {
                    if (await save(p.id, { snooze: shift(today, 7) }))
                      notify("Check-in deferred for 7 days");
                  }}
                >
                  <Clock3 />
                  In 7 days
                </button>
              )}
            </div>
          </section>
        ))}
      </div>
      {!items.length && (
        <p className="tile">
          Nothing due here. Set a first meeting date or log a conversation to
          start tracking check-ins.
        </p>
      )}
      {items.length > limit && (
        <button onClick={() => more(limit + 20)}>Show more</button>
      )}
    </>
  );
}
export function ContactPaths({ anchor, ...props }: Props & { anchor: Row }) {
  return (
    <div className="cardPaths hub">
      {props.people.length < 2 ? (
        <section>
          <p>Add another contact to explore paths.</p>
          <button className="primary" onClick={props.add}>
            New contact
          </button>
        </section>
      ) : (
        <Connections key={anchor.id} {...props} mapping anchor={anchor} />
      )}
    </div>
  );
}
function Connections({
  people,
  all,
  save,
  busy,
  visit,
  notify,
  mapping,
  anchor,
  openEntry,
}: Props & { mapping: boolean; anchor?: Row }) {
  const ids = new Map(people.map((p) => [p.id, p]));
  const links = all.filter(
    (r) => ["link", "intro"].includes(r.kind) && ids.has(r.a) && ids.has(r.b),
  );
  const graph = connections(people, links);
  const start = anchor || people[0];
  const fallback = people.find((p) => p.id !== start.id)!;
  const [from, left] = useState(start.id),
    [to, right] = useState(() => {
      const neighbors = graph.get(start.id)!;
      for (const mid of neighbors.keys()) {
        for (const end of graph.get(mid)!.keys()) {
          if (end !== start.id && !neighbors.has(end)) return end;
        }
      }
      return neighbors.keys().next().value || fallback.id;
    });
  const a = anchor || ids.get(from) || start,
    b = ids.get(to) || fallback;
  const [reason, describe] = useState(""),
    [relation, label] = useState("Colleagues"),
    [scope, focus] = useState(""),
    [archived, archive] = useState(false);
  const route = path(graph, a.id, b.id);
  const selector = (
    caption: string,
    value: string,
    set: (v: string) => void,
    optional = false,
  ) => (
    <label>
      {caption}
      <select
        aria-label={caption}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {optional && <option value="">All contacts</option>}
        {people
          .filter((p) => p.id !== anchor?.id)
          .map((p) => (
            <option value={p.id} key={p.id}>
              {p.name}
              {p.company ? " · " + p.company : ""}
            </option>
          ))}
      </select>
    </label>
  );
  const pair = (
    <>
      {!anchor && selector(mapping ? "From" : "First person", a.id, left)}
      {selector(mapping ? "To" : "Second person", b.id, right)}
    </>
  );
  const direct = graph.get(a.id)?.get(b.id);
  const duplicate = links.find(
    (e) =>
      e.kind === "intro" &&
      [e.a, e.b].includes(a.id) &&
      [e.a, e.b].includes(b.id),
  );
  const known = links.filter(
    (e) => e.kind === "link" && (e.a === a.id || e.b === a.id),
  );
  const propose = async (x: string, y: string, text: string) => {
    if (
      await save(crypto.randomUUID(), {
        kind: "intro",
        a: x,
        b: y,
        reason: text.trim(),
        started: date(),
      })
    ) {
      notify("Introduction added");
      archive(false);
      describe("");
      requestAnimationFrame(() =>
        document
          .querySelector(".tracked")
          ?.parentElement?.scrollIntoView({ block: "start" }),
      );
    }
  };
  if (mapping)
    return (
      <>
        {anchor ? (
          <h3>
            <Route />
            Paths from {anchor.name}
          </h3>
        ) : (
          <header>
            <h1>Connection paths</h1>
          </header>
        )}
        <div className="tile pairing">
          {pair}
          {selectorLabel()}
        </div>
        <div className="pathLayout">
          <section className="tile graph">
            <h3>
              <Network />
              Shortest recorded path
            </h3>
            {a.id === b.id ? (
              <p>Select two different people.</p>
            ) : !route.length ? (
              <p>
                No recorded path. Add a connection you know about or record who
                introduced you.
              </p>
            ) : (
              <div key={route.join(":")} className="chain">
                {route.map((id, i) => (
                  <div key={id}>
                    {i > 0 && (
                      <div className="wire">
                        <span>{graph.get(id)?.get(route[i - 1])}</span>
                      </div>
                    )}
                    <Person p={ids.get(id)!} visit={visit} />
                  </div>
                ))}
              </div>
            )}
            <p>
              Uses recorded relationships, introducers and completed
              introductions. Always check that a connection is current before
              asking for an introduction.
            </p>
          </section>
          <section className="tile">
            <h3>
              <Users />
              {a.name}’s connections
            </h3>
            {!!graph.get(a.id)?.size && (
              <ConnectionMap
                center={a}
                neighbors={Array.from(graph.get(a.id)!.keys(), (id) =>
                  ids.get(id)!,
                )}
                explore={(id) => {
                  if (anchor) {
                    right(id);
                    return;
                  }
                  right(a.id);
                  left(id);
                }}
              />
            )}
            {Array.from(graph.get(a.id)!).map(([id, name]) => (
              <div className="neighbor" key={id}>
                <Person p={ids.get(id)!} visit={visit} />
                <button className="link" onClick={() => right(id)}>
                  {name}
                  <ChevronRight />
                </button>
              </div>
            ))}
            {!graph.get(a.id)?.size && <p>No connections recorded yet.</p>}
            {known.map((e) => (
              <button
                className="link"
                key={e.id}
                disabled={busy}
                onClick={() => {
                  if (confirm("Remove this recorded connection?"))
                    save(e.id, { deleted: "yes" });
                }}
              >
                <Trash2 />
                Remove link to {ids.get(e.a === a.id ? e.b : e.a)?.name}
              </button>
            ))}
          </section>
        </div>
      </>
    );
  function selectorLabel() {
    return (
      <>
        <label>
          Known relationship
          <select value={relation} onChange={(e) => label(e.target.value)}>
            {[
              "Colleagues",
              "Friends",
              "Classmates",
              "Family",
              "Collaborators",
              "Know each other",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button
          className="primary"
          disabled={busy || !!direct || a.id === b.id}
          onClick={() =>
            save(crypto.randomUUID(), {
              kind: "link",
              a: a.id,
              b: b.id,
              label: relation,
            })
          }
        >
          <Link2 />
          {direct ? "Connected" : "Record link"}
        </button>
      </>
    );
  }
  const ideas = matches(people, graph, links, scope);
  const tracked = links.filter(
    (e) => e.kind === "intro" && !!(e.closed || e.introduced) === archived,
  );
  return (
    <>
      <header>
        <h1>Introductions</h1>
        {selector("Match for", scope, focus, true)}
      </header>
      <p>
        Pair people by matching “Looking for” with “Can help with” under
        Relationship → Connection. Confirm interest privately before sharing
        anyone’s details.
      </p>
      <div className="queue ideas">
        {ideas.map(({ a, b, reason }) => (
          <section className="tile" key={JSON.stringify([a, b])}>
            <div className="pair">
              <Person p={ids.get(a)!} visit={visit} />
              <ArrowRight />
              <Person p={ids.get(b)!} visit={visit} />
            </div>
            <p>
              <b>{ids.get(a)!.name}</b> is looking for{" "}
              <strong>{reason.toLowerCase()}</strong>. {ids.get(b)!.name} can
              help.
            </p>
            <button
              className="outline"
              disabled={busy}
              onClick={() => propose(a, b, reason)}
            >
              <Plus />
              Plan introduction
            </button>
          </section>
        ))}
      </div>
      {!ideas.length && (
        <p>
          No new matches for this selection. You can also pair two people
          directly.
        </p>
      )}
      <details className="tile manual">
        <summary>Plan a specific introduction</summary>
        <div className="pairing">
          {pair}
          <label>
            Shared purpose
            <input
              value={reason}
              onChange={(e) => describe(e.target.value)}
              placeholder="Why connect them?"
            />
          </label>
          <button
            disabled={
              busy || !reason.trim() || !!duplicate || a.id === b.id || !!direct
            }
            className="primary"
            onClick={() => propose(a.id, b.id, reason)}
          >
            {a.id === b.id
              ? "Choose two people"
              : direct
                ? "Already connected"
                : duplicate
                  ? "Already tracked"
                  : "Add introduction"}
          </button>
        </div>
      </details>
      <div className="toolRow">
        <h2>Introduction tracker</h2>
        <button className="outline" onClick={() => archive(!archived)}>
          {archived ? "Show active" : "Show history"}
        </button>
      </div>
      <div className="queue">
        {tracked.map((e) => {
          const first = ids.get(e.a)!,
            second = ids.get(e.b)!;
          const agreed = !!(e.okA && e.okB);
          const draft =
            "Hi " +
            first.name +
            " and " +
            second.name +
            ", I’m glad you’re both open to connecting about " +
            e.reason +
            ". I’ll let you take it from here.";
          return (
            <section className="tile tracked" key={e.id}>
              <div className="pair">
                <b>
                  {first.name} &amp; {second.name}
                </b>
                <small>
                  {e.introduced
                    ? "Introduced · " + fmt(e.introduced)
                    : e.closed
                      ? "Closed"
                      : agreed
                        ? "Ready to introduce"
                        : "Awaiting permission"}
                </small>
              </div>
              <p>{e.reason}</p>
              {!archived && (
                <>
                  <div className="picks">
                    {[first, second].map((p, i) => {
                      const key = i ? "okB" : "okA";
                      return (
                        <button
                          key={p.id}
                          disabled={busy}
                          aria-pressed={!!e[key]}
                          onClick={() =>
                            save(e.id, { [key]: e[key] ? "" : date() })
                          }
                        >
                          <Check />
                          {p.name} agreed
                        </button>
                      );
                    })}
                  </div>
                  {agreed && (
                    <>
                      <p className="brief">{draft}</p>
                      <button
                        className="link"
                        onClick={() =>
                          navigator.clipboard.writeText(draft).then(
                            () => notify("Draft copied"),
                            () => notify("Clipboard unavailable"),
                          )
                        }
                      >
                        <Copy />
                        Copy draft
                      </button>
                    </>
                  )}
                  <div className="tools">
                    <button
                      className="primary"
                      disabled={busy || !agreed}
                      onClick={async () => {
                        if (await save(e.id, { introduced: date() }))
                          notify("Introduction recorded in history");
                      }}
                    >
                      Mark introduced
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => save(e.id, { closed: date() })}
                    >
                      Close
                    </button>
                  </div>
                </>
              )}
              {archived && (
                <div className="tools">
                  {e.introduced && (
                    <button
                      className="outline"
                      onClick={() =>
                        openEntry({
                          kind: "Reminder",
                          person: e.a,
                          text:
                            "How did the introduction to " +
                            second.name +
                            " go?",
                          date: shift(date(), 14),
                        })
                      }
                    >
                      <CalendarCheck />
                      Plan a follow-up
                    </button>
                  )}
                  <button
                    disabled={busy}
                    onClick={() =>
                      save(e.id, {
                        closed: "",
                        introduced: "",
                        okA: "",
                        okB: "",
                      })
                    }
                  >
                    Reopen
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {!tracked.length && (
        <p>No {archived ? "past" : "active"} introductions.</p>
      )}
    </>
  );
}
function ConnectionMap({
  center,
  neighbors,
  explore,
}: {
  center: Row;
  neighbors: Row[];
  explore: (id: string) => void;
}) {
  const nodes = neighbors.slice(0, 6).map((p, i) => {
    const angle =
      (Math.PI * 2 * i) / Math.min(6, neighbors.length) - Math.PI / 2;
    return { p, x: 50 + 35 * Math.cos(angle), y: 48 + 34 * Math.sin(angle) };
  });
  return (
    <>
      <div className="orbit" key={center.id}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="48"
            r="34"
            fill="none"
            stroke="currentColor"
            strokeDasharray="1 2"
            strokeWidth=".35"
          />
          {nodes.map(({ p, x, y }) => (
            <line
              key={p.id}
              x1="50"
              y1="48"
              x2={x}
              y2={y}
              pathLength={1}
              stroke="currentColor"
              strokeWidth=".65"
            />
          ))}
        </svg>
        <div className="core">{initials(center)}</div>
        {nodes.map(({ p, x, y }) => (
          <button
            key={p.id}
            style={{ left: x + "%", top: y + "%" }}
            title={"Explore " + p.name}
            onClick={() => explore(p.id)}
          >
            <b>{initials(p)}</b>
            <small>{p.name.split(" ")[0]}</small>
          </button>
        ))}
      </div>
      <p>
        Tap a person to center their network.
        {neighbors.length > 6
          ? " Showing six connections. See the full list below."
          : ""}
      </p>
    </>
  );
}
