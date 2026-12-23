// El sonido de Brinco: música de persecución que crece con las madejas y se dispara con el turbo, la madeja gigante que viene por detrás y efectos que contestan al jugador.
//   const son = creaSonido(juego);  tecla → son.arranca();  cada fotograma → son.cuadro(dt, camara);  al salir → son.para()
// Los efectos se disparan al llegar el aviso de la partida, así que nada se puede ir acumulando. La música lleva su propia rejilla, la del reloj de sonido,
// y todas las capas de un tramo arrancan en la misma muestra: por mucho que suban y bajen, no se separan.
// Brinco no va con guion (cada partida es distinta), por eso tiene su AudioContext y no cuelga del reloj de Noche de Selecciones.
import { creaMotor } from '../../../motor/sonido/index.js';
import { MUSICA, EFECTOS } from './tomas.js';
const VOLUMEN = 0.6;      // el de todo el juego, música y efectos
import mus from './assets/musica.js';
import efe from './assets/efectos.js';
import { trae, PROPIA, DESCANSO, REPITE } from './voz.js';

const { compas: COMPAS, margen: MARGEN, pistas: PISTAS, acordes: ACORDES, notas: NOTAS } = mus, CORCHEA = COMPAS / 12;
const GRUPOS = ['ambiente', 'gigante', 'efectos', 'musica', 'campana', 'voz'];
const REGLAS = [
  { manda: 'voz', aparta: { musica: 5, ambiente: 4, efectos: 2, gigante: 4 }, desde: -40, hasta: -26, baja: .05, sube: .35 },
  { manda: 'campana', aparta: { musica: 10, ambiente: 8, gigante: 8 }, desde: -34, hasta: -20, baja: .03, sube: .8 },
];
const ECO = { prado: { dura: 2.2, primero: .16, brillo: .35, sueltos: 7, vol: -8 }, tunel: { dura: 3.4, primero: .035, brillo: .6, sueltos: 14, vol: -5 }, torre: { dura: 1.3, primero: .05, brillo: .5, vol: -9 }, nether: { dura: 2.8, primero: .03, brillo: .25, sueltos: 16, vol: -6 }, casa: { dura: .9, primero: .02, brillo: .4, vol: -10 } };

// ---------- qué capas suenan ----------
// [desde qué parte de las madejas empieza a entrar, en cuál está entera]; con 30 madejas, 1 madeja es .033
const CAPAS = {
  prado: { 'prado-base': null, 'prado-melodia': [0, .034], 'prado-ritmo': [.08, .15], 'prado-contra': [.28, .4], 'prado-fiesta': [.6, .72] },
  tunel: { lana: null, tinta: null, neon: null, grabado: null, 'lana-extra': [.1, .75], 'tinta-extra': [.1, .75], 'neon-extra': [.1, .75], 'grabado-extra': [.1, .75], cubos: null, 'tunel-caza': 'caza', 'tunel-turbo': 'turbo', peligro: 'peligro' },
  torre: { torre: null, 'tunel-caza': 'caza', 'tunel-turbo': 'turbo', peligro: 'peligro' },
  nether: { nether: null, 'tunel-caza': 'caza', 'tunel-turbo': 'turbo', peligro: 'peligro' },
  casa: { casa: null },
};
Object.assign(CAPAS.prado, { 'prado-caza': 'caza', 'prado-turbo': 'turbo', peligro: 'peligro' });
CAPAS.vuelta = Object.fromEntries(Object.entries(CAPAS.prado).map(([k, e]) => [k, typeof e === 'string' ? e : null]));      // el camino a la casa, en carrera: vuelve el tema del prado con todo puesto
const COMO = { vuelta: 'prado' }, SIGUE = { prado: ['tunel'], tunel: ['torre', 'nether'], torre: ['nether', 'vuelta'], nether: ['vuelta'] };
const DIBUJO = { manga: 'tinta', neon: 'neon', grabado: 'grabado', foto: 'lana' };

// ---------- lo que dice Ana ----------
const MUSICA_BAJO = 10 ** (-5 / 20);      // la música, por debajo de lo que hace el jugador
const HUECO = 5, OTRA_VEZ = 25;       // segundos callada, como poco, entre dos frases, y hasta poder repetir una

const DECUBOS = new Set(['torre', 'nether', 'casa']);
const pinza = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rampa = (x, [a, b]) => pinza((x - a) / (b - a)), adb = (x) => (x > .0003 ? 20 * Math.log10(x) : -70);

/** @param op.ac y op.destino: para grabar sin altavoces (OfflineAudioContext). En el juego no hacen falta. */
export function creaSonido(juego, { ac = null, destino = null } = {}) {
  const propio = !ac; ac ??= new AudioContext({ latencyHint: 'interactive' });
  const ve = () => juego.ve, abiertas = new Map(), quita = []; let M = null, F = {}, listo = false, vivo = true, empezado = false, sec = null, dibujo = 'lana', fuera = false;

  // ---------- cargar ----------
  const abre = (k) => { if (!abiertas.has(k)) abiertas.set(k, fetch(MUSICA[k]).then((r) => { if (!r.ok) throw new Error(`${r.status} ${k}`); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).catch((e) => { console.warn('[brinco] sin música', k, e.message || e); abiertas.delete(k); return null; })); return abiertas.get(k); };
  const prepara = (tramo) => Promise.all([...Object.keys(CAPAS[tramo]), ...(tramo === 'casa' || tramo === 'vuelta' ? ['final'] : [])].map(abre)), suelta = (tramo, otro) => { for (const k in CAPAS[tramo]) if (!(k in CAPAS.prado) && !(otro && k in CAPAS[otro])) abiertas.delete(k); };      // las del prado se quedan: hacen falta al volver a empezar y en el camino a la casa
  const carga = (async () => {
    const general = ac.createGain(); general.gain.value = VOLUMEN; general.connect(ac.destination);
    M = await creaMotor({ ac, destino: destino ?? general, grupos: GRUPOS, reglas: REGLAS, eco: ECO, ganancia: 3 }); if (!vivo) return M.fuera();
    // lo que hace el jugador suena ya: sin el retraso de la distancia ni la pérdida del aire
    const cerca = { retraso: 0, aire: 0, ref: 7, caida: .6 };
    F = {
      gigante: M.fuente({ grupo: 'gigante', retraso: 0, aire: 2.5, ref: 9, caida: 1.15, eco: .25, ancho: 9, vol: 0 }), turbo: M.fuente({ grupo: 'efectos', plana: true }),
      patas: M.fuente({ ...cerca, grupo: 'efectos', eco: .15, ancho: 1 }), muelle: M.fuente({ ...cerca, grupo: 'efectos', eco: .3, ancho: 1.5 }), tensa: M.fuente({ ...cerca, grupo: 'efectos', eco: .1, ancho: 1.5 }), cosas: M.fuente({ ...cerca, grupo: 'efectos', eco: .35, ancho: 1 }),
      ana: M.fuente({ ...cerca, grupo: 'voz', eco: .15, ancho: .5 }), campana: M.fuente({ ...cerca, grupo: 'campana', eco: .9, ancho: 8, ref: 14 }), agujas: M.fuente({ ...cerca, grupo: 'efectos', eco: .5, ancho: 5 }),
      lunas: [0, 1, 2].map(() => M.fuente({ grupo: 'efectos', eco: .6, ancho: 3, ref: 5, aire: 0 })), ballena: M.fuente({ grupo: 'efectos', eco: 1, ancho: 12, ref: 20, aire: 0 }),
      plano: M.fuente({ grupo: 'efectos', plana: true }), prado: M.fuente({ grupo: 'ambiente', plana: true }), tunel: M.fuente({ grupo: 'ambiente', plana: true }), fuego: M.fuente({ grupo: 'ambiente', plana: true }), viento: M.fuente({ grupo: 'ambiente', plana: true }),
    };
    M.grupo('musica', MUSICA_BAJO, 0); [propia] = await Promise.all([trae(M), M.carga(EFECTOS), prepara('prado')]); if (vivo) listo = true;
  })();
  carga.catch((e) => console.warn('[brinco] sin sonido', e));

  // ---------- música ----------
  const ahora = () => ac.currentTime;
  /** Pone en marcha todas las capas de un tramo en el segundo «en». Si la música llega tarde, entra por donde ya iría. */
  async function empieza(tramo, en, sube = .02) {
    const s = sec = { tramo, en, capas: {}, viva: true }, B = CAPAS[tramo]; await prepara(tramo); if (!vivo || !s.viva) return;
    const t0 = Math.max(en, ahora() + .03);
    for (const k in B) {
      const buf = await abre(k); if (!vivo || !s.viva) return; if (!buf) continue; const f = M.fuente({ grupo: 'musica', plana: true }), v = ac.createBufferSource(), llave = ac.createGain(), largo = PISTAS[k] * COMPAS, vol = meta(tramo, k);
      v.buffer = buf; v.loop = true; v.loopStart = MARGEN; v.loopEnd = MARGEN + largo; v.connect(llave).connect(f.entra); const abierta = suena(tramo, k) ? 1 : 0; llave.gain.setValueAtTime(0, 0); llave.gain.setValueAtTime(0, t0); llave.gain.linearRampToValueAtTime(abierta, t0 + sube);
      v.start(t0, MARGEN + (t0 - en) % largo); f.pon({ vol }, t0, false); s.capas[k] = { f, v, llave, abierta, vol };
    }
  }
  function acaba(en = ahora(), baja = .3, otro = null) {
    const s = sec; if (!s) return; s.viva = false; sec = null; for (const c of Object.values(s.capas)) { const g = c.llave.gain; g.cancelScheduledValues(en); g.setValueAtTime(c.abierta, en); g.linearRampToValueAtTime(0, en + baja); c.v.stop(en + baja + .02); c.v.onended = () => c.f.quita(); } suelta(s.tramo, otro);
  }
  const carrera = () => ve().giraEnAire !== undefined;      // sin ese campo se anda libre, sin prisa
  const parado = () => carrera() && ve().estado === 'quieto', turbo = () => ve().turbo > 0 && !parado();      // en carrera solo se para al acabar el tramo, y ve se queda congelado
  const lejos = () => ve().caza?.lejos ?? 99, miedo = () => (parado() ? 0 : pinza((15 - lejos()) / 11));      // 0 a 15 m, .64 a 8 m, 1 a 4 m
  const meta = (tramo, k) => {
    const e = CAPAS[tramo][k], v = ve(), c = carrera(); if (e === 'caza') return c && !v.calma ? 1 : 0; if (e === 'turbo') return turbo() ? 1 : 0; if (e === 'peligro') return miedo() ** 1.3;
    return (e ? rampa((v.total / (v.de || 30)) * (c ? 2 : 1), e) : tramo === 'casa' ? 1.4 : tramo === 'torre' ? 1.5 : 1) * (1 - .5 * miedo()) * (v.estado === 'liado' ? .35 : 1);      // corriendo se cogen menos: con la mitad ya está todo dentro
  };
  const suena = (tramo, k) => tramo !== 'tunel' || k === dibujo || k === dibujo + '-extra' || typeof CAPAS.tunel[k] === 'string';
  /** De un tramo a otro sin perder el paso: acaba en el tiempo siguiente y ahí mismo empieza el nuevo por su primer compás */
  function enlaza(tramo) { const p = CORCHEA * 3, t = ahora() + .06, en = sec ? sec.en + Math.ceil((t - sec.en) / p) * p : t; acaba(en, .05, tramo); empieza(tramo, en); }
  const corchea = (t = ahora() + .035) => (sec ? sec.en + Math.ceil((t - sec.en) / CORCHEA) * CORCHEA : t);
  /** Cambio de dibujo: cae en la corchea siguiente (145 ms como mucho) y se funde en 40 ms */
  function cambia(a) {
    if (a === dibujo) return; dibujo = a; if (sec?.tramo !== 'tunel') return; const en = corchea();
    for (const k in sec.capas) { const c = sec.capas[k], v = suena('tunel', k) ? 1 : 0; if (v === c.abierta) continue; const g = c.llave.gain; g.cancelScheduledValues(en - .02); g.setValueAtTime(c.abierta, en - .02); g.linearRampToValueAtTime(v, en + .02); c.abierta = v; }
  }
  /** La nota (en semitonos desde sol4) del acorde que suena ahora; «paso» sube por él */
  function nota(paso, base = 0) {
    const A = ACORDES[COMO[sec?.tramo] ?? sec?.tramo ?? 'prado'], n = NOTAS[A[Math.floor(Math.max(0, ahora() - (sec?.en ?? 0)) / COMPAS) % A.length]] ?? NOTAS.G, S = [];
    for (let k = base; S.length <= paso; k++) if (n.includes((67 + k) % 12)) S.push(k); return S[paso];
  }

  // ---------- Ana ----------
  let calla = 0, descansa = 0, voz = null, espera = [], propia = null; const dichas = new Map();      // propia: cuánto dura cada frase de la voz de casa, si está en esta máquina
  /** urgente: corta lo que esté diciendo. una: solo se dice una vez por partida */
  function dice(k, { urgente = false, en = 0, una = false } = {}) {
    if (propia) { const L = PROPIA[k]; if (!L) return; k = L.reduce((a, b) => ((dichas.get(b) ?? -1) < (dichas.get(a) ?? -1) ? b : a)); } else if (!efe['voz-' + k]) return;
    if (dichas.has(k) && (una || ahora() - dichas.get(k) < (propia ? REPITE : OTRA_VEZ))) return; espera = espera.filter((x) => x.k !== k); espera.push({ k, urgente, una, t: ahora() + en, vence: ahora() + en + (propia && una ? 6 : .8) });
  }
  const unaDe = (L, op) => { const k = L.find((x) => !dichas.has(x)) ?? L.reduce((a, b) => (dichas.get(a) < dichas.get(b) ? a : b)); dice(k, op); };
  function habla() {
    const t = ahora(); espera = espera.filter((x) => x.vence > t); const i = espera.findIndex((x) => x.t <= t && (x.urgente ? !propia || t > calla - HUECO : (t > calla && (x.una || t > descansa)))); if (i < 0) return; const [x] = espera.splice(i, 1);
    voz?.calla(t, .05); voz = F.ana.toca((propia ? 'propia-' : 'voz-') + x.k, { vol: propia ? 8.5 : 5.5 }); dichas.set(x.k, t); calla = t + (propia?.[x.k] ?? efe['voz-' + x.k]?.dura ?? 2) + HUECO; descansa = propia ? calla - HUECO + DESCANSO : 0;
  }
  const calladita = (en = ahora()) => { voz?.calla(en, .04); voz = null; espera = []; };

  // ---------- avisos de la partida ----------
  const ultimas = {}, junto = (k, s) => { const t = ahora(); if (t - (ultimas[k] ?? -9) < s) return true; ultimas[k] = t; return false; };      // dos avisos seguidos de lo mismo suenan una vez
  let vueltas = 0, cuarto = 0, cayo = false, aros = 0, tMeta = -9, llego = false;
  let tensa = null, cruje = null, racha = 0, ultima = -9, luna = 0, moviles = [], cubos = 0, quieto = 0, chimenea = false, posada = false, brincos = 0, aguja = 0, cerca = false, enTunel = 0, adelantado = false, remate = 0;
  const sueltaMuelle = () => { tensa?.calla(ahora(), .03); cruje?.calla(ahora(), .05); tensa = cruje = null; };
  const OYE = {
    pisa: ({ fuerza = .6 }) => { const casa = DECUBOS.has(ve().tramo); F.patas.toca(casa ? 'pisa-cubo' : 'pisa', { vol: (casa ? -13 : -9) - (carrera() ? 3 : 0) + 7 * (fuerza - .6), azar: .35 }); },
    carga: () => { sueltaMuelle(); tensa = F.tensa.toca('muelle-tensa', { vol: 0, bucle: efe['muelle-tensa'].bucle, vel: .7, entra: .02 }); cruje = F.muelle.toca('muelle-cruje', { vol: -12, azar: .3, entra: .03 }); },
    salta: ({ fuerza = .4 }) => {
      sueltaMuelle(); brincos++; vueltas = 0; if (carrera()) fuerza = Math.max(.3, fuerza);
      if (fuerza < .15) F.muelle.toca('muelle-rebota', { vol: -9, vel: 1.15, azar: .3 }); else F.muelle.toca('muelle-suelta', { vol: -9 + 7 * fuerza, vel: 1.25 - .4 * fuerza, azar: .15 });
      if (fuerza > .35) F.muelle.toca('sale-volando', { vol: -14 + 8 * fuerza, vel: 1.15 - .3 * fuerza });
      if (fuerza > .7) unaDe(['galletas', 'alto'], { en: .45 }); else if (brincos === 1) dice('avisa', { en: .15, una: true });
    },
    cae: ({ fuerza = .3 }) => {
      sueltaMuelle(); const v = ve();
      if (v.tramo === 'casa' && !posada && !carrera()) { posada = true; F.plano.toca('cae-cubo', { vol: 1 }); F.cosas.toca('balido', { en: ahora() + .55, vol: -7 }); dice('casa', { en: 1.5, una: true }); acaba(ahora(), .08); empieza('casa', ahora() + .35, .05); return; }
      F.patas.toca('cae-lana', { vol: -16 + 13 * fuerza, vel: 1.2 - .3 * fuerza, azar: .2 }); if (DECUBOS.has(v.tramo)) F.patas.toca('pisa-cubo', { vol: -10 + 6 * fuerza, azar: .3 }); if (fuerza > .45) { F.muelle.toca('muelle-rebota', { en: ahora() + .03, vol: -16 + 8 * fuerza, azar: .3 }); }
      if (fuerza > .75 && !carrera()) dice('bruto', { en: .3 });
    },
    // las madejas seguidas suben por el acorde que esté sonando: nunca desafinan y la racha se oye
    madeja: ({ total }) => { const t = ahora(); racha = t - ultima < 1.6 ? Math.min(racha + 1, 9) : 0; ultima = t; F.cosas.toca('madeja', { vol: -8, azar: .2 }); F.cosas.toca('nota', { vol: -3, vel: 2 ** (nota(racha) / 12) }); if (total === 2) dice('esa', { en: .3, una: true }); if (total === 12) dice('jersey', { en: .3, una: true }); if (total % 40 === 0) dice('ovillos', { en: .3 }); },
    // la carrera
    gigante: () => { if (cayo) return; cayo = true; F.gigante.toca('gigante-cae', { vol: 6 }); dice('viene', { en: .9, una: true }); },
    truco: ({ vueltas: n = 1 }) => { const t = ahora(), q = Math.min(n, 5); for (let j = 0; j < 2 + q; j++) F.cosas.toca('nota', { en: t + j * .055, vol: -3 - .5 * j, vel: 2 ** (nota(q + j) / 12) }); F.cosas.toca('truco', { en: t + .055 * (1 + q), vol: -9 + q, vel: 2 ** ((nota(q + 1) - 12) / 12) }); dice(n > 1 ? 'toma' : 'truco', { en: .25 }); },
    tortazo: () => { sueltaMuelle(); F.patas.toca('tortazo', { vol: 1, azar: .1 }); unaDe(['culo', 'bruto'], { en: .5, urgente: true }); },
    rompe: () => { F.cosas.toca('rompe', { vol: 3, azar: .15 }); },
    choca: () => { F.patas.toca('choca', { vol: 0, azar: .2 }); if (Math.random() < .5) dice('miras', { en: .5 }); },
    bota: ({ que2 }) => { const oveja = que2 === 'oveja' || !que2; if (oveja) { F.cosas.toca('balido', { vol: -3, azar: .5, vel: 1.08 }); dice('perdona', { en: .35 }); } else F.cosas.toca('paja', { vol: -5, azar: .3 }); F.muelle.toca('muelle-suelta', { vol: oveja ? -6 : -3, vel: oveja ? 1.35 : 1, azar: .2 }); vueltas = 0; },
    turbo: () => { if (!junto('turbo', .2)) F.plano.toca('turbo', { vol: -5, azar: .1 }); dice('turbo', { en: .2 }); },
    derrapa: () => { F.patas.toca('cae-lana', { vol: -8, vel: 1.5, azar: .2 }); },
    chispa: ({ nivel = 1 }) => { F.cosas.toca('nota', { vol: -5, vel: 2 ** (nota(1 + nivel * 2) / 12) }); },
    derrape: ({ nivel = 1 }) => { if (!junto('turbo', .2)) F.plano.toca('turbo', { vol: nivel > 1 ? -4 : -8, vel: nivel > 1 ? 1 : 1.2 }); },
    pelo: () => { F.cosas.toca('luna', { vol: -5, vel: 1.5, azar: .15 }); },
    aro: () => { const t = ahora(); aros = t - (ultimas.aro ?? -9) < 2.5 ? Math.min(aros + 1, 6) : 0; ultimas.aro = t; F.cosas.toca('aro', { vol: 0, vel: 2 ** ((nota(aros) - 12) / 12) }); },
    lia: () => { sueltaMuelle(); calladita(); F.plano.toca('lia', { vol: 0 }); },
    escupe: () => { F.plano.toca('escupe', { vol: -2 }); dice('liado', { en: .35, urgente: true }); },
    portal: () => { if (!junto('portal', 1)) F.plano.toca('portal', { vol: 0 }); },
    peligro: () => { if (junto('peligro', 4)) return; F.gigante.toca('peligro-aviso', { vol: -2 }); unaDe(['viene', 'corre'], { en: .15 }); },
    meta: ({ medalla, record }) => {
      const t = ahora(); if (t - tMeta > 4) OYE.puerta({ tramo: 'casa' }); const p = COMPAS / 2, cae = tMeta + Math.max(1, Math.ceil((t - tMeta) / p - .02)) * p, k = /oro|plata|bronce/.exec(String(medalla ?? ''))?.[0];      // la medalla cae en el medio compás siguiente de la frase final
      if (k) F.plano.toca('medalla-' + k, { en: cae, vol: -1 }); if (record) F.plano.toca('truco', { en: cae + p, vol: -4 });
      if (k === 'oro') { espera = []; dice('oro', { en: Math.max(cae - t + 1, calla - HUECO + .2 - t), una: true, urgente: true }); }
    },
    galleta: () => { const t = ahora(); for (let i = 0; i < 3; i++) F.cosas.toca('galleta', { en: t + .05 + i * .11, vol: -9 - i * 3, azar: .5, vel: 1 + i * .08 }); },
    vuelve: () => { sueltaMuelle(); F.plano.toca('vuelve', { vol: -5 }); F.cosas.toca('balido', { en: ahora() + .8, vol: -12, azar: .2 }); dice(propia ? 'vuelve' : 'miras', { en: .9 }); },
    entra: ({ tramo }) => {
      vueltas = 0; llego = false; if (tramo === 'torre') dice('torre', { en: 2, una: true }); if (tramo === 'nether') dice('calor', { en: 2, una: true });
      if (tramo === 'prado') { posada = chimenea = cerca = adelantado = cayo = false; dichas.clear(); if (sec?.tramo !== 'prado') { acaba(); empieza('prado', Math.max(ahora() + .1, remate), .2); } }      // volver a empezar en el prado no corta la música
      else if (tramo === 'tunel') { enTunel = 0; if (sec?.tramo !== 'tunel') { acaba(); dibujo = 'lana'; empieza('tunel', ahora() + .1); } }
      else if (tramo === 'casa' && !carrera()) { cubos = 0; if (!sec) { cambia('cubos'); empieza('tunel', ahora() + .05); } else cambia('cubos'); }
      else enlaza(tramo === 'casa' ? 'vuelta' : tramo);
      if (tramo !== 'prado') (carrera() ? SIGUE[tramo] || [] : ['casa']).reduce((p, x) => p.then(() => prepara(x)), Promise.resolve());
    },
    puerta: ({ tramo }) => {
      const t = ahora();
      if (tramo === 'prado') { calladita(t); F.campana.toca('tolon', { vol: 8 }); F.plano.toca('chupa', { en: t + COMPAS - efe.chupa.dura, vol: -7 }); acaba(t, .12); dibujo = 'lana'; empieza('tunel', t + COMPAS); }      // el túnel entra un compás después del tolón, donde acaba el tirón
      if (tramo === 'tunel') { F.plano.toca('cubo', { vol: -4 }); cambia('cubos'); }
      if (tramo === 'torre' || tramo === 'nether') OYE.portal();
      if (tramo === 'casa') { if (llego) return; llego = true; tMeta = t; calladita(t); acaba(t, .15); F.plano.toca('toc-toc', { vol: 0 }); abre('final').then((b) => { if (b && vivo) M.fuente({ grupo: 'musica', plana: true }).toca(b, { en: Math.max(t, ahora()), desde: .1 + Math.max(0, ahora() - t), vol: 2 }); }); remate = t + 4.4; abre('casa'); dice('llaves', { en: 2.4, una: true, urgente: true }); }      // los dos golpes caen en los tiempos de la frase final
    },
    roza: ({ lado }) => {
      const t = ahora(), v = ve(), l = lado ?? (luna % 2 ? 1 : -1), f = F.lunas[luna++ % 3], m = { f, t0: t, l: Math.sign(l || 1) * 4, z: 9, vel: Math.max(8, v.rapidez) }; moviles = moviles.filter((x) => x.f !== f).concat(m);
      f.toca('campana', { vol: 7, vel: 2 ** (nota(luna % 4, -5) / 12) }); f.toca('luna', { vol: 0, vel: pinza(v.rapidez / 16, .8, 1.4) }); dice('luna', { en: .5, una: true });
    },
    estilo: ({ estilo }) => { const a = DIBUJO[estilo] ?? 'lana'; cambia(a); F.plano.toca('a-' + a, { en: corchea(), vol: -3 }); if (a === 'tinta') dice('colores', { en: .8, una: true }); if (estilo === 'foto') { F.ballena.toca('ballena', { en: ahora() + 1.5, vol: 2 }); } },
    fin: () => { F.viento.pon({ vol: 0 }, ahora() + .3); },
  };
  const deja = juego.oye((e) => { if (listo && empezado && vivo) OYE[e.que]?.(e); }); if (typeof deja === 'function') quita.push(deja);

  // ---------- cada fotograma ----------
  const nivel = {}; let voces = null;
  const suave = (k, v, dt, tau) => (nivel[k] = nivel[k] === undefined ? v : nivel[k] + (v - nivel[k]) * (1 - Math.exp(-dt / tau)));
  function primera() {
    voces = { viento: F.viento.toca('viento', { bucle: efe.viento.bucle, vol: -8, entra: .3 }), prado: F.prado.toca('prado', { bucle: efe.prado.bucle, vol: -17, entra: 1 }), tunel: F.tunel.toca('tunel', { bucle: efe.tunel.bucle, vol: -15, entra: .3 }), fuego: F.fuego.toca('fuego', { bucle: efe.fuego.bucle, vol: -18, entra: .3 }),
      gigante: F.gigante.toca('gigante-rueda', { bucle: efe['gigante-rueda'].bucle, vol: 0, entra: .1 }), turbo: F.turbo.toca('turbo-corre', { bucle: efe['turbo-corre'].bucle, vol: -9, entra: .1 }) };
    const v = ve(), intro = v.s < 2 && !carrera(); if (v.tramo === 'prado') { if (v.s < 2) F.plano.toca('rasga', { vol: intro ? -4 : -9 }); empieza('prado', ahora() + (intro ? 1.95 : .05)); } else OYE.entra({ tramo: v.tramo });      // la música entra con el último tirón, cuando sale Brinco
  }
  function cuadro(dt = 1 / 60, camara = null) {
    if (!listo || !empezado || !vivo || ac.state === 'suspended' && propio) return; if (!voces) primera(); dt = pinza(dt, .001, .1);
    const v = ve(), t = ahora(), en = t + Math.max(.02, dt * 1.5), tun = v.tramo === 'tunel', local = tun || carrera(), r = v.rapidez || 0;
    // Paseando, el mundo de verdad. En el túnel y en la carrera la pista se retuerce: se escucha todo respecto a Brinco, con el oído detrás de él.
    const p = local ? [0, v.alto || 0, 0] : v.pos, g = local ? 0 : v.giro, d = [Math.sin(g), 0, Math.cos(g)], de = (x, y, z) => [p[0] + d[0] * z - d[2] * x, p[1] + y, p[2] + d[2] * z + d[0] * x], cam = !local && camara?.pos ? camara : { pos: de(0, 3.5, -6), target: de(0, 1.5, 4) };      // x: a la derecha de Brinco
    M.oyente({ pos: [...cam.pos], target: [...cam.target] }, en); const z = (nivel.zona ??= { prado: 0, tunel: 0, torre: 0, nether: 0, casa: 0 }); for (const k in z) z[k] += ((k === v.tramo ? 1 : 0) - z[k]) * (1 - Math.exp(-dt / .15)); M.zona(z, en);
    F.patas.pon({ pos: de(0, .1, 0) }, en); F.muelle.pon({ pos: de(0, 2.2, .8) }, en); F.tensa.pon({ pos: de(0, 2.2, .8), vol: 10 ** ((-24 + 13 * (v.muelle || 0)) / 20) }, en); F.cosas.pon({ pos: de(0, 1, 1) }, en); F.ana.pon({ pos: de(0, 2.1, 0) }, en); F.campana.pon({ pos: de(0, 4, 8) }, en); F.agujas.pon({ pos: de(0, 1, 14) }, en); F.plano.pon({}, en);
    moviles = moviles.filter((m) => t - m.t0 < 3.5); for (const m of moviles) m.f.pon({ pos: de(m.l, 2.5, m.z - m.vel * (t - m.t0)) }, en); F.ballena.pon({ pos: de(-14, 12, 10) }, en);

    // música: cuánto se oye cada capa
    if (sec) for (const k in sec.capas) { const c = sec.capas[k]; const q = meta(sec.tramo, k), tau = CAPAS[sec.tramo][k] === 'turbo' ? (q > c.vol ? .04 : .25) : .35; c.vol += (q - c.vol) * (1 - Math.exp(-dt / tau)); c.f.pon({ vol: c.vol }, en); }

    if (llego && !sec && carrera() && t > remate - .1) empieza('casa', remate, .4);      // mientras se espera a repetir, la música de la casa

    // muelle: el tono y el volumen siguen lo encogido que está
    if (tensa) { if (v.estado !== 'carga' && v.sEstado > .08) sueltaMuelle(); else { const q = v.muelle || 0; tensa.s.playbackRate.setTargetAtTime(.7 + 1.5 * q, t, .02); if (q > .98) cruje?.s.playbackRate.setTargetAtTime(1.25, t, .1); } }

    if (v.tramo === 'prado' && v.s > 8 && !adelantado) { adelantado = true; prepara('tunel'); }      // el túnel, abierto antes de llegar

    // la madeja gigante: siempre detrás del oído, más cerca y más grave cuanto menos falta, y un bote por cada cuarto de vuelta
    const G = v.caza, hay = G && lejos() < 90; F.gigante.pon({ pos: de((v.lado || 0) * -.3, 2.5, -6 - Math.max(0, lejos()) * .9), vol: suave('gigante', hay && !parado() && v.estado !== 'liado' ? 1 : 0, dt, .08) }, en); if (hay && !cayo && v.tramo === 'prado' && v.s > .58) OYE.gigante();
    if (hay) { voces.gigante?.s.playbackRate.setTargetAtTime(.75 + .5 * pinza(r / 30), t, .15); const n = Math.floor((G.giro || 0) / (Math.PI / 2)); if (n !== cuarto) { if (Math.abs(n - cuarto) < 3 && !junto('bote', .12)) F.gigante.toca('gigante-bote', { vol: -1 + 3 * miedo(), azar: .3 }); cuarto = n; } }

    // trucos en el aire: cada vuelta entera silba más agudo que la anterior
    const nv = v.vueltas || 0; if (!v.suelo && nv > vueltas) { F.cosas.toca('vuelta', { vol: -5, vel: 1 + .16 * Math.min(nv - 1, 5) }); F.cosas.toca('nota', { vol: -4, vel: 2 ** (nota(Math.min(nv, 6)) / 12) }); } vueltas = v.suelo ? 0 : nv;
    F.turbo.pon({ vol: suave('turbo', turbo() ? 1 : 0, dt, turbo() ? .05 : .2) }, en);

    // aire y ambientes
    F.viento.pon({ vol: suave('viento', .05 + .95 * pinza((r + (v.suelo ? 0 : Math.abs(v.vel?.[1] || 0) * .8)) / (carrera() ? 34 : 22)) ** 1.3, dt, .12) }, en); voces.viento?.s.playbackRate.setTargetAtTime(.75 + .5 * pinza(r / 22), t, .1);
    F.prado.pon({ vol: suave('prado', v.tramo === 'prado' ? 1 : v.tramo === 'casa' || v.tramo === 'torre' ? .6 : 0, dt, .4) }, en); F.tunel.pon({ vol: suave('tunel', tun || v.tramo === 'nether' || (v.tramo === 'casa' && !posada && !carrera()) ? 1 : 0, dt, .3) }, en); F.fuego.pon({ vol: suave('fuego', v.tramo === 'nether' ? 1.8 : posada || llego ? 1 : 0, dt, .8) }, en); voces.fuego?.s.playbackRate.setTargetAtTime(v.tramo === 'nether' ? .6 : 1, t, .1);

    // la carretera se teje a corcheas, un clic por aguja, con un poco de adelanto para que caigan clavadas
    if (tun && sec?.tramo === 'tunel' && r > 2) { const n = Math.ceil((Math.max(t, sec.en) - sec.en) / CORCHEA); if (n > aguja + 1 || n < aguja - 2) aguja = n; while (sec.en + aguja * CORCHEA < t + .12) { if (sec.en + aguja * CORCHEA >= t) F.agujas.toca('aguja', { en: sec.en + aguja * CORCHEA, vol: (aguja % 3 ? -22 : -17) + 5 * pinza(r / 22), azar: .15 }); aguja++; } }

    // de lana a cubos: uno por cada dieciseisavo que se convierte; el tono sube
    if (DECUBOS.has(v.tramo) && v.cubos !== undefined) { const n = Math.floor(pinza(v.cubos) * 16); if (n > cubos) { F.cosas.toca('cubo', { vol: -10, vel: .8 + n * .05 }); cubos = n; } if (v.cubos > .5) dice('mano', { una: true }); if (!chimenea && !posada && v.cubos >= 1 && !v.suelo) { chimenea = true; if (!carrera()) F.plano.toca('chimenea', { vol: -9 }); } }

    if (v.tramo === 'casa' && !carrera() && !posada && v.suelo && v.s > .6 && ((v.cubos ?? 1) >= 1 || v.s > 6)) OYE.cae({ fuerza: .3 });      // por si se entra a la casa ya en el suelo

    // Ana
    quieto = v.estado === 'quieto' ? quieto + dt : 0; if (quieto > 7) { dice('cafe'); quieto = -14; }
    if (v.tramo === 'prado' && v.s > .5) dice('salida', { una: true });
    if (tun) { enTunel += dt; if (enTunel > 3) dice('mapa', { una: true }); }
    const a = v.aPuerta; if (v.tramo === 'prado' && a !== undefined && a < 9 && a > 1 && !cerca) { cerca = true; dice('no', { urgente: true, una: true }); }
    if (v.tramo === 'casa' && a !== undefined && a < 110 && a > 20) dice('veo', { una: true });
    habla();
  }

  // ---------- encender y apagar ----------
  const vista = () => { if (!propio || !empezado || fuera) return; if (document.hidden || enPausa) ac.suspend(); else ac.resume(); }; let enPausa = false;
  if (propio) { document.addEventListener('visibilitychange', vista); quita.push(() => document.removeEventListener('visibilitychange', vista)); }
  return {
    carga, get listo() { return listo; }, get motor() { return M; }, get ac() { return ac; },
    pausa(si) { enPausa = si; if (empezado && !fuera) (si ? ac.suspend() : ac.resume()).catch(() => {}); },
    arranca() { empezado = true; if (propio && !enPausa) ac.resume(); return carga; },
    cuadro,
    /** Compás y fracción de la música que se está oyendo, contando lo que tardan los altavoces: para mover algo a tiempo */
    pulso() { if (!sec) return null; const x = (ahora() - (ac.outputLatency || ac.baseLatency || 0) - sec.en) / COMPAS; return x < 0 ? null : { compas: Math.floor(x), fase: x % 1, corchea: Math.floor((x % 1) * 12), tramo: sec.tramo }; },
    /** Se apaga en un tercio de segundo y lo suelta todo */
    para() {
      if (fuera) return; fuera = true; quita.forEach((f) => f()); const t = ahora(); if (M) for (const k of [...GRUPOS, 'eco']) { const g = M.grupos[k].gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .3); }
      const fin = () => { vivo = false; try { M?.fuera(); } catch { /* ya */ } abiertas.clear(); if (propio) ac.close().catch(() => {}); }; if (propio) setTimeout(fin, 350);
    },
    // para las pruebas
    espera: () => Promise.all(abiertas.values()),
    mira: () => ({ sec: sec && { tramo: sec.tramo, en: sec.en, capas: Object.fromEntries(Object.entries(sec.capas).map(([k, c]) => [k, +(c.vol * c.abierta).toFixed(3)])) }, dibujo, voces: Object.values(F).flat().reduce((n, f) => n + f.voces.size, 0), dichas: [...dichas.keys()], hechas: [...dichas] }),
  };
}
