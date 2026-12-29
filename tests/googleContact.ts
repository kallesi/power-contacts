import test from "node:test";
import assert from "node:assert/strict";
import { buildUpdate } from "../src/googleContact.ts";

test("Google updates preserve secondary values and only send selected fields", () => {
  const original = {
    resourceName: "people/abc",
    metadata: { sources: [{ type: "CONTACT", etag: "latest" }] },
    phoneNumbers: [{ value: "old", type: "mobile" }, { value: "second" }],
    organizations: [{ title: "Developer", name: "Old" }],
  };
  const { patch, mask } = buildUpdate(
    {
      name: "New",
      phone: "new",
      email: "keep private",
      company: "Studio",
      role: "Private",
      ask: "personal note",
    },
    original,
    ["phone", "company", "ask"],
  );
  assert.equal(mask, "phoneNumbers,organizations");
  assert.deepEqual(patch.phoneNumbers, [
    { value: "new", type: "mobile" },
    { value: "second" },
  ]);
  assert.equal(patch.organizations![0].title, "Developer");
  assert.equal(patch.metadata?.sources?.[0].etag, "latest");
  assert(!JSON.stringify(patch).includes("private"));
  assert.throws(() =>
    buildUpdate({ name: "Foo" }, { resourceName: "people/abc" }, ["name"]),
  );
});

import { change, rows, type DB } from "../src/data.ts";
import {
  mergeGoogleFields,
  difference,
  changesFor,
} from "../src/googleContact.ts";
test("Google field differences survive refresh and clear on convergence", () => {
  const db: DB = {};
  const sync = (phone: string, name: string) =>
    change(db, "google-x", mergeGoogleFields(db["google-x"], { phone, name }));
  sync("123", "First");
  assert.equal(difference(rows(db)[0], "phone"), undefined);
  change(db, "google-x", { phone: "", localName: "Alias" });
  sync("123", "First");
  assert.deepEqual(difference(rows(db)[0], "phone"), {
    google: "123",
    conflict: false,
  });
  sync("456", "Second");
  assert.deepEqual(difference(rows(db)[0], "phone"), {
    google: "456",
    conflict: true,
  });
  assert.equal(rows(db)[0].localName, "Alias");
  sync("", "Alias");
  assert.equal(difference(rows(db)[0], "phone"), undefined);
  assert.equal(rows(db)[0].localName, "");
  sync("999", "Third");
  assert.equal(rows(db)[0].phone, "999");
  assert.equal(difference({ phone: "local only" }, "phone"), undefined);
  assert.equal(
    changesFor(rows(db)[0], {
      resourceName: "people/x",
      phoneNumbers: [{ value: "remote" }],
    }).find((d) => d.key === "phone")?.conflict,
    true,
  );
});
