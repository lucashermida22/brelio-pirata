#!/usr/bin/env python3
"""Viste las paredes del valle con acantilados escaneados de verdad (Poly Haven, CC0).
  python3 acantilados.py CARPETA_VALLE CARPETA_ESCANEOS SALIDA plano.json [otro-plano.json …]

Cada pieza es un trozo de escaneo, a veces en espejo, algo girado y a otro tamaño. Se le quita su pendiente, sigue la de la pared y
hunde los bordes en ella, así que entre dos piezas queda una grieta y no una costura. Lleva los triángulos que pide su distancia a la
cámara, y al final solo se guarda lo que se ve. La luz se vuelve a calcular para la forma nueva. Sale acantilados.pack, igual que valle.pack."""
import gzip, json, os, struct, sys, time
from multiprocessing import Pool

import fast_simplification
import numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../motor/webgpu/arboles/tools'))
from modelo import Modelo  # noqa: E402

D, PH, OUT, *PLANOS = sys.argv[1:]
T0 = time.time()
r = np.random.default_rng(12)
# escaneo: ancho del trozo que se coge (m), cuánto se usa
ESCANEOS = {'coastal_cliff_02': (13, 3), 'namaqualand_cliff_02': (11, 3), 'rock_face_01': (5, 2.5), 'rock_face_02': (3, 2), 'coastal_cliff_01': (16, 1.5), 'mountainside': (10.5, 1.2)}
PIXEL = 1440 / 2 / np.tan(np.radians(20))      # píxeles por metro a un metro, a 3440 × 1440
LADO_TRI = 9.      # píxeles por lado de triángulo
RAYOS = 64
LUZ_MAX = 6.


def di(*a): print(f'{time.time() - T0:4.0f} s', *a, flush=True)


def escena(*mallas):
    s = rs.EmbreeScene()
    V = np.concatenate([m[0] for m in mallas]); o = np.cumsum([0] + [len(m[0]) for m in mallas]); I = np.concatenate([m[1] + a for m, a in zip(mallas, o)])
    TriangleMesh(s, V.astype(np.float32), I.astype(np.int32)); return s


def lanza(s, O, d, **k): return s.run(np.ascontiguousarray(O, np.float32), np.ascontiguousarray(d, np.float32), **k)


def normales(V, I):
    c = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); n = np.zeros_like(V)
    for k in range(3):
        for j in range(3): n[:, j] += np.bincount(I[:, k], c[:, j], len(V))
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


# ---- valle ----
b = gzip.open(f'{D}/valle.pack').read(); n = struct.unpack('<I', b[4:8])[0]; C = json.loads(b[8:8 + n]); nv, ni = C['nv'], C['ni']; o = 8 + n
VB = np.frombuffer(b, np.uint8, nv * 20, o).reshape(nv, 20)
VV = VB[:, :6].copy().view(np.uint16).reshape(nv, 3) / 65535. * np.array(C['s']) + np.array(C['lo'])
VI = np.frombuffer(b, np.uint32, ni, o + nv * 20).reshape(-1, 3).astype(np.int64); VN = normales(VV, VI); VF = np.cross(VV[VI[:, 1]] - VV[VI[:, 0]], VV[VI[:, 2]] - VV[VI[:, 0]]); VF /= np.maximum(np.linalg.norm(VF, axis=1, keepdims=True), 1e-12)
J = json.load(open(f'{D}/valle.json')); SOL = np.array(J['sol']['dir']); CASC = J['cascadas']; sV = escena((VV, VI)); di('valle', len(VI))


def camaras(cada):
    for f in PLANOS:
        c = json.load(open(f))['camara']
        for k in range(0, len(c['pos']), cada): yield np.array(c['pos'][k]), np.array(c['target'][k]), c['fov'][k]


def rayos(p, t, fov, W, H):
    f = t - p; f /= np.linalg.norm(f); x = np.cross(f, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(x, f); a = np.tan(np.radians(fov / 2)) * 1.06
    X, Y = np.meshgrid(np.arange(W), np.arange(H)); X = ((X + r.random(X.shape)) / W * 2 - 1) * a * 2.4; Y = (1 - (Y + r.random(Y.shape)) / H * 2) * a
    d = (f + X[..., None] * x + Y[..., None] * y).reshape(-1, 3); return np.repeat(p[None], len(d), 0), d / np.linalg.norm(d, axis=1, keepdims=True)


def junto_agua(P):
    """1 donde cae el agua: ahí la roca nueva no sobresale."""
    s = np.zeros(len(P))
    for c in CASC:
        q = P[:, [0, 2]] - [c['x'], c['z']]; l = np.abs(q @ [c['dz'], -c['dx']]); f = np.abs(q @ [c['dx'], c['dz']])
        s = np.maximum(s, np.clip((c['ancho'] / 2 + 4.5 - l) / 3.5, 0, 1) * (f < 30) * (P[:, 1] < c['y'] + 8))
    return s


# ---- dónde hace falta: paredes que ve la cámara ----
P, N, L = [], [], []
for p, t, fov in camaras(15):
    O, d = rayos(p, t, fov, 260, 110); h = lanza(sV, O, d); e = lanza(sV, O, d, query='DISTANCE'); m = h >= 0
    q = O[m] + d[m] * e[m, None]; g = VF[h[m]]; g = g * -np.sign((g * d[m]).sum(1, keepdims=True)); k = (np.abs(g[:, 1]) < .72) & (q[:, 1] > 1) & (e[m] < 520)
    P.append(q[k]); N.append(g[k]); L.append(e[m][k])
P, N, L = np.concatenate(P), np.concatenate(N), np.concatenate(L); di('puntos de pared vistos', len(P), 'distancia', np.percentile(L, [1, 10, 50, 90]).round())
arb = cKDTree(P)

# ---- escaneos: trozos con su forma suelta (sin la pendiente) y su borde ----
GR = 96


def prepara(nombre, ancho):
    m = Modelo(PH, nombre); V, I = [], []; o = 0
    for me in m.g['meshes']:
        for p in me['primitives']: v = m.acceso(p['attributes']['POSITION']).astype(np.float64); V.append(v); I.append(m.acceso(p['indices']).reshape(-1, 3).astype(np.int64) + o); o += len(v)
    V = np.concatenate(V); I = np.concatenate(I); _, a, q = np.unique(np.round(V * 2000).astype(np.int64), axis=0, return_index=True, return_inverse=True); V = V[a]; I = q.ravel()[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    lo, hi = V.min(0), V.max(0); T = []; libre = hi[0] - lo[0] - ancho
    for x in np.linspace(lo[0], hi[0] - ancho, max(1, int(round(libre / ancho * 1.6)) + 1)) if libre > .5 else [lo[0]]:
        c = V[I].mean(1); J_ = I[(c[:, 0] > x) & (c[:, 0] < x + ancho)]; u, q = np.unique(J_, return_inverse=True); v = V[u]; J_ = q.reshape(-1, 3); al = v[:, 1].max() - v[:, 1].min(); an = min(ancho, hi[0] - lo[0])
        v = v - [x + an / 2, v[:, 1].min() + al / 2, 0]; A = np.c_[v[:, 0], v[:, 1], np.ones(len(v))]; k = np.linalg.lstsq(A, v[:, 2], rcond=None)[0]; v[:, 2] -= A @ k
        # qué parte del rectángulo cubre de verdad, y a qué distancia queda el borde
        g = np.zeros((GR, GR)); cx = np.clip(((v[:, 0] / an + .5) * GR).astype(int), 0, GR - 1); cy = np.clip(((v[:, 1] / al + .5) * GR).astype(int), 0, GR - 1); g[cy, cx] = 1; g = gaussian_filter(g, 1.) > .2
        ru = gaussian_filter(r.standard_normal((GR, GR)), 7); ru /= ru.std(); yy, xx = np.mgrid[-1:1:GR * 1j, -1:1:GR * 1j]; g &= (np.abs(xx) ** 3 + np.abs(yy) ** 3) < .93 + .09 * ru
        g = np.pad(g, 1); bo = distance_transform_edt(g, sampling=(al / GR, an / GR))[1:-1, 1:-1]
        T.append(dict(n=nombre, V=v, I=J_, an=an, al=al, bo=bo, niveles={}, area=np.linalg.norm(np.cross(v[J_[:, 1]] - v[J_[:, 0]], v[J_[:, 2]] - v[J_[:, 0]]), axis=1).sum() / 2, N=normales(v, J_)))
    return T


TROZOS = [prepara(n_, w) for n_, (w, _) in ESCANEOS.items()]; PESO = np.array([p for _, p in ESCANEOS.values()]); PESO = PESO / PESO.sum(); di('trozos', [(t[0]['n'], len(t), round(t[0]['al'], 1)) for t in TROZOS])


def nivel(t, tri):
    """El escaneo con unos `tri` triángulos; las normales, las del original."""
    tri = max(400, min(len(t['I']), tri)); k = int(round(np.log2(tri) * 2))
    if k not in t['niveles']:
        q = min(1, 2 ** (k / 2) / len(t['I']))
        if q > .93: t['niveles'][k] = (t['V'], t['I'], t['N'])
        else:
            v, i = fast_simplification.simplify(t['V'].astype(np.float32), t['I'].astype(np.int32), 1 - q); v = v.astype(np.float64); t['niveles'][k] = (v, i.astype(np.int64), t['N'][cKDTree(t['V']).query(v)[1]])
    return t['niveles'][k]


def coloca(c, no, dist, t, esc, espejo, rol):
    """Una pieza en el punto `c` de la pared, que mira hacia `no`. Devuelve vértices, caras y normales, o nada si ahí no cabe."""
    f = np.array([no[0], 0, no[2]]); f /= np.linalg.norm(f); x = np.array([f[2], 0, -f[0]]); y = np.array([0, 1., 0]); co, se = np.cos(rol), np.sin(rol); X = x * co + y * se; Y = y * co - x * se
    W, H = t['an'] * esc, t['al'] * esc; g = np.linspace(-.5, .5, 40); U, Q = np.meshgrid(g * W, g * H); fu = 14.
    O = (c + f * fu + U[..., None] * X + Q[..., None] * Y).reshape(-1, 3); d = np.repeat(-f[None], len(O), 0); e = lanza(sV, O, d, query='DISTANCE'); h = lanza(sV, O, d)
    m = ((h >= 0) & (e < 34) & (e > .2)).reshape(40, 40)
    if m.mean() < .35: return None
    w = np.where(m, fu - e.reshape(40, 40), 0.); s = (3.2 / (H / 39), 3.2 / (W / 39)); k = gaussian_filter(m.astype(float), s) + 1e-6; b_ = gaussian_filter(w, s) / k; dv = np.sqrt(np.maximum(gaussian_filter((w - b_) ** 2 * m, s) / k, 0))
    fal = distance_transform_edt(np.pad(m, 1, constant_values=True), sampling=(H / 39, W / 39))[1:-1, 1:-1]      # lejos de los huecos de la pared
    base = b_ + np.minimum(dv, 2.5) * .75; gy, gx = np.gradient(base, H / 39, W / 39); pp = (c + U[..., None] * X + Q[..., None] * Y + f * w[..., None]).reshape(-1, 3); ag = junto_agua(pp).reshape(40, 40)
    ed = LADO_TRI * dist / PIXEL; v, i, nn = nivel(t, t['area'] * esc * esc / (.433 * ed * ed)); v = v.copy(); nn = nn.copy()
    if espejo: v[:, 0] *= -1; nn[:, 0] *= -1; i = i[:, ::-1]
    bx = np.array([(v[:, 1] / t['al'] + .5) * GR - .5, ((-v[:, 0] if espejo else v[:, 0]) / t['an'] + .5) * GR - .5]); bo = map_coordinates(t['bo'], bx, order=1, mode='nearest') * esc; v = v * esc
    cg = np.array([(v[:, 1] / H + .5) * 39, (v[:, 0] / W + .5) * 39]); en = lambda a: map_coordinates(a, cg, order=1, mode='nearest')
    an = .16 * min(W, H); k = np.clip(np.minimum(bo, en(fal)) / an, 0, 1); k = k * k * (3 - 2 * k); hu = (1 - k) * (.12 * min(W, H) + 1.5) + en(ag) * 7.
    q = c + v[:, :1] * X + v[:, 1:2] * Y + f * (v[:, 2] + en(base) - hu + .35)[:, None]
    nw = nn[:, 2:3]; nl = np.c_[nn[:, 0:1] - en(gx)[:, None] * nw, nn[:, 1:2] - en(gy)[:, None] * nw, nw]; no_ = nl[:, :1] * X + nl[:, 1:2] * Y + nl[:, 2:] * f; no_ /= np.linalg.norm(no_, axis=1, keepdims=True)
    i = i[(hu[i] < .12 * min(W, H) + 1.).any(1) & (bo[i] > 0).any(1)]
    if len(i) < 50: return None
    u, z = np.unique(i, return_inverse=True); return q[u], z.reshape(-1, 3), no_[u]


# ---- colocación: hasta cubrir lo que se ve ----
libre = np.ones(len(P), bool); PZ = []; usos = {}; intento = 0
while libre.mean() > .03 and intento < 1600:
    intento += 1; j = r.choice(np.flatnonzero(libre)); c = P[j]; ce = arb.query_ball_point(c, 9.); no = N[ce].mean(0)
    if np.hypot(no[0], no[2]) < .25: libre[arb.query_ball_point(c, 2.)] = False; continue
    dist = np.percentile(L[ce], 5); ancho = np.clip(dist * .5, 20, 70) * r.uniform(.8, 1.3); es = r.choice(len(TROZOS), p=PESO); ti = min(r.permutation(len(TROZOS[es])), key=lambda k: usos.get((es, k), 0)); t = TROZOS[es][ti]; esc = min(ancho / t['an'], 8.5)
    z = coloca(c, no, dist, t, esc, r.random() < .5, r.normal(0, .07)); R = .36 * esc * np.array([t['an'], t['al']])
    f = np.array([no[0], no[2]]) / np.hypot(no[0], no[2]); ce = np.array(arb.query_ball_point(c, R.max())); q = P[ce] - c; dentro = (q[:, 0] * f[1] - q[:, 2] * f[0]) ** 2 / R[0] ** 2 + q[:, 1] ** 2 / R[1] ** 2 < 1; libre[ce[dentro]] = False; libre[j] = False
    if z is None: continue
    usos[es, ti] = usos.get((es, ti), 0) + 1; PZ.append(z)
o = np.cumsum([0] + [len(z[0]) for z in PZ]); V = np.concatenate([z[0] for z in PZ]); I = np.concatenate([z[1] + a for z, a in zip(PZ, o)]); N = np.concatenate([z[2] for z in PZ]); de = np.repeat(np.arange(len(PZ)), [len(z[1]) for z in PZ])
di(len(PZ), 'piezas', len(I), 'triángulos', 'sin cubrir', round(libre.mean(), 3))

# ---- solo lo que se ve ----
sT = escena((VV, VI), (V, I)); no_v = len(VI); vis = np.zeros(len(I), bool); cub = [0, 0]
for p, t, fov in camaras(9):
    h = lanza(sT, *rayos(p, t, fov, 1500, 628)); h = h[h >= 0]; cub[0] += (h >= no_v).sum(); cub[1] += len(h); vis[h[h >= no_v] - no_v] = True
di('visibles', vis.sum(), f'la roca nueva es el {100 * cub[0] / cub[1]:.0f} % de lo que se ve de roca')
m = np.zeros(len(V), bool); m[I[vis]] = True
q = m[I].any(1); I = I[q]; de = de[q]; u, z = np.unique(I, return_inverse=True); I = z.reshape(-1, 3); V, N = V[u], N[u]; di('quedan', len(I), 'triángulos', len(V), 'vértices')

# ---- luz: cielo y rebote para la forma nueva (como en malla.py) ----
v_, k_ = cKDTree(VV).query(V, workers=-1); mat = VB[k_, 16:20]; ALB = np.array([.20, .185, .155]); E_SOL = np.array([1., .70, .42]) * 10.
Ev = (VB[:, 12:15] / 255.) ** 2 * C['lmax']; sol = (lanza(sV, VV + VN * .4, np.repeat(SOL[None], nv, 0)) < 0) * np.clip(VN @ SOL, 0, 1); Bv = ((Ev + sol[:, None] * E_SOL) * ALB).astype(np.float32)


def cielo(d):
    y = np.clip(d[:, 1:2], 0, 1); mu = np.clip(d @ SOL, 0, 1)[:, None]; return (np.array([.62, .80, 1.15]) * (.75 + .25 * y) + np.array([.55, .42, .28]) * (1 - y) ** 4 + np.array([2.2, 1.5, .85]) * mu ** 8) * .95


def ini(): G['s'] = escena((VV, VI), (V, I))


G = {}; Bt = np.concatenate([Bv[VI[:, 0]], Bv[k_[I[:, 0]]]])


def tira(a):
    i0, i1 = a; g = np.random.default_rng(i0); p, nn = V[i0:i1], N[i0:i1]; k = len(p); T = np.where(np.abs(nn[:, 1:2]) > .9, [1., 0, 0], [0, 1., 0]); A = np.cross(T, nn); A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(nn, A)
    u = (np.arange(RAYOS)[None] + g.random((k, RAYOS))) / RAYOS; w = (np.arange(RAYOS)[None] * .61803 + g.random((k, 1))) % 1 * 2 * np.pi; R = np.sqrt(u)
    d = (A[:, None] * (R * np.cos(w))[..., None] + B[:, None] * (R * np.sin(w))[..., None] + nn[:, None] * np.sqrt(1 - u)[..., None]).reshape(-1, 3); h = lanza(G['s'], np.repeat(p + nn * .1, RAYOS, 0), d)
    c = np.where(h[:, None] >= 0, Bt[np.maximum(h, 0)], cielo(d)); return c.reshape(k, RAYOS, 3).mean(1).astype(np.float32), (h < 0).reshape(k, RAYOS).mean(1)


with Pool(os.cpu_count(), ini) as pool: R = pool.map(tira, [(i, min(i + 5000, len(V))) for i in range(0, len(V), 5000)])
E = np.concatenate([x[0] for x in R]); ab = np.concatenate([x[1] for x in R]); di('luz', np.percentile(E, [5, 50, 95], axis=0).round(2).tolist())

# ---- salida, con el formato de recorta.py ----
def octa(n): n = n / np.abs(n).sum(1, keepdims=True); q = np.where(n[:, 1:2] >= 0, n[:, [0, 2]], (1 - np.abs(n[:, [2, 0]])) * np.where(n[:, [0, 2]] >= 0, 1, -1)); return np.ascontiguousarray(np.round(q * 32767).astype(np.int16))


vb = np.zeros((len(V), 20), np.uint8); lo = V.min(0); s = V.max(0) - lo; vb[:, :6] = np.ascontiguousarray(np.round((V - lo) / s * 65535).astype(np.uint16)).view(np.uint8).reshape(-1, 6); vb[:, 8:12] = octa(N).view(np.uint8).reshape(-1, 4); vb[:, 12:15] = np.round(np.sqrt(np.clip(E / LUZ_MAX, 0, 1)) * 255); vb[:, 15] = np.round(ab * 255); vb[:, 16:20] = mat
vb0 = vb; Vs, Is, tr = [], [], []; base = 0; oi = 0
for k in np.unique(de):
    J_ = I[de == k]; u, z = np.unique(J_.ravel(), return_inverse=True); z = z.ravel(); pr = np.full(len(u), len(z)); np.minimum.at(pr, z, np.arange(len(z))); od = np.argsort(pr); rk = np.empty(len(u), int); rk[od] = np.arange(len(u)); J_ = rk[z] + base
    tr.append(dict(i=oi, n=len(J_), lo=V[u].min(0).round(1).tolist(), hi=V[u].max(0).round(1).tolist())); oi += len(J_); Is.append(J_); Vs.append(vb[u[od]]); base += len(u)
vb = np.concatenate(Vs); ib = np.concatenate(Is)


def dif(a): return np.diff(a.astype(np.int64), axis=0, prepend=0)


pos = dif(vb[:, :6].copy().view(np.uint16).reshape(-1, 3)).astype(np.uint16); luz = dif(vb[:, 12:16]).astype(np.uint8); mas = dif(vb[:, 16:20]).astype(np.uint8); d = np.diff(ib.astype(np.int64), prepend=0).astype(np.int32); zz = ((d << 1) ^ (d >> 31)).astype(np.uint32)
bl = b''.join(pos[:, k].astype('<u2').view(np.uint8).reshape(-1, 2)[:, j].tobytes() for k in range(3) for j in (0, 1)) + b''.join(vb[:, k].tobytes() for k in (9, 11)) + b''.join(luz[:, k].tobytes() for k in range(4)) + b''.join(mas[:, k].tobytes() for k in range(4)) + b''.join(zz.view(np.uint8).reshape(-1, 4)[:, j].tobytes() for j in range(4))
c = json.dumps(dict(nv=len(vb), ni=len(ib), lo=lo.tolist(), s=s.tolist(), lmax=LUZ_MAX, trozos=tr, relieve=0), separators=(',', ':')).encode(); c += b' ' * (-len(c) % 4)
with gzip.open(f'{OUT}/acantilados.pack', 'wb', 9) as f: f.write(b'VAL2' + struct.pack('<I', len(c)) + c + bl)
np.savez(f'{D}/acantilados.npz', V=V.astype(np.float32), I=I.astype(np.int32), N=N.astype(np.float32), L=vb0[:, 12:15], C=vb0[:, [16, 17, 15]])      # para que la siembra apoye las plantas en la roca nueva
di(os.path.getsize(f'{OUT}/acantilados.pack') / 1e6, 'MB')
