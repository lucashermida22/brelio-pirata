#!/usr/bin/env python3
"""Piezas sueltas de la versión 3, que todavía no tienen sitio en el vídeo: la broma de flauta dulce que la onda convierte en orquesta, y el motivo de la llamada, igual para cada amigo y con un instrumento más cada vez.

  python piezas.py --salida /tmp/piezas          # broma.wav (6 s de flauta, 1 de silencio y 5 de orquesta), llamada-1-alex.wav … llamada-7-todos.wav y llamadas-seguidas.wav
"""
import os
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
import convocados as C, partitura as P, sagrada_bloques as Q, sonido as S
from ana_musica import Parte
from ana_efectos import golpe, inverso
from partitura import orquestona
from sonido import SR, n, db, momento
def broma(ex):
    """seis segundos de la flauta cutre; la onda entra en el segundo 7 y es la misma melodía con orquesta"""
    b, g, z = 6., 7., 12.; f = P.flautilla(ex, b); f *= db(-22 - momento(f)); f[-n(.002):] *= np.linspace(1, 0, n(.002))[:, None]
    o = Parte(g, z + 1, -10, .1, 3.2, .34, 41); orquestona(o, g, .36, z, [(0, 4, 'D'), (4, 4, 'A'), (8, 4, 'G'), (12, 1.9, 'D')]); x = o.suena(ex)[:n(z + 1 - g)]; x *= db(-10.5 - momento(x)); x[-n(.9):] *= np.linspace(1, 0, n(.9))[:, None] ** 1.5
    y = np.zeros((n(z + 1), 2)); C.mete(y, f, 0); C.mete(y, x, g); C.mete(y, inverso(.5, 2500) * db(-6), g - .5); u = golpe(0, 1., 1.8, 71, 2.6); C.mete(y, u * db(-9 - momento(u)), g); return y
QUIEN = ['alex', 'pol', 'joan', 'ana', 'alvaro', 'mati', 'todos']
def llamada(k, ex, q=.4):
    """0,8 s el nombre, 0,8 la cara y 1 que se va: las siete primeras notas del tema. Cada amigo suma lo suyo a lo de los anteriores"""
    fin = 2.6; p = Parte(0, fin + 1.4, -13, .1, 2.2, .3, 50 + k); P.llama(p, k, 0, q)
    if k >= 4: [p.pon(Q.bombo(1.2), i * q, -19) for i in range(6)]; [p.pon(Q.palma(np.random.default_rng(i)), i * q, -23) for i in (1, 3, 5)]
    if k >= 5: p.toca('slap', [(i * q / 2, q * .4, (38, 50)[i % 2] if i < 8 else (33, 45)[i % 2], 112) for i in range(12)], -18, .35)
    p.pon(inverso(.5 + .05 * k, 2600), fin - .5 - .05 * k, -25 + k)
    if k == 6: orquestona(p, 0, q, fin, [(0, 4, 'D'), (4, 2.5, 'A')])
    y = p.suena(ex)[:n(fin + 1.2)]; y *= db(-17 + k * .9 - momento(y)); y[-n(1.):] *= np.linspace(1, 0, n(1.))[:, None] ** 1.5; return y
def main():
    D = C.A.salida; os.makedirs(D, exist_ok=True)
    def graba(k, y): y = C.techo(np.tanh(y * .9) / .9, -1.5); sf.write(os.path.join(D, k + '.wav'), y, SR, subtype='PCM_24'); print(k, round(len(y) / SR, 2), 's ·', round(S.lufs(y), 1), 'LUFS')
    with ThreadPoolExecutor(3) as ex:
        graba('broma', broma(ex)); L = [llamada(k, ex) for k in range(7)]; s = np.zeros((n(7 * 3.2 + 1.5), 2))
        for k, y in enumerate(L): graba(f'llamada-{k + 1}-{QUIEN[k]}', y); C.mete(s, y, k * 3.2)
        graba('llamadas-seguidas', s)
if __name__ == '__main__': main()
