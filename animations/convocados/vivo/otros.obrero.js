import { conectar } from './privados.js';
// Una escena de three.js en su propio hilo: montarla lleva veinte segundos y así la película no se entera. Lo que llega: monta, tam, pinta y fuera.
import { ESCENAS } from './otros.js';

let e = null, tocan = null, vuelo = 0;
const di = (m) => postMessage(m);
async function pinta() {      // si llegan segundos más deprisa de lo que pinta, solo cuenta el último
  if (!e || !tocan || vuelo > 1) return; const [s, dt, cam] = tocan; tocan = null; vuelo++;
  try { e.pinta(s, dt, cam); await e.espera?.(); } catch (x) { di({ error: x.message }); }
  vuelo--; pinta();
}
onmessage = async ({ data: d }) => {
  try {
    if (d.monta) { conectar(d.archivos); e = await ESCENAS[d.monta](d.lienzo, d); di({ listo: true }); }
    else if (d.tam) e?.tam(...d.tam);
    else if (d.pinta) { tocan = d.pinta; pinta(); }
    else if (d.fuera) { try { e?.fuera(); } finally { close(); } }
  } catch (x) { di({ error: x.message }); }
};
