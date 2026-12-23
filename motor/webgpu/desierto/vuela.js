// Arena que el viento arranca de las crestas: penachos bajos que salen del filo a sotavento, con rachas que recorren la duna.
//   const v = creaVuela(k, { filos, viento, orilla })      filos: Float32Array de x, z, altura sin ondulación y fuerza, dentro de una vuelta del mapa
// Cada penacho es una tarjeta larga que gira para mirar a la cámara; el humo de dentro es ruido que corre con el viento, así que todo sale del segundo t.
import { VUELTA, ondaJS } from './campo.wgsl.js';

const MAX = 7000, LEJOS = 1500, CASILLAS = 32, CASILLA = VUELTA / CASILLAS;

const PENACHO = /* wgsl */`
@group(1) @binding(1) var tPro: texture_depth_2d;
struct Pe { p: vec4f };      // pie en el filo y fuerza
@group(2) @binding(0) var<storage, read> penachos: array<Pe>; @group(2) @binding(1) var<uniform> viento: vec4f;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) a: vec4f };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let P = penachos[i]; let z = azar((i32_(P.p.x) * 7919u) ^ (i32_(P.p.z) * 104729u)); let q = array<vec2f, 6>(vec2f(0., 0.), vec2f(1., 0.), vec2f(0., 1.), vec2f(0., 1.), vec2f(1., 0.), vec2f(1., 1.))[v];
  let W = vec3f(viento.x, 0., viento.y); let l = mix(14., 34., z.x) * (.6 + .4 * P.p.w); let me = P.p.xyz + W * l * .5 + vec3f(0., 1., 0.); let d = normalize(me - M.cam.xyz); let dis = distance(me, M.cam.xyz);
  // racha: una ola de viento que cruza la duna
  let ra = textureSampleLevel(tRui, sRep, vec3f((P.p.xz - viento.xy * viento.z * M.t.x) / 420., .37), 0.).b; let ho = textureSampleLevel(tRui, sRep, vec3f((P.p.xz - viento.xy * viento.z * M.t.x) / 90., .81), 0.).b;
  let f = P.p.w * max(1., dis / 260.) * smoothstep(.40, .66, ra * .65 + ho * .35) * smoothstep(${LEJOS}., ${LEJOS * 0.6}., dis) * smoothstep(3., 14., dis);
  let up = normalize(cross(W, d) + vec3f(0., 1e-3, 0.)) * sign(cross(W, d).y + 1e-4);
  // visto desde arriba, el ancho corre a lo largo del filo: ahí cada tarjeta se ensancha hasta pisar a sus vecinas y juntas hacen un velo
  let tum = 1. - abs(up.y); let ce = mix(.32, .5, tum); let alto = mix(mix(2.2, 10., tum), mix(7., 13., tum), q.x) * (.7 + .6 * z.y); let p = P.p.xyz + W * (q.x * l - 1.2) + vec3f(0., q.x * q.x * (1.4 - 2.6 * (1. - z.z)), 0.) + up * (q.y - ce) * alto;
  // de punta, la tarjeta sería un pelo: ahí se apaga
  if (f < .01) { return V(vec4f(0., 0., -1., 1.), p, q, vec4f(0.)); } return V(M.vp * vec4f(p, 1.), p, q, vec4f(f * mix(1., .42, tum) * smoothstep(.12, .45, length(cross(W, d))), ce, l, alto));
}
fn i32_(x: f32) -> u32 { return bitcast<u32>(i32(floor(x))); }
@fragment fn fs(v: V) -> Sale {
  let t = M.t.x * viento.z; let r = v.p - vec3f(viento.x, 0., viento.y) * t; let c = v.p - M.cam.xyz; let dis = length(c); let z = dot(c, M.f.xyz);
  // el humo se lee en el sitio del mundo, no en la tarjeta: así pasa de una a otra sin corte
  let e = vec2f(dot(v.p.xz, viento.xy) - t, dot(v.p.xz, vec2f(-viento.y, viento.x))); let n1 = textureSampleLevel(tRui, sRep, vec3f(e.x / 44., e.y / 17., v.p.y / 15.), 0.).b; let n2 = textureSampleLevel(tRui, sRep, vec3f(e.x / 13., e.y / 5.5 + n1 * .5, v.p.y / 4.), 0.).b; let n3 = textureSampleLevel(tRui, sRep, r / 3.1, max(log2(dis * M.u.w * M.tam.w * 80.), 0.)).b;
  let hi = (v.uv.y - v.a.y) / mix(mix(.20, .30, (v.a.y - .32) / .18), mix(.66, .36, (v.a.y - .32) / .18), v.uv.x); var d = exp(-hi * hi * 2.2) * smoothstep(0., .06, v.uv.x) * exp(-2.6 * v.uv.x) * smoothstep(1., .7, v.uv.x) * smoothstep(0., .1, v.uv.y) * smoothstep(1., .8, v.uv.y);
  d *= smoothstep(.34, .76, n1 * .5 + n2 * .34 + n3 * .16) * 2.2;
  let zp = textureLoad(tPro, vec2i(v.s.xy), 0); let zf = 1. / max(zp * (M.f.w - M.cam.w) / (M.f.w * M.cam.w) + 1. / M.f.w, 1e-6); d *= smoothstep(0., 1.6, zf - z);
  let al = solMontana1(v.p); let a = (1. - exp(-d * v.a.x * viento.w * mix(.35, 1., al))); if (a < .002) { discard; }
  let m = dot(c / dis, M.sol.xyz); let A = vec3f(.86, .54, .30); let lu = A * (ESOL * PI * mix(.12, 1., al) * (fase(m, .72) * .55 + fase(m, .1) * .45) * 1.25 + cielo(vec3f(0., 1., 0.), 7.) * .55 + ESOL * .06);
  return Sale(vec4f(lejania(lu, c) * a, a), vec4f(vel(v.p, v.p), 0., a * .5));
}`;

// Busca los filos vivos: lo más alto de su línea de viento, con una cara que cae de verdad justo detrás
// y a los que les da el sol: los demás soltarían humo encendido dentro de una sombra
export function buscaFilos(H, lado, paso, viento, sol) {
  const L = [], m = lado - 1, en = (x, y) => { const o = ((y & m) * lado + (x & m)) * 2; return Math.min(H[o], H[o + 1]); }, [a, b, c, d] = [3, 24].flatMap((n) => viento.map((v) => Math.round(v * n)));
  const hl = Math.hypot(sol[0], sol[2]), sx = sol[0] / hl, sz = sol[2] / hl, sube = (sol[1] / hl) * paso;
  const alSol = (x, y, h) => { for (let s = 3; s < 420; s += 1 + (s >> 4)) { const a = h + 0.8 + s * sube; if (a > 260) return true; if (en(Math.round(x + sx * s), Math.round(y + sz * s)) > a) return false; } return true; };
  for (let y = 0; y < lado; y++) for (let x = y & 1; x < lado; x += 2) {
    const h = en(x, y); if (h - en(x + a, y + b) < 1.4 || h < en(x - a, y - b) - 0.12 || !alSol(x, y, h)) continue;
    L.push((x + 0.5) * paso, (y + 0.5) * paso, h, Math.min(1, Math.max(0.15, (h - en(x - c, y - d)) / 14)));
  }
  return new Float32Array(L);
}

export async function creaVuela(k, { filos, viento, orilla, fuerza = 0.7, corre = 9 }) {
  const { G } = k, B = GPUBufferUsage, c = Array.from({ length: CASILLAS * CASILLAS }, () => []), al = (v) => Math.min(CASILLAS - 1, Math.floor(v / CASILLA));
  for (let i = 0; i < filos.length; i += 4) c[al(filos[i + 1]) * CASILLAS + al(filos[i])].push(i);
  const dat = new Float32Array(MAX * 4), b = G.createBuffer({ size: dat.byteLength, usage: B.STORAGE | B.COPY_DST }), VF = 3;
  const L2 = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { type: 'read-only-storage' } }, { binding: 1, visibility: VF, buffer: {} }] }), g2 = k.grupo(L2, [b, k.bufer(new Float32Array([...viento, corre, fuerza]), B.UNIFORM)]);
  const p = await k.pinta(PENACHO, k.capa(k.L0, k.Lpin, L2), { n: 'arena que vuela', mezcla: true }); let n = 0;
  const R = Math.ceil(LEJOS / CASILLA), orden = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) orden.push([i, j]); orden.sort((a, b2) => Math.hypot(...a) - Math.hypot(...b2));      // de cerca a lejos, por si no caben todos
  return {
    prepara(f) {
      const [x, , z] = f.cam.pos, F = f.cam.f, cx = Math.floor(x / CASILLA), cz = Math.floor(z / CASILLA); n = 0;
      for (const [i, j] of orden) {
        const X = cx + i, Z = cz + j, mx = ((X % CASILLAS) + CASILLAS) % CASILLAS, mz = ((Z % CASILLAS) + CASILLAS) % CASILLAS, ox = (X - mx) * CASILLA, oz = (Z - mz) * CASILLA, dx = (X + 0.5) * CASILLA - x, dz = (Z + 0.5) * CASILLA - z;
        if (Math.hypot(dx, dz) > LEJOS + CASILLA || dx * F[0] + dz * F[2] < -CASILLA) continue;
        for (const o of c[mz * CASILLAS + mx]) { if (n >= MAX) break; const px = filos[o] + ox, pz = filos[o + 1] + oz, d = Math.hypot(px - x, pz - z); if (d > LEJOS || (d > 260 && ((o >> 2) * 0.618) % 1 > 260 / d)) continue; dat[n * 4] = px; dat[n * 4 + 1] = filos[o + 2] + ondaJS(px, pz, orilla); dat[n * 4 + 2] = pz; dat[n * 4 + 3] = filos[o + 3]; n++; }
      }
      if (n) G.queue.writeBuffer(b, 0, dat, 0, n * 4);
    },
    agua(q) { if (!n) return; q.setPipeline(p); q.setBindGroup(2, g2); q.draw(6, n); },
    get cuantos() { return n; },
    fuera() { b.destroy(); },
  };
}
