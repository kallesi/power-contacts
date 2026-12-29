import { date } from "./sample";
import { localDay, heat } from "./metrics";
export const levels = ["Cold", "Cool", "Warm", "Hot"];
export { heat } from "./metrics";
export function Warmth({
  last,
  compact = false,
}: {
  last?: string;
  compact?: boolean;
}) {
  const n = heat(last, date());
  const stamp = last
    ? localDay(last).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Never contacted";
  return (
    <span className={"warmth heat" + n} title={levels[n] + " · " + stamp}>
      <span aria-hidden="true">
        {levels.map((s, i) => (
          <i key={s} className={i <= n ? "lit" : ""} />
        ))}
      </span>
      {levels[n]}
      {!compact && <small>{stamp}</small>}
    </span>
  );
}
