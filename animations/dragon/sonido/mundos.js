// Los tres mundos que siguen a la cascada: pueblo japonés (12-19 s), cubos (19-28) y JoJo (28-35).
//   creaSonidoDragon({ ..., zonas: mundos })
// Los sitios y las cámaras son los del guion, a mano. Cuando cada mundo tenga su plano.json, solo cambian las rutas de aquí: los sonidos y sus segundos se quedan.
const U = (f) => f.href;
export const PUEBLO = {
  pueblo: U(new URL('./assets/pueblo-cama.mp3', import.meta.url)), farolillos: U(new URL('./assets/farolillos.mp3', import.meta.url)), zambullida: U(new URL('./assets/zambullida.mp3', import.meta.url)),
  bote: [U(new URL('./assets/balon-piedra-1.mp3', import.meta.url)), U(new URL('./assets/balon-piedra-2.mp3', import.meta.url)), U(new URL('./assets/balon-piedra-3.mp3', import.meta.url))],
};
export const CUBOS = {
  cubos: U(new URL('./assets/cubos-cama.mp3', import.meta.url)), salida: U(new URL('./assets/salida-agua.mp3', import.meta.url)), boteCubo: U(new URL('./assets/balon-cubo.mp3', import.meta.url)), oveja: U(new URL('./assets/oveja.mp3', import.meta.url)), suelo: U(new URL('./assets/suelo-roto.mp3', import.meta.url)),
  garraReal: U(new URL('./assets/garra-1.mp3', import.meta.url)), garraCubo: U(new URL('./assets/garra-2.mp3', import.meta.url)),
  cubito: [U(new URL('./assets/cubito-1.mp3', import.meta.url)), U(new URL('./assets/cubito-2.mp3', import.meta.url)), U(new URL('./assets/cubito-3.mp3', import.meta.url))],
};
export const JOJO = {
  caida: U(new URL('./assets/caida.mp3', import.meta.url)), para: U(new URL('./assets/tiempo-para.mp3', import.meta.url)), tinta: U(new URL('./assets/tinta.mp3', import.meta.url)), mordisco: U(new URL('./assets/mordisco.mp3', import.meta.url)), pfff: U(new URL('./assets/pfff.mp3', import.meta.url)),
};

const pinza = (x, a, b) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = pinza((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, suma = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];
// ruta por puntos [segundo, x, y, z] sin esquinas: una esquina sería un salto de tono
const ruta = (...K) => { const m = K.map((_, i) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(K.length - 1, i + 1)]; return [1, 2, 3].map((j) => (b[j] - a[j]) / (b[0] - a[0])); }); return (t) => {
  if (t <= K[0][0]) return K[0].slice(1); if (t >= K.at(-1)[0]) return K.at(-1).slice(1); const i = K.findIndex((k) => k[0] > t) - 1, h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, v = u * u, w = v * u;
  return [1, 2, 3].map((j) => (2 * w - 3 * v + 1) * K[i][j] + (w - 2 * v + u) * h * m[i][j - 1] + (3 * v - 2 * w) * K[i + 1][j] + (w - v) * h * m[i + 1][j - 1]); }; };

export function mundos(D) {
  const niv = (k, i = 0) => D[k].variantes[i].nivel, gol = (k, i = 0) => D[k].variantes[i].golpe, bucle = (k) => D[k].variantes[0].bucle, medio = (k) => D[k].variantes.reduce((s, v) => s + v.nivel, 0) / D[k].variantes.length;
  const de = (k, mas) => ({ grupo: 'efectos', ref: D[k].distancia, caida: 1, ancho: 1, eco: .5, vol: medio(k), ...mas }), cama = (k, mas) => ({ grupo: 'ambiente', plana: true, vol: niv(k), ...mas });
  const ala = { grupo: 'criatura', ref: 10, caida: .9, ancho: 3, eco: .6, vol: niv('aletazo') - 2 }, aire = { grupo: 'criatura', ref: 12, caida: 1.3, ancho: 4, eco: .3, vol: niv('paso') - 4 }, aleta = (t, vol, vel = 1) => ['alaI', 'alaD'].map((fuente, i) => ({ t: t + i * .012, fuente, toma: 'ala', golpe: gol('aletazo'), vol, vel, azar: .35 }));
  return [pueblo(), cubos(), jojo()];

  // calle de escaleras de (0,120,-640) a (0,60,-540) y poza en (0,60,-515); la cámara, a ras de suelo
  function pueblo() {
    const suelo = (z) => 60 + .6 * Math.max(0, -540 - z), CAM = [3, 63, -528], PASA = 5, CAE = 6.4;
    const balon = (t) => { const z = Math.min(-515, -640 + 32 * t); return [1.6, suelo(z) + .6, z]; }, dragon = ruta(...[0, 1.25, 2.5, 3.75].map((t) => { const z = -528 - 12 * (PASA - t); return [t, 0, suelo(z) + 9, z]; }), [PASA, 0, 71, -528], [5.7, 0, 68, -520], [CAE, 0, 60, -515], [7, 0, 54, -512]);
    const donde = (t) => {
      const g = suave(PASA, PASA + .8, t) * Math.PI, c = dragon(t); // media vuelta detrás del dragón
      return { camara: { pos: CAM, target: [CAM[0] + 40 * Math.sin(g), CAM[1] + 14 * Math.cos(g) - 3 * (1 - Math.cos(g)), CAM[2] - 40 * Math.cos(g)] }, balon: { pos: balon(t) }, aire: { pos: c, tapa: suave(CAE, CAE + .15, t) }, rafaga: { pos: suma(c, 0, 0, -5) }, alaI: { pos: suma(c, -5, 1, 0) }, alaD: { pos: suma(c, 5, 1, 0) }, farolI: { pos: [-7, 67, -532] }, farolD: { pos: [13, 78, -556] }, poza: { pos: [0, 60, -515] } };
    };
    const botes = [.45, 1.05, 1.6, 2.1, 2.6, 3.05, 3.5];
    return { nombre: 'pueblo', en: 12, dur: 7, tomas: PUEBLO, adelanto: .4, eco: { dura: 1.1, primero: .025, brillo: .55, vol: -10 }, guion: { dur: 7, donde,
      fuentes: { cama: cama('pueblo_cama'), balon: de('balon_piedra', { caida: .8 }), aire, rafaga: { ...aire, ref: 9, caida: 1, vol: niv('paso_golpe') + 1 }, alaI: ala, alaD: ala, farolI: de('farolillos'), farolD: de('farolillos'), poza: de('zambullida', { ancho: 6 }), plaf: { grupo: 'efectos', plana: true, vol: niv('zambullida') - 3, cola: .9 } },
      toques: [{ t: -.4, fuente: 'cama', toma: 'pueblo', bucle: bucle('pueblo_cama') }, ...botes.map((t, i) => ({ t, fuente: 'balon', toma: 'bote', azar: .3, clavado: i > 4 })), { t: 4.05, fuente: 'poza', toma: 'zambullida', vol: -17, vel: 1.5, dura: 1.2 },
        ...aleta(1.3, -7), ...aleta(3.1, -5), { t: 0, fuente: 'aire', toma: 'paso', bucle: bucle('paso'), entra: .4 }, { t: PASA + .1, fuente: 'rafaga', toma: 'rafaga', golpe: gol('paso_golpe'), clavado: true }, { t: 3.6, fuente: 'farolD', toma: 'farolillos', golpe: gol('farolillos'), vol: -3 }, { t: 4.8, fuente: 'farolI', toma: 'farolillos', golpe: gol('farolillos') },
        // la zambullida va en su sitio y, por debajo, sin sitio: su cola tapa el corte
        { t: CAE, fuente: 'poza', toma: 'zambullida', clavado: true }, { t: CAE, fuente: 'plaf', toma: 'zambullida' }] } };
  }

  // poza cuadrada en el origen, pradera y oveja en (9,1,6); tres cámaras fijas
  function cubos() {
    const CAMS = [{ pos: [15, 3, 24], target: [0, 4, 4] }, { pos: [6, 5, 20], target: [2, 5, 8] }, { pos: [3, 1.6, 16], target: [1, 1, 11] }], SALE = .5, POSA = 2.2, ROMPE = 8.4;
    const dragon = ruta([0, 0, -8, 0], [SALE, 0, 0, 0], [1.1, 0, 9, 3], [1.7, 0, 9, 7], [POSA, 0, 4, 10], [ROMPE, 0, 4, 10], [9, 0, -3, 10]), gotas = Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, r = 2 + 8 * ((i * .618) % 1); return { t: 1 + 1.7 * ((i * .382) % 1) ** 1.3, pos: [6 + Math.cos(a) * r, 3, 13 + Math.sin(a) * r], vol: -8 * ((i * .73) % 1) }; });
    const donde = (t) => { const c = dragon(t); return { camara: CAMS[t < 3 ? 0 : t < 6 ? 1 : 2], poza: { pos: [0, 0, 0] }, alaI: { pos: suma(c, -9, 2, 0) }, alaD: { pos: suma(c, 9, 2, 0) }, aire: { pos: c, vol: 1 - suave(POSA - .5, POSA, t) }, garra: { pos: [1, 1, 11] }, balon: { pos: [5, 1.5, 13] }, oveja: { pos: [9, 2, 6] }, suelo: { pos: [0, 0, 10] }, ...Object.fromEntries(gotas.map((g, i) => [`cubito${i % 8}`, { pos: gotas[t > 2 && i < 8 ? i + 8 : i % 8].pos }]).slice(0, 8)) }; };
    return { nombre: 'cubos', en: 19, dur: 9, tomas: CUBOS, eco: { dura: .35, primero: .02, brillo: .35, vol: -16, sueltos: 4 }, guion: { dur: 9, donde, cortes: [3, 6],
      fuentes: { cama: cama('cubos_cama'), poza: de('salida_agua', { ancho: 7 }), alaI: ala, alaD: ala, aire, garra: { ...de('garra'), ref: 6 }, balon: de('balon_cubo'), oveja: de('oveja'), suelo: de('suelo_roto', { ancho: 5 }), hueco: { grupo: 'efectos', plana: true, vol: niv('suelo_roto') - 5, cola: .7 }, ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`cubito${i}`, { ...de('cubitos'), ancho: 0 }])) },
      toques: [{ t: 0, fuente: 'cama', toma: 'cubos', bucle: bucle('cubos_cama') }, { t: SALE, fuente: 'poza', toma: 'salida', golpe: gol('salida_agua'), clavado: true, dura: 2.6 }, ...aleta(1.15, -2), ...aleta(1.9, -5), { t: SALE, fuente: 'aire', toma: 'paso', bucle: bucle('paso'), entra: .3, dura: 1.9 },
        ...gotas.map((g, i) => ({ t: g.t, fuente: `cubito${i % 8}`, toma: 'cubito', golpe: gol('cubitos'), vol: g.vol, azar: .6 })), { t: POSA, fuente: 'garra', toma: 'garraReal', golpe: gol('garra'), vol: -3 }, ...[[2.5, 0], [2.88, -5]].map(([t, vol]) => ({ t, fuente: 'balon', toma: 'boteCubo', golpe: gol('balon_cubo'), vol })),
        { t: 4.6, fuente: 'oveja', toma: 'oveja', golpe: gol('oveja'), clavado: true }, { t: 6.6, fuente: 'garra', toma: 'garraCubo', golpe: gol('garra', 1), clavado: true }, { t: 7.7, fuente: 'garra', toma: 'garraReal', golpe: gol('garra'), clavado: true },
        { t: ROMPE, fuente: 'suelo', toma: 'suelo', golpe: gol('suelo_roto'), clavado: true }, { t: ROMPE, fuente: 'hueco', toma: 'suelo', golpe: gol('suelo_roto') }] } };
  }

  // otra vez el valle: caída, el tiempo se para a 1,2 s, y muerde a 5,8 s
  function jojo() {
    const PARA = 1.2, MUERDE = 5.8, cabeza = (t) => { const q = Math.min(t, PARA) + Math.max(0, t - MUERDE); return [-30, 230 - 30 * q - 4.9 * q * q, -330]; };
    const donde = (t) => { const c = cabeza(t), g = suave(2.7, MUERDE, t) * Math.PI * 2 / 3 + .4, balon = suma(c, 0, -3, 0), quieto = t >= PARA && t < MUERDE; return { camara: { pos: suma(c, 14 * Math.sin(g), 1, 14 * Math.cos(g)), target: c }, balon: { pos: balon }, boca: { pos: c }, agua: { pos: [-18, c[1] - 10, -428], vol: quieto ? 0 : 1 }, pie: { pos: [-18, 3, -421], vol: quieto ? 0 : 1 } }; };
    const agua = { grupo: 'ambiente', ref: 42, caida: .9, ancho: 9, eco: .25, vol: niv('agua') - 3 }, corre = (fuente, i) => [{ t: 0, dura: PARA, sale: .008 }, { t: MUERDE, dura: .2 }].map((x) => ({ ...x, fuente, toma: `agua${i}`, bucle: D.agua.variantes[i - 1].bucle }));
    return { nombre: 'jojo', en: 28, dur: 7, tomas: JOJO, zona: 'cascada', adelanto: .12, guion: { dur: 7, donde,
      fuentes: { caida: cama('caida'), agua, pie: { ...agua, ref: 70, ancho: 14 }, balon: de('tinta', { ancho: 4, vol: 0 }), boca: de('mordisco', { vol: 0, eco: .8 }) },
      toques: [{ t: -.12, fuente: 'caida', toma: 'caida', bucle: bucle('caida'), dura: PARA + .12, sale: .008 }, { t: MUERDE, fuente: 'caida', toma: 'caida', bucle: bucle('caida'), dura: .2 }, ...corre('agua', 2), ...corre('pie', 1),
        { t: PARA, fuente: 'balon', toma: 'para', golpe: gol('tiempo_para'), vol: niv('tiempo_para'), clavado: true }, { t: PARA, fuente: 'balon', toma: 'tinta', vol: niv('tinta'), clavado: true }, { t: MUERDE, fuente: 'boca', toma: 'mordisco', golpe: gol('mordisco'), vol: niv('mordisco'), clavado: true }, { t: 6.25, fuente: 'boca', toma: 'pfff', vol: niv('pfff') }] } };
  }
}

/** Los del viaje de planos.js, que aún no tiene cubos: el pueblo y, justo después, la caída. */
export const delViaje = (D) => { const [pueblo, , jojo] = mundos(D); return [pueblo, { ...jojo, en: pueblo.en + pueblo.dur }]; };
