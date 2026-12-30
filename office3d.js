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
  var REAL = null;   /* the realistic look (office-real.js); ?office=pixel keeps the old retro one */
  var wantReal = !!window.OfficeReal && !/[?&]office=pixel(&|$)/.test(location.search);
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
    var S = REAL ? 4 : 1;   /* realistic look: draw the same picture four times sharper */
    var c = document.createElement('canvas'); c.width = w * S; c.height = h * S;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.scale(S, S); draw(g, w, h);
    var t = new THREE.CanvasTexture(c); if (REAL) t.anisotropy = 4; else { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
    if (!(w & (w - 1)) && !(h & (h - 1))) t.wrapS = t.wrapT = THREE.RepeatWrapping;   /* only power-of-two textures tile (older phones need that) */
    return t;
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
    function woodTex(a, b, seam) { return canvasTex(32, 32, function (g) { for (var r = 0; r < 4; r++) { var base = r % 2 ? a : b; for (var y = r * 8; y < r * 8 + 8; y++) for (var x = 0; x < 32; x++) px(g, x, y, 1, 1, rgb(base, 1 + (rnd() - .5) * .12 + (y % 8 === 7 ? -.35 : 0))); px(g, (r * 13) % 32, r * 8, 1, 8, seam); } }); }
    TX.woodDark = woodTex([74, 54, 42], [66, 48, 37], [40, 28, 22]);
    TX.woodGold = woodTex([196, 140, 74], [184, 130, 68], [120, 82, 40]);
    TX.carpetDark = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [34, 32, 40], .16); });
    TX.carpetBlue = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [92, 140, 196], .12); for (var i = 0; i < 32; i += 16) px(g, i, 0, 1, 32, [80, 124, 178]); });
    TX.rubber = canvasTex(32, 32, function (g, w, h) { speckle(g, w, h, [36, 38, 42], .1); for (var i = 0; i < 40; i++) px(g, Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1, 1, ['#e0503c', '#5fb6ff', '#ffd36b'][i % 3]); });
    TX.wGrey = wall([206, 210, 214], [70, 74, 80], [240, 240, 240], function (g) { px(g, 0, 40, 32, 1, [186, 190, 196]); });
    TX.wWarm = wall([216, 202, 160], [96, 62, 40], [150, 110, 70], function (g) { for (var x = 0; x < 32; x += 8) px(g, x, 2, 3, 38, [96, 126, 88]); px(g, 0, 40, 32, 3, [110, 76, 50]); });
    TX.wDark = wall([40, 38, 48], [20, 18, 24], null, function (g) { for (var y = 4; y < 52; y += 8) for (var x = (y % 16 ? 0 : 4); x < 32; x += 8) px(g, x, y, 7, 7, [52, 50, 62]); });
    TX.wOrange = wall([240, 196, 140], [150, 96, 40], [214, 170, 60], function (g) { px(g, 0, 38, 32, 2, [214, 170, 60]); });
    TX.wPink = wall([244, 222, 222], [196, 160, 120], [214, 180, 110], function (g) { px(g, 0, 38, 32, 1, [214, 180, 110]); });
    TX.wSky = wall([196, 222, 244], [70, 100, 150], [255, 255, 255], function (g) { for (var i = 0; i < 5; i++) px(g, Math.floor(rnd() * 26), 6 + Math.floor(rnd() * 26), 6, 2, [226, 238, 250]); });
    TX.wGym = wall([232, 232, 228], [60, 60, 64], null, function (g) { px(g, 0, 30, 32, 4, [240, 120, 40]); px(g, 0, 35, 32, 1, [40, 40, 44]); });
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
    if (REAL) return REAL.doorTex(locked, label, sub);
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
    jarvis: ['navyFloor', 'wNavy', 'ceilDark', [.85, .92, 1.1]], kenshin: ['metal', 'wConcrete', 'ceilDark', [.8, .9, .82]], senku: ['tileW', 'wLab', 'ceil', [1, 1, 1]],
    levi: ['woodDark', 'wGrey', 'ceil', [1, 1, 1]], rohan: ['wood', 'wWarm', 'ceil', [1, .95, .88]], kuroko: ['carpetDark', 'wDark', 'ceilDark', [.85, .85, .95]],
    nami: ['woodGold', 'wOrange', 'ceil', [1, .97, .9]], erina: ['tileW', 'wPink', 'ceil', [1, .98, .98]], raphael: ['carpetBlue', 'wSky', 'ceil', [1, 1, 1]], gym: ['rubber', 'wGym', 'ceil', [1, 1, 1]]
  };
  /* rooms from the lobby end (south) to the kitchen (north). Left side: doors in column 8; right side: column 12. */
  var LEFT = ['jarvis', 'senku', 'levi', 'rohan', 'kuroko'], RIGHT = ['kenshin', 'raphael', 'nami', 'erina', 'gym'];
  var OPEN = { jarvis: 1, senku: 1, kenshin: 1, levi: 1, rohan: 1, kuroko: 1, raphael: 1, nami: 1, erina: 1, gym: 1 };
  var ROOMNAME = { jarvis: 'Command centre', senku: 'Research lab', kenshin: 'Security den', levi: 'Team lead', rohan: 'Writer’s nook', kuroko: 'Editing bay', raphael: 'Front office', nami: 'Money desk', erina: 'Design studio', gym: 'Open 24/7' };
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
  function lam(color, map, emissive) {
    var m = new THREE.MeshLambertMaterial({ color: color, map: map || null, emissive: emissive || 0 });
    if (REAL && !map) { m.map = REAL.grainFor(color); m.userData.grain = true; }
    return m;
  }
  function glow(color, map) { return new THREE.MeshBasicMaterial({ color: color, map: map || null }); }

  function buildWorld() {
    makeTextures(); buildGrid();
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1018); scene.fog = new THREE.Fog(0x0d1018, 5, 24);
    var hemi = new THREE.HemisphereLight(0xfff4e0, 0x404058, .95), amb = new THREE.AmbientLight(0xffffff, .35); scene.add(hemi); scene.add(amb);
    var sun = new THREE.DirectionalLight(0xffffff, .35); sun.position.set(.4, 1, .25); scene.add(sun);
    if (wantReal) {
      REAL = window.OfficeReal({ scene: scene, renderer: renderer, camera: camera, canvas: canvas, stage: stage, solids: solids, item: item, close: close, me: me, hemi: hemi, amb: amb, key: sun, touch: touch, calm: calm,
        talkDistance: function () { return dlg.open && dlg.npc ? Math.hypot(dlg.npc.x - me.x, dlg.npc.z - me.z) : null; } });
      REAL.build(); REAL.textures(TX);
    }
    buildShell(); buildDoors(); if (!REAL) buildLobby(); buildHall(); buildKitchen(); buildJarvis(); buildKenshin(); buildSenku(); buildLevi(); buildRohan(); buildKuroko(); buildNami(); buildErina(); buildFrontOffice(); buildGym(); if (REAL) REAL.finish(REAL.lobbySolids()); buildNPCs();
    built = true;
  }

  /* walls, floors and ceilings as merged quads: one mesh per texture, shaded per face like an old shooter */
  function buildShell() {
    var groups = {}, edges = [], pools = [];
    function G(tex) { if (!groups[tex]) groups[tex] = { p: [], u: [], c: [] }; return groups[tex]; }
    function quad(tex, v, shade, tint) {   /* v: 4 corners BL, BR, TR, TL as [x,y,z]; per-vertex shade */
      var g = G(tex), uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      if (REAL && v[0][1] === 0 && v[2][1] === 0) uv = v.map(function (p) { return [p[0] / 2, p[2] / 2]; });   /* floors: planks and tiles run across cells */
      [0, 1, 2, 0, 2, 3].forEach(function (i) {
        g.p.push(v[i][0], v[i][1], v[i][2]); g.u.push(uv[i][0], uv[i][1]);
        var s = shade[i]; g.c.push(s * tint[0], s * tint[1], s * tint[2]);
      });
    }
    function open(x, z) { var c = C(x, z); return c && (!c.solid || c.door); }
    for (var z = 0; z < GH; z++) for (var x = 0; x < GW; x++) {
      var c = C(x, z); if (!open(x, z) || (REAL && c.reg === 'lobby')) continue;
      var R = REG[c.reg] || REG.hall, tint = R[3], H = WALL_H;
      var lit = (c.reg === 'hall' && x === 10 && z % 4 === 0) || (c.reg !== 'hall' && c.reg !== 'kitchen' && (x === 4 || x === 16) && (z % 8 === 46 % 8)) || (c.reg === 'kitchen' && x % 5 === 0 && z % 4 === 1) || (c.reg === 'lobby' && x % 4 === 0 && z === 53);
      quad(R[0], [[x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z]], [.92, .92, .92, .92], tint);
      quad(lit ? 'light' : R[2], [[x, H, z], [x + 1, H, z], [x + 1, H, z + 1], [x, H, z + 1]], lit ? [1.1, 1.1, 1.1, 1.1] : [.72, .72, .72, .72], lit ? [1, 1, 1] : tint);
      var lo = .78, hi = 1;
      if (REAL) {
        var B = .34;
        if (!open(x, z - 1)) edges.push([[x, z], [x + 1, z], [x + 1, z + B], [x, z + B]]);
        if (!open(x, z + 1)) edges.push([[x + 1, z + 1], [x, z + 1], [x, z + 1 - B], [x + 1, z + 1 - B]]);
        if (!open(x - 1, z)) edges.push([[x, z + 1], [x, z], [x + B, z], [x + B, z + 1]]);
        if (!open(x + 1, z)) edges.push([[x + 1, z], [x + 1, z + 1], [x + 1 - B, z + 1], [x + 1 - B, z]]);
        if (lit) pools.push([[x - 1, z - 1], [x + 2, z - 1], [x + 2, z + 2], [x - 1, z + 2]]);
      }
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
    if (REAL) REAL.floorLight(edges, pools);
  }
  function box(x, z, w, d, h, y, mat, solid) {
    var m = new THREE.Mesh(REAL && mat.userData.grain ? REAL.rbox(w, h, d, .025) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, (y || 0) + h / 2, z); scene.add(m);
    if (solid) solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    return m;
  }
  function cyl(x, z, r, h, y, mat, solid, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, (seg || 10) * (REAL ? 3 : 1)), mat); m.position.set(x, (y || 0) + h / 2, z); scene.add(m);
    if (solid) solids.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r });
    return m;
  }
  function plane(x, y, z, w, h, rotY, mat) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = rotY || 0; scene.add(m); return m; }
  function plant(x, z, s) {
    s = s || 1; if (REAL) { REAL.plant(x, z, s); return; } cyl(x, z, .2 * s, .35 * s, 0, M('pot', function () { return lam(0xb5653d); }), true, 8);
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
      Snd.knock();
      if (d.id === 'gym') toast('The gym opens in a later update. Treadmill desks were vetoed.');
      else toast(nameOf(d.id) + '’s room is still being built. Find ' + nameOf(d.id) + ' ' + HANGOUT[d.id] + '.');
      return;
    }
    if (d.open && (Math.abs(me.x - d.x) < .7 && Math.abs(me.z - d.z) < .7 || npcs.some(function (n) { return Math.abs(n.x - d.x) < .8 && Math.abs(n.z - d.z) < .8; }))) return;   /* don't shut it on anyone */
    openDoor(d, !d.open, 1);
  }
  function openDoor(d, open, vol, byTeam) {
    d.open = open; d.target = open ? (d.side < 0 ? -Math.PI / 2 : Math.PI / 2) : 0; d.byNpc = open && byTeam ? 4 : null;
    if (calm()) d.ang = d.target;
    if (vol > .03) Snd.door(open, vol);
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
    item(11.4, 49.4, function () { return 'Drink'; }, function () { return 'water'; }, function () { Snd.water(); toast('Hydrated. Jarvis logs it as progress.'); }, 1.5);
  }
  /* ---------- the kitchen + rec corner ---------- */
  function buildKitchen() {
    var cab = M('cab', function () { return lam(0x2f6f73); }), ctop = M('ctop', function () { return lam(0xd9d2c3); }), white = M('white', function () { return lam(0xf2f2ee); });
    box(5, 1.35, 7.8, .7, .9, 0, cab, true); box(5, 1.35, 7.9, .76, .06, .9, ctop);
    box(5, 1.1, 7.8, .3, .6, 1.8, cab);
    box(9.6, 1.4, .9, .8, 2.1, 0, white, true); box(9.6, 1.81, .9, .02, .02, 1.3, M('dark', function () { return lam(0x333333); }));
    var cm = box(3, 1.3, .35, .35, .45, .96, M('cmach', function () { return lam(0x2b2b30); })); cyl(3, 1.17, .04, .02, 1.25, glow(0xff5544)); void cm;
    item(3, 2.2, function () { return 'Make'; }, function () { return 'coffee'; }, function () { Snd.coffee(); toast('Coffee made. Kuroko says it is the third one today.'); }, 1.6);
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
    item(17.3, 2, function () { return 'Play'; }, function () { return 'the cat game'; }, function () { if (window.CatGame) { Snd.select(); exitLock(); window.CatGame.open(); } else toast('Out of order.'); }, 1.6);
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

  /* ---------- Levi: team-lead office (spotless) ---------- */
  function wallArt(x, y, z, w, h, rotY, w2, h2, draw) { return plane(x, y, z, w, h, rotY, glow(0xffffff, canvasTex(w2, h2, draw))); }
  function roomSign(x, z, rotY, text, fg, bg) { plane(x, 2.55, z, 2.6, .44, rotY, glow(0xffffff, textTex(104, 18, bg, [[text, fg, 8, 9]]))); }
  function buildLevi() {
    var z0 = roomRows(2)[0], zc = z0 + 3.5;
    wallArt(4, 1.65, z0 + .02, 3.2, 1.4, 0, 128, 56, function (g) {
      px(g, 0, 0, 128, 56, '#f4f4f0'); px(g, 0, 0, 128, 2, '#6b7280'); px(g, 0, 54, 128, 2, '#6b7280');
      g.font = '6px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      function node(cx, y, t, c) { px(g, cx - 11, y, 22, 8, c); g.fillStyle = '#fff'; g.fillText(t, cx, y + 4); }
      px(g, 64, 12, 1, 6, '#9aa4ab'); px(g, 40, 18, 49, 1, '#9aa4ab'); px(g, 40, 18, 1, 3, '#9aa4ab'); px(g, 88, 18, 1, 3, '#9aa4ab'); px(g, 40, 29, 1, 5, '#9aa4ab'); px(g, 40, 34, 24, 1, '#9aa4ab'); px(g, 64, 34, 1, 4, '#9aa4ab');
      px(g, 14, 44, 101, 1, '#9aa4ab'); px(g, 64, 46, 1, 0, '#9aa4ab'); px(g, 64, 38, 1, 6, '#9aa4ab');
      node(64, 4, 'JOE', '#e0503c'); node(40, 21, 'RAPH', '#2d6cdf'); node(88, 21, 'JARV', '#2d6cdf'); node(64, 30, 'LEVI', '#1d1b24');
      ['KEN', 'SEN', 'ROH', 'NAM', 'ERI', 'KUR'].forEach(function (t, i) { px(g, 14 + i * 20, 44, 1, 2, '#9aa4ab'); node(14 + i * 20, 46, t, '#4b5563'); });
    });
    item(4, z0 + 1.3, function () { return 'Study'; }, function () { return 'the org chart'; }, function () { note('Org chart', 'Joe at the top: nothing ships without him. Raphael and Jarvis under him, Levi under them, six specialists under Levi. One job each. Levi checks it every week.'); }, 1.9);
    var wood = M('ldesk', function () { return lam(0x3b2a20); });
    box(2.2, zc, .8, 2.4, .76, 0, wood, true); box(2.2, zc, .86, 2.5, .05, .76, M('ldtop', function () { return lam(0x1f1712); }));
    [[2.1, zc - .8], [2.1, zc - .5], [2.3, zc + .7]].forEach(function (q) { box(q[0], q[1], .3, .22, .08, .81, M('paper', function () { return lam(0xf4f4f0); })); });
    cyl(2.95, zc, .25, .5, 0, M('chair', function () { return lam(0x1b1f2a); }));
    var cab = M('filecab', function () { return lam(0x8a929c, canvasTex(16, 32, function (g) { px(g, 0, 0, 16, 32, '#8a929c'); for (var y = 2; y < 32; y += 10) { px(g, 1, y, 14, 9, '#9aa4ab'); px(g, 6, y + 3, 4, 1, '#4b5563'); } })); });
    box(5.9, z0 + .4, .6, .6, 1.3, 0, cab, true); box(6.6, z0 + .4, .6, .6, 1.3, 0, cab, true);
    cyl(1.5, z0 + 6.4, .22, .32, 0, M('bucket', function () { return lam(0x2d6cdf); }), true, 10);
    var mop = cyl(1.75, z0 + 6.4, .025, 1.4, .05, M('mop', function () { return lam(0xc9a227); }), false, 6); mop.rotation.z = -.2;
    cyl(5.6, z0 + 6.0, .35, .02, .68, M('teatop', function () { return lam(0x3b2a20); }), false, 12); cyl(5.6, z0 + 6.0, .05, .68, 0, M('dark', function () { return lam(0x333333); }), true, 6);
    var pot = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), lam(0xf4f4f0)); pot.position.set(5.5, .8, z0 + 6.0); scene.add(pot); cyl(5.75, z0 + 6.05, .04, .06, .7, lam(0xf4f4f0), false, 8);
    plant(6.6, z0 + 6.5, 1);
    roomSign(4, z0 + 6.98, Math.PI, 'LEVI · TEAM LEAD', '#1d1b24', '#f4f4f0');
  }
  /* ---------- Rohan: writer's nook ---------- */
  function buildRohan() {
    var z0 = roomRows(3)[0], zc = z0 + 3.5;
    var shelf = M('wshelf', function () { return lam(0x6b4a33, canvasTex(16, 32, function (g) { px(g, 0, 0, 16, 32, '#5a3d28'); for (var y = 2; y < 32; y += 6) { for (var x = 1; x < 15; x += 2) px(g, x, y, 2, 4, ['#e94e3c', '#2d6cdf', '#f2c14e', '#7cc35a', '#9b59b6', '#e8e0d0'][Math.floor(rnd() * 6)]); px(g, 0, y + 4, 16, 1, '#3a2418'); } })); });
    box(1.3, zc, .5, 5, 2.3, 0, shelf, true);
    box(4, z0 + .6, 2, .8, .76, 0, M('wdesk', function () { return lam(0x7a5236); }), true); box(4, z0 + .6, 2.06, .86, .05, .76, M('wdtop', function () { return lam(0x5a3d28); }));
    box(4, z0 + .6, .5, .35, .16, .81, M('typew', function () { return lam(0x2b2b30); })); plane(4, 1.08, z0 + .5, .3, .2, 0, lam(0xfffaf0));
    cyl(4.9, z0 + .6, .12, .02, .81, M('saucer', function () { return lam(0xf4f4f0); }), false, 10);
    [[4.6, z0 + 1.6], [5.1, z0 + 1.3], [3.2, z0 + 1.8], [5.6, z0 + 2.2]].forEach(function (q) { var b = new THREE.Mesh(new THREE.IcosahedronGeometry(.09, 0), M('crumple', function () { return lam(0xf4f4ee); })); b.position.set(q[0], .09, q[1]); scene.add(b); });
    item(4, z0 + 1.5, function () { return 'Read'; }, function () { return 'the page in the typewriter'; }, function () { note('Typewriter', 'Draft 9: “I automate the boring parts of your week.” Draft 8 was longer. Nobody talks about draft 8.'); }, 1.8);
    var arm = M('armch', function () { return lam(0x8a2c2c); });
    box(5.8, z0 + 5.6, .9, .9, .45, 0, arm, true); box(5.8, z0 + 6.0, .9, .2, .95, 0, arm); box(5.4, z0 + 5.6, .15, .9, .65, 0, arm); box(6.2, z0 + 5.6, .15, .9, .65, 0, arm);
    cyl(6.6, z0 + 6.5, .03, 1.5, 0, M('dark', function () { return lam(0x333333); }), true, 6); cyl(6.6, z0 + 6.5, .18, .22, 1.45, glow(0xffe7a8), false, 8);
    box(3.8, zc + .4, 3, 2.2, .01, 0, M('rug', function () { return lam(0x7a2c3c); }));
    wallArt(3.4, 1.6, z0 + 6.98, 2, 1.2, Math.PI, 64, 40, function (g) {
      speckle(g, 64, 40, [176, 128, 80], .15); px(g, 0, 0, 64, 2, '#5a3d28'); px(g, 0, 38, 64, 2, '#5a3d28');
      for (var i = 0; i < 7; i++) { var x = 4 + (i % 4) * 15, y = 5 + Math.floor(i / 4) * 17; px(g, x, y, 12, 9, '#fffaf0'); px(g, x + 2, y + 3, 8, 1, '#9aa4ab'); px(g, x + 2, y + 5, 6, 1, '#9aa4ab'); px(g, x + 5, y, 2, 2, '#e0503c'); }
    });
    roomSign(4, z0 + .03, 0, 'ROHAN · WRITER’S NOOK', '#f4ecd8', '#5a3d28');
  }
  /* ---------- Kuroko: editing bay ---------- */
  function buildKuroko() {
    var z0 = roomRows(4)[0], zc = z0 + 3.5;
    function timeline() { return canvasTex(64, 40, function (g) {
      px(g, 0, 0, 64, 40, '#101418'); px(g, 0, 0, 64, 14, '#1c2430'); px(g, 18, 2, 28, 10, '#3b6a8f');
      var x = 2; while (x < 62) { var w = 4 + Math.floor(rnd() * 10); px(g, x, 17, Math.min(w, 62 - x) - 1, 5, ['#9b59b6', '#2d6cdf', '#e0a040'][Math.floor(rnd() * 3)]); x += w; }
      for (var i = 2; i < 62; i++) { var hh = 1 + Math.floor(rnd() * 5); px(g, i, 30 - hh, 1, hh * 2, '#4fd08a'); }
      px(g, 40, 15, 1, 24, '#ff3b30');
    }); }
    box(1.8, zc, .8, 2.8, .76, 0, M('kdesk2', function () { return lam(0x1c1c22); }), true); box(1.8, zc, .86, 2.9, .05, .76, M('kdtop2', function () { return lam(0x0e0e12); }));
    plane(1.03, 1.55, zc - .65, 1.1, .7, Math.PI / 2, glow(0xffffff, timeline())); plane(1.03, 1.55, zc + .65, 1.1, .7, Math.PI / 2, glow(0xffffff, timeline()));
    box(1.6, zc - 1.3, .25, .25, .4, .81, M('spk', function () { return lam(0x2b2b30); })); box(1.6, zc + 1.3, .25, .25, .4, .81, M('spk', function () { return lam(0x2b2b30); }));
    cyl(2.75, zc, .25, .5, 0, M('chair', function () { return lam(0x1b1f2a); }));
    item(2.6, zc, function () { return 'Watch'; }, function () { return 'the edit'; }, function () { note('Edit timeline', 'A 30-second cut. Kuroko marked 14 frames to trim. You can’t see the difference. Viewers would feel it.'); }, 1.9);
    plane(5, 2.45, z0 + .03, 1.1, .75, 0, lam(0xffffff, canvasTex(16, 12, function (g) { px(g, 0, 0, 16, 12, '#f4f4f0'); px(g, 5, 5, 6, 5, '#e0503c'); px(g, 6, 6, 4, 3, '#f4f4f0'); })));
    var rim = new THREE.Mesh(new THREE.TorusGeometry(.22, .025, 6, 14), glow(0xff7a1a)); rim.rotation.x = Math.PI / 2; rim.position.set(5, 2.15, z0 + .32); scene.add(rim);
    var ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), lam(0xe0702a)); ball.position.set(5.9, .12, z0 + 1.4); scene.add(ball);
    var bb = new THREE.Mesh(new THREE.SphereGeometry(.45, 8, 6), lam(0x5fb6ff)); bb.scale.y = .55; bb.position.set(6.2, .25, z0 + 6.0); scene.add(bb); solids.push({ x0: 5.8, x1: 6.6, z0: z0 + 5.6, z1: z0 + 6.4 });
    wallArt(4, 1.7, z0 + 6.98, .9, 1.25, Math.PI, 24, 34, function (g) { px(g, 0, 0, 24, 34, '#1d1b24'); px(g, 2, 2, 20, 30, '#e0503c'); px(g, 5, 6, 14, 10, '#f4ecd8'); for (var i = 0; i < 5; i++) px(g, 4 + i * 4, 20, 2, 2, '#f4ecd8'); px(g, 4, 26, 16, 2, '#ffd36b'); });
    roomSign(4, z0 + 6.98, Math.PI, 'KUROKO · EDITING BAY', '#5fb6ff', '#101418');
  }
  /* ---------- Nami: money desk ---------- */
  function tangerine(x, z) {
    cyl(x, z, .22, .35, 0, M('pot', function () { return lam(0xb5653d); }), true, 8);
    var leaf = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), M('tleaf', function () { return lam(0x2f7a3a); })); leaf.position.set(x, 1.05, z); scene.add(leaf);
    cyl(x, z, .04, .6, .35, M('trunk', function () { return lam(0x5a3d28); }), false, 6);
    for (var i = 0; i < 6; i++) { var o = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 4), M('tang', function () { return lam(0xff8a1a); })); var a = i * 1.1; o.position.set(x + Math.cos(a) * .36, .9 + (i % 3) * .14, z + Math.sin(a) * .36); scene.add(o); }
  }
  function buildNami() {
    var z0 = roomRows(2)[0], zc = z0 + 3.5;
    box(19, zc, .8, 2.6, .76, 0, M('ndesk', function () { return lam(0xb07a3a); }), true); box(19, zc, .86, 2.7, .05, .76, M('ndtop', function () { return lam(0x8a5a26); }));
    box(18.9, zc - .6, .18, .24, .04, .81, M('calc', function () { return lam(0x2b2b30); }));
    [[19.1, zc + .3], [19.1, zc + .6], [18.85, zc + .45]].forEach(function (q, i) { cyl(q[0], q[1], .06, .05 + i * .04, .81, M('coin', function () { return lam(0xf2c14e); }), false, 8); });
    box(19.0, zc + 1, .3, .4, .1, .81, M('paper', function () { return lam(0xf4f4f0); }));
    cyl(18.15, zc, .25, .5, 0, M('chair', function () { return lam(0x1b1f2a); }));
    box(19.3, z0 + 6.3, .8, .8, 1, 0, M('safe', function () { return lam(0x3a3f48); }), true); cyl(18.89, z0 + 6.3, .12, .04, .55, M('dial', function () { return lam(0xf2c14e); }), false, 12).rotation.z = Math.PI / 2;
    wallArt(16.5, 1.65, z0 + .02, 2.6, 1.3, 0, 96, 48, function (g) {
      px(g, 0, 0, 96, 48, '#fffaf0'); px(g, 0, 0, 96, 2, '#b07a3a'); for (var y = 10; y < 44; y += 8) px(g, 8, y, 84, 1, '#e8e0d0');
      g.fillStyle = '#1d1b24'; g.font = 'bold 7px ui-monospace, Menlo, Consolas, monospace'; g.fillText('SUBSCRIPTIONS', 8, 8);
      var pts = [[8, 14], [22, 16], [36, 15], [50, 22], [64, 28], [78, 33], [90, 38]];
      for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1], n = b[0] - a[0]; for (var k = 0; k < n; k++) px(g, a[0] + k, Math.round(a[1] + (b[1] - a[1]) * k / n), 2, 2, '#2fa35a'); }
      px(g, 86, 40, 6, 2, '#2fa35a');
    });
    item(16.5, z0 + 1.3, function () { return 'Read'; }, function () { return 'the spending chart'; }, function () { note('Spending chart', 'Monthly subscriptions: going down. Free trials that turned paid without warning: zero. Nami would like that line to stay at zero.'); }, 1.9);
    tangerine(13.8, z0 + .6); tangerine(19.3, z0 + .6);
    roomSign(16.5, z0 + 6.98, Math.PI, 'NAMI · MONEY DESK', '#ffd36b', '#5a3d28');
  }
  /* ---------- Erina: design studio ---------- */
  function buildErina() {
    var z0 = roomRows(3)[0], zc = z0 + 3.5;
    wallArt(16.5, 1.7, z0 + .02, 3, 1.3, 0, 96, 42, function (g) {
      px(g, 0, 0, 96, 42, '#f4ecd8'); var c = ['#e94e7c', '#ffd36b', '#2d6cdf', '#1d1b24', '#9b59b6', '#4fd08a', '#f4a3b5', '#5fb6ff'];
      for (var i = 0; i < 8; i++) px(g, 4 + i * 11, 4, 9, 9, c[i]);
      px(g, 4, 17, 28, 20, '#cfd8e3'); px(g, 8, 21, 20, 12, '#9aa4ab'); px(g, 36, 17, 24, 20, '#f4a3b5'); px(g, 40, 27, 16, 6, '#fffaf0'); px(g, 64, 17, 28, 20, '#1d1b24'); px(g, 70, 23, 16, 2, '#ffd36b'); px(g, 70, 27, 10, 2, '#fffaf0');
      [[18, 16], [48, 16], [78, 16]].forEach(function (q) { px(g, q[0], q[1], 2, 2, '#e0503c'); });
    });
    item(16.5, z0 + 1.3, function () { return 'Look at'; }, function () { return 'the mood board'; }, function () { note('Mood board', 'Eight colours, three layouts, one rule written in the corner: “If it looks like a template, start again.”'); }, 1.9);
    box(18.7, zc, .9, 1.3, .9, 0, M('dtable', function () { return lam(0xf4f4f0); }), true);
    var top = plane(18.6, 1.05, zc, 1, 1.3, Math.PI / 2, lam(0xffffff, canvasTex(32, 40, function (g) { px(g, 0, 0, 32, 40, '#fffaf0'); px(g, 4, 4, 24, 14, '#e8e0d0'); px(g, 4, 22, 11, 14, '#f4a3b5'); px(g, 17, 22, 11, 14, '#cfd8e3'); }))); top.rotation.x = -.5; void top;
    wallArt(19.97, 1.5, zc + 1.6, 1.4, 1.6, -Math.PI / 2, 32, 40, function (g) { var c = ['#e94e7c', '#f4a3b5', '#ffd36b', '#4fd08a', '#5fb6ff', '#2d6cdf', '#9b59b6', '#1d1b24']; for (var i = 0; i < 8; i++) px(g, i * 4, 0, 4, 40, c[i]); for (var y = 8; y < 40; y += 8) px(g, 0, y, 32, 1, '#fffaf0'); });
    box(16, z0 + 6.8, 2, .3, .06, 1.2, M('mshelf', function () { return lam(0xd6b98c); }), true);
    for (var i = 0; i < 6; i++) { cyl(15.25 + i * .3, z0 + 6.8, .07, .14, 1.26, M('mug', function () { return lam(0xfffaf0); }), false, 10); }
    item(16, z0 + 6.0, function () { return 'Inspect'; }, function () { return 'the mugs'; }, function () { note('Mug shelf', 'Six mugs. Identical. Lined up with a ruler. This is what the kitchen could have been.'); }, 1.8);
    var ch = M('pinkch', function () { return lam(0xf4a3b5); }); box(14, z0 + .6, .8, .8, .45, 0, ch, true); box(14, z0 + .3, .8, .2, .9, 0, ch);
    plant(19.3, z0 + .5, 1);
    roomSign(16.5, z0 + 6.98, Math.PI, 'ERINA · DESIGN STUDIO', '#c9951f', '#fffaf0');
  }
  /* ---------- Raphael: front office ---------- */
  function buildFrontOffice() {
    var z0 = roomRows(1)[0], zc = z0 + 3.5;
    wallArt(16.5, 1.7, z0 + .02, 3, 1.5, 0, 128, 64, function (g) {
      px(g, 0, 0, 128, 64, '#1f4f8f');
      [[10, 12, 24, 14], [18, 26, 10, 18], [48, 10, 14, 10], [50, 22, 14, 20], [66, 10, 34, 18], [90, 34, 14, 10], [30, 50, 8, 4]].forEach(function (r) { px(g, r[0], r[1], r[2], r[3], '#3f8f4a'); px(g, r[0] + 2, r[1] + 2, r[2] - 4, 2, '#4fa35a'); });
      [[20, 18], [26, 34], [55, 15], [58, 30], [74, 16], [86, 20], [96, 38], [34, 52]].forEach(function (q) { px(g, q[0] - 1, q[1] - 1, 4, 4, 'rgba(255,211,107,.35)'); px(g, q[0], q[1], 2, 2, '#ffd36b'); });
    });
    item(16.5, z0 + 1.3, function () { return 'Look at'; }, function () { return 'the visitor map'; }, function () { note('Visitor map', 'A pretend map of where visitors come from, just for fun. Raphael doesn’t keep anyone’s details: nothing a visitor shares is saved.'); }, 1.9);
    wallArt(19.97, 1.5, zc, 1.8, 1.4, -Math.PI / 2, 40, 32, function (g) { px(g, 0, 0, 40, 32, '#7a5236'); for (var y = 0; y < 4; y++) for (var x = 0; x < 5; x++) { px(g, 1 + x * 8, 1 + y * 8, 6, 6, '#3a2418'); if (rnd() < .6) px(g, 2 + x * 8, 3 + y * 8, 4, 3, '#fffaf0'); } });
    var sofa = M('sofa', function () { return lam(0x3d5a8a); }); box(16.5, z0 + 6.55, 2.2, .7, .45, 0, sofa, true); box(16.5, z0 + 6.85, 2.2, .2, .9, 0, sofa);
    box(14, z0 + 1, .9, .6, .74, 0, M('wdesk', function () { return lam(0x7a5236); }), true); cyl(14.2, z0 + 1, .1, .25, .74, glow(0xffe7a8), false, 8);
    plant(19.3, z0 + 6.4, 1.1); plant(13.7, z0 + 6.4, .9);
    roomSign(16.5, z0 + 6.98, Math.PI, 'RAPHAEL · FRONT OFFICE', '#ffffff', '#2d6cdf');
  }
  /* ---------- the gym ---------- */
  function buildGym() {
    var z0 = roomRows(4)[0], zc = z0 + 3.5;
    wallArt(19.97, 1.5, zc, 4.5, 2, -Math.PI / 2, 64, 32, function (g) { for (var y = 0; y < 32; y++) px(g, 0, y, 64, 1, rgb([150, 186, 210], 1 - y * .008)); for (var i = 0; i < 6; i++) px(g, 6 + i * 11, 3 + i * 2, 1, 8, 'rgba(255,255,255,.6)'); px(g, 0, 0, 64, 1, '#9aa4ab'); px(g, 0, 31, 64, 1, '#9aa4ab'); });
    var dark = M('gdark', function () { return lam(0x2b2b30); });
    box(18.4, z0 + 1.3, 1.7, .75, .08, 0, dark); box(18.4, z0 + 1.3, 1.5, .55, .01, .08, M('belt', function () { return lam(0x111114); }));
    box(19.3, z0 + 1, .06, .06, 1.1, 0, dark, true); box(19.3, z0 + 1.6, .06, .06, 1.1, 0, dark, true); box(19.3, z0 + 1.3, .12, .7, .25, 1.05, dark); plane(19.23, 1.2, z0 + 1.3, .5, .18, -Math.PI / 2, glow(0x5cff9d));
    cyl(15.6, z0 + 1.3, .25, 1.05, .75, M('bag', function () { return lam(0xb02a2a); }), true, 10); cyl(15.6, z0 + 1.3, .015, 1.2, 1.8, M('chain', function () { return lam(0x9aa4ab); }), false, 4);
    item(15.6, z0 + 1.3, function () { return 'Punch'; }, function () { return 'the bag'; }, function () { Snd.act('punch', 1); toast('You punch the bag. The bag wins. Kenshin nods politely.'); }, 1.6);
    box(16.3, z0 + 4.8, .8, 1.8, .02, 0, M('mat', function () { return lam(0x7a4fd0); }));
    box(19.4, z0 + 5.2, .4, 1.6, 1, 0, dark, true);
    for (var i = 0; i < 4; i++) { var db = cyl(19.15, z0 + 4.6 + i * .4, .07, .3, .35 + (i % 2) * .4, M('dumb', function () { return lam(0x5a5f68); }), false, 8); db.rotation.x = Math.PI / 2; }
    box(14.2, z0 + 6.3, 1.4, .4, .45, 0, M('bench', function () { return lam(0x1d1b24); }), true);
    cyl(13.6, z0 + .5, .2, 1, 0, M('cooler', function () { return lam(0xe8eef2); }), true, 8); cyl(13.6, z0 + .5, .17, .45, 1, glow(0x7fc8ff), false, 8);
    roomSign(16.5, z0 + .03, 0, 'GYM · OPEN 24/7', '#ffffff', '#f07828');
  }

  /* ================= sound: music + effects, all synthesized (no audio files) ================= */
  var Snd = (function () {
    var ctx = null, master = null, music = null, sfx = null, nbuf = null, on = true, timer = 0, nextT = 0, s16 = 0, playing = false;
    try { on = localStorage.getItem('jb-o3-sound') !== 'off'; } catch (e) {}
    function init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      try { ctx = new AC(); } catch (e) { return false; }
      master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
      music = ctx.createGain(); music.gain.value = .3; music.connect(master);
      sfx = ctx.createGain(); sfx.gain.value = .6; sfx.connect(master);
      nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); var d = nbuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    }
    function ok() { return ctx && on && ctx.state === 'running'; }
    function tone(t, f0, f1, dur, gain, type, dest, filt) {
      var o = ctx.createOscillator(), g = ctx.createGain(), node = o; o.type = type || 'square';
      o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, gain), t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      if (filt) { var f = ctx.createBiquadFilter(); f.type = filt[0]; f.frequency.value = filt[1]; o.connect(f); node = f; }
      node.connect(g); g.connect(dest || sfx); o.start(t); o.stop(t + dur + .03);
    }
    function noise(t, dur, gain, type, freq, q, dest) {
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nbuf;
      f.type = type || 'lowpass'; f.frequency.value = freq || 1000; if (q) f.Q.value = q;
      g.gain.setValueAtTime(Math.max(.0002, gain), t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(dest || sfx); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
    }
    function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
    /* a cozy 8-bar loop in A minor: Am F C G, bass + soft square chords + a little melody + light drums */
    var CH = [[45, [57, 60, 64]], [41, [53, 57, 60]], [48, [55, 60, 64]], [43, [55, 59, 62]]];
    var MEL = [[76, 0, 0, 74, 72, 0, 69, 0, 72, 0, 74, 0, 76, 0, 0, 0], [72, 0, 0, 69, 72, 0, 74, 0, 76, 0, 74, 0, 72, 0, 0, 0],
      [79, 0, 0, 76, 74, 0, 72, 0, 74, 0, 76, 0, 79, 0, 81, 0], [79, 0, 0, 0, 76, 0, 74, 0, 71, 0, 0, 74, 0, 0, 0, 0]];
    var S16 = 60 / 92 / 4;
    function sched() {
      while (nextT < ctx.currentTime + .3) {
        var bar = Math.floor(s16 / 16) % 8, s = s16 % 16, ch = CH[bar % 4], t = nextT, m = MEL[bar % 4][s];
        if (s === 0 || s === 6 || s === 8 || s === 14) tone(t, mtof(ch[0]), 0, S16 * (s % 8 === 0 ? 3 : 1.6), .16, 'triangle', music);
        if (s === 0 || s === 8) ch[1].forEach(function (n) { tone(t, mtof(n), 0, S16 * 6, .022, 'square', music, ['lowpass', 1100]); });
        if (m && (bar < 4 || s % 4 === 0)) tone(t, mtof(bar < 4 ? m : m - 12), 0, S16 * 2.2, bar < 4 ? .045 : .06, bar < 4 ? 'square' : 'triangle', music, ['lowpass', 2400]);
        if (s % 2 === 0) noise(t, .03, .025, 'highpass', 7000, 0, music);
        if (s === 0 || s === 8 || s === 10) tone(t, 120, 45, .14, .2, 'sine', music);
        if (s === 4 || s === 12) noise(t, .09, .06, 'bandpass', 1800, .8, music);
        nextT += S16; s16++;
      }
    }
    function startMusic() { if (!ctx || playing) return; playing = true; nextT = ctx.currentTime + .15; timer = setInterval(sched, 60); }
    function stopMusic() { clearInterval(timer); playing = false; }
    function duck(d) { if (music) music.gain.setTargetAtTime(d ? .12 : .3, ctx.currentTime, .2); }
    function setOn(v) { on = v; try { localStorage.setItem('jb-o3-sound', on ? 'on' : 'off'); } catch (e) {} if (master) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .05); }
    var VOICE = { jarvis: [170, 'square'], kenshin: [150, 'square'], senku: [250, 'square'], raphael: [420, 'triangle'], levi: [135, 'square'], rohan: [200, 'square'], erina: [370, 'square'], nami: [330, 'square'], kuroko: [215, 'triangle'] };
    function now() { return ctx.currentTime; }
    var fx = {
      step: function (surf) {
        if (!ok()) return; var t = now();
        if (surf === 'carpet') { noise(t, .07, .18, 'lowpass', 320); }
        else if (surf === 'tile') { noise(t, .035, .1, 'highpass', 2600); noise(t, .05, .08, 'bandpass', 900, 1); }
        else if (surf === 'metal') { tone(t, 900, 620, .05, .025, 'triangle'); noise(t, .04, .06, 'bandpass', 3000, 2); }
        else { noise(t, .06, .16, 'bandpass', 520, 1); tone(t, 110, 70, .05, .05, 'sine'); }
      },
      door: function (open, v) { if (!ok()) return; var t = now(); v = v == null ? 1 : v; if (open) { tone(t, 190, 115, .45, .05 * v, 'sawtooth', sfx, ['bandpass', 700]); noise(t + .05, .3, .06 * v, 'bandpass', 1200, .7); } else { tone(t, 95, 48, .18, .3 * v, 'sine'); noise(t, .12, .12 * v, 'lowpass', 500); } },
      knock: function () { if (!ok()) return; var t = now(); [0, .17, .34].forEach(function (d) { tone(t + d, 150, 70, .09, .35, 'sine'); noise(t + d, .05, .12, 'lowpass', 700); }); },
      notice: function () { if (!ok()) return; var t = now(); tone(t, 880, 0, .06, .06, 'square', sfx, ['lowpass', 3000]); tone(t + .07, 1320, 0, .09, .06, 'square', sfx, ['lowpass', 3000]); },
      blip: function (id) { if (!ok()) return; var v = VOICE[id] || [240, 'square'], f = v[0] * (1 + (Math.random() - .5) * .3); tone(now(), f, f * 1.04, .055, id === 'kuroko' ? .03 : .045, v[1], sfx, ['lowpass', 2200]); },
      tick: function () { if (!ok()) return; tone(now(), 1200, 0, .03, .03, 'triangle'); },
      select: function () { if (!ok()) return; var t = now(); tone(t, 660, 0, .05, .05, 'square', sfx, ['lowpass', 2500]); tone(t + .05, 990, 0, .07, .05, 'square', sfx, ['lowpass', 2500]); },
      open: function () { if (!ok()) return; var t = now(); [523, 659, 784].forEach(function (f, i) { tone(t + i * .07, f, 0, .12, .05, 'square', sfx, ['lowpass', 2600]); }); },
      close: function () { if (!ok()) return; var t = now(); [784, 659, 523].forEach(function (f, i) { tone(t + i * .07, f, 0, .12, .045, 'square', sfx, ['lowpass', 2600]); }); },
      coffee: function () { if (!ok()) return; var t = now(); for (var i = 0; i < 6; i++) noise(t + i * .09, .08, .1, 'bandpass', 500 + Math.random() * 400, 4); tone(t + .6, 1500, 0, .08, .04, 'sine'); },
      water: function () { if (!ok()) return; var t = now(); tone(t, 380, 900, .12, .08, 'sine'); tone(t + .14, 500, 1100, .1, .06, 'sine'); },
      /* things the team is doing, quieter the further away they are */
      act: function (kind, vol) {
        if (!ok() || vol <= .02) return; var t = now(), v = vol;
        if (kind === 'type') { for (var i = 0; i < 4; i++) noise(t + i * .07 + Math.random() * .03, .02, .07 * v, 'highpass', 3500); }
        else if (kind === 'swish') { noise(t, .22, .22 * v, 'bandpass', 2400, 1.5); tone(t + .12, 1800, 2600, .12, .03 * v, 'triangle'); }
        else if (kind === 'chalk') { tone(t, 2400, 2900, .12, .02 * v, 'sawtooth', sfx, ['bandpass', 2800]); noise(t, .12, .04 * v, 'highpass', 4000); }
        else if (kind === 'bubble') { for (var j = 0; j < 3; j++) { var f = 500 + Math.random() * 500; tone(t + j * .1, f, f * 1.8, .07, .05 * v, 'sine'); } }
        else if (kind === 'arcade') { [988, 784, 1175, 1568].forEach(function (f, k) { tone(t + k * .08, f, 0, .07, .03 * v, 'square', sfx, ['lowpass', 3500]); }); }
        else if (kind === 'page') { noise(t, .12, .06 * v, 'bandpass', 3000, .5); }
        else if (kind === 'ring') { tone(t, 1320, 0, .08, .03 * v, 'square'); tone(t + .1, 1320, 0, .08, .03 * v, 'square'); }
        else if (kind === 'sip') { noise(t, .15, .04 * v, 'bandpass', 900, 2); }
        else if (kind === 'idea') { [784, 1047, 1319].forEach(function (f, k) { tone(t + k * .06, f, 0, .1, .04 * v, 'triangle'); }); }
        else if (kind === 'punch') { tone(t, 120, 55, .12, .32 * v, 'sine'); noise(t, .07, .14 * v, 'lowpass', 450); }
        else if (kind === 'run') { for (var r2 = 0; r2 < 4; r2++) { tone(t + r2 * .2, 90, 60, .06, .12 * v, 'sine'); noise(t + r2 * .2, .04, .05 * v, 'lowpass', 400); } }
        else if (kind === 'ball') { tone(t, 140, 80, .1, .2 * v, 'sine'); noise(t, .05, .06 * v, 'lowpass', 600); }
      }
    };
    fx.init = init; fx.startMusic = startMusic; fx.stopMusic = stopMusic; fx.duck = duck; fx.setOn = setOn;
    fx.isOn = function () { return on; }; fx.state = function () { return { ctx: ctx ? ctx.state : 'none', music: playing, notes: s16 }; }; fx.suspend = function () { if (ctx && ctx.state === 'running') ctx.suspend(); }; fx.resume = function () { if (ctx && ctx.state === 'suspended') ctx.resume(); };
    return fx;
  })();

  /* ================= the team: routines, activities, conversations ================= */
  /* Each activity: where to stand, what to look at (for the back / side views), which pose frames to cycle
     (front-facing poses play as they are; without frames the agent faces the "look" point), emote icons
     over their head, a sound, how long, and what they say about it if you ask what they're working on. */
  var ROUTINE = {
    jarvis: [
      { at: [3.1, 46.5], look: [1, 46.5], emotes: ['…', '!'], snd: 'type', dur: [6, 9], line: 'Updating the plan on the big screens. Three things today, in order.' },
      { at: [5.9, 44.3], frames: ['desk'], emotes: ['…'], snd: 'type', dur: [6, 9], line: 'Writing down what this session decided, so nothing lives only in a chat.' },
      { at: [4.1, 48.3], look: [5, 46.5], emotes: ['?', 'bulb'], snd: 'idea', dur: [5, 7], line: 'Looking at the week on the hologram. Something has to give, and I’m finding out what.' },
      { at: [18.3, 12.3], frames: ['side1', 'side2'], period: .22, snd: 'run', dur: [8, 11], line: 'Treadmill. I don’t get tired; I just like a routine.' },
      { at: [3.2, 49.3], frames: ['read'], emotes: ['…'], snd: 'page', dur: [4, 6], line: 'Reading my own notes. Past me left good ones, mostly.' }
    ],
    kenshin: [
      { at: [17.6, 46.5], look: [20, 46.5], emotes: ['…', '!'], snd: 'type', dur: [6, 9], line: 'Watching the monitors. One red line earlier; it was my own test.' },
      { at: [16.3, 47.9], frames: ['act1', 'act2', 'act2', 'sheathe'], period: .7, snd: 'swish', dur: [5, 7], line: 'Sword drills. Same idea as security: practise the boring parts until they’re automatic.' },
      { at: [15.3, 44.9], frames: ['desk'], emotes: ['…'], snd: 'type', dur: [5, 8], line: 'Scanning the repo for keys and passwords that shouldn’t be there.' },
      { at: [15.6, 12.2], frames: ['throw', 'front'], period: .35, snd: 'punch', dur: [6, 8], line: 'Punching bag. Better the bag than the firewall.' },
      { at: [14.7, 48.4], look: [13.7, 49.4], emotes: ['!'], dur: [3, 5], line: 'Checking the server rack. Lights are green. I trust green, then I check anyway.' }
    ],
    senku: [
      { at: [4.2, 36.4], look: [4.2, 35], emotes: ['?', '?', '…', 'bulb'], period: 1.6, snd: 'chalk', dur: [8, 11], line: 'Working a problem on the whiteboard. Two tools left; the numbers will pick one.' },
      { at: [2.7, 38.4], frames: ['act1', 'act2'], period: .8, emotes: ['spark'], snd: 'bubble', fx: 'bubbles', dur: [6, 8], line: 'Mixing a test batch. Science is just checking, carefully, again.' },
      { at: [5.4, 37.4], look: [6.3, 36], emotes: ['!'], dur: [3, 5], line: 'Checking the telescope. No reason. Some things you just want to see.' },
      { at: [11.0, 4.0], frames: ['coffee'], emotes: ['♪'], snd: 'sip', dur: [4, 6], line: 'Caffeine. A perfectly good chemical.' },
      { at: [4.6, 40.1], frames: ['read'], emotes: ['…'], snd: 'page', dur: [4, 6], line: 'Reading the pricing pages so you don’t have to. Footnotes included.' }
    ],
    raphael: [
      { at: [5.4, 53.6], frames: ['desk'], emotes: ['…'], snd: 'type', dur: [7, 10], line: 'Answering a visitor on the site. They asked if Joe is real. He is.' },
      { at: [5.4, 53.0], frames: ['wave'], emotes: ['heart'], dur: [2, 3], line: 'Waving at whoever walks in. That’s you, right now.' },
      { at: [16.5, 36.3], look: [16.5, 35], emotes: ['heart', '♪'], dur: [4, 6], line: 'Looking at the visitor map. It’s pretend, but I like the dots.' },
      { at: [18.9, 38.5], look: [20, 38.5], emotes: ['…'], snd: 'page', dur: [3, 5], line: 'Sorting messages for Joe. The real questions go straight to him.' },
      { at: [15.2, 40.4], frames: ['phone'], emotes: ['…'], snd: 'ring', dur: [4, 6], line: 'Taking a call. Well, pretending. I’m a website.' }
    ],
    levi: [
      { at: [4, 28.3], look: [4, 27], emotes: ['…', '!'], dur: [5, 7], line: 'Checking the org chart. One job each. Nobody doing two.' },
      { at: [4.4, 30.9], frames: ['desk'], emotes: ['…'], snd: 'type', dur: [5, 8], line: 'Writing up this week’s audit. Short, exact, no opinions without a fix.' },
      { at: [5.0, 32.4], frames: ['coffee'], emotes: ['♪'], snd: 'sip', dur: [4, 6], line: 'Tea. Properly brewed. Don’t touch the pot.' },
      { at: [9.6, 22.5], look: [8, 22.5], emotes: ['…', '!'], dur: [3, 5], line: 'Inspecting Rohan’s door. There’s a fingerprint on it. Of course there is.' },
      { at: [16.3, 16.0], frames: ['stretch'], dur: [5, 7], line: 'Stretching. A stiff team lead is a slow team lead.' },
      { at: [11.4, 38.5], look: [12, 38.5], emotes: ['!'], dur: [3, 5], line: 'Checking Raphael’s door. Clean. Good.' }
    ],
    rohan: [
      { at: [4.0, 20.6], look: [4, 19.7], emotes: ['…', '?', 'bulb'], period: 1.5, snd: 'type', dur: [7, 10], line: 'Typing draft ten. It’s shorter than draft nine, which was shorter than draft eight.' },
      { at: [4.9, 23.9], frames: ['read'], emotes: ['…'], snd: 'page', dur: [5, 7], line: 'Reading. Good writers steal; great ones at least read first.' },
      { at: [3.5, 25.2], look: [3.5, 26], emotes: ['?', '!'], dur: [4, 6], line: 'Rearranging the index cards. The story is in there somewhere.' },
      { at: [3.0, 2.3], look: [3, 1.3], emotes: ['…'], snd: 'coffee', dur: [3, 4], line: 'Making coffee. Words need fuel.' },
      { at: [4.6, 3.4], frames: ['act1', 'act2'], period: 1.3, emotes: ['?', 'bulb'], dur: [5, 7], line: 'Fixing a headline in my head while the coffee cools.' }
    ],
    kuroko: [
      { at: [2.8, 14.5], look: [1, 14.5], emotes: ['…', '!'], snd: 'type', dur: [7, 10], line: 'Trimming the edit. Fourteen frames. You won’t notice them gone; that’s the point.' },
      { at: [5.0, 13.0], frames: ['throw', 'front'], period: .6, snd: 'ball', dur: [4, 6], line: 'Shooting hoops. The trick is nobody sees where the pass came from.' },
      { at: [5.4, 16.0], frames: ['read'], emotes: ['…'], snd: 'page', dur: [5, 7], line: 'Reading on the beanbag. It’s quiet here. Like me.' },
      { at: [16.7, 2.0], look: [18.4, 2], emotes: ['♪', '!'], snd: 'arcade', dur: [6, 8], line: 'Playing the cat game. High score. Nobody noticed.' },
      { at: [13.4, 6.9], frames: ['phone'], emotes: ['…'], snd: 'ring', dur: [3, 5], line: 'Checking a render on my phone. Still exporting.' }
    ],
    nami: [
      { at: [18.0, 30.5], look: [20, 30.5], emotes: ['…', '!'], snd: 'type', dur: [6, 8], line: 'Going through receipts. One free trial turns paid on Friday. Noted.' },
      { at: [18.4, 32.6], look: [19.3, 33.3], emotes: ['!', 'heart'], dur: [3, 4], line: 'Checking the safe. Everything is where I left it. Good.' },
      { at: [16.5, 28.3], look: [16.5, 27], emotes: ['…', '♪'], dur: [4, 6], line: 'Updating the spending chart. Down again. I love this chart.' },
      { at: [15.2, 31.5], frames: ['phone'], emotes: ['…'], snd: 'ring', dur: [4, 6], line: 'On the phone about a price increase. I don’t like surprises.' },
      { at: [6.1, 7.6], frames: ['coffee'], emotes: ['♪'], snd: 'sip', dur: [3, 5], line: 'Free coffee. Best price there is.' }
    ],
    erina: [
      { at: [16.5, 20.3], look: [16.5, 19], emotes: ['?', '!', 'heart'], dur: [6, 8], line: 'Arranging the mood board. If it looks like a template, it comes down.' },
      { at: [17.4, 22.5], frames: ['read'], emotes: ['…'], snd: 'page', dur: [5, 7], line: 'Sketching a layout at the drafting table. Version three. The first two were fine; fine isn’t good.' },
      { at: [16.0, 25.0], look: [16, 26], emotes: ['heart'], dur: [3, 4], line: 'Admiring the mugs. They match. As mugs should.' },
      { at: [8.4, 6.6], frames: ['act1', 'act2'], period: 1.4, emotes: ['…', 'heart'], dur: [5, 7], line: 'Tasting. Acceptable. That’s my highest praise for a kitchen this ugly.' },
      { at: [6.8, 2.3], look: [6.5, 1.3], emotes: ['!', '?'], dur: [3, 5], line: 'Looking at the kitchen mugs. None of them match. Somebody chose this.' }
    ]
  };
  var SCRIPT = {
    jarvis: { hi: ['Welcome back, Joe.', 'Plan’s loaded, memory’s saved, and nothing goes public until you say so.'], again: ['Back already? Your seat is still warm. Figuratively.'],
      job: ['I’m the main assistant. I keep the plan, the memory and the to-do list.', 'When a job needs a specialist, I hand it to the right person on this floor, and I check their work before it reaches you.'],
      more: 'What else can I do for you?', card: 'Here’s my desk. Try not to touch the hologram.', bye: ['I’ll be here. I’m always here.'] },
    kenshin: { hi: ['Joe.', 'I scanned the repo again. Nothing leaked.', 'I’ll scan it again tomorrow anyway.'], again: ['Still here. Still watching the ports.'],
      job: ['I look for anything that could leak or be broken into: keys left in files, open ports, risky packages.', 'I report what I find and how serious it is. I never fix things on my own. You decide.'],
      more: 'Something else on your mind?', card: 'My desk. Mind the sword.', bye: ['Stay safe out there. Lock your screen.'] },
    senku: { hi: ['Joe! Perfect timing.', 'I compared three tools overnight. One wins clearly, and I have the sources to prove it.'], again: ['Back for more science? Excellent.'],
      job: ['Research. When you need to pick a tool or check a claim, I go and find real evidence instead of guessing.', 'You get a written report, one clear recommendation, and the honest trade-offs.'],
      more: 'What else do you want to know?', card: 'Here’s my desk. Don’t drink anything green.', bye: ['Go build something. I’ll keep reading.'] },
    raphael: { hi: ['Welcome to the office!', 'I’m Raphael. I greet visitors on Joe’s site and point them the right way.'], again: ['Hello again! The hallway is right behind you.'],
      job: ['When people visit Joe’s site, I’m the one behind the Ask Raphael button.', 'I show them what their browser shares, tell them none of it is saved, and send real questions to Joe. He answers better than I guess.'],
      more: 'Anything else I can help with?', card: 'This is my desk. It’s mostly a welcome mat.', bye: ['Enjoy the tour! The coffee in the kitchen is free.'] },
    levi: { hi: ['Joe.', 'I’m checking the team. Everyone has one job, and nobody is quietly doing two. Good.'], again: ['You again. The hallway’s clean, if you were wondering.'],
      job: ['I audit the team itself. Whose instructions went stale, who overlaps, who’s missing.', 'I report with exact fixes. I don’t edit anyone’s file myself.'],
      more: 'Anything else?', card: 'My notes. Read them properly.', bye: ['Don’t track mud into the kitchen.'] },
    rohan: { hi: ['Ah, Joe.', 'I cut your last draft in half. It reads better now. You’re welcome.'], again: ['Back for more edits? Bring a draft.'],
      job: ['Words. Headlines, posts, emails, the copy on your site.', 'I make it shorter and sharper until it sounds like you on a good day.'],
      more: 'What else?', card: 'Here. My desk, and everything I’ve crossed out.', bye: ['Go. And write less.'] },
    erina: { hi: ['Oh. It’s you.', 'My studio isn’t finished, so I’m judging the kitchen instead. The mugs don’t match.'], again: ['Still here. The mugs still don’t match.'],
      job: ['I judge design. If a client or the public will see it, it passes my eye first.', 'I tell you what’s wrong, why, and the one change that matters most.'],
      more: 'Anything else, or are we done?', card: 'My desk. Look, don’t touch.', bye: ['Fix the mugs.'] },
    nami: { hi: ['Joe! Good timing.', 'Nothing renewed this month without you knowing. Let’s keep it that way.'], again: ['Back again? Your wallet says hi.'],
      job: ['I watch what you’re being charged: subscriptions, free trials about to turn paid, API bills with no cap.', 'I read the receipts so you don’t have to, and give you dates and amounts. I never pay or cancel anything myself.'],
      more: 'Anything else money-related?', card: 'My desk. Everything on it is labelled and dated.', bye: ['See you. Don’t sign up for anything on the way out.'] },
    kuroko: { hi: ['…', 'Oh, hi, Joe. You didn’t see me? That happens a lot.'], again: ['I’ve been standing here the whole time.'],
      job: ['I judge anything that moves: cuts, pacing, captions, sound hits.', 'I give exact timestamps and the fix. Quiet work, but you’d notice if it was missing.'],
      more: 'Anything else?', card: 'My desk. You probably walked past it.', bye: ['I’ll be around. Probably right behind you.'] }
  };
  var START = { jarvis: [4.2, 47.6], kenshin: [17.4, 45.6], senku: [3.4, 39.2], raphael: [5.4, 53.6], levi: [4.4, 30.2], rohan: [4.6, 21.6], nami: [17.2, 30.5], erina: [16.5, 21.2], kuroko: [3.6, 14.5] };

  /* ---------- emote icons drawn in code ---------- */
  var EMO = {};
  function emoteTex(kind) {
    if (EMO[kind]) return EMO[kind];
    var t = canvasTex(16, 16, function (g) {
      px(g, 1, 1, 14, 12, '#1d1b24'); px(g, 2, 2, 12, 10, '#fffaf0'); px(g, 6, 13, 4, 1, '#1d1b24'); px(g, 7, 14, 2, 1, '#1d1b24');
      var ink = '#1d1b24';
      if (kind === '?') { px(g, 6, 3, 4, 1, ink); px(g, 10, 4, 1, 2, ink); px(g, 8, 6, 2, 1, ink); px(g, 7, 7, 1, 2, ink); px(g, 7, 10, 1, 1, ink); }
      else if (kind === '!') { px(g, 7, 3, 2, 5, '#e0503c'); px(g, 7, 9, 2, 2, '#e0503c'); }
      else if (kind === '…') { px(g, 4, 7, 2, 2, ink); px(g, 7, 7, 2, 2, ink); px(g, 10, 7, 2, 2, ink); }
      else if (kind === 'bulb') { px(g, 6, 3, 4, 1, '#f2b705'); px(g, 5, 4, 6, 3, '#ffd36b'); px(g, 6, 7, 4, 1, '#ffd36b'); px(g, 7, 8, 2, 1, '#9aa4ab'); px(g, 7, 9, 2, 1, '#6b7280'); px(g, 3, 3, 1, 1, '#f2b705'); px(g, 12, 3, 1, 1, '#f2b705'); }
      else if (kind === 'heart') { px(g, 4, 4, 3, 2, '#e94e7c'); px(g, 9, 4, 3, 2, '#e94e7c'); px(g, 4, 6, 8, 2, '#e94e7c'); px(g, 5, 8, 6, 1, '#e94e7c'); px(g, 7, 9, 2, 1, '#e94e7c'); }
      else if (kind === '♪') { px(g, 9, 3, 1, 6, ink); px(g, 10, 3, 2, 1, ink); px(g, 11, 4, 1, 1, ink); px(g, 6, 8, 3, 2, ink); }
      else if (kind === 'spark') { px(g, 7, 3, 2, 8, '#5cff9d'); px(g, 4, 6, 8, 2, '#5cff9d'); px(g, 4, 3, 1, 1, '#2d6cdf'); px(g, 11, 10, 1, 1, '#2d6cdf'); }
    });
    EMO[kind] = t; return t;
  }

  /* ---------- a walk grid (half-metre cells) so the team can find their way around the furniture ---------- */
  var NS = .5, NW = GW * 2, NH = GH * 2, nav = null;
  function freeAt(x, z, r) {
    for (var cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) for (var cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      var c = C(cx, cz); if (!c || (c.solid && !c.door)) { if (hitR(x, z, cx, cx + 1, cz, cz + 1, r)) return false; }
    }
    for (var i = 0; i < solids.length; i++) { var s = solids[i]; if (hitR(x, z, s.x0, s.x1, s.z0, s.z1, r)) return false; }
    return true;
  }
  function hitR(x, z, x0, x1, z0, z1, r) { var nx = Math.max(x0, Math.min(x, x1)), nz = Math.max(z0, Math.min(z, z1)); return (x - nx) * (x - nx) + (z - nz) * (z - nz) < r * r; }
  function buildNav() { nav = new Uint8Array(NW * NH); for (var j = 0; j < NH; j++) for (var i = 0; i < NW; i++) nav[j * NW + i] = freeAt((i + .5) * NS, (j + .5) * NS, .22) ? 1 : 0; }
  function nidx(x, z) { var i = Math.floor(x / NS), j = Math.floor(z / NS); return (i < 0 || j < 0 || i >= NW || j >= NH) ? -1 : j * NW + i; }
  function nearestFree(k) {
    if (k >= 0 && nav[k]) return k; var i0 = k % NW, j0 = Math.floor(k / NW);
    for (var r = 1; r < 6; r++) for (var dj = -r; dj <= r; dj++) for (var di = -r; di <= r; di++) { var i = i0 + di, j = j0 + dj; if (i >= 0 && j >= 0 && i < NW && j < NH && nav[j * NW + i]) return j * NW + i; }
    return -1;
  }
  function clearLine(ax, az, bx, bz) { var d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .15); for (var s = 1; s < n; s++) { var k = nidx(ax + (bx - ax) * s / n, az + (bz - az) * s / n); if (k < 0 || !nav[k]) return false; } return true; }
  function findPath(ax, az, bx, bz) {
    var s = nearestFree(nidx(ax, az)), g = nearestFree(nidx(bx, bz)); if (s < 0 || g < 0) return [[bx, bz]];
    var prev = new Int32Array(NW * NH).fill(-1), q = [s], h = 0; prev[s] = s;
    var D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (h < q.length) {
      var k = q[h++]; if (k === g) break; var i = k % NW, j = Math.floor(k / NW);
      for (var d = 0; d < 8; d++) {
        var ni = i + D[d][0], nj = j + D[d][1]; if (ni < 0 || nj < 0 || ni >= NW || nj >= NH) continue;
        var nk = nj * NW + ni; if (!nav[nk] || prev[nk] !== -1) continue;
        if (d > 3 && (!nav[j * NW + ni] || !nav[nj * NW + i])) continue;   /* no cutting corners */
        prev[nk] = k; q.push(nk);
      }
    }
    if (prev[g] === -1) return [[bx, bz]];
    var cells = []; for (var c = g; c !== s; c = prev[c]) cells.push(c); cells.reverse();
    var pts = cells.map(function (c) { return [((c % NW) + .5) * NS, (Math.floor(c / NW) + .5) * NS]; }); pts.push([bx, bz]);
    var out = [], cx = ax, cz = az, p = 0;   /* string-pull: skip every point we can see past */
    while (p < pts.length) { var far = p; for (var q2 = pts.length - 1; q2 > p; q2--) if (clearLine(cx, cz, pts[q2][0], pts[q2][1])) { far = q2; break; } out.push(pts[far]); cx = pts[far][0]; cz = pts[far][1]; p = far + 1; }
    return out;
  }

  /* ---------- the NPCs themselves ---------- */
  var loader = null, H = 1.75;
  function loadFrame(n, name, mirror) {
    var key = name + (mirror ? '-m' : ''); if (n.tex[key] !== undefined) return;
    n.tex[key] = null;
    var im = new Image(); im.decoding = 'async';
    im.onload = function () {
      var src = im;
      if (mirror) { var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var g = c.getContext('2d'); g.translate(im.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0); src = c; }
      var t = src === im ? new THREE.Texture(im) : new THREE.CanvasTexture(src); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
      n.tex[key] = { t: t, w: im.width, h: im.height };
    };
    im.src = 'assets/team/' + n.id + '-' + name + '.webp';
  }
  function buildNPCs() {
    Object.keys(START).forEach(function (id) {
      var mat = new THREE.SpriteMaterial({ color: 0xf2f2f2, fog: true, transparent: true, alphaTest: .5 }), sp = new THREE.Sprite(mat);
      sp.scale.set(H * .45, H, 1); scene.add(sp);
      var em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoteTex('…'), transparent: true, alphaTest: .5, fog: false, depthTest: true })); em.visible = false; em.scale.set(.36, .36, 1); scene.add(em);
      var n = { id: id, x: START[id][0], z: START[id][1], sp: sp, mat: mat, em: em, tex: {}, frame: '', st: 'idle', wait: Math.random() * 2, acts: ROUTINE[id], ai: -1, act: null, path: null, hx: 0, hz: 1, ph: Math.random() * 6, talks: 0, noticed: false, emT: 0, emI: 0, sndT: 0, fT: 0, fI: 0, bub: [] };
      ['front', 'side1', 'side2', 'back1', 'back2'].forEach(function (f) { loadFrame(n, f); });
      loadFrame(n, 'side1', true); loadFrame(n, 'side2', true);
      n.acts.forEach(function (a) { (a.frames || []).forEach(function (f) { loadFrame(n, f); }); });
      loadFrame(n, 'wave');
      npcs.push(n);
      n.item = item(n.x, n.z, function () { return 'Talk to'; }, function () { return nameOf(id); }, function () { talk(n); }, 2.2);
    });
  }
  function setFrame(n, name) {
    var f = n.tex[name]; if (!f) { f = n.tex.front; name = 'front'; } if (!f || n.frame === name) return;
    n.frame = name; n.mat.map = f.t; n.mat.needsUpdate = true;
    var h = H * f.h / 240; n.sp.scale.set(h * f.w / f.h, h, 1); n.hgt = h;
  }
  function nextAct(n) {
    n.ai = (n.ai + 1) % n.acts.length; var a = n.acts[n.ai];
    n.path = findPath(n.x, n.z, a.at[0], a.at[1]); n.st = 'walk'; n.act = a;
  }
  function beginAct(n) {
    var a = n.act; n.st = 'act'; n.wait = a.dur[0] + Math.random() * (a.dur[1] - a.dur[0]); n.emI = 0; n.emT = .4; n.fI = 0; n.fT = 0; n.sndT = .3;
    if (a.look) { var dx = a.look[0] - n.x, dz = a.look[1] - n.z, d = Math.hypot(dx, dz) || 1; n.hx = dx / d; n.hz = dz / d; }
  }
  function viewFrame(n, walking, t) {   /* pick front / back / side by where the camera is, like an old shooter */
    var cx = camera.position.x - n.x, cz = camera.position.z - n.z, cd = Math.hypot(cx, cz) || 1, dot = (n.hx * cx + n.hz * cz) / cd;
    var alt = walking && Math.floor(t * 3.6 + n.ph) % 2 ? 2 : 1;
    if (dot > .55) return 'front';
    if (dot < -.55) return walking ? 'back' + alt : 'back1';
    var right = n.hx * Math.cos(me.yaw) - n.hz * Math.sin(me.yaw);   /* heading along the camera's right vector */
    return (walking ? 'side' + alt : 'side2') + (right >= 0 ? '' : '-m');
  }
  function emote(n, kind) {
    if (!kind) { n.em.visible = false; return; }
    n.em.material.map = emoteTex(kind); n.em.material.needsUpdate = true; n.em.visible = true; n.emPop = .18;
  }
  function updNPC(n, dt, t) {
    var dxp = me.x - n.x, dzp = me.z - n.z, dp = Math.hypot(dxp, dzp), vol = Math.max(0, 1 - dp / 7);
    var looking = (-Math.sin(me.yaw) * -dxp + -Math.cos(me.yaw) * -dzp) / (dp || 1) > .6;
    var bob = 0, sq = 1;
    if (n.st === 'talk' || n.st === 'bye') {
      n.hx = dxp / (dp || 1); n.hz = dzp / (dp || 1);
      if (n.st === 'bye') { n.wait -= dt; setFrame(n, n.tex.wave ? 'wave' : 'front'); if (n.wait <= 0) { n.st = 'act'; n.wait = Math.max(n.wait, 1.5); emote(n, null); if (n.act && n.act.at && Math.hypot(n.x - n.act.at[0], n.z - n.act.at[1]) > .2) { n.path = findPath(n.x, n.z, n.act.at[0], n.act.at[1]); n.st = 'walk'; } else if (n.act) beginAct(n); } }
      else setFrame(n, 'front');
      sq = 1 + Math.sin(t * 2.4 + n.ph) * .012;
    } else if (n.st === 'walk') {
      var p = n.path && n.path[0];
      if (!p) { if (n.act) beginAct(n); else n.st = 'idle'; }
      else {
        var dx = p[0] - n.x, dz = p[1] - n.z, d = Math.hypot(dx, dz), sp = n.id === 'levi' ? 1.25 : 1.05;
        var nx = n.x + dx / (d || 1) * Math.min(d, sp * dt), nz = n.z + dz / (d || 1) * Math.min(d, sp * dt);
        var ahead = C(Math.floor(n.x + dx / (d || 1) * .9), Math.floor(n.z + dz / (d || 1) * .9));
        if (ahead && ahead.door) { if (!ahead.door.open) openDoor(ahead.door, true, vol, true); else if (ahead.door.byNpc != null) ahead.door.byNpc = Math.max(ahead.door.byNpc, 3); }
        /* two teammates meeting: the one lower in the list has right of way; the other waits up to a second, then
           squeezes past (no yielding to someone standing still, and no "after you" loops) */
        if (n.ghost > 0) n.ghost -= dt;
        var me_i = npcs.indexOf(n), crowd = !(n.ghost > 0) && npcs.some(function (o, oi) { return o !== n && o.st === 'walk' && oi < me_i && Math.hypot(o.x - nx, o.z - nz) < .55 && Math.hypot(o.x - nx, o.z - nz) < Math.hypot(o.x - n.x, o.z - n.z); });
        if (crowd && (n.yieldT = (n.yieldT || 0) + dt) > 1) { n.ghost = 2; n.yieldT = 0; crowd = false; }
        if (crowd) setFrame(n, viewFrame(n, false, t));
        else if (Math.hypot(me.x - nx, me.z - nz) < .75) { n.hx = dxp / (dp || 1); n.hz = dzp / (dp || 1); setFrame(n, 'front'); if (!n.excuse) { n.excuse = true; emote(n, '!'); n.emT = 1; } }   /* you're in the way: they wait for you */
        else {
          n.excuse = false; if (!(n.ghost > 0)) n.yieldT = 0; n.x = nx; n.z = nz; if (d > .001) { n.hx = dx / d; n.hz = dz / d; }
          if (d <= sp * dt + .001) n.path.shift();
          setFrame(n, viewFrame(n, true, t)); bob = Math.abs(Math.sin(t * 7.2 + n.ph)) * .04;
        }
      }
    } else if (n.st === 'act') {
      var a = n.act;
      n.wait -= dt;
      if (dp < 2.4 && looking && !a.frames) { n.hx = dxp / dp; n.hz = dzp / dp; setFrame(n, 'front'); }   /* they glance at you when you come close */
      else if (a.frames) { n.fT -= dt; if (n.fT <= 0) { n.fI = (n.fI + 1) % a.frames.length; n.fT = a.period || 2.5; } setFrame(n, a.frames[n.fI]); if (a.look) { n.hx = 0; n.hz = 1; } }
      else setFrame(n, viewFrame(n, false, t));
      sq = 1 + Math.sin(t * 2.4 + n.ph) * .015;
      n.sndT -= dt; if (n.sndT <= 0 && a.snd) { Snd.act(a.snd, vol); n.sndT = a.snd === 'type' ? .55 : a.snd === 'swish' ? (a.period || .7) * 2 : a.snd === 'arcade' ? 1.1 : 2.4 + Math.random() * 2; }
      if (a.emotes && a.emotes.length) { n.emT -= dt; if (n.emT <= 0) { if (n.em.visible) { emote(n, null); n.emT = .5 + Math.random() * .8; } else { var k = a.emotes[n.emI % a.emotes.length]; n.emI++; emote(n, k); n.emT = a.period || 1.5; if (k === 'bulb') Snd.act('idea', vol); } } }
      if (a.fx === 'bubbles') bubbles(n, dt, t); else hideBubbles(n);
      if (n.wait <= 0) { emote(n, null); hideBubbles(n); nextAct(n); }
    } else { n.wait -= dt; setFrame(n, 'front'); if (n.wait <= 0) nextAct(n); }
    /* they notice you: a "!" and a little sound, once per approach */
    if (dp < 2.8 && looking && !n.noticed && n.st !== 'talk' && !dlg.open) { n.noticed = true; emote(n, '!'); n.emT = 1.2; Snd.notice(); }
    if (dp > 5) n.noticed = false;
    var hg = n.hgt || H;
    n.sp.position.set(n.x, hg / 2 * sq + bob, n.z); n.sp.scale.y = hg * sq;
    if (n.em.visible) { var pop = n.emPop > 0 ? 1 + n.emPop * 2 : 1; n.emPop = Math.max(0, (n.emPop || 0) - dt); n.em.scale.set(.36 * pop, .36 * pop, 1); n.em.position.set(n.x, Math.min(hg, 2.1) + .32 + Math.sin(t * 3) * .03, n.z); }
    n.item.x = n.x; n.item.z = n.z;
  }
  function bubbles(n, dt, t) {
    if (!n.bub.length) for (var i = 0; i < 4; i++) { var b = new THREE.Sprite(new THREE.SpriteMaterial({ color: [0x5cff9d, 0x9be7ff][i % 2], transparent: true, opacity: .85 })); b.scale.set(.06, .06, 1); scene.add(b); n.bub.push({ s: b, k: i / 4 }); }
    var cx = camera.position.x - n.x, cz = camera.position.z - n.z, cd = Math.hypot(cx, cz) || 1;
    n.bub.forEach(function (b) { b.k = (b.k + dt * .7) % 1; b.s.visible = true; b.s.position.set(n.x + cx / cd * .25 + Math.sin(b.k * 9 + n.ph) * .05, 1.05 + b.k * .6, n.z + cz / cd * .25); b.s.material.opacity = .85 * (1 - b.k); });
  }
  function hideBubbles(n) { n.bub.forEach(function (b) { b.s.visible = false; }); }

  /* ---------------- the player (you're Joe) ---------------- */
  var me = { x: 10.5, z: 55, yaw: 0, pitch: 0, bob: 0, turnTo: null, stepK: 0 }, R = .28, keys = {}, joy = null, lookT = null, raf = 0, last = 0, isOpen = false, focus = null, focusKey = '', opener = null;
  function blockedAt(x, z) {
    for (var cz = Math.floor(z - R); cz <= Math.floor(z + R); cz++) for (var cx = Math.floor(x - R); cx <= Math.floor(x + R); cx++) {
      var c = C(cx, cz); if (!c) return true;
      var solid = c.door ? !(c.door.open && Math.abs(c.door.ang) > 1.2) : c.solid;
      if (solid && hit(x, z, cx, cx + 1, cz, cz + 1)) return true;
    }
    for (var i = 0; i < solids.length; i++) { var s = solids[i]; if (hit(x, z, s.x0, s.x1, s.z0, s.z1)) return true; }
    for (var j = 0; j < npcs.length; j++) { var n = npcs[j]; if ((x - n.x) * (x - n.x) + (z - n.z) * (z - n.z) < (R + .24) * (R + .24) && (me.x - n.x) * (me.x - n.x) + (me.z - n.z) * (me.z - n.z) >= (R + .24) * (R + .24)) return true; }
    return false;
  }
  function hit(x, z, x0, x1, z0, z1) { var nx = Math.max(x0, Math.min(x, x1)), nz = Math.max(z0, Math.min(z, z1)); return (x - nx) * (x - nx) + (z - nz) * (z - nz) < R * R; }
  function move(dx, dz) {
    if (dx && !blockedAt(me.x + dx, me.z)) me.x += dx;
    if (dz && !blockedAt(me.x, me.z + dz)) me.z += dz;
  }
  var SURF = { hall: 'carpet', lobby: 'wood', kitchen: 'tile', senku: 'tile', jarvis: 'metal', kenshin: 'metal', levi: 'wood', rohan: 'wood', kuroko: 'carpet', nami: 'wood', erina: 'tile', raphael: 'carpet', gym: 'carpet' };
  function step(dt) {
    var f = (keys.w ? 1 : 0) - (keys.s ? 1 : 0), s = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), turn = (keys.tr ? 1 : 0) - (keys.tl ? 1 : 0);
    if (joy && joy.on) { f += -joy.y; s += joy.x; }
    me.yaw -= turn * 2.2 * dt;
    if (me.turnTo != null) {   /* turn to face whoever you're talking to */
      var dy = Math.atan2(Math.sin(me.turnTo - me.yaw), Math.cos(me.turnTo - me.yaw));
      me.yaw += dy * Math.min(1, dt * 8); me.pitch += (-.2 - me.pitch) * Math.min(1, dt * 8); if (Math.abs(dy) < .01 && Math.abs(me.pitch + .2) < .01) me.turnTo = null;   /* tilt down a touch so their face sits above the talk box */
    }
    var len = Math.hypot(f, s), sp = keys.run ? 4.6 : 2.7;
    if (len > 1) { f /= len; s /= len; }
    if (len > .05 && !dlg.open) {
      var sin = Math.sin(me.yaw), cos = Math.cos(me.yaw), ox = me.x, oz = me.z;
      move((-sin * f + cos * s) * sp * dt, (-cos * f - sin * s) * sp * dt);
      var moved = Math.hypot(me.x - ox, me.z - oz);
      if (moved > .0005) {
        me.bob += dt * (keys.run ? 13 : 9);
        var k = Math.floor(me.bob / Math.PI); if (k !== me.stepK) { me.stepK = k; var c = C(Math.floor(me.x), Math.floor(me.z)); Snd.step(SURF[c && c.reg] || 'carpet'); }
      }
    } else me.bob *= .9;
    doors.forEach(function (d) {   /* doors the team opened close behind them once nobody is in the way */
      if (d.byNpc > 0) { d.byNpc -= dt; if (d.byNpc <= 0) { var dd = Math.hypot(me.x - d.x, me.z - d.z); if (dd < 1.4 || npcs.some(function (n) { return Math.hypot(n.x - d.x, n.z - d.z) < 1.4; })) d.byNpc = 1; else openDoor(d, false, Math.max(0, 1 - dd / 7)); } }
    });
    doors.forEach(function (d) { if (d.ang !== d.target) { var k2 = Math.min(1, dt * 5); d.ang += (d.target - d.ang) * k2; if (Math.abs(d.target - d.ang) < .01) d.ang = d.target; d.pivot.rotation.y = d.ang; } });
    var t = performance.now() / 1000;
    if (!calm()) blinkers.forEach(function (b) {
      if (b.k === 'spin') { b.m.rotation.y = t * 1.2; b.m.position.y = 1.45 + Math.sin(t * 2) * .05; }
      else if (b.k === 'pulse') b.m.material.color.setHSL(.54, .9, .55 + Math.sin(t * 3) * .12);
      else if (b.k === 'blink') b.m.visible = Math.floor(t * 2) % 2 === 0;
      else if (b.k === 'bubble') b.m.position.y = b.base + Math.sin(t * 4 + b.t) * .01;
    });
    camera.position.set(me.x, 1.6 + (calm() ? 0 : Math.sin(me.bob) * .035), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
    npcs.forEach(function (n) { updNPC(n, dt, t); });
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

  /* ---------------- HUD: prompt, toast, conversations ---------------- */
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

  /* A conversation has a start (they notice you, turn, greet you over a page or two), a middle (a menu of topics;
     every answer ends with "anything else?"), and an end (a goodbye line, a wave, then back to work). */
  function talk(n) {
    var id = n.id, S = SCRIPT[id]; if (!S) return;
    n.st = 'talk'; n.talks++; emote(n, null); hideBubbles(n); dlg.npc = n; dlg.ending = false;
    me.turnTo = Math.atan2(me.x - n.x, me.z - n.z);
    Snd.notice(); Snd.duck(true);
    say(id, n.talks > 1 ? S.again : S.hi, menu(n));
  }
  function menu(n) {
    var id = n.id, S = SCRIPT[id];
    function back() { say(id, [S.more], menu(n)); }
    return [
      ['What are you working on?', function () {
        var L = (team().lines && team().lines(id)) || [], a = n.act && n.act.line ? n.act.line : 'Same as always: my one job, done properly.';
        var pages = [a], rest = L.filter(function (l) { return a.toLowerCase().indexOf(l[1].toLowerCase()) < 0; });
        if (rest.length) { var w = rest[Math.floor(Math.random() * rest.length)]; pages.push('Then it’s back to my list: ' + w[1] + '.'); }
        say(id, pages, back);
      }],
      ['What do you do here?', function () { say(id, S.job, back); }],
      ['Show me your desk', function () { say(id, [S.card], function () { endTalk(n, true); if (team().open) team().open(id, canvas); }); }],
      ['Bye for now', function () { bye(n); }]
    ];
  }
  function bye(n) { dlg.ending = true; say(n.id, SCRIPT[n.id].bye, function () { endTalk(n); }); }
  function endTalk(n, toCard) {
    closeDlg(); Snd.close(); Snd.duck(false); dlg.npc = null;
    n.st = 'bye'; n.wait = toCard ? .3 : 1.6; n.noticed = true;
    if (toCard) exitLock();
  }
  function note(title, text) { dlg.npc = null; say(null, [text], null, title); }
  var typeT = 0;
  function say(id, pages, after, title) {
    exitLock(); dlg.open = true; showPrompt();
    dlg.spk = id; dlg.title = title || ''; dlg.pages = pages; dlg.i = 0; dlg.after = after;
    hud.dlg.hidden = false; showPage();
  }
  function showPage() {
    var text = dlg.pages[dlg.i], last = dlg.i === dlg.pages.length - 1, choices = last && Array.isArray(dlg.after) ? dlg.after : null, id = dlg.spk;
    hud.dName.textContent = id ? nameOf(id) : dlg.title;
    hud.dFace.hidden = !id; if (id) hud.dFace.src = 'assets/team/' + id + '-front.webp';
    hud.dChoices.innerHTML = ''; hud.more.hidden = true; dlg.choices = null;
    clearInterval(typeT);
    function done() {
      dlg.typing = false;
      if (choices) {
        dlg.choices = choices;
        hud.dChoices.innerHTML = choices.map(function (c, i) { return '<button type="button" data-i="' + i + '"><kbd>' + (i + 1) + '</kbd> ' + esc(c[0]) + '</button>'; }).join('');
        var b = hud.dChoices.querySelector('button'); if (b) b.focus({ preventScroll: true });
      } else hud.more.hidden = false;
    }
    if (calm()) { hud.dText.textContent = text; done(); return; }
    var n = 0, shown = 0; dlg.typing = true; dlg.full = text; dlg.done = done; hud.dText.textContent = '';
    typeT = setInterval(function () {
      n++; hud.dText.textContent = text.slice(0, n);
      var ch = text.charAt(n - 1); if (id && /[\w…]/.test(ch) && ++shown % 2 === 0) Snd.blip(id);
      if (n >= text.length) { clearInterval(typeT); done(); }
    }, 26);
  }
  function advance() {   /* E / Space / tap: finish the line, or go to the next page, or run what comes after */
    if (!dlg.open) return;
    if (dlg.typing) { clearInterval(typeT); hud.dText.textContent = dlg.full; dlg.done(); return; }
    if (dlg.choices) return;
    Snd.tick();
    if (dlg.i < dlg.pages.length - 1) { dlg.i++; showPage(); return; }
    var a = dlg.after; if (typeof a === 'function') a(); else closeDlg();
  }
  function pick(i) {
    if (!dlg.open) return;
    if (dlg.typing) { advance(); return; }
    var c = dlg.choices && dlg.choices[i]; if (c) { Snd.select(); c[1](); }
  }
  function leaveTalk() {   /* Esc mid-conversation: say goodbye properly; a second Esc just closes */
    if (dlg.npc && !dlg.ending) { bye(dlg.npc); return; }
    if (dlg.npc) { endTalk(dlg.npc); return; }
    closeDlg();
  }
  function closeDlg() { clearInterval(typeT); dlg.open = false; dlg.typing = false; hud.dlg.hidden = true; showPrompt(); stage.focus({ preventScroll: true }); }

  /* ---------------- the stage (full screen) ---------------- */
  function buildStage() {
    stage = document.createElement('div'); stage.className = 'o3'; stage.tabIndex = -1;
    stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-label', 'Joe’s AI office, first person');
    stage.innerHTML =
      '<canvas class="o3-c" aria-hidden="true"></canvas>' +
      '<div class="o3-cross" aria-hidden="true"></div>' +
      '<button class="o3-x mono" type="button" aria-label="Leave the office">✕ Leave</button>' +
      '<button class="o3-snd mono" type="button" aria-pressed="true">♪ Sound on</button>' +
      '<p class="o3-prompt mono" aria-live="polite" hidden></p>' +
      '<p class="o3-toast mono" role="status" hidden></p>' +
      '<div class="o3-dlg" hidden><img class="o3-face" alt=""><div class="o3-dbody"><p class="o3-dname mono"></p><p class="o3-dtext" aria-live="polite"></p><div class="o3-choices"></div><span class="o3-more mono" aria-hidden="true" hidden>▼</span></div></div>' +
      '<div class="o3-joy" aria-hidden="true" hidden><i></i></div>' +
      '<button class="o3-act mono" type="button" hidden>Talk</button>' +
      '<div class="o3-help"><div class="o3-card"><p class="o3-kicker mono">My AI team · first person</p><h2>You’re Joe today.</h2>' +
        '<p>Walk the hallway, open any door, talk to the team or just watch them work. Everyone has their own room, and they wander to the kitchen and the gym.</p>' +
        '<ul class="o3-keys mono"></ul><button class="o3-go mono" type="button">Start walking</button></div></div>';
    document.body.appendChild(stage);
    canvas = stage.querySelector('.o3-c');
    hud = { prompt: stage.querySelector('.o3-prompt'), toast: stage.querySelector('.o3-toast'), dlg: stage.querySelector('.o3-dlg'), dName: stage.querySelector('.o3-dname'), dText: stage.querySelector('.o3-dtext'), dChoices: stage.querySelector('.o3-choices'), dFace: stage.querySelector('.o3-face'), more: stage.querySelector('.o3-more'), joy: stage.querySelector('.o3-joy'), act: stage.querySelector('.o3-act'), help: stage.querySelector('.o3-help'), keys: stage.querySelector('.o3-keys'), snd: stage.querySelector('.o3-snd') };
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: wantReal, powerPreference: wantReal ? 'default' : 'low-power' });
    renderer.setPixelRatio(1);
    camera = new THREE.PerspectiveCamera(72, 1, .05, 60);
    stage.querySelector('.o3-x').addEventListener('click', close);
    stage.querySelector('.o3-go').addEventListener('click', start);
    hud.snd.addEventListener('click', toggleSound);
    hud.act.addEventListener('click', function () { if (focus && !dlg.open) focus.act(); });
    hud.dChoices.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
    hud.dlg.addEventListener('click', function (e) { if (!e.target.closest('button')) advance(); });
    canvas.addEventListener('click', function () { if (!dlg.open && hud.help.hidden && !touch()) lockMouse(); });
    document.addEventListener('pointerlockchange', function () { stage.classList.toggle('locked', document.pointerLockElement === canvas); });
    document.addEventListener('mousemove', function (e) { if (isOpen && document.pointerLockElement === canvas) look(e.movementX, e.movementY, .0022); });
    document.addEventListener('visibilitychange', function () { if (!isOpen) return; if (document.hidden) Snd.suspend(); else Snd.resume(); });
    stage.addEventListener('pointerdown', onPDown); stage.addEventListener('pointermove', onPMove);
    stage.addEventListener('pointerup', onPUp); stage.addEventListener('pointercancel', onPUp);
    window.addEventListener('resize', resize);
  }
  function toggleSound() { Snd.setOn(!Snd.isOn()); syncSound(); }
  function syncSound() { if (!hud.snd) return; var on = Snd.isOn(); hud.snd.textContent = on ? '♪ Sound on' : '♪ Sound off'; hud.snd.setAttribute('aria-pressed', String(on)); hud.snd.classList.toggle('off', !on); }
  function lockMouse() { if (!canvas.requestPointerLock) return; try { var pr = canvas.requestPointerLock(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
  function look(dx, dy, k) { me.yaw -= dx * k; me.pitch = Math.max(-1.2, Math.min(1.2, me.pitch - dy * k)); me.turnTo = null; }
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
    if (k === 'escape') { e.preventDefault(); if (dlg.open) leaveTalk(); else close(); return; }
    if (!hud.help.hidden) { if (k === 'enter' || k === ' ') { e.preventDefault(); start(); } return; }
    if (k === 'm') { e.preventDefault(); toggleSound(); return; }
    if (dlg.open) {
      if (/^[1-9]$/.test(k)) { e.preventDefault(); pick(+k - 1); }
      else if (k === 'e' || k === ' ' || (k === 'enter' && !dlg.choices)) { e.preventDefault(); advance(); }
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
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    if (REAL) { REAL.resize(innerWidth, innerHeight); return; }
    var w = innerWidth, h = innerHeight, s = Math.max(2, Math.round(h / 270));   /* about 270 rendered rows, scaled up: chunky pixels */
    renderer.setSize(Math.ceil(w / s), Math.ceil(h / s), false);
  }
  function draw(now) { if (REAL) REAL.render(now); else renderer.render(scene, camera); }
  function frame(now) {
    raf = 0; if (!isOpen) return;
    if (!document.hidden) { var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; step(dt); draw(now); }
    else last = 0;
    raf = requestAnimationFrame(frame);
  }
  function start() {
    hud.help.hidden = true; stage.focus({ preventScroll: true });
    if (Snd.init()) { Snd.startMusic(); Snd.open(); }
    if (!touch()) lockMouse();
  }
  function open(from) {
    if (isOpen) return;
    if (!built) { buildStage(); buildWorld(); buildNav(); }
    opener = from || document.activeElement; isOpen = true; keys = {}; joy = null; lookT = null;
    me.x = 10.5; me.z = 55.2; me.yaw = REAL ? REAL.spawn.yaw : 0; me.pitch = 0; me.turnTo = null; focus = null;
    hud.keys.innerHTML = touch()
      ? '<li>Left thumb: walk</li><li>Right thumb: look around</li><li>Tap the button that appears to talk or open a door</li><li>Music and sound: on (button, top right)</li>'
      : '<li><kbd>W A S D</kbd> walk · <kbd>Shift</kbd> run</li><li>Mouse: look around (click the view first)</li><li><kbd>E</kbd> talk, open doors · <kbd>Esc</kbd> leave</li><li><kbd>M</kbd> music and sound on/off</li>';
    hud.help.hidden = false; hud.dlg.hidden = true; dlg.open = false; dlg.npc = null; hud.prompt.hidden = true; hud.toast.hidden = true; hud.act.hidden = true;
    syncSound();
    stage.hidden = false; root.classList.add('o3-on');
    if (team().pause) team().pause();
    resize(); camera.position.set(me.x, 1.6, me.z); camera.rotation.set(0, me.yaw, 0, 'YXZ'); draw(0);
    last = 0; raf = requestAnimationFrame(frame);
    var go = stage.querySelector('.o3-go'); if (go) go.focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false; if (raf) cancelAnimationFrame(raf); raf = 0; exitLock(); clearInterval(typeT);
    Snd.stopMusic(); Snd.suspend();
    npcs.forEach(function (n) { if (n.st === 'talk' || n.st === 'bye') { n.st = 'idle'; n.wait = 1; } });
    stage.hidden = true; root.classList.remove('o3-on'); keys = {};
    if (team().resume) team().resume();
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  window.Office3D = { open: open, close: close, _me: me, _npcs: npcs, _snd: Snd, _doors: doors };   /* _me / _npcs: let a test script stand Joe somewhere and watch the team */
})();
