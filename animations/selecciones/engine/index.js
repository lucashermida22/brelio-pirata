// Motor gráfico propio en WebGL2, sin librerías. Un fotograma: sombras → opacos (color HDR + velocidad) → oclusión ambiental →
// niebla y halos → transparencias → TAA con reescalado → profundidad de campo → desenfoque de movimiento → bloom → revelado.
import { m4, mulM, trs, invert, persp, lookAt, clamp, fromQT } from './math.js';
import * as G from './glsl.js';

export { hex } from './math.js';
const T = { position: [0, 3], normal: [1, 3], uv: [2, 2], uv2: [3, 2], color: [4, 4], joints: [5, 4], weights: [6, 4] };
const FACES = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]].map((a) => new Float32Array(a));
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const isTex = (v) => v && v.isTex, isArr = (v) => Array.isArray(v) || ArrayBuffer.isView(v);

export function createEngine(canvas, opts = {}) {
  const q = opts.quality || 'high', hi = q !== 'low';
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
  if (!gl) throw new Error('sin WebGL2');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('sin color HDR');
  const AF = gl.getExtension('EXT_texture_filter_anisotropic'), PAR = gl.getExtension('KHR_parallel_shader_compile'), LOSE = gl.getExtension('WEBGL_lose_context');
  gl.getExtension('OES_texture_float_linear');
  const maxAF = AF ? gl.getParameter(AF.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1, maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const emptyVAO = gl.createVertexArray();
  const stats = { draws: 0, tris: 0, programs: 0, shadowDraws: 0, w: 0, h: 0, ow: 0, oh: 0 };
  let dead = false, relevo = 0;

  // ---- geometría ----
  function geo(d) {
    if (d.isGeo) return d;
    const P = d.position instanceof Float32Array ? d.position : new Float32Array(d.position), n = P.length / 3;
    let I = d.index || null; if (I && !ArrayBuffer.isView(I)) I = n > 65535 ? new Uint32Array(I) : new Uint16Array(I);
    let N = d.normal;
    if (!N) {
      N = new Float32Array(n * 3); const c = I ? I.length : n;
      for (let i = 0; i < c; i += 3) {
        const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, e = (I ? I[i + 2] : i + 2) * 3;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[e] - P[a], vy = P[e + 1] - P[a + 1], vz = P[e + 2] - P[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        for (const k of [a, b, e]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; }
      }
      for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    }
    const lo = [1e9, 1e9, 1e9], up = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i += 3) for (let k = 0; k < 3; k++) { const v = P[i + k]; if (v < lo[k]) lo[k] = v; if (v > up[k]) up[k] = v; }
    const c = [0, 1, 2].map((k) => (lo[k] + up[k]) / 2); let r = 0; for (let i = 0; i < n * 3; i += 3) { const x = P[i] - c[0], y = P[i + 1] - c[1], z = P[i + 2] - c[2]; r = Math.max(r, x * x + y * y + z * z); }
    const g = { isGeo: true, n, count: I ? I.length : n, sphere: [...c, Math.sqrt(r)], lo, hi: up, buf: {}, position: P, index: I };
    gl.bindVertexArray(null);
    const put = (k, a) => { if (!a) return; if (!ArrayBuffer.isView(a)) a = new Float32Array(a); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
      const ty = a instanceof Float32Array ? gl.FLOAT : a instanceof Uint8Array || a instanceof Uint8ClampedArray ? gl.UNSIGNED_BYTE : a instanceof Int16Array ? gl.SHORT : gl.UNSIGNED_SHORT; g.buf[k] = { b, size: a.length / n, ty }; };
    put('position', P); put('normal', N); put('uv', d.uv); put('uv2', d.uv2); put('color', d.color); put('joints', d.joints); put('weights', d.weights);
    if (I) { g.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); g.it = I instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; }
    g.dispose = () => { for (const k in g.buf) gl.deleteBuffer(g.buf[k].b); if (g.ib) gl.deleteBuffer(g.ib); };
    return g;
  }
  const instBuf = (arr, dyn) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
  function makeVAO(o) {
    const g = o.geo, v = gl.createVertexArray(); gl.bindVertexArray(v);
    for (const k in T) { const [loc] = T[k], a = g.buf[k]; if (!a) { gl.disableVertexAttribArray(loc); continue; } gl.bindBuffer(gl.ARRAY_BUFFER, a.b); gl.enableVertexAttribArray(loc);
      if (k === 'joints') gl.vertexAttribIPointer(loc, a.size, a.ty, 0, 0); else gl.vertexAttribPointer(loc, a.size, a.ty, a.ty !== gl.FLOAT, 0, 0); }
    if (o.imat) { gl.bindBuffer(gl.ARRAY_BUFFER, o.imat); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(7 + i); gl.vertexAttribPointer(7 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(7 + i, 1); } }
    if (o.idata) { gl.bindBuffer(gl.ARRAY_BUFFER, o.idata); gl.enableVertexAttribArray(11); gl.vertexAttribPointer(11, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(11, 1); }
    if (o.ianim) { gl.bindBuffer(gl.ARRAY_BUFFER, o.ianim); gl.enableVertexAttribArray(12); gl.vertexAttribPointer(12, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(12, 1); }
    if (g.ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib);
    gl.bindVertexArray(null); return v;
  }

  // ---- texturas ----
  // Subida por franjas (solo con E.poco): quien pide la textura puede cerrar la imagen enseguida, que se cierra de verdad al terminar. compile() y compilaPoco() esperan a que la cola esté vacía.
  const FRANJA = 1 << 19, cola = []; let subiendo = null, porFranjas = null;
  // ¿sabe este navegador subir solo unas filas de una imagen? Se prueba una vez, con una de dos píxeles
  const sabeFranjas = async () => {
    const b = await createImageBitmap(new ImageData(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]), 1, 2)); if (dead) return false; const x = gl.createTexture(), fb = gl.createFramebuffer(), o = new Uint8Array(4);
    gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 1); try { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); } catch { /* no sabe */ } gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(x); b.close(); return o[0] > 200;
  };
  function aplaza(t, s, k) { const cierra = s.close; let cerrada = false; s.close = () => { cerrada = true; }; cola.push({ t, s, k, fin() { delete s.close; if (cerrada) cierra.call(s); } }); subeCola(); }
  const subeCola = () => subiendo ||= (async () => {
    porFranjas ??= await sabeFranjas(); while (cola.length && !dead) {
      const { s, k, fin } = cola[0], filas = Math.max(16, Math.floor(FRANJA / s.width)); await E.respira();
      if (!porFranjas) k.deGolpe(s); else { for (let y = 0; y < s.height && !dead; y += filas) { if (y) await E.respira(); const h = Math.min(filas, s.height - y); k.bind(); k.store(); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(k.tg, 0, 0, y, s.width, h, k.f[1], k.f[2], s); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); } if (!dead) { k.bind(); k.done(); } }
      fin(); cola.shift();
    } for (const c of cola.splice(0)) c.fin(); subiendo = null;
  })();
  const FMT = { rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], srgb8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE], rg8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT] };
  // source: canvas, ImageBitmap, <img>, <video> o {width,height,data,format}. Con {width,height,layers} es un sampler2DArray y se rellena con tex.layer(i, source)
  function tex(src, o = {}) {
    const arr = src && src.layers > 0 && !(src instanceof Element), tg = arr ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, raw = !!(src && src.data && src.format !== undefined || arr), srgb = o.srgb ?? !raw;
    const f = FMT[raw && src.format && src.format !== 'rgba8' ? src.format : srgb ? 'srgb8' : 'rgba8'], mips = o.mips !== false, near = o.filter === 'nearest';
    const t = { isTex: true, tg, tex: gl.createTexture(), w: 0, h: 0, layers: arr ? src.layers : 0, srgb };
    const bind = () => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(tg, t.tex); };
    const size = (s) => [s.videoWidth || s.naturalWidth || s.width, s.videoHeight || s.naturalHeight || s.height];
    bind();
    gl.texParameteri(tg, gl.TEXTURE_WRAP_S, o.wrap === 'clamp' ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(tg, gl.TEXTURE_WRAP_T, o.wrap === 'clamp' ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    gl.texParameteri(tg, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(tg, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (AF && !near && mips) gl.texParameterf(tg, AF.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(maxAF, o.aniso ?? 8));
    const alloc = (w, h) => { t.w = w; t.h = h; const L = mips && !near ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; if (arr) gl.texStorage3D(tg, L, f[0], w, h, t.layers); else gl.texStorage2D(tg, L, f[0], w, h); };
    const store = () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flipY); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premultiply); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); };
    const done = () => { if (mips && !near) gl.generateMipmap(tg); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); };
    t.update = (s) => {
      if (!s) return t; const [w, h] = size(s); if (!w || !h || (s.readyState !== undefined && s.videoWidth !== undefined && s.readyState < 2)) return t;
      bind(); if (!t.w) alloc(w, h); store(); if (s.data) gl.texSubImage2D(tg, 0, 0, 0, w, h, f[1], f[2], s.data); else gl.texSubImage2D(tg, 0, 0, 0, Math.min(w, t.w), Math.min(h, t.h), f[1], f[2], s); done(); return t;
    };
    // montando por adelantado, una imagen grande no se sube de golpe: queda en la cola de subeCola() y se hace por franjas
    const deGolpe = t.update; t.update = (s) => { if (!(s instanceof ImageBitmap) || !E.poco || s.width * s.height < FRANJA * 1.5) return deGolpe(s); bind(); if (!t.w) alloc(s.width, s.height); aplaza(t, s, { bind, store, done, f, tg, deGolpe }); return t; };
    t.layer = (i, s, mip = true) => { bind(); store(); const [w, h] = size(s); gl.texSubImage3D(tg, 0, 0, 0, i, w, h, 1, f[1], f[2], s.data || s); if (mip) done(); return t; };
    t.mipmap = () => { bind(); done(); return t; };
    t.dispose = () => gl.deleteTexture(t.tex);
    if (arr) { alloc(src.width, src.height); if (src.data) { store(); gl.texSubImage3D(tg, 0, 0, 0, 0, src.width, src.height, src.layers, f[1], f[2], src.data); done(); } } else if (src) t.update(src);
    if (!t.w && !arr) { t.pending = true; }
    return t;
  }
  const white = tex({ width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255]), format: 'rgba8' }, { mips: false }), flat = tex({ width: 1, height: 1, data: new Uint8Array([128, 128, 255, 255]), format: 'rgba8' }, { mips: false });
  const arr1 = tex({ width: 1, height: 1, layers: 1, data: new Uint8Array([255, 255, 255, 255]), format: 'rgba8' }, { mips: false });

  // ---- programas ----
  const progs = new Map();
  const numbered = (s) => s.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
  function program(vs, fs, name = '') {
    const k = vs + '\u0001' + fs; let p = progs.get(k); if (p) return p;
    const mk = (ty, s) => { const h = gl.createShader(ty); gl.shaderSource(h, s); gl.compileShader(h); return h; };
    const v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs), g = gl.createProgram(); gl.attachShader(g, v); gl.attachShader(g, f); gl.linkProgram(g);
    p = { g, name, u: null, pass: -1, ready: () => !PAR || gl.getProgramParameter(g, PAR.COMPLETION_STATUS_KHR) };
    p.init = () => {
      if (!gl.getProgramParameter(g, gl.LINK_STATUS)) {
        if (gl.isContextLost()) { p.bad = true; p.u = {}; return; }
        const lv = gl.getShaderInfoLog(v) || '', lf = gl.getShaderInfoLog(f) || '', src = lv.trim() ? vs : fs, line = +(/0:(\d+)/.exec(lv.trim() || lf) || [])[1] || 0;
        const ctx = numbered(src).split('\n').slice(Math.max(0, line - 3), line + 2).map((l) => l.slice(0, 700)).join('\n');
        console.error(`[motor] shader «${name}» no compila:\n${lv}${lf}${gl.getProgramInfoLog(g) || ''}\n${ctx}`); p.bad = true; p.u = {}; E.errors.push(name + ': ' + (lv + lf).slice(0, 400)); return;
      }
      p.u = {}; const n = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(g); const libres = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]; for (const k of ['uLinZ', 'uBones']) if (!gl.getUniformLocation(g, k)) libres.push(FIX[k]);      // 4 y 5 son de esas dos; si el programa no las usa, sirven para otra textura
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(g, i), nm = a.name.replace(/\[0\]$/, ''), l = gl.getUniformLocation(g, a.name), e = { l, ty: a.type, n: a.size, unit: -1, last: undefined };
        if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_CUBE || a.type === gl.SAMPLER_2D_ARRAY || a.type === gl.SAMPLER_2D_ARRAY_SHADOW) { e.unit = FIX[nm] ?? libres[unit++]; gl.uniform1i(l, e.unit); }
        p.u[nm] = e; }
    };
    stats.programs++; progs.set(k, p); return p;
  }
  const FIX = { uShadow: 0, uShadowD: 1, uEnv: 2, uIrr: 3, uLinZ: 4, uBones: 5 };
  let cur = null;
  const use = (p) => { if (!p.u) p.init(); if (cur !== p) { gl.useProgram(p.g); cur = p; } return !p.bad; };
  function setU(p, k, v) {
    const e = p.u[k]; if (!e || v === undefined || v === null) return;
    switch (e.ty) {
      case gl.FLOAT: if (typeof v === 'number') { if (e.last !== v) { gl.uniform1f(e.l, v); e.last = v; } } else gl.uniform1fv(e.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(e.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(e.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(e.l, v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(e.l, +v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(e.l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e.l, false, v); break;
      default: if (e.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + e.unit); if (v.isTex) gl.bindTexture(v.tg, v.w || v.layers ? v.tex : v.tg === gl.TEXTURE_2D_ARRAY ? arr1.tex : white.tex); else gl.bindTexture(v.tg || gl.TEXTURE_2D, v.tex || v); }
    }
  }

  // ---- materiales ----
  let matId = 0;
  function mat(o = {}) {
    const m = { isMat: true, id: matId++, name: 'mat' + matId, color: [.8, .8, .8], roughness: .7, metalness: 0, normalScale: 1, emissive: [0, 0, 0], blend: 'opaque', alphaTest: 0, side: 'front', unlit: false, cast: true, receive: true, defines: {}, ...o };
    m.u = { ...(o.uniforms || {}) }; if (typeof m.color === 'number') m.color = [m.color, m.color, m.color]; m.variants = new Map();
    let decl = ''; const code = (o.glsl || '') + (o.vert || '') + (o.surf || '');
    for (const k in m.u) { const v = m.u[k]; if (new RegExp(`uniform[^;]*\\b${k}\\b`).test(code)) continue;
      decl += 'uniform ' + (isTex(v) ? (v.tg === gl.TEXTURE_2D_ARRAY ? 'sampler2DArray ' : 'sampler2D ') + k : typeof v === 'boolean' ? 'bool ' + k : !isArr(v) ? (v === null ? 'sampler2D ' : 'float ') + k : v.length === 9 ? 'mat3 ' + k : v.length === 16 && v instanceof Float32Array ? 'mat4 ' + k : v.length <= 4 ? 'vec' + v.length + ' ' + k : v.length % 4 === 0 ? `vec4 ${k}[${v.length / 4}]` : `float ${k}[${v.length}]`) + ';\n'; }
    const hi_ = (s) => s.replace('/*USER_UNIFORMS*/', () => decl), gls = o.glsl || '';
    // el GLSL del usuario puede necesitar cosas solo del fragment (dFdx…): se incluye en ambos y se protege con #ifdef FRAG si hace falta
    m.src = { v: hi_(G.VERT).replace('/*USER_GLSL*/', () => (o.vert ? gls : '')).replace('/*USER_VERT*/', () => o.vert || ''), f: hi_(G.FRAG_COMMON).replace('/*USER_GLSL*/', () => (o.surf ? gls : '')).replace('/*USER_SURF*/', () => o.surf || '') };
    return m;
  }
  function variant(m, ob, depth) {
    const c = m.blend !== 'opaque', flags = (ob.skin ? 1 : 0) | (ob.imat ? 2 : 0) | (ob.idata ? 4 : 0) | (depth ? 8 : 0) | (m.map ? 16 : 0) | (ob.geo.buf.color ? 32 : 0) | (m.normalMap ? 64 : 0) | (m.orm ? 128 : 0) | (m.emissiveMap ? 256 : 0) | (m.alphaTest > 0 ? 512 : 0) | (m.unlit ? 1024 : 0);
    let p = m.variants.get(flags); if (p) return p;
    let d = ''; const D = (n, v = 1) => { d += `#define ${n} ${v}\n`; };
    if (ob.skin) D('SKIN'); if (ob.imat) D('INST'); if (ob.idata) D('INSTD'); if (depth) D('DEPTH'); if (m.map) D('MAP'); if (ob.geo.buf.color) D('VCOL'); if (m.normalMap) D('NMAP'); if (m.orm) D('ORM'); if (m.emissiveMap) D('EMAP');
    if (m.alphaTest > 0) D('ATEST'); if (m.unlit) D('UNLIT'); if (c) D('BLEND'); if (m.blend === 'add') D('ADD'); if (m.vert) { D('HAS_VERT'); D('MOVES'); } if (m.surf) D('HAS_SURF'); if (m.side === 'double') D('DOUBLE'); if (hi) D('HI'); D('RECEIVE', m.receive !== false ? 'true' : 'false');
    for (const k in m.defines) D(k, m.defines[k]);
    const V = G.HEAD + '#define VERTEX\n' + d + G.LIB + m.src.v, F = G.HEAD + '#define FRAG\n' + d + G.LIB + m.src.f + (depth ? G.FRAG_DEPTH : (m.unlit && !c && !m.defines.SOMBRA ? '' : G.LIGHT) + G.FRAG_MAIN);
    p = program(V, F, m.name + (depth ? ' (sombra)' : '')); m.variants.set(flags, p); return p;
  }

  // ---- escena ----
  const ZERO = [0, 0, 0];
  function node(o) {
    const n = { pos: o.pos || [0, 0, 0], rot: o.rot || [0, 0, 0], scale: o.scale ?? 1, children: [], parent: null, visible: o.visible !== false, dirty: true, local: m4(), world: m4(), prev: m4(), stamp: -1, moved: 2, _m: o.matrix || null };
    Object.defineProperty(n, 'matrix', { get: () => n._m, set: (m) => { n._m = m; n.dirty = true; } });
    n.add = (...L) => { for (const c of L.flat()) { if (!c) continue; const k = c.root && !c.world ? c.root : c; if (k.parent) k.remove(); k.parent = n; k.dirty = true; n.children.push(k); } return n; };
    n.remove = () => { const p = n.parent; if (p) { const i = p.children.indexOf(n); if (i >= 0) p.children.splice(i, 1); n.parent = null; } return n; };
    return n;
  }
  const group = (o = {}) => node(o);
  function obj(o) {
    const n = Object.assign(node(o), { isObj: true, geo: geo(o.geo), mat: o.mat, order: o.order || 0, cull: o.cull !== false, bounds: o.bounds || null, count: o.count ?? 0, vao: null, static: o.static !== false, skin: null });
    if (o.instances) { n.imat = instBuf(o.instances, !n.static); n.icap = o.instances.length / 16; n.count = o.count ?? n.icap; if (!n.bounds) n.bounds = instBounds(n.geo, o.instances, n.count); }
    if (o.inst) n.idata = instBuf(o.inst, !n.static);
    n.setInstances = (a, c, data) => { gl.bindVertexArray(null);
      if (!n.imat || a.length / 16 > n.icap) { if (n.imat) gl.deleteBuffer(n.imat); n.imat = instBuf(a, true); n.icap = a.length / 16; if (n.vao) { gl.deleteVertexArray(n.vao); n.vao = null; } } else { gl.bindBuffer(gl.ARRAY_BUFFER, n.imat); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, (c ?? a.length / 16) * 16); }
      n.count = c ?? a.length / 16; if (data) n.setData(data); if (!o.bounds) n.bounds = n.count < 3000 ? instBounds(n.geo, a, n.count) : [0, 0, 0, 1e6]; return n; };
    n.setData = (a, c) => { gl.bindVertexArray(null); if (!n.idata) { n.idata = instBuf(a, true); if (n.vao) { gl.deleteVertexArray(n.vao); n.vao = null; } } else { gl.bindBuffer(gl.ARRAY_BUFFER, n.idata); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, c ? c * 4 : a.length); } return n; };
    return n;
  }
  function instBounds(g, a, c) { const lo = [1e9, 1e9, 1e9], up = [-1e9, -1e9, -1e9], s = g.sphere; for (let i = 0; i < c; i++) { const k = i * 16, sc = Math.sqrt(Math.max(a[k] ** 2 + a[k + 1] ** 2 + a[k + 2] ** 2, a[k + 4] ** 2 + a[k + 5] ** 2 + a[k + 6] ** 2, a[k + 8] ** 2 + a[k + 9] ** 2 + a[k + 10] ** 2)), r = s[3] * sc; for (let j = 0; j < 3; j++) { const v = a[k + j] * s[0] + a[k + 4 + j] * s[1] + a[k + 8 + j] * s[2] + a[k + 12 + j]; if (v - r < lo[j]) lo[j] = v - r; if (v + r > up[j]) up[j] = v + r; } } return c ? [(lo[0] + up[0]) / 2, (lo[1] + up[1]) / 2, (lo[2] + up[2]) / 2, Math.hypot(up[0] - lo[0], up[1] - lo[1], up[2] - lo[2]) / 2] : [0, 0, 0, 0]; }

  const scene = group();
  const lists = { op: [], tr: [] };
  let frameNo = 0;
  function walk(n, force, vis) {
    const moved = n.dirty || force; vis = vis && n.visible;
    if (n.moved > 0 && !moved) { n.prev.set(n.world); n.moved--; }
    if (moved) { n.prev.set(n.world); if (n.dirty) { if (n._m) n.local.set(n._m); else trs(n.local, n.pos, n.rot, n.scale); n.dirty = false; } if (n.parent) mulM(n.world, n.parent.world, n.local); else n.world.set(n.local); if (n.stamp < 0) n.prev.set(n.world); n.stamp = frameNo; n.moved = 1; n.ws = null; }
    if (!vis && !moved) return;
    if (n.isObj && vis && n.mat && (n.imat ? n.count > 0 : true)) (n.mat.blend === 'opaque' ? lists.op : lists.tr).push(n);
    for (let i = 0; i < n.children.length; i++) walk(n.children[i], moved, vis);
  }
  function sphereOf(o) { if (o.ws && o._b === o.bounds) return o.ws; const s = o.bounds || o.geo.sphere, w = o.world, r = Math.sqrt(Math.max(w[0] ** 2 + w[1] ** 2 + w[2] ** 2, w[4] ** 2 + w[5] ** 2 + w[6] ** 2, w[8] ** 2 + w[9] ** 2 + w[10] ** 2)); o._b = o.bounds; o.ws = o.ws || [0, 0, 0, 0]; o.ws[0] = w[0] * s[0] + w[4] * s[1] + w[8] * s[2] + w[12]; o.ws[1] = w[1] * s[0] + w[5] * s[1] + w[9] * s[2] + w[13]; o.ws[2] = w[2] * s[0] + w[6] * s[1] + w[10] * s[2] + w[14]; o.ws[3] = s[3] * r; return o.ws; }
  const planes = new Float32Array(24);
  function setPlanes(m) { for (let i = 0; i < 3; i++) for (let s = 0; s < 2; s++) { const k = (i * 2 + s) * 4, g = s ? -1 : 1, a = m[3] + g * m[i], b = m[7] + g * m[4 + i], c = m[11] + g * m[8 + i], d = m[15] + g * m[12 + i], l = Math.hypot(a, b, c) || 1; planes[k] = a / l; planes[k + 1] = b / l; planes[k + 2] = c / l; planes[k + 3] = d / l; } }
  const inside = (s) => { for (let i = 0; i < 24; i += 4) if (planes[i] * s[0] + planes[i + 1] * s[1] + planes[i + 2] * s[2] + planes[i + 3] < -s[3]) return false; return true; };

  // ---- destinos de dibujo ----
  function rt(w, h, fmt, o = {}) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); const f = o.near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const r = { tex: t, tg: gl.TEXTURE_2D, w, h }; if (!o.depth) r.fbo = fbo([r]); return r; }
  function fbo(cols, depth) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.tex, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0); gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) console.error('[motor] framebuffer incompleto', s.toString(16)); return f; }
  const H = gl.RGBA16F; let R = null, B = null;
  const freeRT = (o) => { if (!o) return; const seen = new Set(); const go = (x) => { if (!x || seen.has(x)) return; seen.add(x); if (Array.isArray(x)) return x.forEach(go); if (x instanceof WebGLFramebuffer) return gl.deleteFramebuffer(x); if (x.tex) { gl.deleteTexture(x.tex); if (x.fbo) gl.deleteFramebuffer(x.fbo); } }; Object.values(o).forEach(go); };
  function allocIn(w, h) { freeRT(R); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); R = { w, h, col: rt(w, h, H), vel: rt(w, h, gl.RG16F, { near: 1 }), dep: rt(w, h, gl.DEPTH_COMPONENT24, { near: 1, depth: 1 }), fog: rt(w, h, H), z: rt(hw, hh, gl.R32F, { near: 1 }) }; if (hi) { R.ao = rt(hw, hh, gl.R8); R.ao2 = rt(hw, hh, gl.R8); } R.main = fbo([R.col, R.vel], R.dep); R.trans = fbo([R.fog], R.dep); stats.w = w; stats.h = h; }
  function allocOut(w, h) { freeRT(B); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); B = { w, h, h0: rt(w, h, H), h1: rt(w, h, H), mb: rt(w, h, H), dof: rt(hw, hh, H), dp: rt(hw, hh, H), dn: [], up: [] }; let a = hw, b = hh; for (let i = 0; i < 6 && Math.min(a, b) >= 6; i++) { B.dn.push(rt(a, b, H)); if (i) B.up.push(rt(B.dn[i - 1].w, B.dn[i - 1].h, H)); a = Math.ceil(a / 2); b = Math.ceil(b / 2); } const s = B.dn[1]; B.s0 = rt(s.w, s.h, H); B.s1 = rt(s.w, s.h, H); stats.ow = w; stats.oh = h; histOk = false; }
  let histOk = false, flip = 0; const jit = [0, 0];

  // sombras: 4 capas de un array de profundidad
  const SN = opts.shadow || (hi ? 2048 : 1024), sh = { tex: gl.createTexture(), fbo: [], tg: gl.TEXTURE_2D_ARRAY };
  gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D_ARRAY, sh.tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, SN, SN, 4); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  for (let i = 0; i < 4; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, sh.tex, 0, i); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); sh.fbo.push(f); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); }
  const smp = (cmp) => { const s = gl.createSampler(); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.samplerParameteri(s, p, gl.CLAMP_TO_EDGE); const f = cmp ? gl.LINEAR : gl.NEAREST; gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f); if (cmp) { gl.samplerParameteri(s, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(s, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return s; };
  const S0 = smp(true), S1 = smp(false);

  const conSombras = (on) => { gl.bindSampler(0, on ? S0 : null); gl.bindSampler(1, on ? S1 : null); if (on) for (const u of [gl.TEXTURE0, gl.TEXTURE1]) { gl.activeTexture(u); gl.bindTexture(gl.TEXTURE_2D_ARRAY, sh.tex); } };

  // ---- entorno ----
  const cube = (n, mips) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, mips, H, n, n); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return { tex: t, tg: gl.TEXTURE_CUBE_MAP, n, mips }; };
  const EN = 128, EM = 6, srcCube = cube(EN, 8), cubeFbo = gl.createFramebuffer(), envs = new Map();
  const face = (c, f, l) => { gl.bindFramebuffer(gl.FRAMEBUFFER, cubeFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, c.tex, l); gl.viewport(0, 0, c.n >> l, c.n >> l); };
  const FS = (src, defs = '') => { let p = null; return () => (p ||= program(G.HEAD + G.FSV, G.HEAD + defs + src, 'post')); };
  const P = { sky: FS(G.ENVSKY), pre: FS(G.PREFILTER), linz: FS(G.LINZ, '#define DS 2\n'), ao: FS(G.AO), aob: FS(G.AOBLUR), fog: FS(G.FOG), taa: FS(G.TAA), dof: FS(G.DOF, `#define DOFN ${hi ? 40 : 22}\n`), mb: FS(G.MBLUR, `#define MBN ${hi ? 12 : 7}\n`), down: FS(G.DOWN), up: FS(G.UP), streak: FS(G.STREAK), final: FS(G.FINAL),
    aoR: FS(G.AO, '#define REBOTE\n'), fogF: FS(G.FOG, '#define FINO\n'), finalP: FS(G.FINAL, '#define PELICULA\n') };
  function full(p, dst, w, h, U) { const g = p(); if (!use(g)) return false; if (dst !== undefined) gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.viewport(0, 0, w, h); for (const k in U) setU(g, k, U[k]); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); return true; }
  const raster = (depth, cull) => { gl[depth ? 'enable' : 'disable'](gl.DEPTH_TEST); gl[cull ? 'enable' : 'disable'](gl.CULL_FACE); gl.disable(gl.BLEND); };
  function filterEnv() {
    raster(false, false); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, srcCube.tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    const e = { env: cube(EN, EM), irr: cube(16, 1), spec: 1, diff: 1 };
    for (let l = 0; l < EM; l++) for (let f = 0; f < 6; f++) { face(e.env, f, l); full(P.pre, undefined, EN >> l, EN >> l, { uE: srcCube, uFace: FACES[f], uR: l / (EM - 1), uSize: EN }); }
    for (let f = 0; f < 6; f++) { face(e.irr, f, 0); full(P.pre, undefined, 16, 16, { uE: srcCube, uFace: FACES[f], uR: 2, uSize: EN }); }
    return e;
  }
  function presetEnv(kind) { if (envs.has(kind)) return envs.get(kind); raster(false, false); for (let f = 0; f < 6; f++) { face(srcCube, f, 0); full(P.sky, undefined, EN, EN, { uFace: FACES[f], uKind: { night: 0, stadium: 1, studio: 2 }[kind] ?? 0 }); } const e = filterEnv(); envs.set(kind, e); return e; }
  let capDepth = null;
  // fotografía el entorno real de la escena desde un punto, para reflejos y luz ambiente
  function captureEnv(pos, name = 'captura') {
    const c0 = E.cam, old = E.env, keep = [...lists.op], keepT = [...lists.tr]; if (!E.env) E.env = presetEnv('night');
    if (!capDepth) { capDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, capDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, EN, EN); }
    const v = m4(), p = persp(m4(), Math.PI / 2, 1, .3, 3000), L = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], U = [[0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, -1, 0]];
    collect(); prepLights(); E._capture = true; conSombras(true);
    for (let f = 0; f < 6; f++) {
      lookAt(v, pos, [pos[0] + L[f][0], pos[1] + L[f][1], pos[2] + L[f][2]], 0, U[f]); mulM(VP, p, v); VPn.set(VP); VPp.set(VP); camPos[0] = pos[0]; camPos[1] = pos[1]; camPos[2] = pos[2]; setPlanes(VP); newPass();
      gl.bindFramebuffer(gl.FRAMEBUFFER, cubeFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, srcCube.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, capDepth); gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, EN, EN); gl.depthMask(true); gl.clearColor(...E.clear, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); raster(true, true); drawList(lists.op, false, [EN, EN]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, cubeFbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    E._capture = false; conSombras(false); const e = filterEnv(); const o = envs.get(name); if (o) { gl.deleteTexture(o.env.tex); gl.deleteTexture(o.irr.tex); } envs.set(name, e); E.env = old || e; lists.op = keep; lists.tr = keepT; histOk = false; return e;
  }

  // ---- luces ----
  const NS = 8, NP = 8, LU = { uSP: new Float32Array(32), uSD: new Float32Array(32), uSC: new Float32Array(32), uSR: new Float32Array(16), uNS: 0, uSM: new Float32Array(64), uSF: new Float32Array(16), uPP: new Float32Array(32), uPC: new Float32Array(32), uNP: 0, uGP: new Float32Array(24), uGC: new Float32Array(24), uNG: 0, uEnvI: new Float32Array(3), uAmb: [0, 0, 0], uFogC: new Float32Array(4), uFogP: new Float32Array(4) };
  const SV = [0, 1, 2, 3].map(() => m4()), tmp = m4(), tmp2 = m4(); let shadowed = [];
  function prepLights() {
    // focos: {pos, target, color:[r,g,b] (irradiancia a 100 m), angle (grados, semiángulo), soft:0..1, size (m), shadow, on:0..1}
    const L = E.lights.filter((l) => l && (l.on ?? 1) > .002).slice(0, NS); shadowed = []; let si = 0;
    L.forEach((l, i) => {
      const dx = l.target[0] - l.pos[0], dy = l.target[1] - l.pos[1], dz = l.target[2] - l.pos[2], d = Math.hypot(dx, dy, dz) || 1, k = l.on ?? 1, a = (l.angle ?? 35) * Math.PI / 180, sf = l.soft ?? .35, fr = l.focus || E.shadowFocus; let s = -1;
      if (l.shadow && si < (hi ? 4 : 2) && E.shadows) {
        s = si++; const fx = fr.c[0] - l.pos[0], fy = fr.c[1] - l.pos[1], fz = fr.c[2] - l.pos[2], fd = Math.hypot(fx, fy, fz) || 1, r = fr.r, half = Math.min(Math.asin(Math.min(.95, r / fd)) * 1.03, 1.2), n = Math.max(fd - r * (l.reach ?? 1.8), fd * .2, .05), f = fd + r * 1.6;
        lookAt(tmp, l.pos, fr.c, 0, Math.abs(fy / fd) > .98 ? [0, 0, 1] : [0, 1, 0]); persp(tmp2, half * 2, 1, n, f); mulM(SV[s], tmp2, tmp); LU.uSM.set(SV[s], s * 16); LU.uSF.set([fr.c[0], fr.c[1], fr.c[2], r], s * 4); shadowed.push({ s, l });
        LU.uSR[i * 2 + 1] = (l.size ?? 3) / fd * SN / (2 * r) / (f * n / ((f - n) * fd * fd));
      }
      LU.uSP.set([l.pos[0], l.pos[1], l.pos[2], s], i * 4); LU.uSD.set([dx / d, dy / d, dz / d, Math.cos(a)], i * 4); LU.uSC.set([l.color[0] * k, l.color[1] * k, l.color[2] * k, Math.cos(a * (1 - sf)) + 1e-4], i * 4); LU.uSR[i * 2] = l.size ?? 3;
    });
    LU.uNS = L.length;
    // puntuales: {pos, color, radius, soft}
    const cp = E.cam.pos, Q = E.points.filter((l) => l && (l.on ?? 1) > .002); if (Q.length > NP) Q.sort((a, b) => dist2(a.pos, cp) / (a.radius ** 2) - dist2(b.pos, cp) / (b.radius ** 2));
    LU.uNP = Math.min(NP, Q.length); for (let i = 0; i < LU.uNP; i++) { const l = Q[i], k = l.on ?? 1; LU.uPP.set([...l.pos, l.radius ?? 20], i * 4); LU.uPC.set([l.color[0] * k, l.color[1] * k, l.color[2] * k, l.soft ?? .05], i * 4); }
    // halos en la niebla: {pos, color, radius}
    const Z = E.halos.filter((l) => l && (l.on ?? 1) > .002).slice(0, 6); LU.uNG = Z.length; Z.forEach((l, i) => { const k = l.on ?? 1; LU.uGP.set([...l.pos, l.radius ?? 2], i * 4); LU.uGC.set([l.color[0] * k, l.color[1] * k, l.color[2] * k, 0], i * 4); });
    const e = E.env; LU.uEnvI[0] = (E.envSpec ?? 1) * e.spec; LU.uEnvI[1] = (E.envDiff ?? 1) * e.diff; LU.uEnvI[2] = EM - 1; LU.uAmb = E.ambient; const f = E.fog; LU.uFogC.set([...f.color, 0]); LU.uFogP.set([f.density, f.falloff, f.base, 0]);
  }
  const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

  // ---- dibujado ----
  const VP = m4(), VPn = m4(), VPp = m4(), V = m4(), PR = m4(), IVP = m4(), camPos = new Float32Array(3), solW = new Float32Array(4), res4 = new Float32Array(4), prevVP = m4(); let passId = 0, tNow = 0, tPrev = 0;
  const newPass = () => { passId++; };
  function globals(p, depth, wh) {
    p.pass = passId; setU(p, 'uVP', VP); setU(p, 'uVPn', VPn); setU(p, 'uVPp', VPp); setU(p, 'uTimeC', tNow); setU(p, 'uTimeP', tPrev); setU(p, 'uCam', camPos); setU(p, 'uFrame', frameNo % 64);
    if (depth) return; res4[0] = wh[0]; res4[1] = wh[1]; res4[2] = 1 / wh[0]; res4[3] = 1 / wh[1]; setU(p, 'uRes', res4);
    if (p.u.uSP || p.u.uFogP || p.u.uEnv) { for (const k in LU) if (p.u[k]) setU(p, k, LU[k]); if (p.u.uEnv) setU(p, 'uEnv', E.env.env); if (p.u.uIrr) setU(p, 'uIrr', E.env.irr); if (p.u.uShadow) setU(p, 'uShadow', sh); if (p.u.uShadowD) setU(p, 'uShadowD', sh); }
    if (p.u.uLinZ) setU(p, 'uLinZ', E._capture || !R ? white : R.z);
    for (const k in E.uniforms) if (p.u[k]) setU(p, k, E.uniforms[k]);
  }
  const pbr = new Float32Array(4), col4 = new Float32Array(4); let cullOn = null;
  function drawOne(o, depth, wh) {
    const m = o.mat, p = variant(m, o, depth); if (!use(p)) return; if (p.pass !== passId) { globals(p, depth, wh); p.mat = null; }
    if (p.mat !== m || m.live) {
      p.mat = m; pbr[0] = m.roughness; pbr[1] = m.metalness; pbr[2] = m.normalScale; pbr[3] = m.alphaTest; col4[0] = m.color[0]; col4[1] = m.color[1]; col4[2] = m.color[2]; col4[3] = m.opacity ?? 1; setU(p, 'uColor', col4); setU(p, 'uPBR', pbr); setU(p, 'uEmis', m.emissive);
      if (p.u.uMap) setU(p, 'uMap', m.map || white); if (p.u.uNormalMap) setU(p, 'uNormalMap', m.normalMap || flat); if (p.u.uOrm) setU(p, 'uOrm', m.orm || white); if (p.u.uEmisMap) setU(p, 'uEmisMap', m.emissiveMap || white);
      for (const k in m.u) if (p.u[k]) setU(p, k, m.u[k] ?? (p.u[k].unit >= 0 ? white : 0));
    }
    if (o.skin) setU(p, 'uBones', o.skin); setU(p, 'uModel', o.world); if (!depth) setU(p, 'uModelP', o.prev);
    if (o.u) for (const k in o.u) if (p.u[k]) { setU(p, k, o.u[k]); p.mat = null; }
    const c = m.side === 'double' || (depth && !m.solid) ? 0 : m.side === 'back' ? 2 : 1; if (c !== cullOn) { cullOn = c; if (!c) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(c === 2 ? gl.FRONT : gl.BACK); } }
    if (!o.vao) o.vao = makeVAO(o); gl.bindVertexArray(o.vao); const g = o.geo, n = o.imat ? o.count : 1, cnt = o.range ? o.range[1] : g.count, off = o.range ? o.range[0] : 0;
    if (g.ib) { const b = off * (g.it === gl.UNSIGNED_INT ? 4 : 2); if (o.imat) gl.drawElementsInstanced(gl.TRIANGLES, cnt, g.it, b, n); else gl.drawElements(gl.TRIANGLES, cnt, g.it, b); } else if (o.imat) gl.drawArraysInstanced(gl.TRIANGLES, off, cnt, n); else gl.drawArrays(gl.TRIANGLES, off, cnt);
    if (depth) stats.shadowDraws++; else stats.draws++; stats.tris += cnt / 3 * n;
  }
  function drawList(L, depth, wh) { cullOn = null; for (let i = 0; i < L.length; i++) { const o = L[i]; if (depth && (o.mat.cast === false || o.cast === false)) continue; if (o.cull && !inside(sphereOf(o))) continue; drawOne(o, depth, wh); } }
  function collect() { lists.op.length = 0; lists.tr.length = 0; walk(scene, false, true); lists.op.sort((a, b) => a.order - b.order || a.mat.id - b.mat.id); }

  const E = {
    gl, canvas, stats, hi, quality: q, geo, tex, mat, obj, group, scene, errors: [], uniforms: {}, program,
    cam: { pos: [0, 2, 10], target: [0, 1, 0], fov: 40, roll: 0, near: .1, far: 4000, focus: 0, aperture: 0, up: [0, 1, 0] },
    lights: [], points: [], halos: [], ambient: [0, 0, 0], envSpec: 1, envDiff: 1, env: null, shadows: true, shadowFocus: { c: [0, 1, 8], r: 14 },
    fog: { color: [.02, .025, .035], density: .0012, falloff: .02, base: 0 }, clear: [.004, .006, .012],
    post: { exposure: 1, bloom: .05, streak: .12, vignette: .4, grain: .02, ca: .006, sharpen: .35, tint: [1, 1, 1], lift: [0, 0, 0], contrast: .12, sat: 1.06, black: 0, bar: 0, flash: [1, 1, 1, 0], shutter: .5, ao: 1, aoRadius: .9,
      // lo que sigue está apagado salvo que una escena lo pida: contacto [alcance m, fuerza] · rebote 0–1 (color que se pasan las cosas cercanas) · aoSombra 0–1 (la oclusión no ensucia lo que da el sol) · pelicula (revelado AgX en vez de ACES; contraste y saturación cambian de escala)
      contacto: [0, 0], rebote: 0, aoSombra: 0, pelicula: 0,
      // último pase sobre la imagen ya revelada, hecho con E.filtro(glsl): dibujo, ondas, tramas… (ejemplo: sagrada/jojo.js)
      filtro: null },
    scale: opts.scale ?? 1, blend: .1,
    // montaje por adelantado (previa.js): turno() espera a que se pueda trabajar sin estorbar; poco: los programas se piden de dos en dos y no todos de golpe
    turno: opts.turno || (async () => {}), poco: !!opts.turno,
    // para ir intercalando en un montaje largo: por adelantado, cada 8 ms de faena suelta el hilo y espera turno; el resto de las veces no hace nada
    respira: async () => { if (!E.poco || performance.now() - relevo < 8) return; await E.turno(); relevo = performance.now(); },
    time: 0, viewProj: VPn, view: V, proj: PR,
  };
  E.presetEnv = presetEnv; E.captureEnv = captureEnv; E.envs = envs; E.white = white;
  E.setEnv = (e) => { E.env = typeof e === 'string' ? envs.get(e) || presetEnv(e) : e; };
  let W = 0, Hh = 0;
  E.resize = (w = canvas.clientWidth || 1280, h = canvas.clientHeight || 720, dpr = Math.min(globalThis.devicePixelRatio || 1, 2)) => {
    const mx = opts.maxPixels || (hi ? 2560 * 1440 : 1600 * 900), a = w * dpr * h * dpr, k = Math.min(1, Math.sqrt(mx / Math.max(1, a))) * dpr; W = Math.max(16, Math.round(w * k)); Hh = Math.max(16, Math.round(h * k));
    if (canvas.width !== W || canvas.height !== Hh) { canvas.width = W; canvas.height = Hh; } if (!B || B.w !== W || B.h !== Hh) allocOut(W, Hh); fit();
  };
  const fit = () => { const w = Math.max(16, Math.round(W * E.scale)), h = Math.max(16, Math.round(Hh * E.scale)); if (!R || R.w !== w || R.h !== h) allocIn(w, h); };
  E.cortes = 0; E.cut = () => { histOk = false; E.cortes++; };      // corte de plano: olvida la historia temporal
  E.setScale = (s) => { E.scale = clamp(s, .4, 1); if (B) fit(); };
  // último recurso en equipos muy justos: menos píxeles también en la salida
  E.recorta = (k) => { opts.maxPixels = Math.max(854 * 480, W * Hh * k); E.resize(); };

  function drawScene(t, tp, jx, jy, still) {
    const c = E.cam; jit[0] = jx; jit[1] = jy; fit(); frameNo++; stats.draws = stats.tris = stats.shadowDraws = 0; tNow = t; tPrev = tp; if (!E.env) E.env = presetEnv('night');
    lookAt(V, c.pos, c.target, c.roll || 0, c.up || [0, 1, 0]); persp(PR, c.fov * Math.PI / 180, R.w / R.h, c.near, c.far); mulM(VPn, PR, V); if (!histOk && !still) prevVP.set(VPn); VPp.set(prevVP);
    if (c.shift) { PR[8] = c.shift[0]; PR[9] = c.shift[1]; mulM(VPn, PR, V); }
    PR[8] -= 2 * jx / R.w; PR[9] -= 2 * jy / R.h; mulM(VP, PR, V); invert(IVP, VP); camPos.set(c.pos); PR[8] += 2 * jx / R.w; PR[9] += 2 * jy / R.h;
    collect(); prepLights(); gl.bindVertexArray(null);
    // sombras
    if (shadowed.length && still !== 2) { const keep = m4(); keep.set(VP); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); raster(true, true); gl.depthMask(true); for (const { s } of shadowed) { gl.bindFramebuffer(gl.FRAMEBUFFER, sh.fbo[s]); gl.viewport(0, 0, SN, SN); gl.clear(gl.DEPTH_BUFFER_BIT); VP.set(SV[s]); setPlanes(VP); newPass(); drawList(lists.op, true); } gl.disable(gl.POLYGON_OFFSET_FILL); VP.set(keep); }
    conSombras(true);
    // opacos
    setPlanes(VPn); newPass(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.main); gl.viewport(0, 0, R.w, R.h); gl.depthMask(true); gl.clearBufferfv(gl.COLOR, 0, [...E.clear, 1]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]); raster(true, true); drawList(lists.op, false, [R.w, R.h]);
    conSombras(false);
    // profundidad lineal, oclusión y niebla
    raster(false, false); const po = E.post, ty = Math.tan(c.fov * Math.PI / 360), tx = ty * R.w / R.h, dep = { ...R.dep, tg: gl.TEXTURE_2D };
    full(P.linz, R.z.fbo, R.z.w, R.z.h, { uDepth: dep, uNF: [c.near, c.far] });
    const ao = hi && po.ao > 0, fino = hi && (po.rebote > 0 || po.contacto[1] > 0 || po.aoSombra > 0), A1 = fino ? (R.gi ||= rt(R.z.w, R.z.h, H)) : R.ao, A2 = fino ? (R.gi2 ||= rt(R.z.w, R.z.h, H)) : R.ao2; if (ao || fino) { full(fino ? P.aoR : P.ao, A1.fbo, A1.w, A1.h, { uC: R.col, uZ: R.z, uProj: [tx, ty, 0, 0], uFrame: frameNo % 64, uAOP: [po.aoRadius, 1.5] }); full(P.aob, A2.fbo, A2.w, A2.h, { uA: A1, uZ: R.z }); }
    const sl = shadowed[0]?.l; if (fino) { solW[3] = sl ? po.contacto[1] : 0; if (sl) { const x = sl.pos[0] - sl.target[0], y = sl.pos[1] - sl.target[1], z = sl.pos[2] - sl.target[2], d = Math.hypot(x, y, z) || 1; solW[0] = x / d; solW[1] = y / d; solW[2] = z / d; } }
    full(fino ? P.fogF : P.fog, R.fog.fbo, R.w, R.h, { uZ: R.z, uVPc: VP, uSolW: solW, uFino: [po.contacto[0], po.rebote, po.aoSombra], uFrame: frameNo % 64, uC: R.col, uDepth: dep, uAOt: ao || fino ? A2 : white, uIVP: IVP, uCam: camPos, uFogC: LU.uFogC, uFogP: LU.uFogP, uGP: LU.uGP, uGC: LU.uGC, uNG: LU.uNG, uAOK: ao ? po.ao : 0, uFar: c.far });
    // transparencias
    if (lists.tr.length) {
      for (const o of lists.tr) { const s = sphereOf(o); o.vz = o.order * 1e7 - dist2(s, c.pos) ** .5; } lists.tr.sort((a, b) => a.vz - b.vz);
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.trans); gl.viewport(0, 0, R.w, R.h); raster(true, true); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); newPass(); cullOn = null; conSombras(true);
      for (const o of lists.tr) { if (o.cull && !inside(o.ws)) continue; gl.depthMask(!!o.mat.depthWrite); if (o.mat.depthTest === false) gl.disable(gl.DEPTH_TEST); drawOne(o, false, [R.w, R.h]); if (o.mat.depthTest === false) gl.enable(gl.DEPTH_TEST); }
      gl.depthMask(true); gl.disable(gl.BLEND); conSombras(false);
    }
    raster(false, false); return dep;
  }
  function develop(src, still) {
    const po = E.post, c = E.cam; let img = src; const dof = c.focus > 0 && c.aperture > 0, sh_ = still ? 0 : po.shutter; const mxp = Math.max(3, B.dof.h * .022), uD = [c.focus || 1, dof ? c.aperture * B.dof.h * .5 : 0, mxp, 1];
    if (dof) full(P.down, B.dp.fbo, B.dp.w, B.dp.h, { uC: src, uPx: [.5 / B.w, .5 / B.h], uFirst: 0 }); if (dof) full(P.dof, B.dof.fbo, B.dof.w, B.dof.h, { uC: B.dp, uZ: R.z, uD, uPx: [1 / B.dof.w, 1 / B.dof.h] });
    if (dof || sh_ > 0) { full(P.mb, B.mb.fbo, B.w, B.h, { uC: src, uV: R.vel, uDf: dof ? B.dof : white, uZ: R.z, uD, uShut: sh_, uUseD: dof ? 1 : 0, uFrame: frameNo % 64, uOut: [B.w, B.h] }); img = B.mb; }
    let s = img; B.dn.forEach((d, i) => { full(P.down, d.fbo, d.w, d.h, { uC: s, uPx: [1 / s.w, 1 / s.h], uFirst: i ? 0 : 1 }); s = d; });
    for (let i = B.dn.length - 1; i > 0; i--) { const u = B.up[i - 1]; full(P.up, u.fbo, u.w, u.h, { uC: s, uP: B.dn[i - 1], uPx: [1 / s.w, 1 / s.h], uK: 1 }); s = u; }
    const nb = B.dn.length; let st = B.dn[1]; if (po.streak > 0) [[1.5, 6], [5, 0], [14, 0]].forEach(([k, th], i) => { const d = i % 2 ? B.s1 : B.s0; full(P.streak, d.fbo, d.w, d.h, { uC: st, uStep: k, uTh: th, uPx: [1 / d.w, 1 / d.h] }); st = d; });
    // el bloom suma niveles: se normaliza al número de ellos
    const fi = po.filtro, fp = fi && fi.programa(); if (fp && !fp.u) { fp.init(); cur = null; } const hay = fp && !fp.bad; if (hay) B.fi ||= rt(W, Hh, gl.RGBA8);
    full(po.pelicula ? P.finalP : P.final, hay ? B.fi.fbo : null, W, Hh, { uC: img, uB: s, uS: st, uG: [po.exposure, po.bloom, po.vignette, po.grain], uG2: [po.ca, po.black, po.sharpen, po.streak * (po.streak > 0 ? 1 : 0)], uTint: po.tint, uLift: po.lift, uGS: [po.contrast, po.sat], uFrame: still ? 3 : frameNo % 1024, uOut: [W, Hh], uFlash: po.flash, uBar: po.bar, uBN: 1 / nb });
    if (!hay) return;
    // con `lienzo`, el filtro pinta sobre lo que él mismo dejó en fotogramas anteriores (discard conserva): así se quedan quietas las viñetas ya dibujadas
    const li = fi.lienzo ? (B.li ||= rt(W, Hh, gl.RGBA8)) : null; if (li && fi.borra) { gl.bindFramebuffer(gl.FRAMEBUFFER, li.fbo); gl.clearColor(...fi.borra, 1); gl.clear(gl.COLOR_BUFFER_BIT); fi.borra = null; }
    full(fi.programa, li ? li.fbo : null, W, Hh, { ...fi.u, uImg: B.fi, uDepth: { ...R.dep, tg: gl.TEXTURE_2D }, uNF: [c.near, c.far], uIVP: IVP, uCam: camPos, uJit: [jit[0] / R.w, jit[1] / R.h], uOut: [W, Hh], uT: tNow });
    if (li) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, li.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  }
  // Pase final propio de una escena. glsl: cuerpo de fragment con `in vec2 uv` y `out vec4 o`; declara los que use de uImg (imagen revelada), uDepth, uNF, uIVP, uCam, uJit, uOut, uT y los suyos, que van en .u
  // Se enciende poniéndolo en E.post.filtro. `await E.compile([f.programa()])` lo prepara por adelantado
  E.filtro = (glsl, u = {}) => ({ u, lienzo: false, borra: null, programa: FS('in vec2 uv; layout(location=0) out vec4 o;\n' + glsl) });
  let last = -1;
  E.frame = (t) => {
    if (dead) return; if (!B) E.resize(); if (last < 0 || t < last || t - last > .25) last = t - 1 / 60; const i = frameNo % 16 + 1, jx = halton(i, 2) - .5, jy = halton(i, 3) - .5; E.time = t;
    const dep = drawScene(t, last, jx, jy, 0), dst = flip ? B.h0 : B.h1, his = flip ? B.h1 : B.h0; flip ^= 1;
    full(P.taa, dst.fbo, B.w, B.h, { uC: R.fog, uV: R.vel, uDepth: dep, uH: his, uJit: [jx, jy], uIn: [R.w, R.h], uOut: [B.w, B.h], uBlend: histOk ? E.blend : 1 }); histOk = true; prevVP.set(VPn); develop(dst, false); last = t;
  };
  // foto fija: acumula n muestras con el tiempo congelado
  E.still = (t, n = 8) => {
    if (!B) E.resize(); last = t; let dst; E.time = t; prevVP.set(VPn);
    for (let k = 0; k < n; k++) { const jx = halton(k + 1, 2) - .5, jy = halton(k + 1, 3) - .5; const dep = drawScene(t, t, jx, jy, k ? 2 : 1), his = flip ? B.h1 : B.h0; dst = flip ? B.h0 : B.h1; flip ^= 1; full(P.taa, dst.fbo, B.w, B.h, { uC: R.fog, uV: R.vel, uDepth: dep, uH: his, uJit: [jx, jy], uIn: [R.w, R.h], uOut: [B.w, B.h], uBlend: k ? -1 / (k + 1) : 1 }); prevVP.set(VPn); }
    histOk = true; develop(dst, true); gl.finish();
  };
  // copia del último fotograma (lineal, sin revelar) como textura: sirve para romper la pantalla en trozos. La misma copia se reutiliza en cada llamada
  let copiaRT = null; E.copiaPantalla = () => { if (dead || !B) return null; const s = flip ? B.h1 : B.h0; if (!copiaRT || copiaRT.w !== B.w || copiaRT.h !== B.h) { if (copiaRT) { gl.deleteTexture(copiaRT.tex); gl.deleteFramebuffer(copiaRT.fbo); } copiaRT = Object.assign(rt(B.w, B.h, H), { isTex: true }); } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copiaRT.fbo); gl.blitFramebuffer(0, 0, B.w, B.h, 0, 0, B.w, B.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return copiaRT; };
  // compila por adelantado todo lo que cuelga de la escena (en paralelo si el navegador sabe)
  // vistos: solo lo que ahora mismo está visible (para compilar primero lo de los primeros planos)
  E.programas = (root = scene, { vistos = false } = {}) => {
    const L = []; const go = (n) => { if (vistos && !n.visible) return; if (n.isObj && n.mat) { L.push(variant(n.mat, n, false)); if (n.mat.blend === 'opaque' && n.mat.cast !== false) L.push(variant(n.mat, n, true)); } n.children.forEach(go); }; go(root); for (const k in P) if (k !== 'sky' && k !== 'pre' && (E.post.pelicula || !['aoR', 'fogF', 'finalP'].includes(k))) L.push(P[k]()); return [...new Set(L)];
  };
  E.compile = async (root = scene) => {
    await subiendo;
    if (E.poco && !Array.isArray(root)) { await E.compilaPoco(root, 2, () => E.poco); await E.turno(); if (dead) return; }      // montando por adelantado: sin prisa y sin ráfagas
    const L = Array.isArray(root) ? root : E.programas(root), t0 = performance.now(); if (PAR) while (!dead && L.some((p) => !p.u && !p.ready()) && performance.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 16)); let n = 0; for (const p of L) { if (dead) return; if (!p.u) { p.init(); cur = null; if (++n % (E.poco ? 2 : 12) === 0) { await new Promise((r) => setTimeout(r)); await E.turno(false); } } } gl.useProgram(null); cur = null;
  };
  // Lo mismo sin tirones, con la película en marcha: pide un par de programas por fotograma y remata cada uno cuando el navegador lo tiene listo
  E.compilaPoco = async (root = scene, porFoto = 2, sigue = () => true) => {
    const obs = [], cola = new Set(), foto = () => new Promise((r) => { const id = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(id); r(); }); }); const anda = (o) => { if (o.isObj && o.mat) obs.push(o); o.children.forEach(anda); }; await subiendo; anda(root); let n = 0;
    const pide = (p) => { if (cola.has(p)) return; cola.add(p); if (!p.u) n++; };
    for (const o of obs) { if (dead || !sigue()) return; if (!n) await E.turno(false); pide(variant(o.mat, o, false)); if (o.mat.blend === 'opaque' && o.mat.cast !== false) pide(variant(o.mat, o, true)); if (n >= porFoto) { n = 0; await foto(); } }
    const t0 = performance.now(); let faltan = [...cola].filter((p) => !p.u);
    while (faltan.length && !dead) { const p = faltan.find((x) => !PAR || x.ready() || performance.now() - t0 > 30000); if (p) { if (!p.u) { p.init(); cur = null; } } await foto(); await E.turno(false); if (dead || !sigue()) return; faltan = faltan.filter((x) => !x.u); }
  };
  // Estreno sin parón. Compilar no basta: la tarjeta remata cada material la primera vez que lo dibuja, según destino, mezcla y vértices, y entonces sube geometría y texturas.
  // Dibuja una vez cada objeto de root, visible o no, en un píxel de los mismos destinos que usa el fotograma: color, sombras, transparencias y captura de entorno. Al lienzo no llega nada.
  // Va por lotes con la película en marcha, con pocos estrenos en cada uno (`nuevos`, y lo ya estrenado casi no cuesta). Una valla dice cuándo ha acabado la tarjeta: si se alarga, el siguiente lote es más pequeño.
  // A los `tope` ms lo deja como esté.
  // `root` puede ser una lista: se estrena en ese orden. `visto` guarda lo ya estrenado, para seguir en otra llamada sin repetirlo.
  E.calienta = async (root, { tope = 8000, nuevos = 2, lote = 16, visto = new Map() } = {}) => {
    const foto = () => new Promise((r) => { const id = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(id); r(); }); }); const raices = Array.isArray(root) ? root : [root]; for (const r of raices) await E.compile(r); if (dead) return null; if (!R) E.resize(); if (!E.env) E.env = presetEnv('night');
    const cola = [], cubo = new Set(), anda = (o) => { if (o.isObj && o.mat && !(o.imat && !o.count && !o.icap)) { const m = o.mat; if (m.blend !== 'opaque') cola.push([o, 'trans']); else { cola.push([o, 'color']); if (m.cast !== false && o.cast !== false) cola.push([o, 'sombra']); const p = variant(m, o, false); if (capDepth && !cubo.has(p)) { cubo.add(p); cola.push([o, 'cubo']); } } } o.children.forEach(anda); }; raices.forEach(anda);
    const pinta = ([o, que]) => {
      const m = o.mat, n = o.count, wh = que === 'cubo' ? [EN, EN] : que === 'sombra' ? [SN, SN] : [R.w, R.h]; raster(true, true); newPass(); cullOn = null; gl.depthMask(true); E._capture = que === 'cubo';
      if (que === 'cubo') { face(srcCube, 0, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, capDepth); } else gl.bindFramebuffer(gl.FRAMEBUFFER, que === 'sombra' ? sh.fbo[0] : que === 'trans' ? R.trans : R.main);
      gl.viewport(0, 0, wh[0], wh[1]); if (que === 'trans') { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(!!m.depthWrite); if (m.depthTest === false) gl.disable(gl.DEPTH_TEST); }
      if (que === 'sombra') { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); } else conSombras(true); if (o.imat && !n) o.count = 1; drawOne(o, que === 'sombra', wh); o.count = n;
      if (que === 'sombra') gl.disable(gl.POLYGON_OFFSET_FILL); else conSombras(false); if (que === 'cubo') { gl.bindFramebuffer(gl.FRAMEBUFFER, cubeFbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null); }
    };
    // ¿es la primera vez que este programa se dibuja en este destino?
    const estrena = ([o, que]) => { const p = variant(o.mat, o, que === 'sombra'); let q = visto.get(p); if (!q) visto.set(p, q = new Set()); if (q.has(que)) return 0; q.add(que); return 1; };
    let i = 0, k = nuevos, peor = 0, t0 = performance.now(); while (i < cola.length && !dead && performance.now() - t0 < tope) {
      { const a = performance.now(); await E.turno(false); t0 += performance.now() - a; if (dead) break; }      // lo que se espera el turno no cuenta para el tope
      const st = { ...stats }; gl.bindVertexArray(null); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); for (let j = 0, e = 0; j < lote && e < k && i < cola.length; j++) { e += estrena(cola[i]); pinta(cola[i++]); }
      gl.disable(gl.SCISSOR_TEST); E._capture = false; raster(false, false); gl.depthMask(true); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); newPass(); cullOn = null; Object.assign(stats, st);
      const v = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t1 = performance.now(); let n = 0; gl.flush(); do { await foto(); n++; } while (!dead && v && gl.getSyncParameter(v, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < tope); gl.deleteSync(v); peor = Math.max(peor, performance.now() - t1); k = n > 2 ? Math.max(1, k - 1) : n < 2 ? Math.min(nuevos * 2, k + 1) : k;
    }
    return { hechos: i, de: cola.length, ms: Math.round(performance.now() - t0), peor: Math.round(peor) };
  };
  E.dispose = () => { dead = true; try { LOSE && LOSE.loseContext(); } catch {} };
  // proyecta un punto del mundo a píxeles CSS (para rótulos)
  E.project = (p, w = canvas.clientWidth, h = canvas.clientHeight) => { const m = VPn, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], z = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(x / z * .5 + .5) * w, (.5 - y / z * .5) * h, z]; };

  // ---- recursos empaquetados (SEL1) y personajes con esqueleto por instancias ----
  E.pack = async (url) => {
    const r = await fetch(url); if (!r.ok) throw new Error('pack ' + url); let ab = await r.arrayBuffer(); const sig = new Uint8Array(ab, 0, 2);
    if (sig[0] === 0x1f && sig[1] === 0x8b) ab = await new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new DataView(ab).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, n))), b0 = 8 + n, O = { geo: {}, data: {}, extras: J.extras || {}, clips: {}, skel: null };
    let tm = performance.now(); for (const k in J.meshes) { if (performance.now() - tm > 10) { await new Promise((f) => setTimeout(f)); await E.turno(); tm = performance.now(); } const m = J.meshes[k], a = m.a, N = m.n, d = {}; const q_ = new Uint16Array(ab, b0 + a.position, N * 4), p = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = q_[i * 4 + j] / 65535 * m.s[j] + m.lo[j]; d.position = p;
      if (a.normal !== undefined) d.normal = new Int16Array(ab, b0 + a.normal, N * 4); for (const [k2, s] of [['uv', 2], ['uv2', 2]]) if (a[k2] !== undefined) d[k2] = new Float32Array(ab, b0 + a[k2], N * s); for (const k2 of ['color', 'joints', 'weights']) if (a[k2] !== undefined) d[k2] = new Uint8Array(ab, b0 + a[k2], N * 4);
      if (m.i) d.index = m.i[2] === 4 ? new Uint32Array(ab, b0 + m.i[0], m.i[1]) : new Uint16Array(ab, b0 + m.i[0], m.i[1]); O.data[k] = d; let g = null; Object.defineProperty(O.geo, k, { enumerable: true, get: () => (g ||= geo(d)) }); }
    if (J.skel) {
      const nb = J.skel.names.length; O.skel = { names: J.skel.names, bind: new Float32Array(J.skel.bind), index: Object.fromEntries(J.skel.names.map((x, i) => [x, i])) }; let rows = 0; for (const k in J.clips) rows += J.clips[k].frames + 1;
      if (rows > maxTex) throw new Error('demasiados fotogramas: ' + rows); const A = new Float32Array((rows + 1) * nb * 8), ts = J.tscale / 32767; let row = 0;
      for (const k in J.clips) { const c = J.clips[k], s = new Int16Array(ab, b0 + c.o, c.frames * nb * 8), L = c.frames * nb; for (let i = 0; i < L; i++) for (let j = 0; j < 8; j++) A[(row * nb + i) * 8 + j] = s[i * 8 + j] * (j < 4 ? 1 / 32767 : ts); const from = c.loop ? row : row + c.frames - 1; A.copyWithin((row + c.frames) * nb * 8, from * nb * 8, (from + 1) * nb * 8); O.clips[k] = { row, frames: c.frames, fps: c.fps, dur: c.frames / c.fps, loop: c.loop }; row += c.frames + 1; }
      for (let j = 0; j < nb; j++) for (let k = 0; k < 3; k++) A[(rows * nb + j) * 8 + 4 + k] = O.skel.bind[j * 16 + 12 + k];      // última fila: posición de cada articulación en reposo (hace falta para mezclar clips)
      O.anim = A; rows++; const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, nb * 2, rows); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nb * 2, rows, gl.RGBA, gl.FLOAT, A); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); O.bones = { tex: t, tg: gl.TEXTURE_2D };
    }
    return O;
  };
  // live: cada instancia lleva su propia pose en crew.pose(i) (huesos × [quat xyzw, traslación xyz, 0], transformación de piel) y flush() la sube
  E.crew = (PK, { meshes, count, bounds, live = false }) => {
    const g = group(), M = new Float32Array(count * 16), D = new Float32Array(count * 4), A = new Float32Array(count * 4), st = []; for (let i = 0; i < count; i++) { st.push({ pos: [0, 0, 0], yaw: 0, scale: 1, clip: Object.keys(PK.clips || {})[0], t: 0, clip2: null, t2: 0, blend: 0, visible: true }); M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; A[i * 4 + 3] = 1; }
    const nj = PK.skel.names.length, lt = live ? { X: new Float32Array((count + 1) * nj * 8), tex: gl.createTexture(), tg: gl.TEXTURE_2D } : null;
    if (live) { for (let i = 3; i < lt.X.length; i += 8) lt.X[i] = 1; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, lt.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, nj * 2, count + 1); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); g.pose = (i) => lt.X.subarray(i * nj * 8, (i + 1) * nj * 8); }
    const im = instBuf(M, true), id = instBuf(D, true), ia = instBuf(A, true), objs = meshes.map((m) => { const o = obj({ geo: typeof m.geo === 'string' ? PK.geo[m.geo] : m.geo, mat: m.mat, order: m.order }); Object.assign(o, { imat: im, idata: id, ianim: ia, skin: lt || PK.bones, count, icap: count }); if (m.cast === false) o.cast = false; g.add(o); return o; });
    const rowOf = (c, t) => { const k = PK.clips[c]; if (!k) return 0; const f = t * k.fps; return k.row + (k.loop ? ((f % k.frames) + k.frames) % k.frames : clamp(f, 0, k.frames - 1.001)); };
    g.count = count; g.state = st; g.objs = objs;
    g.set = (i, s) => { const c = st[i]; for (const k in s) if (s[k] !== undefined) c[k] = s[k]; const o = i * 16, a = i * 4, r = c.yaw, k = c.scale, sx = typeof k === 'number' ? k : k[0], sy = typeof k === 'number' ? k : k[1], sz = typeof k === 'number' ? k : k[2];
      if (c.matrix) M.set(c.matrix, o); else { const C = Math.cos(r), S = Math.sin(r); M[o] = C * sx; M[o + 1] = M[o + 4] = M[o + 6] = M[o + 9] = 0; M[o + 2] = -S * sx; M[o + 5] = sy; M[o + 8] = S * sz; M[o + 10] = C * sz; M[o + 12] = c.pos[0]; M[o + 13] = c.pos[1]; M[o + 14] = c.pos[2]; }
      A[a] = live ? i : rowOf(c.clip, c.t); if (!live && c.clip2 && c.blend > 0) { A[a + 1] = rowOf(c.clip2, c.t2); A[a + 2] = c.blend; } else A[a + 2] = 0; A[a + 3] = c.visible ? 1 : 0; if (s.data) { D[a] = s.data[0] || 0; D[a + 1] = s.data[1] || 0; D[a + 2] = s.data[2] || 0; D[a + 3] = s.data[3] || 0; } };
    g.flush = () => { gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, im); gl.bufferSubData(gl.ARRAY_BUFFER, 0, M); gl.bindBuffer(gl.ARRAY_BUFFER, id); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D); gl.bindBuffer(gl.ARRAY_BUFFER, ia); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A); if (live) { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, lt.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nj * 2, count + 1, gl.RGBA, gl.FLOAT, lt.X); }
      let b = bounds; if (!b) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < count; i++) if (st[i].visible) { const o = i * 16; x0 = Math.min(x0, M[o + 12]); x1 = Math.max(x1, M[o + 12]); y0 = Math.min(y0, M[o + 13]); y1 = Math.max(y1, M[o + 13]); z0 = Math.min(z0, M[o + 14]); z1 = Math.max(z1, M[o + 14]); } b = x1 < x0 ? [0, 0, 0, 0] : [(x0 + x1) / 2, (y0 + y1) / 2 + 1, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 2.6]; } for (const o of objs) { o.bounds = b; } };
    // matriz de mundo de un hueso (relativa al grupo): para sombreros, caretas, trofeo, ataúd
    const qa = new Float32Array(8), qb = new Float32Array(8), mj = m4(), mb = m4(), mi = m4(), nb = PK.skel.names.length;
    const at = (row, j, o) => { const y = Math.floor(row), f = row - y, p = (y * nb + j) * 8, n = p + nb * 8, X = live ? lt.X : PK.anim; let d = 0; for (let k = 0; k < 4; k++) d += X[p + k] * X[n + k]; const s = d < 0 ? -1 : 1; for (let k = 0; k < 4; k++) o[k] = X[p + k] * (1 - f) + X[n + k] * f * s; for (let k = 4; k < 7; k++) o[k] = X[p + k] * (1 - f) + X[n + k] * f; };
    const giro = (q, v) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1, x = q[0] / l, y = q[1] / l, z = q[2] / l, w = q[3] / l, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };
    g.joint = (i, name, out = m4()) => { const j = typeof name === 'number' ? name : PK.skel.index[name]; if (j === undefined) throw new Error('hueso ' + name); at(A[i * 4], j, qa); const w = A[i * 4 + 2]; if (w > 0) { at(A[i * 4 + 1], j, qb); const c = PK.skel.bind.subarray(j * 16 + 12, j * 16 + 15), pa = giro(qa, c), pb = giro(qb, c); for (let k = 0; k < 3; k++) { pa[k] += qa[4 + k]; pb[k] += qb[4 + k]; } let d = 0; for (let k = 0; k < 4; k++) d += qa[k] * qb[k]; const s = d < 0 ? -1 : 1; for (let k = 0; k < 4; k++) qa[k] = qa[k] * (1 - w) + qb[k] * w * s; const l = Math.hypot(qa[0], qa[1], qa[2], qa[3]) || 1; for (let k = 0; k < 4; k++) qa[k] /= l; for (let k = 4; k < 7; k++) qa[k] = pa[k - 4] * (1 - w) + pb[k - 4] * w; const v = giro(qa, c); for (let k = 0; k < 3; k++) qa[4 + k] -= v[k]; } const l = Math.hypot(qa[0], qa[1], qa[2], qa[3]) || 1; fromQT(mj, qa[0] / l, qa[1] / l, qa[2] / l, qa[3] / l, qa[4], qa[5], qa[6]); mb.set(PK.skel.bind.subarray(j * 16, j * 16 + 16)); mi.set(M.subarray(i * 16, i * 16 + 16)); mulM(out, mj, mb); return mulM(out, mi, out); };
    for (let i = 0; i < count; i++) g.set(i, {}); g.flush(); return g;
  };
  if (E.poco) subeCola();      // la prueba de sabeFranjas(), ahora que la tarjeta no tiene nada pendiente: más tarde habría que esperar por todo lo encargado
  return E;
}
