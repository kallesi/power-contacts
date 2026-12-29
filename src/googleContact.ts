import type { Row } from "./data";
export const labels = {
  name: "Name",
  phone: "Phone",
  email: "Email",
  company: "Company",
  role: "Job title",
  city: "City",
};
const keys = Object.keys(labels) as (keyof typeof labels)[];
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
export function changesFor(p: Row, before: GooglePerson) {
  const old = {
    name: before.names?.[0]?.displayName,
    phone: before.phoneNumbers?.[0]?.value,
    email: before.emailAddresses?.[0]?.value,
    company: before.organizations?.[0]?.name,
    role: before.organizations?.[0]?.title,
    city: before.addresses?.[0]?.city,
  };
  return keys
    .filter((k) => p[k] && p[k] !== old[k])
    .map((k) => ({
      key: k,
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
    return [{ ...values?.[0], ...updates }, ...(values?.slice(1) || [])];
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
