import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "docs",
    entrypoint: "@astrojs/cloudflare/entrypoints/server",
    compatibilityDate: "2025-10-22",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      ASSETS: bindings.assets(),
    },
    observability: {
      enabled: true,
    },
    previewUrls: true,
  },
});
