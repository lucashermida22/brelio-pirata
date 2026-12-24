"""De las rejillas de baja.py a lo que baja el navegador.   python3 cuece.py <lugar> <carpeta> <salida> <nivel>      y al acabar los tres niveles, arbol.py
Quita a la foto de satélite la luz con que se hizo (sol, sombras y cielo de ese día) para dejar solo el color del suelo, y guarda cuánto cielo ve cada punto."""
import sys, json, zlib, math, os, gzip
import numpy as np, numba as nb
from PIL import Image
from scipy.ndimage import gaussian_filter as gauss, zoom
from baja import LUGARES
from esculpe import esculpe

@nb.njit(parallel=True, fastmath=True)
def sombra(h, m, az, el, ancho=.0047):
    """Parte del disco del sol que se ve desde cada celda."""
    n = h.shape[0]; o = np.ones((n, n), np.float32); dx = math.sin(az); dy = -math.cos(az); te = math.tan(el); top = h.max()
    for y in nb.prange(n):
        for x in range(n):
            t = 1.; z0 = h[y, x] + .15 * m; k = 1.
            while True:
                X = x + dx * t; Y = y + dy * t; z = z0 + te * t * m
                if z > top or X < 0 or Y < 0 or X >= n - 1 or Y >= n - 1: break
                i = int(X); j = int(Y); a = X - i; b = Y - j
                g = (h[j, i] * (1 - a) + h[j, i + 1] * a) * (1 - b) + (h[j + 1, i] * (1 - a) + h[j + 1, i + 1] * a) * b
                k = min(k, ((z - g) / (t * m)) / (2 * ancho) + .5)
                if k <= 0: k = 0.; break
                t += max(.7, (z - g) / m * .35)
            o[y, x] = k
    return o

@nb.njit(parallel=True, fastmath=True)
def cielo(h, m, nz, gx, gy, D=16, lejos=6000.):
    """Cielo visible, pesado por el coseno con la normal: horizonte en D rumbos (Timonen y Westerholm 2010; Max 1988)."""
    n = h.shape[0]; o = np.zeros((n, n), np.float32)
    for y in nb.prange(n):
        for x in range(n):
            s = 0.
            for d in range(D):
                a = 2 * math.pi * (d + .5 * ((x + y) & 1)) / D; dx = math.cos(a); dy = math.sin(a); ma = -1e9; t = 1.
                while t * m < lejos:
                    X = int(x + dx * t + .5); Y = int(y + dy * t + .5)
                    if X < 0 or Y < 0 or X >= n or Y >= n: break
                    ma = max(ma, (h[Y, X] - h[y, x]) / (t * m)); t = t * 1.22 + .4
                # pendiente de la propia ladera hacia ese rumbo: la normal inclinada pierde o gana cielo
                q = gx[y, x] * dx + gy[y, x] * dy; e = max(ma, q); sn = e / math.sqrt(1 + e * e); cs = 1 / math.sqrt(1 + e * e)
                # integral de (n·w) sobre las alturas por encima del horizonte, en este rumbo
                th = math.asin(sn); nh = -q * nz[y, x]
                s += max(nz[y, x] * cs * cs + nh * (math.pi / 2 - th - sn * cs), 0.)
            o[y, x] = s / D
    return o

def comprime(h, paso):
    q = np.round((h - h.min()) / paso).astype(np.int32); d = q.copy(); d[1:, 1:] = q[1:, 1:] - q[1:, :-1] - q[:-1, 1:] + q[:-1, :-1]; d[0, 1:] = q[0, 1:] - q[0, :-1]; d[1:, 0] = q[1:, 0] - q[:-1, 0]
    z = np.where(d >= 0, d * 2, -d * 2 - 1).astype(np.uint32); assert z.max() < 65536; return gzip.compress((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes(), 9, mtime=0)

def srgb(c): c = np.clip(c, 0, 1); return np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)

def main(q, de, a, solo=None):
    L = LUGARES[q]; os.makedirs(a, exist_ok=True); az, el = [math.radians(x) for x in (L['sol'] or (150., 55.))]; info = {'niveles': [], 'epsg': L['epsg'], 'centro': [L['E'], L['N']]}
    for i, (m, n) in enumerate(L['niveles']):
        if solo is not None and int(solo) != i: continue
        h = np.load(f'{de}/alto{i}.npy'); c = np.load(f'{de}/color{i}.npy'); h = np.where(np.isnan(h), np.nanmin(h), h); g = ~np.isnan(c).any(-1)
        if not g.all():      # huecos entre pasadas del satélite: se rellenan con lo de alrededor
            x = np.nan_to_num(c); [x.__setitem__((~g, k), (gauss(x[..., k] * g, 30) / np.maximum(gauss(g.astype('f4'), 30), 1e-4))[~g]) for k in range(4)]; c = x
        gy, gx = np.gradient(h, m); nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
        so = sombra(h, m, az, el); v = cielo(h, m, nz, gx, gy)
        # luz que recibía cada punto cuando pasó el satélite, comparada con la de un llano: el nivel 2A ya divide por esa
        sx, sy, sz = math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el); co = np.maximum((-gx * sx - gy * sy + sz) * nz, 0)
        KA = .13; luz = (co * so + KA * v + .10 * (1 - v)) / (sz + KA)
        s = 10. / m; luz = gauss(luz, max(s * .6, .5)); alb = c / np.maximum(luz, .12)[..., None]
        # paredes y sombras: la foto desde arriba no las ve; el color sale de lo que las rodea
        malo = np.clip((nz < .72).astype('f4') + (luz < .4), 0, 1); w = 1 - np.minimum(gauss(malo, 1.2 + s * .5) * 1.6, 1); num = alb * w[..., None]
        # media por capas, de cerca a lejos
        rel = None
        for r in (60, 20, 6): r = r * 4 / m + 1; b = gauss(w, r); x = np.stack([gauss(num[..., k], r) for k in range(4)], -1) / np.maximum(b, 1e-4)[..., None]; t = np.clip(b * 6, 0, 1)[..., None]; rel = x if rel is None else rel * (1 - t) + x * t
        alb = alb * w[..., None] + rel * (1 - w[..., None]); alb = np.clip(alb, .005, .9)
        ndvi = (alb[..., 3] - alb[..., 0]) / (alb[..., 3] + alb[..., 0])
        if 'repisas' in L and i < 2:      # laderas de roca por debajo de estas cotas: el satélite las ve de canto y pierde los pinos y las encinas que crecen a corros
            a0, a1 = L['repisas']; z = sum(gauss(np.random.default_rng(j).standard_normal((n, n)).astype('f4'), x / m) * x / m * w for j, (x, w) in enumerate(((9, 1.), (30, 1.4)))) * 3.5 / 1.7
            rep = np.clip((nz - .42) / .16, 0, 1) * np.clip((a1 - h) / (a1 - a0), 0, 1) * np.clip(z * .7 + .75, 0, 1); ndvi = np.maximum(ndvi, .05 + .5 * rep)
        Image.fromarray(np.uint8(srgb(alb[..., :3]) * 255 + .5)).resize((2048, 2048), Image.LANCZOS).save(f'{a}/color{i}.webp', quality=90, method=5)
        paso = [.2, .5, 2.][i]; hs = h if i else np.where(nz > .9, gauss(h, .6), h)
        if i < 2: hs = esculpe(hs, m, **L.get('roca', {}))
        for (E, No, ra, co) in L.get('agujas', []) if i == 0 else []:
            Y, X = np.mgrid[0:n, 0:n]; r = np.hypot((X + .5 - n / 2) * m + L['E'] - E, L['N'] - (Y + .5 - n / 2) * m - No) / ra; hs = np.where(r < 1, np.maximum(hs, co - 26 * r * r), hs)
        if i < 2: gy, gx = np.gradient(hs, m); nz = 1 / np.sqrt(1 + gx * gx + gy * gy); v = cielo(hs, m, nz, gx, gy)
        ve = np.uint8(np.clip((ndvi - .05) / .75, 0, 1) * 255); vz = np.uint8(np.clip(v, 0, 1) * 255); med = lambda x: np.asarray(Image.fromarray(x).resize((n // 2, n // 2), Image.BOX))
        Image.fromarray(np.dstack([med(vz), med(ve), med(np.uint8(nz * 255))])).save(f'{a}/cielo{i}.webp', quality=84, method=5)
        d = comprime(hs, paso); open(f'{a}/alto{i}.pack', 'wb').write(d)
        info['niveles'].append({'m': m, 'n': n, 'min': float(hs.min()), 'max': float(hs.max()), 'paso': paso}); np.save(f'{de}/final{i}.npy', np.round((hs - hs.min()) / paso) * paso + hs.min()); np.save(f'{de}/albedo{i}.npy', alb[::2, ::2].astype('f4'))
        print(i, len(d) // 1000, 'KB alto', [os.path.getsize(f'{a}/{k}{i}.webp') // 1000 for k in ('color', 'cielo')], 'albedo medio', alb.mean((0, 1)).round(3), 'cielo', v.mean().round(3), flush=True)
    json.dump(info['niveles'][0], open(f'{de}/nivel{solo}.json', 'w'))

if __name__ == '__main__': main(*sys.argv[1:5])
