// گلد سنتر — بهبود کیفیت تصویر، مرحله‌به‌مرحله
// ۱) procedural noise: تغییرات ریز و درشت رنگ و زبری روی همهٔ سطوح، در فضای جهان (بدون بافت تصویری)
// ۲) normal mapping: برجستگی ریز سطح (دانه‌بندی سنگ، زبری بتن و آسفالت) با آشفته‌کردن نرمال‌ها از همان نویز جهانی
// ۳) ambient occlusion: SSAO نیم‌رزولوشن روی همان عمق رندر اصلی (بدون رندر دوبارهٔ صحنه)
// ۵) ACES Filmic: صحنه به‌صورت خطی (HDR) رندر می‌شود، AO و bloom روی HDR، و ACES + sRGB یک‌بار در پاس نهایی
// با ?fx=0 همهٔ مراحل خاموش می‌شوند (برای مقایسهٔ قبل و بعد).
(() => {
  // #fx-off (or ?fx=0) turns every stage off, #fx-lite forces the phone profile: hashes survive in the artifact preview
  const q = location.hash === '#fx-off' ? '0' : new URLSearchParams(location.search).get('fx');
  const on = (k) => q === null ? true : q !== '0' && q.split(',').includes(k);
  if (q === '0') return;
  const DBG = location.search.includes('fxdbg');
  // phones: lighter profile (fewer noise layers, no live AO while the camera moves)
  const LITE = matchMedia('(pointer:coarse)').matches || location.search.includes('fxlite') || location.hash === '#fx-lite';
  const FXON = { value: 1 };                              // shared by every patched material: 0 skips the surface detail (no recompile)
  const NOISE = on('noise'), NORMAL = on('normal'), AO = on('ao'), ACES = on('aces');

  // noise: one lookup into a small pre-computed tileable 3D texture (WebGL2), or the hash fallback (WebGL1)
  let NT = null;
  function noiseTex() {
    const T = window.T3, R = window.APP.renderer;
    if (NT !== null) return NT;
    if (!R.capabilities.isWebGL2 || !T.DataTexture3D) return (NT = false);
    const S = 64, P = 16, C = S / P;                       // 64^3 texels, smooth value noise with a 16-cell period
    const lat = new Float32Array(P * P * P); let seed = 1234567;
    for (let i = 0; i < lat.length; i++) { seed = seed * 16807 % 2147483647; lat[i] = seed / 2147483647; }
    const L = (x, y, z) => lat[((z % P) * P + (y % P)) * P + (x % P)];
    const sm = t => t * t * (3 - 2 * t), d = new Uint8Array(S * S * S);
    for (let z = 0, k = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const gx = x / C, gy = y / C, gz = z / C, ix = gx | 0, iy = gy | 0, iz = gz | 0, fx = sm(gx - ix), fy = sm(gy - iy), fz = sm(gz - iz);
      const a = L(ix, iy, iz) + (L(ix + 1, iy, iz) - L(ix, iy, iz)) * fx, b = L(ix, iy + 1, iz) + (L(ix + 1, iy + 1, iz) - L(ix, iy + 1, iz)) * fx;
      const c = L(ix, iy, iz + 1) + (L(ix + 1, iy, iz + 1) - L(ix, iy, iz + 1)) * fx, e = L(ix, iy + 1, iz + 1) + (L(ix + 1, iy + 1, iz + 1) - L(ix, iy + 1, iz + 1)) * fx;
      const v = (a + (b - a) * fy) + ((c + (e - c) * fy) - (a + (b - a) * fy)) * fz;
      d[k] = Math.round(v * 255);
    }
    const t = new T.DataTexture3D(d, S, S, S);
    t.format = 1028; t.type = 1009; t.minFilter = t.magFilter = 1006; t.wrapS = t.wrapT = t.wrapR = 1000; t.needsUpdate = true;
    return (NT = t);
  }
  const glsl = (tex) => `
    varying vec3 vFxW;
    ${tex ? `precision highp sampler3D; uniform sampler3D fxNT;
    float fxN(vec3 x){ return texture(fxNT, x * .0625).r; }` : `
    float fxH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float fxN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(fxH(i), fxH(i + vec3(1,0,0)), f.x), mix(fxH(i + vec3(0,1,0)), fxH(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(fxH(i + vec3(0,0,1)), fxH(i + vec3(1,0,1)), f.x), mix(fxH(i + vec3(0,1,1)), fxH(i + vec3(1,1,1)), f.x), f.y), f.z); }`}
    float fxF(vec3 p){ ${LITE
      ? 'float f = (.6667 * fxN(p) + .3333 * fxN(p * 2.03 + 17.1));'
      : 'float f = (.5 * fxN(p) + .25 * fxN(p * 2.03 + 17.1) + .125 * fxN(p * 4.07 + 31.7) + .0625 * fxN(p * 8.13 + 5.3)) / .9375;'}
      return clamp((f - .5) * 2.4 + .5, 0., 1.); }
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
          float fxBig = .5, fxMid = .5, fxSt = 0.;
          if (fxOn > .5) {
          vec3 fxNw = normalize(cross(dFdx(vFxW), dFdy(vFxW)));
          float fxVert = 1. - smoothstep(.35, .7, abs(fxNw.y));            // 1 on walls, 0 on floors/roofs
          fxBig = fxF(vFxW * .16);                                     // large blotches (weathering)
          fxMid = fxF(vFxW * 1.6);                                     // stone / plaster grain
          float fxFine = fxN(vFxW * 22.);                                    // micro speckle
          float fxV = (fxBig - .5) * 1. + (fxMid - .5) * .6 + (fxFine - .5) * .4;
          vec3 fxC = diffuseColor.rgb * clamp(1. + fxAmp * fxV, .45, 1.5);
          fxC = mix(fxC, fxC * vec3(1.06, 1., .92), fxAmp * (fxBig - .5) * 2.4);   // warm / cool drift
          // rain streaks: noise stretched vertically, only on walls
          fxSt = fxF(vec3(vFxW.x * 2.2 + vFxW.z * 2.2, vFxW.y * .12, vFxW.z * .7 - vFxW.x * .7));
          fxC *= 1. - fxVert * fxAmp * .9 * smoothstep(.45, .8, fxSt);
          // grime collecting at the foot of walls, near each floor level
          float fxLv = 1e3;
          fxLv = min(fxLv, abs(vFxW.y + .91)); fxLv = min(fxLv, abs(vFxW.y)); fxLv = min(fxLv, abs(vFxW.y - 5.6)); fxLv = min(fxLv, abs(vFxW.y - 10.4)); fxLv = min(fxLv, abs(vFxW.y + 3.9));
          fxC *= 1. - fxVert * fxAmp * 1.1 * (1. - smoothstep(0., .45 + .3 * fxMid, fxLv));
          diffuseColor.rgb = fxC;
          }
          ${DBG ? 'diffuseColor.rgb = vec3(fxBig, fxMid, fxSt);' : ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + fxOn * fxRough * ((fxMid - .5) * 1.2 + (fxBig - .5) * .8), .04, 1.);`);
      if (NORMAL) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (fxOn > .5) {
          // height field in metres, octaves faded out once they get smaller than a pixel (no shimmer at distance)
          vec3 fxP = vFxW;
          float fxPx = length(fwidth(fxP));
          float fxW1 = 1. - smoothstep(.2, .5, fxPx * 2.5), fxW2 = 1. - smoothstep(.2, .5, fxPx * 9.), fxW3 = 1. - smoothstep(.2, .5, fxPx * 31.);
          float fxH0 = fxBmp * (.016 * fxW1 * fxN(fxP * 2.5 + 3.7) + .0095 * fxW2 * fxN(fxP * 9. + 11.3) ${LITE ? '' : '+ .0042 * fxW3 * fxN(fxP * 31. + 7.1)'});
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
      const tex = noiseTex(); if (tex) sh.uniforms.fxNT = { value: tex };
      sh.uniforms.fxOn = FXON;
      sh.fragmentShader = 'uniform float fxAmp; uniform float fxRough; uniform float fxBmp; uniform float fxOn;\n' + glsl(tex) + fs;
      sh.uniforms.fxBmp = { value: bmp };
    };
    const key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
    m.customProgramCacheKey = () => key() + '|fx' + LITE + NOISE + NORMAL + amp + ramp + bmp;
    m.needsUpdate = true;
  }


  // ---------- 3) SSAO ----------
  function setupAO() {
    const T = window.T3, C = T && T.composer, R = window.APP.renderer, cam = T.camera;
    if (!C || !T.DepthTexture) return null;
    const mobile = matchMedia('(pointer:coarse)').matches;
    const gl2 = R.capabilities.isWebGL2;
    if (!gl2 && !R.extensions.get('WEBGL_depth_texture')) return null;
    // give each composer buffer its own depth texture, so the depth the main render writes can be sampled afterwards
    const addDepth = (rt) => {
      rt.dispose();
      const d = new T.DepthTexture(rt.width, rt.height);
      if (rt.stencilBuffer) { d.format = 1027; d.type = 1020; }   // DepthStencilFormat / UnsignedInt248Type, to match the MSAA depth-stencil buffer
      else d.type = 1014;                                           // UnsignedIntType
      rt.depthTexture = d;
    };
    addDepth(C.renderTarget1); addDepth(C.renderTarget2);
    const N = LITE ? 6 : 14;
    const aoRT = new T.RenderTarget(2, 2, { depthBuffer: false });
    const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const P = `uniform mat4 pI;vec3 P(vec2 q,float z){vec4 c=pI*vec4(vec3(q,z)*2.-1.,1.);return c.xyz/c.w;}`;
    const aoMat = new T.ShaderMaterial({
      uniforms: { tD: { value: null }, pI: { value: new T.Matrix4() }, py: { value: 1 }, tx: { value: new T.Vector2() }, rad: { value: .035 }, rmin: { value: .4 }, rmax: { value: 2. }, k: { value: 1 } },
      vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: `varying vec2 u;uniform sampler2D tD;uniform vec2 tx;uniform float py,rad,rmin,rmax,k;${P}
        vec3 Q(vec2 q){return P(q,texture2D(tD,q).x);}
        void main(){
          float z=texture2D(tD,u).x; if(z>=.99999){gl_FragColor=vec4(1.);return;}
          vec3 p=P(u,z);
          vec3 r=Q(u+vec2(tx.x,0.))-p,l=p-Q(u-vec2(tx.x,0.)),t=Q(u+vec2(0.,tx.y))-p,b=p-Q(u-vec2(0.,tx.y));
          vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
          float rnd=fract(52.9829189*fract(dot(floor(mod(gl_FragCoord.xy,4.)),vec2(.0671106,.00583715))*97.))*6.2832;
          float R=clamp(-p.z*rad,rmin,rmax), sc=py*.5*R/max(-p.z,.3), asp=tx.x/tx.y, o=0.;
          for(int i=0;i<${N};i++){float f=(float(i)+.5)/${N}.,a=float(i)*2.39996+rnd;
            vec2 q=u+vec2(cos(a)*asp,sin(a))*sqrt(f)*min(sc,.25);
            vec3 d=Q(q)-p;float L=length(d);
            o+=max(dot(d/max(L,1e-4),n)-.05-.0004*-p.z/max(L,1e-4),0.)*(1.-smoothstep(R*.8,R*2.2,L));}
          float fade=1.-smoothstep(70.,170.,-p.z);                    // no AO far away (depth precision), keeps the overview clean
          gl_FragColor=vec4(vec3(1.-k*fade*clamp(o/${N}.*4.,0.,.85)),1.);}`
    });
    const mixMat = new T.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tAO: { value: null }, tD: { value: null }, pI: { value: new T.Matrix4() }, tx: { value: new T.Vector2() }, dbg: { value: DBG ? 1 : 0 } },
      vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse,tAO,tD;uniform vec2 tx;uniform float dbg;${P}
        void main(){
          vec4 c=texture2D(tDiffuse,u);
          float z0=-P(u,texture2D(tD,u).x).z, s=0., w=0.;
          for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){                  // depth-aware 4x4 blur: removes the sampling noise without bleeding across edges
            vec2 q=u+(vec2(float(i),float(j))+.5)*tx;
            float zq=-P(q,texture2D(tD,q).x).z, ww=1./(1.+abs(zq-z0)*8./max(z0,1.));
            s+=texture2D(tAO,q).r*ww; w+=ww;}
          float ao=s/w;
          ao=mix(ao,1.,smoothstep(.16,.5,max(c.r,max(c.g,c.b))));     // keep light sources and lit glow free of AO
          if(dbg>2.5){gl_FragColor=vec4(texture2D(tAO,u).rgb,1.);return;} if(dbg>1.5){gl_FragColor=vec4(vec3(fract(z0)),1.);return;}
          gl_FragColor=dbg>.5?vec4(vec3(ao),1.):vec4(c.rgb*vec3(ao,ao*.99+.01,ao*.97+.03),c.a);}`
    });
    let W = 2, H = 2;
    const res = { aoMat, mixMat, aoRT, quad, quadCam, N, liveOff: LITE };
    const pass = res.pass = {
      enabled: true, needsSwap: true, clear: false, renderToScreen: false,
      setSize(w, h) {
        W = w; H = h;
        [C.renderTarget1, C.renderTarget2].forEach(rt => { if (rt.depthTexture) { rt.depthTexture.image.width = rt.width; rt.depthTexture.image.height = rt.height; } });
        aoRT.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
      },
      render(r, write, read) {
        // live frames: depth of the main (MSAA) render. Still frames (the app's progressive refinement swaps in buffers
        // without depth): the depth texture that refinement renders for its own large-scale AO, with its matrices.
        const FN = C.passes.find(p => p.uniforms && p.uniforms.aK);
        const still = !read.depthTexture;
        const depth = still ? (FN && FN.uniforms.tD.value) : read.depthTexture;
        this.needsSwap = !!depth && (still || !this.liveOff);    // phones: no AO while moving; the still picture gets it
        if (!this.needsSwap) return;
        const pI = still ? FN.uniforms.pI.value : (cam.updateMatrixWorld(), cam.projectionMatrixInverse);
        const py = still ? FN.uniforms.pM.value.elements[5] : cam.projectionMatrix.elements[5];
        const au = aoMat.uniforms, mu = mixMat.uniforms;
        au.tD.value = depth; au.pI.value.copy(pI); au.py.value = py;
        // still: tighter contact AO on top of the app's own wide AO; live frames: this is the only AO, so the full range
        au.rad.value = still ? .014 : .035; au.rmin.value = still ? .25 : .4; au.rmax.value = still ? .8 : 2.;
        au.k.value = still ? .9 : 1;
        au.tx.value.set(1 / aoRT.width, 1 / aoRT.height);
        quad.material = aoMat; r.setRenderTarget(aoRT); r.render(quad, quadCam);
        mu.tDiffuse.value = read.texture; mu.tAO.value = aoRT.texture; mu.tD.value = depth;
        mu.pI.value.copy(pI); mu.tx.value.set(1 / aoRT.width, 1 / aoRT.height);
        quad.material = mixMat; r.setRenderTarget(this.renderToScreen ? null : write); r.render(quad, quadCam);
      }
    };
    Object.defineProperty(pass, 'liveOff', { get: () => !!res.liveOff });
    C.insertPass(pass, 1);
    pass.setSize(C._width * C._pixelRatio, C._height * C._pixelRatio);
    return res;
  }


  // ---------- 5) ACES Filmic at the end of the chain ----------
  function setupACES() {
    const T = window.T3, C = T && T.composer, R = window.APP.renderer;
    const FN = C && C.passes.find(p => p.uniforms && p.uniforms.aK && p.material);
    const BL = C && C.passes.find(p => 'luminosityThreshold' in p);
    if (!FN) return null;
    const key = 'vec4 h=LinearTosRGB(vec4(max(c.rgb,0.),c.a));';
    const fs = FN.material.fragmentShader;
    if (!fs.includes(key)) return null;
    FN.uniforms.fxExp = FN.material.uniforms.fxExp = { value: 1 };
    FN.material.fragmentShader = `uniform float fxExp;
      vec3 fxRRT(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.432951)+.238081;return a/b;}
      vec3 fxACES(vec3 c){
        const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
        const mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        c*=fxExp/.6; return clamp(O*fxRRT(I*c),0.,1.);}
      ` + fs.replace(key, 'c.rgb=fxACES(max(c.rgb,0.));' + key);
    FN.material.needsUpdate = true;
    // materials now output linear HDR (they used to tone-map themselves before bloom and AO)
    R.toneMapping = 0;
    const thr0 = BL ? BL.luminosityThreshold : 0;
    const o = FN.render.bind(FN);
    FN.render = (...a) => {
      FN.uniforms.fxExp.value = R.toneMappingExposure * 1.08;      // the app still animates exposure per mode; follow it
      if (BL) BL.luminosityThreshold = thr0 * 1.9;                  // bloom sees HDR now: keep it to real highlights
      o(...a);
    };
    R.toneMapping === 0 && window.APP.scene.traverse(x => x.material && [].concat(x.material).forEach(m => m.needsUpdate = true));
    return { FN, BL };
  }


  // ---------- adaptive quality ----------
  // While the camera moves, time the frames on this device. If the median stays above ~28 ms (under ~35 fps),
  // step down: first live AO off, then the surface detail off (a uniform, so no shader recompile). Never steps back up.
  function watchSpeed(ao) {
    if (location.search.includes('fxkeep')) return;          // tests and screenshots: keep full quality
    const cam = window.T3.camera, last = cam.position.clone(), ts = [];
    let prev = 0, level = ao && !LITE ? 2 : 1;
    if (ao && LITE) ao.liveOff = true;
    const tick = (t) => {
      const moving = cam.position.distanceToSquared(last) > 1e-6; last.copy(cam.position);
      if (moving && prev && !document.hidden) ts.push(t - prev);
      prev = t;
      if (ts.length >= 24) {
        const m = ts.sort((a, b) => a - b)[12]; ts.length = 0;
        if (m > 28 && level > 0) {
          if (level === 2 && ao) ao.liveOff = true; else FXON.value = 0;
          level--; window.FX.level = level; window.FX.slow = m;
          window.APP.render && window.APP.render();
        }
      }
      if (level > 0) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function apply() {
    const A = window.APP; if (!A || !A.scene) return;
    A.scene.traverse(o => { if (!o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(patch); });
    A.render && A.render();
  }
  const start = () => {
    if (!(window.APP && window.APP.scene && window.READY)) return setTimeout(start, 250);
    if (NOISE || NORMAL) { apply(); setTimeout(apply, 3000); setTimeout(apply, 8000); }   // later passes pick up meshes added by detail.js
    const ao = AO ? setupAO() : null;
    const aces = ACES ? setupACES() : null;
    window.FX = { noise: NOISE, normal: NORMAL, ao, aces, stats, on: FXON, level: 2 };
    watchSpeed(ao);
    window.APP.render && window.APP.render();
  };
  start();
})();
