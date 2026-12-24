// El fondo de la escena 8 en WGSL, sin motor: la Tierra vista desde 400 km sobre el Mediterráneo, su aire, el sol y las estrellas.
//   COMUN + FONDO: orbitaFondo(d, s, px, tDia, tLuz, sm) → color lineal
//     d: hacia dónde mira el píxel, en los ejes de la escena (Y arriba, la cámara mira a -Z) · s: segundo de la escena · px: radianes que ocupa un píxel
//     tDia: assets/tierra-dia.webp (raíz cuadrada del color) · tLuz: assets/tierra-luz.webp (R luces de noche, G relieve de las nubes, B mar). Las dos, sin convertir a lineal al cargarlas
//     tPal, pal, pC, pX, pY: la palabra escrita en la Tierra (palabra.js). pX y pY ya van divididos por su medio tamaño en radios de la Tierra
// Va detrás de todo. Las fotos están en acimut y ángulo bajo el horizonte alrededor de 39,5 N 7 E: ver tools/geo.py.
const n = (x) => { const s = x.map((v) => v.toFixed(6)); return `vec3f(${s.join(', ')})`; }, G = Math.PI / 180;
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norma = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mas = (a, x, b, y, c, z) => a.map((_, i) => a[i] * x + b[i] * y + c[i] * z);

// cabeceo: cuánto queda el horizonte real (la horizontal, no el borde) por encima del centro; ladeo: inclinación; acimut del centro y del sol; alto del sol sobre el borde
export const VISTA = { cabeceo: 32.6, ladeo: 5, acimut: 276, sol: 296, solAlto: 1.7, alto: 400, radio: 6371 };
const V = VISTA, HOR = Math.acos(V.radio / (V.radio + V.alto)) / G;
export const ARRIBA = [Math.sin(V.ladeo * G) * Math.cos(V.cabeceo * G), Math.cos(V.ladeo * G) * Math.cos(V.cabeceo * G), Math.sin(V.cabeceo * G)];
const FRENTE = norma([0, 0, -1].map((v, i) => v - punto([0, 0, -1], ARRIBA) * ARRIBA[i])), DERECHA = cruz(FRENTE, ARRIBA);
const gira = (az) => mas(FRENTE, Math.cos(az * G), DERECHA, Math.sin(az * G), ARRIBA, 0);
/** Hacia el sol, en los ejes de la escena. */
export const SOL = (() => { const a = (V.solAlto - HOR) * G; return norma(mas(gira(V.sol - V.acimut), Math.cos(a), ARRIBA, Math.sin(a), ARRIBA, 0)); })();
// rumbo de la nave: hacia la derecha y un poco adelante, a 7,66 km/s; en la escena va a un tercio, para que la palabra no se escape del encuadre
const EJE = cruz(ARRIBA, norma(mas(DERECHA, .93, FRENTE, .36, ARRIBA, 0))), VEL = 7.66 / (V.radio + V.alto);

export const COMUN = /* wgsl */`
const oUP = ${n(ARRIBA)}; const oFR = ${n(FRENTE)}; const oDE = ${n(DERECHA)}; const oSOL = ${n(SOL)}; const oEJE = ${n(EJE)};
const oR = ${V.radio.toFixed(1)}; const oH = ${V.alto.toFixed(1)}; const oHOR = ${(HOR * G).toFixed(6)}; const oGH = ${(HOR * G).toFixed(6)};
const oRAY = vec3f(.0058, .0135, .0331); const oMIE = .0045; const oOZO = vec3f(.00065, .00188, .00009);
fn oHash(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn oGiro(v: vec3f, a: f32) -> vec3f { return v * cos(a) + cross(oEJE, v) * sin(a) + oEJE * dot(oEJE, v) * (1. - cos(a)); }
// luz del sol que llega a una altura h con el sol a la elevación e (radianes): aire atravesado, con la curva de la Tierra
fn oLlega(h: f32, e: f32) -> vec3f {
  let x = sin(e); let cR = 1. / (max(x, 0.) + .15 * pow(max(.02, 1.6386 + e) * 1.0, -1.253) * .55 + .012);
  let baja = max(0., -e); let hm = max(0., h - (oR + h) * (1. - cos(baja))); // a qué altura pasa rozando el rayo
  let k = select(vec2f(exp(-h / 8.), exp(-h / 1.3)) * vec2f(8., 1.3) * cR, vec2f(exp(-hm / 8.) * 8. * 75., exp(-hm / 1.3) * 1.3 * 110.) * .55, e < 0.);
  let tierra = smoothstep(-.0015, .0035, e + acos(oR / (oR + max(h, .01))));
  return exp(-(oRAY * k.x + oMIE * k.y + oOZO * min(cR, 38.) * 6.)) * tierra;
}
`;
export const FONDO = /* wgsl */`fn orbitaFondo(d0: vec3f, s: f32, px: f32, tDia: texture_2d<f32>, tLuz: texture_2d<f32>, sm: sampler, tPal: texture_2d<f32>, pal: vec4f, pC: vec3f, pX: vec3f, pY: vec3f) -> vec3f {
  let d = normalize(d0); let ro = oUP * (oR + oH); let b = dot(ro, d); let c = dot(ro, ro) - oR * oR; let disc = b * b - c; let toca = disc > 0. && b < 0.;
  let TOP = 85.; let cT = dot(ro, ro) - (oR + TOP) * (oR + TOP); let dT = b * b - cT;
  var col = vec3f(0.);
  // estrellas: pocas, la luz del borde las apaga
  let q = d * 210.; let ce = floor(q); let r = oHash(ce); let est = ce + .5 + (vec3f(oHash(ce + 7.), oHash(ce + 13.), oHash(ce + 29.)) - .5) * .7; let ang = length(normalize(est) - d);
  col += step(.988, r) * pow(fract(r * 917.), 5.) * mix(vec3f(1., .8, .6), vec3f(.7, .85, 1.), fract(r * 331.)) * exp(-pow(ang / max(px * .75, .00045), 2.)) * .5;
  // sol
  let mu = dot(d, oSOL); let as_ = acos(min(mu, 1.)); col += vec3f(1., .86, .62) * (300. * smoothstep(.0062, .0050, as_));
  // tramo de aire
  var tr = vec3f(1.); var luz = vec3f(0.);
  if (dT > 0.) {
    let t0 = max(0., -b - sqrt(dT)); let t1 = select(-b + sqrt(dT), -b - sqrt(max(disc, 0.)), toca);
    let fR = .0597 * (1. + mu * mu); let g = .8; let fM = .1194 * ((1. - g * g) * (1. + mu * mu)) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5));
    let N = 18; let dt = (t1 - t0) / f32(N);
    for (var i = 0; i < N; i++) {
      let t = t0 + (f32(i) + .5) * dt; let p = ro + d * t; let l = length(p); let h = l - oR; let u = p / l;
      let den = vec2f(exp(-h / 8.), exp(-h / 1.3)); let lej = acos(clamp(dot(u, oUP), -1., 1.)) / oGH; let e = asin(clamp(dot(u, oSOL), -1., 1.)) + ELEVA * max(0., 1. - lej);
      let ll = oLlega(max(h, 0.), e); let ex = (oRAY * den.x + oMIE * den.y) * dt;
      let multi = oRAY * den.x * .014 * smoothstep(-.16, .12, e) * vec3f(.75, .95, 1.25);
      luz += tr * exp(-ex * .5) * dt * ((oRAY * den.x * fR + oMIE * den.y * fM) * ll * 22. + multi * 6.);
      tr *= exp(-ex);
    }
  }
  if (!toca) { return col * tr + luz; }
  let hit = (ro + d * (-b - sqrt(max(disc, 0.)))) / oR; let v = oGiro(hit, s * ${(VEL * .35).toFixed(8)}); // la nave avanza, así que el suelo se va
  let cg = dot(v, oUP); let ga = acos(clamp(cg, -1., 1.)); let az = atan2(dot(v, oDE), dot(v, oFR)) + ${((V.acimut - 280) * G).toFixed(6)};
  let de = atan2(oR + oH - oR * cg, oR * sin(ga)); let uv = vec2f(az / ${(100 * G).toFixed(6)} + .5, clamp((de - oHOR) / (${(59 * G).toFixed(6)} - oHOR), .001, .999)); let uvm = vec2f(1. - abs(1. - abs(uv.x)), uv.y);
  let lod = max(0., log2(px / .000325) - .35);
  let a = textureSampleLevel(tDia, sm, uvm, lod).rgb; let k = textureSampleLevel(tLuz, sm, uvm, lod).rgb; let alb = a * a;
  let e = asin(clamp(dot(hit, oSOL), -1., 1.)) + ELEVA * max(0., 1. - acos(clamp(dot(hit, oUP), -1., 1.)) / oGH);
  let nub = smoothstep(.12, .5, min(alb.r, min(alb.g, alb.b)));
  // las nubes van altas: les da el sol cuando el suelo ya no lo tiene
  let sl = oLlega(mix(.05, 7., nub), e) * 22. * .32; let cielo = vec3f(.32, .5, 1.) * .55 * smoothstep(-.2, .15, e) + vec3f(.012, .017, .032);
  let coseno = mix(max(sin(e) + .06, 0.), k.g * 1.25 * smoothstep(-.07, .03, e), .35 + .65 * nub);
  var su = alb * (sl * coseno * 1.5 + cielo * .8);
  // el mar: refleja el cielo, y el sol en un camino
  let nn = hit; let hv = normalize(oSOL - d); let ca = max(dot(nn, hv), 0.); let ta = (1. - ca * ca) / max(ca * ca, 1e-4); let fr = .02 + .98 * pow(1. - max(dot(-d, nn), 0.), 5.);
  let br = exp(-ta / .018) * .9 + exp(-ta / .09) * .10; su += k.b * (min(fr, .5) * cielo * .5 + oLlega(.05, max(e, .015)) * br * 1.6 * smoothstep(-.1, .02, e));
  // ciudades
  let no = 1. - smoothstep(-.10, .10, e); let ci = pow(k.r, 2.3); su += mix(vec3f(1., .55, .22), vec3f(1., .82, .58), smoothstep(.15, .9, k.r)) * ci * 5.5 * (.12 + .88 * no);
  // ARENITA, de arena que todavía brilla. pal: x cuánto va escrito (0 a 1), y brillo
  let pg = v - pC; let pu = vec2f(dot(pg, pX), dot(pg, pY));
  if (pal.x > 0. && dot(v, pC) > .9 && abs(pu.x) < 1. && abs(pu.y) < 1.) {
    let w = textureSampleLevel(tPal, sm, pu * .5 + .5, 0.).rg; let gr = pu * vec2f(620., 150.); let g1 = oHash(vec3f(floor(gr), 3.)); let g2 = oHash(vec3f(floor(gr * .37), 9.));
    let hay = 1. - smoothstep(pal.x - .012, pal.x, w.g); let di = w.r + (g2 - .5) * .10; let surco = 1. - smoothstep(.20, .34, di); let borde = exp(-pow((di - .30) / .09, 2.)); let polvo = pow(max(0., 1. - w.r), 2.2);
    let reciente = exp(-max(0., pal.x - w.g) * 16.); let marco = smoothstep(1., .9, abs(pu.x)) * smoothstep(1., .8, abs(pu.y));
    let arena = vec3f(1., .56, .17) * (surco * (.55 + .5 * g1 + 1.6 * step(.965, g1)) + borde * .9 + polvo * .13); let ascua = vec3f(1., .42, .10) * reciente * (surco * 3.2 + polvo * .5);
    su = mix(su, su * .35, surco * hay * marco) + (arena * pal.y + ascua) * hay * marco * (1. - .45 * nub);
  }
  return su * tr + luz;
}`.replaceAll('ELEVA', '.215');
