export type Row = Record<string, string>;
export type DB = Record<string, Record<string, [string, string]>>;
export function change(db: DB, id: string, fields: Row) {
  const row = (db[id] ??= {});
  for (const [field, value] of Object.entries(fields)) {
    const prev = row[field];
    if (prev?.[1] === value) continue;
    const t = Math.max(Date.now(), Number(prev?.[0].split(".")[0] || 0) + 1);
    row[field] = [t + "." + crypto.randomUUID(), value];
  }
}
export function merge(a: DB, b: DB) {
  for (const [id, fields] of Object.entries(b)) {
    const row = (a[id] ??= {});
    for (const [field, v] of Object.entries(fields))
      if (!row[field] || v[0] > row[field][0]) row[field] = v;
  }
  return a;
}
export function rows(db: DB): Row[] {
  return Object.entries(db)
    .map(
      ([id, f]) =>
        ({
          id,
          ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v[1]])),
        }) as Row,
    )
    .filter((r) => !r.deleted);
}
const encoder = new TextEncoder();
function bytes(n: number) {
  return crypto.getRandomValues(new Uint8Array(n));
}
function b64(arr: Uint8Array) {
  let out = "";
  for (let i = 0; i < arr.length; i += 24576)
    out += btoa(String.fromCharCode(...arr.subarray(i, i + 24576)));
  return out;
}
function read(s: string) {
  return Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
}
export async function derive(password: string, salt = b64(bytes(16))) {
  const base = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: read(salt), hash: "SHA-256", iterations: 600000 },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}
export type Keys = Awaited<ReturnType<typeof derive>>;
export async function seal(keys: Keys, db: DB) {
  const iv = bytes(12);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    keys.key,
    encoder.encode(JSON.stringify(db)),
  );
  return { salt: keys.salt, iv: b64(iv), data: b64(new Uint8Array(data)) };
}
export type Packet = Awaited<ReturnType<typeof seal>>;
export async function open(keys: Keys, p: Packet): Promise<DB> {
  if (p.salt !== keys.salt)
    throw Error(
      "Different vault. Use the same Google account and vault on all devices.",
    );
  try {
    return JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: read(p.iv) },
          keys.key,
          read(p.data),
        ),
      ),
    );
  } catch {
    throw Error("Wrong passphrase or damaged vault. No data replaced.");
  }
}
