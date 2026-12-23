// Después de escribir la palabra: el dragón espera a su lado, no viene nadie, cierra la garra llena de arena y se va. Se le escapa un grano, y la cámara se queda con él mientras anochece.
//   const p = creaPunadoPlano({ s, ancho, plano })      antes de cargar la zona: le añade a la palabra los agujeros que dejan sus patas
//   p.suelo(alto)      en cuanto se sabe la altura de la arena;  p.dragon(t), p.camara(t), p.piezas(k, viento)
//   t cuenta desde el principio del plano:  0 a 1,6  espera y baja la cabeza   1,6  cierra la garra   2,3 a 3,5  se mira la arena y despega   3,5 a 6,5  el grano
import { lugar, ejes } from '../../motor/webgpu/desierto/surcos.js';
import { creaPunado } from '../../motor/webgpu/desierto/punado.js';
import { creaGrano } from '../../motor/webgpu/desierto/grano.js';
import { mult, trs } from '../../motor/webgpu/mates.js';
import { PALMA, SUELO } from '../volar/gestos.js';

export const PUNADO = { total: 6.5, cierra: 1.6, escapa: 3.02,
  sitio: [9, -15], frente: [0.86, -0.5], grande: 1.5,      // dónde mete la garra, desde el final de la palabra, y hacia dónde mira el dragón (derecha, fondo)
  ojo: [5.9, -11.6, 4], ojoMira: [1.1, 0, 3.9], fovQ: 47,      // la cámara quieta, desde la garra: derecha, fondo y alto
  cuello: [0.92, 0.36, -0.7],      // mientras mira el puñado: cuánto baja el cuello, cuánto gira y cuánto levanta el morro
  bola: [0.21, 0.13, 0.22], cerca: 0.115, fovG: 30, radio: 0.0115 };
const corta = (x) => Math.min(1, Math.max(0, x)), suave = (a, b, x) => { const t = corta((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); }, mezcla = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const linea = (l) => (t) => { let i = 1; while (i < l.length - 1 && t > l[i][0]) i++; const [a, x] = l[i - 1], [b, y] = l[i]; return x + (y - x) * suave(a, b, t); };
const por = (p, s) => [p[3] * s[0] + p[0] * s[3] + p[1] * s[2] - p[2] * s[1], p[3] * s[1] - p[0] * s[2] + p[1] * s[3] + p[2] * s[0], p[3] * s[2] + p[0] * s[1] - p[1] * s[0] + p[2] * s[3], p[3] * s[3] - p[0] * s[0] - p[1] * s[1] - p[2] * s[2]];
const en = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);

export function creaPunadoPlano({ s, ancho, plano = {}, antes = 0 }) {
  const P = { ...PUNADO, ...plano }, { f, r } = ejes(s), u0 = ancho / 2 + P.sitio[0], v0 = P.sitio[1], q = Math.hypot(...P.frente), [mu, mv] = P.frente.map((x) => x / q), F = [r[0] * mu + f[0] * mv, 0, r[1] * mu + f[1] * mv], E = P.grande;
  // del cuerpo a la palabra: x a la izquierda del dragón, z hacia delante
  const de = (x, z) => [u0 + (z - 2.02) * E * mu - (x + 0.83) * E * mv, v0 + (z - 2.02) * E * mv + (x + 0.83) * E * mu];
  s.hoyos = [{ u: u0, v: v0, r: 1.15, hondo: 0.75, cuando: antes + P.cierra - 0.12 }, ...[[0.77, 1.55], [-1.3, -1.1], [1.3, -1.1]].map(([x, z]) => { const [u, v] = de(x, z); return { u, v, r: 0.95, hondo: 0.22, cuando: antes - 0.4 }; })];
  let alto = () => 0, raiz = [0, 0, 0], y0 = 0, G = null, quat = [0, 0, 0, 1];

  // El cuerpo sale del clip en que apoya la garra y salta; el brazo, el cuello y los dedos van a su hora
  const K = (x) => (SUELO.garra + x) * 30, cuerpo = linea([[0, 0], [0.55, 0.05], [1.45, 1], [2.05, 1.12], [2.45, 1.12], [2.95, 2.78]]), brazo = linea([[0, 0], [0.75, 0], [1.42, 1], [1.68, 1], [2.05, 1.5], [9, 1.5]]), baja = linea([[0, 0.85], [0.75, 0.88], [1.5, P.cuello[0]], [2.45, P.cuello[0]], [3.1, -0.1]]), gira = linea([[0, 0.4], [0.75, -0.35], [1.45, P.cuello[1]], [2.45, P.cuello[1]], [2.9, 0]]), mira = linea([[0.3, 0], [1.5, 1], [2.45, 1], [3, 0]]), puno = linea([[0, 0], [1.2, -0.12], [1.52, -0.12], [1.8, 1], [9, 1]]);
  const gesto = (t) => ({ cuerpo: K(cuerpo(t)), otro: (((t - 2.9) * 1.25 + 0.35) % 1) * 77, pasa: suave(2.85, 3.15, t), brazo: K(brazo(t)), suelto: 1, cuello: [baja(t), gira(t), P.cuello[2] * mira(t)], puno: puno(t) });
  // Se agacha un poco, salta y pasa por encima de la cámara
  const sitio = (t) => { const e = Math.max(0, t - 2.62), a = 9 * e * e, h = 11 * e * e * Math.exp(-0.18 * e), g = -0.25 * suave(2.42, 2.64, t) * (1 - suave(2.62, 2.8, t)); return [raiz[0] + F[0] * a, raiz[1] + h + g * E, raiz[2] + F[2] * a]; };
  function dragon(t) { if (t > 5) return null; const c = -0.5 * suave(2.6, 3.2, t) * (1 - 0.5 * suave(3.2, 4.5, t)), qx = [Math.sin(c / 2), 0, 0, Math.cos(c / 2)]; return { pos: sitio(t), quat: por(quat, qx), escala: E, gesto: gesto(t) }; }
  // la mano en el mundo, con el puñado dentro
  const mano = (t) => { const d = dragon(Math.min(t, 5)), S = G.pose(d.gesto), o = 34 * 12, m = new Float32Array([S[o], S[o + 4], S[o + 8], 0, S[o + 1], S[o + 5], S[o + 9], 0, S[o + 2], S[o + 6], S[o + 10], 0, S[o + 3], S[o + 7], S[o + 11], 1]); return mult(trs(d.pos, d.quat, [E, E, E]), mult(m, trs(PALMA, [0, 0, 0, 1], P.bola))); };

  // El grano: sale del puño, cae casi flotando y se queda para él solo
  let g0, gv; const grano = (t) => { if (t < P.escapa) return null; const e = t - P.escapa, k = 1.5, q = (1 - Math.exp(-k * e)) / k; return [g0[0] + gv[0] * q, g0[1] + gv[1] * q - 1.15 * (e - q), g0[2] + gv[2] * q]; };
  const ojo = () => { const [x, z] = lugar(s, u0 + P.ojo[0], v0 + P.ojo[1]), [a, b] = lugar(s, u0 + P.ojoMira[0], v0 + P.ojoMira[1]); return { pos: [x, alto(x, z) + P.ojo[2], z], target: [a, y0 + P.ojoMira[2], b] }; };
  function camara(t) {
    const o = ojo(); if (t < 3.02) return { ...o, fov: P.fovQ, near: 0.3, far: 120000 };
    // mirar al grano, y luego ir hacia él: la distancia se acorta siempre en la misma proporción, así que crece sin tirones. Acaba con el poniente detrás
    const g = grano(t), d = o.pos.map((x, i) => x - g[i]), l = Math.hypot(...d), k = suave(3.3, 4.75, t), L = Math.exp(Math.log(l) + (Math.log(P.cerca) - Math.log(l)) * k), h = [d[0] / l, d[1] / l, d[2] / l], c = [-r[0] * 0.80 - f[0] * 0.6, -0.10, -r[1] * 0.80 - f[1] * 0.6], w = mezcla(h, c, suave(3.3, 4.9, t)), n = Math.hypot(...w), pos = g.map((x, i) => x + (w[i] / n) * L);
    return { pos, target: mezcla(o.target, g, suave(3.02, 3.75, t)), fov: P.fovQ + (P.fovG - P.fovQ) * k, near: 0.3 + (0.02 - 0.3) * suave(3.3, 4.2, t), far: 120000 };
  }
  return {
    dragon, camara, total: P.total,
    suelo(a) {      // las cuatro patas en la arena, con la cuesta que haya
      alto = a; y0 = alto(...lugar(s, u0, v0)); const h = (x, z) => alto(...lugar(s, ...de(x, z))), di = h(-0.83, 2.02), dd = h(0.77, 1.75), ti = h(-1.3, -1.1), td = h(1.3, -1.1), n = [-((dd - di) / 1.6 + (td - ti) / 2.6) / 2 / E, 1, -(di + dd - ti - td) / 2 / 3 / E], l = Math.hypot(...n), cg = Math.atan2(F[0], F[2]) / 2, y = [0, Math.sin(cg), 0, Math.cos(cg)], c = [n[2] / l, 0, -n[0] / l, 1 + 1 / l], m = Math.hypot(...c);
      quat = por(y, c.map((x) => x / m)); const g = trs([0, 0, 0], quat, [E, E, E]), [X, Z] = lugar(s, u0, v0), p = en(g, [-0.83, -2.97, 2.02]); raiz = [X - p[0], y0 - p[1], Z - p[2]];
    },
    async piezas(k, gestos, viento, desde) {
      G = gestos; const m = mano(P.escapa), m2 = mano(P.escapa + 0.05), a = en(m, [0.5, -1.1, 0.2]), b = en(m2, [0.5, -1.1, 0.2]); g0 = a; gv = b.map((x, i) => ((x - a[i]) / 0.05) * 0.45);
      const T = (h) => (t) => h(t - desde);
      return [await creaPunado(k, { mano: T(mano), suelo: alto, viento, cierra: desde + P.cierra, abre: desde + 3.9 }), await creaGrano(k, { sitio: T(grano), radio: P.radio, borroso: T((t) => suave(3.9, 4.8, t)), noche: T((t) => corta((t - 4.3) / 2)), brillo: T((t) => suave(P.escapa, P.escapa + 0.25, t) * (0.6 + 0.4 * Math.sin(t * 23) * Math.sin(t * 9))) })];
    },
  };
}
