#!/usr/bin/env python3
"""Luz del monte de «Ana», medida en una fotografía HDR del cielo (Poly Haven, table_mountain_1_puresky, CC0) y rebotada en el relieve de verdad.
~/venv/bin/python animations/selecciones/tools/ana_luz.py [cielo|rebote|todo]      (numpy, scipy, pillow, opencv y numba; el relieve lo hace ana_paisaje.py)
Salidas: assets/ana-cielo.webp (la cúpula), assets/ana-rebote.webp (arriba, luz indirecta que llega a cada punto del monte; abajo, altura de la sombra en el aire) y ana/luz-monte.js (sol, cielo y armónicos)."""
import json, os, sys
import cv2, numpy as np
from numba import njit, prange
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ana_paisaje import AQUI, OUT, TMP, MAPA, SOL_AZ, SOL_EL, baja, bicub, horno, paso

CIELO = 'table_mountain_1_puresky'; LU = np.array([.2126, .7152, .0722], np.float32)
SOL_LUM = 2.32                       # luz del sol en la escena (la de siempre); todo lo demás sale de su proporción con el cielo en la foto
SUELO = np.array([.17, .155, .085])  # albedo medio del prado y el monte bajo, para lo que rebota desde abajo

def foto():
    """HDR con el sol en el centro, sus ángulos y lo que da de sí cada parte, en unidades de la escena"""
    A = cv2.imread(baja(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/8k/{CIELO}_8k.hdr', CIELO + '.hdr'), -1)[..., ::-1].astype(np.float32); h, w = A.shape[:2]
    s = cv2.resize(A, (w // 4, h // 4), interpolation=cv2.INTER_AREA) @ LU; k = np.unravel_index(cv2.GaussianBlur(s, (0, 0), 2).argmax(), s.shape); A = np.roll(A, w // 2 - k[1] * 4 - 2, 1); el0 = 90 - (k[0] + .5) / s.shape[0] * 180
    a = cv2.resize(A, (1024, 512), interpolation=cv2.INTER_AREA); e = np.pi / 2 - (np.arange(512) + .5) / 512 * np.pi; r = ((np.arange(1024) + .5) / 1024 - .5) * 2 * np.pi; R, E_ = np.meshgrid(r, e); dw = np.cos(E_) * (np.pi / 512) * (2 * np.pi / 1024)
    # la foto tiene el sol a el0 y la escena a SOL_EL: se estira la altura para que casen
    E = np.radians(estira(np.degrees(E_), el0, SOL_EL)); az = np.radians(SOL_AZ) + R; D = np.stack([np.sin(az) * np.cos(E), np.sin(E), -np.cos(az) * np.cos(E)], -1); sd = D[(np.abs(E_ - np.radians(el0))).argmin(0)[0], 512]
    disco = (D @ sd) > np.cos(np.radians(3.)); sol = (a * dw[..., None])[disco].sum(0) / np.pi; cor = cv2.GaussianBlur(a, (0, 0), 14); b = np.where(disco[..., None], np.minimum(a, np.percentile(a[(D @ sd) > np.cos(np.radians(6.))], 60, axis=0)), a)
    K = SOL_LUM / (sol @ LU); print(f'sol a {el0:.1f}°, sol {sol * K}, exposición {K:.4f}'); return A * K, b * K, D, dw, E_, sol * K, el0
def estira(e, a, b): return np.where(e < a, e * b / a, b + (e - a) * (90 - b) / (90 - a))
def encoge(e, a, b): return np.where(e < b, e * a / b, a + (e - b) * (90 - a) / (90 - b))
def base(n): x, y, z = n[..., 0], n[..., 1], n[..., 2]; return np.stack([np.full_like(x, .282095), .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)], -1)

def cielo():
    A, b, D, dw, E_, sol, el0 = foto(); h, w = A.shape[:2]; up = E_ > 0; el = np.radians(SOL_EL)
    cen = (b * (dw * np.maximum(D[..., 1], 0))[..., None])[up].sum(0) / np.pi; suelo = SUELO * (sol * np.sin(el) + cen); print('cielo sobre el prado', cen, 'rebote del suelo', suelo)
    rad = np.where(up[..., None], b, suelo); B = base(D); c = np.einsum('ijk,ijl,ij->kl', B, rad, dw); c *= np.array([1] + [2 / 3] * 3 + [1 / 4] * 5)[:, None]     # E(n)/π
    # cúpula: el mismo desarrollo de siempre (u con el centro a 118° del sol)
    TOPE = 3.; a = np.sqrt(np.clip(A[:h * 100 // 180] / TOPE, 0, 1)); W, H = 4096, 1024
    g = (np.arange(W) + .5) / W * 2 - 1; g = np.where(np.abs(g) < .75, g / .75 * 80, np.sign(g) * (80 + (np.abs(g) - .75) / .25 * 100)); x = ((g + 118) / 360 + .5) % 1 * w - .5
    v = (np.arange(H) + .5) / H; e = np.where(v > .25, (1 - v) / .75 * 44 - 4, 90 - v / .25 * 50); y = (90 - encoge(e, el0, SOL_EL)) / 180 * h - .5; yy, xx = np.meshgrid(y, x, indexing='ij')
    a = np.stack([nd.map_coordinates(a[..., c_], [yy, xx], order=1, mode='grid-wrap') for c_ in range(3)], -1); a += (np.random.default_rng(1).random(a.shape) - .5) / 255; p = os.path.join(OUT, 'ana-cielo.webp'); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(p, quality=94, method=6); print('ana-cielo.webp', os.path.getsize(p) // 1024, 'KB')
    f = lambda v: '[' + ', '.join(f'{x:.4f}' for x in v) + ']'
    open(os.path.join(AQUI, '..', 'ana', 'luz-monte.js'), 'w').write(f"""// Lo escribe tools/ana_luz.py: medido en la foto HDR «{CIELO}» de Poly Haven (CC0). SOL: luz directa del sol. TOPE: valor máximo de la cúpula.
// ARM: luz del cielo y del suelo según hacia dónde mira la superficie (nueve armónicos esféricos, ya convolucionados)
export const SOL = {f(sol)}, TOPE = {TOPE}, CENIT = {f(cen)};
export const ARM = [{', '.join(f(k) for k in c)}];
""")

@njit(parallel=True, fastmath=True)
def rebota(Y, NX, NY, NZ, RAD, st, dirs, cie, pasos, sal):
    n = Y.shape[0]; m = sal.shape[0]; q = n // m
    for j in prange(m):
        for i in range(m):
            J = j * q + q // 2; I = i * q + q // 2; y0 = Y[J, I] + 1.5; nx = NX[J, I]; ny = NY[J, I]; nz = NZ[J, I]; r = 0.; g = 0.; b = 0.; o = 0.; ro = ((i * 12.9898 + j * 78.233) * 43.7585) % 1.
            for k in range(dirs.shape[0]):
                dx = dirs[k, 0]; dy = dirs[k, 1]; dz = dirs[k, 2]; c = nx * dx + ny * dy + nz * dz
                if c <= 0.: continue
                o += c; hit = False; t = st * (.9 + .6 * ro)
                for _ in range(pasos):
                    x = I + dx * t / st; z = J + dz * t / st; y = y0 + dy * t
                    if x < 0 or z < 0 or x >= n - 1 or z >= n - 1 or y > 2100.: break
                    a = int(x); d = int(z)
                    if Y[d, a] > y:
                        ca = -(NX[d, a] * dx + NY[d, a] * dy + NZ[d, a] * dz)
                        if ca > 0.: r += RAD[d, a, 0] * c; g += RAD[d, a, 1] * c; b += RAD[d, a, 2] * c
                        hit = True; break
                    t *= 1.13
                if not hit: r += cie[k, 0] * c; g += cie[k, 1] * c; b += cie[k, 2] * c
            sal[j, i, 0] = r / o; sal[j, i, 1] = g / o; sal[j, i, 2] = b / o

def rebote():
    S, hC, X, Z, h, Y, q, st, pad = horno(); x0, z0, L, N = MAPA; Y = Y[:, pad:].astype(np.float32); A, b, D, dw, E_, sol, el0 = foto()
    gz, gx = np.gradient(Y, st); k = 1 / np.sqrt(1 + gx * gx + gz * gz); NX, NY, NZ = [(a * k).astype(np.float32) for a in (-gx, np.ones_like(gx), -gz)]
    vis = np.asarray(Image.open(os.path.join(OUT, 'ana-sol.webp')).convert('L')).astype(np.float32) / 255; vis = vis ** 2
    o = (np.asarray(Image.open(os.path.join(OUT, 'ana-orto.webp')).convert('RGB')).astype(np.float32) / 255) ** 2; l = (o @ LU)[..., None]; o = np.maximum(l + (o - l) * 1.6, .004) * np.array([1.52, 1.34, 1.06]); o = o / (1 + o * 1.05) * .92      # el mismo color que pinta el shader
    nieve = np.asarray(Image.open(os.path.join(OUT, 'ana-capas.webp')).convert('RGB').crop((0, 0, 1024, 1024)).resize((N, N))).astype(np.float32)[..., 2:] / 255; o = o * (1 - paso(.4, .55, nieve)) + .8 * paso(.4, .55, nieve)
    # direcciones repartidas por toda la esfera y color del cielo en cada una (media del trozo que le toca)
    n = 192; i = np.arange(n) + .5; y = 1 - 2 * i / n; f = np.pi * (1 + 5 ** .5) * i; dirs = np.stack([np.sqrt(1 - y * y) * np.cos(f), y, np.sqrt(1 - y * y) * np.sin(f)], -1)
    P, B, W = D.reshape(-1, 3), b.reshape(-1, 3), dw.reshape(-1); up = P[:, 1] > .002; P, B, W = P[up], B[up], W[up]; cie = np.zeros((n, 3))
    for a in range(n): w = np.exp((P @ dirs[a] - 1) * 90) * W; cie[a] = (B * w[:, None]).sum(0) / w.sum()
    cie[dirs[:, 1] < 0] = b[(E_ > 0) & (E_ < .06)].mean(0) * .8       # bajo el horizonte del mapa: la bruma
    E1 = np.einsum('k,kc->c', np.maximum(dirs[:, 1], 0), cie) / np.maximum(dirs[:, 1], 0).sum(); sal = np.zeros((1024, 1024, 3)); amb = np.broadcast_to(E1 * .75, o.shape)
    for v in range(2):               # dos rebotes: el segundo ya ve el monte con la luz del primero
        RAD = (o * (sol * vis[..., None] + amb)).astype(np.float32); rebota(Y, NX, NY, NZ, RAD, st, dirs, cie, 58, sal); amb = np.stack([cv2.resize(sal[..., c].astype(np.float32), (N, N)) for c in range(3)], -1)
    luz = np.stack([nd.gaussian_filter(sal[..., c], .8) for c in range(3)], -1); print('indirecta: media', luz.mean((0, 1)), 'p5', np.percentile(luz, 5, (0, 1)), 'p99', np.percentile(luz, 99, (0, 1)), 'cielo raso', E1)
    # altura hasta la que llega la sombra del relieve en el aire, sobre el suelo, para que la bruma del valle quede a oscuras
    el, az = np.radians(SOL_EL), np.radians(SOL_AZ); D_ = np.array([np.sin(az), np.cos(az) * -1]); yy, xx = np.mgrid[:512, :512] * 4. + 2; Hs = np.full((512, 512), -1e9)
    for t in np.arange(2, 900) * st: Hs = np.maximum(Hs, nd.map_coordinates(Y, [yy + D_[1] * t / st, xx + D_[0] * t / st], order=1, mode='constant', cval=-3000) - t * np.tan(el))
    al = np.clip((np.maximum(Hs, nd.map_coordinates(Y, [yy, xx], order=1) - 150) + 2000) / 4000, 0, 1); al = cv2.resize(nd.gaussian_filter(al, 1.), (1024, 1024), interpolation=cv2.INTER_LINEAR)
    g = np.concatenate([np.sqrt(np.clip(luz / 1.2, 0, 1)), np.repeat(al[..., None], 3, -1)], 0); p = os.path.join(OUT, 'ana-rebote.webp'); Image.fromarray((g * 255 + .5).astype(np.uint8)).save(p, quality=84, method=6); print('ana-rebote.webp', os.path.getsize(p) // 1024, 'KB')

if __name__ == '__main__':
    q = sys.argv[1] if len(sys.argv) > 1 else 'todo'
    if q in ('cielo', 'todo'): cielo()
    if q in ('rebote', 'todo'): rebote()
