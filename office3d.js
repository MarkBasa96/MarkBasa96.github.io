/* Joe's AI office, first person (2026-12-07, first slice).
   A retro pixel 3D walk-around: you play Joe, a long hallway with a door per agent, themed rooms,
   a kitchen with a rec corner, and the agents as NPCs you can talk to or ignore.
   Everything is drawn in code (no model files, no paid assets): pixel textures on canvases, rendered at
   a low resolution and scaled up with hard pixels. Three.js r128 (assets/brain/three.min.js), loaded only
   when someone presses "Enter the office". Scripted and offline: nothing here is live.
   First slice: Jarvis, Kenshin and Senku have finished rooms; the other doors are locked for now and their
   owners hang out in the kitchen, the hallway or at the front desk. */
(function () {
  'use strict';
  var THREE = window.THREE; if (!THREE) return;
  var root = document.documentElement;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var touchMQ = window.matchMedia('(pointer: coarse)');
  function team() { return window.JBTeam || {}; }
  function calm() { return reduceMQ.matches; }
  function touch() { return touchMQ.matches; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nameOf(id) { var g = team().data && team().data(id); return g ? g.name : id.charAt(0).toUpperCase() + id.slice(1); }

  /* ---------------- pixel textures, drawn in code ---------------- */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw(g, w, h);
    var t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function rgb(c, k) { k = k == null ? 1 : k; return 'rgb(' + Math.max(0, Math.min(255, Math.round(c[0] * k))) + ',' + Math.max(0, Math.min(255, Math.round(c[1] * k))) + ',' + Math.max(0, Math.min(255, Math.round(c[2] * k))) + ')'; }
  function speckle(g, w, h, base, v) { for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { g.fillStyle = rgb(base, 1 + (rnd() - .5) * v); g.fillRect(x, y, 1, 1); } }
  function px(g, x, y, w, h, c) { g.fillStyle = typeof c === 'string' ? c : rgb(c); g.fillRect(x, y, w, h); }

  var TX = {};
  function makeTextures() {
    TX.carpet = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [38, 70, 78], .18); for (var i = 0; i < 32; i += 8) { px(g, i, 0, 1, 32, [32, 60, 67]); } });
    TX.wood = canvasTex(32, 32, function (g) {
      for (var r = 0; r < 4; r++) { var base = [[150, 96, 58], [138, 88, 52], [160, 104, 62], [144, 92, 55]][r];
        for (var y = r * 8; y < r * 8 + 8; y++) for (var x = 0; x < 32; x++) { px(g, x, y, 1, 1, rgb(base, 1 + (rnd() - .5) * .12 + (y % 8 === 7 ? -.35 : 0))); }
        px(g, (r * 11) % 32, r * 8, 1, 8, [92, 56, 32]); }
    });
    TX.checker = canvasTex(32, 32, function (g) { for (var y = 0; y < 2; y++) for (var x = 0; x < 2; x++) { var c = (x + y) % 2 ? [196, 98, 72] : [236, 226, 204]; for (var yy = 0; yy < 16; yy++) for (var xx = 0; xx < 16; xx++) px(g, x * 16 + xx, y * 16 + yy, 1, 1, rgb(c, 1 + (rnd() - .5) * .08)); } });
    TX.tileW = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [232, 236, 238], .05); px(g, 0, 0, 32, 1, [190, 196, 202]); px(g, 0, 16, 32, 1, [190, 196, 202]); px(g, 0, 0, 1, 32, [190, 196, 202]); px(g, 16, 0, 1, 32, [190, 196, 202]); });
    TX.metal = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [44, 50, 60], .12); for (var y = 2; y < 32; y += 6) for (var x = (y % 12 ? 2 : 5); x < 32; x += 6) { px(g, x, y, 2, 1, [70, 78, 92]); } px(g, 0, 0, 32, 1, [28, 32, 40]); px(g, 0, 0, 1, 32, [28, 32, 40]); });
    TX.navyFloor = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [30, 38, 62], .12); px(g, 0, 0, 32, 1, [60, 110, 170]); px(g, 0, 0, 1, 32, [60, 110, 170]); });
    TX.ceil = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [196, 196, 190], .06); px(g, 0, 0, 32, 1, [150, 150, 146]); px(g, 0, 0, 1, 32, [150, 150, 146]); });
    TX.ceilDark = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [40, 44, 52], .1); px(g, 0, 0, 32, 1, [26, 28, 34]); px(g, 0, 0, 1, 32, [26, 28, 34]); });
    TX.light = canvasTex(16, 16, function (g) { px(g, 0, 0, 16, 16, [150, 150, 146]); px(g, 1, 1, 14, 14, [255, 250, 226]); px(g, 1, 7, 14, 1, [228, 222, 196]); });
    function wall(base, board, trim, deco) {
      return canvasTex(32, 64, function (g, w, h) { speckle(g, w, h, base, .07); if (deco) deco(g); px(g, 0, 56, 32, 8, board); px(g, 0, 55, 32, 1, rgb(board, 1.3)); if (trim) px(g, 0, 0, 32, 2, trim); });
    }
    TX.wHall = wall([214, 203, 182], [96, 70, 50], [160, 150, 132]);
    TX.wLobby = wall([222, 196, 160], [110, 76, 52], [170, 140, 110], function (g) { for (var x = 0; x < 32; x += 4) px(g, x, 30, 2, 26, [206, 180, 146]); });
    TX.wKitchen = wall([196, 222, 204], [80, 96, 88], null, function (g) { for (var y = 24; y < 56; y += 6) px(g, 0, y, 32, 1, [168, 196, 178]); for (var y2 = 24; y2 < 56; y2 += 6) for (var x = (y2 % 12 ? 0 : 4); x < 32; x += 8) px(g, x, y2, 1, 6, [168, 196, 178]); });
    TX.wNavy = wall([36, 48, 80], [20, 26, 44], [80, 150, 220], function (g) { for (var x = 0; x < 32; x += 16) px(g, x, 0, 1, 56, [52, 70, 112]); px(g, 0, 40, 32, 1, [70, 140, 210]); });
    TX.wConcrete = wall([62, 66, 74], [30, 32, 38], null, function (g) { for (var i = 0; i < 6; i++) px(g, Math.floor(rnd() * 30), Math.floor(rnd() * 50), 2, 1, [48, 52, 58]); px(g, 0, 28, 32, 1, [52, 56, 62]); });
    TX.wLab = wall([228, 232, 234], [120, 140, 150], [180, 200, 210], function (g) { px(g, 0, 36, 32, 2, [120, 200, 190]); });
  }
  function textTex(w, h, bg, lines) {   /* small text signs: [text, color, px size, y] */
    return canvasTex(w, h, function (g) {
      px(g, 0, 0, w, h, bg);
      lines.forEach(function (l) { g.fillStyle = l[1]; g.font = 'bold ' + l[2] + 'px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l[0], w / 2, l[3]); });
    });
  }
  function screenTex(fg, bg, rows) {   /* a monitor full of "code" bars */
    return canvasTex(64, 40, function (g) {
      px(g, 0, 0, 64, 40, bg);
      for (var y = 3; y < 37; y += 3) { var x = 3 + Math.floor(rnd() * 3) * 3, len = 8 + Math.floor(rnd() * 40); px(g, x, y, Math.min(len, 58 - x), 1, rnd() < .15 ? '#ffd36b' : fg); }
      if (rows) px(g, 0, 0, 64, 4, rows);
    });
  }
  function doorTex(id, locked, label, sub) {
    var c = document.createElement('canvas'); c.width = 64; c.height = 128;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    speckle(g, 64, 128, locked ? [128, 92, 64] : [150, 106, 70], .08);
    px(g, 6, 50, 52, 30, [110, 78, 52]); px(g, 6, 86, 52, 36, [110, 78, 52]); px(g, 8, 52, 48, 26, [140, 100, 66]); px(g, 8, 88, 48, 32, [140, 100, 66]);
    px(g, 6, 8, 52, 34, '#1d1b24'); px(g, 8, 10, 48, 30, '#f4ecd8');
    g.fillStyle = '#1d1b24'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace'; g.fillText(label.toUpperCase(), 32, 20);
    g.font = (sub.length > 11 ? '6px' : '7px') + ' ui-monospace, Menlo, Consolas, monospace'; g.fillText(sub, 32, 32, 46);
    px(g, 50, 72, 6, 4, '#d8c070'); px(g, 51, 76, 2, 2, '#8a7020');
    px(g, 50, 44, 4, 4, locked ? '#e0503c' : '#4fd08a');
    var t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
  }

  /* ---------------- the floor plan: a grid of 1 m cells ---------------- */
  var GW = 21, GH = 58, WALL_H = 3, grid = [];
  var REG = {   /* floor, wall, ceiling, tint */
    hall: ['carpet', 'wHall', 'ceil', [1, 1, 1]], lobby: ['wood', 'wLobby', 'ceil', [1, .97, .92]], kitchen: ['checker', 'wKitchen', 'ceil', [1, 1, .97]],
    jarvis: ['navyFloor', 'wNavy', 'ceilDark', [.85, .92, 1.1]], kenshin: ['metal', 'wConcrete', 'ceilDark', [.8, .9, .82]], senku: ['tileW', 'wLab', 'ceil', [1, 1, 1]]
  };
  /* rooms from the lobby end (south) to the kitchen (north). Left side: doors in column 8; right side: column 12. */
  var LEFT = ['jarvis', 'senku', 'levi', 'rohan', 'kuroko'], RIGHT = ['kenshin', 'raphael', 'nami', 'erina', 'gym'];
  var OPEN = { jarvis: 1, senku: 1, kenshin: 1 };
  var ROOMNAME = { jarvis: 'Command centre', senku: 'Research lab', kenshin: 'Security den', levi: 'Team lead', rohan: 'Writer’s nook', kuroko: 'Editing bay', raphael: 'Front office', nami: 'Money desk', erina: 'Design studio', gym: 'Opening soon' };
  var HANGOUT = { levi: 'in the hallway', rohan: 'in the kitchen', kuroko: 'in the kitchen', nami: 'in the kitchen', erina: 'in the kitchen', raphael: 'at the front desk' };
  function C(x, z) { return (x < 0 || z < 0 || x >= GW || z >= GH) ? null : grid[z * GW + x]; }
  function carve(x0, z0, x1, z1, reg) { for (var z = z0; z <= z1; z++) for (var x = x0; x <= x1; x++) grid[z * GW + x] = { solid: false, reg: reg }; }
  function roomRows(i) { var z0 = 43 - 8 * i; return [z0, z0 + 6]; }
  function buildGrid() {
    grid = []; for (var i = 0; i < GW * GH; i++) grid.push({ solid: true });
    carve(1, 1, 19, 9, 'kitchen'); carve(9, 10, 11, 50, 'hall'); carve(4, 51, 16, 56, 'lobby');
    for (var r = 0; r < 5; r++) {
      var rr = roomRows(r);
      if (OPEN[LEFT[r]]) carve(1, rr[0], 7, rr[1], LEFT[r]);
      if (OPEN[RIGHT[r]]) carve(13, rr[0], 19, rr[1], RIGHT[r]);
      grid[(rr[0] + 3) * GW + 8] = { solid: true, reg: 'hall', door: 1 }; grid[(rr[0] + 3) * GW + 12] = { solid: true, reg: 'hall', door: 1 };   /* doorways (the real door objects come later) */
    }
  }

  /* ---------------- scene ---------------- */
  var scene, camera, renderer, canvas, stage, built = false, solids = [], items = [], npcs = [], doors = [], blinkers = [];
  var mats = {};
  function M(key, fn) { if (!mats[key]) mats[key] = fn(); return mats[key]; }
  function lam(color, map, emissive) { return new THREE.MeshLambertMaterial({ color: color, map: map || null, emissive: emissive || 0 }); }
  function glow(color, map) { return new THREE.MeshBasicMaterial({ color: color, map: map || null }); }

  function buildWorld() {
    makeTextures(); buildGrid();
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1018); scene.fog = new THREE.Fog(0x0d1018, 5, 24);
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x404058, .95)); scene.add(new THREE.AmbientLight(0xffffff, .35));
    var sun = new THREE.DirectionalLight(0xffffff, .35); sun.position.set(.4, 1, .25); scene.add(sun);
    buildShell(); buildDoors(); buildLobby(); buildHall(); buildKitchen(); buildJarvis(); buildKenshin(); buildSenku(); buildNPCs();
    built = true;
  }

  /* walls, floors and ceilings as merged quads: one mesh per texture, shaded per face like an old shooter */
  function buildShell() {
    var groups = {};
    function G(tex) { if (!groups[tex]) groups[tex] = { p: [], u: [], c: [] }; return groups[tex]; }
    function quad(tex, v, shade, tint) {   /* v: 4 corners BL, BR, TR, TL as [x,y,z]; per-vertex shade */
      var g = G(tex), uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      [0, 1, 2, 0, 2, 3].forEach(function (i) {
        g.p.push(v[i][0], v[i][1], v[i][2]); g.u.push(uv[i][0], uv[i][1]);
        var s = shade[i]; g.c.push(s * tint[0], s * tint[1], s * tint[2]);
      });
    }
    function open(x, z) { var c = C(x, z); return c && (!c.solid || c.door); }
    for (var z = 0; z < GH; z++) for (var x = 0; x < GW; x++) {
      var c = C(x, z); if (!open(x, z)) continue;
      var R = REG[c.reg] || REG.hall, tint = R[3], H = WALL_H;
      var lit = (c.reg === 'hall' && x === 10 && z % 4 === 0) || (c.reg !== 'hall' && c.reg !== 'kitchen' && (x === 4 || x === 16) && (z % 8 === 46 % 8)) || (c.reg === 'kitchen' && x % 5 === 0 && z % 4 === 1) || (c.reg === 'lobby' && x % 4 === 0 && z === 53);
      quad(R[0], [[x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z]], [.92, .92, .92, .92], tint);
      quad(lit ? 'light' : R[2], [[x, H, z], [x + 1, H, z], [x + 1, H, z + 1], [x, H, z + 1]], lit ? [1.1, 1.1, 1.1, 1.1] : [.72, .72, .72, .72], lit ? [1, 1, 1] : tint);
      var lo = .78, hi = 1;
      if (!open(x, z - 1)) quad(R[1], [[x, 0, z], [x + 1, 0, z], [x + 1, H, z], [x, H, z]], [lo * .85, lo * .85, hi * .85, hi * .85], tint);
      if (!open(x, z + 1)) quad(R[1], [[x + 1, 0, z + 1], [x, 0, z + 1], [x, H, z + 1], [x + 1, H, z + 1]], [lo * .85, lo * .85, hi * .85, hi * .85], tint);
      if (!open(x - 1, z)) quad(R[1], [[x, 0, z + 1], [x, 0, z], [x, H, z], [x, H, z + 1]], [lo, lo, hi, hi], tint);
      if (!open(x + 1, z)) quad(R[1], [[x + 1, 0, z], [x + 1, 0, z + 1], [x + 1, H, z + 1], [x + 1, H, z]], [lo, lo, hi, hi], tint);
    }
    Object.keys(groups).forEach(function (k) {
      var g = groups[k], geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3));
      scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: TX[k], vertexColors: true, side: THREE.DoubleSide })));
    });
  }
  function box(x, z, w, d, h, y, mat, solid) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, (y || 0) + h / 2, z); scene.add(m);
    if (solid) solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    return m;
  }
  function cyl(x, z, r, h, y, mat, solid, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 10), mat); m.position.set(x, (y || 0) + h / 2, z); scene.add(m);
    if (solid) solids.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r });
    return m;
  }
  function plane(x, y, z, w, h, rotY, mat) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = rotY || 0; scene.add(m); return m; }
  function plant(x, z, s) {
    s = s || 1; cyl(x, z, .2 * s, .35 * s, 0, M('pot', function () { return lam(0xb5653d); }), true, 8);
    var leaf = M('leaf', function () { return lam(0x3f8f4a); });
    for (var i = 0; i < 4; i++) { var m = new THREE.Mesh(new THREE.ConeGeometry(.22 * s, .7 * s, 5), leaf); m.position.set(x + Math.cos(i * 1.6) * .12 * s, .35 * s + .35 * s + i * .08 * s, z + Math.sin(i * 1.6) * .12 * s); m.rotation.z = Math.cos(i * 2) * .3; scene.add(m); }
  }
  function item(x, z, verb, label, act, reach) { var it = { x: x, z: z, verb: verb, label: label, act: act, reach: reach || 1.9 }; items.push(it); return it; }

  /* ---------- doors: a name plate on each; the open ones swing into the room ---------- */
  function buildDoors() {
    var frame = M('frame', function () { return lam(0x5a3d28); }), lintel = M('lintel', function () { return lam(0xd6cbb6, TX.wHall); });
    function door(id, cx, cz, side) {   /* side -1: room to the west (left), +1: room to the east (right) */
      var locked = !OPEN[id], label = id === 'gym' ? 'Gym' : nameOf(id), sub = ROOMNAME[id];
      var c = C(cx, cz); c.solid = true; c.reg = 'hall';
      var d = { id: id, cell: c, locked: locked, open: false, ang: 0, target: 0, side: side, x: cx + .5, z: cz + .5 };
      c.door = d;
      box(cx + .5, cz + .5, 1, 1, WALL_H - 2.2, 2.2, lintel);
      box(cx + .5, cz + .04, 1.02, .08, 2.2, 0, frame); box(cx + .5, cz + .96, 1.02, .08, 2.2, 0, frame);
      var pivot = new THREE.Group(); pivot.position.set(cx + .5, 0, cz + .08); scene.add(pivot);
      var tex = doorTex(id, locked, label, sub), face = lam(0xffffff, tex), edge = lam(0x7a5236);
      var m = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.18, .84), [face, face, edge, edge, edge, edge]); m.position.set(0, 1.09, .42); pivot.add(m);
      d.pivot = pivot; doors.push(d);
      item(cx + .5, cz + .5, function () { return d.locked ? 'Knock' : d.open ? 'Close' : 'Open'; }, function () { return label + (id === 'gym' ? '' : '’s ' + sub.toLowerCase()); }, function () { useDoor(d); }, 2.3);
    }
    for (var r = 0; r < 5; r++) { var rr = roomRows(r), cz = rr[0] + 3; door(LEFT[r], 8, cz, -1); door(RIGHT[r], 12, cz, 1); }
  }
  function useDoor(d) {
    if (d.locked) {
      if (d.id === 'gym') toast('The gym opens in a later update. Treadmill desks were vetoed.');
      else toast(nameOf(d.id) + '’s room is still being built. Find ' + nameOf(d.id) + ' ' + HANGOUT[d.id] + '.');
      return;
    }
    if (d.open && Math.abs(me.x - d.x) < .7 && Math.abs(me.z - d.z) < .7) return;   /* don't shut it on yourself */
    d.open = !d.open;
    d.target = d.open ? (d.side < 0 ? -Math.PI / 2 : Math.PI / 2) : 0;
    if (calm()) d.ang = d.target;
  }

  /* ---------- the lobby: front desk, sign, exit ---------- */
  function buildLobby() {
    var desk = M('rdesk', function () { return lam(0xe6dccb); }), top = M('rtop', function () { return lam(0x6b4a33); });
    box(6.4, 53.6, .7, 2.4, 1.05, 0, desk, true); box(6.4, 53.6, .9, 2.6, .06, 1.05, top);
    cyl(6.3, 52.9, .05, .4, 1.11, M('lampst', function () { return lam(0x333333); })); cyl(6.3, 52.9, .12, .12, 1.5, glow(0xffe7a8));
    plane(10.5, 2.45, 51.02, 3.2, .7, 0, glow(0xffffff, textTex(128, 28, '#14182a', [['JOE’S AI OFFICE', '#ffd36b', 13, 10], ['nothing ships without his OK', '#cfd8ff', 7, 21]])));
    plant(4.5, 51.5, 1.1); plant(15.5, 51.5, 1.1); plant(15.5, 56.4, .9);
    box(13.8, 55.9, 2.2, .7, .45, 0, M('sofa', function () { return lam(0x3d5a8a); }), true); box(13.8, 56.2, 2.2, .2, .9, 0, M('sofa', function () { return lam(0x3d5a8a); }));
    var exit = plane(10.5, 1.1, 56.98, 1.2, 2.2, Math.PI, lam(0xffffff, textTex(48, 88, '#7a5236', [['EXIT', '#4fd08a', 12, 14], ['back to', '#f4ecd8', 8, 44], ['the site', '#f4ecd8', 8, 56]])));
    exit.rotation.y = Math.PI;
    item(10.5, 56.4, function () { return 'Leave'; }, function () { return 'the office'; }, function () { close(); }, 1.8);
  }
  /* ---------- the hallway: posters, plants, a water cooler ---------- */
  function buildHall() {
    var posters = [['NOTHING SHIPS', 'without Joe’s OK', '#e0503c'], ['ASK RAPHAEL', 'she’s at the front', '#5fb6ff'], ['TEST BEFORE', 'you say "done"', '#4fd08a'], ['ONE AGENT', 'one job', '#ffd36b']];
    posters.forEach(function (p, i) {
      var z = 47 - i * 8 + (i % 2 ? 2.6 : -2.6) * 0, side = i % 2;
      var t = textTex(72, 98, '#f4ecd8', [[p[0], '#1d1b24', 9, 34], [p[1], '#1d1b24', 7, 52]]);
      var x = side ? 11.98 : 9.02, m = plane(x, 1.7, z - 1.8, .7, .95, side ? -Math.PI / 2 : Math.PI / 2, lam(0xffffff, t));
      box(x + (side ? .01 : -.01), z - 1.8, .02, .7, .06, 1.2, glow(p[2]));
      void m;
    });
    for (var r = 0; r < 4; r++) { var zz = 42.5 - r * 8; plant(r % 2 ? 11.65 : 9.35, zz, .8); }
    cyl(11.6, 49.4, .2, 1, 0, M('cooler', function () { return lam(0xe8eef2); }), true, 8); cyl(11.6, 49.4, .17, .45, 1, glow(0x7fc8ff), false, 8);
    item(11.4, 49.4, function () { return 'Drink'; }, function () { return 'water'; }, function () { toast('Hydrated. Jarvis logs it as progress.'); }, 1.5);
  }
  /* ---------- the kitchen + rec corner ---------- */
  function buildKitchen() {
    var cab = M('cab', function () { return lam(0x2f6f73); }), ctop = M('ctop', function () { return lam(0xd9d2c3); }), white = M('white', function () { return lam(0xf2f2ee); });
    box(5, 1.35, 7.8, .7, .9, 0, cab, true); box(5, 1.35, 7.9, .76, .06, .9, ctop);
    box(5, 1.1, 7.8, .3, .6, 1.8, cab);
    box(9.6, 1.4, .9, .8, 2.1, 0, white, true); box(9.6, 1.81, .9, .02, .02, 1.3, M('dark', function () { return lam(0x333333); }));
    var cm = box(3, 1.3, .35, .35, .45, .96, M('cmach', function () { return lam(0x2b2b30); })); cyl(3, 1.17, .04, .02, 1.25, glow(0xff5544)); void cm;
    item(3, 2.2, function () { return 'Make'; }, function () { return 'coffee'; }, function () { toast('Coffee made. Kuroko says it is the third one today.'); }, 1.6);
    cyl(6.5, 1.3, .14, .2, .96, M('bowl', function () { return lam(0xe8e0d0); })); [[-.05, 0, 0xe94e3c], [.06, .03, 0xf2c14e], [0, -.06, 0x7cc35a]].forEach(function (f) { var s = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), lam(f[2])); s.position.set(6.5 + f[0], 1.2, 1.3 + f[1]); scene.add(s); });
    /* island + stools */
    box(6, 5, 3, 1.1, .95, 0, cab, true); box(6, 5, 3.1, 1.2, .06, .95, ctop);
    [4.9, 6, 7.1].forEach(function (x) { cyl(x, 5.95, .2, .06, .65, M('seat', function () { return lam(0xe0a040); })); cyl(x, 5.95, .04, .65, 0, M('dark', function () { return lam(0x333333); })); });
    /* rec corner: ping-pong, arcade, beanbags */
    box(15, 4, 1.5, 2.6, .76, 0, M('pp', function () { return lam(0x2a7a4a); }), true); box(15, 4, 1.52, .02, .14, .76, glow(0xffffff));
    box(15, 4, .02, 2.62, .01, .77, glow(0xffffff));
    box(18.4, 2, .9, .8, 1.8, 0, M('arc', function () { return lam(0x3b2a6b); }), true);
    plane(17.94, 1.35, 2, .6, .45, -Math.PI / 2, glow(0xffffff, canvasTex(32, 24, function (g) { px(g, 0, 0, 32, 24, '#101828'); px(g, 6, 14, 6, 4, '#ffd36b'); px(g, 18, 8, 4, 4, '#ff6b9a'); px(g, 0, 20, 32, 4, '#2d6a4f'); g.fillStyle = '#ffffff'; g.fillRect(2, 2, 10, 2); })));
    plane(17.94, 1.85, 2, .7, .22, -Math.PI / 2, glow(0xffffff, textTex(48, 14, '#ff6b9a', [['CAT GAME', '#fffaf0', 8, 7]])));
    item(17.3, 2, function () { return 'Play'; }, function () { return 'the cat game'; }, function () { if (window.CatGame) { exitLock(); window.CatGame.open(); } else toast('Out of order.'); }, 1.6);
    [[17.2, 7.6, 0xe94e3c], [18.3, 6.9, 0x5fb6ff]].forEach(function (b) { var s = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), lam(b[2])); s.scale.y = .55; s.position.set(b[0], .23, b[1]); scene.add(s); solids.push({ x0: b[0] - .4, x1: b[0] + .4, z0: b[1] - .4, z1: b[1] + .4 }); });
    plant(1.6, 8.4, 1.1); plant(12.4, 1.6, 1); plant(19.3, 8.4, 1);
    plane(12.5, 2.5, 9.98, 2.4, .6, Math.PI, glow(0xffffff, textTex(96, 24, '#1d1b24', [['KITCHEN + REC', '#ffd36b', 10, 12]])));
  }
  /* ---------- Jarvis: command centre ---------- */
  function buildJarvis() {
    var rr = roomRows(0), z0 = rr[0], zc = z0 + 3.5;
    var scr = [screenTex('#7fd0ff', '#0b1a33', '#1f4f8f'), screenTex('#9be7ff', '#0b1a33', '#1f4f8f'), screenTex('#7fd0ff', '#0b1a33', '#1f4f8f')];
    [-1.6, 0, 1.6].forEach(function (dz, i) { var p = plane(1.03, 1.75, zc + dz, 1.5, .95, Math.PI / 2, glow(0xffffff, scr[i])); p.rotation.y = Math.PI / 2 - dz * .12; });
    box(2.2, zc, .8, 3.6, .78, 0, M('jdesk', function () { return lam(0x26324f); }), true); box(2.2, zc, .9, 3.7, .05, .78, glow(0x3d8bd8));
    cyl(2.95, zc, .25, .5, 0, M('chair', function () { return lam(0x1b1f2a); })); cyl(2.95, zc, .28, .08, .5, M('chair', function () { return lam(0x1b1f2a); }));
    cyl(5, zc, .7, .8, 0, M('holo', function () { return lam(0x1a2338); }), true, 14);
    var ring = cyl(5, zc, .62, .04, .82, glow(0x5fd3ff), false, 14); blinkers.push({ m: ring, k: 'pulse' });
    var holo = new THREE.Mesh(new THREE.OctahedronGeometry(.28, 0), new THREE.MeshBasicMaterial({ color: 0x9be7ff, wireframe: true })); holo.position.set(5, 1.45, zc); scene.add(holo); blinkers.push({ m: holo, k: 'spin' });
    item(5, zc, function () { return 'Look at'; }, function () { return 'today’s plan'; }, function () { note('Holo table', 'Today: 1) Check what this session still owes. 2) Build the thing. 3) Show Joe before anything goes public. Memory saved, to-dos synced.'); }, 1.9);
    plant(6.6, z0 + .5, 1); plant(6.6, z0 + 6.4, 1);
    plane(4, 2.5, z0 + .02, 2.6, .5, 0, glow(0xffffff, textTex(104, 20, '#0b1a33', [['JARVIS · COMMAND CENTRE', '#7fd0ff', 8, 10]])));
  }
  /* ---------- Kenshin: security den ---------- */
  function buildKenshin() {
    var rr = roomRows(0), z0 = rr[0], zc = z0 + 3.5;
    for (var row = 0; row < 2; row++) for (var k = 0; k < 3; k++) {
      plane(19.97, 1.25 + row * .62, zc - 1 + k, .9, .55, -Math.PI / 2, glow(0xffffff, screenTex(k === 1 && row ? '#ff6b6b' : '#5cff9d', '#06130b', null)));
    }
    box(19, zc, .8, 3.2, .76, 0, M('kdesk', function () { return lam(0x2b2f36); }), true); box(19, zc, .86, 3.3, .05, .76, M('kdtop', function () { return lam(0x15171b); }));
    cyl(18.15, zc, .25, .5, 0, M('chair', function () { return lam(0x1b1f2a); }));
    var rackM = M('rack', function () { return lam(0x1c1f26, canvasTex(16, 32, function (g) { px(g, 0, 0, 16, 32, '#1c1f26'); for (var y = 2; y < 32; y += 4) { px(g, 1, y, 14, 3, '#2a2f38'); px(g, 3, y + 1, 1, 1, rnd() < .5 ? '#5cff9d' : '#ffd36b'); px(g, 5, y + 1, 1, 1, '#5cff9d'); } })); });
    box(13.7, z0 + .6, .9, .9, 2.2, 0, rackM, true); box(13.7, z0 + 6.4, .9, .9, 2.2, 0, rackM, true);
    /* katana on a stand */
    box(16.2, z0 + .35, 1.2, .25, .08, .9, M('stand', function () { return lam(0x3a2418); })); box(15.7, z0 + .35, .06, .2, .9, 0, M('stand', function () { return lam(0x3a2418); })); box(16.7, z0 + .35, .06, .2, .9, 0, M('stand', function () { return lam(0x3a2418); }));
    box(16.25, z0 + .35, 1.1, .05, .04, 1.02, M('blade', function () { return lam(0xd8dde4); })); box(15.6, z0 + .35, .3, .06, .06, 1.01, M('hilt', function () { return lam(0x8a1c1c); }));
    var lamp = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b30 })); lamp.position.set(19.8, 2.75, z0 + .3); scene.add(lamp); blinkers.push({ m: lamp, k: 'blink' });
    item(18.6, zc, function () { return 'Check'; }, function () { return 'the monitors'; }, function () { note('Monitors', 'Repo scan: no keys or passwords in the code or its history. Open ports: only the ones Joe opened on purpose. Next scan: tomorrow. Kenshin never fixes things on his own; he reports and Joe decides.'); }, 1.9);
    plane(16, 2.5, z0 + 6.98, 2.6, .5, Math.PI, glow(0xffffff, textTex(104, 20, '#06130b', [['KENSHIN · SECURITY', '#5cff9d', 8, 10]])));
  }
  /* ---------- Senku: research lab ---------- */
  function buildSenku() {
    var rr = roomRows(1), z0 = rr[0];
    var bench = M('bench', function () { return lam(0xf4f4f0); }), btop = M('btop', function () { return lam(0x2d3436); });
    box(1.5, z0 + 3.5, .9, 4.5, .9, 0, bench, true); box(1.5, z0 + 3.5, 1, 4.6, .06, .9, btop);
    box(4, z0 + 6.5, 4, .8, .9, 0, bench, true); box(4, z0 + 6.5, 4.1, .9, .06, .9, btop);
    var cols = [0x5cff9d, 0x5fb6ff, 0xff6bd6, 0xffd36b];
    for (var i = 0; i < 8; i++) {
      var bx = i < 4 ? 1.5 : 2.6 + (i - 4) * .8, bz = i < 4 ? z0 + 2 + i * 1 : z0 + 6.45, h = .18 + (i % 3) * .08;
      var glass = new THREE.MeshBasicMaterial({ color: cols[i % 4], transparent: true, opacity: .75 });
      cyl(bx, bz, .07 + (i % 2) * .03, h, .96, glass, false, 8);
      if (i % 3 === 0) blinkers.push({ m: scene.children[scene.children.length - 1], k: 'bubble', base: .96 + h / 2, t: i });
    }
    plane(4.2, 1.75, z0 + .02, 2.8, 1.3, 0, glow(0xffffff, canvasTex(96, 44, function (g) {
      px(g, 0, 0, 96, 44, '#f8f8f4'); px(g, 0, 0, 96, 2, '#9aa4ab'); px(g, 0, 42, 96, 2, '#9aa4ab');
      g.font = '7px ui-monospace, Menlo, Consolas, monospace'; g.fillStyle = '#2d3436';
      g.fillText('tool A  ✓✓✗', 6, 11); g.fillText('tool B  ✓✓✓  ←', 6, 21); g.fillText('tool C  ✓✗✗', 6, 31); g.fillText('sources: 9', 6, 40);
      g.strokeStyle = '#e0503c'; g.beginPath(); g.ellipse(30, 19, 26, 6, 0, 0, 7); g.stroke();
      g.fillStyle = '#2d6cdf'; g.fillText('E = mc²?', 64, 11); g.fillText('10 billion %', 58, 34);
    })));
    item(4.2, z0 + 1.2, function () { return 'Read'; }, function () { return 'the whiteboard'; }, function () { note('Whiteboard', 'Three tools compared on the same test. The winner is circled, the sources are listed underneath, and the losers get one honest line each. Senku is ten billion percent sure.'); }, 1.9);
    cyl(6.3, z0 + 1, .04, 1.05, 0, M('dark', function () { return lam(0x333333); }), true, 6); cyl(6.3, z0 + 1, .3, .05, 0, M('dark', function () { return lam(0x333333); }));
    var tel = cyl(6.3, z0 + 1, .08, .9, .95, M('tel', function () { return lam(0xc9a227); }), false, 8); tel.rotation.x = .9;
    box(6.6, z0 + 5.2, .5, 1.6, 2, 0, M('shelf', function () { return lam(0x6b4a33, canvasTex(16, 32, function (g) { px(g, 0, 0, 16, 32, '#6b4a33'); for (var y = 3; y < 32; y += 8) { for (var x = 1; x < 15; x += 2) px(g, x, y, 2, 5, ['#e94e3c', '#2d6cdf', '#f2c14e', '#7cc35a', '#9b59b6'][Math.floor(rnd() * 5)]); px(g, 0, y + 5, 16, 1, '#3a2418'); } })); }), true);
    plane(4, 2.55, z0 + .03, 2.4, .4, 0, glow(0xffffff, textTex(96, 16, '#2d3436', [['SENKU · RESEARCH LAB', '#5cff9d', 8, 8]])));
  }

  /* ---------- NPCs: the team's own pixel sprites, always facing you ---------- */
  var GREET = {
    jarvis: 'Welcome back, Joe. Plan’s loaded, memory’s saved, and nothing goes public until you say so.',
    kenshin: 'Joe. I scanned the repo again. Nothing leaked. I’ll scan it again tomorrow anyway.',
    senku: 'Joe! I compared three tools overnight. One wins clearly, and I have the sources to prove it.',
    raphael: 'Welcome to the office! Visitors ask me all sorts of things. I tell them Joe answers better than I guess.',
    levi: 'I’m checking the team. Everyone has one job, and nobody is quietly doing two. Good.',
    rohan: 'I cut your last draft in half. It reads better now. You’re welcome.',
    erina: 'My studio isn’t finished, so I’m judging the kitchen instead. The mugs don’t match.',
    nami: 'Nothing renewed this month without you knowing. Let’s keep it that way.',
    kuroko: 'On a break. The cut I’m on needs fresh eyes, and the coffee machine needs me.'
  };
  var PLACES = [
    ['jarvis', 4.2, 43 + 4.6, 'front'], ['kenshin', 17.4, 43 + 2.6, 'front'], ['senku', 3.4, 35 + 4.2, 'read'],
    ['raphael', 5.6, 53.6, 'front'], ['levi', 10.6, 13.5, 'front'],
    ['rohan', 4.6, 3.4, 'read'], ['nami', 7.6, 3.2, 'coffee'], ['erina', 8.4, 6.6, 'coffee'], ['kuroko', 13.2, 6.8, 'phone']
  ];
  function buildNPCs() {
    var loader = new THREE.TextureLoader();
    PLACES.forEach(function (p) {
      var id = p[0], mat = new THREE.SpriteMaterial({ color: 0xf0f0f0, fog: true, transparent: true, alphaTest: .5 }), sp = new THREE.Sprite(mat), H = 1.75;
      sp.position.set(p[1], H / 2, p[2]); sp.scale.set(H * .45, H, 1); scene.add(sp);
      function use(t) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; mat.map = t; mat.needsUpdate = true; var im = t.image; if (im && im.height) { var h = H * im.height / 240; sp.scale.set(h * im.width / im.height, h, 1); sp.position.y = h / 2; } }
      loader.load('assets/team/' + id + '-' + p[3] + '.webp', use, undefined, function () { loader.load('assets/team/' + id + '-front.webp', use); });
      var n = { id: id, x: p[1], z: p[2], sp: sp }; npcs.push(n);
      solids.push({ x0: p[1] - .25, x1: p[1] + .25, z0: p[2] - .25, z1: p[2] + .25 });
      item(p[1], p[2], function () { return 'Talk to'; }, function () { return nameOf(id); }, function () { talk(id); }, 2.1);
    });
  }

  /* ---------------- the player (you're Joe) ---------------- */
  var me = { x: 10.5, z: 55, yaw: 0, pitch: 0, bob: 0 }, R = .28, keys = {}, joy = null, lookT = null, raf = 0, last = 0, isOpen = false, focus = null, focusKey = '', opener = null;
  function blockedAt(x, z) {
    for (var cz = Math.floor(z - R); cz <= Math.floor(z + R); cz++) for (var cx = Math.floor(x - R); cx <= Math.floor(x + R); cx++) {
      var c = C(cx, cz); if (!c) return true;
      var solid = c.door ? !(c.door.open && Math.abs(c.door.ang) > 1.2) : c.solid;
      if (solid && hit(x, z, cx, cx + 1, cz, cz + 1)) return true;
    }
    for (var i = 0; i < solids.length; i++) { var s = solids[i]; if (hit(x, z, s.x0, s.x1, s.z0, s.z1)) return true; }
    return false;
  }
  function hit(x, z, x0, x1, z0, z1) { var nx = Math.max(x0, Math.min(x, x1)), nz = Math.max(z0, Math.min(z, z1)); return (x - nx) * (x - nx) + (z - nz) * (z - nz) < R * R; }
  function move(dx, dz) {
    if (dx && !blockedAt(me.x + dx, me.z)) me.x += dx;
    if (dz && !blockedAt(me.x, me.z + dz)) me.z += dz;
  }
  function step(dt) {
    var f = (keys.w ? 1 : 0) - (keys.s ? 1 : 0), s = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), turn = (keys.tr ? 1 : 0) - (keys.tl ? 1 : 0);
    if (joy && joy.on) { f += -joy.y; s += joy.x; }
    me.yaw -= turn * 2.2 * dt;
    var len = Math.hypot(f, s), sp = keys.run ? 4.6 : 2.7;
    if (len > 1) { f /= len; s /= len; }
    if (len > .05 && !dlg.open) {
      var sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
      move((-sin * f + cos * s) * sp * dt, (-cos * f - sin * s) * sp * dt);
      if (!calm()) me.bob += dt * (keys.run ? 13 : 9);
    } else me.bob *= .9;
    doors.forEach(function (d) { if (d.ang !== d.target) { var k = Math.min(1, dt * 5); d.ang += (d.target - d.ang) * k; if (Math.abs(d.target - d.ang) < .01) d.ang = d.target; d.pivot.rotation.y = d.ang; } });
    var t = performance.now() / 1000;
    if (!calm()) blinkers.forEach(function (b) {
      if (b.k === 'spin') { b.m.rotation.y = t * 1.2; b.m.position.y = 1.45 + Math.sin(t * 2) * .05; }
      else if (b.k === 'pulse') b.m.material.color.setHSL(.54, .9, .55 + Math.sin(t * 3) * .12);
      else if (b.k === 'blink') b.m.visible = Math.floor(t * 2) % 2 === 0;
      else if (b.k === 'bubble') b.m.position.y = b.base + Math.sin(t * 4 + b.t) * .01;
    });
    camera.position.set(me.x, 1.6 + Math.sin(me.bob) * .035, me.z);
    camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
    pickFocus();
  }
  function pickFocus() {
    var best = null, bs = 1e9, fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    if (!dlg.open) items.forEach(function (it) {
      var dx = it.x - me.x, dz = it.z - me.z, d = Math.hypot(dx, dz); if (d > it.reach || d < .01) return;
      var dot = (dx * fx + dz * fz) / d; if (dot < .72) return;
      var sc = d + (1 - dot) * 4; if (sc < bs) { bs = sc; best = it; }
    });
    var key = best ? best.verb() + '|' + best.label() : '';   /* a door turns from Open to Close: refresh the label too */
    if (best !== focus || key !== focusKey) { focus = best; focusKey = key; showPrompt(); }
  }

  /* ---------------- HUD: prompt, toast, dialogue ---------------- */
  var hud = {}, dlg = { open: false };
  function showPrompt() {
    if (!hud.prompt) return;
    if (!focus || dlg.open) { hud.prompt.hidden = true; hud.act.hidden = true; return; }
    var verb = focus.verb(), label = focus.label();
    hud.prompt.innerHTML = (touch() ? '' : '<kbd>E</kbd> ') + esc(verb) + ' <b>' + esc(label) + '</b>';
    hud.prompt.hidden = false;
    hud.act.textContent = verb; hud.act.hidden = !touch();
  }
  var toastT = 0;
  function toast(t) { hud.toast.textContent = t; hud.toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { hud.toast.hidden = true; }, 3200); }
  function exitLock() { if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock(); }
  function talk(id) {
    var g = team(), L = (g.lines && g.lines(id)) || [];
    var choices = [
      ['What are you working on?', function () {
        if (!L.length) { say(id, 'Same as always: my one job, done properly.', choices); return; }
        var a = L[Math.floor(Math.random() * L.length)], b = L[(L.indexOf(a) + 1) % L.length];
        say(id, 'Right now: ' + a[0] + ' — ' + a[1] + '. Next up: ' + b[0] + ' — ' + b[1] + '.', choices);
      }],
      ['Tell me about yourself', function () { closeDlg(); exitLock(); if (g.open) g.open(id, canvas); }],
      ['See you around', function () { closeDlg(); }]
    ];
    say(id, GREET[id] || 'Hey, Joe.', choices);
  }
  function note(title, text) { say(null, text, [['Close', function () { closeDlg(); }]], title); }
  var typeT = 0;
  function say(id, text, choices, title) {
    exitLock(); dlg.open = true; dlg.choices = choices; showPrompt();
    hud.dlg.hidden = false; hud.dName.textContent = id ? nameOf(id) : (title || '');
    hud.dFace.hidden = !id; if (id) hud.dFace.src = 'assets/team/' + id + '-front.webp';
    hud.dChoices.innerHTML = choices.map(function (c, i) { return '<button type="button" data-i="' + i + '"><kbd>' + (i + 1) + '</kbd> ' + esc(c[0]) + '</button>'; }).join('');
    clearInterval(typeT);
    if (calm()) { hud.dText.textContent = text; dlg.typing = false; }
    else {
      var n = 0; dlg.typing = true; dlg.full = text; hud.dText.textContent = '';
      typeT = setInterval(function () { n += 2; hud.dText.textContent = text.slice(0, n); if (n >= text.length) { clearInterval(typeT); dlg.typing = false; } }, 16);
    }
    var b = hud.dChoices.querySelector('button'); if (b) b.focus({ preventScroll: true });
  }
  function pick(i) {
    if (!dlg.open) return;
    if (dlg.typing) { clearInterval(typeT); hud.dText.textContent = dlg.full; dlg.typing = false; return; }
    var c = dlg.choices[i]; if (c) c[1]();
  }
  function closeDlg() { clearInterval(typeT); dlg.open = false; hud.dlg.hidden = true; showPrompt(); stage.focus({ preventScroll: true }); }

  /* ---------------- the stage (full screen) ---------------- */
  function buildStage() {
    stage = document.createElement('div'); stage.className = 'o3'; stage.tabIndex = -1;
    stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-label', 'Joe’s AI office, first person');
    stage.innerHTML =
      '<canvas class="o3-c" aria-hidden="true"></canvas>' +
      '<div class="o3-cross" aria-hidden="true"></div>' +
      '<button class="o3-x mono" type="button" aria-label="Leave the office">✕ Leave</button>' +
      '<p class="o3-prompt mono" aria-live="polite" hidden></p>' +
      '<p class="o3-toast mono" role="status" hidden></p>' +
      '<div class="o3-dlg" hidden><img class="o3-face" alt=""><div class="o3-dbody"><p class="o3-dname mono"></p><p class="o3-dtext"></p><div class="o3-choices"></div></div></div>' +
      '<div class="o3-joy" aria-hidden="true" hidden><i></i></div>' +
      '<button class="o3-act mono" type="button" hidden>Talk</button>' +
      '<div class="o3-help"><div class="o3-card"><p class="o3-kicker mono">My AI team · first person</p><h2>You’re Joe today.</h2>' +
        '<p>Walk the hallway, open a door, talk to the team or just walk past them. Three rooms are finished; the rest of the team is in the kitchen.</p>' +
        '<ul class="o3-keys mono"></ul><button class="o3-go mono" type="button">Start walking</button></div></div>';
    document.body.appendChild(stage);
    canvas = stage.querySelector('.o3-c');
    hud = { prompt: stage.querySelector('.o3-prompt'), toast: stage.querySelector('.o3-toast'), dlg: stage.querySelector('.o3-dlg'), dName: stage.querySelector('.o3-dname'), dText: stage.querySelector('.o3-dtext'), dChoices: stage.querySelector('.o3-choices'), dFace: stage.querySelector('.o3-face'), joy: stage.querySelector('.o3-joy'), act: stage.querySelector('.o3-act'), help: stage.querySelector('.o3-help'), keys: stage.querySelector('.o3-keys') };
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    camera = new THREE.PerspectiveCamera(72, 1, .05, 60);
    stage.querySelector('.o3-x').addEventListener('click', close);
    stage.querySelector('.o3-go').addEventListener('click', start);
    hud.act.addEventListener('click', function () { if (focus && !dlg.open) focus.act(); });
    hud.dChoices.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
    hud.dlg.addEventListener('click', function (e) { if (!e.target.closest('button') && dlg.typing) pick(-1); });
    canvas.addEventListener('click', function () { if (!dlg.open && hud.help.hidden && !touch()) lockMouse(); });
    document.addEventListener('pointerlockchange', function () { stage.classList.toggle('locked', document.pointerLockElement === canvas); });
    document.addEventListener('mousemove', function (e) { if (isOpen && document.pointerLockElement === canvas) look(e.movementX, e.movementY, .0022); });
    stage.addEventListener('pointerdown', onPDown); stage.addEventListener('pointermove', onPMove);
    stage.addEventListener('pointerup', onPUp); stage.addEventListener('pointercancel', onPUp);
    window.addEventListener('resize', resize);
  }
  function lockMouse() { if (!canvas.requestPointerLock) return; try { var pr = canvas.requestPointerLock(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
  function look(dx, dy, k) { me.yaw -= dx * k; me.pitch = Math.max(-1.2, Math.min(1.2, me.pitch - dy * k)); }
  /* touch: left side is a joystick, right side drags to look. Mouse without pointer lock: drag to look. */
  function onPDown(e) {
    if (!isOpen || dlg.open || !hud.help.hidden || e.target.closest('button, .o3-dlg')) return;
    if (e.pointerType === 'mouse') { if (document.pointerLockElement === canvas) return; lookT = { id: e.pointerId, x: e.clientX, y: e.clientY, mouse: true }; return; }
    if (e.clientX < innerWidth * .45 && !(joy && joy.on)) {
      joy = { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
      hud.joy.hidden = false; hud.joy.style.left = e.clientX + 'px'; hud.joy.style.top = e.clientY + 'px'; hud.joy.firstChild.style.transform = '';
    } else if (!lookT) lookT = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { stage.setPointerCapture(e.pointerId); } catch (er) {}
  }
  function onPMove(e) {
    if (joy && joy.on && e.pointerId === joy.id) {
      var dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, d = Math.hypot(dx, dy), m = 50;
      if (d > m) { dx *= m / d; dy *= m / d; }
      joy.x = dx / m; joy.y = dy / m; hud.joy.firstChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    } else if (lookT && e.pointerId === lookT.id) {
      look(e.clientX - lookT.x, e.clientY - lookT.y, lookT.mouse ? .004 : .006); lookT.x = e.clientX; lookT.y = e.clientY;
    }
  }
  function onPUp(e) {
    if (joy && e.pointerId === joy.id) { joy = null; hud.joy.hidden = true; }
    if (lookT && e.pointerId === lookT.id) lookT = null;
  }
  var KEY = { w: 'w', arrowup: 'w', s: 's', arrowdown: 's', a: 'a', d: 'd', arrowleft: 'tl', arrowright: 'tr', q: 'tl' };
  function onKey(e) {
    if (!isOpen) return;
    if (document.querySelector('dialog[open]')) return;   /* an agent card or the cat game is on top: let it have the keys */
    e.stopPropagation();   /* keep the site's own shortcuts (Space = Run this page, etc.) out of the game */
    var k = (e.key || '').toLowerCase();
    if (e.type === 'keyup') { if (KEY[k]) keys[KEY[k]] = false; if (k === 'shift') keys.run = false; return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'escape') { e.preventDefault(); if (dlg.open) closeDlg(); else close(); return; }
    if (!hud.help.hidden) { if (k === 'enter' || k === ' ') { e.preventDefault(); start(); } return; }
    if (dlg.open) {
      if (/^[1-9]$/.test(k)) { e.preventDefault(); pick(+k - 1); }
      else if (k === 'e' || (k === ' ' && dlg.typing)) { e.preventDefault(); if (dlg.typing) pick(-1); }
      return;
    }
    if (k === 'shift') { keys.run = true; return; }
    if (KEY[k]) { e.preventDefault(); keys[KEY[k]] = true; keys.run = e.shiftKey; return; }
    if ((k === 'e' || k === 'enter' || k === ' ') && focus) { e.preventDefault(); focus.act(); }
  }
  window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true);
  window.addEventListener('blur', function () { keys = {}; });

  function resize() {
    if (!renderer || !isOpen) return;
    var w = innerWidth, h = innerHeight, s = Math.max(2, Math.round(h / 270));   /* about 270 rendered rows, scaled up: chunky pixels */
    renderer.setSize(Math.ceil(w / s), Math.ceil(h / s), false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function frame(now) {
    raf = 0; if (!isOpen) return;
    if (!document.hidden) { var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; step(dt); renderer.render(scene, camera); }
    else last = 0;
    raf = requestAnimationFrame(frame);
  }
  function start() {
    hud.help.hidden = true; stage.focus({ preventScroll: true });
    if (!touch()) lockMouse();
  }
  function open(from) {
    if (isOpen) return;
    if (!built) { buildStage(); buildWorld(); }
    opener = from || document.activeElement; isOpen = true; keys = {}; joy = null; lookT = null;
    me.x = 10.5; me.z = 55.2; me.yaw = 0; me.pitch = 0; focus = null;
    hud.keys.innerHTML = touch()
      ? '<li>Left thumb: walk</li><li>Right thumb: look around</li><li>Tap the button that appears to talk or open a door</li>'
      : '<li><kbd>W A S D</kbd> walk · <kbd>Shift</kbd> run</li><li>Mouse: look around (click the view first)</li><li><kbd>E</kbd> talk, open doors · <kbd>Esc</kbd> leave</li>';
    hud.help.hidden = false; hud.dlg.hidden = true; dlg.open = false; hud.prompt.hidden = true; hud.toast.hidden = true; hud.act.hidden = true;
    stage.hidden = false; root.classList.add('o3-on');
    if (team().pause) team().pause();
    resize(); camera.position.set(me.x, 1.6, me.z); camera.rotation.set(0, 0, 0, 'YXZ'); renderer.render(scene, camera);
    last = 0; raf = requestAnimationFrame(frame);
    var go = stage.querySelector('.o3-go'); if (go) go.focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false; if (raf) cancelAnimationFrame(raf); raf = 0; exitLock(); clearInterval(typeT);
    stage.hidden = true; root.classList.remove('o3-on'); keys = {};
    if (team().resume) team().resume();
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  window.Office3D = { open: open, close: close, _me: me };   /* _me: lets a test script stand Joe somewhere */
})();
