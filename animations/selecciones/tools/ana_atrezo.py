#!/usr/bin/env python3
"""Decorados de «Ana» (ana/atrezo.js) y letras de oro (ana/oro.js). Necesita bpy, numpy, scipy, shapely y triangle.
~/venv/bin/python animations/selecciones/tools/ana_atrezo.py [sala|corona|gorros|cosas|letras|texturas|todo]  → assets/ana-atrezo*.pack y ana-atrezo-*.webp
Metros, Y arriba, el frente mira a +Z. Color de vértice según la malla (ver cada función); el canal A es siempre la oclusión horneada."""
import os, sys, math, json, pickle
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import bpy  # noqa: F401
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import shapely, shapely.geometry as sg, shapely.ops as so, shapely.affinity as sa
import triangle as trg
AS = os.path.join(AQUI, '..', 'assets'); R = np.random.default_rng(11); PI = math.pi
V = lambda *a: np.array(a, float)
def nz(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def cruz(a, b): return a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
def suave(a, b, x): k = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)

# ── ruido de valor 3D, para abolladuras y pliegues ──
_T = np.random.default_rng(3).random((32, 32, 32))
def ruido(p):
    p = np.asarray(p, float); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); s = 0
    for k in range(8):
        d = np.array([k & 1, k >> 1 & 1, k >> 2]); w = np.prod(np.where(d, f, 1 - f), -1); q = (i + d) % 32; s = s + w * _T[q[..., 0], q[..., 1], q[..., 2]]
    return s * 2 - 1

# ── malla: P, N, U, C, I ──
class Malla:
    def __init__(s): s.P, s.N, s.U, s.C, s.I, s.n = [], [], [], [], [], 0
    def mete(s, p, n, i, u=None, c=(1, 1, 1)):
        p = np.asarray(p, float).reshape(-1, 3); m = len(p); c = np.asarray(c, float); c = np.tile(c, (m, 1)) if c.ndim == 1 else c
        s.P.append(p); s.N.append(nz(np.asarray(n, float).reshape(-1, 3))); s.U.append(np.zeros((m, 2)) if u is None else np.asarray(u, float).reshape(-1, 2) if np.ndim(u) > 1 else np.tile(np.asarray(u, float), (m, 1))); s.C.append(np.concatenate([c[:, :3], np.ones((m, 1))], 1)); s.I.append(np.asarray(i, int).reshape(-1, 3) + s.n); s.n += m; return s
    def suma(s, o, M=None, c=None, u=None):
        p, n, uu, cc, i = o.todo(); 
        if M is not None: p, n, i = mueve(p, n, i, M)
        if c is not None: cc = np.tile(np.array([*c, 1.]), (len(p), 1))
        if u is not None: uu = np.tile(np.asarray(u, float), (len(p), 1))
        s.P.append(p); s.N.append(n); s.U.append(uu); s.C.append(cc); s.I.append(i + s.n); s.n += len(p); return s
    def todo(s): return np.concatenate(s.P), np.concatenate(s.N), np.concatenate(s.U), np.concatenate(s.C), np.concatenate(s.I)
def mueve(p, n, i, M):
    A = M[:3, :3]; q = p @ A.T + M[:3, 3]; m = nz(n @ np.linalg.inv(A)); return q, m, (i[:, ::-1] if np.linalg.det(A) < 0 else i)
def T(x=0, y=0, z=0): M = np.eye(4); M[:3, 3] = [x, y, z]; return M
def S(x, y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.])
def G(e, a):
    a = math.radians(a); c, s = math.cos(a), math.sin(a); M = np.eye(4); j, k = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[e]; M[j, j] = M[k, k] = c; M[k, j] = s; M[j, k] = -s; return M
def pieza(f, *a, **k): m = Malla(); f(m, *a, **k); return m

def normales(P, I, ang=40, soldar=1e-5):
    """Normales suaves con arista viva por encima de `ang` grados: devuelve P, N, I (duplica vértices) y el índice de origen."""
    P = np.asarray(P, float); I = np.asarray(I, int); a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; F = np.cross(b - a, c - a); ar = np.linalg.norm(F, axis=1); ok = ar > 1e-14; I, F, ar = I[ok], F[ok], ar[ok]; fn = F / ar[:, None]
    _, w = np.unique(np.round(P / soldar).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); fv = w[I]; por = {}
    for t in range(len(I)):
        for v in fv[t]: por.setdefault(v, []).append(t)
    cs = math.cos(math.radians(ang)); NI = np.empty_like(I); clave = {}; oP, oN, org = [], [], []
    for t in range(len(I)):
        for k in range(3):
            L = por[fv[t, k]]; d = fn[L] @ fn[t]; g = [L[j] for j in range(len(L)) if d[j] >= cs]; n = (F[g]).sum(0); n = n / (np.linalg.norm(n) or 1); q = (I[t, k], *np.round(n * 200).astype(int))
            if q not in clave: clave[q] = len(oP); oP.append(P[I[t, k]]); oN.append(n); org.append(I[t, k])
            NI[t, k] = clave[q]
    return np.array(oP), np.array(oN), NI, np.array(org)

# ── primitivas ──
def rejilla(m, nu, nv, f, c=(1, 1, 1), u=None, ang=None, flip=False, cerrada=False, hacia=None):      # hacia: 'y' (arriba) o 'c' (hacia fuera del origen) corrige el lado
    a, b = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); a, b = a.ravel(), b.ravel(); p = np.asarray(f(a, b), float); p = p.T if p.shape[0] == 3 and p.shape[1] != 3 else p
    g = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]).ravel(); I = np.stack([g, g + 1, g + nu + 2, g, g + nu + 2, g + nu + 1], 1).reshape(-1, 3); I = I[:, ::-1] if flip else I
    F = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]]); n = np.zeros_like(p)
    if hacia and (F * (V(0, 1, 0) if hacia == 'y' else p[I].mean(1))).sum() < 0: I, F = I[:, ::-1], -F
    for k in range(3): np.add.at(n, I[:, k], F)
    _, w = np.unique(np.round(p / 1e-6).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); s = np.zeros((w.max() + 1, 3)); np.add.at(s, w, n); n = s[w]      # cose costuras y polos
    uv = np.stack([a, b], 1) if u is None else (np.asarray(u(a, b)).T if callable(u) else u); cc = np.asarray(c(a, b)).T if callable(c) else c
    A = np.linalg.norm(F, axis=1) > 1e-13; m.mete(p, n, I[A], uv, cc)
def torno(m, pts, seg=32, c=(1, 1, 1), u=None, ang=35, a0=0, a1=2 * PI, k=None):      # pts [(r, y)…] de abajo arriba (con normal hacia fuera)
    pts = np.asarray(pts, float); n = len(pts); a = np.linspace(a0, a1, seg + 1); P = np.stack([np.sin(a)[None] * pts[:, :1], np.tile(pts[:, 1:], (1, seg + 1)), np.cos(a)[None] * pts[:, :1]], -1).reshape(-1, 3)
    d = np.diff(pts, axis=0); sn = nz(np.stack([d[:, 1], -d[:, 0]], 1)); sg_ = []           # normal por tramo; se duplica el anillo donde hay arista
    fila = []; nn = []
    for i in range(n):
        A = sn[i - 1] if i else sn[0]; B = sn[i] if i < n - 1 else sn[-1]
        if A @ B >= math.cos(math.radians(ang)): fila.append(i); nn.append(nz(A + B)); sg_.append((len(fila) - 1, len(fila) - 1))
        else: fila += [i, i]; nn += [A, B]; sg_.append((len(fila) - 2, len(fila) - 1))
    q, h = [], []; L = np.concatenate([[0], np.cumsum(np.linalg.norm(d, axis=1))])
    for i, nr in zip(fila, nn): q.append(P[i * (seg + 1):(i + 1) * (seg + 1)]); h.append(np.stack([np.sin(a) * nr[0], np.full(seg + 1, nr[1]), np.cos(a) * nr[0]], 1))
    I = []
    for i in range(n - 1): x, y = sg_[i][1] * (seg + 1), sg_[i + 1][0] * (seg + 1); g = np.arange(seg); I.append(np.stack([x + g, x + g + 1, y + g + 1, x + g, y + g + 1, y + g], 1).reshape(-1, 3))
    q = np.concatenate(q); I = np.concatenate(I); A = np.linalg.norm(np.cross(q[I[:, 1]] - q[I[:, 0]], q[I[:, 2]] - q[I[:, 0]]), axis=1) > 1e-12
    uv = np.concatenate([np.stack([a / (2 * PI), np.full(seg + 1, L[i])], 1) for i in fila]) if u is None else u; m.mete(q, np.concatenate(h), I[A], uv, c)
def bola(m, r, p=(0, 0, 0), s=16, t=10, c=(1, 1, 1), u=None, e=(1, 1, 1)):
    b = np.linspace(-PI / 2, PI / 2, t + 1); k = Malla(); torno(k, np.stack([np.cos(b) * r, np.sin(b) * r], 1), s, ang=180); m.suma(k, T(*p) @ S(*e), c, u)
def media(m, r, h, s=14, t=5, c=(1, 1, 1), u=None): b = np.linspace(0, PI / 2, t + 1); torno(m, np.stack([np.cos(b) * r, np.sin(b) * h], 1), s, c, u, ang=180)      # cúpula hacia +Y
def tubo(m, cam, r, s=8, c=(1, 1, 1), u=None, cerrado=False, tapas=True, sec=None):      # r número o función de 0..1; sec: perfil [(x,y)…] sin radio
    C = np.asarray(cam, float); n = len(C); t = nz(np.gradient(C, axis=0)) if not cerrado else nz(np.roll(C, -1, 0) - np.roll(C, 1, 0)); up = V(0, 1, 0) if abs(t[0] @ V(0, 1, 0)) < .95 else V(1, 0, 0); B = nz(np.cross(up, t[0])); P, N = [], []; a = np.linspace(0, 2 * PI, s + 1)
    q = np.stack([np.cos(a), np.sin(a)], 1) if sec is None else np.concatenate([sec, sec[:1]]); s = len(q) - 1; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); U = []; qn = q if sec is None else np.stack([np.gradient(q[:, 1]), -np.gradient(q[:, 0])], 1)
    for i in range(n): B = nz(B - t[i] * (B @ t[i])); D = np.cross(t[i], B); k = r(i / (n - 1)) if callable(r) else r; P.append(C[i] + (B * q[:, :1] + D * q[:, 1:]) * k); N.append(B * qn[:, :1] + D * qn[:, 1:]); U.append(np.stack([np.linspace(0, 1, s + 1), np.full(s + 1, L[i])], 1))
    I = []; g = np.arange(s)
    for i in range(n - (0 if cerrado else 1)): x, y = i * (s + 1), (i + 1) % n * (s + 1); I.append(np.stack([x + g, x + g + 1, y + g + 1, x + g, y + g + 1, y + g], 1).reshape(-1, 3))
    m.mete(np.concatenate(P), np.concatenate(N), np.concatenate(I), np.concatenate(U) if u is None else u, c)
    if tapas and not cerrado:
        for i, sg0 in ((0, -1), (n - 1, 1)): p = np.concatenate([[C[i]], P[i][:-1]]); g = np.arange(s); J = np.stack([0 * g, 1 + g, 1 + (g + 1) % s], 1); m.mete(p, np.tile(t[i] * sg0, (s + 1, 1)), J if sg0 > 0 else J[:, ::-1], (0, 0) if u is None else u, c)
def caja(m, w, h, d, b=.004, M=None, c=(1, 1, 1), eje=0, u0=None):       # caja con chaflán y normales de cara: redondea el brillo. uv en metros con la veta (v) a lo largo de `eje`
    H = V(w, h, d) / 2; b = min(b, H.min() * .9); P, N, U, I, C = [], [], [], [], []; o = 0; u0 = R.random(2) * 7 if u0 is None else np.asarray(u0, float); vt = {}
    for e in range(3):
        for s in (-1, 1):
            j, k = (e + 1) % 3, (e + 2) % 3; n = np.zeros(3); n[e] = s
            for q, (x, y) in enumerate([(-1, -1), (1, -1), (1, 1), (-1, 1)]):
                p = np.zeros(3); p[e] = s * H[e]; p[j] = x * (H[j] - b); p[k] = y * (H[k] - b); P.append(p); N.append(n); vt[(e, s, x if j < k else y, y if j < k else x)] = o + q
                L = eje if e != eje else j; W = [z for z in range(3) if z not in (e, L)][0]; U.append([p[W] + u0[0] + e * .37, p[L] + u0[1]])
            I += [[o, o + 1, o + 2], [o, o + 2, o + 3]] if s > 0 else [[o, o + 2, o + 1], [o, o + 3, o + 2]]; o += 4
    P = np.array(P)
    def quad(a, b_, c_, d_):
        n = np.cross(P[b_] - P[a], P[c_] - P[a]); q = [a, b_, c_, d_] if n @ (P[a] + P[c_]) > 0 else [a, d_, c_, b_]; I.extend([[q[0], q[1], q[2]], [q[0], q[2], q[3]]])
    for e in range(3):                                   # chaflanes a lo largo del eje e
        j, k = [z for z in range(3) if z != e]
        for x in (-1, 1):
            for y in (-1, 1):
                A = lambda s: vt[(j, x, *( (s, y) if e < k else (y, s)))]; B = lambda s: vt[(k, y, *((s, x) if e < j else (x, s)))]; quad(A(-1), A(1), B(1), B(-1))
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1):
                a, b_, c_ = vt[(0, x, y, z)], vt[(1, y, x, z)], vt[(2, z, x, y)]; n = np.cross(P[b_] - P[a], P[c_] - P[a]); I.append([a, b_, c_] if n @ V(x, y, z) > 0 else [a, c_, b_])
    k = Malla().mete(P, N, I, U, c); m.suma(k, M)
def bez(*p, n=10):      # bézier cúbica
    p = [np.asarray(q, float) for q in p]; t = np.linspace(0, 1, n + 1)[:, None]; return p[0] * (1 - t) ** 3 + 3 * p[1] * t * (1 - t) ** 2 + 3 * p[2] * t * t * (1 - t) + p[3] * t ** 3
def trazo(cam, anchos):        # trazo de grosor variable → polígono
    c = np.asarray(cam, float); t = nz(np.gradient(c, axis=0)); n = np.stack([-t[:, 1], t[:, 0]], 1); w = np.interp(np.linspace(0, 1, len(c)), np.linspace(0, 1, len(anchos)), anchos)[:, None] / 2; q = sg.Polygon(np.concatenate([c + n * w, (c - n * w)[::-1]])).buffer(0); return so.unary_union([q, sg.Point(c[0]).buffer(w[0, 0]), sg.Point(c[-1]).buffer(w[-1, 0])])
def relieve(m, poly, perfil, paso, fondo=0., c=(1, 1, 1), u=None, dorso=True, ang=50, f=None, tri=None, mitra=True):
    """Relieve a partir de una silueta: perfil = [(distancia al borde hacia dentro, altura z)…]; el primero es el borde y la pared baja hasta z = fondo. f(P) deforma al final."""
    poly = poly if isinstance(poly, sg.MultiPolygon) else sg.MultiPolygon([poly]); dmax = perfil[-1][0]; zs = np.array(perfil, float); m0 = Malla()
    for pg in poly.geoms:
        pg = sg.polygon.orient(pg.simplify(paso * .02)); V2, E = [], []; bordes = []
        def anillo(r, borde=False):
            q = np.asarray(sg.LineString(r).segmentize(paso).coords)[:-1]
            if len(q) < 3: return
            o = len(V2); V2.extend(q); E.extend([[o + i, o + (i + 1) % len(q)] for i in range(len(q))]); borde and bordes.append((o, len(q)))
        for r in (pg.exterior, *pg.interiors): anillo(r, True)
        for d, _ in perfil[1:]:
            g = pg.buffer(-d, join_style='mitre' if mitra else 'round', mitre_limit=4)
            for h in (g.geoms if hasattr(g, 'geoms') else [g]):
                if h.is_empty or h.area < paso * paso * .3: continue
                h = h.simplify(paso * .05); [anillo(r) for r in (h.exterior, *h.interiors)]
        d = dict(vertices=np.round(np.array(V2), 9), segments=np.array(E)); 
        if len(pg.interiors): d['holes'] = np.array([sg.Polygon(r).representative_point().coords[0] for r in pg.interiors])
        t = trg.triangulate(d, 'pq20a%.12f' % (tri or paso * paso * 1.1) + 'Y'); v = t['vertices']; I = t['triangles']; sd = shapely.distance(shapely.points(v), pg.boundary); z = np.interp(sd, zs[:, 0], zs[:, 1]); P = np.column_stack([v, z]); a = P[I]; s = cruz(a[:, 1, :2] - a[:, 0, :2], a[:, 2, :2] - a[:, 0, :2]) < 0; I[s] = I[s][:, ::-1]
        PP, II = [P], [I]; o = len(P)
        for b0, nb in bordes:                      # pared
            q = P[b0:b0 + nb]; PP += [q, q * V(1, 1, 0) + V(0, 0, fondo)]; g = np.arange(nb); h = (g + 1) % nb; II.append(np.stack([o + g, o + nb + g, o + nb + h, o + g, o + nb + h, o + h], 1).reshape(-1, 3)); o += 2 * nb
        if dorso:
            db = dict(vertices=np.array(V2)[:sum(n for _, n in bordes)], segments=np.concatenate([[[b0 + i, b0 + (i + 1) % n] for i in range(n)] for b0, n in bordes])); 
            if 'holes' in d: db['holes'] = d['holes']
            tb = trg.triangulate(db, 'pY'); vb = tb['vertices']; J = tb['triangles']; a = vb[J]; s = cruz(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]) > 0; J[s] = J[s][:, ::-1]; PP.append(np.column_stack([vb, np.full(len(vb), fondo)])); II.append(J + o)
        P = np.concatenate(PP); I = np.concatenate(II); a = P[I[:len(II[0]) + 1]]; 
        # la pared puede salir del revés según el sentido del anillo: se orienta con el volumen
        k = len(II[0]); W = II[1:-1] if dorso else II[1:]; j = k
        for w in W:
            q = P[w]; fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); c0 = q.mean(1); e = 1e-3 * paso; dentro = shapely.contains_xy(pg, c0[:, 0] + fn[:, 0] / (np.linalg.norm(fn, axis=1) + 1e-15) * paso * .02, c0[:, 1] + fn[:, 1] / (np.linalg.norm(fn, axis=1) + 1e-15) * paso * .02); x = I[j:j + len(w)]; x[dentro] = x[dentro][:, ::-1]; I[j:j + len(w)] = x; j += len(w)
        xy = P[:, :2].copy(); P2 = f(P) if f else P; q, n, I, org = normales(P2, I, ang); m0.mete(q, n, I, xy[org] if u is None else u, c)
    m.suma(m0); return m

# ── paquete compacto «ATR1» (gzip): cada canal va en diferencias y en planos de bytes. Lo lee ana/atrezo-paquete.js ──
def escribe(path, mallas, extras=None, pb=14, nb=10, ub=13):
    import gzip, struct
    J, B = dict(m={}, x=extras or {}), bytearray()
    def plano(v, dos=True):            # enteros → zigzag de la diferencia → byte bajo y byte alto
        v = np.asarray(v, np.int64); d = np.diff(v, prepend=0); z = np.where(d < 0, -2 * d - 1, 2 * d).astype(np.uint32); B.extend((z & 255).astype(np.uint8).tobytes()); dos and B.extend((z >> 8).astype(np.uint8).tobytes())
    for n, m in mallas.items():
        I = np.asarray(m['index']).reshape(-1, 3); c = I.mean(1); I = I.ravel().astype(int); u, pr = np.unique(I, return_index=True); orden = u[np.argsort(pr)]; mapa = np.full(len(m['position']), -1); mapa[orden] = np.arange(len(orden)); I = mapa[I]; P = np.asarray(m['position'], float)[orden]; N = nz(np.asarray(m['normal'])[orden]); lo, s = P.min(0), np.maximum(np.ptp(P, axis=0), 1e-6); k = dict(n=len(P), i=len(I), lo=lo.round(6).tolist(), s=s.round(6).tolist(), o=len(B)); nb_ = m.get('nb', nb); k['nb'] = nb_
        for j in range(3): plano(np.round((P[:, j] - lo[j]) / s[j] * (2 ** pb - 1)))
        o = N / np.abs(N).sum(1, keepdims=True); e = np.where(o[:, 1:2] < 0, (1 - np.abs(o[:, [2, 0]])) * np.where(o[:, [0, 2]] >= 0, 1, -1), o[:, [0, 2]])
        for j in range(2): plano(np.round((e[:, j] * .5 + .5) * (2 ** nb_ - 1)))
        if 'uv' in m:
            U = np.asarray(m['uv'], float)[orden]; a, b = U.min(0), np.maximum(np.ptp(U, axis=0), 1e-6); k['u'] = [*a.round(6).tolist(), *b.round(6).tolist()]
            for j in range(2): plano(np.round((U[:, j] - a[j]) / b[j] * (2 ** ub - 1)))
        if 'color' in m:
            C = np.asarray(m['color'])[orden]; k['c'] = 1; C[:, 3] = np.minimum(np.round(C[:, 3] / 4) * 4, 255)
            for j in range(4): plano(C[:, j])
        tope, z = 0, np.empty(len(I), int)
        for j, v in enumerate(I.tolist()): z[j] = tope - v; tope += v == tope
        B.extend((z & 255).astype(np.uint8).tobytes()); B.extend((z >> 8).astype(np.uint8).tobytes()); J['m'][n] = k
    J['pb'], J['ub'] = pb, ub; js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); raw = b'ATR1' + struct.pack('<I', len(js)) + js + bytes(B); open(path, 'wb').write(gzip.compress(raw, 9)); print(os.path.basename(path), round(os.path.getsize(path) / 1024), 'KB', {n: (k['n'], k['i'] // 3) for n, k in J['m'].items()})

# ── oclusión por rayos ──
_h = np.array([[(i + .5) / 72, (i * .61803398875) % 1] for i in range(72)])
def ocluye(M, otros=(), dist=.3, suelo=None, pot=1., n=72, sesgo=None):
    """Hornea la oclusión en el canal A de cada malla de la lista M (todas se hacen sombra entre sí)."""
    Q = [x.todo() for x in (*M, *otros)]; o = 0; P, I = [], []
    for q in Q: P.append(q[0]); I.append(q[4] + o); o += len(q[0])
    if suelo is not None: P.append(V(-50, suelo, -50, 50, suelo, -50, 50, suelo, 50, -50, suelo, 50).reshape(4, 3)); I.append(np.array([[0, 2, 1], [0, 3, 2]]) + o)
    b = BVHTree.FromPolygons(np.concatenate(P).tolist(), np.concatenate(I).tolist()); st, ct = np.sqrt(_h[:n, 0]), np.sqrt(1 - _h[:n, 0]); L = np.stack([st * np.cos(2 * PI * _h[:n, 1]), st * np.sin(2 * PI * _h[:n, 1]), ct], 1); e = sesgo or dist * .008
    for x, q in zip(M, Q):
        p, nn, uu, cc, ii = q; k, ix = np.unique(np.round(np.concatenate([p / 1e-5, nn * 50], 1)).astype(np.int64), axis=0, return_index=True); inv = np.unique(np.round(np.concatenate([p / 1e-5, nn * 50], 1)).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); r = np.empty(len(ix))
        for j, v in enumerate(ix):
            nv = nn[v]; t = nz(np.cross(V(0, 1, 0) if abs(nv[1]) < .9 else V(1, 0, 0), nv)); w = np.cross(nv, t); D = L[:, :1] * t + L[:, 1:2] * w + L[:, 2:] * nv; og = Vector(p[v] + nv * e); s = 0.
            for d in D:
                h = b.ray_cast(og, Vector(d), dist)[3]
                if h is not None: s += 1 - (h / dist) ** 2
            r[j] = (1 - s / len(D)) ** pot
        cc[:, 3] = r[inv]; x.P, x.N, x.U, x.C, x.I = [p], [nn], [uu], [cc], [ii]
def saca(m, uv=True, col=True, nb=10):
    p, n, u, c, i = m.todo(); d = dict(position=p, normal=n, index=i.astype(np.uint32), nb=nb); 
    if uv: d['uv'] = u
    if col: d['color'] = np.clip(np.round(c * 255), 0, 255)
    return d

# ══ 1 · la sala: 14 × 6 m, arquería ciega con banco corrido, cañón sobre imposta y ventana alta al oeste. uv en metros; color = luz indirecta horneada (raíz) ══
SOL_P, SOL_D = V(-12.6, 5.25, 0), V(0, 1.15, 0); ANTORCHAS = [(x, 1.78, z) for x in (-3., 1.) for z in (-2.66, 2.66)]
VENT = dict(x=-7.9, y0=2.55, y1=3.95, r=.40)
def plano(m, pg, f, n, paso, uv):       # polígono 2D triangulado fino → plano 3D
    V2, E, H = [], [], []
    for r in (pg.exterior, *pg.interiors): q = np.asarray(sg.LineString(r).segmentize(paso).coords)[:-1]; o = len(V2); V2.extend(q); E.extend([[o + i, o + (i + 1) % len(q)] for i in range(len(q))])
    d = dict(vertices=np.array(V2), segments=np.array(E)); 
    if len(pg.interiors): d['holes'] = np.array([sg.Polygon(r).representative_point().coords[0] for r in pg.interiors])
    t = trg.triangulate(d, 'pq25a%f' % (paso * paso * .6)); v, I = t['vertices'], t['triangles']; P = f(v[:, 0], v[:, 1]); n = V(*n); F = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]) @ n < 0; I[F] = I[F][:, ::-1]; m.mete(P, np.tile(n, (len(P), 1)), I, uv(v[:, 0], v[:, 1]))
def arco2d(x, w, y0, ys, k=14): a = np.linspace(0, PI, k + 1); return np.concatenate([[[x + w / 2, y0]], np.stack([x + np.cos(a) * w / 2, ys + np.sin(a) * w / 2], 1), [[x - w / 2, y0]]])
def franja(m, A, B, uv0, paso=.28, flip=False, du=None):         # superficie reglada entre dos polilíneas de igual número de puntos
    A, B = np.asarray(A, float), np.asarray(B, float); n = max(1, int(math.ceil(np.linalg.norm(A - B, axis=1).mean() / paso))); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]); nu = len(A) - 1; W = np.linalg.norm(A - B, axis=1).mean()
    P = np.concatenate([A + (B - A) * k / n for k in range(n + 1)]); U = np.concatenate([np.stack([L + uv0[0], np.full(nu + 1, uv0[1] + W * k / n)], 1) for k in range(n + 1)]); U = U if du is None else np.concatenate([np.stack([np.full(nu + 1, uv0[0] + W * k / n), L + uv0[1]], 1) for k in range(n + 1)])
    g = (np.arange(n)[:, None] * (nu + 1) + np.arange(nu)[None]).ravel(); I = np.stack([g, g + 1, g + nu + 2, g, g + nu + 2, g + nu + 1], 1).reshape(-1, 3); I = I[:, ::-1] if flip else I; q, nn, I, org = normales(P, I, 40); m.mete(q, nn, I, U[org])
def recta(a, b, paso=.28): a, b = np.asarray(a, float), np.asarray(b, float); n = max(1, int(math.ceil(np.linalg.norm(b - a) / paso))); return a + (b - a) * np.linspace(0, 1, n + 1)[:, None]
def sala():
    suelo, m, puerta = Malla(), Malla(), Malla(); paso = .28
    plano(suelo, sg.box(-7, -3, 7, 3), lambda x, z: np.stack([x, 0 * x, z], 1), (0, 1, 0), .30, lambda x, z: np.stack([x, z], 1))
    XC = [-6 + 2 * i for i in range(7)]
    for s in (-1, 1):
        z0 = 3. * s; pg = sg.box(-7, 0, 7, 2.3).difference(so.unary_union([sg.Polygon(arco2d(x, 1.4, .45, 1.2)) for x in XC])); pg = pg.geoms[0] if hasattr(pg, 'geoms') else pg
        plano(m, pg, lambda x, y: np.stack([x, y, 0 * x + z0], 1), (0, 0, -s), paso, lambda x, y: np.stack([x + s, -y], 1))
        for x in XC:
            a = arco2d(x, 1.4, .45, 1.2); F = np.column_stack([a, np.full(len(a), z0)]); B = F + V(0, 0, .42 * s); franja(m, F, B, (x * 3.1, 0), .22, flip=s < 0, du=1); plano(m, sg.Polygon(a), lambda x, y: np.stack([x, y, 0 * x + z0 + .42 * s], 1), (0, 0, -s), paso, lambda x, y: np.stack([x + .7, -y + .3], 1))
            for k in range(11):                       # dovelas
                t = (k + .5) / 11 * PI; r = .7 + .115; caja(m, .238, .23 * R.uniform(.93, 1.04), .10, .014, T(x + math.cos(t) * r, 1.2 + math.sin(t) * r, z0 - .03 * s) @ G('z', math.degrees(t) - 90), eje=0)
        franja(m, recta((-7, .45, z0 - .34 * s), (7, .45, z0 - .34 * s)), recta((-7, .45, z0 + .42 * s), (7, .45, z0 + .42 * s)), (0, 0), .2, flip=s < 0)
        franja(m, recta((-7, 0, z0 - .32 * s), (7, 0, z0 - .32 * s)), recta((-7, .45, z0 - .34 * s), (7, .45, z0 - .34 * s)), (3, 0), .2, flip=s < 0)
        for x in [-7 + 2 * i for i in range(8)]:              # columnillas
            k = Malla(); torno(k, [(.17, .45), (.17, .52), (.15, .55), (.16, .58), (.13, .61), (.115, .64), (.112, 1.0), (.125, 1.01), (.125, 1.035), (.115, 1.045), (.14, 1.10), (.185, 1.18)], 14, u=None, ang=30); p, n, u, c, i = k.todo(); m.mete(p + V(x, 0, z0 - .02 * s), n, i, np.stack([np.arctan2(n[:, 0], n[:, 2]) * .13 + x, -p[:, 1]], 1)); caja(m, .40, .10, .34, .012, T(x, 1.23, z0 - .02 * s))
        # imposta
        pf = [(.0, 2.18), (.04, 2.20), (.10, 2.27), (.13, 2.28), (.13, 2.38), (0, 2.38)]
        for (d0, y0), (d1, y1) in zip(pf[:-1], pf[1:]): franja(m, recta((-7, y0, z0 - d0 * s), (7, y0, z0 - d0 * s)), recta((-7, y1, z0 - d1 * s), (7, y1, z0 - d1 * s)), (x, y0), 9, flip=s < 0)
    # cañón y fajones
    a = np.linspace(0, PI, 37); rej = lambda r, x: np.stack([np.full(len(a), x), 2.32 + np.sin(a) * r, np.cos(a) * r], 1)
    xs = np.linspace(-7, 7, 51); 
    P = np.concatenate([rej(3., x) for x in xs]); U = np.concatenate([np.stack([np.full(37, x + 9), a * 3], 1) for x in xs]); g = (np.arange(50)[:, None] * 37 + np.arange(36)[None]).ravel(); I = np.stack([g, g + 38, g + 1, g, g + 37, g + 38], 1).reshape(-1, 3); N = np.concatenate([np.stack([0 * a, -np.sin(a), -np.cos(a)], 1)] * 51)
    F = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); w = (F * N[I[:, 0]]).sum(1) < 0; I[w] = I[w][:, ::-1]; m.mete(P, N, I, U)
    for x in (-4., 0., 4.):
        for A, B in ((rej(3., x - .26), rej(2.78, x - .26)), (rej(2.78, x - .26), rej(2.78, x + .26)), (rej(2.78, x + .26), rej(3., x + .26))): franja(m, A, B, (x * 2 + 1, 0), .26, du=1)
        for s in (-1, 1): caja(m, .56, .16, .30, .02, T(x, 2.33, 2.86 * s)); caja(m, .42, .16, .20, .03, T(x, 2.19, 2.90 * s))
    # testeros
    med = lambda: sg.Polygon(np.concatenate([[[-3, 0], [3, 0]], np.stack([np.cos(a) * 3, 2.32 + np.sin(a) * 3], 1)])).buffer(0)
    hv = arco2d(0, 1.45, 2.15, 3.95); hp = arco2d(0, 1.5, 0, 1.45); oeste = med().difference(sg.Polygon(hv)).difference(sg.Polygon(hp)); plano(m, oeste, lambda z, y: np.stack([0 * z - 7, y, z], 1), (1, 0, 0), paso, lambda z, y: np.stack([z + 2, -y], 1))
    A = np.column_stack([np.full(len(hv), -7.), hv[:, 1], hv[:, 0]]); e = arco2d(0, .8, 2.55, 3.95); B = np.column_stack([np.full(len(e), -7.9), e[:, 1], e[:, 0]]); A = np.concatenate([A, A[:1]]); B = np.concatenate([B, B[:1]]); franja(m, A, B, (0, 0), .22, du=1)
    A = np.column_stack([np.full(len(hp), -7.), hp[:, 1], hp[:, 0]]); franja(m, A, A - V(.35, 0, 0), (1, 0), .2, du=1)
    for k in range(13): t = (k + .5) / 13 * PI; caja(m, .25, .26, .12, .015, T(-6.97, 3.95 + math.sin(t) * .86, math.cos(t) * .86) @ G('y', 90) @ G('z', 90 - math.degrees(t))); caja(m, .25, .26, .12, .015, T(-6.97, 1.45 + math.sin(t) * .88, math.cos(t) * .88) @ G('y', 90) @ G('z', 90 - math.degrees(t)))
    plano(m, med(), lambda z, y: np.stack([0 * z + 7, y, z], 1), (-1, 0, 0), .4, lambda z, y: np.stack([z + 5, -y], 1))
    for k in range(6): caja(puerta, .245, 2.3, .06, .006, T(-7.27, 1.1, -.625 + .25 * k) @ G('y', 90), c=(.50, .36, .2), eje=1)
    # orientación: todo mira hacia dentro (centro de la sala)
    return suelo, m, puerta

def hornea_sala(suelo, m, puerta):
    """Cycles: luz indirecta (sol por la ventana + antorchas) y cielo de la ventana, por vértice."""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 220; sc.cycles.max_bounces = 7; sc.cycles.diffuse_bounces = 6; sc.render.threads_mode = 'FIXED'; sc.render.threads = 3
    def mt(n, col): x = bpy.data.materials.new(n); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; return x
    obs = []
    for nm, k, col in (('suelo', suelo, (.17, .14, .11)), ('muro', m, (.36, .29, .205)), ('puerta', puerta, (.10, .06, .035))):
        p, n, u, c, i = k.todo(); me = bpy.data.meshes.new(nm); me.from_pydata(p.tolist(), [], i.tolist()); me.update(); at = me.color_attributes.new('luz', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = at; me.normals_split_custom_set_from_vertices(n.tolist()); o = bpy.data.objects.new(nm, me); me.materials.append(mt(nm, col)); sc.collection.objects.link(o); obs.append((o, k))
    def luz(t, p, e, col, **k): L = bpy.data.lights.new('l', t); L.energy = e; L.color = col; [setattr(L, a, b) for a, b in k.items()]; o = bpy.data.objects.new('l', L); o.location = p; sc.collection.objects.link(o); return o
    s = luz('SPOT', SOL_P, 1, (1, .74, .44), spot_size=math.radians(22), spot_blend=.1, shadow_soft_size=.05); s.rotation_euler = Vector(SOL_D - SOL_P).to_track_quat('-Z', 'Y').to_euler(); d2 = float(((SOL_D - SOL_P) ** 2).sum()); s.data.energy = 4 * PI * d2 * PI * 9.   # 9 = irradiancia/π del sol en el centro (misma unidad que el motor)
    for a in ANTORCHAS: luz('POINT', a, 4 * PI * PI * 1.1, (1, .50, .20), shadow_soft_size=.05)
    cielo = bpy.data.lights.new('c', 'AREA'); cielo.shape = 'RECTANGLE'; cielo.size = .8; cielo.size_y = 1.7; cielo.energy = 60; cielo.color = (.75, .86, 1); o = bpy.data.objects.new('c', cielo); o.location = (-8., 3.4, 0); o.rotation_euler = Vector((1, 0, 0)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    sc.render.bake.target = 'VERTEX_COLORS'; res = []
    for ob, k in obs:
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'}, target='VERTEX_COLORS'); n = len(ob.data.vertices); a = np.empty(n * 4, np.float32); ob.data.color_attributes['luz'].data.foreach_get('color', a); res.append(a.reshape(-1, 4)[:, :3].copy())
    for l in [x for x in sc.objects if x.type == 'LIGHT' and x.name != 'c']: l.hide_render = True
    for j, (ob, k) in enumerate(obs):
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); n = len(ob.data.vertices); a = np.empty(n * 4, np.float32); ob.data.color_attributes['luz'].data.foreach_get('color', a); res[j] += a.reshape(-1, 4)[:, :3]
    for r, (ob, k) in zip(res, obs):
        p, n, u, c, i = k.todo(); E = np.concatenate([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]])            # un par de pasadas de suavizado entre vecinos
        for _ in range(2): s = r.copy(); w = np.ones(len(r)); np.add.at(s, E[:, 0], r[E[:, 1]]); np.add.at(s, E[:, 1], r[E[:, 0]]); np.add.at(w, E[:, 0], 1); np.add.at(w, E[:, 1], 1); r = s / w[:, None]
        print('   luz media', r.mean(0).round(4), 'máx', r.max(0).round(3)); c[:, :3] = np.sqrt(np.clip(r / LUZ_MAX, 0, 1)); k.P, k.N, k.U, k.C, k.I = [p], [n], [u], [c], [i]
LUZ_MAX = 1.0
def haz_sala():
    s, m, p = sala(); print('  sala', [len(x.todo()[0]) for x in (s, m, p)]); ocluye([s, m, p], dist=.7, n=48); hornea_sala(s, m, p); return {'suelo': saca(s), 'muro': saca(m), 'puerta': saca(p)}

# ══ 2 · la corona: un octavo (florón grande + perla) que el navegador repite 8 veces. color.r: 0 oro · .25 rubí · .5 perla · .75 zafiro ══
RC = .1
def florones(paso=.0021):
    D = so.unary_union; esp = lambda P: P * V(-1, 1); A = np.concatenate([bez((.0052, .033), (.006, .050), (.0175, .056), (.0138, .078), n=14), bez((.0138, .078), (.011, .092), (.0028, .098), (0, .117), n=14)[1:]]); petalo = sg.Polygon(np.concatenate([A, esp(A)[::-1][1:]])).buffer(0)
    c = np.concatenate([bez((.0035, .037), (.008, .052), (.013, .082), (.0255, .0815), n=12), bez((.0255, .0815), (.036, .0805), (.0375, .062), (.0290, .0590), n=10)[1:]]); lado = trazo(c, [.0055, .0085, .0125, .0125, .0105, .0085]); lados = D([lado, sa.scale(lado, -1, 1, origin=(0, 0))])
    h = trazo(bez((.003, .028), (.010, .030), (.0165, .024), (.0195, .0185), n=8), [.005, .0052, .0062]); hojas = D([h, sa.scale(h, -1, 1, origin=(0, 0))]); B = np.concatenate([bez((.0055, .036), (.0058, .018), (.012, .006), (.0265, .0015), n=12), [[.0265, -.004]]]); pie = sg.Polygon(np.concatenate([B, esp(B)[::-1]])).buffer(0)
    return dict(petalo=petalo, lados=lados, hojas=hojas, pie=pie, lazo=sg.box(-.0135, .0325, .0135, .0405).buffer(.0014))
def curva(P, y0=.0455, r=RC, ab=1.):          # dobla la chapa sobre el aro; arriba se abre
    y = P[:, 1]; yy = np.maximum(y, 0); q = r + .0008 + P[:, 2] + ab * (.02 * yy + 1.05 * yy * yy); a = P[:, 0] / r; return np.stack([np.sin(a) * q, y + y0, np.cos(a) * q], 1)
def sitio(x, y, z=0, r=RC, y0=0.):           # matriz local (+Z hacia fuera) en el aro
    a = x / r; yy = max(0, y - y0); q = r + z + (.02 * yy + 1.05 * yy * yy if y0 else 0); M = G('y', math.degrees(a)); M[:3, 3] = [math.sin(a) * q, y, math.cos(a) * q]; return M
def gema(m, M, rx, ry, h, cod, s=14, boca=True):
    ACU = M @ G('x', 90) @ S(1, 1, ry / rx); k = Malla(); media(k, rx, h, s, 5); m.suma(k, ACU, (cod, .5, 0), (0, 0))
    if boca: k = Malla(); torno(k, [(rx * 1.32, -.0005), (rx * 1.30, h * .30), (rx * 1.17, h * .52), (rx * 1.02, h * .54), (rx * .99, h * .30)], s, ang=50); m.suma(k, ACU, (0, .5, 0), (0, 0))
def corona():
    m = Malla(); O = (0, .5, 0); P0 = [(0, .0010), (.0007, .0021), (.0017, .0029), (.0038, .0037), (.0075, .0043)]; F = florones()
    for n, dz, fo in (('pie', 0, 0), ('petalo', .0004, 0), ('lados', -.0002, 0), ('hojas', .0003, 0), ('lazo', .0022, .0005)): relieve(m, F[n], [(d, z + dz) for d, z in P0], .0023, fo - .0009, c=O, u=(0, 0), ang=48, f=curva, dorso=n != 'lazo')
    pr = [(.0978, .0), (.1006, -.0008), (.1026, .0006), (.1034, .0030), (.1026, .0054), (.1006, .0068), (.1003, .0082), (.1003, .0376), (.1006, .0390), (.1026, .0404), (.1034, .0428), (.1026, .0452), (.1006, .0466), (.0978, .0458), (.0976, .04), (.0976, .006), (.0978, .0)]; torno(m, pr, 14, O, u=None, ang=60, a0=-PI / 8, a1=PI / 8)
    for y in (.0112, .0347):
        for k in range(13): a = (k - 6) / 13 * PI / 4 * RC; bola(m, .00155, sitio(a, y, .0008)[:3, 3], 7, 4, O, (0, 0))
    gema(m, sitio(0, .023, .0004), .0098, .0082, .0062, .25, 18)
    for x in (-.0205, .0205):
        for y in (.0178, .0282): gema(m, sitio(x, y, .0006), .0030, .0030, .0034, .5, 10)
    gema(m, sitio(PI / 8 * RC, .023, .0004), .0062, .0066, .0046, .75, 14)
    w = lambda x, y, z: (lambda P: np.block([[nz(curva(P + [[1e-4, 0, 0]]) - curva(P)).T, nz(curva(P + [[0, 1e-4, 0]]) - curva(P)).T, np.cross(nz(curva(P + [[1e-4, 0, 0]]) - curva(P)), nz(curva(P + [[0, 1e-4, 0]]) - curva(P))).T, curva(P).T], [0, 0, 0, 1]]))(V(x, y, z)[None])
    gema(m, w(0, .0705, .0036), .0052, .0064, .0040, .25, 14); gema(m, w(0, .0365, .0055), .0026, .0026, .0026, .5, 9)
    bola(m, .0046, w(0, .1195, .0014)[:3, 3], 14, 9, (.5, .5, 0), (0, 0)); k = Malla(); torno(k, [(.0012, -.003), (.0034, .0), (.0040, .0022)], 10); m.suma(k, w(0, .1150, .0014), O, (0, 0))
    for s in (-1, 1): gema(m, w(s * .0290, .0662, .0032), .0022, .0022, .0024, .5, 8)
    pq = V(PI / 8 * RC, 0); q = np.concatenate([bez((.0022, .026), (.003, .014), (.006, .005), (.0125, .0005), n=8), [[.0125, -.003]]]); t = sa.translate(sg.Polygon(np.concatenate([q, (q * V(-1, 1))[::-1]])).buffer(0), pq[0], 0); relieve(m, t, P0[:4], .0026, -.0009, O, (0, 0), f=curva); bola(m, .0056, w(pq[0], .0318, .001)[:3, 3], 14, 9, (.5, .5, 0), (0, 0)); k = Malla(); torno(k, [(.0025, -.002), (.0045, .0005), (.0050, .003)], 12); m.suma(k, w(pq[0], .0265, .001), O, (0, 0))
    todo = Malla(); [todo.suma(m, G('y', 45 * i)) for i in range(1, 8)]; ocluye([m], [todo], dist=.045, n=64, sesgo=.0004); return m

# ══ 3 · gorros de los nobles, sobre un balón de r = .11 centrado en el origen. color.r: 0 tela (tinte de la instancia) · .2 lino · .4 forro · .6 oro · .8 rubí · 1 perla ══
def gorros():
    H = {}; nr = lambda P, f, s=0: ruido(np.asarray(P) * f + s)
    def tela(m, nu, nv, f, c=0., **k): rejilla(m, nu, nv, f, (c, .5, 0), **k)
    # gorra de terciopelo con cinta de piel y broche
    m = Malla(); pf = np.array([[.099, .046], [.118, .060], [.136, .082], [.137, .104], [.118, .122], [.085, .131], [.045, .134], [.0, .131]]); 
    def f(a, b): t = a * 2 * PI; i = np.linspace(0, 1, len(pf)); r = np.interp(b, i, pf[:, 0]); y = np.interp(b, i, pf[:, 1]); e = np.sin(b * PI); r = r + .0055 * e * np.cos(t * 13 + 1.2 * np.sin(t * 3)) + .008 * e * np.sin(t * 2 + 1); p = np.stack([np.sin(t) * r + .022 * b, y - .024 * np.sin(t) * e * r / .13, np.cos(t) * r - .008 * b]); return p + .004 * nr(p.T, 34) * e
    tela(m, 78, 14, f, u=lambda a, b: np.stack([a * 4, b])); bola(m, .010, (.024, .131, -.008), 10, 6, (.6, .5, 0)); k = Malla(); gema(k, T(0, .072, .128) @ G('x', -14), .0135, .0135, .010, .8, 14); H['gorra'] = m; q = k.todo(); m.mete(q[0], q[1], q[4], (0, 0), np.where(q[3][:, :1] > .5, .8, .6) * V(1, 1, 1))
    # sombrero alto con galón de oro
    m = Malla(); pf = [(.092, .036), (.118, .030), (.139, .040), (.142, .049), (.120, .046), (.101, .050), (.094, .095), (.083, .145), (.069, .190), (.052, .218), (.028, .233), (.0, .236)]; pf = np.array(pf)
    def f(a, b): t = a * 2 * PI; i = np.linspace(0, 1, len(pf)); r = np.interp(b, i, pf[:, 0]); y = np.interp(b, i, pf[:, 1]); h = np.clip((y - .06) / .17, 0, 1); p = np.stack([np.sin(t) * r + .030 * h ** 2, y, np.cos(t) * r - .012 * h]); return p + nr(p.T, 22, 5) * .0045
    tela(m, 40, 30, f, hacia='c', u=lambda a, b: np.stack([a * 3, b * 1.2]))
    torno(m, [(.1015, .052), (.1045, .053), (.1045, .073), (.1000, .074)], 40, (.6, .5, 0), ang=30)
    for i in range(10): a = i * 36; k = Malla(); gema(k, G('y', a) @ T(0, .063, .1045), .0058, .0058, .005, .25, 9); q = k.todo(); m.mete(q[0], q[1], q[4], (0, 0), np.where(q[3][:, :1] > .1, .8 if i % 2 else 1., .6) * V(1, 1, 1))
    H['alto'] = m
    # sombrero de pico (bycoquet)
    m = Malla()
    def f(a, b):
        t = a * 2 * PI; fr = np.clip(np.cos(t), 0, 1); at = np.clip(-np.cos(t), 0, 1); d = np.clip(b / .55, 0, 1); w = np.clip((b - .55) / .45, 0, 1); ang = d * 1.24; r = np.sin(ang) * .113 * (1 + .04 * np.sin(t * 2)); y = np.cos(ang) * .128 - .002; r = r + w * (.020 + .118 * fr ** 5 + .004 * at); y = y + w * (.052 * (1 - fr ** 2) + .012 * at - .022 * fr ** 4) - .010 * np.sin(w * PI) * (1 - fr); p = np.stack([np.sin(t) * r * (1 - .34 * w * fr ** 2), y, np.cos(t) * r]); return p + nr(p.T, 26, 9) * .0035 * (d > .1)
    tela(m, 60, 26, f, hacia='c', u=lambda a, b: np.stack([a * 3, b])); tela(m, 60, 9, lambda a, b: f(a, .56 + .44 * b) + np.stack([0 * a, .0030 + 0 * a, 0 * a]) * 1., .4, flip=False); H['pico'] = m
    # cofia de lino atada bajo la barbilla
    m = Malla()
    def f(a, b, r0=.1145): t = a * 2 * PI; fr = .5 + .5 * np.cos(t); tm = 2.18 - 1.33 * fr ** 2.2 ; q = b * tm; r = r0 + .0022 * nr(np.stack([np.sin(t) * q * 3, q * 3, np.cos(t) * q * 3], 1), 2.2) + .0018 * np.exp(-((b - 1) / .03) ** 2) + .0012 * np.sin(t * 24 + q * 5) * b ** 3; return np.stack([np.sin(t) * np.sin(q) * r, np.cos(q) * r, np.cos(t) * np.sin(q) * r])
    tela(m, 56, 22, f, .2, hacia='c', u=lambda a, b: np.stack([a * 5, b * 2])); t = np.linspace(0, 1, 57); C = f(t[:-1], np.ones(56)).T * 1.012; tubo(m, C, .0032, 6, (.2, .5, 0), cerrado=True); bb = [f(np.array([s]), np.ones(1)).T[0] for s in (.265, .735)]
    for s, p in zip((1, -1), bb): c = bez(p * 1.01, p * V(1, 1, 1) + V(.0, -.045, .02), V(s * .035, -.1175, .035), V(0, -.118, .045), n=9); tubo(m, c, .0035, 5, (.2, .5, 0)); c = bez((0, -.118, .045), (s * .05, -.10, .085), (s * .055, -.145, .08), (0, -.119, .049), n=9); tubo(m, c, .0036, 5, (.2, .5, 0)); tubo(m, bez((0, -.118, .047), (s * .012, -.13, .06), (s * .02, -.15, .055), (s * .028, -.175, .06), n=5), .0034, 5, (.2, .5, 0))
    H['cofia'] = m
    # chaperón: rodete, cresta de tela y cola
    m = Malla()
    def f(a, b): t, g = a * 2 * PI, b * 2 * PI; r = .034 * (1 + .13 * np.sin(g * 2 + t * 8) + .05 * np.sin(g * 3 - t * 5)); q = .096 + r * np.cos(g); p = np.stack([np.sin(t) * q, .060 + .010 * np.sin(t + .6) + r * np.sin(g), np.cos(t) * q]); return p + nr(p.T, 30, 2) * .003
    tela(m, 72, 14, f, flip=True, u=lambda a, b: np.stack([a * 5, b]))
    def f(a, b): u = b; w = .045 + .085 * u; z = (a - .5) * 2 * w; x = .015 + .155 * np.sin(np.clip(u, 0, 1) * 1.75) + .012 * np.cos(a * 22) * u; y = .083 + .055 * np.sin(u * 2.6) - .175 * u ** 2.2 + .014 * np.sin(a * 22 + 1) * u - .018 * np.abs(((a * 5) % 1) - .5) * 2 * (u > .97); return np.stack([x, y, z * (1 - .12 * np.sin(a * 11) * u)])
    tela(m, 34, 16, f, .4, u=lambda a, b: np.stack([a, b])); tela(m, 34, 16, lambda a, b: f(a, b) - np.stack([.002 + 0 * a, .002 + 0 * a, 0 * a]), .0, flip=True)
    c = np.concatenate([bez((-.03, .090, -.02), (-.09, .125, .0), (-.150, .080, .035), (-.139, .0, .05), n=10), bez((-.139, .0, .05), (-.132, -.05, .056), (-.138, -.075, .058), (-.136, -.105, .06), n=6)[1:]]); th = np.linspace(0, 2 * PI, 9)[:-1]; tubo(m, c, lambda k: 1.3 - .7 * k, c=(0, .5, 0), sec=np.stack([np.cos(th) * .005, np.sin(th) * .024], 1)); H['chaperon'] = m
    # coronita de conde sobre bonete
    m = Malla(); tela(m, 40, 9, lambda a, b: (lambda t, q: np.stack([np.sin(t) * np.sin(q) * .101 * (1 + .03 * np.cos(t * 8) * np.sin(b * PI)), .040 + np.cos(q) * .088, np.cos(t) * np.sin(q) * .101]))(a * 2 * PI, (1 - b) * PI / 2), hacia='c', u=lambda a, b: np.stack([a * 4, b]))
    ORO = (.6, .5, 0); torno(m, [(.1005, .030), (.1050, .031), (.1062, .034), (.1050, .037), (.1040, .038), (.1040, .056), (.1050, .057), (.1062, .060), (.1050, .063), (.1015, .063), (.1005, .03)], 48, ORO, ang=60)
    q = np.concatenate([bez((.0028, .034), (.004, .020), (.007, .006), (.0195, .001), n=7), [[.0195, -.003]]]); hoja = sg.Polygon(np.concatenate([q, (q * V(-1, 1))[::-1]])).buffer(0)
    for i in range(8):
        k = Malla(); relieve(k, hoja, [(0, .0008), (.0012, .0022), (.004, .0034)], .0042, -.001, ORO, (0, 0), f=lambda P: curva(P, .061, .1030)); bola(k, .0085, (0, .1045, .1065), 10, 7, (1, .5, 0), (0, 0)); m.suma(k, G('y', i * 45)); k = Malla(); gema(k, G('y', i * 45) @ T(0, .047, .1040), .0062, .0062, .005, .25, 10); q = k.todo(); m.mete(q[0], q[1], q[4], (0, 0), np.where(q[3][:, :1] > .1, .8, .6) * V(1, 1, 1))
    H['conde'] = m
    bal = pieza(bola, .1095, s=24, t=14)
    for n, m in H.items(): ocluye([m], [bal], dist=.07, n=48)
    # piel (se repite en capas) y pluma: uv = (largo, ancho −1..1)
    p = Malla(); rejilla(p, 44, 10, lambda a, b: (lambda t, g: np.stack([np.sin(t) * (.1035 + .017 * np.cos(g)), .054 + .018 * np.sin(g), np.cos(t) * (.1035 + .017 * np.cos(g))]))(a * 2 * PI, b * 2 * PI), flip=True, u=lambda a, b: np.stack([a * 20, b * 3.4])); H['piel'] = p
    p = Malla(); L = .30
    def f(a, b): u = b; w = .034 * np.sin(np.clip(u * 1.02 + .05, 0, 1) * PI) ** .55 * (1 - .25 * u); s = (a - .5) * 2; z = -.03 * u - .20 * u ** 2.0; y = L * .82 * np.sin(u * 1.75) * (1 - .16 * u); return np.stack([s * w * np.sqrt(1 - .1 * s * s), y + .012 * s * s, z + .004 * np.sin(u * 30)* s * s])
    rejilla(p, 8, 26, f, u=lambda a, b: np.stack([b, a * 2 - 1]), c=(1, 1, 1)); H['pluma'] = p
    return {('g_' + k): saca(m) for k, m in H.items()}

# ══ 4 · cosas ══  «varios»: color = albedo sRGB, uv = (rugosidad, clase): 0 mate · 1 metal · 2 plástico o barniz · 3 tela · 4 cera translúcida · 5 madera pintada
def spl(pts, n=6, cerrada=True):         # Catmull-Rom por puntos 2D/3D
    p = np.asarray(pts, float); N = len(p); q = []
    for i in range(N if cerrada else N - 1):
        g = lambda k: p[k % N] if cerrada else p[min(max(k, 0), N - 1)]; a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in np.arange(n) / n: q.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not cerrada: q.append(p[-1])
    return np.array(q)
def veta(m, k=1): m.U = [u[:, ::-1] * k for u in m.U]; return m
MAD = (1, 1, 1)          # madera: color = tinte; uv en metros, veta en v
def cosas():
    D = {}; so_ = so.unary_union
    # — mesa del consejo: 4,9 × ,82 m —
    m = Malla(); 
    for i, (z, w) in enumerate(((-.275, .262), (0, .272), (.272, .255))): caja(m, 4.9 + .02 * (i % 2), .062, w, .007, T(.01 * (i - 1), .749, z), c=(.92 + .05 * i,) * 3)
    for x in (-1.95, 0, 1.95):
        a = spl([(.30, 0), (.33, .05), (.25, .09), (.17, .20), (.15, .32), (.21, .43), (.235, .53), (.16, .60), (.15, .66)], 5, False); pg = sg.Polygon(np.concatenate([a, (a * V(-1, 1))[::-1]])).buffer(0).difference(sg.Point(0, .40).buffer(.055)); k = Malla(); relieve(k, pg, [(0, .024), (.007, .032)], .05, -.024, MAD, ang=35, dorso=True); m.suma(k, T(x, 0, 0) @ G('y', 90)); caja(m, .10, .055, .70, .006, T(x, .69, 0), eje=2); caja(m, .14, .045, .74, .008, T(x, .022, 0), eje=2)
    caja(m, 4.1, .09, .05, .006, T(0, .24, 0))
    for z in (.33, -.33):
        q = [[-2.25, .70], [-2.25, .60]]; 
        for i in range(15): q += arco2d(-2.1 + i * .3, .24, .60, .60, 7)[::-1][1:-1].tolist()
        q += [[2.25, .60], [2.25, .70]]; k = Malla(); relieve(k, sg.Polygon(q).buffer(0), [(0, .010), (.006, .015)], .10, -.01, MAD, ang=35); veta(k); m.suma(k, T(0, .02, z) @ (G('y', 0) if z > 0 else G('y', 180)))
    ocluye([m], suelo=0, dist=.35, n=48); D['mesa'] = saca(m)
    # — cogulla del monje sobre su percha (tela, uv en metros) —
    m = Malla()
    def capa(a, b): t = a * 2 * PI; s = np.sin(t); c = np.cos(t); rx = .072 + .185 * suave(0, .62, b) + .035 * b; rz = .070 + .075 * suave(0, .6, b) + .055 * b; y = .335 - .06 * b - .30 * b ** 1.7; pl = (.013 * np.sin(t * 9 + 2.2 * np.sin(t * 2)) + .008 * np.sin(t * 17 + 1)) * suave(.25, 1, b); r = 1 + pl / .16; p = np.stack([s * rx * r, y + .015 * np.cos(t * 2) * b, c * rz * r]); return p + ruido(p.T * 13) * .008 * b
    rejilla(m, 84, 20, capa, (.105, .070, .048), u=lambda a, b: np.stack([a * 1.3, b * .4]), flip=True)
    def capu(a, b): f = (a - .5) * 2 * 2.62; s = b; rx = .092 * (1 - .0 * s) + .022 * np.sin(s * 2.4); ry = .128 + .020 * np.sin(s * 2.2); k = np.sqrt(np.clip(1 - (np.clip(s - .45, 0, 1) / .55) ** 2.2, 0, 1)); z = .105 - .235 * s - .02 * np.sin(s * PI) * np.cos(f); x = np.sin(f) * rx * k; y = .435 + np.cos(f) * ry * k + .030 * s * (1 - k) + .020 * (1 - s) ** 3 * np.cos(f); ar = .006 * np.sin(s * 15 + np.abs(f) * 2) * np.abs(np.sin(f)) * (1 - s); p = np.stack([x * (1 + ar * 8), y, z + ar]); return p + ruido(p.T * 17 + 4) * .007
    rejilla(m, 60, 26, capu, (.105, .070, .048), u=lambda a, b: np.stack([a * .8, b * .4])); C = capu(np.linspace(0, 1, 41), np.zeros(41)).T; tubo(m, C, lambda k: .0105, 7, (.125, .083, .056), sec=None, u=(0, 0)); rejilla(m, 40, 9, lambda a, b: capu(a, b * .45) * V(.93, 1, 1)[:, None] - np.stack([0 * a, .006 + 0 * a, 0 * a]), (.05, .032, .022), flip=True)
    D['cogulla'] = m; k = Malla(); torno(k, [(.0, 0), (.15, 0), (.15, .02), (.12, .035), (.05, .045), (.03, .06), (.028, .30), (.045, .32), (.03, .34), (.03, .40), (.06, .43), (.07, .49), (.05, .54), (.0, .56)], 20, c=(.8, .8, .8)); ocluye([m], [k], suelo=0, dist=.16, n=48); ocluye([k], [m], suelo=0, dist=.2, n=48); D['cogulla'] = saca(m); D['percha'] = saca(k)
    # — campana de Huesca: Ø 1,6 m, boca en y = 0 (bronce: uv = ángulo 0..1 y altura) —
    m = Malla(); P = spl([(.775, 0), (.800, .012), (.798, .045), (.752, .13), (.692, .235), (.632, .36), (.588, .50), (.560, .65), (.541, .80), (.525, .93), (.497, 1.03), (.435, 1.105), (.33, 1.150), (.20, 1.172), (.0, 1.18)], 7, False)
    for y0, h, w in ((.155, .011, .012), (.185, .017, .014), (.215, .011, .012), (.545, .010, .010), (.57, .010, .010), (.86, .010, .010), (.89, .014, .012), (.92, .010, .010), (1.045, .012, .016)): P[:, 0] += h * np.exp(-((P[:, 1] - y0) / w) ** 2)
    q = [P[0]]
    for a, b in zip(P[:-1], P[1:]): n = max(1, int(np.linalg.norm(b - a) / .021)); q += [a + (b - a) * (i + 1) / n for i in range(n)]
    y = np.array(q); base = spl([(.775, 0), (.800, .012), (.798, .045), (.752, .13), (.692, .235), (.632, .36), (.588, .50), (.560, .65), (.541, .80), (.525, .93), (.497, 1.03), (.435, 1.105), (.33, 1.150), (.20, 1.172), (.0, 1.18)], 30, False)
    for i, (r, yy) in enumerate(y):
        if .1 < yy < 1.08: y[i, 0] = np.interp(yy, base[:, 1], base[:, 0]) + sum(h * math.exp(-((yy - y0) / w) ** 2) for y0, h, w in ((.155, .011, .012), (.185, .017, .014), (.215, .011, .012), (.545, .010, .010), (.57, .010, .010), (.86, .010, .010), (.89, .014, .012), (.92, .010, .010), (1.045, .012, .016)))
    a = Malla(); torno(a, y, 72, ang=60); p, n, u, c, i = a.todo(); m.mete(p, n, i, np.stack([u[:, 0], p[:, 1]], 1), (0, 0, 0)); IN = spl([(.775, 0), (.735, .02), (.700, .11), (.640, .235), (.585, .36), (.545, .50), (.515, .65), (.495, .80), (.475, .93), (.42, 1.03), (.30, 1.09), (.0, 1.11)], 3, False); a = Malla(); torno(a, IN[::-1], 56, ang=60); p, n, u, c, i = a.todo(); m.mete(p, n, i, np.stack([u[:, 0], p[:, 1]], 1), (1, 0, 0))
    for ang in (0, 90, 180, 270): k = Malla(); tubo(k, bez((.20, 1.15, 0), (.26, 1.30, 0), (.15, 1.40, 0), (.02, 1.36, 0), n=9), .034, 9, (0, 0, 0), (0, 1.2)); m.suma(k, G('y', ang + 45))
    k = Malla(); torno(k, [(.075, 1.12), (.06, 1.2), (.075, 1.3), (.06, 1.42)], 12, (0, 0, 0), u=None); m.suma(k, u=(0, 1.2))
    # yugo que gira con la campana y vigas fijas
    yu = Malla(); caja(yu, 1.02, .25, .23, .025, T(0, 1.54, 0), c=(.8,) * 3); caja(yu, .62, .13, .20, .03, T(0, 1.72, 0), c=(.85,) * 3); hi = Malla(); HI, HU = (.12, .105, .095), (.55, 1)
    for x in (-.20, .20): caja(hi, .055, .36, .26, .006, T(x, 1.56, 0), HI); caja(hi, .055, .02, .30, .004, T(x, 1.39, 0), HI)
    for s in (-1, 1): k = Malla(); torno(k, [(.032, 0), (.032, .24), (.0, .245)], 14, HI); hi.suma(k, T(s * .50, 1.54, 0) @ G('z', -90 * s)); hi.suma(pieza(torno, [(.14, 0), (.14, .012), (.0, .013)], 16, HI), T(s * .51, 1.54, 0) @ G('z', -90 * s))
    hi.U = [np.tile(V(*HU), (len(p), 1)) for p in hi.P]; vi = Malla(); [caja(vi, 5.1, .30, .26, .02, T(s * .74, 1.40, 0) @ G('y', 90), c=(.62,) * 3) for s in (-1, 1)]
    ocluye([m, yu, hi], [vi], dist=.5, n=64); ocluye([vi], [m, yu, hi], dist=.5, n=40); D['campana'], D['yugo'], D['herraje'], D['vigas'] = saca(m, nb=11), saca(yu), saca(hi, True), saca(vi)
    # — hachón de pared y candelero: origen en la base de la llama —
    m = Malla(); CE = (.80, .66, .42); torno(m, [(.034, -.235), (.034, -.012), (.030, -.004), (.018, -.008), (.0, -.012)], 14, CE, (.55, 4), ang=50)
    for a, l in ((.4, .07), (2.1, .11), (3.6, .05), (5.2, .09)): bola(m, .0085, (math.sin(a) * .0335, -.03 - l, math.cos(a) * .0335), 7, 6, CE, (.5, 4), (1, 1.5, .8)); tubo(m, [(math.sin(a) * .031, -.008, math.cos(a) * .031), (math.sin(a) * .0345, -.02, math.cos(a) * .0345), (math.sin(a) * .035, -.03 - l, math.cos(a) * .035)], .0062, 5, CE, (.5, 4))
    tubo(m, [(0, -.012, 0), (.001, .004, 0), (.003, .013, 0)], .002, 5, (.02, .015, .01), (.9, 0)); torno(m, [(.0, -.245), (.03, -.245), (.09, -.225), (.105, -.205), (.108, -.205), (.092, -.228), (.05, -.24)][::1], 22, HI, HU, ang=30); torno(m, [(.040, -.24), (.044, -.238), (.044, -.19), (.040, -.188)], 14, HI, HU); tubo(m, bez((0, -.25, 0), (0, -.40, .02), (0, -.44, -.16), (0, -.30, -.30), n=12), .014, 7, HI, HU); caja(m, .09, .30, .02, .005, T(0, -.32, -.305), HI); m.U[-1][:] = HU; tubo(m, [(0, -.25, 0), (0, -.262, 0)], .03, 10, HI, HU); ocluye([m], dist=.15, n=40); D['hachon'] = saca(m)
    m = Malla(); LA = (.78, .55, .24); LU = (.32, 1); torno(m, [(.0165, -.20), (.0165, -.008), (.013, -.003), (.0, -.006)], 14, CE, (.55, 4), ang=50); tubo(m, [(0, -.008, 0), (.0, .003, 0), (.002, .011, 0)], .0015, 5, (.02, .015, .01), (.9, 0)); torno(m, [(.075, -.42), (.077, -.412), (.05, -.395), (.022, -.385), (.013, -.36), (.020, -.345), (.013, -.33), (.012, -.27), (.022, -.255), (.013, -.24), (.02, -.222), (.045, -.212), (.047, -.207), (.021, -.205), (.020, -.17), (.0165, -.17)], 20, LA, LU, ang=45)
    for a, l in ((1., .05), (3.9, .035)): bola(m, .0045, (math.sin(a) * .0165, -.02 - l, math.cos(a) * .0165), 6, 5, CE, (.5, 4), (1, 1.6, .8))
    ocluye([m], suelo=-.42, dist=.1, n=40); D['candelero'] = saca(m)
    # — cuna — balancines apoyados en y = 0
    m = Malla(); LX, WZ = .50, .27; ros = lambda r: so_([sa.rotate(sg.Point(0, r * .5774 * 0 + r / 2).buffer(r / 2 * 1.1547, 24).intersection(sg.Point(0, r / 2).buffer(r / 2, 24)), 0, origin=(0, 0))])
    def petalos(r): c = r; return [sa.rotate(sg.Point(c * .866, c / 2).buffer(c, 32).intersection(sg.Point(-c * .866, c / 2).buffer(c, 32)), 60 * i, origin=(0, 0)).buffer(-.0035) for i in range(6)]
    for s, top in ((-1, .90), (1, .66)):
        a = np.linspace(0, PI, 25); pg = so_([sg.box(-WZ + .01, .17, WZ - .01, top - .17), sg.Polygon(np.stack([np.cos(a) * (WZ - .012), top - .172 + np.sin(a) * .165], 1))]); k = Malla(); relieve(k, pg, [(0, .012), (.006, .017)], .06, -.012, MAD, ang=35)
        R0 = .115 if s < 0 else .085; cy = top - .20 if s < 0 else top - .20
        for q in petalos(R0): relieve(k, sa.translate(q, 0, cy), [(0, .018), (.004, .0235), (.012, .027)], .011, .016, (.92, .92, .92), ang=40, dorso=False)
        for r, w in ((R0 * 1.12, .010),): relieve(k, sg.Point(0, cy).buffer(r + w, 24).difference(sg.Point(0, cy).buffer(r, 24)), [(0, .018), (.0035, .024)], .02, .016, (.92, .92, .92), ang=40, dorso=False)
        for x in ((-.165, .165) if s < 0 else (-.17, .17)):
            for q in petalos(.045): relieve(k, sa.translate(q, x, .30), [(0, .017), (.004, .022)], .012, .016, (.92, .92, .92), ang=40, dorso=False)
        if s > 0: pass
        m.suma(k, T(LX * s, 0, 0) @ G('y', 90 * s if s > 0 else -90))
        if s < 0: kk = Malla(); relieve(kk, pg, [(0, .001)], .08, 0, MAD, dorso=False); 
        for q in petalos(R0) if s < 0 else []: k2 = Malla(); relieve(k2, sa.translate(q, 0, cy), [(0, .018), (.004, .0235), (.012, .027)], .011, .016, (.92, .92, .92), ang=40, dorso=False); m.suma(k2, T(LX * s, 0, 0) @ G('y', 90))
        if s < 0: k2 = Malla(); relieve(k2, sg.Point(0, cy).buffer(R0 * 1.12 + .01, 24).difference(sg.Point(0, cy).buffer(R0 * 1.12, 24)), [(0, .018), (.0035, .024)], .02, .016, (.92, .92, .92), ang=40, dorso=False); m.suma(k2, T(LX * s, 0, 0) @ G('y', 90))
        for z in (-WZ, WZ): h = top - .16; torno(m2 := Malla(), [(.022, .06), (.026, .075), (.026, .16), (.030, .165), (.030, .185), (.022, .20), (.020, .24), (.027, .30), (.020, .37), (.022, .40), (.030, .41), (.030, h - .02), (.026, h), (.016, h + .012), (.022, h + .024), (.030, h + .045), (.022, h + .070), (.008, h + .080), (.0, h + .082)], 14, MAD, ang=40); m2.U = [np.stack([u[:, 0] * .16 + z, u[:, 1]], 1) for u in m2.U]; m.suma(m2, T(LX * s, 0, z))
        a = np.linspace(-.50, .50, 23); Rk = .80; ar = np.stack([np.sin(a) * Rk, Rk - np.cos(a) * Rk], 1); ab = np.stack([np.sin(a * .97) * (Rk - .0), Rk - np.cos(a) * (Rk - .0) + .075 - .045 * np.abs(a / .5) ** 2], 1); pk = sg.Polygon(np.concatenate([ar, ab[::-1]])).buffer(.004); k = Malla(); relieve(k, pk, [(0, .015), (.006, .021)], .04, -.021, MAD, ang=35); veta(k); m.suma(k, T(LX * s * .94, .004, 0) @ G('y', 90))
    for z in (-WZ, WZ):
        for y, h in ((.18, .06), (.47, .055)): caja(m, 2 * LX - .02, h, .034, .008, T(0, y, z))
        for x in np.linspace(-.40, .40, 9): torno(m2 := Malla(), [(.010, .20), (.012, .23), (.017, .28), (.011, .325), (.015, .335), (.011, .345), (.017, .39), (.011, .44), (.010, .45)], 8, MAD, ang=60); m2.U = [np.stack([u[:, 0] * .06 + x, u[:, 1]], 1) for u in m2.U]; m.suma(m2, T(x, 0, z))
    caja(m, 2 * LX - .02, .02, 2 * WZ - .02, .004, T(0, .18, 0)); cuna = m
    # manta (uv: largo 0..1 con las barras, ancho en metros) y almohada
    mt = Malla()
    def manta(a, b):
        x = -.155 + .63 * a; s = (b - .5) * 1.02; h = np.abs(s); pl = np.sin(x * 34 + 2 * np.sin(x * 9)) * .012 + np.sin(x * 61 + 1) * .005; d = np.clip(h - .255, 0, 1); z = np.where(h < .235, h, .235 + .062 * np.sin(np.clip((h - .235) / .07, 0, 1) * PI / 2)) + pl * suave(.05, .22, d) * 1.2 + .02 * suave(.1, .3, d); y = .512 - np.maximum(0, h - .275) * 1.0 + .010 * suave(.18, .26, h) * suave(.34, .27, h)
        bb = .105 * np.exp(-((x - .03) / .20) ** 4 - (h / .125) ** 2.6) + .062 * np.exp(-((x - .27) / .075) ** 2 - ((s + .02) / .075) ** 2); y = y + (bb - .030) * suave(.27, .15, h) + .020 * suave(-.12, -.155, x) * suave(.26, .2, h); p = np.stack([x, y, z * np.sign(s)]); w = ruido(p.T * V(11, 11, 17)) * .010 + np.abs(ruido(p.T * V(8, 3, 6) + 9)) * -.012 + .006 * np.abs(np.sin((x * 1.3 + s) * 23)) * suave(.27, .1, h); p[1] += w * suave(.30, .24, h); p[2] += w * np.sign(s) * suave(.26, .34, h); return p
    rejilla(mt, 84, 70, manta, (1, 1, 1), u=lambda a, b: np.stack([a, (b - .5) * 1.02]), hacia='y'); C = manta(np.zeros(61), np.linspace(.14, .86, 61)).T; tubo(mt, C, .011, 6, (.2, 1, 1), (-1, 0)); al = Malla()
    def almo(a, b): t = (a - .5) * 2 * PI; f = (b - .5) * PI; sp = lambda v, e: np.sign(v) * np.abs(v) ** e; c = np.cos(f); x = sp(np.cos(t), .55) * sp(c, .5) * .135; z = sp(np.sin(t), .55) * sp(c, .5) * .205; y = sp(np.sin(f), .8) * .062 * (1 - .42 * np.exp(-((x + .0) / .07) ** 2 - (z / .09) ** 2) * (b > .5)); p = np.stack([x, y, z]); return p + ruido(p.T * 19) * .009 + .004 * np.sin(np.arctan2(z, x) * 12) * suave(.5, 1, np.hypot(x / .135, z / .205))
    rejilla(al, 48, 22, almo, (.2, 1, 1), u=lambda a, b: np.stack([a - 2, b]), flip=True); al2 = Malla().suma(al, T(-.325, .545, 0) @ G('z', -8)); ocluye([cuna, mt, al2], suelo=0, dist=.3, n=64); D['cuna'], D['manta'], D['almohada'] = saca(cuna), saca(mt), saca(al2)
    # — chupete — cuelga de la anilla (origen arriba, en la anilla). Tamaño real
    m = Malla(); BL, RO, TE = (.93, .90, .84), (.72, .05, .06), (.80, .55, .32); esc = sg.Polygon(spl([(.021, .004), (.017, .0145), (.006, .0105), (-.006, .0105), (-.017, .0145), (-.021, .004), (-.021, -.004), (-.017, -.0145), (-.006, -.0105), (.006, -.0105), (.017, -.0145), (.021, -.004)], 5)); esc = esc.difference(so_([sg.Point(s * .0125, 0).buffer(.0028) for s in (-1, 1)])); k = Malla()
    relieve(k, esc, [(0, .0008), (.0012, .0024), (.003, .0028)], .0022, -.0008, BL, (.25, 2), f=lambda P: P - np.stack([0 * P[:, 0], 0 * P[:, 0], 9 * P[:, 0] ** 2], 1)); torno(q := Malla(), [(.0085, .002), (.0085, .0055), (.0072, .0070), (.0, .0074)], 18, RO, (.25, 2), ang=50); k.suma(q, G('x', 90)); torno(q := Malla(), [(.0055, .0), (.0052, .008), (.0060, .014), (.0085, .020), (.0088, .025), (.006, .030), (.0, .032)], 16, TE, (.2, 4), ang=80); k.suma(q, T(0, 0, -.001) @ G('x', -90)); th = np.linspace(0, 2 * PI, 33)[:-1]; tubo(k, np.stack([np.sin(th) * .0150, np.cos(th) * .0150 + .013, .0085 + .002 * np.cos(th)], 1), .0019, 8, RO, (.25, 2), cerrado=True); m.suma(k, T(0, -.0265, -.0085)); ocluye([m], dist=.02, n=40, sesgo=.0002); D['chupete'] = saca(m)
    # — caballito de madera con ruedas, mirando a +X —
    m = Malla(); sil = spl(V(31, 36.5, 24.5, 45, 22.3, 50.5, 20, 45.5, 13.5, 41, 6, 33.5, -4, 31.5, -13, 33, -18.5, 30.5, -20.5, 24, -17, 14, -19, 5, -18, 2.2, -11.5, 2.2, -11, 6, -9.5, 13, -6, 18.5, 1, 17.4, 7.5, 18.5, 9.2, 11, 8, 5, 8.2, 2.2, 14.2, 2.2, 14.2, 6, 15.5, 13, 18.8, 23, 20.5, 31, 23, 33.8, 28, 31.6, 31.4, 32.8).reshape(-1, 2), 5) / 100; cab = sg.Polygon(sil).buffer(0); k = Malla(); relieve(k, cab, [(0, .014), (.004, .0215), (.010, .0265), (.022, .031), (.045, .034)], .012, 0, (.86, .80, .68), (.45, 5), dorso=False, ang=45); p, n, u, c, i = k.todo(); q = p[:, :2] * 100
    sil_ = (np.abs(q[:, 0] + .5) < 7.2 + .12 * (q[:, 1] - 22)) & (q[:, 1] > 21.0) & (q[:, 1] < 60); bor = sil_ & ((np.abs(np.abs(q[:, 0] + .5) - 6.4) < .8) | (q[:, 1] < 22.6)); c[sil_, :3] = (.62, .05, .045); c[bor, :3] = (.83, .58, .16); c[q[:, 1] < 5.4, :3] = (.10, .07, .05); r_ = (np.abs((q[:, 0] - 26.6) * .8 - (q[:, 1] - 38) * .55 ) < .7) & (q[:, 0] > 20) ; c[r_, :3] = (.62, .05, .045); m.mete(p, n, i, (.45, 5), c); p2, n2, i2 = mueve(p, n, i, S(1, 1, -1)); m.mete(p2, n2, i2, (.45, 5), c)
    for s in (-1, 1): bola(m, .0075, (.248, .405, s * .0285), 9, 6, (.03, .02, .015), (.15, 2), (1, 1, .5)); bola(m, .0035, (.252, .409, s * .0322), 6, 4, (.95, .93, .88), (.3, 2), (1, 1, .4))
    for i in range(9): t = i / 8; x, y = np.interp(t, [0, .35, 1], [21.4, 14.5, 7.0]) / 100, np.interp(t, [0, .35, 1], [47, 42.5, 35.3]) / 100; [tubo(m, bez((x, y - .004, 0), (x - .008, y + .02, s * .012), (x - .02, y + .012, s * .036), (x - .022 - .006 * (i % 3), y - .055 - .008 * (i * 7 % 3), s * .040), n=7), lambda k: .0072 * (1 - .55 * k), 5, (.30, .12, .05), (.8, 3)) for s in (-1, 1)]
    for i in range(7): tubo(m, bez((-.186, .30, 0), (-.24, .31, (i - 3) * .006), (-.25, .22, (i - 3) * .009), (-.225 - .004 * (i % 3), .12 + .01 * (i % 2), (i - 3) * .010), n=8), lambda k: .0062 * (1 - .5 * k), 5, (.30, .12, .05), (.8, 3))
    caja(m, .46, .022, .14, .005, T(-.02, .012, 0), (.10, .24, .13)); m.U[-1][:] = (.45, 5); 
    for x in (-.19, .15):
        tubo(m, [(x, -.008, -.092), (x, -.008, .092)], .006, 8, HI, HU)
        for s in (-1, 1): k = Malla(); torno(k, [(.0, -.011), (.040, -.011), (.045, -.007), (.045, .007), (.040, .011), (.014, .012), (.012, .018), (.0, .019)], 22, (.62, .05, .045), (.45, 5), ang=40); m.suma(k, T(x, -.008, s * .080) @ G('x', 90 * s))
    m = Malla().suma(m, T(0, .053, 0)); ocluye([m], suelo=0, dist=.12, n=56); D['caballito'] = saca(m)
    # — altar con paño de terciopelo (uv: perímetro en m, caída en m; >0 cuelga) —
    m = Malla(); AX, AZ, AY = .98, .44, .92
    def pano(a, b):
        t = a * 2 * PI + PI / 2; n = 7.; c, s = np.cos(t), np.sin(t); q = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n); ux, uz = c * q, s * q; bt = .34; k = np.clip(b / bt, 0, 1); dr = np.clip((b - bt) / (1 - bt), 0, 1); esq = np.exp(-((np.abs(ux * uz) - 1) / .35) ** 2); per = (np.where(np.abs(ux) > np.abs(uz), uz * AZ, ux * AX)); f = np.sin(per * 21 + 1.7 * np.sin(per * 5) + ux) * .6 + np.sin(per * 47 + 3 * uz) * .22; r = .010 + dr ** .8 * (.030 * f + .035 + .09 * esq); red = .022 * np.sin(np.clip(dr / .03, 0, 1) * PI / 2)
        x = ux * AX * k + ux * (red + r * (dr > 0)); z = uz * AZ * k + uz * (red + r * (dr > 0)); y = AY - .022 * (1 - np.cos(np.clip(dr / .03, 0, 1) * PI / 2)) - dr * .80 + .012 * np.sin(per * 21 + 1) * dr; p = np.stack([x, y, z]); w = ruido(p.T * V(5, 5, 9)) * .0035 * (dr <= 0); p[1] += w; return p
    rejilla(m, 150, 30, pano, (1, 1, 1), u=lambda a, b: np.stack([a * 4.4, (b - .34) / .66 * .80]), hacia='y'); ocluye([m], suelo=0, dist=.3, n=56); D['altar'] = saca(m)
    # — la playa: montón de arena (uv propia) y trastos por piezas, en metros de maqueta, origen en la mesa —
    ar = Malla()
    def arena(a, b): t = a * 2 * PI; r = b * (.385 + .03 * np.sin(t * 3 + 1) + .02 * np.sin(t * 5)); x, z = np.sin(t) * r * 1.0, np.cos(t) * r * .74; y = .075 * (1 - b ** 1.6) + .030 * np.exp(-((x + .13) / .11) ** 2 - ((z + .08) / .1) ** 2) + ruido(np.stack([x, 0 * x, z], 1) * 13) * .012 * (1 - b ** 4) + ruido(np.stack([x, 0 * x, z], 1) * 38) * .0035 * (1 - b ** 4) - .004 * b ** 8; return np.stack([x, y, z])
    rejilla(ar, 90, 40, arena, u=lambda a, b: np.stack([a, b]), hacia='y'); hy = lambda x, z: float(arena(np.array([math.atan2(x, z / .74) / (2 * PI) % 1]), np.array([math.hypot(x, z / .74) / .385]))[1][0]); PL = {}; RJ, AM, BQ, AZU = (.80, .035, .03), (.98, .72, .06), (.95, .93, .88), (.02, .33, .62)
    m = Malla(); k = Malla(); tubo(k, [(0, -.03, 0), (0, .56, 0)], .0065, 10, BQ, (.3, 2)); NG = 8                       # sombrilla: 8 gajos rojos y amarillos, con ondas y varillas
    for g in range(NG):
        def gajo(a, b, dz=0.): t = (g + a) / NG * 2 * PI; hu = np.abs(np.sin(a * PI)); r = .255 * b * (1 - .055 * hu * b); y = .555 - .125 * b ** 2.0 - .010 * hu * b * (1 - .0 * b) - dz; return np.stack([np.sin(t) * r, y, np.cos(t) * r])
        rejilla(k, 8, 9, gajo, RJ if g % 2 else AM, (.65, 3)); rejilla(k, 8, 7, lambda a, b: gajo(a, b, .0015), RJ if g % 2 else AM, (.65, 3), flip=True)
        def vol(a, b): p = gajo(a, 1 + 0 * b); q = (a * 3) % 1; return p - np.stack([0 * a, b * (.018 + .012 * np.sin(q * PI)), 0 * a]) + np.stack([np.sin((g + a) / NG * 2 * PI), 0 * a, np.cos((g + a) / NG * 2 * PI)]) * b * .006
        rejilla(k, 9, 2, vol, BQ, (.65, 3), flip=True); rejilla(k, 9, 2, lambda a, b: vol(a, b) * V(.996, 1, .996)[:, None], BQ, (.65, 3)); t = g / NG * 2 * PI; tubo(k, [(np.sin(t) * r, .5525 - .125 * (r / .255) ** 2 - .001, np.cos(t) * r) for r in np.linspace(.01, .255, 6)], .0018, 5, BQ, (.35, 1)); tubo(k, [(np.sin(t) * .008, .42, np.cos(t) * .008), (np.sin(t) * .125, .515, np.cos(t) * .125)], .0015, 4, BQ, (.35, 1))
    bola(k, .010, (0, .562, 0), 10, 7, RJ, (.3, 2)); m.suma(k, T(-.085, hy(-.085, -.06), -.06) @ G('z', 9) @ G('x', -7)); PL['sombrilla'] = m
    m = Malla(); k = Malla(); torno(k, [(.030, 0), (.044, .078), (.047, .080), (.047, .086), (.043, .086), (.0415, .080), (.028, .004), (.0, .004)], 26, RJ, (.28, 2), ang=40); torno(k, [(.0402, .052), (.0425, .053), (.0432, .062), (.0412, .063)], 26, AM, (.28, 2)); tubo(k, bez((-.046, .080, 0), (-.044, .135, .02), (.044, .135, .02), (.046, .080, 0), n=12), .0024, 6, BQ, (.3, 2)); torno(k, [(.0405, .070), (.02, .079), (.0, .083)], 22, (.86, .69, .42), (.95, 0)); m.suma(k, T(.115, hy(.115, .155) - .006, .155) @ G('z', -7)); PL['cubo'] = m
    k = Malla(); pa = sg.Polygon(spl([(-.018, .0), (.018, .0), (.021, .03), (.017, .048), (.0, .055), (-.017, .048), (-.021, .03)], 5)); relieve(k, pa, [(0, .0008), (.002, .0022), (.004, .0012)], .006, -.0015, AM, (.28, 2), f=lambda P: P + np.stack([0 * P[:, 0], 0 * P[:, 0], 18 * P[:, 0] ** 2], 1)); tubo(k, [(0, .050, 0), (0, .115, .004)], .0042, 8, AM, (.28, 2)); th = np.linspace(0, 2 * PI, 21)[:-1]; tubo(k, np.stack([np.sin(th) * .011, .124 + np.cos(th) * .011, .0045 + 0 * th], 1), .0034, 7, AM, (.28, 2), cerrado=True); m = Malla(); m.suma(k, T(.205, hy(.205, .10) + .072, .115) @ G('z', 24) @ G('x', 168)); PL['pala'] = m
    k = Malla(); 
    def flot(a, b): t, g = a * 2 * PI, b * 2 * PI; r = .031 * (1 + .012 * np.sin(t * 40) * (np.cos(g) < -.5)); q = .078 + r * np.cos(g); return np.stack([np.sin(t) * q, r * np.sin(g), np.cos(t) * q])
    rejilla(k, 64, 16, flot, lambda a, b: np.where((np.floor(a * 10 + .001) % 2 < 1)[None], np.array(RJ)[:, None], np.array(BQ)[:, None]), (.2, 2), flip=True); m = Malla(); m.suma(k, T(.235, hy(.235, -.05) + .085, -.075) @ G('y', -24) @ G('x', 74)); PL['flotador'] = m
    k = Malla(); MA = (.66, .43, .22)                               # tumbona plegable con lona a rayas
    for s in (-1, 1): z = s * .062; tubo(k, [(-.085, .0, z), (.075, .165, z)], .0052, 6, MA, (.5, 5)); tubo(k, [(.085, .0, z * .88), (-.040, .115, z * .88)], .0052, 6, MA, (.5, 5)); tubo(k, [(.028, .117, z * 1.1), (.075, .030, z * 1.1)], .0036, 6, MA, (.5, 5))
    for p in ((.075, .165), (-.085, .004), (.085, .004), (-.042, .115)): tubo(k, [(p[0], p[1], -.068), (p[0], p[1], .068)], .0050, 6, MA, (.5, 5))
    lona = lambda a, b, d=0.: (lambda q: np.stack([q[:, 0], q[:, 1] - d, (a - .5) * .106]))(bez((.076, .171), (.030, .085), (-.005, .045), (-.043, .121), n=200)[np.clip((b * 200).astype(int), 0, 200)]); fr = lambda a, b: np.where((np.floor(np.clip(a, 0, .9999) * 7) % 2 < 1)[None], np.array(AZU)[:, None], np.array(BQ)[:, None]); rejilla(k, 28, 14, lona, fr, (.75, 3)); rejilla(k, 28, 14, lambda a, b: lona(a, b, .0012), fr, (.75, 3), flip=True); m = Malla(); m.suma(k, T(-.165, hy(-.165, .075) - .004, .085) @ G('y', 205)  @ S(1.12)); PL['tumbona'] = m
    k = Malla(); le = lambda s: sa.translate(sg.Polygon(spl([(-.020, .012), (.0, .0145), (.020, .012), (.0215, -.002), (.012, -.015), (-.008, -.0155), (-.020, -.006)], 5)), s * .0245, 0); NE = (.02, .02, .022)
    for s in (-1, 1): q = le(1) if s > 0 else sa.scale(le(1), -1, 1, origin=(0, 0)); relieve(k, q.difference(q.buffer(-.0032)), [(0, .0014), (.001, .0022)], .0028, -.0014, NE, (.12, 2)); relieve(k, q.buffer(-.003), [(0, .0002), (.004, .0010)], .005, -.0002, (.05, .025, .02), (.03, 2)); tubo(k, bez((s * .0445, .009, 0), (s * .049, .009, -.02), (s * .046, .009, -.05), (s * .044, -.004, -.062), n=8), .0018, 6, NE, (.12, 2))
    tubo(k, bez((-.006, .006, .0005), (-.003, .009, .001), (.003, .009, .001), (.006, .006, .0005), n=5), .0016, 6, NE, (.12, 2)); m = Malla(); m.suma(k, T(.01, hy(.01, .20) + .017, .215) @ G('y', -14) @ G('x', -16) @ S(1.25)); PL['gafas'] = m
    k = Malla(); est = sg.Polygon([(math.sin(i * PI / 5) * (.030 if i % 2 == 0 else .011), math.cos(i * PI / 5) * (.030 if i % 2 == 0 else .011)) for i in range(10)]).buffer(.003); relieve(k, est, [(0, .001), (.003, .005), (.008, .0085)], .0045, -.001, (.78, .30, .12), (.8, 0), dorso=False, mitra=False); m = Malla(); m.suma(k, T(-.03, hy(-.03, .165) - .001, .175) @ G('x', -72) @ G('z', 15)); PL['estrella'] = m
    ocluye([ar, *PL.values()], suelo=0, dist=.13, n=56); D['arena'] = saca(ar); m = Malla(); parte = {}; o = 0
    for n, q in PL.items(): t = q.todo(); m.suma(q); m.C[-1] = t[3]; parte[n] = [o * 3, len(t[4]) * 3, *t[0].mean(0).round(4).tolist()]; o += len(t[4])
    D['playa'] = saca(m); return D, dict(playa=parte)

# ══ 5 · las letras: capitales románicas de 3 m, relieve con bisel. uv = (x, y) en metros de la letra ══
def silueta_letras():
    H = 3.; asta = lambda x0, y0, x1, y1, w0, w1, w2: trazo(np.stack([np.linspace(x0, x1, 25), np.linspace(y0, y1, 25)], 1), [w0, w1, w2])
    def palo(a, b, wa, wm, wb):        # asta con talle: más fina en el centro, abierta en los extremos, cortada recta
        a, b = V(*a), V(*b); t = np.linspace(0, 1, 33)[:, None]; c = a + (b - a) * t; n = nz(V(-(b - a)[1], (b - a)[0])); e = np.abs(t - .5) * 2; w = np.where(t < .5, wm + (wa - wm) * e ** 3.2, wm + (wb - wm) * e ** 3.2) / 2; return sg.Polygon(np.concatenate([c + n * w, (c - n * w)[::-1]]))
    corta = sg.box(-9, 0, 9, H)
    def pie(x, w, y, s): return sg.Polygon([(x - w / 2, y), (x + w / 2, y), (x + w / 2 - .02, y + s * .10), (x + w * .30, y + s * .19), (x - w * .30, y + s * .19), (x - w / 2 + .02, y + s * .10)])
    A = so.unary_union([palo((-.93, -.05), (-.10, 3.2), .56, .46, .50), palo((.90, -.05), (.10, 3.2), .80, .66, .62), pie(-.93, .86, 0, 1), pie(.90, 1.10, 0, 1), sg.box(-.62, 2.80, .62, 3.0).union(pie(0, 1.30, 3.0, -1)), palo((-.72, 1.28), (.02, .70), .28, .24, .27), palo((.74, 1.28), (-.02, .70), .28, .24, .27)]).intersection(corta)
    N = so.unary_union([palo((-.86, -.05), (-.86, 3.05), .56, .46, .56), palo((.86, -.05), (.86, 3.05), .56, .46, .56), palo((-1.0, 3.02), (.98, -.02), .72, .66, .72).intersection(sg.box(-1.13, 0, 1.13, 3)), pie(-.86, .92, 0, 1), pie(.86, .60, 0, 1), pie(.86, .92, 3, -1), sg.box(-1.32, 2.86, -.6, 3.0).union(pie(-.92, .86, 3.0, -1))]).intersection(corta)
    r = .035; return {k: g.buffer(-r).buffer(2 * r).buffer(-r) for k, g in (('A', A), ('N', N))}
def letras():
    D, E = {}, {}
    for k, g in silueta_letras().items():
        m = Malla(); relieve(m, g, [(0, .24), (.012, .262), (.030, .278), (.075, .312), (.092, .318), (.110, .316), (.118, .309)], .13, -.27, (1, 1, 1), ang=38, tri=.03); 
        # dorso biselado: el plano trasero se queda liso; basta
        ocluye([m], suelo=0, dist=.8, n=56); D['letra' + k] = saca(m, nb=12); b = g.bounds; E[k] = dict(caja=[round(x, 4) for x in b], anillos=[np.asarray(r.simplify(.004).coords).round(3).tolist() for q in (g.geoms if hasattr(g, 'geoms') else [g]) for r in (q.exterior, *q.interiors)])
    return D, E

def ph(n, k, res='1k'):
    import urllib.request; f = f'/tmp/atr/tex/{n}_{k}.jpg'
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True); g = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=60).read(); J = json.loads(g('https://api.polyhaven.com/files/' + n)); q = {'d': 'Diffuse', 'n': 'nor_gl', 'r': 'Rough'}[k]; open(f, 'wb').write(g(J[q][res]['jpg']['url']))
    from PIL import Image; return Image.open(f).convert('RGB')
def texturas():
    s = lambda im, n, q, t=1024: (im.resize((t, t), 1) if im.size[0] != t else im).save(os.path.join(AS, n), quality=q, method=6)
    s(ph('stone_pavers', 'd'), 'ana-atrezo-losa.webp', 66); s(ph('stone_pavers', 'n'), 'ana-atrezo-losa-n.webp', 60); s(ph('wood_table_worn', 'd'), 'ana-atrezo-madera.webp', 66)

if __name__ == '__main__':
    q = sys.argv[1] if len(sys.argv) > 1 else 'todo'; todo = q == 'todo'
    if q == 'texturas' or todo: texturas()
    if q in ('sala',) or todo: escribe(os.path.join(AS, 'ana-atrezo-sala.pack'), haz_sala())
    if q in ('corona', 'letras') or todo: L, X = letras(); escribe(os.path.join(AS, 'ana-atrezo-oro.pack'), {'corona': saca(corona(), uv=False, nb=12), **L}, extras=X)
    if q in ('cosas', 'gorros') or todo: C, X = cosas(); escribe(os.path.join(AS, 'ana-atrezo.pack'), {**C, **gorros()}, extras=X)
