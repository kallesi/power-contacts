import type { Row } from "./data";
export const localDay = (s: string) => new Date(s + "T12:00:00");
export function shift(s: string, n: number) {
  const d = localDay(s);
  d.setDate(d.getDate() + n);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const interaction = (e: Row) => !["Reminder", "Note"].includes(e.kind);
export function measure(
  people: Row[],
  events: Row[],
  today: string,
  days: number,
) {
  const start = shift(today, 1 - days);
  const within = (d: string) => d >= start && d <= today;
  const interactions = events.filter((e) => interaction(e) && within(e.date));
  const reached = new Set(interactions.map((e) => e.person));
  const met = people.filter((p) => within(p.met));
  const promises = events.filter(
    (e) =>
      e.kind === "Reminder" && e.promise && within(e.date) && e.date < today,
  );
  const kept = promises.filter((e) => e.completed && e.completed <= e.date);
  const weeks = Array.from({ length: days / 7 }, (_, i) => {
    const from = shift(start, i * 7),
      to = shift(from, 6);
    const contacts = new Set(
      interactions
        .filter((e) => e.date >= from && e.date <= to)
        .map((e) => e.person),
    );
    return { from, to, contacts };
  });
  const sources = new Map<string, Row[]>();
  for (const p of met)
    if (p.introducer) {
      const a = sources.get(p.introducer) || [];
      a.push(p);
      sources.set(p.introducer, a);
    }
  return { interactions, reached, met, promises, kept, weeks, sources };
}
