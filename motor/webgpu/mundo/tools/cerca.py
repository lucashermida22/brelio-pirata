#!/usr/bin/env python3
"""Cuece las capas de cerca: fotos de Poly Haven (CC0) de unos 2 m de lado, para lo que se pisa. Van detrás de las de suelos.py, en el orden de CERCA (cerca.wgsl.js).
  python3 cerca.py SALIDA CARPETA      (CARPETA: NOMBRE_c, _n, _h)
-c: color sRGB con luminosidad media lineal 0,18. -n: normal (x, y hacia arriba) y altura."""
import sys, glob, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
O, T = sys.argv[1:3]
CAPAS = [('rocky_trail', 'a'), ('forest_leaves_04', 'b'), ('forrest_ground_01', 'c'), ('rock_face_03', 'd')]
lum = np.float32([.2126, .7152, .0722]); L = 1024
def abre(n, m):
    im = Image.open(glob.glob(f'{T}/{n}_{m}.*')[0])
    if m == 'h': a = np.asarray(im, np.float32); a = a if a.ndim == 2 else a[..., 0]; return np.asarray(Image.fromarray(a).resize((L, L), Image.LANCZOS))
    return np.asarray(im.convert('RGB').resize((L, L), Image.LANCZOS), np.float32)
for n, x in CAPAS:
    c = (abre(n, 'c') / 255.) ** 2.2; h = abre(n, 'h'); a, b = np.percentile(h, [.5, 99.5]); h = np.clip((h - a) / (b - a), 0, 1)
    l = (c @ lum)[..., None]; c = c / np.maximum(gaussian_filter(l, (180, 180, 0), mode='wrap'), 1e-4); m = c.mean((0, 1)); c = c * (m @ lum / m) ** .7; c = c / (c @ lum).mean() * .18      # el tono medio lo pone la zona; aquí queda la diferencia entre piedra y tierra. Y sin manchas grandes, que delatan la repetición
    Image.fromarray(np.uint8(np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5)).save(f'{O}/suelo{x}-c.webp', quality=80, method=6)
    nn = abre(n, 'n'); Image.fromarray(np.uint8(np.stack([nn[..., 0], nn[..., 1], h * 255], -1))).save(f'{O}/suelo{x}-n.webp', quality=84, method=6)
    print(n, [os.path.getsize(f'{O}/suelo{x}-{q}.webp') >> 10 for q in 'cn'], 'KB', 'altura media', h.mean().round(2))
