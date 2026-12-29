import test from "node:test";
import assert from "node:assert/strict";
import { connections, matches, path, plan } from "../src/connections.ts";
const people = [
  { id: "a", name: "A", seeksChoices: "Design", introducer: "b" },
  { id: "b", name: "B", providesChoices: "Design" },
  { id: "c", name: "C", providesChoices: "Design" },
];
test("Paths respect recorded links and only completed introductions", () => {
  const links = [{ kind: "intro", a: "b", b: "c" }];
  assert.deepEqual(path(connections(people, links), "a", "c"), []);
  const graph = connections(people, [
    { ...links[0], introduced: "2026-03-01" },
  ]);
  assert.deepEqual(path(graph, "c", "a"), ["c", "b", "a"]);
  assert.deepEqual(path(connections(people.slice(1), links), "a", "c"), []);
});
test("Suggest one explicit match, skipping connected or tracked pairs", () => {
  const graph = connections(people, []);
  assert.deepEqual(matches(people, graph, []), [
    { a: "a", b: "c", reason: "Design" },
  ]);
  assert.deepEqual(
    matches(people, graph, [{ kind: "intro", a: "c", b: "a" }]),
    [],
  );
});
test("Week starts Monday. Conversations are unique and legacy reminders are ignored.", () => {
  const { queue, week, reached } = plan(
    [
      { id: "a", snooze: "2026-04-04" },
      { id: "b" },
      { id: "c", met: "2024-01-01" },
    ],
    [
      { kind: "Call", person: "b", date: "2026-03-03" },
      { kind: "Meeting", person: "b", date: "2026-03-02" },
      { kind: "Message", person: "c", date: "2026-03-07" },
      { kind: "Reminder", person: "a", date: "2026-03-02" },
      { kind: "Call", person: "a", date: "2026-03-01" },
    ],
    "2026-03-03",
  );
  assert.equal(week, "2026-03-02");
  assert.deepEqual([...reached], ["b"]);
  assert.deepEqual(
    queue.map((x) => x.p.id),
    ["c"],
  );
});
