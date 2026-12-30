import type { Row } from "./data";
import type { CSSProperties } from "react";

// Keep a contact's colour consistent across searches, edits and devices.
const colours = [
  "#2476c6",
  "#b95b37",
  "#008774",
  "#cd7b0d",
  "#526c86",
  "#60823d",
  "#0085a4",
];
export function Avatar({ r }: { r: Row }) {
  let hash = 0;
  for (const ch of r.id) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden="true"
      className="avatar"
      style={{ "--portrait": colours[hash % colours.length] } as CSSProperties}
    >
      {r.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
