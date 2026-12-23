// El viaje del dragón con el motor propio (motor/webgpu/, que explica zonas y piezas en su cabecera).
//   const m = await crea({ canvas, base, avisa });  m.t = m.pasa(t, dt)  pinta el segundo t del viaje, sea del plano que sea.
import { crea as motor } from '../../../motor/webgpu/index.js';
import { pelicula } from '../../../motor/webgpu/pelicula.js';
import { planos } from '../planos.js';

export async function crea({ canvas, base, avisa, escala, ajustes, senal, desde = 0 }) {
  const lista = planos(base); let i = 0, t = 0; while (i < lista.length - 1 && desde >= t + lista[i].dur) t += lista[i++].dur;
  const m = await motor({ canvas, avisa, escala, ajustes, senal, zona: lista[i].zona }), p = pelicula(m, lista);
  return Object.assign(Object.create(m), { dur: p.dur, planos: lista, pasa: p.cuadro });
}
