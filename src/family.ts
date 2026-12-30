import type { Row } from "./data";

const presets = [
  "Immediate family",
  "Extended family",
  "Mother’s side",
  "Father’s side",
  "In-laws",
  "Chosen family",
];

export const circles = (p: Row) =>
  Array.from(
    new Set(
      (p.circles || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );

function branchKey(name: string) {
  return name.toLowerCase().replace(/[\s'’‐‑–-]/g, "");
}
const presetKeys = new Set(presets.map(branchKey));

// Legacy memberships are plain names. Explicit metadata keeps renamed and
// custom branches attached to the same parent without rewriting the vault.
export function familyIndex(all: Row[], names: Set<string>) {
  const kinds = new Map(
    all.filter((p) => p.kind === "circle").map((p) => [p.name, p.familyKind]),
  );
  const parent =
    [...names].find((n) => kinds.get(n) === "parent") ??
    [...names].find((n) => branchKey(n) === "family") ??
    "Family";
  const isPreset = (n: string) => presetKeys.has(branchKey(n));
  function isBranch(n: string) {
    return n !== parent && (kinds.get(n) === "branch" || isPreset(n));
  }
  const children = [...names]
    .filter(isBranch)
    .sort((a, b) => a.localeCompare(b));
  const options = [
    ...children,
    ...presets.filter(
      (n) => !children.some((c) => branchKey(c) === branchKey(n)),
    ),
  ];
  function expand(list: string[]) {
    return !list.includes(parent) && list.some(isBranch)
      ? [...list, parent]
      : list;
  }
  const roots = (p: Row) => expand(circles(p)).filter((g) => !isBranch(g));
  return { parent, children, options, isPreset, isBranch, expand, roots };
}
export type FamilyIndex = ReturnType<typeof familyIndex>;
