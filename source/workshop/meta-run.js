// An observation-dependent controller for six GLEE-style bargaining episodes.
// The first rejection is shared. Future ceilings are only used by the referee.
const MetaRun = (() => {
  "use strict";
  const markets = [
    [46,46,46,46,46,46],
    [46,52,58,58,58,58],
    [46,46,46,52,58,58],
    [46,52,52,52,52,52],
    [46,58,58,58,58,58],
  ];
  let world=0, state;
  const initial = () => ({plan:52,revision:true,probe:true,history:[]});
  function refit(history) {
    // Fit the latest counter with a six-coin concession margin. An accepted
    // offer is only a lower bound. Without a counter, retain the last ask.
    const last=history.at(-1);
    return last?.counter != null ? last.counter+6 : last?.ask ?? 52;
  }
  function decide(s,key) {
    if(s.history.length>=6 || !["keep","probe","model","policy"].includes(key)) throw RangeError("action");
    const edit = key==="model" || key==="policy";
    if((edit&&!s.revision) || (key==="probe"&&!s.probe)) throw RangeError("budget");
    const plan = key==="model" ? refit(s.history) : key==="policy" ? 58 : s.plan;
    return {key,plan,ask:key==="probe"?58:plan,revision:edit?false:s.revision,probe:key==="probe"?false:s.probe};
  }
  function step(s,key,market) {
    const {plan,ask,revision,probe}=decide(s,key);
    const limit = market[s.history.length];
    const counter = ask>limit ? limit-6 : null;
    const net=counter===null?ask:counter*9/10;
    return {plan,revision,probe,history:s.history.concat({key,ask,counter,net})};
  }
  const total = s => Math.round(s.history.reduce((sum,x)=>sum+x.net,0)*10)/10;
  const pair = markets.slice(3);
  // Each rule sees only its own observed prefix, never the market or the player's log.
  function nextMove(history,rule) {
    if (rule==="wait") return history.length===2 ? "policy" : "keep";
    if (rule==="conditional") {
      if (history.length===1) return "probe";
      if (history.length===2 && history[1].counter===null) return "policy";
      return "keep";
    }
    return history.length===1 ? rule : "keep";
  }
  function replay(market,rule) {
    return market.reduce(s=>step(s,nextMove(s.history,rule),market),initial());
  }
  function pairReturns(rule) {
    const [low,high]=pair.map(m=>total(replay(m,rule)));
    return [low,high,(low+high)/2];
  }
  function score() {
    return state.history.length===6 ? total(state) : null;
  }
  function reset() {
    state=step(initial(),"keep",markets[world]);
  }
  reset();
  function act(key) {
    if(key==="mp-other") {
      // Keep the original three in order. Each blind draw is independent.
      world=world<2 ? world+1 : (Math.random()<.5 ? 3 : 4);
      return reset();
    }
    if(key==="mp-first") {world=0;return reset()}
    if(key==="mp-replay") {reset();return}
    state=step(state,key.slice(3),markets[world]);
  }
  function draw({t,head,board,note,actions,btn,ledger,fmt}) {
    const market=markets[world], s=state, n=s.history.length;
    const title=t("GLEE 分奖金 · 六局挑战","GLEE bargaining · Six deals");
    const name=key=>({keep:t("沿用","Keep"),probe:t("试探","Probe"),model:t("改模型","Refit"),policy:t("改计划","Policy")})[key];
    const rows=s.history.map(({key,ask,counter,net},i)=>[i===n-1,`${i+1} · ${name(key)}`,ask,counter??t("接受","Yes"),fmt(net)]);
    const journal=ledger([t("局 / 操作","Deal / Act"),t("要价","Ask"),t("还价","Reply"),t("实收","Net")],rows);
    const latest=s.history[n-1];
    if(n===6) {
      const changed=s.history.findIndex(x=>["model","policy"].includes(x.key));
      const base=total(replay(market,"keep"));
      const diff=fmt(Math.abs(total(s)-base));
      const paired=pair.includes(market);
      const rules=[
        ["keep",t("一直沿用","Keep throughout")],
        ["model",t("第 2 局改模型","Refit in 2")],
        ["policy",t("第 2 局改计划","Set 58 in 2")],
        ["wait",t("第 3 局改计划","Set 58 in 3")],
        ["conditional",t("第 2 局试探再决定","Probe in 2, then decide")]
      ];
      const mine=fmt(total(s));
      const comparison=paired
        ? ledger([t("六局实收","Six deals"),...pair.map(m=>m[1]),t("均值","Mean")],[
            [true,t("你这次","Your run"),...pair.map(m=>m===market?mine:"—"),"—"],
            ...rules.map(([rule,text])=>[false,text,...pairReturns(rule).map(fmt)])
          ])
        : ledger([t("同一市场","Same market"),t("六局实收","Six-deal total")],[
            [true,t("你的决策","Your choices"),mine],
            ...rules.map(([rule,text])=>[false,text,fmt(total(replay(market,rule)))])
          ]);
      const again=paired ? t("重新抽取 →","Draw again →") : world===2 ? t("抽取对照市场 →","Draw a market →") : t("换个市场 →","New market →");
      const discussion=paired
        ? note(t("试探换来了什么？","What did probing buy?"),
            t("两个市场都会接受 52。临时报 58 能区分它们并保留修订机会，但被拒会少拿钱。重新抽取时两种市场各占一半，可能抽到同一个。重玩则保留这次的市场。",
              "Both markets accept 52. Probing at 58 tells them apart, at a cost if refused. Draw again for a fresh 50/50 chance, or replay this market."))
        : world===2
          ? note(t("接下来，试试一对市场","Next, try a pair of markets"),
              t("两种市场各有一半机会，开局完全一样。抽取前想一想，什么反馈会让你改计划？结算后可以对照两边的收益。",
                "Two equally likely markets share the same opening. Before drawing, decide what feedback would change your plan. Compare both outcomes after six deals."))
          : note(t("你会改变修订的时机吗？","Would you change the timing?"),
              t("换个市场，第一局的拒绝仍然一样。你会根据后来的哪条反馈用掉修订权？",
                "The next market starts with the same refusal. Which later observation would make you spend your edit?"));
      return head(title,t(`六局拿到 ${mine} 枚`,`Six deals, ${mine} coins`),
        (changed===-1?t("你保留了修订权。", "You left the edit unused. "):t(`你在第 ${changed+1} 局选择了「${name(s.history[changed].key)}」。`,`You chose “${name(s.history[changed].key)}” in deal ${changed+1}. `))+
        (total(s)===base?t("与一直沿用的实收相同。","You tied the unchanged plan."):t(`比一直沿用${total(s)>base?"多":"少"}得 ${diff} 枚。`,`You earned ${diff} ${total(s)>base?"more":"less"} than an unchanged plan.`)))+
        board(paired?t("两个市场各占一半","Two markets, 50/50"):t("五种做法重放","Five replays"),t("金币","Coins"),
          (paired?`<p>${t("52 和 58 是第 2 至 6 局的上限。你只玩了其中一场。均值按同一做法在两场的实收各算一半。",
            "52 and 58 are the limits in deals 2–6. You played one market. Each mean weights the two replays of one rule equally.")}</p>`:"")+
          comparison+
          `<p>${t("每行从头重算。试探那行在第 2 局要 58，若成交，第 3 局起锁定 58。若被拒，继续要 52。",
            "Each rule gets fresh replies. The probe asks 58 in deal 2. If accepted, set 58 from deal 3. If refused, stick to 52.")}</p>`+
          `<details><summary>${t("逐局记录","Deal log")}</summary>${journal}</details><p>${t("本场上限","Your limits")}　${market.join(" → ")}</p>`)+
        actions(btn("mp-other",again,"primary")+btn("mp-replay",t("重玩本场","Same market"))+
          (paired?btn("mp-first",t("回到最初市场","First market")):"")+btn("lesson",t("回到教学","Lesson"),"quiet"))+
        discussion;
    }
    const prev=latest.counter===null?t(`上局要 ${latest.ask} 枚，对方接受。`,`They accepted ${latest.ask} last time. `):t(`上局要 ${latest.ask} 枚被拒，收下还价 ${latest.counter}，打九折实收 ${fmt(latest.net)}。`,`They refused ${latest.ask}. Their counter of ${latest.counter} paid ${fmt(latest.net)} after a 10% delay cost. `);
    const propose=refit(s.history);
    const reminder=s.revision
      ? propose===s.plan
        ? t(`改模型和沿用都要 ${propose} 枚。改模型仍会用掉唯一的修订权。`,
            `Refit and Keep both ask ${propose}. Refitting still spends your only edit.`)
        : t("改模型和改计划共用一次修订权。即使报价不变，修订也会扣掉这次机会。",
            "Refit and Policy share one edit. An unchanged bid still costs the edit.")
      : s.probe ? t("修订已用完，还能临时试探一次。","Edit spent. You can still probe once.")
                : t("试探和修订都已用完。","Both the probe and edit are spent.");
    return head(title+t(`  /  第 ${n+1} 局`,`  /  Deal ${n+1}`),t(`继续要 ${s.plan} 枚吗？`,`Keep asking ${s.plan}?`),
      (n===1&&pair.includes(market)?t("这次抽取的市场从第 2 局起，上限固定为 52 或 58，两种可能各半。","From deal 2 the limit stays at 52 or 58, each equally likely on a fresh draw. "):"")+
      (n===1?t("所有市场的第一局都由智能体先谈，结果相同。现在由你接手。","The agent plays the same first deal in every market. You take over now. "):"")+prev+
      t("每局分 100 枚，争取六局合计拿得更多。被拒就收下还价，打九折。","Split 100 per deal. Maximize your total across six deals. On refusal, take the counter at 90%."))+
      board(t(`累计 ${fmt(total(s))} 枚`,`${fmt(total(s))} earned`),t(`试探 × ${+s.probe}　修订 × ${+s.revision}`,`Probe × ${+s.probe} · Edit × ${+s.revision}`),journal+
        `<p>${reminder}</p>`)+
      actions(btn("mp-keep",name("keep")+" "+s.plan)+(s.probe?btn("mp-probe",t("试探 58 · 仅本局","Probe 58 once")):"")+
        (s.revision?btn("mp-model",name("model")+" → "+propose)+btn("mp-policy",t("改计划 · 锁定 58","Policy · Fix 58")):""))+
      note(t("什么会改变下局的报价？","What changes the next bid?"),
        t("沿用照原计划报价。试探只在本局要 58。改模型用上局还价加 6，上局若成交就用上局要价。改计划直接定为 58。两种修订都会锁定计划到最后，剩余试探仍可临时改价。",
          "Keep follows the plan. Probe asks 58 once. Refit sets the last counter plus 6, or the last accepted ask. Policy sets 58. Both edits lock the plan to the end. An unused probe still lets you vary one bid."));
  }
  return {draw,act,reset,score};
})();
