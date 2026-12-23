"""Del vuelo láser del IGN (LiDAR PNOA 2023, 3.ª cobertura, CC BY 4.0 scne.es) a dos mallas de 0,5 m: superficie limpia y suelo.
Uso: python ana_jaca_relieve.py /datos  (con los .laz 700-4717 y 701-4717 dentro). Deja relieve.npz: x 700600–701900, y 4716000–4717000."""
import sys, glob, numpy as np, laspy; from scipy import ndimage as nd
D = sys.argv[1]; X0, Y1, W, H = 700600, 4717000, 2600, 2000
P = []
for f in glob.glob(f'{D}/*.laz'):
    l = laspy.read(f); P.append(np.c_[np.asarray(l.x), np.asarray(l.y), np.asarray(l.z), np.asarray(l.classification)])
P = np.concatenate(P); P = P[(P[:, 0] >= X0) & (P[:, 0] < X0 + W / 2) & (P[:, 3] != 7)]
f = ((Y1 - P[:, 1]) * 2).astype(int).clip(0, H - 1) * W + ((P[:, 0] - X0) * 2).astype(int).clip(0, W - 1)
def llena(a): return a[tuple(nd.distance_transform_edt(np.isnan(a), return_distances=False, return_indices=True))]
def maxi(m):
    a = np.full(H * W, -1e9); np.maximum.at(a, f[m], P[m, 2]); a[a < 0] = np.nan; return a.reshape(H, W)
sup = llena(maxi(np.isin(P[:, 3], (1, 2, 6, 12, 17)))); arb = maxi(np.isin(P[:, 3], (4, 5)))
g = P[:, 3] == 2; c = np.bincount(f[g], minlength=H * W); suelo = llena(np.where(c > 0, np.bincount(f[g], P[g, 2], H * W) / np.maximum(c, 1), np.nan).reshape(H, W))
copas = np.where(np.isnan(arb), 0, arb - suelo).clip(0, 40)

# filtro de planos: cada píxel se queda con la ventana de 2,5 m (de 9 posibles) que mejor encaja en un plano; limpia el ruido sin redondear cumbreras ni bordes
def planos(z, r=2):
    n = 2 * r + 1; y, x = np.mgrid[0:z.shape[0], 0:z.shape[1]].astype(np.float64); m = z.mean(); z = z - m; b = lambda a: nd.uniform_filter(a, n, mode='nearest')
    k = np.arange(-r, r + 1.); sxx = (k * k).mean(); mz = b(z); gx = nd.correlate1d(nd.uniform_filter1d(z, n, axis=0), k / n, axis=1) / sxx; gy = nd.correlate1d(nd.uniform_filter1d(z, n, axis=1), k / n, axis=0) / sxx
    res = np.maximum(b(z * z) - mz * mz - (gx * gx + gy * gy) * sxx, 0); best = np.full(z.shape, 1e9); out = z.copy()
    for dy in (-r, 0, r):
        for dx in (-r, 0, r):
            s = lambda a: nd.shift(a, (-dy, -dx), order=0, mode='nearest'); e = s(res) + 1e-5 * (abs(dx) + abs(dy)); v = s(mz) - dx * s(gx) - dy * s(gy); q = e < best; best[q] = e[q]; out[q] = v[q]
    return out + m
lim = nd.median_filter(sup, 3)
for _ in range(4): lim = planos(lim)
np.savez_compressed(f'{D}/relieve.npz', lim=lim.astype('f4'), sup=sup.astype('f4'), suelo=nd.median_filter(suelo, 3).astype('f4'), copas=copas.astype('f4'))
print('listo', lim.shape, float(lim.min()), float(lim.max()))
