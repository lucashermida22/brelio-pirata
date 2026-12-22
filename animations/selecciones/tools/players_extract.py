"""Paso 1 de los jugadores: saca de los FBX de Microsoft Rocketbox (MIT) mallas, huesos y clips a .npz (nuestro espacio: metros, Y arriba, mirando a +Z).
uso: python players_extract.py <carpeta Microsoft-Rocketbox> <salida>"""
import bpy, os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
R, OUT = sys.argv[1] + '/Assets/', sys.argv[2]; os.makedirs(OUT, exist_ok=True)
C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)
AV = {'a03': 'Avatars/Professions/Sports_Male_03', 'a02': 'Avatars/Professions/Sports_Male_02', 'a04': 'Avatars/Professions/Sports_Male_04', 'm01': 'Avatars/Adults/Male_Adult_01', 'm12': 'Avatars/Adults/Male_Adult_12', 'm16': 'Avatars/Adults/Male_Adult_16'}
AN = ['m_idle_breathe_01', 'm_idle_breathe_02', 'm_idle_neutral_01', 'm_idle_neutral_02', 'm_idle_look_around_01', 'm_idle_look_around_03', 'm_cheer_01', 'm_cheer_03', 'm_cheer_04', 'm_cheer_05', 'm_claphands_01', 'm_claphands_02',
      'm_dancing_cool', 'm_dancing_silly', 'm_dancing_neutral', 'm_wave_01', 'm_wave_02', 'xy/m_walk_neutral', 'xy/m_walk_neutral_01', 'xy/m_walk_neutral_02', 'xy/m_walk_cool_01', 'xy/m_walk_cool_02', 'xy/m_run_neutral', 'xy/m_run_neutral_01', 'xy/m_run_fast_01']

def load(p):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=p)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')

def avatar(k):
    d = R + AV[k]; arm = load(f'{d}/Export/{os.path.basename(d)}.fbx'); me = next(o for o in bpy.data.objects if o.type == 'MESH'); m = me.data
    m.calc_loop_triangles(); L = np.array([t.loops for t in m.loop_triangles]).ravel(); vi = np.array([l.vertex_index for l in m.loops])[L]
    W = np.array(me.matrix_world); co = np.array([v.co for v in m.vertices]); co = co @ W[:3, :3].T + W[:3, 3]; co = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
    N3 = np.linalg.inv(W[:3, :3]).T; no = np.array([c.vector for c in m.corner_normals]) @ N3.T; no = np.stack([no[:, 0], no[:, 2], -no[:, 1]], 1); no /= np.linalg.norm(no, axis=1, keepdims=True)
    uv = np.array([u.uv for u in m.uv_layers[0].data]); uv[:, 1] = 1 - uv[:, 1]
    names = [g.name for g in me.vertex_groups]; wt = np.zeros((len(co), len(names)))
    for v in m.vertices:
        for g in v.groups: wt[v.index, g.group] = g.weight
    B = arm.data.bones; bn = [b.name for b in B]; bind = np.array([C @ np.array(arm.matrix_world @ b.matrix_local) @ np.linalg.inv(C) for b in B]); par = [bn.index(b.parent.name) if b.parent else -1 for b in B]
    np.savez_compressed(f'{OUT}/{k}.npz', pos=co[vi], nrm=no[L], uv=uv[L], vi=vi, wt=wt[vi].astype(np.float32), wn=np.array(names), mat=np.repeat([t.material_index for t in m.loop_triangles], 3), mats=np.array([x.name for x in m.materials]), bones=np.array(bn), bind=bind, parent=np.array(par))
    return k, len(L) // 3

def clip(n):
    p = f'{R}Animations/all_animations_max_motextr_{"xy" if n.startswith("xy/") else "static"}/{n.split("/")[-1]}.max.fbx'; arm = load(p); sc = bpy.context.scene
    f0, f1 = map(int, arm.animation_data.action.frame_range); pb = [b for b in arm.pose.bones if 'Nub' not in b.name]; out = []
    for f in range(f0, f1 + 1): sc.frame_set(f); out.append([np.array(arm.matrix_world @ b.matrix) for b in pb])
    np.savez_compressed(f'{OUT}/{n.split("/")[-1]}.npz', bones=np.array([b.name for b in pb]), world=np.einsum('ij,fbjk,kl->fbil', C, np.array(out), np.linalg.inv(C)))
    return n, len(out)

if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(avatar, AV): print(*r)
        for r in ex.map(clip, AN): print(*r)
