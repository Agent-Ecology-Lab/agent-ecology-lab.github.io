// Small decorative studies for the competition catalogue. No document-global IDs.
window.figure = function (id) {
  const ink = '#01443f', green = '#007b62', orange = '#de5008';
  const blue = '#1347eb', purple = '#41188e', amber = '#ba4302';
  const coords = (x, y) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100].join(',');
  const drawing = [];
  function path(d, stroke, width = 0.8, opacity = 1, fill = 'none', extra = '') {
    drawing.push(`<path d="${d}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}" fill="${fill}" ${extra}/>`);
  }
  function line(a, b, ...style) {
    path(`M${a}L${b}`, ...style);
  }
  function dot(x, y, r, color, opacity = 1) {
    drawing.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}" fill="${color}" opacity="${opacity}"/>`);
  }
  function bead(x, y, r, color) {
    dot(x, y, r, color);
    dot(x + .16*r, y + .2*r, .76*r, '#0d0b21', .17);
    dot(x - .21*r, y - .24*r, .56*r, '#fff', .14);
    dot(x - .29*r, y - .36*r, .23*r, '#fff', .49);
  }
  function axes(x, y, right, top, color) {
    path(`M${x},${top+2}V${y}H${right-2}`, color, .78);
    path(`M${x},${top}l-2.85,5.7 2.85,-1.35 2.85,1.35Z M${right},${y}l-5.7,-2.85 1.35,2.85 -1.35,2.85Z`, 'none', 0, 1, color);
  }
  if (id === 'moonbay') {
    // Striped market awning, a crescent and fruit crates.
    const cream='#fff3d8', teal='#197363', ruby='#dd633a';
    path('M15 101H138',ink,1,.5);
    path('M40 18Q28 23 34 33T51 34Q38 34 40 18Z','#d99130',1,1,'#ffcc67');
    path('M113 10v11m-5-5h10M58 8v7m-3-3h6','#db8e28',1.6);
    path('M32 44V99H36V44M113 44V99H117V44',ink,1.5,1,'#bc9956');
    path('M33 73H117V99H33ZM27 69H123V76H27Z',ink,1.65,1,'#f3ca8c');
    path('M40 80H110V95H40Z',teal,1.2,1,teal);
    for(const x of [47,57,67,83,93,103])line([x,83],[x,92],cream,1.4,.42);
    for(const x of [46,57,68,88,99])bead(x,64,5,x<80?ruby:'#f3ae31');
    for(const x of [52,63,94])bead(x,56,5,x<80?'#f08243':'#89b355');
    path('M35 25H115L129 45H21Z',ink,1.5,1,cream);
    for(let i=0;i<7;i++){
      const x=21+108*i/7,r=x+108/7,a=35+80*i/7;
      path('M'+coords(a,25)+'L'+coords(a+80/7,25)+'L'+coords(r,45)+'v3a7.72 7.2 0 0 1 -15.43 0v-3Z',ink,1.15,1,i%2?cream:teal);
    }
    path('M21 45H129',ink,1.4);
    for(const x of [11,132])path('M'+x+' 72q10 3 7 15q-10-1-7-15Zm7 15q-1-13 6-16q4 10-6 16Z',teal,1,1,'#82b99c');
  } else if (id === 'bakery') {
    // A scored loaf, two wheat stems and a few grains of salt.
    const crust='#a95220', flour='#fff2cb', gold='#e4a243';
    for(const [x,y] of [[38,94],[51,88]]){
      const tip=x===38?13:36;
      line([x,y],[tip,y-65],crust,1.4);
      for(let i=0;i<5;i++){
        const a=x+(tip-x)*(.36+i*.15),b=y-65*(.36+i*.15);
        path('M'+coords(a,b)+'q-11-2-12-10q10 0 12 10q-2-10 4-14q4 9-4 14Z',crust,.85,1,gold);
      }
    }
    path('M16 100Q70 104 134 98M43 106H99',blue,1.5,.52);
    path('M36 77C32 52 60 28 89 25C115 19 137 32 138 52Q144 85 108 94Q53 109 36 77Z',crust,2,1,'#e18d38');
    path('M36 74C34 44 66 22 99 24C118 24 130 30 136 45C132 65 111 78 87 82Q47 89 36 74Z','#c0722b',1.1,1,'#f6bd61');
    for(const [x,y] of [[47,52],[66,37],[88,29]]){
      path('M'+coords(x,y)+'q21-2 30 23q-15-14-30-16Z','#ce7429',1.4,1,flour);
    }
    for(const [x,y] of [[93,71],[56,72],[119,52],[110,34],[103,62],[76,76],[111,45]])dot(x,y,1.75,flour);
    path('M61 15h10m-5-5v10m58-5h7m-3.5-3.5v7',blue,1.8,.8);
  } else if (id === 'frontier') {
    // Treasure islands and a sailboat plotting a course.
    const sea='#228980', sand='#f3ca78', red='#d4552b';
    for(const [x,y,w] of [[9,94,36],[57,97,41],[108,93,30],[34,105,44],[91,102,26],[7,78,14],[72,57,15],[11,44,17]])
      path('M'+coords(x,y)+'q6-3 12 0t'+(w-12)+' 0',sea,1.55,.68);
    path('M55 87C107 84 63 45 112 42M78 42Q46 26 28 33',sea,2,.9,'none','stroke-dasharray="3 5"');
    for(const [x,y] of [[25,32],[113,43],[115,80]]){
      path('M'+coords(x-19,y)+'q18-16 38 0q-16 10-38 0Z','#aa722f',1.1,1,sand);
      path('M'+coords(x,y-1)+'q4-8 0-14','#8b6228',2.1);
      path('M'+coords(x,y-14)+'q-11-7-14 4l14-4q-6-10 5-10l-5 10q10-9 14 2Z',green,1,1,'#3c9f73');
    }
    path('M19 80H70L60 90H30Z',ink,1.65,1,'#16675a');
    path('M46 78V36L19 75Q32 71 46 78Z','#a63824',1.4,1,red);
    path('M51 48L68 74H51Z',orange,1.25,1,'#ffe7bd');
    path('M46 35V80M46 36l13 3-13 5',ink,1.4,1,ink);
    bead(79,15,8,'#efac3c');
  } else if (id === 'car') {
    axes(6, 100, 146, 2, ink);
    // Threaded mesh between the buyer's and seller's reservation curves.
    const upper = t => [13 + 119*t, 13 + 76*t - 33*t*t];
    const lower = t => [13 + 119*t, 96 - 72*t + 32*t*t];
    for (let i = 0; i <= 17; i++) {
      const k = i/17;
      const [a,b] = upper(k), [c,d] = lower(k);
      path(`M10,${14+82*k} Q${34+13*k},${66-46*k} 132,56`, green, .48, .26);
      path(`M10,${96-82*k} Q${34+13*k},${41+44*k} 132,56`, '#ce8c36', .45, .20);
      line(coords(a,b), coords(132,56), green, .36, .15);
      line(coords(c,d), coords(132,56), orange, .36, .15);
    }
    path('M13,13 Q72.5,51 132,56', green, 1.16);
    path('M13,96 Q72.5,60 132,56', orange, 1.16);
    for (const k of [.085,.305,.535,.77]) {
      bead(...upper(k), 2.88, green);
      bead(...lower(k), 2.88, orange);
    }
    bead(132,56,5.25,'#006451');
  } else if (id === 'split') {
    const r = 19, R = 54.5;
    const polar = (radius, degrees) => {
      const a = degrees * Math.PI / 180;
      return [70 + radius * Math.cos(a), 58 + radius * Math.sin(a)];
    };
    const at = (radius,deg) => coords(...polar(radius,deg));
    const wedge = (inner,outer,a,b) => `M${at(inner,a)}L${at(outer,a)}A${outer},${outer} 0 0 1 ${at(outer,b)}L${at(inner,b)}A${inner},${inner} 0 0 0 ${at(inner,a)}Z`;
    const sections = [
      [-89,-7,'#c9f3dd',green,40,.84], [31,46,'#fffdf3','#a89248',5,.21],
      [46,92,'#faf8ec','#c3ad76',12,.36], [92,138,'#ddefdc',green,19,.61],
      [138,182,'#fbfcf5','#799672',11,.48], [182,230,'#eef1d9','#466d51',18,.64],
      [230,271,'#fffefa','#8ea487',13,.33]
    ];
    for (const [a,b,fill,hatch,count,alpha] of sections) {
      path(wedge(r,R,a,b),'none',0,1,fill);
      for (let i=1; i<count; i++) {
        const t = i/count;
        line(at(r,a+(b-a)*t), at(R,a+(b-a)*t), hatch,.52,alpha);
        if (a === -89 || a === 92) {
          line(at(r,a+(b-a)*Math.sqrt(t)), at(R,a+(b-a)*t), hatch,.45,alpha*.67);
        }
      }
      if (a===92) for (let j=1; j<12; j++) {
        const rad = r+(R-r)*j/12;
        path(`M${at(rad,a)}A${rad},${rad} 0 0 1 ${at(rad,b)}`,hatch,.42,.58);
      }
      if (a!==31) line(at(r,a),at(R,a),ink,.65);
    }
    path(`M${at(r,-7)}L${at(R,-7)}A${R},${R} 0 1 0 ${at(R,31)}L${at(r,31)}A${r},${r} 0 1 1 ${at(r,-7)}Z`,ink,.87);
    drawing.push('<g transform="translate(5 -1)">');
    path(wedge(r+3,R+3,1,33),orange,.9,1,'#fff0c8');
    for (let i=1; i<25; i++) {
      line(at(r+3,1+32*i/25),at(R+3,1+32*i/25),orange,.55,.8);
      line(at(r+3,1+32*(i/25)**2),at(R+3,1+32*i/25),orange,.4,.45);
    }
    drawing.push('</g>');
    for (const a of [-89,-7,46,92,138,182,230]) bead(...polar(R,a), 3, '#005342');
  } else if (id === 'trust') {
    const strands = (x,y,u,v,bend,color) => {
      const dx = u-x;
      for (let i=-3; i<=3; i++) {
        path(`M${x},${y} C${coords(x+dx*.44,y+i*bend)},${coords(u-dx*.46,v+i*bend)} ${u},${v}`,color,i===0?.89:.52,i===0?.82:.32);
      }
    };
    strands(7,56,86,29,3.7,'#ce721d');
    strands(86,29,144,9,2.2,orange);
    strands(86,29,144,36,2.1,'#008f85');
    strands(7,56,86,78,3.2,green);
    strands(86,78,144,62,2.1,orange);
    strands(86,78,144,91,2.2,'#008b82');
    path('M7,56 C65,60 79,10 144,9',orange,.67,.54);
    path('M7,56 C61,56 86,105 144,91',green,.58,.47);
    bead(7,56,5.9,'#006451');
    bead(86,78,3.8,green);
    for (const y of [9,36,62,91]) bead(144,y,5.1,y===9||y===62?'#e24e00':'#007460');
  } else if (id === 'factory') {
    const link = (a,b) => line(a,b,blue,1.24,.88,'none','stroke-dasharray="1.6 2.4"');
    link('31,89','75,28');
    link('75,28','119,89');
    link('31,89','119,89');
    for (const [x,y] of [[39,78],[56,54],[94,54],[111,78],[57,89],[75,89],[93,89]]) bead(x,y,2.05,'#0633b3');
    function cube(x,y) {
      drawing.push(`<g transform="translate(${x} ${y})">`);
      path('M-24,-13 0,-26 24,-13 0,0Z','none',0,1,'#f5faff');
      path('M-24,-13 0,0 0,26 -24,13Z','none',0,1,'#eaf2ff');
      path('M24,-13 0,0 0,26 24,13Z','none',0,1,'#d2e4ff');
      for (let i=1; i<16; i++) {
        const k=i/16;
        line(coords(-24*k,-26+13*k),coords(24-24*k,-13+13*k), blue,.35,.32);
        line(coords(24*k,-26+13*k),coords(-24+24*k,-13+13*k), blue,.35,.18);
        for (const sign of [-1,1]) {
          line(coords(0,26*k),coords(24*sign,-13+26*k),blue,.37,.44);
          line('0,0',coords(24*sign,-13+26*k),blue,.4,.38);
          line(coords(0,26*k),coords(24*sign,13),blue,.32,.18);
        }
      }
      path('M-24,13 0,0 24,13 M0,-26V0',blue,.61,.62);
      path('M0,-26 24,-13 24,13 0,26 -24,13 -24,-13Z M-24,-13 0,0 24,-13 M0,0V26',blue,.9);
      drawing.push('</g>');
    }
    cube(75,28);
    cube(31,86);
    cube(119,86);
  } else if (id === 'deal') {
    axes(13,99,144,6,'#281673');
    for (let i=0; i<14; i++) {
      const t = i/13;
      path(`M13,${13+78*t} Q${coords(38-20*t,89+10*t)} ${coords(138-108*t,91+8*t)}`,'#9e5bec',.65,.4);
    }
    const points = [[33,25],[39,35],[48,23],[48,39],[54,49],[59,36],[60,57],[67,53],[69,44],[74,63],[79,56],[80,45],[83,67],[88,74],[89,57],[95,63],[96,51],[100,72],[104,65],[109,76],[113,60],[118,69],[122,84],[130,76],[133,85]];
    points.forEach(([x,y],i) => dot(x,y,1.1+(i%3)*.16,'#9744ee',.44+(i%4)*.12));
    path('M24,24 C43,65 69,80 117,87',purple,1.38);
    bead(24,24,3.75,purple);
    bead(117,87,3.75,purple);
  } else if (id === 'bell') {
    axes(4,100,147,7,'#8f4303');
    const prices = [[10,91],[26,80],[50,62],[72,70],[94,46],[115,53],[140,23]];
    // Intersect each diagonal with the price trace. No clipPath necessary.
    const intercept = ([x,y]) => y+1.28*x;
    for (let k=104; k<277; k+=4.7) {
      const next = prices.findIndex(p => intercept(p)>k);
      let x = 140;
      if (next>0) {
        const left = prices[next-1], right = prices[next];
        const fraction = (k-intercept(left))/(intercept(right)-intercept(left));
        x = left[0]+fraction*(right[0]-left[0]);
      }
      const length = x - Math.max(10,(k-98)/1.28);
      for (let j=0;j<5;j++) {
        const at = i => coords(x-length*i/5, k-1.28*(x-length*i/5));
        line(at(j),at(j+1),'#f47c15',.65,.79-.075*j-.002*(k-104));
      }
    }
    path('M'+prices.join('L'),'#cc4e00',1.15);
    prices.slice(1).forEach(([x,y],i) => bead(x,y,i===5?3.7:3.32,amber));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 118" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${drawing.join('')}</svg>`;
};
