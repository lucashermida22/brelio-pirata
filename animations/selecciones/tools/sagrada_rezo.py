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
def rellena(F, s, de):      # cierra los huecos sueltos de una selección de caras
    s = s.copy(); _, _, i, _ = aristas(F); i = i.reshape(-1, 4)
    for _ in range(3): n = np.bincount(i[s].ravel(), minlength=i.max() + 1) > 0; s |= de & (n[i].sum(1) >= 3)
    return s
def tapa(M, F, mg):      # la malla base tiene algún triángulo suelto, que no se carga: ya subdividido es un agujero de seis lados y se cierra con tres caras
    e, _, i, c = aristas(F); b = e[c[i] == 1]; sig = {int(a): int(z) for a, z in b}; visto = set(); nf, filas, g = [], [], []
    for a in sig:
        l = [a]
        while sig[l[-1]] != a and len(l) < 9 and sig[l[-1]] in sig: l.append(sig[l[-1]])
        if len(l) == 6 and sig[l[-1]] == a and not visto & set(l): visto |= set(l); k = M.shape[0] + len(filas); filas.append(M[l].mean(0)); l = l[::-1]; nf += [[k, l[0], l[1], l[2]], [k, l[2], l[3], l[4]], [k, l[4], l[5], l[0]]]; g += [mg[np.flatnonzero((F == l[0]).any(1))[0]]] * 3
    return (M, F, mg) if not nf else (sparse.vstack([M] + [sparse.csr_matrix(x) for x in filas]).tocsr(), np.concatenate([F, nf]), np.concatenate([mg, g]))
def suaviza(F, n): _, u, *_ = aristas(F); A = sparse.coo_matrix((np.ones(len(u) * 2), (np.r_[u[:, 0], u[:, 1]], np.r_[u[:, 1], u[:, 0]])), (n, n)).tocsr(); return sparse.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
def borde(F): e, u, i, c = aristas(F); return np.unique(u[c == 1])
def dobladillo(V, F, grosor, fondo, C=()):
    """da canto a los bordes abiertos: una tira hacia dentro y otra que vuelve por el interior. Devuelve caras, vértices, padre de cada vértice nuevo y atributos"""
    e, u, i, c = aristas(F); q = np.flatnonzero(c[i] == 1); ed = e[q]; N = normales(V, F); n = len(V); b = np.unique(ed); ix = {v: k for k, v in enumerate(b)}; dentro = np.zeros((len(b), 3)); cen = V[F].mean(1)
    for (a, z), k in zip(ed, q // 4):
        t = nrm(V[z] - V[a]); d = cen[k] - (V[a] + V[z]) / 2; d = nrm(d - t * (d @ t)); dentro[ix[a]] += d; dentro[ix[z]] += d
    dentro = nrm(dentro); V1 = V[b] - N[b] * grosor + dentro * grosor * .3; V2 = V1 + dentro * fondo - N[b] * min(.35 * fondo, .005); k = np.array([[ix[a], ix[z]] for a, z in ed]); m = len(b); f1 = np.stack([ed[:, 1], ed[:, 0], n + k[:, 0], n + k[:, 1]], 1); f2 = np.stack([n + k[:, 1], n + k[:, 0], n + m + k[:, 0], n + m + k[:, 1]], 1); o = []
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

# puntadas de la rebeca: uv = (puntadas alrededor, vueltas desde el borde). El cuerpo tiene la u=0 en el centro del pecho; las mangas llevan 1000 más
ANCHO, ALTO = .0036, .0027
def punto_uv(c, V0, f, manga, l0):
    uv = np.zeros((len(f), 4, 2)); P = V0[f]
    for l, s in (('L', 1), ('R', -1)):
        a, k, q = c.H['upperarm01.' + l], c.H['lowerarm01.' + l], c.H['wrist.' + l]; q = q + nrm(q - k) * .05; L1, L2 = np.linalg.norm(k - a), np.linalg.norm(q - k); d1, d2 = nrm(k - a), nrm(q - k); m = manga == s; p = P[m]; t2 = (p - k) @ d2; t1 = (p - k) @ d1; en = nrm(d1 + d2); sg = ((p - k) @ en) > 0; v = np.where(sg, t2, t1); ej = np.where(sg[..., None], k + d2 * t2[..., None], k + d1 * t1[..., None]); r = p - ej; e1 = nrm(np.cross(d1 + d2, [0, 0, 1.])); e2 = np.cross(nrm(d1 + d2), e1); an = np.arctan2(r @ e2 * s, r @ e1); an = np.where(an - an[:, :1] > np.pi, an - 2 * np.pi, np.where(an - an[:, :1] < -np.pi, an + 2 * np.pi, an)); uv[m] = np.stack([1000 + an / (2 * np.pi) * 64, (l0[l] - v) / ALTO], -1)
    m = manga == 0; p = P[m]; an = np.arctan2(p[..., 0] / .155, (p[..., 2] - .02) / .115); an = np.where(an - an[:, :1] > np.pi, an - 2 * np.pi, np.where(an - an[:, :1] < -np.pi, an + 2 * np.pi, an)); uv[m] = np.stack([an / (2 * np.pi) * 248, (p[..., 1] - l0['cuerpo']) / ALTO], -1); return uv

def guarda(nombre, hace):      # lo que tarda (telas, pintura) se guarda en TMP; bórralo para rehacerlo
    f = f'{TMP}/{nombre}.npz'
    if not os.path.exists(f): r = hace(); np.savez(f, *r)
    d = np.load(f); return [d[k] for k in d.files]
def une(*L): v, f, n = [], [], 0; [(v.append(a), f.append(b + sum(len(x) for x in v[:-1]))) for a, b in L]; return np.concatenate(v), np.concatenate(f)


def arma(salida):
    import rezo_piel as PI, rezo_ropa as RO, rezo_cabeza as RC
    arb = lambda V, F: RO.arbol([(V, F)])
    from pack import write_pack
    c = cuerpo(); W = pesos(c); m = {}; cb = c.F[c.G == 'body']; tr = c.G == 'helper-tights'; y = c.V0[:, 1]; asiento = (np.array([[-1.2, .448, -.3], [1.2, .448, -.3], [1.2, .448, .22], [-1.2, .448, .22]]), np.array([[3, 2, 1, 0]])); tri = c.F[tr]; ut, ft = recorta(tri)
    # ---- manos: el relieve grande (venas, tendones, nudillos) mueve la malla; el fino va en la textura
    L = manos(c, W); F, uv = L[0]; u, f = recorta(F); M, f2, (uv2,) = subdivide(f, len(u), [uvmano(uv)]); M2, f3, (uv3,) = subdivide(f2, M.shape[0], [uv2]); n = TEX
    C, h, una, P, val = guarda(f'piel{n}', lambda: PI.textura(M2 @ (M @ c.V0[u]), f3, uv3, c, n)); from scipy.ndimage import gaussian_filter as gf; hg = gf(h, n / 260); P_ = []
    for F, uv in L:
        u, f = recorta(F); M, f2, (uv2,) = subdivide(f, len(u), [uvmano(uv)]); V = M @ c.V[u]; N = normales(V, f2); pv = np.zeros((len(V), 2)); pv[f2.ravel()] = uv2.reshape(-1, 2); q = np.clip((pv * n).astype(int), 0, n - 1); V = V + N * (hg[q[:, 1], q[:, 0]] * 1.7)[:, None]; P_.append(malla(V, f2, M @ W[u], uv2))
    m['manos'] = junta(P_); mano = [(a['position'], a['index']) for a in P_]
    # ---- cabeza y cuello
    cu = suma(c, c.w, ('head', 'neck', 'special', 'jaw', 'levator', 'oculi', 'orbicularis', 'oris', 'risorius', 'temporalis', 'eye', 'tongue')); s = (c.G == 'body') & ((cu[c.F] > .3).all(1) | (y[c.F] > 1.16).all(1) & (abs(c.V0[c.F][..., 0]) < .13).all(1)); u, f = recorta(c.F[s]); w = W[u]; CC, hc, Pc = guarda('cara', lambda: RC.cara(c.V0[u], f, 1536)); uv = RC.uvcara(c.V0[u][f]); m['cabeza'] = malla(c.V[u], f, w, uv)
    kd = cKDTree(c.V0[u]); wv = c.w[u]
    def pega(P0, N0=None):      # lleva a la postura algo hecho sobre el cuerpo en reposo: hereda los pesos de la piel más cercana
        d, i = kd.query(P0, 4); p = 1 / (d + .002) ** 2; p /= p.sum(1, keepdims=True); wo = (wv[i] * p[..., None]).sum(1); V = piel(P0, wo, *c.qt); wn = (w[i] * p[..., None]).sum(1)
        if N0 is None: return V, wn
        return V, wn, nrm(piel(P0 + N0 * .001, wo, *c.qt) - V)
    A0 = arb(c.V0[u], f); s2 = (c.V0[u][f][..., 1] > 1.37).all(1); p0, n0, uvp, colp, ip, B = RC.pelo(c, A0, c.V0[u], f[s2]); V, wn, N = pega(p0, n0); jj, pp = cuatro(wn); m['pelo'] = dict(position=V, normal=N, uv=uvp, joints=jj, weights=pp, index=ip, nq=127); V0_, F_ = RC.bola(B, .029, .027, .017); V, wn = pega(V0_); m['mono'] = malla(V, F_, wn)
    V0_, F_ = RC.cuello(A0); V, wn = pega(V0_); uv = np.stack([V0_[F_][..., 0], V0_[F_][..., 1]], -1); F_, V, pa, (uv,) = dobladillo(V, F_, .0012, .003, [uv]); cuello_ = (V, F_, wn[pa], uv)
    s = tr & (y[c.F] > 1.10).all(1) & (y[c.F] < 1.29).any(1) & (abs(c.V0[c.F][..., 0]) < .165).all(1) & (y[c.F] < 1.268 - .030 * np.cos(np.arctan2(c.V0[c.F][..., 0], c.V0[c.F][..., 2] - .05)) - .018 * (c.V0[c.F][..., 2] > .075)).any(1); V, V0, f_, w_ = concha(c, W, s, .0032, 0); a_ = malla(*cuello_[:3], cuello_[3]); n_cuello = len(a_['position']); m['blusa'] = junta([a_, malla(V, f_, w_, np.stack([V0[f_][..., 0], V0[f_][..., 1]], -1))])
    # ---- falda
    s = (c.G == 'helper-skirt') & (y[c.F] > .27).all(1) & (y[c.F] < .93).all(1); V, V0, f, w = concha(c, W, s, .006); fijo = np.clip((V0[:, 1] - .80) / .03, 0, 1); piernas = (c.V[ut], ft)
    V, = guarda('falda', lambda: [RO.cae(V, f, fijo, [piernas, asiento], crece=.03, pasos=45, rigidez=12, dobla=6, masa=.35)]); falda = (V, f); an = np.arctan2(V0[:, 0], V0[:, 2]); uv = np.stack([an[f] * .17, V0[f][..., 1]], -1); d = uv[..., 0] - uv[:, :1, 0]; uv[..., 0] -= np.round(d / (2 * np.pi * .17)) * 2 * np.pi * .17; f, V, pa, (uv,) = dobladillo(V, f, .0025, .02, [uv]); m['falda'] = malla(V, f, w[pa], uv)
    # ---- rebeca
    br = suma(c, c.w, ('wrist', 'finger', 'metacarpal')); al = lambda V0, l: (V0 - c.H['wrist.' + l]) @ nrm(c.H['wrist.' + l] - c.H['lowerarm01.' + l]); co = suma(c, c.w, ('neck', 'head')); s = tr & (y[c.F] > .735).all(1) & np.all([(al(c.V0, l)[c.F] < .012).all(1) | (c.V0[c.F][..., 0] * k_ < .2).all(1) for l, k_ in (('L', 1), ('R', -1))], 0) & (co[c.F] < .60).all(1) & ((y[c.F] < 1.212) | (np.hypot(c.V0[c.F][..., 0], c.V0[c.F][..., 2] - .045) > .066)).all(1); F = c.F[rellena(c.F, s, tr)]; bm = {l: suma(c, c.w, ('upperarm', 'lowerarm', 'wrist', 'shoulder', 'metacarpal'), l) for l in 'LR'}; mg = np.where((bm['L'][F] > .5).mean(1) > .5, 1, np.where((bm['R'][F] > .5).mean(1) > .5, -1, 0)); u, f = recorta(F); V0, w = c.V0[u].copy(), W[u]; N = normales(c.V[u], f); V1 = c.V[u].copy(); bo = borde(f)
    for l, k_ in (('L', 1), ('R', -1)):      # puño recortado a escuadra
        b_ = bo[(V0[bo] * [k_, 0, 0]).sum(1) > .3]; d0 = nrm(c.H['wrist.' + l] - c.H['lowerarm01.' + l]); d1 = nrm(c.P_['wrist.' + l] - c.P_['lowerarm01.' + l]); k = al(V0[b_], l) - .004; V0[b_] -= k[:, None] * d0; V1[b_] -= k[:, None] * d1
    b_ = bo[(V0[bo, 1] < .80)]; k = V0[b_, 1] - V0[b_, 1].min(); V0[b_, 1] -= k; V1[b_] -= k[:, None] * (c.G_['spine05'] @ Y)
    cuff = np.minimum(np.maximum(-al(V0, 'L'), 0) + 9 * (bm['L'][u] < .5), np.maximum(-al(V0, 'R'), 0) + 9 * (bm['R'][u] < .5)); ajuste = np.clip((cuff - .035) / .03, 0, 1); V = V1 + N * (.0035 + .0125 * ajuste)[:, None]; torso = np.clip((.62 - bm['L'][u] - bm['R'][u]) / .3, 0, 1)[:, None]; e, ed, *_ = aristas(f); A = sparse.coo_matrix((np.ones(len(ed) * 2), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), (len(V),) * 2).tocsr(); A = sparse.diags(1 / np.maximum(A.sum(1).A1 if hasattr(A.sum(1), 'A1') else np.asarray(A.sum(1)).ravel(), 1)) @ A
    for _ in range(14): V = V + .5 * torso * ajuste[:, None] * (A @ V - V)
    T = RO.arbol([piernas, falda]); V = RO.saca(V, T, .010) * ajuste[:, None] + V * (1 - ajuste[:, None]); M, f1, (mg1,) = subdivide(f, len(V), [np.repeat(mg[:, None], 4, 1)[..., None].astype(float)]); mg1 = np.round(mg1[:, 0, 0]); M, f1, mg1 = tapa(M, f1, mg1); V, V0, w, aj, N0 = M @ V, M @ V0, M @ w, M @ ajuste, M @ co[u]
    b_ = borde(f1); b_ = b_[V0[b_, 1] > 1.1]; dc = cKDTree(V0[b_]).query(V0)[0]; cue = np.clip(1.6 - dc / .014, 0, 1)
    fijo = np.maximum(np.clip(1.4 - aj * 3, 0, 1), cue)
    V, = guarda('rebeca', lambda: [RO.cae(V, f1, fijo, [piernas, falda], crece=.045, pasos=42, rigidez=7, dobla=12, masa=.3)]); V = V + ((A2 := suaviza(f1, len(V))) @ V - V) * .5 * (1 - fijo)[:, None]; V = V + (A2 @ V - V) * .5 * (1 - fijo)[:, None]; V = RO.saca(V, RO.arbol([piernas, falda]), .0022)
    l0 = {'cuerpo': V0[f1[mg1 == 0]][..., 1].min()}
    for l, s_ in (('L', 1), ('R', -1)): a = c.H['lowerarm01.' + l]; l0[l] = ((V0[f1[mg1 == s_]] - a) @ nrm(c.H['wrist.' + l] - a)).max()
    uv = punto_uv(c, V0, f1, mg1, l0); f, V, pa, (uv,) = dobladillo(V, f1, .0028, .016, [uv]); T = arb(V, f1); n0 = len(V0)
    for i in range(n0 + (len(V) - n0) // 2, len(V)):      # la vuelta del dobladillo, siempre por dentro de la lana
        r_ = T.find_nearest(V[i].tolist()); n_ = np.array(r_[1]); s_ = (V[i] - np.array(r_[0])) @ n_
        V[i] -= n_ * max(s_ + .0025, 0)
    b2 = np.arange(n0 + (len(V) - n0) // 2, len(V)); r2 = V0[pa[b2], 1] < .86; b2 = b2[r2 & (np.abs(V0[pa[b2], 0]) < .25)]; V[b2] = V[b2 - (len(V) - n0) // 2] + (V[b2] - V[b2 - (len(V) - n0) // 2]) * .25      # abajo, junto a la falda, muy corta
    m['rebeca'] = malla(V, f, w[pa], uv); reb = (V, f)
    for k, desde in (('blusa', n_cuello), ('cabeza', 0)):      # la blusa y la piel, siempre por debajo de la lana
        p_ = m[k]['position']
        for i in range(desde, len(p_)):
            r_ = T.find_nearest(p_[i].tolist(), .014)
            if r_[0] is None: continue
            n_ = np.array(r_[1]); s_ = (p_[i] - np.array(r_[0])) @ n_
            if abs(s_) > .85 * r_[3] and s_ > -.006: p_[i] -= n_ * (s_ + .006)
    bt = []; q_ = uv.reshape(-1, 2); vv = f.ravel(); te = np.flatnonzero((abs(q_[:, 0]) < 30)); kt = cKDTree(q_[te]); NR = normales(V, f); alto_ = q_[te, 1].max()
    for k in range(7):      # botones, repartidos por la tira
        o_ = kt.query([0, 11 + k * 26.], 12)[1]; i_ = vv[te[o_]]; g_ = np.exp(-(((q_[te[o_]] - [0, 11 + k * 26.]) / [3, 5]) ** 2).sum(1)) + 1e-6; g_ /= g_.sum(); n_ = nrm((NR[i_] * g_[:, None]).sum(0)); pb = arb(V, f).find_nearest(((V[i_] * g_[:, None]).sum(0)).tolist()); a_, b_, uv_, t_ = RC.boton(np.array(pb[0]) + n_ * .0006, n_, X); jj, pp = cuatro(np.repeat(w[pa][i_[:1]], len(a_), 0)); bt.append(dict(position=a_, normal=b_, uv=uv_, joints=jj, weights=pp, index=t_, nq=127))
    m['botones'] = junta(bt)
    # ---- medias y zapatos
    s = tr & (y[c.F] < .47).all(1); V, V0, f, w = concha(c, W, s, .001, 0); m['piernas'] = malla(V, f, w, np.stack([V0[f][..., 0], V0[f][..., 1]], -1))
    # ---- luz: cuánto ve cada punto de las vidrieras de poniente (cálidas), de las de levante (frías) y de todo lo demás
    esc = [(m[k]['position'], m[k]['index']) for k in m if k != 'pelo'] + [asiento]
    T = RO.arbol([(v, i) for v, i in esc])
    for k in m:
        if k == 'pelo': vis = RO.luz(p_ := m[k]['position'], m[k]['normal'], T, LUCES, 60, 1.2); m[k]['color'] = np.stack([colp[:, 0], colp[:, 2], colp[:, 3] * (.35 + .65 * np.clip(vis[:, 2] * 1.5, 0, 1)), 255 * np.clip(vis[:, 0] * 1.4, 0, 1)], 1); continue
        o = RO.luz(m[k]['position'], m[k]['normal'], T, LUCES, 110 if k == 'manos' else 70, 1.2, .0055 if k == 'manos' else None); m[k]['color'] = np.clip(np.round(o * 255), 0, 255)
    q_ = m['cabeza']; q_['index'] = q_['index'][(q_['color'][q_['index']][..., 2] > 5).any(1)]      # fuera el interior de la boca y de los oídos
    nom = HUESOS; bind = np.tile(np.eye(4), (len(nom), 1, 1)); bind[:, :3, 3] = [c.P_[CAB[b]] for b in nom]; cl = anima(c, nom, bind)
    write_pack(salida, m, dict(names=nom, bind=bind), {'reza': dict(fps=12, loop=False, world=cl)}, dict(manos=np.round(c.O + c.Q @ [0, -.03, 0], 4).tolist(), dur=DUR, luces=LUCES)); print('triángulos', sum(len(x['index']) for x in m.values()))
    from PIL import Image
    b = salida[:-5]; N = PI.normal(h - gf(h, n / 260), P, n); g = lambda a: Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)); g(C * (1 + np.clip((h - gf(h, n / 900)) / .00006, -1.6, .35) * .17)[..., None]).resize((1024, 1024), Image.LANCZOS).save(b + '-c.webp', quality=88, method=6); g(np.concatenate([N[..., :2] * .5 + .5, una[..., None]], -1)).save(b + '-n.webp', quality=84, method=6); NC = PI.normal(hc, Pc, 1536); g(CC).resize((1024, 1024), Image.LANCZOS).save(b + '-cc.webp', quality=86, method=6); g(NC * .5 + .5).resize((1024, 1024), Image.LANCZOS).save(b + '-cn.webp', quality=82, method=6); g(RO.punto()[0]).save(b + '-p.webp', quality=86, method=6); print([(f, os.path.getsize(b + f) // 1024) for f in ('-c.webp', '-n.webp', '-p.webp', '-cc.webp', '-cn.webp')])
LUCES = [(.72, .55, .42), (-.80, .35, .30)]
TEX = int(os.environ.get('TEX', 2048))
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
            elif b.startswith('cuello'): L = g(-10.5 * alza[k] + .22 * insp[k] + .2 * lento(1.1)[k], 1.2 * alza[k] + .2 * lento(.8)[k], .15 * lento(.6)[k])
            elif b == 'cabeza': L = g(-19 * alza[k] + .3 * insp[k] + .5 * lento(1.2)[k] + .8 * aprieta[k], 2. * alza[k] + .5 * lento(.9)[k], .4 * lento(.7)[k])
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
