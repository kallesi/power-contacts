import test from "node:test";
import assert from "node:assert/strict";
import {
  merge,
  change,
  rows,
  open,
  seal,
  derive,
  type DB,
} from "../src/data.ts";
test("Concurrent edits, independent notes and tombstones converge", () => {
  const a: DB = {};
  change(a, "person", { kind: "person", name: "A" });
  const b = structuredClone(a);
  change(a, "person", { name: "B", city: "Oslo" });
  change(b, "person", { name: "C", company: "Studio" });
  change(a, "1", { text: "first" });
  change(b, "2", { text: "second" });
  const m = merge(structuredClone(a), b);
  assert.deepEqual(m, merge(structuredClone(b), a));
  assert.equal(rows(m).length, 3);
  assert.equal(m.person.city[1], "Oslo");
  assert.equal(m.person.company[1], "Studio");
  change(m, "person", { deleted: "yes" });
  assert.equal(rows(merge(m, a)).length, 2);
});
test("Encrypted packet requires correct key and integrity", async () => {
  const keys = await derive("test passphrase");
  const db: DB = {};
  change(db, "p", { name: "Amelia" });
  const p = await seal(keys, db);
  assert(!JSON.stringify(p).includes("Amelia"));
  assert.deepEqual(await open(keys, p), db);
  await assert.rejects(open(await derive("wrong password", p.salt), p));
  await assert.rejects(
    open(keys, {
      ...p,
      data: (p.data[0] === "a" ? "b" : "a") + p.data.slice(1),
    }),
  );
});
