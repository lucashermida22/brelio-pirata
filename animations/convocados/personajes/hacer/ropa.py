"""Las prendas: camisa y pantalón de Álvaro, bata de Alex. Cada función devuelve las piezas ya colocadas en su postura.

Una pieza es un dict: X (en la postura), F, W (pesos), uv (metros sobre la tela), mat (nombre del material) y, si la
tela tiene dos caras a la vista, doble.
"""
import numpy as np
from cuerpo import HUESOS, IX, bordes, compacta, copia_pesos, normales, nrm, sm, subdivide, tri, vecinos
from pose import aplica, devuelve
from tela import BVHTree, camino, pieza, repasa, simula

SIN_MANOS = ('Finger', 'Hand', 'Head', 'Toe')


def brazo_t(c, X, S):
    """(posición a lo largo del brazo: 0 hombro, 1 codo, 2 muñeca; distancia al eje)."""
    a, b, m = (c['P'][f'{n}_{S}'] for n in ('UpperArm', 'Forearm', 'Hand'))
    t1 = (X - a) @ (b - a) / ((b - a) @ (b - a))
    t2 = (X - b) @ (m - b) / ((m - b) @ (m - b))
    t = np.where(t2 > 0, 1 + t2, np.minimum(t1, 1))
    eje = np.where((t > 1)[:, None], b + (m - b) * np.clip(t - 1, 0, None)[:, None], a + (b - a) * t[:, None])
    return t, eje


def corta_uv(c, X, F):
    """Coordenadas en metros sobre la tela, por patrones (tronco, mangas, perneras). Devuelve los vértices que hay que
    repetir en las costuras, las caras nuevas y las coordenadas."""
    P = c['P']
    cartas = [(np.stack([np.arctan2(X[:, 0], X[:, 2] + .01) * .16, X[:, 1]], 1), .16)]
    ce = X[F].mean(1)
    k = np.zeros(len(F), int)
    for S, g in (('L', 1), ('R', -1)):
        t, e = brazo_t(c, X, S)
        d = X - e
        cartas.append((np.stack([np.arctan2(d[:, 1], d[:, 2]) * .06 + 2 * g, t * .26], 1), .06))
        tc = brazo_t(c, ce, S)[0]
        k[(ce[:, 0] * g > .205) & (tc > .10) & (ce[:, 1] > .8)] = len(cartas) - 1
    for S, g in (('L', 1), ('R', -1)):
        q = np.clip((X[:, 1] - P[f'Foot_{S}'][1]) / (P[f'Thigh_{S}'][1] - P[f'Foot_{S}'][1]), 0, 1)[:, None]
        d = X - (P[f'Foot_{S}'] * (1 - q) + P[f'Thigh_{S}'] * q)
        cartas.append((np.stack([np.arctan2(d[:, 0] * g, d[:, 2]) * .085 + 5 * g, X[:, 1]], 1), .085))
        k[(ce[:, 0] * g > 0) & (ce[:, 1] < P['Thigh_L'][1] - .07) & (np.abs(ce[:, 0]) < .5)] = len(cartas) - 1
    U = np.stack([u for u, _ in cartas])
    per = np.array([r * 2 * np.pi for _, r in cartas])[k][:, None]
    uv = U[k[:, None], F]
    uv[..., 0] -= np.round((uv[..., 0] - uv[:, :1, 0]) / per) * per
    q = np.concatenate([F.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 1e4)], 1).astype(np.int64)
    _, ix, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    return F.ravel()[ix], inv.reshape(F.shape), uv.reshape(-1, 2)[ix]


def banda(C, N, T, perfil, W, mat, uvx=None, cierra=False):
    """Tira con el perfil dado [(fuera, a lo largo)] siguiendo la curva C; N: hacia fuera, T: hacia dónde crece."""
    n, m = len(C), len(perfil)
    X = np.concatenate([C + N * a + T * b for a, b in perfil])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    p = np.array(perfil, float)
    v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    uv = np.stack([np.tile(l, m), np.repeat(v, n)], 1)
    k = n if cierra else n - 1
    F = np.array([[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(m - 1) for i in range(k)])
    return dict(X=X, F=F, W=np.tile(W, (m, 1)), uv=uv, mat=mat, doble=True)


def orienta(p, dentro):
    """Que las caras miren hacia fuera: lejos del punto o los puntos de dentro."""
    N = normales(p['X'], p['F'])
    if ((p['X'] - dentro) * N).sum() < 0:
        p['F'] = p['F'][:, ::-1]
    return p


def suave(C, veces, cierra=True):
    C = C.copy()
    for _ in range(veces):
        D = (np.roll(C, 1, 0) + np.roll(C, -1, 0)) / 2
        if not cierra:
            D[0], D[-1] = C[0], C[-1]
        C = .5 * C + .5 * D
    return C


def remuestra(C, n, cierra=True):
    D = np.concatenate([C, C[:1]]) if cierra else C
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D, axis=0), axis=1))]
    s = np.linspace(0, l[-1], n, endpoint=not cierra)
    return np.stack([np.interp(s, l, D[:, i]) for i in range(D.shape[1])], 1)


def pega(X, F, Q, W, pts):
    """Puntos marcados sobre la prenda en reposo → (puntos, normales, pesos) sobre la prenda ya caída."""
    A = tri(F)
    T = BVHTree.FromPolygons(X.tolist(), A.tolist())
    N = normales(Q, F)
    P, M, w = [], [], []
    for p in np.asarray(pts, float):
        q, _, i, _ = T.find_nearest(p.tolist())
        a, b, c = X[A[i]]
        K = np.stack([b - a, c - a], 1)
        u = np.linalg.lstsq(K, np.array(q) - a, rcond=None)[0]
        k = np.clip([1 - u.sum(), u[0], u[1]], 0, 1)
        k /= k.sum()
        P.append(k @ Q[A[i]]); M.append(nrm(k @ N[A[i]])); w.append(k @ W[A[i]])
    return np.array(P), np.array(M), np.array(w)


def al_frente(X, F, xy, z=1.):
    """Sube los puntos (x, y) a la superficie, mirando de frente."""
    T = BVHTree.FromPolygons(X.tolist(), F.tolist())
    L = [T.ray_cast((x, y, .6 * z), (0, 0, -z))[0] for x, y in xy]
    return np.array([list(q) for q in L if q is not None])


def camisa(c, final, *, bajo=.955, manga=1.93, pasos=20, camiseta=False):
    """Camisa metida en el pantalón; con camiseta, de manga corta y sin botones."""
    P = c['P']
    cue = P['Neck']
    esc = cue[1] / 1.5

    def dentro(X):
        f = X[:, 1] - bajo
        f = np.where((np.abs(X[:, 0]) < .14) & (X[:, 1] > cue[1] - .16), cue[1] - .010 - .50 * (X[:, 2] - cue[2]) - X[:, 1], f)
        for S in 'LR':
            t, _ = brazo_t(c, X, S)
            m = (np.sign(X[:, 0]) == (1 if S == 'L' else -1)) & (np.abs(X[:, 0]) > .22)
            f = np.where(m, (manga - t) * .25, f)
        return f

    X, F, fr = pieza(c, dentro, 2, .011, 7)
    W = copia_pesos(c, X, 8, 14, F, SIN_MANOS)
    # más tela de la que hace falta: de ahí salen los pliegues
    ce = np.array([0, 1.2, 0])
    R = ce + (X - ce) * np.stack([1 + .10 * sm(1.40, 1.15, X[:, 1]), np.full(len(X), 1.035), 1 + .16 * sm(1.42, 1.15, X[:, 1])], 1)
    for S in 'LR':
        t, e = brazo_t(c, X, S)
        m = (np.sign(X[:, 0]) == (1 if S == 'L' else -1)) * sm(.20, .30, np.abs(X[:, 0]))
        d = nrm(P[f'Hand_{S}'] - P[f'UpperArm_{S}'])
        R = R + (m * sm(.1, .6, t))[:, None] * ((X - e) * (.30 if camiseta else .15) + d * (t * .018)[:, None])
    pin = np.zeros(len(X))
    L = bordes(F)
    for b in L:                         # cuello, bajo (va metida en el pantalón) y, si es larga, puños
        if not camiseta or np.abs(X[b, 0]).max() < .3:
            pin[b] = 1
    Q = simula(c, X, F, W, camino(c, final, pasos), corte=R, pin=pin, rigidez=.8, hueco=.005)
    M = final.matrices()
    Q = repasa(Q, F, c, M, .005, 4)
    # metida en el pantalón: lo que queda por debajo de la cintura no se ve
    alto = np.minimum(X[:, 1], devuelve(c, Q, W, M)[:, 1])       # la tela caída se mide donde ha quedado
    V = F[alto[F].min(1) > 1.012]
    N = normales(Q, F)
    Q0 = Q - N * (.034 * sm(1.075, 1.03, X[:, 1]))[:, None]
    Fv, *v = compacta(V, Q0, W, X)
    out = [dict(X=v[0], F=Fv, W=v[1], reposo=v[2], mat='camiseta' if camiseta else 'camisa', doble=True)]
    if camiseta:
        b = next(b for b in L if X[b, 1].min() > cue[1] - .16 and np.abs(X[b, 0]).max() < .2)
        C = remuestra(np.c_[Q[b], W[b]], 120)
        C0, w = suave(C[:, :3], 8), C[:, 3:] / C[:, 3:].sum(1, keepdims=True)
        sube, q = M[IX['Spine2'], :3, :3] @ nrm(np.array([0, 1, .5])), C0.mean(0)
        n = nrm((C0 - q) - np.outer((C0 - q) @ sube, sube))
        tira = banda(C0, n, sube, [(-.004, -.012), (.0025, -.012), (.0035, -.008), (.0030, .008), (.001, .011), (-.003, .009)], w, 'camiseta', cierra=True)
        return out + [orienta(tira, q)]
    for b in L:                         # puños
        if np.abs(X[b, 0]).min() > .3:
            S = 'L' if X[b, 0].mean() > 0 else 'R'
            i = IX[f'Twist_{S}']
            d = nrm(M[i, :3, :3] @ (P[f'Hand_{S}'] - P[f'Forearm_{S}']))
            C = remuestra(np.c_[Q[b], W[b]], 40)
            C0, w = suave(C[:, :3], 4), C[:, 3:] / C[:, 3:].sum(1, keepdims=True)
            q = C0.mean(0)
            n = nrm((C0 - q) - np.outer((C0 - q) @ d, d))
            r = np.linalg.norm(C0 - q, axis=1)
            C0 = q + n * (.6 * r.mean() + .4 * r)[:, None] + np.outer((C0 - q) @ d, d) * .4
            out.append(orienta(banda(C0, n, d, [(-.004, -.026), (.0030, -.026), (.0040, -.020), (.0040, .024), (.0020, .028), (-.002, .028), (-.003, .018)], w, 'camisa', cierra=True), q))
    # cuello de camisa: pie y pala, abierto delante
    b = next(b for b in L if X[b, 1].min() > cue[1] - .16 and np.abs(X[b, 0]).max() < .2)
    C = remuestra(np.c_[Q[b], W[b]], 160)
    C0, w = suave(C[:, :3], 10), C[:, 3:] / C[:, 3:].sum(1, keepdims=True)
    G = M[IX['Spine2'], :3, :3]
    q = C0.mean(0)
    sube = G @ nrm(np.array([0, 1, .5]))            # perpendicular al escote, que cae hacia delante
    loc = (C0 - q) @ G
    a = np.arctan2(loc[:, 0], loc[:, 2])
    o = np.argsort(-a)
    izq, der = o[a[o] > .10], o[a[o] < -.10]
    o = np.r_[izq[::-1], der[::-1]]                 # de la punta izquierda, por la nuca, a la derecha
    C0, w, a = C0[o], w[o], a[o]
    n = nrm((C0 - q) - np.outer((C0 - q) @ sube, sube))
    k = np.exp(-((np.abs(a) - .10) / .42) ** 2)     # 1 en las puntas, 0 en la nuca
    pala = [(.000, -.006), (.000, .010), (-.001, .022), (.001, .030), (.005, .0315), (.009, .026), (.012, .012), (.014, -.004), (.0125, -.0045), (.009, .010)]
    filas = []
    for j, (f, y) in enumerate(pala):
        punta = {6: .35, 7: 1., 8: 1., 9: .3}.get(j, 0)
        yy = (y - (.012 * k if 2 <= j <= 5 else 0) - .034 * k * punta)
        filas.append(C0 + n * (f + (.006 * k if j >= 3 else 0) + .010 * k * punta)[:, None] + sube * np.broadcast_to(yy, len(C0))[:, None])
    m, nn = len(pala), len(C0)
    Fb = np.array([[j * nn + i, (j + 1) * nn + i, (j + 1) * nn + i + 1, j * nn + i + 1] for j in range(m - 1) for i in range(nn - 1)])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C0, axis=0), axis=1))]
    out.append(dict(X=np.concatenate(filas), F=Fb, W=np.tile(w, (m, 1)), uv=np.stack([np.tile(l, m), np.repeat(np.arange(m) * .009, nn)], 1), mat='camisa', doble=True))
    # tapeta y botones: por la línea del centro de delante
    pts, nor, ww = pega(X, F, Q, W, al_frente(X, F, [(0, y) for y in np.linspace(cue[1] - .062, 1.018, 60)]))
    ve = devuelve(c, pts, ww, M)[:, 1] > 1.012
    pts, nor, ww = pts[ve], nor[ve], ww[ve]
    pts, nor = suave(pts, 3, False), nrm(suave(nor, 6, False))
    tan = nrm(np.gradient(pts, axis=0))
    lat = nrm(np.cross(tan, nor))
    tap = banda(pts, nor, lat, [(-.003, -.0165), (.0020, -.0160), (.0028, -.0130), (.0026, 0), (.0028, .0130), (.0020, .0160), (-.003, .0165)], ww, 'camisa')
    out.append(orienta(tap, tap['X'] - np.tile(nor, (7, 1))))
    for i in np.linspace(9, len(pts) - 6, 6).astype(int):
        out.append(boton(pts[i] + nor[i] * .0032, nor[i], tan[i], ww[i]))
    return out


def delantal(c, final, puesto, *, pasos=20, cin=1.075):
    """Delantal con peto: por detrás solo se ven la cinta del cuello y el lazo. puesto: (puntos, normales) de la ropa de debajo."""
    P, M = c['P'], final.matrices()
    nu, nv = 64, 72
    y = np.linspace(1.30, .50, nv)
    an = np.radians(np.interp(y, [1.06, 1.12, 1.30], [82, 62, 36]))
    a = np.interp(y, [.5, .85, .95, 1.075, 1.3], [.27, .235, .225, .185, .205]) + .012
    b = np.interp(y, [.5, .85, .95, 1.075, 1.3], [.17, .165, .160, .145, .160]) + .012
    th = an[:, None] * np.linspace(-1, 1, nu)[None]
    X = np.stack([a[:, None] * np.sin(th), np.repeat(y[:, None], nu, 1), b[:, None] * np.cos(th)], -1).reshape(-1, 3)
    I = np.arange(nu * nv).reshape(nv, nu)
    F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4)
    W = copia_pesos(c, X, 12, 20, F, SIN_MANOS + ('Foot',))
    pin = np.zeros(len(X))
    pin[I[0]] = 1
    pin[I[np.abs(y - cin).argmin()]] = 1
    Q = simula(c, X, F, W, camino(c, final, pasos), corte=X, pin=pin, rigidez=2., hueco=.009, encima=puesto)
    p = dict(X=Q, F=F, W=W, uv=X[:, :2].copy(), mat='delantal', doble=True)
    if (normales(X, F) * (X * [1, 0, 1])).sum() < 0:
        p['F'] = F[:, ::-1]
    out = [p]
    plano = lambda h: [(-.001, -h), (.0015, -h), (.002, 0), (.0015, h), (-.001, h)]
    # cinta del cuello
    cue = P['Neck']
    Fl, Xl = compacta(c['G']['helper-tights'], c['V'])
    Wl = copia_pesos(c, Xl, 6, 4, Fl, SIN_MANOS)
    lado = lambda g: al_frente(Xl, Fl, remuestra(np.array([(g * .118, 1.29), (g * .108, 1.36), (g * .095, 1.43)]), 14, False))
    nuca = np.array([[np.sin(t) * .088, cue[1] + .004 - .3 * (cue[2] - np.cos(t) * .080 - cue[2]) * 0, cue[2] - np.cos(t) * .080] for t in np.radians(np.linspace(-85, 85, 13))])
    A = remuestra(suave(np.concatenate([lado(-1), nuca, lado(1)[::-1]]), 5, False), 110, False)
    pts, nor, ww = pega(Xl, Fl, aplica(c, Xl, Wl, M), Wl, A)
    pts, nor, ww = suave(pts, 8, False), nrm(suave(nor, 14, False)), suave(ww, 8, False)
    ci = banda(pts + nor * .020, nor, nrm(np.cross(nor, nrm(np.gradient(pts, axis=0)))), plano(.011), ww, 'delantal')
    out.append(orienta(ci, ci['X'] - np.tile(nor, (5, 1))))
    # cinta de la cintura y lazo
    C, n, w, sube, q = contorno(c, M, np.concatenate([puesto[0], Q[np.abs(X[:, 1] - cin) < .05]]), cin, .03)
    out.append(orienta(banda(C, n, sube, plano(.013), w, 'delantal', cierra=True), q))
    i = int(np.argmin((n @ M[IX['Spine'], :3, :3])[:, 2]))
    o, d, k = C[i] + n[i] * .006, n[i], w[i]
    u = np.cross(sube, d)
    for g, l, cae in ((1, .092, .026), (-1, .084, .034)):
        t = np.linspace(0, 2 * np.pi, 40)
        r = (1 - np.cos(t)) / 2
        L = o + np.outer(r * l * g, u) + np.outer(.016 * np.sin(t) + .010 * r, d) - np.outer(cae * r ** 1.5 + .012 * np.sin(t) * r, sube)
        T = np.gradient(L, axis=0)
        out.append(banda(L, nrm(np.cross(T, sube)), np.tile(nrm(sube + u * .15 * g), (40, 1)), plano(.013), np.tile(k, (40, 1)), 'delantal'))
        s = np.linspace(0, 1, 30)
        L = o + np.outer(g * (.010 + .050 * s ** .7), u) + np.outer(.010 + .016 * s + .008 * np.sin(s * 5 + g) * s, d) - np.outer(s * (.25 if g > 0 else .21), sube)
        out.append(banda(L, np.tile(d, (30, 1)), nrm(np.tile(u, (30, 1)) + np.outer(.3 * np.sin(s * 4 + g), d)), plano(.012), np.tile(peso(Pelvis=1), (30, 1)), 'delantal'))
    out.append(cojin(o + d * .008, u * .015, sube * .016, d * .012, k, 'delantal'))
    return out


def boton(p, n, t, w, r=.0055, mat='boton'):
    b = np.cross(n, t)
    a = np.arange(14) / 14 * 2 * np.pi
    X, F = [], []
    for rr, h in ((r, -.001), (r, .0012), (r * .86, .0019), (r * .70, .0012), (0.0001, .0012)):
        X.append(p + n * h + rr * (np.cos(a)[:, None] * t + np.sin(a)[:, None] * b))
    for j in range(4):
        F += [[j * 14 + i, (j + 1) * 14 + i, (j + 1) * 14 + (i + 1) % 14, j * 14 + (i + 1) % 14] for i in range(14)]
    X = np.concatenate(X)
    return orienta(dict(X=X, F=np.array(F), W=np.tile(w, (len(X), 1)), uv=np.zeros((len(X), 2)), mat=mat), p - n * .01)


def pantalon(c, final, *, cintura=1.035, largo=.098, pasos=20, holgura=1.0):
    P = c['P']
    X, F, fr = pieza(c, lambda X: np.where(np.abs(X[:, 0]) > .27, -1, np.minimum(cintura - X[:, 1], X[:, 1] - largo)), 2, .017, 6)
    X = X + normales(X, F) * [1, 0, 1] * (.025 * sm(.24, .10, X[:, 1]))[:, None]       # el bajo pasa por fuera de la bota
    W = copia_pesos(c, X, 8, 10, F, SIN_MANOS + ('Foot',))
    R = X.copy()
    for S, g in (('L', 1), ('R', -1)):
        m = (np.sign(X[:, 0]) == g) * sm(.90, .78, X[:, 1])
        k = np.clip((X[:, 1] - P[f'Foot_{S}'][1]) / (P[f'Thigh_{S}'][1] - P[f'Foot_{S}'][1]), 0, 1)[:, None]
        e = P[f'Foot_{S}'] * (1 - k) + P[f'Thigh_{S}'] * k
        R = R + (m * (.16 + .16 * sm(.5, .1, X[:, 1])) * holgura)[:, None] * ((X - e) * [1, 0, 1])
    R[:, 1] = np.where(X[:, 1] < .9, .9 - (.9 - X[:, 1]) * 1.03, X[:, 1])
    R[:, [0, 2]] *= (1 + .05 * sm(1.0, .9, X[:, 1]))[:, None]
    pin = sm(cintura - .045, cintura - .01, X[:, 1])
    pin = np.maximum(pin, (X[:, 1] < largo + .02) * 1.)
    Q = simula(c, X, F, W, camino(c, final, pasos), corte=R, pin=pin, rigidez=1.5)
    Q = repasa(Q, F, c, final.matrices(), .008)
    out = [dict(X=Q, F=F, W=W, reposo=X, mat='pantalon', doble=True)]
    return out + cinturon(c, X, F, Q, W, cintura - .030, final)


def anillo(X, F, Q, W, y, n=120, z=0.):
    """Vuelta horizontal a la prenda a la altura y (en reposo): (puntos, normales, pesos) en la postura."""
    a = np.arange(n) / n * 2 * np.pi
    T = BVHTree.FromPolygons(X.tolist(), F.tolist())
    L = [T.ray_cast((.3 * np.sin(t), y, z + .3 * np.cos(t)), (-np.sin(t), 0, -np.cos(t)))[0] for t in a]
    return pega(X, F, Q, W, [list(q) for q in L if q is not None])


def cinturon(c, X, F, Q, W, y, final, alto=.017, mat='cuero'):
    G = final.matrices()[IX['Pelvis'], :3, :3]
    C, _, w = anillo(X, F, Q, W, y)
    C = suave(C, 12)
    sube = G @ np.array([0, 1., 0])
    q = C.mean(0)
    n = nrm((C - q) - np.outer((C - q) @ sube, sube))
    b = orienta(banda(C, n, sube, [(-.002, -alto), (.0045, -alto), (.0055, -alto + .002), (.0055, alto - .002), (.0045, alto), (-.002, alto)], w, mat, cierra=True), q)
    p, d, u = C[0], n[0], np.cross(sube, n[0])
    caja = []
    for (x0, x1, y0, y1) in ((-.024, .024, .014, .021), (-.024, .024, -.021, -.014), (-.024, -.018, -.014, .014), (.018, .024, -.014, .014), (-.002, .002, -.015, .015)):
        caja.append(cubo(p + d * .0075 + u * (x0 + x1) / 2 + sube * (y0 + y1) / 2, u * (x1 - x0) / 2, sube * (y1 - y0) / 2, d * .0025, w[0], 'metal'))
    return [b] + caja


def cubo(p, a, b, c, w, mat):
    X = np.array([p + i * a + j * b + k * c for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)])
    F = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])
    F = np.concatenate([np.arange(4) + 4 * i for i in range(6)]).reshape(6, 4), F
    return orienta(dict(X=X[F[1].ravel()], F=F[0], W=np.tile(w, (24, 1)), uv=np.zeros((24, 2)), mat=mat), p)


def contorno(c, M, todo, y, alto):
    """Vuelta a la cintura por fuera de la ropa ya puesta (todo: sus puntos): (curva, normales, pesos, hacia arriba, centro)."""
    Fl, Xl = compacta(c['G']['helper-tights'], c['V'])
    Wl = copia_pesos(c, Xl, 6, 4, Fl, SIN_MANOS)
    C0, _, w0 = pega(Xl, Fl, aplica(c, Xl, Wl, M), Wl, anillo(Xl, Fl, Xl, Wl, y, 140)[0])
    sube = nrm(M[IX['Spine'], :3, :3] @ np.array([0, 1., 0]))
    q = C0.mean(0)
    rad = lambda Z: np.linalg.norm((Z - q) - np.outer((Z - q) @ sube, sube), axis=1)
    n = nrm((C0 - q) - np.outer((C0 - q) @ sube, sube))
    ang = lambda Z: np.arctan2((Z - q) @ np.cross(sube, n[0]), (Z - q) @ n[0])
    d = np.abs((todo - q) @ sube) < alto
    ta, tr, ca = ang(todo[d]), rad(todo[d]), ang(C0)
    r0 = np.array([np.percentile(tr[np.abs((ta - t + np.pi) % (2 * np.pi) - np.pi) < .12], 97) for t in ca])
    for _ in range(12):
        r0 = np.maximum(r0, (np.roll(r0, 1) + np.roll(r0, -1)) / 2)
    return suave(q + n * (r0 + .002)[:, None], 10), n, w0, sube, q


def bata(c, final, *, pasos=20):
    """Yukata oscura: cuerpo con mangas anchas, cuello cruzado (izquierda sobre derecha), falda que da vuelta y media y obi."""
    P = c['P']
    cue, cin = P['Neck'], 1.075

    def dentro(X):
        f = X[:, 1] - (cin - .05)
        ab = .078 * sm(1.24, cue[1] - .02, X[:, 1]) + .001 * (X[:, 1] - 1.24)
        v = np.where((X[:, 1] > 1.24) & (X[:, 2] > 0) & (np.abs(X[:, 0]) < .14), np.abs(X[:, 0]) - ab, 9)
        n = np.where((X[:, 1] > cue[1] - .10) & (np.abs(X[:, 0]) < .14), cue[1] - .005 - .20 * (X[:, 2] - cue[2]) - X[:, 1], 9)
        f = np.minimum(f, np.minimum(v, n))
        for S in 'LR':
            t, _ = brazo_t(c, X, S)
            m = (np.sign(X[:, 0]) == (1 if S == 'L' else -1)) & (np.abs(X[:, 0]) > .22)
            f = np.where(m, (1.72 - t) * .25, f)
        return f

    X, F, fr = pieza(c, dentro, 2, .016, 10)
    W = copia_pesos(c, X, 8, 16, F, SIN_MANOS)
    R = X.copy()
    R[:, [0, 2]] *= (1 + .10 * sm(1.40, 1.2, X[:, 1]))[:, None]
    ini = X.copy()
    for S in 'LR':                      # mangas de kimono: la boca mide medio metro y cuelga
        t, e = brazo_t(c, X, S)
        m = (np.sign(X[:, 0]) == (1 if S == 'L' else -1)) * sm(.20, .30, np.abs(X[:, 0])) * sm(.15, 1.1, t)
        d = X - e
        ab = np.clip(-nrm(d)[:, 1], 0, 1) ** 2
        R = R + m[:, None] * (d * .9 + np.array([0, -1., 0]) * (ab * .19)[:, None])
        ini = ini + m[:, None] * (d * .8 + np.array([0, -1., 0]) * (ab * .15)[:, None])
    pin = sm(cin - .01, cin - .035, X[:, 1])
    pin[X[:, 1] < cin - .035] = 1
    nuca = (X[:, 1] > cue[1] - .06) & (np.abs(X[:, 0]) < .13) & fr
    pin[nuca] = 1
    cam = camino(c, final, pasos)
    Q = simula(c, ini, F, W, cam, corte=R, pin=pin, rigidez=1.6, hueco=.006)
    M = final.matrices()
    Q = repasa(Q, F, c, M, .006, 5)
    out = [dict(X=Q, F=F, W=W, reposo=X, mat='bata', doble=True)]

    # falda: una tela que da vuelta y pico; u = 0 es el borde de fuera, sobre su muslo derecho
    nu, nv = 150, 96
    th = np.radians(np.linspace(-52, -52 + 478, nu))
    y = np.linspace(cin - .005, .115, nv)
    a = np.interp(y, [.1, .5, .85, .95, 1.075], [.275, .262, .222, .212, .172])
    b = np.interp(y, [.1, .5, .85, .95, 1.075], [.15, .150, .165, .160, .128])
    zc = np.interp(y, [.1, .5, .85, .95, 1.075], [.03, .015, -.005, -.010, -.002])
    s = (.016 - .012 * np.linspace(0, 1, nu))[None]
    Xf = np.stack([(a[:, None] + s) * np.sin(th), np.repeat(y[:, None], nu, 1), zc[:, None] + (b[:, None] + s) * np.cos(th)], -1).reshape(-1, 3)
    a2 = np.interp(y, [.1, .5, .85, 1.075], [.230, .232, .222, .172])
    b2 = np.interp(y, [.1, .5, .85, 1.075], [.180, .176, .168, .128])
    Rf = np.stack([(a2[:, None] + s) * np.sin(th), np.repeat(y[:, None], nu, 1), (b2[:, None] + s) * np.cos(th)], -1).reshape(-1, 3)
    I = np.arange(nu * nv).reshape(nv, nu)
    Ff = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4)
    Wf = copia_pesos(c, Xf, 12, 40, Ff, SIN_MANOS + ('Foot',))
    vuelta = int(round(360 / 478 * (nu - 1)))
    capas = np.stack([I[:, :nu - vuelta].ravel(), I[:, vuelta:].ravel()], 1)
    pf = np.zeros(len(Xf)); pf[I[:4].ravel()] = 1
    G = compacta(c['G']['body'][(c['V'][c['G']['body']][:, :, 1].max(1) < 1.2) & (np.abs(c['V'][c['G']['body']][:, :, 0]).max(1) < .33)], c['V'])
    piernas = c['G']['body'][(c['V'][c['G']['body']][:, :, 1].max(1) < 1.2) & (np.abs(c['V'][c['G']['body']][:, :, 0]).max(1) < .33)]
    Qf = simula(c, Xf, Ff, Wf, cam, corte=Rf, pin=pf, rigidez=2., hueco=.006, capas=capas, choca=piernas)
    uvf = np.stack([np.tile(th * .20, nv), np.repeat(y, nu)], 1)
    f = dict(X=Qf, F=Ff, W=Wf, uv=uvf, mat='bata', doble=True)
    if (normales(Xf, Ff) * (Xf * [1, 0, 1])).sum() < 0:
        f['F'] = Ff[:, ::-1]
    out.append(f)

    # el cuello (eri): banda doble que baja de la nuca y se cruza; la izquierda va por encima y acaba bajo el obi
    e = lambda g: [(g * .070, cue[1] - .028), (g * .062, 1.40), (g * .040, 1.33), (g * .012, 1.262), (-g * .022, 1.20), (-g * .058, 1.13), (-g * .085, cin - .02)]
    nuca = [(np.sin(t) * .072, cue[2] - np.cos(t) * .070 - .004) for t in np.radians(np.linspace(-95, 95, 15))]
    nuca = [np.array([x, cue[1] - .005 - .20 * (z - cue[2]) , z]) for x, z in nuca]
    frente = lambda g, n: al_frente(X, F, remuestra(suave(np.array(e(g))[:n], 1, False), 40, False)) if n else None
    # la superficie está abierta en el escote: se marca sobre el cuerpo liso y se busca lo más cercano
    Fl, Xl = compacta(c['G']['helper-tights'], c['V'])
    fr_l = lambda g, n: al_frente(Xl, Fl, remuestra(np.array(e(g))[:n], 40, False))
    A = np.concatenate([fr_l(-1, 5)[::-1], np.array(nuca), fr_l(1, 7)])
    A = remuestra(suave(A, 6, False), 150, False)
    Wl = copia_pesos(c, Xl, 6, 4, Fl, SIN_MANOS)
    pts, nor, ww = pega(Xl, Fl, aplica(c, Xl, Wl, M), Wl, A)
    pts, nor, ww = suave(pts, 6, False), nrm(suave(nor, 12, False)), suave(ww, 8, False)
    tan = nrm(np.gradient(pts, axis=0))
    lat = nrm(np.cross(nor, tan))
    enc = .020 + .007 * sm(80, 100, np.arange(150))[:, None]
    cu = banda(pts + nor * enc, nor, lat, [(-.010, -.024), (.002, -.024), (.004, -.021), (.0045, 0), (.004, .021), (.002, .024), (-.010, .024)], ww, 'bata_cuello')
    out.append(orienta(cu, cu['X'] - np.tile(nor, (7, 1))))

    # obi: por fuera de todo, con un nudo plano detrás
    C0, n, w0, sube, q = contorno(c, M, np.concatenate([Q[np.abs(X[:, 0]) < .19], Qf[:nu * 6]]), cin, .05)
    ob = orienta(banda(C0, n, sube, [(-.012, -.048), (.001, -.048), (.004, -.045), (.0055, -.02), (.0055, .02), (.004, .045), (.001, .048), (-.012, .048)], w0, 'obi', cierra=True), q)
    out.append(ob)
    i = 70
    p, d = C0[i], n[i]
    u = np.cross(sube, d)
    for k, (cx, cy, sx, sy, sz, g) in enumerate(((0, .004, .085, .044, .010, 0), (0, .004, .022, .056, .022, 0))):
        out.append(cojin(p + d * (.010 + .008 * k) + u * cx + sube * cy, u * sx, sube * sy, d * sz, w0[i], 'obi'))
    return out


def cojin(p, a, b, c, w, mat, n=14, e=5.):
    """Caja de cantos blandos (superelipsoide)."""
    u, v = np.linspace(-np.pi, np.pi, 2 * n + 1)[:-1], np.linspace(-np.pi / 2, np.pi / 2, n + 1)
    f = lambda t: np.sign(t) * np.abs(t) ** (2 / e)
    U, V = np.meshgrid(u, v)
    q = np.stack([f(np.cos(V)) * f(np.cos(U)), f(np.cos(V)) * f(np.sin(U)), f(np.sin(V))], -1).reshape(-1, 3)
    X = p + q @ np.stack([a, b, c])
    m = 2 * n
    F = np.array([[j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i] for j in range(n) for i in range(m)])
    la, lb = np.linalg.norm(a), np.linalg.norm(b)
    return orienta(dict(X=X, F=F, W=np.tile(w, (len(X), 1)), uv=q[:, :2] * [la, lb], mat=mat), p)


def funda(c, dentro, hueco, veces=1, alisa=0, mat='guante', base='body', uvk=1.):
    """Guantes y botas: la propia piel, separada y alisada."""
    F, X, W = compacta(c['G'][base], c['V'], c['W'])
    F, X, W = compacta(F[(dentro(X)[F] > 0).all(1)], X, W)
    for _ in range(veces):
        F, X, W = subdivide(F, X, W)
    A = vecinos(F, len(X))
    h = hueco(X) if callable(hueco) else hueco
    X = X + normales(X, F) * np.broadcast_to(h, len(X))[:, None]
    for _ in range(alisa):
        X = .4 * X + .6 * (A @ X)
    return X, F, W


def tubo(C, r, w, mat, n=12, lado=(0, 0, 1), cierra=False, estria=0.):
    C = np.asarray(C, float)
    k = len(C)
    r = np.broadcast_to(np.asarray(r, float), (k,)).copy()
    T = nrm(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if cierra else nrm(np.gradient(C, axis=0))
    a = np.asarray(lado, float)
    A = np.zeros((k, 3))
    for i in range(k):
        a = nrm(a - T[i] * (a @ T[i])); A[i] = a
    B = np.cross(T, A)
    t = np.arange(n + 1) / n * 2 * np.pi
    X = (C[:, None] + r[:, None, None] * (np.cos(t)[None, :, None] * A[:, None] + np.sin(t)[None, :, None] * B[:, None])).reshape(-1, 3)
    m = n + 1
    F = np.array([[i * m + j, i * m + j + 1, ((i + 1) % k) * m + j + 1, ((i + 1) % k) * m + j] for i in range(k if cierra else k - 1) for j in range(n)])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    w = np.asarray(w)
    W = np.repeat(w, m, 0) if w.ndim == 2 else np.tile(w, (k * m, 1))
    p = dict(X=X, F=F, W=W, uv=np.stack([np.repeat(l, m), np.tile(t * r.mean(), k)], 1), mat=mat)
    return orienta(p, np.repeat(C, m, 0))


def torno(p, eje, perfil, w, mat, n=64, lado=(1, 0, 0)):
    """Superficie de revolución: perfil [(radio, a lo largo del eje)]."""
    e = nrm(np.asarray(eje, float))
    a = np.asarray(lado, float); a = nrm(a - e * (a @ e)); b = np.cross(e, a)
    t = np.arange(n + 1) / n * 2 * np.pi
    pf = np.array(perfil, float)
    X = (np.asarray(p) + (pf[:, None, 1, None] * e) + pf[:, None, 0, None] * (np.cos(t)[None, :, None] * a + np.sin(t)[None, :, None] * b)).reshape(-1, 3)
    m, k = n + 1, len(pf)
    F = np.array([[i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j] for i in range(k - 1) for j in range(n)])
    l = np.r_[0, np.cumsum(np.hypot(*np.diff(pf, axis=0).T))]
    return dict(X=X, F=F, W=np.tile(w, (len(X), 1)), uv=np.stack([np.tile(t * pf[:, 0].max(), k), np.repeat(l, m)], 1), mat=mat)


def peso(**k):
    w = np.zeros(len(HUESOS))
    for n, v in k.items():
        w[IX[n]] = v
    return w / w.sum()


def _horma(c, S, alto, hueco):
    """Bota de una pieza: la envolvente del pie, sin dedos, unida a la caña. Se rehace en una malla pareja."""
    import bpy
    from scipy.spatial import ConvexHull
    Fk, V, _ = compacta(c['G']['body'], c['V'], c['W'])
    a = c['P'][f'Foot_{S}']
    V = V[(np.sign(V[:, 0]) == np.sign(a[0])) & (V[:, 1] < alto + .05)]
    bx = []

    def cerco(q, y, n=40):              # contorno convexo de una rebanada
        q = q[ConvexHull(q[:, [0, 2]]).vertices][:, [0, 2]]
        m = q.mean(0)
        t = np.arange(n) / n * 2 * np.pi
        D = np.stack([np.sin(t), np.cos(t)], 1)
        h = np.array([(q - m) @ d for d in D]).max(1) - hueco * .7 * sm(.085, .12, y)       # la caña, ceñida: va por dentro del pantalón
        return np.stack([m[0] + D[:, 0] * (h + hueco), np.full(n, y), m[1] + D[:, 1] * (h + hueco)], 1)
    ys = np.linspace(.055, alto + .02, 12)
    cana = [cerco(V[(abs(V[:, 1] - y) < .035) & (V[:, 2] < a[2] + .085)], y) for y in ys]
    bx.append(np.concatenate(cana))
    pie = V[V[:, 1] < .085]
    pie = pie + nrm((pie - [pie[:, 0].mean(), .03, pie[:, 2].mean()]) * [1, .8, .35]) * hueco
    punta = pie[:, 2].max()
    medio = pie[pie[:, 2] > punta - .10][:, 0].mean()
    tope = np.array([[medio + .036 * np.cos(u), y, punta - .030 + .030 * np.sin(u)] for u in np.linspace(0, np.pi, 9) for y in (.012, .044)])   # puntera con altura
    pie[:, 1] = np.maximum(pie[:, 1], .006)
    empeine = V[(V[:, 1] < .135) & (V[:, 2] > a[2] - .01) & (V[:, 2] < a[2] + .10)] + [0, hueco * .8, 0]
    X, F, o = [], [], 0
    h = ConvexHull(np.concatenate([pie, tope, empeine]))
    L = [(h.points, h.simplices)]
    for i in range(len(ys) - 1):
        q = np.concatenate(cana[i:i + 2])
        L.append((q, ConvexHull(q).simplices))
    for q, f in L:
        n = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]])
        m = ((q[f].mean(1) - q.mean(0)) * n).sum(1) < 0
        f = f.copy(); f[m] = f[m][:, ::-1]
        X.append(q); F.append(f + o); o += len(q)
    me = bpy.data.meshes.new('bota')
    me.from_pydata(np.concatenate(X).tolist(), [], np.concatenate(F).tolist())
    ob = bpy.data.objects.new('bota', me)
    bpy.context.scene.collection.objects.link(ob)
    r = ob.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size = 'VOXEL', .0055
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    X = np.array([v.co[:] for v in e.vertices])
    F = np.array([list(p.vertices) for p in e.polygons])
    bpy.data.objects.remove(ob)
    A = vecinos(F, len(X))
    for _ in range(14):
        X = A @ X
    F, X = compacta(F[X[F][:, :, 1].max(1) < alto], X)
    return X, F


def botas(c, M, alto=.27, mat='cuero', suela='suela', hueco=.007):
    """Botas: puntera redonda, caña con arrugas de uso en el tobillo y suela gruesa."""
    out = []
    P = c['P']
    for S, g in (('L', 1), ('R', -1)):
        a, t = P[f'Foot_{S}'], P[f'Toe_{S}']
        X, F = _horma(c, S, alto, hueco)
        W = copia_pesos(c, X, 8, 10, F)
        an = np.arctan2(X[:, 0] - a[0], X[:, 2] - a[2])
        arr = np.sin(X[:, 1] * 130 + 1.6 * np.sin(an * 2 + g) + .8 * np.sin(an * 5)) * .0018 * sm(.085, .115, X[:, 1]) * sm(.19, .14, X[:, 1])
        X = X + normales(X, F) * arr[:, None]
        X[:, 1] = np.maximum(X[:, 1], .004)
        uv = np.stack([an * .06, X[:, 1]], 1)
        out.append(orienta(dict(X=aplica(c, X, W, M), F=F, W=W, uv=uv, mat=mat, doble=True), aplica(c, X, W, M).mean(0)))
        # suela: el contorno de la planta, hacia abajo
        q = X[X[:, 1] < .05]
        an = np.arange(56) / 56 * 2 * np.pi
        ce = np.array([(q[:, 0].min() + q[:, 0].max()) / 2, 0, (q[:, 2].min() + q[:, 2].max()) / 2])
        v = q - ce
        con = np.array([ce + np.array([np.sin(t), 0, np.cos(t)]) * (np.max(v[:, 0] * np.sin(t) + v[:, 2] * np.cos(t)) * 0 + np.percentile(np.linalg.norm(v[:, [0, 2]], axis=1)[np.abs((np.arctan2(v[:, 0], v[:, 2]) - t + np.pi) % (2 * np.pi) - np.pi) < .14], 99)) for t in an])
        con = suave(con, 5)
        n = nrm(con - ce)
        filas = [ce + (con - ce) * k + n * d + [0, y, 0] for k, d, y in ((.5, 0, .012), (1, -.002, .012), (1, .004, .010), (1, .005, .000), (1, .005, -.016), (1, .001, -.018), (.5, 0, -.018), (.01, 0, -.018))]
        Xs = np.concatenate(filas)
        Fs = np.array([[j * 56 + i, j * 56 + (i + 1) % 56, (j + 1) * 56 + (i + 1) % 56, (j + 1) * 56 + i] for j in range(7) for i in range(56)])
        k = sm(t[2] - .03, t[2] + .02, Xs[:, 2])[:, None]
        Ws = peso(**{f'Foot_{S}': 1}) * (1 - k) + peso(**{f'Toe_{S}': 1}) * k
        p = orienta(dict(X=Xs, F=Fs, W=Ws, uv=Xs[:, [0, 2]], mat=suela), ce)
        p['X'] = aplica(c, Xs, Ws, M)
        out.append(p)
    return out


def traje(c, final, *, pasos=20):
    """Traje de presión naranja, hinchado, con arnés, mochila, mangueras, guantes, botas y casco abierto por delante."""
    P, M = c['P'], final.matrices()
    cue = P['Neck']
    es = lambda X, S: np.sign(X[:, 0]) == (1 if S == 'L' else -1)

    def dentro(X):
        f = np.minimum(X[:, 1] - .15, 9)
        f = np.where((np.abs(X[:, 0]) < .14) & (X[:, 1] > cue[1] - .14), cue[1] - .010 - .25 * (X[:, 2] - cue[2]) - X[:, 1], f)
        for S in 'LR':
            t, _ = brazo_t(c, X, S)
            f = np.where(es(X, S) & (np.abs(X[:, 0]) > .22) & (X[:, 1] > .8), (1.86 - t) * .25, f)
        return f

    X, F, fr = pieza(c, dentro, 2, .030, 12)
    W = copia_pesos(c, X, 8, 20, F, SIN_MANOS)
    # corte generoso a lo largo: al hincharse y doblarse salen las arrugas en anillo
    R = X.copy()
    R[:, [0, 2]] = np.array([0, 0]) + R[:, [0, 2]] * (1 + .06 * sm(1.40, 1.2, X[:, 1]) * sm(.8, .95, X[:, 1]))[:, None]
    for S in 'LR':
        t, e = brazo_t(c, X, S)
        m = (es(X, S) * sm(.20, .30, np.abs(X[:, 0])) * (X[:, 1] > .8))[:, None]
        d = nrm(P[f'Hand_{S}'] - P[f'UpperArm_{S}'])
        R = R + m * ((X - e) * .16 + d * (np.clip(t, 0, 2) * .045)[:, None])
        k = np.clip((X[:, 1] - P[f'Foot_{S}'][1]) / (P[f'Thigh_{S}'][1] - P[f'Foot_{S}'][1]), 0, 1)[:, None]
        e = P[f'Foot_{S}'] * (1 - k) + P[f'Thigh_{S}'] * k
        R = R + (es(X, S) * sm(.88, .74, X[:, 1]))[:, None] * (X - e) * [.18, 0, .18]
    R[:, 1] = np.where(X[:, 1] < .9, .9 - (.9 - X[:, 1]) * 1.12, .9 + (X[:, 1] - .9) * 1.03)
    pin = np.zeros(len(X))
    for b in bordes(F):
        pin[b] = 1
    Q = simula(c, X, F, W, camino(c, final, pasos), corte=R, pin=pin, rigidez=2.4, hueco=.014, presion=2600., gravedad=.05)
    Q = repasa(Q, F, c, M, .012, 1)
    out = [dict(X=Q, F=F, W=W, reposo=X, mat='traje', doble=True)]
    G = lambda n: M[IX[n]]
    # a la postura: punto o dirección dados en reposo, colgados de un hueso
    pt = lambda n, p: G(n)[:3, :3] @ (np.asarray(p, float) - P[n]) + G(n)[:3, 3]
    di = lambda n, d: G(n)[:3, :3] @ nrm(np.asarray(d, float))
    lin = lambda xy, n=60, z=1.: pega(X, F, Q, W, al_frente(X, F, remuestra(np.array(xy, float), n, False), z))
    plano = [(-.012, -.019), (.0028, -.019), (.0036, -.017), (.0036, .017), (.0028, .019), (-.012, .019)]

    def cinta(L, mat='correa', perfil=plano, cierra=False):
        p, n, w = L
        p, n = suave(p, 5, cierra), nrm(suave(n, 8, cierra))
        t = nrm(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if cierra else nrm(np.gradient(p, axis=0))
        b = banda(p + n * .006, n, nrm(np.cross(n, t)), perfil, w, mat, cierra=cierra)
        out.append(orienta(b, b['X'] - np.tile(n, (len(perfil), 1))))

    # cremallera, arnés de hombros por delante y por detrás, cinturón y vueltas de los muslos
    cinta(lin([(0, 1.40), (0, .93)]), 'metal', [(-.003, -.006), (.002, -.006), (.003, 0), (.002, .006), (-.003, .006)])
    for g in (1, -1):
        cinta(lin([(g * .115, 1.44), (g * .10, 1.32), (g * .085, 1.18), (g * .09, 1.03)]))
        cinta(lin([(g * .115, 1.44), (g * .10, 1.32), (g * .05, 1.18), (g * .09, 1.03)], z=-1.))
    cinta(anillo(X, F, Q, W, 1.035), cierra=True)
    cinta(lin([(-.095, 1.255), (.095, 1.255)], 30))
    # bolsillos y parche en el pecho
    for g in (1, -1):
        p, n, w = lin([(g * .16, .74), (g * .16, .66)], 9)
        s = nrm(p[0] - p[-1])
        out.append(cojin(p[4] + n[4] * .010, np.cross(s, n[4]) * .055, s * .075, n[4] * .014, w[4], 'traje2'))
        out.append(cojin(p[1] + n[1] * .020, np.cross(s, n[1]) * .057, s * .022, n[1] * .008, w[1], 'traje2'))
    # caja de mandos del pecho, con dos ruedas y una pantallita
    p, n, w = lin([(0, 1.22), (0, 1.10)], 9)
    s = nrm(p[0] - p[-1]); u = np.cross(s, n[4]); o, k = p[4] + n[4] * .030, n[4]
    out.append(cojin(o, u * .085, s * .052, k * .030, w[4], 'gris', 16, 9))
    for x in (-.052, .052):
        out.append(torno(o + u * x - s * .014 + k * .029, k, [(.0001, .014), (.013, .014), (.015, .012), (.015, 0)], w[4], 'metal', 24))
    out.append(cubo(o + s * .018 + k * .030, u * .034, s * .013, k * .002, w[4], 'pantalla'))
    # mangueras: de la caja a la mochila, por debajo del brazo
    for g, m in ((1, 'manguera'), (-1, 'manguera_roja')):
        a = o + u * g * .075 - s * .02 + k * .015
        b = pt('Spine1', [g * .19, 1.16, .02]) + di('Spine1', [g, 0, 0]) * .035
        e = pt('Spine2', [g * .14, 1.24, -.20])
        C = np.array([a, a + k * .045 + u * g * .03, (a + b) / 2 + k * .07 + u * g * .05, b, (b + e) / 2 + di('Spine1', [g, 0, 0]) * .035, e])
        C = suave(remuestra(C, 70, False), 40, False)
        out.append(tubo(C, .0125 + .0022 * np.sign(np.sin(np.arange(70) * 2.2)), peso(Spine1=1, Spine2=1), m, 14))
    # mochila
    q, d, ar = pt('Spine2', [0, 1.27, -.235]), di('Spine2', [0, 0, -1]), di('Spine2', [0, 1, 0])
    la = np.cross(ar, d); w = peso(Spine2=1, Spine1=.4)
    out.append(cojin(q, la * .185, ar * .25, d * .085, w, 'blanco', 18, 8))
    out.append(cojin(q + d * .075 + ar * .09, la * .13, ar * .10, d * .030, w, 'gris', 14, 8))
    for g in (1, -1):
        C = np.array([q + d * .06 + la * g * .10 + ar * y for y in np.linspace(-.21, -.035, 12)])
        out.append(tubo(C, .034 * np.sqrt(np.clip(1 - np.linspace(-1, 1, 12) ** 6, .02, 1)), w, 'metal', 24))
    # guantes: con aro metálico en la muñeca
    for S, g in (('L', 1), ('R', -1)):
        t = lambda X, S=S: brazo_t(c, X, S)[0]
        Xg, Fg, Wg = funda(c, lambda X: np.where(es(X, S) & (np.abs(X[:, 0]) > .3), (t(X) - 1.80) * .3, -1), lambda X: .0045 + .010 * sm(2.10, 1.85, t(X)), 1, 2)
        w = Wg / Wg.sum(1, keepdims=True)
        out.append(dict(X=aplica(c, Xg, w, M), F=Fg, W=w, uv=Xg[:, [0, 1]] + Xg[:, [2, 2]] * .7, mat='guante', doble=True))
        e = nrm(P[f'Hand_{S}'] - P[f'Forearm_{S}'])
        q = P[f'Forearm_{S}'] + (P[f'Hand_{S}'] - P[f'Forearm_{S}']) * .87
        out.append(torno(pt(f'Twist_{S}', q), di(f'Twist_{S}', e), [(.036, -.020), (.050, -.020), (.053, -.017), (.053, -.004), (.049, -.002), (.049, .002), (.053, .004), (.053, .014), (.050, .017), (.036, .018)], peso(**{f'Twist_{S}': 1}), 'metal', 48))
    out += botas(c, M, .30, 'bota', 'suela', .016)
    # aro del cuello y casco: bola blanca abierta por delante, visera de cristal y dos focos
    w = peso(Spine2=1); e = nrm(np.array([0, 1, .20]))
    q = np.array([0, cue[1] - .005, cue[2] + .006])
    out.append(torno(pt('Spine2', q), di('Spine2', e), [(.085, -.030), (.122, -.030), (.127, -.026), (.127, -.010), (.120, -.007), (.120, -.002), (.127, .001), (.127, .014), (.122, .018), (.085, .018)], w, 'metal', 72))
    return out + casco(c, M)


CASCO = np.array([0, .100, .010])            # centro de la bola respecto al hueso de la cabeza


def casco(c, M, r=(.168, .185, .178)):
    P = c['P']
    o, r = P['Head'] + CASCO, np.array(r)
    w = peso(Head=1)
    n = 72
    U, V = np.meshgrid(np.linspace(-np.pi, np.pi, 2 * n + 1), np.linspace(-1.12, np.pi / 2, n + 1))
    q = np.stack([np.sin(U) * np.cos(V), np.sin(V), np.cos(U) * np.cos(V)], -1)
    # abertura: óvalo grande delante
    ab = np.array([1.02, .98])
    f = lambda q: (np.abs(np.arctan2(q[..., 0], np.maximum(q[..., 2], 1e-6))) / ab[0]) ** 2.4 + (np.abs(np.arcsin(q[..., 1]) - .02) / ab[1]) ** 2.4 + 9 * (q[..., 2] <= 0) - 1
    m = 2 * n + 1
    F = np.array([[j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i] for j in range(n) for i in range(2 * n)])
    Z = q.reshape(-1, 3)
    d = f(q).reshape(-1)
    # los puntos cercanos al óvalo se llevan justo a él para que el borde salga limpio
    F = F[(d[F] > 0).sum(1) >= 2]
    for i in np.unique(F):
        if d[i] < 0:
            a = Z[i].copy(); b = nrm(a - np.array([0, .02, 1]) * .35 * (a[2]))
            for _ in range(24):
                h = nrm((a + b) / 2)
                if f(h) < 0: a = h
                else: b = h
            Z[i] = b
    piezas = []
    uv = np.stack([U, V], -1).reshape(-1, 2) * .17
    for g, mat in ((1., 'blanco'), (.955, 'gris')):
        Ff, Zf, uf = compacta(F, Z, uv)
        piezas.append(orienta(dict(X=o + Zf * r * g, F=Ff, W=np.tile(w, (len(Zf), 1)), uv=uf, mat=mat), o))
        if g < 1:
            piezas[-1]['F'] = piezas[-1]['F'][:, ::-1]
    # marco del óvalo, visera y focos
    t = np.arange(120) / 120 * 2 * np.pi
    s = lambda v: np.sign(v) * np.abs(v) ** (2 / 2.4)
    az, el = ab[0] * s(np.sin(t)), ab[1] * s(np.cos(t)) + .02
    con = np.stack([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)], 1)
    piezas.append(tubo(o + con * r * .985, .0085, w, 'metal', 12, cierra=True))
    A, B = np.meshgrid(np.linspace(0, 1, 15), t)
    az, el = ab[0] * s(np.sin(B)) * A, (ab[1] * s(np.cos(B))) * A + .02
    v = np.stack([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)], -1).reshape(-1, 3)
    Fv = np.array([[i * 15 + j, i * 15 + j + 1, ((i + 1) % 120) * 15 + j + 1, ((i + 1) % 120) * 15 + j] for i in range(120) for j in range(14)])
    piezas.append(orienta(dict(X=o + v * r * [1., 1., 1.02], F=Fv, W=np.tile(w, (len(v), 1)), uv=np.stack([az, el], -1).reshape(-1, 2), mat='cristal'), o))
    for g in (1, -1):
        d = nrm(np.array([g * .80, .62, .35]))
        p = o + d * r * 1.02
        piezas.append(torno(p, [0, 0, 1], [(.0001, -.03), (.018, -.028), (.022, -.018), (.022, .028), (.019, .030), (.017, .026)], w, 'gris', 32))
        piezas.append(torno(p, [0, 0, 1], [(.017, .026), (.0001, .029)], w, 'foco', 32))
    for p in piezas:
        p['X'] = aplica(c, p['X'], p['W'], M)
    return piezas
