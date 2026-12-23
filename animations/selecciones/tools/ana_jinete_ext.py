"""Jaime I a caballo, paso 1: saca del FBX facial de Rocketbox (MIT, Male_Adult_05) malla, huesos y gestos a un .npz (metros, Y arriba, mirando a +Z).
uso: python ana_jinete_ext.py <Microsoft-Rocketbox> <carpeta de trabajo>"""
import bpy, sys
import numpy as np
RB, OUT = sys.argv[1], sys.argv[2]; C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)
Y = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=f'{RB}/Assets/Avatars/Adults/Male_Adult_05/Export/Male_Adult_05_facial.fbx')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); me = next(o for o in bpy.data.objects if o.type == 'MESH'); m = me.data
W = np.array(me.matrix_world); K = m.shape_keys.key_blocks
def co(k): a = np.empty(len(m.vertices) * 3); k.data.foreach_get('co', a); a = a.reshape(-1, 3); return Y(a @ W[:3, :3].T + W[:3, 3])
m.calc_loop_triangles(); L = np.array([t.loops for t in m.loop_triangles]).ravel(); vi = np.array([l.vertex_index for l in m.loops])[L]; P = co(K['Basis'])
uv = np.array([u.uv for u in m.uv_layers[0].data]); uv[:, 1] = 1 - uv[:, 1]; names = [g.name for g in me.vertex_groups]; wt = np.zeros((len(P), len(names)), np.float32)
for v in m.vertices:
    for g in v.groups: wt[v.index, g.group] = g.weight
B = arm.data.bones; bn = [b.name for b in B]; bind = np.array([C @ np.array(arm.matrix_world @ b.matrix_local) @ np.linalg.inv(C) for b in B]); par = np.array([bn.index(b.parent.name) if b.parent else -1 for b in B])
G = {k.name: (co(k) - P).astype(np.float32) for k in K if k.name[:3] in ('AK_', 'AU_', 'HB_')}
np.savez_compressed(OUT + '/av.npz', pos=P, tri=vi.reshape(-1, 3), uv=uv[L].reshape(-1, 3, 2), mat=np.array([t.material_index for t in m.loop_triangles]), wt=wt, wn=np.array(names), bones=np.array(bn), bind=bind, parent=par, gn=np.array(list(G)), g=np.array(list(G.values())))
arm2 = None
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=f'{RB}/Assets/Animations/all_animations_max_motextr_static/m_idle_neutral_01.max.fbx')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); sc = bpy.context.scene; pb = [b for b in arm.pose.bones if 'Nub' not in b.name]; out = []
for f in range(1, 80): sc.frame_set(f); out.append([np.array(arm.matrix_world @ b.matrix) for b in pb])
np.savez_compressed(OUT + '/idle.npz', bones=np.array([b.name for b in pb]), world=np.einsum('ij,fbjk,kl->fbil', C, np.array(out), np.linalg.inv(C)))
print(P.min(0), P.max(0), len(P), {n: np.round(bind[bn.index('Bip01 ' + n)][:3, 3], 3).tolist() for n in ('Pelvis', 'Neck', 'Head', 'LEye', 'L UpperArm', 'L Hand', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0')})
