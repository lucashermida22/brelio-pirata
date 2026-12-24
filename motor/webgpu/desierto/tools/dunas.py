"""Dunas reales listas para repetirse sin costura.
Entrada: alturas de 1 m medidas con láser (USGS 3DEP, proyecto CO_SanLuisJuanMiguel_2020_D20, Great Sand Dunes, dominio público),
las cuatro hojas x44/x45 y418/y419 bajadas de prd-tnm.s3.amazonaws.com en la carpeta que se pasa.
Salida: ../assets/dunas.bin: 4096 x 4096 puntos de 1,25 m, dos alturas por punto. La duna es la menor de las dos:
barlovento y cara de avalancha se guardan por separado y se cortan en la cresta, que así sale afilada a cualquier distancia.
  python3 dunas.py /carpeta/con/tif
"""
import sys, zlib, time
import numpy as np, tifffile
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor

DE, P, M, N, C0, R0 = sys.argv[1], 5120, 640, 4096, 9080, 5700
t0 = time.time()
def di(*a): print(f'{time.time() - t0:.0f}s', *a, flush=True)

def hoja(n): return tifffile.imread(f'{DE}/{n}.tif')[6:-6, 6:-6]
with ThreadPoolExecutor(4) as p: a, b, c, d = p.map(hoja, ['x44y419', 'x45y419', 'x44y418', 'x45y418'])
H = np.block([[a, b], [c, d]])[R0 - 48:R0 + P + M + 48, C0 - 48:C0 + P + M + 48].astype('f4'); del a, b, c, d

# fuera la cuesta del valle; quedan las dunas
low = nd.zoom(nd.gaussian_filter(H[::16, ::16], 620 / 16, mode='nearest'), 16, order=1); H = (H - low)[48:-48, 48:-48]

# costura: gana la duna más alta y cada lado se hunde hacia su borde, así las crestas no se emborronan
def cose(A):
    k = np.linspace(0, 1, M, dtype='f4')[None]; s = lambda x: x * x * (3 - 2 * x)
    u = A[:, :M] - 70 * (1 - s(np.clip(k * 1.6, 0, 1))); w = A[:, P:P + M] - 70 * s(np.clip(k * 1.6 - .6, 0, 1))
    o = A[:, :P].copy(); o[:, :M] = np.maximum(u, w); return o
H = cose(cose(H).T).T; di('cosida')

g = lambda A, s: nd.gaussian_filter(A, s, mode='wrap', truncate=3)
def pend(A, d=1.):
    return (np.roll(A, -1, 1) - np.roll(A, 1, 1)) / (2 * d), (np.roll(A, -1, 0) - np.roll(A, 1, 0)) / (2 * d)

# el ruido del láser y las matas se alisan; lo que está cerca de una cresta, casi nada
h1 = g(H, 1.); lap = nd.laplace(g(H, 2.), mode='wrap'); cres = g((np.abs(lap) > .05).astype('f4'), 2.)
H = h1 + (g(H, 3.) - h1) * np.clip(1 - cres * 2.2, 0, 1); di('lisa')
# a 1,25 m, dando la vuelta por los bordes
q = np.pad(H, 4, mode='wrap'); x = np.arange(N) * 1.25 + 4
i = np.floor(x).astype(int); f = (x - i).astype('f4'); q = q[:, i] * (1 - f) + q[:, i + 1] * f; H = q[i] * (1 - f[:, None]) + q[i + 1] * f[:, None]
# ninguna cara pasa del ángulo de reposo (33 grados): lo que sobra resbala, como en la avalancha de verdad
T = np.tan(np.radians(33.)) * 1.25
for _ in range(60):
    s = np.zeros_like(H)
    for ax, k, l in ((0, 1, 1.), (1, 1, 1.)):
        e = np.roll(H, -k, ax) - H; m = np.sign(e) * np.maximum(np.abs(e) - T * l, 0) * .24; s += m; s -= np.roll(m, k, ax)
    H += s
di('reposo')

# crestas: dos superficies que se prolongan hasta cortarse
gx, gy = pend(g(H, 1.), 1.25); m = np.hypot(gx, gy); cae = g((m > np.tan(np.radians(25.))).astype('f4'), 1.2) > .5
et, n = nd.label(cae); cae = (np.bincount(et.ravel()) > 90)[et] & cae
lap = nd.laplace(g(H, 1.6), mode='wrap') / 1.25 ** 2
borde = (nd.binary_dilation(cae, iterations=1) & ~nd.binary_erosion(cae, iterations=1)) & (lap < -.012)
def prolonga(sabe, pasos=8):
    V = np.where(sabe, H, 0.).astype('f4'); Gx, Gy = [np.where(sabe, k, 0.).astype('f4') for k in pend(H, 1.25)]; S = sabe.copy()
    for _ in range(pasos):
        n = np.zeros_like(V); v = np.zeros_like(V); ax = np.zeros_like(V); ay = np.zeros_like(V)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    r = lambda A: np.roll(A, (dy, dx), (0, 1)); s = r(S); u, w = r(Gx), r(Gy)
                    n += s; v += s * (r(V) + u * dx * 1.25 + w * dy * 1.25); ax += s * u; ay += s * w
        nu = ~S & (n > 0); k = np.maximum(n, 1); V[nu] = (v / k)[nu]; Gx[nu] = (ax / k)[nu]; Gy[nu] = (ay / k)[nu]; S |= nu
    return np.where(S, V, H)
cerca = nd.binary_dilation(borde, iterations=2)
A = prolonga(~cae & ~cerca); B = prolonga(cae & ~cerca)
w = np.clip(g(nd.binary_dilation(borde, iterations=4).astype('f4'), 1.) * 1.6 - .3, 0, 1)
tope = lambda E: H + np.clip(E - H, -.6, 3.)
A = H + (tope(A) - H) * w; B = H + (tope(B) - H) * w; F = np.minimum(A, B)
di('crestas', float(borde.mean()), 'sube', float((F - H).max()), 'baja', float((F - H).min()))

# paquete: 2 cm por escalón, cada punto se predice con sus vecinos, bytes bajos y altos aparte
lo = float(min(A.min(), B.min())); qa = np.round((A - lo) * 50).astype('i4'); qb = np.clip(np.round((B - A) * 25), -127, 127).astype('i4')
r = qa.copy(); r[:, 1:] -= qa[:, :-1]; r[1:, :] -= r[:-1, :].copy()  # izquierda + arriba - diagonal
z = lambda v: ((v << 1) ^ (v >> 31)).astype('u2')
r = z(r); d = qb.copy(); d[:, 1:] -= qb[:, :-1]; d = z(d).astype('u2')
cab = np.array([N, 1.25, lo, .02, .04], 'f4').tobytes()
plan = [(r & 255).astype('u1'), (r >> 8).astype('u1'), (d & 255).astype('u1'), (d >> 8).astype('u1')]
co = zlib.compressobj(9, zlib.DEFLATED, -15); s = b''.join([co.compress(x.tobytes()) for x in plan] + [co.flush()])
open('../assets/dunas.bin', 'wb').write(cab + s); di('MB', len(s) / 1e6, 'alturas', float(F.min()), float(F.max()))
np.save('/tmp/w/AB.npy', np.stack([A, B], -1).astype('f4'))
