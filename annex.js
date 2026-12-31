// بخش غربی گلد سنتر: پارکینگ همکف (F1-1)، مغازه‌های ۷۱ تا ۱۱۴ در طبقهٔ دوم (F1-3/F1-5) و B-5 روی بام (F1-6)
// داده‌ها در annex.json به متر و در همان دستگاه مختصات plan.json (x شرق، y شمال) است.
(function () {
  const ok = () => window.T3 && window.APP && window.APP.PLAN && window.APP.scene;
  (function wait() { ok() ? init().catch(e => console.error('annex', e)) : setTimeout(wait, 250); })();

  async function init() {
    const T = window.T3, A = window.APP, P = A.PLAN;
    const D = await (await fetch('annex.json')).json();
    const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]).replace('.', '٫');

    // ---------- levels ----------
    // parking (F1-1) sits at street level; the shops (F1-3/F1-5) are on the second floor, level with the main building's upper floor
    const LIFT = 5.6, PK = -0.91, PKr = PK - LIFT, G = 0, CEIL = 4.0, ROOF = 4.8, PARA = 5.8;

    // ---------- materials ----------
    const S = (c, r = .6, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: T.DoubleSide, envMapIntensity: m > .5 ? 1 : .32, ...o });
    const M = {
      floor: S(0xc9bfae, .2, .05), shop: S(0x9c7f5c, .45), wall: S(0xc8c0b3, .85), stone: S(0xb3a48b, .75),
      gold: S(0xd8a84e, .3, .75, { emissive: 0x3a2508, emissiveIntensity: .6 }), dark: S(0x24272d, .45, .35),
      slab: S(0x8f897f, .9), roof: S(0x4d4f54, .95), pk: S(0x4a4d53, .92), conc: S(0x77736d, .9),
      line: new T.MeshBasicMaterial({ color: 0xf4f1e6, side: T.DoubleSide }),
      warm: S(0xfff1cf, .5, 0, { emissive: 0xffd58a, emissiveIntensity: .9 }),
      vit: S(0xf6e4bf, .4, 0, { emissive: 0xffcf7a, emissiveIntensity: .7 }),
      wood: S(0x4a3020, .55, .1), step: S(0x9aa0a8, .4, .6),
      glass: new T.MeshPhysicalMaterial({ color: 0xb8d6dc, roughness: .06, metalness: .1, transparent: true, opacity: .28, depthWrite: false, side: T.DoubleSide }),
      sel: new T.MeshBasicMaterial({ color: 0xe9bd5e, transparent: true, opacity: .45, depthWrite: false, side: T.DoubleSide }),
    };
    const carCols = [0xd9d9d9, 0x1d1f24, 0x8a8f96, 0x6b1d1d, 0xf2f2f2, 0x24395c].map(c => S(c, .35, .5));

    // ---------- tiny geometry builder (one mesh per material per group) ----------
    const groups = {}, root = new T.Group();
    root.name = 'annex'; root.position.copy(P.root.position);
    const grp = n => groups[n] || (groups[n] = (() => { const g = new T.Group(); g.name = 'annex-' + n; root.add(g); return { g, b: new Map() }; })());
    const buf = (gn, m) => { const G_ = grp(gn); if (!G_.b.has(m)) G_.b.set(m, []); return G_.b.get(m); };
    const V = (x, y, py) => [x, y, -py];                       // plan (x, py) + height y -> local
    const tri = (a, b, c, arr) => arr.push(...a, ...b, ...c);
    const quad = (a, b, c, d, arr) => { tri(a, b, c, arr); tri(a, c, d, arr); };
    function cap(poly, y, gn, m, holes = []) {
      const sh = new T.Shape(poly.map(p => new T.Vector2(p[0], p[1])));
      holes.forEach(h => sh.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1])))));
      const g = new T.ShapeGeometry(sh).toNonIndexed(), a = g.attributes.position.array, arr = buf(gn, m);
      for (let i = 0; i < a.length; i += 3) arr.push(a[i], y, -a[i + 1]);
    }
    function prism(poly, y0, y1, gn, m, top = true, bottom = false) {
      const arr = buf(gn, m);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        quad(V(a[0], y0, a[1]), V(b[0], y0, b[1]), V(b[0], y1, b[1]), V(a[0], y1, a[1]), arr);
      }
      if (top) cap(poly, y1, gn, m); if (bottom) cap(poly, y0, gn, m);
    }
    function wall(a, b, y0, y1, t, gn, m, off = 0) {      // thick wall centred on a-b (shifted by off along the normal)
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-3) return;
      const nx = -dy / L, ny = dx / L, h = t / 2;
      const p = (q, s) => [q[0] + nx * (off + s), q[1] + ny * (off + s)];
      prism([p(a, -h), p(b, -h), p(b, h), p(a, h)], y0, y1, gn, m, true, true);
    }
    const boxAt = (cx, cy, w, d, ang, y0, y1, gn, m) => {
      const c = Math.cos(ang), s = Math.sin(ang), pt = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
      prism([pt(-w / 2, -d / 2), pt(w / 2, -d / 2), pt(w / 2, d / 2), pt(-w / 2, d / 2)], y0, y1, gn, m, true, true);
    };
    const cyl = (x, py, r, y0, y1, gn, m, n = 14) => prism([...Array(n)].map((_, i) => [x + r * Math.cos(i / n * 6.2832), py + r * Math.sin(i / n * 6.2832)]), y0, y1, gn, m);
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ccw = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s > 0; };

    const F = D.foot; if (!ccw(F)) F.reverse();
    const out = (a, b) => { const L = len(a, b); return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; }; // outward normal of a CCW edge

    // ---------- parking (F1-1) ----------
    prism(F, PK - .35, PK, 'pk', M.pk, true, true);
    F.forEach((a, i) => { const b = F[(i + 1) % F.length];
      D.pe[i].forEach(([t0, t1, gl]) => { const p = lerp(a, b, t0), q = lerp(a, b, t1);
        if (gl) { wall(p, q, PK, 2.8, .06, 'base', M.glass, .1); wall(p, q, 2.8, LIFT - .4, .3, 'base', M.stone, .15); }
        else { wall(p, q, PK, LIFT - .4, .3, 'base', M.stone, .15); wall(p, q, 2.0, 3.0, .32, 'base', M.dark, .17); } });
      wall(a, b, LIFT - .5, LIFT - .4, .45, 'base', M.gold, .22);
      wall(a, b, PK, LIFT - .4, .3, 'pk', M.conc, -.15); });
    D.stalls.forEach(([x, y, flip, vert], i) => {
      const w = vert ? 5 : 2.5, d = vert ? 2.5 : 5, ln = (x0, y0, x1, y1) => cap([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], PK + .012, 'pk', M.line);
      if (vert) { ln(x, y, x + w, y + .1); ln(x, y + d - .1, x + w, y + d); } else { ln(x, y, x + .1, y + d); ln(x + w - .1, y, x + w, y + d); }
      if ((i * 7 + 3) % 10 < 7) {             // parked car
        const cx = x + w / 2, cy = y + d / 2, ang = vert ? 0 : Math.PI / 2, m = carCols[(i * 5) % carCols.length];
        boxAt(cx, cy, 4.3, 1.75, ang, PK + .18, PK + .85, 'pk', m);
        boxAt(cx + (vert ? (flip ? .25 : -.25) : 0), cy + (vert ? 0 : (flip ? .25 : -.25)), 2.2, 1.55, ang, PK + .85, PK + 1.35, 'pk', M.dark);
      }
    });
    D.cols.forEach(c => cyl(c[0], c[1], .28, PK, LIFT - .35, 'pk', M.conc));

    // ---------- ground floor (F1-3 / F1-5) ----------
    const esc = D.esc;
    prism(F, -.4, G - .02, 'g', M.stone, false, false);                    // slab edge
    cap(F, G - .35, 'g', M.slab);                                        // parking ceiling seen from below
    cap(F, G, 'g', M.floor, [esc]);
    D.cols.forEach(c => cyl(c[0], c[1], .3, G, CEIL, 'g', M.wall));
    const units = D.units.map(u => {
      const p = u.p.slice(); const rev = !ccw(p); if (rev) p.reverse();
      const n = p.length, fr = new Set(u.front.map(i => rev ? (n - 2 - i + n) % n : i));
      cap(p, G + .012, 'g', M.shop);
      for (let i = 0; i < n; i++) {
        const a = p[i], b = p[(i + 1) % n], L = len(a, b);
        if (!fr.has(i)) { wall(a, b, G, CEIL, .12, 'g', M.wall); continue; }
        // storefront: glass + gold mullions + sign band
        wall(a, b, G, G + .12, .14, 'g', M.gold);
        wall(a, b, G + .12, 3.5, .04, 'g', M.glass);
        const k = Math.max(1, Math.round(L / 1.3));
        for (let j = 0; j <= k; j++) { const q = lerp(a, b, j / k); boxAt(q[0], q[1], .08, .14, Math.atan2(b[1] - a[1], b[0] - a[0]), G, 3.5, 'g', M.gold); }
        wall(a, b, 3.5, 3.62, .2, 'g', M.gold); wall(a, b, 3.62, CEIL, .16, 'g', M.dark);
        // counter parallel to the front, and a lit back shelf
        const [nx, ny] = out(a, b), m = lerp(a, b, .5), dep = Math.min(2.2, Math.sqrt(u.a) * .4);
        boxAt(m[0] - nx * dep, m[1] - ny * dep, L * .55, .6, Math.atan2(b[1] - a[1], b[0] - a[0]), G, .95, 'g', M.wood);
        boxAt(m[0] - nx * dep, m[1] - ny * dep, L * .55, .6, Math.atan2(b[1] - a[1], b[0] - a[0]), .95, 1.05, 'g', M.vit);
      }
      // back wall glow on the edge farthest from the front
      const fi = [...fr][0];
      if (fi !== undefined) {
        const fa_ = lerp(p[fi], p[(fi + 1) % n], .5); let best = -1, bi = 0;
        for (let i = 0; i < n; i++) { if (fr.has(i)) continue; const q = lerp(p[i], p[(i + 1) % n], .5), dd = len(q, fa_); if (dd > best && len(p[i], p[(i + 1) % n]) > 1.5) { best = dd; bi = i; } }
        if (best > 0) { const a = p[bi], b = p[(bi + 1) % n]; wall(lerp(a, b, .12), lerp(a, b, .88), 1.1, 2.6, .05, 'g', M.vit, .1); }
      }
      return { id: u.id, a: u.a, p, c: u.c };
    });
    // escalator to the parking (two belts in a glass-railed void)
    {
      const [a, b, c, d] = esc, xs = esc.map(p => p[0]), ys = esc.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), W = y1 - y0;
      [[y0 + .25, y0 + W / 2 - .1], [y0 + W / 2 + .1, y1 - .25]].forEach(([s0, s1], k) => {
        const arr = buf('g', M.step), z0 = G, z1 = PKr, N = 28;
        for (let i = 0; i < N; i++) {                      // stepped belt from x0 (top) to x1 (bottom)
          const t0 = i / N, t1 = (i + 1) / N, xa = x0 + 1 + (x1 - x0 - 2) * t0, xb = x0 + 1 + (x1 - x0 - 2) * t1, ya = z0 + (z1 - z0) * t0, yb = z0 + (z1 - z0) * t1;
          quad(V(xa, ya, s0), V(xb, ya, s0), V(xb, ya, s1), V(xa, ya, s1), arr); quad(V(xb, ya, s0), V(xb, yb, s0), V(xb, yb, s1), V(xb, ya, s1), arr);
        }
        [s0 - .06, s1 + .06].forEach(s => {
          const g = buf('g', M.glass), h = 1;
          quad(V(x0 + 1, G, s), V(x1 - 1, PKr, s), V(x1 - 1, PKr + h, s), V(x0 + 1, G + h, s), g);
          const gd = buf('g', M.gold); quad(V(x0 + 1, G + h, s - .05), V(x1 - 1, PKr + h, s - .05), V(x1 - 1, PKr + h, s + .05), V(x0 + 1, G + h, s + .05), gd);
        });
      });
      wall([x0, y0], [x1, y0], G, G + 1.05, .04, 'g', M.glass); wall([x0, y1], [x1, y1], G, G + 1.05, .04, 'g', M.glass);
      wall([x0, y0], [x1, y0], G + 1.05, G + 1.1, .08, 'g', M.gold); wall([x0, y1], [x1, y1], G + 1.05, G + 1.1, .08, 'g', M.gold);
      prism(esc, PK - .02, PK + .005, 'pk', M.floor);
    }
    // stair + lift core
    const core = (poly, y0, y1, gn, open) => {
      const p = poly.slice(); if (!ccw(p)) p.reverse();
      p.forEach((a, i) => wall(a, p[(i + 1) % p.length], y0, y1, .2, gn, M.dark, -.1));
    };
    const coreLv = (y0, y1, gn) => { core(D.stair, y0, y1, gn); D.lifts.forEach(l => core(l, y0, y1, gn)); };
    coreLv(PK, LIFT - .35, 'pk'); coreLv(G, CEIL, 'g'); coreLv(ROOF, ROOF + 3.2, 'roof');
    D.lifts.forEach(l => { const p = l.slice(); if (!ccw(p)) p.reverse(); cap(p, ROOF + 3.2, 'roof', M.dark); });
    cap(D.stair.slice(), ROOF + 3.2, 'roof', M.dark);
    {
      const s = D.stair, xs = s.map(p => p[0]), ys = s.map(p => p[1]);
      const x0 = Math.min(...xs) + .3, x1 = Math.max(...xs) - .3, y0 = Math.min(...ys) + .3, y1 = Math.max(...ys) - .3, N = 12;
      for (let i = 0; i < N; i++) { const t = i / N; boxAt(x0 + (x1 - x0) * (t + .5 / N), y0 + (y1 - y0) * .27, (x1 - x0) / N, (y1 - y0) * .46, 0, G, .17 * (i + 1), 'g', M.step); }
    }
    // shopping ceiling + roof slab
    cap(F, CEIL, 'ceil', M.wall, [esc]);
    prism(F, ROOF - .4, ROOF, 'ceil', M.slab, false, false);
    cap(F, ROOF, 'roof', M.roof);
    // corridor down-lights
    {
      const arr = [];
      units.forEach(u => u.p.forEach((a, i) => { }));
      D.cols.forEach((c, i) => { if (i % 2 === 0) cyl(c[0] + 1.6, c[1], .35, CEIL - .03, CEIL - .01, 'ceil', M.warm, 10); });
    }

    // ---------- façade (perimeter) ----------
    F.forEach((a0, i) => {
      const b0 = F[(i + 1) % F.length];
      D.pe[i].forEach(([t0, t1, glass]) => {
      const a = lerp(a0, b0, t0), b = lerp(a0, b0, t1);
      const L = len(a, b), [nx, ny] = out(a0, b0), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (L < .05) return;
      if (glass) {                                  // corridor meets the perimeter: glass entrance
        wall(a, b, G, 3.8, .06, 'fac', M.glass, .1); wall(a, b, 3.8, ROOF, .3, 'fac', M.dark, .15);
        const k = Math.max(1, Math.round(L / 1.6)); for (let j = 0; j <= k; j++) { const q = lerp(a, b, j / k); boxAt(q[0] + nx * .1, q[1] + ny * .1, .1, .16, ang, G, 3.8, 'fac', M.gold); }
        const m = lerp(a, b, .5); boxAt(m[0] + nx * 1.1, m[1] + ny * 1.1, L, 2.2, ang, 3.8, 4.05, 'fac', M.gold);   // canopy
        wall(a, b, ROOF, PARA, .3, 'fac', M.stone, .15);
      } else {
        wall(a, b, -.4, 3.5, .3, 'fac', M.stone, .15);
        wall(a, b, G, CEIL, .3, 'shell', M.wall, .15);
        // back-lit vitrines on long stone walls
        const k = Math.floor(L / 4.2);
        for (let j = 0; j < k; j++) { const q = lerp(a, b, (j + .5) / k); boxAt(q[0] + nx * .31, q[1] + ny * .31, 2.2, .04, ang, .9, 2.9, 'fac', M.vit); boxAt(q[0] + nx * .32, q[1] + ny * .32, 2.4, .06, ang, .8, 3.0, 'fac', M.gold); }
        // gold diamond skin
        const n = Math.max(1, Math.round(L / 1.2)), arr = buf('fac', M.gold);
        for (let j = 0; j < n; j++) for (let r = 0; r < 2; r++) {
          const t0 = j / n, t1 = (j + 1) / n, q0 = lerp(a, b, t0), q1 = lerp(a, b, t1), qm = lerp(a, b, (t0 + t1) / 2);
          const z0 = 3.5 + r * 1.15, z1 = z0 + 1.15, zm = (z0 + z1) / 2, o = .33, ap = [qm[0] + nx * (o + .22), qm[1] + ny * (o + .22)];
          const pq = (q, z) => V(q[0] + nx * o, z, q[1] + ny * o), A_ = V(ap[0], zm, ap[1]);
          tri(pq(q0, zm), pq(qm, z0), A_, arr); tri(pq(qm, z0), pq(q1, zm), A_, arr); tri(pq(q1, zm), pq(qm, z1), A_, arr); tri(pq(qm, z1), pq(q0, zm), A_, arr);
        }
        wall(a, b, 3.5, PARA, .3, 'fac', M.dark, .15);
        wall(a, b, PARA - .08, PARA, .5, 'fac', M.gold, .25);
      }
    });
    });
    // passage from the lane to the core entrance
    cap(D.pas, PK + .02, 'base', M.floor);

    // ---------- roof: unit B-5 (F1-6) ----------
    {
      const p = D.b5.slice(); if (!ccw(p)) p.reverse();
      cap(p, ROOF + .02, 'roof', M.floor);
      p.forEach((a, i) => { const b = p[(i + 1) % p.length], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = len(a, b);
        wall(a, b, ROOF, ROOF + 3.4, .05, 'roof', M.glass);
        const k = Math.max(1, Math.round(L / 1.5)); for (let j = 0; j <= k; j++) { const q = lerp(a, b, j / k); boxAt(q[0], q[1], .1, .1, ang, ROOF, ROOF + 3.4, 'roof', M.gold); }
        wall(a, b, ROOF + 3.4, ROOF + 3.75, .3, 'roof', M.gold);
      });
      cap(p, ROOF + 3.75, 'roof', M.dark);
      cap(p, ROOF + 3.3, 'roof', M.warm);
      // a few rooftop units
      [[.25, .3], [.4, .65], [.7, .45]].forEach(([u, v]) => {
        const xs = F.map(q => q[0]), ys = F.map(q => q[1]);
        const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * u, y = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * v;
        boxAt(x, y, 3, 1.6, 0, ROOF, ROOF + 1.4, 'roof', M.conc);
      });
    }

    // ---------- build meshes ----------
    for (const [n, G_] of Object.entries(groups)) for (const [m, arr] of G_.b) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); g.computeVertexNormals();
      const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'annex-' + n; G_.g.add(mesh);
    }
    ['g', 'ceil', 'roof', 'shell', 'fac'].forEach(n => groups[n] && (groups[n].g.position.y = LIFT));

    // ---------- labels ----------
    const lab = new T.Group(); lab.name = 'annex-labels'; lab.position.y = LIFT; root.add(lab);
    const sprite = (t1, t2, x, py, y, sc = 1) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x_ = c.getContext('2d');
      x_.fillStyle = 'rgba(14,16,22,.78)'; x_.beginPath(); x_.roundRect ? x_.roundRect(8, 8, 240, 112, 26) : x_.rect(8, 8, 240, 112); x_.fill();
      x_.textAlign = 'center'; x_.fillStyle = '#e9bd5e'; x_.font = '900 58px V, Tahoma'; x_.fillText(t1, 128, 66);
      x_.fillStyle = '#f3ead8'; x_.font = '700 28px V, Tahoma'; x_.fillText(t2, 128, 104);
      const tx = new T.CanvasTexture(c); tx.encoding = T.sRGB; tx.anisotropy = 4;
      const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthWrite: false, transparent: true }));
      s.position.set(x, y, -py); s.scale.set(2.6 * sc, 1.3 * sc, 1); s.renderOrder = 5; lab.add(s); return s;
    };
    const ready = document.fonts ? document.fonts.ready : Promise.resolve();
    ready.then(() => {
      units.forEach(u => sprite(fa(u.id), fa(u.a) + ' متر', u.c[0], u.c[1], 2.6));
      const b5 = D.b5, cx = b5.reduce((s, p) => s + p[0], 0) / b5.length, cy = b5.reduce((s, p) => s + p[1], 0) / b5.length;
      roofLab = sprite('B-5', fa(D.b5a) + ' متر', cx, cy, ROOF + 5, 1.2);
      roofLab.visible = false; A.render && A.render();
    });
    let roofLab = null;

    A.scene.add(root);
    {
      const rp = root.position, fw = F.map(q => [q[0] + rp.x, -q[1] + rp.z]);
      const inF = (x, z) => { let c = false; for (let i = 0, j = fw.length - 1; i < fw.length; j = i++) { const a = fw[i], b = fw[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
      A.scene.updateMatrixWorld(true);
      A.scene.traverse(o => {
        if (!o.isMesh || !o.material || o.material.name !== 'o_city') return;
        o.geometry.computeBoundingBox(); const g = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), m = 3;
        const pts = []; for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4; v++) pts.push([g.min.x - m + (g.max.x - g.min.x + 2 * m) * u / 4, g.min.z - m + (g.max.z - g.min.z + 2 * m) * v / 4]);
        if (pts.some(p => inF(p[0], p[1])) || fw.some(p => p[0] > g.min.x - m && p[0] < g.max.x + m && p[1] > g.min.z - m && p[1] < g.max.z + m)) o.visible = false;
      });
    }
    window.ANNEX = { root, groups, units, D };

    // ---------- selection card ----------
    const css = document.createElement('style');
    css.textContent = '#acard{top:64px;left:16px;width:250px;padding:16px 18px;border-radius:16px;background:rgba(14,16,22,.88);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid #e9bd5e55;opacity:0;pointer-events:none;transition:opacity .3s}#acard.show{opacity:1;pointer-events:auto}#acard b{display:block;font-size:30px;font-weight:900;color:#e9bd5e}#acard dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:12px 0 4px;font-size:14px}#acard dt{opacity:.65}#acard dd{margin:0;font-weight:700}@media (max-width:640px){#acard{top:auto;bottom:76px;left:10px;right:10px;width:auto}}';
    document.head.appendChild(css);
    const card = document.createElement('div'); card.id = 'acard'; card.className = 'ui'; document.body.appendChild(card);
    const selMesh = new T.Mesh(new T.BufferGeometry(), M.sel); selMesh.visible = false; selMesh.renderOrder = 4; root.add(selMesh);
    function select(u) {
      if (!u) { card.classList.remove('show'); selMesh.visible = false; A.render(); return; }
      const sh = new T.Shape(u.p.map(q => new T.Vector2(q[0], q[1]))); selMesh.geometry.dispose();
      selMesh.geometry = new T.ShapeGeometry(sh); selMesh.rotation.x = -Math.PI / 2; selMesh.position.y = LIFT + .05; selMesh.visible = true;
      card.innerHTML = `<b>واحد ${fa(u.id)}</b><dl><dt>بخش</dt><dd>غربی</dd><dt>طبقه</dt><dd>طبقه دوم</dd><dt>مساحت</dt><dd>${fa(u.a)} متر مربع</dd><dt>کاربری</dt><dd>واحد تجاری</dd></dl>`;
      card.classList.add('show'); A.render();
    }
    const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const cv = A.renderer.domElement; let down = null;
    cv.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
    cv.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || mode !== 'f1') return;
      const r = cv.getBoundingClientRect(), v = new T.Vector3((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1, .5).unproject(A.cam);
      const o = A.cam.position, dir = v.sub(o).normalize(); if (dir.y >= 0) return;
      const t = (LIFT + .02 - o.y) / dir.y, x = o.x + dir.x * t - root.position.x, z = o.z + dir.z * t - root.position.z;
      select(units.find(u => inPoly(x, -z, u.p)) || null);
    });

    // ---------- modes ----------
    let mode = 'ext';
    const show = (o) => { for (const [k, G_] of Object.entries(groups)) G_.g.visible = !!o[k]; lab.visible = !!o.lab; if (roofLab) roofLab.visible = !!o.rl; };
    function setMode(m) {
      mode = m; if (m !== 'f1') select(null);
      root.visible = m !== 'ex';
      if (m === 'pk') show({ pk: 1 });
      else if (m === 'g') show({ pk: 1, base: 1 });
      else if (m === 'f1') show({ pk: 1, base: 1, g: 1, shell: 1, lab: 1 });
      else show({ pk: 1, base: 1, g: 1, ceil: 1, fac: 1, roof: 1, rl: m === 'roof' });
      document.getElementById('bAnx') && document.getElementById('bAnx').classList.toggle('on', m === 'f1' && annexView);
      A.render();
    }
    let annexView = false;
    document.querySelectorAll('#bar [data-m]').forEach(b => b.addEventListener('click', () => { annexView = false; setMode(b.dataset.m); }));
    // button: jump to the second-floor shops 71-114
    const xs = F.map(q => q[0]), ys = F.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const W = p => [p[0] + root.position.x, p[1], -p[2] + root.position.z];
    const roofBtn = document.querySelector('#bar [data-m="roof"]');
    if (roofBtn) {
      const b = document.createElement('button'); b.id = 'bAnx'; b.textContent = 'مغازه‌های ۷۱ تا ۱۱۴';
      roofBtn.after(b);
      b.addEventListener('click', () => {
        const g = document.querySelector('#bar [data-m="f1"]'); g && g.click();
        annexView = true; setMode('f1');
        setTimeout(() => { const port = innerWidth < innerHeight; A.flyTo(W([cx + (port ? 6 : 14), LIFT + (port ? 78 : 52), cy - (port ? 30 : 40)]), W([cx, LIFT, cy])); b.classList.add('on'); document.querySelectorAll('#bar [data-m]').forEach(x => x.classList.remove('on')); }, 60);
      });
    }
    // night: brighter shop glow
    const nb = document.getElementById('bNight');
    const night = () => { const on = nb && nb.classList.contains('on'); M.vit.emissiveIntensity = on ? 1.6 : .6; M.warm.emissiveIntensity = on ? 1.8 : .8; M.gold.emissiveIntensity = on ? .9 : .45; A.render(); };
    nb && nb.addEventListener('click', () => setTimeout(night, 30)); night();
    setMode('ext');
  }
})();
