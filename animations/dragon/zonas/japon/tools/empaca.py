#!/usr/bin/env python3
"""Junta terreno, pueblo, árboles y luz en japon.pack (comprimido).   python3 empaca.py terreno.npz pueblo.pkl arboles.pkl luz.npz SALIDA
Vértice de 20 bytes: posición 3x16, capa 16; normal octaédrica 2x16; foto 2x16 (0 a 32); cielo, farolillos, tono, luz propia. Hoja: además tamaño y cuánto se mece."""
import sys, json, gzip, pickle, numpy as np
from malla import Malla, CAPAS
from sitio import *
te = np.load(sys.argv[1]); pu = pickle.load(open(sys.argv[2], 'rb')); ar = pickle.load(open(sys.argv[3], 'rb')); lu = np.load(sys.argv[4]); J = {}; D = []
LC, LF = 1.6, 6.
def mete(nombre, a, paso=1):
    """Columnas con diferencias, byte alto y bajo aparte: comprime mucho mejor."""
    a = np.ascontiguousarray(a); f = a.reshape(len(a), -1); q = np.diff(f, axis=0, prepend=f[:1] * 0).T.ravel() if paso else f.T.ravel(); b = q.view(np.uint8).reshape(-1, a.dtype.itemsize).T.tobytes(); J[nombre] = dict(o=sum(map(len, D)), n=len(a), c=f.shape[1], t=a.dtype.str[1:], d=paso); D.append(b)
def oct_(N): N = N / (np.abs(N).sum(1, keepdims=True) + 1e-9); s = np.where(N >= 0, 1, -1); return np.round(np.clip(np.where(N[:, 1:2] >= 0, N[:, [0, 2]], (1 - np.abs(N[:, [2, 0]])) * s[:, [0, 2]]), -1, 1) * 32767).astype(np.int16)
u8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)
def vertices(V, N, U, c, L, lo, s): p = np.round((V - lo) / s * 65535).astype(np.uint16); return np.concatenate([p, np.asarray(c)[:, None].astype(np.uint16), oct_(N).view(np.uint16), np.round(np.clip(U / 32, 0, 1) * 65535).astype(np.uint16), L.astype(np.uint8).copy().view(np.uint16)], 1)
def orden(I):      # caché de vértices: con meshopt si está
    try: import meshoptimizer as mo; q = np.empty_like(I.ravel(), np.uint32); mo.optimize_vertex_cache(q, I.ravel().astype(np.uint32)); return q.reshape(-1, 3)
    except Exception: return I
def trocea(V, I, lado):
    c = V[I].mean(1); k = np.floor(c / lado).astype(np.int64); k -= k.min(0); m = k.max(0) + 1; k = k[:, 0] + m[0] * (k[:, 1] + m[1] * k[:, 2]); o = np.argsort(k, kind='stable'); I = I[o]; k = k[o]; b = np.r_[0, np.where(np.diff(k))[0] + 1, len(k)]; r = [dict(i=int(a * 3), n=int((e - a) * 3), lo=V[I[a:e]].min((0, 1)).round(2).tolist(), hi=V[I[a:e]].max((0, 1)).round(2).tolist()) for a, e in zip(b[:-1], b[1:])]; return I, r
def renum(I, *A): u, inv = np.unique(I.ravel(), return_index=True)[0:2]; o = u[np.argsort(inv)]; m = np.empty(I.max() + 1, np.int64); m[o] = np.arange(len(o)); return (m[I].astype(np.uint32),) + tuple(a[o] for a in A)

o = lu['o']; E = lu['E']; nom = list(lu['nom']); u01 = lambda e: np.stack([np.sqrt(np.clip(e[:, 0] / LC, 0, 1)), np.sqrt(np.clip(e[:, 1] / LF, 0, 1))], 1)
# construido
V, N, U, I, c = pu['V'], pu['N'], pu['U'].copy(), pu['I'], pu['c']
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
_, k = connected_components(coo_matrix((np.ones(len(I) * 2, np.int8), (I[:, [0, 1]].ravel(), I[:, [1, 2]].ravel())), (len(V),) * 2), False); mn = np.full((k.max() + 1, 2), 1e9); np.minimum.at(mn, k, U); U -= np.floor(mn)[k]; print('foto máx', U.max().round(1)); L = np.stack([*u01(E[o[-2]:]).T, pu['t'] / 1.25, pu['e']], 1)
I, ch = trocea(V, I, 22.); I, V, N, U, c, L = renum(I, V, N, U, c, u8(L)); lo, s = V.min(0) - .01, np.ptp(V, 0) + .02; mete('pv', vertices(V, N, U, c, L, lo, s)); mete('pi', I.reshape(-1, 1)); J['pueblo'] = dict(lo=lo.tolist(), s=s.tolist(), trozos=ch)
# terreno: picos enteros, macizo a trozos
VV, NN, LL, II, ch, n0, i0 = [], [], [], [], [], 0, 0
for q, a in enumerate(nom):
    V, N, I = te[f'{a}|0|V'], te[f'{a}|0|N'], te[f'{a}|0|I']; e = u01(E[o[q]:o[q + 1]]); I, t = trocea(V, I, 60. if a == 'macizo' else 1e5); I, V, N, e = renum(I, V, N, e); VV.append(V); NN.append(N); LL.append(np.concatenate([e, np.full((len(V), 1), float(a.startswith('lejos'))), e[:, :1] * 0], 1)); II.append(I + n0); ch += [dict(r, i=r['i'] + i0, lejos=a.startswith('lejos')) for r in t]; n0 += len(V); i0 += I.size
V, N, L, I = map(np.concatenate, (VV, NN, LL, II)); lo, s = V.min(0) - .1, np.ptp(V, 0) + .2; mete('tv', vertices(V, N, V[:, :2] * 0, np.full(len(V), 15), u8(L), lo, s)); mete('ti', I.astype(np.uint32).reshape(-1, 1)); J['terreno'] = dict(lo=lo.tolist(), s=s.tolist(), trozos=ch)
# árboles: madera y hojas de cada modelo
VV, II, HV, HI, mod, a0, b0, c0, d0 = [], [], [], [], {}, 0, 0, 0, 0; lo, s = np.array([-8., -1., -8.]), np.array([16., 16., 16.])
for a, m in ar.items():
    VV.append(vertices(np.clip(m['V'], lo, lo + s), m['N'], m['U'] % 8 if m['U'].max() > 32 else np.clip(m['U'], 0, 31), m['c'], np.tile([128, 0, 204, 0], (len(m['V']), 1)), lo, s)); II.append(m['I'] + a0); HV.append(vertices(np.clip(m['hV'], lo, lo + s), m['hN'], m['hU'] * 16, np.zeros(len(m['hV'])), u8(m['hK']), lo, s)); HI.append(m['hI'] + c0); mod[a] = dict(i=b0, n=m['I'].size, hi=d0, hn=m['hI'].size, r=float(np.abs(m['hV']).max())); a0 += len(m['V']); b0 += m['I'].size; c0 += len(m['hV']); d0 += m['hI'].size
mete('av', np.concatenate(VV)); mete('ai', np.concatenate(II).astype(np.uint32).reshape(-1, 1)); mete('hv', np.concatenate(HV)); mete('hi', np.concatenate(HI).astype(np.uint32).reshape(-1, 1)); J['arbol'] = dict(lo=lo.tolist(), s=s.tolist(), modelos=mod)
r = np.random.default_rng(21); P = []
def planta(q, x, y, z, e=1.): P.append((q, x, y, z, r.uniform(0, 6.28), e * r.uniform(.88, 1.14)))
for k in range(NT):
    z0 = Z0 - k * FONDO; y0 = 61.4 + k * SUBE
    for g in (-1, 1):
        for q, que in {(0, -1): ((.62, 'cerezo1'),), (0, 1): ((.40, 'cerezo0'),), (1, -1): ((.5, 'arce0'),), (1, 1): ((.25, 'pino2'), (.85, 'cerezo2')), (2, -1): ((.3, 'cerezo0'),), (3, 1): ((.55, 'cerezo1'),), (3, -1): ((.8, 'pino2'),), (4, -1): ((.45, 'cerezo2'),), (4, 1): ((.9, 'arce0'),), (5, 1): ((.4, 'cerezo0'),), (6, -1): ((.3, 'cerezo1'),), (7, 1): ((.5, 'cerezo2'),), (7, -1): ((.7, 'pino0'),)}.get((k, g), ()): planta(que, g * (12.2 + r.uniform(-.7, .9)), y0 + .3 + q * SUBE, z0 - q * 9.5, .62 if que[0] == 'p' else r.uniform(.8, 1.12))
        for _ in range(20 if k < 2 else 11): q = r.random(); planta(r.choice(['mata0', 'mata1', 'mata2'], p=[.46, .44, .10]) if k < 2 else r.choice(['mata3', 'mata2'], p=[.88, .12]), g * r.uniform(9.1, 14.7), y0 + .16 + q * SUBE, z0 - q * 9.5, r.uniform(.7, 1.35))      # el arriate, lleno
        planta(r.choice(['pino0', 'pino2', 'arce0', 'cerezo2'], p=[.4, .2, .15, .25]), g * r.uniform(26, 28), y0 + SUBE, z0 - r.uniform(2, 10), .9); planta(r.choice(['bambu0', 'pino1', 'arce1', 'cerezo1']), g * 38.4, y0 + SUBE, z0 - 11, 1.)
for x, y, z, q in ((-14, 61.4, -541.5 + 6, 'cerezo1'), (15, 61.4, -513, 'cerezo0'), (-14.5, 61.4, -508, 'pino0'), (13, 61.4, -500, 'pino2'), (-17, 120, -646, 'pino1'), (17.5, 120, -646, 'cerezo1'), (-25, 120, -650, 'cerezo0'), (24, 120, -653, 'pino0')): planta(q, x, y, z)
for _ in range(26): g = r.choice([-1, 1]); planta(r.choice(['mata0', 'mata1', 'mata2'], p=[.5, .4, .1]), g * r.uniform(9.4, 15.), 61.42, r.uniform(-539.3, -537.6), r.uniform(.6, 1.1))
tx, tz, tr, _ = TERMAL      # verde alrededor de la poza termal
for g, k, q, e in ((3.5, 1.5, 'mata0', 1.), (4.1, 1.8, 'mata1', 1.1), (4.9, 1.6, 'mata1', .9), (5.6, 1.7, 'mata0', 1.1), (.1, 1.5, 'mata1', .9), (2.9, 1.5, 'mata0', .8), (3.9, 2.6, 'mata1', 1.2), (5.2, 2.7, 'mata0', 1.)): planta(q, tx + np.cos(g) * (tr + k), 61.42, tz + np.sin(g) * (tr + k), e)
planta('arce1', tx + 6.6, 61.4, tz - 5.2, .8); planta('cerezo2', tx - 7.4, 61.4, tz - 3.6, .85)
J['termal'] = dict(x=tx, z=tz, r=tr + .5, y=TERMAL[3])
q = 'macizo'; V, I, N = te[f'{q}|0|V'], te[f'{q}|0|I'], te[f'{q}|0|N']; f = V[I]; c = f.mean(1); n = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); ar_ = np.linalg.norm(n, axis=1); ny = n[:, 1] / (ar_ + 1e-9); ok = (ny > .45) & (c[:, 1] > 20) & ~((np.abs(c[:, 0]) < 41) & (c[:, 2] > -668)) & ~(np.hypot(c[:, 0], c[:, 2] + 760) < 48) & ~(np.hypot(c[:, 0] - PAGODA[0], c[:, 2] - PAGODA[1]) < 11); j = np.where(ok)[0]; j = r.choice(j, 420, p=ar_[j] / ar_[j].sum(), replace=False)
for a in j: planta(r.choice(['pino0', 'pino1', 'pino2', 'cerezo1', 'arce1'], p=[.3, .3, .2, .12, .08]), *(c[a] - [0, .4, 0]), 1.15)
J['plantas'] = [[a, *[round(float(v), 3) for v in b]] for a, *b in P]
# farolillo y su sitio
m = Malla(); m.tubo((0, -.24, 0), (0, 0, 0), .015, .015, 'madera', n=4, tapa=False); m.tubo((0, -1.45, 0), (0, -.24, 0), .27, .27, 'farol', n=16, m=8, tapa=False, abomba=.23, emi=1.); m.tubo((0, -.27, 0), (0, -.19, 0), .30, .28, 'madera', n=14); m.tubo((0, -1.50, 0), (0, -1.42, 0), .27, .30, 'madera', n=14); m.tubo((0, -1.85, 0), (0, -1.5, 0), .05, .03, 'bermellon', n=6)
V, N, U, I, c, t, e = m.junta(); b = c == CAPAS.index('farol'); U[b, 1] = 1 - U[b, 1] / U[b, 1].max(); U[b, 0] = U[b, 0] / U[b, 0].max(); U -= np.floor(U.min(0)) * (~b[:, None]); lo, s = np.array([-1., -2., -1.]), np.array([2., 2.2, 2.]); mete('fv', vertices(V, N, np.clip(U, 0, 31), c, u8(np.stack([t * 0 + .6, t * 0 + .5, t / 1.25, e], 1)), lo, s)); mete('fi', I.astype(np.uint32).reshape(-1, 1)); J['farolillo'] = dict(lo=lo.tolist(), s=s.tolist(), sitios=[[*np.round(p, 3).tolist(), round(float(q), 3), int(k)] for p, q, k in pu['faroles']])
J['luces'] = [[*np.round(np.asarray(p, float), 2).tolist(), round(float(k), 3)] for p, k, _ in pu['luces']]; J['telas'] = [[*np.round(np.asarray(a, float), 3).tolist(), *np.round(np.asarray(b, float), 3).tolist(), h, k] for a, b, h, k in pu['telas']]; J['humo'] = [np.round(h, 2).tolist() for h in pu['humo']]; J['gato'] = [np.round(g[0], 2).tolist() for g in pu['gato']]
g = lu['G']; mete('luz', u8(np.stack([np.sqrt(np.clip(g[..., 0] / LC, 0, 1)), np.sqrt(np.clip(g[..., 1] / LF, 0, 1))], -1)).transpose(2, 1, 0, 3).reshape(-1, 2), 0); J['caja'] = CAJA_LUZ; J['celdas'] = N_LUZ; J['lc'], J['lf'] = LC, LF
j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = b'JAPO' + len(j).to_bytes(4, 'little') + j + b''.join(D); open(sys.argv[5], 'wb').write(gzip.compress(b, 9)); print(f'{len(b) / 1e6:.1f} MB, comprimido {len(open(sys.argv[5], "rb").read()) / 1e6:.1f} MB; {len(P)} plantas; {len(J["farolillo"]["sitios"])} farolillos; {len(J["telas"])} telas')
