"""El puesto de kebab de Jordi, en Mallorca de noche: lo que no se mueve, calculado con Cycles.

uso: python puesto.py <fuentes> <salida> detras|delante|bandeja|ambiente|calor|glb [ancho] [muestras]
  detras    lo que queda detrás de Jordi: asador, pared, cartel y bombillas, sobre transparente → detras.png
  delante   el mostrador con lo que lleva encima, sobre transparente → delante.png
  bandeja   la cebolla de cerca, con el hueco del móvil ya en sombra → bandeja.png
  ambiente  lo que ve Jordi a su alrededor, en 360° → ambiente.hdr
  calor     lo mismo desde donde está la carne, con la resistencia al lado → calor.hdr
  glb       el puesto entero, para verlo por todos lados en la arena → puesto.glb
<fuentes>: cartel.txt (el texto del cartel, no está en el repo), letra.woff (Caveat Brush, OFL) y ph/ (Poly Haven, CC0).
Metros, Y arriba, Jordi en el origen mirando a +Z, igual que en ../acto.js. Necesita bpy 5.3.1, numpy y pillow.
"""
import math
import os
import sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont

FU, SAL, MODO = sys.argv[1:4]
CARNE = f'{SAL}/carne'          # lo que saca carne.py; solo hace falta para glb
ANCHO, MUESTRAS = int((sys.argv + [0] * 6)[4] or 1280), int((sys.argv + [0] * 6)[5] or 48)
CAM = dict(pos=(.10, 1.76, 2.50), mira=(.08, 1.56, 0), fov=52)     # la misma que en ../escena.js: PLACA. Más abierta que el plano, para que sobre por los lados
TAL = dict(pos=(.735, 1.205, 1.40), mira=(.77, 1.0, .85), fov=22)       # de cerca, a la cebolla: BANDEJA en ../escena.js
MOVIL = dict(pos=(.77, 1.012, .85), alza=32, giro=9, medida=(.154, .0085, .073))
ASADOR = (-.42, .60)
R = np.random.default_rng(7)
T = lambda p: Vector((p[0], -p[2], p[1]))
G = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
DEL = bpy.data.collections.new('delante'); S.collection.children.link(DEL)
DET = bpy.data.collections.new('detras'); S.collection.children.link(DET)
MAQ = bpy.data.collections.new('puesto'); S.collection.children.link(MAQ)
NAD = bpy.data.collections.new('testigos'); S.collection.children.link(NAD)       # Jordi y la carne, de bulto: dan sombra y no salen


# ---------- materiales ----------
def mat(n, col=(.5, .5, .5), r=.5, m=0., luz=None, fuerza=1., tex=None, esc=1., tinte=None, rel=1., grano=0., trans=0.):
    if n in bpy.data.materials:
        return bpy.data.materials[n]
    M = bpy.data.materials.new(n); M.use_nodes = True
    N, L = M.node_tree.nodes, M.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    if luz:
        b.inputs['Emission Color'].default_value = (*luz, 1); b.inputs['Emission Strength'].default_value = fuerza
    if trans:
        b.inputs['Subsurface Weight'].default_value = trans; b.inputs['Subsurface Radius'].default_value = (.01, .01, .005)
    if grano:
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = grano; t.inputs['Detail'].default_value = 6
        c = N.new('ShaderNodeMapRange'); c.inputs['To Min'].default_value = max(.05, r - .12); c.inputs['To Max'].default_value = min(1, r + .16)
        L.new(t.outputs['Fac'], c.inputs['Value']); L.new(c.outputs[0], b.inputs['Roughness'])
    if tex:
        uv = N.new('ShaderNodeUVMap'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / esc,) * 3
        L.new(uv.outputs[0], mp.inputs[0])

        def im(k, cs):
            t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{FU}/ph/tex/{tex}_{k}.jpg', check_existing=True); t.image.colorspace_settings.name = cs
            L.new(mp.outputs[0], t.inputs[0]); return t.outputs[0]
        c = im('Diffuse', 'sRGB')
        if tinte:
            x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = (*tinte, 1)
            L.new(c, x.inputs[6]); c = x.outputs[2]
        L.new(c, b.inputs['Base Color']); L.new(im('Rough', 'Non-Color'), b.inputs['Roughness'])
        nm = N.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = rel; L.new(im('nor_gl', 'Non-Color'), nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
    return M


INOX = mat('inox', (.62, .60, .57), .26, 1., grano=9)
NEGRO = mat('negro', (.02, .02, .022), .5)


# ---------- formas ----------
def malla(n, V, F, m, col=DET, uv=None, liso=False):
    d = bpy.data.meshes.new(n); d.from_pydata([T(v) for v in V], [], [list(map(int, f)) for f in F])
    if uv is not None:
        l = d.uv_layers.new(name='UVMap'); ix = np.empty(len(d.loops), int); d.loops.foreach_get('vertex_index', ix); l.data.foreach_set('uv', np.asarray(uv, float)[ix].ravel())
    if liso:
        d.shade_smooth()
    o = bpy.data.objects.new(n, d); d.materials.append(m); col.objects.link(o); return o


def caja(c, t, m, col=DET, giro=0., canto=.004):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object
    o.scale = (t[0], t[2], t[1]); o.location = T(c); o.rotation_euler[2] = giro
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if canto:
        b = o.modifiers.new('b', 'BEVEL'); b.width = canto; b.segments = 2
    o.data.materials.append(m)
    for q in o.users_collection:
        q.objects.unlink(o)
    col.objects.link(o); return o


def torno(perfil, m, p=(0, 0, 0), n=48, col=DET, liso=True, f=None):
    P = np.array(perfil, float); a = np.arange(n) / n * 2 * np.pi
    V = np.stack([np.outer(P[:, 0], np.sin(a)), np.repeat(P[:, 1:2], n, 1), np.outer(P[:, 0], np.cos(a))], -1).reshape(-1, 3)
    if f:
        V = f(V)
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(P) - 1) for i in range(n)]
    return malla('torno', V + np.array(p), F, m, col, liso=liso)


def tubo(C, r, m, n=8, col=DET):
    C = np.array(C, float); t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); r = np.broadcast_to(r, len(C))
    u = np.cross(t, [.13, .2, .97]); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(t, u); a = np.arange(n) / n * 2 * np.pi
    V = (C[:, None] + r[:, None, None] * (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None])).reshape(-1, 3)
    return malla('tubo', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(C) - 1) for i in range(n)], m, col, liso=True)


def luz(tipo, p, w, col=(1, .62, .30), tam=.1, hacia=None, **k):
    d = bpy.data.lights.new('l', tipo); d.energy = w; d.color = col
    if tipo == 'AREA':
        d.size = tam
    else:
        d.shadow_soft_size = tam
    for q, v in k.items():
        setattr(d, q, v)
    o = bpy.data.objects.new('l', d); o.location = T(p); S.collection.objects.link(o)
    if hacia:
        o.rotation_euler = (T(hacia) - T(p)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


def guirnalda(a, b, n, cae=.25, m=None, r=.026, col=MAQ):
    a, b = np.array(a, float), np.array(b, float); t = np.linspace(0, 1, 40)[:, None]
    C = a + (b - a) * t - np.array([0, 1, 0]) * cae * 4 * t * (1 - t); tubo(C, .004, NEGRO, 6, col)
    for k in (np.arange(n) + .5) / n:
        p = a + (b - a) * k - np.array([0, 1, 0]) * cae * 4 * k * (1 - k)
        torno([(0, -.052), (.012, -.05), (r, -.026), (r * .9, -.008), (.011, .012), (.011, .012)], BOMB, p - [0, .035, 0], 16, col); torno([(.012, 0), (.012, .035), (0, .036)], NEGRO, p - [0, .03, 0], 10, col)


BOMB = mat('bombilla', (1, .8, .5), .3, luz=(1, .56, .22), fuerza=42)


# ---------- el mostrador ----------
def mostrador():
    c = DEL
    caja((.35, .9, .80), (3.6, .04, 1.10), INOX, c, canto=.006); caja((.35, .45, 1.32), (3.6, .9, .03), INOX, c)
    x0 = ASADOR[0]
    # bandejas hundidas, con su borde
    for x, m, n, la, an, col in ((.02, 'lechuga', 620, .05, .010, (.24, .42, .07)), (.27, 'tomate', 0, 0, 0, (.55, .045, .015)), (.52, 'lombarda', 700, .045, .004, (.28, .045, .20)), (.77, 'cebolla', 420, .05, .006, (.72, .62, .52))):
        z, w, l, h = .84, .22, .34, .07
        caja((x, .925, z), (w, .006, l), INOX, c, canto=.001)
        for s in (1, -1):
            caja((x, .92 + h / 2, z + s * l / 2), (w, h, .005), INOX, c, canto=.001); caja((x + s * w / 2, .92 + h / 2, z), (.005, h, l), INOX, c, canto=.001)
            caja((x, .92 + h, z + s * (l / 2 + .006)), (w + .03, .005, .018), INOX, c, canto=.002); caja((x + s * (w / 2 + .006), .92 + h, z), (.018, .005, l + .03), INOX, c, canto=.002)
        M = mat(m, col, .34, trans=.2)
        if n:
            V, F = [], []
            for _ in range(n):
                u, v = R.uniform(-.5, .5, 2); p = np.array([x + u * (w - .05), .955 + .042 * (1 - 2 * u * u - 2 * v * v) + R.uniform(-.012, .016), z + v * (l - .05)])
                t = np.linspace(-.5, .5, 7); k = R.uniform(.5, 2.6); L = la * R.uniform(.6, 1.3); a = R.uniform(0, 6.28); e = R.normal(0, .35)
                q = np.stack([np.sin(t * k) / k * L, (1 - np.cos(t * k)) / k * L * .6 * R.choice([-1, 1]) + e * t * L, 0 * t], -1); q[:, 2] += np.sin(t * 9 + a) * .002
                ro = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); an_ = np.array([0, R.uniform(-.4, .4), 1]) * an / 2
                o = len(V); V += list((q + an_) @ ro.T + p) + list((q - an_) @ ro.T + p); F += [(o + i, o + i + 1, o + 8 + i, o + 7 + i) for i in range(6)]
            malla(m, V, F, M, c, liso=True)
        else:                              # rodajas y gajos de tomate
            for _ in range(75):
                u, v = R.uniform(-.5, .5, 2); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); o = bpy.context.object; o.scale = R.uniform(.012, .024, 3) * [1.2, 1, .6]
                o.location = T((x + u * (w - .06), .952 + .035 * (1 - 2 * u * u - 2 * v * v) + R.uniform(-.01, .014), z + v * (l - .06))); o.rotation_euler = R.uniform(0, 6, 3); o.data.materials.append(M); bpy.ops.object.shade_smooth()
                for q in o.users_collection:
                    q.objects.unlink(o)
                c.objects.link(o)
    # botes de salsa
    for x, z, col in ((1.02, .78, (.80, .70, .48)), (1.13, .86, (.60, .02, .012)), (1.04, .95, (.80, .70, .48))):
        m = mat(f'bote{col[0]}', col, .32, trans=.3)
        torno([(0, .921), (.030, .921), (.036, .930), (.036, 1.045), (.034, 1.066), (.025, 1.078)], m, (x, 0, z), 40, c); torno([(.028, 1.076), (.027, 1.092), (.013, 1.100), (.007, 1.138), (.0035, 1.152), (0, 1.153)], m, (x, 0, z), 28, c)
    # base del asador y migas
    caja((x0, .945, ASADOR[1]), (.60, .05, .50), INOX, c, canto=.012); torno([(0, .972), (.03, .972), (.03, 1.0)], INOX, (x0, 0, ASADOR[1]), 24, c)
    for _ in range(70):
        p = R.normal(0, 1, 2) * [.20, .13]; caja((x0 + p[0] + .05, .974 if abs(p[0] + .05) < .28 and abs(p[1]) < .23 else .924, ASADOR[1] + p[1]), R.uniform(.004, .013, 3) * [1.5, .5, 1], mat('miga', (.22, .08, .03), .4), c, R.uniform(0, 3), .001)


def maquina():
    """Pantalla, quemadores y techo del asador: por detrás de la carne, a la izquierda."""
    x0, z0 = ASADOR; a = math.radians(-52)                # hacia dónde mira la pantalla, vista desde la carne
    d = np.array([math.sin(a), 0, -math.cos(a) * .55]); d /= np.linalg.norm(d); u = np.cross([0, 1, 0], d); g = math.atan2(-u[2], u[0])
    c = np.array([x0, 0, z0]) + d * .33
    caja(c + [0, 1.36, 0], (.50, .80, .05), INOX, MAQ, g, .01)
    for s in (1, -1):
        caja(c + u * s * .27 - d * .07 + [0, 1.36, 0], (.012, .80, .19), INOX, MAQ, g - s * .4, .003)
    BR = mat('brasa', (.05, .01, .005), .8, luz=(1, .11, .008), fuerza=2.0)
    for k in range(3):
        y = 1.13 + k * .25; caja(c - d * .028 + [0, y, 0], (.44, .21, .012), NEGRO, MAQ, g); caja(c - d * .036 + [0, y, 0], (.40, .165, .004), BR, MAQ, g, 0)
        for q in np.linspace(-.19, .19, 9):
            tubo([c + u * q - d * .042 + [0, y - .09, 0], c + u * q - d * .042 + [0, y + .09, 0]], .0022, NEGRO, 6, MAQ)
        for q in (-.05, 0, .05):
            tubo([c - u * .21 - d * .046 + [0, y + q, 0], c + u * .21 - d * .046 + [0, y + q, 0]], .0022, INOX, 6, MAQ)
    caja((x0 - .04, 1.79, z0 - .05), (.56, .06, .48), INOX, MAQ, 0, .014); caja((x0 - .04, 1.835, z0 - .05), (.40, .04, .32), INOX, MAQ, 0, .014); torno([(0, 1.60), (.014, 1.60), (.014, 1.77), (0, 1.77)], INOX, (x0, 0, z0), 20, MAQ)


def cartel():
    W, H = 2048, 960
    f = Image.open(f'{FU}/ph/tex/dark_planks_Diffuse.jpg').convert('L').resize((2048, 2048)).crop((0, 340, 2048, 1300))
    a = np.asarray(f, np.float32) / 255; a = (a / a.mean() - 1) * .55 + 1
    im = Image.fromarray(np.uint8(np.clip(a[..., None] * [46, 30, 20], 0, 255))); d = ImageDraw.Draw(im); oro, crema = (168, 122, 52), (232, 208, 164)
    d.rectangle((46, 40, W - 47, H - 41), outline=oro, width=5)
    for x in (92, W - 92):
        for y in (86, H - 86):
            for k in (-1, 0, 1):
                d.ellipse((x + k * 20 - 7, y - k * 14 - 7, x + k * 20 + 7, y - k * 14 + 7), fill=oro)
            d.line((x - 24, y - 16, x + 24, y + 16), fill=oro, width=5)
    t = open(f'{FU}/cartel.txt', encoding='utf8').read().strip().split('\n') if os.path.exists(f'{FU}/cartel.txt') else ['Kebab']
    c = Image.new('L', (W * 2, H * 2)); q = ImageDraw.Draw(c); n = 10
    L = lambda n: ImageFont.truetype(f'{FU}/letra.woff', n)
    while max(q.textlength(x, font=L(n + 4)) for x in t) < W * 2 * .84 and (n + 4) * .98 * len(t) < H * 2 * .84:
        n += 4
    for i, x in enumerate(t):
        q.text((W, H + (i - (len(t) - 1) / 2) * n * .90), x, font=L(n), fill=255, anchor='mm')
    c = np.asarray(c.resize((W, H), Image.LANCZOS), np.float32) / 255 * np.clip(.80 + .35 * (a - .75), .6, 1)      # la pintura deja ver la veta
    im = np.asarray(im, np.float32); im = im * (1 - c[..., None]) + np.array(crema) * c[..., None]; Image.fromarray(np.uint8(im)).save(f'{SAL}/cartel.png')
    m = mat('cartel', r=.55); b = m.node_tree.nodes['Principled BSDF']; i = m.node_tree.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{SAL}/cartel.png'); m.node_tree.links.new(i.outputs[0], b.inputs['Base Color'])
    x, y, z, w, h = -.10, 2.235, -.42, 1.36, .6375
    malla('cartel', [(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z)], [(0, 1, 2, 3)], m, MAQ, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    ma = mat('marco', tex='dark_planks', esc=.5, tinte=(.42, .24, .13))
    caja((x, y, z - .022), (w, h, .036), ma, MAQ)
    for s in (1, -1):
        caja((x, y + s * (h / 2 + .012), z), (w + .07, .032, .05), mat('listón', (.055, .028, .014), .5), MAQ); caja((x + s * (w / 2 + .012), y, z), (.032, h, .05), mat('listón'), MAQ)
        tubo([(x + s * .55, y + h / 2, z), (x + s * .55, TECHO, z - .16)], .006, NEGRO, 8, MAQ)
    luz('AREA', (x, y + .42, z + .55), 9, (1, .66, .34), .5, (x, y, z))


# ---------- guiños mallorquines ----------
def letrero(n, W, H, lineas, fondo, tinta, roto=0.):
    """Un dibujo con letras hechas a mano; con fondo None, solo la pintura (el resto, transparente)."""
    im = Image.new('L', (W, H)); q = ImageDraw.Draw(im)
    for t, y, k in lineas:
        q.text((W / 2, y * H), t, font=ImageFont.truetype(f'{FU}/letra.woff', int(k * H)), fill=255, anchor='mm')
    a = np.asarray(im, np.float32) / 255
    if roto:
        z = np.asarray(Image.fromarray(R.random((H // 5, W // 5)).astype(np.float32)).resize((W, H), Image.BICUBIC)); a = a * np.clip((z - roto) * 6, .25, 1)
    p = f'{SAL}/{n}.png'; Image.fromarray(np.uint8(np.dstack([np.full((H, W, 3), tinta, np.float32), a[..., None] * 255]) if fondo is None else np.clip(np.array(fondo) * (1 - a[..., None]) + np.array(tinta) * a[..., None], 0, 255))).save(p); return p


def con_dibujo(n, p, r=.7, transparente=False):
    m = mat(n, r=r); N, L = m.node_tree.nodes, m.node_tree.links; i = N.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(p); L.new(i.outputs[0], N['Principled BSDF'].inputs['Base Color'])
    if transparente:
        L.new(i.outputs[1], N['Principled BSDF'].inputs['Alpha'])
    return m


def pintada():
    m = con_dibujo('pintada', letrero('pintada', 1200, 1000, [('TOURIST', .22, .30), ('GO HOME', .52, .30), ('(después del kebab)', .82, .13)], None, (214, 40, 30), .16), .6, True)
    x, y0, y1, z0, z1 = X0 - .0045, 1.86, 2.30, .30, -.56; malla('pintada', [(x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0)], [(0, 1, 2, 3)], m, MAQ, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])


def precios():
    m = con_dibujo('precios', letrero('precios', 1000, 760, [('KEBAB', .17, .22), ('guiri  14 €', .48, .23), ('mallorquín  4 €', .79, .23)], (22, 25, 23), (235, 230, 214), .10), .8)
    c, w, h, g, a = np.array([.80, 1.13, .42]), .46, .35, -.10, .16
    q = lambda u, v, e=0: c + np.array([math.cos(g) * u + math.sin(g) * (e - v * math.sin(a)), v * math.cos(a), -math.sin(g) * u + math.cos(g) * (e - v * math.sin(a))])
    malla('precios', [q(-w / 2, -h / 2, .004), q(w / 2, -h / 2, .004), q(w / 2, h / 2, .004), q(-w / 2, h / 2, .004)], [(0, 1, 2, 3)], m, DEL, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    malla('trasera', [q(w / 2, -h / 2, -.004), q(-w / 2, -h / 2, -.004), q(-w / 2, h / 2, -.004), q(w / 2, h / 2, -.004)], [(0, 1, 2, 3)], NEGRO, DEL)
    ma = mat('listón claro', (.26, .13, .05), .5)
    for A, B in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        tubo([q(A[0] * w / 2, A[1] * h / 2), q(B[0] * w / 2, B[1] * h / 2)], .013, ma, 6, DEL)
    tubo([q(0, h / 2 - .02, -.01), (c[0], .925, c[2] - .16)], .010, ma, 6, DEL)


def colgados():
    """Una sobrassada y una ensaimada, colgadas del cartel."""
    x, z = .33, -.40; so = mat('sobrassada', (.36, .035, .012), .38, trans=.1, grano=60); y = np.linspace(0, 1, 26)
    torno([(.0005, 1.86), (.008, 1.855)] + [(.036 * math.sin(math.pi * t) ** .45 * (1 + .10 * math.sin(t * 17)) + .003, 1.85 - .27 * t) for t in y[1:-1]] + [(0, 1.578)], so, (x, 0, z), 28, MAQ); tubo([(x, 1.85, z), (x, 1.93, z)], .003, mat('cuerda', (.6, .5, .35), .9), 6, MAQ)
    for t in (.25, .5, .75):
        torno([(.0385, 1.85 - .27 * t - .002), (.040, 1.85 - .27 * t), (.0385, 1.85 - .27 * t + .002)], mat('cuerda'), (x, 0, z), 28, MAQ)
    en = mat('ensaimada', (.62, .34, .11), .55, trans=.15); a = np.linspace(0, 1, 260); X, Y, Z = .575, 1.735, -.38; g = a * 2 * math.pi * 3.1; ra = .012 + .098 * a
    tubo(np.stack([X + ra * np.cos(g), Y + ra * np.sin(g), Z + .020 * (1 - a)], 1), .021 * np.minimum(1, (1 - a) * 9 + .3) * (1 + .05 * np.sin(a * 90)), en, 14, MAQ)
    n = 900; k = R.uniform(0, 1, n) ** .6; th = R.uniform(0, 6.28, n)                   # azúcar glas
    P = [(X + .112 * k[i] * math.cos(th[i]), Y + .112 * k[i] * math.sin(th[i]), Z + .036 + R.uniform(-.008, .002)) for i in range(n)]; s = .0018
    malla('azucar', [np.array(p) + d for p in P for d in ((-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0))], [tuple(range(4 * i, 4 * i + 4)) for i in range(n)], mat('azucar', (.95, .92, .86), .8), MAQ)
    tubo([(X, Y + .10, Z), (X, 1.93, Z)], .003, mat('cuerda'), 6, MAQ)


def siurell(x, z, y=.921, k=1.):
    """Un siurell: barro blanco con trazos rojos y verdes, sombrero y su pito."""
    bl, ro_, ve = mat('barro', (.82, .79, .72), .75), mat('rojo', (.62, .03, .02), .6), mat('verde', (.03, .28, .06), .6); e = lambda P: [(a * k, y + b * k) for a, b in P]
    torno(e([(0, 0), (.045, 0), (.047, .006), (.034, .05), (.022, .085), (.026, .11), (.014, .128), (.012, .134)]), bl, (x, 0, z), 32, DEL); torno(e([(0, .130), (.014, .134), (.020, .149), (.016, .166), (0, .170)]), bl, (x, 0, z), 24, DEL)
    torno(e([(.016, .163), (.034, .161), (.035, .165), (.017, .168), (.014, .186), (0, .189)]), bl, (x, 0, z), 28, DEL)
    for s in (1, -1):
        tubo([(x + s * .024 * k, y + .108 * k, z), (x + s * .050 * k, y + .085 * k, z + .012 * k), (x + s * .030 * k, y + .062 * k, z + .026 * k)], .0075 * k, bl, 10, DEL)
    for i, (h, r_) in enumerate(((.02, .0435), (.045, .0362), (.068, .0275), (.100, .0255), (.164, .0355))):
        torno(e([(r_ - .001, h - .0035), (r_ + .0012, h), (r_ - .001, h + .0035)]), (ro_, ve)[i % 2], (x, 0, z), 32, DEL)
    tubo([(x, y + .02 * k, z - .03 * k), (x, y + .012 * k, z - .075 * k)], .009 * k, bl, 10, DEL)


# ---------- el quiosco ----------
def tabla(c, t, col=MAQ, giro=0., m=None):
    """Una tabla con la veta a lo largo, sea cual sea su lado largo."""
    o = caja(c, t, m or mat('madera', tex='dark_planks', esc=.9, tinte=(1.0, .60, .34)), col, giro, .003); d = o.data; e = R.uniform(0, 9, 2); l = int(np.argmax((t[0], t[2], t[1]))); uv = d.uv_layers.active or d.uv_layers.new(name='UVMap')
    for p in d.polygons:
        n = max(range(3), key=lambda k: abs(p.normal[k])); k = [q for q in range(3) if q != n]; k = k if l not in k else [l] + [q for q in k if q != l]
        for i in p.loop_indices:
            v = d.vertices[d.loops[i].vertex_index].co; uv.data[i].uv = (v[k[0]] + e[0], v[k[1]] + e[1])
    return o


X0, X1, Z0, Z1, TECHO = -1.40, 2.10, -.62, 1.30, 2.72


def quiosco():
    """Exento, para poder darle la vuelta: cuatro postes, la pared del asador, el frente del mostrador y las bombillas. Sin techo, que desde arriba se vea a Jordi."""
    for x in (X0, X1):
        for z in (Z0, Z1):
            tabla((x, TECHO / 2, z), (.09, TECHO, .09), DEL if z > 0 and x > 0 else MAQ)
    for z in (Z0, Z1):
        tabla(((X0 + X1) / 2, TECHO, z), (X1 - X0 + .3, .10, .08))
    for x in (X0, X1):
        tabla((x, TECHO + .05, (Z0 + Z1) / 2), (.08, .10, Z1 - Z0 + .3))
    n = 11; h = 2.30 / n
    for k in range(n):                                                # la pared de tablas, detrás del asador
        tabla((X0 - .02 + R.uniform(-.004, .004), .05 + (k + .5) * h, (Z0 + Z1) / 2 - .02), (.022, h - .006, Z1 - Z0), giro=R.normal(0, .001))
    n = 16; w = (X1 - X0) / n
    for k in range(n):
        tabla((X0 + (k + .5) * w, .45, 1.352), (w - .006, .86, .018), DEL)
    for x in (X0 + .02, X1 - .02):
        tabla((x, .45, .82), (.02, .86, 1.0), DEL)
    for z in (.32,):
        tabla(((X0 + X1) / 2, .45, z), (X1 - X0, .86, .02), DEL)
    for a, b, k in (((X0, TECHO - .04, Z1), (X1, TECHO - .04, Z1), 12), ((X0, TECHO - .04, Z0), (X1, TECHO - .04, Z0), 12), ((X0 + .06, TECHO - .12, Z0), (X0 + .06, TECHO - .12, Z1), 6), ((X1, TECHO - .04, Z0), (X1, TECHO - .04, Z1), 6)):
        guirnalda(a, b, k, .16)


def luces():
    x0, z0 = ASADOR
    luz('AREA', (-.9, 2.35, 1.9), 26, (1, .70, .42), .7, (0, 1.4, .1)); luz('AREA', (1.5, 2.5, 1.5), 9, (1, .62, .34), .5, (.1, 1.3, .1)); luz('AREA', (.35, 2.15, 1.5), 9, (1, .80, .58), .6, (.4, .92, .85))
    for x in (X0 + .5, .4, X1 - .5):
        luz('POINT', (x, TECHO - .3, Z0 + .1), 5, tam=.2)
    luz('SPOT', (-.75, 2.55, .75), 60, (1, .62, .32), .1, (X0, 2.0, .05), spot_size=1.1, spot_blend=.8)
    w = S.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.010, .013, .026, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .32


def testigos():
    torno([(0, 1.0), (.15, 1.0), (.18, 1.3), (.16, 1.6), (0, 1.62)], mat('carne_t', (.28, .11, .04), .4), (ASADOR[0], 0, ASADOR[1]), 40, NAD)
    torno([(0, 0), (.2, 0), (.2, .95), (.24, 1.35), (.09, 1.48), (.12, 1.6), (.1, 1.78), (0, 1.8)], mat('jordi_t', (.02, .018, .016), .8), (0, 0, -.02), 32, NAD)


# ---------- salida ----------
def cicles(w, h, n):
    r = S.render; r.engine = 'CYCLES'; c = S.cycles; c.samples = n; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 0; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.threads_mode = 'AUTO'


def movil():
    """Un bulto negro donde va el móvil: deja su sombra; el de verdad se pinta encima."""
    caja((0, 0, 0), np.array(MOVIL['medida']) * .97, NEGRO, DEL, canto=.003); o = DEL.objects[-1]
    o.matrix_world = Matrix.Translation(T(MOVIL['pos'])) @ Matrix.Rotation(math.radians(MOVIL['giro']), 4, 'Z') @ Matrix.Rotation(math.radians(MOVIL['alza']), 4, 'X') @ o.matrix_world


def camara(CAM=CAM, foco=2.45, f=2.4):
    d = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', d); S.collection.objects.link(o); S.camera = o; o.location = T(CAM['pos'])
    o.rotation_euler = (T(CAM['mira']) - T(CAM['pos'])).to_track_quat('-Z', 'Y').to_euler(); d.sensor_fit = 'VERTICAL'; d.angle_y = math.radians(CAM['fov']); d.clip_end = 600
    d.dof.use_dof = True; d.dof.focus_distance = foco; d.dof.aperture_fstop = f
    return o


def saca(f, formato='PNG'):
    s = S.render.image_settings; s.file_format = formato; S.render.filepath = f'{SAL}/{f}'
    if formato == 'PNG':
        s.color_mode = 'RGBA'; s.color_depth = '16'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'None'
    bpy.ops.render.render(write_still=True)


mostrador(); maquina(); cartel(); precios(); colgados(); siurell(1.20, .62, k=1.25); quiosco(); pintada(); luces(); testigos()
for o in NAD.objects:
    o.visible_camera = False
h = round(ANCHO * 9 / 16)
if MODO in ('ambiente', 'calor'):
    cicles(ANCHO, ANCHO // 2, MUESTRAS); o = camara(); d = o.data; d.type = 'PANO'; d.panorama_type = 'EQUIRECTANGULAR'; d.dof.use_dof = False; o.location = T((0, 1.35, .15) if MODO == 'ambiente' else (ASADOR[0], 1.35, ASADOR[1])); o.rotation_euler = (math.pi / 2, 0, -math.pi / 2)      # el centro mira a +X, como lo lee three.js
    for q in [list(NAD.objects)[-1 if MODO == 'ambiente' else 0]]:
        bpy.data.objects.remove(q)
    S.view_settings.view_transform = 'Raw'; saca(MODO + '.hdr', 'HDR')
elif MODO == 'glb':
    # para el motor de la arena: mallas sueltas y materiales sencillos. El pincho y las bombillas, en sus nodos
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rollo import rollo
    for o in list(NAD.objects) + [o for o in bpy.data.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = 0
        for l in list(b.inputs['Roughness'].links):
            if l.from_node.type == 'MAP_RANGE':
                L.remove(l)
    for i in bpy.data.images:
        if i.size[0] > 1024 or i.name.startswith('dark'):
            i.scale(512, 512) if i.name.startswith('dark') else i.scale(1024, round(1024 * i.size[1] / i.size[0]))
    grupos = {}
    for c in (DEL, MAQ, DET):
        for o in c.objects:
            grupos.setdefault('Bombillas' if o.data.materials[0].name == 'bombilla' else 'Puesto', []).append(o)
    for n, G_ in grupos.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in G_:
            o.select_set(True)
        bpy.context.view_layer.objects.active = G_[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = n; bpy.ops.object.transform_apply()
    m = mat('carne', r=.38); N, L = m.node_tree.nodes, m.node_tree.links; i = N.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{CARNE}/carne-color.webp'); i.image.scale(1024, 640); L.new(i.outputs[0], N['Principled BSDF'].inputs['Base Color'])
    V, F, uv = rollo(f'{CARNE}/carne-alto.png', 128, 84); o = malla('Pincho', V, F, m, MAQ, uv, True); o.location = T((ASADOR[0], .998, ASADOR[1]))
    bpy.ops.export_scene.gltf(filepath=f'{SAL}/puesto.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=88, export_apply=True, export_animations=False, use_visible=False)
    print('triángulos', {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}, os.path.getsize(f'{SAL}/puesto.glb'))
elif MODO == 'bandeja':
    movil(); cicles(ANCHO, h, MUESTRAS); camara(TAL, .60, 5.6); saca('bandeja.png')
else:
    cicles(ANCHO, h, MUESTRAS); camara(); S.render.film_transparent = True
    for n, c in dict(detras=MAQ, delante=DEL).items():
        for o in c.objects:
            o.visible_camera = n == MODO
    saca(MODO + '.png')
