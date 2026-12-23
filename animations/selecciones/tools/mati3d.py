"""Mati 3D estilo JoJo, paso 2: ropa, pelo, barba, gafas, chanclas y empaquetado en assets/mati3d.pack y assets/mati3d-cara.webp.
Diseño propio: no parte de ningún personaje oficial ni de ninguna foto. Cuerpo: mati3d_cuerpo.py (MakeHuman, CC0).
uso: python mati3d.py <base.npz de MakeHuman> <targets.npz de MakeHuman 1.3.2> <carpeta de trabajo> [cara]      (con «cara» solo rehace la textura)
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mati3d_cuerpo import *
from pack import write_pack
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

class Mati:
    def __init__(s, c):
        s.V, s.G, s.Wt, s.names, s.B = c['V'], c['G'], c['W'], c['names'], c['bind']; s.J = {n: s.B[i, :3, 3] for i, n in enumerate(s.names)}; s.Fb = s.G['body']; s.L = []
        s.us = np.unique(s.Fb); s.N = normales(s.V, s.Fb); s.A = vecinos(s.Fb, len(s.V)); s.ce = s.J['Head'].copy()
    def w(s, **k): v = np.zeros(len(s.names)); [v.__setitem__(s.names.index(a.replace('_', ' ')), b) for a, b in k.items()]; return v / v.sum()
    def suave(s, X, n, us=None):
        X = X.copy()
        for _ in range(n): X[s.us] = (s.A @ X)[s.us]
        return X
    def pon(s, *p): s.L += p

    # ---- piel ----
    def campo_ropa(s, P, W):    # >0 dentro de la camiseta
        J = s.J; x, y, z = P.T; f = np.full(len(P), 9.); ib = lambda b: s.names.index(b); hem = 1.225 + .030 * np.abs(((np.arctan2(x, z) * 7 / TAU * 2) % 2) - 1) - .02 * sm(.05, -.05, z); f = np.minimum(f, y - hem)
        for S in 'LR':
            a, b = J[f'{S} UpperArm'], J[f'{S} Forearm']; d = nrm(b - a); t = (P - a) @ d / np.linalg.norm(b - a); r = np.linalg.norm(P - a - np.outer((P - a) @ d, d), axis=1); br = (np.sign(x) == np.sign(a[0])) & (t > .0) & (np.abs(x) > .20); ang = np.arctan2((P - a) @ np.array([0, 0, 1.]), (P - a) @ np.cross(d, [0, 0, 1.])); f = np.where(br, np.minimum(f, (.50 - t + .055 * (np.abs(((ang * 6 / TAU * 2) % 2) - 1) - .5)) * .3), f)
        cu = np.hypot(x / 1.12, z - J['Neck'][2] + .012) - .083 - .5 * np.maximum(0, 1.66 - y); f = np.minimum(f, np.where(y > 1.60, cu, 9)); v = np.abs(x) - .105 * (y - 1.445) / .20; f = np.where((z > .02) & (y > 1.44), np.minimum(f, v), f); return f
    def cuerpo(s):
        V, F = s.V, s.Fb; D = V - s.suave(V, 5); cur = (D * s.N).sum(1); esc = np.percentile(np.abs(cur[s.us]), 92); tin = np.clip(-cur / esc, 0, 1)
        P, G, W = compacta(V, F, s.Wt); u = np.unique(F); p = Pieza(P, G, W, PIEL, 1., tinta=tin[u]); p.uv = s.uv_cara(P); f = s.campo_ropa(P, W); y = P[:, 1]; tapa = np.where((y < 1.13) & (y > .16) & (np.abs(P[:, 0]) < .36), -1., np.minimum(1., .035 - f)); s.pon(p.corta(tapa))
    def uv_cara(s, P):          # la cabeza se desenrolla alrededor del eje vertical: u por ángulo (±115°), v por altura
        a = np.arctan2(P[:, 0], P[:, 2] - s.zc); u = .5 + a / np.radians(230); v = (s.y1 - P[:, 1]) / (s.y1 - s.y0); fuera = (P[:, 1] < s.y0) | (np.abs(P[:, 0]) > .19); u[fuera] = -1; v[fuera] = -1; return np.stack([u, v], 1)
    zc, y0, y1 = .05, 1.66, 1.97

    # ---- ropa ----
    def camiseta(s):
        V = s.V; S = s.suave(V, 3); X = V * .45 + S * .55 + s.N * .011; m = (np.abs(V[:, 0]) < .60) & (V[:, 1] > 1.12) & (V[:, 1] < 1.74); F = s.Fb[m[s.Fb].all(1)]; D = V - s.suave(V, 6); cur = (D * s.N).sum(1); tin = np.clip(-cur / np.percentile(np.abs(cur[s.us]), 95), 0, 1)
        P, G, W = compacta(X, F, s.Wt); u = np.unique(F); p = Pieza(P, G, W, NEGRO, 1.1, tinta=tin[u]); p.uv = np.stack([P[:, 0], P[:, 1]], 1); s.pon(p.corta(s.campo_ropa(V[u], W)))
    def pantalon(s):
        V = s.V; m = (V[:, 1] < 1.16) & (V[:, 1] > .035) & (np.abs(V[:, 0]) < .40); F = s.Fb[m[s.Fb].all(1)]; P, G, W = compacta(V, F, s.Wt); P, G, W = sub_quad(P, G, W); 
        for _ in range(1): P, G, W = sub_quad(P, G, W)
        x, y, z = P.T.copy(); k = np.where(x < 0, -1., 1.); T, C, Ft = s.J['L Thigh'], s.J['L Calf'], s.J['L Foot']; h = np.clip((y - Ft[1]) / (T[1] - Ft[1]), 0, 1.2); cx = np.interp(y, [Ft[1], C[1], T[1]], [Ft[0], C[0], T[0] + .004]); cz = np.interp(y, [Ft[1], C[1], .95, T[1]], [Ft[2] + .018, C[2] + .006, .012, -.004])
        dx, dz = x * k - cx, z - cz; r = np.maximum(np.hypot(dx, dz), 1e-4); a = np.arctan2(dz, dx); w = sm(1.06, .90, y); R = np.interp(y, [.05, .13, .22, .40, .60, .80, .95], [.092, .105, .138, .160, .158, .160, .158])
        pl = .012 * np.sin(a * 5 + y * 9 + k * .8) + .007 * np.sin(a * 9 - y * 14 + k) ; caida = .010 * sm(.42, .2, y) * np.sin(y * 62 + 1.4 * np.sin(a * 2 + k)); rod = .007 * np.exp(-((y - C[1]) / .07) ** 2) * np.sin(y * 75 + a * 2); R = R + (pl * sm(1.05, .8, y) + caida + rod) * w
        rr = r + (np.maximum(R, r + .010) - r) * w + .020 * (1 - w); X = np.stack([np.maximum(cx + dx / r * rr, .0025) * k, y, cz + dz / r * rr], 1); X[:, 2] -= .02 * w * sm(.95, .85, y) * 0
        p = Pieza(X, G, W, BLANCO, 1.1); N = normales(X, G); lap = X - vecinos(G, len(X)) @ (vecinos(G, len(X)) @ X); c = (lap * N).sum(1); p.i = np.clip(-c / np.percentile(np.abs(c), 96), 0, 1); s.pon(p.corta(np.minimum(y - .085, 1.150 - y)))
    def cintura(s, y, n=72):    # contorno del pantalón a una altura
        p = s.L[-1]; q = p.P[np.abs(p.P[:, 1] - y) < .02]; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); h = np.linspace(-np.pi, np.pi, n, endpoint=False); R = np.array([r[np.abs((a - k + np.pi) % TAU - np.pi) < .16].max() for k in h]); R = (np.roll(R, 1) + R * 2 + np.roll(R, -1)) / 4; return h, R
    def cinturones(s):
        W = s.w(Pelvis=.7, Spine=.3); h, R = s.cintura(1.125)
        for fase, dy, zona, al in ((.0, .0, NEGRO, .021), (1, -.012, ORO, .012)):
            y = np.full(len(h), 1.128 + dy) + (.0 if not fase else -.040 * np.cos(h - .9) - .022); C = np.stack([np.sin(h) * (R + .010 + .006 * fase), y, np.cos(h) * (R + .010 + .006 * fase)], 1); P, F = tubo(C, np.tile([.007, al], (len(h), 1)), 8, True, (0, 0, 1)); s.pon(Pieza(P, F, W, zona, .8))
        # hebilla: una aleta de tiburón sobre un disco de oro
        z = np.interp(0, h, R) + .020; a = np.arange(28) / 28 * TAU; c = np.array([0, 1.118, z])
        def chapa(pts, z0, z1, zona): n = len(pts); P = np.concatenate([np.c_[pts, np.full(n, z0)], np.c_[pts * .90, np.full(n, z1)], [[0, 0, z1]]]) + c; q = 2 * n; F = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [[n + i, n + (i + 1) % n, q, q] for i in range(n)]; s.pon(Pieza(P, F, W, zona, .7))
        chapa(np.c_[np.cos(a), np.sin(a) * .86] * .050, -.012, .010, ORO); al = np.array([[-.030, -.018], [.030, -.018], [.021, -.006], [.013, .010], [.012, .030], [.002, .024], [-.012, .012], [-.022, -.004]]); chapa(al, .008, .016, NEGRO)
    def chanclas(s):
        V = s.V; F = s.Fb; y = V[:, 1]
        for S, k in (('L', 1), ('R', -1)):
            q = V[s.us]; q = q[(q[:, 0] * k > .05) & (q[:, 1] < .035)][:, [0, 2]]; from_ = q.mean(0); a = np.linspace(0, TAU, 40, endpoint=False); D = np.c_[np.cos(a), np.sin(a)]; R = ((q - from_) @ D.T).max(0); sop = np.array([from_ + d * r for d, r in zip(D, R)])
            from scipy.spatial import ConvexHull; H = q[ConvexHull(q).vertices]; H = np.r_[H, H[:1]]; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(H, axis=0), axis=1))]; u = np.linspace(0, t[-1], 41)[:-1]; H = np.c_[np.interp(u, t, H[:, 0]), np.interp(u, t, H[:, 1])]
            for _ in range(2): H = (np.roll(H, 1, 0) + 2 * H + np.roll(H, -1, 0)) / 4
            c = H.mean(0); H = c + (H - c) * (1 + .009 / np.linalg.norm(H - c, axis=1, keepdims=True)); n = len(H); an = [(-.026, .965), (-.022, 1.), (-.013, 1.), (-.012, .985), (-.003, 1.), (.002, .985)]; P = np.concatenate([np.c_[(c + (H - c) * e)[:, 0], np.full(n, h), (c + (H - c) * e)[:, 1]] for h, e in an] + [[[c[0], .001, c[1]], [c[0], -.026, c[1]]]])
            G = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(len(an) - 1) for i in range(n)]; e = (len(an) - 1) * n; m = len(P); G += [[e + i, e + (i + 1) % n, m - 2, m - 2] for i in range(n)] + [[(i + 1) % n, i, m - 1, m - 1] for i in range(n)]
            z = P[:, 2]; to = s.J[f'{S} Toe0'][2]; w = sm(to - .02, to + .03, z)[:, None]; W = s.w(**{f'{S}_Foot': 1}) * (1 - w) + s.w(**{f'{S}_Toe0': 1}) * w; zo = np.where((P[:, 1] < -.0125), GOMA, ORO); zo[P[:, 1] > -.004] = GOMA; G = np.array(G)
            pz = Pieza(P, G, W, zo, .9); vol = np.einsum('ij,ij->i', pz.P[pz.F[:, 0]] - P.mean(0), np.cross(pz.P[pz.F[:, 1]], pz.P[pz.F[:, 2]])).sum(); pz.F = pz.F if np.einsum('ij,ij->', pz.P[pz.F[:, 0]] - P.mean(0), np.cross(pz.P[pz.F[:, 1]] - pz.P[pz.F[:, 0]], pz.P[pz.F[:, 2]] - pz.P[pz.F[:, 0]])) > 0 else pz.F[:, ::-1]; s.pon(pz)
            # tiras: del primer hueco entre dedos a los lados del empeine, pegadas a la piel
            q = V[s.us]; q = q[(q[:, 0] * k > .05) & (q[:, 1] < .14)]; zp = q[:, 2].max(); cx = np.abs(from_[0]); ini = np.array([k * (cx - .012), 0, zp - .062])
            def sobre(x, z): d = np.hypot(q[:, 0] - x, q[:, 2] - z); i = np.argsort(d)[:14]; return q[i, 1].max()
            for lado in (1, -1):
                C = []; fin = np.array([k * (cx + lado * .047), .004, to - .055])
                for u in np.linspace(0, 1, 14): x, z = (1 - u) * ini[0] + u * fin[0] + k * lado * .016 * np.sin(np.pi * u), (1 - u) * ini[2] + u * fin[2]; h = sobre(x, z) + .005; C.append([x, h * (1 - sm(.80, 1, u)) + .003 * sm(.80, 1, u), z])
                C = np.array(C); C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4; C[0, 1] = .002; P, G = tubo(C, np.tile([.0045, .0085], (14, 1)), 8, False, (0, 1, 0)); w = sm(to - .02, to + .03, P[:, 2])[:, None]; s.pon(Pieza(P, G, s.w(**{f'{S}_Foot': 1}) * (1 - w) + s.w(**{f'{S}_Toe0': 1}) * w, GOMA, .7))
    def cuello(s):              # cuello alto abierto, forro morado y canto de oro
        W = s.w(Spine2=.85, Neck=.15); n = 45; a = np.linspace(-np.pi * .80, np.pi * .80, n) + np.pi; f = np.abs(np.linspace(-1, 1, n)); base = s.J['Neck'] + [0, -.035, -.012]; an = [0, .35, .7, 1.]; cap = []
        for h in an: r = .112 + .082 * h ** 1.3 + .012 * f; H = .118 - .045 * f ** 3 + .050 * f ** 8; y = base[1] + h * H - .085 * f ** 2 * (1 - .55 * h); x, z = np.sin(a) * r * 1.10 * (1 + .10 * f ** 4 * h), np.cos(a) * r * (1 + .15 * f ** 4); cap.append(np.stack([x + base[0], y, z + base[2]], 1))
        P = np.concatenate(cap); F = np.array([[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(3) for i in range(n - 1)]); dentro = P + nrm(np.c_[base[0] - P[:, 0], 0 * P[:, 0], base[2] - P[:, 2]]) * .007
        s.pon(Pieza(P, F, W, NEGRO, 1.1), Pieza(dentro, F[:, ::-1], W, FORRO, .0)); bor = np.concatenate([cap[0][:1], cap[1][:1], cap[2][:1], cap[3], cap[2][-1:], cap[1][-1:], cap[0][-1:]]); T, G = tubo(bor, .0062, 7); s.pon(Pieza(T, G, W, ORO, .7))
        for k in (1, -1):       # insignias
            for j, e in enumerate((.86, .72)): i = int((n - 1) * (e if k > 0 else 1 - e)); c = (cap[2][i] + cap[1][i]) / 2; o = nrm((c - base) * [1, 0, 1]); h = np.arange(10) / 10 * TAU; u = np.cross([0, 1, 0], o); rr = np.where(np.arange(10) % 2, .0075, .018); an_ = np.array([c + o * .004 + (u * np.cos(q) + np.array([0, 1, 0]) * np.sin(q)) * r_ for q, r_ in zip(h, rr)]); P = np.concatenate([an_, [c + o * .013]]); G = np.array([[i_, (i_ + 1) % 10, 10] for i_ in range(10)]); s.pon(Pieza(P, G, W, ORO, .6))
    def adornos(s):             # cadena con colmillo, pulseras y cadena del cinturón
        W = s.w(Spine2=1); t = np.linspace(-1, 1, 30); S = s.V[s.us]; m = S[(S[:, 2] > 0) & (np.abs(S[:, 0]) < .2) & (S[:, 1] > 1.35) & (S[:, 1] < 1.72)]
        def pecho(x, y): d = np.hypot(m[:, 0] - x, m[:, 1] - y); i = np.argsort(d)[:5]; return (m[i, 2] / (d[i] + .004)).sum() / (1 / (d[i] + .004)).sum()
        C = np.array([[.088 * k, 1.665 - .165 * (1 - k * k) ** .75, 0] for k in t]); C[:, 2] = [pecho(x, y) + .010 for x, y, _ in C]; C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4; b = np.abs(np.sin(np.linspace(0, 15 * np.pi, 120))); C2 = np.stack([np.interp(np.linspace(0, 1, 120), np.linspace(0, 1, 30), C[:, j]) for j in range(3)], 1); P, F = tubo(C2, .0024 + .0030 * b, 6); s.pon(Pieza(P, F, W, ORO, .5))
        c = C[15] + [0, -.004, .004]; cu = np.array([c + [.006 * np.sin(u * 2.4), -.052 * u, .004 * np.sin(u * 3)] for u in np.linspace(0, 1, 9)]); P, F = tubo(cu, .0095 * (1 - np.linspace(0, 1, 9) ** 1.6) + .0004, 8); s.pon(Pieza(P, F, W, BLANCO, .6))
        for S_, k0 in (('R', (.70, .80)), ('L', (.74,))):
            a, b = s.J[f'{S_} Forearm'], s.J[f'{S_} Hand']; d = nrm(b - a); e = nrm(np.cross(d, [0, 0, 1])); g = np.cross(d, e); q = s.V[s.us]; tq = (q - a) @ d / np.linalg.norm(b - a); lado = np.linalg.norm(q - a, axis=1) < .40
            for k in k0: z = q[lado & (np.abs(tq - k) < .05)]; o = a + (b - a) * k; c = z.mean(0); c = c + d * ((o - c) @ d); r = np.linalg.norm((z - c) - np.outer((z - c) @ d, d), axis=1); h = np.arange(26) / 26 * TAU; ang = np.arctan2((z - c) @ g, (z - c) @ e); R = np.array([r[np.abs((ang - v + np.pi) % TAU - np.pi) < .5].max() for v in h]) + .006; C = c + e * (np.cos(h) * R)[:, None] + g * (np.sin(h) * R)[:, None]; P, F = tubo(C, .0062, 7, True, tuple(d)); s.pon(Pieza(P, F, s.w(**{f'{S_}_Forearm': .55, f'{S_}_Hand': .45}) if k > .9 else s.w(**{f'{S_}_Forearm': 1}), ORO, .7))
    # ---- cabeza ----
    def cabeza(s):
        H = s.w(Head=1); V = s.V; ojos = {}
        for S, g in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')): F = s.G[g]; P, G, _ = compacta(V, F, s.Wt); ojos[S] = P.mean(0); p = Pieza(P, G, H, OJO, 0); p.uv = s.uv_cara(P); s.pon(p)
        s.ojos = ojos; print('ojos', ojos)
        s.pelo(H); s.barba(H); s.perilla(H); s.gafas(H)
    def craneo(s):
        q = s.V[s.us]; q = q[(q[:, 1] > s.ojos['L'][1] + .02) & (np.abs(q[:, 0]) < .12) ]; A = np.c_[q ** 2, 2 * q[:, 1:], np.ones(len(q))]; c = np.linalg.lstsq(A[:, :], np.ones(len(q)) * 1., rcond=None)[0]
        lo, hi = q.min(0), q.max(0); cen = np.array([0, s.ojos['L'][1] + .012, (lo[2] + hi[2]) / 2]); sem = np.array([hi[0], hi[1] - cen[1], (hi[2] - lo[2]) / 2]); return cen, sem
    def pelo(s, H):
        cen, sem = s.craneo(); print('cráneo', cen, sem); rg = np.random.default_rng(7); V = s.V
        # casquete
        m = (V[:, 1] > 1.70); F = s.Fb[m[s.Fb].all(1)]; P, G, W = compacta(V + s.N * .007, F, s.Wt); f = s.campo_pelo(P, cen); p = Pieza(P, G, H, PELO, .5, uv=np.c_[np.full(len(P), .1), np.full(len(P), .5)]); s.pon(p.corta(f))
        # mechones: curvas a mano. Los de arriba suben y se van hacia atrás; los de los lados caen y se abren en punta hacia fuera
        def curva(Q, k=18): Q = np.array(Q, float); Q = np.concatenate([[2 * Q[0] - Q[1]], Q, [2 * Q[-1] - Q[-2]]]); t = np.linspace(0, len(Q) - 3 - 1e-9, k); i = t.astype(int); u = (t - i)[:, None]; a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]; return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
        E = lambda az, el, k=1.: cen + np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)]) * sem * k
        def lanza(Q, an, gr, raiz=.45):
            C = curva(Q); k = len(C); t = np.linspace(0, 1, k); O = nrm((C - cen) / sem ** 2); pr = np.minimum(1, raiz + t / .22 * (1 - raiz)) * np.clip((1 - t) / .62, 0, 1) ** .85 + .002; P, G, uv = mechon(C, an * pr, gr * np.minimum(1, t / .15 + .4) * np.clip((1 - t) / .7, 0, 1) ** .75 + .0006, O); q = Pieza(P, G, H, PELO, .9); q.uv = uv; s.pon(q)
        r = lambda e: rg.normal() * e
        for i, az in enumerate(np.linspace(-1.0, 1.0, 11)):       # flequillo levantado
            e = .74 - .20 * az * az; al = 1.17 + .10 * (1 - az * az) + .05 * (i % 2); lanza([E(az, e, 1.0), E(az * .95, e + .30, al), E(az * .9, 1.45, al + .02) + [0, 0, -.01], E(np.pi - az * .8, 1.0 + r(.06), 1.22), E(np.pi - az * .8, .55 + r(.1), 1.38) + [.02 * np.sign(az), .012 * (i % 3), -.02]], .024, .019)
        for i, az in enumerate(np.linspace(-1.25, 1.25, 8)): lanza([E(az, .95, 1.03), E(az * 1.1, 1.35, 1.15), E(np.pi - az * .9, .95, 1.17), E(np.pi - az * .9, .35, 1.25), E(np.pi - az, -.05 + r(.1), 1.55 + r(.05)) + [0, .02, 0]], .027, .018)
        for S in (1, -1):       # melena de los lados
            for az, el, ab, cae, sube, an in ((1.18, .62, .030, .070, .018, .019), (1.42, .50, .052, .108, .030, .022), (1.62, .40, .074, .096, .050, .022), (1.85, .30, .060, .135, .030, .023), (2.10, .32, .082, .120, .055, .023), (2.35, .15, .058, .140, .022, .022), (2.60, .20, .066, .115, .050, .023), (2.90, .05, .040, .135, .020, .022), (1.95, .55, .100, .075, .048, .020), (2.50, .55, .095, .070, .040, .021), (1.30, .78, .060, .060, .030, .024), (1.60, .72, .085, .050, .035, .024), (1.95, .85, .090, .030, .030, .024)):
                a = S * (az + r(.07)); ab, cae = ab * (1 + r(.16)), cae * (1 + r(.12)); p = E(a, el, 1.02); o = nrm(np.array([np.sin(a) * 1.15, 0, np.cos(a) * .75 - .35])); lanza([p, E(a * 1.03, el - .28, 1.17), E(a * 1.05, el - .5, 1.15) + o * ab * .35 - [0, cae * .45, 0], E(a * 1.05, el - .5, 1.15) + o * ab * .8 - [0, cae * .78, 0], E(a * 1.05, el - .5, 1.15) + o * ab * 1.45 - [0, cae * .78 - sube, 0]], an, .014)
        for S, l in ((1, 1.), (-1, .7)): p = E(.16 * S, .80); lanza([p, p + [.012 * S, .022, .020], p + [.030 * S, .004, .034], p + [.040 * S, -.030 * l, .030], p + [.034 * S, -.058 * l, .026]], .0060, .0045)      # dos mechones sueltos en la frente
    def campo_pelo(s, P, cen):  # >0 donde nace el pelo: entradas, patilla y nuca
        a = np.abs(np.arctan2(P[:, 0], P[:, 2] - s.zc)); yo = s.ojos['L'][1]; lin = np.interp(a, [0, .35, .62, .85, 1.0, 1.25, 1.45, 1.7, 2.1, 3.2], [yo + .083, yo + .086, yo + .088, yo + .066, yo + .038, yo + .024, yo + .034, yo + .034, yo - .055, yo - .075]); return P[:, 1] - lin
    def barba(s, H):
        V = s.V; m = (V[:, 1] > 1.62) & (V[:, 2] > -.02); F = s.Fb[m[s.Fb].all(1)]; P, G, W = compacta(V + s.N * .0045, F, s.Wt); u = np.unique(F); s.boca = b = V[np.unique(s.G['joint-mouth'])].mean(0); print('boca', b); P0 = V[u]; f = s.campo_barba(P0); p = Pieza(P + s.N[u] * .007 * sm(0, .02, f)[:, None], G, W, PELO, .6, uv=np.c_[np.full(len(P), .15), np.full(len(P), .5)]); s.pon(p.corta(f))
    def campo_barba(s, P):      # en la cara desenrollada
        u, v = s.uv_cara(P).T; d = np.abs(u - .5); di = .010 * np.abs(((d * 34) % 2) - 1); sup = np.interp(d, [0, .012, .05, .075, .10, .14, .19, .235, .27, .30], [.592, .586, .588, .612, .655, .668, .625, .53, .40, .34]) - di; inf = np.interp(d, [0, .1, .2, .28, .34], [.845, .835, .81, .72, .60]); bo = (np.hypot(d / .078, (v - .651) / .033) - 1) * .04; oreja = (.305 - d) * .8
        f = np.minimum(np.minimum(v - sup, inf - v), np.minimum(bo, oreja)); f[u < 0] = -1; return f * .3
    def perilla(s, H):          # puntas de la barba bajo la mandíbula
        V = s.V[s.us]; uv = s.uv_cara(V)
        for i, d in enumerate(np.linspace(-.23, .23, 15)):
            q = V[(np.abs(uv[:, 0] - .5 - d) < .03) & (uv[:, 1] > .70) & (uv[:, 1] < .84)]; p = q[np.argmin(q[:, 1] - .55 * q[:, 2] * (np.abs(d) < .12))]; p = np.array([p[0], p[1], p[2]]); o = nrm(np.array([p[0], 0, p[2] - .05])); la = .027 * (1 - (abs(d) / .33) ** 1.4) * (1 if i % 2 else .78); C = np.array([p + [0, .030, 0] + o * .002, p + [0, .010, 0] + o * .010, p - [0, la * .5, 0] + o * .009, p - [0, la, 0] + o * .002]); t = np.linspace(0, 1, 9); C = np.stack([np.interp(t, np.linspace(0, 1, 4), C[:, j]) for j in range(3)], 1); C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4
            P, G, uv_ = mechon(C, .0135 * np.clip((1 - t) / .6, 0, 1) ** .9 + .0005, .009 * np.clip((1 - t) / .7, 0, 1) + .0005, np.tile(o, (9, 1))); z = Pieza(P, G, H, PELO, .8); z.uv = uv_; s.pon(z)
    def gafas(s, H):
        o = s.ojos['L']; V = s.V[s.us]; cara = V[(np.abs(V[:, 1] - o[1]) < .02) & (np.abs(V[:, 0]) < .07)]; z = cara[:, 2].max() - .004; h = np.linspace(0, TAU, 40, endpoint=False); e = 3.2; sx, sy = .0265, .0150; c = np.sign(np.cos(h)) * np.abs(np.cos(h)) ** (2 / e) * sx; d = np.sign(np.sin(h)) * np.abs(np.sin(h)) ** (2 / e) * sy
        zf = lambda x: z + .010 - 3.4 * np.maximum(0, np.abs(x) - .012) ** 2 * 2.2
        for k in (1, -1):
            x = k * (o[0] + .002) + c; y = o[1] - .001 + d - .08 * (np.abs(x) - o[0]) * 0; C = np.c_[x, y, zf(x)]; P, F = tubo(C, .0014, 6, True); s.pon(Pieza(P, F, H, GOMA, .45)); n = len(C); P = np.concatenate([C, [C.mean(0) + [0, 0, .001]]]); F = np.array([[i, (i + 1) % n, n] for i in range(n)]); pz = Pieza(P, F, H, LENTE, 0); pz.uv = np.c_[(P[:, 0] - k * o[0]) / sx * .5 + .5, (P[:, 1] - o[1]) / sy * .5 + .5]; s.lentes = getattr(s, 'lentes', []) + [pz]
            xe = k * (o[0] + .002 + sx); C = np.array([[xe, o[1] + .004, zf(xe)], [k * .083, o[1] + .006, z - .045], [k * .088, o[1] + .004, z - .095]]); C = np.stack([np.interp(np.linspace(0, 2, 9), range(3), C[:, j]) for j in range(3)], 1); P, F = tubo(C, .0015, 6); s.pon(Pieza(P, F, H, GOMA, .45))
        xi = o[0] + .002 - sx; t = np.linspace(-1, 1, 9); C = np.c_[t * xi, o[1] + .003 + .004 * (1 - t * t), np.full(9, zf(xi)) + .001]; P, F = tubo(C, .0015, 6); s.pon(Pieza(P, F, H, GOMA, .45))

    # ---- a la caja ----
    def junta(s, L):
        P, N, F, W, z, t, i, uv = [], [], [], [], [], [], [], []; n = 0
        for p in L:
            u, inv = np.unique(np.round(p.P, 5), axis=0, return_inverse=True); inv = inv.ravel(); M = np.zeros((len(u), 3)); a = p.P[p.F]; c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); [np.add.at(M, inv[p.F[:, j]], c) for j in range(3)]; P.append(p.P); N.append(nrm(M)[inv]); F.append(p.F + n); W.append(p.W); z.append(p.z); t.append(p.t); i.append(p.i); uv.append(p.uv); n += len(p.P)
        P, N, F, W, z, t, i, uv = map(np.concatenate, (P, N, F, W, z, t, i, uv)); ok = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) > 1e-9; F = F[ok]; return P, N, F, W, z, t, i, uv
    def ao(s, P, N, F, n=40, d=.35):
        import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector as Ve
        T = BVHTree.FromPolygons(P.tolist(), F.tolist()); g = (1 + 5 ** .5) / 2; i = np.arange(n) + .5; D = np.stack([np.cos(TAU * i / g) * np.sqrt(1 - (1 - i / n) ** 2 + 0), np.sin(TAU * i / g) * np.sqrt(1 - (1 - i / n) ** 2), 1 - i / n], 1); u, inv = np.unique(np.round(np.c_[P, N], 3), axis=0, return_inverse=True); inv = inv.ravel(); A = np.zeros(len(u))
        for k in range(len(u)):
            nn = nrm(u[k, 3:]); a = nrm(np.cross(nn, [0, 1, 0] if abs(nn[1]) < .9 else [1, 0, 0])); b = np.cross(nn, a); o = Ve(u[k, :3] + nn * .003); q = D @ np.stack([a, b, nn]); h = 0
            for v in q: r = T.ray_cast(o, Ve(v), d); h += 0 if r[0] is None else 1 - r[3] / d
            A[k] = 1 - h / n
        return A[inv]
    def malla(s, L, ao=True):
        P, N, F, W, z, t, i, uv = s.junta(L); a = s.ao(P, N, F) if ao else np.ones(len(P)); jo = np.argsort(-W, 1)[:, :4]; we = np.take_along_axis(W, jo, 1); col = np.stack([z * 16, a * 255, i * 255, np.clip(t, 0, 1.25) * 200], 1).clip(0, 255).astype(np.uint8); return dict(position=P + [0, .026, 0], normal=N, nq=127, uv=np.round(uv, 4), color=col, joints=jo, weights=we, index=F)

def cara(N=1024, k=4):          # la tinta de la cara, dibujada a mano sobre la cabeza desenrollada. Alfa: cuánto cubre; rojo: 1 tinta, 0 tono de sombra
    from PIL import Image, ImageDraw
    M = N * k; tin, som = Image.new('L', (M, M), 0), Image.new('L', (M, M), 0); dt, ds = ImageDraw.Draw(tin), ImageDraw.Draw(som)
    def spl(Q, n=40): Q = np.array(Q, float); Q = np.concatenate([[2 * Q[0] - Q[1]], Q, [2 * Q[-1] - Q[-2]]]); t = np.linspace(0, len(Q) - 3 - 1e-9, n); i = t.astype(int); u = (t - i)[:, None]; a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]; return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
    def trazo(Q, an, d=dt, lados=(1, -1), v=255):      # Q: puntos (distancia al centro, v); an: grosor en cada punto
        for S in lados: C = spl([(.5 + S * x, y) for x, y in Q]); w = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(an)), an)[:, None] / 2; T = nrm(np.gradient(C, axis=0)); n = np.c_[-T[:, 1], T[:, 0]]; d.polygon([tuple(p) for p in np.concatenate([C + n * w, (C - n * w)[::-1]]) * M], fill=v)
    def area(Q, d=ds, lados=(1, -1), v=255):
        for S in lados: d.polygon([tuple(p) for p in np.array([(.5 + S * x, y) for x, y in Q]) * M], fill=v)
    # cuencas hundidas y párpados
    area([(.022, .372), (.05, .352), (.10, .345), (.145, .362), (.128, .392), (.112, .385), (.082, .376), (.054, .394), (.034, .408)]); trazo([(.046, .407), (.056, .392), (.082, .379), (.106, .386), (.120, .396), (.140, .392)], [.003, .009, .012, .012, .008, 0]); trazo([(.052, .408), (.080, .413), (.108, .403)], [.001, .003, .002])
    trazo([(.044, .418), (.064, .432), (.094, .430)], [.001, .0045, .0]); trazo([(.056, .444), (.078, .449), (.100, .443)], [0, .0028, 0])
    for S in (1, -1):           # iris con su brillo
        c = np.array([.5 + S * .080, .3955]); r = .0128; dt.ellipse([*((c - [r, r * 1.16]) * M), *((c + [r, r * 1.16]) * M)], fill=255); c2 = c + [-.004, -.002]; r = .0038; dt.ellipse([*((c2 - r) * M), *((c2 + r) * M)], fill=0)
    # cejas: dos hachazos
    area([(.018, .372), (.030, .352), (.075, .322), (.118, .312), (.160, .338), (.120, .330), (.080, .345), (.040, .371), (.026, .384)], dt)
    trazo([(.008, .330), (.011, .350), (.007, .372)], [0, .005, .001]); trazo([(.0, .300), (.040, .292), (.080, .297)], [.001, .0028, 0]); trazo([(.0, .272), (.030, .267), (.062, .270)], [.001, .0022, 0])
    # nariz: un lado en sombra, aletas y orificios
    area([(.012, .385), (.024, .400), (.026, .480), (.046, .535), (.040, .558), (.018, .545), (.013, .480)], ds, (1,)); trazo([(.020, .385), (.017, .43), (.021, .50), (.018, .535)], [.001, .004, .005, .001], lados=(1,)); trazo([(.034, .522), (.046, .538), (.042, .558), (.030, .556)], [.001, .005, .005, 0]); area([(.008, .562), (.018, .550), (.033, .554), (.024, .565)], dt); trazo([(-.010, .568), (.0, .573), (.010, .568)], [0, .004, 0], lados=(1,))
    # surcos de la mejilla y pómulo rayado
    trazo([(.052, .530), (.074, .570), (.090, .625)], [0, .006, .001]); area([(.112, .470), (.180, .425), (.215, .450), (.190, .545), (.150, .600), (.128, .560)], ds)
    for i in range(8): u = i / 7; trazo([(.108 + .085 * u, .485 - .055 * u), (.118 + .080 * u, .525 - .035 * u), (.118 + .070 * u, .575 - .050 * u)], [0, .0042, 0])
    # labios gruesos: línea, sombra de arriba y rayas de abajo
    area([(.0, .626), (.014, .621), (.040, .630), (.064, .648), (.030, .642), (.0, .643)], ds); trazo([(-.070, .652), (-.058, .648), (-.028, .640), (.0, .644), (.028, .640), (.058, .648), (.070, .652)], [.002, .010, .0055, .007, .0055, .010, .002], lados=(1,)); trazo([(-.042, .676), (.0, .682), (.042, .676)], [0, .008, 0], lados=(1,)); trazo([(0, .620), (.016, .617), (.050, .632)], [.002, .003, 0])
    trazo([(-.030, .668), (.0, .672), (.030, .668)], [0, .003, 0], lados=(1,))
    t, q = (np.asarray(i.resize((N, N), Image.LANCZOS), float) / 255 for i in (tin, som)); a = np.maximum(t, q); r = np.where(a > 0, t / np.maximum(a, 1e-6), 0); r = np.where(t > .02, np.maximum(r, 0), 0); A = np.dstack([r, r, r, a]); Image.fromarray((A * 255).round().astype(np.uint8), 'RGBA').save(f'{ASSETS}/mati3d-cara.webp', lossless=True, exact=True); print('cara', os.path.getsize(f'{ASSETS}/mati3d-cara.webp'))

if __name__ == '__main__':
    mhb, mht, tr = sys.argv[1:4]; ca = f'{tr}/cuerpo.npy'
    if not os.path.exists(ca): np.save(ca, construye(mhb, mht), allow_pickle=True)
    cara()
    if 'cara' in sys.argv[4:]: sys.exit()
    c = np.load(ca, allow_pickle=True).item(); s = Mati(c); s.cuerpo(); s.camiseta(); s.pantalon(); s.cinturones(); s.chanclas(); s.cuello(); s.adornos(); s.cabeza()
    B = s.B.copy(); B[:, 1, 3] += .026; m = {'mati': s.malla(s.L), 'lentes': s.malla(s.lentes, False)}; write_pack(f'{ASSETS}/mati3d.pack', m, dict(names=s.names, bind=B), {}, dict(ojos=(s.ojos['L'] + [0, .026, 0]).tolist(), boca=(s.boca + [0, .026, 0]).tolist()))
