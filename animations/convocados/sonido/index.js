// El sonido de «Convocados», el tráiler entero: música, efectos y voces, cada cosa desde su sitio. Vale para cualquier motor gráfico: solo hay que decirle por qué segundo va la imagen.
//   const son = await creaSonidoConvocados({ volumen: trackGain, reloj: { latencia, freno, sonando }, sitios, cortes });
//   salen: a qué segundo empieza cada escena (recoloca, abajo). Dónde ha quedado todo: son.tiempos.escenas y son.tiempos.gota, .pum, .rave…
//   son.entra();  en cada fotograma: son.paso(t)  y la imagen sigue a son.oye();  son.sal(); son.dispose();
// sitios(t) → { camara: { pos, target }, dragon: { pos }, alex: { pos }, ... } en metros de la escena. Lo que no se diga suena donde pone assets/guion.json, que va respecto a la cámara.
// Qué suena y cuándo sale de tiempos.json y tools/: LEEME.md.
import { creaMotor } from '../../../motor/sonido/index.js';
import { creaPelicula } from '../../../motor/sonido/pelicula.js';
const GUION = new URL('./assets/guion.json', import.meta.url).href, toma = (k) => new URL(`./assets/${k}.mp3`, import.meta.url).href;
export const GRUPOS = ['ambiente', 'efectos', 'criatura', 'voz', 'tinta', 'musica'];
const REGLAS = [{ manda: 'voz', aparta: { musica: 8, ambiente: 5 }, desde: -38, hasta: -26, baja: .05, sube: .35 }, { manda: 'criatura', aparta: { musica: 3.5, ambiente: 4 }, desde: -30, hasta: -16, baja: .06, sube: .4 }, { manda: 'efectos', aparta: { musica: 2.5, ambiente: 3 }, desde: -24, hasta: -12, baja: .02, sube: .3 }];

const tramos = (p) => (t) => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p.at(-1)[1]; };
const norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], QUIETA = { pos: [0, 0, 0], target: [0, 0, -1] };
// de «a la derecha, arriba y detrás de la cámara» a metros de la escena
function alMundo({ pos, target }) { const f = norma(target.map((x, i) => x - pos[i])), d = norma(Math.abs(f[1]) > .999 ? [1, 0, 0] : cruz(f, [0, 1, 0])), a = cruz(d, f); return (p) => pos.map((x, i) => x + d[i] * p[0] + a[i] * p[1] - f[i] * p[2]); }

// Cada escena, a su hora: devuelve el guion con las escenas donde diga la película, y con ellas su música, sus golpes, sus sitios y sus silencios.
//   salen = { valle: 14, alvaro: 80.5, jordi: null }   segundo en que empieza cada una; null, no sale; la que no se diga va pegada a la anterior
//   salen = ['arranque', 'valle', 'lucas', 'mati']       solo esas, en ese orden y seguidas
export function recoloca(G, salen = {}) {
  const E = [...(G.arranque ? [['arranque', -G.arranque.dur]] : []), ...Object.entries(G.tiempos.escenas)], L = [], dura = (i) => (E[i + 1]?.[1] ?? G.dur) - E[i][1]; let fin = 0;
  if (Array.isArray(salen)) { const orden = salen; salen = Object.fromEntries(E.map(([k]) => [k, null])); let t = 0; for (const k of orden) { const i = E.findIndex((e) => e[0] === k); if (i < 0) throw new Error(`«Convocados» no tiene la escena ${k}`); salen[k] = t; t += dura(i); } }
  E.forEach(([k, de], i) => { const a = salen[k] === undefined ? fin : salen[k]; if (a !== null) fin = a + dura(i); L.push({ k, de, va: a, mas: (a ?? fin) - de }); }); fin = Math.max(...L.map((e, i) => (e.va === null ? 0 : e.va + dura(i))));
 
  const de = (t) => L.findLast((e) => e.de <= t + 1e-6) || L[0], r = (v) => Math.round(v * 1e4) / 1e4, a = (t) => r(t + de(t).mas), sale = (t) => de(t).va !== null, todo = (v) => (typeof v === 'number' ? a(v) : Array.isArray(v) ? v.map(todo) : v);
  const mueve = (q) => ({ ...q, t: a(q.t), ...(q.curva ? { curva: q.curva.map(([t, v]) => [r(t + de(q.t).mas), v]) } : {}) }), { dur, escenas, insertos, ...otros } = G.tiempos;
  const musica = G.arranque ? [{ t: -G.arranque.dur, toma: 'arranque', vol: G.arranque.vol }, ...G.musica] : G.musica;
  return { ...G, dur: r(fin), musica: musica.filter((q) => sale(q.t)).map(mueve), toques: G.toques.filter((q) => sale(q.t)).map(mueve), silencios: G.silencios.filter(([t]) => sale(t)).map(([t, z]) => [a(t), r(z + de(t).mas)]).sort((x, y) => x[0] - y[0]), zonas: G.zonas.filter(([t]) => sale(t)).map(([t, z]) => [a(t), z]).sort((x, y) => x[0] - y[0]),
    fuentes: Object.fromEntries(Object.entries(G.fuentes).map(([k, f]) => [k, f.camino?.length > 1 ? { ...f, camino: f.camino.map((c) => [a(c[0]), ...c.slice(1)]).sort((x, y) => x[0] - y[0]) } : f])),
    tiempos: { ...Object.fromEntries(Object.entries(otros).map(([k, v]) => [k, todo(v)])), dur: r(fin), escenas: Object.fromEntries(L.filter((e) => e.va !== null).map((e) => [e.k, r(e.va)])), insertos: Object.fromEntries(Object.entries(insertos).map(([k, v]) => [k, todo(v)])) } };
}

export function guion(G, sitios, cortes = []) {
  const ejes = {}, fuentes = { musica: { grupo: 'musica', plana: true } }; for (const [k, f] of Object.entries(G.fuentes)) {
    const L = G.toques.filter((q) => q.fuente === k); if (f.camino) ejes[k] = [1, 2, 3].map((i) => tramos(f.camino.map((c) => [c[0], c[i]])));
    fuentes[k] = f.camino ? { grupo: f.grupo, ref: f.ref, caida: .85, ancho: f.ref * .06, eco: L.reduce((s, q) => s + q.eco, 0) / (L.length || 1), vol: 3 } : { grupo: f.grupo, plana: true, centro: f.grupo === 'voz' };
  }
  // cada fuente solo cuenta mientras suena: con cincuenta moviéndose a la vez, el hilo de sonido no daría abasto
  const ratos = {}; for (const q of G.toques) { const v = q.vel ?? 1, a = q.t - (q.golpe ?? 0) / v; (ratos[q.fuente] ??= []).push([a - .4, a + G.segundos[q.toma] / v + .3]); } const suena = (k, t) => ratos[k]?.some(([a, b]) => t >= a && t <= b);
  const zona = (t) => { let z = G.zonas[0][1]; for (const [a, k] of G.zonas) if (a <= t + .06) z = k; return { [z]: 1 }; };
  const donde = (t) => { const s = sitios?.(t) || {}, camara = s.camara || QUIETA, m = alMundo(camara), r = { camara, zona: zona(t) }; for (const k in ejes) if (suena(k, t)) r[k] = s[k] || { pos: m(ejes[k].map((f) => f(t))) }; return r; };
  // clavado: los golpes caen con la imagen aunque su fuente esté lejos
  const toques = [...G.toques.map(({ curva, eco, ...q }) => ({ ...q, clavado: true, ...(curva ? { curva: tramos(curva) } : {}) })), ...G.musica.map((q) => ({ ...q, fuente: 'musica' }))];
  return { dur: G.dur, fuentes, donde, toques, cortes, silencios: G.silencios };
}

// solo: lista de fuentes, y sin: lista de tomas, para medir o escuchar una sola
export async function creaSonidoConvocados({ ac, volumen, reloj, salida = 'altavoces', margen, sitios, cortes, solo, sin = [], ganancia = 0, salen } = {}) {
  ac ??= new AudioContext({ latencyHint: 'playback' }); let destino = ac.destination; if (volumen) { destino = ac.createGain(); volumen(destino, .92); destino.connect(ac.destination); }
  const G = recoloca(await (await fetch(GUION)).json(), salen), g = guion(G, sitios, cortes); if (solo) g.toques = g.toques.filter((q) => solo.includes(q.fuente));
  g.toques = g.toques.filter((q) => !sin.includes(q.toma)); const eco = Object.fromEntries(Object.entries(G.ecos).map(([k, e]) => [k, { ...e, vol: -4 }])), motor = await creaMotor({ ac, destino, grupos: GRUPOS, libres: ['tinta'], reglas: REGLAS, eco, salida, ganancia, techo: -1.5 });
  await motor.carga(Object.fromEntries([...new Set(g.toques.map((q) => q.toma))].map((k) => [k, toma(k)])));
  const son = await creaPelicula({ motor, guion: g, reloj, margen });
  return Object.assign(son, { ac, guion: g, tiempos: G.tiempos, calla(k, v) { motor.grupo(k, v ? 0 : 1); }, salida(v) { if (!motor.salida(v)) return false; son.ve(son.oye() ?? 0); return true; } });
}
