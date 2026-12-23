"""Mati 3D: piezas comunes. Zonas de color, la clase Pieza (triángulos con pesos), tubos y mechones."""
import numpy as np
from mati3d_cuerpo import *
PIEL, NEGRO, BLANCO, ORO, GOMA, PELO, OJO, LENTE, ROJO, FORRO = range(10)       # zonas: qué color lleva cada trozo (mati3d.js)
TAU = 2 * np.pi

class Pieza:                    # triángulos con pesos: P (n,3) F (m,3) W (n,42) y, por vértice, zona, grosor del trazo y uv
    def __init__(s, P, F, W, zona, trazo=1., uv=None, tinta=None, N=None):
        s.P = np.asarray(P, float); s.F = np.asarray(F, int); s.F = np.concatenate([s.F[:, [0, 1, 2]], s.F[:, [0, 2, 3]]]) if s.F.shape[1] == 4 else s.F; n = len(s.P); s.W = np.broadcast_to(W, (n, W.shape[-1])).astype(float)
        full = lambda v: np.broadcast_to(np.asarray(v, float), (n,)).copy(); s.z = full(zona); s.t = full(trazo); s.i = full(0 if tinta is None else tinta); s.uv = np.zeros((n, 2)) if uv is None else np.asarray(uv, float); s.N = N
    def corta(s, f):            # se queda con f > 0, partiendo los triángulos por la línea f = 0
        A = np.concatenate([s.P, s.W, s.uv, s.z[:, None], s.t[:, None], s.i[:, None]], 1); nw = s.W.shape[1]; f = np.asarray(f, float); f = np.where(np.abs(f) < 1e-5, 1e-5, f); F, ex, cache = [], [], {}; n = len(A)
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in cache: q = f[a] / (f[a] - f[b]); cache[k] = n + len(ex); ex.append(A[a] * (1 - q) + A[b] * q)
            return cache[k]
        d = f[s.F] > 0; c = d.sum(1); F += s.F[c == 3].tolist()
        for t, q in zip(s.F[(c == 1) | (c == 2)], d[(c == 1) | (c == 2)]):
            if q.sum() == 1: i = int(np.argmax(q)); a, b, e = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; F.append([a, m(a, b), m(a, e)])
            else: i = int(np.argmin(q)); a, b, e = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; x, y = m(a, b), m(a, e); F += [[x, b, e], [x, e, y]]
        A = np.concatenate([A, np.array(ex).reshape(-1, A.shape[1])]); F = np.array(F); u, inv = np.unique(F, return_inverse=True); A = A[u]
        r = Pieza(A[:, :3], inv.reshape(-1, 3), A[:, 3:3 + nw], 0); r.uv = A[:, 3 + nw:5 + nw]; r.z, r.t, r.i = A[:, 5 + nw], A[:, 6 + nw], A[:, 7 + nw]; r.z = np.round(r.z); return r

def sub_quad(V, F, W):          # una subdivisión lineal de cuadriláteros
    e = np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); n, m = len(V), len(F); inv = inv.reshape(4, m) + n; c = np.arange(m) + n + len(u)
    med = lambda X: np.concatenate([X, X[u].mean(1), X[F].mean(1)]); G = np.concatenate([np.stack([F[:, i], inv[i], c, inv[i - 1]], 1) for i in range(4)]); return med(V), G, med(W)
def compacta(V, F, W): u, inv = np.unique(F, return_inverse=True); return V[u], inv.reshape(F.shape), W[u]

def tubo(C, r, n=8, cierra=False, ref=(0, 0, 1)):      # tubo por la curva C; r (k,) o (k,2) semiejes
    C = np.asarray(C, float); k = len(C); r = np.broadcast_to(np.asarray(r, float).reshape(-1, 1) if np.ndim(r) == 1 else np.asarray(r, float), (k, 2)); T = nrm(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if cierra else nrm(np.gradient(C, axis=0)); a = np.asarray(ref, float); X = np.zeros((k, 3))
    for i in range(k): a = a - T[i] * (a @ T[i]); a = a / max(np.linalg.norm(a), 1e-9); X[i] = a
    Y = np.cross(T, X); h = np.arange(n) / n * TAU; P = C[:, None] + X[:, None] * (np.cos(h)[None, :, None] * r[:, None, :1]) + Y[:, None] * (np.sin(h)[None, :, None] * r[:, None, 1:]); P = P.reshape(-1, 3); F = []
    for i in range(k if cierra else k - 1):
        for j in range(n): a_, b_, c_, d_ = i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j; F.append([a_, b_, c_, d_])
    F = np.array(F)
    if not cierra: P = np.concatenate([P, C[:1], C[-1:]]); q = len(P); t = [[q - 2, (j + 1) % n, j, j] for j in range(n)] + [[q - 1, (k - 1) * n + j, (k - 1) * n + (j + 1) % n] + [(k - 1) * n + (j + 1) % n] for j in range(n)]; F = np.concatenate([F, t])
    return P, F
def mechon(C, ancho, grueso, fuera, n=6):      # mechón afilado: sección de lenteja con arista; «fuera» = hacia dónde mira la cara ancha en cada punto
    C = np.asarray(C, float); k = len(C); T = nrm(np.gradient(C, axis=0)); O = nrm(fuera - T * (fuera * T).sum(1, keepdims=True)); L = np.cross(T, O); t = np.linspace(0, 1, k); sec = np.array([[-1, 0], [-.45, .75], [0, 1.15], [.45, .75], [1, 0], [0, -.55]]); P = (C[:, None] + L[:, None] * (sec[None, :, :1] * ancho[:, None, None]) + O[:, None] * (sec[None, :, 1:] * grueso[:, None, None])).reshape(-1, 3)
    F = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(k - 1) for j in range(n)])[:, ::-1]; uv = np.stack([np.repeat(t, n), np.tile(np.array([0, .25, .5, .75, 1, .5]), k)], 1); return P, F, uv
