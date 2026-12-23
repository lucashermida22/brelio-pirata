// Un puñado de arena: lo que cabe en una mano que se cierra, y lo que se le va escapando entre los dedos.
//   const p = creaPunado(k, { mano, suelo, viento, cierra, abre, granos, talla })      es una pieza del motor
//     mano(t)      matriz de la mano en el mundo (columnas); el puñado cabe en una bola de radio 1 de ese sitio
//     cierra       segundo en que la mano se cierra;  abre: cuándo ha soltado casi todo
// Cada grano sabe desde el principio en qué segundo se cae y desde dónde; el resto lo hace la gráfica con una fórmula, así que no cuesta procesador.
import { PINTADO } from '../comun.wgsl.js';

const azar = (i, k) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const en = (m, p, w = 1) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i] * w);

const GRANOS = /* wgsl */`
struct Gr { p: vec4f, v: vec4f, l: vec4f };      // dónde y cuándo se suelta; con qué empuje y a qué altura está el suelo; su sitio en la mano y su tamaño
struct Pu { m: mat4x4f, a: mat4x4f, t: vec4f, w: vec4f };      // la mano ahora y antes; segundo, el anterior, cierra; viento
@group(2) @binding(0) var<storage, read> granos: array<Gr>; @group(2) @binding(1) var<uniform> PU: Pu;
struct V { @builtin(position) s: vec4f, @location(0) uv: vec2f, @location(1) p: vec3f, @location(2) @interpolate(flat) q: vec3f, @location(3) @interpolate(flat) N: vec4f, @location(4) @interpolate(flat) l: vec2f };
fn cae(g: Gr, t: f32, m: mat4x4f) -> vec3f {
  let e = t - g.p.w; if (e < 0.) { return (m * vec4f(g.l.xyz, 1.)).xyz; }
  let k = 1.1; let q = (1. - exp(-k * e)) / k; return g.p.xyz + g.v.xyz * q + vec3f(PU.w.x, 0., PU.w.z) * (e - q) * 1.6 - vec3f(0., 9.8 / k * (e - q), 0.);      // el aire lo frena
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let g = granos[n]; let p = cae(g, PU.t.x, PU.m); let nada = V(vec4f(0., 0., -1., 1.), vec2f(2.), p, p, vec4f(0.), vec2f(0.)); let e = PU.t.x - g.p.w; if (PU.t.x < PU.t.z || p.y < g.v.w || e > 2.6) { return nada; }
  let z = dot(p - M.cam.xyz, M.f.xyz); if (z < .15) { return nada; } let pt = 2. * z * M.u.w * M.tam.w; let R = max(g.l.w, pt * .75);      // lo que mide un punto de la imagen a esa distancia
  // en la foto un grano que cae es una raya: lo que recorre con el obturador abierto
  let c = cae(g, PU.t.x - 1. / 110., PU.a); var d = p - c; d -= M.f.xyz * dot(d, M.f.xyz); let l = select(0., length(d), e > 0.); let U = select(normalize(M.u.xyz), d / max(l, 1e-5), l > 1e-4); let S = normalize(cross(U, M.f.xyz));
  let uv = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(-1., 1.), vec2f(-1., 1.), vec2f(1., -1.), vec2f(1., 1.))[i]; let w = p + S * uv.x * R + U * uv.y * (R + l * .5) - M.f.xyz * R;
  let a = azar(n); let fuera = normalize((PU.m * vec4f(g.l.xyz, 0.)).xyz + (a.xyz - .5) * .4 * length(PU.m[0].xyz)); let N = select(normalize(a.xyz * 2. - 1.), fuera, e < 0.);
  return V(M.vp * vec4f(w, 1.), uv, w, p - cae(g, PU.t.y, PU.a), vec4f(N, a.w), vec2f(sqrt(g.l.w / R) * R / (R + l * .35), smoothstep(2.6, 1.6, e)));
}
@fragment fn fs(v: V) -> Sale {
  let r = dot(v.uv, v.uv); if (r > 1.) { discard; } let c = v.p - M.cam.xyz; let z = dot(c, M.f.xyz); if (zEscena(v.s.xy) < z - .02) { discard; }
  let L = M.sol.xyz; let A = mix(vec3f(.46, .235, .105), vec3f(.74, .43, .20), v.N.w); let al = solMontana1(v.p) * solDragon1(v.p + L * .25); let m = dot(c / length(c), L);
  let lu = A * (ESOL * al * (max(dot(v.N.xyz, L), 0.) * .85 + .12 + 1.4 * pow(max(m, 0.), 6.)) + cielo(vec3f(0., 1., 0.), 7.) * (.55 + .3 * v.N.y)) + ESOL * al * step(.985, v.N.w) * .5;      // unos pocos miran justo al sol y chispean
  let a = v.l.x * v.l.y * smoothstep(1., .35, r); return Sale(vec4f(conBruma(lu, v.s.xy * M.tam.zw, z) * a, a), vec4f(vel(v.p, v.p - v.q), 0., a * .5));
}`;

export async function creaPunado(k, { mano, suelo, viento = [0, 0], cierra, abre, granos = 20000, talla = 0.0095 }) {
  const { G } = k, B = GPUBufferUsage, dat = new Float32Array(granos * 12), CADA = 1 / 120, guarda = new Map(), manoEn = (t) => { const i = Math.round(t / CADA); if (!guarda.has(i)) guarda.set(i, new Float32Array(mano(i * CADA))); return guarda.get(i); };
  for (let i = 0; i < granos; i++) {
    const a = (m) => azar(i, m), th = a(0) * 6.283, y = a(1) * 2 - 1, r = Math.cbrt(0.35 + 0.65 * a(2)), s = Math.sqrt(1 - y * y), l = [Math.cos(th) * s * r, y * r, Math.sin(th) * s * r];
    // al cerrar rebosa; luego sigue saliendo un hilo, a tirones
    const x = a(3), t0 = cierra + 0.1 + (abre - cierra) * (x < 0.45 ? (x / 0.45) * 0.3 : 0.3 + ((x - 0.45) / 0.55) ** 1.4 * 0.9) + 0.03 * Math.sin(i), m = manoEn(t0), m2 = manoEn(t0 + 0.05), hueco = Math.floor(a(4) * 5) / 5 - 0.4;      // sale por los huecos entre dedos
    const sale = [hueco * 1.7 + (a(5) - 0.5) * 0.22, -0.75 - 0.2 * a(6), (a(7) - 0.5) * 1.5], p = en(m, sale), p2 = en(m2, sale), v = p2.map((q, j) => ((q - p[j]) / 0.05) * 0.5 + (a(8 + j) - 0.5) * 0.35);
    dat.set([...p, t0, ...v, suelo(p[0] + v[0] * 0.5, p[2] + v[2] * 0.5), ...l, talla * (0.6 + 0.9 * a(11) ** 3 + (a(12) > 0.985 ? 0.9 : 0))], i * 12);
  }
  const b = k.bufer(dat, B.STORAGE), u = new Float32Array(40), bu = k.bufer(u, B.UNIFORM), L2 = k.forma('r b', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT), g2 = k.grupo(L2, [b, bu]), p = await k.pinta(PINTADO + GRANOS, k.capa(k.L0, k.Lpin, L2), { n: 'puñado', mezcla: true });
  let toca = false;
  return {
    prepara(f) { toca = f.t >= cierra && f.t < abre + 3.5; if (!toca) return; u.set(mano(f.t), 0); u.set(mano(f.corte ? f.t : f.tAnt), 16); u.set([f.t, f.corte ? f.t : f.tAnt, cierra, 0, viento[0], 0, viento[1], 0], 32); G.queue.writeBuffer(bu, 0, u); },
    agua(q) { if (!toca) return; q.setPipeline(p); q.setBindGroup(2, g2); q.draw(6, granos); },
  };
}
