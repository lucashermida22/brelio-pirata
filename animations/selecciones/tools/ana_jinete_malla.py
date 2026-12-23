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
    def cara(s):                                # cabeza con topología de escaneo (ana_jinete_cabeza.py); la uv sigue siendo la de la foto del avatar
        import ana_jinete_cabeza as C; s.ix = lambda n: IX[n]; s.foto = f'{RB}/Adults/Male_Adult_05/Textures/m009_head_color.tga'; s.cab = np.zeros(len(s.P0), bool); s.cab[np.unique(s.d['tri'][s.d['mat'] == 1])] = 1; s.cara_, s.mor, s.piel_uv = C.cabeza(s, IX, top4, une); return s.cara_, s.mor
    def ojo(s, n): return s.ojos[n]             # centro del globo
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
    I = Image.new('RGB', (1152, 1152), (120, 70, 55)); I.paste(cut(r, .22, .06, .78, .48, (1152, 864)), (0, 0)); I.paste(cut(nin, .325, .34, .675, .55, (720, 288)), (288, 864)); I.save(f'{out}/ana-jinete-cara.webp', quality=78, method=6)
    N_ = Image.new('RGB', (1024, 768), (128, 128, 255)); N_.paste(cut(n, .22, .06, .78, .48, (1024, 768)), (0, 0)); N_.resize((960, 720), Image.LANCZOS).save(f'{out}/ana-jinete-cara-n.webp', quality=82, method=6)
    return m, zona

# ---- pelo ----
def tiras(P, N_, U, V, tipo, uvx, seg, ancho=2):  # auxiliar: (n,seg+1,ancho,3) → malla
    n, a, b = P.shape[:3]; i = np.arange(n * a * b).reshape(n, a, b); q = np.stack([i[:, :-1, :-1], i[:, 1:, :-1], i[:, 1:, 1:], i[:, :-1, 1:]], -1).reshape(-1, 4); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])

def melena(rng, seg=13, guias=58):
    """tiras en coordenadas de la cortina, en cuatro capas (base tupida, mechones, ralos y pelos sueltos) que siguen a unas guías comunes. uv2 = (u, v); color = separación, fase del mechón, tono, sombra de raíz y capa"""
    uv, uv2, col, F = [], [], [], []; o = 0; gu = np.sort(rng.uniform(-.01, 1.01, guias)); gf, gl, gd, gt = rng.random(guias), rng.uniform(.80, 1., guias), rng.normal(0, .030, guias), rng.normal(0, .16, guias); gh = rng.uniform(-.004, .007, guias)
    for n, an, h0, h1, tl, jun, som in ((190, (.040, .056), .000, .006, (0, 2), .35, .42), (330, (.024, .038), .006, .019, (1, 5), .75, .78), (230, (.018, .030), .014, .028, (4, 7), .85, 1.), (60, (.026, .046), .016, .040, (7, 8), .3, 1.)):
        for q in range(n):
            u0 = (q + rng.random()) / n if q % 6 else rng.choice([rng.uniform(0, .10), rng.uniform(.90, 1.)]); bor = min(u0, 1 - u0); u0 = np.clip(u0, .055, .945) if h0 == 0 else u0; g = np.argmin(abs(gu - u0 + rng.normal(0, .006))); w0 = rng.uniform(*an); L = gl[g] * rng.uniform(.86, 1.) * (1. if .15 < u0 < .85 else .90); k = rng.integers(*tl) if bor > .05 or h0 == 0 else rng.integers(3, 8); off = rng.uniform(h0, h1); tw = rng.normal(0, .006); br = np.clip(.60 + gt[g] + rng.normal(0, .09), .2, 1); de = rng.normal(0, .010); fa = (gf[g] + rng.normal(0, .025)) % 1
            for j in range(seg + 1):
                t = j / seg; ju = jun * t ** 1.3; u = u0 * (1 - ju) + gu[g] * ju + gd[g] * t * t + de * t; ho = max(off + gh[g] * (h0 > 0), 0) * min(1, .20 + t * 2.4) + .004
                for s in (-.5, .5): uv.append(((k + .5 + s * .97) / 8, .698 * t + .001)); uv2.append((u + s * w0 * (1 - .15 * t), t * L)); col.append((np.clip((ho + tw * s + .003 * (1 - 4 * s * s)) / .06, 0, 1) * 255, fa * 255, br * 255, 255 * som * (.88 + gh[g] * 17) * (.50 + .50 * min(1, t * 2.6))))
            i = o + np.arange((seg + 1) * 2).reshape(seg + 1, 2); q_ = np.stack([i[:-1, 0], i[1:, 0], i[1:, 1], i[:-1, 1]], -1); F.append(np.concatenate([q_[:, [0, 1, 2]], q_[:, [0, 2, 3]]])); o += (seg + 1) * 2
    return np.array(uv), np.array(uv2), np.array(col).clip(0, 255).astype(np.uint8), np.concatenate(F)

def barba(H, zona, rng, n=1900, seg=4):
    """tiras plantadas en la cara donde la textura tiene barba; devuelve malla y gestos (cada tira sigue al punto de piel del que nace)"""
    C_ = H.cara_; V = C_['position']; F = np.asarray(C_['index']).reshape(-1, 3); ov, bo = H.piel_uv; nb = len(ov); F = F[(F < nb).all(1)]; F = F[~bo[F].any(1)]; N_ = normales(V, F); mv = zona[np.clip((ov[:, 1] * 2048).astype(int), 0, 2047), np.clip((ov[:, 0] * 2048).astype(int), 0, 2047)]; x = abs(ov[:, 0] - .4995); v = ov[:, 1]
    mv = mv * (v < .60) * (x < .165) * ~((x < .047) & (abs(v - .407) < .015)) * ~((x < .016) & (v < .390)); a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) * mv[F].mean(1) ** 2; fr = N_[F].mean(1)[:, 2]; a *= np.where(V[F][..., 1].mean(1) < H.b('Head')[1] - .015, .35, 1.) ; a /= a.sum(); T = rng.choice(len(F), n, p=a); w = rng.dirichlet((1, 1, 1), n); R = (V[F[T]] * w[..., None]).sum(1); nn = nrm((N_[F[T]] * w[..., None]).sum(1)); uvr = (ov[F[T]] * w[..., None]).sum(1); X, Y = uvr[:, 0] - .4995, uvr[:, 1]; ax = abs(X)
    bigote = (Y < .397) & (ax < .052); mosca = (ax < .03) & (Y > .422) & (Y < .442); men = np.exp(-(ax / .055) ** 2) * np.clip((Y - .422) / .04, 0, 1); L = .034 + .062 * men + .022 * np.clip((Y - .40) / .05, 0, 1); L = np.where(ax > .115, .026, L); L = np.where(bigote, .022 + .36 * ax, L); L = np.where(mosca, .035, L); L *= rng.uniform(.75, 1.2, n); s_ = np.sign(X + 1e-6)
    dw = np.array([0, -1., 0]); d0 = nrm(nn * .75 + dw * .8 + np.stack([X * 1.5, 0 * X, .15 + 0 * X], 1)); d1 = nrm(nn * .10 + dw * 1.2 + np.stack([-X * 1.2, 0 * X, .30 * men], 1)); bd0 = nrm(nn * .7 + np.stack([s_ * (.35 + ax * 14), -.55 + 0 * X, .1 + 0 * X], 1)); bd1 = nrm(np.stack([s_ * (.5 + ax * 5), -1.0 + 0 * X, .06 + 0 * X], 1) + nn * .15); d0 = np.where(bigote[:, None], bd0, d0); d1 = np.where(bigote[:, None], bd1, d1); gz = R[rng.choice(n, 90, replace=False)]; gi = cKDTree(gz * [1, .6, 1]).query(R * [1, .6, 1])[1]; zo = rng.normal(0, 1, (90, 3)); ton = rng.normal(0, .10, 90)[gi]; capa = rng.random(n); L *= .80 + .24 * capa; d0 = nrm(d0 + rng.normal(0, .07, (n, 3))); d1 = nrm(d1 + zo[gi] * .10 + rng.normal(0, .05, (n, 3)) + (gz[gi] - R) * [14, 0, 14])
    t = np.linspace(0, 1, seg + 1); an = np.where(bigote, .0085, .0125) * rng.uniform(.8, 1.3, n) * (1.25 - .45 * capa); side = nrm(np.cross(d0, nn) + rng.normal(0, .30, (n, 3))); P = np.zeros((n, seg + 1, 2, 3)); c = R + nn * -.002; pts = [c]
    for j in range(seg): k = (j + .5) / seg; c = c + nrm(d0 * (1 - k) + d1 * k) * (L / seg)[:, None]; pts.append(c)
    pts = np.stack(pts, 1); wv = .0032 * np.sin(t[None] * (6 + 1.5 * zo[gi, 0])[:, None] + (3 * zo[gi, 1] + rng.normal(0, .35, n))[:, None]) * t[None]; pts += side[:, None] * wv[..., None]
    for k, sg in enumerate((-.5, .5)): P[:, :, k] = pts + side[:, None] * (sg * an[:, None] * (1 - .35 * t[None]))[..., None]
    uv = np.zeros((n, seg + 1, 2, 2)); tl = np.where(capa < .45, rng.integers(0, 4, n), np.where(capa < .88, rng.integers(2, 7, n), rng.integers(6, 8, n))); tl = np.where((ax > .105) | bigote & (capa > .6), np.maximum(tl, rng.integers(3, 7, n)), tl)
    for k in (0, 1): uv[:, :, k, 0] = ((tl + .03 + .94 * k) / 8)[:, None]; uv[:, :, k, 1] = .703 + .295 * t
    cen = np.array([0, H.b('Head')[1] - .02, H.b('Head')[2] + .045]); vol = nrm(P - cen); nor = nrm(vol * .75 + nn[:, None, None] * .45); br = np.clip(.58 + ton + rng.normal(0, .09, n), .15, 1); col = np.zeros((n, seg + 1, 2, 4), np.uint8); col[..., 0] = (t[None, :, None] * 255); col[..., 1] = 255; col[..., 2] = (br * 255)[:, None, None]; col[..., 3] = 255 * np.clip((.62 + .38 * capa)[:, None, None] * (.55 + .60 * t[None, :, None]), 0, 1)
    F2 = tiras(P, None, None, None, None, None, seg); pi = np.where(~bo)[0]; d, i = cKDTree(V[pi]).query(R, k=6); i = pi[i]; q = 1 / (d + .003); q /= q.sum(1, keepdims=True); mor = []
    for m in H.mor: g = (m[:nb][i] * q[..., None]).sum(1); mor.append(np.repeat(g, (seg + 1) * 2, 0))
    J = np.zeros((P.size // 3, 4), int); J[:, 0] = IX['Head']; w = np.zeros(J.shape); w[:, 0] = 1; return dict(position=P.reshape(-1, 3), normal=nor.reshape(-1, 3), uv=uv.reshape(-1, 2), color=col.reshape(-1, 4), joints=J, weights=w, index=F2.ravel()), mor
