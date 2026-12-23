"""Postura de las manos de sagrada/rezo.js: dedos entrelazados sin que se atraviesen. Lo usa sagrada_rezo.py.
Las dos manos se colocan en un marco común: la izquierda en -X con la palma hacia +X, +Y hacia donde apuntan los dedos, +Z hacia los pulgares. La derecha es la izquierda reflejada y corrida medio dedo,
y cada falange es una cápsula: se busca la postura en la que las cápsulas se tocan pero no se cruzan.
"""
import numpy as np
from scipy.optimize import least_squares
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def giro(e, a): x, y, z = nrm(np.asarray(e, float)); C, S = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + S * K + (1 - C) * K @ K
def seg(a0, a1, b0, b1):      # distancia entre segmentos (…,3)
    u, v, w = a1 - a0, b1 - b0, a0 - b0; a, b, c, d, e = [(p * q).sum(-1) for p, q in ((u, u), (u, v), (v, v), (u, w), (v, w))]; D = np.maximum(a * c - b * b, 1e-12); s = np.clip((b * e - c * d) / D, 0, 1); t = np.clip((b * s + e) / c, 0, 1); s = np.clip((b * t - d) / a, 0, 1); return np.linalg.norm(w + s[..., None] * u - t[..., None] * v, axis=-1)
ABRE, CURVA, A4 = .06, 40., [1, 2, 3, 4, 6, 7, 8, 9]
ESP = np.array([-1., 1, 1])
class Mano:
    """j: {hueso: (cabeza, cola)} en metros, mano izquierda en reposo; r: radio de cada falange"""
    def __init__(s, j, r):
        s.r = np.minimum(r, .0125); m = [j[f'finger{i}-1'][0] for i in range(1, 6)]; s.mu = j['wrist'][0]; f = nrm(m[2] - s.mu); a = nrm(m[1] - m[4]); a = nrm(a - f * (a @ f)); n = np.cross(f, a); s.B = np.stack([n, f, a], 1)      # columnas: palma (+X del marco), dedos, pulgar
        loc = lambda p: (p - s.mu) @ s.B; s.P = [[loc(j[f'finger{i}-{k}'][0]) for k in (1, 2, 3)] + [loc(j[f'finger{i}-3'][1])] for i in range(1, 6)]; s.P = np.array(s.P)
        s.eje = []
        for i in range(5):      # eje de flexión: normal al plano en que ya está doblado el dedo, hacia la palma
            p = s.P[i]; e = nrm(np.cross(p[1] - p[0], p[3] - p[2]) + 1e-9); q = np.array([0, 0, -1.]) if i else e; d = nrm(p[3] - p[0]); q = nrm(q - d * (q @ d)); s.eje.append(q)
        s.dor = [nrm(np.cross(s.eje[i], s.P[i, 3] - s.P[i, 0])) for i in range(5)]
    def dedos(s, A):
        """A (5,4): flexión 1, separación, flexión 2, flexión 3 → articulaciones (5,4,3) y giros (5,3,3,3) en el marco de la mano"""
        J, R = np.zeros((5, 4, 3)), np.zeros((5, 3, 3, 3))
        for i in range(5):
            e, p = s.eje[i], s.P[i]; r = giro(s.dor[i], A[i, 1]) @ giro(e, A[i, 0]); q = p[0]
            for k in range(3):
                if k: r = r @ giro(e, A[i, 1 + k])
                R[i, k] = r; J[i, k] = q; q = q + r @ (p[k + 1] - p[k])
            J[i, 3] = q
        return J, R
def resuelve(M, signo=1):
    esp = np.mean([np.linalg.norm(M.P[i, 0] - M.P[i + 1, 0]) for i in (1, 2, 3)]); med = np.array([.018, .0, .0]); carp = np.array([[-.004, .004, -.014], [-.004, .004, -.006], [-.004, .004, .006], [-.004, .004, .014]])
    def arma(x):
        o = []
        for h in (0, 1):
            g, A = x[h * 26:h * 26 + 6], x[h * 26 + 6:h * 26 + 26].reshape(5, 4); R = giro([0, 0, 1], g[0]) @ giro([0, 1, 0], g[1]) @ giro([1, 0, 0], g[2]); t = g[3:6]; J, r = M.dedos(A); J = J @ R.T + t; c = carp @ R.T + t; mc = np.stack([np.stack([c[i], J[4 - i, 0] - nrm(J[4 - i, 0] - c[i]) * .010]) for i in range(4)])
            o.append((J, mc, R, t, r))
        return o
    ra = M.r; pares = [(i, k) for i in range(5) for k in range(3)]; ia = np.array([p[0] for p in pares]); ka = np.array([p[1] for p in pares]); rf = ra[ia, ka]
    # primero pocas variables: las dos manos iguales, los cuatro dedos iguales y abiertos en abanico; luego cada dedo se acomoda un poco
    def monta(v):
        x = np.zeros(52)
        for h in (0, 1): x[h * 26:h * 26 + 6] = [v[0], 0, 0, v[1], v[2], esp * .25 * signo * (1 - 2 * h)]; x[h * 26 + 6:h * 26 + 26] = np.array([[.35, .1, .25, .3]] + [[v[3], v[4] * f, v[5], v[6]] for f in (-1.5, -.5, .5, 1.5)]).ravel()
        return x
    def caps(o, esp_): J, mc = o[0], o[1]; a0, a1 = np.concatenate([J[ia, ka], mc[:, 0]]), np.concatenate([J[ia, ka + 1], mc[:, 1]]); return (a0 * ESP, a1 * ESP) if esp_ else (a0, a1)
    R_ = np.concatenate([rf, [.0100] * 4])
    def coste(x):
        o = arma(x); a0, a1 = caps(o[0], 0); b0, b1 = caps(o[1], 1); n = len(a0); D = seg(a0[:, None], a1[:, None], b0[None], b1[None]); pen = np.minimum(D - (R_[:, None] + R_[None]) * .86, 0); res = [pen.ravel() * 1400]
        for (p0, p1), oo in (((a0, a1), 0), ((b0, b1), 1)):      # dedos vecinos de la misma mano
            for i in (1, 2, 3):
                q = slice(i * 3, i * 3 + 3); w = slice(i * 3 + 3, i * 3 + 6); d = seg(p0[q][:, None], p1[q][:, None], p0[w][None], p1[w][None]); res.append((np.minimum(d - (rf[q][:, None] + rf[w][None]) * .95, 0) * 500).ravel())
        # las yemas descansan en el dorso contrario
        for A_, B_, C0, C1 in ((a0, a1, b0, b1), (b0, b1, a0, a1)):
            for i in range(1, 5):
                k = i * 3 + 2; d = seg(A_[k][None], B_[k][None], C0[15:], C1[15:]) - R_[k] - .0095; res.append([np.maximum(d.min(), 0) * 260]); k = i * 3; d = np.array([seg(A_[k], B_[k], C0[q], C1[q]) - R_[k] - R_[q] for q in (3, 6, 9, 12)]); res.append([np.maximum(d.min(), 0) * 60])
        for u in o: res.append(np.maximum(u[0][1:, 0, 0] + .007, 0) * 1500)      # los nudillos no pasan del centro
        dx = x - base; w = np.concatenate([np.concatenate([[4, 6, 6, 150, 150, 300], [1.2, 1.2, 1.2, 2], np.tile([5, 9, 5, 6], 4)])] * 2); res.append(dx * w); A = np.concatenate([x[6:26], x[32:52]]).reshape(-1, 4); res += [np.maximum(A[:, [0, 2, 3]] - [1.45, 1.7, 1.1], 0).ravel() * 20, np.minimum(A[:, [0, 2, 3]] - .03, 0).ravel() * 20, (A[:, 3] - .5 * A[:, 2]) * CURVA, np.minimum(A[A4, 2] - .75, 0) * CURVA * 1.5, np.minimum(A[A4, 0] - .15, 0) * CURVA]
        # el pulgar: uno encima del otro
        return np.concatenate([np.ravel(r) for r in res])
    base = monta([-.75, -.055, -.075, .6, ABRE, .9, .45]); v0 = np.array([-.75, -.055, -.075, .6, ABRE, .9, .45]); ve = np.array([2., 60, 20, 2, 6, 2, 3])
    def previo(v): nonlocal base; base = monta(v); return np.concatenate([coste(base), (v - v0) * ve])
    v = least_squares(previo, v0, x_scale=[.2, .01, .01, .2, .1, .2, .2], max_nfev=40).x; base = monta(v); print('común', v.round(3)); s = least_squares(coste, base + 1e-3, max_nfev=30); o = arma(s.x); a0, a1 = caps(o[0], 0); b0, b1 = caps(o[1], 1); D = seg(a0[:, None], a1[:, None], b0[None], b1[None]) - (R_[:, None] + R_[None])
    return s.x, o, D, s.cost
