"""Esculpe a Brinco y a Ana y los guarda en ../assets/brinco.pack. python3 esculpe.py [--mira]"""
import json, sys, time, os
import numpy as np
from barro import *

NARANJA, NAR2, CREMA, PARDO, BRONCE = 'cb7c42', 'b8662f', 'f0dfc0', '4a2a24', 'b08a48'
CUERO, MOSTAZA, OLIVA, VERDE, PIEL, PELO, GRIS = '6b3f22', 'd19a2a', '7a7250', '6a7240', 'f6c6a4', '64422c', '9a948a'
LANA, FIELTRO, CORREA, PUNTO, LONA, CARNE, METAL, CABELLO, BOCA, OJO, MANTA, GALLETA = range(12)

H = [      # nombre, padre, sitio en reposo
 ('raiz', None, (0, 0, 0)), ('cuerpo', 'raiz', (0, .92, -.1)), ('culo', 'cuerpo', (0, .95, -.5)), ('pecho', 'cuerpo', (0, .98, .3)), ('cuello', 'pecho', (0, 1.2, .55)), ('cabeza', 'cuello', (0, 1.48, .74)), ('boca', 'cabeza', (0, 1.4, 1.1)),
 ('oreja0', 'cabeza', (.24, 1.64, .74)), ('oreja1', 'cabeza', (-.24, 1.64, .74)),
 *[x for i, (sx, z) in enumerate([(1, .42), (-1, .42), (1, -.6), (-1, -.6)]) for x in ((f'pata{i}', 'pecho' if i < 2 else 'culo', (.3 * sx, .72, z)), (f'cana{i}', f'pata{i}', (.3 * sx, .34, z + .02)))],
 ('cola', 'culo', (0, 1.2, -.98)), ('parpado0', 'cabeza', (.15, 1.6, .952)), ('parpado1', 'cabeza', (-.15, 1.6, .952)), ('ceja0', 'cabeza', (.14, 1.72, .98)), ('ceja1', 'cabeza', (-.14, 1.72, .98)),
 ('silla', 'cuerpo', (0, 1.42, -.15)), ('cadera', 'silla', (0, 1.55, -.2)), ('torso', 'cadera', (0, 1.62, -.2)), ('testa', 'torso', (0, 1.95, -.14)), ('labios', 'testa', (0, 2.03, .035)),
 *[x for i, s in enumerate((1, -1)) for x in ((f'brazo{i}', 'torso', (.115 * s, 1.83, -.16)), (f'mano{i}', f'brazo{i}', (.215 * s, 1.68, -.03)), (f'pierna{i}', 'cadera', (.08 * s, 1.55, -.18)), (f'pie{i}', f'pierna{i}', (.34 * s, 1.49, .02)), (f'palpebra{i}', 'testa', (.062 * s, 2.115, .012)), (f'arco{i}', 'testa', (.062 * s, 2.175, .04)))],
 ('mochila', 'torso', (0, 1.78, -.36)), ('trenza0', 'testa', (-.12, 2.02, -.2)), ('trenza1', 'trenza0', (-.17, 1.9, -.22)), ('trenza2', 'trenza1', (-.19, 1.77, -.22)),
]
N = [h[0] for h in H]
S = {n: V(*p) for n, _, p in H}
lados = ((0, 1), (1, -1))
ms = []
def anade(nombre, *a, **k):
    t = time.time(); M = esculpe(*a, N, **k); M.nombre = nombre; ms.append(M); print(f'{nombre:10s} {len(M.p):6d} vértices {len(M.t):6d} triángulos  {time.time() - t:.1f} s', flush=True); return M

# ================= Brinco =================
barriga = [Trozo(bola((0, .92, -.12), (.54, .49, .74)), NARANJA, 'cuerpo', LANA, .075, .1), Trozo(bola((0, .95, -.56), (.5, .47, .42)), NARANJA, 'culo', LANA, .08, .12), Trozo(bola((0, .97, .36), (.46, .5, .42)), NARANJA, 'pecho', LANA, .08, .12), Trozo(cono((0, 1.1, .46), (0, 1.46, .72), .35, .25), NARANJA, 'cuello', LANA, .07, .12), Trozo(cono((0, 1.2, -.96), (0, 1.3, -1.19), .092, .062), NARANJA, 'cola', LANA, .06, .08)]
patas = [q for i, (sx, z) in enumerate([(1, .42), (-1, .42), (1, -.6), (-1, -.6)]) for q in (Trozo(cono((.29 * sx, .74, z), (.3 * sx, .42, z + .01), .24, .185), NARANJA, f'pata{i}', LANA, .07, .09),)]
def cuerpoSDF(P): return funde(barriga + patas, P)
def torsoSDF(P): return funde(barriga, P)
def enManta(P, x=.0): return np.minimum(.36 + x - np.abs(P[:, 2] + .2), P[:, 1] - (.88 - x))      # cuánto hay de manta (positivo, dentro)
def enCincha(P, x=0.): return .038 + x - np.abs(P[:, 2] - .03)
def ataTorso(P, W, h):
    z = P[:, 2]; a = suave(-.15, -.6, z); b = suave(.0, .42, z); y = suave(1.12, 1.4, P[:, 1]) * suave(.35, .6, z)
    tr = W[:, [h.index(f'pata{i}') for i in range(4)]].sum(1, keepdims=True); cu = [h.index(x) for x in ('cuerpo', 'culo', 'pecho', 'cuello')]; c = h.index('cola'); co = W[:, c:c + 1].copy(); W[:, cu] = 0; W[:, c] = 0
    w = np.stack([(1 - a) * (1 - b), a, b * (1 - y), b * y], 1); W[:, cu] = w * (1 - tr) * (1 - co); W[:, c:c + 1] = co * (1 - tr)
def pintaCuerpo(P, Nn, M):
    x, y, z = P.T; cre, nar2, par = hex3(CREMA), hex3(NAR2), hex3(PARDO); c = M.color
    p = suave(.27, .17, np.abs(x) + .05 * np.sin(y * 30)) * suave(.35, .6, z) * suave(.3, .6, Nn[:, 2] + .35 * suave(1.0, .6, y)) * suave(1.42, 1.3, y); c[:] = c + (cre - c) * p[:, None]      # peto crema
    b = suave(.62, .5, y) * suave(-.55, -.85, Nn[:, 1]) * suave(.42, .3, np.abs(x)); c[:] = c + (cre - c) * b[:, None]
    lo = suave(.15, -.35, Nn[:, 1]) * .35 * (1 - p) * (1 - b); c[:] = c + (nar2 - c) * lo[:, None]
    tapa = np.maximum(suave(-.02, .03, enManta(P)), suave(-.03, .012, enCincha(P))); M.largo[:] *= 1 - .86 * tapa
    M.largo[:] *= 1 - .3 * p
    g = V(0, -.75, -.66) + np.stack([x * .5, 0 * x, 0 * x], 1); M.peina = norma(g)
anade('cuerpo', barriga + patas, .022, 9000, vacia=[], ata=ataTorso, pinta=pintaCuerpo, blando=.06)

for i, (sx, z) in enumerate([(1, .42), (-1, .42), (1, -.6), (-1, -.6)]):
    X, Z = .3 * sx, z + .02
    pez = [Trozo(cono((X, .4, Z - .01), (X, .17, Z), .125, .118), CREMA, f'cana{i}', LANA, .035, .03), Trozo(bola((X, .085, Z + .025), (.142, .1, .155)), PARDO, f'cana{i}', LANA, .016, .015)]
    def suelo(P): return -(P[:, 1] - .004)
    def pp(P, Nn, M, X=X, Z=Z):
        M.peina = norma(np.stack([0 * P[:, 0], -np.ones(len(P)), 0 * P[:, 0]], 1)); s = suave(.03, .0, P[:, 1]); M.largo *= 1 - s; un = suave(.075, .05, P[:, 1]) * suave(.05, .1, P[:, 2] - Z); M.color += (hex3('2a1a18') - M.color) * np.maximum(s, un)[:, None]; M.largo *= 1 - .8 * un
    anade(f'caña{i}', pez, .009, 1500, vacia=[(lambda P: P[:, 1] - .004, .02), (cono((X, .0, Z + .2), (X, .11, Z + .17), .012, .006), .014)], pinta=pp)

RB = .071      # radio del ojo
ojoB = lambda s: V(.15 * s, 1.6, .952)
cab = [Trozo(bola((0, 1.545, .79), (.262, .26, .25)), NARANJA, 'cabeza', LANA, .045, .05), Trozo(bola((0, 1.445, 1.02), (.165, .128, .165)), CREMA, 'cabeza', LANA, .013, .09), Trozo(bola((0, 1.5, 1.12), (.082, .06, .07)), CREMA, 'cabeza', LANA, .01, .05), *[Trozo(bola((.12 * s, 1.44, .92), (.125, .13, .13)), CREMA, 'cabeza', LANA, .022, .06) for _, s in lados], Trozo(bola((0, 1.335, 1.02), (.115, .06, .115)), CREMA, 'cabeza', LANA, .016, .05),
       *[Trozo(cono((.12 * s, 1.7, .93), (.2 * s, 1.675, .87), .045, .05), CREMA, 'cabeza', LANA, .02, .05) for _, s in lados]]
bocaB = bola((0, 1.405, 1.15), (.112, .056, .085), giro(-12))
def sonrisaB(P):      # la boca: un gajo que sube en las comisuras
    Q = P.copy(); Q[:, 1] -= 1.9 * P[:, 0] ** 2; return np.maximum(bocaB(Q), Q[:, 1] - 1.418)
def pintaCabeza(P, Nn, M):
    x, y, z = P.T; ax = np.abs(x); c = M.color; par, cre = hex3('5a3028'), hex3(CREMA)
    d = np.min([np.linalg.norm((P - ojoB(s)) / V(1.15, 1, 1.), axis=1) for _, s in lados], 0)
    e = np.minimum(d - .118 - .03 * suave(1.58, 1.52, y) * suave(.15, .08, ax), cono((.17, 1.6, .93), (.26, 1.63, .76), .075, .05)(np.stack([ax, y, z], 1)))
    m = suave(.012, -.012, e + .008 * np.sin(y * 90 + x * 40)); c += (par - c) * m[:, None]; M.largo *= 1 - .75 * m
    ce = suave(.012, -.012, cono((.1, 1.725, .93), (.2, 1.72, .87), .03, .03)(np.stack([ax, y, z], 1))); c += (cre - c) * ce[:, None]
    M.largo *= suave(RB, RB + .028, d)
    b = sonrisaB(P); s = suave(.012, .001, np.abs(b)) * (z > 1.0); lin = b < .004; M.mat[lin] = BOCA; M.largo *= 1 - s; c[lin] = hex3('6e1f22'); la = (~lin) & (b < .014); c[la] = c[la] * .55 + hex3('7a4a40') * .45
    M.peina = norma(np.stack([x * 1.6, .1 + 0 * x, -np.ones(len(x))], 1) + V(0, -.45, 0) * suave(1.6, 1.4, y)[:, None])
def ataCabeza(P, W, h):
    Q = P.copy(); Q[:, 1] -= 1.9 * P[:, 0] ** 2; w = suave(.075, .008, sonrisaB(P)) * suave(.98, 1.06, P[:, 2]) * suave(1.44, 1.40, Q[:, 1]); W *= (1 - w)[:, None]; W[:, h.index('boca')] += w
anade('cabeza', cab, .0085, 9000, vacia=[(sonrisaB, .012), *[(bola(ojoB(s), RB + .0005), .006) for _, s in lados]], pinta=pintaCabeza, ata=ataCabeza)
anade('hocico', [Trozo(bola((0, 1.522, 1.188), (.056, .036, .03)), '3b2a2a', 'cabeza', FIELTRO, 0, .02), Trozo(cono((0, 1.5, 1.198), (0, 1.445, 1.19), .006, .004), '4a3430', 'cabeza', FIELTRO, 0, .02)], .004, 700, vacia=[(bola((.03 * s, 1.515, 1.216), (.013, .009, .014)), .006) for _, s in lados])
anade('lengua', [Trozo(bola((0, 1.385, 1.10), (.062, .02, .085), giro(8)), 'd96a6a', 'boca', BOCA, 0, .02)], .006, 400)
for i, s in lados:
    R = giro(0, 0, -28 * s); c = V(.4 * s, 1.545, .74); g = R @ giro(-22 * 1, 18 * s, 0)
    ext = bola(c, (.19, .085, .035), g); hue = bola(c + g @ V(.0, 0, .045), (.155, .058, .04), g)
    def po(P, Nn, M, g=g, c=c, s=s, hue=hue):
        d = hue(P); q = (P - c) @ g; dentro = suave(.012, .0, d) * (q[:, 2] > -.02); M.color += (hex3('ecd6b4') - M.color) * dentro[:, None]; M.peina = np.repeat((g @ V(s, -.1, 0))[None], len(P), 0)
    anade(f'oreja{i}', [Trozo(ext, '5a3028', f'oreja{i}', LANA, .02, .03), Trozo(cono((.2 * s, 1.66, .76), c - g @ V(.09 * s, 0, 0), .05, .05), '7a4028', f'oreja{i}', LANA, .025, .05)], .007, 1500, vacia=[(hue, .015)], pinta=po)
    parp = bola(ojoB(s), RB + .0065); cor = V(*S[f'parpado{i}'])
    anade(f'párpado{i}', [Trozo(parp, '6a3a30', f'parpado{i}', FIELTRO, 0, .01)], .006, 700, vacia=[(lambda P: P[:, 1] - 1.6, .006)])      # media esfera; baja girando
    anade(f'ceja{i}', [Trozo(bola((.145 * s, 1.718, .968), (.05, .012, .014), giro(0, 27 * s, -4 * s)), 'e2c9a2', f'ceja{i}', LANA, .015, .01)], .006, 400)
    anade(f'ojo{i}', [Trozo(bola(ojoB(s), RB), 'ffffff', 'cabeza', OJO, 0, .01)], .008, 900, pinta=lambda P, Nn, M, s=s: setattr(M, 'q', (P - ojoB(s)) / RB * .5))

# ---------- arreos ----------
COPOS = []
def mantaSDF(P): return np.maximum(np.abs(torsoSDF(P) - .034) - .009, -enManta(P))
def pintaManta(P, Nn, M):      # u: metros de lado a lado siguiendo la curva; v: a lo largo
    y, x, z = P[:, 1], P[:, 0], P[:, 2]; a = np.arctan2(x, y - .8); r = .57; M.q = np.stack([a * r, z + .2, 0 * x], 1); M.W[:] = 0
    M.W[:, N.index('cuerpo')] = 1
def ataManta(P, W, h): W[:] = 0; ataTorso(P, W, h)
anade('manta', [Trozo(torsoSDF, '2f4f7a', 'cuerpo', MANTA, 0, .02)] , .0095, 5000, campo=mantaSDF, limites=((-.62, .8, -.62), (.62, 1.56, .22)), pinta=pintaManta, ata=ataManta) if False else None
def pega(P, d=.03):      # lleva un punto a esa distancia de la piel
    for _ in range(8):
        e = .004; g = np.stack([torsoSDF(P + V(*(e * (j == i) for j in range(3)))) - torsoSDF(P - V(*(e * (j == i) for j in range(3)))) for i in range(3)], 1); P = P - norma(g) * (torsoSDF(P) - d)[:, None]
    return P, norma(g)
def lamina(nombre, us, vs, punto, color, mat, grueso, hueso='cuerpo', q=None, d=.034, torso=True):      # tela con grosor puesta sobre el cuerpo
    U, W_ = np.meshgrid(us, vs, indexing='ij'); P, Nn = pega(punto(U.ravel(), W_.ravel()), d); nu, nv = U.shape; M = Malla(); M.nombre = nombre
    bo = np.minimum.reduce([U - us[0], us[-1] - U, W_ - vs[0], vs[-1] - W_]).ravel(); g = grueso * np.sqrt(np.clip(bo / .012, 0, 1))
    M.p = np.concatenate([P + Nn * g[:, None], P - Nn * .02]).astype(np.float32); M.n = np.concatenate([Nn, Nn]).astype(np.float32); i = (np.arange(nu - 1)[:, None] * nv + np.arange(nv - 1)[None]).ravel()
    t = np.concatenate([np.stack([i, i + nv, i + nv + 1], 1), np.stack([i, i + nv + 1, i + 1], 1)]); a, b, c = M.p[t[:, 0]], M.p[t[:, 1]], M.p[t[:, 2]]
    if np.mean(np.sum(np.cross(b - a, c - a) * M.n[t[:, 0]], 1)) < 0: t = t[:, ::-1]
    borde_ = np.concatenate([np.arange(nv), np.arange(nv) + (nu - 1) * nv, np.arange(nu) * nv, np.arange(nu) * nv + nv - 1]); k = nu * nv
    lado = [];
    for l in np.split(borde_, [nv, 2 * nv, 2 * nv + nu]): lado += [np.stack([l[:-1], l[1:], l[1:] + k], 1), np.stack([l[:-1], l[1:] + k, l[:-1] + k], 1)]
    M.t = np.concatenate([t, *lado]).astype(np.uint32); m = 2 * k; M.color = np.tile(hex3(color), (m, 1)); M.largo = np.zeros(m, np.float32); M.mat = np.full(m, mat); M.W = np.zeros((m, len(N)), np.float32)
    if torso: ataTorso(M.p, M.W, N)
    else: M.W[:, N.index(hueso)] = 1
    M.q = np.tile(np.stack([U.ravel(), W_.ravel(), 0 * U.ravel()], 1) if q is None else q(U.ravel(), W_.ravel()), (2, 1)).astype(np.float32); M.peina = np.tile(V(0, -1, 0), (m, 1)); M.ao = np.ones(m, np.float32); ms.append(M); print(f'{nombre:10s} {m:6d} vértices {len(M.t):6d} triángulos'); return P, Nn
AN = 1.12      # ángulo hasta donde baja la manta por cada lado
arcoP = lambda a, z: np.stack([np.sin(a) * .7, .82 + np.cos(a) * .72, z], 1).astype(np.float32)
largoA = .60
P0, N0 = lamina('manta', np.linspace(-AN, AN, 73), np.linspace(-.56, .16, 25), arcoP, '2f4f7a', MANTA, .014, q=lambda a, z: np.stack([a * largoA, z + .2, 0 * a], 1))
fle = []
for lado_ in (-1, 1):
    zz = np.linspace(-.54, .14, 17); P, Nn = pega(arcoP(np.full(17, lado_ * (AN - .01)), zz), .045); B, _ = pega(arcoP(np.full(17, lado_ * (AN + .125)), zz), .06)
    for j in range(17): c = 'e9dfc8' if j % 2 else '34507a'; fle += [Trozo(cono(P[j], B[j], .009, .015), c, 'cuerpo', PUNTO, 0, .002, eje=(P[j], B[j])), Trozo(bola(P[j] + (B[j] - P[j]) * .25, .0125), c, 'cuerpo', PUNTO, 0, .004)]
for lado_ in (0, 1): anade(f'flecos{lado_}', fle[lado_ * 34:lado_ * 34 + 34], .0058, 2600, ata=lambda P, W, h: ataTorso(P, W, h))
lamina('cincha', np.linspace(-np.pi * .985, np.pi * .985, 97), np.linspace(-.015, .062, 5), lambda a, z: np.stack([np.sin(a) * .75, .9 + np.cos(a) * .75, z], 1).astype(np.float32), CUERO, CORREA, .010, d=.05, q=lambda a, z: np.stack([a * .55, z, 0 * z], 1))
hb = []
for s in (-1, 1):
    for a0 in (.98, 1.42):
        P, Nn = pega(arcoP(np.array([s * a0]), np.array([.023])), .066); P1, _ = pega(arcoP(np.array([s * (a0 + .05)]), np.array([.023])), .066); n_, t_ = Nn[0], norma(P1 - P)[0]; x_ = np.cross(t_, n_); R = np.stack([x_, t_, n_], 1).astype(np.float32)
        hb += [Trozo(cono(P[0] + R @ V(*a), P[0] + R @ V(*b), .0075), 'c79a45', 'cuerpo', METAL, 0, .004) for a, b in (((-.052, -.036, 0), (.052, -.036, 0)), ((-.052, .036, 0), (.052, .036, 0)), ((-.052, -.036, 0), (-.052, .036, 0)), ((.052, -.036, 0), (.052, .036, 0)), ((0, -.036, 0), (0, .036, .006)))]
for i in range(4): anade(f'hebilla{i}', hb[i * 5:i * 5 + 5], .0045, 500, ata=lambda P, W, h: ataTorso(P, W, h))
def huecoSilla(P): return torsoSDF(P) - .052
silla = [Trozo(bola((0, 1.46, -.2), (.17, .045, .23)), CUERO, 'silla', CORREA, 0, .05), Trozo(cono((-.1, 1.5, -.42), (.1, 1.5, -.42), .035), CUERO, 'silla', CORREA, 0, .06), Trozo(cono((0, 1.44, .06), (0, 1.56, .1), .032, .024), CUERO, 'silla', CORREA, 0, .05), Trozo(cono((-.085, 1.585, .115), (.085, 1.585, .115), .019), '8a5a30', 'silla', CORREA, 0, .02)]
anade('silla', silla, .009, 2400, limites=((-.24, 1.36, -.5), (.24, 1.64, .18)))

# ================= Ana =================
tor = [Trozo(bola((0, 1.575, -.2), (.128, .085, .115)), OLIVA, 'cadera', LONA, 0, .03), Trozo(cono((0, 1.655, -.2), (0, 1.80, -.18), .122, .098), MOSTAZA, 'torso', PUNTO, .008, .02, eje=((0, 1.6, -.2), (0, 1.8, -.18))), Trozo(cono((-.07, 1.835, -.17), (.07, 1.835, -.17), .058), MOSTAZA, 'torso', PUNTO, .008, .05, eje=((0, 1.6, -.2), (0, 1.8, -.18)))]
anade('torso', tor, .008, 3000)
for i, s in lados:
    h, c, m = V(.115 * s, 1.83, -.16), V(.215 * s, 1.68, -.03), V(.075 * s, 1.615, .105)
    anade(f'brazo{i}', [Trozo(cono(h, c, .056, .05), MOSTAZA, f'brazo{i}', PUNTO, .008, .02, eje=(h, c)), Trozo(cono(c, c + (m - c) * .72, .05, .043), MOSTAZA, f'mano{i}', PUNTO, .008, .03, eje=(c, m)), Trozo(cono(c + (m - c) * .72, c + (m - c) * .8, .047), 'b9841f', f'mano{i}', PUNTO, .006, .008, eje=(c, m)), Trozo(bola(m, (.03, .031, .034)), PIEL, f'mano{i}', CARNE, 0, .012),
        *[Trozo(cono(m + V((-.018 + .0125 * j) * 1, .016, .016), m + V((-.018 + .0125 * j) * 1, -.018, .03), .0085), PIEL, f'mano{i}', CARNE, 0, .003) for j in range(4)], Trozo(cono(m + V(-.026 * s, .014, -.008), m + V(-.034 * s, -.012, .022), .009), PIEL, f'mano{i}', CARNE, 0, .006)], .0052, 2600, blando=.02)
    r, t = V(.34 * s, 1.49, .02), V(.5 * s, 1.215, .04)
    anade(f'pierna{i}', [Trozo(cono((.075 * s, 1.555, -.17), r, .092, .074), OLIVA, f'pierna{i}', LONA, 0, .02, eje=((.075 * s, 1.555, -.17), r)), Trozo(cono(r, r + (t - r) * .72, .073, .06), OLIVA, f'pie{i}', LONA, 0, .04, eje=(r, t)), Trozo(cono(r + (t - r) * .72, t, .05, .047), 'cfc6b4', f'pie{i}', PUNTO, .006, .008, eje=(r, t)), Trozo(cono(r + (t - r) * .74, r + (t - r) * .78, .057), 'cfc6b4', f'pie{i}', PUNTO, .008, .008, eje=(r, t))], .0068, 2200, blando=.025, arruga=lambda P: .0022 * np.sin(P[:, 1] * 95 + P[:, 0] * 60) * suave(1.3, 1.34, P[:, 1]))
    b = V(.515 * s, 1.165, .045); g = giro(0, 0, 16 * s)
    bot = [Trozo(cono(b + g @ V(0, .06, -.012), b + g @ V(0, -.03, -.01), .055, .052), CUERO, f'pie{i}', CORREA, 0, .02), Trozo(bola(b + g @ V(0, -.05, .055), (.053, .045, .088), g), CUERO, f'pie{i}', CORREA, 0, .03), Trozo(aro(b + g @ V(0, .068, -.012), .05, .012, g @ giro(90)), '8a5a34', f'pie{i}', CORREA, 0, .008), Trozo(caja(b + g @ V(0, -.092, .03), (.05, .014, .112), .013, g), '2e211b', f'pie{i}', FIELTRO, 0, .006), *[Trozo(cono(b + g @ V(-.026, .035 - .026 * j, .043 + .017 * j), b + g @ V(.026, .035 - .026 * j, .043 + .017 * j), .0045), 'd8c39a', f'pie{i}', PUNTO, 0, .003) for j in range(4)]]
    anade(f'bota{i}', bot, .0052, 2200)

ojoA = lambda s: V(.062 * s, 2.115, .012)
RO = .0345
car = [Trozo(bola((0, 2.115, -.1), (.148, .152, .142)), PIEL, 'testa', CARNE, 0, .03), Trozo(bola((0, 2.045, -.055), (.112, .085, .098)), PIEL, 'testa', CARNE, 0, .06), Trozo(bola((0, 1.985, -.015), (.045, .032, .04)), PIEL, 'testa', CARNE, 0, .05), *[Trozo(bola((.07 * s, 2.05, .0), (.045, .04, .038)), PIEL, 'testa', CARNE, 0, .035) for _, s in lados], Trozo(bola((0, 2.077, .056), (.0155, .0135, .017)), PIEL, 'testa', CARNE, 0, .016), Trozo(cono((0, 2.08, .05), (0, 2.12, .034), .009, .007), PIEL, 'testa', CARNE, 0, .02), Trozo(cono((0, 1.97, -.12), (0, 1.86, -.16), .05, .055), PIEL, 'torso', CARNE, 0, .03),
       *[Trozo(bola((.15 * s, 2.09, -.1), (.016, .034, .024)), PIEL, 'testa', CARNE, 0, .008) for _, s in lados]]
def bocaA(P):
    Q = P - V(0, 2.028, .052); Q[:, 1] -= 5.2 * P[:, 0] ** 2; return np.maximum(bola((0, 0, 0), (.041, .027, .04))(Q), Q[:, 1] - .004)
def pintaCara(P, Nn, M):
    x, y, z = P.T; ax = np.abs(x); c = M.color; q = np.stack([ax, y, z], 1); col = np.exp(-((np.linalg.norm((q - V(.082, 2.056, .02)) / V(1.2, 1, 1), axis=1) / .03) ** 2)) * .55; c += (hex3('e8705c') - c) * col[:, None]
    na = np.exp(-((np.linalg.norm(P - V(0, 2.077, .07), axis=1) / .014) ** 2)) * .3; c += (hex3('e8705c') - c) * na[:, None]
    b = bocaA(P); den = b < .0025; M.mat[den] = BOCA; c[den] = hex3('7a2024'); lab = (~den) & (b < .0085); c[lab] = c[lab] * .45 + hex3('cf6a5c') * .55
    d = np.min([np.linalg.norm(P - ojoA(s), axis=1) for _, s in lados], 0); o = suave(.0415, .0365, d); c += (hex3('9a5a44') - c) * (o * .7)[:, None]
def ataCara(P, W, h):
    w = suave(.036, .004, np.abs(bocaA(P))) * suave(-.02, .02, P[:, 2]); W *= (1 - w)[:, None]; W[:, h.index('labios')] += w
anade('cara', car, .0042, 9000, vacia=[(bocaA, .004), *[(bola(ojoA(s), RO + .0008), .005) for _, s in lados]], pinta=pintaCara, ata=ataCara)
anade('dientes', [Trozo(bola((0, 2.036, .036), (.031, .009, .02)), 'fbf6ec', 'labios', BOCA, 0, .01)], .0035, 300, vacia=[(lambda P: P[:, 1] - 2.040, .002)])
anade('lenguaAna', [Trozo(bola((0, 2.012, .03), (.022, .009, .022)), 'e07a74', 'labios', BOCA, 0, .01)], .0035, 260)
for i, s in lados:
    anade(f'ojoAna{i}', [Trozo(bola(ojoA(s), RO), 'ffffff', 'testa', OJO, 0, .01)], .004, 700, pinta=lambda P, Nn, M, s=s: setattr(M, 'q', (P - ojoA(s)) / RO * .5))
    pes = [Trozo(bola(ojoA(s), RO + .0032), 'eab08c', f'palpebra{i}', CARNE, 0, .01)]
    anade(f'palpebra{i}', pes, .0032, 700, vacia=[(lambda P: P[:, 1] - 2.115, .002)], pinta=lambda P, Nn, M: M.color.__setitem__(slice(None), M.color + (hex3('3a2018') - M.color) * suave(2.1185, 2.1165, P[:, 1])[:, None]))
    anade(f'pestaña{i}', [Trozo(cono(ojoA(s) + V(.012 * k_ * s + .0, .0035 + .0, .0365 - .0052 * k_ ** 2 * .9), ojoA(s) + V((.012 * k_ + .009 * (k_ + .6)) * s, .010 + .002 * k_, .046 - .008 * k_ ** 2 * .9), .0024, .0009), '2a1712', f'palpebra{i}', FIELTRO, 0, .002) for k_ in (-1.6, -.8, 0, .8, 1.6, 2.2)], .0016, 420)
    anade(f'arco{i}', [Trozo(cono((.035 * s, 2.171, .043), (.064 * s, 2.179, .033), .0055, .0065), '4a2818', f'arco{i}', CABELLO, 0, .004), Trozo(cono((.064 * s, 2.179, .033), (.094 * s, 2.169, .013), .0065, .003), '4a2818', f'arco{i}', CABELLO, 0, .004)], .0035, 300)

# pelo: casco, flequillo, mechones y trenza
r = np.random.default_rng(7)
casco = bola((0, 2.135, -.115), (.168, .166, .162))
def quitaCara(P): return np.maximum(bola((0, 2.06, .07), (.125, .135, .16))(P), -9)
pel = [Trozo(casco, PELO, 'testa', CABELLO, .02, .012), Trozo(bola((-.05, 2.03, -.2), (.12, .1, .085)), PELO, 'testa', CABELLO, .02, .05)]
for a in np.linspace(-1.25, 1.25, 11):      # mechones del flequillo, desde la raya hacia los lados
    s = 1 if a > -.25 else -1; z0 = V(.03, 2.292, -.06); x1 = np.sin(a) * .165; y1 = 2.215 - .1 * abs(a) ** 1.7; z1 = -.1 + np.cos(a) * .165
    m = V(x1 * .62, 2.272 - .02 * abs(a), z1 * .75 + .0); pel += [Trozo(cono(z0, m, .022, .024), PELO if len(pel) % 2 else '7a5238', 'testa', CABELLO, .02, .008), Trozo(cono(m, V(x1, y1, z1), .024, .008), PELO if len(pel) % 3 else '7a5238', 'testa', CABELLO, .02, .008)]
for s in (1, -1):      # patillas rizadas
    P = [V(.148 * s + .012 * np.sin(j * 1.9), 2.17 - .036 * j, -.03 - .008 * j + .012 * np.cos(j * 1.9)) for j in range(7)]
    pel += [Trozo(cono(P[j], P[j + 1], .02 - .0022 * j, .018 - .0022 * j), '704a32', 'testa', CABELLO, .02, .008) for j in range(6)]
    P = [V(.13 * s + .016 * np.sin(j * 1.5 + 1), 2.12 - .045 * j, -.16 + .014 * np.cos(j * 1.5)) for j in range(6)]
    pel += [Trozo(cono(P[j], P[j + 1], .032 - .003 * j, .029 - .003 * j), PELO, 'testa', CABELLO, .02, .01) for j in range(5)]
def surcos(P):
    a = np.arctan2(P[:, 0] - .02, P[:, 2] + .11); return .0016 * np.sin(a * 46 + 3 * np.sin(P[:, 1] * 38)) + .0011 * np.sin(a * 97 + P[:, 1] * 30)
def peinaPelo(P, Nn, M):      # cae desde la raya y se abre un poco; la cara queda limpia
    x, y, z = P.T; M.peina = norma(np.stack([x * 3 + .25 * np.sin(y * 45), -np.ones(len(x)), .2 * np.cos(y * 45)], 1)); M.largo *= .45 + .55 * suave(.0, .035, np.abs(z - .03) + suave(2.2, 2.26, y))
anade('pelo', pel, .0056, 8500, vacia=[(quitaCara, .012)], arruga=surcos, pinta=peinaPelo, limites=((-.21, 1.86, -.31), (.21, 2.34, .1)))
T0 = [V(-.11, 2.03, -.225), V(-.15, 1.955, -.235), V(-.178, 1.88, -.235), V(-.19, 1.80, -.23), V(-.195, 1.72, -.222), V(-.198, 1.655, -.215)]
tr = []
def enT(u): i = min(int(u * 5), 4); f = u * 5 - i; return T0[i] * (1 - f) + T0[i + 1] * f
for j in range(13):
    u = j / 12.6; c = enT(u); s = 1 if j % 2 else -1; e = .036 * (1 - .35 * u); tr.append(Trozo(cono(c + V(.016 * s, .018, .004 * s), c + V(-.01 * s, -.02, -.004 * s), e * .78, e * .56), PELO if j % 2 else '7a5238', f'trenza{min(2, int(u * 3))}', CABELLO, .02, .004))
f = enT(1.); tr += [Trozo(aro(f + V(0, .004, 0), .013, .008, giro(90)), 'c03a34', 'trenza2', PUNTO, 0, .003), Trozo(cono(f, f + V(-.004, -.075, .01), .013, .021), PELO, 'trenza2', CABELLO, .02, .004), Trozo(cono(f, f + V(.012, -.066, -.006), .012, .014), '7a5238', 'trenza2', CABELLO, .02, .004)]
anade('trenza', tr, .005, 3600, arruga=lambda P: .0012 * np.sin(P[:, 0] * 420 + P[:, 1] * 260), blando=.03)
buf = [Trozo(aro((0, 1.893, -.14), .078, .03, giro(82)), 'd8a01c', 'torso', PUNTO, .01, .01), Trozo(aro((.004, 1.922, -.135), .07, .025, giro(98, 0, 8)), 'e0ab2c', 'torso', PUNTO, .01, .008), Trozo(bola((.03, 1.88, -.035), (.03, .026, .024)), 'd8a01c', 'torso', PUNTO, .01, .01), Trozo(cono((.035, 1.87, -.03), (.06, 1.76, -.045), .024, .03), 'd8a01c', 'torso', PUNTO, .01, .008)]
anade('bufanda', buf, .006, 2600, arruga=lambda P: .002 * np.sin(np.arctan2(P[:, 0], P[:, 2] + .14) * 14 + P[:, 1] * 70))
moc = [Trozo(caja((0, 1.77, -.375), (.128, .15, .078), .05), VERDE, 'mochila', LONA, 0, .015), Trozo(caja((0, 1.9, -.385), (.137, .035, .09), .032), '4e552e', 'mochila', LONA, 0, .006), Trozo(caja((0, 1.72, -.468), (.09, .075, .035), .028), VERDE, 'mochila', LONA, 0, .006), Trozo(caja((0, 1.775, -.478), (.095, .024, .034), .02), '4e552e', 'mochila', LONA, 0, .004), *[Trozo(caja((.142 * s, 1.72, -.375), (.03, .075, .05), .025), VERDE, 'mochila', LONA, 0, .006) for _, s in lados], *[Trozo(cono((.06 * s, 1.915, -.48), (.06 * s, 1.80, -.462), .0085), CUERO, 'mochila', CORREA, 0, .003) for _, s in lados]]
anade('mochila', moc, .0072, 4200, arruga=lambda P: .0016 * np.sin(P[:, 1] * 60 + np.sin(P[:, 0] * 40) * 2))
rol = [Trozo(cono((-.15, 1.985, -.39), (.15, 1.985, -.39), .052), '55652f', 'mochila', LONA, 0, .01), *[Trozo(aro((.075 * s, 1.985, -.39), .054, .008, giro(0, 90)), CUERO, 'mochila', CORREA, 0, .003) for s in (1, -1)]]
def espiral(P): q = P - V(0, 1.985, -.39); a = np.arctan2(q[:, 1], q[:, 2]); rr = np.hypot(q[:, 1], q[:, 2]); return .003 * np.sin(rr * 420 + a) * suave(.17, .19, np.abs(P[:, 0]))
anade('esterilla', rol, .0062, 1800, arruga=espiral)
anade('taza', [Trozo(cono((.185, 1.70, -.40), (.185, 1.755, -.40), .032), 'c9ccd0', 'mochila', METAL, 0, .004), Trozo(aro((.222, 1.728, -.40), .02, .005), 'c9ccd0', 'mochila', METAL, 0, .004)], .0055, 700, vacia=[(lambda P: 1.70 - 0 - P[:, 1] + -.012, .004), (cono((.185, 1.72, -.40), (.185, 1.85, -.40), .028), .003)])
tir = [q for _, s in lados for q in [Trozo(cono(V(.082 * s, 1.9, -.19), V(.088 * s, 1.865, -.095), .012), CUERO, 'torso', CORREA, 0, .006), Trozo(cono(V(.088 * s, 1.865, -.095), V(.098 * s, 1.74, -.085), .012), CUERO, 'torso', CORREA, 0, .006), Trozo(cono(V(.098 * s, 1.74, -.085), V(.13 * s, 1.67, -.2), .011), CUERO, 'torso', CORREA, 0, .006), Trozo(cono(V(.082 * s, 1.9, -.19), V(.08 * s, 1.87, -.3), .012), CUERO, 'torso', CORREA, 0, .006)]]
anade('tirantes', tir, .006, 1500)
gal = [Trozo(cono((0, -.0055, 0), (0, .0055, 0), .035), 'c98a48', 'raiz', GALLETA, 0, .004)]
def galF(P): rr = np.hypot(P[:, 0], P[:, 2]) - .042; d = np.stack([rr, np.abs(P[:, 1]) - .007], 1); return np.minimum(d.max(1), 0) + np.linalg.norm(np.maximum(d, 0), axis=1) - .006 + .0012 * np.sin(P[:, 0] * 160) * np.sin(P[:, 2] * 140 + 1)
chips = [(r.uniform(-.034, .034), r.uniform(-.034, .034)) for _ in range(9)]
def pintaG(P, Nn, M):
    for x, z in chips: c = np.hypot(P[:, 0] - x, P[:, 2] - z) < .0085; M.color[c] = hex3('3a2014')
gM = anade('galleta', gal, .0042, 900, campo=galF, limites=((-.06, -.02, -.06), (.06, .02, .06)), pinta=pintaG)

# ================= sombra propia y empaquetado =================
t0 = time.time()
from scipy.spatial import cKDTree
def todo(P):      # distancia aproximada a lo más cercano, por puntos con su normal
    d, i = arbol.query(P, workers=-1); return np.where(np.sum((P - Q[i]) * NQ[i], 1) < -.004, -d, d).astype(np.float32)
den = [M for M in ms if M is not gM]; Q = np.concatenate([M.p for M in den]); NQ = np.concatenate([M.n for M in den]); arbol = cKDTree(Q)
oclusion(den, todo, alc=.3); print(f'oclusión {time.time() - t0:.1f} s')

def cubo(a): return np.clip(np.round(a * 127), -127, 127).astype(np.int8)
def orden(M):      # en qué momento se vuelve de cubos cada punto: Brinco de la cabeza a la cola, y Ana empezando por el brazo
    if M is gM: return np.ones(len(M.p))
    b = M.W.argmax(1); ana = b >= N.index('cadera'); br = np.clip((1.3 - M.p[:, 2]) / 2.5, 0, .97); dedo = np.linalg.norm(M.p - V(-.075, 1.615, .105), axis=1); return np.where(ana, np.clip(.38 + dedo * .62, 0, .97), br)
def paquete():
    G = {'lana': [M for M in ms if M.largo.max() > .012 and M is not gM], 'resto': [M for M in ms if M.largo.max() <= .012 and M is not gM], 'galleta': [gM]}
    vs, ix, grupos, nv = [], [], {}, 0; dt = np.dtype([('p', '<f4', 3), ('q', '<i2', 4), ('n', 'i1', 4), ('t', 'i1', 4), ('c', 'u1', 4), ('m', 'u1', 4), ('b', 'u1', 4), ('w', 'u1', 4)])
    n_i = 0
    for g, l in G.items():
        ini = n_i
        for M in l:
            a = np.zeros(len(M.p), dt); a['p'] = M.p; a['q'][:, :3] = np.clip((M.q - (V(0, 1.1, 0) if M.q[:, 1].max() > 1.9 else 0)) / 2 * 32767, -32767, 32767); a['n'][:, :3] = cubo(M.n); a['n'][:, 3] = np.clip(M.largo / .1 * 127, 0, 127); a['t'][:, :3] = cubo(norma(M.peina))
            
            if 'ojo' in M.nombre: q = M.q * 2; M.color[:] = np.where((np.hypot(q[:, 0], q[:, 1]) < .75)[:, None] & (q[:, 2] > 0)[:, None], hex3('4a2210'), hex3('f4efe6'))
            a['c'][:, :3] = np.clip(M.color * 255, 0, 255); a['c'][:, 3] = np.clip(M.ao * 255, 0, 255); a['m'][:, 0] = M.mat; a['m'][:, 1] = np.clip(orden(M) * 255, 0, 255); a['m'][:, 2] = {'ojo0': 0, 'ojo1': 1, 'ojoAna0': 2, 'ojoAna1': 3}.get(M.nombre, 0); o = np.argsort(-M.W, 1)[:, :4]; w = np.take_along_axis(M.W, o, 1); w /= w.sum(1, keepdims=True); wi = np.round(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); a['b'] = o; a['w'] = wi
            vs.append(a); ix.append(M.t + nv); nv += len(a); n_i += M.t.size
        grupos[g] = [ini, n_i - ini]
    v = np.concatenate(vs).tobytes(); i = np.concatenate(ix).astype('<u4').tobytes(); cab = json.dumps({'nv': nv, 'ni': n_i, 'grupos': grupos, 'huesos': [[n, N.index(p) if p else -1, [round(float(x), 4) for x in c]] for n, p, c in H]}).encode(); cab += b' ' * (-len(cab) % 4)
    os.makedirs('../assets', exist_ok=True); open('../assets/brinco.pack', 'wb').write(np.array([len(cab)], '<u4').tobytes() + cab + v + i); print(f'{nv} vértices, {n_i // 3} triángulos, {(len(v) + len(i)) / 1e6:.2f} MB', grupos)
paquete()
np.savez('/tmp/w/malla.npz', p=np.concatenate([M.p for M in den]), n=np.concatenate([M.n for M in den]), c=np.concatenate([M.color * M.ao[:, None] for M in den]), l=np.concatenate([M.largo for M in den]), t=np.concatenate([M.t + o for M, o in zip(den, np.cumsum([0] + [len(M.p) for M in den[:-1]]))]))
