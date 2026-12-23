"""Esculpe lo que hay por el prado (pinos, matas, piedras, flores, setas, almiares, agujas y tejas) y lo guarda en ../assets/cosas.pack; y el ovillo, en ../assets/ovillo.webp. python3 cosas.py"""
import json, os, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, '../../brinco/tools')
from barro import *
import madeja

r = np.random.default_rng(5); LANA, FIELTRO, MADERA, METAL = 0, 1, 2, 6
modelos = {}; HEBRAS = False
def guarda(nombre, niveles, largo, trama, viento=0.):
    """niveles: mallas de más a menos detalle; largo: metros que mide la lana más larga; trama: metros que ocupa la foto de la lana"""
    for M in niveles: oclusion([M], M.F, alc=getattr(M, 'alc', .4), n=18); M.ao = .5 + .5 * M.ao
    modelos[nombre] = dict(niveles=niveles, largo=largo, trama=trama, viento=viento); print(f'{nombre:9s}', [len(M.t) for M in niveles], flush=True)
def niveles(tris, hace): return [hace(t) for t in tris]
ruido = lambda P, f, s=0.: np.sin(P[:, 0] * f + s) * np.sin(P[:, 1] * f * 1.13 + s * 2.1) * np.sin(P[:, 2] * f * .91 + s * .7)
def tine(M, c, w): M.color += (hex3(c) - M.color) * np.clip(w, 0, 1)[:, None]

# ---------- piezas tejidas al torno: el hilo da vueltas de verdad, en espiral, y cada vuelta abulta ----------
HILERA, PUNTO, TEJA = 20, 21, 3      # hilo enrollado; punto de media; fieltro con puntadas
def torno(perfil, hilo, A, sub, mat=HILERA, ancho=None, color='ffffff', tinte=1., raya=None, centro=(0, 0), abulta=1., bulto=None, hebras=None):
    """perfil: [(radio, alto)] de abajo arriba; hilo: grueso de una vuelta en metros; A: caras alrededor; sub: cortes por vuelta; raya(k de 0 a 1, vuelta) -> (color, tinte)"""
    q = np.array(perfil, float); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); T = l[-1]; F = max(2, round(T / hilo)); n = max(3, int(F * sub)); fino = np.linspace(0, T, 400)
    qr, qy = (np.interp(fino, l, q[:, i]) for i in (0, 1)); from scipy.ndimage import gaussian_filter1d as g1; s = max(1, .35 * hilo / T * 400); qr, qy = g1(qr, s, mode='nearest'), g1(qy, s, mode='nearest')
    j, i = np.meshgrid(np.arange(n + 1), np.arange(A + 1), indexing='ij'); an = i / A * 2 * np.pi; esp = i / A if mat == HILERA else 0 * an; v = np.clip(j / n * (F + 1) - esp, 0, F); k = v / F * T
    r, y = np.interp(k, fino, qr), np.interp(k, fino, qy); dr = np.interp(k, fino, np.gradient(qr, fino)); dy = np.interp(k, fino, np.gradient(qy, fino)); m = np.hypot(dr, dy) + 1e-9; nr, ny = dy / m, -dr / m; b = (np.abs(np.sin(np.pi * v)) ** .7 - .6) * hilo * .42 * abulta * (mat == HILERA and sub >= 2)
    r2, y2 = np.maximum(r + nr * b, 0), y + ny * b; M = Malla(); M.p = np.stack([r2 * np.cos(an), y2, r2 * np.sin(an)], -1).reshape(-1, 3).astype(np.float32); M.n = np.stack([nr * np.cos(an), ny, nr * np.sin(an)], -1).reshape(-1, 3).astype(np.float32)
    hebras = HEBRAS if hebras is None else hebras
    if hebras:      # la curva del hilo: la espiral, o las dos patas de cada punto de media
        def en(x, v, alza):      # x: vueltas; v: hilera; alza: metros hacia fuera
            kk = np.clip(v, 0, F) / F * T; rr, yy = np.interp(kk, fino, qr), np.interp(kk, fino, qy); a, b_ = np.interp(kk, fino, np.gradient(qr, fino)), np.interp(kk, fino, np.gradient(qy, fino)); mm = np.hypot(a, b_) + 1e-9; c_, s_ = np.cos(x * 2 * np.pi), np.sin(x * 2 * np.pi); n_ = np.stack([b_ / mm * c_, -a / mm, b_ / mm * s_], -1); p = np.stack([rr * c_, yy, rr * s_], -1) + n_ * np.asarray(alza)[..., None]; return (bulto(p) if bulto else p) + V(centro[0], 0, centro[1]), n_
        li = []; gordo = hilo * (.5 if mat == HILERA else .30)
        if mat == HILERA:
            x = [0.]; 
            while x[-1] < F - .5: x.append(x[-1] + min(1.3 * gordo / (2 * np.pi * max(np.interp(x[-1] / F * T, fino, qr), .02)), .08))
            x = np.array(x); li.append((*en(-x, x + .5, 0 * x + gordo * .25), x + .5))
        else:
            for f_ in range(F):
                R_ = np.interp((f_ + .5) / F * T, fino, qr); m_ = max(5, round(2 * np.pi * R_ / hilo)); c_ = (np.arange(m_) + .5) / m_; u = np.array([-.35, -.05, .45, .95, 1.3])
                for la in (1, -1): X = c_[:, None] + la * np.array([.0, .06, .25, .24, .16]) / m_; W = f_ + np.tile(u, (m_, 1)); p_, n_ = en(X.ravel(), W.ravel(), np.tile(np.array([-.8, .0, .7, .35, -.8]) * gordo, m_)); li += [(p_[q * 5:q * 5 + 5], n_[q * 5:q * 5 + 5], np.full(5, f_ + .5)) for q in range(m_)]
        M_hilos = [(p_, n_, gordo, np.array([(*hex3(c), t) for c, t in ((raya(min(z / F, 1), int(z)) if raya else (color, tinte)) for z in w_)], np.float32)) for p_, n_, w_ in li]
    if bulto: M.p = bulto(M.p)
    M.p += V(centro[0], 0, centro[1]); w = ancho or 2 * np.pi * max(r.max(), hilo) / hilo; w = max(6, round(w)); M.uv = np.stack([i / A * w, v], -1).reshape(-1, 2).astype(np.float32); N = len(M.p)
    a_, b_ = np.meshgrid(np.arange(n), np.arange(A), indexing='ij'); f = lambda a, b: a * (A + 1) + b; M.t = np.stack([f(a_, b_), f(a_ + 1, b_), f(a_ + 1, b_ + 1), f(a_, b_), f(a_ + 1, b_ + 1), f(a_, b_ + 1)], -1).reshape(-1, 3).astype(np.uint32); e = M.p[M.t]; M.t = M.t[np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1) > 1e-7]
    M.color = np.tile(hex3(color), (N, 1)); M.verde = np.full(N, tinte, np.float32)
    if raya: M.color, M.verde = (np.array(x, np.float32) for x in zip(*[(lambda c, t: (hex3(c), t))(*raya(kk, int(vv))) for kk, vv in zip((k / T).ravel(), v.ravel())]))
    M.ao = np.ones(N, np.float32); M.largo = np.zeros(N, np.float32); M.mat = np.full(N, mat); M.flex = np.zeros(N, np.float32); M.peina = np.tile(V(0, 1, 0), (N, 1)); M.hilos = M_hilos if hebras else []; return M
def suma(ms, H=None, hondo=None):
    M = Malla(); n = 0; t = []
    for m in ms: t.append(m.t + n); n += len(m.p)
    M.t = np.concatenate(t).astype(np.uint32)
    for c in ('p', 'n', 'uv', 'color', 'verde', 'ao', 'largo', 'mat', 'flex', 'peina'): setattr(M, c, np.concatenate([getattr(m, c) for m in ms]))
    M.hilos = [h for m in ms for h in getattr(m, 'hilos', [])]; M.alto, M.hondo = H, hondo
    if H: M.flex = np.clip(M.p[:, 1] / H, 0, 1) ** 1.5
    if hondo is not None: M.ao = np.clip(hondo(M.p, M.n), .25, 1).astype(np.float32)
    return M
CIELO8 = np.array([1, .85, .45, .16, .05, .16, .45, .85])
def trenza(M):
    """Los hilos de una pieza, listos para pintarlos con hebras: puntos seguidos y qué trozos se pintan (los de las puntas solo dan la dirección)."""
    R = max(h[2] for h in M.hilos); l, seg, n = [], [], 0
    for P, N, g, C in M.hilos:
        a = np.zeros(len(P), madeja.PUNTO); ao = np.clip(M.hondo(P, N), .25, 1) if M.hondo else np.ones(len(P)); fl = np.clip(P[:, 1] / M.alto, 0, 1) ** 1.5 if M.alto else 0 * ao; a['p'] = P; a['n'][:, :3] = np.round(norma(N) * 127); a['n'][:, 3] = round(127 * g / R); a['s'] = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]) / g + (len(l) * 2.4) % 5.2; a['c'][:, :3] = np.clip(C[:, :3] * 255, 0, 255); a['c'][:, 3] = np.round(fl * 127).astype(int) + 128 * (C[:, 3] > .5); a['ao'] = np.clip(ao[:, None] * CIELO8 * 255, 0, 255); l.append(a); seg.append(n + np.arange(1, len(P) - 2)); n += len(P)
    return dict(pt=np.concatenate(l), seg=np.concatenate(seg), r=R)
def teje(nombre, hace, detalle, viento=0.):
    global HEBRAS; HEBRAS = nombre != 'oveja'; ms = []
    for d in detalle: ms.append(hace(*d)); HEBRAS = False
    modelos[nombre] = dict(niveles=ms, largo=0, trama=1, viento=viento)
    if ms[0].hilos: modelos[nombre]['hilo'] = h = trenza(ms[0]); print(f'{nombre:9s}', [len(m.t) for m in ms], len(h['pt']), 'puntos', len(h['seg']), 'trozos', flush=True)
esfera2 = lambda r, h, de=0., n=24: [(r * np.sin(a), h * (1 - np.cos(a)) / 2) for a in np.linspace(np.pi * de, np.pi, n)]

# pinos: faldas de ganchillo, una sobre otra, cada una con su ribete de otro color; el tronco, hilo marrón enrollado
def pino(alto, ancho, pisos, hilo, mat, ribete, curva=.10):
    def hace(A, sub):
        ms = [torno([(.30, -.15), (.20, .12), (.17, alto * .3)], hilo * .9, max(8, A // 2), sub, color='7a4726', tinte=0)]; falda = []
        for j in range(pisos):
            k = j / pisos; y = alto * (.13 + .84 * k * .93); h = alto * (.13 + .84 / pisos * (1.25 - .15 * k)); R = ancho * (1 - k) ** .85 + .12; fin = j == pisos - 1; ra = .02 if fin else R * .30; h = min(h, alto - y) if not fin else alto - y
            q = [(R * .55, y + R * .10), (R * .97, y - R * .06)] + [(ra + (R - ra) * (1 - u) - curva * R * np.sin(np.pi * u), y + h * u) for u in np.linspace(0, 1, 9)]; largo = sum(np.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(q, q[1:])); fo = (R * .45) / largo
            def raya(kk, v, fo=fo, j=j, T=largo): d = (kk - fo) * T / hilo; return (ribete, 0.) if -1.2 < d < 1.0 else (('ffffff', 'dfe6df')[j % 2], 1.)
            falda.append(torno(q, hilo, A, sub, mat=mat, raya=raya)); falda[-1].piso = (y, h, R)
        if mat == PUNTO: ms.append(torno([(x, alto - .10 + z) for x, z in esfera2(.24, .44)], hilo * .8, max(8, A // 2), sub, color=ribete, tinte=0))
        def hondo(P, N):      # lo de debajo de cada falda, a la sombra de la falda
            ro = np.hypot(P[:, 0], P[:, 2]); a = np.ones(len(P))
            for f in falda: y, h, R = f.piso; a = np.minimum(a, 1 - .62 * suave(y - R * .55, y, P[:, 1]) * (P[:, 1] < y + .02) * suave(R * 1.05, R * .5, ro)); 
            return a * (1 - .4 * suave(-.1, -.7, N[:, 1]))
        return suma(ms + falda, alto, hondo)
    return hace
DET = ((36, 3), (24, 1), (10, .34))
teje('pino0', pino(7., 1.85, 4, .150, HILERA, 'f3e3bd'), DET, .7); teje('pino1', pino(8.2, 1.55, 5, .25, PUNTO, 'e8b23a'), ((32, 1), (20, .7), (10, .3)), .7); teje('pino2', pino(5.4, 1.95, 3, .165, HILERA, 'd9503a'), DET, .7)
# el árbol redondo es un tronco; la copa, un ovillo de los grandes, la pone siembra()
teje('copa', lambda A, sub: suma([torno([(.34, -.15), (.22, .15), (.17, 2.6)], .13, A, sub, color='8a5230', tinte=0)], 3), ((16, 3), (12, 1), (7, .4)))
# mata: un gorro de punto con su vuelta y su pompón
def mata(A, sub):
    R = .62; q = [(R * .98, -.12), (R * 1.07, .0), (R * 1.07, .10)]; cu = [(R * np.cos(a) ** .8, .10 + .56 * np.sin(a)) for a in np.linspace(0, np.pi / 2, 12)]
    return suma([torno(q, .085, A, max(1, sub * 2), color='f3e3bd', tinte=0), torno(cu, .115, A, sub, mat=PUNTO, raya=lambda k, v: ('ffffff', 1.) if v % 4 else ('e4ead8', 1.)), torno([(x, .60 + y) for x, y in esfera2(.13, .24)], .05, max(8, A // 2), max(1, sub * 2), color='f3e3bd', tinte=0)], 2.4, lambda P, N: .45 + .55 * suave(-.1, .35, P[:, 1]))
teje('mata', mata, ((30, 1), (18, .6), (10, .35)), .2)
# piedras de ganchillo, un poco abolladas
def piedra(sem, tam):
    def bulto(P): return P + (P / np.maximum(np.linalg.norm(P, axis=1, keepdims=True), 1e-4)) * (.05 * np.sin(P[:, :1] * 5 + sem) * np.sin(P[:, 1:2] * 6 + sem * 2) * np.sin(P[:, 2:] * 5 + sem * 3))
    return lambda A, sub: suma([torno([(x * tam[0], y - tam[1]) for x, y in esfera2(1, 2 * tam[1])], (.13, .10, .13)[sem % 3], A, sub, mat=(PUNTO, HILERA, PUNTO)[sem % 3], bulto=lambda P: bulto(P * V(1, 1, tam[2] / tam[0])))], None, lambda P, N: .62 + .38 * suave(-.9, .5, N[:, 1]))
for i, tam in enumerate([(.50, .38, .42), (.47, .42, .44), (.54, .33, .42)]): teje(f'piedra{i}', piedra(i, tam), ((20, 1.6 if i == 1 else 1), (12, .7), (8, .4)))
# almiar: cuerda de lana amarilla enrollada como un cesto, con dos vueltas rojas
AL = [(1.28, -.3), (1.36, .1), (1.52, .8), (1.42, 1.5), (1.02, 2.1), (.50, 2.7), (.14, 3.05)]
teje('almiar', lambda A, sub: suma([torno(AL, .19, A, sub, raya=lambda k, v: ('c9352b', 0.) if v in (6, 13) else (('f2bd3c', 'e8ac2c')[v % 2], 0.)), torno([(x, 2.95 + y) for x, y in esfera2(.24, .46)], .10, max(8, A // 2), sub, color='f3e3bd', tinte=0)], None, lambda P, N: .5 + .5 * suave(-.3, .6, P[:, 1])), ((40, 3), (24, 1), (14, .4)))

# oveja: bolas de ganchillo por lana, cara y patas oscuras, orejas de fieltro. Mira a +z y mide 1,35 de alto
def lleva(M, pos, R=None):
    if R is not None: M.p = M.p @ R.T; M.n = M.n @ R.T
    M.p = M.p + V(*pos); return M
def oveja(A, sub):
    ms = [torno([(x * .50, .30 + y) for x, y in esfera2(1, .98)], .085, A, sub, mat=PUNTO, bulto=lambda P: P * V(1, 1, 1.35))]; g = np.pi * (3 - 5 ** .5); n = 46 if A > 12 else 26 if A > 9 else 0
    for i in range(n): y = 1 - (i + .5) / n * 1.75; r_ = np.sqrt(1 - y * y); a = i * g; c = V(np.cos(a) * r_ * .50, .79 + y * .47, np.sin(a) * r_ * .68); q = (.17 if n > 30 else .22) * (1 + .15 * np.sin(i * 7)); ms.append(lleva(torno([(x, z - q) for x, z in esfera2(q, 2 * q, n=9)], .062, 9 if A > 12 else 6, .8 if A > 12 else .5, color=('ffffff', 'efe9dc')[i % 2]), c, giro(np.degrees(np.arctan2(c[2], .3)) * .6, 0, -np.degrees(np.arctan2(c[0], .3)) * .6)))
    B = max(8, A // 2); cab = giro(62, 0, 0); ms.append(lleva(torno([(x, y - .28) for x, y in esfera2(.20, .56)], .05, max(10, B), sub, color='3a2f3d', tinte=0), (0, 1.02, .82), cab)); ms.append(lleva(torno([(x, y - .13) for x, y in esfera2(.20, .26)], .05, B, sub), (0, 1.24, .66)))
    for s in (1, -1):
        ms.append(lleva(torno([(x, y - .19) for x, y in esfera2(.085, .38)], .05, max(6, B // 2), sub * .7, color='4a3c4e', tinte=0, bulto=lambda P: P * V(1, 1, .45)), (.29 * s, 1.10, .68), giro(0, 0, -100 * s)))
        ms.append(lleva(torno([(x, y - .045) for x, y in esfera2(.05, .09)], .03, 6, .7, color='fbf6ea', tinte=0), (.105 * s, 1.17, .96))); ms.append(lleva(torno([(x, y - .025) for x, y in esfera2(.028, .05)], .02, 6, .7, color='140e14', tinte=0), (.112 * s, 1.18, 1.005)))
        for z in (.36, -.36): ms.append(torno([(.075, -.02), (.085, .03), (.075, .45)], .055, max(6, B // 2), sub, color='3a2f3d', tinte=0, centro=(.24 * s, z)))
    return suma(ms, None, lambda P, N: .5 + .5 * suave(.1, .9, P[:, 1]))
teje('oveja', oveja, ((18, 1), (12, .7), (8, .4)))

# ---------- flores y setas, de nudos y pompones de lana ----------
def nudo(c, r, hilo, A, sub, color, tinte=0., alto=1.): return lleva(torno([(x, y - r * alto) for x, y in esfera2(r, 2 * r * alto, n=9)], hilo, A, sub, color=color, tinte=tinte), c)
def flor(tipo):
    n, r, R, cen, cr = {'marga': (7, .040, .078, 'f0b428', .050), 'edel': (6, .034, .066, 'e6cf7a', .040), 'gen': (5, .046, .046, 'f3e7a0', .026)}[tipo]
    def hace(A, sub):
        B = max(6, A // 2); ms = [torno([(.022, -.05), (.017, .10), (.016, .31)], .026, B, sub, color='5fae3a', tinte=0)]
        for i in range(n): a = i / n * 2 * np.pi; ms.append(nudo((np.cos(a) * R, .335 + (.03 if tipo == 'gen' else .008 * (i % 2)), np.sin(a) * R), r, .024, B, sub, 'ffffff', 1., .85 if tipo != 'gen' else 1.25))
        ms.append(nudo((0, .345 if tipo != 'gen' else .40, 0), cr, .022, B, sub, cen)); ms += [nudo((.05 * s, .03, .02 * s), .034, .024, B, sub, '6cbf42', 0., .6) for s in (1, -1)]
        return suma(ms, .4, lambda P, N: .55 + .45 * suave(-.5, .6, N[:, 1]))
    return hace
for t in ('marga', 'edel', 'gen'): teje(t, flor(t), ((14, 1.6), (10, .8), (6, .4)), .25)
def seta(A, sub):
    B = max(6, A // 2); ms = [torno([(.060, -.05), (.046, .05), (.042, .17)], .030, B, sub, color='f1e6d0', tinte=0), torno([(.03, .145), (.135, .150), (.150, .180), (.125, .235), (.07, .275), (.01, .288)], .032, A, sub, color='d2382c', tinte=0)]
    for a, y, r_ in ((.3, .262, .085), (2.4, .262, .085), (4.4, .262, .085), (1.3, .222, .134), (3.4, .222, .134), (5.4, .222, .134)): ms.append(nudo((np.cos(a) * r_, y, np.sin(a) * r_), .024, .020, 6, sub * .8, 'fbf6ea'))
    return suma(ms, None, lambda P, N: .45 + .55 * suave(-.6, .4, N[:, 1]))
teje('seta', seta, ((18, 1.8), (12, .9), (8, .4)))

# ---------- aguja de punto clavada en el suelo (postes de la valla) y teja de fieltro ----------
def aguja(t):
    def pinta(P, N, M): M.verde = (P[:, 1] > 1.13).astype(np.float32); M.flex = 0 * P[:, 0]; M.largo = 0 * P[:, 0]; M.alc = .1
    return esculpe([Trozo(cono((0, -.5, 0), (0, 1.15, 0), .036, .036), 'c99a5e', 'x', MADERA, 0, .01), Trozo(bola((0, 1.2, 0), .085), 'ffffff', 'x', MADERA, 0, .012)], .014, t, ['x'], pinta=pinta, borde=.002)
guarda('aguja', niveles((520, 170, 80), aguja), .01, .2)
def teja(t):
    def pinta(P, N, M): M.verde = M.color[:, 0] * 0 + 1; M.flex = M.largo = 0 * P[:, 0]; M.alc = .1
    return esculpe([Trozo(caja((0, 0, 0), (.31, .035, .31), .03), 'ffffff', 'x', TEJA)], .016, t, ['x'], pinta=pinta, arruga=lambda P: .010 * np.sin(P[:, 0] * 9 + 1) * np.sin(P[:, 2] * 8))
guarda('teja', niveles((500, 120, 50), teja), .01, .2)

# ---------- ovillos: un solo hilo devanado, con su curva y su foto (madeja.py) ----------
def bola(H, a, b):
    AL, AN = H.shape; bl = gaussian_filter(H, 4, mode=('nearest', 'wrap')); lo, la = np.meshgrid(np.arange(a + 1) / a, np.arange(b + 1) / b); d = np.stack([np.sin(la * np.pi) * np.cos(lo * 2 * np.pi), np.cos(la * np.pi), np.sin(la * np.pi) * np.sin(lo * 2 * np.pi)], -1).reshape(-1, 3); h = bl[np.clip((la * AL).astype(int), 0, AL - 1), (lo * AN).astype(int) % AN].reshape(-1); M = Malla(); M.p = (d * h[:, None] * .5).astype(np.float32); M.n = d.astype(np.float32)
    i, j = np.meshgrid(np.arange(b), np.arange(a), indexing='ij'); f = lambda i, j: i * (a + 1) + j; M.t = np.stack([f(i, j), f(i + 1, j + 1), f(i + 1, j), f(i, j), f(i, j + 1), f(i + 1, j + 1)], -1).reshape(-1, 3).astype(np.uint32); n = len(d); M.color = np.ones((n, 3), np.float32); M.ao = np.ones(n, np.float32); M.largo = np.zeros(n, np.float32); M.mat = np.full(n, 12); M.verde = np.ones(n, np.float32); M.flex = np.zeros(n, np.float32); M.peina = norma(np.cross(d, V(.2, 1, .1)) + V(0, -.4, 0)); return M
from scipy.ndimage import gaussian_filter
for nombre, mallas, que in (('ovillo', ((96, 48), (56, 28), (28, 14)), {}), ('giganta', ((144, 72), (96, 48), (32, 16)), dict(RH=.046, semilla=7, tandas=17, vueltas=(13, 18), R0=.74, AN=2048))):
    H, hilo = madeja.hace(nombre, **que); modelos[nombre] = dict(niveles=[bola(H, *x) for x in mallas], largo=0., trama=.16, viento=0., hilo=hilo, bola=1)

def empaqueta():
    dt = np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('t', 'i1', 4), ('c', 'u1', 4), ('m', 'u1', 4), ('uv', '<f4', 2)]); vs, ix, nv, ni, cab = [], [], 0, 0, {}
    for n, m in modelos.items():
        nn = []
        for M in m['niveles']:
            a = np.zeros(len(M.p), dt); a['p'] = M.p; a['n'][:, :3] = np.round(M.n * 127); a['n'][:, 3] = np.clip(M.largo * 127, 0, 127); a['t'][:, :3] = np.round(norma(M.peina) * 127); a['c'][:, :3] = np.clip(M.color * 255, 0, 255); a['c'][:, 3] = np.clip(M.ao * 255, 0, 255); a['m'][:, 0] = M.mat; a['uv'] = getattr(M, 'uv', np.zeros((len(M.p), 2))); a['m'][:, 1] = np.clip(M.verde * 255, 0, 255); a['m'][:, 2] = np.clip(M.flex * 255, 0, 255)
            vs.append(a); ix.append(M.t.astype('<u4') + nv); nn.append([ni, int(M.t.size)]); nv += len(a); ni += M.t.size
        cab[n] = dict(niveles=nn, largo=m['largo'], trama=m['trama'], viento=m['viento'], radio=round(float(np.linalg.norm(m['niveles'][0].p, axis=1).max()), 3))
    pt, sg, np_, ns = [], [], 0, 0      # los hilos van aparte, en hebras.pack
    for n, m in modelos.items():
        if h := m.get('hilo'): cab[n]['hilo'] = [ns, len(h['seg']), round(float(h['r']), 5), m.get('bola', 0)]; pt.append(h['pt']); sg.append(h['seg'].astype('<u4') + np_); np_ += len(h['pt']); ns += len(h['seg'])
    open('../assets/hebras.pack', 'wb').write(np.array([np_, ns], '<u4').tobytes() + np.concatenate(pt).tobytes() + np.concatenate(sg).tobytes()); print(f'{np_} puntos de hilo, {(np_ * 32 + ns * 4) / 1e6:.2f} MB')
    v = np.concatenate(vs).tobytes(); i = np.concatenate([x.ravel() for x in ix]).tobytes(); c = json.dumps(dict(nv=nv, ni=int(ni), modelos=cab)).encode(); c += b' ' * (-len(c) % 4); open('../assets/cosas.pack', 'wb').write(np.array([len(c)], '<u4').tobytes() + c + v + i); print(f'{nv} vértices, {ni // 3} triángulos, {(len(v) + len(i)) / 1e6:.2f} MB')
empaqueta()
