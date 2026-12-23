"""Hace crecer árboles de los que no hay modelo libre, con las mismas fotos de ramita, luz y mallas que arbol.py.

  python3 crecido.py <carpeta con las cortezas de Poly Haven> <especie> <salida>

El esqueleto compite por el espacio, como en Runions, Lane y Prusinkiewicz, «Modeling Trees with a Space Colonization Algorithm» (2007):
se reparten puntos de luz por el hueco de la copa y cada punta crece hacia los que tiene más cerca. El grosor de cada rama sale de las
que sostiene. La ramita (flores, agujas u hojas) se modela con todo detalle y luego se fotografía, igual que las escaneadas.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from arbol import N, Copa, Malla, caja, fondo, grupos_de, guarda
from foto import Foto

ARR = np.array([0, 1., 0])
uni = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def marco(a):
    b = uni(np.cross(a, [.3, .1, .95] if abs(a[1]) > .7 else ARR)); return b, np.cross(a, b)


# ---- ramitas ----
class Tela:
    """Triángulos con su color, que sale de una paleta: cuatro franjas (pétalo, centro, madera, hoja) de lo más hondo a la punta."""
    def __init__(s): s.p, s.n, s.u, s.f, s.k = [], [], [], [], 0

    def pon(s, p, n, u, f): s.p.append(p); s.n.append(np.broadcast_to(n, np.shape(p))); s.u.append(u); s.f.append(np.array(f) + s.k); s.k += len(p)

    def tira(s, c, r, franja, v=(0, 1)):
        """Un tallo: dos láminas en cruz a lo largo de los puntos c."""
        t = uni(np.gradient(c, axis=0)); r = np.broadcast_to(r, len(c)); a, b = marco(uni(c[-1] - c[0])); m = len(c); vv = np.linspace(*v, m)
        for x, y in ((a, b), (b, a)):
            p = np.concatenate([c - x * r[:, None], c + x * r[:, None]]); s.pon(p, y, np.column_stack([np.r_[np.full(m, franja * .25 + .03), np.full(m, franja * .25 + .22)], np.r_[vv, vv]]), [f for i in range(m - 1) for f in ([i, i + m, i + 1], [i + 1, i + m, i + m + 1])])

    def saca(s): return dict(p=np.concatenate(s.p).astype(np.float32), n=np.concatenate(s.n).astype(np.float32), u=np.concatenate(s.u).astype(np.float32), f=np.concatenate(s.f).astype(np.int64))


def paleta(pet, cen, mad, hoj, r):
    """Cada franja: colores de la base a la punta (sRGB), con vetas a lo largo."""
    T = np.zeros((256, 256, 3), np.float32); y = np.linspace(0, 1, 256)
    for i, c in enumerate((pet, cen, mad, hoj)): c = np.array(c, float); x = np.linspace(0, 1, len(c)); q = np.stack([np.interp(y, x, c[:, k]) for k in range(3)], 1)[:, None]; v = 1 + r.normal(0, .05, 64)[None, :, None]; nervio = 1 + (.12 if i == 3 else -.04) * np.exp(-((np.arange(64) - 32) / 3) ** 2)[None, :, None]; T[:, i * 64:i * 64 + 64] = q * v * nervio
    return np.uint8(np.clip(T, 0, 255))


def flor(T, c, n, R, r):
    a, b = marco(n); g = r.random() * 6.28; ab = r.uniform(.12, .75)      # unas abiertas del todo y otras a medio abrir
    for k in range(5):
        x = g + k * 1.2566 + r.normal(0, .08); d = a * np.cos(x) + b * np.sin(x); l = np.cross(n, d); q = [(0.08, 0, 0), (.55, -.33, 0), (.55, .33, 0), (.98, -.2, 1), (.98, .2, 1), (.88, 0, 1), (.5, 0, 0)]
        p = np.array([c + (d * u + l * v + n * (ab * u ** 1.6 * .7 + (.07 if v else 0))) * R for u, v, _ in q]); s = uni(np.cross(p[4] - p[0], p[3] - p[0])); s = s * np.sign(s @ n)
        T.pon(p, uni(s + d * -.25), np.array([[.125 + v * .3, .02 + u * .97] for u, v, _ in q]), [[0, 1, 6], [0, 6, 2], [1, 3, 6], [6, 3, 5], [6, 5, 4], [6, 4, 2]])
    p = np.array([c + n * R * .16] + [c + (a * np.cos(x) + b * np.sin(x)) * R * .2 + n * R * .12 for x in np.arange(6) * 1.047]); T.pon(p, n, np.array([[.375, .1]] + [[.375, .9]] * 6), [[0, 1 + i, 1 + (i + 1) % 6] for i in range(6)])


def hoja(T, c, d, n, L, an, r, dobla=.18):
    l = uni(np.cross(n, d)); n = np.cross(d, l); f = (0, .18, .45, .75, 1); w = (.05, .75, 1, .62, .02); p = []; u = []
    for a, b in zip(f, w):
        for s in (-1, 0, 1): p.append(c + d * a * L + l * s * b * an * L * .5 + n * (abs(s) * b * an * .22 - a * a * dobla * 2) * L * .5); u.append((.875 + s * .1, .02 + a * .96))
    T.pon(np.array(p), n, np.array(u), [f for i in range(0, 12, 3) for f in ([i, i + 1, i + 4], [i, i + 4, i + 3], [i + 1, i + 2, i + 5], [i + 1, i + 5, i + 4])])


def tallos(r, L, lados, ab=.75, k=6):
    """Un eje que crece en +x y sus ramitas laterales, casi en un plano."""
    x = np.linspace(0, 1, k); e = np.stack([x * L, np.cumsum(r.normal(0, .012, k)) * L * 1.4 + .05 * L * x ** 2, np.cumsum(r.normal(0, .02, k)) * L * 1.6], 1); e -= e[0]; R = [e]
    for i, t in enumerate(np.linspace(.12, .86, lados)):
        o = np.stack([np.interp(t, x, e[:, j]) for j in range(3)]); s = 1 if i % 2 else -1; an = ab * r.uniform(.75, 1.25); d = uni(np.array([np.cos(an), r.normal(.12, .22), s * np.sin(an)])); m = L * (.52 - .32 * t) * r.uniform(.6, 1.25); q = np.linspace(0, 1, 4)[:, None]
        R.append(o + d * m * q + np.array([.10, .10, 0]) * m * q ** 2)
    return R


def ramita_cerezo(r):
    T = Tela(); L = .62; E = tallos(r, L, 6)
    for j, e in enumerate(E):
        T.tira(e, np.linspace(.0045, .0018, len(e)) * (1 if j == 0 else .7), 2); m = np.linalg.norm(e[-1] - e[0]); x = np.linspace(0, 1, len(e))
        for t in np.arange(.10 if j else .2, 1.02, .042 / m * r.uniform(.9, 1.1)):
            o = np.stack([np.interp(t, x, e[:, i]) for i in range(3)]) ; eje = uni(e[-1] - e[0]); a, b = marco(eje); g = r.random() * 6.28; y = uni(a * np.cos(g) + b * np.sin(g) + eje * .35)
            if r.random() < .1: continue
            for _ in range(r.integers(2, 5)):      # una umbela: varias flores que salen del mismo sitio
                d = uni(y + r.normal(0, .55, 3) + [0, -.12, 0]); c = o + d * r.uniform(.022, .04); T.tira(np.array([o, c]), .0007, 1, (.9, 1))
                if r.random() < .12: hoja(T, c - d * .004, d, marco(d)[0], .013, .8, r); T.u[-1] = T.u[-1] * [1, .0] + [-.75, .55]      # capullo
                else: flor(T, c, uni(d + r.normal(0, .25, 3)), r.uniform(.0150, .0185), r)
            if r.random() < .16: hoja(T, o, uni(y + eje), uni(np.cross(y, eje)), r.uniform(.025, .04), .5, r)
    return T.saca()


def ramita_pino(r):
    T = Tela(); E = tallos(r, .26, 5, .9)
    for j, e in enumerate(E):
        T.tira(e, np.linspace(.006, .0035, len(e)), 2); eje = uni(e[-1] - e[0]); a, b = marco(eje); m = np.linalg.norm(e[-1] - e[0]); x = np.linspace(0, 1, len(e))
        for i in range(int(95 if j else 130)):      # agujas de dos en dos, hacia delante y hacia arriba
            t = 1 - (.72 if j else .55) * r.random() ** 1.2; o = np.stack([np.interp(t, x, e[:, q]) for q in range(3)]); g = r.random() * 6.28; y = a * np.cos(g) + b * np.sin(g); d = uni(y * r.uniform(.55, 1.) + eje * r.uniform(.45, .9) + ARR * .42); l = r.uniform(.065, .10)
            for s in (-1, 1): q = uni(d + y * .06 * s + r.normal(0, .03, 3)); w = uni(np.cross(q, r.normal(0, 1, 3))); T.pon(np.array([o - w * .0009, o + w * .0009, o + q * l]), uni(np.cross(w, q)), np.array([[.8, .05], [.95, .05], [.875, .98]]), [[0, 1, 2]])
        c = e[-1]; T.tira(np.array([c, c + uni(eje * .4 + ARR) * r.uniform(.02, .045)]), .0032, 1)      # la vela, el brote claro de la punta
    return T.saca()


def ramita_hoja(r):
    T = Tela(); E = tallos(r, .7, 7, .8)
    for j, e in enumerate(E):
        T.tira(e, np.linspace(.005, .0016, len(e)) * (1 if j == 0 else .7), 2); m = np.linalg.norm(e[-1] - e[0]); x = np.linspace(0, 1, len(e)); eje = uni(e[-1] - e[0]); l = uni(np.cross(ARR, eje)); s = 1
        for t in np.arange(.12 if j else .3, 1.03, .034 / m):
            s = -s; o = np.stack([np.interp(min(t, 1), x, e[:, i]) for i in range(3)]); d = uni(eje * r.uniform(.5, 1.) + l * s * r.uniform(.6, 1.) + ARR * r.normal(-.12, .28)); n = uni(ARR + r.normal(0, .42, 3)); n = uni(n - d * (n @ d)); hoja(T, o + d * .012, d, n, r.uniform(.055, .10), r.uniform(.5, .64), r)
    return T.saca()


def ramita_seca(r):
    T = Tela()
    for j, e in enumerate(tallos(r, .9, 9, .85)):
        T.tira(e, np.linspace(.009, .003, len(e)) * (1 if j == 0 else .6), 2)
        for t in r.uniform(.3, 1, 3 if j else 0): o = np.stack([np.interp(t, np.linspace(0, 1, len(e)), e[:, i]) for i in range(3)]); d = uni(uni(e[-1] - e[0]) + r.normal(0, .6, 3)); T.tira(np.array([o, o + d * .05, o + d * .1 + r.normal(0, .012, 3)]), np.array([.0024, .002, .0014]), 2)
    return T.saca()


# ---- copas: puntos de luz repartidos en masas, con aire entre ellas ----
def masas(r, n, por, sitio, tam):
    C = np.array([sitio(r, (i + .5) / n) for i in range(n)]); return np.concatenate([c + uni(r.normal(0, 1, (por, 3))) * r.random((por, 1)) ** .4 * tam * r.uniform(.75, 1.2) for c in C])


def copa_cerezo(r):      # ancha y aplastada, con las puntas de fuera más caídas
    def s(r, u): a = r.random() * 6.28; q = u ** .5; return np.array([np.cos(a) * 3.3 * q, 2.15 + 3.1 * np.sqrt(max(0, 1 - q * q * .95)) * r.uniform(.45, 1), np.sin(a) * 3.3 * q])
    return masas(r, 38, 50, s, np.array([.78, .42, .78]))


def copa_pino(r):      # pisos planos separados, cada uno en la punta de una rama
    def s(r, u): y = 2.2 + 3.7 * u; a = u * 40 + r.normal(0, .5); q = (2.5 * (1 - u) ** .6 + .25) * r.uniform(.65, 1); return np.array([np.cos(a) * q + .55 * np.sin(y), y, np.sin(a) * q])
    return masas(r, 19, 70, s, np.array([.85, .15, .85]))


def copa_ancha(r):
    def s(r, u): a = r.random() * 6.28; y = r.uniform(-.85, 1); q = np.sqrt(max(0, 1 - y * y)) * r.uniform(.4, 1); return np.array([np.cos(a) * 4 * q, 6.7 + 4.2 * y, np.sin(a) * 4 * q])
    return masas(r, 74, 34, s, np.array([.95, .7, .95]))


def copa_seca(r):
    def s(r, u): a = r.random() * 6.28; y = r.uniform(-.7, 1); q = np.sqrt(max(0, 1 - y * y)) * r.uniform(.4, 1); return np.array([np.cos(a) * 2.7 * q, 5.4 + 3.2 * y, np.sin(a) * 2.7 * q])
    return masas(r, 60, 12, s, np.array([1., .8, 1.]))


#  copa · alto del tronco limpio · cuánto se tuerce · grosor al pie · ramitas por árbol · hacia dónde mira la ramita
ESPECIES = {
    'cerezo': dict(copa=copa_cerezo, limpio=1.2, tuerce=.2, pie=.25, ramita=ramita_cerezo, fotos=3, cuantas=1800, tam=(.8, 1.3), sube=.25, corteza='sakura_bark', vuelta=2, ancho=.9, oscuro=.36, nudos=.11, semillas=(5, 21, 34),
                   pal=dict(pet=[(214, 128, 158), (240, 200, 214), (250, 228, 235), (252, 236, 240)], cen=[(226, 190, 110), (176, 60, 84), (150, 84, 70)], mad=[(74, 58, 50), (92, 72, 62)], hoj=[(118, 84, 48), (142, 104, 58), (128, 112, 62)])),
    'pino-negro': dict(copa=copa_pino, limpio=1.9, tuerce=.34, pie=.19, ramita=ramita_pino, fotos=3, cuantas=900, tam=(.85, 1.35), sube=1.1, corteza='pine_bark', vuelta=2, ancho=.8, oscuro=.42, nudos=.09, semillas=(3, 11, 27),
                       pal=dict(pet=[(0, 0, 0)] * 2, cen=[(150, 128, 92), (186, 170, 130)], mad=[(78, 60, 44), (96, 76, 54)], hoj=[(58, 66, 34), (50, 72, 38), (72, 94, 50)])),
    'hoja-ancha': dict(copa=copa_ancha, limpio=2.3, tuerce=.12, pie=.24, ramita=ramita_hoja, fotos=3, cuantas=2700, tam=(.8, 1.25), menuda=1.1, sube=.35, corteza='japanese_zelkova_bark', vuelta=2, ancho=1.1, oscuro=.24, nudos=.08, semillas=(2, 9, 17),
                       pal=dict(pet=[(0, 0, 0)] * 2, cen=[(0, 0, 0)] * 2, mad=[(84, 70, 52), (98, 84, 60)], hoj=[(42, 66, 24), (46, 78, 24), (62, 92, 30)])),
    'seco': dict(copa=copa_seca, limpio=2.2, tuerce=.2, pie=.24, ramita=ramita_seca, fotos=2, cuantas=260, tam=(.8, 1.5), sube=.3, corteza='pine_bark', vuelta=2, ancho=.9, oscuro=.8, gris=.85, nudos=.12, semillas=(4, 13),
                 pal=dict(pet=[(0, 0, 0)] * 2, cen=[(0, 0, 0)] * 2, mad=[(118, 116, 112), (136, 134, 130)], hoj=[(0, 0, 0)] * 2)),
}


def esqueleto(E, r):
    """Nudos (sitio, padre) hasta que ninguna punta tiene luz libre cerca."""
    A = E['copa'](r); D = .11; n = int(E['limpio'] / D); f = r.random(3) * 6.28; P = [np.zeros(3)]; pa = [-1]
    for i in range(1, n + 1): h = i / n; t = E['tuerce']; P.append(np.array([t * (np.sin(h * 4.2 + f[0]) - np.sin(f[0])) * h ** .5, i * D, t * (np.sin(h * 3.4 + f[1]) - np.sin(f[1])) * h ** .5])); pa.append(i - 1)
    P = [p for p in P]; hijos = np.zeros(20000, int); viva = np.ones(len(A), bool)
    for _ in range(170):
        Q = np.array(P); d, j = cKDTree(Q[n:]).query(A[viva]); j += n; k = d < (9 if len(P) < n + 25 else 2.6); G = np.zeros_like(Q); np.add.at(G, j[k], uni(A[viva][k] - Q[j[k]])); q = [i for i in np.unique(j[k]) if hijos[i] < 3]
        if not q: break
        for i in q: ante = uni(Q[i] - Q[pa[i]]); g = uni(uni(G[i]) + ante * .55 + r.normal(0, .2, 3)); P.append(Q[i] + g * D); pa.append(i); hijos[i] += 1
        v = np.flatnonzero(viva); viva[v[cKDTree(np.array(P)[len(Q):]).query(A[v])[0] < .24]] = False
    P = np.array(P); pa = np.array(pa); w = np.zeros(len(P))
    for i in range(len(P) - 1, 0, -1): w[i] = max(w[i], 1.); w[pa[i]] += w[i]
    w[0] = max(w[0], w[1]); return P, pa, w


def cadenas(P, pa, w, E, r):
    """Cada rama, de su arranque a su punta: sigue siempre por el hijo más grueso. Guarda de qué rama principal cuelga."""
    punta = .0045; ex = np.log(w.max()) / np.log(E['pie'] / punta); R = punta * w ** (1 / ex); ch = [[] for _ in P]
    for i in range(1, len(P)): ch[pa[i]].append(i)
    S = P.copy()
    for _ in range(3):      # quita los escalones del crecimiento
        for i in range(2, len(P)):
            if ch[i]: b = max(ch[i], key=lambda q: w[q]); S[i] = S[i] * .5 + (S[pa[i]] + S[b]) * .25
    out = []; pila = [(0, None, -1)]
    while pila:
        i, padre, madre = pila.pop(); c = [i] if padre is None else [padre, i]
        while ch[i]:
            o = sorted(ch[i], key=lambda q: -w[q])
            for q in o[1:]: pila.append((q, i, madre if madre >= 0 else len(pila) + len(out) + 1))
            i = o[0]; c.append(i)
        c = np.array(c); g = R[c].copy()
        if padre is not None: g[0] = min(g[0], g[1] * 1.25)
        for _ in range(8 if len(g) > 6 else 0): g[1:-1] = g[1:-1] * .4 + (g[:-2] + g[2:]) * .3      # la madera se adelgaza poco a poco tras cada horquilla
        out.append((S[c], g, madre))
    return S, R, out


def afina(c, g, paso):
    """Deja un punto cada tantos grosores, siempre con los extremos."""
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); n = max(2, int(np.ceil(L[-1] / paso)) + 1); x = np.linspace(0, L[-1], n); return np.stack([np.interp(x, L, c[:, k]) for k in range(3)], 1), np.interp(x, L, g), L[-1]


def haz(raiz, especie, salida):
    E = ESPECIES[especie]; os.makedirs(salida, exist_ok=True); capas = []; arboles = []; base = []; marcos = []; grupos = None; r = np.random.default_rng(1); tex = paleta(E['pal']['pet'], E['pal']['cen'], E['pal']['mad'], E['pal']['hoj'], r)
    def capa(f): capas.append(f); return len(capas) - 1
    for k in range(E['fotos']):
        b = E['ramita'](np.random.default_rng(k + 40)); p = b['p']; a, c, w = np.eye(3)[[0, 2, 1]]; c = np.cross(w, a); o, u, v = caja(p, a, c, w); f = Foto(N, 4, (o, u, v, w)); f.pinta(p, b['n'], b['u'], b['f'], tex); marcos.append((o, u, v, w, fondo(p, o, u, v, w, 1), capa(f.saca())))
        t = p[b['f']]; b['area'] = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1).sum() / 2; b['m'] = p[::max(1, len(p) // 60)]; base.append(b); print('ramita', k, len(b['f']), 'triángulos', (np.linalg.norm(u), np.linalg.norm(v)))
    lee = lambda x: np.array(Image.open(f'{raiz}/{E["corteza"]}_{x}_1k.jpg').convert('RGB').resize((N, N), Image.LANCZOS)); c = (lee('diff') / 255.) ** 2.2; gr = c.mean(2, keepdims=True); c = c * (gr / gr.mean()) ** .7; c = (c + (gr * 1.5 - c) * E.get('gris', 0)) * E['oscuro']
    FC = capa(dict(color=np.uint8(np.clip(c, 0, 1) ** (1 / 2.2) * 255), alfa=np.full((N, N), 255, np.uint8), normal=lee('nor_gl')[..., :2], pasa=np.zeros((N, N), np.uint8)))
    for num, sem in enumerate(E['semillas']):
        r = np.random.default_rng(sem); P, pa, w = esqueleto(E, r); S, R, ram = cadenas(P, pa, w, E, r); madres = {}; fase = lambda m: madres.setdefault(m, r.random())
        # ramitas en la madera joven, hacia donde crece y un poco hacia arriba
        jov = np.flatnonzero((R < .0135) & (P[:, 1] > E['limpio'] + .2)); q = np.concatenate([jov, r.choice(jov, max(0, E['cuantas'] - len(jov)))]) if len(jov) < E['cuantas'] else r.choice(jov, E['cuantas'], replace=False); cop = []; cen = S[jov].mean(0)
        for i in q:
            g = uni(S[i] - S[pa[i]]); fu = uni((S[i] - cen) * [1, .6, 1]); a = uni(g * .7 + fu * .5 + r.normal(0, .5, 3) + ARR * E['sube'] * .5); u = uni(ARR + r.normal(0, .38, 3) + fu * .25); u = uni(u - a * (u @ a)); cop.append((int(r.integers(len(base))), np.stack([a, u, np.cross(a, u)], 1) * r.uniform(*E['tam']), S[i] - a * .05))
        pts = np.concatenate([base[k]['m'] @ g.T + o for k, g, o in cop]); H = float(np.percentile(pts[:, 1], 99.8)); ar = np.concatenate([np.full(len(base[k]['m']), base[k]['area'] * np.linalg.det(g) ** (2 / 3) / len(base[k]['m'])) for k, g, o in cop]); copa = Copa(pts, ar)
        Ra = np.percentile(np.hypot(pts[:, 0], pts[:, 2]), 99); mecer = lambda p: np.clip((np.hypot(p[:, 0], p[:, 2]) - .3) / Ra, 0, 1) ** 1.3 * np.clip((p[:, 1] - E['limpio'] * .8) / 1.2, 0, 1)
        A, B = Malla(), Malla(); largo = [(*afina(c, g, max(.25, min(.45, g.mean() * 4))), c, g, m) for c, g, m in ram]
        f3 = r.random(4) * 6.28
        def nudoso(a, L):      # tronco viejo: costillas que se enroscan, bultos y el pie abierto en raíces
            n = E['nudos']; q = a + 1.1 * L; return 1 + n * np.sin(3 * q + f3[0]) + n * .55 * (1 - 2 * abs(np.sin(3.5 * q + f3[1] + .5 * np.sin(4 * L)))) + n * 1.2 * np.exp(-((a - f3[2]) / .8) ** 2) * np.sin(3.1 * L + f3[3]) + np.exp(-max(L - .1, 0) / .2) * (.5 + .45 * np.sin(5 * a + f3[1]))
        for j, (c, g, L, c0, g0, m) in enumerate(largo):
            gr = g[0]; lad = 28 if j == 0 else 11 if gr > .07 else 6 if gr > .03 else 4 if gr > .012 else 3; fa = fase(m) if m >= 0 else 0.
            if j == 0: c, g, _ = afina(c0, g0, .09); c[0, 1] = -.12
            if L > E.get('menuda', .22): A.tubo(c, g, lad, FC, max(1, round(gr * 6.28 / E['ancho'] * E['vuelta'])) if gr > .05 else .4, E['ancho'], mecer(c), fa, nudoso if j == 0 else None)
            if L > .7 and gr > .011: c, g, _ = afina(c0, g0, .45 if j == 0 else .8); B.tubo(c, g, 7 if j == 0 else 4 if gr > .03 else 3, FC, 1, E['ancho'], mecer(c), fa)
        C = np.array([o for _, _, o in cop]); T = cKDTree(np.concatenate([x[3] for x in largo])); de_ = np.repeat([x[5] for x in largo], [len(x[3]) for x in largo]); cual = np.repeat(np.arange(len(largo)), [len(x[3]) for x in largo]); cer = T.query(C)[1]; ve = copa.luz(C)[0]; tapada = np.quantile(ve, .06)
        for j, (k, g, o) in enumerate(cop):
            if ve[j] < tapada: continue
            q, u, v, w_, h, f = marcos[k]; m = de_[cer[j]]; A.lamina(g @ q + o, g @ u, g @ v, g @ w_, h, f, mecer, fase(m) if m >= 0 else 0., .8)
        G = []; et = grupos_de(C, cual[cer], E.get('media', 230))
        for j in range(et.max() + 1):
            q = np.flatnonzero(et == j); p = np.concatenate([base[cop[i][0]]['m'] @ cop[i][1].T + cop[i][2] for i in q]); a = np.mean([cop[i][1][:, 0] for i in q], 0) + 1e-3; a = uni(a * [1, .5, 1]); w_ = uni(ARR - a * a[1]); c = np.cross(w_, a); G.append((q, (*caja(p, a, c, w_), w_), (*caja(p, a, w_, c), c), p))
        if grupos is None:
            llena = np.array([len(g[0]) for g in G]); orden = np.argsort(llena); grupos = []
            for j in orden[(np.linspace(.35, .8, 4) * (len(orden) - 1)).astype(int)]:
                par = []
                for m in G[j][1:3]:
                    f = Foto(N, 4, m)
                    for i in G[j][0]: k, g, x = cop[i]; b = base[k]; f.pinta(b['p'] @ g.T + x, b['n'] @ g.T / np.linalg.norm(g[:, 0]), b['u'], b['f'], tex)
                    par.append(capa(f.saca()))
                grupos.append(par)
        for q, *vis, p in G:
            par = grupos[r.integers(len(grupos))]; m = de_[cer[q[0]]]
            for (o, u, v, w_), f in zip(vis, par): B.plana(o, u, v, w_, fondo(p, o, u, v, w_), f, mecer(np.array([o, o + v, o + u, o + u + v])), fase(m) if m >= 0 else 0.)
        arboles.append(dict(nombre=f'{especie}-{num + 1}', alto=round(H, 2), radio=round(float(Ra), 2), partes=(A, B), copa=copa, H=H)); print(especie, num + 1, 'alto', round(H, 2), 'radio', round(float(Ra), 2), len(ram), 'ramas', len(jov), 'nudos jóvenes', len(cop), 'ramitas')
    guarda(salida, especie, capas, FC, arboles)


if __name__ == '__main__': haz(*sys.argv[1:4])
