// Encoge las fotos en la propia gráfica, a BC7: ocupan la cuarta parte y se leen igual. Una de 4096 × 4096 con sus niveles pasa de 89 MB a 22.
// Se usa siempre el modo 6 de BC7: por cada bloque de 4 × 4 puntos, dos colores con opacidad (7 bits y uno compartido) y dieciséis pasos entre ellos.
const CODIGO = /* wgsl */`
struct P { fila: u32, sitio: u32, srgb: u32, nada: u32 };
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> S: array<vec4u>;
@group(0) @binding(2) var<uniform> U: P;
fn cifra(c: vec4f) -> vec4f { if (U.srgb == 0u) { return c; } return vec4f(select(1.055 * pow(max(c.rgb, vec3f(1e-6)), vec3f(1. / 2.4)) - .055, c.rgb * 12.92, c.rgb <= vec3f(.0031308)), c.a); }
struct E { v: vec4f, q: vec4u, p: u32 };
fn redondea(c: vec4f) -> E {      // siete bits por canal y el octavo igual para los cuatro: se queda el que menos falla
  var r: E; var peor = 1e9; for (var p = 0u; p < 2u; p++) { let q = clamp(round((c * 255. - f32(p)) * .5), vec4f(0.), vec4f(127.)); let v = (q * 2. + f32(p)) / 255.; let d = v - c; let e = dot(d, d); if (e < peor) { peor = e; r = E(v, vec4u(q), p); } } return r;
}
var<private> o: vec4u; var<private> bit: u32;
fn pon(v: u32, n: u32) { let i = bit >> 5u; let s = bit & 31u; o[i] |= v << s; if (s + n > 32u) { o[i + 1u] |= v >> (32u - s); } bit += n; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = textureDimensions(t); if (any(g.xy * 4u >= n)) { return; }
  var c: array<vec4f, 16>; var m = vec4f(0.); for (var i = 0u; i < 16u; i++) { c[i] = cifra(textureLoad(t, min(g.xy * 4u + vec2u(i & 3u, i >> 2u), n - 1u), 0)); m += c[i]; } m /= 16.;
  // hacia dónde cambia más el color dentro del bloque
  var K = mat4x4f(); for (var i = 0u; i < 16u; i++) { let d = c[i] - m; K[0] += d * d.x; K[1] += d * d.y; K[2] += d * d.z; K[3] += d * d.w; }
  var eje = K[0]; for (var i = 1; i < 4; i++) { if (dot(K[i], K[i]) > dot(eje, eje)) { eje = K[i]; } }
  for (var i = 0; i < 6; i++) { eje = K * (eje / max(length(eje), 1e-12)); } let le = length(eje); if (le > 1e-9) { eje /= le; } else { eje = vec4f(0.); }
  var lo = 1e9; var hi = -1e9; for (var i = 0u; i < 16u; i++) { let k = dot(c[i] - m, eje); lo = min(lo, k); hi = max(hi, k); }
  var a = m + eje * lo; var b = m + eje * hi; var A = redondea(clamp(a, vec4f(0.), vec4f(1.))); var B = redondea(clamp(b, vec4f(0.), vec4f(1.)));
  // con los pasos ya repartidos, los dos colores que mejor cuadran (mínimos cuadrados), una vez
  { let d = B.v - A.v; let dd = max(dot(d, d), 1e-9); var aa = 0.; var ab = 0.; var bb = 0.; var xa = vec4f(0.); var xb = vec4f(0.);
    for (var i = 0u; i < 16u; i++) { let w = round(clamp(dot(c[i] - A.v, d) / dd, 0., 1.) * 15.) / 15.; aa += (1. - w) * (1. - w); ab += w * (1. - w); bb += w * w; xa += c[i] * (1. - w); xb += c[i] * w; }
    let det = aa * bb - ab * ab; if (det > 1e-3) { A = redondea(clamp((xa * bb - xb * ab) / det, vec4f(0.), vec4f(1.))); B = redondea(clamp((xb * aa - xa * ab) / det, vec4f(0.), vec4f(1.))); } }
  var x: array<u32, 16>; { let d = B.v - A.v; let dd = max(dot(d, d), 1e-9); for (var i = 0u; i < 16u; i++) { x[i] = u32(round(clamp(dot(c[i] - A.v, d) / dd, 0., 1.) * 15.)); } }
  if (x[0] > 7u) { let z = A; A = B; B = z; for (var i = 0u; i < 16u; i++) { x[i] = 15u - x[i]; } }      // el primer paso se guarda con un bit menos
  o = vec4u(0u); bit = 0u; pon(64u, 7u); for (var i = 0; i < 4; i++) { pon(A.q[i], 7u); pon(B.q[i], 7u); } pon(A.p, 1u); pon(B.p, 1u); pon(x[0], 3u); for (var i = 1u; i < 16u; i++) { pon(x[i], 4u); }
  S[U.sitio + g.y * U.fila + g.x] = o;
}`;

// Devuelve la misma foto encogida y suelta la grande. Si la gráfica no lee BC7 o la medida no es múltiplo de cuatro, la deja como está.
export function creaPrensa(G) {
  const sabe = G.features.has('texture-compression-bc'); let p;
  return (t) => {
    const F = { 'rgba8unorm': 'bc7-rgba-unorm', 'rgba8unorm-srgb': 'bc7-rgba-unorm-srgb' }[t.format]; if (!sabe || !F || t.width % 4 || t.height % 4) return t;
    p ??= G.createComputePipeline({ layout: 'auto', compute: { module: G.createShaderModule({ code: CODIGO, label: 'aprieta' }) } });
    const n = t.mipLevelCount, capas = t.depthOrArrayLayers, sale = G.createTexture({ size: [t.width, t.height, capas], format: F, mipLevelCount: n, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    let largo = 0; const nivel = Array.from({ length: n }, (_, i) => { const x = Math.ceil(Math.max(1, t.width >> i) / 4), y = Math.ceil(Math.max(1, t.height >> i) / 4), fila = Math.ceil(x / 16) * 16, r = { x, y, fila, sitio: largo }; largo += fila * y; return r; });
    const paso = G.createBuffer({ size: largo * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), us = nivel.map((l) => { const u = G.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); G.queue.writeBuffer(u, 0, new Uint32Array([l.fila, l.sitio, F.endsWith('srgb') ? 1 : 0, 0])); return u; });
    for (let c = 0; c < capas; c++) {
      const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p);
      nivel.forEach((l, i) => { q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [t.createView({ dimension: '2d', baseMipLevel: i, mipLevelCount: 1, baseArrayLayer: c, arrayLayerCount: 1 }), { buffer: paso }, { buffer: us[i] }].map((resource, binding) => ({ binding, resource })) })); q.dispatchWorkgroups(Math.ceil(l.x / 8), Math.ceil(l.y / 8)); });
      q.end(); nivel.forEach((l, i) => e.copyBufferToTexture({ buffer: paso, offset: l.sitio * 16, bytesPerRow: l.fila * 16 }, { texture: sale, mipLevel: i, origin: [0, 0, c] }, [l.x * 4, l.y * 4])); G.queue.submit([e.finish()]);
    }
    paso.destroy(); us.forEach((u) => u.destroy()); t.destroy(); return sale;
  };
}
