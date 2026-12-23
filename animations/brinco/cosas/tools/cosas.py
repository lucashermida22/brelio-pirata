"""Esculpe lo que hay por el prado (pinos, matas, piedras, flores, setas, almiares, agujas y tejas) y lo guarda en ../assets/cosas.pack; y el ovillo, en ../assets/ovillo.webp. python3 cosas.py"""
import json, os, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, '../../brinco/tools')
from barro import *

r = np.random.default_rng(5); LANA, FIELTRO, MADERA, METAL = 0, 1, 2, 6
modelos = {}
def guarda(nombre, niveles, largo, trama, viento=0.):
    """niveles: mallas de más a menos detalle; largo: metros que mide la lana más larga; trama: metros que ocupa la foto de la lana"""
    for M in niveles: oclusion([M], M.F, alc=getattr(M, 'alc', .4), n=18); M.ao = .5 + .5 * M.ao
    modelos[nombre] = dict(niveles=niveles, largo=largo, trama=trama, viento=viento); print(f'{nombre:9s}', [len(M.t) for M in niveles], flush=True)
def niveles(tris, hace): return [hace(t) for t in tris]
ruido = lambda P, f, s=0.: np.sin(P[:, 0] * f + s) * np.sin(P[:, 1] * f * 1.13 + s * 2.1) * np.sin(P[:, 2] * f * .91 + s * .7)
def tine(M, c, w): M.color += (hex3(c) - M.color) * np.clip(w, 0, 1)[:, None]

# ---------- piezas tejidas al torno: el hilo da vueltas de verdad, en espiral, y cada vuelta abulta ----------
HILERA, PUNTO, TEJA = 20, 21, 3      # hilo enrollado; punto de media; fieltro con puntadas
def torno(perfil, hilo, A, sub, mat=HILERA, ancho=None, color='ffffff', tinte=1., raya=None, centro=(0, 0), abulta=1., bulto=None):
    """perfil: [(radio, alto)] de abajo arriba; hilo: grueso de una vuelta en metros; A: caras alrededor; sub: cortes por vuelta; raya(k de 0 a 1, vuelta) -> (color, tinte)"""
    q = np.array(perfil, float); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); T = l[-1]; F = max(2, round(T / hilo)); n = max(3, int(F * sub)); fino = np.linspace(0, T, 400)
    qr, qy = (np.interp(fino, l, q[:, i]) for i in (0, 1)); from scipy.ndimage import gaussian_filter1d as g1; s = max(1, .35 * hilo / T * 400); qr, qy = g1(qr, s, mode='nearest'), g1(qy, s, mode='nearest')
    j, i = np.meshgrid(np.arange(n + 1), np.arange(A + 1), indexing='ij'); an = i / A * 2 * np.pi; esp = i / A if mat == HILERA else 0 * an; v = np.clip(j / n * (F + 1) - esp, 0, F); k = v / F * T
    r, y = np.interp(k, fino, qr), np.interp(k, fino, qy); dr = np.interp(k, fino, np.gradient(qr, fino)); dy = np.interp(k, fino, np.gradient(qy, fino)); m = np.hypot(dr, dy) + 1e-9; nr, ny = dy / m, -dr / m; b = (np.abs(np.sin(np.pi * v)) ** .7 - .6) * hilo * .42 * abulta * (mat == HILERA and sub >= 2)
    r2, y2 = np.maximum(r + nr * b, 0), y + ny * b; M = Malla(); M.p = np.stack([r2 * np.cos(an), y2, r2 * np.sin(an)], -1).reshape(-1, 3).astype(np.float32); M.n = np.stack([nr * np.cos(an), ny, nr * np.sin(an)], -1).reshape(-1, 3).astype(np.float32)
    if bulto: M.p = bulto(M.p)
    M.p += V(centro[0], 0, centro[1]); w = ancho or 2 * np.pi * max(r.max(), hilo) / hilo; w = max(6, round(w)); M.uv = np.stack([i / A * w, v], -1).reshape(-1, 2).astype(np.float32); N = len(M.p)
    a_, b_ = np.meshgrid(np.arange(n), np.arange(A), indexing='ij'); f = lambda a, b: a * (A + 1) + b; M.t = np.stack([f(a_, b_), f(a_ + 1, b_), f(a_ + 1, b_ + 1), f(a_, b_), f(a_ + 1, b_ + 1), f(a_, b_ + 1)], -1).reshape(-1, 3).astype(np.uint32); e = M.p[M.t]; M.t = M.t[np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1) > 1e-7]
    M.color = np.tile(hex3(color), (N, 1)); M.verde = np.full(N, tinte, np.float32)
    if raya: M.color, M.verde = (np.array(x, np.float32) for x in zip(*[(lambda c, t: (hex3(c), t))(*raya(kk, int(vv))) for kk, vv in zip((k / T).ravel(), v.ravel())]))
    M.ao = np.ones(N, np.float32); M.largo = np.zeros(N, np.float32); M.mat = np.full(N, mat); M.flex = np.zeros(N, np.float32); M.peina = np.tile(V(0, 1, 0), (N, 1)); return M
def suma(ms, H=None, hondo=None):
    M = Malla(); n = 0; t = []
    for m in ms: t.append(m.t + n); n += len(m.p)
    M.t = np.concatenate(t).astype(np.uint32)
    for c in ('p', 'n', 'uv', 'color', 'verde', 'ao', 'largo', 'mat', 'flex', 'peina'): setattr(M, c, np.concatenate([getattr(m, c) for m in ms]))
    if H: M.flex = np.clip(M.p[:, 1] / H, 0, 1) ** 1.5
    if hondo is not None: M.ao = np.clip(hondo(M.p, M.n), .25, 1).astype(np.float32)
    return M
def teje(nombre, hace, detalle, viento=0.): ms = [hace(*d) for d in detalle]; modelos[nombre] = dict(niveles=ms, largo=0, trama=1, viento=viento); print(f'{nombre:9s}', [len(m.t) for m in ms], flush=True)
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
teje('pino0', pino(7., 1.85, 4, .150, HILERA, 'f3e3bd'), DET, .7); teje('pino1', pino(8.2, 1.55, 5, .155, PUNTO, 'e8b23a'), ((32, 1), (20, .7), (10, .3)), .7); teje('pino2', pino(5.4, 1.95, 3, .165, HILERA, 'd9503a'), DET, .7)
# el árbol redondo es un tronco; la copa, un ovillo de los grandes, la pone siembra()
teje('copa', lambda A, sub: suma([torno([(.34, -.15), (.22, .15), (.17, 2.6)], .13, A, sub, color='8a5230', tinte=0)], 3), ((16, 3), (12, 1), (7, .4)))
# mata: un gorro de punto con su vuelta y su pompón
def mata(A, sub):
    R = .62; q = [(R * .98, -.12), (R * 1.07, .0), (R * 1.07, .10)]; cu = [(R * np.cos(a) ** .8, .10 + .56 * np.sin(a)) for a in np.linspace(0, np.pi / 2, 12)]
    return suma([torno(q, .085, A, max(1, sub * 2), color='f3e3bd', tinte=0), torno(cu, .078, A, sub, mat=PUNTO, raya=lambda k, v: ('ffffff', 1.) if v % 4 else ('e4ead8', 1.)), torno([(x, .60 + y) for x, y in esfera2(.13, .24)], .05, max(8, A // 2), max(1, sub * 2), color='f3e3bd', tinte=0)], 2.4, lambda P, N: .45 + .55 * suave(-.1, .35, P[:, 1]))
teje('mata', mata, ((30, 1), (18, .6), (10, .35)), .2)
# piedras de ganchillo, un poco abolladas
def piedra(sem, tam):
    def bulto(P): return P + (P / np.maximum(np.linalg.norm(P, axis=1, keepdims=True), 1e-4)) * (.05 * np.sin(P[:, :1] * 5 + sem) * np.sin(P[:, 1:2] * 6 + sem * 2) * np.sin(P[:, 2:] * 5 + sem * 3))
    return lambda A, sub: suma([torno([(x * tam[0], y - tam[1]) for x, y in esfera2(1, 2 * tam[1])], .088, A, sub, mat=(PUNTO, HILERA, PUNTO)[sem % 3], bulto=lambda P: bulto(P * V(1, 1, tam[2] / tam[0])))], None, lambda P, N: .62 + .38 * suave(-.9, .5, N[:, 1]))
for i, tam in enumerate([(.50, .38, .42), (.47, .42, .44), (.54, .33, .42)]): teje(f'piedra{i}', piedra(i, tam), ((20, 1.6 if i == 1 else 1), (12, .7), (8, .4)))
# almiar: cuerda de lana amarilla enrollada como un cesto, con dos vueltas rojas
AL = [(1.28, -.3), (1.36, .1), (1.52, .8), (1.42, 1.5), (1.02, 2.1), (.50, 2.7), (.14, 3.05)]
teje('almiar', lambda A, sub: suma([torno(AL, .19, A, sub, raya=lambda k, v: ('c9352b', 0.) if v in (6, 13) else (('f2bd3c', 'e8ac2c')[v % 2], 0.)), torno([(x, 2.95 + y) for x, y in esfera2(.24, .46)], .10, max(8, A // 2), sub, color='f3e3bd', tinte=0)], None, lambda P, N: .5 + .5 * suave(-.3, .6, P[:, 1])), ((40, 3), (24, 1), (14, .4)))

# ---------- flores ----------
def flor(tipo):
    ts = [Trozo(cono((0, 0, 0), (.012, .15, .01), .009, .008), '5fae3a', 'x', FIELTRO, 0, .01), Trozo(cono((.012, .15, .01), (0, .30, 0), .008, .007), '5fae3a', 'x', FIELTRO, 0, .01)]
    for s in (1, -1): ts.append(Trozo(bola((.055 * s, .10 + .02 * s, .01), (.055, .008, .022), giro(0, 20 * s, 28 * s)), '6cbf42', 'x', FIELTRO, 0, .01))
    n = {'marga': 9, 'edel': 8, 'gen': 5}[tipo]
    for i in range(n):
        a = i / n * 360; R = giro(0, a, 0) @ giro({'marga': -14, 'edel': -8 - 14 * (i % 2), 'gen': -52}[tipo], 0, 0); l, w = {'marga': (.062, .023), 'edel': (.066 - .016 * (i % 2), .019), 'gen': (.055, .030)}[tipo]; c = V(0, .305, 0) + R @ V(0, 0, l * 1.05); ts.append(Trozo(bola(c, (w, .0085, l), R), 'ffffff', 'x', FIELTRO, 0, .006))
    ts.append(Trozo(bola((0, .315, 0), {'marga': (.036, .024, .036), 'edel': (.026, .02, .026), 'gen': (.018, .026, .018)}[tipo]), {'marga': 'f0b428', 'edel': 'd9c06a', 'gen': 'f3e7a0'}[tipo], 'x', FIELTRO, 0, .006))
    def pinta(P, N, M):
        pet = (P[:, 1] > .27) & (M.color.min(1) > .93); M.verde = pet.astype(np.float32); ro = np.hypot(P[:, 0], P[:, 2]); M.color[pet] *= (.72 + .28 * suave(.02, .09, ro[pet]))[:, None]; M.flex = np.clip(P[:, 1] / .3, 0, 1) ** 1.4; M.peina = norma(N + .01); M.alc = .06
    return lambda t: esculpe(ts, .0062, t, ['x'], pinta=pinta, borde=.003)
for t in ('marga', 'edel', 'gen'): guarda(t, niveles((900, 260, 90), flor(t)), .03, .14, .25)

def seta(t):
    ts = [Trozo(cono((0, 0, 0), (0, .15, 0), .045, .036), 'f1e6d0', 'x', FIELTRO, 0, .02), Trozo(bola((0, .17, 0), (.125, .085, .125)), 'd2382c', 'x', FIELTRO, 0, .012)]
    lun = [V(np.cos(a) * np.sin(b) * .125, .17 + np.cos(b) * .085, np.sin(a) * np.sin(b) * .125) for a, b in ((0, .0), (.3, .8), (1.6, .75), (2.9, .85), (4.1, .7), (5.2, .9), (.9, 1.25), (2.2, 1.3), (3.5, 1.25), (4.7, 1.3), (5.9, 1.3))]; ts += [Trozo(bola(p, .019), 'fbf6ea', 'x', FIELTRO, 0, .004) for p in lun]
    def pinta(P, N, M): M.verde = M.flex = 0 * P[:, 0]; M.peina = norma(N + V(0, -.3, 0)); M.alc = .12
    return esculpe(ts, .008, t, ['x'], vacia=[(bola((0, .115, 0), (.13, .035, .13)), .02)] if False else (), pinta=pinta, borde=.003)
guarda('seta', niveles((1100, 320, 110), seta), .022, .12)

# ---------- aguja de punto clavada en el suelo (postes de la valla) y teja de fieltro ----------
def aguja(t):
    def pinta(P, N, M): M.verde = (P[:, 1] > 1.13).astype(np.float32); M.flex = 0 * P[:, 0]; M.largo = 0 * P[:, 0]; M.alc = .1
    return esculpe([Trozo(cono((0, -.5, 0), (0, 1.15, 0), .036, .036), 'c99a5e', 'x', MADERA, 0, .01), Trozo(bola((0, 1.2, 0), .085), 'ffffff', 'x', MADERA, 0, .012)], .014, t, ['x'], pinta=pinta, borde=.002)
guarda('aguja', niveles((520, 170, 80), aguja), .01, .2)
def teja(t):
    def pinta(P, N, M): M.verde = M.color[:, 0] * 0 + 1; M.flex = M.largo = 0 * P[:, 0]; M.alc = .1
    return esculpe([Trozo(caja((0, 0, 0), (.31, .035, .31), .03), 'ffffff', 'x', TEJA)], .016, t, ['x'], pinta=pinta, arruga=lambda P: .010 * np.sin(P[:, 0] * 9 + 1) * np.sin(P[:, 2] * 8))
guarda('teja', niveles((500, 120, 50), teja), .01, .2)

# ---------- ovillo: el hilo devanado de verdad, y su foto desde fuera ----------
def ovillo(nombre='ovillo', RH=.040, mas=1, U=150, AN=1024, mallas=((56, 28), (28, 14), (16, 9)), largo=.05, trama=.16, calidad=88):
    import trimesh; t0 = time.time(); q = np.random.default_rng(11); tubos = []
    # tandas de vueltas paralelas; cada tanda, en otra dirección y un poco más afuera
    ejes = norma(np.array([[0, 1, .15], [1, .1, .2], [.1, .25, 1], [1, 1, -.4], [-1, .9, .6], [.5, -.35, 1], [.9, .5, .9], [-.35, 1, -.55], [1, -.6, .1]], float))
    if mas > 1: ejes = np.concatenate([ejes, norma(q.normal(size=(9, 3)))])
    for c, e in enumerate(ejes):
        x = norma(np.cross(e, [.3, .2, .9])); y = np.cross(e, x); n = int(([15, 15, 13, 11, 10, 9, 8, 6, 5] * 2)[c] * mas); R = .80 + (.024 if mas == 1 else .0125) * c
        for j in range(n):
            h = (j - (n - 1) / 2) * RH * 1.93 + q.normal() * .004; rr = np.sqrt(max(R * R - h * h, .01)); a = np.linspace(0, 2 * np.pi, U, endpoint=False) + q.uniform(0, 6); on = 1 + .012 * np.sin(a * 3 + q.uniform(0, 6)) + .008 * np.sin(a * 7 + q.uniform(0, 6)); w = h + .02 * np.sin(a * 2 + j * .25 + c)
            tubos.append((np.outer(np.cos(a) * rr * on, x) + np.outer(np.sin(a) * rr * on, y) + np.outer(w, e), q.uniform(0, 1), c))
    L = 10; V_, T_, S_, id_ = [], [], [], []; base = 0
    for P, *_ in tubos:
        t = norma(np.roll(P, -1, 0) - np.roll(P, 1, 0)); n = norma(P); n = norma(n - t * np.sum(n * t, 1)[:, None]); b = np.cross(t, n); an = np.arange(L) / L * 2 * np.pi; W = P[:, None] + RH * (np.cos(an)[None, :, None] * n[:, None] + np.sin(an)[None, :, None] * b[:, None]); V_.append(W.reshape(-1, 3))
        i, j = np.meshgrid(np.arange(U), np.arange(L), indexing='ij'); f = lambda i, j: base + (i % U) * L + j % L; T_.append(np.stack([f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j), f(i + 1, j + 1), f(i, j + 1)], -1).reshape(-1, 3)); base += U * L
    m = trimesh.Trimesh(np.concatenate(V_), np.concatenate(T_), process=False); AL = AN // 2; mm = AN / 1024
    lon, lat = np.meshgrid((np.arange(AN) + .5) / AN * 2 * np.pi, (np.arange(AL) + .5) / AL * np.pi); D = np.stack([np.sin(lat) * np.cos(lon), np.cos(lat), np.sin(lat) * np.sin(lon)], -1).reshape(-1, 3)
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    tri = RayMeshIntersector(m).intersects_first(D * 1.4, -D); assert (tri >= 0).all(); k = tri // (U * L * 2); seg = (tri // 2 % (U * L)) // L
    # del triángulo a su hilo: altura, normal del tubo y cabos torcidos, con cuentas exactas
    C = np.stack([x[0] for x in tubos]); az = np.array([x[1] for x in tubos]); tanda = np.array([x[2] for x in tubos]); A, B = C[k, seg], C[k, (seg + 1) % U]; t = norma(B - A); 
    # punto donde el rayo D·x toca el cilindro (A, t, RH)
    dd = D - t * np.sum(D * t, 1)[:, None]; aa = A - t * np.sum(A * t, 1)[:, None]; a2 = np.sum(dd * dd, 1); b2 = np.sum(dd * aa, 1); c2 = np.sum(aa * aa, 1) - RH ** 2; disc = np.maximum(b2 * b2 - a2 * c2, 0); x = (b2 + np.sqrt(disc)) / a2; x = np.where(np.isfinite(x) & (x > .6), x, np.linalg.norm(A, axis=1) + RH * .3); X = D * x[:, None]; N = norma(X - A - t * np.sum((X - A) * t, 1)[:, None])
    tr = np.linalg.norm(B - A, axis=1); s = (seg + np.clip(np.sum((X - A) * t, 1) / tr, 0, 1)) * tr; up = norma(D - t * np.sum(D * t, 1)[:, None]); an = np.arctan2(np.sum(N * np.cross(t, up), 1), np.sum(N * up, 1))
    f = an * 1.5 - s * 1.36 / RH; cabo = np.abs(np.sin(f)); g = np.cos(f) * np.sign(np.sin(f)); bi = norma(np.cross(t, N)); fib = np.sin(an * 9 - s * 7.6 / RH + az[k] * 40) * .5 + np.sin(an * 17 - s * 12.4 / RH) * .5; N2 = norma(N - bi * (g * .55 * (1 - cabo ** 3) + .12 * fib)[:, None] + t * (g * .30)[:, None])
    H = x.reshape(AL, AN); from scipy.ndimage import gaussian_filter as gf; bl = lambda z, q: gf(z, q, mode=('nearest', 'wrap')); ao = np.clip(1 - (.36 / RH) * np.clip(bl(H, 7) - H, 0, 1) - (.2 / RH) * np.clip(bl(H, 20) - H, 0, 1), .12, 1) * (.55 + .45 * cabo.reshape(AL, AN) ** .6)
    tono = (.5 + .16 * fib + .22 * (az[k] - .5)).reshape(AL, AN); hh = np.clip((H - .7) / .4, 0, 1); T = N2.reshape(AL, AN, 3) * .5 + .5
    im = np.concatenate([np.dstack([T, ao]), np.dstack([np.repeat(tono[..., None], 1, 2), hh[..., None], (tanda[k].reshape(AL, AN, 1) + .5) / 18, np.ones((AL, AN, 1))])], 0); Image.fromarray(np.clip(im * 255 + .5, 0, 255).astype(np.uint8)).save(f'../assets/{nombre}.webp', quality=calidad, alpha_quality=calidad, method=4, exact=True)
    Image.fromarray(np.clip(np.dstack([ao * (.4 + tono) * (.5 + .5 * np.clip(N2 @ norma(V(.4, .8, .5)), 0, 1).reshape(AL, AN))] * 3) * 255, 0, 255).astype(np.uint8)).save(f'/tmp/w/{nombre}.png')
    def esfera(a, b):
        lo, la = np.meshgrid(np.arange(a + 1) / a, np.arange(b + 1) / b); d = np.stack([np.sin(la * np.pi) * np.cos(lo * 2 * np.pi), np.cos(la * np.pi), np.sin(la * np.pi) * np.sin(lo * 2 * np.pi)], -1).reshape(-1, 3); h = bl(H, 2.5 * mm)[np.clip((la * AL).astype(int), 0, AL - 1), (lo * AN).astype(int) % AN].reshape(-1); M = Malla(); M.p = (d * h[:, None] * .5).astype(np.float32); M.n = d.astype(np.float32)
        i, j = np.meshgrid(np.arange(b), np.arange(a), indexing='ij'); f = lambda i, j: i * (a + 1) + j; M.t = np.stack([f(i, j), f(i + 1, j + 1), f(i + 1, j), f(i, j), f(i, j + 1), f(i + 1, j + 1)], -1).reshape(-1, 3).astype(np.uint32); n = len(d); M.color = np.ones((n, 3), np.float32); M.ao = np.ones(n, np.float32); M.largo = np.ones(n, np.float32); M.mat = np.full(n, 12); M.verde = np.ones(n, np.float32); M.flex = np.zeros(n, np.float32); M.peina = norma(np.cross(d, V(.2, 1, .1)) + V(0, -.4, 0)); return M
    modelos[nombre] = dict(niveles=[esfera(*x) for x in mallas], largo=largo, trama=trama, viento=0.); print(nombre, f'{time.time() - t0:.1f} s, H', H.min(), H.max())
ovillo(); ovillo('giganta', .0165, 2.4, 420, 2048, ((144, 72), (72, 36), (32, 16)), .02, .06, 80)

def empaqueta():
    dt = np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('t', 'i1', 4), ('c', 'u1', 4), ('m', 'u1', 4), ('uv', '<f4', 2)]); vs, ix, nv, ni, cab = [], [], 0, 0, {}
    for n, m in modelos.items():
        nn = []
        for M in m['niveles']:
            a = np.zeros(len(M.p), dt); a['p'] = M.p; a['n'][:, :3] = np.round(M.n * 127); a['n'][:, 3] = np.clip(M.largo * 127, 0, 127); a['t'][:, :3] = np.round(norma(M.peina) * 127); a['c'][:, :3] = np.clip(M.color * 255, 0, 255); a['c'][:, 3] = np.clip(M.ao * 255, 0, 255); a['m'][:, 0] = M.mat; a['uv'] = getattr(M, 'uv', np.zeros((len(M.p), 2))); a['m'][:, 1] = np.clip(M.verde * 255, 0, 255); a['m'][:, 2] = np.clip(M.flex * 255, 0, 255)
            vs.append(a); ix.append(M.t.astype('<u4') + nv); nn.append([ni, int(M.t.size)]); nv += len(a); ni += M.t.size
        cab[n] = dict(niveles=nn, largo=m['largo'], trama=m['trama'], viento=m['viento'], radio=round(float(np.linalg.norm(m['niveles'][0].p, axis=1).max()), 3))
    v = np.concatenate(vs).tobytes(); i = np.concatenate([x.ravel() for x in ix]).tobytes(); c = json.dumps(dict(nv=nv, ni=int(ni), modelos=cab)).encode(); c += b' ' * (-len(c) % 4); open('../assets/cosas.pack', 'wb').write(np.array([len(c)], '<u4').tobytes() + c + v + i); print(f'{nv} vértices, {ni // 3} triángulos, {(len(v) + len(i)) / 1e6:.2f} MB')
empaqueta()
