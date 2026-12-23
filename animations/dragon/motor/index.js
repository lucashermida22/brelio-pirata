// El viaje del dragón con el motor propio (motor/webgpu/, que explica zonas y piezas en su cabecera).
//   const m = await crea({ canvas, base, avisa, solo });  solo: el nombre de un plano, para no cargar los demás.
//    m.t = m.pasa(t, dt)  pinta el segundo t del viaje, sea del plano que sea.
import { crea as motor, MAXIMA } from '../../../motor/webgpu/index.js';
import { pelicula } from '../../../motor/webgpu/pelicula.js';
import { planos } from '../planos.js';

export async function crea({ canvas, base, avisa, escala, ajustes, senal, desde = 0, fina = false, solo }) {
  const lista = planos(base).filter((x) => !solo || x.nombre === solo); let i = 0, t = 0; while (i < lista.length - 1 && desde >= t + lista[i].dur) t += lista[i++].dur;
  const m = await motor({ canvas, avisa, escala, ajustes: fina ? { ...MAXIMA, ...ajustes } : ajustes, senal, zona: lista[i].zona }), p = pelicula(m, lista);
  // foto de un segundo del viaje, sin prisa: hay que haberlo pintado antes, para que su plano esté puesto
  const retrato = (T, o) => { let j = 0, d = 0; while (j < lista.length - 1 && T >= d + lista[j].dur) d += lista[j++].dur; return m.retrato(T - d, o); };
  return Object.assign(Object.create(m), { dur: p.dur, planos: lista, pasa: p.cuadro, retrato });
}
