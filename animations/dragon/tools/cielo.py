#!/usr/bin/env python3
"""Cuece el cielo y la sierra del fondo.
  python3 cielo.py evening_road_01_puresky_4k.exr CARPETA_VALLE SALIDA       (cielo de Poly Haven, CC0; la sierra se genera aquí)
cielo.webp: 4096 x 1024, u = atan2(z, x)/2pi + .5, v = 1 - elevación/90 grados; color lineal = (rgb)^2 * 6, con el sol girado y subido a donde lo tiene el valle.
sierra.webp: 4096 x 640, de 105 a 265 grados de atan2(z, x) y de -4 a 21 de elevación vistos desde la cámara; color lineal = (rgb)^2 * 4 y recorte."""
import sys, json, os, numpy as np, OpenImageIO as oi
from numba import njit, prange
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from PIL import Image
EXR, VAL, OUT = sys.argv[1:4]; sol = np.array(json.load(open(f'{VAL}/valle.json'))['sol']['dir']); az, el = np.arctan2(sol[2], sol[0]), np.arcsin(sol[1])
# ---- cielo ----
A = np.nan_to_num(oi.ImageBuf(EXR).get_pixels(oi.FLOAT))[..., :3]; h, w = A.shape[:2]; L = A @ [.2126, .7152, .0722]; q = gaussian_filter(L[:h // 2], 4); i, j = np.unravel_index(q.argmax(), q.shape); e0 = np.pi / 2 - (i + .5) / h * np.pi; a0 = (j + .5) / w * 2 * np.pi - np.pi; print('sol de la foto', np.degrees([e0, a0]).round(1))
W, H = 4096, 1024; a = (np.arange(W) + .5) / W * 2 * np.pi - np.pi; e = np.pi / 2 * (1 - (np.arange(H) + .5) / H); a, e = np.meshgrid(a, e); da = np.angle(np.exp(1j * (a - az))); k = .35 + .65 * np.exp(-(da / 1.1) ** 2); es = np.where(e < el, e * e0 / el, e0 + (e - el) * (np.pi / 2 - e0) / (np.pi / 2 - el)); es = es * k + e * (1 - k); y = (np.pi / 2 - np.maximum(es, .004)) / np.pi * h - .5; x = (da + a0 + np.pi) / (2 * np.pi) * w - .5
C = np.stack([map_coordinates(A[..., c], [np.maximum(y, 0), x], order=1, mode='grid-wrap') for c in range(3)], -1); lejos = np.abs(da) > 1.; C *= .74 / np.median((C @ [.2126, .7152, .0722])[lejos]); l = (C @ [.2126, .7152, .0722])[..., None]; C = l + (C - l) * 1.12; C = l ** .18 * C / .74 ** .18 * [1.03, 1., .97]
C += np.array([.30, .22, .13]) * np.exp(-e / .16)[..., None] * (.4 + .6 * np.cos(da / 2) ** 2)[..., None]      # aire cargado y tibio pegado al horizonte
Image.fromarray(np.uint8(np.sqrt(np.clip(C / 6, 0, 1)) * 255 + .5)).save(f'{OUT}/cielo.webp', quality=84, method=5)
# ---- sierra ----
AZ = float(az); N = 3072; LADO = 21000.; X0 = -LADO + 900.; Z0 = -LADO * .52; cel = LADO / N; OJO = np.array([-6., 68., -352.])
@njit(fastmath=True)
def gr(i, j, s): n = (i * 374761393 + j * 668265263 + s * 1440662683) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff) / 16777216. * 6.2831853
@njit(fastmath=True)
def per(x, y, s):
    i, j = int(np.floor(x)), int(np.floor(y)); u, v = x - i, y - j; r = 0.; fu = u * u * u * (u * (u * 6 - 15) + 10); fv = v * v * v * (v * (v * 6 - 15) + 10)
    for a in range(2):
        for b in range(2): t = gr(i + a, j + b, s); r += (np.cos(t) * (u - a) + np.sin(t) * (v - b)) * (fu if a else 1 - fu) * (fv if b else 1 - fv)
    return r * 1.5
@njit(parallel=True, fastmath=True)
def monte():
    H = np.empty((N, N), np.float32)
    for i in prange(N):
        for j in range(N):
            x = X0 + (j + .5) * cel; z = Z0 + (i + .5) * cel; xx = x + 420 * per(x / 1500, z / 1500, 3); zz = z + 420 * per(x / 1500, z / 1500, 4); s = 0.; a = 1.; f = 1 / 3100.; w = 1.; g = 0.
            for o in range(10):       # crestas: cada escala solo muerde donde ya hay cresta
                n = 1 - abs(per(xx * f, zz * f, 10 + o)); n = n * n * w; s += a * n; w = min(1., n * 1.75); a *= .5; f *= 2.03
            d = np.hypot(x + 40, z - 100); t = min(max((d - 1200) / 4600, 0.), 1.); t = t * t * (3 - 2 * t); b = min(max((d - 900) / 2600, 0.), 1.); al = np.arctan2(z + 352, x + 6) - AZ; al = np.arctan2(np.sin(al), np.cos(al)); H[i, j] = 6 + 60 * b * (.5 + per(x / 700, z / 700, 7)) + t * max(s - .55, 0.) * (760 + 620 * np.exp(-(al / .75) ** 2))      # más altas hacia el sol: asoman por el collado
    return H
@njit(parallel=True, fastmath=True)
def luces(H, sx, sy, sz):          # 1 al sol
    S = np.empty((N, N), np.float32); m = max(abs(sx), abs(sz)); dx, dz, dy = sx / m, sz / m, sy / m * cel
    for i in prange(N):
        for j in range(N):
            h0 = H[i, j] + 3; x = float(j); z = float(i); v = 1.; k = 1.
            for _ in range(700):
                p = k; x += dx * p; z += dz * p; h0 += dy * p; a, b = int(z), int(x)
                if a < 0 or b < 0 or a >= N - 1 or b >= N - 1 or h0 > 3000: break
                d = h0 - H[a, b]
                if d < 0: v = 0.; break
                v = min(v, d / 14.); k = min(k * 1.03, 6.)
            S[i, j] = v
    return S
@njit(parallel=True, fastmath=True)
def mira(H, C, W, HH, a0, a1, e0, e1, ox, oy, oz):   # columna a columna, de cerca a lejos, sin volver a pintar lo tapado
    R = np.zeros((HH, W, 4), np.float32)
    for c in prange(W):
        a = a0 + (c + .5) / W * (a1 - a0); ca, sa = np.cos(a), np.sin(a); top = HH; d = 780.
        while d < 19000 and top > 0:
            x = (ox + ca * d - X0) / cel - .5; z = (oz + sa * d - Z0) / cel - .5; i, j = int(z), int(x)
            if i < 0 or j < 0 or i >= N - 1 or j >= N - 1: d += 6; continue
            u, v = x - j, z - i; h = (H[i, j] * (1 - u) + H[i, j + 1] * u) * (1 - v) + (H[i + 1, j] * (1 - u) + H[i + 1, j + 1] * u) * v; y = int((e1 - np.arctan2(h - oy, d)) / (e1 - e0) * HH)
            if y < top:
                for q in range(3):
                    k = (C[i, j, q] * (1 - u) + C[i, j + 1, q] * u) * (1 - v) + (C[i + 1, j, q] * (1 - u) + C[i + 1, j + 1, q] * u) * v
                    for r in range(max(y, 0), top): R[r, c, q] = k
                f = d
                for r in range(max(y, 0), top): R[r, c, 3] = f
                top = max(y, 0)
            d += max(2.2, d * .0011)
    return R
H_ = monte(); S_ = gaussian_filter(luces(H_, *sol), .7); gz, gx = np.gradient(H_, cel); n = np.stack([-gx, np.ones_like(gx), -gz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); cu = np.hypot(gx, gz); print('sierra', H_.max().round())
rr = np.random.default_rng(5); mo = lambda g: (lambda q: q / q.std())(gaussian_filter(rr.standard_normal((N, N)), g)); m1, m2, m3 = mo(1.), mo(5.), mo(26.); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))[..., None]
roca = np.array([.115, .105, .095]) * (1 + .18 * m1 + .14 * m2)[..., None]; hier = np.array([.062, .072, .026]) * (1 + .18 * m2 + .15 * m3)[..., None]; bos = np.array([.016, .026, .011]) * (1 + .35 * m1)[..., None]; nie = np.array([.78, .80, .84])
c = hier + (roca - hier) * sm(.62, 1.0, cu + .10 * m2); c = c + (bos - c) * sm(.15, .75, m3 * .5 + m2 * .28 + .55) * sm(400, 250, H_ + 45 * m2) * (1 - sm(.85, 1.25, cu)); c = c + (nie - c) * sm(560, 740, H_ + 60 * m2 + 200 * n[..., 2] * -.4) * (1 - sm(.75, 1.15, cu + .1 * m1))
cie = np.array([.50, .66, .95]) * (.55 + .45 * n[..., 1:2]) + np.array([.16, .13, .09]); C2 = c * (cie + np.array([10., 7., 4.2]) * np.clip(n @ sol, 0, 1)[..., None] * S_[..., None])
SW, SH, SS = 4096, 640, 2; R = mira(H_, C2.astype(np.float32), SW * SS, SH * SS, *np.radians([105., 265., -4., 21.]), *OJO); a = np.radians(105 + 160 * (np.arange(SW * SS) + .5) / (SW * SS)); mu = np.clip(np.cos(a) * sol[0] + np.sin(a) * sol[2], 0, 1)[None, :, None]; d = R[..., 3:]
# aire entre medias: azul lejos del sol, dorado hacia él
aire = np.array([.40, .50, .64]) * .82 + np.array([1.25, .86, .46]) * mu ** 3 * 1.1; ex = np.exp(-d * np.array([.95, 1.15, 1.45]) / 9500.); col = R[..., :3] * ex + aire * (1 - ex); al = (d > 0).astype(np.float32); P = np.concatenate([col * al, al], -1).reshape(SH, SS, SW, SS, 4).mean((1, 3)); al = P[..., 3:]; col = P[..., :3] / np.maximum(al, 1e-3)
from scipy.ndimage import distance_transform_edt as edt
ij = edt(al[..., 0] < .02, return_distances=False, return_indices=True); col = col[ij[0], ij[1]]; Image.fromarray(np.uint8(np.concatenate([np.sqrt(np.clip(col / 4, 0, 1)), al], -1) * 255 + .5), 'RGBA').save(f'{OUT}/sierra.webp', quality=84, method=5, exact=True)
print([os.path.getsize(f'{OUT}/{x}.webp') >> 10 for x in ('cielo', 'sierra')], 'KB')
