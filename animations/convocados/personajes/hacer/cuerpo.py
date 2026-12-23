"""Cuerpo y esqueleto de los personajes de «Convocados» (Alex, Álvaro y Lucas).

Malla base y formas de MakeHuman (CC0). El esqueleto y los pesos son propios: los pesos los calcula Blender con el
calor de los huesos. Metros, Y arriba, frente hacia +Z; la izquierda del personaje queda en +X.

Fuentes (no están en el repo por tamaño): /mnt/project-files/selecciones/sagrada/mati3d/fuentes/{base,targets}.npz
"""
import os
import numpy as np
import scipy.sparse as sp
from scipy.spatial import cKDTree

FUENTES = os.environ.get('MAKEHUMAN', '/mnt/project-files/selecciones/sagrada/mati3d/fuentes')

RECETAS = {
    'alex': dict(alto=1.76, formas={
        'macrodetails/caucasian-male-young': 1., 'macrodetails/universal-male-young-averagemuscle-averageweight': 1.,
        'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .4}),
    'alvaro': dict(alto=1.82, formas={
        'macrodetails/caucasian-male-young': 1., 'macrodetails/universal-male-young-averagemuscle-averageweight': .6,
        'macrodetails/universal-male-young-maxmuscle-averageweight': .4,
        'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .8}),
    'jordi': dict(alto=1.78, formas={
        'macrodetails/caucasian-male-young': 1., 'macrodetails/universal-male-young-averagemuscle-averageweight': 1.,
        'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .3}),
    'lucas': dict(alto=1.80, formas={
        'macrodetails/caucasian-male-young': 1., 'macrodetails/universal-male-young-averagemuscle-averageweight': 1.,
        'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .6}),
}

PADRE = {'Pelvis': None, 'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for _s in 'LR':
    PADRE.update({f'Clavicle_{_s}': 'Spine2', f'UpperArm_{_s}': f'Clavicle_{_s}', f'Forearm_{_s}': f'UpperArm_{_s}',
                  f'Twist_{_s}': f'Forearm_{_s}', f'Hand_{_s}': f'Forearm_{_s}', f'Thigh_{_s}': 'Pelvis',
                  f'Calf_{_s}': f'Thigh_{_s}', f'Foot_{_s}': f'Calf_{_s}', f'Toe_{_s}': f'Foot_{_s}'})
    for _f in range(5):
        PADRE.update({f'Finger{_f}1_{_s}': f'Hand_{_s}', f'Finger{_f}2_{_s}': f'Finger{_f}1_{_s}',
                      f'Finger{_f}3_{_s}': f'Finger{_f}2_{_s}'})
HUESOS = list(PADRE)
IX = {n: i for i, n in enumerate(HUESOS)}


def nrm(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)


def sm(a, b, x):
    k = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def tri(F):
    return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F


def normales(V, F):
    T = tri(F)
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for i in range(3):
        np.add.at(N, T[:, i], n)
    return nrm(N)


def vecinos(F, n):
    """Matriz que promedia cada vértice con los que comparten arista con él."""
    k = F.shape[1]
    e = np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)])
    e = np.concatenate([e, e[:, ::-1]])
    A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr()
    A.data[:] = 1
    return sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A


def subdivide(F, *X):
    """Parte cada cuadrilátero en cuatro; X: atributos por vértice."""
    e = np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1)
    u, inv = np.unique(e, axis=0, return_inverse=True)
    n, m = len(X[0]), len(F)
    inv = inv.reshape(4, m) + n
    c = np.arange(m) + n + len(u)
    G = np.concatenate([np.stack([F[:, i], inv[i], c, inv[i - 1]], 1) for i in range(4)])
    return (G, *[np.concatenate([x, x[u].mean(1), x[F].mean(1)]) for x in X])


def compacta(F, *X):
    u, inv = np.unique(F, return_inverse=True)
    return (inv.reshape(F.shape), *[x[u] for x in X])


def bordes(F):
    """Bucles del borde, ordenados y en el sentido de las caras."""
    k = F.shape[1]
    e = np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)])
    _, ix, ct = np.unique(np.sort(e, 1), axis=0, return_index=True, return_counts=True)
    sig = {int(a): int(b) for a, b in e[ix[ct == 1]]}
    L = []
    while sig:
        a = next(iter(sig))
        l = []
        while a in sig:
            l.append(a)
            a = sig.pop(a)
        L.append(np.array(l))
    return sorted(L, key=len, reverse=True)


def _articulaciones(V, G):
    c = lambda n: V[np.unique(G['joint-' + n])].mean(0)
    P = {}
    cad = c('l-upper-leg')
    P['Pelvis'] = np.array([0, (cad[1] + c('pelvis')[1]) / 2, cad[2]])
    cue = c('neck')
    for b, h, s in (('Spine', .19, 'spine-4'), ('Spine1', .436, 'spine-2'), ('Spine2', .68, 'spine-1')):
        P[b] = np.array([0, P['Pelvis'][1] + h * (cue[1] - P['Pelvis'][1]), c(s)[2]])
    P['Neck'], P['Head'], P['_Head'] = cue, c('head'), c('head-2')
    for S, s in (('L', 'l'), ('R', 'r')):
        for a, b in (('Clavicle', 'clavicle'), ('UpperArm', 'shoulder'), ('Forearm', 'elbow'), ('Hand', 'hand'),
                     ('Thigh', 'upper-leg'), ('Calf', 'knee'), ('Foot', 'ankle'), ('Toe', 'foot-1')):
            P[f'{a}_{S}'] = c(f'{s}-{b}')
        P[f'Twist_{S}'] = (P[f'Forearm_{S}'] + P[f'Hand_{S}']) / 2
        P[f'_Toe_{S}'] = c(f'{s}-foot-2')
        for f in range(5):
            for k in range(3):
                P[f'Finger{f}{k + 1}_{S}'] = c(f'{s}-finger-{f + 1}-{k + 1}')
            P[f'_Finger{f}3_{S}'] = c(f'{s}-finger-{f + 1}-4')
    return P


_COLA = {'Pelvis': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head', 'Head': '_Head'}


def cola(P, b):
    if b in _COLA:
        return P[_COLA[b]]
    n, S = b.split('_')
    h = {'Clavicle': 'UpperArm', 'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Hand': 'Finger21', 'Thigh': 'Calf',
         'Calf': 'Foot', 'Foot': 'Toe', 'Toe': '_Toe'}.get(n)
    if not h:
        h = f'{n[:-1]}{int(n[-1]) + 1}' if n[-1] != '3' else '_' + n
    return P[f'{h}_{S}']


def _calor(V, F, P):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('m')
    me.from_pydata(V.tolist(), [], F.tolist())
    o = bpy.data.objects.new('m', me)
    ar = bpy.data.armatures.new('a')
    a = bpy.data.objects.new('a', ar)
    col = bpy.context.scene.collection.objects
    col.link(o)
    col.link(a)
    bpy.context.view_layer.objects.active = a
    bpy.ops.object.mode_set(mode='EDIT')
    for b in HUESOS:
        if not b.startswith('Twist'):
            e = ar.edit_bones.new(b)
            e.head, e.tail = P[b], cola(P, b)
    bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(True)
    a.select_set(True)
    bpy.context.view_layer.objects.active = a
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    W = np.zeros((len(V), len(HUESOS)))
    ix = {g.index: IX[g.name] for g in o.vertex_groups}
    for v in o.data.vertices:
        for g in v.groups:
            W[v.index, ix[g.group]] = g.weight
    return W


def reparte_giro(W, V, P):
    """El giro de la muñeca se reparte por el antebrazo: medio peso pasa al hueso Twist según se acerca a la mano."""
    for S in 'LR':
        a, b = P[f'Forearm_{S}'], P[f'Hand_{S}']
        t = (V - a) @ (b - a) / ((b - a) @ (b - a))
        k = sm(.12, .95, t)
        w = W[:, IX[f'Forearm_{S}']].copy()
        W[:, IX[f'Twist_{S}']] += w * k
        W[:, IX[f'Forearm_{S}']] = w * (1 - k)
    return W


def copia_pesos(c, V, k=6, suaviza=0, F=None, sin=()):
    """Pesos para otra malla, de los vértices más cercanos de la piel."""
    q, W0 = c['V'][c['piel']], c['W'][c['piel']].copy()
    for n in HUESOS:
        if any(n.startswith(s) for s in sin):
            p = PADRE[n]
            while any(p.startswith(s) for s in sin):
                p = PADRE[p]
            W0[:, IX[p]] += W0[:, IX[n]]
            W0[:, IX[n]] = 0
    d, i = cKDTree(q).query(V, k)
    d = 1 / (d + .003)
    W = (W0[i] * d[..., None]).sum(1) / d.sum(1)[:, None]
    if suaviza:
        A = vecinos(F, len(V))
        for _ in range(suaviza):
            W = .4 * W + .6 * (A @ W)
    return W / W.sum(1, keepdims=True)


def construye(quien, cache='/tmp/convocados'):
    """→ dict V (todos los vértices de MakeHuman), G (caras por grupo), W, P (articulaciones), piel, uv, Fuv."""
    f = f'{cache}/{quien}.npy'
    if os.path.exists(f):
        return np.load(f, allow_pickle=True).item()
    R = RECETAS[quien]
    z = np.load(f'{FUENTES}/base.npz', allow_pickle=True)
    T = np.load(f'{FUENTES}/targets.npz', allow_pickle=True)
    V, F, g = z['coord'].astype(float), z['fvert'].astype(int), z['group']
    s = z['fgstr'].tobytes().decode()
    ix = list(z['fgidx']) + [len(s)]
    for k, w in R['formas'].items():
        V[T[f'targets/{k}.index']] += T[f'targets/{k}.vector'] * 1e-3 * w
    G = {s[a:b]: F[g == i] for i, (a, b) in enumerate(zip(ix[:-1], ix[1:]))}
    piel = np.unique(G['body'])
    P = _articulaciones(V, G)
    y0 = V[piel, 1].min()
    k = R['alto'] / (V[piel, 1].max() - y0)
    a_metros = lambda p: (p - [0, y0, 0]) * k
    V = a_metros(V)
    P = {n: a_metros(p) for n, p in P.items()}
    vi = np.full(len(V), -1)
    vi[piel] = np.arange(len(piel))
    W = np.zeros((len(V), len(HUESOS)))
    W[piel] = _calor(V[piel], vi[G['body']], P)
    falta = piel[W[piel].sum(1) < 1e-4]
    bien = np.setdiff1d(piel, falta)
    if len(falta):
        W[falta] = W[bien[cKDTree(V[bien]).query(V[falta])[1]]]
    W[piel] /= W[piel].sum(1, keepdims=True)
    W = reparte_giro(W, V, P)
    c = dict(V=V, G=G, W=W, P=P, piel=piel, uv=z['texco'].astype(float), Fuv=z['fuvs'].astype(int)[g == 0], k=k)
    resto = np.setdiff1d(np.arange(len(V)), piel)
    c['W'][resto] = copia_pesos(c, V[resto])
    os.makedirs(cache, exist_ok=True)
    np.save(f, c, allow_pickle=True)
    return c
