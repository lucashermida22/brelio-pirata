// Con qué choca la partida en la llegada: la carretera, el terreno en rampas y los bloques de la casa. Solo números.
import { bloques, de, paleta } from './casa.js';
import { alto } from './terreno.js';
import { cajas as cajasDe, hoja } from './modelos.js';
import { ANCHO, BOCA, FIN, camino } from './camino.js';

const tapan = new Set();      // todo lo que no deja ver: también hojas y cristales
const SIN = /^(short_grass|tall_grass|fern|.*_carpet|.*banner|.*torch|lantern|.*lantern|cave_vines|spore_blossom|wildflowers|potted_.*|.*_door|candle.*|sea_pickle|firefly_bush|cornflower|dandelion|blue_orchid|poppy|oxeye_daisy|allium|crimson_fungus)/;
const cols = new Map(), macizos = new Set(), sueltas = [], cl = (x, z) => (x + 512) * 1024 + z + 512, c3 = (x, y, z) => (y + 64) * 1048576 + cl(x, z);
for (let b = Uint8Array.from(atob(bloques), (c) => c.charCodeAt(0)), i = 0; i < b.length; i += 4) {
  const x = b[i] + de[0], y = b[i + 1] + de[1], z = b[i + 2] + de[2], e = paleta[b[i + 3]]; if (!SIN.test(e)) tapan.add(c3(x, y, z)); if (SIN.test(e) || hoja(e) || y <= alto(x, z)) continue;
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
const tapa = (x, y, z) => { const i = Math.floor(x), j = Math.floor(z); return y < alto(i, j) + 1 || tapan.has(c3(i, Math.floor(y), j)); };
const M = 0.28, LADOS = [[0, 0, 0], [M, 0, 0], [-M, 0, 0], [0, M, 0], [0, -M, 0], [0, 0, M], [0, 0, -M]];
/** Cuántos metros se puede ir de a hacia d (unitario) sin que nada tape, hasta l */
const libre = (a, d, l) => { for (let r = 0.5; r <= l; r += 0.2) if (LADOS.some((o) => tapa(...a.map((v, i) => v + d[i] * r + o[i])))) return Math.max(0.4, r - 0.3); return l; };
/** La cámara, sin meterse en las paredes: const d = creaDespeja();  pos = d(ojo, pos, dt)   ojo: a qué se mira, a la altura del lomo. Si algo tapa, primero sube y, si no basta, se acerca */
export function creaDespeja() {
  let sube = 0, cerca = 1;
  return (ojo, pos, dt = 1 / 60) => {
    const v = pos.map((x, i) => x - ojo[i]), l = Math.hypot(...v), h = Math.hypot(v[0], v[2]) || 1e-3, a0 = Math.atan2(v[1], h), dir = (a) => [(v[0] / h) * Math.cos(a), Math.sin(a), (v[2] / h) * Math.cos(a)];
    let mejor = [0, 0]; for (const a of [0, 0.25, 0.5, 0.75, 1]) { const q = Math.min(1.35, a0 + a), r = libre(ojo, dir(q), l) / l; if (r > mejor[1] + 0.12) mejor = [q - a0, r]; if (r > 0.92) break; }
    sube += (mejor[0] - sube) * (1 - Math.exp(-dt / (mejor[0] > sube ? 0.16 : 0.5))); const d = dir(Math.min(1.35, a0 + sube)), r = libre(ojo, d, l) / l; cerca = r < cerca ? cerca + (r - cerca) * (1 - Math.exp(-dt / 0.05)) : cerca + (r - cerca) * (1 - Math.exp(-dt / 0.45));
    return ojo.map((x, i) => x + d[i] * l * Math.min(cerca, r + 0.02));
  };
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
  final: { pos: [7.4, 2.3, -7.2], target: [4.3, 1.15, -0.6], fov: 42 },      // al llamar a la puerta, la cámara se va aquí en 0,9 s y ve cómo se abre
  vacio: -30.5,      // el agua del lago
  cubos: [BOCA[2] + 9, BOCA[2] + 40],      // entre qué z pasa juego.ve.cubos de 0 a 1
};
