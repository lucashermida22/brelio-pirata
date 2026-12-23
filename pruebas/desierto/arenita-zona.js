// «Por donde pasa, lo deja escrito»: el dragón termina de escribir ARENITA en las dunas con la garra.
//   const { zona, camara, TOTAL, ANTES, INICIO } = creaArenita()      zona del motor y su cámara. camara(t) cuenta desde INICIO (-1) hasta TOTAL (17); el segundo de la zona es t + ANTES (10): de 9 a 27
//   -1 a 4  a ras de duna, detrás de la garra que abre el palo de la T   4 a 7  sube   7 a 10,5  quieta desde arriba: acaba la última A y se va
//   10,5 a 14  (corte) espera junto a la palabra, no viene nadie y se lleva un puñado de arena   14 a 17  se le escapa un grano, la cámara se queda con él y anochece (punado-plano.js)
import { zonaDesierto } from '../../motor/webgpu/desierto/zona.js';
import { creaEstela } from '../../motor/webgpu/desierto/estela.js';
import { ENCIMA } from '../../motor/webgpu/desierto/encima.wgsl.js';
import { trazos, brotes, lugar } from '../../motor/webgpu/desierto/surcos.js';
import { creaPunadoPlano, PUNADO } from './punado-plano.js';
import { dragonLibre, DUR } from '../volar/dragon.js';

export const TOTAL = 17, INICIO = -1, ANTES = 10, CORTE = 10.5, VIENTO = [0.95, -0.31];
const corta = (x) => Math.min(1, Math.max(0, x)), suave = (a, b, x) => { const t = corta((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); }, mezcla = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const mul = (p, s) => [p[3] * s[0] + p[0] * s[3] + p[1] * s[2] - p[2] * s[1], p[3] * s[1] - p[0] * s[2] + p[1] * s[3] + p[2] * s[0], p[3] * s[2] + p[0] * s[1] - p[1] * s[0] + p[2] * s[3], p[3] * s[3] - p[0] * s[0] - p[1] * s[1] - p[2] * s[2]];

export const PLANO = { ...PUNADO,
  centro: [-1160, 10], mira: 118, alto: 50, letra: 32, grande: 1.5, hunde: 1.5,
  palo: [-0.5, 3.9], baja: [5.2, 6.4], sube: [7.5, 8.7],      // cuándo abre la garra el palo de la T y cada pata de la A
  detras: 15, lado: 4.5, altura: 5, fovRas: 50,            // la cámara a ras: metros detrás de la garra, a su derecha y sobre la arena
  fin: [6, -182, 80], miraFin: [-5, 30, 0], fov: 44,         // y desde arriba: metros a la derecha del centro de la palabra, hacia el fondo y en alto
};

export function creaArenita({ base, plano = {}, ...zonaMas } = {}) {
  const P = { ...PLANO, ...plano }, G = (P.mira * Math.PI) / 180, s = { texto: 'ARENITA', centro: P.centro, hacia: [Math.cos(G), Math.sin(G)], alto: P.alto, letra: P.letra, desde: ANTES }, { l, ancho } = trazos(s), Q = creaPunadoPlano({ s, ancho, antes: CORTE, plano: P });
  const de = (n, j) => { const [a, b, c, d] = l.find((x) => x[4] === n && x[5] === j); return [[a, b], [c, d]]; }, [arribaT, abajoT] = de(5, 1), [pieI, pico] = de(6, 0), [, pieD] = de(6, 1);
  // Lo que recorre la punta de la garra. En la arena, recta; entre trazo y trazo, una curva por el aire que sale y llega con la misma velocidad.
  const [p0, p1] = P.palo, [b0, b1] = P.baja, [s0, s1] = P.sube, resta = (a, b, k) => [(a[0] - b[0]) * k, (a[1] - b[1]) * k], ACEL = 0.3, enPalo = (x) => x * (1 - ACEL + ACEL * x);
  const vPalo = resta(arribaT, abajoT, (1 + ACEL) / (p1 - p0)), vBaja = resta(pieI, pico, 1 / (b1 - b0)), vSube = resta(pico, pieD, 1 / (s1 - s0));
  const curva = (a, va, b, vb, t0, t1, t, salto) => { const T = t1 - t0, x = (t - t0) / T, x2 = x * x, x3 = x2 * x, q = [0, 1].map((i) => (2 * x3 - 3 * x2 + 1) * a[i] + (x3 - 2 * x2 + x) * T * va[i] + (3 * x2 - 2 * x3) * b[i] + (x3 - x2) * T * vb[i]); return [...q, salto * Math.sin(Math.PI * x) ** 2]; };
  function punta(t) {      // u, v y metros sobre la arena
    if (t < p0) return [abajoT[0] - vPalo[0] * 0.6 * (p0 - t), abajoT[1] - vPalo[1] * 0.6 * (p0 - t), (p0 - t) ** 2 * 6];
    if (t < p1) return [...mezcla(abajoT, arribaT, enPalo((t - p0) / (p1 - p0))), 0]; if (t < b0) return curva(arribaT, vPalo, pico, vBaja, p1, b0, t, 9);
    if (t < b1) return [...mezcla(pico, pieI, (t - b0) / (b1 - b0)), 0]; if (t < s0) return curva(pieI, vBaja, pieD, vSube, b1, s0, t, 10);
    if (t < s1) return [...mezcla(pieD, pico, (t - s0) / (s1 - s0)), 0]; const d = t - s1; return [pico[0] + vSube[0] * d + 9 * d * d, pico[1] + vSube[1] * d * (1 + 0.15 * d), 13 * d * d];
  }
  // Segundo en que se abre cada trazo; los que no salen aquí ya estaban escritos. El travesaño lo abre la otra garra al bajar.
  const inversa = (a) => (ACEL - 1 + Math.sqrt((1 - ACEL) ** 2 + 4 * ACEL * a)) / (2 * ACEL);
  s.cuando = (n, j, a) => (n === 5 && j === 1 ? p0 + (p1 - p0) * inversa(1 - a) : n !== 6 ? undefined : j === 0 ? b1 + (b0 - b1) * a : j === 1 ? s1 + (s0 - s1) * a : b0 + (b1 - b0) * 0.66 + 0.45 * a);

  let suelo, y0 = 0, ahora = 0;
  const llano = (u, v) => { let a = 0, n = 0; for (const [i, j] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { a += suelo(...lugar(s, u + i, v + j)); n++; } return a / n; };
  const toca = (t) => corta(1 - punta(t)[2] / 5), garra = (t) => { const [u, v, h] = punta(t), [x, z] = lugar(s, u, v); return [x, llano(u, v) + h - P.hunde * toca(t), z]; };
  const VE = 0.12, vel = (t) => { const a = garra(t - VE), b = garra(t + VE); return a.map((x, i) => (b[i] - x) / (2 * VE)); };
  function dragon(t) {
    if (t >= CORTE) return Q.dragon(t - CORTE);
    const w = vel(t), w0 = vel(t - 0.15), w1 = vel(t + 0.15), h = Math.hypot(w[0], w[2]) || 1, lat = (((w1[0] - w0[0]) / 0.3) * -w[2] + ((w1[2] - w0[2]) / 0.3) * w[0]) / h, g = Math.atan2(w[0], w[2]) / 2, c = -Math.atan2(w[1], h) * 0.4 - 0.05, a = Math.max(-1.15, Math.min(1.15, Math.atan(lat / 30))) + 0.05 * Math.sin(t * 2.1);
    return { pos: garra(t), escala: P.grande, garra: 0.25 + 0.75 * suave(0, 1, toca(t)), quat: mul(mul([0, Math.sin(g), 0, Math.cos(g)], [Math.sin(c), 0, 0, Math.cos(c)]), [0, 0, Math.sin(a / 2), Math.cos(a / 2)]), fase: (((t * 1.15) / DUR + 0.2) % 1 + 1) % 1 };
  }
  function camara(t) {
    if (t >= CORTE) return Q.camara(t - CORTE);
    // a ras: va con la garra y, cuando esta despega, se va quedando atrás
    const tr = t < p1 ? t : p1 + 0.5 * (1 - Math.exp(-(t - p1) / 0.5)), a = t < p1 ? enPalo((tr - p0) / (p1 - p0)) : 1 + ((1 + ACEL) * (tr - p1)) / (p1 - p0), [u, v] = [arribaT[0], abajoT[1] + (arribaT[1] - abajoT[1]) * a], ay = 0.6 + 0.4 * suave(0, 3, t), T = (f, q, m) => (Math.sin(t * f + q) * 0.6 + Math.sin(t * f * 2.3 + q * 3) * 0.4) * m * (1 - suave(3.8, 6, t));
    const cu = u + P.lado, cv = v - P.detras * (1.25 - 0.25 * ay), y = llano(cu, cv) + P.altura, [x, z] = lugar(s, cu + T(4, 1, 0.12), cv), [X, Z] = lugar(s, u + 0.8, v + 3), k = suave(3.7, 7, t);
    const [fx, fz] = lugar(s, P.fin[0], P.fin[1]), [mx, mz] = lugar(s, P.miraFin[0], P.miraFin[1]); return { pos: mezcla([x, y + T(5.3, 2, 0.1), z], [fx, y0 + P.fin[2], fz], k), target: mezcla([X, llano(u, v) + 1.6 + T(4.4, 5, 0.12), Z], [mx, y0 + P.miraFin[2], mz], suave(3.7, 6.6, t)), fov: P.fovRas + (P.fov - P.fovRas) * k, near: 0.5, far: 120000 };
  }
  const ruta = (t) => (t < p0 - 2 || t > CORTE ? null : { pos: garra(t).map((x, i) => x + (i === 1 ? 5 : 0)), vel: vel(t) });
  const zona = zonaDesierto({ id: 'desierto-arenita', ...(base && { base }), surcos: s, ...zonaMas, mas: async (k, d) => { suelo = d.alto; y0 = suelo(...P.centro); Q.suelo(suelo); const bicho = await dragonLibre(k, () => dragon(ahora), { ambiente: ENCIMA, gestos: true }); return [{ prepara(f) { ahora = f.t - ANTES; } }, bicho, await creaEstela(k, { alto: d.alto, viento: VIENTO, ruta: (t) => ruta(t - ANTES), brotes: brotes(s), fuerza: 0.14, vida: 2.4, cerca: [7, 13] }), ...await Q.piezas(k, bicho.gestos, VIENTO, ANTES + CORTE)]; } });
  return { zona, camara, TOTAL, INICIO, ANTES };
}
