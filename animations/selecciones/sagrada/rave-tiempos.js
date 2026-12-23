// «Sagrada Ravemilia», el dominio de Álvaro: marcas en segundos DESDE QUE EMPIEZA LA RAVE (0 a 28). Las comparten el escenario (dominio.js), la gente y la mezcla.
// Va aparte de tiempos.js a propósito: si la rave se quita, no hay que tocar nada más.
export const R = { moto: 0, basta: 1.95, senal: 3, llama: 3.9, esfera: 6, nombre: 6.9, decora: 8.5, alex: 12.5, resto: 16, mati: 20, dj: 22, drop: 23.5, pavo: 25.5, tiron: 26.3, rompe: 26.55, balon: 27.1, dur: 28 };
// 144 pulsos por minuto, uno por año de obra. El primer bombo cae en `decora`; el estribillo (`drop`) es el pulso 36, justo en compás
export const BPM = 144, PULSO = 60 / BPM, golpe = (n) => R.decora + n * PULSO;
// b: pulsos desde el primer bombo · k: fuerza del bombo 0–1 (se apaga entre golpes) · suena: hay techno (no antes del primer bombo, ni con Mati en la puerta, ni sin corriente)
export function pulso(u) { const b = (u - R.decora) / PULSO, suena = u >= R.decora && u < R.tiron && !(u >= R.mati && u < R.dj), f = b - Math.floor(b); return { b, suena, k: suena ? Math.exp(-f * 4.2) : 0 }; }
// Cuándo sale cada cosa del decorado (para que la gente no se ponga antes de tiempo)
export const SALE = { filas: [0, 1, 2, 3].map(golpe), tubos: [4, 5, 6].map(golpe), laseres: golpe(4), banderas: golpe(7) };
// Sitios, en metros de la basílica (los mismos ejes que tiempos.js). Se mira casi siempre desde la puerta (+Z) hacia el altar
export const RAVE = {
  centro: [0, 0, 30],                                                   // donde frena la moto y de donde sale la esfera
  escena: { x: [-6.4, 6.4], z: [13.4, 20.4], y: 1.2 },                    // tarima delante de la torre
  torre: { pos: [0, 1.2, 15], caja: 1.75, filas: [4, 4, 3, 2] },          // altavoces; la cara de delante está en z=15,9
  cima: [0, 8.2, 15],                                                   // Álvaro, de pie encima
  mesa: { pos: [0, 1.2, 18.4], alto: 1.02 },                              // mesa del DJ, gira sobre este punto; quien pincha va en z=17,5 mirando a +Z
  pista: { x: [-6.2, 6.2], z: [21.6, 39] },                               // público. Entre columnas (x=±7,5; z=22,5, 30, 37,5 y 45) también cabe
  jacuzzi: [0, 0, 28],                                                  // dónde aterriza Alex; dejad libres 2,6 m alrededor
  puerta: { pos: [0, 0, 48], w: 5.2, h: 6.4, mati: [0, 0, 45.6] },         // la de la Gloria: se abre con luz de JoJo y Mati posa ahí, mirando a −Z
  pavo: [2.3, 0, 31.5], cable: [[-4.4, 1.0, 16], [2.05, .42, 31.7]],      // el capataz con el enchufe; el cable cruza la pista por el suelo
};
