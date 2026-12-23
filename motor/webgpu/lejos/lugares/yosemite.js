// Monument Valley: arenisca De Chelly en paredes con acanaladuras y barniz oscuro, taludes de Organ Rock con repisas, llano de arena roja con matojos.
export default /* wgsl */`
fn materia(p: vec3f, N: vec3f, Ng: vec3f, base: vec3f, verde: f32, h: f32) -> Mat {
  let pared = smoothstep(.74, .50, Ng.y); let talud = smoothstep(.992, .94, N.y) * (1. - pared); var m: Mat; m.bulto = vec3f(0.); m.hueco = 0.;
  let y = p.y + 9. * rui(p, vec3f(700., 700., 700.), 0.);      // las capas no van a nivel perfecto
  // llano: manchas a varias escalas y matojos
  let a = rui(p, vec3f(130.), h); let b = rui(p + 31., vec3f(34.), h); let c = rui(p + 77., vec3f(9.), h); var al = base * (1. + .10 * a + .14 * b + .16 * c);
  let ma = rui(p + 13., vec3f(5.5, 9., 5.5), h) + .35 * b; al = mix(al, vec3f(.075, .085, .045), smoothstep(.30, .62, ma) * (.35 + verde) * (1. - pared) * vivo(5.5, h));
  if (talud > .01) {
    let e1 = rui(vec3f(p.x, y, p.z), vec3f(1400., 26., 1400.), h); let e2 = rui(vec3f(p.x, y + 7., p.z), vec3f(500., 8., 500.), h); let pi_ = rui(p, vec3f(14., 14., 14.), h);
    al *= mix(1., clamp(1. + .55 * e1 + .45 * e2 + .3 * pi_, .35, 1.9), talud); m.bulto += talud * vec3f(N.x, 0., N.z) * (e2 * 1.1 + e1 * .7); m.hueco = talud * sat(-e2 * .8 - .1);
  }
  if (pared > .01) {
    let t = normalize(vec3f(-Ng.z, 0., Ng.x) + vec3f(1e-4, 0., 0.)); let e = max(h, 1.2); let g3 = vec3f(95., 1500., 95.); let g2 = vec3f(30., 520., 30.); let g1 = vec3f(11., 210., 11.);
    let f3 = rui(p, g3, h); let f2 = rui(p + 50., g2, h); let f1 = rui(p + 90., g1, h); let t2 = rui(p + 50. + t * e * 3., g2, h) - rui(p + 50. - t * e * 3., g2, h); let t1 = rui(p + 90. + t * e, g1, h) - rui(p + 90. - t * e, g1, h);
    let capa_ = rui(vec3f(p.x, y, p.z), vec3f(1800., 34., 1800.), h); let fina = rui(vec3f(p.x, y, p.z), vec3f(600., 7., 600.), h); let man = rui(p, vec3f(60., 90., 60.), h);
    var ro = mix(vec3f(.40, .185, .105), vec3f(.30, .125, .075), sat(.5 + f3)) * (1. + .22 * capa_ + .16 * fina + .2 * man);
    let bar = smoothstep(-.05, .55, f2 * .7 + f3 * .6 + man * .35); ro = mix(ro, vec3f(.115, .058, .042), bar * .62);      // barniz del desierto, en chorreras
    al = mix(al, ro, pared); m.bulto = mix(m.bulto, -t * (t2 * 1.5 + t1 * 1.0) + vec3f(0., -fina * .35, 0.), pared); m.hueco = mix(m.hueco, sat(-f1 * .7 - f2 * .5 - .05), pared);
  }
  m.alb = clamp(al, vec3f(.01), vec3f(.75)); return m;
}`;
