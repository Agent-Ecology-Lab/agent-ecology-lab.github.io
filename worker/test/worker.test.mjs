import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import worker, { ContactLedger } from "../src/index.js";
import { extractReplyAndDraft, resetChatStateForTests, stripFrontendMarkup } from "../src/lab-chat.js";
import { signDraftTicket } from "../src/ticket.js";

const homepageOrigin = "https://gy-hou.github.io";
const labOrigin = "https://agent-ecology-lab.github.io";
const scriptUrl = "https://script.google.com/macros/s/test_deployment-1/exec";
const google = { CONTACT_MAIL_WEBHOOK_URL: scriptUrl, CONTACT_MAIL_WEBHOOK_SECRET: "a7".repeat(32) };
const resultUrl = "https://script.googleusercontent.com/macros/echo?user_content_key=test";
const geminiUrl = "https://generativelanguage.googleapis.com/v1/interactions";
const rawIndexUrl =
  "https://raw.githubusercontent.com/Agent-Ecology-Lab/agent-ecology-lab.github.io/main/source/assets/ai/lab-assistant-index.md";

function fixture(t, settings = {}) {
  resetChatStateForTests();
  const db = new DatabaseSync(":memory:");
  const env = {
    CONTACT_FROM: "form@example.test",
    CONTACT_TO: "garyofhou@gmail.com",
    CONTACT_HASH_KEY: "test-only-hash-key",
    RESEND_API_KEY: "mock-resend",
    TURNSTILE_SECRET_KEY: "mock-turnstile",
    GEMINI_API_KEY: "mock-gemini-auth-key",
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
    geminiCalls: [],
    clock: Date.parse("2026-12-25T05:50:00Z"),
    googleResponse: () => Response.json({ accepted: true }),
    send: () => Response.json({ id: "mock-provider-id" }),
    verify: () => Response.json({ success: true, hostname: "gy-hou.github.io", action: "contact" }),
    indexResponse: () => new Response("# Lab Assistant Index\n- Project: GLEE · Economic Games", { status: 200 }),
    geminiResponse: () =>
      Response.json({
        id: "int_mock_1",
        status: "completed",
        steps: [
          { type: "thought", signature: "sig_1" },
          { type: "model_output", content: [{ type: "text", text: "We study Micro, Meso, and Macro agent systems." }] },
        ],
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
    if (url === rawIndexUrl || url === "https://agent-ecology-lab.github.io/assets/ai/lab-assistant-index.md") {
      return api.indexResponse();
    }
    if (url === geminiUrl) {
      const parsed = JSON.parse(init.body);
      api.geminiCalls.push({ headers: init.headers, body: parsed });
      return api.geminiResponse(parsed);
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

  const cross = await api.post("/contact", payload, { Origin: labOrigin });
  assert.equal(cross.status, 403);
});

test("POST /lab-chat calls Gemini 3.5 Flash-Lite via Interactions v1, extracts <contact_draft>, and delivers via /lab-contact", async (t) => {
  const api = fixture(t, { ...google, CONTACT_FROM: undefined, RESEND_API_KEY: undefined });
  api.geminiResponse = () =>
    Response.json({
      id: "int_mock_2",
      status: "completed",
      steps: [
        { type: "thought", signature: "sig_2" },
        {
          type: "model_output",
          content: [
            {
              type: "text",
              text: '已为你整理好合作邮件预览卡片，请核对后点击「确认发送」。\n<contact_draft>{"name":"Dr. Alice Chen (NUS)","replyEmail":"alice@nus.edu.sg","message":"Interested in collaborating on GLEE principal-agent loyalty experiments."}</contact_draft>',
            },
          ],
        },
      ],
    });

  const chatRes = await api.post("/lab-chat", {
    projectContext: "GLEE · 多智能体经济博弈",
    messages: [{ role: "user", content: "我是 NUS 的 Alice，想合作 GLEE 项目，邮箱 alice@nus.edu.sg" }],
  });
  assert.equal(chatRes.status, 200);
  assert.equal(chatRes.headers.get("Access-Control-Allow-Origin"), labOrigin);
  assert.equal(api.geminiCalls.length, 1);
  assert.equal(api.geminiCalls[0].headers["x-goog-api-key"], "mock-gemini-auth-key");
  assert.equal(api.geminiCalls[0].body.model, "gemini-3.5-flash-lite");
  assert.equal(api.geminiCalls[0].body.store, false);
  assert.deepEqual(api.geminiCalls[0].body.generation_config, { thinking_level: "minimal", max_output_tokens: 900 });
  assert.equal(api.geminiCalls[0].body.temperature, undefined);

  const data = await chatRes.json();
  assert.equal(data.reply, "已为你整理好合作邮件预览卡片，请核对后点击「确认发送」。");
  assert.ok(!data.reply.includes("contact_draft"));
  assert.deepEqual(data.draft, {
    name: "Dr. Alice Chen (NUS)",
    replyEmail: "alice@nus.edu.sg",
    message: "Interested in collaborating on GLEE principal-agent loyalty experiments.",
  });
  assert.match(data.draftTicket, /^\d{10,12}\.[0-9a-f]{64}$/);

  api.googleResponse = (url) => (url === scriptUrl ? Response.redirect(resultUrl, 302) : Response.json({ accepted: true }));
  const sendRes = await api.post("/lab-contact", {
    name: data.draft.name,
    replyEmail: data.draft.replyEmail,
    message: data.draft.message,
    requestId: crypto.randomUUID(),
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
  const expectedSig = createHmac("sha256", google.CONTACT_MAIL_WEBHOOK_SECRET)
    .update(envelope.timestamp + "\n" + envelope.payload)
    .digest("hex");
  assert.equal(envelope.signature, expectedSig);
});

test("POST /lab-chat formats multi-turn stateless history into Interactions v1 user_input and model_output steps", async (t) => {
  const api = fixture(t);
  const res = await api.post("/lab-chat", {
    messages: [
      { role: "user", content: "What does AEL study?" },
      { role: "assistant", content: "We study AI agents at Micro, Meso, and Macro scales." },
      { role: "user", content: "Tell me more about GLEE." },
    ],
  });
  assert.equal(res.status, 200);
  assert.deepEqual(api.geminiCalls[0].body.input, [
    { type: "user_input", content: [{ type: "text", text: "What does AEL study?" }] },
    { type: "model_output", content: [{ type: "text", text: "We study AI agents at Micro, Meso, and Macro scales." }] },
    { type: "user_input", content: [{ type: "text", text: "Tell me more about GLEE." }] },
  ]);
});

test("POST /lab-contact enforces required valid replyEmail, IP-bound non-expired draftTicket, and ContactLedger cooldown", async (t) => {
  const api = fixture(t);
  const ticket = await signDraftTicket("192.0.2.10", api.env.CONTACT_HASH_KEY, api.clock);

  const noEmail = await api.post("/lab-contact", {
    name: "Bob",
    replyEmail: "",
    message: "Want to collaborate",
    requestId: crypto.randomUUID(),
    draftTicket: ticket,
  });
  assert.equal(noEmail.status, 400);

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

  const oldTicket = await signDraftTicket("192.0.2.10", api.env.CONTACT_HASH_KEY, api.clock - 1900 * 1000);
  const expired = await api.post("/lab-contact", {
    name: "Bob",
    replyEmail: "bob@uni.edu",
    message: "Want to collaborate",
    requestId: crypto.randomUUID(),
    draftTicket: oldTicket,
  });
  assert.equal(expired.status, 403);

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

test("POST /lab-chat gracefully provides draft card & ticket if GEMINI_API_KEY is unset", async (t) => {
  const api = fixture(t, { GEMINI_API_KEY: "" });
  const res = await api.post("/lab-chat", {
    messages: [{ role: "user", content: "我想合作研究多智能体谈判，我的邮箱是 researcher@tsinghua.edu.cn" }],
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.draft.replyEmail, "researcher@tsinghua.edu.cn");
  assert.ok(data.draftTicket);
});

test("POST /lab-chat strips hallucinated HTML email preview cards while preserving prose and extracting <contact_draft>", async (t) => {
  const api = fixture(t);
  api.geminiResponse = () =>
    Response.json({
      id: "int_mock_html_leak",
      status: "completed",
      steps: [
        {
          type: "model_output",
          content: [
            {
              type: "text",
              text: [
                "非常感谢！请查看以下即将发送给 Agent Ecology Lab 团队的邮件预览：",
                "",
                '<div style="border: 1px solid #d1d5db; border-radius: 8px; padding: 16px; margin: 16px 0; background-color: #f9fafb; font-family: sans-serif;">',
                '  <p style="margin: 0 0 8px 0; font-weight: bold; color: #1f2937;">📧 Email Preview / 邮件预览</p>',
                '  <p style="margin: 4px 0; color: #4b5563;"><strong>To:</strong> Agent Ecology Lab Team</p>',
                '  <p style="margin: 4px 0; color: #4b5563;"><strong>Reply-To:</strong> xx@gmail.com</p>',
                '  <p style="margin: 4px 0; color: #4b5563;"><strong>Topic:</strong> Agent Planning & Research Collaboration</p>',
                '  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 12px 0;" />',
                '  <p style="margin: 0; color: #1f2937;">Hello AEL team, I am interested in collaborating and discussing research questions regarding agent planning.</p>',
                "</div>",
                "",
                "请点击下方按钮（或在界面中确认）进行确认发送，我们将尽快与你联系！",
                '<contact_draft>{"name":"","replyEmail":"xx@gmail.com","message":"Interested in discussing research questions regarding agent planning and potential collaboration with AEL."}</contact_draft>',
              ].join("\n"),
            },
          ],
        },
      ],
    });

  const res = await api.post("/lab-chat", {
    messages: [
      { role: "user", content: "你好，怎么合作呢？" },
      { role: "assistant", content: "请告诉我你的回复邮箱地址以及你希望交流的研究方向。" },
      { role: "user", content: "xx@gmail.com agent planning" },
    ],
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(!data.reply.includes("<div"));
  assert.ok(!data.reply.includes("<p"));
  assert.ok(!data.reply.includes("Reply-To:"));
  assert.equal(
    data.reply,
    "非常感谢！请查看以下即将发送给 Agent Ecology Lab 团队的邮件预览：\n\n请点击下方按钮（或在界面中确认）进行确认发送，我们将尽快与你联系！"
  );
  assert.deepEqual(data.draft, {
    name: "",
    replyEmail: "xx@gmail.com",
    message: "Interested in discussing research questions regarding agent planning and potential collaboration with AEL.",
  });

  // Nested HTML blocks, fenced HTML, angle-bracketed URLs, and statistical comparisons
  const cleaned = stripFrontendMarkup(
    'See <https://agent-ecology-lab.github.io/projects/> where p < 0.05 and <strong>deal rate</strong> held steady.\n```html\n<div class="card"><div>Fake UI</div></div>\n```'
  );
  assert.equal(
    cleaned,
    "See https://agent-ecology-lab.github.io/projects/ where p < 0.05 and **deal rate** held steady."
  );

  const fencedDraft = extractReplyAndDraft(
    'Ready below!\n```json\n<contact_draft>{"name":"Lin","replyEmail":"lin@ustc.edu.cn","message":"<p>Planning study</p>"}</contact_draft>\n```'
  );
  assert.equal(fencedDraft.reply, "Ready below!");
  assert.deepEqual(fencedDraft.draft, {
    name: "Lin",
    replyEmail: "lin@ustc.edu.cn",
    message: "Planning study",
  });
});
