// La luz de cualquier hoja, en malla o en foto y en cualquier zona. No lee nada del marco: todo llega por parámetros.
export const HOJA = /* wgsl */`
fn petalo(c: vec3f) -> f32 { return smoothstep(.0, .1, (c.b - c.g) / max(dot(c, vec3f(.3, .6, .1)), .001)); }      // rosa o blanco rosado: ni amarillea como la hoja ni tiñe de verde la luz que pasa
fn verde(c: vec3f) -> f32 { return max(petalo(c), smoothstep(.06, .22, (c.g - c.b) / max(dot(c, vec3f(.3, .6, .1)), .001))); }      // 0 en la madera gris: ni cambia de tono ni deja pasar la luz
// Tono propio de cada planta. azar: 0-1 por planta; p: su sitio en metros. Los vecinos se parecen, y alguna sale seca o amarillenta
fn tonoHoja(c: vec3f, azar: f32, p: vec3f) -> vec3f {
  let l = dot(c, vec3f(.3, .6, .1)); let grupo = .5 + .5 * sin(p.x * .047 + 1.7 * sin(p.z * .031)) * sin(p.z * .053 + 1.3); let a = fract(azar * 7.31);
  var o = mix(vec3f(l), c, .62) * mix(vec3f(.78, .84, .98), vec3f(1.12, 1.02, .82), grupo * .6 + a * .4) * mix(.68, 1.22, fract(azar * 3.77));
  o = mix(o, l * vec3f(1.35, 1.03, .6), smoothstep(.965, 1., azar) * .5); return mix(c, mix(o, mix(vec3f(l), c, .8 + .5 * a) * mix(.88, 1.05, fract(azar * 3.77)), petalo(c)), verde(c));
}
// c: color. N: normal de la hoja. C: normal de la copa, la del bulto entero. V: hacia el ojo. L: hacia el sol. sol: su luz, ya con la sombra puesta. ind: luz indirecta.
// tapa0: 1 al aire, 0 enterrada entre ramas. fina: 1 hoja, 0 tronco
fn luzHoja(c: vec3f, N: vec3f, C: vec3f, V: vec3f, L: vec3f, sol: vec3f, ind: vec3f, tapa0: f32, fina: f32) -> vec3f {
  let pe = petalo(c); let tapa = mix(tapa0, .12 + .95 * pow(tapa0, .45), pe);      // entre pétalos claros la luz rebota muchas veces: por dentro la copa no se apaga
  let copa = dot(C, L); let nl = dot(N, L);
  let dentro = mix(1., exp(-1.6 * max(0., .1 - copa)), fina) * mix(.35, 1., tapa);      // copa que cruza el sol antes de llegar: la cara de atrás queda a oscuras y el bulto se lee
  let cara = sat(nl * .8 + .2) * dentro;
  let pasa = c * mix(vec3f(1.15, 1.05, .42), vec3f(1., .93, .95), pe) * sat(.45 - nl * .55) * (mix(.24, .5, pe) + .7 * pow(sat(dot(-V, L)), 4.)) * dentro * fina * verde(c);      // la hoja deja pasar un verde más cálido, casi solo mirando hacia el sol
  let cielo_ = ind * mix(.25, 1.15, tapa) * mix(1., 1.4, pe) * (.72 + .28 * C.y);
  let H = normalize(V + L); let cera = .018 * pow(sat(dot(N, H)), 14.) * dentro * fina;
  return c * (cielo_ + sol * cara) + sol * (pasa + cera);
}`;
