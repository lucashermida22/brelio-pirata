"""Las cartas que se ven en la mano, sacadas del mismo relieve.  python chicas.py
alvaro/assets/carta-*.jpg: color, normal y (sombra, aspereza, metal).  mati/assets/carta-mati.webp: cara y dorso, para tinta; rojo, el trazo; verde, la luz en su sitio; azul, el esmalte."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
A = os.path.dirname(os.path.abspath(__file__)) + '/../..'; W, H = 768, 1152; sua = lambda x: (lambda k: k * k * (3 - 2 * k))(np.clip(x, 0, 1))
def capas(n): a = np.asarray(Image.open(f'{A}/carta/assets/{n}.webp').convert('L'), 'f4') / 255; return [a[j * H:(j + 1) * H, i * W:(i + 1) * W] for j in (0, 1) for i in (0, 1, 2)]
def guarda(f, *c, **k): Image.fromarray((np.clip(np.stack(c, -1), 0, 1) * 255 + .5).astype('u1')).save(f'{A}/{f}', **k)

nx, ny, h, ao, uso, es = capas('alvaro'); es = sua((es - .35) / .3); lim = sua((uso * (.35 + .65 * ao) - .1) / .45)
metal = np.array([.26, .12, .03]) + (np.array([1., .74, .33]) - np.array([.26, .12, .03])) * lim[..., None]; col = (metal * (1 - es[..., None]) + np.array([.17, .02, .34]) * es[..., None] * (.6 + .8 * uso[..., None])) * (.35 + .65 * ao[..., None])
guarda('alvaro/assets/carta-color.jpg', *np.moveaxis(col ** (1 / 2.2), -1, 0), quality=88); guarda('alvaro/assets/carta-normal.jpg', nx, ny, np.sqrt(np.clip(1 - (nx * 2 - 1) ** 2 - (ny * 2 - 1) ** 2, 0, 1)) * .5 + .5, quality=88)
guarda('alvaro/assets/carta-orm.jpg', ao, np.clip(.52 - .32 * lim, 0, 1) * (1 - es) + .16 * es, 1 - es, quality=85)

nx, ny, h, ao, uso, es = capas('mati'); luz = np.clip(.5 + .9 * ((nx * 2 - 1) * -.55 + (ny * 2 - 1) * .7), 0, 1); trazo = np.clip(.5 + (G(uso, .8) - .6) * 2.6, 0, 1) * (1 - es) ; cara = [trazo, G(luz * (.4 + .6 * ao), 1), es]
# el dorso: el marco de escamas de la cara y, dentro, el cuadrado redondo de Lerelio entre rayos
Y, X = np.mgrid[0:H, 0:W].astype('f4'); caja = lambda cx, cy, a, b, r: (lambda x, y: np.hypot(np.maximum(x, 0), np.maximum(y, 0)) + np.minimum(np.maximum(x, y), 0) - r)(np.abs(X - cx) - a + r, np.abs(Y - cy) - b + r)
borde = np.minimum(np.minimum(X, W - 1 - X), np.minimum(Y, H - 1 - Y)) < 43; cx, cy = W / 2, H / 2; r = np.hypot(X - cx, Y - cy); an = np.arctan2(Y - cy, X - cx); lin = lambda d, g: sua((g - np.abs(d)) / 1.5 + .5)
marca = np.maximum(sua(.5 - caja(cx, cy, 92, 92, 57) / 1.5) * (1 - sua(.5 - caja(cx, cy, 40, 40, 25) / 1.5)), 0); u = (an / (2 * np.pi) * 36) % 1; rayo = lin(np.minimum(u, 1 - u) * 2 * np.pi / 36 * r, 2.4) * (r > 165) * (caja(cx, cy, 300, 490, 40) < 0) * (((an / (2 * np.pi) * 36 + .5) // 1 % 2 == 0) | (r < 300)); aro = np.maximum(lin(r - 150, 4), lin(caja(cx, cy, 312, 502, 44), 3)); t = np.maximum(np.maximum(marca, aro), rayo)
arriba = lambda q: np.where(Y < H / 2, q, q[::-1]); de = [np.where(borde, arriba(c), v) for c, v in zip(cara, (t, .45 + .35 * marca, (t < .4) * 1.))]
guarda('mati/assets/carta-mati.webp', *[np.concatenate([a, b], 1) for a, b in zip(cara, de)], quality=86, method=5)
