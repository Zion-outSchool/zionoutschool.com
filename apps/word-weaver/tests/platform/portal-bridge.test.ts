import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  sourceAuth: vi.fn(), sourceRpc: vi.fn(), targetAuth: vi.fn(), lookup: vi.fn(),
  create: vi.fn(), update: vi.fn(), link: vi.fn(), otp: vi.fn(), adminRpc: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: (url: string, key: string) =>
  url.includes("zwoivkqmnriwtokpbmdo") ? { auth: { getUser: mocks.sourceAuth }, rpc: mocks.sourceRpc }
    : key === "service" ? { rpc: mocks.adminRpc, auth: { admin: {
      getUserById: mocks.lookup, createUser: mocks.create, updateUserById: mocks.update, generateLink: mocks.link,
    } } } : { auth: { getUser: mocks.targetAuth, verifyOtp: mocks.otp } },
}));
import { portalBridge, PORTAL_PROJECT } from "../../supabase/functions/_shared/portal-bridge";
const uid = "10000000-0000-4000-8000-000000000001";
const sid = "20000000-0000-4000-8000-000000000001";
const wid = "30000000-0000-4000-8000-000000000001";
const token = (id: string) => `verified.${btoa(JSON.stringify({ session_id: id }))}.signature`;
const account = () => ({ id: uid, email: `${uid}@portal.wordweaver.invalid`, app_metadata: { portal_project: PORTAL_PROJECT, role: "student" } });
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("Deno", { env: { get: (key: string) => ({ SUPABASE_URL: "https://writing.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon" })[key] } });
  mocks.sourceAuth.mockResolvedValue({ data: { user: { id: uid } }, error: null });
  mocks.sourceRpc.mockResolvedValue({ data: { id: uid, name: "Avery", role: "student", session_id: sid }, error: null });
  mocks.lookup.mockResolvedValue({ data: { user: account() }, error: null });
  mocks.targetAuth.mockResolvedValue({ data: { user: account() }, error: null });
  mocks.adminRpc.mockResolvedValue({ data: true, error: null });
  mocks.link.mockResolvedValue({ data: { properties: { hashed_token: "one-time-proof" } }, error: null });
  mocks.otp.mockResolvedValue({ data: { user: account(), session: { access_token: token(wid), refresh_token: "refresh" } }, error: null });
});
it("rejects an unverified portal token before provisioning", async () => {
  mocks.sourceAuth.mockResolvedValue({ data: { user: null }, error: {} });
  await expect(portalBridge({ portalToken: token(sid) })).rejects.toMatchObject({ status: 401 });
  expect(mocks.lookup).not.toHaveBeenCalled();
});
it("revokes the matching lease when source school access is paused", async () => {
  mocks.sourceRpc.mockResolvedValue({ error: { code: "42501" } });
  await expect(portalBridge({ portalToken: token(sid) })).rejects.toMatchObject({ status: 403 });
  expect(mocks.adminRpc).toHaveBeenCalledWith("ww_portal_revoke", { p_user: uid, p_portal_session: sid });
});
it("rejects source UUID mismatches and never trusts a requested role", async () => {
  mocks.sourceRpc.mockResolvedValue({ data: { id: wid, name: "Avery", role: "teacher", session_id: sid } });
  await expect(portalBridge({ portalToken: token(sid), role: "teacher" })).rejects.toMatchObject({ status: 403 });
  expect(mocks.lookup).not.toHaveBeenCalled();
});
it("never replaces a standalone writing identity with a matching UUID", async () => {
  mocks.lookup.mockResolvedValue({ data: { user: { ...account(), app_metadata: { role: "teacher" } } } });
  await expect(portalBridge({ portalToken: token(sid) })).rejects.toMatchObject({ status: 409 });
  expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.link).not.toHaveBeenCalled();
});
it("renews a verified existing session without minting another login", async () => {
  const result = await portalBridge({ portalToken: token(sid), writingToken: token(wid), role: "teacher" });
  expect(result.session).toBeNull(); expect(result.role).toBe("student");
  expect(mocks.link).not.toHaveBeenCalled();
  expect(mocks.adminRpc).toHaveBeenCalledWith("ww_portal_access", expect.objectContaining({ p_user: uid, p_role: "student", p_writing_session: wid, p_portal_session: sid }));
});
it("provisions a deterministic identity and consumes the one-time proof on the server", async () => {
  mocks.lookup.mockResolvedValueOnce({ data: { user: null }, error: { status: 404 } });
  mocks.create.mockResolvedValue({ data: { user: account() }, error: null });
  const result = await portalBridge({ portalToken: token(sid) });
  expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ id: uid, app_metadata: { portal_project: PORTAL_PROJECT, role: "student" } }));
  expect(mocks.otp).toHaveBeenCalledWith({ token_hash: "one-time-proof", type: "magiclink" });
  expect(result.session?.access_token).toBe(token(wid));
  expect(JSON.stringify(result)).not.toContain("one-time-proof");
});
it("does not return credentials when the database rejects the access lease", async () => {
  mocks.adminRpc.mockImplementation(async (name: string) => name === "ww_portal_access" ? { error: {} } : { data: true });
  await expect(portalBridge({ portalToken: token(sid) })).rejects.toMatchObject({ status: 503 });
});
