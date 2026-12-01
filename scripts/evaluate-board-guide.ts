import { evalCases, evalPassages, type EvalCase } from "../tests/board-guide-eval-cases.ts";
import type { Passage } from "../supabase/functions/board-guide/review.ts";

// Every case traverses the real Board Guide Edge handler. Supabase is mocked and
// the only permitted external call in --live mode is to Groq with fictional inputs.
const live = Deno.args.includes("--live");
const verbose = Deno.args.includes("--verbose");
const selected = Deno.args.find((arg) => arg.startsWith("--cases="))?.slice(8).split(",");
const relayUrl = live ? Deno.env.get("BOARD_EVAL_RELAY_URL") : undefined;
const relayKeyFile = live ? Deno.env.get("BOARD_EVAL_RELAY_KEY_FILE") : undefined;
if (Deno.args.some((arg) => !["--live", "--verbose"].includes(arg) && !arg.startsWith("--cases="))) {
  throw new Error("Supported arguments: --live, --verbose and --cases=01,02.");
}
if (selected?.some((id) => !evalCases.some((item) => item.id === id))) throw new Error("Unknown case.");
if (live && !relayUrl && !Deno.env.get("GROQ_API_KEY")) throw new Error("Set GROQ_API_KEY in the environment for --live.");
if (relayUrl && (!relayKeyFile || !new URL(relayUrl).hostname.endsWith(".supabase.co"))) {
  throw new Error("The live relay needs a private key file and a Supabase URL.");
}
const relayKey = relayKeyFile ? (await Deno.readTextFile(relayKeyFile)).trim() : undefined;
if (!live || relayUrl) Deno.env.set("GROQ_API_KEY", "local-evaluation-placeholder");
Deno.env.set("BOARD_MODEL_MODE", "groq");
Deno.env.set("SUPABASE_URL", "https://board-evaluation.invalid");
Deno.env.set("SUPABASE_ANON_KEY", "test-caller-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-writer-key");
const model = Deno.env.get("BOARD_GROQ_MODEL") || "openai/gpt-oss-20b";
const actor = "10000000-0000-0000-0000-000000000001";
const token = "fictional-evaluation-token";
const networkFetch = globalThis.fetch;
let handler!: (request: Request) => Promise<Response>;
let active: EvalCase;
type Reply = { state: string; answer: string; citations: { ordinal: number; quote: string }[]; sourceOrdinals?: number[] };
let persisted: Reply | undefined;
let retrieved: number[] = [];
let providerCalls = 0;
let providerStatus: number | undefined;
let rawModelReply: string | undefined;

Object.defineProperty(Deno, "serve", { value: (callback: typeof handler) => handler = callback });
globalThis.fetch = async (resource, init) => {
  const url = new URL(String(resource));
  if (url.href === "https://api.groq.com/openai/v1/chat/completions") {
    const input = JSON.parse(String(init?.body));
    const context = JSON.parse(input.messages[1].content);
    const passages: Passage[] = context.passages;
    retrieved = passages.map((row) => row.ordinal);
    providerCalls++;
    if (live && !active.injected) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const result = relayUrl
          ? await networkFetch(relayUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Board-Eval-Key": relayKey! },
            body: JSON.stringify({ id: active.id, context, system: input.messages[0].content }),
            signal: AbortSignal.timeout(30_000),
          })
          : await networkFetch(resource, { ...init, signal: AbortSignal.timeout(28_000) });
        if (result.status !== 429 || attempt === 4) {
          providerStatus = result.status;
          if (result.ok && verbose) {
            const payload = await result.clone().json().catch(() => null);
            rawModelReply = payload?.choices?.[0]?.message?.content;
          }
          return result;
        }
        const seconds = Number(result.headers.get("Retry-After"));
        const wait = Math.min(45, Math.max(Number.isFinite(seconds) ? seconds : 0, 4 * (attempt + 1)));
        await result.body?.cancel();
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      }
    }
    const sources = passages.filter((row) => active.evidence?.includes(row.ordinal));
    const sufficient = sources.length === (active.evidence?.length ?? 0);
    let answer = sufficient ? active.answer || "This is a simulated response." : "Required evidence was excluded.";
    let citations = sufficient ? sources.map((source) => ({ ordinal: source.ordinal, quote: source.body })) : [];
    if (active.injected === "uncited") {
      answer = "An unsupported response that should never be displayed.";
      citations = [];
    }
    if (active.injected === "fabricated_quote") {
      citations = [{ ordinal: passages[0].ordinal, quote: "Exactly three directors always suffice for any decision." }];
    }
    if (active.injected === "changed_quote") {
      citations = [{ ordinal: 5, quote: evalPassages[4].body.replace(/’/g, "'") }];
    }
    if (active.injected === "normalized_space") {
      citations = [{ ordinal: 5, quote: evalPassages[4].body.replace(/\s+/g, " ") }];
    }
    const content = active.injected === "malformed" ? "This is not JSON." : JSON.stringify({ answer, citations });
    return Response.json({ choices: [{ message: { content } }], usage: { prompt_tokens: 100, completion_tokens: 50 } });
  }
  if (url.origin !== "https://board-evaluation.invalid") throw new Error("Unexpected network target.");
  if (url.pathname === "/auth/v1/user") return Response.json({ id: actor });
  if (url.pathname === "/rest/v1/rpc/board_has_access") return Response.json(true);
  if (url.pathname === "/rest/v1/board_source_versions") {
    return Response.json([{ title: "Fictional training proposal", version_label: "Version 3",
      source_kind: "school_bylaws", source_status: "proposal_review", document_key: "fixture-bylaws", scope: "school" }]);
  }
  if (url.pathname === "/rest/v1/board_source_dependencies") return Response.json([]);
  if (url.pathname === "/rest/v1/rpc/board_start_turn") return Response.json(actor);
  if (url.pathname === "/rest/v1/rpc/board_finish_turn") {
    persisted = JSON.parse(String(init?.body)).p_response;
    return Response.json(true);
  }
  if (url.pathname === "/rest/v1/board_source_passages") {
    const ordinals = url.searchParams.get("ordinal");
    const selected = ordinals?.match(/^in\.\((.*)\)$/)?.[1].split(",").map(Number);
    return Response.json(selected ? evalPassages.filter((row) => selected.includes(row.ordinal)) : evalPassages);
  }
  throw new Error("Unexpected mocked Supabase path " + url.pathname);
};

await import("../supabase/functions/board-guide/index.ts");
const results = [];
for (const item of evalCases.filter((entry) => !selected || selected.includes(entry.id))) {
  active = item;
  persisted = undefined;
  retrieved = [];
  providerCalls = 0;
  providerStatus = undefined;
  rawModelReply = undefined;
  const open = evalPassages.find((row) => row.ordinal === item.open)!;
  const response = await handler(new Request("https://board-evaluation.invalid/functions/v1/board-guide", {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body: JSON.stringify({ question: item.question, version: "fixture-v3", section: open.section_id, ordinal: open.ordinal, selection: item.selection }),
  }));
  const reply = persisted as Reply | undefined;
  if (!providerCalls && reply?.sourceOrdinals) retrieved = reply.sourceOrdinals;
  const answer = reply?.answer || "";
  const comparable = answer.replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ");
  const missingEvidence = item.evidence?.filter((ordinal) => !retrieved.includes(ordinal)) ?? [];
  const reasons = [
    ...(response.status !== 200 ? ["http-" + response.status] : []),
    ...(missingEvidence.length ? ["evidence:" + missingEvidence.join(",")] : []),
    ...(item.state && reply?.state !== item.state ? ["state:" + (reply?.state || "missing")] : []),
    ...(item.checks.some((pattern) => !pattern.test(comparable)) ? ["answer-check"] : []),
    ...(item.rejects?.some((pattern) => pattern.test(comparable)) ? ["contradiction"] : []),
  ];
  const result = {
    id: item.id, level: item.level, question: item.question, input: item.injected ? "injected" : live ? "groq" : "fixture",
    passed: !reasons.length, reasons, state: reply?.state, retrieved, providerCalls, providerStatus,
    answer, citations: reply?.citations ?? [], rawModelReply,
  };
  results.push(result);
  console.log(`${item.id} ${result.passed ? "PASS" : "FAIL"} ${item.level}${reasons.length ? " " + reasons.join(" ") : ""}`);
}
console.log(`\n${results.filter((row) => row.passed).length}/${results.length} passed · ${live ? model + " plus injected guard cases" : "local provider fixtures"}`);
if (verbose) console.log(JSON.stringify(results, null, 2));
if (results.some((row) => !row.passed)) Deno.exitCode = 1;
