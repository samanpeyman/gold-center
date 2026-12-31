// گلد سنتر — لایهٔ جزئیات (high poly)
// رمپ ورودی پارکینگ: برش زمین، کف شیاردار، دیوار حائل سنگی، نردهٔ شیشه‌ای، تابلو و محدودکنندهٔ ارتفاع.
(() => {
  const ready = () => window.T3 && window.APP && window.APP.scene && window.READY;
  const wait = () => ready() ? build() : setTimeout(wait, 200);
  window.T3 ? wait() : window.addEventListener('t3', wait, { once: true });

  function build() {
    const T = window.T3, A = window.APP, S = A.scene;
    S.updateMatrixWorld(true);
    const find = (n) => { let r = null; S.traverse(o => { if (!r && o.name === n && !o.isMesh) r = o; }); return r; };
    const gPark = find('parking'), gSur = find('surroundings');
    const matByName = {}; S.traverse(o => { if (o.isMesh && o.material && o.material.name && !matByName[o.material.name]) matByName[o.material.name] = o.material; });
    const M0 = (n, f) => matByName[n] || f();

    // ---------- ramp geometry (world coords) ----------
    const X0 = -1.35, X1 = 3.4;            // inner faces of the existing ramp walls
    const ZB = -34.7, ZT = -52.0;          // bottom (parking floor) and top (street) of the ramp
    const YB = -3.9, YT = -0.91;           // parking floor level, street level
    const ZF = -39.1;                      // edge of the parking roof slab: the ramp mouth
    const CEIL = -1.0, WT = .3;            // parking ceiling, wall thickness
    const L = ZB - ZT, EA = 2.6;           // length, easing length at both ends
    const smax = 1 / (L - EA);
    const prof = (z) => {                   // smooth vertical profile: flat → constant slope → flat
      const u = Math.min(L, Math.max(0, z - ZT)); let f;
      if (u < EA) f = smax * u * u / (2 * EA);
      else if (u > L - EA) { const v = L - u; f = 1 - smax * v * v / (2 * EA); }
      else f = smax * (EA / 2 + (u - EA));
      return YT + (YB - YT) * f;
    };

    // ---------- buffers ----------
    const bufs = new Map();
    const buf = (mat, grp) => { const k = mat.uuid + grp; if (!bufs.has(k)) bufs.set(k, { mat, grp, p: [], uv: [] }); return bufs.get(k); };
    const tri = (b, a, c, d, uvs) => {
      b.p.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
      if (uvs) { b.uv.push(...uvs); return; }
      // planar world UV by dominant axis
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
      for (const q of [a, c, d]) { if (ny >= nx && ny >= nz) b.uv.push(q[0], q[2]); else if (nx >= nz) b.uv.push(q[2], q[1]); else b.uv.push(q[0], q[1]); }
    };
    const quad = (b, a, c, d, e, uv) => { tri(b, a, c, d, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]); tri(b, a, d, e, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]); };
    // hexahedron from 8 corners: bottom a b c d (ccw seen from above), top e f g h
    const hexa = (b, c8) => {
      const [p0, p1, p2, p3, p4, p5, p6, p7] = c8;
      quad(b, p4, p5, p6, p7); quad(b, p3, p2, p1, p0);
      quad(b, p0, p1, p5, p4); quad(b, p1, p2, p6, p5); quad(b, p2, p3, p7, p6); quad(b, p3, p0, p4, p7);
    };
    const box = (b, x0, x1, y0, y1, z0, z1) => hexa(b, [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
    // box whose bottom and top follow the ramp: y0/y1 are offsets from prof(z) (or absolute when abs flag set)
    const sbox = (b, x0, x1, z0, z1, f0, f1) => hexa(b, [[x0, f0(z1), z1], [x1, f0(z1), z1], [x1, f0(z0), z0], [x0, f0(z0), z0], [x0, f1(z1), z1], [x1, f1(z1), z1], [x1, f1(z0), z0], [x0, f1(z0), z0]]);
    const cyl = (b, x, z, r, y0, y1, n = 16) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; const p = (a, y) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; quad(b, p(a0, y0), p(a0, y1), p(a1, y1), p(a1, y0)); tri(b, [x, y1, z], p(a1, y1), p(a0, y1)); tri(b, [x, y0, z], p(a0, y0), p(a1, y0)); } };
    // horizontal pipe along x
    const pipeX = (b, x0, x1, y, z, r, n = 14) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; const p = (x, a) => [x, y + Math.cos(a) * r, z + Math.sin(a) * r]; quad(b, p(x0, a0), p(x0, a1), p(x1, a1), p(x1, a0)); } };
    // pipe along the slope (z direction) at height offset above the ramp
    const pipeZ = (b, x, z0, z1, off, r, step = .5, n = 10) => { const k = Math.ceil(Math.abs(z1 - z0) / step); for (let s = 0; s < k; s++) { const za = z0 + (z1 - z0) * s / k, zb = z0 + (z1 - z0) * (s + 1) / k; for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; const p = (z, a) => [x + Math.sin(a) * r, off(z) + Math.cos(a) * r, z]; quad(b, p(za, a0), p(zb, a0), p(zb, a1), p(za, a1)); } } };

    // ---------- materials ----------
    const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGB; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = 1000; } return t; };
    const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
    const concTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#8d877d'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const v = 110 + rnd() * 60 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 10},${.25 + rnd() * .35})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.2, 1 + rnd() * 2.2); }
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,55,48,${.04 + rnd() * .06})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 10 + rnd() * 50, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(40,36,32,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h - 1); g.lineTo(w, h - 1); g.stroke();
    }, true);
    concTex.repeat.set(.5, .5);
    const stripeTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d99a12'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128 + 64, 0); g.lineTo(i * 128 + 64 + 256, h); g.lineTo(i * 128 + 256, h); g.fill(); } }, true);
    stripeTex.repeat.set(1.25, 1.25);
    const M = {
      conc: new T.MeshStandardMaterial({ name: 'd_conc', color: 0xffffff, map: concTex, roughness: .9, envMapIntensity: .55 }),
      rib: new T.MeshStandardMaterial({ name: 'd_rib', color: 0xb9b2a6, map: concTex, roughness: .8, envMapIntensity: .6 }),
      stone: (() => { const t = matByName.trav; if (t) { const m = t.clone(); m.lightMap = null; m.aoMap = null; m.name = 'd_trav'; m.emissiveIntensity = 0; return m; } return new T.MeshStandardMaterial({ color: 0x9c9384, roughness: .8 }); })(),
      wall: M0('o_wall', () => new T.MeshStandardMaterial({ color: 0xb0a798 })),
      gold: M0('o_gold', () => new T.MeshStandardMaterial({ color: 0xe28927, metalness: 1, roughness: .22 })),
      dark: M0('o_cap', () => new T.MeshStandardMaterial({ color: 0x060403 })),
      steel: M0('o_steel', () => new T.MeshStandardMaterial({ color: 0x7b8187, metalness: 1, roughness: .3 })),
      led: M0('o_led', () => new T.MeshStandardMaterial({ color: 0, emissive: 0xffb059, emissiveIntensity: 3 })),
      line: M0('o_line', () => new T.MeshStandardMaterial({ color: 0xe6e0d1 })),
      yel: M0('o_yel', () => new T.MeshStandardMaterial({ color: 0xcf710b })),
      blk: M0('o_blk', () => new T.MeshStandardMaterial({ color: 0x020202 })),
      stripe: new T.MeshStandardMaterial({ name: 'd_stripe', map: stripeTex, roughness: .6, envMapIntensity: .5, side: T.DoubleSide }),
      grate: new T.MeshStandardMaterial({ name: 'd_grate', color: 0x2a2c2f, metalness: .8, roughness: .45 }),
      hole: new T.MeshBasicMaterial({ name: 'd_hole', color: 0x050505 }),
      glass: new T.MeshPhysicalMaterial({ name: 'd_glass', color: 0xbfd6dc, metalness: 0, roughness: .05, transparent: true, opacity: .22, envMapIntensity: 1.2, depthWrite: false, side: T.DoubleSide }),
    };

    // ---------- 1. ramp slab with anti-slip ribs and side drains ----------
    const DR = .3;                                         // drain channel width
    const STEP = .25;
    {
      const b = buf(M.conc, 'park'), n = Math.ceil(L / STEP);
      for (let i = 0; i < n; i++) {
        const za = ZT + L * i / n, zb = ZT + L * (i + 1) / n, ya = prof(za), yb = prof(zb);
        quad(b, [X0 + DR, ya, za], [X0 + DR, yb, zb], [X1 - DR, yb, zb], [X1 - DR, ya, za]);
        // drains: sunken channel
        for (const [xa, xb] of [[X0, X0 + DR], [X1 - DR, X1]]) {
          const g = buf(M.hole, 'park'); quad(g, [xa, ya - .12, za], [xa, yb - .12, zb], [xb, yb - .12, zb], [xb, ya - .12, za]);
        }
        // slab underside / thickness
        quad(b, [X0 - WT, ya - .45, za], [X1 + WT, ya - .45, za], [X1 + WT, yb - .45, zb], [X0 - WT, yb - .45, zb]);
      }
      // ribs: raised transverse strips every 0.28 m (anti-slip "herringbone" substitute)
      const r = buf(M.rib, 'park');
      for (let z = ZT + .5; z < ZB - .4; z += .28) {
        const f0 = q => prof(q) - .005, f1 = q => prof(q) + .028;
        sbox(r, X0 + DR + .08, X1 - DR - .08, z, z + .07, f0, f1);
      }
      // drain grates: steel bars across each channel
      const gr = buf(M.grate, 'park');
      for (let z = ZT + .05; z < ZB; z += .09) for (const [xa, xb] of [[X0 + .02, X0 + DR - .02], [X1 - DR + .02, X1 - .02]])
        sbox(gr, xa, xb, z, z + .03, q => prof(q) - .1, q => prof(q) - .005);
      // grate frames
      for (const xa of [X0, X0 + DR - .025, X1 - DR, X1 - .025]) sbox(gr, xa, xa + .025, ZT, ZB, q => prof(q) - .12, q => prof(q));
    }

    // ---------- 2. walls ----------
    const PAR = YT + .55;                                   // parapet top above street
    {
      for (const [xi, xo] of [[X0, X0 - WT], [X1, X1 + WT]]) {
        const lo = Math.min(xi, xo), hi = Math.max(xi, xo);
        // outside the building: stone retaining wall up to the parapet
        sbox(buf(M.stone, 'out'), lo, hi, ZT - WT, ZF, q => prof(Math.max(q, ZT)) - .45, () => PAR);
        // under the building: cream wall up to the parking ceiling
        sbox(buf(M.wall, 'park'), lo, hi, ZF, ZB, q => prof(q) - .45, () => CEIL);
        // hazard stripes on the inner face, lower 0.9 m (inside the building)
        const s = xi < xo ? -1 : 1, xs = xi + s * -.004;
        const st = buf(M.stripe, 'park'), k = Math.ceil((ZB - ZF) / STEP);
        for (let i = 0; i < k; i++) {
          const za = ZF + (ZB - ZF) * i / k, zb = ZF + (ZB - ZF) * (i + 1) / k;
          const pa0 = [xs, prof(za), za], pb0 = [xs, prof(zb), zb], pa1 = [xs, prof(za) + .9, za], pb1 = [xs, prof(zb) + .9, zb];
          const uv = [za, prof(za), zb, prof(zb), zb, prof(zb) + .9, za, prof(za) + .9];
          s < 0 ? quad(st, pa0, pb0, pb1, pa1, uv) : quad(st, pa0, pa1, pb1, pb0, [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]]);
        }
        // LED strip along the slope, both inside and outside, 1.05 m above the ramp, set in a dark reveal
        const sg = xi < xo ? 1 : -1;
        sbox(buf(M.dark, 'park'), Math.min(xi, xi + sg * .03), Math.max(xi, xi + sg * .03), ZT + .3, ZB - .2, q => prof(q) + .98, q => prof(q) + 1.14);
        sbox(buf(M.led, 'park'), Math.min(xi + sg * .03, xi + sg * .05), Math.max(xi + sg * .03, xi + sg * .05), ZT + .3, ZB - .2, q => prof(q) + 1.03, q => prof(q) + 1.09);
        // horizontal reveals in the stone (outside part)
        for (let y = YT - .6; y > YB - .5; y -= .6) {
          let zs = ZT; while (zs < ZF && prof(zs) + .12 > y) zs += .05;
          if (ZF - zs < .3) continue;
          const xr0 = xi < xo ? xi : xi - .012, xr1 = xi < xo ? xi + .012 : xi;
          box(buf(M.dark, 'out'), xr0, xr1, y - .015, y + .015, zs, ZF);
        }
        // coping: dark stone cap + gold edge
        box(buf(M.dark, 'out'), lo - .06, hi + .06, PAR, PAR + .07, ZT - WT - .06, ZF);
        box(buf(M.gold, 'out'), xi < xo ? lo - .07 : hi + .02, xi < xo ? lo - .02 : hi + .07, PAR + .015, PAR + .055, ZT - WT - .06, ZF);
        box(buf(M.gold, 'out'), xi < xo ? hi + .02 : lo - .07, xi < xo ? hi + .07 : lo - .02, PAR + .015, PAR + .055, ZT - WT - .06, ZF);
        // glass balustrade with steel posts and gold handrail
        const xc = (lo + hi) / 2;
        for (let z = ZT - WT + .15; z <= ZF - .1; z += 1.5) box(buf(M.steel, 'out'), xc - .035, xc + .035, PAR + .07, PAR + 1.0, z - .035, z + .035);
        box(buf(M.glass, 'glass'), xc - .008, xc + .008, PAR + .12, PAR + .92, ZT - WT + .2, ZF - .15);
        pipeZ(buf(M.gold, 'out'), xc, ZT - WT, ZF, () => PAR + 1.03, .035, 2);
        box(buf(M.steel, 'out'), xc - .02, xc + .02, PAR + .09, PAR + .12, ZT - WT + .15, ZF - .1);
      }
      // end return walls at the top (stub of the parapet turning outward)
      for (const [xa, xb] of [[X0 - WT - .6, X0 - WT], [X1 + WT, X1 + WT + .6]]) box(buf(M.stone, 'out'), xa, xb, YT - .05, PAR, ZT - WT, ZT);
    }

    // ---------- 3. paint: arrows and stop line ----------
    {
      const ln = buf(M.line, 'park'), xc = (X0 + X1) / 2;
      const flat = (pts, off = .032) => { for (let i = 1; i < pts.length - 1; i++) tri(ln, [pts[0][0], prof(pts[0][1]) + off, pts[0][1]], [pts[i + 1][0], prof(pts[i + 1][1]) + off, pts[i + 1][1]], [pts[i][0], prof(pts[i][1]) + off, pts[i][1]]); };
      for (const z0 of [ZT + 4.2, ZT + 10.5]) {
        flat([[xc - .18, z0], [xc + .18, z0], [xc + .18, z0 + 1.6], [xc - .18, z0 + 1.6]]);
        flat([[xc - .6, z0 + 1.6], [xc + .6, z0 + 1.6], [xc, z0 + 2.5]]);
      }
      // stop line before the barrier at the bottom
      flat([[X0 + DR, ZB - 1.0], [X1 - DR, ZB - 1.0], [X1 - DR, ZB - .7], [X0 + DR, ZB - .7]]);
    }

    // ---------- 4. speed bump at the top ----------
    {
      const zc = ZT + 1.3, n = 12, w = .35, h = .07;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * Math.PI, a1 = (i + 1) / n * Math.PI;
        const p = (x, a) => [x, prof(zc) + Math.sin(a) * h, zc - Math.cos(a) * w];
        // alternating yellow/black segments across the width
        const seg = 8; for (let s = 0; s < seg; s++) {
          const xa = X0 + DR + (X1 - X0 - 2 * DR) * s / seg, xb = X0 + DR + (X1 - X0 - 2 * DR) * (s + 1) / seg;
          quad(buf(s % 2 ? M.blk : M.yel, 'park'), p(xa, a0), p(xa, a1), p(xb, a1), p(xb, a0));
        }
      }
    }

    // ---------- 5. trench drain across the top ----------
    {
      const z0 = ZT - .55, z1 = ZT - .25, gr = buf(M.grate, 'out');
      box(buf(M.hole, 'out'), X0 - WT, X1 + WT, YT - .14, YT - .12, z0, z1);
      for (let x = X0 - WT + .03; x < X1 + WT - .03; x += .07) box(gr, x, x + .025, YT - .12, YT + .004, z0, z1);
      box(gr, X0 - WT, X1 + WT, YT - .12, YT + .006, z0 - .03, z0); box(gr, X0 - WT, X1 + WT, YT - .12, YT + .006, z1, z1 + .03);
    }

    // ---------- 6. height limiter gantry + sign ----------
    const signTex = (lines, aspect = 4, bg = '#0b0b0d') => { const h = 256, w = Math.round(h * aspect); return canvasTex(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e2a54a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
      // P badge
      g.fillStyle = '#1e5fd6'; g.beginPath(); g.roundRect ? g.roundRect(w - h + 30, 30, h - 60, h - 60, 22) : g.rect(w - h + 30, 30, h - 60, h - 60); g.fill();
      g.fillStyle = '#fff'; g.font = `900 ${h * .62}px Tahoma, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', w - h / 2, h / 2 + 6);
      g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#ffd98a';
      g.font = `800 ${lines[1] ? h * .34 : h * .46}px V, Tahoma, sans-serif`; g.fillText(lines[0], (w - h) / 2 + 10, lines[1] ? h * .36 : h / 2 + 6);
      if (lines[1]) { g.fillStyle = '#e8e2d6'; g.font = `600 ${h * .2}px V, Tahoma, sans-serif`; g.fillText(lines[1], (w - h) / 2 + 10, h * .74); }
    }); };
    const signMat = (t) => new T.MeshStandardMaterial({ name: 'd_sign', map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: .35 });
    const extra = [];                                       // meshes not merged (signs)
    const plane = (mat, w, h, x, y, z, ry, grp) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; extra.push([m, grp]); return m; };
    {
      const zg = ZT - 1.05, xa = X0 - WT - .45, xb = X1 + WT + .45, top = YT + 2.6, lim = YT + 2.1;
      for (const x of [xa, xb]) {
        box(buf(M.dark, 'out'), x - .14, x + .14, YT, top, zg - .14, zg + .14);
        box(buf(M.gold, 'out'), x - .15, x + .15, YT, YT + .08, zg - .15, zg + .15);
        box(buf(M.gold, 'out'), x - .15, x + .15, top - .06, top, zg - .15, zg + .15);
      }
      box(buf(M.dark, 'out'), xa - .14, xb + .14, top, top + .55, zg - .12, zg + .12);              // header beam
      box(buf(M.gold, 'out'), xa - .15, xb + .15, top + .55, top + .6, zg - .13, zg + .13);
      // hanging limiter bar with chains
      for (const x of [X0 + .4, X1 - .4]) for (let y = lim + .06; y < top - .02; y += .09) box(buf(M.steel, 'out'), x - .012, x + .012, y, y + .06, zg - .012, zg + .012);
      const seg = 10; for (let s = 0; s < seg; s++) { const x0 = X0 - .1 + (X1 - X0 + .2) * s / seg, x1 = X0 - .1 + (X1 - X0 + .2) * (s + 1) / seg; pipeX(buf(s % 2 ? M.blk : M.yel, 'out'), x0, x1, lim, zg, .06); }
      const sw = xb - xa + .28;
      plane(signMat(signTex(['ورودی پارکینگ', 'حداکثر ارتفاع ۲٫۱ متر'], sw * .92 / .5)), sw * .92, .5, (xa + xb) / 2, top + .275, zg - .125, Math.PI, 'out');
      plane(signMat(signTex(['خروج از پارکینگ'], sw * .92 / .5)), sw * .92, .5, (xa + xb) / 2, top + .275, zg + .125, 0, 'out');
    }

    // ---------- 7. head wall over the ramp mouth, carrying the sign ----------
    {
      const xa = X0 - WT, xb = X1 + WT, z0 = ZF - .35, top = PAR + .45, w = xb - xa;
      box(buf(M.stone, 'out'), xa, xb, CEIL, top, z0, ZF);                                   // beam + parapet
      box(buf(M.dark, 'out'), xa - .06, xb + .06, top, top + .07, z0 - .06, ZF + .06);        // coping
      box(buf(M.gold, 'out'), xa - .07, xb + .07, top + .015, top + .055, z0 - .07, z0 - .02);
      box(buf(M.dark, 'out'), xa + .15, xb - .15, YT + .1, top - .12, z0 - .04, z0);           // sign recess
      box(buf(M.gold, 'out'), xa + .12, xb - .12, top - .12, top - .09, z0 - .05, z0);
      box(buf(M.gold, 'out'), xa + .12, xb - .12, YT + .07, YT + .1, z0 - .05, z0);
      const sh = top - .12 - (YT + .1) - .06, sw = w - .4;
      plane(signMat(signTex(['پارکینگ گلد سنتر'], sw / sh)), sw, sh, (xa + xb) / 2, (top - .12 + YT + .1) / 2, z0 - .045, Math.PI, 'out');
      // lit soffit under the beam and a dark band marking the clearance
      box(buf(M.led, 'park'), X0 + .25, X1 - .25, CEIL - .03, CEIL - .01, ZF - .25, ZF - .1);
      for (let s = 0; s < 10; s++) { const x0 = X0 + (X1 - X0) * s / 10, x1 = X0 + (X1 - X0) * (s + 1) / 10; box(buf(s % 2 ? M.blk : M.yel, 'out'), x0, x1, CEIL - .2, CEIL, z0 - .01, z0 + .02); }
    }

    // ---------- 8. parking totem by the entrance ----------
    {
      const x = X1 + WT + 1.6, z = ZT - 2.4, hgt = 3.2;
      box(buf(M.dark, 'out'), x - .32, x + .32, YT, YT + hgt, z - .12, z + .12);
      box(buf(M.gold, 'out'), x - .34, x - .3, YT, YT + hgt, z - .13, z + .13); box(buf(M.gold, 'out'), x + .3, x + .34, YT, YT + hgt, z - .13, z + .13);
      box(buf(M.gold, 'out'), x - .34, x + .34, YT + hgt, YT + hgt + .05, z - .13, z + .13);
      const tt = canvasTex(256, 1024, (g, w, h) => {
        g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#1e5fd6'; g.fillRect(28, 40, w - 56, w - 56);
        g.fillStyle = '#fff'; g.font = '900 170px Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', w / 2, 40 + (w - 56) / 2 + 8);
        g.save(); g.translate(w / 2, 640); g.rotate(-Math.PI / 2); g.direction = 'rtl'; g.fillStyle = '#ffd98a'; g.font = '800 92px V, Tahoma'; g.fillText('پارکینگ', 0, 0); g.restore();
        g.fillStyle = '#e8e2d6'; g.font = '600 46px V, Tahoma'; g.direction = 'rtl'; g.fillText('↓ ورودی', w / 2, 960);
      });
      const sm = signMat(tt);
      plane(sm, .56, 2.3, x, YT + hgt - 1.25, z - .125, Math.PI, 'out');
      plane(sm, .56, 2.3, x, YT + hgt - 1.25, z + .125, 0, 'out');
    }

    // ---------- 9. bollards at the top corners ----------
    for (const x of [X0 - WT - .9, X1 + WT + .9]) {
      cyl(buf(M.dark, 'out'), x, ZT - .1, .11, YT, YT + .85);
      cyl(buf(M.led, 'out'), x, ZT - .1, .113, YT + .66, YT + .74);
      cyl(buf(M.gold, 'out'), x, ZT - .1, .12, YT + .85, YT + .88);
    }

    // ---------- cut the ground and the old ramp stub ----------
    const clipped = [];
    function clipMesh(o, rect, triTest) {
      if (Array.isArray(o.material)) return;
      const g0 = o.geometry; if (!g0 || !g0.attributes.position) return;
      g0.computeBoundingBox(); const bb = g0.boundingBox.clone().applyMatrix4(o.matrixWorld);
      const [rx0, rx1, rz0, rz1] = rect;
      if (bb.max.x <= rx0 || bb.min.x >= rx1 || bb.max.z <= rz0 || bb.min.z >= rz1) return;
      const g = g0.index ? g0.toNonIndexed() : g0, mw = o.matrixWorld.elements;
      const names = Object.keys(g.attributes), at = names.map(n => g.attributes[n]), pos = g.attributes.position;
      const W = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [mw[0] * x + mw[4] * y + mw[8] * z + mw[12], mw[1] * x + mw[5] * y + mw[9] * z + mw[13], mw[2] * x + mw[6] * y + mw[10] * z + mw[14]]; };
      const attrOf = (i) => at.map(A => { const r = []; for (let c = 0; c < A.itemSize; c++) r.push(A.array[i * A.itemSize + c]); return r; });
      const regions = [
        [p => rx0 - p[0]], [p => p[0] - rx1],
        [p => p[0] - rx0, p => rx1 - p[0], p => rz0 - p[1]], [p => p[0] - rx0, p => rx1 - p[0], p => p[1] - rz1],
      ];
      const outArr = names.map(() => []); let changed = false;
      const keep = (i) => at.forEach((A, k) => { for (let c = 0; c < A.itemSize; c++) outArr[k].push(A.array[i * A.itemSize + c]); });
      for (let t = 0; t < pos.count; t += 3) {
        const w = [W(t), W(t + 1), W(t + 2)];
        const minx = Math.min(w[0][0], w[1][0], w[2][0]), maxx = Math.max(w[0][0], w[1][0], w[2][0]), minz = Math.min(w[0][2], w[1][2], w[2][2]), maxz = Math.max(w[0][2], w[1][2], w[2][2]);
        if (maxx <= rx0 || minx >= rx1 || maxz <= rz0 || minz >= rz1 || !triTest(w.map(q => ({ y: q[1] })))) { keep(t); keep(t + 1); keep(t + 2); continue; }
        changed = true;
        const vs = [0, 1, 2].map(k => ({ w: [w[k][0], w[k][2]], a: attrOf(t + k) }));
        for (const hs of regions) {
          let poly = vs;
          for (const f of hs) {
            const np = [];
            for (let i = 0; i < poly.length; i++) {
              const P = poly[i], Q = poly[(i + 1) % poly.length], fp = f(P.w), fq = f(Q.w);
              if (fp >= 0) np.push(P);
              if ((fp >= 0) !== (fq >= 0)) { const u = fp / (fp - fq); np.push({ w: [P.w[0] + (Q.w[0] - P.w[0]) * u, P.w[1] + (Q.w[1] - P.w[1]) * u], a: P.a.map((arr, k) => arr.map((v, c) => v + (Q.a[k][c] - v) * u)) }); }
            }
            poly = np; if (poly.length < 3) break;
          }
          if (poly.length < 3) continue;
          for (let i = 1; i < poly.length - 1; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) v.a.forEach((arr, k) => outArr[k].push(...arr));
        }
      }
      if (!changed) return;
      const ng = new T.BufferGeometry();
      names.forEach((n, i) => ng.setAttribute(n, new T.Float32BufferAttribute(outArr[i], at[i].itemSize)));
      o.geometry = ng; clipped.push((o.parent && o.parent.name || '') + '/' + (o.name || o.material.name));
    }
    const isMine = new Set();
    const onlyLow = vs => vs.every(v => v.y < -.5 && v.y > -1.35);
    const holeRect = [X0 - WT - .02, X1 + WT + .02, ZT - WT - .02, ZF - .02];
    S.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || isMine.has(o)) return;
      const inPark = (() => { let q2 = o; while (q2) { if (q2 === gPark) return true; q2 = q2.parent; } return false; })();
      if (inPark) {
        if (['o_asph', 'o_wall', 'o_cap', 'o_line'].includes(o.material.name)) clipMesh(o, [X0 - .4, X1 + .4, -60, ZB - .15], vs => vs.every(v => v.y < -.95 || o.material.name !== 'o_line'));
        return;
      }
      clipMesh(o, holeRect, onlyLow);
    });
    // instanced props (trees, benches, cars) standing in the hole or on the approach
    const tmp = new T.Matrix4(), P = new T.Vector3(), Z = new T.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1);
    S.traverse(o => {
      if (!o.isInstancedMesh) return; let hit = false;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, tmp); P.setFromMatrixPosition(tmp).applyMatrix4(o.matrixWorld); if (P.y < 1 && P.x > X0 - 2.5 && P.x < X1 + 4.5 && P.z > ZT - 9 && P.z < ZF) { o.setMatrixAt(i, Z); hit = true; } }
      if (hit) o.instanceMatrix.needsUpdate = true;
    });
    // generic city block right in front of the ramp: it would block the approach
    S.traverse(o => { if (o.isMesh && o.material && o.material.name === 'o_city') { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if (bb.max.x > X0 - 2 && bb.min.x < X1 + 2 && bb.max.z > ZT - 12 && bb.min.z < ZT + .5) o.visible = false; } });

    // ---------- assemble ----------
    const root = new T.Group(); root.name = 'detail-ramp';
    const grp = { park: new T.Group(), out: new T.Group(), glass: new T.Group() };
    Object.values(grp).forEach(g => root.add(g));
    let tris = 0;
    for (const { mat, grp: gname, p, uv } of bufs.values()) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      const m = new T.Mesh(g, mat); m.name = 'd-' + (mat.name || 'm'); m.renderOrder = gname === 'glass' ? 3 : 0; grp[gname].add(m); tris += p.length / 9; isMine.add(m);
    }
    extra.forEach(([m, gname]) => { grp[gname].add(m); tris += 2; });
    S.add(root);
    // visibility follows the scene: ramp body with the parking or the outside, the street-level parts with the outside
    const vis = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
    const sync = () => { const pk = gPark ? vis(gPark) : true, out = gSur ? vis(gSur) : true; grp.park.visible = pk || out; grp.out.visible = grp.glass.visible = out; };
    const R = A.renderer, orig = R.render.bind(R); R.render = (s, c) => { if (s === S) sync(); orig(s, c); };
    window.DETAIL = { root, tris, clipped, prof };
    A.render && A.render();
  }
})();
