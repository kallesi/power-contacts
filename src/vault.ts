import { get, set, del, createStore } from "idb-keyval";
import { type DB, type Keys, type Packet, derive, seal, open } from "./data";
import * as google from "./google";
const store = createStore("power-contacts-v1", "db");
export const packet = () => get<Packet>("vault", store);
let keys: Keys;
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
  const account = action === "auto" ? null : await google.connect();
  const files = await google.snapshots();
  if (pass) {
    if (!files.length && action === "restore")
      throw Error(
        "No vault found. Check the Google account or create a new vault.",
      );
    db = await unlock(pass, files[0]?.packet);
  }
  await google.reconcile(db, keys, files, action !== "auto");
  await save(db);
  if (account) {
    localStorage.pcAccount = account.sub;
    await google.remember(keys);
  }
  localStorage.pcSynced = new Date().toISOString();
  return db;
}
export async function forget() {
  await google.disconnect();
  await del("vault", store);
  for (const k of ["pcAccount", "pcDevice", "pcSynced", "pcDirty", "pcFailure"])
    localStorage.removeItem(k);
  location.reload();
}
