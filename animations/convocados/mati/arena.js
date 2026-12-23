// La arena que llama a Mati: viene volando con su carta dentro, la caza al vuelo y ya no la suelta. Va por donde va la carta, el nudo «Carta» del esqueleto.
//   const a = arena((t) => [x, y, z]);  a.pon(s, sP, t, tP) rellena a.datos: por grano, dónde está y cuánto mide, y dónde estaba y su tono. s, segundos de la acción; t, de pantalla: el remolino no se para en las pausas
// Cada grano sale solo de sí mismo y del segundo, sin memoria: se puede saltar a cualquier momento.
import * as A from './acto.js';
export const GRANOS = 5200, NUBES = 90, TODO = GRANOS + NUBES;      // las nubes van al final: la polvareda que da cuerpo a los granos
const { suave, pinza, azar, MARCA, PLANO } = A, FPS = 60, TAU = Math.PI * 2;
const CORTES = [0, PLANO.careta, PLANO.stand], desde = (s) => CORTES.findLast((c) => s >= c) ?? 0;

export function arena(sitio) {
  const n = Math.round(A.DURA * FPS), via = new Float32Array((n + 1) * 3); for (let i = 0; i <= n; i++) via.set(sitio(Math.min(i / FPS, A.DURA - 1e-3)), i * 3);
  // antes de empezar ya venía: se alarga el camino hacia atrás con la misma marcha
  const donde = (t, o) => { const x = t * FPS, i = Math.max(0, Math.min(n - 1, Math.floor(x))), k = x - i; for (let q = 0; q < 3; q++) o[q] = via[i * 3 + q] + (via[i * 3 + 3 + q] - via[i * 3 + q]) * (x < 0 ? x * 1.6 : k); return o; };
  const R = new Float32Array(TODO * 8); for (let i = 0; i < R.length; i++) R[i] = azar(i + 1);
  const datos = new Float32Array(TODO * 8), ya = new Float32Array(TODO * 4), c = [0, 0, 0]; let ultimo = NaN;

  function coloca(s, t, fuera) {
    const corte = desde(s), llega = suave(MARCA.caza, MARCA.caza + .30, s), pie = s >= PLANO.stand ? suave(PLANO.stand, 6.3, s) : 0, tira = s - MARCA.caza;
    for (let i = 0; i < TODO; i++) {
      const b = i * 8, a0 = R[b], a1 = R[b + 1], a2 = R[b + 2], a3 = R[b + 3], a4 = R[b + 4], a5 = R[b + 5], nube = i >= GRANOS, o = i * 4;
      let x, y, z, m = nube ? .035 + .05 * a4 : .0022 + .0042 * a4 * a4, luz = 0;
      if (a5 < .16 && tira > 0 && tira < 1.1 && !nube) {      // lo que se escapa al cazarla: sale de la mano y cae
        donde(MARCA.caza, c); const an = a0 * TAU, v = .5 + 2.4 * a1 * a1, q = 1 - Math.exp(-tira * 4); x = c[0] + Math.cos(an) * v * q * .30 - .25 * q * a2; y = c[1] + Math.sin(an) * v * q * .26 - 1.5 * tira * tira; z = c[2] - (.2 + a3) * q * .55; m *= 1.2 * (1 - pinza(tira / 1.1) ** 3); luz = a3 - .5;
      } else if (a5 < .30 && tira > 0) {      // el hilo que se le cae entre los dedos
        const e = ((t * (1.1 + .5 * a1) + a0) % 1) * .62; donde(Math.max(corte, s - e * .5), c); x = c[0] + (a2 - .5) * .035 + .05 * Math.sin(e * 9 + a3 * 6) * e; y = c[1] - .07 - 2.6 * e * e - .05 * e; z = c[2] + (a3 - .5) * .035; m *= nube ? .22 : 1 - .55 * e / .62; luz = a2 - .5;
      } else {
        // la estela mientras vuela; en la mano, un remolino. El mismo grano pasa de una cosa a la otra según llega
        const cola = a0 ** 1.5 * 1.25, lag = cola * (1 - llega) + .10 * a0 * llega; donde(Math.max(corte ? corte : -2, s - lag), c);
        const an = a1 * TAU + t * (5 + 3 * a2) - cola * 7 * (1 - llega), r1 = (.018 + .15 * cola) * Math.sqrt(a3) * (1 + .25 * Math.sin(cola * 13 - t * 5));
        const h = (a2 - .5) * .5, ce = 1, radio = .125 + .07 * a3, r2 = radio * ce, giro = pie * (.5 + 1.1 * a0);
        const cx = Math.cos(an), sx = Math.sin(an), lx = cx * r2 * (1 + 1.6 * giro), ly = h * radio * 1.12 + sx * r2 * .22 + pie * a0 * a0 * .85, lz = sx * r2 * (1 + 1.6 * giro);
        x = cx * r1 * (1 - llega) + lx * llega; y = sx * r1 * (1 - llega) + ly * llega; z = sx * r1 * .8 * (1 - llega) + lz * llega; x += c[0]; y += c[1]; z += c[2];
        m *= (1 + .7 * pie) * (1 - .75 * suave(7.55, 7.9, s)) * (nube ? (.55 + .75 * cola) * (1 - llega) + .10 * llega : 1 - llega * (R[b + 6] < .22 + .30 * pie ? .25 : 1)); luz = llega * (lx * .8 + ly * 1.2 + lz * .5) / .1 * .5 + (a4 - .5) * .7;
      }
      fuera[o] = x; fuera[o + 1] = y; fuera[o + 2] = z; fuera[o + 3] = m; datos[b + 7] = nube ? 2 + a4 * .9 : pinza(.5 + luz * .5, 0, .99);
    }
  }
  const ahora = new Float32Array(TODO * 4);
  return { datos, pon(s, sP, t, tP) {
    // si se salta un corte no hay de dónde venir: el grano nace quieto
    const quieto = desde(s) !== desde(sP) || sP > s; if (!quieto && ultimo !== tP) coloca(sP, tP, ahora); ya.set(ahora); coloca(s, t, ahora); ultimo = t; const de = quieto ? ahora : ya;
    for (let i = 0; i < TODO; i++) for (let q = 0; q < 4; q++) { datos[i * 8 + q] = ahora[i * 4 + q]; if (q < 3) datos[i * 8 + 4 + q] = de[i * 4 + q]; }
  } };
}
