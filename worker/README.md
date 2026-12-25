# Shared Contact & Agent Assistant Worker (`bot-gary-contact`)

Cloudflare Worker serving both:
1. **`POST /contact`** — Personal academic homepage (`https://gy-hou.github.io`) Turnstile-verified contact form.
2. **`POST /lab-chat` & `POST /lab-contact`** — Agent Ecology Lab (`https://agent-ecology-lab.github.io/contact/` & `/zh/contact/`) **Contact Agent Assistant** interactive Q&A and email confirmation card delivery.

Both entry points share the same `ContactLedger` SQLite Durable Object (per-IP 60s cooldown, 10/day per IP, 100/day global quota, UUID v4 idempotency) and signed Google Apps Script Gmail webhook delivering to `CONTACT_TO` (`garyofhou@gmail.com`) with `Reply-To` set to the visitor's email.

## Local Tests & Bundle Check

```bash
node --test worker/test/worker.test.mjs
wrangler deploy --config worker/wrangler.toml --dry-run
```

## Deploy & Configure LLM Secret

```bash
wrangler deploy --config worker/wrangler.toml
wrangler secret put DEEPSEEK_API_KEY --config worker/wrangler.toml
```

Existing secrets on `bot-gary-contact` (`CONTACT_TO`, `CONTACT_MAIL_WEBHOOK_URL`, `CONTACT_MAIL_WEBHOOK_SECRET`, `CONTACT_HASH_KEY`, `TURNSTILE_SECRET_KEY`) remain intact across deploys.
