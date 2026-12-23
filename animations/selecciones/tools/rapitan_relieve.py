"""Relieve, luz de luna y luces de Jaca vistas desde el fuerte de Rapitán. Uso: python rapitan_relieve.py /carpeta   (con los datos de rapitan_datos.sh)
Salen assets/rapitan.bin (alturas en polares, edificios, farolas, árboles y suelo del fuerte), rapitan-noche.webp (color ya iluminado por la luna, en polares), rapitan-calle.webp (luz de las farolas en planta) y rapitan-suelo.webp (color del suelo del fuerte).
Relieve MDT05/25/200 y foto PNOA: CC BY 4.0 scne.es. Edificios y calles: © colaboradores de OpenStreetMap (ODbL), a través de Overture Maps.
Metros reales desde O (UTM 30N); X = este, Z = sur, Y = altura menos 1100."""
import sys, json, struct, gzip, pathlib, math
import numpy as np, tifffile, shapely, mapbox_earcut as earcut, pyarrow.parquet as pq
from PIL import Image
from scipy.ndimage import gaussian_filter as gauss, map_coordinates as mc, distance_transform_edt as edt
from pyproj import Transformer
Image.MAX_IMAGE_PIXELS = None; D = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets'; R = np.random.default_rng(7)
OE, ON, OY = 702146., 4718118., 1100.
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from rapitan_fuerte import suelo as suelo_fuerte, CAJA
cab = (OUT / 'rapitan-cielo.bin').read_bytes(); Lc = json.loads(cab[4:4 + struct.unpack('<I', cab[:4])[0]])['luna'][:3]; LUNA = np.array(Lc)
class Mapa:
    def __init__(s, f, e0, n0, paso, suave): s.a = gauss(tifffile.imread(D / f).astype(np.float32), suave); s.e, s.n, s.p = e0, n0, paso
    def __call__(s, x, z): return mc(s.a, [((s.n - (ON - z)) / s.p - .5).ravel(), ((OE + x - s.e) / s.p - .5).ravel()], order=1, mode='nearest').reshape(np.shape(x))
M5, M25, M200 = Mapa('m5.tif', 698000, 4722000, 5, 1.1), Mapa('m25.tif', 684000, 4736000, 25, .6), Mapa('m200.tif', 640000, 4780000, 200, .3)
def alto(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); k = lambda a, b, d: np.clip((b - np.maximum(np.abs(x - a[0]), np.abs(z - a[1]))) / d, 0, 1)
    h = M200(x, z); w = k((-146., -118.), 17500, 1500); h = h * (1 - w) + M25(x, z) * w; w = np.clip(np.minimum(np.minimum(x + 4100, 3800 - x), np.minimum(z + 3800, 6000 - z)) / 300, 0, 1); return h * (1 - w) + M5(x, z) * w - OY
# ── fotos aéreas: 1 m, 4 m y 20 m ──
F = [(np.asarray(Image.open(D / f).convert('RGB')), e, n, p) for f, e, n, p in (('c1.jpg', 700130, 4720130, 1), ('c2.jpg', 694130, 4722130, 4), ('c3.jpg', 672130, 4738130, 20))]
F += [(np.asarray(Image.fromarray(F[0][0]).resize((500, 500), Image.BOX)), 700130, 4720130, 8), (np.asarray(Image.fromarray(F[1][0]).resize((800, 800), Image.BOX)), 694130, 4722130, 20)]
def foto(x, z):
    r = np.hypot(x, z); o = np.zeros(x.shape + (3,), np.float32); lleno = np.zeros(x.shape, bool)
    for i, (mn, mx) in ((0, (0, 1100)), (1, (1100, 4500)), (4, (4500, 11000)), (2, (0, 1e9))):
        im, e, n, p = F[i]; u, v = ((OE + x - e) / p).astype(int), ((n - (ON - z)) / p).astype(int); m = ~lleno & (r >= mn) & (r < mx) & (u >= 0) & (v >= 0) & (u < im.shape[1]) & (v < im.shape[0]); o[m] = im[v[m], u[m]]; lleno |= m
    o[~lleno] = (92, 98, 74); return (o / 255) ** 2.2
def arbolado(c): l = c @ np.array([.21, .72, .07], np.float32); return np.clip((.085 - l) / .05, 0, 1) * np.clip((c[..., 1] / np.maximum(c[..., 0], 1e-3) - .98) / .12, 0, 1)

# ── polares alrededor de O: rumbo de cuadrícula AZ0…AZ1 y distancia en logaritmo ──
AZ0, AZ1, R0, R1, NA, NR = 48., 262., 40., 75000., 1500, 360
pol = lambda na, nr: np.meshgrid(np.radians(np.linspace(AZ0, AZ1, na)), R0 * (R1 / R0) ** np.linspace(0, 1, nr))
a, r = pol(NA, NR); x, z = r * np.sin(a), -r * np.cos(a); y = alto(x, z)
bos = gauss(arbolado(foto(x, z)), .7); y += bos * (4 + 5 * R.random(y.shape)) * np.clip((r - 500) / 400, 0, 1) * np.clip((14000 - r) / 6000, .0, 1)
cae = lambda r: r * r * .87 / 2 / 6371000                       # curvatura menos refracción
y -= cae(r); hq = np.clip((y + 1200) * 16, 0, 65535).astype(np.uint16)
ang = np.degrees(np.arctan2(y - 1.5, r)); hor = ang.max(0); rum = np.linspace(AZ0, AZ1, NA)
print('horizonte (rumbo de cuadrícula → altura):', {int(q): round(float(hor[np.argmin(abs(rum - q))]), 1) for q in range(60, 262, 15)})

# ── farolas y resplandor de la calle ──
T = Transformer.from_crs(4326, 25830, always_xy=True); loc = lambda g: shapely.transform(shapely.from_wkb(g), lambda p: np.stack([(q := T.transform(p[:, 0], p[:, 1]))[0] - OE, ON - q[1]], 1))
ed = [(loc(q['geometry']), q) for q in pq.read_table(D / 'theme=buildings_type=building.parquet').to_pylist()]; ed = [(g, q) for g, q in ed if g.geom_type == 'Polygon' and g.area > 12]; cen = np.array([g.centroid.coords[0] for g, _ in ed]); from scipy.spatial import cKDTree; arb = cKDTree(cen)
FA = []
for q in pq.read_table(D / 'theme=transportation_type=segment.parquet').to_pylist():
    if q['subtype'] != 'road' or q['class'] in ('track', 'path', 'cycleway', 'steps', 'motorway'): continue
    g = loc(q['geometry']); n = max(1, round(g.length / 27)); lado = 1
    for i in range(n):
        p = np.array(g.interpolate((i + .5) / n, normalized=True).coords[0]); s = np.array(g.interpolate(min(1, (i + .6) / n), normalized=True).coords[0]) - p; s /= max(1e-6, np.hypot(*s)); lado = -lado; p = p + np.array([-s[1], s[0]]) * 3.5 * lado
        if len(arb.query_ball_point(p, 55)) >= (3 if q['class'] != 'trunk' else 4) and np.hypot(*p) > 500: FA.append((*p, 0 if R.random() < .72 else 1, .7 + .6 * R.random()))
CIU = next(g for g, q in ed if (q['names'] or {}).get('primary') == 'Fuerte de La Ciudadela'); CAT = next(g for g, q in ed if (q['names'] or {}).get('primary') == 'Catedral de Jaca')
F_ = np.array(FA); juntas = cKDTree(F_[:, :2]); fuera = set()
for i, j in sorted(juntas.query_pairs(13)): fuera.add(j) if i not in fuera else None
F_ = np.array([q for i, q in enumerate(FA) if i not in fuera]); print(len(F_), 'farolas')
P0, PN = (-4200., 300.), (1500, 1250); G = np.zeros((PN[1], PN[0], 2), np.float32); gx, gz = ((F_[:, 0] - P0[0]) / 4).astype(int), ((F_[:, 1] - P0[1]) / 4).astype(int); ok = (gx >= 0) & (gz >= 0) & (gx < PN[0]) & (gz < PN[1]); np.add.at(G, (gz[ok], gx[ok], F_[ok, 2].astype(int)), F_[ok, 3])
mon = np.zeros((PN[1], PN[0]), np.float32); yy, xx = np.mgrid[0:PN[1], 0:PN[0]]; pts = shapely.points(xx.ravel() * 4 + P0[0], yy.ravel() * 4 + P0[1])
for g, k in ((CIU, 1.), (CAT, .8)):
    b = g.convex_hull.buffer(26); sel = np.flatnonzero((abs(xx.ravel() * 4 + P0[0] - b.centroid.x) < 260) & (abs(yy.ravel() * 4 + P0[1] - b.centroid.y) < 260)); mon.ravel()[sel] = k * np.clip(1 - shapely.distance(pts[sel], g) / 24, 0, 1) ** 2
G = np.stack([gauss(G[..., i], 1.6) * 16 + gauss(G[..., i], 6) * 14 for i in (0, 1)], -1); COL = np.array([[1., .60, .26], [.95, .88, .74]]); calle = G @ COL.astype(np.float32) + mon[..., None] * np.array([1.5, .95, .42], np.float32) * 1.6
def farola(x, z): u, v = (x - P0[0]) / 4, (z - P0[1]) / 4; return np.stack([mc(calle[..., i], [v, u], order=1, mode='constant') for i in range(3)], -1)

# ── color de noche ──
TA, TR = 4096, 1024; a, r = pol(TA, TR); x, z = r * np.sin(a), -r * np.cos(a); h = alto(x, z)
c = foto(x, z); bo = arbolado(c); h2 = h + bo * 7 * np.clip((14000 - r) / 6000, 0, 1); e = np.maximum(4., r * .008); nx = (alto(x - e, z) - alto(x + e, z)) / 2 / e; nz = (alto(x, z - e) - alto(x, z + e)) / 2 / e; n = np.stack([nx, np.ones_like(nx), nz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
sombra = np.ones_like(h); lh = LUNA[[0, 2]] / math.hypot(*LUNA[[0, 2]]); tg = LUNA[1] / math.hypot(*LUNA[[0, 2]])      # sombra de los montes
for d in np.geomspace(25, 6500, 34): sombra = np.minimum(sombra, np.clip(.5 + (h + 5 + d * tg - alto(x + lh[0] * d, z + lh[1] * d)) / (d * .018 + 3), 0, 1))
l = c @ np.array([.21, .72, .07], np.float32); alb = np.clip(c * .78, .012, .5); alb = np.where((bo > .4)[..., None], alb * (.8 - .5 * np.clip((800 - r) / 300, 0, 1))[..., None] + .006, alb)
cos = np.clip(n @ LUNA, 0, 1); cos = cos * (1 - bo * .35) + bo * .10; cielo = .13 * (.55 + .45 * n[..., 1])
luz = (cos * sombra)[..., None] * np.array([1., .97, .90]) * 1.0 + cielo[..., None] * np.array([.62, .80, 1.25]); col = alb * luz
print('luz media %.4f · máximo %.3f' % (float((alb * luz).mean()), float(col.max()))); Image.fromarray((np.clip(col / .8, 0, 1) ** .5 * 255 + .5).astype(np.uint8)).save(OUT / 'rapitan-noche.webp', quality=88, method=6)

# luz de las farolas en planta (4 m por punto): la usan el suelo, las fachadas y el resplandor sobre el pueblo
print('calle: máximo %.2f, percentil 99 %.2f' % (calle.max(), np.percentile(calle, 99))); Image.fromarray((np.clip(calle / 4, 0, 1) ** .5 * 255 + .5).astype(np.uint8)).save(OUT / 'rapitan-calle.webp', quality=85, method=6)

# ── edificios ──
V, I = [], []
for g, q in ed:
    if not 450 < np.hypot(*g.centroid.coords[0]) < 6500 or g.centroid.y < -1000: continue
    g0 = g; g = g.simplify(.6); p = np.array(g.exterior.coords)[:-1]
    if len(p) < 3: continue
    if shapely.Polygon(p).exterior.is_ccw: p = p[::-1]
    niv = q['num_floors'] or 0; hh = q['height'] or (niv * 3 + 1.5 if niv else 0) or (6.5 if g.area < 260 else 9 if q['class'] != 'industrial' else 8) + R.uniform(-1, 3) * (g.area > 90); hh = 17 if (q['names'] or {}).get('primary') == 'Catedral de Jaca' else hh
    b = float(alto(*g.centroid.coords[0])) - float(cae(np.hypot(*g.centroid.coords[0]))); o, m = len(V), len(p); az = int(R.integers(0, 255)); mo = 255 if (q['names'] or {}).get('primary') == 'Catedral de Jaca' else 254 if g0 is CIU else 0; hh = 8. if g0 is CIU else hh
    lz = farola(np.array([g.centroid.x]), np.array([g.centroid.y]))[0]; kl = int(np.clip(lz.mean() * 110, 0, 255))
    for y0, t in ((b - 2, 0), (b + hh, 1)): V += [(X, y0, Z, min(255, int(hh * 8)) * t, az, kl, mo) for X, Z in p]
    for i in range(m): j = (i + 1) % m; I += [o + i, o + j, o + m + j, o + i, o + m + j, o + m + i]
    t = earcut.triangulate_float64(p, np.array([m], np.uint32)); I += [o + m + int(k) for k in t]
def torre(cx, cz, w, h0, h1):      # campanario de la catedral
    b = float(alto(cx, cz)); o = len(V); P = [(-w, -w), (w, -w), (w, w), (-w, w)]
    for y0, t in ((b + h0, 0), (b + h1, 1)): V.extend([(cx + u, y0, cz + v, int(8 * (h1 - h0)) * t, 90, 255, 255) for u, v in P])
    for i in range(4): j = (i + 1) % 4; I.extend([o + i, o + j, o + 4 + j, o + i, o + 4 + j, o + 4 + i])
    I.extend([o + 4, o + 5, o + 6, o + 4, o + 6, o + 7])
torre(CAT.centroid.x - 32, CAT.centroid.y - 4, 6.5, 0, 26)
V = np.array(V); I = np.array(I, np.uint32); print(len(V), 'vértices de edificios', len(I) // 3, 'triángulos')
fy = alto(F_[:, 0], F_[:, 1]) - cae(np.hypot(F_[:, 0], F_[:, 1])) + 7
# árboles sueltos cerca del fuerte: donde la foto tiene copa, uno cada 4 m o así
gx, gz = np.meshgrid(np.arange(-700, 700, 3.6), np.arange(-140, 700, 3.6)); gx = gx + R.uniform(-1.6, 1.6, gx.shape); gz = gz + R.uniform(-1.6, 1.6, gz.shape); rr = np.hypot(gx, gz); az = np.degrees(np.arctan2(gx, -gz)) % 360
ma = gauss(arbolado(foto(gx, gz)), .6); si = (ma > .42) & (rr < 700) & (((az > AZ0) & (az < AZ1)) | (rr < 150)) & (R.random(gx.shape) < np.clip(1.25 - rr / 900, .4, 1)) & ~((gx > -84) & (gx < 70) & (gz > -24) & (gz < 46)); ax, azz = gx[si], gz[si]; ay = alto(ax, azz) - cae(np.hypot(ax, azz)); print(len(ax), 'árboles')
AR = np.stack([(ax + 800) * 20, (ay + 700) * 50, (azz + 800) * 20, R.random(len(ax)) * 65535], 1).round().astype(np.uint16)
# color del suelo del fuerte: la foto de 12,5 cm, sin sus sombras ni su sol
f1 = Image.open(D / 'fz.jpg').convert('RGB'); E_ = 4; W_, H_ = int(CAJA[2] - CAJA[0]) * E_, int(CAJA[3] - CAJA[1]) * E_; gx, gz = np.meshgrid(CAJA[0] + (np.arange(W_) + .5) / E_, CAJA[1] + (np.arange(H_) + .5) / E_); s1 = foto(gx, gz); f1 = (np.asarray(f1.resize((1000, 600), Image.BOX), np.float32) / 255) ** 2.2; u, v = ((gx + 147) * 4).astype(int), ((gz + 71) * 4).astype(int); m = (u >= 0) & (v >= 0) & (u < 1000) & (v < 600); s1[m] = f1[v[m], u[m]]
l = s1.mean(-1, keepdims=True); q = np.clip((l - .035) / .05, 0, 1); q = gauss(q, (1.2, 1.2, 0)); s1 = s1 * q + np.array([.17, .165, .10], np.float32) * (1 - q); Image.fromarray((np.clip(s1, 0, 1) ** .45 * 255).astype(np.uint8)).save(OUT / 'rapitan-suelo.webp', quality=80, method=6)
S = suelo_fuerte(alto)
blob = bytearray(); J = {'pol': [AZ0, AZ1, R0, R1, NA, NR], 'caja': CAJA, 'calle': [P0[0], P0[1], P0[0] + PN[0] * 4, P0[1] + PN[1] * 4], 'luna': Lc}
def pon(k, arr, delta=False):
    arr = np.ascontiguousarray(arr); w = arr.dtype.itemsize
    if delta: q = arr.astype(np.int64); q = np.diff(q, axis=0, prepend=np.zeros_like(q[:1])); arr = (q & ((1 << 8 * w) - 1)).astype(arr.dtype)
    b = np.frombuffer(arr.tobytes(), np.uint8).reshape(-1, w).T.tobytes(); J[k] = [len(blob), arr.size, w, int(arr.shape[1]) if delta and arr.ndim > 1 else 0, int(delta)]; blob.extend(b)
pon('h', hq, True); pon('eq', np.round((V[:, :3] + [8000, 700, 2000]) * [4, 20, 6]).astype(np.uint16), True); pon('ec', V[:, 3:].astype(np.uint8)); pon('ei', I.reshape(-1, 1), True)
pon('fa', np.round(np.stack([F_[:, 0] + 8000, fy + 700, F_[:, 1] + 2000], 1) * [4, 20, 6]).astype(np.uint16)); pon('fc', np.stack([F_[:, 2] * 255, F_[:, 3] * 180], 1).astype(np.uint8)); pon('ar', AR, False); pon('s', np.round((np.clip(S, -60, 70) + 60) * 500).astype(np.uint16), True)
js = json.dumps(J).encode(); js += b' ' * (-len(js) % 4); f = OUT / 'rapitan.bin'; f.write_bytes(gzip.compress(struct.pack('<I', len(js)) + js + bytes(blob), 9)); print(f, f.stat().st_size // 1024, 'KB', (OUT / 'rapitan-noche.webp').stat().st_size // 1024, 'KB')
