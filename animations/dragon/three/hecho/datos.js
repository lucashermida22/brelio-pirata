// Datos del valle: relieve, cascadas, sol y lo que se calcula de ellos en la CPU al cargar (sombra del relieve, bruma, malla).
export const lerp = (a, b, k) => a + (b - a) * k, sat = (x) => Math.min(1, Math.max(0, x)), suave = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function azar(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const P = new Float32Array(4096); { const r = azar(7); for (let i = 0; i < 4096; i++) P[i] = r() * 2 - 1; }
const h3 = (x, y, z) => P[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 5 & 4095];
export function ruido(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = lerp(h3(i, j, k), h3(i + 1, j, k), u), b = lerp(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), c = lerp(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), d = lerp(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u);
  return lerp(lerp(a, b, v), lerp(c, d, v), w);
}
export async function carga(base) {
  const pide = async (n) => { const r = await fetch(base + n); if (!r.ok) throw new Error(`Falta ${n} del valle`); return r; };
  const J = await (await pide('valle.json')).json(), [bH, bM] = await Promise.all(['relieve.bin', 'materiales.bin'].map(async (n) => (await pide(n)).arrayBuffer())), [ha, hz] = J.alturas || [], H = J.alturas ? Float32Array.from(new Uint16Array(bH), (x) => ha + x / 65535 * (hz - ha)) : new Float32Array(bH), M = new Uint8Array(bM);
  J.cascadas = J.cascadas.map((c) => c.borde ? c : { nombre: c.nombre, borde: [c.x, c.y, c.z], dir: [c.dx, c.dz], ancho: c.ancho, caida: c.y - c.pie[1], pie: c.pie[1] }); J.camara ||= [[0, [34, 5, 165], [-6, 42, -200]], [5, [12, 4.5, 40], [-10, 52, -300]], [10, [-24, 12, -95], [-16, 74, -430]], [16, [26, 36, -205], [-18, 92, -430]]];
  const N = Math.round(Math.sqrt(H.length)), [x0, z0, x1, z1] = J.caja, S = (x1 - x0) / N, tm = (A, n, o, x, z) => {
    let a = (x - x0) / S - .5, b = (z - z0) / S - .5; a = Math.min(N - 1.001, Math.max(0, a)); b = Math.min(N - 1.001, Math.max(0, b)); const i = a | 0, j = b | 0, u = a - i, v = b - j, q = (j * N + i) * n + o;
    return (A[q] * (1 - u) + A[q + n] * u) * (1 - v) + (A[q + N * n] * (1 - u) + A[q + N * n + n] * u) * v;
  };
  const alto = (x, z) => tm(H, 1, 0, x, z), masc = (x, z, c) => tm(M, 4, c, x, z) / 255, az = J.sol.azimut * Math.PI / 180, el = J.sol.elevacion * Math.PI / 180;
  // sol: vector hacia el sol; azimut 0 = -Z (fondo), en el sentido de las agujas
  const sol = J.sol.dir || [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  return { J, H, M, N, S, x0, z0, x1, z1, L: x1 - x0, alto, masc, sol, lago: J.lago || 0, cascadas: J.cascadas };
}
// Altura a partir de la que da el sol en cada punto (R), bruma de las cascadas (G), oclusión (B) y humedad (A)
export function campos(D, n, copas) {
  const F = new Float32Array(n * n * 4), h = new Float32Array(n * n), Hs = new Float32Array(n * n).fill(-1e3), s = D.L / n, X = (i) => D.x0 + (i + .5) * s, Z = (j) => D.z0 + (j + .5) * s;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = D.alto(X(i), Z(j));
  for (const c of copas) { const i = Math.round((c.x - D.x0) / s - .5), j = Math.round((c.z - D.z0) / s - .5); for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = (j + b) * n + i + a; if (i + a >= 0 && i + a < n && j + b >= 0 && j + b < n) h[q] = Math.max(h[q], c.y + c.h * (a || b ? .35 : .7)); } }
  const [sx, sy, sz] = D.sol, m = Math.max(Math.abs(sx), Math.abs(sz)), dx = sx / m, dz = sz / m, baja = sy / m * s, porX = Math.abs(sx) >= Math.abs(sz);   // un texel hacia el sol
  for (let a = 0; a < n; a++) {
    const f = (porX ? sx : sz) > 0 ? n - 1 - a : a; for (let b = 0; b < n; b++) {
      const i = porX ? f : b, j = porX ? b : f, x = i + dx, z = j + dz; if (x < 0 || z < 0 || x > n - 1 || z > n - 1) continue;
      const q = (u, v) => { const w = Math.min(n - 1, v) * n + Math.min(n - 1, u); return Math.max(h[w], Hs[w]); };
      const l = porX ? lerp(q(x, Math.floor(z)), q(x, Math.floor(z) + 1), z - Math.floor(z)) : lerp(q(Math.floor(x), z), q(Math.floor(x) + 1, z), x - Math.floor(x)); Hs[j * n + i] = l - baja;
    }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = X(i), z = Z(j), q = j * n + i; let g = 0, w = D.masc(x, z, 1);
    for (const c of D.cascadas) { const px = c.borde[0] + c.dir[0] * 14, pz = c.borde[2] + c.dir[1] * 14, r = Math.hypot(x - px, z - pz) / (c.ancho * 1.15 + 16); g += Math.exp(-r * r) * Math.min(1.6, c.ancho / 16); w = Math.max(w, Math.exp(-r * r * 1.4)); }
    F.set([Math.max(Hs[q], -60), Math.min(g, 2.5), D.masc(x, z, 2), Math.min(1, w)], q * 4);
  }
  return F;
}
// Malla del relieve por trozos: más fina cuanto más cerca pasa la cámara; las paredes llevan grietas y salientes que un mapa de alturas no puede dar
export function trozos(D, camino, cueva = null, medidas = [[90, .75], [300, 1.5], [1e9, 3]]) {
  const T = 50, R = [], ind = {}, cel = Math.round(D.L / T), idx = (n) => ind[n] || (ind[n] = (() => { const I = new Uint32Array((n - 1) * (n - 1) * 6); let k = 0; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; I.set((i + j) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b], k); k += 6; } return I; })());
  const Q = [0, 0, 0], punto = (x, z) => {
    const e = 1.2, gx = (D.alto(x + e, z) - D.alto(x - e, z)) / (2 * e), gz = (D.alto(x, z + e) - D.alto(x, z - e)) / (2 * e), g = Math.hypot(gx, gz), y = D.alto(x, z), k = suave(.7, 1.9, g); Q[0] = x; Q[1] = y; Q[2] = z; if (k > 0) {
      const col = Math.abs(ruido(x / 7, y / 34, z / 7)), a = k * ((ruido(x / 17, y / 26, z / 17)) * 2.6 + (.5 - col) * 2.4 + ruido(x / 2.6, y / 5, z / 2.6) * .8 + ruido(x / 60, y / 4.5, z / 60) * .8); Q[0] -= gx / g * a; Q[2] -= gz / g * a;
    }
    if (cueva) { const c = cueva, l = suave(16, 9, Math.abs(x - c[0]) + ruido(y / 6, z / 6, 1) * 2) * suave(33, 20, Math.abs(y - c[1]) + ruido(x / 6, z / 6, 9) * 3) * (Math.abs(z - c[2]) < 24 ? 1 : 0); Q[2] -= 30 * l; }
  };
  for (let b = 0; b < cel; b++) for (let a = 0; a < cel; a++) {
    const X = D.x0 + a * T, Z = D.z0 + b * T, cx = X + T / 2, cz = Z + T / 2; let d = 1e9; for (const c of camino) d = Math.min(d, Math.hypot(c[0] - cx, c[2] - cz)); d = Math.max(0, d - T * .7);
    const p = T / Math.round(T / medidas.find((m) => d < m[0])[1]), n = Math.round(T / p) + 1, G = n + 2, V = new Float32Array(G * G * 3); let y0 = 1e9, y1 = -1e9;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { punto(X + (i - 1) * p, Z + (j - 1) * p); V.set(Q, (j * G + i) * 3); y0 = Math.min(y0, Q[1]); y1 = Math.max(y1, Q[1]); }
    const m = n + 2, pos = new Float32Array(m * m * 3), nor = new Float32Array(m * m * 3);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {      // borde con faldón
      const u = Math.min(n, Math.max(1, i)), v = Math.min(n, Math.max(1, j)), o = (v * G + u) * 3, L = o - 3, r = o + 3, U = o - G * 3, W = o + G * 3, k = (j * m + i) * 3, falda = u !== i || v !== j ? p * 2.5 : 0;
      const ax = V[r] - V[L], ay = V[r + 1] - V[L + 1], aZ = V[r + 2] - V[L + 2], bx = V[W] - V[U], by = V[W + 1] - V[U + 1], bz = V[W + 2] - V[U + 2]; let nx = by * aZ - bz * ay, ny = bz * ax - bx * aZ, nz = bx * ay - by * ax; const l = Math.hypot(nx, ny, nz) || 1;
      pos[k] = V[o]; pos[k + 1] = V[o + 1] - falda; pos[k + 2] = V[o + 2]; nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l;
    }
    if (y1 > D.lago - 9) R.push({ pos, nor, idx: idx(m), d });
  }
  return R;
}
// Cordillera de fondo, fuera del cuadro del relieve
export function lejos(D) {
  const A = 220, B = 34, pos = new Float32Array((A + 1) * B * 3), I = []; for (let b = 0; b < B; b++) for (let a = 0; a <= A; a++) {
    const f = (a % A) / A * Math.PI * 2, c = Math.cos(f), s = Math.sin(f), q = 1 / Math.max(Math.abs(c), Math.abs(s)), r0 = D.L / 2 * q * .985, k = b / (B - 1), r = r0 + k * k * 5200, x = c * r, z = s * r, bx = c * r0, bz = s * r0;
    let m = 0, w = .5, p = 900; for (let o = 0; o < 6; o++) { m += (1 - Math.abs(ruido(x / p + 3, o * 7, z / p)) * 2) * w; w *= .5; p *= .48; } const hb = D.alto(bx, bz), y = lerp(hb, 90 + Math.max(0, m) * 620 * suave(0, .5, k) + k * 120, suave(.0, .3, k)); pos.set([x, y, z], (b * (A + 1) + a) * 3);
    if (a < A && b < B - 1) { const i = b * (A + 1) + a; I.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1); }
  }
  return { pos, idx: new Uint32Array(I) };
}
// Siembra: abetos donde hay tierra y poca cuesta; rocas en la orilla y al pie de las paredes
export function siembra(D, camino, n) {
  const r = azar(21), A = [], pend = (x, z) => Math.hypot(D.alto(x + 1.5, z) - D.alto(x - 1.5, z), D.alto(x, z + 1.5) - D.alto(x, z - 1.5)) / 3, cerca = (x, y, z) => { let d = 1e9; for (const c of camino) d = Math.min(d, Math.hypot(c[0] - x, c[1] - y, c[2] - z)); return d; }, cau = (x, z) => { for (const c of D.cascadas) { const a = -((x - c.borde[0]) * c.dir[0] + (z - c.borde[2]) * c.dir[1]), l = Math.abs(-(x - c.borde[0]) * c.dir[1] + (z - c.borde[2]) * c.dir[0]); if (a > -45 && a < 160 && l < c.ancho * (a < 6 ? .9 : .75) + (a > 40 ? 9 : 2)) return true; } return false; };
  for (let i = 0; i < n * 5 && A.length < n; i++) {
    const x = D.x0 + r() * D.L, z = D.z0 + r() * D.L, y = D.alto(x, z), p = pend(x, z), g = ruido(x / 45, 1, z / 45) * .5 + ruido(x / 14, 5, z / 14) * .35; if (y < D.lago + 1.2 || y > 330 || p > 1.05 || r() > sat(.62 + g * 1.5 - p * .45) || cau(x, z)) continue;
    const d = cerca(x, y + 8, z); if (d < 9) continue; const q = r(), t = q < .42 ? 0 : q < .68 ? 1 : 2; A.push({ x, y: y - .25 - p * .5, z, t, e: (.75 + r() * .75) * (t === 2 ? 1.15 : 1) * (1 - sat((y - 200) / 260) * .35), g: r() * Math.PI * 2, d, h: [18.8, 14, 8.7][t] });
  }
  const B = [], C = []; for (let i = 0; i < 60000 && B.length < 2600; i++) {   // cantos y bloques
    const x = D.x0 + r() * D.L, z = D.z0 + r() * D.L, y = D.alto(x, z), p = pend(x, z), o = Math.exp(-(((y - D.lago) / 1.5) ** 2)), t = p > .35 && p < 1.3 ? .22 : .015; if (y < D.lago - 1.4 || r() > o * .9 + t) continue; const d = cerca(x, y, z); if (d > 420) continue; const e = .5 + Math.pow(r(), 5) * 4.2; B.push({ x, y: y - .1 * e, z, e, g: r() * 6.28, i: (r() * 7) | 0, inc: (r() - .5) * .7, d });
  }
  for (let i = 0; i < 90000 && C.length < 420; i++) {   // paños de acantilado escaneados, metidos en la pared
    const x = D.x0 + r() * D.L, z = D.z0 + r() * D.L, e = 2.5, gx = (D.alto(x + e, z) - D.alto(x - e, z)) / (2 * e), gz = (D.alto(x, z + e) - D.alto(x, z - e)) / (2 * e), p = Math.hypot(gx, gz); if (p < 1.7 || cau(x, z)) continue; const y = D.alto(x, z), d = cerca(x, y, z); if (d > 330 || y < D.lago + 2) continue;
    if (C.some((c) => Math.hypot(c.x - x, c.y - y, c.z - z) < 9)) continue; C.push({ x: x + gx / p * 1.2, y: y - 4, z: z + gz / p * 1.2, g: Math.atan2(-gx, -gz), e: .8 + r() * .9, i: r() < .6 ? 0 : 1, d });
  }
  return { abetos: A, cantos: B, panos: C };
}
