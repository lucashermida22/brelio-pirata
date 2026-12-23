#!/usr/bin/env python3
"""Las 16 texturas de la zona, a 1024: color y (normal x, normal y, altura).   python3 texturas.py CARPETA_POLYHAVEN SALIDA
Fotos de Poly Haven (CC0); teja, papel, celosía, bermellón, farolillo y bronce salen de aquí."""
import sys, os, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from malla import CAPAS
T, O = sys.argv[1], sys.argv[2]; os.makedirs(O, exist_ok=True); n = 1024; r = np.random.default_rng(4)
def lee(q, m, modo='RGB'): return np.asarray(Image.open(f'{T}/{q}_{m}.jpg').convert(modo).resize((n, n), Image.LANCZOS)).astype(np.float32) / 255
def lum(c): return c @ np.array([.3, .59, .11], np.float32)
def fbm(e, s): a = np.random.default_rng(s).normal(size=(n, n)); a = gaussian_filter(a, e, mode='wrap'); return (a / a.std()).astype(np.float32)
def norm(h, k): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx / l * .5 + .5, gy / l * .5 + .5], 2)
def foto(q, tinte=(1, 1, 1), sat=1., gana=1.):
    c = lee(q, 'Diffuse'); g = lum(c)[..., None]; c = np.clip((g + (c - g) * sat) * np.array(tinte) * gana, 0, 1); return c, np.dstack([lee(q, 'nor_gl')[..., :2], lee(q, 'Displacement', 'L')])
S = {}
S['madera'] = foto('dark_wooden_planks', (1, .90, .80), .7, 1.2); S['tabla'] = foto('weathered_brown_planks', sat=.75, gana=1.2); S['yeso'] = foto('plastered_wall_04', (1.12, 1.04, .92), 1., 1.15); S['muro'] = foto('japanese_stone_wall', (1, .98, .94), .8, .85); S['adoquin'] = foto('mossy_cobblestone', (.95, .97, 1), .6, .82); S['cerezo'] = foto('sakura_bark', sat=.7, gana=.75); S['pino'] = foto('pine_bark', sat=.8); S['suelo'] = foto('forest_leaves_02', (.8, .95, .8), .6, .7); S['roca'] = foto('marble_cliff_02', (.9, .98, 1.08), .3, .95)
# yeso: chorretones y desconchado
c, h = S['yeso']; ch = gaussian_filter(r.normal(size=(n, n)), (90, 3), mode='wrap'); ch /= ch.std(); m = np.clip(ch * .5 + fbm(40, 2) * .4 - .2, 0, 1)[..., None]; S['yeso'] = (c * (1 - m * np.array([.28, .33, .42])), h)
# bermellón gastado: laca sobre madera, que salta en las juntas
c, h = foto('weathered_brown_planks'); g = lum(c); g = (g - g.mean()) / g.std(); sal = np.clip((fbm(5, 7) * .5 + fbm(28, 8) * .6 - g * .7 - 1.05) * 2.2, 0, 1)[..., None]; roj = np.array([.60, .115, .05]) * (1 + .10 * fbm(60, 9) + .05 * g)[..., None]; S['bermellon'] = (np.clip(roj * (1 - sal) + c * .75 * sal, 0, 1), np.dstack([(h[..., :2] - .5) * .45 + .5, h[..., 2]]))
# losa: granito picado con liquen
g = fbm(1.1, 11) * .035 + fbm(5, 12) * .025 + fbm(50, 13) * .05; c = np.array([.44, .43, .41]) * (1 + g)[..., None]; li = np.clip(fbm(14, 14) * .7 + fbm(4, 15) * .5 - 1.5, 0, 1)[..., None]; mu = np.clip(fbm(60, 16) * .6 + fbm(9, 17) * .4 - .9, 0, 1)[..., None]; c = c * (1 - li * .5) + np.array([.56, .57, .5]) * li * .5; c = c * (1 - mu * .7) + np.array([.17, .21, .09]) * mu * .7; al = fbm(1.4, 11) * .06 + fbm(7, 18) * .14 + .5; S['losa'] = (c, np.dstack([norm(al, 5.), al]))
# teja kawara: 8 canales por 7 hiladas en 2,2 m
y, x = np.mgrid[0:n, 0:n] / n; u = x * 8; f = u - np.floor(u); hil = y * 7; p = hil - np.floor(hil); ro = np.clip(1 - ((f - .5) / .24) ** 2, 0, 1) ** .5; pan = ((f if False else np.abs(f - .5)) - .24).clip(0) / .26; al = np.where(ro > 0, .38 + .62 * ro, .30 - .22 * pan) + .16 * p * (1 - .3 * (ro > 0)); al = gaussian_filter(al, 1.2, mode='wrap'); idt = np.random.default_rng(6).random((7, 16)); q = idt[(hil.astype(int)) % 7, (np.floor(u * 2 + .5).astype(int)) % 16]
c = np.array([.20, .215, .235]) * (.72 + .55 * q + .10 * fbm(3, 20) + .12 * fbm(30, 21))[..., None]; ju = np.clip((.10 - p) / .1, 0, 1) * .55 + np.clip(.12 - al, 0, 1) * 3; c = c * (1 - np.clip(ju, 0, .8))[..., None]; mu = np.clip(fbm(26, 22) * .7 + fbm(5, 23) * .4 - .8 + (.25 - al), 0, 1)[..., None]; c = c * (1 - mu * .75) + np.array([.15, .18, .07]) * mu * .75; S['teja'] = (c, np.dstack([norm(al, 9.), al]))
# papel (shōji) y celosía: medio panel de ancho .9, alto 1,8
def panel(lis, fx, fy, bor, oscuro):
    pa = 1 + .05 * fbm(3, 30) + .06 * fbm(60, 31); fib = gaussian_filter(r.normal(size=(n, n)), (1, 9), mode='wrap'); pa += .05 * fib / fib.std(); d = np.zeros((n, n), bool); a = lambda t, k, w: np.abs((t * k + .5) % 1 - .5) < w * k / 2
    d |= a(x, fx, lis) | a(y, fy, lis * .6); d |= (x < bor) | (x > 1 - bor) | (y < bor * .6) | (y > 1 - bor * .6); h = gaussian_filter(d.astype(np.float32), 1.3); ma = lum(np.roll(S['madera'][0], 200, 0)); c = np.where(d[..., None], np.array([.16, .10, .065]) * (.6 + 1.6 * ma)[..., None], np.array([.86, .80, .66]) * pa[..., None] * oscuro); return np.clip(c, 0, 1), np.dstack([norm(h, 3.), h * .5 + .3])
S['papel'] = panel(.016, 4, 5, .045, 1.); S['celosia'] = panel(.030, 9, 3, .04, .85)
# farolillo: costillas de bambú y un emblema propio (un balón con tres olas)
c = np.array([.93, .84, .66]) * (1 + .05 * fbm(3, 40))[..., None]; k = y * 14; co = np.clip(1 - np.abs(k - np.round(k)) / .13, 0, 1); im = Image.new('L', (n, n)); d = ImageDraw.Draw(im)
for cx in (256, 768): d.ellipse((cx - 118, 390, cx + 118, 626), outline=255, width=22); [d.arc((cx - 100 + 55 * q - 45, 480, cx - 100 + 55 * q + 45, 570), 180, 360, fill=255, width=17) for q in range(1, 4)]; d.ellipse((cx - 24, 420, cx + 24, 468), fill=255)
em = np.asarray(im, np.float32)[..., None] / 255; c = c * (1 - co * .35)[..., None]; c = c * (1 - em * .92) + np.array([.10, .02, .015]) * em * .92; b = (y < .05) | (y > .95); c[b] = [.05, .035, .03]; al = np.sin(np.pi * (k - np.floor(k))) * .8; S['farol'] = (c, np.dstack([norm(al, 7.), al]))
ve = np.clip(fbm(20, 50) * .6 + fbm(4, 51) * .4, 0, 1)[..., None]; c = np.array([.20, .15, .09]) * (1 + .12 * fbm(9, 52))[..., None]; c = c * (1 - ve * .7) + np.array([.16, .27, .23]) * ve * .7; al = fbm(3, 53) * .08 + .5; S['bronce'] = (np.clip(c, 0, 1), np.dstack([norm(al, 3.), al]))
f8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
hoja = lambda k: Image.fromarray(np.concatenate([np.concatenate([f8(S[CAPAS[i * 4 + j]][k]) for j in range(4)], 1) for i in range(4)], 0))
hoja(0).save(f'{O}/japon-c.webp', quality=80, method=4); hoja(1).save(f'{O}/japon-n.webp', quality=84, method=4); hoja(0).resize((1024, 1024)).save('/tmp/j/atlas.jpg'); print({f: os.path.getsize(f'{O}/{f}') for f in os.listdir(O)}, {k: S[k][0].mean((0, 1)).round(2).tolist() for k in CAPAS})
