"""Lo que se mueve suelto en la escena de Alex → assets/arena.glb: el grano de oro, las gotas de café que saltan y la onda, cada cosa con su hueso.
   python3 arena.py        Quien lo mueve es ../arena.js."""
import io, json, struct
from pathlib import Path
import numpy as np
from PIL import Image

SALE, GOTAS = Path(__file__).parent.parent / 'assets/arena.glb', 22

def bola(nu=12, nv=8):
    u, w = np.meshgrid(np.arange(nu + 1) / nu, np.arange(nv + 1) / nv); a, b = u.ravel() * 2 * np.pi, w.ravel() * np.pi
    p = np.c_[np.sin(b) * np.cos(a), np.cos(b), -np.sin(b) * np.sin(a)]; i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel()
    return p, p, np.r_[np.c_[i, i + nu + 1, i + 1], np.c_[i + 1, i + nu + 1, i + nu + 2]]
def aro(nu=64, nv=10, r=.09):
    """aro tumbado de radio 1: la onda del café"""
    u, w = np.meshgrid(np.arange(nu + 1) / nu * 2 * np.pi, np.arange(nv + 1) / nv * 2 * np.pi); u, w = u.ravel(), w.ravel()
    m = np.c_[np.cos(u) * np.cos(w), np.sin(w), -np.sin(u) * np.cos(w)]; p = np.c_[np.cos(u), 0 * u, -np.sin(u)] + r * m; i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel()
    return p, m, np.r_[np.c_[i, i + 1, i + nu + 1], np.c_[i + 1, i + nu + 2, i + nu + 1]]

huesos, trozos = [], []        # trozo: material, posición, normal, uv, tangente, índices, hueso
def suelta(nombre, mat, malla):
    p, m, f = malla; huesos.append(nombre); trozos.append((mat, p, m, np.full((len(p), 2), .5), np.tile([1, 0, 0], (len(p), 1)), f.ravel(), len(huesos) - 1))
suelta('Grano', 0, bola(16, 10))
for i in range(GOTAS): suelta(f'Gota{i}', 1, bola())
suelta('OndaCafe', 1, aro())

bin_, bv, ac = bytearray(), [], []
def mete(a, tipo=None, ct=5126):
    b = a if isinstance(a, bytes) else a.tobytes(); bin_.extend(b'\0' * (-len(bin_) % 4)); bv.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b)}); bin_.extend(b)
    if tipo is None: return len(bv) - 1
    q = {'bufferView': len(bv) - 1, 'componentType': ct, 'count': len(a), 'type': tipo}
    if tipo == 'VEC3': q['min'], q['max'] = a.min(0).tolist(), a.max(0).tolist()
    ac.append(q); return len(ac) - 1
F, prims = (lambda a: np.asarray(a).astype('<f4')), []
for m in range(2):
    T = [t for t in trozos if t[0] == m]; o = np.cumsum([0] + [len(t[1]) for t in T]); c = lambda k: np.concatenate([t[k] for t in T]); h = np.concatenate([np.full(len(t[1]), t[6]) for t in T])
    at = {'POSITION': mete(F(c(1)), 'VEC3'), 'NORMAL': mete(F(c(2)), 'VEC3'), 'TEXCOORD_0': mete(F(c(3)), 'VEC2'), 'TANGENT': mete(F(np.c_[c(4), np.ones(len(h))]), 'VEC4'),
          'JOINTS_0': mete(np.c_[h, h * 0, h * 0, h * 0].astype('<u2'), 'VEC4', 5123), 'WEIGHTS_0': mete(F(np.tile([1, 0, 0, 0], (len(h), 1))), 'VEC4')}
    prims.append({'attributes': at, 'indices': mete(np.concatenate([t[5] + a for t, a in zip(T, o)]).astype('<u4'), 'SCALAR', 5125), 'material': m})
foto = io.BytesIO(); Image.new('RGB', (4, 4), (255, 196, 92)).save(foto, 'PNG')
imagenes = [{'bufferView': mete(foto.getvalue()), 'mimeType': 'image/png'}]
mats = [{'name': 'oro', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'roughnessFactor': .3, 'metallicFactor': 1}, 'emissiveFactor': [1, 1, 1]},
        {'name': 'cafe', 'pbrMetallicRoughness': {'baseColorFactor': [.05, .02, .008, 1], 'roughnessFactor': .08, 'metallicFactor': 0}}]
ibm = mete(F(np.tile(np.eye(4).ravel(), (len(huesos), 1))), 'MAT4'); nh = len(huesos)
g = {'asset': {'version': '2.0', 'generator': 'arena.py'}, 'scene': 0, 'scenes': [{'nodes': [nh, *range(nh)]}], 'nodes': [{'name': x} for x in huesos] + [{'name': 'malla', 'mesh': 0, 'skin': 0}],
     'meshes': [{'primitives': prims}], 'skins': [{'joints': list(range(nh)), 'inverseBindMatrices': ibm}], 'materials': mats, 'images': imagenes, 'textures': [{'source': 0}],
     'accessors': ac, 'bufferViews': bv, 'buffers': [{'byteLength': len(bin_) + -len(bin_) % 4}]}
bin_.extend(b'\0' * (-len(bin_) % 4)); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
SALE.write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x4E4942) + bin_)
print(SALE.name, SALE.stat().st_size, nh, 'huesos')
