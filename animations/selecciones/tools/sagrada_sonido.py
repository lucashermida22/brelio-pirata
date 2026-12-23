#!/usr/bin/env python3
"""Banda sonora de «sagrada» / «gaudi»: música, efectos y las dos únicas voces, en una pista en hora con la imagen → media/selecciones/sagrada.mp3

Todo cuelga de las marcas T de sagrada/tiempos.js: si cambia una, se vuelve a lanzar y cada trozo se estira hasta la siguiente.
Un solo tema, original y escrito aquí nota a nota (TEMA, ocho compases en re), que se va disfrazando: vuelo de película, órgano grande, sardana, rumba
con un solista por amigo, piano y coro lejano en la calma de la nave, órgano de feria, tecno del cemento, caja de música con el tiempo parado, máquina de pinball, despegue y, al final, un flautín solo.

  python sagrada_sonido.py [--pistas /tmp/sagrada] [--tomas …/selecciones] [--salida otra.mp3]
  python sagrada_sonido.py --marcas        # solo los golpes finos (rebotes, manotazos…), para que la imagen caiga con ellos

--tomas es la carpeta que contiene sagrada/tomas, audio/tomas, alex/tomas, ana/sonido/tomas y sarrios/tomas (ElevenLabs, fuera del repo).
En --pistas quedan las pistas sueltas (musica, efectos, voz) y una caché. Necesita numpy, scipy, soundfile, mido, ffmpeg, node, FluidSynth, MuseScore General y FluidR3.
"""
import argparse, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode = True
ap = argparse.ArgumentParser(); ap.add_argument('--pistas', default='/tmp/sagrada'); ap.add_argument('--tomas', default='/mnt/project-files/selecciones'); ap.add_argument('--salida'); ap.add_argument('--marcas', action='store_true')
A = ap.parse_args(); AQUI = os.path.dirname(os.path.abspath(__file__)); SEL = os.path.dirname(AQUI)
T = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"const m=await import('file://{SEL}/sagrada/tiempos.js');console.log(JSON.stringify(m.T))"]))
DUR = T['dur']

# ---------- golpes finos: lo que tiempos.js no dice ----------
def entre(a, b, k): return T[a] + (T[b] - T[a]) * k
G = dict(silbato=T['chut'] + .15, calla_pam=T['pam'] - .34, carpeta=entre('obra', 'saco', .78), sacude=[entre('saco', 'alex', k) for k in (.12, .25)], corren=entre('saco', 'alex', .5),
         paracaidas=T['alex'] + .15, jacuzzi=entre('alex', 'mati', .76), estanque=entre('mati', 'alvaro', .88), tiburon=entre('mati', 'alvaro', .88) + .32, relincho=T['ana'] + .1, sarrios=[entre('ana', 'lucas', k) for k in (.55, .78)],
         papeles=[entre('multa', 'silencio', k) for k in (.42, .62, .76)], chimpun=T['silencio'] - .16, pasos=[T['silencio'] + k for k in (2.1, 2.95)] + [T['suelo'] + k for k in (2.6, 3.4)], lana=[T['manos'] + .9, T['reza'] + 1.2], chirrido=T['puerta'], coches=T['puerta'] + .9, chispa=entre('puerta', 'claxon', .62), bocina=T['claxon'], choques=[T['choques'] + k for k in (.8, 1.6, 2.4)] + [T['flotador'] + k for k in (1.5, 2.3)],
         no_se_toca=T['tira'] + .5, plop=entre('saca', 'sigue', .35), listo=entre('saca', 'sigue', .68), rebotes=[T['pinball'] + (T['boton'] - T['pinball']) * k for k in (.05, .17, .28, .38, .47, .55, .62, .69, .75, .81, .86, .91)],
         dedo=entre('boton', 'despega', .2), uy=entre('boton', 'despega', .5), ladea=entre('aterriza', 'chilena', .66), patada=T['gol'] - .42, frenazo=T['anulado'], bocina_triste=T['anulado'] + .75, cincel=[entre('cartel', 'dur', k) for k in (.42, .50, .58, .72, .80)], pavo_final=entre('cartel', 'dur', .87))
if A.marcas: print(json.dumps({k: [round(x, 2) for x in v] if isinstance(v, list) else round(v, 2) for k, v in G.items()}, ensure_ascii=False, indent=1)); sys.exit()

import numpy as np
from scipy import signal
import sonido as S
sys.argv = [sys.argv[0], '--pistas', A.pistas]                      # ana_musica lee la línea de órdenes al cargarse: de ahí salen la orquesta y la rondalla
import ana_musica as O
from ana_musica import Parte, acorde, colchon, raices, redoble, rasgueo, guit, castanuelas, palmas, punteo
from ana_efectos import golpe, inverso, recorta, sin_sub
from musica import m
from sonido import SR, n, tt, est, mono, pa, pb, pbanda, db, momento, barrido, paneo
O.INST.update({'caliope': ([(82, 'ms', -6, .7), (82, 'fl', 7, .6), (78, 'ms', 3, .5), (19, 'ms', 9, .5)], .006), 'marimba': ([(12, 'ms', 0, 1), (12, 'fl', 4, .7)], .004), 'distor': ([(30, 'ms', -5, 1), (29, 'fl', 6, .8)], .006), 'tenora': ([(111, 'ms', -4, .6), (68, 'ms', 5, 1), (68, 'fl', -8, .7)], .012),
               'sierra': ([(81, 'ms', -8, 1), (81, 'fl', 8, .8)], .004), 'bajosin': ([(38, 'ms', 0, 1), (39, 'fl', 0, .6)], .004), 'bajoel': ([(33, 'ms', 0, 1), (33, 'fl', 0, .6)], .006), 'chip': ([(80, 'ms', 0, 1)], .003), 'piano': ([(0, 'ms', 0, 1), (0, 'fl', 0, .5)], .004)})
R = np.random.default_rng(1882)                                     # primera piedra
def mete(y, x, t, g=1.): S.mete(y, x, max(0., t), g)

# ---------- el tema ----------
TEMA = [[('F#5', 1.5), ('G5', .5), ('A5', 2)], [('B5', 1), ('A5', .5), ('G5', .5), ('B5', 2)], [('E5', 1.5), ('F#5', .5), ('G5', 2)], [('A5', 1), ('G5', .5), ('F#5', .5), ('A5', 2)],
        [('D6', 1.5), ('C#6', .5), ('B5', 2)], [('B5', 1), ('A5', .5), ('G5', .5), ('E5', 2)], [('A5', 1), ('G5', .5), ('F#5', .5), ('E5', 1), ('C#5', 1)], [('D5', 4)]]
CS = ['D', 'G', 'A7', 'D', 'Bm', 'G', 'A7', 'D']
BAJA = {m('F#5'): 'D5', m('G5'): 'E5', m('A5'): 'F#5', m('B5'): 'G5', m('E5'): 'C#5', m('D6'): 'B5', m('C#6'): 'A5', m('C#5'): 'A4', m('D5'): 'A4'}      # segunda voz
BAJA = {k: m(v) for k, v in BAJA.items()}
def tema(cc, t0, t1, tr=0, vel=104, liga=.93, tres=False, dos=False):
    """los compases cc (de 1 a 8) repartidos entre t0 y t1 → notas en segundos. tres: a tres por parte (sardana); dos: la segunda voz"""
    q = (t1 - t0) / (4 * len(cc)); r = []; f = lambda x: (int(x) + (2 / 3 if x % 1 else 0)) if tres else x
    for i, c in enumerate(cc):
        u = 0
        for k, d in TEMA[c - 1]: k = BAJA[m(k)] if dos else m(k); r.append((t0 + (i * 4 + f(u)) * q, (f(u + d) - f(u)) * q * liga, k + tr, vel + (10 if u == 0 else 4 if u == 2 else 0))); u += d
    return r
def bajo(c, lo=33): return min(k for k in range(lo, lo + 12) if k % 12 == m(c[0] + ('#' if c[1:2] == '#' else '') + '3') % 12)
def compases(cc, t0, t1): b = (t1 - t0) / len(cc); return [(t0 + i * b, b, CS[c - 1]) for i, c in enumerate(cc)]
P = []                                                              # (parte, automatización, LUFS de su mejor momento)
def va(p, nivel, *auto): P.append((p, auto, nivel))
def corte(t, k=.012): return (t - k, 1), (t, 0)

# 0 · redoble de penalti; el chut lo corta
def penalti():
    a, g = T['chut'], T['golpeo']; p = Parte(a, g, -20, .4, 1.6, .25, 1); p.bate([(a + i * .052, 38, 18 + 82 * (i * .052 / (g - a)) ** 1.5) for i in range(int((g - a - .12) / .052))], -20, .1); p.toca('tremolo', [(a, g - a, k, 84) for k in (57, 61, 64, 67)], -23, -.2, [(a, 30), (g, 122)]); p.toca('timbal', redoble(a + .4, g - .1, 45, 20, 110), -20)
    va(p, -20, *corte(g - .1))
# 1 · vuelo: el tema por primera vez, a lo grande, y se calla justo antes de encajar
def vuelo():
    a, z, c = T['vuelo'], T['pam'], G['calla_pam']; cc = [1, 2, 5, 7]; p = Parte(a - .5, c, -15, .3, 2.4, .3, 2); q = (z - a) / 16; e = [(a - .5, 60), (a, 104), (T['ciudad'], 112), (c, 127)]; K = compases(cc, a, z)
    p.toca('cuerda', tema(cc, a, z), -15.5, -.4, e); p.toca('trompas', tema(cc, a, z, -12), -16, -.1, e); p.toca('trompetas', [x for x in tema(cc, a, z, 0, 100) if x[0] > a + 8 * q - .01], -18, -.25, e); p.toca('violin', [x for x in tema(cc, a, z, 12, 92) if x[0] > a + 8 * q - .01], -22, -.5, e)
    p.toca('chelos', [(t + i * b / 8, b / 8 * .7, bajo(c_, 38) + d, 92 + 16 * (i % 4 == 0)) for t, b, c_ in K for i, d in enumerate((0, 0, 7, 0, 12, 0, 7, 0))], -19, .4, e); p.toca('bajos', [(t + i * b / 2, b / 2 * .9, bajo(c_, 28), 100) for t, b, c_ in K for i in (0, 1)], -19, .2)
    p.toca('trombones', [(t, b * .45, k, 96) for t, b, c_ in K for k in acorde(c_, 45, 58)], -22, .35, e); p.toca('coro', [(t, b, k, 96) for t, b, c_ in K[2:] for k in acorde(c_, 55, 69)], -20, 0, e); p.toca('arpa', [(a - .4 + i * .04, 1.4, k, 88) for i, k in enumerate((50, 54, 57, 62, 66, 69, 74, 78, 81))], -24, .5, azar=.002)
    p.toca('timbal', [(a, .8, 38, 120)] + [(t + b * k, .3, bajo(c_, 36), 92) for t, b, c_ in K for k in (0, .75)] + redoble(z - 3 * q, c, 45, 50, 122), -17); p.bate([(a, 49, 104), (a + 8 * q, 49, 110)] + [(z - 4 * q + i * q / 4, 38, 40 + 5 * i) for i in range(12)], -22, .1)
    va(p, -15, (a - .5, 1), *corte(c))
# 2 · PAM: órgano, coro y campanas; plagal y dominante, que resuelve en la sardana
def organo():
    a, z = T['pam'], T['obra']; L = z - a; p = Parte(a, z, -9.5, 2.6, 5., .42, 3); X = [('D', 0, .46), ('G', .46, .27), ('A7', .73, .27)]; bj = {'D': (26, 38), 'G': (31, 43), 'A7': (33, 45)}
    p.toca('organo', [(a + s * L, d * L, k, 120) for c, s, d in X for k in acorde(c, 50, 81)], -13); p.toca('organo', [(a + s * L, d * L, k, 124) for c, s, d in X for k in bj[c]], -12.5); p.toca('coro', [(a + s * L, d * L, k, 116) for c, s, d in X for k in acorde(c, 57, 79)], -15.5)
    p.toca('trompetas', [(a, .46 * L, 78, 108), (a, .46 * L, 74, 104), (a + .46 * L, .25 * L, 79, 108), (a + .73 * L, .26 * L, 81, 112), (a + .73 * L, .26 * L, 76, 104)], -19, -.3); p.toca('trombones', [(a + s * L, d * L * .95, k, 112) for c, s, d in X for k in acorde(c, 45, 57)], -19, .3)
    p.toca('campanas', [(a + i * L / 8, 2.4, k, 116 - 3 * i) for i, k in enumerate((74, 69, 66, 62, 74, 71, 67, 69))], -20, .4); p.toca('timbal', [(a, 1.4, 38, 127)] + redoble(z - .7, z, 45, 40, 116), -16); p.toca('taiko', [(a, 1.2, 33, 127)], -14); p.bate([(a, 49, 124), (a, 57, 116)], -21); p.brama = .3
    va(p, -9.5, (a, 1), (z, 1), (z + .25, .16), (z + 2.6, 0))
# 3 · sardana de fin de obra: flabiol, tenoras y fiscornos
def sardana():
    a, z = T['obra'], T['saco']; cc = [1, 2, 7]; q = (z - a) / 12; p = Parte(a, z, -15, .3, 1.3, .2, 4); K = compases(cc, a, z)
    p.toca('tenora', tema(cc, a, z, 0, 110, .86, True), -15, -.25); p.toca('tenora', tema(cc, a, z, 0, 96, .86, True, True), -18.5, .25); p.toca('flautin', tema(cc, a, z, 12, 100, .7, True), -20, .1); p.toca('trompetas', tema(cc, a, z, 0, 88, .7, True)[-5:], -21, -.4)
    p.toca('tuba', [(t + i * q, q * .5, bajo(c, 33) + (7 if i % 2 else 0), 108) for t, b, c in K for i in range(4)], -17, .1); p.toca('trombones', [(t + (i + 2 / 3) * q, q * .22, k, 92) for t, b, c in K for i in range(4) for k in acorde(c, 52, 64)], -20, .35)
    p.toca('pizz', [(t + (i + j / 3) * q, .12, k, 76) for t, b, c in K for i in range(4) for j in (0, 1, 2) for k in acorde(c, 57, 66)[:2]], -24, -.4); p.bate([(a + (i + j) * q, 76 if j else 77, v) for i in range(12) for j, v in ((0, 104), (2 / 3, 70), (1 / 3, 44))] + [(a, 49, 84)] + [(z - q + j * q / 6, 38, 50 + 9 * j) for j in range(6)], -23, .2)
    va(p, -15, (a, 1), *corte(z - .02))
# 4 · no hay otro: la música se queda sin nada debajo; pizzicato de «¿y ahora qué?» y carrera hasta la rumba
def saco():
    a, r, z = T['saco'], G['corren'], T['alex']; p = Parte(a, z, -19, .3, 1.2, .2, 5); p.toca('fagot', [(a + 1.15, .16, 45, 96), (a + 1.38, .16, 43, 92), (a + 1.6, .3, 38, 100)], -23, .3)
    N = 12; s = (z - r) / N; e = [(r, 60), (z, 127)]; p.toca('pizz', [(r + i * s, .1, k, 74 + 4 * i) for i in range(N) for k in ((57 + i, 64 + i) if i % 2 else (45, 52))], -20, -.3, e); p.toca('tremolo', [(r, z - r, k, 90) for k in (57, 61, 64, 67)], -23, .2, e)
    p.toca('timbal', redoble(z - 1.2, z - .03, 45, 30, 120), -18); p.bate([(r + i * s / 2, 38, 24 + 3.6 * i) for i in range(2 * N)] + [(r + i * s, 36, 60 + 4 * i) for i in range(N)], -20); p.toca('trompetas', [(z - .42 + i * .14, .11, k, 108) for i, k in enumerate((69, 71, 73))], -19, -.2)
    va(p, -18, (a, 1), *corte(z))
# 5 · rumba de los fichajes: dos compases y un solista para cada amigo; el tema entero, de punta a punta
def rumba():
    H = [('alex', 'mati'), ('mati', 'alvaro'), ('alvaro', 'ana'), ('ana', 'lucas'), ('lucas', 'multa')]; a, z = T['alex'], G['chimpun']; p = Parte(a, z, -15, .5, 1.2, .16, 6); CC = [[1, 2], [3, 4], [5, 6], [1, 2], [7, 8]]; K = [x for (i, j), c in zip(H, CC) for x in compases(c, T[i], T[j])]; D = z - a + .2
    dib = ((0, 1., 1, .15), (.75, .5, -1, .05), (1, .7, 1, .06), (1.5, .95, -1, .14), (2, .45, 1, .05), (2.25, .45, -1, .05), (2.5, .6, 1, .05), (3, 1., 1, .16), (3.5, .7, -1, .1))                      # el ventilador
    for pan, sem in ((-.55, 1), (.55, 2)): p.pon(rasgueo([(t - a + z_ * b / 4, guit(c)[(0 if z_ in (0, 3) else 2):], v, d, l) for t, b, c in K for z_, v, d, l in dib], D, 'guitarra', pan, sem), a, -17.5, .5)
    p.pon(palmas([(t - a + k * b / 4, v) for t, b, c in K for k, v in ((1, 1), (1.5, .5), (2.5, .5), (3, 1), (3.5, .6))], D, gente=9, desorden=.007), a, -22, .7); p.toca('bajoel', [(t + k * b / 4, b / 4 * d, bajo(c, 28) + s, 108) for t, b, c in K for k, d, s in ((0, 1.3, 0), (1.5, .45, 7), (2, .9, 12), (3, .5, 7), (3.5, .4, 0))], -18, .05, eco=.3)
    p.bate([(t + k * b / 4, x, v) for t, b, c in K for k, x, v in ((0, 36, 108), (1.5, 36, 84), (1, 63, 88), (1.75, 64, 60), (2, 62, 70), (2.5, 63, 84), (3, 64, 96), (3.5, 63, 74), (3.75, 62, 60))], -20.5, .2); p.bate([(T[i], 49, 92) for i, _ in H], -25)
    M = lambda i, *x, **k: tema(CC[i], T[H[i][0]], T[H[i][1]], *x, **k)
    p.toca('marimba', M(0, 0, 112, .8), -16, -.1); p.toca('marimba', M(0, 0, 90, .8, dos=True), -20, .3); p.toca('campanas', [(a, 2, 62, 90)], -26, .4); p.toca('flauta', M(0, 12, 84, .8), -24, .3)                                # Alex, que viene de lejos
    b = (T['alvaro'] - T['mati']) / 2; p.toca('trompetas', M(1, 0, 112, .7), -16.5, -.25); p.toca('trombones', M(1, -12, 108, .7, dos=True), -18, .3); p.toca('tuba', [(T['mati'] + b * (1 + i / 8), b / 8 * .8, 33 + i % 2, 70 + 7 * i) for i in range(7)], -18, .2)                 # Mati, y algo que nada debajo
    p.toca('distor', M(2, -12, 116, .97), -17, .15); p.toca('distor', M(2, -19, 104, .97), -21, -.3); p.bate([(t + i * b_ / 8, 42 if i % 2 else 46, 80) for t, b_, c in K[4:6] for i in range(8)], -26, .4)                          # Álvaro, a todo gas
    s0 = T['ana']; p.pon(punteo([(t - s0, d, k, v) for t, d, k, v in M(3, 0, 112)], T['lucas'] - s0, 'bandurria', -.3, 14.5, 4), s0, -15.5, .4); p.pon(punteo([(t - s0, d, k, v) for t, d, k, v in M(3, 0, 100, dos=True)], T['lucas'] - s0, 'laud', .3, 13.5, 5), s0, -19.5, .4)
    p.pon(castanuelas([(t - s0 + k * b_ / 4, v) for t, b_, c in K[6:8] for k, v in ((0, 1), (.5, .5), (.75, .5), (1, .8), (2, 1), (2.5, .5), (2.75, .5), (3, .8), (3.5, .6))], T['lucas'] - s0), s0, -20.5, .4)                                          # Ana
    p.toca('sierra', M(4, 0, 104, .8), -18, 0); p.toca('chip', [(t + i * b_ / 16, b_ / 16 * .7, (acorde(c, 62, 90) * 2)[i % 8], 88) for t, b_, c in K[8:10] for i in range(16)], -23, .4)                                         # Lucas, con cables
    t = T['multa']; L = z - t; p.toca('fagot', [(t + k * L, .13, x, 104) for k, x in ((.0, 38), (.14, 45), (.28, 38), (.36, 45), (.5, 38), (.64, 45), (.78, 40), (.88, 42))], -19, .25); p.toca('pizz', [(t + k * L, .1, x, 90) for k, c in ((.07, 'D'), (.21, 'D'), (.43, 'A7'), (.57, 'A7'), (.71, 'A7')) for x in acorde(c, 57, 69)], -21, -.2)      # el pavo multa a pizzicato
    va(p, -14.5, (a, 1), (T['multa'], 1), (T['multa'] + .05, .8), *[(x - .001, .8 * k) if k else (x, 0) for x, k in ((z - .06, 1), (z - .04, 0))])
    # chimpún: suena fuera y la puerta lo corta; dentro solo queda un hilo de eco
    c = Parte(z, T['silencio'] + 1.5, -15, .1, 5., .6, 7); D_ = [(z, .13, k, 116) for k in (38, 50, 57, 62, 66, 69, 74)]
    for i, l, pn in (('trombones', -17, .3), ('trompetas', -18, -.3), ('cuerda', -17, 0), ('organo', -20, 0), ('coro', -20, 0)): c.toca(i, D_ if i != 'trompetas' else D_[-4:], l, pn)
    c.toca('timbal', [(z, .3, 38, 118)], -17); va(c, -14, (z, 1), (T['silencio'] - .01, .9), (T['silencio'] + .03, .16), (T['silencio'] + 1.4, 0))
# 6 · la calma: el tema despacio, un compás por plano. Se queda en la dominante: la bocina llega antes que el acorde final
def calma():
    a, su, pi, ma, re_, pu, z = (T[k] for k in ('silencio', 'suelo', 'piedra', 'manos', 'reza', 'puerta', 'claxon')); p = Parte(a, z, -21, .1, 6.5, .55, 18)
    V = [(a + .5, su, 1, 'D'), (su, pi, 2, 'G'), (pi, ma, 3, 'A7'), (ma, re_, 5, 'Bm'), (re_, pu, 6, 'G'), (pu, z, 7, 'A7')]; mel, arp = [], []; fz = (66, 62, 60, 54, 62, 56)
    for (t0, t1, c, x), v in zip(V, fz):
        mel += tema([c], t0, t1, 0, v, 1.05); b = (t1 - t0) / 8; g = [bajo(x, 38)] + acorde(x, 50, 71); arp += [(t0 + i * b, b * 3, g[k], v - 16 - 3 * (i % 2)) for i, k in enumerate((0, 2, 3, 4, 3, 4) if c != 5 else (0, 2, 4))]
    p.toca('piano', mel, -21, -.12, azar=.012); p.toca('piano', arp, -26, .15, azar=.014)
    # el aire crece mientras la vista sube a las bóvedas, se recoge en las manos y vuelve, lejos, al abrir el plano
    e = [(a, 8), (a + 1, 34), (su - .3, 108), (su + 1.5, 84), (pi, 66), (ma - .6, 56), (ma + .5, 22), (re_ - .8, 22), (re_ + 1.6, 78), (pu, 62), (pu + 1.5, 44), (z, 58)]
    L = [(t0, (t1 - t0) * 1.04, x) for t0, t1, c, x in V]; p.toca('organo', [(t, d, k, 62) for t, d, x in L for k in acorde(x, 50, 66)], -28, 0, e); p.toca('organo', [(t, d, bajo(x, 31), 66) for t, d, x in L], -28)
    p.toca('coro_u', [(t, d, k, 70) for t, d, x in L for k in acorde(x, 57, 74)], -25, .1, e); p.toca('cuerda_lenta', [(t, d, k, 60) for t, d, x in L for k in acorde(x, 50, 69)], -27, -.3, e); p.toca('coro_u', [(su - 3, 3.4, 78, 74), (su, pi - su, 79, 70), (re_ + .6, pu - re_ - .4, 79, 62)], -29, .4, e)
    va(p, -20.5, (a, 1), *corte(z, .006))
# 6 bis · la feria: organillo a toda pastilla, el tecno del saco de cemento y otra vez organillo
def feria():
    a, c, f, z = T['choques'], T['cemento'], T['flotador'], T['tira']; p = Parte(a, z, -14, .4, 2.2, .24, 8)
    for cc, t0, t1, tr in (([1, 2], a, c, 0), ([5, 7], f, z, 0)):
        t_ = tema(cc, t0, t1, tr + 0, 112, .7); p.toca('caliope', t_, -15, -.1); p.toca('caliope', tema(cc, t0, t1, tr, 92, .7, dos=True), -19, .3); p.toca('xilofono', [(t, d, k + 12, v) for t, d, k, v in t_], -21, .35); p.toca('flautin', [(t, d, k + 12, v - 14) for t, d, k, v in t_], -23, -.4)
        K = compases(cc, t0, t1); p.toca('tuba', [(t + i * b / 4, b / 9, bajo(x, 33) + (7 if i % 2 else 0), 112) for t, b, x in K for i in range(4)], -17, .1); p.toca('trombones', [(t + (i + .5) * b / 4, b / 12, k, 96) for t, b, x in K for i in range(4) for k in acorde(x, 52, 64)], -20, .3)
        p.bate([(t + i * b / 4, 36, 104) for t, b, x in K for i in range(4)] + [(t + (i + .5) * b / 4, 38, 84) for t, b, x in K for i in range(4)] + [(t0, 57, 104)], -21, -.1)
    L = c - a; mel = [(t, d, k - 12, v) for t, d, k, v in tema([5, 6], c, f, 0, 114, .6)]; K = [(c + i * (f - c) / 2, (f - c) / 2, x) for i, x in enumerate(('Bm', 'Em'))]
    p.toca('sierra', mel, -16, 0); p.toca('sierra', [(t, d, k + 12, v - 10) for t, d, k, v in mel], -19, .3); p.toca('bajosin', [(t + (i + .5) * b / 4, b / 9, bajo(x, 28), 116) for t, b, x in K for i in range(4)], -16.5, 0, eco=.2)
    p.bate([(t + i * b / 4, 36, 122) for t, b, x in K for i in range(4)] + [(t + i * b / 4, 39, 100) for t, b, x in K for i in (1, 3)] + [(t + (i + .5) * b / 4, 46, 84) for t, b, x in K for i in range(4)], -17, 0, eco=.4); p.toca('organo', [(t, b * .95, k, 84) for t, b, x in K for k in acorde(x, 50, 64)], -25)
    va(p, -13.5, (a, 1), *corte(z - .02))
# 7 · tira y afloja: medio tono arriba a cada tirón, cada vez más juntos, y corte en seco
def tirones():
    a, z = T['tira'], T['para']; p = Parte(a, z, -14, .1, 1.6, .2, 9); N = 9; w = np.array([1.12 ** -i for i in range(N)]); s = a + (z - a) * np.concatenate([[0], np.cumsum(w) / w.sum()]); e = [(a, 74), (z, 127)]
    X = [(s[i], s[i + 1] - s[i], i) for i in range(N)]; p.toca('chelos', [(t + j * d / 4, d / 5, 38 + i + (0, 0, 7, 0)[j], 94 + 3 * i + 10 * (j == 0)) for t, d, i in X for j in range(4)], -17, .35, e); p.toca('bajos', [(t, d * .9, 26 + i, 104) for t, d, i in X], -18, .2, e)
    p.toca('cuerda', [(t, d * .97, k + i, 96) for t, d, i in X for k in (62, 65, 69)], -18, -.35, e); p.toca('trombones', [(t, d * .5, 50 + i + k, 108) for t, d, i in X for k in (0, 7)], -18, .3, e); p.toca('trompas', [(t + d / 2, d * .45, 57 + i + k, 106) for t, d, i in X for k in (0, 5)], -18.5, -.15, e)
    p.toca('timbal', [(t, .3, 38 + i, 112) for t, d, i in X] + [(t + .75 * d, .15, 38 + i, 84) for t, d, i in X], -16); p.toca('taiko', [(t, .4, 36, 114) for t, d, i in X] + [(t + d / 2, .3, 38, 90) for t, d, i in X], -17); p.toca('violin', [(a + (z - a) * .5, (z - a) * .5, 86, 90), (a + (z - a) * .75, (z - a) * .25, 87, 96)], -23, -.5, e)
    va(p, -14, (a, 1), *corte(z, .006))
# 8 · tiempo parado: el tema en una caja de música, casi sin querer
def parado():
    a, z = T['saca'] - .5, T['sigue'] - .35; p = Parte(a, z, -27, .3, 4.5, .6, 10); q = (z - a) / 11; N_ = [(0, 78), (2, 79), (3, 81), (5, 83), (6, 81), (7, 79), (8, 83)]
    p.toca('celesta', [(a + t * q, 1.4, k, 76) for t, k in N_], -24, -.2, azar=.003); p.toca('caja_musica', [(a + t * q, 1.2, k, 66) for t, k in N_], -26, .25, azar=.003); p.toca('coro_u', [(a, z - a, k, 56) for k in (50, 57, 64)], -33); va(p, -26, (a, 1), *corte(z, .1))
# 9 · pinball: el tema a cuatro veces su velocidad
def pinball():
    a, z = T['pinball'], T['boton']; cc = [1, 2, 5, 7]; p = Parte(a, z, -16, .25, .9, .14, 11); K = compases(cc, a, z); M = tema(cc, a, z, 0, 108, .6)
    p.toca('xilofono', [(t, d, k + 12, v) for t, d, k, v in M], -16, .3); p.toca('chip', M, -20, -.3); p.toca('pizz', M, -19, -.1); p.toca('flautin', [(t, d, k + 12, v - 12) for t, d, k, v in M if t > (a + z) / 2], -21, .1); p.toca('fagot', [(t + i * b / 4, b / 10, bajo(c, 38) + (7 if i % 2 else 0), 106) for t, b, c in K for i in range(4)], -18, .2)
    p.toca('trombones', [(t + (i + .5) * b / 4, b / 14, k, 88) for t, b, c in K for i in range(4) for k in acorde(c, 52, 62)], -22, .35); p.bate([(t + i * b / 8, 38, 88 if i % 2 else 50) for t, b, c in K for i in range(8)] + [(t + i * b / 4, 36, 92) for t, b, c in K for i in range(4)], -22); va(p, -17, (a, 1), *corte(z))
# 10 · despegue: órgano, coro y toda la orquesta; se corta al volver al campo
def despegue():
    a, z = T['despega'], T['cae']; cc = [5, 6, 7, 8]; p = Parte(a - .1, z, -10.5, .15, 3.2, .3, 12); K = compases(cc, a, z); M = tema(cc, a, z, 0, 116, .97); q = (z - a) / 16
    p.toca('trompetas', M, -14.5, -.3); p.toca('trompas', [(t, d, k - 12, v) for t, d, k, v in M], -14.5, -.1); p.toca('cuerda', [(t, d, k + 12 if k < 82 else k, v) for t, d, k, v in M], -16, -.45); p.toca('organo', [(t, b, k, 118) for t, b, c in K for k in acorde(c, 50, 79)], -15.5); p.toca('organo', [(t, b, bajo(c, 26) + o, 122) for t, b, c in K for o in (0, 12)], -15)
    p.toca('coro', [(t, b, k, 118) for t, b, c in K for k in acorde(c, 57, 79)], -15, .1); p.toca('trombones', [(t + i * b / 2, b * .4, k, 112) for t, b, c in K for i in (0, 1) for k in acorde(c, 45, 57)], -18, .35); p.toca('chelos', [(t + i * b / 8, b / 10, bajo(c, 38) + (0, 0, 7, 0, 12, 0, 7, 0)[i], 100) for t, b, c in K for i in range(8)], -19, .45)
    p.toca('campanas', [(t, 2, 62 + k, 110) for (t, b, c), k in zip(K, (9, 5, 7, 12))], -21, .3); p.toca('timbal', [(t + b * x, .4, bajo(c, 36), v) for t, b, c in K for x, v in ((0, 122), (.5, 96), (.75, 90), (.875, 96))], -16); p.bate([(t, 49, 116) for t, b, c in K] + [(t + i * b / 4, 38, 92 if i % 2 else 60) for t, b, c in K for i in range(4)] + [(t, 36, 120) for t, b, c in K], -19.5); p.brama = .25
    va(p, -10.5, (a - .1, 0), (a, 1), *corte(z))
# 11 · la chilena, a cámara lenta: un acorde que no se decide… gol, y los dos últimos compases
def gol():
    a, g, z = T['chilena'], T['gol'], T['anulado']; p = Parte(a - .3, g, -18, .1, 4., .5, 13); e = [(a - .3, 10), (a + .6, 84), (g - .5, 104), (g, 127)]
    p.toca('coro', [(a - .3, g - a + .3, k, 100) for k in (57, 61, 64, 69, 73)], -18, 0, e); p.toca('tremolo', [(a - .3, g - a + .3, k, 90) for k in (57, 64, 67, 76)], -21, -.3, e); p.toca('violin', [(a, g - a, 88, 84)], -25, -.4, e); p.toca('bajos', [(a - .3, g - a + .3, 33, 96)], -20, .2, e); va(p, -17, (a - .3, 1), (G['patada'] - .05, 1), (G['patada'], .25), *corte(g - .02))
    cc = [7, 8]; f = z - .02; q = .27; p = Parte(g, f + .5, -12, .1, 2.4, .26, 14); M = tema([1, 2], g, g + 8 * q, 0, 116); K = compases([1, 2], g, g + 8 * q); p.toca('trompetas', M, -14.5, -.3); p.toca('trompas', [(t, d, k - 12, v) for t, d, k, v in M], -15, -.1); p.toca('cuerda', [(t, d, k + 12, v) for t, d, k, v in M], -17, -.4); p.toca('coro', [(t, b, k, 112) for t, b, c in K for k in acorde(c, 57, 76)], -17)
    p.toca('trombones', [(t + i * b / 2, b * .35, k, 110) for t, b, c in K for i in (0, 1) for k in acorde(c, 45, 57)], -18, .3); p.toca('tuba', [(t + i * b / 4, b / 5, bajo(c, 33), 108) for t, b, c in K for i in range(4)], -18); p.toca('timbal', [(t + x * b, .3, bajo(c, 36), 112) for t, b, c in K for x in (0, .5, .75)], -17); p.bate([(g, 49, 120), (g, 57, 112), (g + 4 * q, 49, 100)] + [(g + i * q, 38 if i % 2 else 36, 100) for i in range(8)], -19)
    p.frena = f - g; va(p, -12.5, (g, 1), (f + .5, 1))
# 12 · «anulado»: trombón con sordina; y con el cartel, el flabiol solo y un bombardino que no se entera
def anulado():
    t = G['bocina_triste']; p = Parte(t, T['cartel'], -17, .6, 1.5, .22, 15); s = .3; X = [(0, .26, 62), (s, .26, 61), (2 * s, .26, 60), (3 * s, .95, 59)]; p.toca('sordina', [(t + u, d, k, 112) for u, d, k in X], -16, .1); p.toca('trombones', [(t + u, d, k - 12, 100) for u, d, k in X], -18, .2); p.guau = [(u, d) for u, d, k in X]; va(p, -15.5, (t, 1), (T['cartel'], 1), (T['cartel'] + .4, 0))
    a, z = T['cartel'], T['cartel'] + (DUR - T['cartel']) * .42; p = Parte(a, DUR - .8, -20, .8, 1.6, .25, 16); M = tema([7, 8], a + .05, a + .05 + 2 * (z - a), 12, 96, .75, True); M = [x if x[2] != 86 else (x[0], .7, 86, 84) for x in M]
    p.toca('flautin', M, -19, -.1); q = (z - a) / 4; p.toca('tuba', [(a + .05 + i * q, .14, k, 96) for i, k in enumerate((45, 40, 45, 40, 38))] + [(a + .05 + 5 * q, .2, 38, 104)], -21, .2); va(p, -19, (a, 1), (DUR - .3, 1), (DUR, 0))

def musica():
    for f in (penalti, vuelo, organo, sardana, saco, rumba, calma, feria, tirones, parado, pinball, despegue, gol, anulado): f()
    y = np.zeros((n(DUR + 1), 2))
    with ThreadPoolExecutor(4) as ex:
        for p, auto, nivel in P:
            x = sin_sub(p.suena(ex))
            if getattr(p, 'brama', 0): x = x + pa(np.tanh(x / np.abs(x).max() * 5), 2600) * np.abs(x).max() * .5 * p.brama
            if getattr(p, 'guau', 0):                              # la mano en la campana: abre y cierra
                t = np.arange(len(x)) / SR; k = np.zeros(len(x))
                for u, d in p.guau: k = np.maximum(k, np.interp(t, [u, u + d * .45, u + d, u + d + .1], [0, 1, .15, 0]));
                k = k * (1 + .25 * np.sin(2 * np.pi * 6 * t) * (t > p.guau[-1][0] + .2)); x = pa(x, 750) * (1 - k * .6)[:, None] + pbanda(x, 700, 3200) * k[:, None] * 1.5
            if getattr(p, 'frena', 0):                             # mano al disco: el plato se para en 0,45 s
                i, L = n(p.frena), n(.45); v = np.linspace(1, 0, L) ** .8; pos = i + np.cumsum(v); g = np.stack([np.interp(pos, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1) * np.linspace(1, .4, L)[:, None]; x[i:] = 0; x[i:i + L] = g[:len(x) - i]
            x = recorta(x, p.t0, *auto); x *= db(nivel - momento(x)); mete(y, x, p.t0)
    return y[:n(DUR)]

# ---------- efectos ----------
CARPETAS = [os.path.join(A.tomas, c) for c in ('sagrada/tomas', 'audio/tomas', 'alex/tomas', 'ana/sonido/tomas', 'sarrios/tomas')]
_leido = {}
def toma(k):
    if k not in _leido:
        ruta = next((r for r in [os.path.join(c, k + '.mp3') for c in CARPETAS] + [os.path.join(SEL, 'assets', k + '.mp3')] if os.path.exists(r)), None); assert ruta, f'falta la toma {k}'
        _leido[k] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', ruta, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return _leido[k]
fx, voz = np.zeros((n(DUR + 6), 2)), np.zeros((n(DUR + 6), 2))
def suelta(x, t, nivel, pan=0., ent=.004, sal=.06, nave=0., bus=None):
    """x en el segundo t, con su mejor momento a `nivel` LUFS. nave: cuánto suena dentro de la basílica"""
    x = S.bordes(sin_sub(est(x)), ent, min(sal, len(x) / SR * .5)); x = x * db(nivel - momento(x)) * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 2 ** .5
    if nave: S.rng = np.random.default_rng(9); x = S.reverb(x, 4.2, nave, 160, 4200, .03)
    mete(fx if bus is None else bus, x, t)
def F(k, t, nivel=-18, en=0., d=None, vel=1., **o):
    """toma k: su segundo `en` cae en t (lo anterior no se oye); d: cuánto dura; vel: velocidad de cinta"""
    x = toma(k)[n(en):]; x = x[:n(d * vel)] if d else x
    if vel != 1: q = np.arange(0, len(x) - 1, vel); x = np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    suelta(x, t, nivel, **o)
def soplo(seg, f0, f1, pic=.8): x = tt(seg) / seg; f = f0 * (f1 / f0) ** x; a = R.standard_normal(len(x)); y = sum(pbanda(a, c * .8, c * 1.25) * np.exp(-(np.log2(f / c) / .45) ** 2) for c in np.geomspace(200, 7000, 12)); return y * np.interp(x, [0, pic, 1], [0, 1, 0]) ** 1.5
def silbido(seg, f0, f1): x = tt(seg); f = f0 * (f1 / f0) ** (x / seg) * (1 + .008 * np.sin(2 * np.pi * 7 * x)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.interp(x, [0, .08, seg - .05, seg], [0, .5, 1, 0]) + soplo(seg, f0, f1, .9) * .15
def tin(f, seg=.5, duro=.6): x = tt(seg); return sum(a * np.sin(2 * np.pi * f * h * x) * np.exp(-x / tau) for h, a, tau in ((1, 1, .12), (2.76, .7, .08), (5.4, .5, .04), (8.9, .3, .02))) + pb(R.standard_normal(len(x)), 3000) * np.exp(-x / .004) * duro
def plop(): x = tt(.16); f = 260 + 900 * (x / .16) ** 1.6; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-((x - .05) / .045) ** 2)
def crac():
    """un único crac: una lasca que salta y medio latido después cede la piedra de detrás"""
    x = tt(.9); y = np.zeros(len(x))
    for t, g, c, tau in ((0, 1., 1800, .006), (.011, .7, 3200, .004), (.031, .9, 900, .012), (.038, .5, 5000, .003)):
        i = n(t); u = x[:len(x) - i]; y[i:] += g * (pbanda(R.standard_normal(len(u)), c * .5, c * 2.2) * np.exp(-u / tau) * 2.2 + np.sin(2 * np.pi * c * .37 * u) * np.exp(-u / (tau * 2.2)) * .6)
    return y + pa(R.standard_normal(len(x)), 240) * np.exp(-x / .09) * 1.6 + np.sin(2 * np.pi * 74 * x) * np.exp(-x / .11) * .7
def chinas(seg, k):
    """k piedrecitas que caen a lo largo de seg"""
    y = np.zeros((n(seg + .3), 2))
    for u in R.beta(1.2, 2.2, k) * seg: S.mete(y, paneo(tin(R.uniform(1500, 3600), .08, .8) * R.uniform(.2, 1), R.uniform(-.5, .5)), u)
    return y
def goma(seg): x = tt(seg); f = 95 * 2 ** (1.5 * (x / seg) ** 1.5) * (1 + .05 * np.interp(x, np.linspace(0, seg, 60), R.normal(0, 1, 60))); p = np.cumsum(f) / SR % 1; y = np.where(p < .12, 1 - p / .12, 0) - .06; return pbanda(y, 250, 2600) * (.3 + .7 * x / seg)      # cuerda que cruje de tanto tirar
def pitidos(ts, f, d=.09): y = np.zeros(n(ts[-1] + d + .1)); x = tt(d); s = signal.square(2 * np.pi * f * x) * np.interp(x, [0, .005, d - .01, d], [0, 1, 1, 0]); [y.__setitem__(slice(n(t), n(t) + len(s)), s) for t in ts]; return pa(y, 4200)

def efectos():
    g, v, pam, ob = T['golpeo'], T['vuelo'], T['pam'], T['obra']
    # el chut
    F('publico_murmullo', 0, -30, d=g, ent=.2); F('silbato', G['silbato'], -21, d=.5); F('balon', g, -11); suelta(golpe(0, .3, .6, 5, 1.), g, -17); F('publico_uh', g + .12, -15, en=.15, sal=.6); suelta(soplo(1.6, 500, 3600, .3), g + .05, -21, pan=.3); F('publico_risa', g + 1.1, -27, d=1.6, sal=.5)
    # Barcelona desde el balón
    F('viento', v, -25, d=pam - .36 - v, ent=.6, sal=.02); F('ciudad', T['ciudad'], -29, d=pam - .36 - T['ciudad'], ent=.4, sal=.02); [suelta(soplo(.7, 900, 300, .5), T['ciudad'] + u, -25, pan=p) for u, p in ((.4, -.8), (1.35, .8), (2.2, -.6))]; suelta(silbido(1.55, 2300, 900), G['calla_pam'] - 1.2, -23, sal=.01)
    # PAM
    suelta(golpe(0, .9, 1.3, 3, 3.), pam, -9.5, ent=.0005, sal=1.); F('impacto', pam, -13, en=0); F('muralla', pam + .02, -19, d=2., sal=1.2); suelta(plop(), pam + .035, -17, ent=.001)
    # obra terminada
    F('confeti', ob + .05, -19); [F('petardo%d' % (i + 1), ob + .15 + i * .7, -25, d=1.4, pan=(-.7, .7, -.4)[i], sal=.4) for i in range(3)]; F('sollozo', ob + .9, -18.5, en=1.2, d=2.6, pan=-.25, sal=.1); F('publico_gol', ob + .1, -27, en=.8, d=4.2, sal=.8); F('pavo', G['carpeta'] - .95, -16.5, en=.3, d=.95, pan=.3); F('paso', G['carpeta'], -15, pan=.3)
    # no hay otro
    s = T['saco']; suelta(S.bajon(), s, -19); F('publico_murmullo', s, -33, en=3, d=G['corren'] - s, ent=.3, sal=.3); [F('bandera', t, -23, en=.3 + i * .9, d=.35, pan=-.2) for i, t in enumerate(G['sacude'])]; F('tropezon', s + .95, -27, en=.9, d=.4); F('silbato', G['corren'] - .12, -20, d=.4); F('tacos', G['corren'], -20, en=.5, d=T['alex'] - G['corren'], ent=.4); F('publico_ooh', s + .1, -25, en=.4, d=1.6, sal=.5)
    # Alex: paracaídas y jacuzzi
    a = T['alex']; F('bandera', G['paracaidas'], -17, en=.2, d=1.4, sal=.4); suelta(soplo(1.7, 2600, 500, .7), G['jacuzzi'] - 1.6, -22); F('splash', G['jacuzzi'], -13.5, en=.1, sal=.3, d=2.); F('teclas', G['jacuzzi'] - 1.5, -25, d=1.4)
    # Mati: del cielo al estanque, donde le esperan
    t = G['estanque']; F('memes-caida', T['mati'] + .05, -15.5, en=.15, d=t - T['mati'] - .1, sal=.05); F('splash', t, -13, en=.1, d=1.3, sal=.4); F('memes-rugido', G['tiburon'], -15, en=.1, d=.75, sal=.3); suelta(tin(420, .12, 1.5) + tin(610, .12, 1.5), G['tiburon'] + .42, -17, ent=.001)
    # Álvaro
    F('memes-moto', T['alvaro'] - .25, -14, d=3.5, sal=.5); F('muralla', T['alvaro'] + 1.6, -23, en=.4, d=1.5, pan=.5, sal=.5); suelta(chinas(1.6, 26), T['alvaro'] + 1.5, -25, pan=.5)
    # Ana y los sarrios
    F('relincho', G['relincho'], -15.5, en=.3, d=1.8, pan=-.4, sal=.2); F('galope', T['ana'] - .15, -18, en=2.8, d=2.6, pan=-.3, sal=.5); [F('balido', x, -17, en=.2, d=.85, pan=p, vel=q) for x, p, q in zip(G['sarrios'], (.7, -.6), (1., 1.22))]; F('manada', T['ana'] + 1.3, -24, d=2., pan=.4, ent=.3, sal=.4)
    # Lucas aspira, el pavo multa
    F('aspira', T['lucas'] + .1, -16, en=1.25, d=T['multa'] - T['lucas'] + .15, sal=.25, pan=.35); k = T['multa']; F('pavo', k + .02, -13.5, en=.3, d=.95); [F('multa', x - .12, -17 - i, en=1.25, d=.23, pan=(-.4, .1, .5)[i], sal=.02, ent=.002) for i, x in enumerate(G['papeles'])]; F('multa', k + .35, -25, en=.0, d=1.2)
    # la calma: aire de piedra, unos pasos lejos, la cera y la lana
    a, z = T['silencio'], T['claxon']; suelta(pa(R.standard_normal((n(z - a), 2)), 260), a, -45, ent=1., sal=.01)
    for i, t in enumerate(G['pasos']): suelta(pa(toma('paso')[n(.08):n(.45)], 1500), t, -33 - i % 2, pan=.5 - .12 * i, nave=1.1)
    F('crepitar', T['piedra'] + .8, -39, en=.08, d=2.8, pan=-.4, nave=.3, ent=.02, sal=.6); F('crepitar', T['manos'] + 1.6, -37, en=.08, d=2.8, pan=.35, vel=.9, nave=.3, ent=.02, sal=.6)
    for i, t in enumerate(G['lana']): x = tt(1.1) / 1.1; suelta(pbanda(R.standard_normal(len(x)), 350, 2200) * np.sin(np.pi * x) ** 2 * (.45 + .55 * np.sin(np.pi * 2.5 * x) ** 2), t, -36 - 3 * i, pan=.1, nave=.35, ent=.1, sal=.2)
    # se abre la puerta y entran los coches de choque en fila, de puntillas; a uno se le escapa la bocina
    F('chirrido', G['chirrido'], -20, en=.26, vel=.74, d=4.4, nave=.5, ent=.05, sal=.5); t = G['coches']; F('cochecitos', t, -26, d=z - t, nave=.25, ent=1.4, sal=.01, pan=-.15); x = tt(z - t); suelta(pa(signal.sawtooth(2 * np.pi * 52 * x + 1.2 * np.sin(2 * np.pi * .4 * x)), 420) * np.linspace(.2, 1, len(x)), t, -33, ent=.8, sal=.01)
    x = tt(.16); y = pb(R.standard_normal(len(x)), 2600) * np.exp(-x / .03) * (R.random(len(x)) < .12); suelta(y, G['chispa'], -30, pan=.4, nave=.35, ent=.0005); suelta(y[::-1] * .5 + y, G['chispa'] + .13, -34, pan=.42, nave=.35, ent=.0005)
    F('piii', G['bocina'], -14, en=.39, d=.42, nave=.55, ent=.002, sal=.02)
    # la feria
    p = T['choques']; F('piii', p + .3, -15.5, en=.39, nave=.2, pan=-.4); F('piii', p + 1.25, -19, en=.39, vel=1.26, d=.5, nave=.2, pan=.5); F('piii', T['flotador'] + 1.9, -20, en=.39, vel=.84, d=.6, nave=.2, pan=-.6)
    for i, t in enumerate(G['choques']): F('choques', t, -14.5 - (i > 2), en=(2.29, 2.98, 2.29, 2.98, 2.29)[i], d=.55, nave=.15, pan=(-.5, .6, 0, .5, -.4)[i], vel=(1, 1, .85, 1.1, .92)[i], ent=.001)
    F('choques', p + .4, -27, en=3.2, d=1.6, nave=.2); F('publico_ooh', T['cemento'] - .05, -24, en=.3, d=1.8, nave=.2, sal=.6); suelta(golpe(0, .1, .5, 9, .7), T['cemento'] + .02, -17); F('tirolina', T['flotador'], -13.5, en=.3, d=2.2, pan=-.2, nave=.15, sal=.4); F('pato', T['flotador'] + 1.25, -18, nave=.2, pan=.5)
    # tira y afloja
    a, z = T['tira'], T['para']; F('forcejeo', a + .1, -18, en=.4, d=4.3, sal=.3); F('forcejeo', a + 3., -19, en=1., d=z - a - 3., vel=1.12, pan=.4, sal=.004); suelta(goma(z - a - .4), a + .4, -22, pan=-.2, ent=.5, sal=.004)
    # tiempo parado: ¡za! hacia dentro, tic, tac, y dos dedos
    F('memes-tiempo', z - .02, -14.5, en=.28, d=2.6, sal=1.2); suelta(soplo(.9, 4000, 160, .1), z, -17); N = int((T['sigue'] - .5 - z - 1.2) / .62) + 1
    for i in range(N): suelta(pbanda(tin((1250, 940)[i % 2], .2, 1.2), 500, 5000), z + 1.2 + i * .62, -33, pan=(-.3, .3)[i % 2], nave=.5, ent=.0005)
    t = G['plop']; x = tt(t - T['saca']); roce = pbanda(R.standard_normal(len(x)), 300, 1500) * (.4 + .6 * np.abs(np.sin(2 * np.pi * 9 * x))) * np.linspace(.3, 1, len(x)); suelta(roce, T['saca'], -28, ent=.1, sal=.02); suelta(plop(), t, -15.5, nave=.25, ent=.001); F('brillo', G['listo'], -23, d=1., sal=.5)
    # sigue: todos de culo, y silencio
    s = T['sigue']; suelta(inverso(.45, 1200), s - .45, -20, sal=.004); F('forcejeo', s, -17, en=1.3, d=.3, vel=.8, sal=.08)
    for i, (u, q) in enumerate(((.10, -.6), (.19, .1), (.25, .5), (.36, -.2), (.45, .7))): x = tt(.2); suelta(barrido(150, 62, .2, .02) * np.exp(-x / .05) + pa(R.standard_normal(len(x)), 900) * np.exp(-x / .02) * .5, s + u, -17 - i * .6, pan=q)
    suelta(crac(), T['crac'], -11.5, nave=.12, ent=.0003, sal=.2); suelta(chinas(.5, 9), T['crac'] + .22, -31)
    # pinball por las torres
    p = T['pinball']; F('pinball', p + .1, -21, en=2.85, d=1.9); F('pinball', p + 2., -21, en=2.85, d=T['boton'] - p - 2., vel=1.15, sal=.03); N = len(G['rebotes'])
    for i, t in enumerate(G['rebotes']): h = i / N; q = .75 * (-1) ** i; suelta(tin(330 * 2 ** ((0, 4, 7, 12, 9, 12, 16, 12, 19, 16, 21, 24)[i % 12] / 12), .8, .8), t, -15.5 + 1.5 * h, pan=q, ent=.0004, sal=.3); x = tt(.25); suelta(barrido(260, 70, .25, .02) * np.exp(-x / .05), t, -18, pan=q, ent=.0005)
    # el botón que no era
    t = G['dedo']; suelta(barrido(320, 85, .2, .012) * np.exp(-tt(.2) / .035) + pb(R.standard_normal(n(.2)), 2500) * np.exp(-tt(.2) / .003) * .4, t, -13, ent=.0004); suelta(pitidos((0, .13), 880), t + .1, -23); F('memes-sirena', G['uy'] + .3, -20, en=.6, d=T['cae'] - G['uy'] - .4, ent=.15, sal=.03)
    d = T['despega']; F('cohetes', d - .3, -13, en=.5, d=T['cae'] - d + .3, ent=.25, sal=.02); suelta(golpe(0, .7, 1.2, 12, 2.6), d, -12.5, ent=.001, sal=.6); F('memes-despegue', d - .05, -18, d=T['cae'] - d, sal=.02); F('muralla', d + .1, -21, d=2.6, sal=1.)
    # vuelta al campo: cae el balón, cae la basílica
    c, w = T['cae'], T['aterriza']; F('publico_murmullo', c, -31, d=w - c, ent=.05, sal=.1); suelta(silbido(1., 2500, 700), c + .05, -20, sal=.01); F('balon', c + 1.08, -16); x = tt(w - c - 1.1); suelta(silbido(w - c - 1.1, 700, 170) + pa(R.standard_normal(len(x)), 300) * np.linspace(0, 1, len(x)) ** 2, c + 1.1, -19, sal=.004)
    F('aterrizaje', w, -10.5, en=.29, ent=.0005, sal=1.); suelta(golpe(0, .5, 1.4, 14, 3.), w, -9.5, ent=.0005, sal=1.2); F('mazazo', w + .05, -16, en=.1, d=3., sal=1.5); F('publico_uh', w + .5, -21, en=.2, d=2.4, sal=.8); suelta(chinas(1.6, 30), w + .5, -28); F('campanas', G['ladea'], -23, d=1.6, sal=.8)
    # chilena, gol y anulado
    h, g = T['chilena'], T['gol']; [suelta(S.latido()[:n(.6)], h + u, -17) for u in (.05, .75)]; suelta(soplo(1.1, 300, 1800, .9), G['patada'] - 1.05, -22); F('balon', G['patada'], -10.5); suelta(golpe(0, .3, .7, 15, .8), G['patada'], -17); suelta(soplo(.45, 1200, 4000, .6), G['patada'] + .02, -21)
    F('red', g, -15, d=1.2); F('publico_gol', g - .05, -13, en=1.05, d=T['anulado'] - g + .15, ent=.05, sal=.25); F('voz_gol', g + .1, -14, en=2.0, d=1.6, sal=.1); F('petardo1', g + .3, -21, d=1.4)
    u = T['anulado']; F('silbato_largo', u, -13.5, en=.28, d=1.15); F('publico_uh', u + .35, -20, en=.2, d=2.2, vel=.85, sal=.8); F('pavo', T['cartel'] - .62, -14.5, en=.3, d=.62, pan=.35)
    # el partido sigue y la obra también
    k = T['cartel']; F('paso', k + .02, -16); F('publico_murmullo', k - .8, -31, en=1, d=DUR - k + .8, ent=.6, sal=.6)
    for i, x in enumerate(G['cincel']): suelta(tin((2050, 2050, 1960, 2080, 1990)[i], .5, 1.2), x, -20, pan=.4, ent=.0003, nave=.1)
    F('pavo', G['pavo_final'], -17.5, en=.66, d=.27, pan=-.2, sal=.05)
    # voces: dos
    suelta(pb(est(mono(toma('voz_notoca')[n(.22):])), 100), G['no_se_toca'], -11, bus=voz); suelta(pb(est(mono(toma('voz_uy')[n(1.05):])), 100), G['uy'], -16, bus=voz)
    return fx[:n(DUR)], voz[:n(DUR)]

def aparta(mus, f, v):
    """la música se aparta de los golpes, y todo se aparta de las voces"""
    def suave(x, hz): return signal.sosfiltfilt(signal.butter(1, hz, 'low', fs=SR, output='sos'), x)
    e = 10 * np.log10(O.presencia(f, .06) + 1e-9); mus = mus * db(-3.5 * np.clip(suave(np.clip((e + 28) / 12, 0, 1), 6), 0, 1))[:, None]
    e = 10 * np.log10(O.presencia(v, .10) + 1e-9); hay = np.clip(suave(np.clip((e + 40) / 10, 0, 1), 5), 0, 1)[:, None]; mus = mus * db(-8 * hay); f = f * db(-6 * hay); return mus, f

def main():
    import soundfile as sf
    mus = musica(); f, v = efectos(); t = np.arange(len(mus)) / SR; mus, f = aparta(mus, f, v)
    # silencios de verdad: antes de encajar solo queda el silbido del balón; antes del crac, nada
    a, b = T['sigue'] + .72, T['crac'] - .001; k = np.interp(t, [a - .15, a, b, b + .0008], [1, 0, 0, 1])[:, None]; mus, f = mus * k, f * k
    a, b = T['pam'] - .05, T['pam'] - .0015; k = np.interp(t, [a - .01, a, b, b + .001], [1, 0, 0, 1])[:, None]; mus, f = mus * k, f * k
    mz = S.limita((mus + f + v) * db(.5), -2.6, 5); mz[-n(.03):] *= np.linspace(1, 0, n(.03))[:, None]; assert len(mz) == n(DUR)
    for q, x in (('musica', mus), ('efectos', f), ('voz', v), ('mezcla', mz)): sf.write(os.path.join(A.pistas, q + '.wav'), x.astype(np.float32), SR, subtype='FLOAT')
    fin = A.salida or os.path.join(S.MEDIA, 'sagrada.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', '-metadata', 'title=La última piedra es nuestro balón', fin], input=mz.astype(np.float32).tobytes(), check=True)
    print(fin, os.path.getsize(fin) // 1024, 'KB ·', round(len(mz) / SR, 2), 's ·', round(S.lufs(mz), 1), 'LUFS · pico real', round(O.pico_real(mz), 2), 'dBTP')
if __name__ == '__main__': main()
