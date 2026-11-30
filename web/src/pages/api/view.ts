export const prerender = false;

import { env, waitUntil } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { isbot } from "isbot";
import { PageViewSchema, referrerHost } from "#lib/analytics/pageViewSchema";
import {
  deviceOf,
  engineOf,
  operatingSystemOf,
} from "#lib/analytics/userAgent";
import { todaysSalt, visitorId } from "#lib/analytics/visitor";
import { isRateLimited } from "#lib/utils/rateLimitByIp";
import { isAllowedOrigin } from "#lib/utils/requestOrigin";

const BODY_MAX_LENGTH = 4096;

export const POST: APIRoute = async ({ request }) => {
  if (!isAllowedOrigin(request)) {
    return new Response(null, { status: 403 });
  }
  if (await isRateLimited(env.VIEWS_RATE_LIMITER, request)) {
    return new Response(null, { status: 429 });
  }

  const userAgent = request.headers.get("User-Agent") ?? "";
  if (!userAgent || isbot(userAgent)) {
    return new Response(null, { status: 204 });
  }

  const length = Number(request.headers.get("Content-Length"));
  if (length > BODY_MAX_LENGTH) {
    return new Response(null, { status: 413 });
  }
  const text = await request.text();
  if (text.length > BODY_MAX_LENGTH) {
    return new Response(null, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  const result = PageViewSchema.safeParse(body);
  if (!result.success) return new Response(null, { status: 400 });

  const db = env.DB;
  const salts = env.VISITOR_SALTS;
  if (!db || !salts) return new Response(null, { status: 503 });

  const { path, referrer, width } = result.data;
  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const cf = (
    request as Request & { cf?: { country?: string; regionCode?: string } }
  ).cf;
  const country = cf?.country ?? null;

  waitUntil(
    (async () => {
      const visitor = await visitorId(await todaysSalt(salts), ip, userAgent);
      await db
        .prepare(
          "INSERT INTO page_views (path, referrer_host, visitor, screen_width, device, os, engine, country, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(
          path,
          referrerHost(referrer),
          visitor,
          width ?? null,
          deviceOf(userAgent),
          operatingSystemOf(userAgent),
          engineOf(userAgent),
          country,
          country === "US" ? (cf?.regionCode ?? null) : null,
        )
        .run();
    })(),
  );

  return new Response(null, { status: 204 });
};
