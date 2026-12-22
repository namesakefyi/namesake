import { defineMdastPlugin, type MdastContent, type MdastNode } from "satteri";

interface GlossaryTerm {
  term: string;
  slug: string;
}

function getTermPattern(term: string) {
  const pattern = /[^aeiou]y$/i.test(term)
    ? `${RegExp.escape(term.slice(0, -1))}(?:y|ies)`
    : `${RegExp.escape(term)}s?`;

  return term === term.toLowerCase() ? `(?i:${pattern})` : pattern;
}

export function glossaryLinks(terms: GlossaryTerm[], currentSlug: string) {
  const longestFirst = terms.toSorted(
    (first, second) => second.term.length - first.term.length,
  );
  const alternatives = longestFirst.map(
    ({ term }) => `(${getTermPattern(term)})`,
  );
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}-])(?:${alternatives.join("|")})(?![\\p{L}\\p{N}-])`,
    "gu",
  );
  const linkedSlugs = new Set([currentSlug]);

  return defineMdastPlugin({
    name: "glossary-links",
    text(node, context) {
      let ancestor: Readonly<MdastNode> | undefined = context.parent(node);
      while (ancestor) {
        if (ancestor.type === "link" || ancestor.type === "linkReference")
          return;
        ancestor = context.parent(ancestor);
      }

      const nodes: MdastContent[] = [];
      let position = 0;

      for (const match of node.value.matchAll(pattern)) {
        const [text, ...groups] = match;
        const { slug } = longestFirst[groups.indexOf(text)];
        if (linkedSlugs.has(slug)) continue;
        linkedSlugs.add(slug);

        nodes.push(
          { type: "text", value: node.value.slice(position, match.index) },
          {
            type: "link",
            url: `#${slug}`,
            children: [{ type: "text", value: text }],
          },
        );
        position = match.index + text.length;
      }

      if (nodes.length === 0) return;

      nodes.push({ type: "text", value: node.value.slice(position) });
      context.replaceNode(node, nodes);
    },
  });
}
