const $ = id => document.getElementById(id);
const panel = $("panel"), search = $("search");
const lab = "https://agent-ecology-lab.github.io/";
let en = window.AEL_TARGETS.unified ? document.documentElement.lang==='en' : new URLSearchParams(location.search).get('lang')==='en', group = "all", records = [];
const t = (zh,english) => en ? english : zh;
const word = pair => pair[+en];
const money = n => "$"+n.toLocaleString("en-US");
const game = id => games.find(g=>g.id===id);
const text = {
  classic:["加练 · 试分一万美元","Extra practice · Split $10,000"],
  more:["继续试玩","More games"],
  games:["游戏","Games"],review:["练习记录","Practice log"],guide:["参赛指南","Compete"],lab:["实验室","Lab"],
  lang:["EN","中文"],projects:["研究项目","Research"],
  headline:["一万美元，怎么分？","Split the $10,000 prize."],
  subtitle:["拖动滑杆，决定你和对方各拿多少。若对方拒绝，下一轮你的份额就打九折。","Move the slider to split the prize. If your opponent rejects your offer, your share loses 10% of its value next round."],
  me:["你","You"],them:["对方","Opponent"],sample:["试试这个分法","Try this split"],rules:["玩法说明","How to play"],
  none:["没有匹配的游戏。试试搜索玩法或赛事名称。","No matches. Try a game or competition name."],reset:["查看全部游戏","Show all games"]
};
const visibleGame = g => !targets.onlineGames || targets.onlineGames.includes(g.id);
const catalogue=games.filter(g=>visibleGame(g) && (!g.featured || launchInfo(g.id)));
if (targets.onlineGames) {
  $("directory").classList.add("limited");
  text.more=["GLEE 三种对战","GLEE matches"];
}
const groups=Object.keys(competitions).filter(key=>catalogue.some(g=>g.group===key));
const storeKey="ael-practice-v1";
try {const saved=JSON.parse(localStorage.getItem(storeKey)||"[]");if(Array.isArray(saved))records=saved.filter(r=>r&&game(r.id)?.practice&&Number.isInteger(r.index)&&r.index>=0&&r.index<3&&[0,1].includes(r.v)&&(!r.share||(Number.isInteger(r.share)&&r.share>=1&&r.share<=9))&&Number.isFinite(r.time)).slice(0,24)}catch{}
function record(r){
  records.unshift({...r,time:Date.now()});records=records.slice(0,24);
  try {localStorage.setItem(storeKey,JSON.stringify(records))}catch{}
}
function offer(){
  const a=+$("share").value, b=10-a;
  $("mine").textContent=money(1000*a);$("theirs").textContent=money(1000*b);
  $("my-coins").src="pieces/jade-"+a+".webp"; $("their-coins").src="pieces/brass-"+b+".webp";
  $("share").style.setProperty("--pct",((a-1)/8*100)+"%");
  $("share").setAttribute("aria-valuetext",word(text.me)+" "+money(a*1000)+", "+word(text.them)+" "+money(b*1000));
}
function init(){
  document.documentElement.lang=en?"en":"zh-CN";
  document.querySelectorAll("[data-i]").forEach(e=>e.textContent=word(text[e.dataset.i]));
  const site=lab+(en?"":"zh/");
  document.querySelectorAll(".lab").forEach(e=>e.href=site);
  $("projects").href=site+"projects/";
  $("filters").setAttribute("aria-label",t("赛事分类","Competitions"));
  $("directory").setAttribute("aria-label",t("游戏目录","Game catalogue"));
  $("close").setAttribute("aria-label",t("关闭","Close"));
  $("share").setAttribute("aria-label",t("你的奖金份额","Your share of the prize"));
  search.placeholder=t("搜索游戏","Search games");
  search.setAttribute("aria-label",search.placeholder);
  $("filters").innerHTML=["all",...groups].map(id=>'<button data-filter="'+id+'">'+(id==="all"?t("全部","All"):word(competitions[id].name))+'</button>').join("");
  if (!en) {
    const desc = document.querySelector("[data-i=subtitle]");
    desc.replaceChildren("拖动滑杆，决定你和对方各拿多少。",document.createElement("br"),"若对方拒绝，下一轮你的份额就打九折。");
  }
  $("live-entry").innerHTML=launchLink("split",launchInfo("split")?.direct?t("进入分奖金对战","Play Bargaining"):t("进入对战大厅","Open GLEE arena"),"main-btn");
  if(targets.onlineGames) $("moonbay-link").innerHTML=launchLink("moonbay",t("逛逛月湾集市 →","Moonbay Market →"),"link");
  offer(); drawGames();
}
const art=Object.fromEntries(catalogue.map(g=>[g.id,window.figure(g.art || (g.practice ? g.id : "deal"))]));
function drawGames(){
  const q=search.value.toLowerCase().trim().split(/\s+/);
  const filtered=catalogue.filter(g=>{
    if(targets.onlineGames && g.id==="moonbay")return false;
    if(group!=="all" && g.group!==group)return false;
    const c=competitions[g.group];
    const fields=[g.group,...g.name,...g.question,g.topic,g.keys,...c.name,...c.subtitle].join(" ").toLowerCase();
    return q.every(part=>fields.includes(part));
  });
  document.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===group)));
  $("grid").innerHTML=filtered.map(tile).join("");
  document.querySelector(".no-results").hidden=!!filtered.length;
  $("count").textContent=t("共 "+filtered.length+" 款游戏",filtered.length+" games");
}
function reset(){
  search.value="";group="all";search.blur();drawGames();
}
function external(url,label){
  const a=document.createElement("a");
  a.href=url;a.textContent=label;
  if(!targets.unified||a.origin!==location.origin){a.target="_blank";a.rel="noopener noreferrer"}
  return a.outerHTML;
}
function render(kicker,title,content){
  $("panel-body").innerHTML='<div class="kicker">'+kicker+'</div><h2 id="panel-title" tabindex="-1">'+title+'</h2>'+content;
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  $("panel-title").focus({preventScroll:true});
}
function button(act,label,style="main-btn"){
  return '<button type="button" data-action="'+act+'" class="'+style+'">'+label+'</button>';
}
function foot(g){
  const feedback='<a class="text-btn" href="./feedback/?topic='+encodeURIComponent(g.id)+'&amp;lang='+(en?'en':'zh')+'" target="_blank" rel="noopener noreferrer">'+t("留言","Feedback")+' ↗</a>';
  return '<div class="fine-actions"><span class="minor">'+t("教学示例 · 不计入比赛成绩","Practice only · Unranked")+'</span>'+launchLink(g.id,null,"text-btn")+button("guide-"+g.group,t("参赛指南","Guide"),"text-btn")+feedback+'</div>';
}
function guide(active){
  const intro=t("先体验一次选择，再把你用到的判断写成智能体的决策规则。","Try a decision, then turn your reasoning into a rule an agent can use.");
  render("Agent Ecology Lab",word(text.guide),'<p>'+intro+'</p>'+groups.map(key=>{
    const c=competitions[key];
    const links=[];
    const entries=catalogue.filter(g=>g.group===key);
    const first=entries.find(g=>g.practice);
    const destinations=new Map();
    for(const g of entries){
      const info=launchInfo(g.id);
      if(info)destinations.set(info.url,{g,info});
    }
    let note="";
    for(const {g,info} of destinations.values()){
      const label=(info.direct && (g.mode || destinations.size>1)) ? word(g.name) : word(c.action || g.name);
      links.push(external(info.url,label));
      if(info.local && c.localNote)note=word(c.localNote);
    }
    if(c.project)links.push(external(lab+(en?"":"zh/")+"projects/"+c.project+"/",t("实验室项目","Lab project")));
    if(c.rules)links.push(external(c.rules,t("赛事规则","Competition rules")));
    return '<details '+(key===(active||"GLEE")?'open':'')+'><summary>'+word(c.name)+' · '+word(c.subtitle)+'</summary><p>'+word(c.about)+'</p><p>'+word(c.steps)+'</p>'+(note?'<p class="minor">'+note+'</p>':'')+'<div class="resources">'+(first?button("open-"+first.id,t("试一局","Try a round"),"text-btn"):"")+links.join("")+'</div></details>';
  }).join("")+'<div class="fine-actions"><span class="minor">'+t("本站使用简化情境和示例数字。完整对局、排名与提交请进入相应平台。","The scenarios and figures here are illustrative. Full games, standings and submissions run on the linked platforms.")+'</span></div>');
}
function stat(items){
  return '<div class="stats">'+items.map(([key,val])=>'<div><small>'+key+'</small><strong>'+val+'</strong></div>').join("")+'</div>';
}
let round=null;
function start(id,v=0){
  const g=game(id),s=window.lesson(id,v,en);
  round={id,v};
  render(g.group+'　/　'+word(g.name)+'　·　'+s.role,s.title,
    '<p>'+s.detail+'</p>'+stat(s.stats)+'<div class="choices">'+s.options.map((o,i)=>button('pick-'+i,o.label,'choice')).join("")+'</div>'+foot(g));
}
function showResult(r,fromHistory=false){
  const o=resolved(r),g=game(r.id);
  round=r;
  const proceed=r.share>6&&r.index===0;
  const more=!visibleGame(g)?button("history",t("返回记录","All reviews")):proceed?button("accept",t("接受 $4,500","Take $4,500"))+button("decline",t("拒绝并结束","Decline"),"link"):
    (r.share?button("again",t("重新分配","Split again")):button("again",t("重试本局","Try again")))+button("switch",t("换个情境","New scenario"),"link")+(fromHistory?button("history",t("返回记录","All reviews"),"link"):"");
  const label=proceed?t("折损怎么算？","What does the delay cost?"):t("回看这一步","Decision review");
  render(g.group+'　/　'+word(g.name)+'　·　'+o.label,o.result,
      '<p>'+o.explanation+'</p><div class="result"><h3>'+label+'</h3><p>'+o.lesson+'</p></div><div class="actions wrap">'+more+'</div>'+(visibleGame(g)?foot(g):""));
}
function review(){
  const lead=t("最近的练习记录保存在这个浏览器里。选一局，看看当时的决定如何影响结果。","Recent practice decisions in this browser. Pick a round to review your choice and result.");
  render("Agent Workshop",word(text.review),records.length?'<p class="minor">'+lead+'</p>'+records.map((r,i)=>{
    const o=resolved(r),g=game(r.id);
    const time=new Date(r.time).toLocaleString(en?"en-GB":"zh-CN",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
    return button("seen-"+i,'<span class="row"><strong>'+word(g.name)+'</strong><span class="amount">'+o.result+'</span></span><small class="minor">'+time+"　·　"+o.label+"</small>","history-item");
  }).join(""):'<p>'+t("还没有完成的对局。试一次报价，就能在这里回看对方的底线和你的收益。","No completed rounds yet. Try a bid to see the other side’s limit and your payoff here.")+'</p><div class="actions">'+button("open-car",t("试一次报价","Make a bid"))+'</div>');
}
function finish(r){
  if(!(r.share>6&&r.index===0))record(r);showResult(r);
}
$("panel-body").addEventListener("click",e=>{
  const el=e.target.closest("[data-action]");if(!el)return;
  const [action,...parts]=el.dataset.action.split("-"),p=parts.join("-");
  if(action==="guide")guide(p);
  if(action==="open")start(p);
  if(action==="pick")finish({...round,index:+p});
  if(action==="accept"||action==="decline")finish({...round,index:action==="accept"?1:2});
  if(action==="seen")showResult(records[+p],true);
  if(action==="history")review();
  if(action==="again"){
    if(round.share){panel.close();$("classic").open=true;$("share").value=round.share;offer();$("share").focus()}else start(round.id,round.v);
  }
  if(action==="switch")start(round.id,round.share?0:1-round.v);
});
$("filters").onclick=e=>{const btn=e.target.closest("[data-filter]");if(btn){group=btn.dataset.filter;search.value="";drawGames()}};
$("grid").onclick=e=>{const btn=e.target.closest("[data-practice]");if(btn)start(btn.dataset.practice)};
$("close").onclick=()=>panel.close();
panel.onclick=e=>{if(e.target===panel)panel.close()};
$("guide").onclick=()=>guide();
$("review").onclick=review;
$("rules").onclick=()=>render("GLEE　/　Bargaining",t("两轮分奖金","Split a prize in two rounds"),
  '<p>'+t("每枚筹码代表 $1,000。拖动滑杆调整你留下的份额，剩下的分给对方。对方有一条你看不到的底线。","Each token is worth $1,000. Set your share with the slider. The other player receives the rest, and has a hidden minimum.")+'</p><div class="result"><h3>'+t("等一轮的代价","The cost of delay")+'</h3><p>'+t("如果第一次提议被拒绝，对方会在第二轮提出最后的分法。你的份额打九折。再拒绝，双方都得不到奖金。","If rejected, your opponent makes a final counteroffer. Your share is discounted by 10%. Rejecting again leaves both players with nothing.")+'</p></div><div class="actions">'+button("again",t("调整分配","Adjust split"))+'</div>'+foot(game("split")));
$("rules").addEventListener("click",()=>{round={id:"split",share:+$("share").value,v:0}});
$("sample").onclick=()=>finish({id:"split",share:+$("share").value,v:0,index:0});
$("share").oninput=offer;
function showGames(){
  reset();
  $("directory").scrollIntoView({block:"start"});
}
$("home").onclick=showGames;
$("lang").onclick=()=>{en=!en;init()};
$("reset").onclick=reset;
search.oninput=drawGames;
search.parentElement.onclick=()=>search.focus();
search.onkeydown=e=>{if(e.key==="Escape"){search.value="";search.blur();drawGames()}};
window.addEventListener("ael:language",e=>{en=e.detail==="en";init()});
window.addEventListener("ael:home",showGames);
window.addEventListener("ael:guide",()=>guide());
init();
const request=new URLSearchParams(location.search);
if(request.get("guide")==="1")guide();
if(request.get("log")==="1")review();
if(catalogue.some(g=>g.id===request.get("practice") && g.practice))start(request.get("practice"));
if(request.has("guide")||request.has("log")||request.has("practice")){
  for(const key of ["guide","log","practice"])request.delete(key);
  history.replaceState(null,"",location.pathname+(request.size?"?"+request:"")+location.hash);
}
// Keep the two visible stacks at high priority. Warm adjacent splits first
// when a player approaches the slider, including by keyboard or touch.
function warmStacks(){
  const slider=$("share");
  for(const event of ["pointerenter","pointerdown","focus","input"])
    slider.removeEventListener(event,warmStacks);
  if(navigator.connection?.saveData)return;
  const current=Number(slider.value);
  for(let distance=1;distance<9;distance++){
    for(const share of [current-distance,current+distance]){
      if(share<1||share>9)continue;
      for(const piece of ["jade-"+share,"brass-"+(10-share)]){
        const img=new Image();
        img.fetchPriority="low";
        img.src="pieces/"+piece+".webp";
      }
    }
  }
}
for(const event of ["pointerenter","pointerdown","focus","input"])
  $("share").addEventListener(event,warmStacks);
