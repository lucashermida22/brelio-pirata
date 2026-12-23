"""De los PNG de puesto.py a los archivos que carga la escena: python placas.py <salida de puesto.py> <destino>
Lo de detrás no se calcula con Cycles: es noche desenfocada, y se dibuja aquí."""
import sys
import numpy as np
from PIL import Image

E, D = sys.argv[1:3]
W, H = 1600, 900


def noche(g=np.random.default_rng(5)):
    """Lo de detrás del puesto: noche cerrada con luces muy desenfocadas. No se reconoce dónde está, y es a propósito."""
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); v = y / H; c = np.stack([.040 + .060 * np.exp(-((v - .62) / .16) ** 2), .042 + .034 * np.exp(-((v - .62) / .16) ** 2), .075 + .012 * v], -1)
    for i in range(80):
        a, b, r = g.uniform(0, W), H * np.clip(g.normal(.50, .10), .22, .72), g.uniform(16, 40); d = np.clip(r + 1 - np.hypot(x - a, y - b), 0, 1.5) / 1.5; borde = .75 + .25 * np.clip(np.hypot(x - a, y - b) / r, 0, 1) ** 4
        c += (d * borde * g.uniform(.10, .55))[..., None] * np.array([(1, .60, .27), (1, .70, .40), (.40, .60, 1)][g.choice(3, p=[.5, .3, .2])])
    return c + g.normal(0, .0025, c.shape)


def cine(c):
    """El mismo contraste que lleva lo que se pinta en directo: cine() en ../escena.js."""
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) ** 1.3; g = (c @ np.array([.2126, .7152, .0722], np.float32))[..., None]; c = np.clip(g + (c - g) * 1.3, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def guarda(c, n, a=None):
    q = (np.clip(cine(np.clip(c, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8); q = q if a is None else np.dstack([q, a]); Image.fromarray(q).save(f'{D}/{n}.webp', quality=93, method=4)


guarda(noche(), 'calle')
for n in ('detras', 'delante'):
    q = np.asarray(Image.open(f'{E}/{n}.png').convert('RGBA')); guarda(q[..., :3].astype(np.float32) / 255, n, q[..., 3])
b = np.asarray(Image.open(f'{E}/bandeja.png').convert('RGB'), np.float32) / 255; guarda(b, 'bandeja')
