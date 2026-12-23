// Desierto de dunas con mesas rojas. Sin agua.
export default {
  id: 'dunas', nombre: 'Dunas', agua: null, suaviza: true, musgo: 0,
  sol: { dir: [0.62, 0.30, 0.725], color: [12, 8.8, 5.6] },
  aire: { densidad: 0.00009, alto: 260, color: [1.25, 1, 0.74], nubes: 0.38 },
  eje: (z) => [300 * Math.sin(z / 1100), z],
  altura: /* wgsl */`
fn duna(p: vec2f, l: f32, s: i32) -> f32 { let w = fbm(p / (l * 3.1), 2, s).x * l * 1.5; let x = (p.x * .82 + p.y * .57 + w) / l; let f = fract(x); let y = select((1. - f) / .28, f / .72, f < .72); return pow(y, 1.35) * (.45 + .55 * sua(-.3, .3, rug(p / (l * 1.9), s + 3).x)); }
fn mesa(p: vec2f) -> f32 { let d = abs(p.x - 300. * sin(p.y / 1100.)); return fbm(p / 1250. + 3., 4, 21).x + .16 * sua(200., 700., d) - .30 * sua(260., 90., d); }
fn altura(p: vec2f) -> f32 {
  let a = duna(p, 330., 1) * 48. + duna(p, 74., 5) * 6. + fbm(p / 900., 2, 15).x * 40.; let e = 5.; let k = vec3f(mesa(p), mesa(p + vec2f(e, 0.)), mesa(p + vec2f(0., e))); let u = (k.x - .13) * 1700.; var h = vec3f(clamp(u, -60., 330.), 0., 0.);
  if (u > -60. && u < 420.) { h = vec3f(h.x, (k.yz - k.x) / e * 1700.); h = erosiona(h, p, 210., 5, .15, 44); h.x = min(h.x, 300. + 24. * rug(p / 400., 31).x); let q = h.x + 9. * rug(p / 140., 32).x; h.x += (escalones(q, 47., .82) - q) * .85 * sua(0., 40., h.x) + fbm(p / 26., 4, 33).x * 7.; }
  let t = sua(-12., 18., h.x - a * .3); return mix(a, max(h.x + a * .3, a * .6), t);
}`,
  siembra: /* wgsl */`
fn siembra(p: vec2f, h: f32, N: vec3f, hum: f32, hue: f32) -> array<f32, 8> { let m = rug(p / 160., 80).x; let pie = sua(.06, .3, hum) * sua(.8, .95, N.y); return array<f32, 8>(0., pie * .02 * sua(-.1, .3, m), pie * .10 * sua(-.3, .3, m), sua(.62, .72, N.y) * sua(.93, .80, N.y) * .035 + pie * .02, 0., 0., 0., 0.); }`,
  especies: [{ modelo: 'frondoso', alto: [5, 9], tinte: [0.10, 0.075, 0.03] }, { modelo: 'seco', alto: [4, 8], tinte: [0.1, 0.09, 0.07], vista: 900 }, { modelo: 'mata', alto: [0.7, 1.8], tinte: [0.21, 0.115, 0.055], vista: 600 }, { modelo: 'piedra', alto: [1, 8], tinte: [0.26, 0.13, 0.07], vista: 1300 }],
  materia: /* wgsl */`
fn materia(p: vec3f, N: vec3f, hum: f32, hue: f32, ru: f32, bo: f32) -> Mat {
  var m: Mat; m.roca = 1; m.eR = 9.; m.tR = mix(vec3f(1.55, .86, .54), vec3f(1.8, 1.12, .74), smoothstep(.45, .55, fract(p.y / 63. + ru * .4))); m.s1 = 5; m.e1 = 9.; m.t1 = vec3f(2.35, 1.42, .74); m.s2 = 4; m.e2 = 5.; m.t2 = vec3f(1.6, .92, .52); m.rug = .9; m.copa = vec3f(.1, .08, .04);
  m.kR = smoothstep(.70, .52, N.y + (ru - .5) * .3); m.k2 = smoothstep(.25, .7, hum + (ru - .5) * .6) * .8; return m;
}`,
};
