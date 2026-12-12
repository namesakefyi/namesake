import { render } from "pele";
import { defineMdastPlugin } from "satteri";

// https://hideoo.dev/notes/starlight-add-mermaid-diagrams-using-pele
export function mermaid() {
  // Keep track of the number of Mermaid diagrams per page to generate unique SVG IDs.
  let count = 0;

  return defineMdastPlugin({
    name: "mermaid",
    // Visit every code block in the Markdown syntax tree.
    code(node) {
      // Leave non-Mermaid code blocks unchanged.
      if (node.lang !== "mermaid") return;

      // Render the Mermaid diagram to SVG using Pele.
      const { svg } = render(node.value, { idPrefix: `pele-${count++}` });

      // Replace the Mermaid code block with the rendered SVG as raw HTML.
      return { type: "html", value: svg };
    },
  });
}
