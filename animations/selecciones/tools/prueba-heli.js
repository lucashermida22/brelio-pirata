// Banco de pruebas del helicóptero, el trofeo, el balón y los efectos: monta la pieza y le pone sus propias luces.
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-heli.js --fn heli --cam "7.2,.7,5>0,.1,-.9@34" --t 2.5
import { buildHeli } from '../world/heli.js';

export async function heli(E, o = {}) {
  const H = await buildHeli(E, o); H.set({ rot: o.rot || [0, 0, 0], pos: o.pos || [0, 0, 0], search: { target: o.target || [4, -60, 25], on: o.search ?? 0 }, lod: o.lod, key: o.key });
  const L0 = [...E.lights], P0 = [...(E.points || [])]; E.lights = [...H.lights, ...L0]; E.points = [...H.points, ...P0]; return H;
}

export async function copa(E, o = {}) {      // copa sobre el podio y el balón al lado
  const { buildTrophy } = await import('../world/trophy.js'), { buildBall } = await import('../world/ball.js'); const T = buildTrophy(E, { podium: true }), P = { top: T.podium }, B = buildBall(E); B.set([.42, P.top + .11, .15]); if (o.spin) B.spin([.42, P.top + .11, .15], [0, 1, 0], o.spin);
  E.lights.push({ pos: [3, 5, 5], target: [0, 1, 0], color: [.004, .0038, .0034], angle: 25, soft: .5, size: .6, on: 1 }, { pos: [-3, 3, -4], target: [0, 1, 0], color: [.003, .004, .006], angle: 25, soft: .5, size: .6, on: 1 }); return [T, B];
}

// un efecto suelto: opts {n:'fireworks', T0:0, …}; T0 es el segundo en que arranca. Varios con n:'a,b'
export async function efecto(E, o = {}) {
  const fx = await import('../world/fx.js'); await fx.precargaFx(); const S = { ...o.S, mode: o.win === false ? 'intro' : 'win' }, lamps = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283; return { pos: [Math.cos(a) * 66, 39, Math.sin(a) * 50], target: [0, 0, 0], key: i % 4 === 0 }; });
  const L = o.n.split(',').map((n) => [n, fx[n](E, { lamps, ...o, S, led: o.S.led })]); const out = L.map(([n, r]) => { E.scene.add(r.root); return { update(t, dt) { r.update(['beams', 'mist', 'flares'].includes(n) ? t : t - (o.T0 || 0), dt, S); } }; });
  await Promise.all(L.map(([, r]) => r.listo)); const base = [...E.points]; out.push({ update() { E.points = [...base, ...L.flatMap(([, r]) => r.points || [])].slice(0, 8); } });
  if (!o.vacio) { const { buildTrophy } = await import('../world/trophy.js'), T = buildTrophy(E, { S, podium: true }); out.push(T); } return out;
}
