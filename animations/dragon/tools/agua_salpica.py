#!/usr/bin/env python3
"""Hornea agua-salpica.webp: 16 trozos de agua rota (4 x 4, 256 px) para la rotura de la cascada.

Cada trozo es un corazón de agua blanca (recorte de hilos.png, sacada de una foto de dominio público) del que
salen hebras que se parten en gotas, en abanico hacia +y, que es hacia donde vuela.
R: altura para el umbral (lo grueso aguanta más, así el trozo se deshace en hebras y gotas). G, B: relieve (normal xy).
Uso: python3 agua_salpica.py hilos.png salida.webp   (numpy, scipy y pillow; unos 15 s)
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

N, S = 256, 2                       # tamaño de cada trozo y cuánto más grande se calcula
M = N * S


def bola(h, x, y, r):
    """Suma una esfera de radio r (en fracción del trozo) al mapa de alturas."""
    R = r * M
    x0, x1, y0, y1 = int(x * M - R - 1), int(x * M + R + 2), int(y * M - R - 1), int(y * M + R + 2)
    if x0 < 0 or y0 < 0 or x1 > M or y1 > M:
        return
    j, i = np.mgrid[y0:y1, x0:x1]
    d = 1 - ((i + .5 - x * M) ** 2 + (j + .5 - y * M) ** 2) / max(R * R, .4)
    v = h[y0:y1, x0:x1]
    np.maximum(v, np.sqrt(np.clip(d, 0, 1)) * r, out=v)


def trozo(rng, hilos):
    h = np.zeros((M, M), np.float32)
    focos = [(.5 + rng.normal() * .06, .46 + rng.normal() * .07, rng.normal() * .25) for _ in range(rng.integers(2, 5))]
    for _ in range(150):                                  # hebras finas que salen de unos pocos focos
        fx, fy, fa = focos[rng.integers(len(focos))]
        a = fa + rng.normal() * .6
        x, y = fx + rng.normal() * .035, fy + rng.normal() * .035
        r, largo, f = rng.uniform(.0013, .0042), rng.uniform(.1, .42), rng.uniform(60, 160)
        n = int(largo / .002)
        for k in range(n):
            u = k / n
            a += rng.normal() * .035
            x += np.sin(a) * .002
            y += np.cos(a) * .002
            g = r * (1 - .5 * u) * (1 + (.2 + .9 * u) * np.sin(k * .002 * f + r * 9e3))    # se estrangula antes de partirse
            if g > .0011:
                bola(h, x, y, g)
    for _ in range(9000):                                # gotas: pocas grandes, muchas menudas, en abanico desde los focos
        fx, fy, fa = focos[rng.integers(len(focos))]
        a, d = fa + rng.normal() * .75, rng.gamma(1.7, .1)
        if rng.random() < .3:
            a += np.pi
            d *= .5
        bola(h, fx + np.sin(a) * d, fy + np.cos(a) * d, .0011 + .0065 * rng.random() ** 7)
    # el corazón es agua blanca de verdad: un recorte de la foto de hilos, roto por los bordes
    k = hilos.shape[0]
    ox, oy = rng.integers(0, k, 2)
    foto = np.roll(hilos, (oy, ox), (0, 1))[:M, :M]
    fina = np.roll(np.tile(hilos[::3, ::3], (3, 3)), (ox // 3, oy // 3), (0, 1))[:M, :M]     # lo mismo, tres veces más menudo
    foto = np.clip(foto * .45 + (fina - .32) * .95, 0, 1)
    r = zoom(rng.normal(size=(8, 8)), M // 8, order=3) + .6 * zoom(rng.normal(size=(24, 24)), M / 24, order=3)[:M, :M]
    j, i = np.mgrid[0:M, 0:M] / M
    lejos = np.min([np.hypot((i - x) / .15, (j - y) / .19) for x, y, _ in focos], 0)
    tela = np.clip(foto * 1.3 - .16 - np.clip(lejos - .1 + r * .4, 0, 9) * .6, 0, 1)
    dens = np.clip(np.maximum(np.where(h > 0, .34 + h * 45, 0), tela), 0, 1)
    dens = np.clip(dens / np.percentile(dens[dens > .1], 96), 0, 1) ** .75
    dens *= np.clip((.49 - np.hypot(i - .5, j - .5)) * 14, 0, 1)
    al = gaussian_filter(h, .8) * M * 1.2 + gaussian_filter(tela, 1.6) * 9
    gy, gx = np.gradient(al)
    q = 1 / np.sqrt(gx * gx + gy * gy + 1)
    out = np.stack([dens, .5 - gx * q * .5, .5 - gy * q * .5], -1)
    return out.reshape(N, S, N, S, 3).mean((1, 3))


def main():
    hilos = np.asarray(Image.open(sys.argv[1]))[..., 0] / 255.
    hoja = np.zeros((N * 4, N * 4, 3))
    for k in range(16):
        hoja[k // 4 * N:(k // 4 + 1) * N, k % 4 * N:(k % 4 + 1) * N] = trozo(np.random.default_rng(100 + k), hilos)
    Image.fromarray((np.clip(hoja, 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[2], quality=90, method=6)


if __name__ == '__main__':
    main()
