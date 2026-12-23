"""Materiales y texturas. Tejidos y madera de Poly Haven (CC0); piel, pantalla y teclado, dibujados aquí."""
import io
import os
import urllib.request
import numba
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
from cuerpo import nrm, sm
from cosas import imprime

CACHE = '/tmp/convocados/tex'
# material → (tejido, metros por repetición, color lineal que lo tiñe, contraste, fuerza del relieve, tamaño, aspereza)
TEJIDOS = {
    'camisa': ('stretch_poplin', .20, (.105, .012, .030), .9, .7, 1024, None),
    'pantalon': ('denim_fabric_03', .26, (.020, .021, .025), 1.1, .9, 1024, None),
    'bata': ('rough_linen', .26, (.022, .030, .058), 1.0, .9, 1024, None),
    'obi': ('crepe_georgette', .20, (.20, .125, .055), 1.0, .9, 512, None),
    'traje': ('terlenka', .24, (.62, .115, .012), 1.0, .9, 1024, None),
    'guante': ('fabric_leather_02', .20, (.060, .062, .068), .8, .8, 512, None),
    'cuero': ('fabric_leather_02', .22, (.022, .014, .010), 1.0, .9, 512, None),
    'camiseta': ('stretch_poplin', .30, (.013, .012, .012), .9, .6, 1024, None),
    'delantal': ('terlenka', .20, (.026, .022, .019), 1.0, .9, 512, None),
    'madera': ('japanese_cedar_planks', .60, (.23, .105, .042), 1.0, .5, 1024, None),
}
IGUAL = {'bata_cuello': ('bata', (.45, .45, .5)), 'traje2': ('traje', (.80, .75, .7)), 'correa': ('obi', (.38, .55, .75)), 'bota': ('guante', (.6, .6, .6))}
# nombre → color lineal, aspereza, metal
LISOS = {
    'pan': ((.62, .40, .20), .8, 0), 'carne': ((.27, .10, .035), .38, 0), 'lechuga': ((.22, .40, .06), .45, 0), 'lombarda': ((.26, .05, .20), .4, 0), 'tomate': ((.55, .045, .02), .25, 0),
    'boton': ((.45, .36, .34), .25, 0), 'metal': ((.62, .62, .64), .28, 1), 'carton': ((.36, .24, .14), .9, 0), 'goma': ((.03, .03, .03), .8, 0),
    'acero': ((.60, .60, .62), .24, 1), 'suela': ((.014, .014, .015), .85, 0), 'taza': ((.055, .060, .065), .22, 0), 'cafe': ((.022, .009, .004), .06, 0), 'aluminio': ((.36, .37, .39), .34, 1),
    'negro': ((.006, .006, .007), .2, 0), 'raton': ((.30, .31, .33), .25, 1), 'blanco': ((.74, .74, .72), .32, 0), 'gris': ((.10, .105, .115), .5, 0),
    'manguera': ((.50, .52, .54), .4, .2), 'manguera_roja': ((.32, .018, .014), .4, 0), 'foco': ((1, .96, .88), .3, 0), 'cristal': ((.95, .62, .22), .04, 0),
}
BRILLA = {'foco': (4, 3.8, 3.4), 'pantalla': 'textura', }


def baja(t, mapa, r='1k'):
    os.makedirs(CACHE, exist_ok=True)
    f = f'{CACHE}/{t}_{mapa}_{r}.jpg'
    if not os.path.exists(f):
        q = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/{r}/{t}/{t}_{mapa}_{r}.jpg', headers={'User-Agent': 'curl/8'})
        open(f, 'wb').write(urllib.request.urlopen(q).read())
    return Image.open(f).convert('RGB')


a_srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
a_lineal = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


def codifica(im, q=88):
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=q, method=4)
    return b.getvalue()


def tejido(n):
    t, m, col, con, rel, S, _ = TEJIDOS[n]
    f = lambda k: np.asarray(baja(t, k).resize((S, S), Image.LANCZOS), np.float32) / 255
    d = a_lineal(f('diff')) @ [.3, .6, .1]
    d = (d / nd.uniform_filter(d, S // 4, mode='wrap')) ** con
    c = a_srgb(np.clip(d[..., None] * np.array(col), 0, 1))
    g = f('nor_gl') * 2 - 1
    g[..., :2] *= rel
    g = nrm(g)
    return codifica(img(c), 86), codifica(img(g * .5 + .5), 90), codifica(img(f('arm')), 82)


@numba.njit(cache=True)
def _pinta(uv, X, F, S, out, z):
    for t in range(len(F)):
        a, b, c = F[t]
        x0, y0, x1, y1, x2, y2 = uv[a, 0] * S, uv[a, 1] * S, uv[b, 0] * S, uv[b, 1] * S, uv[c, 0] * S, uv[c, 1] * S
        D = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(D) < 1e-9:
            continue
        for j in range(max(0, int(min(y0, y1, y2)) - 1), min(S, int(max(y0, y1, y2)) + 2)):
            for i in range(max(0, int(min(x0, x1, x2)) - 1), min(S, int(max(x0, x1, x2)) + 2)):
                u = ((y1 - y2) * (i + .5 - x2) + (x2 - x1) * (j + .5 - y2)) / D
                v = ((y2 - y0) * (i + .5 - x2) + (x0 - x2) * (j + .5 - y2)) / D
                w = 1 - u - v
                m = min(u, v, w)
                if m > -.6 and m > z[j, i]:
                    z[j, i] = min(m, 0)
                    for k in range(X.shape[1]):
                        out[j, i, k] = u * X[a, k] + v * X[b, k] + w * X[c, k]


def ruido(P, esc, sem=0):
    """Ruido de valor suave en 3D."""
    g = np.random.default_rng(sem).random((64, 64, 64)).astype(np.float32)
    return nd.map_coordinates(g, (P * esc + 31.7).reshape(-1, 3).T % 64, order=1, mode='wrap').reshape(P.shape[:-1])


def piel(c, S=1536, tono=(.50, .275, .175)):
    """Piel en las coordenadas de MakeHuman: manchas, venas, nudillos y yemas más rojos, uñas, y poros en el relieve."""
    B, U = c['G']['body'], c['Fuv']
    q = np.stack([B.ravel(), U.ravel()], 1)
    u, inv = np.unique(q, axis=0, return_inverse=True)
    F = inv.reshape(-1, 4)
    F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    uv = c['uv'][u[:, 1]] * [1, -1] + [0, 1]
    P, V = c['P'], c['V']
    rojo = np.zeros(len(V)); una = np.zeros(len(V))
    from cuerpo import normales
    us = np.unique(B); vi = np.full(len(V), -1); vi[us] = np.arange(len(us))
    N = np.zeros_like(V); N[us] = normales(V[us], vi[B])
    for s in 'LR':
        f = nrm(P[f'Finger21_{s}'] - P[f'Hand_{s}'])
        dorso = -np.cross(f, P[f'Finger11_{s}'] - P[f'Finger41_{s}']) * (1 if s == 'R' else -1)
        dorso = nrm(dorso)
        for d in range(5):
            for k in (1, 2, 3):
                p = P[f'Finger{d}{k}_{s}']
                rojo = np.maximum(rojo, np.exp(-(np.linalg.norm(V - p, axis=1) / .013) ** 2) * (N @ dorso > .1) * (.8 if k < 3 else .5))
            y, p3 = P[f'_Finger{d}3_{s}'], P[f'Finger{d}3_{s}']
            rojo = np.maximum(rojo, np.exp(-(np.linalg.norm(V - y, axis=1) / .014) ** 2) * .8)
        rojo = np.maximum(rojo, .35 * np.exp(-(np.linalg.norm(V - (P[f'Hand_{s}'] + P[f'Finger21_{s}']) / 2, axis=1) / .05) ** 2) * (N @ dorso < -.2))
    at = np.concatenate([V, rojo[:, None]], 1)[u[:, 0]]
    out = np.zeros((S, S, 4), np.float32); z = np.full((S, S), -1., np.float32)
    _pinta(uv, at, F.astype(np.int64), S, out, z)
    X, r = out[..., :3], out[..., 3]
    n = lambda e, s: ruido(X, e, s) - .5
    man = .5 * n(28, 1) + .35 * n(75, 2) + .3 * n(190, 3)
    ven = np.exp(-((n(42, 4) + .4 * n(90, 5)) / .035) ** 2)
    col = np.array(tono) * (1 + .22 * man[..., None])
    col = col * (1 - r[..., None] * np.array([.02, .30, .26]) * .8) * (1 + man[..., None] * np.array([.10, -.06, -.04]))
    col = col * (1 - .07 * ven[..., None] * np.array([1.1, .4, .1]))
    h = nd.gaussian_filter(np.random.default_rng(5).random((S, S)).astype(np.float32), 1.1)
    h = np.abs((h - .5) / h.std()) * .6 + nd.gaussian_filter(np.random.default_rng(6).random((S, S)).astype(np.float32), 3.0) * 6 + ruido(X, 330, 7) * 1.2
    gx, gy = np.gradient(h, axis=1), np.gradient(h, axis=0)
    nor = nrm(np.stack([-gx * .16, gy * .16, np.ones_like(gx)], -1))
    arm = np.stack([np.ones_like(r), np.clip(.50 + .16 * man + .02 * h - .05 * r, .3, .8), np.zeros_like(r)], -1)
    return codifica(img(a_srgb(np.clip(col, 0, 1))), 88), codifica(img(nor * .5 + .5), 85), codifica(img(arm).resize((512, 512)), 80)


def pelo_tex(col=(.020, .013, .009)):
    g = np.random.default_rng(2)
    x = nd.gaussian_filter1d(g.random((8, 512)).repeat(32, 0), 8, axis=0)
    c = np.array(col) * (.5 + 1.2 * x)[..., None]
    gx = np.gradient(x, axis=1) * 2.2
    n = nrm(np.stack([-gx, 0 * gx, np.ones_like(gx)], -1))
    return codifica(img(a_srgb(c))), codifica(img(n * .5 + .5)), None


def letra(t, neg=False):
    f = f'/usr/share/fonts/truetype/dejavu/DejaVuSansMono{"-Bold" if neg else ""}.ttf'
    return ImageFont.truetype(f, t) if os.path.exists(f) else ImageFont.load_default(t)


def pantalla():
    im = Image.new('RGB', (1024, 680), (13, 17, 27))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 1024, 40), fill=(24, 30, 44))
    for i, c in enumerate(((255, 95, 86), (255, 189, 46), (39, 201, 63))):
        d.ellipse((18 + i * 26, 13, 32 + i * 26, 27), fill=c)
    d.text((420, 9), 'lerelio.js', font=letra(19), fill=(150, 160, 180))
    L = [('// cinco minutos y lo tengo', 0), ('export function convoca(amigos) {', 1), ('  for (const a of amigos) {', 1), ('    const carta = dora(a.nombre);', 2), ('    lanza(carta, a.mundo);', 2), ('    if (a.cafe) carta.moja();', 3), ('  }', 1), ('  return dragon.pasa({ avisa: false });', 2), ('}', 1), ('', 0), ('// TODO: no mirar atrás', 0), ('const alex = await agua.caliente(41);', 2), ('alex.programa({ hasta: "que se acabe el café" });', 3)]
    C = [(106, 135, 110), (198, 146, 234), (130, 190, 255), (255, 203, 107)]
    for i, (t, c) in enumerate(L):
        d.text((24, 62 + i * 44), f'{i + 1:2d}', font=letra(22), fill=(70, 80, 100))
        d.text((74, 62 + i * 44), t, font=letra(26), fill=C[c])
    return codifica(im, 90)


def teclado():
    im = Image.new('RGB', (1024, 384), (120, 122, 128))
    d = ImageDraw.Draw(im)
    y = 6
    for f, k in enumerate((14, 14, 14, 13, 12, 9)):
        an = [1.] * k
        if f == 5:
            an = [1, 1, 1, 1.3, 5, 1.3, 1, 1, 1.4]
        if f in (2, 3, 4):
            an[0] = an[-1] = {2: 1.5, 3: 1.9, 4: 2.4}[f]
        x, u = 6, (1012 - 6 * k) / sum(an)
        for a in an:
            d.rounded_rectangle((x, y, x + a * u, y + 56), 8, fill=(14, 14, 16))
            if a == 1:
                d.rectangle((x + a * u / 2 - 5, y + 20, x + a * u / 2 + 5, y + 32), fill=(110, 112, 118))
            x += a * u + 6
        y += 62
    return codifica(im)


def material(n, c, quien):
    """→ (dict del material glTF sin índices de textura, {hueco: bytes webp}, metros por repetición)."""
    base = dict(name=n, doubleSided=False)
    pbr = dict(baseColorFactor=[1, 1, 1, 1], metallicFactor=0., roughnessFactor=1.)
    base['pbrMetallicRoughness'] = pbr
    tinte = None
    if n in IGUAL:
        m, tinte = IGUAL[n]
        pbr['baseColorFactor'] = [*tinte, 1]
    else:
        m = n
    if m in TEJIDOS:
        a, b, o = tejido(m)
        pbr['metallicFactor'] = 0.
        return base, dict(color=a, normal=b, orm=o), TEJIDOS[m][1], m
    if n == 'piel':
        a, b, o = piel(c, tono={'alex': (.46, .245, .150), 'alvaro': (.52, .30, .20), 'lucas': (.52, .30, .20), 'jordi': (.215, .105, .058)}.get(quien, (.46, .25, .15)))
        return base, dict(color=a, normal=b, orm=o), 1., n
    if n == 'pelo':
        a, b, _ = pelo_tex({'alvaro': (.045, .028, .016), 'jordi': (.007, .006, .006)}.get(quien, (.014, .010, .008)))
        pbr['roughnessFactor'] = .42
        return base, dict(color=a, normal=b), 1., n
    if n == 'careta':
        pbr['roughnessFactor'] = .55
        return base, dict(color=codifica(imprime(quien), 94)), 1., n
    if n == 'pantalla' and quien == 'alex':
        t = pantalla()
        pbr['roughnessFactor'] = .25
        base['emissiveFactor'] = [1, 1, 1]
        return base, dict(color=t, luz=t), 1., n
    if n == 'teclado':
        pbr['roughnessFactor'] = .55
        return base, dict(color=teclado()), 1., n
    if n == 'pantalla':
        pbr.update(baseColorFactor=[.02, .25, .12, 1], roughnessFactor=.2)
        base['emissiveFactor'] = [.05, .9, .35]
        return base, {}, 1., n
    col, r, me = LISOS[n]
    pbr.update(baseColorFactor=[*col, .16 if n == 'cristal' else 1.], roughnessFactor=r, metallicFactor=float(me))
    if n == 'cristal':
        base['alphaMode'] = 'BLEND'
    if n == 'foco':
        base['emissiveFactor'] = [1, .95, .85]
    return base, {}, 1., n
