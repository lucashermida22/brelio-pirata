"""Mati 3D estilo JoJo, paso 1: el cuerpo. Malla base y formas de MakeHuman (CC0), exagerado a lo cómic, con el esqueleto de 42 huesos de los jugadores.
Los pesos los calcula Blender (calor de los huesos); no se usan los esqueletos ni los pesos de MakeHuman.
"""
import os, sys, gzip, json, struct
import numpy as np, scipy.sparse as sp
AQUI = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(AQUI, '..', 'assets')
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
sm = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
LR = lambda s, k: {s.replace('*', 'l', 1): k, s.replace('*', 'r', 1): k}
# ---- receta de formas: macro + rasgos. Mandíbula y pómulos de cómic, cuello de toro, espalda en V ----
MACRO = {'macrodetails/caucasian-male-young': 1., 'macrodetails/universal-male-young-maxmuscle-averageweight': .72, 'macrodetails/universal-male-young-maxmuscle-maxweight': .28,
         'macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions': .75, 'macrodetails/height/male-young-maxmuscle-averageweight-maxheight': .35}
RASGOS = {**LR('armslegs/*-upperarm-muscle-incr', .9), **LR('armslegs/*-upperarm-shoulder-muscle-incr', 1.), **LR('armslegs/*-lowerarm-muscle-incr', .9), **LR('armslegs/*-hand-scale-incr', .35), **LR('armslegs/*-lowerleg-muscle-incr', .5), **LR('armslegs/*-upperleg-muscle-incr', .5),
          'torso/torso-muscle-pectoral-incr': 1., 'torso/torso-muscle-dorsi-incr': 1., 'torso/torso-vshape-incr': .8, 'torso/torso-scale-horiz-incr': .55, 'neck/neck-scale-horiz-incr': .8, 'neck/neck-scale-depth-incr': .5,
          # la cara, como la de su dibujo: ancha y llena, mandíbula redondeada, frente alta, nariz ancha y corta, ojos entornados y comisuras caídas
          'head/head-square': .45, 'head/head-round': .45, 'head/head-fat-incr': .45, 'head/head-scale-horiz-incr': .25, 'chin/chin-width-incr': .75, 'chin/chin-bones-incr': .35, 'chin/chin-prominent-incr': .35, 'chin/chin-height-incr': .10,
          **LR('cheek/*-cheek-bones-incr', .25), **LR('cheek/*-cheek-volume-incr', .50), 'neck/neck-double-incr': .15,
          'forehead/forehead-nubian-decr': .15, 'forehead/forehead-scale-vert-incr': .35, 'eyebrows/eyebrows-trans-down': .75, 'eyebrows/eyebrows-trans-forward': .8, 'eyebrows/eyebrows-angle-down': .25,
          **LR('eyes/*-eye-height1-decr', .5), **LR('eyes/*-eye-height2-decr', .6), **LR('eyes/*-eye-height3-decr', .5), **LR('eyes/*-eye-scale-decr', .15),
          'nose/nose-scale-vert-decr': 1., 'nose/nose-base-up': .5, 'nose/nose-trans-up': .3, 'nose/nose-greek-incr': .45, 'nose/nose-scale-horiz-incr': .25, 'nose/nose-width2-incr': .35, 'nose/nose-width3-incr': .30, 'nose/nose-point-width-incr': .45, 'nose/nose-volume-incr': .25,
          'mouth/mouth-scale-horiz-decr': .10, 'mouth/mouth-lowerlip-volume-incr': .55, 'mouth/mouth-upperlip-volume-incr': .10, 'mouth/mouth-angles-down': .85, 'mouth/mouth-trans-up': .95,
          **LR('ears/*-ear-lobe-incr', .4), **LR('ears/*-ear-wing-incr', .35), **LR('ears/*-ear-scale-incr', .2)}
ALTO = 1.95

def base(mh_base, mh_formas):
    z = np.load(mh_base, allow_pickle=True); V = z['coord'].astype(float); F = z['fvert'].astype(int); G = z['group']; s = z['fgstr'].tobytes().decode(); ix = list(z['fgidx']) + [len(s)]
    nom = [s[a:b] for a, b in zip(ix[:-1], ix[1:])]; T = np.load(mh_formas, allow_pickle=True)
    for k, w in {**MACRO, **RASGOS}.items(): V[T[f'targets/{k}.index']] += T[f'targets/{k}.vector'] * 1e-3 * w
    return V, {n: F[G == i] for i, n in enumerate(nom)}

def vecinos(F, n):
    e = np.concatenate([F[:, [i, (i + 1) % F.shape[1]]] for i in range(F.shape[1])]); e = np.concatenate([e, e[:, ::-1]]); A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr(); A.data[:] = 1
    return sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
def normales(V, F):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; d = V[F[:, 3]] if F.shape[1] == 4 else c; n = np.cross(c - a, d - b) if F.shape[1] == 4 else np.cross(b - a, c - a); N = np.zeros_like(V)
    for i in range(F.shape[1]): np.add.at(N, F[:, i], n)
    return nrm(N)

def puntos(V, G):               # articulaciones: los cubitos de la malla base
    J = lambda n: V[np.unique(G['joint-' + n])].mean(0); P = {'Pelvis': J('pelvis'), 'Spine': J('spine-4'), 'Spine1': J('spine-3'), 'Spine2': J('spine-2'), 'Neck': J('neck'), 'Head': J('head')}
    P['Pelvis'] = np.array([0, (J('l-upper-leg')[1] + J('pelvis')[1]) / 2, J('l-upper-leg')[2]])
    for b, h in (('Spine', .19), ('Spine1', .436), ('Spine2', .68)): q = J('spine-' + {'Spine': '4', 'Spine1': '2', 'Spine2': '1'}[b]); P[b] = np.array([0, P['Pelvis'][1] + h * (P['Neck'][1] - P['Pelvis'][1]), q[2]])
    for S, s in (('L', 'l'), ('R', 'r')):
        for a, b in (('Clavicle', 'clavicle'), ('UpperArm', 'shoulder'), ('Forearm', 'elbow'), ('Hand', 'hand'), ('Thigh', 'upper-leg'), ('Calf', 'knee'), ('Foot', 'ankle'), ('Toe0', 'foot-1')): P[f'{S} {a}'] = J(f'{s}-{b}')
        for f in range(5): P[f'{S} Finger{f}'] = J(f'{s}-finger-{f + 1}-{1 if f else 2}'); P[f'{S} Finger{f}1'] = J(f'{s}-finger-{f + 1}-{2 if f else 3}'); P[f'_{S}{f}'] = J(f'{s}-finger-{f + 1}-4')
        P[f'_{S}pie'] = J(f'{s}-foot-2')
    P['_cabeza'] = J('head-2'); return P

def jugadores():                # esqueleto de reposo de players.pack
    r = gzip.open(f'{ASSETS}/players.pack').read(); n = struct.unpack('<I', r[4:8])[0]; S = json.loads(r[8:8 + n])['skel']; return S['names'], np.array(S['bind']).reshape(-1, 4, 4).transpose(0, 2, 1)

PADRE = {'Pelvis': None, 'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for S in 'LR':
    PADRE.update({f'{S} Clavicle': 'Spine2', f'{S} UpperArm': f'{S} Clavicle', f'{S} Forearm': f'{S} UpperArm', f'{S} Hand': f'{S} Forearm', f'{S} Thigh': 'Pelvis', f'{S} Calf': f'{S} Thigh', f'{S} Foot': f'{S} Calf', f'{S} Toe0': f'{S} Foot'})
    for f in range(5): PADRE.update({f'{S} Finger{f}': f'{S} Hand', f'{S} Finger{f}1': f'{S} Finger{f}'})
def cola(P, b):
    if b == 'Head': return P['_cabeza']
    S = b[0]; h = {'Pelvis': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head'}.get(b)
    if h: return P[h]
    k = b[2:]; h = {'Clavicle': 'UpperArm', 'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Hand': 'Finger2', 'Thigh': 'Calf', 'Calf': 'Foot', 'Foot': 'Toe0'}.get(k)
    if h: return P[f'{S} {h}']
    if k == 'Toe0': return P[f'_{S}pie']
    return P[f'_{S}{k[6]}'] if k.endswith('1') and len(k) == 8 else P[f'{S} {k}1']

def pesos(V, F, P, names):      # calor de los huesos, en Blender
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    ar = bpy.data.armatures.new('a'); a = bpy.data.objects.new('a', ar); bpy.context.scene.collection.objects.link(a); bpy.context.view_layer.objects.active = a; bpy.ops.object.mode_set(mode='EDIT')
    for b in names: e = ar.edit_bones.new(b); e.head = P[b]; e.tail = cola(P, b)
    bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    W = np.zeros((len(V), len(names))); ix = {g.index: names.index(g.name) for g in o.vertex_groups}
    for v in o.data.vertices:
        for g in v.groups: W[v.index, ix[g.group]] = g.weight
    s = W.sum(1); print('sin peso', (s < 1e-4).sum()); return W

def entre(a, b):
    a, b = nrm(a), nrm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def marco(d, l): d = nrm(d); n = nrm(np.cross(d, l)); return np.stack([d, n, np.cross(d, n)], 1)

def construye(mh_base, mh_formas):
    V, G = base(mh_base, mh_formas); P = puntos(V, G); names, B = jugadores(); Fb = G['body']; us = np.unique(Fb); y0 = V[us, 1].min(); k = ALTO / (V[us, 1].max() - y0)
    tr = lambda p: (p - [0, y0, 0]) * k; V = tr(V); P = {a: tr(b) for a, b in P.items()}; print('escala', k)
    # músculo de cómic: se separa el relieve del volumen y se exagera (menos en cara, manos y pies)
    A = vecinos(Fb, len(V)); S = V.copy()
    for _ in range(14): S[us] = (A @ S)[us]
    y = V[:, 1]; mano = np.minimum(np.linalg.norm(V - P['L Hand'], axis=1), np.linalg.norm(V - P['R Hand'], axis=1)); f = sm(.16, .30, y) * sm(P['Head'][1] + .0, P['Neck'][1] - .03, y) * sm(.10, .20, mano) * .85
    m = np.zeros(len(V), bool); m[us] = True; D = V - S; V[m] += (D * f[:, None])[m]
    W = np.zeros((len(V), len(names))); vi = np.full(len(V), -1); vi[us] = np.arange(len(us)); W[us] = pesos(V[us], vi[Fb], P, names)
    # a la postura de reposo de los jugadores: cada hueso apunta como el suyo
    J = {n: B[i, :3, 3] for i, n in enumerate(names)}; R, Q = {}, {}
    for b in names:
        p = PADRE[b]; Rp = R[p] if p else np.eye(3); Q[b] = P[b] if not p else Q[p] + R[p] @ (P[b] - P[p]); r = Rp; kb = b[2:]
        if kb in ('UpperArm', 'Forearm', 'Thigh', 'Calf'): h = f'{b[0]} ' + {'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Calf', 'Calf': 'Foot'}[kb]; r = entre(Rp @ (P[h] - P[b]), J[h] - J[b]) @ Rp
        elif kb == 'Hand': s = b[0]; r = marco(J[f'{s} Finger2'] - J[b], J[f'{s} Finger1'] - J[f'{s} Finger4']) @ marco(P[f'{s} Finger2'] - P[b], P[f'{s} Finger1'] - P[f'{s} Finger4']).T
        elif kb.startswith('Finger') and len(kb) == 7 and kb != 'Finger0': r = entre(Rp @ (P[b + '1'] - P[b]), J[b + '1'] - J[b]) @ Rp
        elif kb == 'Foot': r = np.eye(3)
        R[b] = r
    X = np.zeros_like(V)
    for i, b in enumerate(names): X += W[:, [i]] * ((V - P[b]) @ R[b].T + Q[b])
    w = W.sum(1); X[w > 0] /= w[w > 0][:, None]; ic = names.index('Head'); X[w <= 0] = ((V - P['Head']) @ R['Head'].T + Q['Head'])[w <= 0]; W[w <= 0, ic] = 1
    dy = X[us, 1].min(); X[:, 1] -= dy; bind = np.tile(np.eye(4), (len(names), 1, 1)); bind[:, :3, :3] = B[:, :3, :3]
    for i, b in enumerate(names): bind[i, :3, 3] = Q[b] - [0, dy, 0]
    return dict(V=X, G=G, W=W, names=names, bind=bind)

if __name__ == '__main__':
    r = construye(sys.argv[1], sys.argv[2]); np.save(sys.argv[3], r, allow_pickle=True); b = r['bind'][:, :3, 3]
    for n, p in zip(r['names'], b):
        if 'Finger' not in n: print(n, p.round(3))
