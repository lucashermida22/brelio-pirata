"""Empaquetador de recursos de «Noche de Selecciones» (formato SEL1, gzip).

write_pack(path, meshes, skeleton=None, clips=None, extras=None)
  meshes:   {name: dict(position=(N,3), index=(M,) , normal=(N,3)?, uv=(N,2)?, uv2=(N,2)?, color=(N,4) 0..255?, joints=(N,4) int?, weights=(N,4) float?)}
            model space: metres, Y up, facing +Z, feet at y=0. uv origin = TOP-LEFT of the image (v down).
  skeleton: dict(names=[...], bind=(B,4,4) world matrices of the bones in bind pose, row-major numpy convention M@p)
  clips:    {name: dict(fps=30, loop=True, world=(F,B,4,4) world matrices of the bones per frame)}  -> stored as skinning transform world@inv(bind) (quat + translation, rigid)
  extras:   any JSON
Blender (Z up, facing -Y) -> ours: use to_yup() on 4x4 world matrices and points.
"""
import gzip, json, struct
import numpy as np

C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)   # (x,y,z) -> (x,z,-y)

def to_yup_points(p):
    p = np.asarray(p, float); return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)

def to_yup(m):
    """4x4 (…,4,4) world matrix from Blender Z-up into our Y-up world: C M C^-1."""
    return C @ np.asarray(m, float) @ np.linalg.inv(C)

def mat2quat(m):
    m = np.asarray(m, float); r = m[..., :3, :3].copy()
    r /= np.linalg.norm(r, axis=-2, keepdims=True)
    out = np.empty(r.shape[:-2] + (4,))
    K = np.empty(r.shape[:-2] + (4, 4))
    a, b, c, d, e, f, g, h, i = [r[..., y, x] for y in range(3) for x in range(3)]
    K[..., 0, 0] = a - e - i; K[..., 1, 1] = e - a - i; K[..., 2, 2] = i - a - e; K[..., 3, 3] = a + e + i
    K[..., 0, 1] = K[..., 1, 0] = b + d; K[..., 0, 2] = K[..., 2, 0] = c + g; K[..., 1, 2] = K[..., 2, 1] = f + h
    K[..., 0, 3] = K[..., 3, 0] = h - f; K[..., 1, 3] = K[..., 3, 1] = c - g; K[..., 2, 3] = K[..., 3, 2] = d - b
    w, v = np.linalg.eigh(K / 3); out = v[..., :, 3]
    return out   # x y z w

def write_pack(path, meshes, skeleton=None, clips=None, extras=None):
    blob = bytearray()
    def put(a, dtype):
        a = np.ascontiguousarray(np.asarray(a).astype(dtype))
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    J = {'meshes': {}, 'clips': {}, 'extras': extras or {}}
    for name, m in meshes.items():
        P = np.asarray(m['position'], np.float32); n = len(P); d = {'n': n, 'a': {}}
        lo, hi = P.min(0), P.max(0); s = np.maximum(hi - lo, 1e-6)
        d['lo'] = lo.tolist(); d['s'] = s.tolist()
        q = np.round((P - lo) / s * 65535).astype(np.uint16); q = np.concatenate([q, np.zeros((n, 1), np.uint16)], 1)
        d['a']['position'] = put(q, np.uint16)
        if m.get('normal') is not None:
            N = np.asarray(m['normal'], float); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            q = m.get('nq', 32767)      # nq: pasos de la normal; 127 pesa mucho menos comprimida
            d['a']['normal'] = put(np.concatenate([np.round(np.round(N * q) * (32767 / q)), np.zeros((n, 1))], 1), np.int16)
        for k in ('uv', 'uv2'):
            if m.get(k) is not None: d['a'][k] = put(m[k], np.float32)
        if m.get('color') is not None:
            c = np.asarray(m['color']); c = np.concatenate([c, np.full((n, 1), 255)], 1) if c.shape[1] == 3 else c
            d['a']['color'] = put(c, np.uint8)
        if m.get('joints') is not None:
            w = np.asarray(m['weights'], float); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); w8 = np.round(w * 255).astype(int)
            w8[np.arange(n), w8.argmax(1)] += 255 - w8.sum(1)
            d['a']['joints'] = put(m['joints'], np.uint8); d['a']['weights'] = put(w8, np.uint8)
        idx = np.asarray(m['index']).ravel(); d['i'] = [put(idx, np.uint16 if n < 65536 else np.uint32), len(idx), 2 if n < 65536 else 4]
        J['meshes'][name] = d
    if skeleton:
        bind = np.asarray(skeleton['bind'], float); ib = np.linalg.inv(bind)
        J['skel'] = {'names': list(skeleton['names']), 'bind': [round(float(x), 6) for x in bind.transpose(0, 2, 1).ravel()]}   # column-major
        ts = 8.0; J['tscale'] = ts
        for name, c in (clips or {}).items():
            S = np.asarray(c['world'], float) @ ib[None]; Q = mat2quat(S)
            for f in range(1, len(Q)):                       # same hemisphere between frames
                neg = (Q[f] * Q[f - 1]).sum(-1) < 0; Q[f][neg] *= -1
            T = np.clip(S[..., :3, 3] / ts, -1, 1)
            data = np.concatenate([Q, T, np.zeros(T.shape[:-1] + (1,))], -1)          # (F,B,8)
            J['clips'][name] = {'o': put(np.round(data * 32767), np.int16), 'frames': len(Q), 'fps': c.get('fps', 30), 'loop': bool(c.get('loop', True))}
    js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
    raw = b'SEL1' + struct.pack('<I', len(js)) + js + bytes(blob)
    with open(path, 'wb') as f: f.write(gzip.compress(raw, 9))
    print(path, 'raw', len(raw), 'gz', round(len(open(path, 'rb').read()) / 1024), 'KB', {k: (v['n'], v['i'][1] // 3) for k, v in J['meshes'].items()}, {k: v['frames'] for k, v in J['clips'].items()})
