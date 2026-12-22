"""Reparto de los espontáneos (world/gags.js): cuatro avatares genéricos de Microsoft Rocketbox (MIT) y sus movimientos.
Escribe assets/gags.pack, assets/gags-c.webp y assets/gags-n.webp.
Uso: ~/venv/bin/python gags_build.py <Microsoft-Rocketbox> <carpeta temporal> [todo|clips]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import players_extract as X, players_rig as G
from pack import write_pack
ROOT, EX = sys.argv[1], sys.argv[2]; WHAT = sys.argv[3] if len(sys.argv) > 3 else 'todo'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
IX = G.IX; tau = 2 * np.pi

CAST = {'segur': ('Professions/Security_Male_01', 'm171'), 'medico': ('Professions/Medical_Male_03', 'm153'), 'jardin': ('Professions/Gardener_Male_01', 'm106'), 'sport': ('Professions/Sports_Male_03', 'm300'), 'fan': ('Adults/Male_Adult_08', 'm014')}
X.AV = {k: 'Avatars/' + v[0] for k, v in CAST.items()}
X.AN = ['m_idle_neutral_01', 'm_idle_breathe_01', 'm_idle_look_around_01', 'm_gestic_laugh_extreme', 'm_sit_chair_idle_neutral_01', 'm_wave_02', 'm_cheer_05', 'm_gestic_shrug_01', 'm_dancing_silly', 'm_take_picture',
        'xy/m_walk_neutral', 'xy/m_walk_cool_01', 'xy/m_walk_drunk', 'xy/m_run_neutral', 'xy/m_run_fast_01', 'xy/m_run_funny_02']
RATIO = .62
_load = X.load
def load(p):                                                     # al cargar una malla, se aligera (de lejos no hace falta tanta)
    import bpy
    arm = _load(p)
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        m = o.modifiers.new('menos', 'DECIMATE'); m.ratio = RATIO; dg = bpy.context.evaluated_depsgraph_get(); dis = [q for q in o.modifiers if q.type == 'ARMATURE']
        for q in dis: q.show_viewport = False
        dg.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me
    return arm
X.load = load

def mesh(k, cell, rig0):
    """Malla con el atlas común. Rojo del vértice: 0 piel de cuerpo/ropa, 1 cabeza; verde: hueso de la cabeza."""
    d = np.load(f'{EX}/{k}.npz'); rig = G.Rig(f'{EX}/{k}.npz'); P, N, uv, mat, wt = d['pos'], d['nrm'], d['uv'], d['mat'], d['wt']; mats = [str(m) for m in d['mats']]
    keep = np.array(['opacity' not in mats[m].lower() and 'stetoskop' not in mats[m].lower() and 'equipment' not in mats[m].lower() for m in mat]); keep = keep.reshape(-1, 3).all(1).repeat(3)
    P, N, uv, mat, wt = P[keep], N[keep], uv[keep], mat[keep], wt[keep]; head = np.array(['head' in mats[m].lower() for m in mat])
    W = np.zeros((len(P), len(G.KEEP)))
    for i, n in enumerate(d['wn']):
        n = str(n).replace(G.B, '')
        if n in rig.to: W[:, rig.to[n]] += wt[:, i]
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w /= w.sum(1, keepdims=True)
    dif = np.linalg.norm(rig.bind[:, :3, 3] - rig0.bind[:, :3, 3], axis=1); print(k, len(P) // 3, 'tri · hueso más distinto', G.KEEP[int(dif.argmax())], round(float(dif.max()), 3), mats)
    M = rig0.bind @ np.linalg.inv(rig.bind); S = np.einsum('vk,vkij->vij', w, M[j]); P = np.einsum('vij,vj->vi', S[:, :3, :3], P) + S[:, :3, 3]; N = np.einsum('vij,vj->vi', S[:, :3, :3], N)
    u = np.clip(uv % 1.00001, .002, .998); cx, cy = cell; u = np.stack([(u[:, 0] + cx + head) / 4, (u[:, 1] + cy) / 3], 1)
    c = np.zeros((len(P), 4), np.uint8); c[:, 0] = head * 255; c[:, 3] = 255
    key = np.concatenate([np.round(P * 20000), np.round(N * 40), np.round(u * 16384)], 1); _, a, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return dict(position=P[a], normal=N[a], uv=u[a], color=c[a], joints=j[a], weights=w[a], index=inv.reshape(-1, 3))

CELL = {'segur': (0, 0), 'medico': (2, 0), 'jardin': (0, 1), 'sport': (2, 1), 'fan': (0, 2)}
def atlas():
    for k, q in (('color', 80), ('normal', 62)):
        A = Image.new('RGB', (2048, 1536), (0, 0, 0) if k == 'color' else (128, 128, 255))
        for n, (cx, cy) in CELL.items():
            f, t = CAST[n]
            for h, part in enumerate(('body', 'head')): A.paste(Image.open(f'{ROOT}/Assets/Avatars/{f}/Textures/{t}_{part}_{k}.tga').convert('RGB').resize((512, 512), Image.LANCZOS), ((cx + h) * 512, cy * 512))
        if k == 'normal': A = A.resize((1024, 768), Image.LANCZOS)
        A.save(f'{OUT}/gags-{k[0]}.webp', quality=q, method=6)

def build(rig):
    from players_clips import Pose, find_curl, keys, st, nrm
    find_curl(rig); C = {}; info = {}; raw = lambda n: rig.clip(f'{EX}/{n}.npz')
    def put(n, R, T, fps=30, lp=True, **k): C[n] = dict(fps=fps, loop=lp, world=rig.fk(R, T)); info[n] = dict(dur=round(len(R) / fps, 3), loop=lp, **k)
    def slim(n, src, a, m, x, fps): R, T = raw(src); R, T = G.loop(R, T, a, m, x) if x else (R[:-1], T[:-1]); R, T = G.resample(R, T, round(len(R) * fps / 30)); put(n, R, T, fps); return R, T
    def moving(src):                                             # quita el avance; devuelve la velocidad
        R, T = raw(src); F = len(R) - 1; d = float(T[-1, 2] - T[0, 2]); T = T[:-1].copy(); T[:, 2] -= T[0, 2] + d * np.arange(F) / F; return R[:-1], T, round(d / F * 30, 3)
    slim('idle', 'm_idle_neutral_01', 0, 0, 0, 12); slim('mira', 'm_idle_look_around_01', 0, 0, 0, 12); slim('risa', 'm_gestic_laugh_extreme', 30, 110, 14, 20); slim('saluda', 'm_wave_02', 40, 96, 12, 20); slim('viva', 'm_cheer_05', 20, 100, 12, 20); slim('baila', 'm_dancing_silly', 60, 200, 16, 20)
    for n, s in (('anda', 'm_walk_neutral'), ('chulo', 'm_walk_cool_01'), ('beodo', 'm_walk_drunk'), ('corre', 'm_run_neutral'), ('vuela', 'm_run_fast_01'), ('tonto', 'm_run_funny_02')): R, T, v = moving(s); put(n, R, T, 30, v=v)
    arm = lambda p, S, tg, pole, k=1.: p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', tg, np.array(pole, float), k)
    leg = lambda p, S, tg, pole, k=1.: p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', tg, np.array(pole, float), k)

    # corre con el flotador puesto: las manos sujetan el aro
    R, T, v = moving('m_run_funny_02'); p = Pose(rig, R, T); c = p.p('Pelvis')
    for S, k in (('L', 1), ('R', -1)): arm(p, S, c + [k * .40, .10, .10], [k, -.2, -.6]); p.hand(S, [-.1 * k, -.3, 1], [-k, -.5, 0]); p.curl(S, .5, .3)
    put('flota', p.R, p.T, 30, v=v)
    # camilleros: carrera corta con los brazos estirados hacia las varas
    R, T, v = moving('m_run_neutral'); p = Pose(rig, R, T); y = p.p('Pelvis')[:, 1:2]
    for S, k in (('L', 1), ('R', -1)): arm(p, S, np.concatenate([np.full_like(y, k * .30), y * .35 + .50, np.full_like(y, .04)], 1), [k * .4, 0, -1]); p.hand(S, [0, -.5, 1], [-k, 0, 0]); p.curl(S, 1.25, .6)
    put('carga', p.R, p.T, 30, v=v)
    # huye mirando atrás con los brazos en alto
    R, T, v = moving('m_run_fast_01'); p = Pose(rig, R, T); F = p.F; u = np.arange(F) / F
    for S, k in (('L', 1), ('R', -1)): arm(p, S, p.p(f'{S} UpperArm') + np.stack([k * (.22 + .08 * np.sin(tau * u * 2)), .40 + .06 * np.sin(tau * u * 2 + k), .12 + 0 * u], 1), [k, .1, -.3]); p.curl(S, .1, .1)
    p.turn('Neck', [0, 1, 0], .45); p.turn('Head', [0, 1, 0], .55); put('huye', p.R, p.T, 30, v=v)

    # patinazo: los pies se van por delante y cae de espaldas (la raíz avanza en gags.js); 0,62 s hasta el suelo
    Rr, Tr, _ = moving('m_run_fast_01'); n = 45; t = np.arange(n) / 30; f = (np.arange(n) * np.clip(1 - t / .5, .0, 1)).astype(int) % len(Rr); b = np.minimum(f, len(Rr) - 1); R = Rr[b].copy(); T = Tr[b].copy(); T[:, 0] = 0; T[:, 2] = 0
    Ri, Ti = raw('m_idle_breathe_01'); R = G.mixR(R, np.broadcast_to(Ri[0], R.shape), st(t, .05, .4)); T[:, 1] = keys(t, (0, .90), (.16, .95), (.32, 1.02), (.62, .145), (.74, .20), (.90, .135), (1.5, .135)); p = Pose(rig, R, T)
    tilt = keys(t, (0, 0), (.14, -.25), (.34, -1.05), (.62, -1.60), (.76, -1.50), (.9, -1.57), (1.5, -1.57)); p.turn('Pelvis', [1, 0, 0], tilt); q = G.rot([1, 0, 0], tilt); loc = lambda x, y, z: np.einsum('fij,fj->fi', q, np.stack([np.broadcast_to(np.asarray(a, float), (n,)) for a in (x, y, z)], 1))
    for S, k in (('L', 1), ('R', -1)):
        h = p.p(f'{S} Thigh'); z = keys(t, (0, .0), (.2, .42 if k > 0 else .25), (.4, .62 if k > 0 else .5), (.62, .5), (.95, .30 if k > 0 else .10), (1.5, .28 if k > 0 else .06)); d = keys(t, (0, -.82), (.3, -.62), (.62, -.62), (.95, -.72 if k > 0 else -.84), (1.5, -.70 if k > 0 else -.86)); leg(p, S, h + loc(k * .06, d, z), [k * .3, .7, 1.], st(t, 0, .1))
        a = p.p(f'{S} UpperArm'); an = keys(t, (0, 0.), (.3, 2.6), (.62, 1.9), (.9, 1.55), (1.5, 1.55)); arm(p, S, a + loc(k * (.18 + .30 * np.sin(np.clip(an, 0, np.pi))), -.46 * np.cos(an), .20 * np.clip(1 - t / .6, 0, 1)), [k, 0, -.4]); p.curl(S, .15, .1)
    p.turn('Head', [1, 0, 0], keys(t, (0, 0), (.3, .5), (.62, .1), (.7, -.12), (.95, .10), (1.5, .05))); put('patina', p.R, p.T, 30, False, suelo=.62)

    # tumbado boca arriba cogiéndose la rodilla (el lesionado de toda la vida): origen en la espalda, cabeza hacia -Z
    n = 40; u = np.arange(n) / n; R = np.broadcast_to(Ri[0], (n,) + Ri[0].shape); T = np.zeros((n, 3)); T[:, 1] = .13; p = Pose(rig, R, T); sw = np.sin(tau * u); p.turn('Pelvis', [1, 0, 0], -np.pi / 2); p.turn('Pelvis', [0, 0, 1], .16 * sw)
    h = p.p('R Thigh'); leg(p, 'R', h + np.stack([-.02 + .05 * sw, .13 + .04 * np.cos(tau * u), .30 + 0 * u], 1), [-.15, 1, .2]); h = p.p('L Thigh'); leg(p, 'L', h + np.stack([.10 + 0 * u, .02 + 0 * u, .82 + 0 * u], 1), [.2, 1, 0]); kn = p.p('R Calf')
    p.turn('Spine', [1, 0, 0], .28); p.turn('Spine1', [1, 0, 0], .22)
    for S, k in (('L', 1), ('R', -1)): arm(p, S, kn + [k * .07, -.02, .03], [k, .1, -.3]); p.curl(S, .9, .5)
    p.turn('Head', [0, 1, 0], .35 * np.sin(tau * u * 2)); p.turn('Head', [1, 0, 0], -.15); put('duele', p.R, p.T, 24)

    # sentado al volante: normal y con la mano en el corazón (suena el himno)
    R, T = raw('m_sit_chair_idle_neutral_01'); R, T = G.resample(R[:-1], T[:-1], 40); T = T - T[:, :] * [1, 0, 1]
    for nm in ('volante', 'patria', 'cuelga'):
        p = Pose(rig, R, T); c = p.p('Pelvis')
        for S, k in (('L', 1), ('R', -1)):
            leg(p, S, c + [k * .16, -.36 if nm != 'cuelga' else -.42, .52 if nm != 'cuelga' else .46], [k * .2, 1, .6]); p.setr(f'{S} Foot', np.broadcast_to(rig.bind[IX[f'{S} Foot']][:3, :3], (p.F, 3, 3)))
            if nm == 'cuelga': arm(p, S, p.p(f'{S} UpperArm') + [k * .10, .46, .10], [k, -.2, .3]); p.hand(S, [0, 1, 0], [0, 0, 1]); p.curl(S, 1.2, .5)
            elif nm == 'volante' or S == 'L': arm(p, S, c + [k * .15, .42, .44], [k, -.9, 0]); p.hand(S, [-.5 * k, .3, .8], [0, -1, .3]); p.curl(S, .9, .4)
            else: s2 = p.W[:, IX['Spine2']] @ np.linalg.inv(rig.bind[IX['Spine2']]); q1 = (s2 @ np.array([-.02, 1.30, .20, 1.]))[:, :3]; arm(p, S, q1, [-.8, -.7, .1]); p.hand(S, [.93, .3, -.16], [.05, 0, -1]); p.curl(S, .1, .05)
        put(nm, p.R, p.T, 12, y=round(float(c[0, 1]), 3))

    # boca abajo, arrastrado con los brazos por delante (origen en el pecho, cabeza hacia +Z)
    n = 24; u = np.arange(n) / n; R = np.broadcast_to(Ri[0], (n,) + Ri[0].shape); T = np.zeros((n, 3)); T[:, 1] = .15; p = Pose(rig, R, T); p.turn('Pelvis', [1, 0, 0], np.pi / 2 - .06)
    for S, k in (('L', 1), ('R', -1)): arm(p, S, p.p(f'{S} UpperArm') + np.stack([k * .10 + 0 * u, .16 + .03 * np.sin(tau * u + k), .47 + 0 * u], 1), [k, .2, 0]); p.curl(S, 1.1, .5); leg(p, S, p.p(f'{S} Thigh') + np.stack([k * .14 + .05 * np.sin(tau * u + k), .06 + .06 * np.sin(tau * u * 2 + k * 2), -.80 + 0 * u], 1), [k * .4, -1, 0])
    p.turn('Head', [1, 0, 0], -.7); put('arrastra', p.R, p.T, 24)

    # foto de uno mismo: brazo derecho con el móvil, la otra mano haciendo la uve
    R, T = G.resample(Ri[:-1], Ti[:-1], 40); p = Pose(rig, R, T); s = p.p('R UpperArm'); arm(p, 'R', s + [-.10, .22, .44], [-1, -.6, 0]); p.hand('R', [.1, .9, .2], [0, 0, -1]); p.curl('R', .5, .3); s = p.p('L UpperArm'); arm(p, 'L', s + [.12, .16, .26], [1, -1, 0]); p.hand('L', [0, 1, .1], [0, 0, 1])
    for f_, a in ((0, .9), (1, 0), (2, 0), (3, 1.4), (4, 1.4)):
        for nme in (f'L Finger{f_}', f'L Finger{f_}1'): b_ = IX[nme]; L = (np.linalg.inv(rig.bind[rig.par[b_]]) @ rig.bind[b_])[:3, :3]; import players_clips as PC; p.R[:, b_] = L @ G.rot(PC.CURL['L'], a if f_ else .5)
    p.up(); p.turn('Head', [0, 0, 1], .16); p.turn('Spine1', [0, 1, 0], .2); put('selfi', p.R, p.T, 12)
    return C, info

if __name__ == '__main__':
    import multiprocessing as mp
    with ProcessPoolExecutor(4, mp_context=mp.get_context('fork')) as ex:
        if WHAT == 'todo':
            for r in ex.map(X.avatar, X.AV): print(*r)
        todo = [n for n in X.AN if not os.path.exists(f'{EX}/{n.split("/")[-1]}.npz')]
        for r in ex.map(X.clip, todo): print(*r, end=' · ')
    rig = G.Rig(f'{EX}/sport.npz'); M = {k: mesh(k, c, rig) for k, c in CELL.items()}
    if WHAT == 'todo': atlas()
    clips, info = build(rig); write_pack(f'{OUT}/gags.pack', M, dict(names=G.KEEP, bind=rig.bind), clips, {'clips': info}); print(info)
