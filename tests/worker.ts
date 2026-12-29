import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";

test("Personal Worker limits origins, verifies owner and renews only authenticated tickets", async (t) => {
  const env = {
    APP_ORIGIN: "https://kallesi.github.io",
    GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_CLIENT_SECRET: "never-return-this",
    OWNER_EMAIL: "owner@example.org",
    SESSION_KEY: btoa("x".repeat(32)),
  };
  const run = async (body: object, origin = env.APP_ORIGIN) =>
    worker.fetch(
      new Request("https://auth.example.workers.dev/", {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ client: env.GOOGLE_CLIENT_ID, ...body }),
      }),
      env,
    );
  let email = "someone@example.org",
    invalid = false;
  const fake = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      if (url.endsWith("userinfo"))
        return Response.json({ email, email_verified: true, sub: "one" });
      const body = options.body as URLSearchParams;
      if (body.has("code"))
        return Response.json({
          access_token: "first",
          refresh_token: "private-refresh",
          expires_in: 3600,
          scope:
            "https://www.googleapis.com/auth/contacts https://www.googleapis.com/auth/drive.appdata",
        });
      if (invalid)
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      return Response.json({ access_token: "second", expires_in: 3600 });
    },
  );
  const code = { code: "popup" };
  assert.equal((await run(code, "https://other.example")).status, 403);
  assert.equal(fake.mock.callCount(), 0);
  assert.equal((await run(code)).status, 403);
  email = env.OWNER_EMAIL;
  const r = await run(code);
  assert.equal(r.headers.get("Cache-Control"), "no-store");
  const session = await r.json();
  assert.equal(session.token, "first");
  assert.doesNotMatch(
    JSON.stringify(session),
    /private-refresh|never-return-this/,
  );
  assert.equal(
    fake.mock.calls[2].arguments[1].body.get("redirect_uri"),
    env.APP_ORIGIN,
  );
  const { ticket } = session;
  assert.equal((await run({ ticket: "broken" + ticket })).status, 401);
  assert.equal(fake.mock.callCount(), 4);
  assert.equal((await (await run({ ticket })).json()).token, "second");
  assert.equal(
    fake.mock.calls[4].arguments[1].body.get("refresh_token"),
    "private-refresh",
  );
  invalid = true;
  assert.equal((await (await run({ ticket })).json()).error, "reconnect");
});
