import test from "node:test";
import assert from "node:assert/strict";
import { reminderDates, measure, shift, heat } from "../src/metrics.ts";
test("Reach deduplicates people and respects period boundaries", () => {
  const today = "2024-03-01";
  assert.equal(shift(today, -1), "2024-02-29");
  const result = measure(
    [
      { id: "1", met: shift(today, -27) },
      { id: "2", met: shift(today, -28) },
    ],
    [
      { kind: "Message", person: "1", date: today },
      { kind: "Call", person: "1", date: shift(today, -27) },
      { kind: "Meeting", person: "2", date: shift(today, -28) },
      { kind: "Note", person: "2", date: today },
      { kind: "Meeting", person: "2", date: shift(today, 1) },
      ...[-1, -2, 0].map((n) => ({
        kind: "Reminder",
        person: "2",
        date: shift(today, n),
        promise: "yes",
        completed: shift(today, -1),
      })),
    ],
    today,
    28,
  );
  assert.equal(result.interactions.length, 2);
  assert.equal(result.reached.size, 1);
  assert.equal(result.met.length, 1);
  assert.deepEqual(
    result.weeks.map((w) => w.contacts.size),
    [1, 0, 0, 1],
  );
});

test("Warmth fades by calendar days and defaults to cold without a conversation", () => {
  const today = "2026-03-16";
  assert.equal(heat(undefined, today), 0);
  assert.equal(heat("2023-03-01", "2024-02-29"), 1);
  assert.equal(heat("2023-03-01", "2024-03-01"), 0);
  assert.deepEqual(
    [0, 30, 31, 90, 91, 364, 365, 366].map((n) =>
      heat(shift(today, -n), today),
    ),
    [3, 3, 2, 2, 1, 1, 0, 0],
  );
});
test("Reminder shortcuts use local days and clamp month ends", () => {
  assert.deepEqual(reminderDates("2024-01-31"), {
    Today: "2024-01-31",
    "1w": "2024-02-07",
    "1m": "2024-02-29",
    "3m": "2024-04-30",
    "1y": "2025-01-31",
  });
  assert.equal(reminderDates("2024-02-29")["1y"], "2025-02-28");
  assert.equal(reminderDates("2026-12-31")["1m"], "2027-01-31");
  assert.equal(reminderDates("2026-03-07")["1w"], "2026-03-14");
});
