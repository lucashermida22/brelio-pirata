"""El ovillo: un solo hilo devanado de verdad, vuelta sobre vuelta. Da la curva del hilo, que index.js pinta con hebras de cerca, y guarda su foto desde fuera en ../assets/<nombre>.webp, para cuando está lejos. Lo llama cosas.py"""
import time
import numpy as np, trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1, maximum_filter1d as mx
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector

# el hilo, en radios del hilo: tres cabos de radio RP a RC del centro, y una vuelta cada PASO. Lo mismo en hebra.wgsl.js
RP, RC, PASO = .56, .46, 5.2
norma = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)

def devana(RH, semilla, tandas, vueltas):
    """Direcciones por las que pasa el hilo, seguidas, y a qué tanda pertenecen: cada tanda da unas vueltas paralelas y cambia de eje."""
    q = np.random.default_rng(semilla); D, T = [], []; antes = None; e = norma(np.array([.2, 1, .1]))
    for c in range(tandas):
        x = norma(np.cross(e, [.31, .22, .92])); y = np.cross(e, x); n = int(q.integers(*vueltas)) if c < tandas - 2 else (6, 4)[c - tandas + 2]; hh = (np.arange(n + 1) - n / 2) * RH * 2.02 + q.uniform(-.08, .08); a = np.linspace(0, n * 2 * np.pi, n * 60, endpoint=False); h = np.interp(a, np.arange(n + 1) * 2 * np.pi, hh) + .010 * np.sin(a * 2.3 + c) + .007 * np.sin(a * 5.1 + 2 * c)
        fase = np.linspace(0, 2 * np.pi, 72, endpoint=False); hace = lambda a, h: norma(np.sqrt(np.maximum(1 - h * h, .05))[..., None] * (np.cos(a)[..., None] * x + np.sin(a)[..., None] * y) + h[..., None] * e)
        if antes is not None:      # empieza por donde menos tuerce
            p0, t0 = antes; ini = hace(fase, np.full(72, h[0])); t1 = norma(hace(fase + .05, np.full(72, h[0])) - ini); lejos = np.arccos(np.clip(ini @ p0, -1, 1)); f = fase[np.argmin(abs(lejos - .8) - 1.4 * (t1 @ t0) - 1.2 * np.sum(norma(ini - p0) * t0, 1))]
            P = hace(a + f, h); p1, t1 = P[0], norma(P[1] - P[0]); L = np.arccos(np.clip(p1 @ p0, -1, 1)) * 1.1; u = np.linspace(0, 1, 16, endpoint=False)[1:, None]; D.append(norma((2 * u**3 - 3 * u**2 + 1) * p0 + (u**3 - 2 * u**2 + u) * t0 * L + (3 * u**2 - 2 * u**3) * p1 + (u**3 - u**2) * t1 * L)); T.append(np.full(15, c - .5))
        else: P = hace(a, h)
        D.append(P); T.append(np.full(len(P), float(c))); antes = (P[-1], norma(P[-1] - P[-2])); e = norma(e * .15 + q.normal(size=3))
    return np.concatenate(D), np.concatenate(T)

def apila(D, T, RH, R0):
    """Cada trozo se apoya en lo que ya hay debajo: así los hilos pasan por encima unos de otros y no se cruzan."""
    n = len(D); R = np.full(n, R0); paso = 30
    for i in range(0, n, paso):
        s = slice(i, min(i + paso, n)); r = np.full(s.stop - i, R0)
        if i > 0:
            a = cKDTree(D[:i]); 
            for j, l in enumerate(a.query_ball_point(D[s], 2 * RH / R0)):
                l = [k for k in l if i + j - k > 12]
                if l: d = np.linalg.norm(D[l] - D[i + j], axis=1) * R[l]; m = np.where(T[l] == T[i + j], 1.62, 1.86) * RH; r[j] = max(r[j], np.max(np.where(d < m, R[l] + np.sqrt(np.maximum(m * m - d * d, 0)) * .92, R0)))
        R[s] = r
        a0 = max(0, i - 24); R[a0:s.stop] = np.maximum(g1(mx(R[a0:s.stop], 5, mode='nearest'), 2.2, mode='nearest'), R[a0:s.stop] * .985)
    return R

def tubo(P, N, RH, L=10):
    t = norma(np.gradient(P, axis=0)); n = norma(N - t * np.sum(N * t, 1)[:, None]); b = np.cross(t, n); an = np.arange(L) / L * 2 * np.pi; dir_ = np.cos(an)[None, :, None] * n[:, None] + np.sin(an)[None, :, None] * b[:, None]; W = P[:, None] + RH * dir_
    i, j = np.meshgrid(np.arange(len(P) - 1), np.arange(L), indexing='ij'); f = lambda i, j: i * L + j % L; F = np.stack([f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j), f(i + 1, j + 1), f(i, j + 1)], -1).reshape(-1, 3); return trimesh.Trimesh(W.reshape(-1, 3), F, process=False), W, dir_, t, n, b

PUNTO = np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('s', '<f4'), ('c', 'u1', 4), ('ao', 'u1', 8)])      # sitio; hacia fuera, y grueso del hilo sobre el mayor del modelo; radios recorridos; color, y (viento · 127 | tinte << 7); cielo por ocho costados
def hace(nombre, RH=.080, semilla=4, tandas=13, vueltas=(7, 10), R0=.66, AN=1536):
    t0 = time.time(); D, T = devana(RH, semilla, tandas, vueltas); R = apila(D, T, RH, R0); m = np.quantile(R, .90); R = np.where(R > m, m + (R - m) * .45, R); P = D * R[:, None]
    # a pasos iguales de hilo
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = int(l[-1] / (1.25 * RH)); x = np.linspace(0, l[-1], n); P = np.stack([np.interp(x, l, g1(P[:, i], 1., mode='nearest')) for i in range(3)], -1); tanda = np.interp(x, l, T)
    esc = 1 / np.quantile(np.linalg.norm(P, axis=1), .97) * (1 - RH); P *= esc; N = norma(P); m, W, dir_, t, nn, b = tubo(P, N, RH); rayo = RayMeshIntersector(m); s = x * esc / RH
    # cuánto cielo ve cada costado del hilo, y qué trozos no se ven desde ningún sitio
    q = np.random.default_rng(1); o = P[:, None] + (RH * 1.03) * np.stack([np.cos(k / 8 * 2 * np.pi) * nn + np.sin(k / 8 * 2 * np.pi) * b for k in range(8)], 1); no = norma(o - P[:, None]); v = norma(q.normal(size=(n, 8, 48, 3))); v = norma(v + no[:, :, None] * 1.001); og = np.broadcast_to(o[:, :, None], v.shape); ao = (~rayo.intersects_any(og.reshape(-1, 3), v.reshape(-1, 3))).reshape(n, 8, 48).mean(-1); ao = g1(ao, .8, axis=0, mode='nearest')
    ve = ao.max(1) > .035; ve = mx(ve.astype(int), 3) > 0; seg = np.where(ve[:-1] | ve[1:])[0]
    pt = np.zeros(n, PUNTO); pt['p'] = P * .5; pt['n'][:, :3] = np.round(nn * 127); pt['n'][:, 3] = 127; pt['s'] = s; pt['c'] = (255, 255, 255, 128); pt['ao'] = np.clip(ao * 255, 0, 255); seg = seg[(seg > 0) & (seg < n - 2)]
    # la foto desde fuera
    AL = AN // 2; lon, lat = np.meshgrid((np.arange(AN) + .5) / AN * 2 * np.pi, (np.arange(AL) + .5) / AL * np.pi); d = np.stack([np.sin(lat) * np.cos(lon), np.cos(lat), np.sin(lat) * np.sin(lon)], -1).reshape(-1, 3); tri = rayo.intersects_first(d * 1.6, -d); da = tri >= 0; k = np.where(da, tri, 0) // 20
    A = P[k]; tt = norma(P[k + 1] - A); dd = d - tt * np.sum(d * tt, 1)[:, None]; aa = A - tt * np.sum(A * tt, 1)[:, None]; a2 = np.maximum(np.sum(dd * dd, 1), 1e-6); b2 = np.sum(dd * aa, 1); x_ = (b2 + np.sqrt(np.maximum(b2 * b2 - a2 * (np.sum(aa * aa, 1) - RH**2), 0))) / a2; X = d * x_[:, None]; w = X - A; u = np.sum(w * tt, 1); nk = norma(nn[k] - tt * np.sum(nn[k] * tt, 1)[:, None]); bk = np.cross(tt, nk); w = w - tt * u[:, None]; an = np.arctan2(np.sum(w * bk, 1), np.sum(w * nk, 1)); sk = s[k] + u / RH
    be = (an - sk * 2 * np.pi / PASO + np.pi / 3) % (2 * np.pi / 3) - np.pi / 3; h = RC * np.cos(be) + np.sqrt(np.maximum(RP**2 - (RC * np.sin(be))**2, 0)); ph = np.arctan2(np.sin(be) * h, np.cos(be) * h - RC); er = np.cos(an)[:, None] * nk + np.sin(an)[:, None] * bk; et = np.cross(tt, er); Nn = np.cos(ph - be)[:, None] * er + np.sin(ph - be)[:, None] * et; Tc = norma(tt + et * (RC * 2 * np.pi / PASO)); Nn = norma(Nn - Tc * np.sum(Nn * Tc, 1)[:, None])
    H = np.where(da, x_ + (h - 1) * RH, .8).reshape(AL, AN); surco = np.clip((h - .60) / .42, 0, 1).reshape(AL, AN); i8 = (an / (2 * np.pi) * 8) % 8; a0 = i8.astype(int); aoo = np.where(da, ao[k, a0] * (1 - i8 + a0) + ao[k, (a0 + 1) % 8] * (i8 - a0), 0).reshape(AL, AN)
    im = np.concatenate([np.dstack([np.where(da[:, None], Nn, d).reshape(AL, AN, 3) * .5 + .5, aoo * (.45 + .55 * surco)]), np.dstack([surco, np.clip((H - .7) / .4, 0, 1), np.repeat((np.round(tanda[k]).reshape(AL, AN, 1) + .5) / 18, 1, 2)[..., :1], np.ones((AL, AN, 1))])], 0); Image.fromarray(np.clip(im * 255 + .5, 0, 255).astype(np.uint8)).save(f'../assets/{nombre}.webp', quality=90, alpha_quality=90, method=4, exact=True)
    print(f'{nombre}: {n} puntos, {len(seg)} a la vista, {s[-1]:.0f} radios; huecos {1 - da.mean():.4f}; radio {np.linalg.norm(P, axis=1).max() + RH:.2f}; {time.time() - t0:.1f} s'); return H, dict(pt=pt, seg=seg, r=RH * .5)
