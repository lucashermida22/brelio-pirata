"""Hornea un cielo real visto desde un sitio y un instante: assets/rapitan-cielo.bin, rapitan-luna.webp y rapitan-via.webp (los usa galletas/rapitan-cielo.js).
Uso: python cielo_real.py --catalogo hygdata_v41.csv --luna moon_1024.jpg --lat G --lon G --alto M --utc AAAA-MM-DDTHH:MM:SS --giro G --via milkyway_2020_4k_gal.exr --figuras constellations.lines.json --nombres constellations.json
  giro: convergencia de la cuadrícula UTM en el sitio (grados): el terreno va en UTM y el cielo en norte verdadero.
Estrellas: HYG v4.1 (Hipparcos, Yale, Gliese), CC BY-SA 4.0. Efemérides: JPL DE421 con skyfield. Movimiento propio, paralaje, aberración, precesión, nutación y refracción incluidos.
Vía Láctea: Deep Star Maps 2020 de la NASA (Gaia DR2, 1.700 millones de estrellas), en coordenadas galácticas. Figuras: d3-celestial (BSD-3), con cada vértice llevado a su estrella.
Ejes: X = este, Y = arriba, Z = sur. Necesita numpy, pillow, skyfield, skyfield-data, scipy, OpenEXR y ephem (ephem solo para comprobar)."""
import argparse, csv, json, math, struct, pathlib
import numpy as np, ephem
from PIL import Image
from skyfield.api import Loader, Star, wgs84
from skyfield_data import get_skyfield_data_path
A = argparse.ArgumentParser(); [A.add_argument('--' + k, required=True) for k in ('catalogo', 'luna', 'lat', 'lon', 'alto', 'utc', 'giro', 'via', 'figuras', 'nombres')]; A.add_argument('--tope', default=8.2, type=float); a = A.parse_args()
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets'; R = math.radians; AU = 149597870.7
ld = Loader(get_skyfield_data_path()); eph = ld('de421.bsp'); ts = ld.timescale(builtin=True)
d, h = a.utc.split('T'); t = ts.utc(*map(int, d.split('-')), *map(float, h.split(':'))); lat, lon, alto, giro = map(float, (a.lat, a.lon, a.alto, a.giro))
sitio = eph['earth'] + wgs84.latlon(lat, lon, alto); yo = sitio.at(t); PR, TE = 1013.25 * math.exp(-alto / 8400), 14
def donde(cuerpo):
    al, az, r = yo.observe(cuerpo).apparent().altaz(temperature_C=TE, pressure_mbar=PR); return al.degrees, az.degrees, r.km
def dire(al, az):
    al, az = np.radians(al), np.radians(np.asarray(az) - giro); return np.stack([np.cos(al) * np.sin(az), np.sin(al), -np.cos(al) * np.cos(az)], -1)
# masa de aire (Kasten y Young) y extinción en visual por la noche en montaña
def apaga(al): al = np.maximum(al, -.5); return .17 / (np.sin(np.radians(al)) + .50572 * (al + 6.07995) ** -1.6364)

F = [r for r in csv.DictReader(open(a.catalogo)) if r['mag'] and float(r['mag']) < a.tope and r['proper'] != 'Sol']
g = lambda k, o=0.: np.array([float(r[k]) if r[k] else o for r in F]); mag, ci, dist = g('mag'), g('ci', .6), g('dist', 1e5)
S = Star(ra_hours=g('ra'), dec_degrees=g('dec'), ra_mas_per_year=g('pmra'), dec_mas_per_year=g('pmdec'), parallax_mas=1000 / np.maximum(dist, 1.), radial_km_per_s=g('rv'))
al, az, _ = donde(S); v = al > 0; m = mag + apaga(al); D = dire(al, az)
o = np.flatnonzero(v & (m < a.tope + .3)); o = o[np.argsort(m[o])]
nombres = {F[i]['proper']: [round(float(al[i]), 3), round(float(az[i]), 3), round(float(mag[i]), 2)] for i in o[:60] if F[i]['proper']}
print(len(o), 'estrellas'); print({k: nombres[k] for k in list(nombres)[:14]})
# comprobación con otra biblioteca (VSOP87/ELP)
ob = ephem.Observer(); ob.lat, ob.lon, ob.elevation, ob.date = str(lat), str(lon), alto, a.utc.replace('-', '/').replace('T', ' '); ob.pressure, ob.temp = PR, TE; peor = 0
for k, (x, y, _) in nombres.items():
    try: e = ephem.star(k)
    except KeyError: continue
    e.compute(ob); q = float(np.degrees(np.arccos(min(1, float(dire(x, y) @ dire(math.degrees(e.alt), math.degrees(e.az))))))); peor = max(peor, q)
print('diferencia máxima con ephem en estrellas con nombre: %.4f°' % peor)

# ── la Luna: orientación del globo (IAU/WGCCRE) y fase, vista con el cenit arriba ──
la, lz, lr = donde(eph['moon']); T = (t.tdb - 2451545) / 36525; dd = t.tdb - 2451545 - lr / 299792.458 / 86400
E1, E2, E3, E4, E6, E10, E13 = [R(x) for x in (125.045 - .0529921 * dd, 250.089 - .1059842 * dd, 260.008 + 13.0120009 * dd, 176.625 + 13.3407154 * dd, 311.589 + 26.4057084 * dd, 15.134 - .1589763 * dd, 25.053 + 12.9590088 * dd)]; E5, E7 = R(357.529 + .9856003 * dd), R(134.963 + 13.0649930 * dd); s, c = math.sin, math.cos
ra = R(269.9949 + .0031 * T - 3.8787 * s(E1) - .1204 * s(E2) + .07 * s(E3) - .0172 * s(E4) + .0072 * s(E6) - .0052 * s(E10) + .0043 * s(E13)); de = R(66.5392 + .013 * T + 1.5419 * c(E1) + .0239 * c(E2) - .0278 * c(E3) + .0068 * c(E4) - .0029 * c(E6) + .0009 * c(E7) + .0008 * c(E10) - .0009 * c(E13))
W = R(38.3213 + 13.17635815 * dd - 1.4e-12 * dd * dd + 3.561 * s(E1) + .1208 * s(E2) - .0642 * s(E3) + .0158 * s(E4) + .0252 * s(E5) - .0066 * s(E6) - .0047 * s(E7))
pol = np.array([c(de) * c(ra), c(de) * s(ra), s(de)]); nodo = np.array([-s(ra), c(ra), 0]); ej = np.cross(pol, nodo); X = c(W) * nodo + s(W) * ej; B = np.stack([X, np.cross(pol, X), pol])      # filas: ejes de la Luna en ICRF
ap = yo.observe(eph['moon']).apparent().position.km; u = ap / np.linalg.norm(ap); sol = eph['sun'].at(t).position.km - eph['moon'].at(t).position.km; sol /= np.linalg.norm(sol)
rot = wgs84.latlon(lat, lon, alto).rotation_at(t)      # ICRF → (norte, este, arriba)
arr = rot.T @ np.array([0, 0, 1.]); arr = arr - u * (arr @ u); arr /= np.linalg.norm(arr); der = np.cross(u, arr)      # hacia dónde se mira, arriba y derecha
sub = B @ -u; print('Luna alt %.3f az %.3f · punto subterrestre lat %.2f lon %.2f' % (la, lz, math.degrees(math.asin(sub[2])), math.degrees(math.atan2(sub[1], sub[0]))))
ob.pressure = 0; q = ephem.Moon(ob); print('fase %.4f (ephem %.4f) · diámetro %.4f°' % ((1 + -u @ sol) / 2, q.moon_phase, 2 * math.degrees(math.asin(1737.4 / lr))))
N = 512; y, x = np.mgrid[0:N, 0:N]; x = (x + .5) / N * 2.2 - 1.1; y = 1.1 - (y + .5) / N * 2.2; r2 = x * x + y * y; z = np.sqrt(np.maximum(0, 1 - r2)); n = x[..., None] * der + y[..., None] * arr - z[..., None] * u; b = n @ B.T
im = np.asarray(Image.open(a.luna).convert('RGB'), float) / 255; hh, ww = im.shape[:2]; lo = np.arctan2(b[..., 1], b[..., 0]); l2 = np.arcsin(np.clip(b[..., 2], -1, 1)); f = im[np.clip(((.5 - l2 / np.pi) * hh).astype(int), 0, hh - 1), ((.5 + lo / 2 / np.pi) * ww).astype(int) % ww]
i = np.maximum(0, n @ sol); luz = i / (i + z + .02) * 2; k = np.clip((1 - np.sqrt(r2)) * N / 2.2 / 1.2 + .5, 0, 1); alb = .25 + .95 * (f.mean(-1, keepdims=True) - .35) * 1.3; alb = np.clip(alb * np.array([1.03, 1., .95]), .06, 1); im = np.clip(alb * luz[..., None], 0, 1) ** .5
Image.fromarray((np.concatenate([im, k[..., None]], -1) * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS).save(OUT / 'rapitan-luna.webp', quality=92, exact=True)
P = {}
for k, kk in (('saturno', 'saturn barycenter'), ('urano', 'uranus barycenter'), ('jupiter', 'jupiter barycenter'), ('venus', 'venus'), ('marte', 'mars')): x, y, _ = donde(eph[kk]); P[k] = (x, y); print(k, 'alt %.3f az %.3f' % (x, y))
sat = P['saturno']; ms = float(ephem.Saturn(ob).mag)

# ── las figuras: cada vértice, a la estrella que le toca; solo las que están enteras o casi por encima del horizonte ──
import OpenEXR; from scipy.ndimage import gaussian_filter as gauss, map_coordinates as mc
esf = lambda ra, de: np.stack([np.cos(np.radians(de)) * np.cos(np.radians(ra)), np.cos(np.radians(de)) * np.sin(np.radians(ra)), np.sin(np.radians(de))], -1)
b5 = np.flatnonzero(mag < 6.2); cat = esf(g('ra')[b5] * 15, g('dec')[b5]); NOM = {f['id']: f for f in json.load(open(a.nombres))['features']}; FIG = []; lejos = 0
for f in json.load(open(a.figuras))['features']:
    L, ids, alts = [], [], []
    for li in f['geometry']['coordinates']:
        c = cat @ esf(*np.array(li).T).T; k = c.argmax(0); lejos = max(lejos, float(np.degrees(np.arccos(np.clip(c.max(0), -1, 1))).max())); i = b5[k]; ids += i.tolist(); alts += al[i].tolist(); L.append(D[i])
    if np.mean(np.array(alts) > 3) < .8: continue
    c = np.concatenate(L).mean(0); c /= np.linalg.norm(c); FIG.append({'n': NOM[f['id']]['properties']['es'], 'c': c.round(4).tolist(), 'm': round(float(np.sort(mag[ids])[:3].mean()), 2), 'l': [l.round(5).ravel().tolist() for l in L]})
print(len(FIG), 'figuras; vértice más lejos de su estrella: %.3f°' % lejos, [q['n'] for q in FIG])
# ── Vía Láctea en ojo de pez: el cenit en el centro y el borde a 95°, con la luz que se come el aire ya quitada ──
M_ = 3072; im = OpenEXR.File(a.via).channels()['RGB'].pixels.astype(np.float32); im = .55 * im + .45 * gauss(im, (1.4, 1.4, 0)); v_, u_ = np.mgrid[0:M_, 0:M_]; u_, v_ = (u_ + .5) / M_ * 2 - 1, (v_ + .5) / M_ * 2 - 1; rr = np.hypot(u_, v_); zen = np.radians(rr * 95); sz = np.sin(zen) / np.maximum(rr, 1e-6); w = np.stack([u_ * sz, np.cos(zen), v_ * sz], -1)
gi = R(giro); e_, n_ = w[..., 0] * math.cos(gi) - w[..., 2] * math.sin(gi), -w[..., 2] * math.cos(gi) - w[..., 0] * math.sin(gi); prueba = dire(30., 80.); assert abs(math.degrees(math.atan2(prueba[0] * math.cos(gi) - prueba[2] * math.sin(gi), -prueba[2] * math.cos(gi) - prueba[0] * math.sin(gi))) - 80) < 1e-6
from astropy.coordinates import SkyCoord; import astropy.units as U_
GAL = np.array([SkyCoord(*q, representation_type='cartesian', unit=U_.pc, frame='icrs').galactic.cartesian.xyz.value for q in np.eye(3)]).T
gl = np.stack([n_, e_, w[..., 1]], -1) @ (GAL @ rot.T).T; l_, b_ = np.degrees(np.arctan2(gl[..., 1], gl[..., 0])), np.degrees(np.arcsin(np.clip(gl[..., 2], -1, 1))); H_, W_ = im.shape[:2]
via = np.stack([mc(im[..., i], [(.5 - b_ / 180) * H_ - .5, ((.5 - l_ / 360) % 1) * W_ - .5], order=1, mode='wrap') for i in range(3)], -1); alt_ = 90 - rr * 95; via *= 10 ** (-.4 * apaga(alt_)[..., None] / .17 * np.array([.12, .17, .27])) * np.clip((alt_ + 1) / 3, 0, 1)[..., None]
print('percentiles de la Vía Láctea', np.percentile(via[rr < .9], [10, 50, 90, 99, 99.9]).round(4)); Image.fromarray((np.clip(via / .45, 0, 1) ** .5 * 255 + .5).astype(np.uint8)).save(OUT / 'rapitan-via.webp', quality=82, method=6)
J = {'nota': 'Cielo real de una noche, calculado con catálogo y efemérides. Ver tools/cielo_real.py', 'n': len(o), 'luna': [*dire(la, lz).round(6).tolist(), round(2 * math.asin(1737.4 / lr), 6)], 'figuras': FIG, 'saturno': [*dire(*sat).round(6).tolist(), round(ms + float(apaga(np.array(sat[0]))), 2)]}
js = json.dumps(J, ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
(OUT / 'rapitan-cielo.bin').write_bytes(struct.pack('<I', len(js)) + js + np.round(D[o] * 32767).astype('<i2').tobytes() + np.clip((m[o] + 2) * 25, 0, 255).astype('u1').tobytes() + np.clip((ci[o] + .4) * 100, 0, 255).astype('u1').tobytes())
