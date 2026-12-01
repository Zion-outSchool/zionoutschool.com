import { createClient } from "npm:@supabase/supabase-js@2";
import { answerExplicitBoundary, budgetPassages, choosePassages, namedSections, type Passage, promptVersion, questionScope, systemPrompt, validateAnswer } from "./review.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const authOptions = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const writer = createClient(url, serviceKey, { auth: authOptions });
const origins = new Set(["https://zionoutschool.com", "https://www.zionoutschool.com"]);
const configuredOrigin = Deno.env.get("PORTAL_SITE_URL");
if (configuredOrigin) origins.add(new URL(configuredOrigin).origin);
const model = Deno.env.get("BOARD_GROQ_MODEL") || "openai/gpt-oss-20b";
const mode = Deno.env.get("BOARD_MODEL_MODE") || "disabled";
const siteUrl = configuredOrigin || "https://zionoutschool.com";

async function deliverInvitation(email: string, token: string) {
  const account = Deno.env.get("COMMUNICATION_CLOUDFLARE_ACCOUNT");
  const apiToken = Deno.env.get("COMMUNICATION_CLOUDFLARE_TOKEN");
  const from = Deno.env.get("COMMUNICATION_FROM");
  if (Deno.env.get("BOARD_INVITATION_EMAIL_ENABLED") !== "true" ||
    !account || !/^[a-f0-9]{32}$/i.test(account) || !apiToken || !from) return "disabled";
  const link = new URL("/board-guide.html", siteUrl);
  link.hash = "invite=" + token;
  try {
    const response = await fetch("https://api.cloudflare.com/client/v4/accounts/" + account + "/email/sending/send", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiToken, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Zion outSchool Board Access invitation",
        text: "You were invited to the Zion School Board workspace. Sign in using your verified invited email and accept within 72 hours.\n\n" + link.href,
      }),
    });
    if (!response.ok) return response.status < 500 ? "failed" : "uncertain";
    const payload = await response.json();
    if (!payload.success || payload.result?.suppressed_recipients?.length || payload.result?.permanent_bounces?.length) {
      return "failed";
    }
    return payload.result?.delivered?.length || payload.result?.queued?.length ? "accepted" : "uncertain";
  } catch {
    return "uncertain";
  }
}

async function readLimited(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 14_000) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  if (origin && !origins.has(origin)) return new Response(null, { status: 403 });
  const headers = {
    ...(origin && { "Access-Control-Allow-Origin": origin }),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const json = (value: object, status = 200) => Response.json(value, { headers, status });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return json({ message: "Method not allowed." }, 405);

  const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return json({ message: "Sign in to the Family Portal." }, 401);
  const caller = createClient(url, key, {
    auth: authOptions, global: { headers: { Authorization: "Bearer " + token } },
  });

  const { data: { user }, error: authError } = await caller.auth.getUser(token);
  if (authError || !user) return json({ message: "Sign in again to continue." }, 401);
  const actorId = user.id;
  const body = await readLimited(request).catch(() => null);
  if (body?.action === "email_invitation") {
    const resend = body.invitationId !== undefined;
    if (resend && (typeof body.invitationId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.invitationId))) {
      return json({ message: "Select a valid invitation." }, 400);
    }
    const { data: invitation, error } = await caller.rpc("board_manage_access", {
      p_action: resend ? "resend" : "invite",
      p_scope: body.scope,
      ...(resend ? { p_id: body.invitationId } : {
        p_name: typeof body.name === "string" ? body.name : null,
        p_email: typeof body.email === "string" ? body.email : null,
      }),
    });
    if (error) return json({ message: error.message }, error.code === "42501" ? 403 : error.code === "P0001" ? 429 : 400);
    return json({ ...invitation, delivery: await deliverInvitation(invitation.email, invitation.token) });
  }
  const { data: canRead, error: accessError } = await caller.rpc("board_has_access", { p_scope: "school" });
  if (accessError || !canRead) return json({ message: "An active Board Member designation is required." }, 403);
  const version = typeof body?.version === "string" ? body.version : "";
  const section = typeof body?.section === "string" ? body.section : "";
  const selection = typeof body?.selection === "string" ? body.selection.trim() : "";
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!/^[a-z0-9-]{1,80}$/.test(version) || !/^[a-z0-9.-]{1,40}$/i.test(section) ||
    !question || question.length > 2000 || selection.length > 1000 || !Number.isSafeInteger(body?.ordinal)) {
    return json({ message: "Open a section and enter a question of up to 2,000 characters." }, 400);
  }
  const groqKey = Deno.env.get("GROQ_API_KEY");
  const modelAvailable = mode === "mock" || mode === "groq" && Boolean(groqKey);
  const runningModel = mode === "mock" ? "local-mock" : modelAvailable ? model : "disabled";
  const { data: id, error: startError } = await caller.rpc("board_start_turn", {
    p_version: version, p_section: section, p_ordinal: body.ordinal, p_selection: selection,
    p_question: question, p_model: runningModel, p_prompt: promptVersion,
  });
  if (startError) {
    const status = startError.code === "42501" ? 403 : startError.code === "P0001" ? 429 : 400;
    return json({ message: startError.message }, status);
  }
  async function finish(result: object) {
    const { data: saved, error: saveError } = await writer.rpc("board_finish_turn", {
      p_id: id, p_actor: actorId, p_response: result,
    });
    if (saveError) return json({ message: "The response could not be retained." }, 503);
    if (!saved) return json({ message: "Board access changed. Reopen the workspace." }, 403);
    return json({ id });
  }
  const note = (state: string, answer: string) => finish({ state, answer, citations: [] });
  const scope = questionScope(question);
  if (scope === "private_records") {
    return note("out_of_scope", "I cannot access private Board concerns or confidential personnel records. I can explain what the proposal says about access.");
  }
  if (!modelAvailable) return note("disabled", "Your question was saved. Board AI is disabled.");
  const { data: sourceRows, error: sourceError } = await caller.from("board_source_passages")
    .select("ordinal,section_id,heading,page,first_line,body").eq("version_id", version).order("ordinal");
  if (sourceError) return note("unavailable", "The source could not be loaded.");
  const corpus: Passage[] = sourceRows.filter((row) =>
    row.page >= 4 && row.section_id !== "contents" && !row.section_id.startsWith("part-")
  );
  if (!corpus.some((row) => row.ordinal === body.ordinal && row.section_id === section)) {
    return note("unavailable", "The selected source could not be read.");
  }
  if (scope === "external_status") {
    const answer = "This proposal review copy does not establish an official filing, adoption, or effective date. Check the filed Articles and signed adoption record.";
    for (const passage of corpus) {
      if (passage.section_id !== "adoption-record") continue;
      const blankDate = passage.body.match(/^Effective date:[ \t]*_{3,}[ \t]*$/im)?.[0].trim();
      if (blankDate) {
        return finish({
          ...validateAnswer(JSON.stringify({
            answer: "The effective-date field is blank. " + answer,
            citations: [{ ordinal: passage.ordinal, quote: blankDate }],
          }), [passage]),
          state: "needs_source",
          sourceOrdinals: [passage.ordinal],
        });
      }
    }
    return note("needs_source", answer);
  }
  const named = namedSections(question);
  const missingSections = named.filter((id) => !corpus.some((row) => row.section_id === id));
  const order = choosePassages(corpus, section, question, body.ordinal, Boolean(selection));
  if (!order.length) return note("needs_source", "A named section is missing from this proposal version. Check its number or supply the additional source.");
  const primary = corpus.filter((row) => order.includes(row.ordinal));
  const references = namedSections(primary.map((row) => row.body).join("\n"));
  const crossLinks = corpus.filter((row) => references.includes(row.section_id) && !order.includes(row.ordinal))
    .filter((row, index, all) => all.findIndex((other) => other.section_id === row.section_id) === index)
    .slice(0, Math.max(0, 8 - order.length)).map((row) => row.ordinal);
  const passages = budgetPassages(corpus, [...order, ...crossLinks]);
  if (!passages.some((row) => row.ordinal === order[0])) return json({ message: "Source access changed. Reopen the Board workspace." }, 403);
  let result;
  try {
    const boundary = answerExplicitBoundary(question, passages);
    if (boundary) {
      return finish({ ...boundary, state: "answered", sourceOrdinals: passages.map((row) => row.ordinal) });
    }
    if (mode === "mock") {
      const source = passages[0];
      const quote = source.body.slice(0, 180).trim();
      result = {
        ...validateAnswer(JSON.stringify({
          answer: "Local test response. The citation demonstrates the reader link.",
          citations: quote.length >= 12 ? [{ ordinal: source.ordinal, quote }] : [],
        }), passages),
        state: "mock",
      };
    } else {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: "Bearer " + groqKey, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(22_000),
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: JSON.stringify({
              question, proposalVersion: version, openSection: section,
              selection: named.length ? "" : selection, passages, missingSections,
            }) },
          ],
          response_format: { type: "json_object" },
          max_completion_tokens: 2200,
          temperature: 0,
        }),
      });
      if (response.status === 429) {
        const wait = Math.ceil(Number(response.headers.get("Retry-After")));
        const guidance = Number.isFinite(wait) && wait > 0
          ? `Try again in about ${wait} seconds.`
          : "Wait before resubmitting.";
        result = { state: "rate_limited", answer: "Groq is busy. " + guidance, citations: [] };
      } else {
        if (!response.ok) throw new Error("Model request failed");
        const payload = await response.json();
        result = {
          ...validateAnswer(payload.choices?.[0]?.message?.content, passages),
          state: "answered",
          usage: {
            input: payload.usage?.prompt_tokens,
            output: payload.usage?.completion_tokens,
          },
        };
      }
    }
  } catch {
    result = {
      state: "unavailable",
      answer: "A source-checked reply wasn’t available. Try again or ask a human reviewer.",
      citations: [],
    };
  }
  return finish({ ...result, sourceOrdinals: passages.map((row) => row.ordinal) });
});
