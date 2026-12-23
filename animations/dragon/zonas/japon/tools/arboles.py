#!/usr/bin/env python3
"""Cerezo, pino torcido, bambú y arce, hechos con código, y su atlas de hojas.   python3 arboles.py SALIDA.pkl CARPETA_ASSETS CARPETA_FERN_02"""
import sys, json, pickle, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from malla import Malla, CAPAS
TIPO = dict(cerezo=0, pino=1, bambu=2, arce=3)

def atlas(O, F):
    n = 1024; S = 2; r = np.random.default_rng(1); C = []; H = []
    def lienzo(): return Image.new('RGBA', (n * S, n * S), (0, 0, 0, 0)), Image.new('L', (n * S, n * S), 0)
    def fin(a, h, fondo):
        a = a.resize((n, n), Image.LANCZOS); h = np.asarray(h.resize((n, n), Image.LANCZOS), np.float32); q = np.asarray(a, np.float32); al = q[..., 3:] / 255; b = q[..., :3] * al; w = al.copy(); im = b; 
        for s in (2, 6, 18, 60): bb = np.dstack([np.asarray(Image.fromarray(np.clip(im[..., k], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32) for k in range(3)]); ww = np.asarray(Image.fromarray((w[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32)[..., None] / 255; b = b + (1 - al) * np.where(ww > .004, bb / np.maximum(ww, .004), 0) * (b.sum(2, keepdims=True) < 1)      # el color sigue por fuera del borde
        b = np.where((al < .01) & (b.sum(2, keepdims=True) < 3), fondo, b); C.append(np.dstack([np.clip(b, 0, 255), al[..., 0] * 255]).astype(np.uint8)); H.append(h)
    def ramita(d, dh, P, w, c): d.line([tuple(p) for p in P], fill=c, width=w, joint='curve'); dh.line([tuple(p) for p in P], fill=90, width=w)
    N = n * S; m = N / 2
    # cerezo: racimos de cinco pétalos con escotadura
    a, h = lienzo(); d, dh = ImageDraw.Draw(a), ImageDraw.Draw(h)
    for _ in range(9): w = r.uniform(0, 6.28); ramita(d, dh, [(m, m), (m + np.cos(w) * m * .4, m + np.sin(w) * m * .4), (m + np.cos(w + .3) * m * .75, m + np.sin(w + .3) * m * .75)], 12, (62, 42, 38, 255))
    nudos = [(m + np.cos(w) * R, m + np.sin(w) * R) for w, R in zip(r.uniform(0, 6.28, 17), m * .74 * np.sqrt(r.random(17)))]      # ramilletes sueltos, con aire entre ellos
    for x, y in nudos: ramita(d, dh, [(m, m), ((m + x) / 2 + r.normal(0, 40), (m + y) / 2 + r.normal(0, 40)), (x, y)], 8, (70, 46, 42, 255))
    for i in range(255):
        q = i / 255; x, y = np.array(nudos[i % 17]) + r.normal(0, 78, 2); t = r.uniform(42, 60); g = r.uniform(0, 6.28); ap = r.uniform(.4, 1); lu = .62 + .38 * q; ro = r.uniform(0, 1) ** 2
        for k in range(5):
            b = g + k * 1.2566; ax = np.array([np.cos(b), np.sin(b) * ap]); la = np.array([-np.sin(b), np.cos(b) * ap]); P = [np.array([x, y]) + t * (u * ax + v * la) for u, v in ((.05, 0), (.35, .30), (.72, .40), (.98, .22), (.86, 0), (.98, -.22), (.72, -.40), (.35, -.30))]; f = lu * r.uniform(.90, 1.04); d.polygon([tuple(p) for p in P], fill=tuple(int(min(255, z * f)) for z in (250, 228 - 30 * ro, 232 - 22 * ro)) + (255,)); dh.polygon([tuple(p) for p in P], fill=int(70 + 150 * q + 30 * r.random()))
            c = np.array([x, y]) + t * .28 * ax; d.line([(x, y), tuple(c)], fill=(205, 120, 142, 255), width=4)
        d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(206, 150, 90, 255))
        if i % 9 == 0: b = r.uniform(0, 6.28); d.polygon([(x, y), (x + np.cos(b - .3) * t, y + np.sin(b - .3) * t), (x + np.cos(b) * t * 2, y + np.sin(b) * t * 2), (x + np.cos(b + .3) * t, y + np.sin(b + .3) * t)], fill=(118, 72, 48, 255))      # hoja nueva, rojiza
    fin(a, h, (200, 178, 182))
    # pino: borlas de agujas vistas de lado
    a, h = lienzo(); d, dh = ImageDraw.Draw(a), ImageDraw.Draw(h)
    for i in range(26):
        q = i / 26; w = r.uniform(0, 6.28); R = m * .5 * np.sqrt(r.random()); x, y = m + np.cos(w) * R, m + np.sin(w) * R; lu = .45 + .55 * q; ramita(d, dh, [(m, m), (x, y)], 9, (70, 52, 38, 255))
        for _ in range(120): b = r.uniform(0, 6.28); l = m * r.uniform(.30, .44); v = r.uniform(.7, 1.15) * lu; e = (x + np.cos(b) * l, y + np.sin(b) * l * .85); d.line([(x, y), e], fill=(int(52 * v), int(86 * v), int(48 * v), 255), width=5); dh.line([(x, y), e], fill=int(60 + 180 * q), width=5)
    fin(a, h, (32, 54, 30))
    # bambú y arce
    a, h = lienzo(); d, dh = ImageDraw.Draw(a), ImageDraw.Draw(h)
    for i in range(80):
        q = i / 80; w = r.uniform(0, 6.28); R = m * .55 * np.sqrt(r.random()); x, y = m + np.cos(w) * R, m + np.sin(w) * R; b = w + r.uniform(-.7, .7); l = m * r.uniform(.3, .45); an = l * .085; v = (.55 + .45 * q) * r.uniform(.8, 1.15); u, z = np.array([np.cos(b), np.sin(b)]), np.array([-np.sin(b), np.cos(b)]); P = [np.array([x, y]) + u * l * s + z * an * t for s, t in ((0, 0), (.2, .9), (.5, 1), (1, 0), (.5, -1), (.2, -.9))]; d.polygon([tuple(p) for p in P], fill=(int(74 * v), int(90 * v), int(50 * v), 255)); dh.polygon([tuple(p) for p in P], fill=int(60 + 180 * q)); d.line([(x, y), tuple(P[3])], fill=(int(104 * v), int(116 * v), int(74 * v), 255), width=3)
    fin(a, h, (50, 60, 34)); a, h = lienzo(); d, dh = ImageDraw.Draw(a), ImageDraw.Draw(h)
    for i in range(95):
        q = i / 95; w = r.uniform(0, 6.28); R = m * .74 * np.sqrt(r.random()); x, y = m + np.cos(w) * R, m + np.sin(w) * R; g = r.uniform(0, 6.28); l = m * r.uniform(.17, .25); v = (.5 + .5 * q) * r.uniform(.85, 1.15); P = []
        for k in range(7): b = g + (k - 3) * .74; e = l * (1 - .11 * abs(k - 3)); P += [(x + np.cos(b - .37) * l * .26, y + np.sin(b - .37) * l * .26), (x + np.cos(b - .10) * e * .6, y + np.sin(b - .10) * e * .6), (x + np.cos(b) * e, y + np.sin(b) * e), (x + np.cos(b + .10) * e * .6, y + np.sin(b + .10) * e * .6)]
        o = r.random(); d.polygon(P, fill=(int((196 + 30 * o) * v), int((44 + 60 * o) * v), int(26 * v), 255)); dh.polygon(P, fill=int(60 + 180 * q))
    fin(a, h, (120, 30, 16))
    al = Image.open(f'{F}/textures/alpha.png').convert('L'); C.append(np.dstack([np.asarray(Image.open(f'{F}/textures/fern_02_diff_1k.jpg').convert('RGB')), np.asarray(al)])); C.append(np.zeros_like(C[0]))      # helecho escaneado; el sexto hueco, libre
    q = np.concatenate([np.concatenate(C[k:k + 2], 1) for k in (0, 2, 4)]); Image.fromarray(q).save(f'{O}/hojas-c.webp', quality=82, method=4, exact=True)
    nn = []
    for z in H: g = np.gradient(np.asarray(Image.fromarray(z.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255); k = 14.; l = np.sqrt((g[0] * k) ** 2 + (g[1] * k) ** 2 + 1); nn.append(np.dstack([-g[1] * k / l * .5 + .5, g[0] * k / l * .5 + .5, z / 255]))
    z = np.asarray(Image.open(f'{F}/textures/fern_02_nor_gl_1k.jpg').convert('RGB'), np.float32) / 255; ao = np.asarray(Image.open(f'{F}/textures/fern_02_arm_1k.jpg').convert('RGB'), np.float32)[..., :1] / 255; nn += [np.dstack([z[..., :1], 1 - z[..., 1:2], ao]), np.zeros((n, n, 3)) + .5]
    Image.fromarray((np.concatenate([np.concatenate(nn[k:k + 2], 1) for k in (0, 2, 4)]) * 255).astype(np.uint8)).save(f'{O}/hojas-n.webp', quality=80, method=4)

class Arbol:
    def __init__(s, sem): s.r = np.random.default_rng(sem); s.m = Malla(); s.pen = []        # penachos: centro, tamaño, normal, tipo, cuánto se mece
    def rama(s, P, r0, r1, capa, n=7):
        P = np.array(P); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); x = np.cross(d, [.31, .1, .94]); x /= np.linalg.norm(x, axis=1, keepdims=True); y = np.cross(d, x); w = np.linspace(0, 2 * np.pi, n + 1); R = np.linspace(r0, r1, len(P)); q = P[None] + (np.cos(w)[:, None, None] * x + np.sin(w)[:, None, None] * y) * R[None, :, None]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; UV = np.stack(np.broadcast_arrays(w[:, None] / 6.283 * max(1, round(r0 * 5)), l[None] / 1.4), 2); s.m.rejilla(q, capa, UV, dentro=True)
    def camino(s, p, d, l, n, tuerce, sube=0.):
        p = np.array(p, float); d = np.array(d, float); d /= np.linalg.norm(d); P = [p.copy()]
        for _ in range(n): d = d + s.r.normal(0, tuerce, 3) + [0, sube, 0]; d /= np.linalg.norm(d); p = p + d * l / n; P.append(p.copy())
        return P, d
    def penacho(s, c, t, tipo, nor=None, mece=1.): s.pen.append((np.array(c, float), t, nor, tipo, mece))
def cerezo(sem, H=6.5):
    a = Arbol(sem); r = a.r; P, d = a.camino((0, -.3, 0), (r.normal(0, .25), 1, r.normal(0, .25)), H * .34, 5, .16); R = H * .036; a.rama(P, R * 1.25, R * .85, 'cerezo', 10)
    def abre(p, d, l, R, niv):
        n = int(r.integers(3, 5)) if niv == 0 else int(r.integers(2, 4)); g = r.uniform(0, 6.28)
        for k in range(n):
            w = g + k * 6.283 / n + r.normal(0, .25); f = np.array([np.cos(w), .42 - .16 * niv + r.normal(0, .15), np.sin(w)]) + d * .55; Q, e = a.camino(p, f, l * r.uniform(.8, 1.15), 4, .15, .015 - .03 * niv); a.rama(Q, R, R * .55, 'cerezo', 7 if niv < 2 else 4)
            if niv < 3: abre(Q[-1], e, l * .70, R * .55, niv + 1)
            if niv >= 1:
                hue = r.random() < .22      # alguna rama casi pelada
                for q in Q[1 if niv > 1 else 3:]:
                    if hue and r.random() < .8: continue
                    for _ in range(3): a.penacho(q + r.normal(0, .15 * H / 6.5, 3), r.uniform(.40, .72) * H / 6.5, 0, mece=.4 + .2 * niv)
                if niv == 3 and r.random() < .55:      # ramillas finas que cuelgan
                    T, _ = a.camino(Q[-1], e * .5 + [0, -.35, 0], l * r.uniform(.5, .9), 3, .2, -.10); a.rama(T, R * .3, R * .12, 'cerezo', 3)
                    for q in T[1:]: a.penacho(q, r.uniform(.30, .5) * H / 6.5, 0, mece=1.)
    abre(P[-1], d, H * .31, R * .8, 0); return a
def pino(sem, H=9.):
    a = Arbol(sem); r = a.r; P, d = a.camino((0, -.5, 0), (r.normal(0, .5), 1, r.normal(0, .5)), H, 11, .26, .10); R = H * .034; a.rama(P, R * 1.2, R * .2, 'pino', 10); n = 11
    for k in range(3, 12):
        q = k / 11; g = k * 2.4 + r.normal(0, .3); l = H * (.46 - .34 * q) * r.uniform(.7, 1.15); Q, e = a.camino(P[k], (np.cos(g), .12, np.sin(g)), l, 5, .22, -.02); a.rama(Q, R * (.55 - .35 * q), R * .1, 'pino', 5)
        for c, t in ((Q[-1], 1.), (Q[3], .85), (Q[2], .5)):        # almohadillas planas
            for _ in range(int(9 * t)): w = r.uniform(0, 6.28); z = np.sqrt(r.random()) * l * .38 * t; a.penacho(c + [np.cos(w) * z, .25 + .22 * (1 - (z / (l * .38 + .01)) ** 2) + r.normal(0, .05), np.sin(w) * z], r.uniform(.8, 1.1) * H / 9, 1, np.array([np.cos(w) * .35, 1, np.sin(w) * .35]), .3)
    for _ in range(8): a.penacho(P[-1] + r.normal(0, .35, 3) * [1, .4, 1], .9 * H / 9, 1, np.array([0, 1., 0]), .3)
    return a
def bambu(sem, H=9.):
    a = Arbol(sem); r = a.r
    for _ in range(9):
        w = r.uniform(0, 6.28); z = 1.3 * np.sqrt(r.random()); h = H * r.uniform(.7, 1.1); P, d = a.camino((np.cos(w) * z, -.2, np.sin(w) * z), (np.cos(w) * .1, 1, np.sin(w) * .1), h, 9, .035, -.012); a.rama(P, .055, .015, 'suelo', 6)
        for k in range(4, 10):
            for _ in range(4): a.penacho(P[k] + r.normal(0, .42, 3) * [1, .6, 1], r.uniform(.7, 1.), 2, mece=.5 + k * .12)
    return a
def arce(sem, H=5.):
    a = cerezo(sem, H); a.pen = [(c, t * .9, n, 3, m) for c, t, n, _, m in a.pen[::1]]; return a
def mata(sem, H=.8, tipo=2, n=46):      # mata baja, de helecho o de arbusto
    a = Arbol(sem); r = a.r; a.rama([(0, -.2, 0), (0, H * .3, 0)], .03, .02, 'cerezo', 4)
    for _ in range(n): w = r.uniform(0, 6.28); z = H * .85 * np.sqrt(r.random()); a.penacho((np.cos(w) * z, H * (.18 + .55 * r.random() * (1 - (z / H) ** 2)), np.sin(w) * z), H * r.uniform(.42, .75), tipo, np.array([np.cos(w) * .8, .8, np.sin(w) * .8]) if tipo == 2 else None, .5)
    return a
def helecho(carpeta, piezas, fila=2):
    """Matas de helecho escaneado (fern_02 de Poly Haven). piezas: (cuál, x, z, giro, escala)."""
    j = json.load(open(f'{carpeta}/fern_02.gltf')); b = open(f'{carpeta}/fern_02.bin', 'rb').read(); r = np.random.default_rng(5); O = [[], [], [], [], []]; n0 = 0
    def lee(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(b, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    por = {n['name'][-1]: j['meshes'][n['mesh']]['primitives'][0] for n in j['nodes']}
    for q, x, z, g, e in piezas:
        p = por[q]; A = p['attributes']; P, N, U, I = lee(A['POSITION']), lee(A['NORMAL']), lee(A['TEXCOORD_0']), lee(p['indices']).reshape(-1, 3); R = np.array([[np.cos(g), 0, np.sin(g)], [0, 1, 0], [-np.sin(g), 0, np.cos(g)]]); V = P @ R.T * e + [x, 0, z]; M = N @ R.T + [0, .7, 0]; M /= np.linalg.norm(M, axis=1, keepdims=True); l = np.hypot(P[:, 0], P[:, 2])
        O[0].append(V); O[1].append(M); O[2].append(np.stack([np.clip(U[:, 0], .002, .998) / 2, (fila + np.clip(U[:, 1], .002, .998)) / 3], 1)); O[3].append(np.stack([np.clip(.35 + P[:, 1] * 1.6 + l * .5, 0, 1), np.clip(l * .5, 0, 1), np.full(len(V), r.random()), l * 0], 1)); O[4].append(I + n0); n0 += len(V)
    a = Arbol(1); a.rama([(0, -.2, 0), (0, .02, 0)], .02, .01, 'cerezo', 3); V, N, U, I, c, t, _ = a.m.junta(); return dict(V=V, N=N, U=U, I=I, c=c, t=t, **dict(zip(('hV', 'hN', 'hU', 'hK', 'hI'), map(np.concatenate, O))))
def saca(a):
    """Madera y hojas como vértices. Hojas: dos láminas cruzadas por penacho; la normal mezcla la de la copa con la de la lámina."""
    V, N, U, I, c, t, e = a.m.junta(); r = a.r; C = np.array([p[0] for p in a.pen]); cen = C.mean(0); rad = np.abs(C - cen).max(0) + .5; hv, hn, hu, hk = [], [], [], []
    for (p, s, nor, tipo, mece) in a.pen:
        g = r.uniform(0, np.pi); den = np.linalg.norm((p - cen) / rad)
        for q in range(2):
            if nor is None: f = r.normal(size=3); f /= np.linalg.norm(f)
            else: f = np.array(nor) + r.normal(0, .5 if q else .22, 3); f /= np.linalg.norm(f)
            x = np.cross(f, [np.cos(g), .3, np.sin(g)]); x /= np.linalg.norm(x); y = np.cross(f, x); out = (p - cen) / rad + [0, .25, 0]; out /= np.linalg.norm(out) + 1e-6; n = out if nor is None else np.array(nor) / np.linalg.norm(nor); fl = r.integers(0, 2)
            for u, v in ((0, 0), (1, 0), (0, 1), (1, 1)): hv.append(p + (x * (u - .5) + y * (v - .5)) * s * 1.15); hn.append(n); hu.append(((tipo % 2 + (1 - u if fl else u)) / 2, (tipo // 2 + v) / 3)); hk.append((min(1, .14 + .90 * den ** 2), min(1, mece), r.random(), 0))
    k = len(hv) // 4; b = np.arange(k)[:, None] * 4; HI = np.concatenate([b + [0, 1, 2], b + [1, 3, 2]], 1).reshape(-1, 3); return dict(V=V, N=N, U=U, I=I, c=c, t=t, hV=np.array(hv), hN=np.array(hn), hU=np.array(hu), hK=np.array(hk), hI=HI)
if __name__ == '__main__':
    A = dict(cerezo0=cerezo(1), cerezo1=cerezo(5, 7.4), cerezo2=cerezo(9, 5.6), pino0=pino(2), pino1=pino(4, 11.), pino2=pino(8, 7.), bambu0=bambu(3), arce0=arce(6), arce1=arce(12, 6.), mata2=mata(33, .75, 0, 40)); S = {k: saca(a) for k, a in A.items()}; F = sys.argv[3]; S['mata0'] = helecho(F, (('a', 0, 0, 0, 1.7), ('d', .55, .3, 2., 1.7), ('d', -.4, -.45, 4., 1.4))); S['mata1'] = helecho(F, (('b', 0, 0, 0, 1.6),)); S['mata3'] = helecho(F, (('a', 0, 0, 1., 1.9),)); pickle.dump(S, open(sys.argv[1], 'wb')); print({k: (len(s['I']), len(s['hI'])) for k, s in S.items()}); atlas(sys.argv[2], F)
