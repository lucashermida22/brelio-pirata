"""Piezas de cantería de la Sagrada Família por fuera (las usa sagrada_fuera.py). Se acumulan en el taller abierto con pieza(nombre) y hornea() calcula la oclusión.
Cada vértice lleva posición, normal y color = (tipo, tono, filo, luz). Sin UV: el material saca las texturas de la posición.
Metros, Y arriba, origen en el centro del crucero, +Z fachada de la Gloria, +X fachada del Nacimiento."""
import numpy as np, triangle as TRI
from trimesh import Trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
NUEVA, VIEJA, VIDRIO, TRENCADIS, BLANCO, BRONCE, HORMIGON, HIERRO, CIPRES, OSCURO, ESTRELLA, MADERA, TALLA = range(13)
R = np.random.default_rng(1882); UP = np.array([0, 1., 0]); MALLAS = {}; T = None

def pieza(n):
    global T
    T = MALLAS.setdefault(n, dict(P=[], N=[], C=[], I=[], n=0)); return T
def mete(p, n, i, tipo, tono=.5, filo=0.):
    p = np.asarray(p, float); m = len(p); n = np.asarray(n, float); n = np.broadcast_to(n, p.shape) / np.maximum(np.linalg.norm(np.broadcast_to(n, p.shape), axis=1, keepdims=True), 1e-9)
    c = np.empty((m, 4)); c[:, 0] = tipo; c[:, 1] = tono; c[:, 2] = filo; c[:, 3] = 1; i = np.asarray(i, int).reshape(-1, 3)
    f = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]]); mal = (f * n[i].sum(1)).sum(1) < 0; i = i.copy(); i[mal] = i[mal][:, [0, 2, 1]]; i = i[np.linalg.norm(f, axis=1) > 1e-7]
    T['P'].append(p); T['N'].append(n); T['C'].append(c); T['I'].append(i + T['n']); T['n'] += m
def rejilla(nu, nv):
    g = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]).ravel(); return np.stack([g, g + 1, g + nu + 2, g, g + nu + 2, g + nu + 1], 1).reshape(-1, 3)
def sup(f, nu, nv, tipo, tono=.5, filo=0., dentro=False, liso=True):          # superficie paramétrica f(u, v) → (n, 3), con normales por diferencias
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); u, v = u.ravel(), v.ravel(); e = 1e-4; p = f(u, v); n = np.cross(f(u + e, v) - f(u - e, v), f(u, v + e) - f(u, v - e)); n = -n if dentro else n
    fi = filo(u, v) if callable(filo) else filo; to = tono(u, v) if callable(tono) else tono; i = rejilla(nu, nv)
    if liso: mete(p, n, i, tipo, to, fi)
    else:
        q = p[i].reshape(-1, 3); c = np.repeat(np.cross(q[1::3] - q[::3], q[2::3] - q[::3]), 3, 0); s = np.sign((c * n[i].reshape(-1, 3)).sum(1, keepdims=True)); mete(q, c * np.where(s == 0, 1, s), np.arange(len(q)), tipo, to if np.isscalar(to) else to[i].ravel(), fi if np.isscalar(fi) else fi[i].ravel())

# ── muros con huecos de verdad ──
def plano(o, du, n, dv=UP):                                                   # muro llano: u a lo largo de du, v hacia dv, d metros hacia dentro
    o, du, n, dv = (np.asarray(a, float) for a in (o, du, n, dv)); return lambda u, v, d: o + np.multiply.outer(u, du) + np.multiply.outer(v, dv) - np.multiply.outer(np.broadcast_to(d, np.shape(u)), n)
def arco(w, h, y=0, x=0, n=7, p=2.):                                          # hueco parabólico con la base plana
    t = np.linspace(-1, 1, n); return np.stack([x + t * w / 2, y + h * (1 - np.abs(t) ** p)], 1) if p < 3 else np.concatenate([[[x - w / 2, y], [x + w / 2, y]], np.stack([x + np.cos(np.linspace(0, np.pi, n)) * w / 2, y + h - w / 2 + np.sin(np.linspace(0, np.pi, n)) * w / 2], 1)])
def ovalo(x, y, a, b=None, n=12, g=0): t = np.arange(n) / n * 2 * np.pi; b = b or a; return np.stack([x + np.cos(t) * a * np.cos(g) - np.sin(t) * b * np.sin(g), y + np.sin(t) * b * np.cos(g) + np.cos(t) * a * np.sin(g)], 1)
def rosa(x, y, r, n=12, r0=.32):                                              # rosetón: pétalos y un círculo central
    L = [ovalo(x, y, r * r0 * .62, n=8)]
    for k in range(n): a = k * 2 * np.pi / n; w = np.pi / n * .74; L.append(np.array([[x + np.cos(a + q * w) * r * s, y + np.sin(a + q * w) * r * s] for q, s in ((-.75, r0 + .06), (.75, r0 + .06), (1, .86), (.55, .98), (-.55, .98), (-1, .86))]))
    return L
_tri = {}
def triangula(cont, huecos, amax):
    k = (np.round(np.asarray(cont), 3).tobytes(), tuple(np.round(h, 3).tobytes() for h in huecos), amax)
    if k in _tri: return _tri[k]
    V, S, H = [], [], []
    for c in [cont, *huecos]: o = sum(map(len, V)); m = len(c); V.append(np.asarray(c, float)); S.append(np.stack([np.arange(m), (np.arange(m) + 1) % m], 1) + o)
    for h in huecos:                                                          # un punto interior de cada hueco
        t = TRI.triangulate(dict(vertices=np.asarray(h, float), segments=np.stack([np.arange(len(h)), (np.arange(len(h)) + 1) % len(h)], 1)), 'p'); H.append(t['vertices'][t['triangles'][0]].mean(0))
    d = dict(vertices=np.concatenate(V), segments=np.concatenate(S)); d.update(holes=np.array(H)) if H else None; t = TRI.triangulate(d, f'pq20a{amax:.4f}'); _tri[k] = (t['vertices'], t['triangles']); return _tri[k]
def nor(F, u, v, d):
    e = 1e-3; n = np.cross(F(u + e, v, d) - F(u - e, v, d), F(u, v + e, d) - F(u, v - e, d)); a = F(u, v, d - .01) - F(u, v, d + .01); return n * np.where((n * a).sum(1, keepdims=True) < 0, -1, 1)
def muro(F, cont, huecos=(), prof=.5, tipo=NUEVA, tono=.5, amax=2.5, d0=0., vidrio=VIDRIO, tv=.3, derrame=1., canto=0.):
    """Paño de contorno `cont` con huecos; cada hueco lleva sus jambas (prof m, con derrame) y su fondo (vidrio). canto > 0: grosor visible por fuera del contorno."""
    cont = np.asarray(cont, float); p, i = triangula(cont, huecos, amax); u, v = p.T; mete(F(u, v, d0), nor(F, u, v, d0), i, tipo, tono, 0.)
    for h in huecos:
        h = np.asarray(h, float); c = h.mean(0); k = c + (h - c) * derrame; m = len(h); a, b = np.concatenate([h, h[:1]]), np.concatenate([k, k[:1]]); ha, hb = (a[:-1] + a[1:]) / 2, 0
        A, B = F(a[:, 0], a[:, 1], d0), F(b[:, 0], b[:, 1], d0 + prof); q = np.stack([A[:-1], A[1:], B[1:], B[:-1]], 1).reshape(-1, 3); nn = np.cross(A[1:] - A[:-1], B[:-1] - A[:-1]); cen = F(np.array([c[0]]), np.array([c[1]]), d0 + prof / 2)[0]; nn = nn * np.where((nn * (cen - A[:-1])).sum(1, keepdims=True) < 0, -1, 1)
        j = np.arange(m)[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3]); mete(q, np.repeat(nn, 4, 0), j, tipo, tono, np.tile([.8, .8, 0, 0], m))
        pk, ik = triangula(k, (), 99); mete(F(pk[:, 0], pk[:, 1], d0 + prof), nor(F, pk[:, 0], pk[:, 1], d0 + prof), ik, vidrio, tv)
    if canto:
        a = np.concatenate([cont, cont[:1]]); A, B = F(a[:, 0], a[:, 1], d0), F(a[:, 0], a[:, 1], d0 + canto); m = len(cont); q = np.stack([A[:-1], A[1:], B[1:], B[:-1]], 1).reshape(-1, 3); nn = np.cross(A[1:] - A[:-1], B[:-1] - A[:-1]); c = cont.mean(0); cen = F(c[:1], c[1:], d0 + canto / 2)[0]; nn = nn * np.where((nn * (A[:-1] - cen)).sum(1, keepdims=True) < 0, -1, 1); mete(q, np.repeat(nn, 4, 0), np.arange(m)[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3]), tipo, tono, np.tile([.7, .7, 0, 0], m))

# ── barras, trompos y bultos ──
def barra(cam, ra, tipo=NUEVA, tono=.5, lados=8, giro=0., plana=False, tapas=True, ref=None, filo=0.):          # tubo de sección poligonal por un camino; ra: radio o [(ancho, fondo)…]
    cam = np.asarray(cam, float); m = len(cam); ra = np.broadcast_to(np.asarray(ra, float) if np.ndim(ra) else np.full((m, 1), ra), (m, 2)) if np.ndim(ra) != 1 else np.repeat(np.asarray(ra, float)[:, None], 2, 1)
    t = np.gradient(cam, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); r = np.asarray(ref if ref is not None else ([0, 1., 0] if abs(t[:, 1]).mean() < .8 else [1., 0, 0]), float); b = np.cross(t, r); b /= np.linalg.norm(b, axis=1, keepdims=True); c = np.cross(b, t)
    a = (np.arange(lados + 1) / lados) * 2 * np.pi + (giro if np.isscalar(giro) else 0) + np.pi / lados; g = np.zeros(m) if np.isscalar(giro) else giro
    q = cam[:, None] + (np.cos(a)[None, :, None] * b[:, None] * ra[:, :1, None] + np.sin(a)[None, :, None] * c[:, None] * ra[:, 1:, None]) / (np.cos(np.pi / lados) if lados < 7 else 1); n = np.cos(a)[None, :, None] * b[:, None] + np.sin(a)[None, :, None] * c[:, None]
    if plana:
        for k in range(lados): s = q[:, k:k + 2].reshape(-1, 3); mm = (n[:, k] + n[:, k + 1]); mete(s, np.repeat(mm, 2, 0), rejilla(1, m - 1), tipo, tono, filo)
    else: mete(q.reshape(-1, 3), n.reshape(-1, 3), rejilla(lados, m - 1), tipo, tono, filo)
    if tapas:
        for e, s in ((0, -1), (-1, 1)): mete(q[e, :-1], t[e] * s, [[0, k, k + 1] for k in range(1, lados - 1)], tipo, tono)
def trompo(c, pf, lados=16, tipo=NUEVA, tono=.5, plana=False, giro=0., eje=None, filo=0.):          # perfil [(r, y)…] girado; con pocos lados y plana, facetas
    pf = np.asarray(pf, float); a = np.arange(lados + 1) / lados * 2 * np.pi + giro; m = len(pf); q = np.stack([np.sin(a)[None] * pf[:, :1], np.repeat(pf[:, 1:], lados + 1, 1), np.cos(a)[None] * pf[:, :1]], 2)
    if eje is not None: q = q @ base(eje).T
    q = q + np.asarray(c, float)
    if plana:
        for k in range(lados):
            for j in range(m - 1): s = np.stack([q[j, k], q[j, k + 1], q[j + 1, k + 1], q[j + 1, k]]); n = np.cross(s[2] - s[0], s[3] - s[1]); o = s.mean(0) - (np.asarray(c, float) + (base(eje)[:, 1] if eje is not None else UP) * (pf[j, 1] + pf[j + 1, 1]) / 2); n = n if n @ o >= 0 else -n; mete(s, n, [[0, 1, 2], [0, 2, 3]], tipo, tono, filo)
    else:
        d = np.gradient(pf, axis=0); n = np.stack([np.sin(a)[None] * d[:, 1:], np.repeat(-d[:, :1], lados + 1, 1), np.cos(a)[None] * d[:, 1:]], 2); n = n if eje is None else n @ base(eje).T; mete(q.reshape(-1, 3), n.reshape(-1, 3), rejilla(lados, m - 1), tipo, tono, filo)
def base(e): e = np.asarray(e, float) / np.linalg.norm(e); x = np.cross(e, [0, 0, 1.] if abs(e[2]) < .9 else [1., 0, 0]); x /= np.linalg.norm(x); return np.stack([x, e, np.cross(x, e)], 1)
def bola(c, r, tipo, tono=.5, s=8, t=5): r = np.broadcast_to(r, 3); a = np.linspace(0, np.pi, t + 1); th = np.arange(s + 1) / s * 2 * np.pi; n = np.stack([np.outer(np.sin(a), np.sin(th)), np.outer(np.cos(a), 1 + 0 * th), np.outer(np.sin(a), np.cos(th))], 2).reshape(-1, 3); mete(np.asarray(c, float) + n * r, n / r, rejilla(s, t), tipo, tono)
def caja(c, m, tipo=NUEVA, tono=.5, ejes=np.eye(3), filo=0.):                  # caja orientada: centro, medidas, ejes en columnas
    c, h = np.asarray(c, float), np.asarray(m, float) / 2
    for k in range(3):
        a, b = (k + 1) % 3, (k + 2) % 3
        for s in (-1, 1): q = np.array([c + ejes[:, k] * h[k] * s + ejes[:, a] * h[a] * x + ejes[:, b] * h[b] * y for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); mete(q, ejes[:, k] * s, [[0, 1, 2], [0, 2, 3]], tipo, tono, filo)
def fruta(c, r, tono, clase=0):                                               # pináculo de trencadís: racimo, piña u hojas sobre su cáliz de piedra
    c = np.asarray(c, float); trompo(c, [(r * .5, -r * 1.1), (r * .95, -r * .55), (r * .8, -r * .3)], 8, NUEVA, .6)
    if clase == 0:
        for y, k, n in ((0, .72, 7), (.55, .8, 7), (1.1, .62, 6), (1.6, .3, 4)):
            for i in range(n): a = (i + (y * 1.8 % 1)) * 2 * np.pi / n; bola(c + r * np.array([np.sin(a) * k, y, np.cos(a) * k]), r * .42, TRENCADIS, tono, 6, 4)
    elif clase == 1:
        trompo(c, [(r * .6, -r * .3), (r * 1.02, r * .3), (r * .9, r * 1.2), (r * .25, r * 2.1), (0.01, r * 2.3)], 10, TRENCADIS, tono)
        for i in range(6): a = i * np.pi / 3; barra([c + r * np.array([np.sin(a) * k, y, np.cos(a) * k]) for k, y in ((.85, -.3), (1.2, .7), (.95, 1.7), (.55, 2.3))], np.array([.18, .3, .22, .05]) * r, TRENCADIS, (tono + .33) % 1, 5)
    else:
        for i in range(9): a = i * 2 * np.pi / 9; barra([c + r * np.array([np.sin(a) * k, y, np.cos(a) * k]) for k, y in ((.3, -.3), (.8, .5), (.7, 1.5), (.95, 2.1))], np.array([.2, .34, .26, .04]) * r, TRENCADIS, tono + .05 * (i % 2), 5)
        bola(c + [0, r * 1.9, 0], r * .45, BLANCO, .5, 8, 5)

# ── oclusión ──
def junta(n):
    m = MALLAS[n]
    if isinstance(m['P'], list): m.update(P=np.concatenate(m['P']), N=np.concatenate(m['N']), C=np.concatenate(m['C']), I=np.concatenate(m['I']))
    return m
def hornea(n, tapan=(), rayos=48, largo=16., suelo=True, base_=.05):             # tapan: [(P, I)…] que también quitan luz
    m = junta(n); P, N = m['P'], m['N']; V, I, o = [], [], 0
    for p, i in [(P, m['I']), *tapan]: V.append(p); I.append(i + o); o += len(p)
    if suelo: V.append(np.array([[-300, 0, -300], [300, 0, -300], [300, 0, 300], [-300, 0, 300.]])); I.append(np.array([[0, 1, 2], [0, 2, 3]]) + o)
    q = RayMeshIntersector(Trimesh(np.concatenate(V), np.concatenate(I), process=False)); h = (np.arange(rayos) + .5) / rayos; ph = np.pi * (1 + 5 ** .5) * np.arange(rayos); D = np.stack([np.cos(ph) * np.sqrt(h), np.sin(ph) * np.sqrt(h), np.sqrt(1 - h)], 1)
    _, uni, inv = np.unique(np.round(np.concatenate([P * 50, N * 6], 1)), axis=0, return_index=True, return_inverse=True); p, nn = P[uni], N[uni]; t = np.cross(nn, np.where(np.abs(nn[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]])); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); b = np.cross(nn, t); luz = np.zeros(len(p)); O = p + nn * base_
    for d in D:
        w = t * d[0] + b * d[1] + nn * d[2]; loc, ray, _ = q.intersects_location(O, w, multiple_hits=False); s = np.ones(len(p)); dist = np.linalg.norm(loc - O[ray], axis=1); s[ray] = np.minimum(1, dist / largo) ** 1.2 * .85; luz += s
    m['C'][:, 3] = np.clip((luz / rayos)[inv.ravel()] ** .95, .03, 1); return m
def empaqueta(n):
    m = junta(n); c = m['C'].copy(); c[:, 0] = c[:, 0] * 20 / 255; return dict(position=m['P'], normal=np.round(m['N'] / np.maximum(np.linalg.norm(m['N'], axis=1, keepdims=True), 1e-9) * 60) / 60, color=np.round(np.clip(c, 0, 1) * 255), index=m['I'])
