"""Genera Jaca entera (ana-jaca.bin): 3.000 edificios, Ciudadela, catedral, árboles, chimeneas y relieve. Uso: python ana_jaca_malla.py /datos /assets
Nada está modelado a mano: las plantas son de OpenStreetMap, los tejados salen del LiDAR (relieve.npz) y, donde no llega, de un esqueleto recto con las plantas que diga OSM.
De la Ciudadela solo se han marcado a mano, sobre la foto, el borde de la muralla, el del foso y las diez plazas bajas; todas sus alturas son medidas."""
import sys, json, gzip, struct, numpy as np, shapely, rasterio, pyarrow.parquet as pq
from shapely.geometry import Polygon, Point, box; from shapely import STRtree; from scipy import ndimage as nd; from scipy.spatial import cKDTree
from concurrent.futures import ProcessPoolExecutor; from pyproj import Transformer
from compas_cgal.triangulation import constrained_delaunay_triangulation as cdt; from compas_cgal.straight_skeleton_2 import extrude
D, A = sys.argv[1:3]; O = (700990., 4716150., 820.); LX, LY = 700600., 4717000.
R = np.load(f'{D}/relieve.npz'); LIM, SUP, SUE, COP = (R[k].astype(np.float64) for k in ('lim', 'sup', 'suelo', 'copas'))
m5 = rasterio.open(f'{D}/mdt5.tif'); M5 = nd.gaussian_filter(m5.read(1).astype(float), 1.6)     # viene en metros enteros: se suavizan los escalones
def mdt(x, y): return nd.map_coordinates(M5, [(4720000 - np.asarray(y)) / 5 - .5, (np.asarray(x) - 698000) / 5 - .5], order=1, mode='nearest')
def rej(a, x, y, o=1): return nd.map_coordinates(a, [(LY - np.asarray(y)) * 2 - .5, (np.asarray(x) - LX) * 2 - .5], order=o, mode='nearest')
ZONA = box(LX + 2, 4716002, LX + 1298, LY - 2)
dif = float(np.median(rej(SUE, *(q := np.random.default_rng(1).uniform([LX + 20, 4716020], [LX + 1280, LY - 20], (4000, 2)).T)) - mdt(*q)))
def suelo(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); d = np.clip(np.minimum(np.minimum(x - LX, LX + 1300 - x), np.minimum(y - 4716000, LY - y)) / 25, 0, 1); return rej(SUE, x, y) * d + (mdt(x, y) + dif) * (1 - d)

def anillo(c, paso):      # puntos cada «paso» como mucho, sin repetir el último
    c = np.asarray(c)[:, :2]; out = []
    for a, b in zip(c[:-1], c[1:]):
        n = max(1, int(np.ceil(np.hypot(*(b - a)) / paso))); out += [a + (b - a) * k / n for k in range(n)]
    return np.array(out)
def aligera(p, z, tol):   # quita los puntos intermedios de un lado recto cuya altura ya sale de sus vecinos
    keep = list(range(len(p))); ch = True
    while ch and len(keep) > 4:
        ch = False; k = 0
        while k < len(keep) and len(keep) > 4:
            a, b, c = keep[k - 1], keep[k], keep[(k + 1) % len(keep)]; ab, ac = p[b] - p[a], p[c] - p[a]; L = np.hypot(*ac)
            if L > 1e-6 and abs(ab[0] * ac[1] - ab[1] * ac[0]) / L < .02 and np.dot(ab, ac) > 0 and np.hypot(*ab) < L:
                t = np.hypot(*ab) / L
                if abs(z[a] + (z[c] - z[a]) * t - z[b]) < tol: keep.pop(k); ch = True; continue
            k += 1
    return p[keep], z[keep]
def malla(pol, Z, dentro=.8, paso=2.5, tol=.16, maxp=400, gr=.5, orilla=.6):
    """TIN del relieve Z dentro del polígono: se añaden los puntos de mayor error hasta bajar de tol"""
    pol = shapely.set_precision(pol, .01); 
    if pol.geom_type != 'Polygon': pol = max(shapely.get_parts(pol), key=lambda q: q.area)
    pol = shapely.orient_polygons(pol); ad = pol.buffer(-dentro); ad = ad if not ad.is_empty else pol.representative_point(); rs = []
    for r in [pol.exterior, *pol.interiors]:
        p = anillo(r.coords, paso); near = shapely.get_coordinates(shapely.shortest_line(shapely.points(p), ad)).reshape(-1, 2, 2)[:, 1]; z = Z(near[:, 0], near[:, 1]); rs.append(aligera(p, z, tol * .8))
    x0, y0, x1, y1 = pol.bounds; gx, gy = np.meshgrid(np.arange(x0 + gr / 2, x1, gr), np.arange(y0 + gr / 2, y1, gr)); ok = shapely.contains_xy(pol.buffer(-min(dentro, orilla)), gx, gy); G = np.c_[gx[ok], gy[ok]]; gz = Z(G[:, 0], G[:, 1]) if len(G) else np.zeros(0)
    pts = np.zeros((0, 2)); pz = np.zeros(0); n = sum(len(r[0]) for r in rs); B = np.concatenate([r[0] for r in rs]); Bz = np.concatenate([r[1] for r in rs]); lib = np.ones(len(G), bool)
    for it in range(14):
        V, F = cdt([[*q, 0.] for q in rs[0][0]], holes=[[[*q, 0.] for q in r[0]] for r in rs[1:]], points=[[*q, 0.] for q in pts]); V = np.asarray(V)[:, :2]; F = np.asarray(F)
        k = cKDTree(np.concatenate([B, pts])).query(V)[1]; z = np.concatenate([Bz, pz])[k]
        if not len(G) or it == 13 or len(pts) >= maxp: break
        a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; T = STRtree(shapely.polygons(np.stack([a, b, c, a], 1))); q, t = T.query(shapely.points(G), predicate='intersects'); _, u = np.unique(q, return_index=True); q, t = q[u], t[u]
        v0, v1, v2 = b[t] - a[t], c[t] - a[t], G[q] - a[t]; d = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]; d = np.where(abs(d) < 1e-9, 1e-9, d); s = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / d; w = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / d
        e = abs(z[F[t, 0]] * (1 - s - w) + z[F[t, 1]] * s + z[F[t, 2]] * w - gz[q]) * lib[q]; o = np.lexsort((-e, t)); _, u = np.unique(t[o], return_index=True); el = o[u]; el = el[e[el] > tol]
        if not len(el): break
        el = el[np.argsort(-e[el])][:max(8, maxp - len(pts))]; i = q[el]; lib[i] = False; pts = np.concatenate([pts, G[i]]); pz = np.concatenate([pz, gz[i]])
    # los vértices del borde, primero y en orden, para que jaca.js levante las paredes
    kB = cKDTree(V).query(B)[1]; resto = np.setdiff1d(np.arange(len(V)), kB); orden = np.concatenate([kB, resto]); inv = np.zeros(len(V), int); inv[orden] = np.arange(len(orden)); inv[kB] = np.arange(len(kB))
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; s = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); F[s < 0] = F[s < 0][:, ::-1]
    return np.c_[V[orden], z[orden]], inv[F], [len(r[0]) for r in rs]

# ---- Ciudadela: bordes marcados sobre la foto (UTM menos 700000 y 4716000) ----
P_ = lambda s: Polygon([(700000 + float(a), 4716000 + float(b)) for a, b in (q.split(',') for q in s.split())])
FUERTE = P_('799,353 853,345.5 854,335 847.5,333.5 847.5,329 927,335.5 927,341 919,341 919,351 971.5,368 979.5,316.5 971,307.5 968,310.5 962.5,314 993,244.5 997,244 997,252 1005.5,256.5 1038,212.5 990,185.5 984,195 985,205.5 924.5,151 937,151 944,143 912,97.5 872.5,136.5 881,144.5 887,147.5 815.5,186.5 812,180 814.5,167 760,183 785,232.5 794,231 800.5,221 818,304.5 811,306 809,295.5 799.5,296.5')
FOSO = P_('780.7,350 781.5,358 785,365 792,370.5 800,372.5 820,370 850,364 886.7,359.3 914,367.5 940,375 968,387 974,387 981,384 987,377 990,368 992.5,352 999,315 1004.5,289 1016,275 1033,254 1053,227 1057.5,217 1056,206 1046.5,197 994.5,169.5 978,158 969,149 953,123 934.5,94 924,81.5 909,78 899,83 850,126 836.5,138.5 811,145 759,162 750,166 743,178 742,186 744.5,192.5 750,203 768.5,243 780.7,267')
PLAZAS = [P_(s) for s in ('834,333 847,333 846,322 837,321 834,325', '929,339.5 939,340 939,330 930,329', '952,323 962,328 967,317 960,315 955,314', '988,240 1000,243 1002,234 991,231', '985.5,208 989,215 996,208 988,204', '913,149 919,152 928,148 920,138 913,144', '887.5,146.5 893,149 899,141 894,136 887,141', '803,192 808,196 814.5,190 808,183', '793,220 800,219.5 804,218 804,211 793,211', '818.5,303 819,312 825,310 823,304')]
CAJA = box(700700, 4716040, 701100, 4716420); GAR = [(801, 352), (801, 300), (849, 345), (920, 350), (970, 367), (976, 316), (1003.5, 255.5), (1033, 215), (937, 145), (911, 103), (875, 137), (763, 185), (785.5, 232), (812, 172)]

G4 = Transformer.from_crs(4326, 25830, always_xy=True); utm = lambda q: shapely.transform(q, lambda a: np.c_[G4.transform(a[:, 0], a[:, 1])])
def lee():
    E = []; pueblo = box(699520, 4714720, 702480, 4717680)
    for tipo in ('building', 'building_part'):
        for r in pq.read_table(f'{D}/theme=buildings_type={tipo}.parquet').to_pylist():
            g = utm(shapely.from_wkb(r['geometry'])).buffer(0)
            for p in shapely.get_parts(g):
                if p.geom_type != 'Polygon' or p.area < 9 or not pueblo.contains(p): continue
                f = p.intersection(FUERTE.buffer(4)).area / p.area > .5
                if f and ((r.get('num_floors') or 1) < 2 and p.area > 420 or p.area < 40): continue       # las piezas del recinto salen del propio relieve
                n = (r.get('names') or {}) or {}; E.append(dict(p=p, plantas=r.get('num_floors'), alto=r.get('height'), techo=r.get('roof_shape'), mat=r.get('facade_material'), color=r.get('facade_color'), clase=r.get('class') or '', nombre=n.get('primary') or '', parte=tipo != 'building', fuerte=f))
    T = STRtree([e['p'] for e in E]); out = []
    for i, e in enumerate(E):      # un edificio con partes se queda con lo que no tapan ellas
        if not e['parte']:
            H = [E[j]['p'] for j in T.query(e['p']) if E[j]['parte'] and E[j]['p'].intersection(e['p']).area > .6 * E[j]['p'].area]
            if H: e['p'] = e['p'].difference(shapely.union_all(H).buffer(.05))
        for p in shapely.get_parts(e['p']):
            p = p.simplify(.18); p = Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 6])
            if p.geom_type == 'Polygon' and p.is_valid and p.area > 9 and not p.buffer(-.5).is_empty: out.append({**e, 'p': p})
    return out

def esqueleto(p, vec, grados, hastial=True, tope=4.2):      # faldones por esqueleto recto, con el alero a cero; hastial: piñones en las medianeras y en los lados cortos
    c = np.asarray(p.exterior.coords)[:-1]; n = len(c); hol = [np.asarray(q.coords)[:-1] for q in p.interiors]; ang = [grados] * n
    if hastial:
        ang = []; L = np.hypot(*(np.roll(c, -1, 0) - c).T); rect = p.minimum_rotated_rectangle; rc = np.asarray(rect.exterior.coords); s = np.hypot(*(rc[1:3] - rc[:2]).T); eje = (rc[1] - rc[0]) / s[0] if s[0] > s[1] else (rc[2] - rc[1]) / s[1]
        for k in range(n):
            a, b = c[k], c[(k + 1) % n]; t = (b - a) / max(L[k], 1e-6); m = (a + b) / 2 + np.array([t[1], -t[0]]) * .7; med = any(q.contains(Point(m)) for q in vec); corto = abs(np.dot(t, eje)) < .4 and L[k] < 1.15 * min(s) and p.area / rect.area > .8; ang.append(89. if med or corto else grados)
        if min(ang) > 80: ang = [grados] * n
    ang = [ang] + [[grados] * len(q) for q in hol]; M, _ = extrude([[*q, 0.] for q in c], holes=[[[*q, 0.] for q in r[::-1]] for r in hol] or None, angles=ang, maximum_height=tope)
    V, F = M.to_vertices_and_faces(); V = np.asarray(V, float); F = np.array([f for f in F if len(f) == 3]); F = F[V[F][:, :, 2].max(1) > .02]; u = np.unique(F)
    r = [c] + [q if shapely.LinearRing(q).is_ccw is False else q[::-1] for q in hol]; B = np.concatenate(r); d, kb = cKDTree(np.where(V[:, 2:3] < .02, V[:, :2], 1e9)).query(B)
    if d.max() > .05: raise ValueError('borde')
    resto = np.setdiff1d(u, kb); o = np.concatenate([kb, resto]); inv = {int(v): i for i, v in reversed(list(enumerate(o)))}; F = np.array([[inv[int(v)] for v in f] for f in F]); W = V[o]
    a, b, q = W[F[:, 0]], W[F[:, 1]], W[F[:, 2]]; sg = np.cross(b - a, q - a)[:, 2]; F[sg < 0] = F[sg < 0][:, ::-1]; return W, F, [len(q) for q in r]

def tejado(e, vec):            # sin LiDAR: aleros a la calle y piñones en las medianeras
    p = shapely.orient_polygons(e['p'].simplify(.35)); c = np.asarray(p.exterior.coords)[:-1]; base = float(suelo(*c.T).min()); pl = e['plantas'] or (1 if p.area < 45 else 3 if p.area < 900 else 2)
    h = max(2.6, pl * PLANTA + .6)
    if not (e['techo'] == 'flat' or p.area > 1500 or p.area < 30):
        try: W, F, r = esqueleto(p, vec, 23., e['techo'] != 'hipped'); W[:, 2] += base + h; return W, F, r, base
        except Exception: pass
    V, F, r = malla(p, lambda x, y: np.full(len(x), base + h), maxp=0, paso=60); return V, F, r, base

def limpio(e, vec, b):         # con LiDAR: el tejado de faldones (o plano, o a un agua) que mejor se ajusta a lo medido; None si ninguno encaja
    mejor = (9., None)
    for tol in (.5, .25):
        p = shapely.orient_polygons(e['p'].simplify(tol)); i = p.buffer(-.9)
        if i.is_empty or p.geom_type != 'Polygon': continue
        x0, y0, x1, y1 = i.bounds; g = max(.5, np.sqrt(p.area / 1500)); X, Y = np.meshgrid(np.arange(x0, x1, g), np.arange(y0, y1, g)); ok = shapely.contains_xy(i, X, Y); X, Y = X[ok], Y[ok]
        if len(X) < 12: continue
        z = rej(LIM, X, Y); cands = []
        for hast in (True, False):
            try: W, F, r = esqueleto(p, vec, 45., hast, 60.)
            except Exception: continue
            a, bb, c = W[F[:, 0]], W[F[:, 1]], W[F[:, 2]]; d = (bb[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (bb[:, 1] - a[:, 1]); t = STRtree(shapely.polygons(np.stack([a, bb, c, a], 1)[:, :, :2])); q, k = t.query(shapely.points(X, Y), predicate='intersects'); v = abs(d[k]) > .02; q, k = q[v], k[v]; q, u = np.unique(q, return_index=True); k = k[u]
            s_ = ((X[q] - a[k, 0]) * (c[k, 1] - a[k, 1]) - (c[k, 0] - a[k, 0]) * (Y[q] - a[k, 1])) / d[k]; w_ = ((bb[k, 0] - a[k, 0]) * (Y[q] - a[k, 1]) - (X[q] - a[k, 0]) * (bb[k, 1] - a[k, 1])) / d[k]; cands.append((a[k, 2] * (1 - s_ - w_) + bb[k, 2] * s_ + c[k, 2] * w_, z[q], W, F, r))
        for h, zz, W, F, r in cands:
            m = np.ones(len(h), bool)
            for _ in range(5): A_ = np.c_[np.ones(m.sum()), h[m]]; k = np.linalg.lstsq(A_, zz[m], rcond=None)[0]; res = abs(k[0] + k[1] * h - zz); m = res <= max(np.percentile(res, 75), .1)
            err = np.percentile(res, 78)
            if .1 < k[1] < 1.3 and err < mejor[0] - .04: V = W.copy(); V[:, 2] = k[0] + k[1] * W[:, 2]; mejor = (err, (V, F, r))
        m = np.ones(len(X), bool); A_ = np.c_[np.ones(len(X)), X - X.mean(), Y - Y.mean()]
        for _ in range(5): k = np.linalg.lstsq(A_[m], z[m], rcond=None)[0]; res = abs(A_ @ k - z); m = res <= max(np.percentile(res, 75), .1)
        err = np.percentile(res, 78)
        if err < mejor[0] - .04 and np.hypot(*k[1:]) < .7: mejor = (err, malla(p, lambda x, y, k=k, a=X.mean(), c=Y.mean(): k[0] + k[1] * (x - a) + k[2] * (y - c), maxp=0, paso=60))
    return mejor[1] if mejor[0] < (1.5 if e['fuerte'] else .62 if e['p'].area < 700 else .8) else None

def uno(a):
    i, e, vec = a; p = e['p']
    try:
        if ZONA.contains(p):
            x, y = p.representative_point().coords[0]; c = np.asarray(p.exterior.coords); b = float(suelo(*c.T).min()); q = shapely.get_coordinates(p.buffer(-.8).segmentize(2)) if not p.buffer(-.8).is_empty else np.array([[x, y]]); alto = float(np.median(rej(LIM, *q.T)) - b)
            if alto < 1.7: return None                # ya no está, o es un patio
            cat = 'Catedral' in e['nombre']; m = None if cat else limpio(e, vec, b)
            if m is not None and m[0][:, 2].min() > b + 1.5: return i, *m, b, alto, 1
            V, F, r = malla(p, lambda x, y: rej(LIM, x, y, 0 if cat else 1), maxp=700 if cat else 260, tol=.14 if cat or p.area < 1200 else .2); return i, V, F, r, b, alto
        vv = tejado(e, vec); return i, *vv, None
    except Exception as x: return i, str(x)
PLANTA = 3.0
if __name__ == '__main__':
    E = lee(); T = STRtree([e['p'] for e in E]); print(len(E), 'edificios; desfase MDT–LiDAR', round(dif, 2), flush=True)
    # altura por planta, medida donde hay LiDAR
    k = [(float(np.median(rej(LIM, *shapely.get_coordinates(e['p'].buffer(-1)).T)) - suelo(*np.asarray(e['p'].exterior.coords).T).min()) - 1.5) / e['plantas'] for e in E if e['plantas'] and e['plantas'] > 1 and ZONA.contains(e['p']) and not e['p'].buffer(-1).is_empty]; PLANTA = float(np.median(k)); print('metros por planta', round(PLANTA, 2), len(k), flush=True)
    tareas = [(i, e, [E[j]['p'] for j in T.query(e['p'].buffer(1)) if j != i]) for i, e in enumerate(E)]
    import multiprocessing as mp
    with ProcessPoolExecutor(4, mp_context=mp.get_context('fork')) as ex: S = [s for s in ex.map(uno, tareas, chunksize=16) if s]
    mal = [s for s in S if len(s) == 2]; S = [s for s in S if len(s) > 2]; print(sum(len(s) > 6 for s in S), 'tejados limpios de los medidos'); print(len(S), 'hechos,', sum(s[5] is not None for s in S), 'con LiDAR,', len(mal), 'fallos', mal[:3], flush=True)
    # ---- piezas de la Ciudadela ----
    ns = lambda x, y: rej(LIM, x, y); pz = shapely.union_all(PLAZAS); fuerte = FUERTE.difference(pz); fuerte = max(shapely.get_parts(fuerte), key=lambda q: q.area); cuart = shapely.union_all([E[s[0]]['p'].buffer(1.2) for s in S if E[s[0]]['fuerte']]); obra = nd.distance_transform_edt
    def patio(x, y):           # bajo los cuarteles, el suelo, no su tejado
        d = shapely.contains_xy(cuart, x, y); return np.where(d, rej(SUE, x, y), ns(x, y))
    sm = nd.gaussian_filter(SUE, 1.); K = []
    PISTA = shapely.LineString([(700823, 4716357.3), (700890, 4716343.7)]).buffer(4)      # firme llano en el foso norte para el primer plano del ciervo
    def ss(x, y): x, y = np.asarray(x, float), np.asarray(y, float); return np.where(shapely.contains_xy(PISTA, x, y), 817.7, rej(sm, x, y))
    K.append((*malla(fuerte, patio, dentro=1.1, paso=3, tol=.17, maxp=5200), float(suelo(*np.asarray(FUERTE.exterior.buffer(3).exterior.coords).T).min()) - .5, 1))
    for q in PLAZAS: K.append((*malla(q, lambda x, y: np.full(len(x), float(np.percentile(rej(SUE, *shapely.get_coordinates(q.buffer(-1.2)).T), 20))), maxp=0), 812., 3))
    K.append((*malla(FOSO.difference(FUERTE.union(pz)), ss, dentro=2.8, paso=3, tol=.12, maxp=1500, gr=.5, orilla=2.8), 811., 2)); K.append((*malla(CAJA.difference(FOSO), ss, dentro=2., paso=3, tol=.14, maxp=3200, gr=1., orilla=2.), 814., 2))
    # ---- colores de fachada ----
    rng = np.random.default_rng(7); PAL = {'viejo': ['#cdb996', '#d9cbab', '#c9ae86', '#bfae92', '#e0d6c0', '#b99f7a', '#d8c09c', '#a99b84', '#e6dfcd', '#d2b48e'], 'nuevo': ['#ddd2bd', '#e3dccf', '#d3c4a8', '#cbb898', '#e8e2d6', '#c9b08c', '#d9c9a6', '#b98f70', '#a9745a'], 'stone': ['#a2947c', '#93866f', '#ada088'], 'brick': ['#9a5f45', '#a86c4f'], 'nave': ['#b9b7b0', '#a5a8a8', '#cfccc2']}
    hx = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]; viejo = P_('960,-70 930,-330 1080,-500 1290,-440 1380,-110 1290,70 1120,120 990,60'); V_, I_, An, Bd = [], [], [], []
    for s in S:
        e = E[s[0]]; c = e['p'].centroid; m = e['mat'] or ''; piedra = e['fuerte'] or m == 'stone' or 'atedral' in e['nombre'] or 'glesia' in e['nombre'] or 'Torre' in e['nombre']; nave = e['p'].area > 1500 and (e['plantas'] or 1) <= 2 or e['clase'] in ('industrial', 'warehouse')
        col = hx(rng.choice(PAL['stone' if piedra else 'brick' if m == 'brick' else 'nave' if nave else 'viejo' if viejo.contains(c) else 'nuevo'])); kind = 5 if 'atedral' in e['nombre'] else 6 if piedra else 7 if nave else 4 if viejo.contains(c) else 8      # 4 casco viejo, 8 ensanche
        V_.append(s[1]); I_.append(s[2]); An.append(s[3]); Bd.append((s[4], kind, *col))
    for v, f, r, b, kind in K: V_.append(v); I_.append(f); An.append(r); Bd.append((b, kind, 150, 135, 110))
    print('vértices', sum(map(len, V_)), 'triángulos', sum(map(len, I_)), 'paredes', sum(map(sum, An)), flush=True)
    # ---- chimeneas y casetones: lo que asoma del plano del tejado ----
    sal = SUP - LIM; lab, n = nd.label((sal > .55) & (sal < 4)); ob = nd.find_objects(lab); U = shapely.union_all([E[s[0]]['p'].buffer(-.7) for s in S if s[5] is not None and not E[s[0]]['fuerte']]); shapely.prepare(U); CH = []
    for q, sl in enumerate(ob):
        h, w = (sl[0].stop - sl[0].start) / 2, (sl[1].stop - sl[1].start) / 2; x, y = LX + (sl[1].start + sl[1].stop) / 4, LY - (sl[0].start + sl[0].stop) / 4
        if max(h, w) > 3 or not shapely.contains_xy(U, x, y): continue
        CH.append((x, y, float(SUP[sl].max()), max(.5, w * .8), max(.5, h * .8)))
    for s in S:
        if s[5] is None and E[s[0]]['p'].area > 60:
            i = E[s[0]]['p'].buffer(-1.5)
            for _ in range(int(rng.integers(1, 4))):
                if i.is_empty: break
                x0, y0, x1, y1 = i.bounds; x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
                if i.contains(Point(x, y)): CH.append((x, y, float(s[1][:, 2].max()) + .5, .7, .9))
    # ---- árboles: copa y altura medidas; fuera del LiDAR, los que se ven en la foto ----
    AR = []; k = nd.gaussian_filter(COP, 1.2); pico = (k == nd.maximum_filter(k, footprint=np.hypot(*np.mgrid[-5:6, -5:6]) <= 5.2)) & (k > 2.6); yy, xx = np.nonzero(pico); ed = nd.distance_transform_edt(COP > 1.8) / 2; U2 = shapely.union_all([E[s[0]]['p'] for s in S]); shapely.prepare(U2)
    x, y = LX + xx / 2 + .25, LY - yy / 2 - .25; ok = ~shapely.contains_xy(U2, x, y) & ~shapely.contains_xy(FUERTE, x, y)
    for x, y, h, r in zip(x[ok], y[ok], COP[yy, xx][ok], ed[yy, xx][ok]): AR.append((x, y, min(h, 26), float(np.clip(max(r * .8, h * .2 + .7), 1.3, 5.5))))
    n = len(AR)
    for x, y, r, _ in json.load(open(f'{D}/arboles.json')):
        if not ZONA.contains(Point(x, y)): AR.append((x, y, 2.2 + r * 2.1, r))
    print(len(CH), 'chimeneas;', n, 'árboles medidos y', len(AR) - n, 'de la foto', flush=True)
    # ---- relieve: pueblo a 10 m, valle a 50 m, horizonte a 400 m ----
    gx, gy = np.meshgrid(699500 + np.arange(301) * 10., 4717700 - np.arange(301) * 10.); near = suelo(gx, gy); f25 = rasterio.open(f'{D}/mdt_far.tif').read(1).astype(float); gx, gy = np.meshgrid(694000 + np.arange(321) * 50., 4718000 - np.arange(321) * 50.); far = nd.map_coordinates(nd.gaussian_filter(f25, .5), [(4719000 - gy) / 25 - .5, (gx - 693000) / 25 - .5], order=1)
    f200 = rasterio.open(f'{D}/mdt_out.tif').read(1).astype(float); f200[f200 < 100] = 700; gx, gy = np.meshgrid(672000 + np.arange(166) * 400., 4738000 - np.arange(166) * 400.); out = nd.map_coordinates(f200, [(4740000 - gy) / 200 - .5, (gx - 670000) / 200 - .5], order=1)
    # ---- a un fichero: enteros en diferencias, para que gzip los deje en nada ----
    J, blob = {'o': O, 'gar': [[round(700000 + a - O[0], 2), round(O[1] - 4716000 - b, 2), round(float(rej(LIM, [700000 + a], [4716000 + b])[0]) - O[2], 2)] for a, b in GAR]}, bytearray()
    def mete(n, a, t, d=True):
        a = np.asarray(np.round(a)).astype(np.int64).ravel(); a = np.diff(a, prepend=0) if d else a; w = np.dtype(t); b = (a & ((1 << 8 * w.itemsize) - 1)).astype(w).view(np.uint8).reshape(-1, w.itemsize).T.tobytes(); J[n] = [len(blob), len(a), w.itemsize, int(d)]; blob.extend(b)
    v = np.concatenate(V_); mete('x', (v[:, 0] - O[0] + 1600) * 20, 'u2'); mete('z', (O[1] - v[:, 1] + 1600) * 20, 'u2'); mete('y', (v[:, 2] - O[2] + 200) * 50, 'u2'); mete('nv', [len(q) for q in V_], 'u2'); mete('nt', [len(q) for q in I_], 'u2'); mete('t', np.concatenate(I_), 'u2')
    mete('na', [len(q) for q in An], 'u2', False); mete('a', np.concatenate(An), 'u2', False); b = np.array(Bd); mete('base', (b[:, 0] - O[2] + 200) * 50, 'u2'); mete('col', b[:, 1:], 'u1', False)
    def orden(L): L = np.array(L); return L[np.lexsort((L[:, 0], (L[:, 1] // 40)))]
    c = orden(CH); mete('cx', (c[:, 0] - O[0] + 1600) * 20, 'u2'); mete('cz', (O[1] - c[:, 1] + 1600) * 20, 'u2'); mete('cy', (c[:, 2] - O[2] + 200) * 50, 'u2'); mete('cs', c[:, 3:] * 20, 'u1', False)
    c = orden(AR); mete('ax', (c[:, 0] - O[0] + 1600) * 10, 'u2'); mete('az', (O[1] - c[:, 1] + 1600) * 10, 'u2'); mete('ah', c[:, 2] * 8, 'u1', False); mete('ar', c[:, 3] * 30, 'u1', False)
    mete('near', (near - 600) * 20, 'u2'); mete('far', (far - 300) * 10, 'u2'); mete('out', out, 'u2')
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{A}/ana-jaca.bin', 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + bytes(blob), 9)); import os; print(os.path.getsize(f'{A}/ana-jaca.bin') // 1024, 'KB')
