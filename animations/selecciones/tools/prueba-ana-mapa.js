// Prueba del mapa de Aragón: node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-mapa.js --fn jaime --t 0.5,3,5,8 --size 960x540 --n 4 --out /tmp/m.jpg
import { buildMapa } from '../ana/mapa.js';
const r = (t, a, d = 1.5) => Math.max(0, Math.min(1, (t - a) / d));
const GUION = {
  jaime: { dur: 11, k: { aragon: () => 1, mallorca: (t) => r(t, 2.3), menorca: (t) => r(t, 3, 1.1), valencia: (t) => r(t, 4.4), cataluna: (t) => r(t, 6.7) } },
  imperio: { dur: 7, k: { aragon: () => 1, mallorca: () => 1, menorca: () => 1, valencia: () => 1, cataluna: () => 1, cerdena: (t) => r(t, .4, 1.2), sicilia: (t) => r(t, 1.4, 1.2), napoles: (t) => r(t, 2.3, 1.2), atenas: (t) => r(t, 3.5, 1.1) } },
  pez: { dur: 2.6, k: { aragon: () => 1, mallorca: () => 1, menorca: () => 1, valencia: () => 1, cataluna: () => 1, cerdena: () => 1, sicilia: () => 1, napoles: () => 1 } },
};
const monta = (plano) => async (E, { S, libre, todo, pezK, q = 1 }) => {
  const M = await buildMapa(E, { q }), L = M.look, G = GUION[plano]; window.MAPA = M;
  E.lights = L.lights; E.points = L.points; E.halos = L.halos; E.fog = L.fog; E.ambient = L.ambient; E.envSpec = L.envSpec; E.envDiff = L.envDiff; Object.assign(E.post, L.post); E.clear = L.clear;
  E.envSetup = () => { for (const n in G.k) M.set(n, todo ? 1 : G.k[n](0)); M.update(0, 0, S); E.setEnv(E.captureEnv(L.capture, 'mapa')); };
  return { root: M.root, update(t, dt, S_) { for (const n in G.k) M.set(n, todo ? 1 : G.k[n](t)); M.update(t, dt, S_); if (plano === 'pez') M.pez(pezK ?? t / 1.75); if (plano === 'imperio') M.pez((t - 1.5) / 1.7); const c = M.cams[plano](t, t / G.dur); if (!libre) { const { pos, target, ...o } = c; Object.assign(E.cam, o); for (let i = 0; i < 3; i++) { E.cam.pos[i] = pos[i]; E.cam.target[i] = target[i]; } } else { E.cam.near = .05; E.cam.far = 160; } } };
};
export const jaime = monta('jaime'), imperio = monta('imperio'), pez = monta('pez');
