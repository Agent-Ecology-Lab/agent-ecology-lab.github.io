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
      const topic=path==="/bell/"?"bell":path==="/scml/"?"factory":
        path==="/glee/"||path==="/rankings/"?new Map([
          ["negotiation","car"],["bargaining","split"],["persuasion","trust"],["factory","factory"],["bell","bell"]
        ]).get(view==="resume" ? html.dataset.aelFamily : query.get("game")):null;
      const gamePage=path==="/bell/"||path==="/scml/"||
        (path==="/glee/" && (!view||view==="resume") && !query.has("pilot") && !location.hash.startsWith("#preview"));
      window.dispatchEvent(new CustomEvent("ael:feedback-context",{
        detail:{enabled:gamePage,topic:topic||"general",language:lang}
      }));
      const item=(key,route,zh,en)=>'<a id="'+key+'" href="'+url(route)+'"'+(current===key?' aria-current="page"':'')+'>'+t(zh,en)+'</a>';
      shadow.innerHTML=`
      <style>
        :host{display:block;position:relative;color:var(--ael-ink);background:var(--ael-paper);font:400 16px/1.5 var(--ael-sans);-webkit-font-smoothing:antialiased}
        :host:after{content:"";position:absolute;bottom:0;left:50%;width:var(--ael-game-span,min(90vw,1300px));height:1px;transform:translateX(-50%);background:var(--ael-rule)}
        header,.brand,nav{display:flex;align-items:center}
        header{width:var(--ael-game-span,min(86%,1240px));margin:auto;min-height:clamp(65px,5.25vw,78px);gap:clamp(16px,1.9vw,28px)}
        .brand{gap:10px;margin-right:auto;font-size:clamp(19px,1.6vw,23px);letter-spacing:-.045em;white-space:nowrap}
        .brand img{transition:transform .55s ease}
        .brand:hover img{transform:rotate(120deg)}
        .brand i{color:var(--ael-green);font:italic 400 1em/1.1 var(--ael-serif);letter-spacing:-.048em;padding-left:20px;margin-left:8px;border-left:1px solid var(--ael-rule)}
        nav{gap:clamp(20px,2vw,36px);white-space:nowrap}
        a,button{background:none;color:inherit;text-decoration:none;cursor:pointer;font:inherit;letter-spacing:-.012em;border:0;padding:0}
        nav a,button{position:relative;padding:12px 0}
        a:focus-visible,button:focus-visible{outline:2px solid var(--ael-green);outline-offset:3px}
        [aria-current],a:hover,button:hover{color:var(--ael-green)}
        [aria-current]:after{content:"";position:absolute;bottom:1px;left:0;width:100%;height:2px;background:var(--ael-green)}
        #lang{padding-left:clamp(16px,1.9vw,28px)}
        #lang:before{content:"";position:absolute;width:1px;height:15px;left:0;top:calc(50% - 7px);background:var(--ael-rule)}
        @media(max-width:1230px){header{width:90%;gap:15px}nav{font-size:14px;gap:18px}.brand{font-size:18px}.brand i{padding-left:13px;margin-left:3px}}
        @media(max-width:1010px){header{display:grid;grid-template-columns:1fr auto;gap:0;padding-top:8px}.brand{min-height:43px}nav{grid-row:2;grid-column:1/-1;gap:clamp(18px,4vw,36px);overflow:auto;scrollbar-width:none}#lang{grid-column:2;grid-row:1;font-size:14px;padding:8px 0}#lang:before{display:none}nav a{padding:9px 0 11px}.brand img{width:28px;height:28px}}
        @media(max-width:550px){nav{justify-content:space-between;gap:10px;font-size:14px}.brand{font-size:17px;gap:7px}.brand i{font-size:17px}.brand img{width:25px;height:25px}:host(:lang(en)) nav{font-size:13px}}
        @media(max-width:550px){#lab{display:none}}
        @media(max-width:435px){nav{gap:8px;justify-content:space-between}.brand{font-size:16px}.brand i{font-size:16px;padding-left:10px}}
        @media(max-width:355px){.brand i{font-size:14px;padding-left:7px;margin-left:0}.brand{font-size:14px;gap:6px}nav{font-size:13px}}
        @media(max-width:410px){:host(:lang(en)) nav{font-size:12px;gap:6px}}
        @media(max-width:365px){:host(:lang(en)) nav{font-size:11px;gap:4px;letter-spacing:-.02em}}
        @media(prefers-reduced-motion:reduce){.brand img{transition:none}}
      </style>
      <header>
        <a class="brand" href="${url("/")}"><img src="${url("/mark.svg")}" width="34" height="34" alt="">Agent Ecology Lab<i>Workshop</i></a>
        <nav aria-label="${t("游戏平台","Workshop")}">
          ${item("games","/","游戏","Games")}
          ${item("rankings","/rankings/","排行榜","Rankings")}
          ${item("me","/me/","我的对局","My games")}
          ${item("feedback","/feedback/"+(topic?"?topic="+topic:""),"留言板","Feedback")}
          ${item("guide","/?guide=1","参赛指南","Compete")}
          <a id="lab" href="https://agent-ecology-lab.github.io/${lang==="zh"?"zh/":""}" target="_blank" rel="noopener noreferrer">${t("实验室主页","Lab home")}</a>
        </nav>
        <button id="lang" type="button" aria-label="${t("Switch to English","切换至中文")}">${t("EN","中文")}</button>
      </header>`;
      shadow.getElementById("lang").onclick=()=>{
        writeLanguage(lang==="en"?"zh":"en");
        if(query.has("lang")){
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
    document.body.prepend(bar);
    const icon=document.querySelector("link[rel=icon]")||document.createElement("link");
    icon.rel="icon";icon.href=url("/mark.svg");document.head.append(icon);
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
