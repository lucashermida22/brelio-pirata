"""Fotografía de frente un trozo de malla: color con transparencia, normal y cuánta luz le llega entre las demás."""
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter


@njit(fastmath=True, cache=True)
def _pinta(q, uv, nor, f, tex, alfa, W, H, zb, col, nn, capas):
    th, tw = tex.shape[:2]
    for t in range(len(f)):
        a, b, c = f[t]; x0, y0, z0 = q[a]; x1, y1, z1 = q[b]; x2, y2, z2 = q[c]
        ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-9: continue
        ix0 = max(0, int(np.floor(min(x0, x1, x2)))); ix1 = min(W - 1, int(np.ceil(max(x0, x1, x2))))
        iy0 = max(0, int(np.floor(min(y0, y1, y2)))); iy1 = min(H - 1, int(np.ceil(max(y0, y1, y2))))
        for y in range(iy0, iy1 + 1):
            for x in range(ix0, ix1 + 1):
                px = x + .5; py = y + .5
                w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / ar; w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / ar; w2 = 1 - w0 - w1
                if w0 < 0 or w1 < 0 or w2 < 0: continue
                u = (w0 * uv[a, 0] + w1 * uv[b, 0] + w2 * uv[c, 0]) % 1.; v = (w0 * uv[a, 1] + w1 * uv[b, 1] + w2 * uv[c, 1]) % 1.
                i = min(th - 1, int(v * th)); j = min(tw - 1, int(u * tw))
                if alfa[i, j] < 110: continue
                capas[y, x] += .5
                z = w0 * z0 + w1 * z1 + w2 * z2
                if z > zb[y, x]:
                    zb[y, x] = z; s = 1. if ar > 0 else -1.
                    for k in range(3): col[y, x, k] = tex[i, j, k]; nn[y, x, k] = w0 * nor[a, k] + w1 * nor[b, k] + w2 * nor[c, k]
                    if nn[y, x, 2] < 0:
                        for k in range(3): nn[y, x, k] = -nn[y, x, k]


class Foto:
    """Lámina de lado 'n' con sobremuestreo 'e'. marco: (origen, eje u, eje v, normal), u y v con la longitud de la lámina."""
    def __init__(s, n, e, marco):
        s.n, s.e, s.m = n, e, marco; W = n * e
        s.z = np.full((W, W), -1e9, np.float32); s.c = np.zeros((W, W, 3), np.float32); s.nn = np.zeros((W, W, 3), np.float32); s.k = np.zeros((W, W), np.float32)

    def pinta(s, p, n, uv, f, tex, alfa=None):
        o, u, v, w = s.m; W = s.n * s.e; d = p - o; lu, lv = u @ u, v @ v
        q = np.stack([(d @ u) / lu * W, (d @ v) / lv * W, d @ w], 1).astype(np.float32)
        m = np.stack([n @ u / lu ** .5, n @ v / lv ** .5, n @ w], 1).astype(np.float32)
        if alfa is None: alfa = np.full(tex.shape[:2], 255, np.uint8)
        _pinta(q, uv.astype(np.float32), m, f, tex, alfa, W, W, s.z, s.c, s.nn, s.k)

    def saca(s):
        n, e = s.n, s.e; r = lambda x: x.reshape(n, e, n, e, -1).mean((1, 3))
        h = (s.z > -1e8).astype(np.float32)[..., None]; a = r(h); lin = (s.c / 255) ** 2.2 * h; m = np.maximum(a, 1e-4)
        c = (r(lin) / m) ** (1 / 2.2); nn = r(s.nn * h); nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-4); k = r(s.k[..., None]) / m
        # sombra entre ramitas: cuánto queda cada punto por debajo de lo que tiene alrededor
        L = np.linalg.norm(s.m[1]); z = np.where(h[..., 0] > 0, s.z, 0); som = 1.
        for g, d in ((.012, .025), (.04, .07)): b = gaussian_filter(z, g * n * e) / np.maximum(gaussian_filter(h[..., 0], g * n * e), 1e-3); som = som * np.exp(-np.maximum(b - z, 0) / (d * L))
        k = np.exp(-.18 * np.maximum(k - 1, 0)) * r(som[..., None] * h) / m
        c, nn, k = [_rellena(x, a[..., 0]) for x in (c, nn, k)]
        return dict(color=np.uint8(c * 255 + .5), alfa=np.uint8(a[..., 0] * 255 + .5), normal=np.uint8(np.clip(nn[..., :2] * .5 + .5, 0, 1) * 255 + .5), pasa=np.uint8(255 * np.clip(k[..., 0], 0, 1) + .5))


def _rellena(x, a):
    """Extiende el color por fuera de la hoja: si no, al alejarse los bordes salen negros."""
    w = (a > .05).astype(np.float32)[..., None]; x = x * w; niveles = [(x, w)]
    while x.shape[0] > 1:
        r = lambda q: q.reshape(q.shape[0] // 2, 2, q.shape[1] // 2, 2, -1).sum((1, 3)); x, w = r(x), r(w); g = np.maximum(w, 1); x, w = x / g, w / g; niveles.append((x, w))
    b = niveles[-1][0] / np.maximum(niveles[-1][1], 1e-6)
    for x, w in niveles[-2::-1]: b = b.repeat(2, 0).repeat(2, 1); k = np.minimum(w, 1); b = np.where(w > 0, x / np.maximum(w, 1e-6), b) * np.minimum(1, k * 4) + b * (1 - np.minimum(1, k * 4))
    return b
