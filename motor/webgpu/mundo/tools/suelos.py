#!/usr/bin/env python3
"""Cuece las capas del suelo a partir de Poly Haven (CC0), todas con la misma luminosidad media: la zona la multiplica por su tinte.
  python3 suelos.py SALIDA CARPETA_1K      (CARPETA_1K: NOMBRE_c, _n, _h a 1k)
-c: color sRGB con luminosidad media lineal 0,18. -n: normal (x, y hacia arriba) y altura."""
import sys, glob, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
O, T = sys.argv[1:3]
# nombre, cuánto color propio conserva, contraste
CAPAS = [('marble_cliff_01', .5, .85), ('marble_cliff_03', .5, .95), ('aerial_rocks_02', .8, 1.), ('rocky_terrain_02', 1., 1.), ('forest_ground_04', 1., .9), ('coast_sand_05', .5, 1.), ('snow_field_aerial', .3, .8), ('leafy_grass', 1., .9), ('marble_cliff_05', .35, 1.1), ('marble_cliff_04', .22, 1.1)]
def abre(n, m):
    im = Image.open(glob.glob(f'{T}/{n}_{m}.*')[0])
    if m == 'h': a = np.asarray(im, np.float32); a = a if a.ndim == 2 else a[..., 0]; return np.asarray(Image.fromarray(a).resize((1024, 1024), Image.LANCZOS))
    return np.asarray(im.convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32)
for i, (n, vivo, con) in enumerate(CAPAS):
    c = (abre(n, 'c') / 255.) ** 2.2; h = abre(n, 'h'); a, b = np.percentile(h, [1, 99]); h = np.clip((h - a) / (b - a), 0, 1)
    L = (c @ np.float32([.2126, .7152, .0722]))[..., None]; L2 = L / np.maximum(gaussian_filter(L, (150, 150, 0), mode='wrap'), 1e-4)      # sin manchas grandes: esas las pone el sombreador
    tono = np.minimum(c / np.maximum(L, 1e-4), 3.); c = L2 ** con * (1 - vivo + vivo * tono); c = c / (c @ np.float32([.2126, .7152, .0722])).mean() * .18
    Image.fromarray(np.uint8(np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5)).save(f'{O}/suelo{i}-c.webp', quality=78, method=6)
    nn = abre(n, 'n'); Image.fromarray(np.uint8(np.stack([nn[..., 0], nn[..., 1], h * 255], -1))).save(f'{O}/suelo{i}-n.webp', quality=82, method=6)
    print(n, [os.path.getsize(f'{O}/suelo{i}-{x}.webp') >> 10 for x in 'cn'], 'KB')
