"""El rollo de carne, para verlo de muy cerca: filetes solapados, cada uno con su fibra, sus bordes tostados y su grasa.
uso: python carne.py <destino>   →  carne-color.webp, carne-normal.webp, carne-orm.webp (R sombra, G rugosidad, B lo fino que es), carne-alto.png, carne-poro.webp y carne-jugo.webp
Todo es cálculo propio (numpy). Los dibujos dan la vuelta al cilindro; carne-alto.png es el relieve gordo, con el que ../carne.js levanta la malla.
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

D = sys.argv[1]
W, H = 4096, 2560
VUELTA, ALTO = 1.10, .74                     # metros que mide el dibujo
R = np.random.default_rng(11)
mx, my = W / VUELTA, H / ALTO


def ruido(sx, sy, w=W, h=H, g=R):
    """Ruido suave que da la vuelta en horizontal, de media 0 y desviación 1. sx, sy en puntos."""
    k = max(1, int(min(sx, sy) / 3)); a = gaussian_filter(g.standard_normal((h if k == 1 else h // k + 1, w // k)).astype(np.float32), (sy / k, sx / k), mode=('reflect', 'wrap'))
    if k > 1:
        a = np.asarray(Image.fromarray(np.pad(a, ((0, 0), (2, 2)), 'wrap')).resize((w + round(4 * w / (w // k)), h), Image.BICUBIC)); o = (a.shape[1] - w) // 2; a = a[:, o:o + w]
    return (a - a.mean()) / a.std()


fibra = gaussian_filter(R.standard_normal((1024, 2048)).astype(np.float32), (1.1, 13), mode='wrap') + .8 * gaussian_filter(R.standard_normal((1024, 2048)).astype(np.float32), (3.0, 24), mode='wrap') * 1.8
fibra /= fibra.std()
pliega = gaussian_filter(R.standard_normal((1024, 2048)).astype(np.float32), (20, 34), mode='wrap'); pliega /= pliega.std()
deforma = gaussian_filter(R.standard_normal((1024, 1024)).astype(np.float32), 26, mode='wrap'); deforma /= deforma.std()
grano = gaussian_filter(R.standard_normal((1024, 1024)).astype(np.float32), 2.2, mode='wrap'); grano /= grano.std()

alto = np.full((H, W), -.013, np.float32) + .0015 * ruido(60, 14); borde = np.ones((H, W), np.float32); hecho = np.full((H, W), .9, np.float32); grasa = np.zeros((H, W), np.float32)


def filete(cx, cy, w, h, giro, base, gordo, tono, sebo):
    """Un filete visto de canto: un lomo abultado, más caído por abajo, con pliegues y la fibra a lo largo."""
    rx, ry = int(w * mx * 1.25), int((h * 1.35 + w * abs(np.sin(giro))) * my); X, Y = np.meshgrid(np.arange(-rx, rx + 1), np.arange(-ry, ry + 1)); x, y = X / mx, Y / my
    c, s = np.cos(giro), np.sin(giro); a, b = x * c + y * s, -x * s + y * c; o = R.integers(0, 1024, 2)
    d = lambda T, sx, sy, k=0: map_coordinates(T, [(b * sy + o[0] + k) % T.shape[0], (a * sx + o[1] * 2 + k) % T.shape[1]], order=1, mode='grid-wrap')
    b2 = b + .0058 * d(deforma, 1500, 1500) * (w / .09) + .010 * (a / w) ** 2 * R.choice([-1, 1]); a2 = a + .010 * d(deforma, 1500, 1500, 400)
    v = b2 / h; v = np.where(v > 0, v * .92, v * 1.1); ro = np.abs(a2 / w / (1 - .52 * np.clip(v, 0, 1))) ** 2.3 + np.abs(v) ** 2.1; m = ro < 1
    q = np.sqrt(np.clip(1 - ro, 0, 1)); pl = d(pliega, 5200, 5200); fi = d(fibra, 5600, 5600)
    raja = np.exp(-(pl / .10) ** 2) * (d(deforma, 900, 900, 90) > .5) * (1 - sebo)      # solo se abre a trozos: seguida parece veta de madera
    z = base + gordo * (q ** .7 + .22 * v * q) - .0011 * raja * q + (.00010 * fi * (1 - .7 * sebo) + .0011 * pl) * np.minimum(1, q * 2)
    ys = np.arange(cy - ry, cy + ry + 1); ok = (ys >= 0) & (ys < H); xs = np.arange(cx - rx, cx + rx + 1) % W; I = np.ix_(ys[ok], xs); z, m, q, fi, v, raja = z[ok], m[ok], q[ok], fi[ok], v[ok], raja[ok]
    g = m & (z > alto[I])
    for T, V in ((alto, z), (borde, 1 - q), (hecho, tono + .024 * fi + .12 * raja + .42 * np.clip(v - .45, 0, 1)), (grasa, np.full_like(z, sebo))):
        t = T[I]; t[g] = V[g]; T[I] = t


n = 2100; filas = np.sort(R.uniform(-.02, 1.02, n))[R.permutation(n)]
for i in range(n):
    sebo = 1. if R.random() < .15 else 0.; w = R.uniform(.020, .050) * (.7 if sebo else 1); h = w * R.uniform(.30, .55) * (.7 if sebo else 1)
    filete(int(R.integers(W)), int(filas[i] * H), w, h, R.normal(0, .24), R.uniform(-.006, .0035), R.uniform(.007, .0145), np.clip(R.normal(.42, .20), .08, .9), sebo)

# lo que sobresale se tuesta; lo que queda metido, en sombra y con jugo
liso = lambda a, s: gaussian_filter(a, (s, s), mode=('nearest', 'wrap'))
g8, g30 = liso(alto, 7), liso(alto, 34); sale, saca = np.clip((alto - g30) / .006, -1.5, 1.5), np.clip((alto - g8) / .0022, -1.5, 1.5)
hueco = np.clip(-.55 * sale - .35 * saca, 0, 1); aire = np.clip(1 - .95 * hueco ** .9, .06, 1)
manchas = ruido(170, 80); fino = ruido(9, 5); mota = ruido(2.6, 2.2)
tueste = hecho + .85 * np.clip(borde - .32, 0, 1) ** 1.2 + 1.6 * np.clip(borde - .74, 0, 1) + .22 * np.clip(manchas, -1, 2) + .07 * fino + .16 * np.clip(sale, 0, 1.5) * (ruido(40, 20) > .1) + .30 * hueco
negro = np.clip((manchas + .8 * ruido(26, 14) + .9 * sale + 1.5 * borde - 2.25) * 1.3, 0, 1)
tueste = np.clip(tueste * (1 - .35 * grasa) + .75 * negro, 0, 1.25)
rampa = np.array([0, .22, .48, .74, 1.0, 1.25]); tonos = np.array([(222, 186, 142), (206, 158, 106), (184, 124, 72), (122, 64, 32), (52, 25, 14), (16, 9, 7)], float) / 255
color = np.stack([np.interp(tueste, rampa, tonos[:, i]) for i in range(3)], -1).astype(np.float32)
sebos = np.stack([np.interp(tueste, rampa, c) for c in ((.96, .93, .80, .56, .30, .14), (.86, .78, .58, .32, .14, .07), (.64, .50, .28, .11, .05, .03))], -1); color = color * (1 - .8 * grasa[..., None]) + sebos * .8 * grasa[..., None]
color *= (1 + .030 * mota + .05 * fino)[..., None]; color *= (1 - .55 * hueco)[..., None]
especia = (ruido(2.4, 2.0) > 2.75) & (ruido(200, 200) > -.6); color[especia] *= [.30, .22, .16]; color[(ruido(3, 2.4) > 3.05)] = [.62, .16, .05]
# el jugo: baja a regueros, se queda en los huecos y deja secos los lomos más tostados
chorro = np.clip(ruido(10, 150) * .7 + ruido(60, 60) * .6 + .1, 0, 1); mojado = np.clip(.54 + .55 * chorro + .8 * hueco + .3 * grasa - .55 * negro + .10 * fino, 0, 1)
rug = np.clip(.60 - .44 * mojado + .03 * mota, .10, .8); delgado = np.clip(.25 + .6 * borde ** 2 + .5 * grasa - .6 * hueco - .5 * negro, 0, 1)

# relieve gordo para la malla; lo que no cabe en ella, al dibujo de normales
MW, MH = 640, 448
bajo = np.asarray(Image.fromarray(np.pad(liso(alto, 7), ((0, 0), (64, 64)), 'wrap')).resize((MW + 20, MH), Image.BOX))[:, 10:-10]; q = np.uint16(np.clip((bajo + .02) / .04, 0, 1) * 65535); Image.fromarray(np.dstack([q >> 8, q & 255, 0 * q]).astype(np.uint8)).save(f'{D}/carne-alto.png')
grueso = np.asarray(Image.fromarray(np.pad(bajo, ((0, 0), (10, 10)), 'wrap')).resize((W + 128, H), Image.BICUBIC))[:, 64:-64]
f = alto - grueso + .00006 * mota; f = np.clip(f, -.005, .005)
dx = (np.roll(f, -1, 1) - np.roll(f, 1, 1)) * mx / 2; dy = np.gradient(f, axis=0) * my; N = np.stack([-dx, dy, np.ones_like(f)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
g = lambda a, n, w=W, h=H, c=90: Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)).resize((w, h), Image.LANCZOS).save(f'{D}/{n}.webp', quality=c, method=4)
g(color, 'carne-color'); g(N * .5 + .5, 'carne-normal', c=92); g(np.stack([aire, rug, delgado], -1), 'carne-orm', W // 2, H // 2)


# dos dibujos que se repiten: el poro de la carne asada y los regueros de grasa, que la escena hace bajar. RG normal, B altura
def loseta(a, fuerza, n):
    a = (a - a.min()) / (a.max() - a.min()); x = (np.roll(a, -1, 1) - np.roll(a, 1, 1)) * fuerza; y = (np.roll(a, -1, 0) - np.roll(a, 1, 0)) * fuerza; k = 1 / np.sqrt(1 + x * x + y * y)
    Image.fromarray(np.uint8(np.clip(np.stack([.5 - .5 * x * k, .5 + .5 * y * k, a], -1), 0, 1) * 255 + .5)).save(f'{D}/{n}.webp', quality=95, method=4)


b = lambda s, n=1024: (lambda q: q / q.std())(gaussian_filter(R.standard_normal((n, n)).astype(np.float32), s, mode='wrap'))
granos = np.abs(b((5, 8))); loseta(np.clip(.55 * b((2.2, 3)) + .8 * b((6, 12)) + .9 * b((18, 40)) - .9 * np.exp(-(granos / .25) ** 2), -3, 3), 5, 'carne-poro')
via = b((70, 17)) + .35 * b((26, 9)); perla = np.clip(b((9, 7)) - 1.1, 0, 1.2); loseta(gaussian_filter(np.clip(via - .35, 0, 1.3) ** .7 * (.75 + .25 * np.tanh(b((30, 30)))) + .7 * np.sqrt(perla), 1.6, mode='wrap'), 9, 'carne-jugo')
