"""El pavo capataz de la Sagrada Família: pavo bronceado con casco y chaleco, esculpido con funciones de distancia, emplumado pluma a pluma y animado aquí.
Sin modelos ni fotos de nadie. Escribe assets/sagrada-pavo.pack.
  uv venv v && uv pip install --python v/bin/python bpy==5.3.1 numpy scipy scikit-image && v/bin/python animations/selecciones/tools/sagrada_pavo.py
Metros, +Y arriba, mira a +Z, dedos en y = 0. Mide 1,13 m hasta la coronilla. Las alas hacen de brazos: tres juegos de plumas remeras hacen de dedos.
Color de vértice: piel = (cabeza azul→roja, pico, pata, oclusión) · plumas = (tipo×40, azar, tono, oclusión) · duro = (material×20, …).
"""
import os, sys
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sagrada-pavo.pack'); V = lambda *a: np.array(a, float); TAU = 2 * np.pi
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
s_ = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

# ---- esqueleto en reposo: alas abiertas a los lados y cola desplegada ----
J = dict(pelvis=V(0, .500, -.110), torax=V(0, .600, .000), c1=V(0, .735, .100), c2=V(0, .805, .125), c3=V(0, .875, .128), c4=V(0, .940, .118), cabeza=V(0, 1.005, .118), pico=V(0, 1.000, .180), moco=V(0, 1.026, .176), papada=V(0, .968, .165), lid=V(0, 1.026, .150), cola=V(0, .520, -.250))
HUESOS = ['pelvis', 'torax', 'c1', 'c2', 'c3', 'c4', 'cabeza', 'pico', 'moco', 'papada', 'lid', 'cola'] + [f'aba{i}' for i in range(7)]
for s, l in ((1, 'I'), (-1, 'D')):
    J.update({'hombro' + l: V(.128 * s, .690, .045), 'codo' + l: V(.300 * s, .680, .015), 'muneca' + l: V(.470 * s, .695, .030), 'punta' + l: V(.560 * s, .695, .025), 'cad' + l: V(.080 * s, .450, -.070), 'rod' + l: V(.105 * s, .345, .055), 'corv' + l: V(.088 * s, .215, -.060), 'pie' + l: V(.088 * s, .030, .000)})
    HUESOS += [f'{h}{l}' for h in ('humero', 'ante', 'mano', 'r1', 'r2', 'r3', 'muslo', 'pierna', 'tarso', 'dedos')]
IX = {n: i for i, n in enumerate(HUESOS)}
ABA = np.radians(np.linspace(-102, 102, 7)); EJE = nrm(V(0, .50, -.866)); ALZA = nrm(V(0, .866, .50))      # abanico: gira alrededor de EJE; ALZA es la pluma central
PIV = {'pelvis': 'pelvis', 'torax': 'torax', 'c1': 'c1', 'c2': 'c2', 'c3': 'c3', 'c4': 'c4', 'cabeza': 'cabeza', 'pico': 'pico', 'moco': 'moco', 'papada': 'papada', 'lid': 'lid', 'cola': 'cola', **{f'aba{i}': 'cola' for i in range(7)}}
for l in 'ID': PIV.update({'humero' + l: 'hombro' + l, 'ante' + l: 'codo' + l, 'mano' + l: 'muneca' + l, 'r1' + l: 'muneca' + l, 'r2' + l: 'muneca' + l, 'r3' + l: 'muneca' + l, 'muslo' + l: 'cad' + l, 'pierna' + l: 'rod' + l, 'tarso' + l: 'corv' + l, 'dedos' + l: 'pie' + l})

# ---- escultura ----
class Campo:
    def __init__(s, lo, hi, h): s.lo, s.h = V(*lo), h; s.dim = np.ceil((V(*hi) - s.lo) / h).astype(int); s.ej = [s.lo[k] + h * np.arange(s.dim[k]) for k in range(3)]; s.d = np.full(s.dim, .3, np.float32)
    def zona(s, a, b, m):
        lo, hi = np.minimum(a, b) - m, np.maximum(a, b) + m; i0 = np.clip(((lo - s.lo) / s.h).astype(int), 0, s.dim); i1 = np.clip(((hi - s.lo) / s.h).astype(int) + 1, 0, s.dim); S = tuple(slice(p, q) for p, q in zip(i0, i1)); return S, np.meshgrid(*[s.ej[k][S[k]] for k in range(3)], indexing='ij', sparse=True)
    def une(s, S, d, k): q = s.d[S]; h = np.maximum(k - np.abs(q - d), 0) / k; s.d[S] = np.minimum(q, d) - h * h * k * .25
    def cono(s, a, b, ra, rb, k=.02, ax=1.):
        a, b = V(*a), V(*b); S, (x, y, z) = s.zona(a, b, max(ra, rb) / min(ax, 1) + k + .02); w = b - a; px, py, pz = x - a[0], y - a[1], z - a[2]; t = np.clip((px * w[0] + py * w[1] + pz * w[2]) / (w @ w), 0, 1); s.une(S, ((np.sqrt(((px - t * w[0]) / ax) ** 2 + (py - t * w[1]) ** 2 + (pz - t * w[2]) ** 2) - (ra + (rb - ra) * t)) * min(ax, 1)).astype(np.float32), k)
    def _elip(s, c, r, k, inc):
        c, r = V(*c), V(*r); m = r.max(); S, (x, y, z) = s.zona(c, c, m + k + .02); px, py, pz = x - c[0], y - c[1], z - c[2]; C, D = np.cos(inc), np.sin(inc); py, pz = py * C + pz * D, -py * D + pz * C; a = np.sqrt((px / r[0]) ** 2 + (py / r[1]) ** 2 + (pz / r[2]) ** 2); g = np.sqrt((px / r[0] ** 2) ** 2 + (py / r[1] ** 2) ** 2 + (pz / r[2] ** 2) ** 2) + 1e-6; return S, (a * (a - 1) / g).astype(np.float32)
    def pon(s, c, r, k=.02, inc=0.): S, d = s._elip(c, r, k, inc); s.une(S, d, k)
    def quita(s, c, r, k=.006, inc=0.): S, d = s._elip(c, r, k, inc); o = s.d[S]; h = np.maximum(k - np.abs(o + d), 0) / k; s.d[S] = np.maximum(o, -d) + h * h * k * .25
    def malla(s, d=None, iso=0.): p, f, _, _ = marching_cubes(s.d if d is None else d, iso, spacing=(s.h,) * 3); p = p + s.lo; f = f[:, ::-1].astype(int); return (p, f) if np.einsum('ij,ij->i', p[f[:, 0]], np.cross(p[f[:, 1]], p[f[:, 2]])).sum() > 0 else (p, f[:, ::-1])
    def en(s, p, d=None): return map_coordinates(s.d if d is None else d, ((p - s.lo) / s.h).T, order=1, mode='nearest')
# tronco: pechuga honda y alta, vientre que se recoge hacia la cola, muslos gordos
cu = Campo((-.28, .10, -.42), (.28, .92, .34), .004)
cu.pon((0, .600, .045), (.150, .165, .150), inc=.35); cu.pon((0, .520, -.070), (.142, .130, .165), k=.09, inc=.45); cu.pon((0, .660, -.045), (.115, .110, .120), k=.08); cu.cono((0, .54, -.17), J['cola'] + V(0, 0, -.02), .075, .036, k=.07); cu.cono((0, .690, .060), J['c2'], .085, .046, k=.06); cu.cono(J['c2'], J['c3'], .044, .038, k=.03)
for s, l in ((1, 'I'), (-1, 'D')): cu.cono(J['cad' + l] + V(-.01 * s, .02, 0), J['rod' + l], .078, .046, k=.04); cu.cono(J['rod' + l], J['corv' + l] * .75 + J['rod' + l] * .25, .044, .021, k=.03); cu.pon(J['hombro' + l] + V(-.02 * s, -.01, 0), (.045, .055, .060), k=.05)
cu.d = np.maximum(cu.d, cu.ej[1][None, :, None] - .770).astype(np.float32)      # el cuello de arriba es de la malla de la cabeza
# patas: tarso escamado, tres dedos delante, uno detrás y espolón
pa = Campo((-.19, -.01, -.16), (.19, .30, .17), .0028)
for s, l in ((1, 'I'), (-1, 'D')):
    c, p = J['corv' + l], J['pie' + l]; pa.cono(J['rod' + l] * .35 + c * .65, c, .019, .0165, k=.01); pa.pon(c, (.0175, .020, .020), k=.012); pa.cono(c, p, .0125, .0130, k=.010); pa.pon(p, (.019, .017, .020), k=.012)
    for a, L in ((-.42, .098), (.02, .118), (.46, .096), (3.05, .050)):
        d = V(np.sin(a) * s if a < 3 else 0, 0, np.cos(a)); q = p + V(0, -.012, 0); m = q + d * L * .5 + V(0, .003, 0); e = q + d * L; e[1] = .009; pa.cono(q, m, .0125, .0100, k=.006); pa.pon(m, (.0112, .0100, .0112), k=.004); pa.cono(m, e, .0095, .0078, k=.004); pa.cono(e, e + d * .020 + V(0, -.006, 0), .0062, .0018, k=.003)
    pa.cono(c * .35 + p * .65 + V(0, 0, -.008), c * .35 + p * .65 + V(0, .006, -.034), .0070, .0015, k=.004)
# cabeza y cuello pelados: ceño, pico, moco colgando por un lado, papada y carúnculas
ca = Campo((-.085, .72, .02), (.085, 1.10, .30), .0019); rng = np.random.default_rng(1882)
ca.cono(J['c1'] + V(0, .005, 0), J['c2'], .070, .052, k=.03); ca.cono(J['c2'], J['c3'], .051, .036, k=.03); ca.cono(J['c3'], J['c4'], .033, .0265, k=.025); ca.cono(J['c4'], J['cabeza'] + V(0, -.004, .006), .026, .0275, k=.02)
ca.pon((0, 1.022, .126), (.0345, .0335, .0430), k=.02); ca.pon((0, 1.008, .160), (.0235, .0225, .0290), k=.018); ca.cono((0, 1.012, .176), (0, 1.004, .215), .0165, .0085, k=.010); ca.cono((0, 1.004, .212), (0, .988, .231), .0088, .0028, k=.006)
for s in (1, -1):
    ca.cono((.0335 * s, 1.050, .128), (.0150 * s, 1.0385, .172), .0095, .0080, k=.008); ca.quita((.0325 * s, 1.026, .150), (.0105, .0115, .0125), k=.006); ca.pon((.0290 * s, .998, .138), (.0100, .0135, .0170), k=.012); ca.quita((.0100 * s, 1.0145, .196), (.0035, .0022, .0050), k=.002)
q = [V(0, 1.030, .178), V(.004, 1.034, .194), V(.014, 1.026, .208), V(.0205, 1.004, .212), V(.0215, .976, .209), V(.0210, .950, .206)]
for i in range(5): ca.cono(q[i], q[i + 1], [.0105, .0090, .0080, .0080, .0088][i], [.0090, .0080, .0080, .0088, .0070][i], k=.006)
ca.cono((0, .990, .172), (0, .945, .172), .0085, .0130, k=.016, ax=.55); ca.cono((0, .945, .172), (0, .885, .168), .0130, .0170, k=.018, ax=.50)
gr = 0
for _ in range(4000):
    a, y = rng.uniform(-np.pi, np.pi), rng.uniform(.765, 1.03); g = s_(1.0, .84, y); p = V(np.sin(a) * .07, y, .125 + np.cos(a) * .07); c0 = V(0, y, np.interp(y, [.735, .805, .875, .94, 1.0], [.11, .125, .128, .118, .124])); d = nrm(p - c0); r0 = .02
    if rng.random() > .10 + .9 * g: continue
    while r0 < .075 and ca.en((c0 + d * r0)[None])[0] < 0: r0 += .0015
    if r0 > .07 or (y > .965 and p[2] > .15): continue
    r = rng.uniform(.0022, .0042) * (1 - g) + rng.uniform(.0060, .0135) * g * (1.25 if np.cos(a) > .2 else .8); ca.pon(c0 + d * (r0 - r * .15), (r, r * rng.uniform(.8, 1.3), r), k=.0032); gr += 1
    if gr > 420: break
# mandíbula inferior: corte fino para que el pico pueda abrirse
ca.quita((0, .9995, .212), (.02, .0009, .034), k=.001, inc=.22)

# chaleco: la piel del tronco, separada, con cuello, sisas y bajo
ch = Campo((-.24, .30, -.30), (.24, .86, .28), .0032); X, Y, Z = np.meshgrid(*ch.ej, indexing='ij', sparse=True); gp = np.stack(np.broadcast_arrays(X, Y, Z), -1).reshape(-1, 3); dt = cu.en(gp).reshape(ch.dim)
bajo = .455 - .10 * (Z + .02) + .02 * np.cos(X * 14); corte = np.maximum.reduce(np.broadcast_arrays(bajo - Y, Y - (.762 + .30 * (Z - .10)), .062 - np.sqrt(((np.abs(X) - .150) / 1.) ** 2 + ((Y - .690) / 1.15) ** 2 + ((Z - .045) / 1.05) ** 2), np.maximum(.0045 - np.abs(X), -Z + .05), .030 - np.hypot(np.abs(X), np.maximum(.700 - Y, 0) * 1.4) + 9 * (Z < .05)))
ch.d = np.maximum(np.abs(dt - .024 - .0025 * np.sin(Y * 90 + 3 * np.sin(X * 30))) - .0036, corte * .8).astype(np.float32)

import bpy
def reduce(p, f, n, suave=2):
    me = bpy.data.meshes.new('s'); me.from_pydata(p.tolist(), [], f.tolist()); o = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = suave; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, n / len(f))
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); p = np.array([v.co[:] for v in e.vertices]); f = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o); return p, f[np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) > 1e-12]
def normales(p, f):
    n = np.zeros_like(p); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], fn)
    return nrm(n)

# ---- pesos ----
SEG = [('pelvis', J['pelvis'] + V(0, 0, -.06), J['pelvis'] + V(0, .04, .04), .16), ('torax', J['torax'], J['c1'] + V(0, -.02, -.02), .16), ('c1', J['c1'], J['c2'], .055), ('c2', J['c2'], J['c3'], .045), ('c3', J['c3'], J['c4'], .038), ('c4', J['c4'], J['cabeza'] + V(0, -.02, 0), .034), ('cola', J['cola'], J['cola'] + EJE * .06, .06)] + [x for l in 'ID' for x in (('muslo' + l, J['cad' + l], J['rod' + l], .075), ('pierna' + l, J['rod' + l], J['corv' + l], .045))]
def pesos(p, f=None, vueltas=0):
    W = np.zeros((len(p), len(HUESOS)))
    for h, a, b, r in SEG:
        w = b - a; t = np.clip(((p - a) @ w) / (w @ w), 0, 1); d = np.linalg.norm(p - a - t[:, None] * w, axis=1); W[:, IX[h]] = np.exp(-(d / r) ** 2 * 2.4) + 1e-9
        if h[-1] in 'ID' and h[:-1] in ('muslo', 'pierna'): W[:, IX[h]] *= 1 / (1 + np.exp(-p[:, 0] * (1 if h[-1] == 'I' else -1) / .012)) * np.clip((.50 - p[:, 1]) / .08, 0, 1)
        if h[0] == 'c' and h != 'cola': W[:, IX[h]] *= np.clip((p[:, 1] - .70) / .05, 0, 1)
    W /= W.sum(1, keepdims=True)
    if f is not None and vueltas:
        e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); n = len(p); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
        for _ in range(vueltas): W = .5 * W + .5 * (A @ W)
    return W
def cuatro(W): k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); return k, w / w.sum(1, keepdims=True)
def oclu(c, p, n, R=(.01, .025, .06), k=.27): ao = np.ones(len(p)); [ao.__isub__(np.clip(1 - c.en(p + n * r) / r, 0, 1) * k) for r in R]; return np.clip(ao, .2, 1)

def piel():
    L = []
    p, f = reduce(*cu.malla(), 2500); n = normales(p, f); L.append((p, f, n, np.stack([0 * p[:, 0], 0 * p[:, 0], 0 * p[:, 0], .35 + 0 * p[:, 0]], 1), pesos(p, f, 6)))
    p, f = reduce(*pa.malla(), 6500, 1); n = normales(p, f); W = np.zeros((len(p), len(HUESOS)))
    for s, l in ((1, 'I'), (-1, 'D')): m = p[:, 0] * s > 0; y = p[:, 1]; a = s_(.045, .028, y); b = s_(.205, .235, y) * (1 - a); W[m, IX['dedos' + l]] = a[m]; W[m, IX['pierna' + l]] = b[m]; W[m, IX['tarso' + l]] = (1 - a - b)[m]
    L.append((p, f, n, np.stack([0 * p[:, 0], 0 * p[:, 0], 1 + 0 * p[:, 0], oclu(pa, p, n)], 1), W))
    p, f = reduce(*ca.malla(), 15000, 1); n = normales(p, f); W = pesos(p, f, 4); x, y, z = p.T; rig = s_(.965, .995, y); W *= (1 - rig)[:, None]; moco = np.clip(s_(.022, .012, np.linalg.norm(p - V(.0205, np.clip(p[:, 1], .94, 1.03).mean(), .209), axis=1) * 0 + np.hypot(np.hypot(x - np.interp(y, [.95, 1.004, 1.034], [.021, .0205, .004]), z - np.interp(y, [.95, 1.004, 1.034], [.206, .212, .194])), 0)) * (y > .93) * (y < 1.045) * (z > .186), 0, 1) * np.where(y > 1.0, s_(.0, .010, x), 1); pap = s_(.146, .160, z) * s_(1.0, .975, y) * s_(.868, .892, y) * s_(.026, .012, np.abs(x)) * (1 - moco); inf = s_(1.0015, .9990, y - (z - .212) * -.22) * s_(.176, .186, z) * (y > .975) * (1 - moco) * s_(.015, .012, np.abs(x - 0)); pap *= 1 - inf
    W *= (1 - np.maximum(pap, moco))[:, None]; W[:, IX['papada']] += pap; W[:, IX['moco']] += moco; W[:, IX['pico']] += rig * inf; W[:, IX['cabeza']] += rig * (1 - inf) * (1 - np.maximum(pap, moco)); W = np.maximum(W, 0); W /= W.sum(1, keepdims=True)
    pico = s_(.182, .190, z) * (y > .975) * (1 - moco) * (np.abs(x) < .02) * (y < 1.0255 - (z - .19) * .3); rojo = np.clip(np.maximum.reduce([moco, pap, s_(1.0, .90, y)]), 0, 1); L.append((p, f, n, np.stack([.4 + .6 * rojo, pico, 0 * x, oclu(ca, p, n, (.003, .008, .02))], 1), W)); 
    o, P, F, N_, Q, Ws = 0, [], [], [], [], []
    for p, f, n, c, w in L: P.append(p); F.append(f + o); N_.append(n); Q.append(c); Ws.append(w); o += len(p)
    k, w = cuatro(np.concatenate(Ws)); return dict(position=np.concatenate(P), normal=np.concatenate(N_), index=np.concatenate(F), color=np.round(np.clip(np.concatenate(Q), 0, 1) * 255), joints=k, weights=w)

# ---- plumas ----
class Plumas:
    def __init__(s): s.P, s.N, s.U, s.C, s.W, s.I, s.n = [], [], [], [], [], [], 0
    def pon(s, a, d, nn, L, an, tipo, W, seg=3, curva=.12, copa=.18, tuerce=0., tono=.5, ao=1., lados=2):      # a: base; d: hacia la punta; nn: cara de fuera; W: pesos (H,) o función de k
        d = nrm(d); nn = nrm(nn - d * (nn @ d)); lat = np.cross(d, nn); az = rng.random()
        for i in range(seg + 1):
            k = i / seg; c = a + d * L * k - nn * curva * L * k * k; dd = nrm(d - nn * 2 * curva * k); n1 = np.cross(lat, dd) * 1.; n1 = n1 if n1 @ nn > 0 else -n1; w = W(k) if callable(W) else W
            for j in range(lados + 1):
                x = j / lados * 2 - 1; an_ = tuerce * k; l2 = lat * np.cos(an_) + n1 * np.sin(an_); s.P.append(c + l2 * x * an * .5 - n1 * copa * an * .5 * x * x); s.N.append(nrm(n1 + l2 * x * copa * 1.6)); s.U.append((x * .5 + .5, k)); s.C.append((tipo * 40, az * 255, np.clip(tono, 0, 1) * 255, ao * 255)); s.W.append(w)
        m = lados + 1
        for i in range(seg):
            for j in range(lados): e = s.n + i * m + j; s.I += [e, e + 1, e + m, e + 1, e + m + 1, e + m]
        s.n += (seg + 1) * m
    def malla(s): k, w = cuatro(np.array(s.W)); return dict(position=np.array(s.P), normal=np.array(s.N), uv=np.array(s.U), color=np.round(np.array(s.C)), joints=k, weights=w, index=np.array(s.I))
uno = lambda *q: (lambda w: w / w.sum())(sum(v * np.eye(len(HUESOS))[IX[h]] for h, v in q))
def girar(ax, a): x, y, z = nrm(np.asarray(ax, float)); C, S = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + S * K + (1 - C) * K @ K

def emplumar():
    H = Plumas(); p, f = reduce(*cu.malla(), 30000); n = normales(p, f); T = p[f]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); t = rng.choice(len(f), 60000, p=ar / ar.sum()); a, b = rng.random((2, len(t))); k = a + b > 1; a[k], b[k] = 1 - a[k], 1 - b[k]; w = np.stack([1 - a - b, a, b], 1)[..., None]; Q = (T[t] * w).sum(1); Nn = nrm((n[f[t]] * w).sum(1))
    tam = lambda q: np.interp(q[:, 1], [.24, .34, .45, .60, .74, .80, .87], [.026, .040, .062, .070, .052, .036, .026]) * np.where(q[:, 2] < -.12, 1.12, 1)
    chal = ch.en(Q) < .030; dentro = chal & (np.abs(Q[:, 1] - .6) < .12); sz = tam(Q); ok = (Q[:, 1] > .235) & (Q[:, 1] < .764) & (Nn[:, 1] < .97) & ~(dentro & (rng.random(len(Q)) > .0)) & ~((Q[:, 1] > .80) & (Q[:, 1] > .872 - .06 * (Q[:, 2] > .13))); Q, Nn, sz = Q[ok], Nn[ok], sz[ok]; ar3 = cKDTree(Q); fuera = np.zeros(len(Q), bool); W = pesos(Q); m = 0
    for i in range(len(Q)):
        if fuera[i]: continue
        fuera[ar3.query_ball_point(Q[i], sz[i] * .30)] = True; q, nn, L = Q[i], Nn[i], sz[i] * rng.uniform(.9, 1.2)
        fl = V(0, -1., -.15 - 1.6 * s_(.05, -.15, q[2]) * s_(.42, .5, q[1])) if q[1] > .40 else V(0, -1., -.25); d = nrm(fl - nn * (fl @ nn) + rng.normal(0, .07, 3)); d = nrm(d - nn * (d @ nn) + nn * .16); H.pon(q - nn * .004, d, nn, L * 1.25, L * .80, 0, W[i], seg=3, curva=.16, copa=.22, tono=rng.uniform(.3, .7) + .2 * s_(-.05, -.2, q[2]), ao=float(np.clip(.55 + .45 * s_(.25, .55, q[1]), 0, 1))); m += 1
    print('plumas del cuerpo', m)
    # barba de cerdas negras que asoma bajo el chaleco
    for i in range(26): H.pon(V(rng.normal(0, .007), .468, .150), V(rng.normal(0, .10), -1, .22 + rng.normal(0, .06)), V(rng.normal(0, .5), 0, 1), rng.uniform(.12, .17), .006, 5, uno(('torax', 1)), seg=4, curva=.18, copa=0, tono=.1)
    # cola: 18 timoneras y tres filas de cobertoras; cada pluma pesa entre los dos huesos vecinos del abanico
    def aba(a): x = np.clip((a - ABA[0]) / (ABA[1] - ABA[0]), 0, 5.999); i = int(x); return uno((f'aba{i}', 1 - x + i), (f'aba{i + 1}', x - i))
    for fila, (N_, L, an, sube, tipo, r0) in enumerate(((19, .400, .098, 0, 1, .035), (18, .225, .085, .010, 4, .030), (17, .145, .074, .019, 0, .026), (15, .095, .062, .027, 0, .02))):
        for i in range(N_):
            a = np.interp(i, [0, N_ - 1], [ABA[0], ABA[-1]]) * (1 - .02 * fila); d = girar(EJE, a) @ ALZA
            for cara in ((1, -1) if fila else (1,)):       # EJE mira hacia atrás; por delante también se ven cobertoras
                H.pon(J['cola'] + d * r0 + EJE * (-.004 - sube * cara * (1 if fila else 0) + .0022 * (i % 2)), d - EJE * (.05 + .02 * fila) * (cara if fila else 1), -EJE * cara, L * (1 - .10 * abs(a / ABA[-1]) ** 2) * rng.uniform(.97, 1.03), an, tipo, aba(a), seg=8 if fila == 0 else 4, curva=-.05 * (cara if fila else 1), copa=.10, tono=rng.uniform(.4, .6), ao=.95 if fila == 0 else .85, lados=4 if fila == 0 else 2)
    # alas: remeras primarias (mano), secundarias (antebrazo), terciarias (húmero) y cobertoras por las dos caras. En reposo la pluma cuelga hacia −Y
    for s, l in ((1, 'I'), (-1, 'D')):
        ho, co, mu, pu = (J[k + l] for k in ('hombro', 'codo', 'muneca', 'punta')); z = V(0, 0, 1.)
        def dedo(g): return uno(('r1' + l, max(0, 1 - g * 2)), ('r2' + l, 1 - abs(g * 2 - 1)), ('r3' + l, max(0, g * 2 - 1)))
        for i in range(10): g = i / 9; an = np.radians(4 + 74 * g); d = V(s * np.cos(an), -np.sin(an), 0); H.pon(mu + (pu - mu) * (1 - g) * .9 + d * .01 + z * .0016 * (i - 5), d, -z, .300 - .050 * g - .035 * (g < .15), .050, 2, dedo(g), seg=7, curva=.05, copa=.14, tono=.5, lados=4)
        for i in range(13): g = i / 12; b = mu * (1 - g) + co * g; an = np.radians(80 + 14 * g); d = V(s * np.cos(an), -np.sin(an), 0); H.pon(b + z * .0016 * (i - 6), d, -z, .235 - .02 * g, .056, 3, uno(('ante' + l, 1.), ('r3' + l, max(0, .3 - g) * 1.5), ('humero' + l, max(0, g - .8) * 2)), seg=6, curva=.07, copa=.14, tono=.5, lados=4)
        for i in range(7): g = i / 6; b = co * (1 - g) + ho * g; H.pon(b + z * .002 * i, V(-s * .10 * g, -1, 0), -z, .205 - .06 * g, .064, 3, uno(('humero' + l, 1.), ('ante' + l, max(0, .3 - g) * 1.2), ('torax', max(0, g - .7))), seg=5, curva=.08, copa=.16, tono=.45, lados=2)
        for cara in (1, -1):
            for fila, (L, an, y0, sep) in enumerate(((.115, .046, -.006, .010), (.085, .042, .006, .017), (.058, .036, .014, .023), (.040, .030, .022, .025))):
                for tr, (A, B_, n_) in enumerate(((mu, pu, 5), (co, mu, 11), (ho, co, 11))):
                    for i in range(n_):
                        g = (i + .5 * (fila % 2)) / n_; b = A + (B_ - A) * g; an_ = np.radians(94 - (20 + 55 * g if tr == 0 else 0)); d = V(s * np.cos(an_), -np.sin(an_), 0); w = dedo(np.clip(1 - g * 1.2, 0, 1)) * .5 + uno(('mano' + l, 1)) * .5 if tr == 0 else uno(('ante' + l, 1), ('mano' + l, max(0, g - .85) * 3), ('humero' + l, max(0, .15 - g) * 3)) if tr == 1 else uno(('humero' + l, 1), ('ante' + l, max(0, g - .85) * 3), ('torax', max(0, .25 - g) * 3)); H.pon(b + V(0, y0, -cara * (sep - .004)), d + V(0, 0, cara * .10), V(0, .25, -cara), L * rng.uniform(.92, 1.08), an, 0 if fila else 3, w, seg=3, curva=.10, copa=.22, tono=rng.uniform(.35, .65), ao=.9)
        # muñón de carne del ala: un tubo oscuro que tapa el hueco entre cobertoras
    return H.malla()

# ---- piezas duras: casco, ojos y párpados, hueso del ala; material en r ----
class Duro:
    def __init__(s): s.L = []
    def rev(s, pts, c, mat, W, R=np.eye(3), sc=(1, 1, 1), n=40, onda=None):      # perfil [r, y] de revolución alrededor de Y
        pts = np.array(pts, float); m = len(pts); a = np.arange(n + 1) / n * TAU; r = pts[:, None, 0] * np.ones(n + 1); y = pts[:, None, 1] * np.ones(n + 1)
        if onda: r, y = onda(a[None], r, y)
        q = np.stack([np.sin(a) * r, y, np.cos(a) * r], -1).reshape(-1, 3) * V(*sc) @ R.T + V(*c); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); e = (i * (n + 1) + j).ravel(); f = np.concatenate([np.stack([e, e + 1, e + n + 1], 1), np.stack([e + 1, e + n + 2, e + n + 1], 1)]); s.add(q, f, mat, W, np.stack(np.meshgrid(np.arange(n + 1) / n, np.arange(m) / (m - 1)), -1).reshape(-1, 2), suelda=n)
    def add(s, q, f, mat, W, uv, suelda=0):
        n = normales(q, f)
        if suelda: k = np.arange(len(q)).reshape(-1, suelda + 1); m = nrm(n[k[:, 0]] + n[k[:, -1]]); n[k[:, 0]] = m; n[k[:, -1]] = m
        s.L.append((q, f, n, mat, np.tile(W, (len(q), 1)), uv))
    def malla(s):
        o, P, F, N_, C, W, Uv = 0, [], [], [], [], [], []
        for q, f, n, m, w, uv in s.L: P.append(q); F.append(f + o); N_.append(n); C.append(np.tile([m * 20, 0, 0, 255], (len(q), 1))); W.append(w); Uv.append(uv); o += len(q)
        k, w = cuatro(np.concatenate(W)); return dict(position=np.concatenate(P), normal=np.concatenate(N_), index=np.concatenate(F), color=np.concatenate(C), uv=np.concatenate(Uv), joints=k, weights=w)
CASCO = V(0, 1.050, .122); INC = girar((1, 0, 0), -.10)
def duro():
    D = Duro(); cab = uno(('cabeza', 1)); R = .062
    def ala(a, r, y): f = np.maximum(np.cos(a), 0) ** 2; b = np.clip((r - .0585) / .012, 0, 1); return r + b * f * .022, y - b * f * .006
    def nervio(a, r, y): x = np.sin(a) * r; g = np.exp(-(x / .0085) ** 4) + .75 * np.exp(-((np.abs(x) - .027) / .0055) ** 4); u = np.clip((y - .010) / .018, 0, 1); return r + .0042 * g * u * np.clip(r / .02, 0, 1), y + .0042 * g * u * (1 - np.clip(r / .06, 0, 1))
    cup = [[R * np.cos(b), .008 + .054 * np.sin(b)] for b in np.linspace(0, np.pi / 2, 18)]; cup[-1][0] = 1e-4; D.rev([[.0745, -.0022], [.0750, .0000], [.0735, .0018], [.0645, .0030], [.0625, .0055]], CASCO, 1, cab, INC, (1, 1, 1.10), 72, ala); D.rev(cup, CASCO, 1, cab, INC, (1, 1, 1.10), 72, nervio); D.rev([[.0585, .012], [.0610, .001], [.0735, -.0022]], CASCO, 2, cab, INC, (1, 1, 1.10), 72, ala)
    D.rev([[.0480, -.014], [.0490, -.012], [.0500, .004], [.0560, .012]], CASCO, 3, cab, INC, (.86, 1, 1.02), 40)      # arnés
    for s in (1, -1):      # ojo, párpado y barboquejo
        c = V(.0288 * s, 1.026, .150); D.rev([[max(1e-5, .0098 * np.sin(b)), .0098 * np.cos(b)] for b in np.linspace(np.pi, 0, 17)], c, 4, cab, girar((0, 0, 1), -s * np.pi / 2) , (1, 1, 1), 28); 
        D.rev([[max(1e-5, .0106 * np.sin(b)), .0106 * np.cos(b)] for b in np.linspace(np.pi * .54, 0, 9)], c, 5, uno(('lid', 1)), girar((1, 0, 0), -.55), (1, 1, 1), 24)
        q = [CASCO + V(.052 * s, -.008, .004), V(.043 * s, 1.012, .118), V(.034 * s, .985, .122), V(.018 * s, .967, .128), V(0, .962, .130)]
        P = []; [P.extend([a + V(0, 0, -.0045), a + V(0, 0, .0045)]) for a in q]; P = np.array(P); F = np.array([[i * 2, i * 2 + 1, i * 2 + 2] for i in range(4)] + [[i * 2 + 1, i * 2 + 3, i * 2 + 2] for i in range(4)]); D.add(P, F, 3, cab, np.zeros((len(P), 2)))
    for s, l in ((1, 'I'), (-1, 'D')):      # hueso y carne del ala
        for a, b, r0, r1, h in ((J['hombro' + l], J['codo' + l], .034, .021, 'humero'), (J['codo' + l], J['muneca' + l], .021, .017, 'ante'), (J['muneca' + l], J['punta' + l], .017, .009, 'mano')): L = np.linalg.norm(b - a); d = (b - a) / L; q = np.stack([np.cross(d, V(0, 0, 1.)), d, V(0, 0, 1.)], 1); D.rev([[1e-4, -r0 * .7], [r0 * .7, -r0 * .5], [r0, 0], [(r0 + r1) / 2, L * .5], [r1, L], [r1 * .7, L + r1 * .5], [1e-4, L + r1 * .7]], a, 6, uno((h + l, 1)), q, (1, 1, .55), 12)
    return D.malla()
def chaleco():
    p, f = reduce(*ch.malla(), 6000, 2); n = normales(p, f); W = pesos(p, f, 10)
    for h in HUESOS:
        if h[:-1] in ('muslo', 'pierna') or h in ('c2', 'c3', 'c4'): W[:, IX[h]] *= .15
    k, w = cuatro(W); fuera = s_(-.001, .001, cu.en(p) - .024); return dict(position=p, normal=n, index=f, color=np.round(np.stack([fuera, 0 * fuera, 0 * fuera, oclu(ch, p, n, (.01, .03), .15)], 1) * 255), joints=k, weights=w)

# ---- movimientos ----
RX, RY, RZ = (lambda a: girar((1, 0, 0), a)), (lambda a: girar((0, 1, 0), a)), (lambda a: girar((0, 0, 1), a))      # RX(+) = morro abajo
def marco(d, f): d = nrm(d); f = nrm(f - d * (f @ d)); return np.stack([d, f, np.cross(d, f)], 1)
def codo(a, b, l1, l2, polo): d = b - a; L = np.clip(np.linalg.norm(d), abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4); d = nrm(d); x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(l1 * l1 - x * x, 0)); q = polo - d * (polo @ d); return a + d * x + nrm(q) * h, a + d * L
PLEGADA = dict(m=(.165, .515, .075), polo=(.45, -.2, -1.), pluma=(0, -.75, -.65), dir=(.02, -.62, -.78), fp=(0, -.8, .6), cierra=.95)      # ala recogida junto al costado (coordenadas del tronco, lado izquierdo)
def pose(y=0, z=0, x=0, inc=0, giro=0, lado=0, cu1=0, cu2=0, mira=(0, 0, 0), pico=0, moco=0, papada=0, lid=0, cola=0, aba=1., I=None, D=None, pies=None, tarso=(0, 0), dedos=(0, 0)):
    """inc: tronco adelante · cu1/cu2: cuello de abajo y de arriba · mira: (giro, cabeceo, ladeo) de la cabeza en el mundo · aba: abanico 0 cerrado, 1 abierto · I, D: alas (ver PLEGADA)"""
    M = {}; pe = J['pelvis'] + V(x, y, z); R0 = RY(giro) @ RX(inc) @ RZ(lado); en = lambda q: pe + R0 @ (q - J['pelvis']); M['pelvis'] = (R0, pe); M['torax'] = (R0 @ RX(inc * .1), en(J['torax'])); Rt = M['torax'][0]; tr = lambda q: M['torax'][1] + Rt @ (q - J['torax'])
    R, p = Rt, tr(J['c1']); g = mira[0] - giro
    for i, h in enumerate(('c1', 'c2', 'c3', 'c4')):
        if i: p = p + R @ (J[h] - J[('c1', 'c2', 'c3', 'c4')[i - 1]])
        R = R @ RY(g * .14) @ RX((cu1 if i < 2 else -cu2) * .5); M[h] = (R, p)
    ph = p + R @ (J['cabeza'] - J['c4']); Rh = RY(mira[0]) @ RX(mira[1]) @ RZ(mira[2]); M['cabeza'] = (Rh, ph); hh = lambda q: ph + Rh @ (q - J['cabeza'])
    for h, r in (('pico', RX(pico)), ('moco', RZ(moco) @ RX(-moco * .5)), ('papada', RZ(papada)), ('lid', RX(lid * 1.45))): M[h] = (Rh @ r, hh(J[h]))
    Rc = R0 @ RX(cola - .75 * (1 - aba)); pc = en(J['cola']); M['cola'] = (Rc, pc)
    for i in range(7): M[f'aba{i}'] = (Rc @ girar(EJE, -ABA[i] * (1 - aba) * .90), pc)
    for s, l, A in ((1, 'I', I), (-1, 'D', D)):
        A = {**PLEGADA, **(A or {})}; e = V(s, 1, 1); ho = tr(J['hombro' + l]); T = (lambda q: V(*q) * e) if A.get('mundo') else (lambda q: Rt @ (V(*q) * e)); m = V(*A['m']) * e; m = m if A.get('mundo') else tr(m); L1, L2 = np.linalg.norm(J['codo' + l] - J['hombro' + l]), np.linalg.norm(J['muneca' + l] - J['codo' + l]); c, m = codo(ho, m, L1, L2, T(A['polo'])); f0 = V(0, -1., 0); pl = T(A['pluma'])
        M['humero' + l] = (marco(c - ho, pl) @ marco(J['codo' + l] - J['hombro' + l], f0).T, ho); M['ante' + l] = (marco(m - c, pl) @ marco(J['muneca' + l] - J['codo' + l], f0).T, c); Rm = marco(T(A['dir']), T(A['fp'])) @ marco(J['punta' + l] - J['muneca' + l], f0).T; M['mano' + l] = (Rm, m); ci = A['cierra']
        for r, an in (('r1', 6), ('r2', 41), ('r3', 78)): M[r + l] = (Rm @ RZ(s * np.radians(an - 5) * ci * .86), m)
        # pata: el pie manda, el tarso se inclina y la rodilla queda delante
        i = 0 if s > 0 else 1; q = pies[i] if pies else J['pie' + l]; ca_ = en(J['cad' + l]); u = RX(tarso[i]) @ (J['corv' + l] - J['pie' + l]); ro, cv = codo(ca_, q + u, np.linalg.norm(J['rod' + l] - J['cad' + l]), np.linalg.norm(J['corv' + l] - J['rod' + l]), V(.25 * s, 0, 1.)); fz = V(0, 0, 1.)
        M['muslo' + l] = (marco(ro - ca_, fz) @ marco(J['rod' + l] - J['cad' + l], fz).T, ca_); M['pierna' + l] = (marco(cv - ro, fz) @ marco(J['corv' + l] - J['rod' + l], fz).T, ro); M['tarso' + l] = (marco(q - cv, fz) @ marco(J['pie' + l] - J['corv' + l], fz).T, cv); M['dedos' + l] = (RX(dedos[i]), q)
    W = np.tile(np.eye(4), (len(HUESOS), 1, 1))
    for h in HUESOS: W[IX[h], :3, :3], W[IX[h], :3, 3] = M[h]
    return W
FPS = 48      # a 24, los tirones de cabeza y ala giran tanto entre dos fotogramas que la mezcla del motor deforma la malla
clips, info = {}, {}
def clip(n, dur, fn, loop=True, **k): F = round(dur * FPS); clips[n] = dict(fps=FPS, loop=loop, world=np.array([fn(i / FPS, i / (F if loop else F - 1)) for i in range(F)])); info[n] = dict(dur=round(F / FPS, 4), loop=loop, **k)
def golpes(t, *K, v=.07):      # las aves miran a tirones: valor constante y salto rápido
    r = K[0][1]
    for (t0, a) in K[1:]: r = r + (a - r) * float(s_(t0, t0 + v, t))
    return r
def lleva(t, *K):              # entre valores (o tuplas) con arranque y parada suaves
    if t <= K[0][0]: return V(*np.atleast_1d(K[0][1])) if np.ndim(K[0][1]) else K[0][1]
    for (a, p), (b, q) in zip(K, K[1:]):
        if t <= b: k = float(s_(a, b, t)); return np.asarray(p, float) * (1 - k) + np.asarray(q, float) * k
    return np.asarray(K[-1][1], float)
def ala(t, *K): return {k: tuple(lleva(t, *[(a, {**PLEGADA, **d}[k]) for a, d in K])) if k != 'cierra' else float(lleva(t, *[(a, {**PLEGADA, **d}[k]) for a, d in K])) for k in PLEGADA}
guino = lambda t, *a: max(float(s_(x - .05, x, t) * s_(x + .13, x + .05, t)) for x in a); res = lambda u, n=1: np.sin(u * TAU * n)
# posturas de ala: dir = hacia dónde apuntan las «manos», fp = lado hacia el que se abre el abanico de dedos
CARP = dict(m=(.135, .600, .215), polo=(1., -.8, -.2), pluma=(.3, -1, -.1), dir=(-.80, .10, .42), fp=(.1, -1, .2), cierra=.55)          # sujeta la carpeta o la libreta contra el pecho
JARRA = dict(m=(.185, .500, .060), polo=(1., .25, -.35), pluma=(.35, -1, -.3), dir=(-.55, -.55, .35), fp=(0, -.6, -.6), cierra=.75)      # en jarras
ESCR = dict(m=(.060, .665, .270), polo=(1., -.6, .1), pluma=(.3, -1, -.1), dir=(-.62, -.42, .60), fp=(.2, -1, 0), cierra=.90)
seria = dict(aba=.92, cu1=.10, cu2=.16)
clip('mira', 5., lambda t, u: pose(**{**seria, 'y': .004 * res(u, 2), 'cu1': .08 + .03 * res(u)}, mira=(golpes(t, (0, 0.), (.5, 1.05), (1.7, -.10), (2.3, -1.10), (3.6, -.95), (4.4, 0.)), golpes(t, (0, .06), (.5, -.04), (1.7, .16), (2.3, -.05), (3.6, .10), (4.4, .06)), golpes(t, (0, 0.), (.5, .16), (1.7, 0.), (2.3, -.18), (4.4, 0.))), moco=.10 * res(u, 5) * .5 + .25 * np.exp(-((t - .65) / .12) ** 2) - .25 * np.exp(-((t - 2.45) / .12) ** 2), papada=.08 * res(u, 5), lid=.22 + .8 * guino(t, 1.2, 2.0, 3.9), I=CARP, D=JARRA), prop='carpeta')
# paso solemne: el cuello avanza a tirones, la cabeza se queda quieta en el aire mientras el cuerpo pasa por debajo
def marcha(v, dur, ap, alza, **k):
    """v m/s · dur: segundos por zancada · ap: parte de la zancada con el pie en el suelo · alza: altura del pie en el aire"""
    L = v * dur * ap; run = k.get('run', 0)
    def f(t, u):
        pies, ta, de = [], [], []
        for i, l in enumerate('ID'):
            g = (u + .5 * i) % 1; en = g < ap; q = g / ap if en else (g - ap) / (1 - ap); al = 0 if en else np.sin(np.pi * q); pies.append(J['pie' + l] + V(-.030 * (1 if i == 0 else -1), alza * al, (L * (.5 - q) if en else L * (-.5 + float(s_(0, 1, q)))) - .02)); ta.append(.55 * (q - .35) if en else .55 * .65 * (1 - q) + (.75 + .5 * run) * al); de.append(float(s_(.72, 1, q)) * .75 if en else .75 * (1 - q) + .35 * al * (q < .6))
        b = (u * 2) % 1; av = -.5 + float(s_(0, .32, b)) - .5 * b; bo = np.cos(u * TAU * 2)
        return pose(y=-.012 + .010 * bo - .030 * run + .022 * run * bo, x=.016 * res(u), inc=.10 + .16 * run, giro=.10 * run * res(u), lado=(.035 + .05 * run) * res(u), cu1=.18 + .42 * av + .22 * run, cu2=.22 + .42 * av + .22 * run, mira=(0, .05, .03 * res(u)), moco=(.35 + .2 * run) * res(u, 1 if run else 2), papada=(.25 + .2 * run) * np.sin(u * TAU * (1 if run else 2) + .8), pico=.22 * run, lid=.2 * (1 - run) + (.8 * guino(t, .5) if not run else 0), aba=.55 - .35 * run, cola=.05 * res(u, 2) + .25 * run, I=CORRE_A(res(u)) if run else CARP, D=CORRE_A(-res(u)) if run else {'m': (.180, .520, .060 + .02 * res(u))}, pies=pies, tarso=ta, dedos=de)
    return f
CORRE_A = lambda b: dict(m=(.260, .600 + .03 * b, -.010), polo=(.6, .3, -1.), pluma=(.3, -1, -.3), dir=(.35, -.25, -.9), fp=(.4, -.8, .1), cierra=.6)
clip('anda', 1., marcha(.46, 1., .62, .125), v=.46, prop='carpeta')
clip('corre', .375, marcha(2.9, .375, .40, .17, run=1), v=2.9, prop='')
# frena: entra derrapando desde 1,1 m más atrás (el avance va en el propio movimiento), se para en ,75 y se recompone
FRENO = dict(m=(.330, .760, .060), polo=(.5, -.6, -1.), pluma=(.3, -1, -.3), dir=(.80, .55, .15), fp=(.5, -.8, 0), cierra=.15)
def frena(t, u):
    k = np.clip(t / .75, 0, 1); z = -1.1 * (1 - k) ** 2; d = 1 - float(s_(.70, 1.05, t)); a = float(s_(0, .10, t)) * d; tr = .012 * np.sin(t * 90) * (1 - k); reb = .10 * np.exp(-((t - .86) / .09) ** 2)
    pies = [J['pie' + l] + V(0, .03 * np.exp(-((t - (.95 if l == 'I' else 1.12)) / .06) ** 2), z + (.17 if l == 'I' else .09) * a) for l in 'ID']; A = ala(t, (0, CORRE_A(0)), (.12, FRENO), (.80, FRENO), (1.25, JARRA))
    return pose(z=z - .05 * a, y=-.055 * a + tr, inc=-.30 * a + reb * 1.5, cu1=.35 - .55 * a * (1 - k * .5) + reb * 4, cu2=.30 - .20 * a + reb * 3, mira=(golpes(t, (0, 0.), (1.25, .5), (1.6, 0.)), .10 - .2 * a, 0), moco=.7 * np.exp(-((t - .85) / .16) ** 2) * np.cos((t - .85) * 13), papada=.6 * np.exp(-((t - .88) / .2) ** 2) * np.sin((t - .8) * 13), pico=.32 * a, lid=.25 * (1 - a) + .8 * guino(t, 1.35), aba=.20 + .85 * float(s_(.0, .18, t)) - .13 * float(s_(.9, 1.3, t)), cola=.25 * a, I=A, D=A, pies=pies, tarso=(-.45 * a, -.38 * a), dedos=(-.35 * a, -.30 * a))
clip('frena', 1.8, frena, False, recorre=1.1, para=.75, prop='')
# cierra: repasa la carpeta abierta, la cierra de un ¡clac! en t = 1,3 y asiente
ABRE = dict(m=(.150, .610, .235), polo=(1., -.8, -.2), pluma=(.3, -1, -.1), dir=(-.62, .05, .62), fp=(.1, -1, .2), cierra=.5); MANOTA = dict(m=(.10, .640, .300), polo=(1., -.6, .1), pluma=(.3, -1, 0), dir=(-.85, .12, .30), fp=(0, -1, .2), cierra=.6); LEVANTA = dict(m=(.24, .700, .260), polo=(1., -.6, .1), pluma=(.3, -1, 0), dir=(-.2, .55, .55), fp=(.5, -.6, .2), cierra=.35)
clip('cierra', 3., lambda t, u: pose(**{**seria, 'cu1': .12 + .10 * float(s_(.2, .4, t) * s_(1.5, 1.3, t))}, y=-.010 * np.exp(-((t - 1.34) / .07) ** 2), mira=(golpes(t, (0, 0.), (.15, .10), (.6, -.12), (1.45, 0.)), golpes(t, (0, .10), (.1, .55), (1.45, .02), (1.9, .30, ), (2.08, .0), (2.3, .22), (2.48, .02)), 0), lid=.25 + .8 * guino(t, .45, 1.36, 2.7), moco=.5 * np.exp(-((t - 1.55) / .15) ** 2) * np.sin(t * 13), papada=.4 * np.exp(-((t - 1.6) / .3) ** 2) * np.sin(t * 18), I=ABRE, D=ala(t, (0, MANOTA), (.8, MANOTA), (1.12, LEVANTA), (1.30, MANOTA), (1.9, MANOTA), (2.4, JARRA))), False, clac=1.3, prop='carpeta')
# apunta: escribe la multa sin prisa y mira al infractor de arriba abajo
def apunta(t, u): e = float(s_(.0, .15, t) * s_(1.75, 1.6, t)); w = V(.012 * np.sin(t * 31) * e + .030 * (((t * 1.6) % 1) - .5) * e, .006 * np.sin(t * 43) * e, 0); D = {**ESCR, 'm': tuple(V(*ESCR['m']) + w + V(0, .03, .02) * (1 - e))}; return pose(**{**seria, 'cu1': .16}, mira=(golpes(t, (0, .12), (1.72, -.55), (2.75, .12)), golpes(t, (0, .58), (1.72, -.12), (2.2, .20), (2.75, .58)), golpes(t, (0, 0), (1.72, -.16), (2.75, 0))), lid=.28 + .75 * guino(t, .9, 2.1), moco=.12 * np.sin(t * 13) * e, papada=.10 * np.sin(t * 15.5), I=CARP, D=D)
clip('apunta', 3., apunta, prop='libreta')
# multa: arranca la hoja (0,45) y la planta delante de las narices (0,9)
DA = dict(m=(.075, .770, .400), polo=(1., -.7, .1), pluma=(.3, -1, 0), dir=(.02, .25, .95), fp=(.9, -.3, 0), cierra=.92); TIRON = dict(m=(.17, .740, .250), polo=(1., -.5, .0), pluma=(.3, -1, 0), dir=(-.25, .35, .75), fp=(.5, -.8, 0), cierra=.92)
clip('multa', 2.4, lambda t, u: pose(**{**seria, 'cu1': .14 + .10 * float(s_(.7, .9, t))}, mira=(golpes(t, (0, .12), (.55, 0.)), golpes(t, (0, .55), (.55, -.02)), golpes(t, (0, 0.), (1.5, .14))), inc=.05 * float(s_(.6, .9, t)), lid=.30 + .7 * guino(t, 1.3), moco=.4 * np.exp(-((t - .95) / .2) ** 2) * np.sin(t * 13), papada=.3 * np.exp(-((t - .95) / .25) ** 2) * np.sin(t * 17), I=CARP, D=ala(t, (0, ESCR), (.30, ESCR), (.48, TIRON), (.62, TIRON), (.90, DA), (2.4, DA))), False, arranca=.45, prop='multa')
# multas: tres seguidas a manotazos, en ,84 · 1,24 · 1,52; las hojas salen volando (las mueve el motor)
MT = (.84, 1.24, 1.52)
def multas(t, u):
    ks = [(0, ESCR), (.50, ESCR)]
    for i, m in enumerate(MT): ks += [(m - .13, TIRON), (m, DA), (m + (.06 if i < 2 else .5), DA)]
    ks += [(2.6, JARRA)]; g = [.45, -.45, 0.]; e = float(s_(0, .1, t) * s_(.60, .5, t)); D = ala(t, *ks); D['m'] = tuple(V(*D['m']) + V(.012 * np.sin(t * 40) * e, .008 * np.sin(t * 52) * e, 0)); r = sum(np.exp(-((t - m - .03) / .05) ** 2) for m in MT)
    return pose(**{**seria, 'cu1': .14 + .16 * r}, inc=.06 * r, giro=golpes(t, (0, 0.), (.72, g[0] * .4), (1.12, g[1] * .4), (1.40, 0.), v=.1), mira=(golpes(t, (0, .12), (.70, g[0]), (1.10, g[1]), (1.38, g[2])), golpes(t, (0, .55), (.70, 0.)), 0), lid=.32 + .7 * guino(t, 2.1), moco=.45 * r * np.sin(t * 14), papada=.5 * r * np.sin(t * 19), I=CARP, D=D)
clip('multas', 2.6, multas, False, golpes=list(MT), giro=[.45, -.45, 0.], prop='multas')
# tarjeta: roja al cielo en t = ,55 y mirada de piedra
ALTO = dict(m=(.175, .960, .130), polo=(1., -.1, -.2), pluma=(1, -.3, -.1), dir=(.06, 1., .06), fp=(1., 0, .1), cierra=.93); BOLS = dict(m=(.10, .60, .20), polo=(1., -.4, -.3), pluma=(.3, -1, 0), dir=(-.6, -.3, .1), fp=(0, -1, .1), cierra=.93)
clip('tarjeta', 2.6, lambda t, u: pose(**{**seria, 'aba': .92 + .08 * float(s_(.4, .55, t))}, y=.012 * float(s_(.3, .55, t)), mira=(golpes(t, (0, 0.), (.2, .35), (.5, 0.), (1.6, -.35), (2.0, 0.)), golpes(t, (0, .05), (.2, .30), (.5, -.08)), 0), pico=.30 * float(s_(.5, .58, t) * s_(1.05, .95, t)), lid=.32 + .7 * guino(t, 1.3), moco=.5 * np.exp(-((t - .62) / .2) ** 2) * np.sin(t * 13), papada=.5 * np.exp(-((t - .65) / .3) ** 2) * np.sin(t * 17), I=JARRA, D=ala(t, (0, BOLS), (.25, BOLS), (.55, ALTO), (2.6, ALTO))), False, arriba=.55, prop='tarjeta')
# var: dibuja el rectángulo de la tele con las dos alas (0,4 a 2,0): junta arriba, abre, baja y junta abajo
def cuadro(x, y): return dict(m=(.10 + x * .22, y, .300), polo=(1., -.6, -.1), pluma=(.4, -1, 0), dir=(-.10, .35, .85), fp=(.7, -.6, 0), cierra=.95)
VA = ((0, {}), (.40, cuadro(-.18, .930)), (.55, cuadro(-.18, .930)), (.95, cuadro(.62, .930)), (1.08, cuadro(.62, .930)), (1.45, cuadro(.62, .620)), (1.58, cuadro(.62, .620)), (1.95, cuadro(-.18, .620)), (2.3, cuadro(-.18, .620)), (2.8, JARRA))
clip('var', 3., lambda t, u: pose(**seria, mira=(golpes(t, (0, 0.), (.45, .0), (2.2, .5), (2.6, 0.)), golpes(t, (0, .05), (.45, -.02)), 0), pico=.22 * float(s_(2.2, 2.26, t) * s_(2.55, 2.45, t)), lid=.30 + .7 * guino(t, 1.0, 2.7), moco=.10 * np.sin(t * 11), papada=.15 * np.sin(t * 10), I=ala(t, *VA), D=ala(t, *VA)), False, dibuja=[.55, 1.95], prop='')
# anula: cruza y abre las alas a ras de pecho, «no es gol»
def anula(t, u): k = .5 + .5 * np.cos(u * TAU * 2); A = lambda d: dict(m=(.20 - .19 * k, .640 + d, .275 + d), polo=(1., -.2, -.2), pluma=(.5, -.8, -.1), dir=(.75 - 1.6 * k, -.06, .55), fp=(0, -1, .1), cierra=.35); return pose(**seria, giro=.03 * res(u, 2), mira=(-.10 * res(u, 1), .02, 0), pico=.28 * max(0, np.sin(u * TAU * 2)), lid=.30 + .7 * guino(t, .7), moco=.45 * np.sin(u * TAU * 2 + 1), papada=.40 * np.sin(u * TAU * 2 + .5), I=A(.02), D=A(-.02))
clip('anula', 1.5, anula, prop='')
# hincha: se ahueca con el abanico a tope, alas rozando el suelo, y suelta el gluglú
def hincha(t, u): g = float(s_(1.0, 1.1, t) * s_(1.9, 1.75, t)); A = dict(m=(.235, .430, .060), polo=(1., .3, -.4), pluma=(.5, -1, -.2), dir=(.18, -1., .05), fp=(.5, .1, -.8), cierra=.35); return pose(aba=1.05, cola=.05 + .03 * np.sin(t * 40) * float(s_(.8, .9, t) * s_(2.2, 2, t)), inc=-.08, cu1=-.20 + .55 * g, cu2=-.25 + .45 * g, y=.004 * res(u, 2), mira=(0, .12 - .20 * g, .10 * np.sin(t * 34) * g), pico=.32 * g * (.6 + .4 * np.sin(t * 34)), moco=.7 * np.sin(t * 13) * g + .08 * res(u, 2), papada=.6 * np.sin(t * 13 + .7) * g, lid=.15 + .5 * g + .8 * guino(t, .5, 2.5), I=A, D=A)
clip('hincha', 3., hincha, gluglu=1.05, prop='')

if __name__ == '__main__':
    bind = np.tile(np.eye(4), (len(HUESOS), 1, 1))
    for h in HUESOS: bind[IX[h], :3, 3] = J[PIV[h]]
    M = dict(piel=piel(), plumas=emplumar(), duro=duro(), chaleco=chaleco()); [m.update(nq=127) for m in M.values()]; ex = dict(clips=info, ojo=[.0288, 1.026, .150], casco=CASCO.tolist(), puno={l: (J['muneca' + l] * .15 + J['punta' + l] * .85).round(4).tolist() for l in 'ID'}); write_pack(OUT, M, dict(names=HUESOS, bind=bind), clips, ex)
    print({k: len(np.ravel(m['index'])) // 3 for k, m in M.items()}, 'huesos', len(HUESOS))
