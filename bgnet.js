/* Site background (2026-12-07): faint drifting nodes and wires behind every page.
   While "Run this page" plays (html.running) the network brightens, packets run along the wires
   and the run button gets a glowing core. Pauses when the tab is hidden; one still frame for reduced motion. */
(function () {
  'use strict';
  var cv = document.getElementById('bg-net');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d'), root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var nodes = [], pulses = [], W = 0, H = 0, raf = 0, boost = 0, col = {}, colT = 0;

  function readColors() {
    var s = getComputedStyle(root);
    col.node = s.getPropertyValue('--net-node').trim() || '#9aa3b8';
    col.run = s.getPropertyValue('--rc-a').trim() || '#46c8ff';
    col.pkt = s.getPropertyValue('--accent').trim() || '#ff6d3f';
    col.a = parseFloat(s.getPropertyValue('--net-alpha')) || .5;
  }
  function size() {
    var dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.round(Math.min(70, Math.max(18, W * H / 26000)));
    while (nodes.length < want) nodes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .16, vy: (Math.random() - .5) * .16, r: 1 + Math.random() * 1.4 });
    nodes.length = want; pulses.length = 0;
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function frame(now) {
    if (now - colT > 1000) { readColors(); colT = now; }
    var running = root.classList.contains('running') && !root.classList.contains('run-paused');
    boost = mix(boost, running ? 1 : 0, .05);
    var D = mix(130, 170, boost), lineA = mix(.17, .34, boost) * col.a, dotA = mix(.42, .75, boost) * col.a;
    ctx.clearRect(0, 0, W, H);
    var spd = mix(1, 1.8, boost);
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i]; n.x += n.vx * spd; n.y += n.vy * spd;
      if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
      if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;
    }
    var lc = boost > .5 ? col.run : col.node;
    ctx.lineWidth = 1; ctx.strokeStyle = lc;
    for (i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) {
      var p = nodes[i], q = nodes[j], dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
      if (d2 < D * D) {
        var d = Math.sqrt(d2);
        ctx.globalAlpha = (1 - d / D) * lineA; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        if (Math.random() < mix(.00015, .002, boost) && pulses.length < mix(3, 16, boost)) pulses.push({ a: p, b: q, t: 0 });
      }
    }
    ctx.fillStyle = col.pkt;
    for (i = pulses.length - 1; i >= 0; i--) {
      var u = pulses[i]; u.t += .011; if (u.t >= 1) { pulses.splice(i, 1); continue; }
      ctx.globalAlpha = Math.sin(u.t * Math.PI) * mix(.35, .9, boost) * col.a * 1.6;
      ctx.beginPath(); ctx.arc(u.a.x + (u.b.x - u.a.x) * u.t, u.a.y + (u.b.y - u.a.y) * u.t, 2.2, 0, 6.283); ctx.fill();
    }
    if (boost > .05) {   /* glow halo around each dot while running */
      ctx.fillStyle = col.run;
      for (i = 0; i < nodes.length; i++) { ctx.globalAlpha = .16 * boost * col.a; ctx.beginPath(); ctx.arc(nodes[i].x, nodes[i].y, nodes[i].r * 4.5, 0, 6.283); ctx.fill(); ctx.globalAlpha = .08 * boost * col.a; ctx.beginPath(); ctx.arc(nodes[i].x, nodes[i].y, nodes[i].r * 8, 0, 6.283); ctx.fill(); }
    }
    ctx.fillStyle = lc; ctx.globalAlpha = dotA;
    for (i = 0; i < nodes.length; i++) { ctx.beginPath(); ctx.arc(nodes[i].x, nodes[i].y, nodes[i].r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    raf = (!reduce.matches && !document.hidden) ? requestAnimationFrame(frame) : 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  readColors(); size(); kick();
  window.addEventListener('resize', function () { size(); if (reduce.matches) frame(performance.now()); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
  new MutationObserver(function () { colT = 0; if (reduce.matches) frame(performance.now() + 2000); else kick(); })
    .observe(root, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-mode'] });
})();
