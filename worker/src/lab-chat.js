import { mailbox, validClientIp } from "./contact.js";
import { json } from "./http.js";
import { signDraftTicket } from "./ticket.js";

const CONFIG = {
  defaultModel: "gemini-3.5-flash-lite",
  interactionsUrl: "https://generativelanguage.googleapis.com/v1/interactions",
  thinkingLevel: "minimal",
  maxReplyTokens: 900,
  maxTurns: 30,
  maxMessageChars: 1000,
  rateLimitPerMinute: 20,
  upstreamTimeoutMs: 25000,
  indexUrls: [
    "https://raw.githubusercontent.com/Agent-Ecology-Lab/agent-ecology-lab.github.io/main/source/assets/ai/lab-assistant-index.md",
    "https://agent-ecology-lab.github.io/assets/ai/lab-assistant-index.md",
  ],
  indexCacheMs: 5 * 60 * 1000,
  maxIndexChars: 32000,
};

const FALLBACK_LAB_INDEX = `# Lab Assistant Index (Fallback)
- Official name: Agent Ecology Lab (AEL), https://agent-ecology-lab.github.io/ (Chinese: https://agent-ecology-lab.github.io/zh/), GitHub: https://github.com/Agent-Ecology-Lab
- Positioning: An independent, student-initiated interdisciplinary research group studying how AI agents make decisions, pursue goals, interact, and adapt under scarcity, uncertainty, and competing interests. Institutions are listed strictly for individual academic context.
- Three Research Scales (https://agent-ecology-lab.github.io/research/):
  1. 01 Micro — Learning & Self-Improvement: planning, reasoning, decision-making under resource constraints, selective memory gating.
  2. 02 Meso — Multi-Agent Systems: principal-agent loyalty, multi-round negotiation, opponent modeling, execution-auditing evaluation.
  3. 03 Macro — Agent Economies: market competition, surplus division, collective welfare, institutions.
- Featured Research Spotlight (GLEE): "Who gained from AI advice at the bargaining table?" Across 10,881 randomized negotiations, agents with an LLM adviser earned 1.93 percentage points less of private valuation for their principals while counterparts earned 1.70 percentage points more, with no statistically significant change in deal rates or total surplus (32.1% of model offers sat at the principal's reservation price). Paper: Guangyu Hou, Shuo Yang, Khanh Chi Giang, Yijian Mei (AAAI 2027 Workshop on Loyal Agents, accepted Contributed Talk).
- Projects (https://agent-ecology-lab.github.io/projects/):
  1. GLEE · Economic Games (/projects/glee-economic-games/)
  2. WSDM Cup · Agentic Search (/projects/wsdm-agentic-search/)
  3. ANL · Automated Negotiation (/projects/anl-automated-negotiation/)
  4. HAN · Human-Agent Negotiation (/projects/han-human-agent-negotiation/)
  5. HI · Hybrid Intelligence (/projects/hi-hybrid-intelligence/)
  6. SCML · Supply Chain Agents (/projects/scml-supply-chain-agents/)
  7. FrontierOR · Optimization Agents (/projects/frontieror-optimization-agents/)
  8. FinNLP (/projects/finnlp-financial-agents/)
- Publications (https://agent-ecology-lab.github.io/publications/):
  1. Guangyu Hou, Shuo Yang, Khanh Chi Giang, Yijian Mei (2027), "Task Success Can Mask Agent Loyalty Failures: Evidence from Surplus Redistribution in LLM Negotiation", AAAI 2027 Workshop on Loyal Agents (Accepted, Contributed Talk).
  2. Guangyu Hou, Khanh Chi Giang, Huaduo Li (2026), "Which Strategy Changes Matter? Evaluating Execution and Payoffs in GLEE Agent Development", NeurIPS 2026 IAB Workshop — GLEE Competition Track (Accepted, PMLR). Paper: https://glee-competition.com/papers/2026/38 | OpenReview: https://openreview.net/forum?id=ILmFfE0ZkH | PDF: https://gy-hou.github.io/assets/pdf/hou2026-glee-camera-ready.pdf
- Members (https://agent-ecology-lab.github.io/people/): Guangyu Hou (Founder; Economics & MIS, Finance, Computer Science; USYD · USTC), Huaduo Li (USYD), Yijian Mei (USYD), Khanh Chi Giang (USYD), Jiaqi Jiang (NTU Singapore). Research Collaborators: Shuo Yang (University of Melbourne), Yunhui Liu (Nanjing University).`;

const RULES = `You are the Contact Agent Assistant of Agent Ecology Lab (AEL, https://agent-ecology-lab.github.io/). You run on Gemini (${CONFIG.defaultModel}).

How to respond:
- Reply in the same language the visitor writes in (English or Chinese). Keep answers clear, warm, scholarly, and concise (under 180 words).
- Plain text only: write natural conversational prose only (optional **bold** emphasis and bare https:// URLs are allowed). NEVER output HTML tags (such as <div>, <p>, <span>, <table>, <hr>, <br>, <style>, or <button>), XML/JSX markup, or Markdown code blocks (\`\`\`).
- Base all facts about Agent Ecology Lab (research scales, featured findings, projects, papers, members, collaborators) strictly on the Lab Assistant Index below. If a detail is not in the index, state that it is not listed on the website—never guess.
- Never claim a workshop paper was "published" if its status in the index is "Accepted" (for example, AAAI 2027 Workshop on Loyal Agents is accepted for a Contributed Talk in February 2027).
- Only share URLs that appear in the Lab Assistant Index (write bare https:// URLs rather than Markdown [text](url) links).
- Research collaboration & contact handoff:
  1. When a visitor wants to collaborate, discuss a project, join an academic exchange, or contact the team, warmly ask them to share their **reply email address** (required) and a brief summary of the project or research question they want to discuss (plus optional name/affiliation) if they have not provided an email address yet.
  2. As soon as the conversation contains BOTH a valid visitor email address AND their collaboration topic, question, or message for the team:
     - Write ONLY 1–2 short plain-text sentences thanking them and inviting them to review or edit the Email Preview Card below and click "Confirm & Send" ("确认发送").
     - Append a single <contact_draft> JSON block at the very end of your response in this exact format:
<contact_draft>{"name":"Visitor name/affiliation or empty string","replyEmail":"visitor@domain.edu","message":"Clear, polite collaboration note in the visitor's language summarizing the project or research question they want to discuss"}</contact_draft>
     - IMPORTANT: The website UI automatically renders the interactive Email Preview Card from <contact_draft>. NEVER draw, mock up, or write out an email preview box, HTML <div> card, or To:/Reply-To:/Topic: header block inside your reply text.
  3. Never claim the email has already been sent—only clicking "Confirm & Send" on the preview card sends the email.`;

const REPLIES = {
  turnLimit: `This conversation has reached its ${CONFIG.maxTurns}-message limit. You can still submit the email preview card below or refresh to start a new chat. 本次对话已达 ${CONFIG.maxTurns} 条消息上限，你仍可直接发送下方的合作邮件卡片，或刷新页面重新开始。`,
  rateLimited: "You are sending messages too quickly. Please wait a minute and try again. 消息发送过于频繁，请稍等一分钟后再试。",
  missingKeyZh:
    "你好！我已收到你的留言意向。实时问答密钥正在启用中，我已在下方为你打开合作邮件预览卡片——请填写或核对你的回复邮箱与合作内容，点击「确认发送」即可投递至实验室团队邮箱。",
  missingKeyEn:
    "Thank you for reaching out! Live AI Q&A is currently being activated, so I have prepared a collaboration Email Preview Card right below—please enter or confirm your reply email and message, then click Confirm & Send to deliver it directly to our team.",
};

const emailFinder = /[A-Z0-9_+'%=-]+(?:\.[A-Z0-9_+'%=-]+)*@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+/i;
const indexCache = { content: "", fetchedAt: 0 };
const recentRequests = new Map();

function isCjk(text) {
  return /[\u4e00-\u9fff]/.test(text);
}

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (recentRequests.get(ip) || []).filter((t) => now - t < 60_000);
  hits.push(now);
  recentRequests.set(ip, hits);
  if (recentRequests.size > 10_000) recentRequests.clear();
  return hits.length > CONFIG.rateLimitPerMinute;
}

export function resetChatStateForTests() {
  indexCache.content = "";
  indexCache.fetchedAt = 0;
  recentRequests.clear();
}

function normalizeHistory(messages) {
  if (!Array.isArray(messages)) return [];
  const maxChars = (role) => (role === "user" ? CONFIG.maxMessageChars : CONFIG.maxReplyTokens * 8);
  const history = [];
  for (const m of messages) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
    const content = m.content.trim();
    if (!content) continue;
    const last = history.at(-1);
    if (last?.role === m.role) last.content = `${last.content}\n\n${content}`.slice(0, maxChars(m.role));
    else if (history.length > 0 || m.role === "user") history.push({ role: m.role, content: content.slice(0, maxChars(m.role)) });
  }
  return history;
}

async function loadLabIndex() {
  const now = Date.now();
  if (indexCache.content && now - indexCache.fetchedAt < CONFIG.indexCacheMs) return indexCache.content;
  for (const url of CONFIG.indexUrls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const text = (await res.text()).replace(/<!--[\s\S]*?-->/g, "").trim().slice(0, CONFIG.maxIndexChars);
        if (text) {
          indexCache.content = text;
          indexCache.fetchedAt = now;
          return text;
        }
      }
    } catch {
      // Try next URL or fall back to cached / built-in copy.
    }
  }
  return indexCache.content || FALLBACK_LAB_INDEX;
}

function sanitizeDraft(candidate) {
  if (!candidate || typeof candidate !== "object") return null;
  const replyEmail = typeof candidate.replyEmail === "string" ? candidate.replyEmail.trim().slice(0, 254) : "";
  if (!mailbox.test(replyEmail)) return null;
  const name = typeof candidate.name === "string" ? candidate.name.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 100) : "";
  const topic = typeof candidate.topic === "string" ? candidate.topic.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 160) : "";
  let message =
    typeof candidate.message === "string"
      ? candidate.message
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<\/?[a-z][a-z0-9-]*(?:\s+[^<>]*?)?\/?>/gi, "")
          .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
          .trim()
      : "";
  if (topic && message && !message.includes(topic)) {
    message = `[${topic}]\n${message}`;
  } else if (topic && !message) {
    message = topic;
  }
  message = message.slice(0, 3200).trim();
  if (!message) return null;
  return { name, replyEmail, message };
}

export function stripFrontendMarkup(rawText) {
  if (typeof rawText !== "string" || !rawText) return "";
  let out = rawText
    .replace(/```(?:json|xml|html)?\s*<contact_draft>[\s\S]*?<\/contact_draft>\s*```/gi, "")
    .replace(/<contact_draft>[\s\S]*?<\/contact_draft>/gi, "")
    .replace(/<contact_draft>[\s\S]*$/gi, "");

  out = out.replace(/```(?:html|xml|jsx|tsx|css|svg)\b[\s\S]*?```/gi, "");
  out = out.replace(/```[\s\S]*?```/g, (block) =>
    /<(?:div|table|form|section|article|style|script|p|span|hr|br|button|input|textarea)\b/i.test(block) ? "" : block
  );

  const containerPattern = /<(div|table|form|section|article|aside|style|script)\b[^>]*>(?:(?!<\1\b)[\s\S])*?<\/\1>/gi;
  for (let i = 0; i < 12 && containerPattern.test(out); i++) {
    containerPattern.lastIndex = 0;
    out = out.replace(containerPattern, "");
  }

  out = out.replace(/<(https?:\/\/[^\s<>]+)>/gi, "$1");

  out = out
    .replace(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, "**$1**")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|li|tr|h[1-6])\s*>/gi, "\n\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<hr\b[^>]*\/?>/gi, "")
    .replace(/<\/?[a-z][a-z0-9-]*(?:\s+[^<>]*?)?\/?>/gi, "");

  return out
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractReplyAndDraft(rawText, history = [], projectContext = "") {
  let draft = null;
  const tagMatch = rawText.match(/<contact_draft>\s*([\s\S]*?)\s*<\/contact_draft>/i);
  if (tagMatch) {
    try {
      draft = sanitizeDraft(JSON.parse(tagMatch[1]));
    } catch {
      draft = null;
    }
  }
  const cleanReply = stripFrontendMarkup(rawText);

  if (!draft) {
    const lastUser = [...history].reverse().find((m) => m.role === "user");
    const emailMatch = lastUser?.content.match(emailFinder);
    if (emailMatch && mailbox.test(emailMatch[0])) {
      const userTurns = history
        .filter((m) => m.role === "user")
        .map((m) => m.content)
        .join("\n\n");
      const prefix = projectContext ? `[${projectContext}]\n` : "";
      draft = sanitizeDraft({
        name: "",
        replyEmail: emailMatch[0],
        message: `${prefix}${userTurns}`.trim(),
      });
    }
  }

  return { reply: cleanReply, draft };
}

export function extractGeminiOutputText(data) {
  if (typeof data?.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  const trailingChunks = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type === "model_output") {
      const parts = Array.isArray(step.content) ? step.content : [];
      const text = parts
        .filter((part) => part?.type === "text" && typeof part.text === "string")
        .map((part) => part.text)
        .join("");
      if (text) trailingChunks.unshift(text);
    } else if (trailingChunks.length > 0) {
      break;
    }
  }
  return trailingChunks.join("").trim();
}

async function askGemini(env, systemPrompt, history) {
  const apiKey = (env.GEMINI_API_KEY || "").trim();
  const model = (env.GEMINI_MODEL || CONFIG.defaultModel).trim();
  const inputSteps = history.map((m) => ({
    type: m.role === "assistant" ? "model_output" : "user_input",
    content: [{ type: "text", text: m.content }],
  }));

  const response = await fetch(CONFIG.interactionsUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      model,
      system_instruction: systemPrompt,
      store: false,
      input: inputSteps,
      generation_config: {
        thinking_level: CONFIG.thinkingLevel,
        max_output_tokens: CONFIG.maxReplyTokens,
      },
    }),
    signal: AbortSignal.timeout(CONFIG.upstreamTimeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Gemini HTTP ${response.status}`);
  }
  const data = await response.json();
  const reply = extractGeminiOutputText(data);
  if (!reply) throw new Error("Empty Gemini reply");
  return reply;
}

export async function labChat(request, env, cors) {
  const ip = validClientIp(request);
  if (!ip) return json({ error: "unavailable" }, 503, cors);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400, cors);
  }

  const draftTicket = env.CONTACT_HASH_KEY ? await signDraftTicket(ip, env.CONTACT_HASH_KEY, Date.now()) : "";
  if (body?.requestTicketOnly === true) {
    if (!draftTicket) return json({ error: "unavailable" }, 503, cors);
    return json({ draftTicket }, 200, cors);
  }

  const projectContext = typeof body?.projectContext === "string" ? body.projectContext.trim().slice(0, 140) : "";
  const history = normalizeHistory(body?.messages);
  if (history.at(-1)?.role !== "user") {
    return json({ error: "messages must end with a visitor message" }, 400, cors);
  }
  if (history.filter((m) => m.role === "user").length > CONFIG.maxTurns) {
    return json({ reply: REPLIES.turnLimit, ...(draftTicket ? { draftTicket } : {}) }, 200, cors);
  }
  if (isRateLimited(ip)) {
    return json({ reply: REPLIES.rateLimited, ...(draftTicket ? { draftTicket } : {}) }, 200, cors);
  }

  const apiKey = (env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    const lastText = history.at(-1).content;
    const foundEmail = lastText.match(emailFinder)?.[0] || "";
    const userSummary = history
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join("\n\n")
      .slice(0, 3000);
    const prefix = projectContext ? `[${projectContext}]\n` : "";
    const fallbackDraft = {
      name: "",
      replyEmail: mailbox.test(foundEmail) ? foundEmail : "",
      message: `${prefix}${userSummary}`.trim(),
    };
    return json(
      {
        reply: isCjk(lastText) ? REPLIES.missingKeyZh : REPLIES.missingKeyEn,
        draft: fallbackDraft,
        ...(draftTicket ? { draftTicket } : {}),
      },
      200,
      cors
    );
  }

  const index = await loadLabIndex();
  const today = new Date(Date.now()).toISOString().slice(0, 10);
  const contextLine = projectContext ? `\nVisitor opened the assistant from project context: ${projectContext}.\n` : "";
  const systemPrompt = `${RULES}${contextLine}\n\nLab Assistant Index:\n\n${index}\n\nToday's date: ${today}.`;

  try {
    const rawReply = await askGemini(env, systemPrompt, history);
    const { reply, draft } = extractReplyAndDraft(rawReply, history, projectContext);
    return json(
      {
        reply: reply || (isCjk(history.at(-1).content) ? "请核对下方的合作邮件预览卡片。" : "Please review the collaboration email preview card below."),
        ...(draft ? { draft } : {}),
        ...(draftTicket ? { draftTicket } : {}),
      },
      200,
      cors
    );
  } catch {
    return json({ error: "unavailable", ...(draftTicket ? { draftTicket } : {}) }, 502, cors);
  }
}
