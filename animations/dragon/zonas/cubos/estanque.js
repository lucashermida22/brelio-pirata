// El arranque de la escena (0 a 3 s): el dragón sale del estanque, no entiende nada y la garra se le vuelve de cubos.
// Lo mueve ../bloques/cubos.js, el mismo guion que usa la página WebGL2. Aquí se le da una gráfica de mentira, que en vez de pintar guarda las caras
// que le mandan, y esas caras se pintan con el motor común. Así solo hay un sitio donde retocar la escena.
import { descanso } from '../../../../motor/webgpu/descanso.js';
import { Dragon } from '../bloques/dragon.js';
import { cubos as guion } from '../bloques/cubos.js';

const FPS = 30, SOLIDO = 12288, CLARO = 8192, infla = async (f) => new Response((await fetch(f)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
function falsaGL() {
  let puesta, leida;
  const hace = {
    createTexture: () => ({}), bindTexture: (_, t) => { puesta = t; }, framebufferTexture2D: (...a) => { leida = a[3]; }, readPixels: (...a) => { a[6].set(leida.px); },
    texSubImage2D: (...a) => { if (a[8] instanceof Uint32Array) puesta.caras = new Uint8Array(a[8].buffer.slice(0)); },
    texImage2D: (...a) => { if (!(a[5] instanceof ImageBitmap)) return; const c = new OffscreenCanvas(512, 512).getContext('2d', { willReadFrequently: true }); c.drawImage(a[5], 0, 0, 512, 512); puesta.px = c.getImageData(0, 0, 512, 512).data; },
  };
  return new Proxy(hace, { get: (o, q) => o[q] || (() => null) });
}
// Giro de una matriz en columnas, como cuaternio
function cuaternio([a, b, c, , d, e, f, , g, h, i]) {
  const s = a + e + i, q = s > 0 ? [f - h, g - c, b - d, 1 + s] : a > e && a > i ? [1 + a - e - i, b + d, g + c, f - h] : e > i ? [b + d, 1 - a + e - i, f + h, g - c] : [g + c, f + h, 1 - a - e + i, b - d], l = Math.hypot(...q);
  return q.map((v) => v / l);
}

/** Lo que necesita el plano: cámara, dragón, la losa del mundo que lleva el estanque y el guion listo para pintar. */
export async function traeEstanque(url, P, tramo) {
  const T = P.agua.tomas.find((q) => tramo[0] >= q.desde && tramo[0] < q.hasta), [a, b] = T['segundo_de_plano-04'], vel = (b - a) / (T.hasta - T.desde), dur = tramo[1] - tramo[0];
  const S = { gl: falsaGL(), trozos: {}, programa: () => ({}), corta() {} }, D = await Dragon.trae(url('dragon.glb'), S), C = {}, extras = [], capas = [], cambios = {}, base = url('');
  const primera = (await (await fetch(url('plano3.json'))).json()).capas;      // el primer hueco libre detrás de los dibujos del juego
  const V = { gl: S.gl, base, C, D, S, extras, capaNueva: (d) => primera + capas.push(d) - 1, losa: async (l) => ({ l, d: await infla(base + l.f) }), pone: (f, q) => { if (q) cambios[f] = q.l; }, mira: (ojo, mira) => { C.ojo = ojo; C.mira = mira; } };
  const K = await guion(V, { chispa: true }), en = (t) => a + (tramo[0] - T.desde + Math.min(dur - 1e-3, Math.max(0, t))) * vel, camara = { pos: [], target: [], fov: [] }, dragon = { pos: [], quat: [] }, pausa = descanso();
  for (let i = 0; i <= Math.round(dur * FPS); i++) { if (pausa.toca) await pausa(); K.pon(en(i / FPS)); camara.pos.push(C.ojo); camara.target.push(C.mira); camara.fov.push(C.f); dragon.pos.push(D.donde.slice(12, 15)); dragon.quat.push(cuaternio(D.donde)); }
  const cual = Math.floor(en(0) / 3), clip = ['asoma', 'confuso', 'garra'][cual];
  return { plano: { fps: FPS, dur, camara, dragon, tramos: [{ desde: -99, clip }, { desde: cual * 3 - en(0), clip }] }, vel, cambios, capas, primera, caras: [SOLIDO, CLARO], extras, D, pon: (t) => K.pon(en(t)) };
}

/** Pieza: oveja, chispa, gotas y garra. suelo: lo que da creaMundo con sitio para esas caras. */
export function creaEstanque(e, suelo) {
  e.capas.forEach((d, i) => { if (suelo.nueva(d) !== e.primera + i) throw new Error('Los dibujos del estanque no caen en su sitio'); });
  const [solido, claro] = e.extras, manda = (S, g, n) => { S.n = n; S.pon([g.x, g.z], g.b.caras.subarray(0, n * 32), (g.nuevo || !g.b0.caras ? g.b : g.b0).caras.subarray(0, n * 32)); };
  let ultimo = null;
  return {
    prepara(f) {
      const antes = f.corte ? f.t : f.tAnt; if (f.corte || ultimo !== antes) e.pon(antes); e.pon(f.t); ultimo = f.t;
      f.boca = e.D.corta || [0, 0, 0, 0]; manda(suelo.suelto, solido, solido.n); manda(suelo.claro, claro, claro.nt);
    },
    sombra(q) { suelo.suelto.sombra(q, suelo.suelto.n); },
    opaco(q, f) { suelo.suelto.opaco(q, suelo.suelto.n); f.cuenta(suelo.suelto.n * 2); },
  };
}
