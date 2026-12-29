import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Activity } from "../../src/platform/types";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), sign: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: mocks.rpc,
    storage: { from: () => ({ createSignedUrls: mocks.sign }) },
  }),
}));
import { ActivityCard } from "../../src/platform/ActivityCard";
const activity: Activity = {
  id: "activity",
  owner_id: "teacher",
  class_id: "class",
  title: "The hidden garden",
  description: "Write the next scene.",
  genre: "Adventure",
  status: "active",
  audience: "class",
  min_words: 20,
  max_words: 200,
  version: 1,
  deadline: null,
  created_at: "2026-12-28",
};
beforeEach(() => {
  vi.clearAllMocks();
});
it("shows the uploaded illustration without changing the activity link", () => {
  render(
    <MemoryRouter>
      <ActivityCard
        activity={{
          ...activity,
          preview_image_url: "https://images.test/garden.png",
        }}
      />
    </MemoryRouter>,
  );
  const image = screen.getByRole("img", {
    name: "Writing prompt illustration for The hidden garden",
  });
  expect(image.getAttribute("src")).toBe("https://images.test/garden.png");
  expect(image.getAttribute("loading")).toBe("lazy");
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    "/activities/activity",
  );
});
it("keeps the existing illustration for an activity without an uploaded image", () => {
  render(
    <MemoryRouter>
      <ActivityCard activity={activity} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.getByRole("heading", { name: activity.title })).toBeTruthy();
});
it("falls back for a broken image and recovers when a refreshed signed URL arrives", () => {
  const { rerender } = render(
    <MemoryRouter>
      <ActivityCard
        activity={{
          ...activity,
          preview_image_url: "https://images.test/expired",
        }}
      />
    </MemoryRouter>,
  );
  fireEvent.error(screen.getByRole("img"));
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.getByRole("link")).toBeTruthy();
  rerender(
    <MemoryRouter>
      <ActivityCard
        activity={{
          ...activity,
          preview_image_url: "https://images.test/refreshed",
        }}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole("img").getAttribute("src")).toBe(
    "https://images.test/refreshed",
  );
});
async function loadApi() {
  vi.resetModules();
  vi.stubEnv("VITE_SUPABASE_URL", "https://writing.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  return (await import("../../src/platform/api")).api;
}
it("signs unique preview paths in one batch and ignores individually missing files", async () => {
  const home = {
    profile: { id: "writer" },
    classes: [],
    activities: [
      { ...activity, preview_image_path: "teacher/garden.png" },
      { ...activity, id: "shared", preview_image_path: "teacher/garden.png" },
      { ...activity, id: "missing", preview_image_path: "teacher/missing.png" },
    ],
  };
  mocks.rpc.mockResolvedValue({ data: home, error: null });
  mocks.sign.mockResolvedValue({
    data: [
      {
        path: "teacher/garden.png",
        signedUrl: "https://images.test/signed",
        error: null,
      },
      { path: "teacher/missing.png", signedUrl: "", error: "not found" },
    ],
    error: null,
  });
  const api = await loadApi(),
    result = await api.home();
  expect(mocks.sign).toHaveBeenCalledOnce();
  expect(mocks.sign).toHaveBeenCalledWith(
    ["teacher/garden.png", "teacher/missing.png"],
    3600,
  );
  expect(result.activities.map((x) => x.preview_image_url)).toEqual([
    "https://images.test/signed",
    "https://images.test/signed",
    null,
  ]);
});
it("never blocks the writing desk when image signing is unavailable", async () => {
  const home = {
    profile: { id: "writer" },
    classes: [],
    activities: [{ ...activity, preview_image_path: "teacher/garden.png" }],
  };
  mocks.rpc.mockResolvedValue({ data: home, error: null });
  mocks.sign.mockRejectedValue(new Error("Offline"));
  const api = await loadApi();
  expect(await api.home()).toBe(home);
});
it("keeps activities available when Storage returns an access error", async () => {
  const home = {
    profile: { id: "writer" },
    classes: [],
    activities: [{ ...activity, preview_image_path: "teacher/garden.png" }],
  };
  mocks.rpc.mockResolvedValue({ data: home, error: null });
  mocks.sign.mockResolvedValue({
    data: null,
    error: { message: "Storage unavailable" },
  });
  const api = await loadApi();
  expect(await api.home()).toBe(home);
});
it("does not call Storage when the desk has no uploaded images", async () => {
  const home = {
    profile: { id: "writer" },
    classes: [],
    activities: [activity],
  };
  mocks.rpc.mockResolvedValue({ data: home, error: null });
  const api = await loadApi();
  expect(await api.home()).toBe(home);
  expect(mocks.sign).not.toHaveBeenCalled();
});
it("opens the desk even when optional image signing never responds", async () => {
  const home = {
    profile: { id: "writer" },
    classes: [],
    activities: [{ ...activity, preview_image_path: "teacher/garden.png" }],
  };
  mocks.rpc.mockResolvedValue({ data: home, error: null });
  mocks.sign.mockReturnValue(new Promise(() => {}));
  const api = await loadApi();
  vi.useFakeTimers();
  try {
    const pending = api.home();
    await vi.advanceTimersByTimeAsync(3000);
    expect(await pending).toBe(home);
  } finally {
    vi.useRealTimers();
  }
});
