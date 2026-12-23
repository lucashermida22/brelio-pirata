// Estilos de dibujo: qué estilo toca a cada punto, aplanar y entintar, y revelado de cada estilo.
// Los números son los de NOMBRES en index.js: 0 foto, 1 anime, 2 jojo, 3 manga, 4 grabado, 5 cubos, 6 neon.
export const ESTILO = /* wgsl */`
struct Estilo {
  mundo: vec4f,    // de qué estilo a cuál: mundo (xy) y dragón (zw)
  agua: vec4f,     // de qué estilo a cuál el lago (xy), paleta, rayas de velocidad
  frente: vec4f,   // tipo (0 de golpe, 1 onda en el mundo, 2 cortina en la imagen), avance de 0 a 1, ángulo, reloj a saltos
  centro: vec4f,   // de dónde sale la onda (metros) y hasta dónde llega
  zona: vec4f,     // esfera con estilo propio: centro y radio
  mas: vec4f,      // estilo de la zona, exposición, letras, relación de aspecto
  franjas: vec4f,  // estilo de cada franja, si el frente es de tipo 3
  bordes: vec4f,   // por dónde va cada borde en la imagen (0 a 1) e inclinación
  foco: vec4f,     // dragón en la imagen (0 a 1), su tamaño y si la zona es solo suya
  quien: array<vec4f, 2>,      // hasta ocho personajes, cada uno con lo suyo: de qué estilo por 8 más a cuál; -1, como la criatura
};
@group(0) @binding(16) var<uniform> Es: Estilo;
struct Toca { e: i32, d: f32 };    // estilo y distancia con signo al frente; 1e3, si ahí no hay frente
// Capas: -1 lago, 0 mundo, 1 criatura, 2 criatura ya dibujada; 10 a 17, personajes; 20 a 27, personajes ya dibujados
fn dibujada(capa: f32) -> bool { return (capa > 1.5 && capa < 2.5) || capa > 19.5; }
fn estiloDe(capa: f32, p: vec3f, uv: vec2f) -> Toca {
  var par = Es.mundo.xy; if (capa > .5) { par = Es.mundo.zw; } else if (capa < -.5) { par = Es.agua.xy; }
  if (capa > 9.5) { let n = i32(capa + .5) % 10; let q = Es.quien[n / 4][n % 4]; if (q > -.5) { par = vec2f(floor(q / 8.), q % 8.); } }
  var o: Toca; let k = Es.frente.y;
  if (Es.frente.x > 2.5) {      // hasta cuatro franjas, cada una de un estilo
    let x = uv.x + (uv.y - .5) * Es.bordes.w + .006 * sin(uv.y * 23. + M.t.x * 5.) + .004 * sin(uv.y * 51. - M.t.x * 7.); o.d = 1e3; var n = 0;
    for (var i = 0; i < 3; i++) { let b = x - Es.bordes[i]; if (b > 0.) { n = i + 1; } if (abs(b) < abs(o.d) && Es.bordes[i] > 0. && Es.bordes[i] < 1.) { o.d = b; } } o.e = i32(Es.franjas[n] + .5); return o; }
  var d = 1.; let r = k * k * Es.centro.w / max(1. - pow(k, 6.), 1e-3);      // d < 0: ya ha pasado el frente; la onda acaba corriendo hasta el horizonte
  if (Es.frente.x < .5) { d = select(1., -1., k >= .5); }
  else if (Es.frente.x < 1.5) {
    // una burbuja: cuenta lo que se ve a través de ella, no solo lo que toca. Lo que queda por delante no cambia
    let al = p - M.cam.xyz; let la = max(length(al), 1e-3); let ra = al / la; let q = M.cam.xyz + ra * clamp(dot(Es.centro.xyz - M.cam.xyz, ra), 0., la) - Es.centro.xyz; let l = length(q);
    let n = textureSampleLevel(tRui, sRep, q / max(l, .01) * .55 + Es.frente.w * .013, 0.).b - .5; d = l * (1. + n * .45) - r; }
  else {
    let q = (uv - .5) * vec2f(Es.mas.w, 1.); let di = vec2f(cos(Es.frente.z), sin(Es.frente.z)); let a = dot(q, di); let b = dot(q, vec2f(-di.y, di.x));
    let n = textureSampleLevel(tRui, sRep, vec3f(b * 1.7, a * .22, Es.frente.w * .031), 0.).b - .5; let m = abs(di.x) * Es.mas.w * .5 + abs(di.y) * .5 + .12; d = a + n * .16 - (k * 2. - 1.) * m; }
  if (k <= 0.) { d = 1e3; } if (k >= 1.) { d = -1e3; }
  o.e = i32(select(par.x, par.y, d < 0.) + .5); o.d = select(1e3, d, abs(par.x - par.y) > .5);
  if (Es.zona.w > 0. && (Es.foco.w < .5 || abs(capa - 1.) < .5)) { let z = length(p - Es.zona.xyz) - Es.zona.w; if (z < 0.) { o.e = i32(Es.mas.x + .5); o.d = 1e3; } }
  return o;
}
// Luz por escalones para un material: color base sin detalle, cuánto da el sol y cuánto mira a cámara.
fn cel(c: vec3f, sol: f32, canto: f32, oc: f32, bri: f32) -> vec3f {
  let base = c / max(max(c.r, max(c.g, c.b)), .004); let v = clamp(sqrt(lum(c)) * 1.6 + .25, .35, 1.);
  let luz = smoothstep(.10, .13, sol) * step(.35, oc); let filo = smoothstep(.62, .66, canto) * step(-.2, sol);
  let e = mix(.10, .62, luz) + filo * .5; let t = mix(mix(base, vec3f(.55, .62, 1.), .35), base, luz);
  return (t * e * v + vec3f(1.1, 1., .85) * bri) / Es.mas.y;
}
`;

// ---------- aplanar y entintar, a resolución interna: el suavizado con memoria limpia luego las líneas ----------
export const TINTA = /* wgsl */`
@group(1) @binding(0) var tCol: texture_2d<f32>; @group(1) @binding(1) var tPro: texture_depth_2d;
fn lejos(d: f32) -> f32 { let n = M.cam.w; let f = M.f.w; return f * n / (d * (f - n) + n); }
fn rayo(s: vec2f) -> vec3f { let q = (s - M.jit.xy) * M.tam.zw * vec2f(2., -2.) + vec2f(-1., 1.); return M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; }
@group(1) @binding(2) var tMov: texture_2d<f32>;
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return V(vec4f(q * 2. - 1., 0., 1.)); }
fn col(i: vec2i) -> vec3f { return min(textureLoad(tCol, clamp(i, vec2i(0), vec2i(M.tam.xy) - 1), 0).rgb, vec3f(40.)); }
fn pr(i: vec2i) -> f32 { return textureLoad(tPro, clamp(i, vec2i(0), vec2i(M.tam.xy) - 1), 0); }
fn ca(i: vec2i) -> f32 { return textureLoad(tMov, clamp(i, vec2i(0), vec2i(M.tam.xy) - 1), 0).z; }
fn plano4(i: vec2i, paso: i32) -> vec3f {        // Kuwahara: de cuatro cuadros vecinos, el más liso
  var mejor = vec3f(0.); var suma = 0.;
  for (var q = 0; q < 4; q++) { let sx = select(-1, 1, (q & 1) == 1); let sy = select(-1, 1, q > 1); var m = vec3f(0.); var a = 0.; var b = 0.;
    for (var y = 0; y < 4; y++) { for (var x = 0; x < 4; x++) { let c = col(i + vec2i(x * sx, y * sy) * paso); let k = c / (1. + c); m += k; let l = lum(sqrt(k)); a += l; b += l * l; } }
    let v = max(b / 16. - a * a / 256., 0.); let w = 1. / pow(1e-3 + v * 40., 4.); mejor += m / 16. * w; suma += w; }
  let r = mejor / suma; return r / max(1. - r, vec3f(.02));
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let i = vec2i(v.s.xy); let d = pr(i); let capa = ca(i); let uv = v.s.xy * M.tam.zw; let p = M.cam.xyz + rayo(v.s.xy) * lejos(d); let to = estiloDe(capa, p, uv); let c0 = col(i);
  if (to.e == 0 || to.e == 5 || dibujada(capa)) { return vec4f(c0, 1.); }
  let gordo = select(select(1., 2., to.e != 1), 1.5, to.e == 4) * max(M.tam.y / 560., .75); let g = max(1, i32(gordo + .5));
  var c = c0; if (capa < .5) { c = plano4(i, max(1, i32(f32(select(2, 1, to.e == 1)) * M.tam.y / 560. + .5))); }
  // la profundidad al revés es recta sobre un plano: si se dobla, hay canto; si salta, hay silueta
  var sil = 0.; var can = 0.; var suelto = 1.; let dr = array<vec2i, 4>(vec2i(1, 0), vec2i(0, 1), vec2i(1, 1), vec2i(1, -1)); let dd = max(d, 1e-6);
  for (var k = 0; k < 4; k++) { let a = i + dr[k] * g; let b = i - dr[k] * g; let da = pr(a); let db = pr(b); let l = (d - (da + db) * .5) / dd; sil = max(sil, l); can = max(can, select(l, abs(l), capa > .5)); suelto = min(suelto, l); let sa = ca(a); let sb = ca(b); sil = max(sil, step(.6, max(capa - sa, capa - sb)) * step(.5, capa)); }
  let dra = step(.5, capa); let z = lejos(d);
  var t = smoothstep(mix(.05, .02, dra), mix(.12, .05, dra), sil); t = max(t, smoothstep(mix(.03, .006, dra), mix(.06, .016, dra), can) * mix(.6, .9, dra)); if (d <= 0.) { t = 0.; } t *= mix(1. - smoothstep(.02, .05, suelto), 1., dra);      // una mota suelta no se perfila
  t *= mix(clamp(1.3 - z / 700., .25, 1.), 1., dra);
  return vec4f(c, 1. - t);
}`;

// ---------- revelado por estilos ----------
// Necesita BASE_REVELA (acabado.wgsl.js) en el grupo 1: su revelado de foto es el del motor, tal cual.
export const REVELA_E = /* wgsl */`
@group(1) @binding(5) var tPro: texture_depth_2d; @group(1) @binding(6) var tLet: texture_2d<f32>;
fn lejos(d: f32) -> f32 { let n = M.cam.w; let f = M.f.w; return f * n / (d * (f - n) + n); }
fn h1(n: f32) -> f32 { return fract(sin(n * 91.345 + 7.1) * 47453.5453); }
var<private> ancho: f32 = .01;       // cuánto cambia la luz de un punto a otro: se mide una vez, fuera de los "si"
fn esc(x: f32, a: f32) -> f32 { return smoothstep(a - ancho, a + ancho, x); }
// Paletas propias: [mundo cálido, mundo frío, dragón cálido, dragón frío] × [sombra, medio, luz]
const PAL = array<vec3f, 36>(
  vec3f(.16,.03,.30), vec3f(.62,.12,.50), vec3f(1.,.80,.16),   vec3f(.10,.05,.34), vec3f(.30,.22,.72), vec3f(1.,.93,.62),   vec3f(.45,.02,.20), vec3f(1.,.27,.30), vec3f(1.,.78,.30),   vec3f(.02,.13,.24), vec3f(.05,.58,.55), vec3f(.62,1.,.72),
  vec3f(.02,.16,.22), vec3f(.05,.52,.50), vec3f(.98,.62,.70),   vec3f(.04,.10,.28), vec3f(.13,.42,.70), vec3f(.99,.86,.86),   vec3f(.30,.05,.38), vec3f(.72,.24,.80), vec3f(1.,.72,.92),   vec3f(.30,.06,.04), vec3f(.98,.50,.10), vec3f(1.,.94,.42),
  vec3f(.24,.02,.06), vec3f(.86,.14,.12), vec3f(1.,.66,.20),   vec3f(.20,.02,.12), vec3f(.70,.10,.26), vec3f(1.,.86,.52),   vec3f(.05,.12,.34), vec3f(.18,.48,.92), vec3f(.70,.95,1.),   vec3f(.12,.05,.26), vec3f(.46,.30,.82), vec3f(.92,.86,1.));
fn rampa(V: f32, calido: bool, dra: bool, a: f32, b: f32) -> vec3f { let k = i32(Es.agua.z + .5) * 12 + select(0, 6, dra) + select(3, 0, calido); return mix(mix(PAL[k], PAL[k + 1], esc(V, a)), PAL[k + 2], esc(V, b)); }
fn trama(p: vec2f, paso: f32, r: f32) -> f32 { let q = mat2x2f(.7071, -.7071, .7071, .7071) * p / paso; let f = fract(q) - .5; let w = .7 / paso; return smoothstep(r + w, r - w, length(f)); }
fn raya(p: vec2f, paso: f32, r: f32) -> f32 { let n = textureSampleLevel(tRui, sRep, vec3f(p / (paso * 60.), Es.frente.w * .07), 0.).b; let q = (p.x * .8 + p.y * .6) / paso + n * 1.6; let f = abs(fract(q) - .5); let w = .7 / paso; return smoothstep(r + w, r - w, f); }
fn velocidad(uv: vec2f, cuanto: f32) -> f32 {    // rayas que salen del dragón; saltan a 12 por segundo
  let q = (uv - Es.foco.xy) * vec2f(Es.mas.w, 1.); let l = length(q); let a = (atan2(q.y, q.x) / 6.2831853 + .5) * 150.; var m = 0.;
  for (var k = 0; k < 2; k++) { let x = a * (1. + f32(k) * .73) + Es.frente.w * f32(k + 1) * 3.7; let c = floor(x); let r = h1(c + Es.frente.w * 17. + f32(k) * 300.); let ini = Es.foco.z * 1.15 + .12 + r * .75; let an = .42 * sat((l - ini) * 1.8) * h1(c + 3.); m = max(m, step(1. - cuanto * .8, h1(c * 1.7 + Es.frente.w)) * step(ini, l) * step(abs(fract(x) - .5), an)); }
  return m;
}
fn letras(uv: vec2f) -> vec2f {                   // relleno y borde
  if (Es.mas.z < .01) { return vec2f(0.); } var r = vec2f(0.);
  for (var k = 0; k < 6; k++) { let f = f32(k); let lado = select(-1., 1., (k & 1) == 1); let tam = (.15 + .05 * h1(f + 2.)) * Es.mas.z; let tie = vec2f(h1(f * 3. + Es.frente.w), h1(f * 5. + Es.frente.w)) - .5;
    let c = vec2f(Es.foco.x + lado * (.17 + .11 * floor(f * .5) + Es.foco.z * .22), .20 + .23 * floor(f * .5) + .07 * h1(f + 9.)) + tie * .007; let an = lado * .16 + (h1(f + 5.) - .5) * .35; var q = (uv - c) * vec2f(Es.mas.w, 1.) / tam; q = mat2x2f(cos(an), sin(an), -sin(an), cos(an)) * q + .5;
    if (all(q > vec2f(0.)) && all(q < vec2f(1.))) { let t = textureSampleLevel(tLet, s, q, 0.); if (t.a > .01) { r = mix(r, t.rg, t.a); } } }
  return r;
}
fn papel(p: vec2f) -> f32 { let e = U.a.y / 1080.; let q = p / e; return textureSampleLevel(tRui, sRep, vec3f(q / vec2f(420., 60.), .2), 0.).b * .5 + textureSampleLevel(tRui, sRep, vec3f(q / vec2f(70., 300.), .7), 0.).a * .3 + textureSampleLevel(tRui, sRep, vec3f(q / 34., .4), 0.).b * .2; }
fn grano2(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453) - .5; }
fn revelada(c: vec3f) -> vec3f { return clamp(agx(c * U.b.x), vec3f(0.), vec3f(1.)); }
fn brochazo(u: vec2f, z: f32, c0: vec3f) -> vec3f {      // el mundo, a pinceladas en el sentido de la caída: la piedra deja de ser un sembrado de manchas
  let e = U.a.y / 1080.; let n = textureSampleLevel(tRui, sRep, vec3f(u * vec2f(Es.mas.w, 1.) * 1.3, .37), 0.).b - .5; let di = vec2f(n * 1.6 + .22, 1.) * 7. * e * U.a.zw; var a = c0 / (1. + c0); var w = 1.;
  for (var k = -5; k <= 5; k++) { if (k == 0) { continue; } let q = u + di * f32(k); let i = clamp(vec2i(q * M.tam.xy), vec2i(0), vec2i(M.tam.xy) - 1); let zq = lejos(textureLoad(tPro, i, 0)); let p = step(abs(zq - z), z * .12) * step(textureLoad(tV, i, 0).z, .5); let c = textureSampleLevel(tC, s, q, 0.).rgb; a += c / (1. + c) * p; w += p; }
  let r = a / w; return r / max(1. - r, vec3f(.02));
}
fn satura(c: vec3f, k: f32) -> vec3f { return clamp(mix(vec3f(lum(c)), c, k), vec3f(0.), vec3f(1.)); }

@fragment fn fs(v: V) -> @location(0) vec4f {
  let u = v.uv; let px = v.p.xy; let e = U.a.y / 1080.; let i = clamp(vec2i(u * M.tam.xy), vec2i(0), vec2i(M.tam.xy) - 1); let q = u * vec2f(2., -2.) + vec2f(-1., 1.); let ray = M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w;
  let d = textureLoad(tPro, i, 0); let capa = textureLoad(tV, i, 0).z; let p = M.cam.xyz + ray * lejos(d); var to = estiloDe(capa, p, u); let dra = capa > .5; let px1 = select(max(abs(dpdx(to.d)) + abs(dpdy(to.d)), 1e-4), U.a.z, Es.frente.x > 2.5); let salta = fwidth(log(lejos(d))) > .12;      // en una silueta la distancia salta: ahí no hay borde de tinta
  // cubos: el punto de la imagen que manda es el centro de su celda
  var ce = max(4., 2. * round(U.a.y / 100.)); var cq = (floor(px / ce) + .5) * ce * U.a.zw; let cm = (floor(px / ce * 2.) + .5) * ce * .5 * U.a.zw; if (textureLoad(tV, clamp(vec2i(cm * M.tam.xy), vec2i(0), vec2i(M.tam.xy) - 1), 0).z > .5) { ce *= .5; cq = cm; }      // la criatura, con cubos de la mitad: de lejos se sigue reconociendo
  let ic = clamp(vec2i(cq * M.tam.xy), vec2i(0), vec2i(M.tam.xy) - 1); let qc = cq * vec2f(2., -2.) + vec2f(-1., 1.); let tc = estiloDe(textureLoad(tV, ic, 0).z, M.cam.xyz + (M.f.xyz + M.r.xyz * qc.x * M.r.w + M.u.xyz * qc.y * M.u.w) * lejos(textureLoad(tPro, ic, 0)), cq);
  // todo lo que mide pendientes va fuera de los "si"
  var t4 = textureSampleLevel(tC, s, u, 0.); if (capa < .5 && d > 0. && to.e > 0 && to.e < 5) { t4 = vec4f(brochazo(u, lejos(d), t4.rgb), t4.a); }
  let o = revelada(t4.rgb); var V0 = lum(o); if (!dra) { V0 = sat(V0 + .75 * (V0 - lum(revelada(textureSampleLevel(tB, s, u, 0.).rgb / 2.3)))); }      // el mundo, contra lo que tiene alrededor: así también se dibuja lo que está en penumbra
  ancho = clamp(fwidth(V0), .004, .05); let tinta = 1. - t4.a; let cal = o.r > o.b * select(1.12, 1.9, dra); let cielo0 = d <= 0.;
  let cj = rampa(V0, cal, dra, select(.17, .24, dra), select(.47, .52, dra)); var vel1 = 0.; var le = vec2f(0.); if ((to.e == 2 || to.e == 3) && !dra) { vel1 = velocidad(u, Es.agua.w); le = letras(u); }
  let n1 = esc(V0, .11); let n2 = esc(V0, .26); let n3 = esc(V0, .46); let n4 = esc(V0, .68);
  var c = vec3f(0.);
  if (tc.e == 5) {
    var a = vec3f(0.); for (var k = 0; k < 4; k++) { a += textureSampleLevel(tC, s, cq + (vec2f(f32(k & 1), f32(k >> 1u)) - .5) * ce * .5 * U.a.zw, 0.).rgb * .25; }
    a = satura(revelada(a), 1.35); let l5 = max(lum(a), .02); a *= (floor(l5 * 10.) + .5) / 10. / l5; let f = fract(px / ce); let b = 1.6 / ce * e; let lu = step(f.x, b) + step(f.y, b); let so = step(1. - b, f.x) + step(1. - b, f.y);
    let g = floor(f * 4.); c = a * (1. + .16 * min(lu, 1.) - .17 * min(so, 1.) + .09 * (h1(dot(g, vec2f(1., 7.)) + dot(floor(px / ce), vec2f(3., 11.))) - .5)); return vec4f(mix(c, U.c.rgb, U.c.a), 1.);
  }
  if (dibujada(capa) && to.e > 0) { c = pow(clamp(t4.rgb * U.b.x, vec3f(0.), vec3f(1.)), vec3f(1. / 2.2)); }      // ya dibujado por su material: su color, tal cual
  else { switch to.e {
    case 1: {      // anime: fondo pintado, luz por escalones, línea fina del color de lo que rodea
      let bandas = .10 + .17 * n1 + .17 * n2 + .2 * n3 + .22 * n4; let k = mix(V0, bandas, select(.55, .3, dra)); c = satura(o * (k / max(V0, .02)), 1.55); c = mix(c, c * vec3f(.80, .88, 1.25), 1. - n3); c = pow(c, vec3f(.80));
      let br = textureSampleLevel(tB, s, u, 0.).rgb * U.b.x; c = 1. - (1. - c) * (1. - clamp(br * .16, vec3f(0.), vec3f(.6))); c = mix(c, c * c * .22, tinta * .92); }
    case 2: {      // jojo: tinta gorda, colores cambiados, rayado en la sombra
      c = cj; let sombra = 1. - esc(V0, select(.17, .24, dra)); let medio = (1. - esc(V0, select(.30, .36, dra))) * (1. - sombra);
      c = mix(c, vec3f(.02, .01, .05), raya(px, 9. * e, .20) * medio * .9); c = mix(c, vec3f(.02, .01, .05), (1. - esc(V0, select(.055, .12, dra))) * .92); c = mix(c, mix(c, vec3f(1.), .45), trama(px, 11. * e, .30) * esc(V0, .36) * (1. - n4)* .7); c = mix(c, vec3f(1., .99, .94), esc(V0, .80));
      c = mix(c, vec3f(.03, .01, .06), vel1 * .92); c = mix(c, vec3f(.03, .01, .06), le.y); let kp = i32(Es.agua.z + .5) * 12; c = mix(c, PAL[kp + 7], le.x); c = mix(c, vec3f(.02, .005, .04), smoothstep(.25, .6, tinta)); }
    case 3: {      // manga: blanco, negro y trama
      let r = .56 * sqrt(sat(1. - (V0 - .14) / .36)); c = vec3f(.97, .965, .94) * (1. - trama(px, 8. * e, r) * (1. - n3) * .9); c = mix(c, vec3f(.05), 1. - esc(V0, select(.12, .17, dra)));
      c = mix(c, vec3f(.05), vel1); c = mix(c, vec3f(.98), le.y); c = mix(c, vec3f(.04), le.x); c = mix(c, vec3f(.03), smoothstep(.25, .6, tinta)); }
    case 4: {      // grabado: papel, tres tintas planas con degradado, línea azul noche
      let pa = papel(px); let hoja = vec3f(.93, .86, .71) * (.90 + .2 * pa); let az = mix(vec3f(.09, .17, .30), vec3f(.35, .52, .60), esc(V0, .2)); let ti = mix(vec3f(.30, .17, .13), vec3f(.76, .47, .28), esc(V0, .22)); let ro = mix(vec3f(.42, .10, .10), vec3f(.80, .27, .17), esc(V0, .24)); let ve = mix(vec3f(.10, .20, .20), vec3f(.36, .50, .42), esc(V0, .24));
      let tin = select(select(az, ti, cal), select(ve, ro, cal), dra); c = mix(tin * (.86 + .3 * pa), hoja, esc(V0, select(.50, .56, dra)) * .94); if (cielo0) { c = mix(hoja, vec3f(.16, .32, .48), smoothstep(.45, 0., u.y) * .9); } c = mix(c, vec3f(.07, .08, .14), smoothstep(.2, .7, tinta) * .94); }
    case 6: {      // neón: noche, y las líneas son tubos encendidos
      let col = select(select(vec3f(.25, .35, 1.), vec3f(1., .15, .75), cal), select(vec3f(.05, .95, 1.), vec3f(1., .22, .55), cal), dra); var h = 0.; for (var k = 0; k < 16; k++) { let a = f32(k) * 2.39996; let r = sqrt(f32(k) + .5) * 5.5 * e; h += (1. - textureSampleLevel(tC, s, u + vec2f(cos(a), sin(a)) * r * U.a.zw, 0.).a) / 16.; }
      let noche = mix(vec3f(.012, .008, .05), vec3f(.10, .05, .24), smoothstep(.05, .8, V0)) + col * smoothstep(.45, .95, V0) * .35; c = noche + col * h * 1.3; c = mix(c, mix(col, vec3f(1.), .72), smoothstep(.25, .75, tinta)); }
    default: { c = foto(v); }
  } }
  if (abs(to.d) < 900. && Es.frente.x > 2.5) { let b = abs(to.d) / px1 / e; c = mix(c, vec3f(1., .72, .22), exp(-b * b / 260.) * .75); c = mix(c, vec3f(1., .95, .75), smoothstep(4., 2.5, b)); }      // oro
  else if (abs(to.d) < 900. && !salta) { let b = abs(to.d) / px1 / e; c = mix(c, vec3f(.02, .01, .04), smoothstep(11., 8.5, b)); c = mix(c, vec3f(1., .97, .86), smoothstep(4., 2.5, b)); }
  if (to.e != 0) { c = mix(c, U.c.rgb, U.c.a); }      // el fundido; la foto ya lo trae
  return vec4f(c, 1.);
}`;
