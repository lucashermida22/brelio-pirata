// Pone a Álvaro de pie en la postura que diga baile.js: caderas, espalda y cabeza giradas a mano; brazos y piernas, buscando dónde van las manos y los pies.
import * as T from 'three/webgpu';
const G = Math.PI / 180, V = (...a) => new T.Vector3(...a), DEDOS = [0, 1, 2, 3, 4];
export function creaBaile(g) {
  const h = (n) => g.getObjectByName(n), huesos = []; g.traverse((o) => { if (o.isBone) huesos.push([o, o.position.clone(), o.quaternion.clone()]); }); g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), donde = (o) => V().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv), largo = (a, b) => donde(a).distanceTo(donde(b)), pelvis = h('Pelvis'), alto = donde(pelvis).y;
  const lados = ['L', 'R'].map((l, i) => { const o = { s: i ? -1 : 1, i, cla: h(`Clavicle_${l}`), bra: h(`UpperArm_${l}`), cod: h(`Forearm_${l}`), man: h(`Hand_${l}`), mus: h(`Thigh_${l}`), rod: h(`Calf_${l}`), pie: h(`Foot_${l}`) }; o.A = [largo(o.bra, o.cod), largo(o.cod, o.man)]; o.P = [largo(o.mus, o.rod), largo(o.rod, o.pie)]; o.suelo = donde(o.pie).y; o.qPie = o.pie.getWorldQuaternion(new T.Quaternion()); o.yaw0 = i ? -.24 : .24;
    // por dónde se dobla cada dedo: alrededor de un eje cruzado entre el dedo y lo que sale de la palma
    const n = V(0, 0, 1).transformDirection(h(`palma_${l}`).matrixWorld); o.dedos = DEDOS.flatMap((d) => [1, 2, 3].map((f) => h(`Finger${d}${f}`+`_${l}`)).filter(Boolean).map((b) => { const hijo = b.children.find((c) => c.isBone), va = hijo ? hijo.getWorldPosition(V()).sub(b.getWorldPosition(V())) : V(0, -1, 0).transformDirection(h(`palma_${l}`).matrixWorld).negate(), eje = V().crossVectors(va.normalize(), n).normalize().applyQuaternion(b.getWorldQuaternion(new T.Quaternion()).invert()); return { b, eje, d }; })); return o; });
  const q1 = new T.Quaternion(), q2 = new T.Quaternion(), e = new T.Euler();
  // gira un hueso en los ejes del personaje
  const gira = (o, q) => { o.parent.updateWorldMatrix(true, false); const m = g.getWorldQuaternion(q2).clone(), pa = o.parent.getWorldQuaternion(new T.Quaternion()), Q = m.multiply(q).multiply(g.getWorldQuaternion(new T.Quaternion()).invert()).multiply(pa.clone()).multiply(o.quaternion); o.quaternion.copy(pa.invert().multiply(Q)); o.updateMatrixWorld(true); };
  const eul = (a, k = 1) => q1.setFromEuler(e.set(a[1] * G * k, a[0] * G * k, a[2] * G * k, 'YXZ')).clone();
  const apunta = (o, hijo, punto) => { const a = o.getWorldPosition(V()), b = hijo.getWorldPosition(V()).sub(a).normalize(), c = punto.clone().sub(a).normalize(), Q = new T.Quaternion().setFromUnitVectors(b, c).multiply(o.getWorldQuaternion(new T.Quaternion())); o.quaternion.copy(o.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(Q)); o.updateMatrixWorld(true); };
  const dobla = (a, b, c, [L1, L2], punto, polo) => { const A = a.getWorldPosition(V()), d = punto.clone().sub(A), D = Math.min(d.length(), (L1 + L2) * .997); d.normalize(); const x = (L1 * L1 - L2 * L2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, L1 * L1 - x * x)), w = polo.clone().addScaledVector(d, -polo.dot(d)).normalize(); apunta(a, b, A.clone().addScaledVector(d, x).addScaledVector(w, y)); apunta(b, c, A.clone().addScaledVector(d, D)); };
  function pon(q) {
    for (const [o, p, r] of huesos) { o.position.copy(p); o.quaternion.copy(r); } g.updateMatrixWorld(true);
    const cuerpo = eul([q.gira, 0, 0]), aMundo = (v) => v.applyMatrix4(g.matrixWorld), dir = (v) => v.transformDirection(g.matrixWorld), sitio = V(q.cad[0], 0, q.cad[2]).applyQuaternion(cuerpo);
    pelvis.position.x += sitio.x; pelvis.position.y += q.cad[1]; pelvis.position.z += sitio.z; gira(pelvis, cuerpo.clone().multiply(eul(q.cadG)));
    for (const n of ['Spine', 'Spine1', 'Spine2']) gira(h(n), cuerpo.clone().multiply(eul(q.pecho, 1 / 3)).multiply(cuerpo.clone().invert()));
    // la cabeza va contra la cámara, no contra el cuerpo: la foto siempre se ve
    for (const [n, k] of [['Neck', .4], ['Head', .6]]) { const total = [q.cab[0] - q.gira - q.cadG[0] - q.pecho[0], q.cab[1] - q.cadG[1] - q.pecho[1], q.cab[2] - q.cadG[2] - q.pecho[2]]; gira(h(n), eul(total, k)); }
    const pecho = cuerpo.clone().multiply(eul(q.cadG)).multiply(eul(q.pecho));
    for (const l of lados) {
      const m = l.i ? q.mR : q.mL, pi = l.i ? q.pR : q.pL, R = l.A[0] + l.A[1]; if (m[1] > .2) gira(l.cla, eul([0, 0, l.s * 16 * Math.min(1, (m[1] - .2) / .6)]));
      const v = V(m[0] * l.s, m[1], m[2]).applyQuaternion(pecho); dobla(l.bra, l.cod, l.man, l.A, l.bra.getWorldPosition(V()).add(dir(v.clone()).multiplyScalar(v.length() * R)), dir(V(l.s * .75, m[1] > .3 ? -.1 : -.55, m[1] > .3 ? -.15 : -.5).applyQuaternion(pecho)));
      const pu = q.pu[l.i]; for (const { b, eje, d } of l.dedos) b.quaternion.multiply(q1.setFromAxisAngle(eje, (d ? 1.35 : .55) * pu));
      const f = V(pi[0] * l.s, 0, pi[1]).applyQuaternion(cuerpo); f.y = l.suelo + pi[4] + .13 * Math.sin(pi[2]); dobla(l.mus, l.rod, l.pie, l.P, aMundo(f), dir(V(l.s * .35, 0, 1).applyQuaternion(cuerpo)));
      const Q = g.getWorldQuaternion(new T.Quaternion()).multiply(eul([q.gira, 0, 0])).multiply(q1.setFromEuler(e.set(pi[2], l.s * pi[3] - l.yaw0, 0, 'YXZ'))).multiply(l.qPie); l.pie.quaternion.copy(l.pie.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(Q)); l.pie.updateMatrixWorld(true);
    }
    g.updateMatrixWorld(true);
  }
  return { pon, alto };
}
