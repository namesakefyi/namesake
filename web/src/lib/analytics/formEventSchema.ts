import { z } from "astro/zod";
import { isFormId } from "#lib/forms/loadForm";

const DAY_MS = 24 * 60 * 60 * 1000;
const durationMs = z.number().int().nonnegative().max(DAY_MS);
const stepId = z
  .string()
  .max(100)
  .regex(/^[a-z0-9-]+$/i);

export const FormEventSchema = z.object({
  event: z.enum([
    "form_started",
    "step_changed",
    "form_downloaded",
    "page_closed",
    "error_occurred",
    "blank_downloaded",
  ]),
  form_id: z.string().refine(isFormId, { message: "Unknown form" }),
  placement: z.enum(["form_page", "guide"]),
  attempt_id: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .optional(),
  step_id: stepId.optional(),
  to_step_id: stepId.optional(),
  ms_active_on_step: durationMs.optional(),
  error_type: z
    .enum([
      "validation",
      "download_failed",
      "redownload_failed",
      "steps_load_failed",
    ])
    .optional(),
  field_name: z
    .string()
    .max(200)
    .regex(/^[\w.[\]-]+$/)
    .optional(),
});

export type FormEvent = z.infer<typeof FormEventSchema>;

export const FormAttemptSummarySchema = z.object({
  active_ms: durationMs,
  slowest_step_id: stepId.optional(),
  slowest_step_ms: durationMs.optional(),
  back_count: z.number().int().nonnegative().max(10_000),
});

export type FormAttemptSummary = z.infer<typeof FormAttemptSummarySchema>;
