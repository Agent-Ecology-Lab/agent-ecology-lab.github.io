// The interactive cases are authored examples. No rank, game log or model API.
const Decisions = (() => {
  function start() {
    return MoonbayReferee.begin(MoonbayReferee.lessonFor("bargaining", 0, 0));
  }
  function act(run, kind, amount) {
    return MoonbayReferee.advance(run, {kind, amount});
  }
  // Counterfactuals run independently from the same public opening.
  function replay(amount) {
    const s = act(act(start(), "reject"), "offer", amount);
    return s.phase === "respond" ? act(s, "accept") : s;
  }
  function revision(p, simulated) {
    if (!Number.isInteger(p) || p < 0 || p > 100) throw RangeError("probability");
    const fee = simulated ? 1 : 0;
    function route(first, low, high) {
      const calm = first + low, busy = first + high;
      return {first, low, high, calm, busy, net: (calm * (100-p) + busy * p)/100 - fee};
    }
    return {fee, now: route(45,45,45), wait: route(40,45,65), drop: route(40,40,40)};
  }

  // Public ledgers have identical settlements. Only the second offer differs.
  // Each atom is self-identifying so no information is lost in transposition.
  const fields = ["by", "amount", "reply"];
  function historyFor(counter) {
    return [
      {by:"me", amount:60, reply:"no"},
      {by:"them", amount:counter, reply:"no"},
      {by:"me", amount:46, reply:"yes"}
    ].flatMap((record, i) => fields.map(field => ({turn:i+1, field, value:record[field]})));
  }
  function encode(facts, layout) {
    if (layout === "round") return facts.slice();
    if (layout !== "field") throw RangeError("layout");
    return fields.flatMap(field => facts.filter(x => x.field === field));
  }
  // A deliberately limited reader. It is never told a desk id or hidden limit.
  function read(tokens, receipt) {
    const match = tokens.find((item, i) => {
      const next = tokens[i+1];
      return item.field === "amount" && next?.field === "reply" &&
        next.turn === item.turn && next.value === "yes";
    });
    if (match) return {ask:match.value+4,found:true};
    // Same scan, same ledger. Consecutive amounts expose the negotiation gap.
    const counter = tokens.find((item,i) => {
      const next=tokens[i+1];
      return item.field==="amount" && item.turn===2 &&
        next?.field==="amount" && next.turn===3;
    });
    return {ask:counter ? Math.max(receipt,counter.value+6) : receipt,found:false};
  }
  const desks = [42,34];
  function trial(index, layout) {
    const counter = desks[index];
    const choice = read(encode(historyFor(counter),layout),46);
    // The hidden response is evaluated after the reader has picked a price.
    const ceiling = [52,48][index];
    const accepted = choice.ask <= ceiling;
    return {...choice, ceiling, counter, accepted, net: accepted ? choice.ask : counter*9/10};
  }
  function scores(picks) {
    const sum = layouts => Math.round(layouts.reduce((n,l,i) => n+trial(i,l).net,0)*10)/10;
    return {player:sum(picks), round:sum(picks.map(()=>"round")), field:sum(picks.map(()=>"field"))};
  }
  return {start, act, replay, revision, historyFor, encode, desks, trial, scores, read};
})();
