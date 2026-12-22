// La escena entera de Ana sin el partido: solo los planos de monte, sala y mapa (los del estadio salen vacíos). --t es el reloj del guion, desde que se teclea «ana»
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana.js --fn ana --t 10,34,62 --size 960x540 --n 4 --out /tmp/ana.jpg
import { crear } from '../ana/ana.js';
export async function ana(E, { S }) {
  const div = document.createElement('div'), M = { congela() {}, fondo() {} }, e = await crear({ E, M, S, X: {}, ctx: { fx: div, stage: div } }); E.scene.add(e.root); const still = E.still; let dentro = false;
  E.still = (t, n) => { if (!dentro) { dentro = true; e.entra(); } e.paso(t, 1 / 60, t); Object.assign(E.cam, e.camara()); still(t, n); }; return { root: e.root };
}
