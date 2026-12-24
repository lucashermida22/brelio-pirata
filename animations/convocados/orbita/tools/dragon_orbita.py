#!/usr/bin/env python3
"""Añade los mofletes hinchados (una forma más de la malla, «mofletes», pensada con la boca cerrada) y deja el dragón (animations/dragon/assets/dragon.glb de la rama claude/project-thread-arnlwj) con el clip y el tamaño de dibujos que usa la órbita.
  python3 dragon_orbita.py dragon.glb ../assets/dragon.glb"""
import sys, json, struct, io
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from PIL import Image
ent, sal = sys.argv[1:3]; CLIPS = ('sentado',); LADO = {'dragon': 2048, 'ala': 1024}
b = open(ent, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:]
g['animations'] = [a for a in g['animations'] if a['name'] in CLIPS]
usa = sorted({i for m in g['meshes'] for p in m['primitives'] for i in [*p['attributes'].values(), p['indices']]} | {s['inverseBindMatrices'] for s in g['skins']} | {i for a in g['animations'] for s in a['samplers'] for i in (s['input'], s['output'])})
trozo = lambda v: B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
na = {a: i for i, a in enumerate(usa)}; ac = [g['accessors'][a] for a in usa]; nv, vistas, out, nuevos = {}, [], bytearray(), []; original = [a['bufferView'] for a in ac]
def mete(w, d): out.extend(b'\0' * (-len(out) % 4)); w = {**w, 'byteOffset': len(out), 'byteLength': len(d)}; out.extend(d); vistas.append(w); return len(vistas) - 1
for a in ac:
    v = a['bufferView']
    if v not in nv: nv[v] = mete(g['bufferViews'][v], trozo(g['bufferViews'][v]))
    a['bufferView'] = nv[v]
CIERRA = np.radians(-26.5); QUICIO = np.array([0, 1.24, 6.10])      # con este giro de la mandíbula queda la boca cerrada
GLOBOS = [((.08, 1.22, 6.30), (.29, 1.06, 6.24), .50, 1), ((0, 1.00, 5.60), (0, .78, 5.62), .43, 0)]   # desde dónde se sopla, centro y radio del globo, y si hay uno a cada lado
def lee(i): a = g['accessors'][i] if i in usa else None; v = g['bufferViews'][a['_v']]; t = {5126: 'f4', 5121: 'u1', 5123: 'u2', 5125: 'u4'}[a['componentType']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; return np.frombuffer(trozo(v), t, a['count'] * k, a.get('byteOffset', 0)).reshape(a['count'], k)
sua = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
def normales(P, t, junta): c = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); n = np.stack([np.bincount(junta[t].ravel(), np.repeat(c[:, e], 3), len(P)) for e in range(3)], 1)[junta]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def mofletes(pr):
    P = lee(pr['attributes']['POSITION']).astype(float); J, W = lee(pr['attributes']['JOINTS_0']), lee(pr['attributes']['WEIGHTS_0']).astype(float); W /= W.sum(1, keepdims=True); t = lee(pr['indices']).reshape(-1, 3).astype(int)
    m = (W * (J == [g['nodes'][q]['name'] for q in g['skins'][0]['joints']].index('mandibula'))).sum(1)[:, None]; c, sn = np.cos(CIERRA), np.sin(CIERRA); R = np.array([[1, 0, 0], [0, c, -sn], [0, sn, c]])
    C = P * (1 - m) + ((P - QUICIO) @ R.T + QUICIO) * m; junta = np.unique(P.round(4), axis=0, return_inverse=True)[1].ravel()
    T = junta[t]; l = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (junta.max() + 1,) * 2), False)[1][junta]; n = np.bincount(l); d = np.zeros_like(C)
    for so, ce, r, dos in GLOBOS:
        lado = np.where(C[:, 0] < 0, -1., 1.) if dos else 1 + 0 * C[:, 0]; X = C * np.stack([lado, 1 + 0 * lado, 1 + 0 * lado], 1); v = X - so; q = np.maximum(np.linalg.norm(v, axis=1), 1e-3)
        k = (1 - sua(.26, .80, q)) * (1 - sua(1.30, 1.52, X[:, 1])) * (1 - sua(6.75, 7.05, X[:, 2])) * (sua(0, .14, X[:, 0]) if dos else 1 - sua(1.05, 1.3, X[:, 1]))
        meta = np.array(ce) + v / q[:, None] * r * (.5 + .5 * np.minimum(1, q / .30))[:, None]; d += (meta - X) * k[:, None] * np.stack([lado, 1 + 0 * lado, 1 + 0 * lado], 1)
    for k in np.unique(l[(C[:, 2] > 4.6)]):      # piezas sueltas: el ojo no se mueve, los dientes se encogen hacia la encía y las púas van con la piel
        i = np.where(l == k)[0]; q = P[i]; lo, hi = q.min(0), q.max(0)
        if len(i) > 5000: continue
        if hi[1] > 1.42 and lo[2] > 6.3: d[i] = 0
        elif len(i) <= 66 and lo[2] > 6.4 and hi[1] < 1.4 and hi[2] < 7.45 and (m[i].mean() < .5 or lo[1] > .67): d[i] = 0; d[i, 1] = ((hi[1] if m[i].mean() < .5 else lo[1]) - q[:, 1]) * .97; d[i, 0] = -q[:, 0] * .25
        else: d[i] = d[i].mean(0)
    dn = normales(C + d, t, junta) - normales(C, t, junta); vuelve = lambda x: x * (1 - m) + (x @ R) * m; print('mofletes', np.abs(d).max(0).round(2)); return vuelve(d).astype('f4'), vuelve(dn).astype('f4')
for i, a in enumerate(ac): a['_v'] = original[i]
for me in g['meshes']:
    for pr in me['primitives']:
        formas = mofletes(pr) if g['materials'][pr['material']]['name'] == 'cuerpo' else [np.zeros((g['accessors'][pr['attributes']['POSITION']]['count'], 3), 'f4')] * 2; pr['targets'] = [{}]
        for k, x in zip(('POSITION', 'NORMAL'), formas): pr['targets'][0][k] = len(ac); nuevos.append(dict(bufferView=mete({'buffer': 0, 'target': 34962}, x.tobytes()), componentType=5126, count=len(x), type='VEC3', min=x.min(0).tolist(), max=x.max(0).tolist())); ac.append(nuevos[-1])
    me['weights'] = [0]; me['extras'] = {'targetNames': ['mofletes']}
for a in ac: a.pop('_v', None)
for im in g['images']:
    i = Image.open(io.BytesIO(trozo(g['bufferViews'][im['bufferView']]))); l = LADO[im['name'].split('_')[0]]; k = min(1, l / max(i.size)); f = io.BytesIO()
    i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS).save(f, 'WEBP', quality=88, method=6, exact=True); im['bufferView'] = mete({'buffer': 0}, f.getvalue())
for m in g['meshes']:
    for p in m['primitives']: p['attributes'] = {k: na[i] for k, i in p['attributes'].items()}; p['indices'] = na[p['indices']]
for s in g['skins']: s['inverseBindMatrices'] = na[s['inverseBindMatrices']]
for a in g['animations']:
    for s in a['samplers']: s['input'], s['output'] = na[s['input']], na[s['output']]
out.extend(b'\0' * (-len(out) % 4)); g.update(accessors=ac, bufferViews=vistas, buffers=[{'byteLength': len(out)}]); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(sal, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + out); print(sal, len(out) // 1000, 'KB')
