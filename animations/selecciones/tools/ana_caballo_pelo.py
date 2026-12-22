"""Caballo de Jaime I, cabeza y pelo (lo usa ana_caballo_pack.py): quita la crin tallada de la estatua, cierra y suaviza el cuello,
pone globos oculares con párpados y peina una crin de tiras de pelo que cae sobre el cuello con el caballo parado."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import ana_caballo as C
from ana_jinete_tela import normales
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

def islas(P, F):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]]); return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(P),) * 2), directed=False)[1]
def suelda(P, paso=2e3): u, i = np.unique(np.round(P * paso).astype(int), axis=0, return_inverse=True); return i.ravel()
def suaves(P, F, corte=.3):                                   # normales soldadas en las costuras de uv
    N = normales(P, F); g = suelda(P); o = np.argsort(g, kind='stable'); lim = np.flatnonzero(np.diff(g[o])) + 1; S = N.copy()
    for q in np.split(o, lim):
        if len(q) > 1: a = N[q]; S[q] = nrm(((a @ a.T) > corte).astype(float) @ a)
    return S
def pesa(k, w, q, nb):                                        # mezcla de pesos: q = [(índices, peso)]
    W = np.zeros((len(q[0][0]), nb))
    for i, p in q:
        for j in range(4): np.add.at(W, (np.arange(len(i)), k[i, j]), w[i, j] * p)
    K = np.argsort(-W, 1)[:, :4]; V = np.take_along_axis(W, K, 1); return K, V / V.sum(1, keepdims=True)

def sin_crin(P, F, uv, k, w):
    """devuelve la malla sin crin, con la cresta del cuello cerrada (marca 1 en lo nuevo), y la línea de la cresta de la cruz a la frente"""
    L = islas(P, F); fuera = [i for i in range(L.max() + 1) if (lambda c, m: (c[1] > 2.73 and c[2] < .0) or c[1] > 3.08 or (c[1] > 2.9 and c[2] > .6 and c[0] > .24) or (c[1] > 3.0 and c[0] > .4) or (m.sum() > 500 and P[m][:, 2].min() < -.3 and c[1] > 2.4))(P[L == i].mean(0), L == i)]
    F = F[~np.isin(L[F[:, 0]], fuera)]; g = suelda(P); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); a = np.sort(g[e], 1); _, i, n = np.unique(a, axis=0, return_index=True, return_counts=True); b = e[i[n == 1]]; b = b[(P[b][:, :, 1].min(1) > 2.15) & (P[b][:, :, 1].max(1) < 3.1)]
    sig = {g[x]: (g[y], x) for x, y in b}; com = connected_components(coo_matrix((np.ones(len(b)), (g[b[:, 0]], g[b[:, 1]])), (g.max() + 1,) * 2), directed=False)[1]; mayor = np.bincount(com[g[b[:, 0]]]).argmax(); s0 = next(x for x in sig if com[x] == mayor); vuelta = []; s = s0
    while True:
        s, v = sig[s][0], sig[s][1]; vuelta.append(v)
        if s == s0 or len(vuelta) > 500: break
    vuelta = np.array(vuelta); Q = P[vuelta]; print('cresta: %d puntos' % len(vuelta), 'islas fuera', fuera)
    ab = Q[:, 1].argmin(); de = (Q[:, 2] + 0 * Q[:, 1]).argmax(); vuelta = np.roll(vuelta, -ab); de = (de - ab) % len(vuelta); A, B = vuelta[:de + 1], np.concatenate([vuelta[de:], vuelta[:1]])[::-1]
    # escalera entre los dos bordes, con dos filas intermedias abombadas; cada borde conserva sus vértices
    def corre(I): p = P[I]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; return s / s[-1]
    sa, sb = corre(A), corre(B); T = np.unique(np.concatenate([sa, sb])); T = T[np.r_[True, np.diff(T) > 1e-6]]
    def en(I, s): j = np.clip(np.searchsorted(s, T, 'right') - 1, 0, len(I) - 2); f = (T - s[j]) / np.maximum(s[j + 1] - s[j], 1e-9); return I[j], I[j + 1], f
    a0, a1, fa = en(A, sa); b0, b1, fb = en(B, sb); PA = P[a0] * (1 - fa)[:, None] + P[a1] * fa[:, None]; PB = P[b0] * (1 - fb)[:, None] + P[b1] * fb[:, None]; N = suaves(P, F); NA = nrm(N[a0] + N[a1]); NB = nrm(N[b0] + N[b1]); an = np.linalg.norm(PA - PB, axis=1)
    filas = [PA, *[PA * (1 - x) + PB * x + nrm(NA * (1 - x) + NB * x) * (an * .30)[:, None] for x in (.33, .67)], PB]; f = np.array([0, .33, .67, 1]); V = np.stack(filas, 1); m, o = len(T), len(P)
    q = [(np.repeat(i, 4), (p[:, None] * z[None]).ravel()) for i, p, z in ((a0, 1 - fa, 1 - f), (a1, fa, 1 - f), (b0, 1 - fb, f), (b1, fb, f))]; k2, w2 = pesa(k, w, q, len(C.N)); I = o + np.arange(m * 4).reshape(m, 4)
    t = np.concatenate([np.stack([I[:-1, c], I[1:, c], I[1:, c + 1]], 1) for c in range(3)] + [np.stack([I[:-1, c], I[1:, c + 1], I[:-1, c + 1]], 1) for c in range(3)]); V = V.reshape(-1, 3)
    if (nrm(np.cross(V[t[:, 1] - o] - V[t[:, 0] - o], V[t[:, 2] - o] - V[t[:, 0] - o])) * np.repeat(nrm(NA + NB)[:-1], 1, 0)[np.tile(np.arange(m - 1), 6)]).sum(1).mean() < 0: t = t[:, ::-1]
    ar = np.linalg.norm(np.cross(V[t[:, 1] - o] - V[t[:, 0] - o], V[t[:, 2] - o] - V[t[:, 0] - o]), axis=1); t = t[ar > 1e-9]
    P2 = np.concatenate([P, V]); uv2 = np.concatenate([uv, .5 + .02 * V[:, [2, 1]]]); mar = np.concatenate([np.zeros(o), np.ones(m * 4)]); F2 = np.concatenate([F, t]); u, iv = np.unique(F2, return_inverse=True); cres = (filas[1] + filas[2]) / 2
    return P2[u], iv.reshape(-1, 3), uv2[u], np.concatenate([k, k2])[u], np.concatenate([w, w2])[u], mar[u], cres

def suaviza(P, F, uv, k, w, mar, zona):
    """parte en cuatro los triángulos de la zona siguiendo la curvatura (triángulos de Nagata); en el borde de la zona los puntos nuevos quedan en la recta para que no haya grietas"""
    N = suaves(P, F); g = suelda(P); dentro = zona[F].all(1); Fz = F[dentro]; ed = np.sort(np.concatenate([Fz[:, [0, 1]], Fz[:, [1, 2]], Fz[:, [2, 0]]]), 1); u, iv = np.unique(ed, axis=0, return_inverse=True); iv = iv.ravel(); Ff = F[~dentro]; gf = np.sort(g[np.concatenate([Ff[:, [0, 1]], Ff[:, [1, 2]], Ff[:, [2, 0]]])], 1); M = g.max() + 1; borde = np.isin(np.sort(g[u], 1) @ [M, 1], gf @ [M, 1])
    a, b = u.T; d = P[b] - P[a]; na, nb = N[a], N[b]; h = .5 * (P[a] + P[b]); cur = -(nb * ((d * nb).sum(1))[:, None] - na * ((d * na).sum(1))[:, None]) / 8; cur[borde] = 0; l = np.linalg.norm(cur, axis=1, keepdims=True); cur *= np.minimum(1, .12 * np.linalg.norm(d, axis=1, keepdims=True) / np.maximum(l, 1e-9)); V = h + cur
    un = np.ones(len(a)) * .5; k2, w2 = pesa(k, w, [(a, un), (b, un)], len(C.N)); m = len(Fz); x, y, z = [len(P) + iv[i * m:(i + 1) * m] for i in range(3)]; A, B, D = Fz.T
    F2 = np.concatenate([Ff, np.stack([A, x, z], 1), np.stack([x, B, y], 1), np.stack([z, y, D], 1), np.stack([x, y, z], 1)]); return np.concatenate([P, V]), F2, np.concatenate([uv, (uv[a] + uv[b]) / 2]), np.concatenate([k, k2]), np.concatenate([w, w2]), np.concatenate([mar, (mar[a] + mar[b]) / 2])

def arbol(P, F): return BVHTree.FromPolygons([Vector(p) for p in P], F.tolist())
def ojos(P, F, k, w, centros, m, f, up, R=.0235):
    """globo y párpados: anillos que salen del globo con forma de almendra y se funden con la piel. Devuelve malla con marca 0 piel, 1 globo"""
    T = arbol(P, F); N = suaves(P, F); sal = []; V, I, G, NN = [], [], [], []; o = 0; IXc = C.IX['Cabeza']
    for c in centros:
        p, n, fi, _ = T.find_nearest(Vector(c)); p = np.array(p); lado = np.sign((c - np.mean(centros, 0)) @ m); n = nrm(N[F[fi]].mean(0) * .5 + m * lado * .9 + up * .15); z = n; x = nrm(f - z * (f @ z)); y = nrm(np.cross(z, x)); y *= np.sign(y @ up); O = p - z * (R * .62); sal.append(np.r_[O, z])
        nu, nv = 22, 9; a, b = np.meshgrid(np.linspace(0, 2 * np.pi, nu + 1), np.linspace(0, 1.75, nv + 1)); q = np.sin(b)[..., None] * (np.cos(a)[..., None] * x + np.sin(a)[..., None] * y) + np.cos(b)[..., None] * z; cor = 1 + .05 * np.exp(-(b / .42) ** 4)[..., None]; V.append((O + q * R * cor).reshape(-1, 3)); NN.append(q.reshape(-1, 3)); G.append(np.ones((nv + 1) * (nu + 1))); J = o + np.arange((nv + 1) * (nu + 1)).reshape(nv + 1, nu + 1); I.append(np.stack([J[:-1, :-1], J[1:, :-1], J[1:, 1:], J[:-1, :-1], J[1:, 1:], J[:-1, 1:]], -1).reshape(-1, 3)); o += J.size
        # párpados: borde libre sobre el globo, canto, pliegue y piel
        nu = 36; t = np.linspace(0, 2 * np.pi, nu, endpoint=False); cx, sy = np.cos(t), np.sin(t); al = np.where(sy > 0, .60, .42) * abs(sy) ** 1.15 * np.sign(sy) - .10 * cx; an = 1.02 * cx; filas = []
        for (rr, ex) in ((1.015, 1.), (1.10, 1.03), (1.16, 1.16), (1.12, 1.34)):
            q = np.stack([np.sin(an * ex), np.sin(al * ex)], 1); zz = np.sqrt(np.maximum(1 - (q ** 2).sum(1), .02)); filas.append(O + R * rr * (q[:, :1] * x + q[:, 1:] * y + zz[:, None] * z))
        for e, alt in ((1.75, .0012), (2.15, -.0006)):
            q = np.stack([np.sin(1.02) * cx * e, np.where(sy > 0, .62, .48) * sy * e - .09 * cx], 1); lej = O + R * (q[:, :1] * x + q[:, 1:] * y) + z * R; fila = []
            for v in lej: h = T.ray_cast(Vector(v + z * .03), Vector(-z)); h = h if h[0] is not None and h[3] < .075 else T.find_nearest(Vector(v - z * R * .4)); fila.append(np.array(h[0]) + np.array(z) * alt)
            filas.append(np.array(fila))
        S = np.array(filas); V.append(S.reshape(-1, 3)); G.append(np.zeros(S.shape[0] * nu)); J = o + np.arange(S.shape[0] * nu).reshape(-1, nu); K = np.roll(J, -1, 1); i = np.stack([J[:-1], J[1:], K[1:], J[:-1], K[1:], K[:-1]], -1).reshape(-1, 3); X = S.reshape(-1, 3); fn = np.cross(X[i[:, 1] - o] - X[i[:, 0] - o], X[i[:, 2] - o] - X[i[:, 0] - o])
        if (fn @ z).sum() < 0: i = i[:, ::-1]
        nn = normales(X, i - o); nn[-nu:] = np.array([N[F[T.find_nearest(Vector(v))[2]]].mean(0) for v in X[-nu:]]); NN.append(nrm(nn)); I.append(i); o += J.size
    V = np.concatenate(V); kk = np.zeros((len(V), 4), int); kk[:, 0] = IXc; ww = np.zeros((len(V), 4)); ww[:, 0] = 1; return dict(P=V, F=np.concatenate(I), N=np.concatenate(NN), marca=np.concatenate(G), k=kk, w=ww), np.array(sal)

def crin(P, F, k, w, cres, M0, rng, n=1350, seg=8):
    """tiras plantadas en la cresta y dejadas caer (con choque contra el cuello) en la pose M0; se guardan en reposo. uv2 = metros desde la raíz, sitio en la hebra"""
    Q = C.piel(P, k, w, M0); T, T0 = arbol(Q, F), arbol(P, F); NQ = suaves(Q, F); S = M0 @ np.linalg.inv(C.REPOSO)
    def cerca(p): h = T.find_nearest(Vector(p)); return np.array(h[0]), np.array(h[1]), h[2]
    def pesos_en(i, p): f = F[i]; d = 1 / (np.linalg.norm(Q[f] - p, axis=1) + .004); d /= d.sum(); W = np.zeros(len(C.N)); [np.add.at(W, k[f[j]], w[f[j]] * d[j]) for j in range(3)]; return W
    def posa(p): h = T0.find_nearest(Vector(p)); f = F[h[2]]; W = np.zeros(len(C.N)); [np.add.at(W, k[f[j]], w[f[j]] / 3) for j in range(3)]; A = np.einsum('b,bij->ij', W, S); return A[:3, :3] @ p + A[:3, 3]
    L = np.array([posa(p) for p in cres]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; print('cresta %.2f m' % s[-1]); s /= s[-1]; en = lambda u: np.array([np.interp(u, s, L[:, i]) for i in range(3)])
    cab = S[C.IX['Cabeza'], :3, :3]; cara = nrm(cab @ (C.J['morro'] - C.J['nuca'])); mech = 64; mu = np.sort(rng.uniform(.0, 1, mech)); fase, fre, amp, lar = rng.uniform(0, 6.3, mech), rng.uniform(1.1, 1.9, mech), rng.uniform(.010, .024, mech), rng.uniform(.82, 1.12, mech); lad = np.where(rng.random(mech) < .72, 1, -1); des = rng.normal(0, .10, mech); ton = rng.normal(0, .12, mech)
    V, NN, uv, uv2, col, K, Wt, I = [], [], [], [], [], [], [], []; o = 0
    for q in range(n):
        capa = rng.random(); u = rng.uniform(.0, 1.) * .88 if q % 9 else rng.uniform(.86, 1.); j = int(np.argmin(abs(mu - u + rng.normal(0, .006)))); fle = u > .86; p = en(u); e = nrm(en(min(1, u + .02)) - en(max(0, u - .02))); lat = np.cross(e, [0, 1, 0]); lat = nrm(lat); lat *= np.sign(lat[0]) or 1; sd = lad[j] if rng.random() < .96 else -lad[j]
        lg = (.30 + .32 * np.clip(u / .35, 0, 1)) * lar[j] * rng.uniform(.84, 1.04) if not fle else rng.uniform(.19, .30) * lar[j]; ab = np.array([0, -1., 0])
        d = nrm(np.array([0, .08 + .12 * min(capa, .8), 0]) + lat * sd * .9 + e * rng.normal(0, .07)) if not fle else nrm(cara * .9 + np.array([0, .18, 0]) + lat * (des[j] * 3.5 + rng.normal(0, .12))); cae = ab + (e * (des[j] - .10) if not fle else cara * .55 + lat * (des[j] + rng.normal(0, .05))); hol = .003 + .021 * capa ** 1.3; pt = [p + lat * rng.normal(0, .008)]; t = np.linspace(0, 1, seg + 1) ** 1.45; te = t; fino = 3
        for i in range(seg * fino):                           # se integra fino y se guarda más apretado en la raíz, donde dobla
            t = (i + 1) / (seg * fino); ds = lg / (seg * fino); d = nrm(d * (1 - .15 * min(1, .35 + t)) + cae * .21); x = pt[-1] + d * ds; c, nn, fi = cerca(x); dist = (x - c) @ nn
            if dist < hol * min(1, .4 + 2 * t): x = c + nn * hol * min(1, .4 + 2 * t); d = nrm(x - pt[-1]); x = pt[-1] + d * ds
            pt.append(x)
        pt = np.array(pt); t = te; pt = np.stack([np.interp(t, np.linspace(0, 1, len(pt)), pt[:, c]) for c in range(3)], 1); tg = nrm(np.gradient(pt, axis=0)); nn = np.array([cerca(x)[1] for x in pt]); nn[0] = nn[1]
        for _ in range(3): nn[1:-1] = nrm(nn[:-2] + nn[1:-1] * 2 + nn[2:])
        la = nrm(np.cross(tg, nn)); on = amp[j] * np.sin(6.283 * fre[j] * t * lg / .45 + fase[j] + rng.normal(0, .12)) * t ** .8; pt = pt + la * on[:, None] + nn * (np.cos(6.283 * fre[j] * t * lg / .45 + fase[j]) * .5 + .5)[:, None] * (amp[j] * .8 * t ** .8)[:, None]
        if not fle: hacia = en(mu[j]) - p; pt = pt + np.array([hacia[0], 0, hacia[2]]) * (.85 * t ** 1.1)[:, None]      # las tiras de un mechón se juntan hacia la punta
        g = rng.normal(0, .28) + .3 * np.sin(6.3 * t + fase[j]); ej = nrm(la * np.cos(g)[:, None] + nn * np.sin(g)[:, None]); an = rng.uniform(*((.036, .052) if capa < .30 else (.022, .034) if capa < .70 else (.015, .026))) * (.75 if fle else 1.) * (1 - .20 * t) * (.65 + .35 * np.minimum(1, t * 5)); tl = rng.integers(*((0, 2) if capa < .30 else (1, 5) if capa < .70 else (3, 7) if capa < .985 else (7, 8))); br = np.clip(.58 + ton[j] + rng.normal(0, .08), .15, 1)
        for i in range(seg + 1):
            c, _, fi = cerca(pt[i]); W = pesos_en(fi, c); W /= W.sum(); kk = np.argsort(-W)[:4]; ww = W[kk] / W[kk].sum(); A = np.einsum('b,bij->ij', ww, S[kk]); Ai = np.linalg.inv(A); Ri = Ai[:3, :3]
            for h in (-.5, .5):
                V.append(Ai[:3, :3] @ (pt[i] + ej[i] * an[i] * h) + Ai[:3, 3]); NN.append(nrm(Ri @ (nn[i] * .9 + ej[i] * h * .7 + [0, .15, 0]))); uv.append(((tl + .5 + h * .97) / 8, .698 * t[i] + .001)); uv2.append((t[i] * lg, t[i])); col.append((255 * (fase[j] / 6.3), 255 * (j / mech), br * 255, 255 * (.40 + .60 * capa ** .8) * (.60 + .40 * min(1, t[i] * 3)))); K.append(kk); Wt.append(ww)
        i = o + np.arange((seg + 1) * 2).reshape(-1, 2); I.append(np.concatenate([np.stack([i[:-1, 0], i[1:, 0], i[1:, 1]], 1), np.stack([i[:-1, 0], i[1:, 1], i[:-1, 1]], 1)])); o += (seg + 1) * 2
    M = S[C.IX['Cuello1'], :3, :3]; return dict(position=np.array(V), normal=np.array(NN), uv=np.round(np.array(uv) * 1024) / 1024, uv2=np.round(np.array(uv2) * 512) / 512, color=np.array(col).clip(0, 255).astype(int), joints=np.array(K), weights=np.array(Wt), index=np.concatenate(I)), (M.T @ [0, -1., 0]).tolist()
