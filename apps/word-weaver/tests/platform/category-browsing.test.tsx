import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { BrowseOptions } from "../../src/platform/categories";
const mocks = vi.hoisted(() => ({ activities: vi.fn(), stories: vi.fn() }));
vi.mock("../../src/platform/api", () => ({
  api: {
    browseActivities: mocks.activities,
    browseStories: mocks.stories,
    home: async () => ({ classes: [], activities: [] }),
  },
  rpc: vi.fn(),
  requireClient: vi.fn(),
  errorMessage: (error: unknown) =>
    error instanceof Error ? error.message : "Try again.",
}));
vi.mock("../../src/platform/session", () => ({
  useSession: () => ({
    profile: { id: "teacher", role: "teacher", display_name: "Morgan Reed" },
  }),
}));
import { LibraryPage } from "../../src/platform/Community";
import { Home } from "../../src/platform/Home";
const cursor = { score: 2, date: "2026-12-01", id: "story-1" };
const activity = {
  id: "a1",
  title: "A stage in space",
  description: "Write together",
  genre: "Drama",
  status: "active",
  min_words: 20,
  max_words: 300,
  created_at: "2026-12-01",
  engagement_count: 4,
};
const story = {
  id: "s1",
  title: "The final scene",
  genre: "Drama",
  total_words: 200,
  engagement_count: 4,
  updated_at: "2026-12-01",
};
const page = (items: unknown[], next: typeof cursor | null = null) => ({
  items,
  next_cursor: next,
  categories: ["Drama", "Science fiction", "Fable"],
});
function Location() {
  return <output aria-label="Current location">{useLocation().search}</output>;
}
function view(path = "/library", desk = false) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        {desk ? <Home /> : <LibraryPage />}
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.activities.mockImplementation(async (options: BrowseOptions) =>
    page(!options.genre || options.genre === "Drama" ? [activity] : []),
  );
  mocks.stories.mockImplementation(async (options: BrowseOptions) =>
    page(!options.genre || options.genre === "Drama" ? [story] : []),
  );
});
it("offers every new category and combines the category filter with engagement sorting for both shelf sections", async () => {
  view();
  await screen.findByRole("heading", { name: story.title });
  for (const name of [
    "Poetry",
    "Personal narrative / memoir",
    "Fables, myths, and folktales",
    "Informative / explanatory writing",
    "Opinion / persuasive writing",
    "Biography / autobiography",
  ])
    expect(screen.getByRole("option", { name, exact: true })).toBeTruthy();
  await userEvent.selectOptions(screen.getByLabelText("Category"), "Drama");
  await userEvent.selectOptions(screen.getByLabelText("Sort by"), "engaged");
  await waitFor(() =>
    expect(mocks.stories).toHaveBeenLastCalledWith(
      expect.objectContaining({
        scope: "shelf",
        genre: "Drama",
        sort: "engaged",
        cursor: null,
      }),
    ),
  );
  expect(mocks.activities).toHaveBeenLastCalledWith(
    expect.objectContaining({
      scope: "shelf",
      genre: "Drama",
      sort: "engaged",
      cursor: null,
    }),
  );
  expect(screen.getByRole("heading", { name: story.title })).toBeTruthy();
  expect(screen.getByLabelText("Current location").textContent).toContain(
    "category=Drama",
  );
  expect(screen.getByLabelText("Current location").textContent).toContain(
    "sort=engaged",
  );
});
it("starts a fresh page on category change and can return to All categories", async () => {
  mocks.stories.mockImplementation(async (options: BrowseOptions) =>
    options.genre
      ? page([])
      : options.cursor
        ? page([{ ...story, id: "s2", title: "The next story" }])
        : page([story], cursor),
  );
  view();
  await userEvent.click(
    await screen.findByRole("button", { name: "More stories" }),
  );
  await screen.findByRole("heading", { name: "The next story" });
  expect(mocks.stories).toHaveBeenLastCalledWith(
    expect.objectContaining({ cursor }),
  );
  await userEvent.selectOptions(
    screen.getByLabelText("Category"),
    "Science fiction",
  );
  await screen.findByText("No published science fiction stories yet");
  expect(screen.queryByRole("heading", { name: story.title })).toBeNull();
  expect(mocks.stories).toHaveBeenLastCalledWith(
    expect.objectContaining({ genre: "Science fiction", cursor: null }),
  );
  await userEvent.selectOptions(screen.getByLabelText("Category"), "");
  await screen.findByRole("heading", { name: story.title });
});
it("preserves the classroom selection and applies filters to the writing desk", async () => {
  view("/?class=class-1&category=Drama&sort=engaged", true);
  await screen.findByRole("heading", { name: activity.title });
  expect(mocks.activities).toHaveBeenLastCalledWith(
    expect.objectContaining({
      scope: "desk",
      classId: "class-1",
      genre: "Drama",
      sort: "engaged",
    }),
  );
  await userEvent.selectOptions(screen.getByLabelText("Category"), "Poetry");
  await screen.findByText("No poetry activities yet");
  expect(screen.getByLabelText("Current location").textContent).toContain(
    "class=class-1",
  );
  expect(mocks.activities).toHaveBeenLastCalledWith(
    expect.objectContaining({
      classId: "class-1",
      genre: "Poetry",
      sort: "engaged",
      cursor: null,
    }),
  );
});
it("keeps loaded stories visible when the next page fails and allows retry", async () => {
  mocks.stories
    .mockResolvedValueOnce(page([story], cursor))
    .mockRejectedValueOnce(new Error("Connection interrupted"))
    .mockResolvedValue(
      page([{ ...story, id: "s2", title: "Recovered story" }]),
    );
  view();
  await userEvent.click(
    await screen.findByRole("button", { name: "More stories" }),
  );
  await screen.findByText("Connection interrupted");
  expect(screen.getByRole("heading", { name: story.title })).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: /Try again/i }));
  await screen.findByRole("heading", { name: "Recovered story" });
});
it("includes historical custom categories returned by the server", async () => {
  view();
  await screen.findByRole("option", { name: "Fable", exact: true });
  await userEvent.selectOptions(screen.getByLabelText("Category"), "Fable");
  await waitFor(() =>
    expect(mocks.activities).toHaveBeenLastCalledWith(
      expect.objectContaining({ genre: "Fable" }),
    ),
  );
});
