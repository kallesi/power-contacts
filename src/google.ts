import { reconcilePeople, resource as resourceOf } from "./reconciliation";
import { workerUrl, exchange, Reconnect } from "./renewal";
import {
  googleValues,
  keys as contactKeys,
  buildUpdate,
  type GooglePerson,
} from "./googleContact";
import { uniqueProfile } from "./shortcuts";
import {
  merge,
  open,
  seal,
  type Keys,
  type DB,
  type Row,
  type Packet,
} from "./data";
const drive = "https://www.googleapis.com/drive/v3/files";
const scope = "https://www.googleapis.com/auth/";
import {
  type Session,
  clearSession,
  readSession,
  storeSession,
} from "./session";
let session: Session | undefined;
export const online = () =>
  !!session &&
  session.client === configured() &&
  (session.worker || "") === workerUrl() &&
  (session.expires > Date.now() || !!session.ticket);
export function currentAccount() {
  if (!online() || !session) return;
  return {
    email: session.email,
    renews: !!session.ticket,
    expires: session.expires,
  };
}
let renewing: Promise<Session> | undefined;
async function active() {
  const current = session;
  if (!current || !online()) throw Error("Reconnect Google to sync.");
  if (current.expires > Date.now()) return current;
  if (!current.worker || !current.ticket)
    throw Error("Reconnect Google to sync.");
  if (!renewing)
    renewing = exchange(current.worker, current.client, {
      ticket: current.ticket,
    })
      .then((next) => {
        if (current !== session || next.sub !== current.sub || !online())
          throw Error("Google session changed.");
        return (session = next);
      })
      .catch(async (error) => {
        if (error instanceof Reconnect && current === session)
          await disconnect();
        throw error;
      })
      .finally(() => {
        renewing = undefined;
      });
  return renewing;
}
export async function resume(keys: Keys) {
  session = await readSession(keys, configured(), localStorage.pcAccount);
}
export async function remember(keys: Keys) {
  if (session && online()) await storeSession(keys, session);
}
export async function disconnect() {
  session = undefined;
  await clearSession();
}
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
export async function connect() {
  if (online()) return active();
  const oauth = (window as any).google?.accounts?.oauth2;
  if (!oauth) {
    loadGoogle();
    throw Error(
      "Google sign-in is loading. Check your connection and try again.",
    );
  }
  const worker = workerUrl(),
    client = configured();
  const scopes =
    "openid email " + scope + "drive.appdata " + scope + "contacts";
  if (worker) {
    const code = await new Promise<string>((resolve, reject) => {
      oauth
        .initCodeClient({
          client_id: client,
          scope: scopes,
          ux_mode: "popup",
          include_granted_scopes: false,
          ...(localStorage.pcAccount
            ? { login_hint: localStorage.pcAccount }
            : {}),
          callback: (r: { code?: string }) =>
            r.code
              ? resolve(r.code)
              : reject(Error("Google authorization was declined.")),
          error_callback: () =>
            reject(
              Error("Sign-in closed or blocked. Allow pop-ups and retry."),
            ),
        })
        .requestCode();
    });
    return (session = await exchange(worker, client, { code }));
  }
  const auth = await new Promise<any>((resolve, reject) => {
    oauth
      .initTokenClient({
        client_id: configured(),
        scope: scopes,
        prompt: localStorage.pcAccount ? "" : "select_account",
        ...(localStorage.pcAccount
          ? { login_hint: localStorage.pcAccount }
          : {}),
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
  const granted = new Set((auth.scope || "").split(" "));
  if (!granted.has(scope + "contacts") || !granted.has(scope + "drive.appdata"))
    throw Error("Allow both Contacts and Drive app storage to connect Google.");
  session = {
    token: auth.access_token,
    expires: Date.now() + 1000 * (auth.expires_in - 60),
    sub,
    email,
    client: configured(),
  };
  return session;
}
class MissingContact extends Error {}
async function request(
  url: string,
  init: RequestInit = {},
  retry = true,
): Promise<any> {
  const current = await active();
  const r = await fetch(url, {
    ...init,
    headers: { Authorization: "Bearer " + current.token, ...init.headers },
  });
  if (!r.ok) {
    if (r.status === 401 && current === session) {
      if (current.ticket && retry) {
        current.expires = 0;
        return request(url, init, false);
      }
      await disconnect();
      throw Error("Choose Sign in with Google to reconnect Google.");
    }
    if (r.status === 404 && url.startsWith(peopleApi))
      throw new MissingContact(
        "Contact no longer available. Sync again to review.",
      );
    if (r.status === 409 || r.status === 412)
      throw Error(
        "Google changed since this review. Reopen Save to Google to compare again.",
      );
    throw Error(
      "Google API " + r.status + ". Check permissions and reconnect.",
    );
  }
  if (init.method === "DELETE") return;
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
  refreshPeople = false,
) {
  const name = "pc-v1-" + (localStorage.pcDevice ||= crypto.randomUUID());
  const own = files.find((f) => f.name === name);
  let prior: DB | undefined;
  for (const f of files) {
    const remote = await open(keys, f.packet);
    if (f === own) prior = structuredClone(remote);
    merge(db, remote);
  }
  const report = refreshPeople ? await importPeople(db) : undefined;
  if (prior && JSON.stringify(prior) === JSON.stringify(db)) return report;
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
  return report;
}
export async function importPeople(db: DB) {
  const incoming = new Map<string, Row>();
  let expected: number | undefined;
  let page = "";
  const pages = new Set<string>();
  do {
    const params = new URLSearchParams({
      personFields:
        "names,emailAddresses,phoneNumbers,organizations,addresses,urls",
      pageSize: "1000",
      sources: "READ_SOURCE_TYPE_CONTACT",
    });
    if (page) params.set("pageToken", page);
    const r = await request(
      "https://people.googleapis.com/v1/people/me/connections?" + params,
    );
    if (
      !r ||
      typeof r !== "object" ||
      Array.isArray(r) ||
      (r.connections !== undefined && !Array.isArray(r.connections))
    )
      throw Error("Google returned an incomplete contact list.");
    expected ??= r.totalItems;
    for (const p of r.connections || []) {
      if (!p.resourceName)
        throw Error("Google returned an incomplete contact.");
      const org = p.organizations?.[0],
        email = p.emailAddresses?.[0]?.value || "",
        phone = p.phoneNumbers?.[0]?.value || "";
      const name = p.names?.[0]?.displayName || email || phone || org?.name;

      const fresh: Row = {
        name,
        email,
        phone,
        company: org?.name || "",
        role: org?.title || "",
        city: p.addresses?.[0]?.city || "",
      };
      incoming.set(p.resourceName, {
        ...fresh,
        canonicalPhone: p.phoneNumbers?.[0]?.canonicalForm || "",
        googleProfile: uniqueProfile(
          (p.urls || []).map((u: { value?: string }) => u.value || ""),
        ),
      });
    }
    page = r.nextPageToken;
    if (page && pages.has(page))
      throw Error("Google repeated a contact page. Try again.");
    pages.add(page);
  } while (page);
  if (expected !== undefined && expected !== incoming.size)
    throw Error("Google contact count changed during sync. Try again.");
  return reconcilePeople(db, incoming);
}

const peopleApi = "https://people.googleapis.com/v1/";
const contactFields =
  "metadata,names,phoneNumbers,emailAddresses,organizations,addresses";
export async function reviewGoogle(p: Row) {
  const account = await connect();
  const resource = resourceOf(p);
  if (resource && !/^people\/[\w-]+$/.test(resource))
    throw Error("Invalid Google contact identifier.");
  if (p.missing && resource) {
    try {
      await request(
        peopleApi +
          resource +
          "?personFields=metadata&sources=READ_SOURCE_TYPE_CONTACT",
      );
    } catch (error) {
      if (error instanceof MissingContact)
        return { before: {} as GooglePerson, email: account.email };
      throw error;
    }
    throw Error(
      "This contact is still available on Google. Sync again before recreating it.",
    );
  }
  const before: GooglePerson = resource
    ? await request(
        peopleApi +
          resource +
          "?personFields=" +
          contactFields +
          "&sources=READ_SOURCE_TYPE_CONTACT",
      )
    : {};
  if (resource && before.resourceName !== resource)
    throw Error("Contact changed on Google. Reimport to check the link.");
  return { before, email: account.email };
}
export async function writeGoogle(
  p: Row,
  before: GooglePerson,
  selected: string[],
) {
  if (!online()) throw Error("Open Save to Google again to reconnect.");
  const { patch, mask, fields } = buildUpdate(p, before, selected);
  const url = before.resourceName
    ? before.resourceName +
      ":updateContact?updatePersonFields=" +
      mask +
      "&personFields=" +
      contactFields
    : "people:createContact?personFields=" + contactFields;
  const updated: GooglePerson = await request(peopleApi + url, {
    method: before.resourceName ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!updated.resourceName)
    throw Error(
      "Check Google Contacts before trying again. Google did not return the saved record.",
    );
  const local: Row = {
    googleResource: updated.resourceName,
    missing: "",
    archived: "",
  };
  const values = googleValues(updated);
  for (const field of contactKeys) {
    if (fields.includes(field)) {
      const saved = values[field] || p[field];
      local["google_" + field] = saved;
      local[field] = saved;
      local["conflict_" + field] = "";
      if (field === "name") local.localName = "";
    } else if (!before.resourceName) {
      local["google_" + field] = values[field] || "";
    }
  }
  return local;
}

export async function deleteGoogleContact(p: Row) {
  const ref = resourceOf(p);
  if (
    !/^people\/[\w-]+$/.test(ref) ||
    p.missing ||
    !session ||
    session.sub !== localStorage.pcAccount ||
    !online()
  )
    throw Error("Check the linked account and sync again.");
  const url = peopleApi + ref;
  const before: GooglePerson = await request(
    url + "?personFields=metadata,names&sources=READ_SOURCE_TYPE_CONTACT",
  );
  if (
    before.resourceName !== ref ||
    !before.metadata?.sources?.some((s) => s.type === "CONTACT") ||
    (p.google_name &&
      before.names?.[0]?.displayName &&
      before.names[0].displayName !== p.google_name)
  )
    throw Error("This Google contact changed. Sync and review it first.");
  await request(url + ":deleteContact", { method: "DELETE" });
}
