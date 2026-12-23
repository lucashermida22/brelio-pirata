"""Mati 3D: el traje. Mezcla de la clase Mati (mati3d.py): camiseta, pantalón, cinturones, chanclas, cuello y adornos. El dibujo de las telas está en sagrada/mati3d-telas.js."""
from mati3d_base import *

class Ropa:
    def campo_ropa(s, P, W):    # >0 dentro de la camiseta
        J = s.J; x, y, z = P.T; f = np.full(len(P), 9.); ib = lambda b: s.names.index(b); hem = 1.225 + .030 * np.abs(((np.arctan2(x, z) * 7 / TAU * 2) % 2) - 1) - .02 * sm(.05, -.05, z); f = np.minimum(f, y - hem)
        for S in 'LR':
            a, b = J[f'{S} UpperArm'], J[f'{S} Forearm']; d = nrm(b - a); t = (P - a) @ d / np.linalg.norm(b - a); r = np.linalg.norm(P - a - np.outer((P - a) @ d, d), axis=1); br = (np.sign(x) == np.sign(a[0])) & (t > .0) & (np.abs(x) > .20); ang = np.arctan2((P - a) @ np.array([0, 0, 1.]), (P - a) @ np.cross(d, [0, 0, 1.])); f = np.where(br, np.minimum(f, (.50 - t + .055 * (np.abs(((ang * 6 / TAU * 2) % 2) - 1) - .5)) * .3), f)
        cu = np.hypot(x / 1.12, z - J['Neck'][2] + .012) - .083 - .5 * np.maximum(0, 1.66 - y); f = np.minimum(f, np.where(y > 1.60, cu, 9)); v = np.abs(x) - .105 * (y - 1.445) / .20; f = np.where((z > .02) & (y > 1.44), np.minimum(f, v), f); return f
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
        C = np.array([[.088 * k, 1.665 - .165 * (1 - k * k) ** .75, 0] for k in t]); C[:, 2] = [pecho(x, y) + .010 for x, y, _ in C]; C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4; C[0], C[-1] = [-.108, 1.690, C[0, 2] - .035], [.108, 1.690, C[-1, 2] - .035]; b = np.abs(np.sin(np.linspace(0, 15 * np.pi, 120))); C2 = np.stack([np.interp(np.linspace(0, 1, 120), np.linspace(0, 1, 30), C[:, j]) for j in range(3)], 1); P, F = tubo(C2, .0024 + .0030 * b, 6); s.pon(Pieza(P, F, W, ORO, .5))
        c = C[15] + [0, -.004, .004]; cu = np.array([c + [.006 * np.sin(u * 2.4), -.052 * u, .004 * np.sin(u * 3)] for u in np.linspace(0, 1, 9)]); P, F = tubo(cu, .0095 * (1 - np.linspace(0, 1, 9) ** 1.6) + .0004, 8); s.pon(Pieza(P, F, W, BLANCO, .6))
        for S_, k0 in (('R', (.70, .80)), ('L', (.74,))):
            a, b = s.J[f'{S_} Forearm'], s.J[f'{S_} Hand']; d = nrm(b - a); e = nrm(np.cross(d, [0, 0, 1])); g = np.cross(d, e); q = s.V[s.us]; tq = (q - a) @ d / np.linalg.norm(b - a); lado = np.linalg.norm(q - a, axis=1) < .40
            for k in k0: z = q[lado & (np.abs(tq - k) < .05)]; o = a + (b - a) * k; c = z.mean(0); c = c + d * ((o - c) @ d); r = np.linalg.norm((z - c) - np.outer((z - c) @ d, d), axis=1); h = np.arange(26) / 26 * TAU; ang = np.arctan2((z - c) @ g, (z - c) @ e); R = np.array([r[np.abs((ang - v + np.pi) % TAU - np.pi) < .5].max() for v in h]) + .006; C = c + e * (np.cos(h) * R)[:, None] + g * (np.sin(h) * R)[:, None]; P, F = tubo(C, .0062, 7, True, tuple(d)); s.pon(Pieza(P, F, s.w(**{f'{S_}_Forearm': .55, f'{S_}_Hand': .45}) if k > .9 else s.w(**{f'{S_}_Forearm': 1}), ORO, .7))
