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
const roleName = (r) => r === "middle" ? tr("中间加工", "Processor")
  : r === "buyer" ? tr("下游采购", "Buyer") : tr("上游销售", "Seller");
const contest = () => (room || setup).rules === "competition";
const ruleName = () => contest() ? tr("竞赛模式", "Competition") : tr("教学模式", "Tutorial");
const version = () => room?.game?.version || (contest() ? "0.10.0" : "0.9.0");
const direction = (selling) => selling ? tr("销售", "Sell") : tr("采购", "Buy");
const units = (n) => n + tr(" 件", " units");
const opponentName = (key, track) => ({
  official: tr("官方背景智能体", "SDK background agents"),
  greedy: "Greedy",
  team: tr("本队对练", "Team practice") + " · " + (track === "oneshot" ? "QuotaMatch" : "HorizonMatch"),
  champion: tr("冠军对练", "Champion") + " · 2025 " + (track === "oneshot" ? "CostAverseAgent" : "AS0"),
})[key];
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
const setup = {
  mode: "solo", track: "oneshot", role: "buyer", seed: 42,
  rules: "teaching", days: 0, levels: 0, opponent: "official",
};
let quoteTimer, quoteRevision = 0;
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

// Existing seats and invitations take precedence over the new first-run game.
let wharf;
let liveBay = !!token && sessionStorage.getItem("scml.harborSeat") === "1";
function useBay(yes) {
  liveBay = yes;
  if (yes) sessionStorage.setItem("scml.harborSeat","1");
  else sessionStorage.removeItem("scml.harborSeat");
}
function baySeat(){
  return room?.rules === "competition" && room.mode === "solo" && room.track === "oneshot" && room.role === "buyer";
}

let atBay = !invite && !token && !new URLSearchParams(location.search).has("factory");
async function enterFactory(action) {
  if (busy) return;
  atBay = false;
  useBay(action==="live");
  const competing = action==="compete" || liveBay;
  wharf?.leave();
  Object.assign(setup, {mode:action==="duo"?"duo":"solo", role:"buyer", track:"oneshot",
    rules:competing?"competition":"teaching", seed:42, levels:0, days:competing?50:0, opponent:"official"});
  if (!liveBay) render();
  else {
    document.body.classList.add("wb-mode");
    app.innerHTML = '<div class="wb-loading">'+tr("三艘船正在进港…","Bringing the fleet into port…")+'</div>';
  }
  window.scrollTo(0,0);
  if (action==="teach" || competing) {
    await send("create",{...setup});
    if (!room && liveBay) {useBay(false);atBay=true;render();}
  }
}

function changeLanguage() {
  english = !english;
  localStorage.setItem("scml.en", english);
  render();
}


// Keep a private random handle in this tab. A seat credential never becomes a
// game-history key, and neither credentials nor invitations enter localStorage.
const historyKey = "ael-scml-v1";
const runKey = "scml.run-id";
function rememberSettlement() {
  const { game: g, track, role } = room;
  if (contest() || !g || !["review", "done"].includes(g.phase) || !g.history.length) return;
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

function publishView(family) {
  if (unified) {
    const active = Boolean(token && room?.game?.phase !== "done");
    window.dispatchEvent(new CustomEvent("ael:busy", { detail: active }));
    // The bakery and the factory share a URL, including after a seat is restored.
    if (document.documentElement.dataset.aelFamily !== family) {
      document.documentElement.dataset.aelFamily = family;
      window.dispatchEvent(new Event("ael:view"));
    }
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
    if ((atBay || liveBay) && wharf) {
      if (modal.open) modal.close();
      render();
      return;
    }
    const fields = ["#seed", "#days", "#code", "#trial"].filter((id) => $(id)).map((id) => [id, $(id).value]);
    const expanded = [...app.querySelectorAll("details[open]")].map((el) => el.classList[0]);
    render();
    for (const [id, value] of fields) if ($(id)) $(id).value = value;
    if ($("#trial")) trial();
    for (const el of app.querySelectorAll("details")) el.open = expanded.includes(el.classList[0]);
    if (modal.open) {
      if (modal.querySelector("#league-form")) openLeague();
      else guide();
    }
  });
}

function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 4000);
}
// Keep the validator on the exact seat snapshot it describes. A late poll
// must never advance a newer turn or attach its tag to another room.
const stateTag = Symbol("stateTag");
let polling = false;
async function request(route, body, ifNoneMatch) {
  const requestToken = token;
  const headers = {};
  if (token && route !== "create" && route !== "join") headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  if (route === "state" && ifNoneMatch) headers["If-None-Match"] = ifNoneMatch;
  const response = await fetch(apiBase + route, {
    method: body ? "POST" : "GET",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "origin",
    body: JSON.stringify(body),
    headers,
    signal: AbortSignal.timeout(["create", "join"].includes(route) ? 60000 : 20000),
  });
  if (response.status === 304 && ifNoneMatch) return null;
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && requestToken === token && route !== "preview") {
      clearSeat();
      render();
    }
    const err = new Error(
      english
        ? {
            401: "Room closed or seat expired.",
            404: "Unknown, expired or full room.",
            409: "Turn changed or invalid offer. Check the latest state.",
            503: "Competition engine unavailable. Check the local SDK setup.",
            429: ({
              rate_limit: "Please wait 20 seconds before creating another room.",
              engine_busy: "The other simulator is active. Please wait until that game ends.",
              competition_full: "The competition room is in use. Try again after the game.",
            })[data.code] || "All rooms are in use.",
          }[response.status] || "Check your request and try again."
        : data.error,
    );
    err.status = response.status;
    throw err;
  }
  if (data?.code && ["create", "join", "state", "act", "auto"].includes(route)) {
    data[stateTag] = response.headers.get("ETag");
  }
  return data;
}
function clearSeat() {
  if (liveBay) {
    wharf?.leave();
    useBay(false);
    atBay=true;
  }
  sessionStorage.removeItem("scml.seat");
  if (unified) sessionStorage.removeItem(runKey);
  token = null;
  room = null;
  draft = {};
  reviewDay = null;
  clearTimeout(timer);
  cancelPreview();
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
function needsPoll() {
  return token && (!room || room.waiting || (room.mode === "duo" && room.game.phase !== "done"));
}
function schedule() {
  clearTimeout(timer);
  if (needsPoll() && !busy && !polling) {
    // Background tabs retain their seats, but do not poll at interaction speed.
    timer = setTimeout(refresh, document.hidden ? 15000 : room?.game?.canAct ? 3500 : 900);
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) schedule();
  else if (needsPoll()) refresh();
});
async function refresh() {
  const current = token, snapshot = room;
  if (busy || polling || !current) return;
  clearTimeout(timer);
  polling = true;
  try {
    const data = await request("state", undefined, snapshot?.[stateTag]);
    if (!data || busy || current !== token || room !== snapshot) return;
    if (
      !room ||
      room.waiting !== data.waiting ||
      (data.game && data.game.revision > room.game.revision) ||
      (data.game && data.game.revision === room.game.revision && data.game.canAct !== room.game.canAct)
    ) update(data);
    else room[stateTag] = data[stateTag];
  } catch (err) {
    if (current === token || err.status === 401)
      toast(err.status ? err.message : tr("连接中断，正在重新连接…", "Connection lost. Reconnecting…"));
  } finally {
    polling = false;
    schedule();
  }
}
async function send(route, body) {
  if (busy) return;
  busy = true;
  clearTimeout(timer);
  cancelPreview();
  app.setAttribute("aria-busy", "true");
  const start = route === "create" || route === "join" ? $("#create button.primary, #join button.primary") : null;
  // Give visual feedback on cold starts without changing the button on a fast response.
  const original = start?.innerHTML;
  const progress = start && setTimeout(() => {
    start.textContent = tr("正在准备市场…", "Preparing market…");
  }, 350);
  try {
    const data = await request(route, body);
    if (route === "leave") {
      clearSeat();
      setup.mode = "solo";
      render();
    } else update(data);
  } catch (err) {
    toast(err.status ? err.message : tr("连接失败，请检查本地服务。", "Cannot reach the game server."));
    if (token && ["act", "auto"].includes(route)) {
      try {
        update(await request("state"));
      } catch {
        /* retry on the next refresh */
      }
    }
  } finally {
    clearTimeout(progress);
    if (start?.isConnected) start.innerHTML = original;
    busy = false;
    app.removeAttribute("aria-busy");
    schedule();
  }
}
function render() {
  cancelPreview();
  document.documentElement.lang = english ? "en" : "zh-CN";
  if (atBay && wharf && !room && !token) {
    publishView("bakery");
    wharf.scene();
    return;
  }
  if(liveBay && wharf && baySeat() && room.game) {
    publishView("bakery");
    wharf.showLive(room.game,room.code);
    return;
  }
  document.title = tr("SCML 工厂模拟器", "SCML Factory Lab") + " · Agent Ecology Lab";
  if (unified) {
    $("#scml-title").hidden = false;
    $("#scml-title").innerHTML = "<span>SCML</span> / " + tr("供应链管理", "Supply chain");
    publishView("factory");
  }
  $("#nav").innerHTML =
    (baySeat() ? button("playBay",tr("海湾视图","Harbor view"),"outline") : "") +
    (!room ? button("bay",tr("海盐面包房", "Saltwind Bakery"), "outline") : "") +
    button("guide", icon("guide") + tr(unified ? "玩法说明" : "玩法与架构", "How it works"), "link") +
    (unified ? "" : button("lang", icon("globe") + (english ? "中文" : "EN"), "link")) +
    (room ? button("leave", tr("退出", "Leave"), "outline") : "");
  if (!room) lobby();
  else if (room.waiting) waiting();
  else if (room.game.phase === "play") market();
  else review();
}
function matchOptions() {
  const isStd = setup.track === "standard";
  const levels = setup.role === "middle" ? [0, 3, 4] : [0, 2, 3, 4];
  const option = (v, selectedValue, name) =>
    `<option value="${v}" ${v === selectedValue ? "selected" : ""}>${name}</option>`;
  const auto = tr("自动", "Auto");
  return `<div class="match-options">
    <label>${tr("交易天数", "Trading days")}
      <input id="days" type="number" min="50" max="200" step="1" inputmode="numeric"
        value="${setup.days || ""}" placeholder="${auto} 50–200">
    </label>
    <label>${tr("供应链层数", "Chain levels")}
      <select id="levels" ${isStd ? "" : "disabled"}>${isStd
        ? levels.map(n => option(n, setup.levels, n || auto + " " + levels[1] + "–4")).join("")
        : option(2, 2, tr("固定 2 层", "Fixed at 2"))}</select>
    </label>
    <label>${tr("对手配置", "Opponent pool")}
      <select id="opponent">${["official", "greedy", "team", "champion"].map(key =>
          option(key, setup.opponent, opponentName(key, setup.track))).join("")}</select>
    </label>
    ${!apiOrigin && !document.documentElement.hasAttribute("data-disable-league") && ["localhost","127.0.0.1","[::1]"].includes(location.hostname)
      ? button("league", icon("bars") + tr("本地智能体联赛", "Local agent tournament"), "link league-link") : ""}
  </div>`;
}
function lobby() {
  const single = setup.mode === "solo",
    join = setup.mode === "join",
    buy = setup.role === "buyer",
    competition = contest() && !join,
    canProcess = competition && setup.track === "standard";
  const roleHint = setup.role === "middle"
    ? tr("同时买入原料、卖出产品，闲置产线也会产生成本。", "Buy inputs and sell outputs. Idle lines incur a cost.")
    : buy
      ? tr("采购中间品，加工后交付给终端客户。", "Buy inputs and fill customer orders.")
      : tr("加工外部供应的原料，卖给下游工厂。", "Process external supplies and sell downstream.");
  const seatHint = single ? roleHint : competition
    ? tr("队友经营相邻工厂，可与你直接交易。", "Your teammate takes an adjacent factory and can trade with you.")
    : tr("队友将接管另一端的工厂，其余四家由电脑经营。", "Your teammate takes the other side. Four bots fill the market.");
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
      <p>${join ? tr("输入房间码，和队友在同一条供应链经营。", "Enter your room code to join a shared supply chain.")
        : competition ? tr(
          "在 SCML 0.10.0 市场里经营一家工厂。<br>每场谈判最多 20 轮，轮到你时暂停计时。",
          "Run a factory in SCML 0.10.0.<br>Up to 20 rounds per negotiation. Take your time to decide.",
        ) : tr(
          "接管一家工厂，同时和三家伙伴谈订单。<br>用三天的盈亏，读懂你的每一次报价。",
          "Run a factory. Negotiate with three partners at once.<br>See what each decision costs over three days.",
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
          "输入队友分享的 8 位房间码，你会接管与队友相邻的工厂。",
          "Enter the 8-character room code to run a factory next to your teammate.",
        )}</p>
        <label>${tr(
          "房间码",
          "Room code",
        )}<input id="code" value="${invite}" placeholder="XXXXXXXX" maxlength="8" minlength="8" required autocomplete="off" autocapitalize="characters"></label>
        <button class="primary wide">${tr("加入房间", "Join room")}${icon("arrow")}</button></form>`
          : `<form id="create">
        <div class="rule-pick" role="group" aria-label="${tr("规则模式", "Rule set")}">
          ${["teaching", "competition"].map((rules, i) => button(
            "pick",
            `<b>${i ? tr("竞赛模式", "Competition") : tr("教学模式", "Tutorial")}</b>
             <small>${i ? tr("50–200 天 · 20 轮", "50–200 days · 20 rounds") : tr("3 天 · 4 轮", "3 days · 4 rounds")}</small>`,
            "outline", `data-key="rules" data-value="${rules}" ${selected(setup.rules === rules)}`,
          )).join("")}
        </div>
        <h3>${tr("选择赛道", "Choose a track")}</h3>
        ${choice(
          "track",
          "oneshot",
          "OneShot" + (competition ? "" : " <em>" + tr("入门", "Basics") + "</em>"),
          competition
            ? tr("当天交付，协商数量和单价，剩料当天处置。", "Negotiate quantity and price for today. Dispose of leftovers.")
            : tr("当天交付，单价固定，专注分配数量。", "Fixed prices. Balance today’s quantities."),
        )}
        ${choice(
          "track",
          "standard",
          "Standard",
          tr("协商价格和交期，管理跨日库存。", "Negotiate price and delivery. Manage stock."),
        )}
        <h3>${tr("你的工厂", "Your factory")}</h3>
        <div class="pair ${canProcess ? "three-seats" : ""}">${(canProcess
          ? ["buyer", "middle", "seller"] : ["buyer", "seller"]).map((r) => button(
            "pick", icon({ buyer: "cart", seller: "truck", middle: "factory" }[r]) + roleName(r),
            "outline", `data-key="role" data-value="${r}" ${selected(setup.role === r)}`,
          )).join("")}</div>
        <p class="hint">${seatHint}</p>
        ${competition ? matchOptions() : ""}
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
          single ? competition ? tr("开始竞赛", "Start competition") : tr("开始单人练习", "Start practice")
            : tr("创建双人房间", "Create room")
        }${icon("arrow")}</button>
      </form>`
      }
    </section>
    </div>
    <footer><span>SCML ${join ? "0.9.0 / 0.10.0" : version()} · NegMAS 0.19.1</span><span>${join
      ? tr("加入后沿用房主的规则", "The host chooses the rules")
      : competition ? tr("2027 竞赛模拟 · 单局成绩仅供练习", "2027 competition simulation · Local world score only")
        : tr("2027 教学场景 · 2 层供应链 / 6 家工厂 / 3 个交易日", "2027 tutorial · 2 levels / 6 factories / 3 days")
    }</span></footer>`;
}
function waiting() {
  app.innerHTML = `<section class="panel wait"><div class="eyebrow"><i></i>${trackName(
    room.track,
  )} · ${ruleName()} · ${roleName(room.role)}</div>
    <h2>${tr("等待队友加入", "Waiting for your teammate")}</h2>
    <p>${contest() ? tr(
      "把房间码分享给队友。对方管理相邻工厂，先报价的一方由引擎决定。",
      "Share your code. Your teammate runs a neighboring factory. The SDK determines who opens each negotiation.",
    ) : tr(
      "把下方房间码分享给队友。两人入座后，采购方先报价。",
      "Share the room code. The buyer opens once both seats are taken.",
    )}</p>
    ${contest() ? `<small>SCML ${version()} · ${room.days ? room.days + tr(" 天", " days") : tr("自动天数", "Auto duration")} · ${opponentName(room.opponent, room.track)}</small>` : ""}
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
  const progress = contest()
    ? `<div class="season">
        <b>${day(g.day)} / ${g.days}</b>
        <progress max="${g.days}" value="${g.day + 1}" aria-label="${tr("交易日进度", "Trading day")}"></progress>
      </div>`
    : `<div class="days">${Array.from({ length: g.days }, (_, i) =>
        `<span class="${i === g.day ? "current" : i < g.day ? "past" : ""}">${
          i < g.day ? icon("check") : ""
        }${day(i)}</span>`,
      ).join("")}</div>`;
  return `<div class="page-head"><div><div class="eyebrow"><i></i>${ruleName()} · ${trackName(room.track)} · ${
    roleName(room.role)} ${g.id} · ${room.mode === "duo" ? room.code : tr("单人", "Solo")}</div>
    <h2>${title}</h2></div>${progress}</div>`;
}
function pipeline() {
  const buy = room.role === "buyer";
  const node = (id, label, text, active) =>
    `<div class="node ${active ? "active" : ""}">${icon(
      id,
    )}<div><b>${label}</b><small>${text}</small></div></div>`;
  const other = room.mode === "duo" ? tr("队友 + 2 家电脑", "Teammate + 2 bots") : tr("3 家电脑", "3 bots");
  const you = tr("你的工厂", "Your factory");
  if (contest()) {
    const g = room.game;
    const parts = g.sizes.map((count, i) => {
      const label = i === 0 ? tr("上游", "Upstream") : i === g.sizes.length - 1
        ? tr("下游", "Downstream") : tr("中间层", "Processor") + (g.sizes.length > 3 ? " " + i : "");
      return node("factory", label, (i === g.level ? tr("你 · ", "You · ") : "") +
        count + tr(" 家", " factories"), i === g.level);
    });
    return `<div class="pipeline chain">${parts.join(icon("arrow"))}</div>`;
  }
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
function table(t) {
  const g = room.game,
    id = t.partner,
    o = t.offer;
  const sameSide = g.talks.filter((other) => other.mine && other.selling === t.selling);
  const count = sameSide.length, idx = sameSide.indexOf(t);
  const target = Math.max(0, contest() ? (t.selling ? g.needSell : g.needBuy) : g.need);
  const qty = count && idx !== -1 ? Math.floor(target / count) + Number(idx < target % count) : 0;
  const [q, time, p] = t.bounds;
  const initial = [Math.min(q[1], Math.max(q[0], qty)), time[0], Math.round((p[0] + p[1]) / 2)];
  const move = (draft[id] ??= {
    kind: o || room.role === "middle" ? "" : qty ? "offer" : "end", offer: initial,
  });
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
    <div class="row">${contest() ? `<span class="side ${t.selling ? "sale" : ""}">${direction(t.selling)} · R${1 + Math.floor(t.step / 2)}</span>` : ""}
      <span class="agent ${t.human ? "person" : ""}">${icon(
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

function marketData(g) {
  const m = g.market;
  if (!m || !contest()) return "";
  const number = (value) => Number.isFinite(value) ? Number(value.toFixed(4)) : "—";
  const lineup = [...new Set(g.lineup)].sort().join(" · ");
  const details = m.catalog.map((p, index) => {
    const [q, total] = m.summary?.[index] || [];
    const product = index === g.level ? tr("原料", "Input") : index === g.level + 1 ? tr("产出", "Output") : "";
    return `<tr><th>P${index} ${product}</th><td>${number(p)}</td><td>${number(m.trading?.[index])}</td>
      <td>${q ? q + " / " + number(total) : "—"}</td></tr>`;
  }).join("");
  return `<details class="market-data">
    <summary>${tr("市场公告与费用", "Market data and costs")}</summary>
    <table><thead><tr><th>${tr("产品", "Product")}</th><th>${tr("目录价", "Catalog")}</th>
      <th>${tr("交易价", "Market")}</th><th>${tr("外生量 / 总额", "Ext. qty / total")}</th></tr></thead>
      <tbody>${details}</tbody></table>
    ${line(tr("短缺罚金系数", "Shortfall factor"), number(m.shortfall))}
    ${room.track === "oneshot"
      ? line(tr("处置费系数", "Disposal factor"), number(m.disposal))
      : line(tr("仓储费系数", "Storage factor"), number(m.storage))}
    ${room.role === "middle" ? line(tr("每条闲置产线费用", "Per idle line"), number(m.idle)) : ""}
    ${m.reports?.length ? `<details class="market-reports"><summary>${tr("公开财报", "Public reports")}</summary>
      <table><thead><tr><th>${tr("工厂", "Factory")}</th><th>${tr("日", "Day")}</th>
        <th>${tr("余额", "Cash")}</th><th>${tr("违约", "Breach")}</th></tr></thead>
        <tbody>${m.reports.map((r) => `<tr><th>${r.id}</th><td>${r.day+1}</td><td>${money(r.cash)}</td>
          <td>${r.bankrupt ? tr("破产","Bankrupt") : number(r.breach)}</td></tr>`).join("")}</tbody></table>
      </details>` : ""}
    <small>${opponentName(g.opponent, room.track)}<br>${lineup}</small>
  </details>`;
}
function factoryPanel(g) {
  const buy = room.role === "buyer", middle = room.role === "middle";
  const title = buy ? tr("今日还需采购", "Still to buy") : tr("今日还可销售", "Still to sell");
  return `<section class="panel account">
    <div class="row spread"><h3>${tr("我的工厂", "My factory")}</h3><code>AWI</code></div>
    <div class="metrics">${middle
      ? metric(tr("今日已购", "Bought"), g.securedBuy) + metric(tr("今日已售", "Sold"), g.securedSell)
      : metric(title, Math.max(0, g.need)) + metric(tr("今日已约", "Booked today"), g.secured)}
      ${metric(tr("日产能", "Capacity"),g.capacity)}</div>
    ${middle ? "" : line(
      buy ? tr("客户订单", "Customer order") : tr("原料供应", "Raw inputs"),
      units(g.external) + " · " + tr("总额 ", "total ") + g.externalTotal,
    )}
    ${line(tr("每件加工费", "Production / unit"), g.unitCost)}
    ${room.track === "standard" ? line(tr("期初原料库存", "Opening stock"), g.inventory) : ""}
    ${line(tr("当前余额", "Balance"), money(g.balance))}
    ${contest() ? line(tr("引擎得分", "World score"), g.score.toFixed(4)) + marketData(g)
      : room.track === "oneshot" ? "<small>" +
        tr("今天每件交易价相同。剩余原料当天处置，缺货另扣罚金。",
           "One price today. Leftovers are disposed of and shortfalls incur a penalty.") + "</small>" : ""}
  </section>`;
}
function market() {
  const g = room.game;
  const turn = g.canAct;
  const round = Math.floor(Math.max(0, ...g.talks.map((t) => t.step)) / 2) + 1;
  const advice = !turn
    ? g.auto ? tr("本厂已托管至日结，等待队友操作。", "Your factory is on autopilot until settlement. Waiting for your teammate.")
      : tr("轮到队友操作，收到回应后本页会自动更新。", "Your teammate is acting. This page updates automatically.")
    : g.talks.some((t) => t.mine && t.final)
      ? tr("最后一次回应，只能接受当前报价或结束谈判。", "Final response. Accept the current offer or end the negotiation.")
      : room.role === "middle"
        ? tr("分别处理采购和销售。先核对交期和产能，再确认订单。", "Buy from suppliers and sell to customers. Check delivery dates and capacity together.")
        : g.talks.some((t) => t.mine && t.offer)
          ? tr("逐家选择回应。接受即按对方原报价成交，结束只关闭这一家。",
              "Respond to each partner. Accept binds their offer. End closes only this negotiation.")
          : tr("已按今日缺口均分草稿。可修改报价，或结束其中一场谈判。",
              "Drafts split today’s gap. Edit the offers or end individual talks.");
  const due = g.deals.filter((d) => !d.nullified && d.offer[1] >= g.day);
  const tools = contest() && turn ? `<div class="batch-tools">
    ${button("end-rest",tr("结束未选谈判","End undecided"),"outline")}
    ${button("auto",icon("clock") + tr("托管至日结","Autoplay today"),"outline")}
  </div>` : "";
  const opened = [...app.querySelectorAll("details[open]")].map((e) => e.classList[0]);
  app.innerHTML =
    heading(turn ? tr("轮到你决策", "Your move") : tr("等待队友回应", "Waiting for teammate")) +
    pipeline() +
    `<div class="columns ${contest() ? "live-market" : ""}">
    <section class="panel board">
      <div class="row spread"><h3>${tr("并行谈判", "Negotiations")}</h3>
      <span class="badge">${tr(
        "第 " + round + " / " + g.rounds + " 轮",
        "Round " + round + " / " + g.rounds,
      )}</span></div>
      <p class="explain">${advice}</p>
      <form id="batch">${tools}${g.talks.map(table).join("")}
        ${turn
          ? `<button class="primary wide">${tr("提交本轮决策", "Submit decisions")}${icon("arrow")}</button>`
          : `<div class="pending">${icon("clock")}${tr("等待队友 · 自动同步","Waiting · Auto-sync on")}</div>`}
      </form>
      ${bundles(g)}
      ${ledger(due)}
    </section>
    <aside>${factoryPanel(g)}
    <section class="panel preview" id="preview"></section></aside>
  </div>` +
    replay(g.day) +
    foot();
  for (const el of app.querySelectorAll("details")) el.open = opened.includes(el.classList[0]);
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
// The browser can stage a decision. Only /act commits the batch to the engine.
function decisions(g, previewOnly = false) {
  const actions = {};
  for (const t of g.talks.filter((t) => t.mine)) {
    const move = draft[t.partner];
    if (!move.kind && !previewOnly) return null;
    actions[t.partner] = move.kind === "offer" ? {kind: "offer", offer: [...move.offer]}
      : {kind: move.kind || "end"};
  }
  return actions;
}

function cancelPreview() {
  clearTimeout(quoteTimer);
  quoteRevision++;
}

function showBundleRows(rows) {
  return rows.map((r) => line(r.partners.join(" + ") || tr("全部结束", "None"),
    units(r.q) + "　" + sign(r.profit), tone(r.profit))).join("");
}

function requestPreview(g) {
  const ticket = quoteRevision;
  const actions = decisions(g, true);
  const container = $("#estimate");
  const combinations = $("#combinations");
  const loading = `<small>${tr("正在按合同单价试算…", "Evaluating contract prices…")}</small>`;
  container.innerHTML = loading;
  if (combinations) combinations.innerHTML = loading;
  quoteTimer = setTimeout(async () => {
    try {
      const response = await request("preview", {revision: g.revision, actions});
      if (ticket !== quoteRevision || g !== room?.game) return;
      const {profit, confirmed, bundles: rows} = response;
      const production = room.track === "standard"
        ? line(tr("预计履约", "Expected delivery"), units(response.produced) + " / " + units(response.output)) +
          (response.shortfall ? line(tr("预计短缺", "Shortfall"), units(response.shortfall), "loss") : "") +
          (response.leftover ? line(tr("预计剩余原料", "Unused inputs"), units(response.leftover), "warn") : "") +
          (room.role === "middle" ? line(tr("产线闲置费", "Idle lines"), sign(-response.idleCost), tone(-response.idleCost)) : "")
        : "";
      container.innerHTML = production +
        line(tr("当日净收益", "Day profit"), sign(profit), tone(profit)) +
        line(tr("若新报价都被拒", "If all outgoing offers fail"), sign(confirmed), tone(confirmed));
      if (combinations) combinations.innerHTML = showBundleRows(rows);
    } catch {
      if (ticket !== quoteRevision || g !== room?.game) return;
      container.innerHTML = `<small class="warn">${tr("试算暂不可用，未提交任何操作。",
        "Preview unavailable. No decisions submitted.")}</small>` + button("estimate", tr("重新试算","Retry"),"link");
      if (combinations) combinations.innerHTML = "";
    }
  }, 170);
}

function preview() {
  cancelPreview();
  const g = room.game;
  const box = $("#preview");
  const os = room.track === "oneshot";
  const middle = room.role === "middle";
  const totals = new Map();
  const add = (selling, [q, d, p]) => {
    if (d < g.day) return;
    if (!totals.has(d)) totals.set(d, {buy:0, sell:0, cost:0, value:0});
    const row = totals.get(d);
    row[selling ? "sell" : "buy"] += q;
    row[selling ? "value" : "cost"] += q * p;
  };
  const combinations = $("#combinations");
  if (combinations && contest()) combinations.innerHTML = "";
  for (const deal of g.deals) {
    if (!deal.nullified) add(deal.selling ?? room.role === "seller", deal.offer);
  }
  let confirmed = g.secured, pending = 0;
  for (const t of g.talks) {
    const move = draft[t.partner];
    if (t.mine && !move.kind) pending++;
    const offer = t.mine ? (move.kind === "accept" ? t.offer : move.kind === "offer" ? move.offer : null) : t.offer;
    if (!offer) continue;
    if (!offer.every((v, i) => Number.isInteger(v) && v >= t.bounds[i][0] && v <= t.bounds[i][1])) {
      box.textContent = tr("请先补齐合法的报价。", "Enter a valid offer to preview.");
      return;
    }
    if (t.mine && move.kind === "accept" && offer[1] === g.day) confirmed += offer[0];
    add(t.selling ?? room.role === "seller", offer);
  }
  const selling = room.role === "seller";
  const today = totals.get(g.day) || {buy:0, sell:0, cost:0, value:0};
  const q = selling ? today.sell : today.buy;
  const target = selling ? (g.producible ?? g.secured + g.need) : Math.max(0, g.external - g.inventory);
  const excess = q - target;
  const status = excess > 0
    ? tr("超出 " + excess + " 件", excess + " above target")
    : excess < 0
      ? tr("还差 " + -excess + " 件", -excess + " below target")
      : tr("数量匹配", "On target");
  const title = `<div class="row spread"><h3>${tr("假如报价都成交","If all offers land")}</h3><code>${os ? "ufun" : "q · t · p"}</code></div>`;
  const gap = middle ? "" : line(tr("今日合计", "Today's total"), units(q) + " · " + status, excess ? "warn" : "gain");
  const omitted = pending ? tr("还有 " + pending + " 家未选择，暂不计入。", pending + " pending, excluded. ") : "";
  if (!os) {
    const input = g.inventory + today.buy + (selling ? g.external : 0);
    const output = today.sell + (room.role === "buyer" ? g.external : 0);
    const feasible = Math.min(input, g.capacity, output);
    const short = output - feasible;
    const future = [...totals.keys()].filter((d) => d > g.day).sort((a,b) => a-b);
    const delivery = ({buy, sell}) => [
      buy ? tr("购 ", "Buy ") + buy : "",
      sell ? tr("售 ", "Sell ") + sell : "",
    ].filter(Boolean).join(" · ");
    const live = contest() && g.canAct;
    const supply = live ? '<div id="estimate" role="status"></div>'
      : line(tr("最多可履约", "Can fulfill at most"), units(feasible) + " / " + units(output)) +
        (short ? line(tr("至少短缺", "Minimum shortfall"), units(short), "loss") : "") +
        (input > feasible ? line(tr("预计剩余原料", "Unused inputs"), units(input - feasible), "warn") : "");
    box.innerHTML = title + gap +
      (middle ? line(tr("今日买卖", "Today"), delivery(today) || "—") : "") +
      line(tr("今日可用原料", "Available inputs"), units(input)) + supply +
      future.map((d) => line(day(d) + tr(" 交付", " due"), delivery(totals.get(d)))).join("") +
      `<small>${omitted}${live ? tr("按今日合同、库存、资金和产能试算，远期单到期才入账。",
        "Based on today's contracts, inventory, cash and capacity. Forward orders count on delivery.")
        : tr("按原料和产能估算，资金不足还会限制生产。远期合同不补今天的缺口。",
        "Based on inputs and capacity. Cash can further limit production. Future deliveries cannot fill today’s gap.")}</small>`;
    if (live) requestPreview(g);
    return;
  }
  if (contest()) {
    if (!g.canAct) {
      box.innerHTML = `<h3>${tr("今日已约","Booked today")}</h3>` +
        line(direction(selling),units(g.secured)) +
        `<small>${tr("轮到你决策时可按合同价格试算。","Price previews are available on your turn.")}</small>`;
      return;
    }
    box.innerHTML = title + gap +
      line(tr("合同总额", "Contract total"), money(selling ? today.value : today.cost)) +
      `<div id="estimate" role="status"></div><small>${omitted}${tr(
        "按每份合同的实际单价试算。两种情形都保留已签和已选择接受的订单。",
        "Each offer uses its own price. Both estimates include signed offers and your acceptances.",
      )}</small>`;
    requestPreview(g);
    return;
  }
  const curve = g.curve;
  box.innerHTML = title + gap +
    line(tr("当日净收益", "Day profit"), sign(curve[q]), tone(curve[q])) +
    chart(curve, q) +
    line(tr("若新报价都被拒", "If all outgoing offers fail"), sign(curve[confirmed]), tone(curve[confirmed])) +
    `<small>${omitted}${tr("横虚线为零收益。两种试算都保留已成交和本轮选择接受的订单。",
      "Dashed line = zero. Both cases include prior deals and offers you accept.")}</small>`;
}

function bundles(g) {
  const incoming = g.talks.filter((t) => t.mine && t.offer);
  if (room.track !== "oneshot" || !incoming.length || !g.canAct) return "";
  const rows = [];
  // Only the fixed-price tutorial can look up profit from total quantity.
  if (!contest()) {
    for (let mask = 0; mask < 2 ** incoming.length; mask++) {
      const picked = incoming.filter((_, i) => mask & (1 << i));
      const q = g.secured + picked.reduce((n, t) => n + t.offer[0], 0);
      rows.push({partners: picked.map((t) => t.partner), q, profit: g.curve[q]});
    }
    rows.sort((a, b) => b.profit - a.profit);
  }
  return `<details class="bundles"><summary>${icon("bars")} ${tr("对比接单组合", "Compare bundles")} · ${
    2 ** incoming.length
  }</summary>
    <p class="hint">${tr(
      "假设只接受列出的报价，其余谈判全部结束，比较今天的总成交量和净收益。不会代你提交。",
      "Accept only the listed offers and end all others. Compare total units and day profit. No action is sent.",
    )}</p>
    <div id="combinations">${showBundleRows(rows)}</div></details>`;
}
function ledger(deals) {
  if (!deals.length) return "";
  return `<div class="ledger"><h4>${tr("待交付合同", "Booked deliveries")}</h4>${deals
    .map((d) => line((contest() ? direction(d.selling) + " · " : "") + partner(d.partner) + " " + d.partner, summary(d.offer)))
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
      <b>${contest() ? direction(e.selling) + " · " : ""}${e.mine ? tr("我 → ", "Me → ") : ""}${partner(e.partner)} ${e.partner}${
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
  return `<footer><span>${tr("场景种子", "Seed")} ${room.game.seed}　·　SCML ${version()}</span>
    ${button(
      "guide",
      icon("guide") + tr("这些决策在 Agent 里怎么写？", "How does this map to agent code?"),
      "link",
    )}</footer>`;
}

function standaloneScores(g) {
  if (!contest() || g.phase !== "done") return "";
  return `<section class="final-standing">
    <h3>${tr("本局工厂排名", "World rank")}　${g.rank} / ${g.sizes.reduce((a,b) => a+b,0)}</h3>
    ${g.humanScores.map((seat) => line(
      (seat.id === g.id ? tr("你", "You") : tr("队友", "Teammate")) + " · " + seat.id, seat.score.toFixed(4)
    )).join("")}
    <small>${tr("本局按引擎得分比较全场工厂。官方锦标赛还要汇总多场成绩。",
      "Ranked by world score across factories here. Tournaments aggregate across worlds.")}</small>
  </section>`;
}
function dayNav(g, d) {
  const result = (x) => day(x.day) + " · " + sign(x.profit);
  if (!contest()) return g.history.map((x) =>
    button("day", result(x), "outline", selected(x.day === d) + ' data-day="' + x.day + '"'),
  ).join("");
  return `<div class="day-nav">
    ${button("day", "‹", "outline", `data-day="${d-1}" aria-label="${tr("前一天", "Previous day")}" ${!d ? "disabled" : ""}`)}
    <select id="review-day" aria-label="${tr("查看历史日结", "Choose settlement day")}">
      ${g.history.map(x => `<option value="${x.day}" ${x.day===d?"selected":""}>${result(x)}</option>`).join("")}
    </select>
    ${button("day", "›", "outline", `data-day="${d+1}" aria-label="${tr("后一天", "Next day")}" ${d>=g.day ? "disabled" : ""}`)}
  </div>`;
}
function reviewDeliveries(g, d) {
  const due = g.deals.filter(x => !x.nullified && x.offer[1] === d);
  const cancelled = g.deals.filter(x => x.nullified && (x.nullifiedDay === d || x.offer[1] === d));
  const future = g.deals.filter(x => x.day <= d && x.offer[1] > d && (!x.nullified || x.nullifiedDay > d));
  return `<h4>${tr("哪些单在今天到期？", "What was due today?")}</h4>
    ${due.map(x => line(direction(x.selling) + " · " + (g.humans.includes(x.partner) ? tr("队友 ", "Teammate ") : "") + x.partner + " · " + day(x.day) + tr(" 签约", " booked"), summary(x.offer))).join("")
      || "<small>" + tr("今天没有到期的有效谈判合同。", "No active negotiated deliveries today.") + "</small>"}
    ${cancelled.length ? `<h4>${tr("失效合同 · 不计入交付","Voided · Excluded from deliveries")}</h4>` +
      cancelled.map(x => line(direction(x.selling) + " · " + x.partner + " · " + day(x.nullifiedDay) + tr(" 失效", " voided"), summary(x.offer), "warn")).join("") : ""}
    ${ledger(future)}`;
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
      ? room.track === "oneshot"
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
    heading(finished ? tr(contest() ? "本局经营结束" : "三天经营结束", "Factory run complete") : tr("今日结算", "Day settlement")) +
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
    ${standaloneScores(g)}
    <div class="switch-days">${dayNav(g,d)}${button("download", tr("保存我的复盘", "Save my replay"), "link")}</div>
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
          room.track === "oneshot"
            ? line(tr("处置费", "Disposal"), sign(-h.disposal))
            : line(tr("仓储费", "Storage"), sign(-h.storage))
        }
        ${room.role === "middle" ? line(tr("产线闲置费", "Idle lines"), sign(-h.idleCost)) : ""}
        <div class="sum">${line(tr("余额变化", "Change in balance"), sign(h.profit), tone(h.profit))}</div>
        <small>${money(h.opening)} → ${money(h.balance)}　·　${
          same
            ? h.idleCost ? tr("与 ufun 扣除闲置费后核对一致", "Matches ufun less idle fees") : tr("与 ufun 核对一致", "Matches ufun")
            : tr("与 ufun 存在差额，以余额变化为准", "ufun differs. Actual cash change shown.")
        }</small>
      </section>
      <aside><section class="panel account"><h3>${tr(
        "为什么是这个结果？",
        "What happened?",
      )}</h3><p>${diagnosis}</p>
      ${h.idleCost ? `<p>${tr("另有闲置产线费用 " + money(h.idleCost) + "，已计入当日盈亏。", "The daily result includes " + money(h.idleCost) + " for idle lines.")}</p>` : ""}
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
            : reviewDeliveries(g, d)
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
    format: 2,
    scml: version(),
    rules: room.rules || "teaching",
    level: g.level,
    sizes: g.sizes,
    opponent: g.opponent,
    lineup: g.lineup,
    rank: g.rank,
    humanScores: g.humanScores,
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
  link.download = "SCML-" + (contest() ? "competition-" : "") + room.track + "-" + room.role + "-" + g.seed + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
let leagueTimer, leagueQuery = 0;
function openLeague() {
  const track = setup.track;
  const team = track === "oneshot" ? "QuotaMatch" : "HorizonMatch";
  modal.innerHTML = `<div class="row spread">
    <h2>${tr("本地智能体联赛", "Local agent tournament")}</h2>${button("close", "×", "close")}</div>
    <p>${trackName(track)} · <b>${team}</b> · SCML 0.10.0</p>
    <p>${tr("每个市场跑两局，两名智能体交换工厂，其他席位由官方背景策略经营。得分由 SDK 汇总。", "Two runs per market, with agents swapping seats among SDK background agents. The SDK computes the standings.")}</p>
    <form id="league-form">
      <div class="match-options">
        <label>${tr("市场数", "Markets")}
          <select id="league-configs">
            ${[1,3,20].map(n => `<option value="${n}">${n} · ${2*n}${tr(" 局", " worlds")}</option>`).join("")}
          </select>
        </label>
        <label>${tr("每局天数", "Days per world")}
          <select id="league-days">
            <option value="50">50</option><option value="0">${tr("自动", "Auto")} 50–200</option>
            ${[...new Set([setup.days,100,200])].filter(n => n>50 && n<=200 && Number.isInteger(n)).map(n=>`<option value="${n}">${n}</option>`).join("")}
          </select>
        </label>
        <label>${tr("种子", "Seed")}<input id="league-seed" required type="number" min="0" max="999999" value="${setup.seed}"></label>
        <label>${tr("对手", "Opponent")}
          <select id="league-opponent">${["greedy","champion"].map(o=>
            `<option value="${o}">${opponentName(o,track)}</option>`).join("")}</select>
        </label>
      </div>
      <p class="hint">${tr("建议先跑 1 个市场验证。20 个市场可能耗时数分钟。关闭面板后继续运行，可回来查看最近一次结果。", "Try one market first. Twenty may take several minutes. Jobs continue after closing this panel. Reopen to see the latest run.")}</p>
      <button class="primary wide" id="start-league" disabled>${tr("开始换位赛", "Run tournament")}</button>
    </form>
    <section id="league-state" role="status"></section>`;
  $("#league-opponent").value = setup.opponent === "champion" ? "champion" : "greedy";
  if (!modal.open) modal.showModal();
  updateLeague();
}
modal.addEventListener("close", () => {
  clearTimeout(leagueTimer);
  leagueQuery++;
});
async function updateLeague(operation) {
  const serial = ++leagueQuery;
  clearTimeout(leagueTimer);
  const target = $("#league-state");
  const form = $("#league-form");
  const start = $("#start-league");
  start.disabled = true;
  try {
    const data = operation === "stop" ? await request("league/stop", {}) :
      operation === "start" ? await request("league", {
        track:setup.track, seed: $("#league-seed").valueAsNumber,
        configs:Number($("#league-configs").value), days:Number($("#league-days").value),
        opponent:$("#league-opponent").value,
      }) : await request("league");
    if (serial !== leagueQuery || !modal.open) return;
    const active = data.status === "running";
    form.hidden = active;
    start.disabled = active;
    target.hidden = data.status === "idle";
    if (target.hidden) return;
    const c = data.config;
    const label = `${trackName(c.track)} · ${opponentName(c.opponent,c.track)} · ${c.configs} × 2 · ${c.days || tr("自动", "Auto")}${tr(" 天", " days")} · ${tr("种子", "Seed")} ${c.seed}`;
    target.innerHTML = `<p>${label}</p>`;
    if (active) {
      target.innerHTML += `<div class="row spread"><b>${tr("正在换位对战", "Running tournament")} · ${data.elapsed}s</b>
        ${button("stop-league",tr("停止","Stop"),"outline")}</div>`;
      leagueTimer = setTimeout(() => updateLeague(), 1500);
    } else if (data.status === "done") {
      const results = data.result;
      target.innerHTML += `<h3>${tr("上次结果", "Latest result")} · ${results.worlds}${tr(" 局", " worlds")} · ${data.elapsed}s</h3>
        ${results.rows.map(r => line(r.name,r.score.toFixed(6))).join("")}
        <small>${results.metric} · ${tr("仅供本地对练。小样本不足以判断策略强弱。", "Local practice only. Small runs cannot establish strategy strength.")}</small>`;
    } else {
      target.innerHTML += `<b>${data.status === "stopped" ? tr("已停止", "Stopped") : tr("联赛未完成，请检查本地依赖与启动窗口的报错。", "Run failed. Check dependencies and the server log.")}</b>`;
    }
  } catch (err) {
    if (serial !== leagueQuery) return;
    form.hidden = target.hidden = start.disabled = false;
    target.textContent = err.message;
    if (err.status === 409) leagueTimer = setTimeout(() => updateLeague(), 1000);
  }
}
function guide() {
  const competition = contest();
  const entry = (title, fn, content) =>
    `<section><code>${fn}</code><h3>${title}</h3><p>${content}</p></section>`;
  modal.innerHTML = `<div class="row spread"><h2>${tr(
    "从操作到 Agent",
    "From play to agent code",
  )}</h2>${button("close", "×", "close")}</div>
    ${entry(
      tr("先看工厂的任务", "Read the factory"),
      "before_step · self.awi",
      competition ? tr(
        "上游向外部采购原料，下游向外部客户交货。Standard 中间层同时向上游采购、向下游销售。每件产品消耗一件原料和一条产线的当日产能。市场公告里可查价格、当日费用和已发布财报。",
        "Suppliers buy external inputs. Buyers fill customer orders. Middle factories trade in both directions. Each unit takes one input and one line for the day. See market data for prices, costs and published reports.",
      ) : tr(
        "上游已有原料，要找客户。下游已有订单，要找供应商。每件成品需要一件投入和一条产线。目标是让三天后的余额尽可能高。",
        "Upstream has inputs and needs buyers. Downstream has orders and needs suppliers. Each unit takes one input and one line. Aim to grow your balance over three days.",
      ),
    )}
    ${entry(
      tr("一次向多家报价", "Make several offers"),
      "first_proposals · (q, t, p)",
      competition ? tr(
        "以每场谈判的发言顺序为准。OneShot 当天交付，单价通常有三档，试算按每份合同的价格计算。Standard 可谈远期交货和单价。每场谈判最多 20 轮，价格与日期以本场范围为准。界面第 1 天对应代码中的 0。",
        "Follow the turn order for each negotiation. OneShot trades settle today, usually at one of three prices. Each price counts in the preview. Standard supports future dates. Each talk lasts up to 20 rounds. Use the prices and dates shown. Day 1 is step 0 in code.",
      ) : tr(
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
    ${competition ? entry(
      tr("跨日经营", "Plan across days"),
      "Standard · inventory · idle_line_cost",
      tr("库存能留到以后，今天最多只能交付产能、原料和现金支持的数量。中间层每条闲置产线每天还要支付产出品目录价的 20%。托管只处理本厂当日剩余谈判，会丢弃未提交的草稿。",
        "Stock carries over. Capacity, inputs and cash limit what you can deliver today. Each idle middle-factory line costs 20% of the output catalog price per day. Autoplay replaces drafts for your factory until settlement."),
    ) : ""}
    <p class="explain">${competition ? tr(
      "竞赛模式采用 SCML 0.10.0 的 2027 市场，自动生成 50–200 天。真人决策时暂停推进。你可以选择对手练习，双人席位位于相邻层。这里只显示单局成绩，正式排名需汇总多场对局。",
      "SCML 0.10.0 generates a 2027 market over 50–200 days. Play pauses for humans. Choose an opponent pool or take neighboring seats with a teammate. This is one world. Tournament ranks combine many worlds.",
    ) : tr(
      "教学模式采用 SCML 0.9.0 的 2027 市场，缩短为三天，每场谈判最多四轮。浏览器在引擎步进之间等待，电脑由 SDK 的 Greedy 策略控制。",
      "The SCML 0.9.0 tutorial uses a 2027 world with three days and up to four rounds per negotiation. The browser pauses between engine steps. Bots use SDK Greedy policies.",
    )}</p>`;
  if (!modal.open) modal.showModal();
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-do]");
  if (!b || busy) return;
  const { do: cmd, key, value, partner: id } = b.dataset;
  switch (cmd) {
    case "playBay":
      if (!await loadWharf() || busy || !baySeat()) break;
      useBay(true);
      draft={};
      render();
      window.scrollTo(0,0);
      break;
    case "bay":
      if (!await loadWharf() || busy || token) break;
      atBay = true;
      window.scrollTo(0,0);
      render();
      break;
    case "lang":
      changeLanguage();
      break;
    case "league":
      openLeague();
      break;
    case "stop-league":
      await updateLeague("stop");
      break;
    case "guide":
      guide();
      break;
    case "close":
      modal.close();
      break;
    case "pick":
      setup[key] = value;
      if (setup.role === "middle") {
        if (!contest() || setup.track !== "standard") setup.role = "buyer";
        else if (setup.levels === 2) setup.levels = 0;
      }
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
    case "estimate":
      preview();
      break;
    case "end-rest": {
      const unanswered = room.game.talks.filter((t) => t.mine && !draft[t.partner].kind);
      if (!unanswered.length) {
        toast(tr("本轮每场谈判已有选择。", "All talks already have a decision."));
        break;
      }
      for (const t of unanswered) draft[t.partner].kind = "end";
      market();
      toast(tr("已标记结束，提交前仍可更改。", "Marked to end. You can still edit before submitting."));
      break;
    }
    case "auto":
      if (contest() && room.game.canAct && confirm(tr(
        "让内置策略处理本厂今天剩余的谈判？未提交的草稿会丢弃，明天恢复手动操作。",
        "Let the built-in policy finish your day? It discards your drafts. Manual control resumes tomorrow.",
      ))) await send("auto", {revision:room.game.revision});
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
      setup.rules = room.rules || "teaching";
      setup.opponent = room.opponent || "official";
      setup.days = contest() ? room.days || 0 : 0;
      setup.levels = contest() ? room.levels || 0 : 0;
      await send("leave", {});
      break;
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "review-day") {
    reviewDay = Number(e.target.value);
    review();
    $("#review-day").focus({preventScroll: true});
  }
  if (e.target.id === "opponent") setup.opponent = e.target.value;
  if (e.target.id === "levels") setup.levels = Number(e.target.value);
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "seed" && el.validity.valid) setup.seed = el.valueAsNumber;
  if (el.id === "code") invite = el.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (el.id === "trial") trial();
  if (el.id === "days") setup.days = el.valueAsNumber || 0;
  if (el.dataset.field !== undefined) {
    draft[el.dataset.id].offer[Number(el.dataset.field)] = el.value === "" ? null : Number(el.value);
    preview();
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  if (e.target.id === "league-form") {
    await updateLeague("start");
    return;
  }
  if (e.target.id === "create") {
    const {mode, track, role, rules} = setup;
    const payload = { mode, track, role, seed: $("#seed").valueAsNumber };
    if (contest()) Object.assign(payload, {
      rules, days: $("#days").valueAsNumber || 0,
      levels: track === "standard" ? Number($("#levels").value) : 0,
      opponent: $("#opponent").value,
    });
    await send("create", payload);
  }
  if (e.target.id === "join") await send("join", { code: $("#code").value.trim() });
  if (e.target.id === "batch") {
    const actions = decisions(room.game);
    if (!actions) {
      toast(tr("请先为每一家选择回应。", "Choose a response for each partner."));
      return;
    }
    await send("act", { revision: room.game.revision, actions });
  }
});
// Invitations, factory deep links and restored factory seats can start
// without downloading the six harbor modules.
async function loadWharf() {
  if (wharf) return true;
  try {
    const {makeWharf} = await import("./wharf.js");
    if (wharf) return true;
    wharf = makeWharf({root:app,modal,t:tr,openGame:enterFactory,unified,translate:changeLanguage,
      liveApi:{
        preview:(body)=>request("preview",body),send,
        quit:()=>send("leave",{}),
        classic:()=>{wharf.leave();useBay(false);draft={};render();window.scrollTo(0,0);}
      }});
    return true;
  } catch (error) {
    // A cached older server can still host existing classroom rooms.
    console.warn("Bakery assets unavailable",error);
    toast(tr("暂时无法加载面包房，请刷新后重试。", "Bakery unavailable. Refresh to try again."));
    return false;
  }
}
async function startPlayground() {
  // Set the topic before the lazy artwork arrives so the initial board is correct.
  if (atBay || liveBay) {
    publishView("bakery");
    if (!await loadWharf()) atBay = false;
  }
  if (token) {
    publishView(liveBay && wharf ? "bakery" : "factory");
    refresh();
  } else render();
}

startPlayground();
