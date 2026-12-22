"""Paso 3: empaqueta assets/players.pack y assets/players-*.webp.  uso: python players_build.py <Microsoft-Rocketbox> <salida del paso 1>"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from pack import write_pack
import players_mesh as M, players_rig as G, players_clips as C
root, ex = sys.argv[1:3]; what = sys.argv[3] if len(sys.argv) > 3 else 'all'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); t0 = time.time()
cache = f'{ex}/meshes.npy'; tn = f'{ex}/tones.npy'
rig = G.Rig(f'{ex}/a03.npz')
if what == 'all' or not os.path.exists(cache):
    T, uv2, reg = M.body(ex, rig); H = M.heads(ex, rig); mesh = {}; print('cuerpo', len(T), [len(h) for h, _ in H], round(time.time() - t0, 1), 's')
    occ = M.ao([T, H[0][0]]); mesh['body'] = M.index(T, uv2, reg, occ)
    for i, (h, hair) in enumerate(H):
        q = h.reshape(-1, h.shape[-1]); mesh[f'head{i}'] = M.index(h, np.zeros((len(q), 2)), np.zeros(len(q), int), M.ao([T, h]), i)
        if hair is not None: q = hair.reshape(-1, hair.shape[-1]); mesh[f'hair{i}'] = M.index(hair, np.zeros((len(q), 2)), np.zeros(len(q), int), None, i)
    np.save(cache, mesh, allow_pickle=True); print('mallas', round(time.time() - t0, 1), 's')
if what in ('all', 'tex') or not os.path.exists(tn): np.save(tn, M.textures(root, OUT)); print('texturas', round(time.time() - t0, 1), 's')
mesh = np.load(cache, allow_pickle=True).item()
if 'shadow' not in mesh: mesh['shadow'] = M.proxy([mesh['body'], mesh['head0']], 1500); np.save(cache, mesh, allow_pickle=True)
mesh = {k: M.tuck(m) if k.startswith('head') else m for k, m in mesh.items()}
clips, extras = C.build(rig, ex, mesh); extras['tones'] = np.load(tn).tolist()
write_pack(f'{OUT}/players.pack', mesh, dict(names=G.KEEP, bind=rig.bind), clips, extras); print('total', round(time.time() - t0, 1), 's')
