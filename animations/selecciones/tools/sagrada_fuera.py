#!/usr/bin/env python3
"""Sagrada Família por fuera → assets/sagrada-fuera.pack (la monta sagrada/fuera.js).
pip install numpy trimesh embreex triangle scikit-image fast-simplification · python3 animations/selecciones/tools/sagrada_fuera.py [salida]
Plantas de las torres: OpenStreetMap (ODbL) vía Overture. Alturas: 172,5 m la cruz (designboom, 10-6-2026); el resto, a ojo sobre fotos de 2026, que solo se han mirado.
La fachada de la Gloria no existe aún: es una licencia, con sus tres puertas, el hueco del balón en (0, 24, 50.2) y las cuatro torres que faltan en muñones."""
import os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sagrada_piezas as S
from sagrada_piezas import *
from pack import write_pack
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/sagrada-fuera.pack')
t0 = time.time(); dice = lambda *a: print(f'{time.time() - t0:5.0f}s', *a, flush=True)
lin = lambda pf: (lambda y: np.interp(y, [p[0] for p in pf], [p[1] for p in pf])); pol = lambda a: np.array([np.sin(a), 0, np.cos(a)])
APOSTOLES = [(33.7, 14.9, 98, 1), (33.6, 7.5, 107, 1), (33.4, -7.8, 107, 1), (33.8, -15.3, 98, 1), (-36.3, 14.2, 107, 0), (-36.4, 7., 112, 0), (-37., -7.1, 112, 0), (-37.1, -14.2, 107, 0)]
EVANGELISTAS = [(10.9, 10.9), (10.9, -10.9), (-10.9, 10.9), (-10.9, -10.9)]; MARIA = (0, -23.6)

# ── fuste con aristas en sierra y huecos triangulares (Jesús, María, evangelistas) ──
def fuste(pf, lados, y0, y1, paso, tono, resalte=.35, arista=.5, giro=0., trio=True):
    r = lin(pf); m = max(1, int(round((y1 - y0) / paso))); ys = np.linspace(y0, y1, m + 1)
    for k in range(lados):
        a, b = giro + k * 2 * np.pi / lados, giro + (k + 1) * 2 * np.pi / lados; A, B, n = pol(a), pol(b), pol((a + b) / 2); w1 = 2 * np.sin(np.pi / lados)
        for j in range(m):
            ya, yb = ys[j], ys[j + 1]; w = w1 * r((ya + yb) / 2); h = yb - ya
            def F(u, v, d, ya=ya, h=h, w=w): q = r(v) + resalte * (1 - (v - ya) / h); return np.multiply.outer(q * (1 - u / w), A) + np.multiply.outer(q * u / w, B) + np.multiply.outer(v, UP) - np.multiply.outer(np.broadcast_to(d, np.shape(u)), n)
            tr = lambda x, s, an=.15, lo=.12, hi=.9: np.array([[x - w * an / 2, ya + h * lo], [x + w * an / 2, ya + h * lo], [x + .04, ya + h * hi], [x - .04, ya + h * hi]]) if s > 0 else np.array([[x - .04, ya + h * lo], [x + .04, ya + h * lo], [x + w * an / 2, ya + h * hi], [x - w * an / 2, ya + h * hi]])
            hs = ([tr(w * .27, 1), tr(w * .5, -1), tr(w * .73, 1)] if trio else [tr(w * .5, 1 if j % 2 else -1, .3)]) if w > 1.1 else []
            muro(F, [[0, ya], [w, ya], [w, yb], [0, yb]], hs, .45, NUEVA, tono + R.uniform(-.06, .06), 6., vidrio=OSCURO)
            ra, rb = r(ya), r(ya) + resalte; q = np.stack([A * ra + UP * ya, B * ra + UP * ya, B * rb + UP * ya, A * rb + UP * ya]); mete(q, -UP, [[0, 1, 2], [0, 2, 3]], NUEVA, tono)
            barra([A * (r(ya) + resalte + arista * .55) + UP * (ya - h * .06), A * (r(yb) + arista * .12) + UP * (yb + h * .02)], [(arista * .62, arista * .62), (arista * .5, arista * .5)], NUEVA, .12, 4, plana=True, ref=[0, 1., .01], filo=.4)

pieza('jesus'); PJ = [(58, 16.6), (72, 13.2), (88, 10.8), (105, 9.3), (123, 7.3), (137, 5.1), (150, 3.1), (155.6, 2.3)]
fuste(PJ, 12, 56, 141.5, 4.0, .55, .4, .62); fuste(PJ, 12, 141.5, 154.8, 2.2, .75, .25, .36, trio=False)
for k in range(12):                                                         # palmas y bolas blancas del cuello
    for y in np.arange(142.5, 154.5, 1.25): bola(pol(k * np.pi / 6) * (lin(PJ)(y) + .62) + UP * y, .36, BLANCO, .5, 6, 4)
trompo((0, 0, 0), [(2.9, 154.6), (2.5, 155.6), (1.7, 158.4), (1.35, 161.4)], 8, BLANCO, .4, plana=True, giro=np.pi / 8)
def brazo(o, e, largo):                                                     # brazo de la cruz: se abre hacia la punta, caras de vidrio entre aristas de cerámica
    B = base(e); o = np.asarray(o, float)
    for k in range(4):
        a, b = np.pi / 4 + k * np.pi / 2, np.pi / 4 + (k + 1) * np.pi / 2; E = lambda q, s, r: o + B @ np.array([np.cos(q) * r, s, np.sin(q) * r]); m = (a + b) / 2; A = [E(a, .4, 1.55), E(a, largo * .8, 2.0)]; C = [E(b, .4, 1.55), E(b, largo * .8, 2.0)]; n = B @ np.array([np.cos(m), 0, np.sin(m)])
        L = np.linalg.norm(A[0] - C[0]); mete(np.stack([A[0], C[0], C[1], A[1]]), n, [[0, 1, 2], [0, 2, 3]], BLANCO, .55); w = .72; p = [c + n * .02 for c in (A[0] * w + C[0] * (1 - w), C[0] * w + A[0] * (1 - w), C[1] * w + A[1] * (1 - w), A[1] * w + C[1] * (1 - w))]
        hund = [q - n * .32 for q in p]; mete(np.stack(hund), n, [[0, 1, 2], [0, 2, 3]], ESTRELLA, .2)
        for i in range(4): q = np.stack([p[i], p[(i + 1) % 4], hund[(i + 1) % 4], hund[i]]); mete(q, np.cross(q[1] - q[0], q[3] - q[0]), [[0, 1, 2], [0, 2, 3]], BLANCO, .5)
        barra([E(a, .3, 1.6), E(a, largo * .8, 2.06)], .2, BLANCO, .7, 4, plana=True); P = E(0, largo, 0); q = np.stack([A[1], C[1], P + (C[1] - P) * .28, P + (A[1] - P) * .28]); mete(q, B[:, 1] + n * .8, [[0, 1, 2], [0, 2, 3]], BLANCO, .75); mete(np.stack([P, q[3], q[2]]), B[:, 1], [[0, 1, 2]], VIDRIO, .7)
CRZ = np.array([0, 165.1, 0]); bola(CRZ, 1.9, BLANCO, .5, 8, 6)
for e in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)): brazo(CRZ, e, 6.75)
brazo(CRZ, (0, 1, 0), 7.4); brazo(CRZ, (0, -1, 0), 5.4)

pieza('maria'); PM = [(54, 9.4), (63, 8.9), (90, 6.3), (112, 3.7), (122, 2.)]
fuste(PM, 12, 52, 118, 3.3, .62, .3, .46)
for k in range(12): barra([pol(k * np.pi / 6) * (lin(PM)(114) + .5) + UP * 114, pol(k * np.pi / 6) * 2.9 + UP * 122.5], [.22, .04], BLANCO, .5, 5); bola(pol(k * np.pi / 6) * 2.9 + UP * 122.4, .3, ESTRELLA, .5, 6, 4)
trompo((0, 0, 0), [(2.6, 117), (1.6, 121), (.95, 126), (.7, 131), (.8, 134)], 12, TRENCADIS, .62, plana=True)
ES = np.array([0, 134.6, 0]); gol = (1 + 5 ** .5) / 2; V12 = [np.array(v, float) for a in (-1, 1) for b in (-1, 1) for v in ((0, a, b * gol), (a, b * gol, 0), (b * gol, 0, a))]
for v in V12: v = v / np.linalg.norm(v); trompo(ES, [(.95, .55), (.62, 1.4), (.02, 3.75)], 5, ESTRELLA, .75, plana=True, eje=v)
bola(ES, 1.05, ESTRELLA, .5, 8, 6)

pieza('evangelista'); PE = [(50, 4.9), (62, 4.5), (90, 3.7), (108, 2.6), (120, 1.35)]
fuste(PE, 8, 48, 118.5, 3.1, .6, .24, .4, np.pi / 8); trompo((0, 0, 0), [(1.7, 117.6), (1.2, 120), (1.05, 122), (1.9, 123.6), (2.05, 124.6), (1.2, 125.6)], 8, BLANCO, .5, plana=True, giro=np.pi / 8); [bola(pol(k * np.pi / 4) * 1.95 + UP * 124.1, .34, TRENCADIS, .12, 6, 4) for k in range(8)]
pieza('remates')
for i, (x, z) in enumerate(EVANGELISTAS):                                   # hombre, león, toro y águila, de blanco, con las alas arriba
    o = np.array([x, 125.4, z]); e = np.array([x, 0, z]) / np.hypot(x, z); l = np.cross(UP, e); g = lambda a, b, c: o + e * a + UP * b + l * c
    barra([g(0, 0, 0), g(.1, 1.4, 0), g(.35, 2.9, 0), g(.5, 3.6, 0)], [.95, 1.15, .85, .5], BLANCO, .6, 8); bola(g(.8, 4.2, 0), (.62, .7, .62), BLANCO, .6)
    if i == 1: barra([g(1., 4.2, 0), g(1.7, 4., 0)], [.5, .3], BLANCO, .6, 6); [bola(g(.55, 4.2, 0) + (l * np.cos(q) + UP * np.sin(q)) * .75, .34, BLANCO, .5, 6, 4) for q in np.linspace(0, 6.28, 10)[:-1]]
    if i == 2: [barra([g(.8, 4.6, s * .5), g(.8, 4.9, s * 1.1), g(1., 5.6, s * 1.15)], [.2, .16, .03], BLANCO, .7, 5) for s in (-1, 1)]; barra([g(1., 4.1, 0), g(1.75, 3.7, 0)], [.5, .36], BLANCO, .6, 6)
    if i == 3: barra([g(1.1, 4.3, 0), g(1.7, 4.2, 0), g(1.9, 3.8, 0)], [.3, .16, .03], TRENCADIS, .12, 5)
    for s in (-1, 1):
        for k in range(8): q = k / 7; a0 = g(-.3, 1.6 + q * 1.2, s * .7); a1 = g(-.7 - q * .3, 3.2 + q * 3.2, s * (2.3 - .5 * q)); a2 = g(-.8, 4.2 + q * 5.2, s * (3.4 - 1.5 * q)); barra([a0, a1, a2], [(.24, .1), (.44, .12), (.12, .05)], BLANCO, .45 + .25 * q, 6, ref=e)

# ── torre de apóstol: doce nervios, tornavoces en hélice, letras y pináculo de trencadís ──
def apostol(H):
    k_ = H / 107; r = lin([(0, 4.7), (30, 4.55), (52, 4.1), (70, 3.2), (82, 2.3), (89, 1.65)]); NN = 12; da = 2 * np.pi / NN; Y = lambda y: y * k_
    sup(lambda u, v: (lambda y, a: np.stack([np.sin(a) * (r(y) - .95), Y(y), np.cos(a) * (r(y) - .95)], 1))(v * 86, u * 2 * np.pi), 24, 10, OSCURO)
    trompo((0, 0, 0), [(4.9, -1), (4.75, 29 * k_), (4.95, 29.6 * k_), (4.95, 30.4 * k_), (4.5, 30.8 * k_)], 24, NUEVA, .5)
    for i in range(NN):
        a = i * da; ys = np.concatenate([np.linspace(30, 86, 29), [88.5, 90]]); barra([pol(a) * (r(y) - .25) + UP * Y(y) for y in ys], [(.40 * min(1, r(y) / 3.6) + .06, .5) for y in ys], NUEVA, .5, 4, plana=True, tapas=False, ref=[np.cos(a), 0, -np.sin(a)], filo=.35)
        am = a + da / 2; t, n = np.array([np.cos(am), 0, -np.sin(am)]), pol(am); w = lambda y: 2 * (r(y) - .3) * np.sin(da / 2)
        for ya, yb in ((31, 40), (42, 53)):                                  # ventanas altas
            b = w((ya + yb) / 2); F = plano(n * (r((ya + yb) / 2) - .28) * np.cos(da / 2) - t * b / 2 + UP * 0, t, n); q = .3 if ya == 31 else .12
            muro(F, [[0, Y(ya - 1)], [b, Y(ya - 1)], [b, Y(yb + 1)], [0, Y(yb + 1)]], [arco(b * .62, Y(yb) - Y(ya) - .3, Y(ya), b / 2, 7, 4) if i % 2 or ya > 31 else arco(b * .4, 2.2, Y(ya + 4), b / 2, 7, 4)], .6, NUEVA, .5, 9., vidrio=OSCURO)
        y = 54.4 + (i % 4) * .5
        while y < 87:                                                        # tornavoces: losas inclinadas entre nervios
            q = r(y); b = w(y) * .98; h = 1.02; o = n * (q * np.cos(da / 2)); s = np.stack([o * 0 + n * (q - .08) - t * b / 2 + UP * Y(y), n * (q - .08) + t * b / 2 + UP * Y(y), n * (q - .22) + t * b / 2 + UP * Y(y + h), n * (q - .22) - t * b / 2 + UP * Y(y + h), n * (q - 1.05) + t * b / 2 + UP * Y(y + h + .42), n * (q - 1.05) - t * b / 2 + UP * Y(y + h + .42), n * (q - 1.05) - t * b / 2 + UP * Y(y + .38), n * (q - 1.05) + t * b / 2 + UP * Y(y + .38)])
            to = .5 + R.uniform(-.15, .15); mete(s[[0, 1, 2, 3]], n, [[0, 1, 2], [0, 2, 3]], NUEVA, to, [.2, .2, .7, .7]); mete(s[[3, 2, 4, 5]], UP + n * .4, [[0, 1, 2], [0, 2, 3]], NUEVA, to, [.7, .7, 0, 0]); mete(s[[0, 1, 7, 6]], -UP + n * .2, [[0, 1, 2], [0, 2, 3]], NUEVA, to); y += 2.02 if y < 72 else 1.8
    for y, e in ((30.4, .5), (41, .32), (53.8, .4)): trompo((0, 0, 0), [(r(y) - .4, Y(y) - .5), (r(y) + e, Y(y) - .3), (r(y) + e, Y(y) + .25), (r(y) - .4, Y(y) + .5)], 24, NUEVA, .55)
    # caña con las letras de HOSANNA (tacos blancos) y nudos
    trompo((0, 0, 0), [(1.75, Y(88)), (1.5, Y(89.5)), (1.2, Y(94)), (1.05, Y(96))], 6, NUEVA, .6, plana=True)
    for i in range(6):
        for y in np.arange(88.6, 96, .62): c = pol(i * np.pi / 3) * (np.interp(y, [88, 96], [1.75, 1.1]) + .12) + UP * Y(y); bola(c, .26, BLANCO if i % 2 else NUEVA, .5, 5, 3)
    trompo((0, Y(96), 0), [(1.0, 0), (1.25, .9), (.7, 1.8)], 6, TRENCADIS, .0, plana=True); trompo((0, Y(96), 0), [(.72, 1.7), (1.12, 2.5), (.6, 3.4)], 6, BLANCO, .6, plana=True, giro=.5)
    trompo((0, Y(99.3), 0), [(.7, 0), (1.15, .5), (1.2, 1.3), (.8, 2.)], 10, TRENCADIS, .14); [bola(np.array([0, Y(99.3) + .9, 0]) + pol(q) * 1.18, .2, OSCURO, .5, 6, 4) for q in np.arange(4) * np.pi / 2]; trompo((0, Y(101.2), 0), [(.72, 0), (.95, .8), (.55, 1.7), (.5, 2.2)], 6, TRENCADIS, .16, plana=True)
    c = np.array([0, H - 1.9, 0]); trompo(c, [(1.55, -.42), (1.72, 0), (1.55, .42)], 16, TRENCADIS, .02, eje=(0, 0, 1)); mete(np.stack([c + [np.cos(q) * 1.56, np.sin(q) * 1.56, s * .43] for s in (1,) for q in np.arange(16) * np.pi / 8]), [0, 0, 1], [[0, k, k + 1] for k in range(1, 15)], TRENCADIS, .04); mete(np.stack([c + [np.cos(q) * 1.56, np.sin(q) * 1.56, -.43] for q in np.arange(16) * np.pi / 8]), [0, 0, -1], [[0, k, k + 1] for k in range(1, 15)], TRENCADIS, .04)
    for q in np.arange(4) * np.pi / 2: d = np.array([np.cos(q), np.sin(q), 0]); [caja(c + d * .72 + np.array([0, 0, s * .46]), (.42, .42, .16) if abs(d[1]) > 2 else (1.3 if abs(d[0]) > .5 else .3, 1.3 if abs(d[1]) > .5 else .3, .16), TRENCADIS, .14) for s in (-1, 1)]
    for i in range(16): q = i * np.pi / 8; bola(c + np.array([np.cos(q), np.sin(q), 0]) * 1.92, .27, BLANCO, .7, 6, 4)
pieza('apostol'); apostol(107)

# ── cuerpo: naves, crucero y ábside ──
pieza('cuerpo')
def figura(c, h, n, tono=.6, tipo=NUEVA):                                    # estatua sencilla: túnica, brazos y cabeza
    c, n = np.asarray(c, float), np.asarray(n, float); t = np.cross(UP, n); trompo(c, [(.30 * h / 2, 0), (.22 * h / 2, h * .3), (.25 * h / 2, h * .62), (.27 * h / 2, h * .76), (.09 * h / 2, h * .85)], 7, tipo, tono); bola(c + UP * h * .92 + n * .02 * h, h * .075, tipo, tono, 6, 4)
    for s in (-1, 1): barra([c + UP * h * .74 + t * s * h * .12, c + UP * h * .55 + t * s * h * .17 + n * h * .06, c + UP * h * .6 + t * s * h * .03 + n * h * .17], [h * .045, h * .042, h * .03], tipo, tono, 5)
def aguja(c, y0, h, tono=.2, r=1.1, tipo=VIEJA):                              # pináculo de piedra con hojas trepando
    c = np.array([c[0], y0, c[1]], float); trompo(c, [(r, 0), (r * .95, h * .3), (r * 1.15, h * .32), (r * .75, h * .36), (r * .5, h * .7), (r * .62, h * .72), (r * .3, h * .76), (r * .12, h)], 6, tipo, tono, plana=True)
    for i in range(6):
        for k in np.linspace(.38, .95, 6): bola(c + pol(i * np.pi / 3) * r * np.interp(k, [.36, .7, .72, 1], [.85, .6, .42, .16]) + UP * h * k, r * .16, tipo, tono, 5, 3)
FR = [(.08, 0), (.80, 0), (.14, 2), (.02, 0), (.30, 1), (.90, 2), (.12, 1), (.05, 2)]; nf = [0]
def remata(c, r): t, cl = FR[nf[0] % len(FR)]; nf[0] += 1; fruta(c, r, t, cl)
def bahia(o, du, n, w, tono=.55, ty=VIDRIO, tv=.3, baja=True, y0=0.):          # un tramo de fachada lateral: ventanal, galería y gablete
    o, du, n = map(lambda a: np.asarray(a, float), (o, du, n)); F = plano(o, du, n); m = w / 2; k = w / 7.5; V = tv
    A = arco(5.5 * k, 17.6, 4.2, m, 13); tp = VIEJA if tono < .4 else NUEVA
    muro(F, [[0, y0], [w, y0], [w, 23], [0, 23]], [A] + [ovalo(m + q * k, 21.9, .27, n=6) for q in (-3.1, 3.1)], .75, tp, tono, 3., vidrio=None or OSCURO, tv=.5)
    hs = rosa(m, 15.8, 2.02 * k) + [ovalo(m + q * 1.45 * k, 11.7, .62 * k, n=8) for q in (-1, 0, 1)] + [ovalo(m + q * k, 12.9, .28 * k, n=6) for q in (-1.95, -.72, .72, 1.95)] + [arco(.66 * k, 4.6 - abs(q) * .25, 5.3, m + q * .98 * k, 5, 4) for q in (-2, -1, 0, 1, 2)]
    muro(F, A * [.999, 1], hs, .28, NUEVA, .62, 3., d0=.6, vidrio=ty, tv=V)
    barra([F(np.array([p[0]]), np.array([p[1]]), -.12)[0] for p in A], .24, NUEVA, .65, 5, ref=n, tapas=False)                     # moldura del arco
    caja(o + du * m + UP * 23.2 + n * .1, (w, .5, .9), NUEVA, .65, np.stack([du, UP, n], 1), .5)
    muro(F, [[0, 23.4], [w, 23.4], [w, 29.6], [0, 29.6]], [arco(.72 * k, 3.9, 24.3, m + q * 1.36 * k, 6, 4) for q in (-2, -1, 1, 2)], .55, NUEVA, .7, 3., d0=.25, vidrio=ty, tv=V, derrame=.8); figura(o + du * m + n * .35 + UP * 24, 3.4, n)
    for q in (-2.05, -.72, .72, 2.05): barra([F(np.array([m + q * k]), np.array([y]), .15 - e)[0] for y, e in ((23.5, .5), (26, .15), (28.6, .5), (30, .8))], [.3, .16, .26, .42], NUEVA, .72, 5, ref=n)
    caja(o + du * m + UP * 29.9 + n * .25, (w, .5, 1.1), NUEVA, .7, np.stack([du, UP, n], 1), .5)
    Gp = np.array([[0, 30.1], [w, 30.1], [m + .5, 44], [m - .5, 44]]); f = np.array([[m - .5 * k, 38.6], [m + .5 * k, 38.6], [m + .04, 42.4], [m - .04, 42.4]])
    muro(F, Gp, [ovalo(m, 34., .92 * k, 1.75, 12)] + [ovalo(m + q * k, y, .36 * k, n=7) for q, y in ((-2.1, 32), (2.1, 32), (-1.35, 36.8), (1.35, 36.8))] + [f], .5, NUEVA, .68, 2.2, vidrio=ty, tv=V, canto=.9)
    for s in (0, 1): a = o + du * (w * s) + UP * 30 + n * .1; b = o + du * (m + (s - .5) * .7) + UP * 44.4 + n * .1; barra([a, b], [(.42, .62), (.34, .5)], NUEVA, .75, 4, plana=True, ref=n, filo=.6); [bola(a + (b - a) * q + n * .25 + du * (s - .5) * .5, .3, NUEVA, .7, 5, 3) for q in np.linspace(.12, .9, 7)]
    remata(o + du * m + UP * 45.4 + n * .1, .95)
def contrafuerte(p, n, tono=.6): p, n = np.asarray(p, float), np.asarray(n, float); barra([p + n * .35, p + n * .3 + UP * 11, p + n * .1 + UP * 11.4, p + UP * 23], [.62, .55, .42, .42], NUEVA, tono, 8); barra([p + UP * 23, p + UP * 29.4, p + n * .3 + UP * 30.6], [.36, .36, .7], NUEVA, tono, 8); figura(p + n * .45 + UP * 30.4, 3, n, .55)
def alta(o, du, n, w, y0=30., ty=VIDRIO, tv=.3, cima=62.):                    # claristorio y gablete alto, con el fruto grande
    o, du, n = map(lambda a: np.asarray(a, float), (o, du, n)); F = plano(o, du, n); m = w / 2; k = w / 7.5; y = y0
    muro(F, [[0, y], [w, y], [w, 47.5], [0, 47.5]], [ovalo(m, 42, 1.0 * k, 2.0, 12)] + [ovalo(m + q * k, 37.6, .5 * k, n=8) for q in (-1.7, 1.7)] + [ovalo(m + q * k, 34.6, .42 * k, 1., 8) for q in (-1.4, 0, 1.4)], .5, NUEVA, .7, 2.6, vidrio=ty, tv=tv)
    for i, q in enumerate(np.linspace(-1.15, 1.15, 9)): L = 3.6 + .9 * np.cos(q); a = o + du * (m + np.sin(q) * 1.7 * k) + UP * (42 + np.cos(q) * 2.1) + n * .15; b = o + du * (m + np.sin(q) * L * .72 * k) + UP * (42 + np.cos(q) * L * 1.15) + n * .3; barra([a, (a + b) / 2 + n * .25, b], [.22, .4, .3], NUEVA, .78, 6); bola(b, .32, NUEVA, .8, 6, 4)
    C = o + du * m + UP * cima; ve = [o + du * .1 + UP * 42.5, o + du * (w - .1) + UP * 42.5]
    for v in ve: barra([v + n * .3, C + n * .1], [(.62, .85), (.42, .6)], NUEVA, .85, 4, plana=True, ref=n, filo=.5); barra([v + n * .3, C - n * 5 - UP * 2.4], [(.5, .7), (.4, .5)], NUEVA, .8, 4, plana=True, ref=n)
    muro(F, [[w * .13, 47.2], [w * .87, 47.2], [m + .1, cima - 1.2], [m - .1, cima - 1.2]], [np.array([[m - 1. * k, 49], [m + 1. * k, 49], [m + .05, 55], [m - .05, 55]])], .5, NUEVA, .7, 3., d0=.5, vidrio=ty, tv=tv); remata(C + UP * 1.1, 1.25)
ZB = [13.4 + 7.6 * i for i in range(4)]; WB = 7.6; XN, XA = 22.5, 12.2
for s in (-1, 1):
    n = np.array([s, 0, 0.]); du = np.array([0, 0, -s * 1.]); tv = .25 if s > 0 else .85
    for z in ZB:
        o = np.array([s * XN, 0, z + (WB if s > 0 else 0)]); bahia(o, du, n, WB, .5, tv=tv); alta(np.array([s * XA, 0, o[2]]), du, n, WB, tv=tv)
    for z in ZB + [ZB[-1] + WB]: contrafuerte((s * XN, 0, z), n)
    for z in ZB: mete([[s * XN, 31, z], [s * XN, 31, z + WB], [s * XA, 35, z + WB], [s * XA, 35, z]], [s * .3, 1, 0], [[0, 1, 2], [0, 2, 3]], NUEVA, .4)
    sup(lambda u, v: np.stack([s * (12.4 - 11.2 * np.clip(v, 0, 1) ** .8), 46.5 + 9.5 * np.clip(v, 0, 1) ** 1.5 + .5 * np.sin(u * 8 * np.pi) ** 2 * (1 - v), 12 + 35 * u], 1), 40, 6, NUEVA, .5)
    # brazos del crucero
    for z, dz in ((14.2, 1), (-14.2, -1)):
        for x in (17.4, 24.6): du2 = np.array([dz * 1., 0, 0]); bahia((s * x if s * dz > 0 else s * (x + 7.2), 0, z), du2, (0, 0, dz), 7.2, .45, tv=tv)
        sup(lambda u, v: np.stack([s * (15 + 19 * u), 40 + 14 * v, z * (1 - v)], 1), 12, 5, NUEVA, .5)
    mete([[s * 32.6, 28, -14.2], [s * 32.6, 28, 14.2], [s * 32.6, 40, 14.2], [s * 32.6, 53.5, 0], [s * 32.6, 40, -14.2]], n, [[0, 1, 2], [0, 2, 3], [0, 3, 4]], NUEVA, .45)
for z in np.arange(17, 46, 7.6): trompo((0, 55, z), [(1.8, 0), (1.5, 2), (.9, 4), (1.15, 4.4), (.6, 5.6)], 6, NUEVA, .7, plana=True); remata((0, 61.6, z), .9)
# ábside: siete paños en semicírculo y el presbiterio encima, bajo la torre de María
CZ = -17.; RA, RP = 21.6, 13.
for i in range(7):
    a, b = np.pi / 2 + i * np.pi / 7, np.pi / 2 + (i + 1) * np.pi / 7
    for rr, f in ((RA, 0), (RP, 1)):
        p, q = pol(a) * rr + [0, 0, CZ], pol(b) * rr + [0, 0, CZ]; d = q - p; w = np.linalg.norm(d); d /= w; n = pol((a + b) / 2); tv = .25 + .6 * (i / 6)
        if f: alta(p, d, n, w, tv=tv, cima=59)
        else: bahia(p, d, n, w, .25, tv=tv)
    p, q = pol(a), pol(b); mete([p * RA + [0, 31, CZ], q * RA + [0, 31, CZ], q * RP + [0, 36, CZ], p * RP + [0, 36, CZ]], UP, [[0, 1, 2], [0, 2, 3]], NUEVA, .4); mete([p * RP + [0, 47, CZ], q * RP + [0, 47, CZ], q * 7 + [0, 58, CZ - 4], p * 7 + [0, 58, CZ - 4]], UP + pol((a + b) / 2) * .5, [[0, 1, 2], [0, 2, 3]], NUEVA, .55)
for i in range(8): a = np.pi / 2 + i * np.pi / 7; p = pol(a) * RA + [0, 0, CZ]; contrafuerte(p, pol(a), .4); q = pol(a) * (RA + .9); aguja((q[0], q[2] + CZ), 24, 27, .25, 1.35)
for s in (-1, 1):
    for x, z, y, h in ((17, 15.2, 30, 26), (17, -15.6, 30, 28), (31.8, -18.6, 0, 46), (31.8, 18.6, 0, 46)): aguja((s * x, z), y, h, .3 if z > 0 else .2, 1.3)
trompo((0, 0, 0), [(19.5, 38), (19, 46), (17.6, 56), (16.9, 57)], 12, NUEVA, .55, plana=True)                                       # cimborrio
for x, z in EVANGELISTAS: trompo((x, 0, z), [(6.4, 38), (6., 47), (5.2, 50)], 8, NUEVA, .6, plana=True, giro=np.pi / 8)
trompo((0, 0, MARIA[1]), [(10.5, 44), (9.9, 52), (9.4, 53)], 12, NUEVA, .6, plana=True)
# sacristía de poniente y claustro
trompo((-31.8, 0, -42.5), [(9.4, 0), (9.4, 15), (9.9, 15.4), (9.9, 16), (9.2, 17), (8.6, 24), (7.2, 31), (5, 37), (2.4, 41.4), (1.2, 42.4), (1., 44)], 12, NUEVA, .62, plana=True); remata((-31.8, 45, -42.5), 1.1)
for k in range(12): a = (k + .5) * np.pi / 6; n = pol(a); c = np.array([-31.8, 0, -42.5]) + n * 9.4 * np.cos(np.pi / 12); t = np.cross(UP, n); F = plano(c - t * 2.2, t, n); muro(F, [[0, 0], [4.4, 0], [4.4, 12], [2.4, 18], [2., 18], [0, 12]], [arco(1.7, 6.5, 2, 2.2, 7), ovalo(2.2, 11.2, .8, 1.1, 10)], .5, NUEVA, .6, 3., d0=-.35, vidrio=VIDRIO, tv=.5, canto=.5)
def claustro(a, b, n, tono=.3):
    a, b = np.array([a[0], 0, a[1]], float), np.array([b[0], 0, b[1]], float); L = np.linalg.norm(b - a); d = (b - a) / L; n = np.array([n[0], 0, n[1]], float); m = int(round(L / 6)); w = L / m; F0 = plano(a, d, n)
    for i in range(m):
        F = plano(a + d * w * i, d, n); c = w / 2; hs = [ovalo(c + np.sin(q) * .56, 9.4 + np.cos(q) * .56, .36, n=7) for q in np.arange(3) * 2.094] + [ovalo(c + x + np.sin(q) * .5, 6.6 + np.cos(q) * .5, .33, n=7) for x in (-1.25, 1.25) for q in np.arange(3) * 2.094 + 1.05] + [arco(.8, 3.2, 1.6, c + x, 6, 4) for x in (-1.9, -.65, .65, 1.9)]
        muro(F, [[0, 0], [w, 0], [w, 9], [c + .15, 14], [c - .15, 14], [0, 9]], hs, .45, VIEJA if tono < .5 else NUEVA, tono + R.uniform(-.1, .1), 2.4, vidrio=VIDRIO, tv=.45, canto=.8); [barra([F(np.array([x0]), np.array([8.9]), -.1)[0], F(np.array([c]), np.array([14.2]), -.1)[0]], .24, NUEVA, .6, 4, plana=True, ref=n) for x0 in (0, w)]; bola(a + d * (w * i + c) + UP * 14.7, .42, NUEVA, .6, 6, 4)
        barra([a + d * w * i, a + d * w * i + UP * 11.5], [.5, .4], VIEJA if tono < .5 else NUEVA, tono, 6)
    mete([a + UP * 9 - n * .8, b + UP * 9 - n * .8, b + UP * 11.5 - n * 6, a + UP * 11.5 - n * 6], UP, [[0, 1, 2], [0, 2, 3]], NUEVA, .35)
claustro((43, 38), (43, 20), (1, 0)); claustro((43, -20), (43, -44), (1, 0)); claustro((26, -52), (-20, -52), (0, -1), .55); claustro((-44, -20), (-44, -32), (-1, 0), .6)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sagrada_fachadas.py')).read())

dice('piezas', {k: sum(map(len, m['I'])) if isinstance(m['I'], list) else len(m['I']) for k, m in S.MALLAS.items()})
# ── luz: cada pieza la tapan sus vecinas (las torres repetidas, como cilindros sencillos) ──
def cil(x, z, pf, l=10): pf = np.array(pf, float); a = np.arange(l + 1) / l * 2 * np.pi; q = np.stack([x + np.sin(a)[None] * pf[:, :1], np.repeat(pf[:, 1:], l + 1, 1), z + np.cos(a)[None] * pf[:, :1]], 2).reshape(-1, 3); return q, rejilla(l, len(pf) - 1)
TA = [cil(x, z, [(4.4, 0), (4.4, 30), (3.9, 55), (2, 84), (.5, h)]) for x, z, h, _ in APOSTOLES]; TE = [cil(x, z, [(4.6, 48), (3.7, 90), (1, 122)]) for x, z in EVANGELISTAS]; TJ = [cil(0, 0, [(16, 56), (11, 86), (7, 124), (2, 156)]), cil(0, MARIA[1], [(9, 52), (6, 92), (1, 126)])]
par = lambda n: (junta(n)['P'], junta(n)['I']); cu, gl, na, pa = par('cuerpo'), par('gloria'), par('nacimiento'), par('pasion'); at = lambda n, x, z, sy=1.: (par(n)[0] * [1, sy, 1] + [x, 0, z], par(n)[1])
def hor(n, *t, **k): hornea(n, t, **k); dice('luz', n)
hor('cuerpo', *TA, *TE, *TJ, gl, na, pa); hor('gloria', cu); hor('nacimiento', *TA, cu); hor('pasion', *TA, cu); hor('clave', gl, largo=3., base_=.004)
hor('jesus', *TE, suelo=False); hor('maria', cil(0, 0, [(16, 56), (11, 86), (7, 124)]), suelo=False); hor('evangelista', cil(10.9, 10.9, [(16, 56), (11, 86), (7, 124)]), suelo=False, largo=9.); hor('apostol', suelo=False, largo=7.); hor('remates', suelo=False, largo=5.); hor('andamio', gl, largo=4.); hor('puertas', gl, largo=6.); hor('ferralla', gl, largo=4.)
for g in ('grua', 'pluma'): junta(g)
M = {n: empaqueta(n) for n in S.MALLAS}; write_pack(OUT, M, extras=dict(apostoles=APOSTOLES, evangelistas=EVANGELISTAS, maria=MARIA)); dice(sum(len(m['index']) for m in M.values()), 'triángulos', sum(len(m['position']) for m in M.values()), 'vértices', os.path.getsize(OUT) // 1024, 'KB')
