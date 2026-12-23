// Zona: el mundo de cubos de los amigos, con el dragón, para la escena de «Convocados» (guion en ../bloques/convocados-guion.js).
//   import { cubos } from './zonas/cubos/index.js';   motor({ zona: cubos('/datos/', { plano: 'plano-2.json', tramo: [3, 5] }) })
// base: carpeta con lo que hace ../bloques/tools/malla.mjs, dragon.glb y el plano. Son datos del servidor y dibujos del juego: nunca van al repo.
// Los sitios están lejos unos de otros y solo hay un mapa de sombras, así que cada uno es una zona: planosCubos() los da en orden, para pelicula.js.
import { v } from '../../../../motor/webgpu/mates.js';
import { PINTADO } from '../../../../motor/webgpu/comun.wgsl.js';
import { dragon } from '../../motor/carga.js';
import { creaDragon } from '../../motor/dragon.js';
import * as guion from '../bloques/convocados-guion.js';
import { HORAS, COMUN, DENSIDAD, AMBIENTE, PANORAMA, FONDO } from './cubos.wgsl.js';
import { creaMundo, leeMundo, mapaDeNubes } from './mundo.js';
import { creaEstanque, traeEstanque } from './estanque.js';
import { creaCubos, creaFiguras, leeFigura, pielPequena, soloPiel } from './vivos.js';

const FPS = 30, LEJOS = [0, -900, 0];
/** Trozo [a, b] de la escena como plano del motor: cámara, vuelo y clips por fotograma, contando desde a. */
export function plano(P, [a, b]) {
  const n = Math.round((b - a) * FPS) + 1, t = (i) => Math.min(b - 0.02, a + i / FPS), cam = Array.from({ length: n }, (_, i) => guion.camara(P, t(i))), dra = Array.from({ length: n }, (_, i) => guion.dragon(P, t(i)));
  const tramos = [{ desde: -99, clip: 'vuela' }]; dra.forEach((d, i) => { if (!d) return; const ini = i / FPS - d.s, u = tramos.at(-1), vuelta = d.clip === 'vuela' ? Math.floor(d.s / 3) * 3 : 0; if (u.clip !== d.clip || Math.abs(u.desde - ini - vuelta) > 0.02) tramos.push({ desde: ini + vuelta, clip: d.clip }); });
  return { fps: FPS, dur: b - a, camara: { pos: cam.map((c) => c[0]), target: cam.map((c) => c[1]), fov: cam.map((c) => c[2]) }, dragon: { pos: dra.map((d) => d?.p || LEJOS), quat: dra.map((d) => d?.q || [0, 0, 0, 1]), hay: dra.some(Boolean) }, tramos };
}

export const cubos = (base = 'datos/', { plano: P = 'plano-2.json', tramo = [3, 5], hora = 'tarde', ver = 380 } = {}) => ({
  id: `cubos-${tramo[0]}`, base,
  async carga({ url, baja }) {
    P = typeof P === 'object' ? P : JSON.parse(new TextDecoder().decode(await baja(url(P))));
    const est = P.tramos && tramo[0] < 3 ? await traeEstanque(url, P, tramo) : null, pl = est ? est.plano : P.tramos ? plano(P, tramo) : P, dim = P.tramos?.find((q) => tramo[0] >= q.desde && tramo[0] < q.hasta)?.mundo || 'normal', h = HORAS[dim === 'nether' ? 'nether' : hora];
    const [mundo, dr, ...figuras] = await Promise.all([leeMundo({ url, baja }, dim, pl.camara.pos.filter((_, i) => i % 10 === 0), ver, est?.cambios), pl.dragon.hay !== false && dragon(url('dragon.glb'), est ? { ...pl, fps: FPS / est.vel } : pl, baja.cuenta), ...(P.tramos ? guion.figuras(tramo[0]) : []).map((q) => leeFigura(url(`${q[0]}-cubos.glb`), q, pl.camara.pos.length, FPS, baja.cuenta))]);
    if (dr) dr.plano = pl; const enCubos = dr && P.tramos && !est && pl.camara.pos.some((_, i) => guion.dragon(P, Math.min(tramo[1] - 0.02, tramo[0] + i / FPS))?.lado);
    // las sombras, alrededor de lo que se mira
    const L = v.norma(h.sol), X = v.norma(v.cruz([0, 1, 0], [L[0], 0.001, L[2] || 1])), Y = v.cruz(L, X), c = [0, 1, 2].map((i) => pl.camara.pos.concat(pl.camara.target).reduce((s, p) => s + p[i], 0) / pl.camara.pos.length / 2), en = [X, Y].map((e) => v.punto(e, c)), R = 210;
    return { plano: pl, mundo, dr, figuras, est, partes: enCubos && pielPequena(dr), hora: h, solar: { X, Y, L, x: [en[0] - R, en[0] + R], y: [en[1] - R, en[1] + R], z: [v.punto(L, c) - 600, v.punto(L, c) + 600] }, esol: h.luz, lejos: 1100, comun: COMUN(h, ver), densidad: DENSIDAD(h), diafragma: [[0, h.exposicion], [1, h.exposicion]] };
  },
  async monta(k) {
    const { L0, HDR, tex, capa, pinta, una, niveles, datos: { mundo, dr, figuras, est, partes, hora: h } } = k, X = GPUTextureUsage; k.pintado = PINTADO;
    const tCie = tex(512, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 7 }); una(PANORAMA(h), [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie); k.pon(14, mapaDeNubes(k));
    const [suelo, criatura, vivas, pFon] = await Promise.all([creaMundo(k, mundo, h.luz[0] ? h.sol : null, est ? est.caras[0] : partes ? 65536 : 0, est ? est.caras[1] : 0), dr && creaDragon({ ...k, pinta: (code, ...r) => k.pinta(code.replaceAll('solMontana(', 'solConNube('), ...r) }, dr, { ambiente: AMBIENTE(!!est) }), creaFiguras(k, figuras), pinta(FONDO, capa(L0), { n: 'cielo de cubos', pro: 'mira' })]);
    // en el pasillo, los dos bloques que está picando Joan
    const pica = tramo[0] >= 9 && tramo[0] < 12, piel = partes && creaCubos(k, dr, partes, { quien: (t) => guion.dragon(P, Math.min(tramo[1] - 0.02, tramo[0] + t)), suelto: suelo.suelto, nueva: suelo.nueva, gana: pica ? 3.2 : 2, fijos: pica ? [12.5, 13.5].map((x) => [[x, 101.5, 37.9], P.pared ?? 0, [205, 92, 88]]) : [] });
    // la sombra móvil abarca al dragón y a las figuras
    const foco = { prepara(f) { if (!figuras.length) return; const p = f.foco.pos, q = figuras[0].sitio, d = Math.hypot(...p.map((x, i) => x - q[i])); f.foco.pos = d < 40 ? v.mezcla(p, q, 0.5) : q; f.foco.radio = d < 40 ? d / 2 + 9 : 9; } };
    return [criatura && (partes ? soloPiel(criatura) : criatura), foco, est ? creaEstanque(est, suelo) : piel, vivas, suelo, { opaco(q) { q.setPipeline(pFon); q.draw(3); } }];
  },
});

/** Los planos de la escena, en orden, para pelicula.js. Los dos primeros, el estanque, en estanque.js. */
export const planosCubos = (base, mas) => [[0, 1.5], [1.5, 3], [3, 3.8], [3.8, 5], [5, 6.4], [6.4, 8.6], [8.6, 9], [9, 12], [12, 18]].map((tramo) => ({ nombre: `Cubos ${tramo[0]} s`, zona: cubos(base, { ...mas, tramo }), dur: tramo[1] - tramo[0] }));
