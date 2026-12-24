"""Ropa simulada: se corta algo más grande que el cuerpo y se suelta mientras el cuerpo pasa de reposo a su postura.

Los pliegues salen de la simulación (puntos y muelles, XPBD) y se quedan en la malla; el movimiento de la escena la deforma después
con el esqueleto, desde esa misma postura, así que casi no hay que estirarla.
"""
import time
import numba
import numpy as np
from scipy.spatial import cKDTree
import bpy  # noqa: F401  (mathutils viene dentro)
from mathutils.bvhtree import BVHTree
from cuerpo import HUESOS, PADRE, compacta, copia_pesos, normales, nrm, sm, subdivide, vecinos
from pose import Pose, aplica, mezcla


def camino(c, final, n):
    """n+1 posturas intermedias entre el reposo y la final."""
    L = []
    for i in range(n + 1):
        k = sm(0, 1, i / n)
        p = Pose(c)
        p.pelvis = c['P']['Pelvis'] * (1 - k) + final.pelvis * k
        for b in HUESOS:
            a = PADRE[b]
            local = (final.giro(a).T if a else np.eye(3)) @ final.giro(b)
            p.R[b] = (p.giro(a) if a else np.eye(3)) @ mezcla(np.eye(3), local, k)
        L.append(p)
    return L


def aparta(X, V, F, d):
    """Empuja X fuera de la malla (V, F) hasta dejar d de hueco."""
    T = BVHTree.FromPolygons(V.tolist(), F.tolist())
    X = X.copy()
    for i, p in enumerate(X):
        q, n, _, _ = T.find_nearest(p.tolist())
        q, n = np.array(q), np.array(n)
        if (p - q) @ n < d:
            X[i] = q + n * d
    return X


def pieza(c, dentro, partes=2, hueco=.02, alisa=8, base='helper-tights'):
    """Trozo de la malla lisa que rodea el cuerpo, donde dentro(X) > 0, separado de la piel."""
    F, X = compacta(c['G'][base], c['V'])
    for _ in range(partes):
        F, X = subdivide(F, X)
    F, X = compacta(F[(dentro(X)[F] > 0).sum(1) >= 2], X)
    A = vecinos(F, len(X))
    N = normales(X, F)
    X = X + N * hueco
    k = F.shape[1]
    e = np.sort(np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)]), 1)
    u, ct = np.unique(e, axis=0, return_counts=True)
    fr = np.zeros(len(X), bool)
    fr[u[ct == 1]] = True
    for _ in range(alisa):
        Y = A @ X
        X[~fr] = Y[~fr]
    return X, F, fr


@numba.njit(cache=True, fastmath=True)
def _paso(X, V, w, E, L, K, PA, NA, PB, NB, I, B, P0, P1, G0, sub, dt, hueco, roce, freno, capas, F, presion, g0):
    """Un fotograma: XPBD con pasos pequeños (Macklin y otros, 2019), una vuelta por paso."""
    n = len(X)
    h = dt / sub
    for s in range(sub):
        k = (s + 1) / sub
        Y = X.copy()
        if presion > 0:                   # el traje de Lucas, hinchado: empuja cada cara hacia fuera
            for j in range(len(F)):
                a, b, e, g = F[j]
                p, q, r = X[e, 0] - X[a, 0], X[e, 1] - X[a, 1], X[e, 2] - X[a, 2]
                x, y, z = X[g, 0] - X[b, 0], X[g, 1] - X[b, 1], X[g, 2] - X[b, 2]
                fx, fy, fz = q * z - r * y, r * x - p * z, p * y - q * x
                for i in F[j]:
                    if w[i] > 0:
                        V[i, 0] += fx * presion * h; V[i, 1] += fy * presion * h; V[i, 2] += fz * presion * h
        for i in range(n):
            if w[i] > 0:
                V[i, 1] -= g0 * h
                for a in range(3):
                    V[i, a] *= freno
                    X[i, a] += V[i, a] * h
            if G0[i] > 0:                 # lo sujeto sigue al cuerpo
                q = 1. if w[i] == 0 else G0[i] * .5
                for a in range(3):
                    X[i, a] += q * (P0[i, a] * (1 - k) + P1[i, a] * k - X[i, a])
        for j in range(len(E)):
            a, b = E[j, 0], E[j, 1]
            s2 = w[a] + w[b]
            if s2 == 0:
                continue
            dx, dy, dz = X[a, 0] - X[b, 0], X[a, 1] - X[b, 1], X[a, 2] - X[b, 2]
            l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
            c = l - L[j]
            q = c / (s2 + K[j] / (h * h)) / l
            X[a, 0] -= w[a] * q * dx; X[a, 1] -= w[a] * q * dy; X[a, 2] -= w[a] * q * dz
            X[b, 0] += w[b] * q * dx; X[b, 1] += w[b] * q * dy; X[b, 2] += w[b] * q * dz
        for i in range(n):
            if w[i] == 0:
                continue
            p, m, u = np.zeros(3), np.zeros(3), np.zeros(3)
            for t in range(3):
                g, f = I[i, t], B[i, t]
                for a in range(3):
                    p[a] += f * (PA[g, a] * (1 - k) + PB[g, a] * k)
                    m[a] += f * (NA[g, a] * (1 - k) + NB[g, a] * k)
                    u[a] += f * (PB[g, a] - PA[g, a]) / sub
            l = np.sqrt(m[0] ** 2 + m[1] ** 2 + m[2] ** 2) + 1e-9
            d = ((X[i, 0] - p[0]) * m[0] + (X[i, 1] - p[1]) * m[1] + (X[i, 2] - p[2]) * m[2]) / l - hueco
            if d < 0 and d > -.08:
                for a in range(3):
                    X[i, a] -= d * m[a] / l
                e = np.zeros(3)
                r = 0.
                for a in range(3):
                    e[a] = X[i, a] - Y[i, a] - u[a]
                    r += e[a] * m[a] / l
                t2 = 0.
                for a in range(3):
                    e[a] -= r * m[a] / l
                    t2 += e[a] ** 2
                f = min(1., roce * -d / (np.sqrt(t2) + 1e-9) + .02)
                for a in range(3):
                    X[i, a] -= f * e[a]
        for j in range(len(capas)):       # dos vueltas de la misma tela: la de fuera se queda fuera
            i, o = capas[j, 0], capas[j, 1]
            g = I[o, 0]
            d = 0.
            for a in range(3):
                d += (X[i, a] - X[o, a]) * NB[g, a]
            if d < .005:
                for a in range(3):
                    X[i, a] += (.005 - d) * .5 * NB[g, a]
                    X[o, a] -= (.005 - d) * .5 * NB[g, a] * (w[o] > 0)
        for i in range(n):
            for a in range(3):
                V[i, a] = (X[i, a] - Y[i, a]) / h


def _muelles(F, R, blando, doble):
    """Aristas, diagonales y muelles de doblar de una malla de cuadriláteros, con su largo de corte y su blandura."""
    e = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)])
    o = np.concatenate([np.stack([F[:, (i + 3) % 4], F[:, (i + 2) % 4]], 1) for i in range(4)])
    e2 = np.sort(e, 1)
    g = e[:, 0] > e[:, 1]
    o[g] = o[g][:, ::-1]
    u, inv, ct = np.unique(e2, axis=0, return_inverse=True, return_counts=True)
    inv = inv.ravel()
    q = np.argsort(inv, kind='stable')
    ini = np.r_[0, np.cumsum(ct)[:-1]][ct == 2]
    dob = np.concatenate([np.stack([o[q[ini], k], o[q[ini + 1], k]], 1) for k in (0, 1)])
    dob = dob[dob[:, 0] != dob[:, 1]]
    diag = np.concatenate([F[:, [0, 2]], F[:, [1, 3]]])
    E = np.concatenate([u, diag, dob])
    K = np.r_[np.full(len(u), 1e-8), np.full(len(diag), blando), np.full(len(dob), doble)]
    d = lambda A, a, b: np.linalg.norm(A[a] - A[b], axis=1)
    L = d(R, E[:, 0], E[:, 1])
    m = np.random.default_rng(1).permutation(len(E))        # desordenados: que ningún lado tire antes que otro
    return E[m].astype(np.int64), L[m], K[m]


def simula(c, X, F, W, pasos, *, corte, pin=None, quieto=24, rigidez=1., blando=2e-6, hueco=.005, roce=.35,
           freno=.996, sub=24, choca='helper-tights', encima=None,
           capas=None, presion=0., gravedad=1.):
    """X: cómo empieza la prenda (en reposo); corte: su tamaño real; pin: 0..1, cuánto sigue al cuerpo (1 = clavado).
    pasos: lista de Pose, una por fotograma. encima: (puntos, normales) de otra prenda ya puesta, para la última postura.
    Devuelve la prenda ya caída sobre la última."""
    t0 = time.time()
    M = [p.matrices() for p in pasos]
    G = c['G'][choca] if isinstance(choca, str) else choca
    Fk, Vk, Wk = compacta(G, c['V'], c['W'])
    if len(Fk) < 6000:
        Fk, Vk, Wk = subdivide(Fk, Vk, Wk)
        A = vecinos(Fk, len(Vk))
        Vk = .4 * Vk + .6 * (A @ Vk)
    C = [aplica(c, Vk, Wk, m) for m in M]
    N = [normales(v, Fk) for v in C]
    g = np.zeros(len(X)) if pin is None else np.asarray(pin, float)
    G1 = [aplica(c, X, W, m) for m in M] if g.any() else [X] * len(M)
    E, L, K = _muelles(F, corte, blando, 2e-3 / rigidez * np.median(np.linalg.norm(X[F[:, 0]] - X[F[:, 1]], axis=1)) ** 2 * 40)
    Q, V, w = X.copy(), np.zeros_like(X), (g < .999).astype(float)
    n = len(M) - 1
    capas = np.zeros((0, 2), np.int64) if capas is None else np.asarray(capas, np.int64)
    for f in range(n + quieto):
        a, b = min(f, n), min(f + 1, n)
        d, i = cKDTree(np.concatenate([C[a], encima[0]]) if encima and a == n else C[a]).query(Q, 3)
        pa, pb, na, nb = C[a], C[b], N[a], N[b]
        if encima and a == n:
            pa = pb = np.concatenate([C[n], encima[0]])
            na = nb = np.concatenate([N[n], encima[1]])
        B = 1 / (d + 1e-4)
        B /= B.sum(1, keepdims=True)
        _paso(Q, V, w, E, L, K, pa, na, pb, nb, i, B, G1[a], G1[b], g, sub, 1 / 30, hueco, roce, freno if f < n + quieto - 8 else .97,
              capas, F.astype(np.int64), presion, 9.81 * gravedad)
    lejos = np.abs(Q - aplica(c, X, W, M[-1])).max()
    print(f'  tela: {len(X)} puntos, {time.time() - t0:.0f} s, se aparta {lejos:.2f} m', flush=True)
    assert np.isfinite(Q).all() and lejos < 1.2, 'la tela ha explotado'
    return Q


def repasa(Q, F, c, M, d=.003, veces=2):
    """Quita el ruido fino de la simulación y lo que aún toque la piel."""
    A = vecinos(F, len(Q))
    Q = .6 * Q + .4 * (A @ Q)
    for _ in range(veces):
        L = A @ Q - Q
        Q = Q + .5 * L
        Q = Q - .52 * (A @ Q - Q)
    Fk, Vk, Wk = compacta(c['G']['body'], c['V'], c['W'])
    return aparta(Q, aplica(c, Vk, Wk, M), Fk, d)
