#!/usr/bin/env python3
"""Plano del valle al amanecer: la cámara de plano-00 y el dragón que sube por detrás de la cascada, de tres cuartos, para que se lean cabeza, alas y cola.
  python3 alba_plano.py plano-00/plano.json SALIDA.json"""
import sys, json, math
P = json.load(open(sys.argv[1])); n = len(P['camara']['pos']); fps = P['fps']; pos, quat = [], []
def por(a, b): (x, y, z, w), (X, Y, Z, W) = a, b; return [w*X + x*W + y*Z - z*Y, w*Y - x*Z + y*W + z*X, w*Z + x*Y - y*X + z*W, w*W - x*X - y*Y - z*Z]
def eje(i, g): return [math.sin(math.radians(g) / 2) if j == i else 0 for j in range(3)] + [math.cos(math.radians(g) / 2)]
for i in range(n):
    t = i / fps; k = (t - 1.6) / 3.4      # de tres cuartos: así caben las alas en el ancho del agua y se separan cabeza, cuello y cola
    pos.append([round(-18 + 1.2 * k, 3), round(64 + 32 * k + 1.6 * math.sin(k * 5), 3), -442.])
    quat.append([round(x, 5) for x in por(eje(2, -14 + 8 * k), por(eje(1, 58), eje(0, -48)))])
P.update(dragon=dict(pos=pos, quat=quat), clip='vuela', tramos=[dict(clip='vuela', desde=0), dict(clip='vuela', desde=3)], ritmo=[.62] * n, silueta=[[1.9, 0], [2.8, 1], [4.3, 1], [5, .55]])
P['notas'] = 'Metros del valle, como plano-03. El dragón no se pinta: solo su sombra, vista a través de la cortina (motor/alba.js). silueta: segundo y cuánto se nota.'
json.dump(P, open(sys.argv[2], 'w'), separators=(',', ':'), ensure_ascii=False)
