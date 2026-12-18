import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "storybook",
    compatibilityDate: "2026-06-18",
    assets: {
      notFoundHandling: "404-page",
    },
    observability: {
      enabled: true,
    },
  },
});
