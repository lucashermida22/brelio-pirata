// Surcos escritos en la arena: una palabra hundida en las dunas, con sus montones a los lados, que se abre al paso de algo.
//   const s = { texto: 'ARENITA', centro: [x, z], hacia: [x, z], alto: 50, letra: 33, desde, cuando }
//     letra: metros de ancho por unidad; hacia: a dónde mira quien la lee
//     cuando(letra, trazo, a) → segundos desde «desde» en que se abre ese trazo a la altura a, de 0 a 1; nada si ya estaba abierto
//     hoyos: [{ u, v, r, hondo, cuando }]   agujeros sueltos, como una pisada o el hueco de un puñado: sitio en la palabra, radio, metros de hondo y segundo desde «desde»
//   zonaDesierto({ surcos: s })                 la arena los lleva en su relieve: tapan, dan sombra y la reciben
//   trazos(s), brotes(s)                        por dónde van, en metros del mundo; las bocanadas de arena que saltan al abrirse (para estela.js)
// El relieve se guarda una vez en un mapa: altura y distancia al trazo más cercano. El mapa también dice cuándo se abre cada punto: abrirlos solo cuesta comparar segundos.
const arco = (cx, cy, rx, ry, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
// Letras por la línea del centro: x de 0 a ancho, y de 0 (pie) a 1
const LETRAS = {
  A: [0.74, [[0, 0], [0.37, 1], [0.74, 0]], [[0.13, 0.34], [0.61, 0.34]]],
  R: [0.6, [[0, 0], [0, 1], [0.3, 1], ...arco(0.3, 0.74, 0.27, 0.26, 90, -90), [0, 0.48]], [[0.26, 0.48], [0.6, 0]]],
  E: [0.52, [[0.52, 1], [0, 1], [0, 0], [0.52, 0]], [[0, 0.52], [0.42, 0.52]]],
  N: [0.64, [[0, 0], [0, 1], [0.64, 0], [0.64, 1]]],
  I: [0, [[0, 0], [0, 1]]],
  T: [0.66, [[0, 1], [0.66, 1]], [[0.33, 1], [0.33, 0]]],
};
const JUNTA = { TA: 0.27, AR: 0.05 }, HUECO = 0.44, M = 14, PUNTO = 0.125;      // lo que se arriman las parejas que dejan mucho hueco; aire entre letras; margen del mapa y metros por punto

// Todos los tramos rectos, en metros: u a lo largo de la palabra, v hacia el fondo, con el cero en el centro
export function trazos({ texto, alto, letra = alto }) {
  let x = 0; const l = []; for (const [n, c] of [...texto].entries()) { const [w, ...t] = LETRAS[c]; let j = 0; x -= JUNTA[texto[n - 1] + c] || 0; for (const p of t) for (let i = 1; i < p.length; i++) l.push([(x + p[i - 1][0]) * letra, (p[i - 1][1] - 0.5) * alto, (x + p[i][0]) * letra, (p[i][1] - 0.5) * alto, n, j++]); x += w + HUECO; }
  const ancho = (x - HUECO) * letra; for (const t of l) { t[0] -= ancho / 2; t[2] -= ancho / 2; } return { ancho, l };
}
const azar = (i, k) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ruido = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), e = (p, q) => azar(p + q * 7919, s); return (e(i, j) * (1 - a) + e(i + 1, j) * a) * (1 - b) + (e(i, j + 1) * (1 - a) + e(i + 1, j + 1) * a) * b; };
export const ejes = ({ hacia }) => { const l = Math.hypot(...hacia), f = hacia.map((x) => x / l); return { f, r: [-f[1], f[0]] }; };
export const lugar = (s, u, v) => { const { f, r } = ejes(s); return [s.centro[0] + r[0] * u + f[0] * v, s.centro[1] + r[1] * u + f[1] * v]; };

// Corte del surco: fondo plano arañado por las garras, pared al ángulo en que la arena se sostiene y un montón irregular a cada lado
const HONDO = 2.4, MEDIO = 1, PARED = 2.9, BORDE = 1;
export function hornea(s) {
  const { ancho, l } = trazos(s), w = Math.ceil((ancho + 2 * M) / PUNTO / 64) * 64, h = Math.ceil((s.alto + 2 * M) / PUNTO / 64) * 64, H = new Float32Array(w * h), D = new Float32Array(w * h).fill(99), S = new Float32Array(w * h), T = new Float32Array(w * h).fill(-99);
  for (const [k, [x0, y0, x1, y1, n, j]] of l.entries()) {      // distancia al trazo más cercano y metros recorridos por él
    const a = [x0, y0, x1, y1].map((c, i) => c / PUNTO + (i & 1 ? h : w) / 2), dx = a[2] - a[0], dy = a[3] - a[1], q = dx * dx + dy * dy, m = M / PUNTO;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], a[3]) - m)); y < Math.min(h, Math.max(a[1], a[3]) + m); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], a[2]) - m)); x < Math.min(w, Math.max(a[0], a[2]) + m); x++) { const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / q)), ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, d = Math.hypot(ex, ey) * PUNTO, i = y * w + x; if (d < D[i]) { D[i] = d; S[i] = (ex * dy - ey * dx > 0 ? 1 : -1) * d + k * 31; T[i] = s.cuando?.(n, j, t) ?? -99; } }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (D[i] > M - 1) continue; const u = x * PUNTO, v = y * PUNTO, g = ruido(u / 3.1, v / 3.1, 1), g2 = ruido(u / 1.15, v / 1.15, 2), g3 = ruido(u / 0.5, v / 0.5, 3), d = D[i] + (g - 0.5) * 1.1 + (g2 - 0.5) * 0.35, e = Math.min(1, Math.max(0, (d - MEDIO) / PARED)), pared = e * e * (3 - 2 * e);
    const fuera = d - MEDIO - PARED * 0.82, monton = Math.exp(-((fuera - 1) ** 2) / (fuera < 1 ? 1.3 : 5.5)) * BORDE * (0.35 + 1.1 * g), suelto = Math.max(0, g2 - 0.5) * 0.75 * Math.exp(-((fuera - 1.6) ** 2) / 9) + (g3 - 0.5) * 0.12 * Math.exp(-((fuera - 0.8) ** 2) / 8);
    H[i] = -HONDO * (1 - pared) * (0.85 + 0.3 * ruido(u / 7, v / 7, 5)) + (1 - pared) * (0.09 * Math.cos((S[i] % 31) * 4.2) + (g2 - 0.5) * 0.3) + monton + suelto;
  }
  for (const { u, v, r, hondo, cuando } of s.hoyos || []) {
    const a = u / PUNTO + w / 2, b = v / PUNTO + h / 2, m = (r * 2.4) / PUNTO;
    for (let y = Math.max(0, Math.floor(b - m)); y < Math.min(h, b + m); y++) for (let x = Math.max(0, Math.floor(a - m)); x < Math.min(w, a + m); x++) { const i = y * w + x, g = ruido(x * 0.31, y * 0.31, 7), q = (Math.hypot(x - a, y - b) * PUNTO) / r + (g - 0.5) * 0.35, d = q * 2.9; if (d >= D[i]) continue; const e = Math.min(1, q), e2 = e * e * (3 - 2 * e); H[i] = -hondo * (1 - e2) + hondo * 0.3 * Math.exp(-((q - 1.15) ** 2) / 0.09) * (0.4 + 1.2 * g) * Math.min(1, q); D[i] = d; T[i] = cuando; }
  }
  const o = new Uint16Array(w * h * 4), f = new Float32Array(1), b = new Uint32Array(f.buffer), medio = (x) => { f[0] = x; const q = b[0], e = ((q >>> 23) & 255) - 112, sg = (q >>> 16) & 0x8000; return e <= 0 ? sg : sg | (e << 10) | ((q >>> 13) & 1023); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; o[i] = medio(H[y * w + x]); o[i + 1] = medio(D[y * w + x]); o[i + 2] = medio(T[y * w + x]); }
  return { w, h, o, ancho };
}

// Lo que salta al abrirse cada trozo: una bocanada cada pocos metros de trazo, en su segundo
export function brotes(s, cada = 0.5) {
  const { l } = trazos(s), o = []; let n = 0;
  for (const [x0, y0, x1, y1, k, j] of l) { if (s.cuando?.(k, j, 0) === undefined) continue; const q = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.round(q / cada)); for (let i = 0; i < m; i++, n++) { const t = (i + azar(n, 1)) / m, u = x0 + (x1 - x0) * t, v = y0 + (y1 - y0) * t, [x, z] = lugar(s, u + azar(n, 2) * 5 - 2.5, v + azar(n, 3) * 5 - 2.5); o.push({ t: s.desde + s.cuando(k, j, t) + azar(n, 4) * 0.15, x, z }); } }
  return o.sort((a, b) => a.t - b.t);
}

export async function creaSurcos(k, s) {
  const { G } = k, X = GPUTextureUsage, { w, h, o, ancho } = hornea(s), n = 6, t = k.tex(w, h, 'rgba16float', X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT, { niveles: n }), { f, r } = ejes(s);
  G.queue.writeTexture({ texture: t }, o, { bytesPerRow: w * 8 }, [w, h]); k.niveles(t, 'rgba16float', n);
  const dentro = (x, z) => Math.abs((x - s.centro[0]) * r[0] + (z - s.centro[1]) * r[1]) < ancho / 2 + 8 && Math.abs((x - s.centro[0]) * f[0] + (z - s.centro[1]) * f[1]) < s.alto / 2 + 8;
  return { dentro, vista: t.createView(), dato: k.bufer(new Float32Array([...s.centro, ...r, ...f, w * PUNTO, h * PUNTO, s.desde, 0, 0, PUNTO]), GPUBufferUsage.UNIFORM), fuera: () => t.destroy() };
}

export const SURCOS = /* wgsl */`
struct Surco { c: vec4f, f: vec4f, t: vec4f };      // centro y derecha; fondo y tamaño; segundo en que empieza, nada, nada y metros por punto
@group(1) @binding(5) var tSur: texture_2d<f32>; @group(1) @binding(6) var<uniform> SU: Surco;
fn enSurco(p: vec2f) -> vec2f { let q = p - SU.c.xy; return vec2f(dot(q, SU.c.zw), dot(q, SU.f.xy)); }
// altura y distancia al trazo. Cada trozo se hunde en un cuarto de segundo, cuando pasa por encima quien lo abre.
fn surco(e: vec2f, l: f32) -> vec2f { let q = e / SU.f.zw + .5; if (any(q < vec2f(0.)) || any(q > vec2f(1.))) { return vec2f(0., 99.); } let s = textureSampleLevel(tSur, sFij, q, l); let ab = smoothstep(0., .28, M.t.x - SU.t.x - s.z); return vec2f(s.x * ab, s.y); }
fn surcoG(e: vec2f, l: f32) -> vec2f { let q = SU.t.w * max(1., exp2(l)); return vec2f(surco(e + vec2f(q, 0.), l).x - surco(e - vec2f(q, 0.), l).x, surco(e + vec2f(0., q), l).x - surco(e - vec2f(0., q), l).x) / (2. * q); }
// Desde donde el rayo toca la duna lisa, busca el relieve de los surcos. Devuelve cuánto hay que moverse por el rayo.
fn entraSurco(p: vec3f, d: vec3f, gr: vec2f, l: f32) -> f32 {
  let baja = dot(gr, d.xz) - d.y; let k = max(baja, .003); let e = enSurco(p.xz); let de = vec2f(dot(d.xz, SU.c.zw), dot(d.xz, SU.f.xy)); let s0 = -2.4 / max(k, .045); let s1 = 3.6 / max(k, .045);
  if (any(abs(e) > SU.f.zw * .5 + length(de) * s1) || textureSampleLevel(tSur, sFij, e / SU.f.zw + .5, 0.).y > 10. + length(de) * s1) { return 0.; }
  // cada paso avanza lo que seguro que está libre: lejos de los trazos, hasta el siguiente; encima de uno, según la altura que falta
  let L = max(length(de), .05); let mi = .1 + .14 * SU.t.w * exp2(l); var a = s0; var b = s1; var dio = false; for (var i = 0.; i < 72.; i += 1.) { let q = surco(e + de * a, l); let h = -a * k - q.x; b = a + max(max(h * .55, (min(q.y, 14.) - 7.) * .9), mi * (1. + i * .1)) / L; if (-b * k <= surco(e + de * b, l).x) { dio = true; break; } if (b >= s1) { break; } a = b; }
  if (!dio) { return 0.; }
  for (var i = 0; i < 5; i++) { let s = (a + b) * .5; if (-s * k <= surco(e + de * s, l).x) { b = s; } else { a = s; } }
  let x = -a * k - surco(e + de * a, l).x; let y = b * k + surco(e + de * b, l).x; return a + (b - a) * sat(x / max(x + y, 1e-5));      // y el último trozo, en línea recta: si no, el paso deja rayas en lo llano
}
// El sol dentro del surco: del punto hacia la luz, por encima de los montones
fn solSurco(e: vec2f, h: f32, gr: vec2f, a: f32, g: f32) -> f32 {
  let L = M.sol.xyz; let k = L.y - dot(gr, L.xz); if (k < .01) { return 1.; } let to = min((2.2 - h) / k, 26.); let le = surco(e, 1.).y; if (le > to + 8.) { return 1.; } let de = vec2f(dot(L.xz, SU.c.zw), dot(L.xz, SU.f.xy)); var c = 1.;
  for (var i = 0; i < 18; i++) { let s = to * pow((f32(i) + .3 + g * .7) / 18., 1.35); let y = h + .03 + a * .5 + s * k - surco(e + de * s, 1.).x; c = min(c, y / (s * .0094 + .05 + a) + .5); if (c <= 0.) { return 0.; } } return mix(smoothstep(0., 1., c), 1., smoothstep(to + 3., to + 8., le));
}`;
