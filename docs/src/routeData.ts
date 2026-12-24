import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import { getGlossaryTerms } from "./lib/getGlossaryTerms";

export const onRequest = defineRouteMiddleware(async (context) => {
  const ogImageUrl = new URL(
    `/og/${context.locals.starlightRoute.id || "index"}.png`,
    context.site,
  );

  const { head, id, toc } = context.locals.starlightRoute;

  head.push({
    tag: "meta",
    attrs: { property: "og:image", content: ogImageUrl.href },
  });
  head.push({
    tag: "meta",
    attrs: { name: "twitter:image", content: ogImageUrl.href },
  });

  if (id === "understanding/glossary" && toc) {
    const terms = await getGlossaryTerms();
    toc.items.push(
      ...terms.map(({ term, slug }) => ({
        depth: 2,
        slug,
        text: term,
        children: [],
      })),
    );
  }
});
