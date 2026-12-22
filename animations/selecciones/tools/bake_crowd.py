"""Hornea el atlas de impostores del público de «Noche de Selecciones» con Cycles (avatares Microsoft Rocketbox, MIT).

  python bake_crowd.py render <carpeta Rocketbox/Assets> <salida> <i0,i1,…>   # una fila de atlas por persona (3 pasadas)
  python bake_crowd.py atlas  <salida> <carpeta de recursos>                  # junta las filas en crowd_a.webp y crowd_n.webp

Atlas de 32x16 celdas de 1,2 x 2,4 m. Fila = persona; columna = postura*4 + vista (frente, 45º, lado, espalda).
La última fila son vistas desde arriba (60º), dos por persona: de frente y de espaldas.
crowd_a: color sin luz (camiseta en gris neutro para teñirla) + alfa · crowd_n: normal x,y en espacio de la carta + máscara de camiseta.
"""
import sys, os, json, math
import numpy as np

CW, CH, MW, MH = 128, 256, 1.2, 2.4       # celda en píxeles y en metros
PEOPLE = [('Adults', 'Male_Adult_01'), ('Adults', 'Female_Adult_01'), ('Adults', 'Male_Adult_06'), ('Adults', 'Male_Adult_12'), ('Adults', 'Female_Adult_08'),
          ('Adults', 'Male_Adult_14'), ('Children', 'Male_Child_02'), ('Adults', 'Male_Adult_16'), ('Adults', 'Female_Adult_17'), ('Adults', 'Male_Adult_04'),
          ('Adults', 'Male_Adult_20'), ('Children', 'Female_Child_01'), ('Adults', 'Female_Adult_12'), ('Adults', 'Male_Adult_17'), ('Adults', 'Female_Adult_07')]
# postura: (clip, fotograma) para él y para ella
POSES = {'m': [('sit_chair_breathe_01', 115), ('idle_neutral_01', 101), ('claphands_02', 243), ('claphands_02', 231), ('wave_02', 133), ('cheer_04', 55), ('scarf', 0), ('take_picture', 117)],
         'f': [('sit_chair_breathe_01', 301), ('idle_neutral_02', 55), ('claphands_02', 491), ('claphands_02', 497), ('wave_02', 85), ('cheer_02', 191), ('scarf', 0), ('take_picture', 45)]}
VIEWS = [0, 42, 90, 180]


def render(assets, out, which):
    import bpy, glob
    from mathutils import Matrix, Vector
    for pi in which:
        kind, name = PEOPLE[pi]; sx = 'f' if name.startswith('Female') else 'm'
        bpy.ops.wm.read_factory_settings(use_empty=True)
        S = bpy.context.scene; base = f'{assets}/Avatars/{kind}/{name}'
        bpy.ops.wm.fbx_import(filepath=f'{base}/Export/{name}.fbx')
        arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
        pre = next(b.name for b in arm.data.bones if b.name.endswith(' Pelvis'))[:-7]      # los niños usan «Bip02»
        if pre != 'Bip01':
            for g in body.vertex_groups: g.name = g.name.replace(pre, 'Bip01', 1)
            for b in arm.data.bones: b.name = b.name.replace(pre, 'Bip01', 1)
        tex = {}
        for f in glob.glob(base + '/Textures/*_color.tga'):
            im = bpy.data.images.load(f); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a)
            tex[f.split('_')[-2]] = a.reshape(h, w, 4)
        me = body.data; nv = len(me.vertices); hipz = (arm.matrix_world @ arm.data.bones['Bip01 Pelvis'].head_local).z; height = max((body.matrix_world @ v.co).z for v in me.vertices)
        gn = {g.index: g.name for g in body.vertex_groups}
        rest = np.array([body.matrix_world @ v.co for v in me.vertices]); W = np.zeros((nv, 3))     # torso, mano, antebrazo
        for v in me.vertices:
            for g in v.groups:
                b = gn[g.group]
                if any(k in b for k in ('Spine', 'Clavicle', 'UpperArm', 'Forearm')): W[v.index, 0] += g.weight
                if 'Hand' in b or 'Finger' in b: W[v.index, 1] += g.weight
                if 'Pelvis' in b or 'Thigh' in b: W[v.index, 0] += g.weight * np.clip((rest[v.index, 2] - (hipz - .02)) / .02, 0, 1)
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        lv = np.array([l.vertex_index for l in me.loops]); lm = np.zeros(len(me.loops), int)
        for p in me.polygons: lm[p.loop_start:p.loop_start + p.loop_total] = p.material_index
        bm = next(i for i, m in enumerate(me.materials) if 'body' in m.name)
        # ── piel o camiseta: por color, comparando con lo que hay en manos y en pecho ──
        T = tex['body']; h, w = T.shape[:2]; rgb = T[..., :3]
        def samp(sel):
            q = uv[(lm == bm) & sel[lv]]; return rgb[np.clip((q[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((q[:, 0] % 1 * w).astype(int), 0, w - 1)]
        def lab(c):
            l = c @ np.array([.3, .59, .11]); return np.stack([l * .45, c[..., 0] - c[..., 1], c[..., 1] - c[..., 2]], -1)
        spine = np.array([any('Spine1' in gn[g.group] or 'Spine' == gn[g.group][-5:] for g in v.groups if g.weight > .5) for v in me.vertices])
        sk, sh = lab(samp(W[:, 1] > .9)), lab(samp(spine))
        q = lab(rgb[::2, ::2].reshape(-1, 3)); near = lambda pts: np.sort(np.stack([np.linalg.norm(q - p, axis=1) for p in pts[np.linspace(0, len(pts) - 1, 24).astype(int)]]), 0)[1]
        ds, dc = near(sk), near(sh); shirt = np.clip((ds - dc) / (ds + dc + 1e-3) * 5 + .5, 0, 1).reshape(h // 2, w // 2)
        shirt = np.repeat(np.repeat(shirt, 2, 0), 2, 1)
        lum = (rgb ** 2.2) @ np.array([.3, .59, .11]); ref = np.percentile((samp(spine) ** 2.2) @ np.array([.3, .59, .11]), 70); gray = np.clip(lum / max(ref, .015) * .62, 0, 1)
        def image(nm, arr):
            im = bpy.data.images.new(nm, arr.shape[1], arr.shape[0], alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
            a = np.ones(arr.shape[:2] + (4,), np.float32); a[..., :arr.shape[2]] = arr; im.pixels.foreach_set(a.ravel()); return im
        att = me.attributes.new('torso', 'FLOAT', 'POINT'); att.data.foreach_set('value', np.clip(W[:, 0], 0, 1).astype(np.float32))
        mode = bpy.data.node_groups.new('mode', 'ShaderNodeTree'); mode.interface.new_socket('v', in_out='OUTPUT', socket_type='NodeSocketFloat')
        go = mode.nodes.new('NodeGroupOutput'); val = mode.nodes.new('ShaderNodeValue'); mode.links.new(val.outputs[0], go.inputs[0])
        def shader(m, k, flat=None):
            m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
            o = N('ShaderNodeOutputMaterial'); e = N('ShaderNodeEmission'); ao = N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .28; ao.samples = 6
            md = N('ShaderNodeGroup'); md.node_tree = mode; ge = N('ShaderNodeNewGeometry'); at = N('ShaderNodeAttribute'); at.attribute_name = 'torso'
            def mixc(f, a, b):
                x = N('ShaderNodeMix'); x.data_type = 'RGBA'
                for s, v in ((x.inputs[0], f), (x.inputs[6], a), (x.inputs[7], b)):
                    if isinstance(v, (int, float)): s.default_value = v
                    elif isinstance(v, tuple): s.default_value = v
                    else: L(v, s)
                return x.outputs[2]
            def mth(op, a, b):
                x = N('ShaderNodeMath'); x.operation = op
                for s, v in zip(x.inputs, (a, b)):
                    if isinstance(v, (int, float)): s.default_value = v
                    else: L(v, s)
                return x.outputs[0]
            alpha = None
            if flat: col, msk = flat[0], flat[1]
            else:
                a = N('ShaderNodeTexImage'); a.image = IM[k]
                if k == 'body':
                    b = N('ShaderNodeTexImage'); b.image = IM['shirt']
                    g = N('ShaderNodeCombineColor')
                    sg = N('ShaderNodeSeparateColor'); L(b.outputs[0], sg.inputs[0]); msk = mth('MULTIPLY', sg.outputs[0], at.outputs['Fac']); [L(sg.outputs[1], g.inputs[i]) for i in range(3)]
                    col = mixc(msk, a.outputs[0], g.outputs[0])
                else: col, msk = a.outputs[0], 0.0
                if k == 'opacity': alpha = a.outputs[1]
            aof = mth('POWER', ao.outputs['AO'], .85)
            mu = N('ShaderNodeVectorMath'); mu.operation = 'SCALE'
            if isinstance(col, tuple): mu.inputs[0].default_value = col[:3]
            else: L(col, mu.inputs[0])
            L(aof, mu.inputs['Scale'])
            nn = N('ShaderNodeVectorMath'); nn.operation = 'MULTIPLY_ADD'; L(ge.outputs['Normal'], nn.inputs[0]); nn.inputs[1].default_value = (.5, .5, .5); nn.inputs[2].default_value = (.5, .5, .5)
            mc = N('ShaderNodeCombineXYZ')
            if isinstance(msk, (int, float)): mc.inputs[0].default_value = msk
            else: L(msk, mc.inputs[0])
            c1 = mixc(mth('GREATER_THAN', md.outputs[0], .5), mu.outputs[0], nn.outputs[0]); c2 = mixc(mth('GREATER_THAN', md.outputs[0], 1.5), c1, mc.outputs[0]); L(c2, e.inputs[0])
            if alpha is not None:
                tr = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); L(alpha, mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
            else: L(e.outputs[0], o.inputs[0])
        IM = {k: image(k, np.concatenate([a[..., :3] ** 2.2, a[..., 3:]], -1)) for k, a in tex.items()}
        IM['shirt'] = image('shirt', np.stack([shirt, gray, gray], -1))
        for m in me.materials: shader(m, 'body' if 'body' in m.name else 'head' if 'head' in m.name else 'opacity')
        scarfm = bpy.data.materials.new('scarf'); shader(scarfm, '', ((.6, .6, .6, 1), 1.0)); phonem = bpy.data.materials.new('phone'); shader(phonem, '', ((.02, .02, .025, 1), 0.0))
        # ── posturas congeladas ──
        frozen = []
        clips = {}
        order = [b for b in arm.data.bones if any(k in b.name for k in ('Pelvis', 'Spine', 'Neck', 'Head', 'Clavicle', 'Arm', 'arm', 'Hand', 'Finger', 'Thigh', 'Calf', 'Foot', 'Toe'))]
        def pose(clip, fr):     # copia el giro de cada hueso en espacio de mundo (cada clip trae su propia postura de reposo)
            if clip not in clips:
                old = set(bpy.data.objects); bpy.ops.wm.fbx_import(filepath=f'{assets}/Animations/all_animations_max_motextr_static/{sx}_{clip}.max.fbx')
                clips[clip] = next(o for o in set(bpy.data.objects) - old if o.type == 'ARMATURE')
            src = clips[clip]; S.frame_set(fr); wi = arm.matrix_world.to_quaternion().inverted() @ src.matrix_world.to_quaternion(); done = {}
            for b in order:
                pb = arm.pose.bones[b.name]; pb.rotation_mode = 'QUATERNION'; par = b.parent
                base_ = (done[par.name] @ par.matrix_local.inverted() @ b.matrix_local) if par and par.name in done else b.matrix_local
                q_ = base_.to_quaternion().inverted() @ (wi @ src.pose.bones[b.name].matrix.to_quaternion()); pb.rotation_quaternion = q_; done[b.name] = base_ @ q_.to_matrix().to_4x4()
            bpy.context.view_layer.update()
        for clip, fr in POSES[sx]:
            src = POSES[sx][4 if sx == 'm' else 5] if clip == 'scarf' else (clip, fr); pose(*src)
            dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(body.evaluated_get(dg), depsgraph=dg); m2.transform(body.matrix_world)
            jt = {b: arm.matrix_world @ arm.pose.bones['Bip01 ' + b].head for b in ('Pelvis', 'L Hand', 'R Hand', 'L Finger1', 'R Finger1', 'Head')}
            z0 = min(v.co.z for v in m2.vertices); off = Vector((-jt['Pelvis'].x, -jt['Pelvis'].y, -z0)); m2.transform(Matrix.Translation(off)); jt = {k: v + off for k, v in jt.items()}
            extra = []
            if clip == 'scarf':                                     # bufanda tensa entre las manos
                a, b = jt['L Finger1'], jt['R Finger1']; mid = (a + b) / 2; ax = (b - a).normalized(); L_ = max((b - a).length, .5) / 2 + .16; vs = []; fs = []
                for i in range(25):
                    t = i / 12 - 1; p = mid + ax * (t * L_); sag = .05 * t * t * (1 if abs(t) < .75 else 2.2)
                    for z in (.1, -.1): vs.append((p.x, p.y - .02 - .015 * math.sin(t * 9), p.z + z - sag + .03))
                    if i: k = 2 * i; fs.append((k - 2, k - 1, k + 1, k))
                sm = bpy.data.meshes.new('s'); sm.from_pydata(vs, [], fs); sm.materials.append(scarfm); extra.append(sm)
            if clip == 'take_picture':
                p = (jt['L Finger1'] + jt['R Finger1']) / 2 + Vector((0, -.02, .05)); q = [(sx_ * .075, sy * .005, sz * .037) for sx_ in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
                sm = bpy.data.meshes.new('p'); sm.from_pydata([tuple(Vector(v) + p) for v in q], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); sm.materials.append(phonem); extra.append(sm)
            frozen.append([m2] + extra)
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        # ── una sola cámara ortográfica: las copias se colocan en rejilla ──
        EL = math.radians(7)
        def put(meshes, col, row, az, el):
            for m in meshes:
                o = bpy.data.objects.new('c', m); S.collection.objects.link(o)
                o.matrix_world = Matrix.Translation(((col + .5) * MW, 0, -(row + 1) * MH + .06)) @ Matrix.Rotation(el, 4, 'X') @ Matrix.Rotation(math.radians(az), 4, 'Z')
        for i, ms in enumerate(frozen):
            for j, az in enumerate(VIEWS): put(ms, i * 4 + j, 0, az, EL)
        for j, az in enumerate((0, 180)):
            for m in frozen[4]:
                o = bpy.data.objects.new('t', m); S.collection.objects.link(o)
                o.matrix_world = Matrix.Translation(((j + .5) * MW, 0, -1.5 * MH)) @ Matrix.Rotation(math.radians(60), 4, 'X') @ Matrix.Rotation(math.radians(az), 4, 'Z') @ Matrix.Translation((0, 0, -1.05))
        cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 32 * MW; co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); co.location = (16 * MW, -20, -MH); co.rotation_euler = (math.pi / 2, 0, 0); S.camera = co
        R = S.render; R.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'; C.samples = 40; C.use_denoising = False; C.max_bounces = 0; C.transparent_max_bounces = 12; C.pixel_filter_type = 'BLACKMAN_HARRIS'; C.filter_width = 1.3
        R.threads_mode = 'FIXED'; R.threads = int(os.environ.get('TH', '1')); R.film_transparent = True; R.resolution_x = 32 * CW; R.resolution_y = 2 * CH; R.image_settings.file_format = 'OPEN_EXR'; R.image_settings.color_mode = 'RGBA'; R.image_settings.color_depth = '16'; S.view_settings.view_transform = 'Raw'
        P = []
        for md in range(3):
            val.outputs[0].default_value = md; C.samples = int(os.environ.get('SPP', '40')) if md == 0 else 16
            R.filepath = f'{out}/tmp{pi}_{md}.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(R.filepath); a = np.empty(32 * CW * 2 * CH * 4, np.float32); im.pixels.foreach_get(a); P.append(a.reshape(2 * CH, 32 * CW, 4)[::-1]); os.remove(R.filepath)
        A, N_, M = P; al = np.maximum(A[..., 3:], 1e-4); aln = np.maximum(N_[..., 3:], 1e-4)
        nw = N_[..., :3] / aln * 2 - 1; ncam = np.stack([nw[..., 0], nw[..., 2], -nw[..., 1]], -1); ncam /= np.maximum(np.linalg.norm(ncam, axis=-1, keepdims=True), 1e-3)
        np.savez_compressed(f'{out}/p{pi}.npz', rgb=(np.clip(A[..., :3] / al, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8), a=(np.clip(A[..., 3], 0, 1) * 255 + .5).astype(np.uint8),
                            n=((ncam[..., :2] * .5 + .5) * 255 + .5).clip(0, 255).astype(np.uint8), m=(np.clip(M[..., 0] / np.maximum(M[..., 3], 1e-4), 0, 1) * 255 + .5).astype(np.uint8))
        print('OK', pi, name, 'alto', round(height, 2), flush=True)


def atlas(src, dst):
    from PIL import Image
    from scipy import ndimage as nd
    rgb = np.zeros((16 * CH, 32 * CW, 3), np.uint8); al = np.zeros(rgb.shape[:2], np.uint8); nm = np.zeros(rgb.shape, np.uint8); nm[..., :2] = 128
    for i in range(len(PEOPLE)):
        p = f'{src}/p{i}.npz'
        if not os.path.exists(p): continue
        d = np.load(p); n = np.concatenate([d['n'], d['m'][..., None]], -1)
        for A, k in ((rgb, d['rgb']), (al, d['a']), (nm, n)):
            A[i * CH:(i + 1) * CH] = k[:CH]; A[15 * CH:, i * 2 * CW:(i * 2 + 2) * CW] = k[CH:, :2 * CW]
    hole = al < 40; j = nd.distance_transform_edt(hole, return_distances=False, return_indices=True)   # el color sangra hacia fuera para que los mipmaps no se manchen
    rgb = rgb[j[0], j[1]]; nm = nm[j[0], j[1]]
    im = Image.fromarray(np.dstack([rgb, al])); im.save(f'{dst}/crowd_a.webp', quality=66, method=5, exact=True, alpha_quality=50)
    Image.fromarray(nm).resize((16 * CW, 8 * CH), Image.LANCZOS).save(f'{dst}/crowd_n.webp', quality=70, method=5)
    print({f: os.path.getsize(f'{dst}/{f}') // 1024 for f in ('crowd_a.webp', 'crowd_n.webp')})


if __name__ == '__main__':
    if sys.argv[1] == 'render': render(sys.argv[2], sys.argv[3], [int(x) for x in sys.argv[4].split(',')])
    else: atlas(sys.argv[2], sys.argv[3])
