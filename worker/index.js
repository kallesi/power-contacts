// Stateless OAuth broker. Only this Worker can open a device's renewal ticket.
const utf8 = new TextEncoder();
const api = "https://www.googleapis.com/auth/";
const encode = (data) => btoa(String.fromCharCode(...new Uint8Array(data)));
const decode = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

async function broker(input, env, reply) {
  const {
    GOOGLE_CLIENT_ID: client_id,
    GOOGLE_CLIENT_SECRET: client_secret,
    OWNER_EMAIL,
    SESSION_KEY,
    APP_ORIGIN: redirect_uri,
  } = env;
  if (
    !client_id ||
    !client_secret ||
    !OWNER_EMAIL ||
    !SESSION_KEY ||
    decode(SESSION_KEY).length !== 32
  )
    return reply("setup", 503);
  if (input.client !== client_id) return reply("client", 400);
  const owner = OWNER_EMAIL.trim().toLowerCase();
  const key = await crypto.subtle.importKey(
    "raw",
    decode(SESSION_KEY),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  const params = (iv) => ({
    name: "AES-GCM",
    iv,
    additionalData: utf8.encode(
      JSON.stringify(["pc-v1", client_id, owner, redirect_uri]),
    ),
  });
  let grant, prior;
  if (typeof input.ticket === "string") {
    try {
      const [iv, data] = input.ticket.split(".");
      prior = JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(params(decode(iv)), key, decode(data)),
        ),
      );
      grant = { grant_type: "refresh_token", refresh_token: prior.refresh };
    } catch {
      return reply("reconnect", 401);
    }
  } else if (typeof input.code === "string" && input.code) {
    // GIS popup codes use the initiating page's origin as redirect URI.
    grant = {
      grant_type: "authorization_code",
      code: input.code,
      redirect_uri,
    };
  } else return reply("request", 400);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, ...grant }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (result.error === "invalid_grant") return reply("reconnect", 401);
    return reply(
      result.error === "invalid_client" ? "client" : "unavailable",
      502,
    );
  }
  const scopes = new Set((result.scope || "").split(" "));
  if (
    (!prior || result.scope) &&
    (!scopes.has(api + "contacts") || !scopes.has(api + "drive.appdata"))
  )
    return reply("scopes", 403);
  if (!result.access_token || !(result.expires_in > 60))
    return reply("unavailable", 502);
  let sub = prior?.sub;
  if (!prior) {
    const info = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers: { Authorization: "Bearer " + result.access_token } },
    );
    if (!info.ok) return reply("unavailable", 502);
    const user = await info.json();
    if (
      !user.sub ||
      user.email_verified !== true ||
      user.email?.toLowerCase() !== owner
    )
      return reply("owner", 403);
    sub = user.sub;
  }
  const refresh = result.refresh_token || prior?.refresh;
  if (!refresh) return reply("offline", 409);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt(
    params(iv),
    key,
    utf8.encode(JSON.stringify({ refresh, sub })),
  );
  return reply({
    ticket: encode(iv) + "." + encode(sealed),
    token: result.access_token,
    expiresIn: result.expires_in,
    sub,
    email: owner,
  });
}
export default {
  async fetch(request, env) {
    if (
      !env.APP_ORIGIN ||
      request.headers.get("Origin") !== env.APP_ORIGIN ||
      new URL(request.url).pathname !== "/"
    )
      return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": env.APP_ORIGIN,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    const reply = (value, status = 200) =>
      Response.json(typeof value === "string" ? { error: value } : value, {
        headers,
        status,
      });
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (
      request.method !== "POST" ||
      request.headers.get("Content-Type") !== "application/json"
    )
      return reply("request", 400);
    try {
      const body = await request.text();
      if (body.length > 16384) return reply("request", 413);
      return await broker(JSON.parse(body), env, reply);
    } catch {
      return reply("unavailable", 503);
    }
  },
};
