import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { Composer, StoryPage } from "../../src/platform/Stories";
import { SignIn } from "../../src/platform/AuthPages";
import { ClassroomPage } from "../../src/platform/Classroom";
import { readLocalDraft, draftDiffers } from "../../src/platform/drafts";
import {
  responseText,
  feedbackSchema,
} from "../../supabase/functions/_shared/ai-contracts";
import type { Activity, Prompt } from "../../src/platform/types";
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  draft: vi.fn(),
  ai: vi.fn(),
  student: vi.fn(),
  story: vi.fn(),
  classroom: vi.fn(),
  reviews: vi.fn(),
  profile: { id: "student-1", display_name: "Avery", role: "student" },
  session: { user: { id: "student-1" } },
}));
vi.mock("../../src/platform/api", () => ({
  rpc: mocks.rpc,
  api: {
    draft: mocks.draft,
    ai: mocks.ai,
    student: mocks.student,
    story: mocks.story,
    classroom: mocks.classroom,
    reviews: mocks.reviews,
  },
  requireClient: () => ({ auth: { signInWithOAuth: vi.fn() } }),
  AppError: class extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
  errorMessage: (error: unknown) =>
    error instanceof Error ? error.message : "Please try again.",
}));
vi.mock("../../src/platform/session", () => ({
  useSession: () => ({
    profile: mocks.profile,
    session: mocks.session,
    loading: false,
    error: null,
  }),
}));
const activity: Activity = {
  version: 1,
  id: "activity-1",
  owner_id: "teacher",
  class_id: "class",
  title: "The Lost Door",
  description: "Write together",
  genre: "Mystery",
  status: "active",
  audience: "class",
  min_words: 2,
  max_words: 100,
  deadline: null,
  created_at: "2026-12-26",
};
const prompt: Prompt = {
  version: 1,
  id: "prompt-1",
  activity_id: activity.id,
  body: "A door appears behind a shelf.",
  image_path: null,
  word_bank: ["lantern"],
};
function wrapper(children: ReactNode, route = "/") {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  mocks.session = { user: { id: "student-1" } };
  mocks.rpc.mockReset();
  mocks.draft.mockReset();
  mocks.ai.mockReset();
  mocks.student.mockReset();
  mocks.draft.mockResolvedValue(null);
  mocks.rpc.mockImplementation(
    async (name: string, args: Record<string, unknown>) =>
      name === "draft_save"
        ? { ...args, revision: 1 }
        : name === "start_story"
          ? "story-1"
          : null,
  );
});

describe("writing experience", () => {
  it("AI failure leaves submission available and uses the atomic story endpoint", async () => {
    const user = userEvent.setup();
    const saved = vi.fn();
    mocks.ai.mockRejectedValue(new Error("Assistant unavailable."));
    wrapper(
      <Composer activity={activity} prompts={[prompt]} onSaved={saved} />,
    );
    await screen.findByLabelText("Story title");
    await user.type(screen.getByLabelText("Story title"), "A strange door");
    await user.type(
      screen.getByLabelText("Your opening"),
      "The lantern lit the mysterious door.",
    );
    await user.click(
      screen.getByRole("button", { name: "Get writing feedback" }),
    );
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("Assistant unavailable"),
    );
    await user.click(screen.getByRole("button", { name: "Begin this story" }));
    await waitFor(() => expect(saved).toHaveBeenCalledWith("story-1"));
    expect(mocks.rpc).toHaveBeenCalledWith(
      "start_story",
      expect.objectContaining({
        p_title: "A strange door",
        p_content: "The lantern lit the mysterious door.",
        p_prompt: prompt.id,
        p_activity: activity.id,
      }),
    );
    expect(
      localStorage.getItem("ww:draft:student-1:start:activity-1"),
    ).toBeNull();
  });
  it("keeps writing recoverable when submission fails", async () => {
    const user = userEvent.setup();
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "start_story") throw new Error("Connection lost.");
      return { revision: 1 };
    });
    wrapper(
      <Composer activity={activity} prompts={[prompt]} onSaved={vi.fn()} />,
    );
    await screen.findByLabelText("Story title");
    await user.type(screen.getByLabelText("Story title"), "My story");
    await user.type(
      screen.getByLabelText("Your opening"),
      "A small light appeared.",
    );
    await user.click(screen.getByRole("button", { name: "Begin this story" }));
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("Your opening") as HTMLTextAreaElement).value,
    ).toBe("A small light appeared.");
    expect(
      JSON.parse(localStorage.getItem("ww:draft:student-1:start:activity-1")!)
        .content,
    ).toBe("A small light appeared.");
  });
  it("restores device drafts and exposes explicit choices for a newer cloud version", async () => {
    const local = {
      title: "Local",
      content: "Local writing.",
      promptId: prompt.id,
      revision: 1,
      updatedAt: new Date().toISOString(),
      requestId: "request",
      dirty: true,
    };
    localStorage.setItem(
      "ww:draft:student-1:start:activity-1",
      JSON.stringify(local),
    );
    mocks.draft.mockResolvedValue({
      title: "Cloud",
      content: "Cloud writing.",
      prompt_id: prompt.id,
      revision: 2,
      updated_at: new Date().toISOString(),
    });
    wrapper(
      <Composer activity={activity} prompts={[prompt]} onSaved={vi.fn()} />,
    );
    await screen.findByRole("button", { name: "Keep this draft" });
    expect(
      (screen.getByLabelText("Your opening") as HTMLTextAreaElement).value,
    ).toBe("Local writing.");
    expect(
      (
        screen.getByRole("button", {
          name: "Begin this story",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await userEvent.click(
      screen.getByRole("button", { name: "Use saved draft" }),
    );
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Your opening") as HTMLTextAreaElement).value,
      ).toBe("Cloud writing."),
    );
  });
  it("does not insert raw dictionary dependencies when selecting a teacher word-bank idea", async () => {
    const user = userEvent.setup();
    wrapper(
      <Composer activity={activity} prompts={[prompt]} onSaved={vi.fn()} />,
    );
    await screen.findByLabelText("Your opening");
    await user.click(screen.getByRole("button", { name: "lantern" }));
    expect(
      (screen.getByLabelText("Your opening") as HTMLTextAreaElement).value,
    ).toBe("lantern");
    expect(mocks.ai).not.toHaveBeenCalled();
  });
  it("public reading hides private controls and hidden content", async () => {
    mocks.story.mockResolvedValue({
      can_write: false,
      can_moderate: false,
      subscribed: false,
      thread: {
        id: "story-1",
        title: "Public Story",
        segment_count: 1,
        total_words: 0,
        updated_at: "2026-12-26",
        published: true,
        locked: false,
      },
      activity,
      prompt,
      segments: [
        {
          id: "s",
          sequence: 1,
          content: "Secret hidden material",
          hidden: true,
          author_name: "Writer 1",
          word_count: 3,
          review: null,
          is_own: false,
        },
      ],
    });
    wrapper(
      <Routes>
        <Route path="/stories/:id" element={<StoryPage />} />
      </Routes>,
      "/stories/story-1",
    );
    await screen.findByText("Public Story");
    expect(screen.queryByText("Secret hidden material")).toBeNull();
    expect(screen.getByText("[Hidden by teacher]")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Publish story" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Take the next turn" }),
    ).toBeNull();
  });
});

describe("classroom and authentication", () => {
  it("shows sign-in failures without losing the entered username", async () => {
    mocks.session = null as unknown as typeof mocks.session;
    mocks.student.mockRejectedValue(
      new Error("Username or password was not recognized."),
    );
    const user = userEvent.setup();
    wrapper(<SignIn />);
    await user.type(screen.getByLabelText("Student username"), "avery");
    await user.type(screen.getByLabelText("Password"), "a very long phrase");
    await user.click(screen.getByRole("button", { name: "Student sign in" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("not recognized"),
    );
    expect(
      (screen.getByLabelText("Student username") as HTMLInputElement).value,
    ).toBe("avery");
    expect(Object.keys(localStorage)).toHaveLength(0);
    mocks.session = { user: { id: "student-1" } };
  });
  it("opens the contextual review queue and requires feedback for a revision request", async () => {
    mocks.classroom.mockResolvedValue({
      classroom: {
        id: "class-1",
        name: "Writers",
        join_code: "ABC",
        archived: false,
      },
      students: [],
      invitations: [],
    });
    mocks.reviews.mockResolvedValue([
      {
        id: "s1",
        sequence: 1,
        version: 1,
        author_name: "Avery",
        content: "A door opened.",
        word_count: 3,
        thread_title: "The Door",
        thread_id: "story",
        activity_title: "Doorways",
        activity_id: activity.id,
        context: "It was a quiet evening.",
        review: null,
        standards: [],
        created_at: "2026-12-26",
      },
    ]);
    const user = userEvent.setup();
    wrapper(
      <Routes>
        <Route path="/classrooms/:id" element={<ClassroomPage />} />
      </Routes>,
      "/classrooms/class-1",
    );
    await screen.findByText("A classroom full of storytellers.");
    await user.click(screen.getByRole("button", { name: "Review writing" }));
    await screen.findByText("A door opened.");
    expect(screen.getByText("Read the preceding story")).toBeTruthy();
    await user.selectOptions(screen.getByLabelText("Review outcome"), "revise");
    expect(
      (screen.getByLabelText("Feedback for the writer") as HTMLTextAreaElement)
        .required,
    ).toBe(true);
    await user.type(
      screen.getByLabelText("Feedback for the writer"),
      "Describe what the character sees.",
    );
    await user.click(screen.getByRole("button", { name: "Save review" }));
    await waitFor(() =>
      expect(mocks.rpc).toHaveBeenCalledWith(
        "review_segment",
        expect.objectContaining({
          p_segment: "s1",
          p_version: 1,
          p_decision: "revise",
          p_feedback: "Describe what the character sees.",
        }),
      ),
    );
  });
});

describe("durable boundaries", () => {
  it("rejects corrupt and expired draft records", () => {
    expect(readLocalDraft({ getItem: () => "{broken" }, "x")).toBeNull();
    expect(
      readLocalDraft(
        {
          getItem: () =>
            JSON.stringify({
              content: "old",
              title: "old",
              requestId: "id",
              revision: 1,
              updatedAt: "2020-01-01",
            }),
        },
        "x",
      ),
    ).toBeNull();
    expect(
      draftDiffers(
        { title: "", content: "one", promptId: null },
        { title: "", content: "two", promptId: null },
      ),
    ).toBe(true);
  });
  it("accepts completed structured feedback and rejects refusals or unfinished output", () => {
    const output = {
      status: "completed",
      output: [{ content: [{ type: "output_text", text: '{"ok":true}' }] }],
    };
    expect(responseText(output)).toBe('{"ok":true}');
    expect(() => responseText({ ...output, status: "incomplete" })).toThrow();
    expect(() =>
      responseText({
        status: "completed",
        output: [{ content: [{ type: "refusal" }] }],
      }),
    ).toThrow();
    expect(
      feedbackSchema.safeParse({
        strengths: [],
        improvements: [],
        overall_feedback: "Nice start.",
        safety: "clear",
        rubric: { ideas: 99, craft: 3, conventions: 3 },
      }).success,
    ).toBe(false);
  });
});
