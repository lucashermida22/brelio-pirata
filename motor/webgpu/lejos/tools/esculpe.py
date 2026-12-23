"""Afila lo que el relieve de 10 m trae derretido: cortados a plomo, juntas verticales en las paredes y repisas de roca dura en los taludes.
Solo toca donde ya hay pendiente; el llano y la forma general quedan como se midieron."""
import math, numpy as np, numba as nb
from scipy.ndimage import gaussian_filter as gauss, maximum_filter as maxi, map_coordinates

@nb.njit(parallel=True, fastmath=True)
def corta(h, k, paso):
    """Filtro de choque (Osher y Rudin 1990): por encima de la mitad del cortado empuja hacia arriba, por debajo hacia abajo, y el borde queda limpio."""
    n = h.shape[0]; o = h.copy()
    for y in nb.prange(1, n - 1):
        for x in range(1, n - 1):
            if k[y, x] <= 0: continue
            c = h[y, x]; e = h[y, x + 1]; w = h[y, x - 1]; s = h[y + 1, x]; u = h[y - 1, x]; gx = (e - w) / 2; gy = (s - u) / 2; g = gx * gx + gy * gy + 1e-6
            cu = (gx * gx * (e - 2 * c + w) + gy * gy * (s - 2 * c + u) + .5 * gx * gy * (h[y + 1, x + 1] + h[y - 1, x - 1] - h[y + 1, x - 1] - h[y - 1, x + 1])) / g
            if cu > 0: q = math.sqrt(max(c - w, 0.) ** 2 + min(e - c, 0.) ** 2 + max(c - u, 0.) ** 2 + min(s - c, 0.) ** 2); o[y, x] = c - paso * k[y, x] * q
            else: q = math.sqrt(max(e - c, 0.) ** 2 + min(c - w, 0.) ** 2 + max(s - c, 0.) ** 2 + min(c - u, 0.) ** 2); o[y, x] = c + paso * k[y, x] * q
    return o

@nb.njit
def dado(x, y, s): v = math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - math.floor(v)

@nb.njit(parallel=True)
def bloques(n, lado, s, k):
    """A qué bloque de roca pertenece cada celda (Voronoi), y cuánto se adelanta o se retira ese bloque."""
    ox = np.zeros((n, n), np.float32); oy = np.zeros((n, n), np.float32)
    for y in nb.prange(n):
        for x in range(n):
            if k[y, x] <= 0: continue
            a = x / lado; b = y / lado; i = math.floor(a); j = math.floor(b); m = 1e9; p = 0; q = 0
            for v in range(-1, 2):
                for u in range(-1, 2):
                    dx = i + u + dado(i + u, j + v, s) - a; dy = j + v + dado(i + u, j + v, s + 1) - b; d = dx * dx + dy * dy
                    if d < m: m = d; p = i + u; q = j + v
            ox[y, x] = dado(p, q, s + 2) * 2 - 1; oy[y, x] = dado(p, q, s + 3) * 2 - 1
    return ox, oy

def repisas(h, m, k, semilla, medio, fuerza):
    az = np.random.default_rng(semilla); cortes = [h.min() - 50]
    while cortes[-1] < h.max() + 50: cortes.append(cortes[-1] + az.uniform(.45, 1.7) * medio)
    c = np.array(cortes, 'f4'); n = h.shape[0]; z = h + gauss(az.standard_normal((n, n)).astype('f4'), 420 / m) * (420 / m) * 3.545 * 5
    i = np.clip(np.searchsorted(c, z) - 1, 0, len(c) - 2); T = c[i + 1] - c[i]; f = (z - c[i]) / T; g = np.where(f < .8, f * .55 / .8, .55 + (f - .8) * 2.25)
    r = gauss(az.standard_normal((n, n)).astype('f4'), 55 / m); r = np.clip(.62 + r / r.std() * .34, .1, 1); dura = az.uniform(.35, 1., len(c)).astype('f4')[i]
    return h + T * (g - f) * k * r * dura * fuerza

def esculpe(h, m, choque=14, juntas=((38, 8), (17, 4)), capas=15., fuerza=1.4):
    pend = lambda h: np.hypot(*np.gradient(gauss(h, .7), m))
    p = pend(h); k = gauss(maxi((p > .75).astype('f4'), 5), 1.2)
    for _ in range(choque): h = corta(h, k, .22)
    n = h.shape[0]; Y, X = np.mgrid[0:n, 0:n].astype('f4'); kp = np.clip(k * 1.3, 0, 1)
    for s, (lado, sale) in enumerate(juntas):
        if lado < m * 3: continue
        ox, oy = bloques(n, lado / m, 10. * s + 3, kp); h = map_coordinates(h, [Y + oy * sale / m * kp, X + ox * sale / m * kp], order=1, mode='nearest')
    p = pend(h)
    if capas > m * 2.2: h = repisas(h, m, np.clip((gauss(p, 2) - .14) / .2, 0, 1) * (1 - np.clip((p - 1.1) / .6, 0, 1) * .6), 7, capas, fuerza)
    return h.astype('f4')
