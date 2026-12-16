/* Agent Ecology Lab — 16.2s 60fps six-agent signal flow & machine-vision state feedback.
 * Standalone, zero dependencies, zero network requests. Preserves SSR inline SVG for no-JS
 * and prefers-reduced-motion, updating only changed SVG attributes during playback.
 */
(function () {
  'use strict';
  if (window.AgentEcologyNetwork && window.AgentEcologyNetwork.version === '2.0.0') {
    window.AgentEcologyNetwork.init();
    return;
  }

  var TAU = Math.PI * 2;
  var ORIGIN = 0.69;
  var POSITION = [[320, 104], [510, 214], [510, 434], [320, 544], [130, 434], [130, 214]];
  var CURVES = [
    [0, 1, 377.82, 169.19, 441.16, 205.85], [0, 2, 400.67, 223.02, 464, 333.02],
    [0, 3, 304, 269.67, 304, 416.33], [0, 4, 274, 242.98, 210.67, 352.98],
    [0, 5, 251.16, 150.15, 187.82, 186.81], [1, 2, 499, 306.33, 499, 379.67],
    [1, 3, 464, 352.98, 400.67, 462.98], [1, 4, 375.32, 292.49, 248.65, 365.82],
    [1, 5, 383.33, 253, 256.67, 253], [2, 3, 441.16, 480.15, 377.82, 516.81],
    [2, 4, 383.33, 473, 256.67, 473], [2, 5, 391.35, 365.82, 264.68, 292.49],
    [3, 4, 262.18, 516.81, 198.84, 480.15], [3, 5, 239.33, 462.98, 176, 352.98],
    [4, 5, 141, 379.67, 141, 306.33]
  ];
  var ROUTES = '40 51 12 20 34 45 13 01 52 23 04 45 30 51 14 43 31 25 10 32 53 04 15 42 50 21 43 02 30 54 25 01 13 32 24 05'.split(' ');
  var STEP = 0.45;
  var PERIOD = STEP * ROUTES.length; // 16.2s

  function round(n) { return Math.round(n * 1000) / 1000; }
  function clamp01(t) { return Math.max(0, Math.min(t, 1)); }
  function clampRange(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function ramp(a, b, t) { var u = clamp01((t - a) / (b - a)); return u * u * (3 - 2 * u); }
  function pulse(a, b, c, d, t) { return ramp(a, b, t) * (1 - ramp(c, d, t)); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function mod(x, y) { return ((x % y) + y) % y; }
  function phase(t) { return mod(t + PERIOD / 2, PERIOD) - PERIOD / 2; }

  // Silhouette hit-test so leading capsule meets visible robot outline rather than hidden chest centre.
  function hit(i, x, y) {
    x -= POSITION[i][0];
    y -= POSITION[i][1];
    var dx = Math.max(0, Math.abs(x) - 15);
    var dy = Math.max(0, Math.abs(y + 30) - 7);
    return dx * dx + dy * dy <= 13.5 * 13.5 ||
      (Math.abs(x) < 6.6 && y >= -12 && y <= 4) ||
      (Math.abs(x) < 20 + y * 0.12 && y >= 1 && y < 37.5 - 0.009 * x * x) ||
      (Math.abs(x) < 11 && y > 34 && y < 40);
  }

  var EDGES = CURVES.map(function (curve, idx) {
    var a = curve[0], b = curve[1], c = curve[2], d = curve[3], e = curve[4], f = curve[5];
    var x0 = POSITION[a][0], y0 = POSITION[a][1] + 19;
    var x3 = POSITION[b][0], y3 = POSITION[b][1] + 19;
    function point(t) {
      var u = 1 - t, s = 3 * u * u * t, h = 3 * t * t * u;
      return [
        u * u * u * x0 + s * c + h * e + t * t * t * x3,
        u * u * u * y0 + s * d + h * f + t * t * t * y3
      ];
    }
    var first = 0, last = 1;
    while (first < 0.4 && hit(a, point(first)[0], point(first)[1])) first += 0.001;
    while (last > 0.6 && hit(b, point(last)[0], point(last)[1])) last -= 0.001;
    var len = Math.hypot(x3 - x0, y3 - y0);
    return { a: a, b: b, idx: idx, point: point, len: len, first: first, last: last };
  });

  var EVENTS = ROUTES.map(function (ab, i) {
    var a = Number(ab[0]), b = Number(ab[1]);
    var lo = Math.min(a, b), hi = Math.max(a, b);
    var edge = EDGES.find(function (z) { return z.a === lo && z.b === hi; });
    var order = Math.min(Math.abs(a - b), 6 - Math.abs(a - b));
    var dir = a < b ? 1 : -1;
    var duration = [0, 2.35, 2.85, 3.05][order] + 0.045 * Math.sin(i * 2.37);
    var arrival = i * STEP + 0.046 * Math.sin(i * 1.73);
    return { a: a, b: b, dir: dir, edge: edge, duration: duration, arrival: arrival, index: i };
  });

  var INCOMING = POSITION.map(function (_, i) {
    return EVENTS.filter(function (v) { return v.b === i; });
  });
  var OUTGOING = POSITION.map(function (_, i) {
    return EVENTS.filter(function (v) { return v.a === i; });
  });
  var ON_EDGE = EDGES.map(function (edge) {
    return EVENTS.filter(function (e) { return e.edge === edge; });
  });

  function sampleTraffic(t) {
    return ON_EDGE.map(function (list, k) {
      var ev = null, dt = 0, active = 0;
      for (var j = 0; j < list.length; j += 1) {
        var cand = list[j];
        var diff = phase(t - cand.arrival);
        if (diff < -cand.duration - 0.24 || diff > 0.34) continue;
        var fade = pulse(-cand.duration - 0.24, -cand.duration + 0.13, -0.08, 0.34, diff);
        if (fade > active) { ev = cand; dt = diff; active = fade; }
      }
      if (!ev) return { active: 0, off: 0, alpha: 0, transform: 'translate(0 0)' };
      var dir = ev.dir, edge = ev.edge, duration = ev.duration;
      var run = dt + duration;
      var gap = 5.25 + 7.5;
      var off = (dir * (-(run + 0.2) * (23.6 + 1.75 * (k % 4)) - (k * 3.1))) % gap;
      var u = run / duration;
      u -= 0.035 * Math.sin(u * TAU) / TAU;
      var a = edge.first - 2 / edge.len, b = edge.last + 2 / edge.len;
      var v = mix(a, b, dir === 1 ? u : 1 - u);
      var p0 = edge.point(v), p1 = edge.point(v + dir * 0.001);
      var angle = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180 / Math.PI;
      return {
        active: round(active),
        off: round(off),
        alpha: round(pulse(-0.03, 0.09, duration, duration + 0.135, run)),
        transform: 'translate(' + round(p0[0]) + ' ' + round(p0[1]) + ') rotate(' + round(angle) + ')'
      };
    });
  }

  function sampleBot(t, i) {
    var x = POSITION[i][0], y = POSITION[i][1];
    var dt = 100, source = (i + 1) % 6, ds = 100, target = (i + 3) % 6;
    var inc = INCOMING[i];
    for (var j = 0; j < inc.length; j += 1) {
      var dIn = phase(t - inc[j].arrival);
      if (Math.abs(dIn - 0.26) < Math.abs(dt - 0.26)) { dt = dIn; source = inc[j].a; }
    }
    var out = OUTGOING[i];
    for (var m = 0; m < out.length; m += 1) {
      var dOut = phase(t - out[m].arrival + out[m].duration);
      if (Math.abs(dOut) < Math.abs(ds)) { ds = dOut; target = out[m].b; }
    }
    function unitTo(k) {
      var dx = POSITION[k][0] - x, dy = POSITION[k][1] - y;
      var mag = Math.hypot(dx, dy) || 1;
      return [dx / mag, dy / mag];
    }
    var rVec = unitTo(source), sVec = unitTo(target);
    var look = pulse(-0.4, -0.075, 0.21, 0.78, dt);
    var reply = 0.68 * pulse(-0.24, -0.03, 0.14, 0.55, ds) * (1 - look);
    var lock = pulse(-0.045, 0.118, 0.45, 0.73, dt);
    var ring = pulse(-0.022, 0.08, 0.335, 0.485, dt);
    var confirm = pulse(0.31, 0.412, 0.505, 0.652, dt);
    var nod = pulse(0.12, 0.34, 0.37, 0.65, dt) - 0.19 * pulse(0.52, 0.72, 0.74, 0.95, dt);
    var ping = pulse(-0.018, 0.09, 0.16, 0.72, dt);
    var phaseA = TAU * t / PERIOD;
    var alive = Math.sin(phaseA * 4 + i * 1.9);
    var idleBlink = pulse(-0.08, -0.01, 0.014, 0.11, phase(t - 1.48 - i * 2.77)) * (1 - lock);
    var gx = rVec[0] * look + sVec[0] * reply;
    var gy = rVec[1] * look + sVec[1] * reply;
    var drift = 0.43 * Math.sin(phaseA * 3 + 2 * i);
    var turn = gx * 4.0 + drift + 0.28 * alive;
    var nodY = 2.35 * nod + 0.46 * alive;
    var eyeW = 2.5 + 1.08 * ring + 1.56 * confirm;
    var eyeH = 2.5 + 1.08 * ring - 1.32 * confirm;
    var gesture = 1.22 * alive + 4.5 * reply + 2.2 * lock;
    var spread = round(19.8 - 2.6 * lock);
    var arms = [0, 1].map(function (side) {
      var raised = (side === 0 && (i === 1 || i === 2)) || (i === 4 && side === 1);
      var swing = raised ? gesture * (i === 1 ? 0.7 : 1.15) : 0.56 * alive + 0.78 * reply;
      return 'rotate(' + round(side === 0 ? swing : -swing) + ' ' + (side ? 21 : -21) + ' 9)';
    });
    return {
      head: 'translate(' + round(0.7 * gx) + ' ' + round(nodY) + ') rotate(' + round(turn) + ' 0 -9)',
      gaze: 'translate(' + round(gx * 2.65) + ' ' + round(-31 + gy * 1.78 + 0.65 * nod) + ')',
      ew: round(eyeW),
      eh: round(eyeH * (1 - 0.85 * idleBlink)),
      ring: round(1.53 * ring),
      focus: round(lock * 0.94),
      bracketLeft: 'translate(' + (-spread) + ' 0) scale(-1 1)',
      bracketRight: 'translate(' + spread + ' 0) scale(1 1)',
      pulse: round(ping),
      pulseR: round(3.7 + 12.3 * ramp(-0.02, 0.78, dt)),
      pin: round(pulse(0, 0.09, 0.37, 0.63, dt)),
      armLeft: arms[0],
      armRight: arms[1]
    };
  }

  function setAttr(cache, key, el, attr, val) {
    var str = String(val);
    if (cache[key] !== str) {
      el.setAttribute(attr, str);
      cache[key] = str;
    }
  }

  var mounted = new WeakMap();

  function mount(root) {
    if (mounted.has(root)) return mounted.get(root);
    var svg = root.querySelector('.ael-network__svg');
    var button = root.querySelector('[data-ael-toggle]');
    var edgeNodes = Array.from(root.querySelectorAll('[data-ael-edge]'));
    var flowNodes = Array.from(root.querySelectorAll('[data-ael-flow]'));
    var dashNodes = Array.from(root.querySelectorAll('[data-ael-dash]'));
    var packetNodes = Array.from(root.querySelectorAll('[data-ael-packet]'));
    var robotNodes = Array.from(root.querySelectorAll('[data-ael-robot]'));
    if (!svg || !button || edgeNodes.length !== 15 || flowNodes.length !== 15 ||
        dashNodes.length !== 15 || packetNodes.length !== 15 || robotNodes.length !== 6) {
      root.dataset.motionState = 'error';
      throw new Error('Agent Ecology Network requires its complete 6-robot, 15-edge inline SVG fragment.');
    }

    var robots = robotNodes.map(function (node) {
      return {
        head: node.querySelector('[data-ael-head]'),
        gaze: node.querySelector('[data-ael-gaze]'),
        focus: node.querySelector('[data-ael-focus]'),
        bracketLeft: node.querySelector('[data-ael-bracket="left"]'),
        bracketRight: node.querySelector('[data-ael-bracket="right"]'),
        eyeLeft: node.querySelector('[data-ael-eye="left"]'),
        eyeRight: node.querySelector('[data-ael-eye="right"]'),
        ringLeft: node.querySelector('[data-ael-ring="left"]'),
        ringRight: node.querySelector('[data-ael-ring="right"]'),
        pulse: node.querySelector('[data-ael-pulse]'),
        pin: node.querySelector('[data-ael-pin]'),
        armLeft: node.querySelector('[data-ael-arm="left"]'),
        armRight: node.querySelector('[data-ael-arm="right"]')
      };
    });

    var speed = Number(root.dataset.speed);
    speed = Number.isFinite(speed) && speed > 0 ? clampRange(speed, 0.25, 1.5) : 1;
    var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var manualPause = false;
    var destroyed = false;
    var frame = null;
    var lastStamp = null;
    var elapsed = 0;
    var activeCount = 0;
    var state = 'paused';
    var cache = Object.create(null);
    var rect = root.getBoundingClientRect();
    var inViewport = rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    var observer = null;

    function resetStatic() {
      cache = Object.create(null);
      for (var k = 0; k < 15; k += 1) {
        flowNodes[k].setAttribute('opacity', '0');
        dashNodes[k].setAttribute('stroke-dashoffset', '0');
        packetNodes[k].setAttribute('opacity', '0');
      }
      robots.forEach(function (r) {
        r.head.removeAttribute('transform');
        r.gaze.setAttribute('transform', 'translate(0 -31)');
        r.focus.setAttribute('opacity', '0');
        r.bracketLeft.setAttribute('transform', 'translate(-19.8 0) scale(-1 1)');
        r.bracketRight.setAttribute('transform', 'translate(19.8 0) scale(1 1)');
        r.eyeLeft.setAttribute('rx', '2.5');
        r.eyeLeft.setAttribute('ry', '2.5');
        r.eyeRight.setAttribute('rx', '2.5');
        r.eyeRight.setAttribute('ry', '2.5');
        r.ringLeft.setAttribute('r', '0');
        r.ringRight.setAttribute('r', '0');
        r.pulse.setAttribute('opacity', '0');
        r.pulse.setAttribute('r', '3.7');
        r.pin.setAttribute('opacity', '0');
        r.armLeft.removeAttribute('transform');
        r.armRight.removeAttribute('transform');
      });
      activeCount = 0;
    }

    function draw() {
      var t = ORIGIN + elapsed;
      var edgesState = sampleTraffic(t);
      var count = 0;
      for (var k = 0; k < 15; k += 1) {
        var es = edgesState[k];
        setAttr(cache, 'fa' + k, flowNodes[k], 'opacity', es.active);
        if (es.active > 0) setAttr(cache, 'fo' + k, dashNodes[k], 'stroke-dashoffset', es.off);
        setAttr(cache, 'pa' + k, packetNodes[k], 'opacity', es.alpha);
        if (es.alpha > 0) {
          setAttr(cache, 'pt' + k, packetNodes[k], 'transform', es.transform);
          count += 1;
        }
      }
      activeCount = count;

      for (var i = 0; i < 6; i += 1) {
        var b = sampleBot(t, i);
        var r = robots[i];
        setAttr(cache, 'bh' + i, r.head, 'transform', b.head);
        setAttr(cache, 'bg' + i, r.gaze, 'transform', b.gaze);
        setAttr(cache, 'bf' + i, r.focus, 'opacity', b.focus);
        if (b.focus > 0) {
          setAttr(cache, 'bbl' + i, r.bracketLeft, 'transform', b.bracketLeft);
          setAttr(cache, 'bbr' + i, r.bracketRight, 'transform', b.bracketRight);
        }
        setAttr(cache, 'bewl' + i, r.eyeLeft, 'rx', b.ew);
        setAttr(cache, 'behl' + i, r.eyeLeft, 'ry', b.eh);
        setAttr(cache, 'bewr' + i, r.eyeRight, 'rx', b.ew);
        setAttr(cache, 'behr' + i, r.eyeRight, 'ry', b.eh);
        setAttr(cache, 'brl' + i, r.ringLeft, 'r', b.ring);
        setAttr(cache, 'brr' + i, r.ringRight, 'r', b.ring);
        setAttr(cache, 'bp' + i, r.pulse, 'opacity', b.pulse);
        if (b.pulse > 0) setAttr(cache, 'bpr' + i, r.pulse, 'r', b.pulseR);
        setAttr(cache, 'bpin' + i, r.pin, 'opacity', b.pin);
        setAttr(cache, 'bal' + i, r.armLeft, 'transform', b.armLeft);
        setAttr(cache, 'bar' + i, r.armRight, 'transform', b.armRight);
      }
    }

    function tick(stamp) {
      frame = null;
      if (destroyed || state !== 'running') return;
      if (lastStamp !== null) {
        elapsed = (elapsed + Math.min((stamp - lastStamp) * 0.001, 0.1) * speed) % PERIOD;
      }
      lastStamp = stamp;
      draw();
      frame = window.requestAnimationFrame(tick);
    }

    function reconcile() {
      if (destroyed) return;
      state = mq.matches ? 'reduced' : manualPause ? 'paused' : document.hidden ? 'background' : !inViewport ? 'offscreen' : 'running';
      root.dataset.motionState = state;
      button.hidden = false;
      button.disabled = mq.matches;
      button.textContent = mq.matches
        ? (root.dataset.labelReduced || 'Reduced motion')
        : manualPause
          ? (root.dataset.labelPlay || 'Play animation')
          : (root.dataset.labelPause || 'Pause animation');
      button.setAttribute('aria-label', button.textContent);
      if (state === 'running') {
        if (frame === null) {
          lastStamp = null;
          frame = window.requestAnimationFrame(tick);
        }
      } else {
        if (frame !== null) window.cancelAnimationFrame(frame);
        frame = null;
        lastStamp = null;
        if (state === 'reduced') resetStatic();
      }
    }

    function toggle() { manualPause = !manualPause; reconcile(); }
    function visibility() { reconcile(); }
    function preference() { reconcile(); }
    button.addEventListener('click', toggle);
    document.addEventListener('visibilitychange', visibility);
    if (mq.addEventListener) mq.addEventListener('change', preference);
    else mq.addListener(preference);
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(function (entries) {
        inViewport = entries[0].isIntersecting;
        reconcile();
      }, { threshold: 0 });
      observer.observe(root);
    } else {
      inViewport = true;
    }

    var controller = {
      pause: function () { manualPause = true; reconcile(); },
      play: function () { manualPause = false; reconcile(); },
      seek: function (seconds) {
        elapsed = mod(Number(seconds) || 0, PERIOD);
        draw();
      },
      getState: function () {
        return {
          status: state,
          elapsedSeconds: elapsed,
          speed: speed,
          periodSeconds: PERIOD,
          robotCount: robots.length,
          edgeCount: edgeNodes.length,
          concurrentMessages: activeCount
        };
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        if (frame !== null) window.cancelAnimationFrame(frame);
        frame = null;
        if (observer) observer.disconnect();
        document.removeEventListener('visibilitychange', visibility);
        button.removeEventListener('click', toggle);
        if (mq.removeEventListener) mq.removeEventListener('change', preference);
        else mq.removeListener(preference);
        resetStatic();
        button.hidden = true;
        button.disabled = false;
        root.removeAttribute('data-motion-state');
        mounted.delete(root);
        state = 'destroyed';
      }
    };

    mounted.set(root, controller);
    if (!mq.matches) draw();
    reconcile();
    return controller;
  }

  function init(scope) {
    scope = scope || document;
    var roots = [];
    if (scope.matches && scope.matches('[data-ael-network]')) roots.push(scope);
    roots = roots.concat(Array.from(scope.querySelectorAll('[data-ael-network]')));
    return roots.map(function (root) {
      try { return mount(root); }
      catch (error) { console.warn(error.message); return null; }
    }).filter(Boolean);
  }

  window.AgentEcologyNetwork = {
    version: '2.0.0',
    init: init,
    get: function (root) { return mounted.get(root) || null; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { init(); }, { once: true });
  } else {
    init();
  }
}());
