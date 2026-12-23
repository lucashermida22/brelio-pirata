// Pieza: árboles sueltos con todo su detalle, para zonas de hasta unos miles. Los hace tools/arbol.py a partir de modelos escaneados.
//   await creaArboles(k, { especies: ['abeto'], sitios, luz })
//     sitios   [{ especie, cual, p: [x, y, z], alto, giro, azar }]   cual: qué ejemplar;  alto en metros
//     luz      WGSL con fn luzArbol(p: vec3f, n: vec3f) -> vec3f, la luz de alrededor de la zona
//     viento   [x, y, z] en m/s si la zona no lleva la pieza de aire
//     cerca    metros hasta los que se usa la malla completa; el paso a la ligera dura otro tercio
// Las dos mallas comparten hojas, luz y movimiento, y durante el paso cada punto de la imagen elige una de las dos: el suavizado las funde sin salto.
import { VIENTO_ARBOL, PINTA_ARBOL } from './arbol.wgsl.js';
import { abreFotos } from './fotos.js';
import { FICHEROS } from './ficheros.js';
export const VERTICE_ARBOL = { arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'snorm8x4' }, { shaderLocation: 2, offset: 16, format: 'unorm16x2' }, { shaderLocation: 3, offset: 20, format: 'uint8x4' }] };

const ARBOL = VIENTO_ARBOL + PINTA_ARBOL + /* wgsl */`
@group(1) @binding(0) var aC: texture_2d_array<f32>; @group(1) @binding(1) var aN: texture_2d_array<f32>; @group(1) @binding(2) var<uniform> Ar: array<vec4f, 2>;      // corteza; viento
struct E { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) e: vec4u, @location(4) a: vec4f, @location(5) b: vec4f };      // a: pie, alto; b: giro, azar, reparto
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) c: vec3f, @location(4) l: f32, @location(5) @interpolate(flat) f: u32, @location(6) @interpolate(flat) b: vec4f, @location(7) @interpolate(flat) a: vec4f };
fn gira(p: vec3f, g: f32) -> vec3f { let c = cos(g); let s = sin(g); return vec3f(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
fn ventea() -> vec3f { return select(Ar[1].xyz, Am.vie.xyz, Am.hay.x > .5); }
fn sitio(e: E, t: f32) -> vec3f { let x = vec4f(e.e) / 255.; return e.a.xyz + meceArbol(gira(e.p, e.b.x) * e.a.w, e.a.xyz, e.a.w, ventea(), x.y, x.z, max(e.n.w, 0.), e.b.y, t); }
fn uvFoto(e: E) -> vec2f { return select(e.uv, e.uv * 8., e.e.x == u32(Ar[0].x)); }
@vertex fn vs(e: E) -> V { var v: V; v.p = sitio(e, M.t.y); v.q = sitio(e, M.t.y - M.t.z); v.s = M.vp * vec4f(v.p, 1.); v.uv = uvFoto(e); v.c = gira(e.n.xyz, e.b.x); v.l = f32(e.e.w) / 255.; v.f = e.e.x; v.b = e.b; v.a = e.a; return v; }
struct VS { @builtin(position) s: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) f: u32 };
@vertex fn vsSol(e: E) -> VS { return VS(M.solVP * vec4f(sitio(e, 0.), 1.), uvFoto(e), e.e.x); }
@fragment fn fsSol(v: VS) { if (textureSample(aC, sRep, v.uv, v.f).a < .15 + .7 * fract(52.98 * fract(dot(v.s.xy, vec2f(.0671, .00584))))) { discard; } }
@fragment fn fs(v: V) -> Sale {
  let t = textureSampleBias(aC, sRep, v.uv, v.f, M.jit.z); let rel = textureSampleBias(aN, sRep, v.uv, v.f, M.jit.z); let borde = fwidth(t.a); let E = ejesFoto(v.p, v.uv); let dx = max(length(dpdx(v.uv)), length(dpdy(v.uv))) * 512.; let corteza = v.f == u32(Ar[0].x);
  let g0 = grano(v.s.xy); let g = fract(g0 + dot(v.p - M.cam.xyz, M.f.xyz) * 6.13); let g2 = fract(g0 * 7.31 + .37); if (select(g2 >= v.b.z, g2 < -v.b.z, v.b.z < 0.)) { discard; }
  let nit = (t.a - .5) / max(borde, .02) + .5; if (!corteza && mix(nit, t.a, sat(log2(max(dx, 1.)))) < g) { discard; }      // de cerca, borde limpio; de lejos (g cambia con el fondo, para que dos hojas en fila tapen más que una), tantos fotogramas como parte del punto tapa la hoja
  let V0 = normalize(M.cam.xyz - v.p); let L0 = M.sol.xyz; let so = solMontana(v.p + L0 * .06, .0006, g) * solDragon(v.p, .008, g, .001); let C = normalize(v.c);
  let L = pintaArbol(t, rel.xyz, E, C, V0, L0, ESOL * so, luzArbol(v.p, C) * factorInd(), v.l, v.b.y, v.a.xyz, corteza, sat(log2(max(dx, 1.)) / 4.));
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

export async function creaArboles(k, { base, especies, sitios, luz, viento = [3, 0, 1.5], cerca = 45, sombra = true }) {
  const de1 = (f) => (base ? base + f : FICHEROS[f]);
  const { G } = k, U = GPUBufferUsage, L1 = k.forma('a a b', 3), dec = new TextDecoder();
  const buffers = [VERTICE_ARBOL, { arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 4, offset: 0, format: 'float32x4' }, { shaderLocation: 5, offset: 16, format: 'float32x4' }] }];
  const pin = k.pinta(luz + ARBOL, k.capa(k.L0, L1), { n: 'árboles', buffers, pro: 'si' }); const mallas = [], de = {};
  await Promise.all(especies.map(async (nom) => {
    const J = JSON.parse(dec.decode(await k.baja(k.url(de1(`${nom}.json`))))), [fo, ...bin] = await Promise.all([abreFotos(k, de1, nom, J), ...J.arboles.map((a) => k.baja(k.url(de1(`${a.nombre}.bin`))))]);
    const g1 = G.createBindGroup({ layout: L1, entries: [fo.color.createView({ dimension: '2d-array' }), fo.relieve.createView({ dimension: '2d-array' }), { buffer: k.bufer(new Float32Array([J.corteza, 0, 0, 0, ...viento, 0]), U.UNIFORM) }].map((resource, binding) => ({ binding, resource })) });
    de[nom] = J.arboles.map((a, i) => { const m = { ...a, g1, b: k.bufer(new Uint8Array(bin[i]), U.VERTEX | U.INDEX), lista: [[], []], de: [0, 0] }; mallas.push(m); return m; });
  }));
  const S = sitios.map((s) => ({ ...s, m: de[s.especie][s.cual % de[s.especie].length] })), D = new Float32Array(S.length * 16), bI = k.bufer(D, U.VERTEX), p = await pin;
  const reparte = (f) => {      // qué árboles se ven y con qué malla
    for (const m of mallas) m.lista = [[], []];
    for (const s of S) {
      let mez = 1; if (f) { const c = f.cam, R = s.alto * 0.62, d = [s.p[0] - c.pos[0], s.p[1] + s.alto / 2 - c.pos[1], s.p[2] - c.pos[2]], en = (e) => d[0] * e[0] + d[1] * e[1] + d[2] * e[2], z = en(c.f);
        if (z < -R || Math.abs(en(c.r)) > z * c.tx + R * Math.hypot(1, c.tx) || Math.abs(en(c.u)) > z * c.ty + R * Math.hypot(1, c.ty)) continue; mez = Math.min(1, Math.max(0, 1 - (Math.hypot(...d) - cerca) / (cerca / 3))); }
      if (mez > 0) s.m.lista[0].push([s, mez]); if (mez < 1) s.m.lista[1].push([s, mez > 0 ? -mez : 1]);
    }
    let n = 0; for (const m of mallas) for (const l of [0, 1]) { m.de[l] = n; for (const [s, z] of m.lista[l]) D.set([...s.p, s.alto, s.giro, s.azar, z, 0], n++ * 8); } G.queue.writeBuffer(bI, 0, D, 0, Math.max(8, n * 8));
  };
  const dibuja = (q, f) => { for (const m of mallas) for (const l of [0, 1]) { const n = m.lista[l].length; if (!n) continue; const x = m.mallas[l]; q.setBindGroup(1, m.g1); q.setVertexBuffer(0, m.b, x.v[0], x.v[1] * 24); q.setVertexBuffer(1, bI, m.de[l] * 32); q.setIndexBuffer(m.b, 'uint32', x.i[0], x.i[1] * 4); q.drawIndexed(x.i[1], n); f?.cuenta((n * x.i[1]) / 3); } };
  if (sombra) {      // su sombra se pinta una vez en la fija de la zona
    const m = k.modulo(k.comun + luz + ARBOL, 'árboles sombra'), ps = await G.createRenderPipelineAsync({ layout: k.capa(k.L0, L1), vertex: { module: m, entryPoint: 'vsSol', buffers }, fragment: { module: m, entryPoint: 'fsSol', targets: [] }, depthStencil: { format: k.SOM, depthWriteEnabled: true, depthCompare: 'greater' } });
    reparte(null); const e = G.createCommandEncoder(); for (const x of k.sombras) { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setPipeline(ps); q.setBindGroup(0, x.g0); dibuja(q); q.end(); } G.queue.submit([e.finish()]);
  }
  return { prepara(f) { reparte(f); }, opaco(q, f) { q.setPipeline(p); dibuja(q, f); } };
}
