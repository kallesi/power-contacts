import type { Row } from "./data";
import { interaction, shift, localDay } from "./metrics.ts";

export type Graph = Map<string, Map<string, string>>;
export function connections(people: Row[], links: Row[]): Graph {
  const graph: Graph = new Map(people.map((p) => [p.id, new Map()]));
  function join(a: string, b: string, label: string) {
    if (a === b || !graph.has(a) || !graph.has(b)) return;
    graph.get(a)!.set(b, label);
    graph.get(b)!.set(a, label);
  }
  for (const p of people) join(p.id, p.introducer, "Introducer");
  for (const e of links) {
    if (e.kind === "intro" && e.introduced)
      join(e.a, e.b, "You introduced them");
    if (e.kind === "link") join(e.a, e.b, e.label);
  }
  return graph;
}
export function path(graph: Graph, a: string, b: string) {
  const queue = [a],
    previous = new Map([[a, ""]]);
  for (const source of queue) {
    if (source === b) break;
    for (const target of graph.get(source)?.keys() || []) {
      if (previous.has(target)) continue;
      previous.set(target, source);
      queue.push(target);
    }
  }
  const route: string[] = [];
  if (previous.has(b))
    for (let id = b; id; id = previous.get(id)!) route.unshift(id);
  return route;
}
export function matches(
  people: Row[],
  graph: Graph,
  links: Row[],
  person = "",
) {
  const excluded = new Set(
    links
      .filter((l) => l.kind === "intro")
      .map((l) => JSON.stringify([l.a, l.b].sort())),
  );
  const results: { a: string; b: string; reason: string }[] = [];
  const providers = new Map<string, string[]>();
  for (const p of people)
    for (const skill of p.providesChoices?.split("|") || []) {
      const ids = providers.get(skill) || [];
      ids.push(p.id);
      providers.set(skill, ids);
    }
  for (const p of people) {
    const needs = p.seeksChoices?.split("|") || [];
    for (const topic of needs) {
      const options = providers.get(topic) || [];
      for (const id of person && person !== p.id
        ? options.includes(person)
          ? [person]
          : []
        : options) {
        if (id === p.id || graph.get(p.id)?.has(id)) continue;
        const key = JSON.stringify([id, p.id].sort());
        if (excluded.has(key)) continue;
        excluded.add(key);
        results.push({ a: p.id, b: id, reason: topic });
        if (results.length === 30) return results;
      }
    }
  }
  return results;
}
export function plan(people: Row[], events: Row[], today: string) {
  const week = shift(today, -((localDay(today).getDay() + 6) % 7));
  const reached = new Set<string>();
  const last = new Map<string, Row>(),
    due = new Map<string, Row>();
  for (const e of events) {
    if (
      e.kind === "Reminder" &&
      !e.done &&
      (!due.has(e.person) || due.get(e.person)!.date > e.date)
    )
      due.set(e.person, e);
    if (!interaction(e) || e.date > today) continue;
    if (e.date >= week) reached.add(e.person);
    if (!last.has(e.person) || last.get(e.person)!.date < e.date)
      last.set(e.person, e);
  }
  const queue = people
    .flatMap((p) => {
      const previous = last.get(p.id),
        task = due.get(p.id);
      const base = previous?.date || p.met;
      const checkIn = base ? shift(base, Number(p.cadence || 90)) : "";
      const action = task && task.date <= shift(today, 6) ? task : undefined;
      const when = action?.date || checkIn;
      if (!when || (!action && (checkIn > today || p.snooze > today)))
        return [];
      return [{ p, previous, action, when }];
    })
    .sort(
      (a, b) =>
        Number(!!b.action) - Number(!!a.action) || a.when.localeCompare(b.when),
    );
  return { queue, reached, week };
}
