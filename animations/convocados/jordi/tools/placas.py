"""De los PNG de puesto.py a los archivos que carga la escena: python placas.py <salida de puesto.py> <destino>
La calle se desenfoca aquí, como con un objetivo muy abierto: así las bombillas hacen discos y no hace falta gastar muestras."""
import sys
import numpy as np
from PIL import Image
from scipy.signal import fftconvolve

E, D = sys.argv[1:3]
c = np.asarray(Image.open(f'{E}/calle.png').convert('RGB'), np.float32) / 255
h, w = c.shape[:2]


def disco(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; k = np.clip(r + .5 - np.hypot(x, y), 0, 1); return k / k.sum()


def abre(r):
    """La media se hace con las luces realzadas: si no, un punto de luz se apaga en vez de abrirse."""
    q = np.pad(c / (1.04 - c), ((r, r), (r, r), (0, 0)), 'edge'); q = np.stack([fftconvolve(q[..., i], disco(r), 'valid') for i in range(3)], -1); return 1.04 * q / (1 + q)


def cine(c):
    """El mismo contraste que lleva lo que se pinta en directo: cine() en ../escena.js."""
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) ** 1.3; g = (c @ np.array([.2126, .7152, .0722], np.float32))[..., None]; c = np.clip(g + (c - g) * 1.3, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def guarda(c, n, a=None):
    q = (np.clip(cine(np.clip(c, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8); q = q if a is None else np.dstack([q, a]); Image.fromarray(q).save(f'{D}/{n}.webp', quality=93, method=4)


z = np.asarray(Image.open(f'{E}/hondo.png').convert('RGB').resize((w, h)), np.float32)[..., 0] / 255          # 1,5 / metros
Image.fromarray((z * 255 + .5).astype(np.uint8)).save(f'{D}/hondo.png')
mezcla = lambda a, b, k: a * (1 - k) + b * k
suave = lambda m: fftconvolve(np.pad(m, 6, 'edge'), disco(6), 'valid')[..., None]
poco, medio = abre(max(1, round(w * .0014))), abre(round(w * .0050))
s = mezcla(c, poco, suave(np.clip((.62 - z) / .1, 0, 1))); s = mezcla(s, medio, suave(np.clip((.42 - z) / .1, 0, 1))); s = mezcla(s, poco, suave((z < .022).astype(np.float32)))      # cerca, nítido; las mesas, abiertas; la catedral, que se reconozca
guarda(s, 'calle')
for n in ('detras', 'delante'):
    q = np.asarray(Image.open(f'{E}/{n}.png').convert('RGBA')); guarda(q[..., :3].astype(np.float32) / 255, n, q[..., 3])
b = np.asarray(Image.open(f'{E}/bandeja.png').convert('RGB'), np.float32) / 255; guarda(b, 'bandeja')
