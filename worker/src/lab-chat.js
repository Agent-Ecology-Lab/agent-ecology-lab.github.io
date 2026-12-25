import { mailbox, validClientIp } from "./contact.js";
import { json } from "./http.js";
import { signDraftTicket } from "./ticket.js";

const CONFIG = {
  defaultModel: "deepseek-flash",
  fallbackModel: "deepseek-chat",
  defaultBaseUrl: "https://api.deepseek.com/chat/completions",
  temperature: 0.2,
  maxReplyTokens: 900,
  maxTurns: 30,
  maxMessageChars: 1000,
  rateLimitPerMinute: 20,
  upstreamTimeoutMs: 28000,
  indexUrl: "https://agent-ecology-lab.github.io/assets/ai/lab-assistant-index.md",
  indexCacheMs: 5 * 60 * 1000,
  maxIndexChars: 32000,
};

const FALLBACK_LAB_INDEX = `# Agent Ecology Lab (AEL) — Built-in Knowledge Base
- Website: https://agent-ecology-lab.github.io/ (Chinese: https://agent-ecology-lab.github.io/zh/)
- GitHub: https://github.com/Agent-Ecology-Lab
- Identity: Agent Ecology Lab (AEL) is an independent, interdisciplinary research group studying how AI agents make decisions, pursue goals, interact, and adapt in environments shaped by scarcity, uncertainty, and competing interests. Institutional affiliations of members and collaborators are listed strictly for individual academic context.
- Three Research Scales:
  1. Micro (Individual agent): Planning, reasoning, trajectory retrieval, and decision-making under resource constraints.
  2. Meso (Multi-agent & principal-agent relationships): Principal-agent loyalty, multi-round negotiation, bargaining, and opponent modeling.
  3. Macro (Agent economies): Market competition, surplus distribution, collective welfare, and economic institutions.
- Featured Research Spotlight (GLEE): "Who gained from AI advice at the bargaining table?" In 10,881 randomized negotiations, agents with an LLM adviser earned 1.93 percentage points less of private valuation for their principals, while counterparts earned 1.70 percentage points more, with no statistically significant change in deal rates or total surplus. 32.1% of model offers sat at the principal's reservation price. Paper: Guangyu Hou, Shuo Yang, Khanh Chi Giang, Yijian Mei, "Task Success Can Mask Agent Loyalty Failures: Evidence from Surplus Redistribution in LLM Negotiation" (AAAI 2027 Workshop on Loyal Agents, accepted for a contributed talk).
- Active & Empirical Projects:
  - GLEE · Economic games (https://agent-ecology-lab.github.io/projects/glee-economic-games/)
  - ANL · Automated negotiation (https://agent-ecology-lab.github.io/projects/anl-automated-negotiation/)
  - SCML · Supply chain management league (https://agent-ecology-lab.github.io/projects/scml-supply-chain/)
  - HAN · Human-agent negotiation (https://agent-ecology-lab.github.io/projects/han-human-agent-negotiation/)
  - HI · Human-inspired negotiation (https://agent-ecology-lab.github.io/projects/hi-negotiation/)
  - WSDM Cup · Agentic search (https://agent-ecology-lab.github.io/projects/wsdm-agentic-search/)
  - FrontierOR · Operations research evaluation (https://agent-ecology-lab.github.io/projects/frontier-or/)
  - FinNLP · Financial reasoning & market agents (https://agent-ecology-lab.github.io/projects/finnlp-agents/)
- Additional Publication: Guangyu Hou, Khanh Chi Giang, Huaduo Li (2026), "Which Strategy Changes Matter? Evaluating Execution and Payoffs in GLEE Agent Development", NeurIPS 2026 IAB Workshop (GLEE competition track accepted, PMLR).
- Members: Guangyu Hou (Computer Science, University of Sydney; Finance, USTC; Economics & MIS), Shuo Yang, Khanh Chi Giang, Yijian Mei, Jiaqi Jiang. Research Collaborator: Yunhui Liu.`;

const RULES = `You are the Contact Agent Assistant of Agent Ecology Lab (AEL, https://agent-ecology-lab.github.io/).

How to respond:
- Reply in the same language the visitor writes in (English or Chinese). Keep answers clear, warm, scholarly, and concise (under 180 words).
- Base all facts about Agent Ecology Lab (research themes, projects, findings, papers, members, collaborators) strictly on the Lab Knowledge Index below. If a detail is not listed in the index, state that it is not listed on the website rather than guessing.
- Only share URLs that appear in the Lab Knowledge Index.
- Research collaboration & contact handoff:
  1. When a visitor wants to collaborate, discuss a project, join an academic exchange, or contact the team, warmly ask them to share their **reply email address** (required) and a brief summary of the project or research question they want to discuss (plus optional name/affiliation) if they have not provided an email address yet.
  2. As soon as the conversation contains BOTH a valid visitor email address AND their collaboration topic, question, or message for the team, write a brief natural confirmation inviting them to review the Email Preview Card below and click "Confirm & Send" ("确认发送"), AND append a single <contact_draft> JSON block at the very end of your response in this exact format:
<contact_draft>{"name":"Visitor name/affiliation or empty string","replyEmail":"visitor@domain.edu","message":"Structured, clear summary of who is reaching out, which AEL project or topic they are interested in, and their message"}</contact_draft>
  3. Never claim the email has already been sent—only clicking "Confirm & Send" on the preview card sends the email.`;

const REPLIES = {
  turnLimit: `This conversation has reached its ${CONFIG.maxTurns}-message limit. You can still submit the email preview card below or refresh to start a new chat. 本次对话已达 ${CONFIG.maxTurns} 条消息上限，你仍可直接发送下方的合作邮件卡片，或刷新页面重新开始。`,
  rateLimited: "You are sending messages too quickly. Please wait a minute and try again. 消息发送过于频繁，请稍等一分钟后再试。",
  missingKeyZh:
    "你好！我已收到你的留言意向。实时大模型问答密钥正在启用中，我已直接在下方为你打开合作邮件预览卡片——请填写或核对你的回复邮箱与合作内容，点击「确认发送」即可直接投递至实验室团队邮箱。",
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
  try {
    const res = await fetch(CONFIG.indexUrl, { signal: AbortSignal.timeout(4500) });
    if (res.ok) {
      const text = (await res.text()).replace(/<!--[\s\S]*?-->/g, "").trim().slice(0, CONFIG.maxIndexChars);
      if (text) {
        indexCache.content = text;
        indexCache.fetchedAt = now;
        return text;
      }
    }
  } catch {
    // Fall back to last cached index or built-in index.
  }
  return indexCache.content || FALLBACK_LAB_INDEX;
}

function sanitizeDraft(candidate) {
  if (!candidate || typeof candidate !== "object") return null;
  const replyEmail = typeof candidate.replyEmail === "string" ? candidate.replyEmail.trim().slice(0, 254) : "";
  if (!mailbox.test(replyEmail)) return null;
  const name = typeof candidate.name === "string" ? candidate.name.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 100) : "";
  const topic = typeof candidate.topic === "string" ? candidate.topic.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 160) : "";
  let message = typeof candidate.message === "string" ? candidate.message.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").trim() : "";
  if (topic && message && !message.includes(topic)) {
    message = `[${topic}]\n${message}`;
  } else if (topic && !message) {
    message = topic;
  }
  message = message.slice(0, 3200).trim();
  if (!message) return null;
  return { name, replyEmail, message };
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
  const cleanReply = rawText
    .replace(/<contact_draft>[\s\S]*?<\/contact_draft>/gi, "")
    .replace(/<contact_draft>[\s\S]*$/gi, "")
    .trim();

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

async function callChatCompletion(apiKey, baseUrl, model, systemPrompt, history) {
  const isDeepSeek = baseUrl.includes("api.deepseek.com");
  const payload = {
    model,
    messages: [{ role: "system", content: systemPrompt }, ...history],
    ...(isDeepSeek && model.startsWith("deepseek-flash") ? { thinking: { type: "disabled" } } : {}),
    temperature: CONFIG.temperature,
    max_tokens: CONFIG.maxReplyTokens,
    stream: false,
  };
  return fetch(baseUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(CONFIG.upstreamTimeoutMs),
  });
}

async function askLlm(env, systemPrompt, history) {
  const apiKey = (env.DEEPSEEK_API_KEY || env.LLM_API_KEY || "").trim();
  const baseUrl = (env.LLM_BASE_URL || CONFIG.defaultBaseUrl).trim();
  const primaryModel = (env.DEEPSEEK_MODEL || env.LLM_MODEL || CONFIG.defaultModel).trim();

  let res = await callChatCompletion(apiKey, baseUrl, primaryModel, systemPrompt, history);
  if (!res.ok && (res.status === 400 || res.status === 404) && primaryModel !== CONFIG.fallbackModel && baseUrl.includes("api.deepseek.com")) {
    res = await callChatCompletion(apiKey, baseUrl, CONFIG.fallbackModel, systemPrompt, history);
  }
  if (!res.ok) {
    throw new Error(`LLM HTTP ${res.status}`);
  }
  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error("Empty LLM reply");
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

  const apiKey = (env.DEEPSEEK_API_KEY || env.LLM_API_KEY || "").trim();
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
  const systemPrompt = `${RULES}${contextLine}\n\nLab Knowledge Index:\n\n${index}\n\nToday's date: ${today}.`;

  try {
    const rawReply = await askLlm(env, systemPrompt, history);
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
