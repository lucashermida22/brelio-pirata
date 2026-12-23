// El valle de Yosemite, medido desde el aire: relieve a 2 m, color de la roca y altura de cada árbol. 8 km de lado, y 32 km alrededor con menos detalle.
// Origen: UTM 11N, este 267600, norte 4179400, cota 1200 m. x crece al este y z al sur. Los ficheros los hace tools/yosemite.py.
export default {
  id: 'sierra', nombre: 'Sierra', agua: -60, techo: 2200, cielo: 43, exposicion: 0.56, musgo: 0.35,
  camara: { auto: 0.2 },
  sol: { dir: [-0.56, 0.62, 0.55], color: [11, 9.9, 8.4] },
  aire: { densidad: 0.000014, alto: 900, color: [1, 1, 1], nubes: 0.36 },
  ruta: [[-3560, 1500], [-3000, 1560], [-2300, 1500], [-1500, 1330], [-800, 1080], [0, 1080], [800, 960], [1600, 760], [2300, 480], [2800, 20], [3300, -480], [3650, -760]],
  fondo: { lugar: 'yosemite', cero: 1200 },      // las montañas de fuera del cuadro, hasta 95 km: motor/webgpu/lejos
  mapa: {
    alto: new URL('../assets/yosemite/alto.webp', import.meta.url).href, fino: new URL('../assets/yosemite/fino.webp', import.meta.url).href, copa: new URL('../assets/yosemite/copa.webp', import.meta.url).href,
    suelo: new URL('../assets/yosemite/suelo.webp', import.meta.url).href, lejos: new URL('../assets/yosemite/lejos.webp', import.meta.url).href, sueloL: new URL('../assets/yosemite/sueloL.webp', import.meta.url).href,
    nivel: [-45.7599983215332, -44.040000915527344, -42.22999954223633, -40.86000061035156, -39.220001220703125, -36.97999954223633, -34.66999816894531, -32.709999084472656, -31.329999923706055, -30.690000534057617, -30.31999969482422, -29.670000076293945, -28.690000534057617, -27.690000534057617, -26.889999389648438, -26.040000915527344, -25.079999923706055, -24.40999984741211, -24.1299991607666, -23.940000534057617, -23.670000076293945, -23.219999313354492, -22.56999969482422, -21.940000534057617, -21.440000534057617, -20.959999084472656, -20.40999984741211, -19.940000534057617, -19.709999084472656, -19.520000457763672, -19.079999923706055, -18.309999465942383, -17.469999313354492, -16.969999313354492, -16.709999084472656, -16.31999969482422, -15.670000076293945, -14.920000076293945, -14.239999771118164, -13.609999656677246, -13.039999961853027, -12.199999809265137, -10.930000305175781, -9.720000267028809, -9.069999694824219, -8.850000381469727, -8.65999984741211, -8.130000114440918, -7.179999828338623, -5.909999847412109, -4.369999885559082, -2.9600000381469727, -1.9700000286102295, -1.2899999618530273, -0.699999988079071, 0.029999999329447746, 0.8500000238418579, 1.5, 1.7799999713897705, 1.850000023841858, 1.8600000143051147, 1.8600000143051147, 1.8600000143051147, 1.8700000047683716, 1.8700000047683716, 1.8700000047683716, 1.8700000047683716, 1.8700000047683716, 1.8899999856948853, 1.940000057220459, 1.9900000095367432, 2.0199999809265137, 2.0299999713897705, 2.0399999618530273, 2.069999933242798, 2.109999895095825, 2.1600000858306885, 2.240000009536743, 2.3299999237060547, 2.390000104904175, 2.4200000762939453, 2.450000047683716, 2.5199999809265137, 2.5999999046325684, 2.6500000953674316, 2.6700000762939453, 2.680000066757202, 2.700000047683716, 2.7200000286102295, 2.7300000190734863, 2.7300000190734863, 2.7300000190734863, 2.7300000190734863, 2.7300000190734863, 2.7300000190734863, 2.740000009536743, 2.75, 2.759999990463257, 2.7799999713897705, 2.809999942779541, 2.8499999046325684, 2.869999885559082, 2.9000000953674316, 3.009999990463257, 3.2300000190734863, 3.490000009536743, 3.640000104904175, 3.680000066757202, 3.680000066757202, 3.680000066757202, 3.680000066757202, 3.690000057220459, 3.690000057220459, 3.700000047683716, 3.7200000286102295, 3.799999952316284, 3.950000047683716, 4.059999942779541, 4.130000114440918, 4.21999979019165, 4.349999904632568, 4.5, 4.610000133514404, 4.739999771118164, 4.940000057220459, 5.190000057220459, 5.400000095367432, 5.519999980926514, 5.559999942779541],
  },
  siembra: /* wgsl */`
fn siembra(p: vec2f, h: f32, N: vec3f, hum: f32, hue: f32) -> array<f32, 8> {      // abeto, esbelto, frondoso, seco, mata, piedra, joven, joven2
  let co_ = mapa(p, 0.); let c = co_.a; let lu_ = dot(co_.rgb, vec3f(.3, .6, .1)); let cae = h - min(min(alto(p + vec2f(9., 0.)), alto(p - vec2f(9., 0.))), min(alto(p + vec2f(0., 9.)), alto(p - vec2f(0., 9.))));      // cuánto baja el suelo a 9 m: en una repisa o en un borde no se planta
  let d = .22 * c * 1.25 + 1.5; let bo = sua(2., 5., c) * min(20.9 / (.75 * d * d), .96) * sua(.45, .62, N.y) * sua(17., 11., cae);
  let m = rug(p / 210., 80).x + .5 * rug(p / 61., 81).x; let fr = max(sua(15., 8., c) * sua(.97, .88, N.y) * .5, sua(.15, .5, m) * .2) * sua(9., 5., cae); let li = (1. - bo) * sua(1.5, 4., h - nivel(p.x));
  let jo = sua(17., 9., c); let co = bo * (1. - fr) * .97; let me = sua(-.5, .5, m);
  let gr = rug(p / 47., 84).x + .55 * rug(p / 13., 85).x; let mat = (.75 * sua(.22, .5, gr) + .012) * sua(7., 4., cae) * sua(.24, .15, lu_ - .04 * gr);      // matas en corros, casi ninguna suelta, y no en roca pelada
  return array<f32, 8>(co * (1. - jo) * me, co * (1. - jo) * (1. - me), bo * fr, bo * .008, li * mat, li * sua(12., 7., cae) * (.006 + .16 * sua(.93, .8, N.y) * sua(.55, .7, N.y) * sua(.2, .45, m + .3)), co * jo * me, co * jo * (1. - me));
}`,
  especies: [{ modelo: 'abeto', alto: [4, 52], copa: 1.3, tinte: [0.42, 0.36, 0.25] }, { modelo: 'esbelto', alto: [4, 56], copa: 1.4, tinte: [0.5, 0.42, 0.28] }, { modelo: 'frondoso', alto: [3.5, 22], copa: 1.1, tinte: [0.42, 0.35, 0.28] }, { modelo: 'seco', alto: [6, 30], copa: 1.1, tinte: [0.8, 0.76, 0.7], vista: 1500 }, { modelo: 'mata', alto: [0.6, 4.4], tinte: [0.66, 0.66, 0.44], vista: 2600 }, { modelo: 'piedra', alto: [0.7, 4.5], tinte: [0.12, 0.116, 0.105], vista: 1100 }, { modelo: 'joven', alto: [3, 18], copa: 1.2, tinte: [0.48, 0.4, 0.26] }, { modelo: 'joven2', alto: [3, 18], copa: 1.15, tinte: [0.52, 0.43, 0.29] }],
  menudo: [{ modelo: 'helecho', alto: [0.35, 0.95], tinte: [0.75, 0.8, 0.6] }, { modelo: 'brote', alto: [0.2, 0.5], tinte: [0.42, 0.5, 0.5] }, { modelo: 'piedra', alto: [0.12, 0.7], tinte: [0.12, 0.115, 0.1] }],
  poneMenudo: /* wgsl */`
fn menudo(p: vec3f, N: vec3f, hum: f32, hue: f32, col: vec4f) -> array<f32, 4> {      // helechos a la sombra, brotes en los claros, piedras donde asoma la roca y junto al río
  let m = rug(p.xz / 13., 71).x; let m2 = rug(p.xz / 5., 72).x; let so = smoothstep(4., 14., col.a); let l = dot(col.rgb, vec3f(.3, .6, .1)); let seco = smoothstep(.8, 2., p.y - nivel(p.x)); let li = smoothstep(.75, .9, N.y) * seco * smoothstep(.19, .13, l);
  return array<f32, 4>(li * so * smoothstep(.05, .5, m + m2 * .5) * .6, li * .10 * smoothstep(-.1, .4, m2), max(.025, max(.22 * smoothstep(.13, .2, l), .3 * (1. - seco)) * smoothstep(-.3, .5, m2)) * smoothstep(.55, .75, N.y), 0.);
}`,
  hierba: /* wgsl */`
fn hierba(p: vec3f, N: vec3f, hum: f32, hue: f32, col: vec4f) -> vec3f {      // prado al aire libre, ralo bajo los árboles, nada en la roca ni en la grava del río
  let l = dot(col.rgb, vec3f(.3, .6, .1)); let m = rug(p.xz / 23., 61).x; let m2 = rug(p.xz / 4.3, 62).x; let so = smoothstep(3., 12., col.a); let suelo = smoothstep(.86, .95, N.y) * smoothstep(.17, .115, l) * smoothstep(1.4, 2.8, p.y - nivel(p.x) + m2);
  return vec3f(suelo * mix(.25 + .75 * smoothstep(-.7, .3, m + m2 * .7), .38 * smoothstep(.0, .5, m + m2), so), mix(.46, .24, so) * (1. + .5 * m), .62 + .35 * m - .25 * so - hum * .3);
}`,
  materia: /* wgsl */`
fn materia(p: vec3f, N: vec3f, hum: f32, hue: f32, ru: f32, bo: f32) -> Mat {
  let pared = smoothstep(.72, .5, N.y); let c = mapa(p.xz, max(max(log2(distance(p, M.cam.xyz) / 3000.), 0.), pared * 3.5)).rgb; let l = dot(c, vec3f(.3, .6, .1));      // en la pared, cada punto de la foto aérea es una columna entera
  var m: Mat; m.cer = vec3i(10, 11, 13); m.roca = select(8, 9, ru > .5); m.eR = select(20., 12.6, ru > .5); let gris = vec3f(.25, .245, .235) * mix(.8, 1.15, smoothstep(.35, .65, ru)); m.tR = mix(c, gris, pared * .8) / .18;
  m.s1 = 3; m.e1 = 17.; m.t1 = mix(c, vec3f(.15, .125, .085), .2) / .18; m.s2 = 4; m.e2 = 3.6; m.t2 = mix(vec3f(.085, .068, .042), vec3f(.085, .08, .045), smoothstep(.45, .6, ru)) / .18; m.rug = .92; m.copa = vec3f(.027, .032, .018);
  let pel = smoothstep(.15, .24, l);      // roca pelada, vista desde arriba
  m.kR = max(smoothstep(.80, .64, N.y + (ru - .5) * .3), pel * .9); m.k2 = sat(max(bo * 1.2, smoothstep(.985, .998, N.y) * .8) + hum * .3 - pel + (ru - .5) * .5);
  let le = smoothstep(900., 3000., distance(p, M.cam.xyz)); m.t1 = mix(m.t1, c / .18, le); m.k2 *= 1. - le;      // de lejos manda el color medido: la hierba supuesta lo volvía todo pradera
  let gv = smoothstep(2.6, .9, p.y - nivel(p.x) + (ru - .5) * 2.); if (gv > .5) { m.cer.y = 10; m.s2 = 2; m.e2 = 9.; m.t2 = vec3f(.24, .225, .2) / .18; m.k2 = gv * 2. - 1.; } else { m.k2 *= 1. - 2. * gv; } m.kR *= 1. - gv;      // se pasa por la tierra: cambiar de golpe un segundo suelo por otro dejaba una raya
  let ni = smoothstep(1350., 1750., p.y + (ru - .5) * 500. - N.z * 200.) * smoothstep(.55, .75, N.y); if (ni > .5) { m.cer.y = 0; m.s2 = 6; m.e2 = 21.; m.t2 = vec3f(3.9, 4.05, 4.3); m.k2 = ni * 2. - 1.; } else { m.k2 *= 1. - 2. * ni; } m.kR *= 1. - ni;
  return m;
}`,
};
