import { ContactLedger, contact, labContact } from "./contact.js";
import { HOMEPAGE_ORIGIN, LAB_ORIGIN, checkPost, corsHeaders, isHomepageOrigin, isLabOrigin, json } from "./http.js";
import { labChat } from "./lab-chat.js";

export { ContactLedger };

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const pathname = new URL(request.url).pathname;

    if (pathname === "/contact") {
      const cors = corsHeaders(origin, isHomepageOrigin, HOMEPAGE_ORIGIN);
      const early = checkPost(request, origin, cors, isHomepageOrigin);
      if (early) return early;
      try {
        const response = await contact(request, env, new URL(origin).hostname);
        return new Response(response.body, {
          status: response.status,
          headers: { ...Object.fromEntries(response.headers), ...cors },
        });
      } catch {
        return json({ error: "unavailable" }, 503, cors);
      }
    }

    if (pathname === "/lab-chat") {
      const cors = corsHeaders(origin, isLabOrigin, LAB_ORIGIN);
      const early = checkPost(request, origin, cors, isLabOrigin);
      if (early) return early;
      try {
        return await labChat(request, env, cors);
      } catch {
        return json({ error: "unavailable" }, 503, cors);
      }
    }

    if (pathname === "/lab-contact") {
      const cors = corsHeaders(origin, isLabOrigin, LAB_ORIGIN);
      const early = checkPost(request, origin, cors, isLabOrigin);
      if (early) return early;
      try {
        const response = await labContact(request, env);
        return new Response(response.body, {
          status: response.status,
          headers: { ...Object.fromEntries(response.headers), ...cors },
        });
      } catch {
        return json({ error: "unavailable" }, 503, cors);
      }
    }

    const defaultCors = corsHeaders(origin, isLabOrigin, HOMEPAGE_ORIGIN);
    return json({ error: "Not found" }, 404, defaultCors);
  },
};
