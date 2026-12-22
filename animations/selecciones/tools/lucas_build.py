"""Escena «lucas» (secretos/lucas.js): un avatar genérico con bata de Microsoft Rocketbox (MIT) y sus movimientos.
Escribe assets/lucas.pack, assets/lucas-c.webp y assets/lucas-n.webp. La acreditación de la bata se cambia por una de Lerelio.
Uso: ~/venv/bin/python lucas_build.py <Microsoft-Rocketbox> <carpeta temporal>
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw
import players_extract as X, players_rig as G
from pack import write_pack
ROOT, EX = sys.argv[1], sys.argv[2]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); IX = G.IX; tau = 2 * np.pi
X.AV = {'lucas': 'Avatars/Professions/Medical_Male_03'}
X.AN = ['m_idle_breathe_01', 'm_cheer_05', 'm_cheer_04', 'm_gestic_laugh_extreme']

def mesh(rig):
    """Rojo del vértice: 0 cuerpo, 1 cabeza."""
    d = np.load(f'{EX}/lucas.npz'); P, N, uv, mat, wt = d['pos'], d['nrm'], d['uv'], d['mat'], d['wt']; mats = [str(m).lower() for m in d['mats']]; print(mats)
    keep = np.array([not any(w in mats[m] for w in ('opacity', 'stetoskop', 'equipment')) for m in mat]).reshape(-1, 3).all(1).repeat(3); P, N, uv, mat, wt = P[keep], N[keep], uv[keep], mat[keep], wt[keep]; head = np.array(['head' in mats[m] for m in mat])
    W = np.zeros((len(P), len(G.KEEP)))
    for i, n in enumerate(d['wn']):
        n = str(n).replace(G.B, '')
        if n in rig.to: W[:, rig.to[n]] += wt[:, i]
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w /= w.sum(1, keepdims=True)
    u = np.clip(uv % 1.00001, .001, .999); u = np.stack([(u[:, 0] + head) / 2, u[:, 1]], 1); c = np.zeros((len(P), 4), np.uint8); c[:, 0] = head * 255; c[:, 3] = 255
    key = np.concatenate([np.round(P * 20000), np.round(N * 40), np.round(u * 16384)], 1); _, a, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); print(len(P) // 3, 'triángulos', len(a), 'vértices')
    return dict(position=P[a], normal=N[a], uv=u[a], color=c[a], joints=j[a], weights=w[a], index=inv.reshape(-1, 3))

def atlas():
    T = f'{ROOT}/Assets/Avatars/Professions/Medical_Male_03/Textures/m153_'
    for k, q in (('color', 86), ('normal', 74)):
        A = Image.new('RGB', (2048, 1024))
        for h, part in enumerate(('body', 'head')):
            im = Image.open(f'{T}{part}_{k}.tga').convert('RGB')
            if h == 0 and k == 'color':      # acreditación
                x0, y0, x1, y1 = 409 + 983, 1802 + 168, 409 + 1108, 1802 + 234; b = Image.new('RGB', ((x1 - x0) * 4, (y1 - y0) * 4), '#f4f6fa'); g = ImageDraw.Draw(b); W, H = b.size
                g.rectangle([0, 0, W, 70], fill='#0a3a8c'); g.ellipse([20, 90, 150, 220], outline='#0a3a8c', width=12); g.ellipse([62, 70, 200, 208], outline='#e0301e', width=8); g.rectangle([250, 100, W - 30, 124], fill='#1b2434'); g.rectangle([250, 150, W - 90, 168], fill='#8993a5'); g.rectangle([250, 190, W - 140, 208], fill='#8993a5'); im.paste(b.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
            A.paste(im.resize((1024, 1024), Image.LANCZOS), (h * 1024, 0))
        if k == 'normal': A = A.resize((1024, 512), Image.LANCZOS)
        A.save(f'{OUT}/lucas-{k[0]}.webp', quality=q, method=6)

def build(rig):
    from players_clips import Pose, find_curl, keys, st
    find_curl(rig); C = {}; info = {}; raw = lambda n: rig.clip(f'{EX}/{n}.npz')
    def put(n, R, T, fps=30, lp=True, **k): C[n] = dict(fps=fps, loop=lp, world=rig.fk(R, T)); info[n] = dict(dur=round(len(R) / fps, 3), loop=lp, **k)
    def slim(n, src, a, m, x, fps, lp=True): R, T = raw(src); R, T = G.loop(R, T, a, m, x) if x else (R[a:a + m] if m else R[:-1], T[a:a + m] if m else T[:-1]); R, T = G.resample(R, T, round(len(R) * fps / 30), lp); put(n, R, T, fps, lp)
    arm = lambda p, S, tg, pole, k=1.: p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', tg, np.array(pole, float), k)
    Ri, Ti = raw('m_idle_breathe_01'); Ri, Ti = G.resample(Ri[:-1], Ti[:-1], 60); Ti = Ti - Ti.mean(0) * [1, 0, 1]
    put('idle', Ri, Ti, 15); slim('viva', 'm_cheer_05', 20, 100, 12, 20); slim('risa', 'm_gestic_laugh_extreme', 30, 110, 14, 20)

    # al mando: la izquierda en la consola; la derecha duda encima del botón, sube y lo aplasta (contacto en 2,30 s)
    n = 105; t = np.arange(n) / 30; b = np.arange(n) // 2 % 60; p = Pose(rig, Ri[b], Ti[b]); BOT = np.array([-.17, 1.075, .50])
    lean = keys(t, (0, .10), (1.1, .16), (1.75, -.10), (2.05, -.12), (2.30, .30), (2.55, .24), (3.5, .22)); p.turn('Spine', [1, 0, 0], lean * .5); p.turn('Spine1', [1, 0, 0], lean * .5); p.turn('Neck', [1, 0, 0], -.1 - lean * .2)
    arm(p, 'L', np.array([.34, 1.03, .40]) + np.zeros((n, 3)), [1, -.6, -.4]); p.hand('L', [-.2, -.1, 1], [0, -1, 0]); p.curl('L', .25, .1)
    h = keys(t, (0, [-.20, 1.27, .42]), (.5, [-.13, 1.25, .46]), (1.0, [-.21, 1.24, .43]), (1.35, [-.18, 1.28, .42]), (1.85, [-.34, 1.93, .10]), (2.12, [-.34, 1.97, .06]), (2.30, BOT), (2.42, BOT + [0, -.012, 0]), (3.5, BOT + [0, -.008, 0]))
    arm(p, 'R', h, [-1, -.35, -.3]); up = st(t, 1.4, 1.85) * (1 - st(t, 2.12, 2.28)); p.hand('R', np.stack([.1 + 0 * t, up * 1.2 - .12, 1 - up * .7], 1), np.stack([0 * t, -1 + up * .6, up * .9], 1)); p.curl('R', .18, .1); put('pulsa', p.R, p.T, 30, False, contacto=2.30)

    # corazón con los brazos por encima de la cabeza, balanceándose
    n = 48; u = np.arange(n) / n; b = np.arange(n) * 60 // n; p = Pose(rig, Ri[b], Ti[b]); s = np.sin(tau * u)
    p.turn('Spine', [0, 0, 1], .07 * s); p.turn('Spine1', [0, 0, 1], .06 * s); c = p.p('Head')
    for S, k in (('L', 1), ('R', -1)): arm(p, S, c + np.stack([k * .035 - .03 * s, .43 + .012 * np.cos(tau * u * 2), .05 + 0 * u], 1), [k, .35, .1]); p.hand(S, [-k * .75, -.65, .05], [-k * .2, -.75, .1]); p.curl(S, .35, .1)
    put('corazon', p.R, p.T, 24)

    # va a dar un abrazo: abre los brazos, se inclina y los cierra… en el aire (cierre en 1,5 s)
    n = 75; t = np.arange(n) / 30; b = np.arange(n) // 2 % 60; p = Pose(rig, Ri[b], Ti[b]); ab = st(t, .05, .6); ci = st(t, 1.15, 1.5); lean = .10 * ab + .20 * ci; p.turn('Spine', [1, 0, 0], lean * .6); p.turn('Spine1', [1, 0, 0], lean * .5)
    for S, k in (('L', 1), ('R', -1)):
        a = p.p(f'{S} UpperArm'); o = a + [k * .36, .02, .36]; c = p.p('Spine2') + np.array([-k * .10, .10 if k > 0 else .02, .36]); tg = o * (1 - ci[:, None]) + c * ci[:, None]; arm(p, S, tg, [k, -.5, -.2], ab); p.hand(S, np.stack([k * (.6 - 1.5 * ci), .05 + 0 * t, .7 - .35 * ci], 1), np.stack([-k * (.8 - .7 * ci), 0 * t, .55 - 1.4 * ci], 1), ab); p.curl(S, .22, .1, ab)
    put('abraza', p.R, p.T, 30, False, cierre=1.5)

    # «yo qué sé»: hombros arriba, palmas al cielo y cabeza ladeada
    n = 60; t = np.arange(n) / 24; b = np.arange(n) * 15 // 24 % 60; p = Pose(rig, Ri[b], Ti[b]); k = st(t, .10, .50) * (1 - st(t, 1.75, 2.3)); e = k * (1 + .10 * np.sin(t * 9) * np.exp(-t))
    p.turn('Neck', [0, 0, 1], -.10 * k); p.turn('Head', [0, 0, 1], -.16 * k); p.turn('Spine1', [1, 0, 0], -.06 * k)
    for S, s in (('L', 1), ('R', -1)):
        p.turn(f'{S} Clavicle', [0, 0, 1], s * .34 * e); a = p.p(f'{S} UpperArm'); arm(p, S, a + np.stack([s * (.30 + .06 * k), -.30 + .05 * e, .27 + 0 * t], 1), [s * .5, -1, -.5], k); p.hand(S, [s * .75, .12, .65], [0, 1, .1], k); p.curl(S, .22, .12, k)
    put('hombros', p.R, p.T, 24, False)
    return C, info

if __name__ == '__main__':
    import multiprocessing as mp
    with ProcessPoolExecutor(4, mp_context=mp.get_context('fork')) as ex:
        L = [ex.submit(X.avatar, 'lucas')] if not os.path.exists(f'{EX}/lucas.npz') else []
        for f in L + [ex.submit(X.clip, n) for n in X.AN if not os.path.exists(f'{EX}/{n}.npz')]: print(*f.result())
    rig = G.Rig(f'{EX}/lucas.npz'); atlas(); M = mesh(rig); clips, info = build(rig); write_pack(f'{OUT}/lucas.pack', {'cuerpo': M}, dict(names=G.KEEP, bind=rig.bind), clips, {'clips': info}); print(info)
