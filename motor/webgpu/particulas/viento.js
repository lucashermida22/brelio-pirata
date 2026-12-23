// El aire del mundo: viento general, remolinos y la estela del dragón. Lo comparten partículas, plantas, niebla y agua.
//   const vi = await vientoDe(k);   el mismo para todas las piezas de la zona. k es el del núcleo más dr, el dragón ya leído; sin dragón no hay estela
//   Sombreador: vi.wgsl(grupo, hueco) declara cuatro huecos seguidos y da viento(p, paso, T) → vec3f en m/s; vi.recursos() los llena.
// La estela: cada punta de ala deja un tubo de aire que gira (dos vórtices), y cada aletazo y el cuerpo arrastran el aire de alrededor.
// Va con el segundo del agua (f.ta), para que la cámara lenta frene todo a la vez.
export const PASO = 1 / 30;        // segundos entre dos muestras de la estela
const HUELLAS = 30, CADA = 3;      // tres segundos de estela, una muestra cada décima

const REMOLINO = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_3d<rgba16float, write>;
fn h3(p: vec3u, s: u32) -> vec3f { var v = p * vec3u(1597334673u, 3812015801u, 2798796415u); var n = (v.x ^ v.y ^ v.z ^ (s * 2654435769u)) * 1597334673u; n ^= n >> 15u; n *= 2246822519u; n ^= n >> 13u; return vec3f(vec3u(n, n * 3266489917u, (n ^ (n >> 11u)) * 668265263u)) / 4294967295.; }
fn valor(p: vec3f, c: u32, s: u32) -> vec3f {
  let q = p * f32(c); let i = vec3u(vec3i(floor(q)) + i32(c)); let f = fract(q); let u = f * f * f * (f * (f * 6. - 15.) + 10.); var r = vec3f(0.);
  for (var k = 0u; k < 8u; k++) { let o = vec3u(k & 1u, (k >> 1u) & 1u, k >> 2u); let w = mix(1. - u, u, vec3f(o)); r += w.x * w.y * w.z * h3((i + o) % c, s); } return r;
}
fn pot(p: vec3f) -> vec3f { return valor(p, 4u, 1u) + valor(p, 8u, 2u) * .42 + valor(p, 16u, 3u) * .16; }
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {      // rotacional: el aire gira pero ni se amontona ni desaparece
  let p = (vec3f(g) + .5) / vec3f(textureDimensions(sale)); let e = 1. / 96.;
  let x = pot(p + vec3f(e, 0., 0.)) - pot(p - vec3f(e, 0., 0.)); let y = pot(p + vec3f(0., e, 0.)) - pot(p - vec3f(0., e, 0.)); let z = pot(p + vec3f(0., 0., e)) - pot(p - vec3f(0., 0., e));
  textureStore(sale, g, vec4f(vec3f(y.z - z.y, z.x - x.z, x.y - y.x) / (2. * e) * .22, 0.));
}`;

const wgsl = (g, b) => /* wgsl */`
struct Corriente { base: vec4f, racha: vec4f, est: vec4f };      // viento general y su turbulencia; tamaño de los remolinos, subida, fuerza de la estela; muestras
struct Huella { i: vec4f, d: vec4f, c: vec4f, vi: vec4f, vd: vec4f, vc: vec4f };      // puntas izquierda y derecha y cuerpo; sus velocidades. w: giro, existe
@group(${g}) @binding(${b}) var<uniform> aire: Corriente;
@group(${g}) @binding(${b + 1}) var<storage, read> huella: array<Huella>;
@group(${g}) @binding(${b + 2}) var tRemo: texture_3d<f32>;
@group(${g}) @binding(${b + 3}) var sRemo: sampler;
fn tubo(p: vec3f, a: vec3f, b: vec3f, r2: f32) -> vec3f {      // aire que mueve un trozo de vórtice (Biot y Savart), con núcleo blando
  let u = p - a; let v = p - b; let lu = sqrt(dot(u, u) + r2); let lv = sqrt(dot(v, v) + r2); return cross(u, v) * (lu + lv) / (lu * lv * (lu * lv + dot(u, v)) + r2 * r2 * .05);
}
fn estela(p: vec3f, paso: i32) -> vec3f {
  let n = i32(aire.est.x); if (n < 2) { return vec3f(0.); } let k0 = clamp(paso, 0, n - 1); let h0 = huella[k0]; let km = max(k0 - ${(HUELLAS >> 1) * CADA}, 0); let k1 = max(k0 - ${HUELLAS * CADA}, 0);
  // lejos de la estela no se calcula nada
  let me = huella[km].c.xyz; let R = max(distance(me, h0.c.xyz), distance(me, huella[k1].c.xyz)) + 26.; let dm = p - me; if (dot(dm, dm) > R * R) { return vec3f(0.); }
  var w = vec3f(0.); var a = h0;
  for (var j = 1; j <= ${HUELLAS}; j++) {
    let q = k0 - j * ${CADA}; if (q < 0) { break; } let b = huella[q]; let e = (f32(j) - .5) * ${(CADA * PASO).toFixed(4)}; let baja = vec3f(0., -.9 * e, 0.); let r2 = 1.1 + 2.2 * e; let fu = exp(-e * .75) * smoothstep(${(HUELLAS * CADA * PASO).toFixed(2)}, 2.2, e);
    w += (tubo(p, b.i.xyz + baja, a.i.xyz + baja, r2) * b.i.w - tubo(p, b.d.xyz + baja, a.d.xyz + baja, r2) * b.d.w) * fu * .0796;
    if (e < 1.2) {      // empujón del ala y del cuerpo
      let s = exp(-e * 3.2) * .3; let x = p - b.i.xyz - b.vi.xyz * e * .35; let y = p - b.d.xyz - b.vd.xyz * e * .35; let z = p - b.c.xyz - b.vc.xyz * e * .3; let an = 9. + 14. * e;
      w += (b.vi.xyz * exp(-dot(x, x) / an) + b.vd.xyz * exp(-dot(y, y) / an) + b.vc.xyz * exp(-dot(z, z) / an) * 1.3) * s; }
    a = b;
  }
  let l = length(w); return w * aire.racha.w * min(1., 26. / max(l, 1e-3));
}
fn viento(p: vec3f, paso: i32, T: f32) -> vec3f {
  let u = (p - aire.base.xyz * T * .8) / aire.racha.x; let g = textureSampleLevel(tRemo, sRemo, u * .25 + vec3f(0., T * .004, 0.), 0.).xyz; let f = textureSampleLevel(tRemo, sRemo, u + vec3f(T * .011, 0., .37), 0.).xyz;
  return aire.base.xyz * (1. + g.y * .5) + (g + f * .6) * aire.base.w * vec3f(1., aire.racha.y, 1.) + estela(p, paso);
}`;

const hechos = new WeakMap();
export function vientoDe(k) { let v = hechos.get(k.tSol); if (!v) hechos.set(k.tSol, (v = crea(k))); return v; }      // por zona montada, no por plano: al volver a montarla, sus búferes son otros

async function crea({ G, plano, rit, enT, dr, bufer, modulo, ajustes }) {
  const B = GPUBufferUsage, X = GPUTextureUsage, M = 64;
  const tRemo = G.createTexture({ size: [M, M, M], dimension: '3d', format: 'rgba16float', usage: X.TEXTURE_BINDING | X.STORAGE_BINDING });
  { const p = await G.createComputePipelineAsync({ layout: 'auto', compute: { module: modulo(REMOLINO, 'remolinos') } }), e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: tRemo.createView() }] })); q.dispatchWorkgroups(M / 4, M / 4, M / 4); q.end(); G.queue.submit([e.finish()]); }
  const s = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear' });

  // segundo del plano que toca en cada segundo del agua
  const nf = rit.length, tDe = (ta) => { let a = 0, b = nf - 1; while (b - a > 1) { const m = (a + b) >> 1; if (rit[m] <= ta) a = m; else b = m; } return (a + Math.min(1, Math.max(0, (ta - rit[a]) / (rit[b] - rit[a] || 1)))) / plano.fps; };
  // las puntas: el vértice más lejano a cada lado
  let i0 = 0, i1 = 0; if (dr) { const F = new Float32Array(dr.vb); for (let i = 0; i < dr.nv; i++) { if (F[i * 16] < F[i0 * 16]) i0 = i; if (F[i * 16] > F[i1 * 16]) i1 = i; } }
  const N = dr ? Math.ceil(rit[nf - 1] / PASO) + 1 : 0, sitio = (ta) => { const x = Math.min(nf - 1.001, tDe(ta) * plano.fps), a = Math.floor(x), w = x - a, l = (i) => { const p = dr.pose(i, a), q = dr.pose(i, a + 1); return p.map((c, j) => c + (q[j] - c) * w); }; return [l(i0), l(i1), enT(plano.dragon.pos, x / plano.fps)]; };
  const T = dr ? Array.from({ length: N + 1 }, (_, i) => sitio(i * PASO)) : [], d = new Float32Array(Math.max(N, 1) * 24), vel = (i, c) => T[i + 1][c].map((x, j) => (x - T[i][c][j]) / PASO);
  // cuál es la izquierda se ve en la marcha: que el aire baje entre las dos puntas
  for (let i = 0; i < N; i++) {
    const v = [0, 1, 2].map((c) => vel(i, c)), [a, b, c] = T[i], ab = b.map((x, j) => x - a[j]), lado = Math.sign(ab[2] * v[2][0] - ab[0] * v[2][2]) || 1, r = Math.min(1, Math.hypot(...v[2]) / 12);
    const giro = (j) => lado * 135 * r * (0.75 + Math.min(1.2, Math.max(-0.45, -(v[j][1] - v[2][1]) / 9)));
    d.set([...a, giro(0), ...b, giro(1), ...c, 1, ...v[0], 0, ...v[1], 0, ...v[2], 0], i * 24);
  }
  const V = { base: [0.9, 0, 0.5], turbulencia: 1.1, remolino: 26, subida: 0.55, estela: 1, ...ajustes.viento };
  const uA = G.createBuffer({ size: 48, usage: B.UNIFORM | B.COPY_DST }), bH = bufer(d, B.STORAGE);
  const pon = (o = {}) => { Object.assign(V, o); G.queue.writeBuffer(uA, 0, new Float32Array([...V.base, V.turbulencia, V.remolino, V.subida, 0, V.estela, N, 0, 0, 0])); }; pon();
  // Lo mismo en JavaScript, sin remolinos pequeños: para el sonido y para comprobar el sombreador. p en metros, ta en segundos del agua → m/s
  const enPunto = (p, ta) => {
    const k0 = Math.min(N - 1, Math.max(0, Math.round(ta / PASO))), w = [0, 0, 0], en = (q, c) => [0, 1, 2].map((i) => d[q * 24 + c * 4 + i]);
    const tubo = (a, b, baja, r2, g) => { const u = p.map((x, i) => x - a[i] - baja[i]), y = p.map((x, i) => x - b[i] - baja[i]), dt = u[0] * y[0] + u[1] * y[1] + u[2] * y[2], lu = Math.sqrt(u[0] ** 2 + u[1] ** 2 + u[2] ** 2 + r2), lv = Math.sqrt(y[0] ** 2 + y[1] ** 2 + y[2] ** 2 + r2), f = (g * (lu + lv)) / (lu * lv * (lu * lv + dt) + r2 * r2 * 0.05); w[0] += (u[1] * y[2] - u[2] * y[1]) * f; w[1] += (u[2] * y[0] - u[0] * y[2]) * f; w[2] += (u[0] * y[1] - u[1] * y[0]) * f; };
    for (let j = 1; j <= HUELLAS; j++) {
      const q = k0 - j * CADA; if (q < 0) break; const e = (j - 0.5) * CADA * PASO, b = [0, -0.9 * e, 0], r2 = 1.1 + 2.2 * e, x = Math.min(1, Math.max(0, (HUELLAS * CADA * PASO - e) / (HUELLAS * CADA * PASO - 2.2))), fu = Math.exp(-e * 0.75) * x * x * (3 - 2 * x) * 0.0796;
      tubo(en(q, 0), en(q + CADA, 0), b, r2, d[q * 24 + 3] * fu); tubo(en(q, 1), en(q + CADA, 1), b, r2, -d[q * 24 + 7] * fu);
      if (e < 1.2) for (const c of [0, 1, 2]) { const o = en(q, c), v = en(q, c + 3), m = c === 2 ? 0.3 : 0.35, l2 = p.reduce((s, y, i) => s + (y - o[i] - v[i] * e * m) ** 2, 0), f = Math.exp(-l2 / (9 + 14 * e)) * Math.exp(-e * 3.2) * 0.3 * (c === 2 ? 1.3 : 1); for (let i = 0; i < 3; i++) w[i] += v[i] * f; }
    }
    const l = Math.hypot(...w), f = V.estela * Math.min(1, 26 / Math.max(l, 1e-3)); return w.map((x, i) => x * f + V.base[i]);
  };
  return { wgsl, pon, enPunto, tDe, recursos: () => [{ buffer: uA }, { buffer: bH }, tRemo.createView(), s], V, huella: d, n: N, fuera: () => { tRemo.destroy(); uA.destroy(); bH.destroy(); } };
}
