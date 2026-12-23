// Lo que Álvaro hace por encima de su clip: la cabeza (mirar al dragón, sacudirse la arena, decir que sí) y las dos manos, del manillar al aire.
import * as T from 'three/webgpu';
import * as R from '../tiempos.js';

const DEDOS = [0, 1, 2, 3, 4].flatMap((d) => [1, 2, 3].map((f) => `Finger${d}${f}`));
export function creaCuerpo(g, moto, clip) {
  const hueso = (n) => g.getObjectByName(n), cuello = ['Neck', 'Head'].map(hueso), lados = ['L', 'R'].map((l, i) => ({ signo: i ? -1 : 1, i, brazo: hueso(`UpperArm_${l}`), codo: hueso(`Forearm_${l}`), mano: hueso(`Hand_${l}`), dedos: DEDOS.map((d) => hueso(`${d}_${l}`)) }));
  for (const l of lados) l.abiertos = l.dedos.map((d) => d.quaternion.clone());      // la mano del modelo sin animar está abierta
  const qp = new T.Quaternion(), qm = new T.Quaternion(), qd = new T.Quaternion(), qw = new T.Quaternion(), eu = new T.Euler(), inv = new T.Matrix4(), V = () => new T.Vector3(), a = V(), b = V(), h = V(), e = V(), m = V(), d0 = V(), d1 = V(), polo = V(), t0 = V(), t1 = V();
  // la izquierda coge la carta (lo trae el clip) y ya no la suelta: los dedos se quedan como en AGARRA
  const AGARRA = 3.3; clip.setTime(AGARRA); const izq = lados[0], cogida = izq.dedos.map((o) => o.quaternion.clone());
  // gira el hueso lo justo para que hijo quede mirando a punto (en el mundo)
  const apunta = (o, hijo, punto) => { o.getWorldPosition(a); hijo.getWorldPosition(b); qd.setFromUnitVectors(b.sub(a).normalize(), d0.copy(punto).sub(a).normalize()); o.getWorldQuaternion(qw).premultiply(qd); o.parent.getWorldQuaternion(qp).invert(); o.quaternion.copy(qp.multiply(qw)); o.updateMatrixWorld(true); };
  function lleva(l, punto) {
    const A = l.brazo.getWorldPosition(V()), C = l.codo.getWorldPosition(V()), M = l.mano.getWorldPosition(V()), L1 = A.distanceTo(C), L2 = C.distanceTo(M), dir = e.copy(punto).sub(A), D = Math.min(dir.length(), (L1 + L2) * .995); dir.normalize();
    const x = (L1 * L1 - L2 * L2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, L1 * L1 - x * x)); polo.set(l.signo * .8, -.6, -.35).transformDirection(moto.matrixWorld); polo.addScaledVector(dir, -polo.dot(dir)).normalize();
    m.copy(A).addScaledVector(dir, x).addScaledVector(polo, y); const fin = h.copy(A).addScaledVector(dir, D); apunta(l.brazo, l.codo, m); apunta(l.codo, l.mano, fin);
  }
  // gira la muñeca, repartido entre antebrazo y mano, para que la carta quede de cara a quien mira desde delante
  const carta = hueso('carta'), giro = hueso('Twist_L'), frente = V(), cara = V(), eje = V();
  function ensena(l, k) {
    eje.copy(l.mano.getWorldPosition(b)).sub(l.codo.getWorldPosition(a)).normalize(); cara.set(0, 0, 1).transformDirection(carta.matrixWorld); frente.set(0, 0, 1).transformDirection(moto.matrixWorld);
    for (const x of [cara, frente]) x.addScaledVector(eje, -x.dot(eje)).normalize(); const an = Math.atan2(d0.crossVectors(cara, frente).dot(eje), cara.dot(frente)) * k;
    for (const o of [giro, l.mano]) { o.getWorldQuaternion(qw).premultiply(qd.setFromAxisAngle(eje, an / 2)); o.parent.getWorldQuaternion(qp).invert(); o.quaternion.copy(qp.multiply(qw)); o.updateMatrixWorld(true); }
  }
  function pon(s) {
    clip.setTime(Math.min(Math.max(0, s), R.DURA - 1e-3));
    if (s > AGARRA) izq.dedos.forEach((o, i) => o.quaternion.copy(cogida[i]));
    moto.updateMatrixWorld(true); const c = R.cabeza(s);
    cuello.forEach((o, i) => { const w = i ? .62 : .38; o.parent.updateWorldMatrix(true, false); o.parent.getWorldQuaternion(qp); qp.premultiply(moto.getWorldQuaternion(qm).invert()); qd.setFromEuler(eu.set(c.sube * w, c.gira * w, c.ladea * w, 'YXZ')); o.quaternion.premultiply(qp.clone().invert().multiply(qd).multiply(qp)); });
    moto.updateMatrixWorld(true); const q = R.manos(s);
    for (const l of lados) {
      if (q.k <= 0) continue;
      // de la mano en el manillar a la mano arriba, girando alrededor del hombro
      l.brazo.getWorldPosition(a); inv.copy(moto.matrixWorld).invert(); const hom = V().copy(a).applyMatrix4(inv), de = t0.copy(l.mano.getWorldPosition(b)).applyMatrix4(inv); de.sub(hom);
      const largo = l.brazo.getWorldPosition(V()).distanceTo(l.codo.getWorldPosition(V())) + l.codo.getWorldPosition(V()).distanceTo(l.mano.getWorldPosition(V())), an = q.abre[l.i];
      t1.set(l.signo * Math.sin(an), Math.cos(an), q.delante).normalize(); const r0 = de.length(), u0 = d1.copy(de).normalize(), medio = V().set(l.signo * .85, .1, .5).normalize(), k = q.k, dir = k < 1 ? u0.multiplyScalar((1 - k) ** 2).addScaledVector(medio, 2 * k * (1 - k)).addScaledVector(t1, k * k).normalize() : V().copy(t1).addScaledVector(medio, (1 - k)).normalize();
      const fin = V().copy(hom).addScaledVector(dir, r0 + (largo * q.estira - r0) * Math.min(1, k)).applyMatrix4(moto.matrixWorld); lleva(l, fin); if (l === izq) ensena(l, Math.min(1, k));
      if (l !== izq) l.dedos.forEach((o, i) => o.quaternion.slerp(l.abiertos[i], q.dedos * .85));
    }
    moto.updateMatrixWorld(true);
  }
  return { pon };
}
