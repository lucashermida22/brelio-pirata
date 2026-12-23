// «La llamada de la Arenita» en el mundo de cubos: Pol, Joan y Ana dicen que sí. Sin nada de gráfica.
// Los segundos de cada plano se cambian solo en TIEMPOS: cámara, actores, derrumbe y golpes se recolocan solos. Son los de storyboard/la-llamada-de-la-arenita.md.
//   nombre: [segundos, corta]    corta: 1 si entra con un corte; si no, sigue con la misma cámara
export const TIEMPOS = {
  pol: {
    pone: [3.0, 1],       // pone el último bloque de su torre
    quieto: [1.5],        // es de arena. No pasa nada
    torre: [2.5, 1],      // cae el bloque y detrás la torre entera
    pulgar: [2.0],        // polvo; de los escombros sale un pulgar
    carta: [2.8],         // la carta va por encima; aquí todo sigue casi parado
    baja: [1.5],          // la cámara cae por el agujero y atraviesa el suelo
  },
  joan: {
    pasillo: [4.0, 1],    // al fondo del pasillo, picando
    arena: [2.0, 1],      // el pico da en arena y se para
    manda: [2.0, 1],      // Ana le señala que siga
    mira: [1.8, 1],       // Joan mira el pasillo. Mira a Ana
    suelta: [2.0],        // abre la mano y el pico cae
    carta: [2.8],
    corre: [1.0],         // se va corriendo a la derecha
  },
  ana: {
    una: [3.5, 1],        // una galleta para el ciervo
    otra: [3.0],          // otra. El ciervo ya es el doble
    ultima: [1.5, 1],     // la última lleva arena encima
    miran: [1.8, 1],      // Ana mira al ciervo. El ciervo mira la galleta
    si: [2.0],            // se la da y se sacude las manos: ahora sí
    carta: [2.8],
    pum: [2.9],           // un segundo sin nada, el ciervo hinchado. Pum. Las galletas del aire se vuelven luces
  },
};
/** Golpes, en segundos desde que empieza su plano: para el sonido, el sello y el marcador */
export const GOLPES = {
  pol: { clac: ['pone', 2.0], derrumbe: ['torre', 0.2], sello: ['pulgar', 1.0] },
  joan: { arena: ['arena', 0.6], cae: ['suelta', 0.6], sello: ['suelta', 1.0] },
  ana: { sello: ['si', 1.0], pum: ['pum', 1.4] },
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
/** Trocitos que saltan: [sitio, lado, color, giro, tipo]. Siempre los mismos y en el mismo orden. */
const trozos = (o, s, n, { fuerza = 2, arriba = 1.5, lado = 0.12, vida = 1, cae = 9, colores, ancho = 0.2, semilla = 0, tipo = NORMAL, suelo = -1e9 }) => Array.from({ length: n }, (_, j) => {
  const i = j + semilla * 1000, a = azar(i, 1) * Math.PI * 2, r = fuerza * (0.3 + 0.7 * azar(i, 2)), v = [Math.cos(a) * r, arriba * (0.4 + azar(i, 3)), Math.sin(a) * r], y0 = o[1] + (azar(i, 7) - 0.5) * ancho, l = s < 0 ? 0 : lado * (0.5 + azar(i, 4)) * sujeta(3 * (1 - s / (vida * (0.6 + 0.4 * azar(i, 5))))), q = Math.max(0, cae ? Math.min(s, (v[1] + Math.sqrt(Math.max(0, v[1] * v[1] + 2 * cae * (y0 - suelo)))) / cae) : s);
  return [[o[0] + (azar(i, 6) - 0.5) * ancho + v[0] * q, y0 + v[1] * q - cae * q * q / 2, o[2] + (azar(i, 8) - 0.5) * ancho + v[2] * q], l, colores[j % colores.length], q * 6 * (azar(i, 9) - 0.5), tipo];
});
const ARENA = [[228, 214, 160], [214, 198, 142], [236, 224, 176]];

// ---------- Pol ----------
const P = { p: [10.35, 194, -6.5], arena: [11.5, 194.5, -6.5] }, U = [0.87, 0.5], desdePol = (r, y, z = 0) => [P.p[0] + U[0] * r - U[1] * z, y, P.p[2] + U[1] * r + U[0] * z];
const TRONCO = [4, -14], MONTON = [16.5, 107, -6.5], CAIDA = 52;      // el tronco de la torre y el montón de escombros con el pulgar
const pol = (R) => {
  const T0 = R.ini.torre + GOLPES.pol.derrumbe[1], fijas = new Map(), S = { baja: R.ini.baja + 0.2 };
  // Cada bloque: cuándo se suelta (los de arriba, antes), dónde acaba y cuándo llega
  const destino = ([x, y, z, tapa], n) => {
    let d = fijas.get(n); if (d) return d;
    if (tapa === 1) { const p = [x + 0.5, y + 0.5, z + 0.5]; fijas.set(n, (d = { p0: p, p1: p, ts: S.baja, tl: S.baja, fin: UNO, hondo: true })); return d; }      // el césped que tapa el pozo
    const a = azar(n, 1) * Math.PI * 2, cerca = azar(n, 2) < 0.035, r = Math.sqrt(azar(n, 3)) * (cerca ? 3.6 : 16), [cx, cz] = cerca ? [MONTON[0], MONTON[2]] : TRONCO, alto = (cerca ? 2.1 : 10) * Math.max(0, 1 - r / (cerca ? 3.8 : 17));
    const p0 = [x + 0.5, y + 0.5, z + 0.5], p1 = [cx + Math.cos(a) * r, 107.4 + alto * azar(n, 4) ** 0.5, cz + Math.sin(a) * r], ts = T0 + 0.12 + 0.95 * (227 - y) / 102 + 0.14 * azar(n, 5), l = [azar(n, 6) - 0.5, azar(n, 7) - 0.5, azar(n, 8) - 0.5], h = Math.hypot(...l) || 1;
    d = { p0, p1, ts, tl: ts + Math.sqrt(2 * Math.max(1, p0[1] - p1[1]) / CAIDA), eje: l.map((v) => v / h), w: 2 + 5 * azar(n, 9), fin: por(gira([0, 1, 0], azar(n, 10) * 6), gira([1, 0, 0], (azar(n, 11) - 0.5) * 0.7)), hondo: cerca && r < 2.3 }; fijas.set(n, d); return d;
  };
  return {
    dim: 'normal', cambios: 'torre.json', derrumbe: 'derrumbe.json', centro: [8, 0, -10],
    camara(t) {
      const { ini: I } = R, s = R.s('torre', t), abajo = R.s('baja', t);
      if (abajo > 0) { const k = suave(0, 0.6, abajo), q = Math.max(0, abajo - 0.45), y = 111 + 2.3 * k - 27 * q * q; return [[...mezcla([20.7, y], [16.5, y], k), -3.9 + (-6.35 + 3.9) * k], mezcla([16.9, 110.35, -7.1], [16.5, y - 6, -6.5 - 0.2 * (1 - k)], k), 42 + 28 * k]; }
      return sacude(camara(R, [
        ['pone', [[0, desdePol(4.3, 195.8, 1.1), [10.9, 195.15, -6.6], 40]]],
        ['torre', [[I.torre, [27.5, 108.4, 0.4], [6, 176, -13.5], 74], [I.torre + 0.5, [27.5, 108.4, 0.4], [6, 172, -13.5], 74], [I.pulgar - 0.15, [27.3, 108.7, 0.2], [8, 119, -12.5], 66], [I.pulgar + 0.55, [20.7, 111.0, -3.9], [16.9, 110.35, -7.1], 42]]]], t), t, s > 0.4 ? 0.10 * suave(0.9, 1.8, s) * Math.exp(-Math.max(0, s - 2.4) * 3) : 0);
    },
    actores: [{ quien: 'pol', fuera: ['bloque'], en(t) {
      const s = R.s('pone', t), cae = R.en('torre', t) ? Math.max(0, t - T0 - 0.15) : 0;
      return { clip: ['pone', ritmo([[0, 0.12], [1.35, 0.6], [2.0, 1.08], [2.9, 1.75], [6, 2.9]], s)], p: [P.p[0], cae > 2.2 ? -900 : P.p[1] - CAIDA * cae * cae / 2, P.p[2]], g: Math.PI / 2 + 0.25 * suave(2.3, 2.8, s), cabeza: [0, 0.16 * suave(0.5, 0.8, R.s('quieto', t)) * !R.en('torre', t)] };
    } }],
    arena(t) {
      const c = ritmo([[0, 0.12], [1.35, 0.6], [2.0, 1.08]], R.s('pone', t)), z = ritmo([[0, 0.6], [0.4, 0.4], [0.6, 0.5], [0.8, 0.6], [1, 1.0], [1.08, 1.15]], c), y = ritmo([[0, 0.8], [0.2, 1.1], [0.4, 1.4], [0.6, 1.4], [0.8, 1.2], [1, 0.62], [1.08, 0.5]], c), s = R.en('torre', t) ? Math.max(0, t - T0) : 0;
      return { p: [P.p[0] + z, P.p[1] + y - CAIDA * s * s / 2, P.p[2]], lado: s > 2.2 ? 0 : 0.6 + 0.4 * suave(0.75, 1.08, c) };
    },
    trozos(t) {
      const s = t - T0, h = R.s('pulgar', t);
      return [...trozos([11.5, 194.05, -6.5], R.s('pone', t) - 2, 16, { colores: ARENA, fuerza: 1.2, arriba: 0.8, vida: 0.6 }), ...trozos([11.5, 194.0, -6.5], R.en('torre', t) ? -1 : R.s('quieto', t) - 0.2, 26, { colores: ARENA, fuerza: 0.25, arriba: 0, lado: 0.05, vida: 1.6, cae: 3, ancho: 1, semilla: 1 }),
        // polvo: el del tronco al caer, y el que se posa alrededor del montón
        ...trozos([TRONCO[0], 110, TRONCO[1]], s - 1.5, 260, { colores: [[206, 196, 200], [178, 172, 190], [222, 212, 196]], fuerza: 11, arriba: 7, lado: 0.6, vida: 3.2, cae: 0.4, ancho: 12, semilla: 2 }), ...trozos([MONTON[0] - 1.5, 109, MONTON[2] - 1.5], h + 0.5, 70, { colores: [[214, 204, 190], [198, 188, 196]], fuerza: 2.4, arriba: 1.4, lado: 0.34, vida: 1.9, cae: 0.5, ancho: 5, semilla: 3 }),
        ...trozos([MONTON[0] - 0.4, 110.2, MONTON[2]], h - 0.62, 26, { colores: ARENA, fuerza: 1.5, arriba: 2.4, lado: 0.09, vida: 0.9, semilla: 4 }), ...trozos([MONTON[0], 112.4, MONTON[2]], h - 1, 60, { colores: [[226, 216, 196]], fuerza: 0.4, arriba: 0, lado: 0.035, vida: 5.5, cae: 0.25, ancho: 6, semilla: 5 })];
    },
    /** Cajas con giro propio: [centro, ejes con su largo, color]. El brazo de Pol, que sale de los escombros con el pulgar en alto */
    cajas(t) {
      const h = R.s('pulgar', t), k = suave(0.6, 0.9, h) + 0.10 * Math.sin(sujeta((h - 0.9) / 0.35) * Math.PI), hondo = Math.max(0, t - S.baja), v = h > 1 ? 0.05 * Math.sin((h - 1) * 2.2) : 0, M = por(gira([0, 1, 0], 1.02), gira([0, 0, 1], v - 0.06)), o = [MONTON[0] - 0.35, 108.75 + 1.45 * k - 20 * hondo * hondo, MONTON[2] + 0.1];
      const c = (x, y, z, a, b, d, col) => [ap(M, [x, y, z]).map((q, i) => q + o[i]), [[a, 0, 0], [0, b, 0], [0, 0, d]].map((e) => ap(M, e)), col], ROSA = [240, 130, 180], PIEL = [226, 172, 138], SOMBRA = [168, 112, 84];
      // la manga; el puño, ancho, con sus cuatro dedos doblados; y el pulgar a un lado, hacia arriba
      return [c(0, -0.62, 0, 0.42, 1.3, 0.42, ROSA), c(0, -0.02, 0, 0.5, 0.14, 0.5, [255, 226, 238]), c(0.10, -0.25, 0.212, 0.09, 0.09, 0.01, [255, 236, 244]), c(-0.1, -0.5, 0.212, 0.09, 0.09, 0.01, [255, 236, 244]), c(0.02, 0.33, 0, 0.66, 0.56, 0.5, PIEL), ...[0, 1, 2, 3].map((i) => c(0.1, 0.123 + i * 0.138, 0.27, 0.5, 0.118, 0.1, PIEL)), c(0.1, 0.33, 0.253, 0.5, 0.54, 0.01, SOMBRA), c(-0.2, 0.78, 0.08, 0.24, 0.44, 0.25, PIEL), c(-0.2, 0.9, 0.206, 0.13, 0.13, 0.01, [250, 214, 196]),
        [[MONTON[0], 82, MONTON[2]], [[5.2, 0, 0], [0, 1, 0], [0, 0, 5.2]].map((e) => e.map((q) => (hondo > 0.05 ? q : 0))), [255, 110, 30], BRILLA]];
    },
    /** Bloques sin mover: [centro, color, luz]. El fondo del pozo, de piedra del Nether, cada vez más encendido */
    paredes: { dibujo: 'infierno', desde: S.baja, lista: Array.from({ length: 15 }, (_, j) => Array.from({ length: 25 }, (_, i) => [i % 5 - 2, Math.floor(i / 5) - 2]).filter(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) === 2).map(([x, z]) => [[MONTON[0] + x, 97.5 - j, MONTON[2] + z], [255, 255, 255], Math.min(15, 5 + j)])).flat() },
    /** Dónde está cada bloque de la torre: { p, R }, y quieto si ya no se va a mover; null si aún no se ha movido */
    bloque(b, n, t) {
      const d = destino(b, n); if (t <= d.ts || !R.en('torre', t)) return null; const s = Math.min(t, d.tl) - d.ts, k = d.tl > d.ts ? s / (d.tl - d.ts) : 1, hondo = d.hondo ? Math.max(0, t - S.baja - 0.1 * azar(n, 12)) : 0;
      return { p: [d.p0[0] + (d.p1[0] - d.p0[0]) * k ** 1.3, d.p0[1] + (d.p1[1] - d.p0[1]) * k * k - 21 * hondo * hondo, d.p0[2] + (d.p1[2] - d.p0[2]) * k ** 1.3], R: k < 1 ? por(gira(d.eje, (d.tl - t) * d.w), k < 0.5 ? UNO : d.fin) : d.fin, quieto: k >= 1 && !(d.hondo && t > S.baja - 0.1) };
    },
    foco: (t) => (R.en('torre', t) ? { p: [13, 118, -8], radio: 34 } : { p: P.p, radio: 9 }),
  };
};

// ---------- Joan ----------
const J = { p: [13.57, 101, 36], ana: [14.75, 101, 34.7], mano: [-0.4, 0.8, 0.3], g: 14 };
const joan = (R) => {
  const da = R.ini.arena + GOLPES.joan.arena[1], cae = R.ini.suelta + GOLPES.joan.cae[1], huye = [0.93, 0, -0.36];
  const cuerpo = (t) => {
    if (!R.en('manda', t)) return { clip: ['pica', R.en('arena', t) ? (t < da ? 1.55 + 0.27 * sujeta((t - R.ini.arena) / 0.6) ** 2 : 1.82) : (R.s('pasillo', t) * 0.9) % 3], p: J.p, g: 0, cabeza: [0, t > da && R.en('arena', t) ? 0.12 * suave(0.3, 0.6, t - da) : 0] };
    const m = R.s('mira', t), s = t - cae, c = R.s('corre', t), k = suave(0, 0.25, c), d = 3.6 * Math.max(0, c) ** 1.6, paso = c > 0 ? Math.sin(c * 17) * k : 0;
    // mira el pasillo; mira a Ana; y al frente
    const giro = -0.75 * suave(0.05, 0.3, m) * (1 - suave(0.75, 1.0, m)) + 1.05 * suave(0.8, 1.08, m) * (1 - suave(-0.55, -0.25, s));
    return { clip: ['fila', 0.2 + Math.max(0, m) * 0.1], p: [J.p[0] + huye[0] * d, 101 + 0.06 * Math.abs(paso), J.p[2] + huye[2] * d], g: Math.atan2(huye[0], huye[2]) * k, cabeza: [giro, 0.3 * suave(0.05, 0.25, s) * (1 - suave(0.5, 0.75, s))], brazo: 0.35 * suave(-0.15, 0.05, s) * (1 - suave(0.4, 0.8, s)), paso };
  };
  return {
    dim: 'nether',
    camara(t) {
      const { ini: I } = R, q = cuerpo(t).p, sigue = q.map((v, i) => (v - J.p[i]) * 0.75), c = camara(R, [
        ['pasillo', [[0, [15.0, 103.5, 53], [13.95, 102.0, 36], 38], [R.fin.pasillo, [14.7, 103.0, 46.5], [13.9, 102.0, 36], 38]]], ['arena', [[I.arena, [15.9, 102.75, 39.3], [13.75, 101.85, 36.8], 44]]],
        ['manda', [[I.manda, [14.2, 102.55, 37.0], [14.72, 102.2, 34.7], 40]]], ['mira', [[I.mira, [14.15, 102.45, 38.85], [13.85, 102.05, 36], 43]]]], t);
      return R.en('mira', t) ? [mezcla(c[0], [15.2, 102.6, 39.2], suave(0, 0.8, R.s('corre', t))).map((v, i) => v + sigue[i]), c[1].map((v, i) => v + sigue[i] * 1.33), c[2]] : c;
    },
    // el pico va aparte: con la mano hasta que lo suelta; luego cae, rebota y se queda tumbado
    actores: [{ quien: 'joan', fuera: ['pico', 'gotas'], en: cuerpo }, { quien: 'joan', solo: ['pico'], en(t) {
      const s = R.en('mira', t) ? t - cae : -1, q = { ...cuerpo(Math.min(t, R.en('mira', t) ? cae : t)), brazo: 0, cabeza: null, paso: 0 }; if (s <= 0) return q;
      const t1 = Math.sqrt(2 * 0.74 / J.g), s2 = s - t1, y = s2 < 0 ? 0.74 - J.g * s * s / 2 : Math.max(0, 1.6 * s2 - J.g * s2 * s2 / 2); return { ...q, cae: { mano: J.mano, d: [-0.10 * sujeta(s / 0.6), y - 0.74, 0.3 * sujeta(s / 0.6)], gira: -1.5 * suave(0, t1 + 0.12, s) } };
    } }, { quien: 'ana', fuera: ['galleta'], en(t) { const m = R.s('manda', t), v = 1 + 0.35 * (R.en('manda', t) && !R.en('mira', t)); return { clip: ['señala', (t * v) % 3], p: J.ana, g: R.en('manda', t) ? 0.1 - 0.35 * R.en('mira', t) : -0.25, cabeza: [0.25 * Math.sin(Math.max(0, m) * 2.4), 0] }; } }],
    arena: (t) => ({ p: [13.1, 101.5, 37.95], lado: R.en('mira', t) ? 0 : 1, dibujo: R.en('arena', t) ? 'arena' : 'infierno' }),      // el bloque que pica resulta ser de arena; en su cara a cara ya no estorba
    trozos: (t) => [...[0.42, 0.82, 1.42, 1.82, 2.42, 2.82].flatMap((g, i) => trozos([13.1, 101.8, 37.4], R.en('arena', t) ? -1 : t - g / 0.9, 10, { colores: [[112, 42, 40], [92, 30, 32], [140, 58, 54]], fuerza: 1.4, arriba: 1.6, lado: 0.07, vida: 0.7, semilla: i })), ...trozos([13.1, 101.75, 37.42], t - da, 60, { colores: ARENA, fuerza: 1.1, arriba: 1.7, lado: 0.075, vida: 1.1, semilla: 8, suelo: 101.02 }),
      ...trozos([13.1, 101.6, 37.42], t - da - 0.35, 40, { colores: ARENA, fuerza: 0.2, arriba: 0, lado: 0.05, vida: 3, cae: 2.4, ancho: 0.5, semilla: 9, suelo: 101.02 }), ...trozos([13.1, 101.05, 36.5], t - cae - 0.33, 18, { colores: [[92, 30, 32], [120, 50, 46]], fuerza: 1.1, arriba: 1, lado: 0.05, vida: 0.6, semilla: 10 }), ...trozos([14, 105.4, 35], R.s('mira', t), 60, { colores: ARENA, fuerza: 0.2, arriba: 0, lado: 0.03, vida: 9, cae: 0.12, ancho: 5, semilla: 11 })],
  };
};

// ---------- Ana ----------
const C = { p: [146.6, 135, 1120.2], g: 0.38 }, GA = C.g + Math.PI, ANA = [C.p[0] + 1.75 * Math.sin(C.g), 135, C.p[2] + 1.75 * Math.cos(C.g)], BLANCO = [255, 255, 255], DORADA = [[246, 216, 140], [232, 198, 120], [250, 228, 164]];
const ana = (R) => {
  const { ini: I, fin: F } = R, pum = I.pum + GOLPES.ana.pum[1], come = I.si + 0.3, VE = 2.5;
  const crece = (t) => ritmo([[0, 0], [F.una, 1.6], [F.otra, 3.0], [I.miran, 3.0], [come, 3.12], [I.carta + 0.4, 3.14], [I.carta + 1.6, 4.0], [pum, 4.3]], t);
  const mano = (t) => { const z = 0.59 + 0.24 * suave(come - 0.12, come, t); return [ANA[0] + Math.sin(GA) * z + Math.cos(GA) * 0.06, ANA[1] + 1.5, ANA[2] + Math.cos(GA) * z - Math.sin(GA) * 0.06]; };
  // las galletas saltan, se frenan en el aire y se vuelven luces: cada una es una galleta que mengua y una luz que crece
  const salen = (t) => Array.from({ length: 260 }, (_, i) => {
    const s = t - pum, u = s < 0.5 ? s : 0.5 + 0.45 * (1 - Math.exp(-(s - 0.5) * 2)), a = azar(i, 1) * Math.PI * 2, f = 1 + 5.5 * azar(i, 2), e = suave(0.45 + 0.4 * azar(i, 5), 1.0 + 0.4 * azar(i, 5), s), p = [146.4 + Math.cos(a) * f * u, Math.max(135.1, 136.8 + (2 + 9 * azar(i, 3)) * u - 5 * u * u + 0.12 * Math.sin(s * 1.6 + i)), 1119.7 + Math.sin(a) * f * u], g = u * (3 + 5 * azar(i, 4)) + i;
    return s < 0 ? [[p, 0, BLANCO, 0, GALLETA], [p, 0, BLANCO, 0, BRILLA]] : [[p, 0.5 * (1 - e), BLANCO, g, GALLETA], [p, (0.10 + 0.12 * azar(i, 6)) * e, [255, 196 + 30 * azar(i, 7), 120], g, BRILLA]];
  }).flat();
  return {
    dim: 'normal',
    camara(t) {
      const s = t - pum;
      return sacude(camara(R, [['una', [[0, [149.7, 136.9, 1115.9], [146.9, 136.1, 1121.0], 44], [F.una, [150.5, 137.1, 1115.3], [146.9, 136.3, 1120.9], 46]]], ['ultima', [[I.ultima, [149.0, 137.25, 1119.2], [147.05, 136.6, 1121.2], 27]]],
        ['miran', [[I.miran, [151.6, 137.3, 1115.2], [146.9, 136.7, 1120.6], 46], [pum + 0.35, [151.6, 137.3, 1115.2], [146.9, 136.7, 1120.6], 46], [F.pum, [151.7, 137.4, 1115.1], [146.9, 138.0, 1120.6], 46]]]], t), t, s > 0 ? 0.16 * Math.exp(-s * 5) : 0);
    },
    actores: [{ quien: 'ciervo', en: (t) => ({ clip: ['engorda', t >= pum ? 0.2 + 0.1 * Math.sin(t * 3) : crece(t) + 0.03 * Math.sin(t * 2.2) + 0.05 * Math.sin(t * 40) * suave(pum - 0.35, pum, t)], p: C.p, g: C.g }) },
      { quien: 'ana', en(t) {
        const l = t - come, k = suave(0.25, 0.7, l), u = t - pum, salta = u > 0 ? Math.sin(sujeta(u / 0.38) * Math.PI) * 0.28 : 0, palmas = 3.62 + 0.22 * Math.sin(Math.min(Math.max(0, l - 0.45), 1.45) * 13);      // se sacude las manos
        const da = R.en('ultima', t) ? 1.8 + 0.2 * suave(-0.12, 0, l) : ritmo([[0, 0], [F.una, 1.6], [F.otra - 0.2, 2.0]], t);
        return { clip: l < 0 ? ['galletas', da] : ['galletas', palmas + 0.4 * suave(1.6, 2.1, l)], viene: ['galletas', 2.0, l < 0 ? 0 : 1 - suave(0.1, 0.45, l)], p: [ANA[0], ANA[1] + salta, ANA[2]], g: GA + (VE - GA) * k, cabeza: [-0.35 * (1 - k) + 0.65 * suave(0.2, 0.7, t - I.pum) * (1 - suave(0.1, 0.4, u)) + 0.05 * Math.sin(t * 1.3), -0.3 * suave(0.5, 1.1, u)] };
      } }],
    trozos(t) {
      const m = mano(t), hay = R.en('ultima', t) && t < come;
      return [[[m[0], m[1] - 0.01, m[2]], hay ? 0.42 : 0, BLANCO, 0, GALLETA], ...Array.from({ length: 60 }, (_, i) => { const a = azar(i, 1) * 6.283, r = 0.17 * Math.sqrt(azar(i, 2)); return [[m[0] + Math.cos(a) * r, m[1] + 0.09 + 0.13 * azar(i, 3) * (1 - r / 0.19), m[2] + Math.sin(a) * r], hay ? 0.05 : 0, DORADA[i % 3], i, NORMAL]; }), ...trozos([m[0], m[1] + 0.02, m[2]], hay ? R.s('ultima', t) - 0.1 : -1, 60, { colores: DORADA, fuerza: 0.14, arriba: 0, lado: 0.03, vida: 3.6, cae: 2, ancho: 0.32, semilla: 6 }),
        ...trozos([147.0, 136.35, 1121.0], t - come - 0.5, 50, { colores: DORADA, fuerza: 0.5, arriba: 0.6, lado: 0.035, vida: 1.6, cae: 2.5, ancho: 0.25, semilla: 7 }), ...trozos([146.4, 137.0, 1119.7], t - pum, 150, { colores: [[250, 244, 232], [236, 222, 200]], fuerza: 4.2, arriba: 2, lado: 0.2, vida: 0.7, cae: 0, ancho: 3, semilla: 3 }), ...salen(t)];
    },
    dragon: { clip: 'sentado', en: (t) => ({ p: [124.5, 131.6, 1117.5], g: 2 * Math.atan2(0.8, 0.6), s: t, lado: 0.28 }) },
  };
};

const UNO = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// matrices de 3 × 3 en filas
export const gira = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), d = 1 - c; return [c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d]; };
export const ap = (M, v) => [0, 3, 6].map((i) => M[i] * v[0] + M[i + 1] * v[1] + M[i + 2] * v[2]);
export const por = (A, B) => [0, 3, 6].flatMap((i) => [0, 1, 2].map((j) => A[i] * B[j] + A[i + 1] * B[3 + j] + A[i + 2] * B[6 + j]));

export const QUIENES = { pol, joan, ana };
/** El guion de uno. planos: [{ nombre, desde (segundo de la zona), dur, corta, t (segundo sin los huecos de los cortes) }]; golpes: { nombre: segundo de la zona } */
export function momento(quien) { const R = reloj(TIEMPOS[quien]); return { ...QUIENES[quien](R), dur: R.dur + (COLA[quien] || 0), planos: R.planos, golpes: Object.fromEntries(Object.entries(GOLPES[quien]).map(([n, [p, s]]) => [n, R.ini[p] + s])) }; }
