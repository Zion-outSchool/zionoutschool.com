import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider, useSession } from "../../src/platform/session";
import { registerDraft, forgetDraft } from "../../src/platform/draft-registry";
const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  rpc: vi.fn(),
  listener: null as null | ((event: string, session: unknown) => void),
}));
vi.mock("../../src/platform/api", () => ({
  rpc: mocks.rpc,
  api: {
    profile: async () => ({
      id: "session-user",
      display_name: "Avery",
      role: "student",
    }),
  },
  client: {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: "session-user" } } },
        error: null,
      }),
      onAuthStateChange: (listener: typeof mocks.listener) => {
        mocks.listener = listener;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signOut: mocks.signOut,
    },
  },
}));
function Controls() {
  const session = useSession();
  const [error, setError] = React.useState("");
  return (
    <>
      <p>{session.profile?.display_name || "Loading"}</p>
      <button
        onClick={() =>
          session.logout().catch((error) => setError(error.message))
        }
      >
        Sign out
      </button>
      <p role="alert">{error}</p>
    </>
  );
}
import React from "react";
beforeEach(() => {
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.rpc.mockResolvedValue({});
});
it("does not discard a draft or sign out if its active sync fails", async () => {
  const unregister = registerDraft(
    "ww:draft:session-user:start:activity",
    async () => {
      throw new Error("Resolve the draft conflict first.");
    },
  );
  localStorage.setItem("ww:draft:session-user:start:activity", "saved text");
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={cache}>
      <SessionProvider>
        <Controls />
      </SessionProvider>
    </QueryClientProvider>,
  );
  await screen.findByText("Avery");
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "Resolve the draft",
    ),
  );
  expect(mocks.signOut).not.toHaveBeenCalled();
  expect(localStorage.getItem("ww:draft:session-user:start:activity")).toBe(
    "saved text",
  );
  unregister();
  forgetDraft("ww:draft:session-user:start:activity");
});
it("clears only the current account’s device drafts after a successful sign-out", async () => {
  localStorage.setItem(
    "ww:draft:session-user:start:activity",
    JSON.stringify({ dirty: false }),
  );
  localStorage.setItem("ww:draft:another-user:start:activity", "other account");
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={cache}>
      <SessionProvider>
        <Controls />
      </SessionProvider>
    </QueryClientProvider>,
  );
  await screen.findByText("Avery");
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() =>
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" }),
  );
  expect(
    localStorage.getItem("ww:draft:session-user:start:activity"),
  ).toBeNull();
  expect(localStorage.getItem("ww:draft:another-user:start:activity")).toBe(
    "other account",
  );
});
