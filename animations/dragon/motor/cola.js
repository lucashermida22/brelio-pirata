// Unos fotogramas más allá del final del plano, para que el montaje tenga con qué fundir o cortar. Todo sigue como iba.
//   ajustes.cola: segundos de más. La cámara y los objetos siguen a la velocidad del último fotograma; el dragón, con el aleteo de plano.sigue (el segundo de su clip que más se parece al final).
export function alarga(plano, cola) {
  const n = Math.ceil(cola * plano.fps) + 2, dur = plano.dur;
  const recta = (l) => { const a = l[l.length - 2], b = l[l.length - 1]; for (let i = 1; i <= n; i++) l.push(typeof b === 'number' ? b + (b - a) * i : b.map((x, k) => x + (x - a[k]) * i)); };
  const gira = (l) => { const a = l[l.length - 2], b = l[l.length - 1], s = Math.sign(a.reduce((x, q, k) => x + q * b[k], 0)) || 1; for (let i = 1; i <= n; i++) { const q = b.map((x, k) => x + (x - a[k] * s) * i), m = Math.hypot(...q); l.push(q.map((x) => x / m)); } };
  for (const l of [plano.camara.pos, plano.camara.target, plano.camara.fov, plano.dragon.pos, plano.balon?.pos]) if (l) recta(l);
  gira(plano.dragon.quat); if (plano.ritmo) plano.ritmo.push(...Array(n).fill(plano.ritmo[plano.ritmo.length - 1]));
  for (const v of plano.balon?.visible || []) if (v[1] >= dur) v[1] = dur + cola + 1;
  plano.dur = dur + cola; return plano;
}
