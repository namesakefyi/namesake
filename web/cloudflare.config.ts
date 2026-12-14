import { bindings, defineConfig } from "cf/config";

const sharedWorkerConfig = {
  name: "web",
  compatibilityDate: "2026-06-18",
  compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
  entrypoint: "@astrojs/cloudflare/entrypoints/server",
  previewUrls: true,
  observability: {
    enabled: true,
  },
};

export default defineConfig((ctx) => {
  if (ctx.isPreview) {
    return {
      worker: {
        ...sharedWorkerConfig,
        env: {
          RESEND_API_KEY: bindings.secret(),
          GEOAPIFY_API_KEY: bindings.secret(),
          DB: bindings.d1({
            name: "namesake-preview",
            id: "2be3a449-7583-4c25-8378-bf7f07f8ec23",
          }),
          VISITOR_SALTS: bindings.kv({
            id: "4521bb3cb63e4b148704adb459d7c014",
          }),
          FEEDBACK_RATE_LIMITER: bindings.rateLimit({
            namespace: "1003",
            simple: {
              limit: 5,
              period: 60,
            },
          }),
          EVENTS_RATE_LIMITER: bindings.rateLimit({
            namespace: "1004",
            simple: {
              limit: 100,
              period: 60,
            },
          }),
          VIEWS_RATE_LIMITER: bindings.rateLimit({
            namespace: "1006",
            simple: {
              limit: 300,
              period: 60,
            },
          }),
          LOCATION_RATE_LIMITER: bindings.rateLimit({
            namespace: "1008",
            simple: {
              limit: 60,
              period: 60,
            },
          }),
          ASSETS: bindings.assets(),
        },
      },
    };
  }

  return {
    worker: {
      ...sharedWorkerConfig,
      env: {
        RESEND_API_KEY: bindings.secret(),
        GEOAPIFY_API_KEY: bindings.secret(),
        DB: bindings.d1({
          name: "namesake",
          id: "24c35a7d-dfc9-4680-81d5-720469986bca",
        }),
        VISITOR_SALTS: bindings.kv({
          id: "8eca42dd57ca44dd8a8305c423601137",
        }),
        FEEDBACK_RATE_LIMITER: bindings.rateLimit({
          namespace: "1001",
          simple: {
            limit: 5,
            period: 60,
          },
        }),
        EVENTS_RATE_LIMITER: bindings.rateLimit({
          namespace: "1002",
          simple: {
            limit: 100,
            period: 60,
          },
        }),
        VIEWS_RATE_LIMITER: bindings.rateLimit({
          namespace: "1005",
          simple: {
            limit: 300,
            period: 60,
          },
        }),
        LOCATION_RATE_LIMITER: bindings.rateLimit({
          namespace: "1007",
          simple: {
            limit: 60,
            period: 60,
          },
        }),
        ASSETS: bindings.assets(),
      },
    },
  };
});
