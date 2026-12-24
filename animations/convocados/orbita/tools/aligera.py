# Reduce los dibujos de un GLB a un lado máximo, sin tocar la geometría:  python3 aligera.py entra.glb sale.glb 2048
import sys, json, struct, io
from PIL import Image
a, b, lado = sys.argv[1], sys.argv[2], int(sys.argv[3]); d = open(a, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
trozos = [B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in j['bufferViews']]
for im in j['images']:
    i = Image.open(io.BytesIO(trozos[im['bufferView']])); k = lado / max(i.size)
    if k < 1: s = io.BytesIO(); i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS).save(s, 'WEBP', quality=90, method=6); trozos[im['bufferView']] = s.getvalue(); im['mimeType'] = 'image/webp'
o = bytearray()
for v, t in zip(j['bufferViews'], trozos): o += b'\0' * (-len(o) % 4); v['byteOffset'] = len(o); v['byteLength'] = len(t); o += t
o += b'\0' * (-len(o) % 4); j['buffers'][0]['byteLength'] = len(o); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
open(b, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(o)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(o), b'BIN\0') + o); print(b, len(o) // 1000, 'KB')
