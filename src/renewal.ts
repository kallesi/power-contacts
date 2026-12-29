import type { Session } from "./session";
export const workerUrl = () => localStorage.pcWorker || "";
export function parseWorker(value: string) {
  if (!value) return "";
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".workers.dev") ||
    url.href !== url.origin + "/" ||
    url.port
  )
    throw Error();
  return url.origin;
}
export class Reconnect extends Error {}
const errors: Record<string, string> = {
  owner: "Choose the verified Google account configured for this Worker.",
  scopes: "Allow both Google Contacts and Drive app storage.",
  setup:
    "Check the four Worker secrets, including the 32-byte base64 session key.",
  client:
    "Check that the Worker and app use the same Google Web client and that its secret is current.",
  offline:
    "Google did not issue offline access. Remove the app’s access in your Google account and connect again. This affects all devices.",
};
export async function exchange(
  worker: string,
  client: string,
  grant: { code: string } | { ticket: string },
): Promise<Session> {
  const r = await fetch(parseWorker(worker), {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client, ...grant }),
    signal: AbortSignal.timeout(20000),
  });
  const result = await r.json();
  if (result.error === "reconnect")
    throw new Reconnect(
      "Google authorization expired or was revoked. Choose Sign in with Google to reconnect.",
    );
  if (!r.ok)
    throw Error(
      errors[result.error] || "Google renewal is unavailable. Try again later.",
    );
  const { token, ticket, sub, email, expiresIn } = result;
  if (
    !sub ||
    !email ||
    !ticket ||
    !token ||
    !(expiresIn > 60) ||
    (localStorage.pcAccount && sub !== localStorage.pcAccount)
  )
    throw Error(
      "Check the Worker and choose the Google account linked to this vault.",
    );
  return {
    worker,
    client,
    token,
    ticket,
    sub,
    email,
    expires: Date.now() + 1000 * (expiresIn - 60),
  };
}
