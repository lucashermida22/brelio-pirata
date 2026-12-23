// Marcas de la escena, en segundos. Las comparten la imagen (supremo.js), los vídeos (tools/supremo_video.py) y la mezcla (tools/supremo_sonido.py).
export const T = { cine: 0, boton: 3.2, despega: 7.4, adios: 10.2, pantalla: 13.2, muro: 19.2, suelta: 26.6, reunios: 33.2, choque: 40.6, ring: 44, veloz: 46.4, sarrio: 49, lanza: 51.6, caja: 54.3, monte: 57, tiempo: 61, golpe: 66.6, agujero: 68, luna: 70.2, bruh: 74.1, tinder: 75.4, pato: 77.8, boda: 79.9, var: 83.7, fiesta: 87.7, foto: 94.1, kawaii: 96.7, final: 97.9, dur: 100.9 };
// Lo que marca el reloj del partido en cada momento: entre marcas baja de seguido
export const RELOJ = [[19.2, 60], [26.6, 52], [33.2, 41], [40.6, 24], [49, 13], [54.3, 6], [57, 4], [61, 1], [70, 1]];
// Cortes a pantalla completa: [nombre, cuándo entra, cuánto dura]. Van uno detrás de otro en supremo-cortes.mp4, con COLA segundos de más en cada uno para que quepan los saltos
export const COLA = .4;
export const CORTES = [['cine', T.cine, 3.2], ['adios', T.adios, 3], ['muro', T.muro, 7.4], ['jojo', T.tiempo + .9, 1.4], ['sao', T.golpe - 1.15, 1.1], ['agujero', T.agujero, 2.2], ['bruh', T.bruh, 1.3], ['tinder', T.tinder, 2.4], ['boda', T.boda, 3.8], ['bailan', T.fiesta + 3, 2.4], ['kawaii', T.kawaii, 1.2]]
  .reduce((L, [n, t, d]) => { const p = L.at(-1); L.push({ n, t, d, en: p ? p.en + p.d + COLA : 0 }); return L; }, []);
