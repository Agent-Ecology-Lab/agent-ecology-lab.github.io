// A short, deterministic supply-chain game. All money is in whole coins.
// A mask selects complete boatloads. Future purchases become binding today,
// but only enter both cash and inventory on their delivery day.
const offer = (qty, price, later = false) => ({ qty, price, later });
export const chapters = [
  { need: 6, sale: 5, boats: [offer(4, 2), offer(3, 2), offer(2, 3)] },
  { need: 6, sale: 5, boats: [offer(4, 2), offer(3, 2), offer(2, 4)] },
  { need: 8, sale: 6, boats: [offer(5, 4), offer(4, 3), offer(3, 5)], discounts: [2, 1, 1] },
  { need: 4, sale: 5, boats: [offer(4, 2), offer(6, 2), offer(3, 1, true)], store: true },
  { need: 6, sale: 6, boats: [offer(3, 4), offer(2, 4), offer(6, 4)] },
];

export function negotiate(market, index, discount) {
  if (!Number.isInteger(index) || !market.discounts || !market.boats[index] || ![1, 2].includes(discount))
    throw Error("Invalid counteroffer");
  const deal = market.boats[index];
  const ok = market.discounts[index] >= discount;
  return {
    ...market,
    discounts: null,
    response: { index, discount, ok },
    boats: market.boats.map((b, i) =>
      i !== index ? b : ok ? { ...deal, price: deal.price - discount, signed: true } : { ...deal, gone: true },
    ),
  };
}

export function bill(market, mask, previous) {
  let cost = previous?.pay || 0,
    bags = (previous?.store || 0) + (previous?.forward || 0);
  let forward = 0,
    pay = 0,
    chosen = 0;
  market.boats.forEach((b, i) => {
    if (b.gone || (!b.signed && !(mask & (1 << i)))) return;
    chosen |= 1 << i;
    if (b.later) {
      forward += b.qty;
      pay += b.qty * b.price;
    } else {
      bags += b.qty;
      cost += b.qty * b.price;
    }
  });
  const baked = Math.min(market.need, bags),
    missing = market.need - baked,
    over = bags - baked;
  const revenue = baked * market.sale;
  const profit = revenue - cost - baked - missing - over;
  return {
    chosen,
    bags,
    baked,
    missing,
    over,
    store: market.store ? over : 0,
    forward,
    pay,
    revenue,
    cost,
    profit,
    total: profit + (previous?.total || 0),
  };
}

// A transparent rival. It can see the public price list and today's order,
// but makes no counteroffers, ignores futures and never looks at your actions.
export function cheapest(market, previous) {
  const byPrice = [0, 1, 2].sort(
    (i, j) => market.boats[i].price - market.boats[j].price || market.boats[j].qty - market.boats[i].qty,
  );
  let mask = 0;
  for (const i of byPrice) {
    const boat = market.boats[i];
    if (!bill(market, mask, previous).missing) break;
    if (!boat.gone && !boat.later && !boat.signed) mask |= 1 << i;
  }
  return bill(market, mask, previous);
}

// Search only after settlement. Index 3 is a two-day problem and includes
// each day's decision in its comparison. With a signed counteroffer we can
// compare alternatives starting from the original, unsigned day.
export function bestPlan(market, previous, original = market) {
  const branches = [original];
  if (original.discounts)
    for (const i of [0, 1, 2]) for (const cut of [1, 2]) branches.push(negotiate(original, i, cut));
  let best;
  for (const at of branches)
    for (let mask = 0; mask < 8; mask++) {
      const now = bill(at, mask, previous);
      const future = at.store ? bestPlan(chapters[4], now) : null;
      const total = future?.total ?? now.total;
      if (!best || total > best.total || (total === best.total && now.missing < best.now.missing))
        best = { at, now, total, future };
    }
  return best;
}

// Each challenge has an exact-fill option. The lowest priced offer can be
// a false economy. Different batches change which rule works best.
export function challenge(seed, round) {
  let z = (seed + round * 7919) >>> 0;
  const draw = (n) => {
    z = (Math.imul(z, 1664525) + 1013904223) >>> 0;
    return Math.floor((z * n) / 4294967296);
  };
  const need = 5 + draw(4),
    a = 2 + draw(need - 3),
    sale = 6 + draw(2);
  const boats = [
    offer(a, 2 + draw(3)),
    offer(need - a, 2 + draw(3)),
    offer(need - a + 1 + draw(2), 1 + draw(3)),
  ];
  for (let i = 2; i > 0; i--) {
    const j = draw(i + 1);
    [boats[i], boats[j]] = [boats[j], boats[i]];
  }
  return { need, sale, boats };
}

export function raceSeed(value) {
  // Don't invite the player to beat a rival that is unbeatable on all three orders.
  let seed = value >>> 0;
  for (let attempts = 0; attempts < 64; attempts++) {
    if (
      [0, 1, 2].some((n) => {
        const m = challenge(seed, n);
        return bestPlan(m).total > cheapest(m).profit;
      })
    )
      return seed;
    seed = (seed + 1) >>> 0;
  }
  return 2; // A known winnable set in case the sequence changes.
}
