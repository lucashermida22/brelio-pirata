// La forma del desierto. Todo lo que pinta, sombrea o alumbra arena lee la altura de aquí.
// Cada punto guarda dos alturas, barlovento y cara de avalancha, y la duna es la menor de las dos: la cresta es el corte exacto
// de dos superficies lisas y sale afilada a un metro y a diez kilómetros, sin depender de los puntos del mapa.
export const PASO = 1.875, LADO = 4096, VUELTA = PASO * LADO, ALZA = 1.5, SUBE = 32;       // metros por punto, puntos, metros hasta repetirse; las dunas medidas se amplían 1,5 en todo
export const TECHO = 190;

// Orilla: hacia dónde se acaba la arena. Allí el suelo de dunas se hunde despacio y asoma el terreno de verdad (la pieza de fondo lejano)
//   { hacia: [x, z] normalizado, desde, hasta: metros a lo largo de esa dirección, hunde: metros }
const num = (x) => Number(x).toFixed(5), SERPEA = 550;
const orillaW = (o) => (o ? `
const OR = vec2f(${num(o.hacia[0])}, ${num(o.hacia[1])}); const OD = ${num(o.desde)}; const OH = ${num(o.hasta - o.desde)}; const OM = ${num(o.hunde)}; const PEN = ${num(0.022 + (1.62 * o.hunde) / (o.hasta - o.desde))};
fn afuera(p: vec2f) -> f32 { let l = p.x * OR.y - p.y * OR.x; return (dot(p, OR) + 330. * sin(l / 1170.) + 220. * sin(l / 430. + 1.7) - OD) / OH; }
fn hunde(p: vec2f) -> f32 { let t = clamp(afuera(p), 0., 1.); return OM * t * t * (3. - 2. * t); }
fn pend(p: vec2f, l: i32) -> f32 { return select(.022, PEN, dot(p, OR) + ${SERPEA}. + PASO * 4. * exp2(f32(l)) > OD); }` : `
fn afuera(p: vec2f) -> f32 { return -1.; }
fn hunde(p: vec2f) -> f32 { return 0.; }
fn pend(p: vec2f, l: i32) -> f32 { return .022; }`);
export const ondaJS = (x, z, o) => {
  let h = 15 * Math.sin(x / 1510 + 1.3 * Math.sin(z / 2230)) + 13 * Math.sin(z / 1370 + x / 3300 + 2.1);
  if (o) { const l = x * o.hacia[1] - z * o.hacia[0], t = Math.min(1, Math.max(0, (x * o.hacia[0] + z * o.hacia[1] + 330 * Math.sin(l / 1170) + 220 * Math.sin(l / 430 + 1.7) - o.desde) / (o.hasta - o.desde))); h -= o.hunde * t * t * (3 - 2 * t); }
  return h;
};

export const CAMPO = (g = 1, orilla = null) => /* wgsl */`
@group(${g}) @binding(0) var tDun: texture_2d<f32>;
const PASO = ${PASO}; const LADO = ${LADO}.; const VUELTA = ${VUELTA}.;${orillaW(orilla)}
// Ondulación de varios kilómetros, para que dos vueltas del mapa nunca queden iguales
fn onda(p: vec2f) -> f32 { return 15. * sin(p.x / 1510. + 1.3 * sin(p.y / 2230.)) + 13. * sin(p.y / 1370. + p.x / 3300. + 2.1) - hunde(p); }
fn ondaG(p: vec2f) -> vec2f { let hu = hunde(p); let hg = (vec2f(hunde(p + vec2f(4., 0.)), hunde(p + vec2f(0., 4.))) - hu) / 4.; let a = cos(p.x / 1510. + 1.3 * sin(p.y / 2230.)); let b = cos(p.y / 1370. + p.x / 3300. + 2.1); return vec2f(15. * a / 1510. + 13. * b / 3300., 15. * a * 1.3 * cos(p.y / 2230.) / 2230. + 13. * b / 1370.) - hg; }
fn dos(i: vec2i, l: i32) -> vec2f { return textureLoad(tDun, i & vec2i((${LADO} >> u32(l)) - 1), l).rg; }
fn losa(p: vec2f, l: i32) -> f32 {       // altura sin la ondulación
  let x = p / (PASO * exp2(f32(l))) - .5; let i = vec2i(floor(x)); let f = fract(x);
  let h = mix(mix(dos(i, l), dos(i + vec2i(1, 0), l), f.x), mix(dos(i + vec2i(0, 1), l), dos(i + vec2i(1, 1), l), f.x), f.y); return min(h.x, h.y);
}
struct Liso { h: vec2f, x: vec2f, z: vec2f };      // las dos alturas y su pendiente en x y en z
fn liso(p: vec2f, l: i32) -> Liso {      // curva suave por 16 puntos, con su pendiente exacta
  let e = PASO * exp2(f32(l)); let q = p / e - .5; let i = vec2i(floor(q)); let f = fract(q); let g = 1. - f;
  let wx = vec4f(g.x * g.x * g.x, 4. - 6. * f.x * f.x + 3. * f.x * f.x * f.x, 4. - 6. * g.x * g.x + 3. * g.x * g.x * g.x, f.x * f.x * f.x) / 6.; let wy = vec4f(g.y * g.y * g.y, 4. - 6. * f.y * f.y + 3. * f.y * f.y * f.y, 4. - 6. * g.y * g.y + 3. * g.y * g.y * g.y, f.y * f.y * f.y) / 6.;
  let dx = vec4f(-g.x * g.x, f.x * (3. * f.x - 4.), g.x * (4. - 3. * g.x), f.x * f.x) * .5; let dy = vec4f(-g.y * g.y, f.y * (3. * f.y - 4.), g.y * (4. - 3. * g.y), f.y * f.y) * .5;
  var r = Liso(vec2f(0.), vec2f(0.), vec2f(0.)); for (var y = 0; y < 4; y++) { var a = vec2f(0.); var b = vec2f(0.); for (var x = 0; x < 4; x++) { let v = dos(i + vec2i(x, y) - 1, l); a += v * wx[x]; b += v * dx[x]; } r.h += a * wy[y]; r.x += b * wy[y]; r.z += a * dy[y]; }
  r.x /= e; r.z /= e; return r;
}
fn altura(p: vec2f) -> f32 { return losa(p, 0) + onda(p); }
`;

// Rayo contra las dunas: salta por encima de lo que sabe que es más bajo (mapa de máximos, Tevs 2008) y, ya cerca, avanza lo que la pendiente máxima permite.
export const MARCHA = /* wgsl */`
fn cima(p: vec2f, l: i32) -> f32 { return textureLoad(tCima, vec2i(floor(p / (PASO * 4. * exp2(f32(l))))) & vec2i((1024 >> u32(l)) - 1), l).r; }
// cono: cuánto se abre el rayo por metro. Con cono, devuelve hasta dónde pueden saltar a ciegas todos los rayos de dentro.
// Con cono da el sitio seguro desde el que empezar cada cuadro de la pantalla: el medio metro de más es porque en las hoyas la curva suave pasa por encima de la recta.
fn marcha(o: vec3f, d: vec3f, t0: f32, cono: f32, pasos: i32, tope: f32) -> vec2f {
  var t = t0; var l = 3; let hl = max(length(d.xz), 1e-4); let sube = max(.78 * hl - d.y + cono, .02); let pun = 2. * M.u.w * M.tam.w;
  for (var i = 0; i < pasos; i++) {
    let p = o + d * t; let y = p.y - onda(p.xz) - cono * t; let cae = d.y - cono - pend(p.xz, l) * hl; if ((y > ${TECHO}. && cae >= 0.) || t > tope) { return vec2f(t, 0.); }
    let m = cima(p.xz, l); 
    if (y > m) { var s = PASO * 4. * exp2(f32(l)) / hl; if (cae < 0.) { s = min(s, (y - m) / -cae); } t += max(s, .02); l = min(l + 1, 9); }
    else { let a = pun * t; var h = 0.; if (t < 90. && cono == 0. && y - m > -30.) { let q = liso(p.xz, 0); h = min(q.h.x, q.h.y); } else { h = losa(p.xz, clamp(i32(log2(a / PASO)), 0, 6)) + select(0., .5, cono > 0.); } let c = y - h; if (c < .3 * a + .002) { return vec2f(t, 1.); } t += c / sube; l = max(l - 1, 0); }
  }
  return vec2f(t, select(1., 0., cono == 0. && t > tope * .9));
}`;

// ---------- se calcula una vez, al montar ----------
// Mitades de las dos alturas por separado, para que la cresta siga siendo un corte también de lejos
export const MITADES = /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var sale: texture_storage_2d<rg32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec2i(g.xy) * 2; if (any(g.xy >= textureDimensions(sale))) { return; } textureStore(sale, g.xy, (textureLoad(t, i, 0) + textureLoad(t, i + vec2i(1, 0), 0) + textureLoad(t, i + vec2i(0, 1), 0) + textureLoad(t, i + vec2i(1, 1), 0)) * .25); }`;
// Lo más alto de cada bloque; luego, contando los ocho vecinos. Cada cara por su lado: entre dos puntos la cresta sube más que en ellos, y el rayo la atravesaba
export const CIMAS = /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var sale: texture_storage_2d<r32float, write>;
@compute @workgroup_size(8, 8) fn primera(@builtin(global_invocation_id) g: vec3u) { var m = vec2f(-1e9); for (var y = -1; y < 5; y++) { for (var x = -1; x < 5; x++) { m = max(m, textureLoad(t, (vec2i(g.xy) * 4 + vec2i(x, y)) & vec2i(${LADO - 1}), 0).rg); } } textureStore(sale, g.xy, vec4f(min(m.x, m.y) + .15)); }
@compute @workgroup_size(8, 8) fn mitad(@builtin(global_invocation_id) g: vec3u) { if (any(g.xy >= textureDimensions(sale))) { return; } let i = vec2i(g.xy) * 2; textureStore(sale, g.xy, vec4f(max(max(textureLoad(t, i, 0).r, textureLoad(t, i + vec2i(1, 0), 0).r), max(textureLoad(t, i + vec2i(0, 1), 0).r, textureLoad(t, i + vec2i(1, 1), 0).r)))); }
@compute @workgroup_size(8, 8) fn vecinos(@builtin(global_invocation_id) g: vec3u) { let n = vec2i(textureDimensions(t)); if (any(g.xy >= vec2u(n))) { return; } var m = -1e9; for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) { m = max(m, textureLoad(t, (vec2i(g.xy) + vec2i(x, y) + n) % n, 0).r); } } textureStore(sale, g.xy, vec4f(m)); }`;

const N = 2048;
// centro: el mapa de sombra da la vuelta cada 7,7 km, pero la ondulación no. Con un centro, en la vuelta que lo rodea la cuenta la lleva dentro y la sombra es exacta; sin él, se corrige después a ojo.
export const VUELVE = (centro) => (centro ? `fn suya(p: vec2f) -> vec2f { return p + VUELTA * round((vec2f(${num(centro[0])}, ${num(centro[1])}) - p) / VUELTA); }\n` : '');
// Hasta qué altura llega la sombra en cada punto y a cuántos metros está la cresta que la da
export const SOMBRA = (orilla, centro) => CAMPO(0, orilla) + VUELVE(centro) + /* wgsl */`
@group(0) @binding(1) var<uniform> U: vec4f;      // hacia el sol en planta, lo que baja por metro, salto (negativo en la primera pasada)
@group(0) @binding(2) var antes: texture_2d<f32>; @group(0) @binding(3) var sale: texture_storage_2d<rgba16float, write>;
fn lee(p: vec2f) -> vec2f { let q = p / VUELTA * ${N}. - .5; let i = vec2i(floor(q)); let f = fract(q); var v = 0.; var w = 0.; var m = vec2f(-1e4, 0.); for (var k = 0; k < 4; k++) { let o = vec2i(k & 1, k >> 1); let e = textureLoad(antes, (i + o) & vec2i(${N - 1}), 0).rg; let g = mix(1. - f, f, vec2f(o)); if (e.x > -900.) { v += e.x * g.x * g.y; w += g.x * g.y; if (e.x > m.x) { m = e; } } } if (w < .3) { return vec2f(-1e3, 0.); } return vec2f(v / w, m.y); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = (vec2f(g.xy) + .5) * VUELTA / ${N}.; let s = abs(U.w); let q = p + U.xy * s; var r = vec2f(-1e3, 0.);
  if (U.w < 0.) { r = vec2f(losa(q, 0)${centro ? ' + onda(suya(p) + U.xy * s)' : ''} - U.z * s, s); } else { r = lee(p); let e = lee(q); if (e.x - U.z * s > r.x) { r = vec2f(e.x - U.z * s, e.y + s); } }
  textureStore(sale, g.xy, vec4f(r, 0., 1.));
}`;

// Luz que llega a cada punto desde las dunas de alrededor, y cuánto cielo ve. Se repite: la segunda pasada ya rebota en lo alumbrado por la primera.
export const REBOTE = (orilla, centro) => CAMPO(0, orilla) + VUELVE(centro) + /* wgsl */`
struct R { sol: vec4f, luz: vec4f, cie: vec4f, arena: vec4f };
@group(0) @binding(1) var<uniform> U: R; @group(0) @binding(2) var tSom: texture_2d<f32>; @group(0) @binding(3) var antes: texture_2d<f32>; @group(0) @binding(4) var sale: texture_storage_2d<rgba16float, write>;
const n = 1024.; const m = VUELTA / n;
fn norma(p: vec2f) -> vec3f { let e = m * .5; return normalize(vec3f(losa(p - vec2f(e, 0.), 1) - losa(p + vec2f(e, 0.), 1), 2. * e, losa(p - vec2f(0., e), 1) - losa(p + vec2f(0., e), 1))); }
fn da(p: vec2f, h: f32) -> vec3f {       // lo que devuelve la arena de p
  let N = norma(p); let s = textureLoad(tSom, vec2i(floor(p / VUELTA * ${N}.)) & vec2i(${N - 1}), 0).r${centro ? ' - onda(suya(p))' : ''}; let v = smoothstep(-.6, .6, h - s); let a = textureLoad(antes, vec2i(floor(p / m)) & vec2i(1023), 0);
  return U.arena.rgb * (U.luz.rgb * max(dot(N, U.sol.xyz), 0.) * v + U.cie.rgb * a.a + a.rgb); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = (vec2f(g.xy) + .5) * m; let h = losa(p, 1); let N = norma(p); var re = vec3f(0.); var ci = 0.; var tot = 0.; const A = 20;
  for (var a = 0; a < A; a++) {
    let an = (f32(a) + .5) / f32(A) * 6.2831853; let d = vec2f(cos(an), sin(an)); var ho = -.9; var q = vec3f(0.); var r = 5.;
    // cada tramo que sube el horizonte tapa una franja de cielo y pone en su lugar la luz de esa ladera
    let nh = dot(N.xz, d); for (var j = 0; j < 13; j++) { let x = p + d * r; let y = losa(x, clamp(j / 3, 0, 4)); let t = (y - h) / r; if (t > ho) { let e0 = atan(ho); let e1 = atan(t); let em = (e0 + e1) * .5; let w = (e1 - e0) * cos(em) * max(nh * cos(em) + N.y * sin(em), 0.); if (w > 0.) { q += da(x, y) * w; } ho = t; } r *= 1.52; }
    var c = 0.; let e0 = atan(ho); for (var k = 0; k < 4; k++) { let e = mix(e0, 1.5707963, (f32(k) + .5) / 4.); c += (1.5707963 - e0) / 4. * cos(e) * max(nh * cos(e) + N.y * sin(e), 0.); } ci += c; re += q;
  }
  let w = 6.2831853 / f32(A) / 3.14159265; textureStore(sale, g.xy, vec4f(re * w, ci * w));
}`;

// Las dunas vistas desde el sol, en el mapa fijo de la zona: la sombra que reciben el dragón y el polvo
export const PROYECTA = (orilla) => CAMPO(0, orilla) + /* wgsl */`
struct S { vp: mat4x4f, o: vec4f }; @group(0) @binding(1) var<uniform> U: S;
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> @builtin(position) vec4f { let c = array<vec2f, 6>(vec2f(0., 0.), vec2f(0., 1.), vec2f(1., 0.), vec2f(1., 0.), vec2f(0., 1.), vec2f(1., 1.))[i % 6u]; let q = i / 6u; let n = u32(U.o.z); let p = U.o.xy + (vec2f(f32(q % 128u), f32(q / 128u)) + 128. * vec2f(f32(k % n), f32(k / n)) + c) * U.o.w; return U.vp * vec4f(p.x, altura(p) - .6, p.y, 1.); }`;
