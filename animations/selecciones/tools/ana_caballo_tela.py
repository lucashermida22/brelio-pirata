"""Caballo de Jaime I, paso 2: gualdrapa. Dos paños de tela simulados sobre el caballo en movimiento con el simulador de ana_jinete_tela.py:
el de atrás cubre la grupa desde la silla y el de delante rodea el pecho. Cada uno se resume en una superficie B-spline (puntos de control).
  python ana_caballo_tela.py <carpeta de trabajo> quieto|galope|encabritado
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ana_caballo as C
from ana_jinete_tela import Tela, corre, normales
from scipy.spatial import cKDTree
SUELO, BAJO = .032, .60                                       # separación de la piel y altura del borde

def cuadro(nu, nv):
    i = np.arange(nu * nv).reshape(nv, nu); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); a = q[::2]; b = q[1::2]
    return np.concatenate([a[:, [0, 1, 2]], a[:, [0, 2, 3]], b[:, [0, 1, 3]], b[:, [1, 2, 3]]])

class Cuerpo:
    """obstáculo: la malla del caballo sin crines ni cabeza"""
    def __init__(s, X):
        d = np.load(X + '/caballo.npz'); s.d = {k: d[k] for k in d.files}; P, F = s.d['P'], s.d['F']; c = P[F].mean(1); s.P, s.k, s.w = P, s.d['k'], s.d['w']
        eje_ = np.minimum(C.dseg(c, C.J['cuello0'], C.J['cuello1']), C.dseg(c, C.J['cuello1'], C.J['nuca'])); s.F = F[~(((c[:, 1] > 2.12) & (c[:, 2] < .06)) | (c[:, 1] > 2.75))]
    def piel(s, M): return C.piel(s.P, s.k, s.w, M[:len(C.N)])
    def obst(s, M):
        P = s.piel(M); a, b, c = P[s.F[:, 0]], P[s.F[:, 1]], P[s.F[:, 2]]; n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); q = (a + b + c) / 3; return q, n, np.full(len(q), SUELO), np.full(len(q), .45)
    def pega(s, x, M):                                        # puntos que siguen al cuerpo: pesos de los vértices más cercanos
        P = s.piel(M); d, i = cKDTree(P).query(x, k=8); q = 1 / (d + .01) ** 2; q /= q.sum(1, keepdims=True); W = np.zeros((len(x), len(C.N)))
        for j in range(8):
            for m in range(4): np.add.at(W, (np.arange(len(x)), s.k[i[:, j], m]), q[:, j] * s.w[i[:, j], m])
        inv = np.linalg.inv(C.REPOSO); S = M[:len(C.N)] @ inv; A = np.einsum('vb,bij->vij', W, S); r = np.einsum('vij,vj->vi', np.linalg.inv(A[:, :3, :3]), x - A[:, :3, 3])
        def f(M2): A = np.einsum('vb,bij->vij', W, M2[:len(C.N)] @ inv); return np.einsum('vij,vj->vi', A[:, :3, :3], r) + A[:, :3, 3]
        return f

def lomo(P, z, x=.0): m = (abs(P[:, 2] - z) < .05) & (abs(P[:, 0] - x) < .07); return P[m, 1].max()

NU1, NV1, NU2, NV2 = 45, 34, 61, 27
def trasera(Q, zs):
    """paño de la grupa: a de lado a lado, b de la silla hacia atrás. Devuelve sitio inicial, patrón plano y coordenadas (perímetro, distancia al lomo)"""
    zd = Q[(Q[:, 1] > 1.35) & (abs(Q[:, 0]) < .1), 2].min() + .10; R = 1.27; L = zs - zd; a = np.linspace(-1, 1, NU1); nb = 14; b = np.concatenate([np.linspace(0, 1, nb)[:-1], 1 + np.linspace(0, 1, NV1 - nb + 1)]); A, B = np.meshgrid(a, b); c = np.clip(B - 1, 0, 1)
    x = A * np.sqrt(1 - c ** 2 / 2) * R; z = np.where(B < 1, zs - B * L, zd - c * np.sqrt(1 - A ** 2 / 2) * R); th = np.arctan2(np.maximum(zd - z, 0), np.maximum(abs(x), 1e-6)); per = np.where(B < 1, B * L, L + th * R) ; dist = np.where(B < 1, abs(x), np.hypot(x, zd - z))
    # al caer se curva sobre el lomo: arranca doblado para que no tarde
    top = np.array([lomo(Q, max(q, zd)) for q in z.ravel()]).reshape(z.shape) + .05; r = .30; s = np.where(dist < r, dist, r + 0); ang = np.clip((dist - .12) / .45, 0, 1.25); hor = np.where(dist < .12, dist, .12 + .43 * np.sin(np.minimum(ang, np.pi / 2))); ver = np.where(dist < .12, 0, .36 * (1 - np.cos(np.minimum(ang, np.pi / 2)))) + np.maximum(dist - .12 - .45 * 1.25, 0) * .92; hor = hor + np.maximum(dist - .69, 0) * .30
    k = hor / np.maximum(dist, 1e-6); X = np.stack([x * k, top - ver, np.where(B < 1, z, zd + (z - zd) * k)], -1); pat = np.stack([x, z], -1); return X.reshape(-1, 3), pat.reshape(-1, 2), np.stack([np.where(x < 0, -per, per), dist], -1).reshape(-1, 2), (L + np.pi / 2 * R)
def delantera(Q, zs):
    """paño del pecho: rodea la base del cuello; psi de -1 (borde de la silla por la derecha) a 1 (por la izquierda), v del cuello al borde"""
    ps = np.linspace(-1, 1, NU2); v = np.linspace(0, 1, NV2); yl = lomo(Q, zs); pecho = Q[(Q[:, 1] > 1.1) & (Q[:, 1] < 1.7) & (abs(Q[:, 0]) < .1), 2].max(); zc = zs + .02
    # aro de arriba: de la cruz, alrededor del cuello, al pecho
    c0 = (Q[(abs(Q[:, 2] - zs - .30) < .05) & (abs(Q[:, 0]) < .08), 1]).max(); a = ps * np.pi; T = np.stack([.205 * np.sin(a) * (1 + .0 * a), np.interp(abs(ps), [0, .35, .7, 1], [yl - .16, yl - .02, yl + .10, yl + .05]), np.interp(abs(ps), [0, .25, .5, .8, 1], [pecho - .02, pecho - .07, pecho - .24, zs + .12, zs + .01])], 1)
    H = np.stack([np.sign(ps) * np.interp(abs(ps), [0, .12, .30, .5, 1], [0, .24, .52, .60, .60]), np.full(NU2, BAJO), np.interp(abs(ps), [0, .12, .30, .5, 1], [pecho + .30, pecho + .27, pecho + .02, pecho - .28, zs - .02])], 1)
    X = np.zeros((NV2, NU2, 3))
    for j, q in enumerate(v): h = np.clip(q / .42, 0, 1) ** .75; X[j, :, 0] = T[:, 0] + (H[:, 0] - T[:, 0]) * h; X[j, :, 2] = T[:, 2] + (H[:, 2] - T[:, 2]) * h; y0 = T[:, 1] - .30 * h; X[j, :, 1] = y0 + (H[:, 1] - y0) * np.clip((q - .28) / .72, 0, 1)
    P = X.reshape(-1, 3); per = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(H, axis=0), axis=1))]); per -= per[NU2 // 2]; U = np.stack([np.tile(per, (NV2, 1)), np.tile(np.linspace(0, 1.25, NV2)[:, None], (1, NU2))], -1); return P, P.copy(), U.reshape(-1, 2), per[-1]

def interp(A, f):                                             # clips a 60 por segundo
    f = np.clip(f, 0, len(A) - 1); i = int(f); j = min(i + 1, len(A) - 1); return A[i] * (1 - (f - i)) + A[j] * (f - i)

def simula(X, nombre):
    B = Cuerpo(X); d = B.d; pie = d['quieto'][0]; Q = B.piel(pie); zs = d['quieto'][0][-1][2, 3]; print('silla z', zs, 'lomo', lomo(Q, zs))
    f1 = f2 = None; ini = os.path.join(X, 'tela-pie.npz')
    P1, p1, u1, l1 = trasera(Q, zs - .27); P2, p2, u2, l2 = delantera(Q, zs + .20); T1, T2 = cuadro(NU1, NV1), cuadro(NU2, NV2)
    t1 = Tela(P1, T1, p1, bend=.06, dens=.45); t2 = Tela(P2, T2, p2, bend=.06, dens=.45); i1 = np.arange(NU1 * 2)[np.tile(abs(np.linspace(-1, 1, NU1)) < .34, 2)]; psi = abs(np.linspace(-1, 1, NU2)); i2 = np.concatenate([np.arange(NU2), NU2 + np.arange(NU2)[psi > .93]])
    # lo sujeto va pegado a la piel
    q, n, _, _ = B.obst(pie); kd = cKDTree(q)
    for t, i in ((t1, i1), (t2, i2)): _, j = kd.query(t.x[i]); h = ((t.x[i] - q[j]) * n[j]).sum(1, keepdims=True); t.x[i] += (SUELO - h) * n[j] * (h < .12); t.pin(i)
    f1, f2 = B.pega(t1.x[i1], pie), B.pega(t2.x[i2], pie); suave = C.suave
    if os.path.exists(ini): e = np.load(ini); t1.x, t1.v, t2.x, t2.v = e['a'].copy(), e['av'].copy(), e['b'].copy(), e['bv'].copy()
    calma = lambda f: (np.array([0, -9.81, 0]), np.array([0, 0, -.5]), (.3, .15, .2, (f / 120) % 1))
    def pasa(frames, M, env, graba, **k):
        r = [corre(t, lambda f: B.obst(M(f)), frames, env, pinf=lambda f, g=g: g(M(f)), graba=graba, log=nombre + ' ' + l, **k) for t, g, l in ((t1, f1, 'grupa'), (t2, f2, 'pecho'))]; return r
    if not os.path.exists(ini): pasa(150, lambda f: pie, calma, 149, damp=.985); np.savez(ini, a=t1.x, av=t1.v * 0, b=t2.x, bv=t2.v * 0)
    if nombre == 'quieto':
        A = d['quieto']; env = lambda f: (np.array([0, -9.81, 0]), np.array([.5 + .5 * np.sin(2 * np.pi * f / 180), .1, -1.6 - .7 * np.sin(2 * np.pi * f / 180 + 1)]), (.5, .6, .4, (f / 90) % 1)); a, b = pasa(420, lambda f: interp(np.concatenate([A, A[:1]]), (f / 2) % 90), env, 60)
    elif nombre == 'galope':
        G = d['galope']; M = lambda f: (lambda g: pie * (1 - suave(0, 40, f)) + g * suave(0, 40, f))(G[f % 30]); env = lambda f: (np.array([0, -9.81, 0]), np.array([0, .25, -7.2 * suave(0, 50, f)]), (.28, 1.3, 1.1, (f / 30) % 1)); a, b = pasa(240, M, env, 120)
    else:
        A = d['encabritado']; M = lambda f: interp(A, max(0, f - 20) / 2); env = lambda f: (np.array([0, -9.81, 0]), np.array([.7, .1, -2.2]), (.4, .8, .6, (f / 80) % 1)); a, b = pasa(214, M, env, 20)
    np.savez_compressed(os.path.join(X, f'tela-{nombre}.npz'), a=a.astype(np.float32), b=b.astype(np.float32), T1=T1, T2=T2, u1=u1, u2=u2, p1=p1, l=np.array([l1, l2]))

if __name__ == '__main__':
    for n in sys.argv[2:]: simula(sys.argv[1], n)
