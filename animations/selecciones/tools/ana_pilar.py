#!/usr/bin/env python3
"""Basílica del Pilar para ana/pilar.js: planta calcada de la ortofoto PNOA de 25 cm (CC BY 4.0 scne.es). ~/venv/bin/python animations/selecciones/tools/ana_pilar.py → assets/ana-pilar.pack
Metros, Y arriba, origen en el centro de la basílica; x = eje largo hacia la Seo, z = hacia la plaza (el Ebro queda en -z). Alturas estimadas (torres de unos 95 m).
color = (tipo: 0 ladrillo, .15 piedra, .3 teja, .45 azulejo, .6 pizarra, .75 cobre, 1 hueco; tono; arista; oclusión). En el azulejo, uv = (gajos, altura 0..1)."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack
from ana_piedra import *  # noqa: F403
from ana_piedra import C, I, K, N, P, R, U, UP
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ana-pilar.pack')
LAD, PIE, TEJ, AZU, PIZ, COB = 0, .15, .3, .45, .6, .75
# ── de la foto (10 cm por píxel) a metros: el eje largo une las torres del río ──
NO, NE, SO, SE = [np.array(p, float) for p in ((520, 210), (1585, 790), (235, 735), (1307, 1310))]; CEN = (NO + NE + SO + SE) / 4; ex = (NE - NO) + (SE - SO); ex /= np.hypot(*ex); ez = np.array([-ex[1], ex[0]])
def f(px, py): d = (np.array([px, py], float) - CEN) * .1; return np.array([d @ ex, d @ ez])
def rev(c, perfil, tipo, seg=24, tono=.5, liso=False, sx=1., sz=1., fase=0., azul=False):       # sólido de revolución; liso = normales suaves alrededor
    pf = np.array(perfil, float); a = np.linspace(0, 2 * np.pi, seg + 1) + fase; h0, h1 = pf[:, 1].min(), pf[:, 1].max()
    for (r0, y0), (r1, y1) in zip(pf, pf[1:]):
        s = np.array([y1 - y0, r0 - r1]); s = s / max(np.hypot(*s), 1e-9)
        for i in ([None] if liso else range(seg)):
            aa = a if liso else a[i:i + 2]; am = aa if liso else np.full(2, a[i:i + 2].mean()); A = np.concatenate([aa, aa]); M_ = np.concatenate([am, am]); rr = np.repeat([r0, r1], len(aa)); yy = np.repeat([y0, y1], len(aa)).astype(float)
            n = np.stack([np.sin(M_) * s[0] / sx, np.full(len(A), s[1]), np.cos(M_) * s[0] / sz], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); p = np.stack([c[0] + np.sin(A) * rr * sx, yy, c[1] + np.cos(A) * rr * sz], 1)
            uv = np.stack([(A - fase) / (2 * np.pi) * 8, (yy - h0) / (h1 - h0)], 1) if azul else np.stack([A * max(pf[:, 0]) * K, -yy * K - (rr * K if abs(y1 - y0) < .2 else 0)], 1); malla(p, n, uv, np.tile([tipo, tono, 0, 1.], (len(p), 1)), len(aa) - 1, 1)
def arco(r, h, y, n=9, g=1.): t = np.linspace(0, np.pi / 2, n); return [(r * np.cos(v) ** g, y + h * np.sin(v)) for v in t]
def caja(c, L, H, T, y, tipo=0, giro=False, tono=None, paso=2.): bloque(c, (0, 1) if giro else (1, 0), L, H, T, y, base=True, tipo=tipo, tono=tono, paso=paso)
def marco4(c, w, y, h, sale, tipo=PIE): caja(c, w + 2 * sale, h, w + 2 * sale, y, tipo, tono=.6)
def bola(c, y, r, tipo=PIE): rev(c, [(r * .45, y), (r * .45, y + r * .6), (r, y + r * 1.4), (r * .75, y + r * 2.2), (.02, y + r * 3.4)], tipo, 8, liso=True)
OCT = np.pi / 8
# ── torres ──
def torre(c):
    w = 12.2; caja(c, w + 1, 3, w + 1, -1, PIE); caja(c, w, 26, w, 2); marco4(c, w, 25.4, .5, .5); marco4(c, w, 25.9, .7, 1.); caja(c, w - .8, 20.4, w - .8, 26.6); marco4(c, w - .8, 44.6, .5, .5); marco4(c, w - .8, 46., .5, .6); marco4(c, w - .8, 46.5, .7, 1.15); marco4(c, w - .8, 27.4, .3, .3)
    for s in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        s = np.array(s, float); t = np.array([s[1], -s[0]]); g = abs(s[0]) > .5
        for k in (-1, 1):
            for off in (5.35, 3.4): caja(c + s * (w / 2 + .12) + t * k * off, 1.25, 22.6, .5, 2.4, LAD, g); caja(c + s * (w / 2 + .15) + t * k * off, 1.5, .6, .6, 24.8, PIE, g)
            for off in (5., 3.2): caja(c + s * (w / 2 - .28) + t * k * off, 1.1, 16.6, .5, 27.8, LAD, g); caja(c + s * (w / 2 - .25) + t * k * off, 1.4, .8, .7, 43.8, PIE, g)
            caja(c + s * (w / 2 - .25) + t * k * 1.75, .5, 9.2, .5, 30, PIE, g)
        for y, a, h in ((7, 1.1, 1.9), (13, 1.1, 1.9), (19, 1.1, 1.9)): hueco(c + s * w / 2, s, y, a, h)
        hueco(c + s * (w / 2 - .4), s, 30, 2.3, 9.6, arco=True); caja(c + s * (w / 2 - .1), 4.6, .5, .8, 40.8, PIE, g); caja(c + s * (w / 2 - .1), 3.2, .5, .7, 41.5, PIE, g)
        # peineta con óculo y balaustrada sobre la cornisa
        q = c + s * (w / 2 - .1); caja(q, 4.4, 2.2, .6, 47.2, PIE, g); caja(q, 2.6, 1.5, .6, 49.4, PIE, g); hueco(q + s * .3, s, 47.7, 1.7, 2.4, arco=True, marco=False); caja(q, w + .6, .9, .4, 47.2, PIE, g)
    for a in (-1, 1):
        for b in (-1, 1): e = c + np.array([a, b]) * (w / 2 + .1); caja(e, 1.2, 2., 1.2, 47.2, PIE); bola(e, 49.2, .55); [bola(e - np.array(v), 48.1, .32) for v in ((a * 2.2, 0), (0, b * 2.2))]
    r = 5.35; rev(c, [(r + .4, 47.1), (r + .4, 50.2), (r, 50.4), (r, 51.4)], LAD, 8, fase=OCT); rev(c, [(r - 2.2, 51), (r - 2.2, 67)], 1, 8, fase=OCT)
    for i in range(8):                                                      # cuerpo de campanas: ocho machones y arcos abiertos
        a = OCT + i * np.pi / 4; e = np.array([np.sin(a), np.cos(a)]); bloque(c + e * (r - .7), (np.cos(a), -np.sin(a)), 1.9, 15.8, 1.6, 51.2, base=True, tono=.55); bloque(c + e * (r - .1), (np.cos(a), -np.sin(a)), .8, 14.6, .7, 51.2, base=True, tipo=PIE); bloque(c + e * (r - .05), (np.cos(a), -np.sin(a)), 1.3, .8, .9, 65.6, base=True, tipo=PIE)
        m = i * np.pi / 4; e = np.array([np.sin(m), np.cos(m)]); d = (np.cos(m), -np.sin(m)); bloque(c + e * (r * .924 - .5), d, 3., 2.6, 1., 64.4, base=True); [bloque(c + e * (r * .924 - .5) + np.array(d) * k * .95, d, .5, 1., 1., 63.5, base=True) for k in (-1, 1)]; bloque(c + e * (r * .924 - .5), d, 2.6, 1., .5, 51.2, base=True, tipo=PIE)
    rev(c, [(r - .1, 66.6), (r + .5, 67.2), (r + .8, 67.9), (r + .8, 68.3), (r - .1, 68.5), (r - .1, 71.8), (r + .35, 72.2), (r + .35, 72.6), (r - .8, 72.8)], PIE, 8, fase=OCT)
    # chapitel de cobre
    rev(c, [(4.9, 72.5), (4.75, 73.6), (3.7, 75.2), (2.75, 77.4), (2.3, 79.6), (2.15, 80.6), (2.45, 80.8), (2.45, 81.2), (1.2, 81.3)], COB, 16, liso=True); rev(c, [(1.05, 81), (1.05, 84.6)], 1, 8)
    for i in range(8): a = i * np.pi / 4; e = np.array([np.sin(a), np.cos(a)]); bloque(c + e * 1.75, (np.cos(a), -np.sin(a)), .5, 3.5, .4, 81.1, base=True, tipo=COB); b = c + e * 4.6; rev(b, [(.55, 72.6), (.42, 74.2), (.62, 75.), (.3, 75.8), (.36, 76.2), (.02, 76.9)], COB, 6, liso=True)
    rev(c, [(2.05, 84.5), (2.2, 84.9), (2.05, 85.2), (1.95, 86.2), (1.35, 87.4), (.5, 88.1), (.24, 88.8), (.05, 95.), (.0, 95.1)], COB, 14, liso=True); rev(c, [(.02, 92.2), (.3, 92.5), (.02, 92.8)], PIE, 8, liso=True); caja(c, .1, 2., .1, 94.8, COB); caja(c, 1.1, .1, .1, 96., COB)
T4 = [f(*p) for p in (NO, NE, SO, SE)]; X, Z = np.mean([abs(t[0]) for t in T4]), np.mean([abs(t[1]) for t in T4])
for a in (-1, 1):
    for b in (-1, 1): torre(np.array([a * X, b * Z]))
# ── cuerpo: capillas perimetrales, muro alto y cubierta ──
fz, fx, uz, ux = Z + 3.6, X + 3.2, Z - 7.6, X - 7.; HC, HN = 17.4, 26.
def largo(z, s, x0, x1):                                                    # fachada larga entre torres
    n = np.array([0, s]); L = x1 - x0; caja(((x0 + x1) / 2, z - s * .5), L, HC + 1, 1., -1); caja(((x0 + x1) / 2, z + s * .15), L, 2.2, .7, -1, PIE); caja(((x0 + x1) / 2, z + s * .25), L, .45, 1.3, HC - 1.5, PIE); caja(((x0 + x1) / 2, z + s * .4), L, .6, 1.9, HC - .1, PIE); caja(((x0 + x1) / 2, z), L, .2, .45, HC + .5, PIE); caja(((x0 + x1) / 2, z), L, .25, .5, HC + 1.6, PIE)
    m = 18; xs = np.linspace(x0, x1, m + 1)
    for i, x in enumerate(xs):
        caja((x, z + s * .2), 1.25, HC - 3.4, .7, 1.2); caja((x, z + s * .25), 1.6, .9, .9, HC - 2.4, PIE); caja((x, z), .75, 1.5, .7, HC + .5, PIE); bola((x, z), HC + 2., .42) if i % 2 == 0 else rev((x, z), [(.5, HC + 2), (.42, HC + 3.4), (.2, HC + 3.9), (.3, HC + 4.3), (.02, HC + 4.7)], PIE, 8, liso=True)
        if i < m:
            c = (x + L / m / 2, z); hueco(c, n, 3.4, 1.05, 1.5); hueco(c, n, 9.4, 1.5, 3.2, arco=True)
            for k in np.linspace(.18, .82, 8): caja((x + L / m * k, z), .2, 1.1, .2, HC + .55, PIE, paso=9)
def corto(x, s):                                                            # testeros
    n = np.array([s, 0]); L = 2 * Z - 10; caja((x - s * .5, 0), L, HC + 1, 1., -1, giro=True); caja((x + s * .25, 0), L, .45, 1.3, HC - 1.5, PIE, True); caja((x + s * .4, 0), L, .6, 1.9, HC - .1, PIE, True); caja((x, 0), L, 1.3, .4, HC + .5, PIE, True); caja((x + s * .15, 0), L, 2.2, .7, -1, PIE, True); zs = np.linspace(-L / 2, L / 2, 9)
    for i, z in enumerate(zs): caja((x + s * .2, z), 1.25, HC - 3.4, .7, 1.2, giro=True); caja((x + s * .25, z), 1.6, .9, .9, HC - 2.4, PIE, True); bola((x, z), HC + 1.8, .4); (hueco((x, z + L / 16), n, 3.4, 1.05, 1.5), hueco((x, z + L / 16), n, 9.4, 1.5, 3.2, arco=True)) if i < 8 else None
largo(fz, 1, -X + 6, X - 6); largo(-fz, -1, -X + 6, X - 6); corto(fx, 1); corto(-fx, -1)
def tejas(p, y): p = np.array(p, float); cara3([(q[0], y[i], q[1]) for i, q in enumerate(p)], TEJ, .5)
for s in (-1, 1): tejas([(-X, s * (fz - .9)), (X, s * (fz - .9)), (X, s * uz), (-X, s * uz)], (HC, HC, HC + 3.2, HC + 3.2)); tejas([(s * (fx - .9), -Z), (s * (fx - .9), Z), (s * ux, Z), (s * ux, -Z)], (HC, HC, HC + 3.2, HC + 3.2))
for s in (-1, 1):
    caja((0, s * (uz - .5)), 2 * ux, HN - HC, 1., HC); caja((0, s * (uz + .2)), 2 * ux + .8, .7, 1.4, HN - .1, PIE); caja((s * (ux - .5), 0), 2 * uz, HN - HC, 1., HC, giro=True); caja((s * (ux + .2), 0), 2 * uz + .8, .7, 1.4, HN - .1, PIE, True)
    for x in np.linspace(-ux + 8, ux - 8, 8): a = np.linspace(0, 2 * np.pi, 17)[:-1]; o = sum(len(q) for q in P); z = s * (uz + .05); c0 = np.array([x, HC + 5.6, z]); p = c0 + np.stack([np.cos(a) * 1.5, np.sin(a) * 1.5, 0 * a], 1); P.append(p); N.append(np.tile([0, 0, float(s)], (16, 1))); U.append(p[:, :2] * K); C.append(np.tile([1, .5, 0, 1.], (16, 1))); I.append(np.array([[o, o + i, o + i + 1] for i in range(1, 15)])); [dovela(c0 + np.array([np.cos(v), np.sin(v), 0]) * 1.7, np.array([-np.sin(v), np.cos(v), 0]), np.array([0, 0, float(s)]), .7, .38, .2) for v in a]
g = np.linspace(-1, 1, 41); gz = np.linspace(-1, 1, 25); A, B = np.meshgrid(g * (ux + .3), gz * (uz + .3)); yy = HN + .5 + 2.6 * (1 - np.abs(B) / (uz + .3)); malla(np.stack([A.ravel(), yy.ravel(), B.ravel()], 1), np.stack([0 * A.ravel(), np.ones(A.size) * .99, np.sign(B.ravel()) * .1], 1), np.stack([A.ravel() * K, B.ravel() * K], 1), np.tile([TEJ, .5, 0, 1.], (A.size, 1)), 40, 24)
for s, xs in ((-1, (672, 795, 930, 1108, 1240, 1378)), (1, (365, 508, 655, 830, 965, 1100))):          # arbotantes dobles entre capillas y linternas
    for px in xs:
        py = {672: 345, 795: 405, 930: 485, 1108: 585, 1240: 655, 1378: 735, 365: 865, 508: 945, 655: 1020, 830: 1085, 965: 1170, 1100: 1255}[px]; x = f(px, py)[0]
        for k in (-1.1, 1.1): caja((x + k, s * (fz + uz) / 2), fz - uz - 1, 5.2, 1., HC, giro=True); caja((x + k, s * (fz + uz) / 2), fz - uz - .8, .3, 1.3, HC + 5.2, PIE, True); bola((x + k, s * (fz - 1.2)), HC + 5.5, .4)
for p in ((437, 350), (722, 380), (855, 450), (1172, 625), (1310, 700), (450, 893), (586, 965), (898, 1135), (1037, 1205), (1490, 922)):
    c = f(*p); rev(c, [(1.9, HC + .5), (1.9, HC + 3), (2.1, HC + 3.1)], LAD, 8); rev(c, [(1.45, HC + 3), (1.45, HC + 5.6)], 1, 8); [rev(c + 1.6 * np.array([np.sin(a), np.cos(a)]), [(.22, HC + 3), (.22, HC + 5.6)], PIE, 6) for a in np.arange(8) * np.pi / 4]; rev(c, [(2.1, HC + 5.5), (2.1, HC + 5.8), (1.5, HC + 6.7), (.3, HC + 7.6), (.1, HC + 9)], COB, 12, liso=True)
# ── cúpulas ──
def linterna(c, y, k, sx=1., sz=1.):
    rev(c, [(2.1 * k, y - .5), (2.1 * k, y + .9), (1.8 * k, y + 1.)], PIE, 8, fase=OCT); rev(c, [(1.05 * k, y + .9), (1.05 * k, y + 4.8 * k)], 1, 8)
    for i in range(8): a = OCT + i * np.pi / 4; e = np.array([np.sin(a), np.cos(a)]); bloque(c + e * 1.5 * k, (np.cos(a), -np.sin(a)), .55 * k, 4 * k, .5 * k, y + .9, base=True, tipo=PIE)
    h = y + .9 + 4 * k; rev(c, [(1.7 * k, h - .1), (2.15 * k, h + .3), (2.15 * k, h + .6)], PIE, 8, fase=OCT); rev(c, [(2. * k, h + .5), (1.95 * k, h + 1.1 * k), (1.3 * k, h + 2. * k), (.6 * k, h + 2.5 * k), (.55 * k, h + 3.1 * k), (1. * k, h + 3.7 * k), (.8 * k, h + 4.4 * k), (.25 * k, h + 5. * k), (.1, h + 7.4 * k)], PIZ, 12, liso=True); caja(c, .1, 1.6, .1, h + 7.2 * k, PIZ); caja(c, .9, .1, .1, h + 8.2 * k, PIZ); return h + 8.8 * k
def cupula(c, r, sx, sz, h):
    c = np.array(c); y = HN + 1; rev(c, [(r + .15, y - 1), (r + .15, y + 4.4)], LAD, 8, sx=sx, sz=sz, fase=OCT); rev(c, [(r + .2, y + 4.2), (r + .75, y + 4.6), (r + .75, y + 5.1), (r - .1, y + 5.3)], PIE, 8, sx=sx, sz=sz, fase=OCT); rev(c, [(r + .5, y), (r + .5, y + 1.6)], PIE, 8, sx=sx, sz=sz, fase=OCT)
    for i in range(8): a = i * np.pi / 4; e = np.array([np.sin(a) * sx, np.cos(a) * sz]); nn = np.array([np.sin(a) / sx, np.cos(a) / sz]); hueco(c + e * (r + .15) * .924, nn, y + 1.9, 1.3, 2.1, arco=True)
    pf = arco(r, h, y + 5.2, 10, .92)[:-1]; pf = [p for p in pf if p[0] > 1.7]; rev(c, pf, AZU, 8, sx=sx, sz=sz, fase=OCT, azul=True); linterna(c, pf[-1][1] - .2, 1. if r < 8 else 1.2)
for p in ((545, 395), (812, 540), (1130, 715), (1397, 865), (375, 715), (645, 860), (957, 1035), (1232, 1180)): cupula(f(*p), 7.3, 1., 1., 7.2)
for p in ((600, 620), (1185, 945)): cupula(f(*p), 8.6, .94, 1.17, 8.8)
c = f(898, 780); r = 11.2; y = HN + 1; rev(c, [(r + 1.6, y - 1), (r + 1.6, y + 3), (r + .9, y + 3.4)], LAD, 16); rev(c, [(r, y + 3), (r, y + 12.2)], LAD, 16); rev(c, [(r + .2, y + 11.8), (r + 1.1, y + 12.4), (r + 1.1, y + 13), (r + .3, y + 13.2)], PIE, 32, liso=True); rev(c, [(r + 1.2, y + 3.2), (r + 1.2, y + 3.9)], PIE, 16)
for i in range(16):
    a = i * np.pi / 8 + np.pi / 16; e = np.array([np.sin(a), np.cos(a)]); hueco(c + e * r * .982, e, y + 4.8, 1.9, 5.4, arco=True); a = i * np.pi / 8; e = np.array([np.sin(a), np.cos(a)]); [bloque(c + e * (r + .35) + np.array([e[1], -e[0]]) * k, (e[1], -e[0]), .7, 8.2, .8, y + 3.6, base=True, tipo=PIE) for k in (-.55, .55)]
pf = arco(r + .1, 13.2, y + 13.1, 14, .95); pf = [p for p in pf if p[0] > 2.7]; rev(c, pf, PIZ, 48, liso=True)
for i in range(16):
    a = i * np.pi / 8; e = np.array([np.sin(a), 0, np.cos(a)])
    for (r0, y0), (r1, y1) in zip(pf, pf[1:]): p0, p1 = np.array([c[0], y0, c[1]]) + e * r0, np.array([c[0], y1, c[1]]) + e * r1; t = p1 - p0; nn = np.cross(np.array([e[2], 0, -e[0]]), t); nn = nn if nn @ e > 0 else -nn; dovela((p0 + p1) / 2, t, nn / np.linalg.norm(nn), np.linalg.norm(t) + .1, .42, .22); C[-5][:, 0] = C[-4][:, 0] = C[-3][:, 0] = C[-2][:, 0] = C[-1][:, 0] = PIZ
linterna(c, pf[-1][1] - .2, 1.75)
# ── portada de la plaza ──
caja((0, fz + .5), 15, HC + 3.4, 1.8, -1, PIE); caja((0, fz + .5), 9, 3., 1.6, HC + 2.4, PIE); hueco((0, fz + 1.4), (0, 1), 4, 5, 9.5, arco=True); [caja((k, fz + 1.6), 1., HC - 2, 1., 0, PIE) for k in (-6.4, -4.2, 4.2, 6.4)]

s_ = 220.; PP, NN, UU, CC, II = hornea(np.array([[-s_, 0, -s_], [s_, 0, -s_], [s_, 0, s_], [-s_, 0, s_]], float), [(0, 1, 2), (0, 2, 3)], M=20, largo=16.)
write_pack(OUT, {'pilar': dict(position=PP, normal=NN, uv=UU, color=np.round(np.clip(CC, 0, 1) * 255), index=II)}, extras=dict(torres=[[float(v) for v in t] for t in T4])); print(len(PP), 'vértices', len(II), 'triángulos', os.path.getsize(OUT) // 1024, 'KB', 'media planta', X, Z)
