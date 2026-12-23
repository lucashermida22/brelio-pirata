// El viaje del dragón con el motor propio (motor/webgpu/, que explica zonas y piezas en su cabecera).
//   const m = await crea({ canvas, base, avisa, solo });  solo: el nombre de un plano, para no cargar los demás.
//    m.t = m.pasa(t, dt)  pinta el segundo t del viaje, sea del plano que sea.
import { crea as motor, MAXIMA } from '../../../motor/webgpu/index.js';
import { pelicula } from '../../../motor/webgpu/pelicula.js';
import { planos, sueltos } from '../planos.js';

export async function crea({ canvas, base, avisa, escala, ajustes, senal, desde = 0, fina = false, solo }) {
  const lista = solo ? [...planos(base), ...sueltos(base)].filter((x) => x.nombre === solo) : planos(base); let i = 0, t = 0; while (i < lista.length - 1 && desde >= t + lista[i].dur) t += lista[i++].dur;
  const m = await motor({ canvas, avisa, escala, ajustes: fina ? { ...MAXIMA, ...ajustes } : ajustes, senal, zona: lista[i].zona }), p = pelicula(m, lista);
  // foto de un segundo del viaje, sin prisa: si es de otro plano, lo prepara y luego vuelve al que se veía
  const retrato = async (T, o) => { let j = 0, d = 0; while (j < lista.length - 1 && T >= d + lista[j].dur) d += lista[j++].dur;
    const antes = m.zona, z = lista[j].zona; if (z !== antes) await m.cambia(z);
    try { return await m.retrato(T - d, o); } finally { if (z !== antes && m.lista(antes)) m.entra(antes); }
  };
  return Object.assign(Object.create(m), { dur: p.dur, planos: lista, pasa: p.cuadro, retrato });
}
