/* Raphael (v2, 2026-12-07): a pretend AI assistant. No API.
   Full-screen, one line at a time over a drifting node network. She "thinks", tells the visitor what their
   browser already shares, then politely keeps her tokens and points to the real answers.
   Nothing is stored. The only outside call is one IP lookup (ipwho.is, then ipapi.co), made after the first question. */
(function () {
  'use strict';
  var PORTRAIT = 'assets/raphael/portrait.webp';   /* e.g. 'assets/raphael/portrait.webp' — shown inside the core when set */

  var stage = document.getElementById('rc-stage');
  if (!stage) return;
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var form = $('rc-form'), input = $('rc-input'), line = $('rc-line'), think = $('rc-think'), step = $('rc-step'),
      asked = $('rc-asked'), end = $('rc-end'), chips = $('rc-chips'), skip = $('rc-skip'), canvas = $('rc-net');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (PORTRAIT) document.querySelectorAll('.rc-core-lg, .rc-core-sm').forEach(function (c) {
    var im = new Image(); im.alt = ''; im.src = PORTRAIT; im.onerror = function () { im.remove(); }; c.appendChild(im);
  });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- a run can be cancelled (close) or fast-forwarded (skip) ---------- */
  var run = 0, fast = false, pending = null;
  function wait(ms) {
    var my = run;
    return new Promise(function (res, rej) {
      var done = function () { pending = null; if (my !== run) rej('cancelled'); else res(); };
      var t = setTimeout(done, fast ? 0 : (reduce.matches ? Math.min(ms, 400) : ms));
      pending = { t: t, done: done };
    });
  }
  function skipNow() { fast = true; if (pending) { clearTimeout(pending.t); pending.done(); } }
  function say(html, hold, last) {   /* fade the current line out, the new one in, then hold it */
    if (fast && !last) return Promise.resolve();   /* Skip: go straight to the closing line */
    line.classList.add('out');
    return wait(line.textContent ? 500 : 0).then(function () { line.innerHTML = html; line.classList.remove('out'); return wait(hold || 2600); });
  }

  /* ---------- what the browser already shares ---------- */
  var net = null;
  function getJSON(url, ms) {
    var ctl = ('AbortController' in window) ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' }).then(function (r) { clearTimeout(t); if (!r.ok) throw r.status; return r.json(); });
  }
  function lookup() {
    if (net) return Promise.resolve(net);
    return getJSON('https://ipwho.is/', 4000).then(function (d) {
      if (!d || d.success === false) throw 'ipwho';
      return { ip: d.ip, city: d.city, country: d.country, isp: d.connection && (d.connection.isp || d.connection.org) };
    }).catch(function () {
      return getJSON('https://ipapi.co/json/', 4000).then(function (d) { return { ip: d.ip, city: d.city, country: d.country_name, isp: d.org }; });
    }).then(function (x) { net = x || {}; return net; }, function () { net = {}; return net; });
  }
  function device() {
    var ua = navigator.userAgent || '', os = '', br = '';
    if (/Android/i.test(ua)) os = 'an Android phone'; else if (/iPhone/i.test(ua)) os = 'an iPhone'; else if (/iPad/i.test(ua)) os = 'an iPad';
    else if (/Windows/i.test(ua)) os = 'a Windows computer'; else if (/Mac OS X|Macintosh/i.test(ua)) os = navigator.maxTouchPoints > 1 ? 'an iPad' : 'a Mac';
    else if (/CrOS/i.test(ua)) os = 'a Chromebook'; else if (/Linux/i.test(ua)) os = 'a Linux computer';
    br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : navigator.brave ? 'Brave' : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
    return { os: os, br: br };
  }
  function script(n) {
    var L = [], d = device();
    L.push('Before I answer, here’s what your browser told me the moment you arrived.');
    if (n.city || n.country) L.push('You’re visiting from <b>' + esc([n.city, n.country].filter(Boolean).join(', ')) + '</b>.');
    if (n.ip) L.push('Your IP address is <b>' + esc(n.ip) + '</b>.');
    if (n.isp) L.push('You’re connected through <b>' + esc(n.isp) + '</b>.');
    try { L.push('It’s <b>' + esc(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) + '</b> on your side.'); } catch (e) {}
    if (d.os) L.push('You’re on <b>' + esc(d.os) + '</b>' + (d.br ? ', browsing with <b>' + esc(d.br) + '</b>' : '') + '.');
    var cores = navigator.hardwareConcurrency, mem = navigator.deviceMemory;
    if (cores) L.push('It runs on <b>' + cores + ' processor cores</b>' + (mem ? ' with about <b>' + mem + ' GB</b> of memory' : '') + '.');
    var c = navigator.connection; if (c && c.effectiveType) L.push('And your connection is running at <b>' + esc(c.effectiveType.toUpperCase()) + '</b> speed.');
    L.push('Don’t worry, none of this was saved. Any website can see this much.');
    return L;
  }

  /* ---------- the act ---------- */
  var STEPS = ['Reading your question', 'Checking Joe’s notes', 'Asking Senku to research it', 'Kenshin is checking it’s safe', 'Putting an answer together'];
  var count = 0;
  function show(el, on) { el.hidden = !on; }
  function ask(q) {
    run++; fast = false; count++;
    var first = count === 1;
    show(form, false); show(chips, false); show(end, false); show(skip, false);
    asked.innerHTML = 'You asked: <q>' + esc(q) + '</q>'; show(asked, true);
    line.textContent = ''; show(think, true);
    var i = 0; step.textContent = STEPS[0];
    var tick = setInterval(function () { i = Math.min(i + 1, STEPS.length - 1); step.textContent = STEPS[i]; }, 1300);
    var started = Date.now();
    return lookup().then(function (n) {
      return wait(Math.max(0, (first ? 6500 : 3000) - (Date.now() - started))).then(function () { return n; });
    }).then(function (n) {
      clearInterval(tick); show(think, false); show(skip, true);
      var L = first ? script(n) : ['Nice try :) I’m still saving my tokens for Joe’s clients.'];
      return L.reduce(function (p, html) { return p.then(function () { return say(html, 2900); }); }, Promise.resolve());
    }).then(function () {
      fast = false;
      if (!first) return say('Joe can answer that one himself. He’s one click away.', 900, true);
      /* the beat: 'As for your question' … dots one by one … pause … the payoff */
      return say('As for your question<span class="rc-beat"></span>', 500, true).then(function () {
        var beat = line.querySelector('.rc-beat');
        return [0, 1, 2].reduce(function (p) { return p.then(function () { beat.textContent += '.'; return wait(520); }); }, Promise.resolve());
      }).then(function () { return wait(900); }).then(function () {
        return say('<span class="rc-payoff">I’d rather not spend tokens guessing when Joe can answer it properly himself.</span> He’s one click away.', 900, true);
      });
    }).then(function () { show(skip, false); show(end, true); var b = end.querySelector('.btn'); if (b) b.focus({ preventScroll: true }); })
      .catch(function () { clearInterval(tick); });
  }

  function reset() {
    run++; line.textContent = ''; line.classList.remove('out');
    show(asked, false); show(think, false); show(end, false); show(skip, false); show(form, true); show(chips, true);
    input.value = '';
  }

  /* ---------- node network background ---------- */
  var ctx = canvas.getContext && canvas.getContext('2d'), nodes = [], pulses = [], raf = 0, W = 0, H = 0, dpr = 1;
  function css(v) { return getComputedStyle(root).getPropertyValue(v).trim(); }
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.round(Math.min(90, Math.max(28, W * H / 16000)));
    nodes = []; for (var k = 0; k < want; k++) nodes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22, r: 1.2 + Math.random() * 1.8 });
    pulses = [];
  }
  function frame() {
    var A = css('--rc-a') || '#46c8ff', O = css('--accent') || '#ff6d3f', D = 150;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < nodes.length; i++) {
      var a = nodes[i]; a.x += a.vx; a.y += a.vy;
      if (a.x < -20) a.x = W + 20; if (a.x > W + 20) a.x = -20; if (a.y < -20) a.y = H + 20; if (a.y > H + 20) a.y = -20;
    }
    ctx.lineWidth = 1;
    for (i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) {
      var p = nodes[i], q = nodes[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < D) {
        ctx.globalAlpha = (1 - d / D) * .35; ctx.strokeStyle = A; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        if (!reduce.matches && Math.random() < .0009 && pulses.length < 14) pulses.push({ a: p, b: q, t: 0 });
      }
    }
    for (i = pulses.length - 1; i >= 0; i--) {   /* little packets running along the wires, like a workflow */
      var u = pulses[i]; u.t += .012; if (u.t >= 1) { pulses.splice(i, 1); continue; }
      ctx.globalAlpha = Math.sin(u.t * Math.PI) * .9; ctx.fillStyle = O;
      ctx.beginPath(); ctx.arc(u.a.x + (u.b.x - u.a.x) * u.t, u.a.y + (u.b.y - u.a.y) * u.t, 2.4, 0, 6.283); ctx.fill();
    }
    for (i = 0; i < nodes.length; i++) { ctx.globalAlpha = .75; ctx.fillStyle = A; ctx.beginPath(); ctx.arc(nodes[i].x, nodes[i].y, nodes[i].r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (!reduce.matches && !stage.hidden) raf = requestAnimationFrame(frame);
  }
  function startNet() { if (!ctx) return; cancelAnimationFrame(raf); size(); frame(); }
  window.addEventListener('resize', function () { if (!stage.hidden) startNet(); });

  /* ---------- open / close ---------- */
  var opener = null;
  function open(from) {
    if (!stage.hidden) return;
    opener = from || document.activeElement; reset();
    stage.hidden = false; stage.classList.remove('closing'); root.classList.add('rc-open');
    startNet();
    setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 80);
  }
  function close() {
    if (stage.hidden) return;
    run++; stage.classList.add('closing');
    setTimeout(function () { stage.hidden = true; stage.classList.remove('closing'); root.classList.remove('rc-open'); cancelAnimationFrame(raf); if (opener && opener.focus) opener.focus(); }, reduce.matches ? 0 : 240);
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); var q = input.value.trim(); if (q) ask(q); });
  chips.addEventListener('click', function (e) { var c = e.target.closest('[data-rc-q]'); if (c) ask(c.dataset.rcQ); });
  skip.addEventListener('click', skipNow);
  stage.addEventListener('click', function (e) {
    if (e.target.closest('[data-rc-close]')) { close(); return; }
    if (e.target.closest('[data-rc-again]')) { reset(); input.focus(); return; }
    if (e.target.closest('[data-rc-leave], .btn-book')) close();   /* app.js turns the booking button into a link without our attribute */
  });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-rc-open]'); if (b) { e.preventDefault(); open(b); } });
  document.addEventListener('keydown', function (e) {
    if (e.altKey && (e.key === 'r' || e.key === 'R')) { e.preventDefault(); if (stage.hidden) open(); else close(); }
    else if (e.key === 'Escape' && !stage.hidden) { e.preventDefault(); close(); }
    else if (e.key === 'Tab' && !stage.hidden) {   /* keep keyboard focus inside Raphael */
      var f = Array.prototype.filter.call(stage.querySelectorAll('button, a[href], input'), function (x) { return x.offsetParent !== null; });
      if (!f.length) return; var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();
