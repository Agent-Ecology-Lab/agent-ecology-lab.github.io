import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import worker, { ContactLedger } from "../src/index.js";
import { resetChatStateForTests } from "../src/lab-chat.js";
import { signDraftTicket } from "../src/ticket.js";

const homepageOrigin = "https://gy-hou.github.io";
const labOrigin = "https://agent-ecology-lab.github.io";
const scriptUrl = "https://script.google.com/macros/s/test_deployment-1/exec";
const google = { CONTACT_MAIL_WEBHOOK_URL: scriptUrl, CONTACT_MAIL_WEBHOOK_SECRET: "a7".repeat(32) };
const resultUrl = "https://script.googleusercontent.com/macros/echo?user_content_key=test";

function fixture(t, settings = {}) {
  resetChatStateForTests();
  const db = new DatabaseSync(":memory:");
  const env = {
    CONTACT_FROM: "form@example.test",
    CONTACT_TO: "garyofhou@gmail.com",
    CONTACT_HASH_KEY: "test-only-hash-key",
    RESEND_API_KEY: "mock-resend",
    TURNSTILE_SECRET_KEY: "mock-turnstile",
    DEEPSEEK_API_KEY: "mock-deepseek",
    ...settings,
  };
  const sql = {
    exec(query, ...params) {
      if (query.includes("CREATE TABLE")) {
        db.exec(query);
        return;
      }
      const stmt = db.prepare(query);
      if (!stmt.columns().length) return { rowsWritten: stmt.run(...params).changes };
      const rows = stmt.all(...params);
      return {
        one: () => {
          assert.equal(rows.length, 1);
          return rows[0];
        },
        toArray: () => rows,
      };
    },
  };
  const storage = {
    sql,
    transactionSync(fn) {
      db.exec("BEGIN");
      try {
        const result = fn();
        db.exec("COMMIT");
        return result;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
  let ledger = new ContactLedger({ storage }, env);
  env.CONTACT_LEDGER = {
    idFromName: (n) => n,
    get: () => ({ fetch: (...args) => ledger.fetch(new Request(...args)) }),
  };

  const api = {
    env,
    mails: [],
    checks: [],
    googleCalls: [],
    llmCalls: [],
    clock: Date.parse("2026-12-25T03:00:00Z"),
    googleResponse: () => Response.json({ accepted: true }),
    send: () => Response.json({ id: "mock-provider-id" }),
    verify: () => Response.json({ success: true, hostname: "gy-hou.github.io", action: "contact" }),
    indexResponse: () => new Response("# Lab Index\n- Project: GLEE · Economic games", { status: 200 }),
    llmResponse: () =>
      Response.json({
        choices: [{ message: { content: "We study Micro, Meso, and Macro agent systems." } }],
      }),
    restart: () => {
      ledger = new ContactLedger({ storage }, env);
    },
    post(path, body, overrides = {}) {
      const defaultOrigin = path.startsWith("/lab-") ? labOrigin : homepageOrigin;
      const headers = {
        Origin: defaultOrigin,
        "Content-Type": "application/json",
        "CF-Connecting-IP": "192.0.2.10",
        ...overrides,
      };
      return worker.fetch(
        new Request("https://bot-gary-contact.example" + path, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }),
        env
      );
    },
  };

  t.mock.method(Date, "now", () => api.clock);
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      api.checks.push(Object.fromEntries(init.body));
      return api.verify();
    }
    if (url === "https://api.resend.com/emails") {
      api.mails.push({ headers: init.headers, body: JSON.parse(init.body) });
      return api.send();
    }
    if (url === scriptUrl || url === resultUrl) {
      api.googleCalls.push({ url, ...init });
      return api.googleResponse(url);
    }
    if (url === "https://agent-ecology-lab.github.io/assets/ai/lab-assistant-index.md") {
      return api.indexResponse();
    }
    if (url === "https://api.deepseek.com/chat/completions") {
      const parsed = JSON.parse(init.body);
      api.llmCalls.push(parsed);
      return api.llmResponse(parsed);
    }
    throw new Error(`Unexpected network request in test: ${url}`);
  });
  t.after(() => db.close());
  return api;
}

test("preserves gy-hou.github.io POST /contact with Turnstile and signed Apps Script delivery", async (t) => {
  const api = fixture(t, { ...google, CONTACT_FROM: undefined, RESEND_API_KEY: undefined });
  api.googleResponse = (url) => (url === scriptUrl ? Response.redirect(resultUrl, 302) : Response.json({ accepted: true }));
  const payload = {
    requestId: crypto.randomUUID(),
    name: "Homepage Visitor",
    replyEmail: "visitor@gy-hou.test",
    message: "Hello from personal homepage",
    turnstileToken: "turnstile-ok",
  };
  const res = await api.post("/contact", payload);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { accepted: true });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), homepageOrigin);
  assert.equal(api.googleCalls.length, 2);

  // Rejects lab origin on /contact (scoped strictly to personal homepage + localhost)
  const cross = await api.post("/contact", payload, { Origin: labOrigin });
  assert.equal(cross.status, 403);
});

test("POST /lab-chat answers questions, extracts <contact_draft>, strips XML tags, and issues HMAC draftTicket", async (t) => {
  const api = fixture(t, { ...google, CONTACT_FROM: undefined, RESEND_API_KEY: undefined });
  api.llmResponse = () =>
    Response.json({
      choices: [
        {
          message: {
            content:
              '已为你整理好合作邮件预览卡片，请核对后点击「确认发送」。\n<contact_draft>{"name":"Dr. Alice Chen (NUS)","replyEmail":"alice@nus.edu.sg","message":"Interested in collaborating on GLEE principal-agent loyalty experiments."}</contact_draft>',
          },
        },
      ],
    });

  const chatRes = await api.post("/lab-chat", {
    projectContext: "GLEE · 多智能体经济博弈",
    messages: [{ role: "user", content: "我是 NUS 的 Alice，想合作 GLEE 项目，邮箱 alice@nus.edu.sg" }],
  });
  assert.equal(chatRes.status, 200);
  assert.equal(chatRes.headers.get("Access-Control-Allow-Origin"), labOrigin);
  const data = await chatRes.json();
  assert.equal(data.reply, "已为你整理好合作邮件预览卡片，请核对后点击「确认发送」。");
  assert.ok(!data.reply.includes("contact_draft"));
  assert.deepEqual(data.draft, {
    name: "Dr. Alice Chen (NUS)",
    replyEmail: "alice@nus.edu.sg",
    message: "Interested in collaborating on GLEE principal-agent loyalty experiments.",
  });
  assert.match(data.draftTicket, /^\d{10,12}\.[0-9a-f]{64}$/);

  // Now confirm & send via POST /lab-contact using that draftTicket
  api.googleResponse = (url) => (url === scriptUrl ? Response.redirect(resultUrl, 302) : Response.json({ accepted: true }));
  const reqId = crypto.randomUUID();
  const sendRes = await api.post("/lab-contact", {
    name: data.draft.name,
    replyEmail: data.draft.replyEmail,
    message: data.draft.message,
    requestId: reqId,
    draftTicket: data.draftTicket,
  });
  assert.equal(sendRes.status, 200);
  assert.deepEqual(await sendRes.json(), { accepted: true });

  const [signedPost] = api.googleCalls;
  const envelope = JSON.parse(signedPost.body);
  const mailPayload = JSON.parse(envelope.payload);
  assert.equal(mailPayload.to, "garyofhou@gmail.com");
  assert.equal(mailPayload.replyEmail, "alice@nus.edu.sg");
  assert.equal(mailPayload.name, "Dr. Alice Chen (NUS)");
  assert.match(mailPayload.message, /\[Agent Ecology Lab · Contact Agent Assistant\]/);
  assert.match(mailPayload.message, /Reply email: alice@nus\.edu\.sg/);

  const expectedSig = createHmac("sha256", google.CONTACT_MAIL_WEBHOOK_SECRET)
    .update(envelope.timestamp + "\n" + envelope.payload)
    .digest("hex");
  assert.equal(envelope.signature, expectedSig);
});

test("POST /lab-chat automatically falls back from deepseek-flash to deepseek-chat on model 400", async (t) => {
  const api = fixture(t);
  api.llmResponse = (reqBody) => {
    if (reqBody.model === "deepseek-flash") {
      return Response.json({ error: { message: "Model Not Exist" } }, { status: 400 });
    }
    return Response.json({ choices: [{ message: { content: "Fallback model succeeded." } }] });
  };
  const res = await api.post("/lab-chat", { messages: [{ role: "user", content: "What does AEL study?" }] });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.reply, "Fallback model succeeded.");
  assert.equal(api.llmCalls.length, 2);
  assert.equal(api.llmCalls[0].model, "deepseek-flash");
  assert.equal(api.llmCalls[1].model, "deepseek-chat");
});

test("POST /lab-contact enforces required valid replyEmail, IP-bound non-expired draftTicket, and ContactLedger cooldown", async (t) => {
  const api = fixture(t);
  const ticket = await signDraftTicket("192.0.2.10", api.env.CONTACT_HASH_KEY, api.clock);

  // Missing replyEmail rejected
  const noEmail = await api.post("/lab-contact", {
    name: "Bob",
    replyEmail: "",
    message: "Want to collaborate",
    requestId: crypto.randomUUID(),
    draftTicket: ticket,
  });
  assert.equal(noEmail.status, 400);

  // Ticket bound to a different IP rejected
  const wrongIp = await api.post(
    "/lab-contact",
    {
      name: "Bob",
      replyEmail: "bob@uni.edu",
      message: "Want to collaborate",
      requestId: crypto.randomUUID(),
      draftTicket: ticket,
    },
    { "CF-Connecting-IP": "192.0.2.99" }
  );
  assert.equal(wrongIp.status, 403);
  assert.deepEqual(await wrongIp.json(), { error: "ticket_expired" });

  // Expired ticket (>30m) rejected
  const oldTicket = await signDraftTicket("192.0.2.10", api.env.CONTACT_HASH_KEY, api.clock - 1900 * 1000);
  const expired = await api.post("/lab-contact", {
    name: "Bob",
    replyEmail: "bob@uni.edu",
    message: "Want to collaborate",
    requestId: crypto.randomUUID(),
    draftTicket: oldTicket,
  });
  assert.equal(expired.status, 403);

  // Valid submission succeeds, immediate second new message within 60s hits rate_limited
  const first = await api.post("/lab-contact", {
    name: "Bob",
    replyEmail: "bob@uni.edu",
    message: "Want to collaborate",
    requestId: crypto.randomUUID(),
    draftTicket: ticket,
  });
  assert.equal(first.status, 200);

  const second = await api.post("/lab-contact", {
    name: "Bob",
    replyEmail: "bob@uni.edu",
    message: "Second spam message",
    requestId: crypto.randomUUID(),
    draftTicket: ticket,
  });
  assert.equal(second.status, 429);
  assert.deepEqual(await second.json(), { error: "rate_limited" });
});

test("POST /lab-chat gracefully provides draft card & ticket even before DEEPSEEK_API_KEY is added", async (t) => {
  const api = fixture(t, { DEEPSEEK_API_KEY: "" });
  const res = await api.post("/lab-chat", {
    messages: [{ role: "user", content: "我想合作研究多智能体谈判，我的邮箱是 researcher@tsinghua.edu.cn" }],
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.draft.replyEmail, "researcher@tsinghua.edu.cn");
  assert.ok(data.draftTicket);
});
