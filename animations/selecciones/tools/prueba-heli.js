// Banco de pruebas del helicóptero, el trofeo, el balón y los efectos: monta la pieza y le pone sus propias luces.
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-heli.js --fn heli --cam "7.2,.7,5>0,.1,-.9@34" --t 2.5
import { buildHeli } from '../world/heli.js';

export async function heli(E, o = {}) {
  const H = await buildHeli(E, o); H.set({ rot: o.rot || [0, 0, 0], pos: o.pos || [0, 0, 0], search: { target: o.target || [4, -60, 25], on: o.search ?? 0 }, lod: o.lod, key: o.key });
  const L0 = [...E.lights], P0 = [...(E.points || [])]; E.lights = [...H.lights, ...L0]; E.points = [...H.points, ...P0]; return H;
}
