// El dibujo de Mati en WGSL, sin motor: sombra en dos tonos, rayado, costuras, pliegues, luz del Stand, aura y cielo de rayos.
// Es el mismo dibujo de selecciones/sagrada/mati3d.js y mati3d-telas.js (allí en GLSL, con las fuentes de cada técnica).
// Cada función recibe todo por parámetros y devuelve color lineal, ya acabado: ni luz ni tono encima. Pega COMUN una vez y las que uses.
//   z         zona: round(_ZONA.x * 255 / 16)      li, os     luz y sombra de esa zona: colores()[z] y colores()[10 + z]
//   col       _ZONA entero (y: oclusión, z: relieve) tin, oro   colores()[20] y colores()[3]
//   p         posición en reposo (POSITION, antes de los huesos)   w  posición en el mundo
//   n, v      normal hacia la cámara y dirección a la cámara; sol, hacia la luz (unitarios)
//   brilla    0 Mati, 1 Stand
// Llámalas fuera de cualquier «if» que dependa del punto: usan derivadas.
// mSom: 1 a pleno sol, 0 en la sombra que arroja otra parte del cuerpo. Quien no la ponga pinta como si no la hubiera
export const COMUN = /* wgsl */`
var<private> mSom: f32 = 1.;
fn mH21(p: vec2f) -> f32 { var q = fract(vec3f(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn mH31(a: vec3f) -> f32 { var p = fract(a * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
fn mR2(x: vec2f) -> f32 { let i = floor(x); var f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mH21(i), mH21(i + vec2f(1., 0.)), f.x), mix(mH21(i + vec2f(0., 1.)), mH21(i + vec2f(1., 1.)), f.x), f.y); }
fn mR3(x: vec3f) -> f32 { let i = floor(x); var f = fract(x); f = f * f * (3. - 2. * f); let e = vec2f(0., 1.);
  return mix(mix(mix(mH31(i), mH31(i + e.yxx), f.x), mix(mH31(i + e.xyx), mH31(i + e.yyx), f.x), f.y), mix(mix(mH31(i + e.xxy), mH31(i + e.yxy), f.x), mix(mH31(i + e.xyy), mH31(i + e.yyy), f.x), f.y), f.z); }
fn mSs(a: f32, b: f32, x: f32) -> f32 { let k = clamp((x - a) / (b - a), 0., 1.); return k * k * (3. - 2. * k); }
fn mTubo(d: f32, a: f32, paso: f32) -> f32 { return .5 + .5 * cos(6.2832 * d / paso + 1.5 * sin(a * 2.) + .8 * sin(a * 3. + 1.)); }
fn mPliegue(p: vec3f, dobla: vec4f) -> f32 {      // dobla: rodilla izquierda y derecha, cadera izquierda y derecha (0…1)
  let iz = p.x > 0.; let ro = select(dobla.y, dobla.x, iz); let ca = select(dobla.w, dobla.z, iz); let sx = abs(p.x); let q = vec2f(sx - .150, p.z - .006); let a = atan2(q.x, q.y); let dy = p.y - .605;
  var h = ro * .013 * exp(-dy * dy / .0121) * mSs(-.35, .75, -cos(a)) * mTubo(dy, a, .044) + ro * .005 * exp(-dy * dy / .03) * mSs(.0, .8, abs(sin(a))) * mTubo(dy + .35 * q.y, a, .060);
  let t = (p.y - 1.005) - .55 * (sx - .12); h += ca * .012 * exp(-t * t / .0072) * mSs(.0, .09, p.z) * mTubo(t, sx * 9., .046); return h; }
fn mTafetan(q: vec2f, p: f32) -> f32 { let u = q / p; let i = floor(u); let f = fract(u) - .5; let g = vec2f(.80 + .35 * mH21(vec2f(i.x, 3.)), .80 + .35 * mH21(vec2f(7., i.y))); let k = i.x + i.y; let c = k - 2. * floor(k * .5); let x = min(abs(f.x) * 2. / g.x, 1.); let y = min(abs(f.y) * 2. / g.y, 1.);
  let ur = (1. - x * x) * (.55 + .45 * cos(f.y * 3.1416)); let tr = (1. - y * y) * (.55 + .45 * cos(f.x * 3.1416)); return select(max(tr, ur * .45), max(ur, tr * .45), c < .5); }
fn mPunto(q: vec2f, p: f32) -> f32 { let u = vec2f(q.x / p, q.y / (p * .8)); let f = abs(fract(u.x) - .5); let v = fract(u.y + f * 1.1); return (1. - pow(abs(v - .5) * 2., 3.)) * mSs(.0, .16, f) * (1. - mSs(.36, .5, f)); }
fn mAsarga(q: vec2f, p: f32) -> f32 { return .5 + .5 * sin(6.2832 * (q.x + q.y) / p); }
fn mTela(k: i32, q: vec2f, base: f32, medio: f32, px: f32) -> f32 { let e = max(log2(max(px * 5.5, base) / base), 0.); let n = floor(e); let a = base * exp2(n); let b = a * 2.; var x: f32; var y: f32;
  if (k == 1) { x = mTafetan(q, a); y = mTafetan(q, b); } else if (k == 0) { x = mPunto(q, a); y = mPunto(q, b); } else { x = mAsarga(q, a); y = mAsarga(q, b); }
  return (mix(x, y, mSs(.3, .9, e - n)) - medio) * (1. - .55 * mSs(1., 4., e)); }
fn mPespunte(l: f32, d: f32, px: f32) -> f32 { let w = max(.0009, px * .6); return (1. - mSs(w * .35, w, abs(d))) * mSs(.06, .14, abs(fract(l / .0070) - .5)); }
fn mOro(c: vec3f, oro: vec3f, nv: f32, k: f32) -> vec3f { let f = (1. - nv) * (1. - nv); return c * (1. + k * .6) + oro * f * k * 1.4; }
`;

// piel, pelo, ojos y metal. cara: textura mati3d-cara.webp en uv (rgba, sin sRGB); fuera de 0…1 no se usa. ojos: 0…1, encendidos. paso: rayado por metro (95)
export const CUERPO = /* wgsl */`
fn matiCuerpo(z: i32, uv: vec2f, col: vec4f, p: vec3f, n: vec3f, v: vec3f, sol: vec3f, li: vec3f, os: vec3f, tin: vec3f, oro: vec3f, cara: vec4f, ojos: f32, trama: f32, brilla: f32) -> vec3f {
  let d = min(dot(n, sol) * .5 + .5, mix(.24, 1., mSom)); let nv = max(dot(n, v), 0.); let ao = col.y; let m = d * mix(.55, 1., mSs(.15, .85, ao)) - .10 * col.z; let e = max(fwidth(m), .004);
  let g = dot(p, normalize(vec3f(.62, 1., .35))) * 95.; let w = fwidth(g); let corte = select(select(.50, .62, z == 1), .60, z == 5); let luz = mSs(corte - e, corte + e, m); var c = mix(os, li, luz);
  // tercer tono: donde la luz se dobla hacia la sombra, la piel se enciende; y lo más hondo cae un escalón más
  if (z == 0) { c = mix(c, mix(os, li, .52) * vec3f(1.16, .84, .80), mSs(corte - .085 - e, corte - .085 + e, m) * (1. - luz) * step(.5, mSom)); c = mix(c, os * vec3f(.62, .56, .74), 1. - mSs(.20 - e, .20 + e, m)); }
  let alto = mSs(.90 - e, .90 + e, m); if (z == 0) { c = mix(c, mix(li, vec3f(1., .96, .86), .45), alto * .8); }
  let ray = abs(fract(g + .06 * sin(dot(p, vec3f(31., 17., 23.)))) - .5) * 2.; let hondo = 1. - mSs(corte - .24, corte - .02, m); let tr = (1. - mSs(hondo * .62 - w, hondo * .62 + w, ray)) * trama * (1. - mSs(.5, 1.3, w)) * step(.01, hondo); if (z == 0 || z == 2) { c = mix(c, tin, tr * .72); }
  if (z == 0 && uv.x < 0.) { c = mix(c, tin, mSs(.50, .68, col.z) * .85); }
  if (z == 2) { c = mix(c, vec3f(1.), alto * .7); }
  if (z == 5) { let q = uv.y * 7. + floor(uv.y * 7.) * .3; let k = fract(q); let br = mSs(.30, .36, m + .10 * sin(uv.x * 9. + floor(q) * 2.1) - .25); c = mix(os, li, br); let hilo = 1. - mSs(.0, .10, abs(k - .5) - .10 * (1. - uv.x)); let bri = 1. - mSs(.0, .12, abs(dot(n, normalize(sol + v)) - .93 + .05 * sin(q * 3.)) - .02); c = mix(c, li * 3. + vec3f(.05, .05, .09), bri * step(.02, uv.x) * step(uv.x, .9)); c = mix(c, tin, hilo * .8 * step(.2, uv.x)); }
  if (z == 3) { let r = dot(reflect(-v, n), normalize(sol + vec3f(0., .4, 0.))); c = mix(c, vec3f(1., .98, .86), mSs(.72, .76, r)); c = mix(c, os * .5, 1. - mSs(.06, .12, abs(r + .05))); }
  if (z == 4) { c = mix(c, li * 2.4, mSs(.86, .90, d) * .7); }
  if (uv.x >= 0. && uv.x <= 1. && (z == 0 || z == 6)) { var a = cara.a; if (z == 6) { c = mix(li, os, 1. - luz); a *= 1. - ojos; } c = mix(c, select(tin, mix(os, tin, cara.r), z == 0), a); }
  c = mOro(c, oro, nv, brilla); if (z == 6) { c = mix(c, vec3f(3.2, 2.7, 1.5), ojos); } return c; }
`;
// camiseta, pantalón, cuello, cinturón y chanclas. uv2: TEXCOORD_1; dentro: la cara de atrás de la tela
export const ROPA = /* wgsl */`
fn matiRopa(z: i32, uv: vec2f, uv2: vec2f, col: vec4f, p: vec3f, wp: vec3f, n0: vec3f, v: vec3f, sol: vec3f, li0: vec3f, os: vec3f, tin: vec3f, oro: vec3f, dobla: vec4f, dentro: bool, trama: f32, brilla: f32) -> vec3f {
  let dx = dpdx(wp); let dy = dpdy(wp); let ox = dpdx(p); let oy = dpdy(p); let px = max(length(abs(ox) + abs(oy)) * .7, 1e-6);
  let g = i32(uv2.x + .001); let borde = (uv2.x - f32(g)) * .5; var li = li0; var n = n0; let h0 = mPliegue(p, dobla); let hx = mPliegue(p + ox, dobla) - h0; let hy = mPliegue(p + oy, dobla) - h0;
  if (g == 1) { let a = cross(dy, n); let b = cross(n, dx); let d = dot(dx, a); n = normalize(abs(d) * n - sign(d) * (hx * a + hy * b)); }
  let entre = select(0., (1. - mSs(.07, .16, abs(p.x))) * mSs(.62, .80, p.y) * (1. - mSs(.99, 1.06, p.y)), z == 2); let ao = mix(col.y, 1., entre); let val = (col.z - .5) * 2.; let nv = max(dot(n, v), 0.); let r = dot(reflect(-v, n), normalize(sol + vec3f(0., .4, 0.))); let hu = mSs(.10, .85, ao);
  let d = min(dot(n, sol) * .5 + .5, mix(.24, 1., mSom)) + .22 * entre; let m = d * mix(.52, 1., hu) - select(.16, .34, g == 1) * max(val, 0.) + .05 * max(-val, 0.); let fm = fwidth(m); let e = max(fm, .006);
  var hilo = 0.; var veta = 0.; var q = uv; var c = mix(os, li, step(.5, m));
  if (g == 1) { q.x = fract(uv.x * .5) * 1.9; hilo = mTela(1, q, .0016, .62, px); veta = mR2(vec2f(q.x / .0045, q.y / .055)) + mR2(vec2f(q.x / .060, q.y / .0040)) - 1.; }
  else if (g == 0) { hilo = mTela(0, q, .0021, .45, px); veta = (mR3(p * 70.) - .5) * .6; }
  else if (g == 3) { hilo = mTela(3, q, .0028, .5, px) * .6; }
  else if (g == 8) { hilo = .5 * sin(6.2832 * uv.x / max(.0032, px * 3.)) * (1. - mSs(.0011, .0026, px)); }
  else if (g == 2) { hilo = (mR2(uv * vec2f(900., 60.)) - .5) * .5 * (1. - mSs(.0006, .0016, px)); }
  else if (g == 7) { hilo = (mR3(p * 900.) - .5) * (1. - mSs(.0004, .0014, px)); }
  if (g == 1) {
    let mm = m + hilo * .045 + veta * .045; let f = e + .012; let me = mix(os, li, .62); c = mix(os, me, mSs(.46 - f, .46 + f, mm)); c = mix(c, li, mSs(.625 - f * 1.6, .625 + f * 1.6, mm)); c = mix(c, vec3f(max(li.r, max(li.g, li.b))), mSs(.86, .90, mm) * .55); c = mix(c, os * .62, 1. - mSs(.18, .30, mm)); c *= 1. + hilo * .20 + veta * .085; c *= mix(.80, 1., mSs(.0, .35, ao));
    let si = select(uv.x, uv.x - 2., uv.x > 1.5); let cl = abs(si - .5) * .95; let y = uv.y; var co = (1. - mSs(.0, max(.0012, px), cl)) * .8; var pe = mPespunte(y, cl - .006, px); let ar = step(.93, y) * step(si, .5); let bra = min(si, 1. - si) * .62; co = max(co, ar * (1. - mSs(.0, max(.0012, px), abs(bra - .001))) * .7); pe = max(pe, ar * mPespunte(y, bra - .030, px));
    let A = vec2f(.285, 1.135); let D = vec2f(.17, -.15); let k = clamp(dot(vec2f(si, y) - A, D) / dot(D, D), 0., 1.); let R = (vec2f(si, y) - A - D * k) * vec2f(.72, 1.); let bo = length(R) * sign(D.x * (y - A.y) - D.y * (si - A.x)); co = max(co, 1. - mSs(.0006, max(.0022, px * 1.3), abs(bo))); pe = max(pe, max(mPespunte(k * .21, bo + .007, px), mPespunte(k * .21, bo + .012, px)) * step(.02, k) * step(k, .98)); c *= 1. - .25 * (1. - mSs(.0, .014, bo)) * step(0., bo);
    pe = max(pe, mPespunte(q.x, borde - .022, px)); c *= 1. - .16 * (1. - mSs(.0, .004, abs(borde - .0235))); c = mix(c, tin, (1. - mSs(.0, max(.0010, px * .8), abs(borde - .0245))) * .35); c = mix(c, os * .75, co * .75); c = mix(c, mix(os, li, .35), pe * .75);
    let fo = mSs(.55, .80, val + .25 * (1. - hu)) * (1. - mSs(.45, .75, d)); c = mix(c, tin, fo * .75); let hondo = 1. - mSs(.20, .45, m); let w = max(px * 2. / .0105, .02); let ray = abs(fract((q.y + q.x * .55) / .0105 + .10 * veta) - .5) * 2.; let tr = 1. - mSs(hondo * .55 - w, hondo * .55 + w, ray); c = mix(c, tin, tr * trama * step(.02, hondo) * (1. - mSs(.5, 1.2, w)) * .62); if (dentro) { c = os * .6; }
  } else if (g == 0 || g == 3) {
    let nh = max(dot(n, normalize(sol + v)), 0.); let sh = pow(clamp(1. - nh * nh, 0., 1.), 1.6) * d * 1.3; let ri = pow(1. - nv, 2.2); let mm = m + hilo * .05 + veta * .05; let f = e + .010; let al = li * 1.45 + vec3f(.012, .011, .013); li = mix(os, mix(li, vec3f(dot(li, vec3f(.33))), .45), .42);
    c = mix(os, li, mSs(.50 - f, .50 + f, mm)); c = mix(c, mix(li, al, .55), mSs(.70 - f * 2., .70 + f * 2., mm - .02 + max(-val, 0.) * .10)); c = mix(c, al, mSs(.40, .48, (ri * (.35 + d) + sh * .10) * mix(.4, 1., hu) + hilo * .05)); c = mix(c, al, mSs(.45, .80, -val) * mSs(.45, .62, d) * .55); c *= 1. + hilo * select(.45, .55, g == 0) + veta * .18; c = mix(c, os * .35, mSs(.35, .85, val) * .85);
    if (g == 0) { let an = uv2.y; if (an > -.19) { c = mix(c, os * .25, (1. - mSs(.0, max(.0016, px), abs(an))) * .9); c = mix(c, al * 1.1, mPespunte(q.x, an + .005, px) * .55); } c = mix(c, os * .3, (1. - mSs(.0, max(.0012, px * .8), abs(borde - .0215))) * .7); c = mix(c, al * 1.2, max(mPespunte(q.x, borde - .0165, px), mPespunte(q.x, borde - .0130, px)) * .6); if (dentro) { c = os * (.8 + hilo * .4); } }
    else { c = mix(c, oro * .75, mPespunte(uv.x + uv.y, borde - .0135, px) * .9); }
  } else if (g == 4) {
    var u = uv / .030; let f = floor(u.y); u.x += .5 * (f - 2. * floor(f * .5)); let w = fract(u) - .5; let al = step(abs(w.x + w.y * .25 - .05 * sin(w.y * 6.)), .26 - (w.y + .28) * .42) * step(-.28, w.y) * step(w.y, .32); let br = mSs(.35, .75, abs(r)); let mm = m + al * .10 * (br * 2. - .6); c = mix(os, li, mSs(.40, .46, mm)); c = mix(c, li * 1.7 + .03, mSs(.62, .68, br * .6 + al * .16) * .8); c = mix(c, mix(os, li, .5), al * .35); c *= mix(.55, 1., hu);
  } else if (g == 2) {
    c = mix(os, li, mSs(.50, .53, m + hilo * .12)); c = mix(c, li * 3.2 + vec3f(.03, .03, .05), mSs(.70, .74, r + hilo * .12)); let al = sin(uv.y * 6.2832) * .023; c = mix(c, oro * .85, min(1., mPespunte(uv.x, al - .0165, px) + mPespunte(uv.x, al + .0165, px)) * .95); c *= mix(.6, 1., hu);
  } else if (g == 5) {
    let f = fract(uv.x / .0135 + uv.y * 2.) - .5; let som = 1. - mSs(.30, .5, abs(f)); let T = normalize(cross(n, vec3f(0., 1., .01))); let M = normalize(n + T * f * 1.5); let mm = dot(M, sol) * .5 + .5; let rr = dot(reflect(-v, M), normalize(sol + vec3f(0., .4, 0.))); let le = 1. - mSs(.003, .008, px); c = mix(os, li, mSs(.48, .52, mix(m, mm, le))); c = mix(c, vec3f(1., .98, .86) * max(li.r, .6), mSs(.70, .75, mix(r, rr, le))); c = mix(c, os * .35, (1. - som) * le * .85);
  } else if (z == 3) { c = mix(os, li, mSs(.49, .51, m)); c = mix(c, vec3f(1., .98, .86) * max(li.r, .6), mSs(.72, .76, r)); c = mix(c, os * .5, 1. - mSs(.06, .12, abs(r + .05))); }
  else if (g == 7 || g == 8) { c = mix(os, li, mSs(.49, .53, m + hilo * .14)); c = mix(c, li * 2.6 + .01, mSs(.80, .85, d + hilo * .10) * .8); c *= 1. + hilo * .6; }
  else { c = mix(c, li * 2.4, mSs(.72, .76, r) * .7); }
  return mOro(c, oro, nv, brilla); }
`;
// cristales de las gafas: rgb y opacidad. brillo: 0…1, el destello de «me acabo de enterar»
export const LENTES = /* wgsl */`
fn matiLentes(uv: vec2f, li: vec3f, os: vec3f, brillo: f32) -> vec4f { let k = fract(uv.x * .8 - uv.y * .55 + .18); let f = mSs(.02, .05, k - .30) * (1. - mSs(.59, .62, k)); return vec4f(mix(mix(os, li, mSs(-.1, 1.1, uv.y)), vec3f(1.), max(f * .8, brillo)), max(mix(.02, .16, f), brillo)); }
`;
// careta de cartón con su marco de cartulina. foto: color ya lineal de la imagen, sin tocar
export const CARETA = /* wgsl */`
fn matiCareta(que: f32, p: vec3f, foto: vec3f) -> vec3f { if (que > .75) { return foto; } if (que > .6) { return mix(vec3f(.93, .84, .68), vec3f(.60, .43, .36), step(.045, p.x * .55 - p.y * .5)); } if (que > .25) { return mix(vec3f(.42, .27, .145), vec3f(.30, .18, .09), step(.5, fract(p.y * 90.))); } return vec3f(.8); }
`;
// El Stand nace de los pies a la cabeza con el borde ardiendo y le corren venas de luz. q: posición en su espacio (m, pies en 0). a < .5: no se pinta
export const NACE = /* wgsl */`
fn matiNace(c0: vec3f, p: vec3f, q: vec3f, nace: f32, t: f32, venas: f32) -> vec4f { let k = nace * 2.75 - .15 + .16 * (mR2(q.xz * 9. + t * 2.) - .5); let x = mR3(p * vec3f(8., 3.6, 8.) - vec3f(0., t * .9, 0.)); let l = 1. - mSs(.012, .030, abs(x - .5)); var c = mix(c0, vec3f(1.35, 1.3, .9), l * .75 * venas); let vivo = nace < .999; if (vivo) { c = mix(c, vec3f(1.7, 1.58, 1.02), 1. - mSs(.03, .16, k - q.y)); } return vec4f(c, select(1., 0., vivo && q.y > k)); }
`;
// llamas dibujadas detrás, en una tarjeta que mira a la cámara: uv 0…1 (v = 0 arriba)
export const AURA = /* wgsl */`
fn mCresta(p: vec2f) -> f32 { return 1. - sqrt(abs(mR2(p) * 2. - 1.)); }
fn matiAura(uv: vec2f, t0: f32, poder: f32, brilla: f32) -> vec4f {
  // llama a pincel, a 15 dibujos por segundo: tres capas cada vez más llenas, transparentes por fuera, y el filo encendido
  let t = floor(t0 * 15.) / 15.; let p = vec2f(uv.x * 2. - 1., 1. - uv.y); let y = p.y; let sx = p.x + .16 * y * (mR2(vec2f(y * 3. - t * 2.6, 1.)) - .5) + .05 * (mR2(vec2f(y * 9. - t * 6., 4.)) - .5); let x = abs(sx); let w = .56 * pow(max(0., sin(3.14159 * clamp(y * .70 + .20, 0., 1.))), .6) * (1. - .34 * y);
  let b = mCresta(vec2f(sx * 9.5 + 9., y * 3.4 - t * 5.2)); let a = mCresta(vec2f(sx * 19. + 3., y * 6.5 - t * 8.)); let n = mCresta(vec2f(sx * 3.8 + 4., y * 1.7 - t * 2.9)) * .55 + b * .33 + a * .12; var d = (w - x) * .85 + (n - .42) * (.14 + .66 * y) - mSs(.42, 1.02, y) * .66; d = min(d, (y - .012 - .30 * x * x + .05 * (b - .5)) * 1.5) - (1. - poder) * .9; let e = fwidth(d) + .002;
  let fu = mix(vec3f(.16, .03, .62), vec3f(1., .16, .02), brilla); let me = mix(vec3f(.74, .10, 1.), vec3f(1., .45, .05), brilla); let vi = mix(vec3f(1.5, .75, 1.9), vec3f(1.9, 1.35, .55), brilla);
  let k0 = mSs(-e, e, d); let k1 = mSs(.07 - e, .07 + e, d); let k2 = mSs(.16 - e, .16 + e, d); let filo = k0 * (1. - mSs(.008, .020 + e, d)); let filo1 = k1 * (1. - mSs(.076, .084 + e, d));
  var c = mix(mix(fu, me, k1), mix(me, vi, .35), k2); c = mix(c, vi, max(filo, filo1 * .7)); let al = k0 * mix(.34, .52, k1) * mix(1., .8, k2); return vec4f(c, max(al, max(filo, filo1 * .6)) * mSs(0., .03, uv.y)); }
`;
// la imagen hecha añicos: 26 trozos que se abren, giran y caen. uv 0…1 (v = 0 arriba), asp: ancho entre alto, foco: de dónde sale la grieta (uv), k: 0…1
// devuelve xy: dónde leer la imagen, z: brillo del canto, w: 1 si hay trozo y 0 si se ve lo de detrás
export const ROTURA = /* wgsl */`
fn mSemilla(i: i32, foco: vec2f, asp: f32) -> vec2f { let f = f32(i); let a = f * 2.39996 + mH21(vec2f(f, 1.)) * .7; let r = .07 + .235 * f / 5. * (.8 + .4 * mH21(vec2f(f, 2.))); return vec2f(foco.x * asp, foco.y) + vec2f(cos(a), sin(a)) * r; }
fn matiRotura(uv: vec2f, asp: f32, foco: vec2f, k: f32) -> vec4f {
  if (k <= 0.) { return vec4f(uv, 0., 1.); } let p = vec2f(uv.x * asp, uv.y); let c0 = vec2f(foco.x * asp, foco.y); let abre = 1. - exp(-k * 5.); let w = .0022;
  for (var i = 0; i < 26; i++) { let s = mSemilla(i, c0 / vec2f(asp, 1.), asp); let h = mH21(vec2f(f32(i), 5.)); let sale = (s - c0) * abre * (.10 + .55 * k * (.5 + h)) + vec2f(0., 1.5 * k * k * (.35 + h)); let g = (h - .5) * 2.6 * k * k + (h - .5) * .05 * abre; let e = 1. + .5 * k * k * h;
    let d = p - s - sale; let q = vec2f(cos(g) * d.x + sin(g) * d.y, -sin(g) * d.x + cos(g) * d.y) / e + s; let mio = distance(q, s); var borde = 9.; if (q.x < 0. || q.y < 0. || q.x > asp || q.y > 1.) { continue; }
    for (var j = 0; j < 26; j++) { if (j != i) { let o = mSemilla(j, c0 / vec2f(asp, 1.), asp); borde = min(borde, (dot(q - o, q - o) - mio * mio) / (2. * distance(o, s))); if (borde <= 0.) { break; } } }
    if (borde > 0.) { return vec4f(q.x / asp, q.y, 1. - mSs(w, w * 2.2, borde), 1.); } }
  return vec4f(uv, 0., 0.); }
`;
// rayas de velocidad. d: punto de la pantalla respecto al centro (altos de pantalla)
export const CIELO = /* wgsl */`
fn matiLineas(d: vec2f, k: f32, t: f32) -> vec4f { let r = length(d); let n = atan2(d.y, d.x) * 38.; let s = floor(n) + floor(t * 14.) * 17.; let h = fract(sin(s * 12.9898) * 43758.5453); let lg = mix(1.2, .42, h * k); let l = (1. - mSs(.2, .5, abs(fract(n) - .5) * mix(3., 1., mSs(lg, 1.3, r)))) * step(lg, r) * step(.45, h) * step(.001, k); return vec4f(select(vec3f(.008, .004, .014), vec3f(1.), h > .75), l * .9); }
`;
