// An observation-dependent controller for six GLEE-style bargaining episodes.
// The first rejection is shared. Future ceilings are only used by the referee.
const MetaRun = (() => {
  "use strict";
  const markets = [
    [46,46,46,46,46,46],
    [46,52,58,58,58,58],
    [46,46,46,52,58,58],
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
  function replay(market,key) {
    return market.reduce((s,_,i)=>step(s,i===1?key:"keep",market),initial());
  }
  function reset() {
    state=step(initial(),"keep",markets[world]);
  }
  reset();
  function act(key) {
    if(key==="mp-other") {world=(world+1)%markets.length;reset();return}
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
      const link=t("你会改变修订的时机吗？","Would you change the timing?");
      const comparison=ledger([t("同一市场","Same market"),t("六局实收","Six-deal total")],
        [[true,t("你的决策","Your choices"),fmt(total(s))],...[["keep",t("一直沿用","Keep throughout")],["model",t("第二局改模型","Refit on deal 2")],["policy",t("第二局改计划","Policy on deal 2")]].map(([k,text])=>[false,text,fmt(total(replay(market,k)))])]);
      return head(title,t(`六局拿到 ${fmt(total(s))} 枚`,`Six deals, ${fmt(total(s))} coins`),
        (changed===-1?t("你保留了修订权。", "You kept the edit unused. "):t(`你在第 ${changed+1} 局选择了「${name(s.history[changed].key)}」。`,`You chose “${name(s.history[changed].key)}” in deal ${changed+1}. `))+
        (total(s)===base?t("与一直沿用的实收相同。","You tied the unchanged plan."):t(`比一直沿用${total(s)>base?"多":"少"}得 ${diff} 枚。`,`You earned ${diff} ${total(s)>base?"more":"less"} than an unchanged plan.`)))+
        board(t("同一开局，重放三种做法","Same opening, three replays"),t("金币","Coins"),comparison+
          `<details><summary>${t("逐局记录","Deal log")}</summary>${journal}</details><p>${t("揭晓各局上限","Limits revealed")}　${market.join(" → ")}</p>`)+
        actions(btn("mp-other",t("换个市场 →","New market →"),"primary")+btn("mp-replay",t("重玩本局","Same market"))+btn("lesson",t("回到教学","Lesson"),"quiet"))+
        note(link,t("换个市场，第一次拒绝仍然一样。修订能纠正眼下的误判，也可能让你错过后面的好行情。三种重放都不试探，按各自的报价重新结算。","Try another market with the same first refusal. Editing can fix a mismatch today or miss a better market later. Each comparison recomputes replies without probing."));
    }
    const prev=latest.counter===null?t(`上局要 ${latest.ask} 枚，对方接受。`,`They accepted ${latest.ask} last time. `):t(`上局要 ${latest.ask} 枚被拒，收下还价 ${latest.counter}，打九折实收 ${fmt(latest.net)}。`,`They refused ${latest.ask}. Their counter of ${latest.counter} paid ${fmt(latest.net)} after a 10% delay cost. `);
    const propose=refit(s.history);
    return head(title+t(`  /  第 ${n+1} 局`,`  /  Deal ${n+1}`),t(`继续要 ${s.plan} 枚吗？`,`Keep asking ${s.plan}?`),prev+
      t("每局分 100 枚，市场可能变。目标是六局合计拿得更多。被拒就接下还价，打九折。","Split 100 each deal in a changing market. Maximize your six-deal total. On refusal, take the counter at 90%."))+
      board(t(`累计 ${fmt(total(s))} 枚`,`${fmt(total(s))} earned`),t(`试探 × ${+s.probe}　修订 × ${+s.revision}`,`Probe × ${+s.probe} · Edit × ${+s.revision}`),journal+
        `<p>${s.revision?t("改模型和改计划共用一次机会，即使报价没变也会扣掉。","Refit and policy share one edit, spent even if the bid stays the same."):t("修订已用完，保留的试探仍可用。","Edit spent. Any remaining probe is still yours.")}</p>`)+
      actions(btn("mp-keep",name("keep")+" "+s.plan,"primary")+(s.probe?btn("mp-probe",name("probe")+" 58"):"")+
        (s.revision?btn("mp-model",name("model")+" → "+propose)+btn("mp-policy",name("policy")+" → 58"):""))+
      note(t("谁来定下次的报价？","What sets the next bid?"),
        t("沿用不改计划。试探只在这局要 58。改模型会用最近一次还价加 6 估算上限，若上局成交则沿用上局要价。改计划直接定为 58。两种修订都持续到最后。","Keep runs the plan. Probe asks 58 once. Refit uses the last counter plus 6, or keeps the last ask if accepted. Policy sets 58 directly. Both edits last until the end."));
  }
  return {draw,act,reset};
})();
