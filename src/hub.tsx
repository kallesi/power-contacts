import { Picker, contacts } from "./Picker";
import { Plans } from "./Plans";
import { circles, type Commit } from "./Circles";
import { useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChartNoAxesCombined,
  Clock3,
  Copy,
  Handshake,
  Link2,
  MessagesSquare,
  Plus,
  Route,
  Target,
  Trash2,
} from "lucide-react";
import { Dashboard } from "./network";
import { connections, matches, path, plan } from "./connections";
import { date } from "./sample";
import { shift, localDay } from "./metrics";
import { nextPrompt } from "./prompts";
import type { Row } from "./data";

type Props = {
  openCircle: (name: string) => void;
  circleColor: (name: string) => string;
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
          <Picker
            label="Weekly goal"
            disabled={busy}
            value={String(goal)}
            options={["1", "3", "5", "7", "10", "15", "20", "25", "50"]}
            onChange={(target) =>
              save("outreachGoal", { kind: "preferences", target })
            }
          />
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
  openCircle,
  circleColor,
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
      <Picker
        label={caption}
        search
        value={value}
        onChange={set}
        placeholder="Find a contact…"
        options={[
          ...(optional ? [{ label: "All contacts", value: "" }] : []),
          ...contacts(
            people.filter((p) => p.id !== anchor?.id),
            caption === "To" ? graph.get(a.id) : undefined,
          ),
        ]}
      />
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
  const known = links.find(
    (e) =>
      e.kind === "link" &&
      ((e.a === a.id && e.b === b.id) || (e.a === b.id && e.b === a.id)),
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
        <section className="tile graph">
          <div className="pairing">
            {pair}
            {selectorLabel()}
          </div>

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
                  {ids.get(id)!.circles && (
                    <div className="chips pathCircles">
                      {circles(ids.get(id)!).map((name) => (
                        <button
                          type="button"
                          key={name}
                          onClick={() => openCircle(name)}
                        >
                          <i style={{ background: circleColor(name) }} />
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </>
    );
  function selectorLabel() {
    if (direct)
      return (
        <div className="directLink">
          <span>
            <Check />
            Connected
          </span>
          {known && (
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "Remove the recorded link between " +
                      a.name +
                      " and " +
                      b.name +
                      "?",
                  )
                )
                  save(known.id, { deleted: "yes" });
              }}
            >
              <Trash2 />
              Remove link
            </button>
          )}
        </div>
      );
    return (
      <>
        <label>
          Known relationship
          <Picker
            label="Known relationship"
            search
            custom
            value={relation}
            onChange={label}
            placeholder="Choose or type a label"
            options={[
              "Colleagues",
              "Friends",
              "Classmates",
              "Family",
              "Siblings",
              "Cousins",
              "Parent and child",
              "Partners",
              "Collaborators",
              "Know each other",
              ...links.map((e) => e.label).filter(Boolean),
            ].filter((s, i, all) => all.indexOf(s) === i)}
          />
        </label>
        <button
          className="primary"
          disabled={busy || a.id === b.id}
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
          Record link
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
