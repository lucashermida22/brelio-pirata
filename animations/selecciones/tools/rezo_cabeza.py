"""Cara, pelo, blusa, botones y zapatos de sagrada/rezo.js, hechos sobre el cuerpo en reposo (de pie). Los llama sagrada_rezo.py."""
import numpy as np
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt
from scipy.spatial import cKDTree
from rezo_piel import pinta, ruido, ss, linea, nrm
EJE = np.array([0., 1.15, .070]); ALTO = .40      # cilindro alrededor de la cabeza: u da la vuelta, v baja
def uvcara(P): an = np.arctan2(P[..., 0], P[..., 2] - EJE[2]); an = np.where(an - an[..., :1] > np.pi, an - 2 * np.pi, np.where(an - an[..., :1] < -np.pi, an + 2 * np.pi, an)); return np.stack([an / (2 * np.pi) + .5, 1 - (P[..., 1] - EJE[1]) / ALTO], -1)
def linpelo(an):      # altura de la línea del pelo según el ángulo (0 = nariz)
    return np.interp(abs(an), [0, .45, .75, .98, 1.12, 1.45, 1.75, 2.1, 2.6, 3.15], [1.493, 1.490, 1.474, 1.452, 1.425, 1.432, 1.446, 1.405, 1.385, 1.380])
def cara(V, F, n=1024):
    N = np.zeros_like(V); g = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); [np.add.at(N, F[:, k], g) for k in range(4)]; N = nrm(N); uv = uvcara(V[F]); fuera = (V[F][..., 2].mean(1) > .02) | (abs(V[F][..., 0]).mean(1) > .02) | True; T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); U = np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]]); r = np.linalg.norm((V[T].mean(1) - EJE)[:, [0, 2]], axis=1); o_ = np.argsort(r); T, U = T[o_], U[o_]      # lo de fuera pinta encima de lo de dentro (boca, oídos)
    o, m = pinta(T.astype(np.int64), U.astype(np.float64), np.concatenate([V, N], 1).astype(np.float64), n); ix = distance_transform_edt(m == 0, return_distances=False, return_indices=True); o = o[ix[0], ix[1]]; P, Nn = o[..., :3], nrm(o[..., 3:]); rng = np.random.default_rng(5); R1, R2, R3, R4 = [ruido(rng, t)(P) - .5 for t in (.014, .005, .0022, .035)]
    x, y, z = abs(P[..., 0]), P[..., 1], P[..., 2]; an = np.arctan2(P[..., 0], z - EJE[2]); fr = ss(.10, .13, z); h = np.zeros(x.shape, np.float32); C = np.ones(x.shape + (3,), np.float32) * np.array([.745, .575, .490]); mez = lambda C, col, w: C + (np.array(col) - C) * np.clip(w, 0, 1)[..., None]; C *= (1 + .16 * R4 + .14 * R1 + .10 * R2)[..., None]
    el = lambda cx, cy, a, b: ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2
    C = mez(C, (.76, .43, .37), .42 * np.exp(-el(.040, 1.396, .017, .014)) * fr + .45 * np.exp(-el(0, 1.396, .012, .010)) * fr); C = mez(C, (.55, .37, .35), .45 * np.exp(-el(.030, 1.414, .015, .006) ** 1) * fr + .30 * np.exp(-el(.029, 1.432, .015, .007)) * fr); hondo = np.zeros_like(h)
    def surco(pts, prof, ancho, k=1.):      # arruga por una línea (x, y) en cada lado de la cara
        nonlocal h, hondo; p = np.array(pts, float); t = np.linspace(0, len(p) - 1, 200); q = np.stack([np.interp(t, range(len(p)), p[:, j]) for j in (0, 1)], 1); q = gf(q, (12, 0), mode='nearest'); s = np.sin(np.linspace(.02, .98, 200) * np.pi) ** .5; d, i = cKDTree(q).query(np.stack([x + .0010 * R1, y + .0016 * R1 + .0006 * R2], -1).reshape(-1, 2)); w = (np.exp(-(d / ancho) ** 2) * s[i]).reshape(h.shape) * fr; h -= prof * w; hondo += w * k
    surco([(.016, 1.392), (.022, 1.382), (.027, 1.368), (.029, 1.352)], .0011, .0016, .7); surco([(.022, 1.356), (.025, 1.345), (.024, 1.336)], .0007, .0013, .6); surco([(.014, 1.419), (.024, 1.4105), (.037, 1.411), (.044, 1.416)], .0007, .0012, .5); surco([(.018, 1.415), (.028, 1.4055), (.040, 1.406)], .0004, .0010, .3)
    for k in range(5): surco([(.043, 1.428 + .002 * (k - 2)), (.050, 1.428 + .0052 * (k - 2)), (.057, 1.427 + .0085 * (k - 2.1))], .00045, .0008, .45)
    for k in range(5): surco([(0, 1.458 + .0072 * k), (.018, 1.460 + .0072 * k + .0012 * (k % 2)), (.040, 1.456 + .0066 * k)], .00042, .0011, .35)
    for k in (0, 1): surco([(.0035 + .003 * k, 1.436), (.0045 + .003 * k, 1.450)], .0005, .0009, .4)
    for k in range(7): surco([(.0022 + .0030 * k, 1.3685), (.0024 + .0033 * k, 1.376)], .00030, .0006, .35); surco([(.0022 + .0030 * k, 1.349), (.0024 + .0032 * k, 1.342)], .00022, .0006, .22)
    for k in range(4): w = linea(y + .10 * (z - .12) + .004 * R1, 1.300 - .017 * k, .0009) * ss(1.335, 1.32, y); h -= .0006 * w; hondo += .4 * w      # cuello
    ojo = linea(y, 1.4215 + 2.2 * (x - .029) ** 2 * 8 + .0002 * R2, .00075) * ss(.0165, .012, abs(x - .0295)) * fr; C = mez(C, (.20, .13, .11), .85 * ojo); h -= .0004 * ojo
    lab = ss(1.15, .8, np.where(y > 1.3605, el(0, 1.3605, .0215, .0058 + .0012 * np.cos(np.minimum(x / .0065, 1) * np.pi)), el(0, 1.3605, .0205, .0085))) * fr; C = mez(C, (.61, .335, .30), .62 * lab); C = mez(C, (.30, .15, .13), .7 * linea(y, 1.3608, .0008) * ss(.0225, .018, x) * fr)
    ce = np.zeros_like(h)      # cejas claras, pelo a pelo
    for _ in range(190):
        t = rng.random(); x0 = .0105 + .034 * t; y0 = 1.4405 + .0075 * np.sin(min(t * 1.25, 1) * np.pi * .62) - .0045 * max(t - .62, 0) / .38 + rng.normal(0, .0014) * (1 - .55 * t); g_ = 1.05 - 1.15 * t + rng.normal(0, .18); l = rng.uniform(.004, .0075); dx, dy = x - x0, y - y0; a = dx * np.cos(g_) + dy * np.sin(g_); b = -dx * np.sin(g_) + dy * np.cos(g_); ce = np.maximum(ce, np.exp(-(b / .00016) ** 2) * (a > 0) * (a < l) * rng.uniform(.4, 1))
    ce *= fr; C = mez(C, (.52, .47, .43), .85 * ce); h += .00012 * ce
    idx = np.argwhere((m > 0) & (y > 1.33) & (y < 1.49)); man = np.zeros_like(h)
    for _ in range(46): j, i = idx[rng.integers(len(idx))]; r = rng.choice([.0009, .0016, .0028, .0042], p=[.45, .3, .18, .07]); man = np.maximum(man, ss(1.3, .6, np.linalg.norm(P - P[j, i], axis=-1) / r + R2) * rng.uniform(.25, .7))
    C = mez(C, (.50, .335, .245), .6 * man * (1 - lab)); C = mez(C, (.50, .29, .235), .40 * np.clip(hondo, 0, 1)); h += .00006 * R3 + .00010 * R2; cu = ss(-.006, .008, y - linpelo(an) + .006 * R1); C = mez(C, (.47, .44, .405), .9 * cu); C *= (1 - .25 * cu * (np.abs(np.sin(an * 170 + 9 * R1))))[..., None]; return np.clip(C, 0, 1), h, P
def pelo(c, A, V, F, n=318):
    """tiras de pelo cano peinadas hacia atrás hasta un moño bajo. A: árbol de la cabeza en reposo. Devuelve posición, normal, uv, color, índices"""
    rng = np.random.default_rng(11); B = np.array([0, 1.443, -.030]); pos, nor, uv, col, idx = [], [], [], [], []; T = V[F[:, [0, 1, 2]]]; T = np.concatenate([T, V[F[:, [0, 2, 3]]]]); ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
    def tira(q, nn, ancho, colu, tono, a0=.9, v0=0., v1=.69):
        k = len(q); base = len(pos); tg = nrm(np.gradient(q, axis=0)); s = nrm(np.cross(tg, nn)); u0, u1 = (colu + .06) / 8, (colu + .94) / 8
        for i in range(k):
            t = i / (k - 1); an_ = ancho * (1 - .35 * t * t)
            for l, u in ((-1, u0), (1, u1)): pos.append(q[i] + s[i] * an_ * .5 * l); nor.append(nrm(nn[i] + s[i] * l * .18)); uv.append((u, v0 + (v1 - v0) * t)); col.append((t * 255, 0, tono * 255, a0 * 255))
            if i: b = base + 2 * i; idx.extend([(b - 2, b - 1, b), (b - 1, b + 1, b)])
    def camino(p, fin, k, alza):
        t = np.linspace(0, 1, k)[:, None]; q = p * (1 - t) + fin * t; nn = np.zeros_like(q)
        for i in range(k):
            r, m_, _, d = A.find_nearest(q[i].tolist(), .2); r, m_ = np.array(r), np.array(m_); s = (q[i] - r) @ m_; al = alza * np.sin(np.pi * min(t[i, 0] * 1.05 + .08, 1)) ** .7 + .0015; f = ss(.80, 1., t[i, 0]); q[i] = r + m_ * al if f <= 0 else (r + m_ * al) * (1 - f) + (fin if s > 0 else r + m_ * al) * f; nn[i] = nrm(m_ * (1 - f) + nrm(q[i] - B) * f)
        return q, nn
    k = 0
    while k < n:
        t = rng.choice(len(T), p=ar / ar.sum()); a, b = rng.random(2); a, b = (a, b) if a + b < 1 else (1 - a, 1 - b); p = T[t, 0] + a * (T[t, 1] - T[t, 0]) + b * (T[t, 2] - T[t, 0]); an = np.arctan2(p[0], p[2] - EJE[2]); d = p[1] - linpelo(an)
        if d < 0 or p[1] > 1.6 or (d > .02 and rng.random() < .45): continue
        r, m_, *_ = A.find_nearest(p.tolist(), .02)
        dirb = nrm(np.array([p[0] * .9, (p[1] - 1.44) * .55, .0]) + [1e-4, 0, 0]) * .024; fin = B + dirb + np.array([0, 0, .010]); q, nn = camino(p, fin, 7, rng.uniform(.004, .0125)); tira(q, nn, .0125 * rng.uniform(.8, 1.25), rng.integers(1, 5) if d > .008 else rng.integers(3, 6), rng.uniform(.48, .80), .62 + .38 * min(d / .02, 1)); k += 1
    for _ in range(26):      # pelillos sueltos en la frente, las sienes y la nuca
        an = rng.choice([-1, 1]) * rng.uniform(.1, 3.1); y = linpelo(an) + .004; o = EJE + [0, y - EJE[1], 0]; dd = np.array([np.sin(an), 0, np.cos(an)]); r = A.ray_cast((o + dd * .3).tolist(), (-dd).tolist()); 
        if r[0] is None: continue
        p = np.array(r[0]); L = rng.uniform(.03, .055); g_ = np.linspace(0, 1, 6)[:, None]; at = nrm(np.array([dd[0] * .2, .15 if abs(an) < 1 else -.4, -1.])); q = p + at * L * g_ + dd * (.001 + .010 * np.sin(g_ * 2.4)); 
        for i in range(6): w = A.find_nearest(q[i].tolist(), .2); s = (q[i] - np.array(w[0])) @ np.array(w[1]); q[i] += np.array(w[1]) * max(.0025 - s, 0)
        tira(q, np.repeat(dd[None], 6, 0), .010, rng.integers(5, 8), rng.uniform(.6, 1.), 1.)
    for j in range(64):      # moño: vueltas alrededor de un eje algo inclinado
        an0 = rng.random() * 6.283; la = rng.uniform(-1, 1); t = np.linspace(0, 1, 7) * rng.uniform(1.5, 2.3) + an0; ra = .029 * np.sqrt(1 - (.75 * la) ** 2) + rng.uniform(-.001, .003); q = np.stack([np.cos(t) * ra * 1.12, np.sin(t) * ra, np.full(7, la * .0165) + .003 * np.sin(t * 2 + j)], 1) @ np.array([[1, 0, 0], [0, .97, -.24], [0, .24, .97]]) + B; tira(q, nrm(q - B + [0, 0, 1e-4]), .0135, rng.integers(0, 4), rng.uniform(.45, .8), .60 + .4 * (.5 + .5 * np.sin(t[3]) * 1.))
    i = np.array(idx); return np.array(pos), np.array(nor), np.array(uv), np.array(col), i, B
def bola(B, rx, ry, rz, n=14, m=9): t, f = np.meshgrid(np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(.12, np.pi - .12, m)); V = np.stack([np.cos(t) * np.sin(f) * rx, np.cos(f) * ry, np.sin(t) * np.sin(f) * rz], -1).reshape(-1, 3) + B; F = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(m - 1) for i in range(n)]; return V, np.array(F)
def cuello(A, n=56):
    """cuello de camisa: un aro que sube pegado al cuello, dobla y cae en dos puntas. Devuelve vértices y caras en reposo"""
    C0 = np.array([0, 1.262, .050]); an = np.linspace(.13, 2 * np.pi - .13, n); d = np.stack([np.sin(an), 0 * an, np.cos(an)], 1); f = np.exp(-(np.minimum(an, 2 * np.pi - an) - .13) / .30); sube = -.030 * np.cos(an); filas = []
    def radio(y): r = np.array([(lambda h: h[3] if h[0] is not None else .06)(A.ray_cast([0, C0[1] + y + s, C0[2] + .25 * (y + s)], q.tolist())) for s, q in zip(sube, d)]); return gf(np.minimum(r, .070), 2.0, mode='nearest')
    rb = radio(.022)
    for y, sale, cae_ in ((0, .003, 0), (.014, .004, 0), (.029, .0045, 0), (.0325, .0065, 0), (.031, .0095, 0), (.020, .0135, .3), (.006, .0185, .7), (-.004, .0225, 1)): yy = C0[1] + y + sube - cae_ * f * .020; filas.append(np.stack([0 * an, yy, C0[2] + .25 * (yy - C0[1])], 1) + d * (rb + sale + cae_ * f * .010)[:, None])
    for k in range(5, 8):      # la vuelta descansa sobre el cuerpo, no dentro
        for i in range(n): q, m_, _, _ = A.find_nearest(filas[k][i].tolist(), .2); s = (filas[k][i] - np.array(q)) @ np.array(m_); filas[k][i] += np.array(m_) * max(.0075 - s, 0)
        filas[k] = gf(filas[k], (1.2, 0), mode='nearest')
    per = filas
    V = np.concatenate(filas); F = np.array([[j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1] for j in range(len(per) - 1) for i in range(n - 1)]); return V, F
def boton(p, n, u, r=.0062):
    """botón de cuatro agujeros (los agujeros, en el sombreado): disco con canto redondeado"""
    n, u = nrm(n), nrm(u - n * (nrm(n) @ u)); v = np.cross(n, u); V, N, UV, k = [], [], [], 18; per = [(0, .0021, 0), (.62, .0021, 0), (.74, .0030, .1), (.90, .0030, .5), (1., .0020, 1.2), (1., .0002, 1.57)]
    for a, z, g in per:
        for i in range(k): t = 2 * np.pi * i / k; d = u * np.cos(t) + v * np.sin(t); V.append(p + d * a * r + n * z); N.append(n * np.cos(g) + d * np.sin(g)); UV.append((a * np.cos(t), a * np.sin(t)))
    I = [t for j in range(len(per) - 1) for i in range(k) for t in ((j * k + i, (j + 1) * k + i, (j + 1) * k + (i + 1) % k), (j * k + i, (j + 1) * k + (i + 1) % k, j * k + (i + 1) % k))]; return np.array(V), np.array(N), np.array(UV), np.array(I)
