// Sombreadores de la llegada en cubos. Bloques, agua, cristales y cielo salen de la zona de cubos del dragón (animations/dragon/zonas/cubos/).
// Lo propio de aquí: cada bloque llega volando como un cubo de lana (VUELO), se encaja en su sitio y se destiñe hasta ser hierba, tabla o piedra.
const n = (x) => { const s = `${+x.toFixed(5)}`; return /[.e]/.test(s) ? s : `${s}.`; }, v3 = (l) => `vec3f(${l.map(n).join(', ')})`;

// Alturas del sol y colores, en lineal. sol: hacia él; luz: la suya, ya dividida por pi; amb: la del cielo; arriba y borde: el cielo; halo: resplandor alrededor del sol
export const HORAS = {
  tarde: { sol: [-0.52, 0.40, -0.76], luz: [6.5, 4.2, 2.05], amb: [0.50, 0.63, 1.02], arriba: [0.07, 0.21, 0.62], borde: [0.86, 0.66, 0.50], halo: [1.45, 0.80, 0.34], aire: 0.00028, exposicion: 1.06 },
  manana: { sol: [-0.62, 0.62, -0.42], luz: [5.6, 4.7, 3.5], amb: [0.50, 0.70, 1.10], arriba: [0.10, 0.32, 0.86], borde: [0.60, 0.74, 0.92], halo: [0.70, 0.52, 0.34], aire: 0.00022, exposicion: 1.02 },
  nether: { nether: true, sol: [0.1, 0.995, 0], luz: [0, 0, 0], amb: [0, 0, 0], arriba: [0.16, 0.03, 0.018], borde: [0.16, 0.03, 0.018], halo: [0, 0, 0], aire: 0.0024, exposicion: 1.5 },
};

const CIELOS = (h) => /* wgsl */`
const HSOL = ${v3(h.sol)}; const HLUZ = ${v3(h.luz)}; const HAMB = ${v3(h.amb)}; const HARR = ${v3(h.arriba)}; const HBOR = ${v3(h.borde)}; const HHAL = ${v3(h.halo)}; const NETHER = ${!!h.nether};
fn cieloCubos(d: vec3f) -> vec3f {      // sin sol ni nubes: luz y reflejos
  if (NETHER) { return HBOR * (.7 + .5 * max(-d.y, 0.)); }
  let y = max(d.y, 0.); let h = exp(-y * 4.6); let c = max(dot(d, HSOL), 0.); let lado = .5 + .5 * dot(normalize(d.xz + 1e-4), normalize(HSOL.xz));
  let b = mix(mix(HBOR, HARR * 2.2 + HAMB * .12, .35), HBOR, mix(1., lado, clamp(1.3 - HSOL.y * 2., 0., 1.)));
  return mix(HARR, b, h) + HHAL * (pow(c, 6.) * .16 + pow(c, 40.) * .30 + pow(c, 300.) * .7) * (.35 + .65 * h);
}
`;
/** Lo que comparten las piezas de la zona, también el dragón. ver: hasta dónde hay mundo, en metros. El hueco 14 lleva el mapa de nubes. */
export const COMUN = (h, ver, boca, hebras, punto, puesto, tunel) => CIELOS(h) + /* wgsl */`
@group(0) @binding(14) var tNub: texture_2d<f32>;
const VER = ${n(ver)}; const PUNTO = ${punto}u; const BOCA = ${v3(boca)}; const TARDA = .95; const TUNEL = ${!!tunel};
const HEBRAS = array<vec3f, 6>(${hebras.map(v3).join(', ')});
fn hebra(i: u32) -> vec3f { var l = HEBRAS; return l[i % 6u]; }
fn azarB(c: vec3f) -> vec4f { return azar((u32(i32(c.x) + 4096) * 73856093u) ^ (u32(i32(c.y) + 4096) * 19349663u) ^ (u32(i32(c.z) + 4096) * 83492791u)); }
// En qué segundo queda puesto cada bloque: una ola que sale de la boca del túnel, corre por delante de Brinco y acaba en las montañas
fn puesto(c: vec3f, h: f32) -> f32 { ${puesto} }
fn cupula(N: vec3f) -> vec3f {      // luz de alrededor a cielo abierto
  if (NETHER) { return vec3f(.30, .16, .125) * (.62 + .25 * N.y + .12 * abs(N.x)); }
  var c = mix(HAMB * .62 + HBOR * .30, HAMB * 1.05 + HARR * .5, .5 + .5 * N.y); c += HHAL * .10 * max(dot(N, normalize(vec3f(HSOL.x, .15, HSOL.z))), 0.);
  return c + ESOL * max(HSOL.y, .12) * vec3f(.17, .16, .09) * (.62 - .38 * N.y);
}
fn sombraDeNube(p: vec3f) -> f32 { let t = (158. - p.y) / max(HSOL.y, .12); if (NETHER || t < 0.) { return 1.; } let q = (p.xz + HSOL.xz * t + vec2f(M.t.x * 1.1, 0.)) / 3072.; return 1. - .55 * smoothstep(.2, .8, textureSampleLevel(tNub, sRep, q, 1.5).r); }
fn solConNube(p: vec3f, r: f32, g: f32) -> f32 { return solMontana(p, r, g) * sombraDeNube(p); }      // para el dragón, en lugar de solMontana
fn solAqui(p: vec3f, N: vec3f, g: f32) -> f32 {      // donde no llega el mapa de sombras hay sol
  if (NETHER) { return 0.; }
  let q = enSombra(M.solVP, p); let b = max(abs(q.x - .5), abs(q.y - .5)); let z = length(p - M.cam.xyz); let c = p + N * (.07 + z * .0006);
  var s = 1.; if (b < .5) { s = mix(solMontana(c, .0004, g), 1., smoothstep(.48, .5, b)); }
  return s * solDragon(c, .0026, g, .0025) * sombraDeNube(p);
}
`;
export const DENSIDAD = (h) => (h.luz[0] ? /* wgsl */`fn densidad(p: vec3f) -> f32 { return ${n(h.aire)} * (.35 + 3.2 * exp(-max(p.y + 20., 0.) * .028)); }
` : /* wgsl */`fn densidad(p: vec3f) -> f32 { return 0.; }
`);
// para Brinco: la luz de alrededor y lo que se refleja, con los nombres que usa el dragón
export const AMBIENTE = /* wgsl */`fn ambiente(p: vec3f, N: vec3f) -> vec3f { return cupula(N) * factorInd(); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { let suelo = cupula(vec3f(0., 1., 0.)) * vec3f(.16, .19, .12); return mix(suelo, cielo(d, 1. + rug * 6.), smoothstep(-.25, .3, d.y)) * factorInd(); }
`;
export const PANORAMA = (h) => /* wgsl */`@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>;
` + CIELOS(h) + /* wgsl */`@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let uv = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)); let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265; textureStore(sale, g.xy, vec4f(cieloCubos(vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b))), 1.)); }`;

const DIBUJA = /* wgsl */`
// Dieciséis dibujos de 16×16 por capa. Los niveles no se mezclan con el vecino: se lee por dentro del borde.
fn lee(cual: u32, p: vec2f, lod: f32) -> vec4f { let c = cual & 15u; let m = .5 * exp2(ceil(lod)); return textureSampleLevel(tBlo, sBlo, (vec2f(f32(c & 3u), f32(c >> 2u)) * 16. + clamp(p, vec2f(m), vec2f(16. - m))) / 64., cual >> 4u, lod); }
// De cerca, píxeles nítidos con el borde suavizado a un punto de pantalla; de lado, varias lecturas a lo largo, para que no se emborrone
fn dibujo(cual: u32, uv: vec2f, dx0: vec2f, dy0: vec2f) -> vec4f {
  let dx = dx0 * 16.; let dy = dy0 * 16.; let w = max(abs(dx) + abs(dy), vec2f(1e-5)); let p0 = uv * 16.; let f = fract(p0) - .5; let p = floor(p0) + .5 + select(f, clamp((abs(f) - .5) / w + .5, vec2f(0.), vec2f(.5)) * sign(f), w < vec2f(1.));
  let lx = length(dx); let ly = length(dy); let ma = max(lx, ly); let mi = min(lx, ly); let eje = select(dy, dx, lx > ly); let N = clamp(ceil(ma / max(mi, 1.)), 1., 6.); let lod = clamp(log2(max(ma / N, 1.)), 0., 4.);
  if (N < 1.5) { return lee(cual, p, lod); }
  var s = vec4f(0.); for (var i = 0.; i < N; i += 1.) { s += lee(cual, p + eje * ((i + .5) / N - .5), lod); } return s / N;
}
`;

// Cada cara son 32 bytes (tools/malla.mjs) que el sombreador lee solo: seis vértices por cara, sin atributos. El número de instancia es el del grupo.
const CARA = /* wgsl */`
@group(1) @binding(0) var<storage, read> Q: array<vec4u>; @group(1) @binding(1) var<storage, read> Gr: array<vec4f>; @group(1) @binding(2) var tBlo: texture_2d_array<f32>; @group(1) @binding(3) var sBlo: sampler;
struct V { @invariant @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) c: vec4f, @location(3) pie: f32, @location(4) @interpolate(flat) n: vec3f, @location(5) @interpolate(flat) k: vec3f, @location(6) @interpolate(flat) h: vec3f, @location(7) @interpolate(flat) l: vec4f, @location(8) @interpolate(flat) a: vec4f, @location(9) @interpolate(flat) f: vec2u, @location(10) @interpolate(flat) e: vec4f };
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
  var v: V; let g = Gr[gi]; let en = vec3f(g.x, 0., g.y); var p = (P + U * q.x + W * q.y) / 64. * g.z + en; let no = normalize(cross(W, U));
  // hasta que su bloque llega, la cara no está; al encajar se aplasta un poco y rebota
  let ce = (floor(((P + (U + W) * .5) / 64. * g.z + en - no * .02) / g.z) + .5) * g.z; let az = azarB(floor(ce / g.z)); let edad = (M.t.x - puesto(ce, az.x)) / TARDA; let gor = 1. + .22 * exp(-edad * 5.) * cos(edad * 17.) * step(g.z, 1.);
  p = ce + (p - ce) * vec3f(gor, 2. - gor, gor) * select(smoothstep(-.4, .2, edad), 1., g.z < 2.); if (edad < select(-.4, 0., g.z < 2.)) { p = vec3f(0., -900., 0.); } v.e = vec4f(hebra(u32(az.y * 6.)), 1. - smoothstep(.12, .95, edad));
  v.pie = select(1., 1. - q.y, (fl & 8u) != 0u); v.p = rafaga(p, fl, v.pie, M.t.y); v.q = rafaga(p, fl, v.pie, M.t.y - M.t.z);
  if ((fl & 4u) != 0u && W.y > -.5 && U.y == 0.) { v.p.y += .035 * (sin(p.x * .9 + M.t.y * 1.3) + sin(p.z * 1.1 + M.t.y * 1.1 + p.x * .5)) - .03; v.q = v.p; }
  v.c = vec4f(mix(t.xy, t.zw, select(q, q.yx, (fl & 1u) != 0u)) / 128., q); v.n = normalize(cross(W, U)); v.f = vec2u(b.x & 65535u, fl);
  v.k = pow(vec3f(f32((b.x >> 16u) & 255u), f32(b.x >> 24u), f32(b.y & 255u)) / 255., vec3f(2.2));
  v.l = vec4f(f32((b.y >> 16u) & 255u), f32(b.y >> 24u), f32(b.z & 255u), f32((b.z >> 8u) & 255u)); v.a = vec4f(f32((b.z >> 16u) & 255u), f32(b.z >> 24u), f32(b.w & 255u), f32((b.w >> 8u) & 255u)) / 255.;
  let h = b.w >> 16u; v.h = pow(vec3f(f32(h >> 11u), f32((h >> 5u) & 63u), f32(h & 31u)) / vec3f(31., 63., 31.), vec3f(2.2)); return v;
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) g: u32) -> V { var v = saca(i, g); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32, @builtin(instance_index) g: u32) -> V { var v = saca(i, g); v.s = M.solVP * vec4f(v.p, 1.); return v; }
fn mezcla4(c: vec4f, q: vec2f) -> f32 { return mix(mix(c.x, c.y, q.x), mix(c.z, c.w, q.x), q.y); }
fn hueco(a: f32, dx: vec2f, dy: vec2f, g: f32) -> bool { let lod = .5 * log2(max(max(dot(dx, dx), dot(dy, dy)) * 256., 1.)); return a * (1. + lod * .25) < .35 + .25 * g; }
`;

export const MUNDO = CARA + DIBUJA + /* wgsl */`
@fragment fn fsSol(v: V) { let t = lee(v.f.x, v.c.xy * 16., 0.); if (t.a < .4) { discard; } }
@fragment fn fs(v: V) -> Sale {
  let dx = dpdx(v.c.xy); let dy = dpdy(v.c.xy); let ex = dpdx(v.c.zw); let ey = dpdy(v.c.zw); let fl = v.f.y; let t = dibujo(v.f.x, v.c.xy, dx, dy); let g = grano(v.s.xy); if ((fl & 32u) != 0u && hueco(t.a, dx, dy, fract(g + .37))) { discard; }
  var al = t.rgb * v.k; if (v.e.w > 0. && (fl & 40u) == 0u) { al = mix(al, v.e.rgb * dibujo(PUNTO, v.c.zw, ex, ey).rgb, v.e.w); } let N = v.n; let ci = floor(v.l / 16.); let c = mezcla4(ci, v.c.zw) / 15.; let l = mezcla4(v.l - ci * 16., v.c.zw) / 15.; var ao = mezcla4(v.a, v.c.zw); ao = mix(ao * ao, ao, .55);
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

// Cubos enteros que se mueven. VUELO: los del mundo camino de su sitio, sacados del segundo; SUELTOS: carretera, boca, puerta y Brinco, puestos por vivos.js en cada fotograma
const DADO = /* wgsl */`
struct D { p: vec3f, n: vec3f, uv: vec2f };
fn dado(i: u32) -> D {
  let k = i % 6u; let f = i / 6u; var e = k; if (k == 3u) { e = 2u; } else if (k == 4u) { e = 1u; } else if (k == 5u) { e = 3u; } let q = vec2f(f32(e & 1u), f32(e >> 1u)); let a = q.x - .5; let b = .5 - q.y;
  switch f {
    case 0u: { return D(vec3f(a, -.5, b), vec3f(0., -1., 0.), q); } case 1u: { return D(vec3f(a, .5, -b), vec3f(0., 1., 0.), q); }
    case 2u: { return D(vec3f(-a, b, -.5), vec3f(0., 0., -1.), q); } case 3u: { return D(vec3f(a, b, .5), vec3f(0., 0., 1.), q); }
    case 4u: { return D(vec3f(-.5, b, a), vec3f(-1., 0., 0.), q); } default: { return D(vec3f(.5, b, -a), vec3f(1., 0., 0.), q); }
  }
}
fn gira(q: vec4f, v: vec3f) -> vec3f { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
struct S { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec4f, @location(3) @interpolate(flat) n: vec3f, @location(4) @interpolate(flat) k: vec4f, @location(5) @interpolate(flat) t: vec4f, @location(6) @interpolate(flat) c: u32 };
@group(1) @binding(1) var tBlo: texture_2d_array<f32>; @group(1) @binding(2) var sBlo: sampler;
@fragment fn fs(v: S) -> Sale {      // k: color de la lana y cuánto queda de lana; t: tinte del dibujo y cuánta luz da
  let dx = dpdx(v.uv.xy); let dy = dpdy(v.uv.xy); let g = grano(v.s.xy); let N = normalize(v.n); let ex = dpdx(v.uv.zw); let ey = dpdy(v.uv.zw); let dib = dibujo(v.c, v.uv.xy, dx, dy); if (dib.a < .4 && v.k.w < .5) { discard; }
  let pu = dibujo(PUNTO, v.uv.zw, ex, ey).rgb; let al = mix(dib.rgb * v.t.rgb, v.k.rgb * pu, v.k.w);
  let r = v.p - M.cam.xyz; let d = length(r); let dir = r / d; let L = M.sol.xyz; let nl = mix(max(dot(N, L), 0.), sat(dot(N, L) * .75 + .25), v.k.w); var sh = 0.; if (nl > 0.) { sh = solAqui(v.p, N, g); }
  var col = al * (ESOL * nl * sh + cupula(N) * factorInd() * .92) + al * v.t.w; if (NETHER) { col += al * vec3f(.62, .50, .42) * (.75 + .25 * N.y); } col += v.k.rgb * (cupula(N) * .5 + ESOL * sh * .25) * pow(1. - max(dot(-dir, N), 0.), 3.) * .5 * v.k.w;      // la pelusa coge luz por el borde
  return Sale(vec4f(conBruma(min(col, vec3f(60.)), v.s.xy * M.tam.zw, dot(r, M.f.xyz)), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}
@fragment fn fsSol(v: S) {}`;
export const VUELO = DIBUJA + DADO + /* wgsl */`
@group(1) @binding(0) var<storage, read> Q: array<vec2u>;
fn corto(v: u32) -> f32 { return f32(extractBits(i32(v), 0u, 16u)); }
fn donde(c: vec3f, a: vec4f, e: f32, x: vec3f) -> vec3f {      // e: de 0, recién salido, a 1, en su sitio
  let f = 1. - e; let k = f * f; let ha = normalize(BOCA - c + vec3f(0., 6., 0.)); let an = k * (5. + a.z * 6.); let eje = normalize(a.xyz - .5);
  let o = ha * k * (10. + 16. * a.w) + vec3f(0., sin(f * 3.1416) * (3. + 5. * a.x), 0.) + cross(ha, vec3f(0., 1., 0.)) * sin(k * 4.) * (a.y - .5) * 12.; return c + o + gira(vec4f(eje * sin(an * .5), cos(an * .5)), x * mix(.35, 1., smoothstep(0., .5, e)) * smoothstep(0., .12, e));
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> S {
  let a = Q[n]; let y = extractBits(i32(a.x), 16u, 8u); let c = vec3f(corto(a.x), f32(y), corto(a.y)) + .5; let az = azarB(floor(c)); let e = 1. + (M.t.x - puesto(c, az.x)) / TARDA; var v: S; if (e <= 0. || e >= 1.) { v.s = vec4f(2., 2., 2., 0.); return v; }
  let d = dado(i); let me = smoothstep(4., 11., distance(donde(c, az, e, vec3f(0.)), M.cam.xyz)); if (me < .02) { v.s = vec4f(2., 2., 2., 0.); return v; } v.p = donde(c, az, e, d.p * me); v.q = donde(c, az, max(e - M.t.z / TARDA, 0.), d.p * me); let z = 1. - e; let k = z * z; let an = k * (5. + az.z * 6.); v.n = gira(vec4f(normalize(az.xyz - .5) * sin(an * .5), cos(an * .5)), d.n);
  v.uv = vec4f(d.uv, d.uv); v.k = vec4f(hebra(u32(az.y * 6.)), 1.); v.t = vec4f(1., 1., 1., 0.); let ca = a.y >> 16u; v.c = select((ca >> 8u) & 255u, ca & 255u, abs(d.n.y) > .5); v.s = M.vp * vec4f(v.p, 1.); return v;
}`;
/** Cada uno, 24 números: sitio y dibujo de arriba, giro, sitio de antes y dibujo de los lados, tamaño y cuánta luz da, lana y cuánta queda, tinte y puntos de dibujo por metro */
export const SUELTOS = DIBUJA + DADO + /* wgsl */`
struct C { p: vec4f, q: vec4f, a: vec4f, l: vec4f, k: vec4f, t: vec4f };
@group(1) @binding(0) var<storage, read> Q: array<C>;
fn caja(i: u32, n: u32) -> S { let c = Q[n]; let d = dado(i); var v: S; let x = gira(c.q, d.p * c.l.xyz); v.p = c.p.xyz + x; v.q = c.a.xyz + x; v.n = gira(c.q, d.n); let l = abs(d.n); let m = select(select(c.l.xy, c.l.zy, l.x > .5), c.l.xz, l.y > .5); v.uv = vec4f(select(d.uv, .5 + (d.uv - .5) * min(m * c.t.w, vec2f(1.)), c.t.w > 0.), .5 + (d.uv - .5) * min(m, vec2f(1.))); v.k = c.k; v.t = vec4f(c.t.rgb, c.l.w); v.c = u32(select(c.a.w, c.p.w, l.y > .5)); return v; }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> S { var v = caja(i, n); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsDra(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(caja(i, n).p, 1.); }`;

// Brinco y Ana: cada cubito va con su hueso. M.boca.x: cuánto se ha vuelto ya de cubos
export const CUBEADO = (huesos, lado, dibujo) => DIBUJA + DADO + /* wgsl */`
struct B { p: vec4f, c: vec4f };
@group(1) @binding(0) var<storage, read> Q: array<B>; @group(1) @binding(3) var<storage, read> Hu: array<vec4f>;
fn lleva(h: u32, p: vec4f) -> vec3f { return vec3f(dot(Hu[h], p), dot(Hu[h + 1u], p), dot(Hu[h + 2u], p)); }
fn cubito(i: u32, n: u32) -> S {
  let b = Q[n]; let d = dado(i); let h = u32(b.p.w) * 3u; let az = azar(n * 7u + 3u); let e = sat((M.boca.x * 1.12 - b.c.w - az.x * .03) / .09); let f = 1. - e; var v: S; if (e <= 0.) { v.s = vec4f(0., -900., 0., 1.); v.p = vec3f(0., -900., 0.); v.q = v.p; return v; }
  let an = f * f * 6.; let gi = vec4f(normalize(az.xyz - .5) * sin(an * .5), cos(an * .5)); let fuera = vec3f(b.p.x * 1.4, .5 + az.y * .5, 0.) * sin(f * 3.1416) * .8; let x = b.p.xyz + fuera + gira(gi, d.p) * ${n(lado)} * (1. + .9 * f) * smoothstep(0., .25, e);
  v.p = lleva(h, vec4f(x, 1.)); v.q = lleva(h + ${huesos * 3}u, vec4f(x, 1.)); v.n = normalize(lleva(h, vec4f(gira(gi, d.n), 0.))); v.uv = vec4f(.3 + d.uv * .2, d.uv); v.k = vec4f(b.c.rgb * 1.15, smoothstep(.0, .5, f)); v.t = vec4f(b.c.rgb * (1.18 + .22 * (az.z - .5)), 0.); v.c = ${dibujo}u; return v;
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> S { var v = cubito(i, n); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsDra(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(cubito(i, n).p, 1.); }`;

// Agua y cristales. Primero se pinta solo su profundidad (fsHondo) y luego el color de la cara más cercana.
export const AGUA = CARA.replaceAll('@group(1)', '@group(2)') + DIBUJA + /* wgsl */`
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
fn nubeEn(p: vec3f) -> f32 { let v = (p.y - 150.) / 16.; if (v < 0. || v > .62) { return 0.; } let q = (p.xz + vec2f(M.t.x * 1.1, 0.)) / 12.; return step(.5, textureLoad(tNub, vec2i(floor(q)) & vec2i(255), 0).r); }
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); var c = cieloCubos(d); let o = M.cam.xyz; let desde = acos(clamp(dot(d, normalize(vec3f(.1, -.12, 1.))), -1., 1.)) / PI; let abre = smoothstep(0., .16, M.t.x * .36 - .42 - desde + .05 * sin(atan2(d.x, d.y) * 7. + M.t.x)); let raya = sat(1. - abs(M.t.x * .36 - .34 - desde + .05 * sin(atan2(d.x, d.y) * 7. + M.t.x)) * 9.);
  if (!NETHER) {
    let sx = normalize(cross(HSOL, vec3f(0., 1., 0.))); let sy = cross(sx, HSOL); let co = dot(d, HSOL); if (co > 0. && max(abs(dot(d, sx)), abs(dot(d, sy))) / co < .050) { c += vec3f(34., 24., 12.); }
    let lo = 150.; let hi = 166.; var t0 = 0.; if (o.y < lo) { t0 = (lo - o.y) / d.y; } else if (o.y > hi) { t0 = (hi - o.y) / d.y; } let t1 = min((select(lo, hi, d.y > 0.) - o.y) / d.y, t0 + 420.);
    if (t1 > 0. && t0 >= 0. && t0 < 3400.) {
      let pa = (t1 - t0) / 14.; var t = t0 + pa * grano(v.s.xy); var T = 1.; var L = vec3f(0.); let fa = fase(co, .55) * PI * 1.5 + .32;
      for (var i = 0; i < 14 && T > .03; i++) { let p = o + d * t; t += pa; if (nubeEn(p) <= 0.) { continue; } let od = nubeEn(p + HSOL * 4.5) + nubeEn(p + HSOL * 9.) + nubeEn(p + HSOL * 13.5); let E = ESOL * exp(-od * .55) * fa * .62 + (HAMB * .55 + HARR * .5) * (.55 + .6 * sat((p.y - lo) / 12.)) + HBOR * .22; let a = 1. - exp(-pa * .40); L += T * a * E * .62; T *= 1. - a; }
      c = mix(c, c * T + L, exp(-t0 * .00075)); }
  }
  if (TUNEL && abre < 1.) {      // lo que queda del túnel: noche morada con estrellas cuadradas, que se abre desde la montaña con un borde de hebras de colores
    let q = d / max(max(abs(d.x), abs(d.y)), abs(d.z)) * 46.; let ce = azarB(floor(q) + .5); let es = step(.985, ce.x) * step(max(max(abs(fract(q.x) - .5), abs(fract(q.y) - .5)), abs(fract(q.z) - .5)), .5) * (.6 + .4 * sin(M.t.x * 3. + ce.y * 40.)); var no = mix(vec3f(.05, .012, .13), vec3f(.30, .06, .42), pow(1. - abs(d.y), 3.)) + es * vec3f(2.4, 2.1, 3.);
    no += hebra(u32(floor((atan2(d.x, d.y) / PI + 1.) * 21.))) * raya * raya * 1.8; c = mix(no, c, abre); }
  let p = o + d * 3000.; let b = bruma(v.s.xy * M.tam.zw, 500.); return Sale(vec4f(min(c, vec3f(60.)) * b.a + b.rgb, 1.), vec4f(vel(p, p), 0., 1.));
}`;
