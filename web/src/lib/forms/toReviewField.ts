import { formatFieldValue } from "#lib/utils/formatFieldValue";
import { smartquotes } from "#lib/utils/smartquotes";
import type { StepField } from "./getStepFields";
import type { FormData } from "./questions";
import { resolveText } from "./resolveText";

export interface ReviewField {
  id: string;
  label: string;
  value: string | undefined;
}

export function toReviewField(
  field: StepField,
  formData: FormData,
): ReviewField {
  return {
    id: field.id,
    label: smartquotes(resolveText(field.reviewLabel, formData)),
    value: formatFieldValue(field.type, formData[field.id], {
      options: field.options,
      currency: field.currency,
    }),
  };
}
