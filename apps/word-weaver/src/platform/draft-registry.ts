// Keep recoverable copies across in-app navigation even when device storage is disabled.
export type PendingDraft = {
  kind: string;
  scope: string;
  title: string;
  content: string;
  promptId: string | null;
  revision: number;
  dirty: boolean;
  requestId: string;
  updatedAt: string;
};
const memory = new Map<string, PendingDraft>();
const active = new Map<string, () => Promise<void>>();
export const rememberDraft = (key: string, draft: PendingDraft) =>
  memory.set(key, draft);
export const recalledDraft = (key: string) => memory.get(key);
export const forgetDraft = (key: string) => {
  memory.delete(key);
  active.delete(key);
};
export const accountDrafts = (user: string) =>
  [...memory.entries()].filter(([key]) => key.startsWith(`ww:draft:${user}:`));
export function registerDraft(key: string, flush: () => Promise<void>) {
  active.set(key, flush);
  return () => {
    active.delete(key);
  };
}
export async function flushDrafts() {
  for (const flush of active.values()) await flush();
}
export function clearAccountDrafts(user: string) {
  for (const [key] of accountDrafts(user)) forgetDraft(key);
}

if (typeof window !== "undefined")
  window.addEventListener("beforeunload", (event) => {
    if ([...memory.values()].some((draft) => draft.dirty)) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
