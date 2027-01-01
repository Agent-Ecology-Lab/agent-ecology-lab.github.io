// Shared, prefix-aware navigation. Game pages remain usable on their own ports.
(() => {
  "use strict";
  const html=document.documentElement;
  const base=html.dataset.workshopBase||"/";
  const apiOrigin=html.dataset.apiOrigin||"";
  const url=value=>value.startsWith("/")&&!value.startsWith("//")?base+value.slice(1):value;
  const page=()=>location.pathname.startsWith(base)?"/"+location.pathname.slice(base.length):location.pathname;
  window.AelSite=Object.freeze({url,page,apiOrigin});
  const path=page(), home=path==="/"||path==="/index.html";
  if(home && window.AEL_TARGETS?.unified!==true)return;
  if(home && /^#preview(?:\/|$)/.test(location.hash)){
    location.replace(url("/glee/")+location.search+location.hash);
    return;
  }
  html.classList.add("ael-unified");
  const query=new URLSearchParams(location.search);
  let lang=query.get("lang");
  if(!["zh","en"].includes(lang)){
    try{lang=localStorage.getItem("ael-lang-v1")||localStorage.getItem("glee_ui_lang_v1")}catch{}
  }
  let busy=false;
  const writeLanguage=value=>{
    lang=value==="en"?"en":"zh";
    html.lang=lang==="en"?"en":"zh-CN";
    try{localStorage.setItem("ael-lang-v1",lang)}catch{}
  };
  writeLanguage(lang);
  const t=(zh,en)=>lang==="en"?en:zh;
  const warn=e=>{e.preventDefault();e.returnValue=true};
  window.addEventListener("ael:busy",e=>{
    busy=e.detail===true;
    if(busy)window.addEventListener("beforeunload",warn);
    else window.removeEventListener("beforeunload",warn);
  });

  function mount(){
    const bar=document.createElement("ael-navigation");
    const shadow=bar.attachShadow({mode:"open"});
    function render(){
      const path=page(), query=new URLSearchParams(location.search);
      const view=query.get("view");
      const current=path==="/feedback/"?"feedback":
        path==="/rankings/" || (path==="/glee/" && view==="ranking")?"rankings":
        path==="/me/" || (path==="/glee/" && ["recorded","replay"].includes(view))?"me":"games";
      // Only carry the topic, never a game ID, room invitation or player credential.
      // Moonbay keeps its selected GLEE family in game, even during market practice.
      const market=path==="/glee/" && !query.has("view") && !query.has("tab") &&
        !query.has("pilot") && query.get("admin")!=="1" && !location.hash.startsWith("#preview") &&
        (!query.has("game") || query.get("play")==="market");
      const topic=path==="/bell/"?"bell":market?"moonbay":
        path==="/scml/"?(html.dataset.aelFamily==="bakery"?"bakery":"factory"):
        path==="/glee/"||path==="/rankings/"?new Map([
          ["negotiation","car"],["bargaining","split"],["persuasion","trust"],["factory","factory"],["bell","bell"]
        ]).get(view==="resume" ? html.dataset.aelFamily : query.get("game")):null;
      const gamePage=path==="/bell/"||path==="/scml/"||
        (path==="/glee/" && (!view||view==="resume") && !query.has("pilot") && !location.hash.startsWith("#preview"));
      window.dispatchEvent(new CustomEvent("ael:feedback-context",{
        detail:{enabled:gamePage,topic:topic||"general",language:lang}
      }));
      const labHome="https://agent-ecology-lab.github.io/"+(lang==="zh"?"zh/":"");
      const item=(key,route,zh,en)=>'<a id="'+key+'" href="'+url(route)+'"'+(current===key?' aria-current="page"':'')+'>'+t(zh,en)+'</a>';
      shadow.innerHTML=`
      <style>
        :host{display:block;color:var(--ael-ink);background:var(--ael-paper);font:400 13.5px/1.5 var(--ael-sans);-webkit-font-smoothing:antialiased}
        header,.brand,nav,.identity,.tools{display:flex;align-items:center}
        header{width:var(--ael-game-span,var(--ael-content));margin:auto;min-height:60px;gap:clamp(17px,1.85vw,28px);border-bottom:1px solid #b3c9c3}
        a,button{background:none;color:inherit;text-decoration:none;cursor:pointer;font:inherit;border:0;padding:0;white-space:nowrap}
        a:focus-visible,button:focus-visible{outline:2px solid var(--ael-green);outline-offset:2px}
        .brand{margin-right:auto;font-size:17px}
        .identity{gap:8px;letter-spacing:-.034em;min-height:42px}
        .identity img{transition:transform .55s ease}
        .identity:hover img{transform:rotate(120deg)}
        #workshop{padding:10px 0;display:flex;align-items:center;color:var(--ael-green)}
        #workshop:before,#lang:before{content:"";height:1em;width:1px;background:#b4ccc5}
        #workshop:before{margin:0 15px}
        .brand i{font:italic 400 1.03em/1.2 var(--ael-serif);letter-spacing:-.025em}
        nav{gap:clamp(17px,1.85vw,28px);align-self:stretch}
        nav a,.tools a,#lang{display:flex;align-items:center;position:relative;min-height:38px;letter-spacing:.005em}
        nav a{height:100%}
        [aria-current],a:hover,button:hover{color:var(--ael-green)}
        [aria-current]:after{content:"";position:absolute;bottom:-1px;left:0;width:100%;height:2px;background:var(--ael-green)}
        #lang:before{margin:0 clamp(14px,1.45vw,22px)}
        #lang{font-size:13px}
        @media(max-width:1040px){
          header{gap:17px;min-height:56px}
          .brand{font-size:16px}
          .identity img{width:25px;height:25px}
          #workshop:before{margin:0 11px}
          nav,.tools{font-size:13px}
        }
        @media(max-width:880px){
          header{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0;padding-top:4px}
          nav{grid-column:1/-1;grid-row:2;gap:clamp(14px,5vw,39px)}
          nav a{padding:0;min-height:37px}
          .tools{grid-column:2;grid-row:1}
          #lang:before{margin:0 12px}
        }
        @media(max-width:540px){
          .brand{font-size:15px}
          .identity{gap:6px}
          .identity img{width:23px;height:23px}
          #workshop:before{margin:0 10px}
          nav{justify-content:space-between;gap:4px}
          .tools,#lang{font-size:12.5px}
          #lang:before{margin:0 10px}
        }
        @media(max-width:389px){
          .brand{font-size:14px}
          .identity img{width:21px;height:21px}
          #lang:before,#workshop:before{margin:0 8px}
          nav{font-size:12px}
        }
        @media(max-width:359px){
          .brand{font-size:13.5px}
          .identity{gap:4px}
          .identity img{width:20px;height:20px}
          #workshop:before,#lang:before{margin:0 6px}
          .tools,#lang{font-size:12px}
          nav{overflow-x:auto;scrollbar-width:none;gap:7px}
          nav a[aria-current]:after{bottom:0}
        }
        @media(prefers-reduced-motion:reduce){.identity img{transition:none}}
      </style>
      <header>
        <div class="brand">
          <a class="identity" href="${labHome}" rel="noreferrer"><img src="${url("/mark.svg")}" width="27" height="27" alt="">Agent Ecology Lab</a>
          <a id="workshop" href="${url("/")}"><i>Workshop</i></a>
        </div>
        <nav aria-label="${t("游戏平台","Workshop")}">
          ${item("games","/","游戏","Games")}
          ${item("rankings","/rankings/","排行榜","Rankings")}
          ${item("me","/me/","我的对局","My games")}
          ${item("feedback","/feedback/"+(topic?"?topic="+topic:""),"留言板","Feedback")}
          ${item("guide","/?guide=1","参赛指南","Compete")}
        </nav>
        <div class="tools">
          <a id="lab" href="${labHome}" rel="noreferrer">${t("实验室","Lab")}</a>
          <button id="lang" type="button" aria-label="${t("Switch to English","切换至中文")}">${t("EN","中文")}</button>
        </div>
      </header>`;
      shadow.getElementById("lang").onclick=()=>{
        writeLanguage(lang==="en"?"zh":"en");
        const query = new URLSearchParams(location.search);
        if(query.has("lang")||home){
          query.set("lang",lang);
          history.replaceState(history.state,"",location.pathname+"?"+query+location.hash);
        }
        window.dispatchEvent(new CustomEvent("ael:language",{detail:lang}));
        render();
        shadow.getElementById("lang").focus({preventScroll:true});
      };
      if(home){
        shadow.getElementById("guide").onclick=e=>{e.preventDefault();window.dispatchEvent(new Event("ael:guide"))};
        shadow.getElementById("games").onclick=e=>{e.preventDefault();window.dispatchEvent(new Event("ael:home"))};
      }
    }
    shadow.addEventListener("click",e=>{
      const link=e.target.closest("a");
      // Keep the live desk in its tab when the player looks elsewhere.
      if(busy && link && link.target!=="_blank" && !e.defaultPrevented && !e.metaKey && !e.ctrlKey){
        e.preventDefault();
        window.open(link.href,"_blank","noopener,noreferrer");
      }
    });
    render();
    window.addEventListener("ael:view",render);
    if(home)window.addEventListener("popstate",()=>{
      const next=new URLSearchParams(location.search).get("lang");
      if(["en","zh"].includes(next)&&next!==lang){
        writeLanguage(next);
        window.dispatchEvent(new CustomEvent("ael:language",{detail:lang}));
        render();
      }
    });
    document.body.prepend(bar);
    const icon=document.querySelector("link[rel=icon]")||document.createElement("link");
    icon.rel="icon";icon.type="image/svg+xml";icon.href=url("/favicon.svg?v=3");document.head.append(icon);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#fbfbf8");
    window.addEventListener("pageshow",event=>{
      if(!event.persisted)return;
      let next;
      try{next=localStorage.getItem("ael-lang-v1")}catch{}
      if(next && next!==lang){
        writeLanguage(next);
        window.dispatchEvent(new CustomEvent("ael:language",{detail:lang}));
        render();
      }
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});
  else mount();
})();
