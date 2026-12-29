import { get, set, del, createStore } from "idb-keyval";
import { type DB, type Keys, type Packet, derive, seal, open } from "./data";
import * as google from "./google";
const store = createStore("power-contacts-v1", "db");
export const packet = () => get<Packet>("vault", store);
let keys: Keys;
// IndexedDB can clone a non-exportable CryptoKey. Keep it outside all snapshots.
export async function trustDevice(enabled: boolean) {
  if (!enabled) return del("device-key", store);
  await set("device-key", keys, store);
}
export async function reopen(p: Packet) {
  try {
    const saved = await get<Keys>("device-key", store);
    if (!saved) return;
    const db = await open(saved, p);
    keys = saved;
    await resumeGoogle();
    return db;
  } catch {
    // A stale or unsupported device key must leave passphrase unlock available.
    await trustDevice(false).catch(() => {});
  }
}
export async function unlock(pass: string, p?: Packet) {
  keys = await derive(pass, p?.salt);
  return p ? open(keys, p) : {};
}
export async function resumeGoogle() {
  await google.resume(keys);
}
export async function rememberGoogle() {
  await google.remember(keys);
}
export async function save(db: DB) {
  await set("vault", await seal(keys, db), store);
}
export async function sync(db: DB, pass: string, action: string) {
  const account =
    action === "auto" || action === "refresh" ? null : await google.connect();
  const files = await google.snapshots();
  if (pass) {
    if (!files.length && action === "restore")
      throw Error(
        "No vault found. Check the Google account or create a new vault.",
      );
    db = await unlock(pass, files[0]?.packet);
  }
  const report = await google.reconcile(db, keys, files, action !== "auto");
  await save(db);
  if (account) {
    localStorage.pcAccount = account.sub;
  }
  await google.remember(keys);
  localStorage.pcSynced = new Date().toISOString();
  if (report) localStorage.pcContactsChecked = report.at;
  return { db, report };
}
export async function forget() {
  await trustDevice(false);
  await google.disconnect();
  await del("vault", store);
  for (const k of [
    "pcAccount",
    "pcDevice",
    "pcSynced",
    "pcContactsChecked",
    "pcDirty",
    "pcFailure",
  ])
    localStorage.removeItem(k);
  location.reload();
}
