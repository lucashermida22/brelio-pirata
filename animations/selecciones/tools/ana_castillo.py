#!/usr/bin/env python3
"""Castillo románico inspirado en Loarre para ana/paisaje.js. ~/venv/bin/python animations/selecciones/tools/ana_castillo.py → assets/ana-castillo.pack
Metros, Y arriba, origen en el centro del patio. uv en metros / 2,6. color = (tipo: 0 sillar, .5 losa de tejado, 1 hueco; tono; desgaste de arista; oclusión horneada)."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack
import bpy  # noqa: F401 (trae mathutils)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ana-castillo.pack'); R = np.random.default_rng(7); K = 1 / 2.6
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

# ── recinto exterior ──
V = [(-30, 4), (-24, 17), (-9, 24.5), (8, 24), (23, 17), (30.5, 3), (26, -14), (10, -23), (-10, -22), (-25, -13)]; H = 7.2; F = -9.
for i, a in enumerate(V):
    b = V[(i + 1) % len(V)]; a_, b_ = np.array(a, float), np.array(b, float); d = (b_ - a_) / np.hypot(*(b_ - a_)); n = np.array([-d[1], d[0]])       # n apunta hacia fuera o dentro según el giro
    if np.dot(n, (a_ + b_) / 2) < 0: n = -n
    L = np.hypot(*(b_ - a_)); h = H + [0, .5, 0, 0, .4, 0, 0, .6, 0, 0][i]; bloque((a_ + b_) / 2, d, L, h - F, 1.7, F)
    s = np.cross([d[0], 0, d[1]], UP); sg = 1 if np.dot([s[0], s[2]], n) > 0 else -1; almenas(a_ if sg > 0 else b_, b_ if sg > 0 else a_, h, off=.55)
    for t in (np.arange(1, int(L / 4.4) + 1) / (int(L / 4.4) + 1)):
        if i != 2: hueco(a_ + (b_ - a_) * t + n * .85, n, 3.1, .15, 1.2)
for i, (x, z) in enumerate(V): torre_redonda(x, z, [2.9, 3.1, 2.5, 2.5, 3.2, 2.9, 3.1, 2.8, 2.8, 3.][i], F, [10.2, 11, 10.4, 10.4, 11.4, 10, 11, 10.4, 10.2, 10.6][i])
hueco((-.5, 24.25 + .95), (.03, 1), 0.1, 3.0, 4.3, arco=True); hueco((-.5, 24.25 + .9), (.03, 1), 5.2, .5, 1.1, arco=True)      # puerta
# ── núcleo ──
torre(9, -8, 9, 9, -2, 25); torre(-6, -11, 6.6, 6.6, -2, 18.5)                                     # homenaje y torre de la Reina
for y, w in ((7, .18), (12.5, .18)): hueco((9 - 1.4, -3.5), (0, 1), y, w, 1.4); hueco((4.5, -8), (-1, 0), y + 1, w, 1.4)
hueco((9, -3.5), (0, 1), 18.4, .8, 2.3, arco=True, doble=True); hueco((4.5, -8), (-1, 0), 18.4, .8, 2.3, arco=True, doble=True); hueco((13.5, -8), (1, 0), 18.4, .8, 2.3, arco=True, doble=True)
for y in (6.2, 9.8, 13.6): hueco((-6, -7.7), (0, 1), y, .62, 1.9, arco=True, doble=True); hueco((-9.3, -11), (-1, 0), y, .62, 1.9, arco=True, doble=True)
bloque((-13.2, -9.5), (1, 0), 8, 11.5, 11, -2); almenas((-17.2, -4), (-9.2, -4), 9.5, off=-.1); almenas((-17.2, -15), (-17.2, -4), 9.5, off=-.1)
for x in (-15.2, -12.2): hueco((x, -4), (0, 1), 5.4, .55, 1.6, arco=True)
hueco((-17.2, -9.5), (-1, 0), 5, .55, 1.6, arco=True)
bloque((1.5, -4.5), (1, 0), 9, 10.4, 8, -2); almenas((-3, -.5), (6, -.5), 8.4, off=-.1); hueco((1.5, -.5), (0, 1), .1, 2., 3.4, arco=True); hueco((-1.2, -.5), (0, 1), 5, .5, 1.5, arco=True); hueco((4, -.5), (0, 1), 5, .5, 1.5, arco=True)
# iglesia con ábside semicircular mirando al sur
x0, x1, z0, z1 = 13.6, 22.4, -9, 8.5; bloque(((x0 + x1) / 2, (z0 + z1) / 2), (1, 0), x1 - x0, 15.2, z1 - z0, -2); tejado(x0, x1, z0, z1, 13.2, 3.1); canecillos((x0, z1), (x0, z0), 12.95, (-1, 0)); canecillos((x1, z1), (x1, z0), 12.95, (1, 0))
for z in (-5, 0, 5): hueco((x0, z), (-1, 0), 8, .6, 2.1, arco=True); hueco((x1, z), (1, 0), 8, .6, 2.1, arco=True)
for z in (-7.4, -2.5, 2.5, 7.4): bloque((x0 - .3, z), (1, 0), .7, 14.4, .8, -2); bloque((x1 + .3, z), (1, 0), .7, 14.4, .8, -2)
ax, az, ar = 18, 8.5, 3.9; tubo(ax, az, ar, ar, -2, 10.8, -np.pi / 2, np.pi / 2, 28, tapa=False); tubo(ax, az, ar + .3, ar + .3, 10.8, 11.15, -np.pi / 2, np.pi / 2, 28); tubo(ax, az, ar + .42, .02, 11.15, 13.0, -np.pi / 2, np.pi / 2, 28, tapa=False, tipo=.5); tubo(ax, az, ar + .12, ar + .12, 4.3, 4.6, -np.pi / 2, np.pi / 2, 28)
for a in np.linspace(-np.pi / 2, np.pi / 2, 23)[1:-1]: bloque((ax + np.sin(a) * (ar + .14), az + np.cos(a) * (ar + .14)), (np.cos(a), -np.sin(a)), .24, .32, .3, 10.48, base=True, paso=9)
for a in (-1.15, 0, 1.15): hueco((ax + np.sin(a) * ar, az + np.cos(a) * ar), (np.sin(a), np.cos(a)), 6, .75, 2.4, arco=True)
for a in (-.62, .62, -1.5, 1.5): tubo(ax + np.sin(a) * (ar + .08), az + np.cos(a) * (ar + .08), .2, .2, -1, 10.5, 0, 2 * np.pi, 8, tapa=False, paso=4)
bloque((21.5, 14.5), (1, .25), 7, 7, 5, -2); tejado(18, 25, 12, 17, 5, 1.8)                          # dependencias del patio
bloque((-16, 8), (1, .5), 9, 6.2, 5.5, -2); bloque((-15.5, 7.5), (1, .5), 8.4, .8, 5, 4.2)
bloque((9, -8), (1, 0), .4, 1.1, .4, 25.3); tubo(9, -8, .09, .05, 25.3, 35.4, 0, 2 * np.pi, 8)      # mástil

P, N, U, C, I = np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(C), np.concatenate(I)
# orientación coherente con la normal
f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); mal = (f * N[I[:, 0]]).sum(1) < 0; I[mal] = I[mal][:, [0, 2, 1]]; bien = np.linalg.norm(f, axis=1) > 1e-9; I = I[bien]
# oclusión con rayos
suelo = np.array([[-80, 0, -80], [80, 0, -80], [80, 0, 80], [-80, 0, 80]], float); T = BVHTree.FromPolygons([tuple(p) for p in np.concatenate([P, suelo])], [tuple(map(int, t)) for t in I] + [(len(P), len(P) + 1, len(P) + 2), (len(P), len(P) + 2, len(P) + 3)])
M = 40; h = (np.arange(M) + .5) / M; ph = np.pi * (1 + 5 ** .5) * np.arange(M); D = np.stack([np.cos(ph) * np.sqrt(h), np.sin(ph) * np.sqrt(h), np.sqrt(1 - h)], 1); ao = np.zeros(len(P)); _, uni, inv = np.unique(np.round(np.concatenate([P, N * 2], 1), 2), axis=0, return_index=True, return_inverse=True); val = np.zeros(len(uni))
for k, i in enumerate(uni):
    n = N[i]; t = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0]); t /= np.linalg.norm(t); b = np.cross(n, t); s = 0; o = Vector(P[i] + n * .06 + 0)
    if P[i][1] < .02: o.y = max(o.y, .05)
    for d in D: q = t * d[0] + b * d[1] + n * d[2]; r = T.ray_cast(o, Vector(q), 14.); s += 1 if r[0] is None else min(1, r[3] / 14.) ** 1.3 * .8
    val[k] = s / M
ao = val[inv.ravel()]; C[:, 3] = np.clip(ao ** .9, .06, 1)
C[C[:, 0] == 1., 3] = np.minimum(C[C[:, 0] == 1., 3], .5)
write_pack(OUT, {'castillo': dict(position=P, normal=N, uv=U, color=np.round(np.clip(C, 0, 1) * 255), index=I)}, extras=dict(mastil=[9, 35.2, -8])); print(len(P), 'vértices', len(I), 'triángulos', os.path.getsize(OUT) // 1024, 'KB')
