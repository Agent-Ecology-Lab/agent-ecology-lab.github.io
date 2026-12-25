// Short teaching examples. All state is supplied by the caller.
window.lesson = function (id, variant, en) {
  const t = (zh, english) => en ? english : zh;
  const alt = Number(variant) % 2 === 1;
  const cash = n => "$" + n.toLocaleString("en-US");
  const option = (label, result, explanation, lesson) => ({ label, result, explanation, lesson });
  const gain = n => n === 0 ? t("收益 $0", "Payoff $0")
    : n > 0 ? t("赚了 ", "Profit ") + cash(n) : t("亏了 ", "Loss ") + cash(-n);

  if (id === "car") {
    const value = 15000, cost = 12000;
    const limit = alt ? 14500 : 12500;
    return {
      role: alt ? t("二手车卖家", "Car seller") : t("二手车买家", "Car buyer"),
      title: alt ? t("这辆车，你开价多少？", "What’s your asking price?")
        : t("最后一次出价，你愿意付多少？", "What’s your final bid?"),
      detail: alt
        ? t("买家只会接受不超过自己估值的价格。你看不到它的估值。", "The buyer accepts at or below its private valuation. You can’t see that number.")
        : t("卖家只会接受不低于成本的报价。你看不到它的成本。", "The seller accepts any offer that covers its costs. You can’t see those costs."),
      stats: [
        alt ? [t("你的成本", "Your cost"), cash(cost)] : [t("你的估值", "Your value"), cash(value)],
        [t("剩余报价", "Offers left"), "1"],
        [t("未成交收益", "No deal"), "$0"]
      ],
      options: (alt ? [12500, 14000, 16000] : [11500, 13000, 14500]).map(price => {
        const ok = alt ? price <= limit : price >= limit;
        const net = alt ? price - cost : value - price;
        const other = alt ? limit - price : price - limit;
        const reveal = alt ? t("买家的估值是 $14,500。", "The buyer valued the car at $14,500. ")
          : t("卖家的成本是 $12,500。", "The seller’s cost was $12,500. ");
        return option(
          (alt ? t("开价 ", "Ask ") : t("出价 ", "Bid ")) + cash(price),
          ok ? t("成交，", "Deal · ") + gain(net) : t("未成交，收益 $0", "No deal · $0"),
          reveal + (ok ? t(`双方可分的差额是 $2,500，对方拿到 ${cash(other)}。`, `Of the $2,500 available to split, the other side kept ${cash(other)}.`)
            : t("你的报价越过了对方的底线。", "Your offer crossed their limit.")),
          !ok ? t("先估计对方能接受的范围，再决定争取多少。", "Estimate their acceptable range before choosing your share.")
            : other > net ? t("你促成了交易，却把大部分差额留给了对方。", "You secured a deal but gave the other side most of the surplus.")
              : t("报价越靠近对方底线，你赚得越多，也越容易谈崩。", "Getting close to their limit raises your payoff and the risk of rejection.")
        );
      })
    };
  }

  if (id === "split") {
    const now = alt ? 4500 : 4200, discount = alt ? 20 : 10;
    const shares = alt ? [5200, 5600] : [4800, 5800];
    return {
      role: t("奖金分配者", "Prize negotiator"),
      title: t(`现在拿 ${cash(now)}，还是再谈一轮？`, `Take ${cash(now)} or negotiate again?`),
      detail: t("对方提出这个分法。还价就进入最后一轮，你的份额会打折。对方若拒绝，双方都拿不到钱。", "That’s your share of the current offer. A counteroffer moves you to the final round and discounts your share. Rejection leaves both sides with nothing."),
      stats: [[t("奖金池", "Prize pool"), "$10,000"], [t("每轮折损", "Your discount"), discount + "%"], [t("对方底线", "Their minimum"), t("未知", "Hidden")]],
      options: [
        option(t("现在接受", "Accept now"), t("实收 ", "You keep ") + cash(now),
          t(`你不用打折，对方拿走 ${cash(10000 - now)}。`, `No discount applies. The other side gets ${cash(10000 - now)}.`),
          alt ? t("下轮要分到超过 $5,625，实收才会更高。", "Next round you’d need over $5,625 to do better.")
            : t("下轮分到 $4,800，扣完折损还能多拿 $120，前提是对方同意。", "A $4,800 share next round would earn $120 more if accepted.")),
        ...shares.map(share => {
          const theirs = 10000 - share, net = share * (100 - discount) / 100;
          return option(
            t(`我拿 ${cash(share)}`, `Ask for ${cash(share)}`),
            theirs < 4500 ? t("对方拒绝，实收 $0", "Rejected · $0") : t("实收 ", "You keep ") + cash(net),
            theirs < 4500
              ? t(`你只给对方 ${cash(theirs)}，低于它要求的 $4,500。`, `You left them ${cash(theirs)}, below their $4,500 minimum.`)
              : t(`对方同意了。你拿到 ${cash(share)} × ${100-discount}% = ${cash(net)}。`, `They agreed. You keep ${cash(share)} × ${100-discount}% = ${cash(net)}.`),
            theirs < 4500 ? t("只看自己想拿多少，会漏掉对方拒绝的风险。", "Your target share matters only if the other side accepts.")
              : net > now ? t("这次多争取的份额抵过了等待成本。", "The extra share covered the cost of waiting.")
                : t("名义上多拿了钱，算上等待成本却少了 $340。", "The bigger share left you $340 worse off after the delay.")
          );
        })
      ]
    };
  }

  if (id === "trust") {
    const rates = alt ? "1 / 5" : "4 / 5";
    const quality = alt ? t("两台都是低质。", "Both laptops were low quality. ")
      : t("A 是高质，B 是低质。", "A was high quality, B was low. ");
    return {
      role: t("电脑买家", "Laptop buyer"),
      title: t("卖家力荐 A，你信吗？", "The seller recommends A. Do you trust it?"),
      detail: t("连续两轮，卖家力荐 A，对 B 只说「一般」。只有它知道质量。之前它力荐的五台里，高质台数如下。", "In two rounds, the seller praises A and calls B average. Only the seller knows their quality. Check its last five recommendations."),
      stats: [[t("每台售价", "Price each"), "$1,000"], [t("高质 / 低质价值", "High / low value"), "$1,600 / $200"], [t("推荐中高质占比", "Good picks"), rates]],
      options: [
        option(t("只买 A", "Buy A only"), gain(alt ? -800 : 600),
          quality + (alt ? t("A 只值 $200，你花了 $1,000。", "You paid $1,000 for a laptop worth $200.") : t("A 的价值超过了售价。", "A was worth more than you paid.")),
          t("推荐有没有用，取决于卖家在好货和差货上说的话是否不同。", "A recommendation helps only if the seller talks differently about good and bad products.")),
        option(t("两台都买", "Buy both"), gain(alt ? -1600 : -200),
          quality + (alt ? t("两台合计只值 $400。", "Together they were worth just $400.") : t("买对一台赚 $600，买错一台亏 $800。", "One good purchase earned $600. One bad purchase lost $800.")),
          t("判断是否值得买，要一起看买对的收益和买错的代价。", "Weigh the reward for a correct choice against the cost of a mistake.")),
        option(t("两台都跳过", "Skip both"), gain(0),
          t("教学揭晓：", "Teaching reveal · ") + quality + (alt ? t("你避开了两笔亏损。", "You avoided two losses.") : t("你错过了 A 的 $600 收益。", "You missed a $600 gain on A.")),
          t("高质概率要超过约 57% 才值得买。五次记录只能给你线索。", "You need a better than 57% chance of high quality to break even. Five past picks are only a clue."))
      ]
    };
  }

  if (id === "factory") {
    const need = alt ? 9 : 6, offers = alt ? [3, 5, 4] : [2, 4, 5];
    const choices = alt ? [[0,1],[0,1,2],[1,2]] : [[0,1],[0,2],[0,1,2]];
    return {
      role: t("下游采购 · OneShot", "Procurement · OneShot"),
      title: t(`还差 ${need} 件，接哪几单？`, `You need ${need} more units. Which offers do you take?`),
      detail: t("每交一件收入 $8，每采购一件花 $3。今天每少交一件罚 $2，多买一件要付 $1 处置费。", "Earn $8 per unit delivered and pay $3 per unit bought. Each shortfall costs $2 and each surplus unit costs $1 to discard today."),
      stats: offers.map((n,i) => [t("供应商 ", "Supplier ") + "ABC"[i], t(n+" 件", n+" units")]),
      options: choices.map(indices => {
        const bought = indices.reduce((n,i) => n + offers[i], 0);
        const revenue = Math.min(bought,need)*8, cost = bought*3, extra = bought-need;
        const fee = extra > 0 ? extra : -2*extra;
        return option(
          indices.map(i => "ABC"[i]).join(" + "),
          t("利润 ", "Profit ") + cash(revenue-cost-fee),
          t(`买入 ${bought} 件。收入 ${cash(revenue)}，采购 ${cash(cost)}`, `${bought} units bought. Revenue ${cash(revenue)}, purchases ${cash(cost)}`)
            + (extra > 0 ? t(`，剩余 ${extra} 件，处置费 ${cash(fee)}。`, `, disposal ${cash(fee)} for ${extra} extra.`)
              : extra < 0 ? t(`，少交 ${-extra} 件，罚款 ${cash(fee)}。`, `, penalty ${cash(fee)} for a shortfall of ${-extra}.`)
                : t("，刚好交齐。", ", exactly on target.")),
          t("智能体在 counter_all 里一起看三份报价，按总缺口选组合。", "In counter_all, the agent compares all three offers against a single shared need.")
        );
      })
    };
  }

  if (id === "deal") {
    const priceWeight = alt ? 30 : 70;
    const timeWeight = 100 - priceWeight;
    const packages = [[80,1,100,0],[80,7,priceWeight,alt ? 30 : 60],[100,1,timeWeight,alt ? 70 : 40]];
    return {
      role: t("采购谈判代表", "Purchasing negotiator"),
      title: t("要低价，还是要明天到货？", "Lower price or next-day delivery?"),
      detail: t("你只能提一份方案，两项得分相加。卖家用自己的偏好打分，满 50 分才接受。谈崩得 0 分。", "Make one offer. Add your two scores. The seller has its own preferences and accepts at 50 points or more. No deal earns zero."),
      stats: [[t("价格 $80", "$80 price"), t(priceWeight+" 分", priceWeight+" pts")], [t("明天送达", "Next day"), t(timeWeight+" 分", timeWeight+" pts")], [t("其他条件", "Other terms"), t("0 分", "0 pts")]],
      options: packages.map(([price,day,mine,theirs]) => option(
        cash(price) + (day === 1 ? t(" · 明天", " · Tomorrow") : t(" · 7 天后", " · In 7 days")),
        theirs < 50 ? t("未成交，得 0 分", "Rejected · 0 pts") : t(`成交，得 ${mine} 分`, `Accepted · ${mine} pts`),
        t(`你给这份方案打 ${mine} 分，卖家只看自己的 ${theirs} 分。`, `The package is worth ${mine} points to you. The seller sees ${theirs} points.`),
        alt ? t("你更在意交期，卖家更在意价格。提高报价可以换到更快的交付。", "Speed matters more to you and price matters more to the seller. Paying more buys quicker delivery.")
          : t("你更看重低价，卖家更看重宽松的交期。让出时间就能保住价格。", "You value a low price and the seller values time. A longer deadline can secure a lower price.")
      ))
    };
  }

  if (id === "bell") {
    const p = alt ? 50 : 80;
    return {
      role: t("模拟交易员", "Simulated trader"),
      title: t("还差 1,000 股，现在买齐吗？", "1,000 shares left. Buy now?"),
      detail: t("这是倒数第二轮。挂单价为每股 $99.98，若没成交，下一轮必须按 $100.04 买齐。以现在直接买为基准。", "One round remains after this. Post at $99.98 per share or buy directly. Unfilled orders must be bought at $100.04 next round. Compare with buying now."),
      stats: [[t("当前每股", "Price now"), "$100.00"], [t("挂单成交率", "Fill chance"), p+"%"], [t("剩余数量", "Shares left"), "1,000"]],
      options: [
        option(t("立即买齐", "Buy now"), t("支出 $100,000", "Cost $100,000"),
          t("你锁定了当前价格，不用承担下轮涨价的风险。", "You locked in the current price and avoided the next round’s increase."),
          alt ? t("挂单平均反而多花 $10。这次立刻成交更划算。", "Posting would cost $10 more on average. Buying now is cheaper in expectation.")
            : t("你避开了风险，也放弃了挂单平均能省的 $8。", "You avoided risk and passed up an average saving of $8.")),
        option(t("挂单试试", "Post an order"), alt ? t("平均多花 $10", "Average extra cost $10") : t("平均省 $8", "Average saving $8"),
          t(`有 ${p}% 的机会省 $20，也有 ${100-p}% 的机会多付 $40。`, `A ${p}% chance to save $20 and a ${100-p}% chance to pay $40 extra.`),
          t("智能体会把挂单失败后的补买成本也算进去。这里比较的是多局平均结果。", "The agent factors in the cost of a missed order. This compares averages over many plays.")),
        option(t("等到下轮", "Wait"), t("多花 $40", "Extra cost $40"),
          t("按每股 $100.04 买入 1,000 股，一共花了 $100,040。", "Buying 1,000 shares at $100.04 costs $100,040."),
          t("这局的末轮价格已知。直接等到最后，既没有折扣，也失去了挂单机会。", "The final price is known in this exercise. Waiting gives up the chance of a discount."))
      ]
    };
  }
  throw new RangeError("Unknown game");
};
