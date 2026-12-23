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
    for M in niveles: oclusion([M], M.F, alc=getattr(M, 'alc', .4), n=18)
    modelos[nombre] = dict(niveles=niveles, largo=largo, trama=trama, viento=viento); print(f'{nombre:9s}', [len(M.t) for M in niveles], flush=True)
def niveles(tris, hace): return [hace(t) for t in tris]
ruido = lambda P, f, s=0.: np.sin(P[:, 0] * f + s) * np.sin(P[:, 1] * f * 1.13 + s * 2.1) * np.sin(P[:, 2] * f * .91 + s * .7)
def tine(M, c, w): M.color += (hex3(c) - M.color) * np.clip(w, 0, 1)[:, None]

# ---------- pinos: faldones de lana, uno sobre otro, con el borde a mechones ----------
def pino(alto, ancho, pisos, sem, copa=.9):
    q = np.random.default_rng(sem); T = []
    for j in range(pisos):
        k = j / pisos; yb = alto * (.13 + .80 * k ** .92); h = alto * (.34 - .10 * k); T.append((yb, h, ancho * (1 - k) ** copa * q.uniform(.92, 1.06) + .10, q.integers(6, 9), q.uniform(0, 6.28), q.uniform(-.06, .06, 2) * ancho))
    def F(P):
        d = np.linalg.norm(P[:, [0, 2]], axis=1) - .17 - .05 * np.exp(-P[:, 1] * 3); d = np.maximum(d, P[:, 1] - alto * .6)
        for yb, h, R, n, f, c in T:
            x, z = P[:, 0] - c[0], P[:, 2] - c[1]; a = np.arctan2(z, x); ro = np.hypot(x, z); lob = np.abs(np.cos(a * n / 2 + f)) ** .7; b = yb - R * .20 * lob * np.clip(ro / R, 0, 1) ** 2
            u = np.clip((P[:, 1] - b) / h, 0, 1); rr = R * (.80 + .20 * lob) * (1 - u) ** .8 * (1 + .10 * np.sin(np.pi * np.clip(u * 1.6, 0, 1))); e = np.maximum((ro - rr) * .72, (b + R * .16 * np.clip(1 - ro / R, 0, 1) - P[:, 1]) * .9)
            m = np.clip(.5 + .5 * (d - e) / .05, 0, 1); d = d + (e - d) * m - .05 * m * (1 - m)
        return d
    def pinta(P, N, M):
        ro = np.hypot(P[:, 0], P[:, 2]); s = np.zeros(len(P)); den = np.zeros(len(P)); y = P[:, 1]
        for yb, h, R, *_ in T: u = 1 - np.clip((y - yb + R * .2) / h, 0, 1); borde = np.clip(ro / (R * u ** .8 + .05), 0, 1) ** 4 * u ** 1.6; s = np.maximum(s, borde * (y > yb - R * .25) * (y < yb + h))
        tronco = suave(alto * .16, alto * .10, y) * suave(.34, .22, ro); M.color[:] = hex3('8f8f8f'); tine(M, 'ffffff', s); M.color *= (.62 + .38 * suave(0, alto, y))[:, None]
        M.color[:] = M.color * (1 - tronco[:, None]) + hex3('6b452b') * tronco[:, None]; M.mat[:] = np.where(tronco > .5, FIELTRO, LANA); M.verde = 1 - tronco
        abajo = suave(.1, -.5, N[:, 1]); M.color *= (1 - .45 * abajo * (1 - tronco))[:, None]; M.largo = (1 - tronco) * (.55 + .45 * s) * (1 - .6 * abajo)
        f = np.stack([P[:, 0], 0 * y, P[:, 2]], 1); M.peina = norma(norma(f) * .6 + V(0, -1, 0)); M.flex = np.clip(y / alto, 0, 1) ** 1.5; M.alc = ancho * .55
    b = ancho * 1.25
    return lambda t: esculpe([Trozo(bola((0, 1, 0), 1), 'ffffff', 'x')], .062 if t > 2000 else .085, t, ['x'], campo=F, limites=((-b, -.1, -b), (b, alto * 1.02 + .2, b)), pinta=pinta)
guarda('pino0', niveles((3200, 1100, 340), pino(7., 1.75, 6, 1)), .30, 1.25, 1.)
guarda('pino1', niveles((3000, 1000, 320), pino(8.2, 1.45, 7, 2, .8)), .27, 1.2, 1.)
guarda('pino2', niveles((2800, 900, 300), pino(5.2, 1.85, 4, 3, .8)), .34, 1.35, 1.)

# ---------- matas y árboles de pompón ----------
def pompon(bolas, tronco, sem):
    ts = [Trozo(bola(c, q), 'ffffff', 'x', LANA, 1., .16) for c, q in bolas]
    if tronco: ts.append(Trozo(cono((0, 0, 0), (0, tronco, 0), .16, .11), '6b452b', 'x', FIELTRO, 0., .06))
    H = max(c[1] + (q if np.isscalar(q) else q[1]) for c, q in bolas)
    def pinta(P, N, M):
        t = (M.mat == FIELTRO).astype(np.float32); M.verde = 1 - t; k = (.60 + .40 * suave(H * .15, H, P[:, 1]))[:, None]; M.color[:] = M.color * k * (1 - t[:, None]) + hex3('6b452b') * t[:, None]; M.color += (ruido(P, 5., sem) * .06 * (1 - t))[:, None]; M.color = np.clip(M.color, 0, 1)
        M.peina = norma(N * .4 + V(0, -.7, 0) + .3 * np.stack([np.sin(P[:, 1] * 7), 0 * t, np.cos(P[:, 1] * 6)], 1)); M.flex = np.clip(P[:, 1] / H, 0, 1) ** 1.5; M.largo *= .7 + .3 * suave(0, H * .4, P[:, 1]); M.alc = .7
    return lambda t: esculpe(ts, .05 if H > 2 else .025, t, ['x'], pinta=pinta, limites=None, arruga=lambda P: .02 * ruido(P, 6., sem), vacia=[(lambda P: P[:, 1] + .02, .02)] if not tronco else ())
guarda('copa', niveles((2600, 800, 280), pompon([((0, 3.1, 0), 1.15), ((.75, 2.6, .2), .8), ((-.7, 2.7, -.25), .85), ((.1, 2.5, -.75), .75), ((-.1, 2.55, .8), .72), ((.15, 3.95, .05), .75)], 2.4, 1)), .36, 1.2, 1.)
guarda('mata', niveles((1300, 420, 160), pompon([((0, .32, 0), .40), ((.36, .22, .1), .28), ((-.33, .24, -.08), .30), ((.05, .2, -.32), .26), ((-.02, .22, .33), .26), ((.2, .5, -.12), .2), ((-.2, .48, .14), .19)], 0, 2)), .24, .75, .3)

# ---------- piedras de fieltro con su musgo de lana arriba ----------
def piedra(sem, tam):
    q = np.random.default_rng(sem); ts = [Trozo(bola((0, 0, 0), tam), 'ffffff', 'x', FIELTRO, 0., .2)] + [Trozo(bola(V(*q.uniform(-.5, .5, 3)) * V(*tam), V(*tam) * q.uniform(.45, .7)), 'ffffff', 'x', FIELTRO, 0., .14) for _ in range(4)]
    def pinta(P, N, M):
        M.flex = 0 * P[:, 0]; n1 = ruido(P, 7., sem) + .5 * ruido(P, 17., sem); M.color[:] = hex3('ffffff') * (.86 + .14 * n1)[:, None]; mu = suave(.62, .90, N[:, 1] + .35 * n1); M.verde = 1 - mu; tine(M, '6f8a35', mu * .95); M.largo = mu; M.mat[:] = np.where(mu > .5, LANA, FIELTRO)
        M.peina = norma(N * .1 + V(.3, -.2, .5)); M.alc = .3
    return lambda t: esculpe(ts, .04, t, ['x'], pinta=pinta, arruga=lambda P: .018 * ruido(P, 9., sem))
for i, tam in enumerate([(.5, .36, .42), (.46, .42, .44), (.55, .30, .40)]): guarda(f'piedra{i}', niveles((420, 130, 60), piedra(i + 3, tam)), .07, .30)

# ---------- flores ----------
def flor(tipo):
    ts = [Trozo(cono((0, 0, 0), (.012, .15, .01), .009, .008), '4f7a2c', 'x', FIELTRO, 0, .01), Trozo(cono((.012, .15, .01), (0, .30, 0), .008, .007), '4f7a2c', 'x', FIELTRO, 0, .01)]
    for s in (1, -1): ts.append(Trozo(bola((.055 * s, .10 + .02 * s, .01), (.055, .008, .022), giro(0, 20 * s, 28 * s)), '5d8a34', 'x', FIELTRO, 0, .01))
    n = {'marga': 9, 'edel': 8, 'gen': 5}[tipo]
    for i in range(n):
        a = i / n * 360; R = giro(0, a, 0) @ giro({'marga': -14, 'edel': -8 - 14 * (i % 2), 'gen': -52}[tipo], 0, 0); l, w = {'marga': (.062, .023), 'edel': (.066 - .016 * (i % 2), .019), 'gen': (.055, .030)}[tipo]; c = V(0, .305, 0) + R @ V(0, 0, l * 1.05); ts.append(Trozo(bola(c, (w, .0085, l), R), 'ffffff', 'x', FIELTRO, 0, .006))
    ts.append(Trozo(bola((0, .315, 0), {'marga': (.036, .024, .036), 'edel': (.026, .02, .026), 'gen': (.018, .026, .018)}[tipo]), {'marga': 'f0b428', 'edel': 'd9c06a', 'gen': 'f3e7a0'}[tipo], 'x', LANA, .5, .006))
    def pinta(P, N, M):
        pet = (P[:, 1] > .27) & (M.color.min(1) > .93); M.verde = pet.astype(np.float32); ro = np.hypot(P[:, 0], P[:, 2]); M.color[pet] *= (.72 + .28 * suave(.02, .09, ro[pet]))[:, None]; M.flex = np.clip(P[:, 1] / .3, 0, 1) ** 1.4; M.peina = norma(N + .01); M.alc = .06
    return lambda t: esculpe(ts, .0062, t, ['x'], pinta=pinta, borde=.003)
for t in ('marga', 'edel', 'gen'): guarda(t, niveles((900, 260, 90), flor(t)), .03, .14, .25)

def seta(t):
    ts = [Trozo(cono((0, 0, 0), (0, .15, 0), .045, .036), 'f1e6d0', 'x', FIELTRO, 0, .02), Trozo(bola((0, .17, 0), (.125, .085, .125)), 'd2382c', 'x', FIELTRO, .25, .012)]
    lun = [V(np.cos(a) * np.sin(b) * .125, .17 + np.cos(b) * .085, np.sin(a) * np.sin(b) * .125) for a, b in ((0, .0), (.3, .8), (1.6, .75), (2.9, .85), (4.1, .7), (5.2, .9), (.9, 1.25), (2.2, 1.3), (3.5, 1.25), (4.7, 1.3), (5.9, 1.3))]; ts += [Trozo(bola(p, .019), 'fbf6ea', 'x', LANA, .5, .004) for p in lun]
    def pinta(P, N, M): M.verde = M.flex = 0 * P[:, 0]; M.peina = norma(N + V(0, -.3, 0)); M.alc = .12
    return esculpe(ts, .008, t, ['x'], vacia=[(bola((0, .115, 0), (.13, .035, .13)), .02)] if False else (), pinta=pinta, borde=.003)
guarda('seta', niveles((1100, 320, 110), seta), .022, .12)

# ---------- almiar: lana de paja, atado con dos cuerdas ----------
def almiar(t):
    def F(P):
        ro = np.hypot(P[:, 0], P[:, 2]); y = P[:, 1]; rr = np.interp(y, [-.4, 0, .8, 1.5, 2.1, 2.75, 3.1, 3.2], [1.25, 1.32, 1.55, 1.42, .98, .42, .16, .0]); d = (ro - rr) * .75
        for yy in (.75, 1.62): d += .05 * np.exp(-((y - yy) / .07) ** 2)
        return np.minimum(np.maximum(d, -y - .4), np.maximum(ro - .05, np.abs(y - 3.2) - .45))
    def pinta(P, N, M):
        y = P[:, 1]; ro = np.hypot(P[:, 0], P[:, 2]); palo = (y > 3.12) & (ro < .09); at = np.max([np.exp(-((y - q) / .045) ** 2) for q in (.75, 1.62)], 0); M.color[:] = hex3('e2b352') * (.70 + .30 * suave(-.2, 2.6, y))[:, None]; M.color += .05 * ruido(P, 4.)[:, None]; tine(M, '7a4a2a', at); tine(M, '6b452b', palo * 1.)
        M.largo = (1 - at) * (1 - palo); M.mat[:] = np.where((at > .5) | palo, FIELTRO, LANA); M.verde = 0 * y; M.flex = 0 * y; M.peina = norma(np.stack([P[:, 0], 0 * y, P[:, 2]], 1) * .25 + V(0, -1, 0)); M.alc = .5; M.color = np.clip(M.color, 0, 1)
    return esculpe([Trozo(bola((0, 1, 0), 1), 'ffffff', 'x')], .05, t, ['x'], campo=F, limites=((-1.8, -.45, -1.8), (1.8, 3.75, 1.8)), pinta=pinta)
guarda('almiar', niveles((2400, 800, 260), almiar), .17, .75)

# ---------- aguja de punto clavada en el suelo (postes de la valla) y teja de fieltro ----------
def aguja(t):
    def pinta(P, N, M): M.verde = (P[:, 1] > 1.13).astype(np.float32); M.flex = 0 * P[:, 0]; M.largo = 0 * P[:, 0]; M.alc = .1
    return esculpe([Trozo(cono((0, -.5, 0), (0, 1.15, 0), .036, .036), 'c99a5e', 'x', MADERA, 0, .01), Trozo(bola((0, 1.2, 0), .085), 'ffffff', 'x', MADERA, 0, .012)], .014, t, ['x'], pinta=pinta, borde=.002)
guarda('aguja', niveles((520, 170, 80), aguja), .01, .2)
def teja(t):
    def pinta(P, N, M):
        x, y, z = P.T; bx = .30 - np.abs(x); bz = .30 - np.abs(z); pu = np.minimum(bx, bz); cos = np.exp(-((pu - .045) / .008) ** 2) * (np.sin((x + z) * 95) > -.2); M.color[:] = hex3('ffffff') * .9; tine(M, 'fff3dc', cos); M.verde = 1 - cos; M.flex = M.largo = 0 * x; M.alc = .1
    return esculpe([Trozo(caja((0, 0, 0), (.31, .035, .31), .03), 'ffffff', 'x', FIELTRO)], .016, t, ['x'], pinta=pinta, arruga=lambda P: .010 * np.sin(P[:, 0] * 9 + 1) * np.sin(P[:, 2] * 8))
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
    dt = np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('t', 'i1', 4), ('c', 'u1', 4), ('m', 'u1', 4)]); vs, ix, nv, ni, cab = [], [], 0, 0, {}
    for n, m in modelos.items():
        nn = []
        for M in m['niveles']:
            a = np.zeros(len(M.p), dt); a['p'] = M.p; a['n'][:, :3] = np.round(M.n * 127); a['n'][:, 3] = np.clip(M.largo * 127, 0, 127); a['t'][:, :3] = np.round(norma(M.peina) * 127); a['c'][:, :3] = np.clip(M.color * 255, 0, 255); a['c'][:, 3] = np.clip(M.ao * 255, 0, 255); a['m'][:, 0] = M.mat; a['m'][:, 1] = np.clip(M.verde * 255, 0, 255); a['m'][:, 2] = np.clip(M.flex * 255, 0, 255)
            vs.append(a); ix.append(M.t.astype('<u4') + nv); nn.append([ni, int(M.t.size)]); nv += len(a); ni += M.t.size
        cab[n] = dict(niveles=nn, largo=m['largo'], trama=m['trama'], viento=m['viento'], radio=round(float(np.linalg.norm(m['niveles'][0].p, axis=1).max()), 3))
    v = np.concatenate(vs).tobytes(); i = np.concatenate([x.ravel() for x in ix]).tobytes(); c = json.dumps(dict(nv=nv, ni=int(ni), modelos=cab)).encode(); c += b' ' * (-len(c) % 4); open('../assets/cosas.pack', 'wb').write(np.array([len(c)], '<u4').tobytes() + c + v + i); print(f'{nv} vértices, {ni // 3} triángulos, {(len(v) + len(i)) / 1e6:.2f} MB')
empaqueta()
