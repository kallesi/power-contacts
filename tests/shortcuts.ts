import test from "node:test";
import assert from "node:assert/strict";
import { linkedIn, whatsapp, profileUrl } from "../src/shortcuts.ts";

test("WhatsApp needs an unambiguous international phone number", () => {
  assert.equal(whatsapp("+358 (0)40 123 4567"), "https://wa.me/358401234567");
  assert.equal(whatsapp("00 44 20 1234 5678"), "https://wa.me/442012345678");
  for (const phone of [
    "",
    "0401234567",
    "+1 415 555 0111 ext. 4",
    "+1#1234",
    "+1234567890123456",
  ])
    assert.equal(whatsapp(phone), "");
});
test("LinkedIn only uses genuine profile links and ignores ambiguous notes", () => {
  const first = "https://www.linkedin.com/in/test-user";
  assert.equal(profileUrl("fi.linkedin.com/in/test-user/?trk=test"), first);
  for (const x of [
    "https://linkedin.com.evil/in/a",
    "https://notlinkedin.com/in/a",
    "https://linkedin.com/in/..",
    "https://linkedin.com/in/%2e%2e",
    "javascript:alert(1)",
  ])
    assert.equal(profileUrl(x), "");
  const notes = [{ kind: "Note", text: "Profile: (" + first + ")." }];
  assert.equal(linkedIn({}, notes), first);
  notes.push({ kind: "Note", text: "linkedin.com/in/other" });
  assert.equal(linkedIn({}, notes), "");
  assert.equal(linkedIn({ LinkedIn: first }, notes), first);
});
