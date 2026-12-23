// Matas de esparto en las hoyas, donde la arena guarda algo de agua. Dan la escala del sitio: una mata mide medio metro.
//   const m = await creaMatas(k, { alto, hoya, viento })      alto(x, z): suelo;  hoya(x, z): altura sin la ondulación
// Se siembran por casillas al acercarse y siempre salen en el mismo sitio. De lejos, menos hojas y más anchas, con la misma mancha.
const CASILLA = 80, LEJOS = 1100, CERCA = 130, MAX = 6000;

const FORMA = /* wgsl */`
struct Ma { p: vec4f, n: vec4f };      // pie y altura; pendiente del suelo y azar
@group(1) @binding(0) var<storage, read> matas: array<Ma>; @group(1) @binding(1) var<uniform> U: vec4f;      // viento, hojas
`;
const MATA = FORMA + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let T = matas[i]; let h = v / 9u; let c = array<vec2f, 9>(vec2f(-1., 0.), vec2f(1., 0.), vec2f(-.8, .5), vec2f(1., 0.), vec2f(.8, .5), vec2f(-.8, .5), vec2f(-.8, .5), vec2f(.8, .5), vec2f(0., 1.))[v % 9u]; let z = azar(u32(T.n.z * 65535.) * 911u + h * 6151u); let y = azar(h * 7u + u32(T.n.z * 65535.));
  let a = z.x * 2. * PI; let d = vec2f(cos(a), sin(a)); let r = sqrt(z.y); let l = T.p.w * mix(.55, 1.1, z.z); let cae = mix(.12, 1.05, r * r) + .1 * y.x; let k = c.y; let b = vec2f(sin(cae * k * 1.3), cos(cae * k * 1.3)) * l * k;
  let me = sin(M.t.x * (3. + z.w * 2.) + z.x * 9. + T.p.x) * .05 + .06; let pie = d * r * T.p.w * .22; var p = T.p.xyz + vec3f(pie.x, dot(pie, T.n.xy) - .02, pie.y) + vec3f(d.x * b.x, b.y, d.y * b.x) + vec3f(U.x, 0., U.y) * me * l * k * k;
  let q = p - M.cam.xyz; let dis = length(q); let pun = 2. * M.u.w * M.tam.w * dis; let an = max(.0045, .09 / sqrt(U.z) * T.p.w * .22 * step(U.z, 30.) + pun * .30) * (1. - k * .75); let la = normalize(cross(q, vec3f(d.x * .3, 1., d.y * .3))); p += la * c.x * an;
  return V(M.vp * vec4f(p, 1.), p, normalize(vec3f(d.x * .8, .55, d.y * .8)), vec4f(k, z.w, y.y, T.n.w));
}
@fragment fn fs(v: V) -> Sale {
  let seca = smoothstep(.35, .8, v.c.y * .6 + v.c.z * .4); let A = mix(vec3f(.115, .125, .045), vec3f(.36, .27, .125), seca) * mix(.45, 1.1, v.c.x); let d = v.p - M.cam.xyz; let L = M.sol.xyz; let N = normalize(v.n);
  let so = solMontana1(v.p + L * 1.5) * mix(.35, 1., v.c.x); let ci = cielo(normalize(N + vec3f(0., .5, 0.)), 6.) * mix(.35, 1., v.c.x);
  // la hoja deja pasar luz: a contraluz brilla
  let C = A * (ESOL * so * (sat(dot(N, L) * .6 + .4) * .75 + pow(sat(dot(normalize(d), L)), 4.) * 1.1) + ci + vec3f(.47, .24, .12) * ESOL * L.y * .35 * so);
  return Sale(vec4f(conBruma(lejania(C, d), v.s.xy * M.tam.zw, min(dot(d, M.f.xyz), LEJOS)), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;
// sombra en la arena: una mancha rota, estirada hacia el lado contrario del sol
const SUELO = FORMA.replaceAll('@group(1)', '@group(2)') + /* wgsl */`
@group(1) @binding(1) var tPro: texture_depth_2d;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec2f, @location(2) @interpolate(flat) z: f32 };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let T = matas[i]; let c = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(-1., 1.), vec2f(-1., 1.), vec2f(1., -1.), vec2f(1., 1.))[v]; let L = M.sol.xyz; let hl = length(L.xz); let d = -L.xz / hl; let la = min(T.p.w * .85 * hl / L.y, 4.5);
  let r = T.p.w * .62; let g = d * (la * .5 + (la * .5 + r) * c.x) + vec2f(-d.y, d.x) * c.y * r; let p = T.p.xyz + vec3f(g.x, dot(g, T.n.xy) + .04, g.y); return V(M.vp * vec4f(p, 1.), p, vec2f((c.x * (la * .5 + r) + la * .5) / la, c.y), T.n.z);
}
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let zp = textureLoad(tPro, vec2i(v.s.xy), 0); let zf = 1. / max(zp * (M.f.w - M.cam.w) / (M.f.w * M.cam.w) + 1. / M.f.w, 1e-6);
  let n = textureSampleLevel(tRui, sRep, vec3f(v.q.x * .34, v.q.y * .55, v.z), max(log2(z * M.u.w * M.tam.w * 160.), 0.)).b; let u = clamp(v.q.x, 0., 1.); let e = length(vec2f(v.q.x - u, 0.) * 2.2 + vec2f(0., v.q.y / mix(.55, .95, u)));
  let a = smoothstep(1., .35, e + (n - .5) * 1.5 * u) * mix(.72, .30, u) * solMontana1(v.p + M.sol.xyz * 1.5) * smoothstep(.5 + z * .02, .1, abs(zf - z)); if (a < .01) { discard; } return Sale(vec4f(0., 0., 0., a), vec4f(0.));
}`;

export async function creaMatas(k, { alto, hoya, viento, quita = () => false }) {
  const { G } = k, B = GPUBufferUsage, dat = new Float32Array(MAX * 8), HOJAS = [110, 18], az = (a, b, c) => { let n = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
  const guarda = new Map(), b = G.createBuffer({ size: dat.byteLength, usage: B.STORAGE | B.COPY_DST });
  const siembra = (X, Z) => {
    const L = [], ox = X * CASILLA, oz = Z * CASILLA;
    for (let i = 0; i < 9; i++) {      // corros: un centro y sus vecinas
      const x = ox + az(X, Z, i * 9) * CASILLA, z = oz + az(X, Z, i * 9 + 1) * CASILLA, h = hoya(x, z); if (h > -8 + 34 * az(X, Z, i * 9 + 2) ** 2) continue; const n = 1 + Math.floor(az(X, Z, i * 9 + 3) ** 3 * 9);
      for (let j = 0; j < n; j++) { const a = az(X, Z, 900 + i * 40 + j) * 6.283, r = j ? 1 + az(X, Z, 1900 + i * 40 + j) * 6 : 0, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = alto(px, pz), gx = (alto(px + 1.5, pz) - y) / 1.5, gz = (alto(px, pz + 1.5) - y) / 1.5; if (Math.hypot(gx, gz) > 0.3 || quita(px, pz)) continue; L.push([px, y, pz, 0.28 + 0.55 * az(X, Z, 2900 + i * 40 + j) ** 1.6, gx, gz, az(X, Z, 3900 + i * 40 + j), 0]); }
    }
    return L;
  };
  const Lm = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { type: 'read-only-storage' } }, { binding: 1, visibility: 3, buffer: {} }] }), g = HOJAS.map((h) => k.grupo(Lm, [b, k.bufer(new Float32Array([...viento, h, 0]), B.UNIFORM)]));
  const [pM, pS] = await Promise.all([k.pinta(MATA, k.capa(k.Lbase, Lm), { n: 'matas', pro: true }), k.pinta(SUELO, k.capa(k.L0, k.Lpin, Lm), { n: 'sombra de matas', mezcla: true })]); let n0 = 0, n = 0, nuevas = 0;
  return {
    prepara(f) {
      const [x, , z] = f.cam.pos, F = f.cam.f, R = Math.ceil(LEJOS / CASILLA), cx = Math.floor(x / CASILLA), cz = Math.floor(z / CASILLA), lejos = []; n0 = 0; nuevas = 0; if (guarda.size > 3000) guarda.clear();
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const X = cx + i, Z = cz + j, dx = (X + 0.5) * CASILLA - x, dz = (Z + 0.5) * CASILLA - z; if (Math.hypot(dx, dz) > LEJOS || dx * F[0] + dz * F[2] < -CASILLA) continue;
        const c = X * 65536 + Z; let l = guarda.get(c); if (!l) { if (!f.corte && nuevas++ > 12) continue; l = siembra(X, Z); guarda.set(c, l); }
        for (const m of l) { const d = Math.hypot(m[0] - x, m[2] - z); if (d < CERCA) { if (n0 < 400) dat.set(m, n0++ * 8); } else lejos.push(m); }
      }
      n = n0; for (const m of lejos) { if (n >= MAX) break; dat.set(m, n++ * 8); } if (n) G.queue.writeBuffer(b, 0, dat, 0, n * 8);
    },
    opaco(q, f) { if (!n) return; q.setPipeline(pM); q.setBindGroup(0, f.gBase); q.setBindGroup(1, g[0]); if (n0) q.draw(HOJAS[0] * 9, n0); if (n > n0) { q.setBindGroup(1, g[1]); q.draw(HOJAS[1] * 9, n - n0, 0, n0); } },
    agua(q) { if (!n) return; q.setPipeline(pS); q.setBindGroup(2, g[0]); q.draw(6, n); },
    fuera() { b.destroy(); },
  };
}
