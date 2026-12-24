// Lago, cascadas, rocío y bruma. Todo es función del tiempo: no guarda estado, así que cualquier fotograma se puede repetir.
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { azar } from './datos.js';
import { suelo } from './materia.js';
const { Fn, Loop, vec2, vec3, vec4, float, texture, attribute, positionWorld, positionLocal, cameraPosition, mix, smoothstep, clamp, normalize, dot, cross, max, pow, abs, sin, exp, sqrt, fract, uv, screenCoordinate, uniform, reflector, interleavedGradientNoise } = S;
const fase = (c, g) => float((1 - g * g) / (4 * Math.PI)).div(pow(float(1 + g * g).sub(c.mul(2 * g)).max(1e-3), 1.5));
// blanco del agua rota: difusa por delante y muy brillante a contraluz
const blanco = (W, p) => { const V = normalize(p.sub(cameraPosition)), c = dot(V, W.uSol), v = W.da(p, null, 34); return W.cSol.mul(v).mul(fase(c, .72).mul(1.1).min(.15).add(.06)).add(W.cCielo.mul(.6)); };
export function lago(W, X, escala) {
  const g = new T.PlaneGeometry(W.D.L * 1, W.D.L * 1), m = new T.MeshBasicNodeMaterial(), p = positionWorld, xz = p.xz, t = W.t, D = W.D;
  const r = reflector({ resolutionScale: escala, bounces: false }); r.target.rotateX(-Math.PI / 2); r.target.position.y = D.lago;
  const f = W.campo(xz), bravo = f.g, dist = p.sub(cameraPosition).length(), n = (e, vx, vz) => W.ruido(xz.mul(e).add(vec2(t.mul(vx), t.mul(vz)))).ba.sub(.5);
  const o = n(1 / 31, .006, .011).mul(.055).add(n(1 / 9.3, -.021, .018).mul(.075)).add(n(1 / 2.9, .05, -.04).mul(.085).mul(smoothstep(260, 20, dist))).add(n(1 / 7, .11, .13).mul(.34).mul(clamp(bravo, 0, 1.2))), N = normalize(vec3(o.x, 1, o.y));
  const V = normalize(cameraPosition.sub(p)), F = float(.02).add(pow(max(dot(V, N), 0.).oneMinus(), 5).mul(.98)); r.uvNode = r.uvNode.add(vec2(o.x, o.y).mul(.42));
  const ref = V.negate().div(1.33).add(vec3(o.x, 0, o.y).mul(.5)), hondo0 = float(D.lago).sub(W.alto(xz)), q = xz.add(ref.xz.mul(hondo0.max(0)).div(1.2).clamp(-9, 9)), hondo = float(D.lago).sub(W.alto(q)).max(0).mul(.6).add(hondo0.max(0).mul(.4)), v = W.da(p), rec = hondo.mul(1.9);
  const fondo = texture(X.c, q.mul(1 / 2.7)).depth(3).rgb.mul(.8).mul(texture(X.c, q.mul(1 / 13)).depth(2).rgb.mul(6).add(.35)), luzF = W.cSol.mul(v).mul(D.sol[1]).mul(.32).add(W.cCielo.mul(.6)), abs_ = exp(rec.mul(-1).mul(vec3(.34, .085, .10))), dentro = vec3(.012, .062, .066).mul(luzF).mul(rec.mul(-.22).exp().oneMinus());
  const ca = W.ruido(q.mul(1 / 5).add(vec2(t.mul(.03), t.mul(.02)))).g.sub(W.ruido(q.mul(1 / 4.3).sub(vec2(t.mul(.028), 0))).g).abs(), caust = smoothstep(.09, .0, ca).mul(1.3).add(.6), agua = fondo.mul(luzF).mul(mix(float(1), caust, v)).mul(abs_).add(dentro);
  const e1 = W.ruido(xz.mul(1 / 6.5).add(vec2(t.mul(.02), t.mul(.05)))).g, e2 = W.ruido(xz.mul(1 / 1.7).add(vec2(t.mul(-.04), t.mul(.07)))).g, esp = smoothstep(.62, 1.15, bravo.mul(.72).add(e1.mul(.55)).add(e2.mul(.28))).max(smoothstep(.55, .0, hondo0.add(sin(t.mul(.9).add(e1.mul(9))).mul(.05))).mul(smoothstep(.45, .7, e2.mul(.5).add(e1.mul(.5)))).mul(.55));
  const espe = pow(max(dot(N, normalize(V.add(W.uSol))), 0), 900).mul(22).mul(v).mul(W.cSol);
  m.colorNode = mix(mix(agua, r.rgb.min(14), F).add(espe.mul(F)), vec3(.82).mul(W.cSol.mul(v).mul(D.sol[1] / Math.PI).add(W.cCielo.mul(.8))), esp); const M = new T.Mesh(g, m); M.rotation.x = -Math.PI / 2; M.position.set((D.x0 + D.x1) / 2, D.lago, (D.z0 + D.z1) / 2); M.add(r.target); r.target.position.set(0, 0, 0); r.target.rotation.set(0, 0, 0); M.receiveShadow = false; return { malla: M, reflejo: r };
}
// Caída con velocidad límite: el agua acelera al salir y luego cae a ritmo constante, como en las cascadas grandes
const VT = 23, GR = 9.8, cae = (a) => VT * a - VT * VT / GR * (1 - Math.exp(-GR * a / VT)), caeN = (a) => a.mul(VT).sub(exp(a.mul(-GR / VT)).oneMinus().mul(VT * VT / GR)), edad = (y) => { let a = y / VT + 1; for (let i = 0; i < 12; i++) a -= (cae(a) - y) / Math.max(VT * (1 - Math.exp(-GR * a / VT)), .5); return a; };
export { cae, edad };
// B: { c: centro, r: textura del radio del agujero según el tiempo del agua, T0, T1, som: sombra del dragón } o null
export function cascadas(W, C, B, fina = 0) {
  const pos = [], dat = [], fila = [], idx = []; let b = 0; for (const [ci, c] of C.entries()) {
    const gr = ci === fina, Tm = edad(c.caida + 1), lat = [-c.dir[1], c.dir[0]], v0 = 1.6 + c.ancho * .03, capas = gr ? 6 : 3; for (let q = 0; q < capas; q++) {
      const nx = Math.max(8, Math.round(c.ancho * (gr ? 2 : 1))), ny = gr ? 150 : 48, pre = 7; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const s = i / nx * 2 - 1, k = j / ny, a = k * (Tm + pre / v0) - pre / v0, m = Math.max(a, 0), ab = 1 + m / Tm * .16, av = a < 0 ? a * v0 : v0 * 2.2 * (1 - Math.exp(-m / 1.6)) * (1 + q * .16) + q * .5 + Math.sin(i * .55 + ci * 3 + q * 2 + m * .5) * .6 * Math.min(1, m), ca = a < 0 ? .12 * a * v0 - .25 + q * .06 : cae(a), l = s * c.ancho * .5 * ab;
        pos.push(c.borde[0] + c.dir[0] * av + lat[0] * l, c.borde[1] - ca, c.borde[2] + c.dir[1] * av + lat[1] * l); dat.push(l / ab, a, s, q + ci * 11); fila.push(Tm, gr ? 1 : 0);
        if (i < nx && j < ny) { const o = b + j * (nx + 1) + i; idx.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); }
      } b += (nx + 1) * (ny + 1);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(dat, 4)); g.setAttribute('aT', new T.Float32BufferAttribute(fila, 2)); g.setIndex(idx);
  const m = new T.MeshBasicNodeMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false }), a = attribute('aC', 'vec4'), aT = attribute('aT', 'vec2'), Tm = aT.x, p = positionWorld, nace = a.y.sub(W.ta), sem = a.w.mul(.371), k = clamp(a.y.div(Tm), 0, 1);   // el dibujo viaja con el agua
  const des = W.ruido(vec2(a.x.mul(.09).add(sem), nace.mul(.13))).r.sub(.5).mul(2.4), u = a.x.add(des.mul(k.add(.25)));
  const n1 = W.ruido(vec2(u.mul(1 / 21).add(sem), nace.mul(.13).add(sem))).r, n2 = W.ruido(vec2(u.mul(1 / 8).add(sem.mul(3)), nace.mul(.29))).g, n3 = W.ruido(vec2(u.mul(1 / 3.1).sub(sem), nace.mul(.75))).g, n4 = W.ruido(vec2(u.mul(1 / 1.15).add(sem), nace.mul(1.9))).r;
  const den = n1.mul(.34).add(n2.mul(.32)).add(n3.mul(.24)).add(n4.mul(.16)), bor = smoothstep(1, .70, abs(a.z).add(n2.sub(.5).mul(.7))), lim = mix(float(.37), float(.50), pow(k, .5)), fino = smoothstep(lim, lim.add(mix(float(.20), float(.26), k)), den), bajo = smoothstep(W.D.lago - .5, W.D.lago + 5, p.y);
  let al = fino.mul(bor).mul(mix(float(.90), float(.60), k)).mul(bajo.mul(.7).add(.3)).mul(smoothstep(-3, -1.2, a.y)), sombra = float(1), canto = float(0);
  if (B) {   // hueco: el cuerpo corta el agua y ese corte sigue cayendo con ella
    const rT = (t) => texture(B.r, vec2(t.sub(B.T0).div(B.T1 - B.T0).clamp(0, 1), .5)).level(0).r, dx = p.x.sub(B.c.x).add(n3.sub(.5).mul(2.6)).add(n1.sub(.5).mul(3)), dy = p.y.sub(B.c.y), r0 = rT(W.ta), tc = W.ta.sub(a.y.sub(B.edad)), r1 = rT(tc).mul(.92), q = vec2(dx, dy.add(n2.sub(.5).mul(2.5)).mul(1.15)).length().div(r0.max(.01)), h0 = smoothstep(1.06, .86, q).mul(smoothstep(.02, .4, r0)), h1 = smoothstep(1.1, .8, abs(dx).div(r1.max(.01))).mul(smoothstep(.02, .4, r1)).mul(smoothstep(1, -1.5, dy)), h = max(h0, h1).mul(aT.y);
    canto = max(smoothstep(1.5, 1.02, q.add(n1.sub(.5).mul(.8))).mul(smoothstep(1.5, 7, r0)), smoothstep(1.7, 1.05, abs(dx).div(r1.max(.01))).mul(smoothstep(.02, .6, r1)).mul(smoothstep(1, -3, dy)).mul(.7)).mul(aT.y); al = al.max(canto.mul(den.mul(1.6)).mul(.85)).mul(h.oneMinus());
    // silueta: alas con el borde de atrás en picos, cuerpo, cuello y cola
    const s = p.sub(B.som.xyz).div(B.forma.x), ax = abs(s.x), ala = ax.mul(B.forma.y).sub(s.y.sub(1.5)), cuerda = pow(ax.div(12.5).oneMinus().max(0), .6).mul(7).mul(abs(S.cos(ax.mul(.75))).mul(.35).add(.65)).add(.5);
    const alas = smoothstep(-.9, .3, ala).mul(smoothstep(cuerda.add(.9), cuerda.sub(.3), ala)).mul(smoothstep(12.9, 11.6, ax)), cuerpo = smoothstep(1.4, .7, vec2(s.x.div(1.9), s.y.div(3.4)).length()), cuello = smoothstep(1.5, .5, ax).mul(smoothstep(8, 6.5, s.y)).mul(S.step(0, s.y)), cola = smoothstep(1.5, .3, ax.sub(s.y.add(3).mul(.1))).mul(smoothstep(-13, -11, s.y)).mul(S.step(s.y, 0));
    sombra = max(max(alas, cuerpo), max(cuello, cola)).mul(B.som.w).mul(aT.y).mul(.88).oneMinus();
  }
  m.opacityNode = al; const grue = clamp(den.sub(lim).mul(2.6), 0, 1), v = W.da(p, null, 34), V = normalize(p.sub(cameraPosition)), c = dot(V, W.uSol), luz = W.cSol.mul(v).mul(fase(c, .62).mul(1.7).min(.13).add(.08)).mul(mix(float(1.25), float(.38), grue.mul(grue))).add(W.cCielo.mul(mix(float(.30), float(.62), grue)));
  m.colorNode = luz.mul(mix(vec3(.80, .93, .97), vec3(.97), k.max(canto))).mul(canto.mul(.5).add(1)).mul(sombra).mul(.93); const M = new T.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 2; return M;
}
const cuadrado = (A, n) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, v] of Object.entries(A)) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(v), 4)); g.instanceCount = n; return g; };
const encara = (cen) => { const V = normalize(cameraPosition.sub(cen)), ri = normalize(cross(vec3(0, 1, 0), V)); return { V, ri, up: cross(V, ri) }; }, gira = (a) => vec2(positionLocal.x.mul(S.cos(a)).sub(positionLocal.y.mul(sin(a))), positionLocal.x.mul(sin(a)).add(positionLocal.y.mul(S.cos(a))));
// rocío que se descuelga de la cortina y nubes que rebotan al pie
export function rocio(W, C, Bq, n = 700, suave = 0) {   // suave: de 0 a 1, las nubes del pie se ensanchan y clarean (de lejos, sobre roca en sombra, se veían como un parche)
  const r = azar(5), A = [], B = [], E = []; for (const c of C) { const N = Math.round(n * Math.min(1.5, .35 + c.ancho / 26)); for (let i = 0; i < N; i++) { A.push(...c.borde, c.ancho); B.push(c.dir[0], c.dir[1], edad(c.caida), i < N * .62 ? 0 : 1); E.push(r(), r(), r(), r()); } }
  const g = cuadrado({ iA: A, iB: B, iE: E }, A.length / 4), m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), a = attribute('iA', 'vec4'), b = attribute('iB', 'vec4'), e = attribute('iE', 'vec4'), dir = vec3(b.x, 0, b.y), lat = vec3(b.y.negate(), 0, b.x), nube = b.w;
  const vida = mix(b.z.mul(e.w.mul(.25).add(.95)), e.w.mul(6).add(6), nube), u = fract(W.ta.div(vida).add(e.x)), s = u.mul(vida), l = e.y.mul(2).sub(1).mul(a.w).mul(.5), tq = sin(W.ta.mul(.6).add(e.z.mul(40))).mul(u).mul(2.2);
  const pc = a.xyz.add(lat.mul(l.mul(u.mul(.35).add(1)).add(tq))).add(dir.mul(s.mul(e.z.mul(1.1).add(.5)).add(3))).sub(vec3(0, caeN(s), 0)), pn = vec3(a.x, W.D.lago, a.z).add(lat.mul(l.mul(u.mul(1.6).add(1)))).add(dir.mul(u.mul(e.z.mul(46).add(8)).add(9))).add(vec3(0, sqrt(u).mul(a.w.mul(.32).add(7)).mul(e.w.mul(.8).add(.4)).add(.8), 0));
  const cen = mix(pc, pn, nube), tam = mix(u.mul(3.2).add(.6).mul(e.z.mul(.8).add(.6)), sqrt(u).mul(11 + 13 * suave).add(2.5 + 5 * suave).mul(e.z.mul(.7).add(.6)).mul(a.w.div(26).add(.55)), nube), k = encara(cen), q = gira(e.x.mul(6.28).add(u.mul(1.2)));
  m.positionNode = cen.add(k.ri.mul(q.x.mul(tam))).add(k.up.mul(q.y.mul(tam).mul(mix(float(1.9), float(1), nube)))); const v = vec4(u, nube, tam, 0).toVarying(), p = positionWorld, sue = max(W.alto(p.xz), W.D.lago), cam = clamp(p.sub(cameraPosition).length().sub(3).div(14), 0, 1);
  m.opacityNode = nubeAlfa(W, e).mul(clamp(p.y.sub(sue).div(v.z.mul(.6).add(.6)).add(.12), 0, 1)).mul(cam).mul(smoothstep(0, .12, v.x)).mul(smoothstep(1, .5, v.x)).mul(mix(float(.11), float(.07 - .056 * suave), v.y)).mul(claro(W, Bq, p)); m.colorNode = blanco(W, p); const M = new T.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 3; return M;
}
// el hueco que abre el cuerpo también aparta la bruma y las gotas que quedan delante
const claro = (W, B, p, a = .8, b = 1.5) => { if (!B) return float(1); const r = texture(B.r, vec2(W.ta.sub(B.T0).div(B.T1 - B.T0).clamp(0, 1), .5)).level(0).r, s = B.som.xyz, d = vec2(p.x.sub(s.x).mul(.75), p.y.sub(s.y)).length().div(r.max(.01)); return mix(float(1), smoothstep(a, b, d), smoothstep(.2, 2.5, r)); };
const nubeAlfa = (W, e, d = 1.1) => { const vv = uv().mul(2).sub(1), nn = W.ruido(uv().mul(.33).add(e.xy.toVarying())).r.mul(.65).add(W.ruido(uv().mul(.9).add(e.zw.toVarying())).g.mul(.45)); return smoothstep(1, .05, dot(vv, vv).add(nn.sub(.5).mul(d))); };
// El golpe: gotas, jirones y nubes que salen de la cortina, y el agua que luego suelta el dragón. ruta = textura con su posición según el tiempo del agua
export function golpe(W, B, n = [9000, 1500, 260, 2600]) {
  const r = azar(9), K = [], E = [], F = []; n.forEach((c, k) => { for (let i = 0; i < c; i++) { K.push(k, r(), r(), r()); E.push(r(), r(), r(), r()); F.push(r(), r(), r(), r()); } }); const N = K.length / 4, g = cuadrado({ iK: K, iE: E, iF: F }, N), m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), k = attribute('iK', 'vec4'), e = attribute('iE', 'vec4'), f = attribute('iF', 'vec4'), es = (i) => S.step(i - .5, k.x).mul(S.step(k.x, i + .5));
  const jir = es(1), nub = es(2), esc = es(3), ruta = (t) => texture(B.ruta, vec2(t.sub(B.T0).div(B.T1 - B.T0).clamp(0, 1), .5)).level(0).xyz, rad = (t) => texture(B.r, vec2(t.sub(B.T0).div(B.T1 - B.T0).clamp(0, 1), .5)).level(0).r;
  // golpe: casi todo sale al romper; el resto, mientras pasa el cuerpo
  const t0 = mix(float(B.Tr).add(k.y.mul(k.y).mul(k.y).mul(1.15)), float(B.Tr).add(.12).add(k.y.mul(3.4)), esc), s = W.ta.sub(t0), vida = mix(mix(float(2.6), float(4.2), nub), float(2.3), esc).mul(e.w.mul(.6).add(.7)), viva = S.step(0, s).mul(S.step(s, vida)), u = clamp(s.div(vida), 0, 1), an = k.z.mul(6.2832), R = rad(t0.add(.06)).max(1.6).mul(mix(e.x.sqrt().mul(.5).add(.65), e.x.mul(.45).add(1.1), max(jir, nub)));
  const o1 = vec3(B.c.x, B.c.y, B.c.z).add(vec3(S.cos(an).mul(R), sin(an).mul(R).mul(.8), e.y.mul(3))), f2 = f.x.mul(f.x), lob = W.ruido(vec2(k.z.mul(2), f.w.mul(.05))).level(0).g.sub(.2).mul(2.3).clamp(.25, 1.7), v1 = vec3(S.cos(an).mul(f2.mul(17).add(5)), sin(an).mul(f.y.mul(10).add(4)).add(2.5), f.z.mul(f.z).mul(mix(float(20), float(7), max(jir, nub))).add(2)).mul(mix(mix(float(1), float(.8), jir), float(.42), nub)).mul(lob);
  const rd = ruta(t0), ex = k.z.mul(2).sub(1), o2 = rd.add(vec3(ex.mul(11.5), abs(ex).mul(1.2).sub(.6), e.y.mul(5).sub(3.5))), vd = ruta(t0.add(.05)).sub(ruta(t0.sub(.05))).div(.1), v2 = vd.mul(.72).add(f.xyz.sub(.5).mul(vec3(5, 5, 5))), o = mix(o1, o2, esc), v = mix(v1, v2, esc);
  const kr = mix(mix(float(.55), float(1.5), nub), float(.7), esc), q = exp(kr.mul(s).negate()).oneMinus().div(kr), vt = mix(mix(float(15), float(9), jir), float(1.6), nub), cen = o.add(v.mul(q)).sub(vec3(0, vt.mul(s.sub(q)), 0)), vel = v.mul(exp(kr.mul(s).negate())).sub(vec3(0, vt.mul(q.mul(kr)), 0));
  const c = encara(cen), vx = dot(vel, c.ri), vy = dot(vel, c.up), lv = sqrt(vx.mul(vx).add(vy.mul(vy))).max(.01), ax = vec2(vx, vy).div(lv), fi = f.w.mul(f.w).mul(f.w), go = fi.mul(.06).add(.012), tam = mix(mix(go, e.z.mul(.8).add(.35).mul(u.mul(1.8).add(.6)), jir), sqrt(u).mul(6.5).add(1.6).mul(e.z.mul(.7).add(.6)), nub), lar = mix(mix(go.add(lv.mul(.011).mul(W.ritmo)), tam.mul(1.7), jir), tam, nub);
  const x = positionLocal.x.mul(tam), y = positionLocal.y.mul(lar), gi = gira(e.y.mul(6.28).add(u)).mul(tam), px = mix(ax.y.mul(x).add(ax.x.mul(y)), gi.x, nub), py = mix(ax.x.negate().mul(x).add(ax.y.mul(y)), gi.y, nub); m.positionNode = mix(vec3(0, -500, 0), cen.add(c.ri.mul(px)).add(c.up.mul(py)), viva);
  const w = vec4(u, jir, nub, viva).toVarying(), vv = uv().mul(2).sub(1), gota = smoothstep(1, .35, vv.length()), nu = nubeAlfa(W, e, 1.5), p = positionWorld, cam = smoothstep(5, 20, p.sub(cameraPosition).length()), jr = nu.mul(smoothstep(.40, .62, W.ruido(uv().mul(vec2(.75, .4)).add(f.xy.toVarying())).g));
  m.opacityNode = mix(mix(gota.mul(.5), jr.mul(.62).mul(claro(W, B, positionWorld, .5, 1.15)), w.y), nu.mul(.035).mul(claro(W, B, positionWorld)), w.z).mul(smoothstep(1, .55, w.x)).mul(smoothstep(0, .04, w.x)).mul(cam).mul(w.w); m.colorNode = blanco(W, p).mul(mix(float(1.35), mix(float(.42), float(1.05), smoothstep(.25, .75, W.ruido(uv().mul(vec2(.9, .5)).add(f.zw.toVarying())).r)), max(w.y, w.z))); const M = new T.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 4; return M;
}
// Niebla con rayos de luz: recorre la vista desde la cámara y pregunta al relieve si ahí da el sol
export function aire(W, prof, camU, pasos = 18, gpu = true) {
  const ver = Fn(([q]) => {
    const d = prof.sample(q).r, ndc = vec4(q.x.mul(2).sub(1), q.y.oneMinus().mul(2).sub(1), gpu ? d : d.mul(2).sub(1), 1), h = camU.invVP.mul(ndc), p = h.xyz.div(h.w), ro = camU.pos, dv = p.sub(ro), L = dv.length().min(2600), rd = dv.div(dv.length().max(1e-3)), c = dot(rd, W.uSol), F = fase(c, .76).mul(.75).add(fase(c, .2).mul(.35)), Tr = float(1).toVar(), I = vec3(0).toVar(), ant = float(0).toVar(), ru = interleavedGradientNoise(screenCoordinate.xy.add(camU.fr.mul(5.588)));
    Loop(pasos, ({ i }) => {
      const k = float(i).add(1).div(pasos), s = k.mul(k).mul(k.mul(.6).add(.4)).mul(L), ds = s.sub(ant), x = ro.add(rd.mul(ant.add(ds.mul(ru)))), f = W.campo(x.xz), n = W.ruido(x.xz.mul(1 / 170).add(vec2(W.t.mul(.004), x.y.mul(.006)))).r, alt = x.y.sub(W.D.lago).max(0);
      const base = exp(alt.mul(-1 / 38)).mul(.0009).mul(n.mul(2.1).sub(.25).max(.1)).add(exp(alt.mul(-1 / 330)).mul(.00010)), ro2 = W.ruido(x.xz.mul(1 / 95).add(vec2(W.t.mul(.006), x.y.mul(.013)))).ba.sub(.5).mul(110), br = W.campo(x.xz.add(ro2)).g.add(W.campo(x.xz.sub(ro2.yx.mul(.8))).g).mul(.5).mul(exp(alt.mul(-1 / 30))).mul(.0042).mul(n.mul(.8).add(.5)), pl = x.sub(W.nube.xyz), den = base.add(br).add(exp(dot(pl, pl).mul(-1 / 260)).mul(W.nube.w).mul(n.mul(1.4).add(.1))), t = exp(den.mul(ds).negate()), v = W.da(x, f), li = W.cSol.mul(v).mul(F).mul(.3).add(W.cCielo.mul(mix(float(.26), float(.5), clamp(alt.div(260), 0, 1))));
      I.addAssign(li.mul(Tr).mul(t.oneMinus())); Tr.mulAssign(t); ant.assign(s);
    });
    return vec4(I, Tr);
  });
  return ver;
}
export function texRuido() {   // rg: ruido suave y ruido con filamentos; ba: pendientes para las olas. Repetible
  const n = 512, r = azar(3), gr = (k) => { const g = new Float32Array(k * k); for (let i = 0; i < g.length; i++) g[i] = r(); return (x, y) => { x *= k; y *= k; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[((b % k + k) % k) * k + (a % k + k) % k]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const O = [4, 8, 16, 32, 64, 128].map(gr), Q = [5, 10, 20, 40, 80, 160].map(gr), a = new Float32Array(n * n), b = new Float32Array(n * n), nor = (A) => { let s = 0, q = 0; for (const x of A) s += x; s /= A.length; for (const x of A) q += (x - s) ** 2; q = Math.sqrt(q / A.length); for (let i = 0; i < A.length; i++) A[i] = Math.min(1, Math.max(0, .5 + (A[i] - s) / q * .19)); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n; let s = 0, t = 0, w = .5; for (let o = 0; o < 6; o++) { s += O[o](x, y) * w; t += (1 - Math.abs(Q[o](x, y) * 2 - 1)) * w; w *= .56; } a[j * n + i] = s; b[j * n + i] = t; } nor(a); nor(b);
  const d = new Uint8Array(n * n * 4), q = (i, j) => a[((j + n) % n) * n + (i + n) % n]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d.set([a[j * n + i] * 255, b[j * n + i] * 255, Math.min(255, Math.max(0, 128 + (q(i + 1, j) - q(i - 1, j)) * 1500)), Math.min(255, Math.max(0, 128 + (q(i, j + 1) - q(i, j - 1)) * 1500))], (j * n + i) * 4);
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
