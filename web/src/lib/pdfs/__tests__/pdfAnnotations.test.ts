import { PDF, type PdfRef } from "@libpdf/core";
import { describe, expect, it } from "vitest";
import { fetchPdf } from "../fetchPdf";

const files = Object.keys(import.meta.glob("/src/content/pdfs/**/*.pdf"));

describe("PDF annotations", () => {
  async function checkAnnotations(file: string) {
    // Avoid getPdfForm() because saving the PDF with @libpdf/core replaces
    // refs to missing objects with null, hiding them from this check
    const pdf = await PDF.load(new Uint8Array(await fetchPdf(file)));

    const resolve = (ref: PdfRef) => pdf.context.resolve(ref);
    const invalidArrays: string[] = [];
    const duplicates: string[] = [];
    const missingObjects: string[] = [];
    const invalidAnnotations: string[] = [];

    for (const [index, page] of pdf.getPages().entries()) {
      if (!page.dict.has("Annots")) continue;
      const annotations = page.dict.getArray("Annots", resolve);
      const location = `Page ${index + 1}`;
      if (!annotations) {
        invalidArrays.push(`${location}: invalid /Annots array`);
        continue;
      }

      const seen = new Set<string>();
      for (const ref of annotations) {
        if (ref.type !== "ref") continue;

        const key = ref.toString();
        if (seen.has(key)) duplicates.push(`${location}: duplicate ${key}`);
        seen.add(key);

        const annotation = resolve(ref);
        if (!annotation) {
          missingObjects.push(`${location}: missing object ${key}`);
        } else if (
          annotation.type !== "dict" ||
          !annotation.getName("Subtype", resolve) ||
          !annotation.getArray("Rect", resolve)
        ) {
          invalidAnnotations.push(`${location}: ${key} is not an annotation`);
        }
      }
    }

    return { invalidArrays, duplicates, missingObjects, invalidAnnotations };
  }

  describe.each(files)("%s", (file) => {
    let results: ReturnType<typeof checkAnnotations> | undefined;
    const check = () => (results ??= checkAnnotations(file));

    it("uses valid /Annots arrays", async () => {
      expect((await check()).invalidArrays).toEqual([]);
    });

    it("does not include any duplicate annotations", async () => {
      expect((await check()).duplicates).toEqual([]);
    });

    it("does not reference missing objects", async () => {
      expect((await check()).missingObjects).toEqual([]);
    });

    it("references objects with an annotation subtype and rect", async () => {
      expect((await check()).invalidAnnotations).toEqual([]);
    });
  });
});
