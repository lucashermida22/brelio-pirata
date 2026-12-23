// El dragón volando libre: la misma pieza del plano de la cascada, pero la pose la pone quien lo lleva y no un recorrido.
import { trs, mult } from '../../motor/webgpu/mates.js';
import { dragon as abre } from '../../animations/dragon/motor/carga.js';
import { creaDragon } from '../../animations/dragon/motor/dragon.js';
import { gestos as creaGestos, PLANO, DEDOS } from './gestos.js';
import url from '../../animations/dragon/assets/dragon.glb?url';

export const DUR = 2.6, NF = 78;
const quieto = { fps: 30, clip: 'vuela', dragon: { pos: Array(NF).fill([0, 0, 0]), quat: Array(NF).fill([0, 0, 0, 1]) } };
let leido;      // se lee una vez y vale para todas las zonas
const AMBIENTE = 'fn ambiente(p: vec3f, N: vec3f) -> vec3f { let ar = cielo(normalize(vec3f(N.x, max(N.y, 0.) + .5, N.z)), 6.); let suelo = vec3f(.10, .10, .07) * (cielo(vec3f(0., 1., 0.), 7.) + ESOL * .55); return mix(suelo, ar * 1.25, smoothstep(-.7, .6, N.y)); }\nfn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return mix(ESOL * .06, cielo(d, 1. + rug * 6.), smoothstep(-.25, .35, d.y)); }\n';

let leidoGestos;      // y aparte, con los dedos y los movimientos del suelo
/** estado: { pos, quat, fase, escala, garra } del dragón ahora mismo, o null si no se ve. garra, de 0 a 1: cuánto estira la pata derecha de atrás; entonces pos es donde está la punta de esa garra, y el cuerpo va a donde le toque
 *  gestos: true  añade lo que hace en el suelo y los dedos: el estado puede traer gesto, lo que pide gestos.js, en vez de fase */
export async function dragonLibre(k, estado, { ambiente = AMBIENTE, gestos = false } = {}) {
  const d = await (gestos ? (leidoGestos ??= abre(url, PLANO, k.baja.cuenta).then((x) => Object.assign(x, { gestos: creaGestos(x) }))) : (leido ??= abre(url, quieto, k.baja.cuenta))), fotos = d.partes.map((p) => ({ ...p, fotos: Object.fromEntries(Object.entries(p.fotos).map(([n, im]) => [n, im && { im }])) }));
  // el motor cierra cada foto al subirla: a cada zona le toca su copia
  const partes = await Promise.all(fotos.map(async (p) => ({ ...p, fotos: Object.fromEntries(await Promise.all(Object.entries(p.fotos).map(async ([n, x]) => [n, x && await createImageBitmap(x.im, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })]))) })));
  const nh = d.nh, mas = gestos ? DEDOS : 0, nt = nh + mas, H = new Float32Array(nt * 36); let antes = null;
  // Estirar la pata: girar por la rodilla los huesos de ahí para abajo. La punta queda a esta distancia del último.
  const PATAS = [['pataT2D', 14, 16, 1], ['pataT2I', 10, 12, 0.6]].map(([n, a, b, w]) => ({ en: d.hueso(n), a, b, w })), pie = d.hueso('pataTpD'), PUNTA = [-0.09, -0.4, -0.68];
  const gira = (g, k) => { const c = Math.cos(g), s = Math.sin(g); return (p) => [p[0], k[1] + c * (p[1] - k[1]) - s * (p[2] - k[2]), k[2] + s * (p[1] - k[1]) + c * (p[2] - k[2])]; };
  const estira = (e, m, k, t) => { for (const q of PATAS) if (k >= q.a && k <= q.b) { const f = gira(-1.2 * q.w * e.garra, q.en(t)), c = [0, 1, 2, 3].map((x) => [m[x * 4], m[x * 4 + 1], m[x * 4 + 2]]), z = f([0, 0, 0]); for (let x = 0; x < 4; x++) { const v = f(c[x]); for (let y = 0; y < 3; y++) m[x * 4 + y] = v[y] - (x < 3 ? z[y] : 0); } } };
  const pega = (e) => { if (e.garra === undefined) return e.pos; const t = (e.fase * (NF - 1.001)) / 30, p = gira(-1.2 * e.garra, PATAS[0].en(t))(pie(t).map((x, i) => x + PUNTA[i])), r = trs([0, 0, 0], e.quat, Array(3).fill(e.escala || 1)); return e.pos.map((x, i) => x - r[i] * p[0] - r[4 + i] * p[1] - r[8 + i] * p[2]); };
  const ponGesto = (o, e) => { const r = trs(e.pos, e.quat, Array(3).fill(e.escala || 1)), S = d.gestos.pose(e.gesto), m = new Float32Array(16); m[15] = 1; for (let j = 0; j < nt; j++) { for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) m[x * 4 + y] = S[j * 12 + y * 4 + x]; const g = mult(r, m); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) H[(o * nt + j) * 12 + y * 4 + x] = g[x * 4 + y]; } };
  const pon = (o, e) => { if (e.gesto) return ponGesto(o, e); const r = trs(pega(e), e.quat, Array(3).fill(e.escala || 1)), f = e.fase * (NF - 1.001), a = Math.floor(f), q = f - a, m = new Float32Array(16); m[15] = 1; for (let j = 0; j < nh; j++) { const p = (a * nh + j) * 12, s = (((a + 1) % (NF - 1)) * nh + j) * 12; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) m[x * 4 + y] = d.H[p + y * 4 + x] * (1 - q) + d.H[s + y * 4 + x] * q; if (e.garra) estira(e, m, j, (e.fase * (NF - 1.001)) / 30); const g = mult(r, m); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) H[(o * nt + j) * 12 + y * 4 + x] = g[x * 4 + y]; } for (let j = 0; j < mas; j++) H.copyWithin((o * nt + nh + j) * 12, (o * nt + 34) * 12, (o * nt + 35) * 12); };      // los dedos, abiertos: van con la mano
  const pieza = await creaDragon(k, { ...d, nh: nt, partes, H }, { ambiente, mueve(f, huesos) {
    const e = estado(); if (!e) { f.foco.pos = [0, -9000, 0]; f.pose = [1, 0, nt, 3]; return; }
    pon(0, f.corte || !antes ? e : antes); pon(1, e); H.copyWithin(nt * 24, nt * 12, nt * 24); k.G.queue.writeBuffer(huesos, 0, H); antes = { ...e, pos: [...e.pos], quat: [...e.quat] }; f.foco.pos = e.gesto ? e.pos : pega(e); f.pose = [1, 0, nt, 3];
  } });
  return { ...pieza, gestos: d.gestos, sombra(q) { if (estado()) pieza.sombra(q); }, opaco(q, f) { if (estado()) { q.setBindGroup(0, f.g0); pieza.opaco(q, f); } } };
}
