// Lo menudo del suelo: helechos, brotes y piedras, puestos cada noventa centímetros alrededor de la cámara. Usa las mallas y los pintores de lo sembrado (siembra.wgsl.js).
// Al alejarse, cada pieza mengua por su cuenta hasta desaparecer: no hay línea ni salto. No echa sombra propia, solo la recibe.
// La zona lo pide con `menudo`: lista de { modelo, alto: [min, max], tinte }, y `poneMenudo` (WGSL): fn menudo(p, N, hum, hue, col: vec4f) -> array<f32, 4>, qué parte de los sitios ocupa cada uno.
import { MUNDO } from './terreno.wgsl.js';
import { RUIDOS } from './relieve.wgsl.js';
const PASO = 0.9, RADIO = 46, LADO = Math.ceil((2 * RADIO) / PASO / 8) * 8, CABEN = [900, 3000], BASE = 8;      // BASE: primera clase libre tras las ocho especies
const PONE = (z, m) => MUNDO + RUIDOS + /* wgsl */`struct Planta { p: vec3f, h: f32, giro: f32, clase: u32, tono: f32, f: f32 };` + z.poneMenudo + /* wgsl */`
@group(2) @binding(0) var<storage, read_write> Sa: array<Planta>; @group(2) @binding(1) var<storage, read_write> Ar: array<atomic<u32>>;
const TAM = array<vec2f, ${m.length}>(${m.map((x) => `vec2f(${x.alto.map((v) => v.toFixed(3)).join()})`).join()}); const VAR = array<vec2u, ${m.length}>(${m.map((x) => `vec2u(${x.sitio}u, ${x.varias}u)`).join()});
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(floor(M.cam.xz / ${PASO})) + vec2i(id.xy) - ${LADO / 2}; let r = h2(c, 41) * .5 + .5; let s = h2(c, 42) * .5 + .5; let p2 = (vec2f(c) + r) * ${PASO}; let h = alto(p2); let p = vec3f(p2.x, h, p2.y); let D = p + vec3f(0., .3, 0.) - M.cam.xyz; let d = length(D); if (d > ${RADIO}.) { return; }
  let z = dot(D, M.f.xyz); if (z < -1. || abs(dot(D, M.r.xyz)) > z * M.r.w + 1.6 || abs(dot(D, M.u.xyz)) > z * M.u.w + 1.6) { return; }
  let q = norm(p2, 0.); let N = abreN(q.xy); let pr = menudo(p, N, q.z, q.w, mapa(p2, 0.)); var t = s.x; var k = 9u; for (var i = 0u; i < ${m.length}u; i++) { if (t < pr[i]) { k = i; break; } t -= pr[i]; } if (k == 9u) { return; }
  let g = fract(s.y * 13.7); let tm = mix(TAM[k].x, TAM[k].y, g * g) * sat((1. - smoothstep(${RADIO * 0.45}, ${RADIO}., d) - fract(r.x * 9.1) * .8) * 5.); if (tm < TAM[k].x * .3) { return; }
  let v = VAR[k]; let f = v.x + min(u32(fract(s.y * 5.3) * f32(v.y)), v.y - 1u); let l = select(0u, 1u, d / tm > 7.); let n = f * 2u + l; let i = atomicAdd(&Ar[n * 5u + 1u], 1u); if (i >= select(${CABEN[0]}u, ${CABEN[1]}u, l == 1u)) { return; }
  Sa[f * ${CABEN[0] + CABEN[1]}u + l * ${CABEN[0]}u + i] = Planta(p + bulto(p, N, d) - vec3f(0., tm * .04 + (1. - N.y) * tm * .2, 0.), tm, r.y * 6.2831853, (k + ${BASE}u) << 8u, s.y, 1.);
}
@compute @workgroup_size(1) fn cierra() { for (var i = 0u; i < ${m.reduce((a, x) => a + x.varias, 0) * 2}u; i++) { atomicMin(&Ar[i * 5u + 1u], select(${CABEN[0]}u, ${CABEN[1]}u, (i & 1u) == 1u)); } }`;

/** familia(modelo) → índices de sus variantes; mallas, pReal, pMalla y L2m, los de creaMundo; fotos(malla) → sus dos texturas */
export async function creaMenudo(k, zona, L1, { familia, mallas, pReal, pMalla, L2m, fotos }) {
  const { G, Lbase } = k, B = GPUBufferUsage, C = GPUShaderStage.COMPUTE; let sitio = 0; const m = zona.menudo.map((x) => { const v = familia(x.modelo), r = { ...x, v, varias: v.length, sitio }; sitio += v.length; return r; }), piezas = m.flatMap((x) => x.v);
  const L2c = G.createBindGroupLayout({ entries: [0, 1].map((binding) => ({ binding, visibility: C, buffer: { type: 'storage' } })) }), lC = k.capa(Lbase, L1, L2c), [pone, cierra] = await Promise.all([k.calcula(PONE(zona, m), lC, 'main', `menudo ${zona.id}`), k.calcula(PONE(zona, m), lC, 'cierra')]);
  const caben = CABEN[0] + CABEN[1], sa = G.createBuffer({ size: piezas.length * caben * 32, usage: B.STORAGE }), ar = G.createBuffer({ size: piezas.length * 40, usage: B.STORAGE | B.INDIRECT | B.COPY_DST | B.COPY_SRC }), cero = new Uint32Array(piezas.length * 10); piezas.forEach((i, f) => [0, 1].forEach((l) => { cero[(f * 2 + l) * 5] = mallas[i][l].n; }));
  const gC = k.grupo(L2c, [sa, ar]), dib = piezas.flatMap((i, f) => [0, 1].map((l) => { const a = mallas[i][l]; return { a, p: a.real ? pReal : pMalla, g: k.grupo(L2m, [sa, k.bufer(new Uint32Array([f * caben + l * CABEN[0], a.real?.corteza ?? 0, 0, 0]), B.UNIFORM), ...fotos(a)]), o: (f * 2 + l) * 20 }; }));
  return {
    ar, clases: m.map((x) => [0, 0, 0, 0, ...x.tinte, 0]), desde: BASE,
    antes(q) { G.queue.writeBuffer(ar, 0, cero); q.setBindGroup(2, gC); q.setPipeline(pone); q.dispatchWorkgroups(LADO / 8, LADO / 8); q.setPipeline(cierra); q.dispatchWorkgroups(1); },
    opaco(q) { for (const { a, p, g, o } of dib) { q.setPipeline(p); q.setBindGroup(2, g); q.setVertexBuffer(0, a.vb); q.setIndexBuffer(a.ib, a.cada); q.drawIndexedIndirect(ar, o); } },
    fuera() { sa.destroy(); ar.destroy(); },
  };
}
