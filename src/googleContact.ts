import type { Row, DB } from "./data";
export const labels = {
  name: "Name",
  phone: "Phone",
  email: "Email",
  company: "Company",
  role: "Job title",
  city: "City",
};
export const keys = Object.keys(labels) as (keyof typeof labels)[];
type Value = Record<string, string>;
export type GooglePerson = {
  resourceName?: string;
  etag?: string;
  metadata?: { sources?: { type: string; etag?: string }[] };
  names?: Value[];
  phoneNumbers?: Value[];
  emailAddresses?: Value[];
  organizations?: Value[];
  addresses?: Value[];
};
export function googleValues(before: GooglePerson) {
  return {
    name: before.names?.[0]?.displayName,
    phone: before.phoneNumbers?.[0]?.value,
    email: before.emailAddresses?.[0]?.value,
    company: before.organizations?.[0]?.name,
    role: before.organizations?.[0]?.title,
    city: before.addresses?.[0]?.city,
  };
}
export function difference(p: Row, field: string, value = p[field] || "") {
  const google = p["google_" + field];
  if (
    !keys.some((k) => k === field) ||
    google === undefined ||
    value === google
  )
    return;
  return { google, conflict: !!p["conflict_" + field] };
}

// Compare both sides with the previous import before advancing the baseline.
export function mergeGoogleFields(row: DB[string] | undefined, fresh: Row) {
  const next: Row = {};
  for (const field of keys) {
    const value = fresh[field] || "";
    const baseline = row?.["google_" + field]?.[1];
    const current =
      (field === "name" && row?.localName?.[1]) || row?.[field]?.[1];
    const edited =
      current !== undefined && current !== baseline && current !== value;
    if (!edited || field === "name") next[field] = value;
    if (field === "name" && !edited && row?.localName?.[1]) next.localName = "";
    const flag = "conflict_" + field;
    if (edited && baseline !== undefined && baseline !== value)
      next[flag] = "yes";
    else if (!edited && row?.[flag]?.[1]) next[flag] = "";
    next["google_" + field] = value;
  }
  return next;
}
export function changesFor(p: Row, before: GooglePerson) {
  const old = googleValues(before);
  return keys
    .filter((k) => {
      if (p[k]) return p[k] !== old[k];
      // Only a known, previously populated field can be cleared. Missing
      // fields and blank new contacts must never request a deletion.
      return (
        k !== "name" &&
        p[k] === "" &&
        !!before.resourceName &&
        !!p["google_" + k] &&
        !!old[k]
      );
    })
    .map((k) => ({
      key: k,
      removal: p[k] === "",
      conflict:
        !!before.resourceName &&
        (!!p["conflict_" + k] ||
          (p["google_" + k] !== undefined &&
            p["google_" + k] !== (old[k] || ""))),
      label: labels[k],
      before: old[k] || "",
      value: p[k],
    }));
}
export function buildUpdate(p: Row, before: GooglePerson, selected: string[]) {
  const patch: GooglePerson = {};
  const fields = changesFor(p, before)
    .filter((d) => selected.includes(d.key))
    .map((d) => d.key);
  function replace(values: Value[] | undefined, updates: Value) {
    const rest = values?.slice(1) || [];
    // People replaces the entire array named in the update mask.
    if (updates.value === "") return rest;
    const first = { ...values?.[0], ...updates };
    for (const key of Object.keys(updates)) {
      if (updates[key] === "") delete first[key];
    }
    // A structured address or organization may have other data to retain.
    const meaningful = Object.keys(first).some(
      (k) =>
        ![
          "type",
          "metadata",
          "formattedType",
          "formattedValue",
          "current",
        ].includes(k) && first[k],
    );
    return meaningful ? [first, ...rest] : rest;
  }
  if (fields.includes("name")) {
    // One free-form name from the editor. Let Google parse it without guessing which word is the surname.
    patch.names = [{ unstructuredName: p.name }];
  }
  if (fields.includes("phone"))
    patch.phoneNumbers = replace(before.phoneNumbers, { value: p.phone });
  if (fields.includes("email"))
    patch.emailAddresses = replace(before.emailAddresses, { value: p.email });
  const org: Value = {};
  if (fields.includes("company")) org.name = p.company;
  if (fields.includes("role")) org.title = p.role;
  if (Object.keys(org).length)
    patch.organizations = replace(before.organizations, org);
  if (fields.includes("city"))
    patch.addresses = replace(before.addresses, { city: p.city });
  const mask = Object.keys(patch).join(",");
  if (!mask) throw Error("Choose a field to save.");
  if (before.resourceName) {
    const source = before.metadata?.sources?.find((s) => s.type === "CONTACT");
    if (!source?.etag)
      throw Error(
        "Google did not return a writable contact version. Refresh and retry.",
      );
    patch.metadata = { sources: [source] };
    patch.etag = before.etag;
  }
  return { mask, patch, fields };
}
