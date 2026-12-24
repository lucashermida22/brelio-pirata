// Monument Valley: arenisca De Chelly en paredes con juntas a plomo y barniz oscuro, taludes de Organ Rock con repisas y bloques caídos, llano de arena roja con matas.
export default /* wgsl */`
fn materia(p0: vec3f, dx: vec3f, dy: vec3f, N: vec3f, Ng: vec3f, base: vec3f, verde: f32, h: f32) -> Mat {
  var m: Mat; m.bulto = vec3f(0.); m.hueco = 0.; let ny = mix(N.y, Ng.y, .5);
  let alta = smoothstep(.66, .46, ny); let talud = smoothstep(.985, .93, ny) * (1. - alta); let repisa = smoothstep(.86, .70, ny) * (1. - alta);
  let man = rui(p0, vec3f(420., 260., 420.), h); let p = p0 + vec3f(1.7, .6, 1.3) * rui(p0 + 9., vec3f(60.), h) * 4.;      // nada repite ni va a regla
  // llano: arena con manchas; de cerca, cada mata; de lejos, su media, que ya está en la foto de satélite
  let a = rui(p, vec3f(130.), h); let b = rui(p + 31., vec3f(34.), h); var al = base * (1. + .20 * a + .16 * b + .16 * man); al = max(mix(vec3f(dot(al, vec3f(.3, .55, .15))), al, 1.32), vec3f(.02));      // la foto de satélite viene con el velo del aire: le falta color
  let gr = det(2, p.xz * .8 + p.zx * .6, dx.xz * .8 + dx.zx * .6, dy.xz * .8 + dy.zx * .6, vec2f(210.)); al *= mix(1., mix(.80, 1.12, sat(gr.z * .5)), 1. - talud);
  if (h < .6) { let c1 = det(2, p.xz, dx.xz, dy.xz, vec2f(31.)); let c2 = det(2, p.zx, dx.zx, dy.zx, vec2f(7.3)); let k = 1. - alta; al *= mix(1., mix(.62, 1.24, sat(c1.z * .5)) * mix(.62, 1.24, sat(c2.z * .5)), k); m.bulto += vec3f(c1.x + c2.x, 0., -(c1.y + c2.y)) * .55 * k; }      // piedrecillas y costra
  let pie = smoothstep(.9995, .97, ny) * (1. - alta);
  if (pie > .01) {      // piedras y bloques caídos, y capas duras que asoman
    let d1 = det(2, p.xz, dx.xz, dy.xz, vec2f(170.)); let d2 = det(2, p.zx + 40., dx.zx, dy.zx, vec2f(47.)); let k = pie * mix(.35, 1., talud);
    al *= mix(1., mix(.62, 1.18, sat(d1.z * .5)) * mix(.62, 1.2, sat(d2.z * .5)), k); al = mix(al, al * vec3f(.74, .53, .47), talud); m.bulto += vec3f(d1.x + d2.x * .8, 0., -(d1.y + d2.y * .8)) * .9 * k;
  }
  if (repisa > .01) {
    let e = enPared(1, p, dx, dy, Ng, vec2f(46., 21.)); let r = vec3f(.285, .118, .070) * mix(.35, 1.45, sat(e.y * .5)); al = mix(al, r, repisa * .85); m.bulto = mix(m.bulto, e.n * 1.1, repisa); m.hueco = repisa * sat(.75 - e.y) * .8;
  }
  if (alta > .01) {
    let g1 = enPared(0, p, dx, dy, Ng, vec2f(150., 300.)); let g2 = enPared(0, p + 53., dx, dy, Ng, vec2f(52., 120.)); let g3 = enPared(1, p, dx, dy, Ng, vec2f(150., 62.));
    let f = rui(p0 + 5., vec3f(26., 420., 26.), h); let y = p0.y + 7. * rui(p0, vec3f(700.), h); let capa_ = rui(vec3f(p0.x, y, p0.z), vec3f(1800., 38., 1800.), h);
    var ro = mix(vec3f(.285, .128, .082), vec3f(.200, .088, .060), sat(.5 + man + .4 * capa_)); ro *= mix(.20, 1.40, sat(g1.y * .52)) * mix(.70, 1.18, sat(g2.y * .52)) * mix(.75, 1.2, sat(g3.y * .5));
    ro = mix(ro, vec3f(.080, .042, .032), smoothstep(-.05, .6, f * .8 + man * .5 + .25 * (1. - g2.y)) * .55);      // barniz del desierto, en chorreras
    al = mix(al, ro, alta); m.bulto = mix(m.bulto, g1.n * .95 + g2.n * .45 + g3.n * .25, alta); m.hueco = mix(m.hueco, sat(1.05 - g1.y * .8) * .95, alta);
  }
  m.alb = clamp(al, vec3f(.008), vec3f(.7)); return m;
}`;

export const matas = {
  clases: [[3.4, 75, .20, .46, .75, 22], [8, 90, .38, 1.0, .75, 30], [27, 100, 1.2, 2.5, .95, 60]], lamina: 'mata', ancho: 1.333, cual: 'select(m.r.x * 97. % 5., 5. + m.r.x * 97. % 3., i == 2u)', viveza: .9, tono: 'mix(vec3f(1.15, 1.2, 1.0), vec3f(.50, .62, .42), step(4.5, v.i.x))',
  hay: /* wgsl */`fn hayMata(p: vec2f, i: u32) -> f32 { let q = p + 173. * f32(i); let n = textureSampleLevel(tRui, sRep, vec3f(q * .0013, .37), 0.).b * .6 + textureSampleLevel(tRui, sRep, vec3f(q * .0061, .71), 0.).b * .4; return smoothstep(.33, .60, n) * select(.85, .32, i == 2u) + .05; }`,
};
