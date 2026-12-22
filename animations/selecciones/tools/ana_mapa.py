#!/usr/bin/env python3
"""Hornea el mapa en relieve del Mediterráneo para «Ana» (animations/selecciones/ana/mapa.js).

Alturas y fondos marinos reales (teselas Terrarium, dominio público) → normales, oclusión, sombra rasante, distancia a la costa y territorios.
Unidades del modelo: 1 = 1 grado de longitud (Mercator). X = lon - 10,5 · Z = 43,36 - mercator(lat) en grados · Y = altura exagerada.

  ~/venv/bin/python ana_mapa.py --cache ~/mapa [--ver /tmp/ver.jpg]
"""
import argparse, io, json, math, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ap = argparse.ArgumentParser(); ap.add_argument('--cache', default=os.path.expanduser('~/mapa')); ap.add_argument('--ver'); ap.add_argument('--solo', default='')
A = ap.parse_args(); CACHE = A.cache
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
LON0, M0 = 10.5, 43.36
merc = lambda lat: math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))
X = lambda lon: lon - LON0
Z = lambda lat: M0 - merc(lat)
L = np.array([-.82, .45, -.36]); L /= np.linalg.norm(L)                      # hacia la lámpara (la misma dirección que usa mapa.js)

# regiones: x0, x1, z0, z1, ancho en píxeles, zoom de las teselas
REG = {
    'g': (-15.5, 15.5, -7.15, 7.15, 2048, 8),
    'o': (X(-3.0), X(5.0), Z(43.75), Z(37.55), 2048, 9),
    'e': (X(7.6), X(18.8), Z(42.95), Z(36.0), 2048, 9),
    'a': (X(20.4), X(25.2), Z(40.05), Z(36.35), 1024, 9),
}
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png'
ses = requests.Session(); ses.headers['User-Agent'] = 'generic'

def tesela(z, x, y):
    f = f'{CACHE}/tiles/{z}-{x}-{y}.png'
    if not os.path.exists(f):
        for k in range(4):
            r = ses.get(URL.format(z, x, y), timeout=30)
            if r.ok: open(f, 'wb').write(r.content); break
    a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def alturas(x0, x1, z0, z1, W, z):
    n = 256 * 2 ** z; px = lambda x: (x + LON0 + 180) / 360 * n; py = lambda q: (.5 - (M0 - q) / 360) * n
    a, b, c, d = px(x0), px(x1), py(z0), py(z1); i0, i1, j0, j1 = int(a // 256), int(b // 256), int(c // 256), int(d // 256)
    J = [(i, j) for j in range(j0, j1 + 1) for i in range(i0, i1 + 1)]
    with ThreadPoolExecutor(16) as ex: T = list(ex.map(lambda t: tesela(z, *t), J))
    M = np.zeros(((j1 - j0 + 1) * 256, (i1 - i0 + 1) * 256), np.float32)
    for (i, j), t in zip(J, T): M[(j - j0) * 256:(j - j0 + 1) * 256, (i - i0) * 256:(i - i0 + 1) * 256] = t
    H = int(round(W * (z1 - z0) / (x1 - x0) / 8) * 8)
    box = (a - i0 * 256, c - j0 * 256, b - i0 * 256, d - j0 * 256); f = Image.Resampling.LANCZOS if (b - a) > W else Image.Resampling.BICUBIC
    im = lambda q: np.asarray(Image.fromarray(q).resize((W, H), f, box=box))
    return im(M), im((M > 0).astype(np.float32))

def relieve(h):                                                                  # km → unidades del modelo
    return .132 * np.power(np.maximum(h, 0) / 1000, .90)

def pm(u, n, k, lam=.2):                                                         # difusión anisótropa: aristas limpias, como talladas a gubia
    for _ in range(n):
        g = [np.roll(u, s, a) - u for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))]
        u = u + lam * sum(q * np.exp(-(q / k) ** 2) for q in g)
    return u

def corre(a, dx, dy):                                                            # desplazamiento entero con borde repetido
    H, W = a.shape; o = np.pad(a, ((abs(dy), abs(dy)), (abs(dx), abs(dx))), mode='edge')
    return o[abs(dy) + dy:abs(dy) + dy + H, abs(dx) + dx:abs(dx) + dx + W]

def gris(q): return Image.fromarray(np.clip(np.round(q * 255), 0, 255).astype(np.uint8), 'L')
def apila(P): return Image.fromarray(np.vstack([np.asarray(p) for p in P]), 'L')
def mitad(q): return np.asarray(Image.fromarray(q.astype(np.float32)).resize((q.shape[1] // 2, q.shape[0] // 2), Image.Resampling.BOX))

def region(k):
    x0, x1, z0, z1, W, z = REG[k]; h, tierra = alturas(x0, x1, z0, z1, W, z); H = h.shape[0]; ppu = W / (x1 - x0)
    # tierra o mar, sin motas ni lagunas pequeñas
    m = nd.gaussian_filter(tierra, 1.1) > .5
    lab, n = nd.label(m); s = nd.sum_labels(m, lab, np.arange(n + 1)); m = m & (s[lab] > (ppu * .035) ** 2)
    lab, n = nd.label(~m); s = nd.sum_labels(~m, lab, np.arange(n + 1)); m = m | (s[lab] < (ppu * .30) ** 2) & ~m
    suave = nd.gaussian_filter(m.astype(np.float32), 1.0); m = suave > .5
    d = nd.distance_transform_edt(m) - nd.distance_transform_edt(~m); d = np.where(m, d - .5, d + .5)
    costa = d / ppu                                                              # + tierra, − mar, en unidades del modelo
    # relieve de la tierra: tallado, con un canto redondeado en la orilla
    t = relieve(np.where(m, np.maximum(h, 3), 0)); t = nd.gaussian_filter(t, .8 if k == 'g' else 1.5)
    t = pm(t, 24 if k != 'g' else 6, .016)
    b = nd.gaussian_filter(t, 2.2); t = np.maximum(t + (t - b) * .55, 0)         # realza crestas y barrancos
    canto = .020 * np.sqrt(np.clip(costa / .016, 0, 1) * (2 - np.clip(costa / .016, 0, 1)))
    alto = np.where(m, t + canto, 0)
    # fondo del mar bajo la resina
    hf, tf = alturas(x0, x1, z0, z1, W // 4, 6 if k != 'o' else 7); hf = np.where(tf < .5, hf, 0)          # a más detalle faltan teselas del fondo: se toma de una escala menor
    p = np.asarray(Image.fromarray(np.clip(-hf, 0, None).astype(np.float32)).resize((W, H), Image.Resampling.BICUBIC)) * (~m); p = nd.gaussian_filter(np.maximum(p, 0), ppu * .022); hondo = np.sqrt(np.clip(p / 4200, 0, 1)) * np.clip(-costa / .05, 0, 1) ** .5
    fondo = np.where(m, alto, -.42 * hondo)
    gz, gx = np.gradient(fondo * ppu); ny = 1 / np.sqrt(1 + gx * gx + gz * gz); nx, nz = -gx * ny, -gz * ny
    # oclusión por horizontes (24 direcciones) y sombra rasante de la lámpara
    q = fondo; R = .55; occ = np.zeros_like(q); nd_ = 20
    for i in range(nd_):
        a = 2 * math.pi * i / nd_; cx, cz = math.cos(a), math.sin(a); hz = np.zeros_like(q)
        for s in np.geomspace(1.5 / ppu, R, 11): hz = np.maximum(hz, (corre(q, round(cx * s * ppu), round(cz * s * ppu)) - q) / s * (1 - .5 * s / R))
        occ += 1 - hz / np.sqrt(1 + hz * hz)
    ao = np.clip(occ / nd_, 0, 1)
    lh = math.hypot(L[0], L[2]); tan = np.full_like(q, -9); al = alto
    for s in np.arange(1.5, .95 / (L[1] / lh) * ppu * .75, 1.5 if k == 'g' else 2.5): tan = np.maximum(tan, (corre(al, round(L[0] / lh * s), round(L[2] / lh * s)) - al) / (s / ppu))
    e = np.degrees(np.arctan(tan)) - math.degrees(math.asin(L[1])); sombra = 1 - np.clip((e + 6) / 11, 0, 1); sombra = nd.gaussian_filter(sombra * sombra * (3 - 2 * sombra), .7)
    print(k, (W, H), 'alto máx', round(float(alto.max()), 3), 'tierra %.2f' % m.mean(), 'sombra %.2f' % (1 - sombra[m].mean()))
    n8 = apila([gris(nx * .5 + .5), gris(nz * .5 + .5)])
    d8 = apila([Image.fromarray(np.hstack([np.asarray(gris(mitad(a))), np.asarray(gris(mitad(b)))]), 'L') for a, b in
                ((np.clip(costa / .16, -1, 1) * .5 + .5, ao), (sombra, np.where(m, .5 + .5 * np.sqrt(np.clip(alto / .6, 0, 1)), .5 - .5 * hondo)))])
    n8.save(f'{OUT}/ana-mapa-{k}n.webp', quality={'g': 58, 'o': 62, 'e': 58, 'a': 58}[k], method=6); d8.save(f'{OUT}/ana-mapa-{k}d.webp', quality=74, method=6)
    if A.ver:
        N = np.dstack([nx, ny, nz]); dif = np.clip((N * L).sum(-1), 0, 1) * sombra; c = np.where(m, .18 + .8 * dif * ao, .05 + .25 * (1 - hondo) * ao)
        gris(np.power(np.clip(c, 0, 1), .6)).save(A.ver.replace('.jpg', f'-{k}.jpg'), quality=88)
    return H

# ---- territorios: provincias y regiones de hoy (Natural Earth, dominio público) para las formas y retoques a mano según la historia ----
def territorios():
    J = json.load(open(f'{CACHE}/ne/admin1.geojson')); F = J['features']
    def prov(f):
        P = []
        for q in F:
            if f(q['properties']): g = q['geometry']; P += [r[0] for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'])]
        return P
    es = lambda *n: (lambda p: p['admin'] == 'Spain' and p['name'] in n)
    it = lambda *n: (lambda p: p['admin'] == 'Italy' and p.get('region') in n)
    T = {
        'aragon': (0, prov(es('Huesca', 'Zaragoza', 'Teruel'))),
        # el condado de Barcelona y los demás condados catalanes, con el Rosellón (hasta 1659)
        'cataluna': (1, prov(es('Barcelona', 'Gerona', 'Girona', 'Lérida', 'Lleida', 'Tarragona')) + prov(lambda p: p['admin'] == 'France' and p['name'] == 'Pyrénées-Orientales') + prov(lambda p: p['admin'] == 'Andorra' and False)),
        'valencia': (2, prov(es('Castellón', 'Valencia', 'Alicante'))),
        'mallorca': (0, [[[1.0, 38.5], [1.0, 39.3], [2.1, 40.0], [3.65, 40.05], [3.65, 39.1], [2.6, 38.95], [1.7, 38.5]]]),
        'menorca': (1, [[[3.72, 39.7], [3.72, 40.2], [4.5, 40.2], [4.5, 39.7]]]),
        'cerdena': (1, [[[7.9, 38.7], [7.9, 41.20], [9.0, 41.31], [9.35, 41.33], [10.0, 41.3], [10.0, 38.7]]]),
        # Sicilia con Malta, que fue del reino hasta 1530
        'sicilia': (0, [[[11.7, 35.7], [11.7, 38.9], [15.4, 38.9], [15.63, 38.32], [15.60, 38.12], [15.62, 37.9], [15.7, 36.4], [14.9, 35.7]]]),
        'napoles': (2, prov(it('Campania', 'Apulia', 'Puglia', 'Basilicata', 'Calabria', 'Molise', 'Abruzzo')) + [[[13.03, 41.18], [13.12, 41.45], [13.45, 41.75], [13.9, 41.95], [14.2, 41.5], [13.8, 41.0], [13.0, 41.1]]]),
        # ducados de Atenas y Neopatria: Ática, Beocia, Fócida, Ftiótide y el sur de Tesalia (Eubea era de Venecia)
        'atenas': (0, [[[23.05, 37.90], [23.35, 37.70], [24.05, 37.55], [24.20, 37.75], [24.02, 38.12], [23.78, 38.32], [23.60, 38.415], [23.40, 38.48], [23.15, 38.66], [22.95, 38.80], [22.72, 38.93], [23.02, 38.95], [22.98, 39.12], [22.86, 39.27], [22.62, 39.40], [22.2, 39.42], [21.75, 39.28], [21.62, 39.02], [21.85, 38.78], [22.0, 38.55], [22.12, 38.30], [22.5, 38.25], [22.85, 38.10]]]),
    }
    x0, x1, z0, z1, W, _ = REG['g']; H = int(round(W * (z1 - z0) / (x1 - x0) / 8) * 8); S = 3; ppu = W / (x1 - x0); C = [np.zeros((H, W), np.float32) for _ in range(3)]; info = {}
    for n, (c, P) in T.items():
        assert P, n; im = Image.new('L', (W * S, H * S)); dr = ImageDraw.Draw(im)
        for r in P: dr.polygon([((X(a) - x0) * ppu * S, (Z(b) - z0) * ppu * S) for a, b in r], fill=1)
        m = nd.binary_closing(np.asarray(im) > 0, iterations=3); m = nd.gaussian_filter(m.astype(np.float32), 2.2 * S) > .5       # une las provincias y alisa la linde
        d = (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)) / (ppu * S); d = np.asarray(Image.fromarray(d.astype(np.float32)).resize((W, H), Image.Resampling.BOX))
        v = np.clip(d / .30, -1, 1) * .5 + .5; C[c] = np.maximum(C[c], v); info[n] = [c, d]
    # la linde común de dos vecinos queda sin hueco
    apila([gris(c) for c in C]).save(f'{OUT}/ana-mapa-t.webp', quality=82, method=6)
    # caja y centro de cada territorio (solo la parte de tierra), para las barras y los rótulos
    _, tierra = alturas(x0, x1, z0, z1, W, 8); R = {}
    for n, (c, d) in info.items():
        m = (d > 0) & (tierra > .5); lab, k = nd.label(m); s = nd.sum_labels(m, lab, np.arange(1, k + 1)); g = lab == 1 + int(np.argmax(s)) ; ys, xs = np.nonzero(g)
        w = lambda i: x0 + (i + .5) / ppu; v = lambda j: z0 + (j + .5) / ppu; R[n] = dict(canal=c, x=[round(w(xs.min()), 3), round(w(xs.max()), 3)], z=[round(v(ys.min()), 3), round(v(ys.max()), 3)], centro=[round(w(xs.mean()), 3), round(v(ys.mean()), 3)])
        print(n, R[n])
    if A.ver: Image.merge('RGB', [gris(np.where(tierra > .5, c > .5, c * .5)) for c in C]).save(A.ver.replace('.jpg', '-t.jpg'), quality=90)

for k in (A.solo or 'g,o,e,a,t').split(','): territorios() if k == 't' else region(k)
