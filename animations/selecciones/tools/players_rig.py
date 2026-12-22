"""Esqueleto reducido (42 huesos) de los jugadores: retargeting de los clips de Rocketbox, bucles sin costura, IK de dos huesos y poses a mano."""
import numpy as np
B = 'Bip01 '
FING = [f'{s} Finger{f}{p}' for s in 'LR' for f in range(5) for p in ('', '1')]
KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')] + FING
IX = {n: i for i, n in enumerate(KEEP)}

def rigid(m):
    m = np.array(m, float); u, _, v = np.linalg.svd(m[..., :3, :3]); m[..., :3, :3] = u @ v; return m

class Rig:
    def __init__(s, npz):
        d = np.load(npz); names = [n.replace(B, '') for n in d['bones']]; par = d['parent']; W = rigid(d['bind'])
        s.bind = np.array([W[names.index(k)] for k in KEEP]); s.par = []
        for k in KEEP:
            p = par[names.index(k)]
            while p >= 0 and names[p] not in KEEP: p = par[p]
            s.par.append(KEEP.index(names[p]) if p >= 0 else -1)
        s.order = sorted(range(len(KEEP)), key=s.depth); s.ch = {i: [j for j in range(len(KEEP)) if s.under(j, i)] for i in range(len(KEEP))}
        s.loc = np.array([W_ if s.par[i] < 0 else np.linalg.inv(s.bind[s.par[i]]) @ W_ for i, W_ in enumerate(s.bind)])
        # a qué hueso reducido va cada hueso original (para los pesos)
        s.to = {}
        for i, n in enumerate(names):
            p = i
            while names[p] not in KEEP: p = par[p]
            s.to[n] = KEEP.index(names[p])
    def depth(s, i): return 0 if s.par[i] < 0 else 1 + s.depth(s.par[i])
    def under(s, j, i):
        while j >= 0:
            if j == i: return True
            j = s.par[j]
        return False
    def fk(s, R, root):             # R (F,B,3,3) rotaciones locales, root (F,3) → mundo (F,B,4,4)
        F = len(R); W = np.zeros((F, len(KEEP), 4, 4)); L = np.zeros_like(W); L[..., 3, 3] = 1; L[..., :3, :3] = R; L[..., :3, 3] = s.loc[None, :, :3, 3]; L[:, 0, :3, 3] = root
        for i in s.order: W[:, i] = L[:, i] if s.par[i] < 0 else W[:, s.par[i]] @ L[:, i]
        return W
    def clip(s, npz):               # clip de Rocketbox → (R locales, raíz)
        d = np.load(npz); names = [n.replace(B, '') for n in d['bones']]; W = rigid(d['world'][:, [names.index(k) for k in KEEP]])
        R = np.array([W[:, i, :3, :3] if s.par[i] < 0 else np.swapaxes(W[:, s.par[i], :3, :3], 1, 2) @ W[:, i, :3, :3] for i in range(len(KEEP))]).transpose(1, 0, 2, 3)
        return R, W[:, 0, :3, 3].copy()

def qfrom(R):
    from pack import mat2quat
    m = np.zeros(R.shape[:-2] + (4, 4)); m[..., :3, :3] = R; m[..., 3, 3] = 1; return mat2quat(m)
def qto(q):
    q = q / np.linalg.norm(q, axis=-1, keepdims=True); x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)
def mixR(A, C, k):                  # interpola rotaciones (k escalar o por fotograma)
    a, c = qfrom(A), qfrom(C); k = np.asarray(k, float); k = k.reshape(k.shape + (1,) * (a.ndim - k.ndim)); c = np.where((a * c).sum(-1, keepdims=True) < 0, -c, c); return qto(a * (1 - k) + c * k)
def loop(R, T, a, n, x):            # n fotogramas desde a; los x últimos se funden con los x anteriores a a (bucle exacto)
    R1, T1 = R[a:a + n].copy(), T[a:a + n].copy(); k = np.arange(1, x + 1) / (x + 1); k = k * k * (3 - 2 * k)
    R1[-x:] = mixR(R[a + n - x:a + n], R[a - x:a], k); T1[-x:] = T[a + n - x:a + n] * (1 - k[:, None]) + T[a - x:a] * k[:, None]; return R1, T1
def resample(R, T, n, wrap=True):   # a n fotogramas
    F = len(R); u = np.arange(n) * F / n if wrap else np.linspace(0, F - 1, n); i = np.floor(u).astype(int); f = u - i; j = (i + 1) % F if wrap else np.minimum(i + 1, F - 1)
    return mixR(R[i], R[j], f), T[i] * (1 - f[:, None]) + T[j] * f[:, None]
def rot(ax, a):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); a = np.asarray(a, float)[..., None, None]; return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * (K @ K)
def between(a, b):                  # giro mínimo que lleva a → b (vectores (…,3))
    a = a / np.linalg.norm(a, axis=-1, keepdims=True); b = b / np.linalg.norm(b, axis=-1, keepdims=True); q = np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1); return qto(q)
