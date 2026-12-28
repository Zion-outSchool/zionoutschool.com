import { beforeEach, describe, expect, it, vi } from "vitest";
import { endpoint, HttpError } from "../../supabase/functions/_shared/http";
const values: Record<string, string> = {
  ALLOWED_ORIGINS: "http://localhost:5173",
};
beforeEach(() => {
  vi.stubGlobal("Deno", { env: { get: (key: string) => values[key] } });
});
describe("server request boundary", () => {
  it("allows only explicitly configured browser origins", async () => {
    const action = vi.fn(async () => ({ ok: true }));
    const handle = endpoint(action);
    const result = await handle(
      new Request("http://edge.test", {
        method: "POST",
        headers: { origin: "https://untrusted.test" },
        body: "{}",
      }),
    );
    expect(result.status).toBe(403);
    expect(action).not.toHaveBeenCalled();
    expect(result.headers.get("access-control-allow-origin")).toBeNull();
  });
  it("answers allowed CORS preflight without running the handler", async () => {
    const action = vi.fn(async () => ({ ok: true }));
    const result = await endpoint(action)(
      new Request("http://edge.test", {
        method: "OPTIONS",
        headers: { origin: "http://localhost:5173" },
      }),
    );
    expect(result.status).toBe(204);
    expect(result.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:5173",
    );
    expect(action).not.toHaveBeenCalled();
  });
  it("rejects invalid JSON and oversized requests", async () => {
    const action = vi.fn(async () => ({ ok: true }));
    const handle = endpoint(action);
    expect(
      (
        await handle(
          new Request("http://edge.test", { method: "POST", body: "broken" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handle(
          new Request("http://edge.test", {
            method: "POST",
            body: "x".repeat(64001),
          }),
        )
      ).status,
    ).toBe(413);
    expect(action).not.toHaveBeenCalled();
  });
  it("returns known errors and never exposes internal error text", async () => {
    const handle = endpoint(async () => {
      throw new Error("credential=secret");
    });
    const result = await handle(
      new Request("http://edge.test", { method: "POST", body: "{}" }),
    );
    expect(result.status).toBe(500);
    expect(JSON.stringify(await result.json())).not.toContain("credential");
    const rejected = endpoint(async () => {
      throw new HttpError(429, "Try later.");
    });
    expect(
      (
        await rejected(
          new Request("http://edge.test", { method: "POST", body: "{}" }),
        )
      ).status,
    ).toBe(429);
  });
});
