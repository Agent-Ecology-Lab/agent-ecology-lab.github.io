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
  if (id === 'car') {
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
