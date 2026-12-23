#!/usr/bin/env python3
"""Arbustos, helechos, brotes y rocas escaneados de Poly Haven (CC0), en el formato de motor/webgpu/arboles: vértice de 24 bytes y fotos por capas.
  python3 matas.py SALIDA CARPETA      (CARPETA: shrub_02, fern_02, shrub_03, rock_moss_set_01 en glTF 1k, y NOMBRE_Alpha.png)
Lo que se tumba más de lo que levanta se mide por el ancho, para que quepa en su foto de lejos.
De lejos se quitan hojas enteras y las que quedan crecen lo mismo que se ha perdido (Cook y otros, «Stochastic simplification of aggregate detail»): reducir triángulos rompería las hojas."""
import sys, os, json, numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import fast_simplification
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../arboles/tools'))
from modelo import Modelo
O, T = sys.argv[1:3]; N = 512
HOJAS = ['shrub_02', 'fern_02', 'shrub_03']; CORTEZA = 3      # la corteza es la franja izquierda de shrub_02
PLANTAS = [('mata-1', 'shrub_02', 'shrub_02_a shrub_02_d shrub_02_b', .3), ('mata-2', 'shrub_02', 'shrub_02_c shrub_02_d', .3), ('helecho-1', 'fern_02', 'fern_02_b', .5), ('helecho-2', 'fern_02', 'fern_02_a', .6), ('brote-1', 'shrub_03', 'shrub_03_a', .3), ('brote-2', 'shrub_03', 'shrub_03_c', .3)]
ROCAS = [('roca-1', 'rock_moss_set_01_rock03'), ('roca-2', 'rock_moss_set_01_rock04'), ('roca-3', 'rock_moss_set_01_rock06')]

def gira(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]], np.float32)
def lee(m, nodo):
    nd = next(n for n in m.g['nodes'] if n['name'] == nodo); p = m.g['meshes'][nd['mesh']]['primitives'][0]; q = p['attributes']; R = gira(nd.get('rotation', [0, 0, 0, 1])) * np.float32(nd.get('scale', [1, 1, 1]))
    return m.acceso(q['POSITION']) @ R.T, m.acceso(q['NORMAL']) @ R.T, m.acceso(q['TEXCOORD_0']), m.acceso(p['indices']).reshape(-1, 3).astype(np.int64)
def vertices(p, n, uv, foto, mece, fase, luz, ale):
    v = np.zeros(len(p), np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('u', '<u2', 2), ('k', 'u1', 4)])); v['p'] = p; n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    v['n'][:, :3] = np.round(n * 127); v['n'][:, 3] = np.round(ale * 127); v['u'] = np.round(np.clip(uv, 0, 1) * 65535); v['k'] = np.stack([foto, *[np.round(np.clip(x, 0, 1) * 255) for x in (mece, fase, luz)]], 1); return v
def une(p, f):      # piezas sueltas: cada hoja, cada tallo
    _, w = np.unique(np.round(p, 5), axis=0, return_inverse=True); w = w.ravel(); g = w[f]; n = w.max() + 1; a = coo_matrix((np.ones(len(f) * 2), (np.r_[g[:, 0], g[:, 1]], np.r_[g[:, 1], g[:, 2]])), (n, n)); return connected_components(a, False)[1][w]
def guarda(nom, mallas, alto, radio):
    b = b''; o = []
    for v, f in mallas: r = dict(v=[len(b), len(v)]); b += v.tobytes(); r['i'] = [len(b), f.size]; b += f.astype('<u4').tobytes(); o.append(r)
    open(f'{O}/{nom}.bin', 'wb').write(b); print(nom, 'alto', round(alto, 2), [(len(v), len(f)) for v, f in mallas], len(b) >> 10, 'KB'); return dict(nombre=nom, alto=round(float(alto), 3), radio=round(float(radio), 3), mallas=o)

rng = np.random.default_rng(4); J = []
for nom, mod, nodo, quedan in PLANTAS:
    P = [lee(Modelo(T, mod), x) for x in nodo.split()]      # varias juntas, giradas: una sola queda rala
    for i, (p, n, uv, f) in enumerate(P): a = i * 2.2; R = np.float32([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); P[i] = (p @ R + [.16 * np.sin(a * 1.3) * (i > 0), 0, .16 * np.cos(a * 1.3) * (i > 0)], n @ R, uv, f + sum(len(q[0]) for q in P[:i]))
    p, n, uv, f = [np.concatenate([q[k] for q in P]) for k in range(4)]; alto = max(p[:, 1].max(), np.linalg.norm(p[:, [0, 2]], axis=1).max() / .6); p = p / alto; c = une(p, f); nc = c.max() + 1; cnt = np.bincount(c, minlength=nc)[:, None]; cen = np.stack([np.bincount(c, p[:, k], nc) for k in range(3)], 1) / cnt
    foto = np.full(len(p), HOJAS.index(mod))
    if mod == 'shrub_02': cor = np.bincount(c, uv[:, 0], nc) / cnt[:, 0] < .17; foto[cor[c]] = CORTEZA; uv = uv.copy(); uv[cor[c]] /= 8      # el sombreador repite la corteza ocho veces
    else: cor = np.zeros(nc, bool)
    radio = np.linalg.norm(p[:, [0, 2]], axis=1).max(); med = np.array([0, .35, 0]); fuera = p - med * [1, 1, 1]
    # luz: cuántas hojas hay por encima y alrededor
    t = cKDTree(cen); R = .16; en = np.array([sum(1 for j in t.query_ball_point(q + [0, R * .7, 0], R) if cen[j, 1] > q[1]) for q in cen], np.float32); luz = np.exp(-en / max(np.percentile(en, 90), 1) * 1.1); luz = np.clip(luz * (.55 + .45 * np.clip(cen[:, 1] * 1.6, 0, 1)), .12, 1)
    ln = luz[c]; nor = np.where(cor[c][:, None], n, fuera / np.maximum(np.linalg.norm(fuera, axis=1, keepdims=True), 1e-6) * .75 + [0, .45, 0]); mece = np.clip(np.linalg.norm(p * [1, .8, 1], axis=1), 0, 1) ** 1.5 * .8; fase = (c * .61803) % 1; ale = np.where(cor[c], 0, .7)
    v = vertices(p, nor, uv, foto, mece, fase, ln, ale); mallas = [(v, f)]
    # ligera: fuera hojas; las que quedan, más grandes desde su arranque
    sue = np.flatnonzero(~cor); deja = np.zeros(nc, bool); deja[rng.choice(sue, max(1, int(len(sue) * quedan)), False)] = True
    if mod == 'shrub_02': tam = np.zeros(nc); np.maximum.at(tam, c, np.linalg.norm(p - cen[c], axis=1)); deja |= cor & (tam > .12)
    else: tam = np.zeros(nc); np.maximum.at(tam, c, np.linalg.norm(p - cen[c], axis=1))
    k = np.where(cor, 1, min(1.8, quedan ** -.5)); q = cen[c] + (p - cen[c]) * k[c][:, None]; g = f[deja[c[f[:, 0]]]]; us, w = np.unique(g, return_inverse=True); v2 = v[us].copy(); v2['p'] = q[us]; mallas.append((v2, w.reshape(-1, 3)))
    J.append(guarda(nom, mallas, alto, radio))
for nom, nodo in ROCAS:
    p, n, uv, f = lee(Modelo(T, 'rock_moss_set_01'), nodo); _, w = np.unique(np.round(p, 5), axis=0, return_inverse=True); w = w.ravel(); q = np.zeros((w.max() + 1, 3), np.float32); q[w] = p; f = w[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; alto = max(q[:, 1].max(), np.linalg.norm(q[:, [0, 2]], axis=1).max() / .6); q = q / alto; mallas = []
    for tri in (2600, 260):
        a, b = fast_simplification.simplify(q, f.astype(np.int32), target_count=tri); fn = np.cross(a[b[:, 1]] - a[b[:, 0]], a[b[:, 2]] - a[b[:, 0]]); vn = np.zeros_like(a); [np.add.at(vn, b[:, k], fn) for k in range(3)]
        mallas.append((vertices(a, vn, np.zeros((len(a), 2)), np.full(len(a), 4), np.zeros(len(a)), np.full(len(a), .5), .3 + .7 * np.clip(a[:, 1] * 2.2 + .25, 0, 1), np.zeros(len(a))), b))
    J.append(guarda(nom, mallas, alto, np.linalg.norm(q[:, [0, 2]], axis=1).max()))
json.dump(dict(lado=N, capas=4, corteza=CORTEZA, arboles=J), open(f'{O}/matas.json', 'w'), separators=(',', ':'))

# fotos
abre = lambda f, m='RGB': np.asarray(Image.open(f).convert(m).resize((N, N), Image.LANCZOS), np.float32) / 255
co, re = [], []
for i, m in enumerate(HOJAS + ['shrub_02']):
    c = abre(f'{T}/{m}/textures/{m}_diff_1k.jpg'); a = abre(f'{T}/{m}_Alpha.png', 'L') if i < CORTEZA else np.ones((N, N), np.float32); nn = [x for x in os.listdir(f'{T}/{m}/textures') if 'nor' in x][0]; r = abre(f'{T}/{m}/textures/{nn}'); r = np.dstack([r[..., 0], 1 - r[..., 1], np.full((N, N), [.8, .9, .9, 0][i], np.float32)])
    if i == CORTEZA: w = int(N * .16); c, r = [np.asarray(Image.fromarray(np.uint8(x[:, :w] * 255)).resize((N, N), Image.LANCZOS), np.float32) / 255 for x in (c, r)]
    lin = c ** 2.2; print(m, 'color medio', (lin * a[..., None]).sum((0, 1)) / a.sum()); co.append(np.hstack([np.sqrt(lin), np.repeat(a[..., None], 3, 2)])); re.append(r)
Image.fromarray(np.uint8(np.vstack(co) * 255 + .5)).save(f'{O}/matas-color.webp', quality=86, method=6); Image.fromarray(np.uint8(np.vstack(re) * 255 + .5)).save(f'{O}/matas-relieve.webp', quality=84, method=6)
