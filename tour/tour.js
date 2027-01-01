// گلد سنتر — تور ۳۶۰ درجه. Six path-traced faces per stop, drawn as a cube map. No libraries.
(() => {
  // p: plan position [x, z] and eye height in metres; yaw/pitch: first look, degrees (0 = along +z of the plan)
  const STOPS = window.STOPS || {
    e: { name: 'جلوی ساختمان', p: [26, -22, .7], yaw: 290, pitch: 8 },
    f: { name: 'ورودی', p: [8, -9, 1.6], yaw: 318, pitch: 4 },
    a: { name: 'کنار آب‌نما', p: [.3, -7.9, 1.6], yaw: 0, pitch: 6 },
    d: { name: 'ویترین جواهرات', p: [1.5, -13.9, 1.55], yaw: 180, pitch: -3 },
    h: { name: 'داخل مغازه', p: [1.5, -20.3, 1.6], yaw: 200, pitch: -4 },
    g: { name: 'راهرو همکف', p: [-6.3, 18, 1.6], yaw: 4, pitch: 0 },
    c: { name: 'بالکن طبقهٔ اول', p: [.4, -8.2, 7.2], yaw: 0, pitch: -14 },
    i: { name: 'راهرو طبقهٔ اول', p: [-6.3, 18, 7.2], yaw: 4, pitch: 0 },
    k: { name: 'روف‌گاردن', p: [-15.5, 3.6, 12.1], yaw: 38, pitch: -4 },
    j: { name: 'رستوران روف', p: [-12.85, 21.4, 12.05], yaw: 150, pitch: -5 },
    n: { name: 'لانژ روف', p: [13, 13.4, 12.1], yaw: 300, pitch: -6 },
    m: { name: 'باشگاه روف', p: [13.2, 27.7, 12.05], yaw: 262, pitch: -4 },
    l: { name: 'پارکینگ', p: [-12.2, 4.6, -2.3], yaw: 12, pitch: -3 }
  };
  const $ = id => document.getElementById(id), cv = $('c'), msg = $('msg'), R = Math.PI / 180;
  const opt = { antialias: false, alpha: false, powerPreference: 'high-performance' }, gl2 = cv.getContext('webgl2', opt), gl = gl2 || cv.getContext('webgl', opt);
  if (!gl) { msg.textContent = 'این مرورگر نمای ۳۶۰ درجه را پشتیبانی نمی‌کند.'; return; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform samplerCube A,B;uniform float k;uniform vec2 t;uniform mat3 m;
    void main(){vec3 d=m*vec3(v*t,1.);vec3 c=textureCube(B,d).rgb;if(k<1.)c=mix(textureCube(A,d).rgb,c,k);gl_FragColor=vec4(c,1.);}`));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uk = U('k'), ut = U('t'), um = U('m');
  gl.uniform1i(U('A'), 0); gl.uniform1i(U('B'), 1);

  const FACES = ['px', 'nx', 'py', 'ny', 'pz', 'nz'], texs = {};
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const max = gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE);
  async function load(id, q) {                      // q: 's' small preview, 'l' full size
    const im = await Promise.all(FACES.map(f => img(`${id}_${f}_${q}.jpg`)));
    await Promise.all(im.map(i => i.decode ? i.decode().catch(() => 0) : 0));
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    for (let i = 0; i < 6; i++) {
      let s = im[i];
      if (s.width > max) { const c = document.createElement('canvas'); c.width = c.height = max; c.getContext('2d').drawImage(s, 0, 0, max, max); s = c; }
      gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, s);
      if (q === 'l') await new Promise(requestAnimationFrame);      // keep dragging smooth while uploading
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    }
    const n = Math.min(max, im[0].width), mip = gl2 || !(n & (n - 1));           // WebGL1 has mipmaps for power-of-two sizes only
    if (mip) gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  let cur = null, A = null, B = null, k = 1, yaw = 0, pitch = 0, fov = 75, vy = 0, vp = 0, dirty = true, job = 0, busy = false, tip = 0;
  const show = t => { A = B; B = t; k = A ? 0 : 1; dirty = true; };
  async function go(id) {
    if (busy || id === cur) return; busy = true; const me = ++job, s = STOPS[id];
    const slow = setTimeout(() => { msg.textContent = 'در حال بارگذاری…'; msg.classList.remove('off'); }, 250);
    try {
      const t = texs[id] || await load(id, 's'); const first = !cur;
      texs[id] = t; cur = id; show(t); vy = vp = 0;
      yaw = s.yaw; pitch = s.pitch;
      clearTimeout(slow); if (first) { msg.textContent = 'برای چرخیدن، بکشید'; tip = setTimeout(() => msg.classList.add('off'), 2600); } else msg.classList.add('off');
      $('where').textContent = s.name;
      for (const b of $('nav').children) { b.setAttribute('aria-current', b.dataset.id === id); if (b.dataset.id === id) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
      spots(); busy = false;
      if (!t.full) {
        const f = await load(id, 'l'); f.full = true; const old = texs[id]; texs[id] = f;
        if (cur === id) { await new Promise(r => { const w = () => k >= 1 ? r() : requestAnimationFrame(w); w(); }); if (cur === id) show(f); }
        for (const o in texs) if (o !== cur && texs[o].full) { gl.deleteTexture(texs[o]); delete texs[o]; }   // one full-size stop in memory at a time
        setTimeout(() => gl.deleteTexture(old), 1500);
      }
    } catch (e) { clearTimeout(slow); clearTimeout(tip); busy = false; if (me === job) { msg.textContent = 'تصویر بارگذاری نشد. اینترنت را بررسی کنید و دوباره بزنید.'; msg.classList.remove('off'); } }
  }

  const ids = Object.keys(STOPS); let pins = [];
  if (ids.length > 1) ids.forEach(id => { const b = document.createElement('button'); b.textContent = STOPS[id].name; b.dataset.id = id; b.onclick = () => go(id); $('nav').append(b); });
  else $('nav').hidden = true;
  function spots() {
    $('spots').textContent = '';
    const near = { e: 'f', f: 'eadl', l: 'fa', a: 'fdcg', d: 'ahf', h: 'da', g: 'ai', c: 'aik', i: 'cgk', j: 'kn', k: 'jnc', n: 'kmj', m: 'nj' }[cur];
    pins = ids.filter(i => i !== cur && (!near || near.includes(i))).map(id => {
      const a = STOPS[cur].p, q = STOPS[id].p, dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz), dy = q[2] - a[2] - 1.0;
      const b = document.createElement('button'); b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = STOPS[id].name; b.onclick = () => go(id); $('spots').append(b);
      return { b, d: [dx, Math.max(-.5 * l, Math.min(.5 * l, dy)), dz] };
    });
  }

  // gl cube axes: x = plan x, y = up, z = plan z
  const basis = () => { const y = yaw * R, p = pitch * R, s = Math.sin, c = Math.cos; return { r: [c(y), 0, -s(y)], u: [-s(y) * s(p), c(p), -c(y) * s(p)], f: [s(y) * c(p), s(p), c(y) * c(p)] }; };
  const tan = () => { const a = cv.clientWidth / cv.clientHeight, t = Math.tan(fov * R / 2); return a > 1 ? [t, t / a] : [t * Math.sqrt(a), t / Math.sqrt(a)]; };
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(50, now - last); last = now;
    if (!drag && (Math.abs(vy) > .002 || Math.abs(vp) > .002)) { yaw += vy * dt; pitch += vp * dt; const d = Math.pow(.994, dt); vy *= d; vp *= d; dirty = true; }
    if (k < 1) { k = Math.min(1, k + dt / 600); dirty = true; }
    if (!dirty || !B) return; dirty = false;
    pitch = Math.max(-85, Math.min(85, pitch));
    const D = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(cv.clientWidth * D), h = Math.round(cv.clientHeight * D);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
    const b = basis(), t = tan();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, k < 1 && gl.isTexture(A) ? A : B); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_CUBE_MAP, B);
    gl.uniform1f(uk, k); gl.uniform2f(ut, t[0], t[1]); gl.uniformMatrix3fv(um, false, [...b.r, ...b.u, ...b.f]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    for (const p of pins) { const z = dot(p.d, b.f), x = dot(p.d, b.r) / z / t[0], y = dot(p.d, b.u) / z / t[1], on = z > 0 && Math.abs(x) < 1.1 && Math.abs(y) < 1.1; p.b.style.visibility = on ? '' : 'hidden'; if (on) p.b.style.transform = `translate(${(x + 1) / 2 * cv.clientWidth}px,${(1 - y) / 2 * cv.clientHeight}px)`; }
  }

  // drag, pinch, wheel, keys
  const pt = new Map(); let drag = false, gap = 0, lt = 0;
  const zoom = f => { fov = Math.max(35, Math.min(95, f)); dirty = true; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); drag = true; vy = vp = 0; gap = 0; lt = e.timeStamp; msg.classList.add('off'); };
  cv.onpointermove = e => {
    const o = pt.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY];
    if (pt.size === 1) {
      const g = tan()[1] * 2 / cv.clientHeight / R * .9, dy = -(n[0] - o[0]) * g, dp = (n[1] - o[1]) * g, dt = Math.max(8, e.timeStamp - lt);
      yaw += dy; pitch += dp; vy = vy * .6 + dy / dt * .4; vp = vp * .6 + dp / dt * .4; lt = e.timeStamp;
    }
    pt.set(e.pointerId, n);
    if (pt.size === 2) { const [a, b] = [...pt.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(fov * gap / g); gap = g; vy = vp = 0; }
    dirty = true;
  };
  cv.onpointerup = cv.onpointercancel = e => { pt.delete(e.pointerId); gap = 0; drag = pt.size > 0; if (e.timeStamp - lt > 80) vy = vp = 0; };
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(fov * Math.exp(e.deltaY * .001)); }, { passive: false });
  cv.onkeydown = e => { const s = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (s) { yaw += s[0]; pitch += s[1]; dirty = true; e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoom(fov * .9); else if (e.key === '-') zoom(fov * 1.1); };
  addEventListener('resize', () => { dirty = true; });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
  window.TOUR = { set: (y, p, f) => { yaw = y; pitch = p; if (f) fov = f; vy = vp = 0; dirty = true; }, go, state: () => ({ cur, k, full: !!(B && B.full), err: gl.getError() }) };
  requestAnimationFrame(frame); go(ids[0]);
})();
