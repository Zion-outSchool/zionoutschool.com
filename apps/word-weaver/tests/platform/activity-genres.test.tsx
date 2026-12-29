import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Activity } from "../../src/platform/types";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), activity: vi.fn() }));
vi.mock("../../src/platform/api", () => ({
  rpc: mocks.rpc,
  api: {
    home: async () => ({
      classes: [{ id: "class-1", name: "Writing workshop", archived: false }],
    }),
    classroom: async () => ({ students: [] }),
    standards: async () => [],
    activity: mocks.activity,
  },
  requireClient: vi.fn(),
  errorMessage: (error: unknown) =>
    error instanceof Error ? error.message : "Please try again.",
}));
vi.mock("../../src/platform/session", () => ({
  useSession: () => ({ profile: { id: "teacher-1", role: "teacher" } }),
}));
import { NewActivity, ActivityPage } from "../../src/platform/Activities";
const activity: Activity = {
  id: "activity-1",
  owner_id: "teacher-1",
  class_id: "class-1",
  title: "The missing scene",
  description: "Write a scene together.",
  genre: "Adventure",
  status: "active",
  audience: "class",
  min_words: 20,
  max_words: 200,
  version: 1,
  deadline: null,
  created_at: "2026-12-28",
};
function view(path: string) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/activities/new" element={<NewActivity />} />
          <Route path="/activities/:id" element={<ActivityPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  mocks.rpc.mockResolvedValue("activity-1");
  mocks.activity.mockResolvedValue({
    activity,
    prompts: [],
    threads: [],
    standards: [],
  });
});
it("creates a Drama assignment through the existing save endpoint", async () => {
  view("/activities/new?class=class-1");
  await screen.findByRole(
    "option",
    { name: "Writing workshop" },
    { timeout: 3000 },
  );
  for (const name of [
    "Poetry",
    "Personal narrative / memoir",
    "Fables, myths, and folktales",
    "Informative / explanatory writing",
    "Opinion / persuasive writing",
    "Biography / autobiography",
  ])
    expect(screen.getByRole("option", { name, exact: true })).toBeTruthy();
  await userEvent.type(
    screen.getByLabelText("Activity title"),
    "A scene for two voices",
  );
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Genre" }),
    "Drama",
  );
  await userEvent.type(
    screen.getByLabelText("Prompt 1"),
    "Two characters arrive with different versions of the same letter.",
  );
  await userEvent.click(
    screen.getByRole("button", { name: /Open this activity/ }),
  );
  await waitFor(() =>
    expect(mocks.rpc).toHaveBeenCalledWith(
      "activity_save",
      expect.objectContaining({
        p_id: null,
        p_data: expect.objectContaining({ genre: "Drama" }),
      }),
    ),
  );
});
it("lets a teacher change an existing assignment to Drama without losing its version", async () => {
  view("/activities/activity-1");
  await userEvent.click(
    await screen.findByRole("button", { name: "Activity settings" }),
  );
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Genre" }),
    "Drama",
  );
  await userEvent.click(screen.getByRole("button", { name: "Save activity" }));
  await waitFor(() =>
    expect(mocks.rpc).toHaveBeenCalledWith(
      "activity_save",
      expect.objectContaining({
        p_id: "activity-1",
        p_data: expect.objectContaining({ genre: "Drama", version: 1 }),
      }),
    ),
  );
});
it("preserves an existing custom category when settings are opened", async () => {
  mocks.activity.mockResolvedValue({
    activity: { ...activity, genre: "Fable" },
    prompts: [],
    threads: [],
    standards: [],
  });
  view("/activities/activity-1");
  await userEvent.click(
    await screen.findByRole("button", { name: "Activity settings" }),
  );
  expect(
    (screen.getByRole("combobox", { name: "Genre" }) as HTMLSelectElement)
      .value,
  ).toBe("Fable");
});
