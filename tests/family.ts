import { test } from "node:test";
import assert from "node:assert/strict";
import { familyIndex } from "../src/family.ts";

test("legacy family labels roll up once and preserve unrelated memberships", () => {
  for (const name of ["Inlaws", "In-laws", "In laws", "In‑laws"]) {
    const index = familyIndex([], new Set([name, "Mother's side", "Work"]));
    assert.deepEqual(index.roots({ circles: name }), ["Family"]);
    assert.deepEqual(
      index.roots({ circles: name + ", Family, Mother's side, Work" }),
      ["Family", "Work"],
    );
    assert.equal(index.options.length, 6);
  }
});

test("custom branches follow a renamed parent", () => {
  const index = familyIndex(
    [
      { kind: "circle", name: "Kin", familyKind: "parent" },
      { kind: "circle", name: "Cousins", familyKind: "branch" },
    ],
    new Set(["Kin", "Cousins", "In-laws"]),
  );
  assert.deepEqual(index.roots({ circles: "Cousins, In-laws" }), ["Kin"]);
  assert.deepEqual(index.children, ["Cousins", "In-laws"]);
});
