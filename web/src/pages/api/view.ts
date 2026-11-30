export const prerender = false;

import { env, waitUntil } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { UAParser } from "ua-parser-js";
import { isBot } from "ua-parser-js/bot-detection";
import {
  type PageView,
  PageViewSchema,
  referrerHost,
} from "#lib/analytics/pageViewSchema";
import { todaysSalt, visitorId } from "#lib/analytics/visitor";
import { isRateLimited } from "#lib/utils/rateLimitByIp";
import { isAllowedOrigin } from "#lib/utils/requestOrigin";

const BODY_MAX_LENGTH = 4096;

const status = (code: number) => new Response(null, { status: code });

export const POST: APIRoute = async ({ request }) => {
  if (!isAllowedOrigin(request)) return status(403);
  const userAgent = request.headers.get("User-Agent") ?? "";
  if (!userAgent || isBot(userAgent)) return status(204);
  if (await isRateLimited(env.VIEWS_RATE_LIMITER, request)) return status(429);

  const view = await readPageView(request);
  if (view instanceof Response) return view;

  const db = env.DB;
  const salts = env.VISITOR_SALTS;
  if (!db || !salts) return status(503);

  waitUntil(recordPageView(db, salts, request, userAgent, view));
  return status(204);
};

/**
 * Given a request, return its page view, or an error response when the body
 * is too large, not JSON or doesn't match the schema.
 */
async function readPageView(request: Request): Promise<PageView | Response> {
  if (Number(request.headers.get("Content-Length")) > BODY_MAX_LENGTH) {
    return status(413);
  }
  const text = await request.text();
  if (text.length > BODY_MAX_LENGTH) return status(413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return status(400);
  }
  const result = PageViewSchema.safeParse(body);
  return result.success ? result.data : status(400);
}

/** Insert a page view with its visitor ID, browser labels and location. */
async function recordPageView(
  db: D1Database,
  salts: KVNamespace,
  request: Request,
  userAgent: string,
  view: PageView,
): Promise<void> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const visitor = await visitorId(await todaysSalt(salts), ip, userAgent);
  const { browser, device, os, engine } = UAParser(userAgent);
  const { country = null, regionCode = null } =
    (request as Request & { cf?: { country?: string; regionCode?: string } })
      .cf ?? {};

  await db
    .prepare(
      "INSERT INTO page_views (path, referrer_host, visitor, screen_width, device, os, os_version, engine, browser, browser_version, browser_type, country, region, language, utm_source, utm_campaign, installed, not_found) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      view.path,
      referrerHost(view.referrer),
      visitor,
      view.width ?? null,
      device.type ?? (os.name ? "desktop" : null),
      os.name ?? null,
      os.version ?? null,
      engine.name ?? null,
      browser.name ?? null,
      browser.version ?? null,
      browser.type ?? null,
      country,
      regionCode,
      view.language ?? null,
      view.source ?? null,
      view.campaign ?? null,
      view.installed ? 1 : 0,
      view.notFound ? 1 : 0,
    )
    .run();
}
