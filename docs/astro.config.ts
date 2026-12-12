import cloudflare from "@astrojs/cloudflare";
import { satteri } from "@astrojs/markdown-satteri";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightThemeFlexoki from "starlight-theme-flexoki";
import { mermaid } from "./src/plugins/mermaid";

// https://astro.build/config
export default defineConfig({
  site: "https://docs.namesake.fyi",
  adapter: cloudflare({ prerenderEnvironment: "node" }),
  session: {
    driver: {
      entrypoint: "unstorage/drivers/null",
    },
  },
  server: {
    port: 5432,
    open: true,
  },
  markdown: {
    // Add the Mermaid plugin to Astro default Markdown processor.
    processor: satteri({
      mdastPlugins: [mermaid],
    }),
  },
  integrations: [
    starlight({
      title: "Namesake",
      description:
        "The Namesake Contributor Manual documents how to help Namesake build tools for legal name changes in the U.S.",
      plugins: [
        starlightThemeFlexoki({
          accentColor: "magenta",
        }),
      ],
      logo: {
        light: "./src/assets/logo-light.svg",
        dark: "./src/assets/logo-dark.svg",
        replacesTitle: true,
      },
      sidebar: [
        {
          label: "Start Here",
          items: ["getting-started"],
        },
        {
          label: "Guides",
          items: [
            "guides/setup",
            "guides/research",
            "guides/writing",
            "guides/directory-updates",
            "guides/new-pdfs",
            "guides/pdf-monitoring",
            "guides/building-forms",
            "guides/databases",
          ],
        },
        {
          label: "Understanding",
          items: [{ autogenerate: { directory: "understanding" } }],
        },
      ],
      editLink: {
        baseUrl: "https://github.com/namesakefyi/namesake/edit/main/docs/",
      },
      lastUpdated: true,
      titleDelimiter: "·",
      expressiveCode: {
        themes: ["github-dark-high-contrast", "github-light"],
      },
      social: [
        {
          icon: "discord",
          label: "Discord",
          href: "https://namesake.fyi/chat",
        },
        {
          icon: "blueSky",
          label: "Bluesky",
          href: "https://bsky.app/profile/namesake.fyi",
        },
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/namesakefyi",
        },
      ],
      customCss: ["./src/styles/theme.css"],
      routeMiddleware: "./src/routeData.ts",
    }),
  ],
  devToolbar: {
    enabled: false,
  },
});
