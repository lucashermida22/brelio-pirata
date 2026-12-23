// Las siete cartas: en abanico en la garra, por el aire hasta la mano de su amigo y en ella hasta que la escena corta al mostrador.
//   creaCartas(k, cartas, garra, manos)      cartas: CARTAS, de actuacion.js;  garra(t) → dónde está la garra, en metros;  manos: [{ lado: 1 izquierda | -1 derecha, en(t) }]
import { AMBIENTE } from '../arena.wgsl.js';

import sitios from '../../carta/assets/cartas.js';

// Las pinta carta/tools/chicas.mjs, en fila y sin cara: la foto se pone aquí, tal cual, si está en media/ (no va al repo).
const LAMINA = new URL('../assets/cartas.webp', import.meta.url).href, ANCHO = 256, ALTO = 384, ID = { ALEX: 'alex', POL: 'pol', JOAN: 'joan', ANA: 'ana', 'ÁLVARO': 'alvaro', MATI: 'mati', LUCAS: 'lucas' }, ids = Object.keys(ID);
const lee = async (u) => { const r = await fetch(u); return r.ok && /image/.test(r.headers.get('content-type')) ? createImageBitmap(await r.blob()) : null; };
async function dibuja({ nombre }, lamina) {
  const l = new OffscreenCanvas(ANCHO, ALTO), c = l.getContext('2d'), s = sitios[ID[nombre]].foto, f = s && await lee(`/media/convocados/cartas/${ID[nombre]}.webp`).catch(() => null);
  c.drawImage(lamina, -ids.indexOf(nombre) * ANCHO, 0); if (f) { c.imageSmoothingQuality = 'high'; c.drawImage(f, s[0] * ANCHO, s[1] * ALTO, (s[2] - s[0]) * ANCHO, (s[3] - s[1]) * ALTO); f.close(); }
  return createImageBitmap(l, { premultiplyAlpha: 'none' });
}

const CARTA = /* wgsl */`
struct Una { m: mat3x3f, p: vec4f, m0: mat3x3f, p0: vec4f };      // ejes ya agrandados y sitio; p.w, cuánto se ha deshecho; p0.w, brillo
@group(1) @binding(0) var<storage, read> Ca: array<Una, 7>; @group(1) @binding(1) var tC: texture_2d_array<f32>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) uv: vec2f, @location(4) @interpolate(flat) i: u32 };
fn lado(i: u32) -> vec2f { return vec2f(f32(i & 1u), f32((i >> 1u) & 1u)); }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V { let u = lado(i); let c = Ca[k]; let q = vec3f(u.x - .5, .5 - u.y, 0.) * vec3f(1.15, 1.725, 1.); var v: V; v.p = c.m * q + c.p.xyz; v.q = c.m0 * q + c.p0.xyz; v.n = c.m[2]; v.uv = u; v.i = k; v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> @builtin(position) vec4f { let u = lado(i); return M.draVP * vec4f(Ca[k].m * (vec3f(u.x - .5, .5 - u.y, 0.) * vec3f(1.15, 1.725, 1.)) + Ca[k].p.xyz, 1.); }
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let g = grano(v.s.xy); let c = textureSampleBias(tC, sRep, v.uv, v.i, M.jit.z).rgb; let borde = max(abs(v.uv.x - .5), abs(v.uv.y - .5)) * 2.; if (g < Ca[v.i].p.w * (1.4 - borde * .4)) { discard; }
  let es = max(abs(v.uv - .5) * vec2f(1., 1.5) - vec2f(.445, .695), vec2f(0.)); if (length(es) > .055) { discard; }      // esquinas redondas
  let V0 = normalize(M.cam.xyz - v.p); var N = normalize(v.n); if (dot(N, V0) < 0.) { N = -N; }
  var L = c * (ambiente(v.p, N) + ESOL * sat(dot(N, M.sol.xyz)) * solPared(v.p, N, .002, g) * solDragon(v.p + N * .05, .0012, g, .0012)) + c * Ca[v.i].p0.w;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

const suave = (u) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); }, INCLINA = -.8, EN_MANO = .72;      // de cara a la cámara de partida
export async function creaCartas(k, cartas, garra, manos) {
  const { G, forma, grupo, capa, pinta, L0 } = k, U = GPUBufferUsage, L = forma('r a', 3), D = new Float32Array(cartas.length * 32), b = k.bufer(D, U.STORAGE);
  const lamina = await lee(LAMINA), fotos = k.pila(await Promise.all(cartas.map((c) => dibuja(c, lamina))), 'rgba8unorm-srgb'), g = grupo(L, [b, fotos.createView({ dimension: '2d-array' })]);
  const code = AMBIENTE + CARTA, [pl, so] = await Promise.all([pinta(code, capa(L0, L), { n: 'cartas', pro: 'si', tira: 1 }), pinta(code, capa(L0, L), { n: 'cartas sombra', vs: 'vsSol', sin: 1, pro: 'si', tira: 1 })]);
  const pon = (c, i, t, o) => {
    const u = Math.min(1, Math.max(0, (t - c.sale) / (c.llega - c.sale))), s = suave(u), h = garra(Math.min(t, c.sale)), f = i - 3, de = [h[0] * .3 + f * 1.2, h[1] + 5.2 - Math.abs(f) * .12, h[2] + 2.6 + f * .02];
    const mano = manos[i], q = mano ? mano.en(Math.max(t, c.llega)) : [0, -20, 0], e = suave((t - c.abre) / .25) * (1.05 + (EN_MANO - 1.05) * s) * (t < c.fuera ? 1 : 0), lado = mano?.lado || 1;
    const x = INCLINA, z = -f * .1 * (1 - s) - lado * .16 * s, y = s * Math.PI * 4, [cx, sx, cy, sy, cz, sz] = [x, y, z].flatMap((a) => [Math.cos(a), Math.sin(a)]);
    // gira sobre su eje largo (y), se ladea (z) y se inclina hacia la cámara (x)
    const ejes = [[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]].map(([a, d, q]) => [a * cz - d * sz, a * sz + d * cz, q]).map(([a, d, q]) => [a, d * cx - q * sx, d * sx + q * cx]);
    // en la mano va cogida por abajo
    const p = [0, 1, 2].map((a) => de[a] + (q[a] + ejes[1][a] * EN_MANO * .72 - de[a]) * s); p[1] += Math.sin(u * Math.PI) * 2.2;
    ejes.forEach((v, a) => D.set(v.map((q) => q * e), o + a * 4)); D.set(p, o + 12);
  };
  const vivas = (t) => t > cartas[0].abre && t < cartas[0].fuera, traza = (q, p) => { q.setPipeline(p); q.setBindGroup(1, g); q.draw(4, cartas.length); };
  return {
    prepara(f) { if (!vivas(f.t)) return; cartas.forEach((c, i) => { pon(c, i, f.t, i * 32); pon(c, i, f.tAnt, i * 32 + 16); D[i * 32 + 15] = 0; D[i * 32 + 31] = .8 + 3 * Math.exp(-Math.abs(f.t - c.llega) * 6); }); G.queue.writeBuffer(b, 0, D); },
    sombra(q, f) { if (vivas(f.t)) traza(q, so); },
    opaco(q, f) { if (vivas(f.t)) { traza(q, pl); f.cuenta(14); } },
  };
}
