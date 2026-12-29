import {
  useId,
  useState,
  useRef,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { Maximize2, Minus, Plus, Network, X, Layers } from "lucide-react";
import { createPortal } from "react-dom";
import { Warmth } from "./Warmth";
import { circles } from "./Circles";
import { connections } from "./connections";
import { contacts, Picker } from "./Picker";
import type { Row } from "./data";
import "./graph.css";
type Props = {
  graphVisit: (id: string) => void;
  graphContact?: string;
  last: Map<string, string>;
  people: Row[];
  all: Row[];
  circleColor: (name: string) => string;
  renderPerson: (p: Row) => ReactNode;
  openCircle: (name: string) => void;
  add: () => void;
};
type Point = { x: number; y: number };
const home = { x: 320, y: 240, z: 1 };
const initials = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
function orbit(center: Point, r: number, i: number, n: number) {
  const theta = (i * 2 * Math.PI) / n - Math.PI / 2;
  return {
    x: center.x + Math.cos(theta) * r,
    y: center.y + Math.sin(theta) * r,
  };
}
function GraphNode({
  p,
  last,
  degree,
  tint,
  children,
  ...props
}: React.SVGProps<SVGGElement> & {
  p: Row;
  last?: string;
  degree: number;
  tint: (name: string) => string;
}) {
  const [target, preview] = useState<SVGGElement | null>(null);
  const tipId = useId();
  const tip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!target || !tip.current) return;
    const box = tip.current,
      rect = target.getBoundingClientRect();
    const left =
      rect.right + 12 + box.offsetWidth <= innerWidth - 8
        ? rect.right + 12
        : rect.left - box.offsetWidth - 12;
    box.style.left =
      Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, left)) + "px";
    box.style.top =
      Math.max(
        8,
        Math.min(
          innerHeight - box.offsetHeight - 8,
          rect.top + (rect.height - box.offsetHeight) / 2,
        ),
      ) + "px";
    const dismiss = () => preview(null);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [target]);
  return (
    <g
      {...props}
      aria-describedby={target ? tipId : undefined}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && !e.buttons) preview(e.currentTarget);
      }}
      onPointerLeave={() => preview(null)}
      onPointerDown={() => preview(null)}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) preview(e.currentTarget);
      }}
      onBlur={() => preview(null)}
      onClick={(e) => {
        preview(null);
        props.onClick?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && target) e.stopPropagation();
        preview(null);
        props.onKeyDown?.(e);
      }}
    >
      {children}
      {target &&
        createPortal(
          <div ref={tip} id={tipId} role="tooltip" className="nodePreview">
            <div>
              <span
                className="miniAvatar"
                style={{ background: tint(circles(p)[0]) }}
              >
                {initials(p.name)}
              </span>
              <div>
                <b>{p.name}</b>
                <small>{[p.role, p.company].filter(Boolean).join(" · ")}</small>
              </div>
            </div>
            {p.personalRole && <strong>{p.personalRole}</strong>}
            {p.email && <div>{p.email}</div>}
            {p.phone && <div>{p.phone}</div>}
            <div className="miniGroups">
              {circles(p)
                .slice(0, 3)
                .map((g) => (
                  <span key={g}>
                    <i style={{ background: tint(g) }} />
                    {g}
                  </span>
                ))}
            </div>
            <div className="miniStats">
              <Warmth last={last} compact />
              {degree} {degree === 1 ? "connection" : "connections"}
            </div>
          </div>,
          document.body,
        )}
    </g>
  );
}
export function NetworkGraph({
  graphVisit,
  graphContact,
  last,
  people,
  all,
  circleColor,
  renderPerson,
  openCircle,
  add,
}: Props) {
  const [chosen, pick] = useState<string[]>([]),
    [focus, select] = useState(""),
    [camera, move] = useState(home);
  const drag = useRef<{
    x: number;
    y: number;
    start: typeof home;
    moved: boolean;
  } | null>(null);
  const graph = connections(people, all);
  const memberships = new Map(people.map((p) => [p.id, circles(p)]));
  const groups = new Map<string, Row[]>();
  const pairs = new Map<string, { a: string; b: string; members: Row[] }>();
  for (const p of people) {
    const names = memberships.get(p.id)!.sort();
    for (const [i, a] of names.entries()) {
      if (!groups.has(a)) groups.set(a, []);
      groups.get(a)!.push(p);
      for (const b of names.slice(i + 1)) {
        const key = JSON.stringify([a, b]);
        if (!pairs.has(key)) pairs.set(key, { a, b, members: [] });
        pairs.get(key)!.members.push(p);
      }
    }
  }
  const names = Array.from(groups.keys()).sort(
    (a, b) => groups.get(b)!.length - groups.get(a)!.length,
  );
  const overlaps = Array.from(pairs.values()).sort(
    (a, b) => b.members.length - a.members.length,
  );
  const filters = chosen.filter((g) => groups.has(g));
  const selected = people.find((p) => p.id === focus);
  const near = graph.get(focus);
  const pair = filters.length === 2;
  const visible = filters.length ? filters : names.slice(0, 6);
  const relevant = people.filter(
    (p) =>
      (!filters.length &&
        (!names.length
          ? graph.get(p.id)!.size > 0
          : memberships.get(p.id)!.length > 0)) ||
      filters.some((g) => memberships.get(p.id)!.includes(g)),
  );
  const shared = pair
    ? relevant.filter((p) =>
        filters.every((g) => memberships.get(p.id)!.includes(g)),
      )
    : [];
  const sharedIds = new Set(shared.map((p) => p.id));
  const radius = pair
    ? 164
    : visible.length < 2
      ? 185
      : visible.length <= 3
        ? 103
        : 82;
  const centers = visible.map((name, i) => {
    const a =
      (2 * Math.PI * i) / visible.length -
      (visible.length === 2 ? 0 : Math.PI / 2);
    return {
      name,
      x: pair
        ? 213 + 214 * i
        : visible.length === 1
          ? 320
          : 320 + Math.cos(a) * 202,
      y:
        visible.length <= 2
          ? 240
          : 240 + Math.sin(a) * (visible.length === 3 ? 112 : 139),
    };
  });
  const points = new Map<string, Point>();
  const nodes: Row[] = [];
  function place(
    rows: Row[],
    center: Point,
    r: number,
    max: number,
    vertical = false,
  ) {
    const count = Math.min(rows.length, max);
    for (let i = 0; i < count; i++) {
      const p = rows[i];
      const pt = vertical
        ? {
            x: center.x,
            y:
              center.y +
              (i - (count - 1) / 2) *
                Math.min(80, 232 / Math.max(1, count - 1)),
          }
        : count === 1
          ? center
          : orbit(
              center,
              r * (count > 8 && i >= 8 ? 0.48 : 1),
              i % 8,
              i >= 8 ? count - 8 : Math.min(count, 8),
            );
      nodes.push(p);
      points.set(p.id, pt);
    }
  }
  const byDegree = (a: Row, b: Row) =>
    graph.get(b.id)!.size - graph.get(a.id)!.size;
  if (selected) {
    place([selected], home, 0, 1);
    const friends = people.filter((p) => near?.has(p.id));
    if (friends.length === 1) place(friends, { x: 320, y: 105 }, 0, 1);
    else place(friends.slice(0, 8), home, 119, 8);
    const outer = friends.slice(8, 24);
    outer.forEach((p, i) =>
      place([p], orbit(home, 192, i, outer.length), 0, 1),
    );
  } else if (!visible.length)
    place([...relevant].sort(byDegree), home, 164, 14);
  else {
    for (const [i, c] of centers.entries()) {
      const rows = groups
        .get(c.name)!
        .filter((p) =>
          pair
            ? !sharedIds.has(p.id)
            : visible.find((g) => memberships.get(p.id)!.includes(g)) ===
              c.name,
        );
      place(
        rows.sort(byDegree),
        pair ? { x: i ? 465 : 175, y: 240 } : c,
        pair ? 81 : radius * 0.66,
        visible.length > 2 ? 8 : 12,
      );
    }
    if (pair) place(shared, home, 0, 5, true);
  }
  const edges = nodes.flatMap((p) =>
    Array.from(graph.get(p.id)!.keys())
      .filter(
        (id) =>
          points.has(id) &&
          p.id < id &&
          (!selected || p.id === focus || id === focus),
      )
      .map((id) => [p.id, id]),
  );
  const scene = useRef<HTMLDivElement>(null);
  function reveal() {
    requestAnimationFrame(() =>
      scene.current?.scrollIntoView({ block: "nearest" }),
    );
  }
  function choose(next: string[]) {
    reveal();
    pick(next);
    select("");
    move(home);
  }
  function person(id: string) {
    reveal();
    select(id);
    move(home);
  }
  function toggle(name: string) {
    choose(
      filters.includes(name)
        ? filters.filter((f) => f !== name)
        : [...filters.slice(-1), name],
    );
  }
  const keyAction = (fn: () => void) => ({
    tabIndex: 0,
    role: "button",
    onClick: () => {
      if (!drag.current?.moved) fn();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    },
  });
  const count = selected ? (near?.size || 0) + 1 : relevant.length;
  if (!people.length)
    return (
      <section className="tile">
        <h2>Network graph</h2>
        <p>Add people to explore their connections.</p>
        <button className="primary" onClick={add}>
          New contact
        </button>
      </section>
    );
  return (
    <div className="graphPage">
      <div className="graphMain tile">
        <div className="graphHeading">
          <h2>
            <Network />
            Network graph
          </h2>
          <Picker
            label="Find a person"
            placeholder="Find people…"
            search
            options={contacts(people)}
            value={selected?.id || ""}
            onChange={person}
          />
        </div>
        <div className="graphFilters">
          <button
            aria-pressed={!filters.length && !selected}
            onClick={() => choose([])}
          >
            All
          </button>
          {names.map((n) => (
            <button
              key={n}
              aria-pressed={!selected && filters.includes(n)}
              onClick={() => toggle(n)}
            >
              <i style={{ background: circleColor(n) }} />
              {n} <small>{groups.get(n)!.length}</small>
            </button>
          ))}
        </div>
        {!nodes.length && (
          <p>
            Add people to circles or record connections to build your graph.
          </p>
        )}
        <div className="mapScene" hidden={!nodes.length} ref={scene}>
          <div className="mapTools">
            {selected && (
              <button title="Back to circles" onClick={() => person("")}>
                <X />
              </button>
            )}
            <button
              title="Zoom in"
              disabled={camera.z >= 3}
              onClick={() =>
                move({ ...camera, z: Math.min(3, camera.z + 0.5) })
              }
            >
              <Plus />
            </button>
            <button
              title="Zoom out"
              disabled={camera.z === 1}
              onClick={() =>
                move(camera.z <= 1.5 ? home : { ...camera, z: camera.z - 0.5 })
              }
            >
              <Minus />
            </button>
            <button title="Fit graph" onClick={() => move(home)}>
              <Maximize2 />
            </button>
          </div>
          <svg
            className="networkCanvas"
            data-zoom={camera.z > 1}
            viewBox={[
              camera.x - 320 / camera.z,
              camera.y - 240 / camera.z,
              640 / camera.z,
              480 / camera.z,
            ].join(" ")}
            aria-label="People and connections"
            onPointerDown={(e) => {
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                start: camera,
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || !e.buttons || camera.z === 1) return;
              const x = d.x - e.clientX,
                y = d.y - e.clientY;
              if (Math.hypot(x, y) < 5) return;
              d.moved = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              const scale = 1 / (e.currentTarget.getScreenCTM()?.a || 1);
              move({
                ...camera,
                x: Math.max(0, Math.min(640, d.start.x + x * scale)),
                y: Math.max(0, Math.min(480, d.start.y + y * scale)),
              });
            }}
          >
            {!selected &&
              centers.map((c) => (
                <g
                  key={c.name}
                  className="bubble"
                  {...keyAction(() => toggle(c.name))}
                  aria-label={"Filter " + c.name}
                >
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={radius}
                    fill={circleColor(c.name)}
                    fillOpacity=".13"
                    stroke={circleColor(c.name)}
                    strokeOpacity=".64"
                    strokeWidth="2"
                  />
                  <text x={c.x} y={c.y - radius + 5}>
                    {c.name.length > 16 ? c.name.slice(0, 15) + "…" : c.name}
                  </text>
                </g>
              ))}
            {!selected &&
              !pair &&
              nodes.map((p) =>
                centers
                  .filter((c) => memberships.get(p.id)!.includes(c.name))
                  .slice(1)
                  .map((c) => (
                    <line
                      key={p.id + ":" + c.name}
                      x1={points.get(p.id)!.x}
                      y1={points.get(p.id)!.y}
                      x2={c.x}
                      y2={c.y}
                      stroke={circleColor(c.name)}
                      strokeWidth="2"
                      strokeDasharray="4 5"
                    />
                  )),
              )}
            {edges.map(([a, b]) => (
              <line
                key={a + ":" + b}
                className="networkEdge"
                x1={points.get(a)!.x}
                y1={points.get(a)!.y}
                x2={points.get(b)!.x}
                y2={points.get(b)!.y}
              />
            ))}
            {nodes.map((p) => {
              const pos = points.get(p.id)!,
                colors = memberships.get(p.id)!.map(circleColor),
                n = colors.length;
              const r =
                focus === p.id ? 31 : visible.length > 2 && !selected ? 17 : 20;
              return (
                <GraphNode
                  p={p}
                  last={last.get(p.id)}
                  degree={graph.get(p.id)!.size}
                  tint={circleColor}
                  className="graphNode"
                  aria-pressed={graphContact === p.id}
                  aria-label={"Explore " + p.name}
                  key={p.id}
                  transform={"translate(" + pos.x + "," + pos.y + ")"}
                  {...keyAction(() => graphVisit(p.id))}
                >
                  <circle
                    r={r}
                    fill="var(--surface)"
                    stroke="var(--input)"
                    strokeWidth="4"
                  />
                  {colors.map((c, i) => (
                    <circle
                      key={i}
                      r={r}
                      fill="none"
                      stroke={c}
                      strokeWidth="4"
                      pathLength={n}
                      strokeDasharray={"1 " + (n - 1)}
                      strokeDashoffset={-i}
                    />
                  ))}
                  <circle r={Math.max(r, 23)} fill="transparent" />
                  <text y="5">{initials(p.name)}</text>
                  {((selected && nodes.length <= 10) ||
                    (!selected &&
                      nodes.length <= 10 &&
                      visible.length <= 2)) && (
                    <text className="nodeName" y={r + 17}>
                      {p.name.split(" ")[0].slice(0, 12)}
                    </text>
                  )}
                </GraphNode>
              );
            })}
          </svg>
        </div>
        <div className="mapLegend">
          {graphContact && focus !== graphContact && (
            <button className="link" onClick={() => person(graphContact)}>
              <Network />
              Center on {people.find((p) => p.id === graphContact)?.name}
            </button>
          )}
          <span>━━ Recorded connection</span>
          <span>◉ Circle membership</span>
          {!selected && !pair && <span>┄ Other circle</span>}
        </div>
        <p>
          {selected
            ? selected.name + " · " + near?.size + " direct connections"
            : pair
              ? shared.length + " in both circles"
              : !names.length
                ? "Search for anyone to explore their connections."
                : "Select two circles to compare their members."}{" "}
          {count > nodes.length &&
            "Showing " +
              nodes.length +
              " of " +
              count +
              " people. Search to find anyone."}
        </p>
      </div>
      {!graphContact && (
        <div className="graphSide">
          {selected ? (
            <>
              <button className="link" onClick={() => person("")}>
                ← Back to circles
              </button>
              {renderPerson(selected)}
            </>
          ) : (
            <>
              {filters.length > 0 && (
                <section className="tile">
                  <h3>
                    {pair ? "Shared members" : "Members"} ·{" "}
                    {pair ? shared.length : relevant.length}
                  </h3>
                  {filters.map((n) => (
                    <button
                      key={n}
                      className="link"
                      onClick={() => openCircle(n)}
                    >
                      Open {n} →
                    </button>
                  ))}
                  <div className="mapRoster">
                    {(pair ? shared : relevant).map((p) => (
                      <button key={p.id} onClick={() => person(p.id)}>
                        {p.name}
                      </button>
                    ))}
                  </div>
                </section>
              )}
              <section className="tile overlaps">
                <h3>
                  <Layers />
                  Circle overlaps
                </h3>
                {!overlaps.length && (
                  <p>
                    No shared members yet. Assign a contact to more than one
                    circle to see overlaps.
                  </p>
                )}
                {overlaps.map(({ a, b, members }) => (
                  <button
                    key={JSON.stringify([a, b])}
                    onClick={() => choose([a, b])}
                    aria-pressed={filters.includes(a) && filters.includes(b)}
                  >
                    <span>
                      <i style={{ background: circleColor(a) }} />
                      {a}
                    </span>
                    <span>
                      <i style={{ background: circleColor(b) }} />
                      {b}
                    </span>
                    <b>{members.length}</b>
                  </button>
                ))}
              </section>
              {filters.length === 0 && (
                <section className="tile">
                  <h3>Most connections</h3>
                  {[...people]
                    .sort(byDegree)
                    .slice(0, 6)
                    .filter((p) => graph.get(p.id)!.size)
                    .map((p) => (
                      <button
                        className="connectorRow"
                        key={p.id}
                        onClick={() => person(p.id)}
                      >
                        {p.name}
                        <small>{graph.get(p.id)!.size}</small>
                      </button>
                    ))}
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
