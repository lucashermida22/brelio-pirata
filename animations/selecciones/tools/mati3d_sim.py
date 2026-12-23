"""Mati 3D: la camiseta y el pantalón, simulados como tela (Blender) encima de su cuerpo en reposo. Lo llama mati3d_telas.py.
La tela se corta un poco más grande que el cuerpo y se deja caer: los pliegues salen solos donde sobra. Idea: Müller y Chentanez 2010, «Wrinkle Meshes».
uso: python mati3d_sim.py pantalon|camiseta <carpeta con cuerpo.npy>      deja <carpeta>/pantalon.npz o camiseta.npz
"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, scipy.sparse as sp, bpy
from scipy.interpolate import PchipInterpolator as PC
from mathutils.bvhtree import BVHTree
from mati3d_cuerpo import nrm, sm, vecinos, normales
TAU = 2 * np.pi

def cae(P, F, reposo, pin, cuerpo, *, fot, rigidez, roce, grosor):      # P: dónde empieza; reposo: tamaño de la tela cortada; pin: lo que va sujeto
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.gravity = (0, -9.81, 0)
    def ob(n, P, F): me = bpy.data.meshes.new(n); me.from_pydata(P.tolist(), [], F.tolist()); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
    V, Fc = cuerpo; u, inv = np.unique(Fc, return_inverse=True); c = ob('cuerpo', V[u], inv.reshape(Fc.shape)); c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = grosor; c.collision.cloth_friction = roce
    o = ob('tela', P, F); o.shape_key_add(name='b'); k = o.shape_key_add(name='r'); k.data.foreach_set('co', reposo.ravel()); k.value = 0; g = o.vertex_groups.new(name='pin'); g.add(np.where(pin)[0].tolist(), 1., 'REPLACE')
    m = o.modifiers.new('t', 'CLOTH'); s = m.settings; s.rest_shape_key = o.data.shape_keys.key_blocks['r']; s.vertex_group_mass = 'pin'; s.quality = 8; s.mass = .0003; s.tension_stiffness = s.compression_stiffness = 12; s.shear_stiffness = 4; s.bending_model = 'ANGULAR'; s.bending_stiffness = rigidez; s.tension_damping = s.compression_damping = s.shear_damping = 6; s.bending_damping = .6; s.air_damping = 2
    q = m.collision_settings; q.distance_min = grosor; q.collision_quality = 3; q.use_self_collision = False; m.point_cache.frame_end = sc.frame_end = fot; t = time.time()
    for f in range(1, fot + 1): sc.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); Q = np.zeros(len(P) * 3); e.data.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3); print('tela', round(time.time() - t, 1), 's; se mueve como mucho', np.abs(Q - P).max().round(3)); assert np.abs(Q - P).max() < .3, 'la tela ha explotado'; return Q
def fuera(X, T, d):
    X = X.copy()
    for i, p in enumerate(X):
        q, n, _, _ = T.find_nearest(p.tolist()); q, n = np.array(q), np.array(n)
        if (p - q) @ n < d: X[i] = q + n * d
    return X

M, JL, JP = 88, 100, 28; YH, YC, YW = .105, .900, 1.150      # pantalón: columnas por pierna, filas de pierna y de cadera; bajo, tiro y cintura
def pantalon(c, J, tr):
    V, Fb = c['V'], c['G']['body']; y = np.concatenate([np.linspace(YH, YC, JL + 1), np.linspace(YC, YW, JP + 1)[1:]]); th = np.arange(M + 1) / M * TAU; P = np.zeros((len(y), M + 1, 3))
    R = PC([.05, .1, .2, .32, .45, .60, .8, .9, 1.2], [.072, .074, .092, .116, .134, .144, .152, .150, .150])(y); cx = PC([0, .10, .45, .93, 1.2], [.150, .152, .150, .152, .152])(y); cz = PC([0, .10, .30, .45, .60, .93, 1.2], [-.012, -.010, -.016, -.020, .006, .028, .028])(y)
    for j, yy in enumerate(y):          # columna 0: costura de dentro; sigue por delante, por fuera y por detrás. Del tiro hacia arriba el tubo se abre y se cose con la otra pierna
        x, z = cx[j] - np.cos(th) * R[j], cz[j] + np.sin(th) * R[j] * 1.05
        if j > JL: t = (yy - YC) / (YW - YC); ph = th / 2; a = PC([.88, .96, 1.04, 1.10, 1.15], [.300, .282, .250, .218, .200])(yy); f, b = np.interp(yy, [.93, 1.05, 1.15], [.185, .175, .172]), np.interp(yy, [.93, 1.05, 1.15], [.115, .145, .128]); s = np.sqrt(np.clip(t / .45, 0, 1)); s = s * (2 - s); x, z = x * (1 - s) + np.sin(ph) * a * s, z * (1 - s) + np.where(np.cos(ph) > 0, np.cos(ph) * f, np.cos(ph) * b) * s
        P[j] = np.c_[x, np.full(M + 1, yy), z]
    P[:, :, 0] = np.maximum(P[:, :, 0], .004); P[JL:, [0, M], 0] = 0; P[JL, [0, M]] = [0, YC, .02]; ix, X, ID = {}, [], np.zeros((2, len(y), M + 1), int)
    for S, k in enumerate((1, -1)):
        for j in range(len(y)):
            for i in range(M + 1):
                q = (S, j, i % M) if j < JL else ('c',) if j == JL and i in (0, M) else (j, i) if i in (0, M) else (S, j, i)
                if q not in ix: ix[q] = len(X); X.append(P[j, i] * [k, 1, 1])
                ID[S, j, i] = ix[q]
    X = np.array(X); F = [np.stack([A[:-1, :-1], A[:-1, 1:], A[1:, 1:], A[1:, :-1]], -1).reshape(-1, 4) for A in ID]; F = np.concatenate([F[0][:, ::-1], F[1]]); C = V[Fb]; ce = C.mean(1)
    lejos = np.minimum(np.linalg.norm(ce - J['L Hand'], axis=1), np.linalg.norm(ce - J['R Hand'], axis=1)) > .30; Fc = Fb[(C[:, :, 1].max(1) < 1.35) & (np.abs(C[:, :, 0]).max(1) < .36) & (lejos | (np.abs(C[:, :, 0]).max(1) < .27))]; T = BVHTree.FromPolygons(V.tolist(), Fc.tolist()); A = vecinos(F, len(X)); eje = np.abs(X[:, 0]) < 1e-6
    for _ in range(8): X = .5 * X + .5 * (A @ X); X[eje, 0] = 0; X = fuera(X, T, .007)
    k = np.sign(X[:, 0]) * .15; an = 1 + .20 * sm(1.12, 1.0, X[:, 1]) * sm(.10, .30, X[:, 1]); r = np.c_[k + (X[:, 0] - k) * an, np.where(X[:, 1] < .95, .95 - (.95 - X[:, 1]) * 1.2, X[:, 1]), X[:, 2] * an]; r[eje, 0] = 0
    Q = cae(X, F, r, (X[:, 1] > 1.085) | (X[:, 1] < X[:, 1].min() + .012), (V, Fc), fot=40, rigidez=2.5, roce=8, grosor=.004); np.savez(f'{tr}/pantalon.npz', P=Q, B=X, F=F, ID=ID, y=y)

def corte(P, J):                # la camiseta es donde esto es > 0 (sobre la piel en reposo): bajo, mangas, pico delante y cuello redondo detrás
    x, y, z = P.T; f = np.where(np.abs(x) < .30, y - 1.215 - .012 * np.cos(np.arctan2(x, z) * 2), 9.); ce = J['Neck']
    for S in 'LR': a, b = J[f'{S} UpperArm'], J[f'{S} Forearm']; d = nrm(b - a); t = (P - a) @ d / np.linalg.norm(b - a); f = np.where((np.sign(x) == np.sign(a[0])) & (t > 0) & (np.abs(x) > .22), (.56 - t) * .3, f)
    det = sm(.03, -.03, z); cu = np.hypot(x / 1.10, z - ce[2] + .012 + .25 * (y - 1.66)) - .088; f = np.minimum(f, np.where(y > 1.60, cu * (1 - det) + (1.705 - y) * det, 9)); v = (np.abs(x) - .100 * (y - 1.435) / .21) * .9; return np.where((z > .03) & (y > 1.42) & (np.abs(x) < .2), np.minimum(f, v), f)
def camiseta(c, J, tr):
    V, Fb, W = c['V'], c['G']['body'], c['W']; us = np.unique(Fb); N, A = normales(V, Fb), vecinos(Fb, len(V)); S = V.copy()
    for _ in range(6): S[us] = (A @ S)[us]
    mano = np.minimum(np.linalg.norm(V - J['L Hand'], axis=1), np.linalg.norm(V - J['R Hand'], axis=1)); m = (np.abs(V[:, 0]) < .62) & (V[:, 1] > 1.10) & (V[:, 1] < 1.78) & (mano > .12); G = Fb[m[Fb].all(1)]; u, inv = np.unique(G, return_inverse=True); G = inv.reshape(G.shape); D = np.c_[S + N * .028, V, W][u]
    for _ in range(2): e = np.sort(np.concatenate([G[:, [i, (i + 1) % 4]] for i in range(4)]), 1); q, inv = np.unique(e, axis=0, return_inverse=True); n, k = len(D), len(G); inv = inv.reshape(4, k) + n; ce = np.arange(k) + n + len(q); D = np.concatenate([D, D[q].mean(1), D[G].mean(1)]); G = np.concatenate([np.stack([G[:, i], inv[i], ce, inv[i - 1]], 1) for i in range(4)])
    G = G[(corte(D[:, 3:6], J)[G] > -.004).sum(1) >= 2]; u, inv = np.unique(G, return_inverse=True); D = D[u]; F = inv.reshape(G.shape); X, P0, W0 = D[:, :3].copy(), D[:, 3:6], D[:, 6:]; A = vecinos(F, len(X))
    e = np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1); q, ct = np.unique(e, axis=0, return_counts=True); bl = q[ct == 1]; fr = np.zeros(len(X), bool); fr[bl] = 1; B = sp.coo_matrix((np.ones(2 * len(bl)), (np.r_[bl[:, 0], bl[:, 1]], np.r_[bl[:, 1], bl[:, 0]])), shape=(len(X),) * 2).tocsr(); de = np.maximum(np.asarray(B.sum(1)).ravel(), 1)[:, None]
    for _ in range(12): X[fr] = ((X + 2 * (B @ X) / de) / 3)[fr]
    for _ in range(16): X[~fr] = (X * .3 + (A @ X) * .7)[~fr]
    Fc = Fb[(V[Fb][:, :, 1].min(1) > 1.0) & (V[Fb][:, :, 1].max(1) < 1.85)]; X = fuera(X, BVHTree.FromPolygons(V.tolist(), Fc.tolist()), .014); ce = np.array([0, 1.45, 0]); r = ce + (X - ce) * [1.06, 1.072, 1.06]
    Q = cae(X, F, r, fr & ((X[:, 1] > 1.40) & (np.abs(X[:, 0]) < .2) | (np.abs(X[:, 0]) > .22)), (V, Fc), fot=30, rigidez=1.5, roce=25, grosor=.003); np.savez(f'{tr}/camiseta.npz', P=Q, B=X, F=F, P0=P0, W=W0)

if __name__ == '__main__':
    q, tr = sys.argv[1:3]; c = np.load(f'{tr}/cuerpo.npy', allow_pickle=True).item(); globals()[q](c, {n: c['bind'][i, :3, 3] for i, n in enumerate(c['names'])}, tr)
