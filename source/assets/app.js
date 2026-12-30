/* Agent Ecology Lab — Dependency-free progressive enhancement.
   1. 3D Regular Octahedron six-dot mark in masthead (850ms oblique hover/focus, 900ms return) + /logo/ studio
   2. Mobile disclosure navigation (.toggle, Escape key, outside click, focus management)
   3. Homepage 3-scale switcher (Micro / Meso / Macro), emerging 3D particle sphere, and unified motion pause
   4. Homepage Frontier Lab News highlights toggle + native <dialog> modals
   5. Inner pages: People, Projects & Publications filters, Project TOC, Contact ?project=, language URL sync */
(() => {
  'use strict';

  // Optional compatibility redirect for standalone ?lang=zh / ?lang=en links
  const initParams = new URLSearchParams(window.location.search);
  const forcedLang = initParams.get('lang');
  if (forcedLang === 'zh' || forcedLang === 'en') {
    const langSwitch = document.querySelector('header a.lang');
    const isZhPage = document.documentElement.lang === 'zh-CN';
    if (langSwitch && ((forcedLang === 'zh' && !isZhPage) || (forcedLang === 'en' && isZhPage))) {
      initParams.delete('lang');
      const rest = initParams.toString();
      const dest = langSwitch.getAttribute('href').split('?')[0].split('#')[0];
      window.location.replace(dest + (rest ? '?' + rest : '') + window.location.hash);
      return;
    }
  }

  // =========================================================================
  // 1. Six-Dot Regular Octahedron 3D Geometry (Masthead + /logo/ Studio)
  // =========================================================================
  const face = [0, 0, 0];
  const oblique = [0.64, 0.32, 1];
  const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
  const ease = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const tau = 2 * Math.PI;

  const vertices = Array.from({ length: 6 }, (_, i) => [
    Math.sqrt(2 / 3) * Math.sin((i * tau) / 6),
    -Math.sqrt(2 / 3) * Math.cos((i * tau) / 6),
    (i % 2 ? -1 : 1) / Math.sqrt(3)
  ]);
  const edges = [];
  for (let i = 0; i < 6; i++) {
    edges.push([i, (i + 1) % 6, true], [i, (i + 2) % 6, false]);
  }

  function drawAEL(canvas, [yaw, pitch, web], small = false) {
    const g = canvas.getContext('2d');
    if (!g) return;
    const w = canvas.width, h = canvas.height;
    const scale = Math.min(w, h) * (small ? 0.400 : 0.368);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const sx = Math.sin(pitch), cx = Math.cos(pitch);
    const points = vertices.map(([x, y, z]) => {
      const X = cy * x + sy * z, Z = cy * z - sy * x;
      const Y = cx * y - sx * Z, d = Z * cx + y * sx;
      const f = 1 / (1 - d * 0.104 * web);
      const size = (small ? 0.148 : 0.112) + (small ? 0.066 : 0.071) * d;
      const r = (1 - web) * (0.283 + 0.143 * d) + web * size * f;
      const a = clamp(0.83 + 0.315 * d + 0.13 * (1 - web) + (small ? 0.04 : 0), 0.49, 1);
      return { x: X * f, y: Y * f, d, r, a };
    });
    const center = k =>
      (Math.min(...points.map(p => p[k] - p.r)) + Math.max(...points.map(p => p[k] + p.r))) / 2;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(scale, 0, 0, scale, w / 2 - scale * center('x'), h / 2 - scale * center('y'));
    const links = edges
      .map(([i, j, rim]) => ({
        p: points[i],
        q: points[j],
        rim,
        z: (points[i].d + points[j].d) / 2
      }))
      .sort((a, b) => a.z - b.z);
    g.strokeStyle = '#00675B';
    g.lineCap = 'round';
    for (const { p, q, rim, z } of links) {
      const near = clamp(0.5 + 0.72 * z);
      const intensity = 0.095 + 0.62 * near * near;
      g.globalAlpha = clamp((rim ? 0.18 : 0) * (1 - web) + web * intensity * (small ? 1.45 : 1));
      g.lineWidth = (small ? 0.036 : 0.010) + near * (small ? 0.022 : 0.008);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(q.x, q.y);
      g.stroke();
    }
    for (const p of points.sort((a, b) => a.d - b.d)) {
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, tau);
      g.globalAlpha = 1;
      g.fillStyle = '#FAFAF7';
      g.fill();
      g.globalAlpha = p.a;
      g.fillStyle = '#00675B';
      g.fill();
    }
    g.restore();
  }

  function poseAt(t, start = oblique) {
    if (t < 0.82) return mix(start, face, ease(clamp(t / 0.82)));
    if (t < 1.24 || t >= 5.64) return face.slice();
    const k = clamp((t - 1.24) / 4.4);
    const u = tau * ease(k);
    return [
      0.64 * Math.sin(u),
      0.45 * Math.sin(u * 0.5) + 0.055 * Math.sin(2 * u),
      ease(clamp(k * 5)) * ease(clamp((1 - k) * 5))
    ];
  }

  function createDisplay(targets, initial) {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let current = initial.slice();
    const paint = (pose = current) => {
      current = pose;
      for (const [canvas, small] of targets) drawAEL(canvas, current, small);
    };
    const size = () => {
      for (const [canvas] of targets) {
        const px = Math.round(
          canvas.getBoundingClientRect().width * Math.max(1.5, window.devicePixelRatio || 1)
        );
        canvas.height = canvas.width = Math.min(2400, Math.max(1, px));
      }
      paint();
    };
    size();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(size);
      for (const [canvas] of targets) observer.observe(canvas);
    }
    window.addEventListener('resize', size);
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const run = (duration, sample, done) => {
      stop();
      const t0 = performance.now();
      const tick = now => {
        const k = clamp((now - t0) / duration);
        paint(sample(k));
        if (k < 1) frame = requestAnimationFrame(tick);
        else {
          frame = 0;
          done?.();
        }
      };
      frame = requestAnimationFrame(tick);
    };
    const to = (goal, ms, done) => {
      const from = current.slice();
      stop();
      if (motion.matches || goal.every((v, i) => v === from[i])) {
        paint(goal);
        done?.();
        return;
      }
      run(ms, t => (t === 1 ? goal.slice() : mix(from, goal, ease(t))), done);
    };
    return {
      paint,
      stop,
      run,
      to,
      motion,
      get pose() {
        return current.slice();
      }
    };
  }

  // Masthead interactive mark
  const brandLink = document.querySelector('header .brand');
  const brandCanvas = brandLink?.querySelector('canvas');
  const modelCanvas = document.getElementById('model');

  if (modelCanvas && brandCanvas) {
    // On /logo/ studio page, sync masthead mark with the interactive 3D studio model
    const view = createDisplay(
      [
        [modelCanvas, false],
        [brandCanvas, true]
      ],
      oblique
    );
    brandLink.classList.add('ready');
    const wrap = v => Math.atan2(Math.sin(v), Math.cos(v));
    const faceBtn = document.getElementById('face');
    const obliqueBtn = document.getElementById('oblique');
    const animateBtn = document.getElementById('animate');
    const animateLabel = animateBtn?.querySelector('span');
    const glyph = document.getElementById('glyph');
    const exportBtn = document.getElementById('export');
    const lblPlay = animateBtn?.dataset.play || 'Play motion';
    const lblPause = animateBtn?.dataset.pause || 'Pause motion';
    const lblResume = animateBtn?.dataset.resume || 'Resume motion';

    let drag = null, playing = false, resumeAt = null, start, playTime = 0;
    function markState(name) {
      if (faceBtn) faceBtn.setAttribute('aria-pressed', String(name === 'face'));
      if (obliqueBtn) obliqueBtn.setAttribute('aria-pressed', String(name === 'oblique'));
      playing = name === 'play';
      if (animateLabel) {
        animateLabel.textContent = playing ? lblPause : resumeAt !== null ? lblResume : lblPlay;
      }
      if (glyph) {
        glyph.setAttribute('d', playing ? 'M5 4h5v16H5zM14 4h5v16H14z' : 'M6 3 21 12 6 21Z');
      }
    }
    function go(name) {
      resumeAt = null;
      drag = null;
      markState(name);
      const straight = name === 'face';
      const target = straight ? face : oblique;
      const now = view.pose;
      view.paint([target[0] + wrap(now[0] - target[0]), target[1] + wrap(now[1] - target[1]), now[2]]);
      view.to(target, straight ? 900 : 850);
    }
    if (faceBtn) faceBtn.addEventListener('click', () => go('face'));
    if (obliqueBtn) obliqueBtn.addEventListener('click', () => go('oblique'));
    if (animateBtn) {
      animateBtn.addEventListener('click', () => {
        if (playing) {
          view.stop();
          resumeAt = playTime;
          markState('paused');
          return;
        }
        if (resumeAt === null) {
          start = view.pose;
          start[0] = wrap(start[0]);
          start[1] = wrap(start[1]);
        }
        const offset = resumeAt ?? 0;
        playTime = offset;
        resumeAt = null;
        markState('play');
        view.run(
          5640 - offset,
          k => {
            playTime = offset + (5640 - offset) * k;
            return poseAt(playTime / 1000, start);
          },
          () => markState('face')
        );
      });
    }
    function rotate(yaw, pitch, web) {
      view.stop();
      resumeAt = null;
      markState('free');
      view.paint([wrap(yaw), wrap(pitch), web]);
    }
    modelCanvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      view.stop();
      modelCanvas.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        pose: view.pose,
        w: modelCanvas.getBoundingClientRect().height
      };
      if (playing) {
        resumeAt = playTime;
        markState('paused');
      }
    });
    modelCanvas.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      const dx = ((e.clientX - drag.x) * 2.65) / drag.w;
      const dy = ((e.clientY - drag.y) * 2.65) / drag.w;
      const [yaw, pitch, web] = drag.pose;
      rotate(yaw + dx, pitch - dy, web + (1 - web) * ease(clamp(Math.hypot(dx, dy) / 0.45)));
    });
    modelCanvas.addEventListener('lostpointercapture', e => {
      if (e.pointerId === drag?.id) drag = null;
    });
    modelCanvas.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'Home') {
        e.preventDefault();
        go('face');
        return;
      }
      const delta = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[e.key];
      if (!delta) return;
      e.preventDefault();
      const [y, p, w] = view.pose;
      const step = e.shiftKey ? 0.035 : 0.14;
      rotate(y + delta[0] * step, p + delta[1] * step, Math.min(1, w + step * 2.8));
    });
    function exportMark(pose) {
      let dots = '', strokes = '', cut = '', st, pt, part;
      const f = n => Number(n.toFixed(5));
      const xy = (x, y) => [f(x * part[0] + part[4]), f(y * part[3] + part[5])];
      const pen = {
        save() {},
        restore() {},
        beginPath() {},
        clearRect() {},
        setTransform(...args) {
          part = args;
        },
        moveTo(x, y) {
          st = xy(x, y);
        },
        lineTo(x, y) {
          pt = xy(x, y);
        },
        stroke() {
          if (this.globalAlpha <= 0) return;
          strokes +=
            '<path d="M' +
            st +
            'L' +
            pt +
            '" stroke-width="' +
            f(this.lineWidth * part[0]) +
            '" opacity="' +
            f(this.globalAlpha) +
            '"/>';
        },
        arc(x, y, r) {
          const [a, b] = xy(x, y);
          pt = '<circle cx="' + a + '" cy="' + b + '" r="' + f(r * part[0]) + '" ';
        },
        fill() {
          if (this.fillStyle === '#FAFAF7') cut += pt + 'fill="black"/>';
          else dots += pt + 'opacity="' + f(this.globalAlpha) + '"/>';
        }
      };
      drawAEL({ width: 1024, height: 1024, getContext: () => pen }, pose);
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">' +
        '<title>Agent Ecology Lab</title>' +
        '<defs><mask id="ael-cut"><rect width="1024" height="1024" fill="white"/>' +
        cut +
        '</mask></defs>' +
        '<g stroke="#00675B" stroke-linecap="round" fill="none" mask="url(#ael-cut)">' +
        strokes +
        '</g><g fill="#00675B">' +
        dots +
        '</g></svg>'
      );
    }
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        if (playing && animateBtn) animateBtn.click();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([exportMark(view.pose)], { type: 'image/svg+xml' }));
        link.download = 'AEL-View.svg';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      });
    }
  } else if (brandLink && brandCanvas?.getContext('2d')) {
    const display = createDisplay([[brandCanvas, true]], face);
    brandLink.classList.add('ready');
    let over = false, byKeys = false, tap = false, timer = 0;
    function updateBrandPose() {
      clearTimeout(timer);
      const active = over || byKeys;
      display.to(active ? oblique : face, active ? 850 : 900);
    }
    brandLink.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' || (e.pointerType === 'pen' && !e.buttons)) {
        over = true;
        updateBrandPose();
      }
    });
    brandLink.addEventListener('pointerleave', () => {
      if (over) {
        over = false;
        updateBrandPose();
      }
    });
    brandLink.addEventListener('pointerdown', e => {
      tap = e.pointerType === 'touch' || e.pointerType === 'pen';
      byKeys = false;
    });
    brandLink.addEventListener('pointercancel', () => {
      tap = false;
      over = false;
      updateBrandPose();
    });
    brandLink.addEventListener('focus', () => {
      byKeys = !tap && brandLink.matches(':focus-visible');
      if (byKeys) updateBrandPose();
    });
    brandLink.addEventListener('blur', () => {
      if (byKeys) {
        byKeys = false;
        updateBrandPose();
      }
    });
    brandLink.addEventListener('click', e => {
      if (!tap && e.pointerType !== 'touch') return;
      tap = false;
      over = false;
      clearTimeout(timer);
      display.to(oblique, 850, () => {
        timer = setTimeout(updateBrandPose, 500);
      });
    });
    display.motion.addEventListener?.('change', updateBrandPose);
    window.addEventListener('blur', () => {
      over = false;
      byKeys = false;
      tap = false;
      updateBrandPose();
    });
  }

  // =========================================================================
  // 2. Masthead Mobile Menu Disclosure
  // =========================================================================
  const menu = document.querySelector('.toggle');
  const header = document.querySelector('header');
  const nav = document.getElementById('navigation');
  if (menu && header && nav) {
    const setMenu = open => {
      menu.setAttribute('aria-expanded', String(open));
      header.classList.toggle('open', open);
    };
    menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
    document.addEventListener('click', event => {
      if (!header.contains(event.target) || event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && header.classList.contains('open')) {
        setMenu(false);
        menu.focus();
      }
    });
    header.addEventListener('focusout', event => {
      if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !event.shiftKey && header.classList.contains('open')) {
        event.preventDefault();
        nav.querySelector('a')?.focus();
      }
    });
  }

  // =========================================================================
  // 3. Language Switcher Query & Anchor Preservation
  // =========================================================================
  function hashTarget() {
    // CSS :target may not yet be set when a deferred script runs on first load.
    try {
      return document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    } catch {
      return null;
    }
  }

  function syncLanguageLinks() {
    const langLinks = Array.from(document.querySelectorAll('a.lang, footer a[hreflang]'));
    if (!langLinks.length) return;
    const currentParams = new URLSearchParams(window.location.search);
    const forwarded = new URLSearchParams();
    for (const key of ['area', 'theme', 'project', 'q']) {
      const val = currentParams.get(key);
      if (val && /^[a-z0-9][a-z0-9 -]{0,63}$/i.test(val)) {
        forwarded.set(key, val);
      }
    }
    const target = hashTarget();
    const validHash = target ? '#' + encodeURIComponent(target.id) : '';
    const qs = forwarded.toString();
    for (const link of langLinks) {
      let baseHref = link.getAttribute('data-base-href') || link.getAttribute('href') || '';
      if (!link.getAttribute('data-base-href')) {
        baseHref = baseHref.split('?')[0].split('#')[0];
        link.setAttribute('data-base-href', baseHref);
      }
      link.setAttribute('href', baseHref + (qs ? '?' + qs : '') + validHash);
    }
  }
  window.addEventListener('hashchange', syncLanguageLinks);

  // =========================================================================
  // 4. Homepage: Three-Scale Hero, Emerging Sphere, News Modals & GLEE Slider
  // =========================================================================
  const hero = document.querySelector('.hero');
  if (hero) {
    const views = hero.querySelector('.perspectives');
    const diagram = hero.querySelector('#ecology');
    const motionBtn = hero.querySelector('.motion');
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (views && diagram && motionBtn) {
      const buttons = [...views.querySelectorAll('button')];
      const pause = paused => {
        hero.classList.toggle('paused', paused);
        hero.toggleAttribute('data-ael-paused', paused);
        const label = paused ? motionBtn.dataset.play : motionBtn.dataset.pause;
        motionBtn.setAttribute('aria-label', label);
        motionBtn.title = label;
      };
      pause(preference.matches);
      preference.addEventListener?.('change', event => pause(event.matches));
      motionBtn.addEventListener('click', () => pause(!hero.classList.contains('paused')));
      for (const button of buttons) {
        button.addEventListener('click', () => {
          hero.dataset.level = button.dataset.view;
          hero.dispatchEvent(new Event('ael:resize'));
          diagram.setAttribute('aria-label', button.dataset.description);
          for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
        });
      }
      views.hidden = false;
      motionBtn.hidden = false;
    }

    // Central emerging particle sphere
    const globeCanvas = hero.querySelector('.globe');
    const g = globeCanvas?.getContext('2d');
    if (globeCanvas && g) {
      const dots = [];
      const turn = 2 * Math.PI;
      const count = 32;
      for (let row = 0; row <= count; row++) {
        const phi = (Math.PI * (row + 0.5)) / (count + 1);
        const radius = Math.sin(phi);
        const n = Math.max(3, Math.round(radius * 57));
        for (let col = 0; col < n; col++) {
          const theta = (turn * (col + 0.37 * (row % 2))) / n;
          const bearing = (turn * ((col + row) % 6)) / 6 - Math.PI / 2;
          dots.push({
            x: radius * Math.cos(theta),
            y: Math.cos(phi),
            z: radius * Math.sin(theta),
            a: Math.cos(bearing) * 112,
            b: Math.sin(bearing) * 112,
            lag: (0.32 * ((row + col * 3) % 17)) / 16
          });
        }
      }
      const pitch = 0.29, tilt = -0.38;
      const cp = Math.cos(pitch), sp = Math.sin(pitch), ct = Math.cos(tilt), st = Math.sin(tilt);
      const inks = ['#d9eee6', '#c5e6de', '#a5d6ca', '#74baad', '#3b9c8d', '#168578', '#067469', '#00675B'];
      const draw = (rotation, entry) => {
        const ca = Math.cos(rotation), sa = Math.sin(rotation);
        const layers = inks.map(() => new Path2D());
        g.setTransform(2, 0, 0, 2, 240, 240);
        g.clearRect(-120, -120, 240, 240);
        for (const p of dots) {
          const x = ca * p.x - sa * p.z, dz = sa * p.x + ca * p.z;
          const y = cp * p.y - sp * dz, z = sp * p.y + cp * dz;
          const f = 1 - Math.pow(1 - Math.max(0, Math.min(1, (entry - p.lag) / 0.68)), 3);
          const px = (ct * x - st * y) * 71 * f + p.a * (1 - f);
          const py = (st * x + ct * y) * 71 * f + p.b * (1 - f);
          const r = (1.51 + z * 0.47) * (0.6 + 0.4 * f);
          const k = Math.max(0, Math.min(7, Math.floor(3.9 + 3.08 * z + px * 0.012 + py * 0.006)));
          layers[k].moveTo(px + r, py);
          layers[k].arc(px, py, r, 0, turn);
        }
        layers.forEach((layer, k) => {
          g.fillStyle = inks[k];
          g.fill(layer);
        });
      };
      let inFrame = true, last = 0, tick = 0, elapsed = 0, age = 3;
      const active = () =>
        inFrame && !document.hidden && !hero.classList.contains('paused') && hero.dataset.level === 'system';
      function animate(now) {
        tick = 0;
        if (!active()) return;
        if (!last || now - last >= 40) {
          const delta = last ? Math.min(110, now - last) : 0;
          elapsed += delta;
          age += delta / 1050;
          draw(elapsed * 0.00016, age);
          last = now;
        }
        tick = requestAnimationFrame(animate);
      }
      function schedule() {
        if (!active()) {
          cancelAnimationFrame(tick);
          tick = 0;
          last = 0;
          if (hero.classList.contains('paused') && age < 1) {
            age = 1;
            draw(elapsed * 0.00016, 1);
          }
        } else if (!tick) {
          tick = requestAnimationFrame(animate);
        }
      }
      draw(0, 1);
      hero.classList.add('has-particles');
      let previous = hero.dataset.level;
      new MutationObserver(() => {
        if (previous !== hero.dataset.level) {
          previous = hero.dataset.level;
          if (previous === 'system' && !hero.classList.contains('paused')) age = 0.1;
        }
        schedule();
      }).observe(hero, { attributes: true, attributeFilter: ['class', 'data-level'] });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
          inFrame = entries[0].isIntersecting;
          schedule();
        }).observe(globeCanvas);
      }
      document.addEventListener('visibilitychange', schedule);
      schedule();
    }
  }

  // Frontier Lab News expand/collapse + dialog modals
  const newsList = document.getElementById('news-list');
  const moreNews = document.getElementById('more-news');
  if (newsList && moreNews) {
    const showAll = show => {
      newsList.classList.toggle('featured', !show);
      moreNews.setAttribute('aria-expanded', String(show));
    };
    showAll(false);
    moreNews.hidden = false;
    moreNews.addEventListener('click', () => showAll(newsList.classList.contains('featured')));
  }

  document.querySelectorAll('[data-modal]').forEach(link => {
    const dialog = document.getElementById(link.dataset.modal);
    if (!dialog || !dialog.showModal) return;
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const dockedAssistant = document.querySelector('dialog.agent-dialog-dock[open]');
      if (dockedAssistant && dockedAssistant !== dialog) {
        dockedAssistant.close();
      }
      dialog.showModal();
    });
    dialog.querySelector('.close')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
  });

  // =========================================================================
  // 5. Inner Pages: Disclosures, Project TOC, Contact Context & Filters
  // =========================================================================
  document.querySelectorAll('details').forEach(det => {
    const sym = det.querySelector('summary .disclosure-symbol');
    if (!sym) return;
    const updateSym = () => {
      sym.textContent = det.open ? '−' : '+';
    };
    det.addEventListener('toggle', updateSym);
    updateSym();
  });

  const tabletUp = window.matchMedia('(min-width: 761px)');
  const detailToc = document.querySelector('details.detail-toc[data-desktop-open]');
  if (detailToc) {
    const syncToc = () => {
      detailToc.open = tabletUp.matches;
    };
    syncToc();
    tabletUp.addEventListener?.('change', syncToc);
  }

  const projectBanner = document.getElementById('contact-project-context');
  let activeContactProjectTitle = '';
  if (projectBanner) {
    try {
      const projectMap = JSON.parse(projectBanner.getAttribute('data-projects') || '{}');
      const requestedSlug = new URLSearchParams(window.location.search).get('project') || '';
      if (requestedSlug && Object.prototype.hasOwnProperty.call(projectMap, requestedSlug)) {
        const prefix = projectBanner.getAttribute('data-prefix') || 'Project: ';
        activeContactProjectTitle = projectMap[requestedSlug];
        projectBanner.textContent = prefix + activeContactProjectTitle;
        projectBanner.hidden = false;
      } else if (requestedSlug && window.history?.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      }
    } catch {
      projectBanner.hidden = true;
    }
  }

  // Contact Agent Assistant interactive dialog & email confirmation card
  const agentDialog = document.getElementById('agent-assistant-dialog');
  if (agentDialog) {
    const openBtn = document.getElementById('open-agent-assistant');
    const logEl = document.getElementById('agent-chat-log');
    const chipsWrap = document.getElementById('agent-starter-chips');
    const chatForm = document.getElementById('agent-chat-form');
    const chatInput = document.getElementById('agent-chat-input');
    const chatSend = document.getElementById('agent-chat-send');
    const prepareCardBtn = document.getElementById('agent-prepare-card');
    const chatUrl = agentDialog.getAttribute('data-chat-url') || '';
    const contactUrl = agentDialog.getAttribute('data-contact-url') || '';
    let ui = {};
    try {
      ui = JSON.parse(agentDialog.getAttribute('data-ui') || '{}');
    } catch {
      ui = {};
    }

    if (activeContactProjectTitle && chipsWrap && ui.projectChipPrefix) {
      const pChip = document.createElement('button');
      pChip.type = 'button';
      pChip.className = 'agent-chip';
      const promptText = ui.projectChipPrefix + activeContactProjectTitle;
      pChip.dataset.prompt = promptText;
      pChip.textContent = promptText;
      chipsWrap.prepend(pChip);
    }

    const history = [];
    let latestTicket = '';
    let activeCard = null;
    let busy = false;
    const emailPattern = /[A-Z0-9_+'%=-]+(?:\.[A-Z0-9_+'%=-]+)*@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+/i;
    const mailboxExact = /^[A-Z0-9_+'%=-]+(?:\.[A-Z0-9_+'%=-]+)*@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i;

    const makeUuid = () =>
      typeof crypto?.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
            const r = (Math.random() * 16) | 0;
            return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
          });

    const scrollLog = () => {
      if (logEl) logEl.scrollTop = logEl.scrollHeight;
    };

    const sanitizeAssistantReply = rawText => {
      if (typeof rawText !== 'string' || !rawText) return '';
      let out = rawText
        .replace(/```(?:json|xml|html)?\s*<contact_draft>[\s\S]*?<\/contact_draft>\s*```/gi, '')
        .replace(/<contact_draft>[\s\S]*?<\/contact_draft>/gi, '')
        .replace(/<contact_draft>[\s\S]*$/gi, '');

      out = out.replace(/```(?:html|xml|jsx|tsx|css|svg)\b[\s\S]*?```/gi, '');
      out = out.replace(/```[\s\S]*?```/g, block =>
        /<(?:div|table|form|section|article|style|script|p|span|hr|br|button|input|textarea)\b/i.test(block) ? '' : block
      );

      const containerPattern = /<(div|table|form|section|article|aside|style|script)\b[^>]*>(?:(?!<\1\b)[\s\S])*?<\/\1>/gi;
      for (let i = 0; i < 12 && containerPattern.test(out); i++) {
        containerPattern.lastIndex = 0;
        out = out.replace(containerPattern, '');
      }

      out = out.replace(/<(https?:\/\/[^\s<>]+)>/gi, '$1');
      out = out
        .replace(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|li|tr|h[1-6])\s*>/gi, '\n\n')
        .replace(/<li\b[^>]*>/gi, '• ')
        .replace(/<hr\b[^>]*\/?>/gi, '')
        .replace(/<\/?[a-z][a-z0-9-]*(?:\s+[^<>]*?)?\/?>/gi, '');

      return out
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    };

    const renderFormattedText = (container, text) => {
      container.textContent = '';
      const tokenPattern = /(\*\*[^*\n]+\*\*|https?:\/\/[^\s)<>]+)/g;
      let lastIdx = 0;
      for (const match of text.matchAll(tokenPattern)) {
        const idx = match.index ?? 0;
        if (idx > lastIdx) {
          container.appendChild(document.createTextNode(text.slice(lastIdx, idx)));
        }
        const tok = match[0];
        if (tok.startsWith('**') && tok.endsWith('**')) {
          const strong = document.createElement('strong');
          strong.textContent = tok.slice(2, -2);
          container.appendChild(strong);
        } else {
          const cleanUrl = tok.replace(/[.,;:!?]+$/, '');
          const trailing = tok.slice(cleanUrl.length);
          const a = document.createElement('a');
          a.href = cleanUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = cleanUrl;
          a.style.textDecoration = 'underline';
          container.appendChild(a);
          if (trailing) container.appendChild(document.createTextNode(trailing));
        }
        lastIdx = idx + tok.length;
      }
      if (lastIdx < text.length) {
        container.appendChild(document.createTextNode(text.slice(lastIdx)));
      }
    };

    const appendBubble = (role, text, extraClass = '') => {
      const div = document.createElement('div');
      div.className = 'agent-msg agent-msg-' + role + (extraClass ? ' ' + extraClass : '');
      if (role === 'assistant' && !extraClass) renderFormattedText(div, text);
      else div.textContent = text;
      logEl.appendChild(div);
      scrollLog();
      return div;
    };

    const inferDraftFromHistory = () => {
      let foundEmail = '';
      const userNotes = [];
      for (const m of history) {
        if (m.role !== 'user') continue;
        const match = m.content.match(emailPattern);
        if (match) foundEmail = match[0];
        userNotes.push(m.content);
      }
      const prefix = activeContactProjectTitle ? '[' + activeContactProjectTitle + '] ' : '';
      return {
        name: '',
        replyEmail: foundEmail,
        message: (prefix + userNotes.join('\n\n')).trim()
      };
    };

    const fetchFreshTicket = async () => {
      if (!chatUrl) return '';
      try {
        const res = await fetch(chatUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestTicketOnly: true })
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.draftTicket === 'string' && data.draftTicket) {
            latestTicket = data.draftTicket;
            return latestTicket;
          }
        }
      } catch {
        // Handled by caller status message on send.
      }
      return latestTicket;
    };

    const renderOrUpdateDraftCard = (draft = {}, focusEmail = false) => {
      if (activeCard && !activeCard.sent) {
        if (draft.name && !activeCard.nameInput.value.trim()) activeCard.nameInput.value = draft.name;
        if (draft.replyEmail) activeCard.emailInput.value = draft.replyEmail;
        if (draft.message) activeCard.msgInput.value = draft.message;
        logEl.appendChild(activeCard.root);
        scrollLog();
        if (focusEmail) (activeCard.emailInput.value ? activeCard.msgInput : activeCard.emailInput).focus();
        return;
      }

      const uid = makeUuid().slice(0, 8);
      const card = document.createElement('div');
      card.className = 'agent-draft-card';
      card.innerHTML =
        '<div class="agent-draft-badge"></div>' +
        '<div class="agent-draft-field"><label></label><input type="text" maxlength="100" autocomplete="name"></div>' +
        '<div class="agent-draft-field"><label></label><input type="email" maxlength="254" autocomplete="email" required></div>' +
        '<div class="agent-draft-field"><label></label><textarea rows="3" maxlength="3500" required></textarea></div>' +
        '<div class="agent-draft-actions"><button type="button" class="agent-draft-send"></button><p class="agent-draft-status" role="status"></p></div>';

      const [nameField, emailField, msgField] = card.querySelectorAll('.agent-draft-field');
      card.querySelector('.agent-draft-badge').textContent = ui.cardBadge || 'Email Preview';
      const nameLabel = nameField.querySelector('label');
      const nameInput = nameField.querySelector('input');
      nameLabel.htmlFor = 'agent-draft-name-' + uid;
      nameInput.id = 'agent-draft-name-' + uid;
      nameLabel.textContent = ui.cardNameLabel || 'Name (optional)';
      nameInput.placeholder = ui.cardNamePlaceholder || '';
      nameInput.value = draft.name || '';

      const emailLabel = emailField.querySelector('label');
      const emailInput = emailField.querySelector('input');
      emailLabel.htmlFor = 'agent-draft-email-' + uid;
      emailInput.id = 'agent-draft-email-' + uid;
      emailLabel.textContent = ui.cardEmailLabel || 'Your reply email';
      emailInput.placeholder = ui.cardEmailPlaceholder || 'you@university.edu';
      emailInput.value = draft.replyEmail || '';

      const msgLabel = msgField.querySelector('label');
      const msgInput = msgField.querySelector('textarea');
      msgLabel.htmlFor = 'agent-draft-msg-' + uid;
      msgInput.id = 'agent-draft-msg-' + uid;
      msgLabel.textContent = ui.cardMessageLabel || 'Collaboration note';
      msgInput.placeholder = ui.cardMessagePlaceholder || '';
      msgInput.value =
        draft.message ||
        (draft.topic ? draft.topic + '\n' : activeContactProjectTitle ? '[' + activeContactProjectTitle + '] ' : '');

      const sendBtn = card.querySelector('.agent-draft-send');
      const statusEl = card.querySelector('.agent-draft-status');
      sendBtn.textContent = ui.cardSendLabel || 'Confirm & Send';

      const state = { root: card, nameInput, emailInput, msgInput, sent: false, submission: null };
      activeCard = state;

      const clearErr = () => {
        if (!state.sent) {
          statusEl.textContent = '';
          statusEl.classList.remove('is-error');
        }
      };
      nameInput.addEventListener('input', clearErr);
      emailInput.addEventListener('input', clearErr);
      msgInput.addEventListener('input', clearErr);

      sendBtn.addEventListener('click', async () => {
        if (state.sent || sendBtn.disabled) return;
        const fields = {
          name: nameInput.value.trim(),
          replyEmail: emailInput.value.trim(),
          message: msgInput.value.trim()
        };
        if (!mailboxExact.test(fields.replyEmail) || !fields.message) {
          statusEl.textContent = ui.cardInvalid || 'Please enter a valid reply email and message.';
          statusEl.classList.add('is-error');
          (!mailboxExact.test(fields.replyEmail) ? emailInput : msgInput).focus();
          return;
        }
        const fp = JSON.stringify(fields);
        if (state.submission?.fp !== fp) {
          state.submission = { fp, id: makeUuid() };
        }
        sendBtn.disabled = true;
        sendBtn.textContent = ui.cardSending || 'Sending…';
        statusEl.textContent = '';
        statusEl.classList.remove('is-error');
        nameInput.readOnly = true;
        emailInput.readOnly = true;
        msgInput.readOnly = true;

        try {
          const ticket = latestTicket || (await fetchFreshTicket());
          const res = await fetch(contactUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...fields,
              requestId: state.submission.id,
              draftTicket: ticket
            })
          });
          const data = await res.json().catch(() => ({}));
          if (res.status === 200 && data.accepted === true) {
            state.sent = true;
            card.classList.add('is-sent');
            sendBtn.textContent = '✓ ' + (ui.cardSentLabel || 'Delivered');
            statusEl.textContent = (ui.cardAcceptedPrefix || 'Delivered — reply to ') + fields.replyEmail;
            scrollLog();
            return;
          }
          const errMap = {
            invalid_fields: ui.cardInvalid,
            ticket_expired: ui.cardExpired,
            verification_failed: ui.cardExpired,
            request_conflict: ui.cardExpired,
            retry_expired: ui.cardExpired,
            rate_limited: ui.cardRateLimit,
            unavailable: ui.cardUnavailable,
            delivery_uncertain: ui.cardUncertain
          };
          if (data.error === 'ticket_expired' || data.error === 'verification_failed') {
            latestTicket = '';
          }
          statusEl.textContent = errMap[data.error] || ui.cardUncertain || 'Delivery could not be confirmed.';
          statusEl.classList.add('is-error');
        } catch {
          statusEl.textContent = ui.cardUncertain || 'Network error. Click Confirm & Send to retry.';
          statusEl.classList.add('is-error');
        }
        if (!state.sent) {
          nameInput.readOnly = false;
          emailInput.readOnly = false;
          msgInput.readOnly = false;
          sendBtn.disabled = false;
          sendBtn.textContent = ui.cardSendLabel || 'Confirm & Send';
        }
      });

      logEl.appendChild(card);
      scrollLog();
      if (focusEmail) (emailInput.value ? msgInput : emailInput).focus();
    };

    const sendChatTurn = async rawText => {
      const text = rawText.trim();
      if (busy || !text) return;
      busy = true;
      if (chatSend) chatSend.disabled = true;
      if (chipsWrap) chipsWrap.hidden = true;
      if (chatInput) {
        chatInput.value = '';
        chatInput.style.height = 'auto';
      }
      appendBubble('user', text);
      history.push({ role: 'user', content: text });
      const thinkingEl = appendBubble('assistant', ui.thinking || 'Thinking…', 'agent-msg-thinking');

      try {
        const res = await fetch(chatUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: history,
            ...(activeContactProjectTitle ? { projectContext: activeContactProjectTitle } : {})
          })
        });
        const data = await res.json().catch(() => ({}));
        thinkingEl.remove();
        if (typeof data.draftTicket === 'string' && data.draftTicket) {
          latestTicket = data.draftTicket;
        }
        if (res.ok && typeof data.reply === 'string' && data.reply.trim()) {
          const cleanReply =
            sanitizeAssistantReply(data.reply) ||
            (data.draft
              ? ui.cardFallbackReply || 'Please review the collaboration email preview card below.'
              : data.reply.trim());
          history.push({ role: 'assistant', content: cleanReply });
          appendBubble('assistant', cleanReply);
          if (data.draft && typeof data.draft === 'object') {
            renderOrUpdateDraftCard(data.draft, false);
          }
        } else {
          appendBubble('assistant', ui.chatUnavailable || 'Live AI Q&A is temporarily unavailable.');
          renderOrUpdateDraftCard(data.draft || inferDraftFromHistory(), true);
        }
      } catch {
        thinkingEl.remove();
        appendBubble('assistant', ui.chatNetworkError || 'Network error. Please try again.');
        renderOrUpdateDraftCard(inferDraftFromHistory(), false);
      } finally {
        busy = false;
        if (chatSend) chatSend.disabled = false;
      }
    };

    const isDock = agentDialog.classList.contains('agent-dialog-dock');
    const closeBtn = agentDialog.querySelector('.agent-close');
    const syncDockLauncher = () => {
      if (!isDock || !openBtn) return;
      const isOpen = agentDialog.open;
      openBtn.setAttribute('aria-expanded', String(isOpen));
      const nextAria = isOpen
        ? openBtn.getAttribute('data-close-aria') || 'Minimize Contact Agent Assistant'
        : openBtn.getAttribute('data-open-aria') || 'Open Contact Agent Assistant';
      openBtn.setAttribute('aria-label', nextAria);
    };

    if (isDock) {
      const closeDock = returnFocus => {
        if (agentDialog.open) agentDialog.close();
        syncDockLauncher();
        if (returnFocus) openBtn?.focus();
      };
      const openDock = () => {
        if (!agentDialog.open) {
          if (typeof agentDialog.show === 'function') agentDialog.show();
          else agentDialog.setAttribute('open', '');
        }
        syncDockLauncher();
        setTimeout(() => {
          scrollLog();
          chatInput?.focus();
        }, 30);
      };
      openBtn?.addEventListener('click', () => {
        if (agentDialog.open) closeDock(false);
        else openDock();
      });
      closeBtn?.addEventListener('click', () => closeDock(true));
      agentDialog.addEventListener('close', syncDockLauncher);
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && agentDialog.open && !document.querySelector('dialog:not(.agent-dialog-dock)[open]')) {
          event.preventDefault();
          closeDock(true);
        }
      });

      // Interactive 3D Six-Dot Octahedron launcher canvas with 3-primary-node online emerald pulse
      const dockCanvas = openBtn?.querySelector('.agent-dock-canvas');
      const dockCtx = dockCanvas?.getContext('2d');
      if (openBtn && dockCanvas && dockCtx) {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let hoverActive = false;
        let focusActive = false;
        let hoverProgress = 0;
        let rafId = 0;
        let lastFrameMs = 0;

        const lerpRgb = (a, b, t) =>
          `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(
            a[2] + (b[2] - a[2]) * t
          )})`;
        const TEAL_RGB = [0, 103, 91]; // #00675B
        const ONLINE_RGB = [16, 194, 136]; // Live online emerald

        const sizeDockCanvas = () => {
          const rect = dockCanvas.getBoundingClientRect();
          const dpr = Math.max(2, window.devicePixelRatio || 1);
          const px = Math.min(360, Math.max(64, Math.round((rect.width || 43) * dpr)));
          if (dockCanvas.width !== px || dockCanvas.height !== px) {
            dockCanvas.width = px;
            dockCanvas.height = px;
          }
        };

        const paintDockLogo = (pose, timeSec, animatePulse) => {
          const w = dockCanvas.width;
          const h = dockCanvas.height;
          if (!w || !h) return;
          const scale = Math.min(w, h) * 0.352;
          const [yaw, pitch, web] = pose;
          const sy = Math.sin(yaw), cy = Math.cos(yaw);
          const sx = Math.sin(pitch), cx = Math.cos(pitch);
          const points = vertices.map(([x, y, z], idx) => {
            const X = cy * x + sy * z, Z = cy * z - sy * x;
            const Y = cx * y - sx * Z, d = Z * cx + y * sx;
            const f = 1 / (1 - d * 0.104 * web);
            const size = 0.148 + 0.066 * d;
            const r = (1 - web) * (0.283 + 0.143 * d) + web * size * f;
            const a = clamp(0.83 + 0.315 * d + 0.13 * (1 - web) + 0.04, 0.49, 1);
            return { x: X * f, y: Y * f, d, r, a, idx, isPrimary: idx % 2 === 0 };
          });
          const center = k =>
            (Math.min(...points.map(p => p[k] - p.r)) + Math.max(...points.map(p => p[k] + p.r))) / 2;
          const midX = center('x');
          const midY = center('y');

          dockCtx.save();
          dockCtx.setTransform(1, 0, 0, 1, 0, 0);
          dockCtx.clearRect(0, 0, w, h);
          dockCtx.setTransform(scale, 0, 0, scale, w / 2 - scale * midX, h / 2 - scale * midY);

          const links = edges
            .map(([i, j, rim]) => ({
              p: points[i],
              q: points[j],
              rim,
              z: (points[i].d + points[j].d) / 2
            }))
            .sort((a, b) => a.z - b.z);

          dockCtx.strokeStyle = '#00675B';
          dockCtx.lineCap = 'round';
          for (const { p, q, rim, z } of links) {
            const near = clamp(0.5 + 0.72 * z);
            const intensity = 0.095 + 0.62 * near * near;
            const alpha = clamp((rim ? 0.2 : 0) * (1 - web) + web * intensity * 1.45);
            if (alpha <= 0.004) continue;
            dockCtx.globalAlpha = alpha;
            dockCtx.lineWidth = 0.036 + near * 0.022;
            dockCtx.beginPath();
            dockCtx.moveTo(p.x, p.y);
            dockCtx.lineTo(q.x, q.y);
            dockCtx.stroke();
          }

          for (const p of points.sort((a, b) => a.d - b.d)) {
            // Porcelain knockout gap around each vertex
            dockCtx.beginPath();
            dockCtx.arc(p.x, p.y, p.r * 1.08, 0, tau);
            dockCtx.globalAlpha = 1;
            dockCtx.fillStyle = '#F3F9F6';
            dockCtx.fill();

            if (p.isPrimary) {
              // The 3 primary foreground vertices (idx 0, 2, 4) blink/breathe in live online emerald green
              const phaseIndex = p.idx / 2; // 0, 1, 2
              const cycle = animatePulse ? ((timeSec / 2.2 - phaseIndex * 0.1) % 1 + 1) % 1 : 0.35;
              const wave = animatePulse ? Math.pow(0.5 - 0.5 * Math.cos(cycle * tau), 1.35) : 0.6;

              // Expanding online emerald halo ring around each of the 3 primary nodes
              if (wave > 0.06) {
                dockCtx.beginPath();
                dockCtx.arc(p.x, p.y, p.r * (1.06 + 0.42 * wave), 0, tau);
                dockCtx.globalAlpha = 0.32 * wave;
                dockCtx.fillStyle = '#10C288';
                dockCtx.fill();
              }

              dockCtx.beginPath();
              dockCtx.arc(p.x, p.y, p.r * (0.98 + 0.06 * wave), 0, tau);
              dockCtx.globalAlpha = 1;
              dockCtx.fillStyle = lerpRgb(TEAL_RGB, ONLINE_RGB, wave);
              dockCtx.fill();
            } else {
              dockCtx.beginPath();
              dockCtx.arc(p.x, p.y, p.r, 0, tau);
              dockCtx.globalAlpha = p.a;
              dockCtx.fillStyle = '#00675B';
              dockCtx.fill();
            }
          }
          dockCtx.restore();
        };

        const renderDockLoop = now => {
          rafId = 0;
          if (document.hidden || agentDialog.open) {
            lastFrameMs = 0;
            return;
          }
          const dt = lastFrameMs ? Math.min(0.06, (now - lastFrameMs) / 1000) : 0.016;
          lastFrameMs = now;
          const target = hoverActive || focusActive ? 1 : 0;
          const speed = target === 1 ? 1 / 0.85 : 1 / 0.9;
          if (reduceMotion.matches) {
            hoverProgress = target;
          } else if (hoverProgress < target) {
            hoverProgress = Math.min(1, hoverProgress + dt * speed);
          } else if (hoverProgress > target) {
            hoverProgress = Math.max(0, hoverProgress - dt * speed);
          }
          const currentPose = mix(face, oblique, ease(hoverProgress));
          paintDockLogo(currentPose, now / 1000, !reduceMotion.matches);

          if (!reduceMotion.matches || hoverProgress !== target) {
            rafId = requestAnimationFrame(renderDockLoop);
          }
        };

        const kickDockLoop = () => {
          if (!rafId && !document.hidden && !agentDialog.open) {
            rafId = requestAnimationFrame(renderDockLoop);
          }
        };

        openBtn.classList.add('is-3d-ready');
        sizeDockCanvas();
        paintDockLogo(face, performance.now() / 1000, !reduceMotion.matches);
        kickDockLoop();

        if ('ResizeObserver' in window) {
          new ResizeObserver(() => {
            sizeDockCanvas();
            paintDockLogo(mix(face, oblique, ease(hoverProgress)), performance.now() / 1000, !reduceMotion.matches);
          }).observe(openBtn);
        }
        openBtn.addEventListener('pointerenter', e => {
          if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
            hoverActive = true;
            kickDockLoop();
          }
        });
        openBtn.addEventListener('pointerleave', () => {
          hoverActive = false;
          kickDockLoop();
        });
        openBtn.addEventListener('focus', () => {
          if (openBtn.matches(':focus-visible')) {
            focusActive = true;
            kickDockLoop();
          }
        });
        openBtn.addEventListener('blur', () => {
          focusActive = false;
          kickDockLoop();
        });
        agentDialog.addEventListener('close', kickDockLoop);
        openBtn.addEventListener('click', () => setTimeout(kickDockLoop, 40));
        document.addEventListener('visibilitychange', kickDockLoop);
        reduceMotion.addEventListener?.('change', () => {
          paintDockLogo(mix(face, oblique, ease(hoverProgress)), performance.now() / 1000, !reduceMotion.matches);
          kickDockLoop();
        });
      }
    } else {
      openBtn?.addEventListener('click', () => {
        setTimeout(() => chatInput?.focus(), 30);
      });
    }
    chipsWrap?.addEventListener('click', event => {
      const chip = event.target.closest('button[data-prompt]');
      if (!chip) return;
      sendChatTurn(chip.dataset.prompt || '');
    });
    prepareCardBtn?.addEventListener('click', async () => {
      if (chipsWrap) chipsWrap.hidden = true;
      if (!latestTicket) await fetchFreshTicket();
      renderOrUpdateDraftCard(inferDraftFromHistory(), true);
    });
    chatInput?.addEventListener('input', () => {
      chatInput.style.height = 'auto';
      const nextHeight = Math.min(104, chatInput.scrollHeight);
      chatInput.style.height = nextHeight + 'px';
      chatInput.style.overflowY = chatInput.scrollHeight > 104 ? 'auto' : 'hidden';
    });
    chatInput?.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendChatTurn(chatInput.value);
      }
    });
    chatForm?.addEventListener('submit', event => {
      event.preventDefault();
      if (chatInput) sendChatTurn(chatInput.value);
    });
  }

  // People: one profile per person, grouped by relationship across all research areas.
  const areaFilters = document.getElementById('area-filters');
  if (areaFilters) {
    const buttons = Array.from(areaFilters.querySelectorAll('button[data-area-filter]'));
    const groups = Array.from(document.querySelectorAll('#people-list .directory-group'), section => ({
      section,
      profiles: section.querySelectorAll('[data-areas]'),
      jump: document.querySelector(`.directory-jumps a[href="#${section.id}"]`)
    }));

    function filterDirectory(area) {
      let total = 0;
      for (const {section, profiles, jump} of groups) {
        let count = 0;
        for (const profile of profiles) {
          profile.hidden = area !== 'all' && !profile.dataset.areas.split(' ').includes(area);
          if (!profile.hidden) count++;
        }
        section.hidden = count === 0;
        section.querySelector('.directory-count').textContent = count;
        if (jump) {
          jump.hidden = section.hidden;
          jump.querySelector('.directory-count').textContent = count;
        }
        total += count;
      }
      for (const btn of buttons) btn.setAttribute('aria-pressed', String(btn.dataset.areaFilter === area));
      areaFilters.querySelector('[role="status"] span').textContent = total;
      document.getElementById('people-no-match').hidden = total > 0;
    }

    // An incoming person/section anchor takes priority over a conflicting filter.
    function selectArea(requested, fromLink) {
      const url = new URL(window.location.href);
      let area = buttons.some(btn => btn.dataset.areaFilter === requested) ? requested : 'all';
      filterDirectory(area);
      const target = hashTarget();
      if (target?.closest('#people-list [hidden]')) {
        if (fromLink) {
          area = 'all';
          filterDirectory(area);
          target.scrollIntoView();
        } else {
          url.hash = '';
        }
      }
      if (area === 'all') url.searchParams.delete('area');
      else url.searchParams.set('area', area);
      if (url.href !== window.location.href) window.history.replaceState(null, '', url);
      syncLanguageLinks();
    }

    const readArea = () => selectArea(new URLSearchParams(window.location.search).get('area'), true);
    for (const btn of buttons) btn.addEventListener('click', () => selectArea(btn.dataset.areaFilter, false));
    areaFilters.hidden = false;
    readArea();
    window.addEventListener('popstate', readArea);
    window.addEventListener('hashchange', readArea);
  }

  // Projects interactive filtering & collapsible search
  const projectGrid = document.getElementById('project-results');
  if (projectGrid) {
    const params = new URLSearchParams(window.location.search);
    let activeTheme = params.get('theme') || '';
    let activeQuery = params.get('q') || '';
    const searchToggle = document.getElementById('project-search-toggle');
    const searchPanel = document.getElementById('project-search-panel');
    const searchForm = document.getElementById('project-search-form');
    const searchInput = document.getElementById('project-search');
    const themeButtons = Array.from(document.querySelectorAll('#project-filters button[data-theme]'));
    const resetBtn = document.getElementById('project-reset');
    const countNode = document.getElementById('project-count');
    const cards = Array.from(projectGrid.querySelectorAll('.project-card'));
    const emptyDefault = document.getElementById('project-empty-default');
    const emptyNoMatch = document.getElementById('project-empty-nomatch');
    const countSuffix = projectGrid.getAttribute('data-count-suffix') || 'projects';
    const countSingular = projectGrid.getAttribute('data-count-singular') || countSuffix;

    if (!themeButtons.some(btn => btn.getAttribute('data-theme') === activeTheme)) {
      activeTheme = '';
    }

    const setSearchOpen = (open, focusInput) => {
      if (!searchPanel || !searchToggle) return;
      searchPanel.hidden = !open;
      searchToggle.setAttribute('aria-expanded', String(open));
      const sym = searchToggle.querySelector('.disclosure-symbol');
      if (sym) sym.textContent = open ? '−' : '+';
      if (open && focusInput && searchInput) searchInput.focus();
    };

    if (searchToggle && searchPanel) {
      if (activeQuery && searchInput) {
        searchInput.value = activeQuery;
        setSearchOpen(true, false);
      }
      searchToggle.addEventListener('click', () => {
        const isOpen = searchToggle.getAttribute('aria-expanded') === 'true';
        setSearchOpen(!isOpen, !isOpen);
      });
    }

    const syncProjectUrl = () => {
      if (!window.history?.replaceState) return;
      const next = new URLSearchParams();
      if (activeTheme) next.set('theme', activeTheme);
      if (activeQuery.trim()) next.set('q', activeQuery.trim());
      const qs = next.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
      syncLanguageLinks();
    };

    const applyProjectFilters = updateHistory => {
      const q = activeQuery.toLocaleLowerCase().trim();
      let visibleCount = 0;
      for (const card of cards) {
        const cardThemes = (card.getAttribute('data-themes') || '').split(',').filter(Boolean);
        const cardSearch = (card.getAttribute('data-search') || card.textContent || '').toLocaleLowerCase();
        const themeOk = !activeTheme || cardThemes.includes(activeTheme);
        const queryOk = !q || cardSearch.includes(q);
        const show = themeOk && queryOk;
        card.hidden = !show;
        if (show) visibleCount += 1;
      }
      for (const btn of themeButtons) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-theme') === activeTheme));
      }
      const isFiltered = Boolean(activeTheme || q);
      if (resetBtn) resetBtn.hidden = !isFiltered;
      if (countNode) {
        const word = visibleCount === 1 ? countSingular : countSuffix;
        countNode.textContent = String(visibleCount) + ' ' + word;
      }
      if (cards.length === 0) {
        if (emptyDefault) emptyDefault.hidden = false;
        if (emptyNoMatch) emptyNoMatch.hidden = true;
      } else {
        if (emptyDefault) emptyDefault.hidden = true;
        if (emptyNoMatch) emptyNoMatch.hidden = visibleCount > 0 || !isFiltered;
      }
      if (updateHistory) syncProjectUrl();
    };

    for (const btn of themeButtons) {
      btn.addEventListener('click', () => {
        activeTheme = btn.getAttribute('data-theme') || '';
        applyProjectFilters(true);
      });
    }
    searchInput?.addEventListener('input', () => {
      activeQuery = searchInput.value;
      applyProjectFilters(true);
    });
    searchForm?.addEventListener('submit', event => {
      event.preventDefault();
      if (searchInput) activeQuery = searchInput.value;
      applyProjectFilters(true);
    });
    resetBtn?.addEventListener('click', () => {
      activeTheme = '';
      activeQuery = '';
      if (searchInput) searchInput.value = '';
      applyProjectFilters(true);
    });
    window.addEventListener('popstate', () => {
      const p = new URLSearchParams(window.location.search);
      const t = p.get('theme') || '';
      activeTheme = themeButtons.some(b => b.getAttribute('data-theme') === t) ? t : '';
      activeQuery = p.get('q') || '';
      if (searchInput) searchInput.value = activeQuery;
      applyProjectFilters(false);
    });
    applyProjectFilters(false);
  }

  // Publications interactive type filtering
  const pubContainer = document.getElementById('publication-results');
  const pubStrip = document.getElementById('publication-filter-strip');
  if (pubContainer && pubStrip && !pubStrip.hidden) {
    let activeType = '';
    const typeButtons = Array.from(document.querySelectorAll('#publication-filters button[data-type]'));
    const pubReset = document.getElementById('publication-reset');
    const pubCount = document.getElementById('publication-count');
    const pubItems = Array.from(pubContainer.querySelectorAll('.publication'));
    const pubGroups = Array.from(pubContainer.querySelectorAll('[data-publication-group]'));
    const pubEmptyDefault = document.getElementById('publication-empty-default');
    const pubEmptyNoMatch = document.getElementById('publication-empty-nomatch');
    const pubSuffix = pubContainer.getAttribute('data-count-suffix') || 'publications';
    const pubSingular = pubContainer.getAttribute('data-count-singular') || pubSuffix;

    const applyPublicationFilters = () => {
      let visible = 0;
      for (const item of pubItems) {
        const t = item.getAttribute('data-type') || '';
        const show = !activeType || t === activeType;
        item.hidden = !show;
        if (show) visible += 1;
      }
      for (const group of pubGroups) {
        const anyVisible = Array.from(group.querySelectorAll('.publication')).some(row => !row.hidden);
        group.hidden = !anyVisible;
      }
      for (const btn of typeButtons) {
        btn.setAttribute('aria-pressed', String((btn.getAttribute('data-type') || '') === activeType));
      }
      if (pubReset) pubReset.hidden = !activeType;
      if (pubCount) {
        const word = visible === 1 ? pubSingular : pubSuffix;
        pubCount.textContent = String(visible) + ' ' + word;
      }
      if (pubItems.length === 0) {
        if (pubEmptyDefault) pubEmptyDefault.hidden = false;
        if (pubEmptyNoMatch) pubEmptyNoMatch.hidden = true;
      } else {
        if (pubEmptyDefault) pubEmptyDefault.hidden = true;
        if (pubEmptyNoMatch) pubEmptyNoMatch.hidden = visible > 0 || !activeType;
      }
    };

    for (const btn of typeButtons) {
      btn.addEventListener('click', () => {
        activeType = btn.getAttribute('data-type') || '';
        applyPublicationFilters();
      });
    }
    pubReset?.addEventListener('click', () => {
      activeType = '';
      applyPublicationFilters();
    });
    applyPublicationFilters();
  }

  syncLanguageLinks();
})();
