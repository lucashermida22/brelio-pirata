// El prado, en números: suelo, muros, casetas, almiares, madejas y el cencerro. Va de z = 0 a z = 350; el barranco solo se salva con el muelle.
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const LARGO = 350, BARRANCO = [205, 215], ANCHO = 26;
export const camino = (z) => 13 * Math.sin(z / 46) * suave(0, 40, z) * (1 - suave(300, 335, z)) + 5 * Math.sin(z / 19 + 1) * suave(20, 60, z) * (1 - suave(290, 330, z));
export function alto(x, z) {
  const l = Math.abs(x - camino(z)), lejos = suave(9, 46, l), h = 3.2 * Math.sin(z / 37 + 0.6) + 1.6 * Math.sin(z / 17) + 9 * suave(230, 330, z);
  const loma = lejos * (9 + 6 * Math.sin(x / 21 + z / 33) + 4 * Math.sin(z / 14 - x / 18)) + 26 * suave(40, 100, l), bulto = 0.35 * Math.sin(x / 3.1 + 1) * Math.sin(z / 3.7) * suave(3, 9, l);
  const borde = 1.2 * Math.sin(x / 5) + 0.7 * Math.sin(x / 2.3), corte = suave(BARRANCO[0] - 0.7 + borde * 0.3, BARRANCO[0] + 0.7 + borde * 0.3, z) * (1 - suave(BARRANCO[1] - 0.7 + borde * 0.3, BARRANCO[1] + 0.7 + borde * 0.3, z));
  const atras = 22 * suave(-14, -40, z) + 40 * suave(LARGO + 12, LARGO + 60, z);
  return h + loma + bulto + atras - corte * (34 + h + loma);
}
const en = (z, lado = 0) => [camino(z) + lado, z], muros = [], casetas = [], almiares = [], cajas = [], madejas = [];
// muros de piedra: cruzan el camino (se saltan) o lo acompañan
const muro = (z, a, b, h) => { for (let l = a; l < b; l += 2) { const x = camino(z) + l + 1, y = alto(x, z); muros.push({ pos: [x, y, z], tam: [2.02, h, 0.9] }); cajas.push({ min: [x - 1.01, y - 2, z - 0.45], max: [x + 1.01, y + h, z + 0.45] }); } };
const hilera = (z0, z1, lado, h) => { for (let z = z0; z < z1; z += 2) { const x = camino(z + 1) + lado, y = alto(x, z + 1); muros.push({ pos: [x, y, z + 1], tam: [0.9, h, 2.3] }); cajas.push({ min: [x - 0.45, y - 2, z - 0.1], max: [x + 0.45, y + h, z + 2.1] }); } };
muro(62, -9, 9, 1); muro(108, -9, 9, 1); muro(150, -10, 10, 2.6); muro(262, -9, 9, 1.2); hilera(20, 58, -7.5, 1.1); hilera(70, 100, 8, 1.1); hilera(120, 146, -8, 1.1); hilera(232, 258, 8, 1.1);
for (const [z, l, g] of [[40, 13, 0.3], [92, -14, -0.4], [176, 13, 0.2], [246, -13, 0.5]]) { const [x] = en(z, l), y = alto(x, z); casetas.push({ pos: [x, y, z], giro: g, tam: [5, 3, 4.2] }); cajas.push({ min: [x - 2.5, y - 2, z - 2.1], max: [x + 2.5, y + 3, z + 2.1] }); }
for (const [z, l] of [[30, -4.5], [84, 4.5], [132, -3], [168, -5], [188, 5], [228, -4], [280, 4.5]]) { const [x] = en(z, l), y = alto(x, z); almiares.push({ pos: [x, y, z], radio: 1.5, alto: 3 }); cajas.push({ min: [x - 1.1, y - 2, z - 1.1], max: [x + 1.1, y + 2.2, z + 1.1] }); }
// madejas: filas en el suelo, arcos sobre los muros y sobre el barranco
const fila = (z0, n, paso, lado, color) => { for (let i = 0; i < n; i++) { const [x, z] = en(z0 + i * paso, lado); madejas.push({ pos: [x, alto(x, z) + 1.1, z], color }); } };
const arco = (z0, z1, n, h, color) => { const a = alto(camino(z0), z0), b = alto(camino(z1), z1); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, z = z0 + (z1 - z0) * k; madejas.push({ pos: [camino(z), a + (b - a) * k + 1.1 + 4 * h * k * (1 - k), z], color }); } };
fila(16, 5, 4, 0, 0); arco(58, 66, 3, 1.3, 1); fila(74, 5, 4, -2, 2); arco(104, 112, 3, 1.3, 1); arco(145, 155, 4, 4.5, 3); fila(164, 4, 4, 2, 4); arco(203, 217, 5, 5.2, 5); fila(236, 5, 4, -1, 2); arco(258, 266, 3, 1.4, 0); fila(284, 5, 5, 0, 4);
export const cencerro = { pos: [0, alto(0, 334), 334], radio: 5, largo: 13 };
cajas.push({ min: [-6.6, -5, 331], max: [-4.4, 40, 350] }, { min: [4.4, -5, 331], max: [6.6, 40, 350] });
export const partes = { muros, casetas, almiares };
export const forma = {
  id: 'prado', nace: { pos: [0, alto(0, 4), 4], giro: 0 }, suelo: alto, cajas, madejas, vacio: -24,
  puerta: { pos: [0, alto(0, 338) + 1, 338], radio: 3 },
};
