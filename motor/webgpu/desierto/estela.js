// Arena que levanta algo que pasa rasante: bocanadas que saltan del suelo, se abren hacia los lados, frenan y se las lleva el viento.
//   const e = creaEstela(k, { alto, ruta, viento, brotes, fuerza, vida, cerca })      ruta(t) → { pos, vel } del que pasa en ese segundo, o null si no está
//   brotes            [{ t, x, z }] por orden: arena que salta del suelo en un sitio y un segundo fijos (surcos.js)
//   cerca             entre qué metros de la cámara se borra, para que no la tape
// Cada bocanada nace en un segundo fijo y su sitio sale de una fórmula, así que cualquier instante se puede pintar sin haber pintado los anteriores.
const CADA = 1 / 90, VIDA = 3.6, POR = 4, ALTO = 26, ANCHO = 9;

const NUBE = /* wgsl */`
@group(1) @binding(1) var tPro: texture_depth_2d;
struct Bo { p: vec4f, v: vec4f };      // sitio y radio; edad, cuánta arena, semilla y pie
@group(2) @binding(0) var<storage, read> bocanadas: array<Bo>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) c: vec4f, @location(3) @interpolate(flat) v: vec4f };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let b = bocanadas[i]; if (dot(b.p.xyz - M.cam.xyz, M.f.xyz) < CERCA0) { return V(vec4f(0., 0., -1., 1.), b.p.xyz, vec2f(2.), b.p, b.v); } let q = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(-1., 1.), vec2f(-1., 1.), vec2f(1., -1.), vec2f(1., 1.))[v];
  let p = b.p.xyz + normalize(M.r.xyz) * q.x * b.p.w + normalize(M.u.xyz) * q.y * b.p.w; return V(M.vp * vec4f(p, 1.), p, q, b.p, b.v);
}
fn humo(p: vec3f, z: f32, l: f32) -> f32 { let n = textureSampleLevel(tRui, sRep, p / 11. + z, l).b; return n * .52 + textureSampleLevel(tRui, sRep, p / 3.7 + z * 1.7 + n * .12, l).b * .31 + textureSampleLevel(tRui, sRep, p / 1.2 - z, l).b * .17; }
@fragment fn fs(v: V) -> Sale {
  let r2 = dot(v.uv, v.uv); if (r2 > 1.) { discard; }
  let c = v.p - M.cam.xyz; let z = dot(c, M.f.xyz); let zp = textureLoad(tPro, vec2i(v.s.xy), 0); let zf = 1. / max(zp * (M.f.w - M.cam.w) / (M.f.w * M.cam.w) + 1. / M.f.w, 1e-6);
  // el punto de la bola que mira a la cámara: el dibujo del humo y la luz salen de ahí, no de una tarjeta plana
  let N = normalize(normalize(M.r.xyz) * v.uv.x + normalize(M.u.xyz) * v.uv.y - M.f.xyz * sqrt(1. - r2)); let R = v.c.w; let p = v.c.xyz + N * R; let L = M.sol.xyz;
  let q = p - vec3f(2.6 * M.t.x, 1.1 * v.v.x, -.8 * M.t.x); let n = humo(q, v.v.z * .06, 0.); let e = 1. - r2;
  var d = smoothstep(.22, .86, n * .95 + e * .22 - .04) * e * e * 1.25 * v.v.y; d *= smoothstep(-.1, R * .5 + .3, v.p.y - v.v.w + R * .15) * smoothstep(0., R * .6 + .3, zf - z) * smoothstep(CERCA0, CERCA1, z);
  let a = 1. - exp(-d); if (a < .003) { discard; }
  // cuánta arena queda entre este punto y el sol, a ojo: la mitad de la bola que le da la espalda y los grumos que tiene delante
  let ta = exp(-max(0., .5 - dot(N, L) * .16 + (humo(q + L * 1.6, v.v.z * .06, 1.) - n) * 4.) * min(v.v.y, 2.) * 1.7); let al = solMontana1(p) * mix(.25, 1., solDragon1(p));
  let m = dot(c / length(c), L); let A = vec3f(.90, .53, .29);
  let lu = A * (ESOL * PI * al * (ta * (fase(m, .62) * .75 + fase(m, .05) * .55) + .03) + cielo(normalize(vec3f(N.x * .4, 1., N.z * .4)), 7.) * mix(.42, .22, al) * (.65 + .35 * N.y) + ESOL * .05 * al + dot(ESOL, vec3f(.21, .72, .07)) * vec3f(.045, .055, .066) * (1. - al));
  return Sale(vec4f(lejania(lu, c) * a, a), vec4f(vel(p, p), 0., a * .5));
}`;

const azar = (i, k) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export async function creaEstela(k, { alto, ruta, viento, brotes = [], fuerza = 1, vida = VIDA, cerca = [1, 6] }) {
  const { G } = k, B = GPUBufferUsage, MAX = Math.ceil(VIDA / CADA) * POR + brotes.length, dat = new Float32Array(MAX * 8), b = G.createBuffer({ size: dat.byteLength, usage: B.STORAGE | B.COPY_DST });
  const L2 = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { type: 'read-only-storage' } }] }), g2 = k.grupo(L2, [b]), p = await k.pinta(NUBE.replaceAll('CERCA0', cerca[0].toFixed(1)).replace('CERCA1', cerca[1].toFixed(1)), k.capa(k.L0, k.Lpin, L2), { n: 'arena que levanta', mezcla: true });
  const nacidas = new Map(); let n = 0;
  // Al nacer: dónde, con qué empuje y cuánta. El aire que baja del ala pega en el suelo y sale hacia fuera; el paso arrastra algo hacia delante.
  function nace(i) {
    const t0 = i * CADA, r = ruta(t0), l = []; if (!r) return l; const [x, y, z] = r.pos, [vx, , vz] = r.vel, v = Math.hypot(vx, vz) || 1, dx = vx / v, dz = vz / v, corre = Math.min(1, v / 30);
    for (let j = 0; j < POR; j++) {
      const a = (m) => azar(i * POR + j, m), lado = (a(0) * 2 - 1), w = Math.sign(lado) * Math.sqrt(Math.abs(lado)) * ANCHO, px = x - dz * w - dx * a(1) * 3, pz = z + dx * w - dz * a(1) * 3, s = alto(px, pz), f = Math.max(0, 1 - (y - s - 3) / (ALTO - 3)) ** 1.15 * corre; if (f < 0.02) continue;
      const fuera = (0.4 + a(2)) * 7 * f * Math.sign(lado), arr = v * (0.06 + 0.16 * a(3)) * f; l.push({ t0, x: px, z: pz, y: s, vx: -dz * fuera + dx * arr, vz: dx * fuera + dz * arr, vy: (1.5 + 10 * a(4) ** 2.2) * f, r: 0.5 + 0.9 * a(5), g: 1.6 + 2.6 * a(6), f: fuerza * f * (0.35 + 0.65 * a(7)), s: a(8), vida: vida * (0.55 + 0.45 * a(9)) });
    }
    return l;
  }
  const saltan = brotes.map((o, i) => { const a = (m) => azar(i, m + 40), g = a(0) * 6.283, v = 1 + 3 * a(1); return { t0: o.t, x: o.x, z: o.z, y: alto(o.x, o.z), vx: Math.cos(g) * v, vz: Math.sin(g) * v, vy: 2 + 9 * a(2) ** 1.6, r: 0.4 + 0.5 * a(3), g: 0.9 + 2 * a(4), f: 0.22 + 0.3 * a(5), s: a(6), vida: 1 + 1.1 * a(7) }; });
  return {
    prepara(f) {
      const t = f.t, i1 = Math.floor(t / CADA), i0 = i1 - Math.floor(VIDA / CADA), C = f.cam.pos, F = f.cam.f, l = []; if (f.corte) nacidas.clear();
      const una = (o) => {
        const e = t - o.t0, u = e / o.vida; if (u >= 1 || e <= 0) return; const q = (1 - Math.exp(-1.7 * e)) / 1.7, ar = e - q, x = o.x + o.vx * q + viento[0] * 3.2 * ar, z = o.z + o.vz * q + viento[1] * 3.2 * ar, s = alto(x, z), R = o.r + o.g * (1 - Math.exp(-1.5 * e)) + 0.45 * e;
        const y = s + R * 0.35 + Math.max(0, o.vy * q - 0.35 * e * e), op = o.f * 3.4 * (o.r * 1.7 / R) ** 0.8 * Math.min(1, e / 0.2) * (1 - u) ** 1.3; l.push([(x - C[0]) * F[0] + (y - C[1]) * F[1] + (z - C[2]) * F[2], x, y, z, R, e, op, o.s, s]);
      };
      for (const i of nacidas.keys()) if (i < i0 || i > i1) nacidas.delete(i);
      for (let i = i0; i <= i1; i++) {
        if (!nacidas.has(i)) nacidas.set(i, nace(i));
        nacidas.get(i).forEach(una);
      }
      saltan.forEach(una);
      l.sort((a, c) => c[0] - a[0]); n = Math.min(MAX, l.length); for (let i = 0; i < n; i++) dat.set(l[i].slice(1), i * 8);      // de lejos a cerca
      if (n) G.queue.writeBuffer(b, 0, dat, 0, n * 8);
    },
    agua(q) { if (!n) return; q.setPipeline(p); q.setBindGroup(2, g2); q.draw(6, n); },
    get cuantas() { return n; },
    fuera() { b.destroy(); },
  };
}
