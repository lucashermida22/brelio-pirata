// Materiales en TSL: suelo de tres proyecciones, sombra del relieve, abetos (retratos y malla) y rocas escaneadas.
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
const { Fn, vec2, vec3, vec4, float, texture, uniform, attribute, positionWorld, positionLocal, normalWorld, cameraPosition, mix, smoothstep, clamp, normalize, dot, cross, max, pow, abs, sin, cos, atan, asin, floor, fract, varying, uv, sign, exp } = S;
export const medios = (F) => { const H = new Uint16Array(F.length); for (let i = 0; i < F.length; i++) H[i] = T.DataUtils.toHalfFloat(Math.max(-65000, Math.min(65000, F[i]))); return H; };
export function mundo(D, F, n, ruidoT) {
  const c = new T.DataTexture(medios(F), n, n, T.RGBAFormat, T.HalfFloatType); c.minFilter = c.magFilter = T.LinearFilter; c.needsUpdate = true;
  const m = 1024, h = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) h[j * m + i] = D.alto(D.x0 + (i + .5) * D.L / m, D.z0 + (j + .5) * D.L / m); const a = new T.DataTexture(medios(h), m, m, T.RedFormat, T.HalfFloatType); a.minFilter = a.magFilter = T.LinearFilter; a.needsUpdate = true;
  const W = { D, uSol: uniform(new T.Vector3(...D.sol).normalize()), cSol: uniform(new T.Color(1, .74, .46).multiplyScalar(21)), cCielo: uniform(new T.Color(.46, .60, .80)), t: uniform(0), ta: uniform(0), ritmo: uniform(1), nube: uniform(new T.Vector4(0, 0, 0, 0)), ruidoT };
  W.st = (xz) => xz.sub(vec2(D.x0, D.z0)).div(D.L); W.campo = (xz) => texture(c, W.st(xz)).level(0); W.alto = (xz) => texture(a, W.st(xz)).level(0).r;
  W.da = (p, f, a = 2.2) => smoothstep(-a, a, p.y.sub((f || W.campo(p.xz)).r));   // `a`: metros de penumbra; en el agua, mucha: la luz se reparte entre las gotas y la sombra no hace borde
   W.ruido = (q) => texture(ruidoT, q); W.sd = null;
  W.sombra = (v) => Fn(([x]) => (W.sd ? x.mul(v).mul(W.sd(positionWorld)) : x.mul(v)));   // sombra fina (fija) × relieve × dragón
  return W;
}
// tejidos: { c, n } son texturas de capas (0 pared, 1 ladera, 2 hierba, 3 roca con musgo); n = normal xy + altura
export function suelo(W, X, p, ng, c0) {
  const c = (l, q) => texture(X.c, q).depth(l).rgb, n = (l, q) => texture(X.n, q).depth(l).rgb, tn = (a) => a.xy.mul(2).sub(1), w0 = pow(abs(ng), vec3(5)), w = w0.div(w0.x.add(w0.y).add(w0.z).add(1e-4));
  const f = W.campo(p.xz), gr = W.ruido(vec2(p.x.mul(.8).sub(p.z.mul(.6)), p.x.mul(.6).add(p.z.mul(.8))).div(367)).r.mul(.55).add(W.ruido(p.xz.mul(1 / 83)).r.mul(.45)), gf = W.ruido(p.xz.mul(1 / 11)).g, cuesta = ng.y;
  // pared: dos tamaños de la misma roca para que no se vea la repetición
  const qx = vec2(p.z, p.y.negate()), qz = vec2(p.x, p.y.negate()), e1 = 1 / 10.5, e2 = 1 / 41, wl = w.x.div(w.x.add(w.z).add(1e-4)), n1 = mix(n(0, qz.mul(e1)), n(0, qx.mul(e1)), wl), n2 = mix(n(0, qz.mul(e2).add(.37)), n(0, qx.mul(e2).add(.37)), wl);
  const pc1 = mix(c(0, qz.mul(e1)), c(0, qx.mul(e1)), wl), pc2 = mix(c(0, qz.mul(e2).add(.37)), c(0, qx.mul(e2).add(.37)), wl), pared = pc1.mul(pc2.div(.17).pow(vec3(.75))).mul(mix(.72, 1.18, W.ruido(vec2(p.x.add(p.z).mul(1 / 60), p.y.mul(1 / 140))).r)), tp = tn(n1).mul(1.1).add(tn(n2).mul(.9));
  const np = normalize(ng.add(vec3(tp.x.mul(wl.oneMinus()), tp.y.mul(.8), tp.x.mul(wl)).mul(vec3(1, 1, 1))));
  // ladera y hierba
  const s1 = p.xz.mul(1 / 46), s2 = p.xz.mul(1 / 13), s3 = p.xz.mul(1 / 2.7), nl = n(1, s1), nh = n(2, s2), nd = n(3, s3), cl = c(1, s1), ch0 = mix(c(2, s2), c(2, vec2(p.x.mul(.79).add(p.z.mul(.61)), p.z.mul(.79).sub(p.x.mul(.61))).div(31)), smoothstep(.35, .65, gf)), ch = mix(vec3(dot(ch0, vec3(.3, .6, .1))).mul(vec3(.86, 1.06, .62)), ch0, .45), cd = c(3, s3);
  const kl = smoothstep(.93, .74, cuesta.add(gr.sub(.5).mul(.25))), sb = mix(ch, cl, kl), suC = sb.mul(mix(vec3(1), cd.div(.11).pow(vec3(.6)), .65)).mul(mix(.75, 1.25, gf)), ts = mix(tn(nh), tn(nl).mul(1.6), kl).add(tn(nd).mul(.75)), ns = normalize(ng.add(vec3(ts.x, 0, ts.y.negate())));
  const hp = n1.b.mul(.5).add(n2.b.mul(.5)), k = smoothstep(-.09, .09, cuesta.sub(.60).add(hp.sub(.5).mul(-.42)).add(gr.sub(.5).mul(.22)));
  // musgo en las repisas de la pared, y todo oscuro y liso donde moja el agua
  const mus = smoothstep(.12, .42, np.y.add(gr.sub(.5).mul(.5)).sub(hp.mul(.12))).mul(k.oneMinus()).mul(c0 ? c0.r.mul(.8).add(.35) : 1), hum = clamp((c0 ? max(c0.g, f.a.mul(.8)) : f.a).mul(1.15).add(smoothstep(W.D.lago + 1.6, W.D.lago + .1, p.y)), 0, 1);
  // ninguna roca devuelve más de un tercio de la luz: sin el tope, los granos claros de las fotos multiplicadas salían como motas blancas
  let col = mix(pared.mul(.72), suC, k); col = mix(col, ch.mul(.95), mus.mul(.62)); col = col.mul(float(.3).div(max(col.r, max(col.g, col.b)).max(.3))); col = col.mul(mix(float(1), float(.42), hum)); const N = normalize(mix(np, ns, k)), oc = mix(n1.b.mul(.5).add(.55), nd.b.mul(.35).add(.7), k).min(1).mul(c0 ? c0.b : f.b.mul(.75).add(.25)).mul(W.cueva && !c0 ? smoothstep(3, 14, float(W.cueva.z).sub(p.z)).mul(smoothstep(22, 15, abs(p.x.sub(W.cueva.x)))).mul(smoothstep(40, 28, abs(p.y.sub(W.cueva.y)))).mul(.95).oneMinus() : 1);
  return { col, N, rug: mix(float(.9), float(.62), hum), oc, gri: mix(n1.b.mul(n2.b.mul(.5).add(.75)).mul(.9).add(.35), nd.b.mul(.5).add(.7), k).min(1.15).mul(max(dot(N, ng), .3)) };
}
// una normal de relieve que da la espalda a la cámara dispara el brillo del sol: se endereza lo justo
const deCara = (N) => { const V = normalize(cameraPosition.sub(positionWorld)); return normalize(N.add(V.mul(float(.12).sub(dot(N, V)).max(0)))); };
const vista = (N) => S.transformDirection ? N.transformDirection(S.cameraViewMatrix) : N;
export function matSuelo(W, X) {   // color = musgo, humedad, cielo abierto; color1 = luz indirecta cocida (la misma para los dos motores); ya trae cielo y rebotes, así que el entorno no se suma
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide }), g = normalize(normalWorld), c0 = attribute('color', 'vec4').toVarying(), c1 = attribute('color_1', 'vec4').toVarying(), s = suelo(W, X, positionWorld, g, c0), E = c1.rgb.mul(c1.rgb).mul(6 * 3.2); m.envNode = vec3(0); m.emissiveNode = s.col.mul(E).mul(s.gri); m.colorNode = s.col; m.normalNode = vista(deCara(s.N)); m.roughnessNode = s.rug; m.aoNode = s.oc; m.metalness = 0; const v = W.da(positionWorld); m.receivedShadowNode = W.sombra(v); return m;
}
export function matLejos(W) {
  const m = new T.MeshStandardNodeMaterial(), p = positionWorld, gi = (e, a) => vec2(p.x.mul(Math.cos(a)).sub(p.z.mul(Math.sin(a))), p.x.mul(Math.sin(a)).add(p.z.mul(Math.cos(a))).add(p.y.mul(.6))).div(e), r = W.ruido(gi(3700, .5)).r.mul(.6).add(W.ruido(gi(1130, 1.9)).r.mul(.4)), q = W.ruido(gi(1470, 1.2)).g.mul(.55).add(W.ruido(gi(431, 2.6)).g.mul(.45)), N = normalWorld; m.colorNode = mix(vec3(.10, .10, .105), vec3(.035, .052, .03), smoothstep(.55, .85, N.y.add(q.sub(.5).mul(.5)))).mul(r.mul(.6).add(.7)).add(vec3(.5).mul(smoothstep(430, 560, p.y.add(q.mul(120))).mul(smoothstep(.45, .75, N.y)))); m.roughness = 1; const re = (e, a) => W.ruido(gi(e, a)).ba.sub(.5), o = re(1470, 1.2).mul(1.2).add(re(431, 2.6).mul(1.1)).add(re(139, .7).mul(.7)); m.normalNode = vista(normalize(N.add(vec3(o.x, 0, o.y)))); return m;
}
// luz que atraviesa las hojas a contraluz
const trasluz = (W, col, v, k) => { const V = normalize(positionWorld.sub(cameraPosition)), c = max(dot(V, W.uSol), 0); return col.mul(W.cSol).mul(v).mul(k).mul(pow(c, 5).mul(1.5).add(pow(c, 40).mul(1.4)).add(.10)); };
export function matRetrato(W, X, I, sombra) {   // I: [{R,H}] de cada especie; atributos aP (xyz, escala) y aG (giro, especie, azar)
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide }), aP = attribute('aP', 'vec4'), aG = attribute('aG', 'vec3'), R = S.array(I.map((q) => float(q.R))), H = S.array(I.map((q) => float(q.H))), k = aG.y.toInt(), r = R.element(k), h = H.element(k), cen = aP.xyz.add(vec3(0, h.mul(.5).mul(aP.w), 0));
  const arma = (V) => { const ri = normalize(cross(vec3(0, 1, 0), V)), up = cross(V, ri), hh = h.mul(.5).mul(V.y.mul(V.y).oneMinus().max(0).sqrt()).add(r.mul(abs(V.y))); return cen.add(ri.mul(positionLocal.x.mul(r).mul(aP.w))).add(up.mul(positionLocal.y.mul(hh).mul(aP.w))); };
  const V = normalize(cameraPosition.sub(cen)); m.positionNode = arma(V); m.castShadowPositionNode = arma(W.uSol);
  const cua = (V) => { const a = fract(atan(V.x, V.z).sub(aG.x).div(Math.PI * 2)).mul(8), e = asin(clamp(V.y, 0, .999)).mul(180 / Math.PI), fe = clamp(e.div(25).add(aG.z.sub(.5).mul(.6)), 0, 3).round(); return vec4(floor(a), fract(a), fe, aG.y); };
  const muestra = (t, q, c) => { const x0 = uv().x.add(q), y = uv().y.oneMinus().add(c.z).div(4); return texture(t, vec2(x0.add(c.w.mul(8)).div(I.length * 8), y)); };
  const c = varying(cua(V)).setInterpolation ? cua(V).toVarying().setInterpolation('flat') : cua(V).toVarying(), sig = c.x.add(1).mod(8), kk = smoothstep(.3, .7, c.y), A = muestra(X.c, c.x, c), B = muestra(X.c, sig, c), al = mix(A.a, B.a, kk), col = mix(A.rgb, B.rgb, kk), n = mix(muestra(X.n, c.x, c), muestra(X.n, sig, c), kk).rgb;
  const o = n.xy.mul(2).sub(1), y = abs(o.x).add(abs(o.y)).oneMinus(), q = max(y.negate(), 0), nt = normalize(vec3(o.x.sub(sign(o.x).mul(q)), y, o.y.sub(sign(o.y).mul(q)))), cg = cos(aG.x.toVarying()), sg = sin(aG.x.toVarying()), N = normalize(vec3(nt.x.mul(cg).add(nt.z.mul(sg)), nt.y, nt.z.mul(cg).sub(nt.x.mul(sg))));
  const tono = mix(vec3(.72, .82, .80), vec3(1.15, 1.08, .8), aG.z.toVarying()), cc = col.mul(tono), v = W.da(positionWorld), ao = clamp(n.b.mul(1.5), 0, 1);
  m.colorNode = cc.mul(ao.mul(.5).add(.5)); m.opacityNode = al; m.alphaTestNode = float(.42); m.normalNode = vista(N); m.roughness = .85; m.aoNode = ao; m.receivedShadowNode = W.sombra(v); m.emissiveNode = trasluz(W, cc, v, ao.mul(ao).mul(.55)); m.alphaToCoverage = false;
  const cs = cua(W.uSol).toVarying(); m.maskShadowNode = muestra(X.c, cs.x, cs).a.greaterThan(.4); return m;
}
export function matAbeto(W) {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide }), c = attribute('color', 'vec3').pow(vec3(2.2)), v = W.da(positionWorld), hoja = smoothstep(.0, .012, c.g.sub(c.r)); m.colorNode = c.mul(1.55); m.normalNode = vista(normalize(normalWorld)); m.roughness = .85; m.receivedShadowNode = W.sombra(v); m.emissiveNode = trasluz(W, c.mul(1.5), v, hoja.mul(.7));
  const b = sin(W.t.mul(1.7).add(positionLocal.x.mul(1.3)).add(positionLocal.y)).mul(.02).mul(smoothstep(4, 16, positionLocal.y)); m.positionNode = positionLocal.add(vec3(b, 0, b.mul(.6))); return m;
}
export function matRoca(W, X, XS, capa) {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide }), q = uv(), c = texture(X.c, q).depth(capa).rgb, n = texture(X.n, q).depth(capa).rgb, g = normalize(normalWorld), p = positionWorld, f = W.campo(p.xz), t = n.xy.mul(2).sub(1);
  // relieve fino sin tangentes: se deducen de la posición y las UV
  const dx = S.dFdx(p), dy = S.dFdy(p), ux = S.dFdx(q), uy = S.dFdy(q), a = cross(dy, g), b = cross(g, dx), tg = a.mul(ux.x).add(b.mul(uy.x)), bt = a.mul(ux.y).add(b.mul(uy.y)), l = max(dot(tg, tg), dot(bt, bt)).max(1e-12).inverseSqrt(), N0 = normalize(g.mul(1).add(tg.mul(l).mul(t.x)).sub(bt.mul(l).mul(t.y)));
  const h = W.ruido(p.xz.mul(1 / 9)).r, k = smoothstep(.45, .8, N0.y.add(h.sub(.5).mul(.7))).mul(.8), hier = texture(XS.c, p.xz.mul(1 / 6)).depth(2).rgb, hum = clamp(f.a.add(smoothstep(W.D.lago + .9, W.D.lago + .15, p.y)), 0, 1), v = W.da(p);
  m.colorNode = mix(c, hier, k).mul(mix(float(1), float(.4), hum)); m.normalNode = vista(deCara(N0)); m.roughnessNode = mix(float(.9), float(.5), hum); m.aoNode = n.b.mul(f.b.mul(.6).add(.4)); m.receivedShadowNode = W.sombra(v); return m;
}
