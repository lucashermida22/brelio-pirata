// Peso en los movimientos: los giros arrancan y frenan con inercia (una pirueta nunca salta de un fotograma a otro), las posturas se
// funden y quien corre da la zancada según el terreno que recorre, no según el reloj. Solo toca a quien se ha colocado con `put`
// (b.suave); el duelo y las presas, que van al milímetro, se quedan como están. Lleva memoria entre fotogramas: un corte la borra.
import { corre } from './actor.js';
export function makeInercia(T, B, cam) {
  const v = () => new T.Vector3(), M = new Map(B.map((b) => [b, { q: new T.Quaternion(), c: v(), c0: v(), x: 0, y: 0, f: 0, p0: 0, buf: null, on: 0 }])), Q = new T.Quaternion(), P = v(), U = v(), cp = v(), cv = v(), D = v(); let tp = -9;
  const cerca = (a, z) => a + Math.atan2(Math.sin(z - a), Math.cos(z - a));      // el ángulo z contado por el camino más corto desde a
  return function inercia(t, cam_) {
    const dt = t - tp; tp = t;
    if (Math.abs(dt) < 1e-6) { B.forEach((b) => { const m = M.get(b); if (!m.on || !b.suave || !b.root.visible) return; const s = b.root.scale.x; b.root.quaternion.copy(m.q); b.root.position.copy(m.c).sub(U.set(0, .95 * s, 0).applyQuaternion(m.q)); b.pivot.rotation.x = m.x; b.inner.rotation.y = m.y; b.buf.set(m.buf); b.pose(b.buf); b.root.updateMatrixWorld(true); }); return; }      // congelado por un golpe: todos quietos, tal cual estaban
    let corte = dt <= 0 || dt > .12; D.subVectors(cam_, cp); if (D.distanceTo(cv) > 2.5 + cv.length() * 1.2 + dt * 60) corte = true; cv.copy(D); cp.copy(cam_);
    B.forEach((b) => { const m = M.get(b), s = b.root.scale.x; if (!b.suave || !b.root.visible) { m.on = 0; return; }
      const cadera = P.copy(U.set(0, .95 * s, 0).applyQuaternion(b.root.quaternion)).add(b.root.position), sigue = m.on && !corte && cadera.distanceTo(m.c) < 9 + m.c.distanceTo(m.c0) * 2; m.c0.copy(sigue ? m.c : cadera);
      if (b.paso) { const d = sigue ? cadera.distanceTo(m.c) / s : 0, n = b.fase - m.p0; m.f = sigue ? m.f + (d > dt ? Math.min(d / 2.5, dt * 5.5) : Math.max(0, Math.min(n, dt * 3))) : b.fase; m.p0 = b.fase; corre(b.buf, m.f, b.paso); }
      if (!m.buf) m.buf = new Float32Array(b.buf.length);
      if (sigue) { const k = 1 - Math.exp(-dt * 20), kb = 1 - Math.exp(-dt * (b.paso ? 60 : 30)); Q.copy(m.q).slerp(b.root.quaternion, k); b.root.quaternion.copy(Q); b.root.position.copy(cadera).sub(U.set(0, .95 * s, 0).applyQuaternion(Q)); m.x += (cerca(m.x, b.pivot.rotation.x) - m.x) * k; m.y += (cerca(m.y, b.inner.rotation.y) - m.y) * k; b.pivot.rotation.x = m.x; b.inner.rotation.y = m.y; for (let i = 0; i < m.buf.length; i++) b.buf[i] = m.buf[i] += (b.buf[i] - m.buf[i]) * kb; b.pose(b.buf); }
      else { m.x = b.pivot.rotation.x; m.y = b.inner.rotation.y; m.buf.set(b.buf); if (b.paso) b.pose(b.buf); }
      m.q.copy(b.root.quaternion); m.c.copy(cadera); m.on = 1; b.root.updateMatrixWorld(true); }); };
}
