// Sierra con un valle largo, río, abetos y nieve. Ruta: el eje del valle.
export default {
  id: 'sierra', nombre: 'Sierra', agua: 0, techo: 2400, exposicion: 0.44, musgo: 0.6,
  sol: { dir: [-0.62, 0.60, -0.505], color: [11, 9.3, 7.2] },
  aire: { densidad: 0.00008, alto: 420, color: [1, 1, 1], nubes: 0.52 },
  eje: (z) => [420 * Math.sin(z / 900) + 160 * Math.sin(z / 370 + 1.3), z],
  altura: /* wgsl */`
fn eje(z: f32) -> f32 { return 420. * sin(z / 900.) + 160. * sin(z / 370. + 1.3); }
fn bulto(p: vec2f) -> f32 {
  let w = fbm(p / 1500., 3, 3).x * 260.; let m = fbm((p + w) / 2300., 4, 1).x; let d = abs(p.x - eje(p.y) + w * .25); let an = 95. + 85. * sua(-.25, .4, rug(vec2f(p.y / 640., 2.5), 8).x);
  let monte = max(620. + 900. * m, 90.); let u = 1. - exp(-pow(max(d - an, 0.) / 330., 1.5)); let suelo = 9. + 20. * fbm(p / 260., 3, 5).x + d * .035;
  return mix(suelo, monte * (.75 + .25 * sua(300., 1500., d) + .75 * sua(1100., 2900., d)), u);
}
fn altura(p: vec2f) -> f32 {
  let e = 6.; let b = bulto(p); var h = vec3f(b, (bulto(p + vec2f(e, 0.)) - b) / e, (bulto(p + vec2f(0., e)) - b) / e);
  h = erosiona(h, p, 560., 7, .125, 40); let m = length(h.yz); let ro = sua(.55, 1.2, m);
  let q = h.x + 26. * rug(p / 310., 60).x; h.x += (escalones(q, 58., .9) - q) * ro * .55 * sua(-.1, .3, rug(p / 700., 61).x);
  // paredones: canales y contrafuertes que bajan rectos, con pedrera al pie
  let pa = sua(-.22, .12, rug(p / 830., 62).x) * sua(30., 120., h.x); let c1 = 48. * cresta(p / 170., 63) + 21. * cresta(p / 61., 64) + 9. * cresta(p / 23., 65); let g = (h.x + c1) / 230. + .3 * rug(p / 1100., 66).x; let k = fract(g); h.x += (floor(g) + mix(k * .62, .62 * .52 + .38 + (k - .52) * .62, sua(.42, .52, k)) - g) * 230. * pa;
  let f = fbm(p / 38., 4, 70); h.x += f.x * (1.2 + 7. * ro) + (cresta(p / 29., 71) * 4. + cresta(p / 11., 72) * 1.6) * ro;
  // cauce del río
  let r = abs(p.x - eje(p.y) - 34. * rug(vec2f(p.y / 210., 7.), 9).x) - 17. - 9. * rug(vec2f(p.y / 130., 1.), 12).x; let c = mix(mix(-4.5, 1.1 + .7 * rug(p / 19., 73).x, sua(-7., 5., r)), h.x, sua(8., 60., r)); return min(h.x, c);
}`,
  siembra: /* wgsl */`
fn siembra(p: vec2f, h: f32, N: vec3f, hum: f32, hue: f32) -> array<f32, 8> {      // abeto, esbelto, mata, piedra, frondoso, seco, abeto joven
  let m = rug(p / 230., 80).x + .5 * rug(p / 71., 81).x; let ll = sua(.60, .80, N.y); let alt = sua(780., 560., h + m * 130.); let ori = sua(1.2, 3.5, h);
  let bo = ll * alt * ori * sua(-.32, .12, m + hum * .5 + sua(20., 90., h) * .28); let li = ll * ori * (1. - bo);
  let fr = sua(-.05, .3, rug(p / 150., 82).x) * sua(170., 50., h); let ce = sua(-.3, .2, rug(p / 47., 83).x);
  return array<f32, 8>(bo * .42 * (1. - fr * .75), bo * .34 * (1. - fr * .6), li * alt * .22 * sua(-.2, .4, m + .3), max(li * .035, sua(.9, .6, N.y) * sua(.5, .62, N.y) * .10), bo * fr * .42, bo * .012, (bo * .12 + li * alt * .10) * ce, 0.);
}`,
  especies: [{ modelo: 'abeto', alto: [12, 36], tinte: [0.034, 0.054, 0.027] }, { modelo: 'esbelto', alto: [8, 29], tinte: [0.043, 0.062, 0.03] }, { modelo: 'mata', alto: [1.2, 3.4], tinte: [0.07, 0.088, 0.026], vista: 700 }, { modelo: 'piedra', alto: [1, 6.5], tinte: [0.24, 0.235, 0.22], vista: 1100 }, { modelo: 'frondoso', alto: [8, 19], tinte: [0.066, 0.088, 0.028] }, { modelo: 'seco', alto: [9, 20], tinte: [0.2, 0.18, 0.16], vista: 1200 }, { modelo: 'abeto', alto: [2.5, 9], tinte: [0.042, 0.066, 0.03], vista: 1500 }],
  materia: /* wgsl */`
fn materia(p: vec3f, N: vec3f, hum: f32, hue: f32, ru: f32, bo: f32) -> Mat {
  var m: Mat; m.roca = 1; m.eR = 7.; m.tR = vec3f(1.62, 1.58, 1.52); m.s1 = 3; m.e1 = 17.; m.t1 = vec3f(.80, .80, .55); m.s2 = 4; m.e2 = 3.6; m.t2 = vec3f(.55, .50, .34); m.rug = .92; m.copa = vec3f(.020, .034, .018);
  m.kR = smoothstep(.80, .62, N.y + (ru - .5) * .5 + (hue - .5) * -.35); m.k2 = sat(bo * 1.1 + smoothstep(3.5, .8, p.y) * 1.2 + hum * .4 - .15 + (ru - .5) * .8);
  let al = smoothstep(520., 760., p.y + (ru - .5) * 240.); if (p.y < 6.) { let gv = smoothstep(4.2, 2.2, p.y + (ru - .5) * 3.); if (gv > .02) { m.s2 = 2; m.e2 = 9.; m.t2 = vec3f(1.35, 1.30, 1.2); m.k2 = max(m.k2 * (1. - gv), gv); m.kR *= 1. - gv; } }
  m.t1 = mix(m.t1, vec3f(.95, .88, .66), al);
  let ni = smoothstep(760., 1000., p.y + (ru - .5) * 260. - N.z * 90.) ; let kn = ni * smoothstep(.50, .70, N.y + ni * .1); if (kn > .02) { m.s2 = 6; m.e2 = 21.; m.t2 = vec3f(4.1, 4.25, 4.5); m.k2 = kn; m.kR *= 1. - kn; m.rug = mix(m.rug, .6, kn); }
  return m;
}`,
};
