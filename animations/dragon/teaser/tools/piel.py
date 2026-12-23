"""Mete las fotos de la piel en un .glb sin malla, que motor/carga.js usa en vez de las del dragón (su cuarto argumento).
Uso: python3 piel.py /mnt/project-files/lerelio-trailer/dragon/piel ../assets/piel.glb"""
import sys, io, json, struct
from PIL import Image
D, SAL = sys.argv[1:3]; fotos, vistas, bin_ = [], [], b''
for m in ('dragon', 'ala'):
    for q in ('color', 'normal', 'orm'):
        d = open(f'{D}/{m}_{q}.webp', 'rb').read()
        if m == 'ala':      # en este plano las alas apenas salen
            im = Image.open(io.BytesIO(d)); f = io.BytesIO(); im.resize((1024, 512), Image.LANCZOS).save(f, 'WEBP', quality=86, method=4, exact=True); d = f.getvalue()
        vistas.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(d)}); fotos.append({'name': f'{m}_{q}', 'mimeType': 'image/webp', 'bufferView': len(vistas) - 1}); bin_ += d + b'\0' * (-len(d) % 4)
mat = lambda n, i: {'name': n, 'pbrMetallicRoughness': {'baseColorTexture': {'index': i}, 'metallicRoughnessTexture': {'index': i + 2}}, 'normalTexture': {'index': i + 1}}
j = json.dumps({'asset': {'version': '2.0'}, 'extensionsUsed': ['EXT_texture_webp'], 'buffers': [{'byteLength': len(bin_)}], 'bufferViews': vistas, 'images': fotos, 'textures': [{'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(6)], 'materials': [mat('cuerpo', 0), mat('ala', 3)]}).encode(); j += b' ' * (-len(j) % 4)
open(SAL, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(j) + len(bin_), len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bin_)
