#!/usr/bin/env python3
"""Cuece las cuatro capas del terreno a partir de Poly Haven (CC0), ya en el tono del valle.
  python3 texturas.py SALIDA CARPETA_1K      (CARPETA_1K: NOMBRE_c, _n, _h y _r a 1k)
Capas: 0 pared con grietas de pie, 1 pared en bloques, 2 ladera con musgo, 3 hierba.
-c: color sRGB. -n: normal (x, y hacia arriba), altura."""
import sys, glob, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
O, T = sys.argv[1:3]
# media lineal que queremos, cuánto color propio conserva y contraste
CAPAS = [('marble_cliff_01', (.098, .093, .086), .30, .80), ('marble_cliff_03', (.090, .087, .084), .40, .95), ('aerial_rocks_04', (.060, .070, .032), .85, 1.), ('rocky_terrain_02', (.050, .070, .021), .85, 1.)]
abre = lambda n, m: np.asarray(Image.open(glob.glob(f'{T}/{n}_{m}.*')[0]).convert('RGB' if m in 'cn' else 'F').resize((1024, 1024), Image.LANCZOS), np.float32)
for i, (n, meta, vivo, con) in enumerate(CAPAS):
    c = (abre(n, 'c') / 255.) ** 2.2; h = abre(n, 'h'); a, b = np.percentile(h, [1, 99]); h = np.clip((h - a) / (b - a), 0, 1)
    L = (c @ [.2126, .7152, .0722])[..., None]; L2 = L / np.maximum(gaussian_filter(L, (150, 150, 0), mode='wrap'), 1e-4)      # sin manchas grandes: esas las pone el sombreador
    tono = c / np.maximum(L, 1e-4); tono = tono / tono.mean((0, 1)); c = L2 ** con * (1 - vivo + vivo * tono)
    c = c / c.mean((0, 1)) * np.array(meta); Image.fromarray(np.uint8(np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5)).save(f'{O}/roca{i}-c.webp', quality=80, method=6)
    nn = abre(n, 'n'); Image.fromarray(np.uint8(np.stack([nn[..., 0], nn[..., 1], h * 255], -1))).save(f'{O}/roca{i}-n.webp', quality=84, method=6)
    print(n, [os.path.getsize(f'{O}/roca{i}-{x}.webp') >> 10 for x in 'cn'], 'KB')
