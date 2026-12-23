// Pieza: la ballena de retales. Cruza el rizo por su ojo cuando Brinco va a subirlo, y al salir nada a su lado.
import { malla, elipse, palo, bola, suaveMin, largo } from './escultura.js';
import { COMUN_TUNEL } from './comun.wgsl.js';
import { curva, sitio } from './forma.js';

import { v } from '../../../motor/webgpu/mates.js';

const { max, min, abs, sqrt } = Math;
const boca = (z) => -0.75 + 0.10 * max(0, z - 2) - 0.06 * max(0, 3 - z);      // la raya entre el lomo y la barriga
// mira a +z; mide 26 m
function forma3d(x, y, z) {
  const t = min(1, max(0, (13 - z) / 26)), r = t < 0.3 ? 3.75 * sqrt(max(0.0001, 1 - (1 - t / 0.3) ** 2)) : 3.75 * (1 - 0.90 * ((t - 0.3) / 0.7) ** 1.35), cy = 0.5 - 0.9 * Math.exp(-(((z - 5) / 5) ** 2)) + 1.6 * max(0, t - 0.55) ** 1.5 * 2, q = largo(x / 1.02, (y - cy) / (y > cy ? 0.86 : 0.98)) - r;
  let d = largo(max(0, z - 13), max(0, -13 - z), max(q, 0)) + min(q, 0); d = max(d * 0.8, abs(z) - 13.2);
  const X = abs(x);
  d = suaveMin(d, elipse(X - 2.5 - 0.05, y - 1.75 - 0.05 * X * X * 0.5, z + 13.0 + X * 0.42, 3.4, 0.36, 1.25), 0.9);      // la cola
  const f = palo(X, (y + 1.6) * 1.0, z, [2.6, 0, 5.0], [9.2, -2.2, 0.4], 1.25, 0.35), g = abs((y + 1.6) + (X - 2.6) * 0.33) - 0.30; d = suaveMin(d, max(f, g), 0.6);      // las aletas
  return suaveMin(d, max(elipse(x, y - 3.05, z + 5.2, 0.35, 1.35, 1.5), -9), 0.7);
}
const OJO = [3.05, -0.35, 7.1], ojo = (x, y, z) => bola(abs(x) - OJO[0], y - OJO[1], z - OJO[2], 0.44), parpado = (x, y, z) => largo(largo(abs(x) - OJO[0] - 0.02, y - OJO[1], z - OJO[2]) - 0.5, 0) - 0.14;

const BALLENA = COMUN_TUNEL + /* wgsl */`
struct Ba { a: mat4x4f, b: mat4x4f, t: vec4f };      // ahora y antes; segundo, el anterior
@group(1) @binding(0) var<uniform> B: Ba;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) o: vec3f, @location(3) c: vec4f, @location(4) m: vec2f, @location(5) x: vec3f, @location(6) z: vec3f };
fn nada(o: vec3f, t: f32) -> vec4f {      // la ola baja por el cuerpo y crece hacia la cola; w, la pendiente
  let A = .12 + 1.7 * pow(sat((7. - o.z) / 20.), 1.8); let f = o.z * .20 + t * 1.5; var y = A * sin(f); let al = max(abs(o.x) - 3.1, 0.) * step(-6., o.z); y += al * .34 * sin(t * 1.1 + .8) + al * al * .012 * sin(t * 1.1 + .1); return vec4f(o.x, o.y + y, o.z, A * .20 * cos(f));
}
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f) -> V {
  var v: V; let q = nada(p, B.t.x); v.o = p; v.c = c; let l = normalize(vec3f(n.x, n.y, n.z - n.y * q.w)); v.n = (B.a * vec4f(l, 0.)).xyz; v.x = B.a[0].xyz; v.z = normalize((B.a * vec4f(0., q.w, 1., 0.)).xyz); v.p = (B.a * vec4f(q.xyz, 1.)).xyz; v.s = M.vp * vec4f(v.p, 1.); v.m = vel(v.p, (B.b * vec4f(nada(p, B.t.y).xyz, 1.)).xyz); return v;
}
fn retal(i: f32) -> vec3f { let c = array<vec3f, 9>(vec3f(.035, .10, .34), vec3f(.05, .24, .42), vec3f(.62, .055, .10), vec3f(.80, .36, .05), vec3f(.05, .30, .22), vec3f(.33, .07, .36), vec3f(.05, .07, .22), vec3f(.70, .20, .30), vec3f(.10, .36, .50)); return c[i32(i * 8.99)]; }
fn estrella(p: vec2f, r: f32) -> f32 { let a = atan2(p.y, p.x) + .3; let k = cos(fract(a / 1.2566 + .5) * 1.2566 - .6283); return length(p) - r * mix(.42, 1., pow(sat((k - .809) / .191), 1.6)); }
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); var N = normalize(v.n); let o = v.o; let ma = i32(v.c.a + .5); var c: vec3f;
  if (ma == 2) { let nv = sat(dot(N, V0)); let ir = smoothstep(.30, .36, length(o.yz - vec2f(${OJO[1]}, ${OJO[2]} + .06))); c = mix(vec3f(.008), vec3f(.16, .06, .02), ir) + (cielo(reflect(-V0, N), 1.) * 3. + .1) * (.05 + .9 * pow(1. - nv, 5.)) + brillo(N, V0, M.sol.xyz, .10, vec3f(.05)) * ESOL * PI; return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.)); }
  // dos formas de extender la piel: enrollada para el cuerpo, plana para aletas y cola
  let plana = abs(o.x) > 4.0 || o.z < -10.6; let q = select(vec2f(atan2(o.x, o.y) * 3.3, o.z), vec2f(abs(o.x) * 1.0 + 30., o.z), plana); let T0 = normalize(select(cross(N, v.z), v.x, plana)); let B0 = normalize(cross(T0, N)); var b: vec3f; var pun: vec3f; let ce = sat(2.2 - z / 40.);
  if (ma == 1) {      // barriga: canalé crudo
    let f = fract(q.x * .72) - .5; pun = punto(vec2f(q.x * 2.9, q.y * 2.6)); b = vec3f(.80, .70, .54) * (.45 + .55 * sqrt(max(1. - 3.6 * f * f, 0.))) * mix(.85, .55 + .6 * pun.x, ce); N = normalize(N - T0 * (f * 1.5 + pun.y * .10 * ce) - B0 * pun.z * .10 * ce);
  } else {
    let g = q / 2.35; let i = floor(g); let f = fract(g); var d1 = 9.; var d2 = 9.; var id = vec2f(0.); var c1 = vec2f(0.); var c2 = vec2f(0.);
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let k = vec2f(f32(x), f32(y)); let a = azar(u32(i32(i.x + k.x) + 200) * 977u + u32(i32(i.y + k.y) + 200) * 13u); let r = k + .5 + (a.xy - .5) * .5 - f; let l = max(abs(r.x), abs(r.y)) + .15 * length(r); if (l < d1) { d2 = d1; c2 = c1; d1 = l; id = i + k; c1 = r; } else if (l < d2) { d2 = l; c2 = r; } } }
    let a = azar(u32(i32(id.x) + 200) * 977u + u32(i32(id.y) + 200) * 13u); let an = floor(a.z * 4.) * 1.5708 + (a.w - .5) * .5; let pr = mat2x2f(cos(an), sin(an), -sin(an), cos(an)) * q; pun = punto(pr * vec2f(2.6, 2.9)); let gi = mat2x2f(cos(an), -sin(an), sin(an), cos(an)) * pun.yz;
    b = retal(a.x); if (fract(a.y * 7.) > .55) { b = mix(b, retal(fract(a.x + .37)), step(.5, fract(pr.y * .72))); } b *= mix(.85, .45 + .75 * pun.x, ce); N = normalize(N - (T0 * gi.x + B0 * gi.y) * .15 * ce);
    let co = (d2 - d1) * 2.35; let lar = normalize(c2 - c1 + 1e-4); let s = dot(q, vec2f(-lar.y, lar.x)); let da = abs(fract(s * 2.1 + .35 * (co - .2)) - .5); let hi = smoothstep(.17, .10, da) * smoothstep(.46, .40, co); b *= mix(.35, 1., smoothstep(0., .12, co)); b = mix(b, vec3f(1., .56, .15) * 1.1, hi); N = normalize(N + T0 * hi * (da - .08) * 1.2);
    if (fract(a.w * 13.) > .62 && !plana) { let e = estrella(c1 * 2.35, .74); b = mix(b, vec3f(.92, .80, .56) * (.7 + .4 * pun.x), smoothstep(.05, -.02, e)); }
  }
  c = lana(b, N, V0, mix(.6, 1., pun.x), 1.); let raya = abs(o.y - (-.75 + .10 * max(0., o.z - 2.) - .06 * max(0., 3. - o.z))); if (o.z > 1.5 && !plana && ma < 2) { c = mix(c, vec3f(.03, .02, .03), smoothstep(.10, .05, raya)); }
  return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.));
}`;

// por dónde va, según el metro de Brinco: [metro, sitio]. El centro del rizo es la media de sus puntos
const RIZO = [446, 546], C = (() => { let s = [0, 0, 0]; for (let d = RIZO[0]; d < RIZO[1]; d++) s = v.mas(s, curva(d).p, 0.01); return s; })(), A = (() => { const c = curva(RIZO[0]); return v.cruz(c.t, c.n); })();
const deLado = (a, y) => v.mas(v.mas(C, A, a), [0, 1, 0], y);
// cruza el rizo por su ojo justo cuando Brinco va a subirlo, y al salir lo espera a la izquierda
const RUTA = [[340, deLado(130, 34)], [405, deLado(44, 9)], [428, deLado(13, 2)], [442, deLado(-4, 0)], [458, deLado(-34, 3)], [510, deLado(-74, 24)], [555, sitio(618, -30, 18)], [590, sitio(640, -20, 9)], [615, sitio(653, -17, 7)], [640, sitio(677, -17, 9)], [700, sitio(760, -34, 30)]];
export const enRuta = (d) => { const n = RUTA.length; let i = 0; while (i < n - 2 && d > RUTA[i + 1][0]) i++; const [a, b, c, e] = [i - 1, i, i + 1, i + 2].map((j) => RUTA[min(n - 1, max(0, j))]), h = c[0] - b[0], u = min(1, max(0, (d - b[0]) / h)), tan = (p, q) => v.por(v.menos(q[1], p[1]), h / (q[0] - p[0] || 1)), m = tan(a, c), o = tan(b, e), u2 = u * u, u3 = u2 * u; return [0, 1, 2].map((x) => b[1][x] * (2 * u3 - 3 * u2 + 1) + m[x] * (u3 - 2 * u2 + u) + c[1][x] * (3 * u2 - 2 * u3) + o[x] * (u3 - u2)); };
const matriz = (d, o, a = 0) => { const p = enRuta(d), f = v.norma(v.menos(enRuta(d + 2), enRuta(d - 2))), x = v.norma(v.cruz([0, 1, 0], f)), y = v.cruz(f, x); o.set([...x, 0, ...y, 0, ...f, 0, ...p, 1], a); };

export async function creaBallena(k, tunel) {
  const m = malla((x, y, z) => min(forma3d(x, y, z), ojo(x, y, z), suaveMin(9, parpado(x, y, z), 0.1)), { lo: [-10.4, -5.6, -15.6], hi: [10.4, 5.4, 13.8], paso: 0.24, color: (x, y, z) => [1, 1, 1, ojo(x, y, z) < 0.06 ? 2 : y < boca(z) && z > -5 && abs(x) < 3.9 ? 1 : 0] });
  const U = GPUBufferUsage, vb = k.bufer(m.datos, U.VERTEX), ib = k.bufer(m.indices, U.INDEX), D = new Float32Array(36), u = k.bufer(D, U.UNIFORM), L = k.forma('b', 3), g = k.grupo(L, [u]), f4 = (shaderLocation, offset, format) => ({ shaderLocation, offset, format });
  const p = await k.pinta(BALLENA, k.capa(k.L0, L), { n: 'ballena', pro: true, cara: 'back', buffers: [{ arrayStride: 40, attributes: [f4(0, 0, 'float32x3'), f4(1, 12, 'float32x3'), f4(2, 24, 'float32x4')] }] }); let ant = null;
  return {
    nombre: 'ballena',
    prepara(f) { const d = tunel.ve.d; matriz(d, D); matriz(tunel.corte || ant === null ? d : ant, D, 16); D.set([f.t, f.tAnt, 0, 0], 32); ant = d; k.G.queue.writeBuffer(u, 0, D); },
    opaco(q, f) { if (tunel.ve.d < 345) return; q.setPipeline(p); q.setBindGroup(1, g); q.setVertexBuffer(0, vb); q.setIndexBuffer(ib, 'uint32'); q.drawIndexed(m.indices.length); f.cuenta(m.indices.length / 3); },
  };
}
