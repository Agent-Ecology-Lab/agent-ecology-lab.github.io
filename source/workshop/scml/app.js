"use strict";
const $ = (sel) => document.querySelector(sel);
const app = $("#app"),
  modal = $("#dialog");
const { workshopBase, apiOrigin } = document.documentElement.dataset;
const workshop = workshopBase === "/workshop/";
const unified = workshop || document.documentElement.classList.contains("ael-unified");
const factoryBase = workshop ? workshopBase + "scml/" : "./";
// The workshop is static. Only the designated API may receive a seat token.
if (apiOrigin !== undefined && apiOrigin !== "https://67.216.201.89") {
  throw new Error("Unrecognized SCML API origin");
}
const apiBase = apiOrigin ? apiOrigin + "/scml/api/" : new URL("./api/", location.href).href;
let english = unified ? document.documentElement.lang.startsWith("en") : localStorage.getItem("scml.en") === "true";
const tr = (zh, en) => (english ? en : zh);
const day = (d) => tr("第 " + (d + 1) + " 天", "Day " + (d + 1));
const roleName = (r) => (r === "buyer" ? tr("下游采购", "Buyer") : tr("上游销售", "Seller"));
const trackName = (t) => (t === "oneshot" ? "OneShot" : "Standard");
const money = (n) => (Math.abs(n) < 0.005 ? "0.00" : n.toFixed(2));
const sign = (n) => (n >= 0.005 ? "+" : "") + money(n);
const tone = (n) => (n < -0.005 ? "loss" : n >= 0.005 ? "gain" : "");
const tags = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  duo: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M16 4a4 4 0 0 1 0 8m2 2a6 6 0 0 1 4 6v1"/>',
  enter: '<path d="M13 4h8v16h-8M3 12h13m-6-6 6 6-6 6"/>',
  guide: '<path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1ZM12 6v15"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  cart: '<path d="M2 4h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  truck:
    '<path d="M3 17H1V5h13v12H8m6-9h5l4 5v4h-2m-5 0h-2"/><circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/>',
  box: '<path d="m12 2 10 5v10l-10 5-10-5V7zM2 7l10 5 10-5m-10 5v10M7 4.5l10 5"/>',
  factory: '<path d="M2 21V4h4l1 9 7-5v5l8-5v13Zm4-4h1m4 0h1m4 0h1"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  bars: '<path d="M3 4v16h18M8 15v-4m5 4V5m5 10V8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>',
  roll: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1m4 4h.1m4 4h.1m-.1-8h.1M8 16h.1" stroke-width="3"/>',
};
const icon = (id) => '<svg aria-hidden="true" viewBox="0 0 24 24" class="ico">' + tags[id] + "</svg>";
const button = (action, label, cls = "", args = "") =>
  `<button type="button" class="${cls}" data-do="${action}" ${args}>${label}</button>`;
const selected = (yes) => 'aria-pressed="' + yes + '"';
const setup = { mode: "solo", track: "oneshot", role: "buyer", seed: 42 };
let room = null,
  token = sessionStorage.getItem("scml.seat"),
  draft = {},
  busy = false,
  timer,
  toastTimer,
  reviewDay = null;
const codeInLink = location.hash.slice(1).toUpperCase();
let invite = /^[A-Z2-9]{8}$/.test(codeInLink) ? codeInLink : "";
if (invite) setup.mode = "join";

// Keep a private random handle in this tab. A seat credential never becomes a
// game-history key, and neither credentials nor invitations enter localStorage.
const historyKey = "ael-scml-v1";
const runKey = "scml.run-id";
function rememberSettlement() {
  const { game: g, track, role } = room;
  if (!g || !["review", "done"].includes(g.phase) || !g.history.length) return;
  try {
    let id = sessionStorage.getItem(runKey);
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
      sessionStorage.setItem(runKey, id);
    }
    const entry = {
      id, time: Date.now(), track, role, days: g.history.length, done: g.phase === "done",
      profit: g.balance - g.history[0].opening,
      daily: g.history.map((day) => day.profit),
    };
    // Two tabs can settle the two seats together. Serialize their writes when
    // Web Locks are available. A refresh must not change the settlement time.
    const save = () => {
      const saved = JSON.parse(localStorage.getItem(historyKey) || "[]");
      if (!Array.isArray(saved)) return;
      const previous = saved.find((item) => item?.id === id);
      if (previous && (previous.done || (previous.days >= entry.days && !entry.done))) return;
      const rows = [entry, ...saved.filter((item) => item && item.id !== id)].slice(0, 30);
      localStorage.setItem(historyKey, JSON.stringify(rows));
    };
    if (navigator.locks) navigator.locks.request(historyKey, save).catch(() => {});
    else save();
  } catch {
    // Storage may be unavailable or full. The game and replay still work.
  }
}

function publishBusy() {
  if (unified) {
    const active = Boolean(token && room?.game?.phase !== "done");
    window.dispatchEvent(new CustomEvent("ael:busy", { detail: active }));
  }
}

if (unified) {
  document.querySelector('meta[name="theme-color"]').content = "#fbfbf8";
  window.addEventListener("ael:language", (event) => {
    if (!["en", "zh"].includes(event.detail)) return;
    english = event.detail === "en";
    if (token && !room) return;
    // Market drafts live in draft[]. Keep partially entered lobby inputs,
    // the what-if slider and any expanded logs in place as well.
    const fields = ["#seed", "#code", "#trial"].filter((id) => $(id)).map((id) => [id, $(id).value]);
    const expanded = [...app.querySelectorAll("details[open]")].map((el) => el.classList[0]);
    render();
    for (const [id, value] of fields) if ($(id)) $(id).value = value;
    if ($("#trial")) trial();
    for (const el of app.querySelectorAll("details")) el.open = expanded.includes(el.classList[0]);
    if (modal.open) guide();
  });
}

function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 4000);
}
async function request(route, body) {
  const headers = {};
  if (token && route !== "create" && route !== "join") headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(apiBase + route, {
    method: body ? "POST" : "GET",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "origin",
    body: JSON.stringify(body),
    headers,
    signal: AbortSignal.timeout(14000),
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) {
      clearSeat();
      render();
    }
    const err = new Error(
      english
        ? {
            401: "Room closed or seat expired.",
            404: "Unknown, expired or full room.",
            409: "Turn changed or invalid offer. Check the latest state.",
            429: data.code === "rate_limit" ? "Please wait 20 seconds before creating another room." : "All rooms are in use.",
          }[response.status] || "Check your request and try again."
        : data.error,
    );
    err.status = response.status;
    throw err;
  }
  return data;
}
function clearSeat() {
  sessionStorage.removeItem("scml.seat");
  if (unified) sessionStorage.removeItem(runKey);
  token = null;
  room = null;
  draft = {};
  reviewDay = null;
  clearTimeout(timer);
}
function update(data) {
  if (data.token) {
    token = data.token;
    sessionStorage.setItem("scml.seat", token);
    if (unified) sessionStorage.removeItem(runKey);
    history.replaceState(null, "", location.pathname);
    invite = "";
  }
  if (room?.game?.revision !== data.game?.revision || room?.code !== data.code) {
    draft = {};
    reviewDay = null;
    window.scrollTo(0, 0);
  }
  room = data;
  if (unified) rememberSettlement();
  render();
}
function schedule() {
  clearTimeout(timer);
  if (token && (!room || room.waiting || (room.mode === "duo" && room.game.phase !== "done"))) {
    timer = setTimeout(refresh, room?.game?.canAct ? 3500 : 900);
  }
}
async function refresh() {
  const current = token;
  if (busy || !current) return;
  try {
    const data = await request("state");
    if (busy || current !== token) return;
    if (
      !room ||
      room.waiting !== data.waiting ||
      (data.game && data.game.revision > room.game.revision) ||
      (data.game && data.game.revision === room.game.revision && data.game.canAct !== room.game.canAct)
    )
      update(data);
  } catch (err) {
    toast(err.status ? err.message : tr("连接中断，正在重新连接…", "Connection lost. Reconnecting…"));
  } finally {
    schedule();
  }
}
async function send(route, body) {
  if (busy) return;
  busy = true;
  clearTimeout(timer);
  app.setAttribute("aria-busy", "true");
  try {
    const data = await request(route, body);
    if (route === "leave") {
      clearSeat();
      setup.mode = "solo";
      render();
    } else update(data);
  } catch (err) {
    toast(err.status ? err.message : tr("连接失败，请检查本地服务。", "Cannot reach the game server."));
    if (token && route === "act") {
      try {
        update(await request("state"));
      } catch {
        /* retry on the next refresh */
      }
    }
  } finally {
    busy = false;
    app.removeAttribute("aria-busy");
    schedule();
  }
}
function render() {
  document.documentElement.lang = english ? "en" : "zh-CN";
  document.title = tr("SCML 工厂模拟器", "SCML Factory Lab") + " · Agent Ecology Lab";
  if (unified) {
    $("#scml-title").hidden = false;
    $("#scml-title").innerHTML = "<span>SCML</span> / " + tr("供应链管理", "Supply chain");
    publishBusy();
  }
  $("#nav").innerHTML =
    button("guide", icon("guide") + tr(unified ? "玩法说明" : "玩法与架构", "How it works"), "link") +
    (unified ? "" : button("lang", icon("globe") + (english ? "中文" : "EN"), "link")) +
    (room ? button("leave", tr("退出", "Leave"), "outline") : "");
  if (!room) lobby();
  else if (room.waiting) waiting();
  else if (room.game.phase === "play") market();
  else review();
}
function lobby() {
  const single = setup.mode === "solo",
    join = setup.mode === "join",
    buy = setup.role === "buyer";
  const choice = (key, val, title, desc) =>
    button(
      "pick",
      `<span><b>${title}</b><small>${desc}</small></span><i></i>`,
      "choice",
      `data-key="${key}" data-value="${val}" ${selected(setup[key] === val)}`,
    );
  const tab = (id, ico, label) =>
    button(
      "pick",
      icon(ico) + label,
      "",
      `data-key="mode" data-value="${id}" ${selected(setup.mode === id)}`,
    );
  app.innerHTML = `<div class="lobby">
    <section class="hero">
      ${unified ? "" : '<div class="eyebrow"><i></i>SUPPLY CHAIN MANAGEMENT LEAGUE</div>'}
      <h1>${unified ? "" : "<span>SCML</span> "}${tr("工厂模拟器", "Factory Lab")}</h1>
      <p>${tr(
        "接管一家工厂，同时和三家伙伴谈订单。<br>用三天的盈亏，读懂你的每一次报价。",
        "Run a factory. Negotiate with three partners at once.<br> See what each decision costs over three days.",
      )}</p>
      <img src="${factoryBase}factory.svg" alt="${tr(
        "上游工厂向下游工厂运送中间品",
        "Goods moving between two factories",
      )}">
    </section>
    <section class="panel setup">
      <div class="tabs">${tab("solo", "user", tr("单人练习", "Solo"))}${tab(
        "duo",
        "duo",
        tr("双人开房", "Host"),
      )}${tab("join", "enter", tr("加入房间", "Join"))}</div>
      ${
        join
          ? `<form id="join"><h2>${tr("加入队友的工厂", "Join your teammate")}</h2>
        <p>${tr(
          "输入队友分享的 8 位房间码，你会接管供应链另一端的工厂。",
          "Enter the 8-character room code to run the factory on the other side.",
        )}</p>
        <label>${tr(
          "房间码",
          "Room code",
        )}<input id="code" value="${invite}" placeholder="XXXXXXXX" maxlength="8" minlength="8" required autocomplete="off" autocapitalize="characters"></label>
        <button class="primary wide">${tr("加入房间", "Join room")}${icon("arrow")}</button></form>`
          : `<form id="create">
        <h3>${tr("选择赛道", "Choose a track")}</h3>
        ${choice(
          "track",
          "oneshot",
          "OneShot <em>" + tr("入门", "Basics") + "</em>",
          tr("当天交付，单价固定，专注分配数量。", "Fixed prices. Balance today’s quantities."),
        )}
        ${choice(
          "track",
          "standard",
          "Standard",
          tr("协商价格和交期，管理跨日库存。", "Negotiate price and delivery. Manage stock."),
        )}
        <h3>${tr("你的工厂", "Your factory")}</h3>
        <div class="pair">${button(
          "pick",
          icon("cart") + roleName("buyer"),
          "outline",
          'data-key="role" data-value="buyer" ' + selected(buy),
        )}
         ${button(
           "pick",
           icon("truck") + roleName("seller"),
           "outline",
           'data-key="role" data-value="seller" ' + selected(!buy),
         )}</div>
        <p class="hint">${
          single
            ? buy
              ? tr(
                  "从上游采购中间品，加工后交付给终端客户。",
                  "Buy inputs, produce goods and fill customer orders.",
                )
              : tr(
                  "把收到的原料加工成中间品，卖给下游工厂。",
                  "Process raw materials and sell inputs downstream.",
                )
            : tr(
                "队友将接管另一端的工厂，其余四家由电脑经营。",
                "Your teammate takes the other side. Four bots fill the market.",
              )
        }</p>
        <div class="seed"><label for="seed">${tr(
          "场景种子",
          "Scenario seed",
        )}</label><input id="seed" type="number" min="0" max="999999" required value="${setup.seed}">
          ${button(
            "random",
            icon("roll"),
            "link",
            'aria-label="' + tr("随机种子", "Random seed") + '"',
          )}</div>
        <button class="primary wide">${
          single ? tr("开始单人练习", "Start practice") : tr("创建双人房间", "Create room")
        }${icon("arrow")}</button>
      </form>`
      }
    </section>
    </div>
    <footer><span>SCML 0.9.0&nbsp;&nbsp; / &nbsp;&nbsp;NegMAS 0.19.1</span><span>${tr(
      "2027 教学场景",
      "2027 practice world",
    )}　·　${tr(
      "2 层供应链　/　6 家工厂　/　3 个交易日",
      "2 levels　/　6 factories　/　3 days",
    )}</span></footer>`;
}
function waiting() {
  app.innerHTML = `<section class="panel wait"><div class="eyebrow"><i></i>${trackName(
    room.track,
  )} · ${roleName(room.role)}</div>
    <h2>${tr("等待队友加入", "Waiting for your teammate")}</h2>
    <p>${tr(
      "把下方房间码分享给队友。两人入座后，采购方先报价。",
      "Share the room code. The buyer opens once both seats are taken.",
    )}</p>
    <div class="code">${room.code}</div>
    ${button("copy", icon("copy") + tr("复制邀请链接", "Copy invite link"), "primary wide")}
    <a class="join-tab" href="${factoryBase}#${room.code}" target="_blank" rel="noopener noreferrer">${tr(
      "在新标签页打开队友席位",
      "Open teammate seat in a new tab",
    )} ↗</a>
    ${
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
        ? "<small>" +
          tr("本机邀请链接只在这台电脑上有效。", "This loopback invite only works on this computer.") +
          "</small>"
        : ""
    }</section>`;
}

function heading(title) {
  const g = room.game;
  return `<div class="page-head"><div><div class="eyebrow"><i></i>${trackName(room.track)} · ${roleName(
    room.role,
  )} ${g.id} · ${room.mode === "duo" ? room.code : tr("单人", "Solo")}</div>
    <h2>${title}</h2></div><div class="days">${Array.from(
      { length: g.days },
      (_, i) =>
        `<span class="${i === g.day ? "current" : i < g.day ? "past" : ""}">${
          i < g.day ? icon("check") : ""
        }${day(i)}</span>`,
    ).join("")}</div></div>`;
}
function pipeline() {
  const buy = room.role === "buyer";
  const node = (id, label, text, active) =>
    `<div class="node ${active ? "active" : ""}">${icon(
      id,
    )}<div><b>${label}</b><small>${text}</small></div></div>`;
  const other = room.mode === "duo" ? tr("队友 + 2 家电脑", "Teammate + 2 bots") : tr("3 家电脑", "3 bots");
  const you = tr("你的工厂", "Your factory");
  return (
    '<div class="pipeline">' +
    [
      node("box", tr("原料市场", "Inputs"), tr("外生供应", "External supply")),
      node("factory", tr("上游加工", "Upstream"), buy ? other : you, !buy),
      node("factory", tr("下游制造", "Downstream"), buy ? you : other, buy),
      node("cart", tr("终端客户", "Customers"), tr("外生需求", "External demand")),
    ].join(icon("arrow")) +
    "</div>"
  );
}
const summary = (o) => (o ? `${o[0]} ${tr("件", "units")} × ${o[2]} · ${day(o[1])}` : "—");
const metric = (key, value) => `<div><small>${key}</small><strong>${value}</strong></div>`;
const line = (key, value, cls = "") =>
  `<div class="line"><span>${key}</span><b class="${cls}">${value}</b></div>`;
const partner = (id) => (room.game.humans.includes(id) ? tr("队友", "Teammate") : tr("电脑", "Bot"));
function table(t, idx) {
  const g = room.game,
    id = t.partner,
    o = t.offer;
  const target = Math.max(0, g.need),
    count = g.talks.filter((t) => t.mine).length;
  const qty = count ? Math.floor(target / count) + (idx < target % count ? 1 : 0) : 0;
  const [q, time, p] = t.bounds;
  const initial = [Math.min(q[1], Math.max(q[0], qty)), time[0], Math.round((p[0] + p[1]) / 2)];
  const move = (draft[id] ??= { kind: o ? "" : qty ? "offer" : "end", offer: initial });
  const action = (kind, text) =>
    button("kind", text, kind, `data-partner="${id}" data-value="${kind}" ${selected(kind === move.kind)}`);
  const input = (key, bounds, label) => {
    const value = move.offer[key];
    if (bounds[0] === bounds[1])
      return `<label>${label}<span class="fixed">${key === 1 ? day(value) : value}</span></label>`;
    const name = `data-id="${id}" data-field="${key}"`;
    return `<label>${label}${
      key === 1
        ? `<select ${name}>${Array.from({ length: bounds[1] - bounds[0] + 1 }, (_, n) => n + bounds[0])
            .map(
              (d) =>
                '<option value="' + d + '" ' + (value === d ? "selected" : "") + ">" + day(d) + "</option>",
            )
            .join("")}</select>`
        : `<input type="number" inputmode="numeric" ${name} min="${bounds[0]}" max="${bounds[1]}" value="${
            value ?? ""
          }" required>`
    }</label>`;
  };
  const active = t.mine && g.canAct;
  return `<article class="neg">
    <div class="row"><span class="agent ${t.human ? "person" : ""}">${icon(
      t.human ? "duo" : "factory",
    )}${partner(id)} ${id}</span>
      <span class="quote">${
        o
          ? (t.mine ? tr("对方报 ", "Received ") : tr("我方报 ", "Sent ")) + summary(o)
          : tr("尚未报价", "No offer yet")
      }</span>
      <div class="actions">${
        active
          ? (o ? action("accept", tr("接受", "Accept")) : "") +
            (!t.final ? action("offer", o ? tr("还价", "Counter") : tr("报价", "Offer")) : "") +
            action("end", tr("结束", "End"))
          : tr("等待回应", "Awaiting reply")
      }</div>
    </div>
    ${
      active && move.kind === "offer"
        ? `<div class="fields">${input(0, q, tr("数量", "Quantity") + " " + q.join("–"))}
      ${input(1, time, tr("交期", "Delivery"))}${input(
        2,
        p,
        tr("单价", "Price") + (p[0] !== p[1] ? " " + p.join("–") : ""),
      )}</div>`
        : ""
    }
  </article>`;
}

function market() {
  const g = room.game,
    buy = room.role === "buyer",
    os = room.track === "oneshot";
  const turn = g.canAct,
    round = Math.floor(Math.max(0, ...g.talks.map((t) => t.step)) / 2) + 1;
  const advice = !turn
    ? tr(
        "轮到队友操作，收到回应后本页会自动更新。",
        "Your teammate is acting. This page updates automatically.",
      )
    : g.talks.some((t) => t.mine && t.final)
      ? tr(
          "最后一次回应，只能接受当前报价或结束谈判。",
          "Final response. Accept the current offer or end the negotiation.",
        )
      : g.talks.some((t) => t.mine && t.offer)
        ? tr(
            "逐家选择回应。接受即按对方原报价成交，结束只关闭这一家。",
            "Respond to each partner. Accept binds their offer. End closes only this negotiation.",
          )
        : tr(
            "已按今日缺口均分草稿。可修改数量，或结束其中一场谈判。",
            "Drafts split today’s gap. Edit the quantities or end individual talks.",
          );
  const left = Math.max(0, g.need),
    title = buy ? tr("今日还需采购", "Still to buy") : tr("今日还可销售", "Still to sell");
  const due = g.deals.filter((d) => d.offer[1] >= g.day);
  app.innerHTML =
    heading(turn ? tr("轮到你决策", "Your move") : tr("等待队友回应", "Waiting for teammate")) +
    pipeline() +
    `<div class="columns">
    <section class="panel board">
      <div class="row spread"><h3>${tr("并行谈判", "Negotiations")}</h3>
      <span class="badge">${tr(
        "第 " + round + " / " + g.rounds + " 轮",
        "Round " + round + " / " + g.rounds,
      )}</span></div>
      <p class="explain">${advice}</p>
      <form id="batch">${g.talks.map(table).join("")}
        ${
          turn
            ? `<button class="primary wide">${tr("提交本轮决策", "Submit decisions")}${icon(
                "arrow",
              )}</button>`
            : `<div class="pending">${icon("clock")}${tr(
                "等待队友 · 自动同步",
                "Waiting · Auto-sync on",
              )}</div>`
        }
      </form>
      ${bundles(g)}
      ${ledger(due)}
    </section>
    <aside><section class="panel account">
      <div class="row spread"><h3>${tr("我的工厂", "My factory")}</h3><code>AWI</code></div>
      <div class="metrics">${metric(title, left)}${metric(tr("今日已约", "Booked today"), g.secured)}${metric(
        tr("日产能", "Capacity"),
        g.capacity,
      )}</div>
      ${line(
        buy ? tr("客户订单", "Customer order") : tr("原料供应", "Raw inputs"),
        g.external + tr(" 件", " units") + " · " + tr("总额 ", "total ") + g.externalTotal,
      )}
      ${line(tr("每件加工费", "Production / unit"), g.unitCost)}
      ${!os ? line(tr("期初原料库存", "Opening stock"), g.inventory) : ""}
      ${line(tr("当前余额", "Balance"), money(g.balance))}
      ${
        os
          ? "<small>" +
            tr(
              "今天每件交易价相同。剩余原料当天处置，缺货另扣罚金。",
              "One price today. Leftovers are disposed of and shortfalls incur a penalty.",
            ) +
            "</small>"
          : ""
      }
    </section>
    <section class="panel preview" id="preview"></section></aside>
  </div>` +
    replay(g.day) +
    foot();
  preview();
}
function chart(values, at) {
  const low = Math.min(...values, 0),
    high = Math.max(...values, 0);
  const x = (i) => 5 + (i * 290) / (values.length - 1),
    y = (v) => 6 + (78 * (high - v)) / (high - low || 1);
  const path = values.map((v, i) => x(i) + "," + y(v)).join(" ");
  return `<svg class="chart" viewBox="0 0 300 92" aria-hidden="true">
    <path d="M5 ${y(0)}H295" stroke="#a7b5ce" stroke-dasharray="4 4"/>
    <polyline points="${path}" fill="none" stroke="#2457e7" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M${x(at)} ${y(values[at])}V88" stroke="#2457e7" stroke-dasharray="3 3"/>
    <circle cx="${x(at)}" cy="${y(
      values[at],
    )}" r="4" fill="#ffab29" stroke="#132950" stroke-width="1.8"/></svg><div class="axis"><span>0</span><span>${tr(
      "总成交量 →",
      "Total units →",
    )}</span><span>${values.length - 1}</span></div>`;
}
function preview() {
  const g = room.game,
    totals = Array(g.days).fill(0);
  for (const deal of g.deals) totals[deal.offer[1]] += deal.offer[0];
  let confirmed = g.secured,
    pending = 0;
  for (const t of g.talks) {
    const d = draft[t.partner];
    if (t.mine && !d.kind) pending++;
    const o = t.mine ? (d.kind === "accept" ? t.offer : d.kind === "offer" ? d.offer : null) : t.offer;
    if (!o) continue;
    if (!o.every((v, i) => Number.isInteger(v) && v >= t.bounds[i][0] && v <= t.bounds[i][1])) {
      $("#preview").textContent = tr("请先补齐合法的报价。", "Enter a valid offer to preview.");
      return;
    }
    if (t.mine && d.kind === "accept" && o[1] === g.day) confirmed += o[0];
    totals[o[1]] += o[0];
  }
  const q = totals[g.day],
    excess = q - g.secured - g.need,
    curve = g.curve;
  const status =
    excess > 0
      ? tr("超出 " + excess + " 件", excess + " above target")
      : excess < 0
        ? tr("还差 " + -excess + " 件", -excess + " below target")
        : tr("数量匹配", "On target");
  $("#preview").innerHTML = `<div class="row spread"><h3>${tr(
    "假如报价都成交",
    "If all offers land",
  )}</h3><code>${curve ? "ufun" : "q · t · p"}</code></div>
    ${line(
      tr("今日合计", "Today's total"),
      q + tr(" 件", " units") + " · " + status,
      excess ? "warn" : "gain",
    )}
    ${
      curve
        ? line(tr("当日净收益", "Day profit"), sign(curve[q]), tone(curve[q])) +
          chart(curve, q) +
          line(
            tr("若新报价都被拒", "If all outgoing offers fail"),
            sign(curve[confirmed]),
            tone(curve[confirmed]),
          )
        : totals
            .slice(g.day + 1)
            .map((n, i) => line(day(i + g.day + 1) + tr(" 交付", " delivery"), n + tr(" 件", " units")))
            .join("")
    }
    <small>${
      pending ? tr("还有 " + pending + " 家未选择，暂不计入。", pending + " pending, excluded. ") : ""
    }${
      curve
        ? tr(
            "横虚线为零收益。两种试算都保留已成交和本轮选择接受的订单。",
            "Dashed line = zero. Both cases include prior deals and offers you accept.",
          )
        : tr(
            "未来交付不补今天的缺口。跨日库存产生仓储费。",
            "Forward deals cannot fill today's gap. Carrying inventory costs money.",
          )
    }</small>`;
}
// Teaching comparison only. No probabilities or future counteroffers are inferred.
function bundles(g) {
  const incoming = g.talks.filter((t) => t.mine && t.offer);
  if (!g.curve || !incoming.length || !g.canAct) return "";
  const rows = [];
  for (let mask = 0; mask < 2 ** incoming.length; mask++) {
    const picked = incoming.filter((_, i) => mask & (1 << i));
    const q = g.secured + picked.reduce((n, t) => n + t.offer[0], 0);
    rows.push({
      partners: picked.map((t) => t.partner).join(" + ") || tr("全部结束", "None"),
      q,
      profit: g.curve[q],
    });
  }
  rows.sort((a, b) => b.profit - a.profit);
  return `<details class="bundles"><summary>${icon("bars")} ${tr("对比接单组合", "Compare bundles")} · ${
    rows.length
  }</summary>
    <p class="hint">${tr(
      "假设只接受列出的报价，其余谈判全部结束，比较今天的总成交量和净收益。不会代你提交。",
      "Accept only the listed offers and end all others. Compare total units and day profit. No action is sent.",
    )}</p>
    ${rows
      .map((x) => line(x.partners, x.q + tr(" 件", " units") + "　" + sign(x.profit), tone(x.profit)))
      .join("")}</details>`;
}
function ledger(deals) {
  if (!deals.length) return "";
  return `<div class="ledger"><h4>${tr("待交付合同", "Booked deliveries")}</h4>${deals
    .map((d) => line(partner(d.partner) + " " + d.partner, summary(d.offer)))
    .join("")}</div>`;
}
function replay(d) {
  const events = room.game.events.filter((e) => e.day === d);
  if (!events.length) return "";
  return `<details class="panel replay"><summary>${icon("clock")}${tr("逐轮回放", "Negotiation log")} · ${day(
    d,
  )} (${events.length})</summary>
    ${events
      .map(
        (e) => `<div class="event"><code>R${1 + Math.floor(e.step / 2)}</code>
      <b>${e.mine ? tr("我 → ", "Me → ") : ""}${partner(e.partner)} ${e.partner}${
        e.mine ? "" : tr(" → 我", " → Me")
      }</b>
      <span>${
        e.kind === "end"
          ? tr("结束谈判", "Ended")
          : e.kind === "accept"
            ? tr("接受成交", "Accepted")
            : tr("报价", "Offered")
      }</span>
      <span>${summary(e.offer)}</span></div>`,
      )
      .join("")}</details>`;
}
function foot() {
  return `<footer><span>${tr("场景种子", "Seed")} ${room.game.seed}　·　SCML 0.9.0</span>
    ${button(
      "guide",
      icon("guide") + tr("这些决策在 Agent 里怎么写？", "How does this map to agent code?"),
      "link",
    )}</footer>`;
}

function review() {
  const g = room.game,
    finished = g.phase === "done",
    buy = room.role === "buyer";
  const d = reviewDay ?? g.day,
    h = g.history[d],
    total = g.balance - g.history[0].opening;
  const same = Math.abs(h.profit - h.utility) < 1e-6;
  const diagnosis = h.shortfall
    ? tr(
        `承诺交付 ${h.output} 件，实际生产 ${h.produced} 件。少交 ${
          h.shortfall
        } 件，损失相应货款，另付 ${money(h.shortCost)} 罚金。`,
        `Produced ${h.produced} of ${h.output} promised. You lost sales on ${
          h.shortfall
        } units and paid ${money(h.shortCost)} in penalties.`,
      )
    : h.leftover
      ? h.curve
        ? tr(
            `剩余 ${h.leftover} 件原料已处置，采购款不会退回，另付 ${money(h.disposal)} 处置费。`,
            `You paid for ${h.leftover} unused inputs plus ${money(h.disposal)} in disposal fees.`,
          )
        : tr(
            `剩余 ${h.inventory} 件原料，仓储费为 ${money(h.storage)}。${
              d < g.days - 1 ? "明天先看库存，再决定合同数量。" : "已到最后一天，无法再用这些库存生产。"
            }`,
            `${h.inventory} inputs in stock. Storage cost ${money(h.storage)}. ${
              d < g.days - 1 ? "Check stock before tomorrow's bids." : "No production days remain."
            }`,
          )
      : tr(
          "没有短缺或剩余。再比较销售收入和采购、加工成本，看看每件产品是否赚钱。",
          "No shortfall or leftovers. Check whether revenue covered purchases and production.",
        );
  const waiting = tr("已确认，等待队友", "Ready · Waiting for teammate");
  app.innerHTML =
    heading(finished ? tr("三天经营结束", "Factory run complete") : tr("今日结算", "Day settlement")) +
    `<section class="results">
      ${metric(tr("当前余额", "Current balance"), money(g.balance))}
      ${metric(tr("累计盈亏", "Total profit"), sign(total))}
      ${metric(tr("引擎得分", "World score"), g.score.toFixed(4))}
      ${
        finished
          ? button("home", (unified ? tr("再经营一家工厂", "Set up another run") : tr("返回大厅", "Back to lobby")) + icon("arrow"), "primary")
          : button(
              "ready",
              g.canAct ? tr("准备下一天", "Ready for tomorrow") + icon("arrow") : waiting,
              "primary",
              g.canAct ? "" : "disabled",
            )
      }
    </section>
    ${g.bankrupt ? '<p class="loss">' + tr("你的工厂已破产。", "Your factory went bankrupt.") + "</p>" : ""}
    <div class="switch-days">${g.history
      .map((x) =>
        button(
          "day",
          day(x.day) + " · " + sign(x.profit),
          "outline",
          selected(x.day === d) + ' data-day="' + x.day + '"',
        ),
      )
      .join("")}${button("download", tr("保存我的复盘", "Save my replay"), "link")}</div>
    <div class="columns">
      <section class="panel board statement">
        <h3>${day(d)} · ${tr("工厂账单", "Income statement")}</h3>
        <div class="metrics">${metric(tr("可用投入", "Inputs"), h.input)}${metric(
          tr("实际生产", "Produced"),
          h.produced,
        )}${metric(tr("承诺交付", "Promised"), h.output)}</div>
        ${line(tr("实际销售收入", "Sales revenue"), sign(h.revenue), "gain")}
        ${line(tr("原料采购", "Purchases"), sign(-h.purchase))}
        ${line(tr("加工成本", "Production"), sign(-h.production))}
        ${line(tr("短缺罚金", "Shortfall penalty"), sign(-h.shortCost))}
        ${
          h.curve
            ? line(tr("处置费", "Disposal"), sign(-h.disposal))
            : line(tr("仓储费", "Storage"), sign(-h.storage))
        }
        <div class="sum">${line(tr("余额变化", "Change in balance"), sign(h.profit), tone(h.profit))}</div>
        <small>${money(h.opening)} → ${money(h.balance)}　·　${
          same
            ? tr("与 ufun 核对一致", "Matches ufun")
            : tr("与 ufun 存在差额，以余额变化为准", "ufun differs. Actual cash change shown.")
        }</small>
      </section>
      <aside><section class="panel account"><h3>${tr(
        "为什么是这个结果？",
        "What happened?",
      )}</h3><p>${diagnosis}</p>
        ${
          h.curve
            ? `<div class="whatif"><h4>${tr("换个成交量试试", "Try another quantity")}</h4>
          <label for="trial">${
            buy ? tr("假设买入", "Suppose you buy") : tr("假设卖出", "Suppose you sell")
          } <b id="units"></b></label>
          <input id="trial" type="range" min="0" max="${h.curve.length - 1}" value="${h.due}">
          <div id="counterfactual"></div><small>${tr(
            "仅改变总成交量，价格和成本保持不变。试算不会修改账单。",
            "Only quantity changes. This exercise leaves your result intact.",
          )}</small></div>`
            : `<h4>${tr("哪些单在今天到期？", "What was due today?")}</h4>
          ${
            g.deals
              .filter((x) => x.offer[1] === d)
              .map((x) => line(day(x.day) + tr(" 签约", " booked"), summary(x.offer)))
              .join("") ||
            "<small>" + tr("今天没有到期的谈判合同。", "No negotiated deliveries today.") + "</small>"
          }
          ${ledger(g.deals.filter((x) => x.day <= d && x.offer[1] > d))}`
        }
      </section></aside>
    </div>` +
    replay(d) +
    foot();
  if (h.curve) trial();
}
function trial() {
  const g = room.game,
    h = g.history[reviewDay ?? g.day],
    q = Number($("#trial").value),
    profit = h.curve[q];
  $("#units").textContent = q + tr(" 件", " units");
  $("#counterfactual").innerHTML =
    chart(h.curve, q) +
    line(tr("假设净收益", "Hypothetical profit"), sign(profit), tone(profit)) +
    line(tr("相对实际", "Against actual"), sign(profit - h.profit), tone(profit - h.profit));
}
function downloadReplay() {
  // The URL, room code and bearer credential stay out of the download.
  const g = room.game;
  const record = {
    format: 1,
    scml: "0.9.0",
    negmas: "0.19.1",
    track: room.track,
    mode: room.mode,
    role: room.role,
    id: g.id,
    seed: g.seed,
    days: g.days,
    rounds: g.rounds,
    history: g.history,
    events: g.events,
    deals: g.deals,
    score: g.score,
  };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
  link.download = "SCML-" + room.track + "-" + room.role + "-" + g.seed + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function guide() {
  const entry = (title, fn, content) =>
    `<section><code>${fn}</code><h3>${title}</h3><p>${content}</p></section>`;
  modal.innerHTML = `<div class="row spread"><h2>${tr(
    "从操作到 Agent",
    "From play to agent code",
  )}</h2>${button("close", "×", "close")}</div>
    ${entry(
      tr("先看工厂的任务", "Read the factory"),
      "before_step · self.awi",
      tr(
        "上游已经买到原料，要找客户；下游已经接到订单，要找供应商。每件成品需要一件投入和一条产线。目标是让三天后的余额尽可能高。",
        "Upstream has inputs and needs buyers. Downstream has orders and needs suppliers. Each unit takes one input and one line. Aim to grow your balance over three days.",
      ),
    )}
    ${entry(
      tr("一次向多家报价", "Make several offers"),
      "first_proposals · (q, t, p)",
      tr(
        "在这个两层场景里，下游先报数量、交期和单价。三场谈判共享一家工厂的产能。OneShot 只能谈数量，Standard 还能谈交期和单价。界面天数从 1 开始，代码从 0 开始。",
        "In this two-level setup the buyer opens. Three talks share your capacity. OneShot fixes delivery and price. Standard lets you choose both. Days start at 1 in the UI and 0 in code.",
      ),
    )}
    ${entry(
      tr("把所有回应放在一起看", "Decide on a bundle"),
      "counter_all · SAOResponse",
      tr(
        "例如还差 6 件，同时收到 2、4、5 件。接受前两单能补齐；三单全收就多了 5 件。接受会锁定原报价，还价要等对方同意，结束只放弃这一家。末次回应不能还价。",
        "Need 6 and offered 2, 4 and 5? Accepting 2 and 4 fits. All three leave an extra 5. Acceptance binds the current offer. A counter needs consent. End closes one talk. No counter on the last turn.",
      ),
    )}
    ${entry(
      tr("看交付和损益", "Read the settlement"),
      "step · self.ufun · current_balance",
      tr(
        "缺货损失销售收入并付罚金。OneShot 剩料当天处置，Standard 留库存并付仓储费。今天签、明天交的合同计入明天。日结用实际余额变化，得分来自引擎，初始余额不同，不能直接拿两人的现金比输赢。",
        "Shortfalls lose revenue and incur penalties. OneShot discards leftovers. Standard stores them at a cost. Forward orders count on delivery. Profit is the balance change. Compare world scores since initial balances differ.",
      ),
    )}
    <p class="explain">${tr(
      "本局使用 SCML 2027 引擎，缩短为三天、每天四轮。浏览器在引擎步进之间等待，以上是竞赛智能体对应的决策位置。电脑由 SDK 的 Greedy 策略控制。",
      "SCML 2027, shortened to three days and four rounds daily. The browser pauses between engine steps. These callbacks show where contest agents make similar choices. Bots use SDK Greedy policies.",
    )}</p>`;
  if (!modal.open) modal.showModal();
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-do]");
  if (!b || busy) return;
  const { do: cmd, key, value, partner: id } = b.dataset;
  switch (cmd) {
    case "lang":
      english = !english;
      localStorage.setItem("scml.en", english);
      render();
      break;
    case "guide":
      guide();
      break;
    case "close":
      modal.close();
      break;
    case "pick":
      setup[key] = value;
      lobby();
      break;
    case "random":
      setup.seed = Math.floor(Math.random() * 1000000);
      $("#seed").value = setup.seed;
      break;
    case "copy": {
      const url = new URL(factoryBase + "#" + room.code, location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        toast(tr("邀请链接已复制。", "Invite copied."));
      } catch {
        window.prompt(tr("复制邀请链接", "Copy invite"), url);
      }
      break;
    }
    case "kind":
      draft[id].kind = value;
      market();
      break;
    case "ready":
      await send("act", { revision: room.game.revision, actions: {} });
      break;
    case "day":
      reviewDay = Number(b.dataset.day);
      review();
      break;
    case "download":
      downloadReplay();
      break;
    case "home":
    case "leave":
      if (room.game?.phase !== "done") {
        if (
          !confirm(
            room.mode === "duo"
              ? tr(
                  "退出会解散房间，双方都将失去这局记录。确认退出？",
                  "Leaving closes this room for both players. Continue?",
                )
              : tr("退出会结束这场练习，确认退出？", "End this practice session?"),
          )
        )
          return;
      }
      if (room.game) setup.seed = room.game.seed;
      setup.track = room.track;
      setup.role = room.role;
      await send("leave", {});
      break;
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "seed" && el.validity.valid) setup.seed = el.valueAsNumber;
  if (el.id === "code") invite = el.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (el.id === "trial") trial();
  if (el.dataset.field !== undefined) {
    draft[el.dataset.id].offer[Number(el.dataset.field)] = el.value === "" ? null : Number(el.value);
    preview();
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  if (e.target.id === "create") await send("create", { ...setup, seed: $("#seed").valueAsNumber });
  if (e.target.id === "join") await send("join", { code: $("#code").value.trim() });
  if (e.target.id === "batch") {
    const actions = {};
    for (const t of room.game.talks.filter((t) => t.mine)) {
      const move = draft[t.partner];
      if (!move.kind) {
        toast(tr("请先为每一家选择回应。", "Choose a response for each partner."));
        return;
      }
      actions[t.partner] = move.kind === "offer" ? move : { kind: move.kind };
    }
    await send("act", { revision: room.game.revision, actions });
  }
});
if (token) {
  publishBusy();
  refresh();
} else {
  render();
}
