"""Modelos de las locuras de Ana: busto, silla, enano y microondas de Poly Haven (CC0) → assets/ana-loc.pack y ana-loc-*.webp.
~/venv/bin/python animations/selecciones/tools/ana_locuras.py /tmp/loc/src   (carpetas <modelo>/a.gltf a 1k, bajadas de api.polyhaven.com/files/<modelo>)
Además fabrica el cachirulo del busto y las piernas de baturro del castillo."""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
TIPO = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; ANCHO = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def lee(m):
    G = json.load(open(f'{SRC}/{m}/a.gltf')); B = [open(f"{SRC}/{m}/{b['uri']}", 'rb').read() for b in G['buffers']]
    def acc(i):
        a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; t = np.dtype(TIPO[a['componentType']]); w = ANCHO[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', t.itemsize * w)
        raw = np.frombuffer(B[v['buffer']], np.uint8)[o:]; ix = np.arange(a['count'])[:, None] * s + np.arange(t.itemsize * w)
        return raw[ix].copy().view(t).reshape(a['count'], w)
    return [dict(position=acc(p['attributes']['POSITION']), normal=acc(p['attributes']['NORMAL']), uv=acc(p['attributes']['TEXCOORD_0']), index=acc(p['indices']).ravel()) for p in G['meshes'][0]['primitives']]

def tex(m, tipo, sale, lado, q=82):
    d = f'{SRC}/{m}/textures'; f = [x for x in os.listdir(d) if f'_{tipo}_' in x][0]; f = Image.open(f'{d}/{f}').convert('RGB').resize((lado, lado), Image.LANCZOS)
    f.save(f'{OUT}/ana-loc-{sale}.webp', quality=q, method=6); print(sale, os.path.getsize(f'{OUT}/ana-loc-{sale}.webp') // 1024, 'KB')

def normales(P, I):
    N = np.zeros_like(P); T = I.reshape(-1, 3); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3): np.add.at(N, T[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)

def rejilla(P, cerrada=False):
    """P (nv, nu, 3) → malla con uv; cerrada: la última columna repite la primera"""
    nv, nu, _ = P.shape; i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1)); a = (j * nu + i).ravel()
    I = np.stack([a, a + 1, a + nu, a + 1, a + nu + 1, a + nu], 1).ravel(); Q = P.reshape(-1, 3); N = normales(Q, I)
    if cerrada:
        M = N.reshape(nv, nu, 3); s = M[:, 0] + M[:, -1]; s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9); M[:, 0] = M[:, -1] = s; N = M.reshape(-1, 3)
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); return dict(position=Q, normal=N, uv=np.stack([u.ravel(), v.ravel()], 1), index=I)

def junta(L):
    o = 0; r = {k: [] for k in ('position', 'normal', 'uv', 'index')}
    for g in L:
        for k in ('position', 'normal', 'uv'): r[k].append(g[k])
        r['index'].append(g['index'] + o); o += len(g['position'])
    return {k: np.concatenate(v) for k, v in r.items()}

def ruido(a, b, s):
    r = np.random.default_rng(s); t = 0
    for k in range(5): f = 2 ** k; p = r.random(3) * 6.28; t = t + np.sin(a * f * 1.3 + p[0] + np.sin(b * f * .9 + p[1]) * 1.4) * np.cos(b * f * 1.1 + p[2]) / f ** .8
    return t * .4

def cachirulo(busto):
    """pañuelo doblado en banda, ceñido a la frente del busto, con nudo en la sien y dos puntas"""
    P = busto['position']; cx, cz = -.004, .018; NA, NV = 180, 26
    ang = np.linspace(0, 2 * np.pi, NA + 1); yc = lambda a: .398 + .026 * np.cos(a)
    A = np.arctan2(P[:, 0] - cx, P[:, 2] - cz); Rr = np.hypot(P[:, 0] - cx, P[:, 2] - cz)
    def radio(a, y):
        d = np.abs((A - a + np.pi) % (2 * np.pi) - np.pi); m = (d < .16) & (np.abs(P[:, 1] - y) < .011); return Rr[m].max() if m.any() else .09
    R = np.array([[radio(a, yc(a) + h) for a in ang[:-1:3]] for h in np.linspace(-.026, .026, 7)])
    from scipy.ndimage import gaussian_filter, zoom
    R = gaussian_filter(R, (0.8, 1.2), mode=('nearest', 'wrap')); xs = np.linspace(0, 60, NA + 1) % 60; ys = np.linspace(0, 6, NV)
    i0 = np.floor(xs).astype(int) % 60; f = xs - np.floor(xs); j0 = np.minimum(np.floor(ys).astype(int), 5); g = (ys - j0)[:, None]
    B = (R[j0][:, i0] * (1 - f) + R[j0][:, (i0 + 1) % 60] * f) * (1 - g) + (R[j0 + 1][:, i0] * (1 - f) + R[j0 + 1][:, (i0 + 1) % 60] * f) * g
    a, h = np.meshgrid(ang, np.linspace(-1, 1, NV)); KN = 1.75                                     # ángulo del nudo: sien izquierda
    d = np.abs((a - KN + np.pi) % (2 * np.pi) - np.pi); junto = np.exp(-(d / .30) ** 2); alto = .027 * (1 - .52 * junto)
    pl = np.sin(h * 9 + 1.2 * np.sin(a * 2 + .7) + junto * 3) * .0016 + np.sin(h * 17 + np.sin(a * 3) * 1.8) * .0007 + ruido(a * 4, h * 3, 3) * .0012
    r = B + .0045 * np.sqrt(np.maximum(1 - h ** 6, 0)) + pl * (1 + junto) + junto * .004 - .003 * (np.abs(h) > .97)
    y = yc(a) + h * alto + .0022 * np.sin(a * 5 + 1) ; banda = rejilla(np.stack([cx + np.sin(a) * r, y, cz + np.cos(a) * r], -1), True); banda['uv'] = np.stack([(a * .098).ravel(), (h * .031).ravel()], 1)
    rn = radio(KN, yc(KN)) + .006; c = np.array([cx + np.sin(KN) * rn, yc(KN), cz + np.cos(KN) * rn]); n = np.array([np.sin(KN), 0, np.cos(KN)]); t = np.array([np.cos(KN), 0, -np.sin(KN)]); u = np.array([0, 1., 0])
    s, v = np.meshgrid(np.linspace(0, 2 * np.pi, 49), np.linspace(0, np.pi, 25)); k = 1 + .10 * np.sin(s * 5 + v * 3) + .06 * np.sin(s * 9 - v * 4)
    nudo = rejilla(c + (np.sin(v) * np.cos(s) * .0155 * k)[..., None] * t + (np.cos(v) * .0185)[..., None] * u + (np.sin(v) * np.sin(s) * .0125 * k + .004)[..., None] * n, True); nudo['uv'] = nudo['uv'] * [.09, .05]
    P2 = [banda, nudo]
    for sg, L, inc in ((1, .092, .42), (-1, .074, -.30)):
        w, q = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(0, 1, 40)); an = .006 + .023 * q ** .8; an = an * np.where(q > .82, np.maximum((1 - q) / .18, .02) ** .8, 1)
        cen = c + n * .007 + (q * L)[..., None] * (-u * .93 + t * inc) + (.010 * np.sin(q * 2.6) + .004 * np.sin(q * 7 + sg))[..., None] * n
        P2.append(rejilla(cen + (w * an)[..., None] * (t * .92 + u * inc * .9) + (.0042 * np.sin(w * 5.5 + q * 2 + sg) * (1.1 - q * .5))[..., None] * n)); P2[-1]['uv'] = np.stack([(w * .03 + sg * .2).ravel(), (q * L).ravel()], 1)
    return junta(P2)

def tubo(ejes, radios, nu=72, arr=None, uvs=(1, 1)):
    """tubo por un camino en el plano YZ: ejes (n,3), radios (n,) o (n,2) ancho/fondo; arr(angulo, v) suma relieve"""
    E_ = np.asarray(ejes, float); R = np.asarray(radios, float); R = np.stack([R, R], 1) if R.ndim == 1 else R; T = np.gradient(E_, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    X = np.array([1., 0, 0]); Z = np.cross(X, T); s = np.linspace(0, 2 * np.pi, nu + 1); v = np.linspace(0, 1, len(E_)); S, V = np.meshgrid(s, v); d = arr(S, V) if arr else 0
    P = E_[:, None] + ((R[:, :1] + d) * np.cos(S))[..., None] * X + ((R[:, 1:] + d) * np.sin(S))[..., None] * Z[:, None]
    g = rejilla(P, True); g['uv'] = g['uv'] * uvs; f = g['normal']; q = g['position'] - np.repeat(E_, nu + 1, 0)
    if (f * q).sum(1).mean() < 0: g['index'] = g['index'].reshape(-1, 3)[:, ::-1].ravel(); g['normal'] = -f
    return g

def perfil(y, K): K = np.array(K); return np.interp(y, K[:, 0], K[:, 1])
def suave(y, K):
    from scipy.interpolate import PchipInterpolator
    K = np.array(sorted(K)); return PchipInterpolator(K[:, 0], K[:, 1])(y)

def piernas():
    """metros de verdad del castillo: muslo de 9, pantorrilla de 9,5 y pie de 9; cada pieza cuelga de su articulación"""
    n = 64; y = np.linspace(0, 1, n); M = {}
    # calzón negro: baja de la cadera, ancho, y se frunce en la rodilla
    r = suave(y, [(0, 3.5), (.25, 3.55), (.6, 3.05), (.88, 2.75), (.97, 2.3), (1, 2.0)])
    M['calzon'] = tubo(np.stack([y * 0, 2.0 - y * 12.2, y * 0], 1), r, 90, lambda s, v: ruido(s * 2 // 1 * 0 + np.sin(s) * 2.1, v * 7 + np.cos(s) * 1.7, 5) * .20 + np.sin(s * 22) * .10 * np.clip((v - .72) / .25, 0, 1) + np.sin(v * 46 + np.sin(s * 2) * 2) * .07 * np.exp(-((v - .80) / .14) ** 2), (6, 4))
    # cinta de la rodilla con lazo
    y2 = np.linspace(0, 1, 14); cinta = [tubo(np.stack([y2 * 0, -9.55 - y2 * .75, y2 * 0], 1), 2.22 + .12 * np.sin(y2 * np.pi), 72, lambda s, v: .03 * np.sin(s * 14))]
    for sg in (1, -1):
        a = np.linspace(0, 1, 40); p = np.stack([2.05 + a * .5 + .1 * np.sin(a * 6), -9.95 - a * 2.6 * (1 if sg > 0 else .8), sg * (.15 + a * .75)], 1); w = np.linspace(-1, 1, 9)
        cinta.append(rejilla(p[:, None] + (w[None] * (.26 + .12 * a[:, None]))[..., None] * np.array([.1, .15, 1])))
        th = np.linspace(0, 2 * np.pi, 41); p = np.stack([2.25 + .28 * np.sin(th), -9.9 + .42 * np.sin(th) - .1, sg * (.72 - .72 * np.cos(th))], 1); cinta.append(rejilla(p[:, None] + (w[None] * .30)[..., None] * np.array([.75, .45, 0])))
    M['cinta'] = junta(cinta)
    # media blanca: rodilla, gemelo atrás, tobillo
    ym = np.linspace(0, 1, 72); gem = suave(ym, [(0, .0), (.28, -.42), (.55, -.2), (.85, .05), (1, 0)])
    ra = suave(ym, [(0, 1.75), (.12, 1.82), (.32, 2.10), (.55, 1.72), (.8, 1.16), (.93, 1.10), (1, 1.2)])
    M['media'] = tubo(np.stack([ym * 0, 1.0 - ym * 10.6, gem], 1), ra, 72, lambda s, v: np.sin(s * 40) * .018 + .05 * np.sin(v * 70 + np.sin(s) * 2) * np.exp(-((v - .93) / .05) ** 2) + .02 * ruido(np.sin(s) * 2, v * 9, 8), (40, 60))
    # pie: tobillo en el origen, punta hacia +Z; media por arriba, alpargata y suela de cáñamo
    z = np.linspace(0, 1, 90); L = lambda q: -2.3 + q * 8.9
    alto = suave(z, [(0, .9), (.06, 1.9), (.18, 2.65), (.32, 2.55), (.5, 1.9), (.72, 1.35), (.9, 1.05), (.97, .75), (1, .25)]); an = suave(z, [(0, .55), (.06, 1.05), (.2, 1.30), (.42, 1.28), (.7, 1.72), (.85, 1.58), (.95, 1.0), (1, .35)])
    def pie(esc=1., dy=0., z0=0., z1=1., corte=None):
        q = np.linspace(z0, z1, 44); H = np.interp(q, z, alto) * esc; W = np.interp(q, z, an) * esc; s = np.linspace(0, 2 * np.pi, 57); S, Q = np.meshgrid(s, q); co, si = np.cos(S), np.sin(S)
        X = W[:, None] * np.sign(co) * np.abs(co) ** .8; Y = np.where(si > 0, H[:, None] * np.abs(si) ** .85, -.12 * np.abs(si) ** .5); return X, Y + dy, L(Q)
    base = -2.55
    X, Y, Z = pie(); M['empeine'] = rejilla(np.stack([X, Y + base, Z], -1), True)
    X, Y, Z = pie(1.05, 0, .60, 1.); Y2 = Y + .05; M['alpargata'] = rejilla(np.stack([X, Y2 + base + .02 * np.sin(Z * 14) * np.sin(X * 14), Z * 1.0 + .06], -1), True)
    X, Y, Z = pie(1.06, 0, 0., .20); tal = rejilla(np.stack([X, np.minimum(Y, 1.75) + base, Z - .06], -1), True); M['alpargata'] = junta([M['alpargata'], tal])
    # suela: contorno del pie en rodetes de cáñamo
    q = np.linspace(0, 1, 70); W = np.interp(q, z, an) * 1.10 + .10; cont = np.concatenate([np.stack([W, L(q)], 1), np.stack([-W, L(q)], 1)[::-1]]); cont = np.concatenate([cont, cont[:1]]); cen = np.array([0, 2.0]); v = np.linspace(0, 1, 34); F = []
    for k in v: ab = np.sin((k * 4 % 1) * np.pi) * .10; F.append(np.stack([(cont[:, 0]) * (1 + ab * .5), np.full(len(cont), base - .05 - k * .95), cen[1] + (cont[:, 1] - cen[1]) * (1 + ab * .22)], 1))
    sue = rejilla(np.array(F)); tap = [np.stack([cont[:, 0] * k, np.full(len(cont), base - .05 - e * .95), cen[1] + (cont[:, 1] - cen[1]) * k], 1) for e, k in ((0, .02), (0, 1), (1, 1), (1, .02))]
    sue['uv'] = sue['uv'] * [60, 4]; M['suela'] = junta([sue, rejilla(np.array(tap[:2])), rejilla(np.array(tap[2:]))])
    # cintas negras cruzadas por el empeine y la caña
    tiras = []
    for sg in (1, -1):
        a = np.linspace(0, 1, 160); yy = -2.0 + a * 6.6; giro = sg * (np.pi / 2 - a * np.pi * 2.6) + (0 if sg > 0 else np.pi)
        rr = np.where(yy < 0, 1.42, np.interp(yy, [0, 1, 3, 5], [1.34, 1.22, 1.55, 2.0])); cz = np.where(yy < 0, .9 * (-yy / 2), np.interp(yy, [0, 5], [.02, -.25]))
        p = np.stack([np.cos(giro) * rr, yy, np.sin(giro) * rr + cz + np.where(yy < -.4, (-yy - .4) * .7, 0)], 1); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([np.cos(giro), giro * 0, np.sin(giro)], 1); Bn = np.cross(T, N)
        w = np.linspace(-1, 1, 5); Q = p[:, None] + (w[None] * .17)[..., None] * Bn[:, None] + ((1 - w[None] ** 2) * .05)[..., None] * N[:, None]; c = int(np.searchsorted(yy, .5)); tiras.append((rejilla(Q[:c + 1]), rejilla(Q[c:])))
    M['tiras'], M['tirasc'] = junta([t[0] for t in tiras]), junta([t[1] for t in tiras]); return M        # las del pie giran con el tobillo; las de la caña, con la pierna

if __name__ == '__main__':
    b = lee('marble_bust_01')[0]; m = {'busto': b, 'cachirulo': cachirulo(b), 'silla': lee('plastic_monobloc_chair_01')[0], 'enano': lee('garden_gnome')[0]}
    m['micro'], m['cristal'] = lee('vintage_microwave'); m.update(piernas()); write_pack(f'{OUT}/ana-loc.pack', m)
    for mo, no, la in (('marble_bust_01', 'busto', 1024), ('plastic_monobloc_chair_01', 'silla', 1024), ('garden_gnome', 'enano', 1024), ('vintage_microwave', 'micro', 1024)): tex(mo, 'diff', no, la, 84); tex(mo, 'nor_gl', no + '-n', 512, 86)
    for mo, no in (('garden_gnome', 'enano'), ('vintage_microwave', 'micro'), ('plastic_monobloc_chair_01', 'silla')): tex(mo, 'arm', no + '-o', 512, 80)
