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
