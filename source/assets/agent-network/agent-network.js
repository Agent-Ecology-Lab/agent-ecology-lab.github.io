/* Agent Ecology Lab — native SVG motion, no dependencies or network requests. */
(function () {
  'use strict';
  if (window.AgentEcologyNetwork && window.AgentEcologyNetwork.version === '1.0.0') {
    window.AgentEcologyNetwork.init();
    return;
  }

  var mounted = new WeakMap();
  var GAP = 2.1;
  var FLIGHT = 4.7;
  // All 15 unordered pairs, followed by the same pairs in the reverse direction.
  // Mixing long and short routes makes the mesh visible without simultaneous broadcast.
  var PAIRS = [[0,3],[1,4],[2,5],[0,1],[2,3],[4,5],[0,2],[1,3],
    [2,4],[3,5],[0,4],[1,5],[1,2],[3,4],[0,5]];
  var EVENTS = PAIRS.concat(PAIRS.map(function (pair) { return [pair[1], pair[0]]; }));
  var clamp = function (value, lo, hi) { return Math.max(lo, Math.min(hi, value)); };
  var mod = function (value, modulus) { return ((value % modulus) + modulus) % modulus; };

  function mount(root) {
    if (mounted.has(root)) return mounted.get(root);
    var svg = root.querySelector('.ael-network__svg');
    var button = root.querySelector('[data-ael-toggle]');
    var packetNodes = Array.from(root.querySelectorAll('[data-ael-packet]'));
    var edgeNodes = Array.from(root.querySelectorAll('[data-ael-edge]'));
    var robotNodes = Array.from(root.querySelectorAll('[data-ael-robot]'));
    if (!svg || !button || packetNodes.length !== 3 || edgeNodes.length !== 15 || robotNodes.length !== 6) {
      root.dataset.motionState = 'error';
      throw new Error('Agent Ecology Network requires its complete six-robot, fifteen-edge SVG fragment.');
    }

    var edges = new Map(edgeNodes.map(function (path) {
      return [path.dataset.aelEdge, { node: path, length: path.getTotalLength() }];
    }));
    PAIRS.forEach(function (pair) {
      if (!edges.has(pair[0] + '-' + pair[1])) throw new Error('A required communication path is missing.');
    });
    var robots = robotNodes.map(function (node) {
      var response = node.querySelector('[data-ael-response]');
      return { node: node,
        head: node.querySelector('[data-ael-head]'),
        eyes: node.querySelector('[data-ael-eyes]'),
        left: node.querySelector('[data-ael-arm="left"]'),
        right: node.querySelector('[data-ael-arm="right"]'),
        response: response, responseOrigin: response.getAttribute('transform') };
    });
    var speed = Number(root.dataset.speed);
    speed = Number.isFinite(speed) && speed > 0 ? clamp(speed, 0.4, 1.5) : 1;
    var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var manualPause = false;
    var destroyed = false;
    var frame = null;
    var lastStamp = null;
    var lastDraw = -Infinity;
    var time = GAP * 2.25;
    var activeCount = 0;
    var activeEdges = new Set();
    var state = 'paused';
    var rect = root.getBoundingClientRect();
    var inViewport = rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    var observer = null;

    function setActiveEdges(next) {
      activeEdges.forEach(function (key) {
        if (!next.has(key)) edges.get(key).node.classList.remove('is-active');
      });
      next.forEach(function (key) {
        if (!activeEdges.has(key)) edges.get(key).node.classList.add('is-active');
      });
      activeEdges = next;
    }

    function resetStatic() {
      packetNodes.forEach(function (packet) { packet.setAttribute('opacity', '0'); });
      robots.forEach(function (robot) {
        robot.head.removeAttribute('transform');
        robot.eyes.removeAttribute('transform');
        robot.left.removeAttribute('transform');
        robot.right.removeAttribute('transform');
        robot.response.setAttribute('opacity', '0');
        robot.response.setAttribute('transform', robot.responseOrigin);
      });
      setActiveEdges(new Set());
      activeCount = 0;
    }

    function draw() {
      var current = Math.floor(time / GAP);
      var nextEdges = new Set();
      var send = [0,0,0,0,0,0];
      var receive = [0,0,0,0,0,0];
      var used = 0;
      // The fourth recent event can still produce a receiving response.
      for (var back = 0; back < 4; back += 1) {
        var index = current - back;
        var age = time - index * GAP;
        var event = EVENTS[mod(index, EVENTS.length)];
        var from = event[0], to = event[1];
        if (age >= 0 && age < 0.8) send[from] = Math.max(send[from], Math.sin(age / 0.8 * Math.PI));
        if (age >= FLIGHT && age < FLIGHT + 1.0) {
          receive[to] = Math.max(receive[to], Math.sin((age - FLIGHT) * Math.PI));
        }
        if (age < 0 || age >= FLIGHT || used >= packetNodes.length) continue;
        var key = Math.min(from, to) + '-' + Math.max(from, to);
        var edge = edges.get(key);
        var fraction = age / FLIGHT;
        var distance = (from < to ? fraction : 1 - fraction) * edge.length;
        var point = edge.node.getPointAtLength(distance);
        var before = edge.node.getPointAtLength(clamp(distance - 0.8, 0, edge.length));
        var after = edge.node.getPointAtLength(clamp(distance + 0.8, 0, edge.length));
        var angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI + (from < to ? 0 : 180);
        var packet = packetNodes[used++];
        packet.setAttribute('transform', 'translate(' + point.x.toFixed(2) + ' ' + point.y.toFixed(2) + ') rotate(' + angle.toFixed(2) + ')');
        packet.setAttribute('opacity', clamp(Math.min(age / 0.2, (FLIGHT - age) / 0.25), 0, 1).toFixed(3));
        nextEdges.add(key);
      }
      for (var p = used; p < packetNodes.length; p += 1) packetNodes[p].setAttribute('opacity', '0');
      activeCount = used;
      setActiveEdges(nextEdges);

      robots.forEach(function (robot, i) {
        var activity = Math.max(send[i], receive[i]);
        var idleTilt = Math.sin(time * 0.42 + i * 1.61) * 0.65;
        var nod = receive[i] * 1.8;
        robot.head.setAttribute('transform', 'rotate(' + (idleTilt + nod).toFixed(3) + ' 0 -9)');
        // Blink at different times; eyes close for 150 ms, not a periodic whole-body sway.
        var blinkPhase = mod(time + i * 1.31, 7.7 + i * 0.17);
        var eyeScale = blinkPhase < 0.15 ? 1 - 0.92 * Math.sin(blinkPhase / 0.15 * Math.PI) : 1;
        robot.eyes.setAttribute('transform', 'translate(0 -31) scale(1 ' + eyeScale.toFixed(3) + ') translate(0 31)');
        var smallGesture = Math.sin(time * 0.57 + i * 1.8) * 0.45;
        var leftAngle = smallGesture + activity * (i === 2 ? 4.0 : 1.6);
        var rightAngle = -smallGesture - activity * (i === 4 ? 4.0 : 1.6);
        robot.left.setAttribute('transform', 'rotate(' + leftAngle.toFixed(3) + ' -21 9)');
        robot.right.setAttribute('transform', 'rotate(' + rightAngle.toFixed(3) + ' 21 9)');
        robot.response.setAttribute('opacity', (receive[i] * 0.7).toFixed(3));
        robot.response.setAttribute('transform', robot.responseOrigin + ' scale(' + (1 + receive[i] * 0.15).toFixed(3) + ')');
      });
    }

    function tick(stamp) {
      frame = null;
      if (destroyed || state !== 'running') return;
      if (lastStamp !== null) time += Math.min((stamp - lastStamp) / 1000, 0.1) * speed;
      lastStamp = stamp;
      // Paint at most 30 times per second; all six robots share one clock.
      if (stamp - lastDraw >= 1000 / 30) {
        draw();
        lastDraw = stamp;
      }
      frame = window.requestAnimationFrame(tick);
    }

    function reconcile() {
      if (destroyed) return;
      state = mq.matches ? 'reduced' : manualPause ? 'paused' : document.hidden ? 'background' : !inViewport ? 'offscreen' : 'running';
      root.dataset.motionState = state;
      button.hidden = false;
      button.disabled = mq.matches;
      button.textContent = mq.matches ? (root.dataset.labelReduced || 'Reduced motion') : manualPause ? (root.dataset.labelPlay || 'Play animation') : (root.dataset.labelPause || 'Pause animation');
      button.setAttribute('aria-label', button.textContent);
      if (state === 'running') {
        if (frame === null) {
          lastStamp = null;
          lastDraw = -Infinity;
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
      // Reduced motion and background pausing remain available on older browsers.
      inViewport = true;
    }

    var controller = {
      pause: function () { manualPause = true; reconcile(); },
      play: function () { manualPause = false; reconcile(); },
      getState: function () {
        return { status: state, elapsedSeconds: time, speed: speed,
          robotCount: robots.length, edgeCount: edges.size, concurrentMessages: activeCount,
          maxConcurrentMessages: 3, directedCycleSeconds: EVENTS.length * GAP };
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
    version: '1.0.0', init: init,
    get: function (root) { return mounted.get(root) || null; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); }, { once: true });
  else init();
}());
