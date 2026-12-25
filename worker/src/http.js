export const HOMEPAGE_ORIGIN = "https://gy-hou.github.io";
export const LAB_ORIGIN = "https://agent-ecology-lab.github.io";

function isLocalOrigin(origin) {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

export function isHomepageOrigin(origin) {
  return origin === HOMEPAGE_ORIGIN || isLocalOrigin(origin);
}

export function isLabOrigin(origin) {
  return origin === LAB_ORIGIN || origin === HOMEPAGE_ORIGIN || isLocalOrigin(origin);
}

export function corsHeaders(origin, allowFn = isHomepageOrigin, fallbackOrigin = HOMEPAGE_ORIGIN) {
  return {
    "Access-Control-Allow-Origin": allowFn(origin) ? origin : fallbackOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors },
  });
}

export function checkPost(request, origin, cors, allowFn = isHomepageOrigin) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return json({ error: "POST only" }, 405, cors);
  if (!allowFn(origin)) return json({ error: "Origin not allowed" }, 403, cors);
  return null;
}
