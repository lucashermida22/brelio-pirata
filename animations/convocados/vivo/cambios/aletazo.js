// De las nubes al desierto: el dragón levanta el ala y la cámara se lanza contra ella hasta que no se ve otra cosa que la membrana, con la luz detrás. Esa misma ala, al alejarse, ya es la del dragón sobre las dunas.
//   Técnica: encaje de forma. En los dos mundos el ala está en el mismo punto del aleteo, así que el corte cae dentro de ella; la cámara entra acelerando y sale frenando, sin pararse nunca.
import { v } from '../../../../motor/webgpu/mates.js';
import { suave, topa, mez, golpe } from './util.js';

export const niveles = true, antes = 0.9, tras = 1.2, sueltaA = 0.14, cogeB = -0.12;
// dónde está el cuerpo del dragón en cada cámara: x e y de la pantalla y metros. Si cambia una de las dos escenas, son estos números
const NUBES = [0.525, 0.341, 53], DUNAS = [0.74, 0.27, 50], ALA = [-0.6, 4.6, 2.2], PEGADA = 3.3;      // del cuerpo al centro del ala: derecha, arriba y hacia el fondo; y a cuánto se le acerca la cámara

/** La cámara, k de camino (0, donde estaba; 1, pegada al ala). El ala crece siempre al mismo ritmo: la distancia se parte, no se resta. */
function alAla(c, [x, y, z], n) {
  const k = (z - z ** (1 - n) * PEGADA ** n) / (z - PEGADA);
  const f = v.norma(v.menos(c.target, c.pos)), r = v.norma(v.cruz(f, [0, 1, 0])), u = v.cruz(r, f), alto = Math.tan(c.fov * Math.PI / 360) * 2 * z;
  const de = (a, b, n) => v.mas(v.mas(v.mas(c.pos, r, a), u, b), f, n), p = de((x - 0.5) * alto * 16 / 9 + ALA[0], (y - 0.5) * alto + ALA[1], z + ALA[2]), fin = v.mas(p, [0, 1, 0], -0.6).map((a, i) => a - f[i] * PEGADA), mira = suave(0, 0.8, k), va = (a, b, n) => a.map((q, i) => mez(q, b[i], n)), pos = va(c.pos, fin, k);
  const d0 = v.norma(v.menos(c.target, c.pos)), d1 = v.norma(v.menos(p, pos)); return { ...c, pos, target: v.mas(pos, v.norma(va(d0, d1, mira)), 40) };
}
export const camaraA = (x, c, t) => alAla(c, NUBES, topa((t + 0.9) / 0.9) ** 1.9);
export const camaraB = (x, c, t) => alAla(c, DUNAS, (1 - topa(t / 1.2)) ** 2.1);

export const datos = (t) => [t < 0 ? topa((t + 0.9) / 0.9) ** 2 : (1 - topa(t / 1.1)) ** 2, suave(-0.09, 0.09, t), golpe(-0.02, t, 8), t < 0 ? suave(-0.28, 0, t) : 1 - suave(0, 0.3, t)];

export const glsl = `
vec4 mezcla(vec2 u, float x) {
  float corre = D[0].x, k = D[0].y, dentro = D[0].w, hace = mix(1., .82, dentro); vec2 c = vec2(.5, .52), w = c + (u - c) * hace;
  vec3 a = k < 1. ? lanzaA(w, c, 1., .13 * corre) : vec3(0), b = k > 0. ? lanzaB(w, c, 1., .13 * corre) : vec3(0), o = mix(a, b, k);
  // dentro del ala: la luz la atraviesa, caliente, y late con el golpe
  float l = length((u - vec2(.42, .60)) * vec2(aC, 1.)); vec3 sangre = mix(vec3(1., .20, .07), vec3(1., .52, .22), k); o = mix(o, sangre * (lum(o) * 1.5 + .05), .30 * dentro); o += sangre * exp(-l * l * 4.) * .16 * dentro;
  o *= 1. - .35 * dentro * sua(.35, 1.05, length((u - .5) * vec2(aC, 1.))); return opaco(o); }`;
