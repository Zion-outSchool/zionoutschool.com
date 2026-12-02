import { createClient } from "npm:@supabase/supabase-js@2";
import { answerExplicitBoundary, briefPassages, briefSystemPrompt, budgetPassages, choosePassages, isOperative, isSynopsisRequest, namedPart, namedSections, type Passage, promptVersion, questionScope, refersToOpenContext, systemPrompt, validateAnswer } from "./review.ts";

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
const sourceFields = "ordinal,section_id,heading,page,first_line,body,part_id,node_id,content_kind";

function askProvider(groqKey: string, prompt: string, context: object) {
  return fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + groqKey, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(22_000),
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: JSON.stringify(context) },
      ],
      response_format: { type: "json_object" }, max_completion_tokens: 2200, temperature: 0,
    }),
  });
}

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
  const [metadata, dependencies] = await Promise.all([
    caller.from("board_source_versions").select("title,version_label,source_kind,source_status,document_key,scope")
      .eq("id", version).maybeSingle(),
    caller.from("board_source_dependencies").select("dependency_key,label,note,linked_version_id").eq("version_id", version),
  ]);
  if (metadata.error || dependencies.error || !metadata.data) {
    return note("unavailable", "The source could not be loaded.");
  }
  const summaryKey = "school-bylaws-tldr";
  if (metadata.data.source_kind !== "school_bylaws" && metadata.data.document_key !== summaryKey) {
    return note("out_of_scope", "Open the School Bylaws or TLDR to ask the Board Guide a question.");
  }
  let related = dependencies.data;
  let answerSource = metadata.data;
  let answerVersion = version;
  const named = namedSections(question);
  const explicit = named.length > 0 || Boolean(namedPart(question));
  const aboutOpen = !explicit && refersToOpenContext(question, Boolean(selection));
  const summaryId = metadata.data.document_key === summaryKey ? version :
    related.find((record) => record.dependency_key === "tldr")?.linked_version_id;
  if (scope === "proposal" && summaryId && isSynopsisRequest(question, Boolean(selection))) {
    const [brief, registry] = await Promise.all([
      caller.from("board_source_passages").select(sourceFields)
        .eq("version_id", summaryId).eq("content_kind", "explanation").order("ordinal").limit(4),
      caller.from("board_source_versions").select("id,title,source_kind,source_status,document_key")
        .eq("id", summaryId).eq("scope", "school").maybeSingle(),
    ]);
    if (brief.error || registry.error || registry.data?.document_key !== summaryKey ||
      registry.data.source_kind !== "explanation" || registry.data.source_status !== "explanatory") {
      return note("unavailable", "The explanatory TLDR could not be opened.");
    }
    const excerpts = briefPassages(brief.data);
    if (!excerpts.length) return note("unavailable", "The explanatory TLDR is unavailable.");
    const label = "Explanatory synopsis from Bylaws in brief (TLDR). Use the governing text for decisions and verify any referenced Articles or Network materials.";
    const fallback = () => finish({
      state: "needs_source", answer: label + " The short synopsis was unavailable. Open the TLDR to read it.",
      citations: [{ version: summaryId, ordinal: excerpts[0].ordinal, section: excerpts[0].section_id,
        page: excerpts[0].page, firstLine: excerpts[0].first_line, lastLine: excerpts[0].first_line,
        quote: excerpts[0].body.split("\n")[0] }],
      sourceVersion: summaryId, sourceOrdinals: excerpts.map((row) => row.ordinal),
    });
    try {
      const payload = mode === "mock"
        ? { choices: [{ message: { content: JSON.stringify({ answer: "Local test synopsis.",
          citations: [{ ordinal: excerpts[0].ordinal, quote: excerpts[0].body.split("\n")[0] }] }) } }] }
        : await askProvider(groqKey!, briefSystemPrompt, {
          question, source: registry.data, excerpts,
        }).then(async (response) => {
          if (!response.ok) throw new Error("Synopsis request failed");
          return await response.json();
        });
      const result = validateAnswer(payload.choices?.[0]?.message?.content, excerpts, true);
      if (!result.citations.length) return fallback();
      return finish({
        state: mode === "mock" ? "mock" : "synopsis",
        answer: label + "\n\n" + result.answer,
        citations: result.citations.map((citation: object) => ({ ...citation, version: summaryId })),
        sourceVersion: summaryId, sourceOrdinals: excerpts.map((row) => row.ordinal),
        usage: { input: payload.usage?.prompt_tokens, output: payload.usage?.completion_tokens },
      });
    } catch {
      return fallback();
    }
  }
  if (answerSource.document_key === summaryKey && !aboutOpen) {
    const linkedId = related.find((record) => record.dependency_key === "school-bylaws")?.linked_version_id;
    if (!linkedId) return note("governing_source", "Open the School bylaws under Related sources for the full rules.");
    const [school, schoolDependencies] = await Promise.all([
      caller.from("board_source_versions").select("title,version_label,source_kind,source_status,document_key,scope")
        .eq("id", linkedId).eq("scope", "school").maybeSingle(),
      caller.from("board_source_dependencies").select("dependency_key,label,note,linked_version_id").eq("version_id", linkedId),
    ]);
    if (school.error || schoolDependencies.error || school.data?.source_kind !== "school_bylaws") {
      return note("governing_source", "The governing School source could not be opened.");
    }
    answerSource = school.data;
    answerVersion = linkedId;
    related = schoolDependencies.data;
  }
  function finishCited<T extends { answer: string; citations: object[] }>(result: T, fields: object) {
    if (answerVersion === version) return finish({ ...result, ...fields });
    return finish({
      ...result, ...fields, sourceVersion: answerVersion,
      citations: result.citations.map((citation) => ({ ...citation, version: answerVersion })),
    });
  }
  const source = await caller.from("board_source_passages").select(sourceFields)
    .eq("version_id", answerVersion).order("ordinal");
  if (source.error) return note("unavailable", "The source could not be loaded.");
  const sourceRows: Passage[] = source.data;
  const anchor = answerVersion === version
    ? sourceRows.find((row) => row.ordinal === body.ordinal && row.section_id === section)
    : undefined;
  if (answerVersion === version && !anchor) {
    return note("unavailable", "The selected source could not be read.");
  }
  const resolveArticles = related.find((record) => record.dependency_key === "articles");
  if (!explicit && /\b(?:Schedule A|what (?:do|does) the (?:coordinated )?Articles (?:say|require))\b/i.test(question) && resolveArticles) {
    if (resolveArticles.linked_version_id) {
      return finish({
        state: "needs_source",
        answer: "Open the coordinated Articles for the doctrinal foundation and Schedule A. Check the applicable filed text and effective amendments.",
        relatedSource: resolveArticles.linked_version_id,
        citations: [],
      });
    }
    return note("needs_source", "The coordinated Articles, including the doctrinal foundation and Schedule A, are required for that question. Their text and filing status are unavailable here.");
  }
  if (scope === "external_status" || (!explicit && anchor?.section_id === "adoption-record" &&
    (aboutOpen || /\b(?:certification|adoption|nonadoption|adopted|effective|blank|empty field)\b/i.test(question)))) {
    const answer = "This copy does not establish an official filing, adoption, or effective date. A blank certification proves neither adoption nor nonadoption. Check separate verified evidence.";
    for (const passage of sourceRows) {
      if (passage.section_id !== "adoption-record") continue;
      const blankDate = passage.body.match(/^Effective date:[ \t]*_{3,}[ \t]*$/im)?.[0].trim();
      if (blankDate) {
        return finishCited(validateAnswer(JSON.stringify({
            answer: "The effective-date field is blank in this copy. " + answer,
            citations: [{ ordinal: passage.ordinal, quote: blankDate }],
          }), [passage], true), {
          state: "needs_source",
          sourceOrdinals: [passage.ordinal],
        });
      }
    }
    return note("needs_source", answer);
  }
  if (aboutOpen && anchor && !anchor.section_id.startsWith("part-")) {
    const contextual = anchor.content_kind === "reader_guide" && (selection || /\b(?:this (?:intro|summary|guide|paragraph)|highlighted|selected)\b/i.test(question));
    const explanations: Record<string, string> = {
      scripture: "This passage is guiding scripture. It does not grant a governance power or establish the Articles’ doctrinal terms.",
      printed_toc: "This is the printed table of contents. Its page numbers refer to the original PDF. Open the listed provision for its wording and scope.",
      front_matter: "This is front matter for the School document. The governing provisions and any separately verified Articles determine authority.",
      reader_guide: contextual ? "This is an explanatory reader guide. Read the operative provision and its cross-references for any governing rule." : "",
      explanation: "This document supplies explanatory context. Its text cannot override a governing instrument.",
    };
    const explanation = explanations[anchor.content_kind ?? ""];
    if (explanation) {
      const excerpt = anchor.body.length > 330 ? anchor.body.slice(0, 330).replace(/\s+\S*$/, "") : anchor.body;
      const quote = selection && selection.length <= 380 ? selection : excerpt.trim();
      if (quote.length < 12) return note("context_only", explanation);
      return finish({
        ...validateAnswer(JSON.stringify({ answer: explanation, citations: [{ ordinal: anchor.ordinal, quote }] }), [anchor], true),
        state: "context_only", sourceOrdinals: [anchor.ordinal],
      });
    }
  }
  const corpus = answerSource.source_kind === "explanation" ? [] : sourceRows.filter(isOperative);
  const missingSections = named.filter((id) => !corpus.some((row) => row.section_id === id));
  const order = choosePassages(corpus, anchor?.section_id ?? "", question, anchor?.ordinal,
    Boolean(selection && anchor && isOperative(anchor)));
  if (!order.length) {
    return note("needs_source", missingSections.some((id) => id.startsWith("C")) || namedPart(question) === "part-c"
      ? "The named Network provision is missing from this School instrument. Consult the separate Network bylaws and verified activation records."
      : explicit ? "A named section is missing from this proposal version. Check its number or supply the additional source."
      : "Name the section or describe the rule you want to find.");
  }
  const primary = corpus.filter((row) => order.includes(row.ordinal));
  const references = namedSections(primary.map((row) => row.body).join("\n"));
  const crossLinks = references.filter((id) => !primary.some((row) => row.section_id === id))
    .flatMap((id) => choosePassages(corpus, id, question + " " + id, undefined, true).find((ordinal) =>
      corpus.some((row) => row.ordinal === ordinal && row.section_id === id)) ?? [])
    .slice(0, 3);
  const passages = budgetPassages(corpus, [...new Set([...order.slice(0, 5), ...crossLinks, ...order.slice(5)])].slice(0, 8));
  if (!passages.some((row) => row.ordinal === order[0])) return json({ message: "Source access changed. Reopen the Board workspace." }, 403);
  let result;
  try {
    const boundary = answerExplicitBoundary(question, passages);
    if (boundary) {
      return finishCited(boundary, { state: "answered", sourceOrdinals: passages.map((row) => row.ordinal) });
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
      const response = await askProvider(groqKey!, systemPrompt, {
              question, proposalVersion: answerVersion, openSection: aboutOpen ? anchor?.section_id : undefined,
              source: answerSource,
              context: aboutOpen && anchor ? { part: anchor.part_id, node: anchor.node_id, ordinal: anchor.ordinal,
                page: anchor.page, firstLine: anchor.first_line, kind: anchor.content_kind } : undefined,
              dependencies: related,
              selection: explicit || !anchor || !isOperative(anchor) ? "" : selection, passages,
              missingSections: [...new Set([...missingSections, ...references.filter((id) =>
                !corpus.some((row) => row.section_id === id))])].slice(0, 20),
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
  return finishCited(result, { sourceOrdinals: passages.map((row) => row.ordinal) });
});
