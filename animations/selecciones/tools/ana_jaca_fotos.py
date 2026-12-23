"""Texturas de Jaca y lista de árboles a partir de la foto aérea. Uso: python ana_jaca_fotos.py /datos /assets
La foto trae las sombras de su hora (sol a 100°, de mañana): se aclaran aquí y jaca.js echa las suyas con el sol en ese mismo rumbo, más bajo, así las tapan."""
import sys, json, numpy as np, pyarrow.parquet as pq, shapely
from PIL import Image; from scipy import ndimage as nd; from pyproj import Transformer
D, A = sys.argv[1:3]; Image.MAX_IMAGE_PIXELS = None
CORE = (700690, 4715740, 768); MID = (699500, 4714700, 3000)      # esquina suroeste y lado, en UTM 30N
o = Image.new('RGB', (8000, 8000))
for i in range(2):
    for j in range(2): o.paste(Image.open(f'{D}/o_{i}_{j}.jpg'), (i * 4000, (1 - j) * 4000))
x, y = (CORE[0] - 700600) * 4, (4716600 - CORE[1] - CORE[2]) * 4; core = o.crop((x, y, x + 3072, y + 3072))

def aclara(im, r):
    a = np.asarray(im).astype(np.float32) / 255; l = a ** 2.2; Y = l @ np.array([.2126, .7152, .0722], np.float32)
    azul = l[..., 2] / np.maximum(l[..., 0], 1e-3); m = np.clip((azul - 1.05) / .7, 0, 1) * np.clip((.085 - Y) / .05, 0, 1); m = nd.gaussian_filter(m, r)[..., None]
    out = l * (1 + m * (np.array([4.4, 2.9, 1.9], np.float32) - 1)); return Image.fromarray((np.clip(out, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8))
aclara(core, 1.2).save(f'{A}/ana-jaca-centro.webp', quality=int(sys.argv[3]) if len(sys.argv) > 3 else 56, method=6)
mid = Image.open(f'{D}/mid.jpg'); aclara(mid.resize((2048, 2048), Image.LANCZOS), .8).save(f'{A}/ana-jaca-pueblo.webp', quality=46, method=6)
Image.open(f'{D}/far.jpg').resize((2048, 2048), Image.LANCZOS).save(f'{A}/ana-jaca-valle.webp', quality=40, method=6)

# árboles: copas oscuras y verdes en la foto de 75 cm; centro = máximo de la distancia al borde
m = np.asarray(mid).astype(np.float32); r, g, b = nd.gaussian_filter(m, (1, 1, 0)).transpose(2, 0, 1); Y = .3 * r + .59 * g + .11 * b
verde = (2 * g - r - b) > 9; copa = verde & (Y < 98) & (g > b * 1.02); copa = nd.binary_opening(copa, iterations=1); copa = nd.binary_closing(copa, iterations=1)
G = Transformer.from_crs(4326, 25830, always_xy=True); utm = lambda q: shapely.transform(q, lambda a: np.c_[G.transform(a[:, 0], a[:, 1])])
B = [utm(shapely.from_wkb(w)) for w in pq.read_table(f'{D}/theme=buildings_type=building.parquet', columns=['geometry'])['geometry'].to_pylist()]
from PIL import ImageDraw
k = Image.new('L', (4000, 4000)); d = ImageDraw.Draw(k); px = lambda c: [((x - MID[0]) / .75, (MID[1] + 3000 - y) / .75) for x, y in c]
for q in B:
    for p in shapely.get_parts(q): d.polygon(px(p.exterior.coords), fill=255)
copa &= ~(np.asarray(k) > 0)
dist = nd.distance_transform_edt(copa); s = nd.gaussian_filter(dist, 1.1) + np.random.default_rng(3).random(dist.shape) * .02
pico = (s == nd.maximum_filter(s, size=9)) & (dist > 1.3); yy, xx = np.nonzero(pico); R = np.clip(dist[yy, xx] * .75 * 1.12 + .5, 1.6, 6.2)
L = [(MID[0] + (x + .5) * .75, MID[1] + 3000 - (y + .5) * .75, r, float(Y[y, x])) for x, y, r in zip(xx, yy, R)]
# más los que OpenStreetMap tiene anotados y la foto no ha dado
from scipy.spatial import cKDTree
P = cKDTree(np.array(L)[:, :2]); t = pq.read_table(f'{D}/theme=base_type=land.parquet').to_pylist(); n = 0
for q in t:
    if q['class'] == 'tree':
        c = utm(shapely.from_wkb(q['geometry']))
        if c.geom_type == 'Point' and P.query((c.x, c.y))[0] > 3.5 and MID[0] < c.x < MID[0] + 3000 and MID[1] < c.y < MID[1] + 3000: L.append((c.x, c.y, 2.3, 80.)); n += 1
json.dump([[round(v, 2) for v in q] for q in L], open(f'{D}/arboles.json', 'w')); print(len(L), 'árboles,', n, 'de OSM')
v = np.asarray(mid).copy(); v[copa] = v[copa] // 2 + np.array([120, 0, 0], np.uint8); Image.fromarray(v[1000:2500, 1300:2800]).save(f'{D}/copas.jpg')
