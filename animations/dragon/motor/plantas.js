// Plantas del valle: abetos, arbustos, helechos, hierba y lo que cuelga de las repisas. Una foto por planta (tools/plantas_fotos.py), colocadas por tools/siembra.py.
// La cámara casi no se mueve del sitio y lo más cercano está a 60 m: una lámina con su volumen y su sombra propia basta, y cuesta 8 triángulos.
import { COMUN } from './comun.wgsl.js';
import { HOJA } from './hoja.wgsl.js';

const PLANTA = HOJA + /* wgsl */`
@group(1) @binding(0) var pC: texture_2d_array<f32>; @group(1) @binding(1) var pN: texture_2d_array<f32>; @group(1) @binding(2) var<storage, read> Fo: array<vec4f>;   // 0: origen; 1: medida, lmax; 2-5: por dónde va y ha ido el dragón, y su fuerza; 6-9: lo mismo un fotograma antes; luego dos por foto: hueco y (ancho, alto, clase)
struct E { @location(0) p: vec4f, @location(1) k: vec4u, @location(2) g: vec4f, @location(3) l: vec4f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) l: vec4f, @location(4) @interpolate(flat) r: vec3f, @location(5) @interpolate(flat) u: vec3f, @location(6) @interpolate(flat) n: vec3f, @location(7) @interpolate(flat) z: vec3f, @location(8) h: vec2f, @location(9) @interpolate(flat) a: vec3f };   // z: azar, clase, tamaño; h: sitio en la lámina; a: el pie
struct Pie { p: vec3f, r: vec3f, u: vec3f, n: vec3f };
const ARR = vec3f(0., 1., 0.);
// aire: rachas que cruzan el valle, y el empujón del dragón al pasar, que se apaga en un par de segundos. En metros por metro de planta
fn aire(a: vec3f, t: f32, k: u32) -> vec3f {
  let r = .5 + .5 * sin(dot(a.xz, vec2f(.9, .44)) / 13. - t * 1.5 + 1.1 * sin(a.z / 31. + a.y / 40.) + .6 * sin(t * .37)); let f = dot(a, vec3f(.9, .5, .7)); let g = r * r;
  var w = vec3f(.9, 0., .44) * (.25 + g * .9 + (.12 + .3 * g) * sin(t * 3.1 + f)) + vec3f(-.44, 0., .9) * (.05 + .22 * g) * sin(t * 2.3 + f * 1.7);
  for (var i = 0u; i < 4u; i++) { let q = Fo[2u + k * 4u + i]; let d = a - q.xyz; let l = length(d); w += d / max(l, 1.) * q.w * exp(-l * l / 1100.) * (1. + .35 * sin(t * 9. + f)); }
  return w;
}
fn coloca(e: E, uv: vec2f, m: vec4f, cam: vec3f, t: f32, ant: u32) -> Pie {      // uv: (0, 0) arriba a la izquierda
  let a = Fo[0].xyz + vec3f(e.p.xyz) * Fo[1].xyz; let tam = pow(4., f32(e.k.z) / 255. * 2. - 1.); let w = m.x * tam; let h = m.y * tam; let gi = e.g.x * 255. / 256. * 6.2831853; let pared = vec3f(cos(gi), 0., sin(gi));
  let D = cam - a; let H = normalize(vec3f(D.x, 0., D.z)); var o: Pie; var d = vec2f(uv.x - .5, 1. - uv.y); let f = e.g.y * 6.28 + dot(a, vec3f(.13, .05, .11)); let ola = sin(t * 2.9 + f * 1.7) * .5; let W = aire(a, t, ant);
  if (m.z > 4.5) {        // cuelga
    o.n = normalize(pared + H * .8); o.r = normalize(cross(ARR, o.n)); o.u = ARR; let v = uv.y; o.p = a + o.r * (d.x * w + ola * .09 * h * v * v * .5) - ARR * v * h + o.n * (.1 + .35 * v * (1. - v) + ola * .03 * v * h * .3) + W * vec3f(1., .3, 1.) * .11 * h * v * v; return o; }
  if (m.z > 3.5) {        // roseta pegada a la pared
    o.n = normalize(pared + ARR * .5 + normalize(D) * .9); o.r = normalize(cross(ARR, o.n)); o.u = cross(o.n, o.r); d.y -= .5; let c = cos(e.g.y * 6.28); let s = sin(e.g.y * 6.28); d = vec2f(d.x * c - d.y * s, d.x * s + d.y * c); o.p = a + o.n * .22 * tam + o.r * d.x * w + o.u * (d.y * h + ola * .012 * h * d.x); let r = o.r * c + o.u * s; o.u = o.u * c - o.r * s; o.r = r; return o; }
  o.n = H; o.r = cross(ARR, o.n); let inc = (e.g.z - .5) * select(.55, .14, m.z < .5); o.u = normalize(ARR + o.r * inc); o.p = a + o.r * (d.x * w + ola * h * select(.02, .003, m.z < .5) * d.y * d.y) + o.u * d.y * h + W * vec3f(1., .3, 1.) * select(.10, .035, m.z < .5) * h * d.y * d.y; o.r = cross(o.u, o.n); return o;
}
fn hueco_(e: E, uv: vec2f) -> vec2f { let c = Fo[10u + (e.k.w & 127u) * 2u]; let x = select(uv.x, 1. - uv.x, (e.k.w & 128u) != 0u); return mix(c.xy, c.zw, vec2f(x, uv.y)); }
fn punta(i: u32) -> vec2f { let q = array<vec2u, 6>(vec2u(0, 0), vec2u(0, 1), vec2u(1, 0), vec2u(1, 0), vec2u(0, 1), vec2u(1, 1))[i % 6u]; return vec2f(f32(q.x), f32(q.y + i / 6u) / 4.); }
@vertex fn vs(e: E, @builtin(vertex_index) i: u32) -> V {
  let uv = punta(i); let m = Fo[11u + (e.k.w & 127u) * 2u]; let a = coloca(e, uv, m, M.cam.xyz, M.t.y, 0u); let b = coloca(e, uv, m, M.camP.xyz, M.t.y - M.t.z, 1u); let es = (e.k.w & 128u) != 0u;
  var v: V; v.p = a.p; v.q = b.p; v.s = M.vp * vec4f(a.p, 1.); v.uv = hueco_(e, uv); v.l = vec4f(e.l.rgb * e.l.rgb * Fo[1].w, e.l.a); v.r = select(a.r, -a.r, es); v.u = a.u; v.n = a.n; v.h = vec2f(select(uv.x, 1. - uv.x, es) * 2. - 1., 1. - uv.y); v.a = Fo[0].xyz + vec3f(e.p.xyz) * Fo[1].xyz; v.z = vec3f(e.g.y, m.z, pow(4., f32(e.k.z) / 255. * 2. - 1.)); return v;
}
struct VS { @builtin(position) s: vec4f, @location(0) uv: vec2f };
@vertex fn vsSol(e: E, @builtin(vertex_index) i: u32) -> VS { let uv = punta(i); let m = Fo[11u + (e.k.w & 127u) * 2u]; let a = coloca(e, uv, m, vec3f(e.p.xyz) * Fo[1].xyz + Fo[0].xyz + M.sol.xyz * 90., 0., 0u); return VS(M.solVP * vec4f(a.p, 1.), hueco_(e, uv)); }
@fragment fn fsSol(v: VS) { if (textureSampleLevel(pC, sFij, v.uv, 0, 1.).a < .4) { discard; } }

@fragment fn fs(v: V) -> Sale {
  let dx = dpdx(v.uv); let dy = dpdy(v.uv); let tz = vec2f(textureDimensions(pC)); let niv = clamp(.5 * log2(max(dot(dx * tz, dx * tz), dot(dy * tz, dy * tz))), 0., 5.); let g = grano(v.s.xy);
  let t = textureSampleLevel(pC, sFij, v.uv, 0, max(niv - .9, 0.)); if (t.a * (1. + niv * .16) < .24 + .5 * g) { discard; }       // el borde se reparte en el tiempo: el suavizado lo junta
  let q = textureSampleLevel(pN, sFij, v.uv, 0, niv); let xy = (q.xy * 2. - 1.) * .85; let N0 = v.r * xy.x + v.u * xy.y + v.n * sqrt(max(.12, 1. - dot(xy, xy)));
  let V0 = normalize(M.cam.xyz - v.p); let L0 = M.sol.xyz; let ab = v.z.y < .5; let cuelga = v.z.y > 4.5; let pared = v.z.y > 3.5;
  // el bulto de la copa: cono en los abetos, cúpula en las matas, casi plano en lo que cuelga
  var cx = v.h.x; var cy = v.h.y * 1.3 - .3; if (ab) { cx = v.h.x / (1.02 - v.h.y * .9); cy = .32; } if (pared) { cx *= .5; cy = .15; }
  cx = clamp(cx, -.95, .95); let C = normalize(v.r * cx + v.u * cy + v.n * sqrt(1. - cx * cx)); let N = normalize(mix(normalize(N0), C, clamp(.42 + niv * .12, 0., .85)));      // de lejos manda el bulto: las hojas ya no se distinguen
  let suelo = select(smoothstep(-.05, .42, v.h.y), 1., pared); let tapa = smoothstep(.12, .9, .5 + (q.b - .5) * (1. + niv * .35)) * mix(.3, 1., suelo) * mix(.72, 1., smoothstep(.1, .8, abs(cx)));      // más oscura al pie y hacia el tronco
  let tro = smoothstep(1.35, 1.05, t.g / max(t.r, .004)) * select(0., 1., ab); let c = mix(tonoHoja(t.rgb, v.z.x, v.a), t.rgb, tro) * select(vec3f(1.), vec3f(.74, .80, .88), ab);
  let so = solMontana(v.p + L0 * (.6 + .7 * v.z.z), .0009, g) * solDragon(v.p, .008, g, .001);
  var L = luzHoja(c, N, C, V0, L0, ESOL * so, v.l.rgb, tapa, 1. - tro);
  let moj = sat(1.35 - length(v.p.xz - vec2f(-18., -428.)) / 75.); L += min(brillo(N, V0, L0, .5, vec3f(.03)) * PI, vec3f(.8)) * ESOL * so * moj * tapa * .3 + cielo(reflect(-V0, N), 4.) * .02 * tapa * v.l.a;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

async function abre(url) {
  let b = new Uint8Array(await (await fetch(url)).arrayBuffer());
  if (b[0] === 31 && b[1] === 139) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer).getUint32(4, true); return { J: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), d: b.slice(8 + n) };
}
export async function crea(k) {
  const { G } = k, foto = async (f) => createImageBitmap(await (await fetch(k.url(f))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const [{ J, d }, c, n] = await Promise.all([abre(k.url('plantas.pack')), foto('plantas-c.webp'), foto('plantas-n.webp')]);
  const L1 = k.forma('a a r', 3), F = new Float32Array([...J.lo, 0, ...J.s, J.lmax, ...new Array(32).fill(0), ...J.fotos.flat()]), bF = k.bufer(F, GPUBufferUsage.STORAGE), g1 = k.grupo(L1, [...[k.pila([c], 'rgba8unorm-srgb'), k.pila([n], 'rgba8unorm')].map((t) => t.createView({ dimension: '2d-array' })), bF]), bI = k.bufer(d, GPUBufferUsage.VERTEX);
  const buffers = [{ arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'unorm16x4' }, { shaderLocation: 1, offset: 4, format: 'uint8x4' }, { shaderLocation: 2, offset: 8, format: 'unorm8x4' }, { shaderLocation: 3, offset: 12, format: 'unorm8x4' }] }];
  const p = await k.pinta(PLANTA, k.capa(k.L0, L1), { n: 'plantas', buffers, pro: 'si' });
  { // su sombra se queda en la de la montaña: se pinta una vez
    const m = k.modulo(COMUN + PLANTA, 'plantas sombra'), ps = await G.createRenderPipelineAsync({ layout: k.capa(k.L0, L1), vertex: { module: m, entryPoint: 'vsSol', buffers }, fragment: { module: m, entryPoint: 'fsSol', targets: [] }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } });
    const e = G.createCommandEncoder(), q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: k.tSol.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } });
    q.setPipeline(ps); q.setBindGroup(0, k.gSS); q.setBindGroup(1, g1); q.setVertexBuffer(0, bI); q.draw(24, J.n); q.end(); G.queue.submit([e.finish()]);
  }
  const via = k.plano.dragon.pos, estela = new Float32Array(32), rastro = (t, o) => [0, .35, .8, 1.5].forEach((r, i) => {      // dónde estaba hace un momento, y con cuánta fuerza sigue el aire
    const n = Math.max(0, (t - r) * k.plano.fps), a = Math.min(via.length - 1, Math.floor(n)), b = Math.min(via.length - 1, a + 1), z = n - Math.floor(n);
    estela.set([0, 1, 2].map((c) => via[a][c] + (via[b][c] - via[a][c]) * z), o + i * 4); estela[o + i * 4 + 3] = [2.2, 1.6, 1, .5][i] * Math.min(1, Math.max(0, (estela[o + i * 4 + 2] + 432) / 12));      // detrás de la cascada no mueve aire
  });
  return {
    antes(e, f) { rastro(f.t, 0); rastro(f.t - f.dt, 16); G.queue.writeBuffer(bF, 32, estela); },
    opaco(q, f) {
      const { pos, f: F0, r, u, tx, ty } = f.cam; q.setPipeline(p); q.setBindGroup(1, g1); q.setVertexBuffer(0, bI);
      for (const m of J.manchas) {
        const d = [0, 1, 2].map((a) => (m.lo[a] + m.hi[a]) / 2 - pos[a]), R = Math.hypot(...[0, 1, 2].map((a) => m.hi[a] - m.lo[a])) / 2, en = (e) => d[0] * e[0] + d[1] * e[1] + d[2] * e[2], z = en(F0);
        if (z < -R || Math.abs(en(r)) > z * tx + R * Math.hypot(1, tx) || Math.abs(en(u)) > z * ty + R * Math.hypot(1, ty)) continue; q.draw(24, m.n, 0, m.i);
      }
    },
  };
}
