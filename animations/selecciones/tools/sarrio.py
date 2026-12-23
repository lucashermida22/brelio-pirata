"""El sarrio (rebeco pirenaico, Rupicapra pyrenaica) de la escena secreta: esculpido con funciones de distancia, con esqueleto y movimientos calculados aquí.
Sin modelos ni fotos de nadie. Escribe assets/sarrio.pack (malla «cerca», malla «lejos» y clips).
  uv venv v && uv pip install --python v/bin/python bpy==5.3.1 numpy scipy scikit-image && v/bin/python animations/selecciones/tools/sarrio.py
Metros, +Y arriba, mira a +Z, pezuñas en y = 0. Color de vértice: r = cuerno, g = pezuña/hocico, b = largo del pelo, a = oclusión.
"""
import os, sys
import numpy as np
from scipy.sparse import coo_matrix, diags
from skimage.measure import marching_cubes
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sarrio.pack')
V = lambda *a: np.array(a, float)

# ---- esqueleto en reposo (lado izquierdo en +X) ----
J = dict(pelvis=V(0, .640, -.300), lomo=V(0, .655, -.080), torax=V(0, .640, .130), cuello=V(0, .665, .330), nuca=V(0, .830, .455), cabeza=V(0, .960, .540), morro=V(0, .862, .742), mand=V(0, .915, .585), cola=V(0, .705, -.425), colaf=V(0, .640, -.485))
for s, l in ((1, 'I'), (-1, 'D')):
    J.update({'d_hombro' + l: V(.080 * s, .520, .300), 'd_codo' + l: V(.082 * s, .440, .195), 'd_rod' + l: V(.076 * s, .245, .225), 'd_menu' + l: V(.074 * s, .080, .215), 'd_pez' + l: V(.074 * s, .000, .250),
              't_cad' + l: V(.075 * s, .585, -.300), 't_bab' + l: V(.098 * s, .430, -.195), 't_corv' + l: V(.078 * s, .278, -.400), 't_menu' + l: V(.076 * s, .085, -.372), 't_pez' + l: V(.076 * s, .000, -.335), 'oreja' + l: V(.040 * s, .992, .505), 'orejaf' + l: V(.105 * s, 1.050, .455)})
HUESOS = [('pelvis', 'pelvis', 'lomo'), ('lomo', 'lomo', 'torax'), ('torax', 'torax', 'cuello'), ('cuello', 'cuello', 'nuca'), ('nuca', 'nuca', 'cabeza'), ('cabeza', 'cabeza', 'morro'), ('mand', 'mand', 'morro'), ('cola', 'cola', 'colaf')]
for l in 'ID': HUESOS += [('oreja' + l, 'oreja' + l, 'orejaf' + l), ('d_brazo' + l, 'd_hombro' + l, 'd_codo' + l), ('d_ante' + l, 'd_codo' + l, 'd_rod' + l), ('d_cana' + l, 'd_rod' + l, 'd_menu' + l), ('d_pie' + l, 'd_menu' + l, 'd_pez' + l), ('t_muslo' + l, 't_cad' + l, 't_bab' + l), ('t_pierna' + l, 't_bab' + l, 't_corv' + l), ('t_cana' + l, 't_corv' + l, 't_menu' + l), ('t_pie' + l, 't_menu' + l, 't_pez' + l)]
N = [h[0] for h in HUESOS]; IX = {n: i for i, n in enumerate(N)}

# ---- escultura ----
H = .0045; LO, HI = V(-.21, -.02, -.60), V(.21, 1.24, .82); DIM = np.ceil((HI - LO) / H).astype(int); EJ = [LO[k] + H * np.arange(DIM[k]) for k in range(3)]
class Campo:
    def __init__(s): s.d = np.full(DIM, .3, np.float32)
    def zona(s, a, b, m):
        lo, hi = np.minimum(a, b) - m, np.maximum(a, b) + m; i0 = np.clip(((lo - LO) / H).astype(int), 0, DIM); i1 = np.clip(((hi - LO) / H).astype(int) + 1, 0, DIM); S = tuple(slice(p, q) for p, q in zip(i0, i1))
        return S, np.meshgrid(*[EJ[k][S[k]] for k in range(3)], indexing='ij', sparse=True)
    def une(s, S, d, k):
        q = s.d[S]; h = np.maximum(k - np.abs(q - d), 0) / k if k > 0 else 0; s.d[S] = np.minimum(q, d) - h * h * k * .25
    def cono(s, a, b, ra, rb, k=.02, ax=1.):      # cápsula de radios ra→rb; ax aplasta (<1) el ancho en X
        a, b = V(*a), V(*b); S, (x, y, z) = s.zona(a, b, max(ra, rb) / min(ax, 1) + k + .02); w = b - a; l2 = (w * w).sum(); px, py, pz = x - a[0], y - a[1], z - a[2]
        t = np.clip((px * w[0] + py * w[1] + pz * w[2]) / l2, 0, 1); d = np.sqrt(((px - t * w[0]) / ax) ** 2 + (py - t * w[1]) ** 2 + (pz - t * w[2]) ** 2) - (ra + (rb - ra) * t); s.une(S, (d * min(ax, 1)).astype(np.float32), k)
    def elip(s, c, r, k=.02, inc=0.):             # elipsoide, girado «inc» alrededor de X
        c, r = V(*c), V(*r); m = r.max(); S, (x, y, z) = s.zona(c, c, m + k + .02); px, py, pz = x - c[0], y - c[1], z - c[2]; C, D = np.cos(inc), np.sin(inc); py, pz = py * C + pz * D, -py * D + pz * C
        a = np.sqrt((px / r[0]) ** 2 + (py / r[1]) ** 2 + (pz / r[2]) ** 2); g = np.sqrt((px / r[0] ** 2) ** 2 + (py / r[1] ** 2) ** 2 + (pz / r[2] ** 2) ** 2) + 1e-6; return S, (a * (a - 1) / g).astype(np.float32), k
    def pon(s, *a, **q): s.une(*s.elip(*a, **q))
    def quita(s, *a, **q): S, d, k = s.elip(*a, **q); o = s.d[S]; h = np.maximum(k - np.abs(o + d), 0) / k; s.d[S] = np.maximum(o, -d) + h * h * k * .25
c = Campo(); j = J
# tronco: caja del pecho honda, vientre recogido, grupa redonda y cruz marcada
c.pon((0, .565, .190), (.118, .165, .215)); c.pon((0, .570, -.030), (.124, .142, .235), k=.09); c.pon((0, .600, -.285), (.112, .135, .165), k=.09); c.pon((0, .690, .230), (.050, .070, .130), k=.07); c.cono((0, .690, .16), (0, .700, -.26), .062, .066, k=.07); c.pon((0, .545, .335), (.078, .110, .085), k=.07)
# cuello: grueso en la base, con el pelo de invierno
c.cono((0, .625, .300), (0, .800, .430), .108, .074, k=.08, ax=.80); c.cono((0, .800, .430), (0, .945, .525), .073, .056, k=.05, ax=.86)
# cabeza: cráneo, frente, cara corta que se afina, carrillos y mandíbula
eje = (j['morro'] - j['cabeza']) / np.linalg.norm(j['morro'] - j['cabeza']); arr = V(0, eje[2], -eje[1]); P = lambda f, u, x=0.: j['cabeza'] + eje * f + arr * u + V(x, 0, 0)
c.pon(P(.012, .016), (.049, .052, .060), k=.03, inc=.45); c.pon(P(.060, .018), (.043, .040, .052), k=.03, inc=.45); c.cono(P(.070, .004), P(.198, -.006), .041, .0235, k=.03, ax=.90); c.cono(P(.045, -.034), P(.180, -.026), .034, .0165, k=.022, ax=.85)
c.pon(P(.216, -.004), (.0235, .021, .019), k=.018); c.pon(P(.205, -.030), (.016, .011, .020), k=.012, inc=.45)
for s in (1, -1):
    l = 'I' if s > 0 else 'D'
    c.pon(P(.070, .024, .034 * s), (.0155, .0165, .024), k=.018, inc=.45); c.quita(P(.074, .016, .0505 * s), (.0085, .0100, .0130), k=.006, inc=.45); c.pon(P(.074, .016, .0405 * s), (.0105, .0112, .0118), k=.0015)      # ceja, cuenca y globo
    c.quita(P(.226, .004, .0145 * s), (.0055, .0035, .0085), k=.004, inc=.2); c.quita(P(.205, -.0205, .016 * s), (.012, .0016, .022), k=.003, inc=.45)
    # oreja: hoja hueca
    a, b = j['oreja' + l], j['orejaf' + l]; m = a * .45 + b * .55; c.cono(a, m, .0145, .0215, k=.012); c.cono(m, b, .0215, .004, k=.010); n = V(.35 * s, .15, .92); n /= np.linalg.norm(n); q = m + n * .020; c.quita(q, (.0135, .030, .0175), k=.004, inc=-.45)
    # delantera: paletilla, brazo, antebrazo, caña, menudillo y pezuña hendida
    h, co, r, me, p = (j['d_' + q + l] for q in ('hombro', 'codo', 'rod', 'menu', 'pez')); c.cono((.062 * s, .680, .225), h, .052, .060, k=.05, ax=.75); c.cono(h, co, .056, .043, k=.045); c.cono(co, r, .0365, .0195, k=.03); c.pon(r, (.0195, .0245, .0205), k=.016); c.cono(r, me, .0160, .0135, k=.012); c.pon(me, (.0165, .0170, .0175), k=.012)
    ca, bb, cv, mt, pt = (j['t_' + q + l] for q in ('cad', 'bab', 'corv', 'menu', 'pez')); c.cono(ca + V(-.010 * s, .02, .02), bb, .092, .058, k=.06, ax=.72); c.cono(ca + V(0, -.02, -.06), bb * .35 + cv * .65, .066, .030, k=.05, ax=.75); c.cono(bb, cv, .048, .0195, k=.04); c.cono(cv + V(0, .012, -.012), cv - V(0, .03, 0), .0180, .0170, k=.014); c.cono(cv, mt, .0175, .0138, k=.012); c.pon(mt, (.0165, .0175, .0180), k=.012)
    for q, w in ((me, p), (mt, pt)):
        for e in (-1, 1): c.cono(q + V(.0065 * e, -.012, .006), w + V(.0095 * e, .013, .000), .0105, .0125, k=.006); c.cono(w + V(.0095 * e, .012, -.014), w + V(.0085 * e, .007, .022), .0125, .0070, k=.004)
        S, (x, y, z) = c.zona(w, w, .08); c.d[S] = np.maximum(c.d[S], (-(y + 0 * x + 0 * z)).astype(np.float32))
c.cono(j['cola'] + V(0, 0, .02), j['colaf'], .024, .012, k=.02)
carne = c.d.copy(); carne_c = c
# cuernos: suben rectos y se doblan en gancho hacia atrás
cu = Campo()
for s in (1, -1):
    b0 = P(.040, .048, .0205 * s); up = V(.10 * s, .985, .10); up /= np.linalg.norm(up); bk = V(.12 * s, 0, -1.); R = .031; q = [b0 - up * .012, b0 + up * .045, b0 + up * .09, b0 + up * .115 + V(0, 0, .002)]; o = q[-1] + bk * R
    for a in np.linspace(.3, 3.5, 9): q.append(o - bk * R * np.cos(a) + up * R * np.sin(a))
    ra = np.interp(np.arange(len(q)), [0, 3, len(q) - 1], [.0118, .0085, .0016])
    for i in range(len(q) - 1): cu.cono(q[i], q[i + 1], ra[i], ra[i + 1], k=.002)
TOT = np.minimum(carne, cu.d)
P0, F0, _, _ = marching_cubes(TOT, 0, spacing=(H,) * 3); P0 = P0 + LO; F0 = F0[:, ::-1].astype(int)
if np.einsum('ij,ij->i', P0[F0[:, 0]], np.cross(P0[F0[:, 1]], P0[F0[:, 2]])).sum() < 0: F0 = F0[:, ::-1]
print('escultura', len(P0), len(F0))

# ---- reducción en Blender ----
import bpy
def reduce(n):
    me = bpy.data.meshes.new('s'); me.from_pydata(P0.tolist(), [], F0.tolist()); o = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(o)
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 2
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / len(F0)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); p = np.array([v.co[:] for v in e.vertices]); f = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o); return p, f

def normales(p, f):
    n = np.zeros_like(p); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def muestra(A, p): from scipy.ndimage import map_coordinates; return map_coordinates(A, ((p - LO) / H).T, order=1, mode='nearest')
RAD = dict(pelvis=.13, lomo=.13, torax=.13, cuello=.09, nuca=.07, cabeza=.05, mand=.024, cola=.03, oreja=.022, d_brazo=.055, d_ante=.028, d_cana=.017, d_pie=.018, t_muslo=.075, t_pierna=.034, t_cana=.017, t_pie=.018)
def pesos(p, f):
    n = len(p); W = np.zeros((n, len(N)))
    for i, (h, a, b) in enumerate(HUESOS):
        a, b = J[a], J[b]; w = b - a; t = np.clip(((p - a) @ w) / (w @ w), 0, 1); d = np.linalg.norm(p - a - t[:, None] * w, axis=1); base = h[:-1] if h[-1] in 'ID' and h != 'pelvis' else h; W[:, i] = np.exp(-(d / RAD[base]) ** 2 * 2.2) + 1e-9
        if h[-1] in 'ID' and h != 'pelvis': W[:, i] *= 1 / (1 + np.exp(-p[:, 0] * (1 if h[-1] == 'I' else -1) / .008))
        if base.startswith(('d_', 't_')): W[:, i] *= np.clip((.68 - p[:, 1]) / .17, 0, 1)
        if base == 'oreja': W[:, i] *= np.clip((np.abs(p[:, 0]) - .036) / .018, 0, 1) * 6
        if base == 'mand': fr, u = (p - J['cabeza']) @ eje, (p - J['cabeza']) @ arr; W[:, i] = np.clip((-.018 - u) / .008, 0, 1) * np.clip((fr - .05) / .05, 0, 1) * 8 * (p[:, 1] > .8)
    cab = np.clip(((p - J['cabeza']) @ eje + .02) / .03, 0, 1) * (p[:, 1] > .8); arriba = np.maximum(cab, np.clip(((p - J['cabeza']) @ arr - .035) / .02, 0, 1) * (p[:, 1] > .9))
    for h in N:
        if h in ('cuello', 'nuca', 'torax'): W[:, IX[h]] *= 1 - arriba
    W[:, IX['cabeza']] += arriba * (W[:, [IX['orejaI'], IX['orejaD'], IX['mand']]].sum(1) < .3)
    W /= W.sum(1, keepdims=True); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    rig = (p[:, 1] > .86) & (p[:, 2] > .46)
    for _ in range(max(3, len(p) // 600)): W2 = .5 * W + .5 * (A @ W); W = np.where(rig[:, None], .85 * W + .15 * W2, W2)
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); return k, w / w.sum(1, keepdims=True)
def malla(n):
    p, f = reduce(n); f = f[np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) > 1e-12]; nr = normales(p, f); k, w = pesos(p, f)
    cuerno = (muestra(cu.d, p) < muestra(carne, p) - .0005) * 1.; fr, u = (p - J['cabeza']) @ eje, (p - J['cabeza']) @ arr; morro = np.clip((fr - .214) / .012, 0, 1) * (p[:, 1] > .8); pez = np.clip((.030 - p[:, 1]) / .008, 0, 1)
    ao = np.ones(len(p))
    for r in (.02, .05, .10): ao -= np.clip(1 - muestra(TOT, p + nr * r) / r, 0, 1) * .27
    y = p[:, 1]; largo = np.clip((y - .22) / .3, .10, 1) * np.where(y > .84, .25, 1); lomo = np.clip((y - .68) / .06, 0, 1) * (np.abs(p[:, 0]) < .035) * (p[:, 2] < .42); largo = np.clip(largo * .8 + lomo * .35, 0, 1) * (1 - np.maximum.reduce([cuerno, morro, pez])); largo *= np.clip((np.linalg.norm((p - P(.074, .016, 0)) * V(0, 1, 1), axis=1) - .016) / .02, 0, 1) ** (y > .85)
    col = np.stack([cuerno, np.maximum(morro, pez), largo, np.clip(ao, .25, 1)], 1) * 255; return dict(position=p, normal=nr, index=f, color=np.round(np.clip(col, 0, 255)), joints=k, weights=w)

# ---- movimientos ----
def rot(ax, a): x, y, z = ax; C, S = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + S * K + (1 - C) * K @ K
RX, RY, RZ = (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a)), (lambda a: rot((0, 0, 1), a))      # RX(+) = morro abajo
def entre(u, v): u, v = u / np.linalg.norm(u), v / np.linalg.norm(v); x = np.cross(u, v); s = np.linalg.norm(x); return np.eye(3) if s < 1e-7 else rot(x / s, np.arctan2(s, u @ v))
def dos(a, b, l1, l2, haciaz):                   # codo de una cadena de dos huesos en el plano que pasa por Z
    d = b - a; L = np.clip(np.linalg.norm(d), abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4); d /= np.linalg.norm(d); b = a + d * L; x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(l1 * l1 - x * x, 0)); q = V(0, 0, haciaz) - d * d[2] * haciaz; return a + d * x + q / np.linalg.norm(q) * h, b
def pose(y=0, z=0, cab=0, arco=0, lado=0, cue=0, cuy=0, ca=0, cay=0, caz=0, mand=0, cola=0, orej=(0, 0), pies=None, canas=None, cuerpo=0):
    """cabeceo del tronco (+ morro abajo), arco del lomo, cuello, cabeza… pies: 4 sitios [x,y,z] del menudillo (dI dD tI tD); canas: inclinación de cada caña (+ pie atrás)"""
    M = {}; G = lambda R, o, q: (R, o + 0 * q)
    c0 = V(0, .62, -.05); R0 = RY(cuerpo) @ RX(cab) @ RZ(lado); o = lambda q, R, b, B: B + R @ (q - b)
    B = c0 + V(0, y, z); Rl = R0; pl = o(J['lomo'], Rl, c0, B); Rp = R0 @ RX(-arco); Rt = R0 @ RX(arco)
    M['lomo'] = (Rl, pl); M['pelvis'] = (Rp, o(J['pelvis'], Rp, J['lomo'], pl)); pt = o(J['torax'], Rl, J['lomo'], pl); M['torax'] = (Rt, pt)
    pc = o(J['cuello'], Rt, J['torax'], pt); Rc = Rt @ RY(cuy * .5) @ RX(cue * .55); M['cuello'] = (Rc, pc); pn = o(J['nuca'], Rc, J['cuello'], pc); Rn = Rc @ RY(cuy * .5) @ RX(cue * .45); M['nuca'] = (Rn, pn); ph = o(J['cabeza'], Rn, J['nuca'], pn); Rh = Rn @ RY(cay) @ RX(ca) @ RZ(caz); M['cabeza'] = (Rh, ph)
    M['mand'] = (Rh @ RX(mand), o(J['mand'], Rh, J['cabeza'], ph)); M['cola'] = (Rp @ RX(cola), o(J['cola'], Rp, J['pelvis'], M['pelvis'][1]))
    for i, l in enumerate('ID'): s = 1 - 2 * i; M['oreja' + l] = (Rh @ RY(s * orej[i]) @ RZ(-s * abs(orej[i]) * .4), o(J['oreja' + l], Rh, J['cabeza'], ph))
    for i in range(4):
        d, l = i < 2, 'ID'[i % 2]; pre = 'd_' if d else 't_'; n = ('hombro', 'codo', 'rod', 'menu', 'pez') if d else ('cad', 'bab', 'corv', 'menu', 'pez'); q = [J[pre + k + l] for k in n]; hs = ('d_brazo', 'd_ante', 'd_cana', 'd_pie') if d else ('t_muslo', 't_pierna', 't_cana', 't_pie'); Rb, bb, ob = (Rt, J['torax'], pt) if d else (Rp, J['pelvis'], M['pelvis'][1])
        a = o(q[0], Rb, bb, ob); L = [np.linalg.norm(q[k + 1] - q[k]) for k in range(4)]; pie = V(*pies[i]); u = RX(canas[i]) @ ((q[2] - q[3]) / L[2]); r = pie + u * L[2]; e, r = dos(a, r, L[0], L[1], -1 if d else 1); pie = r - u * L[2]
        for k, (p0, p1, b0, b1) in enumerate(((a, e, q[0], q[1]), (e, r, q[1], q[2]), (r, pie, q[2], q[3]))): u, v = b1 - b0, p1 - p0; g = RX(np.arctan2(u[1] * v[2] - u[2] * v[1], u[1] * v[1] + u[2] * v[2])); M[hs[k] + l] = (entre(g @ u, v) @ g, p0)      # primero en el plano de la zancada, para que la pata no se retuerza
        M[hs[3] + l] = (RX(np.clip((pie[1] - .08) * 6, 0, 1) * .55 + (canas[i] * .5 if pie[1] > .1 else 0)), pie)
    W = np.tile(np.eye(4), (len(N), 1, 1))
    for h in N: W[IX[h], :3, :3], W[IX[h], :3, 3] = M[h]
    return W
S1 = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1)); PIE = [J['d_menuI'], J['d_menuD'], J['t_menuI'], J['t_menuD']]; TAU = 2 * np.pi
def ciclo(P_): return lambda x: (lambda f, i: P_[i % len(P_)] * (1 - (3 * f * f - 2 * f ** 3)) + P_[(i + 1) % len(P_)] * (3 * f * f - 2 * f ** 3))(x * len(P_) % 1, int(x * len(P_)))
rumia = lambda t: .10 * max(0, np.sin(t * TAU * 1.67)); quieto = [0, 0, 0, 0]; clips = {}
def clip(n, frames, fn, fps=30, loop=True): clips[n] = dict(world=np.array([fn(i / (frames if loop else frames - 1)) for i in range(frames)]), fps=fps, loop=loop)
tic = lambda p, a, w=.05: np.exp(-((p - a) / w) ** 2)
clip('mira', 90, lambda p: pose(y=.004 * np.sin(p * TAU), cue=-.10 + .03 * np.sin(p * TAU), cuy=.10 * np.sin(p * TAU), ca=.10, cay=.12 * np.sin(p * TAU + .6), mand=rumia(p * 3), orej=(.7 * tic(p, .3), .8 * tic(p, .7)), cola=.7 * tic(p, .45, .03) + .7 * tic(p, .52, .03), pies=PIE, canas=quieto))
clip('pace', 90, lambda p: pose(y=-.09, cab=.20, cue=2.02 + .05 * np.sin(p * TAU * 2), cuy=.18 * np.sin(p * TAU), ca=-.62 + .10 * np.sin(p * TAU * 5), mand=.14 * max(0, np.sin(p * TAU * 5)), orej=(.6 * tic(p, .6), 0), cola=.8 * tic(p, .2, .03), pies=[PIE[0] + V(.015, 0, .07), PIE[1] + V(-.01, 0, -.04), PIE[2], PIE[3] + V(0, 0, .05)], canas=[-.2, .15, 0, -.1]))
# giro de cuello: el tiempo es el ángulo, de -2 a 2 radianes
clip('gira', 41, lambda p: pose(cue=-.16, cuy=(p * 4 - 2) * .74, ca=.10, cay=(p * 4 - 2) * .26, orej=(.15, .15), pies=PIE, canas=quieto), loop=False)
# de puntillas en una cima: las cuatro pezuñas juntas
junta = [V(.030, .080, .020), V(-.030, .080, .020), V(.032, .085, -.055), V(-.032, .085, -.055)]
clip('cima', 90, lambda p: pose(y=.012 + .006 * np.sin(p * TAU * 2), z=.045, lado=.035 * np.sin(p * TAU), arco=.26, cue=-.05, cuy=.45 * np.sin(p * TAU), cay=.35 * np.sin(p * TAU + .4), caz=.06 * np.sin(p * TAU), mand=rumia(p * 3), orej=(.5 * tic(p, .2), .6 * tic(p, .6)), cola=.9 * tic(p, .5, .04), pies=junta, canas=[.42, .42, -.30, -.30]))
# bote con las cuatro patas tiesas. Apoyo hasta CF (recorre PASO m), el resto en el aire; la altura la pone la escena
CF, PASO = .20, .56
def bota(p):
    ap = p < CF; k = p / CF if ap else (p - CF) / (1 - CF); hz = PASO * (.5 - k) if ap else PASO * (-.5 + S1(0, 1, k)); al = 0 if ap else np.sin(k * np.pi); dob = np.sin(k * np.pi) if ap else 0
    pies = [q + V(-np.sign(q[0]) * .012 * al, -.012 * al, hz + (.03 if i < 2 else -.05) * al) for i, q in enumerate(PIE)]; return pose(y=-.085 * dob + .035 * al, cab=.10 * (np.cos(k * np.pi) if not ap else -np.cos(k * np.pi)), arco=.20 * al + .05, cue=-.25 + .42 * al, ca=.22 * al, orej=(.5 * al, .5 * al), cola=-1.3, pies=pies, canas=[-hz * (1.1 if i < 2 else 1.0) for i in range(4)])
clip('bota', 30, bota)
# galope a saltos: empujan las traseras, recogen las delanteras. Apoyos de C2 del ciclo; cada pata recorre P2 m
C2, P2, fase = .28, .80, [.52, .60, .0, .07]
def galopa(p):
    pies, ca = [], []
    for i, q in enumerate(PIE):
        x = (p - fase[i]) % 1; ap = x < C2; k = x / C2 if ap else (x - C2) / (1 - C2); hz = P2 * (.5 - k) if ap else P2 * (-.5 + S1(0, .92, k)); al = 0 if ap else np.sin(k ** (.8 if i < 2 else .55) * np.pi); pies.append(q + V(0, al * (.20 if i < 2 else .11), hz + (.06 if i < 2 else -.12))); ca.append(-hz * .85 + al * (1.15 if i < 2 else .35))
    a = np.cos((p - .10) * TAU); return pose(y=.035 * np.cos((p - .37) * 2 * TAU) * .6 - .03, cab=-.13 * np.sin((p + .08) * TAU), arco=.17 * np.cos((p - .92) * TAU) + .10, cue=.28 + .16 * np.sin((p + .2) * TAU), ca=-.16 - .08 * np.sin((p + .2) * TAU), orej=(.7, .7), cola=-1.1, pies=pies, canas=ca)
clip('galopa', 30, galopa, fps=60)
# salto largo, una vez: 0–.14 empuja, .14–.86 vuela, .86–1 cae de manos
def salto(p):
    k = np.clip((p - .14) / .72, 0, 1); al = np.sin(k * np.pi); sale, cae = 1 - S1(.05, .32, p), S1(.62, .88, p); f = V(0, 0, 0); pd = [q + V(0, .26 * S1(.02, .2, p) * (1 - cae) + .02 * al, .10 * S1(.0, .3, p) + .16 * cae * (1 - S1(.9, 1, p))) for q in PIE[:2]]; pt = [q + V(0, .20 * S1(.45, .72, p) * (1 - .5 * S1(.86, 1, p)), -.05 - .27 * S1(.0, .22, p) * (1 - S1(.42, .75, p)) + .10 * S1(.6, .85, p)) for q in PIE[2:]]
    return pose(y=-.07 * tic(p, .03, .05) - .06 * tic(p, .97, .05) + .03 * al, cab=-.42 * S1(-.05, .12, p) * (1 - S1(.25, .7, p)) + .36 * S1(.45, .8, p) * (1 - S1(.88, 1, p)), arco=-.10 * tic(p, .25, .12) + .22 * tic(p, .6, .16), cue=.15 + .25 * al - .35 * S1(.6, .85, p), ca=-.10 * al, orej=(.7, .7), cola=-1.2, pies=pd + pt, canas=[1.25 * S1(.04, .2, p) * (1 - cae) - .25 * cae] * 2 + [.75 * S1(.0, .22, p) * (1 - S1(.45, .75, p)) - .2 * cae] * 2)
clip('salto', 45, salto, loop=False)
# cabezazo: se alza de manos, estira el cuello y golpea en .5
def cabezazo(p):
    al = S1(.0, .38, p) * (1 - S1(.62, .95, p)); g = S1(.40, .50, p) * (1 - S1(.55, .8, p)); return pose(y=.10 * al, z=-.03 * al, cab=-.62 * al, arco=.05 * al, cue=-.35 * al + .85 * g, ca=.25 * al + .30 * g, orej=(.5, .5), cola=-.8 * al, pies=[q + V(0, .42 * al, .10 * al) for q in PIE[:2]] + [q + V(0, 0, .05 * al) for q in PIE[2:]], canas=[1.1 * al, 1.3 * al, -.1 * al, -.1 * al])
clip('cabezazo', 40, cabezazo, loop=False)

if __name__ == '__main__':
    bind = np.tile(np.eye(4), (len(N), 1, 1))
    for i, (_, a, _) in enumerate(HUESOS): bind[i, :3, 3] = J[a]
    G = dict(cerca=malla(16000), lejos=malla(1200))
    ojo = P(.074, .016, .0405); ex = dict(ojo=ojo.tolist(), cabeza=J['cabeza'].tolist(), eje=eje.tolist(), arr=arr.tolist(), apoyo=CF, paso=PASO, v2=P2 / (C2 * .5))
    write_pack(OUT, G, dict(names=N, bind=bind), clips, ex)
