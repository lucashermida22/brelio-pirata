// De Ana a Álvaro: el «pum» deja el aire lleno de galletas, cuadradas como todo allí. El foco se pierde, anochece y las galletas se van volando cada una a su sitio: se redondean, se encienden
// y, cuando el foco vuelve, cada una es una farola de la calle de Álvaro, justo donde está de verdad. La cámara retrocede en las dos.
//   Técnica: cambio de foco con encaje: las luces de una escena acaban siendo las de la otra (los sitios salen de proyectar las farolas reales con la cámara de esa escena).
import { farolas } from '../../alvaro/ciudad-modelo.js';
import * as MOTO from '../../alvaro/tiempos.js';
import { suave, frena, golpe, empuja, proyecta, mez, topa } from './util.js';

export const antes = 1.9, tras = 2.6;
const PUM = -1.5, LLEGA = 0.55, NITIDO = [0.75, 2.05], NUBE = [0.561, 0.4375], MAX = 0.052;      // la nube, donde está el ciervo en la pantalla
export const LUCES = 46;

/** Álvaro llega a la mitad de velocidad: hay que verle conducir antes de que coja la carta. */
export const relojB = (t) => 0.5 * Math.max(0, t);
export const camaraA = (t, c) => empuja(c, -(1.1 * frena(PUM, PUM + 1.0, t) + 1.6 * suave(PUM + 0.3, 0.4, t)));

const azar = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const desenfoque = (t) => { const v = MAX * suave(...NITIDO, t) - 0.006 * golpe(NITIDO[1] - 0.25, t, 7) * Math.sin(topa((t - NITIDO[1] + 0.25) * 9, 0, Math.PI)); return t < 0.3 ? MAX * suave(PUM + 0.25, -0.35, t) : Math.max(0, MAX - v); };      // en tanto por uno del alto

// Las luces de la calle en el segundo t, de la más cercana a la más lejana: [x, y, tamaño]
function calle(t, aspecto) {
  const s = relojB(t), c = MOTO.camara(s), cam = { pos: c.pos, target: c.mira, fov: c.fov }, m = MOTO.moto(s);
  const faro = proyecta([m.pos[0] + 0.7 * Math.sin(m.rot[1]) - 0.93 * Math.sin(m.rot[2]), m.pos[1] + 0.93, m.pos[2] + 0.7], cam, aspecto);
  return { faro, L: farolas().map((f) => proyecta([f.x, 4.3, f.z], cam, aspecto)) };
}
const SITIOS = (() => { const { L } = calle(LLEGA, 16 / 9); return L.map((q, i) => ({ i, q })).filter(({ q }) => q && q[0] > -0.05 && q[0] < 1.05 && q[1] < 1.1).sort((a, b) => a.q[2] - b.q[2]).slice(0, 22).map((q) => q.i); })();

// por fotograma: [desenfoque, noche, mezcla, cuadrado], [destello, 0, 0, 0] y, por luz, [x, y, radio, redondez] y [r, g, b, fuerza]
export function datos(t, aspecto = 16 / 9) {
  const R = desenfoque(t), { faro, L } = calle(t, aspecto), O = [R, suave(-1.15, -0.1, t), suave(-0.45, 0.45, t), 1 - suave(-0.7, 0.3, t), 0.5 * golpe(PUM, t, 11), 0, 0, 0];
  for (let i = 0; i < LUCES; i++) {
    const a = azar(i), b = azar(i + 50), c = azar(i + 90), ang = i * 2.39996, r = Math.sqrt((i + 0.5) / LUCES), nace = frena(PUM, PUM + 0.7, t), lejos = r ** 0.8, sitio = i === 0 ? faro : L[SITIOS[i - 1]], con = i === 0 || i <= SITIOS.length;
    const nx = NUBE[0] + Math.cos(ang) * lejos * (0.23 + 0.10 * a) * nace + (a - 0.5) * 0.10 * suave(PUM + 0.3, 0.2, t), ny = NUBE[1] + (0.04 + Math.sin(ang) * lejos * (0.30 + 0.12 * b)) * nace + (0.02 + 0.08 * b) * suave(PUM + 0.3, 0.2, t);
    const k = suave(-1.05 + 0.45 * c, LLEGA - 0.25 * a, t), va = con && sitio; const x = va ? mez(nx, sitio[0], k) : nx + (nx - 0.5) * 1.8 * k, y = va ? mez(ny, sitio[1], k) + 0.10 * Math.sin(Math.PI * k) : ny + 0.25 * k;
    const nubeR = (0.022 + 0.040 * b * b + 0.05 * (1 - lejos)) * Math.min(1, nace * 1.6), final = i === 0 ? 1.25 : va ? topa(9 / Math.sqrt(sitio[2]) / 2.2, 0.55, 1.1) : 0.7, redonda = suave(-0.55 + 0.4 * c, 0.35, t);
    const apaga = va ? 1 - suave(NITIDO[0] - 0.05, NITIDO[0] + 0.6, t) : 1 - suave(-0.4, 0.25, t), dulce = i % 3 ? [0.86, 0.60, 0.33] : [0.52, 0.31, 0.17], blanco = 0.86 + 0.28 * c, tono = i === 0 ? [1, 0.94, 0.82] : [1, 0.68, 0.35];
    O.push(x, y, Math.max(1e-4, mez(nubeR, Math.max(R, 0.004) * final, k)), redonda, ...[0, 1, 2].map((j) => mez(Math.min(1, dulce[j] * blanco), tono[j], suave(-0.6, 0.3, t))), (t < PUM ? 0 : 1) * apaga * mez(1, 0.62, suave(-0.7, 0.2, t)));
  }
  return O;
}

export const glsl = `
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
// la mancha del objetivo: cuadrada como en el mundo de cubos y, poco a poco, redonda. Lo que brilla pesa más, como en una lente de verdad
vec3 borra(bool esB, vec2 u, float R, float cuad) {
  if (R < .0012) return lin(esB ? vB(u) : vA(u)); vec3 s = vec3(0); float w = 0., g = 6.283 * az(gl_FragCoord.xy), nivel = clamp(log2(R * 1080. / 5.), 0., 5.);
  for (int i = 0; i < 40; i++) { float r = sqrt((float(i) + .5) / 40.), a = float(i) * 2.39996 + g * .35; vec2 d = vec2(cos(a), sin(a)); d *= mix(1., 1. / max(abs(d.x), abs(d.y)), cuad) * r * R; vec2 v = u + d * vec2(1. / aC, 1.);
    vec3 c = lin(esB ? vBl(v, nivel) : vAl(v, nivel)); float l = lum(c), k = 1. + 14. * l * l * l; s += c * k; w += k; }
  return s / w; }
vec4 mezcla(vec2 u, float s) {
  float R = D[0].x, noche = D[0].y, m = D[0].z, cuad = D[0].w; vec2 p = (u - .5) * vec2(aC, 1.); float abre = 1. - .05 * R / .052; vec2 v = .5 + (u - .5) * abre; vec3 c = vec3(0);      // al desenfocar, la imagen respira un poco
  if (m < 1.) { vec3 a = borra(false, v, R, cuad); float l = lum(a); a = mix(a, vec3(l) * vec3(.42, .55, 1.), .72 * noche) * mix(1., .10, noche); c += a * (1. - m); }
  if (m > 0.) c += borra(true, v, R, 0.) * m;
  for (int i = 0; i < ${LUCES}; i++) { vec4 q = D[2 + i * 2], k = D[3 + i * 2]; if (k.a < .004) continue; vec2 d = abs(p - (q.xy - .5) / abre * vec2(aC, 1.)) / q.z; if (max(d.x, d.y) > 1.15) continue;
    float e = mix(max(d.x, d.y), length(d), q.w), orilla = clamp(.0022 / q.z, .015, .5), a = sua(1. + orilla, 1. - orilla, e); if (a <= 0.) continue; float anillo = mix(1., .72 + .45 * sua(.55, .97, e), q.w); vec3 luz = lin(k.rgb) * anillo;
    // de galleta a luz: mientras es galleta tapa lo de detrás, tiene pepitas y un canto oscuro, y se queda a oscuras cuando anochece; luego se enciende y suma
    float tapa = 1. - sua(-.2, .8, q.w); vec2 g = floor(((p - (q.xy - .5) / abre * vec2(aC, 1.)) / q.z * .5 + .5) * 6.); float pepita = step(.82, az(g + float(i) * 3.1)), canto = step(g.y, .5);
    c = mix(c, luz * mix(1., .14, noche) * mix(1., .32, pepita) * mix(1.1, .6, canto), a * k.a * tapa) + luz * a * k.a * (1. - tapa) * .95; }
  c += vec3(1., .93, .8) * D[1].x; c = c / (1. + max(vec3(0), c - .8) * .55);
  return vec4(pow(c, vec3(1. / 2.2)), 1);
}`;
