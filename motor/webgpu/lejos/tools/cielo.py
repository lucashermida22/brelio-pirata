"""Cielo de verdad: una foto de 360° con todo el rango de luz (Poly Haven, CC0), a un webp con la luz en logaritmo y el sol aparte.
   python3 cielo.py <nombre en polyhaven> <salida sin extensión>
El sol se quita de la foto y se mide: su fuerza y color, comparados con el cielo, salen de la propia foto."""
import sys, os, json, math, urllib.request, numpy as np, cv2
n, sal = sys.argv[1:3]; f = f'/tmp/{n}_4k.hdr'
if not os.path.exists(f): urllib.request.urlretrieve(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{n}_4k.hdr', f)
a = cv2.imread(f, -1)[..., ::-1].astype('f4'); h, w = a.shape[:2]; y, x = np.unravel_index(cv2.GaussianBlur(a.sum(-1), (0, 0), 4).argmax(), (h, w))
az = ((x + .5) / w - .5) * 2 * math.pi; po = (y + .5) / h * math.pi; S = np.array([math.cos(az) * math.sin(po), math.cos(po), math.sin(az) * math.sin(po)])
A = ((np.arange(w) + .5) / w - .5) * 2 * np.pi; P = (np.arange(h) + .5) / h * np.pi; D = np.stack([np.cos(A)[None] * np.sin(P)[:, None], np.broadcast_to(np.cos(P)[:, None], (h, w)), np.sin(A)[None] * np.sin(P)[:, None]], -1); ang = np.degrees(np.arccos(np.clip(D @ S, -1, 1))); om = np.sin(P)[:, None] * (np.pi / h) * (2 * np.pi / w)
R = 4.; an = a[(ang > R) & (ang < R + 1.2)]; bg = np.median(an, 0); m = ang < R; E = ((np.maximum(a - bg, 0) * om[..., None])[m]).sum(0)      # irradiancia del sol, de frente
b = a.copy(); k = np.clip((ang - R) / 1.5, 0, 1)[..., None]; b = b * k + np.minimum(b, bg * 1.3) * (1 - k)
v = (a[: h // 2] * np.cos(P)[: h // 2, None, None] * om[: h // 2, ..., None]); r = (v.sum((0, 1)) - E * S[1])      # luz del cielo en un llano
lum = lambda c: float(np.dot(c, [.2126, .7152, .0722])); esc = 10. / (lum(E) / math.pi); b *= esc; esol = E / math.pi * esc
# justo bajo el horizonte, lo mismo que justo encima
hz = h // 2; b[hz - 6:] = cv2.GaussianBlur(b[hz - 14:hz - 6].mean(0, keepdims=True), (0, 0), 20)[0][None] if False else b[hz - 14:hz - 6].mean(0, keepdims=True)
LO, HI = -4.5, 5.5; q = (np.log2(np.maximum(b, 1e-6)) - LO) / (HI - LO) * 255; q = np.uint8(np.clip(q + np.random.default_rng(1).random(q.shape) - .5 + .5, 0, 255))
from PIL import Image
Image.fromarray(q).save(sal + '.webp', quality=95, method=5); json.dump(dict(origen=n, sol=[round(float(t), 5) for t in S], esol=[round(float(t), 3) for t in esol], lo=LO, hi=HI, llano=[round(float(t), 3) for t in r / math.pi * esc]), open(sal + '.json', 'w'))
print(n, 'sol a', round(90 - math.degrees(po), 1), 'esol', esol.round(2), 'cielo en llano', (r / math.pi * esc).round(2), 'horizonte', b[hz - 3, ::512].round(2).tolist()[:4], os.path.getsize(sal + '.webp') // 1000, 'KB')
