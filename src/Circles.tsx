import { Warmth } from "./Warmth";
import { Picker } from "./Picker";
import { useState, useRef, type ReactNode, type CSSProperties } from "react";
import {
  Layers,
  Plus,
  Check,
  Pencil,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Route,
  Users,
  UserPlus,
  Bell,
  Clock3,
} from "lucide-react";
import { change, type DB, type Row } from "./data";
import { date } from "./sample";
import "./circles.css";

export type Commit = (fn: (db: DB) => void) => Promise<boolean | undefined>;
export const palette = [
  "#587490",
  "#c16c26",
  "#078774",
  "#286ec9",
  "#1389ac",
  "#7055be",
  "#c44e70",
  "#8849a4",
];
export { circles } from "./family";
import { circles, familyIndex } from "./family";
const canonical = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
export function circleIndex(all: Row[]) {
  const names = new Set<string>(),
    colors = new Map<string, string>();
  for (const p of all) {
    if (p.kind === "circle") {
      names.add(p.name);
      colors.set(p.name, p.color);
    }
    if (p.kind === "person" && !p.archived)
      for (const c of circles(p)) names.add(c);
  }
  const family = familyIndex(all, names);
  if (family.children.length) names.add(family.parent);
  const groups = Array.from(names).sort((a, b) => a.localeCompare(b));
  groups.forEach((g, i) => {
    if (!colors.has(g)) colors.set(g, palette[i % palette.length]);
  });
  return { groups, family, tint: (g: string) => colors.get(g) || "#64748b" };
}
// Older vaults store only memberships. Keep empty circles and their colors
// when the last person leaves or an alphabetically earlier circle is added.
export function retainCircles(
  db: DB,
  all: Row[],
  extra: string[] = [],
  skip = "",
) {
  const { groups, tint } = circleIndex(all);
  const known = new Set(
    all.filter((r) => r.kind === "circle").map((r) => r.name),
  );
  const names = new Set([...groups, ...extra]);
  let next = groups.length;
  for (const name of names) {
    if (known.has(name) || name === skip) continue;
    const base = "circle-" + name;
    const color = groups.includes(name)
      ? tint(name)
      : palette[next++ % palette.length];
    change(db, db[base] ? crypto.randomUUID() : base, {
      kind: "circle",
      name,
      color,
    });
  }
}
type Index = ReturnType<typeof circleIndex>;
const colorStyle = (color: string) => ({ "--circle": color }) as CSSProperties;

const relatives = [
  "Mother",
  "Father",
  "Parent",
  "Sister",
  "Brother",
  "Sibling",
  "Daughter",
  "Son",
  "Child",
  "Partner",
  "Spouse",
  "Wife",
  "Husband",
  "Grandmother",
  "Grandfather",
  "Grandchild",
  "Aunt",
  "Uncle",
  "Cousin",
  "Niece",
  "Nephew",
  "In-law",
  "Stepparent",
  "Stepsibling",
  "Godparent",
];
export function CirclePicker({
  compact,
  family,
  people,
  role,
  groups,
  tint,
  initial,
}: {
  compact?: boolean;
  initial: string[];
  people: Row[];
  role?: string;
} & Index) {
  const [personalRole, assign] = useState(role || "");
  const roles = Array.from(
    new Set([
      ...people.map((p) => p.personalRole).filter(Boolean),
      ...relatives,
      "Friend",
      "Neighbor",
      "Colleague",
      "Mentor",
      "Classmate",
    ]),
  );
  const [chosen, set] = useState(() => family.expand(initial)),
    [draft, input] = useState("");
  const showFamily =
    relatives.includes(personalRole) || chosen.includes(family.parent);
  const names = Array.from(
    new Map(
      [...groups, ...chosen, family.parent, ...family.options].map((g) => [
        canonical(g),
        g,
      ]),
    ).values(),
  ).map((g) => groups.find((n) => canonical(n) === canonical(g)) || g);
  const typed = draft
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => names.find((n) => canonical(n) === canonical(s)) || s);
  const values = family.expand(
    Array.from(
      new Map([...typed, ...chosen].map((g) => [canonical(g), g])).values(),
    ),
  );
  function choice(g: string) {
    const active = chosen.includes(g);
    return (
      <button
        type="button"
        key={g}
        aria-pressed={active}
        style={colorStyle(tint(g))}
        onClick={() =>
          set(
            active
              ? chosen.filter(
                  (n) =>
                    n !== g && (g !== family.parent || !family.isBranch(n)),
                )
              : family.expand([...chosen, g]),
          )
        }
      >
        <i />
        {g}
        {active && <Check />}
      </button>
    );
  }
  function add() {
    set(values);
    input("");
  }
  return (
    <div className="circlePicker">
      {!compact && (
        <label>
          Who is this person to me?
          <Picker
            label="Who is this person to me?"
            name="personalRole"
            search
            custom
            value={personalRole}
            onChange={assign}
            options={[{ label: "Not specified", value: "" }, ...roles]}
            placeholder="Choose or type a relationship…"
          />
        </label>
      )}
      {!compact && <small>Circles</small>}
      <input type="hidden" name="circles" value={values.join(", ")} />
      <div className="circleChoices">
        {names.filter((g) => !family.isBranch(g)).map(choice)}
        {showFamily && (
          <>
            <strong className="familyCaption">{family.parent} subgroups</strong>
            {names.filter(family.isBranch).map(choice)}
          </>
        )}
      </div>
      <div className="circleAdd">
        <input
          aria-label="New circle"
          placeholder="Add a circle…"
          value={draft}
          onChange={(e) => input(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          title="Add circle"
          disabled={!draft.trim()}
          onClick={add}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}

type Props = Index & {
  selected: string;
  onSelect: (name: string) => void;
  newContact: (circle: string, name: string) => void;
  notify: (text: string) => void;
  paths: (anchor: Row, openCircle: (name: string) => void) => ReactNode;
  people: Row[];
  all: Row[];
  last: Map<string, string>;

  view: (filter: string) => void;
  visit: (id: string) => void;
  commit: Commit;
  busy: boolean;
};
export function Circles({
  newContact,
  family,
  notify,
  selected,
  onSelect,
  paths,
  groups,
  tint,
  people,
  all,
  last,

  visit,
  view,
  commit,
  busy,
}: Props) {
  const [pathId, trace] = useState(""),
    [mode, edit] = useState(""),
    [draft, type] = useState(""),
    [subgroup, markSubgroup] = useState(false),
    [color, paint] = useState(palette[0]),
    [query, search] = useState(""),
    [limit, more] = useState(40),
    [chosen, set] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null),
    previousScroll = useRef(0);
  const rosterRef = useRef<HTMLElement>(null);
  function reveal() {
    if (matchMedia("(max-width:740px)").matches)
      requestAnimationFrame(() =>
        rosterRef.current?.scrollIntoView({ block: "start" }),
      );
  }
  const current = groups.includes(selected) ? selected : groups[0] || "";
  const since = date(-29),
    unassigned = people.filter((p) => !circles(p).length);
  const index = new Map(groups.map((g) => [g, [] as Row[]]));
  for (const p of people)
    for (const g of family.expand(circles(p))) index.get(g)?.push(p);
  const stats = groups
    .map((name) => {
      const members = index.get(name)!;
      return {
        name,
        members,
        active: members.filter((p) => (last.get(p.id) || "") >= since).length,
      };
    })
    .sort((a, b) => b.members.length - a.members.length);
  const ordered = stats
    .filter((g) => !family.isBranch(g.name))
    .flatMap((g) =>
      g.name === family.parent
        ? [g, ...stats.filter((c) => family.isBranch(c.name))]
        : [g],
    );
  const members = index.get(current) || [];
  const anchor = members.find((p) => p.id === pathId);
  const largest = Math.max(1, stats[0]?.members.length || 0);
  const metadata = all.find((p) => p.kind === "circle" && p.name === current);
  const conflict = groups.some(
    (g) =>
      (mode === "new" || g !== current) && canonical(g) === canonical(draft),
  );
  const invalidName = !draft.trim() || draft.includes(",") || conflict;
  function reset(g: string) {
    trace("");
    onSelect(g);
    edit("");
    search("");
    more(40);
  }
  function start(action: string) {
    reveal();
    trace("");
    edit(action);
    markSubgroup(action !== "new" && family.isBranch(current));
    type(action === "new" ? "" : current);
    paint(
      action === "new"
        ? palette[groups.length % palette.length]
        : tint(current),
    );
    search("");
    more(40);
    set(members.map((p) => p.id));
  }
  async function save(remove = false) {
    if (busy || (!remove && mode !== "members" && invalidName)) return;
    if (
      remove &&
      !confirm(
        "Remove this circle from all its members? Contacts and their history will stay.",
      )
    )
      return;
    const name = draft.trim();
    const ok = await commit((db) => {
      retainCircles(db, all, [], mode === "rename" ? current : "");
      if (mode === "members") {
        const ids = new Set(chosen);
        for (const p of people) {
          const list = circles(p);
          if (ids.has(p.id) !== family.expand(list).includes(current))
            change(db, p.id, {
              circles: (ids.has(p.id)
                ? [...list, current]
                : list.filter(
                    (g) =>
                      g !== current &&
                      (current !== family.parent || !family.isBranch(g)),
                  )
              ).join(", "),
            });
        }
        return;
      }
      if (remove) {
        if (metadata) change(db, metadata.id, { deleted: "yes" });
      } else
        change(
          db,
          mode === "new" || !metadata ? crypto.randomUUID() : metadata.id,
          {
            kind: "circle",
            name,
            color,
            familyKind:
              mode === "rename" && current === family.parent
                ? "parent"
                : canonical(name) !== canonical(family.parent) &&
                    (subgroup || family.isPreset(name))
                  ? "branch"
                  : "",
          },
        );
      if (mode !== "new")
        for (const p of all) {
          if (p.kind !== "person" || !circles(p).includes(current)) continue;
          change(db, p.id, {
            circles: circles(p)
              .map((g) => (g === current ? (remove ? "" : name) : g))
              .filter(Boolean)
              .join(", "),
          });
        }
    });
    if (ok) {
      reset(remove ? "" : name);
      if (mode === "rename" && !remove && name !== current)
        notify("Circle renamed to " + name);
      if (mode === "members") reveal();
    }
  }
  const ids = new Set(members.map((p) => p.id));
  async function quickAdd(p: Row) {
    if (busy || ids.has(p.id)) return;
    if (
      await commit((db) =>
        change(db, p.id, { circles: [...circles(p), current].join(", ") }),
      )
    ) {
      notify(p.name + " added to " + current);
    }
  }
  const roster = (mode === "members" || query.trim() ? people : members).filter(
    (p) =>
      (p.name + " " + (p.company || "") + " " + (p.email || ""))
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div
      className={
        "workspace circlesPage" +
        (mode === "members" || anchor ? " focusedCircle" : "")
      }
    >
      <header>
        <h1>
          <Layers />
          Circles
        </h1>
        <button className="primary" onClick={() => start("new")}>
          <Plus />
          New circle
        </button>
      </header>
      <div className="circleShortcuts">
        <button onClick={() => view("Unassigned")}>
          <Users />
          {unassigned.length} unassigned
        </button>
        <button onClick={() => view("Warmth")}>
          <Clock3 />
          Warmth
        </button>{" "}
      </div>
      <div className="circleLayout">
        <section className="tile circleChart">
          <h3>Circle size &amp; reach</h3>
          <p>
            Solid color shows people reached in the last 30 days. Each bar
            includes all members.
          </p>
          {ordered.map(({ name, members, active }) => (
            <button
              key={name}
              className={family.isBranch(name) ? "branchRow" : undefined}
              style={colorStyle(tint(name))}
              aria-pressed={current === name && mode !== "new"}
              onClick={() => {
                reset(name);
                reveal();
              }}
            >
              <b>{name}</b>
              <span>
                {active} / {members.length}
              </span>
              <div className="barTrack">
                <div style={{ width: (100 * members.length) / largest + "%" }}>
                  <i
                    style={{
                      width: (100 * active) / (members.length || 1) + "%",
                    }}
                  />
                </div>
              </div>
            </button>
          ))}
          {!groups.length && (
            <p>Create a circle for family, mentors or a community.</p>
          )}
          <small>
            {people.filter((p) => family.roots(p).length > 1).length} people
            belong to multiple circles.
          </small>
        </section>
        <section
          ref={rosterRef}
          className="tile circleRoster"
          style={colorStyle(tint(current))}
        >
          {mode === "new" || mode === "rename" ? (
            <>
              <h3>{mode === "new" ? "New circle" : "Rename circle"}</h3>
              <input
                autoFocus
                aria-label="Circle name"
                onFocus={(event) => {
                  if (mode === "rename") event.currentTarget.select();
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || busy) return;
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void save();
                  } else if (event.key === "Escape") {
                    event.stopPropagation();
                    reset(current);
                  }
                }}
                placeholder="Circle name"
                maxLength={48}
                value={draft}
                onChange={(e) => type(e.target.value)}
              />
              {(mode === "new" || current !== family.parent) && (
                <label className="familyToggle">
                  <input
                    type="checkbox"
                    checked={
                      canonical(draft) !== canonical(family.parent) &&
                      (subgroup || family.isPreset(draft.trim()))
                    }
                    disabled={
                      family.isPreset(draft.trim()) ||
                      canonical(draft) === canonical(family.parent)
                    }
                    onChange={(e) => markSubgroup(e.target.checked)}
                  />
                  Subgroup of {family.parent}
                </label>
              )}
              <div className="swatches">
                {palette.map((c, i) => (
                  <button
                    key={c}
                    title={"Color " + (i + 1)}
                    style={{ background: c }}
                    aria-pressed={color === c}
                    onClick={() => paint(c)}
                  >
                    {color === c && <Check />}
                  </button>
                ))}
              </div>
              {conflict && <p>That circle already exists.</p>}
              {draft.includes(",") && <p>Use a name without commas.</p>}
              <div className="circleControls">
                <button
                  className="primary"
                  disabled={busy || invalidName}
                  onClick={() => save()}
                >
                  Save circle
                </button>
                <button onClick={() => reset(current)}>Cancel</button>
              </div>
              {mode === "rename" &&
                (current !== family.parent || !family.children.length) && (
                  <button
                    disabled={busy}
                    className="danger"
                    onClick={() => save(true)}
                  >
                    <Trash2 />
                    Remove circle
                  </button>
                )}
            </>
          ) : anchor ? (
            <>
              <button
                className="link backToCircle"
                onClick={() => {
                  trace("");
                  requestAnimationFrame(() =>
                    listRef.current?.scrollTo(0, previousScroll.current),
                  );
                  reveal();
                }}
              >
                <ArrowLeft />
                Back to {current}
              </button>
              <div className="circlePaths">
                {paths(anchor, (name) => {
                  reset(name);
                  reveal();
                })}
              </div>
            </>
          ) : current ? (
            <>
              <h3>
                <i />
                {mode === "members" ? (
                  current
                ) : (
                  <button
                    className="renameCircle"
                    title="Edit circle"
                    aria-label={"Rename circle " + current}
                    onClick={() => start("rename")}
                  >
                    <b>{current}</b>
                    <span>
                      <Pencil /> Rename
                    </span>
                  </button>
                )}
              </h3>
              {family.isBranch(current) && (
                <button
                  className="link backToCircle"
                  onClick={() => reset(family.parent)}
                >
                  <ArrowLeft /> {family.parent} subgroup
                </button>
              )}
              {current === family.parent &&
                (mode === "members" ? (
                  <small>
                    Removing a member also removes them from all {family.parent}{" "}
                    subgroups.
                  </small>
                ) : (
                  <details className="familyOptions">
                    <summary>
                      {family.parent} subgroups · {family.children.length}
                    </summary>
                    <div className="circleChoices">
                      {family.options.map((n) => (
                        <button
                          key={n}
                          onClick={() => {
                            if (groups.includes(n)) reset(n);
                            else {
                              start("new");
                              type(n);
                              markSubgroup(true);
                            }
                          }}
                        >
                          {!groups.includes(n) && <Plus />}
                          {n}
                        </button>
                      ))}
                    </div>
                  </details>
                ))}
              <p>
                {members.length} members ·{" "}
                {members.filter((p) => (last.get(p.id) || "") >= since).length}{" "}
                reached in 30 days{" "}
              </p>
              <div className="circleControls">
                {mode === "members" ? (
                  <>
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => save()}
                    >
                      Save members ({chosen.length})
                    </button>
                    <button onClick={() => reset(current)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button
                      className="primary"
                      onClick={() => start("members")}
                    >
                      <UserPlus />
                      Manage members
                    </button>
                    <button
                      className="link"
                      onClick={() => view("● " + current)}
                    >
                      View list <ArrowRight />
                    </button>
                  </>
                )}
              </div>
              <input
                type="search"
                placeholder={
                  mode === "members" ? "Search people" : "Find or add a member…"
                }
                aria-label="Search circle members"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  more(40);
                }}
              />
              <div
                className="memberList"
                ref={listRef}
                role="region"
                aria-label="Circle members"
                key={JSON.stringify([current, mode, query])}
              >
                {roster.slice(0, limit).map((p) => (
                  <div className="memberRow" key={p.id}>
                    <button
                      className="circleMember"
                      aria-pressed={
                        mode === "members" ? chosen.includes(p.id) : undefined
                      }
                      onClick={() =>
                        mode === "members"
                          ? set(
                              chosen.includes(p.id)
                                ? chosen.filter((id) => id !== p.id)
                                : [...chosen, p.id],
                            )
                          : visit(p.id)
                      }
                    >
                      <span className="memberInitial">{p.name[0]}</span>
                      <div>
                        <b>{p.name}</b>
                        <small>{p.company || p.email || " "}</small>
                      </div>
                      {mode === "members" ? (
                        chosen.includes(p.id) ? (
                          <Check />
                        ) : (
                          <Plus />
                        )
                      ) : (
                        <>
                          <Warmth compact last={last.get(p.id)} />
                        </>
                      )}
                    </button>
                    {mode !== "members" && !ids.has(p.id) ? (
                      <button
                        className="outline quickAdd"
                        disabled={busy}
                        aria-label={"Add " + p.name + " to " + current}
                        onClick={() => quickAdd(p)}
                      >
                        <Plus />
                        Add
                      </button>
                    ) : (
                      mode !== "members" &&
                      people.length > 1 && (
                        <button
                          className="link memberPath"
                          aria-label={"Network of " + p.name}
                          onClick={() => {
                            previousScroll.current =
                              listRef.current?.scrollTop || 0;
                            trace(p.id);
                            reveal();
                          }}
                        >
                          <Route />
                          <span>Network</span>
                        </button>
                      )
                    )}
                  </div>
                ))}
                {roster.length > limit && (
                  <button onClick={() => more(limit + 40)}>Show more</button>
                )}
                {mode !== "members" && (!roster.length || !query.trim()) && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => newContact(current, query.trim())}
                  >
                    <UserPlus />
                    New contact in {current}
                  </button>
                )}
                {!roster.length && (
                  <p>
                    {query
                      ? "No matches."
                      : "Search for a name above or manage members in bulk."}
                  </p>
                )}
              </div>
            </>
          ) : (
            <p>Choose New circle to begin.</p>
          )}
        </section>
      </div>
    </div>
  );
}
