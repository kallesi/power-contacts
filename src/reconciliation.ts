import { change, rows, type DB, type Row } from "./data.ts";
import { difference, keys, mergeGoogleFields } from "./googleContact.ts";
import { whatsapp } from "./shortcuts.ts";

export type ContactKey = (typeof keys)[number];
export type Update = { id: string; fields: string[] };
export type Report = {
  at: string;
  added: string[];
  updated: Update[];
  removed: string[];
  duplicates: string[];
};
export function resource(p: Row) {
  return p.googleResource || (p.id.startsWith("google-") ? p.id.slice(7) : "");
}
export function display(p: Row) {
  return p.localName || p.name;
}
export function localValue(p: Row, k: ContactKey) {
  return k === "name" ? display(p) : p[k] || "";
}
export function lastReport(db: DB): Report | undefined {
  const value = db["contacts-report"]?.report?.[1];
  if (value) return JSON.parse(value);
}

// Candidate matches never automatically merge two people.
function identity(p: Row) {
  const email = p.email?.trim().toLowerCase();
  const digits = p.phone?.replace(/[ ().-]/g, "");
  const phone =
    whatsapp(p.phone) ||
    whatsapp(p.canonicalPhone) ||
    (digits && /^\d{7,15}$/.test(digits) ? "national:" + digits : "");
  const name = display(p)?.trim().toLowerCase().replace(/\s+/g, " ");
  return [
    email && "e:" + email,
    phone && "p:" + phone,
    name && "n:" + name,
  ].filter(Boolean);
}
export function candidateIndex(contacts: Row[]) {
  const index = new Map<string, Row[]>();
  for (const p of contacts) {
    if (p.kind !== "person" || resource(p) || p.archived) continue;
    for (const key of identity(p)) {
      if (!index.has(key)) index.set(key, []);
      index.get(key)!.push(p);
    }
  }
  return (p: Row) =>
    Array.from(new Set(identity(p).flatMap((k) => index.get(k) || [])));
}

// Called only after the final connections page has been read successfully.
export function reconcilePeople(db: DB, incoming: Map<string, Row>) {
  const existing = rows(db);
  const matches = candidateIndex(existing);
  const linked = new Map<string, Row>();
  for (const p of existing)
    if ((p.kind === "person" || p.kind === "candidate") && resource(p))
      linked.set(resource(p), p);
  const removed = new Set(
    Object.values(db)
      .filter((r) => r.deleted?.[1] && r.googleResource?.[1])
      .map((r) => r.googleResource[1]),
  );
  const report: Report = {
    at: new Date().toISOString(),
    added: [],
    updated: [],
    removed: [],
    duplicates: [],
  };
  for (const [ref, fresh] of incoming) {
    const prior = linked.get(ref);
    if (!prior && removed.has(ref)) continue;
    // A recreated contact keeps its local ID even when Google issues a new resource.
    const baseId = "google-" + ref;
    const mapped = db[baseId]?.googleResource?.[1];
    const id =
      prior?.id || (mapped && mapped !== ref ? crypto.randomUUID() : baseId);
    if (!fresh.name || db[id]?.deleted?.[1]) continue;
    const candidate =
      prior?.kind === "candidate" || (!prior && matches(fresh).length > 0);
    const next: Row = {
      kind: candidate ? "candidate" : "person",
      importedPhone: fresh.phone || "",
      canonicalPhone: fresh.canonicalPhone || "",
      googleProfile: fresh.googleProfile || "",
      ...mergeGoogleFields(db[id], fresh),
    };
    if (!prior && id !== baseId) next.googleResource = ref;
    if (prior?.missing) next.missing = "";
    if (!prior || prior.missing) {
      if (candidate) report.duplicates.push(id);
      else report.added.push(id);
    } else if (!candidate) {
      const fields: string[] = keys.filter(
        (k) => (prior["google_" + k] ?? prior[k] ?? "") !== (fresh[k] || ""),
      );
      if ((prior.googleProfile || "") !== next.googleProfile)
        fields.push("LinkedIn");
      if (fields.length) report.updated.push({ id, fields });
    }
    change(db, id, next);
  }
  for (const [ref, p] of linked) {
    if (!incoming.has(ref) && !p.missing) {
      change(db, p.id, { missing: report.at });
      if (p.kind === "person" && !p.archived) report.removed.push(p.id);
    }
  }
  if (
    report.added.length ||
    report.updated.length ||
    report.removed.length ||
    report.duplicates.length
  )
    change(db, "contacts-report", {
      kind: "report",
      report: JSON.stringify(report),
    });
  return report;
}

export function linkCandidate(db: DB, remote: Row, local: Row) {
  if (
    remote.kind !== "candidate" ||
    remote.missing ||
    resource(local) ||
    local.kind !== "person"
  )
    throw Error("Check these contacts again before linking.");
  const next: Row = {
    googleResource: resource(remote),
    importedPhone: remote.importedPhone,
    canonicalPhone: remote.canonicalPhone,
    googleProfile: remote.googleProfile,
  };
  for (const key of keys) {
    const google = remote[key] || "";
    next["google_" + key] = google;
    if (!local[key]) next[key] = google;
    else if (local[key] !== google) {
      next["conflict_" + key] = "yes";
      if (key === "name") {
        next.localName = local.name;
        next.name = google;
      }
    }
  }
  change(db, local.id, next);
  change(db, remote.id, { deleted: "yes" });
}

export type Choice = { person: Row; key: ContactKey };
export function differences(people: Row[]) {
  return people.flatMap((person) =>
    person.kind !== "person" ||
    !resource(person) ||
    person.missing ||
    person.archived
      ? []
      : keys
          .filter((k) => difference(person, k, localValue(person, k)))
          .map((key) => ({ person, key })),
  );
}
export function resolveFields(db: DB, selected: Choice[], useGoogle: boolean) {
  for (const { person, key } of selected) {
    const next: Row = { ["conflict_" + key]: "" };
    if (useGoogle) {
      next[key] = person["google_" + key];
      if (key === "name") next.localName = "";
    }
    change(db, person.id, next);
  }
}
