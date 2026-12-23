"""Piezas para levantar casas: cajas, tubos, tejados. Todo en metros; cada vértice lleva su material, su desgaste y cuánta luz propia tiene."""
import numpy as np
CAPAS = ['madera', 'tabla', 'bermellon', 'yeso', 'teja', 'muro', 'losa', 'adoquin', 'papel', 'celosia', 'farol', 'bronce', 'cerezo', 'pino', 'suelo', 'roca']
TAM = dict(madera=2.2, tabla=2.4, bermellon=2.6, yeso=4., teja=2.2, muro=3.6, losa=3.2, adoquin=3., papel=1.8, celosia=1.8, farol=1., bronce=1.5, cerezo=1.2, pino=1.6, suelo=4., roca=9.)
ID = {k: i for i, k in enumerate(CAPAS)}

def giro(y=0., x=0., z=0.):
    cy, sy, cx, sx, cz, sz = np.cos(y), np.sin(y), np.cos(x), np.sin(x), np.cos(z), np.sin(z)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])

class Malla:
    def __init__(s): s.t = []; s.luces = []; s.faroles = []; s.humo = []; s.telas = []; s.gato = []
    def pon(s, V, N, UV, I, capa, tono=1., emi=0.):
        n = len(V); s.t.append((np.asarray(V, np.float64), np.asarray(N, np.float64), np.asarray(UV, np.float64), np.asarray(I, np.int64), np.full(n, ID[capa] if isinstance(capa, str) else capa), np.broadcast_to(tono, n).astype(float), np.broadcast_to(emi, n).astype(float)))
    def une(s, o, p=(0, 0, 0), R=None, esc=1.):
        """Mete otra malla girada y movida."""
        R = np.eye(3) if R is None else R; p = np.asarray(p, float); f = lambda q: (R @ (np.asarray(q, float) * esc)) + p
        for V, N, U, I, c, t, e in o.t: s.t.append((V * esc @ R.T + p, N @ R.T, U, I, c, t, e))
        s.luces += [(f(q), k, r) for q, k, r in o.luces]; s.faroles += [(f(q), e * esc, t) for q, e, t in o.faroles]; s.humo += [f(q) for q in o.humo]; s.telas += [(f(a), R @ np.asarray(b, float) * esc, h * esc, t) for a, b, h, t in o.telas]; s.gato += [(f(q), R) for q in o.gato]; return s
    def junta(s):
        o = np.cumsum([0] + [len(x[0]) for x in s.t]); return [np.concatenate([x[k] for x in s.t]) for k in (0, 1, 2)] + [np.concatenate([x[3] + a for x, a in zip(s.t, o)])] + [np.concatenate([x[k] for x in s.t]) for k in (4, 5, 6)]

    def rejilla(s, P, capa, uv=None, dentro=False, tono=1., emi=0.):
        """P[i, j] puntos de una superficie; la cara mira a (dP/dj x dP/di)."""
        P = np.asarray(P, float); n, m = P.shape[:2]; du = np.gradient(P, axis=0) if n > 1 else 0; dv = np.gradient(P, axis=1); N = np.cross(dv, du); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12; T = TAM[capa]
        if uv is None: a = np.concatenate([np.zeros((1, m)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); b = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1); uv = np.stack([a, b], 2) / T
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); q = (i * m + j).ravel(); I = np.concatenate([np.stack([q, q + 1, q + m + 1], 1), np.stack([q, q + m + 1, q + m], 1)])
        if dentro: I = I[:, ::-1]; N = -N
        s.pon(P.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2), I, capa, np.asarray(tono).ravel() if np.ndim(tono) else tono, emi)
    def cara(s, p, a, b, capa, paso=99., tono=1., emi=0., uv0=None, entero=False):
        """Rectángulo con esquina p y lados a, b (mira a a x b). entero: la foto cabe justa un número entero de veces."""
        p, a, b = (np.asarray(q, float) for q in (p, a, b)); la, lb = np.linalg.norm(a), np.linalg.norm(b); n, m = max(1, int(np.ceil(la / paso))), max(1, int(np.ceil(lb / paso))); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, m + 1), indexing='ij'); P = p + u[..., None] * a + v[..., None] * b; T = TAM[capa]
        o = (p[[0, 2]].sum() * .37 % 1, p[1] * .31 % 1) if uv0 is None else uv0
        UV = np.stack([u * max(1, round(la / (T / 2))) , 1 - v], 2) if entero else np.stack([u * la / T + o[0], 1 - (v * lb / T + o[1])], 2); N = np.cross(a, b); N /= np.linalg.norm(N); i, j = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); q = (i * (m + 1) + j).ravel(); k = m + 1
        s.pon(P.reshape(-1, 3), np.broadcast_to(N, (P.shape[0] * P.shape[1], 3)), UV.reshape(-1, 2), np.concatenate([np.stack([q, q + k, q + k + 1], 1), np.stack([q, q + k + 1, q + 1], 1)]), capa, tono, emi)
    def caja(s, c, t, capa, R=None, paso=99., tono=1., sin='', veta=None, emi=0.):
        """Centro, tamaño. sin: caras que no hacen falta (x X y Y z Z). La veta va por el lado largo."""
        c, t = np.asarray(c, float), np.asarray(t, float) / 2; R = np.eye(3) if R is None else R; la = int(np.argmax(t)) if veta is None else veta
        for e in range(3):
            for g in (-1, 1):
                if 'xyz'[e] in sin and g < 0 or 'XYZ'[e] in sin and g > 0: continue
                a, b = (e + 1) % 3, (e + 2) % 3; A, B = np.zeros(3), np.zeros(3); A[a] = 2 * t[a]; B[b] = 2 * t[b]
                if g < 0: A, B, a, b = B, A, b, a
                p = -A / 2 - B / 2; p[e] = g * t[e]
                if b == la and capa in ('madera', 'tabla', 'bermellon'):        # la foto lleva la veta en horizontal
                    p, A, B = p + B, -B, A
                p, A, B = R @ p + c, R @ A, R @ B; s.cara(p, A, B, capa, paso, tono, emi)
    def tubo(s, a, b, r0, r1, capa, n=10, tapa=True, tono=1., m=1, abomba=0., emi=0.):
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; l = np.linalg.norm(d); d /= l; x = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x); w = np.linspace(0, 2 * np.pi, n + 1); q = np.linspace(0, 1, m + 1); r = r0 + (r1 - r0) * q + abomba * np.sin(q * np.pi); C = np.cos(w)[:, None, None] * x + np.sin(w)[:, None, None] * y
        P = a + d * l * q[None, :, None] + C * r[None, :, None]; T = TAM[capa]; k = max(1, round(2 * np.pi * max(r0, r1) / T)); UV = np.stack(np.broadcast_arrays(q[None] * l / T, w[:, None] / (2 * np.pi) * k) if capa in ('madera', 'tabla', 'bermellon') else np.broadcast_arrays(w[:, None] / (2 * np.pi) * k, q[None] * l / T), 2); s.rejilla(P, capa, UV, dentro=True, tono=tono, emi=emi)
        if tapa:
            for o, g, r in ((b, 1, r1), (a, -1, r0)):
                if r < .01: continue
                V = np.concatenate([[o], o + C[:, 0] * r]); i = np.arange(1, n + 1); I = np.stack([np.zeros(n, int), i, i + 1], 1); s.pon(V, np.broadcast_to(d * g, V.shape), np.stack([V @ x, V @ y], 1) / T, I if g > 0 else I[:, ::-1], capa, tono, emi)
    def barrido(s, P, w, h, capa, tono=1.):
        """Viga de sección w x h a lo largo de puntos (cumbreras curvas, dintel del torii)."""
        P = np.asarray(P, float); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); l = np.cross(d, [0, 1., 0]); l /= np.linalg.norm(l, axis=1, keepdims=True); u = np.cross(l, d); w = np.broadcast_to(w, len(P))[:, None] / 2; h = np.broadcast_to(h, len(P))[:, None]; E = [P - l * w, P - l * w + u * h, P + l * w + u * h, P + l * w]
        for i in range(4): s.rejilla(np.stack([E[i], E[(i + 1) % 4]], 1), capa, tono=tono)
        for k, g in ((0, 1), (-1, -1)): q = [e[k] for e in E]; q = q if g > 0 else q[::-1]; s.pon(q, np.broadcast_to(-d[k] * g, (4, 3)), np.array([[0, 0], [0, 1], [1, 1], [1, 0]]) * .2, [[0, 2, 1], [0, 3, 2]], capa, tono)

    # ---------- tejados ----------
    def faldon(s, A, B, C, D, cae, sube=0., n=9, m=7, grueso=.16, cabios=.45, vuelo=1., tejas=True, tono=1.):
        """Un agua: cumbrera A-B, alero D-C. cae: cuánto se hunde la curva; sube: cuánto se levantan las puntas del alero."""
        A, B, C, D = (np.asarray(q, float) for q in (A, B, C, D)); u = np.linspace(0, 1, n); u = .5 + .5 * np.sign(u - .5) * np.abs(2 * u - 1) ** .8; q = np.linspace(0, 1, m); uu, ss = np.meshgrid(u, q, indexing='ij')
        def pto(uu, ss): P = (A + (B - A) * uu[..., None]) * (1 - ss[..., None]) + (D + (C - D) * uu[..., None]) * ss[..., None]; P[..., 1] += -cae * ss * (1 - ss) * 4 + sube * np.abs(2 * uu - 1) ** 4 * ss ** 2; return P
        P = pto(uu, ss); dirA = (C - D) / np.linalg.norm(C - D); lar = np.linalg.norm((C + D - A - B) / 2); T = TAM['teja']; UV = np.stack([(P - D) @ dirA / T, ss * lar / T], 2); s.rejilla(P, 'teja', UV, tono=tono)
        Q = P.copy(); Q[..., 1] -= grueso; s.rejilla(Q, 'madera', dentro=True, tono=.8); s.rejilla(np.stack([P[:, -1], Q[:, -1]], 1), 'madera')
        for k, d in ((0, False), (-1, True)): s.rejilla(np.stack([P[k], Q[k]], 1), 'madera', dentro=d)
        L = np.linalg.norm(C - D)
        if tejas:        # remates redondos del alero, uno por canal
            k = int(L / .55); x = (np.arange(k) + .5) / k; e = pto(x, np.ones(k)); w = np.linspace(0, 2 * np.pi, 7)[:-1]; fu = np.cross([0, 1., 0], dirA); fu = fu if fu @ (D - A) > 0 else -fu; V = (e[:, None] + fu * .05 + .085 * (np.cos(w)[None, :, None] * dirA + np.sin(w)[None, :, None] * np.array([0, 1., 0])) + [0, .01, 0]).reshape(-1, 3); b = np.arange(k)[:, None, None] * 6; I = (b + np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]])).reshape(-1, 3); I = I if np.cross(dirA, [0, 1., 0]) @ fu > 0 else I[:, ::-1]; s.pon(V, np.broadcast_to(fu, V.shape), np.tile(np.stack([np.cos(w), np.sin(w)], 1) * .02 + .06, (k, 1)), I, 'teja', tono)
        if cabios:
            k = max(2, int(L / cabios)); x = (np.arange(k) + .5) / k; si = max(0., 1 - vuelo / lar)
            for y in x:
                a = pto(np.array(y), np.array(si)); b = pto(np.array(y), np.array(.985)); a[1] -= grueso + .06; b[1] -= grueso + .06; d = b - a; l = np.linalg.norm(d); d /= l; z = np.cross(d, [0, 1., 0]); z /= np.linalg.norm(z); R = np.stack([z, np.cross(d, z) * -1, d], 1); R[:, 1] = np.cross(R[:, 2], R[:, 0]); s.caja((a + b) / 2, (.085, .11, l), 'madera', R, sin='zY', tono=.95)
    def cumbrera(s, P, w=.34, h=.42, puntas=True, tono=.9):
        s.barrido(P, w, h, 'teja', tono); q = np.asarray(P, float) + [0, h, 0]; s.barrido(q, w * .55, .14, 'teja', tono * .9)
        if puntas:
            for k, o in ((0, 1), (-1, -2)):
                d = q[k] - q[o]; d[1] = 0; d /= np.linalg.norm(d); R = giro(np.arctan2(d[0], d[2])); s.caja(q[k] + d * .06 + [0, -.05, 0], (w * 1.7, h * 1.7, .16), 'teja', R, tono=.75); s.caja(q[k] + d * .06 + [0, h * .95, 0], (w * .7, h * .7, .12), 'teja', R, tono=.75)
    def dosaguas(s, w, d, y, h, vuelo=1.1, lados=.8, cae=.12, sube=.12, **k):
        """Cumbrera a lo largo de X. w, d: la casa; y: alto del alero."""
        a, b = w / 2 + lados, d / 2 + vuelo; ba = h * vuelo / (d / 2); c = y + h; e = y - ba * .75
        s.faldon((-a, c, 0), (a, c, 0), (a, e, b), (-a, e, b), cae, sube, vuelo=vuelo, **k); s.faldon((a, c, 0), (-a, c, 0), (-a, e, -b), (a, e, -b), cae, sube, vuelo=vuelo, **k); x = np.linspace(-a, a, 7); s.cumbrera(np.stack([x, c - .05 + .10 * (x / a) ** 4, x * 0], 1))
        for g in (-1, 1):        # tabla de remate y triángulo del hastial
            u, v = np.meshgrid(np.linspace(-1, 1, 13), np.linspace(0, 1, 7), indexing='ij'); H = h - .12; s.rejilla(np.stack([u * 0 + g * w / 2, y + v * H, u * (1 - v) * d / 2], 2), 'yeso', dentro=g < 0, tono=.95)
            pie = [(0., 0., .97)] + [(q * d / 2, 0., 1 - abs(q)) for q in (-.62, -.31, .31, .62)]      # entramado: pies derechos y dos tirantes
            for z, y0, l in pie: s.caja((g * (w / 2 + .02), y + H * l / 2, z), (.09, H * l, .15), 'madera', sin='yY', tono=.85)
            for q in (.04, .46): s.caja((g * (w / 2 + .035), y + H * q, 0), (.11, .17, d * (1 - q)), 'madera', sin='zZ', tono=.85)
            for f in (-1, 1): q = np.linspace(0, 1, 6); P = np.stack([q * 0 + g * (a - .06), c - (c - e) * q - cae * q * (1 - q) * 4 - .33 + sube * q ** 2, f * b * q], 1); s.barrido(P if f > 0 else P[::-1], .07, .3, 'madera', .9)
    def cuatroaguas(s, a, d, a2, d2, y, h, cae=.3, sube=.55, vuelo=1.5, n=11, esq=True, **k):
        """Alero de medio ancho a y medio fondo d; arriba, a2 y d2."""
        e = y; c = y + h
        for (x0, z0), (x1, z1), (X0, Z0_), (X1, Z1) in (((-a, d), (a, d), (-a2, d2), (a2, d2)), ((a, d), (a, -d), (a2, d2), (a2, -d2)), ((a, -d), (-a, -d), (a2, -d2), (-a2, -d2)), ((-a, -d), (-a, d), (-a2, -d2), (-a2, d2))):
            s.faldon((X0, c, Z0_), (X1, c, Z1), (x1, e, z1), (x0, e, z0), cae, sube, n=n, vuelo=vuelo, **k)
        if esq:
            q = np.linspace(0, 1, 7)
            for gx in (-1, 1):
                for gz in (-1, 1): P = np.stack([gx * (a2 + (a - a2) * q), c - h * q - cae * q * (1 - q) * 4 + sube * q ** 2 + .02, gz * (d2 + (d - d2) * q)], 1); P = P[:-1] if len(P) > 4 else P; s.cumbrera(P[::-1], .24, .26, puntas=False); s.caja(P[-1] + [0, .3, 0], (.3, .5, .3), 'teja', giro(np.pi / 4 * gx * gz), tono=.75)
