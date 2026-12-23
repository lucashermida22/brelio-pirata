#!/usr/bin/env python3
"""Lo que lleva Ana de scout (galletas/scout.js): mangas remangadas, cuello, pañoleta enrollada con su pasador, tirantes y la mochila de lona.
~/venv/bin/python animations/selecciones/tools/galletas_ropa.py [ropa|mochila|todo]  → assets/galletas.pack
La ropa se posa sobre el cuerpo en reposo de ana-persona.pack y hereda sus pesos. La mochila es tela simulada con bpy (presión, holgura y bultos dentro).
Metros, Y arriba. Color de vértice: R = pieza (de 40 en 40), G = dato suyo, A = oclusión. uv en metros sobre la tela."""
import os, sys, math, gzip, json, struct
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pack import write_pack
from ana_atrezo import ruido, suave, nz
AS = os.path.join(AQUI, '..', 'assets'); PI = math.pi; RNG = np.random.default_rng(7)
CAMISA, PANUELO, CUERO, BOTON, LONA, HEBILLA, ESTERILLA, CUERDA = (k * 25 for k in range(8))

def lee(f):
    b = gzip.open(f).read(); n = struct.unpack('<I', b[4:8])[0]; J = json.loads(b[8:8 + n]); return b, J, 8 + n
def cuerpo():
    b, J, o = lee(f'{AS}/ana-persona.pack'); m = J['meshes']['cuerpo']; n = m['n']; a = m['a']; f = lambda k, t, c: np.frombuffer(b, t, n * c, o + a[k]).reshape(-1, c)
    P = f('position', np.uint16, 4)[:, :3] / 65535 * np.array(m['s']) + m['lo']; I = np.frombuffer(b, np.uint16 if m['i'][2] == 2 else np.uint32, m['i'][1], o + m['i'][0]).reshape(-1, 3).astype(int)
    B = np.array(J['skel']['bind']).reshape(-1, 4, 4).transpose(0, 2, 1); k = f('color', np.uint8, 4)[:, 0]; I = I[k[I[:, 0]] < 150]      # sin los mechones sueltos
    return dict(P=P, I=I, j=f('joints', np.uint8, 4), w=f('weights', np.uint8, 4) / 255., names=J['skel']['names'], hueso=dict(zip(J['skel']['names'], B[:, :3, 3])))

class Malla:
    def __init__(s): s.P, s.U, s.C, s.I, s.n = [], [], [], [], 0
    def rejilla(s, P, uv, pieza, dato=0, aro=False):      # P: (filas, columnas, 3) · aro: cada fila es un anillo y la cara buena mira hacia fuera
        P = np.asarray(P, float); uv = np.broadcast_to(uv, P.shape[:2] + (2,)); f, c = P.shape[:2]
        if aro:
            q = P - P.mean(1, keepdims=True); k = np.cross(np.roll(P, -1, 1)[:-1, 1:-1] - P[:-1, 1:-1], P[1:, 1:-1] - P[:-1, 1:-1])
            if (k * q[:-1, 1:-1]).sum() < 0: P, uv = P[:, ::-1], uv[:, ::-1]; dato = np.asarray(dato).reshape(f, c)[:, ::-1].ravel() if np.size(dato) == f * c else dato
        g = (np.arange(f - 1)[:, None] * c + np.arange(c - 1)[None]).ravel(); I = np.stack([g, g + 1, g + c + 1, g, g + c + 1, g + c], 1).reshape(-1, 3); return s.mete(P.reshape(-1, 3), I, uv.reshape(-1, 2), pieza, dato)
    def mete(s, P, I, uv, pieza, dato=0):
        n = len(P); C = np.zeros((n, 4)); C[:, 0] = pieza; C[:, 1] = np.clip(dato, 0, 1) * 255 if np.ndim(dato) else dato * 255; C[:, 3] = 255; s.P.append(np.asarray(P, float)); s.U.append(np.asarray(uv, float)); s.C.append(C); s.I.append(np.asarray(I, int) + s.n); s.n += n; return s
    def todo(s): return np.concatenate(s.P), np.concatenate(s.U), np.concatenate(s.C), np.concatenate(s.I)
def normales(P, I, soldar=1e-5):
    F = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); _, w = np.unique(np.round(P / soldar).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); s = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(s, w[I[:, k]], F)
    return nz(s[w])
def bvh(P, I): return BVHTree.FromPolygons([Vector(p) for p in P], [tuple(map(int, t)) for t in I])
def oclusion(P, N, arboles, rayos=40, lejos=.16):
    d = nz(RNG.normal(size=(rayos, 3))); A = np.ones(len(P))
    for i, (p, n) in enumerate(zip(P, N)):
        q = d + n * 1.02; q = nz(q); o = Vector(p + n * .0035); k = 0.
        for v in q:
            h = min((a.ray_cast(o, Vector(v), lejos)[3] or lejos for a in arboles)); k += h / lejos
        A[i] = k / rayos
    return A
def curva(C, n):          # Catmull-Rom repartida por longitud
    C = np.asarray(C, float); Q = np.concatenate([[2 * C[0] - C[1]], C, [2 * C[-1] - C[-2]]]); L = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]; L.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    L = np.concatenate(L + [Q[-2][None]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; x = np.linspace(0, s[-1], n); return np.stack([np.interp(x, s, L[:, k]) for k in range(3)], 1)
def marcos(L, N): T = nz(np.gradient(L, axis=0)); B = nz(np.cross(T, N)); return T, nz(np.cross(B, T)), B

# ── ropa ──
def ropa():
    K = cuerpo(); Q = bvh(K['P'], K['I']); H = K['hueso']; M = Malla()
    def posa(p, off):          # deja el punto a `off` de la piel, por fuera
        c, n, _, _ = Q.find_nearest(Vector(p)); c, n = np.array(c), np.array(n); return c + n * off, n
    def tiende(L, off):
        r = [posa(p, o) for p, o in zip(L, np.broadcast_to(off, len(L)))]; P = np.array([a for a, _ in r]); N = np.array([b for _, b in r]); k = np.array([1, 4, 6, 4, 1]) / 16.
        for _ in range(3): P[2:-2] = sum(k[j] * P[j:len(P) - 4 + j] for j in range(5)); N[2:-2] = sum(k[j] * N[j:len(N) - 4 + j] for j in range(5))
        return P, nz(N)
    # mangas hasta encima del codo, con dos vueltas de remangado
    for l, s in (('L', 1), ('R', -1)):
        A, Z = H[l + ' UpperArm'], H[l + ' Forearm']; eje = nz(Z - A); X = nz(np.cross(eje, [0, 0, 1.])); Y = nz(np.cross(X, eje)); largo = np.linalg.norm(Z - A)
        t = np.r_[np.linspace(.10, .78, 26), .80, .80, .785, .70, .665, .655, .665, .72, .775, .79, .775]; ext = np.r_[np.linspace(0, .002, 26), .001, .004, .0065, .0072, .0074, .010, .0126, .0130, .0126, .0098, .0040]; a = np.linspace(0, 2 * PI, 41); R = np.zeros((len(t), 41))
        for i, u in enumerate(t):
            c = A + eje * u * largo
            for j, w in enumerate(a):
                d = X * math.cos(w) + Y * math.sin(w); h = Q.ray_cast(Vector(c + d * .20), Vector(-d), .20); r = .20 - h[3] if h[0] is not None else .05; R[i, j] = min(r, .066)
        R[:, -1] = R[:, 0]; holg = .003 + .011 * suave(.14, .42, t)[:, None]; aa, tt = np.meshgrid(a, t); fold = .0035 * np.sin(tt * 34 + 2.2 * np.sin(aa + s)) * suave(.2, .4, tt) * suave(.80, .6, tt) + .003 * np.sin(aa * 3 + tt * 9) * suave(.2, .5, tt)
        W = A[None, None] + eje * (tt * largo)[..., None] + (X * np.cos(aa)[..., None] + Y * np.sin(aa)[..., None]) * (R + holg + ext[:, None] + fold)[..., None]
        M.rejilla(W, np.stack([aa * .05, tt * largo], -1), CAMISA, .35 if s > 0 else .7, True)
    # cuello de camisa: dos hojas que salen del cierre y dan la vuelta por la nuca
    for s in (1, -1):
        C = curva([[0, 1.492, -.115], [.040, 1.490, -.105], [.066, 1.478, -.070], [.066, 1.456, -.028], [.044, 1.430, .012], [.014, 1.405, .034]], 44); C[:, 0] *= s; P, N = tiende(C, .004); T_, N, B_ = marcos(P, N); B_ *= np.sign(B_[:, 1].mean()); u = np.linspace(0, 1, 44)
        fil = []
        for v in np.linspace(0, 1, 12):
            if v < .3: q = P + B_ * (.017 * v / .3) + N * .001
            else:
                w = (v - .3) / .7; an = .034 + .026 * suave(.62, 1, u); base = P + np.stack([nz(P * [1, 0, 1] - [0, 0, -.06])[:, 0], np.zeros(44), nz(P * [1, 0, 1] - [0, 0, -.06])[:, 2]], 1) * (.012 + an * w * .80)[:, None]; base[:, 1] += .017 - (an * w * .72) - .010 * suave(0, .3, w)
                base[:, 0] += s * .012 * w * suave(.7, 1, u); q = np.array([posa(b, .010)[0] if (Vector(b) - Q.find_nearest(Vector(b))[0]).length < .010 or Q.find_nearest(Vector(b))[1].dot(Vector(b) - Q.find_nearest(Vector(b))[0]) < 0 else b for b in base])
            fil.append(q)
        W = np.array(fil); W = W if s < 0 else W[:, ::-1]; uu, vv = np.meshgrid(u if s < 0 else u[::-1], np.linspace(0, 1, 12)); M.rejilla(W, np.stack([uu * .3, vv * .06], -1), CAMISA, np.full(W.shape[:2], .12).ravel())
    # pañoleta: triángulo enrollado por su lado largo. El rollo baja por delante hasta el pasador
    n = 72; med = [[0, 1.500, -.125], [.045, 1.497, -.112], [.080, 1.476, -.068], [.082, 1.446, -.012], [.064, 1.402, .040], [.036, 1.350, .082], [.010, 1.306, .104]]
    L = curva([[-x, y, z] for x, y, z in med[:0:-1]] + med, n * 2 - 1); P, N = tiende(L, .021); T_, N, B_ = marcos(P, N); m = 25; a = np.linspace(0, 2 * PI, m); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; mit = np.abs(np.linspace(-1, 1, len(P)))
    aa, ss = np.meshgrid(a, s); giro = aa + ss * 26 * np.sign(np.linspace(-1, 1, len(P)))[:, None]; g = .0165 * (1 - .22 * mit ** 3)[:, None] * (1 + .10 * np.sin(giro * 3) + .05 * np.sin(giro * 5 + 1)) ; W = P[:, None] + N[:, None] * (np.sin(aa) * g * .92)[..., None] + B_[:, None] * (np.cos(aa) * g * 1.12)[..., None]
    M.rejilla(W, np.stack([giro / (2 * PI) * .10, ss], -1), PANUELO, (np.clip(1 - np.sin(giro * 3), 0, 1) * .5).ravel(), True)
    # pico de la espalda, pegado a la camisa y debajo del rollo
    f, c = 26, 41; vv, uu = np.meshgrid(np.linspace(0, 1, f), np.linspace(-1, 1, c), indexing='ij'); an = .175 * (1 - vv) + .004; X_ = uu * an; G_ = np.stack([X_, 1.498 - .20 * vv - .30 * np.abs(X_) ** 1.5, np.full_like(X_, -.20)], -1).reshape(-1, 3)
    q = np.array([posa([x, y, z], .007 + .004 * math.sin(x * 60 + y * 25))[0] for x, y, z in G_]).reshape(f, c, 3); q[..., 1] = G_.reshape(f, c, 3)[..., 1] * .6 + q[..., 1] * .4
    M.rejilla(q[:, ::-1], np.stack([(1 - np.abs(uu[:, ::-1])) * (1 - vv) * .12 + .0, vv * .2], -1), PANUELO, 1.)
    # pasador de cuero trenzado y las dos puntas
    c0 = P[-1] * [0, 1, 1] + N[-1] * .002 + [0, .000, 0]; R1 = 15; y = np.linspace(.019, -.019, R1); ay = np.linspace(0, 2 * PI, 33); aa, yy = np.meshgrid(ay, y); r = .0225 + .0022 * np.cos(yy / .019 * PI / 2) + .0018 * np.sin(aa * 4 + np.sign(yy) * yy * 90) ; r[0] = r[-1] = .017
    M.rejilla(np.stack([c0[0] + np.sin(aa) * r * 1.1, c0[1] + yy, c0[2] + np.cos(aa) * r * .86], -1), np.stack([aa * .02, yy], -1), CUERO, 0., True)
    for s in (-1, 1):
        f, c = 34, 17; vv, uu = np.meshgrid(np.linspace(0, 1, f), np.linspace(-1, 1, c), indexing='ij'); an = .010 + .050 * suave(0, .55, vv) * (1 - suave(.60, 1.02, vv) * .97); x = s * (.010 + .030 * vv + .012 * vv * vv) + uu * an * .62; yy = c0[1] - .010 - vv * .205 - .012 * uu * s * vv
        z0 = np.array([[posa([xx, y_, .22], 0)[0][2] for xx, y_ in zip(fx, fy)] for fx, fy in zip(x, yy)]); z = np.maximum(z0, c0[2] - .060 * vv - .012) + .010 + .012 * (1 - vv) + .0085 * np.cos(uu * 4.6 + s * .8) * suave(0, .3, vv) * (1 - .4 * vv) + (.004 if s > 0 else 0)
        M.rejilla(np.stack([x, yy, z], -1)[::-1], np.stack([(1 - np.abs(uu)) * an * .9, vv * .2], -1)[::-1], PANUELO, 1.)
    # tapeta de la camisa con sus botones
    for y in np.linspace(1.245, .985, 5):
        p, nn = posa([0, y, .25], .0055); X = nz(np.cross([0, 1, 0], nn)); Y = np.cross(nn, X); a = np.linspace(0, 2 * PI, 19); rr = np.array([.0001, .0040, .0044, .0056, .0060]); hh = np.array([.0006, .0006, .0016, .0014, -.001]); aa, ii = np.meshgrid(a, np.arange(5)); W = p + (X * np.cos(aa)[..., None] + Y * np.sin(aa)[..., None]) * rr[ii][..., None] + nn * hh[ii][..., None]; M.rejilla(W, np.stack([np.cos(aa) * rr[ii], np.sin(aa) * rr[ii]], -1), BOTON, 0.)
    # tirantes de la mochila: del hombro a la axila, por delante
    for s in (1, -1):
        L = curva([[.070, 1.38, -.190], [.080, 1.455, -.130], [.090, 1.478, -.070], [.100, 1.440, .000], [.112, 1.360, .050], [.128, 1.260, .055], [.150, 1.170, .000], [.150, 1.110, -.080], [.120, 1.08, -.175]], 60); L[:, 0] *= s; P, N = tiende(L, .016); P[0] = L[0]; T_, N, B_ = marcos(P, N); an = .029 - .012 * suave(.55, .62, np.linspace(0, 1, 60)); gr = .0065 - .0045 * suave(.55, .62, np.linspace(0, 1, 60)); a = np.linspace(0, 2 * PI, 21); aa, ii = np.meshgrid(a, np.arange(60)); e = 2 / 3.6; cx = np.sign(np.cos(aa)) * np.abs(np.cos(aa)) ** e; cy = np.sign(np.sin(aa)) * np.abs(np.sin(aa)) ** e
        W = P[:, None] + B_[:, None] * (cx * an[:, None])[..., None] + N[:, None] * (cy * gr[:, None])[..., None]; so = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; M.rejilla(W, np.stack([cx * an[:, None], so[ii]], -1), LONA, np.where(so[ii] / so[-1] < .58, .5, .8).ravel(), True)
    P, U, C, I = M.todo(); N = normales(P, I)
    from scipy.spatial import cKDTree
    d, ix = cKDTree(K['P'][np.unique(K['I'])]).query(P, k=6); ix = np.unique(K['I'])[ix]; nb = len(K['names']); W = np.zeros((len(P), nb)); peso = 1 / (d + .004) ** 2
    for a in range(6):
        for b in range(4): np.add.at(W, (np.arange(len(P)), K['j'][ix[:, a], b]), peso[:, a] * K['w'][ix[:, a], b])
    # nada de lo que cuelga del pecho sigue a los dedos ni a la cabeza
    e2 = K['names'].index('Spine2'); W[:, e2] += W[:, K['names'].index('Head')]; W[:, K['names'].index('Head')] = 0; esp = (C[:, 0] == PANUELO) | (C[:, 0] == CUERO); cl = [K['names'].index(f'{s} {b}') for s in 'LR' for b in ('UpperArm', 'Forearm', 'Hand')]; W[np.ix_(esp, [e2])] += W[np.ix_(esp, cl)].sum(1, keepdims=True); W[np.ix_(esp, cl)] = 0
    W /= W.sum(1, keepdims=True); j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1)
    C[:, 3] = 255 * oclusion(P, N, [Q, bvh(P, I)], 32, .10); return dict(position=P, normal=N, uv=U, color=C, joints=j, weights=w, index=I.ravel()), K['names']

if __name__ == '__main__':
    q = sys.argv[1] if len(sys.argv) > 1 else 'todo'; f = f'{AS}/galletas.pack'; T = '/tmp/galletas'; os.makedirs(T, exist_ok=True)
    if q in ('ropa', 'todo'): r, _ = ropa(); np.savez(f'{T}/ropa.npz', **r)
    if q in ('mochila', 'todo'):
        from galletas_mochila import mochila
        np.savez(f'{T}/mochila.npz', **mochila())
    D = {n: dict(np.load(f'{T}/{n}.npz')) for n in ('ropa', 'mochila')}; write_pack(f, D, extras=dict(lata=round(float(D['mochila'].pop('lata')), 4)))
