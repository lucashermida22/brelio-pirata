// Los segundos del chat, en un solo sitio: los leen el dibujo y el sonido. Son los de la escena «grupo» de guion.json. Con grupo(lienzo, { marcas }) se cambia cualquiera.
export const MARCAS = {
  arenita: 1,                                      // sale ARENITA TONTOS DE LOS COJONES
  va: [['mati', 4.7], ['pol', 5.4], ['ana', 6.1], ['lucas', 6.8], ['alex', 7.5]],
  duda: 7.9, foto: 8.9,                            // Álvaro escribe, y llega la foto de ver una sola vez
  abre: 11, cierra: 14,                            // el dedo la toca (abierta del todo de 11,4 a 13,7)
  voy: 14.3,
  jordi: [15.9, 17.6],                             // «Jordi está escribiendo…», y para sin mandar nada
  salto: 18,                                       // el reloj pasa de 21:07 a 21:52
  boton: 19.2, pulsa: 21, fin: 21.9,               // LLAMAR A TODOS: sube, el dedo pulsa y la cámara entra en la pantalla
};
/** El mismo chat cuando ya ha acabado todo: se pinta con pinta(FINAL + segundo) */
export const FINAL = 100, MARCAS_FINAL = { sale: 0.2, visto: 2.9, bloquea: 4.7, fin: 5.3 };
const ESCRIBE = 0.95;
/** Desde cuándo sale «escribiendo…» de quien contesta en ese segundo */
export const escribe = (llega, m) => Math.max(m.arenita + 0.9, llega - ESCRIBE);
/** Para el sonido: [segundo, qué suena] */
export const golpes = (m = MARCAS) => [[m.arenita, 'sale el mensaje'], ...m.va.map(([q, t]) => [t, `va, ${q}`]), [m.foto, 'llega la foto'], [m.abre, 'toca la foto y se abre'], [m.cierra, 'se cierra'], [m.voy, 'voy'], [m.salto, 'salta el reloj'], [m.boton, 'sube LLAMAR'], [m.pulsa, 'pulsa LLAMAR']];
