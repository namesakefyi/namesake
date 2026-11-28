export const prerender = false;

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { FormEventSchema } from "#lib/analytics/formEventSchema";

const ALLOWED_ORIGINS = ["https://namesake.fyi", "http://localhost:4321"];

export const POST: APIRoute = async ({ request }) => {
  const origin = request.headers.get("Origin") ?? "";
  if (!ALLOWED_ORIGINS.includes(origin)) {
    return new Response(null, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }

  const result = FormEventSchema.safeParse(body);
  if (!result.success) return new Response(null, { status: 400 });

  const db = env.DB;
  if (!db) return new Response(null, { status: 503 });

  const event = result.data;
  await db
    .prepare(
      "INSERT INTO form_events (event, form_id, placement, attempt_id, step_id, to_step_id, ms_active_on_step, error_type, field_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      event.event,
      event.form_id,
      event.placement,
      event.attempt_id ?? null,
      event.step_id ?? null,
      event.to_step_id ?? null,
      event.ms_active_on_step ?? null,
      event.error_type ?? null,
      event.field_name ?? null,
    )
    .run();

  return new Response(null, { status: 204 });
};
