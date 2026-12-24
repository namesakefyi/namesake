import { bindings, defineConfig } from "cf/config";

type RateLimitPeriod = 10 | 60;

const rateLimit = ({
  namespace,
  limit,
  period,
}: {
  namespace: string;
  limit: number;
  period: RateLimitPeriod;
}) =>
  bindings.rateLimit({
    namespace,
    simple: { limit, period },
  });

export default defineConfig(({ isPreview }) => {
  return {
    worker: {
      name: "web",
      compatibilityDate: "2026-06-18",
      compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
      entrypoint: "@astrojs/cloudflare/entrypoints/server",
      previewUrls: true,
      observability: {
        enabled: true,
      },
      env: {
        RESEND_API_KEY: bindings.secret(),
        GEOAPIFY_API_KEY: bindings.secret(),
        DB: bindings.d1(
          isPreview
            ? {
                name: "namesake-preview",
                id: "2be3a449-7583-4c25-8378-bf7f07f8ec23",
              }
            : {
                name: "namesake",
                id: "24c35a7d-dfc9-4680-81d5-720469986bca",
              },
        ),
        VISITOR_SALTS: bindings.kv({
          id: isPreview
            ? "4521bb3cb63e4b148704adb459d7c014"
            : "8eca42dd57ca44dd8a8305c423601137",
        }),
        FEEDBACK_RATE_LIMITER: rateLimit({
          namespace: isPreview ? "1003" : "1001",
          limit: 5,
          period: 60,
        }),
        EVENTS_RATE_LIMITER: rateLimit({
          namespace: isPreview ? "1004" : "1002",
          limit: 100,
          period: 60,
        }),
        VIEWS_RATE_LIMITER: rateLimit({
          namespace: isPreview ? "1006" : "1005",
          limit: 300,
          period: 60,
        }),
        LOCATION_RATE_LIMITER: rateLimit({
          namespace: isPreview ? "1008" : "1007",
          limit: 60,
          period: 60,
        }),
        ASSETS: bindings.assets(),
      },
    },
  };
});
