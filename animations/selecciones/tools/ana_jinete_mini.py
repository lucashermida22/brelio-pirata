"""Compresor de mallas de ana_jinete: vértices en orden de aparición, índices como distancia al siguiente vértice nuevo y posiciones
y uv como error de la predicción del paralelogramo; todo en planos de bytes para que gzip lo aplaste. Lo deshace mallas() en ana/jinete.js."""
import numpy as np, zlib, numba as nb
def planos(v): assert abs(v).max(initial=0) < 32768, 'residuo de más de 16 bits'; return planos_(v)
planos_ = lambda v: (lambda z: np.concatenate([(z & 255), (z >> 8)]).astype(np.uint8))((((v << 1) ^ (v >> 31)) & 0xffff).astype(np.uint16))
tam = lambda b: len(zlib.compress(b.tobytes(), 6))

@nb.njit(cache=True)
def recorre(T, adj, nt):                      # orden de triángulos por vecindad (para mallas sin rejilla)
    o = np.empty(nt, np.int64); v = np.zeros(nt, np.uint8); k = 0; pila = np.empty(nt * 4, np.int64)
    for s in range(nt):
        if v[s]: continue
        p = 0; pila[0] = s; p = 1
        while p:
            p -= 1; t = pila[p]
            if v[t]: continue
            v[t] = 1; o[k] = t; k += 1
            for e in (2, 0, 1):
                a = adj[t, e]
                if a >= 0 and not v[a]: pila[p] = a; p += 1
    return o

def vecinos(T):
    nt = len(T); E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E.sort(1); t = np.tile(np.arange(nt), 3); e = np.repeat([0, 1, 2], nt); o = np.lexsort((E[:, 1], E[:, 0])); E, t, e = E[o], t[o], e[o]; adj = -np.ones((nt, 3), np.int64); s = (E[1:] == E[:-1]).all(1); i = np.where(s)[0]; adj[t[i], e[i]] = t[i + 1]; adj[t[i + 1], e[i + 1]] = t[i]; return adj

@nb.njit(cache=True)
def gira(T, n):                               # empieza cada triángulo por el lado que comparte con los de antes
    R = T.copy(); vis = np.zeros(n, np.uint8)
    for t in range(len(T)):
        for k in range(3):
            if vis[T[t, k]] and vis[T[t, (k + 1) % 3]] and not vis[T[t, (k + 2) % 3]]: R[t, 0], R[t, 1], R[t, 2] = T[t, k], T[t, (k + 1) % 3], T[t, (k + 2) % 3]; break
        for k in range(3): vis[T[t, k]] = 1
    return R

@nb.njit(cache=True)
def predice(T, V):                            # V enteros (n, c), ya en orden de aparición → residuos
    n, c = V.shape; R = np.zeros_like(V); h = 0
    for t in range(len(T)):
        for k in range(3):
            i = T[t, k]
            if i < h: continue
            h = i + 1; a, b = T[t, (k + 1) % 3], T[t, (k + 2) % 3]; o = -1
            if a < i and b < i:
                for q in range(t - 1, max(-1, t - 25), -1):
                    x, y, z = T[q, 0], T[q, 1], T[q, 2]; ha = (x == a) or (y == a) or (z == a); hb = (x == b) or (y == b) or (z == b)
                    if ha and hb: o = x + y + z - a - b; break
            for j in range(c): R[i, j] = V[i, j] - ((V[a, j] + V[b, j] - V[o, j]) if o >= 0 else (V[i - 1, j] if i else 0))
    return R

def comprime(m, paso, o0, pasouv=1 / 4096):
    """malla → (bytes, cabecera). o0: desplazamiento donde empezará su bloque"""
    T0 = np.asarray(m['index']).reshape(-1, 3).astype(np.int64); n = len(m['position']); mejor = None
    for modo in (0, 1):
        T = T0 if modo == 0 else gira(T0[recorre(T0, vecinos(T0), len(T0))], n); f = T.ravel(); u, pr = np.unique(f, return_index=True); ord_ = u[np.argsort(pr)]; inv = np.full(n, -1); inv[ord_] = np.arange(len(ord_)); T = inv[T]; f = T.ravel(); alto = np.maximum.accumulate(np.r_[-1, f])[:-1] + 1; d = alto - f; ix = np.concatenate([planos(d[k::6]) for k in range(6)])
        lo = np.asarray(m['position'], float).min(0); V = np.round((np.asarray(m['position'], float)[ord_] - lo) / paso).astype(np.int64); B = [ix]; H = dict(n=len(ord_), m=len(f), lo=lo.round(5).tolist(), s=paso, i=0); q = len(ix); r = predice(T, V)
        def mete(k, b): nonlocal q; H[k] = q; B.append(b); q += len(b)
        mete('p', np.concatenate([planos(r[:, j]) for j in range(3)]))
        for k in ('uv', 'uv2'):
            if k in m: r = predice(T, np.round(np.asarray(m[k], float)[ord_] / pasouv).astype(np.int64)); mete(k, np.concatenate([planos(r[:, j]) for j in range(2)]))
        if 'normal' in m: r = predice(T, np.round(np.asarray(m['normal'], float)[ord_] * 100).astype(np.int64)); mete('normal', np.concatenate([planos(r[:, j]) for j in range(3)]))
        for k, a in (('color', m.get('color')), ('joints', m.get('joints')), ('weights', m.get('weights'))):
            if a is None: continue
            a = np.asarray(a)[ord_]
            if k == 'weights': a = a / a.sum(1, keepdims=True); w = np.round(a * 63).astype(int) * 4; w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); a = w
            a = a.astype(np.int64); a = np.concatenate([a, np.full((len(a), 1), 255)], 1) if a.shape[1] == 3 else a; mete(k, ((np.diff(a, axis=0, prepend=0 * a[:1])) & 255).astype(np.uint8).T.ravel())
        b = np.concatenate(B); z = tam(b)
        if mejor is None or z < mejor[0]: mejor = (z, b, H, ord_, modo)
    z, b, H, ord_, modo = mejor; H = {k: (v + o0 if k in ('i', 'p', 'uv', 'uv2', 'normal', 'color', 'joints', 'weights') else v) for k, v in H.items()}; return b, H, ord_, z, modo
