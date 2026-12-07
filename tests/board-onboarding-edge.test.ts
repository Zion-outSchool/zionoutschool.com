import assert from "node:assert/strict";

Deno.test("Board onboarding sends a code only after the invitation check and keeps it out of the browser response", async () => {
  const env = {
    SUPABASE_URL: "https://board-onboarding.invalid",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    COMMUNICATION_CLOUDFLARE_ACCOUNT: "b".repeat(32),
    COMMUNICATION_CLOUDFLARE_TOKEN: "test-mail-key",
    COMMUNICATION_FROM: "sender@example.invalid",
  };
  const saved = Object.fromEntries(Object.keys(env).map((key) => [key, Deno.env.get(key)]));
  for (const [key, value] of Object.entries(env)) Deno.env.set(key, value);

  const originalFetch = globalThis.fetch;
  const originalServe = Deno.serve;
  let handler!: (request: Request) => Promise<Response>;
  Object.defineProperty(Deno, "serve", { value: (fn: typeof handler) => handler = fn, configurable: true });
  let state = "unavailable";
  let challengeCount = 0;
  let mailCount = 0;
  const email = "invitee@example.invalid";
  const token = "a".repeat(64);

  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    const body = JSON.parse(String(init?.body));
    if (url.pathname === "/rest/v1/rpc/board_begin_account_setup") {
      assert.equal(new Headers(init?.headers).get("apikey"), "test-service-key");
      assert.deepEqual(body, { p_token: token, p_email: email });
      return Response.json(state);
    }
    if (url.pathname === "/auth/v1/admin/generate_link") {
      challengeCount++;
      assert.equal(body.type, state);
      assert.equal(body.email, email);
      return Response.json({ id: "user", email, email_otp: "123456" });
    }
    assert.equal(url.origin, "https://api.cloudflare.com");
    mailCount++;
    assert.deepEqual(body.to, [email]);
    assert.match(body.text, /123456/);
    assert.ok(!body.text.includes(token));
    return Response.json({ success: true, result: { queued: [email] } });
  };

  try {
    await import("../supabase/functions/board-onboarding/index.ts");
    const ask = (body: object, origin = "https://zionoutschool.com") =>
      handler(new Request("https://board-onboarding.invalid", { method: "POST",
        headers: { Origin: origin }, body: JSON.stringify(body) }));
    assert.equal((await ask({ token, email }, "https://untrusted.invalid")).status, 403);
    assert.equal((await ask({ token: "invalid", email })).status, 400);
    assert.equal((await ask({ token, email })).status, 404);
    state = "wait";
    assert.equal((await ask({ token, email })).status, 429);
    state = "sign_in";
    assert.equal((await (await ask({ token, email })).json()).state, "sign_in");
    assert.equal(challengeCount, 0);
    assert.equal(mailCount, 0);
    state = "invite";
    const sent = await ask({ token, email: email.toUpperCase() });
    assert.equal(sent.status, 200);
    assert.equal((await sent.json()).state, "sent");
    assert.equal(challengeCount, 1);
    assert.equal(mailCount, 1);
    state = "magiclink";
    assert.equal((await ask({ token, email })).status, 200);
    assert.equal(challengeCount, 2);
    assert.equal(mailCount, 2);
  } finally {
    globalThis.fetch = originalFetch;
    Object.defineProperty(Deno, "serve", { value: originalServe, configurable: true });
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
});
