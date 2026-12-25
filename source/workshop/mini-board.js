// Shared in-game board. Do not bind to game forms, identity or room state.
(() => {
  "use strict";
  const {api,writer,scopedKey}=window.AelFeedback;
  const publish=writer();
  const labels=new Map([["general",["全站反馈","General"]], ...games.map(g=>[g.id,g.name])]);
  const host=document.createElement("ael-mini-board");
  const root=host.attachShadow({mode:"open"});
  const get=id=>root.getElementById(id);
  const html=document.documentElement;
  const key="ael-mini-folded-v1";
  let topic="general",en=false,folded=false,writing=false,sending=false,active=false;
  let items=null,failed=false,sequence=0,notice="",draftTopic="",timer=null;
  try{folded=sessionStorage.getItem(key)==="1"}catch{}
  const t=(zh,english)=>en?english:zh;
  const game=id=>(labels.get(id)||labels.get("general"))[+en];
  root.innerHTML=`
    <style>
      :host{color:var(--ael-ink);font:400 13px/1.55 var(--ael-sans);letter-spacing:normal}
      :host([hidden]),[hidden]{display:none!important}
      *{box-sizing:border-box}
      a,button{background:none;color:var(--ael-green);border:0;text-decoration:none;cursor:pointer;font:inherit;padding:0}
      :focus-visible{outline:2px solid var(--ael-green);outline-offset:2px}
      button:disabled{opacity:.55;cursor:default}
      a:hover,button:not(:disabled):hover{text-decoration:underline;text-underline-offset:4px}
      svg{width:17px;height:17px;stroke:currentColor;stroke-width:1.65;stroke-linejoin:round;stroke-linecap:round;fill:none;flex:none}
      header,#all,#write,.meta,.controls{display:flex;align-items:center;gap:7px}
      header{min-height:40px}
      #all{margin-right:auto;white-space:nowrap;font:400 16px/1.2 var(--ael-serif);letter-spacing:-.025em;color:var(--ael-ink)}
      #all .talk{color:var(--ael-green);width:17px;height:17px}
      #all .arrow{width:12px;height:12px;color:var(--ael-green)}
      #toggle{display:grid;place-items:center;min-width:27px;height:30px;border-radius:3px;color:#4c6862}
      #toggle:hover{background:#e5f0e9}
      #toggle[aria-expanded="false"] svg{transform:rotate(180deg)}
      #write{font-size:12.5px;gap:5px;white-space:nowrap;min-height:34px}
      #write svg{width:14px;height:14px}
      #posts{display:grid;min-width:0}
      article{min-width:0;padding:11px 0;border-top:1px solid #cfddd6;overflow:hidden}
      .meta{font-size:12px;color:#586b65;min-width:0}
      bdi{color:var(--ael-green);max-width:54%;font-weight:500}
      bdi,.meta span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .meta span:before{content:"·";padding-right:6px}
      p{margin:0}
      .snippet{margin-top:5px;line-height:1.55;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;unicode-bidi:plaintext}
      #empty{color:#566b65;line-height:1.65}
      form{padding:12px 0 2px;min-width:0}
      input,textarea{width:100%;border:1px solid #aec8c0;border-radius:3px;background:white;padding:8px 10px;color:var(--ael-ink);font:inherit;display:block;min-width:0}
      textarea{resize:vertical;min-height:78px;max-height:40vh;margin:9px 0}
      input:focus-visible,textarea:focus-visible{outline:1px solid var(--ael-green);outline-offset:0}
      label{display:block;font-size:13px;color:var(--ael-green)}
      .controls{justify-content:flex-end;margin-top:10px;gap:14px;font-size:13px}
      #submit{background:var(--ael-green);border-radius:3px;padding:7px 17px;color:#fff}
      #submit:enabled:hover{background:#004f48;text-decoration:none}
      #privacy{color:#52645f;font-size:12px;margin-top:8px}
      #status:not(:empty){color:var(--ael-green);font-size:13px;margin:7px 0}
      #status[data-error=true]{color:#994119}
      @media(min-width:1240px){
        :host(:not([folded])) aside{border-top:1px solid var(--ael-green);border-bottom:1px solid #becfca;background:#f4f7f3;padding:4px 15px 5px}
        :host(:not([folded])) header{display:grid;grid-template-columns:minmax(0,1fr) auto;row-gap:0;padding-top:3px}
        :host(:not([folded])) #write{grid-area:2/1/3/3;justify-content:center;border:1px solid #8bb2a6;border-radius:3px;background:var(--ael-paper);margin:9px 0 10px}
        :host(:not([folded])) #write:hover{background:#e1eee6;text-decoration:none}
        :host(:not([folded])) #empty{padding:6px 0 11px;font-size:13px}
        :host(:not([folded])) form{border-top:1px solid #cfddd6;margin:8px 0}
      }
      :host([folded]) aside{border-bottom:1px solid #c5d9d1;display:flex;justify-content:flex-end}
      :host([folded]) header{gap:14px}
      :host([folded]) #all{font:inherit;color:var(--ael-green)}
      @media(max-width:1239px){
        aside{border-bottom:1px solid #c1d3cb;padding:7px 0;display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:19px;align-items:center}
        header{display:contents}
        #all{grid-area:1/1/2/2;font-size:15px}
        #posts,#empty{grid-area:1/2/2/3}
        #write{grid-area:1/3/2/4;margin-right:38px;justify-self:end}
        #toggle{grid-area:1/3/2/4;justify-self:end}
        #posts{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
        article{border-top:0;padding:0 0 0 14px;border-left:1px solid #cadbd3;font-size:13px}
        .snippet{margin-top:1px;white-space:nowrap;text-overflow:ellipsis;display:block}
        #empty{font-size:13px}
        form{grid-column:1/-1;width:min(100%,560px);justify-self:center}
        #status{grid-column:1/-1}
        :host([folded]) header{display:flex;min-height:30px}
        :host([folded]) #write{margin:0}
      }
      @media(max-width:740px){
        aside{display:block;padding:3px 0 8px}
        header{display:flex;min-height:34px;gap:11px}
        #write{margin:0}#all .talk{width:17px;height:17px}
        #posts{display:grid;grid-template-columns:minmax(0,1fr);gap:3px}
        article{display:flex;align-items:baseline;gap:9px;line-height:20px;border:0;padding:0}
        .meta{display:contents}.meta span{display:none}bdi{max-width:25%;flex:none}
        .snippet{min-width:0;margin:0}
        input,textarea{font-size:16px}
        :host([folded]) aside{justify-content:stretch}
        :host([folded]) header{flex:1}
      }
    </style>
    <aside>
      <header>
        <a id="all" target="_blank" rel="noopener noreferrer">
          <svg class="talk" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.6"/></svg>
          <span id="label"></span>
          <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12l8-8M5 4h7v7"/></svg>
        </a>
        <button id="write" type="button" aria-controls="compose"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 13l10-10q1-1 2 0l2 2q1 1 0 2L7 17l-5 1zM12 4l4 4"/></svg><span></span></button>
        <button id="toggle" type="button" aria-controls="posts empty compose"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 13 6-6 6 6"/></svg></button>
      </header>
      <div id="posts"></div><p id="empty"></p>
      <form id="compose" autocomplete="off" hidden>
        <label for="draft" id="subject"></label>
        <textarea id="draft" rows="3" required dir="auto" aria-describedby="privacy"></textarea>
        <input id="name" type="text" dir="auto">
        <p id="privacy"></p>
        <div class="controls"><button type="button" id="cancel"></button><button id="submit" type="submit"></button></div>
      </form>
      <p id="status" role="status"></p>
    </aside>`;
  const draft=get("draft"),name=get("name"),toggle=get("toggle"),write=get("write");
  const drafts=new Map();
  function showPosts(){
    const visible=!writing&&!folded;
    get("posts").hidden=!visible||!items?.length;
    get("empty").hidden=!visible||!!items?.length;
    get("empty").textContent=failed?t("暂时读不到留言。","Posts unavailable."):
      !items?t("正在读取留言…","Loading posts…"):t("还没有留言。聊聊这局？","No posts yet. How was your game?");
    const parts=[];
    for(const item of items||[]){
      const article=document.createElement("article"),meta=document.createElement("div");
      const author=document.createElement("bdi"),category=document.createElement("span"),text=document.createElement("p");
      author.textContent=item.name.trim()||t("匿名","Anonymous");
      category.textContent=game(item.topic);
      meta.className="meta";meta.append(author,category);
      text.className="snippet";text.dir="auto";text.textContent=item.body.replace(/\s+/gu," ").trim();
      article.append(meta,text);parts.push(article);
    }
    get("posts").replaceChildren(...parts);
  }
  function controls(){
    const notices={
      sent:t("已发布","Posted"),temporary:t("已发布。关闭后可能无法撤回。","Posted. Removal may be unavailable after you leave."),
      long:t("内容太长，请分开发送。","Split this into shorter posts."),
      invalid:t("昵称最多 40 个字符。","Use up to 40 characters for your name."),
      retry:t("未确认发布，请重试。","Could not confirm. Please retry.")
    };
    get("status").textContent=folded?"":notices[notice]||"";
    get("status").dataset.error=String(["long","invalid","retry"].includes(notice));
    get("submit").textContent=sending?t("发布中…","Posting…"):t("发布","Post");
    get("submit").disabled=sending||!draft.value.trim();
    toggle.disabled=get("cancel").disabled=draft.disabled=name.disabled=sending;
  }
  function render(){
    if(!active)return;
    html.classList.toggle("ael-mini-folded",folded);
    host.toggleAttribute("folded",folded);
    root.querySelector("aside").setAttribute("aria-label",t("游戏留言板","In-game feedback"));
    get("label").textContent=t("留言板","Feedback");
    get("all").href=AelSite.url("/feedback/?topic=")+encodeURIComponent(topic);
    get("all").title=t("在新标签页查看全部留言","Read all posts in a new tab");
    toggle.setAttribute("aria-expanded",String(!folded));
    toggle.title=folded?t("展开留言板","Show feedback"):t("收起留言板","Collapse feedback");
    toggle.setAttribute("aria-label",toggle.title);
    write.querySelector("span").textContent=draft.value.trim()?t("继续写","Resume"):t("写留言","Write");
    write.hidden=writing;
    write.setAttribute("aria-expanded",String(writing));
    get("compose").hidden=!writing;
    get("cancel").textContent=t("取消","Cancel");
    get("subject").textContent=t("关于","About")+" · "+game(topic);
    draft.placeholder=t("这局玩得怎么样？","How was this game?");
    name.placeholder=t("昵称（选填）","Name (optional)");
    name.setAttribute("aria-label",name.placeholder);
    get("privacy").textContent=t("公开留言，留空昵称可匿名。","Public post. Leave your name blank to post anonymously.");
    controls();showPosts();
  }
  async function refresh(){
    if(!active||writing||folded||document.hidden)return;
    const id=++sequence;
    try{
      const data=await api("preview");
      if(id!==sequence)return;
      items=data.items.slice(0,2);failed=false;
    }catch{
      if(id!==sequence)return;
      items=null;failed=true;
    }
    showPosts();
  }
  function display(hide,compose=false){
    folded=hide;writing=compose;notice="";
    try{sessionStorage.setItem(key,hide?"1":"0")}catch{}
    render();
    if(writing)draft.focus();
    else if(!hide)refresh();
  }
  toggle.onclick=()=>display(!folded);
  write.onclick=()=>display(false,true);
  get("cancel").onclick=()=>{display(false);write.focus({preventScroll:true})};
  for(const f of [draft,name])f.addEventListener("input",()=>{notice="";controls()});
  // Do not push any keyboard, submit or click events through to game listeners.
  for(const key of ["click","keydown","keyup","input","change"])root.addEventListener(key,e=>e.stopPropagation());
  get("compose").onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();
    if(sending||!draft.value.trim())return;
    const data={name:name.value.trim(),body:draft.value.trim(),topic};
    if([...data.name].length>40){notice="invalid";controls();name.focus();return}
    sending=true;notice="";controls();
    try{
      const {item,persisted}=await publish(data);
      ++sequence;
      failed=false;
      items=[item,...(items||[]).filter(r=>r.id!==item.id)].slice(0,2);
      drafts.delete(data.topic);
      if(data.topic===topic){
        draft.value="";writing=false;notice=persisted?"sent":"temporary";
      }
    }catch(err){
      if(data.topic===topic)notice=err.status===413?"long":"retry";
    }finally{
      sending=false;render();
      if(!writing)write.focus({preventScroll:true});
    }
  };
  window.addEventListener("ael:feedback-context",event=>{
    const ctx=event.detail;
    const next=labels.has(ctx.topic)?ctx.topic:"general";
    const reload=!active||topic!==next;
    if(draftTopic!==next){
      if(draftTopic&&draft.value)drafts.set(draftTopic,draft.value);
      else drafts.delete(draftTopic);
      draftTopic=next;
      draft.value=drafts.get(next)||"";
      topic=next;notice="";writing=false;
    }
    en=ctx.language==="en";active=ctx.enabled;
    html.classList.toggle("ael-with-mini",active);
    if(!active){
      html.classList.remove("ael-mini-folded");
      host.remove();clearInterval(timer);timer=null;++sequence;return;
    }
    if(!host.isConnected){
      const anchor=document.querySelector("body > .factory-rail, body > #root");
      if(!anchor)return;
      anchor.before(host);
    }
    render();
    if(reload)refresh();
    if(!timer)timer=setInterval(refresh,60000);
  });
  window.addEventListener("storage",e=>{if(e.key?.startsWith(scopedKey))refresh()});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh()});
})();
