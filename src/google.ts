import {
  change,
  merge,
  open,
  seal,
  type Keys,
  type DB,
  type Packet,
} from "./data";
const drive = "https://www.googleapis.com/drive/v3/files";
const scope = "https://www.googleapis.com/auth/";
let token = "",
  expires = 0;
export const online = () => !!token && Date.now() < expires;
export const configured = () =>
  localStorage.pcClient || import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
export function loadGoogle() {
  if (document.querySelector("#google")) return;
  const script = document.createElement("script");
  script.id = "google";
  script.src = "https://accounts.google.com/gsi/client";
  script.onerror = () => script.remove();
  document.head.append(script);
}
export async function connect(contacts = false) {
  const oauth = (window as any).google?.accounts?.oauth2;
  if (!oauth) {
    loadGoogle();
    throw Error(
      "Google sign-in is loading. Check your connection and try again.",
    );
  }
  const auth = await new Promise<any>((resolve, reject) => {
    oauth
      .initTokenClient({
        client_id: configured(),
        scope:
          "openid email " +
          scope +
          "drive.appdata" +
          (contacts ? " " + scope + "contacts.readonly" : ""),
        include_granted_scopes: false,
        callback: (r: any) => (r.error ? reject(Error(r.error)) : resolve(r)),
        error_callback: () =>
          reject(Error("Sign-in closed or blocked. Allow pop-ups and retry.")),
      })
      .requestAccessToken();
  });
  const response = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    { headers: { Authorization: "Bearer " + auth.access_token } },
  );
  if (!response.ok) throw Error("Could not verify Google account.");
  const { sub, email } = await response.json();
  if (
    !sub ||
    !email ||
    (localStorage.pcAccount && sub !== localStorage.pcAccount)
  )
    throw Error("Choose the Google account linked to this vault.");
  token = auth.access_token;
  expires = Date.now() + 1000 * (auth.expires_in - 60);
  return { sub, email };
}
async function request(url: string, init: RequestInit = {}) {
  if (!online()) throw Error("Reconnect Google to sync.");
  const r = await fetch(url, {
    ...init,
    headers: { Authorization: "Bearer " + token, ...init.headers },
  });
  if (!r.ok) {
    if (r.status === 401) expires = 0;
    throw Error(
      "Google API " + r.status + ". Check permissions and reconnect.",
    );
  }
  return r.json();
}
export async function snapshots() {
  const files: { name: string; id: string }[] = [];
  let page = "";
  do {
    const params = new URLSearchParams({
      spaces: "appDataFolder",
      q: "trashed = false and name contains 'pc-v1-'",
      fields: "nextPageToken,files(id,name)",
      pageSize: "100",
    });
    if (page) params.set("pageToken", page);
    const r = await request(drive + "?" + params);
    files.push(...r.files);
    page = r.nextPageToken;
  } while (page);
  return Promise.all(
    files.map(async (f) => ({
      ...f,
      packet: (await request(drive + "/" + f.id + "?alt=media")) as Packet,
    })),
  );
}
export async function reconcile(
  db: DB,
  keys: Keys,
  files: Awaited<ReturnType<typeof snapshots>>,
) {
  const name = "pc-v1-" + (localStorage.pcDevice ||= crypto.randomUUID());
  const own = files.find((f) => f.name === name);
  let prior: DB | undefined;
  for (const f of files) {
    const remote = await open(keys, f.packet);
    if (f === own) prior = structuredClone(remote);
    merge(db, remote);
  }
  if (prior && JSON.stringify(prior) === JSON.stringify(db)) return;
  const url = "https://www.googleapis.com/upload/drive/v3/files";
  const data = JSON.stringify(await seal(keys, db));
  if (own)
    await request(url + "/" + own.id + "?uploadType=media", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: data,
    });
  else {
    const boundary = crypto.randomUUID();
    const body =
      [JSON.stringify({ name, parents: ["appDataFolder"] }), data]
        .map(
          (x) =>
            "--" +
            boundary +
            "\r\nContent-Type: application/json\r\n\r\n" +
            x +
            "\r\n",
        )
        .join("") +
      "--" +
      boundary +
      "--";
    await request(url + "?uploadType=multipart", {
      method: "POST",
      headers: { "Content-Type": "multipart/related; boundary=" + boundary },
      body,
    });
  }
}
export async function importPeople(db: DB) {
  let page = "",
    count = 0;
  do {
    const params = new URLSearchParams({
      personFields: "names,emailAddresses,phoneNumbers,organizations,addresses",
      pageSize: "1000",
    });
    if (page) params.set("pageToken", page);
    const r = await request(
      "https://people.googleapis.com/v1/people/me/connections?" + params,
    );
    for (const p of r.connections || []) {
      const org = p.organizations?.[0],
        email = p.emailAddresses?.[0]?.value || "",
        phone = p.phoneNumbers?.[0]?.value || "";
      const name = p.names?.[0]?.displayName || email || phone || org?.name;
      if (!name) continue;
      const id = "google-" + p.resourceName;
      change(db, id, {
        kind: "person",
        name,
        email,
        phone,
        company: org?.name || "",
        role: org?.title || "",
        city: p.addresses?.[0]?.city || "",
      });
      count++;
    }
    page = r.nextPageToken;
  } while (page);
  return count;
}
