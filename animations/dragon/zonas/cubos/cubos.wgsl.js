// Sombreadores del mundo de cubos en el motor común: bloques, agua, cristales y cielo. Técnica propia, sin código de ningún pack.
// El sol es ESOL, la sombra solMontana/solDragon y el aire conBruma, como en las demás zonas. Lo que alumbra además son las lámparas del juego.
const n = (x) => { const s = `${+x.toFixed(5)}`; return /[.e]/.test(s) ? s : `${s}.`; }, v3 = (l) => `vec3f(${l.map(n).join(', ')})`;

// Alturas del sol y colores, en lineal. sol: hacia él; luz: la suya, ya dividida por pi; amb: la del cielo; arriba y borde: el cielo; halo: resplandor alrededor del sol
export const HORAS = {
  dia: { sol: [-0.50, 0.66, 0.46], luz: [4.22, 3.98, 3.54], amb: [0.50, 0.70, 1.10], arriba: [0.055, 0.19, 0.62], borde: [0.42, 0.68, 1.02], halo: [0.96, 0.87, 0.63], aire: 0.00028, exposicion: 1.0 },
  tarde: { sol: [-0.33, 0.26, -0.91], luz: [6.34, 3.34, 1.28], amb: [0.52, 0.60, 0.95], arriba: [0.085, 0.20, 0.58], borde: [1.02, 0.60, 0.35], halo: [1.63, 0.76, 0.27], aire: 0.0003, exposicion: 1.12 },
  nether: { sol: [0.1, 0.995, 0], luz: [0, 0, 0], amb: [0, 0, 0], arriba: [0.16, 0.03, 0.018], borde: [0.16, 0.03, 0.018], halo: [0, 0, 0], aire: 0.0024, exposicion: 1.15 },
};

const CIELOS = (h) => /* wgsl */`
const HSOL = ${v3(h.sol)}; const HLUZ = ${v3(h.luz)}; const HAMB = ${v3(h.amb)}; const HARR = ${v3(h.arriba)}; const HBOR = ${v3(h.borde)}; const HHAL = ${v3(h.halo)}; const NETHER = ${h.luz[0] ? 'false' : 'true'};
fn cieloCubos(d: vec3f) -> vec3f {      // sin sol ni nubes: luz y reflejos
  if (NETHER) { return HBOR * (.7 + .5 * max(-d.y, 0.)); }
  let y = max(d.y, 0.); let h = exp(-y * 4.6); let c = max(dot(d, HSOL), 0.); let lado = .5 + .5 * dot(normalize(d.xz + 1e-4), normalize(HSOL.xz));
  let b = mix(mix(HBOR, HARR * 2.2 + HAMB * .12, .35), HBOR, mix(1., lado, clamp(1.3 - HSOL.y * 2., 0., 1.)));
  return mix(HARR, b, h) + HHAL * (pow(c, 6.) * .16 + pow(c, 40.) * .30 + pow(c, 300.) * .7) * (.35 + .65 * h);
}
`;
/** Lo que comparten las piezas de la zona, también el dragón. ver: hasta dónde hay mundo, en metros. El hueco 14 lleva el mapa de nubes. */
export const COMUN = (h, ver) => CIELOS(h) + /* wgsl */`
@group(0) @binding(14) var tNub: texture_2d<f32>;
const VER = ${n(ver)};
fn cupula(N: vec3f) -> vec3f {      // luz de alrededor a cielo abierto
  if (NETHER) { return vec3f(.40, .17, .12) * (.62 + .25 * N.y + .12 * abs(N.x)); }
  var c = mix(HAMB * .62 + HBOR * .30, HAMB * 1.05 + HARR * .5, .5 + .5 * N.y); c += HHAL * .10 * max(dot(N, normalize(vec3f(HSOL.x, .15, HSOL.z))), 0.);
  return c + ESOL * max(HSOL.y, .12) * vec3f(.17, .16, .09) * (.62 - .38 * N.y);
}
fn sombraDeNube(p: vec3f) -> f32 { let t = (236. - p.y) / max(HSOL.y, .12); if (NETHER || t < 0.) { return 1.; } let q = (p.xz + HSOL.xz * t + vec2f(M.t.x * 1.1, 0.)) / 3072.; return 1. - .55 * smoothstep(.2, .8, textureSampleLevel(tNub, sRep, q, 1.5).r); }
fn solConNube(p: vec3f, r: f32, g: f32) -> f32 { return solMontana(p, r, g) * sombraDeNube(p); }      // para el dragón, en lugar de solMontana
fn solAqui(p: vec3f, N: vec3f, g: f32) -> f32 {      // donde no llega el mapa de sombras hay sol
  if (NETHER) { return 0.; }
  let q = enSombra(M.solVP, p); let b = max(abs(q.x - .5), abs(q.y - .5)); let z = length(p - M.cam.xyz); let c = p + N * (.07 + z * .0006);
  var s = 1.; if (b < .5) { s = mix(solMontana(c, .0004, g), 1., smoothstep(.48, .5, b)); }
  return s * solDragon(c, .0026, g, .0025) * sombraDeNube(p);
}
`;
export const DENSIDAD = (h) => (h.luz[0] ? /* wgsl */`fn densidad(p: vec3f) -> f32 { return ${n(h.aire)} * (.35 + 3.2 * exp(-max(p.y - 62., 0.) * .028)); }
` : /* wgsl */`fn densidad(p: vec3f) -> f32 { return 0.; }
`);
// para el dragón. Su piel no se pinta donde ya es de cubos, según M.boca: detrás de un plano o, con bola, dentro de una esfera (centro y radio)
export const AMBIENTE = (bola) => /* wgsl */`fn ambiente(p: vec3f, N: vec3f) -> vec3f { if (${bola ? 'length(p - M.boca.xyz) < M.boca.w' : 'any(M.boca.xyz != vec3f(0.)) && dot(p, M.boca.xyz) < M.boca.w'}) { discard; } return cupula(N) * factorInd() * select(1., 1.6, NETHER); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { let suelo = cupula(vec3f(0., 1., 0.)) * vec3f(.16, .19, .12); return mix(suelo, cielo(d, 1. + rug * 6.), smoothstep(-.25, .3, d.y)) * factorInd(); }
`;
export const PANORAMA = (h) => /* wgsl */`@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>;
` + CIELOS(h) + /* wgsl */`@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let uv = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)); let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265; textureStore(sale, g.xy, vec4f(cieloCubos(vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b))), 1.)); }`;

// Cada cara son 32 bytes (tools/malla.mjs) que el sombreador lee solo: seis vértices por cara, sin atributos. El número de instancia es el del grupo.
const CARA = /* wgsl */`
@group(1) @binding(0) var<storage, read> Q: array<vec4u>; @group(1) @binding(1) var<storage, read> Gr: array<vec4f>; @group(1) @binding(2) var tBlo: texture_2d_array<f32>; @group(1) @binding(3) var sBlo: sampler;
struct V { @invariant @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) c: vec4f, @location(3) pie: f32, @location(4) @interpolate(flat) n: vec3f, @location(5) @interpolate(flat) k: vec3f, @location(6) @interpolate(flat) h: vec3f, @location(7) @interpolate(flat) l: vec4f, @location(8) @interpolate(flat) a: vec4f, @location(9) @interpolate(flat) f: vec2u };
fn corto(v: u32) -> f32 { return f32(extractBits(i32(v), 0u, 16u)); }
fn byte(v: u32, d: u32) -> f32 { return f32(extractBits(i32(v), d, 8u)); }
fn rafaga(p: vec3f, fl: u32, pie: f32, T: f32) -> vec3f {
  let g = .35 + .65 * pow(.5 + .5 * sin(p.x * .045 + p.z * .03 - T * .9), 2.);
  if ((fl & 8u) != 0u) { return vec3f(p.x + pie * g * (.13 * sin(T * 2.1 + p.x * .7 + p.z * .4) + .06), p.y, p.z + pie * g * .09 * cos(T * 1.7 + p.x * .4 + p.z * .8)); }
  if ((fl & 16u) != 0u) { return p + g * .045 * vec3f(sin(T * 1.9 + p.y * 1.3 + p.z), .6 * sin(T * 1.5 + p.x * 1.1), cos(T * 1.7 + p.y + p.x)); }
  return p;
}
fn saca(vi: u32, gi: u32) -> V {
  let i = vi / 6u; let k = vi % 6u; let a = Q[i * 2u]; let b = Q[i * 2u + 1u]; var e = k; if (k == 3u) { e = 2u; } else if (k == 4u) { e = 1u; } else if (k == 5u) { e = 3u; } let q = vec2f(f32(e & 1u), f32(e >> 1u));
  let P = vec3f(corto(a.x), corto(a.x >> 16u), corto(a.y)); let U = vec3f(byte(a.y, 16u), byte(a.y, 24u), byte(a.z, 0u)); let W = vec3f(byte(a.z, 8u), byte(a.z, 16u), byte(a.z, 24u)); let t = unpack4x8unorm(a.w) * 255.; let fl = (b.y >> 8u) & 255u;
  var v: V; var p = (P + U * q.x + W * q.y) / 64.; let g = Gr[gi]; p.x += g.x; p.z += g.y;
  v.pie = select(1., 1. - q.y, (fl & 8u) != 0u); v.p = rafaga(p, fl, v.pie, M.t.y); v.q = rafaga(p, fl, v.pie, M.t.y - M.t.z);
  if ((fl & 4u) != 0u && W.y > -.5 && U.y == 0.) { v.p.y += .035 * (sin(p.x * .9 + M.t.y * 1.3) + sin(p.z * 1.1 + M.t.y * 1.1 + p.x * .5)) - .03; v.q = v.p; }
  v.c = vec4f(mix(t.xy, t.zw, select(q, q.yx, (fl & 1u) != 0u)) / 128., q); v.n = normalize(cross(W, U)); v.f = vec2u(b.x & 65535u, fl);
  v.k = pow(vec3f(f32((b.x >> 16u) & 255u), f32(b.x >> 24u), f32(b.y & 255u)) / 255., vec3f(2.2));
  v.l = vec4f(f32((b.y >> 16u) & 255u), f32(b.y >> 24u), f32(b.z & 255u), f32((b.z >> 8u) & 255u)); v.a = vec4f(f32((b.z >> 16u) & 255u), f32(b.z >> 24u), f32(b.w & 255u), f32((b.w >> 8u) & 255u)) / 255.;
  let h = b.w >> 16u; v.h = pow(vec3f(f32(h >> 11u), f32((h >> 5u) & 63u), f32(h & 31u)) / vec3f(31., 63., 31.), vec3f(2.2)); return v;
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) g: u32) -> V { var v = saca(i, g); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32, @builtin(instance_index) g: u32) -> V { var v = saca(i, g); v.s = M.solVP * vec4f(v.p, 1.); return v; }
// Dieciséis dibujos de 16×16 por capa. Los niveles no se mezclan con el vecino: se lee por dentro del borde.
fn lee(cual: u32, p: vec2f, lod: f32) -> vec4f { let c = cual & 15u; let m = .5 * exp2(ceil(lod)); return textureSampleLevel(tBlo, sBlo, (vec2f(f32(c & 3u), f32(c >> 2u)) * 16. + clamp(p, vec2f(m), vec2f(16. - m))) / 64., cual >> 4u, lod); }
// De cerca, píxeles nítidos con el borde suavizado a un punto de pantalla; de lado, varias lecturas a lo largo, para que no se emborrone
fn dibujo(cual: u32, uv: vec2f, dx0: vec2f, dy0: vec2f) -> vec4f {
  let dx = dx0 * 16.; let dy = dy0 * 16.; let w = max(abs(dx) + abs(dy), vec2f(1e-5)); let p0 = uv * 16.; let f = fract(p0) - .5; let p = floor(p0) + .5 + select(f, clamp((abs(f) - .5) / w + .5, vec2f(0.), vec2f(.5)) * sign(f), w < vec2f(1.));
  let lx = length(dx); let ly = length(dy); let ma = max(lx, ly); let mi = min(lx, ly); let eje = select(dy, dx, lx > ly); let N = clamp(ceil(ma / max(mi, 1.)), 1., 6.); let lod = clamp(log2(max(ma / N, 1.)), 0., 4.);
  if (N < 1.5) { return lee(cual, p, lod); }
  var s = vec4f(0.); for (var i = 0.; i < N; i += 1.) { s += lee(cual, p + eje * ((i + .5) / N - .5), lod); } return s / N;
}
fn mezcla4(c: vec4f, q: vec2f) -> f32 { return mix(mix(c.x, c.y, q.x), mix(c.z, c.w, q.x), q.y); }
fn hueco(a: f32, dx: vec2f, dy: vec2f, g: f32) -> bool { let lod = .5 * log2(max(max(dot(dx, dx), dot(dy, dy)) * 256., 1.)); return a * (1. + lod * .25) < .35 + .25 * g; }
`;

export const MUNDO = CARA + /* wgsl */`
@fragment fn fsSol(v: V) { let t = lee(v.f.x, v.c.xy * 16., 0.); if (t.a < .4) { discard; } }
@fragment fn fs(v: V) -> Sale {
  let dx = dpdx(v.c.xy); let dy = dpdy(v.c.xy); let fl = v.f.y; let t = dibujo(v.f.x, v.c.xy, dx, dy); let g = grano(v.s.xy); if ((fl & 32u) != 0u && hueco(t.a, dx, dy, fract(g + .37))) { discard; }
  let al = t.rgb * v.k; let N = v.n; let ci = floor(v.l / 16.); let c = mezcla4(ci, v.c.zw) / 15.; let l = mezcla4(v.l - ci * 16., v.c.zw) / 15.; var ao = mezcla4(v.a, v.c.zw); ao = mix(ao * ao, ao, .55);
  let r = v.p - M.cam.xyz; let d = length(r); let dir = r / d; let planta = (fl & 8u) != 0u; let hoja = (fl & 16u) != 0u; let L = M.sol.xyz; let cc = c * c * (.35 + .65 * c);
  var nl = max(dot(N, L), 0.); if (planta) { nl = .60 + .25 * L.y; } else if (hoja) { nl = mix(nl, .6, .5); }
  var sh = 0.; if (nl > 0.) { sh = solAqui(v.p, select(N, vec3f(0., .4, 0.), planta), g) * smoothstep(0., .25, c); }
  var S = ESOL * nl * sh; if (planta || hoja) { S += ESOL * sh * pow(max(dot(dir, L), 0.), 5.) * select(1.1, 1.5, planta) * vec3f(1.05, 1., .45); if (planta) { ao *= .55 + .45 * v.pie; } }      // el sol atraviesa hojas y hierba
  var A = cupula(N) * factorInd() * ao; if (!NETHER) { A = A * cc + vec3f(.010, .012, .018) * ao; }
  let La = v.h * (l * l * l * l * 3.4 + l * l * .42) * (.3 + .7 * ao);
  var col = al * (S + A + La);
  if ((fl & 96u) == 64u) { let R = reflect(dir, N); let F = .05 + .55 * pow(1. - max(dot(-dir, N), 0.), 5.); col += (cielo(R, 1.5) * cc * F * .8 + ESOL * sh * pow(max(dot(R, L), 0.), 90.) * 2. * max(nl, .15)) * smoothstep(.02, .35, dot(t.rgb, vec3f(.33))); }
  if ((fl & 2u) != 0u) { let em = smoothstep(.30, .85, max(t.r, max(t.g, t.b))); col += al * (v.h * .5 + .6) * em * em * 2.6; }
  col = min(col, vec3f(60.)); let fin = 1. - exp(-pow(length(r.xz) / (VER * .9), 6.)); if (!NETHER) { col = mix(col, cieloCubos(normalize(vec3f(dir.x, max(dir.y, 0.) * .6 + .015, dir.z))), fin); } else { col = mix(HBOR, col, exp(-pow(d / 120., 1.5))); }      // donde acaba el mundo, cielo
  return Sale(vec4f(conBruma(col, v.s.xy * M.tam.zw, dot(r, M.f.xyz)), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

// Las mismas caras cuando se mueven: detrás de las de ahora, a tantas caras, van las del fotograma anterior
export const SUELTO = (tantas) => MUNDO.replace('v.s = M.vp * vec4f(v.p, 1.);', `v.q = saca(i + ${tantas * 6}u, g).p; v.s = M.vp * vec4f(v.p, 1.);`) + /* wgsl */`
@vertex fn vsDra(@builtin(vertex_index) i: u32, @builtin(instance_index) g: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(saca(i, g).p, 1.); }`;

// Agua y cristales. Primero se pinta solo su profundidad (fsHondo) y luego el color de la cara más cercana.
export const AGUA = CARA.replaceAll('@group(1)', '@group(2)') + /* wgsl */`
@group(2) @binding(4) var tAgua: texture_depth_2d;
fn onda(p: vec2f) -> f32 { var s = 0.; var a = .5; var q = p * .55; let T = M.t.y; for (var i = 0; i < 5; i++) { s += a * sin(q.x + T * (.9 + .35 * f32(i)) + sin(q.y * .8 + T * .6) * 1.3); q = mat2x2f(.8, .6, -.6, .8) * q * 1.83 + 1.7; a *= .55; } return s; }
fn causticas(p: vec2f) -> f32 { return pow(clamp(1. - abs(onda(p * 2.2) + onda(p.yx * 2.4 + 4.)) * .55, 0., 1.), 4.); }
fn enP(q: vec3f) -> vec3f { let w = dot(q, M.f.xyz); return vec3f(vec2f(dot(q, M.r.xyz) / M.r.w, -dot(q, M.u.xyz) / M.u.w) / w * .5 + .5, w); }
fn espejo(p: vec3f, r: vec3f, fondo: vec3f, g: f32) -> vec3f {
  var t = .25 * (1. + g); for (var i = 0; i < 26; i++) {
    let e = enP(p + r * t); if (e.z <= M.cam.w || any(e.xy < vec2f(0.)) || any(e.xy > vec2f(1.))) { break; } let z = zEscena(e.xy * M.tam.xy);
    if (e.z > z && e.z - z < t * .45 + .6) { var a = t / 1.32; var b = t; var u = e.xy; for (var k = 0; k < 5; k++) { let m = (a + b) * .5; let h = enP(p + r * m); u = h.xy; if (h.z > zEscena(h.xy * M.tam.xy)) { b = m; } else { a = m; } } let bo = smoothstep(vec2f(0.), vec2f(.08), u) * smoothstep(vec2f(0.), vec2f(.08), 1. - u); return mix(fondo, textureSampleLevel(tCol, sFij, u, 0.).rgb, bo.x * bo.y); }
    t *= 1.32; } return fondo;
}
@fragment fn fsHondo(v: V) {}
@fragment fn fs(v: V) -> Sale {
  let dx = dpdx(v.c.xy); let dy = dpdy(v.c.xy); let s = vec2i(v.s.xy); if (v.s.z < textureLoad(tPro, s, 0) || v.s.z < textureLoad(tAgua, s, 0) * .99999) { discard; }
  let fl = v.f.y; let t = dibujo(v.f.x, v.c.xy, dx, dy); let g = grano(v.s.xy); let ci = floor(v.l / 16.); let c = mezcla4(ci, v.c.zw) / 15.; let l = mezcla4(v.l - ci * 16., v.c.zw) / 15.; let cc = c * c;
  let r0 = v.p - M.cam.xyz; let d = length(r0); let dir = r0 / d; var N = v.n; if (dot(N, dir) > 0.) { N = -N; } let L = M.sol.xyz; let uv = v.s.xy * M.tam.zw; let z0 = dot(r0, M.f.xyz);
  let sh = solAqui(v.p, N, g) * smoothstep(0., .3, c); let La = v.h * (l * l * l * 2.4 + l * l * .4); let am = select(HAMB * .8 + HBOR * .3, vec3f(.3, .13, .1), NETHER);
  if ((fl & 4u) == 0u) {      // cristal
    let a = max(t.a, .10); let E = am * max(cc, select(0., 1., NETHER)) + ESOL * sh * (.35 + .65 * max(dot(N, L), 0.)) + La; let R = reflect(dir, N); let F = .04 + .8 * pow(1. - max(dot(-dir, N), 0.), 5.);
    var col = t.rgb * v.k * E * a + cielo(R, 1.) * cc * F * .7 + ESOL * sh * pow(max(dot(R, L), 0.), 300.) * 3.; if ((fl & 2u) != 0u) { col += t.rgb * v.k * 2. * a; } let al = min(a + F * .5, 1.); let b = bruma(uv, z0);
    return Sale(vec4f(col * b.a + b.rgb * al, al), vec4f(vel(v.p, v.p), 0., step(.5, al)));
  }
  let plana = abs(N.y) > .5; if (plana) { let e = .10; let s0 = onda(v.p.xz); let k = .20 / (1. + d * .012) * .25 / e; N = normalize(vec3f((s0 - onda(v.p.xz + vec2f(e, 0.))) * k, N.y, (s0 - onda(v.p.xz + vec2f(0., e))) * k)); }
  var u = uv + N.xz * .035 / (1. + d * .05); var ho = zEscena(u * M.tam.xy); if (ho < z0) { u = uv; ho = zEscena(v.s.xy); }
  let p = rayo(u * M.tam.xy) * ho; let hondo = max(length(p) - d, 0.); let hz = max(r0.y - p.y, 0.); var fo = textureSampleLevel(tCol, sFij, u, 0.).rgb;
  let cw = p.xz + M.cam.xz + L.xz / max(L.y, .2) * hz; if (hondo < 60.) { fo *= 1. + causticas(cw) * 2.2 * sh * exp(-hz * .22) * smoothstep(0., .4, hz); }
  let tinte = mix(v.k, vec3f(.02, .20, .30), .45); let dif = tinte * ((HAMB * .8 + HBOR * .25) * cc + ESOL * max(L.y, .15) * sh * .32 + La * .6) * (.75 + .35 * t.r);
  let dentro = fo * exp(-hondo * vec3f(.30, .085, .055)) + dif * (1. - exp(-hondo * .17)) * .75;
  let F = .02 + .98 * pow(1. - max(dot(-dir, N), 0.), 5.); var R = reflect(dir, N); R.y = abs(R.y) + .005; var re = cieloCubos(R) * smoothstep(0., .5, c); if (F > .03 && plana) { re = espejo(r0, R, re, g); }
  let sp = pow(max(dot(R, L), 0.), 700.) * 60. + pow(max(dot(R, L), 0.), 90.) * 1.2; var col = mix(dentro, re, F) + ESOL * sh * sp * (F + .05);
  let es = (1. - smoothstep(0., .45, hz)) * smoothstep(.35, .9, .5 + .5 * onda(v.p.xz * 2.6) + .3 * t.r) * select(0., 1., plana); col = mix(col, (HAMB * cc + ESOL * sh * .4 + La) * .75, es * .45);      // espuma en la orilla
  return Sale(vec4f(conBruma(min(col, vec3f(60.)), uv, z0), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// Cielo que se ve: sol cuadrado y nubes de bloques con volumen
export const FONDO = /* wgsl */`
fn nubeEn(p: vec3f) -> f32 { let v = (p.y - 228.) / 16.; if (v < 0. || v > .62) { return 0.; } let q = (p.xz + vec2f(M.t.x * 1.1, 0.)) / 12.; return step(.5, textureLoad(tNub, vec2i(floor(q)) & vec2i(255), 0).r); }
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); var c = cieloCubos(d); let o = M.cam.xyz;
  if (!NETHER) {
    let sx = normalize(cross(HSOL, vec3f(0., 1., 0.))); let sy = cross(sx, HSOL); let co = dot(d, HSOL); if (co > 0. && max(abs(dot(d, sx)), abs(dot(d, sy))) / co < .050) { c += vec3f(34., 24., 12.); }
    let lo = 228.; let hi = 244.; var t0 = 0.; if (o.y < lo) { t0 = (lo - o.y) / d.y; } else if (o.y > hi) { t0 = (hi - o.y) / d.y; } let t1 = min((select(lo, hi, d.y > 0.) - o.y) / d.y, t0 + 420.);
    if (t1 > 0. && t0 >= 0. && t0 < 3400.) {
      let pa = (t1 - t0) / 14.; var t = t0 + pa * grano(v.s.xy); var T = 1.; var L = vec3f(0.); let fa = fase(co, .55) * PI * 1.5 + .32;
      for (var i = 0; i < 14 && T > .03; i++) { let p = o + d * t; t += pa; if (nubeEn(p) <= 0.) { continue; } let od = nubeEn(p + HSOL * 4.5) + nubeEn(p + HSOL * 9.) + nubeEn(p + HSOL * 13.5); let E = ESOL * exp(-od * .55) * fa * .62 + (HAMB * .55 + HARR * .5) * (.55 + .6 * sat((p.y - lo) / 12.)) + HBOR * .22; let a = 1. - exp(-pa * .40); L += T * a * E * .62; T *= 1. - a; }
      c = mix(c, c * T + L, exp(-t0 * .00075)); }
  }
  let p = o + d * 3000.; let b = bruma(v.s.xy * M.tam.zw, 500.); return Sale(vec4f(min(c, vec3f(60.)) * b.a + b.rgb, 1.), vec4f(vel(p, p), 0., 1.));
}`;
