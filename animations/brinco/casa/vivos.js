// Lo que se mueve: la carretera de lana, la boca del túnel y la puerta. Todo son cubos sueltos y todo sale del segundo y de dónde está Brinco: se puede saltar a cualquier instante.
import { SUELTOS } from './cubos.wgsl.js';
import { ANCHO, BOCA, FIN, camino } from './camino.js';
import { HEBRAS } from './hebras.js';

export const TOPE = 2600, NUM = 24;
const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const azar = (a, b = 0, c = 0) => { let q = Math.imul(a + 71, 374761393) ^ Math.imul(b + 13, 668265263) ^ Math.imul(c + 5, 2147483647); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
const eje = (a, b, c) => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
export const giro = ([a, b, c], w) => { const s = Math.sin(w / 2); return [a * s, b * s, c * s, Math.cos(w / 2)]; };

/** Montón de cubos sueltos: pon() los apunta en cada fotograma y se pintan todos de una vez */
export async function creaMonton(k, { T, s }, tope = TOPE) {
  const { G, L0, forma, grupo, bufer, capa, pinta } = k, L = forma('r a s', 3), d = new Float32Array(tope * NUM), b = bufer(d, GPUBufferUsage.STORAGE), g = grupo(L, [b, T.createView({ dimension: '2d-array' }), s]);
  const [p, pS] = await Promise.all([pinta(SUELTOS, capa(L0, L), { n: 'cubos sueltos', pro: 'si' }), pinta(SUELTOS, capa(L0, L), { n: 'cubos sueltos sombra', vs: 'vsDra', sin: 1, pro: 'si' })]); let n = 0, cerca = 0;
  return {
    vacia() { n = 0; cerca = 0; }, yaCerca() { cerca = n; },
    pon(p1, q, p0, t, lana, cuanta, arr, lad = arr, { luz = 0, tinte = [1, 1, 1], trozo = 0 } = {}) { if (n < tope) d.set([...p1, arr, ...q, ...p0, lad, ...t, luz, ...lana, cuanta, ...tinte, trozo], n++ * NUM); },
    sube() { G.queue.writeBuffer(b, 0, d, 0, n * NUM); },
    sombra(q) { if (cerca) { q.setPipeline(pS); q.setBindGroup(1, g); q.draw(36, cerca); } },
    opaco(q, f) { if (n) { q.setPipeline(p); q.setBindGroup(1, g); q.draw(36, n); f.cuenta(n * 12); } },
  };
}

export async function creaVivos(k, juego, suelo, C) {
  const m = await creaMonton(k, suelo), UNO = [1, 1, 1], RECTO = [0, 0, 0, 1]; let zAnt = null, abierta = null;
  juego.oye?.((a) => { if (a.que === 'puerta' && a.tramo === 'casa') abierta = -1; if (a.que === 'entra') abierta = null; });
  // un bloque de la carretera con Brinco en z = b: dónde está, cómo está girado y cuánto abulta
  const loseta = (i, z, zB, caido) => {
    const [cx, y] = camino(z + 0.5), a = azar(i, z), llega = suave(34 + a * 7, 20 + a * 7, z - zB), va = Math.max(0, (zB - z - 5 - a * 3) * 0.13, caido - a * 0.5 - (FIN - z) * 0.012), k1 = 1 - llega, e = eje(a - 0.5, azar(i, z, 1) - 0.5, azar(i, z, 2) - 0.5);
    return { p: [cx + i + (azar(i, z, 3) - 0.5) * k1 * 26 + (azar(i, z, 4) - 0.5) * va * 5, y - 0.5 + k1 * (6 + a * 10) - va * va * 14 + 0.05 * Math.sin(z * 0.9 + i), z + 0.5 + k1 * 12], q: k1 + va < 1e-4 ? RECTO : giro(e, k1 * 5 + va * 6), t: Math.max(0.001, suave(0, 0.35, llega)) * (1 - suave(1.1, 2, va)) };
  };
  // el dibujo del punto: cenefas de rombos, picos y rayas sobre lana cruda, un color por cenefa
  const CRUDA = [0.86, 0.78, 0.62], CENEFA = ['3210123', '1111111', '0101010', '0010100', '0111110', '1101011', '0111110', '0010100', '0101010', '1111111'];
  const punto = (i, z) => { const j = z - BOCA[2] + 6, n = Math.floor(j / 10), f = CENEFA[((j % 10) + 10) % 10][i + ANCHO]; return f === '0' ? CRUDA : HEBRAS[(n * 2 + (f === '1' ? 0 : +f) + 6) % 6]; };
  const TAPAS = [[C.hierba, C['hierba-lado']], [C.tabla, C.tabla], [C.ladrillo, C.ladrillo], [C.piedra, C.piedra]];
  return {
    prepara(f) {
      const ve = juego.ve, zB = ve.pos[2], z0 = ve.posAnt?.[2] ?? zAnt ?? zB; zAnt = zB; m.vacia();
      const enAire = Math.max(0, camino(zB)[1] - ve.pos[1] - 2.2) * 0.22, antes = Math.max(0, camino(z0)[1] - (ve.posAnt?.[1] ?? ve.pos[1]) - 2.2) * 0.22;
      // la carretera: franjas de lana que, hacia el final, ya son hierba, tabla y piedra
      for (let z = BOCA[2] - 6; z < FIN; z++) { if (z - zB > 42) break; for (let i = -ANCHO; i <= ANCHO; i++) { const a = loseta(i, z, zB, enAire); if (a.t < 0.01 || a.p[1] < -60) continue; const b = loseta(i, z, z0, antes), u = (z - BOCA[2]) / (FIN - BOCA[2]), lana = 1 - suave(0.42, 0.95, u + (azar(i, z, 6) - 0.5) * 0.35), [x, y] = TAPAS[Math.floor(azar(Math.floor((i + 9) / 2), Math.floor(z / 3), 7) * 3.99)]; m.pon(a.p, a.q, b.p, [a.t, a.t, a.t], punto(i, z), lana, x, y, { tinte: x === C.hierba ? [0.80, 0.80, 0.62] : UNO }); } }
      // la boca del túnel: aros de cubos de punto que se deshacen cuando Brinco ya está lejos, y al fondo la espiral de luz
      const ido = Math.max(0, (zB - BOCA[2] - 26) / 22);
      if (ido < 2.4) for (let j = 0; j < 4; j++) for (let i = 0; i < 40; i++) { const a = azar(i, j, 8), w = (i / 40) * 6.2832 + j * 0.08, r = 7.2 + j * 0.35 + 0.12 * Math.sin(f.t * 1.4 + i), va = Math.max(0, ido - a * 0.9), R = r + va * va * 16; m.pon([BOCA[0] + Math.cos(w) * R, BOCA[1] + Math.sin(w) * R - va * va * 10, BOCA[2] - j * 1.1 - va * 6], giro([0, 0, 1], w + va * 4), [BOCA[0] + Math.cos(w) * R, BOCA[1] + Math.sin(w) * R - va * va * 10, BOCA[2] - j * 1.1 - va * 6], [1.15, 1.15, 1.15].map((x) => x * (1 - suave(0.9, 1.5, va))), HEBRAS[(i >> 1) % 6 | 0], 1, C.punto); }
      if (ido < 1.4) for (let j = 0; j < 7; j++) for (let i = 0, nn = 6 + j * 6; i < nn; i++) { const w = (i / nn) * 6.2832 - f.t * 0.9 + j * 0.5, r = 0.6 + j, e = 1 - suave(0.3, 1.3, ido + azar(i, j, 9) * 0.4), p = [BOCA[0] + Math.cos(w) * r, BOCA[1] + Math.sin(w) * r, BOCA[2] - 5 - (7 - j) * 0.9]; m.pon(p, giro([0, 0, 1], w), p, [1.02 * e, 1.02 * e, 1.02 * e], HEBRAS[(i * 6 / nn + j) % 6 | 0], 1, C.punto, C.punto, { luz: 1.6 }); }
      m.yaCerca();
      // la puerta, con la luz de dentro
      if (abierta === -1) abierta = f.t; const t = abierta === null ? 0 : Math.max(0, f.t - abierta), ab = suave(0.25, 1.2, t) * 1.75 + 0.05 * Math.sin(t * 7) * Math.exp(-t * 1.5) * (t > 1.2 ? 1 : 0), listo = suave(2.6, 2.9, f.t);
      if (listo) for (let y = 0; y < 2; y++) { const q = giro([0, 1, 0], ab), c = Math.cos(ab), s1 = Math.sin(ab), p = [4 + 0.5 * c + 0.094 * s1, y + 0.5, 0.094 * c - 0.5 * s1 + (1 - c) * 0]; m.pon(p, q, p, [listo, 1, 0.1875], HEBRAS[1], 0, C['puerta-' + (y ? 'arriba' : 'abajo')], C['puerta-' + (y ? 'arriba' : 'abajo')]); }
      if (ab > 0.02) { const l = suave(0, 0.6, ab); m.pon([4.5, 1, 0.9], RECTO, [4.5, 1, 0.9], [1, 2, 0.05], HEBRAS[1], 0, C.calcita, C.calcita, { luz: 7 * l, tinte: [1, 0.72, 0.36] }); }
      m.sube();
    },
    sombra: m.sombra, opaco: m.opaco,
  };
}
