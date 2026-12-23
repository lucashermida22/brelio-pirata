#!/usr/bin/env python3
"""La Sagrada Família por dentro (sagrada/dentro.js): malla, vidrieras y luz cocida.

  pip install numpy scipy pillow shapely embreex
  python3 animations/selecciones/tools/sagrada_dentro.py [--rayos 512] [--solo-malla]

Escribe en assets/: sagrada-dentro.pack (prototipos y dónde va cada copia), sagrada-vidrio.webp (vidrieras, con la máscara de los huecos
multiplicada) y sagrada-luz.webp (irradiancia de cada vértice de cada copia: arriba la tarde, abajo la feria; raíz cuadrada, 0–1 → 0–LMAX).
Metros, Y arriba, origen en el crucero, +Z hacia la Gloria, +X hacia el Nacimiento. Medidas:
  - columnas: puntas de la estrella N → diámetro interior N·0,175 m, fuste N+N/2+N/4 m y alto total 2N m (blog.sagradafamilia.org, 11-7-2025);
    el doble giro es la intersección de la estrella girada a un lado y al otro, y en cada tramo se dobla el número de aristas con la mitad de giro.
  - columnas cada 7,5 m; bóveda central a 45 m, laterales a 30 m, crucero a 60 m; galerías de los cantores a 15 m.
  - las bóvedas son hiperboloides de una hoja con el hueco en la garganta; la superficie es el máximo de todos y las aristas salen de cortarlos.
Las vidrieras son un dibujo propio, no una copia de las de Vila-Grau.
"""
import argparse, os, sys, time
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import Delaunay, cKDTree
from shapely import Polygon, box, contains_xy, unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack

A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
TAU = 2 * np.pi
MURO, CLAR, Z0, Z1, GLORIA = 22.5, 8.2, -15., 48., 48.        # muro lateral, muro alto de la nave, extremos en z
SOL = np.array([-.951 * np.cos(np.radians(26)), np.sin(np.radians(26)), -.309 * np.cos(np.radians(26))])   # hacia el sol
LMAX = 9.
# tipos de material (color.r = tipo·20)
ARENISCA, GRANITO, BASALTO, PORFIDO, BLANCA, BOVEDA, MURO_, SUELO, MADERA, ORO = range(10)
ALB = np.array([[.46, .38, .28], [.38, .37, .36], [.17, .17, .18], [.33, .20, .175], [.60, .56, .49], [.66, .62, .54], [.55, .49, .40], [.33, .28, .235], [.26, .15, .08], [.7, .5, .2]])

# ---------- mallas ----------
class Malla:
    """Junta trozos. color: tipo, g, b libres para el shader, a = oclusión de detalle."""
    def __init__(s): s.P, s.N, s.U, s.C, s.I, s.n = [], [], [], [], [], 0
    def add(s, P, I, N=None, U=None, tipo=BLANCA, g=.5, b=0.):
        P = np.asarray(P, float).reshape(-1, 3); I = np.asarray(I).reshape(-1, 3); n = len(P)
        if N is None: N = normales(P, I)
        N = np.array(N, float).reshape(-1, 3); N[np.linalg.norm(N, axis=1) < .5] = [0, 1, 0]      # aristas de grosor cero
        c = np.zeros((n, 4)); c[:, 0] = tipo * 20; c[:, 1] = np.clip(np.ravel(g), 0, 1) * 255; c[:, 2] = np.clip(np.ravel(b), 0, 1) * 255; c[:, 3] = 255
        s.P.append(P); s.N.append(N); s.U.append(np.zeros((n, 2)) if U is None else np.asarray(U, float).reshape(-1, 2)); s.C.append(c); s.I.append(I + s.n); s.n += n; return s
    def fin(s):
        return dict(position=np.concatenate(s.P), normal=np.concatenate(s.N), uv=np.concatenate(s.U), color=np.round(np.concatenate(s.C)).astype(np.uint8), index=np.concatenate(s.I))

def normales(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, I[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def rejilla(P, dentro=False, cierra=False):
    """(filas, columnas, 3) → vértices, triángulos y normales; con cierra une la costura."""
    h, w = P.shape[:2]; a = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)[None]).ravel(); I = np.concatenate([np.stack([a, a + 1, a + w], 1), np.stack([a + 1, a + w + 1, a + w], 1)])
    if dentro: I = I[:, ::-1]
    Q = P.reshape(-1, 3); N = normales(Q, I)
    if cierra:
        G = N.reshape(h, w, 3); m = G[:, 0] + G[:, -1]; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9); G[:, 0] = G[:, -1] = m; N = G.reshape(-1, 3)
    return Q, I, N

def estrella(th, N): return .5 + .5 * np.cos(N * th)                      # 1 en la punta, 0 en el seno
def fuste_r(th, y, N, ri, ro):
    """radio del fuste de doble giro: el menor de las ocho estrellas giradas"""
    q = np.pi / N; a1 = np.clip(y / N, 0, 1) * q / 2; a2 = np.clip((y - N) / (N / 2), 0, 1) * q / 4; a3 = np.clip((y - 1.5 * N) / (N / 4), 0, 1) * q / 8; r = np.full(np.broadcast(th, y).shape, 9.)
    for s1 in (-1, 1):
        for s2 in (-1, 1):
            for s3 in (-1, 1): r = np.minimum(r, ri + (ro - ri) * estrella(th + s1 * a1 + s2 * a2 + s3 * a3, N) ** 1.25)
    return r

def fuste(M, N, tipo, q=1):
    ri, H, nu = N * .0875, 1.75 * N, {6: 60, 8: 64, 10: 80, 12: 72}[N]; ro = ri * 1.2; nv = int(H * 1.05)
    b = N * .1; ys = np.concatenate([[0, .0, .1, .16, b - .12, b - .05, b, b], np.linspace(b, b + H, nv)]); ex = np.concatenate([[1.36, 1.36, 1.34, 1.24, 1.19, 1.12, 1.07, 1.], np.ones(nv)])
    th = np.linspace(0, TAU, nu + 1); T, Y = np.meshgrid(th, ys); r = fuste_r(T, np.maximum(Y - b, 0), N, ri, ro) * ex[:, None]
    P = np.stack([np.sin(T) * r, Y, np.cos(T) * r], -1); q_, I, Nn = rejilla(P, cierra=True); g = np.clip((r - ri) / (ro - ri), 0, 1)
    M.add(q_, I, Nn, np.stack([T * ri, Y], -1), tipo, g, (T / TAU)); return b + H

def nudo(M, c, rx, ry, tipo, dirs=(), n=(24, 14), bulto=.22):
    """nudo elíptico: se abomba hacia las ramas que salen de él"""
    th = np.linspace(0, TAU, n[0] + 1); ph = np.linspace(.12, np.pi - .12, n[1] + 1)[::-1]; T, F = np.meshgrid(th, ph); D = np.stack([np.sin(F) * np.sin(T), np.cos(F), np.sin(F) * np.cos(T)], -1); r = np.ones(T.shape)
    for d in dirs: d = np.asarray(d, float); d = d / np.linalg.norm(d); r += bulto * np.exp(-(1 - (D @ d)) * 9)
    r *= 1 + .02 * np.cos(T * 8) * np.sin(F) ** 2; P = D * r[..., None] * [rx, ry, rx] + c; q, I, N = rejilla(P, cierra=True); M.add(q, I, N, np.stack([T * rx, P[..., 1]], -1), tipo, .5, .5)

def rama(M, a, b, ra, rb, tipo, lob=6, nu=18, nv=7, giro=.5, boca=1.):
    a, b = np.asarray(a, float), np.asarray(b, float); t = (b - a) / np.linalg.norm(b - a); x = np.cross([0, 0, 1.] if abs(t[2]) < .9 else [1., 0, 0], t); x /= np.linalg.norm(x); z = np.cross(x, t); L = np.linalg.norm(b - a)
    k = np.linspace(0, 1, nv + 1); th = np.linspace(0, TAU, nu + 1); T, K = np.meshgrid(th, k); g1 = estrella(T + giro * K, lob); g2 = estrella(T - giro * K, lob); g = np.minimum(g1, g2)
    r = (ra + (rb - ra) * K) * (.9 + .16 * g) * (1 + (boca - 1) * np.clip((K - .8) / .2, 0, 1) ** 2 + .16 * np.clip(1 - K * 9, 0, 1) ** 2)
    P = a + (b - a) * K[..., None] + (np.sin(T) * r)[..., None] * x + (np.cos(T) * r)[..., None] * z; q, I, N = rejilla(P, cierra=True)
    if np.sum(N[len(N) // 2] * (q[len(N) // 2] - (a + (b - a) * K.ravel()[len(N) // 2]))) < 0: I = I[:, ::-1]; N = -N
    M.add(q, I, N, np.stack([T * ra, K * L], -1), tipo, g, .5)

# ---------- bóvedas ----------
class Boveda:
    """cupulas: (x, z, Y, r0, pendiente, pliegues, giro); limite(x, z) → dentro"""
    def __init__(s, C, limite): s.C, s.lim = C, limite
    def una(s, c, x, z, th=None):
        dx, dz = x - c[0], z - c[1]; r = np.hypot(dx, dz); t = np.arctan2(dx, dz) if th is None else th; tri = np.abs(((t * c[5] / TAU + c[6]) % 1) * 2 - 1) * 2 - 1
        k = np.maximum(r / c[3] * (1 + .085 * tri * np.clip((r - c[3]) / 1.2, 0, 1)), 1); return c[2] - c[4] * c[3] * np.sqrt(k * k - 1)
    def h(s, x, z): return np.max([s.una(c, np.asarray(x, float), np.asarray(z, float)) for c in s.C], 0)
    def malla(s, M, cerca=9., nr=6, tipo=BOVEDA, den=6):
        cielo = []
        for i, c in enumerate(s.C):
            otros = [d for j, d in enumerate(s.C) if j != i and np.hypot(d[0] - c[0], d[1] - c[1]) < 2 * cerca]; n = c[5] * den; th = np.linspace(0, TAU, n + 1); R = np.linspace(c[3], cerca, 420); T, RR = np.meshgrid(th, R, indexing='ij'); x, z = c[0] + np.sin(T) * RR, c[1] + np.cos(T) * RR
            yo = s.una(c, x, z, T); o = np.max([s.una(d, x, z) for d in otros], 0); mal = (o > yo) | ~s.lim(x, z); mal[:, -1] = True; e = np.argmax(mal, 1); rb = R[e]
            # afina el borde por interpolación donde manda otra cúpula
            j = np.maximum(e - 1, 0); q = np.arange(n + 1); d0 = (yo - o)[q, j]; d1 = (yo - o)[q, e]; ok = (d1 < 0) & (d0 >= 0) & (e > 0); rb = np.where(ok, R[j] + (R[e] - R[j]) * d0 / np.maximum(d0 - d1, 1e-9), rb); rb = np.where(e == 0, c[3] * 1.001, rb * 1.004)
            if np.all(e == 0): continue
            k = np.linspace(0, 1, nr + 1) ** 1.6; rr = c[3] + (rb[None] - c[3]) * k[:, None]; TT = np.broadcast_to(th, rr.shape); x, z = c[0] + np.sin(TT) * rr, c[1] + np.cos(TT) * rr; y = s.una(c, x, z, TT); P = np.stack([x, y, z], -1); q_, I, N = rejilla(P, cierra=True)
            if N[:, 1].mean() > 0: I = I[:, ::-1]; N = -N
            tri = np.abs(((TT * c[5] / TAU + c[6]) % 1) * 2 - 1); M.add(q_, I, N, np.stack([TT * c[5] / TAU + c[6], rr - c[3]], -1), tipo, tri, np.clip((rr - c[3]) / 5, 0, 1))
            # garganta y cristal
            yy = np.array([0, .25, .6, 1.]); g = np.stack([c[0] + np.sin(th)[None] * c[3] * (1 - .12 * yy[:, None]), np.broadcast_to(c[2] + yy[:, None], (4, n + 1)), c[1] + np.cos(th)[None] * c[3] * (1 - .12 * yy[:, None])], -1); q_, I, N = rejilla(g, cierra=True)
            if np.sum(N[0] * (q_[0] - [c[0], c[2], c[1]])) > 0: I = I[:, ::-1]; N = -N
            M.add(q_, I, N, None, tipo, .5, 0); cielo.append((c[0], c[2] + .92, c[1], c[3] * .9))
        return cielo

def faldon(M, pts, alto, tipo=BLANCA, n=(0, 0, 1)):
    """tira vertical desde una línea quebrada (x, y, z) hasta la altura dada, mirando a n"""
    p = np.asarray(pts, float); t = p.copy(); t[:, 1] = alto; P = np.stack([p, (p + t) / 2, t]); q, I, N = rejilla(P)
    if (N @ np.asarray(n, float)).mean() < 0: I = I[:, ::-1]; N = -N
    M.add(q, I, N, np.stack([q[:, 0] + q[:, 2], q[:, 1]], 1), tipo)

# ---------- muros con huecos ----------
def ojival(cx, y0, w, h, n=7):
    r = w * .95; y1 = y0 + h; a = np.linspace(0, np.arccos((r - w / 2) / r), n); yb = y1 - r * np.sin(a[-1]); L = [(cx + w / 2 - r + r * np.cos(t), yb + r * np.sin(t)) for t in a]; R = [(cx - (x - cx), y) for x, y in L[:-1][::-1]]; return np.array([(cx - w / 2, y0), (cx + w / 2, y0)] + L + R)
def elipse(cx, cy, a, b, n=14, rot=0.): t = np.linspace(0, TAU, n, endpoint=False); x, y = a * np.cos(t), b * np.sin(t); c, s = np.cos(rot), np.sin(rot); return np.stack([cx + x * c - y * s, cy + x * s + y * c], 1)
def roseton(cx, cy, R, n):
    """óculo central y pétalos en gota: el borde de fuera es un arco y los lados siguen el radio, con 24 cm de piedra entre dos"""
    L = [elipse(cx, cy, R * .27, R * .27, 16)]; s = np.sin(np.pi / n); r1 = (R - .13 / s * .5) / (1 + s) * 1.02; b = r1 * s - .12; r0 = R * .46; w0 = max(r0 * s - .12, .05)
    for i in range(n):
        a = (i + .5) / n * TAU; t = np.linspace(-np.pi / 2, np.pi / 2, 9); q = np.linspace(np.pi / 2, 1.5 * np.pi, 5)
        p = np.concatenate([np.stack([r1 + b * np.cos(t), b * np.sin(t)], 1), np.stack([r0 + w0 * np.cos(q), w0 * np.sin(q)], 1)]); c, z = np.cos(a), np.sin(a); L.append(np.stack([cx + p[:, 0] * c - p[:, 1] * z, cy + p[:, 0] * z + p[:, 1] * c], 1))
    return L
def lancetas(xs, y0, h, w, traves):
    """lanceta partida por travesaños: paños rectos y arriba el arco"""
    L = []
    for x in xs:
        y = y0
        for t in traves: L.append(np.array([(x - w / 2, y), (x + w / 2, y), (x + w / 2, y + t - .26), (x - w / 2, y + t - .26)])); y += t
        L.append(ojival(x, y, w, y0 + h - y))
    return L
def huecos_nave():
    L = lancetas((-1.86, 0, 1.86), 2.3, 5.9, 1.5, (2.1, 1.9)) + [elipse(-1.4, 9.15, .62, .5), elipse(1.4, 9.15, .62, .5)] + [elipse(0, 8.75, .42, .3)] + roseton(0, 11.35, 1.62, 10) + [elipse(-2.2, 11.9, .34, .55), elipse(2.2, 11.9, .34, .55)]
    return L + lancetas((-1.86, 0, 1.86), 17.4, 5.2, 1.5, (1.9, 1.6)) + [elipse(-1.75, 23.25, .5, .5), elipse(1.75, 23.25, .5, .5), elipse(0, 23.1, .34, .26)] + roseton(0, 25.75, 2.2, 12) + [elipse(-2.55, 27.7, .36, .36), elipse(2.55, 27.7, .36, .36)]
def huecos_alto(): return lancetas((-2.2, 0, 2.2), 32.2, 5.6, 1.6, (2.4,)) + [elipse(-1.1, 38.7, .62, .55), elipse(1.1, 38.7, .62, .55), elipse(0, 40.4, .8, .8), elipse(-2.5, 40.1, .5, .62), elipse(2.5, 40.1, .5, .62)]
PUERTA = (5.2, 6.4)
def huecos_gloria():
    L = [ojival(0, 0, *PUERTA, 9)]
    L += lancetas((-4.0, -1.35, 1.35, 4.0), 13, 11.5, 1.9, (2.6, 2.4, 2.2)) + [elipse(-2.7, 25.7, .9, .8), elipse(2.7, 25.7, .9, .8), elipse(0, 25.4, .8, .62)] + roseton(0, 30.2, 3.5, 14) + [elipse(-4.3, 30.8, .6, .95), elipse(4.3, 30.8, .6, .95), elipse(-2.5, 34.9, .8, .7), elipse(2.5, 34.9, .8, .7), elipse(0, 36.4, 1.1, 1.3)]
    for s in (-1, 1): L += [p + [s * 15, 0] for p in lancetas((-1.86, 0, 1.86), 9., 9, 1.5, (2.2, 2., 1.9)) + roseton(0, 21.6, 2.2, 12)]
    return L

def muro(M, L, caja, tipo=MURO_, paso=.75, fondo=.55, chaflan=.055, puerta=False):
    """pared en el plano xy mirando a +z, con derrame en los huecos; caja = (x0, y0, x1, y1)"""
    x0, y0, x1, y1 = caja; fuera = []
    for i, p in enumerate(L):
        c = p.mean(0); d = p - c; e = d * (1 + chaflan / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), .2)) + c
        if puerta and i == 0: e[:, 1] = np.where(p[:, 1] <= 0, 0, e[:, 1])
        fuera.append(e)
    # contornos partidos en trozos cortos más una red de puntos por dentro: así Delaunay respeta los huecos sin forzarlo
    def parte(p, paso): return np.concatenate([a + (b - a) * np.arange(k)[:, None] / k for a, b in zip(p, np.roll(p, -1, 0)) for k in [max(1, int(np.ceil(np.linalg.norm(b - a) / paso)))]])
    borde = np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)]); lib = box(*caja).difference(unary_union([Polygon(e) for e in fuera])); Q = [parte(e, .13) for e in fuera] + [parte(borde, paso)]
    if puerta: Q[-1] = Q[-1][~((np.abs(Q[-1][:, 0]) < PUERTA[0] / 2 + .1) & (Q[-1][:, 1] <= 0))]
    gx, gy = np.meshgrid(np.arange(x0 + paso / 2, x1, paso), np.arange(y0 + paso / 2, y1, paso * .866)); gx[1::2] += paso / 2 - 1e-3; g = np.stack([gx.ravel(), gy.ravel()], 1); g = g[contains_xy(lib.buffer(-paso * .33), g[:, 0], g[:, 1])]; q = np.concatenate(Q + [g]); I = Delaunay(q).simplices; c = q[I].mean(1); I = I[contains_xy(lib, c[:, 0], c[:, 1])]
    P = np.c_[q, np.zeros(len(q))]; f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])[:, 2]; I = np.where(f[:, None] < 0, I[:, ::-1], I); I = I[np.abs(f) > 1e-7]; err = abs(np.abs(f).sum() / 2 - lib.area)
    if err > .02: print(f'  ojo: el muro pierde o gana {err:.3f} m²')
    M.add(P, I, np.tile([0, 0, 1.], (len(P), 1)), q, tipo)
    for i, (p, e) in enumerate(zip(L, fuera)):
        n = len(p); j = np.arange(n)
        for a, b in zip(j, (j + 1) % n):
            if puerta and i == 0 and p[a, 1] <= 0 and p[b, 1] <= 0: continue
            Q = np.array([[*e[a], 0], [*e[b], 0], [*p[a], -.16], [*p[b], -.16], [*p[a], -fondo], [*p[b], -fondo]]); I = np.array([[0, 2, 1], [1, 2, 3], [2, 4, 3], [3, 4, 5]]); N = normales(Q, I)
            if N[2, :2] @ (p.mean(0) - (p[a] + p[b]) / 2) < 0: I = I[:, ::-1]; N = -N
            N[4:] = N[2:4] = N[4]; M.add(Q, I, N, Q[:, :2] + Q[:, 2:3], tipo, .5, 1.)

# ---------- la nave ----------
def TRS(x=0, y=0, z=0, giro=0.): c, s = np.cos(giro), np.sin(giro); m = np.eye(4); m[:3, :3] = [[c, 0, s], [0, 1, 0], [-s, 0, c]]; m[:3, 3] = [x, y, z]; return m

def construye():
    PR, PO, X = {}, {}, {}          # prototipos, copias (matriz, dato) y datos sueltos
    ez = [7.5 * k for k in range(-3, 7)]; medio = [3.75 + 7.5 * k for k in range(1, 6)]
    # bóveda central, de z = 11,25 a la Gloria
    C = []
    for z in [15, 22.5, 30, 37.5, 45]: C += [(0, z, 44.1, .5, .95, 10, 0), (4.9, z + 3.75, 43.2, .5, 1., 10, .25), (-4.9, z + 3.75, 43.2, .5, 1., 10, .25)]
    for z in medio + [48.75]: C += [(0, z, 45, .85, .95, 14, 0)]
    C = [c for c in C if c[1] < 48]; C += [(s * 4.9, 11.4, 43.2, .5, 1., 10, .25) for s in (-1, 1)]
    BC = Boveda(C, lambda x, z: (np.abs(x) < CLAR) & (z > 11.25) & (z < 48)); M = Malla(); cielo = BC.malla(M)
    x = np.linspace(-CLAR, CLAR, 40); faldon(M, np.stack([x, BC.h(x, x * 0 + 11.26), x * 0 + 11.25], 1), 46, n=(0, 0, -1)); PR['boveda'] = M; PO['boveda'] = [(TRS(), 0)]
    # laterales a 30 m: un tramo de 7,5 m que se repite
    C = [(s * 3.75 + 15, z, 30, .6, .9, 12, 0) for s in (-1, 1) for z in (-3.75, 3.75)] + [(s * 3.75 + 15, 0, 29.2, .36, .9, 8, 0) for s in (-1, 1)] + [(15, z, 29.3, .4, .9, 8, 0) for z in (-3.75, 3.75)] + [(15 + s * 7.3, z, 28.6, .3, .9, 8, 0) for s in (-1, 1) for z in (-3.75, 3.75)]
    BL = Boveda(C, lambda x, z: (x > CLAR + .3) & (x < MURO + .05) & (np.abs(z) < 3.76)); M = Malla(); cl = BL.malla(M, nr=5, den=4); PR['lateral'] = M; PO['lateral'] = []
    for z in ez[1:]:
        for s in (0, 1): PO['lateral'].append((TRS(0, 0, z, s * np.pi), 0)); cielo += [((-1) ** s * a, b, z + (-1) ** s * c, r) for a, b, c, r in cl if abs(c) < 3.7 or c > 0]
    # crucero a 60 m
    C = [(0, 0, 60, 1.5, .8, 16, 0)] + [(np.sin(a) * 5.2, np.cos(a) * 5.2, 58.4, .5, .9, 10, 0) for a in np.arange(8) / 8 * TAU] + [(np.sin(a) * 9.4, np.cos(a) * 9.4, 57, .6, .9, 10, 0) for a in (np.arange(8) + .5) / 8 * TAU] + [(a * 10.6, b * 10.6, 56, .4, .9, 8, 0) for a in (-1, 1) for b in (-1, 1)]
    BX = Boveda(C, lambda x, z: (np.abs(x) < 11.25) & (np.abs(z) < 11.25)); M = Malla(); cx = BX.malla(M, nr=6); cielo += cx
    PR['crucero'] = M; PO['crucero'] = [(TRS(), 0)]
    # ábside: media corona a 50 m
    zc = -15.; C = [(0, -20, 52, 1.9, .75, 18, 0)] + [(np.sin(a) * 9.5, zc - np.cos(a) * 9.5, 48, .6, .9, 10, 0) for a in np.linspace(-1.35, 1.35, 6)] + [(np.sin(a) * 14.5, zc - np.cos(a) * 14.5, 46.5, .5, .9, 10, 0) for a in np.linspace(-1.45, 1.45, 9)] + [(s * 4, -13.2, 47, .5, .9, 10, 0) for s in (-1, 1)]
    BA = Boveda(C, lambda x, z: (np.hypot(x, z - zc) < 17.2) & (z < -15) | (np.abs(x) < 11.25) & (z >= -15) & (z < -11.25)); M = Malla(); cielo += BA.malla(M, nr=6); PR['abside'] = M; PO['abside'] = [(TRS(), 0)]
    x = np.linspace(-11.25, 11.25, 40); M = Malla(); faldon(M, np.stack([x, BA.h(x, x * 0 - 11.27), x * 0 - 11.25], 1), 48.5, n=(0, 0, 1)); PR['arcoabs'] = M; PO['arcoabs'] = [(TRS(), 0)]

    # columnas: s = hacia el eje de la nave (+x del prototipo mira al centro)
    def arbol(N, tipo, hojas, k1, tt=BLANCA):
        M = Malla(); y = fuste(M, N, tipo); ri = N * .0875; yk = y + ri * 1.15; dirs = [np.array(h[0]) - [0, yk, 0] for h in hojas]; nudo(M, (0, yk, 0), ri * 1.42, ri * 1.75, tipo, dirs)
        for (p, rr, puntas) in hojas:
            p = np.array(p, float); d = p - [0, yk, 0]; d /= np.linalg.norm(d); rama(M, np.array([0, yk, 0]) + d * ri * .9, p, rr, rr * .86, tipo if N > 8 else tt, 6 if N < 9 else 8, 18, 6, .6)
            if puntas: nudo(M, p, rr * 1.35, rr * 1.7, tt, [np.array(q[:3]) - p for q in puntas], (14, 8))
            for q in puntas: rama(M, p, q[:3], rr * .62, rr * .42, tt, 6, 12, 5, .5, 1.9)
        return M, yk
    h = lambda B, x, z, e=.12: float(B.h(x, z)) + e
    # nave (N = 8, granito): +x hacia el centro; la columna está en x = -7,5
    def pc(x, z): return (x, h(BC, -7.5 + x, 22.5 + z), z)
    def pl(x, z): return (-x, h(BL, 7.5 + x, z), z)
    M, yk8 = arbol(8, GRANITO, [((1.75, 29.5, 1.5), .43, [pc(4.9, .95), pc(3.3, 2.3), pc(1.6, 1.6)]), ((1.75, 29.5, -1.5), .43, [pc(4.9, -.95), pc(3.3, -2.3), pc(1.6, -1.6)]), ((-1.9, 23, 1.2), .34, [pl(1.9, 1.7), pl(5.1, 1.9)]), ((-1.9, 23, -1.2), .34, [pl(1.9, -1.7), pl(5.1, -1.9)]), ((-.2, 33, 0), .40, [(-.2, 41, 1.6), (-.2, 41, -1.6)])], 0)
    PR['col8'] = M; PO['col8'] = [(TRS(-s * 7.5, 0, z, 0 if s > 0 else np.pi), k) for k, (s, z) in enumerate([(s, z) for z in (22.5, 30, 37.5, 45) for s in (1, -1)])]
    # las del ábside, en corona
    M, _ = arbol(8, GRANITO, [((s * 1.3, 30, 1.3 * t), .4, [(s * 2.2, 43.4, t * 3.1), (s * 3.4, 43.6, t * 1.2)]) for s in (-1, 1) for t in (-1, 1)], 0); PR['colabs'] = M; PO['colabs'] = [(TRS(np.sin(a) * 9.6, 0, zc - np.cos(a) * 9.6, a), k) for k, a in enumerate(np.linspace(-1.3, 1.3, 6))]
    # laterales (N = 6, arenisca)
    q6 = lambda x, z: (x, h(BL, 15 + x, z), z)
    M, _ = arbol(6, ARENISCA, [((s * 1.25, 18.6, t * 1.2), .27, [q6(s * 1.7, t * 1.9), q6(s * 2.6, t * 1.1)]) for s in (-1, 1) for t in (-1, 1)] + [((0, 20, 0), .3, [q6(0, 1.6), q6(0, -1.6)])], 0); PR['col6'] = M; PO['col6'] = [(TRS(s * 15, 0, z, 0), k) for k, (s, z) in enumerate([(s, z) for z in (15, 22.5, 30, 37.5, 45) for s in (1, -1)])]
    # crucero: pórfido (12) y basalto (10)
    def px(x, z): return (x, h(BX, -7.5 + x, 7.5 + z), z)
    M, _ = arbol(12, PORFIDO, [((1.9, 38, -1.9), .62, [px(4.6, -4.4), px(2.2, -5.2), px(5.3, -2.0)]), ((-1.6, 38, -1.4), .5, [px(-1.9, -3.2), px(-2.4, -.6)]), ((1.6, 38, 1.4), .5, [px(3.2, 1.9), px(.8, 2.4)])], 0); PR['col12'] = M; PO['col12'] = [(TRS(-7.5, 0, 7.5, 0), 0), (TRS(7.5, 0, 7.5, np.pi / 2), 1), (TRS(7.5, 0, -7.5, np.pi), 2), (TRS(-7.5, 0, -7.5, -np.pi / 2), 3)]
    def pd(x, z): return (x, h(BC, -7.5 + x, 15 + z), z)
    M, _ = arbol(10, BASALTO, [((1.7, 32, 1.4), .5, [pd(4.9, .95), pd(3.3, 2.3), pd(1.6, 1.6)]), ((1.7, 32, -1.4), .5, [pd(4.9, -.95), pd(3.0, -2.2), pd(1.6, -1.6)]), ((-1.9, 25, 1.2), .34, [pl(1.9, 1.7), pl(5.1, 1.9)]), ((-1.9, 25, -1.2), .34, [pl(1.9, -1.7), pl(5.1, -1.9)])], 0); PR['col10'] = M
    PO['col10'] = [(TRS(-7.5, 0, 15, 0), 0), (TRS(7.5, 0, 15, np.pi), 1), (TRS(-7.5, 0, -15, 0), 2), (TRS(7.5, 0, -15, np.pi), 3)]
    M, _ = arbol(10, BASALTO, [((s * 1.3, 25, t * 1.3), .42, [q6(s * 1.7, t * 1.9), q6(s * 2.6, t * 1.1)]) for s in (-1, 1) for t in (-1, 1)], 0); PR['col10b'] = M; PO['col10b'] = [(TRS(s * 15, 0, z, 0), k) for k, (s, z) in enumerate([(s, z) for z in (7.5, -7.5) for s in (1, -1)])]

    # muros laterales por tramos, muro alto y Gloria
    M = Malla(); muro(M, huecos_nave(), (-3.75, 0, 3.75, 30.4))
    for s in (-1, 1):         # contrafuerte a cada lado del tramo
        th = np.linspace(-np.pi / 2, np.pi / 2, 9); ys = np.array([0, .5, .55, 4, 8, 12, 16, 20, 24, 27, 29.6]); rr = np.array([.62, .62, .5, .48, .46, .44, .42, .4, .38, .36, .5]); T, Y = np.meshgrid(th, ys); P = np.stack([s * 3.62 + np.sin(T) * rr[:, None], Y, np.cos(T) * rr[:, None] * .9], -1); q, I, N = rejilla(P)
        if N[:, 2].mean() < 0: I = I[:, ::-1]; N = -N
        M.add(q, I, N, np.stack([T * .5, Y], -1), MURO_)
    PR['muro'] = M; zb = [z + 0. for z in np.arange(-11.25, 48, 7.5)]; PO['muro'] = [(TRS(s * MURO, 0, z, -s * np.pi / 2), 0) for z in zb for s in (1, -1)]
    aR = 3.75 / np.sin(np.pi / 14); ap = aR * np.cos(np.pi / 14); PO['muro'] += [(TRS(np.sin(a) * ap, 0, zc - np.cos(a) * ap, -a), 2) for a in (np.arange(7) - 3) * np.pi / 7]
    M = Malla(); muro(M, huecos_alto(), (-3.75, 26.6, 3.75, 46), BLANCA, .9, .5); P = np.array([[-3.75, 26.6, 0], [3.75, 26.6, 0], [-3.75, 26.6, -.8], [3.75, 26.6, -.8]]); M.add(P, [[0, 2, 1], [1, 2, 3]], [[0, -1, 0]] * 4, P[:, [0, 2]], BLANCA)
    P = np.array([[-3.75, 26.6, -.8], [3.75, 26.6, -.8], [-3.75, 31, -.8], [3.75, 31, -.8]]); M.add(P, [[0, 2, 1], [1, 2, 3]], [[0, 0, -1]] * 4, P[:, :2], BLANCA); PR['alto'] = M
    PO['alto'] = [(TRS(s * CLAR, 0, z, -s * np.pi / 2), 0) for z in zb if z > 11 for s in (1, -1)] + [(TRS(np.sin(a) * ap, 3.4, zc - np.cos(a) * ap, -a), 2) for a in (np.arange(7) - 3) * np.pi / 7]
    for k in range(3): PO['alto'] += [(TRS((k - 1) * 7.5, 14.6, 11.25, np.pi), 2), (TRS((k - 1) * 7.5, 14.6, -11.25, 0), 2), (TRS(11.25, 14.6, (k - 1) * 7.5, -np.pi / 2), 2), (TRS(-11.25, 14.6, (k - 1) * 7.5, np.pi / 2), 2)]
    M = Malla(); muro(M, huecos_gloria(), (-MURO - .5, 0, MURO + .5, 46), paso=1., fondo=.8, puerta=True); PR['gloria'] = M; PO['gloria'] = [(TRS(0, 0, GLORIA, np.pi), 0)]
    # paños lisos: del muro lateral al ábside y el último trozo hasta la Gloria
    M = Malla(); y = np.linspace(0, 47, 24); x = np.linspace(0, 1, 5); K, Y = np.meshgrid(x, y); 
    for s in (-1, 1):
        P = np.stack([s * (16.6 + 6.2 * K), Y, np.full(K.shape, -15.)], -1); q, I, N = rejilla(P)
        if N[:, 2].mean() < 0: I = I[:, ::-1]; N = -N
        M.add(q, I, N, np.stack([K * 6, Y], -1), MURO_)
        for x0, y0, y1 in ((MURO, 0, 30.4), (CLAR, 26.6, 46)):
            zz, yy = np.meshgrid(np.linspace(45, 48, 4), np.linspace(y0, y1, 16)); P = np.stack([np.full(zz.shape, s * x0), yy, zz], -1); q, I, N = rejilla(P)
            if (N[:, 0] * s).mean() > 0: I = I[:, ::-1]; N = -N
            M.add(q, I, N, np.stack([zz, yy], -1), MURO_ if x0 == MURO else BLANCA)
    PR['esquinas'] = M; PO['esquinas'] = [(TRS(), 0)]

    # galería de los cantores: losa ondulada, fondo abombado, pretil calado y grada
    M = Malla(); z = np.linspace(-3.75, 3.75, 25); fr = 3.05 + .38 * np.cos(z / 7.5 * TAU * 2); cam = np.stack([z, fr], 1); base = np.stack([z, z * 0 + .1], 1)
    perfil = [(0, 14.55), (0, 15.05), (.07, 15.1), (.07, 15.2), (0, 15.25), (0, 15.35), (-.16, 15.35), (-.16, 15.05)]
    def tira(pr, tipo=BLANCA):
        for (d0, y0), (d1, y1) in zip(pr[:-1], pr[1:]):
            P = np.stack([np.stack([z, z * 0 + y0, fr + d0], 1), np.stack([z, z * 0 + y1, fr + d1], 1)]); q, I, N = rejilla(P); M.add(q, I, N, np.stack([np.tile(z, 2), np.repeat([y0, y1], len(z))], 1), tipo)
    def orienta(k0, f):
        for k in range(k0, len(M.P)):
            q, N, I = M.P[k], M.N[k], M.I[k]
            if np.sum(N * f(q)) < 0: M.N[k] = -N; M.I[k] = I[:, ::-1]
    tira(perfil); orienta(0, lambda q: np.stack([q[:, 0] * 0, q[:, 1] - 15.0, q[:, 2] - 2.9], 1)); k0 = len(M.P)
    kk = np.linspace(0, 1, 7); P = np.stack([np.stack([z, 14.55 - 1.5 * np.sin(k * np.pi / 2) ** 1.4 - .25 * np.sin(k * np.pi) * np.cos(z / 7.5 * TAU * 2), fr * (1 - k)], 1) for k in kk]); q, I, N = rejilla(P); M.add(q, I, N, q[:, [0, 2]], BLANCA); orienta(k0, lambda q: np.tile([0, -1, .3], (len(q), 1))); k0 = len(M.P)
    P = np.stack([np.stack([z, z * 0 + 15.05, fr - .16], 1), np.stack([z, z * 0 + 15.05, z * 0], 1)]); q, I, N = rejilla(P); M.add(q, I, N, q[:, [0, 2]], BLANCA); orienta(k0, lambda q: np.tile([0, 1, 0], (len(q), 1))); k0 = len(M.P)
    tira([(.05, 16.1), (.05, 16.2), (-.2, 16.2), (-.2, 16.1), (.05, 16.1)]); orienta(k0, lambda q: np.stack([q[:, 0] * 0, q[:, 1] - 16.15, q[:, 2] - np.interp(q[:, 0], z, fr) + .075], 1))
    for zz in np.arange(-3.6, 3.7, .3): f = np.interp(zz, z, fr) - .08; rama(M, (zz, 15.3, f), (zz, 16.12, f), .05, .05, BLANCA, 4, 6, 2, .8)
    PR['cantoria'] = M; PO['cantoria'] = [(TRS(s * MURO, 0, z_, -s * np.pi / 2), 0) for z_ in zb for s in (1, -1)]

    # suelo y altar
    M = Malla(); xs = np.arange(-24, 24.1, .75); zs = np.arange(-33, 49.6, .75); XX, ZZ = np.meshgrid(xs, zs); P = np.stack([XX, XX * 0, ZZ], -1); q, I, N = rejilla(P[::-1]); 
    if N[:, 1].mean() < 0: I = I[:, ::-1]; N = -N
    M.add(q, I, N, q[:, [0, 2]], SUELO); PR['suelo'] = M; PO['suelo'] = [(TRS(), 0)]
    X['lamparas'] = []; M = Malla()
    for i, (r, y0, y1) in enumerate([(9.2, 0, .18), (8.8, .18, .36), (8.4, .36, .54), (8.0, .54, .72), (7.6, .72, .9)]):
        a = np.linspace(0, TAU, 49); T, K = np.meshgrid(a, [0, 1]); c = np.array([0, 0, -19.])
        P = np.stack([np.sin(T) * r, y0 + (y1 - y0) * K, np.cos(T) * r], -1) + c; q, I, N = rejilla(P, cierra=True); M.add(q, I, N, None, BLANCA); T, K = np.meshgrid(a, np.linspace(1, .0 if i == 4 else .9, 6 if i == 4 else 2)); P = np.stack([np.sin(T) * r * K, T * 0 + y1, np.cos(T) * r * K], -1) + c; q, I, N = rejilla(P)
        if N[:, 1].mean() < 0: I = I[:, ::-1]; N = -N
        M.add(q, I, N, None, BLANCA)
    def caja(c, d, tipo, div=2):
        c, d = np.array(c, float), np.array(d, float) / 2
        for ax in range(3):
            for s in (-1, 1): u, v = [k for k in range(3) if k != ax]; g = np.linspace(-1, 1, div + 1); U, V = np.meshgrid(g, g); P = np.zeros(U.shape + (3,)); P[..., ax] = s * d[ax]; P[..., u] = U * d[u]; P[..., v] = V * d[v]; q, I, N = rejilla(P + c); n = np.zeros(3); n[ax] = s; I = I[:, ::-1] if N[0] @ n < 0 else I; M.add(q, I, np.tile(n, (len(q), 1)), q[:, [u, v]], tipo)
    caja((0, 1.38, -19), (2.72, .95, 1.1), PORFIDO); a = np.linspace(0, TAU, 8)[:-1]              # altar de pórfido y baldaquino de siete lados
    for i in range(7):
        p, q = a[i], a[(i + 1) % 7]; P0, P1 = [np.array([np.sin(t) * 2.5, 9.2, -19 + np.cos(t) * 2.5]) for t in (p, q)]; g = np.linspace(0, 1, 9); y = 9.2 - .45 * np.sin(g * np.pi); B = np.stack([P0[0] + (P1[0] - P0[0]) * g, y, P0[2] + (P1[2] - P0[2]) * g], 1); 
        for e, s in ((.0, 1), (-.05, -1)): W = np.stack([B + [0, e, 0], (B - [0, 0, -19]) * [.72, 1, .72] + [0, .25 + e, -19], (B - [0, 0, -19]) * [.4, 1, .4] + [0, .95 + e, -19], (B - [0, 0, -19]) * [.05, 1, .05] + [0, 1.5 + e, -19]]); q_, I, N = rejilla(W); I, N = (I[:, ::-1], -N) if N[:, 1].mean() * s < 0 else (I, N); M.add(q_, I, N, None, ORO)
    for s in (-1, 1):          # tubos del órgano, a los lados
        for i in range(11): x = s * (4.1 + i * .34); hh = 4.2 + 2.6 * np.sin(i / 10 * np.pi); rama(M, (x, 1.4, -23.6 + abs(i - 5) * .06), (x, 1.4 + hh, -23.6 + abs(i - 5) * .06), .13, .13, ORO, 6, 10, 3, 0)
        caja((s * 5.8, 1.1, -23.6), (4.2, 1.2, .9), MADERA)
    for i in range(7):          # el baldaquino cuelga de tirantes y lleva lamparitas por el borde
        t = a[i]; rama(M, (np.sin(t) * 2.35, 9.3, -19 + np.cos(t) * 2.35), (np.sin(t) * .5, 24, -19 + np.cos(t) * .5), .018, .018, ORO, 4, 4, 1, 0)
        for j in range(7): g = (j + .5) / 7; p0, p1 = a[i], a[(i + 1) % 7]; x, z = (np.sin(p0) * (1 - g) + np.sin(p1) * g) * 2.46, (np.cos(p0) * (1 - g) + np.cos(p1) * g) * 2.46; y = 9.2 - .45 * np.sin(g * np.pi); X['lamparas'].append([x, y - .42 - .1 * (j % 2), z - 19]); rama(M, (x, y, z - 19), (x, y - .38 - .1 * (j % 2), z - 19), .008, .008, ORO, 3, 3, 1, 0)
    PR['altar'] = M; PO['altar'] = [(TRS(), 0)]

    # bancos: cada uno mira al altar (-z); asiento a .45 m, respaldo detrás, y por la espalda repisa y reclinatorio para la fila siguiente
    def tabla(M, c, d, n, tipo=MADERA, giro=0.):
        c, d = np.array(c, float), np.array(d, float) / 2; R = np.array([[1, 0, 0], [0, np.cos(giro), -np.sin(giro)], [0, np.sin(giro), np.cos(giro)]])
        for ax in range(3):
            u, v = [k for k in range(3) if k != ax]; U, V = np.meshgrid(np.linspace(-1, 1, n[u] + 1), np.linspace(-1, 1, n[v] + 1))
            for s in (-1, 1):
                P = np.zeros(U.shape + (3,)); P[..., ax] = s * d[ax]; P[..., u] = U * d[u]; P[..., v] = V * d[v]; q, I, N = rejilla(P); nn = np.zeros(3); nn[ax] = s; I = I[:, ::-1] if N[0] @ nn < 0 else I
                M.add(q @ R.T + c, I, np.tile(R @ nn, (len(q), 1)), q[:, [0, 1 if ax == 2 else 2]] if ax else q[:, [1, 2]], tipo)
    M = Malla(); A = 4.6
    tabla(M, (0, .43, -.02), (A, .042, .43), (10, 1, 1), giro=.05); tabla(M, (0, .72, .235), (A, .46, .03), (10, 1, 1), giro=.14); tabla(M, (0, .985, .272), (A, .05, .085), (10, 1, 1)); tabla(M, (0, .70, .37), (A, .026, .17), (10, 1, 1), giro=-.12); tabla(M, (0, .17, .52), (A, .06, .17), (10, 1, 1)); tabla(M, (0, .30, .19), (A, .10, .03), (6, 1, 1))
    for x in (-A / 2, -A / 6, A / 6, A / 2):
        ext = abs(x) > A / 2 - .1; tabla(M, (x, .215, .0), (.05, .43, .40), (1, 2, 1)); tabla(M, (x, .10, .38), (.045, .13, .36), (1, 1, 1))
        if ext: tabla(M, (x, .73, .22), (.055, .62, .13), (1, 2, 1), giro=.12); tabla(M, (x, .66, .0), (.06, .04, .40), (1, 1, 2))
    PR['banco'] = M; PO['banco'] = [(TRS(s * 3.6, 0, float(z)), 0) for z in range(1, 17) for s in (1, -1)]

    # lampadarios: tres gradas de velas en el lado del Nacimiento, entre dos columnas del crucero
    M = Malla()
    for j in range(3): tabla(M, (0, .78 + j * .17, -.2 + j * .2), (1.7, .02, .19), (6, 1, 1), ORO); tabla(M, (0, .80 + j * .17, -.297 + j * .2), (1.7, .05, .008), (6, 1, 1), ORO)
    for x in (-.8, .8):
        for z in (-.27, .27): rama(M, (x, 0, z), (x, .78 + (.34 if z > 0 else 0), z), .018, .018, ORO, 6, 8, 2, 0)
    tabla(M, (0, .2, 0), (1.62, .02, .5), (6, 1, 2), ORO); PR['velas'] = M; X['velas'] = [[7.35, 0, 10.2], [7.35, 0, 12.3]]; PO['velas'] = [(TRS(*c, np.pi / 2), 0) for c in X['velas']]
    X['cielo'] = cielo; return PR, PO, X

# ---------- vidrieras ----------
AW, AH = 2048, 4096
REG = dict(pasion=(0, 0, 2048, 976), nacimiento=(0, 976, 2048, 976), altopas=(0, 1952, 2048, 512), altonac=(0, 2464, 2048, 512), gloria=(0, 2976, 1024, 1024), abside=(1024, 2976, 1024, 1024))
# región → (ancho m, alto m, y de abajo)
MED = dict(pasion=(63., 30., 0.), nacimiento=(63., 30., 0.), altopas=(63., 15.75, 30.25), altonac=(63., 15.75, 30.25), gloria=(46., 46., 0.), abside=(52.5, 52.5, 0.))
def srgb(h): h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
CALIDA = [srgb(c) for c in ('#8f0f14', '#c9210f', '#f04a0c', '#ff8a12', '#ffb829', '#ffe07a')]; FRIA = [srgb(c) for c in ('#0a1f7d', '#0b45b8', '#0f7fcb', '#13a99b', '#46b04a', '#c3dc7a')]
def rampa(P, k): k = np.clip(k, 0, 1) * (len(P) - 1); i = np.minimum(k.astype(int), len(P) - 2); f = (k - i)[..., None]; P = np.array(P); return P[i] * (1 - f) + P[i + 1] * f
def vidrio(q=2):
    rng = np.random.default_rng(1882); im = np.zeros((AH, AW, 3), np.float32); nave = huecos_nave(); alto = huecos_alto()
    for k, (x0, y0, w, h) in REG.items():
        mw, mh, yb = MED[k]; W, H = w * q, h * q; m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m); L = []
        if k in ('pasion', 'nacimiento'): L = [(p + [3.75 + 7.5 * i + 0, 0]) for i in range(9) for p in nave]      # el tramo i va de z = -15+7,5i
        elif k.startswith('alto'): L = [p + [3.75 + 7.5 * i, -yb] for i in range(9) for p in alto]
        elif k == 'gloria': L = [p + [23, 0] for p in huecos_gloria()[1:]]
        else: L = [p + [3.75 + 7.5 * i, 0] for i in range(7) for p in nave + [a + [0, 3.4] for a in alto]]
        for p in L: d.polygon([(x / mw * W, H - y / mh * H) for x, y in p + (p - p.mean(0)) * .03], fill=255)
        n = int(mw * mh * 9); S = rng.random((n, 2)) * [mw, mh]; esc = np.array([1.25, .8]); t = cKDTree(S * esc); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X = (xx + .5) / W * mw; Y = mh - (yy + .5) / H * mh; on = np.array(m) > 0; pts = np.stack([X[on] + .10 * np.sin(Y[on] * 2.3), Y[on] + .08 * np.sin(X[on] * 3.1)], 1) * esc
        D, I = t.query(pts, k=2, workers=-1); plomo = np.clip((D[:, 1] - D[:, 0]) / .028 - .25, 0, 1); s = S[I[:, 0]]; r = rng.random((n, 4))[I[:, 0]]; alt = s[:, 1] + yb
        franja = np.interp(alt, [2, 13, 17, 28.5, 32, 42, 52], [.02, .72, .12, .86, .72, 1, 1]); on_ = np.sin(s[:, 0] * .9 + s[:, 1] * .55) * .12 + np.sin(s[:, 0] * .35 - 1) * .13; kk = franja + on_ + (r[:, 0] - .5) * .34
        if k in ('pasion', 'altopas'): c = rampa(CALIDA, kk); o = rampa(FRIA, .55 + .5 * r[:, 1]); c = np.where((r[:, 2] < .15 + .22 * (franja > .5))[:, None], o, c)
        elif k in ('nacimiento', 'altonac'): c = rampa(FRIA, kk); o = rampa(CALIDA, .55 + .45 * r[:, 1]); c = np.where((r[:, 2] < .05 + .06 * (franja > .6))[:, None], o, c)
        elif k == 'gloria': c = np.where((np.sin(s[:, 0] * .5) + r[:, 1] * 1.4 > .75)[:, None], rampa(CALIDA, .45 + kk * .55), rampa(FRIA, .45 + kk * .55))
        else: c = rampa(CALIDA, .35 + kk * .6) * np.interp(s[:, 0], [0, 26, 52], [1, .9, .25])[:, None] + rampa(FRIA, .3 + kk * .6) * np.interp(s[:, 0], [0, 26, 52], [.05, .2, .8])[:, None]
        if k.startswith('alto'): c = c * .35 + np.array([1., .93, .78] if k == 'altopas' else [.80, .90, 1.]) * .65
        c = c * (.72 + .5 * r[:, 3:4]) * np.interp(alt, [2, 13, 17, 28, 45], [.75, 1.1, .8, 1.15, 1.1])[:, None]
        agua = .9 + .2 * np.sin(pts[:, 0] * 23 + 5 * np.sin(pts[:, 1] * 9 + r[:, 0] * 40)); barra = 1 - .8 * (np.abs(((Y[on]) / .62) % 1 - .5) > .478); c = c * agua[:, None] * (plomo * barra)[:, None]
        a = np.zeros((H, W, 3), np.float32); a[on] = c; im[y0:y0 + h, x0:x0 + w] = a.reshape(h, q, w, q, 3).mean((1, 3))
    return np.clip(im, 0, 1)

# ---------- cocción ----------
def region_uv(k, a, y): mw, mh, yb = MED[k]; x0, y0, w, h = REG[k]; return np.stack([(x0 + a / mw * w), (y0 + h - (y - yb) / mh * h)], -1)
CRISTAL = [('pasion', (-MURO - .5, Z0, -MURO - .5, Z1), (0, 30)), ('nacimiento', (MURO + .5, Z0, MURO + .5, Z1), (0, 30)), ('altopas', (-CLAR - .46, 11.25, -CLAR - .46, Z1), (31, 44)), ('altonac', (CLAR + .46, 11.25, CLAR + .46, Z1), (31, 44)), ('gloria', (-23, GLORIA + .75, 23, GLORIA + .75), (6.6, 46))]
SENO = {'pasion': 2.0, 'altopas': 2.2, 'nacimiento': 2.5, 'altonac': 2.2, 'gloria': 1.9, 'abside': 1.6}      # luminancia del cielo que se ve por cada vidriera
E_SOL, L_CIELO = np.array([17., 14.2, 10.6]), np.array([4.2, 3.8, 3.1])
FOCOS = []      # luces de feria: guirnaldas entre columnas; las usa también dentro.js
for k, z in enumerate((18.75, 26.25, 33.75, 41.25)):
    for j, x in enumerate((-15, -7.5, 0, 7.5, 15)): FOCOS.append((x, 8.6 - (1.3 if j % 2 == 0 else 0.) + (k % 2) * .5, z, (k * 2 + j) % 5))
FERIA = np.array([[1., .10, .22], [1., .55, .06], [.10, .35, 1.], [.12, .95, .28], [.95, .12, .9]])

G = {}
def _ini(V, F, tipo_t, vid, S): G.update(V=V, F=F, tipo=tipo_t, vid=vid, S=S); from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh; s = rs.EmbreeScene(); TriangleMesh(s, V[F].astype(np.float32)); G['esc'] = s
def _emite(prim, P):
    """luz que entra por el triángulo tocado (vidrio, claraboya); negativo en tipo = emisor"""
    t = G['tipo'][prim]; o = np.zeros((len(prim), 3), np.float32); m = t == -1; o[m] = L_CIELO * 1.6
    for i, (k, (ax, az, bx, bz), _) in enumerate(CRISTAL):
        m = t == -2 - i
        if m.any(): p = P[m]; a = p[:, 0] + 23 if k == 'gloria' else p[:, 2] - Z0; a = 46 - a if k == 'gloria' else a; o[m] = tinte(k, a, p[:, 1]) * SENO[k]
    m = t == -9; 
    if m.any(): p = P[m]; ang = np.arctan2(p[:, 0], -(p[:, 2] + 15)); a = (ang / np.pi * 7 + 3.5) * 7.5; o[m] = tinte('abside', a, p[:, 1]) * SENO['abside']
    return o
def tinte(k, a, y): uv = region_uv(k, a, y); v = G['vid']; return v[np.clip(uv[:, 1] / 4, 0, v.shape[0] - 1).astype(int), np.clip(uv[:, 0] / 4, 0, v.shape[1] - 1).astype(int)]
def _tira(o, d):
    h = G['esc'].run(o.astype(np.float32), d.astype(np.float32), output=True); return h['primID'], h['tfar'], h['u'], h['v']
def _trozo(a):
    P, N, sem, nr, ng = a; rng = np.random.default_rng(sem); n = len(P); O = P + N * .012; E = np.zeros((n, 3), np.float32); ids = np.full((n, ng), -1, np.int32); T = np.where(np.abs(N[:, 1:2]) > .9, [1., 0, 0], [0, 1., 0]); X = np.cross(T, N); X /= np.linalg.norm(X, axis=1, keepdims=True); Z = np.cross(N, X)
    k0 = 0
    while k0 < nr:
        m = min(64, nr - k0); u1 = (np.arange(m)[None] + rng.random((n, m))) / m; u2 = (np.arange(m)[None] * .61803 + rng.random((n, 1)) + k0 * .137) % 1; r = np.sqrt(u1); ph = TAU * u2; D = X[:, None] * (r * np.cos(ph))[..., None] + Z[:, None] * (r * np.sin(ph))[..., None] + N[:, None] * np.sqrt(np.maximum(1 - u1, 1e-4))[..., None]
        D = D.reshape(-1, 3); OO = np.repeat(O, m, 0); pr, t, u, v = _tira(OO, D); ok = pr >= 0; e = np.zeros((len(D), 3), np.float32); em = ok & (G['tipo'][np.maximum(pr, 0)] < 0)
        if em.any(): e[em] = _emite(pr[em], OO[em] + D[em] * t[em, None])
        E += e.reshape(n, m, 3).sum(1)
        if k0 < ng: w = rng.random(len(D)); c = np.where(w < u, 1, np.where(w < u + v, 2, 0)); q = G['F'][np.maximum(pr, 0), c]; ids[:, k0:k0 + m] = np.where(ok & ~em, q, -1).reshape(n, m)
        k0 += m
    # sol directo, con el tinte del cristal que cruza: solo alimenta los rebotes, la mancha la pinta el shader
    s = np.zeros((n, 3), np.float32); c = np.maximum(N @ SOL, 0)
    for j in range(6):
        i = np.flatnonzero(c > 0)
        if len(i): jit = rng.normal(size=(len(i), 3)) * .16; jit -= N[i] * np.sum(jit * N[i], 1, keepdims=True); o = O[i] + jit; pr, t, _, _ = _tira(o, np.broadcast_to(SOL, o.shape)); em = (pr >= 0) & (G['tipo'][np.maximum(pr, 0)] < -1); q = i[em]; s[q] += _emite(pr[em], o[em] + SOL * t[em, None]) / np.array([SENO[CRISTAL[k][0]] if k < 5 else 1 for k in np.minimum(-G['tipo'][pr[em]] - 2, 5)])[:, None] * E_SOL * c[q, None] / 6
    # guirnaldas
    f = np.zeros((n, 3), np.float32)
    for x, y, z, k in FOCOS:
        L = np.array([x, y, z]) - O; d2 = np.sum(L * L, 1); d = np.sqrt(d2); L /= d[:, None]; c = np.sum(N * L, 1); i = np.flatnonzero((c > 0) & (d < 34))
        if len(i): pr, t, _, _ = _tira(O[i], L[i]); v = (pr < 0) | (t > d[i] - .3); i = i[v]; f[i] += FERIA[int(k)] * (26 * c[i] / (d2[i] + 1.2))[:, None]
    return E / nr, ids, s, f

def cuece(D, PO, X, vid, rayos):
    V, N, F, C, tipo, base, n0 = [], [], [], [], [], {}, 0
    for k, m in D.items():
        base[k] = []
        for M, _ in PO[k]: base[k].append(n0); V.append(m['position'] @ M[:3, :3].T + M[:3, 3]); N.append(m['normal'] @ M[:3, :3].T); F.append(m['index'] + n0); C.append(m['color'][:, 0] // 20); tipo.append(np.zeros(len(m['index']), np.int8)); n0 += len(m['position'])
    V, N, F = np.concatenate(V), np.concatenate(N), np.concatenate(F); alb = ALB[np.concatenate(C)]; nv = len(V); ev, ef, et = [], [], []; o = nv
    def quad(P, t): nonlocal o; ev.append(np.array(P, float)); ef.append(np.array([[0, 1, 2], [0, 2, 3]]) + o); et.append(np.full(2, t, np.int8)); o += 4
    for x, y, z, r in X['cielo']: quad([[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], -1)
    for i, (k, (ax, az, bx, bz), (y0, y1)) in enumerate(CRISTAL): quad([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], -2 - i)
    ap = 3.75 / np.tan(np.pi / 14) + .5; lado = ap * np.tan(np.pi / 14)
    for a in (np.arange(7) - 3) * np.pi / 7: c = np.array([np.sin(a) * ap, 0, -15 - np.cos(a) * ap]); t = np.array([np.cos(a), 0, np.sin(a)]) * lado; quad([c - t, c + t, c + t + [0, 47, 0], c - t + [0, 47, 0]], -9)
    for x0, z0, x1, z1 in ((-11.7, 11.7, 11.7, 11.7), (-11.7, -11.7, 11.7, -11.7), (11.7, -11.7, 11.7, 11.7), (-11.7, -11.7, -11.7, 11.7)): quad([[x0, 46.2, z0], [x1, 46.2, z1], [x1, 58, z1], [x0, 58, z0]], -1)
    P2 = PUERTA; quad([[-2.7, 0, 48.4], [2.7, 0, 48.4], [2.7, 6.6, 48.4], [-2.7, 6.6, 48.4]], 0)
    VV = np.concatenate([V] + ev); FF = np.concatenate([F] + ef).astype(np.int32); TT = np.concatenate(tipo + et); peq = vid.reshape(AH // 4, 4, AW // 4, 4, 3).mean((1, 3)).astype(np.float32); ng = 256; t0 = time.time(); B = 4096; cor = [(V[i:i + B], N[i:i + B], i, rayos, min(ng, rayos)) for i in range(0, nv, B)]
    with Pool(os.cpu_count(), _ini, (VV, FF, TT, peq, 0)) as pool: R = pool.map(_trozo, cor, chunksize=1)
    Ec, ids, Es, Ef = [np.concatenate([r[i] for r in R]) for i in range(4)]; print(f'rayos: {time.time() - t0:.0f} s, {nv} vértices', flush=True)
    m = (ids >= 0) & (ids < nv); ii = np.where(m, ids, 0)
    def rebota(E0, fijo, n=4):
        E = fijo.copy()
        for _ in range(n):
            Bz = (E + E0) * alb; g = np.zeros_like(E)
            for a in range(0, nv, 16384): q = Bz[ii[a:a + 16384]] * m[a:a + 16384, :, None]; g[a:a + 16384] = q.mean(1)
            E = fijo + g
        return E
    dia = rebota(Es, Ec); feria = rebota(np.zeros_like(Ef), Ef, 3)
    # quita el grano promediando con los vecinos de normal parecida
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); w = np.clip(np.sum(N[e[:, 0]] * N[e[:, 1]], 1), 0, 1) ** 6 * np.exp(-np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1) / .8); 
    def suave(E, n):
        for _ in range(n):
            s = E.copy(); k = np.ones(nv)
            for a, b in ((0, 1), (1, 0)): np.add.at(s, e[:, a], E[e[:, b]] * w[:, None]); np.add.at(k, e[:, a], w)
            E = s / k[:, None]
        return E
    return base, suave(dia, 3), suave(feria, 2), nv

if __name__ == '__main__':
    ap_ = argparse.ArgumentParser(); ap_.add_argument('--rayos', type=int, default=512); ap_.add_argument('--solo-malla', action='store_true'); ar = ap_.parse_args(); t0 = time.time()
    PR, PO, X = construye(); D = {k: m.fin() for k, m in PR.items()}; tot = 0
    for k, m in D.items(): t = len(m['index']) * len(PO[k]); tot += t; print(f"{k:10s} {len(m['position']):7d} v {len(m['index']):7d} t × {len(PO[k])}")
    print(f'total {tot} triángulos, {time.time() - t0:.0f} s', flush=True)
    vid = vidrio(); Image.fromarray(np.round(np.where(vid <= .0031308, vid * 12.92, 1.055 * np.maximum(vid, 1e-6) ** (1 / 2.4) - .055) * 255).astype(np.uint8)).save(os.path.join(A, 'sagrada-vidrio.webp'), quality=70, method=6); print(f'vidrio {time.time() - t0:.0f} s', flush=True)
    if ar.solo_malla: sys.exit()
    base, dia, feria, nv = cuece(D, PO, X, vid, ar.rayos); W = 512; H = int(np.ceil(nv / W)); L = np.zeros((2 * H * W, 3), np.uint8)
    for i, E in enumerate((dia, feria)): L[i * H * W:i * H * W + nv] = np.round(np.sqrt(np.clip(E / LMAX, 0, 1)) * 127) * 2
    print('irradiancia: mediana', np.median(dia, 0), 'p99', np.percentile(dia, 99, axis=0), 'feria', np.median(feria, 0)); Image.fromarray(L.reshape(2 * H, W, 3)).save(os.path.join(A, 'sagrada-luz.webp'), lossless=True, quality=100, method=6)
    ex = dict(W=W, H=H, lmax=LMAX, sol=SOL.tolist(), esol=E_SOL.tolist(), cielo=[[round(float(v), 3) for v in c] for c in X['cielo']], focos=FOCOS, feria=FERIA.tolist(), lamparas=[[round(float(v), 3) for v in c] for c in X['lamparas']], velas=X['velas'], seno=SENO, reg=REG, med=MED,
              copias={k: [[*[round(float(v), 5) for v in M.T.ravel()], b, d] for (M, d), b in zip(PO[k], base[k])] for k in PO})
    write_pack(os.path.join(A, 'sagrada-dentro.pack'), D, extras=ex); print(f'hecho en {time.time() - t0:.0f} s', *[f'{f} {os.path.getsize(os.path.join(A, f)) // 1024} KB' for f in ('sagrada-dentro.pack', 'sagrada-vidrio.webp', 'sagrada-luz.webp')])
