"""Jaime I a caballo, paso 5: casco coronado, dragón alado, espada, vaina, silla de guerra, estribos, espuelas y virotazo. Todo modelado aquí."""
import bpy
import numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ana_jinete_malla import grid, une, orienta, nrm, tau, K, IX, KEEP, rot, normales, top4, gaussian_filter1d
from ana_jinete_tela import ZAGA, DELAN
ACERO, ORO, ROJO, CUERO, MADERA, OSCURO, RUBI, ESME = (.56, .56, .55), (.95, .62, .20), (.30, .018, .020), (.085, .040, .020), (.13, .06, .028), (.05, .05, .055), (.45, .004, .015), (.01, .22, .08)
# alfa de color = tipo: 10 acero pulido · 40 oro · 70 cuero · 100 madera · 130 piedra preciosa · 160 forro oscuro · 190 plumas
A_, O_, C_, M_, G_, F_, P_ = 10, 40, 70, 100, 130, 160, 190

class Cosas:
    def __init__(s, H): s.H = H
    def pon(s, P, F, col, tipo, hueso=None, uv=None, **k): P = np.asarray(P, float); return s.H.cosa(P, F, np.zeros((len(P), 2)) if uv is None else uv, col, tipo, hueso=hueso, **k)
def torno(perfil, n=48, sx=1., sz=1.):          # (r, y) alrededor de Y
    p = np.asarray(perfil, float); a = np.linspace(0, tau, n + 1); Q = np.stack([p[:, :1] * np.sin(a)[None] * sx, np.repeat(p[:, 1:], n + 1, 1), p[:, :1] * np.cos(a)[None] * sz], -1); return Q
def tubo(path, r, n=10, tapa=True):
    p = np.asarray(path, float); r = np.broadcast_to(np.asarray(r, float), (len(p),)); d = nrm(np.gradient(p, axis=0)); up = np.array([0, 1., 0]) if abs(d[:, 1]).mean() < .8 else np.array([0, 0, 1.]); b = np.cross(d, up); b = nrm(b); c = np.cross(b, d); a = np.linspace(0, tau, n + 1); Q = p[:, None] + (np.cos(a)[None, :, None] * b[:, None] + np.sin(a)[None, :, None] * c[:, None]) * r[:, None, None]
    if tapa: Q = np.concatenate([np.repeat(p[:1, None], n + 1, 1), Q, np.repeat(p[-1:, None], n + 1, 1)])
    P = Q.reshape(-1, 3); F = grid(Q); s = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); m = P[F].mean(1); i = np.argmin(((m[:, None] - p[None]) ** 2).sum(-1), 1); return P, (F if ((m - p[i]) * s).sum() > 0 else F[:, ::-1])
def bola(c, r, n=10): th = np.linspace(0, np.pi, n); ph = np.linspace(0, tau, 2 * n); r = np.broadcast_to(r, (3,)); Q = np.array([[c + r * [np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)] for b in ph] for a in th]); P = Q.reshape(-1, 3); return P, orienta(P, grid(Q), lambda m: np.asarray(c))
def placa2(cont, g, ej, o):                     # contorno plano (N,2) convexo en estrella → placa de grosor g con bisel; ej = (ex, ey, en), o origen
    c = np.asarray(cont, float); n = len(c); m = c.mean(0); ex, ey, en = ej; R = []
    for k, z in ((0., .5), (.78, .5), (1., .18), (1., -.18), (.78, -.5), (0., -.5)): q = m + (c - m) * k; R.append(o + q[:, :1] * ex + q[:, 1:] * ey + z * g * en)
    Q = np.stack(R); Q = np.concatenate([Q, Q[:, :1]], 1); P = Q.reshape(-1, 3); F = grid(Q); ce = o + m[0] * ex + m[1] * ey; f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); return P, (F if ((P[F].mean(1) - ce) * f).sum() > 0 else F[:, ::-1])

def casco(S):
    H = S.H; e = H.ojo('LEye'); h = H.b('Head'); yo, zc = e[1], h[2] + .008; L = []; a = np.linspace(0, tau, 97); borde = lambda q: yo + .036 + .010 * np.cos(q * 2) * .5 - .034 * np.clip(-np.cos(q), 0, 1) ** 1.2 - .016 * np.sin(q) ** 2    # más alto en la frente, bajo en la nuca
    ax, az, ay = .1015, .1235, .125; yt = yo + .040
    def sup(q, t, o=0.): yb = borde(q); y0 = max(yb, -9) ; ph = t * np.pi / 2; c, s_ = np.cos(ph) ** .92, np.sin(ph); return np.array([(ax + o) * np.sin(q) * c, yb + (yt + ay + o - yb) * s_, zc + (az + o) * np.cos(q) * c])
    T = np.linspace(0, 1, 26); Q = np.array([[sup(q, t) for q in a] for t in T]); P = Q.reshape(-1, 3); F = orienta(P, grid(Q), lambda m: np.array([0, yt, zc])); uv = np.stack(np.broadcast_arrays(a[None] / tau, T[:, None]), -1).reshape(-1, 2); L.append(S.pon(P, F, ACERO, A_, 'Head', uv)); Qi = np.array([[sup(q, t, -.004) for q in a] for t in T[:14]]); P = Qi.reshape(-1, 3); L.append(S.pon(P, orienta(P, grid(Qi), lambda m: np.array([0, yt, zc]))[:, ::-1], OSCURO, F_, 'Head'))
    P, F = tubo([sup(q, 0, 0.) for q in a], .0032, 8, False); L.append(S.pon(P, F, ACERO, A_, 'Head'))
    # nervio central y remaches
    for an, b0, b1 in ((0, .10, 1.), (np.pi, .06, 1.)): P, F = tubo([sup(an, t, .001) for t in np.linspace(b0, b1, 18)], .0042, 8); L.append(S.pon(P * [1.0, 1, 1], F, ACERO, A_, 'Head'))
    # corona: aro con molduras, piedras, florones y puntas
    banda = lambda q, y, o: sup(q, 0, 0) * [0, 0, 0] + np.array([(ax + o) * np.sin(q), borde(q) + .010 + y, zc + (az + o) * np.cos(q)]); pr = [(0, .0030), (0, .0075), (.004, .0088), (.007, .0060), (.024, .0060), (.027, .0088), (.031, .0075), (.031, .0030)]; Q = np.array([[banda(q, y, o) for q in a] for y, o in pr]); P = Q.reshape(-1, 3); L.append(S.pon(P, orienta(P, grid(Q), lambda m: m * [0, 1, 0] + [0, 0, zc]), ORO, O_, 'Head'))
    flor = np.array([(-.006, 0), (-.0055, .010), (-.013, .013), (-.0185, .021), (-.0145, .029), (-.007, .0265), (-.0085, .037), (0, .054), (.0085, .037), (.007, .0265), (.0145, .029), (.0185, .021), (.013, .013), (.0055, .010), (.006, 0)]); pico = np.array([(-.0045, 0), (-.0035, .012), (-.0062, .019), (0, .029), (.0062, .019), (.0035, .012), (.0045, 0)])
    for i in range(16):
        q = tau * (i + 0) / 16; n = nrm(np.array([np.sin(q) / ax, 0, np.cos(q) / az])); ex = np.cross([0, 1., 0], n); ey = nrm(np.array([0, 1., 0]) + n * .10); o = banda(q, .029, .0052); P, F = placa2((flor * [1., 1.12]) if i % 2 == 0 else pico, .0034, (ex, ey, n), o); L.append(S.pon(P, F, ORO, O_, 'Head'))
        P, F = bola(banda(q, .0155, .0066), np.array([.0052, .0052, .0052]) if i % 2 else np.array([.0068, .0075, .0068]), 7); L.append(S.pon(P, F, (.75, .70, .62) if i % 2 else (RUBI if i % 4 == 0 else ESME), G_, 'Head'))
        P, F = bola(o + ey * (.0635 if i % 2 == 0 else .0315), .0034, 6); L.append(S.pon(P, F, (.75, .70, .62) if i % 2 == 0 else ORO, G_ if i % 2 == 0 else O_, 'Head'))
    s_ = np.array([0, yt + ay, zc]); S.cima = s_; S.sup = sup; return L

def dragon(S):
    """dragón alado agazapado sobre el yelmo: volumen por distancias suavizadas y cubos marchantes; alas en membrana con dedos"""
    from skimage.measure import marching_cubes
    h = .0024; X = np.arange(-.075, .0751, h); Y = np.arange(-.03, .245, h); Z = np.arange(-.17, .18, h); G = np.stack(np.meshgrid(X, Y, Z, indexing='ij'), -1).astype(np.float32); D = np.full(G.shape[:3], 9., np.float32)
    def cap(a, b, ra, rb, k=.010, sx=1.):
        nonlocal D
        a, b = np.array(a, np.float32), np.array(b, np.float32); p = G - a; ba = b - a; t = np.clip((p @ ba) / (ba @ ba), 0, 1); q = p - t[..., None] * ba; q[..., 0] /= sx; d = np.sqrt((q ** 2).sum(-1)) - (ra + (rb - ra) * t); u = np.clip(.5 + .5 * (D - d) / k, 0, 1); D = D * (1 - u) + d * u - k * u * (1 - u)
    def linea(P, R, k=.010, sx=1.):
        for i in range(len(P) - 1): cap(P[i], P[i + 1], R[i], R[i + 1], k, sx)
    f = lambda K_, n: np.stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(K_)), np.array(K_, float)[:, c]) for c in range(3)], 1); sm = lambda P: np.stack([gaussian_filter1d(P[:, c], 1.6, mode='nearest') for c in range(3)], 1)
    linea(sm(f([(0, .012, -.055), (0, .030, -.030), (0, .045, .002), (0, .058, .028)], 14)), np.interp(np.linspace(0, 1, 14), [0, .4, .8, 1], [.022, .027, .029, .024]))             # tronco
    linea(sm(f([(0, .060, .030), (0, .092, .052), (0, .128, .046), (0, .158, .050), (0, .172, .072)], 18)), np.interp(np.linspace(0, 1, 18), [0, .35, .7, 1], [.026, .017, .013, .014]))   # cuello en ese
    linea([(0, .173, .070), (0, .171, .090), (0, .164, .112), (0, .160, .126)], [.0165, .0135, .0095, .0080], .006); linea([(0, .163, .078), (0, .149, .098), (0, .141, .116)], [.0105, .0068, .0045], .005)       # cráneo, hocico y mandíbula abierta
    for s in (1, -1):
        linea([(s * .009, .182, .070), (s * .017, .194, .050), (s * .021, .204, .026)], [.0052, .0040, .0012], .004); linea([(s * .010, .180, .086), (s * .0125, .184, .078)], [.0048, .0042], .003); linea([(s * .014, .168, .064), (s * .026, .170, .046)], [.0050, .0012], .004); cap((s * .0045, .167, .124), (s * .0045, .168, .120), .0032, .0032, .003)
        linea([(s * .022, .046, .024), (s * .036, .034, .044), (s * .034, .010, .052), (s * .033, .002, .070)], [.0125, .0095, .0070, .0055], .006); linea([(s * .020, .022, -.045), (s * .040, .032, -.024), (s * .040, .006, -.036), (s * .040, -.002, -.014)], [.0155, .0125, .0075, .0060], .007)
        for u in (-1, 0, 1): linea([(s * .033 + u * .005, .001, .068), (s * .033 + u * .008, -.006, .084)], [.0040, .0012], .003); linea([(s * .040 + u * .005, -.003, -.014), (s * .040 + u * .008, -.010, .002)], [.0042, .0012], .003)
    linea(sm(f([(0, .014, -.052), (0, .004, -.085), (0, -.006, -.112), (.012, .008, -.138), (.016, .040, -.146), (.006, .064, -.132), (-.006, .062, -.112)], 26)), np.linspace(.020, .0035, 26), .006); linea([(-.006, .062, -.112), (-.010, .054, -.098), (-.012, .046, -.104)], [.0055, .0040, .0010], .003)
    for i, (y, z) in enumerate([(.189, .058), (.176, .036), (.156, .030), (.134, .026), (.112, .030), (.090, .022), (.078, .004), (.066, -.016), (.052, -.036), (.036, -.058), (.024, -.080), (.013, -.100)]): cap((0, y - .010, z + .003), (0, y + .004, z - .010), .0055, .0010, .004, .5)
    esc = np.sin(G[..., 1] * 900 + np.sin(G[..., 2] * 700) * 1.2) * np.sin(G[..., 2] * 820) * .00055; D = D + esc * (G[..., 1] < .175); V, F, _, _ = marching_cubes(D, 0); V = V * h + [X[0], Y[0], Z[0]]; F = orienta(V, F, lambda m: m * [0, 0, 0] + [0, .05, 0]); me = bpy.data.meshes.new('d'); me.from_pydata(V.tolist(), [], F.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob)
    for q in (.0,): m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2
    m = ob.modifiers.new('x', 'DECIMATE'); m.ratio = 9500 / len(F); ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); V = np.array([v.co for v in ev.vertices]); F = np.array([t.vertices for t in ev.loop_triangles]); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); vol = (V[F].mean(1) * fn).sum(); F = F if vol > 0 else F[:, ::-1]; L = [(V, F)]
    for s in (1, -1):                            # alas: hombro, codo, muñeca y cuatro dedos
        h0, co, mu = np.array([s * .020, .062, .006]), np.array([s * .052, .105, -.030]), np.array([s * .078, .172, -.012]); tips = [np.array([s * .118, .252, -.060]), np.array([s * .150, .196, -.092]), np.array([s * .146, .130, -.104]), np.array([s * .098, .072, -.098]), np.array([s * .026, .040, -.060])]
        L.append(tubo(sm(f([h0, co, mu], 12)), np.linspace(.0105, .0065, 12), 9)); L.append(tubo([mu, mu + [s * .006, .022, .012], mu + [s * .010, .032, .024]], [.0055, .0035, .0005], 7)); dedos = []
        for t_ in tips[:4]: q = np.linspace(0, 1, 12)[:, None]; b = mu * (1 - q) + t_ * q + np.array([s * .012, .010, -.004]) * (4 * q * (1 - q)); dedos.append(b); L.append(tubo(b, np.linspace(.0048, .0012, 12), 7))
        q = np.linspace(0, 1, 12)[:, None]; dedos.append(np.where(q < .5, mu * (1 - 2 * q) + co * 2 * q, co * (2 - 2 * q) + tips[4] * (2 * q - 1)))
        for A, B in zip(dedos[:-1], dedos[1:]):
            m = 9; Q = np.zeros((12, m, 3)); u = np.linspace(0, 1, m)
            for i in range(12): t_ = i / 11; Q[i] = A[i] * (1 - u[:, None]) + B[i] * u[:, None]; c = 4 * u * (1 - u); Q[i] -= (nrm((A[-1] + B[-1]) / 2 - mu) * (.026 * t_ ** 2.2))[None] * c[:, None] ; Q[i] += np.array([-s * .004, 0, .010]) * (c * t_)[:, None]
            for o in (0, .0016): P = Q.reshape(-1, 3) + np.array([0, 0, -o]); g = grid(Q); L.append((P, g if o else g[:, ::-1]))
    R = []
    for P, F in L: R.append(S.pon(P * [.98, 1.0, .98] + S.cima + [0, -.012, .0], F, ORO, O_, 'Head'))
    return R

def espada(S, pose):
    """en el puño derecho: pose = (centro, hoja, plano) en reposo"""
    c, b, n = pose; l = np.cross(b, n); M = lambda P: c + np.asarray(P)[:, :1] * l + np.asarray(P)[:, 1:2] * b + np.asarray(P)[:, 2:] * n; L = []; y = np.concatenate([np.linspace(.082, .80, 14), [.86, .905, .935, .952]]); w = np.concatenate([np.linspace(.0265, .0175, 14), [.0150, .0105, .0055, .0003]]); pr = np.array([(-1, 0), (-.78, .42), (-.34, .95), (-.22, .72), (0, .58), (.22, .72), (.34, .95), (.78, .42), (1, 0), (.78, -.42), (.34, -.95), (.22, -.72), (0, -.58), (-.22, -.72), (-.34, -.95), (-.78, -.42), (-1, 0)]); Q = np.array([[(q[0] * w_, y_, q[1] * .0030 * (1 if y_ < .8 else max(.05, (.955 - y_) / .155)) * (1 if y_ < .66 else 1)) for q in pr] for y_, w_ in zip(y, w)]); P = Q.reshape(-1, 3); L.append(S.pon(M(P), orienta(P, grid(Q), lambda m: m * [0, 1, 0]), ACERO, A_, 'R Hand', np.stack([P[:, 0] * 10 + .5, P[:, 1]], 1)))
    g = np.linspace(-1, 1, 15); P, F = tubo(np.stack([g * .108, .071 + .010 * abs(g) ** 2.5, 0 * g], 1), .0075 + .0035 * abs(g) ** 3, 10); L.append(S.pon(M(P), F, ORO, O_, 'R Hand')); y = np.linspace(-.062, .064, 40); P, F = tubo(np.stack([0 * y, y, 0 * y], 1), .0128 + .0012 * np.cos(y * 900) + .0022 * np.cos(np.clip((y + 0) / .064, -1, 1) * 1.6), 12); L.append(S.pon(M(P), F, ROJO, C_, 'R Hand'))
    Q = torno([(.0005, .011), (.016, .011), (.024, .0085), (.0275, .004), (.0275, -.004), (.024, -.0085), (.016, -.011), (.0005, -.011)], 28); P = Q.reshape(-1, 3)[:, [0, 2, 1]] + [0, -.088, 0]; L.append(S.pon(M(P), orienta(P, grid(Q), lambda m: np.array([0, -.088, 0])), ORO, O_, 'R Hand')); return L

def vaina(S):
    L = []; hp = S.H.b('Pelvis'); a = hp + [.262, .070, .085]; d = nrm(np.array([.26, -.52, -.82])); p = a + d * np.linspace(0, .90, 16)[:, None] + np.array([0, -1, 0]) * (np.linspace(0, 1, 16)[:, None] ** 2) * .03; pr = np.array([(np.cos(q) * .0285, np.sin(q) * .0115) for q in np.linspace(0, tau, 19)]); l = nrm(np.cross(d, [1., .2, 0])); m = np.cross(d, l); esc = np.concatenate([np.linspace(1, .74, 14), [.55, .06]])
    Q = np.array([[p_ + (q[0] * l + q[1] * m) * e for q in pr] for p_, e in zip(p, esc)]); P = Q.reshape(-1, 3); L.append(S.pon(P, orienta(P, grid(Q), lambda x: a + d * ((x - a) @ d)[:, None]), ROJO, C_, 'Pelvis'))
    for i0, i1 in ((0, 1.2), (4.2, 5.0), (12.6, 15)):
        u = np.linspace(i0, i1, 6); pp = np.stack([np.interp(u, np.arange(16), p[:, c]) for c in range(3)], 1); ee = np.interp(u, np.arange(16), esc) + .10; ee[0] -= .06; Q = np.array([[p_ + (q[0] * l + q[1] * m * 1.2) * e for q in pr] for p_, e in zip(pp, ee)]); P = Q.reshape(-1, 3); L.append(S.pon(P, orienta(P, grid(Q), lambda x: a + d * ((x - a) @ d)[:, None]), ORO, O_, 'Pelvis'))
    for q in ((.02, .02), (.30, -.10)): t = np.linspace(0, 1, 10)[:, None]; e = hp + [.13, .098, q[1] + .10]; P, F = tubo((e * (1 - t) + (a + d * q[0]) * t) + np.array([.03, .01, 0]) * (4 * t * (1 - t)), .0055, 8); L.append(S.pon(P, F, CUERO, C_, 'Pelvis'))
    return L

def silla(S):
    L = []; b = len(KEEP)                        # hueso fijo «Silla» = índice siguiente
    for Fn, sg, zc in ((ZAGA, -1, -.075), (DELAN, 1, .165)):
        Q = Fn(54, 12); P = Q.reshape(-1, 3); F = grid(Q); F = orienta(P, F, lambda m: (lambda r: np.stack([m[:, 0], m[:, 1], m[:, 2]], 1) * 0 + np.stack([0 * m[:, 0], 0 * m[:, 1] + .05, 0 * m[:, 2] + zc], 1))(0)); n = Q.shape[1]; col = np.zeros((len(P), 3)); k = np.tile(np.arange(n), len(Q)); fuera = k < 12; col[:] = CUERO; col[fuera] = ROJO; c = S.pon(P, F, col, C_, b); uv = np.stack([np.repeat(np.linspace(0, 1, len(Q)), n) * .6, P[:, 1]], 1); c['uv'] = uv; L.append(c)
        # perfil dorado y tachuelas
        top = Q[:, 14]; P, F = tubo(np.concatenate([top[:1] - [0, .02, 0], top, top[-1:] - [0, .02, 0]]) + [0, .004, 0], .0105, 10); L.append(S.pon(P, F, ORO, O_, b)); mid = Q[:, 9]
        for i in range(2, 52, 3): P, F = bola(mid[i] + nrm((mid[i] - [0, mid[i][1], zc])) * .001, .0055, 5); L.append(S.pon(P, F, ORO, O_, b))
        # medallón con las cuatro barras
        i = 27; ce = Q[i, 5]; nn = nrm(ce - [0, ce[1], zc]) * [1, 0, 1]; ex = np.cross([0, 1., 0], nn); ey = nrm(np.array([0, 1., 0]) + nn * -.18); nn = np.cross(ex, ey); esc_ = np.array([(-.046, .055), (-.046, .0), (-.036, -.030), (0, -.060), (.036, -.030), (.046, 0), (.046, .055)]) * .92; P, F = placa2(esc_, .010, (ex, ey, nn), ce + nn * .006); L.append(S.pon(P, F, ORO, O_, b))
        for x in (-.030, -.010, .010, .030): h1 = -.048 + abs(x) * .75; r = np.array([(x - .0052, .050), (x - .0052, h1), (x + .0052, h1), (x + .0052, .050)]) * .92; P, F = placa2(r, .006, (ex, ey, nn), ce + nn * .0105); L.append(S.pon(P, F, (.42, .012, .012), G_, b))
    # asiento acolchado y faldones con ribete
    x = np.linspace(-1, 1, 19); z = np.linspace(-.27, .285, 22); Q = np.array([[(q * .205, -.012 - 2.9 * (q * .205) ** 2 + .05 * ((w - .0) / .28) ** 2 * (1 if abs(w) > .0 else 0), w) for q in x] for w in z]); P = Q.reshape(-1, 3); F = grid(Q); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); L.append(S.pon(P, F if f[:, 1].sum() > 0 else F[:, ::-1], ROJO, C_, b, P[:, [0, 2]]))
    for s in (1, -1):
        th = np.linspace(.50, 1.72, 18); w = np.linspace(0, 1, 16); Q = np.array([[(s * (.348 + .016) * np.sin(t), -.45 + (.35 + .016) * np.cos(t), (-.235 + .47 * u) * (1 - .22 * ((t - .62) / 1.1) ** 3) + .03) for u in w] for t in th]); P = Q.reshape(-1, 3); F = orienta(P, grid(Q), lambda m: m * [0, 0, 1] + [0, -.45, 0]); L.append(S.pon(P, F, ROJO, C_, b, np.stack([P[:, 2], P[:, 1]], 1))); L.append(S.pon(P * [.985, 1, 1], F[:, ::-1], CUERO, C_, b))
        bd = np.concatenate([Q[:, 0], Q[-1, 1:], Q[::-1, -1][1:]]); P, F = tubo(bd, .0065, 8); L.append(S.pon(P, F, ORO, O_, b))
    return L

def estribos(S, W):                             # W: pose «quieto» para saber dónde cae el pie
    L = []; H = S.H; b0 = len(KEEP)
    for q, s in (('L', 1), ('R', -1)):
        B = H.r.bind[IX[f'{q} Foot']]; pie = np.array([n in (f'{q} Foot', f'{q} Toe0') for n in KEEP])[H.M.W.argmax(1)]; p = H.P0[pie]; ys = p[:, 1].min(); zc = B[2, 3] + .105; k = abs(p[:, 2] - zc) < .03; xc = (p[k][:, 0].min() + p[k][:, 0].max()) / 2; an = (p[k][:, 0].max() - p[k][:, 0].min()) / 2 + .017; al = p[k][:, 1].max() - ys + .035
        a = np.linspace(-np.pi / 2 - .0, np.pi / 2, 21); arco = np.array([(xc + an * np.sin(t), ys - .008 + (al + .055) * np.cos(t) ** .8, zc) for t in a]); P, F = tubo(arco, .0055 + .0035 * (1 - np.cos(a)), 10); L.append(S.pon(P, F, ORO, O_, f'{q} Foot')); x = np.linspace(-1, 1, 9); Q = np.array([[(xc + u * an, ys - .012 - .002 * h_, zc + w) for u in x] for h_, w in ((1, -.024), (-1, -.024), (-1, .024), (1, .024), (1, -.024))]); P = Q.reshape(-1, 3); L.append(S.pon(P, orienta(P, grid(Q), lambda m: np.array([xc, ys - .012, zc])), ORO, O_, f'{q} Foot'))
        # correa: del faldón al ojo del estribo
        top = arco[10] + [0, .010, 0]; Sf = W[IX[f'{q} Foot']] @ np.linalg.inv(B); t1 = (Sf @ np.append(top, 1))[:3]; t0 = np.array([s * .300, -.215, .085]); n = 16; u = np.linspace(0, 1, n)[:, None]; pp = t0 * (1 - u) + t1 * u + np.array([s * -.012, 0, .055]) * (4 * u * (1 - u)) ; ibf = np.linalg.inv(Sf); Q = []
        for g, e in ((-1, 1), (1, 1), (1, -1), (-1, -1), (-1, 1)): Q.append(pp + np.array([0, 0, 1.]) * g * .016 + np.array([s, 0, 0]) * e * .002)
        Q = np.stack(Q, 1); P = Q.reshape(-1, 3); k = np.repeat(u[:, 0], 5); w = k ** 2 * 1.; Pb = (P * (1 - w[:, None]) + ((P @ ibf[:3, :3].T) + ibf[:3, 3]) * w[:, None]) if False else P; c = S.pon(P, orienta(P, grid(Q), lambda m: pp[np.argmin(((m[:, None] - pp[None]) ** 2).sum(-1), 1)]), CUERO, C_, b0); L.append(c)
        # puntera de cuero
        P, F = bola(np.zeros(3), 1., 10); P = np.array([p[:, 0].mean(), ys + .034, p[:, 2].max() - .030]) + P * [.043, .034, .047]; P[:, 1] = np.maximum(P[:, 1], ys - .004); L.append(S.pon(P, F, CUERO, C_, f'{q} Foot'))
        # espuela
        y = ys + .062; t = np.linspace(-1.9, 1.9, 17); zz = B[2, 3] - .010; P, F = tubo([(xc + .046 * np.sin(u_), y - .010 * np.cos(u_), zz - .058 * np.cos(u_)) for u_ in t], .0042, 8); L.append(S.pon(P, F, ORO, O_, f'{q} Foot')); P, F = tubo([(xc, y - .010, zz - .056), (xc, y - .004, zz - .085), (xc, y + .002, zz - .098), (xc, y + .003, zz - .118)], [.0048, .0042, .0085, .0004], 8); L.append(S.pon(P, F, ORO, O_, f'{q} Foot'))
    return L

def virote(S):                                  # clavado en el lado izquierdo del casco, algo adelantado
    q = 1.18; o = S.sup(q, .30); d = nrm(np.array([.86, .30, .42])); S.vir = o; L = []; u = nrm(np.cross(d, [0, 1., 0])); v = np.cross(u, d); P, F = tubo([o - d * .03, o + d * .02, o + d * .27, o + d * .285], [.0060, .0068, .0068, .0060], 9); L.append(S.pon(P, F, (.20, .105, .045), M_, 'Head')); P, F = tubo([o - d * .012, o + d * .004, o + d * .022, o + d * .036], [.0068, .0105, .0095, .0074], 9); L.append(S.pon(P, F, OSCURO, A_, 'Head'))
    for a in (0, tau / 3, 2 * tau / 3):
        w = np.cos(a) * u + np.sin(a) * v; Q = np.array([[o + d * (.165 + .10 * t) + w * (.006 + h * .021 * np.sin(np.clip(t * 1.25, 0, 1) * np.pi / 2) * (1 if t < .9 else (1 - t) / .1 * .6 + .4)) for h in np.linspace(0, 1, 4)] for t in np.linspace(0, 1, 12)]); P = Q.reshape(-1, 3); g = grid(Q); e = np.cross(d, w) * .0005; L.append(S.pon(P + e, g, (.72, .66, .55), P_, 'Head', np.stack([np.repeat(np.linspace(0, 1, 12), 4), np.tile(np.linspace(0, 1, 4), 12)], 1))); L.append(S.pon(P - e, g[:, ::-1], (.72, .66, .55), P_, 'Head', np.stack([np.repeat(np.linspace(0, 1, 12), 4), np.tile(np.linspace(0, 1, 4), 12)], 1)))
    return L
