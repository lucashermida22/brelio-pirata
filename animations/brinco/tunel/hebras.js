// Pieza: los hilos que salen de la cola de Brinco y corren hasta las agujas, los que asoman más allá marcando el camino, el que tira de él en el borde y las dos agujas gigantes.
import { COMUN_TUNEL, estado } from './comun.wgsl.js';
import { tubo, RED } from './carretera.js';

const HILOS = 8, GUIAS = 7;
const HEBRAS = COMUN_TUNEL + estado(1) + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) q: vec4f, @location(3) @interpolate(flat) c: vec4f, @location(4) m: vec2f };
struct Hilo { p: vec3f, r: f32 };
// i < ${HILOS}: de la cola a las agujas; luego, los sueltos de más allá; el último, el que tira del borde
fn hilo(i: u32, u: f32, A: Ahora) -> Hilo {
  let f = f32(i); let az = azar(i + 91u); var h: Hilo;
  if (i < ${HILOS}u) {
    let la = select(-1., 1., (i & 1u) == 1u); let d = mix(A.d - 1.2, A.frente + .8, u); let e = eje(d); let sale = smoothstep(0., 3.2, d - A.d + 1.2); let llega = smoothstep(.80, 1., u); let k = floor(f / 2.);
    let x = la * (T.a.x + .35 + k * .30 + .16 * sin(d * (.13 + az.x * .1) + A.t * 1.3 + az.y * 6.)); let y = .10 + k * .16 + .20 * sin(d * (.17 + .09 * az.z) - A.t * (1.8 + az.w) + az.x * 6.);
    let en = la * T.a.x * (.95 - k * .24); var p = e.p + e.r * mix(x, en, llega) + e.n * mix(y, 2.2 + .3 * sin(A.t * 9. + f), llega); h.p = mix(A.cola, p, sale) - e.n * 1.0 * sin(sale * PI) * step(sale, .999); h.r = .050 * mix(.45, 1., sale); return h;
  }
  if (i < ${HILOS + GUIAS}u) {
    let d = A.frente + .5 + pow(u, 1.25) * 165.; let e = eje(d); let g = f * .8976 + d * (.045 + .02 * az.x) + A.t * .35; let ab = mix(1., 2.1 + az.y * 1.8, smoothstep(0., .25, u)); let nace = (f - ${HILOS}. - 3.) / 3. * T.a.x;
    h.p = e.p + e.r * mix(nace, cos(g) * T.a.x * .55 * ab, smoothstep(0., .1, u)) + e.n * mix(1.9, sin(g) * 1.5 * ab, smoothstep(0., .1, u)); h.r = .13 * (1. - .4 * u); return h;
  }
  let la = sign(T.fin.y + 1e-4); let e = eje(A.d); let b = eje(A.d + 7.); let a0 = e.p + e.r * A.lado + e.n * (A.alto + 1.); let b0 = b.p - b.r * la * T.a.x * .2 + b.n * .1; let te = abs(T.fin.y); h.p = mix(a0, b0, u) + e.n * sin(u * PI) * (1. - te) * .9 + e.r * sin(u * 14. - A.t * 40.) * .10 * te * sin(u * PI); h.r = .09 * smoothstep(0., .12, te); return h;
}
@vertex fn vs(@location(0) uv: vec2f, @builtin(instance_index) i: u32) -> V {
  let A = ahora(); let a = hilo(i, uv.x, A); let b = hilo(i, min(uv.x + .004, 1.004), A); let c = hilo(i, uv.x - .004, A); let t = normalize(b.p - c.p + vec3f(1e-5)); let x = normalize(cross(t, vec3f(.13, .97, .2))); let y = cross(x, t); let an = uv.y * 2. * PI; let n = x * cos(an) + y * sin(an);
  let z = max(dot(a.p - M.cam.xyz, M.f.xyz), .1); let r = max(a.r, z * M.r.w * 1.1 / M.tam.x * step(.001, a.r));      // de lejos no baja de un punto: si no, parpadea
  let pa = hilo(i, uv.x, antes()); var o: V; o.p = a.p + n * r; o.n = n; o.s = M.vp * vec4f(o.p, 1.); o.m = vel(o.p, pa.p + n * r); o.q = vec4f(uv.x, an, a.r / r, f32(i)); let k = i32(i) % i32(T.c.z); o.c = vec4f(T.col[k].rgb, 0.); if (i >= ${HILOS}u && i < ${HILOS + GUIAS}u) { o.c.a = 1.; } return o;
}
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let la = select(260., 700., v.c.a > .5); let f = fract((v.q.y / (2. * PI) + v.q.x * la * .12) * 2.) - .5; let h = sqrt(max(1. - 4. * f * f, 0.)); let cerca = sat(1.5 - z / 18.);
  var c = lana(v.c.rgb * mix(1., .5 + .6 * h, cerca), normalize(v.n), V0, .9, 1.);
  if (v.c.a > .5) { let pul = pow(.5 + .5 * sin(v.q.x * 70. - T.c.x * 9. + v.q.w * 1.7), 6.); c = c * .8 + (v.c.rgb * .9 + vec3f(1., .55, .2) * .25) * (.35 + 2.6 * pul) * (1. - v.q.x * .6); if (grano(v.s.xy) > smoothstep(1., .72, v.q.x)) { discard; } }
  else { let pul = pow(.5 + .5 * sin(v.q.x * 26. - T.c.x * 14. + v.q.w * 2.1), 18.); c += (v.c.rgb + vec3f(1., .6, .25) * .4) * pul * 3.; }      // la lana corre hacia las agujas
  return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.));
}

// ---- agujas ----
fn aguja(uv: vec2f, i: u32, A: Ahora) -> array<vec3f, 2> {
  let la = select(-1., 1., i == 1u); let e = eje(A.frente); let L = T.a.x * 2. + 5.; let u = uv.x; let s = u * L; var r = .27 * smoothstep(0., .13, u + .015); let bo = (s - L + .62) / .62; if (bo > -1.) { r = max(r, .62 * sqrt(max(1. - bo * bo, 0.))); } let an = uv.y * 2. * PI;
  let ti = sin(A.t * 11. + la * 1.57); let ab = .20 + .07 * ti; let dir = normalize(e.r * la * cos(ab) + e.n * sin(ab) - e.t * .10 * la * ti); let y = normalize(cross(dir, e.t)); let z = cross(y, dir); let n = y * cos(an) + z * sin(an);
  let punta = e.p - e.r * la * (T.a.x * .92 + .3 * ti) + e.n * (1.25 + .22 * ti * la) + e.t * (.32 * la); let c = punta + dir * s; return array<vec3f, 2>(c + n * r, normalize(n + dir * select(0., bo * 1.2, bo > -.9)));
}
@vertex fn vsAguja(@location(0) uv: vec2f, @builtin(instance_index) i: u32) -> V { let a = aguja(uv, i, ahora()); let b = aguja(uv, i, antes()); var o: V; o.p = a[0]; o.n = a[1]; o.s = M.vp * vec4f(o.p, 1.); o.m = vel(o.p, b[0]); o.q = vec4f(uv, f32(i), 0.); o.c = vec4f(0.); return o; }
@fragment fn fsAguja(v: V) -> Sale {
  let N = normalize(v.n); let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let ve = ruidoS(vec3f(v.q.x * .7, v.q.y * 2., v.q.z * .3)).b; let an = sin((v.q.y * 9. + ve * 14.)) * .5 + .5; let base = mix(vec3f(.42, .17, .05), vec3f(.72, .38, .14), an * .6 + ve * .4) * select(1., .62, v.q.x > .93);
  let nv = sat(dot(N, V0)); var c = base * (ESOL * sat(dot(N, M.sol.xyz)) + espacio(N)); c += entorno(vec3f(.05), .28, nv) * cielo(reflect(-V0, N), 3.) * 1.6 + brillo(N, V0, M.sol.xyz, .30, vec3f(.05)) * ESOL * PI; c += vec3f(1., .5, .16) * .7 * smoothstep(.6, 0., v.q.x);
  return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.));
}`;

export async function creaHebras(k, tunel) {
  const L = k.forma('b', 3), capa = k.capa(k.L0, L), g = k.grupo(L, [tunel.u]), hilo = tubo(k, 230, 6), palo = tubo(k, 60, 16);
  const [pH, pA] = await Promise.all([k.pinta(HEBRAS, capa, { n: 'hebras', buffers: RED, pro: true }), k.pinta(HEBRAS, capa, { n: 'agujas', vs: 'vsAguja', fs: 'fsAguja', buffers: RED, pro: true })]);
  return {
    nombre: 'hebras',
    opaco(q, f) {
      q.setBindGroup(1, g); q.setPipeline(pH); q.setVertexBuffer(0, hilo.v); q.setIndexBuffer(hilo.i, 'uint16'); const teje = tunel.frente < tunel.fin, tira = Math.abs(tunel.tira) > 0.02;
      const pon = (de, n) => { q.drawIndexed(hilo.n, n, 0, 0, de); f.cuenta(hilo.n / 3 * n); };
      if (teje) pon(0, HILOS + GUIAS); if (tira) pon(HILOS + GUIAS, 1);
      if (teje) { q.setPipeline(pA); q.setVertexBuffer(0, palo.v); q.setIndexBuffer(palo.i, 'uint16'); q.drawIndexed(palo.n, 2); f.cuenta(palo.n / 3 * 2); }
    },
  };
}
