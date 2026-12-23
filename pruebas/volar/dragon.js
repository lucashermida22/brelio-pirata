// El dragón volando libre: la misma pieza del plano de la cascada, pero la pose la pone quien lo lleva y no un recorrido.
import { trs, mult } from '../../motor/webgpu/mates.js';
import { dragon as abre } from '../../animations/dragon/motor/carga.js';
import { creaDragon } from '../../animations/dragon/motor/dragon.js';
import url from '../../animations/dragon/assets/dragon.glb?url';

export const DUR = 2.6, NF = 78;
const quieto = { fps: 30, clip: 'vuela', dragon: { pos: Array(NF).fill([0, 0, 0]), quat: Array(NF).fill([0, 0, 0, 1]) } };
let leido;      // se lee una vez y vale para todas las zonas
const AMBIENTE = 'fn ambiente(p: vec3f, N: vec3f) -> vec3f { let ar = cielo(normalize(vec3f(N.x, max(N.y, 0.) + .5, N.z)), 6.); let suelo = vec3f(.10, .10, .07) * (cielo(vec3f(0., 1., 0.), 7.) + ESOL * .55); return mix(suelo, ar * 1.25, smoothstep(-.7, .6, N.y)); }\nfn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return mix(ESOL * .06, cielo(d, 1. + rug * 6.), smoothstep(-.25, .35, d.y)); }\n';

/** estado: { pos, quat, fase } del dragón ahora mismo, o null si no se ve */
export async function dragonLibre(k, estado, { ambiente = AMBIENTE } = {}) {
  const d = await (leido ??= abre(url, quieto, k.baja.cuenta)), fotos = d.partes.map((p) => ({ ...p, fotos: Object.fromEntries(Object.entries(p.fotos).map(([n, im]) => [n, im && { im }])) }));
  // el motor cierra cada foto al subirla: a cada zona le toca su copia
  const partes = await Promise.all(fotos.map(async (p) => ({ ...p, fotos: Object.fromEntries(await Promise.all(Object.entries(p.fotos).map(async ([n, x]) => [n, x && await createImageBitmap(x.im, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })]))) })));
  const nh = d.nh, H = new Float32Array(nh * 36); let antes = null;
  const pon = (o, e) => { const r = trs(e.pos, e.quat, [1, 1, 1]), f = e.fase * (NF - 1.001), a = Math.floor(f), q = f - a, m = new Float32Array(16); m[15] = 1; for (let j = 0; j < nh; j++) { const p = (a * nh + j) * 12, s = (((a + 1) % (NF - 1)) * nh + j) * 12; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) m[x * 4 + y] = d.H[p + y * 4 + x] * (1 - q) + d.H[s + y * 4 + x] * q; const g = mult(r, m); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) H[(o * nh + j) * 12 + y * 4 + x] = g[x * 4 + y]; } };
  const pieza = await creaDragon(k, { ...d, partes, H }, { ambiente, mueve(f, huesos) {
    const e = estado(); if (!e) { f.foco.pos = [0, -9000, 0]; f.pose = [1, 0, nh, 3]; return; }
    pon(0, f.corte || !antes ? e : antes); pon(1, e); H.copyWithin(nh * 24, nh * 12, nh * 24); k.G.queue.writeBuffer(huesos, 0, H); antes = { pos: [...e.pos], quat: [...e.quat], fase: e.fase }; f.foco.pos = e.pos; f.pose = [1, 0, nh, 3];
  } });
  return { ...pieza, sombra(q) { if (estado()) pieza.sombra(q); }, opaco(q, f) { if (estado()) { q.setBindGroup(0, f.g0); pieza.opaco(q, f); } } };
}
