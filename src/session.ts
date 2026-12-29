import { createStore, del, get, set } from "idb-keyval";
import type { Keys } from "./data";
const storage = createStore("power-contacts-session", "session");
const utf8 = new TextEncoder();
export type Session = {
  worker?: string;
  ticket?: string;
  token: string;
  expires: number;
  sub: string;
  email: string;
  client: string;
};
export async function clearSession() {
  await del("google", storage);
}

// This device-only record never enters the vault snapshots or backup files.
// Bind to both the OAuth client and account, and separate it from vault ciphertext.
function params(iv: Uint8Array<ArrayBuffer>, client: string, sub: string) {
  return {
    name: "AES-GCM",
    iv,
    additionalData: utf8.encode(
      JSON.stringify(["google-session-v1", client, sub]),
    ),
  };
}
export async function storeSession(keys: Keys, current: Session) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    params(iv, current.client, current.sub),
    keys.key,
    utf8.encode(JSON.stringify(current)),
  );
  await set("google", { iv, data }, storage);
}
export async function readSession(
  keys: Keys,
  client: string,
  sub: string,
): Promise<Session | undefined> {
  if (!client || !sub) return;
  try {
    const saved = await get("google", storage);
    if (!saved) return;
    const data = await crypto.subtle.decrypt(
      params(saved.iv, client, sub),
      keys.key,
      saved.data,
    );
    const current = JSON.parse(new TextDecoder().decode(data));
    if (
      current.client === client &&
      current.sub === sub &&
      (current.expires > Date.now() || current.ticket) &&
      current.token
    )
      return current;
  } catch {
    // A missing, old or unreadable token must never prevent offline unlock.
  }
}
