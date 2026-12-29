import { NetworkGraph } from "./NetworkGraph";
import { Layers, Network, X } from "lucide-react";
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
  ["Circles", Layers],
  ["Graph", Network],
  ["Outreach", Target],
  ["Introductions", Handshake],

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
export function NetworkHub(
  props: Props & {
    graphContact?: string;
    graphVisit: (id: string) => void;
    last: Map<string, string>;
    section: string;
    go: (tab: string) => void;
    circlePanel: React.ReactNode;
  },
) {
  const { people, events, visit, add } = props;
  const { section, go } = props;
  return (
    <>
      <div className="hubNav">
        {sections.map(([label, Icon]) => (
          <button
            key={label}
            aria-pressed={section === label}
            onClick={() => go(label)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      {section === "Circles" ? (
        props.circlePanel
      ) : section === "Graph" ? (
        <div className="workspace hub">
          <NetworkGraph
            {...props}
            renderPerson={(anchor) => (
              <ContactPaths key={anchor.id} {...props} anchor={anchor} />
            )}
          />
        </div>
      ) : section === "Overview" ? (
        <Dashboard people={people} events={events} visit={visit} add={add} />
      ) : (
        <div key={section} className="workspace hub">
          {section === "Plans" ? (
            <Plans {...props} />
          ) : section === "Outreach" ? (
            <Outreach {...props} />
          ) : people.length < 2 ? (
            <section className="tile">
              <h3>Start with two people</h3>
              <button className="primary" onClick={add}>
                New contact
              </button>
            </section>
          ) : (
            <Connections {...props} mapping={false} />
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
  const [limit, more] = useState(20);
  const items = queue;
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
      </div>
      <div className="queue">
        {items.slice(0, limit).map(({ p, previous, when }) => (
          <section className="tile" key={p.id}>
            <div className="pair">
              <Person p={p} visit={visit} />
              <small className={when < today ? "late" : ""}>
                Check-in · {fmt(when)}
              </small>
            </div>
            <p className="brief">
              {nextPrompt(p) || "Pick up where you left off."}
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
          <p>Add another contact to record a connection.</p>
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
    [to, setTarget] = useState(mapping ? "" : fallback.id),
    [count, expand] = useState(30);
  const a = anchor || ids.get(from) || start,
    b = ids.get(to) || fallback;
  const [removing, askRemove] = useState("");
  function right(id: string) {
    askRemove("");
    setTarget(id);
  }
  const [reason, describe] = useState(""),
    [relation, label] = useState("Colleagues"),
    [scope, focus] = useState(""),
    [archived, archive] = useState(false);
  const route = mapping && to ? path(graph, a.id, b.id) : [];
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
          ...contacts(people.filter((p) => p.id !== anchor?.id)),
        ]}
      />
    </label>
  );
  const pair = (
    <>
      {!anchor && selector("First person", a.id, left)}
      {selector("Second person", b.id, right)}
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
  if (mapping) {
    const neighbors = Array.from(graph.get(a.id)!, ([id, label]) => ({
      person: ids.get(id)!,
      label,
    })).sort((x, y) => x.person.name.localeCompare(y.person.name));
    const selected = ids.get(to);
    const badges = (p: Row) => (
      <div className="chips pathCircles">
        {circles(p).map((name) => (
          <button key={name} onClick={() => openCircle(name)}>
            <i style={{ background: circleColor(name) }} />
            {name}
          </button>
        ))}
      </div>
    );
    return (
      <section className="tile ego">
        <h3>
          <Network />
          {a.name}’s network <small>{neighbors.length}</small>
        </h3>
        {badges(a)}
        <div className="findConnection">
          <Picker
            label="Find a connection"
            search
            value={selected?.id || ""}
            onChange={right}
            options={contacts(
              people.filter((p) => p.id !== a.id),
              graph.get(a.id),
            )}
            placeholder="Find or add a connection…"
          />
          {selected && (
            <button title="Clear connection" onClick={() => right("")}>
              <X />
            </button>
          )}
        </div>
        {selected && (
          <div className="selectedConnection">
            {!direct && (
              <>
                <p>
                  {route.length
                    ? "Connected through " +
                      route
                        .slice(1, -1)
                        .map((id) => ids.get(id)!.name)
                        .join(" → ")
                    : "No recorded connection."}
                </p>
                <small>
                  Record a direct relationship if they know each other.
                </small>
              </>
            )}
            <div className="pairing">{selectorLabel()}</div>
          </div>
        )}
        {!neighbors.length && (
          <p>
            No connections recorded. Search for someone they know to add the
            first link.
          </p>
        )}
        <div className="knownPeople">
          {neighbors.slice(0, count).map(({ person: p, label }) => (
            <div key={p.id} className={p.id === to ? "currentNeighbor" : ""}>
              <div className="neighborLine">
                <Person p={p} visit={visit} />
                <button
                  className="edgeLabel"
                  onClick={() => right(to === p.id ? "" : p.id)}
                >
                  {label === "Introducer"
                    ? a.introducer === p.id
                      ? "Introduced by"
                      : "Introduced you to"
                    : label}
                </button>
              </div>
              {badges(p)}
            </div>
          ))}
        </div>
        {neighbors.length > count && (
          <button className="link" onClick={() => expand(count + 30)}>
            Show more
          </button>
        )}
      </section>
    );
  }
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
              onClick={async () => {
                if (removing !== known.id) {
                  askRemove(known.id);
                  return;
                }
                if (await save(known.id, { deleted: "yes" })) {
                  askRemove("");
                  right("");
                }
              }}
            >
              <Trash2 />
              {removing === known.id ? "Confirm removal" : "Remove link"}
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
