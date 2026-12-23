"""Textura de las manos de sagrada/rezo.js: color y relieve pintados sobre la mano izquierda en reposo (la derecha usa la misma, reflejada). La llama sagrada_rezo.py."""
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
@njit(cache=True)
def pinta(T, uv, A, n):
    o = np.zeros((n, n, A.shape[1]), np.float32); m = np.zeros((n, n), np.uint8)
    for t in range(len(T)):
        a, b, c = T[t]; x0, y0 = uv[t, 0] * n; x1, y1 = uv[t, 1] * n; x2, y2 = uv[t, 2] * n; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for j in range(max(0, int(min(y0, y1, y2)) - 1), min(n, int(max(y0, y1, y2)) + 2)):
            for i in range(max(0, int(min(x0, x1, x2)) - 1), min(n, int(max(x0, x1, x2)) + 2)):
                px, py = i + .5, j + .5; w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / d; w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / d; w0 = 1 - w1 - w2
                if w0 >= -.02 and w1 >= -.02 and w2 >= -.02: o[j, i] = w0 * A[a] + w1 * A[b] + w2 * A[c]; m[j, i] = 1
    return o, m
def ruido(rng, tam):      # ruido suave en el espacio: valor interpolado en una rejilla
    g = rng.random((64, 64, 64)).astype(np.float32); f = rng.random(3) * 60
    return lambda P: map_coordinates(g, ((P / tam + f).reshape(-1, 3).T), order=1, mode='grid-wrap').reshape(P.shape[:-1])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def linea(p, q, ancho): return np.exp(-(p - q) ** 2 / (2 * ancho ** 2))

def textura(V, F, uv, c, n=2048):
    """V: vértices en reposo de la mano izquierda; F, uv: caras y uv por esquina. c: cuerpo con c.H y c.T. Devuelve color (sRGB 0..1), altura en metros, máscara de uña y mapa de posición"""
    N = np.zeros_like(V); g = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); [np.add.at(N, F[:, k], g) for k in range(4)]; N = nrm(N)
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); U = np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]]); o, m = pinta(T.astype(np.int64), U.astype(np.float64), np.concatenate([V, N], 1).astype(np.float64), n); d, ix = distance_transform_edt(m == 0, return_indices=True); o = o[ix[0], ix[1]]; P, Nn = o[..., :3], nrm(o[..., 3:]); val = d < 12
    rng = np.random.default_rng(7); J = {(i, k): c.H[f'finger{i}-{k}.L'] for i in range(1, 6) for k in (1, 2, 3)}; J.update({(i, 4): c.T[f'finger{i}-3.L'] for i in range(1, 6)}); mu = c.H['wrist.L']; fw = nrm(J[3, 1] - mu); a = nrm(J[2, 1] - J[5, 1]); a = nrm(a - fw * (a @ fw)); pal = np.cross(fw, a)      # pal: hacia la palma
    n1, n2, n3, n4 = ruido(rng, .012), ruido(rng, .004), ruido(rng, .0016), ruido(rng, .030); R1, R2, R3, R4 = n1(P) - .5, n2(P) - .5, n3(P) - .5, n4(P) - .5
    S = (P - mu) @ fw; L = (P - mu) @ a; h = np.zeros((n, n), np.float32); rojo = np.zeros_like(h); hondo = np.zeros_like(h); una = np.zeros_like(h); liso = np.zeros_like(h); azul = np.zeros_like(h)
    # a qué falange pertenece cada texel
    D = []; K = []
    for i in range(1, 6):
        for k in (1, 2, 3): p, q = J[i, k], J[i, k + 1]; u = q - p; t = np.clip((P - p) @ u / (u @ u), 0, 1); D.append(np.linalg.norm(P - p - t[..., None] * u, axis=-1)); K.append((i, k))
    D = np.stack(D); cerca = np.array([k[0] for k in K])[D.argmin(0)]; ded = np.zeros_like(h)
    for i in range(1, 6):
        dj = nrm(J[i, 4] - J[i, 1]); q = nrm(np.cross(nrm(J[i, 2] - J[i, 1]), pal)); dor0 = -nrm(pal - dj * (pal @ dj)) if i > 1 else None
        if i == 1: z = P[(cerca == 1) & val]; e = nrm(J[1, 4] - J[1, 3]); w = -a * .55 - pal * .83; dor0 = -nrm(w - e * (w @ e)); dor0 = nrm(a * .75 - pal * .66); dor0 = nrm(dor0 - e * (dor0 @ e))
        es = cerca == i; ded = np.maximum(ded, es * ss(-.004, .010, (P - J[i, 1]) @ dj))
        for k in ((2, 3) if i > 1 else (2, 3)):
            p = J[i, k]; e = nrm(nrm(J[i, k + 1] - p) + nrm(p - J[i, k - 1])); lat = nrm(np.cross(e, dor0)); s = (P - p) @ e; x = (P - p) @ lat; dn = Nn @ dor0; dors, palm = ss(.05, .6, dn) * es, ss(.15, .65, -dn) * es; an = .0075 if k == 2 else .0048; ln = 7 if k == 2 else 4; am = .00026 if k == 2 else .00017
            for j in range(ln):      # arrugas del nudillo: arcos que se separan en el centro
                c0 = (j - (ln - 1) / 2) / ((ln - 1) / 2); l = c0 * an * (1 - .55 * (x / .008) ** 2 * abs(c0)) + .0016 * R1 + .0009 * R2 + rng.normal(0, .0003); fu = am * (1 - .45 * abs(c0)) * rng.uniform(.6, 1.25) * np.exp(-(x / .0068) ** 4) * (.75 + .9 * (n1(P + j) - .3)); w = linea(s, l, .00021 + .00012 * (j % 3 == 1)); h -= dors * fu * w; hondo += dors * w * fu / am * .7
            bul = dors * np.exp(-(s / (an * 1.15)) ** 2 - (x / .0075) ** 2); h += .00055 * bul * (k == 2) + .0002 * bul; rojo += .8 * bul
            for j, l0 in enumerate((-.0011, .0012) if k == 2 else (0,)): w = linea(s, l0 + .0012 * R1 + .0006 * R2, .00028); h -= palm * .00033 * w * (.7 + R1); hondo += .6 * palm * w
        if i > 1:      # pliegue de la base del dedo en la palma, y piel floja sobre el nudillo grande
            p = J[i, 1]; s = (P - p) @ dj; w = linea(s, .0165 + .0012 * R1, .00035) * ss(.1, .5, Nn @ pal) * es; h -= .0003 * w; hondo += .6 * w; dm = np.exp(-(np.linalg.norm(P - p - dor0 * .008, axis=-1) / .0105) ** 2) * ss(.0, .5, Nn @ dor0); h += .0011 * dm; rojo += .75 * dm
            for j in range(7): l = (j - 3) * .0021 + .003 * R1 + .0012 * R2; w = linea((P - p) @ fw, l, .00026) * dm; h -= .00013 * w; hondo += .35 * w
        # uña
        p, q = J[i, 3], J[i, 4]; e = nrm(q - p); lat = nrm(np.cross(e, dor0)); g_ = np.linalg.norm(q - p); B = (P - q) @ e; x = (P - q) @ lat; pu = es & ((P - p) @ e > 0); ext = B[pu & val].max() if (pu & val).any() else 0; anc = np.abs(x[pu & val & (B > -.012)]).max() * .80; largo = anc * 1.95; cen = ext - .0012 - largo / 2; r = ((np.abs(x) / anc) ** 3.2 + (np.abs(B - cen) / (largo / 2)) ** 3.2) ** (1 / 3.2); dn = ss(.12, .30, Nn @ dor0) * pu; m_ = ss(1.03, .97, r) * dn; una = np.maximum(una, m_); bor = linea(r, 1.06, .045) * dn; h -= .00020 * bor * (B < cen + largo * .35); hondo += .55 * bor; h += .00016 * m_ - m_ * .000012 * np.sin(x * 2 * np.pi / .0011 + 3 * R1); luna = m_ * ss(.0010, -.0010, B - (cen - largo / 2 + anc * .42 - x * x / anc * .5)); liso = np.maximum(liso, m_ * (1 + 1. * luna + 3. * ss(largo / 2 - .0019, largo / 2 - .0012, B - cen + x * x / anc * .25)))
        h += .00035 * linea(r, 1.22, .10) * dn * (B < cen + largo * .25)
    # dorso: tendones y venas
    ded = gf(ded, n / 160)
    dor = ss(.05, .55, -(Nn @ pal)) * (1 - .85 * ded); pala = ss(.1, .6, Nn @ pal) * (1 - ded)
    pun = lambda s, l: (s, l); K1 = {i: ((J[i, 1] - mu) @ fw, (J[i, 1] - mu) @ a) for i in range(2, 6)}
    def trazo(pts, ancho, onda=.0016):
        pts = np.array(pts, float); t = np.linspace(0, len(pts) - 1, 260); i = np.minimum(t.astype(int), len(pts) - 2); f = (t - i)[:, None]; g = lambda k: pts[np.clip(i + k, 0, len(pts) - 1)]; q = .5 * (2 * g(0) + (g(1) - g(-1)) * f + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * f * f + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * f ** 3); q[:, 1] += onda * np.sin(np.linspace(0, 9, 260) + pts[0, 0] * 900); dd = cKDTree(q).query(np.stack([S, L], -1).reshape(-1, 2), distance_upper_bound=ancho * 5)[0].reshape(n, n); return np.exp(-(np.minimum(dd, 1) / ancho) ** 2)
    for i in range(2, 6): s1, l1 = K1[i]; w = trazo([(.004, l1 * .28), (s1 * .5, l1 * .68), (s1 - .004, l1)], .0024, 0) * dor; h += .00085 * w * ss(.0, .03, S)
    l = {i: K1[i][1] for i in K1}; s = {i: K1[i][0] for i in K1}; e23, e34, e45 = (l[2] + l[3]) / 2, (l[3] + l[4]) / 2, (l[4] + l[5]) / 2; ven = np.zeros_like(h)
    for pts, w_, k in (([(-.09, .010), (-.05, .013), (-.01, .016), (.03, .017), (.055, e23 + .003), (s[2] - .004, e23)], .0024, 1), ([(.03, .017), (.05, .006), (.066, e34 + .001), (s[3] - .002, e34)], .0020, .8), ([(-.08, -.012), (-.03, -.010), (.012, -.010), (.038, -.013), (.060, e45 - .001), (s[4] - .003, e45)], .0023, 1), ([(.038, -.013), (.046, -.003), (.05, .006)], .0018, .7), ([(.012, -.010), (.020, .004), (.03, .017)], .0017, .5), ([(-.01, .016), (.018, .026), (.045, l[2] + .006), (s[2] - .012, l[2] + .006)], .0019, .6), ([(.038, -.013), (.05, l[5] - .001), (s[5] - .006, l[5] - .005)], .0018, .6)): w = trazo(pts, w_) * k; ven = np.maximum(ven, w)
    ven *= dor * ss(-.10, -.06, S) * (.7 + .8 * (R4 + .4)); ven = gf(ven, n / 1100); h += .00100 * ven; azul = ven
    # palma: líneas grandes
    for pts in ([(.082, .020), (.060, .016), (.035, .012), (.006, .018)], [(.074, .034), (.062, .012), (.044, -.012), (.034, -.030)], [(.072, -.036), (.074, -.012), (.084, .008), (.092, .014)]): w = trazo(pts, .0008, .0012) * pala * (.55 + .9 * (R1 + .4)); h -= .0004 * w; hondo += .6 * w
    # muñeca: pliegues
    for q0 in (-.002, .004, -.011): w = linea(S, q0 + .003 * R1 + .1 * L * L / .03, .0004); h -= .00025 * w * (.4 + pala); hondo += .4 * w
    # piel fina: arrugas de papel que siguen a la mano, más en el dorso
    ar = np.zeros_like(h)
    for k in range(5):
        an = (-.5, .5, 1.45, 1.1, -1.2)[k]; w = (S * np.cos(an) + L * np.sin(an)) / (.0013, .0014, .0010, .0019, .0016)[k] + 1.9 * R1 * 2 + 1.3 * R2 + rng.random() * 9; ar += (np.abs(((w % 1) - .5) * 2) ** 5) * ss(.35, .75, n1(P * 1. + k * .7) * .6 + n2(P + k) * .4)
    ar *= (1 - una); h -= .000055 * ar * (.45 + .8 * dor + .3 * ded) + .00004 * R3; h += .00035 * R4 * dor
    # color
    man = np.zeros_like(h); idx = np.argwhere(val & (dor > .7)); 
    for k in range(70):
        y, x_ = idx[rng.integers(len(idx))]; r = rng.choice([.0007, .0011, .0017, .0026], p=[.45, .3, .17, .08]); dd = np.linalg.norm(P - P[y, x_], axis=-1) / r; man = np.maximum(man, ss(1.25, .65, dd + 1.1 * R2 + .7 * R1) * rng.uniform(.35, .9))
    man *= (1 - una); base = np.array([.755, .590, .505]); C = np.ones((n, n, 3), np.float32) * base; mez = lambda C, col, w: C + (np.array(col) - C) * np.clip(w, 0, 1)[..., None]
    C *= (1 + .20 * R4 + .16 * R1 + .10 * R2)[..., None]; C = mez(C, (.76, .60, .53), .7 * pala); punta = np.zeros_like(h)
    for i in range(1, 6): punta = np.maximum(punta, np.exp(-(np.linalg.norm(P - J[i, 4], axis=-1) / .013) ** 2))
    C = mez(C, (.76, .445, .385), .55 * np.clip(rojo, 0, 1) + .50 * punta + .12 * (R1 + .5) * ded); C = mez(C, (.50, .475, .49), .50 * azul); C = mez(C, (.47, .30, .205), .72 * man); C = mez(C, (.50, .27, .21), .42 * np.clip(hondo, 0, 1)); C *= (1 - .10 * np.clip(ar, 0, 1.4) * (1 - una))[..., None]
    lu = np.clip(liso - 1, 0, 1); bl = ss(2., 3.4, liso); C = mez(C, (.775, .555, .495), una * .9); C = mez(C, (.84, .72, .67), una * lu * .55 * (1 - bl)); C = mez(C, (.86, .82, .74), una * bl * .5)
    return np.clip(C, 0, 1), h, una, P, m > 0
def normal(h, P, n):
    """relieve → mapa de normales (verde hacia arriba)"""
    ux = np.linalg.norm(np.roll(P, -1, 1) - np.roll(P, 1, 1), axis=-1); uy = np.linalg.norm(np.roll(P, -1, 0) - np.roll(P, 1, 0), axis=-1); md = np.median(ux[(ux > 1e-6) & (ux < .002)]); ux = np.clip(gf(np.where((ux > 1e-6) & (ux < .002), ux, md), 2), md * .3, md * 3); uy = np.clip(gf(np.where((uy > 1e-6) & (uy < .002), uy, md), 2), md * .3, md * 3); dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / ux; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / uy; return nrm(np.stack([-dx, dy, np.ones_like(h)], -1))
