// Moonbay's teaching table. All decisions are made in the browser.
(() => {
  "use strict";
  const host = document.getElementById("table");
  const D = Decisions;
  const topics = ["planning", "meta", "memory"];
  const choice = () => new URLSearchParams(location.search).get("lesson");
  let topic = topics.includes(choice()) ? choice() : topics[0];
  const inChallenge=()=>topic!=="planning" && new URLSearchParams(location.search).get("play")==="challenge";
  const zh = () => document.documentElement.lang !== "en";
  const t = (cn, en) => zh() ? cn : en;
  let run = D.start(), amount = 55;
  let p = 60, lockedP = 60, computed = false, selected = null;
  let picks = [], desk = 0, layout = "round", summary = false;
  const fmt = n => Number(n.toFixed(2)).toString();
  const label = id => ({
    planning: t("学会谈判","Negotiate"), meta: t("元规划","Meta-planning"),
    memory: t("自适应记忆","Memory")
  })[id];
  const name = id => ({planning:"Agent Planning",meta:"Agent Meta-Planning",memory:"Agent Adaptive Memory Selection"})[id];
  const done = id => ({planning:run.phase==="done",meta:!!selected,memory:picks.length===2})[id];
  const url = id => "?lesson="+id+"&amp;lang="+(zh()?"zh":"en");
  const btn = (id,text,style="") => `<button type="button" data-do="${id}" class="${style}">${text}</button>`;
  const head = (kicker,title,body) => `<div class="tbl-story"><div class="tbl-kicker">${kicker}</div><h1 tabindex="-1" id="decision-title">${title}</h1><p>${body}</p></div>`;
  const actions = html => `<div class="tbl-options">${html}</div>`;
  const board = (title,aside,html) => `<div class="tbl-board"><div class="tbl-caption"><b>${title}</b><span>${aside}</span></div>${html}</div>`;
  const note = (title,body) => `<aside class="tbl-note"><b>${title}</b><span>${body}</span></aside>`;
  const link = id => `<a class="tbl-next" href="${url(id)}" data-topic="${id}">${label(id)} →</a>`;
  const ledger = (titles,rows) => `<table><thead><tr>${titles.map(x=>`<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map(([em,...cells])=>`<tr class="${em?"chosen":""}">${cells.map((v,i)=>i?`<td>${v}</td>`:`<th scope="row">${v}</th>`).join("")}</tr>`).join("")}</tbody></table>`;

  function split() {
    const {round,phase,offer,total} = run;
    const proposing = phase==="propose", ended = phase==="done";
    const take = proposing ? amount : offer;
    if (ended) {
      const refused = run.log.at(-1).move.kind==="leave";
      const x = run.log.find(event=>event.move.kind==="offer")?.move.amount;
      const reason = refused ? t("你拒绝了最后的分法，双方都拿不到金币。","You declined the last split. Both sides leave empty-handed.")
        : round===1 ? t("你当场成交，拿足 45 枚。再谈一轮，即使对方同意，也得要到至少 57 枚才能超过它。","You settled immediately for 45. A counter must be accepted and worth at least 57 before discount to beat that.")
        : round===2 ? t(`你要了 ${x} 枚，对方同意。第 2 轮打八折，${x} × 0.8 = ${total}。${total>45?"这次等待赚回了时间成本。":"实收没有超过开局的 45 枚。"}`,`Your counter of ${x} was accepted. Round 2 pays ${x} × 0.8 = ${total}. ${total>45?"Waiting paid off.":"This did not beat the first deal."}`)
        : t(`你要了 ${x} 枚，对方拒绝，最后给你 52 枚。等了两轮，52 × 0.8² = ${total}。`,`They rejected ${x} and offered you 52. After two delays, 52 × 0.8² = ${total}.`);
      return head(t("本局结算 · 金币","Settled · coins"),t(`实收 ${total} 枚`,`You took home ${total}`),reason) +
        board(t("同一开局，换个打算","Replay the same opening"),t("模拟结算","Simulated"),ledger(
          [t("你的计划","Your plan"),t("成交轮","Round"),t("实收","Net")],
          [[round===1,t("直接接受","Take 45"),1,45],...(refused?[[true,t("要 "+x+"，最后离席","Ask "+x+", walk away"),"—",0]]:[]),
           ...[...new Set([55,60,65,...(x&&!refused?[x]:[])])].sort((a,b)=>a-b).map(n=>{
            const s=D.replay(n);
            return [x===n&&!refused,t(`改要 ${n}${s.round===3?"，再收 52":""}`,`Ask ${n}${s.round===3?", take 52":""}`),s.round,s.total];
          })]) + `<p>${t("对方最多接受你拿 60。重放时，对方会按同一规则重新回应。","Limit revealed. They accept up to 60 for you. Each replay recomputes their response.")}</p>`) +
        actions(btn("restart",t("重谈一局","Replay"))+link("meta")) +
        note("Agent Planning",t("计划要写到下一步。比如「先要 60，如果被拒就接受末轮报价」。重放知道了底线，第一次出价时你还不知道。","A plan includes a fallback. Ask for 60, then take the last offer if refused. The replay reveals a limit you did not know when you acted."));
    }
    const tip = round===1 ? t("你和对手分 100 枚金币，对方愿意给你 45。每多谈一轮，你能拿到的价值就再打八折。","Split 100 coins with a trader. The other side offers you 45. Each round of delay cuts what you keep by 20%.")
      : proposing ? t("拖动滑杆，决定给自己留多少。对方有一条隐藏的底线，拒绝后只剩最后一次还价。","Set your share. Your partner across the table has a hidden limit. If they refuse, they get one final offer.")
      : t(`对方拒绝了 ${amount}，改给你 52 枚。已经过两轮，接受只能拿到 52 × 0.8²。拒绝则双方得零。`,`They declined ${amount} and offered you 52. Two rounds have passed. Accept for 52 × 0.8² or walk away with zero.`);
    return head(t("GLEE 分奖金  /  月湾集市","GLEE bargaining  /  Moonbay"),
      round===1?t("45 枚，现在收吗？","Take 45 coins now?"):proposing?t("你想给自己留多少？","What will you ask for?"):t("最后一次报价","One final offer"),tip) +
      board(t(`第 ${round} 轮 / 共 3 轮`,`Round ${round} of 3`),t("共 100 枚","100 coins"),`
        <div class="tbl-stacks">
          <div><img alt="" src="pieces/jade-${stack(take)}.webp"><span>${t("你","You")} <strong id="own">${take}</strong></span></div>
          <div><img alt="" src="pieces/brass-${stack(100-take)}.webp"><span>${t("对方","Them")} <strong id="other">${100-take}</strong></span></div>
        </div>
        ${proposing?`<input id="counter" type="range" step="1" min="1" max="99" value="${amount}" aria-label="${t("自留金币","Your share")}">`:""}
        <p id="net-hint">${preview(take)}</p>`) +
      actions(round===1?btn("take",t("接受 45 枚","Take 45"),"primary")+btn("reject",t("拒绝，自己报价","Reject and counter")):
        proposing?btn("offer",t("发出报价","Send offer"),"primary")+btn("restart",t("回到开局","Start over")):
        btn("take",t("接受 52 枚","Take 52"),"primary")+btn("leave",t("结束谈判","Walk away"))) +
      note("Agent Planning",t("规划就是先想好怎么谈。你要留下多少？如果对方拒绝，下一步怎么办？","Plan both your bid and your fallback. What share would you ask for, and what would you do if they refused?"));
  }
  function stack(n) {return Math.min(9,Math.max(1,Math.round(n/10)))}
  function preview(n) {
    const value=fmt(n*.8**(run.round-1));
    return t(`若成交，实收 ${n} × ${fmt(.8**(run.round-1))} = ${value} 枚`,`If accepted, you get ${n} × ${fmt(.8**(run.round-1))} = ${value} coins`);
  }

  const routeName = key => ({now:t("现在改","Revise now"),wait:t("留到下局","Wait"),drop:t("放弃名额","Forfeit")})[key];
  function analysis(p,r) {
    const gap = r.wait.net-r.now.net;
    const verdict = p===25?t("两种时机的期望相同。","Both timings tie."):
      t(`${routeName(gap>0?"wait":"now")}平均多得 ${fmt(Math.abs(gap))} 枚。`,`${routeName(gap>0?"wait":"now")} yields ${fmt(Math.abs(gap))} more in expectation.`);
    return `<p>${verdict} ${t("当旺市概率超过 25%，等待才更划算。","Waiting wins above a 25% chance of a boom.")}</p>`;
  }
  function tree(r) {
    return ledger([t("时机","Timing"),t("平市","Calm"),t("旺市","Boom"),t("净期望","Net EV")],
      ["now","wait",...(selected?["drop"]:[])].map(key=>[key===selected,routeName(key),
        `${r[key].first} + ${r[key].low}`,`${r[key].first} + ${r[key].high}`,fmt(r[key].net)]))+
      `<p>${t(`平市 ${100-p}% · 旺市 ${p}% · 各行最后扣推演费 ${r.fee}。`,`Calm ${100-p}% · Boom ${p}% · Final column deducts ${r.fee} for analysis.`)}</p>`;
  }
  function meta() {
    const r = D.revision(p, computed);
    const slider = `<div class="tbl-prob"><label for="chance">${t("下局旺市概率","Chance of a boom")}</label><output for="chance" id="prob">${p}%</output></div><input id="chance" type="range" min="0" max="100" step="5" value="${p}" style="--pct:${p}%">`;
    if (selected) return head(t("两局期望实收 · 按概率加权","Two deals · probability weighted"),
      `<span id="expected">${routeName(selected)} · ${fmt(r[selected].net)}</span>`,
      t("试着拖动概率。若放弃修订，两局都要 40。现在改能多得 10，等一局则有机会抓住旺市。","Move the probability slider. Forfeiting means asking 40 twice. Revising now adds 10. Waiting can capture a boom.")+
      `<span class="tbl-math">${t("等待比现在改多得","Waiting minus revising now")} = 20 × p − 5</span>`)+
      board(t("重算同一策略","Reprice your policy"),t("p 可调整","Adjust p"),slider+`<div id="branches">${tree(r)+analysis(p,r)}</div>`)+
      actions(btn("challenge",t("进入六局挑战 →","Play six deals →"),"primary")+btn("restart",t("重试","Retry"))+link("memory"))+
      note("Agent Meta-Planning",t("你决定的是何时动用修订权。这里下局会公布上限，且修改一定生效。如果等不到可靠信息，25% 还成立吗？","You chose when to spend a revision. Here the next limit is revealed and the edit always works. Would 25% survive without that information?"));
    return head(t("GLEE 分奖金  /  两局合约","GLEE bargaining  /  Two deals"),
      t("最后一次改计划，何时用？","When should you use your last edit?"),
      t("每局只报一次，智能体原本每次都要 40 枚。现在改成 45，两局都得照办。若保留机会，首局拿 40，下局看清行情再改到当时的上限。","One bid each deal. Your agent asks for 40. Revise to 45 now and it stays locked. Wait and you take 40 first, then revise to the revealed limit before deal two."))+
      board(t("修订权 × 1","1 revision"),t("第 1 局 · 未出价","Deal 1 · No bid yet"),
        `<div class="tbl-path"><div>${t("本局上限","Limit now")}<strong>45</strong></div><i>→</i><div>${t("下局平市","Next · Calm")}<strong>45</strong></div><div>${t("下局旺市","Next · Boom")}<strong>65</strong></div></div>${slider}
        <div id="branches">${computed?tree(r):`<p>${t("每局分 100 枚。自留不超过上限就成交，超出得零。","Each deal splits 100. Ask above the limit and you get zero.")}</p>`}</div>`)+
      actions(btn("now",routeName("now"),"primary")+btn("wait",routeName("wait"))+
        (computed?`<small>${t("已扣 1 枚 · 仍在首局","Paid 1 · Still on deal 1")}</small>`:btn("compute",t("花 1 枚推演","Compare for 1 coin"),"quiet")))+
      note("Agent Meta-Planning",t("选时机前，还能花 1 枚让智能体算两条路的平均收益。推演不推进对局，也不花掉修订权。","Before acting, pay 1 coin to compare expected payoffs. Thinking advances no deal and uses no revision."));
  }

  const layoutName = key => key==="round" ? t("按轮","By round") : t("按字段","By field");
  function atoms() {
    const facts = D.encode(D.historyFor(D.desks[desk]),layout);
    return `<div class="tbl-atoms">${facts.map(({turn,field,value})=>{
      const txt = field==="by" ? (value==="me"?t("我提议","I offer"):t("对方提议","They offer")) :
        field==="amount"?t(`我得 ${value}`,`Mine ${value}`):value==="yes"?t("接受","Yes"):t("拒绝","No");
      return `<span data-field="${field}"><small>${t("轮","R")}${turn}</small>${txt}</span>`;
    }).join("")}</div>`;
  }
  function memory() {
    const tab = key => `<button type="button" aria-pressed="${layout===key}" data-do="${key}">${layoutName(key)}</button>`;
    const caption = desk===0?t("第一桌 · 灯塔","Desk 1 · Lighthouse"):t("第二桌 · 渡口","Desk 2 · Ferry");
    if(summary) {
      const totals = D.scores(picks);
      const scoreRow = (k,title) => [k==="player",title,...picks.map((l,i)=>D.trial(i,k==="player"?l:k).net),totals[k]];
      return head(t("两桌合计  /  你的排法","Two desks  /  Your layouts"), t(`两桌实收 ${totals.player} 枚`,`You earned ${totals.player} coins`),
        t(`你先选了「${layoutName(picks[0])}」，再选了「${layoutName(picks[1])}」。两位对手上次都以 46 成交，还价却分别是 42 和 34。你用上这条线索了吗？`,
          `You chose “${layoutName(picks[0])}” then “${layoutName(picks[1])}”. Both previously agreed to 46, but countered with 42 and 34. Did that clue matter to you?`))+
        board(t("如果从不换排法","Fixed layout comparison"),t("金币","Coins"),
          ledger([t("策略","Strategy"),t("灯塔","Light"),t("渡口","Ferry"),t("合计","Total")],
            [scoreRow("player",t("你的选择","Yours")),scoreRow("round",t("始终按轮","Rounds")),scoreRow("field",t("始终按字段","Fields"))])+
          `<p>${t("这里有意让两桌偏好相反。用新对手检验，才能知道事前选择是否有用。","These desks were built to favor opposite layouts. Test on new partners before claiming an advantage.")}</p>`)+
        actions(btn("challenge",t("进入四桌挑战 →","Play four desks →"),"primary")+btn("recap",t("回顾三种决策","Review the three decisions"))) +
        note("Agent Adaptive Memory Selection",t("这次只变排列，没删掉一条事实。如果智能体能无成本还原全文，两种布局还能有差距吗？","Only order changed. No facts were removed. Would a reader that could perfectly reconstruct either layout for free still care?"));
    }
    if (picks[desk]) {
      const picked=picks[desk], a=D.trial(desk,picked);
      const row = k => {
        const s=D.trial(desk,k);
        return [k===picked,layoutName(k),s.ask,s.accepted?t("接受","Yes"):t(`还 ${s.counter}`,`Bid ${s.counter}`),s.net];
      };
      return head(caption+"  /  "+layoutName(picked),t(`开价 ${a.ask}，实收 ${a.net}`,`Asked ${a.ask}, earned ${a.net}`),
        (a.found?t("它读到相邻的「我得 46、接受」，于是在 46 上加了 4。","It saw “Mine 46” next to “Yes” in the same round, so it added 4. "):
          t("金额和同轮的回应分开了，它没配上，沿用收据上的 46。","The amount was separated from its reply, so the reader used 46 from the receipt. "))+
        (a.accepted?t("对方当场同意。","The other side accepted."):t(`对方只肯给 ${a.counter}，下一轮拿到 ${a.counter} × 0.9 = ${a.net}。`,`The counter was ${a.counter}. One round later, ${a.counter} × 0.9 = ${a.net}.`)))+
        board(t("同一对手，换种排法","Same partner, both layouts"),t(`上限 ${a.ceiling}`,`Limit ${a.ceiling}`),
          ledger([t("排法","Order"),t("首报","Ask"),t("回应","Reply"),t("实收","Net")],[row("round"),row("field")])+
          `<p>${t("两次都让同一个规则智能体读旧账，重新开价。对方按同一上限回应。","The same rule reads each version and makes a fresh offer. The partner applies the same limit.")}</p>`)+
        actions(btn("next-desk",desk===0?t("换一位对手 →","Next partner →"):t("对照固定排法 →","Compare fixed layouts →"),"primary"))+
        note("Agent Adaptive Memory Selection",t("有限的读者可能漏掉相隔很远的事实。换一种排法，它的第一口价也会跟着变。","A limited reader can miss facts that sit far apart. Reordering them can change its opening offer."));
    }
    return head(caption+"  /  "+t("上次成交 46","Last deal 46"),t("把哪份旧账交给智能体？","Which ledger will you send?"),
      t("你和对手又要分 100 枚。这次你只选旧账的排法。智能体若看到同轮金额紧挨「接受」，就多要 4 枚，否则照收据要 46。","Last time you split 100. Choose only the order of the record. If the agent sees an amount followed immediately by a same-round “Yes”, it asks for 4 more. Otherwise it asks for the receipted 46.")) +
      board(t("上局的 9 条事实","9 facts from the last deal"),`<div class="tbl-switch">${tab("round")+tab("field")}</div>`,atoms()+
        `<p>${t("上局每轮的提议者、自留金额、回应各占一格。试着切换排法，再决定发哪份。","Each round has a proposer, your share and a reply. Switch layouts before sending one.")}</p>`)+
      actions(btn("send",t(`提交「${layoutName(layout)}」并开价`,`Send “${layoutName(layout)}” and bid`),"primary"))+
      note("Agent Adaptive Memory Selection",t("首报被拒后，智能体会接受对方与上次相同的还价，价值打九折。上限在你提交后揭晓。","If refused, the agent accepts the same counter as last time at a 10% discount. You learn the limit after submitting."));
  }

  function draw(focus=false) {
    const advanced=inChallenge();
    const runner=topic==="memory"?MemoryRun:MetaRun;
    const chapterView = advanced ? runner.draw({t,head,board,note,actions,btn,ledger,fmt}) : ({planning:split,meta,memory})[topic]();
    const switcher=topic==="planning"?"":'<div class="tbl-mode"><span>GLEE · '+t("分奖金","Bargaining")+'</span><div class="tbl-switch">'+
      '<button data-do="lesson" aria-pressed="'+(!advanced)+'">'+t("先学规则","Tutorial")+'</button>'+
      '<button data-do="challenge" aria-pressed="'+advanced+'">'+(topic==="memory"?t("四桌挑战","Four desks"):t("六局挑战","Six deals"))+'</button></div></div>';
    const chapters = topics.map((id,i)=>`<a data-topic="${id}" href="${url(id)}" ${topic===id?'aria-current="step"':""}>
      <span>${done(id)?"✓":"0"+(i+1)}</span><div>${label(id)}<small>${name(id)}</small></div></a>`).join("");
    host.innerHTML=`<div class="tbl-tabs" role="navigation" aria-label="${t("教学关卡","Lessons")}">${chapters}</div>
      ${switcher}<div class="tbl-scene">${chapterView}</div>
      <div class="tbl-foot"><span>${t("模拟教学 · 仅本页保留进度","Simulated · Progress lasts until reload")}</span>
        ${btn("reset-one",t("重置本关","Reset lesson"),"quiet")}${btn("recap",t("三关复盘","Review"),"quiet")}</div>`;
    if (focus) {
      host.querySelector("h1").focus({preventScroll:true});
      if(host.getBoundingClientRect().top < -60) host.scrollIntoView({block:"start"});
    }
    if (host.querySelector("#counter")) updateSlider(host.querySelector("#counter"));
  }
  function updateSlider(s) {
    const n = Number(s.value);
    s.style.setProperty("--pct", (100*(n-s.min)/(s.max-s.min))+"%");
    if (s.id==="counter") {
      amount=n;
      for (const [id,color,value] of [["own","jade",n],["other","brass",100-n]]) {
        const el=host.querySelector("#"+id);
        el.textContent=value;
        el.closest("div").querySelector("img").src=`pieces/${color}-${stack(value)}.webp`;
      }
      host.querySelector("#net-hint").textContent=preview(n);
    }
    if (s.id==="chance") {
      p=n;
      host.querySelector("#prob").textContent=n+"%";
      const r=D.revision(p,computed);
      if (computed || selected) host.querySelector("#branches").innerHTML=tree(r)+(selected?analysis(p,r):"");
      if (selected) host.querySelector("#expected").textContent=routeName(selected)+" · "+fmt(r[selected].net);
    }
  }
  function resetOne() {
    if(inChallenge()) return (topic==="meta"?MetaRun:MemoryRun).reset();
    if (topic==="planning") { run=D.start();amount=55 }
    if (topic==="meta") { computed=false;selected=null;p=60 }
    if (topic==="memory") { picks=[];layout="round";desk=0;summary=false }
  }
  function recap() {
    const rows = [
      t("先写出一套动作。面对 45 枚，你收下还是还价？如果被拒，接下来怎么办？","Plan your moves. Do you take 45 or counter? What comes next if they refuse?"),
      t("计划已在执行。用掉最后一次修改机会，还是再等一局？多算一步值得花钱吗？","A plan is running. Spend the last edit or wait a deal? Is extra computation worth its price?"),
      t("出价之前，同样的事实怎么排，才能让这个智能体利用它们？你的线索能迁移到新对手吗？","Before a bid, how should the same facts be arranged for this reader? Will your clue transfer to new partners?")
    ];
    const attempts=[
      done("planning")?t("第 "+run.round+" 轮结束，实收 "+run.total+" 枚。","Ended in round "+run.round+" for "+run.total+" coins."):"",
      selected?t("旺市概率 "+lockedP+"%，"+routeName(selected)+"，净期望 "+fmt(D.revision(lockedP,computed)[selected].net)+" 枚。","Boom "+lockedP+"%, "+routeName(selected)+", net expectation "+fmt(D.revision(lockedP,computed)[selected].net)+"."):"",
      picks.length?picks.map(layoutName).join(" → ")+t("，实收 "," · Net ")+D.scores(picks).player:""
    ];
    render(t("月湾分金 · 讨论题","Moonbay · Discussion"),t("你改变了什么？","What did you change?"),
      topics.map((id,i)=>`<div class="tbl-review"><h3>${i+1}. ${name(id)}</h3><p>${rows[i]}</p><strong>${attempts[i]}</strong></div>`).join("")+
      `<p class="minor">${t("本页用确定的教学规则解释研究问题。没有调用语言模型，也没有使用真人记录或论文实验结果。","These are teaching rules. No language model, player records or paper results are used.")}</p>`);
  }
  host.addEventListener("input",e=>updateSlider(e.target));
  host.addEventListener("click",e=>{
    const anchor=e.target.closest("[data-topic]");
    if(anchor) {
      if (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
      e.preventDefault();
      topic=anchor.dataset.topic;
      if(location.href!==anchor.href) history.pushState(null,"",anchor.href);
      draw(true);
      return;
    }
    const b=e.target.closest("[data-do]");
    if (!b) return;
    const key=b.dataset.do;
    if(key==="recap") return recap();
    if(key==="lesson" || key==="challenge") {
      const next=new URL(url(topic).replace("&amp;","&"),location.href);
      if(key==="challenge")next.searchParams.set("play","challenge");
      if(location.href!==next.href)history.pushState(null,"",next.href);
    } else if (key.startsWith("mem-")) MemoryRun.act(key);
    else if (key.startsWith("mp-")) MetaRun.act(key);
    else if(key==="restart" || key==="reset-one") resetOne();
    else if(key==="take") run=D.act(run,"accept");
    else if(key==="reject") run=D.act(run,"reject");
    else if(key==="leave") run=D.act(run,"leave");
    else if(key==="offer") run=D.act(run,"offer",amount);
    else if(key==="compute") computed=true;
    else if(key==="now" || key==="wait") {selected=key;lockedP=p}
    else if(key==="round" || key==="field") layout=key;
    else if(key==="send") picks.push(layout);
    else if(key==="next-desk") {
      if(desk===1) summary=true;
      else {desk++;layout="round"}
    }
    const toggle=["round","field","mem-round","mem-field"].includes(key);
    draw(!toggle);
    if(toggle) host.querySelector('[data-do="'+key+'"]').focus({preventScroll:true});
  });
  window.addEventListener("popstate",()=>{topic=topics.includes(choice())?choice():topics[0];draw()});
  window.addEventListener("ael:language",()=>draw());
  document.getElementById("lang").addEventListener("click",()=>draw());
  draw();
})();
