// «Sagrada Ravemilia», el dominio de Álvaro: marcas en segundos DESDE QUE EMPIEZA LA RAVE (0 a 28). Las comparten el escenario (dominio.js), la gente y la mezcla.
// Va aparte de tiempos.js a propósito: si la rave se quita, no hay que tocar nada más.
export const R = { moto: 0, basta: 1.95, senal: 3, llama: 3.9, esfera: 6, nombre: 6.9, decora: 8.5, alex: 11.833, resto: 15.167, mati: 20.167, dj: 21.833, drop: 23.5, pavo: 25.5, tiron: 26.3, rompe: 26.55, balon: 27.1, dur: 28 };
// 144 pulsos por minuto, uno por año de obra. El primer bombo cae en `decora`; el estribillo (`drop`) es el pulso 36, justo en compás
export const BPM = 144, PULSO = 60 / BPM, golpe = (n) => R.decora + n * PULSO;
// b: pulsos desde el primer bombo · k: fuerza del bombo 0–1 (se apaga entre golpes) · suena: hay techno (no antes del primer bombo, ni con Mati en la puerta, ni sin corriente)
export function pulso(u) { const b = (u - R.decora) / PULSO, suena = u >= R.decora && u < R.tiron && !(u >= R.mati && u < R.dj), f = b - Math.floor(b); return { b, suena, k: suena ? Math.exp(-f * 4.2) : 0 }; }
// Cuándo sale cada cosa del decorado (para que la gente no se ponga antes de tiempo)
export const SALE = { filas: [0, 1, 2, 3].map(golpe), tubos: [4, 5, 6].map(golpe), laseres: golpe(4), banderas: golpe(7) };
// Sitios, en metros de la basílica (los mismos ejes que tiempos.js). Se mira casi siempre desde la puerta (+Z) hacia el altar
export const RAVE = {
  centro: [0, 0, 28],                                                   // donde frena la moto y de donde sale la esfera
  tarima: { x: [-6.6, 6.6], z: [9.6, 17], y: 1.2 },                      // de aquí sale todo; sube la primera
  torre: { pos: [0, 1.2, 12], caja: [2.2, 2, 2.2], filas: [4, 4, 3, 2] }, // altavoces: ancho, alto y fondo de cada caja; la cara de delante está en z=13,1
  cima: [0, 9.2, 12],                                                   // Álvaro, de pie encima
  mesa: [0, 1.2, 15.6],                                                 // mesa de Gaudí (la pone la gente)
  pista: { x: [-9, 9], z: [17.4, 34], claro: [0, 0, 25, 3] },             // público, con un claro de 3 m para el jacuzzi. Columnas en x=±7,5 y z=22,5, 30, 37,5 y 45 (radio 0,8)
  puerta: [11, 0, 27],                                                  // puerta de Mati, mirando a −X (la pone la gente)
  pavo: [2.3, 0, 36.2], cable: [[-4.9, 1.1, 13.4], [2.0, .42, 36.4]],     // el capataz con el enchufe, detrás del público; el cable va por el suelo, por x≈−9,4
};
