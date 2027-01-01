// گلد سنتر — بهبود کیفیت تصویر، مرحله‌به‌مرحله
// ۱) procedural noise: تغییرات ریز و درشت رنگ و زبری روی همهٔ سطوح، در فضای جهان (بدون بافت تصویری)
// ۲) normal mapping: برجستگی ریز سطح (دانه‌بندی سنگ، زبری بتن و آسفالت) با آشفته‌کردن نرمال‌ها از همان نویز جهانی
// با ?fx=0 همهٔ مراحل خاموش می‌شوند (برای مقایسهٔ قبل و بعد).
(() => {
  const q = new URLSearchParams(location.search).get('fx');
  const on = (k) => q === null ? true : q !== '0' && q.split(',').includes(k);
  if (q === '0') return;
  const DBG = location.search.includes('fxdbg');
  const NOISE = on('noise'), NORMAL = on('normal');

  const NOISE_GLSL = `
    varying vec3 vFxW;
    float fxH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float fxN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(fxH(i), fxH(i + vec3(1,0,0)), f.x), mix(fxH(i + vec3(0,1,0)), fxH(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(fxH(i + vec3(0,0,1)), fxH(i + vec3(1,0,1)), f.x), mix(fxH(i + vec3(0,1,1)), fxH(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fxF(vec3 p){ float f = (.5 * fxN(p) + .25 * fxN(p * 2.03 + 17.1) + .125 * fxN(p * 4.07 + 31.7) + .0625 * fxN(p * 8.13 + 5.3)) / .9375; return clamp((f - .5) * 2.4 + .5, 0., 1.); }
  `;

  const SKIP = /led|glow|sign|glass|lamp|light|hole|sky|water|ripple|wash|neon|screen|label|sel|clear|k_|flame|hills|grass|leaf|twig/i;
  const patched = new WeakSet(), stats = { seen: 0, patched: 0, compiled: 0, skipped: [] };

  function patch(m) {
    if (!m || patched.has(m) || !(m.isMeshStandardMaterial)) return;
    patched.add(m); stats.seen++;
    const name = m.name || '';
    if (SKIP.test(name) || m.transparent || (m.emissive && m.emissiveIntensity > .5 && m.emissive.getHex() !== 0)) { stats.skipped.push(name); return; }
    stats.patched++;
    const metal = m.metalness > .5;
    const amp = metal ? .1 : (m.map ? .24 : .32);           // colour variation strength
    const ramp = metal ? .18 : .3;                          // roughness variation
    const bmp = metal ? .12 : (/asph|road|conc|floor|square|plot|kerb|rib|slab/i.test(name) ? 1.5 : (m.map ? .7 : 1.));   // bump strength
    m.extensions = Object.assign(m.extensions || {}, { derivatives: true });
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev && prev(sh, r); stats.compiled++;
      sh.uniforms.fxAmp = { value: amp }; sh.uniforms.fxRough = { value: ramp };
      sh.vertexShader = 'varying vec3 vFxW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 fxWP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fxWP = instanceMatrix * fxWP;
        #endif
        vFxW = (modelMatrix * fxWP).xyz;`);
      let fs = sh.fragmentShader;
      if (NOISE) fs = fs
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 fxNw = normalize(cross(dFdx(vFxW), dFdy(vFxW)));
          float fxVert = 1. - smoothstep(.35, .7, abs(fxNw.y));            // 1 on walls, 0 on floors/roofs
          float fxBig = fxF(vFxW * .16);                                     // large blotches (weathering)
          float fxMid = fxF(vFxW * 1.6);                                     // stone / plaster grain
          float fxFine = fxN(vFxW * 22.);                                    // micro speckle
          float fxV = (fxBig - .5) * 1. + (fxMid - .5) * .6 + (fxFine - .5) * .4;
          vec3 fxC = diffuseColor.rgb * clamp(1. + fxAmp * fxV, .45, 1.5);
          fxC = mix(fxC, fxC * vec3(1.06, 1., .92), fxAmp * (fxBig - .5) * 2.4);   // warm / cool drift
          // rain streaks: noise stretched vertically, only on walls
          float fxSt = fxF(vec3(vFxW.x * 2.2 + vFxW.z * 2.2, vFxW.y * .12, vFxW.z * .7 - vFxW.x * .7));
          fxC *= 1. - fxVert * fxAmp * .9 * smoothstep(.45, .8, fxSt);
          // grime collecting at the foot of walls, near each floor level
          float fxLv = 1e3;
          fxLv = min(fxLv, abs(vFxW.y + .91)); fxLv = min(fxLv, abs(vFxW.y)); fxLv = min(fxLv, abs(vFxW.y - 5.6)); fxLv = min(fxLv, abs(vFxW.y - 10.4)); fxLv = min(fxLv, abs(vFxW.y + 3.9));
          fxC *= 1. - fxVert * fxAmp * 1.1 * (1. - smoothstep(0., .45 + .3 * fxMid, fxLv));
          diffuseColor.rgb = fxC;
          ${DBG ? 'diffuseColor.rgb = vec3(fxBig, fxMid, fxSt);' : ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + fxRough * ((fxMid - .5) * 1.2 + (fxBig - .5) * .8), .04, 1.);`);
      if (NORMAL) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // height field in metres, octaves faded out once they get smaller than a pixel (no shimmer at distance)
          vec3 fxP = vFxW;
          float fxPx = length(fwidth(fxP));
          float fxW1 = 1. - smoothstep(.2, .5, fxPx * 2.5), fxW2 = 1. - smoothstep(.2, .5, fxPx * 9.), fxW3 = 1. - smoothstep(.2, .5, fxPx * 31.);
          float fxH0 = fxBmp * (.016 * fxW1 * fxN(fxP * 2.5 + 3.7) + .0095 * fxW2 * fxN(fxP * 9. + 11.3) + .0042 * fxW3 * fxN(fxP * 31. + 7.1));
          vec3 fxSP = -vViewPosition;
          vec3 fxSX = dFdx(fxSP), fxSY = dFdy(fxSP);
          vec2 fxDH = vec2(dFdx(fxH0), dFdy(fxH0));
          vec3 fxR1 = cross(fxSY, normal), fxR2 = cross(normal, fxSX);
          float fxDet = dot(fxSX, fxR1);
          vec3 fxGr = sign(fxDet) * (fxDH.x * fxR1 + fxDH.y * fxR2);
          vec3 fxNn = normalize(abs(fxDet) * normal - fxGr);
          if (fxDet != 0. && all(equal(fxNn, fxNn))) {
            // most light here is baked (lightmap / env), which ignores normals: shade the relief against a fixed key light too
            vec3 fxL = normalize((viewMatrix * vec4(.45, .8, .35, 0.)).xyz);
            diffuseColor.rgb *= clamp(1. + 2.6 * dot(fxNn - normal, fxL), .68, 1.32);
            normal = fxNn;
          }
          ${DBG ? 'gl_FragColor = vec4(normal * .5 + .5, 1.); return;' : ''}
        }`);
      sh.fragmentShader = 'uniform float fxAmp; uniform float fxRough; uniform float fxBmp;\n' + NOISE_GLSL + fs;
      sh.uniforms.fxBmp = { value: bmp };
    };
    const key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
    m.customProgramCacheKey = () => key() + '|fx' + NOISE + NORMAL + amp + ramp + bmp;
    m.needsUpdate = true;
  }

  function apply() {
    const A = window.APP; if (!A || !A.scene) return;
    A.scene.traverse(o => { if (!o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(patch); });
    A.render && A.render();
  }
  const start = () => {
    if (!(window.APP && window.APP.scene && window.READY)) return setTimeout(start, 250);
    if (NOISE || NORMAL) { apply(); setTimeout(apply, 3000); setTimeout(apply, 8000); }   // later passes pick up meshes added by detail.js
    window.FX = { noise: NOISE, normal: NORMAL, stats };
  };
  start();
})();
