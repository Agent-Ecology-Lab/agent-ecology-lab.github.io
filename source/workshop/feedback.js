// The board has its own API. No roster, seat, player, or leaderboard data is needed.
(() => {
  "use strict";
  const get=id=>document.getElementById(id);
  const topic=get("topic"), filter=get("filter"), message=get("message"), name=get("nickname");
  const send=get("send"), list=get("messages");
  const words={
    title:["留言板","Feedback"],
    subtitle:["发现了问题，或者有想玩的新游戏？在这里告诉我们。","Report a problem, suggest a new game or tell us how your last round went."],
    write:["写留言","Leave a message"], nickname:["昵称","Nickname"], optional:["选填","Optional"],
    topic:["关于","Topic"],message:["留言内容","Message"],send:["发布留言","Post message"],
    privacy:["留言对所有人可见，请勿填写个人隐私或账号信息。","Posts are public. Leave out private or account information."],
    latest:["最新留言","Latest posts"],more:["查看更多","Show more"],home:["返回游戏首页 ↑","Back to games ↑"],
    general:["全站反馈","General"],all:["全部话题","All topics"],anonymous:["匿名","Anonymous"],
    placeholder:["分享你的体验、建议或遇到的问题…","Share an idea or describe what happened…"],
    refresh:["刷新留言","Refresh posts"],filter:["筛选话题","Filter by topic"],
    empty:["还没有留言","No messages yet"],first:["欢迎留下第一条反馈。","Be the first to leave a message."],
    none:["这个话题还没有留言","No posts on this topic"],switch:["可以切换到「全部话题」查看其他反馈。","Select All topics to see the other posts."],
    sending:["发布中…","Posting…"],success:["已发布。","Posted."],loading:["正在读取留言…","Loading posts…"],
    readError:["暂时无法载入留言，请点击刷新重试。","Could not load posts. Try refreshing."],
    retry:["暂未确认是否发出。草稿已保留，可以重试。","Could not confirm the post. Your draft is safe to retry."],
    savedHere:["已发布。此浏览器关闭后可能无法撤回。","Posted. You might lose access to undo after closing this browser."],
    remove:["撤回","Remove"],ask:["撤回这条留言？","Remove this post?"],cancel:["取消","Cancel"],confirm:["确认撤回","Remove post"],
    removed:["留言已撤回。","Post removed."],removeError:["未能撤回，请刷新后重试。","Could not remove this post. Refresh and try again."],
    invalidName:["昵称最多 40 个字符。","Use up to 40 characters for your nickname."],
    tooLong:["这条留言太长，请分成几条发布。","This message is too long. Split it into separate posts."],
    bodyRequired:["请先填写留言。","Write a message first."],own:["你的留言","Your post"]
  };
  const labels=new Map([["general",words.general], ...games.map(g=>[g.id,g.name])]);
  let en=document.documentElement.lang==="en";
  const word=pair=>pair[+en];
  const t=key=>word(words[key]);
  const hint=new URLSearchParams(location.search).get("topic");
  const {api,tokenFor,forget,writer,scopedKey}=window.AelFeedback;
  const publish=writer();
  let rows=[],total=null,cursor=null,loading=false,failed=false,sending=false;
  let sequence=0,confirmId=null,removing=false,noticeKey="",error=false;
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!==undefined)n.textContent=text;
    return n;
  };
  const notice=(key="",bad=false)=>{
    noticeKey=key; error=bad;
    get("notice").className=bad?"error":"";
    get("notice").textContent=key?t(key):"";
  };
  function options(select,isFilter){
    const current=select.value;
    select.replaceChildren();
    if(isFilter)select.add(new Option(t("all"),""));
    for(const [id,label] of labels)select.add(new Option(word(label),id));
    if(current)select.value=current;
    else if(!isFilter && labels.has(hint))select.value=hint;
  }
  function button(text,key,id){
    const node=el("button","",text);
    node.type="button";node.dataset[key]=String(id);
    return node;
  }
  function post(row){
    const article=el("article");
    const meta=el("div","meta");
    const author=el("bdi","author",row.name.trim()||t("anonymous"));
    const subject=el("span","subject",word(labels.get(row.topic)||words.general));
    const when=new Date(row.created_at);
    const date=el("time","",when.toLocaleString(en?"en-GB":"zh-CN",{year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}));
    date.dateTime=row.created_at;
    meta.append(author,subject,date);
    const body=el("p","note",row.body);
    body.dir="auto";
    article.append(meta,body);
    if(tokenFor(row.id)){
      const tools=el("div","remove-row");
      if(confirmId===row.id){
        tools.append(el("span","",t("ask")),button(t("cancel"),"cancel",row.id),button(t("confirm"),"confirm",row.id));
      }else{
        tools.append(el("span","",t("own")),button(t("remove"),"remove",row.id));
      }
      for(const b of tools.querySelectorAll("button"))b.disabled=removing;
      article.append(tools);
    }
    return article;
  }
  function controls(){
    send.disabled=sending||!message.value.trim();
    send.querySelector("span").textContent=t(sending?"sending":"send");
    get("refresh").disabled=loading;
    get("more").disabled=loading;
    get("more").hidden=!cursor;
    const status=get("load-status");
    status.textContent=failed?t("readError"):loading&&!rows.length?t("loading"):"";
    status.className=failed?"error":"";
  }
  function draw(){
    get("count").textContent=total===null?"":String(total);
    list.replaceChildren(...rows.map(post));
    get("empty").hidden=loading||failed||rows.length>0;
    get("empty-title").textContent=t(filter.value?"none":"empty");
    get("empty-text").textContent=t(filter.value?"switch":"first");
    controls();
  }
  function localize(){
    document.title=t("title")+" · Agent Workshop · Agent Ecology Lab";
    document.querySelectorAll("[data-i]").forEach(n=>{n.textContent=t(n.dataset.i)});
    options(topic,false);options(filter,true);
    name.placeholder=t("anonymous");message.placeholder=t("placeholder");
    filter.setAttribute("aria-label",t("filter"));
    get("refresh").setAttribute("aria-label",t("refresh"));get("refresh").title=t("refresh");
    notice(noticeKey,error);draw();
  }
  async function load(more=false,reset=false){
    const seq=++sequence;
    if(reset){rows=[];cursor=null;total=null}
    const query=new URLSearchParams();
    if(filter.value)query.set("topic",filter.value);
    if(more && cursor)query.set("before",String(cursor));
    failed=false; loading=true;
    if(reset)draw();else controls();
    try{
      const result=await api("messages"+(query.size?"?"+query:""));
      if(seq!==sequence)return;
      rows=more?rows.concat(result.items):result.items;
      total=result.total;cursor=result.next_before;
      confirmId=null;
    }catch{
      if(seq===sequence)failed=true;
    }finally{
      if(seq===sequence){loading=false;draw()}
    }
  }
  get("form").addEventListener("submit",async e=>{
    e.preventDefault();
    if(sending)return;
    if(!message.value.trim()){notice("bodyRequired",true);message.focus();return}
    const data={name:name.value.trim(),topic:topic.value,body:message.value.trim()};
    if(Array.from(data.name).length>40){notice("invalidName",true);name.focus();return}
    sending=true;controls();notice();
    name.disabled=message.disabled=topic.disabled=true;
    try{
      const {persisted}=await publish(data);
      message.value="";
      notice(persisted?"success":"savedHere");
      if(filter.value&&filter.value!==data.topic)filter.value="";
      load(false,true);
    }catch(e){
      notice(e.status===413?"tooLong":"retry",true);
    }finally{
      sending=false;
      name.disabled=message.disabled=topic.disabled=false;
      controls();
    }
  });
  list.addEventListener("click",async event=>{
    const active=event.target.closest("button");
    if(!active||removing)return;
    const {remove,cancel,confirm}=active.dataset;
    if(remove||cancel){
      confirmId=remove?Number(remove):null;
      draw();
      list.querySelector(remove?'[data-cancel="'+remove+'"]':'[data-remove="'+cancel+'"]')?.focus({preventScroll:true});
    }else if(confirm&&Number(confirm)===confirmId){
      const id=confirmId,token=tokenFor(id);
      if(!token){notice("removeError",true);return}
      removing=true;draw();
      try{
        await api("remove",{id,token});
        forget(id);
        rows=rows.filter(item=>item.id!==id);
        if(total>0)total--;
        notice("removed");
        if(!rows.length)load(false,true);
      }catch(e){
        if(e.status===404){forget(id);load(false,true)}
        notice("removeError",true);
      }finally{
        removing=false;confirmId=null;draw();
      }
    }
  });
  for(const field of [message,name,topic])field.addEventListener("input",()=>{notice();controls()});
  filter.onchange=()=>load(false,true);
  get("more").onclick=()=>load(true);
  get("refresh").onclick=()=>load();
  window.addEventListener("ael:language",event=>{en=event.detail==="en";localize()});
  window.addEventListener("pageshow",event=>{if(event.persisted)load()});
  window.addEventListener("storage",e=>{
    if(e.key?.startsWith(scopedKey) && !removing && !confirmId)load();
  });
  localize();
  load(false,true);
})();
