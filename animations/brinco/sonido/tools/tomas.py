#!/usr/bin/env python3
"""Escribe ../tomas.js con la dirección entera de cada sonido de ../assets. Se pasa después de musica.py o efectos.py si hay ficheros nuevos."""
import json, os, re
AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); u = lambda f: f"new URL('./assets/{f}.mp3', import.meta.url).href"
M = [*json.loads(re.search(r'export default (.*);', open(f'{AQUI}/assets/musica.js').read())[1])['pistas'], 'final']; g = {}
for f in sorted(f[:-4] for f in os.listdir(f'{AQUI}/assets') if f.endswith('.mp3')):
    if f not in M: g.setdefault(re.sub(r'-\d$', '', f), []).append(f)
o = ['// Lo que se carga; lo escribe tools/tomas.py. Las direcciones van enteras: si se montan a trozos, la web construida no copia el fichero.', '', '// música: se carga por tramos (cada capa ocupa de 5 a 11 MB ya abierta)', 'export const MUSICA = {', *[f"  '{m}': {u(m)}," for m in M], '};', '',
     '// efectos y voces: una lista es un saco, sale una distinta cada vez', 'export const EFECTOS = {', *[f"  '{k}': " + (u(v[0]) if len(v) == 1 else '[' + ', '.join(map(u, v)) + ']') + ',' for k, v in g.items()], '};', '']
open(f'{AQUI}/tomas.js', 'w').write('\n'.join(o)); print(len(M), 'de música y', len(g), 'efectos')
