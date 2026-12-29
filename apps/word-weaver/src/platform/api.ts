import type { BrowseOptions } from "./categories";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { portalMode } from "./portal-config";
import type {
  BrowsePage,
  BrowseActivity,
  BrowseStory,
  Profile,
  Home,
  ClassroomDetail,
  ActivityDetail,
  StoryDetail,
  ReviewItem,
  Metrics,
  Report,
  Library,
  Standard,
  Draft,
} from "./types";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
let validUrl = false;
try {
  const parsed = new URL(url || "");
  validUrl =
    parsed.protocol === "https:" ||
    (parsed.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(parsed.hostname));
} catch {
  /* Setup view handles missing or invalid configuration. */
}
export const configured =
  validUrl &&
  Boolean(
    url &&
    key &&
    !url.includes("your-project") &&
    key !== "your_publishable_key",
  );
export const client: SupabaseClient | null = configured
  ? createClient(url!, key!, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        ...(portalMode
          ? {
              storage: window.sessionStorage,
              storageKey: "ww-zion-v1",
              detectSessionInUrl: false,
            }
          : {}),
      },
    })
  : null;
export function requireClient() {
  if (!client)
    throw new Error("Connect a Supabase project to use your classroom.");
  return client;
}
export class AppError extends Error {
  constructor(
    message: string,
    public code = "",
  ) {
    super(message);
  }
}
export function errorMessage(error: unknown): string {
  if (error instanceof AppError && error.code === "40001") return error.message;
  if (
    error instanceof Error &&
    /failed to fetch|network request/i.test(error.message)
  )
    return "We couldn’t reach your writing space. Reconnect and try again; saved drafts stay on this device.";
  if (error instanceof Error) return error.message;
  return "Something went wrong. Your writing is safe. Please try again.";
}
export async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await requireClient().rpc(`ww_${name}`, args);
  if (error) throw new AppError(error.message, error.code);
  return data as T;
}
async function withImages<
  T extends {
    preview_image_path?: string | null;
    preview_image_url?: string | null;
  },
>(activities: T[]): Promise<T[]> {
  const paths = [
    ...new Set(
      activities.flatMap((activity) =>
        activity.preview_image_path ? [activity.preview_image_path] : [],
      ),
    ),
  ];
  if (!paths.length) return activities;
  // One authorized Storage request for the desk, rather than one per card.
  // Images are optional: a missing file or storage outage must not hide writing.
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const signed = await Promise.race([
      requireClient()
        .storage.from("writing-media")
        .createSignedUrls(paths, 3600),
      new Promise<null>((resolve) => {
        timeout = setTimeout(() => resolve(null), 3000);
      }),
    ]);
    if (!signed || signed.error || !signed.data) return activities;
    const urls = new Map(
      signed.data
        .filter((image) => image.path && image.signedUrl && !image.error)
        .map((image) => [image.path, image.signedUrl]),
    );
    return activities.map((activity) => ({
      ...activity,
      preview_image_url: activity.preview_image_path
        ? (urls.get(activity.preview_image_path) ?? null)
        : null,
    }));
  } catch {
    return activities;
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}
async function browse<T>(options: BrowseOptions) {
  return rpc<BrowsePage<T>>("browse", {
    p_scope: options.scope,
    p_kind: options.kind,
    p_genre: options.genre || null,
    p_sort: options.sort || "newest",
    p_class: options.classId || null,
    p_cursor: options.cursor || null,
  });
}
export const api = {
  home: async (includeImages = true) => {
    const home = await rpc<Home>("home");
    if (includeImages === false) return home;
    const activities = await withImages(home.activities);
    return activities === home.activities ? home : { ...home, activities };
  },
  browseActivities: async (options: BrowseOptions) => {
    const page = await browse<BrowseActivity>({
      ...options,
      kind: "activities",
    });
    return options.scope === "desk"
      ? { ...page, items: await withImages(page.items) }
      : page;
  },
  browseStories: (options: BrowseOptions) =>
    browse<BrowseStory>({ ...options, kind: "stories" }),
  profile: async () => {
    const auth = await requireClient().auth.getUser();
    if (auth.error) throw auth.error;
    const { data, error } = await requireClient()
      .from("ww_profiles")
      .select("*")
      .eq("id", auth.data.user!.id)
      .single();
    if (error) throw error;
    return data as Profile;
  },
  classroom: (id: string) => rpc<ClassroomDetail>("classroom", { p_class: id }),
  activity: (id: string, before?: string, beforeId?: string) =>
    rpc<ActivityDetail>("activity", {
      p_activity: id,
      p_before: before ?? null,
      p_before_id: beforeId ?? null,
    }),
  story: (id: string, after = 0) =>
    rpc<StoryDetail>("story", { p_thread: id, p_after: after }),
  reviews: (id: string, all = false, after?: string, afterId?: string) =>
    rpc<ReviewItem[]>("review_queue", {
      p_class: id,
      p_all: all,
      p_after: after ?? null,
      p_after_id: afterId ?? null,
    }),
  metrics: (id: string, since: string | null) =>
    rpc<Metrics>("metrics", { p_class: id, p_since: since }),
  reports: (id: string) => rpc<Report[]>("reports", { p_class: id }),
  library: (before?: string, beforeId?: string) =>
    rpc<Library>("public_library", {
      p_before: before ?? null,
      p_before_id: beforeId ?? null,
    }),
  standards: async () => {
    const { data, error } = await requireClient()
      .from("ww_standards")
      .select("*")
      .order("code")
      .limit(500);
    if (error) throw error;
    return data as Standard[];
  },
  draft: (kind: string, scope: string) =>
    rpc<Draft | null>("draft_read", { p_kind: kind, p_scope: scope }),
  async student(action: string, payload: Record<string, unknown>) {
    const { data, error } = await requireClient().functions.invoke(
      "student-auth",
      { body: { action, ...payload } },
    );
    if (error) {
      const context = error.context;
      if (context instanceof Response) {
        const body = await context.json().catch(() => ({}));
        throw new Error(
          body.error || "Unable to complete sign-in. Please try again.",
        );
      }
      throw error;
    }
    if (data?.session) {
      const result = await requireClient().auth.setSession(data.session);
      if (result.error) throw result.error;
    }
    return data;
  },
  async ai<T>(action: string, payload: Record<string, unknown>): Promise<T> {
    const { data, error } = await requireClient().functions.invoke(
      "writing-ai",
      { body: { action, ...payload } },
    );
    if (error) {
      if (error.context instanceof Response) {
        const body = await error.context.json().catch(() => ({}));
        throw new Error(
          body.error ||
            "Writing assistant is unavailable. You can keep writing and submit without it.",
        );
      }
      throw error;
    }
    return data as T;
  },
};
