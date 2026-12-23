"""Hace los GLB de los personajes de «Convocados».

uso: python hacer.py <salida> [alex-poza alex-pie alvaro-moto alvaro-pie lucas-orbita jordi-kebab jordi-mallorca]
Necesita bpy 5.3.1, numpy, scipy, numba y pillow, y las fuentes de MakeHuman (ver cuerpo.py). Un minuto por personaje.
Cada GLB: un solo esqueleto, un clip «escena» que empieza con su escena, y puntos vacíos para colgar cosas.
"""
import json
import os
import struct
import sys
import numpy as np
from cuerpo import HUESOS, IX, PADRE, compacta, construye, normales, nrm, sm, tri, vecinos
from pose import cuat
import bpy  # noqa: F401
from mathutils.bvhtree import BVHTree
import cosas
import materiales
import movimiento as mov
import posturas
import ropa

FPS = 30


def esquinas(c, p):
    """Una pieza → vértices finales con normal, tangente y uv; repite los de las costuras."""
    X, F, W = p['X'], p['F'], p['W']
    N = p.get('N')
    if N is None:
        N = normales(X, F)
    if 'reposo' in p:
        ix, F2, uv = ropa.corta_uv(c, p['reposo'], F)
        X, N, W, F = X[ix], N[ix], W[ix], F2
    else:
        uv = p['uv']
    if p.get('plana'):
        pass
    return X, F, W, N, uv


def tangentes(X, T, N, uv):
    a, b, c = T.T
    e1, e2 = X[b] - X[a], X[c] - X[a]
    u1, u2 = uv[b] - uv[a], uv[c] - uv[a]
    d = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]
    r = np.where(np.abs(d) < 1e-12, 0, 1 / np.where(np.abs(d) < 1e-12, 1, d))[:, None]
    t = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) * r
    s = (e2 * u1[:, :1] - e1 * u2[:, :1]) * r
    A, B = np.zeros_like(X), np.zeros_like(X)
    for i in (a, b, c):
        np.add.at(A, i, t); np.add.at(B, i, s)
    A = A - N * (A * N).sum(1, keepdims=True)
    mal = np.linalg.norm(A, axis=1) < 1e-9
    A[mal] = np.cross(N[mal], [.3, .9, .2])
    A = nrm(A)
    g = np.where((np.cross(N, A) * B).sum(1) < 0, -1., 1.)
    return np.c_[A, g]


def oclusion(L, n=20, lejos=.30):
    """Cuánto cielo ve cada vértice, con rayos: las arrugas y lo que queda debajo de algo, más oscuro."""
    V, T, o = [], [], 0
    for X, F, *_ in L:
        t = tri(F); V.append(X); T.append(t + o); o += len(X)
    B = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(T).tolist())
    i = np.arange(n) + .5
    z, f = 1 - i / n * .92, np.pi * (1 + 5 ** .5) * i
    D = np.stack([np.sqrt(1 - z * z) * np.cos(f), np.sqrt(1 - z * z) * np.sin(f), z], 1)
    out = []
    for X, F, W, N, uv in L:
        q = np.round(X, 5)
        _, ix, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
        r = np.zeros(len(ix))
        for k, j in enumerate(ix):
            m = N[j]
            a = nrm(np.cross(m, [.31, .87, .38])); b = np.cross(m, a)
            o = (X[j] + m * .0025).tolist()
            s = p = 0.
            for d in D:
                v = a * d[0] + b * d[1] + m * d[2]
                h = B.ray_cast(o, v.tolist(), lejos)[3]
                p += d[2]
                s += d[2] * (1 if h is None else (h / lejos) ** .7 * .8)
            r[k] = s / p
        r = np.clip(r[inv.ravel()], .28, 1)
        out.append(np.clip(vecinos(F, len(X)) @ (vecinos(F, len(X)) @ r) * .6 + r * .4, .28, 1))
    return out


class Glb:
    def __init__(s):
        s.b, s.v, s.a, s.im, s.tex = bytearray(), [], [], [], []

    def vista(s, d, target=None):
        while len(s.b) % 4:
            s.b.append(0)
        q = dict(buffer=0, byteOffset=len(s.b), byteLength=len(d))
        if target:
            q['target'] = target
        s.b.extend(d); s.v.append(q)
        return len(s.v) - 1

    def dato(s, x, tipo, target=None, mm=False, norm=False):
        x = np.ascontiguousarray(x)
        q = dict(bufferView=s.vista(x.tobytes(), target), componentType={'f4': 5126, 'u1': 5121, 'u2': 5123, 'u4': 5125}[x.dtype.str[1:]], count=len(x), type=tipo)
        if mm:
            q['min'], q['max'] = np.atleast_1d(x.min(0)).tolist(), np.atleast_1d(x.max(0)).tolist()
        if norm:
            q['normalized'] = True
        s.a.append(q)
        return len(s.a) - 1

    def textura(s, d):
        s.im.append(dict(bufferView=s.vista(d), mimeType='image/webp'))
        s.tex.append(dict(sampler=0, source=len(s.im) - 1, extensions=dict(EXT_texture_webp=dict(source=len(s.im) - 1))))
        return len(s.tex) - 1


def palma(c, S, fuera=.0, lejos=.62):
    """Centro de la palma en reposo, separado de la piel."""
    from pose import Pose
    P = c['P']
    f, p = Pose(c).mun[S]
    return P[f'Hand_{S}'] * (1 - lejos) + P[f'Finger21_{S}'] * lejos + p * fuera


def viste(nombre, c, final, t0):
    """→ (piezas del cuerpo, objetos [(hueso, padre, piezas en su sitio propio, matriz(t, M))])"""
    M = final.matrices()
    q = nombre.split('-')[0]
    L, O = [], []
    P = c['P']
    cue = P['Neck']
    man = lambda X: np.minimum(np.linalg.norm(X - P['Hand_L'], axis=1), np.linalg.norm(X - P['Hand_R'], axis=1))
    if q == 'alvaro':
        L += ropa.pantalon(c, final) + ropa.camisa(c, final) + ropa.botas(c, M, .24)
        L.append(cosas.piel(c, M, lambda X: ((X[:, 1] > cue[1] - .10) & (np.abs(X[:, 0]) < .13)) | ((man(X) < .25) & (np.maximum(ropa.brazo_t(c, X, 'L')[0], ropa.brazo_t(c, X, 'R')[0]) > 1.80))))
        L += cosas.pelo(c, M, .030, 1500, 4, (0, .1, -1.)) + cosas.careta(c, q, M)
    if q == 'lucas':
        L += ropa.traje(c, final)
        L.append(cosas.piel(c, M, lambda X: X[:, 1] > cue[1] - .06))
        L += cosas.pelo(c, M, .034, 900) + cosas.careta(c, q, M)
    if q == 'alex':
        L += ropa.bata(c, final)
        L.append(cosas.piel(c, M, lambda X: ((X[:, 1] > 1.20) & (np.abs(X[:, 0]) < .16)) | (man(X) < .33) | (X[:, 1] < .40)))
        L += cosas.pelo(c, M) + cosas.careta(c, q, M)
        # la taza, derecha en la mano; el asa mira hacia fuera
        h = M[IX['Hand_R']]
        p = h[:3, :3] @ (palma(c, 'R', .052) - P['Hand_R']) + h[:3, 3]
        T = np.eye(4)
        a = h[:3, :3] @ final.mun['R'][1]
        a = nrm(a * [1, 0, 1])
        T[:3, :3] = np.stack([a, [0, 1, 0], np.cross(a, [0, 1, 0])], 1)
        T[:3, 3] = p - [0, .046, 0]
        K = np.linalg.inv(h) @ T
        O.append(('Taza', 'Hand_R', cosas.taza(), lambda t, M: M[IX['Hand_R']] @ K))
        if nombre == 'alex-poza':
            b, t = cosas.portatil()
            O += [('Bandeja', None, cosas.bandeja(), lambda t, M: mov.bandeja(t)), ('Portatil', 'Bandeja', b, lambda t, M: mov.portatil(t)), ('Tapa', 'Portatil', t, lambda t, M: mov.tapa_m(t))]
    if q == 'jordi':
        cam = ropa.camisa(c, final, manga=.72, camiseta=True)
        pan = ropa.pantalon(c, final)
        L += pan + cam + ropa.delantal(c, final, tuple(np.concatenate([f(cam[0])[np.abs(cam[0]['reposo'][:, 0]) < .19], f(pan[0])]) for f in (lambda p: p['X'], lambda p: normales(p['X'], p['F'])))) + ropa.botas(c, M, .24, 'bota')
        t = lambda X: np.maximum(ropa.brazo_t(c, X, 'L')[0], ropa.brazo_t(c, X, 'R')[0])
        L.append(cosas.piel(c, M, lambda X: ((X[:, 1] > cue[1] - .06) & (np.abs(X[:, 0]) < .13)) | ((np.abs(X[:, 0]) > .22) & (X[:, 1] > .8) & (t(X) > .38))))
        L += cosas.pelo(c, M, .030, 1500, 5) + cosas.careta(c, q, M)
        # el cuchillo, en el puño; el filo hacia abajo
        h, d = M[IX['Hand_R']], mov.HOJAS.get(nombre, mov.HOJA)
        K = np.eye(4)
        e = nrm(np.array([0, 1, 0]) - d * d[1])
        K[:3, :3] = h[:3, :3].T @ np.stack([d, e, np.cross(d, e)], 1)
        K[:3, 3] = h[:3, :3].T @ posturas.agarra(d, [-.6, -.7, .3])[1]
        O.append(('Cuchillo', 'Hand_R', cosas.cuchillo(), lambda t, M: M[IX['Hand_R']] @ K))
        g = M[IX['Hand_L']]
        T = np.eye(4)
        T[:3, :3] = np.stack([[.95, 0, -.31], [0, 1, 0], [.31, 0, .95]], 1)
        T[:3, 3] = g[:3, 3] + [-.200, .036, .055]
        B = np.linalg.inv(g) @ T
        if nombre == 'jordi-mallorca':
            T[:3, :3] = np.stack([[.88, .05, .47], [0, 1, 0], [-.47, 0, .88]], 1)
            T[:3, 3] = g[:3, 3] + [-.085, .022, .030]
            B = np.linalg.inv(g) @ T
        O.append(('Recoge', 'Hand_L', cosas.pita() if nombre == 'jordi-mallorca' else cosas.bandejita(), lambda t, M: M[IX['Hand_L']] @ B))
    return L, O


def puntos(nombre, c):
    """Puntos vacíos: nombre → (hueso, matriz respecto al hueso)."""
    P = c['P']
    from pose import Pose, marco
    mun = Pose(c).mun

    def m(R, p, h):
        A = np.eye(4); A[:3, :3] = R; A[:3, 3] = np.asarray(p) - P[h]
        return h, A
    q = nombre.split('-')[0]
    cz = P['Head'] + ([0, .098, .122] if q == 'lucas' else [0, .092, .135])
    D = {'careta': m(np.eye(3), cz, 'Head')}
    for S in 'LR':
        f, p = mun[S]                    # +Z sale de la palma, +Y va hacia los dedos
        D[f'palma_{S}'] = m(np.stack([np.cross(f, p), f, p], 1), palma(c, S), f'Hand_{S}')
    if q == 'alvaro':
        f, p = mun['L']
        D['carta'] = m(np.stack([np.cross(f, p), f, p], 1), (P['_Finger13_L'] + P['_Finger23_L']) / 2 + f * .025, 'Hand_L')
    if q == 'lucas':
        D['visera'] = m(np.eye(3), P['Head'] + ropa.CASCO + [0, 0, .182], 'Head')
        f, p = mun['L']
        x = np.cross(f, p)
        D['palma_L'] = m(np.stack([x, np.cross(p, x), p], 1), palma(c, 'L', .045, .8), 'Hand_L')
    if q == 'jordi':
        A = np.eye(4); A[:3, 3] = [.408, .002, 0]
        D['punta'] = ('Cuchillo', A)
    if q == 'alex':
        A = np.eye(4); A[:3, 3] = [0, .079, 0]
        D['cafe'] = ('Taza', A)
    return D


def clip(g, nombre, ts, loc, Rq, mueve):
    ent = g.dato(ts.astype(np.float32), 'SCALAR', mm=True)
    sam, can = [], []
    for i in range(Rq.shape[1]):
        sam.append(dict(input=ent, output=g.dato(Rq[:, i].astype(np.float32), 'VEC4'), interpolation='LINEAR'))
        can.append(dict(sampler=len(sam) - 1, target=dict(node=i + 1, path='rotation')))
        if mueve[i]:
            sam.append(dict(input=ent, output=g.dato(loc[:, i, :3, 3].astype(np.float32), 'VEC3'), interpolation='LINEAR'))
            can.append(dict(sampler=len(sam) - 1, target=dict(node=i + 1, path='translation')))
    return dict(name=nombre, samplers=sam, channels=can)


def hace(nombre, salida):
    q, fun, dur, t0 = mov.ESCENAS[nombre]
    c = construye(q)
    final = fun(c, t0)
    L, O = viste(nombre, c, final, t0)
    # huesos: los del cuerpo más uno por objeto
    H = HUESOS + [o[0] for o in O]
    padre = {**PADRE, **{o[0]: o[1] for o in O}}
    nh = len(H)
    ts = np.arange(int(round(dur * FPS)) + 1) / FPS

    gira = np.diag([-1., 1, -1, 1]) if nombre in mov.MEDIA_VUELTA else np.eye(4)

    def mundo(t, fun=fun):
        M = fun(c, t).matrices()
        return gira @ (np.concatenate([M, *[f(t, M)[None] for *_, f in O]]) if O else M)
    B0 = mundo(t0)
    todo = []                           # (X, F, W, N, uv, material)
    for p in L:
        X, F, W, N, uv = esquinas(c, p)
        X, N = X @ gira[:3, :3].T, N @ gira[:3, :3].T
        todo.append((X, F, np.c_[W, np.zeros((len(X), nh - len(HUESOS)))], N, uv, p['mat'], p.get('doble', False)))
    for n, _, ps, _ in O:
        A = B0[H.index(n)]
        for p in ps:
            X, F, W, N, uv = esquinas(c, {**p, 'X': p['X'] @ A[:3, :3].T + A[:3, 3]})
            w = np.zeros((len(X), nh)); w[:, H.index(n)] = 1
            todo.append((X, F, w, N, uv, p['mat'], False))
    ao = oclusion([x[:5] for x in todo])
    g = Glb()
    mats, prims, tex = [], [], {}
    for m in dict.fromkeys(x[5] for x in todo):
        base, fotos, esc, clave = materiales.material(m, c, q)
        for k, d in fotos.items():
            if d is not None and (clave, k) not in tex:
                tex[clave, k] = g.textura(d)
        pbr = base['pbrMetallicRoughness']
        if ('color' in fotos):
            pbr['baseColorTexture'] = dict(index=tex[clave, 'color'])
        if fotos.get('normal') is not None:
            base['normalTexture'] = dict(index=tex[clave, 'normal'])
        if fotos.get('orm') is not None:
            pbr['metallicRoughnessTexture'] = dict(index=tex[clave, 'orm'])
        if 'luz' in fotos:
            base['emissiveTexture'] = dict(index=tex[clave, 'color'])
        G = [(x, a) for x, a in zip(todo, ao) if x[5] == m]
        base['doubleSided'] = bool(any(x[6] for x, _ in G))
        mats.append(base)
        o, I, A = 0, [], {k: [] for k in 'PNTUJWC'}
        for (X, F, W, N, uv, _, _), a in G:
            t = tri(F)
            t = t[np.linalg.norm(np.cross(X[t[:, 1]] - X[t[:, 0]], X[t[:, 2]] - X[t[:, 0]]), axis=1) > 1e-12]
            N = nrm(N)
            mal = np.linalg.norm(N, axis=1) < .5
            N[mal] = [0, 1, 0]
            U = uv / esc if esc != 1 else uv
            j = np.argsort(-W, 1)[:, :4]
            w = np.take_along_axis(W, j, 1); w /= w.sum(1, keepdims=True)
            wi = np.floor(w * 65535 + .5).astype(int); wi[:, 0] += 65535 - wi.sum(1)
            A['P'].append(X); A['N'].append(N); A['T'].append(tangentes(X, t, N, U)); A['U'].append(U)
            A['J'].append(np.where(wi > 0, j, 0)); A['W'].append(wi); A['C'].append(np.repeat(a[:, None], 3, 1)); I.append(t + o); o += len(X)
        A = {k: np.concatenate(v) for k, v in A.items()}
        I = np.concatenate(I).ravel()
        f = lambda k: A[k].astype(np.float32)
        col = np.c_[A['C'], np.ones(len(A['C']))]
        prims.append(dict(material=len(mats) - 1, indices=g.dato(I.astype(np.uint32), 'SCALAR', 34963), attributes=dict(
            POSITION=g.dato(f('P'), 'VEC3', 34962, True), NORMAL=g.dato(f('N'), 'VEC3', 34962), TANGENT=g.dato(f('T'), 'VEC4', 34962), TEXCOORD_0=g.dato(f('U'), 'VEC2', 34962),
            JOINTS_0=g.dato(A['J'].astype(np.uint16), 'VEC4', 34962), WEIGHTS_0=g.dato(A['W'].astype(np.uint16), 'VEC4', 34962, norm=True),
            COLOR_0=g.dato((col * 65535).astype(np.uint16), 'VEC4', 34962, norm=True))))
    # esqueleto y clip
    ip = [H.index(padre[h]) if padre[h] else -1 for h in H]

    def pasos(fun, ts):
        S = np.stack([mundo(t, fun) for t in ts])
        loc = np.stack([S[:, i] if p < 0 else np.linalg.inv(S[:, p]) @ S[:, i] for i, p in enumerate(ip)], 1)
        Rq = cuat(loc[..., :3, :3].reshape(-1, 3, 3)).reshape(len(ts), nh, 4)
        for f in range(1, len(ts)):
            Rq[f][(Rq[f] * Rq[f - 1]).sum(-1) < 0] *= -1
        return S, loc, Rq
    S, loc, Rq = pasos(fun, ts)
    nodos = [dict(name=nombre, children=[])]
    for i, h in enumerate(H):
        nodos.append(dict(name=h, translation=loc[0, i, :3, 3].tolist(), rotation=Rq[0, i].tolist()))
        nodos[ip[i] + 1].setdefault('children', []).append(i + 1)
    apoyos = {}
    for n, (h, A) in puntos(nombre, c).items():
        nodos.append(dict(name=n, translation=A[:3, 3].tolist(), rotation=cuat(A[:3, :3]).tolist()))
        nodos[H.index(h) + 1].setdefault('children', []).append(len(nodos) - 1)
        W = S[:, H.index(h)] @ A
        apoyos[n] = dict(pos=W[:, :3, 3].round(4).tolist(), quat=cuat(W[:, :3, :3]).round(4).tolist())
    for n, *_ in O:
        apoyos[n] = dict(pos=S[:, H.index(n), :3, 3].round(4).tolist(), quat=cuat(S[:, H.index(n), :3, :3]).round(4).tolist())
    nodos.append(dict(name='malla', mesh=0, skin=0))
    nodos[0]['children'].append(len(nodos) - 1)
    clips = [('escena', ts, loc, Rq)]
    for n, fu, d in mov.OTROS.get(nombre, []):
        t = np.arange(int(round(d * FPS)) + 1) / FPS
        clips.append((n, t, *pasos(fu, t)[1:]))
    mueve = [max(np.abs(l[:, i, :3, 3] - loc[0, i, :3, 3]).max() for _, _, l, _ in clips) > 1e-6 for i in range(nh)]
    anima = [clip(g, *x, mueve) for x in clips]
    ibm = np.linalg.inv(B0).transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)
    J = dict(asset=dict(version='2.0', generator='animations/convocados/personajes/hacer'), scene=0, scenes=[dict(nodes=[0])], nodes=nodos,
             meshes=[dict(name=nombre, primitives=prims)], skins=[dict(joints=list(range(1, nh + 1)), inverseBindMatrices=g.dato(ibm, 'MAT4'), skeleton=0)],
             materials=mats, textures=g.tex, images=g.im, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)],
             animations=anima, extensionsUsed=['EXT_texture_webp'])
    while len(g.b) % 4:
        g.b.append(0)
    J.update(bufferViews=g.v, accessors=g.a, buffers=[dict(byteLength=len(g.b))])
    j = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode()
    j += b' ' * (-len(j) % 4)
    os.makedirs(salida, exist_ok=True)
    f = f'{salida}/{nombre}.glb'
    open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(g.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(g.b), 0x4E4942) + g.b)
    json.dump(dict(fps=FPS, duracion=dur, puntos=apoyos), open(f'{salida}/{nombre}.json', 'w'), separators=(',', ':'))
    nt = sum(g.a[p['indices']]['count'] for p in prims) // 3
    print(f'{nombre}: {nt} triángulos, {len(prims)} materiales, {os.path.getsize(f) / 1e6:.1f} MB')


if __name__ == '__main__':
    for n in sys.argv[2:] or mov.ESCENAS:
        hace(n, sys.argv[1])
