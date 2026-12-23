#!/usr/bin/env python3
"""Terreno de la zona japonesa: picos y macizo como volumen (surface nets), aligerados con cuádricas y la luz la cuece cuece.py.
  python3 terreno.py SALIDA.npz [--gordo]
La forma está en sitio.py: ahí se mueven los picos, las terrazas y el estanque.
"""
import sys, time, numpy as np
from numba import njit, prange
import fast_simplification as fs
from sitio import PICOS, LEJOS, suelo
GORDO = 2. if '--gordo' in sys.argv else 1.; T0 = time.time()

@njit(fastmath=True, inline='always')
def h3(i, j, k): n = (i * 374761393 + j * 668265263 + k * 1440662683) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; n ^= n >> 16; return n / 4294967296.
@njit(fastmath=True)
def ruido(x, y, z):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); u, v, w = x - i, y - j, z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w)
    a = h3(i, j, k) * (1 - u) + h3(i + 1, j, k) * u; b = h3(i, j + 1, k) * (1 - u) + h3(i + 1, j + 1, k) * u; c = h3(i, j, k + 1) * (1 - u) + h3(i + 1, j, k + 1) * u; d = h3(i, j + 1, k + 1) * (1 - u) + h3(i + 1, j + 1, k + 1) * u
    return ((a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w) * 2 - 1
@njit(fastmath=True)
def celdas(x, y, z):
    """Bloques: distancia al borde entre los dos más cercanos y azar del bloque."""
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); d1 = d2 = 9.; c = 0.
    for a in range(-1, 2):
        for b in range(-1, 2):
            for e in range(-1, 2):
                p, q, r = i + a, j + b, k + e; dx = p + h3(p, q, r) - x; dy = q + h3(p + 57, q, r) - y; dz = r + h3(p, q + 91, r) - z; d = max(abs(dx), max(abs(dy), abs(dz)))
                if d < d1: d2 = d1; d1 = d; c = h3(p + 13, q + 7, r + 29)
                elif d < d2: d2 = d
    return d2 - d1, c
@njit(fastmath=True, inline='always')
def sm(a, b, x): t = min(max((x - a) / (b - a), 0.), 1.); return t * t * (3 - 2 * t)
@njit(fastmath=True)
def roca(x, y, z, k):
    """Cuánto sale la roca, en metros. Columnas de granito: grietas verticales largas y repisas horizontales."""
    wx = x + 5 * ruido(x / 23, y / 60, z / 23 + 9); wz = z + 5 * ruido(x / 23 + 31, y / 60, z / 23); yb = y + 6 * ruido(x / 40, 3.3, z / 40)
    b, c = celdas(wx / 17, yb / 62, wz / 17); d = 6.5 * (c - .5) - 3.4 * sm(.16, 0., b)
    b, c = celdas(wx / 6.3 + 5, yb / 17, wz / 6.3); d += 2.3 * (c - .5) - 1.2 * sm(.14, 0., b)
    b, c = celdas(wx / 2.4, yb / 5.1 + 7, wz / 2.4); d += .75 * (c - .5) - .35 * sm(.16, 0., b)
    t = yb / 23; f = t - np.floor(t); d += 2.2 * (h3(int(np.floor(t)), 5, 1) - .5) + 1.6 * sm(0., .7, f) - 1.6 * sm(.86, 1., f)
    return (d + 1.2 * ruido(x / 9, y / 13, z / 9)) * k
@njit(fastmath=True)
def pico(x, y, z, P):
    """Aguja: ancha abajo, con hombros y punta partida."""
    cx, cz, top, R, ex, sem = P[0], P[1], P[2], P[3], P[4], P[5]; u = (top - y) / (top + 60)
    if u <= 0: return (y - top) + .6 * max(0., np.hypot(x - cx, z - cz) - 2)
    x0 = cx + P[6] * (1 - u) * R + 9 * ruido(y / 90, sem, 1.); z0 = cz + P[7] * (1 - u) * R + 9 * ruido(y / 90, sem, 8.)
    ho = ruido(y / 47, sem * 3.1, 2.); r = R * u ** ex * (1 + .16 * ho) + 1.5; dx, dz = x - x0, z - z0; d = np.hypot(dx, dz)
    lob = ruido(dx / (R * .62) + sem * 7, y / 230, dz / (R * .62)) * .30 + ruido(dx / (R * .27) + sem, y / 120, dz / (R * .27) + sem) * .15
    pen = R * ex * u ** (ex - 1) / (top + 60); return (d - r * (1 + lob)) / np.sqrt(1 + pen * pen)

@njit(fastmath=True, parallel=True)
def campo_pico(P, x0, y0, z0, n, m, l, h):
    F = np.empty((n, m, l), np.float32)
    for i in prange(n):
        for j in range(m):
            for k in range(l):
                x, y, z = x0 + i * h, y0 + j * h, z0 + k * h; v = pico(x, y, z, P)
                if abs(v) < 14: v -= roca(x + P[5] * 131, y, z, min(1., .35 + P[3] / 60))
                F[i, j, k] = v
    return F
@njit(fastmath=True, parallel=True)
def campo_macizo(A, x0, y0, z0, n, m, l, h):
    """A[i, k] = altura del suelo; A[...,1] = cuánto dentro del borde; A[...,2] = cuánta roca (0 donde se pisa)."""
    F = np.empty((n, m, l), np.float32)
    for i in prange(n):
        for k in range(l):
            x, z = x0 + i * h, z0 + k * h; g, bo, li = A[i, k, 0], A[i, k, 1], A[i, k, 2]
            for j in range(m):
                y = y0 + j * h; ca = -bo - (g - y) * .16 - 9 * ruido(x / 41, y / 160, z / 41) - 4 * ruido(x / 15, y / 60, z / 15); s = y - g; v = max(s, ca) if max(s, ca) > 0 or abs(s - ca) > 6 else -np.log(np.exp(-s / 3) + np.exp(-ca / 3)) if False else max(s, ca)
                if abs(v) < 14: a = sm(-3., 4., ca - s); v -= roca(x, y, z, 1.) * (a + (1 - a) * li)
                F[i, j, k] = v
    return F
@njit(fastmath=True)
def redes(F, x0, y0, z0, h):
    n, m, l = F.shape; ID = np.full((n, m, l), -1, np.int32); nv = 0; cap = n * m * 6 + m * l * 6 + n * l * 12; V = np.empty((cap, 3), np.float32)
    for i in range(n - 1):
        for j in range(m - 1):
            for k in range(l - 1):
                s = 0
                for q in range(8): s += F[i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)] < 0
                if s == 0 or s == 8 or nv >= cap: continue
                c = 0; px = py = pz = 0.
                for q in range(8):
                    a = F[i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)]
                    for e in range(3):
                        if q >> e & 1: continue
                        w = q | (1 << e); b = F[i + (w & 1), j + (w >> 1 & 1), k + (w >> 2)]
                        if (a < 0) != (b < 0): t = a / (a - b); px += (q & 1) + (t if e == 0 else 0); py += (q >> 1 & 1) + (t if e == 1 else 0); pz += (q >> 2) + (t if e == 2 else 0); c += 1
                V[nv, 0] = x0 + (i + px / c) * h; V[nv, 1] = y0 + (j + py / c) * h; V[nv, 2] = z0 + (k + pz / c) * h; ID[i, j, k] = nv; nv += 1
    I = np.empty((nv * 6, 3), np.int32); ni = 0
    for i in range(1, n - 1):
        for j in range(1, m - 1):
            for k in range(1, l - 1):
                a = F[i, j, k] < 0
                for e in range(3):
                    if e == 0: b = F[i + 1, j, k] < 0; A, B, C, D = ID[i, j - 1, k - 1], ID[i, j, k - 1], ID[i, j, k], ID[i, j - 1, k]
                    elif e == 1: b = F[i, j + 1, k] < 0; A, B, C, D = ID[i - 1, j, k - 1], ID[i - 1, j, k], ID[i, j, k], ID[i, j, k - 1]
                    else: b = F[i, j, k + 1] < 0; A, B, C, D = ID[i - 1, j - 1, k], ID[i, j - 1, k], ID[i, j, k], ID[i - 1, j, k]
                    if a == b or min(min(A, B), min(C, D)) < 0: continue
                    if a: I[ni, 0], I[ni, 1], I[ni, 2] = A, B, C; I[ni + 1, 0], I[ni + 1, 1], I[ni + 1, 2] = A, C, D
                    else: I[ni, 0], I[ni, 1], I[ni, 2] = A, C, B; I[ni + 1, 0], I[ni + 1, 1], I[ni + 1, 2] = A, D, C
                    ni += 2
    return V[:nv].copy(), I[:ni].copy()
def grande(V, I):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]]]); _, c = connected_components(coo_matrix((np.ones(len(e), np.int8), (e[:, 0], e[:, 1])), (len(V),) * 2), False); q = np.bincount(c); b = q[c] > 1500; I = I[b[I[:, 0]] & (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; u = np.unique(I); m = np.full(len(V), -1); m[u] = np.arange(len(u)); return V[u], m[I]
def normales(V, I):
    c = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); n = np.zeros_like(V)
    for k in range(3):
        for a in range(3): n[:, a] += np.bincount(I[:, k], c[:, a], len(V))
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def ligera(V, I, tri):
    if len(I) <= tri: return V, I
    v, i = fs.simplify(V.astype(np.float32), I.astype(np.int32), target_count=int(tri), agg=7); v, i = fs.simplify(v, i, target_count=int(tri), agg=9) if len(i) > tri * 1.15 else (v, i); return v.astype(np.float32), i.astype(np.int32)

cuerpos = []
def cuerpo(nombre, V, I, tris):
    V, I = grande(V, I); N0 = len(I); r = []
    for t in tris: v, i = ligera(V, I, t); r.append((v, normales(v, i), i))
    cuerpos.append((nombre, r)); print(f'{nombre}: {N0} -> {[len(q[2]) for q in r]} triángulos, {time.time() - T0:.0f} s', flush=True)

def prueba():
    for q, P in enumerate(PICOS + LEJOS):
        lejos = q >= len(PICOS); h = (6. if lejos else max(1.3, P[3] / 44)) * GORDO; A = np.array(P, np.float64); m = P[3] * 1.75 + 22; x0, z0 = P[0] - m, P[1] - m; y0 = -42.; n = int(2 * m / h) + 2; k = int((P[2] + 18 - y0) / h) + 2
        F = campo_pico(A, x0, y0, z0, n, k, n, h); V, I = redes(F, x0, y0, z0, h); are = P[2] * P[3]; cuerpo(('lejos' if lejos else 'pico') + str(q), V, I, [3000] if lejos else [min(90000, 9000 + are * 4.2), min(16000, 2500 + are * .7)])
    x0, z0, x1, z1, y1 = -190., -1010., 190., -452., 176.; h = 1.25 * GORDO; n, l, m = int((x1 - x0) / h), int((z1 - z0) / h), int((y1 + 42) / h)
    xx, zz = np.meshgrid(x0 + np.arange(n) * h, z0 + np.arange(l) * h, indexing='ij'); F = campo_macizo(np.stack(suelo(xx, zz), -1).astype(np.float64), x0, -42., z0, n, m, l, h); V, I = redes(F, x0, -42., z0, h); cuerpo('macizo', V, I, [230000, 40000])
def despeja(V, I):      # donde hay pueblo, fuera la roca: asomaba por delante de los muros
    c = V[I].mean(1); I = I[~((np.abs(c[:, 0]) < 38.7) & (c[:, 2] > -640) & (c[:, 2] < -484) & (c[:, 1] < 126))]; u, j = np.unique(I, return_inverse=True); return u, j.reshape(-1, 3).astype(np.int32)
prueba(); sal = {}
for nombre, l in cuerpos:
    for q, (V, N, I) in enumerate(l):
        if nombre == 'macizo': u, I = despeja(V, I); V, N = V[u], N[u]
        sal[f'{nombre}|{q}|V'] = V; sal[f'{nombre}|{q}|N'] = N.astype(np.float32); sal[f'{nombre}|{q}|I'] = I
np.savez(sys.argv[1], **sal); print(f'listo en {time.time() - T0:.0f} s, {sum(len(c[1][0][2]) for c in cuerpos)} triángulos')
