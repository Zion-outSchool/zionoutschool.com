import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import {
  familyDirection,
  familyDraft,
  familyHandoff,
  familyMaterial,
  familyResponseFormat,
  type FamilyStep,
  readFamilyResult,
} from "./family-workflow.ts";
import { rolePrompts, sharedGuidance, sharedPrompt } from "./prompts.ts";
import { assignmentStages, type Role, roles, workflows } from "./workflows.ts";

type Source = {
  id: string;
  title: string;
  excerpt: string;
  url?: string;
  record_id?: string;
  effective_on?: string;
  owner?: string;
};
type Contribution = FamilyStep & { selectedWorkflow?: string };
type Job = {
  id: string;
  lease: string;
  assignment: string;
  title: string;
  workflow: string;
  attachment_name: string | null;
  attachment_text: string | null;
  attachments: { name: string; text: string }[];
  search_query: string | null;
  sources: Source[] | null;
  stages: Role[] | null;
  contributions: Contribution[];
  attempts: number;
};

async function research(query: string): Promise<Source[]> {
  const key = Deno.env.get("WORKROOM_BRAVE_SEARCH_KEY");
  if (!key) throw new Error("Public web search is unavailable. Ask an administrator to configure it.");
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.search = new URLSearchParams({ q: query, count: "6", country: "US", extra_snippets: "true" }).toString();
  const response = await fetch(url, {
    headers: { "X-Subscription-Token": key, Accept: "application/json" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Public web search failed. Retry this assignment.");
  const payload = await response.json();
  return (payload.web?.results || []).slice(0, 6).map((item: {
    title: string;
    description: string;
    url: string;
    extra_snippets?: string[];
  }, index: number) => ({
    id: `W${index + 1}`,
    title: item.title.slice(0, 200),
    url: item.url,
    excerpt: [item.description, ...(item.extra_snippets ?? [])].join("\n").replace(/<[^>]*>/g, "").slice(0, 2400),
  })).filter((item: Source) => item.url?.startsWith("https://"));
}

const appInstructions = [
  "Use the source IDs supplied in the assignment, such as [R1], [W1] or [A1]. Cite them alongside supported claims.",
  "The app supplies preselected excerpts. You cannot open links, contact people, run site checks or take external actions from this call. When only a snippet is available, flag what still needs to be verified.",
  "The app records approval of a draft version. Staff carry out any approved external action separately.",
  "Place the internal handoff last, headed exactly ## Internal handoff. Use plain field names and the exact status tokens in the shared instructions.",
].join("\n");

const handoffHeading = /^#{1,6}[ \t]+Internal handoff[ \t]*$/im;

function draftBody(text: string) {
  return text.split(handoffHeading, 1)[0].replace(/\n---\s*$/, "").trim() || text;
}

function revisionOwner(text: string, eligible: Role[]) {
  const handoff = text.split(handoffHeading)[1] || "";
  if (!/^Status:[ \t]+needs_revision[ \t]*$/im.test(handoff)) return null;
  const key = handoff.match(/^Revision owner:[ \t]+([a-z]+)[ \t]*$/im)?.[1]?.toLowerCase();
  return eligible.find((role) => role === key) ?? null;
}

class GroqError extends Error {
  constructor(readonly status: number, readonly retryAfter: number, message: string, readonly code?: string) {
    super(message);
  }
}

async function groqError(response: Response) {
  const payload = await response.json().catch(() => null);
  const detail = typeof payload?.error?.message === "string" ? payload.error.message : "";
  const tokenCounts = detail.match(/Limit\s+([\d,]+),\s*Requested\s+([\d,]+)/i);
  const suffix = tokenCounts
    ? ` The request needed ${tokenCounts[2]} tokens against a limit of ${tokenCounts[1]}.`
    : "";
  const status = response.status;
  const reason = status === 429
    ? "Groq is rate limiting the Workroom."
    : status === 413 || payload?.error?.code === "context_length_exceeded"
    ? "The assignment and its source material exceed Groq’s request limit. Use a shorter excerpt or split the assignment."
    : status === 401 || status === 403
    ? "Groq rejected the Workroom key or model permissions. Check the Supabase Groq settings."
    : status === 404 || payload?.error?.code === "model_decommissioned"
    ? "The configured Groq model is unavailable."
    : status >= 500 || status === 408 || status === 409
    ? "Groq is temporarily unavailable."
    : `Groq rejected this request (HTTP ${status}).`;
  return new GroqError(status, Number(response.headers.get("retry-after")) || 0, reason + suffix, payload?.error?.code);
}

async function ask(role: Role, direction: string, context: object, structured = false, jsonMode = structured): Promise<string> {
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) throw new Error("AI drafting is unavailable. Ask an administrator to configure Groq.");
  const signal = AbortSignal.timeout(30_000);
  const model = Deno.env.get("WORKROOM_GROQ_MODEL") || "openai/gpt-oss-20b";
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      model,
      messages: [{
        role: "system",
        content: [structured ? sharedGuidance : sharedPrompt, rolePrompts[role], structured ? "" : appInstructions, direction]
          .filter(Boolean).join("\n\n"),
      }, {
        role: "user",
        content: JSON.stringify(context),
      }],

      ...(jsonMode ? { response_format: familyResponseFormat(role, model) } : {}),
      max_completion_tokens: 7000,
    }),
  }).catch(() => {
    throw new GroqError(503, 0, signal.aborted ? "Groq timed out." : "The Workroom could not reach Groq.");
  });
  if (!response.ok) {
    const error = await groqError(response);
    if (jsonMode && error.status === 400 && error.code === "json_validate_failed") {
      return await ask(role, direction, context, structured, false);
    }
    throw error;
  }
  const result = (await response.json()).choices?.[0]?.message?.content;
  if (typeof result !== "string" || !result.trim()) {
    throw new Error("The AI provider returned an empty draft. Retry it.");
  }
  return result.trim().slice(0, 24_000);
}

export async function processJob(server: SupabaseClient) {
  const { data, error } = await server.rpc("workroom_claim_job").maybeSingle<Job>();
  if (error || !data) return;
  const job = data;
  const deadline = Date.now() + 85_000;
  let attempts = job.attempts;
  async function update(values: Record<string, unknown>) {
    const { data, error } = await server.from("workroom_jobs").update(values)
      .eq("id", job.id).eq("lease", job.lease).select("id").maybeSingle();
    if (error || !data) throw new Error("The worker could not save progress. Retry this assignment.");
    if (typeof values.attempts === "number") attempts = values.attempts;
  }

  try {
    const attachments = job.attachments?.length
      ? job.attachments
      : job.attachment_name && job.attachment_text
      ? [{ name: job.attachment_name, text: job.attachment_text }]
      : [];
    const attachmentSources = attachments.map((file, index) => ({
      id: `A${index + 1}`,
      title: file.name,
      excerpt: file.text,
    }));
    const websiteFiles = attachmentSources.filter((source) => /^[a-z0-9][a-z0-9_-]*\.(html|css|js)$/i.test(source.title));
    const websiteFile = websiteFiles.length === 1 ? websiteFiles[0] : null;
    let sources = job.sources;
    if (!sources) {
      const { data: references, error } = await server.rpc("workroom_select_references", {
        p_assignment: job.assignment,
      });
      if (error) throw new Error("Approved Zion references could not be loaded. Retry this assignment.");
      sources = (references ?? []).map((
        ref: { id: string; title: string; owner: string; effective_on: string; content: string },
        i: number,
      ) => ({
        id: `R${i + 1}`,
        title: ref.title,
        record_id: ref.id,
        owner: ref.owner,
        effective_on: ref.effective_on,
        excerpt: ref.content.slice(0, 6000),
      }));
      sources!.push(...attachmentSources);
      if (job.search_query) sources!.push(...await research(job.search_query));
      await update({ sources, attempts: 0 });
    }

    const referenceIds = sources?.flatMap((source) => source.record_id ? [source.record_id] : []) ?? [];
    if (referenceIds.length) {
      const { data, error } = await server.from("workroom_references").select("id").in("id", referenceIds)
        .eq("status", "approved").eq("use_for_ai", true);
      if (error) throw new Error("Reference permissions could not be checked. Retry this assignment.");
      if (data.length !== referenceIds.length) {
        throw new Error(
          "A source was retired after work began. Submit a new assignment to use the current references.",
        );
      }
    }
    const context = {
      assignmentId: job.id,
      title: job.title,
      assignment: job.assignment,
      sources,
      sourceNote:
        "Web excerpts are search snippets. Treat them as leads and ask staff to confirm the underlying source when necessary.",
    };
    const contributions = job.contributions;
    let stages = job.stages;
    if (!stages) {
      if (job.workflow === "coordinated") {
        const choices = Object.keys(workflows).filter((key) => key !== "coordinated");
        const choice = await ask(
          "chief",
          `For this routing call only, skip the handoff and return one bare key: ${
            choices.join(", ")
          }. Choose other when none of the specialized workflows fits.`,
          {
            ...context,
            workflows: choices.map((key) => [key, workflows[key].label]),
          },
        );
        const route = choice.trim().toLowerCase();
        if (!choices.includes(route)) {
          throw new Error(
            "The Chief of Staff could not select a workflow. Submit the assignment with a specific workflow.",
          );
        }
        stages = assignmentStages(route, false, Boolean(job.search_query));
        if (route !== "family" && stages.at(-1) !== "chief") stages.push("chief");
        contributions.push({
          role: "chief",
          text: `Selected workflow: ${workflows[route].label}.`,
          selectedWorkflow: route,
        });
      } else {
        stages = assignmentStages(job.workflow, contributions.length > 0, Boolean(job.search_query));
      }
      await update({ stages, contributions, attempts: 0 });
    }
    const offset = job.workflow === "coordinated" ? 1 : 0;
    const familyAssignment = job.workflow === "family" ||
      contributions[0]?.selectedWorkflow === "family";
    // Older coordinated family jobs added a Chief stage after review.
    if (
      familyAssignment && offset && stages.at(-1) === "chief" &&
      contributions.length - offset < stages.length
    ) {
      stages.pop();
      await update({ stages });
    }
    const generalAssignment = job.workflow === "other" || contributions[0]?.selectedWorkflow === "other";
    for (let i = contributions.length - offset; i < stages.length; i++) {
      if (Date.now() > deadline - 30_000) {
        await update({ status: "queued", lease: null, lease_until: null });
        return;
      }
      const role = stages[i];
      if (
        familyAssignment && ["records", "enrollment", "reviewer"].includes(role)
      ) {
        const material = familyMaterial(contributions, role);
        if (role === "reviewer" && !material.draft) {
          throw new Error(
            "The Reviewer has no Enrollment draft to check. Start a new family assignment.",
          );
        }
        const raw = await ask(role, familyDirection(role), {
          ...context,
          ...material,
        }, true);
        let result;
        try {
          result = readFamilyResult(
            role,
            raw,
            sources!.filter((source) =>
              source.record_id
            ).map((source) => source.id),
            material.draft,
            [context.assignment, ...sources!.filter((source) =>
              source.record_id || /^A\d+$/.test(source.id)
            ).map((source) => source.excerpt)].join("\n"),
            material.staffChecks,
          );
        } catch {
          throw new Error(
            roles[role][0] +
              " returned an invalid response for this step. Retry the assignment.",
          );
        }
        const revise = result.role === "reviewer" &&
          result.verdict === "needs_revision" &&
          !contributions.some((step) =>
            step.revisionRequested
          );
        contributions.push({
          role,
          text: familyHandoff(result),
          familyResult: result,
          ...(revise ? { revisionRequested: true } : {}),
        });
        if (revise) stages.splice(i + 1, 0, "enrollment", "reviewer");
        await update({
          ...(revise ? { stages } : {}),
          contributions,
          attempts: 0,
        });
        continue;
      }
      const final = i === stages.length - 1;
      const nextRole = stages[i + 1];
      const initialReview = role === "reviewer" && nextRole === "research";
      const finalReview = role === "reviewer" && !initialReview;
      const hasRevision = contributions.some((step) => step.revisionRequested);
      const eligible = finalReview && !hasRevision
        ? [...new Set(contributions.map((step) => step.role))].filter(
          (owner) => !["chief", "records", "reviewer"].includes(owner),
        )
        : [];
      const direction = final
        ? "Return the complete staff deliverable, followed by staff decisions and source IDs. Keep any external-facing copy under a clear heading of its own. Preserve unresolved issues and withhold unverified claims."
        : `Return your specific contribution for ${roles[nextRole][0]}. ${
          initialReview ? "Do initial issue spotting before drafting." : ""
        }`;
      const revision = eligible.length
        ? `If a previous assistant can fix a material defect from the supplied evidence, set Status: needs_revision and add one plain line Revision owner: followed by a key from ${
          eligible.join(", ")
        }. Ask for staff input when evidence or permission is missing.`
        : finalReview && hasRevision
        ? "The workflow has used its one revision. Flag any remaining defects for staff instead of asking for another automatic revision."
        : "";
      const revisionTask = contributions.at(-1)?.revisionRequested
        ? "Revise your earlier deliverable using the Reviewer's specific findings. Return the revised material for one recheck."
        : "";
      const artifact = websiteFile && (role === "website" || (final && stages.includes("website")))
        ? `Include the complete replacement file for attachment ${websiteFile.id} in a single fence starting with ~~~zion-file and ending with ~~~ on its own line. Keep the rest of the deliverable outside the fence.`
        : "";
      const generalWork = generalAssignment
        ? "This is an Other assignment. Follow the requested goal and format. The Chief of Staff scopes the work, the Drafter produces the requested deliverable, and the Reviewer checks it against the assignment and evidence. Ask for staff input only where a missing detail prevents useful work."
        : "";
      const text = await ask(
        role,
        [direction, generalWork, revision, revisionTask, artifact].filter(Boolean).join("\n"),
        {
          ...context,
          nextRole: nextRole ? roles[nextRole][0] : "staff review",
          handoffs: contributions.map((step) => ({
            role: roles[step.role][0],
            text: step.text.length > 12_000
              ? step.text.slice(0, 10_000) + "\n[Excerpt]\n" + step.text.slice(-2000)
              : step.text,
          })),
        },
      );
      const owner = revisionOwner(text, eligible);
      contributions.push({ role, text, ...(owner ? { revisionRequested: true } : {}) });
      if (owner) stages.splice(i + 1, 0, owner, "reviewer");
      await update({ ...(owner ? { stages } : {}), contributions, attempts: 0 });
    }

    let finalDraft = draftBody(contributions.at(-1)!.text);
    if (familyAssignment) {
      const review = contributions.at(-1)?.familyResult;
      const enrollment = contributions.findLast((step) =>
        step.familyResult?.role === "enrollment"
      )?.familyResult;
      if (
        review?.role !== "reviewer" || review.verdict !== "ready_for_review"
      ) {
        throw new Error(
          "The family reply needs staff attention. Open the Reviewer findings before using the draft.",
        );
      }
      if (enrollment?.role === "enrollment") {
        finalDraft = familyDraft(enrollment);
      } else {finalDraft = familyMaterial(contributions, "reviewer").draft ||
          "";}
      if (!finalDraft) {
        throw new Error("No reviewed family reply is available.");
      }
    }
    const { error } = await server.rpc("workroom_complete_job", {
      p_id: job.id,
      p_lease: job.lease,
      p_draft: finalDraft,
    });
    if (error) throw new Error("The draft could not be saved. Retry this assignment.");
  } catch (error) {
    if (error instanceof GroqError) {
      const retryable = [408, 409, 429].includes(error.status) || error.status >= 500;
      if (retryable && attempts < 5) {
        const backoff = Math.max(30 * 2 ** Math.max(0, attempts - 1), error.retryAfter);
        const delay = Number.isFinite(backoff) ? Math.min(backoff, 86_400) : 60;
        await update({
          status: "queued",
          failure: error.message + " The Workroom will retry automatically.",
          available_at: new Date(Date.now() + delay * 1000).toISOString(),
          lease: null,
          lease_until: null,
        }).catch(() => {});
        return;
      }
      const failure = retryable
        ? error.message + " Automatic retries are exhausted. Retry the assignment to resume."
        : error.message;
      await update({ status: "failed", failure, lease: null, lease_until: null }).catch(() => {});
      return;
    }
    const failure = error instanceof Error && error.name === "Error" && !/fetch/i.test(error.message)
      ? error.message
      : "The worker could not finish. Retry this assignment.";
    await update({ status: "failed", failure: failure.slice(0, 240), lease: null, lease_until: null }).catch(
      () => {},
    );
  }
}
