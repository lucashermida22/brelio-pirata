#!/usr/bin/env python3
"""Piezas sueltas de la versión 3, que todavía no tienen sitio en el vídeo: la broma de flauta dulce que la onda convierte en orquesta, y el motivo de la llamada, igual para cada amigo y con un instrumento más cada vez.

  python piezas.py --salida /tmp/piezas          # broma.wav (6 s de flauta, 1 de silencio y 5 de orquesta), llamada-1-alex.wav … llamada-7-todos.wav y llamadas-seguidas.wav
"""
import os
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
import convocados as C, partitura as P, ana_musica as O, sagrada_bloques as Q, sonido as S
from arranque import lata
from ana_musica import Parte, redoble
from ana_efectos import golpe, inverso
from musica import m
from partitura import ac, notas, bajo, MAYOR
from sonido import SR, n, tt, est, pa, pb, db, momento
O.INST.update({'dulce': ([(74, 'fl', 0, 1), (74, 'ms', 7, .3)], .02)})
def orquestona(p, g, q, hasta, H):
    M = [(t, d, k, v) for t, d, k, v in notas(MAYOR, q, g, 0, 120, 0, 16) if t < hasta - .1]; e = [(g, 127), (hasta - .4, 112), (hasta, 127)]; p.toca('trompas', M, -12.5, -.2); p.toca('trompetas', M, -14.5, .3); p.toca('violin', [(t, d, k + 12, v) for t, d, k, v in M], -15.5, -.4); p.toca('glock', [(t, .4, k + 12, 90) for t, d, k, v in M], -24, .35)
    for b, d, c in H:
        t = g + b * q; d *= q; p.toca('coro', ac(c, t, d * .97, 50, 79, 122), -13.5, .05, e); p.toca('cuerda', ac(c, t, d * .97, 55, 76, 112), -17, .3, e); p.toca('trombones', [(t, d * .95, bajo(c, 38) + x, 118) for x in (0, 7, 12)], -16, .35); p.toca('bajos', [(t, d * .95, bajo(c, 26), 118)], -16.5, .1)
        p.toca('chelos', [(t + j * q / 2, q * .45, bajo(c, 38) + (0, 7, 12, 7)[j % 4], 110) for j in range(round(d / q * 2))], -17, .3); p.toca('taiko', [(t, .8, 33, 126), (t + q, .5, 38, 98), (t + 1.5 * q, .4, 36, 106)], -14.5)
    p.toca('taiko', [(g, 1.2, 33, 127), (g, 1.2, 38, 124)], -12); p.bate([(g, 49, 124), (g, 57, 120)], -18); p.toca('arpa', [(g + i * .03, .8, k, 104) for i, k in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90))], -20, .3)
def broma(ex):
    """flauta dulce de primero de la ESO, chimpún y platillo de lata; alguna nota se le va. La onda entra en el segundo 7"""
    b, g, z = 6., 7., 12.; q = b / 16; p = Parte(0, b + .3, -14, .3, .5, .04, 40); r = np.random.default_rng(74); M = notas(MAYOR, q, 0, 0, 100, 0, 16)
    p.toca('dulce', [(max(0, t + r.uniform(-.018, .018)), d, k + 12, 96) for t, d, k, v in M], -13); C_ = ['D', 'A', 'G', 'A']; p.toca('tuba', [(i * 4 * q + j * 2 * q, q * .5, bajo(c, 38) + (0, 7)[j], 100) for i, c in enumerate(C_) for j in (0, 1)], -20); p.toca('acordeon' if 'acordeon' in O.INST else 'pizz', [x for i, c in enumerate(C_) for j in (1, 3) for x in ac(c, (i * 4 + j) * q, q * .4, 60, 74, 88)], -22); p.bate([(i * q, 42 if i % 2 else 36, 80) for i in range(16)] + [(0, 49, 60)], -25)
    f = p.suena(ex)[:n(b)]; des = np.interp(np.arange(len(f)) / SR, np.arange(0, b + .5, .25), r.uniform(.994, 1.006, len(np.arange(0, b + .5, .25)))); i = np.clip(np.cumsum(des) - 1, 0, len(f) - 1); f = np.stack([np.interp(i, np.arange(len(f)), f[:, c]) for c in (0, 1)], 1); f = est(lata(f, 1.6)); f *= db(-22 - momento(f)); f[-n(.002):] *= np.linspace(1, 0, n(.002))[:, None]
    o = Parte(g, z + 1, -10, .1, 3.2, .34, 41); orquestona(o, g, .36, z, [(0, 4, 'D'), (4, 4, 'A'), (8, 4, 'G'), (12, 1.9, 'D')]); x = o.suena(ex)[:n(z + 1 - g)]; x *= db(-10.5 - momento(x)); x[-n(.9):] *= np.linspace(1, 0, n(.9))[:, None] ** 1.5
    y = np.zeros((n(z + 1), 2)); C.mete(y, f, 0); C.mete(y, x, g); C.mete(y, inverso(.5, 2500) * db(-6), g - .5); u = golpe(0, 1., 1.8, 71, 2.6); C.mete(y, u * db(-9 - momento(u)), g); return y
QUIEN = ['alex', 'pol', 'joan', 'ana', 'alvaro', 'mati', 'todos']
def llamada(k, ex, q=.4):
    """0,8 s el nombre, 0,8 la cara y 1 que se va: las siete primeras notas del tema. Cada amigo suma lo suyo a lo de los anteriores"""
    M = notas(MAYOR, q, 0, 0, 108, 0, 6); fin = 2.6; p = Parte(0, fin + 1.4, -13, .1, 2.2, .3, 50 + k); alto = lambda s: [(t, d, x + s, v) for t, d, x, v in M]; H = [(0, 4, 'D'), (4, 2.5, 'A')]; en = lambda f: [x for b, d, c in H for x in f(b * q, d * q, c)]
    p.toca('koto', M + [(0, 1.4, 38, 96), (4 * q, 1, 45, 96)], -15, -.3); p.toca('glock', [(0, .8, 86, 90), (4 * q, .8, 88, 84)], -26, .3); p.toca('taiko', [(4 * q, .8, 33, 96 + 4 * k)], -20 + k * .7)
    if k >= 1: p.toca('marimba', alto(12), -18, .3); p.toca('chip', alto(12), -26, .35, eco=.3)
    if k >= 2: p.toca('fagot', [(i * q, q * .5, (38, 45, 38, 42, 45, 40)[i], 104) for i in range(6)], -19, -.2); p.toca('bajos', en(lambda t, d, c: [(t, d * .95, bajo(c, 26), 108)]), -19)
    if k >= 3: p.toca('clarinete', alto(0), -18, -.35); p.toca('pizz', [((i + .5) * q, q * .4, x, 96) for i in range(6) for x in P.acorde('D' if i < 4 else 'A', 57, 74)[:3]], -21, .2)
    if k >= 4: p.toca('sierra', alto(0), -18, .2); [p.pon(Q.bombo(1.2), i * q, -19) for i in range(6)]; [p.pon(Q.palma(np.random.default_rng(i)), i * q, -23) for i in (1, 3, 5)]
    if k >= 5: p.toca('distor', alto(-12), -19, .5); p.toca('slap', [(i * q / 2, q * .4, (38, 50)[i % 2] if i < 8 else (33, 45)[i % 2], 112) for i in range(12)], -18, .35)
    p.pon(inverso(.5 + .05 * k, 2600), fin - .5 - .05 * k, -25 + k)
    if k == 6: orquestona(p, 0, q, fin, H)
    y = p.suena(ex)[:n(fin + 1.2)]; y *= db(-17 + k * .9 - momento(y)); y[-n(1.):] *= np.linspace(1, 0, n(1.))[:, None] ** 1.5; return y
def main():
    D = C.A.salida; os.makedirs(D, exist_ok=True)
    def graba(k, y): y = C.techo(np.tanh(y * .9) / .9, -1.5); sf.write(os.path.join(D, k + '.wav'), y, SR, subtype='PCM_24'); print(k, round(len(y) / SR, 2), 's ·', round(S.lufs(y), 1), 'LUFS')
    with ThreadPoolExecutor(3) as ex:
        graba('broma', broma(ex)); L = [llamada(k, ex) for k in range(7)]; s = np.zeros((n(7 * 3.2 + 1.5), 2))
        for k, y in enumerate(L): graba(f'llamada-{k + 1}-{QUIEN[k]}', y); C.mete(s, y, k * 3.2)
        graba('llamadas-seguidas', s)
if __name__ == '__main__': main()
