"""Mati 3D estilo JoJo, paso 2: cara, pelo, gafas y empaquetado (la ropa, en mati3d_ropa.py) en assets/mati3d.pack y assets/mati3d-cara.webp.
Diseño propio: no parte de ningún personaje oficial ni de ninguna foto. Cuerpo: mati3d_cuerpo.py (MakeHuman, CC0).
uso: python mati3d.py <base.npz de MakeHuman> <targets.npz de MakeHuman 1.3.2> <carpeta de trabajo> [cara]      (con «cara» solo rehace la textura)
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mati3d_cuerpo import *
from pack import write_pack
from mati3d_base import *
from mati3d_ropa import Ropa
from mati3d_sim import corte

class Mati(Ropa):
    def __init__(s, c):
        s.V, s.G, s.Wt, s.names, s.B = c['V'], c['G'], c['W'], c['names'], c['bind']; s.J = {n: s.B[i, :3, 3] for i, n in enumerate(s.names)}; s.Fb = s.G['body']; s.L = []
        s.us = np.unique(s.Fb); s.N = normales(s.V, s.Fb); s.A = vecinos(s.Fb, len(s.V)); s.ce = s.J['Head'].copy()
    def w(s, **k): v = np.zeros(len(s.names)); [v.__setitem__(s.names.index(a.replace('_', ' ')), b) for a, b in k.items()]; return v / v.sum()
    def suave(s, X, n, us=None):
        X = X.copy()
        for _ in range(n): X[s.us] = (s.A @ X)[s.us]
        return X
    def pon(s, *p): s.L += p

    # ---- piel ----
    def cuerpo(s):
        V, F = s.V, s.Fb; D = V - s.suave(V, 5); cur = (D * s.N).sum(1); esc = np.percentile(np.abs(cur[s.us]), 92); tin = np.clip(-cur / esc, 0, 1)
        P, G, W = compacta(V, F, s.Wt); u = np.unique(F); p = Pieza(P, G, W, PIEL, 1., tinta=tin[u]); p.uv = s.uv_cara(P); f = corte(P, s.J); y = P[:, 1]; tapa = np.where(y > 1.69, 1., np.where((y < 1.13) & (y > .16) & (np.abs(P[:, 0]) < .36), -1., np.minimum(1., .022 - f))); s.pon(p.corta(tapa))      # la piel que tapa la ropa no se dibuja: así nunca asoma al moverse
    def uv_cara(s, P):          # la cabeza se desenrolla alrededor del eje vertical: u por ángulo (±115°), v por altura
        a = np.arctan2(P[:, 0], P[:, 2] - s.zc); u = .5 + a / np.radians(230); v = (s.y1 - P[:, 1]) / (s.y1 - s.y0); fuera = (P[:, 1] < s.y0) | (np.abs(P[:, 0]) > .19); u[fuera] = -1; v[fuera] = -1; return np.stack([u, v], 1)
    zc, y0, y1 = .05, 1.66, 1.97

    # ---- cabeza ----
    def cabeza(s):
        H = s.w(Head=1); V = s.V; ojos = {}
        for S, g in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')): F = s.G[g]; P, G, _ = compacta(V, F, s.Wt); ojos[S] = P.mean(0); p = Pieza(P, G, H, OJO, 0); p.uv = s.uv_cara(P); s.pon(p)
        s.ojos = ojos; print('ojos', ojos)
        s.pelo(H); s.gafas(H)
    def craneo(s):
        q = s.V[s.us]; q = q[(q[:, 1] > s.ojos['L'][1] + .02) & (np.abs(q[:, 0]) < .12) ]; A = np.c_[q ** 2, 2 * q[:, 1:], np.ones(len(q))]; c = np.linalg.lstsq(A[:, :], np.ones(len(q)) * 1., rcond=None)[0]
        lo, hi = q.min(0), q.max(0); cen = np.array([0, s.ojos['L'][1] + .012, (lo[2] + hi[2]) / 2]); sem = np.array([hi[0], hi[1] - cen[1], (hi[2] - lo[2]) / 2]); return cen, sem
    def pelo(s, H):
        cen, sem = s.craneo(); print('cráneo', cen, sem); rg = np.random.default_rng(7); V = s.V
        # casquete
        m = (V[:, 1] > 1.70); F = s.Fb[m[s.Fb].all(1)]; P, G, W = compacta(V + s.N * .007, F, s.Wt); f = s.campo_pelo(P, cen); p = Pieza(P, G, H, PELO, .5, uv=np.c_[np.full(len(P), .1), np.full(len(P), .5)]); s.pon(p.corta(f))
        # mechones: curvas a mano. Los de arriba suben y se van hacia atrás; los de los lados caen y se abren en punta hacia fuera
        def curva(Q, k=18): Q = np.array(Q, float); Q = np.concatenate([[2 * Q[0] - Q[1]], Q, [2 * Q[-1] - Q[-2]]]); t = np.linspace(0, len(Q) - 3 - 1e-9, k); i = t.astype(int); u = (t - i)[:, None]; a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]; return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
        E = lambda az, el, k=1.: cen + np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)]) * sem * k
        def lanza(Q, an, gr, raiz=.45):
            C = curva(Q); k = len(C); t = np.linspace(0, 1, k); O = nrm((C - cen) / sem ** 2); pr = np.minimum(1, raiz + t / .22 * (1 - raiz)) * np.clip((1 - t) / .62, 0, 1) ** .85 + .002; P, G, uv = mechon(C, an * pr, gr * np.minimum(1, t / .15 + .4) * np.clip((1 - t) / .7, 0, 1) ** .75 + .0006, O); q = Pieza(P, G, H, PELO, .9); q.uv = uv; s.pon(q)
        r = lambda e: rg.normal() * e
        def onda(Q, an, gr, am, fa, raiz=.45):      # mechón con vaivén: cada vez más ancho hacia la punta
            C = curva(Q, 26); t = np.linspace(0, 1, 26); w = sm(.28, .55, t)[:, None]; O = nrm(nrm((C - cen) / sem ** 2) * (1 - w) + np.array([0, .45, .9]) * w); L = nrm(np.cross(nrm(np.gradient(C, axis=0)), O)); C = C + L * (am * sm(.25, .8, t) * np.sin(fa + t * 11))[:, None]; pr = np.minimum(1, raiz + t / .2 * (1 - raiz)) * np.clip((1 - t) / .5, 0, 1) ** .8 + .001
            P, G, uv = mechon(C, an * pr, gr * np.clip((1 - t) / .6, 0, 1) ** .7 + .0005, O); q = Pieza(P, G, H, PELO, .7); q.uv = uv; s.pon(q)
        # arriba: peinado hacia atrás desde la frente, pegado y con surcos
        for i, az in enumerate(np.linspace(-1.02, 1.02, 15)):
            e = .87 - .27 * az * az; al = 1.10 + .055 * (1 - az * az) + .035 * (i % 2); lanza([E(az, e, .99), E(az * .97, e + .20, al - .01), E(az * .95, 1.25, al + .02), E(np.pi - az * .85, 1.15 + r(.06), 1.15), E(np.pi - az * .85, .60 + r(.1), 1.20)], .017, .013)
        for i, az in enumerate(np.linspace(-1.35, 1.35, 11)): onda([E(az, .85, 1.02), E(az * 1.05, 1.25, 1.12), E(np.pi - az * .9, .95, 1.17), E(np.pi - az * .9, .35, 1.24), E(np.pi - az, -.35 + r(.1), 1.28), E(np.pi - az, -.95 + r(.1), 1.45)], .021, .013, .006, r(2))
        # melena: nace en la sien, pasa por encima y por detrás de la oreja y se abre al viento en mechones lisos y afilados, con la punta apenas vuelta; por la nuca cae hasta el cuello
        yo = s.ojos['L'][1]; atras = lambda S, h, z: np.array([S * (sem[0] * 1.03 + .003), yo + h, cen[2] + z])
        for S in (1, -1):       # az, el: raíz · h, z: por dónde pasa detrás de la oreja · ab, cae: cuánto se abre y cuánto cae · rz: cuánto sube la punta · an: ancho
            for az, el, h, z, ab, cae, rz, an in ((.98, .66, .066, -.020, .080, .012, .010, .017), (1.10, .58, .052, -.026, .105, .030, .012, .018), (1.02, .48, .040, -.030, .125, .040, .010, .017), (1.22, .55, .028, -.034, .110, .056, .012, .019), (1.35, .48, .014, -.034, .125, .070, .014, .019), (1.45, .60, .002, -.038, .095, .078, .010, .020), (1.55, .48, -.010, -.040, .105, .092, .014, .019), (1.70, .45, -.022, -.044, .072, .094, .008, .021), (1.85, .55, -.034, -.042, .080, .100, .012, .019), (2.0, .40, -.044, -.050, .046, .100, .004, .022), (2.2, .50, -.052, -.048, .054, .088, .008, .020), (2.4, .35, -.056, -.062, .026, .092, .0, .023),
                                              (1.25, .75, .076, -.044, .070, .004, .012, .016), (1.6, .80, .058, -.062, .090, .036, .012, .019), (2.0, .75, .030, -.072, .084, .068, .010, .020)):
                ab, cae = ab * .66 * (1 + r(.12)) * (1. if S > 0 else .85), cae * (1 + r(.10)); q = atras(S, h, z); o = nrm(np.array([S, 0, -.20 + r(.10)])); az1 = max(az + .30, 1.35)
                Q = [E(S * az, el, 1.0), E(S * (az * .5 + az1 * .5), max(el * .9, h / sem[1]), 1.09), q + [0, .012, 0], q + o * ab * .32 - [0, cae * .40, 0], q + o * ab * .72 - [0, cae * .85, 0], q + o * ab * 1.10 - [0, cae - rz * .3, 0], q + o * ab * 1.32 - [0, cae - rz, 0]]
                onda(Q, an, .012, .0025, r(2)); Q2 = [np.array(v) + [0, r(.007), r(.010)] for v in Q]; Q2[-1] = Q2[-1] + o * .016 + [0, r(.008), 0]; onda(Q2, an * .40, .005, .004, r(2))
    def campo_pelo(s, P, cen):  # >0 donde nace el pelo: entradas, patilla y nuca
        a = np.abs(np.arctan2(P[:, 0], P[:, 2] - s.zc)); yo = s.ojos['L'][1]; lin = np.interp(a, [0, .35, .60, .78, .90, 1.02, 1.18, 1.27, 1.45, 1.7, 2.1, 3.2], [yo + .086, yo + .088, yo + .085, yo + .066, yo + .038, yo + .012, yo - .012, yo + .030, yo + .034, yo + .030, yo - .055, yo - .075]); return P[:, 1] - lin
    def abulta(s):              # la barba es corta: va pintada en la piel y aquí solo coge un poco de cuerpo
        u, v = s.uv_cara(s.V).T; f = np.where(u >= 0, np.interp(np.clip(u, 0, 1) * 511, np.arange(512), np.arange(512)), 0).astype(int); g = np.clip(v * 511, 0, 511).astype(int); s.V = s.V + s.N * (np.where(u >= 0, mascara_barba(512)[g, f], 0) * .0045)[:, None]; s.boca = s.V[np.unique(s.G['joint-mouth'])].mean(0)
    def gafas(s, H):
        o = s.ojos['L']; V = s.V[s.us]; cara = V[(np.abs(V[:, 1] - o[1]) < .02) & (np.abs(V[:, 0]) < .07)]; z = cara[:, 2].max() - .004; h = np.linspace(0, TAU, 40, endpoint=False); e = 2.7; sx, sy = .0262, .0142; c = np.sign(np.cos(h)) * np.abs(np.cos(h)) ** (2 / e) * sx; d = np.sign(np.sin(h)) * np.abs(np.sin(h)) ** (2 / e) * sy
        zf = lambda x: z + .010 - 3.4 * np.maximum(0, np.abs(x) - .012) ** 2 * 2.2
        for k in (1, -1):
            x = k * (o[0] + .002) + c; y = o[1] - .001 + d - .08 * (np.abs(x) - o[0]) * 0; C = np.c_[x, y, zf(x)]; P, F = tubo(C, .0007, 6, True); s.pon(Pieza(P, F, H, GOMA, .16)); n = len(C); P = np.concatenate([C, [C.mean(0) + [0, 0, .001]]]); F = np.array([[i, (i + 1) % n, n] for i in range(n)]); pz = Pieza(P, F, H, LENTE, 0); pz.uv = np.c_[(P[:, 0] - k * o[0]) / sx * .5 + .5, (P[:, 1] - o[1]) / sy * .5 + .5]; s.lentes = getattr(s, 'lentes', []) + [pz]
            xe = k * (o[0] + .002 + sx); C = np.array([[xe, o[1] + .004, zf(xe)], [k * .083, o[1] + .006, z - .045], [k * .088, o[1] + .004, z - .095]]); C = np.stack([np.interp(np.linspace(0, 2, 9), range(3), C[:, j]) for j in range(3)], 1); P, F = tubo(C, .0008, 6); s.pon(Pieza(P, F, H, GOMA, .18))
        xi = o[0] + .002 - sx; t = np.linspace(-1, 1, 9); C = np.c_[t * xi, o[1] + .003 + .004 * (1 - t * t), np.full(9, zf(xi)) + .001]; P, F = tubo(C, .0008, 6); s.pon(Pieza(P, F, H, GOMA, .18))

    # ---- a la caja ----
    def junta(s, L):
        P, N, F, W, z, t, i, uv = [], [], [], [], [], [], [], []; n = 0
        for p in L:
            u, inv = np.unique(np.round(p.P, 5), axis=0, return_inverse=True); inv = inv.ravel(); M = np.zeros((len(u), 3)); a = p.P[p.F]; c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); [np.add.at(M, inv[p.F[:, j]], c) for j in range(3)]; P.append(p.P); N.append(nrm(M)[inv]); F.append(p.F + n); W.append(p.W); z.append(p.z); t.append(p.t); i.append(p.i); uv.append(p.uv); n += len(p.P)
        P, N, F, W, z, t, i, uv = map(np.concatenate, (P, N, F, W, z, t, i, uv)); ok = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) > 1e-9; F = F[ok]; return P, N, F, W, z, t, i, uv
    def ao(s, P, N, F, n=40, d=.35):
        import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector as Ve
        T = BVHTree.FromPolygons(P.tolist(), F.tolist()); g = (1 + 5 ** .5) / 2; i = np.arange(n) + .5; D = np.stack([np.cos(TAU * i / g) * np.sqrt(1 - (1 - i / n) ** 2 + 0), np.sin(TAU * i / g) * np.sqrt(1 - (1 - i / n) ** 2), 1 - i / n], 1); u, inv = np.unique(np.round(np.c_[P, N], 3), axis=0, return_inverse=True); inv = inv.ravel(); A = np.zeros(len(u))
        for k in range(len(u)):
            nn = nrm(u[k, 3:]); a = nrm(np.cross(nn, [0, 1, 0] if abs(nn[1]) < .9 else [1, 0, 0])); b = np.cross(nn, a); o = Ve(u[k, :3] + nn * .003); q = D @ np.stack([a, b, nn]); h = 0
            for v in q: r = T.ray_cast(o, Ve(v), d); h += 0 if r[0] is None else 1 - r[3] / d
            A[k] = 1 - h / n
        return A[inv]
    def malla(s, L, ao=True):
        P, N, F, W, z, t, i, uv = s.junta(L); a = s.ao(P, N, F) if ao else np.ones(len(P)); jo = np.argsort(-W, 1)[:, :4]; we = np.take_along_axis(W, jo, 1); col = np.stack([z * 16, a * 255, i * 255, np.clip(t, 0, 1.25) * 200], 1).clip(0, 255).astype(np.uint8); return dict(position=P + [0, .026, 0], normal=N, nq=127, uv=np.round(uv, 4), color=col, joints=jo, weights=we, index=F)

def _spl(Q, n=40): Q = np.array(Q, float); Q = np.concatenate([[2 * Q[0] - Q[1]], Q, [2 * Q[-1] - Q[-2]]]); t = np.linspace(0, len(Q) - 3 - 1e-9, n); i = t.astype(int); u = (t - i)[:, None]; a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]; return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
# la cara se dibujó sobre unas proporciones y luego se acortó la nariz: v del dibujo a v de la malla (ojo, base de la nariz, boca, labio, barbilla)
_v = lambda y: np.interp(y, [0, .4486, .607, .680, .725, .843, 1], [0, .4486, .572, .663, .708, .832, 1])
# contorno de la barba en la cara desenrollada (distancia al centro, v): patilla fina, tira por la mandíbula, bigote caído que baja a unirse y mosca bajo el labio
MEJILLA = [(.300, .46), (.262, .47), (.258, .56), (.248, .640), (.222, .700), (.185, .742), (.145, .765), (.112, .762), (.098, .735), (.093, .700), (.084, .668), (.062, .640), (.036, .622), (.012, .617), (.0, .622)]
LABIO = [(.0, .652), (.020, .646), (.046, .660), (.066, .690), (.071, .715), (.068, .745), (.050, .768), (.030, .765), (.022, .745), (.024, .738), (.0, .738)]
def mascara_barba(N):
    from PIL import Image, ImageDraw
    M = N * 2; im = Image.new('L', (M, M), 0); d = ImageDraw.Draw(im); q = lambda C, S: [((.5 + S * x) * M, _v(y) * M) for x, y in C]
    for S in (1, -1): d.polygon(q([*_spl(MEJILLA, 90)[:], (0, .652), *LABIO[1:-1], (0, .738), (0, .905), (.10, .900), (.20, .885), (.30, .80), (.315, .62)], S), fill=255)
    return np.asarray(im.resize((N, N), Image.LANCZOS), float) / 255
def cara(N=1536, k=3):          # la tinta de la cara, dibujada a mano sobre la cabeza desenrollada. Alfa: cuánto cubre; rojo: 1 tinta, 0 tono de sombra
    from PIL import Image, ImageDraw
    M = N * k; tin, som = Image.new('L', (M, M), 0), Image.new('L', (M, M), 0); dt, ds = ImageDraw.Draw(tin), ImageDraw.Draw(som); spl = _spl; rg = np.random.default_rng(3)
    def trazo(Q, an, d=dt, lados=(1, -1), v=255):      # Q: puntos (distancia al centro, v); an: grosor en cada punto
        for S in lados: C = spl([(.5 + S * x, _v(y)) for x, y in Q]); w = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(an)), an)[:, None] / 2; T = nrm(np.gradient(C, axis=0)); n = np.c_[-T[:, 1], T[:, 0]]; d.polygon([tuple(p) for p in np.concatenate([C + n * w, (C - n * w)[::-1]]) * M], fill=v)
    def area(Q, d=ds, lados=(1, -1), v=255):
        for S in lados: d.polygon([tuple(p) for p in np.array([(.5 + S * x, _v(y)) for x, y in Q]) * M], fill=v)
    # barba: masa de tinta, borde de pelos cortos y algún reflejo pardo
    tin.paste(Image.fromarray((mascara_barba(N) * 255).astype(np.uint8)).resize((M, M), Image.LANCZOS)); C = spl(MEJILLA, 260)
    for S in (1, -1):
        for x, y in C:
            if y > .60 and x > .10: a = rg.uniform(.010, .026); g = rg.normal() * .006; trazo([(x, y + .008), (x + .002 + g * .5, y - a * .45), (x + .006 + g, y - a)], [.0042, .0028, 0], lados=(S,))
            elif x > .02 and x <= .10: a = rg.uniform(.004, .010); trazo([(x, y + .006), (x + .003, y - a)], [.004, 0], lados=(S,))
        for x in np.linspace(.004, .070, 26): y = np.interp(x, [0, .02, .046, .066], [.652, .646, .660, .690]); trazo([(x, y - .006), (x + .004, y + rg.uniform(.001, .006))], [.0035, 0], lados=(S,))
        for x in np.linspace(.0, .29, 80): y = np.interp(x, [0, .1, .2, .3], [.905, .900, .885, .80]); a = rg.uniform(.012, .034); trazo([(x, y - .01), (x + .002, y + a * .5), (x - .003, y + a)], [.006, .004, 0], lados=(S,))
        for _ in range(40): x = rg.uniform(.01, .26); y = np.interp(x, [0, .1, .2, .3], [.80, .80, .79, .72]) + rg.uniform(-.02, .06); a = rg.uniform(.012, .03); trazo([(x, y), (x + .004, y + a * .5), (x + .002, y + a)], [0, .0022, 0], lados=(S,), v=205)
    # cuencas en sombra, bajo la ceja
    area([(.026, .425), (.040, .408), (.075, .402), (.118, .404), (.135, .420), (.128, .438), (.108, .436), (.082, .431), (.058, .440), (.042, .452), (.032, .450)])
    # ojos entornados: párpado pesado casi recto, iris medio tapado, línea fina abajo
    for S in (1, -1): c = np.array([.5 + S * .082, .4475]); a = .0125; dt.ellipse([*((c - [a, a * 1.15]) * M), *((c + [a, a * 1.15]) * M)], fill=255); c2 = c + [-.004, .001]; a = .0030; dt.ellipse([*((c2 - a) * M), *((c2 + a) * M)], fill=0)
    trazo([(.044, .452), (.056, .441), (.080, .4375), (.104, .4395), (.120, .449), (.130, .452)], [.002, .007, .0095, .0095, .006, 0]); trazo([(.054, .458), (.082, .4625), (.112, .456)], [.001, .0032, .002]); trazo([(.050, .432), (.080, .426), (.112, .431)], [0, .0024, 0])
    trazo([(.040, .468), (.062, .484), (.094, .480)], [.0, .0038, .0]); area([(.044, .462), (.066, .466), (.100, .464), (.092, .474), (.064, .477)])
    # cejas gruesas, bajas y casi rectas, con el entrecejo fruncido
    area([(.018, .420), (.019, .386), (.034, .374), (.080, .361), (.114, .361), (.138, .374), (.152, .400), (.118, .393), (.082, .399), (.050, .412), (.030, .424)], dt)
    for x in np.linspace(.024, .125, 34): y = np.interp(x, [.022, .045, .08, .112, .13], [.386, .370, .361, .361, .369]); trazo([(x, y + .008), (x + .006, y - rg.uniform(.002, .008))], [.004, 0])
    trazo([(.010, .345), (.012, .370), (.009, .392), (.013, .408)], [0, .0045, .0055, .001]); trazo([(.026, .352), (.024, .372)], [0, .0028]); area([(.0, .372), (.010, .360), (.018, .392), (.014, .412), (.0, .402)], ds, (1,))
    trazo([(.012, .318), (.045, .311), (.080, .318)], [.0, .0022, 0])
    # nariz ancha y recta: un lado en sombra, aletas y base oscura
    area([(.014, .425), (.026, .440), (.025, .520), (.042, .560), (.049, .586), (.036, .600), (.020, .580), (.014, .520)], ds, (1,)); trazo([(.021, .428), (.018, .470), (.021, .535)], [.001, .0032, .0], lados=(1,)); trazo([(.036, .562), (.049, .576), (.047, .597), (.034, .600)], [.001, .005, .005, 0])
    area([(.0, .600), (.014, .590), (.036, .594), (.040, .602), (.022, .610), (.0, .616)]); area([(.010, .601), (.019, .592), (.033, .594), (.026, .603)], dt); trazo([(-.012, .608), (.0, .613), (.012, .608)], [0, .0036, 0], lados=(1,))
    # mejilla: pliegue suave y unos pocos trazos
    trazo([(.056, .592), (.078, .622), (.094, .662)], [0, .0036, .0005]); trazo([(.106, .500), (.128, .520)], [0, .0016]); 
    for i in range(6): u = i / 5; trazo([(.185 + .045 * u, .560 - .010 * u), (.172 + .045 * u, .620 - .010 * u)], [0, .0026 * (1 - .4 * u)])
    # boca seria, comisuras abajo; labio de arriba en sombra y de abajo lleno
    area([(.0, .660), (.018, .654), (.044, .668), (.063, .697), (.040, .684), (.0, .679)]); trazo([(-.067, .706), (-.060, .698), (-.034, .684), (.0, .680), (.034, .684), (.060, .698), (.067, .706)], [.003, .008, .0050, .0060, .0050, .008, .003], lados=(1,)); area([(.0, .722), (.030, .718), (.048, .710), (.034, .730), (.0, .737)])
    t, q = (np.asarray(i.resize((N, N), Image.LANCZOS), float) / 255 for i in (tin, som)); a = np.maximum(t, q); r = np.where(a > 0, t / np.maximum(a, 1e-6), 0); r = np.where(t > .02, np.maximum(r, 0), 0); A = np.dstack([r, r, r, a]); Image.fromarray((A * 255).round().astype(np.uint8), 'RGBA').save(f'{ASSETS}/mati3d-cara.webp', lossless=True, exact=True); print('cara', os.path.getsize(f'{ASSETS}/mati3d-cara.webp'))

if __name__ == '__main__':
    mhb, mht, tr = sys.argv[1:4]; ca = f'{tr}/cuerpo.npy'
    if not os.path.exists(ca): np.save(ca, construye(mhb, mht), allow_pickle=True)
    cara()
    if 'cara' in sys.argv[4:]: sys.exit()
    c = np.load(ca, allow_pickle=True).item(); s = Mati(c); s.abulta(); s.cuerpo(); s.adornos(); s.cabeza()
    B = s.B.copy(); B[:, 1, 3] += .026; m = {'mati': s.malla(s.L), 'lentes': s.malla(s.lentes, False)}; write_pack(f'{ASSETS}/mati3d.pack', m, dict(names=s.names, bind=B), {}, dict(ojos=(s.ojos['L'] + [0, .026, 0]).tolist(), boca=(s.boca + [0, .026, 0]).tolist()))
