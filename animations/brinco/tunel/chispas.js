// Pieza: motas y chispas que pasan a los lados, y la pelusa que levantan las pezuñas. Cada una sale de su número y del segundo.
import { COMUN_TUNEL, estado } from './comun.wgsl.js';
import { PINTADO } from '../../../motor/webgpu/comun.wgsl.js';
import { sitio, curva } from './forma.js';

const MOTAS = 1500, GOLPES = 40, PELUSAS = 16, LARGO = 130;
const CHISPAS = PINTADO + COMUN_TUNEL + estado(2) + /* wgsl */`
struct Golpe { p: vec4f, n: vec4f, t: vec4f };      // sitio y segundo en que pasó; hacia arriba y fuerza; hacia delante y color
@group(2) @binding(1) var<storage, read> Go: array<Golpe>;
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f, @location(1) c: vec4f, @location(2) z: f32, @location(3) m: vec2f, @location(4) k: f32 };
fn mota(i: u32, d0: f32, t: f32) -> vec3f { let a = azar(i + 5000u); let b = azar(i + 90000u); let x = a.x * ${LARGO}. - d0; let d = d0 - 8. + (x - floor(x / ${LARGO}.) * ${LARGO}.); let e = eje(d); let an = a.y * 6.2832 + t * (b.x - .5) * .5; let r = 1.2 + T.a.x + 15. * b.y * b.y; return e.p + e.r * cos(an) * r + e.n * (sin(an) * r * .8 + 1.5) + vec3f(sin(t + b.z * 9.), cos(t * .8 + b.w * 9.), sin(t * .7 + b.x * 9.)) * .3; }
@vertex fn vs(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V {
  let c = vec2f(f32(k & 1u), f32(k >> 1u)) * 2. - 1.; var v: V; v.q = c; let b = azar(i + 777u); var p: vec3f; var pa: vec3f; var tam: f32;
  if (i < ${MOTAS}u) { p = mota(i, T.d.x, T.c.x); pa = p; tam = .022 + .05 * b.x * b.x * b.x; v.k = 0.; v.c = vec4f(mix(vec3f(1., .55, .18), T.col[i32(i) % i32(T.c.z)].rgb, step(.62, b.y)) * (2.5 + 14. * b.z * b.z) * (.6 + .4 * sin(T.c.x * (3. + b.w * 6.) + b.x * 30.)), 0.); }
  else { let j = i - ${MOTAS}u; let g = Go[j / ${PELUSAS}u]; let e = T.c.x - g.p.w; let vi = .55 + .8 * b.w; let q = e / vi; let an = b.x * 6.2832; let R = cross(g.t.xyz, g.n.xyz); let ve = (R * cos(an) + g.t.xyz * sin(an) * .7) * (1. + 3.4 * b.y) * g.n.w + g.n.xyz * (1.2 + 4. * b.z) * g.n.w + g.t.xyz * 5.; let fr = (1. - exp(-e * 3.)) / 3.; p = g.p.xyz + ve * fr - g.n.xyz * e * e * .9; pa = p; tam = (.05 + .13 * b.y) * (.5 + 1.3 * q) * step(0., e) * step(q, 1.) * step(.001, g.n.w); v.k = 1.; let co = T.col[(i32(j) / 3) % i32(T.c.z)].rgb; v.c = vec4f(mix(co, vec3f(.8, .68, .5), .35) * (espacio(g.n.xyz) + ESOL * .45), (1. - q) * .75); }
  // se estira en el sentido en que pasa por la imagen
  let m = vel(p, pa); v.m = m; let a = M.vp * vec4f(p, 1.); v.z = a.w; let mp = m * vec2f(M.tam.x, -M.tam.y); let lm = length(mp); let di = select(vec2f(1., 0.), mp / max(lm, 1e-4), lm > .5); let es = select(1. + min(lm * .5 / max(tam / max(a.w, .1) / M.u.w * M.tam.y * .5, .6), 14.), 1., v.k > .5); let px = max(tam, a.w * M.u.w * 1.2 / M.tam.y); let o = (di * c.x * es + vec2f(-di.y, di.x) * c.y) * px; v.c = vec4f(v.c.rgb * min(1., pow(tam / px, 2.)) / mix(1., es, .6), v.c.a);
  let w = p + M.r.xyz * o.x + M.u.xyz * o.y; v.s = M.vp * vec4f(w, 1.); if (tam <= 0. || a.w < .3) { v.s = vec4f(2., 2., 2., 1.); } return v;
}
@fragment fn fs(v: V) -> Sale {
  let l = length(v.q); if (l > 1.) { discard; } let ze = zEscena(v.s.xy); let de = select(sat((ze - v.z) / mix(.05, .5, v.k)), 1., textureLoad(tPro, vec2i(v.s.xy), 0) <= 0.);
  if (v.k < .5) { let f = exp(-l * l * 5.) * de * smoothstep(.4, 2., v.z); return Sale(vec4f(v.c.rgb * f, 0.), vec4f(0.)); }
  let n = ruidoS(vec3f(v.q * .35, v.c.g * 5.)).a; let a = sat((1. - l) * 1.6 - n * .7) * v.c.a * de; return Sale(vec4f(v.c.rgb * a, a), vec4f(0.));
}`;

export async function creaChispas(k, tunel, juego) {
  const D = new Float32Array(GOLPES * 12).fill(-99), b = k.bufer(D, GPUBufferUsage.STORAGE); let n = 0, sucio = false; for (let i = 0; i < GOLPES; i++) D[i * 12 + 7] = 0;
  const golpe = (d, lado, alto, f) => { const c = curva(d); D.set([...sitio(d, lado, alto), tunel.t, ...c.n, f, ...c.t, 0], (n++ % GOLPES) * 12); sucio = true; };
  const deja = juego.oye?.((e) => { const x = juego.ve; if (x.tramo !== 'tunel') return; const de = x.d; if (e.que === 'pisa') golpe(de + (e.pata < 2 ? 0.7 : -0.7), x.lado + (e.pata % 2 ? 0.4 : -0.4), 0.1, 0.5 + 0.4 * (e.fuerza || 0)); else if (e.que === 'cae') for (const a of [-0.8, 0, 0.8]) golpe(de + a, x.lado, 0.1, 1 + 0.8 * (e.fuerza || 0)); });
  const L = k.G.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: {} }, { binding: 1, visibility: 1, buffer: { type: 'read-only-storage' } }] }), g = k.grupo(L, [tunel.u, b]), p = await k.pinta(CHISPAS, k.capa(k.L0, k.Lpin, L), { n: 'chispas', tira: true, mezcla: true });
  return { nombre: 'chispas', prepara() { if (sucio) k.G.queue.writeBuffer(b, 0, D); sucio = false; }, agua(q) { q.setPipeline(p); q.setBindGroup(2, g); q.draw(4, MOTAS + GOLPES * PELUSAS); }, fuera() { deja?.(); } };
}
