// Marcas de «sagrada» / «gaudi», en segundos. Las comparten la imagen (sagrada.js y sus piezas) y la mezcla (tools/sagrada_sonido.py): si cambia una, hay que rehacer la mezcla.
// Cada trozo es [marca, lo que dura]; de ahí salen las marcas T. Con RAVE en false desaparece entera la rave de Álvaro y todo lo demás se adelanta solo.
export const RAVE = true;
const rave = [['basta', 3], ['mudra', 3], ['esfera', 2.5], ['dominio', 10 / 3], ['jacuzzi', 10 / 3], ['fiesta', 5], ['visita', 5 / 3], ['drop', 11 / 3], ['enchufe', 2.5]];      // 28 s a 144 pulsos por minuto desde `dominio`: cada corte cae en compás
const TROZOS = [['chut', 1.6], ['golpeo', 1.8], ['vuelo', 2.6], ['ciudad', 4.2], ['pam', 2.8], ['obra', 5], ['saco', 4], ['alex', 3.4],
  ['mati', 1.78], ['posa', 2.72], ['sepia', 3],                                                                                        // Mati, primera vez (jojo.js)
  ['alvaro', 3.2], ['ana', 3.4], ['lucas', 2.6], ['multa', 2], ['silencio', 5.5], ['suelo', 4], ['piedra', 4], ['manos', 4.5], ['reza', 5], ['puerta', 4.6], ['claxon', 1.2], ['choques', 3.2], ['cemento', 2.6], ['flotador', 2.8],
  ...(RAVE ? rave : []),                                                                                                           // Álvaro (dominio.js) y la fiesta (rave.js)
  ['tira', 6], ['para', 3], ['poses', 2.67], ['stand', 4.44], ['zawarudo', 2.39], ['punos', 4.5], ['listo', 4],                       // tira y afloja y Mati, segunda vez (jojo.js)
  ['crac', .8], ['pinball', 4], ['boton', 1.6], ['despega', 4.4], ['cae', 1.6], ['aterriza', 2.4], ['chilena', 1.6], ['gol', 2], ['anulado', 2.4], ['cartel', 3]];
export const T = {}; { let t = 0; for (const [k, d] of TROZOS) { T[k] = +t.toFixed(3); t += d; } T.dur = +t.toFixed(3); }
// Sitios comunes, en metros de la basílica: suelo en y=0, centro del crucero en el origen, +Z hacia la fachada de la Gloria (calle Mallorca), +X hacia la del Nacimiento
export const SITIO = { hueco: [0, 24, 50.2], balon: .11, andamio: { y: 22.8, z: [50.6, 54.2], x: [-9, 9] }, puerta: [0, 0, 48], nave: { x: 22.5, z: [8, 45], alto: 45 }, estanque: [82, -.4, 6], moto: [30, 0, 44] };
