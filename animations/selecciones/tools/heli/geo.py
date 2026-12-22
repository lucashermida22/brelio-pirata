"""Geometría del helicóptero: superficies analíticas trianguladas con recortes reales (ventanas, puertas) y piezas sueltas.
Ejes del juego: Y arriba, +Z morro, +X izquierda del piloto. Origen en el eje del rotor, a media cabina. Metros."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.spatial import Delaunay, cKDTree
from matplotlib.path import Path as MPath


def srgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


class Mesh:
    """Acumula geometría: posición, normal, color sRGB, (rugosidad, metal) y uv."""
    def __init__(s): s.P, s.N, s.C, s.R, s.U, s.I, s.n = [], [], [], [], [], [], 0

    def add(s, P, N, I, col=(200, 200, 200), rm=(.5, 0.), uv=None):
        P = np.asarray(P, float); n = len(P)
        if N is None: N = vnormals(P, I)
        s.P.append(P); s.N.append(np.asarray(N, float))
        c = srgb(col) if isinstance(col, str) else np.asarray(col, float)
        s.C.append(np.broadcast_to(c, (n, 3)).copy() if c.ndim == 1 else c)
        r = np.asarray(rm, float); s.R.append(np.broadcast_to(r, (n, 2)).copy() if r.ndim == 1 else r)
        s.U.append(np.zeros((n, 2)) if uv is None else np.asarray(uv, float))
        s.I.append(np.asarray(I, int).reshape(-1, 3) + s.n); s.n += n
        return s

    def join(s, o, M=None):
        d = o.data(); P, N = d['P'], d['N']
        if M is not None:
            P = P @ M[:3, :3].T + M[:3, 3]; N = N @ np.linalg.inv(M[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
            I = d['I'][:, ::-1] if np.linalg.det(M[:3, :3]) < 0 else d['I']
        else: I = d['I']
        s.P.append(P); s.N.append(N); s.C.append(d['C']); s.R.append(d['R']); s.U.append(d['U']); s.I.append(I + s.n); s.n += len(P); return s

    def data(s):
        return dict(P=np.concatenate(s.P), N=np.concatenate(s.N), C=np.concatenate(s.C), R=np.concatenate(s.R), U=np.concatenate(s.U), I=np.concatenate(s.I))


def vnormals(P, I):
    I = np.asarray(I, int).reshape(-1, 3); a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    f = np.cross(b - a, c - a); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, I[:, k], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)


# ---- matrices ----
def T(x=0, y=0, z=0): m = np.eye(4); m[:3, 3] = x, y, z; return m
def S(x=1, y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.])
def R(ax, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); m = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]
    m[i, i] = m[j, j] = c; m[i, j] = -s; m[j, i] = s; return m


LOD = {'k': 1.}      # factor de segmentos (versión lejana)

# ---- piezas básicas ----
def rbox(hx, hy, hz, r=.01, k=None, **kw):
    """Caja de medias medidas (hx,hy,hz) con aristas redondeadas."""
    k = (1 if max(hx, hy, hz) < .2 else 2) if k is None else k; k = 1 if LOD['k'] < 1 else k; h = np.array([hx, hy, hz], float); r = min(r, h.min() * .999); m = Mesh()
    ang = np.tan(np.linspace(0, np.pi / 4, k + 1))
    for ax in range(3):
        for sg in (1, -1):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            def line(H): c = H - r; q = c + r * ang; return np.concatenate([-q[::-1], q]) if c > 1e-9 else np.concatenate([-q[::-1], q[1:]])
            a, b = line(h[u]), line(h[v]); A, B = np.meshgrid(a, b, indexing='ij'); p = np.empty(A.shape + (3,)); p[..., ax] = sg * h[ax]; p[..., u] = A; p[..., v] = B
            core = np.clip(p, -(h - r), h - r); d = p - core; n = d / np.linalg.norm(d, axis=-1, keepdims=True); q = core + n * r
            na, nb = A.shape; i = np.arange(na * nb).reshape(na, nb); a0, a1, a2, a3 = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
            I = np.concatenate([np.stack([a0, a1, a2], 1), np.stack([a0, a2, a3], 1)])
            m.add(q.reshape(-1, 3), n.reshape(-1, 3), I if sg > 0 else I[:, ::-1], **kw)
    return m


def grid_idx(a, b, closed=False):
    i = np.arange(a * b).reshape(a, b); j = np.concatenate([i, i[:, :1]], 1) if closed else i
    q = [j[:-1, :-1].ravel(), j[1:, :-1].ravel(), j[1:, 1:].ravel(), j[:-1, 1:].ravel()]
    return np.concatenate([np.stack([q[0], q[1], q[2]], 1), np.stack([q[0], q[2], q[3]], 1)])


def lathe(prof, seg=32, arc=360, **kw):
    """Perfil [(r,y)…] girado en torno a Y; las aristas vivas se duplican solas."""
    seg = max(6, int(seg * LOD['k'])); prof = np.asarray(prof, float); pts, nr = [], []
    d = np.diff(prof, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12; sn = np.stack([d[:, 1], -d[:, 0]], 1)
    for i in range(len(prof)):
        a, b = sn[max(i - 1, 0)], sn[min(i, len(sn) - 1)]
        if a @ b > .72: n = a + b; pts.append(prof[i]); nr.append(n / np.linalg.norm(n))
        else: pts += [prof[i]] * 2; nr += [a, b]
    pts, nr = np.array(pts), np.array(nr); th = np.radians(np.linspace(0, arc, seg + 1)); c, s = np.cos(th), np.sin(th)
    P = np.stack([pts[:, :1] * s, np.repeat(pts[:, 1:], seg + 1, 1), pts[:, :1] * c], -1); N = np.stack([nr[:, :1] * s, np.repeat(nr[:, 1:], seg + 1, 1), nr[:, :1] * c], -1)
    I = grid_idx(len(pts), seg + 1)[:, ::-1]
    U = np.stack(np.meshgrid(np.linspace(0, 1, len(pts)), np.linspace(0, 1, seg + 1), indexing='ij')[::-1], -1).reshape(-1, 2)
    P, N = P.reshape(-1, 3), N.reshape(-1, 3); a = P[I]; ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
    return Mesh().add(P, N, I[ar > 1e-12], uv=U, **kw)


def cyl(r, h, seg=20, r2=None, bev=.0, **kw):
    r2 = r if r2 is None else r2; b = bev
    return lathe([(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)] if b else [(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)], seg, **kw)


def sphere(r, seg=24, ring=14, a0=-90, a1=90, **kw):
    a = np.radians(np.linspace(a0, a1, ring + 1)); return lathe(np.stack([np.cos(a) * r, np.sin(a) * r], 1), seg, **kw)


def spline(pts, n):
    pts = np.asarray(pts, float); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1) ** .5)])
    from scipy.interpolate import CubicSpline
    c = CubicSpline(d, pts); p = c(np.linspace(0, d[-1], n * 8)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    return np.stack([np.interp(np.linspace(0, L[-1], n), L, p[:, k]) for k in range(3)], 1)


def tube(path, r, seg=12, caps=True, sect=None, **kw):
    """Tubo por una polilínea; r escalar o por punto. sect: perfil 2D alternativo [(a,b)…] cerrado."""
    seg = max(4, int(seg * LOD['k'])); p = np.asarray(path, float); n = len(p); r = np.broadcast_to(np.asarray(r, float), (n,))
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    u = np.cross(t[0], [0, 1, 0]); u = np.cross(t[0], [1, 0, 0]) if np.linalg.norm(u) < .1 else u; u /= np.linalg.norm(u); U = [u]
    for i in range(1, n): u = U[-1] - t[i] * (U[-1] @ t[i]); U.append(u / np.linalg.norm(u))
    U = np.array(U); V = np.cross(t, U)
    if sect is None:
        a = np.linspace(0, 2 * np.pi, seg, endpoint=False); q = np.stack([np.cos(a), np.sin(a)], 1); qn = q
    else:
        q = np.asarray(sect, float); d = np.roll(q, -1, 0) - np.roll(q, 1, 0); qn = np.stack([d[:, 1], -d[:, 0]], 1); qn /= np.linalg.norm(qn, axis=1, keepdims=True); seg = len(q)
    P = p[:, None] + (U[:, None] * q[None, :, :1] + V[:, None] * q[None, :, 1:]) * r[:, None, None]; N = U[:, None] * qn[None, :, :1] + V[:, None] * qn[None, :, 1:]
    I = grid_idx(n, seg, True)[:, ::-1]; m = Mesh().add(P.reshape(-1, 3), N.reshape(-1, 3), I, **kw)
    if caps:
        for e, sg in ((0, -1), (n - 1, 1)):
            Q = np.concatenate([P[e], p[e][None]]); j = np.arange(seg); f = np.stack([j, (j + 1) % seg, np.full(seg, seg)], 1)
            m.add(Q, np.broadcast_to(t[e] * sg, Q.shape), f if sg > 0 else f[:, ::-1], **kw)
    return m


def wing(root, tip, chord0, chord1, thick=.12, n=2, sweep=0, axis='x', k=16, **kw):
    """Perfil alar simétrico extruido de root a tip; cuerda hacia -Z."""
    a = np.linspace(0, np.pi, k); xc = (1 - np.cos(a)) / 2; yt = 5 * thick * (.2969 * np.sqrt(xc) - .126 * xc - .3516 * xc ** 2 + .2843 * xc ** 3 - .1036 * xc ** 4)
    c = np.concatenate([np.stack([xc, yt], 1), np.stack([xc[-2:0:-1], -yt[-2:0:-1]], 1)]); rows = []
    root, tip = np.asarray(root, float), np.asarray(tip, float)
    for f in np.linspace(0, 1, n):
        o = root + (tip - root) * f; ch = chord0 + (chord1 - chord0) * f; q = np.zeros((len(c), 3)); q[:, 2] = -c[:, 0] * ch - sweep * f; q[:, 1 if axis == 'x' else 0] = c[:, 1] * ch; rows.append(o + q)
    P = np.array(rows); I = grid_idx(n, len(c), True); m = Mesh()
    if (np.cross(P[1, 3] - P[0, 3], P[0, 4] - P[0, 3])[1 if axis == 'x' else 0] > 0) == False: I = I[:, ::-1]
    # orientación: que las normales miren hacia fuera
    Q = P.reshape(-1, 3); N = vnormals(Q, I); cen = np.repeat(P.mean(1), len(c), 0)
    if ((Q - cen) * N).sum() < 0: I = I[:, ::-1]; N = -N
    m.add(Q, N, I, **kw)
    for e in (0, n - 1):
        q = P[e]; cc = q.mean(0); j = np.arange(len(c)); f = np.stack([j, (j + 1) % len(c), np.full(len(c), len(c))], 1); nn = (P[-1].mean(0) - P[0].mean(0)) * (1 if e else -1); nn /= np.linalg.norm(nn)
        w = np.cross(q[1] - q[0], cc - q[0]) @ nn; m.add(np.concatenate([q, cc[None]]), np.broadcast_to(nn, (len(q) + 1, 3)), f if w > 0 else f[:, ::-1], **kw)
    return m


# ---- contornos ----
def fillet(poly, r, step=.012):
    """Polígono cerrado con esquinas redondeadas (r escalar o por vértice), muestreado cada `step`."""
    p = np.asarray(poly, float); n = len(p); r = np.broadcast_to(np.asarray(r, float), (n,)); out = []
    for i in range(n):
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]; u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u /= lu; v /= lv
        ang = np.arccos(np.clip(u @ v, -1, 1)); d = min(r[i] / np.tan(ang / 2), lu * .48, lv * .48); q0, q1 = b + u * d, b + v * d; k = max(int(d * 1.6 / step), 3)
        t = np.linspace(0, 1, k)[:, None]; w = np.sin(ang / 2) if ang > .3 else .3; den = (1 - t) ** 2 + 2 * t * (1 - t) * w + t ** 2; out.append(((1 - t) ** 2 * q0 + 2 * t * (1 - t) * w * b + t ** 2 * q1) / den)
    q = np.concatenate(out); q = np.concatenate([q, q[:1]]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); m = max(int(L[-1] / step), 8); e = np.linspace(0, L[-1], m, endpoint=False)
    return np.stack([np.interp(e, L, q[:, 0]), np.interp(e, L, q[:, 1])], 1)


# ---- superficie por secciones con carta casi isométrica (s = largo, t = arco desde la línea superior) ----
class Loft:
    def __init__(self, z, pts, K=900, M=501):
        """z: (K,), pts: (K,M,2) contorno (x,y) de cada sección, de -1 a +1 (0 = arriba en el centro), ya a paso de arco uniforme."""
        self.z, self.xy = z, pts; K, M = pts.shape[:2]; self.K, self.M = K, M
        seg = np.linalg.norm(np.diff(pts, axis=1), axis=2).sum(1); self.per = seg / 2
        r = seg / (2 * np.pi); ds = np.hypot(np.diff(z), np.diff(r)); self.s = np.concatenate([[0], np.cumsum(ds)])
        G = np.concatenate([pts, np.repeat(z[:, None, None], M, 1)], 2); self.G = G
        du = np.gradient(G, axis=0); dv = np.gradient(G, axis=1); N = np.cross(dv, du); L = np.linalg.norm(N, axis=2, keepdims=True); N = N / np.maximum(L, 1e-12)
        c = G[:, :, :2] - G[:, :, :2].mean(1, keepdims=True)
        if (N[K // 2, :, :2] * c[K // 2]).sum() < 0: N = -N
        self.Nn = N

    def _look(self, A, s, f):
        i = np.interp(s, self.s, np.arange(self.K)); j = (np.clip(f, -1, 1) + 1) / 2 * (self.M - 1)
        return np.stack([map_coordinates(A[..., k], [i, j], order=1, mode='nearest') for k in range(A.shape[2])], -1)

    def at(self, st):
        """carta (s,t) → posición, normal"""
        st = np.asarray(st, float); h = np.interp(st[..., 0], self.s, self.per); f = st[..., 1] / np.maximum(h, 1e-6)
        P = self._look(self.G, st[..., 0], f); N = self._look(self.Nn, st[..., 0], f); return P, N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)

    def s_of_z(self, z): return np.interp(-np.asarray(z), -self.z, self.s)

    def side(self, zy, sg):
        """puntos (z,y) vistos de lado → carta"""
        zy = np.asarray(zy, float); out = []
        for z, y in zy:
            k = np.interp(-z, -self.z, np.arange(self.K)); a = int(k); b = min(a + 1, self.K - 1); c = self.G[a] + (self.G[b] - self.G[a]) * (k - a); h = c[self.M // 2:, 1]; m = np.minimum.accumulate(h)
            j = np.interp(-y, -m, np.arange(len(m))) / (len(m) - 1); out.append((np.interp(k, np.arange(self.K), self.s), sg * j * np.interp(k, np.arange(self.K), self.per)))
        return np.array(out)

    def top(self, zf):
        """puntos (z, fracción de arco -1..1) → carta"""
        zf = np.asarray(zf, float); s = self.s_of_z(zf[:, 0]); return np.stack([s, zf[:, 1] * np.interp(s, self.s, self.per)], 1)

    def tri(self, h, outlines, s0=0, s1=None, fine=None, half=0):
        """Triangula la carta respetando los contornos. Devuelve puntos (s,t), triángulos y, por triángulo, índice de contorno (-1 = chapa)."""
        s1 = self.s[-1] if s1 is None else s1; rows = []; s = s0 + 1e-4; per = lambda q: np.interp(q, self.s, self.per); i = 0; edge = []
        while s <= s1 + 1e-6:
            hh = h * (fine(s) if fine else 1); w = per(s); n = max(int(np.ceil(w / hh)), 2); f = np.linspace(-1, 1, 2 * n + 1)
            if i % 2: f = np.concatenate([[-1], (f[:-1] + f[1:]) / 2, [0], [1]]) if half else np.concatenate([[-1], (f[:-1] + f[1:]) / 2, [1]])
            rows.append(np.stack([np.full(len(f), s), f * w], 1)); edge.append((np.abs(f) == 1) | (i == 0) | ((f == 0) & bool(half))); s += hh * .87; i += 1
        f = np.linspace(-1, 1, 2 * max(int(np.ceil(per(s1) / h)), 2) + 1); rows.append(np.stack([np.full(len(f), s1), f * per(s1)], 1)); edge.append(np.ones(len(f), bool))
        P = np.concatenate(rows); E = np.concatenate(edge); O = np.concatenate(outlines) if outlines else np.zeros((0, 2))
        if len(O):
            d, _ = cKDTree(O).query(P); hh = np.array([h * (fine(q) if fine else 1) for q in P[:, 0]]); keep = (d > .55 * hh) | (E & (d > .1 * hh)); P = P[keep]
            P = np.concatenate([P, O])
        D = Delaunay(P + np.random.default_rng(1).uniform(-1, 1, P.shape) * 2e-5); t = D.simplices; c = P[t].mean(1); inside = np.abs(c[:, 1]) <= per(c[:, 0]) * 1.0005; t, c = t[inside], c[inside]
        a = P[t]; ar = (a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 1, 1] - a[:, 0, 1]) * (a[:, 2, 0] - a[:, 0, 0]); ok = np.abs(ar) > 1e-9; t, c, ar = t[ok], c[ok], ar[ok]; t[ar < 0] = t[ar < 0][:, ::-1]
        lab = np.full(len(t), -1)
        for k, o in enumerate(outlines): lab[MPath(o).contains_points(c)] = k
        return P, t, lab

    def orient(self, Q, t):
        P, N = self.at(Q); f = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); s = (f * N[t[:, 0]]).sum(); return t if s > 0 else t[:, ::-1]


def compact(Q, t):
    u, inv = np.unique(t.ravel(), return_inverse=True); return Q[u], inv.reshape(-1, 3)


def sections(z, top, bot, hw, ym, nu, nl, M=501):
    """Superelipse por estación, remuestreada a arco uniforme, simétrica."""
    a = np.linspace(0, np.pi, 1400); c, s = np.cos(a), np.sin(a); out = np.empty((len(z), M, 2)); m = M // 2
    for i in range(len(z)):
        up = c >= 0; n = np.where(up, nu[i], nl[i]); x = hw[i] * np.abs(s) ** (2 / n); y = np.where(up, ym[i] + (top[i] - ym[i]) * np.abs(c) ** (2 / n), ym[i] - (ym[i] - bot[i]) * np.abs(c) ** (2 / n))
        L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))]); e = np.linspace(0, L[-1], m + 1); xx, yy = np.interp(e, L, x), np.interp(e, L, y)
        out[i, m:, 0] = xx; out[i, m:, 1] = yy; out[i, :m + 1, 0] = -xx[::-1]; out[i, :m + 1, 1] = yy[::-1]
    return out


def curve(q, keys, sig=0):
    k = np.array(keys, float); o = np.argsort(k[:, 0]); y = PchipInterpolator(k[o, 0], k[o, 1])(q); return gaussian_filter1d(y, sig, mode='nearest') if sig else y
