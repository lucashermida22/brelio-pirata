"""Pelo del rey y crin del caballo: peina mechones hebra a hebra y los imprime en assets/ana-jinete-pelo.webp (gris = tono y hondura de cada hebra, alfa = cobertura).
Ocho columnas. Arriba (v 0 a .70), mechones largos: 0-1 tupidos, 2-4 medios, 5-6 ralos, 7 pelos sueltos. Abajo (v .70 a 1), barba: 0-3 tupidos, 4-5 medios, 6-7 ralos.
La raíz queda en v = 0 y .70. uso: python ana_pelo.py carpeta_de_salida"""
import sys
import numpy as np
from numba import njit
from PIL import Image
from scipy.ndimage import gaussian_filter

@njit(cache=True)
def trazo(tono, alfa, X, G, T, y0, xa, xb):        # una hebra: centro y medio ancho por fila, de atrás adelante
    for i in range(len(X)):
        g = G[i]
        if g <= .02: continue
        h = max(g, .5); f = min(1., g / .5); a, b = int(np.floor(X[i] - h - .5)), int(np.ceil(X[i] + h + .5))
        for x in range(max(a, xa), min(b + 1, xb)):
            k = min(max(h + .5 - abs(x + .5 - X[i]), 0.), 1.) * f
            if k > 0: y = y0 + i; tono[y, x] = tono[y, x] * (1 - k) + T[i] * k; alfa[y, x] = 1 - (1 - alfa[y, x]) * (1 - k)

def mechon(rng, tono, alfa, x0, x1, y0, y1, n, puntas, ancho, junta, onda, suelto, gr, corto):
    """n hebras que nacen repartidas y se juntan en unas pocas puntas; cada punta ondea a su aire y unas cuantas hebras se escapan"""
    w, h = x1 - x0, y1 - y0; t = (np.arange(h) + .5) / h; cen = np.sort(rng.uniform(-.75, .75, puntas)) * ancho; fa, fr, am = rng.uniform(0, 6.28, puntas), rng.uniform(.8, 1.5, puntas), rng.uniform(.5, 1., puntas) * onda; fin = rng.uniform(.80, 1., puntas); prof = rng.uniform(0, 1, puntas)
    R = np.clip(rng.normal(0, .52, n), -1, 1) * ancho; K = np.array([np.argmin(abs(cen - r + rng.normal(0, .10))) for r in R]); z = np.clip(.55 * rng.random(n) + .45 * prof[K], 0, 1)
    for q in np.argsort(z):
        k = K[q]; lib = rng.random() < suelto; ju = np.clip(t * 1.25, 0, 1) ** 1.2 * junta * (rng.uniform(.0, .5) if lib else rng.uniform(.78, 1.)); eje = cen[k] * (1 - .25 * t) + am[k] * np.sin(6.283 * fr[k] * t + fa[k]) * t ** .7
        x = R[q] * (1 - ju) + eje * ju + (rng.normal(0, .05) * t if not lib else rng.normal(0, .22) * t ** 1.5) + am[k] * .25 * np.sin(6.283 * rng.uniform(1.5, 3.) * t + rng.uniform(0, 6.28)) * t * (1.6 if lib else .5)
        L = (fin[k] if not lib else 1.) * (1 - corto * rng.random() ** 2.2); L = min(L, .995); a0 = rng.uniform(0, .02); g = gr * rng.uniform(.7, 1.2) * np.clip((L - t) / .45, 0, 1) ** .55 * (t > a0)
        T = np.clip(rng.normal(.58, .13), .2, 1.) * (.50 + .50 * z[q]) * (1 + .07 * np.sin(6.283 * rng.uniform(.7, 2.) * t + rng.uniform(0, 6.28)))
        lim = np.clip(abs(x) - .93, 0, None); x = np.sign(x) * (abs(x) - lim); g = g * (lim < .02)
        trazo(tono, alfa, (x * .5 + .5) * w + x0, g, T, y0, x0 + 2, x1 - 2)

def atlas(out, S=4, lado=1024):
    rng = np.random.default_rng(23); W = lado * S; c = W // 8; hs = int(W * .70) // S * S; tono, alfa = np.zeros((W, W)), np.zeros((W, W))
    largos = [(330, 5, .92, .74, .10, .05, .42), (330, 4, .90, .80, .13, .05, .40), (170, 3, .72, .92, .17, .08, .45), (150, 3, .66, .94, .20, .09, .45), (160, 4, .80, .90, .15, .10, .50), (60, 3, .72, .85, .24, .25, .55), (52, 2, .60, .85, .26, .30, .55), (14, 3, .80, .30, .30, .90, .60)]
    cortos = [(150, 5, .90, .72, .10, .06, .50), (150, 4, .88, .80, .13, .06, .50), (130, 4, .84, .82, .16, .08, .50), (130, 3, .80, .86, .15, .08, .50), (70, 3, .76, .85, .18, .12, .55), (64, 3, .72, .85, .20, .14, .55), (28, 3, .80, .60, .22, .30, .60), (16, 3, .84, .40, .24, .60, .60)]
    for i in range(8):
        for (n, p, an, ju, on, su, co), y0, y1, gr in ((largos[i], 0, hs, .62), (cortos[i], hs, W, .80)): mechon(rng, tono, alfa, c * i, c * (i + 1), y0 + (y0 > 0) * 2 * S, y1 - 2 * S, n, p, an, ju, on, su, gr * S, co)
    dn = lambda a: a.reshape(lado, S, lado, S).mean((1, 3)); a, v = dn(alfa), dn(tono * alfa)      # reducido con el alfa ya multiplicado; fuera de las hebras se extiende el tono vecino
    v = v / np.maximum(a, 1e-3); num, den = gaussian_filter(v * a, 5), gaussian_filter(a, 5); v = np.where(a > .05, v, num / np.maximum(den, 1e-4)); v = np.where(den > 1e-3, v, .4)
    q = lambda b: Image.fromarray((b * 255).clip(0, 255).astype(np.uint8)); V = q(v); Image.merge('RGBA', (V, V, V, q(a))).save(f'{out}/ana-jinete-pelo.webp', quality=70, alpha_quality=80, method=6)

if __name__ == '__main__': atlas(sys.argv[1])
