#!/usr/bin/env python3
"""Luz cocida por vértice, con rayos (embree): cuánto cielo llega y cuánta luz de farolillos, las dos con rebotes. El color y la hora los pone el sombreador.
  python3 cuece.py terreno.npz pueblo.pkl SALIDA.npz [--rayos 128]"""
import sys, time, pickle, numpy as np
from multiprocessing import Pool
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
from malla import CAPAS
T0 = time.time(); RA = int(sys.argv[sys.argv.index('--rayos') + 1]) if '--rayos' in sys.argv else 128; te = np.load(sys.argv[1]); pu = pickle.load(open(sys.argv[2], 'rb'))
nom = sorted({k.split('|')[0] for k in te.files if k.split('|')[1] == '0'}); V = [te[f'{n}|0|V'] for n in nom] + [pu['V']]; N = [te[f'{n}|0|N'] for n in nom] + [pu['N']]; I = [te[f'{n}|0|I'] for n in nom] + [pu['I']]; o = np.cumsum([0] + [len(v) for v in V]); V = np.concatenate(V).astype(np.float32); N = np.concatenate(N).astype(np.float32); N[~(np.abs(np.linalg.norm(N, axis=1) - 1) < .1)] = [0, 1, 0]; I = np.concatenate([i + a for i, a in zip(I, o)]).astype(np.int32); nt = o[-2]
def adentro(V, N, I):
    """Las esquinas de un paño quedan tapadas por el poste de al lado y lo oscurecen entero: la luz se toma hacia el centro de sus triángulos."""
    k, c, n = I.ravel(), np.repeat(V[I].mean(1), 3, 0), len(V); d = np.stack([np.bincount(k, c[:, a], n) for a in range(3)], 1) / np.maximum(np.bincount(k, minlength=n), 1)[:, None] - V; l = np.linalg.norm(d, axis=1); llano = np.abs((d * N).sum(1)) < .004
    return (V + d * (np.minimum(.42, .4 / np.maximum(l, 1e-6)) * llano)[:, None]).astype(np.float32)
Q = V.copy(); Q[nt:] = adentro(V[nt:], N[nt:], I[I[:, 0] >= nt] - nt)
AL = dict(madera=.22, tabla=.26, bermellon=.22, yeso=.55, teja=.13, muro=.24, losa=.27, adoquin=.2, papel=.6, celosia=.2, bronce=.15, suelo=.12); A = np.full(len(V), .2, np.float32); A[nt:] = np.array([AL.get(k, .2) for k in CAPAS])[pu['c']] * pu['t']
LP = np.array([l[0] for l in pu['luces']], np.float32); LK = np.array([l[1] for l in pu['luces']], np.float32); LR = np.array([l[2] for l in pu['luces']], np.float32); ALC = 34.
G = {}
def ini(): G['s'] = rs.EmbreeScene(); G['m'] = TriangleMesh(G['s'], V, I)
def base(n): t = np.where(np.abs(n[:, 1:2]) > .9, [1., 0, 0], [0, 1., 0]); a = np.cross(t, n); a /= np.linalg.norm(a, axis=1, keepdims=True); return a, np.cross(n, a)
def tira(q):
    i0, i1 = q; r = np.random.default_rng(i0); P, n = Q[i0:i1], N[i0:i1]; k = len(P); a, b = base(n); u = (np.arange(RA)[None] + r.random((k, RA))) / RA; w = (np.arange(RA)[None] * .61803 + r.random((k, 1))) % 1 * 2 * np.pi; R = np.sqrt(u); d = a[:, None] * (R * np.cos(w))[..., None] + b[:, None] * (R * np.sin(w))[..., None] + n[:, None] * np.sqrt(1 - u)[..., None]; O = P + n * .03
    h = G['s'].run(np.repeat(O, RA, 0).astype(np.float32), d.reshape(-1, 3).astype(np.float32)).reshape(k, RA); y = d[..., 1]; ci = np.where(y > 0, .55 + .45 * np.clip(1 - y, 0, 1), .22 * np.clip(1 + y * 1.5, .3, 1)); cielo = np.where(h < 0, ci, 0).mean(1); id_ = np.where(h >= 0, I[np.maximum(h, 0), r.integers(0, 3, h.shape)], -1).astype(np.int32)
    lu = np.zeros(k, np.float32); c = P.mean(0); rad = np.linalg.norm(P - c, axis=1).max(); cer = np.where(np.linalg.norm(LP - c, axis=1) < ALC + rad)[0]      # farolillos cercanos, con sombra
    for j in cer:
        L = LP[j] + r.normal(0, .45, (k, 3)) * LR[j] - O; D = np.linalg.norm(L, axis=1); co = (L * n).sum(1) / (D + 1e-6); s = np.where((D < ALC) & (co > 0))[0]
        if not len(s): continue
        q2 = L[s]; t = G['s'].run((O[s] + q2 / D[s, None] * .04).astype(np.float32), (q2 / D[s, None]).astype(np.float32), query='DISTANCE') > D[s] - .12; lu[s] += np.where(t, LK[j] * co[s] / (D[s] ** 2 + LR[j] ** 2 + .15) * np.clip(1 - (D[s] / ALC) ** 2, 0, 1), 0)
    return cielo.astype(np.float32), lu, id_
def irradia(q):       # puntos sueltos en el aire: para árboles, dragón y partículas
    P = q; k = len(P); r = np.random.default_rng(int(abs(P[0, 1] * 100))); m = 48; d = r.normal(size=(k, m, 3)); d /= np.linalg.norm(d, axis=2, keepdims=True); h = G['s'].run(np.repeat(P, m, 0).astype(np.float32), d.reshape(-1, 3).astype(np.float32)).reshape(k, m); id_ = np.where(h >= 0, I[np.maximum(h, 0), 0], -1); ci = np.where((h < 0) & (d[..., 1] > -.1), 1., 0).mean(1) * 1.6; lu = np.zeros(k); c = P.mean(0); rad = np.linalg.norm(P - c, axis=1).max()
    for j in np.where(np.linalg.norm(LP - c, axis=1) < ALC + rad)[0]:
        L = LP[j] - P; D = np.linalg.norm(L, axis=1) + 1e-6; s = D < ALC; t = G['s'].run(P[s].astype(np.float32), (L[s] / D[s, None]).astype(np.float32), query='DISTANCE') > D[s] - .2; lu[s] += t * LK[j] * .5 / (D[s] ** 2 + .8) * np.clip(1 - (D[s] / ALC) ** 2, 0, 1)
    return ci.astype(np.float32), lu.astype(np.float32), id_.astype(np.int32)
if __name__ == '__main__':
    from sitio import CAJA_LUZ as C, N_LUZ as M
    # vecinos juntos: así cada tanda mira pocos farolillos
    nv = len(V); orden = np.lexsort((V[:, 0] // 12, V[:, 1] // 12, V[:, 2] // 12)); V[:], N[:], A[:], Q[:] = V[orden], N[orden], A[orden], Q[orden]; inv = np.empty(nv, np.int64); inv[orden] = np.arange(nv); I[:] = inv[I]
    g = np.stack(np.meshgrid(*[C[0][a] + (np.arange(M[a]) + .5) / M[a] * (C[1][a] - C[0][a]) for a in range(3)], indexing='ij'), -1).reshape(-1, 3)
    with Pool(4, ini) as p:
        R = p.map(tira, [(i, min(i + 3000, nv)) for i in range(0, nv, 3000)], chunksize=2); print(f'vértices {time.time() - T0:.0f} s', flush=True); K = p.map(irradia, [g[i:i + 1500] for i in range(0, len(g), 1500)], chunksize=2)
    ci, lu, ids = [np.concatenate([r[a] for r in R]) for a in range(3)]; E = np.stack([ci, lu], 1); B0 = E.copy(); W = ids >= 0; ids = np.maximum(ids, 0)
    def junta(ids, W, B): return np.concatenate([(B[ids[a:a + 60000]] * W[a:a + 60000, :, None]).mean(1) for a in range(0, len(ids), 60000)])
    for _ in range(3): E = B0 + 1.25 * junta(ids, W, E * A[:, None])
    kc, kl, kid = [np.concatenate([k[a] for k in K]) for a in range(3)]; G3 = np.stack([kc, kl], 1) + junta(np.maximum(kid, 0), kid >= 0, E * A[:, None]) ; G3 = G3.reshape(*M, 2)
    E = E[inv]; ed = np.concatenate([inv.argsort()[I][:, [0, 1]], inv.argsort()[I][:, [1, 2]], inv.argsort()[I][:, [2, 0]]]); NN = N[inv]; w = np.clip((NN[ed[:, 0]] * NN[ed[:, 1]]).sum(1), 0, 1) ** 4; k = np.ones(nv); s = E.astype(np.float64)      # quita grano
    for a, b in ((0, 1), (1, 0)):
        for c in (0, 1): s[:, c] += np.bincount(ed[:, a], E[ed[:, b], c] * w, nv)
        k += np.bincount(ed[:, a], w, nv)
    E = (s / k[:, None]).astype(np.float32); np.savez(sys.argv[3], E=E, o=o, nom=np.array(nom), G=G3.astype(np.float32)); print(f'{time.time() - T0:.0f} s; cielo', np.percentile(E[nt:, 0], [5, 50, 95]).round(3), 'farolillos', np.percentile(E[nt:, 1], [5, 50, 95, 99.5]).round(3))
