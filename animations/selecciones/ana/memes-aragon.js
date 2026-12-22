// Dos guiños aragoneses en 3D, modelados aquí mismo y sin recursos descargados:
//   buildBurro   «Chufla, chufla, que como no te apartes tú…»: el maño en su burro, parado en la vía, con el tren detrás pitando.
//                Metros, origen en el suelo bajo el burro, vía a lo largo de X, burro mirando a +X, tren detrás (−3,3 … −17,5).
//   buildTeruel  cartel de madera «TERUEL EXISTE» y un dinosaurio de latón para el mapa de la Corona (1 = 1 grado de longitud), mirando a +Z.
// Los cuerpos se esculpen con conos redondeados que se funden entre sí (campo de distancias → malla por «surface nets»).
import { clamp, lerp, smooth, m4, trs, rng } from '../engine/math.js';
import { box, sphere, lathe, cylinder, torus, grid, merge, transform, sweep, normals } from '../engine/shapes.js';

const esp = (p) => [p[0], p[1], -p[2]], pon = (g, p = [0, 0, 0], r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
// color (guardado como raíz: los negros no se rompen a 8 bits), uv2.x = material, uv2.y = pieza móvil + peso
function tip(g, k, c, mov = 0) { const n = g.position.length / 3, C = new Uint8Array(n * 4), U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) C[i * 4 + j] = Math.sqrt(c[j]) * 255; C[i * 4 + 3] = 255; U[i * 2] = k; U[i * 2 + 1] = typeof mov === 'number' ? mov : mov(g.position[i * 3], g.position[i * 3 + 1], g.position[i * 3 + 2]); } return { ...g, color: C, uv2: U }; }

// ── escultor ──
// pieza: { a, b, ra, rb, c: color, t: material, k: fundido, e: [ex,ey,ez] aplastado, m: 1 = también en espejo } o { f: (x,y,z,d) → distancia } para telas pegadas al cuerpo
const S = (a, b, ra, rb, c, t = 0, k = .06, e = null, m = 0) => ({ a, b, ra, rb, c, t, k, e, m });
function esculpe(L0, h, { s = .004, y0 = -9, mov = null, tinte = null, aire = .06 } = {}) {
  const L = L0.flatMap((q) => (q.m ? [q, { ...q, a: esp(q.a), b: q.b && esp(q.b) }] : [q])).map((q) => { if (q.f) return { ...q, v: 0 }; const e = q.e || [1, 1, 1], b = q.b || q.a, v = [0, 1, 2].map((i) => (b[i] - q.a[i]) / e[i]); return { ...q, v: 0, x: q.a[0], y: q.a[1], z: q.a[2], ex: 1 / e[0], ey: 1 / e[1], ez: 1 / e[2], em: Math.min(...e), bx: v[0], by: v[1], bz: v[2], bb: 1 / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1), dr: (q.b ? q.rb : q.ra) - q.ra }; });
  const D = (x, y, z) => { let d = 9; for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.f) { q.v = q.f(x, y, z, d); if (q.v < d) d = q.v; continue; }
    const px = (x - q.x) * q.ex, py = (y - q.y) * q.ey, pz = (z - q.z) * q.ez, u = clamp((px * q.bx + py * q.by + pz * q.bz) * q.bb), dx = px - q.bx * u, dy = py - q.by * u, dz = pz - q.bz * u, v = (Math.sqrt(dx * dx + dy * dy + dz * dz) - q.ra - q.dr * u) * q.em; q.v = v;
    const w = q.k ? Math.max(q.k - Math.abs(d - v), 0) / q.k : 0; d = Math.min(d, v) - w * w * q.k * .25; } return Math.max(d, y0 - y); };
  const lo = [9, 9, 9], up = [-9, -9, -9]; for (const q of L) if (q.a) for (const [p, r] of [[q.a, q.ra], [q.b || q.a, q.b ? q.rb : q.ra]]) for (let i = 0; i < 3; i++) { const R = r * (q.e ? q.e[i] : 1) + aire; lo[i] = Math.min(lo[i], p[i] - R); up[i] = Math.max(up[i], p[i] + R); }
  const B = 4, n = [0, 1, 2].map((i) => Math.ceil((up[i] - lo[i]) / h / B) * B), [nx, ny, nz] = n, W = nx + 1, WH = W * (ny + 1), G = new Float32Array(WH * (nz + 1)).fill(9), lim = B * h * .87 + h;
  for (let k = 0; k <= nz; k += B) for (let j = 0; j <= ny; j += B) for (let i = 0; i <= nx; i += B) { const d0 = D(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), lejos = Math.abs(d0) > lim;
    for (let c = k; c < k + B && c <= nz; c++) for (let b = j; b < j + B && b <= ny; b++) for (let a = i; a < i + B && a <= nx; a++) G[c * WH + b * W + a] = lejos ? d0 : D(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h); }
  const id = new Int32Array(G.length).fill(-1), P = [], I = [], E12 = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E12.push([a, a | b]); const of = (a) => (a & 1) + (a & 2 ? W : 0) + (a & 4 ? WH : 0);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = k * WH + j * W + i, s0 = G[o] < 0; let mix = false; for (let a = 1; a < 8; a++) if (G[o + of(a)] < 0 !== s0) { mix = true; break; } if (!mix) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E12) { const A = G[o + of(a)], C = G[o + of(b)]; if (A < 0 === C < 0) continue; const f = A / (A - C); x += (a & 1) + ((b & 1) - (a & 1)) * f; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * f; z += (a >> 2) + ((b >> 2) - (a >> 2)) * f; c++; }
    id[o] = P.length / 3; P.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h); }
  const ST = [[1, W, WH], [W, WH, 1], [WH, 1, W]]; for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const o = k * WH + j * W + i; for (const [u, v, w] of ST) { const A = G[o] < 0; if (A === G[o + u] < 0) continue; const a = id[o - v - w], b = id[o - w], c = id[o], d = id[o - v]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; A ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); } }
  const nv = P.length / 3, N = new Float32Array(nv * 3), C = new Uint8Array(nv * 4), U = new Float32Array(nv * 2), q = h * .45, col = [0, 0, 0];
  for (let i = 0; i < nv; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let a = D(x + q, y, z) - D(x - q, y, z), b = D(x, y + q, z) - D(x, y - q, z), c = D(x, y, z + q) - D(x, y, z - q); const l = Math.hypot(a, b, c) || 1; N[i * 3] = a / l; N[i * 3 + 1] = b / l; N[i * 3 + 2] = c / l;
    D(x, y, z); let m = 9, t = 0; for (const p of L) if (p.v < m) { m = p.v; t = p.t; } let sw = 0; col[0] = col[1] = col[2] = 0; for (const p of L) { const w = Math.exp((m - p.v) / s); sw += w; for (let j = 0; j < 3; j++) col[j] += p.c[j] * w; } for (let j = 0; j < 3; j++) col[j] /= sw;
    if (tinte) t = tinte(x, y, z, col, t) ?? t; for (let j = 0; j < 3; j++) C[i * 4 + j] = Math.sqrt(clamp(col[j])) * 255; C[i * 4 + 3] = 255; U[i * 2] = t; U[i * 2 + 1] = mov ? mov(x, y, z) : 0; }
  // el material no se puede interpolar: donde se juntan dos se duplican los vértices de la frontera
  const g = { position: Array.from(P), normal: Array.from(N), color: Array.from(C), uv2: Array.from(U) }, dup = new Map();
  for (let i = 0; i < I.length; i += 3) { const T = [0, 1, 2].map((j) => U[I[i + j] * 2]); if (T[0] === T[1] && T[1] === T[2]) continue; const t = T[0] === T[1] || T[0] === T[2] ? T[0] : T[1] === T[2] ? T[1] : Math.min(...T);
    for (let j = 0; j < 3; j++) if (T[j] !== t) { const v = I[i + j], k = v * 16 + t; let w = dup.get(k); if (w === undefined) { const o = [0, 1, 2].map((q) => I[i + q]).find((q) => U[q * 2] === t); w = g.position.length / 3; dup.set(k, w); g.position.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); g.normal.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); g.color.push(C[o * 4], C[o * 4 + 1], C[o * 4 + 2], 255); g.uv2.push(t, U[v * 2 + 1]); } I[i + j] = w; } }
  return { position: new Float32Array(g.position), normal: new Float32Array(g.normal), index: new Uint32Array(I), color: new Uint8Array(g.color), uv2: new Float32Array(g.uv2) };
}

// ── el burro ── (cascos en y = 0, mira a +X). Piezas móviles: 1 y 2 orejas, 3 cola, 6 cuello
const GRIS = [.150, .125, .108], CLARO = [.56, .50, .42], CRIN = [.030, .022, .018], CASCO = [.035, .028, .022], PATA = [.24, .205, .175];
function geoBurro() {
  const L = [
    S([-.36, .86, 0], [.34, .85, 0], .265, .245, GRIS, 0, 0, [1, 1, .92]), S([-.02, .755, 0], null, .27, 0, CLARO, 0, .10, [1.75, 1, .93]),           // tronco y panza
    S([-.49, .92, 0], null, .245, 0, GRIS, 0, .12, [.95, 1, .92]), S([.42, .87, 0], null, .225, 0, GRIS, 0, .12, [.9, 1.05, .88]),
    S([.44, .96, 0], [.79, 1.33, 0], .175, .105, GRIS, 0, .10, [1, 1, .70]),                                                                            // cuello
    S([.83, 1.375, 0], [1.10, 1.075, 0], .115, .070, GRIS, 0, .05, [1, 1, .80]), S([.88, 1.29, 0], null, .115, 0, GRIS, 0, .05, [1, 1, .72]),          // cabeza y quijada
    S([1.095, 1.075, 0], [1.115, 1.045, 0], .082, .074, CLARO, 0, .05, [1, .95, .88]), S([1.10, 1.005, 0], null, .045, 0, CLARO, 0, .04),              // morro y belfo
    S([.915, 1.350, .072], null, .044, 0, GRIS, 0, .02, [1.15, 1, .8], 1),                                                                             // cuenca del ojo (el ojo, los ollares y la cabezada los pinta el shader)
    S([.80, 1.46, .055], [.765, 1.62, .098], .034, .052, GRIS, 0, .03, [.62, 1, 1], 1), S([.765, 1.62, .098], [.752, 1.79, .115], .052, .021, [.075, .060, .052], 0, .03, [.62, 1, 1], 1),  // orejas
    S([.50, 1.20, 0], [.80, 1.49, 0], .070, .060, CRIN, 6, .02, [1, 1, .34]), S([.84, 1.475, 0], null, .055, 0, CRIN, 6, .03, [1.2, 1, .7]),
    S([.35, .74, .125], [.365, .43, .125], .095, .050, GRIS, 0, .08, null, 1), S([.365, .41, .125], [.360, .13, .125], .049, .031, PATA, 0, .03, null, 1), S([.36, .125, .125], [.385, .055, .125], .036, .040, PATA, 0, .02, null, 1), S([.385, .035, .125], [.395, .0, .125], .046, .054, CASCO, 5, .01, null, 1),
    S([-.50, .82, .12], [-.42, .62, .125], .165, .095, GRIS, 0, .10, [1, 1, .8], 1), S([-.43, .60, .125], [-.60, .40, .125], .080, .050, GRIS, 0, .05, null, 1), S([-.60, .40, .125], [-.555, .13, .125], .046, .031, PATA, 0, .03, null, 1), S([-.555, .125, .125], [-.53, .055, .125], .036, .040, PATA, 0, .02, null, 1), S([-.53, .035, .125], [-.52, .0, .125], .046, .054, CASCO, 5, .01, null, 1),
    S([-.71, 1.00, 0], [-.79, .74, 0], .030, .020, GRIS, 0, .03), S([-.79, .74, 0], [-.80, .52, 0], .022, .048, CRIN, 6, .02), S([-.80, .52, 0], [-.79, .38, 0], .048, .010, CRIN, 6, .02),
  ];
  const cuerpo = (x, y, z) => { const u = clamp((x + .36) / .70), dx = x - lerp(-.36, .34, u), dy = y - .86, dz = z / .92; return (Math.hypot(dx, dy, dz) - lerp(.265, .245, u)) * .95; };
  // manta de rayas pegada al lomo, y alforjas
  L.push({ f: (x, y, z) => Math.max(cuerpo(x, y, z) - .038, Math.abs(x + .05) - .30, .70 + .03 * Math.sin(x * 40) - y), c: [.40, .30, .19], t: 4 });
  L.push({ f: (x, y, z) => { const X = Math.abs(x + .21) - .135, Y = Math.abs(y - .74) - .135, Z = Math.abs(Math.abs(z) - .325) - .045; return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - .035; }, a: [-.21, .74, -.33], b: [-.21, .74, .33], ra: .08, rb: .08, c: [.36, .26, .16], t: 4 });
  return esculpe(L, .031, { s: .022, y0: 0,
    tinte: (x, y, z, c, t) => { if (t) return t; const cruz = Math.max(smooth(.030, .012, Math.abs(z)) * smooth(1.0, 1.06, y) * smooth(-.8, -.6, x) * smooth(.62, .5, x), smooth(.040, .018, Math.abs(x - .37 + (y - .9) * .15)) * smooth(.74, .86, y) * smooth(.5, .46, x)); for (let j = 0; j < 3; j++) c[j] *= 1 - .72 * cruz; },
    mov: (x, y, z) => { if (y > 1.48 && x < .83 && Math.abs(z) > .03) return (z > 0 ? 1 : 2) + .99 * smooth(1.48, 1.62, y); if (x < -.72 && y < 1.02) return 3 + .99 * clamp((1.0 - y) / .5); if (x > .42 && y > .95) return 6 + .99 * smooth(0, .42, (x - .44) * .69 + (y - .96) * .73); return 0; } });
}

// ── el maño ── (sentado sobre la manta; mismas coordenadas que el burro). Pieza móvil 4: cabeza
const CAMISA = [.70, .66, .58], NEGRO = [.010, .010, .012], FAJA = [.21, .012, .045], PIEL = [.46, .235, .145], PELO = [.022, .014, .010], MEDIA = [.60, .56, .48], CUELLO = [-.02, 1.86, 0];
function geoMano() {
  const L = [
    S([-.04, 1.27, 0], null, .165, 0, NEGRO, 1, 0, [1, .9, 1.15]), S([-.04, 1.40, 0], [-.05, 1.66, 0], .190, .178, NEGRO, 8, .06, [1, 1, 1.16]), S([.035, 1.41, 0], null, .185, 0, NEGRO, 8, .08, [1, 1, 1.05]), S([-.05, 1.745, .13], null, .098, 0, NEGRO, 8, .08, null, 1), S([-.04, 1.78, 0], [-.025, 1.90, 0], .085, .064, PIEL, 3, .03),
    S([-.045, 1.745, .235], [.085, 1.49, .325], .083, .078, CAMISA, 8, .03, null, 1),                                          // mangas
    S([.085, 1.49, .325], [.255, 1.545, -.03], .076, .052, CAMISA, 8, .03), S([.085, 1.47, -.325], [.262, 1.475, .06], .076, .052, CAMISA, 8, .03),
    S([.255, 1.550, -.06], [.205, 1.575, -.165], .046, .036, PIEL, 3, .015), S([.262, 1.475, .09], [.215, 1.485, .185], .046, .036, PIEL, 3, .015),       // brazos cruzados
    S([.0, 1.24, .13], [.27, 1.06, .335], .125, .092, NEGRO, 1, .06, null, 1), S([.27, 1.05, .335], [.255, .96, .345], .092, .082, NEGRO, 1, .03, null, 1),       // calzón
    S([.245, .93, .347], [.205, .62, .355], .066, .043, MEDIA, 1, .01, null, 1), S([.215, .85, .350], null, .068, 0, MEDIA, 1, .03, [1, 1.3, 1], 1),             // medias
    S([.19, .575, .358], [.345, .555, .385], .046, .040, [.40, .30, .17], 7, .02, [1, .85, 1], 1), S([.215, .60, .357], null, .050, 0, NEGRO, 7, 0, [1, .35, 1], 1),  // alpargatas
  ];
  const tronco = (x, y, z) => Math.min((Math.hypot(x + .045, z / 1.16) - .188), Math.hypot(x - .035, (y - 1.41), z / 1.05) - .185);
  L.push({ f: (x, y, z) => Math.max(tronco(x, y, z) - .020 - .006 * Math.sin(y * 170 + z * 6), Math.abs(y - 1.345 - x * .12) - .062), c: FAJA, t: 1 });
  L.push({ f: (x, y, z) => Math.hypot(Math.max(Math.abs(x - .0) - .035, 0), Math.max(Math.abs(y - 1.20) - .10, 0), z - .215) - .024, a: [0, 1.2, .2], ra: .05, c: FAJA, t: 1 });          // cabo de la faja
  return esculpe(L, .0285, { s: .003 });
}
function geoCabeza(fino = .0150) {      // también sirve para el maquinista (con gorra)
  const cara = [
    S([-.012, 2.035, 0], null, .112, 0, PIEL, 3, 0, [1.02, 1.08, .84]), S([.022, 1.965, 0], null, .084, 0, PIEL, 3, .05, [1, 1, .98]), S([.062, 1.918, 0], null, .044, 0, [.34, .18, .115], 3, .05, [1, .8, 1.15]),       // cráneo, quijada y mentón
    S([.092, 2.030, 0], [.128, 1.985, 0], .018, .027, [.52, .23, .145], 3, .015), S([-.012, 2.005, .093], null, .032, 0, PIEL, 3, .012, [.8, 1.15, .45], 1),                                                        // napia y orejas
    S([.082, 2.046, .058], [.098, 2.038, .014], .016, .017, PIEL, 3, .012, null, 1),                                                                                                                              // ceño
    S([.104, 1.953, .010], [.080, 1.942, .058], .018, .012, PIEL, 3, .008, null, 1),                                                                                                                              // bigote (ojos, cejas, bigote y patillas, pintados en el shader)
  ];
  const craneo = (x, y, z) => (Math.hypot((x + .012) / 1.02, (y - 2.035) / 1.08, z / .84) - .112) * .84;
  const L = [...cara, { f: (x, y, z) => Math.max(craneo(x, y, z) - .006, 2.06 - y - (x < 0 ? -x * .5 : 0)), c: PELO, t: 6 },
    { f: (x, y, z) => Math.max(craneo(x, y, z) - .020 - .003 * Math.sin(y * 210), Math.abs(y - 2.098 + (x + .01) * -.18) - .044), c: [1, 1, 1], t: 2 },       // cachirulo
    S([-.045, 2.085, .108], null, .026, 0, [1, 1, 1], 2, .01), S([-.055, 2.08, .115], [-.115, 1.985, .135], .020, .030, [1, 1, 1], 2, .01, [1, 1, .4]), S([-.05, 2.085, .118], [-.150, 2.050, .142], .018, .028, [1, 1, 1], 2, .01, [1, 1, .4])];
  return esculpe(L, fino, { s: .003, y0: 1.86, aire: .035, mov: (x, y) => 4 + .99 * smooth(1.86, 1.93, y) });
}
// maquinista asomado a la ventanilla, con el puño en alto (pieza 7). Origen: el codo apoyado en la ventanilla, mirando a +X, el cuerpo sale hacia +Z
function geoMaquinista() {
  const AZUL = [.030, .045, .085], L = [
    S([-.05, -.05, -.22], [0, .30, .02], .19, .16, AZUL, 1, 0, [1, 1, 1.05]), S([0, .33, .02], [.03, .46, .09], .075, .062, PIEL, 3, .03), S([.045, .555, .115], null, .110, 0, PIEL, 3, .02, [1, 1.12, .86]), S([.150, .545, .115], null, .026, 0, [.5, .2, .12], 3, .01), S([.125, .505, .115], null, .030, 0, PELO, 6, .01, [.7, .5, 1.9]),
    S([.03, .635, .115], null, .125, 0, NEGRO, 1, 0, [1, .55, .95]), S([.13, .615, .115], null, .075, 0, NEGRO, 5, 0, [1.1, .16, 1]), S([.05, .515, .115], null, .10, 0, [.42, .05, .03], 1, 0, [.0001 + .9, .22, .8]),
    S([.02, .27, -.10], [.14, .02, .06], .075, .06, AZUL, 1, .03), S([.14, .02, .06], [.28, .03, .12], .055, .04, AZUL, 1, .03), S([.30, .035, .13], null, .045, 0, PIEL, 3, .01),
    S([.02, .27, .16], [.16, .42, .33], .075, .060, AZUL, 1, .03), S([.16, .42, .33], [.23, .68, .33], .058, .044, AZUL, 1, .02), S([.24, .745, .33], null, .058, 0, PIEL, 3, .01)];
  return esculpe(L, .044, { s: .003, y0: -.10, mov: (x, y, z) => (z > .22 && y > .2 ? 7 + .99 * smooth(.22, .32, z) : 0) });
}

// ── el tren ── F = frente de los topes, R = cabeza del carril
const F = -3.3, R = .34, YC = R + 1.55, NEG = [.013, .0135, .015], LAT = [.86, .55, .20], ACE = [.42, .41, .40], ROJO = [.30, .012, .010], TECA = [.115, .040, .017], EJE = [0, 0, -Math.PI / 2];
const cx = (x0, x1, r0, y, z, k, c, s = 20, r1 = r0) => tip(pon(cylinder(r1, r0, x0 - x1, s), [F + (x0 + x1) / 2, y, z], EJE), k, c);        // cilindro a lo largo de X
const cj = (x0, x1, y0, y1, z0, z1, k, c) => tip(pon(box(x0 - x1, y1 - y0, z1 - z0), [F + (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]), k, c);     // caja por límites
const dos = (fn) => [fn(1), fn(-1)].flat();
const cz = (s, y0, y1, a, b, x0, x1, k, c) => cj(x0, x1, y0, y1, Math.min(s * a, s * b), Math.max(s * a, s * b), k, c);
const torno = (pts, x, k, c, s = 24) => tip(pon(lathe(pts, s), [F + x, 0, 0]), k, c);
function rueda(r, x, s, n, manivela = 0) {
  const z = s * .52, o = [F + x, R + r, z], G = [pon(torus(r - .045, .05, 22, 5), o, [Math.PI / 2, 0, 0], [1, 1.1, 1]), pon(cylinder(.085, .085, .16, 12), o, [Math.PI / 2, 0, 0])]; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .2; G.push(pon(box(.035, r - .08, .05), [o[0] + Math.sin(a) * (r - .08) / 2, o[1] + Math.cos(a) * (r - .08) / 2, z], [0, 0, -a])); }
  if (manivela) { G.push(pon(sphere(1, 12, 6), [o[0], o[1] + r * .52, z], [0, 0, 0], [r * .55, r * .30, .045])); }
  return [tip(merge(G), 0, NEG), tip(pon(torus(r - .012, .022, 22, 4), [o[0], o[1], z + s * .035], [Math.PI / 2, 0, 0]), 2, ACE)];
}
function geoTren() {
  const L = [], q = (...g) => L.push(...g.flat()), techo = (x0, x1, y, a, f, k, c, e = .05) => tip(merge([grid(1, 14, (u, v) => { const t = (v - .5) * 2; return [F + lerp(x0, x1, u), y + f * (1 - t * t), t * a]; }), grid(1, 14, (u, v) => { const t = (v - .5) * 2; return [F + lerp(x0, x1, u), y - e + f * (1 - t * t), t * a]; }, { flip: true })]), k, c);
  // caldera, caja de humos y puerta
  q(tip(pon(lathe([[0, -4.0], [.56, -4.0], [.56, -4.0], [.56, -1.52], [.56, -1.52], [.605, -1.52], [.605, -1.52], [.605, -.64], [.585, -.58], [.53, -.56], [.53, -.56], [.50, -.56], [.50, -.56], [.47, -.51], [.30, -.46], [0, -.44]], 36), [F, YC, 0], EJE), 0, NEG));
  for (const x of [-1.62, -2.35, -3.1, -3.85]) q(tip(pon(torus(.565, .016, 36, 5), [F + x, YC, 0], EJE, [1, 1.8, 1]), 1, LAT));
  q(tip(pon(torus(.49, .016, 32, 5), [F - .535, YC, 0], EJE), 2, ACE), cj(-.40, -.44, YC - .02, YC + .02, -.16, .16, 2, ACE), cx(-.36, -.46, .04, YC, 0, 1, LAT, 10), cj(-.49, -.53, YC + .16, YC + .20, .10, .50, 2, ACE), cj(-.49, -.53, YC - .20, YC - .16, .10, .50, 2, ACE), cj(-.44, -.50, YC + .27, YC + .39, -.17, .17, 3, ROJO), cj(-.452, -.49, YC + .255, YC + .405, -.185, .185, 1, LAT));
  // chimenea, domos y silbato
  q(torno([[.34, 2.40], [.27, 2.47], [.21, 2.58], [.185, 2.70], [.175, 3.20]], -1.05, 0, NEG), torno([[.178, 3.18], [.20, 3.21], [.20, 3.25], [.23, 3.30], [.29, 3.38], [.30, 3.43], [.28, 3.48], [.21, 3.50], [.18, 3.44], [.17, 3.20]], -1.05, 1, [.80, .40, .17]), torno([[.36, 2.38], [.30, 2.45], [.285, 2.52], [.285, 2.76], [.26, 2.88], [.18, 2.98], [.07, 3.02], [.05, 3.08], [0, 3.09]], -2.05, 1, LAT), torno([[.29, 2.40], [.22, 2.48], [.21, 2.70], [.16, 2.80], [0, 2.83]], -2.95, 0, NEG));
  for (const z of [-.09, .09]) q(tip(pon(lathe([[.02, 2.42], [.02, 2.62], [.045, 2.64], [.045, 2.82], [.02, 2.86], [0, 2.87]], 10), [F - 3.62, 0, z]), 1, LAT));
  // bastidor, estribos, topes y faroles
  q(cj(-.28, -5.15, .92, 1.16, -.42, .42, 0, NEG), cj(-.24, -.36, .90, 1.24, -1.0, 1.0, 3, ROJO), cj(-.60, -1.50, 1.12, 1.40, -.34, .34, 0, NEG), cj(-3.0, -4.0, .75, 1.5, -.40, .40, 0, NEG), cx(-.06, -.24, .035, 1.05, 0, 2, ACE, 8));
  q(dos((s) => [cx(-.02, -.24, .062, 1.07, s * .68, 0, NEG, 12), cx(0, -.045, .175, 1.07, s * .68, 2, [.20, .19, .185], 18), cz(s, 1.28, 1.33, .50, .98, -.42, -4.0, 0, NEG), cz(s, 1.20, 1.33, .97, .985, -.42, -4.0, 3, ROJO), cx(-.50, -1.40, .25, R + .56, s * .74, 0, NEG, 20), cx(-.485, -.50, .20, R + .56, s * .74, 2, ACE, 18), cx(-1.40, -1.95, .028, R + .56, s * .74, 2, ACE, 8), cz(s, R + .49, R + .63, .68, .80, -1.90, -2.10, 2, ACE),
    tip(pon(box(1.52, .10, .045), [F - 2.72, R + .47, s * .735], [0, 0, .125]), 2, ACE), cz(s, R + .33, R + .43, .655, .70, -2.15, -3.70, 2, ACE), cx(-1.5, -3.95, .016, YC + .34, s * .56, 1, LAT, 6),
    tip(pon(box(.17, .24, .17), [F - .42, 1.45, s * .66]), 0, NEG), cx(-.325, -.335, .066, 1.46, s * .66, 7, [1, .62, .25], 14), tip(pon(cylinder(.02, .06, .08, 8), [F - .42, 1.60, s * .66]), 0, NEG), cz(s, .55, .60, .80, 1.05, -4.25, -4.65, 0, NEG)]));
  q(dos((s) => [rueda(.29, -.80, s, 8), rueda(.29, -1.45, s, 8), rueda(.57, -2.35, s, 12, 1), rueda(.57, -3.65, s, 12, 1), rueda(.36, -6.0, s, 9), rueda(.36, -7.1, s, 9), rueda(.36, -9.4, s, 9), rueda(.36, -13.0, s, 9)].flat()));
  // cabina
  q(cj(-3.98, -4.04, 1.28, 2.05, -.98, .98, 0, NEG), cj(-3.98, -4.04, 2.65, 2.98, -.98, .98, 0, NEG), dos((s) => [cz(s, 2.0, 2.7, .72, .98, -3.98, -4.04, 0, NEG), cz(s, 1.10, 2.02, .93, .98, -3.98, -5.20, 0, NEG), cz(s, 2.0, 2.05, .90, 1.02, -4.04, -5.12, 1, LAT), cz(s, 2.0, 2.98, .93, .98, -4.0, -4.16, 0, NEG), cz(s, 1.10, 2.98, .93, .98, -5.08, -5.20, 0, NEG), cz(s, 2.82, 2.98, .93, .98, -4.0, -5.20, 0, NEG), cz(s, 1.45, 1.66, .978, .99, -4.38, -4.82, 1, LAT)]), cj(-4.0, -5.2, 1.10, 1.16, -.95, .95, 0, NEG), techo(-3.80, -5.45, 2.97, 1.08, .30, 0, [.020, .020, .021]));
  // ténder con su montón de carbón
  const az = rng(4), A = Array.from({ length: 400 }, () => az());
  q(cj(-5.42, -7.85, .84, 1.06, -.80, .80, 0, NEG), cj(-5.50, -7.80, 1.06, 1.92, -.94, .94, 0, NEG), dos((s) => [cz(s, 1.90, 1.96, .90, .97, -5.48, -7.82, 1, LAT), cz(s, 1.30, 1.62, .94, .952, -6.2, -7.1, 3, ROJO)]), tip(grid(22, 14, (u, v) => { const m = Math.min(u, 1 - u) * 5, w = Math.min(v, 1 - v) * 4; return [F - 5.55 - u * 2.2 + A[Math.round(u * 22) * 15 % 397] * .05, 1.82 + .52 * smooth(0, 1, m) * smooth(0, 1, w) + (A[(Math.round(u * 22) * 15 + Math.round(v * 14)) % 400] - .5) * .15, -.90 + v * 1.8]; }, { flip: true }), 6, [.016, .016, .018]));
  // coche de madera
  q(cj(-7.85, -8.45, .98, 1.06, -.05, .05, 2, ACE), cj(-8.25, -14.2, .84, 1.04, -.92, .92, 0, NEG), cj(-8.85, -13.6, 1.04, 2.78, -.96, .96, 4, TECA), techo(-8.15, -14.3, 2.76, 1.10, .30, 0, [.085, .080, .074], .07), dos((s) => [cz(s, 1.80, 1.86, .955, .985, -8.85, -13.6, 1, LAT), cz(s, 2.62, 2.68, .955, .98, -8.85, -13.6, 1, LAT), cz(s, .55, .60, .75, 1.05, -8.4, -8.8, 0, NEG)]));
  for (let i = 0; i < 6; i++) q(dos((s) => [cz(s, 1.90, 2.58, .955, .972, -9.02 - i * .765, -9.60 - i * .765, 5, [.02, .02, .022])]));
  for (const x of [-8.30, -14.12]) q(dos((s) => [cz(s, 1.04, 2.80, .86, .90, x, x - .05, 0, NEG), cz(s, 1.94, 1.98, .30, .90, x, x - .04, 1, LAT), cz(s, 1.04, 1.94, .55, .57, x, x - .03, 0, NEG), cz(s, 1.04, 1.94, .30, .33, x, x - .03, 0, NEG)]));
  return merge(L);
}

// ── la vía ── balasto que se hunde en la hierba por los lados y por las puntas
const X0 = -21.5, X1 = 10.5, hunde = (x) => 1.0 * (1 - smooth(X0, X0 + 4.2, x)) + 1.0 * smooth(X1 - 4.2, X1, x);
function geoVia() {
  const r = rng(8), L = [], ru = Array.from({ length: 4096 }, () => r()), n2 = (x, z) => ru[((Math.round(x * 6) * 73 + Math.round(z * 6) * 149) % 4096 + 4096) % 4096] - .5;
  L.push(tip(grid(96, 18, (u, v) => { const x = lerp(X0, X1, u), z = (v - .5) * 7, a = Math.abs(z); return [x, .165 - hunde(x) - .95 * smooth(1.15, 3.4, a) + n2(x, z) * (.035 + .10 * smooth(1.2, 2.2, a)), z]; }, { flip: true }), 0, [.17, .145, .120]));
  for (let x = X0 + 1; x < X1 - 1; x += .62) L.push(tip(pon(box(.23, .15, 1.75 + r() * .12), [x + (r() - .5) * .05, .145 - hunde(x), (r() - .5) * .07], [0, (r() - .5) * .06, 0]), 1, [.085 + r() * .04, .060 + r() * .02, .042]));
  const P = Array.from({ length: 33 }, (_, i) => lerp(X0, X1, i / 32)); for (const s of [1, -1]) for (const [w, h, y] of [[.034, .026, .315], [.012, .06, .27], [.062, .014, .232]]) L.push(tip(sweep([[-w, -h], [w, -h], [w, h], [-w, h]], P.map((x) => [x, y - hunde(x) * .85, s * .5]), { closed: true }), h === .026 ? 2 : 3, h === .026 ? [.50, .48, .46] : [.085, .048, .030]));
  // matas en los bordes, entre las traviesas y tapando las puntas
  const p = [], ix = [], c = [], u2 = []; const mata = (x, z, H, n) => { const y = .13 - hunde(x) - .95 * smooth(1.15, 3.4, Math.abs(z)), t = r(); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r() * .13, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, h = H * (.5 + .7 * r()), b = r() * 6.28, w = .010 + .012 * r(), o = p.length / 3, k = .7 + .6 * r(); p.push(X - Math.cos(b) * w, y - .03, Z - Math.sin(b) * w, X + Math.cos(b) * w, y - .03, Z + Math.sin(b) * w, X + Math.cos(a) * h * .4, y + h, Z + Math.sin(a) * h * .4); ix.push(o, o + 1, o + 2); const v = [lerp(.17, .34, t) * k, lerp(.155, .235, t) * k, lerp(.045, .085, t) * k]; for (let j = 0; j < 3; j++) { c.push(...v.map((q) => Math.sqrt(q * (j < 2 ? .45 : 1)) * 255), 255); u2.push(4, j < 2 ? 0 : 1); } } };
  for (let i = 0; i < 430; i++) mata(lerp(X0 + .5, X1 - .5, r()), (r() < .5 ? -1 : 1) * (1.15 + 1.9 * r() ** .8), .22 + .26 * r(), 9); for (let i = 0; i < 70; i++) mata(lerp(-1.5, X1 - 1, r()), (r() - .5) * 1.7, .10 + .10 * r(), 6); for (let i = 0; i < 150; i++) { const s = r() < .5; mata(s ? X0 + .8 + 3 * r() : X1 - .8 - 3 * r(), (r() - .5) * 3.4, .35 + .3 * r(), 9); }
  const P3 = new Float32Array(p), N = new Float32Array(p.length); for (let i = 0; i < N.length; i += 3) N[i + 1] = 1; L.push({ position: P3, normal: N, index: new Uint32Array(ix), color: new Uint8Array(c), uv2: new Float32Array(u2) });
  return merge(L);
}

// ── materiales ──
const GIRA = `vec3 giro(vec3 v,vec3 e,float a){ float c=cos(a),s=sin(a); return v*c+cross(e,v)*s+e*dot(e,v)*(1.-c); }
void gira(inout vec3 P,inout vec3 N,vec3 o,vec3 e,float a){ P=o+giro(P-o,e,a); N=giro(N,e,a); }\n`;
const BY = .185;       // altura a la que pisa el burro
const FIG_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=floor(aUV2.y+.001),w=(aUV2.y-k)/.99; vec3 Z=vec3(0.,0.,1.);
  if(k==1.||k==2.){ float i=k==1.?1.:-1.; float a=k==1.?uOre.x:uOre.y; gira(P,N,vec3(.80,${(1.46 + BY).toFixed(3)},.055*i),Z,a*w); gira(P,N,vec3(.80,${(1.46 + BY).toFixed(3)},.055*i),vec3(1.,0.,0.),i*(.22*abs(a)+uOre.w)*w); w=1.; }
  if(k==1.||k==2.||k==6.) gira(P,N,vec3(.46,${(1.0 + BY).toFixed(3)},0.),Z,uOre.z*w);
  if(k==3.){ gira(P,N,vec3(-.70,${(1.02 + BY).toFixed(3)},0.),vec3(1.,0.,0.),uCola.x*w); gira(P,N,vec3(-.70,${(1.02 + BY).toFixed(3)},0.),Z,-abs(uCola.x)*.35*w); }
  if(k==4.){ gira(P,N,vec3(${CUELLO[0]},${(CUELLO[1] + BY).toFixed(3)},0.),Z,uCab.y*w); gira(P,N,vec3(${CUELLO[0]},${(CUELLO[1] + BY).toFixed(3)},0.),vec3(0.,1.,0.),uCab.x*w); }
  if(k==7.){ float i=sign(P.z); gira(P,N,vec3(uCod.xy,uCod.z*i),Z,(uCab.w+(i<0.?.35:0.))*w); gira(P,N,vec3(uCod.xy,uCod.z*i),vec3(1.,0.,0.),-i*uCab.w*.35*w); } }`;
const FIG_S = `void surf(inout Surface s){ float k=floor(vUV2.x+.5); vec3 c=vCol.rgb*vCol.rgb,q=vOP; float f=noise(q*vec3(38.,16.,38.)),g=noise(q*7.),brillo=0.,cuero=0.; s.rough=.9;
  if(k<.5&&q.x>.72&&q.y>1.05){ vec3 p=q-vec3(0.,${BY},0.); vec2 e=p.xy-vec2(.938,1.352); e=vec2(e.x*.62-e.y*.78,e.x*.78+e.y*.62)*vec2(1.,1.); float la=smoothstep(.03,.05,abs(p.z)),l=length(e*vec2(1.25,.95)); // ojo a media asta, ollares y cabezada
    c=mix(c,vec3(.50,.45,.37),smoothstep(.062,.042,l)*la*.85); float ojo=smoothstep(.030,.026,length((p.xy-vec2(.938,1.350))*vec2(.85,1.)))*la,par=smoothstep(1.352,1.356,p.y+(p.x-.938)*.35); c=mix(c,mix(vec3(.004,.003,.003),vec3(.10,.080,.068),par),ojo); c=mix(c,vec3(.01),smoothstep(.006,.002,abs(p.y+(p.x-.938)*.35-1.353))*ojo); brillo=ojo*(1.-par);
    c=mix(c,vec3(.020,.014,.012),smoothstep(.021,.014,length((p.xy-vec2(1.150,1.085))*vec2(1.25,.85)))*smoothstep(.012,.022,abs(p.z))); c=mix(c,vec3(.05,.035,.03),smoothstep(.006,.003,abs(p.y-1.035+(p.x-1.1)*.25))*smoothstep(1.03,1.07,p.x));
    vec2 a1=p.xy-vec2(1.03,1.15),a2=p.xy-vec2(.862,1.35); float t1=abs(dot(a1,vec2(.67,-.74))),t2=abs(dot(a2,vec2(.62,-.78))),t3=abs(dot(p.xy-vec2(.95,1.225),vec2(.70,.714)))+step(1.03,p.x)+step(p.x,.88); cuero=smoothstep(.0135,.0115,min(min(t1,t2),t3+step(abs(p.z),.05))); }
  if(k<.5||k==6.){ float h=noise(q*vec3(120.,45.,120.)); c*=(.70+.35*f+.25*h)*(.82+.36*g); s.sheen=k==6.?.2:.55; s.rough=.82; s.normal=bulto_(s.normal,vWP,(f*.0035+h*.0015)); if(brillo>.5){ s.rough=.08; s.clear=1.; s.sheen=0.; } if(cuero>.5){ c=vec3(.13,.040,.016)*(.7+.6*g); s.rough=.45; s.sheen=0.; } }      // pelo
  else if(k==1.||k==8.){ float h=noise(q*vec3(24.,9.,24.)); if(k==8.){ float y=q.y-${BY},z=abs(q.z),v=z-.030-(y-1.40)*.30,m=max(z-.192-(1.74-y)*.16,q.x-.165); if(q.x<=.02||y<1.38) v=1.; v=min(v,-m+step(y,1.40)); c=vec3(.010,.010,.012); c=mix(c,vec3(.34,.030,.045),smoothstep(.012,.009,abs(v-.012))*step(m,-.02)); c=mix(c,vec3(.70,.66,.58),smoothstep(.004,.0,v)); c*=.78+.4*h; }  c*=.78+.40*h; s.sheen=.35; s.normal=bulto_(s.normal,vWP,h*.010); }                                                                                   // tela
  else if(k==2.){ vec2 u=vec2(atan(q.z,q.x+.012)*.125,q.y-${BY})/.046; vec2 b=step(.5,fract(u+.25)); float m=b.x+b.y; c=m>1.5?vec3(.010,.006,.007):m>.5?vec3(.16,.004,.007):vec3(.52,.010,.012); s.sheen=.4; s.normal=bulto_(s.normal,vWP,noise(q*40.)*.005); }   // cachirulo
  else if(k==3.){ c*=.88+.24*noise(q*30.); s.rough=.55; s.sss=.35; vec3 p=q-vec3(0.,${BY},0.); if(abs(p.x)<.3&&p.y>1.88){ float z=abs(p.z),pe=0.; // cara: barba de dos días, bigote, patillas, cejas y ojos entornados
      c=mix(c,c*vec3(.55,.50,.50),smoothstep(1.985,1.945,p.y)*smoothstep(-.02,.03,p.x)*.8); pe=max(pe,smoothstep(.0165,.0125,abs(p.y-1.952+z*.24))*smoothstep(.074,.064,z)*step(.05,p.x)); pe=max(pe,smoothstep(.020,.016,abs(p.x-.012))*smoothstep(1.925,1.935,p.y)*step(.05,z)); pe=max(pe,smoothstep(.0125,.0095,abs(p.y-2.044-z*.16))*step(.045,p.x)*smoothstep(.074,.066,z)*smoothstep(.006,.012,z));
      float oj=length(vec2(z-.040,(p.y-2.012)*1.9)); c=mix(c,vec3(.55,.50,.45),smoothstep(.019,.016,oj)*step(.05,p.x)); c=mix(c,vec3(.012,.008,.006),max(smoothstep(.010,.008,length(vec2(z-.040,(p.y-2.012)))),smoothstep(.0045,.003,abs(p.y-2.0215))*step(z,.060)*step(.020,z))*step(.05,p.x)); c=mix(c,vec3(.022,.014,.010)*(.6+.9*f),pe); } }
  else if(k==4.){ float u=q.x*27.,fr=fract(u),i=mod(floor(u),5.); vec3 a=i<1.?vec3(.30,.020,.016):i<2.?vec3(.52,.42,.27):i<3.?vec3(.035,.030,.045):i<4.?vec3(.52,.42,.27):vec3(.34,.17,.035); c=a*(.65+.5*noise(vec2(q.y*160.,u*4.)))*(.8+.4*g); s.sheen=.4; s.normal=bulto_(s.normal,vWP,abs(fr-.5)*.004); }          // manta y alforjas
  else if(k==5.){ s.rough=.12; s.clear=1.; } else s.rough=.5;
  s.albedo=c; s.ao=mix(.55,1.,smoothstep(0.,.5,q.y+.25*s.normal.y)); }`;
const BULTO = '#ifdef FRAG\nvec3 bulto_(vec3 n,vec3 p,float h){ vec3 a=dFdx(p),b=dFdy(p),r=cross(b,n),t=cross(n,a); float d=dot(a,r); vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*t); return normalize(abs(d)*n-g+1e-9*n); }\n#endif\n';
const TREN_V = 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=smoothstep(-16.,-4.,P.x)*step(.6,P.y); P.y+=a*uTiem*(.6+.4*sin(P.x*2.)); P.z+=a*uTiem*.7*P.y; }';
const TREN_S = `void surf(inout Surface s){ float k=floor(vUV2.x+.5); vec3 c=vCol.rgb*vCol.rgb,q=vOP; float g=fbm(q*2.3),h=noise(q*11.),bajo=smoothstep(1.5,.35,q.y),alto=smoothstep(.55,1.,normalize(vN).y); s.metal=0.;
  if(k<.5){ s.rough=.34+.30*g; s.clear=.55*(1.-bajo)*(1.-alto*.6); c*=.8+.6*g; c=mix(c,vec3(.105,.080,.058),bajo*(.35+.5*h)); c=mix(c,vec3(.045,.041,.038),alto*(.35+.5*g)); }
  else if(k==1.){ s.metal=1.; s.rough=.20+.22*g; c*=.75+.35*h; }
  else if(k==2.){ s.metal=.95; s.rough=.34+.25*h; c*=.7+.4*g; c=mix(c,vec3(.06,.045,.035),bajo*.45*h); }
  else if(k==3.){ s.rough=.42; s.clear=.5; c*=.7+.5*g; c=mix(c,vec3(.09,.07,.05),bajo*.5*h); }
  else if(k==4.){ float u=q.x*7.5,fr=min(fract(u),1.-fract(u)),i=floor(u); c*=(.65+.6*hash11(i+90.))*(.75+.5*noise(vec2(q.x*70.,q.y*4.))); c*=mix(.25,1.,smoothstep(.0,.09,fr)); c=mix(c,vec3(.012,.035,.020)*(.8+.5*g),smoothstep(1.86,1.84,q.y)*.9); s.rough=.45; s.clear=.35; s.normal=bulto_(s.normal,vWP,smoothstep(.0,.08,fr)*.006); }
  else if(k==5.){ s.rough=.06; s.clear=1.; float m=smoothstep(.55,.75,noise(q*vec3(2.1,.2,1.)+3.)); s.emissive=vec3(1.,.50,.18)*(.10+.30*m)*uLuzc; }
  else if(k==6.){ s.rough=.35+.4*h; s.clear=.5; c*=.6+.9*noise(q*17.); s.normal=bulto_(s.normal,vWP,noise(q*14.)*.05); }
  else { s.emissive=vec3(1.,.60,.24)*9.*uLuzc; s.rough=.1; }
  s.albedo=c; s.ao=mix(.35,1.,smoothstep(.35,1.25,q.y)+.5*step(1.1,abs(q.z))); }`;
const VIA_V = 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ if(aUV2.y>.5){ float a=uTime*2.1+P.x*.9+P.z*1.7; P.x+=.035*sin(a)+.02*sin(a*2.7); P.z+=.02*cos(a*1.3); } }';
const VIA_S = `void surf(inout Surface s){ float k=floor(vUV2.x+.5); vec3 c=vCol.rgb*vCol.rgb,q=vOP; float g=fbm(q.xz*1.1),tren=smoothstep(1.35,.75,abs(q.z))*smoothstep(-2.9,-4.4,q.x)*smoothstep(-19.,-17.,q.x),bur=exp(-dot(vec2(q.x/.62,q.z/.30),vec2(q.x/.62,q.z/.30))); float som=(1.-.82*tren)*(1.-.60*bur); s.rough=.95;
  if(k<.5){ vec2 u=q.xz*13.; vec2 i0=floor(u); float d1=9.,d2=9.,id=0.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 i=i0+vec2(a,b); vec2 o=i+.15+.7*hash22(i)-u; float d=dot(o,o); if(d<d1){ d2=d1; d1=d; id=hash21(i+3.); } else d2=min(d2,d); } float e=sqrt(d2)-sqrt(d1);
    vec3 p=c*(.45+.95*id)*mix(.30,1.,smoothstep(.0,.35,e)); float ox=smoothstep(1.0,.35,abs(abs(q.z)-.25))*.5; p=mix(p,p*vec3(1.05,.70,.48),ox); vec3 h=mix(vec3(.095,.082,.026),vec3(.22,.165,.060),g)*(.6+.8*noise(q.xz*31.)); float gr=smoothstep(1.25,1.95,abs(q.z)+(g-.5)*1.3); c=mix(p,h,gr); s.normal=bulto_(s.normal,vWP,(1.-gr)*(smoothstep(0.,.5,e)*.022+id*.012)); }
  else if(k==1.){ c*=.6+.8*noise(vec2(q.x*30.,q.z*3.))*(.6+.8*g); s.normal=bulto_(s.normal,vWP,noise(vec2(q.x*60.,q.z*4.))*.004); s.rough=.85; }
  else if(k==2.){ s.metal=.9; s.rough=.26+.15*g; float l=smoothstep(.55,.9,s.normal.y); c=mix(vec3(.085,.050,.032),c,l); s.metal=.9*l; s.rough=mix(.8,s.rough,l); }
  else if(k==3.) c*=.7+.6*noise(q*9.); else { s.sss=.35; s.sheen=.3; s.normal=normalize(vec3(.25*s.normal.x,1.,.25*s.normal.z)); }
  s.albedo=c*som; s.ao=som; }`;
// humo y vapor: tarjetas colocadas en la GPU según uT, sin memoria. iData = (azar, clase, fase, azar2)
// clase 0 chimenea · 1 silbato · 2 purgadores de los cilindros
const HUMO_V = `out vec4 vH; float pita(float t){ float a=fract(t/3.1)*3.1; return smoothstep(0.,.05,a)*smoothstep(.42,.34,a)+smoothstep(.60,.65,a)*smoothstep(1.85,1.65,a); }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float r=iData.x,k=iData.y,q=iData.w,vida=k<.5?4.6:k<1.5?1.5:1.9,e=fract(uT/vida+iData.z),T=e*vida,te=uT-T; vec3 c; float R,a,ang=r*6.2832; vec3 vi=vec3(uVi.x,0.,uVi.z);
  if(k<.5){ float bo=pow(.5+.5*sin(te*5.2),2.); c=vec3(${F - 1.05},3.45,0.)+vec3(0.,(1.9+.8*bo)*(1.-exp(-1.1*T))/1.1*1.15+.38*T,0.)+vi*T*(.35+.25*T*.5)+.16*T*vec3(cos(ang),sin(ang*3.)*.6,sin(ang)); R=.17+.52*T*(.75+.5*q)*exp(-T*.12); a=(.34+.62*bo)*smoothstep(0.,.05,e)*pow(1.-e,1.15); }
  else if(k<1.5){ float p=pita(te)*uPito; c=vec3(${F - 3.62},2.90,0.)+vec3(.16*cos(ang)*T,(5.2+1.6*q)*(1.-exp(-2.6*T))/2.6,.16*sin(ang)*T)+vi*T*T*.8; R=.05+.62*T*(.7+.6*q); a=p*.95*smoothstep(0.,.03,e)*pow(1.-e,1.4); }
  else { float s=r>.5?1.:-1.,bo=.5+.5*sin(te*2.6+s); c=vec3(${F - .62},.72,.86*s)+vec3(.55*(q-.2),.10+.10*T,s*1.25)*(1.-exp(-1.5*T))/1.5+vi*T*.25; c.y+=.12*T*T; R=.08+.34*T; a=.55*bo*smoothstep(0.,.05,e)*pow(1.-e,1.5); }
  vec3 w=(uModel*vec4(c,1.)).xyz; float es=length(uModel[0].xyz); vec3 f=normalize(uCam-w); vec3 d=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,d); float g=ang*7.+T*(q-.5)*.9; vec2 z=vec2(aPos.x*cos(g)-aPos.y*sin(g),aPos.x*sin(g)+aPos.y*cos(g)); vec3 m=(d*z.x+u*z.y)*R*1.25; P=c+transpose(mat3(uModel))*m/(es*es); if(a<.004) P=c; N=transpose(mat3(uModel))*f; uv=aPos.xy; vH=vec4(a,k,R,g); }`;
const HUMO_S = `in vec4 vH; void surf(inout Surface s){ float r2=dot(vUV,vUV); if(r2>1.) discard; vec2 p=vUV*1.55+vInst.xw*37.; float n=fbm(p+.7*fbm(p*1.7+3.)),n2=fbm(p*2.6+9.); float m=smoothstep(1.,.18,sqrt(r2)+(n-.47)*1.15); float a=vH.x*m*(.55+.75*n2)*soft(vH.z*.6); if(a<.003) discard;
  vec2 b=vUV+vec2(n-.47,n2-.47)*1.6; float g=vH.w; b=vec2(b.x*cos(g)-b.y*sin(g),b.x*sin(g)+b.y*cos(g)); vec3 f=normalize(vN),d=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,d); s.normal=normalize(f*.45+(d*b.x+u*b.y)*.9+vec3(0.,.55,0.)); s.rough=1.; s.sss=.12; s.albedo=mix(vH.y<.5?vec3(.36,.37,.40):vec3(.86,.85,.84),vec3(.16),vH.y<.5?.45*(1.-n):0.)*(.75+.5*n); s.emissive=s.albedo*uLuzH.rgb*(.45+.9*n2)*(1.-.45*m); s.alpha=clamp(a,0.,.96); }`;

export async function buildBurro(E, { q = 1, humo = 1 } = {}) {
  const root = E.group(), obj = (o) => { const n = E.obj(o); root.add(n); return n; }, sube = (g) => { const p = g.position.slice(); for (let i = 1; i < p.length; i += 3) p[i] += BY; return { ...g, position: p }; };
  const vent = [F - 4.62, 2.06, .93], maq = [1, -1].map((s) => transform(geoMaquinista(), trs(m4(), [vent[0], vent[1], s * vent[2]], [0, 0, 0], [1, 1, s]))), figuras = merge([...[geoBurro(), geoMano(), geoCabeza()].map(sube), ...maq]);
  const mF = E.mat({ name: 'burro', glsl: BULTO + GIRA, vert: FIG_V, surf: FIG_S, uniforms: { uOre: [0, 0, 0, 0], uCola: [0, 0, 0, 0], uCab: [0, 0, 0, 0], uCod: [vent[0] + .02, vent[1] + .27, vent[2] + .16, 0] } });
  const mT = E.mat({ name: 'tren', glsl: BULTO, vert: TREN_V, surf: TREN_S, side: 'double', uniforms: { uTiem: 0, uLuzc: 1 } }), mV = E.mat({ name: 'via', glsl: BULTO, vert: VIA_V, surf: VIA_S, side: 'double' });
  obj({ geo: E.geo(geoVia()), mat: mV }); obj({ geo: E.geo(geoTren()), mat: mT }); obj({ geo: E.geo(figuras), mat: mF });
  const nH = q < 1 ? [34, 14, 8] : [64, 30, 16], n = nH[0] + nH[1] + nH[2], im = new Float32Array(n * 16), id = new Float32Array(n * 4), r = rng(21); let i = 0; nH.forEach((c, k) => { for (let j = 0; j < c; j++, i++) { im[i * 16] = im[i * 16 + 5] = im[i * 16 + 10] = im[i * 16 + 15] = 1; id.set([r(), k, (j + .5 * r()) / c, r()], i * 4); } });
  const mH = E.mat({ name: 'vapor', blend: 'alpha', side: 'double', cast: false, depthWrite: false, vert: HUMO_V, surf: HUMO_S, uniforms: { uT: 0, uPito: humo, uVi: [-.55, 0, .25, 0], uLuzH: [.42, .36, .30, 0] } });
  obj({ geo: E.geo({ position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), index: new Uint32Array([0, 1, 2, 0, 2, 3]) }), mat: mH, instances: im, inst: id, bounds: [-6, 5, 0, 8], order: 8 });
  // t = reloj que corre siempre (humo, orejas, cola) · u = segundos dentro del plano: hacia 1,1 mira atrás de reojo, y vuelve al frente con la barbilla alta
  const tic = (t, p, f, d) => { const x = ((t + f) % p + p) % p; return x < d ? Math.sin(x / d * Math.PI) * Math.sin(x / d * Math.PI * 3) : 0; };
  const sis = { root, lado: 1, viento: mH.u.uVi, materiales: { figuras: mF, tren: mT, via: mV, vapor: mH },
    update(t, u = t) { const o = mF.u.uOre, c = mF.u.uCab, w = ((u % 7) + 7) % 7, m = smooth(.7, 1.15, w) * (1 - smooth(2.1, 2.6, w)); o[0] = .06 + .55 * tic(t, 2.3, 0, .42) + .08 * Math.sin(t * .9); o[1] = .10 + .60 * tic(t, 3.1, 1.2, .38) - .30 * m; o[2] = .018 * Math.sin(t * .8); o[3] = .10 + .05 * Math.sin(t * .7);
      mF.u.uCola[0] = .55 * Math.sin(t * 3.4) * (.35 + .65 * smooth(-.2, .8, Math.sin(t * .75))); c[0] = -sis.lado * 1.2 * m + .05 * Math.sin(t * .6); c[1] = .10 * smooth(2.3, 2.9, w) * (1 - smooth(5.5, 6.8, w)) + .015 * Math.sin(t * 1.4); c[3] = .38 * Math.sin(t * 9.5) * (.55 + .45 * Math.sin(t * 1.3)); mT.u.uTiem = .0045 * Math.sin(t * 31) * (.6 + .4 * Math.sin(t * 5.2)); mH.u.uT = t + 40; } };
  return sis;        // lado: 1 si la cámara está en +Z, −1 si está en −Z (hacia ahí vuelve la cara) · viento: [x, 0, z] m/s del humo
}

// ── Teruel existe ──
// letras de brocha: trazos en una caja de 1 de alto (x, y con y hacia arriba)
const LETRA = { T: [.62, [[0, 1, .62, 1], [.31, 1, .31, 0]]], E: [.50, [[.5, 1, 0, 1, 0, 0, .5, 0], [0, .53, .42, .53]]], R: [.56, [[0, 0, 0, 1, .38, 1, .55, .80, .42, .55, 0, .50], [.26, .52, .58, 0]]], U: [.56, [[0, 1, 0, .26, .14, .02, .42, .02, .56, .26, .56, 1]]], L: [.48, [[0, 1, 0, 0, .48, 0]]], X: [.58, [[0, 1, .58, 0], [.58, 1, 0, 0]]], I: [.02, [[.01, 1, .01, 0]]], S: [.52, [[.50, .86, .30, 1, .06, .90, .04, .66, .46, .40, .50, .14, .26, 0, 0, .12]]] };
function rotulo() {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 448, g = c.getContext('2d'), r = rng(3); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineJoin = 'round';
  ['TERUEL', 'EXISTE'].forEach((s, f) => { const h = 134, gap = .25; let w = -gap; for (const k of s) w += LETRA[k][0] + gap; const e = Math.min(h * 1.12, 850 / w); let x = (W - 40 - w * e) / 2; for (const k of s) { const [a, T] = LETRA[k], dy = (r() - .5) * 9, gi = (r() - .5) * .05; for (const t of T) { g.lineWidth = 30 + r() * 4; g.beginPath(); for (let i = 0; i < t.length; i += 2) { const X = x + t[i] * e + (r() - .5) * 4, Y = f * 224 + 112 + dy + (.5 - t[i + 1]) * h + (t[i] - a / 2) * e * gi + (r() - .5) * 4; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); } x += (a + gap) * e; } });
  return c;
}
const TER_S = `void surf(inout Surface s){ float k=floor(vUV2.x+.5); vec3 c=vCol.rgb*vCol.rgb,q=vOP;
  if(k<1.5){ float g=noise(vec2(q.x*13.+q.z*31.,q.y*330.+3.*noise(q.xy*vec2(9.,30.)))),n=noise(q*vec3(18.,60.,18.)); c*=(.58+.62*g)*(.8+.4*n); s.rough=.62; s.clear=.10; if(k>.5){ float t=1.-texture(uRot,vUV).r; float m=smoothstep(.35,.60,t+.10*(g-.5)); c=mix(c,vec3(.020,.007,.005)*(.7+.6*g),m*.96); s.rough=mix(s.rough,.42,m); s.normal=bulto_(s.normal,vWP,-t*.0016+g*.0006); vec2 cl=min(abs(vUV-vec2(.030,.25)),abs(vUV-vec2(.030,.75))); } }
  else if(k<2.5){ s.metal=1.; float n=noise(q*60.),m=noise(q*25.); s.rough=.20+.14*n; c*=.80+.22*m; if(vUV2.y>.0) c*=mix(.45,1.,smoothstep(-.3,.45,s.normal.y+.25*m)); s.normal=bulto_(s.normal,vWP,noise(q*85.)*.0009); }
  else { s.rough=.28; s.sss=.7;  s.clear=.5; c*=.85+.3*noise(q*20.); s.normal=bulto_(s.normal,vWP,noise(q*26.)*.0035); }
  s.albedo=c; s.ao=mix(.45,1.,smoothstep(-.005,.07,q.y)); vec3 V=normalize(uCam-vWP),R=reflect(-V,s.normal); float fr=max(0.,.55+.45*s.normal.z)*s.ao;      // la lámpara del mapa viene de atrás: relleno cálido de velas por delante
  if(k>1.5&&k<2.5){ float b=smoothstep(.05,.45,R.y)*smoothstep(1.02,.60,R.y)+.35*smoothstep(-.2,-.75,R.x)*smoothstep(-.4,.2,R.y); s.emissive=c*vec3(1.,.58,.24)*(.05+.62*b)*s.ao; } else s.emissive=c*vec3(1.,.74,.46)*(k<1.5?.95:.30)*fr*uBrio; }`;
function geoCartel() {
  const r = rng(6), MAD = [.50, .315, .160], tabla = (w, h, d, f, y, gi) => { // tabla serrada a mano, con la punta en flecha y los cantos torcidos
    const x0 = -w / 2, P = [[x0, -h / 2], [x0 + w * .3, -h / 2 - .003], [x0 + w * .7, -h / 2 + .003], [w / 2 - .05, -h / 2], [w / 2 + .012, .004], [w / 2 - .046, h / 2], [w * .12, h / 2 + .004], [x0 + .10, h / 2 - .002], [x0 - .004, h / 2]].map((p) => [p[0], p[1] + (r() - .5) * .003]);
    const p = [], n = [], u = [], ix = [], m = P.length; for (const s of [1, -1]) { const o = p.length / 3; p.push(0, 0, s * d / 2); n.push(0, 0, s); u.push(.5, f * .5 + .25); for (const a of P) { p.push(a[0], a[1], s * d / 2); n.push(0, 0, s); u.push(a[0] / (w + .02) + .5, f * .5 + .25 - a[1] / h * .46); } for (let i = 0; i < m; i++) { const a = o + 1 + i, b = o + 1 + (i + 1) % m; s > 0 ? ix.push(o, a, b) : ix.push(o, b, a); } }
    const cara = pon({ position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), index: new Uint32Array(ix) }, [0, y, .022], [0, 0, gi]); const cp = [], ci = []; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m], o = cp.length / 3; cp.push(a[0], a[1], d / 2, b[0], b[1], d / 2, b[0], b[1], -d / 2, a[0], a[1], -d / 2); ci.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    const canto = pon({ position: new Float32Array(cp), normal: normals(new Float32Array(cp), ci), uv: new Float32Array(cp.length / 3 * 2), index: new Uint32Array(ci) }, [0, y, .022], [0, 0, gi]); const cla = [-.018, .018].map((x) => tip(pon(sphere(.0075, 10, 6), [x * .9 - .0, y + x * .6, .022 + d / 2], [0, 0, 0], [1, 1, .5]), 2, [.95, .66, .28])); return [tip(cara, 1, MAD), tip(canto, 0, [.36, .21, .10]), ...cla]; };
  const poste = tip(pon(box(.042, .60, .030), [.004, .205, -.006], [0, 0, .035]), 0, [.30, .165, .080]), punta = tip(pon(lathe([[.030, 0], [.0, .035]], 4), [-.007, .503, -.006], [0, .785, 0], [1, 1, .7]), 0, [.30, .165, .080]);
  const lacre = tip(grid(28, 8, (u, v) => { const a = u * 6.2832, R = v * (.078 + .012 * Math.sin(a * 3 + 1) + .009 * Math.sin(a * 5)); return [Math.sin(a) * R, -.06 + .092 * Math.pow(Math.max(0, 1 - Math.pow(v, 3.2)), .5) - .006 * Math.exp(-Math.pow((v - .55) / .15, 2)), Math.cos(a) * R]; }, { flip: true }), 3, [.20, .006, .009]);
  return merge([poste, punta, ...tabla(.50, .118, .020, 0, .408, .040), ...tabla(.50, .118, .020, 1, .276, -.030), lacre]);
}
function geoDino() {          // mira a −X (al cartel); origen en su base. Pieza móvil: cuello y cabeza (uv2.y = peso; −1 en la peana)
  const c = [.95, .66, .28], K = [[.10, .150], [.045, .205], [.005, .275], [-.018, .350], [-.040, .400]], L = [
    S([.10, .135, 0], [.20, .140, 0], .062, .070, c, 2, 0, [1, 1, .88]), S([.155, .115, 0], null, .064, 0, c, 2, .03, [1.3, .95, .92]), S([.24, .130, 0], [.33, .075, 0], .046, .024, c, 2, .04), S([.33, .075, 0], [.43, .045, 0], .024, .011, c, 2, .015), S([.43, .045, 0], [.50, .062, 0], .011, .004, c, 2, .01),
    S(K[0].concat(0), K[1].concat(0), .046, .032, c, 2, .04), S(K[1].concat(0), K[2].concat(0), .032, .024, c, 2, .012), S(K[2].concat(0), K[3].concat(0), .024, .019, c, 2, .010), S(K[3].concat(0), K[4].concat(0), .019, .018, c, 2, .010),
    S([-.045, .408, 0], [-.088, .392, 0], .0235, .0165, c, 2, .012, [1, .85, .95]), S([-.052, .422, .013], null, .0075, 0, c, 2, .004, null, 1), S([-.0605, .4085, .0195], null, .0048, 0, [.01, .008, .006], 2, 0, null, 1),
    ...[[.085, .046], [.215, .050]].flatMap(([x, z]) => [S([x, .11, z * .8], [x - .004, .050, z], .034, .023, c, 2, .025, null, 1), S([x - .004, .050, z], [x - .006, .012, z], .023, .026, c, 2, .008, null, 1)])];
  const cuerpo = esculpe(L, .0085, { s: .0012, y0: .004, aire: .02, mov: (x, y) => { let m = 9, w = 0; for (let i = 0; i < 4; i++) { const a = K[i], b = K[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)), d = Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); if (d < m) { m = d; w = (i + u) / 4; } } return x > .14 || y < .13 ? .001 : .001 + .998 * w; } });
  const peana = tip(pon(lathe([[.0, -.13], [.166, -.13], [.166, -.13], [.150, -.004], [.150, -.004], [.140, .004], [.128, .004], [.128, .004], [.122, .008], [0, .008]], 40), [.155, 0, 0], [0, 0, 0], [1.28, 1, .62]), 2, [.80, .50, .19], -1);
  return merge([cuerpo, peana]);
}
export async function buildTeruel(E) {
  const root = E.group(), cartel = E.group({ pos: [-.16, 0, 0] }), bicho = E.group({ pos: [.17, 0, .05], rot: [0, .18, 0] }), rot = E.tex(rotulo(), { srgb: false, wrap: 'clamp' });
  const m = E.mat({ name: 'teruel', side: 'double', glsl: BULTO, surf: TER_S, uniforms: { uRot: rot, uBrio: 1 } });
  const md = E.mat({ name: 'teruel-dino', glsl: BULTO + GIRA, surf: TER_S, uniforms: { uRot: rot, uBrio: 1, uCue: [0, 0, 0, 0] }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float w=max(aUV2.y,0.); if(w>.0015){ float a=smoothstep(.0,1.,w); gira(P,N,vec3(.03,.22,0.),vec3(0.,1.,0.),uCue.x*a); gira(P,N,vec3(.08,.16,0.),vec3(0.,0.,1.),uCue.y*a); } }' });
  cartel.add(E.obj({ geo: E.geo(geoCartel()), mat: m, static: false })); bicho.add(E.obj({ geo: E.geo(geoDino()), mat: md, static: false })); root.add(cartel, bicho);
  const muelle = (k) => 1 - (1 - k) ** 2 * Math.cos(k * 15), pose = (g, k, f, a) => { k = clamp(k); g.visible = k > 0; if (!g.visible) return; const y = Math.max(.02, muelle(k)), x = lerp(1 / Math.sqrt(Math.max(y, .25)), 1, .35); g.scale = [x, y, x]; g.rot[2] = a * (1 - k) ** 1.4 * Math.sin(k * 19 + f); g.rot[0] = a * .7 * (1 - k) ** 1.4 * Math.sin(k * 16 + f * 2); g.dirty = true; };
  const set = (k) => { root.visible = k > 0; pose(cartel, k / .85, 0, .30); pose(bicho, (k - .18) / .82, 1.5, .24); }; set(0);
  // t = segundos desde que asoma: mira el cartel, y de .8 a 2,0 vuelve la cabeza a la cámara
  // asienta(mapa): lo clava en Teruel y ajusta la altura de cada pieza al relieve (llamar después de cambiar root.scale)
  const asienta = (M, lon = -1.107, lat = 40.344) => { const [x, z] = M.enMapa(lon, lat), e = root.scale, h = (X, Z) => M.alto(x + X * e, z + Z * e) / e; root.pos = [x, 0, z]; cartel.pos[1] = h(cartel.pos[0], 0); let m = 0; for (let a = 0; a < 12; a++) m = Math.max(m, h(bicho.pos[0] + .155 + .19 * Math.cos(a * .5236), bicho.pos[2] + .09 * Math.sin(a * .5236))); bicho.pos[1] = m + .004; cartel.dirty = bicho.dirty = root.dirty = true; return [x, cartel.pos[1] * e, z]; };
  return { root, set, asienta, update(t) { const c = md.u.uCue, g = smooth(.8, 2.0, t); c[0] = 1.42 * g - .10 * Math.sin(clamp((t - .4) / .5) * Math.PI) + .05 * Math.sin(t * 1.9) * g; c[1] = .05 * Math.sin(t * 1.6) - .06 * Math.sin(clamp((t - 2.0) / .5) * Math.PI) ; } };
}
