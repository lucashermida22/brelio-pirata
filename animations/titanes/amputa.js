// Titanes que pierden brazos y piernas enteros. El cuerpo deja de dibujar el miembro (titan.js, uAm), queda el muñón sangrando y el pedazo,
// que es otro titán igual del que solo se dibuja esa parte, sale volando, cae y se queda en el suelo.
//   AM.corta(titán, 'bR' | 'bL' | 'pR' | 'pL', t, { v, w, dir })   en segundos de escena; se apunta una vez, al montar la escena
//   AM.antes(t)   después de colocar la fila: quien ha perdido una pierna y lleva `rod` hinca la rodilla
//   AM.despues(t) con todos ya en su postura
import { makeCarne } from './cortes.js';
import { POSE, mixPose } from '../ring/boxer.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
export const CORTA = { brazo: .34, pierna: .56 };      // dónde muerde la hoja, en la postura de reposo
const PARTE = { bR: { c: 0, h: 'uaR', fin: 'haR', x: -1 }, bL: { c: 1, h: 'uaL', fin: 'haL', x: 1 }, pR: { c: 2, h: 'thR', fin: 'ftR', x: -1, p: 1 }, pL: { c: 3, h: 'thL', fin: 'ftL', x: 1, p: 1 } };
export function makeAmputa({ T, scene, boxer, BL, ST, S, q, W, GROUND = -31 }) {
  const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), L = [], esf = new T.SphereGeometry(1, 28, 14), carne = makeCarne(T, 1), RE = { th: .9, ua: 1.4 };
  const J = Array.from({ length: q.mob ? 3 : 5 }, () => BL.burst(q.mob ? 170 : 420, { speed: 18, up: 5, grav: 15, drag: .6, size: 1, cone: .78, life: 2, emit: 1.7 })), a1 = v3(), a2 = v3(), Q = new T.Quaternion(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion();
  // sección del miembro por donde se corta: centro y radios, medidos en la malla de cada titán
  function seccion(H, P) { const d = H.d.p, m = [9, -9, 9, -9], z = P.p ? CORTA.pierna : CORTA.brazo; for (let i = 0; i < d.length; i += 3) { const x = d[i] * P.x, y = d[i + 1]; if (P.p ? (x < 0 || Math.abs(y - z) > .012) : (Math.abs(x - z) > .012 || y < 1)) continue; const u = P.p ? d[i] : y, w = d[i + 2]; m[0] = Math.min(m[0], u); m[1] = Math.max(m[1], u); m[2] = Math.min(m[2], w); m[3] = Math.max(m[3], w); } if (m[0] > m[1]) return P.p ? { u: .11 * P.x, w: 0, a: .06, b: .06 } : { u: 1.4, w: 0, a: .045, b: .045 }; return { u: (m[0] + m[1]) / 2, w: (m[2] + m[3]) / 2, a: (m[1] - m[0]) / 2, b: (m[3] - m[2]) / 2 }; }
  function tapa(hueso, P, s) { const m = new T.Mesh(esf, carne); if (P.p) { m.position.set(s.u - .1 * P.x, CORTA.pierna - RE.th, s.w); m.rotation.z = Math.PI / 2; } else m.position.set(P.x * (CORTA.brazo - .19), s.u - RE.ua, s.w); m.scale.set(Math.min(s.a, s.b) * .22, s.a * .99, s.b * .99); m.visible = false; hueso.add(m); return m; }
  return { L,
    corta(H, parte, t0, o = {}) { if (!H.carne || L.some((e) => e.H === H && e.parte === parte)) return null; const P = PARTE[parte], s = seccion(H, P), k = H.kit.mats(H.key, H.d, { tint: H.tint, hz: .03 }), x = { ...boxer(H.G_.base, k.list), S: k.S }; x.root.visible = false; scene.add(x.root); const cuello = L.length; k.S.uAm.value.setComponent(P.c, -1);
      const e = { H, parte, P, t0, x, m0: tapa(H.bones[P.h], P, s), m1: tapa(x.bones[P.h], P, s), o: { v: [P.x * 9, 9, -4], w: 5, fuerza: 4, ...o }, j: J[cuello % J.length], p0: v3(), q0: new T.Quaternion(), g0: v3(), w0: v3(), e0: v3(), ok: false }; L.push(e); return e; },
    // cuánto ha hincado ya la rodilla
    rodilla(H, t) { let k = 0; for (const e of L) if (e.H === H && e.P.p && e.o.rod) k = Math.max(k, sm((t - e.t0 - .08) / .5)); return k; },
    antes(t) { W.giants.forEach((H) => { const k = this.rodilla(H, t); if (k > 0) { mixPose(H.buf, POSE.kneel, k, H.buf); H.pose(H.buf); } }); },
    despues(t, cam) { W.giants.forEach((H) => { if (H.st && H.st.uAm) H.st.uAm.value.set(0, 0, 0, 0); }); J.forEach((j) => { j.m.visible = false; j.t.value = -1; });
      L.forEach((e, n) => { const { H, P, x, o } = e, a = t - e.t0, vis = H.root.visible, on = a >= 0 && vis; e.m0.visible = on; e.m1.visible = x.root.visible = on; if (!on) { if (a < 0) e.ok = false; return; } H.st.uAm.value.setComponent(P.c, 1); x.S.uEv.value = H.st.uEv.value; if (H.st.uEv.value > .45) e.m0.visible = e.m1.visible = false;
        H.root.updateMatrixWorld(true); const c = e.m0.getWorldPosition(a1), fuera = H.bones[P.h].getWorldQuaternion(Q);
        // en el instante del tajo se copia la postura entera: de ahí en adelante el pedazo es rígido
        if (!e.ok) { e.ok = true; Object.keys(H.bones).forEach((b) => { x.bones[b].position.copy(H.bones[b].position); x.bones[b].quaternion.copy(H.bones[b].quaternion); }); x.pivot.rotation.copy(H.pivot.rotation); x.inner.rotation.copy(H.inner.rotation); e.p0.copy(H.root.position); e.q0.copy(H.root.quaternion); x.root.scale.copy(H.root.scale); e.w0.copy(c); H.bones[P.fin].getWorldPosition(e.g0); e.e0.subVectors(e.g0, e.w0).normalize(); e.g0.lerp(e.w0, .45); x.S.uGrip.value = .35; }
        const s = a < .14 ? a * .4 : .056 + (a - .14), g = 40, y0 = (o.suelo ?? GROUND) + .05 * H.root.scale.x, [vx, vy, vz] = o.v, tv = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * Math.max(0, e.g0.y - y0)))) / g, t1 = Math.min(s, tv), re = Math.max(0, s - tv), fr = (1 - Math.exp(-re * 3)) / 3;
        a2.set(e.g0.x + vx * (t1 + fr * .5), re > 0 ? y0 + Math.abs(Math.sin(Math.min(1, re / .45) * Math.PI)) * 1.8 * (re < .45 ? 1 : 0) : e.g0.y + vy * s - g * s * s / 2, e.g0.z + vz * (t1 + fr * .5));
        e.eje = e.eje || v3(P.p ? .4 : .2, .3, P.x).normalize(); Q1.setFromAxisAngle(e.eje, -o.w * P.x * (t1 + fr * .3)); if (s > tv - .14) { const d = e.e0.clone().applyQuaternion(Q1), h = d.clone().setY(0).normalize(), k = sm((s - tv + .14) / .34); Q1.premultiply(Q2.setFromUnitVectors(d, h).slerp(new T.Quaternion(), 1 - k)); }
        x.root.quaternion.copy(Q1).multiply(e.q0); x.root.position.copy(e.p0).sub(e.g0).applyQuaternion(Q1).add(a2); x.root.updateMatrixWorld(true); if (re > 0 && re < .5) S().sh = Math.max(S().sh, .22 * Math.exp(-re * 8));
        // el tajo, el golpe y el chorro del muñón
        const d = P.p ? v3(0, -1, 0) : v3(P.x, 0, 0); d.applyQuaternion(fuera); if (a < 2.4 && e.j.edad !== t + '') { e.j.m.visible = true; e.j.t.value = a; e.j.o.value.copy(c); e.j.d.value.copy(d).add(v3(0, P.p ? 1.1 : .35, 0)).normalize(); }
        if (a < .4 && !o.mudo) { const l = v3().crossVectors(d, v3().subVectors(cam.position, c)).normalize(), R = H.sc * .2, f = v3().subVectors(cam.position, c).normalize(); ST.add(e.w0.clone().addScaledVector(l, -R * 1.5).addScaledVector(d, R * .35), e.w0.clone().addScaledVector(f, R * .5), e.w0.clone().addScaledVector(l, R * 1.6).addScaledVector(d, -R * .3), .15, a, .34, { seed: 90 + n * 3, stay: 1 }); } if (a < 1.5) ST.golpe(e.w0, o.fuerza, a, { tinta: false, dir: d }); if (a < .5) S().sh = Math.max(S().sh, .45 * Math.exp(-a * 8)); }); } };
}
