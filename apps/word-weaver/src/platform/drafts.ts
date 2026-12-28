import {
  rememberDraft,
  recalledDraft,
  forgetDraft,
  registerDraft,
} from "./draft-registry";
import { useEffect, useRef, useState } from "react";
import { api, rpc, AppError } from "./api";
import { useSession } from "./session";
import type { Draft } from "./types";
export type LocalDraft = {
  title: string;
  content: string;
  promptId: string | null;
  revision: number;
  updatedAt: string;
  requestId: string;
  dirty: boolean;
};
export function readLocalDraft(
  storage: Pick<Storage, "getItem">,
  key: string,
): LocalDraft | null {
  try {
    const value = JSON.parse(storage.getItem(key) || "null");
    if (
      !value ||
      typeof value.content !== "string" ||
      typeof value.title !== "string" ||
      typeof value.requestId !== "string" ||
      !Number.isInteger(value.revision) ||
      !Number.isFinite(Date.parse(value.updatedAt))
    )
      return null;
    if (Date.now() - Date.parse(value.updatedAt) > 30 * 86400000) return null;
    return value;
  } catch {
    return null;
  }
}
export function draftDiffers(
  a: Pick<LocalDraft, "content" | "title" | "promptId">,
  b: Pick<LocalDraft, "content" | "title" | "promptId">,
) {
  return (
    a.content !== b.content || a.title !== b.title || a.promptId !== b.promptId
  );
}
const fromServer = (draft: Draft): LocalDraft => ({
  title: draft.title,
  content: draft.content,
  promptId: draft.prompt_id,
  revision: draft.revision,
  updatedAt: draft.updated_at,
  requestId: crypto.randomUUID(),
  dirty: false,
});
export function useDraft(
  kind: "start" | "continue",
  scope: string,
  initialPrompt: string | null = null,
) {
  const { profile } = useSession();
  const key = `ww:draft:${profile!.id}:${kind}:${scope}`;
  const [draft, setDraft] = useState<LocalDraft>({
    title: "",
    content: "",
    promptId: initialPrompt,
    revision: 0,
    updatedAt: new Date().toISOString(),
    requestId: crypto.randomUUID(),
    dirty: false,
  });
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Loading your draft…");
  const [conflict, setConflict] = useState(false);
  const [retry, setRetry] = useState(0);
  const current = useRef(draft);
  current.current = draft;
  const stopped = useRef(false);
  const pending = useRef<Promise<void> | null>(null);
  const conflictRef = useRef(false);
  conflictRef.current = conflict;
  const persist = (value: LocalDraft) => {
    rememberDraft(key, { ...value, kind, scope });
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      setStatus(
        "Device storage is unavailable. Keep this window open and download a copy.",
      );
      return false;
    }
  };
  useEffect(() => {
    let active = true;
    stopped.current = false;
    const local =
      (() => {
        try {
          return readLocalDraft(localStorage, key);
        } catch {
          return null;
        }
      })() || recalledDraft(key);
    if (local) {
      setDraft(local);
      current.current = local;
    }
    api
      .draft(kind, scope)
      .then((remote) => {
        if (!active) return;
        if (remote) {
          const saved = fromServer(remote);
          if (
            local?.dirty &&
            draftDiffers(local, saved) &&
            local.revision !== remote.revision
          ) {
            setConflict(true);
            setStatus(
              "A different saved draft exists. Choose which version to keep.",
            );
          } else if (local?.dirty) {
            setDraft({ ...local, revision: remote.revision });
            setStatus("Recovered draft from this device.");
          } else {
            setDraft(saved);
            persist(saved);
            setStatus("Draft restored.");
          }
        } else
          setStatus(
            local?.dirty
              ? "Recovered draft from this device."
              : "Your draft saves automatically.",
          );
      })
      .catch(() => {
        if (active)
          setStatus(
            "Offline. Your draft is saved on this device; reconnect to sync.",
          );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    const changed = (event: StorageEvent) => {
      if (event.key === key && event.newValue) {
        const external = readLocalDraft({ getItem: () => event.newValue }, key);
        if (external && draftDiffers(current.current, external)) {
          setConflict(true);
          setStatus(
            "This draft changed in another window. Choose which version to keep.",
          );
        }
      }
    };
    const online = () => setRetry((value) => value + 1);
    window.addEventListener("storage", changed);
    window.addEventListener("online", online);
    return () => {
      active = false;
      stopped.current = true;
      window.removeEventListener("storage", changed);
      window.removeEventListener("online", online);
    };
  }, [key, kind, scope]);
  const saveNow = async () => {
    if (pending.current) await pending.current;
    if (stopped.current || !current.current.dirty) return;
    if (conflictRef.current)
      throw new Error("Resolve the draft conflict before submitting.");
    const snapshot = current.current;
    setStatus("Saving…");
    const task = (async () => {
      try {
        const saved = await rpc<Draft>("draft_save", {
          p_kind: kind,
          p_scope: scope,
          p_title: snapshot.title,
          p_content: snapshot.content,
          p_prompt: snapshot.promptId,
          p_revision: snapshot.revision,
        });
        if (stopped.current) return;
        const next = {
          ...current.current,
          revision: saved.revision,
          dirty: draftDiffers(current.current, snapshot),
        };
        current.current = next;
        setDraft(next);
        persist(next);
        setStatus(
          next.dirty ? "Saving your latest changes…" : "Saved to your account.",
        );
      } catch (error) {
        if (!stopped.current) {
          if (error instanceof AppError && error.code === "40001") {
            setConflict(true);
            setStatus("A newer saved draft exists. Your text is still here.");
          } else
            setStatus(
              "Not synced. Your draft is saved on this device. Reconnect and retry.",
            );
        }
        throw error;
      }
    })();
    pending.current = task;
    try {
      await task;
    } finally {
      pending.current = null;
    }
  };
  useEffect(() => {
    if (!ready || !draft.dirty || conflict || stopped.current) return;
    const timer = setTimeout(() => {
      saveNow().catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [draft, ready, conflict, retry]);
  useEffect(() => {
    const prevent = (event: BeforeUnloadEvent) => {
      if (current.current.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, []);
  const change = (
    patch: Partial<Pick<LocalDraft, "title" | "content" | "promptId">>,
  ) => {
    const next = {
      ...current.current,
      ...patch,
      dirty: true,
      updatedAt: new Date().toISOString(),
    };
    current.current = next;
    setDraft(next);
    if (persist(next)) setStatus("Saved on this device. Syncing…");
  };
  const resolveConflict = async (keepLocal: boolean) => {
    const remote = await api.draft(kind, scope);
    const next = keepLocal
      ? { ...current.current, revision: remote?.revision ?? 0, dirty: true }
      : remote
        ? fromServer(remote)
        : {
            ...current.current,
            title: "",
            content: "",
            revision: 0,
            dirty: false,
          };
    current.current = next;
    setDraft(next);
    persist(next);
    conflictRef.current = false;
    setConflict(false);
    setRetry((value) => value + 1);
    setStatus(
      keepLocal ? "Saving your chosen draft…" : "Saved draft restored.",
    );
  };
  const flushRef = useRef(saveNow);
  flushRef.current = saveNow;
  useEffect(() => registerDraft(key, () => flushRef.current()), [key]);
  const clear = () => {
    forgetDraft(key);
    stopped.current = true;
    try {
      localStorage.removeItem(key);
    } catch {
      /* The submitted cloud draft was removed transactionally. */
    }
  };
  return {
    draft,
    ready,
    status,
    conflict,
    change,
    saveNow,
    resolveConflict,
    clear,
    retry: () => setRetry((value) => value + 1),
  };
}
