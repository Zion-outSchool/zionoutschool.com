import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, client, rpc } from "./api";
import {
  flushDrafts,
  accountDrafts,
  clearAccountDrafts,
} from "./draft-registry";
import type { Profile } from "./types";
import { portalMode } from "./portal-config";
import { connectPortal, leavePortal } from "./portal-session";

const Context = createContext<{
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  error: unknown;
  logout: () => Promise<void>;
}>({
  session: null,
  profile: null,
  loading: true,
  error: null,
  logout: async () => {},
});
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<unknown>(null);
  const cache = useQueryClient();
  const identity = useRef<string | null>(null);
  const stopBridge = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }
    try {
      localStorage.removeItem("student_session");
      localStorage.removeItem("student_user");
    } catch {
      /* Legacy values are never trusted by this application. */
    }
    let active = true;
    let portalReady = !portalMode;
    const bridge = portalMode ? connectPortal(client, (error) => {
      if (active) { cache.clear(); setSession(null); setAuthError(error); }
    }, () => {
      if (!active) return;
      portalReady = true;
      void client!.auth.getSession().then(({ data }) => {
        if (!active) return;
        const nextId = data.session?.user.id ?? null;
        if (identity.current !== nextId) cache.clear();
        identity.current = nextId;
        setSession(data.session); setAuthError(null); setLoading(false);
        void cache.invalidateQueries({ queryKey: ["profile", nextId] });
      });
    }) : null;
    stopBridge.current = bridge?.stop ?? null;
    (bridge?.ready ?? Promise.resolve())
      .then(() => { portalReady = true; return client!.auth.getSession(); })
      .then(({ data, error }) => {
        if (active) {
          identity.current = data.session?.user.id ?? null;
          setSession(data.session);
          setAuthError(error);
          setLoading(false);
        }
      })
      .catch((error) => {
        if (active) {
          setAuthError(error);
          setLoading(false);
        }
      });
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      if (!portalReady || !active) return;
      const nextId = next?.user.id ?? null;
      if (identity.current !== nextId) {
        cache.clear();
        identity.current = nextId;
      }
      setSession(next);
      setLoading(false);
    });
    return () => {
      active = false;
      bridge?.stop();
      data.subscription.unsubscribe();
    };
  }, []);
  const profile = useQuery({
    queryKey: ["profile", session?.user.id],
    queryFn: api.profile,
    enabled: !!session,
    staleTime: 60000,
    retry: 1,
  });
  const logout = async () => {
    const id = session?.user.id;
    // Do not discard an unsynced draft on a shared device merely because sign-out failed.
    await flushDrafts();
    let keys: string[] = [];
    try {
      keys = Object.keys(localStorage);
    } catch {
      /* Active memory drafts are still flushed. */
    }
    if (id) {
      const saved = new Map(accountDrafts(id));
      for (const key of keys) {
        if (key.startsWith(`ww:edit:${id}:`))
          throw new Error(
            "Save or discard your saved revisions before signing out.",
          );
        if (!key.startsWith(`ww:draft:${id}:`)) continue;
        try {
          const draft = JSON.parse(localStorage.getItem(key) || "null");
          if (draft?.dirty) {
            const parts = key.split(":");
            saved.set(key, { ...draft, kind: parts[3], scope: parts[4] });
          }
        } catch {
          /* A malformed cache is never used as authentication. */
        }
      }
      for (const draft of saved.values())
        if (draft.dirty) {
          try {
            await rpc("draft_save", {
              p_kind: draft.kind,
              p_scope: draft.scope,
              p_title: draft.title,
              p_content: draft.content,
              p_prompt: draft.promptId,
              p_revision: draft.revision,
            });
          } catch {
            throw new Error(
              "A draft is not synced. Reconnect or resolve its conflict before signing out; your writing is still on this device.",
            );
          }
        }
    }
    if (portalMode) { await leavePortal(); stopBridge.current?.(); }
    const result = await client?.auth.signOut({ scope: "local" });
    if (result?.error) throw result.error;
    if (id) {
      for (const key of keys)
        if (key.startsWith(`ww:draft:${id}:`)) localStorage.removeItem(key);
      clearAccountDrafts(id);
    }
    setSession(null);
    cache.clear();
  };
  return (
    <Context.Provider
      value={{
        session,
        profile: profile.data ?? null,
        loading: loading || (!!session && profile.isPending),
        error: authError || (!profile.data ? profile.error : null),
        logout,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useSession = () => useContext(Context);
