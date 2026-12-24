// El dibujo: colores planos, sombras negras de corte seco y contorno a tinta. Dos partes:
//   tebeo(color, N, v, o)  el color de una cosa a la que le da un foco y dos contraluces de neón (foco)
//   revela({ ... })        el último paso: alisa la imagen a manchas, la deja en pocos tonos y traza el contorno donde cambian la distancia, el giro o la pieza
import { T, S } from './luz.js';
const { Fn, vec2, vec3, vec4, float, uniform, mix, smoothstep, dot, max, min, abs, pow, normalize, length, fract, floor, sin } = S;
// de dónde viene la luz de los personajes (frente y claro: la de Álvaro y su moto; dir y color: la de los demás). sil: 1 los deja en silueta
export const foco = { dir: uniform(new T.Vector3(.5, .7, .6)), color: uniform(new T.Color(1, .95, .85)), claro: uniform(new T.Color(1, .93, .80)), sombra: uniform(new T.Color(.16, .10, .26)), izq: uniform(new T.Color(1, .05, .5)), der: uniform(new T.Color(.1, .6, 1)), sil: uniform(0), frente: uniform(new T.Vector3(.5, .7, .6)), fondo: uniform(new T.Color(.05, .01, .04)) };
export const datos = (N, id, liso = 0) => S.mrt({ output: S.output, datos: vec4(S.cameraViewMatrix.mul(vec4(N, 0)).xy.mul(.5).add(.5), id, liso) });
export const nada = () => S.mrt({ output: S.output, datos: vec4(0) });          // lo que suma luz no lleva contorno
export const tebeo = (col, N, v, { metal = 0, ao = float(1), dir = foco.dir, claro = foco.color } = {}) => {
  const d = normalize(dir), h = dot(N, d).add(ao.sub(1).mul(.5)), luz = smoothstep(.10, .16, h), negro = smoothstep(-.42, -.36, h), alto = smoothstep(.70, .76, h).mul(.22).add(1);
  let c = mix(col.mul(foco.sombra).mul(negro), col.mul(claro).mul(alto), luz);
  if (metal) { const y = S.reflect(v.negate(), N).y, b = smoothstep(.02, .06, y).mul(smoothstep(.62, .58, y)).add(smoothstep(.80, .84, y).mul(.6)); c = mix(c, col.mul(mix(vec3(.10, .08, .18), vec3(1.25, 1.15, 1.35), b)), metal); }
  const canto = float(1).sub(max(dot(N, v), 0)), lado = S.cameraViewMatrix.mul(vec4(N, 0)).x, r = smoothstep(.52, .60, canto).mul(ao);
  c = c.add(foco.izq.mul(r).mul(smoothstep(-.35, -.5, lado)).add(foco.der.mul(r).mul(smoothstep(.35, .5, lado))).mul(col.mul(.6).add(.25)));
  return mix(c, foco.fondo.mul(luz.mul(.5).add(.7)).add(foco.izq.mul(r).mul(.10)), foco.sil);
};
// est: la imagen ya arrastrada; dat: normal, pieza y «liso» (la foto de la cara, que no se toca); lejos(q): distancia; movido(q): cuánto se mueve ahí el fondo
export function revela({ est, dat, blo, lejos, movido, res, fuerza }) {
  const tono = (c) => { const a = c.mul(c.mul(2.51).add(.03)).div(c.mul(c.mul(2.43).add(.59)).add(.14)); return pow(S.clamp(a, 0, 1), vec3(1 / 2.2)); }, luma = (c) => dot(c, vec3(.3, .59, .11));
  return Fn(() => {
    const q = S.screenUV, k = res.y.div(1080).max(.6), px = vec2(1).div(res).mul(k), d0 = dat.sample(q).toVar(), z0 = lejos(q).toVar();
    // manchas: de los cuatro cuadros que rodean al punto, la media del más liso (Kuwahara)
    const mejor = vec3(0).toVar(), menos = float(1e3).toVar(); for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const m = vec3(0).toVar(), v = float(0).toVar(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const c = min(est.sample(q.add(vec2(sx * i, sy * j).mul(px).mul(1.9))).rgb, vec3(12)), l = pow(luma(c), .45); m.addAssign(c); v.addAssign(l.mul(l)); mejor.assign(mejor); } m.divAssign(9); const l = pow(luma(m), .45), va = abs(v.div(9).sub(l.mul(l))); S.If(va.lessThan(menos), () => { menos.assign(va); mejor.assign(m); }); }
    const cru = est.sample(q).rgb, z = tono(mejor.mul(1.15)), l = luma(z).toVar(), paso = (a, b) => smoothstep(a, b, l), lq = paso(.09, .13).mul(.17).add(paso(.25, .29).mul(.17)).add(paso(.45, .49).mul(.22)).add(paso(.70, .74).mul(.24)).add(paso(.90, .94).mul(.20));
    const pl = z.mul(mix(l, lq, .72).div(max(l, .02))), gris = luma(pl), col = mix(vec3(gris), pl, 1.32).toVar();
    // contorno
    const g = k.mul(1.7), n = vec3(0).toVar(), gz = float(0).toVar(), gi = float(0).toVar(); for (const [x, y] of [[1, 0], [0, 1], [.7, .7], [.7, -.7]]) { const o = vec2(x, y).div(res).mul(g), a = dat.sample(q.add(o)), b = dat.sample(q.sub(o)), za = lejos(q.add(o)), zb = lejos(q.sub(o)); n.x.assign(max(n.x, length(a.xy.sub(b.xy)).mul(S.step(.001, a.x.mul(b.x))))); gi.assign(max(gi, S.step(.012, abs(a.z.sub(b.z))))); gz.assign(max(gz, abs(za.add(zb).sub(z0.mul(2))).div(min(z0, min(za, zb))))); }
    const cerca = smoothstep(60, 8, z0), raya = max(max(smoothstep(.30, .48, n.x).mul(cerca), smoothstep(.05, .10, gz)), gi).mul(movido(q).oneMinus()).mul(fuerza).mul(S.step(.2, d0.w).mul(S.step(d0.w, .3)).oneMinus());          // el humo (liso .25) no lleva raya por dentro
    col.mulAssign(raya.oneMinus());
    // la foto, tal cual
    const foto = smoothstep(.5, .9, d0.w); col.assign(mix(col, tono(cru), foto)); col.addAssign(tono(blo.rgb).mul(foto.mul(.8).oneMinus()).mul(.9));
    const r = q.sub(.5), papel = fract(sin(dot(floor(q.mul(res).div(k.mul(1.5))), vec2(12.9898, 78.233))).mul(43758.5)).sub(.5);
    return vec4(col.mul(float(1).sub(dot(r, r).mul(.55))).add(papel.mul(.018)), 1);
  })();
}
