"""El ciervo ibérico (Cervus elaphus hispanicus) del foso de Jaca, macho y hembra: esculpido con funciones de distancia, con esqueleto y movimientos calculados aquí.
Sin modelos ni fotos de nadie. Mismo método que tools/sarrio.py. Escribe assets/ciervo.pack (mallas «macho», «hembra» y sus versiones de lejos, y los clips).
  python animations/selecciones/tools/ciervo.py        (bpy 5.3.1, numpy, scipy y scikit-image; unos minutos)
Metros, +Y arriba, mira a +Z, pezuñas en y = 0. Color de vértice: r = cuerna (y entonces a = 1 menos la punta clara), g = pezuña/hocico, b = largo del pelo, a = oclusión.
"""
import os, sys
import numpy as np
from scipy.sparse import coo_matrix, diags
from skimage.measure import marching_cubes
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ciervo.pack')
V = lambda *a: np.array(a, float)

# ---- esqueleto en reposo (lado izquierdo en +X) ----
J = dict(pelvis=V(0, .955, -.46), lomo=V(0, .965, -.12), torax=V(0, .93, .18), cuello=V(0, .98, .46), nuca=V(0, 1.24, .665), cabeza=V(0, 1.475, .79), morro=V(0, 1.335, 1.09), mand=V(0, 1.41, .85), cola=V(0, 1.0, -.655), colaf=V(0, .90, -.725))
for s, l in ((1, 'I'), (-1, 'D')):
    J.update({'d_hombro' + l: V(.115 * s, .77, .42), 'd_codo' + l: V(.115 * s, .66, .27), 'd_rod' + l: V(.105 * s, .375, .31), 'd_menu' + l: V(.10 * s, .115, .30), 'd_pez' + l: V(.10 * s, .000, .345),
              't_cad' + l: V(.11 * s, .87, -.46), 't_bab' + l: V(.145 * s, .65, -.30), 't_corv' + l: V(.11 * s, .44, -.605), 't_menu' + l: V(.105 * s, .125, -.56), 't_pez' + l: V(.105 * s, .000, -.51), 'oreja' + l: V(.056 * s, 1.535, .745), 'orejaf' + l: V(.205 * s, 1.625, .70)})
HUESOS = [('pelvis', 'pelvis', 'lomo'), ('lomo', 'lomo', 'torax'), ('torax', 'torax', 'cuello'), ('cuello', 'cuello', 'nuca'), ('nuca', 'nuca', 'cabeza'), ('cabeza', 'cabeza', 'morro'), ('mand', 'mand', 'morro'), ('cola', 'cola', 'colaf')]
for l in 'ID': HUESOS += [('oreja' + l, 'oreja' + l, 'orejaf' + l), ('d_brazo' + l, 'd_hombro' + l, 'd_codo' + l), ('d_ante' + l, 'd_codo' + l, 'd_rod' + l), ('d_cana' + l, 'd_rod' + l, 'd_menu' + l), ('d_pie' + l, 'd_menu' + l, 'd_pez' + l), ('t_muslo' + l, 't_cad' + l, 't_bab' + l), ('t_pierna' + l, 't_bab' + l, 't_corv' + l), ('t_cana' + l, 't_corv' + l, 't_menu' + l), ('t_pie' + l, 't_menu' + l, 't_pez' + l)]
N = [h[0] for h in HUESOS]; IX = {n: i for i, n in enumerate(N)}

# ---- escultura ----
H = .006; LO, HI = V(-.27, -.03, -.84), V(.27, 1.72, 1.17); DIM = np.ceil((HI - LO) / H).astype(int); EJ = [LO[k] + H * np.arange(DIM[k]) for k in range(3)]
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

j = J; eje = (j['morro'] - j['cabeza']) / np.linalg.norm(j['morro'] - j['cabeza']); arr = V(0, eje[2], -eje[1]); P = lambda f, u, x=0.: j['cabeza'] + eje * f + arr * u + V(x, 0, 0)
INC = float(np.arctan2(-eje[1], eje[2])); OJO = P(.100, .020, .0575)
def esculpe(macho):
    c = Campo(); g = 1.22 if macho else 1.
    # tronco: pecho hondo, vientre recogido, grupa redonda y cruz marcada
    c.pon((0, .865, .27), (.150 + .012 * macho, .222, .30)); c.pon((0, .86, -.05), (.168, .200, .34), k=.12); c.pon((0, .895, -.44), (.152, .185, .235), k=.12); c.pon((0, 1.03, .34), (.066, .085, .19), k=.10); c.cono((0, 1.035, .24), (0, 1.035, -.42), .078, .086, k=.10); c.pon((0, .83, .47), (.100, .150, .115), k=.10)
    # cuello: largo; el del macho, ancho y con la melena del invierno
    c.cono((0, .92, .42), (0, 1.22, .645), .150 * g ** .6, .092 * g, k=.11, ax=.76); c.cono((0, 1.22, .645), (0, 1.445, .765), .090 * g, .068 * g ** .5, k=.06, ax=.82)
    if macho: c.cono((0, .95, .56), (0, 1.27, .72), .085, .060, k=.09, ax=.8)
    # cabeza: cráneo, frente, cara larga y fina, carrillos y mandíbula
    c.pon(P(.015, .018), (.066, .068, .082), k=.04, inc=INC); c.pon(P(.080, .020), (.057, .050, .072), k=.04, inc=INC); c.cono(P(.100, .004), P(.285, -.010), .053, .0315, k=.04, ax=.86); c.cono(P(.060, -.048), P(.262, -.040), .045, .0215, k=.03, ax=.80); c.cono(P(.12, .034), P(.27, .012), .026, .020, k=.03, ax=.9)
    c.pon(P(.312, -.008), (.0325, .0290, .0265), k=.022); c.pon(P(.297, -.046), (.0225, .0150, .0280), k=.016, inc=INC)
    for s in (1, -1):
        l = 'I' if s > 0 else 'D'
        # ceja, cuenca, globo, párpados y la fosa lagrimal, que en el ciervo es muy visible
        c.pon(P(.094, .031, .046 * s), (.0215, .0200, .036), k=.022, inc=INC); c.quita(P(.100, .020, .0690 * s), (.0110, .0130, .0180), k=.008, inc=INC); c.pon(OJO * V(s, 1, 1), (.0150, .0160, .0170), k=.0015)
        c.cono(P(.080, .0335, .064 * s), P(.119, .0315, .0615 * s), .0040, .0035, k=.005); c.cono(P(.082, .0065, .0645 * s), P(.120, .0065, .0610 * s), .0032, .0030, k=.005)
        c.quita(P(.142, .000, .0545 * s), (.0060, .0045, .0150), k=.006, inc=INC + .35)
        c.quita(P(.327, .004, .0195 * s), (.0080, .0050, .0110), k=.005, inc=.2); c.quita(P(.300, -.0290, .022 * s), (.0170, .0022, .032), k=.004, inc=INC)
        # oreja: hoja ancha y hueca
        a, b = j['oreja' + l], j['orejaf' + l]; m = a * .48 + b * .52; c.cono(a, m, .020, .0375, k=.016, ax=1.); c.cono(m, b, .0375, .006, k=.016); n = V(.42 * s, .05, .90); n /= np.linalg.norm(n); q = m + n * .030; c.quita(q, (.052, .040, .0260), k=.006, inc=-.35); q = a * .72 + b * .28 + n * .026; c.quita(q, (.024, .022, .018), k=.006)
        h, co, r, me, p = (j['d_' + q + l] for q in ('hombro', 'codo', 'rod', 'menu', 'pez')); c.cono((.085 * s, 1.0, .33), h, .070, .080, k=.07, ax=.72); c.cono(h, co, .076, .058, k=.06); c.cono(co, r, .048, .0250, k=.04); c.pon(r, (.0250, .0330, .0270), k=.02); c.cono(r, me, .0195, .0165, k=.015); c.pon(me, (.0200, .0215, .0220), k=.015)
        ca, bb, cv, mt, pt = (j['t_' + q + l] for q in ('cad', 'bab', 'corv', 'menu', 'pez')); c.cono(ca + V(-.014 * s, .03, .02), bb, .125, .078, k=.08, ax=.68); c.cono(ca + V(0, -.02, -.08), bb * .35 + cv * .65, .090, .038, k=.07, ax=.72); c.cono(bb, cv, .066, .0250, k=.05); c.cono(cv + V(0, .02, -.016), cv - V(0, .04, 0), .0240, .0215, k=.02); c.cono(cv, mt, .0215, .0170, k=.015); c.pon(mt, (.0205, .0225, .0225), k=.015)
        for q, w in ((me, p), (mt, pt)):
            for e in (-1, 1): c.cono(q + V(.009 * e, -.016, .008), w + V(.0125 * e, .018, .000), .0140, .0165, k=.008); c.cono(w + V(.0125 * e, .016, -.020), w + V(.0110 * e, .010, .032), .0165, .0090, k=.005)
            S, (x, y, z) = c.zona(w, w, .10); c.d[S] = np.maximum(c.d[S], (-(y + 0 * x + 0 * z)).astype(np.float32))
    c.cono(j['cola'] + V(0, 0, .03), j['colaf'], .034, .015, k=.03); d = c.d; p, f, _, _ = marching_cubes(d, 0, spacing=(H,) * 3); p = p + LO; f = f[:, ::-1].astype(int)
    if np.einsum('ij,ij->i', p[f[:, 0]], np.cross(p[f[:, 1]], p[f[:, 2]])).sum() < 0: f = f[:, ::-1]
    print('macho' if macho else 'hembra', len(p), len(f), flush=True); return d, p, f

# ---- reducción en Blender ----
import bpy
def reduce(P0, F0, n, cara=0):
    me = bpy.data.meshes.new('s'); me.from_pydata(P0.tolist(), [], F0.tolist()); o = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(o)
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 1
    vg = o.vertex_groups.new(name='c'); hd = np.nonzero(P0[:, 1] > 1.28)[0]; vg.add(hd.tolist(), 1., 'REPLACE')
    if cara:      # la cabeza y el cuerpo se reducen por separado, para que la cara conserve párpados, ollares y orejas
        nf = (P0[F0].mean(1)[:, 1] > 1.28).sum(); d = o.modifiers.new('d1', 'DECIMATE'); d.vertex_group = 'c'; d.invert_vertex_group = True; d.ratio = (n - cara + nf) / len(F0); d = o.modifiers.new('d2', 'DECIMATE'); d.vertex_group = 'c'; d.ratio = n / (n - cara + nf)
    else: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / len(F0)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); p = np.array([v.co[:] for v in e.vertices]); f = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o); return p, f

def normales(p, f):
    n = np.zeros_like(p); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def muestra(A, p): from scipy.ndimage import map_coordinates; return map_coordinates(A, ((p - LO) / H).T, order=1, mode='nearest')
RAD = dict(pelvis=.19, lomo=.19, torax=.19, cuello=.13, nuca=.10, cabeza=.075, mand=.034, cola=.04, oreja=.040, d_brazo=.08, d_ante=.040, d_cana=.023, d_pie=.025, t_muslo=.105, t_pierna=.048, t_cana=.023, t_pie=.025)
def pesos(p, f):
    n = len(p); W = np.zeros((n, len(N)))
    for i, (h, a, b) in enumerate(HUESOS):
        a, b = J[a], J[b]; w = b - a; t = np.clip(((p - a) @ w) / (w @ w), 0, 1); d = np.linalg.norm(p - a - t[:, None] * w, axis=1); base = h[:-1] if h[-1] in 'ID' and h != 'pelvis' else h; W[:, i] = np.exp(-(d / RAD[base]) ** 2 * 2.2) + 1e-9
        if h[-1] in 'ID' and h != 'pelvis': W[:, i] *= 1 / (1 + np.exp(-p[:, 0] * (1 if h[-1] == 'I' else -1) / .012))
        if base.startswith(('d_', 't_')): W[:, i] *= np.clip((1.0 - p[:, 1]) / .25, 0, 1)
        if base == 'oreja': W[:, i] *= np.clip((np.abs(p[:, 0]) - .058) / .024, 0, 1) * (p[:, 1] > 1.47) * 6
        if base == 'mand': fr, u = (p - J['cabeza']) @ eje, (p - J['cabeza']) @ arr; W[:, i] = np.clip((-.030 - u) / .010, 0, 1) * np.clip((fr - .07) / .07, 0, 1) * 8 * (p[:, 1] > 1.2) * (p[:, 2] > .8)
    cab = np.clip(((p - J['cabeza']) @ eje + .03) / .05, 0, 1) * (p[:, 1] > 1.2) * (p[:, 2] > .76); arriba = np.maximum(cab, np.clip(((p - J['cabeza']) @ arr - .045) / .03, 0, 1) * (p[:, 1] > 1.4))
    for h in N:
        if h in ('cuello', 'nuca', 'torax'): W[:, IX[h]] *= 1 - arriba
    W[:, IX['cabeza']] += arriba * (W[:, [IX['orejaI'], IX['orejaD'], IX['mand']]].sum(1) < .3)
    W /= W.sum(1, keepdims=True); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    rig = (p[:, 1] > 1.36) & (p[:, 2] > .72)
    for _ in range(max(3, len(p) // 600)): W2 = .5 * W + .5 * (A @ W); W = np.where(rig[:, None], .85 * W + .15 * W2, W2)
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); return k, w / w.sum(1, keepdims=True)
# cuerna de seis puntas por lado: tubos, unidos a la cabeza
def cuerna(lados):
    PP, FF, TT = [], [], []; n = 0
    for s in (1, -1):
        viga = None
        b = P(.030, .060, .038 * s); q = lambda *a: b + V(a[0] * s, a[1], a[2])
        ramas = [([q(-.004, -.03, .01), q(.012, .05, -.015), q(.075, .16, -.085), q(.165, .30, -.150), q(.225, .45, -.150), q(.245, .60, -.085), q(.225, .71, -.010)], [.0215, .0205, .0180, .0165, .0150, .0125, .0035]),
                 ([q(.010, .035, -.005), q(.030, .065, .075), q(.050, .120, .150), q(.055, .195, .185)], [.0150, .0125, .0095, .0028]), ([q(.045, .115, -.055), q(.080, .150, .020), q(.105, .215, .080), q(.110, .280, .095)], [.0125, .0105, .0080, .0025]),
                 ([q(.175, .325, -.155), q(.225, .355, -.085), q(.255, .420, -.035), q(.258, .480, -.025)], [.0120, .0100, .0075, .0025]), ([q(.238, .52, -.130), q(.300, .60, -.160), q(.330, .685, -.150)], [.0110, .0085, .0025]), ([q(.246, .59, -.090), q(.200, .665, -.145), q(.180, .74, -.150)], [.0100, .0075, .0025])]
        for L, r in ramas:
            L = np.array(L)
            if viga is not None: L[0] = viga[np.argmin(np.linalg.norm(viga - L[0], axis=1))]      # la punta nace dentro del tronco
            t = np.arange(len(L)); u = np.linspace(0, len(L) - 1, (len(L) - 1) * (4 if lados > 6 else 2) + 1)
            from scipy.interpolate import CubicSpline
            C = CubicSpline(t, L)(u); R = np.interp(u, t, r); viga = C if viga is None else viga; TT.append(np.repeat(np.clip((u / u[-1] - .62) / .38, 0, 1), lados)); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
            for i in range(len(C)):
                a = np.cross(T[i], V(0, 0, 1) if abs(T[i][2]) < .8 else V(1, 0, 0)); a /= np.linalg.norm(a); d = np.cross(T[i], a); w = np.arange(lados) / lados * 2 * np.pi; PP.append(C[i] + (a[None] * np.cos(w)[:, None] + d[None] * np.sin(w)[:, None]) * R[i] * (1 + .07 * np.sin(w * 3 + i * .9))[:, None])
            for i in range(len(C) - 1):
                for k in range(lados): p0, p1 = n + i * lados + k, n + i * lados + (k + 1) % lados; FF += [[p0, p1, p0 + lados], [p1, p1 + lados, p0 + lados]]
            n += len(C) * lados
    return np.concatenate(PP), np.array(FF), np.concatenate(TT)
def malla(esc, n, cara, macho, lados=8):
    TOT, P0, F0 = esc; p, f = reduce(P0, F0, n, cara); f = f[np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) > 1e-12]; nr = normales(p, f); k, w = pesos(p, f)
    fr, u = (p - J['cabeza']) @ eje, (p - J['cabeza']) @ arr; morro = np.clip((fr - .312) / .012, 0, 1) * np.clip((u + .030) / .008, 0, 1) * (p[:, 1] > 1.2); pez = np.clip((.040 - p[:, 1]) / .010, 0, 1); ao = np.ones(len(p))
    for r in (.025, .06, .12): ao -= np.clip(1 - muestra(TOT, p + nr * r) / r, 0, 1) * .27
    y = p[:, 1]; cab = np.clip((fr + .02) / .06, 0, 1) * (y > 1.2) * (p[:, 2] > .76); largo = np.clip((y - .35) / .4, .08, 1) * .55; cue = np.clip((p[:, 2] - .42) / .14, 0, 1) * np.clip((y - .85) / .15, 0, 1) * (1 - cab); largo = np.where(cue > 0, np.maximum(largo, cue * (1. if macho else .6)), largo); ore = (np.abs(p[:, 0]) > .068) & (y > 1.49); largo = largo * (1 - cab) + .085 * cab; largo[ore] = .05; largo *= 1 - np.maximum(morro, pez)
    oj = np.linalg.norm(np.c_[np.abs(p[:, 0]), p[:, 1:]] - OJO, axis=1); largo *= np.clip((oj - .0185) / .009, 0, 1); largo *= 1 - np.clip((fr - .24) / .07, 0, 1) * cab * .35
    col = np.stack([0 * y, np.maximum(morro, pez), np.clip(largo, 0, 1), np.clip(ao, .25, 1)], 1) * 255
    if macho: q, g, punta = cuerna(lados); ng = normales(q, g); m = len(p); kk = np.zeros((len(q), 4), int); kk[:, 0] = IX['cabeza']; ww = np.zeros((len(q), 4)); ww[:, 0] = 1; p, f, nr, k, w = np.r_[p, q], np.r_[f, g + m], np.r_[nr, ng], np.r_[k, kk], np.r_[w, ww]; col = np.r_[col, np.stack([255. + 0 * punta, 0 * punta, 0 * punta, 255 - 130 * punta], 1)]
    print('  malla', len(p), len(f), flush=True); return dict(position=p, normal=nr, index=f, color=np.round(np.clip(col, 0, 255)), joints=k, weights=w)

# ---- movimientos ----
def rot(ax, a): x, y, z = ax; C, S = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + S * K + (1 - C) * K @ K
RX, RY, RZ = (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a)), (lambda a: rot((0, 0, 1), a))      # RX(+) = morro abajo
def entre(u, v): u, v = u / np.linalg.norm(u), v / np.linalg.norm(v); x = np.cross(u, v); s = np.linalg.norm(x); return np.eye(3) if s < 1e-7 else rot(x / s, np.arctan2(s, u @ v))
def dos(a, b, l1, l2, haciaz):                   # codo de una cadena de dos huesos en el plano que pasa por Z
    d = b - a; L = np.clip(np.linalg.norm(d), abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4); d /= np.linalg.norm(d); b = a + d * L; x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(l1 * l1 - x * x, 0)); q = V(0, 0, haciaz) - d * d[2] * haciaz; return a + d * x + q / np.linalg.norm(q) * h, b
def pose(y=0, z=0, cab=0, arco=0, lado=0, cue=0, cuy=0, ca=0, cay=0, caz=0, mand=0, cola=0, orej=(0, 0), pies=None, canas=None, cuerpo=0):
    """cabeceo del tronco (+ morro abajo), arco del lomo, cuello, cabeza… pies: 4 sitios [x,y,z] del menudillo (dI dD tI tD); canas: inclinación de cada caña (+ pie atrás)"""
    M = {}; G = lambda R, o, q: (R, o + 0 * q)
    c0 = V(0, .93, -.05); R0 = RY(cuerpo) @ RX(cab) @ RZ(lado); o = lambda q, R, b, B: B + R @ (q - b)
    B = c0 + V(0, y, z); Rl = R0; pl = o(J['lomo'], Rl, c0, B); Rp = R0 @ RX(-arco); Rt = R0 @ RX(arco)
    M['lomo'] = (Rl, pl); M['pelvis'] = (Rp, o(J['pelvis'], Rp, J['lomo'], pl)); pt = o(J['torax'], Rl, J['lomo'], pl); M['torax'] = (Rt, pt)
    pc = o(J['cuello'], Rt, J['torax'], pt); Rc = Rt @ RY(cuy * .5) @ RX(cue * .55); M['cuello'] = (Rc, pc); pn = o(J['nuca'], Rc, J['cuello'], pc); Rn = Rc @ RY(cuy * .5) @ RX(cue * .45); M['nuca'] = (Rn, pn); ph = o(J['cabeza'], Rn, J['nuca'], pn); Rh = Rn @ RY(cay) @ RX(ca) @ RZ(caz); M['cabeza'] = (Rh, ph)
    M['mand'] = (Rh @ RX(mand), o(J['mand'], Rh, J['cabeza'], ph)); M['cola'] = (Rp @ RX(cola), o(J['cola'], Rp, J['pelvis'], M['pelvis'][1]))
    for i, l in enumerate('ID'): s = 1 - 2 * i; M['oreja' + l] = (Rh @ RY(s * orej[i]) @ RZ(-s * abs(orej[i]) * .4), o(J['oreja' + l], Rh, J['cabeza'], ph))
    for i in range(4):
        d, l = i < 2, 'ID'[i % 2]; pre = 'd_' if d else 't_'; n = ('hombro', 'codo', 'rod', 'menu', 'pez') if d else ('cad', 'bab', 'corv', 'menu', 'pez'); q = [J[pre + k + l] for k in n]; hs = ('d_brazo', 'd_ante', 'd_cana', 'd_pie') if d else ('t_muslo', 't_pierna', 't_cana', 't_pie'); Rb, bb, ob = (Rt, J['torax'], pt) if d else (Rp, J['pelvis'], M['pelvis'][1])
        a = o(q[0], Rb, bb, ob); L = [np.linalg.norm(q[k + 1] - q[k]) for k in range(4)]; pie = V(*pies[i]); u = RX(canas[i]) @ ((q[2] - q[3]) / L[2]); r = pie + u * L[2]; e, r = dos(a, r, L[0], L[1], -1 if d else 1); pie = r - u * L[2]
        for k, (p0, p1, b0, b1) in enumerate(((a, e, q[0], q[1]), (e, r, q[1], q[2]), (r, pie, q[2], q[3]))): u, v = b1 - b0, p1 - p0; g = RX(np.arctan2(u[1] * v[2] - u[2] * v[1], u[1] * v[1] + u[2] * v[2])); M[hs[k] + l] = (entre(g @ u, v) @ g, p0)      # primero en el plano de la zancada, para que la pata no se retuerza
        M[hs[3] + l] = (RX(np.clip((pie[1] - .12) * 4, 0, 1) * .55 + (canas[i] * .5 if pie[1] > .14 else 0)), pie)
    W = np.tile(np.eye(4), (len(N), 1, 1))
    for h in N: W[IX[h], :3, :3], W[IX[h], :3, 3] = M[h]
    return W
S1 = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1)); PIE = [J['d_menuI'], J['d_menuD'], J['t_menuI'], J['t_menuD']]; TAU = 2 * np.pi
rumia = lambda t: .10 * max(0, np.sin(t * TAU * 1.67)); quieto = [0, 0, 0, 0]; clips = {}
def clip(n, frames, fn, fps=30, loop=True): clips[n] = dict(world=np.array([fn(i / (frames if loop else frames - 1)) for i in range(frames)]), fps=fps, loop=loop)
tic = lambda p, a, w=.05: np.exp(-((p - a) / w) ** 2)
MIRA = lambda p: dict(y=.005 * np.sin(p * TAU), cue=-.10 + .02 * np.sin(p * TAU), cuy=.05 * np.sin(p * TAU), ca=.06, cay=.07 * np.sin(p * TAU + .6), mand=rumia(p * 3) * .6, orej=(.5 * tic(p, .3), .7 * tic(p, .7)), cola=.7 * tic(p, .45, .03) + .7 * tic(p, .52, .03), pies=PIE, canas=quieto)
PACE = lambda p: dict(y=-.12, cab=.22, cue=CUE + .03 * np.sin(p * TAU * 2), cuy=.10 * np.sin(p * TAU), ca=CA + .07 * np.sin(p * TAU * 5), mand=.13 * max(0, np.sin(p * TAU * 5)), orej=(.5 * tic(p, .6), .6 * tic(p, .25)), cola=.8 * tic(p, .2, .03), pies=[PIE[0] + V(.03, 0, .20), PIE[1] + V(-.02, 0, -.08), PIE[2], PIE[3] + V(0, 0, .08)], canas=[-.22, .12, 0, -.1])
def hocico(**k): W = pose(**k); return W[IX['cabeza'], :3, :3] @ (P(.33, -.03) - J['cabeza']) + W[IX['cabeza'], :3, 3]
CA = -1.38; CUE = min(np.linspace(1.2, 3.0, 181), key=lambda c: abs(hocico(y=-.12, cab=.22, cue=c, ca=CA, pies=PIE, canas=quieto)[1] - .012)); print('cuello al pastar', CUE, hocico(y=-.12, cab=.22, cue=CUE, ca=CA, pies=PIE, canas=quieto))
# de pastar (0) a mirar (1): el tiempo es cuánto ha levantado la cabeza. Sube primero el cuello y la cara se endereza después
def alza(p):
    A, B = PACE(0), MIRA(0); k = S1(0, .9, p); h = S1(.12, 1, p); m = lambda n, t: A.get(n, 0) * (1 - t) + B.get(n, 0) * t
    return pose(y=m('y', k), cab=m('cab', k), cue=m('cue', k), ca=m('ca', h) + .22 * np.sin(k * np.pi), cuy=m('cuy', k), cay=m('cay', h), mand=.05 * (1 - k), orej=(.35 * np.sin(k * np.pi), .35 * np.sin(k * np.pi)), pies=[a * (1 - S1(.3, 1, p) * 0) for a in A['pies']], canas=A['canas'])
MIRA0 = MIRA; MIRA = lambda p: {**MIRA0(p), 'pies': PACE(0)['pies'], 'canas': PACE(0)['canas']}
clip('mira', 90, lambda p: pose(**MIRA(p))); clip('pace', 90, lambda p: pose(**PACE(p))); clip('alza', 31, alza, loop=False)
# paso: cuatro apoyos, cada pata en el suelo dos tercios del ciclo; PA m por apoyo
CA_, PA, fa = .64, .62, [.25, .75, .0, .5]
def anda(p):
    pies, ca = [], []
    for i, q in enumerate(PIE): x = (p + fa[i]) % 1; ap = x < CA_; k = x / CA_ if ap else (x - CA_) / (1 - CA_); hz = PA * (.5 - k) if ap else PA * (-.5 + S1(0, 1, k)); al = 0 if ap else np.sin(k * np.pi); pies.append(q + V(0, .075 * al, hz)); ca.append(-hz * .7 + (.75 if i < 2 else .30) * al)
    return pose(y=-.02 + .008 * np.cos(p * 2 * TAU), cue=.22 + .05 * np.sin(p * 2 * TAU), ca=-.05 - .04 * np.sin(p * 2 * TAU), pies=pies, canas=ca, cuerpo=.02 * np.sin(p * TAU), lado=.02 * np.sin(p * TAU))
clip('anda', 34, anda)
# galope: empujan las traseras, recogen las delanteras. Apoyos de C2 del ciclo; cada pata recorre P2 m
C2, P2, fase = .28, 1.42, [.52, .60, .0, .07]
def galopa(p):
    pies, ca = [], []
    for i, q in enumerate(PIE):
        x = (p - fase[i]) % 1; ap = x < C2; k = x / C2 if ap else (x - C2) / (1 - C2); hz = P2 * (.5 - k) if ap else P2 * (-.5 + S1(0, .92, k)); al = 0 if ap else np.sin(k ** (.8 if i < 2 else .55) * np.pi); pies.append(q + V(0, al * (.34 if i < 2 else .20), hz * .92 + (.10 if i < 2 else -.16))); ca.append(-hz * .58 + al * (1.15 if i < 2 else .35))
    return pose(y=.05 * np.cos((p - .37) * 2 * TAU) * .6 - .06, cab=-.11 * np.sin((p + .08) * TAU), arco=.14 * np.cos((p - .92) * TAU) + .07, cue=.12 + .13 * np.sin((p + .2) * TAU), ca=-.02 - .08 * np.sin((p + .2) * TAU), orej=(-.6, -.6), cola=-1.2, pies=pies, canas=ca)
clip('galopa', 32, galopa, fps=60)

if __name__ == '__main__':
    bind = np.tile(np.eye(4), (len(N), 1, 1))
    for i, (_, a, _) in enumerate(HUESOS): bind[i, :3, 3] = J[a]
    M, B = esculpe(True), esculpe(False); G = dict(macho=malla(M, 29000, 19000, True), hembra=malla(B, 9000, 4500, False), machol=malla(M, 1500, 0, True, 4), hembral=malla(B, 1500, 0, False))
    write_pack(OUT, G, dict(names=N, bind=bind), clips, dict(ojo=OJO.tolist(), cabeza=J['cabeza'].tolist(), eje=eje.tolist(), arr=arr.tolist(), vPaso=PA / (CA_ * 34 / 30), vGalope=P2 * .92 / (C2 * 32 / 60)))
