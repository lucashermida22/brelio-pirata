#!/usr/bin/env python3
"""Vegetación de ana/paisaje.js: fotografía modelos de Poly Haven (CC0) de lado, con luz blanca uniforme y fondo transparente.
~/venv/bin/python animations/selecciones/tools/ana_vegetacion.py /ruta/modelos [matas|arboles]     (cada modelo en /ruta/modelos/<nombre>/<nombre>.blend, versión 1k)
matas   → assets/ana-matas.webp   (8 celdas de 256 px: 4 de hierba arriba, 4 de matorral abajo)
arboles → assets/ana-arboles.webp (8 vistas de 256×512 en fila: 4 de abeto, 2 de pino y 2 de haya de otoño)"""
import math, os, sys
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy import ndimage as nd
AS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); MOD = sys.argv[1]; QUE = sys.argv[2] if len(sys.argv) > 2 else 'todo'; TMP = '/tmp/ana/veg'; os.makedirs(TMP, exist_ok=True)

def abre(k):
    bpy.ops.wm.open_mainfile(filepath=f'{MOD}/{k}/{k}.blend'); S = bpy.context.scene; S.render.engine = 'CYCLES'; c = S.cycles; c.samples = 32; c.use_denoising = False; c.transparent_max_bounces = 24; c.max_bounces = 3
    S.render.film_transparent = True; S.render.resolution_percentage = 100; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.view_settings.exposure = 0; S.view_settings.gamma = 1
    W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes.clear(); b = W.node_tree.nodes.new('ShaderNodeBackground'); o = W.node_tree.nodes.new('ShaderNodeOutputWorld'); b.inputs[0].default_value = (1, 1, 1, 1); W.node_tree.links.new(b.outputs[0], o.inputs[0])
    for o in bpy.data.objects: o.hide_render = True
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; C = bpy.data.objects.new('c', c); S.collection.objects.link(C); S.camera = C; return S, C
def foto(S, C, n, ang, w, h, f):
    o = bpy.data.objects[n]; o.hide_render = False; o.hide_set(False); bpy.context.view_layer.update(); B = [o.matrix_world @ Vector(v) for v in o.bound_box]; cx, cy = [(min(v[i] for v in B) + max(v[i] for v in B)) / 2 for i in (0, 1)]; z0, z1 = max(0, min(v.z for v in B)), max(v.z for v in B)
    an = max(max(v.x for v in B) - min(v.x for v in B), max(v.y for v in B) - min(v.y for v in B)); alto = max(z1 - z0, an * h / w) * 1.03; C.data.ortho_scale = alto * max(1, w / h); C.location = (cx + math.sin(ang) * 40, cy - math.cos(ang) * 40, z0 + alto / 2); C.rotation_euler = (math.pi / 2, 0, ang)
    S.render.resolution_x, S.render.resolution_y = w * 2, h * 2; S.render.filepath = f'{TMP}/{f}.png'; bpy.ops.render.render(write_still=True); o.hide_render = True; print(n, 'alto', round(z1 - z0, 2), 'marco', round(alto, 2)); return Image.open(S.render.filepath).convert('RGBA').resize((w, h), Image.LANCZOS)
def sangra(im):           # el color se extiende bajo lo transparente para que los mipmaps no saquen halo
    a = np.asarray(im).copy(); i = nd.distance_transform_edt(a[..., 3] < 90, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][tuple(i)]; return Image.fromarray(a)
def guarda(im, f, q): p = os.path.join(AS, f); im.save(p, quality=q, method=6, exact=True); print(f, im.size, os.path.getsize(p) // 1024, 'KB')

R = np.random.default_rng(4)
def monton(vs, n, k0, k1, ancho, cupula, corta=0., f=256):      # junta varios ejemplares en una mata tupida: los de atrás, más oscuros
    H = Image.new('RGBA', (f * 2, f * 2)); L = sorted(({'x': R.uniform(-1, 1), 'z': R.uniform(0, 1)} for _ in range(n)), key=lambda q: q['z'])
    for q in L:
        v = vs[R.integers(len(vs))]; v = v.crop((0, 0, v.width, int(v.height * (1 - corta)))); k = R.uniform(k0, k1) * (1 - cupula * q['x'] ** 2); w, h = max(8, int(f * 2 * k)), max(8, int(f * 2 * k * (1 - corta))); v = v.resize((w, h), Image.LANCZOS)
        if R.random() < .5: v = v.transpose(Image.FLIP_LEFT_RIGHT)
        v = v.rotate(-q['x'] * 14, Image.BICUBIC, center=(w / 2, h)); a = np.asarray(v).astype(np.float32); a[..., :3] *= .62 + .38 * q['z']; v = Image.fromarray(a.astype(np.uint8)); H.alpha_composite(v, (int(np.clip(f + q['x'] * ancho * f - w / 2, 0, f * 2 - w)), f * 2 - h))
    return sangra(H.resize((f, f), Image.LANCZOS))
if QUE in ('matas', 'todo'):
    V = []
    for k, L in (('grass_medium_01', ['grass_medium_01_geonodes_large_b_LOD0', 'grass_medium_01_geonodes_mid_a_LOD0']), ('grass_medium_02', ['grass_medium_02_d', 'grass_medium_02_e']), ('wild_rooibos_bush', ['wild_rooibos_bush_a', 'wild_rooibos_bush_b']), ('searsia_lucida', ['searsia_lucida_c_LOD0', 'searsia_lucida_b_LOD0'])):
        S, C = abre(k); V += [foto(S, C, n, .4, 512, 512, 'm%d' % (len(V) + j)) for j, n in enumerate(L)]
    H = Image.new('RGBA', (1024, 512)); g = V[:4]
    for i, c in enumerate([monton(g[:1] + g[2:3], 16, .42, .62, .72, .3), monton(g[1:3], 11, .45, .8, .62, .35), monton(g[3:], 12, .6, .98, .55, .3), monton(g, 14, .4, .9, .7, .4),
                           monton(V[4:6], 26, .42, .62, .62, .45, .3), monton(V[4:6], 18, .5, .8, .45, .5, .3), monton(V[6:8], 20, .5, .74, .52, .5, .3), monton(V[6:8], 16, .6, .95, .4, .55, .3)]): H.paste(c, (i % 4 * 256, i // 4 * 256))
    guarda(H, 'ana-matas.webp', 80)
if QUE in ('arboles', 'todo'):        # sin el tronco pelado de abajo: en el monte lo tapan las demás copas
    H = Image.new('RGBA', (2048, 512)); i = 0
    for k, corta in (('fir_tree_01', .30), ('pine_tree_01', .24)):
        S, C = abre(k); P = sorted((o for o in bpy.data.objects if o.type == 'MESH' and o.dimensions.z > 6 and 'trunk' not in o.name), key=lambda o: ('LOD0' not in o.name, o.name))[:3 if i == 0 else 2]
        for j, n in enumerate([o.name for o in P] + ([P[0].name] if i == 0 else [])): v = foto(S, C, n, j * 1.3, 384, 768, 'a%d' % i); H.paste(sangra(v.crop((0, 0, 384, int(768 * (1 - corta)))).resize((256, 512), Image.LANCZOS)), (i * 256, 0)); i += 1
    S, C = abre('tree_small_02'); v = [foto(S, C, 'tree_small_02_LOD1', a, 512, 512, 'h%d' % a) for a in (0, 2)]
    for _ in range(2): H.paste(monton(v, 9, .5, .72, .3, .3, .32, 512).resize((256, 512), Image.LANCZOS), (i * 256, 0)); i += 1
    guarda(H, 'ana-arboles.webp', 78)
