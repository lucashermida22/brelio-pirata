// Banco de pruebas del helicóptero, el trofeo, el balón y los efectos: monta la pieza y le pone sus propias luces.
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-heli.js --fn heli --cam "7.2,.7,5>0,.1,-.9@34" --t 2.5
import { buildHeli } from '../world/heli.js';

export async function heli(E, o = {}) {
  const H = await buildHeli(E, o); H.set({ rot: o.rot || [0, 0, 0], pos: o.pos || [0, 0, 0], search: { target: o.target || [4, -60, 25], on: o.search ?? 0 }, lod: o.lod, key: o.key });
  const L0 = [...E.lights], P0 = [...(E.points || [])]; E.lights = [...H.lights, ...L0]; E.points = [...H.points, ...P0]; return H;
}

export async function copa(E, o = {}) {      // copa sobre el podio y el balón al lado
  const { buildTrophy, buildPodium } = await import('../world/trophy.js'), { buildBall } = await import('../world/ball.js'); const T = buildTrophy(E), P = buildPodium(E), B = buildBall(E); T.root.pos = [0, P.top, 0]; B.set([.42, P.top + .11, .15]); if (o.spin) B.spin([.42, P.top + .11, .15], [0, 1, 0], o.spin);
  E.lights.push({ pos: [3, 5, 5], target: [0, 1, 0], color: [.004, .0038, .0034], angle: 25, soft: .5, size: .6, on: 1 }, { pos: [-3, 3, -4], target: [0, 1, 0], color: [.003, .004, .006], angle: 25, soft: .5, size: .6, on: 1 }); return [T, P, B];
}
