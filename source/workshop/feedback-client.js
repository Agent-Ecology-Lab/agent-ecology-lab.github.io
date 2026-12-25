// Share publication and withdrawal capabilities between the board and in-game previews.
(() => {
  "use strict";
  const scopedKey="ael-feedback-v1:";
  const memory=new Map();
  function tokenFor(id){
    try{return localStorage.getItem(scopedKey+id)||memory.get(id)}catch{return memory.get(id)}
  }
  function store(id,token){
    memory.set(id,token);
    try{localStorage.setItem(scopedKey+id,token);return true}catch{return false}
  }
  function forget(id){
    memory.delete(id);
    try{localStorage.removeItem(scopedKey+id)}catch{}
  }
  const newToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
  async function api(path,payload){
    const init={cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)};
    if(payload){
      init.method="POST";init.headers={"Content-Type":"application/json"};
      init.body=JSON.stringify(payload);
    }
    const response=await fetch(AelSite.apiOrigin+"/feedback/api/"+path,init);
    if(!response.ok)throw Object.assign(new Error("feedback"),{status:response.status});
    return response.json();
  }
  function writer(){
    let pending=null;
    return async(data)=>{
      // Preserve this submission's random token on uncertain responses. A second
      // intentional post gets its own token even if the message is identical.
      const signature=JSON.stringify(data);
      if(pending?.signature!==signature)pending={signature,token:newToken()};
      const payload={...data,token:pending.token};
      if(new TextEncoder().encode(JSON.stringify(payload)).length>65536){
        throw Object.assign(new Error("size"),{status:413});
      }
      try{
        const {item}=await api("messages",payload);
        const persisted=store(item.id,payload.token);
        pending=null;
        return {item,persisted};
      }catch(e){
        if(e.status===409)pending=null;
        throw e;
      }
    };
  }
  window.AelFeedback=Object.freeze({api,tokenFor,forget,writer,scopedKey});
})();
