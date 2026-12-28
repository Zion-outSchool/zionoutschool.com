import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { portalKey, portalUrl } from "./portal-config";

export const school = () => createClient(portalUrl, portalKey, {
  auth: { storage: window.sessionStorage, storageKey: "zion-study-v1",
    persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
export function connectPortal(writing: SupabaseClient, failed: (error: Error) => void, verified: () => void = () => {}) {
  const portal = school();
  let stopped = false, pending: Promise<void> | null = null;
  let hadSchoolSession = false;
  const synchronize = () => {
    if (pending) return pending;
    pending = (async () => {
      const source = await portal.auth.getSession();
      if (stopped) return;
      if (source.error) throw source.error;
      if (!source.data.session) {
        await writing.auth.signOut({ scope: "local" });
        if (hadSchoolSession) throw new Error("Your school session ended. Return to the student portal to sign in.");
        return;
      }
      const current = await writing.auth.getSession();
      const response = await writing.functions.invoke("portal-auth", {
        body: { portalToken: source.data.session.access_token,
          ...(current.data.session ? { writingToken: current.data.session.access_token } : {}) },
      });
      if (stopped) return;
      if (response.error) {
        let message = "We couldn’t verify your school access. Your drafts stay saved; reconnect and reload.";
        try { message = (await response.error.context.json()).error || message; } catch { /* Generic safe message. */ }
        // A previous account's session must never survive a portal identity switch.
        await writing.auth.signOut({ scope: "local" });
        throw new Error(message);
      }
      if (response.data.userId !== source.data.session.user.id) {
        await writing.auth.signOut({ scope: "local" });
        throw new Error("Your school identity changed. Reopen Word Weaver from the student portal.");
      }
      if (response.data.session) {
        const signed = await writing.auth.setSession(response.data.session);
        if (signed.error) throw signed.error;
      }
      if (!stopped) { hadSchoolSession = true; verified(); }
    })().finally(() => { pending = null; });
    return pending;
  };
  const refresh = () => { if (!stopped) void synchronize().catch(failed); };
  const visible = () => { if (document.visibilityState === "visible") refresh(); };
  const initial = synchronize();
  const timer = window.setInterval(refresh, 30000);
  document.addEventListener("visibilitychange", visible);
  window.addEventListener("online", refresh);
  return { ready: initial, stop() {
    stopped = true; window.clearInterval(timer);
    document.removeEventListener("visibilitychange", visible);
    window.removeEventListener("online", refresh);
    portal.auth.stopAutoRefresh();
  } };
}
export async function leavePortal() {
  const portal = school();
  try {
    const result = await portal.auth.signOut({ scope: "local" });
    if (result.error) throw result.error;
  } finally { portal.auth.stopAutoRefresh(); }
}
