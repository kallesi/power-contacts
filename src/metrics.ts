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
  return { interactions, reached, met, weeks, sources };
}

export function heat(last: string | undefined, today: string) {
  if (!last) return 0;
  const age = (Date.parse(today) - Date.parse(last)) / 86400000;
  if (!Number.isFinite(age) || age < 0) return 0;
  if (age <= 30) return 3;
  if (age <= 90) return 2;
  const anniversary = localDay(last);
  anniversary.setFullYear(anniversary.getFullYear() + 1);
  return localDay(today) < anniversary ? 1 : 0;
}

export function reminderDates(today: string) {
  function months(n: number) {
    const d = localDay(today);
    const day = d.getDate();
    d.setMonth(d.getMonth() + n + 1, 0);
    const month = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
    ].join("-");
    return month + "-" + String(Math.min(day, d.getDate())).padStart(2, "0");
  }
  return {
    Today: today,
    "1w": shift(today, 7),
    "1m": months(1),
    "3m": months(3),
    "1y": months(12),
  };
}
