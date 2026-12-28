import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";
import portalConfig from "./integration/zion-portal/public-config.json";
export default defineConfig(({ command, mode }) => ({
  base: mode === "portal" ? "/student-portal/word-weaver/" : "/",
  ...(mode === "portal" ? { define: {
    "import.meta.env.VITE_PORTAL_MODE": JSON.stringify("zion"),
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(portalConfig.url),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(portalConfig.publishableKey),
  } } : {}),
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  plugins: [
    react(),
    ...(command === "serve" && mode === "visual-test"
      ? [
          {
            name: "local-visual-fixture",
            enforce: "pre",
            resolveId(source, importer) {
              if (source === "./api" && importer?.includes("/src/platform/"))
                return fileURLToPath(
                  new URL("./tests/visual/api.ts", import.meta.url),
                );
            },
          },
        ]
      : []),
  ],
  build: { sourcemap: false, chunkSizeWarningLimit: 600 },
  server: { host: "127.0.0.1" },
}));
