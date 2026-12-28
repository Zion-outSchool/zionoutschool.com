import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  adminRpc: vi.fn(),
  userRpc: vi.fn(),
  createUser: vi.fn(),
  deleteUser: vi.fn(),
  signIn: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
  profile: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (_url: string, key: string) =>
    key === "service-key"
      ? {
          rpc: mocks.adminRpc,
          auth: {
            admin: {
              createUser: mocks.createUser,
              deleteUser: mocks.deleteUser,
              updateUserById: mocks.updateUser,
              signOut: mocks.signOut,
            },
          },
        }
      : {
          rpc: mocks.userRpc,
          auth: { signInWithPassword: mocks.signIn, getUser: mocks.getUser },
          from: () => ({
            select: () => ({ eq: () => ({ single: mocks.profile }) }),
          }),
        },
}));
let handler: (request: Request) => Promise<Response>;
const values: Record<string, string> = {
  SUPABASE_URL: "https://example.test",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  ALLOWED_ORIGINS: "http://localhost:5173",
  OPENAI_API_KEY: "provider-test-key",
};
const session = { access_token: "new-access", refresh_token: "new-refresh" };
const request = (body: unknown, token?: string) =>
  new Request("https://edge.test", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  });
const activate = {
  action: "activate",
  username: "avery",
  password: "a very long password",
  classCode: "CLASS",
  invitation: "a".repeat(40),
};
async function load(name: "student-auth" | "writing-ai") {
  vi.resetModules();
  vi.stubGlobal("Deno", {
    env: { get: (key: string) => values[key] },
    serve: (serve: typeof handler) => {
      handler = serve;
    },
  });
  await import(`../../supabase/functions/${name}/index.ts`);
}
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.adminRpc.mockReset();
  mocks.userRpc.mockReset();
  mocks.createUser.mockReset();
  mocks.deleteUser.mockReset();
  mocks.signIn.mockReset();
  mocks.getUser.mockReset();
  mocks.profile.mockReset();
  mocks.fetch.mockReset();
  mocks.signOut.mockReset();
  mocks.updateUser.mockReset();
  mocks.adminRpc.mockImplementation(async (name: string) =>
    name === "ww_consume_quota"
      ? { data: true, error: null }
      : name === "ww_reserve_invite"
        ? { data: { id: "invite-id", display_name: "Avery" }, error: null }
        : name === "ww_reserve_recovery"
          ? { data: "student-id", error: null }
          : { data: null, error: null },
  );
  mocks.createUser.mockResolvedValue({
    data: { user: { id: "student-id" } },
    error: null,
  });
  mocks.deleteUser.mockResolvedValue({ error: null });
  mocks.signIn.mockResolvedValue({ data: { session }, error: null });
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "student-id" } },
    error: null,
  });
  mocks.profile.mockResolvedValue({ data: { role: "student" }, error: null });
  mocks.userRpc.mockResolvedValue({ data: {}, error: null });
  mocks.updateUser.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  vi.stubGlobal("fetch", mocks.fetch);
});
describe("student authentication service", () => {
  it("creates an actual Supabase identity and atomic classroom membership", async () => {
    await load("student-auth");
    const response = await handler(request(activate));
    expect(response.status).toBe(200);
    expect((await response.json()).session).toEqual(session);
    expect(mocks.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "avery@students.wordweaver.invalid",
        app_metadata: { role: "student" },
      }),
    );
    expect(mocks.adminRpc).toHaveBeenCalledWith(
      "ww_finish_invite",
      expect.objectContaining({ p_user: "student-id", p_username: "avery" }),
    );
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });
  it("compensates an account-creation transaction when membership cannot finish", async () => {
    mocks.adminRpc.mockImplementation(async (name: string) =>
      name === "ww_consume_quota"
        ? { data: true }
        : name === "ww_reserve_invite"
          ? { data: { id: "invite-id" } }
          : name === "ww_finish_invite"
            ? { error: { message: "database failed" } }
            : {},
    );
    await load("student-auth");
    const response = await handler(request(activate));
    expect(response.status).toBe(503);
    expect(mocks.deleteUser).toHaveBeenCalledWith("student-id");
    expect(mocks.adminRpc).toHaveBeenCalledWith(
      "ww_release_invite",
      expect.objectContaining({ p_invite: "invite-id" }),
    );
  });
  it("does not delete a committed account when immediate sign-in fails", async () => {
    mocks.signIn.mockResolvedValue({
      data: { session: null },
      error: { message: "network" },
    });
    await load("student-auth");
    const response = await handler(request(activate));
    expect(await response.json()).toEqual({
      activated: true,
      signInRequired: true,
    });
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });
  it("rejects invalid invitations before creating an account", async () => {
    mocks.adminRpc.mockImplementation(async (name: string) =>
      name === "ww_consume_quota"
        ? { data: true }
        : { error: { message: "invalid" } },
    );
    await load("student-auth");
    const response = await handler(request(activate));
    expect(response.status).toBe(400);
    expect(mocks.createUser).not.toHaveBeenCalled();
  });
  it("recovers a password with a one-time lease and revokes other refresh sessions", async () => {
    await load("student-auth");
    const response = await handler(
      request({
        action: "recover",
        username: "avery",
        password: "a new long password",
        recoveryCode: "b".repeat(40),
      }),
    );
    expect(response.status).toBe(200);
    expect(mocks.updateUser).toHaveBeenCalledWith("student-id", {
      password: "a new long password",
    });
    expect(mocks.signOut).toHaveBeenCalledWith("new-access", "others");
    expect(mocks.adminRpc).toHaveBeenCalledWith(
      "ww_finish_recovery",
      expect.objectContaining({ p_success: true }),
    );
  });
});
describe("writing assistant service", () => {
  it("rejects unauthenticated requests without contacting the provider", async () => {
    await load("writing-ai");
    const response = await handler(
      request({
        action: "feedback",
        content: "A draft.",
        activityId: "00000000-0000-4000-8000-000000000001",
      }),
    );
    expect(response.status).toBe(401);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("enforces teacher-only prompt and illustration generation", async () => {
    await load("writing-ai");
    const response = await handler(
      request({ action: "image", content: "A quiet library" }, "valid"),
    );
    expect(response.status).toBe(403);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("enforces atomic usage quotas before provider requests", async () => {
    mocks.adminRpc.mockResolvedValue({ data: false });
    await load("writing-ai");
    const response = await handler(
      request(
        {
          action: "feedback",
          content: "A draft.",
          activityId: "00000000-0000-4000-8000-000000000001",
        },
        "valid",
      ),
    );
    expect(response.status).toBe(429);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("uses server credentials, disables stored responses, and validates the model output", async () => {
    const feedback = {
      strengths: ["A clear setting"],
      improvements: ["Add a detail"],
      overall_feedback: "A promising start.",
      safety: "clear",
      rubric: { ideas: 3, craft: 2, conventions: 3 },
    };
    mocks.fetch.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "completed",
          output: [
            {
              content: [
                { type: "output_text", text: JSON.stringify(feedback) },
              ],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    await load("writing-ai");
    const response = await handler(
      request(
        {
          action: "feedback",
          content: "A door opened.",
          activityId: "00000000-0000-4000-8000-000000000001",
        },
        "valid",
      ),
    );
    expect(await response.json()).toEqual(feedback);
    const [, options] = mocks.fetch.mock.calls[0];
    expect(JSON.parse(options.body).store).toBe(false);
    expect(JSON.parse(options.body).text.format.strict).toBe(true);
  });
});
