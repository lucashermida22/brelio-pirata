"""Junta los trozos de pruebas/lejos/sierra.html en la foto del fondo de la cascada (8192×1280; de 105 a 265 grados de atan2(z, x) y de -4 a 21 de elevación; color = (rgb)² · 4, con recorte).
   python3 sierra.py <prefijo de los trozos .f32> <ancho> <alto> <salida.webp>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
pre, W, H, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; A, B = 8192, 1280; az = 105 + 160 * (np.arange(A) + .5) / A; el = np.radians(21 - 25 * (np.arange(B) + .5) / B); R = np.zeros((B, A, 4), 'f4'); f = H / 2 / np.tan(np.radians(13.5)); e0 = np.radians(8.5)
for c in range(115, 256, 20):
    T = np.fromfile(f'{pre}_{c}.f32', 'f4').reshape(H, W, 4); i = np.where(abs(az - c) <= 10)[0]; a, e = np.meshgrid(np.radians(az[i] - c), el); d = np.stack([np.cos(e) * np.cos(a), np.sin(e), np.cos(e) * np.sin(a)]); z = d[0] * np.cos(e0) + d[1] * np.sin(e0); y = -d[0] * np.sin(e0) + d[1] * np.cos(e0)
    for k in range(4): R[:, i, k] = map_coordinates(T[..., k], [H / 2 - .5 - y / z * f, W / 2 - .5 + d[2] / z * f], order=1, mode='nearest')
al = np.clip(R[..., 3], 0, 1); c = R[..., :3] / np.maximum(al, 1e-3)[..., None]      # el motor deja el color ya multiplicado por lo que tapa
hay = np.maximum.accumulate(al, 0); ult = np.maximum.accumulate(np.where(al > .95, np.arange(B)[:, None], 0), 0); tapa = (al < .95) & (hay > .95); c = np.where(tapa[..., None], np.take_along_axis(c, ult[..., None], 0), c)      # por debajo de la montaña no hay huecos
pri = np.argmax(al > .9, 0); arriba = np.arange(B)[:, None] < pri; c = np.where((arriba & (al < .05))[..., None], np.take_along_axis(c, np.broadcast_to(pri, (B, A))[..., None], 0), c); a = np.where(tapa, 1, al)
Image.fromarray(np.uint8(np.dstack([np.sqrt(np.clip(c / 4, 0, 1)), a]) * 255 + .5), 'RGBA').save(out, quality=84, method=5)
