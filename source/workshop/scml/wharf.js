import { liveTable, marks } from "./wharf-live.js";
import { chapters, negotiate, bill, cheapest, bestPlan, challenge, raceSeed } from "./wharf-game.js";
import { bay, deliveryBoat, loaf, coin } from "./wharf-art.js";
import { flourBoat, bakerCat } from "./wharf-boats.js";
import { bakeryPier, beaconPier } from "./wharf-piers.js";

const icons = {
  undo: '<path d="M8 4 3 9l5 5M3 9h10a7 7 0 0 1 0 14h-3" transform="translate(0 -2)"/>',
  volume: '<path d="M11 4 6 9H3v6h3l5 5zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted: '<path d="M11 4 6 9H3v6h3l5 5zM16 9l6 6m-6 0 6-6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .5-1 2m0 3h.01"/>',
  duo: '<circle cx="8" cy="8" r="3.5"/><path d="M2 20v-2a6 5 0 0 1 12 0v2m0-15a3.5 3.5 0 0 1 0 7m3 2q5 1 5 6"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="3"/>',
  star: '<path d="m12 2 3.1 6.2 6.8 1-5 4.9 1.2 6.9L12 17.8 5.9 21l1.2-6.9-5-4.9 6.8-1Z" fill="currentColor" stroke-linejoin="round"/>',
};
const icon = (k) =>
  `<svg class="wb-icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;
const btn = (action, text, cl = "", extra = "") =>
  `<button type="button" class="${cl}" data-wb="${action}" ${extra}>${text}</button>`;
const num = (v) => (v > 0 ? "+" + v : String(v));
const sr = (label) => `aria-label="${label}" title="${label}"`;
const names = (t) => t(["水獭", "海鹦", "白兔"], ["Otter", "Puffin", "Bunny"]);
const bag = (n, t) => n + t(" 袋", n === 1 ? " bag" : " bags");
const daily = (profit, t) =>
  profit < 0
    ? t("亏了 " + -profit + " 枚", "Lost " + -profit + " coins")
    : t("赚了 " + profit + " 枚", "Earned " + profit + " coins");
const one = (a, i) => !!(a & (1 << i));
const fresh = () => ({
  level: 0,
  mask: 0,
  bargain: null,
  carry: null,
  ended: false,
  round: 0,
  seed: 0,
  records: [],
  medals: [0, 0, 0, 0],
  best: null,
});
const isRace = (s) => s.level === 5;
const chapter = (s) => (s.level > 3 ? s.level - 1 : s.level);
const original = (s) => (isRace(s) ? challenge(s.seed, s.round) : chapters[s.level]);
const market = (s) => (s.bargain ? negotiate(original(s), ...s.bargain) : original(s));
const delivery = (s) => bill(market(s), s.mask, s.carry);
const record = (s) => ({ me: delivery(s).profit, rival: cheapest(original(s)).profit });
const total = (s, k) => s.records.reduce((v, r) => v + r[k], 0);
const currentScore = (s, k) => total(s, k) + (s.ended ? record(s)[k] : 0);
const changeDay = (s) => s.level === 3 && s.ended;
const topPlan = (s) => (s.level === 4 ? bestPlan(chapters[3]) : bestPlan(original(s)));
const badges = (s) => {
  const p = delivery(s);
  if (isRace(s))
    return Number(p.profit > 0) + Number(p.profit >= record(s).rival) + Number(p.total === topPlan(s).total);
  return Number(!p.missing && !s.carry?.missing) + Number(p.total > 0) + Number(p.total === topPlan(s).total);
};
const key = "scml.bay.1";
function restore() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(key));
    if (
      !raw ||
      !Number.isInteger(raw.level) ||
      (!chapters[raw.level] && !isRace(raw)) ||
      !Number.isInteger(raw.mask) ||
      !Number.isInteger(raw.round) ||
      !Number.isInteger(raw.seed) ||
      !Array.isArray(raw.medals) ||
      !Array.isArray(raw.records) ||
      (raw.best != null && !Number.isInteger(raw.best)) ||
      !raw.records.every((r) => Number.isInteger(r.me) && Number.isInteger(r.rival)) ||
      (raw.level === 4 &&
        (!raw.carry ||
          !["store", "forward", "pay", "total", "profit"].every((k) => Number.isInteger(raw.carry[k])))) ||
      (raw.bargain && (raw.level !== 2 || !Array.isArray(raw.bargain)))
    )
      return fresh();
    delivery(raw);
    return raw;
  } catch {
    return fresh();
  }
}

function deck(s, t, shipping, real = null) {
  const m = real?.m || market(s),
    d = real?.d || delivery(s),
    done = s.ended;
  const sky = real ? (real.round - 1) % 3 : isRace(s) ? s.round : [0, 1, 2, 1, 0][s.level];
  const full = done && !d.missing;
  const spots = [
    [150, 337],
    [400, 366],
    [650, 337],
  ];
  const routes = spots
    .map(([x, y], i) =>
      one(d.chosen, i) && !m.boats[i].later
        ? `<path d="M${x} ${y} Q${x + 8} ${
            205 + i * 18
          } 205 208" fill="none" stroke="#fffcce" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 12" class="wb-trail"/>`
        : "",
    )
    .join("");
  const boats = m.boats
    .map((b, i) => {
      const on = one(d.chosen, i),
        name = names(t)[i];
      const tag = real
        ? marks(t, b.talk?.offer)[b.mark]
        : b.gone
          ? t("已离港", "Sailed")
          : b.signed
            ? t("已签约", "Signed")
            : b.later
              ? t("明天到", "Tomorrow")
              : on
                ? t("已选", "Chosen")
                : "";
      const description =
        name +
        " · " +
        (tag ? tag + " · " : "") +
        bag(b.qty, t) +
        t("，每袋 " + b.price + " 枚", ", " + b.price + " per bag");
      return btn(
        "boat" + i,
        `
      <span class="wb-sprite">${flourBoat(i, on)}</span>
      ${tag ? `<span class="wb-tag">${on ? icon("check") : ""}${tag}</span>` : ""}
      ${
        b.gone
          ? ""
          : `<span class="wb-deal"><strong>${bag(b.qty, t)}</strong><span>${coin}<b>${b.price}</b>${t(
              "/袋",
              "/bag",
            )}</span></span>`
      }`,
        "wb-supplier wb-s" +
          i +
          (on ? " wb-on" : "") +
          (b.gone ? " wb-gone" : "") +
          (b.later ? " wb-later" : ""),
        `${sr(description)} aria-pressed="${on}" ${
          done || shipping || b.gone || b.signed || b.waiting ? "disabled" : ""
        }`,
      );
    })
    .join("");
  const tally = d.missing
    ? t("还差 " + d.missing + " 袋", d.missing + " short")
    : d.over
      ? m.store
        ? t("存下 " + bag(d.over, t), bag(d.over, t) + " stored")
        : t("多买 " + bag(d.over, t), d.over + " extra")
      : t("刚刚好", "Exact fit");
  const loaves = Array.from(
    { length: m.need },
    (_, i) => `<span class="wb-slot ${i < d.baked ? "wb-full" : ""}">${loaf}</span>`,
  ).join("");
  return `<div class="wb-board wb-sky${sky} ${done ? "wb-done" : ""} ${shipping ? "wb-shipping" : ""}">
    <div class="wb-scene">${bay(sky)}
      <div class="wb-home">${bakeryPier(d.baked > 0)}</div>
      <div class="wb-light">${beaconPier(full || sky === 2)}</div>
      <svg class="wb-path" viewBox="0 0 800 500" aria-hidden="true">${routes}
        <path d="M258 224 Q439 296 664 219" fill="none" stroke="#fffcc5" stroke-width="3.8" stroke-linecap="round" stroke-dasharray="4 10"/>
      </svg>
      <div class="wb-post">${d.baked === 0 && (done || shipping) ? "" : deliveryBoat}</div>
      ${
        done
          ? `<div class="wb-stamp ${full ? "" : "wb-stamp-short"}">${full ? icon("check") : ""}${
              full ? t("全部送达", "Delivered") : t("少送 " + d.missing + " 个", d.missing + " short")
            }</div>`
          : ""
      }
      ${boats}
      ${
        !real && !done && !shipping && !d.chosen && !d.bags && !m.response
          ? `<span class="wb-tap">${t("点船进货", "Pick a boat")} <b>↓</b></span>`
          : ""
      }
    </div>
    <div class="wb-tray" aria-live="polite"><div><b>${d.baked} / ${m.need}</b> ${t("个面包", "loaves")}</div>
    <div class="wb-buns" aria-hidden="true">${loaves}</div><strong class="${
      !d.missing && !d.over ? "wb-exact" : ""
    }">${tally}</strong></div>
  </div>`;
}

function captain(s, t) {
  const m = market(s),
    d = delivery(s),
    r = m.response;
  if (r && !r.ok)
    return t(
      names(t)[r.index] + "觉得价太低，开走了。看看另外两艘船还能凑多少。",
      names(t)[r.index] + " sailed off. See what you can bake with the two boats left.",
    );
  if (r)
    return t(
      names(t)[r.index] + "同意了！这批货已经签下，不能撤回。剩下的船还可以挑。",
      names(t)[r.index] + " agreed! That load is locked in. Choose the rest.",
    );
  if (s.level === 3 && d.forward)
    return t(
      "白兔明天才到。今天的 4 个面包，得靠另外两艘船。",
      "Bunny arrives tomorrow. Today's four loaves must come from the other boats.",
    );
  if (s.level === 4 && !d.chosen)
    return d.bags
      ? t(
          "早上好！开门就有 " + d.bags + " 袋面粉。先看看托盘，还要买多少？",
          "Morning! We start with " + bag(d.bags, t) + ". Check the tray. How much more do we need?",
        )
      : t(
          "今天没有存货和预订单。每袋 4 枚，还能赚多少？",
          "No stock or preorders today. What can we earn at four coins a bag?",
        );
  if (s.level === 2)
    return t(
      "今天你能谈一次价。有人急着回家，也有人宁可空船回港。",
      "You get one counteroffer. Some are in a hurry. Others would rather walk away.",
    );
  if (d.over)
    return m.store
      ? t("剩下的每袋付 1 枚保管费，明天就能接着用。", "Pay one coin per extra bag and use it tomorrow.")
      : t(
          "多买的 " + d.over + " 袋用不上，还得每袋付 1 枚处理费。比一比，哪种买法更赚？",
          "Each extra bag costs one more coin to discard. Which mix earns more?",
        );
  if (d.chosen && !d.missing)
    return t(
      "刚好装满了！你也可以换一艘船，比比哪种组合更赚钱。",
      "Full tray! Swap a boat if you want to compare profits.",
    );
  if (d.chosen)
    return t(
      "还缺 " + d.missing + " 袋。再挑一艘，或者点已选的船把货退回去。",
      "Still " + d.missing + " short. Pick another boat or tap a chosen one to return it.",
    );
  if (isRace(s))
    return t(
      "咱俩比三单！我从最便宜的船开始买，够了就停。你能比我赚得多吗？",
      "Three orders! I buy the cheapest bags first until I have enough. Can you beat me?",
    );
  return [
    t(
      "我来烤，你来买面粉！点船买下整批货，1 袋面粉烤 1 个面包。",
      "I bake, you buy! Tap a boat for its whole load. One bag makes one loaf.",
    ),
    t(
      "白兔把每袋面粉涨到了 4 枚。多买一袋，有没有可能更省钱？",
      "Bunny now charges 4 per bag. Could buying one extra actually be cheaper?",
    ),
    "",
    t(
      "明天还要送 6 个，那时每袋涨到 4 枚。你想提前囤多少？",
      "We need six more tomorrow, when flour costs 4 per bag. How much will you save?",
    ),
  ][s.level];
}

const row = (heading, v, kind = "") => `<div class="wb-line ${kind}"><span>${heading}</span><b>${v}</b></div>`;
const cat = (t, speech, mood = "neutral") =>
  `<div class="wb-talk"><div>${bakerCat(mood)}</div><div><b>${t(
    "搭档阿橘",
    "Pip · Your baker",
  )}</b><p>${speech}</p></div></div>`;
const stars = (n) =>
  `<span class="wb-stars" aria-label="${n}/3">${[1, 2, 3]
    .map((i) => `<i class="${n >= i ? "wb-gold" : ""}">${icon("star")}</i>`)
    .join("")}</span>`;
function order(s, t, shipping) {
  const m = market(s),
    d = delivery(s);
  const buying = d.bags - (s.carry?.store || 0);
  const detail = s.carry
    ? t(
        "库存 " + s.carry.store + " 袋 · 预订到货 " + s.carry.forward + " 袋（" + s.carry.pay + " 枚）",
        s.carry.store + " stored · " + s.carry.forward + " reserved (" + s.carry.pay + " coins)",
      )
    : d.forward
      ? t(
          "已选次日到货 " + d.forward + " 袋，明天付款 " + d.pay + " 枚",
          d.forward + " reserved for tomorrow · pay " + d.pay + " then",
        )
      : m.store
        ? t("白兔的货明早到，按到货日付款。", "Pay for Bunny's load on arrival tomorrow.")
        : "";
  const details = detail ? `<div class="wb-note">${detail}</div>` : "";
  const live = d.bags || d.forward || m.response || s.carry;
  const ledger = live
    ? row(t("卖出 " + d.baked + " 个面包", d.baked + " loaves sold"), num(d.revenue), "wb-plus") +
      row(t("买入 " + buying + " 袋面粉", bag(buying, t) + " purchased"), num(-d.cost)) +
      row(t("烤炉费", "Baking"), num(-d.baked)) +
      (d.missing
        ? row(t("少交 " + d.missing + " 个", d.missing + " short"), num(-d.missing), "wb-minus")
        : "") +
      (d.over
        ? row(m.store ? t("仓储费", "Storage") : t("剩料处理费", "Disposal"), num(-d.over), "wb-minus")
        : "")
    : row(t("卖出 1 个面包", "Sell a loaf"), t("收 " + m.sale + " 枚", "+" + m.sale + " coins"), "wb-plus") +
      row(t("烤 1 个面包", "Bake a loaf"), t("花 1 枚", "−1 coin")) +
      row(t("少交 1 个", "Miss a loaf"), t("罚 1 枚", "−1 coin")) +
      row(
        m.store ? t("多 1 袋面粉", "Store a bag") : t("多买 1 袋", "Discard a bag"),
        m.store ? t("保管费 1 枚", "−1 coin") : t("处理费 1 枚", "−1 coin"),
      );
  const ready = d.chosen || s.carry || m.response;
  const label = shipping
    ? t("正在送货…", "Delivering…")
    : !ready
      ? t("先选一艘船", "Pick a boat first")
      : d.baked
        ? t("开炉，送出 " + d.baked + " 个", "Bake & deliver " + d.baked)
        : t("今天停炉", "Close for today");
  return `${cat(
    t,
    captain(s, t),
    d.over || (m.response && !m.response.ok) ? "worried" : !d.missing ? "happy" : "neutral",
  )}
    <div class="wb-slip">
      <div class="wb-bill-title"><h2>${t("灯塔要 " + m.need + " 个", "Order · " + m.need + " loaves")}</h2>
        <span>${t("每个卖 " + m.sale + " 枚", m.sale + " coins / loaf")}</span></div>
      ${details}${ledger}
      ${
        s.level === 0
          ? row(
              t(
                "阿橘赚了 " + record(s).rival + " 枚，能超过它吗？",
                "Can you beat Pip’s " + record(s).rival + " coins?",
              ),
              d.profit > record(s).rival ? icon("check") : icon("star"),
              "wb-target",
            )
          : ""
      }
    </div>
    ${m.discounts ? btn("haggle", t("和船长还价 · 还剩 1 次", "Counteroffer · 1 left"), "wb-haggle") : ""}
    <div class="wb-tail">
      <div class="wb-total"><b>${t("预计净赚", "Est. profit")}</b><strong class="${
        live && d.profit < 0 ? "wb-minus" : ""
      }">${coin}${live ? num(d.profit) : "—"}</strong></div>
      <div class="wb-ctas">${btn(
        "reset",
        icon("undo"),
        "wb-secondary",
        sr(t("重选", "Reset")) + (!d.chosen || shipping || m.response ? " disabled" : ""),
      )}
        ${btn("bake", label + icon("arrow"), "wb-main", !ready || shipping ? "disabled" : "")}</div>
    </div>`;
}

function outcome(s, t) {
  const d = delivery(s),
    race = isRace(s),
    final = race && s.round === 2;
  const best = topPlan(s),
    rival = record(s).rival,
    me = currentScore(s, "me"),
    them = currentScore(s, "rival");
  const wins = d.total === best.total;
  const title = final
    ? me > them
      ? t("你赢了阿橘！", "You beat Pip!")
      : me === them
        ? t("不分胜负！", "It's a tie!")
        : t("阿橘赢了！", "Pip wins!")
    : s.level === 4
      ? t("两天", "Two days · ") + daily(d.total, t)
      : daily(d.profit, t);
  let note;
  if (changeDay(s))
    note = t(
      "明早能用 " +
        (d.store + d.forward) +
        " 袋，其中 " +
        d.store +
        " 袋在仓库，" +
        d.forward +
        " 袋还在船上。",
      "Tomorrow starts with " + d.store + " stored bags and " + d.forward + " on the way.",
    );
  else if (s.level === 4)
    note = t(
      "第一天 " +
        num(s.carry.profit) +
        " 枚，第二天 " +
        num(d.profit) +
        " 枚。便宜的预订单只能等到交货那天用。",
      "Day one " +
        num(s.carry.profit) +
        ", day two " +
        num(d.profit) +
        ". Advance orders only count on arrival.",
    );
  else if (s.level === 1 && wins)
    note = t(
      "多买的 1 袋花了 1 枚处理费，可整船的差价省了 2 枚！",
      "An extra bag cost 1 to discard, but the boatload saved 2.",
    );
  else if (s.level === 2 && s.bargain)
    note = market(s).response.ok
      ? t(
          "你谈下的折扣省了 " +
            market(s).boats[s.bargain[0]].qty * s.bargain[1] +
            " 枚。还价成功的货也得全收。",
          "Your signed deal saved " +
            market(s).boats[s.bargain[0]].qty * s.bargain[1] +
            " coins. The entire load is binding.",
        )
      : t(
          "压价太狠，船就走了。重谈时试试另一位船长。",
          "A steep cut cost you a boat. Try a different skipper.",
        );
  else if (d.missing)
    note = t(
      "少送 " + d.missing + " 个，少收 " + d.missing * market(s).sale + " 枚货款，另罚 " + d.missing + " 枚。",
      "Missing " +
        d.missing +
        " cost " +
        d.missing * market(s).sale +
        " in sales and " +
        d.missing +
        " in penalties.",
    );
  else if (d.over)
    note = t(
      "多买的 " + d.over + " 袋没有收入，又花了 " + d.over + " 枚处理费。",
      "The surplus earned nothing and cost " + d.over + " more to discard.",
    );
  else
    note = wins
      ? t(
          "满载到港，一袋也没浪费！这单已经赚到最多了。",
          "Every loaf delivered and no waste. That's the best return!",
        )
      : t("面包送齐了。试试换一艘船，比较整批花费。", "Order filled. Can you spend less by switching boats?");
  const nextLabel = final
    ? t("再比三单", "New match")
    : race
      ? t("下一单", "Next order")
      : t(
          ["白兔涨价了", "去和船长还价", "给明天备货", "等明天到货", "和阿橘比三单"],
          ["A price hike", "Meet the skippers", "Stock up", "Next morning", "Race Pip"],
        )[s.level];
  return `${cat(t, note, wins || d.profit > 0 ? "happy" : "worried")}
    <div class="wb-slip">
      <div class="wb-bill-title"><h2>${title}</h2>${!changeDay(s) ? stars(badges(s)) : ""}</div>
      ${s.carry ? row(t("昨日净赚", "Yesterday"), num(s.carry.profit)) : ""}
      ${row(t("卖面包", "Sales"), num(d.revenue), "wb-plus")}
      ${row(t("面粉和烤炉费", "Flour & baking"), num(-d.cost - d.baked))}
      ${d.missing ? row(t("少交罚款", "Shortfall"), num(-d.missing), "wb-minus") : ""}
      ${
        d.over
          ? row(market(s).store ? t("仓储费", "Storage") : t("处理费", "Disposal"), num(-d.over), "wb-minus")
          : ""
      }
      ${s.carry || final ? row(t("今日净赚", "Today"), num(d.profit)) : ""}
      ${
        race
          ? row(t("累计 · 你 / 阿橘", "Total · You / Pip"), me + " / " + them, "wb-vs")
          : changeDay(s)
            ? row(t("明早到货时应付", "Due tomorrow"), d.pay)
            : row(t("本关最高利润", "Best possible"), best.total + " " + t("枚", "coins"), "wb-vs")
      }
      ${!race && !changeDay(s) && s.level !== 4 ? row(t("阿橘只挑便宜的", "Pip buys cheap"), num(rival)) : ""}
      ${final ? row(t("本标签页三单纪录", "Best total this tab"), num(s.best)) : ""}
      ${!changeDay(s) ? btn("compare", t("看看另一种买法", "Compare plans") + " ↗", "wb-compare") : ""}
    </div>
    <div class="wb-tail">
      <div class="wb-ctas">${btn("repeat", icon("undo") + t("重试", "Retry"), "wb-secondary")}
        ${btn("next", nextLabel + icon("arrow"), "wb-main")}</div>
        ${
          s.level === 4 || final
            ? btn("bridge", t("去 SCML 接一笔真实订单", "Try a real SCML order") + " ↗", "wb-bridge")
            : ""
        }
    </div>`;
}

function planLine(plan, t) {
  const { now, at } = plan;
  const items = at.boats.flatMap((b, i) =>
    one(now.chosen, i)
      ? [names(t)[i] + " " + b.qty + " × " + b.price + (b.later ? t("（明天到）", " (tomorrow)") : "")]
      : [],
  );
  return (
    (items.join(" + ") || t("不用再买", "No new purchase")) + t(" → 净利 ", " → profit ") + num(now.profit)
  );
}

export function makeWharf({ root, modal, t, openGame, unified, translate, liveApi }) {
  let s = restore(),
    shipping = false,
    sound = true,
    audio,
    animation,
    visible = false;
  const skipper = () => names(t);
  try {
    sound = localStorage.getItem("scml.sfx") !== "off";
  } catch {}
  function fx(kind) {
    // Short interface sounds, only after the player's first gesture.
    if (!sound || !window.AudioContext) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === "suspended") audio.resume();
      const a = audio.currentTime;
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      const [from, to, len] = {
        add: [380, 940, 0.105],
        drop: [410, 185, 0.085],
        horn: [244, 226, 0.42],
        cash: [1480, 1520, 0.25],
      }[kind];
      osc.type = kind === "horn" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(from, a);
      osc.frequency.exponentialRampToValueAtTime(to, a + len);
      gain.gain.setValueAtTime(0.0001, a);
      gain.gain.exponentialRampToValueAtTime(0.075, a + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, a + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(a);
      osc.stop(a + len + 0.02);
    } catch {
      /* Muted browser */
    }
  }
  function persist() {
    try {
      sessionStorage.setItem(key, JSON.stringify(s));
    } catch {}
  }
  function change(level) {
    const { medals, best } = s;
    s = { ...fresh(), medals, best, level };
    if (isRace(s)) s.seed = raceSeed(Math.floor(Math.random() * 1000000));
  }
  function popup(title, content) {
    modal.classList.add("wb-dialog");
    modal.innerHTML = `<div class="wb-dialog-head"><h2 id="wb-modal-title">${title}</h2>${btn(
      "close",
      "×",
      "wb-close",
      sr(t("关闭", "Close")),
    )}</div>${content}`;
    modal.setAttribute("aria-labelledby", "wb-modal-title");
    if (!modal.open) modal.showModal();
  }
  function skippers() {
    const hints = t(
      ["我得赶回家，今天好商量。", "船油贵，我最多让 1 枚。", "一袋少收 2 枚我就走。"],
      [
        "I'm in a hurry. Make me an offer.",
        "Fuel is dear. One coin off at most.",
        "Two coins off and I'm gone.",
      ],
    );
    popup(
      t("你想和谁谈？", "Which skipper?"),
      `
      <p>${t(
        "只能向一艘船还价。对方答应就签下整船货，拒绝就开走。",
        "Make one counteroffer. A yes locks in the whole load. A no sends the boat away.",
      )}</p>
      ${market(s)
        .boats.map(
          (b, i) => `<div class="wb-skipper"><div>${flourBoat(i)}</div><div><b>${skipper()[i]} · ${bag(
            b.qty,
            t,
          )} × ${b.price}</b>
        <p>${hints[i]}</p><div class="wb-ctas">${[1, 2]
          .map((c) =>
            btn(
              "offer" + i + c,
              t("报 " + (b.price - c) + " 枚/袋", "Offer " + (b.price - c) + " / bag"),
              "wb-secondary",
            ),
          )
          .join("")}</div></div></div>`,
        )
        .join("")}
      `,
    );
  }
  function compare() {
    const b = topPlan(s);
    const own = delivery(s),
      other = cheapest(original(s), s.carry);
    const contrast =
      s.level === 4
        ? t(
            "两天一起算。预订的面粉在第二天扣款，留下的现货在第一天收保管费。",
            "Two days count together. Pay storage tonight and preorders on arrival.",
          )
        : s.level === 2
          ? t(
              "重来时可换一个还价对象。签下的船不能退，谈崩的船不会再来。",
              "A retry lets you renegotiate. Accepted deals are binding. Rejected boats leave.",
            )
          : t(
              "按单价从低到高买整船，同价先拿大船，够用就停。",
              "Take the cheapest loads first. Break ties by size and stop when the order is covered.",
            );
    popup(
      t("换一种买法", "Compare plans"),
      `
      ${row(t("你赚了", "You earned"), num(own.total))}
      ${s.level === 4 ? "" : row(t("阿橘只挑便宜的", "Pip buys cheap"), num(other.profit))}
      <p>${contrast}</p>
      ${s.level !== 4 ? `<div class="wb-example">${planLine({ at: original(s), now: other }, t)}</div>` : ""}
      <h3>${t("最高能赚 " + b.total + " 枚", "Best return · " + b.total)}</h3>
      <p>${t(
        "把所有船的组合都试一遍，包括不买。下面是一种最高分的买法。",
        "We tested all combinations, including buying nothing. Here's a top plan.",
      )}</p>
      <div class="wb-example">${
        b.at.response
          ? t(
              "向" + skipper()[b.at.response.index] + "每袋还价 " + b.at.response.discount + " 枚",
              "Ask " + skipper()[b.at.response.index] + " for " + b.at.response.discount + " off per bag",
            ) + "<br>"
          : ""
      }
      ${b.future ? t("第一天　", "Day 1 · ") : ""}${planLine(b, t)}${
        b.future ? "<br>" + t("第二天　", "Day 2 · ") + planLine(b.future, t) : ""
      }</div>
      ${btn("repeat", t("我再试试", "Retry this order"), "wb-main")}`,
    );
  }
  function how() {
    popup(
      t("这家店怎么赚钱？", "How does the bakery earn?"),
      `
    ${cat(
      t,
      t(
        "你管进货，我负责烤。送到灯塔的面包才有收入。每次进货，都得把一整船买下来。",
        "You buy, I bake. Only delivered loaves earn coins. Take whole boatloads.",
      ),
      "happy",
    )}
    <h3>${t("每一单都算净利润", "Profit on each order")}</h3>
    <p>${t(
      "1 袋面粉烤 1 个。每个扣 1 枚烤炉费，少送 1 个罚 1 枚，多 1 袋再付 1 枚处理费。备货关可以付 1 枚把 1 袋存到明天。",
      "One bag makes a loaf. Baking, missing a loaf, and discarding an extra bag each cost one coin. In the storage chapter you can keep a bag overnight for one coin.",
    )}</p>
    <h3>${t("如何拿到三颗星？", "How do I get three stars?")}</h3>
    <p>${t(
      "送齐订单、净赚为正、达到最高利润各得一星。三单挑战把送齐改成赚得不比阿橘少。阿橘只买便宜货，同价先拿大船。重试可以改买法，挑战赛按三单的总利润比输赢。",
      "One star for a full delivery, one for positive profit and one for the best possible profit. In a challenge, matching or beating Pip replaces the delivery star. Pip buys cheap, larger boats first on ties. Beat Pip on total profit over three orders.",
    )}</p>
    <h3>${t("与 SCML 的关系", "What carries over to SCML?")}</h3>
    <p>${t(
      "小船是供应商，烤炉是生产线，灯塔是客户。海湾用简化的教学价格。正式模拟器中，每家工厂都能多轮谈数量、价格与交期，OneShot 当天清算，Standard 可以留库存。",
      "Boats are suppliers, ovens are production lines, and the lighthouse is your customer. This bay uses simplified prices. The SDK lets you negotiate quantity, price and delivery. OneShot settles today. Standard carries inventory.",
    )}</p>
    ${btn("bridge", t("去真实引擎试一单", "Try an SDK order") + icon("arrow"), "wb-main")}`,
    );
  }
  function bridge() {
    popup(
      t("从海湾到 SCML", "From the bay to SCML"),
      `
      ${cat(
        t,
        t(
          "这次你当下游采购。先看工厂还缺多少件，再把数量分给几家供应商。别忘了，他们可能还价。",
          "You're the buyer. Check today's needs, then spread your order among suppliers. They can counter.",
        ),
      )}
      <h3>${t("第一天的小目标", "Your first-day goal")}</h3>
      <p>${t(
        "在 OneShot 里尽量交齐订单，并让当天盈利。先改一家供应商的数量，看看试算怎么变。真实模拟支持多轮谈判，每天都能看账单。",
        "Fill the OneShot order at a profit. Change one quantity to see the estimate move. Negotiate over several rounds and check your daily statement.",
      )}</p>
      ${btn("live", t("海湾实战 · 直接点船还价", "Live play · negotiate by boat") + icon("arrow"), "wb-main")}
      ${btn("teach", t("教学局 · 3 天", "Tutorial · 3 days") + icon("arrow"), "wb-secondary")}
      ${btn("compete", t("竞赛局 · 50 天", "Competition · 50 days"), "wb-secondary")}`,
    );
  }
  let live = null,
    liveDraft = {},
    liveKey = "",
    ticket = 0;
  function showLive(g, identity) {
    visible = true;
    const id = identity + "/" + g.revision;
    if (liveKey !== id) {
      liveKey = id;
      liveDraft = {};
    }
    const turn = liveTable(g, liveDraft);
    live = { g, identity, turn };
    const { m, receipt, actions, pending, round, signed } = turn;
    const lineTitle = t("实战接单", "Live orders");
    const heading = receipt
      ? receipt.shortfall
        ? t("今天没能送齐", "A short delivery")
        : t("今天的订单送齐了！", "Order delivered!")
      : t(
          "灯塔要 " + m.need + " 个，怎么跟船长谈？",
          "The lighthouse wants " + m.need + ". What's your offer?",
        );
    const speech = receipt
      ? receipt.shortfall
        ? t(
            "今天少交 " +
              receipt.shortfall +
              " 个，除了少收货款，还付了 " +
              receipt.shortCost.toFixed(2) +
              " 枚罚款。",
            "Short by " +
              receipt.shortfall +
              ". You lost sales and paid " +
              receipt.shortCost.toFixed(2) +
              " in penalties.",
          )
        : receipt.leftover
          ? t(
              "多出的 " + receipt.leftover + " 袋当天处置了。明天试着少签一点。",
              "We discarded " + receipt.leftover + " bags. Try a smaller order tomorrow.",
            )
          : receipt.profit <= 0 && receipt.produced > 0
            ? t(
                "送齐了也" +
                  (receipt.profit < 0 ? "会亏钱" : "只够回本") +
                  "！收入 " +
                  receipt.revenue +
                  " 枚，面粉和烤炉花了 " +
                  (receipt.purchase + receipt.production) +
                  " 枚。下次试着压低进价。",
                "A full tray can still " +
                  (receipt.profit < 0 ? "lose money" : "break even") +
                  ". Sales " +
                  receipt.revenue +
                  ", costs " +
                  (receipt.purchase + receipt.production) +
                  ". Try bidding lower.",
              )
            : t(
                "面粉一袋没剩。明天的订单和价格会变，别忘了重新算。",
                "No flour left! Tomorrow's order and prices can change.",
              )
      : pending
        ? t(
            "船长回信了。点船接受、还价或结束，再一起提交。",
            "Replies are in. Tap a boat to accept, counter or leave. Send all together.",
          )
        : round === 1 && !signed && m.boats.every((b) => b.mark === "offer" && !b.talk?.offer)
          ? t(
              "这次可以拆单。我先平分了数量，点船改数量和单价，再一起发出。",
              "You can split loads now. I drafted equal orders. Tap boats to change quantity or price, then send.",
            )
          : t(
              "点船可以改决定。等回信的订单还没签，已签约的才算到手。",
              "Tap to revise. Waiting offers may still fail. Signed loads are guaranteed.",
            );
    const reply = receipt
      ? ""
      : `<div class="wb-slip wb-real-slip"><div class="wb-bill-title"><h2>${t("今日采购", "Purchases")}</h2>
      <span>${t("已签 " + bag(signed, t), "Signed · " + bag(signed, t))}</span></div>
      ${m.boats
        .map((b, i) =>
          btn(
            "boat" + i,
            `<b>${names(t)[i]}</b><span>${b.qty ? b.qty + " × " + b.price : "—"}</span><em>${
              marks(t, b.talk?.offer)[b.mark]
            }${b.talk ? " ›" : ""}</em>`,
            "wb-offer-row",
            b.talk ? "" : "disabled",
          ),
        )
        .join("")}
      <p class="wb-rate">${t(
        "交齐收 " + g.externalTotal.toFixed(0) + " 枚 · 每个烤炉费 " + g.unitCost + " 枚",
        "Full order pays " + g.externalTotal + " · Baking " + g.unitCost + " each",
      )}</p>
      </div>
      <div class="wb-tail">
        <div class="wb-total"><b>${t(
          "全成交净赚",
          "If offers land",
        )}</b><strong id="wb-live-est" aria-live="polite">…</strong></div>
        <div class="wb-ctas">${btn("liveAuto", t("托管今天", "Autoplay"), "wb-secondary")}
        ${btn(
          "liveSend",
          pending
            ? t("还要回应 " + pending + " 家", pending + " pending")
            : t("发送本轮决定", "Send decisions") + icon("arrow"),
          "wb-main",
          pending ? "disabled" : "",
        )}</div>
      </div>`;
    const review = receipt
      ? `<div class="wb-slip">
      <div class="wb-bill-title"><h2>${t("实收净利润", "Actual profit")}</h2><strong>${coin} ${num(
        +receipt.profit.toFixed(2),
      )}</strong></div>
      ${row(t("销售收入", "Sales"), "+" + receipt.revenue.toFixed(2), "wb-plus")}
      ${row(t("面粉", "Flour"), num(-receipt.purchase))}
      ${row(t("烤炉费", "Baking"), num(-receipt.production))}
      ${row(
        t("少交和处置费", "Shortfall & waste"),
        num(-Number((receipt.shortCost + receipt.disposal).toFixed(2))),
      )}
      ${row(t("累计盈亏", "Total profit"), num(+(g.balance - g.history[0].opening).toFixed(2)), "wb-vs")}
      ${g.rank ? row(t("本场排名", "World rank"), g.rank + " / 6") : ""}
      </div>
      <div class="wb-tail"><div class="wb-ctas">${btn(
        "liveClassic",
        t("完整账单", "Statement"),
        "wb-secondary",
      )}
      ${
        g.phase === "done"
          ? btn("liveQuit", t("回面包房", "Bakery"), "wb-main")
          : btn("liveNext", t("明天继续", "Tomorrow") + icon("arrow"), "wb-main")
      }</div></div>`
      : "";
    document.title = lineTitle + " · SCML";
    document.body.classList.add("wb-mode");
    root.innerHTML = `<div class="wb-shell">
      <div class="wb-bar"><div class="wb-brand"><span>${loaf}</span>${t("海盐面包房", "Saltwind Bakery")}</div>
      <div class="wb-tools">${btn("liveGuide", icon("help") + t("玩法", "Guide"), "wb-tool")}${btn(
        "liveClassic",
        t("工厂视图", "Factory view"),
        "wb-tool wb-link",
      )}${unified ? "" : btn("language", t("EN", "中文"), "wb-tool wb-lang")}${btn(
        "liveQuit",
        t("退出", "Exit"),
        "wb-tool",
      )}</div></div>
      <div class="wb-head"><div class="wb-live-label">${lineTitle}　·　SCML 0.10.0　/　OneShot</div>
        <div class="wb-title"><h1>${heading}</h1><span>${t(
          "第 " + (g.day + 1) + " / " + g.days + " 天",
          "Day " + (g.day + 1) + "/" + g.days,
        )} ${
          receipt ? "" : t(" · 第 " + round + " / " + g.rounds + " 轮", " · Round " + round + "/" + g.rounds)
        }</span></div></div>
      <div class="wb-layout">${deck({ ended: !!receipt }, t, false, turn)}
        <div class="wb-paper">${cat(
          t,
          speech,
          receipt ? (receipt.profit >= 0 ? "happy" : "worried") : "neutral",
        )}${review || reply}</div>
      </div></div>`;
    const seq = ++ticket;
    if (!receipt)
      liveApi
        .preview({ revision: g.revision, actions })
        .then((result) => {
          if (seq !== ticket || !live) return;
          const el = root.querySelector("#wb-live-est");
          if (!el) return;
          el.textContent = num(+result.profit.toFixed(2));
          el.classList.toggle("wb-minus", result.profit < 0);
        })
        .catch(() => {
          if (seq === ticket && root.querySelector("#wb-live-est"))
            root.querySelector("#wb-live-est").textContent = "—";
        });
  }
  function offerDialog(i) {
    const b = live.turn.m.boats[i],
      talk = b.talk;
    if (!talk) return;
    const [qty, , range] = talk.bounds;
    const draft = liveDraft[b.id];
    const indices = ([min, max], cur) =>
      Array.from(
        { length: max - min + 1 },
        (_, j) => `<option value="${j + min}" ${j + min === cur ? "selected" : ""}>${j + min}</option>`,
      ).join("");
    const hint = talk.offer
      ? t(
          "我可以给你 " + talk.offer[0] + " 袋，每袋 " + talk.offer[2] + " 枚。",
          "I can sell you " + talk.offer[0] + " bags at " + talk.offer[2] + " each.",
        )
      : t("你想要多少袋？开个价吧。", "How many bags? Name your price.");
    popup(
      names(t)[i] + " · " + b.id,
      `
      <div class="wb-skipper"><div>${flourBoat(i)}</div><div><b>${hint}</b>
      <p>${t(
        "今天还缺 " + live.g.need + " 袋，未计草稿。",
        "Still need " + live.g.need + " bags before drafts.",
      )}</p></div></div>
      ${
        talk.offer
          ? btn(
              "take" + i,
              t(
                "接受原价 · " + talk.offer[0] + " 袋 × " + talk.offer[2],
                "Accept · " + talk.offer[0] + " × " + talk.offer[2],
              ),
              "wb-main",
            )
          : ""
      }
      ${
        talk.final
          ? `<p>${t("最后一轮，只能接受或结束。", "Final turn. Accept or end.")}</p>`
          : `<div class="wb-live-input"><label>${t("数量", "Bags")}<select id="wb-qty">${indices(
              qty,
              draft.qty,
            )}</select></label><label>${t("每袋单价", "Per bag")}<select id="wb-price">${indices(
              range,
              draft.price,
            )}</select></label></div>` +
            btn(
              "bid" + i,
              talk.offer ? t("按这个价还价", "Counter with this") : t("写入报价", "Set offer"),
              talk.offer ? "wb-secondary" : "wb-main",
            )
      }
      ${btn("decline" + i, t("结束和这艘船的谈判", "End this negotiation"), "wb-bridge")}`,
    );
  }
  async function liveClick(a) {
    const { g, identity, turn } = live;
    if (a === "language") return translate();
    if (a === "liveGuide")
      return popup(
        t("同时和三艘船谈生意", "Three simultaneous deals"),
        `<p>${t(
          "现在你经营 SCML 下游工厂。数字来自 0.10.0 引擎，船只是供应商的化身。你买面粉，烤面包，给灯塔交货，目标是让整局利润尽可能高。",
          "Run a downstream SCML 0.10.0 factory. Boats represent suppliers. Buy, bake and deliver to maximize profit over the full run.",
        )}</p><h3>${t("点船写报价，一起发出去", "Tap boats, then send together")}</h3><p>${t(
          "每艘船可以报不同的数量和单价。对方可能接受、还价或退出。所有选择提交后才生效，已签的单不能撤回。",
          "Set quantities and prices separately. Agents can accept, counter or walk away. Drafts take effect when sent. Signed deals are final.",
        )}</p>
      <h3>${t("预览和实收", "Forecast and settlement")}</h3><p>${t(
        "托盘按已签、准备接受和所有在谈报价都成交时的数量显示。试算不计还没回应的来价。日结才是实际收益，罚金和处置费每天都可能变化。",
        "The tray assumes signed, accepted and outgoing offers all land. Unanswered incoming offers are excluded. The actual statement uses the day's penalty and disposal costs.",
      )}</p>
      <p>${t(
        "托管会替你谈完今天。切换到工厂视图可以看市场、逐轮记录和完整账单，未提交的草稿会重置。",
        "Autoplay negotiates for the day. Factory view has prices, logs and full statements. Switching resets drafts.",
      )}</p>`,
      );
    if (a === "liveClassic") return liveApi.classic();
    if (a === "liveQuit") {
      if (
        g.phase === "done" ||
        confirm(t("结束这局实战并返回面包房？", "End this run and return to the bakery?"))
      )
        await liveApi.quit();
      return;
    }
    if (a === "liveNext") return liveApi.send("act", { revision: g.revision, actions: {} });
    if (a === "liveAuto") {
      if (confirm(t("放弃本轮草稿，让托管策略谈完今天？", "Discard drafts and autoplay the rest of today?")))
        return liveApi.send("auto", { revision: g.revision });
      return;
    }
    if (a === "liveSend" && !turn.pending) {
      if (
        turn.ending &&
        turn.d.missing &&
        !confirm(
          t(
            "还差 " + turn.d.missing + " 袋。确定放弃这轮能回应的所有订单？",
            "Still " + turn.d.missing + " short. End all the negotiations you can answer now?",
          ),
        )
      )
        return;
      return liveApi.send("act", { revision: g.revision, actions: turn.actions });
    }
    const i = Number(a.at(-1));
    if (a.startsWith("boat")) return offerDialog(i);
    const b = turn.m.boats[i];
    if (!b?.talk) return;
    const move = liveDraft[b.id];
    if (a.startsWith("take")) move.kind = "accept";
    if (a.startsWith("decline")) move.kind = "end";
    if (a.startsWith("bid")) {
      move.kind = "offer";
      move.price = Number(modal.querySelector("#wb-price").value);
      move.qty = Number(modal.querySelector("#wb-qty").value);
    }
    fx("add");
    showLive(g, identity);
  }

  function scene() {
    live = null;
    liveKey = "";
    ticket++;
    visible = true;
    const m = market(s),
      race = isRace(s);
    const labels = t(
      ["初次接单", "突然涨价", "和船长还价", "跨夜备货", "三单挑战"],
      ["First order", "Price hike", "Negotiate", "Overnight", "Challenge"],
    );
    const heading = t(
      [
        "灯塔订了 6 个面包，你能赚多少？",
        "白兔涨价了，还要买它的面粉吗？",
        "只有一次还价机会，找谁谈？",
        "明天面粉涨价，今晚要囤货吗？",
        "第二天开门，还需要买多少？",
        "三单生意，你能赢过阿橘吗？",
      ],
      [
        "Six loaves for the lighthouse. How much can you earn?",
        "Bunny raised the price. Still buying?",
        "One counteroffer. Who gets it?",
        "Prices rise tomorrow. Stock up tonight?",
        "Day two. How much more do you need?",
        "Three orders. Can you beat Pip?",
      ],
    )[s.level];
    const brand = `<div class="wb-brand"><span>${loaf}</span>${t(
      "海盐面包房",
      "Saltwind Bakery",
    )}<small>SCML</small></div>`;
    const control =
      btn(
        "sound",
        icon(sound ? "volume" : "muted"),
        "wb-tool",
        sr(sound ? t("关闭音效", "Mute sounds") : t("打开音效", "Turn sounds on")),
      ) +
      btn("help", icon("help") + t("玩法", "Guide"), "wb-tool") +
      btn(
        "duo",
        icon("duo") + t("双人对战", "Two players"),
        "wb-tool wb-duo",
        sr(t("双人对战", "Two players")),
      ) +
      btn("arena", t("工厂模拟器", "Simulator") + icon("arrow"), "wb-tool wb-link") +
      (unified ? "" : btn("language", t("EN", "中文"), "wb-tool wb-lang"));
    const nav = labels
      .map((l, i) =>
        btn(
          "stage" + i,
          `<i>${s.medals[i] === 3 ? icon("check") : i === 4 ? icon("star") : i + 1}</i>${l}`,
          "wb-step",
          `aria-current="${chapter(s) === i ? "step" : "false"}"`,
        ),
      )
      .join("");
    const meta = race
      ? t(
          "第 " + (s.round + 1) + " / 3 单　你 " + currentScore(s, "me") + "　阿橘 " + currentScore(s, "rival"),
          "Order " + (s.round + 1) + "/3　You " + currentScore(s, "me") + " · Pip " + currentScore(s, "rival"),
        )
      : s.level === 3
        ? t("第一天 · 明天还要 6 个", "Day 1 · 6 more tomorrow")
        : s.level === 4
          ? t("第二天 · 昨天 " + num(s.carry.profit) + " 枚", "Day 2 · Yesterday " + num(s.carry.profit))
          : t("第 " + (s.level + 1) + " 关", "Chapter " + (s.level + 1));
    document.title = t("海盐面包房", "Saltwind Bakery") + " · SCML";
    document.body.classList.add("wb-mode");
    root.innerHTML = `<div class="wb-shell">
      <div class="wb-bar">${brand}<div class="wb-tools">${control}</div></div>
      <div class="wb-head">
        <div class="wb-route">${nav}${btn(
          "live",
          t("实战接单", "Live orders") + icon("arrow"),
          "wb-step wb-live-btn",
        )}</div>
        <div class="wb-title"><h1>${heading}</h1>
          <span>${meta}</span>
        </div>
      </div>
      <div class="wb-layout">
        ${deck(s, t, shipping)}
        <div class="wb-paper" aria-label="${t("灯塔订了 " + m.need + " 个", "Lighthouse ordered " + m.need)}">
          ${s.ended ? outcome(s, t) : order(s, t, shipping)}
        </div>
      </div>
    </div>`;
    // Delegate interaction to real buttons. A good click never requires filling in a form.
    persist();
  }

  function leave() {
    live = null;
    ticket++;
    liveKey = "";
    visible = false;
    clearTimeout(animation);
    shipping = false;
    document.body.classList.remove("wb-mode");
    if (modal.open) modal.close();
  }
  function ship() {
    shipping = true;
    fx("horn");
    scene();
    animation = setTimeout(
      () => {
        shipping = false;
        s.ended = true;
        if (!changeDay(s) && !isRace(s)) s.medals[chapter(s)] = Math.max(s.medals[chapter(s)], badges(s));
        if (isRace(s) && s.round === 2) s.best = Math.max(s.best ?? -Infinity, currentScore(s, "me"));
        if (visible) {
          fx("cash");
          scene();
          root.querySelector('[data-wb="next"]')?.focus({ preventScroll: true });
        }
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 60 : 1190,
    );
  }
  function click(e) {
    const b = e.target.closest("button[data-wb]");
    if (!b || !visible || b.disabled || shipping || root.getAttribute("aria-busy") === "true") return;
    const a = b.dataset.wb,
      fromModal = modal.contains(b);
    if (fromModal) modal.close();
    if (a === "close") return;
    if (live) return liveClick(a);
    if (a === "help") return how();
    if (a === "haggle") return skippers();
    if (a === "compare") return compare();
    if (a === "bridge") return bridge();
    if (a === "language") return translate();
    if (["arena", "duo", "teach", "compete", "live"].includes(a)) return openGame(a);
    if (a === "sound") {
      sound = !sound;
      try {
        localStorage.setItem("scml.sfx", sound ? "on" : "off");
      } catch {}
      fx("add");
    } else if (a.startsWith("stage")) {
      const i = Number(a.at(-1));
      if (i === chapter(s)) return;
      if (
        (isRace(s) && !(s.ended && s.round === 2) && (s.round > 0 || s.mask || s.ended)) ||
        (s.level === 4 && !s.ended) ||
        changeDay(s) ||
        (!s.ended && (s.mask || s.bargain))
      ) {
        if (
          !confirm(
            t("切换关卡会放弃这单和当前赛程，确认切换？", "Leave this order and its run to switch chapters?"),
          )
        )
          return;
      }
      change(i === 4 ? 5 : i);
    } else if (a.startsWith("boat")) {
      if (s.ended) return;
      const index = Number(a.at(-1));
      s.mask ^= 1 << index;
      fx(one(s.mask, index) ? "add" : "drop");
    } else if (a.startsWith("offer")) {
      const i = Number(a.at(-2)),
        cut = Number(a.at(-1));
      s.bargain = [i, cut];
      s.mask = delivery(s).chosen;
      fx(market(s).response.ok ? "cash" : "drop");
    } else if (a === "reset") {
      s.mask = 0;
      fx("drop");
    } else if (a === "bake") return ship();
    else if (a === "repeat") {
      if (s.level === 4) change(3);
      else {
        s.mask = 0;
        s.bargain = null;
        s.ended = false;
      }
    } else if (a === "next") {
      if (changeDay(s)) {
        const dinner = delivery(s);
        change(4);
        s.carry = dinner;
      } else if (isRace(s)) {
        if (s.round === 2) change(5);
        else {
          s.records.push(record(s));
          s.round++;
          s.mask = 0;
          s.ended = false;
        }
      } else change(s.level + 1);
    }
    const focus = b.matches(":focus-visible");
    scene();
    if (focus) root.querySelector('[data-wb="' + a + '"]')?.focus({ preventScroll: true });
    if (a.startsWith("boat") && one(s.mask, Number(a.at(-1)))) {
      const fling = document.createElement("div");
      fling.className = "wb-fling wb-from" + a.at(-1);
      fling.innerHTML = loaf;
      root.querySelector(".wb-scene").append(fling);
      fling.addEventListener("animationend", () => fling.remove(), { once: true });
    }
    if (a === "next" || a === "repeat" || a.startsWith("stage")) window.scrollTo(0, 0);
  }
  root.addEventListener("click", click);
  modal.addEventListener("click", click);
  modal.addEventListener("close", () => {
    if (!modal.open) {
      modal.classList.remove("wb-dialog");
      modal.removeAttribute("aria-labelledby");
    }
  });
  return { scene, leave, showLive };
}
