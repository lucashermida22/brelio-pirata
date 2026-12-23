#!/usr/bin/env python3
"""¿Se parece a una foto? Mide luz, color y, sobre todo, si el detalle es parejo en toda la imagen.
  python3 mide_foto.py captura.jpg [...]      necesita numpy, scipy y pillow. Junto a cada una deja captura-detalle.jpg
Azul: sin detalle (plástico, borroso). Verde: como una foto. Rojo: ruido de más. El cielo y la niebla pueden ser azules; roca, plantas y piel, no.
Los márgenes salen de tres panorámicas de barrancos de Poly Haven (xanderklinge, monbachtal_riverbank, neurathen_rock_castle) reveladas con el mismo revelado que el motor."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter
FOTO = dict(p1=(8, 16), p50=(65, 95), negro=(0, .04), sat=(.33, .52), bajo=(.18, .24), medio=(.25, .38), alto=(.43, .55))
def mide(f):
    im = np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255; g = im @ np.array([.2126, .7152, .0722], np.float32); l = np.log2(g ** 2.2 + 1e-4)
    d = uniform_filter(np.abs(l - (np.roll(l, 1, 0) + np.roll(l, -1, 0) + np.roll(l, 1, 1) + np.roll(l, -1, 1)) / 4), 33); s = (im.max(2) - im.min(2)) / np.maximum(im.max(2), 1e-3); q = np.percentile(d, [10, 50, 90])
    return im, d, dict(p1=np.percentile(g, 1) * 255, p50=np.median(g) * 255, negro=(g < 12 / 255).mean(), sat=np.median(s), bajo=q[0], medio=q[1], alto=q[2])
if __name__ == '__main__':
    for f in sys.argv[1:]:
        im, d, m = mide(f); print(f.split('/')[-1]); nombre = dict(p1='sombras (1 %)', p50='tono medio', negro='parte casi negra', sat='saturación', bajo='detalle, zonas pobres', medio='detalle, mediana', alto='detalle, zonas ricas')
        for k, v in m.items(): a, b = FOTO[k]; print(f'  {nombre[k]:24}{v:8.3f}   foto {a} a {b}{"" if a <= v <= b else "   <- fuera"}')
        x = np.clip(np.log2(np.maximum(d, 1e-3) / .3) / 2.5, -1, 1)[..., None]; az, ve, ro = np.array([.1, .25, 1]), np.array([.15, .8, .2]), np.array([1, .15, .1]); c = np.where(x < 0, ve + (az - ve) * -x, ve + (ro - ve) * x); g = im.mean(2, keepdims=True)
        Image.fromarray((np.clip(c * (.25 + g), 0, 1) * 255).astype(np.uint8)).save(f.rsplit('.', 1)[0] + '-detalle.jpg', quality=88)
