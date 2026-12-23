// Los árboles de motor/webgpu/arboles, con sus mallas, fotos, viento y luz, dentro de three.js. Solo con WebGPU: su dibujo es WGSL.
//   await arboles(E, W, U, sitios, { cerca, lejos })   sitios: los de siembra() { x, y, z, t, e, g, d }, t = 0 abeto alto, 1 mediano, 2 joven
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { VIENTO_ARBOL, PINTA_ARBOL } from '../../../../motor/webgpu/arboles/arbol.wgsl.js';
import { capas, pide } from './piezas.js';
const { vec2, vec3, vec4, float, attribute, texture, positionLocal, positionWorld, cameraPosition, normalize, wgslFn } = S, DIR = import.meta.url.replace(/[^/]*$/, '../../../../motor/webgpu/arboles/assets/');
const SAT = S.wgsl('fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }'), partes = (t) => t.split(/(?=^fn )/m).filter((x) => /^fn /.test(x));
// cada función del motor, con las de antes como apoyo
const cose = (t) => partes(t).reduce((L, c) => [...L, S.wgsl(c)], [SAT]);
const mece = wgslFn('fn mece3(p: vec3f, pie: vec3f, alto: f32, w: vec3f, e: vec3f, azar: f32, t: f32) -> vec3f { return pie + meceArbol(p, pie, alto, w, e.x, e.y, e.z, azar, t); }', cose(VIENTO_ARBOL));
const pinta = wgslFn('fn pinta3(foto: vec4f, rel: vec3f, p: vec3f, uv: vec2f, C: vec3f, V: vec3f, L: vec3f, sol: vec3f, ind: vec3f, luz: f32, azar: f32, pie: vec3f, corteza: f32, lejos: f32) -> vec3f { return pintaArbol(foto, rel, ejesFoto(p, uv), normalize(C), V, L, sol, ind, luz, azar, pie, corteza > .5, lejos); }', cose(PINTA_ARBOL));
// la luz directa llega con su sombra ya puesta y la hoja decide qué hace con ella
class Hoja extends T.LightingModel {
  constructor(f) { super(); this.f = f; }
  direct({ lightColor, reflectedLight }) { reflectedLight.directDiffuse.addAssign(this.f(lightColor.mul(1 / Math.PI), vec3(0))); }
  indirect({ context }) { context.reflectedLight.indirectDiffuse.addAssign(this.f(vec3(0), null)); }
}
export async function arboles(E, W, U, sitios, { cerca = 45, lejos = 220, viento = [3, 0, 1.5], sombraHasta = 190 } = {}) {
  const w = vec3(...viento), queda = [], grupos = new Map(); let tri = 0;
  for (const a of sitios) { if (a.d > lejos) { queda.push(a); continue; } const azar = Math.abs(a.x * 7.13 + a.z * 3.7) % 1, joven = a.t === 2, q = joven ? 'abeto-joven' : 'abeto', cual = joven ? Math.floor(azar * 2.999) : a.t, n = a.d < cerca ? 0 : 1, k = `${q}|${cual}|${n}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push([a.x, a.y, a.z, a.h * a.e, a.g, azar]); }
  const especies = {}; for (const n of ['abeto', 'abeto-joven']) especies[n] = (async () => { const J = JSON.parse(new TextDecoder().decode(await pide(`${DIR}${n}.json`))), [fo, ...bin] = await Promise.all([capas(`${DIR}${n}`, J.lado, J.capas), ...J.arboles.map((a) => pide(`${DIR}${a.nombre}.bin`))]); return { J, fo, bin, mat: material(W, U, fo, J.corteza, w) }; })();
  for (const [k, L] of grupos) {
    const [n, c, l] = k.split('|'), { J, bin, mat } = await especies[n], m = J.arboles[c].mallas[l], b = new T.InterleavedBuffer(new Float32Array(bin[c].slice(m.v[0], m.v[0] + m.v[1] * 24)), 6), g = new T.InstancedBufferGeometry(), F = new DataView(bin[c], m.v[0], m.v[1] * 24), N = new Float32Array(m.v[1] * 4), uv = new Float32Array(m.v[1] * 2), e = new Float32Array(m.v[1] * 4);
    for (let i = 0; i < m.v[1]; i++) { const o = i * 24; for (let q = 0; q < 4; q++) { N[i * 4 + q] = Math.max(-1, F.getInt8(o + 12 + q) / 127); e[i * 4 + q] = F.getUint8(o + 20 + q); } uv[i * 2] = F.getUint16(o + 16, true) / 65535; uv[i * 2 + 1] = F.getUint16(o + 18, true) / 65535; }
    g.setAttribute('position', new T.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('hN', new T.BufferAttribute(N, 4)); g.setAttribute('hU', new T.BufferAttribute(uv, 2)); g.setAttribute('hE', new T.BufferAttribute(e, 4)); g.setIndex(new T.BufferAttribute(new Uint32Array(bin[c].slice(m.i[0], m.i[0] + m.i[1] * 4)), 1));
    // por zonas de 120 m, para no pintar lo que queda a la espalda
    const Z = new Map(); for (const s of L) { const q = `${Math.floor(s[0] / 120)}_${Math.floor(s[2] / 120)}`; if (!Z.has(q)) Z.set(q, []); Z.get(q).push(s); }
    for (const z of Z.values()) { const h = new T.InstancedBufferGeometry(); for (const q in g.attributes) h.setAttribute(q, g.attributes[q]); h.setIndex(g.index); h.instanceCount = z.length; h.setAttribute('hA', new T.InstancedBufferAttribute(new Float32Array(z.flatMap((s) => s.slice(0, 4))), 4)); h.setAttribute('hB', new T.InstancedBufferAttribute(new Float32Array(z.flatMap((s) => s.slice(4))), 2));
      const x = new T.Box3(); for (const s of z) x.expandByPoint(new T.Vector3(s[0], s[1] + s[3] / 2, s[2])); x.expandByScalar(14); h.boundingBox = x; h.boundingSphere = x.getBoundingSphere(new T.Sphere()); const M = new T.Mesh(h, mat); M.castShadow = M.receiveShadow = true; M.layers.set(1); E.add(M); tri += m.i[1] / 3 * z.length; }
  }
  return { queda, tri };
}
function material(W, U, fo, corteza, w) {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide }), n = attribute('hN', 'vec4'), e = attribute('hE', 'vec4'), A = attribute('hA', 'vec4'), B = attribute('hB', 'vec2'), co = S.cos(B.x), se = S.sin(B.x), gira = (p) => vec3(p.x.mul(co).add(p.z.mul(se)), p.y, p.z.mul(co).sub(p.x.mul(se)));
  const de = (t) => mece(gira(positionLocal).mul(A.w), A.xyz, A.w, w, vec3(n.w.max(0), e.y.div(255), e.z.div(255)), B.y, t); m.positionNode = de(W.t); m.castShadowPositionNode = de(float(0));
  const esC = S.step(e.x.sub(corteza).abs(), .5), u = attribute('hU', 'vec2').mul(esC.mul(7).add(1)).toVarying(), f = e.x.toVarying(), C = gira(n.xyz).toVarying(), luz = e.w.div(255).toVarying(), pie = A.xyz.toVarying(), azar = B.y.toVarying(), cort = esC.toVarying(), capa = f.add(.5).toInt(), p = positionWorld;
  const t = texture(fo.color, u).depth(capa).bias(-.7), rel = texture(fo.relieve, u).depth(capa).rgb, fw = u.fwidth ? u.fwidth() : S.fwidth(u), dx = S.max(fw.x, fw.y).mul(512).max(1).log2(), g = S.fract(S.interleavedGradientNoise(S.screenCoordinate.xy.add(U.fr.mul(5.588))).add(p.sub(cameraPosition).length().mul(6.13)));
  // de cerca, borde limpio; de lejos, tantos fotogramas como parte del punto tapa la hoja
  const nit = t.a.sub(.5).div(S.fwidth(t.a).max(.02)).add(.5); m.maskNode = cort.greaterThan(.5).or(S.mix(nit, t.a, dx.clamp(0, 1)).greaterThan(g)); m.maskShadowNode = cort.greaterThan(.5).or(texture(fo.color, u).depth(capa).a.greaterThan(.4));
  const cielo = vec3(.62, .80, 1.15).mul(W.campo(p.xz).b.mul(.7).add(.3)).mul(C.y.mul(.3).add(.7)).mul(1.9), V = normalize(cameraPosition.sub(p)), k = dx.div(4).clamp(0, 1);
  m.colorNode = vec4(1); m.normalNode = S.transformDirection(normalize(C), S.cameraViewMatrix); m.receivedShadowNode = W.sombra(W.da(p)); m.setupLightingModel = () => new Hoja((sol, ind) => pinta(t, rel, p, u, C, V, W.uSol, sol, ind || cielo, luz, azar, pie, cort, k)); return m;
}
