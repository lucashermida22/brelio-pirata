"""Hornea una loseta repetible (1,28 m) de césped real, brizna a brizna, vista desde arriba. Cycles.

  python bake_grass.py <carpeta de recursos>
grass_a.webp: color sin luz con oclusión · grass_n.webp: normal x,z + altura
"""
import sys, os, math
import numpy as np
import bpy

OUT = sys.argv[1]; L = 1.28; PX = 1024; R_ = np.random.default_rng(5)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
N = int(L * L * 15000)
x, y = R_.random((2, N)) * L; h = R_.uniform(.022, .040, N); w = R_.uniform(.0021, .0040, N); a = R_.random(N) * 2 * math.pi; bend = R_.uniform(.35, 1.25, N) * h
clump = np.sin(x / L * 2 * math.pi * 3 + 1) * np.sin(y / L * 2 * math.pi * 4) + np.sin((x / L * 5 + y / L * 3) * 2 * math.pi + 2) * .7
tone = np.clip(R_.normal(.5, .2, N) + clump * .1, 0, 1); dry = R_.random(N) < .045
P, F, C = [], [], []
copies = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
base = 0
for cx, cy in copies:
    X, Y = x + cx * L, y + cy * L; k = (X > -.06) & (X < L + .06) & (Y > -.06) & (Y < L + .06); n = k.sum(); X, Y = X[k], Y[k]; H, Wd, A, B = h[k], w[k], a[k], bend[k]
    ca, sa = np.cos(A), np.sin(A); vs = []
    for t, wf in ((0, .8), (.38, 1), (.72, .8), (1, .12)):
        d = B * t * t; z = H * (t - .22 * t * t * (B / H))
        for s in (-1, 1): vs.append(np.stack([X + ca * d - sa * s * Wd / 2 * wf, Y + sa * d + ca * s * Wd / 2 * wf, z], -1))
    v = np.stack(vs, 1); P.append(v.reshape(-1, 3)); o = base + np.arange(n)[:, None] * 8
    for q in range(3): F.append(np.concatenate([o + 2 * q, o + 2 * q + 1, o + 2 * q + 3, o + 2 * q + 2], 1))
    g = np.stack([.040 + .055 * tone[k], .115 + .125 * tone[k], .012 + .022 * tone[k]], -1); g[dry[k]] = [.24, .20, .075]
    c = np.repeat(g[:, None], 8, 1); c *= np.array([.55, .55, .9, .9, 1.08, 1.08, 1.25, 1.25])[None, :, None]; C.append(np.concatenate([c.reshape(-1, 3), np.ones((n * 8, 1))], 1)); base += n * 8
P, F, C = np.concatenate(P), np.concatenate(F), np.concatenate(C)
me = bpy.data.meshes.new('g'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel())
me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F), dtype=np.int32) * 4); me.update(calc_edges=True); me.shade_smooth()
at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', C.astype(np.float32).ravel())
ob = bpy.data.objects.new('g', me); S.collection.objects.link(ob)
pl = bpy.data.meshes.new('p'); pl.from_pydata([(-1, -1, 0), (3, -1, 0), (3, 3, 0), (-1, 3, 0)], [], [(0, 1, 2, 3)]); po = bpy.data.objects.new('p', pl); S.collection.objects.link(po)
val = []
def mat(ground):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); n = nt.nodes.new; l = nt.links.new
    o, e, ao, ge, sp = n('ShaderNodeOutputMaterial'), n('ShaderNodeEmission'), n('ShaderNodeAmbientOcclusion'), n('ShaderNodeNewGeometry'), n('ShaderNodeSeparateXYZ'); ao.inputs['Distance'].default_value = .02; ao.samples = 4
    v = n('ShaderNodeValue'); val.append(v); c = n('ShaderNodeRGB') if ground else n('ShaderNodeVertexColor')
    if ground: c.outputs[0].default_value = (.045, .038, .022, 1)
    else: c.layer_name = 'c'
    mu = n('ShaderNodeVectorMath'); mu.operation = 'SCALE'; l(c.outputs[0], mu.inputs[0]); l(ao.outputs['AO'], mu.inputs['Scale'])
    l(ge.outputs['Position'], sp.inputs[0]); h_ = n('ShaderNodeMath'); h_.operation = 'MULTIPLY'; h_.inputs[1].default_value = 25; l(sp.outputs[2], h_.inputs[0])
    nn = n('ShaderNodeVectorMath'); nn.operation = 'MULTIPLY_ADD'; nn.inputs[1].default_value = (.5,) * 3; nn.inputs[2].default_value = (.5,) * 3; l(ge.outputs['Normal'], nn.inputs[0])
    s2, cb = n('ShaderNodeSeparateXYZ'), n('ShaderNodeCombineXYZ'); l(nn.outputs[0], s2.inputs[0]); l(s2.outputs[0], cb.inputs[0]); l(s2.outputs[1], cb.inputs[1]); l(h_.outputs[0], cb.inputs[2])
    mx = n('ShaderNodeMix'); mx.data_type = 'RGBA'; l(v.outputs[0], mx.inputs[0]); l(mu.outputs[0], mx.inputs[6]); l(cb.outputs[0], mx.inputs[7]); l(mx.outputs[2], e.inputs[0]); l(e.outputs[0], o.inputs[0]); return m
me.materials.append(mat(False)); pl.materials.append(mat(True))
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = L; co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); co.location = (L / 2, L / 2, 1); S.camera = co
R = S.render; R.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.use_denoising = False; S.cycles.max_bounces = 0; R.threads_mode = 'FIXED'; R.threads = int(os.environ.get('TH', '2')); R.resolution_x = R.resolution_y = PX; S.view_settings.view_transform = 'Raw'
R.image_settings.file_format = 'OPEN_EXR'; R.image_settings.color_depth = '16'
from PIL import Image
for i, (f, sp) in enumerate((('grass_a', 32), ('grass_n', 16))):
    for v in val: v.outputs[0].default_value = i
    S.cycles.samples = sp; R.filepath = f'/tmp/{f}.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(R.filepath); p = np.empty(PX * PX * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(PX, PX, 4)[::-1, :, :3]
    if i == 0: print('media lineal', p.reshape(-1, 3).mean(0)); p = np.clip(p * 3.2, 0, 1) ** (1 / 2.2)        # x3.2: se deshace en el shader
    else: q = p.reshape(-1, 3); print('altura media', q[:, 2].mean())
    Image.fromarray((np.clip(p, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{f}.webp', quality=82 if i == 0 else 78, method=5); print(f, os.path.getsize(f'{OUT}/{f}.webp') // 1024, 'KB', flush=True)
