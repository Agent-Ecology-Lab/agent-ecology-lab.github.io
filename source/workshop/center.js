"use strict";
let en=document.documentElement.lang==="en";
const t=(zh,english)=>en?english:zh;
const word=pair=>pair[+en];
const money=n=>"$"+n.toLocaleString("en-US",{maximumFractionDigits:2});
const get=id=>document.getElementById(id);
const ranking=AelSite.page()==="/rankings/";
const game=id=>games.find(g=>g.id===id);
const family=mode=>games.find(g=>g.mode===mode);
const value=key=>{try{return localStorage.getItem(key)}catch{return null}};
const list=key=>{try{const items=JSON.parse(value(key));return Array.isArray(items)?items.filter(o=>o&&typeof o==="object"):[]}catch{return []}};
const score=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:1});
const amount=n=>(n>0?"+":"")+Number(n).toFixed(2);
const date=n=>new Date(n).toLocaleString(en?"en-GB":"zh-CN",{year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
function timestamp(n){
  const when=new Date(n),locale=en?"en-GB":"zh-CN";
  return '<time datetime="'+when.toISOString()+'"><span>'+when.toLocaleDateString(locale,{year:"numeric",month:"short",day:"numeric"})+'</span> <span>'+when.toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit",hour12:false})+'</span></time>';
}
const time=n=>typeof n==="number"?n:Date.parse(n);
const escapeText=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const link=(href,label,cls="")=>'<a class="'+cls+'" href="'+escapeText(AelSite.url(href))+'">'+escapeText(label)+'</a>';
const params=new URLSearchParams(location.search);
const board=params.get("game")||"all";
const filter=params.get("type")||"all";
const track=params.get("track")==="standard"?"standard":"oneshot";
const seat=params.get("role")==="seller"?"seller":"buyer";
const localImport=typeof window.importLocal==="function";
const seatLabels={seller:["卖方","Seller"],buyer:["买方","Buyer"],alice:["先提案","First proposer"],bob:["后提案","Second proposer"]};
const role=id=>Object.hasOwn(seatLabels,id) ? word(seatLabels[id]) : t("玩家","Player");
const factoryRole=id=>id==="buyer"?t("下游采购","Buyer"):t("上游销售","Seller");
const trackName=id=>id==="standard"?"Standard":"OneShot";
const validSCML=()=>list("ael-scml-v1").filter(m=>Number.isFinite(m.profit) && Array.isArray(m.daily) && m.daily.every(Number.isFinite));
let generation=0;

async function read(path,headers={}){
  const code=value("glee_team_access_code_v1");
  if(code)headers["X-Access-Code"]=code;
  const reply=await fetch(AelSite.apiOrigin+"/api/"+path,{headers,credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!reply.ok)throw Error(String(reply.status));
  return reply.json();
}
function notice(msg){
  const p=document.createElement("div");
  p.className="notice";
  p.textContent=msg;
  const retry=document.createElement("button");
  retry.textContent=t("重试","Retry");retry.onclick=render;
  p.append(retry);get("notices").append(p);
}
function empty(title,body,url,label){
  return '<div class="empty"><h2>'+escapeText(title)+'</h2><p>'+escapeText(body)+'</p>'+(url?link(url,label,"primary"):"")+'</div>';
}
function heading(title,note,actions=""){
  return '<div class="section-head"><div><h2>'+escapeText(title)+'</h2><p>'+escapeText(note)+'</p></div><div class="actions">'+actions+'</div></div>';
}
function tabs(items,selected,param){
  return items.map(([key,label])=>{
    const url=location.pathname+(key==="all"?"":"?"+param+"="+encodeURIComponent(key));
    return '<a href="'+url+'" data-tab="'+key+'"'+(key===selected?' aria-current="page"':'')+'>'+escapeText(label)+'</a>';
  }).join("");
}
function boardTable(heads,rows){
  return '<div class="board"><table><thead><tr>'+heads.map((h,i)=>'<th scope="col" class="'+(i===3?'secondary':'')+'">'+h+'</th>').join("")+
    '</tr></thead><tbody>'+rows.map(({current,fields})=>'<tr'+(current?' class="mine"':'')+'>'+fields.map((x,i)=>'<td class="'+(i===3?'secondary':'')+'">'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
}

function factoryBoard(){
  const rows=validSCML().filter(m=>m.done && m.track===track && m.role===seat).sort((a,b)=>b.profit-a.profit);
  const options=[["oneshot","OneShot"],["standard","Standard"],["buyer",factoryRole("buyer")],["seller",factoryRole("seller")]].map(([key,label],idx)=>{
    const url="?game=factory&amp;track="+(idx<2?key:track)+"&amp;role="+(idx<2?seat:key);
    return '<a href="'+url+'"'+(key===track||key===seat?' aria-current="true"':'')+'>'+label+'</a>';
  }).join("");
  const launch=launchInfo("factory");
  return heading(t("工厂经营 · 本机成绩","Factory · Personal bests"),
    t("仅比较此浏览器内相同赛道和角色的完局，按三天累计盈亏排序。","Completed games on this browser, grouped by track and role, ranked by three-day profit."),
    launch?link(launch.url,t("进入工厂","Open factory"),"primary"):"")+
    '<div class="options">'+options+'</div>'+
    (rows.length?boardTable([t("名次","Rank"),t("结算时间","Finished"),t("赛道","Track"),t("角色","Role"),t("累计盈亏","Profit")],
      rows.map((row,i)=>({fields:[i+1,date(row.time),trackName(track),factoryRole(seat),amount(row.profit)]}))):
      empty(t("还没有完局成绩","No completed games yet"),t("完成三天的工厂经营后，成绩会自动出现在这里。","Finish all three days to see your result here.")));
}

async function rankContent(active,token){
  if(active==="factory"){get("content").innerHTML=factoryBoard();return}
  const isBell=active==="bell",current=family(active);
  const resource=isBell?"before-the-bell/leaderboard":"leaderboard"+(current?"?game_family="+current.mode:"");
  const boardData=await read(resource);
  if(generation!==token)return;
  if(current&&!isBell&&boardData.game_family!==current.mode)throw Error("Unsupported board");
  // Preserve the legacy boards including provisional ranks and players with zero matches.
  // Its default UI breaks ties by total then decision score, after qualification.
  const minimum=boardData.min_qualified_matches;
  const tier=r=>r.matches_played>=minimum?0:r.matches_played>0?1:2;
  const rows=boardData.rankings.filter(r=>!current||isBell||r.matches_played>0).sort((a,b)=>
    tier(a)-tier(b)||(isBell ? b.total_points-a.total_points||b.avg_points-a.avg_points :
      b.avg_score-a.avg_score||b.total_score-a.total_score||(b.avg_decision_score??0)-(a.avg_decision_score??0)));
  const name=current?word(current.name):t("GLEE 三项总榜","GLEE overall");
  const note=t("已计分 "+boardData.total_ranked_matches+" 局，满 "+minimum+" 局定级，按"+(isBell?"累计积分":"场均积分")+"排名。",boardData.total_ranked_matches+" games · "+minimum+" to qualify · Ranked by "+(isBell?"total points.":"average points."))+
    (boardData.unclaimed_matches?t("另有 "+boardData.unclaimed_matches+" 局未认领。"," "+boardData.unclaimed_matches+" unclaimed."):"");
  let actions=isBell&&!launchInfo("bell")?"":link("/glee/?view=ranking"+(isBell?"&board=bell":""),current&&!isBell?t("总榜详情","Overall stats"):t("详细统计","Full stats"));
  const launch=current?launchInfo(current.id):null;
  if(launch)actions+=link(launch.url,t("进入游戏","Play"),"primary");
  const heads=[t("名次","Rank"),t("玩家","Player"),t("对局","Played"),isBell?t("场均积分","Average"):t("总积分","Total"),isBell?t("总积分","Total"):t("场均积分","Average")];
  const player=value("glee_selected_teammate_v1");
  get("content").innerHTML=heading(name,note,actions)+(rows.length?boardTable(heads,rows.map((row,index)=>({
    current:player?.toLowerCase()===row.player_name.toLowerCase(),
    fields:[index+1,escapeText(row.player_name)+(row.qualified?"":'<small>'+(row.matches_played?t("定级中","Provisional"):t("未参赛","Not played"))+' · '+row.matches_played+'/'+minimum+'</small>'),row.matches_played,
      score(isBell?row.avg_points:row.total_score),score(isBell?row.total_points:row.avg_score)]
  }))):empty(t("等待首场计分对局","No ranked games yet"),t("选择玩家后完成一局正式对战，即可在这里查看成绩。快速练习单独保存在「我的对局」。","Finish a game with a selected player to see a score here. Practice is saved in My games."),current?null:"/",t("选择游戏","Choose a game")));
}

function activityRows(kind,rows){
  const items=[];
  for(const entry of rows){
    const {g,when,category,outcome,href,detail,action}=entry;
    if(!g||!Number.isFinite(when)||!Number.isFinite(new Date(when).getTime()))continue;
    const tag=' data-kind="'+kind+'"';
    const cells=window.figure(g.id)+'<span><h3>'+escapeText(word(g.name))+'</h3><small>'+escapeText(category)+'</small></span><span class="outcome">'+escapeText(outcome)+'</span>'+timestamp(when)+'<span class="action">'+escapeText(action||t("详情","Details"))+(href?" →":"")+'</span>';
    const html=href?'<a class="game-row"'+tag+' href="'+escapeText(AelSite.url(href))+'">'+cells+'</a>':
      '<details'+tag+'><summary class="game-row">'+cells+'</summary><div class="detail">'+detail.map(line=>'<p>'+escapeText(line)+'</p>').join("")+
      (kind==="practice"&&(!targets.onlineGames||targets.onlineGames.includes(g.id))?link("/?practice="+g.id,t("再练一次","Practice again")):"")+'</div></details>';
    items.push({when,kind,html});
  }
  return items;
}
function practiceRows(){
  return list("ael-practice-v1").flatMap(r=>{
    if(!game(r.id)?.practice||![0,1].includes(r.v)||![0,1,2].includes(r.index))return [];
    if(r.share&&(!Number.isInteger(r.share)||r.share<1||r.share>9))return [];
    const answer=resolved(r);
    if(!answer)return [];
    return [{g:game(r.id),when:r.time,category:t("快速练习","Practice"),outcome:answer.result,detail:[answer.label,answer.explanation,answer.lesson]}];
  });
}
function bellRows(rows){
  const names={POST:t("挂单","Post"),WAIT:t("等待","Wait"),TAKE1:t("直接买入 1 份","Buy 1 block"),TAKE2:t("直接买入 2 份","Buy 2 blocks")};
  return rows.filter(r=>Number.isFinite(r.score)&&Array.isArray(r.rounds)).map(r=>({
    g:game("bell"),when:time(r.time),category:t("交易台","Trading desk"),outcome:score(r.score)+t(" 分"," pts"),
    detail:[(r.savings>=0?t("客户节省 ","Client savings "):t("客户额外支出 ","Client overspend "))+money(Math.abs(r.savings)),r.rounds.map((a,i)=>(i+1)+". "+(names[a]||String(a))).join("  →  ")]
  }));
}
function factoryRows(){
  return validSCML().map(m=>({
    g:game("factory"),when:m.time,category:trackName(m.track)+" · "+factoryRole(m.role),
    outcome:(m.done?t("完局","Final"):t("第 "+m.days+" 天","Day "+m.days))+" · "+amount(m.profit),
    detail:m.daily.map((d,i)=>t("第 "+(i+1)+" 天盈亏 ","Day "+(i+1)+" profit ")+amount(d))
  }));
}
async function gleeRows(refs){
  // Limit simultaneous reads. Never use the bot-recovering state endpoint here.
  const rows=[];
  async function lookup(){
    while(refs.length){
      const ref=refs.shift();
      let summary;
      try{summary=await read("games/"+ref.game_id+"/summary",{"X-Seat-Token":ref.seat_token})}catch{}
      const active=summary?.status==="active";
      const outcome=active?t("进行中","In progress"):Number.isFinite(summary?.score)?score(summary.score)+t(" 分"," pts"):
        summary?t("已结束","Finished"):t("浏览器存档","Saved locally");
      rows.push({g:family(ref.game_family),category:"GLEE · "+role(ref.seat_role),when:Date.parse(ref.saved_at),outcome,
        action:active?t("继续","Resume"):t("复盘","Replay"),href:"/glee/?view="+(active?"resume":"replay")+"&match="+ref.game_id});
    }
  }
  await Promise.all([lookup(),lookup(),lookup()]);
  return rows;
}
function recordedRows(runs){
  return runs.filter(r=>/^trun_[a-f0-9]{16}$/.test(r.track_run_id)).map(r=>({
    g:family(r.family),when:time(r.updated_at),category:t("历史实录","Recorded")+" · "+role(r.player_role),
    outcome:r.status==="awaiting_move"?t("等待决策","Your move"):r.you_payoff_display||t("已提交","Submitted"),
    href:"/glee/?view=recorded&run="+r.track_run_id,action:r.status==="awaiting_move"?t("继续","Resume"):t("回看","Review")
  }));
}

const storedGames="glee_playground_sessions_v2";
const validRef=r=>r && /^g_[a-f0-9]{16}$/.test(r.game_id)&&["player_1","player_2"].includes(r.actor_id)&&
  typeof r.seat_token==="string"&&r.seat_token.length>0&&family(r.game_family)&&Number.isFinite(Date.parse(r.saved_at));

async function personalContent(active,token){
  const refs=list(storedGames).filter(validRef).slice(0,25);
  const session=value("glee_client_session_id_v1");
  const includes=k=>active==="all"||active===k;
  let partial=false;
  async function recent(key,path,field){
    if(!includes(key)||!session||!targets.glee)return [];
    try{return (await read(path,{"X-Client-Session":session}))[field]||[]}
    catch{partial=true;return []}
  }
  const [matches,recorded,bell]=await Promise.all([
    includes("glee")?gleeRows(refs):[],
    recent("recorded","tracks/runs","runs"),
    recent("bell","before-the-bell/history","matches")
  ]);
  if(token!==generation)return;
  if(partial)notice(t("部分对局暂时无法同步，已显示可用记录。","Some games could not be synced. Available records are shown below."));
  const merged=new Map([...list("ael-bell-v1"),...bell].filter(r=>r.id).map(r=>[r.id,r]));
  const items=[
    ...activityRows("glee",matches),
    ...activityRows("recorded",recordedRows(recorded)),
    ...activityRows("bell",bellRows([...merged.values()])),
    ...activityRows("factory",factoryRows()),
    ...activityRows("practice",practiceRows())
  ].filter(r=>includes(r.kind)).sort((a,b)=>b.when-a.when);
  let actions="";
  if(includes("recorded"))actions+=link("/glee/?view=recorded",t("体验历史实录","Try a recorded game"));
  if(includes("glee"))actions+=link("/glee/?view=replay",t("打开复盘","Open replays"));
  if(includes("practice"))actions+=link("/?log=1",t("练习记录","Practice log"));
  try{if(launchInfo("factory")&&includes("factory")&&sessionStorage.getItem("scml.seat"))actions+=link("/scml/",t("回到工厂","Return to factory"),"primary")}catch{}
  get("content").innerHTML=heading(t("最近对局","Recent games"),t("共 "+items.length+" 条记录，按时间倒序显示。",items.length+" "+(items.length===1?"record":"records")+" · Most recent first"),actions)+
    (items.length?'<div class="list">'+items.map(r=>r.html).join("")+'</div>':
      empty(t("还没有对局记录","No games here yet"),t("先玩一局，或从游戏卡片上的「快速练习」开始。","Play a game or try a quick practice from a game card."),"/",t("选择游戏","Choose a game")));
}
function render(){
  const token=++generation;
  const title=ranking?t("排行榜","Rankings"):t("我的对局","My games");
  const note=ranking?t("各游戏按自己的规则计分。快速练习不计入排名。","Each game has its own scoring rules. Practice is unranked."):
    t("在这个浏览器中继续对局、回看结果，或重温练习。","Resume a game, review a result or revisit a practice on this browser.");
  document.title=title+" · Agent Workshop · Agent Ecology Lab";
  get("intro").innerHTML='<div><span class="kicker">Workshop</span><h1>'+title+'</h1><p>'+note+'</p></div><div class="ink">'+window.figure(ranking?"bell":"car")+'</div>';
  const options=ranking?[
    ["all",t("GLEE 总榜","GLEE overall")],
    ...games.filter(g=>g.group==="GLEE"&&g.mode).map(g=>[g.mode,word(g.name)]),
    ["bell",word(game("bell").name)+(launchInfo("bell")?"":t(" · 存档"," · Archive"))],["factory",t("工厂 · 本机","Factory · Local")]
  ]:[["all",t("全部","All")],["glee",t("GLEE 对战","GLEE matches")],["recorded",t("历史实录","Recorded")],
    ["bell",word(game("bell").name)+(launchInfo("bell")?"":t(" · 存档"," · Archive"))],["factory",word(game("factory").name)+(launchInfo("factory")?"":t(" · 存档"," · Archive"))],["practice",t("快速练习","Practice")]];
  const requested=ranking?board:filter;
  const active=options.some(([k])=>k===requested)?requested:"all";
  get("tabs").innerHTML=tabs(options,active,ranking?"game":"type");
  get("tabs").setAttribute("aria-label",title);
  get("library").textContent=t("返回游戏首页","Back to games")+" ↑";
  get("notices").replaceChildren();
  get("content").innerHTML='<div class="empty"><p>'+t("正在读取…","Loading…")+'</p></div>';
  get("tools").innerHTML=!ranking&&localImport?'<button id="import" type="button">'+t("导入本机旧版 GLEE 对局","Import games from local GLEE")+'</button>':"";
  if(get("import"))get("import").onclick=window.importLocal;
  (ranking?rankContent:personalContent)(active,token).catch(()=>{
    if(token!==generation)return;
    get("content").replaceChildren();
    notice(t("暂时无法读取数据，请检查游戏服务和访问权限。","Data unavailable. Check game access and the local service."));
  });
}
window.addEventListener("ael:language",event=>{en=event.detail==="en";render()});
window.addEventListener("pageshow",e=>{if(e.persisted)render()});
window.addEventListener("storage",e=>{if([storedGames,"ael-practice-v1","ael-bell-v1","ael-scml-v1"].includes(e.key))render()});
render();
