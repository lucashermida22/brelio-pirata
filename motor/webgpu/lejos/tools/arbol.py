"""Árbol de trozos: para cada trozo de 32×32 cuadros, cuánto se equivoca y entre qué alturas está. Con eso el motor elige el detalle de cada parte.
   python3 arbol.py <lugar> <carpeta> <salida>"""
import sys, json, numpy as np
from baja import LUGARES
q, de, a = sys.argv[1:4]; L = LUGARES[q]; H = [np.load(f'{de}/final{i}.npy').astype('f4') for i in range(3)]; M = [m for m, _ in L['niveles']]; n = 3072
# la altura es una sola función: el nivel fino manda en su cuadrado y se funde con el siguiente en el borde
def junta(f, g):      # g, cuatro veces más gruesa; f ocupa su cuarto central
    c = g[n // 2 - n // 8 - 1:n // 2 + n // 8 + 1, n // 2 - n // 8 - 1:n // 2 + n // 8 + 1]; y = (np.arange(n) + .5) / 4 - .5 + 1; i = np.floor(y).astype(int); k = (y - i).astype('f4')
    r = c[i] * (1 - k[:, None]) + c[i + 1] * k[:, None]; r = r[:, i] * (1 - k) + r[:, i + 1] * k; e = np.minimum(np.arange(n) + .5, n - np.arange(n) - .5) / n; b = np.clip(np.minimum(e[:, None], e) / .06, 0, 1); b = b * b * (3 - 2 * b); return (f * b + r * (1 - b)).astype('f4')
U = [None, junta(H[1], H[2]), H[2]]; U[0] = junta(H[0], U[1]); np.save(f'{de}/uno0.npy', U[0]); np.save(f'{de}/uno1.npy', U[1])
from scipy.ndimage import maximum_filter
sale = []; tam = []; ant = None
for l in range(10):      # cuadro de 4·2^l metros
    d = min(l // 2, 2); s = 1 << (l - 2 * d); u = U[d]; N = n // (32 * s); err = np.zeros((N, N), 'f4')
    if s > 1 or d > 0:
        if d and s == 1:      # frente al nivel más fino, en el centro
            f = U[d - 1]; x = f.reshape(n // 4, 4, n // 4, 4); e = np.maximum(x.max((1, 3)) - x.mean((1, 3)), x.mean((1, 3)) - x.min((1, 3))); g = np.zeros((n, n), 'f4'); g[n * 3 // 8:n * 5 // 8, n * 3 // 8:n * 5 // 8] = e; err = g.reshape(N, 32, N, 32).max((1, 3))
        else:
            c = u[::s, ::s]; c2 = np.pad(c, ((0, 1), (0, 1)), 'edge'); k = (np.arange(n) % s / s).astype('f4'); i = np.arange(n) // s; r = c2[i] * (1 - k[:, None]) + c2[i + 1] * k[:, None]; r = r[:, i] * (1 - k) + r[:, i + 1] * k; err = np.abs(r - u).reshape(N, 32 * s, N, 32 * s).max((1, 3))
    if ant is not None:      # nunca menos que lo que falla dentro
        if ant.shape[0] == N * 2: err = np.maximum(err, ant.reshape(N, 2, N, 2).max((1, 3)))
        else: z = np.zeros((N, N), 'f4'); o = N // 2 - ant.shape[0] // 4; w = ant.shape[0] // 2; z[o:o + w, o:o + w] = ant.reshape(w, 2, w, 2).max((1, 3)); err = np.maximum(err, z)
    ant = err; b = u.reshape(N, 32 * s, N, 32 * s); sale.append(np.stack([np.ceil(np.clip(err, 0, 6000) * 10), b.min((1, 3)) + 1000, b.max((1, 3)) + 1001], -1).astype('<u2').tobytes()); tam.append(N)
open(f'{a}/arbol.bin', 'wb').write(b''.join(sale)); json.dump({'epsg': L['epsg'], 'centro': [L['E'], L['N']], 'niveles': [json.load(open(f'{de}/nivel{i}.json')) for i in range(3)], 'trozos': tam}, open(f'{a}/lugar.json', 'w')); print(tam, sum(map(len, sale)))
