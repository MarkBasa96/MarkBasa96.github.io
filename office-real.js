/* Realistic look for the first-person office, the default (app.js loads this file unless the address has ?office=pixel).
   office3d.js calls the hooks returned here: build the lobby, light it, render. The team stay pixel sprites.
   Everything is drawn in code (textures on canvases, no model or image files). Three.js r128.
   With ?office=pixel this file is never downloaded and the office is the retro pixel one. */
(function () {
  'use strict';
  window.OfficeReal = function (ctx) {
    var THREE = window.THREE, scene = ctx.scene, renderer = ctx.renderer, camera = ctx.camera;
    var phone = ctx.touch(), H = 3;
    var X0 = 4, X1 = 17, Z0 = 51, Z1 = 57;   /* the lobby, in metres */

    /* ---------------- textures, drawn in code ---------------- */
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function tex(c, tile) {   /* tile = metres covered by one copy */
      var t = new THREE.CanvasTexture(c); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile[0], 1 / tile[1]); }
      return t;
    }
    function draw(w, h, fn) { var c = canvas(w, h); fn(c.getContext('2d'), w, h); return c; }
    function grain(g, w, h, n, size, alpha) {   /* light and dark specks */
      for (var i = 0; i < n; i++) { g.fillStyle = rnd() < .5 ? 'rgba(0,0,0,' + alpha + ')' : 'rgba(255,255,255,' + alpha + ')'; g.fillRect(rnd() * w, rnd() * h, size, size); }
    }
    function blot(g, x, y, r, color) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    function normalFrom(c, strength, tile) {   /* bumps: treat brightness as height */
      var w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, out = canvas(w, h), g = out.getContext('2d'), d = g.createImageData(w, h);
      function lum(x, y) { var i = (((y + h) % h) * w + ((x + w) % w)) * 4; return (s[i] + s[i + 1] + s[i + 2]) / 765; }
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var nx = (lum(x - 1, y) - lum(x + 1, y)) * strength, ny = (lum(x, y + 1) - lum(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
        d.data[i] = (nx / l * .5 + .5) * 255; d.data[i + 1] = (ny / l * .5 + .5) * 255; d.data[i + 2] = (1 / l * .5 + .5) * 255; d.data[i + 3] = 255;
      }
      g.putImageData(d, 0, 0); return tex(out, tile);
    }
    function woodCanvas(base, planks) {
      return draw(512, 512, function (g, w, h) {
        var ph = h / planks;
        for (var r = 0; r < planks; r++) {
          var k = .86 + rnd() * .28;
          g.fillStyle = 'rgb(' + Math.round(base[0] * k) + ',' + Math.round(base[1] * k) + ',' + Math.round(base[2] * k) + ')'; g.fillRect(0, r * ph, w, ph);
          for (var i = 0; i < 46; i++) {   /* grain lines */
            var y = r * ph + rnd() * ph, amp = 1 + rnd() * 3, f = .008 + rnd() * .02, p = rnd() * 6;
            g.strokeStyle = 'rgba(40,20,8,' + (.05 + rnd() * .16) + ')'; g.lineWidth = .6 + rnd() * 1.4; g.beginPath();
            for (var x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * f + p) * amp); g.stroke();
          }
          g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(0, r * ph, w, 2); g.fillRect((r * 197) % w, r * ph, 2, ph);
        }
      });
    }
    function upright(c) { return draw(c.height, c.width, function (g, w) { g.translate(w, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0); }); }   /* grain running up and down */
    function std(o) { o.envMap = envMap; return new THREE.MeshStandardMaterial(o); }
    function surface(c, tile, rough, bump, o) {
      o = o || {}; o.map = tex(c, tile); o.roughness = rough; if (bump) o.normalMap = normalFrom(c, bump, tile); return std(o);
    }
    function flat(color, rough, metal) { return std({ color: color, roughness: rough, metalness: metal || 0, envMapIntensity: metal ? 1 : .35 }); }

    /* reflections: a tiny warm room with one bright window, so metal and glass have something to show */
    var envMap = (function () {
      var s = new THREE.Scene();
      s.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x6d6259, side: THREE.BackSide })));
      var win = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ color: 0xffe2b8 })); win.position.set(-1.5, .4, 4.9); win.rotation.y = Math.PI; s.add(win);
      var top = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0xf2eee6 })); top.position.y = 2.9; top.rotation.x = Math.PI / 2; s.add(top);
      var pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .04).texture; pm.dispose(); return t;
    })();

    var MAT = {};
    function materials() {
      var plaster = draw(256, 256, function (g, w, h) { g.fillStyle = '#e4d9c8'; g.fillRect(0, 0, w, h); grain(g, w, h, 5000, 2, .035); });
      var carpetWeave = function (color) { return draw(256, 256, function (g, w, h) { g.fillStyle = color; g.fillRect(0, 0, w, h); grain(g, w, h, 14000, 2, .09); }); };
      var oak = woodCanvas([168, 122, 82], 6);
      MAT.floor = surface(oak, [2.4, 1.2], .5, 1.6, { envMapIntensity: .35 });
      MAT.wall = surface(plaster, [1.6, 1.6], .93, 1.2, { envMapIntensity: .2 });
      MAT.accent = surface(plaster, [1.6, 1.6], .9, 1.2, { color: 0x8fa79b, envMapIntensity: .2 });
      MAT.ceil = surface(plaster, [1.6, 1.6], .95, 0, { emissive: 0x2a2723, envMapIntensity: .1 });
      MAT.walnut = surface(woodCanvas([104, 68, 46], 4), [1.4, 1], .42, 1.4, { envMapIntensity: .6 });
      MAT.walnutUp = surface(upright(woodCanvas([112, 74, 50], 4)), [1, 1.4], .42, 1.2, { envMapIntensity: .6 });
      MAT.stone = surface(draw(256, 256, function (g, w, h) { g.fillStyle = '#aaa398'; g.fillRect(0, 0, w, h); grain(g, w, h, 2600, 2, .12); }), [1, 1], .28, 0, { envMapIntensity: .7 });
      MAT.fabric = surface(carpetWeave('#3f5a78'), [.6, .6], 1, 2.2, { envMapIntensity: .1 });
      MAT.cushion = surface(carpetWeave('#c98e4f'), [.5, .5], 1, 2.2, { envMapIntensity: .1 });
      MAT.metal = surface(draw(256, 256, function (g, w, h) { g.fillStyle = '#b9bcc0'; g.fillRect(0, 0, w, h); for (var i = 0; i < 900; i++) { g.fillStyle = 'rgba(' + (rnd() < .5 ? '0,0,0,' : '255,255,255,') + .12 + ')'; g.fillRect(0, rnd() * h, w, 1); } }), [.5, .5], .34, .5, { metalness: .9 });
      MAT.black = flat(0x17181b, .45);
      MAT.paint = flat(0xf0ebe1, .6);
      MAT.pot = flat(0xb0643f, .8);
      MAT.leaf = std({ color: 0x3f7a45, roughness: .65, side: THREE.DoubleSide, envMapIntensity: .3 });
    }

    /* ---------------- shapes ---------------- */
    function rbox(w, h, d, r) {   /* a box with rounded edges; texture coordinates in metres */
      r = Math.max(.001, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
      var geo = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, half = [w / 2, h / 2, d / 2];
      for (var i = 0; i < p.count; i++) {
        var v = [p.getX(i), p.getY(i), p.getZ(i)], inner = [0, 0, 0], face = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
        for (var a = 0; a < 3; a++) {
          var q = v[a], s = q < 0 ? -1 : 1;
          v[a] = Math.abs(q) > .3 ? s * half[a] : s * (half[a] - r);
          inner[a] = Math.max(r - half[a], Math.min(half[a] - r, v[a]));
        }
        var ox = v[0] - inner[0], oy = v[1] - inner[1], oz = v[2] - inner[2], l = Math.hypot(ox, oy, oz) || 1;
        var x = inner[0] + ox / l * r, y = inner[1] + oy / l * r, z = inner[2] + oz / l * r;
        p.setXYZ(i, x, y, z); n.setXYZ(i, ox / l, oy / l, oz / l);
        if (face[0] > .5) uv.setXY(i, z, y); else if (face[1] > .5) uv.setXY(i, x, z); else uv.setXY(i, x, y);
      }
      return geo;
    }
    function add(geo, mat, x, y, z, cast) {
      var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = cast !== false; scene.add(m); return m;
    }
    function box(x, y, z, w, h, d, mat, r, cast) { return add(rbox(w, h, d, r == null ? .012 : r), mat, x, y + h / 2, z, cast); }
    function solid(x, z, w, d) { ctx.solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }); }
    function quad(w, h, mat, x, y, z, rx, ry) {   /* a flat piece with texture coordinates in metres */
      var geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
      for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
      var m = add(geo, mat, x, y, z, false); m.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); return m;
    }
    function decal(c, w, h, x, y, z, rx, ry, o) {   /* a painted picture laid on a surface */
      o = o || {}; var mat = new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false, opacity: o.opacity == null ? 1 : o.opacity, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false });
      mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); m.renderOrder = 1; scene.add(m); return m;
    }
    var shadeC, blobC;
    function shade(w, x, y, z, rx, ry, size, o) { var m = decal(shadeC, w, size, x, y, z, rx, ry, { opacity: o }); return m; }
    function blob(x, z, w, d, o) { return decal(blobC, w, d, x, .006, z, -Math.PI / 2, 0, { opacity: o == null ? .5 : o }); }

    /* ---------------- the room ---------------- */
    var WIN = { x0: 5.2, x1: 7.8, y0: .9, y1: 2.5 };   /* south wall, left of the desk as a visitor faces it */
    function shell() {
      var P = Math.PI, w = X1 - X0, d = Z1 - Z0, cx = X0 + w / 2, cz = Z0 + d / 2;
      var floor = quad(w, d, MAT.floor, cx, 0, cz, -P / 2); floor.receiveShadow = true;
      quad(w, d, MAT.ceil, cx, H, cz, P / 2).receiveShadow = false;
      quad(d, H, MAT.accent, X0, H / 2, cz, 0, P / 2);   /* west, behind the desk */
      quad(d, H, MAT.wall, X1, H / 2, cz, 0, -P / 2);
      /* south wall, cut around the window */
      function south(a, b, y0, y1) { quad(b - a, y1 - y0, MAT.wall, (a + b) / 2, (y0 + y1) / 2, Z1, 0, P); }
      south(X0, WIN.x0, 0, H); south(WIN.x1, X1, 0, H); south(WIN.x0, WIN.x1, 0, WIN.y0); south(WIN.x0, WIN.x1, WIN.y1, H);
      /* north wall either side of the hallway, and the header over the door */
      quad(9 - X0, H, MAT.wall, (X0 + 9) / 2, H / 2, Z0, 0, 0); quad(X1 - 12, H, MAT.wall, (12 + X1) / 2, H / 2, Z0, 0, 0);
      box(10.5, 2.5, Z0, 3, .5, .12, MAT.wall, 0, false);
      /* skirting boards */
      function skirt(x, z, len, along) { box(x, 0, z, along ? .02 : len, .09, along ? len : .02, MAT.paint, .006, false); }
      skirt(X0 + .011, cz, d, true); skirt(X1 - .011, cz, d, true);
      skirt((X0 + 9) / 2, Z0 + .011, 9 - X0); skirt((12 + X1) / 2, Z0 + .011, X1 - 12);
      skirt((X0 + 9.85) / 2, Z1 - .011, 9.85 - X0); skirt((11.15 + X1) / 2, Z1 - .011, X1 - 11.15);
      /* darker corners */
      var F = -P / 2;
      shade(w, cx, .004, Z0 + .22, F, 0, .44, .4); shade(w, cx, .004, Z1 - .22, F, P, .44, .4);
      shade(d, X0 + .22, .004, cz, F, P / 2, .44, .4); shade(d, X1 - .22, .004, cz, F, -P / 2, .44, .4);
      [[X0 + .002, cz, P / 2, d], [X1 - .002, cz, -P / 2, d]].forEach(function (s) { shade(s[3], s[0], H - .18, s[1], 0, s[2], .36, .16); shade(s[3], s[0], .18, s[1], 0, s[2], .36, .2).rotation.z = P; });
      /* ceiling lights */
      [[7.5, 54], [13.5, 54]].forEach(function (q) { var m = new THREE.Mesh(new THREE.BoxGeometry(1.4, .02, .34), new THREE.MeshBasicMaterial({ color: 0xfff3dc })); m.position.set(q[0], H - .04, q[1]); scene.add(m); box(q[0], H - .03, q[1], 1.5, .03, .44, MAT.metal, .006, false); });
    }
    function windowSet() {
      var cx = (WIN.x0 + WIN.x1) / 2, w = WIN.x1 - WIN.x0, h = WIN.y1 - WIN.y0, cy = (WIN.y0 + WIN.y1) / 2;
      var view = draw(512, 320, function (g, W, Hh) {
        var sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, '#8fb4d8'); sky.addColorStop(.6, '#f3cf9a'); sky.addColorStop(1, '#f7b778'); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
        blot(g, W * .25, Hh * .55, 130, 'rgba(255,246,214,.95)');
        for (var x = 0; x < W;) { var bw = 30 + rnd() * 60, bh = 50 + rnd() * 120; g.fillStyle = 'rgba(92,74,84,' + (.55 + rnd() * .3) + ')'; g.fillRect(x, Hh - bh, bw, bh); for (var i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,214,140,.45)'; g.fillRect(x + 4 + rnd() * (bw - 8), Hh - bh + 6 + rnd() * (bh - 12), 4, 5); } x += bw + rnd() * 8; }
      });
      var glassView = new THREE.Mesh(new THREE.PlaneGeometry(w + .1, h + .1), new THREE.MeshBasicMaterial({ map: tex(view), fog: false }));
      glassView.position.set(cx, cy, Z1 + .2); glassView.rotation.y = Math.PI; scene.add(glassView);
      /* reveal: the wall has thickness */
      box(cx, WIN.y0 - .04, Z1 + .09, w + .08, .04, .22, MAT.stone, .008, false); box(cx, WIN.y1, Z1 + .09, w + .08, .03, .2, MAT.paint, .006, false);
      box(WIN.x0 - .015, WIN.y0, Z1 + .1, .03, h, .2, MAT.paint, .006, false); box(WIN.x1 + .015, WIN.y0, Z1 + .1, .03, h, .2, MAT.paint, .006, false);
      /* frame and glazing bars */
      [WIN.x0 + .02, cx, WIN.x1 - .02].forEach(function (x) { box(x, WIN.y0, Z1 + .02, .045, h, .05, MAT.paint, .008, false); });
      [WIN.y0, cy + .25, WIN.y1 - .045].forEach(function (y) { box(cx, y, Z1 + .02, w, .045, .05, MAT.paint, .008, false); });
      box(cx, WIN.y0 - .03, Z1 - .06, w + .14, .03, .14, MAT.walnut, .008, false);
      /* the patch of sun on the floor, shaped by the window */
      var patch = draw(256, 256, function (g) {
        g.filter = 'blur(5px)'; g.fillStyle = '#ffc27a';
        [[20, 18], [136, 18]].forEach(function (c) { g.fillRect(c[0], c[1], 100, 66); g.fillRect(c[0], c[1] + 74, 100, 148); });
      });
      var geo = new THREE.BufferGeometry(), y = .008;
      geo.setAttribute('position', new THREE.Float32BufferAttribute([4.95, y, 55.4, 7.55, y, 55.4, 6.75, y, 52.5, 4.95, y, 55.4, 6.75, y, 52.5, 4.15, y, 52.5], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
      var sun = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(patch), transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      sun.renderOrder = 2; scene.add(sun);
    }

    var glassDoors = [];
    function hallDoor() {   /* frosted sliding glass at the hallway mouth; it opens as you come near */
      var glass = std({ color: 0x9fbab5, roughness: .55, metalness: 0, transparent: true, opacity: .8, envMapIntensity: .5 });
      [-1, 1].forEach(function (s) {
        var g = new THREE.Group(); g.position.set(10.5 + s * .75, 0, Z0 + .09);
        var pane = new THREE.Mesh(new THREE.BoxGeometry(1.46, 2.44, .02), glass); pane.position.y = 1.23; pane.renderOrder = 3; g.add(pane);
        [[0, 2.47, 1.5, .06], [0, .03, 1.5, .06], [-.72, 1.25, .05, 2.5], [.72, 1.25, .05, 2.5], [-s * .58, 1.1, .025, .5]].forEach(function (b) {
          var m = new THREE.Mesh(rbox(b[2], b[3], .045, .008), MAT.metal); m.position.set(b[0], b[1], 0); g.add(m);
        });
        scene.add(g); glassDoors.push({ g: g, home: g.position.x, s: s, k: 0 });
      });
    }

    function desk() {
      var x = 6.4, z = 53.6;
      box(x, 0, z, .66, .07, 2.36, MAT.black, .008);   /* recessed foot */
      box(x, .07, z, .7, .98, 2.4, MAT.walnut, .025);
      for (var i = 0; i < 23; i++) box(x + .362, .12, z - 1.1 + i * .1, .024, .88, .06, MAT.walnutUp, .01);   /* slats on the visitor side */
      box(x + .02, 1.05, z, .9, .055, 2.6, MAT.stone, .018);
      solid(x, z, .86, 2.5);
      blob(x, z, 1.7, 3.2, .7);
      /* lamp */
      add(new THREE.CylinderGeometry(.09, .11, .025, 20), MAT.metal, 6.3, 1.118, 52.65);
      add(new THREE.CylinderGeometry(.012, .012, .34, 8), MAT.metal, 6.3, 1.29, 52.65);
      add(new THREE.CylinderGeometry(.08, .13, .14, 20, 1, true), std({ color: 0xf3e3c2, emissive: 0x8a6a35, roughness: .9, side: THREE.DoubleSide }), 6.3, 1.5, 52.65, false);
      /* screen and keyboard on her side */
      box(6.22, 1.105, 54.45, .14, .012, .2, MAT.metal, .004); box(6.22, 1.11, 54.45, .025, .12, .05, MAT.metal, .004);
      box(6.22, 1.21, 54.45, .03, .3, .5, MAT.black, .008);
      box(6.11, 1.108, 54.05, .15, .018, .42, MAT.black, .006);
      /* mug, and the ring it left */
      add(new THREE.CylinderGeometry(.042, .038, .095, 20), MAT.paint, 6.62, 1.152, 54.15);
      var handle = add(new THREE.TorusGeometry(.028, .008, 8, 16), MAT.paint, 6.62, 1.152, 54.2); handle.rotation.y = Math.PI / 2;
      decal(draw(128, 128, function (g) {
        g.strokeStyle = 'rgba(96,48,12,.9)'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 44, .2, 5.6); g.stroke();
        g.strokeStyle = 'rgba(96,48,12,.55)'; g.lineWidth = 4; g.beginPath(); g.arc(66, 62, 48, 2, 4.4); g.stroke(); blot(g, 98, 90, 9, 'rgba(112,70,34,.5)');
      }), .12, .12, 6.66, 1.1062, 53.94, -Math.PI / 2, 0);
      /* guest book and a bell */
      var book = box(6.6, 1.105, 53.25, .24, .022, .32, MAT.cushion, .006); book.rotation.y = .12;
      add(new THREE.SphereGeometry(.05, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.metal, 6.65, 1.105, 52.98);
    }

    function sofa() {
      var x = 13.8, z = 55.9;
      box(x, .1, z, 2.2, .24, .74, MAT.fabric, .05);
      [-.52, .52].forEach(function (dx) { box(x + dx, .34, z - .03, 1.02, .15, .66, MAT.fabric, .065); var b = box(x + dx, .46, z + .27, 1.02, .46, .18, MAT.fabric, .08); b.rotation.x = .12; });
      box(x - 1.17, .1, z, .16, .52, .78, MAT.fabric, .07); box(x + 1.17, .1, z, .16, .52, .78, MAT.fabric, .07);
      var c = box(x - .8, .5, z + .1, .38, .36, .12, MAT.cushion, .055); c.rotation.set(.2, .25, .08);
      [[-1.1, -.3], [1.1, -.3], [-1.1, .3], [1.1, .3]].forEach(function (q) { add(new THREE.CylinderGeometry(.022, .016, .1, 8), MAT.walnut, x + q[0], .05, z + q[1]); });
      solid(x, z, 2.5, .8); blob(x, z, 3, 1.3, .75);
      /* side table with magazines */
      add(new THREE.CylinderGeometry(.3, .3, .03, 32), MAT.walnut, 11.95, .5, 56.45); add(new THREE.CylinderGeometry(.02, .02, .5, 8), MAT.metal, 11.95, .25, 56.45); add(new THREE.CylinderGeometry(.16, .18, .02, 24), MAT.metal, 11.95, .01, 56.45);
      box(11.93, .515, 56.45, .22, .012, .3, MAT.paint, .003).rotation.y = .3; box(11.97, .527, 56.43, .21, .01, .29, MAT.accent, .003).rotation.y = -.12;
      solid(11.95, 56.45, .5, .5); blob(11.95, 56.45, .8, .8);
    }

    function plant(x, z, s) {
      add(new THREE.CylinderGeometry(.21 * s, .16 * s, .4 * s, 24), MAT.pot, x, .2 * s, z);
      add(new THREE.CylinderGeometry(.195 * s, .195 * s, .02, 24), MAT.black, x, .4 * s - .012, z, false);
      var leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(.09, .08, .02, .26); leaf.quadraticCurveTo(-.09, .1, 0, 0);
      var geo = new THREE.ShapeGeometry(leaf, 6), stem = new THREE.CylinderGeometry(.006, .01, 1, 5);
      for (var i = 0; i < 46; i++) {
        var a = i * 2.4, up = .12 + rnd() * .75, out = .04 + rnd() * .22 * (1 - up * .5);
        var m = add(geo, MAT.leaf, x + Math.cos(a) * out * s, (.38 + up) * s, z + Math.sin(a) * out * s);
        m.rotation.set(.5 + rnd() * .7, -a + Math.PI / 2, (rnd() - .5) * .8, 'YXZ'); m.scale.setScalar(s * (.8 + rnd() * .6));
        if (i % 7 === 0) { var st = add(stem, MAT.leaf, x + Math.cos(a) * out * s * .4, (.38 + up / 2) * s, z + Math.sin(a) * out * s * .4); st.scale.y = up * s; }
      }
      solid(x, z, .44 * s, .44 * s); blob(x, z, .8 * s, .8 * s, .65);
    }

    function exitDoor() {
      var x = 10.5, z = Z1 - .03;
      var door = draw(256, 512, function (g, w, h) {
        g.drawImage(upright(woodCanvas([122, 80, 52], 5)), 0, 0, w, h);
        /* scuffed edge and a kicked bottom */
        for (var i = 0; i < 70; i++) { g.strokeStyle = 'rgba(235,218,190,' + (.12 + rnd() * .35) + ')'; g.lineWidth = .5 + rnd() * 1.6; var yy = h * .45 + rnd() * h * .5, xx = w - 4 - rnd() * 22; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + rnd() * 10 - 4, yy + 3 + rnd() * 16); g.stroke(); }
        for (var j = 0; j < 40; j++) { g.fillStyle = 'rgba(30,20,14,.28)'; g.fillRect(rnd() * w, h - 8 - rnd() * 34, 3 + rnd() * 16, 1.5); }
      });
      var mat = std({ map: tex(door), roughness: .5 });
      add(new THREE.BoxGeometry(1.08, 2.2, .04), mat, x, 1.1, z);
      box(x - .6, 0, z - .01, .08, 2.3, .08, MAT.walnut, .012); box(x + .6, 0, z - .01, .08, 2.3, .08, MAT.walnut, .012); box(x, 2.22, z - .01, 1.28, .08, .08, MAT.walnut, .012);
      add(new THREE.SphereGeometry(.035, 16, 12), MAT.metal, x - .4, 1.05, z - .06); box(x - .4, 1, z - .03, .05, .12, .012, MAT.metal, .004);
      var sign = draw(256, 80, function (g) { g.fillStyle = '#14261c'; g.fillRect(0, 0, 256, 80); g.fillStyle = '#7dffb0'; g.font = 'bold 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', 128, 42); });
      decal(sign, .42, .13, x, 2.46, Z1 - .004, 0, Math.PI);
      ctx.item(x, Z1 - .6, function () { return 'Leave'; }, function () { return 'the office'; }, ctx.close, 1.8);
    }

    function wallThings() {
      var P = Math.PI;
      var sign = draw(1024, 256, function (g) {
        g.fillStyle = '#1b2033'; g.fillRect(0, 0, 1024, 256);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#f0cf82'; g.font = '600 86px system-ui, sans-serif'; g.fillText('JOE’S AI OFFICE', 512, 106);
        g.fillStyle = '#d7deee'; g.font = '40px system-ui, sans-serif'; g.fillText('nothing ships without his OK', 512, 196);
      });
      box(14.5, 1.82, Z0 + .03, 2.56, .68, .04, MAT.walnut, .012);
      decal(sign, 2.48, .62, 14.5, 2.16, Z0 + .056, 0, 0);
      function frame(z, y, tilt, hue) {
        var art = draw(256, 192, function (g) { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 256, 192); g.fillStyle = hue[0]; g.fillRect(30, 30, 196, 132); g.fillStyle = hue[1]; g.beginPath(); g.arc(94, 108, 40, 0, 7); g.fill(); g.fillStyle = hue[2]; g.fillRect(130, 54, 70, 86); });
        var grp = new THREE.Group(); grp.position.set(X0 + .03, y, z); grp.rotation.set(0, P / 2, 0);
        var f = new THREE.Mesh(rbox(.74, .58, .04, .012), MAT.black); f.castShadow = true;
        var a = new THREE.Mesh(new THREE.PlaneGeometry(.68, .52), std({ map: tex(art), roughness: .7, envMapIntensity: .2 })); a.position.z = .022;
        var tilted = new THREE.Group(); tilted.rotation.z = tilt; tilted.add(f); tilted.add(a); grp.add(tilted); scene.add(grp);
      }
      frame(52.55, 1.95, 0, ['#2f5d62', '#e8a24c', '#d8e0d2']); frame(54.65, 1.94, .055, ['#a9553c', '#f0d9a8', '#33415c']);   /* one hangs a little crooked */
    }

    function rug() {
      var c = draw(512, 1024, function (g, w, h) {
        g.fillStyle = '#35585c'; g.fillRect(0, 0, w, h); grain(g, w, h, 60000, 2, .1);
        g.strokeStyle = '#c9a667'; g.lineWidth = 10; g.strokeRect(34, 34, w - 68, h - 68); g.lineWidth = 3; g.strokeRect(52, 52, w - 104, h - 104);
        for (var y = 60; y < h - 40; y += 36) blot(g, w * .5 + Math.sin(y * .012) * 26, y, 90, 'rgba(196,184,160,.075)');   /* the worn path from the door */
      });
      var mat = std({ map: tex(c), roughness: 1, normalMap: normalFrom(c, 1.4), envMapIntensity: .1 });
      var m = add(new THREE.PlaneGeometry(2.6, 4.6), mat, 10.5, .007, 53.9, false); m.rotation.x = -Math.PI / 2;
    }

    /* ---------------- light and air ---------------- */
    var spot, fill, dust, dustN = 260, seeds = [];
    function lights() {
      spot = new THREE.SpotLight(0xffbd73, 1.25, 10, .72, .7, 1.2);
      spot.position.set(7.1, 2.85, 56.8); spot.target.position.set(5.7, .7, 53.4); scene.add(spot); scene.add(spot.target);
      if (!phone) { spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0006; spot.shadow.radius = 4; spot.shadow.camera.near = .3; spot.shadow.camera.far = 10; }
      fill = new THREE.PointLight(0xffe4c4, .34, 11, 1.4); fill.position.set(11.5, 2.5, 53.4); scene.add(fill);
    }
    function dustMotes() {
      if (phone) return;
      var pos = new Float32Array(dustN * 3);
      for (var i = 0; i < dustN; i++) seeds.push([WIN.x0 + rnd() * (WIN.x1 - WIN.x0), WIN.y0 + rnd() * (WIN.y1 - WIN.y0), rnd(), rnd() * 6.3, .4 + rnd()]);
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var dot = draw(32, 32, function (g) { blot(g, 16, 16, 16, 'rgba(255,232,190,1)'); });
      dust = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex(dot), size: .016, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      dust.frustumCulled = false; scene.add(dust); moveDust(0);
    }
    function moveDust(t) {   /* each mote sits inside the beam: from a point in the window down to where its ray meets the floor */
      var p = dust.geometry.attributes.position;
      for (var i = 0; i < dustN; i++) {
        var s = seeds[i], len = s[1] / .55, k = (s[2] + t * .006 * s[4]) % 1;
        p.setXYZ(i, s[0] - .27 * len * k + Math.sin(t * .35 * s[4] + s[3]) * .05, s[1] * (1 - k) + Math.sin(t * .5 + s[3]) * .03, Z1 - len * k);
      }
      p.needsUpdate = true;
    }

    /* ---------------- the rest of the office: same layout, better surfaces ---------------- */
    function hex(c) { return '#' + ('00000' + c.toString(16)).slice(-6); }
    function tiled(c) { var t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
    function floorTex(kind, base) {   /* one copy covers 2 x 2 m */
      return tiled(draw(512, 512, function (g, w, h) {
        g.fillStyle = base; g.fillRect(0, 0, w, h);
        if (kind === 'wood') { for (var r = 0; r < 10; r++) { var y = r * h / 10; g.fillStyle = 'rgba(' + (rnd() < .5 ? '0,0,0,' : '255,255,255,') + rnd() * .1 + ')'; g.fillRect(0, y, w, h / 10); for (var i = 0; i < 14; i++) { g.fillStyle = 'rgba(30,14,4,' + rnd() * .18 + ')'; g.fillRect(0, y + rnd() * h / 10, w, 1); } g.fillStyle = 'rgba(15,8,2,.45)'; g.fillRect(0, y, w, 2); g.fillRect((r * 197) % w, y, 2, h / 10); } }
        else if (kind === 'tile') { grain(g, w, h, 2500, 3, .05); g.fillStyle = 'rgba(0,0,0,.2)'; for (var q = 0; q < w; q += 128) { g.fillRect(q, 0, 2, h); g.fillRect(0, q, w, 2); } }
        else if (kind === 'checker') { for (var a = 0; a < 4; a++) for (var b = 0; b < 4; b++) if ((a + b) % 2) { g.fillStyle = '#b4614c'; g.fillRect(a * 128, b * 128, 128, 128); } grain(g, w, h, 2500, 3, .05); }
        else if (kind === 'plate') { grain(g, w, h, 1800, 2, .06); g.fillStyle = 'rgba(255,255,255,.09)'; for (var m = 0; m < w; m += 256) { g.fillRect(m, 0, 2, h); g.fillRect(0, m, w, 2); } }
        else { grain(g, w, h, 30000, 2, .09); if (kind === 'rubber') for (var d = 0; d < 260; d++) { g.fillStyle = ['#e0503c', '#5fb6ff', '#ffd36b'][d % 3]; g.fillRect(rnd() * w, rnd() * h, 3, 3); } }
      }));
    }
    function wallTex(base, style) {   /* one copy is 1 m wide and the full 3 m high (170 px per metre) */
      return tiled(draw(256, 512, function (g, w, h) {
        g.fillStyle = base; g.fillRect(0, 0, w, h); grain(g, w, h, 2600, 2, .035);
        var i;
        if (style === 'navy') { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, 0, 3, h); g.fillStyle = '#58b4ff'; g.fillRect(0, h - 290, w, 4); }
        if (style === 'concrete') { for (i = 0; i < 26; i++) blot(g, rnd() * w, rnd() * h, 14 + rnd() * 46, 'rgba(0,0,0,.14)'); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h / 2, w, 2); }
        if (style === 'wood') { g.fillStyle = '#6e4a30'; g.fillRect(0, h - 170, w, 170); for (i = 0; i < w; i += 64) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(i, h - 170, 3, 170); } g.fillStyle = '#8a603e'; g.fillRect(0, h - 176, w, 10); }
        if (style === 'tile') { g.fillStyle = '#e6ece8'; g.fillRect(0, h - 260, w, 260); g.fillStyle = 'rgba(0,0,0,.14)'; for (i = h - 260; i < h; i += 34) g.fillRect(0, i, w, 2); for (i = 0; i < w; i += 64) g.fillRect(i, h - 260, 2, 260); }
        if (style === 'dado') { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, h - 160, w, 160); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, h - 164, w, 6); }
        if (style === 'gym') { g.fillStyle = '#e8772e'; g.fillRect(0, h - 250, w, 24); g.fillStyle = '#2c2c30'; g.fillRect(0, h - 220, w, 7); }
        var top = g.createLinearGradient(0, 0, 0, 110); top.addColorStop(0, 'rgba(10,8,14,.34)'); top.addColorStop(1, 'rgba(10,8,14,0)'); g.fillStyle = top; g.fillRect(0, 0, w, 110);
        var low = g.createLinearGradient(0, h - 90, 0, h); low.addColorStop(0, 'rgba(10,8,14,0)'); low.addColorStop(1, 'rgba(10,8,14,.22)'); g.fillStyle = low; g.fillRect(0, h - 90, w, 90);
        g.fillStyle = 'rgba(245,242,236,.75)'; g.fillRect(0, h - 16, w, 16); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 18, w, 2);
      }));
    }
    function ceilTex(base) { return tiled(draw(256, 256, function (g, w, h) { g.fillStyle = base; g.fillRect(0, 0, w, h); grain(g, w, h, 2200, 2, .05); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); })); }
    function textures(TX) {
      [['carpet', 'carpet', '#2c525a'], ['wood', 'wood', '#9a6a44'], ['checker', 'checker', '#e4dac6'], ['tileW', 'tile', '#d9dde0'], ['metal', 'plate', '#353b46'], ['navyFloor', 'plate', '#232c48'],
        ['woodDark', 'wood', '#4e3a2e'], ['woodGold', 'wood', '#b98a52'], ['carpetDark', 'carpet', '#2a2832'], ['carpetBlue', 'carpet', '#5683b4'], ['rubber', 'rubber', '#2a2c31']].forEach(function (f) { TX[f[0]] = floorTex(f[1], f[2]); });
      [['wHall', '#cdc4b2', 'dado'], ['wKitchen', '#b4cfbd', 'tile'], ['wNavy', '#27355a', 'navy'], ['wConcrete', '#4a4f58', 'concrete'], ['wGrey', '#c3c7cb', 'dado'], ['wWarm', '#cdbd93', 'wood'],
        ['wDark', '#2d2b37', ''], ['wOrange', '#e0b47e', 'dado'], ['wPink', '#e8d0d0', 'dado'], ['wSky', '#b9d3ea', ''], ['wGym', '#dbdbd7', 'gym'], ['wLab', '#d8dddf', 'tile']].forEach(function (f) { TX[f[0]] = wallTex(f[1], f[2]); });
      TX.ceil = ceilTex('#c9c6be'); TX.ceilDark = ceilTex('#30343d');
      TX.light = tiled(draw(128, 128, function (g) { g.fillStyle = '#c9c6be'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#6f7278'; g.fillRect(14, 36, 100, 56); g.fillStyle = '#fff6e0'; g.fillRect(19, 41, 90, 46); }));
    }
    var grains = {}, col = new THREE.Color(), hsl = {};
    function grainFor(color) {   /* a faint surface for plain-coloured furniture: wood grain for browns, fine speckle for the rest */
      col.set(color); col.getHSL(hsl);
      var kind = hsl.h > .02 && hsl.h < .12 && hsl.s > .25 && hsl.l < .48 ? 'wood' : 'paint';
      if (!grains[kind]) grains[kind] = tiled(draw(256, 256, function (g, w, h) {
        g.fillStyle = kind === 'wood' ? '#e9e4de' : '#f4f4f4'; g.fillRect(0, 0, w, h);
        if (kind === 'wood') for (var i = 0; i < 90; i++) { g.fillStyle = 'rgba(' + (rnd() < .6 ? '60,30,10,' : '255,255,255,') + rnd() * .3 + ')'; g.fillRect(0, rnd() * h, w, .5 + rnd() * 2.5); }
        else grain(g, w, h, 3200, 2, .07);
      }));
      return grains[kind];
    }
    function doorTex(locked, label, sub) {
      return tex(draw(256, 512, function (g, w, h) {
        g.drawImage(upright(woodCanvas(locked ? [112, 78, 54] : [138, 96, 62], 5)), 0, 0, w, h);
        g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 4; g.strokeRect(28, 196, 200, 124); g.strokeRect(28, 340, 200, 144);
        g.fillStyle = '#1d1b24'; g.fillRect(28, 36, 200, 130); g.fillStyle = '#f2ecdc'; g.fillRect(36, 44, 184, 114);
        g.fillStyle = '#1d1b24'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 38px system-ui, sans-serif'; g.fillText(label.toUpperCase(), 128, 84, 172);
        g.font = '24px system-ui, sans-serif'; g.fillText(sub, 128, 128, 172);
        var m = g.createLinearGradient(0, 270, 0, 306); m.addColorStop(0, '#f1dfa0'); m.addColorStop(1, '#8c7328'); g.fillStyle = m; g.fillRect(196, 282, 34, 14); g.beginPath(); g.arc(200, 289, 15, 0, 7); g.fill();
        g.fillStyle = locked ? '#e0503c' : '#4fd08a'; g.beginPath(); g.arc(208, 184, 8, 0, 7); g.fill();
      }));
    }
    function flats(list, map, o, y) {   /* many floor decals in one mesh; each is 4 corners [x, z] */
      var p = [], u = [], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      list.forEach(function (q) { [0, 1, 2, 0, 2, 3].forEach(function (i) { p.push(q[i][0], y, q[i][1]); u.push(uv[i][0], uv[i][1]); }); });
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      o.map = map; o.transparent = true; o.depthWrite = false; o.side = THREE.DoubleSide; o.polygonOffset = true; o.polygonOffsetFactor = -1; o.polygonOffsetUnits = -1;
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial(o)); m.renderOrder = 1; scene.add(m);
    }
    function floorLight(shadows, pools) {   /* darker where floor meets wall, a soft pool under each ceiling lamp */
      flats(shadows, tex(shadeC), { opacity: .5 }, .003);
      flats(pools, tex(draw(128, 128, function (g) { blot(g, 64, 64, 64, 'rgba(255,238,208,1)'); })), { opacity: .13, blending: THREE.AdditiveBlending }, .004);
    }
    function finish(from) {   /* after every room is built: contact shadows under furniture, smoother balls */
      ctx.solids.slice(from).forEach(function (s) { var w = s.x1 - s.x0, d = s.z1 - s.z0; blob((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, w * 1.5 + .2, d * 1.5 + .2, .6); });
      scene.traverse(function (m) { var geo = m.geometry, q = geo && geo.parameters; if (q && geo.type === 'SphereGeometry' && q.widthSegments < 12) m.geometry = new THREE.SphereGeometry(q.radius, 24, 16); });
    }

    /* ---------------- picture quality, sway, blur, frame counter ---------------- */
    var lobbySolids = 0, rt, post, postScene, postCam, blurK = 0, shadowDone = false, last = 0, swayT = 0, px = null, pz = null, still = 0;
    var fpsEl = null, fpsN = 0, fpsT = 0;
    if (/[?&]fps=1(&|$)/.test(location.search)) {
      fpsEl = document.createElement('p'); fpsEl.className = 'mono';
      fpsEl.style.cssText = 'position:absolute;left:8px;top:64px;margin:0;padding:3px 7px;background:rgba(0,0,0,.6);color:#7dffb0;font-size:12px;border-radius:4px;z-index:3;pointer-events:none';
      fpsEl.textContent = '… fps'; ctx.stage.appendChild(fpsEl);
    }
    if (!phone) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; }
    ctx.canvas.style.imageRendering = 'auto';

    function resize(w, h) {
      var rows = Math.round(Math.min(phone ? 640 : 720, h * (window.devicePixelRatio || 1)));
      renderer.setSize(Math.round(w * rows / h), rows, false);
      if (rt) { rt.dispose(); rt.depthTexture.dispose(); rt = null; }
    }
    function makePost() {
      var s = renderer.getDrawingBufferSize(new THREE.Vector2());
      rt = new THREE.WebGLRenderTarget(s.x, s.y); rt.depthTexture = new THREE.DepthTexture(s.x, s.y);
      if (!post) {
        post = new THREE.ShaderMaterial({
          uniforms: { map: { value: null }, depth: { value: null }, px: { value: new THREE.Vector2() }, focus: { value: 2 }, amount: { value: 0 }, near: { value: camera.near }, far: { value: camera.far } },
          vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: [
            'uniform sampler2D map, depth; uniform vec2 px; uniform float focus, amount, near, far; varying vec2 v;',
            'float dist(vec2 p){ float d = texture2D(depth, p).x; return (near*far) / (far - d*(far-near)); }',
            'void main(){',
            '  float r = amount * smoothstep(focus + 0.7, focus + 2.6, dist(v)) * 7.0;',
            '  vec4 sum = texture2D(map, v); float n = 1.0;',
            '  for (int i = 1; i <= 16; i++) {',
            '    float a = float(i) * 2.39996, k = sqrt(float(i) / 16.0); vec2 p = v + vec2(cos(a), sin(a)) * k * r * px;',
            '    if (dist(p) > focus + 0.7) { sum += texture2D(map, p); n += 1.0; }',   /* never smear the person in front into the background */
            '  }',
            '  gl_FragColor = sum / n;',
            '}'].join('\n'),
          depthTest: false, depthWrite: false
        });
        postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post)); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      }
      post.uniforms.map.value = rt.texture; post.uniforms.depth.value = rt.depthTexture; post.uniforms.px.value.set(1 / s.x, 1 / s.y);
    }
    function render(now) {
      var dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now || last;
      var me = ctx.me;
      /* how much of the lobby light applies where you stand (the rest of the office keeps its own) */
      var k = Math.max(0, Math.min(1, (me.z - 49) / 3));
      ctx.hemi.intensity = .8 - .35 * k; ctx.amb.intensity = .24 - .12 * k; ctx.key.intensity = .42 - .35 * k;
      spot.intensity = 1.25 * k; fill.intensity = .34 * k;   /* lobby lamps must not shine through the walls */
      scene.fog.near = 9 + 16 * k; scene.fog.far = 34 + 30 * k;
      /* glass door */
      var near = Math.hypot(me.x - 10.5, me.z - Z0) < 2.3 || me.z < Z0;
      glassDoors.forEach(function (d) { d.k += ((near ? 1 : 0) - d.k) * (ctx.calm() ? 1 : Math.min(1, dt * 6)); d.g.position.x = d.home + d.s * 1.42 * d.k; });
      if (dust && !ctx.calm()) moveDust((now || 0) / 1000);
      if (!shadowDone && !phone) { renderer.shadowMap.needsUpdate = true; shadowDone = true; }
      /* a slight handheld sway while you stand still */
      still = (px === me.x && pz === me.z) ? still + dt : 0; px = me.x; pz = me.z;
      var keep = camera.position.clone(), kr = camera.rotation.clone();
      if (!ctx.calm() && still > .3) {
        swayT += dt; var s = Math.min(1, (still - .3) / 1.2);
        camera.position.y += Math.sin(swayT * 1.7) * .004 * s;
        camera.rotation.x += Math.sin(swayT * 1.1) * .0022 * s; camera.rotation.y += Math.sin(swayT * .73 + 1) * .0028 * s;
      }
      /* blur the background only while talking */
      var d = ctx.talkDistance(), can = !phone && renderer.capabilities.isWebGL2;
      blurK += (((can && d != null) ? 1 : 0) - blurK) * Math.min(1, dt * 5);
      if (can && d != null) post && (post.uniforms.focus.value = d);
      if (can && (blurK > .02 || d != null)) {
        if (!rt) makePost();
        post.uniforms.focus.value = d != null ? d : post.uniforms.focus.value; post.uniforms.amount.value = blurK;
        renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
      } else renderer.render(scene, camera);
      camera.position.copy(keep); camera.rotation.copy(kr);
      if (fpsEl && now) { fpsN++; if (!fpsT) fpsT = now; if (now - fpsT >= 1000) { fpsEl.textContent = Math.round(fpsN * 1000 / (now - fpsT)) + ' fps'; fpsN = 0; fpsT = now; } }
    }

    function build() {
      materials();
      shadeC = draw(8, 64, function (g) { var gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(20,12,8,.75)'); gr.addColorStop(1, 'rgba(20,12,8,0)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 64); });
      blobC = draw(128, 128, function (g) { blot(g, 64, 64, 64, 'rgba(15,8,4,.9)'); });
      shell(); windowSet(); hallDoor(); desk(); sofa(); plant(4.55, 51.55, 1.15); plant(15.9, 51.55, 1.15); plant(16.4, 56.4, .95); plant(4.5, 56.4, .9);
      exitDoor(); wallThings(); rug(); lights(); dustMotes();
      lobbySolids = ctx.solids.length;
    }

    return {
      build: build, render: render, resize: resize,
      textures: textures, grainFor: grainFor, doorTex: doorTex, rbox: rbox, plant: plant, floorLight: floorLight, finish: finish,
      lobbySolids: function () { return lobbySolids; },
      spawn: { x: 10.5, z: 55.2, yaw: phone ? 1.2 : 1.35 }
    };
  };
})();
