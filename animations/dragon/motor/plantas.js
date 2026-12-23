// Plantas del valle: abetos, arbustos, helechos, hierba y lo que cuelga de las repisas. Una foto por planta (tools/plantas_fotos.py), colocadas por tools/siembra.py.
// La cámara casi no se mueve del sitio y lo más cercano está a 60 m: una lámina con su volumen y su sombra propia basta, y cuesta 8 triángulos.
import { COMUN } from './comun.wgsl.js';
import { HOJA } from '../../../motor/webgpu/arboles/hoja.wgsl.js';
import { vientoDe, PASO } from '../../../motor/webgpu/particulas/viento.js';

const PLANTA = HOJA + /* wgsl */`
@group(1) @binding(0) var pC: texture_2d_array<f32>; @group(1) @binding(1) var pN: texture_2d_array<f32>; @group(1) @binding(2) var<storage, read> Fo: array<vec4f>;   // 0: origen; 1: medida, lmax; luego dos por foto: hueco y (ancho, alto, clase)
@group(1) @binding(3) var<storage, read> Do: array<vec4f>;      // cuánto la dobla el aire
struct E { @location(0) p: vec4f, @location(1) k: vec4u, @location(2) g: vec4f, @location(3) l: vec4f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) l: vec4f, @location(4) @interpolate(flat) r: vec3f, @location(5) @interpolate(flat) u: vec3f, @location(6) @interpolate(flat) n: vec3f, @location(7) @interpolate(flat) z: vec3f, @location(8) h: vec2f, @location(9) @interpolate(flat) a: vec3f };   // z: azar, clase, tamaño; h: sitio en la lámina; a: el pie
struct Pie { p: vec3f, r: vec3f, u: vec3f, n: vec3f };
const ARR = vec3f(0., 1., 0.);
fn coloca(e: E, uv: vec2f, m: vec4f, cam: vec3f, t: f32, W: vec3f) -> Pie {      // uv: (0, 0) arriba a la izquierda
  let a = Fo[0].xyz + vec3f(e.p.xyz) * Fo[1].xyz; let tam = pow(4., f32(e.k.z) / 255. * 2. - 1.); let w = m.x * tam; let h = m.y * tam; let gi = e.g.x * 255. / 256. * 6.2831853; let pared = vec3f(cos(gi), 0., sin(gi));
  let D = cam - a; let H = normalize(vec3f(D.x, 0., D.z)); var o: Pie; var d = vec2f(uv.x - .5, 1. - uv.y); let f = e.g.y * 6.28 + dot(a, vec3f(.13, .05, .11)); let ola = sin(t * 2.9 + f * 1.7) * .5;
  if (m.z > 4.5) {        // cuelga
    o.n = normalize(pared + H * .8); o.r = normalize(cross(ARR, o.n)); o.u = ARR; let v = uv.y; o.p = a + o.r * (d.x * w + ola * .09 * h * v * v * .5) - ARR * v * h + o.n * (.1 + .35 * v * (1. - v) + ola * .03 * v * h * .3) + W * vec3f(1., .3, 1.) * .11 * h * v * v; return o; }
  if (m.z > 3.5) {        // roseta pegada a la pared
    let az = fract(vec3f(e.g.y * 17.3, e.g.y * 41.7, e.g.y * 89.1)) - .5; o.n = normalize(pared + ARR * .5 + normalize(D) * .9 + az * 1.1); o.r = normalize(cross(ARR, o.n)); o.u = cross(o.n, o.r); d.y -= .5; let c = cos(e.g.y * 6.28); let s = sin(e.g.y * 6.28); d = vec2f(d.x * c - d.y * s, d.x * s + d.y * c); o.p = a + pared * .12 * tam + o.n * .22 * tam + o.r * d.x * w + o.u * (d.y * h + ola * .012 * h * d.x); let r = o.r * c + o.u * s; o.u = o.u * c - o.r * s; o.r = r; return o; }
  o.n = H; o.r = cross(ARR, o.n); let inc = (e.g.z - .5) * select(.55, .14, m.z < .5); o.u = normalize(ARR + o.r * inc); o.p = a + o.r * (d.x * w + ola * h * select(.02, .003, m.z < .5) * d.y * d.y) + o.u * d.y * h + W * vec3f(1., .3, 1.) * select(.10, .035, m.z < .5) * h * d.y * d.y; o.r = cross(o.u, o.n); return o;
}
fn cieloSombra(y: f32, a: f32) -> vec3f { return mix(vec3f(.16, .14, .11), vec3f(.36, .43, .56), y * .5 + .5) * a * .8; }
fn hueco_(e: E, uv: vec2f) -> vec2f { let c = Fo[2u + (e.k.w & 127u) * 2u]; let x = select(uv.x, 1. - uv.x, (e.k.w & 128u) != 0u); return mix(c.xy, c.zw, vec2f(x, uv.y)); }
fn punta(i: u32) -> vec2f { let q = array<vec2u, 6>(vec2u(0, 0), vec2u(0, 1), vec2u(1, 0), vec2u(1, 0), vec2u(0, 1), vec2u(1, 1))[i % 6u]; return vec2f(f32(q.x), f32(q.y + i / 6u) / 4.); }
@vertex fn vs(e: E, @builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> V {
  let uv = punta(i); let m = Fo[3u + (e.k.w & 127u) * 2u]; let W = Do[j].xyz; let a = coloca(e, uv, m, M.cam.xyz, M.t.y, W); let b = coloca(e, uv, m, M.camP.xyz, M.t.y - M.t.z, W); let es = (e.k.w & 128u) != 0u;
  var v: V; v.p = a.p; v.q = b.p; v.s = M.vp * vec4f(a.p, 1.); v.uv = hueco_(e, uv); v.l = vec4f(e.l.rgb * e.l.rgb * Fo[1].w * factorInd(), e.l.a); v.r = select(a.r, -a.r, es); v.u = a.u; v.n = a.n; v.h = vec2f(select(uv.x, 1. - uv.x, es) * 2. - 1., 1. - uv.y); v.a = Fo[0].xyz + vec3f(e.p.xyz) * Fo[1].xyz; v.z = vec3f(e.g.y, m.z, pow(4., f32(e.k.z) / 255. * 2. - 1.)); return v;
}
struct VS { @builtin(position) s: vec4f, @location(0) uv: vec2f };
@vertex fn vsSol(e: E, @builtin(vertex_index) i: u32) -> VS { let uv = punta(i); let m = Fo[3u + (e.k.w & 127u) * 2u]; let a = coloca(e, uv, m, vec3f(e.p.xyz) * Fo[1].xyz + Fo[0].xyz + M.sol.xyz * 90., 0., vec3f(0.)); return VS(M.solVP * vec4f(a.p, 1.), hueco_(e, uv)); }
@fragment fn fsSol(v: VS) { if (textureSampleLevel(pC, sFij, v.uv, 0, 1.).a < .4) { discard; } }

@fragment fn fs(v: V) -> Sale {
  let dx = dpdx(v.uv); let dy = dpdy(v.uv); let tz = vec2f(textureDimensions(pC)); let niv = clamp(.5 * log2(max(dot(dx * tz, dx * tz), dot(dy * tz, dy * tz))), 0., 5.); let g = grano(v.s.xy);
  let t = textureSampleLevel(pC, sFij, v.uv, 0, max(niv - .9, 0.)); if (t.a * (1. + niv * .16) < .24 + .5 * g) { discard; }       // el borde se reparte en el tiempo: el suavizado lo junta
  let q = textureSampleLevel(pN, sFij, v.uv, 0, max(niv + M.jit.z, 0.)); let xy = (q.xy * 2. - 1.) * .85; let N0 = v.r * xy.x + v.u * xy.y + v.n * sqrt(max(.12, 1. - dot(xy, xy)));
  let V0 = normalize(M.cam.xyz - v.p); let L0 = M.sol.xyz; let ab = v.z.y < .5; let cuelga = v.z.y > 4.5; let pared = v.z.y > 3.5;
  // el bulto de la copa: cono en los abetos, cúpula en las matas, casi plano en lo que cuelga
  var cx = v.h.x; var cy = v.h.y * 1.3 - .3; if (ab) { cx = v.h.x / (1.02 - v.h.y * .9); cy = .32; } if (pared) { cx *= .5; cy = .15; }
  cx = clamp(cx, -.95, .95); let C = normalize(v.r * cx + v.u * cy + v.n * sqrt(1. - cx * cx)); let N = normalize(mix(normalize(N0), C, clamp(.42 + niv * .12, 0., .85)));      // de lejos manda el bulto: las hojas ya no se distinguen
  let suelo = select(smoothstep(-.05, .42, v.h.y), 1., pared); let tapa = smoothstep(.12, .9, .5 + (q.b - .5) * (1. + niv * .35)) * mix(.3, 1., suelo) * mix(.72, 1., smoothstep(.1, .8, abs(cx)));      // más oscura al pie y hacia el tronco
  let tro = smoothstep(1.35, 1.05, t.g / max(t.r, .004)) * select(0., 1., ab); var c = mix(tonoHoja(t.rgb, v.z.x, v.a), t.rgb, tro) * select(vec3f(1.), vec3f(.74, .80, .88), ab);
  var pro = 1.; if (cuelga) { let b = fract(v.z.x * 7.31); c *= mix(vec3f(.42, .5, .46), vec3f(.95, .95, .9), b); pro = mix(.12, 1., smoothstep(1., .55, v.h.y + (q.b - .5) * .5)) * mix(.45, 1., b); }      // cada mata a su tono, y arriba la tapa su propia repisa
  let so = solMontana(v.p + L0 * select(.6 + .7 * v.z.z, 1. + 3.4 * v.z.z, ab), .0009, g) * solDragon(v.p, .008, g, .001) * pro;
  var L = luzHoja(c, N, C, V0, L0, ESOL * so, v.l.rgb + cieloSombra(C.y, v.l.a) * factorInd(), tapa, 1. - tro);
  let moj = sat(1.35 - length(v.p.xz - vec2f(-18., -428.)) / 75.); L += min(brillo(N, V0, L0, .5, vec3f(.03)) * PI, vec3f(.8)) * ESOL * so * moj * tapa * .3 + cielo(reflect(-V0, N), 4.) * .02 * tapa * v.l.a;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

// Cuánto dobla el aire común (viento.js, en m/s) a cada planta, en metros por metro: una vez por planta y fotograma
const DOBLA = /* wgsl */`
@group(1) @binding(4) var<storage, read> In: array<vec4u>; @group(1) @binding(5) var<storage, read_write> Do: array<vec4f>; @group(1) @binding(6) var<uniform> Ca: array<vec4f, 2>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= arrayLength(&In)) { return; } let e = In[g.x]; let p = Ca[0].xyz + vec3f(unpack2x16unorm(e.x), unpack2x16unorm(e.y).x) * Ca[1].xyz;
  let w = viento(p + vec3f(0., 2., 0.), i32(M.t.y / PASO_), M.t.y); Do[g.x] = vec4f(w * .42 / (1. + length(w) * .11), 0.);
}`;

async function abre(url) {
  let b = new Uint8Array(await (await fetch(url)).arrayBuffer());
  if (b[0] === 31 && b[1] === 139) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer).getUint32(4, true); return { J: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), d: b.slice(8 + n) };
}
export async function crea(k) {
  const { G } = k, foto = async (f) => createImageBitmap(await (await fetch(k.url(f))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const [{ J, d }, c, n] = await Promise.all([abre(k.url('plantas.pack')), foto('plantas-c.webp'), foto('plantas-n.webp')]);
  const vi = await vientoDe(k), U = GPUBufferUsage, VE = GPUShaderStage.VERTEX, FR = GPUShaderStage.FRAGMENT, CO = GPUShaderStage.COMPUTE, arr = { sampleType: 'float', viewDimension: '2d-array' }, lee = { type: 'read-only-storage' };
  const hoja = (vis) => (x, binding) => ({ binding, visibility: vis, ...x }), liga = (layout, l) => G.createBindGroup({ layout, entries: l.map((resource, binding) => ({ binding, resource })) });
  const L1 = G.createBindGroupLayout({ entries: [{ visibility: FR, texture: arr }, { visibility: FR, texture: arr }, { buffer: lee }, { buffer: lee }].map(hoja(VE)) });
  const Lv = G.createBindGroupLayout({ entries: [{ buffer: {} }, { buffer: lee }, { texture: { viewDimension: '3d' } }, { sampler: {} }, { buffer: lee }, { buffer: { type: 'storage' } }, { buffer: {} }].map(hoja(CO)) });
  const F = new Float32Array([...J.lo, 0, ...J.s, J.lmax, ...J.fotos.flat()]), bD = G.createBuffer({ size: J.n * 16, usage: U.STORAGE }), bI = k.bufer(d, U.VERTEX | U.STORAGE);
  const g1 = liga(L1, [...[k.pila([c], 'rgba8unorm-srgb'), k.pila([n], 'rgba8unorm')].map((t) => t.createView({ dimension: '2d-array' })), { buffer: k.bufer(F, U.STORAGE) }, { buffer: bD }]);
  const gv = liga(Lv, [...vi.recursos(), { buffer: bI }, { buffer: bD }, { buffer: k.bufer(F.slice(0, 8), U.UNIFORM) }]), cDo = await k.calcula(vi.wgsl(1, 0) + DOBLA.replace('PASO_', PASO.toFixed(5)), k.capa(k.L0, Lv), 'main', 'plantas: aire');
  const buffers = [{ arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'unorm16x4' }, { shaderLocation: 1, offset: 4, format: 'uint8x4' }, { shaderLocation: 2, offset: 8, format: 'unorm8x4' }, { shaderLocation: 3, offset: 12, format: 'unorm8x4' }] }];
  const p = await k.pinta(PLANTA, k.capa(k.L0, L1), { n: 'plantas', buffers, pro: 'si' });
  { // su sombra se queda en la de la montaña: se pinta una vez
    const m = k.modulo(COMUN + PLANTA, 'plantas sombra'), ps = await G.createRenderPipelineAsync({ layout: k.capa(k.L0, L1), vertex: { module: m, entryPoint: 'vsSol', buffers }, fragment: { module: m, entryPoint: 'fsSol', targets: [] }, depthStencil: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'greater' } });
    const e = G.createCommandEncoder(); for (const x of k.sombras) { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthLoadOp: 'load', depthStoreOp: 'store' } });
    q.setPipeline(ps); q.setBindGroup(0, x.g0); q.setBindGroup(1, g1); q.setVertexBuffer(0, bI); q.draw(24, J.n); q.end(); } G.queue.submit([e.finish()]);
  }
  return {
    antes(e, f) { const q = e.beginComputePass(); q.setPipeline(cDo); q.setBindGroup(0, f.g0); q.setBindGroup(1, gv); q.dispatchWorkgroups(Math.ceil(J.n / 64)); q.end(); },
    opaco(q, f) {
      const { pos, f: F0, r, u, tx, ty } = f.cam; q.setPipeline(p); q.setBindGroup(1, g1); q.setVertexBuffer(0, bI);
      for (const m of J.manchas) {
        const d = [0, 1, 2].map((a) => (m.lo[a] + m.hi[a]) / 2 - pos[a]), R = Math.hypot(...[0, 1, 2].map((a) => m.hi[a] - m.lo[a])) / 2, en = (e) => d[0] * e[0] + d[1] * e[1] + d[2] * e[2], z = en(F0);
        if (z < -R || Math.abs(en(r)) > z * tx + R * Math.hypot(1, tx) || Math.abs(en(u)) > z * ty + R * Math.hypot(1, ty)) continue; q.draw(24, m.n, 0, m.i);
      }
    },
  };
}
