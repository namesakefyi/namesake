import { PDF, type PdfRef } from "@libpdf/core";
import { describe, expect, it } from "vitest";
import { fetchPdf } from "../fetchPdf";

const files = Object.keys(import.meta.glob("/src/content/pdfs/**/*.pdf"));

describe("PDF annotations", () => {
  it.each(files)("checks page annotation references in %s", async (file) => {
    // Avoid getPdfForm() because saving the PDF with @libpdf/core replaces
    // refs to missing objects with null, hiding them from this check
    const pdf = await PDF.load(new Uint8Array(await fetchPdf(file)));

    const resolve = (ref: PdfRef) => pdf.context.resolve(ref);
    const failures: string[] = [];

    for (const [index, page] of pdf.getPages().entries()) {
      if (!page.dict.has("Annots")) continue;
      const annotations = page.dict.getArray("Annots", resolve);
      const location = `Page ${index + 1}`;
      if (!annotations) {
        failures.push(`${location}: invalid /Annots array`);
        continue;
      }

      const seen = new Set<string>();
      for (const ref of annotations) {
        if (ref.type !== "ref") continue;

        const key = ref.toString();
        if (seen.has(key)) failures.push(`${location}: duplicate ${key}`);
        seen.add(key);

        const annotation = resolve(ref);
        if (!annotation) {
          failures.push(`${location}: missing object ${key}`);
        } else if (
          annotation.type !== "dict" ||
          !annotation.getName("Subtype", resolve) ||
          !annotation.getArray("Rect", resolve)
        ) {
          failures.push(`${location}: ${key} is not an annotation`);
        }
      }
    }

    expect(failures).toEqual([]);
  });
});
