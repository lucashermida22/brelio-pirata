// Luz indirecta cocida (../../motor/luz.js) para three.js, con sus nodos. Los ficheros son los mismos que usa el motor propio.
// three no sube niveles propios en texturas de capas: los momentos de la panorámica van apilados en una sola imagen.
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { luz, capaDe, tablaDe, ambienteEn, apila } from '../../motor/luz.js';
const { vec2, vec3, vec4, float, uniform, texture, texture3D, max, min, pow, sqrt, exp2, mix, dot, clamp, atan, acos, floor, fract } = S;

/** gana: de la escala de la luz cocida (sol = 10) a la de esta escena. Lo exacto sería 21 / pi / 10 = .67; aquí va a 3,2, lo mismo que la roca (matSuelo), porque la exposición de esta versión es baja. */
export async function indirecta(base, { gana: PASO = 3.2 } = {}) {
  const L = await luz(base), { lo, paso, dim: [sx, sy, sz] } = L.sondas, R = L.reflejos, D = L.dragon;
  const t3 = new T.Data3DTexture(L.sondas.datos, sx, sy, sz * 3); t3.format = T.RGBAFormat; t3.type = T.HalfFloatType; t3.minFilter = t3.magFilter = T.LinearFilter; t3.unpackAlignment = 1; t3.needsUpdate = true;
  const n = R.t.length, W = R.ancho, H = W / 2, tP = new T.DataTexture(null, W, H * n, T.RGBFormat, T.UnsignedInt5999Type);
  tP.mipmaps = apila(R).map(({ w, h, d }) => ({ data: d, width: w, height: h }));
  tP.image = tP.mipmaps[0]; tP.wrapS = T.RepeatWrapping; tP.minFilter = T.LinearMipmapLinearFilter; tP.magFilter = T.LinearFilter; tP.generateMipmaps = false; tP.needsUpdate = true;
  const capa = uniform(0), contra = uniform(0), tabla = S.uniformArray(Array.from({ length: D.k * 2 }, () => new T.Vector4()), 'vec4'), fila = new Float32Array(D.k * 8);

  const donde = (p) => { const q = p.sub(vec3(...lo)).add(vec3(...paso).mul(.5)).div(vec3(sx * paso[0], sy * paso[1], sz * paso[2])); return vec3(q.xy, clamp(q.z, .5 / sz, 1 - .5 / sz).div(3)); };
  const piso = (q, k) => texture3D(t3, q.add(vec3(0, 0, k / 3))).level(0);
  /** Luz media en un punto: agua, bruma. */
  const ambiente = S.Fn(([p]) => piso(donde(p), 0).rgb.mul(PASO));
  /** Luz indirecta que recibe una superficie que mira hacia n. Difuso = albedo · esto. */
  const recibe = S.Fn(([p, n]) => {
    const q = donde(p).toVar(), a = piso(q, 0).toVar(), b = piso(q, 1).toVar(), c = piso(q, 2).toVar(), m0 = max(a.rgb, vec3(1e-4)).toVar();
    const X = vec3(a.a, b.rg).toVar(), Y = vec3(b.ba, c.r).toVar(), Z = c.gba.toVar(), l = sqrt(X.mul(X).add(Y.mul(Y)).add(Z.mul(Z))).add(1e-6).toVar();
    const co = X.mul(n.x).add(Y.mul(n.y)).add(Z.mul(n.z)).div(l), k = min(l.div(m0), vec3(1)).toVar(), e = k.mul(2).add(1).toVar(), m = k.oneMinus().div(k.add(1)).toVar();
    return m0.mul(m.add(m.oneMinus().mul(e.add(1)).mul(pow(co.mul(.5).add(.5), e)))).mul(PASO);
  });
  /** Lo que se refleja en la dirección d según la rugosidad. */
  const refleja = S.Fn(([d, rug]) => {
    const lv = rug.mul(rug.mul(-1.1).add(6.1)).min(R.niveles - 1).toVar(), u = atan(d.z, d.x).div(2 * Math.PI).add(.5), borde = exp2(lv.ceil()).mul(.5 / H), v = clamp(acos(clamp(d.y, -1, 1)).div(Math.PI), borde, borde.oneMinus()).toVar();
    const lee = (i) => texture(tP, vec2(u, v.add(i).div(n))).level(lv).rgb, i = floor(capa); return mix(lee(i), lee(min(i.add(1), n - 1)), fract(capa)).mul(PASO);
  });
  const deja = (nv, ao, rug) => clamp(pow(nv.add(ao), exp2(rug.mul(-16).sub(1))).sub(1).add(ao), 0, 1);

  /** Atributos de luz propia para una parte del dragón que empieza en el vértice v0 del modelo. */
  const viste = (g, v0) => {      // los tres atributos comparten búfer: WebGPU solo admite 8 por malla y el dragón ya gasta 6
    const c = g.attributes.position.count, b = new T.InterleavedBuffer(D.q.slice(v0 * D.k, (v0 + c) * D.k), D.k); for (let j = 0; j < 3; j++) g.setAttribute(`luz${j}`, new T.InterleavedBufferAttribute(b, 4, j * 4, true)); return v0 + c;
  };
  /** [oclusión delante, detrás, √rebote delante rgb, √rebote detrás rgb], por vértice. */
  const propia = () => { const f = (h) => { let s = vec4(0); for (let j = 0; j < 3; j++) { const q = S.attribute(`luz${j}`, 'vec4'); ['x', 'y', 'z', 'w'].forEach((c, k) => { s = s.add(tabla.element((j * 4 + k) * 2 + h).mul(q[c])); }); } return s.toVarying(); }, a = f(0), b = f(1); return { delante: vec4(a.z, a.w, b.x, a.x), detras: vec4(b.yzw, a.y) }; };
  /** Luz indirecta entera para un material del dragón; col, N, rug: color, normal en el mundo y rugosidad. */
  const dragon = (col, N, rug, { ala = false, pasa = null, relleno = 1.5 } = {}) => {
    const l = propia(), ca = S.frontFacing, uno = max(ala ? ca.select(l.delante, l.detras) : l.delante, 0), otro = max(ala ? ca.select(l.detras, l.delante) : l.detras, 0), p = S.positionWorld, V = S.normalize(S.cameraPosition.sub(p)), nv = clamp(dot(N, V), 0, 1), ao = min(uno.a, 1).toVar(), reb = uno.rgb.mul(uno.rgb).mul(PASO);
    const F = float(.045).add(pow(nv.oneMinus(), 5).mul(.955)).mul(pow(rug.oneMinus(), 1.5)).mul(1.4), ps = deja(nv, ao, rug), r = refleja(S.reflect(V.negate(), N), rug);
    let c = col.mul(recibe(p, N).mul(ao).add(reb)).add(mix(reb, r, ps).mul(F)); if (pasa) c = c.add(pasa.mul(recibe(p, N.negate()).mul(min(otro.a, 1)).add(otro.rgb.mul(otro.rgb).mul(PASO))).mul(.8)); const der = S.cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz, arr = S.cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz, pant = S.normalize(V.add(arr.mul(.35)).add(der.mul(.5)));      // a contraluz, una pantalla clara junto a la cámara
    return c.add(col.mul(vec3(1, .93, .84)).mul(contra).mul(relleno * PASO).mul(mix(.45, 1, ao)).mul(clamp(dot(N, pant), 0, 1).mul(.85).add(.15)));
  };
  return { ambiente, media: (p) => ambienteEn(L.sondas, p).map((x) => x * PASO), recibe, refleja, dragon, viste, nv: D.nv, /** mira: cuánto mira la cámara hacia el sol (coseno) */ pon(t, mira = 0) { const x = Math.min(1, Math.max(0, (mira - .5) / .45)); contra.value = x * x * (3 - 2 * x); capa.value = capaDe(R, t); tablaDe(D, t, fila); tabla.array.forEach((v, i) => v.fromArray(fila, i * 4)); } };
}
