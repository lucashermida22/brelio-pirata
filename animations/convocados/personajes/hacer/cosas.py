"""Lo que no es ropa: caretas con la foto tal cual, pelo, piel a la vista, y los objetos de Alex."""
import os
import numpy as np
from PIL import Image, ImageDraw
from cuerpo import HUESOS, IX, compacta, copia_pesos, normales, nrm, sm, subdivide
from pose import aplica, eje
from ropa import banda, cojin, cubo, orienta, peso, suave, torno, tubo

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
# (foto del repo, recorte cuadrado: x, y, lado). Los mismos recortes que usan las otras escenas
FOTOS = {'alex': ('media/jugadores/p1.jpg', None), 'alvaro': ('media/alvaro/alvaro.jpg', (118, 48, 202)),
         'lucas': ('media/jugadores/p2.jpg', None),
         'jordi': ('/mnt/project-files/lerelio-trailer/convocados/jordi/foto.png', (362, 352, 405))}   # no está en el repo: su GLB, con la cara dentro, tampoco
MEDIDA = {'alex': (.146, .184), 'alvaro': (.146, .184), 'lucas': (.112, .141), 'jordi': (.146, .184)}
E = 2 / 2.35


def ovalo(n, a, b):
    t = np.arange(n) / n * 2 * np.pi
    s, c = np.sin(t), np.cos(t)
    return np.stack([np.sign(s) * np.abs(s) ** E * a, np.sign(c) * np.abs(c) ** E * b], 1)


def imprime(quien, S=1024, q=.90):
    """La foto, entera y sin retocar, impresa en el cartón con su borde blanco."""
    ruta, r = FOTOS[quien]
    ruta = os.path.join(REPO, ruta)
    if not os.path.exists(ruta):         # sin la foto, careta en blanco
        return Image.new('RGB', (S, S), (244, 241, 234))
    f = Image.open(ruta).convert('RGB')
    if r:
        f = f.crop((r[0], r[1], r[0] + r[2], r[1] + r[2]))
    a, b = MEDIDA[quien]
    A = S * .495 * a / b
    l = round(S * .495 * q * 2.04)
    lienzo = Image.new('RGB', (S, S), (244, 241, 234))
    m = Image.new('L', (S * 2, S * 2), 0)
    ImageDraw.Draw(m).polygon([(S + x * 2, S - y * 2) for x, y in ovalo(240, A - S * .495 * (1 - q), S * .495 * q)], fill=255)
    p = Image.new('RGB', (S, S))
    p.paste(f.resize((l, l), Image.LANCZOS), ((S - l) // 2, (S - l) // 2))
    lienzo.paste(p, (0, 0), m.resize((S, S), Image.LANCZOS))
    return lienzo


def careta(c, quien, M):
    a, b = MEDIDA[quien]
    P, w, R, D, n, an = c['P'], peso(Head=1), .27, .003, 96, 8
    o = P['Head'] + ([0, .098, .122] if quien == 'lucas' else [0, .092, .135])
    dobla = lambda q, d: np.stack([np.sin(q[:, 0] / R) * (R + d), q[:, 1], -R + np.cos(q[:, 0] / R) * (R + d) - q[:, 1] ** 2 * .22], 1) + o
    q = np.concatenate([ovalo(n, a, b) * k for k in np.linspace(1, .001, an)])
    F = np.array([[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(an - 1) for i in range(n)])
    uv = np.stack([.5 + q[:, 0] / b * .495, .5 - q[:, 1] / b * .495], 1)
    W = lambda k: np.tile(w, (k, 1))
    del_ = orienta(dict(X=dobla(q, 0), F=F, W=W(len(q)), uv=uv, mat='careta'), o - [0, 0, .3])
    det = dict(X=dobla(q, -D), F=del_['F'][:, ::-1], W=W(len(q)), uv=q, mat='carton')
    bo = np.concatenate([dobla(ovalo(n, a, b), d) for d in (0, -D)])
    canto = orienta(dict(X=bo, F=np.array([[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]), W=W(2 * n), uv=np.zeros((2 * n, 2)), mat='carton'), o)
    L = [del_, det, canto]
    if quien != 'lucas':                # goma alrededor de la cabeza
        t = np.radians(np.linspace(-118, 118, 50))
        r = np.interp(np.abs(t), [0, 1.2, 2.06], [.103, .092, .098])
        C = P['Head'] + np.stack([np.sin(t) * r * .95, .085 - .012 * np.cos(t), .020 - np.cos(t) * r * 1.07], 1)
        C = np.concatenate([dobla(np.array([[-a * .93, -.01]]), -D), C, dobla(np.array([[a * .93, -.01]]), -D)])
        L.append(tubo(C, .0022, w, 'goma', 6, (0, 1, 0)))
    for p in L:
        p['X'] = aplica(c, p['X'], p['W'], M)
    return L


def pelo(c, M, largo=.034, n=1300, semilla=3, peinado=(0, -.35, -1.)):
    """Pelo corto: mechones planos que salen del cuero cabelludo, más un casquete debajo."""
    P = c['P']
    h = P['Head']
    F, X = compacta(c['G']['body'], c['V'])
    F, X = subdivide(F, X)
    r = X - h
    lim = lambda r: r[:, 1] - np.interp(r[:, 2], [-.12, -.05, -.005, .02, .06, .10], [.012, .022, .075, .085, .115, .122])
    f = lim(r)
    f[np.abs(r[:, 0]) > .083] = -1
    F, X = compacta(F[(f[F] > 0).all(1)], X)
    N = normales(X, F)
    w = peso(Head=1)
    cap = dict(X=X + N * .004, F=F, W=np.tile(w, (len(X), 1)), uv=X[:, :2] * 3, mat='pelo', doble=True)
    g = np.random.default_rng(semilla)
    area = np.linalg.norm(np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]), axis=1)
    i = g.choice(len(F), n, p=area / area.sum())
    b = g.dirichlet([1, 1, 1, 1], n)
    p, m = np.einsum('ij,ijk->ik', b, X[F[i]]), nrm(np.einsum('ij,ijk->ik', b, N[F[i]]))
    pe = np.tile(np.array(peinado, float), (n, 1)) + g.normal(0, .35, (n, 3))
    pe[:, 1] -= sm(.08, -.02, p[:, 1] - h[1]) * 1.2
    t = nrm(pe - m * (pe * m).sum(1, keepdims=True))
    l = largo * g.uniform(.7, 1.25, n)
    k = 5
    s = np.linspace(0, 1, k)
    alza = .55 * g.uniform(.6, 1.3, n)
    C = p[:, None] + t[:, None] * (l[:, None] * s)[..., None] + m[:, None] * (l[:, None] * alza[:, None] * (s - .62 * s ** 2) + .002)[..., None]
    lat = nrm(np.cross(m, t))
    an = .0045 * (1 - s ** 2.2) + .0003
    Xp = np.stack([C - lat[:, None] * an[None, :, None], C + m[:, None] * (an * .45)[None, :, None], C + lat[:, None] * an[None, :, None]], 2).reshape(-1, 3)
    Fp = np.array([[j * 3 + q, j * 3 + q + 1, j * 3 + q + 4, j * 3 + q + 3] for j in range(k - 1) for q in (0, 1)])
    Fp = (Fp[None] + (np.arange(n) * k * 3)[:, None, None]).reshape(-1, 4)
    uv = np.stack([np.tile(np.tile([0, .5, 1], k), n) * .1 + np.repeat(g.uniform(0, .9, n), k * 3), np.tile(np.repeat(s, 3), n)], 1)
    me = orienta(dict(X=Xp, F=Fp, W=np.tile(w, (len(Xp), 1)), uv=uv, mat='pelo', doble=True), h + [0, .06, 0])
    for q in (cap, me):
        q['X'] = aplica(c, q['X'], q['W'], M)
    return [cap, me]


def piel(c, M, visible):
    """Los trozos de piel que se ven, con las coordenadas de MakeHuman para su textura."""
    B, U = c['G']['body'], c['Fuv']
    v = visible(c['V'])
    m = v[B].any(1)
    q = np.stack([B[m].ravel(), U[m].ravel()], 1)
    u, inv = np.unique(q, axis=0, return_inverse=True)
    V, W = c['V'], c['W']
    us = np.unique(B)
    N = np.zeros_like(V)
    vi = np.full(len(V), -1); vi[us] = np.arange(len(us))
    X = aplica(c, V[us], W[us], M)
    N[us] = normales(X, vi[B])
    uv = c['uv'][u[:, 1]] * [1, -1] + [0, 1]
    return dict(X=X[vi[u[:, 0]]], F=inv.reshape(-1, 4), W=W[u[:, 0]], uv=uv, N=N[u[:, 0]], mat='piel')


# ---- los objetos de Alex: cada uno cuelga de su propio hueso, que es un nodo más del esqueleto ----
def taza():
    """Taza de barro esmaltado. Origen en el centro de la base; boca a 9 cm."""
    w = peso(Pelvis=1)
    L = [torno([0, 0, 0], [0, 1, 0], [(.0001, 0), (.030, 0), (.034, .003), (.0385, .012), (.0405, .045), (.0405, .088), (.0395, .0905), (.0375, .0895), (.0370, .080), (.0365, .015), (.0001, .010)], w, 'taza', 64)]
    t = np.linspace(-1.75, 1.75, 24)
    C = np.stack([.036 + .030 * np.cos(t) ** .8 if False else .037 + .029 * np.maximum(np.cos(t), -.2), .046 + .026 * np.sin(t), 0 * t], 1)
    L.append(tubo(C, .0052, w, 'taza', 12))
    L.append(torno([0, 0, 0], [0, 1, 0], [(.0372, .079), (.030, .0788), (.0001, .0788)], w, 'cafe', 48))
    return L


def bandeja():
    """Bandeja de cedro, 52 x 36 cm. Origen en el centro de la cara de arriba."""
    w = peso(Pelvis=1)
    X, Y, Z = np.eye(3)
    L = [cubo(np.array([0, -.009, 0]), X * .26, Y * .009, Z * .18, w, 'madera')]
    for z in (-1, 1):
        L.append(cojin(np.array([0, .004, z * .176]), X * .264, Y * .020, Z * .008, w, 'madera', 10, 9))
    for x in (-1, 1):
        L.append(cojin(np.array([x * .256, .008, 0]), Z * .170, Y * .024, X * .008, w, 'madera', 10, 9))
    return L


def portatil():
    """(base, tapa). Origen de los dos en la bisagra; la base se extiende hacia +Z y la tapa, abierta, hacia arriba."""
    w = peso(Pelvis=1)
    X, Y, Z = np.eye(3)
    a, f = .155, .108
    base = [cojin(np.array([0, .0065, f]), X * a, Z * f, Y * .0062, w, 'aluminio', 16, 14)]
    pl = lambda x0, x1, z0, z1, y, mat: dict(X=np.array([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]]), F=np.array([[0, 1, 2, 3]]), W=np.tile(w, (4, 1)), uv=np.array([[0, 0], [0, 1], [1, 1], [1, 0.]]), mat=mat)
    base += [pl(-.140, .140, .018, .122, .0129, 'teclado'), pl(-.050, .050, .134, .200, .0129, 'raton')]
    tapa = [cojin(np.array([0, f, -.0032]), X * a, Y * f, Z * .0030, w, 'aluminio', 16, 14)]
    p = lambda x0, x1, y0, y1, z, mat: dict(X=np.array([[x0, y1, z], [x0, y0, z], [x1, y0, z], [x1, y1, z]]), F=np.array([[0, 1, 2, 3]]), W=np.tile(w, (4, 1)), uv=np.array([[0, 0], [0, 1], [1, 1], [1, 0.]]), mat=mat)
    tapa += [p(-.151, .151, .004, .212, .00005, 'negro'), p(-.146, .146, .012, .206, .0004, 'pantalla')]
    tapa.append(tubo(np.array([[x, .004, -.003] for x in np.linspace(-.12, .12, 6)]), .0042, w, 'negro', 12))
    return base, tapa


# ---- los de Jordi ----
def cuchillo():
    """Cuchillo de kebab: hoja de 35 cm. Origen en el centro del mango, la hoja hacia +X y el filo hacia -Y."""
    w = peso(Pelvis=1)
    X, Y, Z = np.eye(3)
    L = [cojin(np.zeros(3), X * .062, Y * .0155, Z * .0115, w, 'negro', 12, 4)]
    L += [torno([x, 0, .0110], Z, [(.0001, .0012), (.0035, .0010), (.004, 0)], w, 'acero', 16) for x in (-.035, 0, .035)]
    L += [torno([x, 0, -.0110], -Z, [(.0001, .0012), (.0035, .0010), (.004, 0)], w, 'acero', 16) for x in (-.035, 0, .035)]
    x = np.linspace(.055, .410, 48)
    arr = .014 - .012 * sm(.36, .41, x) ** 2                     # lomo
    aba = -.018 - .004 * sm(.06, .2, x) + .022 * sm(.34, .41, x) ** 1.5      # filo, que sube en la punta
    g = .0013 * (1 - .6 * sm(.3, .41, x))
    P = np.stack([np.stack([x, arr, g], 1), np.stack([x, aba + .008, g], 1), np.stack([x, aba, 0 * x], 1), np.stack([x, aba + .008, -g], 1), np.stack([x, arr, -g], 1), np.stack([x, arr, g], 1)])
    for a in range(5):                                           # caras planas: cada una con sus vértices
        q = P[a:a + 2].reshape(-1, 3)
        F = np.array([[i, i + 1, 48 + i + 1, 48 + i] for i in range(47)])
        L.append(orienta(dict(X=q, F=F, W=np.tile(w, (96, 1)), uv=q[:, :2].copy(), mat='acero', doble=True), np.array([.2, -.003, 0])))
    return L


def bandejita():
    """Bandeja de acero para recoger la carne, 24 x 16 cm. Origen en el centro del fondo, por debajo."""
    w = peso(Pelvis=1)
    a = np.arange(96) / 96 * 2 * np.pi
    f = lambda t: np.sign(t) * np.abs(t) ** (2 / 7)
    o = np.stack([f(np.sin(a)), 0 * a, f(np.cos(a))], 1)
    filas = [o * [ax, 1, az] + [0, y, 0] for ax, az, y in ((.0001, .0001, 0), (.104, .064, 0), (.110, .070, .004), (.117, .077, .030), (.124, .084, .031), (.124, .084, .029), (.1155, .0755, .028), (.108, .068, .0055), (.103, .063, .002), (.0001, .0001, .002))]
    n = 96
    F = np.array([[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(len(filas) - 1) for i in range(n)])
    q = np.concatenate(filas)
    p = dict(X=q, F=F, W=np.tile(w, (len(q), 1)), uv=q[:, [0, 2]].copy(), mat='acero', doble=True)
    if normales(q, F)[1 * n:2 * n, 1].mean() > 0:                # por debajo mira hacia abajo
        p['F'] = F[:, ::-1]
    return [p]


def pita():
    """Pan de pita doblado y a medio llenar. Origen debajo del doblez; la boca mira hacia arriba y el largo va en X."""
    w = peso(Pelvis=1)
    g = np.random.default_rng(12)
    r, a = np.linspace(0, 1, 14), np.linspace(0, 2 * np.pi, 56)
    q = np.stack([np.outer(r, np.cos(a)) * .112, np.outer(r, np.sin(a)) * .100], -1).reshape(-1, 2)

    def dobla(q, d):
        x, z = q.T
        ab = .036 + .010 * (x / .11) ** 2                         # radio del doblez, más abierto en las puntas
        an = z / ab * .72
        y = ab * (1 - np.cos(an)) + .010 * np.sin(x * 48 + 1) * (np.abs(z) / .1) ** 2 + .05 * x ** 2 / .11
        return np.stack([x, y + d * np.cos(an), ab * np.sin(an) * 1.25 - d * np.sin(an)], 1)
    n = len(a)
    F = np.array([[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(len(r) - 1) for i in range(n)])
    grano = .0012 * np.sin(q[:, 0] * 160) * np.sin(q[:, 1] * 140)
    L = [dict(X=dobla(q, k) + [0, 0, 0] + np.outer(grano, [0, 1, 0]), F=F if k else F[:, ::-1], W=np.tile(w, (len(q), 1)), uv=q.copy(), mat='pan', doble=True) for k in (0, .007)]
    for mat, m, la, an in (('carne', 46, .045, .0085), ('lechuga', 26, .04, .006), ('lombarda', 18, .035, .003), ('tomate', 9, .022, .009)):
        for _ in range(m):
            x, z = g.uniform(-.082, .082), g.uniform(-.026, .026)
            y = .026 + .030 * g.random() + (.012 if mat == 'carne' else .018)
            t = np.linspace(-.5, .5, 6)[:, None]
            d = nrm(np.array([g.normal(), g.normal(0, .35), g.normal(0, .6)]))
            C = np.array([x, y, z]) + t * d * la * g.uniform(.6, 1.2) + np.array([0, 1, 0]) * (.25 - t ** 2) * la * g.uniform(-.4, .6)
            u = nrm(np.cross(d, g.normal(size=3))) * an * g.uniform(.6, 1.2)
            k = np.array([.55, 1, .9, 1, .85, .5])[:, None]
            X = np.concatenate([C - u * k, C + u * k])
            L.append(dict(X=X, F=np.array([[i, i + 1, 7 + i, 6 + i] for i in range(5)]), W=np.tile(w, (12, 1)), uv=np.zeros((12, 2)) + g.random(2), mat=mat, doble=True))
    return L
