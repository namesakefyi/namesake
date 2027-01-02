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
          items: ["getting-started", "glossary", "research"],
        },
        {
          label: "Edit Content",
          items: ["editing/cms", "editing/writing", "editing/directory"],
        },
        {
          label: "Code",
          items: [
            "code/setup",
            "code/new-pdfs",
            "code/building-forms",
            "code/pdf-monitoring",
            "code/databases",
            "code/review",
          ],
        },
        {
          label: "Learn",
          items: ["learn/forms", "learn/analytics", "learn/user-data"],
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
  redirects: {
    // Getting Started
    "/guides/research": "/research",
    "/understanding/glossary": "/glossary",

    // Edit Content
    "/guides/directory-updates": "/editing/directory",
    "/guides/writing": "/editing/writing",

    // Code
    "/guides/setup": "/code/setup",
    "/guides/new-pdfs": "/code/new-pdfs",
    "/guides/building-forms": "/code/building-forms",
    "/guides/pdf-monitoring": "/code/pdf-monitoring",
    "/guides/databases": "/code/databases",

    // Learn
    "/understanding/forms": "/learn/forms",
    "/understanding/user-data": "/learn/user-data",
  },
  devToolbar: {
    enabled: false,
  },
});
