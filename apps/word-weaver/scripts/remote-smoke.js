import { readFileSync, existsSync } from "node:fs";
const config = { ...process.env };
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match && !config[match[1]])
      config[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, "");
  }
const url = config.VITE_SUPABASE_URL,
  key = config.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Frontend Supabase settings are missing.");
try {
  const response = await fetch(`${url}/rest/v1/rpc/ww_public_library`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(10000),
  });
  const body = await response.json().catch(() => ({}));
  console.log(
    JSON.stringify({
      project: new URL(url).hostname,
      status: response.status,
      writingApiReady:
        response.ok &&
        Array.isArray(body.stories) &&
        Array.isArray(body.activities),
      message: response.ok
        ? "Public read endpoint verified."
        : body.code === "PGRST202"
          ? "Writing migration has not been deployed."
          : "Remote endpoint needs configuration or access verification.",
    }),
  );
  if (!response.ok) process.exitCode = 1;
} catch {
  console.error(
    "Unable to reach the configured Supabase project. No project settings were changed.",
  );
  process.exitCode = 1;
}
