import { createClient } from "npm:@supabase/supabase-js@2";

const site = new URL(Deno.env.get("PORTAL_SITE_URL") || "https://zionoutschool.com");
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const server = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

const allowedOrigins = new Set([site.origin, "https://zionoutschool.com", "https://www.zionoutschool.com"]);
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  if (origin && !allowedOrigins.has(origin)) return new Response(null, { status: 403 });

  const headers = {
    ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
  const json = (body: object, status = 200) => Response.json(body, { headers, status });
  if (request.method === "OPTIONS") return new Response(null, { headers, status: 204 });
  if (request.method !== "POST") return json({ message: "Method not allowed." }, 405);

  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return json({ message: "Sign in as an administrator first." }, 401);
  const { data: { user }, error: authError } = await server.auth.getUser(token);
  if (authError || !user) return json({ message: "Sign in again to continue." }, 401);

  const { data: actor, error: actorError } = await server.from("portal_users").select("role, active")
    .eq("id", user.id).maybeSingle();
  if (actorError) return json({ message: "Administrator access could not be checked." }, 503);
  if (actor?.role !== "admin" || !actor.active) return json({ message: "Administrator access is required." }, 403);

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const pupil = body?.student;
  if (typeof pupil !== "string" || !uuid.test(pupil) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ message: "Select a student and enter their individual email." }, 400);
  }
  const args = { actor: user.id, pupil, address: email };
  const { data: check, error: preflight } = await server.rpc("zion_study_invitation", args);
  if (preflight || !check) {
    return json({ message: preflight?.code === "22023" ? preflight.message : "The student link could not be verified." }, 409);
  }
  if (check.confirmed) {
    return check.linked ? json({ message: "Already activated. Use the password reset page if needed." })
      : json({ message: "An existing account uses this email. Check it with the school before linking." }, 409);
  }
  if (check.linked && body?.resend !== true) return json({ message: "Invitation pending. Choose Resend to send it again." }, 409);
  const { data, error } = await server.auth.admin.inviteUserByEmail(email, {
    redirectTo: new URL("/student-portal", site).href,
  });
  if (error || !data.user || (check.account && data.user.id !== check.account)) {
    return json({ message: error?.status === 429 ? "Invitation limit reached. Please wait before retrying."
      : "Could not verify delivery. Review the roster and address before retrying." }, 409);
  }
  const { error: linkError } = await server.rpc("zion_study_invitation", { ...args, account_id: data.user.id });
  if (linkError) return json({ message: "Invitation sent but access was not confirmed. Ask an administrator to check the link." }, 409);
  return json({ message: "Invitation sent. Access begins after email confirmation." });
});
