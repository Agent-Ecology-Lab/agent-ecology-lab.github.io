# Shared Contact & Agent Assistant Worker (`bot-gary-contact`)

Cloudflare Worker serving both:
1. **`POST /contact`** — Personal academic homepage (`https://gy-hou.github.io`) Turnstile-verified contact form.
2. **`POST /lab-chat` & `POST /lab-contact`** — Agent Ecology Lab (`https://agent-ecology-lab.github.io/contact/` & `/zh/contact/`) **Contact Agent Assistant** powered by **Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`)** over the Gemini Interactions `v1` API (`thinking_level: "minimal"`, `store: false`), grounded on `source/assets/ai/lab-assistant-index.md`.

Both entry points share the same `ContactLedger` SQLite Durable Object (per-IP 60s cooldown, 10/day per IP, 100/day global quota, UUID v4 idempotency) and signed Google Apps Script Gmail webhook delivering to `CONTACT_TO` (`garyofhou@gmail.com`) with `Reply-To` set to the visitor's email.

## Local Tests & Bundle Check

```bash
node --test worker/test/worker.test.mjs
wrangler deploy --config worker/wrangler.toml --dry-run
```

## Deploy & Configure Gemini API Key

```bash
wrangler secret put GEMINI_API_KEY --config worker/wrangler.toml
wrangler deploy --config worker/wrangler.toml
```

To update what the assistant knows about Agent Ecology Lab, edit `source/assets/ai/lab-assistant-index.md` and merge to `main` (live within ~5 minutes without redeploying the Worker).
