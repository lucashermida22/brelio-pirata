"""Caballo de Jaime I, paso 3: junta el cuerpo (paso 1), la gualdrapa (paso 2), la cola y las riendas en assets/ana-caballo.pack y la normal en ana-caballo-n.webp.
  python ana_caballo_pack.py <carpeta de trabajo> <carpeta con el gltf de Poly Haven>
"""
import os, sys
import numpy as np
from PIL import Image
X, PH = sys.argv[1], sys.argv[2]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.argv = [sys.argv[0], X]
from pack import write_pack
from ana_jinete import Parche, base1, codifica
from ana_jinete_tela import bucle, normales
import ana_caballo as C, ana_caballo_tela as T, ana_caballo_pelo as PE
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); PASO = 1 / 2048
d = dict(np.load(X + '/caballo.npz')); P, F, uv, k, w = d['P'], d['F'], d['uv'], d['k'], d['w']; IX = {n: i for i, n in enumerate(C.N)}

# ---- la estatua ladea la cabeza: se endereza en todos los clips (la mitad del giro la lleva la parte alta del cuello) ----
from scipy.spatial.transform import Rotation as Ro
_o = [np.array(v, float) for v in ([.385, 2.94, .52], [.23, 3.06, .585], [.22, 2.59, .82], [.14, 2.66, .85])]; _m = _o[0] - _o[1]; _m /= np.linalg.norm(_m); _f = (_o[2] + _o[3] - _o[0] - _o[1]) / 2; _f -= _m * (_f @ _m); _f /= np.linalg.norm(_f); _g = _f * [0, 1, 1]; _g /= np.linalg.norm(_g)
A_ = Ro.from_matrix(np.stack([[1, 0, 0], _g, np.cross([1, 0, 0], _g)], 1) @ np.stack([_m, _f, np.cross(_m, _f)], 1).T); _e = C.J['nuca'] - C.J['cuello1']; _e /= np.linalg.norm(_e); print('la cabeza se endereza %.0f°' % np.degrees(A_.magnitude()))
for h, G_ in (('Cabeza', Ro.from_rotvec(A_.as_rotvec() * .92)), ('Cuello2', Ro.from_rotvec(_e * (A_.as_rotvec() @ _e) * .5))):
    R_ = np.eye(4); R_[:3, :3] = G_.as_matrix()                   # el reposo de cada hueso no tiene giro: basta con girar en su propio marco
    for n in ('galope', 'quieto', 'encabritado'): d[n][:, IX[h]] = d[n][:, IX[h]] @ R_

# ---- cuerpo: sin la crin tallada, cabeza y cuello suavizados; color = piel bajo la crin, casco, sombra de las patas, cabeza ----
P0, F0 = P, F; P, F, uv, k, w, bajo_crin, cresta = PE.sin_crin(P, F, uv, k, w); L_ = PE.islas(P, F); alto = np.array([P[L_ == i][:, 1].min() > 2.15 for i in range(L_.max() + 1)])[L_] | (bajo_crin > 0)
P, F, uv, k, w, bajo_crin = PE.suaviza(P, F, uv, k, w, bajo_crin, alto)
def seg(n, a, b): return ((P - C.J[a]) @ (C.J[b] - C.J[a])) / ((C.J[b] - C.J[a]) ** 2).sum()
casco, bajo = np.zeros(len(P)), np.zeros(len(P))
for l in ('LF', 'RF', 'LH', 'RH'):
    W = (w * (k == IX[l + '_casco'])).sum(1); casco += W * np.clip((seg(l, l + 'f', l + 'p') - .30) / .12, 0, 1); bajo += W + (w * (k == IX[l + '_cana'])).sum(1)
N2 = PE.suaves(P, F); isla = PE.islas(P, F)
col = np.round(np.clip(np.stack([bajo_crin, casco, bajo, np.zeros(len(P))], 1), 0, 1) * 255).astype(int)

# ---- paños: malla regular que se dibuja sobre la superficie B-spline ----
def pano(nu, nv, U, mu, mv, NU, NV, junta):
    u, v = np.meshgrid(np.linspace(0, 1, mu), np.linspace(0, 1, mv)); a = np.stack([u.ravel(), v.ravel()], 1); g = U.reshape(NV, NU, 2)
    x, y = a[:, 0] * (NU - 1), a[:, 1] * (NV - 1); i, j = np.minimum(x.astype(int), NU - 2), np.minimum(y.astype(int), NV - 2); s, t = (x - i)[:, None], (y - j)[:, None]
    q = (g[j, i] * (1 - s) + g[j, i + 1] * s) * (1 - t) + (g[j + 1, i] * (1 - s) + g[j + 1, i + 1] * s) * t
    I = np.arange(mu * mv).reshape(mv, mu); f = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[:-1, :-1], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 3); return a, q, f
t = {n: np.load(f'{X}/tela-{n}.npz') for n in ('galope', 'quieto', 'encabritado')}; u1, u2 = t['quieto']['u1'], t['quieto']['u2']
GA, GB = (17, 14), (25, 11); pr = lambda NU, NV: [q.ravel() for q in np.meshgrid(np.linspace(0, 1, NU), np.linspace(0, 1, NV))]
pa, pb = Parche(*pr(T.NU1, T.NV1), *GA), Parche(*pr(T.NU2, T.NV2), *GB); clips, blob, o = {}, [], 0
for n, fps, sal, vuelta in (('galope', 30, 2, 60), ('quieto', 10, 6, 180), ('encabritado', 15, 4, 0)):
    A, B = t[n]['a'], t[n]['b']
    if vuelta: A, B = bucle(A, vuelta), bucle(B, vuelta)
    if n == 'quieto': A, B = np.roll(A, 60, 0), np.roll(B, 60, 0)      # el fotograma 0 de la tela era el 30 del clip
    A, B = A[::sal], B[::sal]; K = np.concatenate([pa.ajusta(A.astype(float)), pb.ajusta(B.astype(float))], 1); by = codifica(K.reshape(len(K), -1), PASO); clips[n] = dict(o=o, n=len(K), fps=fps, loop=bool(vuelta)); o += len(by); blob.append(by)
G = {}
for nom, (nu, nv), U, mu, mv, NU, NV in (('grupa', GA, u1, 76, 56, T.NU1, T.NV1), ('pecho', GB, u2, 100, 44, T.NU2, T.NV2)):
    a, q, f = pano(nu, nv, U, mu, mv, NU, NV, 0); G[nom] = dict(position=np.stack([a[:, 0], a[:, 1], np.zeros(len(a))], 1), normal=np.tile([0, 1, 0], (len(a), 1)), uv=q, uv2=a, index=f)
sg = []
for pp, nom in ((pa, 'a'), (pb, 'b')):                        # hacia dónde mira cada superficie respecto a la piel
    q = t['quieto'][nom][0].astype(float); c = pp.S @ q; nn = np.cross(pp.Du @ c, pp.Dv @ c); cen = q.mean(0) * [1, .8, 1]; sg.append(float(np.sign(((q - cen) * nn).sum(1).mean())))
if sg[1] * sg[0] < 0: G['pecho']['index'] = G['pecho']['index'][:, ::-1].copy()

# ---- cola: tiras de pelo sobre una cinta de 4 × 9 puntos que calcula el navegador ----
r = np.random.default_rng(3); V, U, U2, Co, I = [], [], [], [], []; b = 0
for i in range(260):
    capa = r.random(); x0 = r.uniform(-1, 1); th = np.pi * x0; ln = .72 + .28 * r.random() ** .6 if i % 3 else .55 + .3 * r.random(); col_ = r.integers(*((0, 2) if capa < .3 else (1, 5) if capa < .7 else (3, 7) if capa < .94 else (7, 8))); br = np.clip(r.normal(.55, .13), .1, 1); L = 11
    for j in range(L + 1):
        v = j / L
        for s in (0, 1): V.append([x0, v * ln, s]); U.append([(col_ + .015 + .97 * s) / 8, .698 * v + .001]); U2.append([.5 + .5 * np.sin(th) * (.35 + .65 * capa), v * ln]); Co.append([np.cos(th) * .5 + .5, capa, br, .35 + .65 * capa])
        if j < L: q = b + j * 2; I += [[q, q + 1, q + 3], [q, q + 3, q + 2]]
    b += (L + 1) * 2
G['cola'] = dict(position=np.array(V), normal=np.tile([0, 1, 0], (len(V), 1)), uv=np.array(U), uv2=np.array(U2), color=np.round(np.array(Co) * 255), index=np.array(I))
for n in ('grupa', 'pecho', 'cola'): q = np.zeros((len(G[n]['uv']), 4), int); G[n]['joints'] = q; G[n]['weights'] = q + [255, 0, 0, 0]      # hueso 0: quieto
b_ = np.concatenate(blob); b_ = np.concatenate([b_, np.zeros(-len(b_) % 4, np.uint8)]); G['datos'] = dict(position=np.zeros((3, 3)), index=np.frombuffer(b_.tobytes(), '<u2'))      # los bytes viajan como si fueran índices

# ---- marco de la cabeza (en reposo): eje que la cruza, eje de la cara y puntos sueltos ----
c = lambda x: np.array(x, float); oi, od, ni, nd = c([.385, 2.94, .52]), c([.23, 3.06, .585]), c([.22, 2.59, .82]), c([.14, 2.66, .85]); m = (oi - od) / np.linalg.norm(oi - od); o0 = (oi + od) / 2; f = (ni + nd) / 2 - o0; f -= m * (f @ m); lar = np.linalg.norm(f); f /= lar; up = np.cross(f, m); up /= np.linalg.norm(up); cab = isla == isla[((P - [.18, 2.7, .7]) ** 2).sum(1).argmin()]
ojo = c([.24, 2.755, .62]); ojo = P[cab][((P[cab] - ojo) ** 2 * [.2, 1, 1]).sum(1).argmin()]; q = [(ojo - o0) @ a for a in (m, f, up)]; otro = o0 - m * q[0] + f * q[1] + up * q[2]; otro = P[cab][((P[cab] - otro) ** 2).sum(1).argmin()]
col[cab, 3] = 255
for i in range(isla.max() + 1):                               # el fondo de los ollares: 40 en el canal de la cabeza
    if i != isla[cab][0] and P[isla == i][:, 2].min() > .75 and P[isla == i][:, 1].min() > 2.5 and P[isla == i][:, 1].max() < 2.72 and P[isla == i][:, 0].min() > .08: col[isla == i, 3] = 40; print('ollar', i)
Q = np.stack([(P[cab] - o0) @ a for a in (m, f, up)], 1); print('cabeza en su marco', Q.min(0).round(3), Q.max(0).round(3), 'ojos', ojo.round(3), otro.round(3), 'largo', lar)
boca = []
for s in (1, -1): h = Q[(abs(Q[:, 1] - lar * .94) < .03) & (Q[:, 0] * s > 0)]; h = h[(h[:, 0] * s).argmax()]; boca.append((o0 + m * (h[0] + s * .012) + f * lar * .94 + up * (h[2] - .02)).round(4).tolist())
O_, cen = PE.ojos(P, F, k, w, [ojo, otro], m, f, up); n0 = len(P); co = np.zeros((len(O_['P']), 4), int); co[:, 3] = np.where(O_['marca'] > .5, 100, 200)      # cabeza: 255 piel, 200 párpado, 100 globo
G['cuerpo'] = dict(position=np.concatenate([P, O_['P']]), normal=np.concatenate([N2, O_['N']]), uv=np.concatenate([uv, .5 + .02 * O_['P'][:, [2, 1]]]), color=np.concatenate([col, co]), joints=np.concatenate([k, O_['k']]), weights=np.concatenate([w, O_['w']]), index=np.concatenate([F, O_['F'] + n0]))
G['crin'], cae0 = PE.crin(P, F, k, w, cresta, d['quieto'][0][:len(C.N)], np.random.default_rng(11)); print({n: (len(g['position']), len(g['index'])) for n, g in G.items()})
bind = np.concatenate([C.REPOSO, d['silla'][None]]); names = list(C.N) + ['silla']
g = np.arcsin(d['galope'][:, -1, 1, 2]); g = g - g.mean(); z = (g * np.exp(-2j * np.pi * np.arange(30) / 30)).sum() * 2 / 30; print('cabeceo de la silla: ±%.1f°' % np.degrees(abs(z)), 'desfase', (np.angle(z) + np.pi / 2) / 2 / np.pi)
ex = dict(fase=float((np.angle(z) + np.pi / 2) / 2 / np.pi), tela=clips, paso=PASO, parches=[dict(o=0, nu=GA[0], nv=GA[1], s=sg[0]), dict(o=GA[0] * GA[1], nu=GB[0], nv=GB[1], s=sg[1])], ctrl=GA[0] * GA[1] + GB[0] * GB[1], cabeza=dict(o=o0.tolist(), m=m.tolist(), f=f.tolist(), up=up.tolist(), largo=lar), ojos=cen[:, :3].tolist(), mira=cen[:, 3:].tolist(), cae=cae0, boca=boca, cola=[0, 1.42, -.915], largoPano=[float(np.ptp(u1[:, 0])), float(np.ptp(u2[:, 0])), float(u1[:, 1].max()), float(u2[:, 1].max())])
im = Image.open(PH + '/textures/horse_statue_01_nor_gl_1k.jpg').convert('RGB'); im.save(OUT + '/ana-caballo-n.webp', quality=88, method=6)
write_pack(OUT + '/ana-caballo.pack', G, dict(names=names, bind=bind), {'galope': dict(world=d['galope'], fps=60, loop=True), 'quieto': dict(world=d['quieto'], fps=30, loop=True), 'encabritado': dict(world=d['encabritado'], fps=30, loop=False)}, ex); print('lados', sg, 'normal', os.path.getsize(OUT + '/ana-caballo-n.webp') // 1024, 'KB')
