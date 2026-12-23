// Yosemite: granito claro en losas y paredes con chorreras oscuras de agua, bosque de coníferas donde el satélite ve verde, prados y nieve.
export default /* wgsl */`
fn materia(p0: vec3f, dx: vec3f, dy: vec3f, N: vec3f, Ng: vec3f, base: vec3f, verde: f32, h: f32) -> Mat {
  var m: Mat; m.bulto = vec3f(0.); m.hueco = 0.; let ny = mix(N.y, Ng.y, .5); let br = dot(base, vec3f(.3, .55, .15)); let nieve = smoothstep(.34, .55, br) * smoothstep(.45, .7, ny);
  let man = rui(p0, vec3f(330., 500., 330.), h); let p = p0 + vec3f(5., 2., 4.) * rui(p0 + 9., vec3f(70.), h); let alta = smoothstep(.74, .50, ny) * (1. - .55 * smoothstep(.3, .6, verde) * smoothstep(.45, .7, ny));
  let bosque = smoothstep(.22, .46, verde) * smoothstep(.17, .10, br) * (1. - alta) * (1. - nieve);
  let seco = smoothstep(.12, .4, verde) * (1. - nieve); var al = mix(base, dot(base, vec3f(.3, .59, .11)) * vec3f(1.0, .98, .62), seco * .7) * mix(1., .58, seco);      // encinas y pinos bajos: verde oliva, no de prado
  // losas y canchal: la foto de satélite manda y la roca fotografiada pone el grano
  let suelo = (1. - bosque) * (1. - alta); if (suelo > .01) {
    let d1 = det(3, p.xz, dx.xz, dy.xz, vec2f(260.)); let d2 = det(2, p.zx + 40., dx.zx, dy.zx, vec2f(90.)); let k = suelo * (1. - nieve * .8); let gr = dot(al, vec3f(.3, .59, .11)); al = mix(al, gr * vec3f(.92, .90, .85), k * .6);
    let ja = smoothstep(.25, .8, rui(p0 + 31., vec3f(9., 9., 9.), h) + .7 * rui(p0 + 63., vec3f(31.), h) + verde * 2.2 + .1) * k * smoothstep(.5, .7, ny); al = mix(al, vec3f(.036, .042, .023), ja * .9); m.hueco = ja * .3;      // matorral en las grietas y repisas
    al *= mix(1., mix(.6, 1.25, sat(d1.z * .5)) * mix(.62, 1.25, sat(d2.z * .5)), k); m.bulto += vec3f(d1.x + d2.x, 0., -(d1.y + d2.y)) * .8 * k; }
  // bosque a lo lejos, donde un pino ya no llega a un punto: copas claras por arriba y casi negras entre medias. Los de cerca son árboles sueltos (matas)
  if (bosque > .01) {
    let c1 = rui(p0, vec3f(9., 30., 9.), h); let c2 = rui(p0 + 71., vec3f(24., 60., 24.), h); let c3 = rui(p0 + 19., vec3f(5., 9., 5.), h); let c = c1 + .5 * c2 + .4 * c3;
    let e = max(h, 1.5); let gx = rui(p0 + vec3f(e, 0., 0.), vec3f(9., 30., 9.), h) - c1; let gz = rui(p0 + vec3f(0., 0., e), vec3f(9., 30., 9.), h) - c1;
    al = mix(al, mix(al, vec3f(.036, .041, .022), .72) * .72 * clamp(1. + .75 * c + .25 * man, .25, 2.), bosque); m.bulto += -vec3f(gx, 0., gz) * 2.2 * bosque; m.hueco = bosque * sat(.18 - c * .8);
  }
  if (alta > .01) {
    let g1 = enPared(3, p, dx, dy, Ng, vec2f(210., 340.)); let g2 = enPared(3, p + 53., dx, dy, Ng, vec2f(620., 1100.)); let g3 = enPared(3, p + 17., dx, dy, Ng, vec2f(52., 80.));
    let f = rui(p0 + 5., vec3f(34., 700., 34.), h) + .6 * rui(p0 + 45., vec3f(11., 260., 11.), h); var ro = mix(vec3f(.325, .312, .288), vec3f(.245, .232, .212), sat(.5 + man)) * mix(.50, 1.38, sat(g1.y * .5)) * mix(.62, 1.2, sat(g2.y * .5)) * mix(.62, 1.28, sat(g3.y * .5));
    ro = mix(ro, vec3f(.085, .080, .074), smoothstep(.05, .75, f + man * .4) * .62);      // agua y líquenes, en chorreras
    let ma = smoothstep(.45, .85, verde * .8 + rui(p0 + 3., vec3f(18., 11., 18.), h) * .5) * .75; ro = mix(ro, vec3f(.045, .055, .026), ma);      // pinos en las repisas
    al = mix(al, ro, alta); m.bulto = mix(m.bulto, g1.n * 1.2 + g2.n * .5 + g3.n * .8, alta); m.hueco = mix(m.hueco, sat(1. - g1.y * .9) * .4, alta);
  }
  m.alb = clamp(al, vec3f(.008), vec3f(.85)); return m;
}`;

export const matas = {
  lamina: 'pino', ancho: .40, clases: [[7, 140, 1.3, 4.0, 3.1, 60], [12, 260, 2.8, 5.8, 2.6, 900], [13, 540, 3.6, 6.6, 2.5, 1700]], cual: 'm.r.x * 97. % 8.', viveza: .55, tono: 'vec3f(.52, .50, .46)',
  hay: /* wgsl */`fn hayMata(p: vec2f, i: u32) -> f32 { let q = enDatos(p); let j = select(1u, 0u, pesoNivel(q, 0u) > .5); let v = textureSampleLevel(tVer, sRep, q / (NL * Lu.niv[j].x) + .5, j, 1.); return smoothstep(.12, .42, v.g) * .92 * smoothstep(.22, .46, v.b); }`,
};
