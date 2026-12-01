import { createClient } from "npm:@supabase/supabase-js@2";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { attachmentByteLimit, attachmentCountLimit, attachmentTextLimit, readAttachment } from "./attachments.ts";
import { processJob } from "./worker.ts";
import { assignmentStages, roles, workflows } from "./workflows.ts";

const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const server = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const origins = new Set([
  "https://zionoutschool.com",
  "https://www.zionoutschool.com",
  "https://dev.zionoutschool.com",
]);
if (Deno.env.get("PORTAL_SITE_URL")) origins.add(new URL(Deno.env.get("PORTAL_SITE_URL")!).origin);

const jobSummary = "id,title,workflow,created_at,status,current_version,created_by";
const jobDetail =
  `${jobSummary},assignment,search_query,attachment_name,attachment_names,sources,contributions,failure,available_at`;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const sha = (value: string) => createHash("sha256").update(value).digest("hex");
const equal = (left: string, right: string) =>
  timingSafeEqual(
    createHash("sha256").update(left).digest(),
    createHash("sha256").update(right).digest(),
  );

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let raw = "";
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > 4_300_000) {
      await reader.cancel();
      return null;
    }
    raw += decoder.decode(chunk.value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}

function field(value: unknown, max: number) {
  return typeof value === "string" && value.trim().length <= max && !value.includes("\0") ? value.trim() : "";
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  if (origin && !origins.has(origin)) return new Response(null, { status: 403 });
  const headers = {
    ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const json = (value: object, status = 200) => Response.json(value, { headers, status });
  const reject = (message: string, status: number) => json({ message }, status);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reject("Method not allowed.", 405);
  const unavailable = () => reject("The Workroom service could not complete this request. Try again.", 503);

  try {
    if (new URL(request.url).pathname.endsWith("/worker")) {
      const secret = Deno.env.get("WORKROOM_WORKER_SECRET");
      if (!secret || secret.length < 24 || !equal(request.headers.get("x-workroom-worker") || "", secret)) {
        return reject("Worker access is required.", 403);
      }
      if (Deno.env.get("WORKROOM_PASSWORD") && Deno.env.get("GROQ_API_KEY")) {
        const scheduled = await server.rpc("workroom_queue_schedules");
        if (scheduled.error) return unavailable();
        EdgeRuntime.waitUntil(processJob(server));
      }
      return json({ accepted: true }, 202);
    }

    const jwt = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!jwt) return reject("Sign in to the school portal first.", 401);
    const { data: { user }, error: authError } = await server.auth.getUser(jwt);
    if (authError || !user) return reject("Sign in to the school portal again.", 401);

    // Read the session ID only after Supabase Auth has verified the bearer token.
    const payload = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const portalSession = JSON.parse(atob(payload)).session_id;
    if (typeof portalSession !== "string" || !uuid.test(portalSession)) {
      return reject("Sign in to the school portal again.", 401);
    }

    const access = await server.rpc("workroom_portal_session", { p_admin: user.id, p_session: portalSession });
    if (access.error) return unavailable();
    if (access.data !== true) return reject("An active administrator session is required.", 403);

    const body = await readBody(request).catch(() => null);
    if (!body || typeof body.action !== "string") {
      return reject("The Workroom request is invalid or too large.", 400);
    }

    const password = Deno.env.get("WORKROOM_PASSWORD");
    if (!password || password.length < 16) {
      return reject("The secondary Workroom password has not been configured.", 503);
    }
    const passwordVersion = createHmac("sha256", serviceKey).update(password).digest("hex");
    if (body.action === "unlock") {
      const attempt = await server.rpc("workroom_reserve_attempt", { p_admin: user.id });
      if (attempt.error) return unavailable();
      if (!attempt.data) return reject("Too many attempts. Try again in 15 minutes.", 429);
      if (typeof body.password !== "string" || body.password.length > 1024 || !equal(body.password, password)) {
        return reject("The Workroom password is incorrect.", 403);
      }
      const sessionToken = crypto.randomUUID() + crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const result = await server.from("workroom_unlocks").insert({
        token_hash: sha(sessionToken),
        admin_id: user.id,
        portal_session: portalSession,
        password_version: passwordVersion,
        expires_at: expiresAt,
      });
      if (result.error) return unavailable();
      return json({ sessionToken, expiresAt });
    }

    const locked = () => reject("Unlock the Workroom to continue.", 423);
    if (typeof body.unlock !== "string" || body.unlock.length !== 72) return locked();
    const tokenHash = sha(body.unlock);
    const unlockQuery = server.from("workroom_unlocks").select("token_hash")
      .eq("token_hash", tokenHash).eq("admin_id", user.id).eq("portal_session", portalSession)
      .eq("password_version", passwordVersion).gt("expires_at", new Date().toISOString());
    const unlock = await unlockQuery.maybeSingle();
    if (unlock.error) return unavailable();
    if (!unlock.data) return locked();

    const id = typeof body.id === "string" && uuid.test(body.id) ? body.id : null;
    switch (body.action) {
      case "lock": {
        const { error } = await server.from("workroom_unlocks").delete().eq("token_hash", tokenHash);
        return error ? unavailable() : json({ ok: true });
      }
      case "list": {
        const start = Number.isSafeInteger(body.start) && body.start >= 0 && body.start < 1_000_000
          ? body.start
          : 0;
        const { data, error } = await server.from("workroom_jobs").select(jobSummary)
          .order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + 20);
        return error ? unavailable() : json({ jobs: data.slice(0, 20), more: data.length > 20, workflows, roles });
      }
      case "job": {
        if (!id) return reject("Select an assignment.", 400);
        const [job, versions] = await Promise.all([
          server.from("workroom_jobs").select(jobDetail).eq("id", id).maybeSingle(),
          server.from("workroom_revisions").select().eq("job_id", id).order("version", { ascending: false }),
        ]);
        if (job.error || versions.error) return unavailable();
        if (!job.data) return reject("This assignment was not found.", 404);
        const ids = [
          ...new Set(
            [job.data.created_by, ...versions.data.flatMap((v) => [v.created_by, v.approved_by])].filter(Boolean),
          ),
        ];
        const admins = await server.from("portal_users").select("id,display_name").in("id", ids);
        if (admins.error) return unavailable();
        return json({
          job: job.data,
          versions: versions.data,
          admins: Object.fromEntries(admins.data.map((admin) => [admin.id, admin.display_name])),
        });
      }
      case "attachment": {
        if (!id) return reject("Select an assignment.", 400);
        const number = body.attachmentNumber ?? 1;
        if (!Number.isInteger(number) || number < 1 || number > attachmentCountLimit) {
          return reject("Select an attachment.", 400);
        }
        const { data, error: readError } = await server.from("workroom_jobs").select(
          `file:attachments->${number - 1},attachment_name,attachment_data`,
        )
          .eq("id", id).maybeSingle<{
            file: { name: string; base64: string } | null;
            attachment_name: string | null;
            attachment_data: string | null;
          }>();
        if (readError) return unavailable();
        if (data?.file) return json({ name: data.file.name, base64: data.file.base64 });
        if (number === 1 && data?.attachment_name) {
          return json({ name: data.attachment_name, base64: data.attachment_data });
        }
        return reject("This attachment was not found.", 404);
      }
      case "submit": {
        const title = field(body.title, 160);
        const assignment = field(body.assignment, 12000);
        const searchQuery = field(body.searchQuery, 600);
        if (
          !id || !title || !assignment || !Object.hasOwn(workflows, body.workflow) || body.consent !== true ||
          (body.searchQuery && !searchQuery) || searchQuery.split(/\s+/).length > 75
        ) {
          return reject(
            "Enter a title, assignment, and workflow. Confirm that the material may be sent to Groq.",
            400,
          );
        }
        if (!Deno.env.get("GROQ_API_KEY")) {
          return reject("AI drafting is unavailable until Groq is configured.", 503);
        }
        if (searchQuery && !Deno.env.get("WORKROOM_BRAVE_SEARCH_KEY")) {
          return reject("Public search is unavailable until its API key is configured.", 503);
        }
        const legacyUpload = body.files === undefined && Boolean(body.file);
        const files = legacyUpload ? [body.file] : body.files ?? [];
        if (!Array.isArray(files) || files.length > attachmentCountLimit) {
          return reject(`Select up to ${attachmentCountLimit} attachments.`, 400);
        }
        const attachments: { name: string; text: string; base64: string }[] = [];
        let remainingBytes = attachmentByteLimit;
        let remainingText = attachmentTextLimit;
        for (const file of files) {
          const name = field(file?.name, 240);
          if (!name || typeof file?.base64 !== "string") {
            return reject("An attachment could not be read.", 400);
          }
          try {
            const { text, byteLength } = await readAttachment(name, file.base64, remainingBytes, remainingText);
            remainingBytes -= byteLength;
            remainingText -= text.length;
            attachments.push({ name, text, base64: file.base64 });
          } catch {
            return reject(
              `Could not use “${name}”. Choose readable PDF, DOCX or text files totaling up to 3 MB and 32,000 extracted characters. Each PDF needs selectable text and may have up to 40 pages.`,
              400,
            );
          }
        }
        const { data, error: saveError } = await server.from("workroom_jobs").upsert({
          id,
          title,
          assignment,
          workflow: body.workflow,
          search_query: searchQuery || null,
          created_by: user.id,
          ...(body.workflow === "family" && body.includeRecords === true
            ? { stages: assignmentStages("family", false, Boolean(searchQuery), true) }
            : {}),
          ...(legacyUpload
            ? {
              attachment_name: attachments[0].name,
              attachment_text: attachments[0].text,
              attachment_data: attachments[0].base64,
            }
            : { attachments }),
        }, { onConflict: "id", ignoreDuplicates: true }).select("id").maybeSingle();
        if (saveError) return unavailable();
        if (!data) {
          const existing = await server.from("workroom_jobs").select("id").eq("id", id).eq("created_by", user.id)
            .maybeSingle();
          if (existing.error) return unavailable();
          if (!existing.data) {
            return reject("This assignment ID already exists. Reload the workroom and submit again.", 409);
          }
        }
        EdgeRuntime.waitUntil(processJob(server));
        return json({ id }, 202);
      }
      case "retry": {
        if (!id) return reject("Select an assignment.", 400);
        const { data, error: retryError } = await server.from("workroom_jobs").update({
          status: "queued",
          attempts: 0,
          failure: null,
          available_at: new Date().toISOString(),
        })
          .eq("id", id).eq("status", "failed").select("id").maybeSingle();
        if (retryError) return unavailable();
        if (!data) return reject("This assignment has already changed. Reopen it.", 409);
        EdgeRuntime.waitUntil(processJob(server));
        return json({ ok: true }, 202);
      }
      case "cancel-job": {
        if (!id) return reject("Select an assignment.", 400);
        const { data, error } = await server.from("workroom_jobs").update({
          status: "canceled",
          failure: null,
          lease: null,
          lease_until: null,
        }).eq("id", id).in("status", ["queued", "running"]).select("id").maybeSingle();
        if (error) return unavailable();
        return data ? json({ ok: true }) : reject("This assignment is no longer in the queue. Reopen it.", 409);
      }
      case "delete-job": {
        if (!id || body.confirm !== true) return reject("Confirm permanent deletion of this assignment.", 400);
        const { error } = await server.from("workroom_jobs").delete().eq("id", id);
        return error ? unavailable() : json({ ok: true });
      }
      case "save":
      case "approve": {
        const draft = body.action === "save" ? field(body.draft, 50000) : null;
        if (
          !id || !Number.isInteger(body.version) || body.version < 1 || body.version > 2147483647 || draft === ""
        ) {
          return reject("Select an assignment version and enter draft text to save.", 400);
        }
        const { data, error: reviewError } = await server.rpc("workroom_review_job", {
          p_id: id,
          p_version: body.version,
          p_admin: user.id,
          p_draft: draft,
        });
        if (reviewError) return unavailable();
        return data
          ? json({ ok: true })
          : reject("This version has changed. Reopen the assignment before saving or approving.", 409);
      }
      case "references": {
        const query = field(body.query, 120);
        const start = Number.isSafeInteger(body.start) && body.start >= 0 && body.start < 1_000_000
          ? body.start
          : 0;
        const { data, error } = await server.rpc("workroom_list_references", { p_query: query, p_start: start });
        return error ? unavailable() : json({ references: data.slice(0, 20), more: data.length > 20 });
      }
      case "reference": {
        const title = field(body.title, 160);
        const content = field(body.content, 24000);
        const owner = field(body.owner, 160);
        const category = field(body.category, 100);
        const date = field(body.date, 10);
        if (
          !title || !content || !owner || !category || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date
        ) {
          return reject("Enter a title, reference text, category, owner and valid effective date.", 400);
        }
        const { error } = await server.from("workroom_references").insert({
          title,
          content,
          owner,
          category,
          effective_on: date,
          use_for_ai: body.useForAi === true,
          created_by: user.id,
        });
        return error ? unavailable() : json({ ok: true }, 201);
      }
      case "reference-status": {
        if (!id || !["approved", "retired"].includes(body.status)) {
          return reject("Select a reference to approve or retire.", 400);
        }
        const values = body.status === "approved"
          ? { status: "approved", approved_by: user.id, approved_at: new Date().toISOString() }
          : { status: "retired" };
        const { data, error: updateError } = await server.from("workroom_references").update(values).eq("id", id)
          .in("status", body.status === "approved" ? ["draft"] : ["draft", "approved"]).select("id").maybeSingle();
        if (updateError) return unavailable();
        return data ? json({ ok: true }) : reject("This reference has already changed. Reload the library.", 409);
      }
      case "schedules": {
        const { data, error } = await server.from("workroom_schedules")
          .select("id,title,workflow,interval_days,next_at,created_by")
          .eq("active", true).order("next_at").limit(100);
        return error ? unavailable() : json({ schedules: data });
      }
      case "schedule": {
        const title = field(body.title, 160);
        const assignment = field(body.assignment, 12000);
        const when = typeof body.firstRun === "string" && body.firstRun.length < 50
          ? Date.parse(body.firstRun)
          : NaN;
        if (
          !id || !title || !assignment || !Object.hasOwn(workflows, body.workflow) || body.consent !== true ||
          ![1, 7].includes(body.intervalDays) || !Number.isFinite(when) || when < Date.now() ||
          when > Date.now() + 90 * 86400_000
        ) {
          return reject(
            "Choose a workflow, daily or weekly recurrence, and a first run within 90 days. Confirm approval to use Groq.",
            400,
          );
        }
        if (!Deno.env.get("WORKROOM_WORKER_SECRET") || !Deno.env.get("GROQ_API_KEY")) {
          return reject(
            "Recurring assignments are unavailable until the background worker and Groq are configured.",
            503,
          );
        }
        const { error } = await server.from("workroom_schedules").upsert({
          id,
          title,
          assignment,
          workflow: body.workflow,
          interval_days: body.intervalDays,
          next_at: new Date(when).toISOString(),
          created_by: user.id,
        }, { onConflict: "id", ignoreDuplicates: true });
        return error ? unavailable() : json({ ok: true }, 201);
      }
      case "cancel-schedule": {
        if (!id) return reject("Select a schedule.", 400);
        const { error } = await server.from("workroom_schedules").update({ active: false }).eq("id", id);
        return error ? unavailable() : json({ ok: true });
      }
      default:
        return reject("Unknown Workroom request.", 400);
    }
  } catch {
    return unavailable();
  }
});
