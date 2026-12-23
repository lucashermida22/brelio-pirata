"""Jaime I a caballo, paso 3: telas. Simulador propio (posiciones con restricciones, XPBD) para la sobrevesta, la capa y la melena, con el cuerpo, la silla y el caballo de obstáculos.
Todo ocurre en el espacio de la silla: la gravedad y el viento se giran con el cabeceo del caballo. Después cada tela se resume en una rejilla de huesos (ajuste por mínimos cuadrados)."""
import bpy
import numpy as np, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from numba import njit
from scipy.spatial import cKDTree
from ana_jinete_clips import rig, clips, largo, KEEP, IX, rot, tau
X_ = np.array([1., 0, 0])

@njit(cache=True, fastmath=True)
def paso(x, v, w, E, L, Kc, T, dens, g, U, tb, dt, sub, it, P0, P1, N0, ix, th, mu, fija, F0, F1, damp, drag, a0, a1, ex):
    """sub pasos entre a0 y a1 (0..1 del fotograma). E aristas, L reposo, Kc rigidez; P0→P1 puntos del obstáculo, ix el más cercano a cada vértice; F0→F1 vértices sujetos"""
    n = len(x); xp = x.copy(); f = np.zeros((n, 3))
    for s in range(sub):
        k = a0 + (a1 - a0) * (s + 1) / sub; k0 = a0 + (a1 - a0) * s / sub; f[:] = 0.
        for t in range(len(T)):                                       # viento por triángulo
            a, b, c = T[t]; e1 = x[b] - x[a]; e2 = x[c] - x[a]; nx = e1[1] * e2[2] - e1[2] * e2[1]; ny = e1[2] * e2[0] - e1[0] * e2[2]; nz = e1[0] * e2[1] - e1[1] * e2[0]; A2 = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12
            m = (x[a] + x[b] + x[c]) / 3; r = np.empty(3); vm = (v[a] + v[b] + v[c]) / 3; ph = tb[3]
            gust = 1. + tb[0] * np.sin(6.1 * m[2] + 2.3 * m[0] + ph * 6.2832) + tb[0] * .6 * np.sin(9.7 * m[2] - 4.1 * m[0] + ph * 12.566 + 1.); lat = tb[1] * np.sin(5.2 * m[2] + ph * 6.2832 + 2.1 * m[1]) ; up = tb[2] * np.sin(7.3 * m[2] + 3.7 * m[0] + ph * 6.2832 + .8)
            r[0] = U[0] * gust + lat - vm[0]; r[1] = U[1] * gust + up - vm[1]; r[2] = U[2] * gust - vm[2]
            un = (r[0] * nx + r[1] * ny + r[2] * nz) / A2; q = .5 * 1.2 * A2 * .5 / 3; fn = q * un * abs(un) * 1.4; ft = q * drag * np.sqrt(r[0] ** 2 + r[1] ** 2 + r[2] ** 2)
            for d in (a, b, c): f[d, 0] += fn * nx / A2 + ft * r[0]; f[d, 1] += fn * ny / A2 + ft * r[1]; f[d, 2] += fn * nz / A2 + ft * r[2]
        for i in range(n):
            xp[i] = x[i]
            if w[i] > 0:
                for c in range(3): v[i, c] = (v[i, c] + dt * (g[c] + ex[i, c] + f[i, c] / dens[i])) * damp; x[i, c] += v[i, c] * dt
            else:
                for c in range(3): x[i, c] = F0[fija[i], c] * (1 - k) + F1[fija[i], c] * k
        for q in range(it):
            for e in range(len(E)):
                i, j = E[e]; dx = x[j, 0] - x[i, 0]; dy = x[j, 1] - x[i, 1]; dz = x[j, 2] - x[i, 2]; l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12; ws = w[i] + w[j]
                if ws == 0.: continue
                d = l - L[e]; kc = Kc[e]
                if kc < 0:                                            # solo empuja (doblado) si es negativa y está comprimida
                    if d > 0: continue
                    kc = -kc
                d *= kc / (l * ws); a = w[i] * d; b = w[j] * d; x[i, 0] += a * dx; x[i, 1] += a * dy; x[i, 2] += a * dz; x[j, 0] -= b * dx; x[j, 1] -= b * dy; x[j, 2] -= b * dz
            for i in range(n):                                        # obstáculo: plano tangente en el punto más cercano
                if w[i] == 0.: continue
                j = ix[i]; h = 0.; px = P0[j] * (1 - k) + P1[j] * k; nn = N0[j]
                h = (x[i, 0] - px[0]) * nn[0] + (x[i, 1] - px[1]) * nn[1] + (x[i, 2] - px[2]) * nn[2]
                if h < th[j] and h > -.16:
                    d = th[j] - h; x[i] += d * nn
                    if q == it - 1:
                        cv = (P1[j] - P0[j]) * (k - k0); t0 = x[i, 0] - xp[i, 0] - cv[0]; t1 = x[i, 1] - xp[i, 1] - cv[1]; t2 = x[i, 2] - xp[i, 2] - cv[2]; s_ = t0 * nn[0] + t1 * nn[1] + t2 * nn[2]
                        x[i, 0] -= mu[j] * (t0 - s_ * nn[0]); x[i, 1] -= mu[j] * (t1 - s_ * nn[1]); x[i, 2] -= mu[j] * (t2 - s_ * nn[2])
        for i in range(n):
            for c in range(3): v[i, c] = (x[i, c] - xp[i, c]) / dt
            vv = np.sqrt(v[i, 0] ** 2 + v[i, 1] ** 2 + v[i, 2] ** 2)
            if vv > 14.: v[i] *= 14. / vv

def normales(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for c in range(3): np.add.at(n, T[:, c], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

class Tela:
    def __init__(s, x, T, rest, stretch=1., bend=.10, dens=.42, extra=None, area=None):
        """x posición inicial, rest coordenadas planas del patrón (N,2) o (N,3) para las longitudes"""
        s.x = x.astype(float).copy(); s.v = np.zeros_like(s.x); s.T = T.astype(np.int64); r = rest; ed = {}
        for t in T:
            for a, b, c in ((t[0], t[1], t[2]), (t[1], t[2], t[0]), (t[2], t[0], t[1])): ed.setdefault((min(a, b), max(a, b)), []).append(c)
        E = np.array(list(ed)); B = np.array([v for v in ed.values() if len(v) == 2]); lr = lambda e: np.linalg.norm(r[e[:, 0]] - r[e[:, 1]], axis=1)
        s.ne = len(E); s.E = np.concatenate([B, E]); s.L = np.concatenate([lr(B), lr(E)]); s.K = np.concatenate([np.full(len(B), bend), np.full(len(E), stretch)]); s.nb = len(B)
        A = np.zeros(len(x)); q = r if r.shape[1] == 3 else np.concatenate([r, np.zeros((len(r), 1))], 1); a = np.linalg.norm(np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]]), axis=1) / 6
        for c in range(3): np.add.at(A, T[:, c], a)
        s.dens = np.maximum(A * dens, 1e-5); s.w = np.ones(len(x)); s.fija = np.zeros(len(x), np.int64)
    def pin(s, ids): s.w[ids] = 0; s.fija[ids] = np.arange(len(ids)); s.pines = ids

class Mundo:
    """obstáculos del fotograma: puntos, normales, grosor y rozamiento"""
    def __init__(s, r, d, tapa=None):
        s.r = r; s.bind = largo(d['pos']); y = d['pos'][:, 1]; k = np.exp(-((y - 1.06) / .13) ** 2) * (abs(d['pos'][:, 0]) < .24); s.bind[:, 0] *= 1 - .13 * k; s.bind[:, 2] *= 1 - .16 * k   # talle más ceñido que el chaleco del avatar
        W = np.zeros((len(y), len(KEEP)))
        for i, n in enumerate(d['wn']): W[:, r.to[str(n).replace('Bip01 ', '')]] += d['wt'][:, i]
        s.W = W / W.sum(1, keepdims=True); t = d['tri'][d['mat'] < 2]; s.T = t; J = s.W.argmax(1); mano = np.array(['Finger' in n for n in KEEP]); s.ok = ~mano[J][t].any(1); s.ib = np.linalg.inv(r.bind)
        from mathutils.bvhtree import BVHTree; from mathutils import Vector      # fuera las capas de dentro (jersey bajo el chaleco): si algo las tapa a menos de 4 cm no son obstáculo
        B = s.bind; tr = BVHTree.FromPolygons([tuple(p) for p in B], [tuple(int(q) for q in f) for f in t]); n = np.cross(B[t[:, 1]] - B[t[:, 0]], B[t[:, 2]] - B[t[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); c = B[t].mean(1)
        tapa = np.array([tr.ray_cast(Vector(p + m * .0015), Vector(m), .04)[0] is not None for p, m in zip(c, n)]); s.ok &= ~tapa; print('  obstáculo:', s.ok.sum(), 'triángulos,', tapa.sum(), 'tapados')
    def piel(s, W): S = W @ s.ib; return np.einsum('vb,bij,vj->vi', s.W, S[:, :3, :3], s.bind) + s.W @ S[:, :3, 3]
    def despega(s, P, W, k=6):                # puntos en la pose W → (reposo, pesos) con los pesos de los vértices más cercanos
        Q = s.piel(W); u = np.unique(s.T[s.ok]); d, i = cKDTree(Q[u]).query(P, k=k); q = 1 / (d + .004) ** 2; q /= q.sum(1, keepdims=True); w = (s.W[u][i] * q[..., None]).sum(1); w[w < .03] = 0; w /= w.sum(1, keepdims=True); S = W @ s.ib; A = np.einsum('vb,bij->vij', w, S); return np.einsum('vij,vj->vi', np.linalg.inv(A[:, :3, :3]), P - A[:, :3, 3]), w
    def pega(s, pw, W): S = W @ s.ib; A = np.einsum('vb,bij->vij', pw[1], S); return np.einsum('vij,vj->vi', A[:, :3, :3], pw[0]) + A[:, :3, 3]
    def cuerpo(s, W, sube=0.):
        P = s.piel(W); T = s.T[s.ok]; a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); vn = normales(P, s.T); used = np.unique(T)
        q = np.concatenate([(a + b + c) / 3, P[used]]); m = np.concatenate([n, vn[used]]); th = np.full(len(q), .017); mu = np.full(len(q), .35); hp, hn = caballo(sube); return np.concatenate([q, hp]), np.concatenate([m, hn]), np.concatenate([th, np.full(len(hp), .012)]), np.concatenate([mu, np.full(len(hp), .25)])

def placa(a, y0, y1, r, zc, sg, g=.035, vuelo=.05, m=10, baja=.0):   # borrén: placa curva. a ángulos, y1(a) alto; devuelve la sección cerrada (cara de fuera, canto, cara de dentro)
    out = []
    for u in a:
        h = y1(u); s = np.linspace(0, 1, m); b0 = y0 - baja * np.sin(u) ** 2; y = b0 + (h - b0) * s; o = vuelo * s ** 2.2; fu = [(r + g / 2 + q, yy) for q, yy in zip(o, y)]; de = [(r - g / 2 + q, yy) for q, yy in zip(o, y)]; ar = [(r + vuelo + g / 2 * np.cos(b), h + g / 2 * np.sin(b)) for b in np.linspace(0, np.pi, 7)[1:-1]]
        out.append([(R * np.sin(u), yy, zc + sg * R * np.cos(u)) for R, yy in fu + ar + de[::-1]])
    return np.array(out)
ZAGA = lambda n=40, m=10: placa(np.linspace(-1.35, 1.35, n), -.05, lambda u: .05 + .26 * np.cos(u * .98) ** .7, .215, -.075, -1, m=m, baja=.11)       # trasero
DELAN = lambda n=40, m=10: placa(np.linspace(-1.30, 1.30, n), -.05, lambda u: .02 + .24 * np.cos(u * 1.02) ** 1.1, .150, .165, 1, vuelo=.035, m=m, baja=.09)   # delantero
def _malla(Q, cierra=False):
    a, b = Q.shape[:2]; i = np.arange(a * b).reshape(a, b); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); return Q.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
_C = {}
def caballo(sube=0.):
    if 'p' not in _C:
        z = np.linspace(-1.15, .62, 60); th = np.linspace(-2.6, 2.6, 60); Q = np.array([[((.34 * np.sqrt(max(0, 1 - ((-.62 - zz) / .55) ** 2 * (zz < -.62)))) * np.sin(t), -.45 + (.35 + .05 * np.exp(-((zz + .75) / .25) ** 2)) * np.sqrt(max(0, 1 - ((-.62 - zz) / .55) ** 2 * (zz < -.62))) * np.cos(t), zz) for t in th] for zz in z])
        P, T = _malla(Q); n = normales(P, T); c = np.array([0, -.45, 0]) * [1, 1, 0] + P * [0, 0, 1]; n *= np.sign(((P - c) * n).sum(1, keepdims=True) + 1e-9); L = [(P, n)]
        for F, s in ((ZAGA(), -1), (DELAN(), 1)):
            p, t = _malla(F); m = normales(p, t); zc = -.075 if s < 0 else .165; k = p.reshape(F.shape)[:, :10]; rad = (k - [0, 0, zc]) * [1, 0, 1]; sg = np.sign((m.reshape(F.shape)[:, :10] * rad).sum()); L.append((p, m * sg))
        t = np.linspace(-.24, .24, 14); X, Z = np.meshgrid(t, np.linspace(-.24, .28, 16)); p = np.stack([X, -.02 - 1.2 * X ** 2, Z], -1).reshape(-1, 3); m = np.stack([2.4 * X, 1 + 0 * X, 0 * X], -1).reshape(-1, 3); L.append((p, m / np.linalg.norm(m, axis=1, keepdims=True)))
        _C['p'] = np.concatenate([a for a, _ in L]), np.concatenate([b for _, b in L])
    P, N = _C['p']; return P + [0, -sube, 0], N

def corre(tela, obst, frames, env, pinf=None, fps=60, sub=8, it=3, graba=0, damp=.9985, drag=.05, log='', ex=None):
    """frames: función f → índice; obst(f) → (P,N,th,mu); env(f) → (g, U, turb); pinf(f) → posiciones sujetas. Devuelve los fotogramas a partir de graba"""
    ex = np.zeros_like(tela.x) if ex is None else ex; out = []; A = obst(0); F0 = pinf(0) if pinf else np.zeros((1, 3)); t0 = time.time()
    for f in range(frames):
        B = obst(f + 1); F1 = pinf(f + 1) if pinf else F0; g, U, tb = env(f); h = 2
        for q in range(h):
            k = (q + .5) / h; _, ix = cKDTree(A[0] * (1 - k) + B[0] * k).query(tela.x, workers=1)
            paso(tela.x, tela.v, tela.w, tela.E, tela.L, tela.K, tela.T, tela.dens, np.asarray(g, float), np.asarray(U, float), np.asarray(tb, float), 1 / fps / sub, sub // h, it, A[0], B[0], B[1], ix, B[2], B[3], tela.fija, F0, F1, damp, drag, q / h, (q + 1) / h, ex)
        A, F0 = B, F1
        if f >= graba: out.append(tela.x.copy())
    print('  ', log, frames, 'fotogramas', round(time.time() - t0, 1), 's'); return np.array(out)

# ---- patrones ----
def sobrevesta(n=44, M=86, La=1.26):
    """dos paños iguales unidos en hombros y costados, abiertos por el centro para montar. rest = patrón plano (x, y hacia abajo) en metros"""
    va, vs = .29, .74; v = np.concatenate([np.linspace(0, va, 20)[:-1], np.linspace(va, La, M - 19)]); ja, js = 19, int(np.searchsorted(v, vs)); s = np.linspace(-1, 1, n + 1); mid = n // 2
    w = np.interp(v, [0, .08, .17, .25, .29, .34, .55, .75, La], [.215, .207, .205, .245, .300, .320, .325, .37, .56]); P, R, C, ids = [], [], [], {}
    def add(k, p, r, c):
        if k not in ids: ids[k] = len(P); P.append(p); R.append(r); C.append(c)
        return ids[k]
    def key(pn, j, i, lado):
        if j == 0 and abs(s[i] * w[0]) > .088: pn = 0
        if j >= ja and i in (0, n): pn = 0
        return (pn, j, i, lado if i == mid and j > js else 0)
    F = []
    for pn in (0, 1):
        sg = 1 if pn == 0 else -1; G = np.zeros((M, n + 1, 2), int)
        for j in range(M):
            for i in range(n + 1):
                x = s[i] * w[j]; dr = (.115 if pn == 0 else .03) * np.sqrt(max(0, 1 - (x / .088) ** 2)); y = v[j] + dr * max(0, 1 - v[j] / .24)
                a = s[i] * np.pi / 2; b = .21 * min(1, (v[j] / .12)) + (.09 if v[j] < .12 and dr > 0 else 0) * (1 - v[j] / .12); W_ = w[j] * (.98 - .16 * min(1, v[j] / .3))
                for L in (0, 1): G[j, i, L] = add(key(pn, j, i, L), (np.sin(a) * W_, -y, sg * np.cos(a) * b), (x, y), (pn, s[i], v[j]))
        for j in range(M - 1):
            for i in range(n):
                L = 0 if i < mid else 1; a, b, c, d = G[j, i, L], G[j, i + 1, L], G[j + 1, i + 1, L], G[j + 1, i, L]; q = [(a, d, c), (a, c, b)] if (i + j) % 2 else [(a, d, b), (b, d, c)]
                F += [t if sg > 0 else t[::-1] for t in q]
    return np.array(P, float), np.array(R, float), np.array(C, float), np.array(F), dict(v=v, js=js, ja=ja)

def capa_patron(nu=64, nv=62, top=.72, hem=2.05, La=1.28):
    th = (hem - top) / La / 2; r0 = top / 2 / th; a = np.linspace(-th, th, nu + 1); r = np.linspace(r0, r0 + La, nv + 1); A, R_ = np.meshgrid(a, r); rest = np.stack([np.sin(A) * R_, np.cos(A) * R_], -1).reshape(-1, 2); uv = np.stack(np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)), -1).reshape(-1, 2)
    i = np.arange((nu + 1) * (nv + 1)).reshape(nv + 1, nu + 1); F = []
    for j in range(nv):
        for k in range(nu):
            p, q, s, t = i[j, k], i[j, k + 1], i[j + 1, k + 1], i[j + 1, k]; F += [(p, t, s), (p, s, q)] if (j + k) % 2 else [(p, t, q), (q, t, s)]
    return rest, uv, np.array(F)

# ---- resumen en huesos ----
@njit(cache=True)
def _kabsch(a, b, w):
    W = w.sum() + 1e-12; ca = np.zeros(3); cb = np.zeros(3)
    for i in range(len(a)):
        for c in range(3): ca[c] += w[i] * a[i, c] / W; cb[c] += w[i] * b[i, c] / W
    H = np.zeros((3, 3))
    for i in range(len(a)):
        for c in range(3):
            for d in range(3): H[c, d] += w[i] * (a[i, c] - ca[c]) * (b[i, d] - cb[d])
    u, s, vt = np.linalg.svd(H); d = np.linalg.det(vt.T @ u.T); D = np.eye(3); D[2, 2] = 1. if d > 0 else -1.; R = vt.T @ D @ u.T; return R, cb - R @ ca

def huesos(X, X0, J, W, nb, it=7):
    """X (F,N,3) fotogramas, X0 reposo, J/W (N,4) pesos → (F,nb,4,4) transformaciones de piel"""
    F = len(X); out = np.zeros((F, nb, 4, 4)); out[..., 3, 3] = 1; idx = [np.where((J == b) & (W > 0)) for b in range(nb)]; H = np.concatenate([X0, np.ones((len(X0), 1))], 1)
    for f in range(F):
        S = out[f]
        for b, (i, k) in enumerate(idx):
            if len(i) < 3: S[b] = np.eye(4); continue
            R, t = _kabsch(X0[i], X[f][i], W[i, k]); S[b, :3, :3] = R; S[b, :3, 3] = t
        Q = np.stack([np.einsum('nij,nj->ni', S[J[:, k], :3], H) for k in range(4)], 1)
        for _ in range(it):
            for b, (i, k) in enumerate(idx):
                if len(i) < 3: continue
                w = W[i, k]; tot = (W[i][..., None] * Q[i]).sum(1); q = X[f][i] - tot + w[:, None] * Q[i, k]; R, t = _kabsch(X0[i], q / np.maximum(w, .02)[:, None], w * w); S[b, :3, :3] = R; S[b, :3, 3] = t; Q[i, k] = X0[i] @ R.T + t
    err = np.linalg.norm(np.einsum('nk,fnki->fni', W, np.stack([np.einsum('fnij,nj->fni', out[:, J[:, k], :3], H) for k in range(4)], 2)) - X, axis=-1); print('   error de los huesos: medio', round(err.mean() * 1e3, 1), 'mm · p95', round(np.percentile(err, 95) * 1e3, 1), 'mm'); return out

def rejilla(u, v, nu, nv):                    # pesos bilineales en una rejilla nu × nv (u, v en 0..1)
    a = np.clip(u, 0, 1) * (nu - 1); b = np.clip(v, 0, 1) * (nv - 1); i = np.minimum(a.astype(int), nu - 2); j = np.minimum(b.astype(int), nv - 2); s, t = a - i, b - j; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t)
    return np.stack([j * nu + i, j * nu + i + 1, (j + 1) * nu + i, (j + 1) * nu + i + 1], 1), np.stack([(1 - s) * (1 - t), s * (1 - t), (1 - s) * t, s * t], 1)
def bucle(X, n):                              # n fotogramas en bucle a partir de 2n: funde la segunda vuelta con la primera
    k = np.arange(n) / n; k = (k * k * (3 - 2 * k))[:, None, None]; return X[n:2 * n] * (1 - k) + X[:n] * k

# ---- simulaciones ----
def fluido(M, clip, fps, loop):               # puntos del cuerpo a 60 fps a partir de un clip
    W = clip; n = len(W); C = {}
    def pose(i):
        i = i % n if loop else min(max(i, 0), n - 1)
        if i not in C: C[i] = M.cuerpo(W[i])
        return C[i]
    def obst(f):
        u = f * fps / 60; i = int(np.floor(u)); k = u - i; A = pose(i)
        if k < 1e-6: return A
        B = pose(i + 1); return A[0] * (1 - k) + B[0] * k, A[1], A[2], A[3]
    return obst
def con(obst, P_de, T, th=.012):              # añade otra tela ya calculada como obstáculo
    def f(i): A = obst(i); P = P_de(i); n = normales(P, T); return np.concatenate([A[0], P]), np.concatenate([A[1], n]), np.concatenate([A[2], np.full(len(P), th)]), np.concatenate([A[3], np.full(len(P), .3)])
    return f

def viste(M, r, p0):                          # viste al hombre de pie y luego lo sienta en la silla
    P, R, C, F, inf = sobrevesta(); S = Tela(P, F, R, bend=.05, dens=.55); hip = r.bind[0][1, 3]; T0 = p0.T[0]; y0 = largo(np.array([0, 1.515, 0]))[1] + .085 - hip + T0[1]; S.x[:, 1] += y0; S.x[:, 2] += T0[2] - .01
    v = C[:, 2]; cinto = (v > .52) & (v < .575); E = S.E[S.nb:]; hz = cinto[E].all(1) & (abs(R[E[:, 0], 1] - R[E[:, 1], 1]) < 1e-6); L0 = S.L.copy(); from players_rig import mixR
    bind = np.array([r.loc[i][:3, :3] for i in range(len(KEEP))]); Rq = p0.R[0]; NF = 240; cache = {}
    def obst(f):
        k = np.clip((f - 45) / 110, 0, 1); k = k * k * (3 - 2 * k)
        if k not in cache: cache.clear(); cache[k] = M.cuerpo(r.fk(mixR(bind[None], Rq[None], k), T0[None])[0], sube=1.15 * (1 - k))
        return cache[k]
    print('  largo del cinto', S.L[S.nb:][hz].sum() / max(1, len(np.unique(v[cinto]))))
    def env(f):
        k = np.clip((f - 20) / 60, 0, 1); S.L[S.nb:][hz] = L0[S.nb:][hz] * (1 - .30 * k); return (0, -9.81 * min(1, f / 30), 0), (0, 0, 0), (0, 0, 0, 0)
    corre(S, obst, 40, env, sub=8, it=4, damp=.985, log='vestir'); W0 = r.fk(bind[None], T0[None])[0]; h = np.where((C[:, 2] < .035) & (abs(R[:, 0]) > .08))[0]; S.pin(h); S.piel0 = M.despega(S.x[h] + [0, .004, 0], W0)
    fo = lambda f: np.clip((f - 5) / 110, 0, 1); S0 = lambda k: r.fk(mixR(bind[None], Rq[None], k), T0[None])[0]; pinf = lambda f: M.pega(S.piel0, S0((lambda k: k * k * (3 - 2 * k))(fo(f))))
    corre(S, lambda f: obst(f + 40), NF - 40, lambda f: env(f + 40), pinf=pinf, sub=8, it=4, damp=.985, log='sentar'); S.inf = inf; S.C = C; S.R = R; S.cinto = cinto; return S

def cuello(M, r):                             # borde de la capa: puntos sobre los hombros, pegados al hueso Spine2
    n = 65; a = np.linspace(-2.25, 2.25, n); rx = .185 - .03 * (abs(a) / 2.25) ** 3; x = rx * np.sin(a); z = -.035 - .125 * np.cos(a) * np.where(np.cos(a) < 0, .95, 1.); B = M.bind; T = M.T[M.ok]; c = B[T].mean(1); y = []
    for q, w in zip(x, z):
        d = np.hypot(B[:, 0] - q, B[:, 2] - w); k = (d < .04) & (B[:, 1] > 1.3) & (M.W[:, IX['Head']] < .1); y.append(B[k][:, 1].max() if k.any() else np.nan)
    y = np.array(y); y = np.where(np.isnan(y), np.nanmax(y), y); from scipy.ndimage import gaussian_filter1d; y = gaussian_filter1d(y, 3); return np.stack([x, y + .035 + .006 * np.sin(np.arange(n) * 1.35), z + .008 * np.sin(np.arange(n) * 1.35)], 1)

def ambiente(nombre, kU=1., kT=1.):
    """gravedad y viento en ejes de la silla. El caballo cabecea y sube y baja: se nota en el peso aparente de la tela"""
    def env(f):
        t = f / 60
        if nombre in ('galope',):
            ph = t / .5; pit = np.radians(6) * np.sin(tau * ph); ay = -.022 * (tau / .5) ** 2 * np.sin(tau * ph + 2.2); U = 5.4 * kU; g = rot(X_, pit) @ np.array([0, -9.81 - ay, 0]); return g, rot(X_, pit) @ np.array([0, .30, -U]), (.30 * kT, 1.1 * kT, 1.0 * kT, (t / .5) % 1)
        if nombre == 'encabritado':
            k = np.interp(t, [0, .9, 1.9, 2.8, 9], [0, 1, 1, 0, 0]); k = k * k * (3 - 2 * k); a = np.radians(38) * k; return rot(X_, a) @ np.array([0, -9.81, 0]), rot(X_, a) @ np.array([.7 + .3 * np.sin(2 * t), .2, -3.5 - .6 * k]), (.35, .8, .7, (t * .8) % 1)
        return np.array([0, -9.81, 0]), np.array([.55 + .3 * np.sin(tau * t / 3), .1, -1.55 - .45 * np.sin(tau * t / 3 + 1)]), (.45, .45, .35, (t / 1.5) % 1)
    return env

def capa(M, r, W, sup):                       # la capa, sujeta por los hombros; empieza extendida hacia atrás y cae
    rest, uv, F = capa_patron(); cu = cuello(M, r); W0 = r.bind; top = M.despega(cu, W0); T0 = M.pega(top, W[0]); nu = 65; nv = len(uv) // nu; P = np.zeros((nv, nu, 3)); v = np.linspace(0, 1.28, nv)
    c = T0.mean(0); rad = (T0 - c) * [1, 0, 1]; rad /= np.linalg.norm(rad, axis=1, keepdims=True); D = rad * [.55, 0, .3] + [0, -.10, -.85]
    for j in range(nv): P[j] = T0 + D * v[j]
    S = Tela(P.reshape(-1, 3), F, rest, bend=.16, dens=.52); S.pin(np.arange(nu)); S.uv = uv; S.top = top; return S

def melena(M, r):                             # cortina de pelo alrededor de la nuca: rejilla 29 × 13, de sien a sien
    nu, nv, L = 29, 15, .430; a = np.linspace(-2.28, 2.28, nu); h = r.bind[IX['Head']][:3, 3]; e = r.bind[IX['LEye']][:3, 3]; y0 = e[1] + .012; zc = h[2] + .012
    x, z = .086 * np.sin(a), zc - .108 * np.cos(a); P = np.zeros((nv, nu, 3)); R_ = np.zeros((nv, nu, 3)); s = np.linspace(0, 1, nv)
    for j, t in enumerate(s): k = 1 + .42 * t ** .8; P[j] = np.stack([x * k, np.full(nu, y0 - t * L * .97), zc + (z - zc) * k], 1)
    P = P.reshape(-1, 3); i = np.arange(nu * nv).reshape(nv, nu); F = np.concatenate([np.stack([i[:-1, :-1], i[1:, :-1], i[:-1, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, 1:], i[1:, :-1], i[1:, 1:]], -1).reshape(-1, 3)]); uv = np.stack(np.meshgrid(np.linspace(0, 1, nu), s), -1).reshape(-1, 2)
    S = Tela(P, F, P, stretch=.9, bend=.12, dens=.55); hz = abs(uv[S.E[:, 0], 1] - uv[S.E[:, 1], 1]) < 1e-6; S.K[hz] *= .12; S.pin(np.arange(nu * 2)); S.uv = uv; S.h0 = P.copy(); return S

def simula(X, nombre):
    import pickle, __main__; __main__.Tela = Tela; r, d = rig(X); O, J = clips(r, X); M = Mundo(r, d); S = pickle.load(open(X + '/vest.pkl', 'rb')); q = O['quieto'][0].W; ob0 = fluido(M, q, 30, True); env0 = ambiente('quieto'); env = ambiente(nombre, .72, .7); p, fps, lp = O[nombre]; ob = fluido(M, p.W, fps, lp); wq = lambda f, W=q, fp=30, lo=True: W[int(round(f * fp / 60)) % len(W)] if lo else W[min(int(round(f * fp / 60)), len(W) - 1)]
    pre, blend, rec = {'quieto': (100, 0, 360), 'galope': (100, 40, 420), 'encabritado': (100, 0, 192)}[nombre]; asiento = {'quieto': 0, 'galope': 120, 'encabritado': 0}[nombre]; n1 = blend + asiento
    def cuerpo_en(f):                         # pose del cuerpo: reposo, transición y clip
        g = f - pre
        if g < 0 or nombre == 'quieto': return ob0(f)
        g -= n1
        if g >= 0 or blend == 0: return ob(max(g, 0))
        k = np.clip((g + n1) / blend, 0, 1); k = k * k * (3 - 2 * k); B = ob((g + n1 * 60) % 30 if lp else 0)
        if k >= 1: return B
        A = ob0(f); return A[0] * (1 - k) + B[0] * k, B[1], A[2], A[3]
    def lerpW(f):                             # lo mismo para los puntos sujetos (función de pegar)
        g = f - pre
        if g < 0 or nombre == 'quieto': return [(q, 30, True, f, 1.)]
        g -= n1
        if g >= 0 or blend == 0: return [(p.W, fps, lp, max(g, 0), 1.)]
        k = np.clip((g + n1) / blend, 0, 1); k = k * k * (3 - 2 * k); return [(q, 30, True, f, 1 - k), (p.W, fps, lp, (g + n1 * 60) % 30, k)]
    def pega(pw):
        def f_(f):
            out = 0
            for W, fp, lo, g, k in lerpW(f):
                u = g * fp / 60; i = int(np.floor(u)); t = u - i; n = len(W); a, b = (i % n, (i + 1) % n) if lo else (min(i, n - 1), min(i + 1, n - 1)); out = out + k * (M.pega(pw, W[a]) * (1 - t) + (M.pega(pw, W[b]) * t if t else 0))
            return out
        return f_
    def amb(f): g = f - pre; return env0(f) if g < 0 or nombre == 'quieto' else env(g if nombre != 'galope' else g % 30)
    N_ = pre + n1 + rec; g0 = 0
    A = corre(S, cuerpo_en, N_, amb, pinf=pega(S.piel0), sub=8, it=4, damp=.996, log=nombre + ' sobrevesta', graba=0); sv = lambda f: A[min(max(f, 0), len(A) - 1)]
    o2 = con(cuerpo_en, sv, S.T); K = capa(M, r, q, S); envc = env0 if nombre == 'quieto' else ambiente(nombre, 1.3 if nombre == 'galope' else 1.05); sep = np.zeros_like(K.x); sep[:, 0] = -(2 * K.uv[:, 0] - 1) * 7. * np.clip(K.uv[:, 1] * 1.6, 0, 1); sgx = np.sign((M.pega(K.top, q[0])[-1] - M.pega(K.top, q[0])[0])[0]); sep[:, 0] *= -sgx
    # la capa cae primero con el cuerpo quieto
    corre(K, lambda f: o2(0), 150, lambda f: ((0, -9.81, 0), (0, 0, -1.2), (.2, .2, .2, (f / 80) % 1)), pinf=lambda f: M.pega(K.top, q[0]), sub=8, it=5, damp=.992, log='capa cae', ex=sep * .6); ambc = lambda f: envc((f - pre) if nombre != 'galope' else (f - pre) % 30) if f >= pre else env0(f); B = corre(K, o2, N_, ambc, pinf=pega(K.top), sub=9, it=5, damp=.997, log=nombre + ' capa', ex=sep * (.6 if nombre == 'quieto' else 1.)); n = normales(B[0], K.T); print('   sentido de la capa', round(float((n * [0, .3, -1]).sum(1).mean()), 2))
    H = melena(M, r); fl = np.sign((n * [0, .3, -1]).sum(1).mean()); KT = K.T if fl > 0 else K.T[:, ::-1]; o3 = con(o2, lambda f: B[min(max(f, 0), len(B) - 1)], KT, .008); hp = (H.h0[H.pines], np.eye(len(KEEP))[np.full(len(H.pines), IX['Head'])])
    H.x = M.pega((H.h0, np.eye(len(KEEP))[np.full(len(H.h0), IX['Head'])]), q[0]); C = corre(H, o3, N_, amb, pinf=pega(hp), sub=8, it=5, damp=.985, drag=.22, log=nombre + ' melena')
    a = pre + n1; np.savez_compressed(f'{X}/sim-{nombre}.npz', vest=A[a:].astype(np.float32), capa=B[a:].astype(np.float32), pelo=C[a:].astype(np.float32), vestT=S.T, vestC=S.C, vestR=S.R, capaT=KT, capauv=K.uv, capaR=capa_patron()[0], peloT=H.T, pelouv=H.uv, pelo0=H.h0)

if __name__ == '__main__':
    X = sys.argv[1]; que = sys.argv[2]
    if que == 'viste':
        import pickle; r, d = rig(X); O, J = clips(r, X); S = viste(Mundo(r, d), r, O['quieto'][0]); pickle.dump(S, open(X + '/vest.pkl', 'wb'))
    else: simula(X, que)
