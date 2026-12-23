"""Hebras y espuma de agua de verdad para la cortina: una textura que se repite, sacada de una foto de dominio público.
Uso: python3 agua_espuma.py foto.jpg agua-espuma.webp
Foto: «Gfp-georgia-high-falls-state-park-streams-of-water.jpg», Wikimedia Commons, dominio público (1920 px de ancho)."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, rotate

foto = np.asarray(Image.open(sys.argv[1]).convert('L')).astype(np.float32) / 255
r = rotate(foto, -58, order=3)      # el agua, puesta de pie
y, x = np.mgrid[:r.shape[0], :r.shape[1]]; roca = (x > 1284) & (x < 1412) & (y < 1262)      # una roca seca en medio: se tapa con agua de al lado
m = np.clip(G(roca.astype(np.float32), 7) * 3 - .6, 0, 1); r = (r * (1 - m) + np.roll(r, 330, 1) * m)[790:1790, 725:1565]
r = np.log(r.clip(.02, 1)); r = r - G(r, (150, 45)); r = r / np.sqrt(G(r * r, (150, 60)) + .01)      # fuera la luz y los chorros grandes: solo hebras y grano
az = np.random.default_rng(3)


def cose(a, n):   # junta el principio con el final por un corte roto, no por un fundido
    k = a.shape[0] - n; m = np.linspace(0, 1, k)[:, None]
    c = G(az.standard_normal((k, a.shape[1])), (3, 5)); c = c / c.std() * .16
    w = np.clip((m + c - .5) * 14 + .5, 0, 1); w[0], w[-1] = 0, 1
    return np.vstack([a[n:] * (1 - w) + a[:k] * w, a[k:n]])


r = cose(r, 860); r = cose(r.T, 700).T
r = np.asarray(Image.fromarray(r).resize((1024, 1024), Image.LANCZOS))
r = (r - r.mean()) / r.std()
Image.fromarray(((.5 + .2 * r).clip(0, 1) * 255).astype('u1')).save(sys.argv[2], quality=88)
