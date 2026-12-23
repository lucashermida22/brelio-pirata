"""Mati 3D: la ropa, en su propio paquete assets/mati3d-ropa.pack (el cuerpo va en mati3d.pack). El tejido lo dibuja sagrada/mati3d-telas.js.
Telas simuladas (mati3d_sim.py) más costuras, dobladillos con grosor, cuello, cinturones y chanclas.
uso: python mati3d_telas.py <carpeta con cuerpo.npy>      simula lo que falte (unos 45 s por prenda) y lo guarda ahí
Por vértice: color = zona, hueco, relieve del pliegue (128 = plano, más = valle), grosor del trazo · uv = metros sobre la tela · uv2 = (género + 2 × distancia al borde en m, distancia a la costura de la manga)
"""
import os, sys, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.spatial import cKDTree
from mati3d_base import *
from mati3d_ropa import Ropa
from mati3d_sim import corte, M as MC, JL
from pack import write_pack
PUNTO, LINO, CUERO, LONA, SEDA, CORDON, METAL, SUELA, CINTA = range(9)      # géneros (mati3d-telas.js)

class Tela(Pieza):              # una Pieza con género, distancia al borde y relieve
    def __init__(s, P, F, W, zona, gen, uv, borde=9., rel=None, trazo=1., N=None): super().__init__(P, F, W, zona, trazo, uv, rel, N); s.g = np.full(len(s.P), float(gen)); s.b = np.broadcast_to(np.asarray(borde, float), (len(s.P),)).copy()

def bordes(F):                  # bucles del borde, en orden
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); q, ix, ct = np.unique(np.sort(e, 1), axis=0, return_index=True, return_counts=True); sig = {a: b for a, b in e[ix[ct == 1]]}; L = []
    while sig:
        a = next(iter(sig)); l = []
        while a in sig: l.append(a); a = sig.pop(a)
        if len(l) > 20: L.append(np.array(l))
    return L
def une(P, F, t=1e-6): _, ix, inv = np.unique(np.round(P / t).astype(np.int64), axis=0, return_index=True, return_inverse=True); return ix, inv.ravel()[F]
def aligera(P, F, k):          # quita triángulos donde la tela es lisa; devuelve los que quedan y, para cada vértice, el más parecido de la malla fina
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('t'); me.from_pydata(P.tolist(), [], F.tolist()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = k; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; Q = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3); G = np.array([p.vertices[:] for p in e.polygons]); return Q, G, cKDTree(P).query(Q)[1]
def tubo_uv(C, r, n, cierra, ref, W, zona, gen, borde=9., trazo=.8):       # tubo con uv = (metros a lo largo, vuelta 0..1); W: un peso, o uno por punto
    C = np.asarray(C, float); k = len(C); P, F = tubo(C, r, n, cierra, ref); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; u = np.repeat(l, n); v = np.tile(np.arange(n) / n, k); W = np.asarray(W); w = np.repeat(W, n, 0) if W.ndim == 2 else np.broadcast_to(W, (k * n, len(W)))
    if not cierra: u = np.r_[u, l[0], l[-1]]; v = np.r_[v, .5, .5]; w = np.concatenate([w, w[:1], w[(k - 1) * n:(k - 1) * n + 1]])
    return Tela(P, F, w, zona, gen, np.c_[u, v], borde, None, trazo)

class Vestuario(Ropa):
    def __init__(s, c, tr):
        s.V, s.G, s.Wt, s.names, s.B = c['V'], c['G'], c['W'], c['names'], c['bind']; s.J = {n: s.B[i, :3, 3] for i, n in enumerate(s.names)}; s.Fb = s.G['body']; s.us = np.unique(s.Fb); s.L = []; s.tr = tr
    def w(s, **k): v = np.zeros(len(s.names)); [v.__setitem__(s.names.index(a.replace('_', ' ')), b) for a, b in k.items()]; return v / v.sum()
    def pon(s, *p): s.L += p
    def sim(s, q):
        f = f'{s.tr}/{q}.npz'
        if not os.path.exists(f): subprocess.run([sys.executable, os.path.join(AQUI, 'mati3d_sim.py'), q, s.tr], check=True)
        return np.load(f)
    @staticmethod
    def relieve(P, F, n=3, esc=.0016):      # cuánto se hunde cada punto respecto a sus vecinos: >0 en el fondo de un pliegue
        A = vecinos(F, len(P)); S = P
        for _ in range(n): S = A @ S
        return np.clip(.5 + .5 * ((S - P) * normales(P, F)).sum(1) / esc, 0, 1)

    def pantalon(s):
        d = s.sim('pantalon'); P, B, F, ID, y = d['P'], d['B'], d['F'], d['ID'], d['y']; A = vecinos(F, len(P)); k = .15 + .85 * sm(.06, .0, np.abs(P[:, 0])) * sm(1.06, .95, P[:, 1]) * sm(.70, .82, P[:, 1]); k = np.maximum(k, .7 * sm(.93, .98, P[:, 1]))
        for _ in range(4): P = P + (A @ P - P) * k[:, None] * .6
        q = s.us[(s.V[s.us, 1] < 1.35) & (np.abs(s.V[s.us, 0]) < .30)]; W = np.zeros((len(P), len(s.names)))
        for S in (1, -1):       # pesos: del cuerpo más cercano de la misma pierna, y muy suavizados, que la tela es holgada
            m = P[:, 0] * S > -1e-9; qq = q[s.V[q, 0] * S > -.004]; e, i = cKDTree(s.V[qq]).query(B[m], 6); e = 1 / (e + .004); W[m] = (s.Wt[qq[i]] * e[..., None]).sum(1) / e.sum(1)[:, None]
        for _ in range(24): W = .4 * W + .6 * (A @ W)
        for f in [i for i, n in enumerate(s.names) if 'Finger' in n or 'Hand' in n or 'Forearm' in n or 'Toe' in n]: W[:, f] = 0
        W /= W.sum(1, keepdims=True); N, r = -normales(P, F), 1 - s.relieve(P, F, 4)
        for _ in range(2): r = .4 * r + .6 * (A @ r)
        for S in (0, 1):
            fi = np.unique(np.r_[0, 1, 3, np.arange(5, len(y) - 1, 2), len(y) - 1]); I = ID[S][fi]; yf = y[fi]; nj, ni = I.shape; f = np.arange(nj * ni).reshape(nj, ni); G = np.stack([f[:-1, :-1], f[:-1, 1:], f[1:, 1:], f[1:, :-1]], -1).reshape(-1, 4); G = G if S == 0 else G[:, ::-1]; i = I.ravel(); uv = np.stack(np.broadcast_arrays(np.arange(ni)[None] / MC + 2 * S, yf[:, None]), -1).reshape(-1, 2)
            s.pon(Tela(P[i], G, W[i], BLANCO, LINO, uv, np.repeat(yf - y[0], ni), r[i], 1.1 * (1 - sm(.035, .012, np.abs(P[i, 0])) * sm(.62, .74, P[i, 1])), N[i])); b = I[0, :-1:2]; s.pon(tubo_uv(P[b] - N[b] * .002, .0032, 6, True, (0, 1, 0), W[b], BLANCO, LINO, 0., 1.))
        s.tela_p = P
    def cintura(s, y, n=96): q = s.tela_p[np.abs(s.tela_p[:, 1] - y) < .012]; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); h = np.linspace(-np.pi, np.pi, n, endpoint=False); R = np.array([r[np.abs((a - k + np.pi) % TAU - np.pi) < .12].max() for k in h]); return h, (np.roll(R, 1) + R * 2 + np.roll(R, -1)) / 4

    def camiseta(s):
        d = s.sim('camiseta'); P, B, F, P0, W = d['P'], d['B'], d['F'], d['P0'], d['W']; A = vecinos(F, len(P)); ax = np.min([np.linalg.norm(P - [k * .245, 1.415, .02], axis=1) for k in (1, -1)], 0); pz = np.min([np.linalg.norm(P - [k * .125, 1.425, .19], axis=1) for k in (1, -1)], 0)
        bj = np.linalg.norm((P - [0, 1.235, .163]) * [1, 1, .5], axis=1); k = np.max([sm(.085, .045, ax), .75 * sm(.055, .02, pz), sm(.065, .03, bj)], 0); T = P      # axilas, pecho y centro del bajo: sin dobleces cerrados
        for _ in range(22): T = T + (A @ T - T) * k[:, None]
        for _ in range(3): T = T + (A @ T - T) * .55; T = T - (A @ T - T) * .36
        for _ in range(4): W = A @ W
        N, r = normales(T, F), s.relieve(T, F); x, y, z = P0.T; u = np.abs(np.arctan2(x, z - .02)) * .17; bz = np.full(len(P), -.2)      # uv: vuelta al cuerpo; en las mangas, vuelta al brazo
        for S in 'LR': a, b = s.J[f'{S} UpperArm'], s.J[f'{S} Forearm']; e = nrm(b - a); t = (P0 - a) @ e; m = (np.sign(x) == np.sign(a[0])) & (np.abs(x) > .19); g = np.cross(e, [0, 0, 1.]); q = np.abs(np.arctan2((P0 - a) @ [0, 0, 1.], (P0 - a) @ g)) * .085; en = np.where(m, np.minimum(t - .012, (np.abs(x) - .20) * 2), -.2); u = np.where(en > 0, q, u); y = np.where(en > 0, t, y); bz = np.maximum(bz, en)
        p = Pieza(T, F, np.c_[W, N, P0, bz], NEGRO, 1.1, np.c_[u, y], r); p = p.corta(corte(P0, s.J)); nw = W.shape[1]; W, N, bz = p.W[:, :nw], nrm(p.W[:, nw:nw + 3]), p.W[:, -1]; P, F = p.P, p.F; ix, F = une(P, F, 2e-6); P, W, N, bz, uv, r = P[ix], W[ix], N[ix], bz[ix], p.uv[ix], p.i[ix]; W = W / W.sum(1, keepdims=True); BL = bordes(F)
        for l in BL:            # el borde, peinado: sin dientes de sierra
            for _ in range(10): P[l] = (np.roll(P[l], 1, 0) + 2 * P[l] + np.roll(P[l], -1, 0)) / 4
        h = cKDTree(P[np.concatenate(BL)]).query(P)[0]; Q, G, i = aligera(P, F, .36); t = Tela(Q, G, W[i], NEGRO, PUNTO, uv[i], h[i], r[i], 1.1, N[i]); t.uv2 = bz[i]; s.pon(t); print('camiseta', len(P), '→', len(Q))
        for l in BL: l = l[::3]; s.pon(tubo_uv(P[l] - N[l] * .002, .0030, 6, True, (.1, .2, 1), W[l], NEGRO, PUNTO, 0., 1.))

    def cinturones(s):
        W = s.w(Pelvis=.8, Spine=.2); h, R = s.cintura(1.122); C = lambda e, y: np.stack([np.sin(h) * (R + e), np.broadcast_to(y, h.shape), np.cos(h) * (R + e)], 1); s.pon(tubo_uv(C(.007, 1.128), np.tile([.0055, .023], (len(h), 1)), 14, True, (0, 0, 1), W, NEGRO, CUERO, trazo=.8))
        for f, e, a0 in ((.034, .016, .9), (.050, .019, .7)): s.pon(tubo_uv(C(e, 1.112 - f * (.55 + .8 * np.cos(h - a0) ** 2 * .5 + .25 * np.cos(h - a0))), .0058, 8, True, (0, 0, 1), W, ORO, CORDON, trazo=.6))
        for k in (-1.15, -.62, .62, 1.15, 2.2, -2.2, np.pi):     # trabillas
            r = np.interp(k, h, R, period=TAU); o = np.array([np.sin(k), 0, np.cos(k)]); Q = np.array([o * (r + e) + [0, y, 0] for y, e in ((1.160, .001), (1.157, .014), (1.128, .0165), (1.099, .014), (1.093, .001))]); s.pon(tubo_uv(Q, np.tile([.0022, .0075], (5, 1)), 8, False, tuple(o), W, BLANCO, LINO, .008, .6))
        L = s.L; s.L = []; z = np.interp(0, h, R) + .016; a = np.arange(40) / 40 * TAU; c = np.array([0, 1.126, z])
        def chapa(Q, z0, z1, zona, k=.90): n = len(Q); P = np.concatenate([np.c_[Q, np.full(n, z0)], np.c_[Q * (.5 + k / 2), np.full(n, z1 * .8 + z0 * .2)], np.c_[Q * k, np.full(n, z1)], [[0, 0, z1]]]) + c; F = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(2) for i in range(n)] + [[2 * n + i, 2 * n + (i + 1) % n, 3 * n, 3 * n] for i in range(n)]; L.append(Tela(P, F, W, zona, METAL, P[:, :2], 9., None, .7))
        chapa(np.c_[np.cos(a), np.sin(a) * .86] * .050, -.012, .010, ORO); chapa(np.array([[-.030, -.018], [.030, -.018], [.021, -.006], [.013, .010], [.012, .030], [.002, .024], [-.012, .012], [-.022, -.004]]), .006, .016, NEGRO); s.L = L

    def chanclas(s):            # las formas son las de siempre (Ropa.chanclas); aquí llevan material: suela de goma con vetas y tiras de cinta tejida
        L = s.L; s.L = []; Ropa.chanclas(s)
        for i, p in enumerate(s.L):
            tira = i % 3 > 0; uv = np.c_[np.r_[np.repeat(np.linspace(0, .15, 14), 8), 0, .15], np.r_[np.tile(np.arange(8) / 8, 14), .5, .5]] if tira else p.P[:, [0, 2]]; L.append(Tela(p.P, p.F, p.W, p.z, CINTA if tira else SUELA, uv, 9., None, p.t)); L[-1].z = p.z
        s.L = L
    def cuello(s):              # cuello alto abierto, de lona con pespunte; forro de seda, canto de cordón de oro
        W = s.w(Spine2=.85, Neck=.15); n, m = 97, 13; a = np.linspace(-np.pi * .80, np.pi * .80, n) + np.pi; f = np.abs(np.linspace(-1, 1, n)); base = s.J['Neck'] + [0, -.035, -.012]; cap = []
        for h in np.linspace(0, 1, m):
            r = .112 + .082 * h ** 1.3 + .012 * f + .0035 * h * np.sin(a * 5 + 1) + .004 * np.sin(h * np.pi) * f; H = .118 - .045 * f ** 3 + .050 * f ** 8; y = base[1] - .010 * (1 - f ** 2) * (1 - h) + h * H - .085 * f ** 2 * (1 - .55 * h); x, z = np.sin(a) * r * 1.10 * (1 + .10 * f ** 4 * h), np.cos(a) * r * (1 + .15 * f ** 4); cap.append(np.stack([x + base[0], y, z + base[2]], 1))
        Q = np.array(cap); P = Q.reshape(-1, 3); F = np.array([[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(m - 1) for i in range(n - 1)]); u = np.linspace(-.42, .42, n); v = np.linspace(0, .125, m); uv = np.stack(np.broadcast_arrays(u[None], v[:, None]), -1).reshape(-1, 2); bo = np.minimum(.125 - uv[:, 1], .42 - np.abs(uv[:, 0]))
        de = P + nrm(np.c_[base[0] - P[:, 0], 0 * P[:, 0], base[2] - P[:, 2]]) * .008; s.pon(Tela(P, F, W, NEGRO, LONA, uv, bo, None, 1.1), Tela(de, F[:, ::-1], W, FORRO, SEDA, uv, bo, None, .0))
        s.pon(tubo_uv(np.concatenate([Q[:-1, 0], Q[-1], Q[:-1, -1][::-1]]), .0064, 8, False, (0, 0, 1), W, ORO, CORDON, trazo=.7))
        for k in (1, -1):       # insignias
            for j, e in enumerate((.86, .72)): i = int((n - 1) * (e if k > 0 else 1 - e)); c = Q[m // 2, i]; o = nrm((c - base) * [1, 0, 1]); h = np.arange(10) / 10 * TAU; q = np.cross([0, 1, 0], o); rr = np.where(np.arange(10) % 2, .0075, .018); E = np.array([c + o * .004 + (q * np.cos(t) + np.array([0, 1, 0]) * np.sin(t)) * r for t, r in zip(h, rr)]); s.pon(Tela(np.concatenate([E, [c + o * .013]]), np.array([[i, (i + 1) % 10, 10] for i in range(10)]), W, ORO, METAL, np.zeros((11, 2)), 9., None, .6))

    def hueco(s, P, N, F, n=28, d=.30):     # cuánto cielo ve cada punto: rayos contra la ropa y el cuerpo
        from mathutils.bvhtree import BVHTree; from mathutils import Vector as Ve
        V = s.V.copy(); T = BVHTree.FromPolygons(np.concatenate([P, V - normales(V, s.Fb) * .006]).tolist(), F.tolist() + (s.Fb + len(P)).tolist()); g = (1 + 5 ** .5) / 2; i = np.arange(n) + .5; q = 1 - i / n; D = np.stack([np.cos(TAU * i / g) * np.sqrt(1 - q * q), np.sin(TAU * i / g) * np.sqrt(1 - q * q), q], 1); u, ix, inv = np.unique(np.round(np.c_[P, N], 3), axis=0, return_index=True, return_inverse=True); A = np.zeros(len(u)); a = nrm(np.cross(N[ix], np.where(np.abs(N[ix][:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]]))); b = np.cross(N[ix], a); O = P[ix] + N[ix] * .004; ray = T.ray_cast
        for k in range(len(u)):
            h = 0.; o = Ve(O[k])
            for v in (D @ np.stack([a[k], b[k], N[ix[k]]])).tolist(): r = ray(o, v, d)[3]; h += 0 if r is None else 1 - r / d
            A[k] = 1 - h / n
        return A[inv.ravel()]
    def paquete(s):
        n = 0; o = {k: [] for k in 'PNFWztirgbu'}
        for p in s.L:
            if p.N is None: ix, G = une(p.P, p.F, 1e-5); p.N = np.zeros_like(p.P); _, inv = np.unique(np.round(p.P / 1e-5).astype(np.int64), axis=0, return_inverse=True); p.N = normales(p.P[ix], G)[inv.ravel()]; p.i[:] = .5
            for k, v in zip('PNFWztigbu', (p.P, p.N, p.F + n, p.W, p.z, p.t, p.i, p.g, p.b, p.uv)): o[k].append(v)
            o['r'].append(getattr(p, 'uv2', np.full(len(p.P), -.2))); n += len(p.P)
        o = {k: np.concatenate(v) for k, v in o.items()}; P, N, F, W = o['P'], o['N'], o['F'], o['W']; F = F[np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) > 1e-10]; a = s.hueco(P, N, F); jo = np.argsort(-W, 1)[:, :4]
        col = np.stack([o['z'] * 16, a * 255, o['i'] * 255, np.clip(o['t'], 0, 1.25) * 200], 1).clip(0, 255).round().astype(np.uint8)
        uv = np.round(o['u'] * 2000) / 2000; uv2 = np.round(np.c_[o['g'] + np.clip(o['b'], 0, .2) * 2, o['r'].clip(-.2, .2)], 3); m = dict(position=P + [0, .026, 0], normal=N, nq=127, uv=uv, uv2=uv2, color=col, joints=jo, weights=np.take_along_axis(W, jo, 1), index=F); B = s.B.copy(); B[:, 1, 3] += .026; write_pack(f'{ASSETS}/mati3d-ropa.pack', {'ropa': m}, dict(names=s.names, bind=B))

if __name__ == '__main__':
    tr = sys.argv[1]; s = Vestuario(np.load(f'{tr}/cuerpo.npy', allow_pickle=True).item(), tr); s.camiseta(); s.pantalon(); s.cinturones(); s.chanclas(); s.cuello(); s.paquete()
