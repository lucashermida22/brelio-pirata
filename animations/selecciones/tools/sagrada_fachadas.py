"""Las tres fachadas, el andamio y la grúa. Lo ejecuta sagrada_fuera.py en su mismo espacio de nombres."""
from skimage.measure import marching_cubes
import fast_simplification
from scipy.ndimage import gaussian_filter, zoom

# ── Nacimiento: piedra que se derrite. Un volumen de distancias (z a lo ancho, y, x hacia fuera), pasado a malla ──
def ruido(sh, esc, sem): r = np.random.default_rng(sem); g = r.random([int(np.ceil(s / e)) + 3 for s, e in zip(sh, esc)]).astype(np.float32); z = zoom(g, [e for e in esc], order=1); return z[:sh[0], :sh[1], :sh[2]] * 2 - 1
def sdf_naci(h=.2):
    zs, ys, xs = np.arange(-23, 23, h, np.float32), np.arange(-.4, 63, h, np.float32), np.arange(29, 47.5, h, np.float32); A, Y, X = np.meshgrid(zs, ys, xs, indexing='ij', sparse=True); sh = (len(zs), len(ys), len(xs))
    smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
    D = np.broadcast_to(np.maximum(X - 38.3 - .5 * np.cos(A * .4) + 3.4 * np.clip((Y - 27) / 5, 0, 1), np.maximum(np.abs(A) - 19.5, Y - 33 + .25 * np.abs(A))), sh).copy()
    G = np.full(sh, 9., np.float32)
    for c, w, al, pi, fu in ((0, 5.6, 19, 43, 44.8), (-12.6, 3.6, 13, 31, 43.2), (12.6, 3.6, 13, 31, 43.2)):          # gabletes salientes y sus cuevas
        a = np.abs(A - c); an = np.maximum(w * 1.5 * np.clip(1 - Y / pi, 0, 1) ** .8, .05); fr = 37 + (fu - 37) * np.clip(1.06 - Y / pi, .0, 1) ** .55; G = smin(G, np.maximum(np.maximum((a - an) * .85, X - fr), Y - pi), .6)
    D = smin(D, G, .8); nz = ruido(sh, (9, 13, 9), 3) * .55 + ruido(sh, (4, 6, 4), 4) * .33 + ruido(sh, (2.2, 3, 2.2), 5) * .2; est = ruido(sh, (3, 22, 4), 6) * .45; D += (nz + est) * (.5 + .3 * np.clip(Y / 30, 0, 1))
    for c, w, al, fo in ((0, 4.3, 18, 38.7), (-12.6, 2.7, 12, 38.6), (12.6, 2.7, 12, 38.6)):
        a = np.abs(A - c); t = np.clip((X - fo) / 6, 0, 1); ho = al * (1 + .12 * t); wi = w * (.72 + .45 * t); cu = np.maximum((a - wi * np.sqrt(np.clip(1 - Y / ho, 0, 1))) * .8, fo - X); cu = np.maximum(cu, Y - ho); D = np.maximum(D, -cu - .06 * nz)
        for r in np.arange(4): q = fo + 1.2 + r * 1.35; tt = np.clip((q - fo) / 6, 0, 1); ar = np.hypot((a - w * (.72 + .45 * tt) * np.sqrt(np.clip(1 - Y / (al * (1 + .12 * tt)), 0, 1))) * .75, X - q) - .34 - .16 * nz; D = smin(D, np.maximum(ar, Y - al * 1.04), .35)
    r = np.random.default_rng(11)                                            # hojas, nubes y racimos pegados a la piedra
    def pega(c, rr, k=.25):
        lo = [int(max(0, (c[j] - rr - .8 - (zs, ys, xs)[j][0]) / h)) for j in range(3)]; hi = [int(min(sh[j], (c[j] + rr + .8 - (zs, ys, xs)[j][0]) / h)) for j in range(3)]; s = tuple(slice(a, b) for a, b in zip(lo, hi))
        if any(a >= b for a, b in zip(lo, hi)): return
        d = np.sqrt((zs[s[0]][:, None, None] - c[0]) ** 2 + (ys[s[1]][None, :, None] - c[1]) ** 2 + (xs[s[2]][None, None] - c[2]) ** 2) - rr; D[s] = smin(D[s], d, k)
    for _ in range(1150):
        a, y = r.uniform(-18, 18), r.uniform(1, 40); i, j = int((a + 23) / h), int((y + .4) / h); c = np.where(D[i, j] < 0)[0]
        if len(c): x = xs[c[-1]]; rr = r.uniform(.2, .42); L = r.uniform(.6, 2.6); [pega((a + .1 * np.sin(q * 5 + _), y - q * L, x + .05), rr * (1 - .62 * q), .3) for q in np.linspace(0, 1, 6)]   # chorretón que se afila hacia abajo
    def santo(a, y, H, fuera=.35):                                           # figura de bulto con túnica, sobre su ménsula
        i, j = int((a + 23) / h), int((y + H * .5 + .4) / h); c = np.where(D[i, j] < 0)[0]
        if not len(c): return
        x = xs[c[-1]] + fuera; b = r.uniform(-.12, .12)
        for t, q in ((-.06, .30), (.06, .2), (.2, .19), (.35, .17), (.5, .17), (.64, .165), (.74, .12)): pega((a + b * t * H, y + t * H, x), q * H * .82, .12)
        pega((a + b * H, y + .91 * H, x + .06), .085 * H, .05); s = r.choice([-1, 1]); pega((a + s * .17 * H, y + .55 * H, x + .1 * H), .07 * H, .1); pega((a - s * .1 * H, y + .6 * H, x + .17 * H), .06 * H, .1); santos.append((a, y, x, H))
    santos = []
    for c, L in ((0, ((-3.6, 9.5), (3.6, 9.5), (-2.4, 13.6), (2.4, 13.6), (0, 20.5), (-1.5, 21), (1.5, 21), (-5.2, 5), (5.2, 5), (0, 26), (-.9, 31), (.9, 31), (-2.8, 18), (2.8, 18), (0, 35))), (-12.6, ((-2.6, 7), (2.6, 7), (0, 14.5), (-1.3, 15), (1.3, 15), (0, 20), (-3.6, 3), (3.6, 3), (0, 25))), (12.6, ((-2.6, 7), (2.6, 7), (0, 14.5), (-1.3, 15), (1.3, 15), (0, 20), (-3.6, 3), (3.6, 3), (0, 25)))):
        for a, y in L: santo(c + a, y, 2.5)
    for a in (-6.6, 6.6, -18.6, 18.6): D = smin(D, np.maximum(np.hypot(A - a, X - 41.4) - .62 - .12 * np.sin(Y * 3 + 4 * np.arctan2(A - a, X - 41.4)) - .1 * nz, Y - (17 if abs(a) < 9 else 12)), .4)
    ci = np.maximum(np.hypot(A, X - 38.2) - 1.9 * np.clip((60.5 - Y) / 16, 0, 1) ** .75 * np.clip((Y - 41.5) / 2, 0, 1) - .55 * (ruido(sh, (5, 4, 5), 8) * .6 + ruido(sh, (2.5, 2, 2.5), 9) * .5), np.maximum(42 - Y, Y - 60.6)); return D, ci, (zs[0], ys[0], xs[0]), h, santos
def malla_de(D, o, h, caras, suave=.42):
    D = np.pad(gaussian_filter(D, suave), 1, constant_values=5.); v, f, _, _ = marching_cubes(D.astype(np.float32), 0); v = v * h + np.array(o) - h; v = v[:, [2, 1, 0]]; k = min(.98, max(0, 1 - caras / len(f))); v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), k); tm = Trimesh(v, f, process=True); G = np.stack(np.gradient(D), -1); from scipy.ndimage import map_coordinates
    q = (tm.vertices[:, [2, 1, 0]] - np.array(o) + h) / h; n = np.stack([map_coordinates(G[..., i], q.T, order=1) for i in (2, 1, 0)], 1); return np.asarray(tm.vertices), n, np.asarray(tm.faces)
pieza('nacimiento'); D, ci, o_, h_, santos = sdf_naci(); p, n, f = malla_de(D, o_, h_, 72000); keep = (p[f].max(1)[:, 1] > 0); to = np.full(len(p), .3); s_ = np.array(santos)
for a, y, x, H in santos: d = np.hypot(p[:, 2] - a, p[:, 0] - x); to = np.where((d < .3 * H) & (p[:, 1] > y) & (p[:, 1] < y + H * 1.02) & (p[:, 0] > x - .25), .62, to)
mete(p, n, f[keep], TALLA, to)
for a, y, x, H in santos: figura([x + .12, y, a], H, [1., 0, 0], R.uniform(.75, .95), TALLA)
p, n, f = malla_de(ci, o_, h_, 9000, .5); mete(p, n, f, CIPRES, .5)
for i in range(26): q = R.uniform(0, 6.28); y = R.uniform(44, 58); bola([38.2 + np.cos(q) * 2. * (61 - y) / 17, y, np.sin(q) * 2. * (61 - y) / 17], (.26, .2, .34), BLANCO, .8, 6, 4)
caja([38.2, 62.2, 0], (.45, 3.4, .45), TRENCADIS, .0, filo=.5); caja([38.2, 63.4, 0], (.45, .45, 2.2), TRENCADIS, .0, filo=.5)
for c, w, hh in ((0, 5.4, 7.4), (-12.6, 3.4, 5.4), (12.6, 3.4, 5.4)):         # puertas de bronce con hojas y vidrieras de arriba
    F = plano((38.95, 0, c + w / 2), (0, 0, -1), (1, 0, 0)); muro(F, [[0, 0], [w, 0], [w, hh], [w / 2, hh * 1.35], [0, hh]], (), tipo=BRONCE, tono=.7, amax=1.)
    if c == 0: muro(plano((39.0, 0, 3), (0, 0, -1), (1, 0, 0)), [[0, 10.2], [6, 10.2], [6, 15], [3, 18], [0, 15]], rosa(3, 14.6, 1.5, 8) + [arco(.7, 2.4, 10.6, 3 + q, 6, 4) for q in (-1.7, -.6, .6, 1.7)], .3, VIEJA, .4, 2.)
trompo((43.6, 27.4, 0), [(.01, 0), (1.5, .16), (.01, .5)], 12, TALLA, .95, plana=True, eje=(1, 0, 0)); [barra([[43.7, 27.4, 0], [43.7, 27.4 + 2.6 * np.cos(q), 2.6 * np.sin(q)]], [.34, .03], TALLA, .95, 4, plana=True) for q in np.arange(8) * np.pi / 4]   # estrella de Belén
caja([41.6, 7, 0], (.8, 14, .8), VIEJA, .4)
for a in (-6.6, 6.6): trompo((41.4, 0, a), [(1.3, 0), (1.35, .5), (.9, .9)], 10, VIEJA, .35)
for s in (-1, 1): mete([[33, 0, s * 19.5], [33, 46, s * 19.5], [30, 46, s * 14], [30, 0, s * 14]], [0, 0, s], [[0, 1, 2], [0, 2, 3]], VIEJA, .35)
for i, y in enumerate((47, 47)): barra([[33.6, y, -7.5 + 15 * i], [33.4, y, 0]], [(1.1, .7), (1., .6)], VIEJA, .4, 4, plana=True)      # puente entre torres

# ── Pasión: seis troncos inclinados, el alero y los dieciocho huesos de arriba ──
pieza('pasion'); XP = -38.5; mete([[XP, 0, -19], [XP, 0, 19], [XP, 24, 19], [XP, 38, 0], [XP, 24, -19]], [-1, 0, 0], [[0, 1, 2], [0, 2, 3], [0, 3, 4]], NUEVA, .5)
for s in (-1, 1): mete([[XP, 0, s * 19], [XP, 24, s * 19], [-32, 30, s * 15], [-32, 0, s * 15]], [0, 0, s], [[0, 1, 2], [0, 2, 3]], NUEVA, .5)
yal = lambda z: 36.5 - abs(z) * .62
for z0, z1 in ((-20, -13.5), (-12.6, -8.2), (-5.4, -2.4), (5.4, 2.4), (12.6, 8.2), (20, 13.5)):
    q = np.linspace(0, 1, 12); cam = np.stack([-49.5 + 7.2 * q, q * (yal(z1) - 1.4), z0 + (z1 - z0) * q], 1); ra = .78 + .55 * (2 * q - 1) ** 2 + .7 * np.clip(q - .8, 0, 1) * 3; barra(cam, np.stack([ra * 1.15, ra], 1), TALLA, .9, 8)
for s in (-1, 1):
    for y0, x0, gr in ((0, -46.6, 1.1), (.0, -44.6, .8)): barra([[x0 + 1, yal(0) + 1, 0], [x0, yal(21.5), s * 21.5]], [(3.6 * (1 if x0 < -46 else .6), gr), (2.6, gr * .8)], NUEVA, .75, 4, plana=True, ref=[1, 0, 0], filo=.3) if x0 < -46 else None
    mete([[-47.5, yal(0), 0], [-47.5, yal(21), s * 21], [XP, yal(21), s * 21], [XP, yal(0), 0]], -UP, [[0, 1, 2], [0, 2, 3]], NUEVA, .55); barra([[-44.4, yal(0) + 9.6, 0], [-44.4, yal(20.5) + 5.8, s * 20.5]], [(1.7, .7), (1.5, .55)], NUEVA, .85, 4, plana=True, ref=[1, 0, 0])
    for i in range(9):
        z = s * (1.15 + i * 2.25); y0 = yal(z) + .8; y1 = y0 + 7.2 - i * .33; q = np.linspace(0, 1, 9); barra(np.stack([-45.4 + q * .8, y0 + (y1 - y0) * q, z - s * q * .35], 1), .25 + .62 * np.abs(2 * q - 1) ** 2.2, BLANCO, .35, 6)
        for k in range(2): caja([-44.6 + .1, y1 + 1.15 + k * .1, z + (k - .5) * 1.1], (1.7, 1. + .3 * k, .9), BLANCO, .4)
barra([[-45.2, 47, 0], [-45.2, 53.4, 0]], .34, BLANCO, .8, 4, plana=True); barra([[-45.2, 51.4, -1.9], [-45.2, 51.4, 1.9]], .34, BLANCO, .8, 4, plana=True)
def anguloso(c, H, a=0): c = np.array(c, float); g = lambda y, r: (r * H, y * H); trompo(c, [g(0, .2), g(.3, .15), g(.55, .19), g(.76, .22), g(.82, .07)], 5, NUEVA, .7, plana=True, giro=a); trompo(c + [0, .82 * H, 0], [(.05 * H, 0), (.09 * H, .06 * H), (.08 * H, .13 * H), (.02 * H, .18 * H)], 5, NUEVA, .7, plana=True, giro=a); caja(c + [-.14 * H, .55 * H, 0], (.12 * H, .1 * H, .34 * H), NUEVA, .7)
for z, y, H in ((-1.6, 1, 3), (1.7, 1, 3), (-9.4, .4, 3), (-8, .4, 3), (-6.8, .4, 3), (7, .4, 3), (8.4, .4, 3), (9.8, .4, 3), (-14, .4, 3), (-15.4, .4, 3), (14.2, .4, 3), (-3.6, 13, 3), (-2.2, 13, 3), (-.8, 13, 3), (.6, 13, 3), (2, 13, 3), (3.4, 13, 3), (-9.5, 11, 3), (-8, 11, 3), (8, 11, 3), (9.6, 11, 3), (-1.8, 22, 2.8), (1.9, 22, 2.8)): anguloso((XP - 1.2, y, z), H, z)
for y, w in ((12.6, 10), (21.6, 6)): caja([XP - .9, y, 0], (2.4, .5, w), NUEVA, .65)
for z in (-8.7, 8.7): caja([XP - .9, 10.6, z], (2.2, .5, 4.4), NUEVA, .65)
barra([[XP - 1.3, 22, 0], [XP - 1.3, 27.5, 0]], .2, HIERRO, .2, 4); barra([[XP - 1.3, 26, -2.2], [XP - 1.3, 26, 2.2]], .2, HIERRO, .2, 4)
for c, w, hh in ((0, 5.6, 7), (-11.6, 2.8, 5), (11.6, 2.8, 5)): muro(plano((XP - .15, 0, c - w / 2), (0, 0, 1), (-1, 0, 0)), [[0, 0], [w, 0], [w, hh], [0, hh]], (), tipo=BRONCE, tono=.35, amax=2.)
caja([XP - .5, 3.6, 0], (.8, 7.2, .8), NUEVA, .6)

# ── Gloria: tres puertas, piedra nueva y las cuatro torres que faltan, en muñones con sus esperas ──
pieza('gloria'); ZG = 50.0; F = plano((-22.5, 0, ZG), (1, 0, 0), (0, 0, 1)); m = 22.5; PT = ((0, 7.4, 14.5), (-13.2, 5., 10.5), (13.2, 5., 10.5)); perfil = lambda x: 45 - 1.02 * abs(x) if abs(x) < 9 else 37 - .55 * (abs(x) - 9) if abs(x) < 9.01 else np.interp(abs(x), [9.01, 13.2, 17.4, 22.5], [30.5, 37.5, 30.5, 25])
cont = np.array([[0, 0]] + sum([[[m + c - w / 2, 0], *arco(w, a, 0, m + c, 15)[1:-1].tolist(), [m + c + w / 2, 0]] for c, w, a in sorted(PT)], []) + [[45, 0], [45, 25], [m + 17.4, 30.5], [m + 13.2, 37.5], [m + 9.01, 30.5], [m + 9, 35.8], [m, 45], [m - 9, 35.8], [m - 9.01, 30.5], [m - 13.2, 37.5], [m - 17.4, 30.5], [0, 25]])
RC = 3.4; ha = [ovalo(m, 24, RC, n=48)] + [h for s in (-1, 1) for h in (rosa(m + s * 13.2, 20.5, 2.5, 12) + [ovalo(m + s * 13.2 + q, 15.9, .5, n=8) for q in (-1.6, 0, 1.6)] + [arco(.85, 4.4, 26.3 + (1 - abs(q)) * .6, m + s * 13.2 + q * 1.5, 7, 4) for q in (-1, 0, 1)] + [ovalo(m + s * 6.6, y, .42, .8, 8) for y in (20, 23.4, 26.8)] + [ovalo(m + s * 19.8, y, .45, .9, 8) for y in (12, 16, 20)])] + [arco(.8, 4.6 - abs(q) * .7, 31.2 - .1 * abs(q), m + q * 1.45, 7, 4) for q in (-2, -1, 0, 1, 2)] + [np.array([[m - .8, 38], [m + .8, 38], [m + .05, 42.6], [m - .05, 42.6]])]
muro(F, cont, ha, .7, NUEVA, .6, 1.6, vidrio=VIDRIO, tv=.7, canto=1.6, derrame=.94)
for c, w, a in PT:                                                          # arquivoltas: cada una más adentro
    for k in range(5): q = k / 5; A = arco(w * (1 - q * .22), a * (1 - q * .13), 0, c, 17); barra([[x, y, ZG + .1 - k * .42] for x, y in A], .27 - .02 * k, NUEVA, .66 - .03 * (k % 2), 6, ref=[0, 0, 1.], tapas=False); B = arco(w * (1 - (k + 1) / 5 * .22), a * (1 - (k + 1) / 5 * .13), 0, c, 17); pa = np.array([[*A[i], ZG - k * .42] for i in range(17)]); pb = np.array([[*B[i], ZG - (k + 1) * .42] for i in range(17)]); nn = np.array([c, a * .3, ZG]) - pa; nn[:, 2] = 1.5; mete(np.concatenate([pa, pb]), np.concatenate([nn, nn]), rejilla(16, 1), NUEVA, .55)
    for s in (-1, 1):
        for k in range(3): figura([c + s * (w / 2 + .55 + k * .02), 2.2 + k * 2.9, ZG + .25], 2.3, [0, 0, 1.], .72) if k * 2.9 + 4 < a * .8 else None
    barra([[c - w / 2 - 1.1, a * .62, ZG + .1], [c, a + 3.3, ZG + .35], [c + w / 2 + 1.1, a * .62, ZG + .1]], [(.3, .4)] * 3, NUEVA, .74, 4, plana=True, ref=[0, 0, 1.], filo=.6)
for x in (-22, -17.6, -8.9, 8.9, 17.6, 22):                                  # pilares que se abren arriba, como los del interior
    q = np.linspace(0, 1, 14); H = perfil(x) - 1; ra = .62 - .2 * np.sin(np.pi * q) + .5 * np.clip(q - .86, 0, 1) * 5; barra(np.stack([np.full(14, x), H * q, np.full(14, ZG + .12)], 1), ra, NUEVA, .7, 8, plana=True, giro=q * .8); remata([x, H + 1.6, ZG - .2], .85)
for (x0, x1, o) in ((-22.5, -17.4, 0), (-17.4, -13.2, 0), (-13.2, -9.05, 0), (-8.98, 0, 0), (0, 8.98, 0), (9.05, 13.2, 0), (13.2, 17.4, 0), (17.4, 22.5, 0)): a, b = [x0, perfil(x0), ZG + .1], [x1, perfil(x1), ZG + .1]; barra([a, b], [(.5, .75), (.5, .75)], NUEVA, .78, 4, plana=True, ref=[0, 0, 1.], filo=.6)
for y in (17.6,): [caja([s * 13.2, y, ZG + .15], (8.2, .45, .8), NUEVA, .7, filo=.5) for s in (-1, 1)]
remata([0, 46.6, ZG - .3], 1.3); [remata([s * 13.2, 38.9, ZG - .2], .95) for s in (-1, 1)]
for s in (-1, 1): mete([[s * 22.5, 0, ZG], [s * 22.5, 25, ZG], [s * 22.5, 28, 44], [s * 22.5, 0, 44]], [s, 0, 0], [[0, 1, 2], [0, 2, 3]], NUEVA, .55)
mete([[-22.5, 25, 48.6], [22.5, 25, 48.6], [22.5, 30, 44], [-22.5, 30, 44]], UP, [[0, 1, 2], [0, 2, 3]], HORMIGON, .5); mete([[-12, 30, 44.2], [12, 30, 44.2], [9, 47, 44.2], [0, 55, 44.2], [-9, 47, 44.2]], [0, 0, 1], [[0, 1, 2], [0, 2, 3], [0, 3, 4]], HORMIGON, .5)
MU = [(-16.2, 43.2, 41), (-7.2, 44.4, 53), (7.2, 44.4, 48), (16.2, 43.2, 38)]
for x, z, H in MU: trompo((x, 0, z), [(4.1, 0), (4.1, 28), (4.25, 28.4), (3.95, 29), (3.7, H), (3.0, H + .02), (3.0, H - 3)], 18, NUEVA, .62); [muro(plano(np.array([x, 0, z]) + pol(a) * 3.98 - np.array([np.cos(a), 0, -np.sin(a)]) * .7, [np.cos(a), 0, -np.sin(a)], pol(a)), [[.0, H - 12], [1.4, H - 12], [1.4, H - 4], [0, H - 4]], [arco(.8, 6.4, H - 11.2, .7, 7, 4)], .7, NUEVA, .6, 3., d0=0., vidrio=OSCURO, canto=.4) for a in np.arange(12) * np.pi / 6 if H > 40 or np.cos(a) > -.5]
pieza('ferralla')
for x, z, H in MU:
    for k in range(26): a = k * 2 * np.pi / 26; p = np.array([x, H - .2, z]) + pol(a) * 3.35; L = R.uniform(1.6, 3.2); barra([p, p + [R.uniform(-.12, .12), L, R.uniform(-.12, .12)]], .035, HIERRO, .15, 3, tapas=False)
    for y in (.5, 1.1): a = np.linspace(0, 2 * np.pi, 19); barra(np.array([x, H + y, z]) + np.stack([np.sin(a) * 3.35, 0 * a, np.cos(a) * 3.35], 1), .03, HIERRO, .15, 3, tapas=False)
    for a in np.arange(8) * np.pi / 4: p = np.array([x, H - 1.2, z]) + pol(a) * 4.7; barra([p - [0, 1.4, 0], p + [0, 1.5, 0]], .04, HIERRO, .6, 4, tapas=False)
    for y in (-1.3, .2, 1.2): a = np.linspace(0, 2 * np.pi, 17); barra(np.array([x, H - 1.2 + y, z]) + np.stack([np.sin(a), 0 * a, np.cos(a)], 1) * 4.7, .04 if y > -1 else .06, HIERRO, .6, 4, tapas=False)
    a = np.linspace(0, 2 * np.pi, 17); q = np.concatenate([np.array([x, H - 2.45, z]) + pol_ * r for r in (3.85, 5) for pol_ in [np.stack([np.sin(a), 0 * a, np.cos(a)], 1)]]); mete(q, UP, rejilla(16, 1), MADERA, .5)

# ── la clave: el medallón donde falta una piedra. El centro es del tamaño de un balón ──
pieza('clave'); rb = .1135
def relieve(r, a):                                                           # metros hacia fuera del plano z = 50.2 según radio y ángulo
    P = lambda n, w: np.abs((a / (2 * np.pi) * n + w) % 1 - .5) * 2; g = np.interp(r, [0, .114, .118, .13, .30, .33, .36, .40, .44, 1.02, 1.06, 1.12, 1.2, 1.26, 1.32, 2.6, 2.66, 2.8, 2.95, 3.05, 3.4, 3.5], [.0, .0, .03, .045, .05, .03, .03, .11, .10, .02, .02, .13, .16, .13, .02, -.04, .1, .15, .1, 0, -.12, -.2])
    pe = P(12, 0); b = np.clip((r - .44) / .56, 0, 1); an = np.sin(np.pi * np.clip(b, .02, .98)) ** .6; g = g + (.15 * np.clip(1 - (pe / np.maximum(an, .05)) ** 2, 0, 1) ** .9 + .02 * np.clip(1 - pe * 9, 0, 1)) * ((r > .44) & (r < 1.0))          # doce pétalos
    pf = P(24, .5); c = np.clip((r - 1.34) / 1.22, 0, 1); an = (.86 * np.sin(np.pi * np.clip(c * .82 + .12, 0, 1)) ** .7); g = g + .19 * np.clip(1 - (pf / np.maximum(an, .05)) ** 2, 0, 1) ** .9 * (1 - .4 * c) * ((r > 1.34) & (r < 2.56)); g = g - .028 * np.exp(-(pf / .05) ** 2) * ((r > 1.34) & (r < 2.56))
    g = g + .06 * np.sqrt(np.clip(1 - P(60, 0) ** 2, 0, 1)) * np.exp(-((r - 2.8) / .1) ** 2) + .03 * np.sqrt(np.clip(1 - P(16, 0) ** 2, 0, 1)) * np.exp(-((r - .345) / .02) ** 2); return g
rr = np.unique(np.round(np.concatenate([[.1135, .1155, .12, .13, .16, .22, .29], np.linspace(.3, .44, 9), np.linspace(.44, 1.04, 26), np.linspace(1.04, 1.34, 10), np.linspace(1.34, 2.6, 26), np.linspace(2.6, 3.05, 12), [3.2, 3.45]]), 4)); na_ = 288
rg = lambda u: np.interp(u, np.linspace(0, 1, len(rr)), rr)
def cenido(r, a):                                                            # junta los meridianos de la malla al borde de cada pétalo, para que no salgan dientes
    for n, w, r0, r1 in ((12, 0, .44, 1.0), (24, .5, 1.34, 2.56)):
        if n == 12: an = np.maximum(np.sin(np.pi * np.clip(np.clip((r - .44) / .56, 0, 1), .02, .98)) ** .6, .34)
        else: an = np.maximum(.86 * np.sin(np.pi * np.clip(np.clip((r - 1.34) / 1.22, 0, 1) * .82 + .12, 0, 1)) ** .7, .34)
        f = a / (2 * np.pi) * n + w; s = f % 1 - .5; P = np.abs(s) * 2; Q = np.where(P <= 2 / 3, an * P * 1.5, an + (1 - an) * (P - 2 / 3) * 3); k = np.interp(r, [r0 - .1, r0 + .03, r1 - .03, r1 + .05], [0, 1, 1, 0]); Q = P + (Q - P) * k; a = (np.floor(f) + .5 + np.sign(s) * Q / 2 - w) * 2 * np.pi / n
    return a
sup(lambda u, v: (lambda r, a: np.stack([np.sin(a) * r, 24 + np.cos(a) * r, 50.2 - .11 + relieve(r, a)], 1))(rg(v), cenido(rg(v), u * 2 * np.pi)), na_, len(rr) - 1, NUEVA, lambda u, v: np.where(rg(v) < .32, .85, np.where(rg(v) < 1.05, .62, .7)), 0.)
sup(lambda u, v: np.stack([np.sin(u * 2 * np.pi) * rb * (1 - .12 * v), 24 + np.cos(u * 2 * np.pi) * rb * (1 - .12 * v), 50.12 - .42 * v], 1), 48, 6, NUEVA, .4, dentro=True); mete([[np.sin(q) * .11, 24 + np.cos(q) * .11, 49.71] for q in np.arange(24) * np.pi / 12], [0, 0, 1], [[0, k, k + 1] for k in range(1, 23)], OSCURO, .3)

# ── puertas de la Gloria (se pueden esconder) y andamio ──
pieza('puertas')
for c, w, a in PT:
    A = arco(w * .79, a * .87, 0, w / 2, 13); F = plano((c - w / 2, 0, 48), (1, 0, 0), (0, 0, 1)); muro(F, A, [], tipo=BRONCE, tono=.5, amax=.5)
    for s in (-1, 1): [caja([c + s * w * .19, y, 48.05], (w * .3, 1.5, .12), BRONCE, .75, filo=.6) for y in np.arange(1.2, a * .55, 1.9)]; barra([[c + s * .18, 1.0, 48.2], [c + s * .18, 2.2, 48.2]], .05, BRONCE, .95, 6)
pieza('andamio'); xs_, zs_ = np.linspace(-9, 9, 8), (50.75, 54.05); hv = [2.8 * i for i in range(1, 8)] + [22.8]
for x in xs_:
    for z in zs_:
        for y in np.arange(0, 22.8, 3.8): barra([[x, y, z], [x, y + 3.8, z]], .045, HIERRO, .55, 6, tapas=False)
        caja([x, .06, z], (.3, .12, .3), HIERRO, .5)
        if z > 52 or abs(x) > 8.9: barra([[x, 22.8, z], [x, 23.95, z]], .035, HIERRO, .55, 6)
for y in [3.8 * i - .15 for i in range(1, 7)]:
    for z in zs_: barra([[-9.2, y, z], [9.2, y, z]], .04, HIERRO, .55, 5)
    for x in xs_: barra([[x, y - .08, 50.6], [x, y - .08, 54.2]], .04, HIERRO, .55, 5)
    if y < 20:
        for k in range(3): caja([0, y + .06, 51.3 + k * .52], (18, .05, .48), MADERA, .4 + .1 * k)
for i in range(7):
    for j in range(6):
        if (i + j) % 2 == 0: barra([[xs_[i], 3.8 * j, 54.1], [xs_[i + 1], 3.8 * j + 3.8, 54.1]], .03, HIERRO, .55, 4, tapas=False)
for k in range(12):                                                          # tablones de la plataforma, cada uno a su aire
    for s in range(4): L = 4.5; caja([-9 + L * (s + .5) + R.uniform(-.03, .03), 22.78 - .025 + R.uniform(-.006, .006), 50.75 + k * .295], (L - .03, .05, .275), MADERA, R.uniform(.2, .8), filo=.2)
for y in (23.35, 23.9): barra([[-9.05, y, 54.05], [9.05, y, 54.05]], .025, HIERRO, .85, 6); [barra([[x, y, 50.8], [x, y, 54.05]], .025, HIERRO, .85, 6) for x in (-9, 9)]
caja([0, 22.92, 54.13], (18, .2, .03), MADERA, .5)

# ── grúa: mástil y pluma aparte (la pluma gira) ──
def celosia(a, b, w, paso, tono, t=.09, w2=None):
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); e = (b - a) / L; B = base(e); u, v = B[:, 0], B[:, 2]; m = max(1, int(round(L / paso))); w2 = w2 or w; es = lambda k, s: a + e * L * s + (u * (1 if k in (0, 3) else -1) + v * (1 if k < 2 else -1)) * (w + (w2 - w) * s) / 2
    for k in range(4):
        barra([es(k, 0), es(k, 1)], t, HIERRO, tono, 4, tapas=False)
        for i in range(m): barra([es(k, i / m), es((k + 1) % 4, (i + 1) / m)], t * .55, HIERRO, tono, 3, tapas=False); barra([es(k, i / m), es((k + 1) % 4, i / m)], t * .55, HIERRO, tono, 3, tapas=False)
pieza('grua'); celosia((0, 0, 0), (0, 118, 0), 2.3, 2.6, .92, .13); caja([0, .5, 0], (5, 1, 5), HORMIGON, .5)
pieza('pluma'); trompo((0, 0, 0), [(1.5, 0), (1.7, .4), (1.7, 1.2), (1.4, 1.6)], 12, HIERRO, .5); caja([0, 1.5, 3.4], (3, .5, 9), HIERRO, .5); caja([0, 2.6, 6.6], (3.2, 3.2, 3), HIERRO, .42); caja([1.9, 3, -1.2], (1.5, 2.2, 2), HIERRO, .3); caja([1.9, 3.3, -2.21], (1.3, 1.3, .06), VIDRIO, .3)
J = np.array([0, 2 + 46 * np.sin(1.05), -1.5 - 46 * np.cos(1.05)]); celosia((0, 2, -1.5), J, 1.7, 2.1, .92, .11, 1.); celosia((0, 1.7, 1.2), (0, 12.5, 3.2), 1.5, 1.8, .4, .11, .6)
for s in (-.5, .5): barra([[s, 12.5, 3.2], J + [s, 0, 0]], .04, HIERRO, .3, 3, tapas=False); barra([[s, 12.5, 3.2], [s, 1.8, 7.5]], .05, HIERRO, .3, 3, tapas=False)
barra([J, J - [0, 24, 0]], .035, HIERRO, .3, 3, tapas=False); caja(J - [0, 24.4, 0], (.5, .8, .3), HIERRO, .02); bola(J - [0, 25.2, 0], .3, HIERRO, .02, 6, 4)

