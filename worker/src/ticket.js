const TICKET_TTL_SECONDS = 1800;
const TICKET_PATTERN = /^(\d{10,12})\.([0-9a-f]{64})$/;

async function hmacHex(secret, message) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function signDraftTicket(ip, secret, nowMs = Date.now()) {
  const ts = Math.floor(nowMs / 1000);
  const sig = await hmacHex(secret, `lab-draft\n${ts}\n${ip}`);
  return `${ts}.${sig}`;
}

export async function verifyDraftTicket(ticket, ip, secret, nowMs = Date.now()) {
  if (typeof ticket !== "string" || typeof secret !== "string" || !secret) return false;
  const match = ticket.match(TICKET_PATTERN);
  if (!match) return false;
  const [, tsRaw, sig] = match;
  const ts = Number(tsRaw);
  const age = Math.floor(nowMs / 1000) - ts;
  if (!Number.isSafeInteger(ts) || age < -60 || age > TICKET_TTL_SECONDS) return false;
  const expected = await hmacHex(secret, `lab-draft\n${tsRaw}\n${ip}`);
  let diff = 0;
  for (let i = 0; i < 64; i++) {
    diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  }
  return diff === 0;
}
