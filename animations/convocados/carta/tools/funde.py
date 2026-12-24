"""Junta las tomas de esculpe.mjs en el relieve de cada carta.  python funde.py <carpeta de trabajo> [nombres]
Sale assets/<nombre>.webp: seis dibujos grises en 3 x 2 (normal x, normal y, altura, sombra, desgaste, esmalte), de 768 x 1152 cada uno,
y la foto, que lleva una cara de verdad, en media/convocados/cartas/<nombre>.webp, que git ignora."""
import json, os, sys, subprocess
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as edt, binary_erosion
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(A + '/../../../..'); W, H = 1536, 2304
T = sys.argv[1]; Y, X = np.mgrid[0:H, 0:W].astype('f4')
CARTAS = {c['nombre']: c for c in json.loads(subprocess.check_output(['node', '-e', "const g=require('" + R + "/animations/convocados/guion.json');const s=[];JSON.stringify(g,(k,v)=>{if(k==='carta'&&v)s.push(v);return v});console.log(JSON.stringify(s))"]))}
NOMBRE = dict(alex='ALEX', pol='POL', joan='JOAN', ana='ANA', alvaro='ÁLVARO', mati='MATI', lucas='LUCAS', jordi='JORDI')
FONDO = dict(alex='olas', pol='bloques', joan='tunel', ana='bloques', alvaro='rayos', mati='rayos', lucas='orbitas', jordi='rayos')
FINO = dict(pol=26, joan=26, ana=26)      # los cubos no tienen relieve: se graba su dibujo
sua = lambda x: (lambda k: k * k * (3 - 2 * k))(np.clip(x, 0, 1))

class Pila:
    def __init__(s): s.h = np.zeros((H, W), 'f4'); s.gx = s.h.copy(); s.gy = s.h.copy(); s.es = s.h.copy(); s.foto = np.zeros((H, W, 4), 'f4'); s.marca = s.h.copy()
    def pon(s, m, h, gx=None, gy=None, es=0.):
        if gx is None: gy, gx = np.gradient(h)
        for d, o in ((s.h, h), (s.gx, gx), (s.gy, gy), (s.es, es)): d[m] = o[m] if isinstance(o, np.ndarray) else o
        s.foto[m] = 0

def modelo(P, n, base, grueso, corta=None, espejo=False, fino=5, fuerza=.95):
    a = np.fromfile(f'{T}/{n}.f32', '<f4').reshape(H, W, 10); a = np.nan_to_num(a, posinf=0, neginf=0); m = a[..., 6] > 0; d = a[..., 2]
    if corta is not None: m &= corta(d, m)
    nz = np.sqrt(np.clip(1 - a[..., 0] ** 2 - a[..., 1] ** 2, .02, 1)); gx, gy = -a[..., 0] / nz * fuerza, a[..., 1] / nz * fuerza
    lo, hi = np.percentile(d[m], [3, 99.5]); h = base + grueso * np.clip((d - lo) / (hi - lo), 0, 1) ** .8
    l = np.where(m, a[..., 3], 0); w = G(m.astype('f4'), 1.2) + 1e-4; ly, lx = np.gradient(G(l, 1.2) / w); gx = gx + lx * fino; gy = gy + ly * fino
    k = 1 / np.sqrt(1 + (gx * gx + gy * gy) / 2.4 ** 2); gx, gy = gx * k, gy * k
    foto = m & (a[..., 6] > 99)
    for e in ((0, 1) if espejo else (0,)):
        v = (lambda q: q[:, ::-1]) if e else (lambda q: q); mm = v(m); P.pon(mm, v(h), v(gx) * (-1 if e else 1), v(gy))
        f = v(foto); P.foto[f] = np.concatenate([v(a)[f][:, 7:10], np.ones((f.sum(), 1), 'f4')], 1); P.gx[f] = P.gy[f] = 0

def caja(x0, y0, x1, y1, r): qx, qy = np.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2 + r, np.abs(Y - (y0 + y1) / 2) - (y1 - y0) / 2 + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
cana = lambda d, r: np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1)) * r      # un cordón redondo de radio r
def escamas(t): f = np.floor(Y / t * 2); u = (X / t + .5 * (f % 2)) % 1 - .5; v = Y / t * 2 % 1; q = lambda dv: np.hypot(u if dv == 0 else np.abs(u) - .5, (v + dv) * .5); a, b = q(0), q(1); return np.where(a < .5, a, b)

def campo(que):
    """El fondo: esmalte con dibujo grabado debajo e hilos de metal que lo separan."""
    dx, dy = X - 768, Y - 1120; r = np.hypot(dx, dy); an = np.arctan2(dy, dx)
    if que == 'rayos': n = 28; k = (an / (2 * np.pi) * n) % 1; hilo = np.minimum(k, 1 - k) * 2 * np.pi / n * r; g = 2.2 * np.sin(r / 7 + 3 * np.abs(((an / (2 * np.pi) * n * 2) % 2) - 1) * 6)
    elif que == 'orbitas': rr = np.hypot(dx * .92 + dy * .4, (dy * .92 - dx * .4) * 2.1); hilo = np.abs((rr + 90) % 230 - 115) * .62; g = 1.4 * np.sin(r / 6) + 1.4 * np.sin((dx + dy * .3) / 8)
    elif que == 'olas': e = escamas(230.) * 230; hilo = np.minimum(np.abs(e - 110), np.minimum(np.abs(e - 76), np.abs(e - 42)) + 2); g = 1.6 * np.sin(e / 3.6)
    elif que == 'bloques': u, v = (X - 768 + 96) % 192, (Y - 1120 + 96) % 192; hilo = np.minimum(np.minimum(u, 192 - u), np.minimum(v, 192 - v)); g = 3.2 * (((X // 24 * 7 + Y // 24 * 13 + (X // 24 * (Y // 24))) % 5) / 4); g = G(g, 1.2)
    else: q = np.maximum(np.abs(dx), np.abs(dy)); lq = np.log(np.maximum(q, 20) / 60) / np.log(1.42); hilo = np.minimum(np.abs((lq + .5) % 1 - .5) * q * .35, np.abs(np.abs(dx) - np.abs(dy)) * .7); g = 3 * np.sin(q / 9)
    m = hilo < 5; h = np.where(m, 5 + cana(hilo, 5.5), g); gy, gx = np.gradient(h); return h, gx, gy, np.where(m, 0., 1.)

def letras(txt, alto, ancho, cx, cy, espacio=.04):
    f = ImageFont.truetype(R + '/animations/convocados/vivo/assets/cinzel.ttf', alto)
    try: f.set_variation_by_axes([800])
    except OSError: pass
    I = Image.new('L', (W, H)); d = ImageDraw.Draw(I); an = [d.textlength(c, font=f) for c in txt]; tot = sum(an) + espacio * alto * (len(txt) - 1)
    if tot > ancho: return letras(txt, int(alto * ancho / tot), ancho, cx, cy, espacio)
    x = cx - tot / 2
    for c, w in zip(txt, an): d.text((x, cy), c, font=f, fill=255, anchor='ls'); x += w + espacio * alto
    return np.asarray(I) > 127

def marco(P):
    d = -caja(6, 6, W - 6, H - 6, 84); m = d < 86; s = np.clip(1 - escamas(34.) * 1.7, 0, 1) ** .6 * 9
    h = 54 + np.where(d < 24, cana(d - 12, 13), np.where(d < 64, 2 + s * sua((d - 24) / 5) * sua((64 - d) / 5), cana(d - 74, 11) * .9)); h -= np.clip(10 - d, 0, 10) ** 2 * .12; P.pon(m, h.astype('f4'))

def placa(P, c):
    x0, y0, x1, y1 = 116, 1690, W - 116, 2184; dx = np.abs(X - 768) / (768 - x0); d = -caja(x0, y0, x1, y1, 46) - 0; d = np.minimum(d, Y - y0 - 34 * np.cos(np.clip(dx, 0, 1) * np.pi) - 6)
    m = d > 0; b = np.where(d < 22, cana(d - 11, 12), np.where((d > 32) & (d < 40), cana(d - 36, 4.5), 0)); fondo = (d > 44); gr = .45 * np.sin((X + 60 * np.sin(Y / 70)) / 5) * fondo
    P.pon(m, (64 + b + gr).astype('f4')); P.es[m & fondo] = 1
    t = c['titulo'].upper(); dos = len(t) > 15; L = letras(c['nombre'], 206, 1010, 768, 1928 if not dos else 1922, .06); lineas = [t]
    k = letras(t, 88, 1080, 768, 2076 if not dos else 2070, .05)
    for q, alto, r in ((L, 26, 11), (k, 15, 6)): e = edt(q); h = 66 + alto * (1 - (1 - np.clip(e / r, 0, 1)) ** 2) ** .5; P.pon(q, G(h, .7).astype('f4'))
    e = np.abs(Y - 1974); q = (e < 5 * sua((430 - np.abs(X - 768)) / 300)) & (np.abs(X - 768) > 34); P.pon(q, (66 + cana(e, 5)).astype('f4')); q = np.abs(X - 768) + e < 20; P.pon(q, (66 + (20 - np.abs(X - 768) - e) * .7).astype('f4'))

def cosas(P, n, delante):
    """Lo que no está en ningún modelo: el asador de Jordi y la galleta de Ana."""
    if n == 'jordi' and not delante:
        for y0, y1, r in ((800, 1800, 15), (905, 940, 120), (1560, 1600, 150)): q = (np.abs(X - 1172) < r) & (Y > y0) & (Y < y1); P.pon(q, (40 + (cana(X - 1172, r) if r < 20 else 18 + 8 * sua(np.minimum(np.minimum(Y - y0, y1 - Y), r - np.abs(X - 1172)) / 9))).astype('f4'))
    if n == 'ana' and delante:
        z = np.random.default_rng(4); r = np.hypot(X - 330, Y - 1500); an = np.arctan2(Y - 1500, X - 330); b = 150 + 4 * np.sin(an * 7) + 3 * np.sin(an * 13 + 1); m = (r < b) & (np.hypot(X - 455, Y - 1392) > 62) & (np.hypot(X - 398, Y - 1350) > 48) & (np.hypot(X - 480, Y - 1470) > 40)
        h = 92 + 26 * np.sqrt(np.clip(1 - (r / b) ** 4, 0, 1)) + G(z.standard_normal((H, W)), 7) * 14 + G(z.standard_normal((H, W)), 14) * 34
        for a, q, t in ((.4, .3, 24), (1.7, .72, 27), (2.9, .55, 25), (4., .78, 22), (3.5, .2, 20), (2.3, .85, 20), (4.7, .5, 24)): e = np.hypot(X - 330 - np.cos(a) * q * 140, Y - 1500 - np.sin(a) * q * 140); h = np.maximum(h, np.where(e < t, 112 + np.sqrt(np.clip(t * t - e * e, 0, None)) * .8, 0))
        P.pon(m, h.astype('f4'))

def hace(n):
    P = Pila(); c = CARTAS[NOMBRE[n]]; todo = np.ones((H, W), bool); h, gx, gy, es = campo(FONDO[n]); P.pon(todo, h.astype('f4'), gx, gy, es)
    modelo(P, 'ala', 8, 34, lambda d, m: X < 768, True, 0)
    marco(P); cosas(P, n, False); i = 0
    while os.path.exists(f'{T}/{n}-{i}.f32'): modelo(P, f'{n}-{i}', (44, 66)[i or n not in ('mati', 'lucas', 'jordi', 'ana')], 60, lambda d, m: (Y > 640) & (Y < 2150), fino=FINO.get(n, 6)); i += 1
    cosas(P, n, True); placa(P, c)
    modelo(P, 'cabeza', 62, 96, lambda d, m: (Y < 790) & (np.abs(X - 768) < 360) & (d > np.percentile(d[m & (Y < 640)], 100) - np.where(Y < 430, 2.6, 1.75 - .45 * np.clip((Y - 430) / 250, 0, 1))), fino=0)
    modelo(P, 'garra', 80, 44, lambda d, m: (X < 420) & (Y > 1560) & (Y < 1860), True, 0)
    # el canto de cada pieza coge luz: ahí manda la altura, no la pieza
    h = P.h; hb = G(h, 1.6); sal = np.abs(h - G(h, 3)); k = sua((sal - 3) / 8) * (P.foto[..., 3] == 0); gy, gx = np.gradient(hb); q = 1 / np.sqrt(1 + (gx * gx + gy * gy) / 4); gx, gy = P.gx * (1 - k) + gx * q * k, P.gy * (1 - k) + gy * q * k
    ao = np.ones_like(h)
    for s, f in ((5, .5), (16, .75), (48, .9)): ao *= 1 / (1 + f * np.maximum(0, G(h, s) - h) / s * 2.2)
    cu = lambda s: -(np.gradient(G(gx, s), axis=1) + np.gradient(G(gy, s), axis=0)) * s; g = np.clip(.5 + .85 * cu(1.4) + .8 * cu(4.), 0, 1)
    nz = 1 / np.sqrt(1 + gx * gx + gy * gy); capas = [.5 - .5 * gx * nz, .5 + .5 * gy * nz, np.clip(h / 175, 0, 1), ao, g, P.es]
    ch = lambda q: q.reshape(H // 2, 2, W // 2, 2, *q.shape[2:]).mean((1, 3)); capas = [ch(q) for q in capas]
    lam = np.concatenate([np.concatenate(capas[:3], 1), np.concatenate(capas[3:], 1)], 0); os.makedirs(A + '/../assets', exist_ok=True)
    Image.fromarray((lam * 255 + .5).astype('u1')).save(f'{A}/../assets/{n}.webp', quality=88, method=4)
    f = P.foto; m = f[..., 3] > 0
    if m.any():
        ys, xs = np.where(m); x0, x1, y0, y1 = xs.min() // 8 * 8, xs.max() // 8 * 8 + 8, ys.min() // 8 * 8, ys.max() // 8 * 8 + 8; os.makedirs(R + '/media/convocados/cartas', exist_ok=True)
        q = f[y0:y1, x0:x1]; al = G(q[..., 3], .8); w = al[..., None] + 1e-4; q = np.concatenate([np.clip(G(q[..., :3], (.6, .6, 0)) / np.maximum(G(q[..., 3], .6)[..., None], 1e-3), 0, 1), al[..., None]], 2); Image.fromarray((np.nan_to_num(q) * 255).astype('u1')).save(f'{R}/media/convocados/cartas/{n}.webp', quality=92)
        return [round(float(v), 5) for v in (x0 / W, y0 / H, x1 / W, y1 / H)]

if __name__ == '__main__':
    j = A + '/../assets/cartas.js'; quien = sys.argv[2:] or list(NOMBRE)
    with Pool(min(4, len(quien))) as P: s = dict(zip(quien, P.map(hace, quien)))
    v = json.loads(open(j).read()[15:].rstrip('\n;')) if os.path.exists(j) else {}; v.update({n: dict(foto=q) for n, q in s.items()})
    open(j, 'w').write('export default ' + json.dumps(v) + ';\n')
