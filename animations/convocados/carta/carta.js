// La carta de cada amigo, de metal y en relieve, pintada en directo.
//   const c = await creaCarta(lienzo, { fotos });         fotos: dónde están las caras (no van al repo; sin ellas la cara queda lisa)
//   await c.prepara('lucas', 'oro')                       deja la carta en la gráfica; solo guarda la última
//   c.pinta({ t, giro: [x, y, z], alto, x, y, brillo, tapa })      t: segundos desde que entra;  alto: lo que mide de alto, en partes del alto del lienzo;  x, y: su centro, igual, desde el centro del lienzo
//                                                         tapa: polígonos convexos, en las mismas medidas que x, y, donde la carta queda por detrás (los dedos de quien la tiene)
// El relieve sale de los modelos de la película: tools/.
import sitios from './assets/cartas.js';      // dónde va la foto en cada una, en partes de la carta

const dibujo = (id) => new URL(`./assets/${id}.webp`, import.meta.url).href;
const METAL = { oro: [[1, .66, .25], 0], plata: [[.9, .92, .96], 0], prisma: [[.93, .86, 1], 1] };
const ESMALTE = { alex: [.0, .2, .24], pol: [.5, .04, .2], joan: [.42, .012, .01], ana: [.02, .2, .05], alvaro: [.2, .015, .42], mati: [.07, .02, .32], lucas: [.008, .05, .3], jordi: [.5, .09, .005] };
const ANCHO = 768, ALTO = 1152, G = 1.5, RR = 84 / 1536, FONDO = .05, CHISPAS = 90;

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform mat3 R; uniform vec4 S; uniform vec2 A; out vec3 vP, vL, vN;      // S: centro x, y, tamaño y forma del lienzo;  A: distancia de la cámara
void main() { vL = p; vN = n; vP = R * p; float d = A.x - vP.z; gl_Position = vec4((vP.xy * A.x / d * S.z + S.xy) / vec2(S.w, 1.) * d, (d - A.y) * .1 * d * .1, d); }`;
const COMUN = `#version 300 es
precision highp float; precision highp sampler2DArray; out vec4 sale;
vec3 tono(vec3 x) { x *= .92; return pow(clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.), vec3(1. / 2.2)); }
float az(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;
const FS = COMUN + `
in vec3 vP, vL, vN; uniform mat3 R; uniform vec2 A; uniform sampler2DArray re; uniform sampler2D foto; uniform vec4 dFoto; uniform vec3 metal, esmalte; uniform float prisma, t, hayFoto, golpe, barre;
const float HH = .062;      // lo que sobresale el relieve, en anchos de carta
float caja(vec3 d, vec3 c, vec3 u, vec2 m, float s) { float z = dot(d, c); if (z <= .02) return 0.; vec3 v = cross(c, u); vec2 q = abs(vec2(dot(d, u), dot(d, v)) / z) - m; vec2 k = smoothstep(vec2(s), vec2(-s), q); return k.x * k.y; }
// un plató: una ventana grande arriba a la izquierda, dos tubos a los lados, un suelo cálido y una luz que barre
vec3 luz(vec3 d, float r) { float r0 = smoothstep(.03, .12, r);
  float s = .04 + r * 1.5; vec3 c = mix(vec3(.05, .035, .03), vec3(.1, .11, .15), smoothstep(-.6, .9, d.y)) * .75;
  c += vec3(2.5, 2.3, 2.) * caja(d, normalize(vec3(-.55, .62, .56)), normalize(vec3(.56, 0., .55)), vec2(.34, .24), s) * (1. - r * .45);
  c += vec3(1.2, 1.35, 1.7) * caja(d, normalize(vec3(.86, .12, .5)), normalize(vec3(.5, 0., -.86)), vec2(.1, .9), s);
  c += vec3(1.5, .85, .42) * caja(d, normalize(vec3(-.9, -.25, .36)), normalize(vec3(.36, 0., .9)), vec2(.09, .7), s) * .9;
  c += vec3(1.2, .62, .28) * caja(d, normalize(vec3(.12, -.86, .5)), vec3(1., 0., 0.), vec2(.9, .16), s) * .55;
  c += vec3(3.2, 3., 2.7) * caja(d, normalize(vec3(barre, .25, .8)), normalize(vec3(.8, .25, -barre)), vec2(.05, 2.), s * .7);
  c += vec3(.36, .335, .31) * r0 * smoothstep(.8, 1., d.z) * (.55 + .45 * d.y + .3 * d.x);      // lo que da de frente, para que lo plano no quede negro
  return c * (1. + golpe * 1.6);
}
float alto(vec2 u) { return texture(re, vec3(u, 2.)).r; }
vec3 arco(float h) { return .5 + .5 * cos(6.2832 * (h + vec3(0., .33, .67))); }
void main() {
  vec3 cam = vec3(0., 0., A.x) * R, V = normalize(cam - vL), N = normalize(vN); vec3 col;      // todo en el espacio de la carta
  vec3 sol = normalize(vec3(-.5, .72, .62)) * R; float metalico = 1.;
  if (vN.z > .9) {
    vec2 u0 = vec2(vL.x + .5, .5 - vL.y / ${G}), paso = V.xy / max(V.z, .25) * HH * vec2(1., -1. / ${G}); float n = mix(22., 10., V.z), h = 1., q = alto(u0 + paso * (h - .35)), h0 = h, q0 = q;
    for (float i = 0.; i < 22.; i++) { if (q >= h || i > n) break; h0 = h; q0 = q; h -= 1. / n; q = alto(u0 + paso * (h - .35)); }
    float k = clamp((h0 - q0) / max(h0 - q0 + q - h, 1e-4), 0., 1.); h = mix(h0, h, k); vec2 u = clamp(u0 + paso * (h - .35), .002, .998);
    float nx = texture(re, vec3(u, 0.)).r * 2. - 1., ny = texture(re, vec3(u, 1.)).r * 2. - 1.; N = normalize(vec3(nx, ny, sqrt(max(1. - nx * nx - ny * ny, .02))));
    float ao = texture(re, vec3(u, 3.)).r, uso = texture(re, vec3(u, 4.)).r, es = smoothstep(.35, .65, texture(re, vec3(u, 5.)).r);
    // la sombra que se echa a sí misma
    float so = 1.; vec2 ps = sol.xy / max(sol.z, .3) * HH * vec2(1., -1. / ${G}); for (float i = 1.; i < 9.; i++) { float a = i / 9.; a *= a; so = min(so, 1. - clamp((alto(u + ps * a * .8) - h - a * .8 - .015) * 9., 0., 1.)); }
    // arañazos y poro del metal
    vec2 m = u * vec2(1., ${G}) * 620.; float poro = az(floor(m)) - .5, ray = 0.; for (float i = 0.; i < 3.; i++) { float an = i * 2.1 + .5; vec2 d = vec2(cos(an), sin(an)); float f = dot(m, d) * .5, s = floor(dot(m, vec2(-d.y, d.x)) * .006 + az(vec2(floor(f), i)) * 7.); ray += step(.975, az(vec2(floor(f) + i * 31., s))) * (az(vec2(s, floor(f))) - .5); }
    N = normalize(N + vec3(ray * .22 + poro * .02, ray * .1 + poro * .03, 0.)); vec3 r = reflect(-V, N); float nv = max(dot(N, V), 0.), f = pow(1. - nv, 5.);
    float limpio = smoothstep(.12, .62, uso * (.35 + .65 * ao)), aspero = mix(.5, .13, limpio) + abs(ray) * .2 + poro * .05; vec3 L = luz(normalize(R * r), aspero), D = luz(normalize(R * N), 1.);
    vec3 H = normalize(sol + V); float a2 = pow(aspero, 4.) + .0006, nh = max(dot(N, H), 0.), e = nh * nh * (a2 - 1.) + 1., br = a2 / (3.1416 * e * e) * max(dot(N, sol), 0.) * so;
    vec3 F0 = metal; float tinte = dot(N.xy, vec2(.9, .5)) * .9 + dot(V.xy, vec2(1.3, .8)) + u.y * .55 + t * .02; if (prisma > .5) F0 = mix(metal, arco(tinte) * 1.05 + .12, .62);
    F0 = mix(F0 * F0 * vec3(.2, .15, .13), F0, limpio); vec3 F = F0 + (1. - F0) * f * limpio;
    col = F * (L * (.4 + .6 * ao) * (.55 + .45 * so) + D * .28 * ao + br * .55 * (1. + golpe));
    if (es < .5 && all(greaterThan(u, vec2(.12, .77))) && all(lessThan(u, vec2(.88, .92)))) col = col * 1.35 + F0 * limpio * .3;      // las letras, siempre legibles
    // esmalte: vidrio de color sobre el metal grabado
    if (es > 0.) {
      vec3 c = esmalte; if (prisma > .5) c = mix(c, c * (.4 + 1.6 * arco(tinte * .8 + u.x)), .55); float lejos = length((u - vec2(.5, .47)) * vec2(1., 1.3)); vec3 lam = luz(normalize(R * reflect(-V, normalize(N * vec3(1.6, 1.6, 1.)))), .3) - .12;
      vec3 vid = c * (.12 + 1.7 * max(lam, vec3(0.)) + br * .4) * (1.2 - 1.25 * lejos); vec3 rp = reflect(-V, vec3(0., 0., 1.)); float fp = .035 + .9 * pow(1. - V.z, 5.); col = mix(col, vid * (.25 + .75 * ao) * (.5 + .5 * so) + luz(normalize(R * rp), .02) * fp, es);
    }
    // la foto va tal cual: sin luz, sin sombra y sin color encima
    if (hayFoto > .5) { vec2 q = (u - dFoto.xy) / (dFoto.zw - dFoto.xy); if (all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)))) { vec4 c = texture(foto, q); sale = vec4(mix(tono(col), c.rgb, c.a), 1.); return; } }
  } else {
    // canto estriado y dorso
    vec3 T = vec3(-N.y, N.x, 0.); if (abs(N.z) < .5) { float s = sin((vL.x * T.x + vL.y * T.y) * 900.) * .35; N = normalize(N + T * s); }
    vec3 F = metal; if (vN.z < -.9) {      // el dorso: marco y rombos de metal sobre esmalte
      vec2 b = .5 * vec2(1., 1.5) - abs(vL.xy), r = abs(fract((vL.x + vec2(vL.y, -vL.y)) * 7.) - .5); float d = min(b.x, b.y), raya = max(smoothstep(.09, .05, min(r.x, r.y)), max(smoothstep(.055, .05, d), smoothstep(.012, .006, abs(d - .085)))); N = normalize(N + vec3((r.x - .25) * .5, (r.y - .25) * .5, 0.) * (1. - raya)); F = mix(esmalte * 1.4 + metal * .03, metal, raya); }
    vec3 r = reflect(-V, N); float borde = smoothstep(.5, .3, abs(vL.z) / ${FONDO}); col = F * (luz(normalize(R * r), .22) + luz(normalize(R * N), 1.) * .3) * (.5 + .5 * borde);
  }
  sale = vec4(tono(col), 1.);
}`;
const VH = `#version 300 es
uniform vec4 S; out vec2 q; void main() { q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4((q * vec2(1.15, 1.4) * S.z + S.xy) / vec2(S.w, 1.), .99, 1.); }`;
const FH = COMUN + `
in vec2 q; uniform vec3 tinte; uniform float fuerza; void main() { vec2 p = abs(q * vec2(1.15, 1.4)) - vec2(.44, .69); float d = length(max(p, 0.)) + min(max(p.x, p.y), 0.); float a = exp(-max(d, 0.) * 9.) * fuerza * smoothstep(1., .72, max(abs(q.x), abs(q.y))); sale = vec4(tinte * a * .85, a * .35); }`;
const VC = `#version 300 es
uniform vec4 S; uniform float t, px; out float v; float az(float n) { return fract(sin(n * 91.17) * 47453.5453); }
void main() { float i = float(gl_VertexID), a = az(i) * 6.2832, l = .7 + 1.1 * az(i + 9.), k = t / l; vec2 d = vec2(cos(a), sin(a)); float m = min(.5 / max(abs(d.x), 1e-3), .75 / max(abs(d.y), 1e-3));
  vec2 p = d * m * (.96 + (1. - exp(-t * 2.6)) * (.1 + .5 * az(i + 3.))) - vec2(0., .22 * t * t * az(i + 5.)); v = k < 1. && t > 0. ? (1. - k) * (.6 + .4 * sin(t * 40. * az(i + 7.) + i)) : 0.; gl_Position = vec4((p * S.z + S.xy) / vec2(S.w, 1.), -.9, 1.); gl_PointSize = max(1.5, px * (.004 + .012 * az(i + 1.) * az(i + 2.)) * (1.2 - .7 * k)); }`;
const FC = COMUN + `
in float v; uniform vec3 tinte; void main() { vec2 q = gl_PointCoord * 2. - 1.; float a = exp(-dot(q, q) * 5.) * v; sale = vec4(mix(tinte, vec3(1.), a * a) * a * 1.6, a * .5); }`;

const VT = `#version 300 es
layout(location=0) in vec2 p; uniform float w; void main() { gl_Position = vec4(p.x * 2. / w, p.y * 2., 0., 1.); }`;

function malla() {      // una losa de esquinas redondas: cara, dorso y canto
  const o = []; for (let c = 0; c < 4; c++) for (let i = 0; i <= 10; i++) { const a = (c + i / 10) * Math.PI / 2, x = c === 0 || c === 3 ? 1 : -1, y = c < 2 ? 1 : -1; o.push([x * (.5 - RR) + Math.cos(a) * RR, y * (G / 2 - RR) + Math.sin(a) * RR, Math.cos(a), Math.sin(a)]); }
  const v = [], z = 0, f = -FONDO; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; v.push(0, 0, z, 0, 0, 1, a[0], a[1], z, 0, 0, 1, b[0], b[1], z, 0, 0, 1, 0, 0, f, 0, 0, -1, b[0], b[1], f, 0, 0, -1, a[0], a[1], f, 0, 0, -1); for (const [q, w] of [[a, z], [a, f], [b, z], [b, z], [a, f], [b, f]]) v.push(q[0], q[1], w, q[2], q[3], 0); });
  return new Float32Array(v);
}

/** Cómo entra, se queda y se va: k, segundos desde que entra; queda, los que le faltan. Va aparte para que dependa solo del reloj. */
export function pose(k, queda = 9) {
  const u = Math.min(1, Math.max(0, k / .5)), e = 1 - (1 - u) ** 4, bote = Math.exp(-k * 6) * Math.sin(k * 17) * .1, f = Math.min(1, Math.max(0, queda / .24)), s = 1 - f * f * (3 - 2 * f), b = Math.min(1, Math.max(0, (k - .55) / 1.1));
  return { t: k, giro: [.5 * (1 - e) - .045 + .03 * Math.sin(k * 1.3) - s * .5, -1.75 * (1 - e) + bote + .17 * Math.cos(k * 1.05 + .3) + s * .9], tam: (.55 + .45 * e + .05 * Math.exp(-(((k - .3) / .12) ** 2))) * (1 + s * .16), sube: -.07 * (1 - e) + s * .05, brillo: Math.exp(-(((k - .32) / .13) ** 2)) * 1.1, barre: b > 0 && b < 1 ? -1.5 + 3 * b * b * (3 - 2 * b) : -3, chispas: k - .26, ve: Math.min(1, k / .1) * f };
}

export async function creaCarta(lienzo, { fotos = '/media/convocados/cartas/' } = {}) {
  const g = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!g) return null;
  const hace = (a, b) => { const p = g.createProgram(), u = {}; for (const [k, s] of [[g.VERTEX_SHADER, a], [g.FRAGMENT_SHADER, b]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(h)); } g.linkProgram(p); return { p, u: (n) => (u[n] ??= g.getUniformLocation(p, n)) }; };
  const losa = hace(VS, FS), halo = hace(VH, FH), chispa = hace(VC, FC), borra = hace(VT, COMUN + 'void main() { sale = vec4(0.); }'), V = malla(), va = g.createVertexArray(), nada = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, V, g.STATIC_DRAW); for (const i of [0, 1]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, g.FLOAT, false, 24, i * 12); }
  const vt = g.createVertexArray(), bt = g.createBuffer(); g.bindVertexArray(vt); g.bindBuffer(g.ARRAY_BUFFER, bt); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); const aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const lee = async (u) => { const r = await fetch(u); if (!r.ok || !/image/.test(r.headers.get('content-type'))) return null; return r.blob(); }, mapa = (b, ...q) => createImageBitmap(b, ...q, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  let puesta = null, turno = 0; const quita = (c) => { if (c) { g.deleteTexture(c.re); g.deleteTexture(c.foto); } };
  const ajusta = (q) => { g.generateMipmap(q); g.texParameteri(q, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(q, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(q, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); if (aniso) g.texParameterf(q, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  return {
    get puesta() { return puesta?.id; },
    async prepara(id, color = 'oro') {
      if (puesta?.id === id) { puesta.color = color; return true; } const yo = ++turno, [b, f] = await Promise.all([lee(dibujo(id)), sitios[id]?.foto ? lee(`${fotos}${id}.webp`).catch(() => null) : null]); if (!b || yo !== turno) return false;
      const c = { id, color, re: g.createTexture(), foto: g.createTexture(), hay: 0, caja: sitios[id].foto || [0, 0, 1, 1] }; g.bindTexture(g.TEXTURE_2D_ARRAY, c.re); g.texStorage3D(g.TEXTURE_2D_ARRAY, 6, g.R8, ANCHO, ALTO, 6);
      for (let i = 0; i < 6; i++) { const m = await mapa(b, i % 3 * ANCHO, (i / 3 | 0) * ALTO, ANCHO, ALTO); if (yo !== turno) { m.close(); quita(c); return false; } g.bindTexture(g.TEXTURE_2D_ARRAY, c.re); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, ANCHO, ALTO, 1, g.RED, g.UNSIGNED_BYTE, m); m.close(); }
      ajusta(g.TEXTURE_2D_ARRAY); const m = f && await mapa(f); if (yo !== turno) { m?.close(); quita(c); return false; } g.bindTexture(g.TEXTURE_2D, c.foto); if (m) { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, m); ajusta(g.TEXTURE_2D); m.close(); c.hay = 1; }
      quita(puesta); puesta = c; return true;
    },
    limpia() { g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); },
    pinta({ t = 9, giro = [0, 0], alto = .6, x = 0, y = 0, brillo = 0, barre = -3, halo: ha = .8, chispas = t, tapa = [] }) {
      const w = lienzo.width, h = lienzo.height; g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); if (!puesta) return;
      const [cx, sx, cy, sy] = [Math.cos(giro[0]), Math.sin(giro[0]), Math.cos(giro[1]), Math.sin(giro[1])], cz = Math.cos(giro[2] || 0), sz = Math.sin(giro[2] || 0), R = [[cy, sx * sy, -cx * sy], [0, cx, sx], [sy, -sx * cy, cx * cy]].flatMap(([a, b, c]) => [a * cz - b * sz, a * sz + b * cz, c]), S = [x * 2, y * 2, alto * 2 / G, w / h], [me, pr] = METAL[puesta.color] || METAL.oro, ti = pr ? [.8, .55, 1] : me;
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.bindVertexArray(nada);
      g.useProgram(halo.p); g.uniform4f(halo.u('S'), ...S); g.uniform3f(halo.u('tinte'), ...ti); g.uniform1f(halo.u('fuerza'), ha * (.55 + brillo)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE); g.bindVertexArray(va); g.useProgram(losa.p); g.uniformMatrix3fv(losa.u('R'), false, R); g.uniform4f(losa.u('S'), ...S); g.uniform2f(losa.u('A'), 4.2, 3); g.uniform3f(losa.u('metal'), ...me); g.uniform1f(losa.u('prisma'), pr); g.uniform3f(losa.u('esmalte'), ...ESMALTE[puesta.id]); g.uniform4f(losa.u('dFoto'), ...puesta.caja);
      g.uniform1f(losa.u('t'), t); g.uniform1f(losa.u('hayFoto'), puesta.hay); g.uniform1f(losa.u('golpe'), brillo); g.uniform1f(losa.u('barre'), barre); g.uniform1i(losa.u('re'), 0); g.uniform1i(losa.u('foto'), 1); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, puesta.foto); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D_ARRAY, puesta.re); g.drawArrays(g.TRIANGLES, 0, V.length / 6);
      if (tapa.length) { const L = tapa.flatMap((q) => q.slice(2).flatMap((c, i) => [...q[0], ...q[i + 1], ...c])); g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.blendFunc(g.ZERO, g.ZERO); g.bindVertexArray(vt); g.bindBuffer(g.ARRAY_BUFFER, bt); g.bufferData(g.ARRAY_BUFFER, new Float32Array(L), g.DYNAMIC_DRAW); g.useProgram(borra.p); g.uniform1f(borra.u('w'), w / h); g.drawArrays(g.TRIANGLES, 0, L.length / 2); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); }
      if (chispas > 0 && chispas < 1.8) { g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.bindVertexArray(nada); g.useProgram(chispa.p); g.uniform4f(chispa.u('S'), ...S); g.uniform1f(chispa.u('t'), chispas); g.uniform1f(chispa.u('px'), alto * h); g.uniform3f(chispa.u('tinte'), ...ti); g.drawArrays(g.POINTS, 0, CHISPAS); }
    },
    cierra() { quita(puesta); puesta = null; turno++; g.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
