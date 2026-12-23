"""Barro: esculpir con distancias. Cada bola, cápsula o caja trae su color, su material, su hueso y el largo de su lana; al fundirse, todo eso se funde con ella."""
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

V = lambda *a: np.array(a, np.float32)
norma = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
hex3 = lambda h: V(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def giro(ex=0, ey=0, ez=0):
    x, y, z = np.radians([ex, ey, ez]); c, s = np.cos, np.sin
    X = np.array([[1, 0, 0], [0, c(x), -s(x)], [0, s(x), c(x)]]); Y = np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]]); Z = np.array([[c(z), -s(z), 0], [s(z), c(z), 0], [0, 0, 1]])
    return (Y @ X @ Z).astype(np.float32)

# ---------- formas: P (n,3) -> distancia ----------
def bola(c, r, R=None):      # elipsoide
    c, r = V(*c), V(*(r if hasattr(r, '__len__') else (r, r, r)))
    def f(P):
        q = P - c
        if R is not None: q = q @ R
        a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / (r * r), axis=1); return a * (a - 1) / np.maximum(b, 1e-6)
    f.caja = (c - r.max(), c + r.max()); return f

def cono(a, b, ra, rb=None):      # cápsula con un radio en cada punta
    a, b = V(*a), V(*b); rb = ra if rb is None else rb
    def f(P):
        ab = b - a; h = np.clip((P - a) @ ab / (ab @ ab), 0, 1); return np.linalg.norm(P - a - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)
    m = max(ra, rb); f.caja = (np.minimum(a, b) - m, np.maximum(a, b) + m); return f

def caja(c, r, red, R=None):
    c, r = V(*c), V(*r)
    def f(P):
        q = P - c
        if R is not None: q = q @ R
        q = np.abs(q) - r + red; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - red
    m = np.linalg.norm(r); f.caja = (c - m, c + m); return f

def aro(c, R0, r, R=None, sy=1.):      # toro alrededor del eje Z propio
    c = V(*c)
    def f(P):
        q = P - c
        if R is not None: q = q @ R
        return np.hypot(np.hypot(q[:, 0], q[:, 1] * sy) - R0, q[:, 2]) - r
    m = (R0 + r) * max(1, 1 / sy); f.caja = (c - m, c + m); return f

class Trozo:
    def __init__(s, f, color, hueso, mat=1, largo=0., k=.03, eje=None):
        s.f, s.color, s.hueso, s.mat, s.largo, s.k, s.eje = f, hex3(color) if isinstance(color, str) else color, hueso, mat, largo, k, eje

def funde(ts, P):      # mínimo suave, uno tras otro
    d = ts[0].f(P)
    for t in ts[1:]:
        e = t.f(P); h = np.clip(.5 + .5 * (d - e) / t.k, 0, 1); d = d + (e - d) * h - t.k * h * (1 - h)
    return d

class Malla: pass

def esculpe(ts, paso, tris, huesos, vacia=(), arruga=None, pinta=None, ata=None, borde=.012, blando=.03, campo=None, limites=None, aire=.03):
    """ts: trozos que se suman; vacia: [(forma, k)] que se restan; arruga(P) desplaza; pinta(P, N, M) retoca color y largo; ata(P, W) retoca huesos"""
    def F(P):
        d = campo(P) if campo else funde(ts, P)
        for f, k in vacia:
            e = -f(P); h = np.clip(.5 - .5 * (d - e) / k, 0, 1); d = d + (e - d) * h + k * h * (1 - h)
        return d + (arruga(P) if arruga else 0)
    lo = np.min([t.f.caja[0] for t in ts], 0) - aire if limites is None else V(*limites[0]); hi = np.max([t.f.caja[1] for t in ts], 0) + aire if limites is None else V(*limites[1])
    n = np.ceil((hi - lo) / paso).astype(int) + 1; ej = [lo[i] + np.arange(n[i]) * paso for i in range(3)]
    G = np.empty(n, np.float32)
    YZ = np.stack(np.meshgrid(ej[1], ej[2], indexing='ij'), -1).reshape(-1, 2).astype(np.float32); X = 24
    for i in range(0, n[0], X):
        x = ej[0][i:i + X]; P = np.empty((len(x) * len(YZ), 3), np.float32); P[:, 0] = np.repeat(x, len(YZ)); P[:, 1:] = np.tile(YZ, (len(x), 1)); G[i:i + X] = F(P).reshape(len(x), n[1], n[2])
    v, t, _, _ = marching_cubes(G, 0, spacing=(paso,) * 3); v = (v + lo).astype(np.float32); t = t[:, ::-1].astype(np.int32)
    if len(t) > tris: v, t = fast_simplification.simplify(v, t, target_reduction=1 - tris / len(t), agg=4)
    v = v.astype(np.float32)
    g = lambda P, e=paso * .6: np.stack([F(P + V(*(e * (j == i) for j in range(3)))) - F(P - V(*(e * (j == i) for j in range(3)))) for i in range(3)], 1) / (2 * e)
    for _ in range(2): N = g(v); v -= norma(N) * np.clip(F(v)[:, None], -paso, paso) * .8      # pegar los vértices a la forma
    N = norma(g(v)); a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    if np.mean(np.sum(np.cross(b - a, c - a) * N[t[:, 0]], 1)) < 0: t = t[:, ::-1]
    D = np.stack([q.f(v) for q in ts], 1); D -= D.min(1, keepdims=True)
    mez = lambda k: (lambda w: w / w.sum(1, keepdims=True))(np.exp(-D / k))
    wc, wb = mez(borde), mez(blando); M = Malla(); M.p, M.t, M.n = v, t.astype(np.uint32), N
    M.color = wc @ np.stack([q.color for q in ts]); M.largo = wc @ np.array([q.largo for q in ts], np.float32); M.mat = np.array([q.mat for q in ts])[D.argmin(1)]
    M.W = np.zeros((len(v), len(huesos)), np.float32)
    for i, q in enumerate(ts): M.W[:, huesos.index(q.hueso)] += wb[:, i]
    if ata: ata(v, M.W, huesos); M.W /= M.W.sum(1, keepdims=True)
    M.q = v.copy(); cual = D.argmin(1)      # coordenadas propias para el tejido: a lo largo del eje del trozo en z
    for i, q in enumerate(ts):
        if q.eje is not None:
            a, b = V(*q.eje[0]), V(*q.eje[1]); z = norma(b - a); x = norma(np.cross(z, V(0, 0, 1) if abs(z[2]) < .8 else V(1, 0, 0))); y = np.cross(z, x); s = cual == i; r = v[s] - a; M.q[s] = np.stack([r @ x, r @ y, r @ z], 1)
    M.peina = V(0, -.7, -.7) * np.ones_like(v); M.ao = np.ones(len(v), np.float32)
    M.F = F
    if pinta: pinta(v, N, M)
    return M

def oclusion(ms, F, alc=.25, n=14, semilla=3):
    """Cuánto cielo ve cada vértice: se camina por unas cuantas direcciones y se mira si hay algo cerca."""
    r = np.random.default_rng(semilla); d = norma(r.normal(size=(n, 3))).astype(np.float32)
    for M in ms:
        a = np.zeros(len(M.p), np.float32)
        for x in d:
            s = np.where((M.n @ x)[:, None] < 0, -x, x); m = np.ones(len(M.p), np.float32)
            for l in (.12, .35, 1.): m = np.minimum(m, np.clip(F(M.p + M.n * .01 + s * alc * l) / (alc * l * .55), 0, 1))
            a += m
        M.ao = M.ao * (.25 + .75 * a / n)
