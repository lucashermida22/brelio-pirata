// Lo que asienta unas cosas sobre otras: luz tapada en rincones y sombra corta del sol, igual para todas las piezas, sacadas de la profundidad ya pintada.
//   Rincones: horizontes por rebanadas (Jiménez y otros, «Practical Real-Time Strategies for Accurate Indirect Occlusion», 2016). Solo quita luz de alrededor, no la del sol.
//   Se multiplica sobre la imagen; la bruma de delante no se oscurece. Dos rebanadas con ruido: el suavizado las promedia.
import { PINTADO } from './comun.wgsl.js';
export const CONTACTO = PINTADO + /* wgsl */`
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { return V(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
fn enP(s: vec2f) -> vec3f { let q = clamp(s, vec2f(0.), M.tam.xy - 1.); return rayo(floor(q) + .5) * zEscena(q); }      // desde la cámara, en ejes del mundo
fn dentro(s: vec2f) -> bool { return all(s >= vec2f(0.)) && all(s < M.tam.xy); }
@fragment fn fs(v: V) -> @location(0) vec4f {
  let s = v.s.xy; let d = textureLoad(tPro, vec2i(s), 0); if (d <= 0.) { discard; } let z = lejos(d); if (z > 260.) { discard; }
  let P = enP(s); let a = enP(s + vec2f(1., 0.)) - P; let b = P - enP(s - vec2f(1., 0.)); let c = enP(s + vec2f(0., 1.)) - P; let e = P - enP(s - vec2f(0., 1.));
  let t = M.tam.xy - 1.;      // en el borde de la imagen solo hay vecino por un lado
  var N = normalize(cross(select(b, a, s.x < 1. || (s.x < t.x && dot(a, a) < dot(b, b))), select(e, c, s.y < 1. || (s.y < t.y && dot(c, c) < dot(e, e))))); let ver = -normalize(P); if (dot(N, ver) < 0.) { N = -N; }
  let R = clamp(z * .05, .5, 6.); let pun = M.tam.x * .5 / M.r.w; let rp = min(R / z * pun, M.tam.y * .12); let g = grano(s); let g2 = fract(g * 7.31 + f32(u32(s.x) & 3u) * .25);
  var ao = 0.;
  if (rp < 1.5) { ao = 1.; } else { for (var k = 0; k < 2; k++) {
    let f = (f32(k) + g) * PI * .5; let di = vec2f(cos(f), sin(f)); let T0 = M.r.xyz * di.x - M.u.xyz * di.y; let eje = normalize(cross(T0, ver)); let T = cross(ver, eje); let Np = N - eje * dot(N, eje); let ln = max(length(Np), 1e-4); let n = sign(dot(Np, T)) * acos(clamp(dot(Np, ver) / ln, -1., 1.));
    var h = vec2f(cos(n + PI * .5), cos(n - PI * .5));      // x hacia +di, y hacia -di; el horizonte nunca baja del plano de la superficie
    for (var j = 0; j < 5; j++) { let q = (f32(j) + g2) / 5.; let o = di * max(q * q * rp, 1.2 + f32(j));
      let A = enP(s + o) - P; let la = length(A); if (dentro(s + o)) { h.x = max(h.x, mix(h.x, dot(A, ver) / max(la, 1e-4), sat(2. - 2. * la / R))); }
      let B = enP(s - o) - P; let lb = length(B); if (dentro(s - o)) { h.y = max(h.y, mix(h.y, dot(B, ver) / max(lb, 1e-4), sat(2. - 2. * lb / R))); } }
    let h1 = n + min(acos(clamp(h.x, -1., 1.)) - n, PI * .5); let h2 = n + max(-acos(clamp(h.y, -1., 1.)) - n, -PI * .5);
    ao += ln * .25 * (-cos(2. * h1 - n) + cos(n) + 2. * h1 * sin(n) - cos(2. * h2 - n) + cos(n) + 2. * h2 * sin(n));
  } ao = clamp(ao * .5, 0., 1.); }
  // la luz que rebota dentro del rincón, para que no quede gris de hollín
  ao = max(ao, ((ao * .52 - .55) * ao + 1.03) * ao);
  // sombra corta: lo que la sombra general no llega a separar (garras, hojas, cantos)
  let p = P + M.cam.xyz; let L = M.sol.xyz; let lam = sat(dot(N, L)); let so = solMontana1(p + N * .4) * solDragon1(p + N * .1) * lam; var cor = 1.;
  if (so > .02) { let lar = R * .5; for (var j = 1; j <= 8; j++) { let q = P + N * z * .0015 + L * lar * (f32(j) - g) / 8.; let w = dot(q, M.f.xyz); if (w < M.cam.w) { break; } let e2 = vec2f(dot(q, M.r.xyz) / M.r.w, dot(q, M.u.xyz) / M.u.w) / w; if (any(abs(e2) > vec2f(1.))) { break; } let dz = w - zEscena((e2 * vec2f(.5, -.5) + .5) * M.tam.xy); if (dz > z * .002 && dz < lar * .6) { cor = 0.; break; } } }
  let dir = so * lum(ESOL); let par = dir / (dir + 1.4); let baja = mix(1., mix(ao, cor, par), smoothstep(260., 150., z));
  return vec4f(bruma(s * M.tam.zw, z).rgb * (1. - baja), baja);
}`;
