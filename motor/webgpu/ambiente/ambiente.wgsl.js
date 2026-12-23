// Aire del mundo: niebla con sitio, aire lejano, nubes con volumen, cielo calculado, lluvia, nieve y rayos.
// AIRE va dentro de lo común (lo ven todos los sombreadores); lo demás es de la pieza index.js de esta carpeta.
export const AIRE = /* wgsl */`
struct Aire {
  ind: vec4f,      // factor de la luz indirecta; mojado
  vie: vec4f,      // viento (m/s); nevado
  nie: vec4f,      // niebla: densidad, techo, metros en que se deshace, jirones
  nie2: vec4f,     // tamaño de los jirones, aire lejano por metro, cuánto queda de la cascada, segundos
  pol: vec4f,      // color de lo que flota; sombra de las nubes en el suelo
  nub: vec4f,      // nubes: densidad, base, cima, relieve
  nub2: vec4f,     // 1 mar, 0 cúmulos; tamaño, cuánto cubren, 1 si la zona trae mapa de sombra del sol
  nubC: vec4f,     // color; rayos
  ray: vec4f,      // rayo: sitio y fuerza en este instante
  est: vec4f,      // surco del dragón: centro x, z, medio lado, fuerza
  llu: vec4f,      // lluvia, nieve, resplandor del rayo en todo, azar del rayo
  tie: vec4f,      // temblor de la nube pequeña, cuenta de fotogramas, 1 si hay pasado
  cor: vec4f,      // cuánto ha corrido el aire hasta ahora
  hay: vec4f,      // 1 si la zona usa la pieza de aire (si no, todo esto vale cero y nada cambia); cuánto es calculado el cielo; segundos desde el fotograma anterior
};
@group(0) @binding(15) var<uniform> Am: Aire;
// Para las superficies. Sin aire puesto devuelven lo neutro.
fn factorInd() -> vec3f { return select(vec3f(1.), Am.ind.rgb, Am.hay.x > .5); }      // multiplica toda luz de alrededor escrita o cocida
fn mojadoAire() -> f32 { return Am.ind.w; }
fn nevadoAire() -> f32 { return Am.vie.w; }
fn cuantaCascada() -> f32 { return select(1., Am.nie2.z, Am.hay.x > .5); }
fn cieloDe(foto: vec3f, d: vec3f) -> vec3f { if (Am.hay.y <= 0.) { return foto; } return mix(foto, cielo(d, 0.), Am.hay.y); }      // para el fondo
fn ambienteZona(a: vec3f, n: vec3f) -> vec3f { let k = cuantaCascada(); if (k >= 1.) { return a; } return mix(mix(cielo(normalize(vec3f(n.x, -.05, n.z)), 5.) * .8, boveda(), n.y * .5 + .5), a, k); }
// Para el núcleo.
fn sinMapa() -> bool { return Am.hay.x > .5 && Am.nub2.w < .5; }      // el sol ya no está donde se pintó la sombra fija
fn hayLejano() -> bool { return Am.nie2.y > 0.; }
fn polvo() -> vec3f { return select(vec3f(1.), Am.pol.rgb, Am.hay.x > .5); }
fn fuerzaSol() -> f32 { return select(1., lum(M.esol.rgb) / 7.4354, Am.hay.x > .5); }
fn ambienteBruma(a: vec3f, V: vec3f) -> vec3f { let k = cuantaCascada(); if (k >= 1.) { return a; } return a * k + (boveda() * .6 + cielo(normalize(vec3f(V.x, .2, V.z)), 5.) * .4) * (1. - k) + vec3f(.62, .74, 1.) * Am.llu.z * 1.5; }
// Lo que añade la zona a la bruma: se queda abajo, a jirones, y se deshace hacia arriba.
fn densidadAmbiente(p: vec3f) -> f32 {
  if (Am.nie.x <= 0.) { return 0.; }
  let q = (p - Am.cor.xyz) / vec3f(1., .45, 1.); let e = Am.nie2.x; let a = textureSampleLevel(tRui, sRep, q / (e * 4.), 0.); let b = textureSampleLevel(tRui, sRep, q / (e * 1.1) + .37, 0.);
  let f = a.b * .62 + b.b * .38; let h = p.y - Am.nie.y - (f - .5) * Am.nie.z * 2.4 * Am.nie.w; let alto = select(exp(-h / Am.nie.z), 1., h < 0.);
  return Am.nie.x * alto * mix(1., sat((f - .43) * 6.5) * 1.9 * (.55 + .9 * b.a), Am.nie.w);
}
fn sombraNube(p: vec3f) -> f32 {      // manchas de sombra que cruzan el suelo
  if (Am.pol.w <= 0. || p.y > Am.nub.y) { return 1.; }
  let k = (mix(Am.nub.y, Am.nub.z, .3) - p.y) / max(M.sol.y, .08); let q = p + M.sol.xyz * k - Am.cor.xyz; let n = textureSampleLevel(tRui, sRep, vec3f(q.xz / Am.nub2.y, .31).xzy, 1.);
  return mix(1., smoothstep(.62, .40, n.b * .6 + n.a * .4 - (.5 - Am.nub2.z) * .25), Am.pol.w);
}
// Luz del cielo desde arriba. No se lee en el polo: ahí la foto da la vuelta y se cuela el horizonte.
fn boveda() -> vec3f { return (cielo(vec3f(.5, .866, 0.), 5.) + cielo(vec3f(-.5, .866, 0.), 5.) + cielo(vec3f(0., .866, .5), 5.) + cielo(vec3f(0., .866, -.5), 5.)) * .25; }
// Aire lejano: se come el color con la distancia y pone el del cielo de ese lado (azul de espaldas al sol, cálido hacia él).
fn aireLejano(c: vec3f, d: vec3f, dist: f32) -> vec3f {
  if (Am.nie2.y <= 0.) { return c; }
  let t = exp(-Am.nie2.y * dist * vec3f(.8, 1., 1.25)); let L = cielo(normalize(vec3f(d.x, max(d.y, 0.) + .05, d.z)), 5.); return c * t + L / (1. + lum(L) * .22) * 1.12 * (1. - t) * mix(vec3f(1.), Am.pol.rgb, .5);
}
`;

// Forma de las nubes. La usan la pieza (con el surco del dragón) y, sin detalle, quien quiera su sombra.
export const FORMA = /* wgsl */`
@group(2) @binding(0) var tEst: texture_2d<f32>;
fn surco(p: vec3f) -> f32 {       // el paso del dragón: abre un canal y levanta los bordes
  let u = (p.xz - Am.est.xy) / Am.est.z; if (Am.est.w <= 0. || any(abs(u) > vec2f(.98))) { return 0.; }
  let e = textureSampleLevel(tEst, sFij, u * .5 + .5, 0.); if (e.r + e.b < .004) { return 0.; }
  return -e.r * 3.4 * smoothstep(e.g - 46., e.g - 8., p.y) + e.b * 2.3 * smoothstep(e.g - 60., e.g - 25., p.y) * smoothstep(e.g + 16., e.g, p.y);
}
// Positivo dentro de la nube. fino: 1 con todo el detalle, 0 sin lo más pequeño, -1 solo el bulto (para la luz que llega de lejos).
fn nube(p: vec3f, fino: f32) -> f32 {
  let e = Am.nub2.y; let q = p - Am.cor.xyz; let mapa = textureSampleLevel(tRui, sRep, vec3f(q.x, 0., q.z) / (e * 5.3) + vec3f(.1, .3, .7), 0.); let g = mapa.b - .5; let mar = Am.nub2.x > .5;
  var y = p.y; var ap = 1.;
  if (mar) {      // hay llanos, lomas y torres: cada zona tiene su altura
    let torre = smoothstep(.50, .66, mapa.b * .7 + mapa.a * .3); let sube = (g * 1.7 - .12) * Am.nub.w * 1.5 + torre * Am.nub.w * 2.3; y -= sube; ap = 1. + torre * .9;
    if (y - Am.nub.z > Am.nub.w * 2.1 * ap) { return -(y - Am.nub.z) / (Am.nub.w * ap) * .6; }
  }
  // el bulto se retuerce un poco para que no se vean bolas repetidas
  let w = textureSampleLevel(tRui, sRep, q / (e * 1.9) + .5, 0.).rgb - .5; let n = textureSampleLevel(tRui, sRep, (q + w * e * .13) / e, 0.); let n2 = textureSampleLevel(tRui, sRep, (q.zyx + w * e * .1) / (e * .43) + .2, 0.); var d = 0.;
  if (mar) { d = (Am.nub.z - y) / (Am.nub.w * ap) + (n.a - .52) * 2.7 + (n2.a - .52) * 1.5 + (n.b - .5) * 1.5; d = min(d, (p.y - Am.nub.y) / 30.); }
  else { let h = (p.y - Am.nub.y) / (Am.nub.z - Am.nub.y); d = (n.b - .5) * 4.2 + (n.a - .52) * 2. + (n2.a - .52) * 1.3 + g * 2.8 + (Am.nub2.z - .5) * 3.2; d -= max(0., h - .25) * 2.1; d = min(d, min((h - (n.a - .42) * .34 - (n2.a - .5) * .12) * 9., (1. - h) * 6.)); }
  if (d > -3.2) { d += surco(p + w * vec3f(34., 0., 34.)); } if (d < -.9) { return d; } if (fino < 0.) { return d - .28; }
  // bordes: coliflor arriba, hilachas donde la nube se acaba
  let q2 = q + vec3f(0., -Am.nie2.w * 1.4, 0.) + w * 26.; let m = textureSampleLevel(tRui, sRep, q2 / (e * .15), 0.); let hila = 1. - abs(m.b - .5) * 5.; let borde = sat(1.25 - d * .75); d -= mix((.70 - m.a) * 2., hila * .75 + .1, .3) * borde;
  if (fino > 0.) { let f = textureSampleLevel(tRui, sRep, (q2 + (m.rgb - .5) * 14.) / (e * .036), 0.); let h2 = 1. - abs(f.b - .5) * 5.; d -= mix((.68 - f.a) * 1.45, h2 * .62 + .08, .4) * fino * sat(1.15 - d * .8); }
  return d;
}
fn densNube(d: f32) -> f32 { return Am.nub.x * (.10 * sat(d * 5.) + .90 * smoothstep(.06, .62, d)); }
`;

// Rastro del dragón, dibujado desde arriba con dónde ha estado: r canal, g altura del canal, b borde levantado.
export const SURCO = /* wgsl */`
@group(1) @binding(0) var sale: texture_storage_2d<rgba16float, write>; @group(1) @binding(1) var<storage, read> Ca: array<vec4f>;   // sitio y edad
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = f32(textureDimensions(sale).x); let p = Am.est.xy + ((vec2f(g.xy) + .5) / n * 2. - 1.) * Am.est.z; var o = vec4f(0., 0., 0., 0.); var pe = 0.; let ru = textureSampleLevel(tRui, sRep, vec3f(p.x, 0., p.y) / 61., 0.);
  for (var i = 0u; i + 1u < arrayLength(&Ca); i++) { let a = Ca[i]; let b = Ca[i + 1u]; if (b.w < 0.) { continue; } let ab = b.xz - a.xz; let k = clamp(dot(p - a.xz, ab) / max(dot(ab, ab), 1e-3), 0., 1.); let q = mix(a, b, k); let l = distance(p, q.xz) * (1. + (ru.a - .5) * 1.1);
    let ed = max(q.w, 0.); let R = 4.5 + 3.6 * sqrt(ed); let roce = exp(-max(q.y - Am.nub.z - 6., 0.) / 16.); let vive = exp(-ed / 5.) * smoothstep(7.6, 4.5, ed) * smoothstep(0., .35, ed) * roce; let s = exp(-pow(l / R, 2.) * 1.3) * vive; let bo = exp(-pow((l - R * 1.5) / (R * .42), 2.)) * vive * smoothstep(0., 1.2, ed);
    o.r = max(o.r, s); o.b = max(o.b, bo); let w = s + bo * .3 + 1e-5 * exp(-l * .02); o.g += min(q.y, Am.nub.z + 14.) * w; pe += w; }
  o.g /= max(pe, 1e-9); o.b *= 1. - o.r; textureStore(sale, g.xy, o);
}`;

// La luz dentro de la nube cambia despacio: se calcula en una rejilla que sigue a la cámara (más fina de cerca) y la nube solo la lee.
// r: cuánta nube hay hacia el sol, sin contar los primeros metros; g: cuánto cielo le llega.
const REJILLA = /* wgsl */`
const LC = 4.; const LL = 2250.;      // de 4 a 9000 metros
fn hondo(z: f32) -> f32 { return log(max(z, LC) / LC) / log(LL); }
`;
export const LUZ = FORMA + REJILLA + /* wgsl */`
@group(1) @binding(0) var sale: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3f(textureDimensions(sale)); let u = (vec3f(g) + .5) / n; let q = u.xy * vec2f(2., -2.) + vec2f(-1., 1.); let p = M.cam.xyz + (M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w) * LC * pow(LL, u.z);
  let techo = select(Am.nub.z, Am.nub.z + Am.nub.w * 6.4, Am.nub2.x > .5); let mar = (Am.nub.z - Am.nub.y) * .15 + 20.;
  if (p.y < Am.nub.y - mar || p.y > techo + mar || nube(p, -1.) < -1.6) { textureStore(sale, g, vec4f(0., 1.15, 0., 0.)); return; }      // aquí no hay nube que alumbrar
  var ta = 0.; var s = 14.; var sa = 12.; for (var k = 0; k < 4; k++) { ta += densNube(nube(p + M.sol.xyz * (sa + s * .5), -1.)) * s; sa += s; s *= 2.4; if (ta > 9.) { break; } }
  let oc = sat(nube(p + vec3f(0., 13., 0.), -1.) * 1.5 + .25) + sat(nube(p + vec3f(0., 48., 0.), -1.) + .2) * .8; textureStore(sale, g, vec4f(min(ta, 12.), mix(.16, 1.15, exp(-oc * 1.5)), 0., 0.));
}`;

export const NUBES = FORMA + REJILLA + /* wgsl */`
@group(2) @binding(1) var tLuzNube: texture_3d<f32>;
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.)); }
struct S2 { @location(0) c: vec4f, @location(1) z: vec4f };
@fragment fn fs(v: V) -> S2 {
  var o: S2; o.c = vec4f(0.); o.z = vec4f(0.); let px = (floor(v.s.xy) + .5 + Am.tie.xy) * PASO; let D = rayo(px); let ln = length(D); let R = D / ln; let ze = zEscena((floor(v.s.xy) + .5) * PASO) * ln; o.z = vec4f(ze / ln, 9e3, 0., 0.); let O = M.cam.xyz;
  let techo = select(Am.nub.z, Am.nub.z + Am.nub.w * 6.4, Am.nub2.x > .5); var t0 = 0.; var t1 = min(ze, 9000.);
  if (abs(R.y) > 1e-4) { let a = (Am.nub.y - O.y) / R.y; let b = (techo - O.y) / R.y; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); } else if (O.y < Am.nub.y || O.y > techo) { return o; }
  if (t0 >= t1) { return o; }
  let g = grano(floor(v.s.xy)); let g2 = grano(floor(v.s.yx) + 17.); let mu = dot(R, M.sol.xyz); let f0 = fase(mu, .82) * .5 + fase(mu, -.2) * .5; let f1 = fase(mu, .42) * .7 + fase(mu, -.1) * .3; let f2 = 1. / (4. * PI);
  let arriba = boveda() ; let lado0 = cielo(normalize(vec3f(R.x, .25, R.z)), 6.); let lado = lado0 / (1. + lum(lado0) * .3); let alb = Am.nubC.rgb * .97; let sol = M.sol.xyz;
  var t = t0 + g * clamp(t0 * .008, 1.5, 25.); var tr = 1.; var L = vec3f(0.); var zm = 0.; var pm = 0.;
  for (var i = 0; i < CUANTOS; i++) {
    if (t > t1 || tr < .012) { break; } let p = O + R * t; let mn = clamp(t * .011, 2.2, 70.); let d = nube(p, sat(1.2 - t / 600.));
    if (d <= 0.) { t += max(mn, min(-d * Am.nub.w * .42, 4. + t * .1)); continue; }      // de cerca, a pasos cortos: si no, se salta de golpe una nube fina
    let de = densNube(d); let e = exp(-de * mn);
    // cuánto sol llega: los primeros metros se miran aquí, con su detalle; el resto, en la rejilla
    let lu = textureSampleLevel(tLuzNube, sFij, vec3f(px * M.tam.zw, hondo(t / ln)), 0.); let ta = densNube(nube(p + sol * (4. + 6. * g2), 0.)) * 12. + lu.r;
    let so = solDragon1(p); let polvo = 1. - .75 * exp(-(ta + de * 14.) * 1.6) * (1. - sat(mu)); let di = (f0 * exp(-ta) + f1 * .6 * exp(-ta * .4) + f2 * .15 * exp(-ta * .2)) * polvo;
    let hon = select(sat((p.y - Am.nub.y) / (Am.nub.z - Am.nub.y)), sat(1. - (Am.nub.z + 10. - p.y) / (Am.nub.w * 2.2)), Am.nub2.x > .5); let ab = mix(.2, 1., hon) * lu.g * (1. - .35 * sat(d * .7));
    var S = ESOL * PI * di * so * 2.3 + (arriba * .92 + lado * .08) * ab * 1.7; if (Am.ray.w > 0.) { let r = p - Am.ray.xyz; S += vec3f(.62, .74, 1.) * Am.ray.w * 34. * exp(-length(r * vec3f(1., .7, 1.)) / 105.) * (.25 + .75 * exp(-ta * .35)); }
    L += tr * S * alb * (1. - e); zm += tr * (1. - e) * t; pm += tr * (1. - e); tr *= e; t += mn;
  }
  if (Am.nub2.x > .5 && R.y < 0. && t1 < ze * .999 && t1 < 8999. && tr > .012) { L += tr * alb * (arriba * .30 + lado * .06); zm += tr * t1; pm += tr; tr = 0.; }      // bajo el mar de nubes hay más nube, no un vacío
  if (pm < .004) { return o; } zm /= pm; let al = 1. - tr; let z = zm / ln; let bb = bruma(px * M.tam.zw, min(z, LEJOS)); let c = aireLejano(L / al, R, zm); o.c = vec4f((c * bb.a + bb.rgb) * al, al); o.z.y = z; return o;
}`;

// Memoria de la nube pequeña: suma fotogramas siguiendo su sitio y descarta lo que ya no cuadra.
export const SUMA = /* wgsl */`
@group(2) @binding(0) var tNu: texture_2d<f32>; @group(2) @binding(1) var tZ: texture_2d<f32>; @group(2) @binding(2) var tAn: texture_2d<f32>;
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.)); }
@fragment fn fs(v: V) -> @location(0) vec4f {
  let i = vec2i(v.s.xy); let m = vec2i(textureDimensions(tNu)) - 1; var s0 = vec4f(0.); var w0 = 0.; var m1 = vec4f(0.); var m2 = vec4f(0.); var zm = 0.; var za = 0.; var n1 = 0.; let zi = min(textureLoad(tZ, i, 0).x, 9e3);
  for (var k = 0; k < 9; k++) { let o = vec2i(k % 3, k / 3) - 1; let j = clamp(i + o, vec2i(0), m); let zj = textureLoad(tZ, j, 0); if (abs(min(zj.x, 9e3) - zi) > .25 * min(zj.x, zi)) { continue; } n1 += 1.; let c = textureLoad(tNu, j, 0); let y = vec2f(o) + Am.tie.xy; let w = exp(-dot(y, y) * 1.6); s0 += c * w; w0 += w; m1 += c; m2 += c * c; zm += zj.y * c.a; za += c.a; }
  let c = s0 / w0; m1 /= n1; let sd = sqrt(max(m2 / n1 - m1 * m1, vec4f(0.))); if (Am.tie.w < .5) { return c; }
  let z = select(9e3, zm / max(za, 1e-4), za > .01); let p = M.cam.xyz + rayo(v.s.xy * PASO + M.jit.xy) * z - Am.vie.xyz * Am.hay.z; let b = M.vpP * vec4f(p, 1.); let u = b.xy / b.w * vec2f(.5, -.5) + .5; if (b.w < .1 || any(u < vec2f(0.)) || any(u > vec2f(1.))) { return c; }
  let h = clamp(textureSampleLevel(tAn, sFij, u, 0.), m1 - sd * 1.6 - .004, m1 + sd * 1.6 + .004); let mv = length((u - v.s.xy * PASO * M.tam.zw) * M.tam.xy); return mix(h, c, mix(.08, .22, sat(mv / 40.)));
}`;

// Pone las nubes, pintadas en pequeño, sobre la imagen: cada punto coge las vecinas que están a su misma distancia.
export const PONE = /* wgsl */`
@group(2) @binding(0) var tNu: texture_2d<f32>; @group(2) @binding(1) var tZ: texture_2d<f32>;
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.)); }
@fragment fn fs(v: V) -> Sale {
  let z = zEscena(v.s.xy); let q = v.s.xy / PASO; let b = vec2i(floor(q)); let f = fract(q) - .5; let m = vec2i(textureDimensions(tNu)) - 1; var c = vec4f(0.); var w = 0.; var zn = 0.;
  for (var k = 0; k < 9; k++) { let o = vec2i(k % 3, k / 3) - 1; let i = clamp(b + o, vec2i(0), m); let y = vec2f(o) - f; let zz = textureLoad(tZ, i, 0).xy; let h = exp(-dot(y, y) * 1.7) / (.02 + abs(min(zz.x, 9e3) - min(z, 9e3)) / min(z, 9e3)); c += textureLoad(tNu, i, 0) * h; zn += zz.y * h; w += h; }
  c /= w; if (c.a < .002) { discard; } let D = rayo(v.s.xy); let p = M.cam.xyz + D * (zn / w); return Sale(c, vec4f(vel(p, p - Am.vie.xyz * Am.hay.z), 0., c.a));
}`;

// Cielo calculado: dispersión simple con aire y polvo, luna, estrellas y nubes altas. Se hace una vez y al cambiar de ambiente.
export const FIRMAMENTO = /* wgsl */`
struct Ci { sol: vec4f, cen: vec4f, hor: vec4f, luna: vec4f, k: vec4f };      // sol e intensidad; cénit y turbio; horizonte y velo; luna y noche; mezcla, segundos, brillo del disco
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>; @group(0) @binding(1) var tFoto: texture_2d<f32>; @group(0) @binding(2) var ruido: texture_3d<f32>; @group(0) @binding(3) var s: sampler; @group(0) @binding(4) var<uniform> U: Ci;
const RT = 6360.; const RA = 6440.; const BR = vec3f(.0058, .0135, .0331); const BO = vec3f(.00098, .0028, .00013) * 1.3; const HR = 8.; const HM = 1.2;
fn largo(p: vec3f, d: vec3f, r: f32) -> f32 { let b = dot(p, d); let c = dot(p, p) - r * r; return -b + sqrt(max(b * b - c, 0.)); }
fn columna(p: vec3f, d: vec3f) -> vec2f { let l = largo(p, d, RA); var o = vec2f(0.); for (var i = 0; i < 6; i++) { let u = (f32(i) + .5) / 6.; let x = u * u * l; let h = max(length(p + d * x) - RT, 0.); o += vec2f(exp(-h / HR), exp(-h / HM)) * l * 2. * u / 6.; } return o; }
fn hg(m: f32, g: f32) -> f32 { return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * m, 1.5)); }
fn fbm(p: vec2f) -> f32 { var a = 0.; var q = p; var w = .5; for (var i = 0; i < 5; i++) { a += w * textureSampleLevel(ruido, s, vec3f(q, .13 * f32(i)), 0.).b; q = mat2x2f(1.6, 1.2, -1.2, 1.6) * q; w *= .5; } return a; }
fn h3(p: vec3f) -> f32 { return fract(sin(dot(p, vec3f(127.1, 311.7, 74.7))) * 43758.5453); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec2f(textureDimensions(sale)); let uv = (vec2f(g.xy) + .5) / n; let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265; let d0 = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b)); let d = normalize(vec3f(d0.x, max(d0.y, .004), d0.z)); let foto = textureSampleLevel(tFoto, s, uv, 0.).rgb;
  let O = vec3f(0., RT + .6, 0.); let l = largo(O, d, RA); let mu = dot(d, U.sol.xyz); let bm = .004 * U.cen.w; var c = vec3f(0.); var od = vec2f(0.); var ant = 0.; var mul = vec3f(0.);
  for (var i = 0; i < 20; i++) { let u = (f32(i) + 1.) / 20.; let x = u * u * l; let dx = x - ant; let p = O + d * (ant + dx * .5); ant = x; let h = max(length(p) - RT, 0.); let q = vec2f(exp(-h / HR), exp(-h / HM)) * dx; od += q; let so = columna(p, U.sol.xyz); let up = p / length(p); let tierra = smoothstep(-.11, .0, dot(up, U.sol.xyz)); let T = exp(-((BR + BO) * (od.x + so.x) + bm * 1.1 * (od.y + so.y))); let T2 = exp(-(BR * od.x + bm * od.y)); c += T * tierra * (BR * q.x * .0597 * (1. + mu * mu) + bm * q.y * (hg(mu, .78) * .85 + hg(mu, .2) * .15)); mul += T2 * (BR * q.x + bm * q.y) * exp(-(BR * .3 + BO) * so.x) * tierra; }
  c = (c * 20. + mul * .55) * U.sol.w * mix(U.hor.rgb, U.cen.rgb, smoothstep(0., .55, d.y)) * 2.2;
  let T0 = columna(O, d); let ext = exp(-(BR * T0.x + bm * T0.y));
  c += ext * vec3f(1., .93, .84) * U.k.z * smoothstep(.99955, .99985, mu) * U.sol.w;
  // luna y estrellas
  if (U.luna.w > 0.) { let ml = dot(d, U.luna.xyz); let e1 = normalize(cross(U.luna.xyz, vec3f(0., 1., .01))); let e2 = cross(e1, U.luna.xyz); let lo = vec2f(dot(d, e1), dot(d, e2)) / .022; let ma = textureSampleLevel(ruido, s, vec3f(lo * .11 + .3, .4), 0.).b; c += U.luna.w * ext * (vec3f(.95, .97, 1.) * 5.5 * smoothstep(1., .93, length(lo)) * step(0., ml) * mix(.45, 1.1, smoothstep(.38, .6, ma)) + vec3f(.16, .2, .3) * pow(sat01(ml), 220.) * .8 + vec3f(.05, .065, .1) * pow(sat01(ml), 14.) * .5);
    let q = d * 300.; let i = floor(q); let r = h3(i); let f = fract(q) - .5; c += U.luna.w * dot(ext, vec3f(.33)) * smoothstep(.978, 1., r) * vec3f(.9 + .2 * h3(i + 3.), 1., 1.1) * .9 * exp(-dot(f, f) * 26.) * smoothstep(0., .2, d.y); }
  // velo de nubes altas
  let q = d.xz / (d.y + .16) * .21 + U.k.y * .0007; let w = fbm(q * 1.7) * .35; let f = fbm(q + w); let m = smoothstep(.60 - U.hor.w * .3, .80 - U.hor.w * .22, f) * smoothstep(.0, .22, d.y); let f3 = fbm(q + U.sol.xz * .035 + w); let base = c / max(ext, vec3f(.25));
  let nu = (c * .75 + dot(c, vec3f(.33)) * .3) + ext * U.sol.w * vec3f(1.5, 1.35, 1.2) * exp(-max(0., f3 - .4) * 7.) * (.12 + 1.6 * pow(sat01(mu), 6.)) * smoothstep(-.02, .2, U.sol.y + .06); c = mix(c, nu, m * .8);
  textureStore(sale, g.xy, vec4f(mix(foto, max(mix(c, U.sol.w * mix(U.hor.rgb, U.cen.rgb, smoothstep(0., .6, d.y)) * (1.05 + .5 * d.y + (fbm(q * .9 + w) - .5) * 1.5 * smoothstep(.0, .16, d0.y)), U.k.w), vec3f(0.)), U.k.x), 1.));
}
fn sat01(x: f32) -> f32 { return clamp(x, 0., 1.); }`;

// Lluvia y nieve: una caja de gotas que acompaña a la cámara; cada una sale de su número y del segundo.
export const CAE = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) uv: vec2f, @location(1) c: vec4f, @location(2) z: f32, @location(3) @interpolate(flat) m: vec2f };
@vertex fn vs(@builtin(vertex_index) iv: u32, @builtin(instance_index) n: u32) -> V {
  var o: V; o.s = vec4f(0., 0., -1., 1.); let h = azar(n * 2u + 11u); let h2 = azar(n * 2u + 12u); let T = Am.nie2.w; let copo = NIEVE == 1; let cu = select(Am.llu.x, Am.llu.y, copo); if (h2.w > cu) { return o; }
  let lejos = select(1., 3., copo && h2.z > .5); let caja = select(vec3f(38., 26., 38.), vec3f(26., 18., 26.) * lejos, copo); let v = Am.vie.xyz * mix(.75, 1.05, h2.x) + vec3f(0., select(-9.5 - 2.5 * h2.y, -1.1 - .9 * h2.y, copo), 0.);
  let lio = select(vec3f(0.), vec3f(sin(T * (1.3 + h2.x) + h2.y * 40.), .4 * sin(T * 1.9 + h2.z * 30.), cos(T * (1.1 + h2.z) + h2.x * 40.)) * .45, copo); let c0 = M.cam.xyz + M.f.xyz * caja.x * .42;
  let q = h.xyz * caja + v * T + lio; let p = c0 + (fract((q - c0) / caja) - .5) * caja; let z = dot(p - M.cam.xyz, M.f.xyz); if (z < .5) { return o; }
  o.m = vel(p, p - v * Am.hay.z); let ex = 1. / 100.; let A = M.vp * vec4f(p, 1.); let B = M.vp * vec4f(p - v * ex, 1.); let as2 = M.tam.xy; let r = select(.0021, mix(.009, .024, h.w * h.w) * mix(1., lejos, .6), copo); let px = r / z / M.u.w * as2.y * .5; let an = max(px, .55);
  let d = (A.xy / A.w - B.xy / B.w) * as2 * .5; let l = min(length(d), 260.); let di = select(vec2f(0., 1.), d / max(length(d), 1e-4), l > .01); let pe = vec2f(-di.y, di.x); let co = vec2f(f32(iv & 1u), f32(iv >> 1u)) * 2. - 1.;
  let des = pe * co.x * an + di * (co.y * (an + l * .5) - l * .5); o.s = vec4f(A.xy + des * 2. * M.tam.zw * A.w, A.zw); o.uv = co; o.z = z; let V0 = normalize(p - M.cam.xyz); let mu = dot(V0, M.sol.xyz);
  let am = cielo(normalize(vec3f(-V0.x, .5, -V0.z)), 5.); let lu = select(am * .55 + cielo(normalize(V0 + vec3f(0., .4, 0.)), 4.) * .6 + ESOL * PI * fase(mu, .8) * .35, am * 1.5 + ESOL * (.4 + PI * fase(mu, .6) * .6), copo) + vec3f(.7, .8, 1.) * Am.llu.z * 3.;
  let a = select(.8, .95, copo) * min(px / an, 1.) * select(1., 2. * an / (2. * an + l) * 1.5, copo) * select(3., 1., copo) * smoothstep(.5, 1.6, z / lejos) * smoothstep(caja.x * .92, caja.x * .6, z); let bb = bruma(o.s.xy / o.s.w * vec2f(.5, -.5) + .5, z); o.c = vec4f(lu * bb.a + bb.rgb, sat(a)); return o;
}
@fragment fn fs(v: V) -> Sale { let r2 = v.uv.x * v.uv.x + select(v.uv.y * v.uv.y * .3, v.uv.y * v.uv.y, NIEVE == 1); if (r2 > 1. || zEscena(v.s.xy) < v.z) { discard; } let a = v.c.a * (1. - r2); return Sale(vec4f(v.c.rgb * a, a), vec4f(v.m, 0., step(.1, a))); }`;      // con su movimiento: si no, el suavizado la borra

// Rayo: una tira partida que baja de la nube al suelo, con dos ramas. Dura un parpadeo.
export const RAYO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) x: f32, @location(1) f: f32, @location(2) z: f32 };
fn quiebra(u: f32, s: f32) -> vec2f { var o = vec2f(0.); var a = 1.; var k = 5.; for (var i = 0; i < 4; i++) { let x = u * k; let j = floor(x); let f = fract(x); let r = mix(azar(u32(j + s * 91. + f32(i) * 777.)).xy, azar(u32(j + 1. + s * 91. + f32(i) * 777.)).xy, f) - .5; o += r * a; a *= .48; k *= 2.3; } return o; }
@vertex fn vs(@builtin(vertex_index) iv: u32, @builtin(instance_index) n: u32) -> V {
  var o: V; o.s = vec4f(0., 0., -1., 1.); if (Am.ray.w <= .001) { return o; } let N = 96.; let u = f32(iv >> 1u) / N; let s = Am.llu.w * 100. + 1.; let alto = Am.ray.y - SUELO; var ini = 0.; var esc = 1.; if (n > 0u) { ini = .22 + .3 * f32(n - 1u); esc = .38; }
  let w = ini + u * select(.34, 1., n == 0u); let tr = quiebra(min(w, ini), s) * smoothstep(0., .08, min(w, ini)); var q = tr; if (n == 0u) { q = quiebra(w, s) * smoothstep(0., .08, w); } else { q = quiebra(ini, s) + (quiebra(u, s + f32(n) * 13.) - quiebra(0., s + f32(n) * 13.)) * esc + vec2f(select(-1., 1., n == 1u), .3) * u * .3; }
  let p = Am.ray.xyz + vec3f(q.x * alto * .34, -w * alto, q.y * alto * .34); let A = M.vp * vec4f(p, 1.); if (A.w < 1.) { return o; } let an = max(M.tam.y * .5 / A.w / M.u.w * select(1.1, .45, n > 0u), .7) * 9.; let co = f32(iv & 1u) * 2. - 1.; o.s = vec4f(A.xy + vec2f(co * an * 2. * M.tam.z * A.w, 0.), A.zw); o.x = co * 9.; o.f = Am.ray.w * select(1., .45 * (1. - u), n > 0u); o.z = A.w; return o;
}
@fragment fn fs(v: V) -> Sale { if (zEscena(v.s.xy) < v.z) { discard; } let a = exp(-v.x * v.x * .9) * 60. + exp(-abs(v.x) * .8) * 2.2; let bb = bruma(v.s.xy * M.tam.zw, min(v.z, LEJOS)); return Sale(vec4f(vec3f(.72, .82, 1.) * a * v.f * mix(bb.a, 1., .35), 0.), vec4f(0.)); }`;

// Halo de un farol en la niebla: la luz que dispersa el aire entre la cámara y lo que haya detrás, con su cuenta exacta (sin rejilla).
export const HALO = /* wgsl */`
struct Farol { p: vec4f, c: vec4f };      // sitio y alcance en metros; color
@group(2) @binding(0) var<storage, read> Fa: array<Farol>;
struct V { @builtin(position) s: vec4f, @location(0) @interpolate(flat) i: u32, @location(1) @interpolate(flat) d: f32 };
@vertex fn vs(@builtin(vertex_index) iv: u32, @builtin(instance_index) i: u32) -> V {
  var o: V; o.i = i; let f = Fa[i]; let q = f.p.xyz - M.cam.xyz; o.d = .0025 + densidadAmbiente(f.p.xyz); let co = vec2f(f32(iv & 1u), f32(iv >> 1u)) * 2. - 1.; let z = dot(q, M.f.xyz); if (z < -f.p.w) { o.s = vec4f(0., 0., -1., 1.); return o; }
  if (z < f.p.w * 1.2) { o.s = vec4f(co, .5, 1.); return o; }      // la cámara está dentro o pegada: toda la pantalla
  let p = f.p.xyz + (M.r.xyz * co.x + M.u.xyz * co.y) * f.p.w * 1.25; o.s = M.vp * vec4f(p, 1.); return o;
}
@fragment fn fs(v: V) -> Sale {
  let f = Fa[v.i]; let D = rayo(v.s.xy); let ln = length(D); let R = D / ln; let ze = zEscena(v.s.xy) * ln; let q = f.p.xyz - M.cam.xyz; let b = dot(q, R); let h2 = max(dot(q, q) - b * b, 0.); let r2 = f.p.w * f.p.w; if (h2 > r2) { discard; }
  let m = sqrt(r2 - h2); let t0 = max(b - m, 0.); let t1 = min(b + m, ze); if (t1 <= t0) { discard; } let h = sqrt(h2 + .012);
  let k = (atan((t1 - b) / h) - atan((t0 - b) / h)) / h; let cae = 1. - h2 / r2; let bb = bruma(v.s.xy * M.tam.zw, min(b / ln, LEJOS)); return Sale(vec4f(f.c.rgb * k * cae * cae * v.d * .5 * bb.a, 0.), vec4f(0.));
}`;

// Fondo para zonas sin foto de cielo propia: lo que haya en la panorámica.
export const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 3000.; let b = bruma(v.s.xy * M.tam.zw, LEJOS); let disco = DISCO * ESOL * vec3f(1., .9, .75) * (smoothstep(.999955, .999975, dot(d, M.sol.xyz)) * 60. + exp((dot(d, M.sol.xyz) - 1.) * 900.) * .35); return Sale(vec4f((cielo(d, 0.) + disco) * b.a + b.rgb, 1.), vec4f(vel(p, p), 0., 1.)); }`;
