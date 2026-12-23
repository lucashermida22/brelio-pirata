// Cómo se mueve y cómo se ilumina un árbol. Las dos funciones reciben todo por parámetros: valen en cualquier pieza que use estas mallas.
import { HOJA } from './hoja.wgsl.js';
export const VIENTO_ARBOL = /* wgsl */`
fn onda3(x: vec3f) -> vec3f { let t = abs(fract(x + .5) * 2. - 1.); return t * t * (3. - 2. * t) * 2. - 1.; }      // triángulo suavizado: más barato que un seno
// Tres movimientos, uno dentro de otro: el tronco cede entero, cada rama sube y baja con su fase, y la punta de la ramita tiembla.
// p: punto en metros desde el pie, ya girado. pie: sitio del árbol. alto: su altura. w: viento en m/s. mece, fase, aleteo: los del vértice. azar: el del árbol
fn meceArbol(p: vec3f, pie: vec3f, alto: f32, w: vec3f, mece: f32, fase: f32, aleteo: f32, azar: f32, t: f32) -> vec3f {
  let fu = length(w.xz); let dir = vec3f(w.x, 0., w.z) / max(fu, .01); let lado = vec3f(-dir.z, 0., dir.x); let h = sat(p.y / alto);
  // la racha llega antes a unos árboles que a otros
  let av = dot(pie, dir) * .045 - t * .16 * max(fu, 1.) * .25; let racha = .62 + .38 * sin(av * 6.2831853) + .22 * sin(av * 15.1 + azar * 6.28);
  let pro = 1.9 / sqrt(max(alto, 1.) * .11 + .3);       // cuanto más alto, más lento oscila
  let tr = fu * racha * .0032 * alto * h * h; var q = p + dir * tr * (1. + .35 * sin(t * pro + azar * 40.)) + lado * tr * .3 * sin(t * pro * .83 + azar * 23.);
  q = normalize(q + vec3f(0., 1e-4, 0.)) * length(p);       // se dobla, no se estira
  let f = fase * 6.2831853 + azar * 17.; let am = mece * fu * racha * .012 * alto * .16;
  q += vec3f(0., 1., 0.) * am * (sin(t * pro * 2.3 + f) * .8 - .5) + dir * am * (.7 + .4 * sin(t * pro * 2.9 + f * 1.7)) + lado * am * .5 * sin(t * pro * 2.1 + f * 2.3);
  let o = onda3(vec3f(1.975, .793, 1.31) * t * (.5 + fu * .09) + vec3f(fase * 3.1 + p.x * .9, p.y * 1.3 + azar, p.z * 1.1 + fase * 5.)); return q + o * vec3f(.6, 1., .6) * aleteo * min(fu * racha, 9.) * .0042;
}`;
// Color de un punto. C: normal de la copa, la del vértice (en la corteza, la de la madera). T, B: ejes de la foto en el mundo (con dpdx de p y uv). luz: la del vértice. sombra: 0-1 del mapa de sombras que haya
export const PINTA_ARBOL = HOJA + /* wgsl */`
fn ejesFoto(p: vec3f, uv: vec2f) -> mat3x3f {
  let a = dpdx(p); let b = dpdy(p); let c = dpdx(uv); let d = dpdy(uv); let n = cross(a, b); let u = cross(b, n) * c.x + cross(n, a) * d.x; let v = cross(b, n) * c.y + cross(n, a) * d.y;
  return mat3x3f(u / max(length(u), 1e-9), v / max(length(v), 1e-9), n / max(length(n), 1e-9));
}
fn pintaArbol(foto: vec4f, rel: vec3f, E: mat3x3f, C: vec3f, V: vec3f, L: vec3f, sol: vec3f, ind: vec3f, luz: f32, azar: f32, pie: vec3f, corteza: bool, lejos: f32) -> vec3f {
  let xy = (rel.xy * 2. - 1.) * vec2f(1., 1.); var g = E[2]; if (dot(g, V) < 0.) { g = -g; } var N = normalize(E[0] * xy.x + E[1] * xy.y + g * sqrt(max(.05, 1. - dot(xy, xy))));
  let tapa = pow(sat(luz * 1.25), .8);
  if (corteza) { let D = normalize(C + (E[0] * xy.x + E[1] * xy.y) * 1.5); return foto.rgb * vec3f(.92, .9, .88) * (ind * mix(.2, 1., tapa) + sol * sat(dot(D, L))); }
  N = normalize(mix(N, C, .3 + .45 * lejos)); let c = tonoHoja(foto.rgb, azar, pie);
  return luzHoja(c, N, C, V, L, sol, ind, tapa * mix(.12, 1.1, rel.z), mix(.45, 1., rel.z));
}`;
