#!/usr/bin/env python3
"""El pueblo de templos: casas, escalera, puerta, pagoda, muros. Diseño propio.   python3 pueblo.py SALIDA.pkl"""
import sys, pickle, numpy as np
from malla import *
from sitio import *
AZ = np.random.default_rng(11)

def panel(m, x0, x1, y0, y1, z, que, r, prof=.05):
    """Hueco entre postes, mirando a +Z."""
    w, h = x1 - x0, y1 - y0; c = (x0 + x1) / 2
    if que == 'yeso': m.cara((x0, y0, z - prof), (w, 0, 0), (0, h, 0), 'yeso', .55, tono=r.uniform(.8, 1.)); return
    if que == 'tabla': m.cara((x0, y0, z - prof), (w, 0, 0), (0, h, 0), 'tabla', 1.1, tono=r.uniform(.6, .85)); return
    if que == 'hueco': m.cara((x0 - 1.6, y0 - .3, z - .9), (w + 3.2, 0, 0), (0, h + .6, 0), 'madera', 1.1, tono=.5); return
    luz = r.choice([0, .35, .75, 1.], p=[.26, .2, .27, .27]); capa = 'papel' if que == 'papel' else 'celosia'
    m.cara((x0, y0, z - prof), (w, 0, 0), (0, h, 0), capa, 1.1, tono=1., emi=luz * r.uniform(.75, 1.), entero=True)
    if luz > 0: m.luces.append(((c, (y0 + y1) / 2, z + .35), luz * w * h * (.55 if capa == 'papel' else .3), .5))
    if capa == 'celosia':                       # listones de verdad delante, para que se despeguen de lejos
        k = max(3, int(w / .16)); [m.caja((x0 + (i + .5) * w / k, (y0 + y1) / 2, z + .02), (.045, h, .05), 'madera', sin='zyY', tono=.9) for i in range(k)]
        for q in (.33, .66): m.caja((c, y0 + h * q, z + .015), (w, .05, .04), 'madera', sin='zxX')

def fachada(m, w, y, h, z, r, que, vano=1.8, zoc=.0):
    n = max(2, int(round(w / vano))); x = np.linspace(-w / 2, w / 2, n + 1)
    for q in x: m.caja((q, y + h / 2, z), (.17, h, .17), 'madera', sin='yYz', tono=.9)
    for q, g in ((y + .08, .2), (y + h - .11, .24), (y + h * .74, .12)): m.caja((0, q, z + .01), (w, g, .13), 'madera', sin='zxX', tono=.85)
    for i in range(n):
        k = que[i % len(que)] if not callable(que) else que(i, n); a, b = x[i] + .085, x[i + 1] - .085
        if zoc and k in ('papel', 'celosia'): m.cara((a, y + .15, z - .03), (b - a, 0, 0), (0, zoc, 0), 'tabla', tono=.75); panel(m, a, b, y + .15 + zoc, y + h * .74 - .06, z, k, r)
        else: panel(m, a, b, y + .15, y + h * .74 - .06, z, k, r)
        panel(m, a, b, y + h * .74 + .06, y + h - .2, z, 'yeso', r, .03)

def cuerpo(m, w, d, y, h, r, frente, lado=('yeso', 'yeso', 'tabla', 'celosia'), zoc=0.):
    """Cuatro paredes; la de delante a +Z."""
    for k, (a, z, R) in enumerate(((w, d / 2, 0), (d, w / 2, np.pi / 2), (d, w / 2, -np.pi / 2), (w, d / 2, np.pi))):
        t = Malla(); q = frente if k == 0 else (lambda i, n: lado[r.integers(len(lado))]) if k < 3 else ('yeso',); fachada(t, a, y, h, 0, r, q, zoc=zoc if k == 0 else .5); g = giro(R); m.une(t, g @ np.array([0, 0, z]), g)

def baranda(m, a, b, y, h=.85, paso=1.1, capa='madera'):
    a, b = np.array([a[0], y, a[1]]), np.array([b[0], y, b[1]]); d = b - a; l = np.linalg.norm(d); R = giro(np.arctan2(-d[2], d[0])); c = (a + b) / 2
    for q, g in ((h, .1), (h * .62, .06), (.14, .08)): m.caja(c + [0, q, 0], (l + .25 * (q == h), g, g), capa, R, sin='')
    for t in np.linspace(0, 1, max(2, int(l / paso) + 1)): m.caja(a + d * t + [0, h * .5, 0], (.09, h, .09), capa, R, sin='yY')

def alerillo(m, w, y, z, sale=1.25, r=None, n=5):
    m.faldon((-w / 2, y + .62, z), (w / 2, y + .62, z), (w / 2 + .3, y, z + sale), (-w / 2 - .3, y, z + sale), .05, .05, n=n, m=4, grueso=.1, cabios=.5, vuelo=1.)
    m.caja((0, y + .66, z + .05), (w, .2, .16), 'teja', tono=.8)

def farolillo(m, p, e=.55, tipo=0): m.faroles.append((np.array(p, float), e, tipo)); m.luces.append((np.array(p, float) - [0, .9 * e, 0], 1.5 * (e / .55) ** 1.4, .3 * e))

def casa(r, w, d, pisos=2, tienda=False, giraTejado=False):
    m = Malla(); m.caja((0, .1, 0), (w + 1.2, .8, d + 1.2), 'muro', sin='y', paso=1.2); y = .5; h0 = r.uniform(2.9, 3.2)
    f = (lambda i, n: ('hueco' if i == n // 2 else r.choice(['celosia', 'papel', 'papel']))) if tienda else (lambda i, n: r.choice(['celosia', 'papel', 'tabla', 'yeso'], p=[.36, .27, .13, .24])); cuerpo(m, w, d, y, h0, r, f, zoc=.45)
    if tienda: m.luces.append(((0, y + 1.6, d / 2 - .2), 3.2, .6)); m.telas.append(((0, y + h0 * .74 - .02, d / 2 + .1), (1.7, 0, 0), .95, 0))
    for q in (-1, 1):
        if r.random() < .8: farolillo(m, (q * w * r.uniform(.28, .42), y + h0 - .15, d / 2 + .95), r.uniform(.42, .62))
    alto = y + h0
    if pisos > 1:
        alerillo(m, w + .3, alto - .02, d / 2, r=r); t = Malla(); alerillo(t, d + .3, alto - .02, 0); [m.une(t, (g * w / 2, 0, 0), giro(g * np.pi / 2)) for g in (-1, 1)]
        for k in range(1, pisos):
            h = r.uniform(2.5, 2.8); en = .35 * k; cuerpo(m, w - en, d - en, alto, h, r, lambda i, n: r.choice(['papel', 'celosia', 'yeso', 'tabla'], p=[.30, .22, .40, .08]), zoc=.35)
            if r.random() < .65:            # galería
                z = d / 2 - en / 2; m.caja((0, alto + .72, z + .5), (w - en, .1, 1.), 'tabla', tono=.9); baranda(m, (-(w - en) / 2, z + .95), ((w - en) / 2, z + .95), alto + .76)
                if r.random() < .7:
                    n = r.integers(3, 6); [farolillo(m, (x, alto + h - .1, z + .85), .36, 1) for x in np.linspace(-w * .38, w * .38, n)]
            alto += h
    if giraTejado: t = Malla(); t.dosaguas(d, w, 0, w * r.uniform(.30, .36), vuelo=1., lados=1.1); m.une(t, (0, alto, 0), giro(np.pi / 2)); cu = alto + w * .33
    else: q = d * r.uniform(.30, .36); m.dosaguas(w, d, alto, q, vuelo=1.15, lados=.75); cu = alto + q
    if r.random() < .35 and not giraTejado: t = Malla(); t.dosaguas(1.8, 1.4, .5, .5, vuelo=.35, lados=.3, cabios=0); t.caja((0, .1, 0), (1.7, 1., 1.2), 'celosia', emi=.25); m.une(t, (w * .2, cu - .1, 0)); m.humo.append(np.array([w * .2, cu + .8, 0]))
    m.cu = cu; return m

def linterna(e=1.):      # tōrō de piedra
    m = Malla(); k = dict(capa='losa'); m.tubo((0, 0, 0), (0, .25, 0), .5, .45, n=6, **k); m.tubo((0, .25, 0), (0, 1.35, 0), .19, .17, n=8, tapa=False, **k); m.tubo((0, 1.35, 0), (0, 1.6, 0), .22, .46, n=6, **k)
    m.tubo((0, 1.62, 0), (0, 2.02, 0), .26, .26, 'papel', n=6, tapa=False, emi=1.); [m.tubo((.29 * np.cos(a), 1.6, .29 * np.sin(a)), (.29 * np.cos(a), 2.04, .29 * np.sin(a)), .05, .05, 'losa', n=4, tapa=False) for a in np.arange(6) * np.pi / 3]
    m.tubo((0, 2.02, 0), (0, 2.16, 0), .62, .60, n=6, **k); m.tubo((0, 2.16, 0), (0, 2.42, 0), .58, .12, n=6, **k); m.tubo((0, 2.42, 0), (0, 2.7, 0), .10, .02, n=8, abomba=.07, tapa=False, **k); m.luces.append(((0, 1.82, 0), 1.5, .2)); s = Malla(); s.une(m, esc=e); return s

def torii(H=9., W=8., capa='bermellon'):
    m = Malla(); r = H * .062
    for g in (-1, 1): m.tubo((g * (W / 2 + H * .03), 0, 0), (g * W / 2, H * .9, 0), r * 1.08, r * .92, capa, n=18, m=8, tapa=False); m.tubo((g * (W / 2 + H * .03), -.3, 0), (g * (W / 2 + H * .028), H * .07, 0), r * 1.3, r * 1.25, 'bronce', n=18); m.caja((g * (W / 2 + r * 1.25), H * .735, 0), (r * .7, H * .03, r * .5), capa)
    x = np.linspace(-1, 1, 15); cu = lambda y, s, a: np.stack([x * a, y + s * np.abs(x) ** 3, x * 0], 1); a = W / 2 + H * .2
    m.caja((0, H * .72, 0), (W + H * .16, H * .055, r * 1.1), capa, paso=1.5); m.caja((0, H * .82, 0), (H * .09, H * .14, r * .8), 'bronce'); m.barrido(cu(H * .885, H * .035, a * .97), r * 1.75, H * .05, capa); m.barrido(cu(H * .935, H * .042, a), r * 2.3, H * .045, capa, .9); m.barrido(cu(H * .98, H * .046, a * 1.012), r * 2.9, H * .022, 'teja', .8); return m

def mensulas(m, a, d, y, capa='bermellon', paso=2.2):      # tokyō: tacos que se abren hacia fuera
    for (nx, nz), l, z in (((0, 1), a, d), ((0, -1), a, d), ((1, 0), d, a), ((-1, 0), d, a)):
        R = giro(np.arctan2(nx, nz)); n = max(2, int(round(2 * l / paso)) + 1)
        for x in np.linspace(-l, l, n):
            for k in range(3): f = lambda q: R @ np.array(q) + [0, y, 0]; m.caja(f((x, .16 + k * .34, z + .22 + k * .36)), (.62 + .3 * k, .17, .2), capa, R); m.caja(f((x, .16 + k * .34, z + .1 + k * .3)), (.2, .17, .6 + .5 * k), capa, R); m.caja(f((x, .33 + k * .34, z + .36 + k * .36)), (.26, .13, .26), 'yeso', R, tono=.8)

def pagoda(a=5.2, pisos=5, h=3.1):
    m = Malla(); r = np.random.default_rng(3); m.caja((0, .7, 0), (a * 2 + 5, 1.8, a * 2 + 5), 'muro', sin='y', paso=1.5); m.caja((0, 1.72, 0), (a * 2 + 5.3, .24, a * 2 + 5.3), 'losa', sin='y', paso=2); y = 1.85
    for k in range(pisos):
        q = a * (1 - .095 * k); hh = h * (1.25 if k == 0 else .86); t = 2 * q
        for g in range(4): R = giro(g * np.pi / 2); f = Malla(); n = 3; X = np.linspace(-q, q, n + 1); [f.tubo((x, 0, 0), (x, hh, 0), .2, .2, 'bermellon', n=9, tapa=False) for x in X]; [f.caja((0, yy, .02), (t, .22, .2), 'bermellon', sin='zxX') for yy in (.12, hh * .72, hh - .1)]; [panel(f, X[i] + .2, X[i + 1] - .2, .23, hh * .72 - .1, 0, 'papel' if i == 1 or k % 2 else 'yeso', r) for i in range(n)]; [panel(f, X[i] + .2, X[i + 1] - .2, hh * .72 + .1, hh - .2, 0, 'yeso', r) for i in range(n)]; m.une(f, R @ [0, 0, q] + np.array([0, y, 0]), R)
        if k: [baranda(m, u, v, y + .1, .7, 1.1, 'bermellon') for u, v in (((-q - .8, q + .8), (q + .8, q + .8)), ((q + .8, q + .8), (q + .8, -q - .8)), ((q + .8, -q - .8), (-q - .8, -q - .8)), ((-q - .8, -q - .8), (-q - .8, q + .8)))]; m.caja((0, y + .06, 0), (t + 1.9, .1, t + 1.9), 'tabla')
        y += hh; mensulas(m, q, q, y); y += .95; al = q + 3.3; q2 = a * (1 - .095 * (k + 1)); ult = k == pisos - 1; ht = 4.1 if ult else 1.75; i2 = .3 if ult else q2 + .5; m.cuatroaguas(al, al, i2, i2, y, ht, .42 if ult else .22, .75, vuelo=2.7)
        [farolillo(m, (gx * (al - .25), y + .42, gz * (al - .25)), .5, 2) for gx in (-1, 1) for gz in (-1, 1)]; y += ht - (.0 if ult else .1)
    m.caja((0, y + .1, 0), (1.1, .7, 1.1), 'bronce'); m.tubo((0, y + .4, 0), (0, y + 11, 0), .13, .05, 'bronce', n=8); m.tubo((0, y + .4, 0), (0, y + 1.1, 0), .3, .55, 'bronce', n=14); [m.tubo((0, y + 1.9 + i * .72, 0), (0, y + 2.04 + i * .72, 0), .74 - .045 * i, .74 - .045 * i, 'bronce', n=16) for i in range(9)]; m.tubo((0, y + 9.6, 0), (0, y + 10.5, 0), .05, .05, 'bronce', n=10, m=6, abomba=.33); return m

def puerta(a=9.5, d=4.2):      # rōmon de dos pisos en lo alto de la escalera
    m = Malla(); r = np.random.default_rng(8); y = .5; m.caja((0, .1, 0), (2 * a + 3, .8, 2 * d + 3), 'losa', sin='y', paso=2); X = [-a, -a * .36, a * .36, a]; h = 6.2
    for x in X: [m.tubo((x, y, z), (x, y + h, z), .42, .4, 'bermellon', n=16, m=4, tapa=False) for z in (-d, 0, d)]; [m.tubo((x, y - .1, z), (x, y + .35, z), .62, .56, 'losa', n=14) for z in (-d, 0, d)]
    for z in (-d, 0, d): [m.caja((0, y + q, z), (2 * a + 1.2, g, .3), 'bermellon', paso=2) for q, g in ((h * .8, .42), (h - .2, .42))]
    for x in X: [m.caja((x, y + q, 0), (.28, .4, 2 * d + 1.), 'bermellon') for q in (h * .8, h - .2)]
    for i in (0, 2):
        for z, g in ((d, 0), (-d, np.pi)): f = Malla(); panel(f, -a * .32 + .4, a * .32 - .4, .4, h * .76, 0, 'celosia', r); f.t = f.t; m.une(f, (((X[i] + X[i + 1]) / 2), y, z), giro(g))
    farolillo(m, (0, y + h * .78, d * .3), 2.3, 3); y += h; mensulas(m, a, d, y, paso=2.4); y += 1.; m.caja((0, y + .1, 0), (2 * a + 2.6, .2, 2 * d + 2.6), 'tabla', paso=2); B = ((-a - 1.1, d + 1.1), (a + 1.1, d + 1.1), (a + 1.1, -d - 1.1), (-a - 1.1, -d - 1.1)); [baranda(m, B[i], B[(i + 1) % 4], y + .2, 1., 1.3, 'bermellon') for i in range(4)]
    h2 = 3.4; q, w = a - .5, d - .4
    for g, (l, z) in enumerate(((q, w), (w, q), (q, w), (w, q))): f = Malla(); fachada(f, 2 * l, 0, h2, 0, r, lambda i, n: 'papel' if i % 2 == n // 2 % 2 else 'yeso', vano=2.6); R = giro(g * np.pi / 2); m.une(f, R @ [0, 0, z] + np.array([0, y + .2, 0]), R)
    y += h2 + .2; mensulas(m, q, w, y, paso=2.4); y += 1.; m.cuatroaguas(q + 3.6, w + 3.4, q - 1.2, 2.2, y, 2.5, .3, .9, vuelo=2.9, n=15); t = Malla(); t.dosaguas(2 * (q - 1.4), 3.6, 0, 2.9, vuelo=.65, lados=.5, cae=.25, sube=.2, cabios=.45); m.une(t, (0, y + 2.35, 0)); [farolillo(m, (x, y - 1.6, w + 2.6), .8, 0) for x in np.linspace(-q, q, 7)]; return m

def escalera(m):
    """Tramos de 32 peldaños entre pretiles, con arriate a cada lado."""
    a = 8.3; hu, ta = SUBE / 32, 9.5 / 32
    for k in range(NT):
        z0, y0 = Z0 - k * FONDO, 0 + 61.4 + k * SUBE
        for i in range(32):
            y, z = y0 + i * hu, z0 - i * ta; X = [-a]
            while X[-1] < a - 1.5: X.append(X[-1] + AZ.uniform(.85, 2.1))      # piezas de largo desigual
            X[-1] = a
            for xa, xb in zip(X[:-1], X[1:]):      # losa con el canto matado que vuela sobre la tabica
                t = AZ.uniform(.58, 1.12) * (.82 + .18 * np.sin(xa * .9 + i * 1.7 + k)); q, h = AZ.uniform(-.03, .03), hu + AZ.uniform(-.016, .010) - .035 * np.exp(-((xa + xb) / 2 / 3.4) ** 2) * (.6 + .4 * np.sin(i * 2.3 + k)); u = tuple(AZ.random(2)); w = xb - xa - AZ.uniform(.008, .03); x = xa + AZ.uniform(0, .008); k_ = dict(capa='losa', paso=.9, uv0=u)
                m.cara((xa, y - .075, z - .045), (xb - xa, 0, 0), (0, h + .067, 0), tono=t * .8, **k_); m.cara((x, y + h - .115, z - .05), (w, 0, 0), (0, 0, .05 + q), tono=t * .6, **k_); m.cara((x, y + h - .115, z + q), (w, 0, 0), (0, .092, 0), tono=t, **k_)
                m.cara((x, y + h - .023, z + q), (w, 0, 0), (0, .023, -.024), tono=t * 1.1, **k_); m.cara((x, y + h, z + q - .024), (w, 0, 0), (0, 0, -ta - .03), tono=t, **k_)
        zf = z0 - 9.5; m.cara((-15, y0 + SUBE, zf), (30, 0, 0), (0, 0, -3.02), 'adoquin', .8)
        for g in (-1, 1):      # pasamanos de bronce, con pies cada ocho peldaños
            B = lambda q, h: np.array([g * 4.2, y0 + q * SUBE + h, z0 - q * 9.5]); m.tubo(B(-.03, 1.), B(1.03, .98), .036, .036, 'bronce', n=8, m=10); m.tubo(B(0, .55), B(1, .53), .022, .022, 'bronce', n=6, m=10, tapa=False); [m.tubo(B(u, -.1), B(u, 1.), .03, .03, 'bronce', n=8, m=3, tapa=False) for u in np.linspace(.02, .98, 5)]
        for g in (-1, 1):
            P = np.array([[g * (a + .2), y0 - .1, z0 + .25], [g * (a + .2), y0 + SUBE - .1, zf + .25]]); m.barrido(np.linspace(P[0], P[1], 9), .6, .62, 'losa'); [m.caja((g * (a + .2), yy + .3, zz), (.8, 1.7, .8), 'losa') for yy, zz in ((y0, z0 + .3), (y0 + SUBE, zf + .1))]
            q = np.linspace(0, 1, 12); w = np.linspace(a + .55, 15.1, 5); U, W = np.meshgrid(q, w, indexing='ij'); G = np.stack([g * W, y0 + .12 + U * SUBE + .28 * np.sin(U * 9 + W * 2 + k) * np.sin((W - a - .5) / 6.4 * np.pi), z0 - U * 9.5], 2); m.rejilla(G, 'suelo', dentro=g < 0)
            m.une(linterna(1.05), (g * (a + .2), y0 + SUBE + 1.1, zf + .1))

def pedrusco(m, c, t, r, capa='roca', fina=False):
    """Canto rodado: una esfera aplastada con bultos y alguna cara plana. fina: para verla de cerca, con nueve veces más malla, lomo redondo y tajos sin arista."""
    na, nb = (73, 37) if fina else (25, 13); a, b = np.meshgrid(np.linspace(0, 2 * np.pi, na), np.linspace(.02, np.pi - .02, nb), indexing='ij'); d = np.stack([np.cos(a) * np.sin(b), np.cos(b), np.sin(a) * np.sin(b)], 2); q = np.ones(a.shape)
    for f in (1.3, 2.4, 4.7): w = r.normal(0, f, (3, 3)); q += .20 / f ** 1.1 * np.sin(d @ w[0] + r.uniform(0, 6)) * np.cos(d @ w[1] + r.uniform(0, 6)) * (.55 if fina else 1.6)
    for _ in range(5):      # tajos
        n = r.normal(size=3); n /= np.linalg.norm(n); k = r.uniform(.78, .95) / np.maximum(d @ n, .05); q = -np.log(np.exp(-q * 14) + np.exp(-np.minimum(k, 4) * 14)) / 14 if fina else np.minimum(q, k)
    if fina:      # grietas y desconchados pequeños, con dados aparte para no mover el resto del pueblo
        h = np.random.default_rng(int(abs(c[0]) * 1e4) + 7)
        for f in (7, 12, 20): w = h.normal(0, f, (3, 3)); q += .085 / f * (1 - 2 * np.abs(np.sin(d @ w[0] + h.uniform(0, 6)) * np.cos(d @ w[1] + h.uniform(0, 6)))) * 1.6
        q[-1] = q[0]
    P = d * q[..., None] * np.asarray(t); g = r.uniform(0, 6.28); P = P @ giro(g).T + np.asarray(c); L = np.linalg.norm(t); m.rejilla(P, capa, np.stack([a / 6.2832 * L * 1.6, b / np.pi * L * .8], 2) / 2.6 + r.random(2), dentro=True, tono=r.uniform(.7, 1.05))

def termal(m):
    """La poza de aguas calientes: cuenco hundido, corro de piedras y faroles alrededor."""
    x, z, R, y = TERMAL; r = np.random.default_rng(41); a = np.linspace(0, 2 * np.pi, 41); q = np.linspace(0, 1, 9); U, W = np.meshgrid(a, q, indexing='ij'); m.rejilla(np.stack([x + np.cos(U) * (R + .5) * W, y - 1.0 + 1.0 * W ** 4 + .05 * np.sin(U * 5) * W, z + np.sin(U) * (R + .5) * W], 2), 'losa', dentro=True, tono=.7)
    n = 21
    for i in range(n):
        g = i / n * 6.2832 + r.normal(0, .06); atras = max(0., -np.sin(g)); e = r.uniform(.50, .72) * (1 + .55 * atras); k = R + .25 + e * .35; pedrusco(m, (x + np.cos(g) * k, y - .12 + .16 * atras, z + np.sin(g) * k), (e * r.uniform(.95, 1.25), e * r.uniform(.55, .8), e), r, fina=True)
        if r.random() < .7: e *= .5; k += .75; pedrusco(m, (x + np.cos(g + .13) * k, 61.42, z + np.sin(g + .13) * k), (e, e * .7, e), r, fina=True)
    pedrusco(m, (x - 2.7, y + .55, z - 4.3), (1.5, 1.35, 1.1), r, fina=True); pedrusco(m, (x + 3.3, y + .35, z - 3.9), (1.2, 1.0, 1.0), r, fina=True)
    for dx, dz, e in ((-4.6, -2.6, 1.), (1.1, -5.2, 1.15), (5.2, -1.4, .95), (-4.7, 1.9, .8), (4.5, 2.6, .8)): m.une(linterna(e), (x + dx, 61.4, z + dz))
    for dx, g in ((-7.5, 1), (7.2, -1)): farol_de_calle(m, (x + dx, 61.4, z - 6.5), g)

def farol_de_calle(m, p, g):
    p = np.asarray(p, float); m.tubo(p, p + [0, 4.6, 0], .09, .075, 'madera', n=8); m.caja(p + [-g * .55, 4.35, 0], (1.5, .1, .1), 'madera'); farolillo(m, p + [-g * 1.15, 4.3, 0], .72)

def pueblo():
    m = Malla(); escalera(m); P = []
    for k in range(NT):
        z1 = Z0 - k * FONDO; y = 61.4 + (k + 1) * SUBE
        for g in (-1, 1):
            # muro de contención: a la calle y al frente
            for (A, B, C) in (((g * 15, y - SUBE - 1.2, z1), (0, 0, -FONDO), (0, SUBE + 1.2, 0)), ((g * 15, y - SUBE - 1.5, z1), (g * 24, 0, 0), (0, SUBE + 1.5, 0))): m.cara(*( (A, B, C) if (np.cross(B, C) @ np.array([-g, 0, 1]) > 0) else (np.add(A, B), np.negative(B), C)), 'muro', 1.)
            m.caja((g * 15, y + .08, z1 - FONDO / 2), (.7, .34, FONDO), 'losa', paso=1.5); m.caja((g * 27, y + .08, z1), (24, .34, .7), 'losa', paso=1.5); m.cara((min(g * 15, g * 39), y, z1), (24, 0, 0), (0, 0, -FONDO), 'adoquin' if k % 2 else 'suelo', 1.2); baranda(m, (g * 15, z1 - .3), (g * 15, z1 - 7.2), y + .2, .9)
            r = np.random.default_rng(100 + k * 2 + (g > 0)); w, d = r.uniform(8.4, 9.8), r.uniform(7.5, 9.5); pi = int(r.choice([1, 2, 2, 3], p=[.12, .4, .33, .15])); c = casa(r, w, d, pi, tienda=r.random() < .5, giraTejado=r.random() < .4); x = g * (16.1 + r.uniform(0, 1.3) + d / 2); m.une(c, (x, y, z1 - 1.2 - w / 2 - r.uniform(0, 1.2)), giro(-g * np.pi / 2))
            c = casa(r, r.uniform(7.5, 9.5), r.uniform(7, 8.5), int(r.integers(1, 3)), giraTejado=r.random() < .5); m.une(c, (g * (32 + r.uniform(0, 1.5)), y, z1 - 6), giro(0 if r.random() < .5 else -g * np.pi / 2))
            for u in (.18, .62): farol_de_calle(m, (g * 9.6, 61.4 + (k + u) * SUBE + .1, z1 - 9.5 * u), g)
            if k in (1, 4, 6) and g > 0 or k in (2, 5): m.telas.append(((g * 9.9, y + 5.2, z1 - 10.9), (.75, 0, 0), 4.2, 1)); m.tubo((g * 9.45, y, z1 - 10.9), (g * 9.45, y + 5.6, z1 - 10.9), .05, .04, 'madera', n=6)
    # plaza de abajo, con la poza
    px, pz, pr, py = POZA; a = np.linspace(0, 2 * np.pi, 49); q = np.array([pr, pr + .7]); U, W = np.meshgrid(a, q, indexing='ij'); m.rejilla(np.stack([px + np.cos(U) * W, U * 0 + 61.4 + .42, pz + np.sin(U) * W], 2), 'losa', dentro=True); m.tubo((px, 61.4 - .1, pz), (px, 61.83, pz), pr + .7, pr + .7, 'losa', n=48, tapa=False); U, W = np.meshgrid(a, np.array([61.83, 58.]), indexing='ij'); m.rejilla(np.stack([px + np.cos(U) * pr, W, pz + np.sin(U) * pr], 2), 'muro', dentro=True); m.pon(np.stack([px + np.cos(a) * pr, a * 0 + 58., pz + np.sin(a) * pr], 1), np.tile([0, 1., 0], (49, 1)), np.stack([np.cos(a), np.sin(a)], 1) * 2, [[0, i + 1, i] for i in range(1, 47)], 'adoquin')
    # suelo de la plaza: anillos que dejan libre la poza
    R = np.concatenate([[pr + .69], np.linspace(pr + 1.7, 46, 34)]); a = np.linspace(0, 2 * np.pi, 121); U, W = np.meshgrid(a, R, indexing='ij'); X = px + np.cos(U) * W; Z = pz + np.sin(U) * W; Z = np.maximum(Z, Z0 - .05); X = np.clip(X, -39, 39); G = np.stack([X, X * 0 + 61.4, Z], 2); m.rejilla(G, 'adoquin', G[..., [0, 2]] / 3., dentro=True); V, N, UV, I, *c = m.t[-1]; f = V[I].mean(1); m.t[-1] = (V, N, UV, I[np.hypot(f[:, 0] - TERMAL[0], f[:, 2] - TERMAL[1]) > TERMAL[2] + .55], *c); termal(m)
    for g in (-1, 1):
        for q, (z, w) in enumerate(((-531.5, 9.5), (-519, 9.8))): r = np.random.default_rng(300 + q * 2 + (g > 0)); c = casa(r, w, 8.5, 2, tienda=True, giraTejado=q == (g > 0)); m.une(c, (g * 23.2, 61.4, z), giro(-g * np.pi / 2))
        [m.une(linterna(1.2), (g * x, 61.4, z)) for x, z in ((9.6, -539), (11.5, -526), (11.5, -504))]; farol_de_calle(m, (g * 13.5, 61.4, -532.5), g)
    m.une(torii(8.4, 9.), (0, 61.4, -497)); ultimo = Z0 - NT * FONDO; m.une(puerta(), (0, 120., ultimo - 6.5)); m.cara((-39, 120., ultimo), (78, 0, 0), (0, 0, -22), 'adoquin', 1.5)
    x, z, y = PAGODA; m.une(pagoda(), (x, y, z), giro(.45)); m.gato.append(np.array([-21.5, 61.4 + SUBE + 8.2, Z0 - 6.])); return m
if __name__ == '__main__':
    m = pueblo(); V, N, U, I, c, t, e = m.junta(); print(len(V), 'vértices', len(I), 'triángulos', len(m.luces), 'luces', len(m.faroles), 'farolillos', 'por capa', {CAPAS[k]: int((c[I[:, 0]] == k).sum()) for k in np.unique(c)}); fn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); print('caras al revés', int(((fn * N[I[:, 0]]).sum(1) < -1e-9).sum())); pickle.dump(dict(V=V, N=N, U=U, I=I, c=c, t=t, e=e, luces=m.luces, faroles=m.faroles, humo=m.humo, telas=m.telas, gato=m.gato), open(sys.argv[1], 'wb'))
