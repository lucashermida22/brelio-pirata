"""El dragón del kebab: solo se ve su silueta, así que va sin alas, con dibujos pequeños y con los clips que hacen falta.
uso: python dragon.py <dragon.glb> <salida.glb> clip [clip...]"""
import io
import json
import struct
import sys
from PIL import Image

E, D, *CLIPS = sys.argv[1:]
b = open(E, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bi = b[28 + n:]
j['meshes'][0]['primitives'] = j['meshes'][0]['primitives'][:1]; j['materials'] = j['materials'][:1]; j['images'] = j['images'][:3]; j['textures'] = j['textures'][:3]
j['animations'] = [a for a in j['animations'] if a['name'] in CLIPS]
vistas, bloque, acc = [], b'', []


def vista(d):
    global bloque
    bloque += b'\0' * (-len(bloque) % 4); vistas.append({'buffer': 0, 'byteOffset': len(bloque), 'byteLength': len(d)}); bloque += d; return len(vistas) - 1


def trozo(v):
    o = j['bufferViews'][v]; i = o.get('byteOffset', 0); return bi[i:i + o['byteLength']], o


hechos = {}


def usa(i):
    if i not in hechos:
        a = dict(j['accessors'][i]); d, o = trozo(a['bufferView']); a['bufferView'] = vista(d); vistas[-1].update({k: o[k] for k in ('byteStride', 'target') if k in o}); acc.append(a); hechos[i] = len(acc) - 1
    return hechos[i]


for p in j['meshes'][0]['primitives']:
    p['indices'] = usa(p['indices']); p['attributes'] = {k: usa(v) for k, v in p['attributes'].items()}
for s in j['skins']:
    s['inverseBindMatrices'] = usa(s['inverseBindMatrices'])
for a in j['animations']:
    for s in a['samplers']:
        s['input'], s['output'] = usa(s['input']), usa(s['output'])
for i in j['images']:
    f = io.BytesIO(); Image.open(io.BytesIO(trozo(i['bufferView'])[0])).resize((1024, 1024), Image.LANCZOS).save(f, 'WEBP', quality=85); i['bufferView'] = vista(f.getvalue())
j['accessors'], j['bufferViews'], j['buffers'] = acc, vistas, [{'byteLength': len(bloque)}]
t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); bloque += b'\0' * (-len(bloque) % 4)
open(D, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(bloque)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(bloque), b'BIN\0') + bloque)
print(D, round((28 + len(t) + len(bloque)) / 1e6, 1), 'MB')
