"""Piezas de cantería para los monumentos de Ana (ana_castillo.py, ana_pilar.py): se acumulan en P, N, U, C, I y hornea() las une, orienta y les calcula la oclusión."""
import multiprocessing as mp
import numpy as np
import bpy  # noqa: F401 (trae mathutils)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R = np.random.default_rng(7); K = 1 / 2.6
P, N, U, C, I = [], [], [], [], []

def malla(p, n, uv, c, nu, nv):
    o = sum(len(a) for a in P); P.append(p); N.append(n); U.append(uv); C.append(c)
    g = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]).ravel() + o; I.append(np.stack([g, g + 1, g + nu + 2, g, g + nu + 2, g + nu + 1], 1).reshape(-1, 3))
def cara(p0, du, dv, w, h, tipo=0, tono=None, paso=1.5, u0=0, v0=None, filo=1):      # rectángulo subdividido; normal = du × dv
    p0, du, dv = map(lambda a: np.asarray(a, float), (p0, du, dv)); nu, nv = max(1, int(np.ceil(w / paso))), max(1, int(np.ceil(h / paso))); a, b = np.meshgrid(np.linspace(0, w, nu + 1), np.linspace(0, h, nv + 1)); a, b = a.ravel(), b.ravel()
    p = p0 + a[:, None] * du + b[:, None] * dv; n = np.cross(du, dv); vv = p[:, 1] if abs(dv[1]) > .5 else b; t = R.uniform(.35, .65) if tono is None else tono
    e = np.minimum(np.minimum(a, w - a), np.minimum(b, h - b)); fil = np.where(e < 1e-6, 1., 0.) * filo; malla(p, np.tile(n, (len(p), 1)), np.stack([(a + u0) * K, -vv * K], 1), np.stack([np.full(len(p), tipo), np.full(len(p), t), fil, np.ones(len(p))], 1), nu, nv)
UP = np.array([0, 1., 0])
def bloque(c, d, L, H, T, y0=None, tapa=True, base=False, tipo=0, paso=1.5, tono=None):   # caja orientada: c = centro en planta, d = dirección en planta, y0 = base
    d = np.array([d[0], 0, d[1]], float); d /= np.linalg.norm(d); n = np.cross(d, UP); c = np.array([c[0], y0, c[1]], float); s = R.uniform(0, 9); t = R.uniform(.35, .65) if tono is None else tono
    cara(c - d * L / 2 + n * T / 2, d, UP, L, H, tipo, t, paso, s) if np.dot(np.cross(d, UP), n) > 0 else None
    cara(c + d * L / 2 - n * T / 2, -d, UP, L, H, tipo, t, paso, s + 3); cara(c + d * L / 2 + n * T / 2, -n, UP, T, H, tipo, t, paso, s + 5); cara(c - d * L / 2 - n * T / 2, n, UP, T, H, tipo, t, paso, s + 7)
    if tapa: cara(c - d * L / 2 + n * T / 2 + UP * H, d, -n, L, T, tipo, t, paso, s)
    if base: cara(c - d * L / 2 - n * T / 2, d, n, L, T, tipo, t, paso, s)
def almenas(a, b, y, T=.55, off=0., w=1.15, hueco=.8, h=1.15, peto=.65):       # peto corrido y merlones
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.hypot(*d); d /= L; n = np.array([-d[1], d[0]]) * -1; q = lambda s: a + d * s + n * off
    bloque(q(L / 2), d, L, peto, T, y); m = max(1, int(round((L - w) / (w + hueco)))); st = (L - w) / m if m else 0
    for i in range(m + 1):
        r = R.random(); k = h * (R.uniform(.82, 1.05) if r > .09 else R.uniform(.15, .5)); bloque(q(w / 2 + i * st), d, w * R.uniform(.92, 1.), k, T * .96, y + peto, paso=3)
def tubo(cx, cz, r0, r1, y0, y1, a0=0, a1=2 * np.pi, seg=24, tapa=True, tipo=0, paso=1.5):
    nu = seg; nv = max(1, int(np.ceil((y1 - y0) / paso))); a, b = np.meshgrid(np.linspace(a0, a1, nu + 1), np.linspace(0, 1, nv + 1)); a, b = a.ravel(), b.ravel(); r = r0 + (r1 - r0) * b; y = y0 + (y1 - y0) * b
    s = (r0 - r1) / (y1 - y0); n = np.stack([np.sin(a), np.full_like(a, s), np.cos(a)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); t = R.uniform(.35, .65)
    malla(np.stack([cx + np.sin(a) * r, y, cz + np.cos(a) * r], 1), n, np.stack([a * max(r0, r1) * K, -y * K], 1), np.stack([np.full_like(a, tipo), np.full_like(a, t), (b > .999) * 1., np.ones_like(a)], 1), nu, nv)
    if tapa: a, b = np.meshgrid(np.linspace(a0, a1, nu + 1), [r1, .01]); a, b = a.ravel(), b.ravel(); malla(np.stack([cx + np.sin(a) * b, np.full_like(a, y1), cz + np.cos(a) * b], 1), np.tile(UP, (len(a), 1)), np.stack([np.sin(a) * b * K, np.cos(a) * b * K], 1), np.stack([np.full_like(a, tipo), np.full_like(a, .5), np.zeros_like(a), np.ones_like(a)], 1), nu, 1)
def torre_redonda(cx, cz, r, y0, y1):
    tubo(cx, cz, r * 1.07, r, y0, y1 - .5); tubo(cx, cz, r + .16, r + .16, y1 - .5, y1, tapa=True); m = int(2 * np.pi * r / 2.0)
    for i in range(m):
        a = (i + .5) / m * 2 * np.pi; k = 1.7 * (R.uniform(.85, 1.05) if R.random() > .1 else R.uniform(.3, .6)); bloque((cx + np.sin(a) * (r - .12), cz + np.cos(a) * (r - .12)), (np.cos(a), -np.sin(a)), 1.12, k, .5, y1, paso=3)
    tubo(cx, cz, r + .1, r + .1, y1, y1 + .6, seg=24, tapa=False)
    for a in np.linspace(0, 2 * np.pi, 5)[:-1] + .5: hueco((cx + np.sin(a) * r * 1.03, cz + np.cos(a) * r * 1.03), (np.sin(a), np.cos(a)), y0 * 0 + (y1) * .55, .16, 1.25)
def hueco(c, n, y, w, h, arco=False, doble=False, marco=True):       # saetera o ventana: hueco oscuro con marco saliente
    n = np.array([n[0], 0, n[1]], float); n /= np.linalg.norm(n); d = np.cross(UP, n); c = np.array([c[0], y, c[1]]) + n * .03
    def panel(cc, w, h):
        if arco:
            a = np.linspace(0, np.pi, 9); pts = np.concatenate([[[-w / 2, 0], [w / 2, 0]], np.stack([np.cos(a) * w / 2, h - w / 2 + np.sin(a) * w / 2], 1)]); p = cc + pts[:, :1] * d + pts[:, 1:] * UP; o = sum(len(x) for x in P); P.append(p); N.append(np.tile(n, (len(p), 1))); U.append(pts * K); C.append(np.tile([1., .5, 0, 1.], (len(p), 1))); I.append(np.array([[o, o + i, o + i + 1] for i in range(1, len(p) - 1)]))
            if marco:
                for i in range(8): m = (a[i] + a[i + 1]) / 2; q = cc + d * np.cos(m) * (w / 2 + .14) + UP * (h - w / 2 + np.sin(m) * (w / 2 + .14)); dovela(q, d * np.sin(m) * -1 + UP * np.cos(m), n, w * .5 * np.pi / 8 + .12, .28, .13)
        else: cara(cc - d * w / 2, d, UP, w, h, 1, .5, 9, filo=0)
    if doble: panel(c - d * w * .62, w, h); panel(c + d * w * .62, w, h)
    else: panel(c, w, h)
    if marco and not arco:
        for s in (-1, 1): dovela(c + d * s * (w / 2 + .11) + UP * h / 2, UP, n, h, .2, .06)
        dovela(c + UP * (h + .14), d, n, w + .7, .26, .1); dovela(c - UP * .1, d, n, w + .5, .18, .12)
def dovela(q, t, n, L, W, D):        # piedra saliente: centro, dirección larga, normal
    t = t / np.linalg.norm(t); b = np.cross(n, t); a = q - t * L / 2 - b * W / 2 + n * D; f = R.uniform(.45, .8); cara(a, t, b, L, W, 0, f, 9, R.uniform(0, 5))
    cara(q - t * L / 2 + b * W / 2 + n * D, t, -n, L, D, 0, f, 9); cara(q + t * L / 2 - b * W / 2 + n * D, -t, -n, L, D, 0, f, 9); cara(q - t * L / 2 - b * W / 2 + n * D, b, -n, W, D, 0, f, 9); cara(q + t * L / 2 + b * W / 2 + n * D, -b, -n, W, D, 0, f, 9)
def torre(cx, cz, wx, wz, y0, y1, alm=True):
    bloque((cx, cz), (1, 0), wx, y1 - y0, wz, y0); bloque((cx, cz), (1, 0), wx + .36, .32, wz + .36, y1, base=True)
    if alm: x0, x1, z0, z1 = cx - wx / 2 - .1, cx + wx / 2 + .1, cz - wz / 2 - .1, cz + wz / 2 + .1; y = y1 + .32; almenas((x0, z1), (x1, z1), y, off=.28); almenas((x1, z0), (x0, z0), y, off=.28); almenas((x1, z1), (x1, z0), y, off=.28); almenas((x0, z0), (x0, z1), y, off=.28)
def tejado(x0, x1, z0, z1, y, alto):  # a dos aguas, cumbrera a lo largo de Z
    xm = (x0 + x1) / 2; w = (x1 - x0) / 2 + .35; s = np.hypot(w, alto); a = np.array([w, alto, 0]) / s
    cara((x0 - .35, y, z1 + .3), a, (0, 0, -1), s, z1 - z0 + .6, .5, .5, 1.2); b = np.array([-w, alto, 0]) / s; cara((x1 + .35, y, z0 - .3), b, (0, 0, 1), s, z1 - z0 + .6, .5, .5, 1.2)
    for z, n in ((z1, 1), (z0, -1)): o = sum(len(q) for q in P); p = np.array([[x0, y, z], [x1, y, z], [xm, y + alto * .97, z]]); P.append(p); N.append(np.tile([0, 0, n], (3, 1))); U.append(np.stack([p[:, 0] * K, -p[:, 1] * K], 1)); C.append(np.tile([0, .5, 0, 1.], (3, 1))); I.append(np.array([[o, o + 1, o + 2] if n > 0 else [o + 1, o, o + 2]]))
def canecillos(a, b, y, n):          # cornisa con canecillos
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.hypot(*d); d /= L; n = np.array(n, float); bloque((a + b) / 2 + n * .18, d, L + .3, .28, .5, y, base=True)
    for i in range(int(L / .95)): bloque(a + d * (.5 + i * .95) + n * .16, d, .26, .34, .3, y - .34, base=True, paso=9)
def poligono(pts, y0, y1, tipo=0, tono=.5):                                 # paño por lado, normales planas hacia fuera
    pts = [np.array(p, float) for p in pts]; c = sum(pts) / len(pts)
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]; d = (b - a) / np.hypot(*(b - a)); n = np.cross([d[0], 0, d[1]], UP)
        if np.dot([n[0], n[2]], (a + b) / 2 - c) < 0: a, b, d = b, a, -d
        cara((a[0], y0, a[1]), (d[0], 0, d[1]), UP, np.hypot(*(b - a)), y1 - y0, tipo, tono, 1.5, 3 * i)
def cara3(p, tipo, tono, u=None):                                           # polígono plano cualquiera, hacia arriba
    p = np.array(p, float); n = np.cross(p[1] - p[0], p[2] - p[0]); n = n / np.linalg.norm(n); n = n if n[1] >= 0 else -n; o = sum(len(x) for x in P); e = np.array(u if u is not None else [1, 0, 0], float); e = e - n * np.dot(e, n); e /= np.linalg.norm(e); f = np.cross(n, e)
    P.append(p); N.append(np.tile(n, (len(p), 1))); U.append(np.stack([p @ e * K, p @ f * K], 1)); C.append(np.tile([tipo, tono, 0, 1.], (len(p), 1))); I.append(np.array([[o, o + i, o + i + 1] for i in range(1, len(p) - 1)]))
def losa(pts, y, tipo=0, tono=.5): cara3([(p[0], y, p[1]) for p in pts], tipo, tono)

def hornea(G, caras, suelo=lambda x, z: 0., M=28, largo=14.):              # G, caras: malla del terreno que también tapa luz
    P_, N_, U_, C_, I_ = [np.concatenate(v) for v in (P, N, U, C, I)]; return _hornea(P_, N_, U_, C_, I_, G, caras, suelo, M, largo)
def luz_(i): return luz(i)
def _hornea(P, N, U, C, I, G, caras, suelo, M, largo):
    # orientación coherente con la normal
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); mal = (f * N[I[:, 0]]).sum(1) < 0; I[mal] = I[mal][:, [0, 2, 1]]; bien = np.linalg.norm(f, axis=1) > 1e-9; I = I[bien]
    # oclusión con rayos
    T = BVHTree.FromPolygons([tuple(p) for p in np.concatenate([P, G])], [tuple(map(int, t)) for t in I] + [tuple(len(P) + v for v in t) for t in caras])
    h = (np.arange(M) + .5) / M; ph = np.pi * (1 + 5 ** .5) * np.arange(M); D = np.stack([np.cos(ph) * np.sqrt(h), np.sin(ph) * np.sqrt(h), np.sqrt(1 - h)], 1); ao = np.zeros(len(P)); _, uni, inv = np.unique(np.round(np.concatenate([P, N * 2], 1), 2), axis=0, return_index=True, return_inverse=True)
    def luz(i):
        n = N[i]; t = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0]); t /= np.linalg.norm(t); b = np.cross(n, t); s = 0; o = Vector(P[i] + n * .06 + 0)
        o.y = max(o.y, float(suelo(o.x, o.z)) + .05)
        for d in D: q = t * d[0] + b * d[1] + n * d[2]; r = T.ray_cast(o, Vector(q), largo); s += 1 if r[0] is None else min(1, r[3] / largo) ** 1.3 * .8
        return s / M
    globals()['luz'] = luz                                                  # los procesos hijos heredan el árbol al bifurcarse
    with mp.get_context('fork').Pool() as pool: val = np.array(pool.map(luz_, uni, 500))
    ao = val[inv.ravel()]; C[:, 3] = np.clip(ao ** .9, .06, 1)
    C[C[:, 0] == 1., 3] = np.minimum(C[C[:, 0] == 1., 3], .5)
    return P, N, U, C, I
