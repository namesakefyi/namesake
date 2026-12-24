export const prerender = false;

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { isRateLimited } from "#lib/utils/rateLimitByIp";

export const GET: APIRoute = async ({ url, request }) => {
  const text = url.searchParams.get("text");
  if (!text) {
    return Response.json(
      { error: "Missing 'text'" },
      {
        status: 400,
        headers: { "content-type": "application/json" },
      },
    );
  }

  if (await isRateLimited(env.LOCATION_RATE_LIMITER, request)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  const geoapifyApiKey = env?.GEOAPIFY_API_KEY as string | undefined;

  if (!geoapifyApiKey) {
    return Response.json(
      { error: "Geoapify missing api key" },
      {
        status: 500,
      },
    );
  }

  const geoapify = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  geoapify.searchParams.set("text", text);
  geoapify.searchParams.set("filter", "countrycode:us");
  geoapify.searchParams.set("bias", "countrycode:us");
  geoapify.searchParams.set("format", "json");
  geoapify.searchParams.set("apiKey", geoapifyApiKey);

  const geoapifyResponse = await fetch(geoapify);

  if (!geoapifyResponse.ok) {
    const body = await geoapifyResponse.json();
    return Response.json(
      { error: "Geoapify request failed", body },
      { status: geoapifyResponse.status },
    );
  }

  const results = await geoapifyResponse.json();

  return Response.json(results);
};
