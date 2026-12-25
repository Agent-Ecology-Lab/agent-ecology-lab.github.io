/*
 * Agent Ecology Lab — Hero particle field
 * Put <script src="./ael-particles.js" defer></script> directly inside the hero.
 * Alternatively, use data-target="#your-hero" on a deferred script.
 * data-ael-clear on a child reserves extra empty space around that element.
 * Toggle data-ael-paused on the host to connect an existing pause control.
 */
(() => {
  'use strict';
  const tag = document.currentScript;
  if (!tag) return;
  const hero = tag.dataset.target ? document.querySelector(tag.dataset.target) : tag.parentElement;
  if (!hero || [document.head, document.body, document.documentElement].includes(hero)) {
    console.warn('AEL: place the script immediately inside the hero or set data-target.');
    return;
  }
  if (hero.querySelector(':scope > canvas[data-ael-field]')) return;
  const layer = document.createElement('canvas');
  const ctx = layer.getContext('2d');
  if (!ctx) return;
  const original = { position: hero.style.position, isolation: hero.style.isolation };
  const positioned = getComputedStyle(hero).position === 'static';
  if (positioned) hero.style.position = 'relative';
  hero.style.isolation = 'isolate';
  layer.dataset.aelField = '';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;max-height:none;pointer-events:none;user-select:none;z-index:-1;border-radius:inherit;background:transparent';
  hero.prepend(layer);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = '#00675B';
  const limit = (v, a, b) => Math.max(a, Math.min(b, v));
  const intensity = limit(Number(tag.dataset.intensity) || 1, .25, 2);
  const speed = limit(Number(tag.dataset.speed) || 1, .2, 2);
  const guard = 'h1,h2,p,button,a,[role="button"],[data-ael-clear]';
  // Alternating triangles along sparse ribbons. The centre is empty by design.
  const strands = [
    [[-37,15],[45,24],[-6,82],[53,110],[-18,138],[29,172],[-55,221]],
    [[-68,323],[2,355],[-44,391],[43,396],[-8,436],[34,459],[-32,528],[17,529],[-27,619],[55,614],[26,658],[121,647],[158,691],[202,626],[272,669],[280,699],[372,626],[355,685],[431,692],[461,657],[518,651],[556,696],[625,682],[659,677],[738,700]],
    [[-18,683],[26,658],[17,529],[55,614],[121,647],[202,626],[272,669],[355,685],[461,657],[518,651],[625,682]],
    [[1428,43],[1497,12],[1541,77],[1556,29],[1623,58],[1652,7],[1709,87],[1666,148],[1581,114],[1647,197],[1612,237],[1576,226],[1637,272],[1663,315],[1596,365],[1672,374],[1644,458],[1700,471],[1619,493],[1695,544],[1612,565],[1666,599],[1617,644],[1674,681],[1550,693],[1502,659],[1433,691]],
    [[1432,45],[1541,77],[1497,12],[1623,58],[1556,29],[1652,7]],
    [[1553,92],[1623,58],[1581,114],[1666,148],[1612,237],[1576,226],[1598,309],[1637,272],[1596,365],[1644,458],[1619,493],[1582,509]],
    [[1410,694],[1502,659],[1550,693],[1617,644],[1666,599],[1714,659]]
  ];
  // Share vertices where paths meet. Avoid double-stroking the same edge.
  const nodes=[], segments=[], known=new Map(), drawn=new Set();
  for (const chain of strands) {
    const ids=chain.map(([x,y])=>{
      const key=x+','+y;
      if (!known.has(key)) {
        const n=nodes.length;
        known.set(key,n);
        const taper=x<800 ? limit((760-x)/480,.08,1) : limit((x-1370)/230,.12,1);
        nodes.push({x,y,phase:n*2.39996323,depth:.5+.5*Math.sin(n*4.27+1.1),taper});
      }
      return known.get(key);
    });
    for (let i=1;i<ids.length;i++) for (let j=1;j<=2&&j<=i;j++) {
      const a=ids[i-j],b=ids[i],key=Math.min(a,b)+'/'+Math.max(a,b);
      const length=Math.hypot(nodes[a].x-nodes[b].x,nodes[a].y-nodes[b].y);
      if (!drawn.has(key)&&length>17&&length<156) {
        segments.push([a,b,length]);drawn.add(key);
      }
    }
  }
  let W=0,H=0,ratio=1,narrow=false,holes=[],time=0,prev=0,frame=0,visible=true,disposed=false;
  function render() {
    const t=time*speed;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,W+1,H+1);
    const s=Math.min(W/1672,H/712);
    const pos=nodes.map(({x,y,phase,depth,taper})=>{
      const z=.5+.5*Math.sin(phase+t*.115);
      const front=.57*depth+.43*z;
      const dx=(8+8*front)*Math.sin(phase+t*.155)+5*Math.sin(y*.012+t*.115);
      const dy=(6+5*front)*Math.cos(phase*.81+t*.19)+2*Math.cos(x*.01+t*.21);
      const u=(x+dx)/1672, v=(y+dy)/712;
      // Keep the triangles open when the host is tall and narrow.
      const stretch=narrow ? limit(1.6*H/W,1,1.72) : 1;
      const px=W*(x<800 ? u*stretch : 1-(1-u)*stretch);
      const py=H*(narrow && H>W ? (y<350 ? v*.76 : 1-(1-v)*.76) : v);
      const mobile=narrow ? ((y>600||y<158) ? .82 : .32) : 1;
      return {x:px,y:py,front,k:taper*mobile};
    });
    ctx.lineCap='round';ctx.strokeStyle=ctx.fillStyle=ink;
    ctx.globalCompositeOperation='source-over';
    for (const [a,b,len] of segments) {
      const p=pos[a],q=pos[b],f=(p.front+q.front)/2;
      const k=Math.min(p.k,q.k);
      if(narrow&&k<.4)continue;
      const lengthFactor=limit((183-len)/65,.45,1);
      ctx.globalAlpha=limit((.056+.058*f)*k*intensity*lengthFactor,0,.22);
      ctx.lineWidth=limit((.74+.48*f)*Math.sqrt(s),.7,1.3);
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
    }
    for(const p of pos) {
      if(narrow&&p.k<.4)continue;
      const radius=(.78+.94*p.front)*limit(Math.sqrt(s),.70,1.35);
      ctx.globalAlpha=limit((.17+.29*p.front)*p.k*intensity,0,.66);
      ctx.beginPath();ctx.arc(p.x,p.y,radius,0,2*Math.PI);ctx.fill();
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='destination-out';
    ctx.fillStyle='#000';
    for(const [x,y,w,h] of holes)ctx.fillRect(x,y,w,h);
    ctx.globalCompositeOperation='source-over';
  }
  function resize(){
    if(disposed)return;
    const bounds=layer.getBoundingClientRect();
    W=layer.clientWidth;H=layer.clientHeight;
    if(!W||!H||!bounds.width||!bounds.height)return;
    narrow=W<720;
    ratio=limit(window.devicePixelRatio||1,1,2);
    layer.width=Math.round(W*ratio);layer.height=Math.round(H*ratio);
    const kx=W/bounds.width,ky=H/bounds.height;
    const pad=narrow?5:10;
    holes=Array.from(hero.querySelectorAll(guard),el=>{
      const r=el.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      return [(r.left-bounds.left)*kx-pad,(r.top-bounds.top)*ky-pad,r.width*kx+pad*2,r.height*ky+pad*2];
    }).filter(Boolean);
    render();
  }
  const active=()=>!disposed&&visible&&!document.hidden&&!reduce.matches&&!hero.hasAttribute('data-ael-paused');
  function tick(now){
    if(!layer.isConnected){remove();return}
    if(!active()){frame=0;return}
    if(!prev||now-prev>=1000/24){
      if(prev)time+=Math.min(.10,(now-prev)/1000);
      prev=now;
      if(W&&H)render();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    if(disposed)return;
    if(frame)cancelAnimationFrame(frame);
    frame=0;prev=0;if(active())frame=requestAnimationFrame(tick);
  }
  const sizing=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  const viewport=typeof IntersectionObserver==='function'?new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;sync();
  }):null;
  const state=new MutationObserver(sync);
  function remove(){
    disposed=true;cancelAnimationFrame(frame);state.disconnect();
    sizing?.disconnect();viewport?.disconnect();window.removeEventListener('resize',resize);
    document.removeEventListener('visibilitychange',sync);
    reduce.removeEventListener?.('change',sync);
    hero.removeEventListener('ael:destroy',remove);hero.removeEventListener('ael:resize',resize);
    layer.remove();
    if(positioned&&hero.style.position==='relative')hero.style.position=original.position;
    if(hero.style.isolation==='isolate')hero.style.isolation=original.isolation;
  }
  sizing?.observe(hero);
  for (const el of hero.querySelectorAll(guard))sizing?.observe(el);
  viewport?.observe(hero);
  state.observe(hero,{attributes:true,attributeFilter:['data-ael-paused']});
  hero.addEventListener('ael:destroy',remove);hero.addEventListener('ael:resize',resize);
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);
  reduce.addEventListener?.('change',sync);
  document.fonts?.ready.then(resize);
  resize();sync();
})();
