// El sonido del dragón en la cascada: qué suena, desde dónde y cuándo. Vale para los dos motores gráficos: solo hay que decirle por qué segundo va la imagen.
//   const son = await creaSonidoDragon({ volumen: trackGain, reloj: { latencia, freno, sonando } });
//   son.entra();  en cada fotograma: son.paso(t)  y la imagen sigue a son.oye()  (como crearPista);  son.sal(); son.dispose();
// Los sitios salen de assets/rutas.json (tools/rutas.py): si cambian el plano o el vuelo, se vuelve a lanzar y todo se recoloca.
import { creaMotor } from '../../../motor/sonido/index.js';
import { creaPelicula } from '../../../motor/sonido/pelicula.js';
import { montaje } from '../../../motor/sonido/montaje.js';
const U = (f) => f.href;
export const TOMAS = {
  agua1: U(new URL('./assets/agua-1.mp3', import.meta.url)), agua2: U(new URL('./assets/agua-2.mp3', import.meta.url)), agua3: U(new URL('./assets/agua-3.mp3', import.meta.url)),
  rugido: U(new URL('./assets/rugido.mp3', import.meta.url)), presencia: U(new URL('./assets/presencia.mp3', import.meta.url)), estallido: U(new URL('./assets/estallido.mp3', import.meta.url)), paso: U(new URL('./assets/paso.mp3', import.meta.url)), rafaga: U(new URL('./assets/paso-golpe.mp3', import.meta.url)), musica: U(new URL('./assets/musica.mp3', import.meta.url)), balonAire: U(new URL('./assets/balon-aire.mp3', import.meta.url)), balonLente: U(new URL('./assets/balon-lente.mp3', import.meta.url)),
  ala: [U(new URL('./assets/aletazo-1.mp3', import.meta.url)), U(new URL('./assets/aletazo-2.mp3', import.meta.url)), U(new URL('./assets/aletazo-3.mp3', import.meta.url)), U(new URL('./assets/aletazo-4.mp3', import.meta.url))],
  gota: [U(new URL('./assets/gota-1.mp3', import.meta.url)), U(new URL('./assets/gota-2.mp3', import.meta.url)), U(new URL('./assets/gota-3.mp3', import.meta.url)), U(new URL('./assets/gota-4.mp3', import.meta.url))],
};
const ECO = [U(new URL('./assets/eco-ns.mp3', import.meta.url)), U(new URL('./assets/eco-eo.mp3', import.meta.url))], RUTAS = U(new URL('./assets/rutas.json', import.meta.url)), DATOS = U(new URL('./assets/fuentes.json', import.meta.url));
export const GRUPOS = ['ambiente', 'efectos', 'criatura', 'musica'];

const pinza = (x, a, b) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = pinza((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const tramos = (...p) => (t) => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p.at(-1)[1]; };

export function guion(R, D) {
  const { fps, dur, agua: { rompe, sombra, escurre, centro } } = R, n = R.ritmo.length, niv = (k, i = 0) => D[k].variantes[i].nivel, gol = (k) => D[k].variantes[0].golpe, bucle = (k, i = 0) => D[k].variantes[i].bucle;
  // curva por cuatro puntos: con tramos rectos la velocidad iría a saltos, y el tono también
  const en = (L, t) => { const x = pinza(t * fps, 0, n - 1.001), i = Math.floor(x), k = x - i, a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(n - 1, i + 2)], f = (p, q, r, s) => q + .5 * k * (r - p + k * (2 * p - 5 * q + 4 * r - s + k * (3 * (q - r) + s - p))); return typeof b === 'number' ? f(a, b, c, d) : b.map((_, j) => f(a[j], b[j], c[j], d[j])); };
  const X = -18, Z = -428, AGUAS = { aguaI: [X - 9, null, Z], aguaC: [X, null, Z], aguaD: [X + 9, null, Z], pie: [X, 3, -421], lejosI: [-164, 20, -258], lejosD: [160, 20, -317] };
  const gotas = Array.from({ length: 8 }, (_, i) => { const a = i * 2.4 + 1, r = 3 + 5 * ((i * .618) % 1); return { t: rompe + .3 + i * .28, x: Math.cos(a) * r, z: Math.sin(a) * r }; });
  const donde = (t) => {
    const pos = en(R.camara.pos, t), s = { camara: { pos, target: en(R.camara.target, t) } };
    for (const k in R.sitios) { const p = en(R.sitios[k], t); s[k] = { pos: p, tapa: .85 * (1 - suave(Z - 5, Z + 2, p[2])) }; }      // detrás de la cortina todo llega por el agua: primero sale la cabeza y luego el resto
    s.rugido = s.cabeza; s.presencia = s.cuerpo; s.aire = { ...s.cuerpo, vol: 1 + .9 * suave(10.4, 11.6, t) };      // al final viene de cara y empuja el aire hacia la cámara
    s.rafaga = s.cola;
    for (const k in AGUAS) { const [x, y, z] = AGUAS[k]; s[k] = { pos: [x, y ?? pos[1] - 4, z] }; }
    s.golpe = { pos: centro.map((c, i) => (typeof c === 'number' ? c : [X, 74, Z][i])) }; const c = en(R.camara.pos, rompe + 1);
    gotas.forEach((g, i) => { s[`gota${i}`] = { pos: [c[0] + g.x, c[1] + 2 - 2.5 * Math.max(0, t - g.t), c[2] + g.z] }; }); return s;
  };
  // niveles de partida del hilo de sonido, retocados midiendo cada fuente sola contra su pista de la mezcla
  const agua = { grupo: 'ambiente', ref: 42, caida: .9, ancho: 5, eco: .25 }, ala = { grupo: 'criatura', ref: 10, caida: .9, ancho: 3, eco: .6 };
  const fuentes = {
    aguaI: { ...agua, vol: niv('agua', 0) - 5 }, aguaC: { ...agua, vol: niv('agua', 1) - 5 }, aguaD: { ...agua, vol: niv('agua', 2) - 5 }, pie: { ...agua, ref: 70, ancho: 14, vol: niv('agua') - 5 }, lejosI: { ...agua, vol: niv('agua') - 7 }, lejosD: { ...agua, vol: niv('agua') - 6 },
    presencia: { grupo: 'criatura', ref: 50, caida: .9, ancho: 8, eco: .4, vol: niv('presencia') + 14 },
    rugido: { grupo: 'criatura', ref: D.rugido.distancia, caida: .8, ancho: 1.4, eco: 1, vol: niv('rugido') },
    alaI: { ...ala, vol: niv('aletazo') - 2 }, alaD: { ...ala, vol: niv('aletazo') - 2 },
    aire: { grupo: 'criatura', ref: D.paso.distancia, caida: 1.3, ancho: 5, eco: .3, vol: niv('paso') - 2 }, rafaga: { grupo: 'criatura', ref: D.paso_golpe.distancia, caida: 1, ancho: 5, eco: .5, vol: niv('paso_golpe') + 5 },
    golpe: { grupo: 'efectos', ref: 40, caida: .9, ancho: 14, eco: .8, vol: niv('estallido') + 3 }, musica: { grupo: 'musica', plana: true, vol: niv('musica') + 2, cola: 1.8 },
    // la toma del balón que se acerca ya trae la distancia dentro, y el golpe es contra el cristal: ninguno de los dos lleva sitio
    balon: { grupo: 'efectos', plana: true, vol: niv('balon_aire') }, lente: { grupo: 'efectos', plana: true, vol: niv('balon_lente'), cola: .7 },
    ...Object.fromEntries(gotas.map((_, i) => [`gota${i}`, { grupo: 'efectos', ref: 4, caida: 1, eco: .5, vol: niv('gotas') - 4 }])),
  };
  // el agua contiene la respiración justo antes del golpe, y a cámara lenta suena lenta
  const cauce = tramos([0, 0], [.3, .8], [sombra[0], .9], [rompe - .16, 1.25], [rompe - .05, .16], [rompe - .004, .1], [rompe + .05, .7], [escurre[1], .8], [dur, .8]), lento = (t) => .42 + .58 * pinza((en(R.ritmo, t) - .34) / .66, 0, 1);
  const vuela = (t) => { const a = en(R.sitios.cuerpo, t - .05), b = en(R.sitios.cuerpo, t + .05); return suave(rompe - .1, rompe + .3, t) * pinza(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .1 / 28, 0, 1.2); };
  const corre = (fuente, i) => ({ t: 0, fuente, toma: `agua${i + 1}`, bucle: bucle('agua', i), curva: cauce, ritmo: lento, entra: .01 });
  const toques = [
    corre('aguaI', 0), corre('aguaC', 1), corre('aguaD', 2), { ...corre('pie', 1), vel: .55 }, { ...corre('lejosI', 2), vel: 1.08 }, { ...corre('lejosD', 0), vel: .93 },
    { t: D.presencia.variantes[0].en, fuente: 'presencia', toma: 'presencia', dura: rompe - .07 - D.presencia.variantes[0].en, clavado: true },
    { t: rompe, fuente: 'golpe', toma: 'estallido', golpe: gol('estallido'), clavado: true }, { t: rompe + .06, fuente: 'golpe', toma: 'estallido', vel: .4, vol: -11, dura: 4 },
    { t: D.rugido.variantes[0].en, fuente: 'rugido', toma: 'rugido', clavado: true },
    { t: rompe - .1, fuente: 'aire', toma: 'paso', bucle: bucle('paso'), curva: vuela }, { t: R.pasa.cuerpo + .08, fuente: 'rafaga', toma: 'rafaga', golpe: gol('paso_golpe'), clavado: true },
    ...R.aletazos.flatMap(([t, v]) => ['alaI', 'alaD'].map((fuente, i) => ({ t: t + i * .012, fuente, toma: 'ala', golpe: gol('aletazo'), vol: 20 * Math.log10(pinza(v / 17, .2, 1)) + (t > 11 ? 3 : 0), azar: .35 }))),
    ...['alaI', 'alaD'].map((fuente, i) => ({ t: rompe + 1 + i * .05, fuente, toma: 'ala', golpe: gol('aletazo'), vel: .4, vol: -6, azar: .3 })),      // las alas se despliegan
    ...gotas.map((g, i) => ({ t: g.t, fuente: `gota${i}`, toma: 'gota', azar: 1 })), ...gotas.map((g, i) => ({ t: g.t + .55, fuente: `gota${i}`, toma: 'gota', azar: 1, vol: -4 })),
    { t: D.balon_aire.variantes[0].en, fuente: 'balon', toma: 'balonAire', sale: .005 }, { t: D.balon_lente.variantes[0].en, fuente: 'lente', toma: 'balonLente', entra: .001 },
    { t: 0, fuente: 'musica', toma: 'musica' },
  ];
  return { dur, fuentes, donde, toques };
}
const NIVEL = { altavoces: 1, auriculares: .88, envolvente: .88 };
const REGLAS = [{ manda: 'criatura', aparta: { musica: 3.5, ambiente: 5 }, desde: -30, hasta: -16, baja: .08, sube: .4 }, { manda: 'efectos', aparta: { musica: 2, ambiente: 4 }, desde: -24, hasta: -12, baja: .02, sube: .3 }];

// zonas: los mundos que vienen después de la cascada, en orden. Todo se carga al principio, y pasar de uno a otro es solo un corte.
//   { nombre: 'pueblo', en: 12, dur: 7, tomas: { grillos: url }, eco: { dura: 1.2, brillo: .6, vol: -10 }, guion: { dur, fuentes, donde, toques, cortes }, adelanto }
//   guion con el tiempo del plano, desde 0, y las coordenadas de su mundo; puede usar también las TOMAS de aquí (ala, rugido, paso...). zona: 'cascada' en vez de eco, para volver al valle.
// También vale una función que las devuelva a partir de fuentes.json: así van los tres mundos del viaje, en mundos.js.
// La duración total queda en son.guion.dur.
// unica: dirección de una mezcla ya hecha, para poder compararla con las fuentes sueltas en el mismo segundo (son.compara) · solo: lista de fuentes · sin: fuentes que no suenan · y sinEco, para medir
export async function creaSonidoDragon({ ac, volumen, reloj, salida = 'altavoces', angulo, margen, unica, solo, sin = [], sinEco, ganancia = 1, zonas = [] } = {}) {
  ac ??= new AudioContext({ latencyHint: 'playback' }); let destino = ac.destination; if (volumen) { destino = ac.createGain(); volumen(destino, .92); destino.connect(ac.destination); }
  const lee = async (u) => (await fetch(u)).json(), [R, D] = await Promise.all([lee(RUTAS), lee(DATOS)]), valle = { urls: ECO, vol: -8 }; let g = guion(R, D);
  if (solo) g.toques = g.toques.filter((q) => solo.includes(q.fuente));
  if (typeof zonas === 'function') zonas = zonas(D);
  if (zonas.length) g = montaje([{ nombre: 'cascada', en: 0, guion: g }, ...zonas]);
  if (sin.length) g.toques = g.toques.filter((q) => !sin.includes(q.fuente.split('/').pop()));
  if (unica) { g.fuentes.unica = { grupo: 'unica', plana: true, vol: -ganancia }; g.toques.push({ t: 0, fuente: 'unica', toma: 'unica' }); }
  const motor = await creaMotor({ ac, destino, grupos: unica ? [...GRUPOS, 'unica'] : GRUPOS, reglas: REGLAS, eco: sinEco ? null : zonas.length ? { cascada: valle, ...Object.fromEntries(zonas.filter((z) => z.eco).map((z) => [z.nombre, z.eco])) } : valle, salida, angulo, ganancia }); await motor.carga({ ...TOMAS, ...Object.assign({}, ...zonas.map((z) => z.tomas)), ...(unica ? { unica } : {}) });
  const son = await creaPelicula({ motor, guion: g, reloj, margen }); let sola = false, modo = salida; const calladas = new Set(), /* con HRTF sale 1 dB más fuerte: se iguala para que la comparación sea justa */ pon = () => { for (const k of [...GRUPOS, 'eco']) motor.grupo(k, sola || calladas.has(k) ? 0 : NIVEL[modo] ?? 1); if (unica) motor.grupo('unica', sola ? 1 : 0); }; pon();
  return Object.assign(son, { ac, guion: g, compara(v) { sola = v; pon(); }, calla(k, v) { calladas[v ? 'add' : 'delete'](k); pon(); }, salida(v, grados) { if (!motor.salida(v, grados)) return false; modo = v; pon(); son.ve(son.oye() ?? 0); return true; } });
}
