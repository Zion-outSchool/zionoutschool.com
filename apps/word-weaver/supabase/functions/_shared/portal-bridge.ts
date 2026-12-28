import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { clients, HttpError, quota } from "./http.ts";

export const PORTAL_PROJECT = "zwoivkqmnriwtokpbmdo";
const PORTAL_URL = `https://${PORTAL_PROJECT}.supabase.co`;
// Public portal key, already shipped by student/school.js. Never a service key.
const PORTAL_KEY = "sb_publishable_Phy4E8oKXWHcIfJZnDhxAA_DXEAyZ5g";
const inputSchema = z.object({
  portalToken: z.string().min(20).max(12000),
  writingToken: z.string().min(20).max(12000).optional(),
});
const identitySchema = z.object({
  id: z.string().uuid(), name: z.string().min(1).max(300),
  role: z.enum(["student", "teacher"]), session_id: z.string().uuid(),
});
// Extract only after the token has been verified by the appropriate Auth server.
export function sessionId(verifiedToken: string): string {
  try {
    const payload = verifiedToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return z.string().uuid().parse(JSON.parse(atob(payload)).session_id);
  } catch { throw new HttpError(401, "A current school session is required."); }
}
export async function portalBridge(body: Record<string, unknown>) {
  const input = inputSchema.safeParse(body);
  if (!input.success) throw new HttpError(400, "Open Word Weaver from your student portal.");
  const { portalToken, writingToken } = input.data;
  const source = createClient(PORTAL_URL, PORTAL_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${portalToken}` },
      fetch: (url, init = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) }) },
  });
  const verified = await source.auth.getUser(portalToken);
  if (verified.error || !verified.data.user)
    throw new HttpError(401, "Sign in to the student portal again.");
  const uid = verified.data.user.id;
  const { admin, user } = clients();
  await quota(admin, `portal:${uid}`, 30, 60);
  const sourceIdentity = await source.rpc("zion_word_weaver_identity");
  if (sourceIdentity.error) {
    console.error(JSON.stringify({ stage: "school-identity", code: sourceIdentity.error.code, status: sourceIdentity.status }));
    if (sourceIdentity.error.code === "42501") {
      await admin.rpc("ww_portal_revoke", { p_user: uid, p_portal_session: sessionId(portalToken) });
      throw new HttpError(403, "Your portal access is paused or this session ended. Return to the student portal.");
    }
    throw new HttpError(503, "The school could not verify access. Your saved writing is safe; try again shortly.");
  }
  const parsed = identitySchema.safeParse(sourceIdentity.data);
  if (!parsed.success || parsed.data.id !== uid || parsed.data.session_id !== sessionId(portalToken))
    throw new HttpError(403, "The portal identity could not be verified.");
  const identity = parsed.data;
  let target = await admin.auth.admin.getUserById(uid);
  if (!target.data.user) {
    if (target.error && target.error.status !== 404)
      throw new HttpError(503, "Unable to open your writing account. Please retry.");
    target = await admin.auth.admin.createUser({
      id: uid, email: `${uid}@portal.wordweaver.invalid`, email_confirm: true,
      app_metadata: { portal_project: PORTAL_PROJECT, role: identity.role },
      user_metadata: { display_name: identity.name.slice(0, 80) },
    });
    // Concurrent first opens converge on the same immutable source UUID.
    if (!target.data.user) target = await admin.auth.admin.getUserById(uid);
  }
  const account = target.data.user;
  if (!account || account.app_metadata.portal_project !== PORTAL_PROJECT
      || account.email !== `${uid}@portal.wordweaver.invalid`)
    throw new HttpError(409, "This identity needs an administrator’s review. No existing account was replaced.");
  if (account.app_metadata.role !== identity.role) {
    const changed = await admin.auth.admin.updateUserById(uid, {
      app_metadata: { ...account.app_metadata, role: identity.role },
    });
    if (changed.error) throw new HttpError(503, "Could not refresh your school permissions.");
  }
  let accessToken: string | undefined;
  let session: { access_token: string; refresh_token: string } | null = null;
  if (writingToken) {
    const existing = await user.auth.getUser(writingToken);
    if (!existing.error && existing.data.user?.id === uid
        && existing.data.user.app_metadata.portal_project === PORTAL_PROJECT)
      accessToken = writingToken;
  }
  if (!accessToken) {
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: account.email! });
    if (link.error || !link.data.properties.hashed_token)
      throw new HttpError(503, "Unable to start your writing session.");
    // Consume the one-time proof on the server. No email, URL token or password.
    const signed = await user.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "magiclink" });
    if (signed.error || !signed.data.session || signed.data.user?.id !== uid)
      throw new HttpError(503, "Unable to start your writing session. Please retry.");
    session = { access_token: signed.data.session.access_token, refresh_token: signed.data.session.refresh_token };
    accessToken = session.access_token;
  }
  const writingSession = sessionId(accessToken);
  const granted = await admin.rpc("ww_portal_access", {
    p_user: uid, p_writing_session: writingSession, p_portal_session: identity.session_id,
    p_role: identity.role, p_name: identity.name,
  });
  if (granted.error) throw new HttpError(503, "Could not confirm your writing permissions. Try opening Word Weaver again.");
  return { session, userId: uid, role: identity.role, leaseSeconds: 90 };
}
