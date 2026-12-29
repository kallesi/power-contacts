import type { Row } from "./data";

// Never guess a country code or concatenate extensions with the phone number.
export function whatsapp(phone = "") {
  const cleaned = phone
    .trim()
    .replace(/^(?:tel:)/i, "")
    .replace(/^(\+|00)(\d{1,3})\s*\(0\)/, "$1$2")
    .replace(/[\s().-]/g, "")
    .replace(/^00/, "+");
  return /^\+[1-9]\d{6,14}$/.test(cleaned)
    ? "https://wa.me/" + cleaned.slice(1)
    : "";
}

export function profileUrl(value = "") {
  const match = value
    .trim()
    .match(
      /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([\p{L}\p{M}\p{N}_%-]+)\/?(?:[?#][^\s]*)?$/iu,
    );
  if (!match) return "";
  try {
    const slug = decodeURIComponent(match[1]);
    if (!/^[\p{L}\p{M}\p{N}_-]+$/u.test(slug)) return "";
    return "https://www.linkedin.com/in/" + encodeURIComponent(slug);
  } catch {
    return "";
  }
}

export function uniqueProfile(texts: string[]) {
  const profiles = new Set<string>();
  for (const text of texts) {
    for (const token of text.split(/[\s<>()\[\]"',]+/)) {
      const url = profileUrl(token.replace(/[.;:!?]+$/, ""));
      if (url) profiles.add(url);
      if (profiles.size > 1) return "";
    }
  }
  return [...profiles][0] || "";
}

export function linkedIn(person: Row, history: Row[]) {
  return (
    profileUrl(person.LinkedIn) ||
    profileUrl(person.googleProfile) ||
    uniqueProfile([
      ...Object.values(person),
      ...history.filter((e) => e.kind === "Note").map((e) => e.text || ""),
    ])
  );
}
