import {adapta} from './invocacion.js';
// El sonido de «Convocados», el tráiler entero: música, efectos y voces, cada cosa desde su sitio. Vale para cualquier motor gráfico: solo hay que decirle por qué segundo va la imagen.
//   const son = await creaSonidoConvocados({ volumen: trackGain, reloj: { latencia, freno, sonando }, guion: { ESCENAS, enPantalla }, sitios, cortes });
//   guion: el de la imagen, y cada golpe le sigue (recoloca, abajo). Dónde ha quedado todo, en segundos de la película: son.tiempos.escenas y son.tiempos.golpes.alex.sello…
//   son.entra();  en cada fotograma: son.paso(t)  y la imagen sigue a son.oye();  son.sal(); son.dispose();
// sitios(t) → { camara: { pos, target }, dragon: { pos }, alex: { pos }, ... } en metros de la escena. Lo que no se diga suena donde pone assets/guion.json, que va respecto a la cámara.
// Qué suena y cuándo sale de tiempos.json y tools/: LEEME.md.
import { creaMotor } from '../../../motor/sonido/index.js';
import { creaPelicula } from '../../../motor/sonido/pelicula.js';
const GUION = new URL('./assets/guion.json', import.meta.url).href, toma = (k) => new URL(`./assets/${k}.mp3`, import.meta.url).href;
// las canciones que ha puesto Joan no están en el repo: van a mano en media/convocados/, que git ignora. Con ella suena ella; sin ella, la pieza que lleva `si_falta`
const FUERA = (k) => `/media/convocados/${k}.wav`, esta = (u) => fetch(u, { method: 'HEAD' }).then((r) => r.ok && !/html/.test(r.headers.get('content-type') || '')).catch(() => false);
async function canciones(G) { const hay = {}; await Promise.all(G.musica.filter((q) => q.fuera).map(async (q) => { hay[q.toma] = await esta(FUERA(q.toma)); })); return { ...G, musica: G.musica.filter((q) => (q.fuera ? hay[q.toma] : !hay[q.si_falta])) }; }
export const GRUPOS = ['ambiente', 'efectos', 'criatura', 'voz', 'tinta', 'musica'];
const REGLAS = [{ manda: 'voz', aparta: { musica: 8, ambiente: 5 }, desde: -38, hasta: -26, baja: .05, sube: .35 }, { manda: 'criatura', aparta: { musica: 3.5, ambiente: 4 }, desde: -30, hasta: -16, baja: .06, sube: .4 }, { manda: 'efectos', aparta: { musica: 2.5, ambiente: 3 }, desde: -24, hasta: -12, baja: .02, sube: .3 }];

const tramos = (p) => (t) => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p.at(-1)[1]; };
const norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], QUIETA = { pos: [0, 0, 0], target: [0, 0, -1] };
// de «a la derecha, arriba y detrás de la cámara» a metros de la escena
function alMundo({ pos, target }) { const f = norma(target.map((x, i) => x - pos[i])), d = norma(Math.abs(f[1]) > .999 ? [1, 0, 0] : cruz(f, [0, 1, 0])), a = cruz(d, f); return (p) => pos.map((x, i) => x + d[i] * p[0] + a[i] * p[1] - f[i] * p[2]); }

// Cada escena, a su hora: devuelve el guion con las escenas donde diga la película, y con ellas su música, sus golpes, sus sitios y sus silencios.
//   { guion: { ESCENAS, enPantalla } }                 lo normal: el de la imagen. Cada golpe cae en enPantalla(escena, s): son segundos de pantalla, no de los que se rodaron. Si no la hay, en segundo(escena, s)
//   { salen: { alex: 14, mati: 80.5, jordi: null } }   en qué segundo empieza cada una; null, no sale; la que no se diga va pegada a la anterior
//   { salen: ['grupo', 'cascada', 'mati'] }            solo esas, en ese orden y seguidas
export function recoloca(G, { guion, salen = {} } = {}) {
  const E = Object.entries(G.tiempos.escenas), largo = Object.fromEntries(E.map(([k, de], i) => [k, (E[i + 1]?.[1] ?? G.tiempos.dur) - de])), de0 = G.tiempos.escenas, r = (v) => Math.round(v * 1e4) / 1e4, pon = {}, L = guion ? [...guion.ESCENAS] : [], lleva = guion?.enPantalla ?? guion?.segundo;
  if (guion) for (const e of L) { if (largo[e.id]) pon[e.id] = e; else if(e.id!=='fin') console.warn(`«Convocados»: la escena ${e.id} no tiene sonido`); }
  else {
    const orden = Array.isArray(salen) ? salen : E.map(([k]) => k).filter((k) => salen[k] !== null); let t = 0; for (const k of orden) { if (!largo[k]) throw new Error(`«Convocados» no tiene la escena ${k}`); const de = Array.isArray(salen) ? t : salen[k] ?? t; t = de + largo[k]; L.push(pon[k] = { id: k, de, a: t }); }
  }
  L.sort((x, y) => x.de - y.de); const fin = Math.max(...L.map((e) => e.a)), dur = fin + G.dur - G.tiempos.dur;
  // del segundo s de una escena al de la película. Lo que empieza antes o acaba después de su escena, pegado a su borde
  const a = (k, s) => { const e = pon[k]; return r(s < 0 ? e.de + s : s >= largo[k] - 1e-6 ? e.a + s - largo[k] : lleva ? lleva(k, s) : e.de + s); }, va = (k, t) => a(k, t - de0[k]);
  const curva = (q) => (q.curva ? { curva: q.curva.map(([t, v]) => [va(q.e, t), v]) } : {}), ambiente = (q) => G.fuentes[q.fuente].grupo === 'ambiente';
  // un ambiente al que le alargan la escena da la vuelta y sigue; la música lleva dos segundos de sala de más
  const toque = (q) => { const z = { ...q, t: va(q.e, q.t), ...curva(q) }, seg = z.curva && z.curva.at(-1)[0] - z.t; return ambiente(q) && seg > G.segundos[q.toma] / (q.vel ?? 1) + .02 ? { ...z, bucle: true, dura: seg } : z; };
  const pieza = (q) => { const t = va(q.e, q.t); return { ...q, t, ...(q.dura ? { dura: r(va(q.e, q.t + q.dura) - t) } : {}) }; }, golpe = (k, v) => (Array.isArray(v) ? v.map((x) => golpe(k, x)) : a(k, v));
  const calla = ([x, z, k, q]) => { const i = va(k, x); if (!pon[q] || pon[q].de < pon[k].de) return [i, pon[k].a]; return [i, va(q, z)]; };
  return { ...G, dur: r(dur), musica: G.musica.filter((q) => pon[q.e]).map(pieza), toques: G.toques.filter((q) => pon[q.e]).map(toque), silencios: G.silencios.filter(([, , k]) => pon[k]).map(calla).filter(([x, z]) => z > x).sort((x, y) => x[0] - y[0]), zonas: L.filter((e) => pon[e.id]).map((e) => [r(e.de), G.zonas[E.findIndex(([k]) => k === e.id)][1]]),
    fuentes: Object.fromEntries(Object.entries(G.fuentes).map(([k, f]) => [k, f.camino?.length > 1 && pon[f.e] ? { ...f, camino: f.camino.map((c) => [va(f.e, c[0]), ...c.slice(1)]) } : f])),
    tiempos: { dur: r(fin), escenas: Object.fromEntries(L.map((e) => [e.id, r(e.de)])), golpes: Object.fromEntries(Object.entries(G.tiempos.golpes).filter(([k]) => pon[k]).map(([k, g]) => [k, Object.fromEntries(Object.entries(g).map(([n, v]) => [n, golpe(k, v)]))])) } };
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
export async function creaSonidoConvocados({ ac, volumen, reloj, salida = 'altavoces', margen, sitios, cortes, solo, sin = [], ganancia = 0, guion: imagen, salen } = {}) {
  ac ??= new AudioContext({ latencyHint: 'playback' }); let destino = ac.destination; if (volumen) { destino = ac.createGain(); volumen(destino, .92); destino.connect(ac.destination); }
  const G = recoloca(await canciones(await (await fetch(GUION)).json()), { guion: imagen, salen }), g = adapta({...guion(G, sitios, cortes),tiempos:G.tiempos}); if (solo) g.toques = g.toques.filter((q) => solo.includes(q.fuente));
  g.toques = g.toques.filter((q) => !sin.includes(q.toma)); const eco = Object.fromEntries(Object.entries(G.ecos).map(([k, e]) => [k, { ...e, vol: -4 }])), motor = await creaMotor({ ac, destino, grupos: GRUPOS, libres: ['tinta'], reglas: REGLAS, eco, salida, ganancia, techo: -1.5 });
  await motor.carga(Object.fromEntries(g.toques.map((q) => [q.toma, (q.fuera ? FUERA : toma)(q.toma)])));
  const son = await creaPelicula({ motor, guion: g, reloj, margen });
  return Object.assign(son, { ac, guion: g, tiempos: G.tiempos, calla(k, v) { motor.grupo(k, v ? 0 : 1); }, salida(v) { if (!motor.salida(v)) return false; son.ve(son.oye() ?? 0); return true; } });
}
