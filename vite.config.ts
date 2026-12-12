// Standard Vite + TanStack Start config, built for Cloudflare Workers.
// It reproduces what @lovable.dev/vite-tanstack-config set up outside Lovable's
// sandbox, without the Lovable-only parts (sandbox bridge, error relay, asset proxy).
// Never set ssr.external or resolve.external: the Worker has no runtime module
// resolution. Don't add compression; Cloudflare compresses at the edge.
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, type Plugin } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

/** Keeps server library chunks split per entry, as the previous config did. */
function entriesAwareServerChunks(): Plugin {
  return {
    name: "entries-aware-server-chunks",
    applyToEnvironment: (environment) => environment.name === "nitro",
    outputOptions(output) {
      if (typeof output.codeSplitting !== "object") return;
      for (const group of output.codeSplitting.groups ?? []) group.entriesAware ??= true;
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Server-only code can never be bundled into the browser.
      importProtection: { behavior: "error", client: { files: ["**/server/**"], specifiers: ["server-only"] } },
      // TanStack Start's server entry is src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
    }),
    ...(command === "build" ? [nitro({ defaultPreset: "cloudflare-module" }), entriesAwareServerChunks()] : []),
    viteReact(),
  ],
  css: { transformer: "lightningcss" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
}));
