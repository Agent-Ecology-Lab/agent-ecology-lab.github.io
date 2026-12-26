// The illustrated table is a view of the player's own 0.10.0 OneShot seat.
// All amounts, offers, constraints and settlements come from that seat's API.
export function liveTable(game, draft) {
  const playing = game.phase === "play";
  const receipt = playing ? null : game.history.at(-1);
  const need = playing ? game.external : receipt.output;
  const bookings = game.deals.filter((d) => !d.nullified && d.offer[1] === game.day);
  const slots = [...new Set([...game.talks, ...game.events, ...bookings].map((r) => r.partner))].sort();
  const active = game.talks.filter((r) => r.mine && !r.offer);
  const openingQty = Math.max(
    0,
    game.need - game.talks.filter((r) => !r.mine && r.offer).reduce((v, r) => v + r.offer[0], 0),
  );
  const boats = Array.from({ length: 3 }, (_, i) => {
    const id = slots[i],
      talk = game.talks.find((r) => r.partner === id);
    const signed = bookings.find((d) => d.partner === id);
    if (signed) return { id, qty: signed.offer[0], price: signed.offer[2], mark: "signed", signed: true };
    if (!talk) return { id, qty: 0, price: 0, mark: "gone", gone: true };
    if (!talk.mine)
      return { id, qty: talk.offer?.[0] || 0, price: talk.offer?.[2] || 0, mark: "waiting", waiting: true };
    const [quantity, , prices] = talk.bounds;
    if (!draft[id]) {
      const even = talk.offer
        ? 0
        : Math.floor(openingQty / active.length) + Number(active.indexOf(talk) < openingQty % active.length);
      draft[id] = {
        kind: talk.offer ? "pending" : even ? "offer" : "end",
        qty: Math.max(quantity[0], Math.min(quantity[1], talk.offer?.[0] || even)),
        price: Math.round((prices[0] + prices[1]) / 2),
      };
    }
    const move = draft[id];
    const mark = move.kind;
    const [qty, , price] = talk.offer && mark !== "offer" ? talk.offer : [move.qty, game.day, move.price];
    return { id, talk, mark, qty, price };
  });
  const proposals = boats.filter((b) => b.talk);
  const pending = proposals.filter((b) => b.mark === "pending").length;
  const chosen = boats.reduce(
    (v, b, i) => (["offer", "accept", "signed", "waiting"].includes(b.mark) && b.qty ? v | (1 << i) : v),
    0,
  );
  const bags = boats.reduce((v, b, i) => v + ((chosen >> i) & 1 ? b.qty : 0), 0);
  const baked = receipt ? receipt.produced : Math.min(bags, need, game.capacity);
  const order = { baked, bags, chosen, missing: Math.max(0, need - baked), over: Math.max(0, bags - baked) };
  const actions = Object.fromEntries(
    proposals.map((b) => [
      b.id,
      b.mark === "offer"
        ? { kind: "offer", offer: [b.qty, game.day, b.price] }
        : { kind: b.mark === "accept" ? "accept" : "end" },
    ]),
  );
  return {
    m: { need, boats },
    d: order,
    receipt,
    actions,
    pending,
    round: Math.floor(Math.max(0, ...game.talks.map((r) => r.step)) / 2) + 1,
    signed: bookings.reduce((v, d) => v + d.offer[0], 0),
    ending: proposals.length > 0 && proposals.every((b) => b.mark === "end"),
  };
}

export const marks = (t, reply) => ({
  signed: t("已签约", "Signed"),
  gone: t("已离港", "Closed"),
  waiting: t("等回信", "Waiting"),
  pending: t("对方报价", "Received"),
  offer: reply ? t("我方还价", "Counter") : t("我方出价", "My offer"),
  accept: t("准备接受", "Accept"),
  end: t("准备结束", "End"),
});
