#!/usr/bin/env python3
"""Encuadre del plano de la caída: se aleja un poco y mira más allá del morro, para que entren las alas y la chispa.
  python3 caida_camara.py plano-05/plano.json chispa.json SALIDA.json      (chispa.json: m.plano.chispa, un punto por fotograma)
Después hay que volver a pasar recorta.py y siembra.py con SALIDA.json."""
import sys, json
P = json.load(open(sys.argv[1])); C = json.load(open(sys.argv[2])); K = P['camara']; R = lambda l: [round(x, 4) for x in l]
for i, (p, t, d, c) in enumerate(zip(K['pos'], K['target'], P['dragon']['pos'], C)):
    K['pos'][i] = R([a + (b - a) * 1.3 for a, b in zip(d, p)]); K['target'][i] = R([a + (b - a) * .3 for a, b in zip(t, c)]); K['fov'][i] = round(K['fov'][i] + 2, 3)
P['chispa'] = [R(c) for c in C]; json.dump(P, open(sys.argv[3], 'w'), separators=(',', ':'), ensure_ascii=False)
