import { getCollection } from "astro:content";

export async function getGlossaryTerms() {
  const entries = await getCollection("terminology");

  return entries
    .map(({ id: term, data: definition }) => ({
      term,
      definition,
      slug: term
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-|-$/g, ""),
    }))
    .sort((first, second) => first.term.localeCompare(second.term, "en"));
}
