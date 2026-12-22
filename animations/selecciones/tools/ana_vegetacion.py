#!/usr/bin/env python3
"""Vegetación de ana/paisaje.js: fotografía modelos de Poly Haven (CC0) de lado, con luz blanca uniforme y fondo transparente, y guarda además hacia dónde mira cada hoja.
~/venv/bin/python animations/selecciones/tools/ana_vegetacion.py /ruta/modelos [matas|arboles]     (cada modelo en /ruta/modelos/<nombre>/<nombre>.blend, versión 1k)
matas   → assets/ana-matas.webp y ana-matas-n.webp     (4×4 celdas: hierba · erizón y boj · abeto, pino, helecho y enebro · flores)
arboles → assets/ana-arboles.webp y ana-arboles-n.webp (8 vistas en fila: 4 de abeto, 2 de pino y 2 de haya de otoño)
Las normales van en el sistema de la carta: rojo = derecha, verde = arriba, azul = hacia la cámara. Pide bpy, scipy, Pillow y OpenEXR."""
import math, os, sys
import bpy, OpenEXR
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy import ndimage as nd
AS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); MOD = sys.argv[1]; QUE = sys.argv[2] if len(sys.argv) > 2 else 'todo'; TMP = '/tmp/ana/veg'; os.makedirs(TMP, exist_ok=True)

CEL = 384
def abre(k):
    bpy.ops.wm.open_mainfile(filepath=f'{MOD}/{k}/{k}.blend'); S = bpy.context.scene; S.render.engine = 'CYCLES'; c = S.cycles; c.samples = 32; c.use_denoising = False; c.transparent_max_bounces = 24; c.max_bounces = 3
    S.render.film_transparent = True; S.render.resolution_percentage = 100; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.view_settings.exposure = 0; S.view_settings.gamma = 1
    W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes.clear(); b = W.node_tree.nodes.new('ShaderNodeBackground'); o = W.node_tree.nodes.new('ShaderNodeOutputWorld'); b.inputs[0].default_value = (1, 1, 1, 1); W.node_tree.links.new(b.outputs[0], o.inputs[0])
    for o in bpy.data.objects: o.hide_render = True
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; C = bpy.data.objects.new('c', c); S.collection.objects.link(C); S.camera = C; bpy.context.view_layer.use_pass_normal = True; S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; return S, C
def foto(S, C, n, ang, w, h, f):
    o = bpy.data.objects[n]; o.hide_render = False; o.hide_set(False); bpy.context.view_layer.update(); B = [o.matrix_world @ Vector(v) for v in o.bound_box]; cx, cy = [(min(v[i] for v in B) + max(v[i] for v in B)) / 2 for i in (0, 1)]; z0, z1 = max(0, min(v.z for v in B)), max(v.z for v in B)
    an = max(max(v.x for v in B) - min(v.x for v in B), max(v.y for v in B) - min(v.y for v in B)); alto = max(z1 - z0, an * h / w) * 1.03; C.data.ortho_scale = alto * max(1, w / h); C.location = (cx + math.sin(ang) * 40, cy - math.cos(ang) * 40, z0 + alto / 2); C.rotation_euler = (math.pi / 2, 0, ang)
    S.render.resolution_x, S.render.resolution_y = w * 2, h * 2; S.render.filepath = f'{TMP}/{f}.exr'; os.path.exists(S.render.filepath) or bpy.ops.render.render(write_still=True); o.hide_render = True; print(n, 'alto', round(z1 - z0, 2), 'marco', round(alto, 2)); return lee(S.render.filepath, ang, w, h)
def lee(f, ang, w, h):      # (color, normal), los dos RGBA con el mismo recorte
    ch = {k: v.pixels for k, v in OpenEXR.File(f, separate_channels=True).channels().items()}; c = lambda p, s: next(v for k, v in ch.items() if k.endswith(p + '.' + s)).astype(np.float32)
    al = c('Combined', 'A'); rgb = np.stack([c('Combined', s) for s in 'RGB'], -1) / np.maximum(al, 1e-3)[..., None]; rgb = np.where(rgb < .0031308, rgb * 12.92, 1.055 * np.clip(rgb, 1e-6, None) ** (1 / 2.4) - .055)
    n = np.stack([c('Normal', s) for s in 'XYZ'], -1); m = np.stack([n[..., 0] * math.cos(ang) + n[..., 1] * math.sin(ang), n[..., 2], n[..., 0] * math.sin(ang) - n[..., 1] * math.cos(ang)], -1); m /= np.maximum(np.linalg.norm(m, axis=-1), 1e-4)[..., None]
    im = lambda a: Image.fromarray((np.clip(np.concatenate([a, al[..., None]], -1), 0, 1) * 255 + .5).astype(np.uint8)).resize((w, h), Image.LANCZOS); return im(rgb), im(m * .5 + .5)
def sangra(im, al=None):    # el color se extiende bajo lo transparente para que los mipmaps no saquen halo
    a = np.asarray(im).copy(); i = nd.distance_transform_edt(a[..., 3] < 90, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][tuple(i)]; return Image.fromarray(a)
def guarda(P, f, q, qn, kn):
    for im, g, c in ((P[0], f + '.webp', q), (P[1].convert('RGB').resize((int(P[1].width * kn), int(P[1].height * kn)), Image.LANCZOS), f + '-n.webp', qn)): p = os.path.join(AS, g); im.save(p, quality=c, method=6, exact=True); print(g, im.size, os.path.getsize(p) // 1024, 'KB')
lienzo = lambda w, h: [Image.new('RGBA', (w, h)) for _ in range(2)]
def pega(H, v, p): [a.paste(b, p) for a, b in zip(H, v)]

R = np.random.default_rng(4)
def monton(vs, n, k0, k1, ancho, cupula, corta=0., f=CEL):      # junta varios ejemplares en una mata tupida: los de atrás, más oscuros
    H = lienzo(f * 2, f * 2); L = sorted(({'x': R.uniform(-1, 1), 'z': R.uniform(0, 1)} for _ in range(n)), key=lambda q: q['z'])
    for q in L:
        P = vs[R.integers(len(vs))]; k = R.uniform(k0, k1) * (1 - cupula * q['x'] ** 2); w, h = max(8, int(f * 2 * k)), max(8, int(f * 2 * k * (1 - corta))); esp = R.random() < .5; at = (int(np.clip(f + q['x'] * ancho * f - w / 2, 0, f * 2 - w)), f * 2 - h)
        for j, v in enumerate(P):
            v = v.crop((0, 0, v.width, int(v.height * (1 - corta)))).resize((w, h), Image.LANCZOS)
            if esp: v = v.transpose(Image.FLIP_LEFT_RIGHT)
            v = v.rotate(-q['x'] * 14, Image.BICUBIC, center=(w / 2, h)); a = np.asarray(v).astype(np.float32)
            if j: a[..., 0] = 255 - a[..., 0] if esp else a[..., 0]; a[..., 0] = np.clip(a[..., 0] + q['x'] * 50, 0, 255)      # el montón entero hace bulto
            else: a[..., :3] *= .55 + .45 * q['z']
            H[j].alpha_composite(Image.fromarray(a.astype(np.uint8)), at)
    return [sangra(h.resize((f, f), Image.LANCZOS)) for h in H]
if QUE in ('matas', 'todo'):
    V = {}
    def trae(k, *L):
        S, C = abre(k)
        for j, n in enumerate(L): V.setdefault(k, []).append(foto(S, C, n, .4 + j, 512, 512, k + str(j)))
        return V[k]
    g1 = trae('grass_medium_01', 'grass_medium_01_geonodes_large_b_LOD0', 'grass_medium_01_geonodes_mid_a_LOD0'); g2 = trae('grass_medium_02', 'grass_medium_02_d', 'grass_medium_02_e'); er = trae('wild_rooibos_bush', 'wild_rooibos_bush_a', 'wild_rooibos_bush_b'); bo = trae('searsia_lucida', 'searsia_lucida_c_LOD0', 'searsia_lucida_b_LOD0')
    ab = trae('fir_sapling', 'fir_sapling_a', 'fir_sapling_b'); pi = trae('pine_sapling_small', 'pine_sapling_small_a', 'pine_sapling_small_b'); he = trae('fern_02', 'fern_02_b', 'fern_02_c'); az = trae('flower_heliophila', 'flower_heliophila_small_LOD0', 'flower_heliophila_medium_LOD0'); am = trae('flower_ursinia', 'flower_ursinia_a_LOD0', 'flower_ursinia_c_LOD0'); di = trae('dandelion_01', 'dandelion_01_a_LOD0', 'dandelion_01_b_LOD0'); vi = trae('periwinkle_plant', 'periwinkle_plant_01_LOD0', 'periwinkle_plant_02_LOD0')
    H = lienzo(CEL * 4, CEL * 4)
    for i, c in enumerate([monton([g1[0], g2[0]], 16, .42, .62, .72, .3), monton([g1[1], g2[0]], 11, .45, .8, .62, .35), monton(g2[1:], 12, .6, .98, .55, .3), monton(g1 + g2, 14, .4, .9, .7, .4),
                           monton(er, 26, .42, .62, .62, .45, .3), monton(er, 18, .5, .8, .45, .5, .3), monton(bo, 20, .5, .74, .52, .5, .3), monton(bo, 16, .6, .95, .4, .55, .3),
                           monton(ab, 2, .9, .98, .08, 0), monton(pi, 3, .8, .98, .12, 0), monton(he, 9, .5, .8, .5, .3), monton(ab, 16, .45, .75, .5, .5),
                           monton(az, 7, .5, .85, .5, .2), monton(am, 9, .4, .7, .6, .2), monton(di, 10, .4, .7, .6, .2), monton(vi, 6, .6, .9, .5, .2)]): pega(H, c, (i % 4 * CEL, i // 4 * CEL))
    guarda(H, 'ana-matas', 66, 50, .5)
if QUE in ('arboles', 'todo'):        # se quita parte del tronco pelado de abajo: en el monte lo tapan las demás matas
    H = lienzo(CEL * 8, CEL * 2); i = 0
    for k, corta, L in (('fir_tree_01', .27, ('fir_tree_01_a_LOD1', 'fir_tree_01_b_LOD1', 'fir_tree_01_c_LOD0')), ('fir_sapling_medium', 0, ('fir_sapling_medium_a_LOD0',)), ('pine_tree_01', .24, ('pine_tree_01_a_LOD1', 'pine_tree_01_b_LOD1'))):
        S, C = abre(k)
        for j, n in enumerate(L): v = foto(S, C, n, j * 1.3, CEL, CEL * 2, 'a%d' % i); pega(H, [sangra(q.crop((0, 0, CEL, int(CEL * 2 * (1 - corta)))).resize((CEL, CEL * 2), Image.LANCZOS)) for q in v], (i * CEL, 0)); i += 1
    for k, n, a, corta in (('island_tree_02', 'island_tree_02_LOD0', .3, 190), ('tree_small_02', 'tree_small_02_LOD1', 2., 270)):       # copas redondas: la vista ocupa todo el ancho y se estira a lo alto
        S, C = abre(k); v = foto(S, C, n, a, 768, 768, 'r' + k); pega(H, [sangra(q.crop((0, 30, 768, 768 - corta)).resize((CEL, CEL * 2), Image.LANCZOS)) for q in v], (i * CEL, 0)); i += 1
    guarda(H, 'ana-arboles', 60, 50, .5)
