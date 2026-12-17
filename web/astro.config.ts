import cloudflare from "@astrojs/cloudflare";
import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import expressiveCode from "astro-expressive-code";
import pagefind from "astro-pagefind";
import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import { satteriModifiedTime } from "./scripts/satteri-modified-time.mjs";
import { RENAMED_FORM_IDS } from "./src/constants/renamedFormIds";

export default defineConfig({
  site: "https://namesake.fyi",
  output: "static",
  adapter: cloudflare({
    imageService: "passthrough",
    prerenderEnvironment: "node",
  }),
  markdown: {
    processor: satteri({
      mdastPlugins: [satteriModifiedTime],
    }),
  },
  integrations: [
    sitemap({ filter: (page) => !/\/edit\/?$/.test(page) }),
    expressiveCode(),
    mdx(),
    react(),
    pagefind(),
  ],
  prefetch: true,
  // Name pages `page.astro`, not `page/index.astro`, to avoid trailing
  // slashes. The CMS is the exception, so its URLs read /edit/#/...
  trailingSlash: "ignore",
  build: {
    format: "preserve",
  },
  redirects: {
    // Use new nested routes for state guides
    "/guides/birth-certificate-ma": "/guides/ma/birth-certificate",
    "/guides/court-order-ma": "/guides/ma/court-order",
    "/guides/state-id-ma": "/guides/ma/state-id",
    "/guides/court-order-ri": "/guides/ri/court-order",
    ...Object.fromEntries(
      Object.entries(RENAMED_FORM_IDS).map(([oldId, formId]) => [
        `/forms/${oldId}`,
        `/forms/${formId}`,
      ]),
    ),
    "/forms/affidavit-of-indigency-ma": "/forms/ma/court-order",
    "/forms/ma/affidavit-of-indigency": "/forms/ma/court-order",
    // Shortcuts for social media
    "/give26": "https://www.every.org/namesake/f/help-namesake-raise-5000",
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Atkinson Hyperlegible Soft",
      cssVariable: "--font-sans",
      fallbacks: ["Helvetica", "Arial", "sans-serif"],
      options: {
        variants: [
          {
            weight: 400,
            style: "normal",
            src: ["./src/fonts/AtkinsonHyperlegibleSoft-Regular.woff2"],
          },
          {
            weight: 400,
            style: "italic",
            src: ["./src/fonts/AtkinsonHyperlegibleSoft-RegularItalic.woff2"],
          },
          {
            weight: 700,
            style: "normal",
            src: ["./src/fonts/AtkinsonHyperlegibleSoft-Bold.woff2"],
          },
          {
            weight: 700,
            style: "italic",
            src: ["./src/fonts/AtkinsonHyperlegibleSoft-BoldItalic.woff2"],
          },
        ],
      },
    },
  ],
  devToolbar: {
    enabled: false,
  },
  session: {
    driver: {
      entrypoint: "unstorage/drivers/null",
    },
  },
  server: {
    host: true,
    open: true,
  },
  vite: {
    assetsInclude: ["**/*.wasm"],
    ssr: {
      external: ["node:buffer", "node:path", "node:fs"],
    },
    css: {
      transformer: "lightningcss",
      lightningcss: {
        targets: browserslistToTargets(browserslist("defaults")),
      },
    },
    build: {
      cssMinify: "lightningcss",
      // Prevent Vite attempting to fetch FormContainer.css
      // during form downloads. Downloads were previously
      // failing on 1st try due to how Vite bundles code.
      rolldownOptions: {
        experimental: {
          chunkOptimization: { avoidRedundantChunkLoads: false },
        },
      },
    },
  },
});
