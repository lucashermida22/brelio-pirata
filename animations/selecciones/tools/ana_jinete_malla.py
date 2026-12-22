"""Jaime I a caballo, paso 4: mallas del hombre en reposo (cara con gestos, guantes, cota de malla, pelo y barba en tiras) y sus texturas."""
import bpy
import numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from ana_jinete_clips import rig, clips, largo, KEEP, IX, rot, nrm, tau, K, KP
from ana_jinete_tela import Mundo, normales
RB = os.environ.get('ROCKETBOX', '/tmp/jin/rb') + '/Assets/Avatars'
GE = {'grito': {'AK_25_JawOpen': .80, 'AU_20_LipStretcher': .35, 'AU_10_UpperLipRaiser': .55, 'AU_16_LowerLipDepressor': .5, 'AU_09_NoseWrinkler': .35}, 'risa': {'AK_44_MouthSmileLeft': .85, 'AK_45_MouthSmileRight': .85, 'AK_25_JawOpen': .60, 'AU_06_CheekRaiser': .9, 'AU_10_UpperLipRaiser': .95, 'AK_19_EyeSquintLeft': .4, 'AK_20_EyeSquintRight': .4}, 'ceno': {'AU_04_BrowLowerer': .9, 'AU_07_LidTightener': .45, 'AU_09_NoseWrinkler': .15}, 'parpado': {'AK_09_EyeBlinkLeft': 1., 'AK_10_EyeBlinkRight': 1.}}

def grid(Q, cu=False, cap=False):              # malla de una rejilla (a, b, 3): cu cierra en b
    a, b = Q.shape[:2]; i = np.arange(a * b).reshape(a, b); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def une(L):
    o = 0; R = {k: [] for k in L[0]}; F = []
    for m in L:
        for k in R:
            if k != 'index': R[k].append(m[k])
        F.append(np.asarray(m['index']).reshape(-1, 3) + o); o += len(m['position'])
    R = {k: np.concatenate(v) for k, v in R.items() if k != 'index'}; R['index'] = np.concatenate(F).ravel(); return R
def top4(W): j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w[w < .02] = 0; return j, w / w.sum(1, keepdims=True)
def orienta(P, F, c):                          # triángulos mirando hacia fuera del eje c(P)
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); m = P[F].mean(1); s = ((m - c(m)) * n).sum(); return F if s > 0 else F[:, ::-1]

class Hombre:
    def __init__(s, X):
        s.r, s.d = rig(X); s.M = Mundo(s.r, s.d); s.P0 = largo(s.d['pos']); s.X = X; s.b = lambda n: s.r.bind[IX[n]][:3, 3].copy(); s.tr = s.d['tri']; s.kd = cKDTree(s.P0)
    def pesos(s, P, solo=None, k=8, suave=.012):
        W = s.M.W; ids = np.arange(len(W)) if solo is None else np.where(solo)[0]; d, i = cKDTree(s.P0[ids]).query(P, k=k); q = 1 / (d + suave) ** 2; q /= q.sum(1, keepdims=True); return (W[ids][i] * q[..., None]).sum(1)
    # ---- cara ----
    def cara(s):
        d = s.d; m = d['mat'] == 1; T = d['tri'][m]; U = d['uv'][m]; W = s.M.W; ojo = (W[:, IX['LEye']] + W[:, IX['REye']] > .5)[T].any(1); boca = (U[..., 1].min(1) > .60) & (U[..., 0].max(1) < .22); G = {n: sum(k * d['g'][list(d['gn']).index(q)] for q, k in v.items()) for n, v in GE.items()}
        eb = s.b('LEye'); y0 = eb[1]; T, U, boca = T[~ojo], U[~ojo], boca[~ojo]; P = s.P0; alto = P[T][..., 1].min(1) < y0 + .085; T, U, boca = T[alto], U[alto], boca[alto]
        # sopa → un nivel de triángulos curvos (PN) con posiciones, uv, gestos y pesos
        A = np.concatenate([P[T], np.zeros(T.shape + (3,)), U, *[g[T] * K for g in G.values()], W[T]], -1); N = normales(P, d['tri'][m]); A[..., 3:6] = N[T]
        def mid(a, b): q = (a + b) / 2; e = b[:, :3] - a[:, :3]; q[:, :3] -= ((e * a[:, 3:6]).sum(1, keepdims=True) * a[:, 3:6] - (e * b[:, 3:6]).sum(1, keepdims=True) * b[:, 3:6]) / 8; q[:, 3:6] = nrm(q[:, 3:6]); return q
        a, b, c = A[:, 0], A[:, 1], A[:, 2]; x, y, z = mid(a, b), mid(b, c), mid(c, a); A = np.concatenate([np.stack(q, 1) for q in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))]); boca = np.tile(boca, 4)
        V = A.reshape(-1, A.shape[-1]); bo = np.repeat(boca, 3); key = np.concatenate([np.round(V[:, :3] * 2e4), np.round(V[:, 6:8] * 8192), bo[:, None]], 1).astype(int); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); o = np.argsort(f); rk = np.empty_like(o); rk[o] = np.arange(len(o)); f = f[o]; F = rk[inv.ravel()].reshape(-1, 3); V = V[f]; bo = bo[f]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        # atlas propio: cara en [0,1]×[0,.75] (recorte u .22–.78, v .06–.48 del original), interior de la boca abajo a la izquierda
        u, v = V[:, 6], V[:, 7]; uv = np.where(bo[:, None], np.stack([u / .22 * .25, .75 + (v - .60) / .40 * .25], 1), np.stack([(u - .22) / .56, (v - .06) / .56 * 1.0], 1)); uv[~bo] = np.clip(uv[~bo], [0, 0], [1, .748]); W4 = top4(V[:, 20:])
        col = np.zeros((len(V), 4), np.uint8); col[:, 0] = bo * 100; col[:, 3] = 255; M = dict(position=V[:, :3], uv=uv, color=col, joints=W4[0], weights=W4[1], index=F.ravel()); mor = [V[:, 8 + 3 * k:11 + 3 * k] for k in range(4)]; s.piel_uv = (V[:, 6:8], bo)
        # ojos: esferas propias con el iris hacia delante (color.r = 200, uv = dirección)
        L = [M]; r = .0128 * K
        for n in ('LEye', 'REye'):
            c = s.ojo(n); th = np.linspace(0, 1.9, 16); ph = np.linspace(0, tau, 29); Q = np.array([[c + r * np.array([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)]) for b in ph] for a in th]); f = grid(Q); p = Q.reshape(-1, 3); f = orienta(p, f, lambda m: c); q = (p - c) / r; cc = np.zeros((len(p), 4), np.uint8); cc[:, 0] = 200; cc[:, 3] = 255; J = np.zeros((len(p), 4), int); J[:, 0] = IX[n]; w = np.zeros((len(p), 4)); w[:, 0] = 1; L.append(dict(position=p, uv=q[:, :2] * .5 + .5, color=cc, joints=J, weights=w, index=f.ravel())); mor = [np.concatenate([m_, np.zeros((len(p), 3))]) for m_ in mor]
        s.cara_ = une(L); s.mor = mor; return s.cara_, mor
    def ojo(s, n):                              # centro del globo a partir de la malla del ojo del avatar
        i = s.M.W[:, IX[n]] > .5; p = s.P0[i]; lo, hi = p.min(0), p.max(0); return np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] - .0128 * K - .0004])
    # ---- guantes ----
    def guantes(s):
        T = s.d['tri'][s.d['mat'] == 0]; W = s.M.W; h = np.array([n[2:].startswith(('Hand', 'Finger')) for n in KEEP]); k = W[:, h].sum(1) > .5; T = T[k[T].all(1)]; P = s.P0; key = np.round(P * 2e4).astype(int); u, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); T = inv[T]; P, W = P[f], W[f]; N = normales(P, T); A = np.concatenate([P[T], N[T], W[T]], -1)
        def mid(a, b): q = (a + b) / 2; e = b[:, :3] - a[:, :3]; q[:, :3] -= ((e * a[:, 3:6]).sum(1, keepdims=True) * a[:, 3:6] - (e * b[:, 3:6]).sum(1, keepdims=True) * b[:, 3:6]) / 8; q[:, 3:6] = nrm(q[:, 3:6]); return q
        a, b, c = A[:, 0], A[:, 1], A[:, 2]; x, y, z = mid(a, b), mid(b, c), mid(c, a); V = np.concatenate([np.stack(q, 1) for q in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))]).reshape(-1, A.shape[-1]); _, f, inv = np.unique(np.round(V[:, :3] * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); F = inv.ravel().reshape(-1, 3); V = V[f]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; n = normales(V[:, :3], F); p = V[:, :3] + n * .0022; J, w = top4(V[:, 6:]); return s.cosa(p, F, np.stack([p[:, 0], p[:, 1] + p[:, 2]], 1), (.115, .062, .035), 1, J, w)
    def cosa(s, p, F, uv, col, tipo, J=None, w=None, hueso=None):       # tipo (alfa): 0 metal… ver jinete.js. color lineal ×255 en raíz cuadrada
        n = len(p); c = np.zeros((n, 4), np.uint8); c[:, :3] = np.round(np.sqrt(np.clip(np.broadcast_to(col, (n, 3)), 0, 1)) * 255); c[:, 3] = tipo
        if hueso is not None: J = np.zeros((n, 4), int); J[:, 0] = hueso if isinstance(hueso, int) else IX.get(hueso, 0); w = np.zeros((n, 4)); w[:, 0] = 1
        return dict(position=np.asarray(p, float), uv=np.asarray(uv, float), color=c, joints=J, weights=w, index=np.asarray(F).ravel())
    # ---- cota de malla: tubos con uv en metros ----
    def tubo(s, eje, sel, paso_=.012, na=30, rmax=.2, holgura=.007, cierra=False, arriba=(0, 1, 0), r_extra=None, pes=None):
        """eje: puntos del eje en reposo; radio por rayos contra la malla del avatar limitada a sel"""
        T = s.d['tri'][s.d['mat'] < 2]; T = T[sel[T].all(1)]; bv = BVHTree.FromPolygons([tuple(p) for p in s.P0], [tuple(int(q) for q in t) for t in T]); e = np.asarray(eje, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(e, axis=0), axis=1))]; n = int(L[-1] / paso_) + 1; l = np.linspace(0, L[-1], n); C_ = np.stack([np.interp(l, L, e[:, k]) for k in range(3)], 1); C_ = np.stack([gaussian_filter1d(C_[:, k], 3, mode='nearest') for k in range(3)], 1); d = nrm(np.gradient(C_, axis=0)); up = np.asarray(arriba, float); a = np.linspace(0, tau, na + 1); R = np.zeros((n, na)); B1 = nrm(up - d * (d @ up)[:, None]); B2 = np.cross(d, B1); D = np.cos(a)[None, :, None] * B1[:, None] + np.sin(a)[None, :, None] * B2[:, None]
        for i in range(n):
            for k in range(na):
                h = bv.ray_cast(Vector(C_[i] + D[i, k] * rmax), Vector(-D[i, k]), rmax); R[i, k] = rmax - h[3] if h[0] is not None else np.nan
        for i in range(n):
            q = R[i]
            if np.isnan(q).all(): R[i] = np.nan
            elif np.isnan(q).any(): R[i] = np.where(np.isnan(q), np.nanmean(q), q)
        ok = ~np.isnan(R[:, 0]); R = np.stack([np.interp(np.arange(n), np.where(ok)[0], R[ok, k]) for k in range(na)], 1); R = gaussian_filter1d(gaussian_filter1d(R, 1.2, axis=0, mode='nearest'), 1.0, axis=1, mode='wrap') + holgura
        if r_extra is not None: R = R + r_extra(l / L[-1], l, a[:-1])
        R = np.concatenate([R, R[:, :1]], 1); Q = C_[:, None] + D * R[..., None]; per = R.mean(); uv = np.stack(np.broadcast_arrays(a[None] * per, l[:, None]), -1); F = grid(Q); P = Q.reshape(-1, 3); c2 = cKDTree(C_); F = orienta(P, F, lambda m: C_[c2.query(m)[1]]); W = s.pesos(P, sel if pes is None else pes, k=10, suave=.02); W = W.reshape(n, na + 1, -1); W = gaussian_filter1d(W, 1.5, axis=0, mode='nearest').reshape(len(P), -1); return P, F, uv.reshape(-1, 2), W, Q
    def cota(s):
        L = []; W = s.M.W; J = W.argmax(1); rng = np.random.default_rng(4)
        for S, sg in (('L', 1), ('R', -1)):
            b = lambda n: s.b(f'{S} {n}'); br = np.array([n in (f'{S} UpperArm', f'{S} Forearm', f'{S} Clavicle', f'{S} Hand') for n in KEEP])[J]; a, e, h = b('UpperArm'), b('Forearm'), b('Hand'); f1 = rng.random(8) * 6
            ex = lambda t, l, an: np.array([[.004 * np.sin(l_ * 95 + 1.7 * np.sin(q + f1[0]) + f1[1]) * (np.exp(-((t_ - .52) / .13) ** 2) + .55 * np.exp(-((t_ - .86) / .10) ** 2) + .25) + .003 * np.sin(l_ * 47 + 2 * np.sin(q * 2 + f1[2])) + .012 * max(0, -np.cos(q)) * np.exp(-((t_ - .55) / .22) ** 2) + .006 * t_ for q in an] for t_, l_ in zip(t, l)])
            p, F, uv, w, Q = s.tubo([a + (a - e) * .22, a, e, h + (h - e) * .02], br, r_extra=ex, paso_=.010, na=32, rmax=.16); j, w = top4(w); L.append(s.cosa(p, F, uv, (.5, .5, .5), 0, j, w))
            pi = np.array([n in (f'{S} Thigh', f'{S} Calf', f'{S} Foot') for n in KEEP])[J]; t, c, f = b('Thigh'), b('Calf'), b('Foot'); ex = lambda t_, l, an: np.array([[.0035 * np.sin(l_ * 80 + 1.4 * np.sin(q + f1[3])) * (np.exp(-((u - .52) / .09) ** 2) + .8 * np.exp(-((u - .95) / .08) ** 2) + .15) - .010 * np.exp(-((u - .97) / .1) ** 2) for q in an] for u, l_ in zip(t_, l)])
            p, F, uv, w, Q = s.tubo([t + [0, .02, 0], t, c, f + [0, -.01, 0]], pi, r_extra=ex, paso_=.013, na=32, rmax=.18, arriba=(0, 0, 1), holgura=.003); j, w = top4(w); L.append(s.cosa(p, F, uv, (.5, .5, .5), 0, j, w))
            pie = np.array([n in (f'{S} Foot', f'{S} Toe0') for n in KEEP])[J]; q = s.P0[pie]; z0, z1, x0, y0 = q[:, 2].min(), q[:, 2].max(), q[:, 0].mean(), q[:, 1].min() + .045; ex = lambda t_, l, an: np.array([[-.045 * max(0, (u - .93) / .07) ** 2 - .035 * max(0, (.06 - u) / .06) ** 2 for q_ in an] for u in t_])
            p, F, uv, w, Q = s.tubo([[x0, y0 + .012, z0 + .004], [x0, y0, (z0 + z1) / 2], [x0, y0 - .008, z1 - .003]], pie, r_extra=ex, paso_=.011, na=26, rmax=.14, holgura=.004); j, w = top4(w); L.append(s.cosa(p, F, uv, (.5, .5, .5), 0, j, w))
        return L
    def almofar(s, alto):                       # capucha de malla caída: cuello, hombros y dos pliegues en la nuca. alto(x,z) = superficie donde apoya
        na, nr = 72, 26; a = np.linspace(0, tau, na + 1); c = s.b('Neck') * [0, 1, 1] + [0, 0, .004]; Q = np.zeros((nr, na + 1, 3)); prev = None
        for j, t in enumerate(np.linspace(0, 1, nr)):
            for i, q in enumerate(a):
                at = np.cos(q) * .5 + .5              # 1 = nuca, 0 = garganta
                r = .072 + .135 * t ** 1.15; x, z = r * np.sin(q) * 1.12, c[2] - r * np.cos(q) * (.98 if at > .5 else 1.0); yb = alto(x, z); yc = c[1] + .058 - .020 * (1 - at) - .16 * t; k = np.clip((t - .16) / .3, 0, 1); k = k * k * (3 - 2 * k); y = yc * (1 - k) + (yb + .012) * k; y = max(y, yb + .011)
                roll = .022 * np.exp(-((t - .22) / .10) ** 2) + .016 * np.exp(-((t - .50) / .09) ** 2); y += roll * (.35 + .65 * at ** 1.5) + .0035 * np.sin(q * 11 + 5 * t) * t; Q[j, i] = (x * (1 + .10 * roll / .02 * 0), y, z)
        Q[:, :, 1] = gaussian_filter1d(gaussian_filter1d(Q[:, :-1, 1], 1.2, axis=1, mode='wrap'), .8, axis=0, mode='nearest')[:, np.r_[0:na, 0]]; P = Q.reshape(-1, 3); F = grid(Q); n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]).sum(0); F = F if n[1] > 0 else F[:, ::-1]
        l = np.cumsum(np.r_[np.zeros((1, na + 1)), np.linalg.norm(np.diff(Q, axis=0), axis=2)], 0); uv = np.stack(np.broadcast_arrays(a[None] * .14, l), -1).reshape(-1, 2); W = s.pesos(P, (s.M.W[:, IX['Head']] < .6), k=14, suave=.03); W[:, IX['Head']] *= .2; W /= W.sum(1, keepdims=True); j, w = top4(W); return s.cosa(P, F, uv, (.5, .5, .5), 0, j, w)

# ---- texturas de la cara ----
def cara_tex(out):
    A = lambda av, t: np.asarray(Image.open(f'{RB}/{av}/Textures/{t}.tga').convert('RGB')).astype(np.float32) / 255; c = A('Adults/Male_Adult_05', 'm009_head_color'); n = A('Adults/Male_Adult_05', 'm009_head_normal'); c2 = A('Adults/Male_Adult_13', 'm010_head_color'); H, Wd = c.shape[:2]; yy, xx = np.mgrid[0:H, 0:Wd] / 2048.
    lum = c @ [.30, .59, .11]; mx, mn = c.max(2), c.min(2); sat = (mx - mn) / np.maximum(mx, 1e-3); x = abs(xx - .4995)
    borde = np.interp(x, [0, .035, .055, .075, .10, .13, .16, .20], [.357, .358, .368, .398, .405, .388, .350, .28])          # línea de la barba en las mejillas (v)
    zona = 1 / (1 + np.exp(-(yy - borde) * 260)); labio = np.exp(-(((x) / .040) ** 4 + ((yy - .407) / .0115) ** 4)); pelo_ = np.clip((.40 - sat) / .16, 0, 1) + np.clip((.26 - lum) / .10, 0, 1); pelo_ = np.clip(pelo_, 0, 1); m = zona * (1 - labio) * np.clip(gaussian_filter(pelo_, 2.0) * 1.3, 0, 1); m *= yy < .60
    oro = np.stack([np.interp(lum, [0, .25, .55, .85, 1], [.13, .42, .74, .95, 1]), np.interp(lum, [0, .25, .55, .85, 1], [.075, .27, .54, .78, .9]), np.interp(lum, [0, .25, .55, .85, 1], [.04, .125, .29, .52, .68])], -1); r = c * (1 - m[..., None]) + oro * m[..., None]
    ce = np.exp(-(((x - .062) / .046) ** 4 + ((yy - .307 + .10 * (x - .062) ** 1) / .020) ** 4)) * np.clip((.46 - lum) / .16, 0, 1); ce = gaussian_filter(ce, 1.2); r = r * (1 - ce[..., None] * .8) + np.stack([lum * 1.5 + .16, lum * 1.12 + .085, lum * .70 + .03], -1) * ce[..., None] * .8
    sienes = np.clip((x - .13) / .03, 0, 1) * gaussian_filter((yy < .355).astype(np.float32), 8) * np.clip(gaussian_filter(np.clip((.42 - lum) / .16, 0, 1), 5) * 1.3, 0, 1); r = r * (1 - sienes[..., None] * .8) + oro * sienes[..., None] * .8; r = np.clip(r, 0, 1)
    # sin barba (el rey niño): mejilla y mentón de otro avatar con el mismo despliegue, igualando el tono en el borde
    k = (abs(x - .06) < .02) & (abs(yy - .375) < .012); g = np.median(c[k], 0) / np.median(c2[k], 0); lis = np.clip(c2 * g, 0, 1); mb = np.clip(gaussian_filter(zona, 14) * 1.0, 0, 1)[..., None]; nin = r * (1 - mb) + lis * mb
    cut = lambda a, u0, v0, u1, v1, s: Image.fromarray(np.clip(a[int(v0 * 2048):int(v1 * 2048), int(u0 * 2048):int(u1 * 2048)] * 255, 0, 255).astype(np.uint8)).resize(s, Image.LANCZOS)
    I = Image.new('RGB', (1024, 1024), (120, 70, 55)); I.paste(cut(r, .22, .06, .78, .48, (1024, 768)), (0, 0)); I.paste(cut(c, 0, .60, .22, 1., (256, 256)), (0, 768)); I.paste(cut(nin, .325, .34, .675, .55, (640, 256)), (256, 768)); I.save(f'{out}/ana-jinete-cara.webp', quality=78, method=6)
    N_ = Image.new('RGB', (1024, 768), (128, 128, 255)); N_.paste(cut(n, .22, .06, .78, .48, (1024, 768)), (0, 0)); N_.resize((768, 576), Image.LANCZOS).save(f'{out}/ana-jinete-cara-n.webp', quality=82, method=6)
    return m, zona

# ---- pelo ----
def pelo_tex(out, S=2):                        # R brillo del mechón, G pendiente lateral, B profundidad, A cobertura. Cuatro mechones largos (arriba) y ocho cortos de barba (abajo)
    rng = np.random.default_rng(11); W, H = 1024 * S, 1024 * S; val = np.zeros((H, W), np.float32); alf = np.zeros((H, W), np.float32); dep = np.zeros((H, W), np.float32)
    def tira(x0, x1, y0, y1, n, onda, afina, gr, punta):
        w = x1 - x0; h = y1 - y0; ly = np.arange(h)
        lock = rng.uniform(.12, .88, 7); fz = [(rng.uniform(.8, 1.4), rng.uniform(0, 6.3)) for _ in range(3)]
        for q in range(n):
            t = ly / h; c0 = rng.uniform(.06, .94); lk = lock[np.argmin(abs(lock - c0 + rng.normal(0, .05)))]; con = np.clip(t * 1.2, 0, 1) ** 1.3 * rng.uniform(.35, .85) * afina; x = c0 * (1 - con) + (lk + rng.normal(0, .035)) * con; x = x + onda * (.05 * np.sin(6.3 * fz[0][0] * t * 2.1 + fz[0][1] + 2 * lk) + rng.normal(0, .010) * np.sin(6.3 * t * rng.uniform(2, 5) + rng.uniform(0, 6))) * t ** .5; L_ = rng.uniform(punta, 1.0); a0 = rng.uniform(0, .05)
            g = gr * rng.uniform(.6, 1.25) * np.clip((L_ - t) / .28, 0, 1) ** .6; z = q / n; b = np.clip(rng.normal(.62, .16) + .16 * z, .12, 1) * (1 + .10 * np.sin(t * rng.uniform(8, 20) + q)); X = x * w + x0; ok = (t < L_) & (t >= a0) & (g > .15)
            for o in range(-int(gr * 1.6) - 1, int(gr * 1.6) + 2):
                xi = np.floor(X).astype(int) + o; e = (xi + .5 - X) / np.maximum(g, .3); k = np.clip(1.15 - abs(e), 0, 1); u = ok & (xi >= x0 + 1) & (xi < x1 - 1) & (k > .02); yy = ly[u] + y0; xx = xi[u]; kk = k[u]; val[yy, xx] = val[yy, xx] * (1 - kk) + (b * np.sqrt(np.clip(1 - (e * .8) ** 2, 0, 1)))[u] * kk; dep[yy, xx] = dep[yy, xx] * (1 - kk) + z * kk; alf[yy, xx] = np.maximum(alf[yy, xx], kk)
    hs = int(H * .70)
    for i in range(4): tira(W * i // 4, W * (i + 1) // 4, 0, hs, 150, 1.35, (.9, 1.05, .7, 1.1)[i], 3.3, .62)
    for i in range(8): tira(W * i // 8, W * (i + 1) // 8, hs, H, 46, .7, .9, 3.0, .45)
    from scipy.ndimage import zoom; dn = lambda a: a.reshape(H // S, S, W // S, S).mean((1, 3)); a = dn(alf); cv = dn(val * alf) / np.maximum(a, 1e-3); z = dn(dep * alf) / np.maximum(a, 1e-3); wb = gaussian_filter(a, 6) + 1e-3; fill = gaussian_filter(cv * a, 6) / wb; cv = np.where(a > .02, cv, fill); cv = np.clip(cv * (.62 + .38 * z), 0, 1); a = np.clip(a * 1.15, 0, 1); q_ = lambda b: Image.fromarray((b * 255).clip(0, 255).astype(np.uint8)).resize((896, 896), Image.LANCZOS); c_ = q_(cv); Image.merge('RGBA', (c_, c_, c_, q_(a))).save(f'{out}/ana-jinete-pelo.webp', quality=58, alpha_quality=45, method=6)
def tiras(P, N_, U, V, tipo, uvx, seg, ancho=2):  # auxiliar: (n,seg+1,ancho,3) → malla
    n, a, b = P.shape[:3]; i = np.arange(n * a * b).reshape(n, a, b); q = np.stack([i[:, :-1, :-1], i[:, 1:, :-1], i[:, 1:, 1:], i[:, :-1, 1:]], -1).reshape(-1, 4); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])

def melena(rng, n=170, seg=13):                 # tiras en coordenadas de la cortina: uv2 = (u, v), separación en metros (color.r); la posición sale de la superficie animada
    uv, uv2, col, F = [], [], [], []; o = 0
    for q in range(n):
        capa = q / n; u0 = rng.uniform(.0, 1.) if q > 24 else (rng.uniform(0, .10) if q % 2 else rng.uniform(.90, 1.)); an = rng.uniform(.035, .06); L = rng.uniform(.72, 1.0) * (.9 if .15 < u0 < .85 else .82); off = .002 + .030 * capa ** 1.1 + rng.uniform(0, .006); tl = rng.integers(0, 4); A, f, ph = rng.uniform(.006, .013), rng.uniform(1.4, 2.1), rng.uniform(0, 6.3); tw = rng.normal(0, .010); br = rng.uniform(.62, 1.12); des = rng.normal(0, .035)
        for j in range(seg + 1):
            t = j / seg; w = an * (1 - .25 * t); du = des * t * t + A * 2.2 * np.sin(6.3 * f * t + ph) * t ** .6; ho = off * min(1, .25 + t * 2.2) + A * .9 * np.sin(6.3 * f * t + ph + 1.4) * t ** .7 + .004
            for k in range(3): s_ = k / 2 - .5; uv.append(((tl + .5 + s_ * .96) / 4, .70 * (.004 + .992 * t))); uv2.append((u0 + du + s_ * w, t * L)); col.append((np.clip((ho + tw * s_ + .004 * (1 - 4 * s_ * s_)) / .06, 0, 1) * 255, 0 if True else 0, br * 200, 255 * (.45 + .55 * capa)))
        i = o + np.arange((seg + 1) * 3).reshape(seg + 1, 3); q_ = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); F.append(np.concatenate([q_[:, [0, 1, 2]], q_[:, [0, 2, 3]]])); o += (seg + 1) * 3
    return np.array(uv), np.array(uv2), np.array(col).clip(0, 255).astype(np.uint8), np.concatenate(F)

def barba(H, zona, rng, n=620, seg=5):
    """tiras plantadas en la cara donde la textura tiene barba; devuelve malla y gestos (cada tira sigue al punto de piel del que nace)"""
    C_ = H.cara_; V = C_['position']; F = np.asarray(C_['index']).reshape(-1, 3); ov, bo = H.piel_uv; nb = len(ov); F = F[(F < nb).all(1)]; F = F[~bo[F].any(1)]; N_ = normales(V, F); mv = zona[np.clip((ov[:, 1] * 2048).astype(int), 0, 2047), np.clip((ov[:, 0] * 2048).astype(int), 0, 2047)]; x = abs(ov[:, 0] - .4995); v = ov[:, 1]
    mv = mv * (v < .60) * (x < .165) * ~((x < .047) & (abs(v - .407) < .015)); a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) * mv[F].mean(1) ** 2; fr = N_[F].mean(1)[:, 2]; a *= np.where(V[F][..., 1].mean(1) < H.b('Head')[1] - .015, .35, 1.) ; a /= a.sum(); T = rng.choice(len(F), n, p=a); w = rng.dirichlet((1, 1, 1), n); R = (V[F[T]] * w[..., None]).sum(1); nn = nrm((N_[F[T]] * w[..., None]).sum(1)); uvr = (ov[F[T]] * w[..., None]).sum(1); X, Y = uvr[:, 0] - .4995, uvr[:, 1]; ax = abs(X)
    bigote = (Y < .397) & (ax < .052); mosca = (ax < .03) & (Y > .422) & (Y < .442); men = np.exp(-(ax / .055) ** 2) * np.clip((Y - .422) / .04, 0, 1); L = .034 + .062 * men + .022 * np.clip((Y - .40) / .05, 0, 1); L = np.where(ax > .115, .026, L); L = np.where(bigote, .022 + .36 * ax, L); L = np.where(mosca, .035, L); L *= rng.uniform(.75, 1.2, n); s_ = np.sign(X + 1e-6)
    dw = np.array([0, -1., 0]); d0 = nrm(nn * .75 + dw * .8 + np.stack([X * 1.5, 0 * X, .15 + 0 * X], 1)); d1 = nrm(nn * .10 + dw * 1.2 + np.stack([-X * 1.2, 0 * X, .30 * men], 1)); bd0 = nrm(nn * .7 + np.stack([s_ * (.35 + ax * 14), -.55 + 0 * X, .1 + 0 * X], 1)); bd1 = nrm(np.stack([s_ * (.5 + ax * 5), -1.0 + 0 * X, .06 + 0 * X], 1) + nn * .15); d0 = np.where(bigote[:, None], bd0, d0); d1 = np.where(bigote[:, None], bd1, d1); d0 = nrm(d0 + rng.normal(0, .12, (n, 3))); d1 = nrm(d1 + rng.normal(0, .14, (n, 3)))
    t = np.linspace(0, 1, seg + 1); an = np.where(bigote, .010, .0135) * rng.uniform(.8, 1.35, n); side = nrm(np.cross(d0, nn) + rng.normal(0, .15, (n, 3))); P = np.zeros((n, seg + 1, 2, 3)); c = R + nn * -.002; pts = [c]
    for j in range(seg): k = (j + .5) / seg; c = c + nrm(d0 * (1 - k) + d1 * k) * (L / seg)[:, None]; pts.append(c)
    pts = np.stack(pts, 1); wv = rng.uniform(.0012, .0035, n)[:, None] * np.sin(t[None] * rng.uniform(5, 9, n)[:, None] + rng.uniform(0, 6, n)[:, None]) * t[None]; pts += side[:, None] * wv[..., None]
    for k, sg in enumerate((-.5, .5)): P[:, :, k] = pts + side[:, None] * (sg * an[:, None] * (1 - .35 * t[None]))[..., None]
    uv = np.zeros((n, seg + 1, 2, 2)); tl = rng.integers(0, 8, n)
    for k in (0, 1): uv[:, :, k, 0] = ((tl + .03 + .94 * k) / 8)[:, None]; uv[:, :, k, 1] = .702 + .294 * t
    cen = np.array([0, H.b('Head')[1] - .02, H.b('Head')[2] + .045]); vol = nrm(P - cen); nor = nrm(vol * .75 + nn[:, None, None] * .45); br = rng.uniform(.62, 1.12, n); col = np.zeros((n, seg + 1, 2, 4), np.uint8); col[..., 0] = (t[None, :, None] * 255); col[..., 1] = 255; col[..., 2] = (br * 200)[:, None, None]; col[..., 3] = 255 * np.clip(.62 + .5 * t[None, :, None], 0, 1)
    F2 = tiras(P, None, None, None, None, None, seg); kd = cKDTree(V[:nb]); d, i = kd.query(R, k=6); q = 1 / (d + .003); q /= q.sum(1, keepdims=True); mor = []
    for m in H.mor: g = (m[:nb][i] * q[..., None]).sum(1); mor.append(np.repeat(g, (seg + 1) * 2, 0))
    J = np.zeros((P.size // 3, 4), int); J[:, 0] = IX['Head']; w = np.zeros(J.shape); w[:, 0] = 1; return dict(position=P.reshape(-1, 3), normal=nor.reshape(-1, 3), uv=uv.reshape(-1, 2), color=col.reshape(-1, 4), joints=J, weights=w, index=F2.ravel()), mor
