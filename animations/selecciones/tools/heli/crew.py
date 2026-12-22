"""Tripulación: avatares Rocketbox (MIT) sentados con su clip y colocados con IK; se guarda la malla ya posada + atlas de texturas.
Uso: RB=/ruta/a/Microsoft-Rocketbox/Assets python crew.py salida_dir  → crew.npz + heli_crew.webp"""
import os, sys, numpy as np, bpy
from mathutils import Vector, Matrix
from PIL import Image
RB = os.environ.get('RB', '/tmp/rb/Assets')
CLIP = RB + '/Animations/all_animations_max_motextr_static/m_sit_chair_idle_neutral_01.max.fbx'
# nombre, avatar, posición del asiento (x,y,z en ejes del juego), giro, manos (en ejes propios: x izquierda, y arriba, z delante; respecto a la pelvis), cabeza
WHO = [('piloto', 'Professions/Pilot_Male_01', dict(R=(-.02, .22, .47), L=(.25, .02, .30)), dict(R=(-.20, .05, .16), L=(.42, -.1, 0)), (0, 0), .92),
       ('camara', 'Adults/Male_Adult_12', dict(R=(-.06, .56, .30), L=(.13, .52, .34)), dict(R=(-.42, .2, .1), L=(.40, .2, .15)), (6, 0), 1.),
       ('productora', 'Adults/Female_Adult_05', dict(R=(-.40, .92, .26), L=(.30, .14, .22)), dict(R=(-.5, .5, -.1), L=(.42, .0, 0)), (0, 12), 1.)]

HAND = {('camara', 'R'): -1.2, ('camara', 'L'): 1.2, ('productora', 'R'): 0}

def run(out):
    res = {}; atlas = Image.new('RGB', (1536, 1024)); cols = {'Professions/Pilot_Male_01': 0, 'Adults/Male_Adult_12': 1, 'Adults/Female_Adult_05': 2}
    for name, av, hands, poles, look, sc in WHO:
        bpy.ops.wm.read_factory_settings(use_empty=True); d = f'{RB}/Avatars/{av}'; bpy.ops.import_scene.fbx(filepath=f"{d}/Export/{av.split('/')[1]}.fbx"); sn = bpy.context.scene
        arm = next(o for o in sn.objects if o.type == 'ARMATURE'); ms = [o for o in sn.objects if o.type == 'MESH']; old = set(sn.objects); bpy.ops.import_scene.fbx(filepath=CLIP); src = next(o for o in set(sn.objects) - old if o.type == 'ARMATURE')
        sn.frame_set(30); bpy.context.view_layer.update(); P = {b.name: (src.matrix_world @ b.matrix).copy() for b in src.pose.bones}; R0 = {b.name: src.matrix_world @ b.matrix_local for b in src.data.bones}
        for b in arm.pose.bones:                         # misma jerarquía: copiamos matrices de mundo
            if b.name in P: b.matrix = arm.matrix_world.inverted() @ P[b.name]; bpy.context.view_layer.update()
        pel = (arm.matrix_world @ arm.pose.bones['Bip01 Pelvis'].matrix).translation.copy(); w = lambda p: pel + Vector((p[0], -p[2], p[1]))
        AW = arm.matrix_world; pos = lambda n: (AW @ arm.pose.bones[n].matrix).translation.copy()
        def turn(bone, a0, a1, piv, extra=0):            # giro de mundo que lleva la dirección a0 a a1, alrededor de piv
            q = a0.normalized().rotation_difference(a1.normalized()); M = Matrix.Translation(piv) @ (Matrix.Rotation(extra, 4, a1.normalized()) @ q.to_matrix().to_4x4()) @ Matrix.Translation(-piv); b = arm.pose.bones[bone]; b.matrix = AW.inverted() @ M @ AW @ b.matrix; bpy.context.view_layer.update()
        for s in 'LR':                                   # IK de dos huesos a mano: los ejes del FBX no apuntan a la muñeca
            u, f, h_ = (f'Bip01 {s} UpperArm', f'Bip01 {s} Forearm', f'Bip01 {s} Hand'); A, B, C_ = pos(u), pos(f), pos(h_); l1, l2 = (B - A).length, (C_ - B).length; g = w(hands[s]); d_ = g - A; L = min(d_.length, (l1 + l2) * .995); d_.normalize()
            x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); y_ = max(l1 * l1 - x * x, 0) ** .5; pv = w(poles[s]) - A; pv = (pv - d_ * pv.dot(d_)).normalized(); E = A + d_ * x + pv * y_; G = A + d_ * L
            turn(u, B - A, E - A, A); B, C_ = pos(f), pos(h_); turn(f, C_ - B, G - B, B, HAND.get((name, s), 0))
        h = arm.pose.bones['Bip01 Head']; bpy.context.view_layer.update(); H0 = arm.matrix_world @ h.matrix; c0 = H0.translation.copy(); rot = Matrix.Translation(c0) @ Matrix.Rotation(np.radians(look[1]), 4, 'Z') @ Matrix.Rotation(np.radians(look[0]), 4, 'X') @ Matrix.Translation(-c0); h.matrix = arm.matrix_world.inverted() @ rot @ H0; bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get(); VP, VN, VU, I, n = [], [], [], [], 0
        for o in ms:
            e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); M = o.matrix_world; N3 = M.to_3x3().inverted().transposed(); co = np.array([M @ v.co for v in me.vertices]); uv = me.uv_layers.active.data; seen = {}
            for t in me.loop_triangles:
                mt = me.materials[t.material_index].name
                if 'opacity' in mt: continue           # pestañas y mechones: no se ven bajo el casco
                part = 1 if 'head' in mt else 0; f = []
                for l in t.loops:
                    k = (me.loops[l].vertex_index, round(uv[l].uv[0], 4), round(uv[l].uv[1], 4), part)
                    if k not in seen: seen[k] = n; n += 1; VP.append(co[k[0]]); nn = (N3 @ me.corner_normals[l].vector).normalized(); VN.append(nn[:]); VU.append(((cols[av] + (k[1] % 1)) / 3, (part * 512 + (1 - k[2] % 1) * 512) / 1024))
                    f.append(seen[k])
                I.append(f)
        VP, VN = np.array(VP) - np.array(pel), np.array(VN); y = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); hd = (arm.matrix_world @ arm.pose.bones['Bip01 Head'].matrix).translation - pel
        hm = np.array((arm.matrix_world @ h.matrix).to_3x3()); res |= {name + '_P': y(VP), name + '_N': y(VN), name + '_U': np.array(VU), name + '_I': np.array(I), name + '_head': np.array([hd[0], hd[2], -hd[1]])}
        for s in 'LR': b = (arm.matrix_world @ arm.pose.bones[f'Bip01 {s} Hand'].matrix).translation - pel; res[f'{name}_{s}'] = np.array([b[0], b[2], -b[1]])
        print(name, len(VP), len(I), 'cabeza', res[name + '_head'].round(3), 'manos', res[name + '_L'].round(3), res[name + '_R'].round(3), 'min', res[name + '_P'].min(0).round(2), 'max', res[name + '_P'].max(0).round(2))
        pre = {'Professions/Pilot_Male_01': ('m150_body_color', 'm150_head_color'), 'Adults/Male_Adult_12': ('m007_body_color', 'm007_head_color'), 'Adults/Female_Adult_05': ('f005_body_color', 'f005_head_color')}[av]
        for i, f in enumerate(pre): atlas.paste(Image.open(f'{d}/Textures/{f}.tga').convert('RGB').resize((512, 512), Image.LANCZOS), (cols[av] * 512, i * 512))
    np.savez_compressed(out + '/crew.npz', **res); atlas.save(out + '/crew.png')
run(sys.argv[1])
