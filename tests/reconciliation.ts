import test from "node:test";
import assert from "node:assert/strict";
import { change, rows, type DB, type Row } from "../src/data.ts";
import {
  candidateIndex,
  display,
  differences,
  linkCandidate,
  reconcilePeople,
  resolveFields,
  lastReport,
} from "../src/reconciliation.ts";

test("Google additions, independent changes and bulk conflict choices converge", () => {
  const db: DB = {};
  const sync = (a: Row, b: Row) =>
    reconcilePeople(
      db,
      new Map([
        ["people/a", a],
        ["people/b", b],
      ]),
    );
  const a = { name: "Anna", email: "a@example.org", phone: "123" },
    b = { name: "Bob" };
  assert.equal(sync(a, b).added.length, 2);
  const id = "google-people/a";
  change(db, id, { phone: "456", localName: "Annie", personality: "Private" });
  change(db, "note", { kind: "Note", person: id, text: "Stay private" });
  const report = sync(
    { ...a, name: "Ana", phone: "789", email: "" },
    { ...b, city: "Paris" },
  );
  assert.equal(report.updated.length, 2);
  assert.equal(rows(db)[0].email, "");
  assert.equal(rows(db)[1].city, "Paris");
  const edits = differences(rows(db));
  assert.equal(edits.length, 2);
  assert.equal(display(edits[0].person), "Annie");
  resolveFields(db, edits, false);
  sync({ ...a, name: "Ana", phone: "789", email: "" }, { ...b, city: "Paris" });
  assert.ok(differences(rows(db)).every((c) => !c.person["conflict_" + c.key]));
  resolveFields(db, differences(rows(db)), true);
  assert.deepEqual(differences(rows(db)), []);
  assert.equal(display(rows(db)[0]), "Ana");
  assert.equal(rows(db)[0].personality, "Private");
  assert.equal(rows(db).find((r) => r.id === "note")?.text, "Stay private");
  assert.deepEqual(lastReport(db), report);
});
test("Duplicate candidates can be linked without losing local IDs or imported separately", () => {
  const db: DB = {};
  change(db, "local", {
    kind: "person",
    name: "Alex",
    email: "A@example.org",
    city: "London",
    ask: "family",
  });
  const incoming = new Map([
    [
      "people/new",
      { name: "Alexandra", email: "a@example.org", phone: "+12025550123" },
    ],
  ]);
  assert.equal(reconcilePeople(db, incoming).duplicates.length, 1);
  const remote = rows(db).find((p) => p.kind === "candidate")!;
  const match = candidateIndex(rows(db))(remote);
  assert.equal(match[0].id, "local");
  const separate = structuredClone(db);
  change(separate, remote.id, { kind: "person" });
  reconcilePeople(separate, incoming);
  assert.equal(rows(separate).filter((p) => p.kind === "person").length, 2);
  linkCandidate(db, remote, match[0]);
  reconcilePeople(db, incoming);
  const people = rows(db).filter((p) => p.kind === "person");
  assert.equal(people.length, 1);
  assert.equal(people[0].name, "Alexandra");
  assert.equal(display(people[0]), "Alex");
  assert.equal(people[0].ask, "family");
  assert.equal(people[0].phone, "+12025550123");
  assert.equal(people[0].city, "London");
});
test("Missing records stay local, are counted once, and can return", () => {
  const db: DB = {};
  const incoming = new Map([["people/g", { name: "G" }]]);
  reconcilePeople(db, incoming);
  assert.equal(reconcilePeople(db, new Map()).removed.length, 1);
  assert.equal(reconcilePeople(db, new Map()).removed.length, 0);
  assert.ok(rows(db)[0].missing);
  reconcilePeople(db, incoming);
  assert.equal(rows(db)[0].missing, "");
});
test("An old Google resource returning after recreation cannot take over the new link", () => {
  const db: DB = {};
  const contacts = new Map([["people/old", { name: "Original" }]]);
  reconcilePeople(db, contacts);
  change(db, "google-people/old", {
    googleResource: "people/new",
    ask: "Private",
  });
  contacts.set("people/new", { name: "Recreated" });
  reconcilePeople(db, contacts);
  reconcilePeople(db, contacts);
  const people = rows(db).filter((p) => p.kind === "person");
  assert.equal(people.length, 2);
  assert.equal(people.find((p) => p.ask)?.name, "Recreated");
  assert.equal(people.find((p) => !p.ask)?.name, "Original");
});
