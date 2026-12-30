import type { FamilyIndex } from "./family";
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
  family: FamilyIndex;
  visit: (id: string) => void;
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
function label(name: string, expanded: boolean) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0],
    last =
      parts.length > 1
        ? Array.from(parts[parts.length - 1])[0].toUpperCase()
        : "";
  return expanded
    ? first + (last ? " " + last + "." : "")
    : ((Array.from(first)[0] || "") + last).toUpperCase();
}
// Measure unmodified SVG text once per name and font size. The tile can
// change width without stretching the glyphs or measuring a shortened label.
function ContactLabel({
  name,
  expanded,
  font,
  available,
  offset,
}: {
  name: string;
  expanded: boolean;
  font: number;
  available: number;
  offset: number;
}) {
  const ref = useRef<SVGTextElement>(null);
  const [natural, setNatural] = useState(0);
  useLayoutEffect(() => {
    setNatural(ref.current!.getComputedTextLength());
  }, []);
  const fit = natural > available ? available / natural : 1;
  const compact = expanded && fit < 0.85;
  const size = compact ? font : font * fit;
  return (
    <text ref={ref} x={offset} y={size * 0.35} fontSize={size}>
      {label(name, expanded && !compact)}
    </text>
  );
}
type Box = Point & { width: number; height: number };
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
                {label(p.name, false)}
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
  family,
  visit,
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
  const memberships = new Map(people.map((p) => [p.id, family.roots(p)]));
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
  // Only top-level memberships generate intersections. A branch is a drill-down.
  for (const p of people)
    for (const name of circles(p)) {
      if (!family.isBranch(name)) continue;
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name)!.push(p);
    }
  const overlaps = Array.from(pairs.values()).sort(
    (a, b) => b.members.length - a.members.length,
  );
  const filters = chosen.filter((g) => groups.has(g));
  const branch =
    filters.length === 1 && family.isBranch(filters[0]) ? filters[0] : "";
  const familyView = !!branch || filters.includes(family.parent);
  const shortcuts = overlaps
    .filter(
      ({ a, b }) =>
        filters.length !== 1 || a === filters[0] || b === filters[0],
    )
    .slice(0, 8);
  const selected = people.find((p) => p.id === focus);
  const near = graph.get(focus);
  const pair = filters.length === 2;
  // One intersection at a time keeps multi-circle contacts unique.
  const overview =
    !filters.length && !selected && overlaps.length ? overlaps[0] : undefined;
  const featured = overview ? [overview.a, overview.b] : [];
  const visible = filters.length
    ? filters
    : [...featured, ...names.filter((n) => !featured.includes(n))].slice(0, 6);
  const relevant = branch
    ? groups.get(branch)!
    : people.filter(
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
    : (overview?.members ?? []);
  const sharedIds = new Set(shared.map((p) => p.id));
  const canvas = useRef<SVGSVGElement>(null);
  const [fitScale, setFitScale] = useState(1);
  useLayoutEffect(() => {
    const svg = canvas.current;
    if (!svg) return;
    const observer = new ResizeObserver(([{ contentRect: r }]) => {
      if (r.width && r.height)
        setFitScale(Math.min(r.width / 640, r.height / 480));
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, [!!people.length]);
  const scale = fitScale * camera.z;
  const points = new Map<string, Box>();
  const nodes: Row[] = [];
  const byDegree = (a: Row, b: Row) =>
    graph.get(b.id)!.size - graph.get(a.id)!.size;
  // Keep the grid stable during zoom. Only labels and tile dimensions adapt.
  function place(rows: Row[], box: Box, columns: number, limit: number) {
    const n = Math.min(rows.length, limit);
    if (!n) return;
    const cols = Math.min(columns, n),
      lines = Math.ceil(n / cols);
    const dx = Math.min(194, box.width / cols),
      dy = Math.min(88, box.height / lines);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols),
        count = Math.min(cols, n - row * cols);
      const p = rows[i];
      nodes.push(p);
      points.set(p.id, {
        x: box.x + ((i % cols) - (count - 1) / 2) * dx,
        y: box.y + (row - (lines - 1) / 2) * dy,
        width: dx - (dx < 45 ? 5 : 14),
        height: Math.min(dy - 10, 46),
      });
    }
  }
  const panels: (Point & { name: string; radius: number; total: number })[] =
    [];
  if (selected) {
    const friends = people.filter((p) => near?.has(p.id));
    place([selected], { ...home, width: 160, height: 62 }, 1, 1);
    for (const side of [0, 1]) {
      const rows = friends.filter((_, i) => i % 2 === side);
      place(
        rows,
        { x: side ? 525 : 115, y: 240, width: 222, height: 460 },
        rows.length > 8 ? 2 : 1,
        12,
      );
    }
  } else if (!visible.length) {
    place(relevant.sort(byDegree), { ...home, width: 620, height: 460 }, 4, 32);
  } else {
    if (branch)
      panels.push({
        name: family.parent,
        x: 320,
        y: 243,
        radius: 224,
        total: groups.get(family.parent)!.length,
      });
    const overlap = shared.length > 0;
    const compact = overlap && visible.length > 2;
    const topCount = compact ? Math.max(2, visible.length - 3) : 2;
    const mid = topCount === 3 ? 194 : 320;
    const lensY = compact ? 125 : 243;
    const cols = visible.length > 4 ? 3 : Math.min(2, visible.length);
    const bands = Math.ceil(visible.length / cols);
    visible.forEach((name, i) => {
      const inLens = overlap && i < 2;
      const band = compact ? Number(i >= topCount) : Math.floor(i / cols);
      const across = compact
        ? visible.length - topCount
        : Math.min(cols, visible.length - band * cols);
      const radius = branch
        ? 165
        : inLens
          ? compact
            ? 110
            : 192
          : compact
            ? across === 3
              ? 96
              : 106
            : Math.min(320 / cols - 12, 240 / bands - 10);
      const x = inLens
        ? mid + (i ? 1 : -1) * (compact ? 43 : 116)
        : compact && !band
          ? 474
          : 320 +
            ((compact ? i - topCount : i % cols) - (across - 1) / 2) *
              (2 * radius + 24);
      const y = inLens
        ? lensY
        : compact
          ? band
            ? 365
            : 125
          : 243 + (band - (bands - 1) / 2) * 236;
      const group = groups.get(name)!;
      panels.push({ name, total: group.length, x, y, radius });
      const rows = group
        .filter((p) =>
          branch || pair
            ? !sharedIds.has(p.id)
            : !sharedIds.has(p.id) &&
              visible.find((g) => memberships.get(p.id)!.includes(g)) === name,
        )
        .sort(byDegree);
      if (!rows.length) return;
      if (inLens) {
        // Keep the exclusive tiles clear of the other group's nearest edge.
        place(
          rows,
          compact
            ? { x: mid + (i ? 104 : -104), y, width: 73, height: 116 }
            : { x: i ? 495 : 145, y, width: 194, height: 230 },
          compact ? (rows.length > 4 ? 2 : 1) : rows.length > 6 ? 2 : 1,
          compact ? 8 : 12,
        );
        return;
      }
      // Fit each row to the shortest chord touched by its tile corners.
      const maxLines = Math.floor((2 * radius - 28) / 40);
      const maxCols = Math.max(2, Math.floor(radius / 44));
      const n = Math.min(rows.length, maxLines * maxCols);
      const lines = Math.min(n, maxLines, Math.ceil(Math.sqrt(n * 2)));
      const step = Math.min(64, (2 * radius - 44) / lines);
      const strips = Array.from({ length: lines }, (_, j) => {
        const offset = (j - (lines - 1) / 2) * step;
        const edge = Math.abs(offset) + Math.min(23, (step - 10) / 2);
        return {
          offset,
          width: 2 * Math.sqrt((radius - 6) ** 2 - edge ** 2),
          count: 1,
        };
      });
      // Give spare slots to the widest rows before filling the curved ends.
      for (let j = lines; j < n; j++) {
        const widest = strips.reduce((a, b) =>
          a.width / (a.count + 1) >= b.width / (b.count + 1) ? a : b,
        );
        widest.count++;
      }
      let start = 0;
      for (const strip of strips) {
        place(
          rows.slice(start, start + strip.count),
          { x, y: y + strip.offset, width: strip.width, height: step },
          strip.count,
          strip.count,
        );
        start += strip.count;
      }
    });
    if (overlap) {
      // At the top and bottom of this box both disks still cover its full width.
      place(
        shared,
        compact
          ? { x: mid, y: lensY, width: 116, height: 100 }
          : { x: 320, y: 243, width: 126, height: 176 },
        shared.length > (compact ? 2 : 5) ? 2 : 1,
        compact ? 4 : 10,
      );
    }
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
    if (branch) return choose([name === branch ? family.parent : name]);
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
        <div className="graphToolbar">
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
                aria-pressed={
                  !selected &&
                  (filters.includes(n) || (!!branch && n === family.parent))
                }
                onClick={() => toggle(n)}
              >
                <i style={{ background: circleColor(n) }} />
                {n} <small>{groups.get(n)!.length}</small>
              </button>
            ))}
          </div>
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
        </div>
        {!selected &&
          groups.has(family.parent) &&
          (familyView || family.children.length > 0) && (
            <div
              className={familyView ? "familyStrip expanded" : "familyStrip"}
              role="group"
              aria-label={family.parent + " subgroups"}
            >
              <button
                onClick={() => choose([family.parent])}
                aria-pressed={familyView && !branch}
              >
                <i style={{ background: circleColor(family.parent) }} />
                {family.parent} ›
              </button>
              {(familyView ? family.options : family.children).map((n) => (
                <button
                  key={n}
                  disabled={!groups.has(n)}
                  aria-pressed={branch === n}
                  onClick={() => choose([branch === n ? family.parent : n])}
                >
                  {n} <small>{groups.get(n)?.length ?? 0}</small>
                </button>
              ))}
            </div>
          )}
        {!selected && shortcuts.length > 0 && (
          <div className="pairStrip" aria-label="Compare circles">
            <Layers />
            {shortcuts.map(({ a, b, members }) => {
              const active = pair && filters.includes(a) && filters.includes(b);
              return (
                <button
                  key={JSON.stringify([a, b])}
                  aria-pressed={active}
                  onClick={() => choose(active ? [] : [a, b])}
                >
                  <span className="lensIcon">
                    <i style={{ background: circleColor(a) }} />
                    <i style={{ background: circleColor(b) }} />
                  </span>
                  {a} ∩ {b} <b>{members.length}</b>
                </button>
              );
            })}
          </div>
        )}
        {!nodes.length && (
          <p>
            Add people to circles or record connections to build your graph.
          </p>
        )}
        <div className="mapScene" hidden={!nodes.length} ref={scene}>
          <svg
            ref={canvas}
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
            {panels.map((c, index) => {
              const tight = overview && panels.length > 2 && index < 2;
              const titleWidth = tight
                ? 143
                : Math.min(
                    2 * c.radius - 16,
                    panels.length === 2 && shared.length ? 220 : 320,
                  );
              const color = circleColor(c.name);
              const title = c.name + " · " + c.total;
              const font = Math.min(21, Math.max(14, 15 / scale));
              return (
                <g
                  key={c.name}
                  className="groupBox"
                  {...keyAction(() => toggle(c.name))}
                  aria-label={"Filter " + c.name}
                >
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={c.radius}
                    fill={color}
                    fillOpacity=".12"
                    stroke={color}
                    strokeOpacity=".58"
                    strokeWidth="1.5"
                  />
                  <text
                    x={c.x + (tight ? (index ? 37 : -37) : 0)}
                    y={c.y - c.radius + 6}
                    fontSize={font}
                  >
                    {title.length * font * 0.59 > titleWidth
                      ? c.name.slice(
                          0,
                          Math.max(4, Math.floor(titleWidth / font / 0.59) - 6),
                        ) +
                        "… · " +
                        c.total
                      : title}
                  </text>
                </g>
              );
            })}
            {nodes.map((p) => {
              const pos = points.get(p.id)!,
                colors = (branch ? [branch] : memberships.get(p.id)!).map(
                  circleColor,
                ),
                expanded = pos.width * scale >= 72 && pos.height * scale >= 20,
                width = expanded
                  ? Math.min(pos.width, 168 / scale)
                  : Math.min(pos.width, 72),
                height = Math.min(pos.height, Math.max(26, 38 / scale)),
                font = Math.min(height * 0.52, 13 / scale),
                offset = colors.length ? 3.5 : 0,
                available = width - 2 * offset - Math.min(10, 8 / scale);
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
                  {...keyAction(() => visit(p.id))}
                >
                  <rect
                    x={-width / 2}
                    y={-height / 2}
                    width={width}
                    height={height}
                    rx={6}
                    fill="var(--surface)"
                    stroke={focus === p.id ? "var(--ink)" : "var(--input)"}
                    strokeWidth={focus === p.id ? 3 : 1.5}
                  />
                  {colors.map((color, i) => (
                    <rect
                      key={i}
                      x={-width / 2 + 3}
                      y={-height / 2 + 4 + (i * (height - 8)) / colors.length}
                      width={4}
                      height={(height - 8) / colors.length}
                      rx={1}
                      fill={color}
                    />
                  ))}
                  <ContactLabel
                    key={JSON.stringify([p.name, expanded, font])}
                    name={p.name}
                    expanded={expanded}
                    font={font}
                    available={available}
                    offset={offset}
                  />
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
          <span>▌ Circle membership</span>
        </div>
        <p>
          {selected
            ? selected.name + " · " + near?.size + " direct connections"
            : branch
              ? "Showing " +
                branch +
                " within " +
                family.parent +
                ". Select " +
                family.parent +
                " to see everyone."
              : pair
                ? shared.length + " in both circles"
                : overview
                  ? overview.a +
                    " and " +
                    overview.b +
                    " share " +
                    shared.length +
                    (shared.length === 1 ? " person." : " people.") +
                    " Select a pair to compare."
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
    </div>
  );
}
