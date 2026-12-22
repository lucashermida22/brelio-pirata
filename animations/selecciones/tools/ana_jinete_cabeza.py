"""Jaime I a caballo, paso 4 bis: cabeza con la topología de ICT-FaceKit (USC, MIT; escaneos de Light Stage), ajustada a la cara del avatar para aprovechar su foto.
Cada vértice guarda la uv de la textura de Rocketbox que le toca, así que la textura, la barba y el rey niño no cambian. Necesita ICT = clon de https://github.com/ICT-VGL/ICT-FaceKit"""
import bpy
import numpy as np, os, glob
from concurrent.futures import ThreadPoolExecutor
from scipy.sparse import coo_matrix, diags, vstack, identity
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
from mathutils import Vector
ICT = os.environ.get('ICT', '/tmp/jin/ict') + '/FaceXModel/'
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
# gestos de Jaime a partir de las formas ARKit de ICT
GE = {'grito': {'jawOpen': .74, 'mouthStretch_L': .3, 'mouthStretch_R': .3, 'mouthUpperUp_L': .55, 'mouthUpperUp_R': .55, 'mouthLowerDown_L': .5, 'mouthLowerDown_R': .5, 'noseSneer_L': .5, 'noseSneer_R': .5, 'cheekSquint_L': .4, 'cheekSquint_R': .4},
      'risa': {'mouthSmile_L': .85, 'mouthSmile_R': .85, 'jawOpen': .46, 'cheekSquint_L': .9, 'cheekSquint_R': .9, 'mouthUpperUp_L': .45, 'mouthUpperUp_R': .45, 'eyeSquint_L': .55, 'eyeSquint_R': .55, 'mouthDimple_L': .3, 'mouthDimple_R': .3},
      'ceno': {'browDown_L': .85, 'browDown_R': .85, 'eyeSquint_L': .30, 'eyeSquint_R': .30, 'noseSneer_L': .15, 'noseSneer_R': .15}, 'parpado': {'eyeBlink_L': 1., 'eyeBlink_R': 1.}}
# puntos de la cara: vértice de ICT → (u, v) en la foto de Rocketbox
P68 = [1225, 1888, 1052, 367, 1719, 1722, 2199, 1447, 966, 3661, 4390, 3927, 3924, 2608, 3272, 4088, 3443, 268, 493, 1914, 2044, 1401, 3615, 4240, 4114, 2734, 2509, 978, 4527, 4942, 4857, 1140, 2075, 1147, 4269, 3360, 1507, 1542, 1537, 1528, 1518, 1511, 3742, 3751, 3756, 3721, 3725, 3732, 5708, 5695, 2081, 0, 4275, 6200, 6213, 6346, 6461, 5518, 5957, 5841, 5702, 5711, 5533, 6216, 6207, 6470, 5517, 5966]
FOTO = {36: (.402, .286), 37: (.418, .2765), 38: (.441, .273), 39: (.467, .285), 40: (.443, .2935), 41: (.420, .294), 42: (.533, .285), 43: (.558, .273), 44: (.581, .2765), 45: (.598, .286), 46: (.579, .294), 47: (.556, .2935),
        27: (.5, .280), 30: (.5, .341), 31: (.477, .361), 33: (.5, .364), 35: (.523, .361), 48: (.447, .4105), 49: (.466, .395), 50: (.488, .387), 51: (.5, .390), 52: (.512, .387), 53: (.538, .395), 54: (.557, .4105), 55: (.538, .416), 56: (.515, .4195), 57: (.5, .420), 58: (.485, .4195), 59: (.466, .416),
        60: (.455, .409), 61: (.482, .405), 62: (.5, .405), 63: (.518, .405), 64: (.549, .409), 65: (.518, .4052), 66: (.5, .4052), 67: (.482, .4052)}

def lee():
    v = lambda f: np.array([l.split()[1:4] for l in open(f) if l.startswith('v ')], np.float32); T, M, m = [], [], -1
    for l in open(ICT + 'generic_neutral_mesh.obj'):
        if l.startswith('usemtl'): m += 1
        elif l.startswith('f '): q = [int(a.split('/')[0]) - 1 for a in l.split()[1:]]; t = [(q[0], q[1], q[2])] + ([(q[0], q[2], q[3])] if len(q) == 4 else []); T += t; M += [m] * len(t)
    V = v(ICT + 'generic_neutral_mesh.obj'); I = np.array([v(f) for f in sorted(glob.glob(ICT + 'identity*.obj'))]) - V; usa = sorted({k for g in GE.values() for k in g}); return V.astype(float), np.array(T), np.array(M), I.astype(float), {k: (v(ICT + k + '.obj') - V).astype(float) for k in usa}

class Piel:                                     # superficie de la cara del avatar con su uv
    def __init__(s, H):
        d = H.d; m = d['mat'] == 1; T, U = d['tri'][m], d['uv'][m]; oj = (H.M.W[:, [H.ix('LEye'), H.ix('REye')]].sum(1) > .5)[T].any(1); bo = (U[..., 1].min(1) > .60) & (U[..., 0].max(1) < .22); k = ~oj & ~bo; s.T, s.U, s.P = T[k], U[k], H.P0; s.bv = BVHTree.FromPolygons([tuple(p) for p in s.P], [tuple(int(a) for a in t) for t in s.T]); A, B, C = (s.U[:, i] for i in range(3)); s.det = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (B[:, 1] - A[:, 1])
    def cerca(s, Q):
        p, n, uv = np.zeros((len(Q), 3)), np.zeros((len(Q), 3)), np.zeros((len(Q), 2))
        for i, q in enumerate(Q): c, m, j, _ = s.bv.find_nearest(Vector(q)); p[i], n[i] = c, m; a, b, c_ = s.P[s.T[j]]; M = np.stack([b - a, c_ - a], 1); w = np.linalg.lstsq(M, p[i] - a, rcond=None)[0]; uv[i] = s.U[j, 0] * (1 - w.sum()) + s.U[j, 1] * w[0] + s.U[j, 2] * w[1]
        return p, n, uv
    def de_uv(s, u, v):                        # punto de la cara donde cae un sitio de la foto
        A, B, C = (s.U[:, i] for i in range(3)); d = np.where(abs(s.det) < 1e-12, 1, s.det); a = ((u - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (v - A[:, 1])) / d; b = ((B[:, 0] - A[:, 0]) * (v - A[:, 1]) - (u - A[:, 0]) * (B[:, 1] - A[:, 1])) / d; m = np.minimum(np.minimum(a, b), 1 - a - b); i = m.argmax(); q = s.P[s.T[i]]; return q[0] * (1 - a[i] - b[i]) + q[1] * a[i] + q[2] * b[i]

def simil(A, B, w=None):                        # escala, giro y traslación de A a B
    w = np.ones(len(A)) if w is None else w; w = w / w.sum(); a, b = w @ A, w @ B; U, S, Vt = np.linalg.svd((A - a).T @ ((B - b) * w[:, None])); D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]); R = Vt.T @ D @ U.T; k = (S * np.diag(D)).sum() / (w @ ((A - a) ** 2).sum(1)); return k, R, b - k * R @ a

def ajusta(H):
    V, T, M, I, E = lee(); S = Piel(H); n = 11248; nc = 9409; Tf = T[M <= 1]; Tf = Tf[(Tf < n).all(1)]; il = np.array([P68[k] for k in FOTO]); Bl = np.array([S.de_uv(*p) for p in FOTO.values()]); wl = np.array([3. if 36 <= k <= 47 or k >= 48 else 2. for k in FOTO])
    k, R, t = simil(V[il], Bl, wl); c = np.zeros(len(I)); sub = np.arange(0, 6706, 5)          # zona estrecha de la cara
    for it in range(14):                          # identidad (100 modos) + semejanza, con puntos y punto más cercano
        Q = V + np.einsum('i,ivk->vk', c, I); X = k * Q @ R.T + t; p, m, _ = S.cerca(X[sub]); d = np.linalg.norm(p - X[sub], axis=1); ok = d < .012
        A_ = np.concatenate([Q[il], Q[sub][ok]]); B_ = np.concatenate([Bl, p[ok]]); w = np.concatenate([wl * 12, np.ones(ok.sum())]); k, R, t = simil(A_, B_, w); G = np.concatenate([I[:, il], I[:, sub][:, ok]], 1); Y = (B_ - t) @ R / k - np.concatenate([V[il], V[sub][ok]]); g = (G * np.sqrt(w)[None, :, None]).reshape(len(I), -1); c = np.linalg.solve(g @ g.T + np.eye(len(I)) * 9., g @ (Y * np.sqrt(w)[:, None]).ravel()); c = np.clip(c, -2.2, 2.2)
    X = k * (V + np.einsum('i,ivk->vk', c, I)) @ R.T + t; print('   cabeza: escala', round(k, 5), 'puntos a', round(np.linalg.norm(X[il] - Bl, axis=1).mean() * 1e3, 1), 'mm · cara a', round(np.linalg.norm(S.cerca(X[sub])[0] - X[sub], axis=1).mean() * 1e3, 1), 'mm · identidad', round(abs(c).max(), 2))
    # deformación libre y suave hasta la piel del avatar: de ahí sale la uv y la forma del cuello
    e = np.concatenate([Tf[:, [0, 1]], Tf[:, [1, 2]], Tf[:, [2, 0]]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)); A = ((A + A.T) > 0).astype(float); L = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A - identity(n); Z = X[:n].copy(); LL = (L.T @ L); ore = np.zeros(n, bool); xo = abs(X[:n, 0]) / abs(X[:nc, 0]).max(); ore = (xo > .80) & (X[:n, 1] > X[P68[33], 1] - .03) & (X[:n, 1] < X[P68[27], 1] + .02)
    for al in (400, 120, 40, 14, 5, 5):
        p, m, uv = S.cerca(Z); N = np.zeros((n, 3)); f = np.cross(Z[Tf[:, 1]] - Z[Tf[:, 0]], Z[Tf[:, 2]] - Z[Tf[:, 0]]); [np.add.at(N, Tf[:, a], f) for a in range(3)]; w = np.clip((nrm(N) * m).sum(1), 0, 1) * (np.linalg.norm(p - Z, axis=1) < .03); w[ore] *= .05; W = w.copy(); D = w[:, None] * (p - X[:n]); W[il] += wl * 20; np.add.at(D, il, (wl * 20)[:, None] * (Bl - X[il])); W += 1e-5; Z = X[:n] + splu((LL * al + diags(W)).tocsc()).solve(D)
    p, _, uv = S.cerca(Z); 
    for i, q in zip(il, FOTO.values()): uv[i] = q
    return X, T, M, uv, Z, E, (k, R)

def _pelos(raiz, dir_, norm, largo_, ancho, curva, seg=4):   # pelos sueltos de verdad: tiras que acaban en punta
    n = len(raiz); t = np.linspace(0, 1, seg + 1); P = raiz[:, None] + dir_[:, None] * (largo_[:, None] * t)[..., None] + curva[:, None] * (largo_[:, None] * t ** 2)[..., None]; lado = nrm(np.cross(dir_, norm)); a = ancho[:, None] * (1 - t ** 1.5 * .9); Q = np.stack([P - lado[:, None] * a[..., None] / 2, P + lado[:, None] * a[..., None] / 2], 2); i = np.arange(n * (seg + 1) * 2).reshape(n, seg + 1, 2); f = np.stack([i[:, :-1, 0], i[:, 1:, 0], i[:, 1:, 1], i[:, :-1, 1]], -1).reshape(-1, 4); return Q.reshape(-1, 3), np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), np.repeat(np.arange(n), (seg + 1) * 2)

def cabeza(H, IX, top4, une):
    """devuelve malla (zonas en color.r: 0 piel, 100 boca y lengua, 140 dientes, 200 ojos, 250 pestañas y cejas), gestos y (uv de la foto, dentro de la boca)"""
    X, T, M, uv, Z, E, (k, R) = ajusta(H); rng = np.random.default_rng(3); X = X.copy(); n = len(uv); yb = X[P68[8], 1]; ye = X[P68[27], 1]
    c = np.clip((X[:n, 1] - (yb - .030)) / .045, 0, 1); tr = np.clip((X[:n, 2] - (X[1225, 2] - .035)) / .04, 0, 1); q = (c * c * (3 - 2 * c) * tr)[:, None]; X[:n] = X[:n] * q + Z * (1 - q)          # cuello y nuca: los del avatar, que es donde encajan el almófar y el casco
    G = [k * sum(a * E[g] for g, a in v.items()) @ R.T for v in GE.values()]; L, mor, uvs, bos = [], [[] for _ in G], [], []
    def trozo(P, F, uv_, zona, J, w, D, foto=None, nor=None):
        m = len(P); co = np.zeros((m, 4), np.uint8); co[:, 0] = zona; co[:, 3] = 255; L.append(dict(position=P, uv=uv_, color=co, joints=J, weights=w, index=F.ravel())); [mor[i].append(D[i]) for i in range(len(D))]; uvs.append(uv_ * 0 if foto is None else foto); bos.append(np.full(m, zona != 0))
    def parte(sel):
        t = T[sel]; u, inv = np.unique(t, return_inverse=True); return u, inv.reshape(-1, 3)
    piel_ = (M <= 1) & (T < n).all(1) & (X[T][..., 1].max(1) < ye + .105) & (X[T][..., 1].min(1) > H.b('Neck')[1] - .035); u, F = parte(piel_); W = H.pesos(X[u], H.cab, k=8); J, w = top4(W); at = np.clip(np.stack([(uv[u, 0] - .22) / .56, (uv[u, 1] - .06) / .56], 1), [0, 0], [1, .748]); trozo(X[u], F, at, 0, J, w, [g[u] for g in G], foto=uv[u])
    fijo = lambda m, h='Head': (np.tile([IX[h], 0, 0, 0], (m, 1)), np.tile([1., 0, 0, 0], (m, 1)))
    for zona, sel in ((100, ((M == 1) & (T >= 11248).all(1)) | (M == 2)), (140, M == 3)): u, F = parte(sel); trozo(X[u], F, np.clip((X[u][:, :2] - X[P68[62], :2]) * 8 + .5, 0, 1), zona, *fijo(len(u)), [g[u] for g in G])
    H.ojos = {}
    for h, a, b in (('LEye', 21451, 22221), ('REye', 23021, 23791)):      # globo: esfera con córnea; +x es su izquierda
        p = X[a:21451 + 1570 if a < 23000 else 24591]; lo, hi = p.min(0), p.max(0); r = 1.50 * k; ce = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] - r * 1.075]); h = 'LEye' if ce[0] > 0 else 'REye'; H.ojos[h] = ce; th = np.linspace(0, 1.75, 26); ph = np.linspace(0, 2 * np.pi, 41); Th, Ph = np.meshgrid(th, ph, indexing='ij'); d = np.stack([np.sin(Th) * np.cos(Ph), np.sin(Th) * np.sin(Ph), np.cos(Th)], -1); rr = r * (1 + .075 * np.clip(1 - (Th / .52) ** 2, 0, 1) ** 1.2); P = (ce + d * rr[..., None]).reshape(-1, 3); i = np.arange(26 * 41).reshape(26, 41); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); trozo(P, f, d.reshape(-1, 3)[:, :2] * .5 + .5, 200, *fijo(len(P), h), [np.zeros((len(P), 3))] * 4); print('   ojo', h, ce.round(4), 'radio mm', round(r * 1e3, 2))
    # pestañas: nacen en el borde del párpado (puntos 36–47); cejas: donde la foto tiene ceja
    kd = cKDTree(X[:6706]); 
    for S_, izq in ((range(36, 42), 0), (range(42, 48), 1)):
        a = X[[P68[j] for j in S_]]; ce = H.ojos['LEye' if a[:, 0].mean() > 0 else 'REye']; ar = a[[0, 1, 2, 3]]; ab = a[[0, 5, 4, 3]]; sg = np.sign(a[:, 0].mean()); ex = -1 if izq == 0 else 1
        for cu, m, la, su in ((ar, 105, .0098, 1), (ab, 60, .0056, -1)):
            from scipy.interpolate import CubicSpline
            s = np.sort(rng.uniform(.03, .97, m)); s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(cu, axis=0), axis=1))]; r_ = CubicSpline(s0 / s0[-1], cu)(s); vs = kd.query(r_)[1]; fue = nrm(r_ - ce); lat = np.sign(r_[:, 0] - ce[0]) * np.minimum(abs(r_[:, 0] - ce[0]) / .012, 1); d = nrm(fue * 1.0 + np.stack([lat * .45, np.full(m, su * .05), 0 * lat], 1) + rng.normal(0, .10, (m, 3))); q, f, o = _pelos(r_ + fue * .0006, d, np.tile([0, 1., 0], (m, 1)), la * rng.uniform(.65, 1.1, m), np.full(m, .00030), np.tile([0, su * .55, 0], (m, 1))); g_ = [g[vs][o] for g in G]; cie = (su > 0) * np.linalg.norm(q - r_[o], axis=1)[:, None] * np.array([0, -1.25, 0]); g_[3] = g_[3] + cie; tt = np.tile(np.repeat(np.linspace(0, 1, 5), 2), m); trozo(q, f, np.stack([tt, np.zeros(len(q))], 1), 250, *fijo(len(q)), g_)
    from PIL import Image; ph = np.asarray(Image.open(H.foto).convert('RGB')).astype(np.float32) / 255; u = np.arange(6706); lu = ph[np.clip((uv[u, 1] * 2048).astype(int), 0, 2047), np.clip((uv[u, 0] * 2048).astype(int), 0, 2047)] @ [.3, .59, .11]; x = abs(uv[u, 0] - .4995); ey = np.interp(x, [.02, .045, .075, .10, .125], [.258, .250, .243, .252, .270]); ok = (x > .022) & (x < .122) & (abs(uv[u, 1] - ey) < .0105); Tk = T[(M == 0) & (T < 6706).all(1)]; Tk = Tk[ok[Tk].all(1)]; ar_ = np.linalg.norm(np.cross(X[Tk[:, 1]] - X[Tk[:, 0]], X[Tk[:, 2]] - X[Tk[:, 0]]), axis=1); m = 700; ti = rng.choice(len(Tk), m, p=ar_ / ar_.sum()); b = rng.dirichlet((1, 1, 1), m); r_ = (X[Tk[ti]] * b[..., None]).sum(1); nn = nrm(np.cross(X[Tk[ti, 1]] - X[Tk[ti, 0]], X[Tk[ti, 2]] - X[Tk[ti, 0]])); nn *= np.sign(nn[:, 2:]); ux = (uv[Tk[ti], 0] * b).sum(1) - .4995; vy = (uv[Tk[ti], 1] * b).sum(1) - np.interp(abs(ux), [.02, .045, .075, .10, .125], [.258, .250, .243, .252, .270]); s = np.sign(r_[:, 0]); k_ = np.clip((abs(ux) - .022) / .1, 0, 1); d = np.stack([s * (.25 + 1.3 * k_), .85 * (1 - k_) ** 2 - .55 * k_ ** 2 + vy * 60, 0 * s], 1) + rng.normal(0, .11, (m, 3)); d = nrm(d - nn * (d * nn).sum(1, keepdims=True)); d = nrm(d + nn * rng.uniform(.04, .20, m)[:, None]); q, f, o = _pelos(r_ - nn * .0004, d, nn, rng.uniform(.005, .0095, m) * (1 - .3 * k_), np.full(m, .00026), -nn * .16 + np.stack([0 * s, -.18 * k_, 0 * s], 1)); vs = kd.query(r_)[1]; tt = np.tile(np.repeat(np.linspace(0, 1, 5), 2), m); trozo(q, f, np.stack([tt, .3 + .7 * rng.random(m)[o]], 1), 250, *fijo(len(q)), [g[vs][o] for g in G])
    mor = [np.concatenate(m) for m in mor]; r = une(L); print('   cabeza:', len(r['position']), 'vértices,', len(r['index']) // 3, 'triángulos'); return r, mor, (np.concatenate(uvs), np.concatenate(bos))
