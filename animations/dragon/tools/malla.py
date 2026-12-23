#!/usr/bin/env python3
"""Del relieve a roca con volumen: bancos, grietas y bloques en 3D (surface nets), y la luz indirecta cocida por vértice con rayos (embree).
  python3 malla.py CARPETA_VALLE [--rayos 96] [--gordo]     escribe valle.pack.gz (motor propio) y valle.glb (para otros motores)
"""
import sys, json, os, time, struct, gzip, numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter
TEX = os.environ.get('TEXTURAS', 'texturas'); D = sys.argv[1]; RAYOS = int(sys.argv[sys.argv.index('--rayos') + 1]) if '--rayos' in sys.argv else 96; ESC = 2. if '--gordo' in sys.argv else 1.
J = json.load(open(f'{D}/valle.json')); N = J['n']; X0, Z0, X1, Z1 = J['caja']; CEL = (X1 - X0) / N; H = np.fromfile(f'{D}/relieve.bin', np.float32).reshape(N, N); MAT = np.fromfile(f'{D}/materiales.bin', np.uint8).reshape(N, N, 4)
Hs = gaussian_filter(H, 1.1).astype(np.float32); gz, gx = np.gradient(Hs, CEL); PEN = np.sqrt(1 + gx * gx + gz * gz).astype(np.float32); PB = gaussian_filter(np.hypot(gx, gz), 5); t = np.clip((PB - .45) / .75, 0, 1); ROCA = (t * t * (3 - 2 * t)).astype(np.float32)
P = J['prado']; s = J['saliente']; xx, zz = np.meshgrid(X0 + (np.arange(N) + .5) * CEL, Z0 + (np.arange(N) + .5) * CEL)
# el labio y la pared de cada salto van algo más lisos: por ahí corre el agua
for c in J['cascadas']: a = (xx - c['x']) * c['dx'] + (zz - c['z']) * c['dz']; b = (xx - c['x']) * -c['dz'] + (zz - c['z']) * c['dx']; ROCA *= 1 - .72 * np.exp(-(b / (c['ancho'] * .55)) ** 4) * ((a > -30) & (a < 12))
ROCA = ROCA.astype(np.float32); _a = np.abs(gaussian_filter(gx, 7)); _b = np.abs(gaussian_filter(gz, 7)); WX = np.clip((_a - _b) / (_a + _b + 1e-3) * 1.6 + .5, 0, 1).astype(np.float32)

@njit(fastmath=True, inline='always')
def h3(i, j, k): n = (i * 374761393 + j * 668265263 + k * 1440662683) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; n ^= n >> 16; return n / 4294967296.
@njit(fastmath=True)
def ruido(x, y, z):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); u, v, w = x - i, y - j, z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w)
    a = h3(i, j, k) * (1 - u) + h3(i + 1, j, k) * u; b = h3(i, j + 1, k) * (1 - u) + h3(i + 1, j + 1, k) * u; c = h3(i, j, k + 1) * (1 - u) + h3(i + 1, j, k + 1) * u; d = h3(i, j + 1, k + 1) * (1 - u) + h3(i + 1, j + 1, k + 1) * u
    return ((a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w) * 2 - 1
@njit(fastmath=True)
def celdas(x, y, z):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); d1 = d2 = 9.; c = 0.
    for a in range(-1, 2):
        for b in range(-1, 2):
            for e in range(-1, 2):
                p, q, r = i + a, j + b, k + e; dx = p + h3(p, q, r) - x; dy = q + h3(p + 57, q, r) - y; dz = r + h3(p, q + 91, r) - z; m = max(abs(dx), max(abs(dy), abs(dz))); d = m * m * .75 + .25 * (dx * dx + dy * dy + dz * dz)
                if d < d1: d2 = d1; d1 = d; c = h3(p + 13, q + 7, r + 29)
                elif d < d2: d2 = d
    return np.sqrt(d1), np.sqrt(d2), c
@njit(fastmath=True, inline='always')
def sm(a, b, x): t = min(max((x - a) / (b - a), 0.), 1.); return t * t * (3 - 2 * t)
from PIL import Image
def alt(n):      # alturas de roca escaneada (Poly Haven, CC0), sin la parte muy suave
    a = np.array(Image.open(f'{TEX}/{n}_Displacement_1k.' + ('png' if os.path.exists(f'{TEX}/{n}_Displacement_1k.png') else 'jpg'))).astype(np.float64); a = a[..., 0] if a.ndim > 2 else a; a = gaussian_filter(a, 1.2, mode='wrap'); a -= .7 * gaussian_filter(a, 200, mode='wrap'); return ((a - a.mean()) / (2.2 * a.std())).astype(np.float32)
A1, A2 = alt('marble_cliff_02'), alt('cliff_side')
@njit(fastmath=True, inline='always')
def tx(A, u, v):
    n = A.shape[0]; u = (u % 1.) * n; v = (-v % 1.) * n; i = int(v); j = int(u); u -= j; v -= i; i %= n; j %= n; a = (i + 1) % n; b = (j + 1) % n
    return (A[i, j] * (1 - u) + A[i, b] * u) * (1 - v) + (A[a, j] * (1 - u) + A[a, b] * u) * v
@njit(fastmath=True)
def desplaza(x, y, z, fino, wx):
    """Cuánto sale la roca. wx: 1 si la pared mira a los lados, 0 si mira a la cámara."""
    o = ruido(x / 60, y / 60, z / 60); yb = y + .10 * x - .05 * z + 7 * o; t = yb / 9.7; i = np.floor(t); f = t - i
    d = 2.2 * (h3(int(i), 3, 7) - .5) + 1.0 * (sm(0., .8, f) - 1.2 * sm(.9, 1., f)) * h3(int(i), 9, 1) + 2.4 * ruido(x / 26, y / 55, z / 26) + 1.1 * ruido(x / 10, y / 21, z / 10)
    xt = x + 1.4 * ruido(x / 7, y / 9, z / 7 + 40); zt = z + 1.4 * ruido(x / 7 + 40, y / 9, z / 7); a, b, c = celdas(xt / 9.5, y / 21, zt / 9.5); d += 2.0 * (c - .5) - 1.3 * sm(.13, .0, b - a)
    m = sm(-.25, .35, ruido(x / 31 + 7, y / 23, z / 31)); s = 0.
    if wx > .02: s += wx * ((1 - m) * 2.0 * tx(A1, z / 21, yb / 21) + m * 1.7 * tx(A2, z / 14, yb / 14) + .75 * tx(A1, z / 7.3 + .3, y / 7.3))
    if wx < .98: s += (1 - wx) * ((1 - m) * 2.0 * tx(A1, x / 21, yb / 21) + m * 1.7 * tx(A2, x / 14, yb / 14) + .75 * tx(A1, x / 7.3 + .3, y / 7.3))
    return d + s
@njit(fastmath=True)
def mira(A, x, z, x0, z0, cel):
    u = (x - x0) / cel - .5; v = (z - z0) / cel - .5; n = A.shape[0]; u = min(max(u, 0.), n - 1.001); v = min(max(v, 0.), n - 1.001); i = int(v); j = int(u); u -= j; v -= i
    return (A[i, j] * (1 - u) + A[i, j + 1] * u) * (1 - v) + (A[i + 1, j] * (1 - u) + A[i + 1, j + 1] * u) * v
@njit(fastmath=True)
def cueva(x, y, z):
    """Hueco detrás de la cascada grande: por ahí sale el dragón (positivo dentro)."""
    a = abs(x + 18) / 21; b = abs(y - 74) / 25; c = max(abs(z + 446) / 34, 0.); r = (a ** 2.6 + b ** 2.6 + c ** 2.6) ** (1 / 2.6)
    if r > 1.5: return -9.
    return (1 - r) * 20 + 2.6 * ruido(x / 9, y / 9, z / 9) + 1.1 * ruido(x / 3, y / 3.5, z / 3)
@njit(fastmath=True, parallel=True)
def redes(H, PEN, ROCA, WX, X0, Z0, cel, x0, z0, lado, h):
    """Un trozo cuadrado. Devuelve vértices, normales y caras (celda dual)."""
    n = int(round(lado / h)) + 3; bx, bz = x0 - h, z0 - h; lo, hi = 1e9, -1e9
    for i in range(0, n):
        for j in range(0, n): y = mira(H, bx + j * h, bz + i * h, X0, Z0, cel); lo = min(lo, y); hi = max(hi, y)
    y0 = np.floor((lo - 8) / h) * h; m = int((hi + 8 - y0) / h) + 2; F = np.empty((n, m, n), np.float32); fino = h < 1.6
    for i in prange(n):
        for j in range(n):
            x, z = bx + j * h, bz + i * h; a = mira(H, x, z, X0, Z0, cel); p = mira(PEN, x, z, X0, Z0, cel); r = mira(ROCA, x, z, X0, Z0, cel); wx = mira(WX, x, z, X0, Z0, cel)
            for k in range(m): y = y0 + k * h; d = (y - a) / p; v = d - r * desplaza(x, y, z, fino, wx) if r > .003 and abs(d) < 9.5 else d; F[i, k, j] = max(v, cueva(x, y, z))
    V = np.empty((n * n * 26, 3), np.float32); NN = np.empty((n * n * 26, 3), np.float32); ID = np.full((n, m, n), -1, np.int32); nv = 0
    for i in range(n - 1):
        for k in range(m - 1):
            for j in range(n - 1):
                s = 0; 
                for q in range(8): s += F[i + (q >> 2), k + (q >> 1 & 1), j + (q & 1)] < 0
                if s == 0 or s == 8: continue
                c = 0; px = py = pz = 0.
                for q in range(8):
                    a = F[i + (q >> 2), k + (q >> 1 & 1), j + (q & 1)]
                    for e in range(3):
                        if q >> e & 1: continue
                        w = q | (1 << e); b = F[i + (w >> 2), k + (w >> 1 & 1), j + (w & 1)]
                        if (a < 0) != (b < 0): t = a / (a - b); px += (q & 1) + (t if e == 0 else 0); py += (q >> 1 & 1) + (t if e == 1 else 0); pz += (q >> 2) + (t if e == 2 else 0); c += 1
                if nv >= len(V): continue
                V[nv, 0] = bx + (j + px / c) * h; V[nv, 1] = y0 + (k + py / c) * h; V[nv, 2] = bz + (i + pz / c) * h; gx = gy = gz = 0.
                for q in range(8): a = F[i + (q >> 2), k + (q >> 1 & 1), j + (q & 1)]; gx += a if q & 1 else -a; gy += a if q >> 1 & 1 else -a; gz += a if q >> 2 else -a
                l = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9; NN[nv, 0] = gx / l; NN[nv, 1] = gy / l; NN[nv, 2] = gz / l; ID[i, k, j] = nv; nv += 1
    I = np.empty((nv * 9, 3), np.int32); ni = 0
    for i in range(1, n - 1):
        for k in range(1, m - 1):
            for j in range(1, n - 1):
                a = F[i, k, j] < 0
                for e in range(3):
                    if e == 0: b = F[i, k, j + 1] < 0; A, B, C, E = ID[i - 1, k - 1, j], ID[i, k - 1, j], ID[i, k, j], ID[i - 1, k, j]
                    elif e == 1: b = F[i, k + 1, j] < 0; A, B, C, E = ID[i - 1, k, j - 1], ID[i - 1, k, j], ID[i, k, j], ID[i, k, j - 1]
                    else: b = F[i + 1, k, j] < 0; A, B, C, E = ID[i, k - 1, j - 1], ID[i, k, j - 1], ID[i, k, j], ID[i, k - 1, j]
                    if a == b or min(min(A, B), min(C, E)) < 0: continue
                    if e == 0 or e == 1: a_ = not a
                    else: a_ = not a
                    if a_: I[ni, 0], I[ni, 1], I[ni, 2] = A, B, C; I[ni + 1, 0], I[ni + 1, 1], I[ni + 1, 2] = A, C, E
                    else: I[ni, 0], I[ni, 1], I[ni, 2] = A, C, B; I[ni + 1, 0], I[ni + 1, 1], I[ni + 1, 2] = A, E, C
                    ni += 2
    return V[:nv].copy(), NN[:nv].copy(), I[:ni].copy()

LADO = 60.; T0 = time.time(); trozos = []
for iz in range(20):
    for ix in range(20):
        x0, z0 = X0 + ix * LADO, Z0 + iz * LADO; cx, cz = x0 + 30, z0 + 30; dl = np.hypot(cx + 18, cz + 405); h = (.6 if dl < 78 else 1.2 if dl < 190 else 2. if dl < 400 else 4.) * ESC
        V, NN, I = redes(Hs, PEN, ROCA, WX, X0, Z0, CEL, x0, z0, LADO, h)
        if not len(I): continue
        # orientación: que la cara mire hacia donde apunta la normal
        e = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); mal = (e * NN[I].sum(1)).sum(1) < 0; I[mal] = I[mal][:, [0, 2, 1]]
        usa = np.unique(I); m = np.full(len(V), -1); m[usa] = np.arange(len(usa)); trozos.append((V[usa], NN[usa], m[I], h))
nv = sum(len(t[0]) for t in trozos); ni = sum(len(t[2]) for t in trozos); print(f'{len(trozos)} trozos, {nv} vértices, {ni} triángulos, {time.time() - T0:.0f} s', flush=True)
V = np.concatenate([t[0] for t in trozos]); NN = np.concatenate([t[1] for t in trozos]); o = np.cumsum([0] + [len(t[0]) for t in trozos]); I = np.concatenate([t[2] + a for t, a in zip(trozos, o)]).astype(np.uint32)

# fuera las piedras que flotan
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
cen = np.round(V * 64).astype(np.int64); _, igual = np.unique(cen, axis=0, return_inverse=True); igual = igual.ravel(); ng = igual.max() + 1; e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]]]); _, comp = connected_components(coo_matrix((np.ones(len(e), np.int8), (igual[e[:, 0]], igual[e[:, 1]])), (ng, ng)), False); comp = comp[igual]; cnt = np.bincount(comp); buena = cnt[comp] > 900
for k, t in enumerate(trozos): b = buena[o[k]:o[k + 1]]; trozos[k] = (t[0], t[1], t[2][b[t[2][:, 0]]], t[3])
I = np.concatenate([t[2] + a for t, a in zip(trozos, o)]).astype(np.uint32); print('sin sueltas', len(I), flush=True)
# ---- luz ----
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh; from multiprocessing import Pool
np.savez('/tmp/geo.npz', V=V, I=I); SOL = np.array(J['sol']['dir']); E_SOL = np.array([1., .70, .42]) * 10.; iu = np.clip(((V[:, 0] - X0) / CEL).astype(int), 0, N - 1); iv = np.clip(((V[:, 2] - Z0) / CEL).astype(int), 0, N - 1); mm = MAT[iv, iu] / 255.; ver = mm[:, :1] * np.clip((NN[:, 1:2] - .45) * 3, 0, 1); ALB = np.array([.23, .205, .175]) * (1 - ver) + np.array([.085, .115, .04]) * ver; ALB = np.where(V[:, 1:2] < 0, np.array([.03, .055, .06]), ALB)
def cielo(d):
    y = np.clip(d[:, 1:2], 0, 1); mu = np.clip(d @ SOL, 0, 1)[:, None]; return (np.array([.62, .80, 1.15]) * (1 - y) ** .0 * (.75 + .25 * y) + np.array([.55, .42, .28]) * (1 - y) ** 4 + np.array([2.2, 1.5, .85]) * mu ** 8) * .95
G = {}
def ini(): G['s'] = rs.EmbreeScene(); G['m'] = TriangleMesh(G['s'], V.astype(np.float32), I.astype(np.int32))
def tira(a):
    i0, i1 = a; r = np.random.default_rng(i0); P = V[i0:i1]; n = NN[i0:i1]; k = len(P); O = P + n * .12; T = np.where(np.abs(n[:, 1:2]) > .9, [1., 0, 0], [0, 1., 0]); A = np.cross(T, n); A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(n, A); so = G['s'].run((O + n * .3).astype(np.float32), np.repeat(SOL[None], k, 0).astype(np.float32), query='OCCLUDED') < 0 if False else G['s'].run((O + n * .3).astype(np.float32), np.repeat(SOL[None], k, 0).astype(np.float32)) < 0
    m = RAYOS; u = (np.arange(m)[None] + r.random((k, m))) / m; w = (np.arange(m)[None] * .61803 + r.random((k, 1))) % 1 * 2 * np.pi; R = np.sqrt(u); d = A[:, None] * (R * np.cos(w))[..., None] + B[:, None] * (R * np.sin(w))[..., None] + n[:, None] * np.sqrt(1 - u)[..., None]; q = G['s'].run(np.repeat(O, m, 0).astype(np.float32), d.reshape(-1, 3).astype(np.float32)); c = cielo(d.reshape(-1, 3)) * (q < 0)[:, None]; return c.reshape(k, m, 3).mean(1).astype(np.float32), np.where(q >= 0, I[np.maximum(q, 0), 0].astype(np.int64), -1).reshape(k, m).astype(np.int32), so, (q < 0).reshape(k, m).mean(1).astype(np.float32)
with Pool(4, ini) as pool: R = pool.map(tira, [(i, min(i + 6000, nv)) for i in range(0, nv, 6000)], chunksize=2)
Ec, ids, so, ab = [np.concatenate([r[i] for r in R]) for i in range(4)]; print(f'rayos {time.time() - T0:.0f} s', flush=True); Es = so[:, None] * np.clip(NN @ SOL, 0, 1)[:, None] * E_SOL; E = Ec.copy()
for _ in range(3):
    Bz = ((E + Es) * ALB).astype(np.float32); g = np.zeros_like(E)
    for a in range(0, nv, 50000): q = ids[a:a + 50000]; g[a:a + 50000] = (Bz[np.maximum(q, 0)] * (q >= 0)[..., None]).mean(1)
    E = Ec + g
ed = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); w = np.clip((NN[ed[:, 0]] * NN[ed[:, 1]]).sum(1), 0, 1) ** 4
for _ in range(2):
    s_ = E.astype(np.float64); k = np.ones(nv)
    for a, b in ((0, 1), (1, 0)):
        for c in range(3): s_[:, c] += np.bincount(ed[:, a], E[ed[:, b], c] * w, nv)
        k += np.bincount(ed[:, a], w, nv)
    E = (s_ / k[:, None]).astype(np.float32)
LM = 6.; L8 = np.round(np.sqrt(np.clip(E / LM, 0, 1)) * 255).astype(np.uint8); print('irradiancia', np.percentile(E, [5, 50, 95], axis=0).round(2).tolist(), 'sol', so.mean())
# ---- salida: por trozo, posición 16 bits, normal octaédrica 16 bits, luz+cielo 8 bits, máscaras 8 bits ----
def octa(n): n = n / np.abs(n).sum(1, keepdims=True); q = np.where(n[:, 1:2] >= 0, n[:, [0, 2]], (1 - np.abs(n[:, [2, 0]])) * np.where(n[:, [0, 2]] >= 0, 1, -1)); return np.ascontiguousarray(np.round(q * 32767).astype(np.int16))
Vb = np.zeros((nv, 20), np.uint8); lo = V.min(0); es = (V.max(0) - lo); q = np.round((V - lo) / es * 65535).astype(np.uint16); q = np.ascontiguousarray(q); Vb[:, 0:6] = q.view(np.uint8).reshape(nv, 6); Vb[:, 8:12] = np.ascontiguousarray(octa(NN)).view(np.uint8).reshape(nv, 4); Vb[:, 12:15] = L8; Vb[:, 15] = np.round(ab * 255); Vb[:, 16:20] = np.round(np.concatenate([mm[:, :2], ROCA[iv, iu][:, None], mm[:, 3:4]], 1) * 255)
tr = []; oi = 0
for t, a in zip(trozos, o): tr.append(dict(i=oi, n=len(t[2]) * 3, lo=t[0].min(0).round(2).tolist(), hi=t[0].max(0).round(2).tolist(), h=t[3])); oi += len(t[2]) * 3
cab = json.dumps(dict(nv=nv, ni=len(I) * 3, lo=lo.tolist(), s=es.tolist(), lmax=LM, trozos=tr)).encode(); cab += b' ' * (-len(cab) % 4)
with gzip.open(f'{D}/valle.pack', 'wb', 7) as f: f.write(b'VAL1' + struct.pack('<I', len(cab)) + cab + Vb.tobytes() + I.tobytes())
# glb para otros motores: color = musgo, humedad, cielo abierto; color_1 = luz indirecta (raíz, 0–1 → 0–lmax)
bin_ = [V.astype(np.float32).tobytes(), NN.astype(np.float32).tobytes(), np.concatenate([Vb[:, 16:18], Vb[:, 15:16], np.full((nv, 1), 255, np.uint8)], 1).tobytes(), np.concatenate([L8, np.full((nv, 1), 255, np.uint8)], 1).tobytes()]; off = np.cumsum([0] + [len(b) for b in bin_]); bv = [dict(buffer=0, byteOffset=int(off[i]), byteLength=len(b), target=34962) for i, b in enumerate(bin_)]; acc = []; ms = []; nod = []; ib = I.tobytes(); bv.append(dict(buffer=0, byteOffset=int(off[-1]), byteLength=len(ib), target=34963)); oi = 0
for t, a in zip(trozos, o):
    n = len(t[0]); k = len(acc); acc += [dict(bufferView=0, byteOffset=int(a) * 12, componentType=5126, count=n, type='VEC3', min=t[0].min(0).tolist(), max=t[0].max(0).tolist()), dict(bufferView=1, byteOffset=int(a) * 12, componentType=5126, count=n, type='VEC3'), dict(bufferView=2, byteOffset=int(a) * 4, componentType=5121, normalized=True, count=n, type='VEC4'), dict(bufferView=3, byteOffset=int(a) * 4, componentType=5121, normalized=True, count=n, type='VEC4')]
    loc = t[2].astype(np.uint32).tobytes(); acc.append(dict(bufferView=4, byteOffset=oi, componentType=5125, count=len(t[2]) * 3, type='SCALAR')); oi += len(loc); nod.append(dict(mesh=len(ms), name=f'trozo{len(ms)}')); ms.append(dict(primitives=[dict(attributes=dict(POSITION=k, NORMAL=k + 1, COLOR_0=k + 2, COLOR_1=k + 3), indices=k + 4, material=0)]))
B = b''.join(bin_) + b''.join(t[2].astype(np.uint32).tobytes() for t in trozos); g = json.dumps(dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=list(range(len(nod))))], nodes=nod, meshes=ms, materials=[dict(name='roca', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.9))], accessors=acc, bufferViews=bv, buffers=[dict(byteLength=len(B))])).encode(); g += b' ' * (-len(g) % 4)
open(f'{D}/valle.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(g) + len(B)) + struct.pack('<I4s', len(g), b'JSON') + g + struct.pack('<I4s', len(B), b'BIN\0') + B)
np.savez('/tmp/malla.npz', V=V, N=NN, I=I, E=E, Es=Es, A=ALB); print('listo', os.path.getsize(f'{D}/valle.pack') / 1e6, 'MB', f'{time.time() - T0:.0f} s')
