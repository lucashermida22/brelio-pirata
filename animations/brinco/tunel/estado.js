// Lo que saben las piezas del túnel en este fotograma, sacado de juego.ve. Es la primera pieza de la zona: las demás ya lo encuentran puesto.
import { forma, sitio, VISTA } from './forma.js';
import { PASO, ANCHO_PUNTO } from './carretera.js';

// los mismos seis colores de lana.js: rojo, ámbar, verde, turquesa, azul y magenta, en luz lineal
const CRUDA = [0.80, 0.66, 0.46], RESERVA = [[0.86, 0.10, 0.36], CRUDA, [0.05, 0.46, 0.52]];

export async function creaEstado(k, juego, LANA) {
  const D = new Float32Array(56), u = k.bufer(D, GPUBufferUsage.UNIFORM); let ant = null, caida = { d: 0, x: 0, t: -99, f: 0 };
  const deja = juego.oye?.((e) => { if (e.que === 'cae' && juego.ve.tramo === 'tunel') caida = { d: juego.ve.d, x: juego.ve.lado, t: yo.t, f: e.fuerza ?? 0.5 }; });
  const yo = {
    nombre: 'tunel', u, t: 0, ve: juego.ve, cols: 10, frente: VISTA, fin: forma.largo, tira: 0, corte: true,
    prepara(f) {
      const e = juego.ve, total = Math.min(1, (e.total || 0) / 30), ancho = forma.ancho(e.d, e.total || 0); yo.ve = e; yo.t = f.t; yo.corte = f.corte || !ant;
      const hay = (e.madejas || []).map((n, i) => [n, i]).filter((x) => x[0] > 0).map((x) => LANA[x[1]]), col = hay.length > 2 ? hay : [...hay, ...RESERVA].slice(0, 3);
      yo.cols = Math.round((2 * ancho) / ANCHO_PUNTO); yo.frente = e.d + VISTA; yo.colores = col;
      const borde = Math.abs(e.lado) - (ancho - 1.3), tira = Math.sign(e.lado) * Math.min(1, Math.max(0, borde / 1.1)); yo.tira = tira;
      const c = sitio(e.d - 1.25, e.lado, e.alto + 1.35), a = yo.corte ? { d: e.d, lado: e.lado, alto: e.alto, c, t: f.t } : ant;
      D.set([e.d, a.d, yo.frente, a.d + VISTA, ancho, yo.cols, PASO, total, f.t, a.t, col.length, total, e.lado, e.alto, a.lado, a.alto, caida.d, caida.x, Math.max(0, f.t - caida.t), f.t - caida.t < 4 ? caida.f : 0, ...c, 0, ...a.c, 0, yo.fin, tira, 0, 0]);
      for (let i = 0; i < 6; i++) D.set(col[i % col.length], 32 + i * 4);
      k.G.queue.writeBuffer(u, 0, D); ant = { d: e.d, lado: e.lado, alto: e.alto, c, t: f.t };
    },
    fuera() { deja?.(); },
  };
  return yo;
}
