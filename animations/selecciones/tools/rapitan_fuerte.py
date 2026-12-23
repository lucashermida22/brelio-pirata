"""El suelo del fuerte de Rapitán, con el foso y la zanja excavados. Los trazados son los de OpenStreetMap (ODbL), repasados sobre la foto PNOA; las cotas de los muros son estimadas."""
import numpy as np, shapely
from scipy.ndimage import gaussian_filter as gauss
CAJA = [-150., -80., 150., 90.]      # x0, z0, x1, z1 en metros desde O; paso 1 m
CUARTEL = [(-34, 10), (5, 14), (6, 10), (9, 8), (12, 11), (12, 15), (52, 20), (48, 24), (45.2, 23.5), (45.2, 32.4), (13, 34.2), (13, 18.2), (2.9, 16.9), (2.9, 33.2), (-26.3, 24.6), (-26.6, 15), (-32, 14)]
# borde de fuera del foso (contraescarpa) y borde de dentro
FUERA = [(-123, 5), (-24, 29), (-7, 35), (-2, 37), (-1, 40), (1, 43), (4, 45), (10, 45), (13, 42), (14, 39), (20, 38), (131, 33), (136, 31), (137, 26), (120, -7), (133, -20), (134, -25), (132, -32), (128, -37), (118, -41), (43, -54), (42, -58), (36, -66), (18, -74), (8, -75), (-5, -70), (-12, -58), (-87, -59), (-101, -53), (-107, -44), (-107, -30), (-125, -4)]
ZANJA = [(-36, 4.6), (5, 4.6), (7, 2.6), (11, 2.6), (13, 4.8), (56, 11), (56, 24), (47, 27), (44.5, 34), (13, 36), (14, 39), (10, 45), (4, 45), (-1, 40), (0, 35), (-30, 26), (-33, 17), (-38, 12)]
# muro bajo del prado de poniente (este, sur, altura de su coronación): por detrás el suelo llega casi a ras; por delante cae
MURO = np.array([(-76, -6.1, -3.9), (-60, .1, -2.62), (-46, 1.6, -2.38), (-36, 2.4, -1.0)])
def suelo(alto):
    x, z = np.meshgrid(np.arange(CAJA[0], CAJA[2] + 1), np.arange(CAJA[1], CAJA[3] + 1)); h = gauss(alto(x, z), 1.5); p = shapely.points(x.ravel(), z.ravel()); F, Z = shapely.Polygon(FUERA), shapely.Polygon(ZANJA)
    dz = shapely.distance(p, Z).reshape(x.shape); dentro = shapely.contains(Z, p).reshape(x.shape)
    # explanada de arriba, llana, detrás de la zanja; el resto, como en el relieve
    k = np.clip(1 - np.maximum(np.abs(x - 8) - 34, 0) / 14, 0, 1) * np.clip((9 - z) / 3, 0, 1) * np.clip((z + 13) / 8, 0, 1); k = k * k * (3 - 2 * k); h = h * (1 - k) + (-.02 - .012 * (z - 4)) * k
    dB = shapely.distance(p, F.exterior).reshape(x.shape); enF = shapely.contains(F, p).reshape(x.shape); foso = enF & (dB < 7) & (z > 4); h = np.where(foso, h - 6., h); h = np.where(dentro, np.minimum(h, np.where(z < 16, -7., -17.)), h)
    lej = np.clip(np.maximum(x - 58, -80 - x) / 4, 0, 1); h = h * (1 - lej) + gauss(h, 1.6) * lej      # lejos de la cámara no hay muros que tapen los escalones
    for a, b in zip(MURO[:-1], MURO[1:]):
        d = b[:2] - a[:2]; l = np.hypot(*d); t = ((x - a[0]) * d[0] + (z - a[1]) * d[1]) / l ** 2; e = (-(x - a[0]) * d[1] + (z - a[1]) * d[0]) / l; y = a[2] + (b[2] - a[2]) * np.clip(t, 0, 1); en = (t >= 0) & (t <= 1)
        q = np.clip(1 + (e + .4) / 7, 0, 1); q = q * q * (3 - 2 * q); atras = en & (e <= .4); h = np.where(atras, h * (1 - q) + (y - .42 + .012 * e) * q, h); q = np.clip(1 - (e - .4) / 6, 0, 1); q = q * q * (3 - 2 * q); h = np.where(en & (e > .4), h * (1 - q) + np.minimum(h, y - 1.75) * q, h)
    return h.astype(np.float64)
