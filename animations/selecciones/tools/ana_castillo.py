#!/usr/bin/env python3
"""Castillo de Loarre para ana/paisaje.js: planta calcada de la ortofoto PNOA de 25 cm (CC BY 4.0 scne.es), alturas medidas en fotografías. ~/venv/bin/python animations/selecciones/tools/ana_castillo.py → assets/ana-castillo.pack
Metros, Y arriba, origen en el centro del núcleo, girado GIRO grados en horario para que el ábside mire a la cámara. La muralla se apoya en ana-relieve.bin. uv en metros / 2,6. color = (tipo: 0 sillar, .5 losa de tejado, 1 hueco; tono; desgaste de arista; oclusión horneada)."""
import gzip, json, os, struct, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack
from ana_piedra import *  # noqa: F403
from ana_piedra import C, I, K, N, P, R, U, UP
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ana-castillo.pack')
# ── terreno de la escena: la muralla baja con él ──
GIRO = 102.; K0 = (158., 15.6, -14.); CE, CN = 696715., 4688675.          # centro del núcleo en UTM 30N (EPSG:25830)
def relieve():
    b = open(os.path.join(os.path.dirname(OUT), 'ana-relieve.bin'), 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b
    n = struct.unpack('<I', b[:4])[0]; c = json.loads(b[4:4 + n])['cerca']; w, h = c['nx'], c['nz']; u = np.frombuffer(b, np.uint8, w * h * 2, 4 + n).astype(np.int64)
    z = u[:w * h] | (u[w * h:] << 8); e = np.where(z & 1, -((z + 1) >> 1), z >> 1).reshape(h, w); return c, np.cumsum(np.cumsum(e, 0), 1) * c['k'] + c['y0']
RJ, RH = relieve()
def suelo(x, z):                      # altura local del terreno (0 = rellano del castillo)
    u = np.clip((np.asarray(x, float) + K0[0] - RJ['x0']) / RJ['paso'], 0, RJ['nx'] - 1.001); v = np.clip((np.asarray(z, float) + K0[2] - RJ['z0']) / RJ['paso'], 0, RJ['nz'] - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    return (RH[j, i] * (1 - a) + RH[j, i + 1] * a) * (1 - b) + (RH[j + 1, i] * (1 - a) + RH[j + 1, i + 1] * a) * b - K0[1]
_c, _s = np.cos(np.radians(GIRO)), np.sin(np.radians(GIRO))
def utm(e, n): e, n = e - CE, n - CN; return np.array([e * _c + n * _s, e * _s - n * _c])
def q(px, py): return utm(696665 + px * .05, 4688710 - py * .05)           # píxel del recorte del núcleo (5 cm)
def m(px, py): return utm(696690 + px * .1, 4688740 - py * .1)              # píxel del recorte del recinto (10 cm)
# ── piezas ──
def muro(a, b, y0, y1, T=1.1, alm=False, tapa=True, tono=None):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.hypot(*d); bloque((a + b) / 2, d / L, L + T * .5, y1 - y0, T, y0, tapa=tapa, tono=tono)
    if alm: almenas(a, b, y1, T=.55)
def ruina(a, b, y0, y1, T=1., caida=1.2):                                   # muro con la coronación desmochada
    a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b - a)); n = max(1, int(L / 1.7)); h = y1
    for i in range(n): h = np.clip(h + R.uniform(-.55, .55), y1 - caida, y1 + .25); muro(a + (b - a) * i / n, a + (b - a) * (i + 1) / n, y0, h, T, tono=.5 + R.uniform(-.06, .06))
def faldon(a, b, c, d, ya, yb):                                             # agua de tejado: a-b alero (ya), c-d cumbrera (yb), con canto
    a, b, c, d = [np.array(v, float) for v in (a, b, c, d)]; L = b - a; cara3([(a[0], ya, a[1]), (b[0], ya, b[1]), (c[0], yb, c[1]), (d[0], yb, d[1])], .5, .5, [L[0], 0, L[1]])
def cubo(c, r, alto, y=None, gola=None, ruinoso=.0, T=1.05):                # torre de herradura abierta hacia dentro
    c = np.array(c, float); g = suelo(c[0] + r * np.sin(np.linspace(0, 6.28, 9)), c[1] + r * np.cos(np.linspace(0, 6.28, 9))); y0 = g.min() - 1.5; y1 = (g.mean() if y is None else y) + alto; v = np.array(gola if gola is not None else [0, 0]) - c; ag = np.arctan2(v[0], v[1]); a0, a1 = ag + .75, ag + 2 * np.pi - .75
    n0 = len(P); tubo(c[0], c[1], r * 1.05, r, y0, y1, a0, a1, 26, tapa=False); tubo(c[0], c[1], r - T, r - T, y0, y1, a0, a1, 20, tapa=False); N[-1] = -N[-1]
    a = np.linspace(a0, a1, 27); an = np.stack([np.sin(a), np.cos(a)], 1)
    for i in range(26):
        h = y1 + (R.uniform(-.15, .75) if ruinoso else .0); p0, p1, p2, p3 = c + an[i] * r, c + an[i + 1] * r, c + an[i + 1] * (r - T), c + an[i] * (r - T); losa([p0, p1, p2, p3], y1, 0, .62)
        if (ruinoso and R.random() < .55) or (not ruinoso and i % 2 == 0): bloque((p0 + p1 + p2 + p3) / 4, p1 - p0, np.hypot(*(p1 - p0)) * .98, (h - y1 if ruinoso else R.uniform(.8, 1.05)) + .12, T * .9, y1 - .1, paso=3)
    for k in (a0, a1): e = np.array([np.sin(k), np.cos(k)]); bloque(c + e * (r - T / 2), e, T, y1 - y0, .3, y0)
    for k in np.linspace(a0, a1, 6)[1:-1]: hueco((c[0] + np.sin(k) * r * 1.02, c[1] + np.cos(k) * r * 1.02), (np.sin(k), np.cos(k)), y1 - 4.2, .16, 1.2)
    return y1
def lienzo(a, b, alto=6., T=1.25):                                          # muralla que baja a escalones con el terreno
    a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b - a)); n = max(1, int(round(L / 3.2))); d = (b - a) / L
    for i in range(n):
        p, r = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; g = suelo(np.linspace(p[0], r[0], 5), np.linspace(p[1], r[1], 5)); y1 = np.round((g.mean() + alto) / .45) * .45 + R.uniform(-.08, .08); muro(p, r, g.min() - 1.5, y1, T, tono=.5 + R.uniform(-.05, .05))
        for s in (.2, .55, .85): 
            if R.random() > .25: bloque(p + (r - p) * s, d, 1.0, R.uniform(.35, 1.), .6, y1 - .05, paso=3)
        if i % 2: t = np.array([d[1], -d[0]]); t = t if np.dot(t, (p + r) / 2) > 0 else -t; hueco((p + r) / 2 + t * (T / 2), t, y1 - 3.2, .15, 1.1)

# ── recinto exterior (o2, 10 cm) ──
TR = [((742, 240), 3.1), ((915, 345), 2.8), ((1020, 455), 3.2), ((1085, 510), 3.3), ((1178, 650), 2.9), ((1235, 825), 3.0), ((1170, 1000), 3.3), ((752, 1225), 3.2)]
tr = [m(*p) for p, _ in TR]; CT = m(640, 700)
for i, ((_, r), c) in enumerate(zip(TR, tr)): cubo(c, r, [9.5, 9.5, 11, 11.5, 9.5, 9, 9.5, 9][i], gola=CT, ruinoso=i not in (4, 6))
lienzo(m(480, 335), tr[0], 6.5)
for i in range(7):
    a, b = tr[i], tr[i + 1]; d = (b - a) / np.hypot(*(b - a)); a, b = a + d * TR[i][1] * .8, b - d * TR[i + 1][1] * .8
    if i == 2:                                                              # puerta entre los dos cubos
        g = suelo(*((a + b) / 2)); t = np.array([d[1], -d[0]]); t = t if np.dot(t, (a + b) / 2) > 0 else -t; muro(a, b, g - 1.5, g + 7.5, 1.6); hueco((a + b) / 2 + t * .8, t, g - .1, 2.3, 3.6, arco=True)
    else: lienzo(a, b, 5.6)
tc = m(600, 1335); d8 = (tc - tr[7]) / np.hypot(*(tc - tr[7])); lienzo(tr[7] + d8 * 2.6, tc - d8 * 3.5, 5.6)
g = suelo(*tc)
for a, b in (((560, 1290), (625, 1275)), ((625, 1275), (645, 1365)), ((645, 1365), (575, 1390)), ((575, 1390), (560, 1290))): muro(m(*a), m(*b), g - 4, g + 9, 1.2)
# torre albarrana
ta = m(575, 905); g = suelo(*ta); dd = m(605, 880) - m(545, 895); dd = dd / np.hypot(*dd); bloque(ta, dd, 5.4, 14 + 2, 5.2, g - 2); bloque(ta, dd, 5.7, .3, 5.5, g + 14, base=True)
for s in (1, -1): t = np.array([dd[1], -dd[0]]) * s; hueco(ta + t * 2.6, t, g + 9, .55, 1.7, arco=True)
hueco(ta + dd * 2.7, dd, g + 8.5, .55, 1.7, arco=True)

# ── núcleo (o3, 5 cm) ──
B = -2.5; PAT = 9.                                                          # base bajo el terreno y cota del patio
ext = [(440, 570), (478, 1000), (440, 1310), (620, 1268), (750, 1238), (985, 1180), (1110, 1120)]                         # oeste y sur
for a, b in zip(ext, ext[1:]): muro(q(*a), q(*b), B, 13.2, 1.5)
for a, b in zip(ext[:2], ext[1:3]): ruina(q(*a), q(*b), 13., 15.2, 1.2)
este = [(1395, 900), (1472, 850), (1550, 680), (1545, 600), (1515, 290), (1535, 260), (1390, 185), (1120, 105), (1000, 185)]             # este y norte
for i, (a, b) in enumerate(zip(este, este[1:])): muro(q(*a), q(*b), B, 15., 1.4); ruina(q(*a), q(*b), 14.9, 16.1, .8, .9)
for a, b in (((1000, 185), (990, 280)), ((990, 280), (890, 235)), ((890, 235), (660, 430)), ((660, 430), (590, 470)), ((590, 470), (430, 440)), ((430, 440), (375, 575)), ((375, 575), (440, 570))): muro(q(*a), q(*b), B, 11.5, 1.2); ruina(q(*a), q(*b), 11.4, 14.6, 1.)
def patio(pts, y, tono=.62, paso=1.1):                                     # suelo en rejilla recortada (la oclusión necesita vértices); el canto queda dentro de los muros
    pts = np.array(pts); lo, hi = pts.min(0), pts.max(0); a, b = np.meshgrid(np.arange(lo[0], hi[0] + paso, paso), np.arange(lo[1], hi[1] + paso, paso)); g = np.stack([a.ravel(), b.ravel()], 1); d = np.zeros(len(g), bool)
    for p, r in zip(pts, np.roll(pts, -1, 0)): c = (p[1] > g[:, 1]) != (r[1] > g[:, 1]); d ^= c & (g[:, 0] < (r[0] - p[0]) * (g[:, 1] - p[1]) / (r[1] - p[1] + 1e-9) + p[0])
    h = y + R.uniform(-.05, .05, len(g)); malla(np.stack([g[:, 0], h, g[:, 1]], 1), np.tile(UP, (len(g), 1)), g * K, np.tile([0, tono, 0, 1.], (len(g), 1)), a.shape[1] - 1, a.shape[0] - 1); o = I[-1].min(); I[-1] = I[-1][d[I[-1] - o].all(1)]
patio([q(*p) for p in [(440, 570), (478, 1000), (440, 1310), (750, 1238), (1110, 1120), (1472, 850), (1550, 680), (1515, 290), (1120, 105), (890, 235), (590, 470)]], PAT)
def salientes(a, b, y, lista, w=.6, h=1.7):                                 # ventanas en un paño, t = 0..1
    a, b = q(*a), q(*b); d = (b - a) / np.hypot(*(b - a)); n = np.array([d[1], -d[0]]); n = n if np.dot(n, (a + b) / 2) > 0 else -n
    for t, dy, k in lista: hueco(a + (b - a) * t + n * .77, n, y + dy, w * k, h * k, arco=True)
salientes((1472, 850), (1550, 680), 6, [(.35, 0, 1), (.35, 4.4, 1), (.78, 4.2, 1)]); salientes((1545, 600), (1515, 290), 6, [(.12, 3.6, .8), (.3, 0, .8), (.45, 4, 1), (.62, 4, .8), (.8, .6, .7), (.92, 4, .8)])
salientes((1535, 260), (1390, 185), 8, [(.4, 1, .7)]); salientes((1390, 185), (1120, 105), 8, [(.25, 1, .7), (.7, 1, .7)]); salientes((440, 1310), (620, 1268), 9.6, [(.45, 0, 1.6)]); salientes((620, 1268), (750, 1238), 8, [(.3, 0, 1), (.75, 0, 1)]); salientes((750, 1238), (985, 1180), 8, [(.25, 0, 1), (.5, 0, 1), (.8, -3, 1)])
# interiores a cielo abierto
for a, b, h in (((535, 570), (570, 830), 13), ((570, 870), (575, 950), 13), ((630, 560), (680, 850), 13.5), ((680, 850), (690, 975), 13), ((570, 840), (700, 830), 12.5), ((990, 280), (1140, 410), 13.5), ((1140, 410), (1250, 650), 13.5), ((1050, 180), (1335, 280), 13), ((1150, 420), (1290, 430), 13), ((1255, 660), (1440, 630), 13), ((1265, 710), (1440, 680), 13), ((1440, 505), (1430, 760), 13.4), ((820, 310), (890, 420), 13), ((890, 235), (980, 375), 14), ((980, 375), (710, 605), 14.5)): ruina(q(*a), q(*b), PAT - .2, h, .9)
for x, y in ((1110, 150), (1175, 135), (1240, 150), (1300, 165), (1365, 185)): ruina(q(x, y), q(x - 18, y + 75), PAT - .2, 12.6, .7)
def torre4(pts, y0, y1, alm=True):                                          # torre cuadrangular calcada de la foto
    pts = [q(*p) for p in pts]; c = sum(pts) / 4; poligono(pts, y0, y1, 0, .55); losa(pts, y1, 0, .6)
    for i in range(4):
        a, b = pts[i], pts[(i + 1) % 4]; d = b - a; n = np.array([d[1], -d[0]]); n = n if np.dot(n, (a + b) / 2 - c) > 0 else -n; n /= np.hypot(*n); sg = 1 if np.dot(np.array([-d[1], d[0]]) * -1, n) > 0 else -1; almenas(a if sg > 0 else b, b if sg > 0 else a, y1, off=-.3, w=1., hueco=.75, h=1.05)
    return pts, c
def vent4(pts, c, i, lista, **k):
    a, b = pts[i], pts[(i + 1) % 4]; d = b - a; n = np.array([d[1], -d[0]]); n = n if np.dot(n, (a + b) / 2 - c) > 0 else -n
    for t, y, w, h in lista: hueco(a + d * t, n, y, w, h, arco=True, **k)
ho, co = torre4([(1300, 345), (1405, 360), (1350, 562), (1248, 535)], PAT - 1, 30.); re, cr_ = torre4([(1098, 590), (1215, 545), (1258, 702), (1130, 728)], PAT - 1, 23.)
for i in range(4): vent4(ho, co, i, [(t, y, .42, 1.3) for t, y in (((.5, 26.4), (.5, 21), (.5, 16)) if i % 2 == 0 else ((.25, 26.4), (.55, 26.4), (.82, 26.4), (.35, 21), (.7, 21), (.5, 16)))]); vent4(re, cr_, i, [(.5, 18.4, .55, 1.7), (.5, 13.6, .55, 1.7)], doble=True)
# sala sur con tejado a un agua
hall = [q(*p) for p in ((590, 1210), (970, 1175), (980, 985), (615, 970))]; poligono(hall, PAT - 1, 12.6, 0, .5); faldon(hall[0], hall[1], hall[2], hall[3], 12.7, 15.2)
for i in (1, 3): a, b = hall[i], hall[(i + 1) % 4]; a, b = (a, b) if i == 1 else (b, a); cara3([(a[0], 12.5, a[1]), (b[0], 12.5, b[1]), (b[0], 15.1, b[1])], 0, .5); N[-1] = np.tile(np.append(np.append((lambda v: v / np.hypot(*v))((a + b) / 2 - sum(hall) / 4)[0], 0), (lambda v: v / np.hypot(*v))((a + b) / 2 - sum(hall) / 4)[1]), (3, 1)); U[-1] = np.stack([P[-1] @ np.array([.7, 0, .7]) * K, -P[-1][:, 1] * K], 1)
# iglesia de San Pedro: tramo oeste, cimborrio octogonal y ábside
nave = [q(*p) for p in ((985, 1085), (1115, 1095), (1125, 800), (1000, 785))]; poligono(nave, B, 17.2, 0, .5); faldon(nave[0], nave[1], nave[2], nave[3], 17.2, 18.)
cc = q(1212, 985); eje = q(1475, 950) - q(1212, 985); ae = np.arctan2(eje[0], eje[1]); eu = np.array([np.sin(ae), np.cos(ae)]); ev = np.array([np.cos(ae), -np.sin(ae)])
crucero = [cc + eu * i * 6.4 + ev * j * 7.4 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; poligono(crucero, B, 17., 0, .52); losa(crucero, 17., .5, .5)
oc = lambda r, f=np.pi / 8: [cc + r * np.array([np.sin(ae + f + i * np.pi / 4), np.cos(ae + f + i * np.pi / 4)]) for i in range(8)]
poligono(oc(6.7), 16.5, 19.7, 0, .55); poligono(oc(7.05), 19.6, 19.95, 0, .7); o7 = oc(7.25)
for i in range(8): a, b = o7[i], o7[(i + 1) % 8]; cara3([(a[0], 19.95, a[1]), (b[0], 19.95, b[1]), (cc[0], 24., cc[1])], .5, .5, [b[0] - a[0], 0, b[1] - a[1]]); n = (a + b) / 2 - cc; hueco((a + b) / 2 - n / np.hypot(*n) * .5, n, 17.3, .9, 1.25, arco=True) if i % 2 == 0 else None
tubo(cc[0], cc[1], .5, .38, 23.7, 24.7, seg=8); tubo(cc[0], cc[1], .5, .05, 24.7, 25.2, seg=8)
ca, ra = cc + eu * 6.0, 6.9; w0, w1 = ae - np.pi / 2, ae + np.pi / 2
tubo(ca[0], ca[1], ra + .35, ra + .3, B, 1.6, w0, w1, 40, tapa=False); tubo(ca[0], ca[1], ra, ra, 1.6, 15.6, w0, w1, 40, tapa=False); tubo(ca[0], ca[1], ra + .32, ra + .32, 15.6, 16., w0, w1, 40, tapa=False); tubo(ca[0], ca[1], ra + .32, 5.2, 16., 16.7, w0, w1, 40, tapa=False, tipo=.5)
for y in (5.2, 9.2, 12.6): tubo(ca[0], ca[1], ra + .14, ra + .14, y, y + .28, w0, w1, 40, tapa=False); tubo(ca[0], ca[1], ra + .14, ra, y + .28, y + .4, w0, w1, 40, tapa=False)
for a in np.linspace(w0, w1, 40)[1:-1]: bloque(ca + (ra + .16) * np.array([np.sin(a), np.cos(a)]), (np.cos(a), -np.sin(a)), .24, .34, .34, 15.26, base=True, paso=9)
for a in np.linspace(w0, w1, 7)[1:-1:1]: p = ca + (ra + .1) * np.array([np.sin(a), np.cos(a)]); tubo(p[0], p[1], .27, .27, 1.6, 15.2, 0, 2 * np.pi, 10, tapa=False, paso=3); tubo(p[0], p[1], .27, .42, 14.8, 15.3, 0, 2 * np.pi, 10, tapa=False)
for a in (np.linspace(w0, w1, 7)[:-1] + np.linspace(w0, w1, 7)[1:]) / 2: e = np.array([np.sin(a), np.cos(a)]); hueco(ca + e * ra, e, 9.75, 1.05, 2.5, arco=True); hueco(ca + e * ra, e, 5.9, .3, 1.5, arco=True); hueco(ca + e * (ra + .02), e, 2.2, .75, 2., arco=True)
# portada románica al sur del crucero, con arquivoltas
nn = -ev if np.dot(-ev, q(1212, 1200) - cc) > 0 else ev; pp = cc + nn * 7.42 - eu * 1.5; hueco(pp, nn, 0., 2., 3.6, arco=True)
for j in (1, 2):
    for i in range(12): t = (i + .5) / 12 * np.pi; r = 1. + .3 * j; dv = np.array([nn[1], 0, -nn[0]]); dovela(np.array([pp[0], 2.6, pp[1]]) + dv * np.cos(t) * r + UP * np.sin(t) * r + np.array([nn[0], 0, nn[1]]) * .1 * j, dv * -np.sin(t) + UP * np.cos(t), np.array([nn[0], 0, nn[1]]), r * np.pi / 12, .27, .18)
for y, k in ((7.4, .8), (12.2, .8)): hueco(cc + nn * 7.42 + eu * 1.5, nn, y, k, 2.4 * k, arco=True)
bloque(cc + nn * 7.5, eu, 12.8, .35, .5, 5.6, base=True)
bloque(co, (1, 0), .4, 1., .4, 30); tubo(co[0], co[1], .09, .05, 30, 40, 0, 2 * np.pi, 8)      # mástil

gx, gz = np.meshgrid(np.arange(-100, 61, 4.), np.arange(-60, 121, 4.)); G = np.stack([gx.ravel(), suelo(gx, gz).ravel(), gz.ravel()], 1); gw = gx.shape[1]
P, N, U, C, I = hornea(G, [tuple(int(j * gw + i + v) for v in t) for j in range(gx.shape[0] - 1) for i in range(gw - 1) for t in ((0, 1, gw + 1), (0, gw + 1, gw))], suelo)
# ── peñas al pie: resaltes de caliza sobre el terreno, en malla aparte con el material del suelo ──
def ruido(x, z, L, s): 
    x, z = x / L + s * 7.3, z / L - s * 3.1; i, j = np.floor(x).astype(int), np.floor(z).astype(int); f, g = x - i, z - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); T_ = np.random.default_rng(s).random((64, 64)); v = lambda a, b: T_[a % 64, b % 64]
    return (v(i, j) * (1 - f) + v(i + 1, j) * f) * (1 - g) + (v(i, j + 1) * (1 - f) + v(i + 1, j + 1) * f) * g
pq = .55; px_, pz_ = np.meshgrid(np.arange(-52, 48, pq), np.arange(-48, 52, pq)); bulto = np.full(px_.shape, -.6); wx, wz = px_ + (ruido(px_, pz_, 4, 1) - .5) * 3 + (ruido(px_, pz_, 1.3, 2) - .5) * 1.1, pz_ + (ruido(px_, pz_, 4, 3) - .5) * 3 + (ruido(px_, pz_, 1.3, 4) - .5) * 1.1
borde = [utm(696665 + p[0] * .05, 4688710 - p[1] * .05) for p in ((400, 470), (400, 640), (380, 760), (330, 860), (400, 960), (370, 1080), (410, 1200), (400, 1330), (520, 1330), (640, 1310), (720, 1330), (860, 1270), (1000, 1230), (1560, 760), (1590, 560), (1560, 420), (1580, 250), (1420, 140), (1240, 70))]
for i, b_ in enumerate(borde):
    for _ in range(3 if i < 12 else 1):
        c = b_ + R.normal(0, 1.5, 2); r = R.uniform(2.6, 5.) * (1 if i < 12 else .7); al = R.uniform(2.2, 6.2) * (1 if i < 12 else .42); g_ = R.uniform(0, 3.1); dx, dz = wx - c[0], wz - c[1]; u_, v_ = dx * np.cos(g_) + dz * np.sin(g_), -dx * np.sin(g_) + dz * np.cos(g_); d_ = np.hypot(u_ / r, v_ / (r * .62)); bulto = np.maximum(bulto, al * np.clip(1.25 - d_ ** 1.6 * 1.25, -.2, 1) - .45)
esc = bulto + (ruido(px_, pz_, 1.7, 5) - .5) * 1.1 * (bulto > -.3); esc = np.where(bulto > .2, np.floor(esc / .8) * .8 + .8 * np.clip((esc / .8 % 1) * 2.4 - .7, 0, 1), esc) + (ruido(px_, pz_, .7, 6) - .5) * .25
py_ = suelo(px_, pz_) + esc; viva = bulto > -.42; nx_, nz_ = px_.shape[1], px_.shape[0]; ky = np.arange(nx_ * nz_).reshape(nz_, nx_); q0 = (viva[:-1, :-1] | viva[1:, 1:] | viva[:-1, 1:] | viva[1:, :-1]); a_, b_, c_, d_ = ky[:-1, :-1][q0], ky[:-1, 1:][q0], ky[1:, :-1][q0], ky[1:, 1:][q0]
PI = np.concatenate([np.stack([a_, c_, d_], 1), np.stack([a_, d_, b_], 1)]); PP = np.stack([px_.ravel(), py_.ravel(), pz_.ravel()], 1); us, inv2 = np.unique(PI, return_inverse=True); PP = PP[us]; PI = inv2.reshape(-1, 3); fn = np.cross(PP[PI[:, 1]] - PP[PI[:, 0]], PP[PI[:, 2]] - PP[PI[:, 0]]); PN = np.zeros_like(PP); [np.add.at(PN, PI[:, k], fn) for k in range(3)]; PN /= np.maximum(np.linalg.norm(PN, axis=1, keepdims=True), 1e-9)
write_pack(OUT, {'pena': dict(position=PP, normal=PN, index=PI), 'castillo': dict(position=P, normal=N, uv=U, color=np.round(np.clip(C, 0, 1) * 255), index=I)}, extras=dict(mastil=[float(co[0]), 39.8, float(co[1])], torres=[[float(x) for x in t] for t in tr])); print(len(P), 'vértices', len(I), 'triángulos', os.path.getsize(OUT) // 1024, 'KB')
