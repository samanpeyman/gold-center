// گلد سنتر — جزئیات آب‌نمای آتریوم: موج‌های حلقه‌ای، نازل‌های برنجی، نور ملایم‌تر زیر آب
// با ?atr=0 خاموش می‌شود (برای مقایسهٔ قبل و بعد).
(() => {
  if (new URLSearchParams(location.search).get('atr') === '0') return;
  const start = () => {
    const T = window.T3, P = window.APP && window.APP.PLAN;
    if (!(T && P && window.READY && P.jets && P.jets.parent)) return setTimeout(start, 250);
    build(T, P);
    window.APP.renderer.shadowMap.needsUpdate = true;
    window.dispatchEvent(new Event('resize'));           // asks the app for a fresh frame
  };

  // same layout as the app's jets: [x, z, height]
  const jets = [[0, 0, 5.3]];
  const ring = (n, r, off, h) => { for (let k = 0; k < n; k++) { const a = Math.PI * 2 * (k + off) / n; jets.push([3.35 * r * Math.cos(a), 6.5 * r * Math.sin(a), h[k % h.length]]); } };
  ring(8, .24, .5, [5, 4.1]); ring(12, .46, 0, [4.7, 2.3, 3.6]); ring(18, .68, .5, [1.5, 3, 1]); ring(26, .84, 0, [.75, 1.1]);
  const WATER = .395;

  function build(T, P) {
    const geo = (attrs, idx) => { const g = new T.BufferGeometry(); for (const k in attrs) g.setAttribute(k, new T.Float32BufferAttribute(attrs[k], 3)); idx && g.setIndex(idx); return g; };

    // ---- nozzles: turned brass, [radius, height] steps; every step has its own flat-shaded band so the edges stay crisp
    const prof = [[.082, -.02], [.082, .012], [.074, .02], [.05, .024], [.05, .05], [.058, .056], [.058, .07], [.05, .076], [.034, .082], [.026, .12], [.03, .124], [.03, .134], [.018, .136], [.016, .11]];
    const S = 16, pos = [], nor = [], idx = [];
    for (const [x, z, h] of jets) {
      const s = .62 + .055 * h;
      for (let i = 0; i < prof.length - 1; i++) {
        const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], l = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = (r0 - r1) / l, b = pos.length / 3;
        for (let j = 0; j <= S; j++) {
          const a = Math.PI * 2 * j / S, c = Math.cos(a), d = Math.sin(a);
          pos.push(x + r0 * s * c, WATER + y0 * s, z + r0 * s * d, x + r1 * s * c, WATER + y1 * s, z + r1 * s * d);
          nor.push(nr * c, ny, nr * d, nr * c, ny, nr * d);
          if (j < S) { const q = b + j * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
        }
      }
    }
    const noz = new T.Mesh(geo({ position: pos, normal: nor }, idx), P.M.gold);
    noz.name = 'fountain_nozzles';
    P.jets.parent.add(noz);

    // ---- ripples: one quad per jet, rings running outwards from where the water lands
    const rp = [], rk = [], ro = [], ri = [];
    jets.forEach(([x, z, h], n) => {
      const r = .42 + .1 * h, b = rp.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { rp.push(x + u * r, WATER + .004 + n * 1e-5, z + v * r); rk.push(u, v, n * .618 % 1); ro.push(r, h, 0); }
      ri.push(b, b + 2, b + 1, b, b + 3, b + 2);
    });
    // the app draws the jets live over its still picture, hidden by a depth texture: share those uniforms
    let live = null; P.jets.traverse(o => { const u = o.material && o.material.uniforms; if (u && u.oO) live = u; });
    const guard = live ? 'if(oO>.5&&gl_FragCoord.z>texture2D(oD,gl_FragCoord.xy/oR).x+3e-6)discard;' : '';
    const rip = new T.Mesh(geo({ position: rp, k: rk, o: ro }, ri), new T.ShaderMaterial({
      uniforms: Object.assign({ t: P.waterMat.uniforms.t }, live ? { oO: live.oO, oD: live.oD, oR: live.oR } : {}),
      transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 k,o;varying vec3 vk,vo;void main(){vk=k;vo=o;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${live ? 'uniform float oO;uniform highp sampler2D oD;uniform vec2 oR;' : ''}uniform float t;varying vec3 vk,vo;
        void main(){${guard}
          float d=length(vk.xy); if(d>1.)discard;
          float a=atan(vk.y,vk.x), m=d*vo.x;                            // metres from the jet
          float w=m*52.-t*7.-vk.z*6.283+.9*sin(a*2.+vk.z*40.+t*.6)+.5*sin(a*5.-t*1.1+vk.z*17.);      // 12 cm between rings
          float c=sin(w), fade=(1.-d)*(1.-d)*smoothstep(.05,.13,m);
          float crest=pow(max(c,0.),3.), trough=pow(max(-c,0.),2.);
          float foam=(1.-smoothstep(.07,.17,m+.02*sin(a*7.+t*5.+vk.z*9.)))*.45;
          float al=clamp(crest*fade*.62+foam,0.,.8), dk=trough*fade*.45;
          vec3 col=mix(vec3(.02,.12,.2),vec3(.86,.95,1.),al/max(al+dk,1e-3));
          gl_FragColor=vec4(col,clamp(al+dk,0.,.85));}`
    }));
    rip.name = 'fountain_ripples'; rip.renderOrder = 1.5; rip.frustumCulled = false;
    P.jets.add(rip);

    // ---- glow pools under the jets: 65 overlapping additive discs burnt the basin to white
    let glow = 0;
    P.jets.traverse(o => {
      const m = o.material; if (!m || !m.fragmentShader || !m.fragmentShader.includes('vec3(.62,.88,1.)*d*d*d')) return;
      m.fragmentShader = m.fragmentShader.replace('vec3(.62,.88,1.)*d*d*d', 'vec3(.16,.27,.34)*d*d*d'); m.needsUpdate = true; glow++;
    });
    window.ATRIUM = { jets: jets.length, tris: idx.length / 3 + ri.length / 3, live: !!live, glow };
  }
  start();
})();
