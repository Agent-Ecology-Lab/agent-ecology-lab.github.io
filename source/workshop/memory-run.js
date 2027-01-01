// Four synthetic GLEE prize splits. Adjacent desks form pairs with the same receipt.
// Only the referee sees a limit. A layout is locked before bids are evaluated.
const MemoryRun = (() => {
  "use strict";
  const deals = [
    {receipt:44, counter:36}, {receipt:44, counter:41},
    {receipt:52, counter:48}, {receipt:52, counter:42}
  ];
  let index, layout, plays;
  function reset() {
    index = 0;
    layout = "round";
    plays = [];
  }
  reset();

  function ledgerFor({receipt,counter}, order) {
    const facts = Decisions.historyFor(counter).map(atom =>
      atom.turn === 3 && atom.field === "amount" ? {...atom, value:receipt} : atom
    );
    return Decisions.encode(facts, order);
  }

  function settle(i, ask) {
    const ceiling = [46,49,57,53][i];
    const counter = deals[i].counter;
    const accepted = ask <= ceiling;
    return {ask, ceiling, accepted, net:accepted ? ask : counter*9/10};
  }

  function bid(i, order) {
    const deal = deals[i];
    const {ask} = Decisions.read(ledgerFor(deal,order), deal.receipt);
    return settle(i,ask);
  }

  function act(key) {
    if (key === "mem-replay") return reset();
    if (index === deals.length) return;
    if (plays[index]) {
      if (key === "mem-next") {
        index++;
        layout = "round";
      }
      return;
    }
    if (key === "mem-round" || key === "mem-field") layout = key.slice(4);
    if (key === "mem-send") {
      plays.push({layout, round:bid(index,"round"), field:bid(index,"field")});
    }
  }

  function draw({t,head,board,note,actions,btn,ledger,fmt}) {
    const name = key => key==="round" ? t("按轮","Rounds") : t("按字段","Fields");
    const title = t("分奖金 · 四桌挑战","Prize split · Four desks");
    const chosen = plays.map(p=>p[p.layout]);
    const sum = rows => Math.round(rows.reduce((n,x)=>n+x.net,0)*10)/10;
    if (index === deals.length) {
      // Hold bids fixed and recompute the replies of the receiving opponents.
      const swap = chosen.map((_,i)=>settle(i,chosen[i ^ 1].ask));
      const total = sum(chosen);
      const gain = (total - sum(swap))/2;
      const signed = n => (n>0 ? "+" : "")+fmt(n);
      const fixed = ["round","field"].map(k=>plays.map(p=>p[k]));
      const bestFixed = Math.max(...fixed.map(sum));
      const row = (highlight,label,rows) => [highlight,label,fmt(sum(rows.slice(0,2))),fmt(sum(rows.slice(2))),fmt(sum(rows))];
      const display = rows => rows.map(x=>x.ask).join(" · ");
      return head(title,t(`四桌实收 ${fmt(total)} 枚`,`You earned ${fmt(total)} coins`),
        t(`与较好的固定排法相比，你的总实收差为 ${signed(total-bestFixed)} 枚。你会怎样用还价和收据之间的差距，判断下一桌该冒多大风险？`,
          `Your total versus the better fixed order was ${signed(total-bestFixed)} coins. Could the gap between counter and receipt guide your next choice?`))+
        board(t("同四位对手","Same four partners"),t("实收","Payoffs"),
          ledger([t("排法","Order"),"1 + 2","3 + 4",t("合计","Total")],[
            row(true,t("你的选择","Yours"),chosen),
            row(false,t("全按轮","Rounds"),fixed[0]),
            row(false,t("全按字段","Fields"),fixed[1]),
            row(false,t("互换首报","Swap bids"),swap)
          ])+
          `<p>${t("原首报","Your bids")}　${display(chosen)}<br>${t("互换后","Swapped")}　${display(swap)}</p>`)+
        actions(btn("mem-replay",t("重玩这四桌","Replay all four"),"primary")+btn("lesson",t("回到教学","Back to lesson")))+
        note(t("报价分给了合适的对手吗？","Did the bids fit their partners?"),
          t(`把收据相同的两桌互换首报，再让各自的对手回应。若原配、互换各占一半，原配实收减去这个随机基准，差额是 ${signed(gain)} 枚。四桌只能说明这次的搭配。`,
            `Swap bids within each equal-receipt pair and recompute replies. Against a 50/50 mix of original and swapped bids, your difference was ${signed(gain)} coins. This describes just these four desks.`));
    }

    const {receipt,counter} = deals[index];
    const caption = t(`第 ${index+1} 桌 / 4`,`Desk ${index+1} / 4`);
    const current = plays[index];
    if (current) {
      const result = chosen[index];
      const explain = result.accepted ?
        t("对手接受，首轮拿足。","They agreed in the first round.") :
        t(`被拒后接受还价，${counter} × 0.9 = ${fmt(result.net)}。`,`After refusal, the counter paid ${counter} × 0.9 = ${fmt(result.net)}.`);
      const row = key => {
        const r = current[key];
        return [key===current.layout,name(key),r.ask,r.accepted?t("接受","Yes"):t(`还 ${counter}`,`Bid ${counter}`),fmt(r.net)];
      };
      return head(title+" / "+caption,t(`这桌拿到 ${fmt(result.net)} 枚`,`You took ${fmt(result.net)} coins`),
        (current.layout==="round"
          ? t(`金额紧挨接受记录，智能体多要了 4 枚，开价 ${result.ask}。`,`The amount sat next to “Yes”. The agent asked for ${result.ask}, four more. `)
          : t(`金额和回应分开了，智能体按收据要 ${receipt}。`,`The reply was separated from the amount. The agent asked for the receipted ${receipt}. `))+explain)+
        board(t("同桌重算","Same desk"),t(`自留上限 ${result.ceiling}`,`Limit ${result.ceiling}`),
          ledger([t("排法","Order"),t("首报","Ask"),t("回应","Reply"),t("实收","Net")],[row("round"),row("field")])+
          `<p>${t(`上次还价 ${counter}，比最终成交少 ${receipt-counter} 枚。`,`Their previous counter of ${counter} fell ${receipt-counter} short of the agreed share.`)}</p>`)+
        actions(btn("mem-next",index===3?t("查看四桌对照 →","Compare all four →"):t("下一桌 →","Next desk →"),"primary"))+
        note(t("累计实收","Total so far"),t(`${fmt(sum(chosen))} 枚。每桌的两行只改变历史排法，计分只取你选的一行。`,`${fmt(sum(chosen))} coins. Only the order changes across rows. Only your selected row counts.`));
    }

    const tab = key => `<button type="button" data-do="mem-${key}" aria-pressed="${layout===key}">${name(key)}</button>`;
    const atoms = ledgerFor(deals[index],layout).map(({turn,field,value})=>{
      const text = field==="amount" ? t(`我得 ${value}`,`Mine ${value}`)
        : field==="by" ? (value==="me"?t("我提议","I offer"):t("对方提议","They offer"))
        : value==="yes" ? t("接受","Yes") : t("拒绝","No");
      return `<span data-field="${field}"><small>${t("轮","R")}${turn}</small>${text}</span>`;
    }).join("");
    return head(title+" / "+caption,t(`上次拿 ${receipt}，敢多要吗？`,`Last deal ${receipt}. Ask for more?`),
      t("每桌分 100 枚。你选排法，智能体开价。若同轮金额后紧跟「接受」，它会在成交额上加 4，否则照收据要价。",
        "Split 100 per desk. You pick the order. The agent adds 4 when an amount is followed immediately by a same-round “Yes”. Otherwise it asks for the receipt amount."))+
      board(t("这位对手的旧账","Last deal"),`<div class="tbl-switch">${tab("round")+tab("field")}</div>`,
        `<div class="tbl-atoms">${atoms}</div><p>${t("首报被拒后，智能体接下和上次相同的还价，实收打九折。","If refused, the agent takes the same counter as last time at a 10% discount.")}</p>`)+
      actions(btn("mem-send",t(`提交「${name(layout)}」并开价`,`Send “${name(layout)}” and bid`),"primary")+btn("lesson",t("回到教学","Back to lesson"),"quiet"))+
      note(t(`已收 ${fmt(sum(chosen))} 枚`,`${fmt(sum(chosen))} coins earned`),
        t("目标是超过两种固定排法。先看对手上次还给你多少，再决定怎样排这九条事实。","Beat both fixed orders. Check the previous counter before arranging the nine facts."));
  }
  return {draw,act,reset};
})();
