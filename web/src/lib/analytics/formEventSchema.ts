import { z } from "astro/zod";
import { STEP_ID_MAX_LENGTH, STEP_ID_PATTERN } from "#constants/forms";
import { isFormId } from "#lib/forms/loadForm";

const DAY_MS = 24 * 60 * 60 * 1000;
export const ERROR_DETAILS_MAX_LENGTH = 500;
const durationMs = z.number().int().nonnegative().max(DAY_MS);
const stepId = z.string().max(STEP_ID_MAX_LENGTH).regex(STEP_ID_PATTERN);

export const FormEventSchema = z.object({
  event: z.enum([
    "form_started",
    "step_changed",
    "form_downloaded",
    "page_hidden",
    "page_restored",
    "blank_downloaded",
    "step_change_failed",
    "download_failed",
    "redownload_failed",
    "steps_load_failed",
  ]),
  form_id: z.string().refine(isFormId, { message: "Unknown form" }),
  attempt_id: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .optional(),
  step_id: stepId.optional(),
  to_step_id: stepId.optional(),
  ms_active_on_step: durationMs.optional(),
  error_details: z.string().max(ERROR_DETAILS_MAX_LENGTH).optional(),
});

export type FormEvent = z.infer<typeof FormEventSchema>;
