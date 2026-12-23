// La luz de cualquier hoja, en malla o en foto y en cualquier zona. No lee nada del marco: todo llega por parámetros.
export const HOJA = /* wgsl */`
// Tono propio de cada planta. azar: 0-1 por planta; p: su sitio en metros. Los vecinos se parecen, y alguna sale seca o amarillenta
fn tonoHoja(c: vec3f, azar: f32, p: vec3f) -> vec3f {
  let l = dot(c, vec3f(.3, .6, .1)); let grupo = .5 + .5 * sin(p.x * .047 + 1.7 * sin(p.z * .031)) * sin(p.z * .053 + 1.3); let a = fract(azar * 7.31);
  var o = mix(vec3f(l), c, .62) * mix(vec3f(.78, .84, .98), vec3f(1.12, 1.02, .82), grupo * .6 + a * .4) * mix(.68, 1.22, fract(azar * 3.77));
  return mix(o, l * vec3f(1.35, 1.03, .6), smoothstep(.965, 1., azar) * .5);
}
// c: color. N: normal de la hoja. C: normal de la copa, la del bulto entero. V: hacia el ojo. L: hacia el sol. sol: su luz, ya con la sombra puesta. ind: luz indirecta.
// tapa: 1 al aire, 0 enterrada entre ramas. fina: 1 hoja, 0 tronco
fn luzHoja(c: vec3f, N: vec3f, C: vec3f, V: vec3f, L: vec3f, sol: vec3f, ind: vec3f, tapa: f32, fina: f32) -> vec3f {
  let copa = dot(C, L); let nl = dot(N, L);
  let dentro = mix(1., exp(-1.6 * max(0., .1 - copa)), fina) * mix(.35, 1., tapa);      // copa que cruza el sol antes de llegar: la cara de atrás queda a oscuras y el bulto se lee
  let cara = sat(nl * .8 + .2) * dentro;
  let pasa = c * vec3f(1.15, 1.05, .42) * sat(.45 - nl * .55) * (.24 + .7 * pow(sat(dot(-V, L)), 4.)) * dentro * fina;      // la hoja deja pasar un verde más cálido, casi solo mirando hacia el sol
  let cielo_ = ind * mix(.25, 1.15, tapa) * (.72 + .28 * C.y);
  let H = normalize(V + L); let cera = .035 * pow(sat(dot(N, H)), 14.) * dentro * fina;
  return c * (cielo_ + sol * cara) + sol * (pasa + cera);
}`;
