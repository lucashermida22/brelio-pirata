"""Mujer mayor que reza en la nave (sagrada/rezo.js) → assets/sagrada-rezo.pack y sus texturas.
Es una persona inventada: la malla base y sus formas son de MakeHuman (CC0). Se coloca ya sentada y rezando, y esa postura es la de reposo del esqueleto: la animación solo mueve milímetros.
Uso: MH=/ruta/al/clon/de/makehumancommunity/makehuman python sagrada_rezo.py [salida]      (Python 3.13 con bpy, numpy, scipy y pillow)
"""
import json, os, sys
import numpy as np
from scipy.spatial.transform import Rotation as Rot
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rezo_manos as RM
from rezo_manos import nrm
D = os.path.join(os.environ.get('MH', '/tmp/mh/makehuman'), 'makehuman' if os.path.isdir(os.path.join(os.environ.get('MH', '/tmp/mh/makehuman'), 'makehuman')) else '', 'data/')
TMP = os.environ.get('TMPREZO', '/tmp/rezo'); os.makedirs(TMP, exist_ok=True)
X, Y, Z = np.eye(3)
rx = lambda g: Rot.from_euler('x', g, degrees=True).as_matrix()
ry = lambda g: Rot.from_euler('y', g, degrees=True).as_matrix()
rz = lambda g: Rot.from_euler('z', g, degrees=True).as_matrix()

# ---------------------------------------------------------------- malla base
def base():
    V, VT, F, FT, G = [], [], [], [], []; g = None
    for l in open(D + '3dobjs/base.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f' and len(p) == 5: q = [x.split('/') for x in p[1:]]; F.append([int(x[0]) - 1 for x in q]); FT.append([int(x[1]) - 1 for x in q]); G.append(g)
    V = np.array(V)
    def forma(n, w):
        for l in open(D + 'targets/' + n + '.target'):
            if l[0] != '#' and l.strip(): p = l.split(); V[int(p[0])] += w * np.array([float(x) for x in p[1:4]])
    forma('macrodetails/caucasian-female-old', 1); forma('macrodetails/universal-female-old-averagemuscle-averageweight', 1); forma('head/head-age-incr', .35)
    for a in 'lr': forma(f'armslegs/{a}-hand-fingers-diameter-decr', .7); forma(f'armslegs/{a}-hand-fingers-distance-incr', .5)
    for a in ('left', 'right'): forma(f'expression/units/caucasian/eye-{a}-closure', 1); forma(f'expression/units/caucasian/eyebrows-{a}-inner-up', .25)
    V *= .096; V[:, 1] -= V[np.array(F)[np.array(G) == 'body']][..., 1].min()
    return V, np.array(VT), np.array(F), np.array(FT), np.array(G)

class Cuerpo: pass
def cuerpo():
    c = Cuerpo(); c.V0, c.VT, c.F, c.FT, c.G = base(); V = c.V0; S = json.load(open(D + 'rigs/default.mhskel')); c.B = B = S['bones']; W = json.load(open(D + 'rigs/default_weights.mhw'))['weights']; j = lambda n: V[S['joints'][n]].mean(0)
    H = {b: j(B[b]['head']) for b in B}; T = {b: j(B[b]['tail']) for b in B}; c.H, c.T, c.W = H, T, W
    orden, hecho = [], set()
    while len(orden) < len(B):
        for b in B:
            if b not in hecho and (B[b]['parent'] is None or B[b]['parent'] in hecho): orden.append(b); hecho.add(b)
    c.orden = orden
    # ---- manos
    Jm = {b[:-2]: (H[b], T[b]) for b in B if b.endswith('.L')}; r = np.zeros((5, 3))
    for i in range(5):
        for k in range(3):
            b = f'finger{i + 1}-{k + 1}'; v = np.array([int(a) for a, w in W[b + '.L'] if w > .6]); a, z = Jm[b]; u = z - a; t = np.clip((V[v] - a) @ u / (u @ u), 0, 1); d = np.linalg.norm(V[v] - a - t[:, None] * u, axis=1); m = (t > .1) & (t < .9); r[i, k] = np.median(d[m] if m.any() else d)
    M = RM.Mano(Jm, r); f = TMP + '/manos.npz'
    if os.path.exists(f): x = np.load(f)['x']
    else: x = RM.resuelve(M)[0]; np.savez(f, x=x)
    # ---- giros globales de cada hueso (desde el reposo) y posición de su cabeza
    G, P = {}, {}; giro_ = {}
    def pon(b, R): giro_[b] = R
    pon('root', rx(6)); pon('spine05', rx(9)); pon('spine04', rx(14)); pon('spine03', rx(19)); pon('spine02', rx(25)); pon('spine01', rx(29)); pon('neck01', rx(36)); pon('neck02', rx(42)); pon('neck03', rx(47)); pon('head', rx(52))
    for l, s in (('L', 1), ('R', -1)):
        pon('pelvis.' + l, rx(6)); pon('clavicle.' + l, rz(-2 * s) @ ry(-7 * s) @ rx(27)); pon('shoulder01.' + l, rz(-6 * s) @ ry(-10 * s) @ rx(20))
    def cadena(paro=()):
        for b in orden:
            p = B[b]['parent']
            if b in paro: continue
            if p is None: G[b] = giro_[b]; P[b] = np.zeros(3) + H[b]; continue
            if p not in G: continue
            P[b] = P[p] + G[p] @ (H[b] - H[p]); G[b] = giro_.get(b, G[p])
    def tramo(a, b, n, a2, b2, n2):      # giro que lleva la dirección a→b (con normal n) a a2→b2
        def m(d, n): d = nrm(d); n = nrm(n - d * (n @ d)); return np.stack([d, n, np.cross(d, n)], 1)
        return m(b2 - a2, n2) @ m(b - a, n).T
    def dos(S_, Q_, l1, l2, polo):      # codo o rodilla: S_ → codo → Q_
        d = Q_ - S_; L = min(np.linalg.norm(d), (l1 + l2) * .999); u = nrm(d); a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(l1 * l1 - a * a, 0)); q = nrm(polo - u * (polo @ u)); return S_ + u * a + q * h
    # ---- piernas: caderas a la altura del banco (0,45 m) y pies en el suelo
    cadena(); alto = .45 + .088      # articulación de la cadera sobre el asiento
    baja = np.array([0, alto - (P['upperleg01.L'][1] + P['upperleg01.R'][1]) / 2, 0]); cz = -P['upperleg01.L'][2]; raiz = np.array([0, baja[1], cz])
    for l, s in (('L', 1), ('R', -1)):
        a, k, q = H['upperleg01.' + l], H['lowerleg01.' + l], H['foot.' + l]; S_ = P['upperleg01.' + l] + raiz; tob = np.array([.075 * s, q[1] + .012, np.linalg.norm(k - a) * .92 - .035 * (s < 0)]); rod = dos(S_, tob, np.linalg.norm(k - a), np.linalg.norm(q - k), np.array([-.10 * s, 1., 1.])); hx = np.array([1., 0, 0])
        R1 = tramo(a, k, hx, S_, rod, hx); R2 = tramo(k, q, hx, rod, tob, hx)
        for b in ('upperleg01.', 'upperleg02.'): pon(b + l, R1)
        for b in ('lowerleg01.', 'lowerleg02.'): pon(b + l, R2)
        pon('foot.' + l, ry(5 * s) @ rx(-1))
    # ---- manos y brazos
    c.O = O = np.array([.0, .775, .335]); inc = np.radians(48); fw = np.array([0, np.sin(inc), np.cos(inc)]); Q = ry(-4) @ np.stack([-X, fw, np.cross(-X, fw)], 1); c.Q = Q; esp = np.diag([-1., 1, 1]); fijos = {}
    arr = []
    for h, l in ((0, 'L'), (1, 'R')):
        g, A = x[h * 26:h * 26 + 6], x[h * 26 + 6:h * 26 + 26].reshape(5, 4); R = RM.giro(Z, g[0]) @ RM.giro(Y, g[1]) @ RM.giro(X, g[2]); J, rr = M.dedos(A); E, m = (esp, esp) if h else (np.eye(3), np.eye(3)); Gm = Q @ E @ R @ M.B.T @ m; pm = O + Q @ E @ g[3:6]; fijos['wrist.' + l] = (Gm, pm)
        for i in range(5):
            for k in range(3): fijos[f'finger{i + 1}-{k + 1}.{l}'] = (Q @ E @ R @ rr[i, k] @ M.B.T @ m, O + Q @ E @ (R @ J[i, k] + g[3:6]))
    cadena()
    for b in P: P[b] = P[b] + raiz
    for l, s in (('L', 1), ('R', -1)):
        a, k, q = H['upperarm01.' + l], H['lowerarm01.' + l], H['wrist.' + l]; S_ = P['upperarm01.' + l]; Gm, pm = fijos['wrist.' + l]; l1, l2 = np.linalg.norm(k - a), np.linalg.norm(q - k); cod = dos(S_, pm, l1, l2, np.array([.62 * s, -1., -.25])); n = np.cross(k - a, q - k); n2 = np.cross(cod - S_, pm - cod); R1 = tramo(a, k, n, S_, cod, n2); R2 = tramo(k, q, n, cod, pm, n2)
        # el giro del antebrazo se reparte hasta la muñeca
        rel = R2.T @ Gm; d = nrm(q - k); v = Rot.from_matrix(rel).as_quat(); an = 2 * np.arctan2(v[:3] @ d, v[3]); an = (an + np.pi) % (2 * np.pi) - np.pi; dob = np.degrees(np.arccos(np.clip((rel @ d) @ d, -1, 1))); arr.append((round(np.degrees(an)), round(dob), np.round(cod, 2).tolist(), round(float(np.linalg.norm(pm - S_) / (l1 + l2)), 2)))
        for b, w in (('upperarm01.', 0), ('upperarm02.', 0)): G[b + l] = R1
        G['lowerarm01.' + l] = R2 @ RM.giro(d, an * .3); G['lowerarm02.' + l] = R2 @ RM.giro(d, an * .72); P['upperarm02.' + l] = S_ + R1 @ (H['upperarm02.' + l] - a); P['lowerarm01.' + l] = cod; P['lowerarm02.' + l] = cod + R2 @ (H['lowerarm02.' + l] - k); fijos['wrist.' + l] = (Gm, pm)
    print('antebrazo: giro, muñeca, codo, estirado', arr)
    for b, (g, p) in fijos.items(): G[b], P[b] = g, p
    for b in orden:      # metacarpos y puntas
        if 'metacarpal' in b: p = B[b]['parent']; G[b] = G[p]; P[b] = P[p] + G[p] @ (H[b] - H[p])
    c.G_, c.P_ = G, P
    # ---- piel: cuaterniones duales
    n = len(V); ib = {b: i for i, b in enumerate(orden)}; w = np.zeros((n, len(orden)))
    for b, l in W.items():
        for a, v in l: w[int(a), ib[b]] = v
    su = w.sum(1); w[su < 1e-6, ib['root']] = 1; w /= w.sum(1, keepdims=True); c.w = w
    q = np.stack([Rot.from_matrix(G[b]).as_quat() for b in orden]); t = np.stack([P[b] - G[b] @ H[b] for b in orden]); c.qt = (q, t); c.V = piel(V, w, q, t); c.ib = ib
    return c

def piel(V, w, q, t):
    ref = q[np.argmax(w, 1)]; sg = np.sign(ref @ q.T); sg[sg == 0] = 1; W = w * sg; qr = W @ q      # x y z w
    qd = np.stack([.5 * np.array(quatmul(np.append(t[i], 0), q[i])) for i in range(len(q))]); qd = W @ qd; L = np.linalg.norm(qr, axis=1, keepdims=True); qr, qd = qr / L, qd / L; v0, w0 = qr[:, :3], qr[:, 3:]; vd, wd = qd[:, :3], qd[:, 3:]
    return V + 2 * np.cross(v0, np.cross(v0, V) + w0 * V) + 2 * (w0 * vd - wd * v0 + np.cross(v0, vd))
def quatmul(a, b): ax, ay, az, aw = a; bx, by, bz, bw = b; return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)

# ---------------------------------------------------------------- mallas de cuadriláteros
from scipy import sparse
from scipy.spatial import cKDTree
def recorta(F, *C): u, i = np.unique(F, return_inverse=True); return u, i.reshape(F.shape)
def normales(V, F):
    n = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); o = np.zeros_like(V)
    for k in range(4): np.add.at(o, F[:, k], n)
    return nrm(o)
def aristas(F):
    e = np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2); o = np.sort(e, 1); u, i, c = np.unique(o, axis=0, return_inverse=True, return_counts=True); return e, u, i.ravel(), c
def subdivide(F, n, C=()):
    """Catmull-Clark: devuelve (matriz nueva←vieja, caras, atributos de esquina (F,4,k) subdivididos)"""
    e, u, i, c = aristas(F); nf, ne = len(F), len(u); f = sparse.csr_matrix((np.full(nf * 4, .25), (np.repeat(np.arange(nf), 4), F.ravel())), (nf, n)); borde = c == 1
    ef = sparse.csr_matrix((np.ones(nf * 4), (i, np.repeat(np.arange(nf), 4))), (ne, nf)); em = sparse.csr_matrix((np.full(ne * 2, .5), (np.repeat(np.arange(ne), 2), u.ravel())), (ne, n)); dentro = sparse.diags((~borde).astype(float)); E_ = dentro @ (em * .5 + (ef @ f) * .25) + sparse.diags(borde.astype(float)) @ em
    val = np.maximum(np.bincount(F.ravel(), minlength=n), 1).astype(float); vf = sparse.csr_matrix((np.ones(nf * 4), (F.ravel(), np.repeat(np.arange(nf), 4))), (n, nf)); ve = sparse.csr_matrix((np.ones(ne * 2), (u.ravel(), np.repeat(np.arange(ne), 2))), (n, ne)); I = sparse.identity(n, format='csr')
    Vi = sparse.diags(1 / val ** 2) @ (vf @ f) + sparse.diags(2 / val ** 2) @ (ve @ em) + sparse.diags((val - 3) / val) @ I; b = np.zeros(n, bool); b[u[borde].ravel()] = True; vb = sparse.csr_matrix((np.full(borde.sum() * 2, .25), (u[borde].ravel(), np.repeat(np.flatnonzero(borde), 2))), (n, ne)); Vb = I * .5 + vb @ em
    Vn = sparse.diags((~b).astype(float)) @ Vi + sparse.diags(b.astype(float)) @ Vb; M = sparse.vstack([Vn, E_, f]).tocsr(); i = i.reshape(-1, 4); fc = np.arange(nf) + n + ne; g = [np.stack([F[:, k], n + i[:, k], fc, n + i[:, k - 1]], 1) for k in range(4)]; o = []
    for a in C: m = a.mean(1); o.append(np.concatenate([np.stack([a[:, k], (a[:, k] + a[:, (k + 1) % 4]) / 2, m, (a[:, k] + a[:, k - 1]) / 2], 1) for k in range(4)]))
    return M, np.concatenate(g), o
def dobladillo(V, F, grosor, fondo, C=()):
    """da canto a los bordes abiertos: una tira hacia dentro y otra que vuelve por el interior. Devuelve caras, vértices, padre de cada vértice nuevo y atributos"""
    e, u, i, c = aristas(F); q = np.flatnonzero(c[i] == 1); ed = e[q]; N = normales(V, F); n = len(V); b = np.unique(ed); ix = {v: k for k, v in enumerate(b)}; dentro = np.zeros((len(b), 3)); cen = V[F].mean(1)
    for (a, z), k in zip(ed, q // 4):
        t = nrm(V[z] - V[a]); d = cen[k] - (V[a] + V[z]) / 2; d = nrm(d - t * (d @ t)); dentro[ix[a]] += d; dentro[ix[z]] += d
    dentro = nrm(dentro); V1 = V[b] - N[b] * grosor + dentro * grosor * .3; V2 = V1 + dentro * fondo; k = np.array([[ix[a], ix[z]] for a, z in ed]); m = len(b); f1 = np.stack([ed[:, 1], ed[:, 0], n + k[:, 0], n + k[:, 1]], 1); f2 = np.stack([n + k[:, 1], n + k[:, 0], n + m + k[:, 0], n + m + k[:, 1]], 1); o = []
    for a in C: x = a.reshape(-1, a.shape[-1]); p = x[q]; s = x[(q // 4) * 4 + (q % 4 + 1) % 4]; o.append(np.concatenate([a, np.stack([s, p, p, s], 1), np.stack([s, p, p, s], 1)]))
    return np.concatenate([F, f1, f2]), np.concatenate([V, V1, V2]), np.concatenate([np.arange(n), b, b]), o

# ---------------------------------------------------------------- huesos de la animación
def grupo(b):
    l = b[-1] if b[-2:] in ('.L', '.R') else ''; h = b[:-2] if l else b
    if h.startswith('finger'): return f'd{h[6]}{h[8]}.{l}'
    if h == 'wrist' or h.startswith('metacarpal'): return 'mano.' + l
    if h.startswith('lowerarm'): return 'codo.' + l
    if h in ('clavicle', 'shoulder01', 'upperarm01', 'upperarm02'): return 'brazo.' + l
    if h in ('neck01', 'neck02', 'neck03'): return 'cuello' + h[-1]
    if h in ('spine01', 'spine02', 'breast'): return 'pecho'
    if h == 'spine03': return 'torso'
    if h in ('root', 'pelvis', 'spine04', 'spine05') or h.startswith(('upperleg', 'lowerleg', 'foot', 'toe')): return 'base'
    return 'cabeza'
PADRE = {'base': None, 'torso': 'base', 'pecho': 'torso', 'cuello1': 'pecho', 'cuello2': 'cuello1', 'cuello3': 'cuello2', 'cabeza': 'cuello3'}
CAB = {'base': 'root', 'torso': 'spine03', 'pecho': 'spine01', 'cuello1': 'neck01', 'cuello2': 'neck02', 'cuello3': 'neck03', 'cabeza': 'head'}
for l in 'LR':
    PADRE.update({'brazo.' + l: 'pecho', 'codo.' + l: 'brazo.' + l, 'mano.' + l: 'codo.' + l}); CAB.update({'brazo.' + l: 'upperarm01.' + l, 'codo.' + l: 'lowerarm01.' + l, 'mano.' + l: 'wrist.' + l})
    for i in range(1, 6):
        for k in range(1, 4): PADRE[f'd{i}{k}.{l}'] = f'd{i}{k - 1}.{l}' if k > 1 else 'mano.' + l; CAB[f'd{i}{k}.{l}'] = f'finger{i}-{k}.{l}'
HUESOS = list(PADRE)
def pesos(c): m = np.zeros((len(c.orden), len(HUESOS))); [m.__setitem__((i, HUESOS.index(grupo(b))), 1) for i, b in enumerate(c.orden)]; return c.w @ m
def cuatro(w): j = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, j, 1); return j, v / v.sum(1, keepdims=True)
def malla(V, F, w, uv=None, color=None, N=None, tri=None):
    """caras de cuadriláteros con uv por esquina → vértices únicos y triángulos"""
    N = normales(V, F) if N is None else N; k = F.ravel(); uv = np.zeros((len(F), 4, 2)) if uv is None else uv; q = np.round(uv.reshape(-1, 2) * 65536).astype(np.int64); _, a, i = np.unique(np.concatenate([k[:, None], q], 1), axis=0, return_index=True, return_inverse=True); i = i.reshape(-1, 4); v = k[a]
    d1 = np.linalg.norm(V[F[:, 0]] - V[F[:, 2]], axis=1); d2 = np.linalg.norm(V[F[:, 1]] - V[F[:, 3]], axis=1); T = np.where((d1 <= d2)[:, None, None], i[:, [[0, 1, 2], [0, 2, 3]]], i[:, [[0, 1, 3], [1, 2, 3]]]).reshape(-1, 3); j, p = cuatro(w[v]); o = dict(position=V[v], normal=N[v], uv=uv.reshape(-1, 2)[a], joints=j, weights=p, index=T, nq=127)
    if color is not None: o['color'] = np.clip(color[v] * 255, 0, 255)
    return o

# ---------------------------------------------------------------- partes del cuerpo y ropa
def suma(c, w, pre, l=''): return w[:, [i for i, n in enumerate(c.orden) if n.startswith(pre) and n.endswith(l)]].sum(1)
def manos(c, W):
    """las dos manos y un trozo de antebrazo, con el mismo trozo de textura (la derecha, reflejada)"""
    o = []
    for l, s in (('L', 1), ('R', -1)):
        q = c.H['wrist.' + l]; d = nrm(c.H['lowerarm01.' + l] - q); al = (c.V0 - q) @ d; mano = suma(c, c.w, ('wrist', 'finger', 'metacarpal'), l); br = suma(c, c.w, ('lowerarm',), l); m = (c.G == 'body') & ((mano[c.F] + br[c.F]) > .5).all(1) & (al[c.F] < .10).all(1); F = c.F[m]; uv = c.VT[c.FT[m]].copy(); uv[..., 0] = uv[..., 0] if s > 0 else UVR - uv[..., 0]; o.append((F, uv))
    return o
UVR = .570 + .554
UVM = np.array([.5650, .0060, .2020])      # esquina y lado del trozo de textura de la mano
def uvmano(uv): u = (uv - UVM[:2]) / UVM[2]; return np.stack([u[..., 0], 1 - u[..., 1]], -1)

def concha(c, W, sel, sale, niveles=1, liso=0):
    """prenda sacada del traje auxiliar: caras elegidas, separadas del cuerpo «sale» metros"""
    F = c.F[sel]; u, f = recorta(F); V, V0, w = c.V[u], c.V0[u], W[u]; N = normales(V, f); V = V + N * (sale(V0) if callable(sale) else sale)[:, None] if callable(sale) else V + N * sale
    for _ in range(niveles): M, f, _c = subdivide(f, len(V)); V, V0, w = M @ V, M @ V0, M @ w
    return V, V0, f, w

def arma(salida):
    from pack import write_pack
    c = cuerpo(); W = pesos(c); m = {}; cb = c.F[c.G == 'body']; tr = c.G == 'helper-tights'
    # manos
    P = []
    for F, uv in manos(c, W): u, f = recorta(F); M, f2, (uv2,) = subdivide(f, len(u), [uvmano(uv)]); P.append(malla(M @ c.V[u], f2, M @ W[u], uv2))
    m['manos'] = junta(P)
    # cabeza y cuello
    cu = suma(c, c.w, ('head', 'neck', 'special', 'jaw', 'levator', 'oculi', 'orbicularis', 'oris', 'risorius', 'temporalis', 'eye', 'tongue')); s = (c.G == 'body') & ((cu[c.F] > .3).all(1) | (c.V0[c.F][..., 1] > 1.17).all(1) & (abs(c.V0[c.F][..., 0]) < .12).all(1)); u, f = recorta(c.F[s]); uv = c.VT[c.FT[s]]; uv = np.stack([uv[..., 0], 1 - uv[..., 1]], -1); m['cabeza'] = malla(c.V[u], f, W[u], uv)
    # rebeca
    br = suma(c, c.w, ('wrist', 'finger', 'metacarpal')); y = c.V0[:, 1]; s = tr & (y[c.F] > .74).all(1) & (br[c.F] < .55).all(1) & (suma(c, c.w, ('neck', 'head'))[c.F] < .45).all(1); V, V0, f, w = concha(c, W, s, .012); m['rebeca'] = malla(V, f, w)
    s = (c.G == 'helper-skirt') & (y[c.F] > .25).all(1) & (y[c.F] < .9).all(1); V, V0, f, w = concha(c, W, s, .004); m['falda'] = malla(V, f, w)
    s = tr & (y[c.F] < .47).all(1); V, V0, f, w = concha(c, W, s, .001, 0); m['piernas'] = malla(V, f, w, color=np.stack([V0[:, 1]] * 3, 1))
    nom = HUESOS; bind = np.tile(np.eye(4), (len(nom), 1, 1)); bind[:, :3, 3] = [c.P_[CAB[b]] for b in nom]; cl = anima(c, nom, bind)
    write_pack(salida, m, dict(names=nom, bind=bind), {'reza': dict(fps=12, loop=False, world=cl)}, dict(manos=np.round(c.O + c.Q @ [0, -.03, 0], 4).tolist(), dur=DUR)); print('triángulos', sum(len(x['index']) for x in m.values()))
def junta(L):
    o = {}; n = 0; I = []
    for a in L: I.append(a['index'] + n); n += len(a['position'])
    for k in L[0]: o[k] = np.concatenate([a[k] for a in L]) if k not in ('index', 'nq') else 127
    o['index'] = np.concatenate(I); return o

# ---------------------------------------------------------------- 23 segundos de calma
DUR = 23.
def anima(c, nom, bind):
    n = int(DUR * 12) + 1; t = np.arange(n) / 12.; s = lambda a, b: (lambda x: x * x * x * (x * (x * 6 - 15) + 10))(np.clip((t - a) / (b - a), 0, 1)); fase = np.cumsum(1 / 12. / (4.3 + .35 * np.sin(t * .37 + 1.) + .25 * np.sin(t * .83))); f = fase % 1; insp = np.where(f < .4, .5 - .5 * np.cos(np.pi * f / .4), .5 + .5 * np.cos(np.pi * (f - .4) / .6)); insp *= 1 + .5 * (s(17.2, 18.4) - s(20.5, 22.5))      # una respiración más honda antes de mirar
    lento = lambda k: .5 * np.sin(t * .31 * k + k * 5) + .3 * np.sin(t * .57 * k + k * 9) + .2 * np.sin(t * .93 * k + k * 2); aprieta = .9 * s(3.2, 4.2) * (1 - s(5.6, 7.4)) + 1. * s(14.3, 15.4) * (1 - s(16.6, 18.4)) + .15 * (lento(1.3)); alza = s(17.8, 22.4)
    W = np.zeros((n, len(nom), 4, 4)); hx = {b: i for i, b in enumerate(nom)}; P0 = {b: bind[i, :3, 3] for i, b in enumerate(nom)}; g = lambda x, y=0, z=0: Rot.from_euler('xyz', [x, y, z], degrees=True).as_matrix()
    eje = {}
    for l in 'LR':
        for i in range(1, 6): a, b, d = P0[f'd{i}1.{l}'], P0[f'd{i}2.{l}'], P0[f'd{i}3.{l}']; e = np.cross(b - a, d - b); eje[f'{i}{l}'] = nrm(e)
    for k in range(n):
        R, T = {}, {}
        for b in nom:
            p = PADRE[b]; L = np.eye(3)
            if b == 'torso': L = g(-.35 * insp[k] + .25 * lento(1)[k] - 1.2 * alza[k], .2 * lento(.7)[k])
            elif b == 'pecho': L = g(-.75 * insp[k] - 2.2 * alza[k], 0, .15 * lento(.9)[k])
            elif b.startswith('cuello'): L = g(-8.5 * alza[k] + .22 * insp[k] + .2 * lento(1.1)[k], 1.2 * alza[k] + .2 * lento(.8)[k], .15 * lento(.6)[k])
            elif b == 'cabeza': L = g(-15 * alza[k] + .3 * insp[k] + .5 * lento(1.2)[k] + .8 * aprieta[k], 2. * alza[k] + .5 * lento(.9)[k], .4 * lento(.7)[k])
            if p is None: R[b], T[b] = L, P0[b].copy()
            else: R[b] = R[p] @ L; T[b] = T[p] + R[p] @ (P0[b] - P0[p])
            if b == 'pecho': T[b] = T[b] + np.array([0, .0022, .0012]) * insp[k]
            if b[1:2].isdigit() and b[0] == 'd':
                L = RM.giro(eje[b[1] + b[-1]], np.radians({'1': .5, '2': 1.6, '3': 1.1}[b[2]] * aprieta[k] * (1 if b[1] != '1' else .8) + .12 * lento(1 + .13 * int(b[1]) + (.4 if b[-1] == 'L' else 0))[k])); R[b] = R[p] @ L
            if b[:4] == 'mano':      # las manos van juntas: se mueven como una sola cosa y los brazos las siguen
                O = c.O; Rm = g(-.5 * insp[k] + .5 * lento(.8)[k] - .6 * aprieta[k], .4 * lento(.6)[k], .3 * lento(.5)[k]); dm = np.array([.0006 * lento(.7)[k], .0032 * insp[k] + .001 * lento(.9)[k] + .004 * alza[k], .0015 * insp[k] - .002 * aprieta[k] - .002 * alza[k]]); R[b] = Rm; T[b] = O + Rm @ (P0[b] - O) + dm; l = b[-1]; a, q = T['brazo.' + l], T[b]; l1, l2 = np.linalg.norm(P0['codo.' + l] - P0['brazo.' + l]), np.linalg.norm(P0[b] - P0['codo.' + l]); co0 = P0['codo.' + l]; d = q - a; D_ = np.linalg.norm(d); u = d / D_; x = (l1 * l1 - l2 * l2 + D_ * D_) / (2 * D_); po = co0 - a; po = nrm(po - u * (po @ u)); co = a + u * x + po * np.sqrt(max(l1 * l1 - x * x, 0)); R['brazo.' + l] = lleva(co0 - P0['brazo.' + l], co - a); R['codo.' + l] = lleva(P0[b] - co0, q - co); T['codo.' + l] = co
        for b in nom: W[k, hx[b], :3, :3] = R[b]; W[k, hx[b], :3, 3] = T[b]; W[k, hx[b], 3, 3] = 1
    return W
def lleva(a, b): a, b = nrm(a), nrm(b); v = np.cross(a, b); s = np.linalg.norm(v); return np.eye(3) if s < 1e-9 else RM.giro(v / s, np.arctan2(s, a @ b))

if __name__ == '__main__': arma(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/sagrada-rezo.pack'))
