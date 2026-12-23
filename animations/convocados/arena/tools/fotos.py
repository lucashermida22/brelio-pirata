"""Prepara las fotos de la arena: python3 fotos.py <carpeta con lo bajado de Poly Haven> ../assets
Pide en la carpeta <nombre>_{diff,nor_gl,disp}_2k.jpg de PIEDRAS y belfast_sunset_puresky_2k.hdr."""
import sys, numpy as np
from PIL import Image
de, a = sys.argv[1:3]
PIEDRAS = {'bloques': 'medieval_blocks_03', 'gastada': 'sandstone_blocks_04', 'arena': 'aerial_sand'}
LADO = {'bloques': 1024, 'gastada': 1024, 'arena': 2048}
SOL = (0.55, 0.285, -0.82)      # hacia el sol: el mismo de sitios.js

def lee(f):      # .hdr de Radiance
    b = open(f, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); h, w = int(b[i:j].split()[1]), int(b[i:j].split()[3]); p = j + 1; d = np.frombuffer(b, np.uint8); o = np.zeros((h, 4, w), np.uint8)
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[p]); p += 1
                if n > 128: o[y, c, x:x + n - 128] = d[p]; p += 1; x += n - 128
                else: o[y, c, x:x + n] = d[p:p + n]; p += n; x += n
    return np.stack([o[:, c] * np.ldexp(1., o[:, 3].astype(int) - 136) for c in range(3)], -1).astype(np.float32)

for n, f in PIEDRAS.items():
    im = lambda m, k: Image.open(f'{de}/2k_{f}_{m}.jpg').convert(k).resize((LADO[n],) * 2, Image.LANCZOS)
    im('diff', 'RGB').save(f'{a}/{n}-c.webp', quality=84, method=6)
    # alguna altura viene en blanco: ahí vale la claridad del color
    r, g, _ = im('nor_gl', 'RGB').split(); h = np.asarray(im('disp', 'L'), float); h = h if h.std() > 2 else np.asarray(im('diff', 'L'), float); q = np.percentile(h, [.5, 99.5]); h = Image.fromarray((255 * np.clip((h - q[0]) / (q[1] - q[0]), 0, 1)).astype(np.uint8))
    Image.merge('RGB', (r, g, h)).save(f'{a}/{n}-n.webp', quality=88, method=6)

# Cielo: se gira para que el sol caiga en su sitio y se estira en altura, que en la foto está casi en el horizonte y aquí asoma sobre las gradas.
c = lee(f'{de}/belfast_sunset_puresky_2k.hdr'); H, W = c.shape[:2]; l = c.sum(-1); sy, sx = np.unravel_index(l.argmax(), l.shape); alto0 = 90 - 180 * (sy + .5) / H
L = np.array(SOL) / np.linalg.norm(SOL); alto = np.degrees(np.arcsin(L[1])); u = np.arctan2(L[2], L[0]) / (2 * np.pi) + .5
e = 90 - 180 * (np.arange(H) + .5) / H; f = np.where(e > alto, alto0 + (e - alto) * (90 - alto0) / (90 - alto), alto0 + (e - alto) * .5); f = np.maximum(f, .6)
y = (90 - f) / 180 * H - .5; y0 = np.clip(np.floor(y).astype(int), 0, H - 2); k = (y - y0)[:, None, None]; c = c[y0] * (1 - k) + c[y0 + 1] * k; c = np.roll(c, int(round(u * W)) - sx, 1)
m = np.clip((e - 2) / 5, 0, 1)[:, None, None]; c = c * m + np.array([1.5, 1., .62]) * np.median(c[:H // 2].sum(-1)) / 3 * .55 * (1 - m)      # de las gradas para abajo no se ve: ahí va la luz que devuelve la arena
c /= np.median(c[:H // 2].sum(-1)) / 3; Image.fromarray((255 * np.sqrt(np.clip(c / (c + 2.), 0, 1)) + .5).astype(np.uint8)).save(f'{a}/cielo.webp', quality=92, method=6)
