#!/usr/bin/env python3
"""Prepara el amanecer real del plano del morro.

  python3 amanecer.py kiara_2_sunrise_2k.hdr ../assets/amanecer.bin

La foto es «Kiara 2 Sunrise», de Poly Haven (CC0): https://polyhaven.com/a/kiara_2_sunrise
Gira la foto para que el sol caiga en RUMBO, le quita el disco (el sol lo pone el motor) y la guarda en RGBE por planos, con gzip.
Escribe por pantalla los nueve coeficientes de la luz difusa (AMANECER, en morro.wgsl.js) y hacia dónde queda el sol.
"""
import gzip, sys
import numpy as np

RUMBO = np.arctan2(.26, 1.)      # azimut del sol en el plano
MEDIA, TOPE = .42, 60.           # luz media que llega de alrededor y lo más que brilla un punto


def lee(f):
    b = open(f, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); s = b[i:j].split(); h, w = int(s[1]), int(s[3]); p = j + 1; o = np.zeros((h, 4, w), np.uint8); a = np.frombuffer(b, np.uint8)
    for y in range(h):
        p += 4
        for c in range(4):
            x, r = 0, o[y, c]
            while x < w:
                n = b[p]
                if n > 128: n -= 128; r[x:x + n] = b[p + 1]; p += 2
                else: r[x:x + n] = a[p + 1:p + 1 + n]; p += 1 + n
                x += n
    o = o.transpose(0, 2, 1); return o[..., :3].astype(np.float32) * np.exp2(o[..., 3:].astype(np.float32) - 136)


def armonicos(d):
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    return np.stack([.282095 + 0 * x, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)], -1)


im = lee(sys.argv[1]); h, w, _ = im.shape
lum = im @ np.array([.2126, .7152, .0722], np.float32); y, x = np.unravel_index(lum.argmax(), lum.shape); print('sol en', x, y, 'brilla', lum.max(), 'mediana', np.median(lum))
im = np.roll(im, int(round((RUMBO / (2 * np.pi) + .5) * w)) - x, 1); el = np.pi / 2 - (y + .5) / h * np.pi; print('altura del sol', np.degrees(el), 'dirección', [round(float(q), 4) for q in (np.cos(el) * np.cos(RUMBO), np.sin(el), np.cos(el) * np.sin(RUMBO))])
u, t = (np.arange(w) + .5) / w * 2 * np.pi - np.pi, (np.arange(h) + .5) / h * np.pi; A, T = np.meshgrid(u, t); d = np.stack([np.sin(T) * np.cos(A), np.cos(T), np.sin(T) * np.sin(A)], -1); da = (2 * np.pi / w) * (np.pi / h) * np.sin(T)
im = im * (MEDIA / ((im.clip(0, np.percentile(im, 99.9)).mean(-1) * da).sum() / (4 * np.pi))); im = np.minimum(im, TOPE)
c = np.einsum('hwk,hwc,hw->kc', armonicos(d), np.minimum(im, 12.), da) * np.array([1] + [2 / 3] * 3 + [1 / 4] * 5)[:, None]
print('const AMANECER = array<vec3f, 9>(' + ', '.join('vec3f(%.4f, %.4f, %.4f)' % tuple(q) for q in c) + ');')
m = np.maximum(im.max(-1), 1e-6); e = np.ceil(np.log2(m)); r = np.concatenate([(im / np.exp2(e)[..., None] * 255).round().clip(0, 255), e[..., None] + 128], -1).astype(np.uint8)
r = np.diff(r, axis=1, prepend=np.zeros((h, 1, 4), np.uint8)); open(sys.argv[2], 'wb').write(gzip.compress(np.array([w, h], '<u4').tobytes() + r.transpose(2, 0, 1).tobytes(), 9, mtime=0))
