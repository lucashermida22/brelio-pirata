// «La llamada de la Arenita» en el mundo de cubos: Pol, Joan y Ana dicen que sí. Sin nada de gráfica.
// Los segundos de cada plano se cambian solo en TIEMPOS: cámara, actores, derrumbe y golpes se recolocan solos. Son los de storyboard/la-llamada-de-la-arenita.md.
//   nombre: [segundos, corta]    corta: 1 si entra con un corte; si no, sigue con la misma cámara
export const TIEMPOS = {
  pol: {
    trae: [3.0, 1],       // el dragón, agarrado a la torre, suelta la arena: cae hecha un bloque y Pol lo coge
    pone: [3.0, 1],       // lo pone: es el último
    quieto: [1.5],        // es de arena. No pasa nada
    torre: [2.5, 1],      // cae el bloque y detrás la torre entera
    pulgar: [2.0],        // polvo; de los escombros sale un pulgar
    carta: [2.8],         // la carta va por encima; aquí todo sigue casi parado
    agujero: [3.0, 1],    // donde estaba la torre hay un agujero y se oye picar. El dragón mete la cabeza
    baja: [2.0],          // se tira, y la cámara detrás
  },
  joan: {
    pasillo: [5.0, 1],    // llega la cámara; después se oye el pico y al fondo está Joan
    encaja: [3.0, 1],     // el dragón cae por el techo y se queda encajado. Joan no se entera
    garra: [2.5, 1],      // la garra le deja delante un bloque de arena; el pico da y se para
    manda: [3.0, 1],      // Ana señala que siga, y se va por el portal
    mira: [1.8, 1],       // Joan mira el pasillo. Mira al dragón
    suelta: [2.0],        // abre la mano y el pico cae
    carta: [2.8],
    tira: [1.5, 1],       // el dragón tira, tira y sale de golpe
    corre: [1.0],         // sale corriendo por el portal, y la cámara detrás
  },
  ana: {
    una: [4.6, 1],        // llega la cámara; a los 2,6 s, una galleta para el ciervo
    cola: [3.0, 1],       // el dragón sale del portal, ve las galletas y se pone a la cola
    otra: [3.0, 1],       // otra, para el ciervo, que ya es el doble. El dragón suspira
    ultima: [2.0, 1],     // acerca la garra y a la última galleta le cae arena
    miran: [2.0, 1],      // Ana mira al dragón. El dragón mira la galleta. El ciervo también
    si: [2.0],            // se la da al ciervo y se sacude las manos: ahora sí
    carta: [2.8],
    pum: [2.9],           // un segundo sin nada. Pum: el dragón sale despedido y las galletas se vuelven luces
  },
};
/** Golpes, en segundos desde que empieza su plano: para el sonido, el sello y el marcador */
export const GOLPES = {
  pol: { cae: ['trae', 1.2], clac: ['pone', 2.0], derrumbe: ['torre', 0.2], sello: ['pulgar', 1.0], pica: ['agujero', 0.6] },
  joan: { pica: ['pasillo', 2.6], encaja: ['encaja', 0.8], arena: ['garra', 1.4], cae: ['suelta', 0.6], sello: ['suelta', 1.0], plop: ['tira', 1.0] },
  ana: { sienta: ['cola', 1.8], arena: ['ultima', 1.0], sello: ['si', 1.0], pum: ['pum', 1.4] },
};
/** Segundos de más al final, para fundir con lo que viene mientras la escena sigue viva */
const COLA = { ana: 2.6 };

const HUECO = 0.1;      // entre dos planos con corte, el reloj de la zona salta esto: así ningún fotograma mezcla las dos cámaras
const sujeta = (x) => Math.min(1, Math.max(0, x)), mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), azar = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
export const suave = (a, b, x) => { const t = sujeta((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** El segundo de clip que toca en t, según una lista de [segundo, segundo del clip] */
const ritmo = (L, t) => { if (t <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (t < L[i][0]) return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * (t - L[i - 1][0]) / (L[i][0] - L[i - 1][0]); return L.at(-1)[1]; };
/** ini y fin de cada plano en segundos de la zona; k: de 0 a 1 dentro de él; s: segundos desde que empieza; en: si ya se ha llegado */
function reloj(T) {
  let a = 0, u = 0; const ini = {}, fin = {}, planos = []; for (const [n, [d, corta]] of Object.entries(T)) { if (corta && a) a += HUECO; ini[n] = a; fin[n] = a + d; planos.push({ nombre: n, desde: a, dur: d, corta: !!corta, t: u }); a += d; u += d; }
  return { dur: a, ini, fin, planos, k: (n, t) => sujeta((t - ini[n]) / T[n][0]), s: (n, t) => t - ini[n], en: (n, t) => t >= ini[n] - HUECO / 2 };
}
/** Tomas de cámara: [plano en que empieza, paradas [segundo, ojo, a dónde mira, ángulo]]. Para con suavidad en cada una */
function camara(R, tomas, t) { const L = tomas.findLast(([n]) => R.en(n, t))[1]; let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; const a = L[i], b = L[i + 1] || a, k = b === a ? 0 : suave(a[0], b[0], t); return [mezcla(a[1], b[1], k), mezcla(a[2], b[2], k), a[3] + (b[3] - a[3]) * k]; }
const sacude = (c, t, f) => { if (!f) return c; const m = [Math.sin(t * 61) + Math.sin(t * 37), Math.sin(t * 53 + 1) + Math.sin(t * 41), Math.sin(t * 47 + 2)].map((v) => v * f * 0.5); return [c[0].map((v, i) => v + m[i]), c[1].map((v, i) => v + m[i] * 0.6), c[2]]; };
export const NORMAL = 0, BRILLA = 1, GALLETA = 2;
const NADA = [];
/** Trocitos que saltan: [sitio, lado, color, giro, tipo]. Siempre los mismos y en el mismo orden. */
const trozos = (o, s, n, { fuerza = 2, arriba = 1.5, lado = 0.12, vida = 1, cae = 9, colores, ancho = 0.2, semilla = 0, tipo = NORMAL, suelo = -1e9 }) => Array.from({ length: n }, (_, j) => {
  const i = j + semilla * 1000, a = azar(i, 1) * Math.PI * 2, r = fuerza * (0.3 + 0.7 * azar(i, 2)), v = [Math.cos(a) * r, arriba * (0.4 + azar(i, 3)), Math.sin(a) * r], y0 = o[1] + (azar(i, 7) - 0.5) * ancho, l = s < 0 ? 0 : lado * (0.5 + azar(i, 4)) * sujeta(3 * (1 - s / (vida * (0.6 + 0.4 * azar(i, 5))))), q = Math.max(0, cae ? Math.min(s, (v[1] + Math.sqrt(Math.max(0, v[1] * v[1] + 2 * cae * (y0 - suelo)))) / cae) : s);
  return [[o[0] + (azar(i, 6) - 0.5) * ancho + v[0] * q, y0 + v[1] * q - cae * q * q / 2, o[2] + (azar(i, 8) - 0.5) * ancho + v[2] * q], l, colores[j % colores.length], q * 6 * (azar(i, 9) - 0.5), tipo];
});
// El dragón de cubos es un actor más: { clip, p, g, inclina, ladea, cuello: [gira, agacha, ladea], testa, zarpa: { punta, hombro, k }, lado, corta: { p, n } }. Sentado o de pie, su raíz va ALZA por encima del suelo
const ALZA = 2.85, FUERA = { clip: ['asoma', 3], p: [0, -900, 0], g: 0, lado: 0, oculto: true };
const latido = (x, frena, va) => (x < 0 ? 0 : Math.exp(-x * frena) * Math.sin(x * va));
/** Un portal de cubos: [dibujo, centro, color, luz, lado]. eje: 0 si se cruza andando en x, 2 si en z */
const portal = ([x, y, z], eje, ancho, alto) => Array.from({ length: (ancho + 2) * (alto + 2) }, (_, i) => { const a = i % (ancho + 2), b = Math.floor(i / (ancho + 2)), marco = !a || !b || a > ancho || b > alto; return [marco ? 'obsidiana' : eje ? 'portalZ' : 'portal', eje ? [x + a, y + b, z] : [x, y + b, z + a], marco ? [255, 255, 255] : [255, 220, 255], marco ? 140 : 15, 1]; });
const ARENA = [[228, 214, 160], [214, 198, 142], [236, 224, 176]];

// ---------- Pol ----------
const P = { p: [10.35, 194, -6.5], arena: [11.5, 194.5, -6.5] }, U = [0.87, 0.5], desdePol = (r, y, z = 0) => [P.p[0] + U[0] * r - U[1] * z, y, P.p[2] + U[1] * r + U[0] * z];
const TRONCO = [4, -14], MONTON = [16.5, 107, -6.5], CAIDA = 52;      // el tronco de la torre y el montón de escombros con el pulgar
const pol = (R) => {
  const T0 = R.ini.torre + GOLPES.pol.derrumbe[1], fijas = new Map(), S = { baja: R.ini.agujero }, suelta = R.ini.trae + GOLPES.pol.cae[1], HOYO = [[15.6, 115.5, 5.6], [19.6, 109.6, -7], 50];
  // Cada bloque: cuándo se suelta (los de arriba, antes), dónde acaba y cuándo llega
  const destino = ([x, y, z, tapa], n) => {
    let d = fijas.get(n); if (d) return d;
    if (tapa === 1) { const p = [x + 0.5, y + 0.5, z + 0.5]; fijas.set(n, (d = { p0: p, p1: p, ts: 1e9, tl: 1e9, fin: UNO, hondo: true })); return d; }      // el césped que tapa el pozo
    const a = azar(n, 1) * Math.PI * 2, cerca = azar(n, 2) < 0.035, r = Math.sqrt(azar(n, 3)) * (cerca ? 3.6 : 16), [cx, cz] = cerca ? [MONTON[0], MONTON[2]] : TRONCO, alto = (cerca ? 2.1 : 10) * Math.max(0, 1 - r / (cerca ? 3.8 : 17));
    const p0 = [x + 0.5, y + 0.5, z + 0.5], p1 = [cx + Math.cos(a) * r, 107.4 + alto * azar(n, 4) ** 0.5, cz + Math.sin(a) * r], ts = T0 + 0.12 + 0.95 * (227 - y) / 102 + 0.14 * azar(n, 5), l = [azar(n, 6) - 0.5, azar(n, 7) - 0.5, azar(n, 8) - 0.5], h = Math.hypot(...l) || 1;
    d = { p0, p1, ts, tl: ts + Math.sqrt(2 * Math.max(1, p0[1] - p1[1]) / CAIDA), eje: l.map((v) => v / h), w: 2 + 5 * azar(n, 9), fin: por(gira([0, 1, 0], azar(n, 10) * 6), gira([1, 0, 0], (azar(n, 11) - 0.5) * 0.7)), hondo: Math.max(Math.abs(p1[0] - MONTON[0]), Math.abs(p1[2] - MONTON[2])) < 3.1 }; fijas.set(n, d); return d;
  };
  return {
    dim: 'normal', cambios: 'torre.json', derrumbe: 'derrumbe.json', centro: [8, 0, -10],
    camara(t) {
      const { ini: I } = R, s = R.s('torre', t), abajo = R.s('baja', t);
      if (abajo > 0) { const k = suave(0.15, 0.9, abajo), q = Math.max(0, abajo - 0.8), y = 113.5 + 3.5 * k + 14 * k * (1 - k) - 21 * q * q; return [mezcla([HOYO[0][0], y + 2 * (1 - k), HOYO[0][2]], [16.5, y, -6.35], k), mezcla(HOYO[1], [16.5, y - 7, -6.52], k), HOYO[2] + (70 - HOYO[2]) * k]; }
      return sacude(camara(R, [
        ['trae', [[0, [10.6, 196.4, 6.2], [12.3, 195.9, -6.5], 50]]], ['pone', [[I.pone, desdePol(4.3, 195.8, 1.1), [10.9, 195.15, -6.6], 40]]],
        ['torre', [[I.torre, [27.5, 108.4, 0.4], [6, 176, -13.5], 74], [I.torre + 0.5, [27.5, 108.4, 0.4], [6, 172, -13.5], 74], [I.pulgar - 0.15, [27.3, 108.7, 0.2], [8, 119, -12.5], 66], [I.pulgar + 0.55, [20.7, 111.0, -3.9], [16.9, 110.35, -7.1], 42]]], ['agujero', [[I.agujero, ...HOYO]]]], t), t, s > 0.4 ? 0.10 * suave(0.9, 1.8, s) * Math.exp(-Math.max(0, s - 2.4) * 3) : 0);
    },
    actores: [{ quien: 'pol', fuera: ['bloque'], en(t) {
      const s = R.s('pone', t), h = R.s('trae', t), cae = R.en('torre', t) ? Math.max(0, t - T0 - 0.15) : 0, coge = h - 1.65;
      return { clip: ['pone', ritmo([[0, 0.12], [1.35, 0.6], [2.0, 1.08], [2.9, 1.75], [6, 2.9]], s)], p: [P.p[0], cae > 2.2 ? -900 : P.p[1] - CAIDA * cae * cae / 2 + (R.en('pone', t) ? 0 : 0.22 * Math.abs(Math.sin(sujeta((coge - 0.25) / 0.7) * Math.PI * 2))), P.p[2]], g: Math.PI / 2 + 0.25 * suave(2.3, 2.8, s), cabeza: [0, R.en('pone', t) ? 0.16 * suave(0.5, 0.8, R.s('quieto', t)) * !R.en('torre', t) : -0.5 + 0.5 * suave(-0.4, 0.05, coge) - 0.35 * suave(0.5, 0.8, coge)] };
    } }, { quien: 'dragon', en(t) {
      const h = R.s('trae', t), a = R.s('agujero', t), v = R.s('torre', t);
      if (!R.en('pone', t)) return { clip: ['asoma', 0.05 + 0.05 * Math.sin(h * 2)], p: [15.3, 191.9 + 0.06 * Math.sin(h * 1.7), -6.9], g: -Math.PI / 2, cuello: [0, 0.25, 0], testa: [0.35 + 0.1 * Math.sin(h * 1.3), 0.1], zarpa: { punta: [11.15, 197.3, -5.6], k: suave(0.1, 0.8, h) * (1 - suave(1.7, 2.6, h)) }, lado: 0.17 };
      if (!R.en('torre', t)) return { clip: ['vuela', (t * 1.1) % 3], p: [-13, 197 + 0.8 * Math.sin(t * 2.3), -7], g: 1.45, lado: 0.32 };
      if (!R.en('pulgar', t)) return { clip: ['vuela', (t * 1.4) % 3], p: [-3 - 5 * v, 192 + 5 * v, -1 + 3 * v], g: -0.9, lado: 0.34 };
      if (!R.en('agujero', t)) return FUERA;
      const b = R.s('baja', t), mete = suave(1.3, 2.1, a), k = suave(0, 0.45, b), c = Math.max(0, b - 0.42);      // oye picar, ladea la cabeza, la mete; y se tira detrás
      return { clip: ['asoma', 3 - 0.95 * mete * (1 - k)], p: [24.6 - 1.3 * mete - 6.8 * k, 107 + ALZA + 9 * k * (1 - k) + 3.4 * k - 30 * c * c, -7.2 + 0.7 * k], g: -Math.PI / 2, inclina: 1.4 * suave(0.2, 0.5, b), testa: [0, 0.15 * mete * (1 - k)], cuello: [0, 0.35 * suave(0.1, 0.5, a) * (1 - mete) + 0.95 * mete * (1 - k), 0.45 * suave(0.65, 0.95, a) * (1 - mete)], lado: 0.18 };
    } }],
    arena(t) {
      const h = t - suelta; if (!R.en('pone', t)) { const k = sujeta(h / 0.45), q = k * k; return { p: mezcla([11.15, 196.9, -6.0], [P.p[0] + 0.6, P.p[1] + 0.8 + 0.22 * Math.abs(Math.sin(sujeta((h - 0.7) / 0.7) * Math.PI * 2)), P.p[2]], q), lado: h < 0 ? 0 : 0.2 + 0.4 * suave(0, 0.3, h) }; }
      const c = ritmo([[0, 0.12], [1.35, 0.6], [2.0, 1.08]], R.s('pone', t)), z = ritmo([[0, 0.6], [0.4, 0.4], [0.6, 0.5], [0.8, 0.6], [1, 1.0], [1.08, 1.15]], c), y = ritmo([[0, 0.8], [0.2, 1.1], [0.4, 1.4], [0.6, 1.4], [0.8, 1.2], [1, 0.62], [1.08, 0.5]], c), s = R.en('torre', t) ? Math.max(0, t - T0) : 0;
      return { p: [P.p[0] + z, P.p[1] + y - CAIDA * s * s / 2, P.p[2]], lado: s > 2.2 ? 0 : 0.6 + 0.4 * suave(0.75, 1.08, c) };
    },
    trozos(t) {
      const s = t - T0, h = R.s('pulgar', t);
      return [...trozos([11.15, 197.1, -6.0], R.en('pone', t) ? -1 : t - suelta + 0.25, 50, { colores: ARENA, fuerza: 0.35, arriba: 0, lado: 0.07, vida: 1.1, cae: 7, ancho: 0.5, semilla: 8 }), ...trozos([11.5, 194.05, -6.5], R.s('pone', t) - 2, 16, { colores: ARENA, fuerza: 1.2, arriba: 0.8, vida: 0.6 }), ...trozos([11.5, 194.0, -6.5], R.en('torre', t) ? -1 : R.s('quieto', t) - 0.2, 26, { colores: ARENA, fuerza: 0.25, arriba: 0, lado: 0.05, vida: 1.6, cae: 3, ancho: 1, semilla: 1 }),
        // polvo: el del tronco al caer, y el que se posa alrededor del montón
        ...trozos([TRONCO[0], 110, TRONCO[1]], s - 1.5, 260, { colores: [[206, 196, 200], [178, 172, 190], [222, 212, 196]], fuerza: 11, arriba: 7, lado: 0.6, vida: 3.2, cae: 0.4, ancho: 12, semilla: 2 }), ...trozos([MONTON[0] - 1.5, 109, MONTON[2] - 1.5], h + 0.5, 70, { colores: [[214, 204, 190], [198, 188, 196]], fuerza: 2.4, arriba: 1.4, lado: 0.34, vida: 1.9, cae: 0.5, ancho: 5, semilla: 3 }),
        ...trozos([MONTON[0] - 0.4, 110.2, MONTON[2]], h - 0.62, 26, { colores: ARENA, fuerza: 1.5, arriba: 2.4, lado: 0.09, vida: 0.9, semilla: 4 }), ...trozos([MONTON[0], 112.4, MONTON[2]], h - 1, 60, { colores: [[226, 216, 196]], fuerza: 0.4, arriba: 0, lado: 0.035, vida: 5.5, cae: 0.25, ancho: 6, semilla: 5 })];
    },
    /** Cajas con giro propio: [centro, ejes con su largo, color]. El brazo de Pol, que sale de los escombros con el pulgar en alto */
    cajas(t) {
      if (R.en('agujero', t)) return NADA;
      const { M, o, aprieta } = punoDePol(R, t);
      const c = (x, y, z, a, b, d, col) => [ap(M, [x, y, z]).map((q, i) => q + o[i]), [[a, 0, 0], [0, b, 0], [0, 0, d]].map((e) => ap(M, e)), col], ROSA = [240, 130, 180], PIEL = [226, 172, 138], SOMBRA = [168, 112, 84], Mp = por(M, gira([0, 0, 1], -PULGAR.gira * aprieta)), base = ap(M, PULGAR.base).map((q, i) => q + o[i]), p = (x, y, z, a, b, d, col) => [ap(Mp, [x, y, z]).map((q, i) => q + base[i]), [[a, 0, 0], [0, b, 0], [0, 0, d]].map((e) => ap(Mp, e)), col];
      // la manga; el puño, ancho, con sus cuatro dedos doblados; y el pulgar a un lado, hacia arriba
      return [c(0, -0.62, 0, 0.42, 1.3, 0.42, ROSA), c(0, -0.02, 0, 0.5, 0.14, 0.5, [255, 226, 238]), c(0.10, -0.25, 0.212, 0.09, 0.09, 0.01, [255, 236, 244]), c(-0.1, -0.5, 0.212, 0.09, 0.09, 0.01, [255, 236, 244]), c(0.02, 0.33, 0, 0.66, 0.56, 0.5, PIEL), ...[0, 1, 2, 3].map((i) => c(0.1, 0.123 + i * 0.138, 0.27, 0.5, 0.118, 0.1, PIEL)), c(0.1, 0.33, 0.253, 0.5, 0.54, 0.01, SOMBRA), p(0, 0.22, 0, 0.24, 0.44, 0.25, PIEL), p(0, 0.34, 0.126, 0.13, 0.13, 0.01, [250, 214, 196])];
    },
    /** Bloques sin mover: [centro, color, luz]. El fondo del pozo, de piedra del Nether, cada vez más encendido */
    paredes: { dibujo: 'infierno', desde: S.baja, lista: Array.from({ length: 15 }, (_, j) => Array.from({ length: 25 }, (_, i) => [i % 5 - 2, Math.floor(i / 5) - 2]).filter(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) === 2).map(([x, z]) => [[MONTON[0] + x, 97.5 - j, MONTON[2] + z], [255, 255, 255], Math.min(15, 5 + j)])).flat() },
    /** Dónde está cada bloque de la torre: { p, R }, y quieto si ya no se va a mover; null si aún no se ha movido */
    bloque(b, n, t) {
      const d = destino(b, n); if (d.hondo && R.en('agujero', t)) return { p: [d.p1[0], -900, d.p1[2]], R: UNO, quieto: 2 };
      if (t <= d.ts || !R.en('torre', t)) return null;
      const s = Math.min(t, d.tl) - d.ts, k = d.tl > d.ts ? s / (d.tl - d.ts) : 1;
      return { p: [d.p0[0] + (d.p1[0] - d.p0[0]) * k ** 1.3, d.p0[1] + (d.p1[1] - d.p0[1]) * k * k, d.p0[2] + (d.p1[2] - d.p0[2]) * k ** 1.3], R: k < 1 ? por(gira(d.eje, (d.tl - t) * d.w), k < 0.5 ? UNO : d.fin) : d.fin, quieto: k >= 1 ? 1 : 0 };
    },
    // al fondo del pozo, la luz del Nether; en trozos, que una cara mide menos de dos bloques
    luces: (t) => Array.from({ length: 9 }, (_, i) => [[MONTON[0] + ((i % 3) - 1) * 1.75, 83, MONTON[2] + (Math.floor(i / 3) - 1) * 1.75], R.en('agujero', t) ? 1.75 : 0, [255, 110, 30]]),
    foco: (t) => (R.en('agujero', t) ? { p: [15, 110, -8], radio: 12 } : R.en('torre', t) ? { p: [13, 118, -8], radio: 34 } : { p: P.p, radio: 9 }),
  };
};

// ---------- Joan ----------
const J = { p: [13.57, 101, 36], ana: [14.75, 101, 34.7], mano: [-0.4, 0.8, 0.3], g: 14 }, PORTAL = 19.5;
const NETHER = [[112, 42, 40], [92, 30, 32], [140, 58, 54]];
const joan = (R) => {
  const { ini: I } = R, entra = I.encaja + GOLPES.joan.encaja[1], da = I.garra + GOLPES.joan.arena[1], cae = I.suelta + GOLPES.joan.cae[1], plop = I.tira + GOLPES.joan.plop[1], deja = da - 0.3, huye = [0.93, 0, -0.36];
  const tiende = manoJoan(R);
  const cuerpo = (t) => {
    if (!R.en('manda', t)) return { clip: ['pica', R.en('garra', t) ? ritmo([[0, 0.42], [da - I.garra - 0.4, 1.42], [da - I.garra, 1.82]], R.s('garra', t)) : (Math.max(0, t - I.pasillo - 2.6) * 0.9) % 3], p: J.p, g: 0, cabeza: [0, t > da ? 0.12 * suave(0.3, 0.6, t - da) : 0] };
    const m = R.s('mira', t), s = t - cae, c = R.s('corre', t) - 0.25, u = t - plop, k = suave(0, 0.25, c), d = 3.6 * Math.max(0, c) ** 1.6, paso = c > 0 ? Math.sin(c * 17) * k : 0;
    // mira el pasillo; se vuelve y mira al dragón; y al frente
    const giro = -0.75 * suave(0.05, 0.3, m) * (1 - suave(0.75, 1.0, m)) + 1.15 * suave(0.8, 1.08, m) * (1 - suave(-0.55, -0.25, s)), sube = -0.35 * suave(0.85, 1.1, m) * (1 - suave(-0.55, -0.25, s)), atras = suave(0.0, 0.5, R.s('tira', t)) * 2.4 * (1 - k);
    return { clip: ['fila', 0.2 + Math.max(0, m) * 0.05], p: [J.p[0] + huye[0] * d, 101 + 0.06 * Math.abs(paso) + (u > 0 ? 0.3 * Math.sin(sujeta(u / 0.4) * Math.PI) : 0), J.p[2] + huye[2] * d], g: Math.atan2(huye[0], huye[2]) * k + atras, cabeza: [giro, sube + 0.3 * suave(0.05, 0.25, s) * (1 - suave(0.5, 0.75, s))], brazo: 0.35 * suave(-0.15, 0.05, s) * (1 - suave(0.4, 0.8, s)), coge: tiende(t), paso };
  };
  const dragon = (t) => {
    const e = t - entra, u = t - plop, c = R.s('corre', t), z = R.s('garra', t), f = R.s('tira', t);
    if (t < entra - 0.25) return FUERA;
    if (u < 0) {      // colgado del techo, medio cuerpo fuera
      const cayendo = sujeta(-e / 0.22), aqui = R.en('garra', t) && !R.en('manda', t), esfuerzo = R.en('tira', t) ? Math.sin(f * 17) * suave(0, 0.8, f) : 0;
      return { clip: ['ruge', 0.02], p: [12.7 + 0.06 * Math.sin(t * 1.9), 109.7 + 7 * cayendo * cayendo - latido(e, 5, 16) * 0.6 + 0.35 * esfuerzo, 28.6], g: 0.75, inclina: 1.2, ladea: 0.05 * Math.sin(t * 1.3) + 0.10 * esfuerzo, cuello: [0.22 * Math.sin(Math.max(0, e) * 1.6) + 0.2 * esfuerzo, -0.55 + 0.12 * Math.sin(t * 1.5) - 0.3 * Math.max(0, esfuerzo), 0], testa: [0.3 * Math.sin(t * 0.8), 0.5], zarpa: { hombro: aqui ? [14.4, 110.6, 33.5] : [11.2, 110.6, 32], punta: aqui ? (z < 0.95 ? mezcla([14.4, 108.5, 34], [13.2, 103.2, 37.85], suave(0, 0.85, z)) : mezcla([13.2, 103.2, 37.85], [14.9, 109, 34], suave(1.15, 1.8, z))) : [11.0, 106.9 + 0.25 * Math.sin(t * 1.9), 32.6 + 0.2 * Math.sin(t * 1.3)], k: 1, talla: 1.25 }, lado: 0.15 };
    }
    const k = suave(0, 0.28, u), v = Math.max(0, c - 0.1), x = 12.7 + 1.2 * k + 24 * v * v + 3 * v, g = 0.75 * (1 - k) + Math.PI / 2 * suave(0, 0.28, c);      // cae al suelo, se vuelve y sale por el portal
    return { clip: ['asoma', 3 - 0.9 * suave(0.15, 0.3, u) * (1 - suave(0.35, 0.5, u))], p: [x, 109.7 + (101 + ALZA - 109.7) * k * k + 0.4 * Math.abs(Math.sin(v * 14)) * (v > 0), 28.6 + 1.4 * k + 2.9 * suave(0, 0.35, c)], g, inclina: 1.2 * (1 - k) + 0.25 * suave(0.05, 0.3, v), cuello: [0.3 * latido(u - 0.3, 4, 22), 0.4 * suave(0.05, 0.3, v), 0], lado: 0.17, corta: { p: [PORTAL, 0, 0], n: [-1, 0, 0] } };
  };
  const marco = portal([PORTAL, 100.5, 30.5], 0, 4, 5), cascotes = Array.from({ length: 16 }, (_, i) => { const a = azar(i, 1) * 6.283, d = 1 + 2.6 * azar(i, 2); return { p: [14 + Math.cos(a) * d, 109.4, 30 + Math.sin(a) * d], a: 0.05 * i / 16, eje: gira([0, 1, 0], azar(i, 3) * 6), l: 0.55 + 0.45 * azar(i, 4) }; });
  return {
    dim: 'nether',
    camara(t) {
      const V = camara(R, [
        ['pasillo', [[0, [14.6, 103.7, 56], [13.95, 102.4, 36], 40], [R.fin.pasillo, [14.4, 103.0, 46.5], [13.95, 102.1, 36], 38]]], ['encaja', [[I.encaja, [15.2, 102.9, 43.6], [14.0, 104.7, 33], 56]]], ['garra', [[I.garra, [16.7, 103.5, 41.2], [13.8, 103.1, 36.6], 50]]],
        ['manda', [[I.manda, [13.4, 103.1, 39.6], [16.0, 102.8, 34.2], 52]]], ['mira', [[I.mira, [15.0, 102.3, 40.6], [13.9, 104.1, 34], 56]]], ['tira', [[I.tira, [15.9, 103.4, 43.5], [14.4, 104.6, 31], 56], [I.corre + 0.1, [15.9, 103.4, 43.5], [14.4, 104.6, 31], 56], [R.fin.corre, [15.2, 103.6, 38.2], [19.5, 103.4, 32.8], 52]]]], t);
      return sacude(V, t, (t > entra && !R.en('garra', t) ? 0.22 * Math.exp(-(t - entra) * 4) : 0) + (t > plop ? 0.3 * Math.exp(-Math.max(0, t - plop - 0.25) * 6) * suave(0.2, 0.28, t - plop) : 0));
    },
    // el pico va aparte: con la mano hasta que lo suelta; luego cae, rebota y se queda tumbado
    actores: [{ quien: 'joan', fuera: ['pico', 'gotas'], en: cuerpo }, { quien: 'dragon', en: dragon }, { quien: 'joan', solo: ['pico'], en(t) {
      const s = R.en('mira', t) ? t - cae : -1, q = { ...cuerpo(Math.min(t, R.en('mira', t) ? cae : t)), brazo: 0, coge: null, cabeza: null, paso: 0 }; if (s <= 0) return q;
      const t1 = Math.sqrt(2 * 0.74 / J.g), s2 = s - t1, y = s2 < 0 ? 0.74 - J.g * s * s / 2 : Math.max(0, 1.6 * s2 - J.g * s2 * s2 / 2); return { ...q, cae: { mano: J.mano, d: [-0.10 * sujeta(s / 0.6), y - 0.74, 0.3 * sujeta(s / 0.6)], gira: -1.5 * suave(0, t1 + 0.12, s) } };
    } }, { quien: 'ana', fuera: ['galleta'], en(t) {
      const m = R.s('manda', t), k = suave(1.5, 1.75, m), v = R.en('mira', t) ? 9 : Math.max(0, m - 1.6), d = 3.7 * v, x = J.ana[0] + d; if (x > PORTAL) return { clip: ['fila', 0], p: [x, -900, 33], g: 0 };
      return { clip: k > 0.5 ? ['fila', 0.1] : ['señala', (t * (m > 0 ? 1.35 : 1)) % 3], viene: ['señala', (t * 1.35) % 3, k > 0.5 ? 2 - 2 * k : 0], p: [x, 101 + 0.06 * Math.abs(Math.sin(v * 13)), J.ana[2] - 0.35 * d], g: (m > 0 ? 0.05 : -0.25) + 1.75 * k, cabeza: [m > 0 ? -0.3 * (1 - k) * suave(0.7, 1.1, m) : 0, 0], paso: v > 0 ? Math.sin(v * 13) * 0.8 : 0 };
    } }],
    // lo que pica: piedra del Nether, que se rompe, y en su sitio la garra le deja arena
    arena: (t) => ({ p: [13.1, 101.5, 37.95], lado: R.en('mira', t) || (t > da - 0.4 && t < deja) ? 0 : t >= deja ? 0.7 + 0.3 * suave(0, 0.12, t - deja) : 1, dibujo: t >= deja ? 'arena' : 'infierno' }),
    fijos: (t) => [...marco.map(([d, p, c, l, n]) => [d, p, c, l, R.en('encaja', t) ? n : 0]), ...cascotes.map((q, i) => { const s = t - entra - q.a, y = q.p[1] - 11 * Math.max(0, s) ** 2, suelo = 101 + q.l / 2 - 0.1, v = sujeta((t - plop - 0.1) / 0.3); return ['infierno', [q.p[0] + (q.p[0] - 14) * 0.5 * sujeta(s / 0.8), s < 0 ? -900 : Math.max(suelo, y) + (i % 3 ? 0 : 0.5 * Math.sin(v * Math.PI)), q.p[2] + (q.p[2] - 30) * 0.5 * sujeta(s / 0.8)], [255, 255, 255], 74, q.l, por(q.eje, gira([1, 0, 0], Math.min(0.85, Math.max(0, s)) * 3.7 * (i % 2 ? 1 : -1)))]; })],
    trozos: (t) => [...[0.42, 0.82, 1.42, 1.82, 2.42, 2.82].flatMap((g, i) => { const s = Math.max(0, t - I.pasillo - 2.6) % (3 / 0.9) - g / 0.9; return trozos([13.1, 101.8, 37.4], R.en('garra', t) ? -1 : s, 10, { colores: NETHER, fuerza: 1.4, arriba: 1.6, lado: 0.07, vida: 0.7, semilla: i }); }), ...trozos([13.1, 101.5, 37.9], t - da + 0.4, 60, { colores: NETHER, fuerza: 1.8, arriba: 2.2, lado: 0.13, vida: 0.8, ancho: 0.9, semilla: 12, suelo: 101.03 }),
      ...trozos([13.1, 102.9, 37.9], R.en('mira', t) ? -1 : t - deja + 0.3, 40, { colores: ARENA, fuerza: 0.4, arriba: 0, lado: 0.05, vida: 1.6, cae: 6, ancho: 0.7, semilla: 13, suelo: 101.03 }), ...trozos([13.1, 101.75, 37.42], R.en('mira', t) ? -1 : t - da, 60, { colores: ARENA, fuerza: 1.1, arriba: 1.7, lado: 0.075, vida: 1.1, semilla: 8, suelo: 101.02 }), ...trozos([13.1, 101.05, 36.5], t - cae - 0.33, 18, { colores: NETHER, fuerza: 1.1, arriba: 1, lado: 0.05, vida: 0.6, semilla: 10 }),
      // del techo cae polvo al encajarse, mientras tira y al soltarse
      ...trozos([14, 109, 30], t - entra, 130, { colores: NETHER, fuerza: 3.4, arriba: 0.5, lado: 0.17, vida: 2.4, cae: 9, ancho: 3.5, semilla: 14, suelo: 101.05 }), ...trozos([14, 109, 31], R.s('mira', t), 60, { colores: NETHER, fuerza: 0.3, arriba: 0, lado: 0.045, vida: 9, cae: 0.5, ancho: 4, semilla: 11 }), ...trozos([14, 109, 30], R.s('tira', t), 60, { colores: NETHER, fuerza: 1, arriba: 0, lado: 0.12, vida: 1.6, cae: 8, ancho: 3.5, semilla: 15, suelo: 101.05 }), ...trozos([14, 101.6, 30], t - plop - 0.26, 110, { colores: NETHER, fuerza: 5, arriba: 3.5, lado: 0.2, vida: 1.2, cae: 9, ancho: 2, semilla: 16, suelo: 101.05 })],
    foco: () => ({ p: [14, 104, 33], radio: 11 }),
  };
};

// ---------- Ana ----------
const C = { p: [146.6, 135, 1120.2], g: 0.38 }, GA = C.g + Math.PI, VE_ANA = 2.2, ANA = [C.p[0] + 1.75 * Math.sin(C.g), 135, C.p[2] + 1.75 * Math.cos(C.g)], BLANCO = [255, 255, 255], DORADA = [[246, 216, 140], [232, 198, 120], [250, 228, 164]];
const ana = (R) => {
  const { ini: I, fin: F } = R, pum = I.pum + GOLPES.ana.pum[1], come = I.si + 0.3, SITIO = [143.4, 134.0, 1112.4], TRIO = [[156.4, 138.7, 1113.6], [145.7, 136.3, 1117.6], 46], echa = I.ultima + GOLPES.ana.arena[1];
  const crece = (t) => ritmo([[0, 0], [I.una + 2.2, 0], [F.una, 1.6], [I.otra, 1.6], [F.otra, 3.0], [I.miran, 3.0], [come, 3.12], [I.carta + 0.4, 3.14], [I.carta + 1.6, 4.0], [pum, 4.3]], t);
  const mano = (t) => { const z = 0.59 + 0.24 * suave(come - 0.12, come, t); return [ANA[0] + Math.sin(GA) * z + Math.cos(GA) * 0.06, ANA[1] + 1.5, ANA[2] + Math.cos(GA) * z - Math.sin(GA) * 0.06]; };
  const PUERTA = 1107.5, marco = portal([142, 129.5, PUERTA], 2, 5, 6);
  // las galletas saltan, se frenan en el aire y se vuelven luces: cada una es una galleta que mengua y una luz que crece
  const salen = (t) => Array.from({ length: 260 }, (_, i) => {
    const s = t - pum, u = s < 0.5 ? s : 0.5 + 0.45 * (1 - Math.exp(-(s - 0.5) * 2)), a = azar(i, 1) * Math.PI * 2, f = 1 + 5.5 * azar(i, 2), e = suave(0.45 + 0.4 * azar(i, 5), 1.0 + 0.4 * azar(i, 5), s), p = [146.4 + Math.cos(a) * f * u, Math.max(135.1, 136.8 + (2 + 9 * azar(i, 3)) * u - 5 * u * u + 0.12 * Math.sin(s * 1.6 + i)), 1119.7 + Math.sin(a) * f * u], g = u * (3 + 5 * azar(i, 4)) + i;
    return s < 0 ? [[p, 0, BLANCO, 0, GALLETA], [p, 0, BLANCO, 0, BRILLA]] : [[p, 0.5 * (1 - e), BLANCO, g, GALLETA], [p, (0.10 + 0.12 * azar(i, 6)) * e, [255, 196 + 30 * azar(i, 7), 120], g, BRILLA]];
  }).flat();
  return {
    dim: 'normal',
    camara(t) {
      const s = t - pum;
      return sacude(camara(R, [['una', [[0, [150.6, 137.2, 1115.2], [146.9, 136.3, 1120.9], 46], [F.una, [149.8, 136.9, 1115.8], [146.9, 136.1, 1121.0], 43]]], ['cola', [[I.cola, [158.2, 138.6, 1116.2], [145.0, 135.5, 1114.4], 52]]], ['otra', [[I.otra, ...TRIO]]], ['ultima', [[I.ultima, [153.0, 138.1, 1115.6], [146.2, 137.3, 1120.0], 39]]],
        ['miran', [[I.miran, ...TRIO], [pum + 0.35, ...TRIO], [F.pum, [156.4, 139.0, 1113.6], [145.9, 138.4, 1118.4], 48]]]], t), t, s > 0 ? 0.16 * Math.exp(-s * 5) : 0);
    },
    actores: [{ quien: 'ciervo', en: (t) => ({ clip: ['engorda', t >= pum ? 0.2 + 0.1 * Math.sin(t * 3) : crece(t) + 0.03 * Math.sin(t * 2.2) + 0.05 * Math.sin(t * 40) * suave(pum - 0.35, pum, t)], p: C.p, g: C.g }) },
      { quien: 'dragon', en(t) {
        const c = R.s('cola', t), z = R.s('ultima', t), u = t - pum, o = R.s('otra', t), m = R.s('miran', t); if (!R.en('cola', t)) return FUERA;
        if (u > 0) return { clip: ['caida', Math.min(3, u * 2)], p: [SITIO[0] - 3 * u, SITIO[1] + 17 * u - 3 * u * u, SITIO[2] - 19 * u], g: C.g, inclina: -5.5 * u, ladea: 2.2 * u, lado: 0.26 };
        const anda = sujeta(c / 1.3), k = suave(0, 1, anda), paso = Math.abs(Math.sin(anda * Math.PI * 4)) * (anda < 1), pz = 1101 + (SITIO[2] - 1101) * k, suspiro = suave(1.7, 2.1, o) * (1 - suave(2.5, 2.9, o)) * !R.en('ultima', t), hincha = suave(1.2, 1.7, o) * (1 - suave(1.75, 2.1, o));
        return { clip: ['asoma', 3], p: [144.5 + (SITIO[0] - 144.5) * k, 133.4 + (SITIO[1] - 133.4) * k + 0.9 * paso + 0.18 * hincha - 0.25 * suspiro, pz], g: C.g * suave(0.5, 1, anda), inclina: 0.5 * (1 - suave(1.3, 1.8, c)) + 0.12 * paso, corta: { p: [0, 0, PUERTA], n: [0, 0, 1] },
          cuello: [0.12 * Math.sin(t * 0.9) + 0.25 * latido(c - 1.9, 3, 9), 0.05 * Math.sin(t * 1.7) - 0.2 * hincha + 0.3 * suspiro + 0.22 * suave(0, 0.5, z) * !R.en('si', t), 0.3 * suave(0.5, 0.9, m) * (1 - suave(0.1, 0.5, t - come))], testa: [0, 0.1 * suspiro],
          zarpa: { hombro: [143.8, 139.6, 1113.6], punta: [147.0, 138.8, 1120.8], talla: 0.8, k: R.en('miran', t) ? 0 : suave(0, 0.75, z) * (1 - suave(1.35, 1.9, z)) }, lado: 0.18 };
      } },
      { quien: 'ana', en(t) {
        const l = t - come, k = suave(0.1, 0.5, l), u = t - pum, salta = u > 0 ? Math.sin(sujeta(u / 0.38) * Math.PI) * 0.28 : 0, palmas = 3.62 + 0.22 * Math.sin(sujeta((l - 0.1) / 0.35) * 2 * Math.PI);      // se sacude las manos, y a por la carta
        const da = R.en('ultima', t) ? 1.8 + 0.2 * suave(-0.12, 0, l) : ritmo([[0, 0], [I.una + 2.2, 0], [F.una, 1.6], [I.otra, 1.6], [F.otra - 0.2, 2.0]], t);
        return { clip: l < 0 ? ['galletas', da] : ['galletas', palmas + 0.4 * suave(1.6, 2.1, l)], viene: ['galletas', 2.0, l < 0 ? 0 : 1 - suave(0.05, 0.3, l)], coge: manoAna(R)(t), p: [ANA[0], ANA[1] + salta, ANA[2]], g: GA + (VE_ANA - GA) * k, cabeza: [(-0.35 - 0.3 * R.en('cola', t)) * (1 - k) + 0.65 * suave(0.2, 0.7, t - I.pum) * (1 - suave(0.1, 0.4, u)) + 0.05 * Math.sin(t * 1.3), -0.3 * suave(0.5, 1.1, u)] };
      } }],
    trozos(t) {
      const m = mano(t), hay = R.en('ultima', t) && t < come, cubre = hay && t > echa + 0.1 ? suave(0.1, 0.5, t - echa) : 0;
      return [[[m[0], m[1] - 0.01, m[2]], hay ? 0.42 : 0, BLANCO, 0, GALLETA], ...Array.from({ length: 60 }, (_, i) => { const a = azar(i, 1) * 6.283, r = 0.17 * Math.sqrt(azar(i, 2)); return [[m[0] + Math.cos(a) * r, m[1] + 0.09 + 0.13 * azar(i, 3) * (1 - r / 0.19), m[2] + Math.sin(a) * r], 0.05 * cubre, DORADA[i % 3], i, NORMAL]; }), ...trozos([m[0], m[1] + 0.02, m[2]], hay ? t - echa - 0.2 : -1, 60, { colores: DORADA, fuerza: 0.14, arriba: 0, lado: 0.03, vida: 3.6, cae: 2, ancho: 0.32, semilla: 6 }),
        ...trozos([m[0], 137.6, m[2]], hay ? t - echa : -1, 80, { colores: DORADA, fuerza: 0.16, arriba: 0, lado: 0.05, vida: 0.9, cae: 8, ancho: 0.4, semilla: 9 }), ...trozos([147.0, 136.35, 1121.0], t - come - 0.5, 50, { colores: DORADA, fuerza: 0.5, arriba: 0.6, lado: 0.035, vida: 1.6, cae: 2.5, ancho: 0.25, semilla: 7 }), ...trozos([146.4, 137.0, 1119.7], t - pum, 150, { colores: [[250, 244, 232], [236, 222, 200]], fuerza: 4.2, arriba: 2, lado: 0.2, vida: 0.7, cae: 0, ancho: 3, semilla: 3 }), ...salen(t)];
    },
    fijos: (t) => marco.map(([d, p, c, l, n]) => [d, p, c, l, R.en('cola', t) ? n : 0]),
    foco: () => ({ p: [146, 135, 1117], radio: 13 }),
  };
};

const UNO = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// matrices de 3 × 3 en filas
export const gira = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), d = 1 - c; return [c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d]; };
export const ap = (M, v) => [0, 3, 6].map((i) => M[i] * v[0] + M[i + 1] * v[1] + M[i + 2] * v[2]);
export const por = (A, B) => [0, 3, 6].flatMap((i) => [0, 1, 2].map((j) => A[i] * B[j] + A[i + 1] * B[3 + j] + A[i + 2] * B[6 + j]));

/** El giro que lleva a hacia d; con k, solo una parte */
export const apunta = (a, d, k = 1) => { const x = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]], s = Math.hypot(...x); return s < 1e-9 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : gira(x.map((q) => q / s), Math.atan2(s, a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) * k); };

// ---------- la carta ----------
// Cada uno la coge cuando su sí sube el marcador (GOLPES, sello) y la tiene en la mano hasta que acaba el plano «carta»
const cogida = (R, quien) => R.ini[GOLPES[quien].sello[0]] + GOLPES[quien].sello[1];
// del hombro derecho a la mano de cada figura, en metros, con el clip que llevan al cogerla (de sus GLB)
const HOMBRO = { joan: [-0.377, 1.151, 0.033], ana: [-0.375, 1.169, 0] }, BRAZO = { joan: [-0.028, -0.379, 0.29], ana: [0.187, -0.157, 0.469] };
const tiende = (quien, t, coge, suelta, antes, d) => { const e = t - coge; return { brazo: BRAZO[quien], k: suave(-antes, -0.02, e) * (1 - suave(0, 0.4, t - suelta)), d: d.map((x, i) => x + (i === 1 ? -0.28 : 0.05) * Math.exp(-Math.max(0, e) * 6) * Math.sin(Math.max(0, e) * 15)) }; };      // al cogerla, el brazo cede un poco y vuelve
const manoJoan = (R) => (t) => (R.en('tira', t) ? null : tiende('joan', t, cogida(R, 'joan'), 1e9, 0.3, [-0.62, 0.42, 0.66])), manoAna = (R) => (t) => tiende('ana', t, cogida(R, 'ana'), R.fin.carta, 0.28, [-0.62, 0.62, 0.48]);
// El puño de Pol: sale con el pulgar en alto; al caerle la carta, baja con ella y el pulgar la aprieta
const PULGAR = { base: [-0.2, 0.56, 0.08], gira: 0.5 };
const punoDePol = (R, t) => { const h = R.s('pulgar', t), e = Math.max(0, t - cogida(R, 'pol')), k = suave(0.6, 0.9, h) + 0.10 * Math.sin(sujeta((h - 0.9) / 0.35) * Math.PI), baja = 0.42 * suave(0, 0.22, e) - 0.16 * Math.exp(-e * 5) * Math.sin(e * 14), v = h > 1 ? 0.05 * Math.sin((h - 1) * 2.2) : 0; return { M: por(gira([0, 1, 0], 1.02), gira([0, 0, 1], v - 0.06)), o: [MONTON[0] - 0.35, 108.75 + 1.45 * k - baja, MONTON[2] + 0.1], aprieta: suave(0, 0.14, e) }; };
const enMundo = ([x, y, z], p, g) => [p[0] + x * Math.cos(g) + z * Math.sin(g), p[1] + y, p[2] + z * Math.cos(g) - x * Math.sin(g)];
const esquinas = (pon, c, a, b, d) => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => pon([c[0] + x * a, c[1] + y * b, c[2] + z * d]))));
// la mano de una figura: dónde queda y las esquinas de su caja, que tapa el borde de la carta
const manoDe = (quien, { d }, p, g) => { const R = apunta(BRAZO[quien], d), l = Math.hypot(...BRAZO[quien]), e = BRAZO[quien].map((x) => x / l), u = Math.hypot(e[1], e[2]), y = [0, -e[2] / u, e[1] / u], pon = ([a, b, c]) => enMundo(ap(R, [a, b * y[1] + c * e[1], b * y[2] + c * e[2]].map((q, i) => q + BRAZO[quien][i])).map((q, i) => q + HOMBRO[quien][i]), p, g); return { mano: pon([0, 0, 0]), tapa: [esquinas(pon, [0, 0, 0.03], 0.115, 0.115, 0.09)] }; };
/** Para quien pinta la carta: { mano, dragon, tapa }, en el mundo y en el segundo t de la zona. mano: donde la tiene cogida; dragon: de donde le llega; tapa: esquinas de lo que va por delante de ella */
export const COGE = {
  pol(t, R) { const { M, o, aprieta } = punoDePol(R, t), Mp = por(M, gira([0, 0, 1], -PULGAR.gira * aprieta)), pon = (B, p, a) => ap(B, p).map((q, i) => q + a[i]), base = pon(M, PULGAR.base, o); return { mano: pon(M, [0.0, 0.62, 0.1], o), dragon: [18.6, 116, -9.5], tapa: [esquinas((q) => pon(Mp, q, base), [0, 0.22, 0], 0.12, 0.22, 0.125), esquinas((q) => pon(M, q, o), [0.02, 0.33, 0], 0.33, 0.28, 0.3)] }; },
  joan: (t, R) => ({ ...manoDe('joan', manoJoan(R)(t) || { d: BRAZO.joan }, J.p, 0), dragon: [11.0, 106.6, 32.8] }),
  ana: (t, R) => ({ ...manoDe('ana', manoAna(R)(t), ANA, VE_ANA), dragon: [146.2, 139.0, 1117.0] }),
};

export const QUIENES = { pol, joan, ana };
/** El guion de uno. planos: [{ nombre, desde (segundo de la zona), dur, corta, t (segundo sin los huecos de los cortes) }]; golpes: { nombre: segundo de la zona } */
export function momento(quien) { const R = reloj(TIEMPOS[quien]); return { ...QUIENES[quien](R), coge: (t) => COGE[quien](t, R), dur: R.dur + (COLA[quien] || 0), planos: R.planos, golpes: Object.fromEntries(Object.entries(GOLPES[quien]).map(([n, [p, s]]) => [n, R.ini[p] + s])) }; }
