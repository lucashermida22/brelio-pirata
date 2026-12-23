"""Baja las texturas de un GLB a un lado máximo: python3 encoge-glb.py ENTRADA SALIDA [lado=2048]. Hace falta pillow."""
import io, json, struct, sys
from PIL import Image
e, s = sys.argv[1:3]; lado = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
b = open(e, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
im = {i['bufferView'] for i in j.get('images', [])}; o = bytearray()
for k, v in enumerate(j['bufferViews']):
    d = B[v.get('byteOffset', 0):][:v['byteLength']]
    if k in im:
        f = Image.open(io.BytesIO(d)); t = max(f.size); f = f.resize([x * lado // t for x in f.size], Image.LANCZOS) if t > lado else f
        q = io.BytesIO(); f.save(q, 'WEBP', quality=88, method=4, exact=True); d = q.getvalue()
    o += b'\0' * (-len(o) % 4); v['byteOffset'] = len(o); v['byteLength'] = len(d); o += d
o += b'\0' * (-len(o) % 4); j['buffers'] = [{'byteLength': len(o)}]
g = json.dumps(j, separators=(',', ':')).encode(); g += b' ' * (-len(g) % 4)
open(s, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(g) + len(o)) + struct.pack('<I4s', len(g), b'JSON') + g + struct.pack('<I4s', len(o), b'BIN\0') + o)
