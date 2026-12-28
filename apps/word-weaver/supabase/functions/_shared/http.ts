import { createClient } from "@supabase/supabase-js";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const env = (name: string) => Deno.env.get(name) || "";
export function clients(token?: string) {
  const url = env("SUPABASE_URL"),
    key = env("SUPABASE_SERVICE_ROLE_KEY"),
    anon = env("SUPABASE_ANON_KEY");
  if (!url || !key || !anon)
    throw new HttpError(503, "The classroom service is not configured.");
  const timedFetch: typeof fetch = (input, init = {}) =>
    fetch(input, {
      ...init,
      signal: init.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(20000),
    });
  return {
    admin: createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: timedFetch },
    }),
    user: createClient(url, anon, {
      auth: { persistSession: false },
      global: {
        fetch: timedFetch,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
    }),
  };
}
export async function quota(
  admin: ReturnType<typeof clients>["admin"],
  key: string,
  limit: number,
  seconds = 3600,
) {
  const { data, error } = await admin.rpc("ww_consume_quota", {
    p_key: key,
    p_limit: limit,
    p_seconds: seconds,
  });
  if (error)
    throw new HttpError(503, "The service is temporarily unavailable.");
  if (!data)
    throw new HttpError(429, "Too many attempts. Please try again later.");
}
export function endpoint(
  handler: (
    body: Record<string, unknown>,
    request: Request,
  ) => Promise<unknown>,
) {
  return async (request: Request) => {
    const origin = request.headers.get("origin");
    const allowed = env("ALLOWED_ORIGINS")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      Vary: "Origin",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    };
    if (origin && allowed.includes(origin))
      headers["Access-Control-Allow-Origin"] = origin;
    const requestId = crypto.randomUUID();
    try {
      if (origin && !allowed.includes(origin))
        throw new HttpError(403, "This origin is not allowed.");
      if (request.method === "OPTIONS")
        return new Response(null, { status: 204, headers });
      if (request.method !== "POST")
        throw new HttpError(405, "Use POST for this endpoint.");
      if (Number(request.headers.get("content-length")) > 64000)
        throw new HttpError(413, "The request is too large.");
      const reader = request.body?.getReader();
      const decoder = new TextDecoder();
      let size = 0;
      let text = "";
      if (reader)
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > 64000) {
            await reader.cancel();
            throw new HttpError(413, "The request is too large.");
          }
          text += decoder.decode(chunk.value, { stream: true });
        }
      text += decoder.decode();
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        throw new HttpError(400, "Invalid JSON.");
      }
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw new HttpError(400, "Invalid request.");
      const result = await handler(body as Record<string, unknown>, request);
      return new Response(JSON.stringify(result), { status: 200, headers });
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      console.error(
        JSON.stringify({
          requestId,
          status,
          message:
            error instanceof HttpError ? "request rejected" : "internal error",
        }),
      );
      return new Response(
        JSON.stringify({
          error:
            error instanceof HttpError
              ? error.message
              : "The service could not complete this request. Please try again.",
          requestId,
        }),
        { status, headers },
      );
    }
  };
}
