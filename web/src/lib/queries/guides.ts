import type { CollectionEntry } from "astro:content";
import { getCollection, getEntry } from "astro:content";
import { GENERAL_GUIDE_ORDER, GUIDE_CATEGORY_ORDER } from "#constants/guides";

const rank = (id: string, order: string[]) => {
  const i = order.indexOf(id);
  return i === -1 ? order.length : i;
};

export type GuideJurisdictionGroup = {
  jurisdiction: CollectionEntry<"jurisdictions">;
  guides: CollectionEntry<"guides">[];
};

export async function getGuidesByJurisdiction(): Promise<{
  generalGuides: CollectionEntry<"guides">[];
  guidesByJurisdiction: GuideJurisdictionGroup[];
}> {
  const allGuides = await getCollection("guides", ({ data }) => !data.unlisted);

  const generalGuides = allGuides
    .filter(({ data }) => !data.jurisdiction)
    .sort(
      (a, b) =>
        rank(a.id, GENERAL_GUIDE_ORDER) - rank(b.id, GENERAL_GUIDE_ORDER) ||
        a.data.title.localeCompare(b.data.title),
    );

  const withJurisdiction = await Promise.all(
    allGuides.flatMap((guide) =>
      guide.data.jurisdiction
        ? [
            getEntry(guide.data.jurisdiction).then((jurisdiction) => ({
              guide,
              jurisdiction,
            })),
          ]
        : [],
    ),
  );

  const byJurisdiction = Object.groupBy(
    withJurisdiction,
    ({ jurisdiction }) => jurisdiction.id,
  );

  const guidesByJurisdiction = Object.values(byJurisdiction)
    .filter((group): group is typeof withJurisdiction => !!group)
    .map((group) => ({
      jurisdiction: group[0].jurisdiction,
      guides: group
        .map(({ guide }) => guide)
        .sort(
          (a, b) =>
            rank(a.data.category.id, GUIDE_CATEGORY_ORDER) -
              rank(b.data.category.id, GUIDE_CATEGORY_ORDER) ||
            a.data.title.localeCompare(b.data.title),
        ),
    }))
    .sort((a, b) =>
      a.jurisdiction.data.name.localeCompare(b.jurisdiction.data.name),
    );

  return { generalGuides, guidesByJurisdiction };
}
