"""Lee un árbol de Poly Haven (glTF) y recupera las ramitas repetidas con que se montó: qué ramita, dónde, girada y a qué tamaño."""
import json, os
import numpy as np

TIPO = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
TAM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


class Modelo:
    def __init__(s, dir_, nombre):
        s.dir = os.path.join(dir_, nombre); s.nombre = nombre
        s.g = json.load(open(os.path.join(s.dir, nombre + '.gltf')))
        s.b = np.memmap(os.path.join(s.dir, s.g['buffers'][0]['uri']), np.uint8, 'r')

    def acceso(s, i):
        A = s.g['accessors'][i]; V = s.g['bufferViews'][A['bufferView']]; t = TIPO[A['componentType']]; k = TAM[A['type']]
        o = V.get('byteOffset', 0) + A.get('byteOffset', 0); assert V.get('byteStride', 0) in (0, k * t().nbytes)
        return np.frombuffer(s.b[o:o + A['count'] * k * t().nbytes].tobytes(), t).reshape(-1, k)

    def pieza(s, malla, material):
        """Posición, normal, uv y caras de todo lo que lleva ese material."""
        for p in s.g['meshes'][malla]['primitives']:
            if s.g['materials'][p['material']]['name'].endswith(material):
                q = p['attributes']
                return (s.acceso(q['POSITION']).astype(np.float32), s.acceso(q['NORMAL']).astype(np.float32), s.acceso(q['TEXCOORD_0']).astype(np.float32),
                        s.acceso(p['indices']).reshape(-1, 3).astype(np.int64))
        raise KeyError(material)


def bloques(U, V, L=40):
    """Las copias guardan las mismas uv y en el mismo orden: basta con buscar qué tramos se repiten. V: las ya conocidas, a las que se suman las nuevas. Devuelve (cuál, primer vértice)."""
    q = np.round((U + 8) * 65536).astype(np.uint64); u = q[:, 0] * np.uint64(1 << 21) + q[:, 1]
    h = np.zeros(len(u) - L, np.uint64)
    for j in range(L): h = h * np.uint64(1000003) + u[j:len(u) - L + j]
    s = 0; R = []
    while s < len(u) - L:
        for k, b in enumerate(V):
            if np.array_equal(u[s:s + len(b)], b): R.append((k, s)); s += len(b); break
        else:
            q = np.flatnonzero(h == h[s]); q = q[q > s]
            if not len(q):      # pieza única (la punta del árbol): se salta hasta la siguiente ramita conocida
                q = [x for b in V for x in s + np.flatnonzero(u[s:-L] == b[0]) if np.array_equal(u[x:x + len(b)], b)]
                if not q: break
                s = int(min(q)); continue
            m = int(q[0] - s)
            for r in q[:6]:
                a = u[s:s + m]; b = u[r:r + m]; k = min(len(a), len(b)); e = a[:k] == b[:k]; m = k if e.all() else int(np.argmin(e))
            V.append(u[s:s + m].copy()); R.append((len(V) - 1, s)); s += m
    return R


def ramitas(P, N, U, F, V, base):
    """Suma a base las ramitas distintas (malla propia, centrada) y devuelve las copias: (cuál, matriz 3x3 con tamaño, sitio)."""
    R = bloques(U, V); copias = []; orden = np.argsort(F[:, 0]); f0 = F[orden, 0]
    for k, b in enumerate(V[len(base):], len(base)):
        s = next(r[1] for r in R if r[0] == k); n = len(b); c = P[s:s + n].mean(0)
        a, z = np.searchsorted(f0, [s, s + n]); base.append(dict(p=P[s:s + n] - c, n=N[s:s + n], u=U[s:s + n], f=F[orden[a:z]] - s))
    for k, s in R:
        A = base[k]['p']; Y = P[s:s + len(A)]; c = Y.mean(0); B = Y - c
        u, _, vt = np.linalg.svd(A.T @ B); g = (u @ np.diag([1, 1, np.sign(np.linalg.det(u @ vt))]) @ vt).T
        copias.append((k, g * np.sqrt((B ** 2).sum() / (A ** 2).sum()), c))
    return copias
