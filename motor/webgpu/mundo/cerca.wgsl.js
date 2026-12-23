// Lo que se pisa: a menos de unos 40 m el suelo y la roca cambian la foto grande por otra de unos 2 m de lado, con relieve.
// Sale de leer cómo lo hacen otros motores (código propio, técnicas públicas):
//   relieve: parallax con paso y remate, como BaseMaterial3D de Godot y bevy_pbr; aquí empieza en un punto al azar y lo alisa el antialias temporal
//   sombra de cada piedra: se recorre la altura hacia el sol
//   mezcla: gana el material más alto, no una media (Terrain3D, main.glsl). La tierra llena los huecos y las piedras asoman
//   roca: una sola cara por punto, elegida al azar según su peso, en vez de tres fotos mezcladas (Terrain3D usa también una)
//   repetición: dos desplazamientos al azar de la misma foto (I. Quilez, «texture repetition»), que gana la más alta
// La zona elige en materia(): m.cer = vec3(suelo 1, suelo 2, roca), número de capa; 0, sin detalle.
export const CERCA = /* wgsl */`
struct Capa { m: f32, alto: f32, vivo: f32, rug: f32 };      // metros que mide la foto, relieve en metros, cuánto color propio conserva, rugosidad
fn capaDe(i: i32) -> Capa { switch (i) { case 10: { return Capa(3.2, .075, .7, .86); } case 11: { return Capa(1.8, .07, .6, .93); } case 12: { return Capa(2., .06, .6, .95); } default: { return Capa(2.9, .13, .35, .8); } } }
struct Cer { c: vec3f, n: vec3f, h: f32, so: f32, rug: f32 };      // color partido por la media, normal, altura 0-1, sol que le llega
struct Sitio { a: vec2f, b: vec2f, k: f32 };
fn azar2(i: f32) -> vec2f { return fract(sin(vec2f(3., 7.) * i + vec2f(1.3, 4.1)) * 43.758); }
fn sitio(p: vec2f) -> Sitio { let r = textureSampleLevel(tRui, sRep, vec3f(p / 41., .13), 0.).b * 21.; let i = floor(r); return Sitio(azar2(i), azar2(i + 1.), smoothstep(.3, .7, r - i)); }
fn altura(k: i32, uv: vec2f, o: vec2f, niv: f32) -> f32 { return textureSampleLevel(tN, sRep, uv + o, k, niv).b; }
// p, V, L y N ya en los ejes de la cara: x, y por la foto; z hacia fuera
fn detalle(k: i32, p: vec2f, dx: vec2f, dy: vec2f, V: vec3f, L: vec3f, N: vec3f, dist: f32, g: f32) -> Cer {
  let q = capaDe(k); let S = sitio(p); let uv = p / q.m; let gx = dx / q.m * M.jit.w; let gy = dy / q.m * M.jit.w; let o = select(S.a, S.b, S.k > .5); let niv = max(log2(max(length(gx), length(gy)) * 1024.) + .4, 0.);
  var d = vec2f(0.); var so = 1.; let fu = smoothstep(16., 9., dist); var h0 = 1.;
  if (fu > 0.) {      // de fuera adentro hasta tocar la foto
    let al = q.alto * fu / q.m; let paso = -V.xy * N.z / max(dot(V, N), .3) * al; let n = mix(14., 6., sat(dot(V, N))); let dz = 1. / n; var z = 1. - dz * g; var a = altura(k, uv + paso * (1. - z), o, niv); var za = 1.; var ha = a;
    for (var i = 0; i < 15 && a < z; i++) { za = z; ha = a; z -= dz; a = altura(k, uv + paso * (1. - z), o, niv); }
    let e1 = za - ha; let e2 = a - z; z = mix(za, z, sat(e1 / max(e1 + e2, 1e-4))); d = paso * (1. - max(z, 0.)); h0 = max(z, 0.);
    let nl = dot(L, N); if (nl > .02) { let sube = L.xy * N.z / max(nl, .12) * al; var t = 0.; for (var i = 0; i < 5; i++) { let s = (f32(i) + g + .15) * .13; t = max(t, (altura(k, uv + d + sube * s, o, niv) - h0 - s) / (s + .12)); } so = 1. - sat(t * 1.6) * fu; }
  }
  let u = uv + d; let na = textureSampleGrad(tN, sRep, u + S.a, k, gx, gy).rgb; let nb = textureSampleGrad(tN, sRep, u + S.b, k, gx, gy).rgb; let w = smoothstep(.35, .65, S.k + (nb.b - na.b) * .5);
  let nn = mix(na, nb, w); let c = mix(textureSampleGrad(tC, sRep, u + S.a, k, gx, gy).rgb, textureSampleGrad(tC, sRep, u + S.b, k, gx, gy).rgb, w) / .18; let l = dot(c, vec3f(.2126, .7152, .0722));
  return Cer(mix(vec3f(l), c, q.vivo) * pow(max(l, .02), .35) * mix(.5, 1.08, smoothstep(.02, .5, nn.b)), vec3f(nn.rg * 2. - 1., 0.), nn.b, so, q.rug);
}
fn gana(k: f32, ha: f32, hb: f32) -> f32 { let a = exp2(9. * log2(1. - k + ha * .8 + 1e-3)) * (1. - k); let b = exp2(9. * log2(k + hb * .8 + 1e-3)) * k; return b / max(a + b, 1e-6); }      // parte del segundo
fn suelta(k: i32, p: vec3f, dx: vec3f, dy: vec3f, V: vec3f, L: vec3f, N: vec3f, dist: f32, g: f32) -> Cer { var r = detalle(k, p.xz, dx.xz, dy.xz, V.xzy, L.xzy, N.xzy, dist, g); r.n = vec3f(r.n.x, 0., -r.n.y); return r; }
fn pared(k: i32, p: vec3f, dx: vec3f, dy: vec3f, V: vec3f, L: vec3f, N: vec3f, dist: f32, g: f32, g2: f32) -> Cer {
  var w = pow(abs(N), vec3f(6.)); w /= w.x + w.y + w.z; if (g2 < w.y) { return suelta(k, p, dx, dy, V, L, N, dist, g); }
  if (g2 < w.y + w.x) { let s = sign(N.x); var r = detalle(k, p.zy, dx.zy, dy.zy, vec3f(V.zy, V.x * s), vec3f(L.zy, L.x * s), vec3f(N.zy, N.x * s), dist, g); r.n = vec3f(0., -r.n.y, r.n.x); return r; }
  let s = sign(N.z); var r = detalle(k, p.xy, dx.xy, dy.xy, vec3f(V.xy, V.z * s), vec3f(L.xy, L.z * s), vec3f(N.xy, N.z * s), dist, g); r.n = vec3f(r.n.x, -r.n.y, 0.); return r;
}
fn junta(a: Cer, b: Cer, k: f32) -> Cer { return Cer(mix(a.c, b.c, k), mix(a.n, b.n, k), mix(a.h, b.h, k), mix(a.so, b.so, k), mix(a.rug, b.rug, k)); }
`;
