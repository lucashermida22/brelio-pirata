// Qué zona pinta cada momento. Los tiempos no están aquí: salen de ../guion.json. Aquí solo se dice con qué se rueda cada escena.
// De ahí sale TRAMOS, la película cortada en trozos de una sola zona:
//   { de, a, zona, s(x), alto, E, entra }     s(x): segundo de la zona cuando han pasado x del tramo; E: la escena de la tabla; entra: si es el primero de su escena; cambio: con qué transición
import { ESCENAS } from '../guion.js';
import { ACTOS } from '../arena/amigos/actuacion.js';
import { momento } from '../../dragon/zonas/cubos/momentos-guion.js';
import { FINAL } from '../grupo/marcas.js';
import { segundoDeLlegada, segundoDeAlex } from '../../dragon/zonas/japon/arena.js';
export { DUR, LLAMADAS, escena } from '../guion.js';

/** El silencio de Pol tras la torre: ahí la llamada se queda quieta */
export const CALLA = (() => { const p = momento('pol').planos.find((q) => q.nombre === 'quieto'), de = ESCENAS.find((E) => E.id === 'pol').de + p.t; return [de, de + p.dur]; })();

export const CUBOS = [[0, 1.5], [1.5, 3], [6.4, 8.6]];
const bloques = CUBOS.map(([a, b], i) => ({ zona: `cubos${i}`, a, b, menos: a, encima: 'cubos' }));
// Pol, Joan y Ana: cada uno en su zona, con los segundos de la tabla; entre dos planos con corte, el reloj de la zona salta un poco
const dicen = (quien) => { const L = momento(quien).planos; return { zona: quien, reloj: (x) => { const p = L.findLast((q) => x >= q.t - 1e-6) || L[0]; return p.desde + Math.max(0, x - p.t); } }; };
// zona de cada escena. alto: para qué forma se encuadró, 'cine' (2,39 a 1) o 'tele' (16:9). Si la escena usa varias zonas, cada una con los segundos que le tocan.
// desde: ya va con los segundos de la tabla, sin ritmo, contados a partir de ese (../grupo/marcas.js, FINAL). reloj: la cuenta la hace la propia escena. bandas: las negras las pinta la propia escena. cambio: el de la escena, si no vale el de la tabla. La que no está aquí aún no tiene quien la pinte: se ve negro
const RODAJE = {
  grupo: { zona: 'grupo' }, cascada: { zona: 'cascada' }, nubes: { zona: 'nubes' }, desierto: { zona: 'desierto' }, pueblo: { zona: 'poza', reloj: segundoDeLlegada }, alex: { zona: 'poza', reloj: segundoDeAlex },
  cubos: bloques, pol: dicen('pol'), joan: dicen('joan'), ana: dicen('ana'), alvaro: { zona: 'alvaro' }, mati: { zona: 'mati', encima: 'mati', desde: 0 }, lucas: { zona: 'lucas' }, jordi: { zona: 'jordi' },
  arena: { zona: 'partida', desde: ACTOS.arena, cambio: ['cuchillo', 0.9, 0] }, contodo: { zona: 'partida', desde: ACTOS.contodo }, ocho: { zona: 'partida', desde: ACTOS.puesto }, anillo: { zona: 'partida', desde: ACTOS.anillo }, desconectado: { zona: 'partida', desde: ACTOS.anillo + 15 }, plegado: { zona: 'grupo', desde: FINAL }, ojo: { zona: 'ojo' },
};

function corta(E) {
  const R = RODAJE[E.id], uno = (de, a, q) => ({ de, a, zona: q?.zona, alto: q?.alto || 'tele', encima: q?.encima, E, s: q?.reloj || (q?.desde !== undefined ? (x) => Math.max(0, q.desde + x) : (x) => Math.max(0, E.suyo(x + de - E.de) - (q?.menos || 0))) });
  if (!Array.isArray(R)) return [uno(E.de, E.a, R)];
  const L = []; let va = null;
  for (const T of E.trozos) for (let i = 1; i < T.P.length; i++) {
    const [x0, s0] = T.P[i - 1], [x1, s1] = T.P[i], pon = (de, a, q) => { if (a - de < 1e-3) return; const u = L[L.length - 1]; if (u && u.zona === q.zona && Math.abs(u.a - de) < 1e-6) { u.a = a; return; } L.push(uno(de, a, q)); va = q; };
    if (s1 === s0) { pon(E.de + x0, E.de + x1, va || R.find((q) => s0 < q.b) || R[R.length - 1]); continue; }      // parada: sigue la misma zona
    let x = x0; for (const q of R) { if (q.b <= s0 || q.a >= s1) continue; let a = x, b = x1; if (q.b < s1) { for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (T.da(m) < q.b) a = m; else b = m; } } pon(E.de + x, E.de + b, q); x = b; }
  }
  const f = L[L.length - 1]; f.a = E.a; return L;
}
export const TRAMOS = ESCENAS.flatMap((E) => { const L = corta(E); L[0].entra = true; const c = RODAJE[E.id]?.cambio || E.cambio; if (c) L[0].cambio = c; return L; });
export const cual = (t) => { let i = TRAMOS.length - 1; while (i && t < TRAMOS[i].de) i--; return i; };

// Las bandas de cine. Al abrirse o cerrarse tardan ABRE segundos
export const ABRE = 0.5;
const BANDAS = ESCENAS.flatMap((E) => (RODAJE[E.id]?.bandas ? [] : E.cine === true ? [[E.de, E.a]] : E.cine ? [[E.de + E.cine[0], E.de + E.cine[1]]] : [])).reduce((L, [a, b]) => { const u = L[L.length - 1]; if (u && a - u[1] < 0.01) u[1] = b; else L.push([a, b]); return L; }, []);
const yaPuestas = (a) => ESCENAS.some((E) => E.a === a && RODAJE[E.id]?.bandas && E.cine);      // la de antes ya las traía
/** { cine: si la sala va en 2,39 a 1; tapa: de 0 a 1, cuánto muerden las bandas sobre la imagen entera mientras se mueven } */
export function bandas(t) {
  for (const [a, b] of BANDAS) { if (t >= a && t < a + ABRE && a > 0 && !yaPuestas(a)) return { cine: false, tapa: (t - a) / ABRE }; if (t >= a && t < b) return { cine: true, tapa: 0 }; if (t >= b && t < b + ABRE) return { cine: false, tapa: 1 - (t - b) / ABRE }; }
  return { cine: false, tapa: 0 };
}
