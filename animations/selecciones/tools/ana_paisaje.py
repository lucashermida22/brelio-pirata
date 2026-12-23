#!/usr/bin/env python3
"""Hornea el Alto Aragón para ana/paisaje.js: relieve real de Ordesa y Monte Perdido (SRTM, teselas abiertas «elevation-tiles-prod» de AWS).
~/venv/bin/python animations/selecciones/tools/ana_paisaje.py [relieve|cielo|texturas|orto|todo]   (orto necesita además rasterio; las matas y los árboles los hace ana_vegetacion.py)
Salidas en assets/: ana-relieve.bin.gz (alturas), ana-sol.webp (sol directo ya sombreado), ana-capas.webp (bosque/hierba/nieve + oclusión/canchal/roca), ana-cielo.webp, ana-*.webp
Mundo: metros, X = este, Z = sur, Y = altura × 1,25 con el 0 en el prado."""
import gzip, io, json, os, struct, subprocess, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

AQUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(AQUI, '..', 'assets'); TMP = os.environ.get('ANA_TMP', '/tmp/ana'); os.makedirs(TMP, exist_ok=True)
LAT0, LON0, EXA = 42.62925, -0.01380, 1.25           # borde sur del cañón de Ordesa, sobre las Cutas
SOL_AZ, SOL_EL = 257., 17.
MAPA = (-8000., -12000., 16000., 2048)               # x0, z0, lado, píxeles
CER = (-230., -130., 1.25, 385, 209)                 # rejilla cercana: x0, z0, paso, nx, nz
CAST = (158., -14.)                                  # centro del castillo
KX, KZ = 111320 * np.cos(np.radians(LAT0)), 111132.

def baja(url, f):
    f = os.path.join(TMP, f)
    if not os.path.exists(f): subprocess.run(['curl', '-sSf', '--retry', '3', '-m', '120', '-A', 'generic-client', '-o', f, url], check=True)
    return f
def paso(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
_G = {}
def ruido(x, z, L, s=0):          # ruido suave de longitud de onda L (m), -1..1
    if s not in _G: _G[s] = np.random.default_rng(1000 + s).uniform(-1, 1, (256, 256)).astype(np.float32)
    return nd.map_coordinates(_G[s], [np.mod(z / L, 256), np.mod(x / L, 256)], order=3, mode='grid-wrap', prefilter=False) * 1.35
def fbm(x, z, L, n=4, s=0, g=.5): return sum(ruido(x + 71 * i, z - 37 * i, L / 2 ** i, s + i) * g ** i for i in range(n)) / (sum(g ** i for i in range(n)))
def crestas(x, z, L, s=0): return 1 - np.abs(ruido(x, z, L, s)) * 2

def dem():
    S = []
    for n in ('N42W001', 'N42E000'): S.append(np.frombuffer(gzip.open(baja(f'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N42/{n}.hgt.gz', n + '.gz')).read(), '>i2').reshape(3601, 3601).astype(np.float32))
    S = np.concatenate([S[0][:, :-1], S[1]], 1); S[S < 0] = np.nan; S = np.where(np.isnan(S), nd.generic_filter(S, np.nanmedian, 5) if np.isnan(S).sum() < 1e5 and np.isnan(S).any() else 0, S)
    return S
def lejos_h(x, z, S):
    la, lo = LAT0 - z / KZ, LON0 + x / KX; return nd.map_coordinates(S, [(43 - la) * 3600, (lo + 1) * 3600], order=3, prefilter=False)

def borde(x):                     # línea del cortado: al norte (z menor) se cae al cañón; el espolón sale en x≈0
    return -14 + 7 * np.sin(x / 43 + .6) + 4 * np.sin(x / 17.3 + 2) + 1.6 * np.sin(x / 6.1) - 47 * np.exp(-((x - 2) / 16.) ** 2) - 34 * paso(95, 135, x) * (1 - paso(195, 240, x)) - 8 * np.exp(-((x + 118) / 26.) ** 2)
def cerca_h(x, z):
    e = borde(x) + 2.2 * ruido(x, z, 9, 21); d = e - z
    y = 2.1 * ruido(x, z, 82, 22) + .75 * ruido(x, z, 27, 23) - .085 * np.maximum(z, 0) - .0009 * np.maximum(z, 0) ** 1.6 + .02 * (x + 40) * paso(20, 120, x)
    y += 1.6 * np.exp(-((d - 4) / 9.) ** 2) * paso(-.2, .8, ruido(x, z, 31, 24) + .4)                         # el borde se levanta
    R = np.hypot((x - CAST[0]) / 1.22, z - CAST[1]) + 3.2 * ruido(x, z, 16, 25); y = y * (1 - .85 * (1 - paso(34, 60, R))) + 10.5 * (1 - paso(36, 60, R)) + 5.2 * (1 - paso(30, 38, R + 2.5 * ruido(x, z, 11, 37)))
    llano = 1 - paso(27, 33, np.hypot((x - CAST[0]) / 1.22, z - CAST[1])); y = y * (1 - llano) + 15.6 * llano
    # galope: pasillo alisado
    g = np.exp(-((z - galope_z(x)) / 7.) ** 2) * paso(-205, -180, x) * (1 - paso(28, 50, x)); y = y * (1 - g * .75) + g * .75 * (.9 * ruido(x, 0 * z, 82, 26) + .3 - .085 * np.maximum(galope_z(x), 0))
    roca = paso(-6, 1, d) * (1 - llano); y += roca * (.55 * np.abs(ruido(x, z, 5.2, 27)) + .28 * np.abs(ruido(x, z, 2.3, 28))) + (1 - g) * (1 - llano) * (.10 * ruido(x, z, 6, 29) + .05 * ruido(x, z, 3, 30))
    rr = np.hypot(x - 1, (z + 36) * .92); k = 1 - paso(9, 24, rr); y = y * (1 - k) + k * (4.6 - .75 * paso(2.4, 6.5, rr) - .5 * paso(7, 17, rr) + (.30 * ruido(x, z, 5.2, 33) + .26 * np.abs(ruido(x, z, 2.6, 34))) * paso(2.6, 5, rr) * (1 - paso(8, 11, rr)) + .04 * ruido(x, z, 2.4, 34))      # loma del espolón, con un rellano donde se encabrita
    corona = paso(28, 32, R) * (1 - paso(44, 60, R)); y += corona * (1.5 * np.abs(ruido(x, z, 7.5, 35)) + .8 * np.abs(ruido(x, z, 3.1, 36)) - .5)      # peña pelada bajo la muralla
    # cortado en escalones de caliza
    w = d + (2.5 * ruido(x, z, 13, 31) + 5 * ruido(x, z, 40, 32)) * (1 - .8 * k); caida = 13 * paso(0, 4.5, w) + 17 * paso(8, 15, w) + 26 * paso(21, 31, w) + 40 * paso(38, 54, w) + 60 * paso(64, 92, w) + .25 * np.maximum(w, 0)
    return y - caida, d
def galope_z(x): return 21 + 5 * np.sin(x / 52 + .5)

def horno():
    x0, z0, L, N = MAPA; st = L / N; pad = 512; S = dem(); S = nd.gaussian_filter(nd.median_filter(S, 3), 1.0)
    xs = x0 + (np.arange(-pad, N) + .5) * st; zs = z0 + (np.arange(N) + .5) * st; X, Z = np.meshgrid(xs, zs); h = lejos_h(X, Z, S); hC = float(lejos_h(np.array([0.]), np.array([15.]), S)[0]); print('cota del prado', hC)
    gz, gx = np.gradient(nd.gaussian_filter(h, 5), st); pend = np.hypot(gx, gz); m = paso(.42, .95, pend); far = paso(150, 700, np.hypot(X, Z))
    # barrancos y espolones, y encima los escalones de la caliza
    a = X + 60 * ruido(X, Z, 300, 1); b = Z + 60 * ruido(X, Z, 300, 2)
    h += far * (46 * m * (crestas(a, b, 330, 3) - .35) + 24 * m * (crestas(a, b, 150, 4) - .35) + (3 + 11 * m) * (crestas(a, b, 66, 5) - .35) + (1 + 4 * m) * ruido(a, b, 30, 6) + 5 * (1 - m) * fbm(X, Z, 420, 3, 7))
    w = 26 * ruido(X, Z, 900, 8) + 7 * ruido(X, Z, 160, 9)
    def esc(h, P, a0, a1, o): t = (h + w + o) / P; f = t - np.floor(t); return (np.floor(t) + .5 * f * 0 + paso(a0, a1, f) * .82 + f * .18) * P - w - o
    gz, gx = np.gradient(nd.gaussian_filter(h, 2), st); p2 = np.hypot(gx, gz); m2 = paso(.38, .8, p2) * far
    h = h * (1 - .8 * m2) + .8 * m2 * esc(h, 128, .18, .62, 0); h = h * (1 - .62 * m2) + .62 * m2 * esc(h, 41, .2, .7, 13)
    Y = (h - hC) * EXA; yc, _ = cerca_h(X, Z); q = 1 - paso(.62, 1., np.maximum(np.abs(X - 10) / 235, np.abs(Z - 0) / 128)); q[:, :pad] = 0; Yd = Y * (1 - q) + yc * q
    return S, hC, X, Z, h, Yd, q, st, pad

def bicub(A, x, z, x0, z0, st, o=3): return nd.map_coordinates(A, [(z - z0) / st - .5, (x - x0) / st - .5], order=o, mode='nearest')
def webp(a, f, q=80, **k): im = Image.fromarray(a); p = os.path.join(OUT, f); im.save(p, quality=q, method=6, **k); print(f, im.size, os.path.getsize(p) // 1024, 'KB')

def relieve():
    S, hC, X, Z, h, Y, q, st, pad = horno(); x0, z0, L, N = MAPA; el, az = np.radians(SOL_EL), np.radians(SOL_AZ); D = np.array([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)])
    gz, gx = np.gradient(Y, st); nl = np.clip((-gx * D[0] - gz * D[2] + D[1]) / np.sqrt(1 + gx * gx + gz * gz), 0, 1)
    # sombra arrojada: se gira el mapa para que el sol venga por las filas y se acumula el horizonte
    dg = np.degrees(np.arctan2(-D[2], -D[0]))      # ángulo del avance de la luz
    pr = np.pad(Y, 64, mode='edge'); R = nd.rotate(pr, -np.degrees(np.arctan2(-D[2], -D[0])) * -1, reshape=True, order=1, cval=-3000.); s = np.arange(R.shape[1]) * st; V = np.zeros_like(R)
    for k, e in enumerate((SOL_EL - .5, SOL_EL, SOL_EL + .5)): T = R + s * np.tan(np.radians(e)); M = np.maximum.accumulate(T, 1); M = np.concatenate([np.full((M.shape[0], 1), -1e9), M[:, :-1]], 1); V += paso(-7, 1.5, T - M) / 3
    B = nd.rotate(V, np.degrees(np.arctan2(-D[2], -D[0])) * -1, reshape=False, order=1, cval=1.); c = (np.array(B.shape) - np.array(pr.shape)) // 2; vis = B[c[0]:c[0] + pr.shape[0], c[1]:c[1] + pr.shape[1]][64:-64, 64:-64]
    sol = nl * vis; print('sol en el prado', sol[np.abs(Z[:, 0] - 20).argmin(), np.abs(X[0] - 0).argmin()], 'media', sol.mean())
    ao = np.ones_like(Y)
    for r, k in ((3, .55), (9, .5), (28, .45), (70, .35)): ao -= k * np.clip((nd.gaussian_filter(Y, r) - Y) / (r * st * .9), -.12, 1)
    ao = np.clip(ao, .15, 1.)
    gz2, gx2 = np.gradient(h, st); p = np.hypot(gx2, gz2); pg = np.hypot(*np.gradient(nd.gaussian_filter(h, 3), st)); hue = (nd.gaussian_filter(h, 7) - h)
    n1, n2 = fbm(X, Z, 700, 4, 40), fbm(X, Z, 120, 3, 45)
    nieve = paso(2560, 3050, h + 210 * n1 + 90 * n2 + np.clip(hue, -20, 30) * 9 + 130 * (-gz2 > 0)) * (1 - paso(.72, 1.25, p)); nieve = paso(.3, .62, nieve + .15 * n2)
    bosque = (1 - paso(1760, 2060, h + 150 * n1 + 70 * n2)) * (1 - paso(1.0, 1.6, pg)); bosque = paso(.32, .6, bosque + .28 * n2 + .12 * fbm(X, Z, 40, 2, 48)); bosque *= 1 - q
    hierba = (1 - paso(.5, .95, p)) * (1 - paso(2520, 2850, h + 160 * n1)); canchal = paso(.42, .6, pg) * (1 - paso(.8, 1.05, pg)) * paso(-2, 10, hue + 6 * n2)
    s_ = lambda a: a[:, pad:]; u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    webp(u8(np.sqrt(s_(sol))), 'ana-sol.webp', 62); med = lambda a: u8(np.asarray(Image.fromarray(s_(a).astype(np.float32)).resize((1024, 1024), Image.BOX)))
    webp(np.concatenate([np.stack([med(bosque), med(hierba), med(nieve)], -1), np.stack([med(ao), med(canchal), med(p / 2.5)], -1)], 0), 'ana-capas.webp', 40)
    Image.fromarray(u8(np.sqrt(s_(sol)))).resize((1024, 1024)).save(TMP + '/sol.png')
    # ---- mallas ----
    Ys = s_(Y); cx, cz, cs, nx, nz = CER; gx_, gz_ = np.meshgrid(cx + np.arange(nx) * cs, cz + np.arange(nz) * cs); yn, d = cerca_h(gx_, gz_); w = 1 - paso(.62, 1., np.maximum(np.abs(gx_ - 10) / 235, np.abs(gz_) / 128)); yl = bicub(Ys, gx_, gz_, x0, z0, st); yn = yn * w + yl * (1 - w)
    den, resto = 640, 60; A = np.concatenate([np.linspace(-95, 95, den, endpoint=False), np.linspace(95, 265, resto, endpoint=False)]); r = [118.]
    while r[-1] < 12800: r.append(r[-1] + max(6.5, r[-1] * .0122))
    r = np.array(r); A_ = np.radians(A); PX = np.sin(A_)[None] * r[:, None]; PZ = -np.cos(A_)[None] * r[:, None]; PY = np.where((PX > x0 + 20) & (PX < x0 + L - 20) & (PZ > z0 + 20) & (PZ < z0 + L - 20), bicub(Ys, PX, PZ, x0, z0, st), np.nan)
    ok = ~np.isnan(PY); dentro = (np.abs(PX - 10) < 232) & (np.abs(PZ) < 122); PY = np.where(dentro, PY - 14, PY); PY0 = np.where(ok, PY, 0)
    # caras que alguna cámara llega a ver
    QX, QY, QZ = [(a[:-1] + a[1:]) / 2 for a in (PX, PY0, PZ)]; QX, QY, QZ = [(a + np.roll(a, -1, 1)) / 2 for a in (QX, QY, QZ)]; okq = ok[:-1] & ok[1:]; okq &= np.roll(okq, -1, 1); ve = np.zeros_like(okq)
    for c in CAMS:
        cy = max(c[1], float(bicub(Ys, np.array([c[0]]), np.array([c[2]]), x0, z0, st)[0]) + 2); v = okq.copy(); bl = np.zeros_like(okq)
        for t in np.concatenate([np.linspace(.02, .9, 46), np.linspace(.91, .992, 26)]):
            hx, hy, hz = c[0] + (QX - c[0]) * t, cy + (QY - cy) * t, c[2] + (QZ - c[2]) * t; bl |= bicub(Ys, hx, hz, x0, z0, st, 1) > hy + 3 + .004 * np.hypot(QX, QZ) * (1 - t)
        ve |= v & ~bl
    ve = nd.binary_dilation(ve, iterations=1) & okq; ve &= ~(((np.abs(QX - 10) < 215) & (np.abs(QZ) < 105))); print('quads', ve.sum(), 'de', ve.size, '→', ve.sum() * 2, 'triángulos')
    us = np.zeros(PY.shape, bool); us[:-1] |= ve; us[1:] |= ve; v2 = np.roll(ve, 1, 1); us[:-1] |= v2; us[1:] |= v2
    lo, hi = -2400., 2400.; f16 = lambda y: np.clip(np.round((y - lo) / (hi - lo) * 65535), 0, 65535).astype(np.int64)
    def delta(a, usa=None):       # predicción plana y zigzag: comprime mucho mejor
        a = a.copy()
        if usa is not None:       # lo que no se usa copia al de al lado
            for j in range(a.shape[0]): i = np.where(usa[j], np.arange(a.shape[1]), 0); np.maximum.accumulate(i, out=i); a[j] = a[j][i]
        p = np.zeros_like(a); p[1:, 1:] = a[1:, :-1] + a[:-1, 1:] - a[:-1, :-1]; p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]; e = a - p; z = np.where(e >= 0, 2 * e, -2 * e - 1) & 0xffff; return z.astype('<u2')
    cen = np.round((yn + 300) * 100).astype(np.int64); cen = np.clip(cen, 0, 65535); a, b = delta(cen), delta(f16(PY0) // 2 * 2 // 2, us)
    J = json.dumps(dict(cerca=dict(x0=cx, z0=cz, paso=cs, nx=nx, nz=nz, k=.01, y0=-300), lejos=dict(den=den, resto=resto, ang=[float(x) for x in np.round(A, 4)][:0], r=[round(float(x), 2) for x in r], k=(hi - lo) / 65535 * 2, y0=lo), mapa=MAPA, sol=[float(x) for x in D], castillo=[CAST[0], 15.6, CAST[1]])).encode()
    planos = lambda z: (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()
    raw = struct.pack('<I', len(J)) + J + planos(a) + planos(b) + np.packbits(ve).tobytes(); p = os.path.join(OUT, 'ana-relieve.bin'); open(p, 'wb').write(gzip.compress(raw, 9, mtime=0)); print('ana-relieve.bin', os.path.getsize(p) // 1024, 'KB'); np.savez(TMP + '/rel.npz', Y=Ys, yn=yn)

def orto():
    """color real del monte: Sentinel-2 del 1 de octubre de 2025 (10 m por píxel), sin las sombras de aquel día, y densidad de arbolado sacada del infrarrojo"""
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'); import rasterio; from rasterio.warp import reproject, Resampling; from affine import Affine
    x0, z0, L, N = MAPA; st = L / N; T = Affine(st / KX, 0, LON0 + x0 / KX, 0, -st / KZ, LAT0 - z0 / KZ); f = os.path.join(TMP, 's2.npy')
    if not os.path.exists(f):
        B = []
        for b in ('B04', 'B03', 'B02', 'B08'):
            with rasterio.open(f'/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/T/YN/2025/10/S2C_30TYN_20251001_0_L2A/{b}.tif') as d: o = np.zeros((N, N), np.float32); reproject(rasterio.band(d, 1), o, dst_transform=T, dst_crs='EPSG:4326', resampling=Resampling.cubic); B.append(o / 1e4)
        np.save(f, np.stack(B, -1))
    A = np.maximum(np.load(f), .002); C, ir = A[..., :3], A[..., 3]; ndvi = (ir - C[..., 0]) / (ir + C[..., 0])
    x = x0 + (np.arange(N) + .5) * st; X, Z = np.meshgrid(x, z0 + (np.arange(N) + .5) * st); S = nd.spline_filter(dem(), 3); h = nd.gaussian_filter(lejos_h(X, Z, S).astype(np.float32), 1.5); gz, gx = np.gradient(h, st)
    el, az = np.radians(42.7), np.radians(161.5); nl = np.clip((-gx * np.sin(az) * np.cos(el) + gz * np.cos(az) * np.cos(el) + np.sin(el)) / np.sqrt(1 + gx * gx + gz * gz), 0, 1); som = .2 + .8 * nl / np.sin(el); C = C / np.clip(som, .5, 1.5)[..., None]
    l = C @ np.array([.3, .59, .11], np.float32); az_ = C[..., 2] / np.maximum(C[..., 0], 1e-3); sm = nd.gaussian_filter(paso(.80, 1.05, az_) * (1 - paso(.16, .26, l)), 1.2)[..., None]       # en la sombra manda el azul del cielo: se aclara y se templa
    C = C * (1 - sm) + sm * (l[..., None] * np.array([1.12, 1., .80], np.float32) * 1.75)
    l = np.maximum(C @ np.array([.3, .59, .11], np.float32), .003); C = C * np.clip((l / nd.gaussian_filter(l, 14)) ** .9, .45, 1.9)[..., None]      # contraste local: a 10 m por píxel el monte sale lavado
    k = paso(900, 1500, Z)[..., None]; C = C * (1 - k) + k * nd.gaussian_filter(C, (24, 24, 0))      # al sur no mira ninguna cámara: liso, que pesa menos
    im = Image.fromarray((np.clip(np.sqrt(np.clip(C, 0, 1) * 1.9), 0, 1) * 255 + .5).astype(np.uint8)); im.save(TMP + '/orto.png'); p = os.path.join(OUT, 'ana-orto.webp'); im.save(p, quality=50, method=6); print('ana-orto.webp', os.path.getsize(p) // 1024, 'KB')
    # arbolado: rejilla de 10 m, solo donde lo ve alguna cámara
    ax, az, cs, nx, nz = BOSQUE; gx_, gz_ = np.meshgrid(ax + (np.arange(nx) + .5) * cs, az + (np.arange(nz) + .5) * cs); lu = A[..., :3] @ np.array([.3, .59, .11], np.float32); m = paso(.50, .66, ndvi) * (1 - paso(.055, .085, lu)); m = nd.gaussian_filter(m, .6); d = bicub(m, gx_, gz_, x0, z0, st, 1)
    Y = np.load(TMP + '/rel_Y.npy') if os.path.exists(TMP + '/rel_Y.npy') else horno()[5][:, horno()[8]:]; np.save(TMP + '/rel_Y.npy', Y); y = bicub(Y, gx_, gz_, x0, z0, st, 1); py, px = np.gradient(y, cs); d *= 1 - paso(1.1, 1.9, np.hypot(px, py)); ve = np.zeros(d.shape, bool)
    for c in CAMS:
        cy = max(c[1], float(bicub(Y, np.array([c[0]]), np.array([c[2]]), x0, z0, st)[0]) + 2); bl = np.zeros(d.shape, bool)
        for t in np.concatenate([np.linspace(.02, .9, 46), np.linspace(.91, .985, 14)]): bl |= bicub(Y, c[0] + (gx_ - c[0]) * t, c[2] + (gz_ - c[2]) * t, x0, z0, st, 1) > cy + (y + 14 - cy) * t + 2
        ve |= ~bl
    # el satélite solo ve el bosque cerrado: el arbolado suelto y el matorral se reparten por donde hay verde y se puede arraigar
    v = bicub(nd.gaussian_filter(ndvi, .8), gx_, gz_, x0, z0, st, 1); pe = np.hypot(px, py); n = fbm(gx_, gz_, 170, 4, 61); n2 = fbm(gx_, gz_, 60, 3, 62); di = np.hypot(gx_, gz_); fuera = ~((np.abs(gx_ - 10) < 236) & (np.abs(gz_) < 128))
    suelto = paso(.10, .30, v) * (1 - paso(.9, 1.5, pe)) * (1 - paso(330, 800, y + 260 * n)) * paso(-.34, .10, n + .5 * n2) * .85; d = np.maximum(d, suelto) * ve * fuera; d[d < .1] = 0
    mat = paso(.07, .24, v) * (1 - paso(1., 1.6, pe)) * (1 - paso(520, 1000, y + 200 * n)) * paso(-.35, .15, n2 + .3 * n) * (1 - paso(1900, 3000, di)) * (1 - .6 * d) * ve * fuera; mat[mat < .1] = 0; print('árboles', int(d.sum()), 'matas', int(mat.sum()))
    a = np.stack([(np.round(np.clip(c, 0, 1) * 7) * 36).astype(np.uint8) for c in (d, mat, d * 0)], -1); p = os.path.join(OUT, 'ana-bosque.webp'); Image.fromarray(a).save(p, lossless=True, quality=100, method=6); print('ana-bosque.webp', os.path.getsize(p) // 1024, 'KB')

BOSQUE = (-3200., -4400., 10., 640, 500)            # rejilla del arbolado: x0, z0, paso, nx, nz (la misma en paisaje.js)
CAMS = [(-5, 7, -26), (-60, 40, 90), (0, 60, 40), (60, 90, 0), (120, 120, -60), (0, 6, -20), (-10, 8, -30), (100, 60, 90), (200, 60, 80), (240, 60, 20), (60, 50, 60), (-150, 4, 60), (-60, 4, 60), (10, 4, 70), (-100, 3, 30), (30, 140, -160)]

def cielo():      # cúpula: el sol queda en u=.5. Tres cuartos del ancho son los 160° que miran las cámaras y tres cuartos del alto van de −4° a 40°. Codificado como raíz de L/8
    import bpy; u = json.loads(subprocess.run(['curl', '-sS', '-A', 'generic-client', 'https://api.polyhaven.com/files/evening_road_01_puresky'], capture_output=True, text=True).stdout)['hdri']['8k']['hdr']['url']
    m = bpy.data.images.load(baja(u, 'cielo8k.hdr')); w, h = m.size; A = np.empty(w * h * 4, np.float32); m.pixels.foreach_get(A); A = A.reshape(h, w, 4)[::-1, :, :3]
    lu = np.array([.2126, .7152, .0722], np.float32); s = A[::4, ::4] @ lu; k = np.unravel_index(nd.gaussian_filter(s, 6).argmax(), s.shape); A = np.roll(A, w // 2 - k[1] * 4, 1); med = np.median(A[h // 12:h // 2 - 40:4, ::4] @ lu); print('sol a', 90 - k[0] * 4 / h * 180)
    a = np.clip(np.sqrt(A[:h * 94 // 180 + 4] / med / 8), 0, 1); W, H = 4096, 1024
    g = (np.arange(W) + .5) / W * 2 - 1; g = np.where(np.abs(g) < .75, g / .75 * 80, np.sign(g) * (80 + (np.abs(g) - .75) / .25 * 100)); x = ((g + 118) / 360 + .5) % 1 * w - .5
    v = (np.arange(H) + .5) / H; e = np.where(v > .25, (1 - v) / .75 * 44 - 4, 90 - v / .25 * 50); y = (90 - e) / 180 * h - .5; yy, xx = np.meshgrid(y, x, indexing='ij')
    a = np.stack([nd.map_coordinates(a[..., c], [yy, xx], order=1, mode='grid-wrap') for c in range(3)], -1); p = os.path.join(OUT, 'ana-cielo.webp'); Image.fromarray((a * 255 + .5).astype(np.uint8)).save(p, quality=86, method=6); print('ana-cielo.webp', os.path.getsize(p) // 1024, 'KB')
def ph(n, m, r='1k'):
    k = {'d': 'Diffuse', 'n': 'nor_gl'}[m]; f = os.path.join(TMP, f'{n}_{m}_{r}.jpg')
    if not os.path.exists(f): baja(json.loads(subprocess.run(['curl', '-sS', '-A', 'generic-client', 'https://api.polyhaven.com/files/' + n], capture_output=True, text=True).stdout)[k][r]['jpg']['url'], f'{n}_{m}_{r}.jpg')
    return np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
def texturas():
    lum = lambda a: a @ np.array([.3, .59, .11], np.float32); alto = lambda l, s: l - nd.gaussian_filter(l, s, mode='wrap') + l.mean()
    def neutro(a, s=90, k=1.): l = np.stack([alto(a[..., i], s) for i in range(3)], -1); return np.clip((l - l.mean((0, 1))) * k + .5, 0, 1)      # detalle alrededor de .5
    g = lambda a, f, q=72, t=1024: webp((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8) if t == a.shape[0] else np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((t, t), Image.LANCZOS)), f, q)
    g(neutro(ph('rock_boulder_dry', 'd'), 120, 1.15), 'ana-roca.webp', 70); g(ph('rock_boulder_dry', 'n'), 'ana-roca-n.webp', 74, 512)
    g(neutro(ph('marble_cliff_01', 'd'), 130, 1.05), 'ana-pared.webp', 66); g(ph('marble_cliff_01', 'n'), 'ana-pared-n.webp', 72)
    g(neutro(ph('withered_grass', 'd'), 60, 1.5), 'ana-pasto.webp', 40, 512)
    h = ph('aerial_grass_rock', 'd'); g(neutro(h, 70, 1.5), 'ana-hierba.webp', 62)
    g(ph('sandstone_blocks_05', 'd'), 'ana-sillar.webp', 74); g(ph('sandstone_blocks_05', 'n'), 'ana-sillar-n.webp', 70)

if __name__ == '__main__':
    q = sys.argv[1] if len(sys.argv) > 1 else 'todo'
    if q in ('relieve', 'todo'): relieve()
    if q in ('orto', 'todo'): orto()
    if q in ('cielo', 'todo'): cielo()
    if q in ('texturas', 'todo'): texturas()
