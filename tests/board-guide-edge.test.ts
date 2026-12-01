import assert from "node:assert/strict";

Deno.test("Board Guide authorizes before retrieval, persists mock replies, and keeps invitation delivery disabled", async () => {
  const id = "10000000-0000-0000-0000-000000000002";
  const turnId = "20000000-0000-0000-0000-000000000001";
  const fixture = {
    ordinal: 1, section_id: "A1", heading: "A1 Test provision",
    page: 4, first_line: 2, body: "The fictional Board keeps its minutes.",
  };
  const environment = {
    SUPABASE_URL: "https://board-guide-test.invalid",
    SUPABASE_ANON_KEY: "test-public-key",
    SUPABASE_SERVICE_ROLE_KEY: "test-write-key",
    BOARD_MODEL_MODE: "mock",
    BOARD_INVITATION_EMAIL_ENABLED: "false",
  };
  const savedEnvironment = Object.fromEntries(Object.keys(environment).map((key) => [key, Deno.env.get(key)]));
  for (const [key, value] of Object.entries(environment)) Deno.env.set(key, value);
  const originalFetch = globalThis.fetch;
  const originalServe = Deno.serve;
  let handler!: (request: Request) => Promise<Response>;
  let allowed = false;
  let admin = false;
  let reads = 0;
  let saved: Record<string, unknown> | undefined;
  Object.defineProperty(Deno, "serve", { value: (callback: typeof handler) => handler = callback, configurable: true });
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://board-guide-test.invalid", "No external provider should receive a request");
    const values = () => JSON.parse(String(init?.body));
    const headers = new Headers(init?.headers);
    if (url.pathname === "/auth/v1/user") return Response.json({ id });
    if (url.pathname === "/rest/v1/rpc/board_has_access") return Response.json(allowed);
    if (url.pathname === "/rest/v1/board_source_passages") {
      reads++;
      assert.equal(headers.get("apikey"), "test-public-key");
      assert.equal(headers.get("Authorization"), "Bearer test-user-token");
      return Response.json([fixture]);
    }
    if (url.pathname === "/rest/v1/rpc/board_start_turn") {
      assert.equal(values().p_ordinal, 1);
      assert.equal(values().p_section, "A1");
      assert.equal(values().p_model, "local-mock");
      return Response.json(turnId);
    }
    if (url.pathname === "/rest/v1/rpc/board_finish_turn") {
      assert.equal(headers.get("apikey"), "test-write-key");
      assert.equal(values().p_id, turnId);
      saved = values().p_response;
      return Response.json(true);
    }
    if (url.pathname === "/rest/v1/rpc/board_manage_access") {
      assert.equal(values().p_scope, "school");
      if (!admin) return Response.json({ message: "Administrator access required.", code: "42501" }, { status: 403 });
      return Response.json({ id: turnId, email: "fixture@example.invalid", token: "0".repeat(64) });
    }
    throw new Error("Unexpected route: " + url.pathname);
  };
  try {
    await import("../supabase/functions/board-guide/index.ts");
    const action = (body: object, signedIn = true) =>
      handler(new Request("https://board-guide-test.invalid/functions/v1/board-guide", {
        method: "POST",
        headers: signedIn ? { Authorization: "Bearer test-user-token" } : undefined,
        body: JSON.stringify(body),
      }));
    const question = { version: "fixture-v1", section: "A1", ordinal: 1, question: "What does this section say?" };
    assert.equal((await action(question, false)).status, 401);
    assert.equal((await action(question)).status, 403);
    assert.equal(reads, 0);
    const invite = { action: "email_invitation", scope: "school", name: "Fixture", email: "fixture@example.invalid" };
    assert.equal((await action(invite)).status, 403);
    admin = true;
    const delivery = await action(invite);
    assert.equal(delivery.status, 200);
    assert.equal((await delivery.json()).delivery, "disabled");
    assert.equal(reads, 0);
    allowed = true;
    assert.equal((await action(question)).status, 200);
    assert.equal(reads, 1);
    assert.equal(saved?.state, "mock");
    assert.deepEqual(saved?.citations, [{ ordinal: 1, section: "A1", page: 4, firstLine: 2, lastLine: 2, quote: fixture.body }]);
  } finally {
    Object.defineProperty(Deno, "serve", { value: originalServe, configurable: true });
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(savedEnvironment)) {
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
});
