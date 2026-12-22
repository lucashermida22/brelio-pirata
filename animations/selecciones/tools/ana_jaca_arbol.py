"""Árboles de Jaca vistos desde el aire: «tree_small_02» y «jacaranda_tree» (Poly Haven, CC0), con el sol y la cámara del plano.
python ana_jaca_arbol.py /ruta/t.blend malla_LOD vistas /tmp/salida ; con «une /tmp/a /tmp/b … assets» los junta en ana-jaca-arbol.webp
Rojo = luz del sol, verde = luz del cielo, azul = 0; jaca.js pone el color de cada copa."""
import sys, os, math, numpy as np
from PIL import Image
if sys.argv[1] == 'une':
    from scipy import ndimage as nd
    L = [f'{d}/{k}.png' for d in sys.argv[2:-1] for k in range(8) if os.path.exists(f'{d}/{k}.png')][:8]; im = Image.new('RGBA', (1024, 512)); [im.paste(Image.open(f), (i % 4 * 256, i // 4 * 256)) for i, f in enumerate(L)]
    a = np.asarray(im).copy(); i = nd.distance_transform_edt(a[..., 3] < 100, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][tuple(i)]; o = f'{sys.argv[-1]}/ana-jaca-arbol.webp'; Image.fromarray(a).save(o, quality=70, method=6, exact=True); print(len(L), os.path.getsize(o) // 1024, 'KB'); sys.exit()
import bpy; from mathutils import Vector
f, malla, n, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]; os.makedirs(out, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
with bpy.data.libraries.load(f) as (de, a): a.objects = [malla]       # solo el árbol, en una escena limpia
t = bpy.data.objects[malla]; S.collection.objects.link(t); t.location = (0, 0, 0); t.hide_render = t.hide_viewport = False; bpy.context.view_layer.update()
S.render.engine = 'CYCLES'; S.cycles.samples = int(os.environ.get('MUESTRAS', 24)); S.cycles.use_denoising = False; S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = 512; S.render.resolution_percentage = 100; S.view_settings.view_transform = 'Raw'; S.view_settings.look = 'None'; S.cycles.max_bounces = 4; S.cycles.transparent_max_bounces = 16; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.color_depth = '16'
W = S.world or bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes.clear(); b = W.node_tree.nodes.new('ShaderNodeBackground'); s = W.node_tree.nodes.new('ShaderNodeOutputWorld'); W.node_tree.links.new(b.outputs[0], s.inputs[0]); b.inputs[0].default_value = (1, 1, 1, 1)
az = lambda a: math.radians(a); sol = bpy.data.lights.new('sol', 'SUN'); sol.angle = .02; SO = bpy.data.objects.new('sol', sol); S.collection.objects.link(SO); d = Vector((math.sin(az(100)) * math.cos(az(17)), math.cos(az(100)) * math.cos(az(17)), math.sin(az(17)))); SO.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.clip_end = 500; C = bpy.data.objects.new('c', c); S.collection.objects.link(C); S.camera = C; bb = [Vector(v) for v in t.bound_box]; h = max(v.z for v in bb); r = max(t.dimensions.x, t.dimensions.y); c.ortho_scale = max(h, r) * 1.12
import imageio.v3 as iio
for k in range(n):
    t.rotation_euler = (0, 0, k * 2 * math.pi / n); bpy.context.view_layer.update(); q = [t.matrix_world @ v for v in bb]; m = Vector([(min(v[i] for v in q) + max(v[i] for v in q)) / 2 for i in range(3)]); el = az(24); v = Vector((math.sin(az(325)) * math.cos(el), math.cos(az(325)) * math.cos(el), math.sin(el))); C.location = m + v * 100; C.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); P = []
    for luz in (0, 1):
        sol.energy = math.pi * (1 - luz); b.inputs[1].default_value = luz; S.render.filepath = f'{out}/_{k}{luz}.png'; bpy.ops.render.render(write_still=True); i = iio.imread(S.render.filepath); P.append(i.astype(np.float32) / np.iinfo(i.dtype).max)
    L = [p[..., :3] @ np.array([.3, .6, .1]) / np.maximum(p[..., 3], 1e-3) for p in P]; g = P[1][..., 3] > .5; print(k, 'sol', L[0][g].mean(), 'cielo', L[1][g].mean())
    a = np.stack([np.clip(L[0] * 2.2, 0, 1) ** .5, np.clip(L[1] * 2.2, 0, 1) ** .5, 0 * L[0], P[1][..., 3]], -1); Image.fromarray((a * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS).save(f'{out}/{k}.png')
