// The portal only links to setup screens. No game or identity API calls.
const targets=window.AEL_TARGETS;
function targetUrl(raw){
  if(typeof raw!=="string" || !raw.trim())return null;
  try{
    const url=new URL(window.AelSite?window.AelSite.url(raw):raw,location.href);
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return null;
    return url;
  }catch{return null}
}
function launchInfo(id){
  const g=games.find(item=>item.id===id);
  if(!g || (targets.onlineGames && !targets.onlineGames.includes(id)) || g.enabled===false || (g.featured && !targets.unified))return null;
  const service=g.target || competitions[g.group].target;
  const dedicated=targets.unified && g.mode && Object.hasOwn(targets,g.mode);
  const preset=g.url??competitions[g.group].url;
  const url=targetUrl(preset??(dedicated?targets[g.mode]:targets[service]));
  if(!url)return null;
  if(targets.unified && g.unifiedQuery){
    for(const [key,value] of Object.entries(g.unifiedQuery))url.searchParams.set(key,value);
  }
  if(g.id==="frontier" && typeof en!=="undefined" && en)url.searchParams.set("lang","en");
  const direct=dedicated || !g.mode || (g.direct??targets[service+"Direct"])===true;
  if(g.mode && direct && !dedicated)url.searchParams.set("game",g.mode);
  const local=!targets.unified && ["127.0.0.1","localhost","[::1]"].includes(url.hostname);
  const name=word(g.shortName || g.name);
  if(!direct)return {
    url:url.href, local, direct,
    label:t("进入对战大厅","Open arena"),
    hint:t("进入后选择「"+name+"」","Then select "+name),
    context:(local?t("本地 ","Local "):"")+service.toUpperCase()+" · "+name
  };
  const label=(local && g.localLabel) || g.label;
  const hint=(local && g.localHint) || g.hint;
  return {
    url:url.href, local, direct,
    label:label?word(label):t("进入对战","Play now"),
    hint:hint?word(hint):t("进入游戏后设置对局","Choose match settings in the game"),
    context:g.mode || g.featured?name:g.group
  };
}
function launchLink(id,label,cls=""){
  const info=launchInfo(id);
  if(!info)return "";
  const link=document.createElement("a");
  link.href=info.url; link.className=cls;
  if(!targets.unified || link.origin!==location.origin)link.target="_blank";
  link.rel="noopener noreferrer"; link.textContent=label||info.label;
  link.setAttribute("aria-label",link.textContent+" · "+info.context+" · "+info.hint);
  link.title=info.hint;
  return link.outerHTML;
}
function tile(g){
  const info=launchInfo(g.id);
  const title=word(g.name);
  const practice=g.practice?'<button type="button" class="try'+(info?'':' launch')+'" data-practice="'+g.id+'" aria-label="'+title+' · '+t("快速练习","Practice")+'">'+t("快速练习","Practice")+'</button>':'';
  const primary=info?launchLink(g.id,null,"launch"):practice;
  const secondary=info?practice:'<span class="coming">'+t("完整版待接入",g.practice?"Practice only":"Coming soon")+'</span>';
  const hint=info?info.hint:word(g.practiceHint || g.question);
  return '<article class="game'+(g.featured?' featured':'')+'" data-id="'+g.id+'" style="--color:'+competitions[g.group].color+'">'+
    '<span class="figure">'+art[g.id]+'</span><span class="label">'+g.group+'<i>/</i>'+(en && !g.featured && g.id!=="bell"?word(competitions[g.group].subtitle):g.topic)+'</span>'+
    '<b>'+title+'</b><span class="question">'+hint+'</span><div class="entries">'+primary+secondary+'</div></article>';
}
