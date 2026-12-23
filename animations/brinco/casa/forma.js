// Con qué choca la partida en la llegada: la carretera, el terreno en rampas y los bloques de la casa. Solo números.
import { bloques, de, paleta } from './casa.js';
import { alto } from './terreno.js';
import { cajas as cajasDe, hoja } from './modelos.js';
import { ANCHO, BOCA, FIN, camino } from './camino.js';

const SIN = /^(short_grass|tall_grass|fern|.*_carpet|.*banner|.*torch|lantern|.*lantern|cave_vines|spore_blossom|wildflowers|potted_.*|.*_door|candle.*|sea_pickle|firefly_bush|cornflower|dandelion|blue_orchid|poppy|oxeye_daisy|allium|crimson_fungus)/;
const cols = new Map(), macizos = new Set(), sueltas = [], cl = (x, z) => (x + 512) * 1024 + z + 512, c3 = (x, y, z) => (y + 64) * 1048576 + cl(x, z);
for (let b = Uint8Array.from(atob(bloques), (c) => c.charCodeAt(0)), i = 0; i < b.length; i += 4) {
  const x = b[i] + de[0], y = b[i + 1] + de[1], z = b[i + 2] + de[2], e = paleta[b[i + 3]]; if (SIN.test(e) || hoja(e) || y <= alto(x, z)) continue;
  for (const q of cajasDe(e)) {
    if (!q.c) continue; const [a, b1, c, d, f, g] = q.c.map((v) => v / 16), k = cl(x, z); if (!cols.has(k)) cols.set(k, []); cols.get(k).push([x + a, z + c, x + d, z + g, y + f]);
    if (a === 0 && b1 === 0 && c === 0 && d === 1 && f === 1 && g === 1) macizos.add(c3(x, y, z)); else if (f - b1 > 0.55) sueltas.push({ min: [x + a, y + b1, z + c], max: [x + d, y + f, z + g] });
  }
}
// los bloques enteros, juntos en cajas grandes: se crece a lo ancho, a lo hondo y a lo alto
const juntas = []; {
  const quedan = [...macizos].sort((a, b) => a - b), libre = (x, y, z) => macizos.has(c3(x, y, z)), saca = (k) => { const y = Math.floor(k / 1048576) - 64, r = k % 1048576; return [Math.floor(r / 1024) - 512, y, (r % 1024) - 512]; };
  for (const k of quedan) {
    if (!macizos.has(k)) continue; const [x, y, z] = saca(k); let X = x, Y = y, Z = z; while (libre(X + 1, y, z)) X++;
    const fila = (y1, z1) => { for (let i = x; i <= X; i++) if (!libre(i, y1, z1)) return false; return true; }; while (fila(y, Z + 1)) Z++; const piso = (y1) => { for (let j = z; j <= Z; j++) if (!fila(y1, j)) return false; return true; }; while (piso(Y + 1)) Y++;
    for (let a = x; a <= X; a++) for (let b = y; b <= Y; b++) for (let c = z; c <= Z; c++) macizos.delete(c3(a, b, c)); juntas.push({ min: [x, y, z], max: [X + 1, Y + 1, Z + 1] });
  }
}
const llano = (x, z) => { const i = Math.floor(x - 0.5), j = Math.floor(z - 0.5), u = x - 0.5 - i, v = z - 0.5 - j; return 1 + (alto(i, j) * (1 - u) + alto(i + 1, j) * u) * (1 - v) + (alto(i, j + 1) * (1 - u) + alto(i + 1, j + 1) * u) * v; };
const [nx, ny] = camino(BOCA[2] + 3);

export const forma = {
  id: 'casa',
  nace: { pos: [nx, ny, BOCA[2] + 3], giro: 0 },
  suelo(x, z, y) {
    const tope = y + 0.6; let s = llano(x, z); if (s > tope) s = Math.min(s, tope);
    if (z >= BOCA[2] - 6 && z <= FIN) { const [cx, a] = camino(z); if (Math.abs(x - cx - 0.5) <= ANCHO + 0.5 && a <= tope && a > s) s = a; }
    for (const c of cols.get(cl(Math.floor(x), Math.floor(z))) || []) if (c[4] <= tope && c[4] > s && x >= c[0] && x <= c[2] && z >= c[1] && z <= c[3]) s = c[4];
    return s;
  },
  cajas: [...juntas, ...sueltas],
  madejas: [],
  puerta: { pos: [4.5, 0, -0.9], radio: 1.3 },
  vacio: -30.5,      // el agua del lago
  cubos: [BOCA[2] + 9, BOCA[2] + 40],      // entre qué z pasa juego.ve.cubos de 0 a 1
};
