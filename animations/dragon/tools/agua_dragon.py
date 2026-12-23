"""Lee dragon.glb y da la malla ya movida (metros del plano) en cualquier segundo del clip «cascada»."""
import json, struct, numpy as np
TIPO = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def rot(q):
    x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w),
                     2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1).reshape(q.shape[:-1]+(3, 3))

class Dragon:
    def __init__(s, glb, plano, clip='cascada'):
        f = open(glb, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]
        s.j = j = json.loads(f[20:20+n]); b = f[28+n:]
        def acc(i):
            a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(TIPO[a['componentType']]); k = NUM[a['type']]
            o = v.get('byteOffset', 0)+a.get('byteOffset', 0); paso = v.get('byteStride') or t.itemsize*k
            r = np.ndarray((a['count'], k), t, b, o, (paso, t.itemsize)).copy()
            return r.astype(np.float32)/np.iinfo(t).max if a.get('normalized') and t.kind == 'u' else r
        P = j['meshes'][0]['primitives']; s.P = []; s.J = []; s.W = []; s.T = []; s.ala = []; base = 0
        for p in P:
            a = p['attributes']; v = acc(a['POSITION']); s.P.append(v); s.J.append(acc(a['JOINTS_0'])); s.W.append(acc(a['WEIGHTS_0']))
            tri = acc(p['indices']).reshape(-1, 3).astype(np.int64)+base; s.T.append(tri); s.ala.append(np.full(len(tri), p['material'] == 1)); base += len(v)
        s.P, s.J, s.W, s.T, s.ala = (np.concatenate(x) for x in (s.P, s.J.copy(), s.W, s.T, s.ala))
        sk = j['skins'][0]; s.hue = sk['joints']; s.inv = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
        N = j['nodes']; s.padre = [-1]*len(N)
        for i, d in enumerate(N):
            for h in d.get('children', []): s.padre[h] = i
        s.tr = [np.array(d.get('translation', [0, 0, 0]), float) for d in N]; s.ro = [np.array(d.get('rotation', [0, 0, 0, 1]), float) for d in N]; s.es = [np.array(d.get('scale', [1, 1, 1]), float) for d in N]
        s.can = {}
        A = next(a for a in j['animations'] if a['name'] == clip)
        for c in A['channels']:
            m = A['samplers'][c['sampler']]; s.can[c['target']['node'], c['target']['path']] = (acc(m['input'])[:, 0], acc(m['output']).astype(float))
        s.pl = json.load(open(plano)); s.raiz = next(i for i, d in enumerate(N) if d.get('name') == 'dragon')
    def _m(s, i, c, t, def_):
        k = s.can.get((i, c))
        if not k: return def_
        x = np.clip(np.interp(t, k[0], np.arange(len(k[0]))), 0, len(k[0])-1.0001); a = int(x); f = x-a; u, v = k[1][a], k[1][min(a+1, len(k[1])-1)]
        if c == 'rotation' and u@v < 0: v = -v
        r = u*(1-f)+v*f; return r/np.linalg.norm(r) if c == 'rotation' else r
    def huesos(s, t):
        M = {}; x = min(t*30, 359.999); a = int(x); f = x-a; D = s.pl['dragon']
        pos = np.array(D['pos'][a])*(1-f)+np.array(D['pos'][a+1])*f; q = np.array(D['quat'][a])*(1-f)+np.array(D['quat'][a+1])*f; q /= np.linalg.norm(q)
        def mat(i):
            if i in M: return M[i]
            if i == s.raiz: T, R, E = pos, q, s.es[i]
            else: T, R, E = s._m(i, 'translation', t, s.tr[i]), s._m(i, 'rotation', t, s.ro[i]), s._m(i, 'scale', t, s.es[i])
            m = np.eye(4); m[:3, :3] = rot(np.asarray(R))*E; m[:3, 3] = T
            if s.padre[i] >= 0: m = mat(s.padre[i])@m
            M[i] = m; return m
        return np.stack([mat(h)@s.inv[k] for k, h in enumerate(s.hue)])
    def malla(s, t):
        B = s.huesos(t)[:, :3].astype(np.float32); h = np.c_[s.P, np.ones(len(s.P), np.float32)]; r = np.zeros_like(s.P)
        for k in range(4): r += np.einsum('nij,nj->ni', B[s.J[:, k]], h)*s.W[:, k:k+1]
        return r
