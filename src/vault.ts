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
export async function save(db: DB) {
  await set("vault", await seal(keys, db), store);
}
export async function sync(db: DB, pass: string, action: string) {
  const account =
    action === "auto" ? null : await google.connect(action === "import");
  const files = await google.snapshots();
  if (pass) {
    if (!files.length && action === "restore")
      throw Error(
        "No vault found. Check the Google account or create a new vault.",
      );
    db = await unlock(pass, files[0]?.packet);
  }
  if (action === "import") await google.importPeople(db);
  await google.reconcile(db, keys, files);
  await save(db);
  if (account) localStorage.pcAccount = account.sub;
  localStorage.pcSynced = new Date().toISOString();
  return db;
}
export async function forget() {
  await del("vault", store);
  for (const k of ["pcAccount", "pcDevice", "pcSynced", "pcDirty", "pcFailure"])
    localStorage.removeItem(k);
  location.reload();
}
