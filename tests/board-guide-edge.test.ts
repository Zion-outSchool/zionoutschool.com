import assert from "node:assert/strict";

Deno.test("Board Guide authorizes before retrieval, persists mock replies, and keeps invitation delivery disabled", async () => {
  const id = "10000000-0000-0000-0000-000000000002";
  const turnId = "20000000-0000-0000-0000-000000000001";
  const fixture = {
    ordinal: 1, section_id: "A1", heading: "A1 Test provision",
    page: 4, first_line: 2, body: "The fictional Board keeps its minutes.",
  };
  const passages = [fixture,
    { ordinal: 2, section_id: "scripture", heading: "Guiding scripture", page: 1, first_line: 5,
      body: "Fictional guiding scripture is included for the cover.", content_kind: "scripture" },
    { ordinal: 3, section_id: "part-a", heading: "Part A", page: 4, first_line: 2,
      body: "Part A", content_kind: "heading", part_id: "part-a" },
    { ordinal: 4, section_id: "A10.1", heading: "A10.1", page: 17, first_line: 5,
      body: "A10.1 requires a recorded review before the fictional action.", content_kind: "operative", part_id: "part-a" },
    { ordinal: 5, section_id: "B1", heading: "B1", page: 18, first_line: 3,
      body: "The fictional School remains independent until documented Network activation.", content_kind: "operative", part_id: "part-b" },
    { ordinal: 6, section_id: "B8", heading: "B8", page: 26, first_line: 4,
      body: "The fictional Board records director accountability.", content_kind: "operative", part_id: "part-b" },
    { ordinal: 7, section_id: "D1", heading: "D1", page: 27, first_line: 4,
      body: "D1 requires reading A10.1 and C3 before taking action.", content_kind: "operative", part_id: "part-d" },
    { ordinal: 8, section_id: "adoption-record", heading: "Adoption record", page: 33, first_line: 4,
      body: "Effective date: ____________________", content_kind: "adoption_form" },
    { ordinal: 9, section_id: "B1", heading: "B1", page: 18, first_line: 1,
      body: "This fictional reader guide inaccurately says the Network is active.", content_kind: "reader_guide", part_id: "part-b" },
    { ordinal: 10, section_id: "cover", heading: "Cover", page: 1, first_line: 1,
      body: "Fictional School corporation governing document.", content_kind: "front_matter" },
  ];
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
  let linkedArticles = false;
  let reads = 0;
  let briefReads = 0;
  let saved: Record<string, unknown> | undefined;
  const starts: Array<{ p_version: string; p_ordinal: number; p_section: string; p_model: string }> = [];
  Object.defineProperty(Deno, "serve", { value: (callback: typeof handler) => handler = callback, configurable: true });
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://board-guide-test.invalid", "No external provider should receive a request");
    const values = () => JSON.parse(String(init?.body));
    const headers = new Headers(init?.headers);
    if (url.pathname === "/auth/v1/user") return Response.json({ id });
    if (url.pathname === "/rest/v1/rpc/board_has_access") return Response.json(allowed);
    if (url.pathname === "/rest/v1/board_source_versions") {
      if (url.searchParams.get("id") === "eq.fixture-articles") {
        return Response.json([{ id: "fixture-articles", title: "Fictional Articles",
          source_kind: "articles", source_status: "conformed_reference", document_key: "articles-working", scope: "school" }]);
      }
      if (url.searchParams.get("id") === "eq.fixture-tldr") {
        return Response.json([{ id: "fixture-tldr", title: "Fictional TLDR", version_label: "Version 1",
          source_kind: "explanation", source_status: "explanatory", document_key: "school-bylaws-tldr", scope: "school" }]);
      }
      return Response.json([{ title: "Fixture", version_label: "Version 1", source_kind: "school_bylaws",
        source_status: "proposal_review", document_key: "fixture-bylaws", scope: "school" }]);
    }
    if (url.pathname === "/rest/v1/board_source_dependencies") {
      if (url.searchParams.get("version_id") === "eq.fixture-tldr") {
        return Response.json([{ dependency_key: "school-bylaws", linked_version_id: "fixture-v1" }]);
      }
      return Response.json([
        { dependency_key: "articles", label: "Articles", note: "Reading copy", linked_version_id: linkedArticles ? "fixture-articles" : null },
        { dependency_key: "tldr", label: "TLDR", note: "Explanatory", linked_version_id: "fixture-tldr" },
      ]);
    }
    if (url.pathname === "/rest/v1/board_source_passages") {
      assert.equal(headers.get("apikey"), "test-public-key");
      assert.equal(headers.get("Authorization"), "Bearer test-user-token");
      if (url.searchParams.get("version_id") === "eq.fixture-tldr") {
        briefReads++;
        return Response.json([{ ...fixture, ordinal: 1, page: 1, section_id: "summary-1",
          body: "This is a fictional explanatory overview.", content_kind: "explanation" }]);
      }
      reads++;
      return Response.json(passages);
    }
    if (url.pathname === "/rest/v1/rpc/board_start_turn") {
      starts.push(values());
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
    assert.equal(briefReads, 0);
    assert.equal((await action({ ...question, question: "Give me a synopsis of the bylaws." })).status, 200);
    assert.equal(reads, 1, "A synopsis must not retrieve the School corpus");
    assert.equal(briefReads, 1);
    assert.equal(saved?.sourceVersion, "fixture-tldr");
    assert.equal((saved?.citations as Array<{ ordinal: number; version?: string }>)[0].version, "fixture-tldr");
    const ask = (ordinal: number, section: string, text: string) =>
      action({ version: "fixture-v1", ordinal, section, question: text });
    await ask(10, "cover", "Does this cover establish filing or legal authority?");
    assert.equal(saved?.state, "context_only");
    assert.match(String(saved?.answer), /front matter/);
    await ask(2, "scripture", "What does this passage establish?");
    assert.equal(saved?.state, "context_only");
    assert.match(String(saved?.answer), /does not grant a governance power/);
    await ask(3, "part-a", "What review is required before action in this Part?");
    assert.deepEqual(saved?.sourceOrdinals, [4]);
    for (const [ordinal, section] of [[4, "A10.1"], [5, "B1"], [6, "B8"], [7, "D1"]] as const) {
      await ask(ordinal, section, "What does this section say?");
      assert.equal(starts.at(-1)?.p_section, section);
      assert.equal((saved?.sourceOrdinals as number[])[0], ordinal);
      assert.ok(!(saved?.sourceOrdinals as number[]).includes(9));
    }
    assert.ok((saved?.sourceOrdinals as number[]).includes(4), "D1 should retrieve its supplied A10.1 cross-reference");
    await ask(8, "adoption-record", "Does the empty field prove nonadoption?");
    assert.match(String(saved?.answer), /neither adoption nor nonadoption/);
    await ask(9, "B1", "Can I use this summary as the rule?");
    assert.equal(saved?.state, "context_only");
    await ask(2, "scripture", "What does B1 say?");
    assert.equal((saved?.sourceOrdinals as number[])[0], 5);
    for (const [ordinal, section] of [[10, "cover"], [2, "scripture"], [3, "part-a"], [8, "adoption-record"]] as const) {
      assert.equal((await ask(ordinal, section, "When does the fictional School stop being independent?")).status, 200);
      assert.equal(starts.at(-1)?.p_section, section);
      assert.equal((saved?.citations as Array<{ section: string }>)[0].section, "B1");
    }
    assert.equal((await action({ version: "fixture-tldr", ordinal: 1, section: "summary-1",
      question: "What does B1 say?" })).status, 200);
    assert.equal(starts.at(-1)?.p_section, "summary-1");
    assert.equal(starts.at(-1)?.p_version, "fixture-tldr");
    assert.equal(saved?.sourceVersion, "fixture-v1");
    assert.equal((saved?.citations as Array<{ section: string; version?: string }>)[0].section, "B1");
    assert.equal((saved?.citations as Array<{ section: string; version?: string }>)[0].version, "fixture-v1");
    await ask(5, "B1", "What does Schedule A say?");
    assert.match(String(saved?.answer), /Articles.*Schedule A/);
    linkedArticles = true;
    await ask(5, "B1", "What does Schedule A say?");
    assert.equal(saved?.relatedSource, "fixture-articles");
    assert.deepEqual(saved?.citations, []);
    const readsBeforeLibraryQuestion = reads;
    await action({ version: "fixture-articles", section: "page-1", ordinal: 1, question: "Explain this page." });
    assert.equal(saved?.state, "out_of_scope");
    assert.equal(reads, readsBeforeLibraryQuestion);
    await ask(5, "B1", "What does C3 say?");
    assert.match(String(saved?.answer), /separate Network bylaws/);
  } finally {
    Object.defineProperty(Deno, "serve", { value: originalServe, configurable: true });
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(savedEnvironment)) {
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
});
