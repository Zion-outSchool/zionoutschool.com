import { createClient } from "npm:@supabase/supabase-js@2";

const app = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const origins = new Set(["https://zionoutschool.com", "https://www.zionoutschool.com"]);
const site = Deno.env.get("PORTAL_SITE_URL");
if (site) origins.add(new URL(site).origin);
const account = Deno.env.get("COMMUNICATION_CLOUDFLARE_ACCOUNT") || "";
const mailToken = Deno.env.get("COMMUNICATION_CLOUDFLARE_TOKEN");
const from = Deno.env.get("COMMUNICATION_FROM") || "";

async function readSetupRequest(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) return JSON.parse(text + decoder.decode());
    size += chunk.value.length;
    if (size > 2048) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(chunk.value, { stream: true });
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin");
  if (origin && !origins.has(origin)) return new Response(null, { status: 403 });
  const headers = {
    ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const json = (message: string, status: number, state?: string) => Response.json({ message, state }, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return json("Method not allowed.", 405);

  const input = await readSetupRequest(request).catch(() => null);
  const token = input?.token;
  const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)
    || email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    return json("Check your Board invitation and email.", 400);
  }
  if (!/^[a-f0-9]{32}$/i.test(account) || !mailToken || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from)) {
    return json("Account setup is temporarily unavailable. Contact the school.", 503);
  }
  const { data: state, error } = await app.rpc("board_begin_account_setup", { p_token: token, p_email: email });
  if (error) return json("Account setup is temporarily unavailable. Try again shortly.", 503);
  if (state === "sign_in") return json("You already have a portal account. Sign in below or use Forgot password.", 200, "sign_in");
  if (state === "wait") return json("Check your inbox first. Wait before requesting another code.", 429);
  if (state !== "invite" && state !== "magiclink") {
    return json("Check that this invitation is current and that you entered the exact invited email.", 404);
  }

  try {
    // On an unknown address, Auth's magiclink path creates a random password.
    // Use invite until email is confirmed so an unfinished account can request another code.
    const { data, error: authError } = await app.auth.admin.generateLink({ type: state, email });
    const code = data?.properties?.email_otp;
    if (authError || data?.user?.email?.toLowerCase() !== email || !/^\d{6,10}$/.test(code || "")) {
      return json("Could not prepare a verification code. Try again shortly.", 503);
    }
    const result = await fetch("https://api.cloudflare.com/client/v4/accounts/" + account + "/email/sending/send", {
      method: "POST",
      headers: { Authorization: "Bearer " + mailToken, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        from, to: [email], subject: "Your Zion Board account verification code",
        text: "Your Zion Board verification code is " + code + ". Enter it on the Board invitation page where you requested it. If you did not request this code, you can ignore this email.",
      }),
    });
    const sent = result.ok ? await result.json() : null;
    if (sent?.success && (sent.result?.delivered?.length || sent.result?.queued?.length)
      && !sent.result?.suppressed_recipients?.length && !sent.result?.permanent_bounces?.length) {
      return json("Code sent. Check your invited email and return here to finish setup.", 200, "sent");
    }
  } catch {
    // Keep email addresses, verification codes and provider details out of logs.
  }
  return json("Could not confirm delivery of a verification code. Try again shortly.", 503);
});
