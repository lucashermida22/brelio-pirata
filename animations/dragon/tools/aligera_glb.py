#!/usr/bin/env python3
"""Reduce las texturas de un GLB para la web.  python3 aligera_glb.py ENTRADA SALIDA [LADO]"""
import sys, json, struct, io
from PIL import Image
ent, sal, lado = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2048
b = open(ent, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
de = {im['bufferView']: im for im in g.get('images', [])}; out = bytearray()
for i, v in enumerate(g['bufferViews']):
    d = bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    if i in de:
        im = Image.open(io.BytesIO(d)); im = im.resize((min(lado, im.width), min(lado, im.height)), Image.LANCZOS) if im.width > lado else im
        f = io.BytesIO(); im.save(f, 'WEBP', quality=88, method=4, exact=True); d = f.getvalue(); de[i]['mimeType'] = 'image/webp'
    while len(out) % 4: out.append(0)
    v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
while len(out) % 4: out.append(0)
g['buffers'] = [{'byteLength': len(out)}]; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(sal, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x4E4942) + out)
