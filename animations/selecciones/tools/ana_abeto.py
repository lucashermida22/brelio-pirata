#!/usr/bin/env python3
"""Abetos de lejos para ana/paisaje.js: fotografía «fir_tree_01» (Poly Haven, CC0) desde 2 lados, 2 ejemplares, con luz blanca uniforme y fondo transparente.
~/venv/bin/python animations/selecciones/tools/ana_abeto.py /ruta/fir_tree_01_1k.blend → assets/ana-abeto.webp (4 vistas de 256×512 en fila)"""
import os, sys, math
import bpy
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ana-abeto.webp'); bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
arb = [o for o in bpy.data.objects if o.type == 'MESH' and o.dimensions.z > 6 and 'trunk' not in o.name]; arb = [o for o in arb if 'LOD0' in o.name] or arb; print([(o.name, tuple(round(x, 1) for x in o.dimensions), o.location[:]) for o in arb]); arb = sorted(arb, key=lambda o: o.name)[:2]
S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 24; S.cycles.use_denoising = False; S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y = 512, 1024; S.render.resolution_percentage = 100; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.cycles.transparent_max_bounces = 24; S.cycles.max_bounces = 3
W = S.world or bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes.clear(); b = W.node_tree.nodes.new('ShaderNodeBackground'); o_ = W.node_tree.nodes.new('ShaderNodeOutputWorld'); b.inputs[0].default_value = (1, 1, 1, 1); b.inputs[1].default_value = 1.; W.node_tree.links.new(b.outputs[0], o_.inputs[0])
for o in bpy.data.objects:
    if o.type == 'LIGHT': o.hide_render = True
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; C = bpy.data.objects.new('c', c); S.collection.objects.link(C); S.camera = C; L = []
for t in arb:
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o is not t
    t.hide_render = False; t.hide_set(False); bpy.context.view_layer.update(); bb = [t.matrix_world @ __import__('mathutils').Vector(v) for v in t.bound_box]; cx, cy = [(min(v[i] for v in bb) + max(v[i] for v in bb)) / 2 for i in (0, 1)]; h = max(v.z for v in bb); w = max(t.dimensions.x, t.dimensions.y); c.ortho_scale = max(h, w * 2) * 1.02; print(t.name, 'alto', h, 'ancho', w)
    for a in (0, math.pi / 2):
        C.location = (cx + math.sin(a) * 40, cy - math.cos(a) * 40, c.ortho_scale / 2 - .05); C.rotation_euler = (math.pi / 2, 0, a); S.render.filepath = f'/tmp/ana/fir/v{len(L)}.png'; bpy.ops.render.render(write_still=True); L.append(Image.open(S.render.filepath).convert('RGBA').resize((256, 512), Image.LANCZOS))
im = Image.new('RGBA', (1024, 512)); [im.paste(v, (i * 256, 0)) for i, v in enumerate(L)]
a = np.asarray(im).copy(); from scipy import ndimage as nd      # el color se extiende bajo lo transparente para que los mipmaps no saquen halo
i = nd.distance_transform_edt(a[..., 3] < 90, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][tuple(i)]; Image.fromarray(a).save(OUT, quality=78, method=6, exact=True); print(os.path.getsize(OUT) // 1024, 'KB')
