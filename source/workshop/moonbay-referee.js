var MoonbayReferee = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // integration/moonbay-20270101/referee.ts
  var referee_exports = {};
  __export(referee_exports, {
    advance: () => advance,
    begin: () => begin,
    lessonFor: () => lessonFor
  });

  // ../agent-gaming/glee-team-playground/frontend/src/bay/game.ts
  var cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  function lessonFor(family, level, day) {
    const extra = day % 4;
    const base = { family, level, day, turns: 5, seller: false, value: 100, start: 0, floor: 0, rate: 1 };
    if (family === "negotiation") {
      if (level === 0) return { ...base, start: 92 + extra, floor: 76 + extra, targets: [10, 22] };
      if (level === 1) return { ...base, seller: true, start: 56 - extra, value: 60, floor: 79 + extra, targets: [8, 18] };
      const start = [108, 89, 113, 94][extra];
      return { ...base, turns: 1, start, targets: [0, Math.max(0, 100 - start)] };
    }
    if (family === "bargaining") {
      if (level === 0) return { ...base, turns: 3, start: 45 - extra, floor: 60 - extra, rate: 0.8, targets: [38, 45] };
      if (level === 1) return { ...base, turns: 4, floor: 54 + extra, rate: 0.9, targets: [38, 52] };
      return { ...base, turns: 3, start: 30 + extra, floor: 65 - extra, rate: 0.65, targets: [26, 39] };
    }
    if (level === 1) return { ...base, turns: 4, seller: true, value: 25, start: 10, targets: [20, 30] };
    return { ...base, turns: level === 0 ? extra === 3 ? 4 : 3 : 5, value: 25, start: 10, targets: level === 0 ? [10, 30] : [15, 35] };
  }
  function begin(lesson) {
    const phase = lesson.family === "persuasion" ? lesson.seller ? "signal" : "inspect" : lesson.family === "bargaining" && lesson.level === 1 ? "propose" : "respond";
    return { lesson, phase, round: 1, offer: lesson.start, total: 0, log: [], trust: 2 };
  }
  var decks = [
    ["101", "110", "011", "1001"],
    ["0111", "1011", "1101", "1110"],
    ["10110", "01011", "11001", "10101"]
  ];
  function stock(s) {
    const { day, level } = s.lesson;
    return decks[level][day % 4][s.round - 1] === "1";
  }
  function signal(s) {
    if (s.phase !== "inspect") return void 0;
    const { level, day } = s.lesson;
    const signals = level === 0 ? decks[0] : ["11010", "11001", "11100", "01101"];
    return signals[day % 4][s.round - 1] === "1";
  }
  function payout(s, price) {
    const l = s.lesson;
    if (l.family === "bargaining") return cents(price * l.rate ** (s.round - 1));
    return cents(l.seller ? price - l.value : l.value - price);
  }
  function legal(s) {
    if (s.phase === "inspect") return ["buy", "pass"];
    if (s.phase === "signal") return ["pitch", "warn"];
    if (s.phase === "propose") return ["offer", "leave"];
    if (s.phase === "done") return [];
    if (s.round === s.lesson.turns) return ["accept", "leave"];
    return ["accept", s.lesson.family === "negotiation" ? "offer" : "reject", "leave"];
  }
  function advance(s, move) {
    if (!legal(s).includes(move.kind)) throw new Error("Unavailable move");
    const l = s.lesson, r = s.round, n = move.amount ?? NaN;
    if (move.kind === "offer" && (!Number.isInteger(n) || n < 0 || n > (l.family === "bargaining" ? 100 : 150)))
      throw new Error("Invalid amount");
    const event = { round: r, move: { ...move }, offer: s.offer, value: l.value, delta: 0 };
    const next = { ...s, phase: "done", log: [...s.log, event] };
    switch (move.kind) {
      case "accept":
        event.agreed = true;
        event.delta = payout(s, s.offer);
        break;
      case "leave":
        event.agreed = false;
        break;
      case "reject":
        event.agreed = false;
        next.round++;
        next.phase = "propose";
        next.offer = 0;
        break;
      case "offer": {
        const split = l.family === "bargaining";
        if (!split) {
          event.round = r + 1;
          next.round = event.round;
        }
        const limit = split ? l.floor + (r > 2 ? 4 : 0) : l.floor + (l.seller ? 1 : -1) * (r - 1) * 2;
        event.agreed = split || l.seller ? n <= limit : n >= limit;
        if (event.agreed) event.delta = payout(s, n);
        else if (r < l.turns) {
          next.round++;
          next.phase = "respond";
          next.offer = split ? l.level === 1 ? 46 + (r - 1) * 2 : 52 : l.seller ? limit - (r === 1 ? 10 : 5) : limit + (r === 1 ? 8 : 5);
        }
        break;
      }
      case "buy":
      case "pass":
      case "pitch":
      case "warn": {
        const high = stock(s);
        event.recommendation = l.seller ? move.kind === "pitch" : signal(s);
        event.bought = l.seller ? event.recommendation && s.trust > 0 : move.kind === "buy";
        if (l.seller || event.bought) event.quality = high;
        if (event.bought) {
          event.delta = l.seller ? l.start : (high ? l.value : 0) - l.start;
          if (l.seller) next.trust = high ? Math.min(2, s.trust + 1) : 0;
        } else if (l.seller && !event.recommendation) {
          next.trust = Math.min(2, s.trust + 1);
        }
        if (r < l.turns) {
          next.phase = s.phase;
          next.round++;
        }
        break;
      }
    }
    next.total = cents(s.total + event.delta);
    return next;
  }
  return __toCommonJS(referee_exports);
})();
