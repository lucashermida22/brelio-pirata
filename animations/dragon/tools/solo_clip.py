#!/usr/bin/env python3
"""Deja un GLB del dragón sin texturas y con un solo clip, para un plano que usa la misma piel con otro movimiento.
  python3 solo_clip.py ENTRADA SALIDA CLIP"""
import sys, json, struct
ent, sal, clip = sys.argv[1:4]
b = open(ent, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
g['animations'] = [a for a in g['animations'] if a['name'] == clip]; assert g['animations'], f'No hay clip {clip}'
usa = {i for m in g['meshes'] for p in m['primitives'] for i in [*p['attributes'].values(), p['indices']]} | {s['inverseBindMatrices'] for s in g['skins']} | {i for a in g['animations'] for s in a['samplers'] for i in (s['input'], s['output'])}
for k in ('images', 'textures', 'samplers', 'extensionsUsed', 'extensionsRequired'): g.pop(k, None)
g['materials'] = [{'name': m.get('name', '')} for m in g['materials']]
na = {a: i for i, a in enumerate(sorted(usa))}; ac = [g['accessors'][a] for a in sorted(usa)]; nv, vistas, out = {}, [], bytearray()
for a in ac:
    v = a['bufferView']
    if v not in nv:
        w = dict(g['bufferViews'][v]); d = bin_[w.get('byteOffset', 0):w.get('byteOffset', 0) + w['byteLength']]
        while len(out) % 4: out.append(0)
        w['byteOffset'] = len(out); out += d; nv[v] = len(vistas); vistas.append(w)
    a['bufferView'] = nv[v]
while len(out) % 4: out.append(0)
for m in g['meshes']:
    for p in m['primitives']: p['attributes'] = {k: na[i] for k, i in p['attributes'].items()}; p['indices'] = na[p['indices']]
for s in g['skins']: s['inverseBindMatrices'] = na[s['inverseBindMatrices']]
for a in g['animations']:
    for s in a['samplers']: s['input'], s['output'] = na[s['input']], na[s['output']]
g.update(accessors=ac, bufferViews=vistas, buffers=[{'byteLength': len(out)}]); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(sal, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x4E4942) + out)
print(len(out) / 1e6, 'MB')
