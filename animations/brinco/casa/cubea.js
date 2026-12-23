// Brinco y Ana de cubos: su misma malla, partida en cubitos de un doceavo de bloque. Cada uno va atado al hueso que más manda en él, así que se mueven con sus mismos gestos.
// Aparecen por orden, de la cabeza a la cola, según juego.ve.cubos: salta el cubo de lana, da una vuelta y se queda de color liso.
import { CUBEADO } from './cubos.wgsl.js';
import { creaMonton, giro } from './vivos.js';
import { HEBRAS } from './hebras.js';
import { CURVAS, NC } from '../brinco/mueve.js';

const H = 1 / 12;
/** Cubitos de la superficie: Float32Array de [x, y, z, hueso, r, g, b, orden] */
export function parte({ pos, color, hueso, orden, indices }, h = H) {
  const hay = new Map(), a = [0, 0, 0], n = indices.length;
  for (let t = 0; t < n; t += 3) {
    const [i, j, k] = [indices[t], indices[t + 1], indices[t + 2]], P = (v, c) => pos[v * 3 + c], largo = Math.max(...[[i, j], [j, k], [k, i]].map(([u, v]) => Math.hypot(P(u, 0) - P(v, 0), P(u, 1) - P(v, 1), P(u, 2) - P(v, 2)))), m = Math.max(1, Math.ceil(largo / (h * 0.45)));
    for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) {
      const w0 = u / m, w1 = v / m, w2 = 1 - w0 - w1; for (let c = 0; c < 3; c++) a[c] = P(i, c) * w0 + P(j, c) * w1 + P(k, c) * w2; const q = a.map((x) => Math.floor(x / h)), cl = (q[0] + 200) * 160000 + (q[1] + 200) * 400 + q[2] + 200, d = Math.hypot(...a.map((x, c) => x / h - q[c] - 0.5)), de = w0 > w1 && w0 > w2 ? i : w1 > w2 ? j : k;
      let e = hay.get(cl); if (!e) hay.set(cl, (e = { q, d: 9, r: 0, g: 0, b: 0, n: 0 })); if (d < e.d) { e.d = d; e.hueso = hueso[de]; e.orden = orden[de]; } const p = 1.05 - Math.min(1, d); for (const [c, l] of ['r', 'g', 'b'].entries()) e[l] += (color[i * 3 + c] * w0 + color[j * 3 + c] * w1 + color[k * 3 + c] * w2) * p; e.n += p;
    }
  }
  const s = new Float32Array(hay.size * 8); let o = 0; for (const e of hay.values()) { s.set([...e.q.map((x) => (x + 0.5) * h), e.hueso, e.r / e.n, e.g / e.n, e.b / e.n, e.orden], o); o += 8; } return s;
}

export async function creaCubea(k, juego, suelo, C, b) {
  const { G, L0, forma, grupo, bufer, capa, pinta } = k, d = parte(b.malla), n = d.length / 8, L = forma('r a s r', 3), g = grupo(L, [bufer(d, GPUBufferUsage.STORAGE), suelo.T.createView({ dimension: '2d-array' }), suelo.s, b.huesos.bufer]), code = CUBEADO(b.huesos.n, H * 1.03, C.calcita);
  const [p, pS, m] = await Promise.all([pinta(code, capa(L0, L), { n: 'Brinco de cubos', pro: 'si' }), pinta(code, capa(L0, L), { n: 'Brinco de cubos sombra', vs: 'vsDra', sin: 1, pro: 'si' }), creaMonton(k, suelo, 700)]);
  const { hilos } = b.mueve; let ant = null;
  return {
    n,
    prepara(f) {
      const cu = juego.ve.cubos ?? 1; f.boca = [cu, 0, 0, 0]; m.vacia(); if (cu <= 0) { ant = null; m.sube(); return; }
      // cuernos y cola: cubos a lo largo de sus curvas; los cuernos, en muelle
      const sitios = [];
      for (let c = 0; c < CURVAS; c++) {
        const cuerno = c < 2, orden = cuerno ? 0 : 0.92, ya = Math.min(1, Math.max(0, (cu - orden) * 14)); if (!ya) continue; const T = cuerno ? 34 : 9;
        for (let i = 0; i < T; i++) {
          const x = ((i + 0.5) / T) * (NC - 1), a = Math.floor(x), w = x - a, o = (c * NC + a) * 8, l = (j) => hilos[o + j] * (1 - w) + hilos[o + 8 + j] * w, P = [l(0), l(1), l(2)], S = [l(4), l(5), l(6)], D = [0, 1, 2].map((j) => hilos[o + 8 + j] - hilos[o + j]), dl = Math.hypot(...D) || 1, E = D.map((q) => q / dl), N = [E[1] * S[2] - E[2] * S[1], E[2] * S[0] - E[0] * S[2], E[0] * S[1] - E[1] * S[0]], R = cuerno ? l(3) * 0.95 : 0, an = i * 0.86 * (c ? -1 : 1);
          const q = P.map((v, j) => v + (S[j] * Math.cos(an) + N[j] * Math.sin(an)) * R), t = (cuerno ? 0.062 + 0.03 * (1 - i / T) : 0.075) * ya; sitios.push(q); m.pon(q, giro([0, 1, 0], juego.ve.giro), ant?.[sitios.length - 1] || q, [t, t, t], cuerno ? [0.62, 0.36, 0.115] : HEBRAS[(c + (i >> 2)) % 6], cuerno ? 0 : 1, C.calcita, C.calcita, { tinte: cuerno ? [0.85, 0.52, 0.17] : undefined });
        }
      }
      ant = sitios; m.yaCerca(); m.sube();
    },
    sombra(q, f) { q.setPipeline(pS); q.setBindGroup(1, g); q.draw(36, n); m.sombra(q, f); },
    opaco(q, f) { q.setPipeline(p); q.setBindGroup(1, g); q.draw(36, n); f.cuenta(n * 12); m.opaco(q, f); },
  };
}
