// Gestos por encima de un clip: gira unos huesos alrededor de los ejes del mundo sin tocar la animación.
//   claves = [[segundo, giro, inclina], …] en radianes; giro positivo mira hacia +X, inclina positivo mira al suelo
import * as T from 'three/webgpu';
const CABEZA = [[/(^|_)(Neck|Cuello)$/, .35], [/(^|_)(Head|Cabeza)$/, .65]], Y = new T.Vector3(0, 1, 0);
export function gesto(o, claves, partes = CABEZA) {
  const H = []; for (const [n, k] of partes) o.traverse((b) => { if (n.test(b.name) && !/Stand/.test(b.name)) H.push({ b, k, q: b.quaternion.clone() }); }); const suma = H.reduce((s, h) => s + h.k, 0) || 1, P = new T.Quaternion(), R = new T.Quaternion(), I = new T.Quaternion(), lado = new T.Vector3(); let puesto = false;
  const en = (t, e) => { let i = claves.findIndex((c) => c[0] > t); if (i < 0) return claves.at(-1)[e] || 0; if (!i) return claves[0][e] || 0; const a = claves[i - 1], b = claves[i], u = (t - a[0]) / (b[0] - a[0]); return (a[e] || 0) + ((b[e] || 0) - (a[e] || 0)) * u * u * (3 - 2 * u); };
  return {
    quita() { if (puesto) for (const h of H) h.b.quaternion.copy(h.q); puesto = false; },   // el mezclador solo escribe lo que cambia: hay que devolverle el hueso como lo dejó
    pon(t) { if (!claves.length) return; const g = en(t, 1), c = en(t, 2); lado.set(1, 0, 0).applyQuaternion(o.getWorldQuaternion(I)); for (const h of H) { h.q.copy(h.b.quaternion); h.b.parent.updateWorldMatrix(true, false); h.b.parent.getWorldQuaternion(P); R.setFromAxisAngle(Y, g * h.k / suma).multiply(I.setFromAxisAngle(lado, c * h.k / suma)); h.b.quaternion.premultiply(P).premultiply(R).premultiply(P.invert()); } puesto = true; },
  };
}
