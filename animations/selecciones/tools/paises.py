#!/usr/bin/env python3
"""La música de cada selección de «Noche de Selecciones», escrita a nota y tocada con FluidSynth.

  entrada-xx.mp3  tema propio (melodía original, a la manera del país), 6,667 s en bucle, 144 por minuto
  salida-xx.mp3   el mismo tema con segunda parte, banda entera y grada, 13,333 s en bucle (España usa victoria.mp3)
  himno-xx.mp3    arranque del himno nacional en 10 s, tocado por una charanga desafinada y cantado por la grada, peor

  ~/venv/bin/python paises.py              # todo
  ~/venv/bin/python paises.py es br --solo himno

Himnos: solo se usa la melodía, de dominio público; armonía, arreglo y grabación son nuestros. ES FR DE EN IT NL HR MX JP PL
salen del paquete anthem-scores (npm, MIT); BR y NO, de tablaturas públicas, con el ritmo de memoria; SC es «Scotland the
Brave», tradicional. AR PT UY CO MA no son su himno: son piezas solemnes inventadas (ver audio/README.md).
"""
import argparse, os, subprocess
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy import signal
import sonido as S
from sonido import SR, n, tt, est, mete, pa, pb, pbanda
from musica import toca, sala, m, NOTA, bombo, palma, plato, crash

SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../media/selecciones')
FRASE, HOLGURA = 20 / 3, .1

# ---------- notación ----------
def notas(txt, desde=0.):
    """'E5:1.5 -:.5 | C5' → [(tiempo, dur, midi)] y longitud. Sin duración vale 1; las barras son para leer"""
    t, r = desde, []
    for w in txt.replace('|', ' ').split():
        k, _, d = w.partition(':'); d = float(d or 1)
        if k != '-': r.append((t, d, m(k)))
        t += d
    return r, t - desde
CUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), '5': (0, 7)}
def raiz(a):
    b = NOTA[a[0]]; i = 1
    while i < len(a) and a[i] in '#b': b += 1 if a[i] == '#' else -1; i += 1
    return b % 12, CUAL[a[i:]]
def acordes(txt):
    t, r = 0., []
    for w in txt.replace('|', ' ').split(): a, _, d = w.partition(':'); d = float(d); r.append((t, d, *raiz(a))); t += d
    return r, t
def en(ac, t):
    for a in ac:
        if a[0] - 1e-6 <= t < a[0] + a[1] - 1e-6: return a
    return ac[-1]
def grave(pc, lo=31): return lo + (pc - lo) % 12
def cerrado(pc, tipo, centro=60): return [centro - 6 + (pc + i - centro + 6) % 12 for i in tipo]

# ---------- acompañamientos: (compás, bajo [(t, dur, grado)], acordes [(t, dur)]) ----------
COMP = {
    'marcha': (4, [(0, .8, 0), (2, .8, 7)], [(1, .35), (3, .35)]),
    'polca': (4, [(0, .45, 0), (1, .45, 7), (2, .45, 0), (3, .45, 7)], [(.5, .28), (1.5, .28), (2.5, .28), (3.5, .28)]),
    'paso': (4, [(0, .6, 0), (1, .3, 7), (2, .6, 0), (3, .3, 7)], [(.5, .2), (.75, .2), (1, .4), (2.5, .2), (2.75, .2), (3, .4)]),
    'tango': (4, [(0, .5, 0), (1, .4, 0), (2, .5, 7), (3, .4, 7), (3.5, .3, 0)], [(0, .3), (1, .22), (2, .3), (3, .22), (3.5, .2)]),
    'samba': (4, [(0, .6, 0), (.75, .2, 7), (1, .8, 7), (2, .6, 0), (2.75, .2, 7), (3, .8, 7)], [(0, .2), (.75, .2), (1.25, .2), (1.75, .2), (2.5, .2), (2.75, .2), (3.25, .2), (3.75, .2)]),
    'candombe': (4, [(0, .7, 0), (.75, .7, 7), (1.5, .5, 12), (3, .8, 7)], [(.75, .3), (1.5, .3), (2.5, .3), (3.25, .3)]),
    'cumbia': (4, [(0, .8, 0), (1, .45, 7), (1.5, .4, 12), (2, .8, 0), (3, .45, 7), (3.5, .4, 12)], [(.5, .3), (1.5, .3), (2.5, .3), (3.5, .3)]),
    'vals': (3, [(0, .8, 0)], [(1, .4), (2, .4)]),
    'seis': (6, [(0, 1.6, 0), (3, 1.6, 7)], [(2, .7), (3, .7), (5, .7)]),
    'dron': (4, [(0, 4, 0), (0, 4, 7)], []), 'dron6': (6, [(0, 2, 0), (3, 1, 0), (5, .8, 7)], []),
    'epico': (4, [(0, 1.8, 0), (2, 1.8, 0)], [(0, 1.8), (2, 1.8)]),
}
# ---------- percusión: nota GM → pasos de un compás ----------
BAT = {
    'paso': {85: 'x.xxx.x.x.xxx.x.', 39: '..o...o...o...oo', 36: 'x.......x.......', 38: 'x..ox.x.x..ox.xx'},
    'murga': {36: 'x...x...x..xx...', 46: '..o...o...o...o.', 38: '..............oo', 49: 'o...............'},
    'samba': {36: '....x.......x..o', 86: 'x.......x.......', 82: 'xoxxxoxxxoxxxoxx', 75: 'x.x.xx.x.x.xx.x.', 67: 'x.x...x.x....x..', 68: '....xx....x.x...', 78: '..x...x...x...x.', 79: 'o...o..o..o.o..o', 38: 'o.ox.oo.o.ox.oox'},
    'musette': {42: '..o.o.', 36: 'x.....', 37: '..o.o.'},
    'corri': {81: 'x...x...x...x...', 80: '..oo..oo..oo..oo', 36: 'x...x...x...x...', 39: '..o...o...o...o.'},
    'pub': {36: 'x...x...x...x...', 38: '..x...x...x...xo', 54: '..o...o...o...o.'},
    'bier': {36: 'x...x...x...x...', 38: '..x...x...x...x.', 49: 'o...............', 42: '..o...o...o...o.'},
    'taran': {54: 'xoxxoxxoxxox', 36: 'x.....x.....', 39: '....x.....x.'},
    'kolo': {36: 'x...x...x...x...', 54: '..x...x...x...x.', 37: 'o.oo..o.o.oo..o.'},
    'candombe': {62: '.xxx.xxx.xxx.xxx', 63: 'x..x...xx..x..x.', 64: 'x.....x...x.x...', 75: 'x..x..x...x.x...', 36: 'x.....x.........'},
    'son': {36: 'x.....x.....', 37: '..o.o...o.o.', 70: 'x.ox.ox.ox.o'},
    'taiko': {41: 'x..x..x.x.x.x.x.', 36: 'x.....x...x.....', 43: '..oo..oo..oo..oo', 76: '....x.......x...', 47: '..............xx'},
    'chaabi': {85: 'x.xx.xx.xx.x', 36: 'x.....x...o.', 60: '..x.x.o.x.x.', 61: 'x.....x.....', 54: 'o.oo.oo.oo.o'},
    'cumbia': {74: 'x...x...x...x...', 73: '..oo..oo..oo..oo', 36: 'x...x...x...x...', 64: '..x...xx..x...xx', 56: 'x...x...x...x...', 70: '..o...o...o...o.'},
    'gaitas': {38: 'x.oxo.x.xoxoxoxx', 36: 'x.......x...x...', 45: '....x.......x.x.'},
    'vikingo': {36: 'x.....x.x.......', 41: 'x...x...x.x.x...', 43: '..o...o.......oo', 49: 'o...............'},
    'oberek': {36: 'x.....', 38: '..x.xo', 42: 'o.o.o.', 39: '....x.'},
    'fiesta4': {36: 'x...x...x...x...', 39: '....x.......x...', 46: '..x...x...x...x.', 42: 'o.o.o.o.o.o.o.o.', 38: '....o.......o.oo'},
    'fiesta6': {36: 'x.....x.....', 39: '......x.....', 46: '....x.....x.', 42: 'o.o.o.o.o.o.'}, 'fiesta3': {36: 'x.....', 46: '..o.o.', 39: '..o.o.'},
    'charanga4': {36: 'x...x...x...x...', 49: 'o.......o.......', 38: 'x.xxx.x.x.xxx.xx', 46: '....o.......o...'}, 'charanga3': {36: 'x.....', 38: 'x.xxxx', 46: '..o.o.', 49: 'o.....'},
}
def bateria(tablas, comp, total, u0=0.):
    r = []; c = 0
    while u0 + c * comp < total - 1e-6:
        for tb in tablas:
            for k, p in BAT[tb].items():
                if k == 49 and c % 2: continue
                for i, q in enumerate(p):
                    t = u0 + (c + i / len(p)) * comp
                    if q != '.' and t < total - 1e-6: r.append((t, .2, k, 106 if q == 'x' else 66))
        c += 1
    return r

# ---------- gente ----------
VOC = dict(a=((760, 1), (1250, .7), (2600, .3)), e=((480, 1), (1850, .6), (2600, .35)), i=((310, 1), (2250, .5), (3000, .3)), o=((520, 1), (920, .75), (2600, .22)), u=((340, 1), (800, .5), (2500, .15)))
def gente(seg, sil, cuantas=16, semilla=1):
    """sil: [(segundo, dur, vocal, f grave, f aguda, subida, ganancia)]. Muchas gargantas en crudo y una sola pasada de formantes por vocal"""
    r = np.random.default_rng(semilla); N = n(seg); C = {}
    for t, d, v, a, b, su, g in sil:
        y = C.setdefault(v, np.zeros((N + n(1), 2)))
        for _ in range(cuantas):
            l = d * r.uniform(.75, 1.05); x = tt(l); f = np.exp(r.uniform(np.log(a), np.log(b))) * (1 + su * x / l + .012 * np.sin(2 * np.pi * r.uniform(4, 7) * x + r.uniform(0, 6)))
            s = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * x / l) ** .7; mete(y, S.paneo(s, r.uniform(-1, 1)), max(0, t + abs(r.normal(0, .05))), g * r.uniform(.3, 1) ** 2)
    return sum((pbanda(y, f * .82, f * 1.2) * g for v, y in C.items() for f, g in VOC[v]), np.zeros((N + n(1), 2)))[:N]
def canta(seg, nt, u, sil='oa', mal=.035, cuantas=9, semilla=2, tarde=.05):
    """la grada: octava grave, unos pocos arriba, cada cual en su tono y con retraso"""
    r = np.random.default_rng(semilla); L = []
    for i, (t, d, k) in enumerate(nt):
        f = 440 * 2 ** ((k - 81) / 12)
        while f > 330: f /= 2
        d = max(.13, d * u * .96); v = sil[i % len(sil)]; t0 = t * u + tarde * r.uniform(.4, 1.6)
        L += [(t0, d, v, f * (1 - mal), f * (1 + mal), 0, 1), (t0 + .02, d, v, 2 * f * (1 - mal), 2 * f * (1 + mal), 0, .3)]
    return gente(seg, L, cuantas, semilla)
def solista(seg, nt, u, semilla=5):
    """el que se sabe la letra y no el tono: llega tarde, resbala y se queda corto en los agudos"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg) + n(1), 2)); ant = None; tecla = np.median([k for *_, k in nt])
    for i, (t, d, k) in enumerate(nt):
        d = max(.16, d * u * .98); x = tt(d); c = r.normal(-.1, .28) - max(0, k - tecla - 3) * .22; f1 = 440 * 2 ** ((k - 12 + c - 69) / 12); f0 = ant or f1 * .84
        while f1 > 400: f1 /= 2
        f = f1 + (f0 - f1) * np.exp(-x / .045); f = f * (1 + .022 * np.sin(2 * np.pi * 5.6 * x) * np.minimum(1, x / .25)); ant = f1
        s = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, x / .03) * np.minimum(1, (d - x) / .04); o = sum(pbanda(s, a * .86, a * 1.16) * g for a, g in VOC['ao'[i % 2] if d > .3 else 'e'])
        mete(y, est(o), t * u + .07, 1)
    return y[:n(seg)]
def grito(que, seg, t, semilla=9):
    S.rng = np.random.default_rng(semilla); y = np.zeros((n(seg) + n(3), 2)); G = lambda *a, c=22: mete(y, gente(3, a, c, semilla), t)
    if que == 'ole': G((0, .2, 'o', 150, 260, .1, 1), (.17, .42, 'e', 170, 330, -.15, 1.1))
    elif que == 'hey': G((0, .24, 'e', 160, 320, .1, 1.1))
    elif que == 'hu': G((0, .3, 'u', 90, 150, -.1, 1.6))
    elif que == 'hup': G((0, .16, 'u', 170, 300, .2, 1.5))
    elif que == 'oi': G((0, .14, 'o', 140, 240, .1, 1), (.1, .16, 'i', 150, 260, .1, 1))
    elif que == 'ay':                                             # grito de mariachi: solista en falsete que se rompe
        for i, (a, d, f) in enumerate(((0, .2, 620), (.24, .2, 700), (.48, .8, 830))):
            x = tt(d); f = f * (1 + .05 * np.sin(2 * np.pi * 7 * x)) * (1 - .32 * (x / d) ** 3); s = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * np.minimum(1, x / d)) ** .5; mete(y, est(sum(pbanda(s, p * .8, p * 1.2) * g for p, g in ((900, 1), (1700, .8), (2800, .4)))), t + a, .9)
    elif que == 'yuyu':                                           # albórbolas
        for j in range(4):
            d = 1.15; x = tt(d); f = (930 + 60 * j) * (1 + .13 * signal.square(2 * np.pi * (11.5 + j * .4) * x) + .02 * S.rng.standard_normal()); s = signal.sawtooth(2 * np.pi * np.cumsum(pa(f, 90)) / SR) * np.sin(np.pi * x / d) ** .4; mete(y, S.paneo(pbanda(s, 850, 3800), j / 1.5 - 1), t + j * .06, .5)
    elif que == 'yo':                                             # «yoooo… ¡pon!»
        G((0, .9, 'o', 150, 210, .35, 1), c=6); mete(y, pbanda(S.ruido(.2), 500, 1400) * np.exp(-tt(.2) / .02)[:, None], t + .84, 3)
    return y[:n(seg)]

# ---------- temas ----------
# u: pulso (4 = negra a 144; 6 = corchea de un 6/8 a 144; 3 = negra de un vals a 216). voz: [(programa, octavas, ganancia, desafinación)]
P = {
 'es': dict(u=4, comp='paso', bat='paso', voz=[(56, 0, 1, 0), (56, 0, .6, 7)], terc=('A', 'm'), arm=24, bajo=32, grito=('ole', 14.9),
    A='E5 E5:.5 F5:.5 E5:.5 D5:.5 C5 | D5 D5:.5 E5:.5 D5:.5 C5:.5 B4 | C5 C5:.5 D5:.5 C5:.5 B4:.5 A4 | G#4:.5 A4:.5 B4:.5 C5:.5 B4 -', a='Am:4 G:4 F:4 E:4',
    C='A4:.5 B4:.5 C5:.5 D5:.5 E5:1.5 F5:.5 | E5:.5 D5:.5 C5:.5 D5:.5 E5:2 | F5:.5 E5:.5 D5:.5 E5:.5 F5 A5 | G#5 E5 A5 -', c='Am:4 Am:4 Dm:4 E:2 Am:2'),
 'ar': dict(u=4, comp='tango', bat='murga', voz=[(23, 0, 1, 0), (40, 0, .7, 0), (23, -1, .5, 4)], arm=0, bajo=32, grito=('hey', 15),
    A='A4:.5 A4:.5 Bb4:.5 A4:.5 D5 -:.5 A4:.5 | C5:.5 Bb4:.5 A4:.5 G4:.5 A4:2 | Bb4:.5 Bb4:.5 C5:.5 Bb4:.5 E5 -:.5 C#5:.5 | D5:.5 C#5:.5 D5:.5 E5:.5 F5:.5 E5:.5 D5', a='Dm:4 Gm:2 A7:2 Gm:2 A7:2 Dm:4',
    C='F5:1.5 E5:.5 D5:.5 C5:.5 Bb4 | E5:1.5 D5:.5 C#5:.5 B4:.5 A4 | D5:.5 E5:.5 F5:.5 G5:.5 A5 G5:.5 F5:.5 | E5:.5 D5:.5 C#5:.5 E5:.5 A4 D5', c='Gm:4 A7:4 Dm:4 A7:3 Dm:1'),
 'br': dict(u=4, comp='samba', bat='samba', voz=[(61, 0, 1, 0), (56, 0, .5, 5), (73, 1, .35, 0)], arm=25, armo=72, bajo=33, silbato=(12, 'x.xx.x.x'),
    A='B4:.75 D5:.75 B4:.5 G4:.75 A4:.75 B4:.5 | G#4:.75 B4:.75 D5:.5 E5:2 | C5:.75 E5:.75 C5:.5 A4:.75 B4:.75 C5:.5 | A4:.75 B4:.75 A4:.5 F#4 D4', a='G:4 E7:4 Am:4 D7:4',
    C='G5:.75 F#5:.75 E5:.5 D5:.75 B4:.75 D5:.5 | E5:.75 D5:.75 C5:.5 B4:2 | C5:.75 D5:.75 E5:.5 D5:.75 C5:.75 A4:.5 | G4 B4:.5 D5:.5 G5 -', c='G:4 E7:4 Am:2 D7:2 G:4'),
 'fr': dict(u=3, comp='vals', bat='musette', voz=[(21, 0, 1, 9), (21, 0, .9, -9), (21, 1, .3, 0)], arm=24, bajo=32,
    A='B4 E5 G5 | F#5 E5 D#5 | E5:2 B4 | G4:3 | A4 C5 E5 | D5 C5 B4 | A#4 B4 C5 | B4:2 -', a='Em:12 Am:6 B7:6',
    C='E5 G5 B5 | A5 G5 F#5 | G5:2 E5 | C5:3 | D5 F#5 A5 | G5 F#5 E5 | D#5 E5 F#5 | E5:2 -', c='Em:6 C:6 D7:3 Em:3 B7:3 Em:3'),
 'pt': dict(u=4, comp='polca', bat='corri', voz=[(25, 0, 1, 6), (25, 1, .5, -6), (21, 0, .5, 0)], arm=24, bajo=32, grito=('hey', 15),
    A='E5:.5 D#5:.25 E5:.25 C5:.5 A4:.5 B4:.5 C5:.5 D5:.5 C5:.5 | B4:.5 A4:.25 B4:.25 G#4:.5 E4:.5 G#4:.5 A4:.5 B4 | D5:.5 C#5:.25 D5:.25 F5:.5 D5:.5 C5:.5 B4:.5 A4 | G#4:.5 B4:.5 E5:.5 D5:.5 C5:.5 B4:.5 A4', a='Am:4 E7:4 Dm:4 E7:3 Am:1',
    C='A5 G5:.5 F5:.5 E5 C5 | D5 C5:.5 B4:.5 C5 A4 | F5:.5 E5:.5 D5:.5 F5:.5 E5:.5 D5:.5 C5:.5 E5:.5 | D5:.5 C5:.5 B4:.5 G#4:.5 A4 -', c='Am:4 E7:2 Am:2 Dm:2 Am:2 E7:2 Am:2'),
 'en': dict(u=4, comp='marcha', bat='pub', voz=[(3, 0, 1, 0), (3, 1, .6, 0), (56, 0, .6, 0)], arm=3, bajo=58, grito=('oi', 15),
    A='G4 E4:.5 G4:.5 C5 C5 | B4:.5 C5:.5 D5:.5 B4:.5 G4:2 | A4 F4:.5 A4:.5 D5 D5 | C5:.5 D5:.5 E5:.5 C5:.5 D5 G4', a='C:4 G7:4 F:2 Dm:2 C:2 G7:2',
    C='E5 E5:.5 D5:.5 C5 G4 | A4 C5:.5 A4:.5 G4:2 | F4:.5 G4:.5 A4:.5 B4:.5 C5 D5 | E5:.5 C5:.5 D5:.5 B4:.5 C5 -', c='C:4 F:2 C:2 F:2 G7:2 C:1 G7:1 C:2'),
 'de': dict(u=4, comp='polca', bat='bier', voz=[(71, 0, 1, 0), (21, 0, .8, 5), (56, 0, .4, 0)], arm=61, bajo=58, grito=('hey', 15),
    A='C5:.5 A4:.5 C5:.5 A4:.5 F4 F4 | G4:.5 A4:.5 Bb4:.5 G4:.5 E4 C4 | D5:.5 Bb4:.5 D5:.5 Bb4:.5 G4 G4 | C5:.5 Bb4:.5 A4:.5 G4:.5 F4 C5', a='F:4 C7:4 Bb:2 C7:2 C7:2 F:2',
    C='F5 A5 F5 C5 | E5 G5 E5 C5 | Bb5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 Bb4:.5 | A4:.5 C5:.5 F5:.5 A5:.5 F5 -', c='F:4 C7:4 C7:4 F:4'),
 'it': dict(u=6, comp='seis', bat='taran', voz=[(25, 0, 1, 5), (25, 1, .55, -5), (21, 0, .5, 0)], trem=1, arm=24, bajo=32, grito=('hey', 45),
    A='E5:2 E5 F5 E5 D5 | C5:2 C5 D5 C5 B4 | A4:2 C5 B4:2 A4 | G#4:3 E4:3 | D5:2 D5 E5 D5 C5 | B4:2 B4 C5 B4 A4 | G#4 A4 B4 C5 B4 G#4 | A4:3 -:3', a='Am:18 E7:6 Dm:6 E7:12 Am:6',
    C='C#5:2 E5 A5:2 E5 | F#5:2 E5 D5:3 | B4:2 D5 G#5:2 D5 | E5:2 D5 C#5:3 | C#5:2 E5 A5:2 G5 | F#5 G#5 A5 F#5:3 | E5 F#5 E5 D5 C#5 B4 | A4:3 A5:2 -', c='A:6 D:6 E7:6 A:6 A7:6 D:6 E7:6 A:6'),
 'nl': dict(u=4, comp='polca', bat='pub', gabber=1, voz=[(82, 1, .7, 0), (20, 0, 1, 6), (19, 0, .4, 0), (56, 0, .4, 0)], arm=20, bajo=58, grito=('hup', 15),
    A='D5 B4:.5 D5:.5 G5 D5 | E5:.5 F#5:.5 G5:.5 E5:.5 D5:2 | C5 A4:.5 C5:.5 F#5 E5 | D5:.5 C5:.5 B4:.5 A4:.5 G4 -', a='G:4 C:2 G:2 D7:6 G:2',
    C='B4:.5 B4:.5 C5:.5 C#5:.5 D5 D5 | E5:.5 E5:.5 F5:.5 F#5:.5 G5:2 | A5 G5:.5 F#5:.5 E5 D5 | C5:.5 A4:.5 F#4:.5 A4:.5 G4 G5', c='G:4 C:4 D7:6 G:2'),
 'hr': dict(u=4, comp='polca', bat='kolo', voz=[(25, 0, 1, 5), (25, 1, .7, -5), (40, 0, .3, 0)], trem=1, terc=('D', ''), arm=24, bajo=32, grito=('hey', 15),
    A='F#5:.5 G5:.5 F#5:.5 E5:.5 D5 A4 | B4:.5 C#5:.5 D5:.5 B4:.5 A4:2 | E5:.5 F#5:.5 E5:.5 D5:.5 C#5 A4 | D5:.5 E5:.5 F#5:.5 E5:.5 D5 -', a='D:4 G:2 D:2 A7:4 D:1 A7:1 D:2',
    C='A5 F#5:.5 A5:.5 G5 E5 | F#5 D5:.5 F#5:.5 E5:2 | G5:.5 F#5:.5 E5:.5 G5:.5 F#5:.5 E5:.5 D5:.5 F#5:.5 | E5:.5 D5:.5 C#5:.5 E5:.5 D5 -', c='D:2 A7:2 D:2 A7:2 G:2 D:2 A7:2 D:2'),
 'uy': dict(u=4, comp='candombe', bat='candombe', perc=1.5, voz=[(56, 0, .8, 0), (66, 0, .8, 0)], arm=24, bajo=33, grito=('hey', 15),
    A='A4:.75 C5:.75 E5 D5:.5 C5 | D5:.75 B4:.75 G4:1.5 - | F4:.75 A4:.75 C5 B4:.5 A4 | G#4:.75 B4:.75 E5:1.5 -', a='Am:4 G:4 F:4 E7:4',
    C='E5:.75 E5:.75 F5:.5 E5 C5 | D5:.75 D5:.75 E5:.5 D5 B4 | C5:.75 D5:.75 E5:.5 F5:.75 E5:.75 D5:.5 | C5:.75 B4:.75 G#4:.5 A4 -', c='Am:4 G:4 F:2 Dm:2 E7:2 Am:2'),
 'mx': dict(u=6, comp='seis', bat='son', voz=[(56, 0, 1, 0), (56, 0, .5, 8), (40, 1, .3, 0)], terc=('D', ''), arm=24, bajo=32, grito=('ay', 42),
    A='F#5 F#5 F#5 G5:2 F#5 | E5 E5 E5 F#5:2 E5 | D5:2 E5 F#5:2 D5 | A4:6 | G5 G5 G5 A5:2 G5 | F#5 F#5 F#5 G5:2 F#5 | E5:2 D5 C#5:2 E5 | D5:3 -:3', a='D:6 A7:6 D:6 A7:12 D:6 A7:6 D:6',
    C='A5:2 F#5 D5:2 F#5 | B5:2 G5 D5:3 | A5:2 G5 E5:2 G5 | F#5:3 A5:3 | D5:2 D5 E5 F#5 G5 | A5:2 B5 A5:3 | G5 F#5 E5 D5 C#5 E5 | D5:3 D5:2 -', c='D:6 G:6 A7:6 D:18 A7:6 D:6'),
 'jp': dict(u=4, comp='dron', bat='taiko', perc=1.7, voz=[(106, 0, 1, 0), (107, 1, .8, 0), (77, 0, .6, 0)], arm=107, bajo=106, grito=('yo', 13),
    A='E5 F5:.5 E5:.5 C5 B4 | A4:.5 B4:.5 C5:.5 B4:.5 A4:2 | E5:.5 E5:.5 F5:.5 A5:.5 F5:.5 E5:.5 C5 | B4:.5 C5:.5 B4:.5 F4:.5 E4 -', a='A5:12 E5:4',
    C='A5 F5:.5 A5:.5 B5 A5 | F5:.5 E5:.5 C5:.5 E5:.5 F5:2 | E5:.5 C5:.5 B4:.5 C5:.5 E5 F5:.5 E5:.5 | C5:.5 B4:.5 A4 A4 -', c='A5:4 F:4 A5:8'),
 'ma': dict(u=6, comp='dron6', bat='chaabi', perc=1.5, voz=[(111, 0, 1, 0), (111, 0, .8, 14), (104, 0, .5, 0)], arm=104, bajo=32, grito=('yuyu', 40),
    A='D5 Eb5 F#5 G5:2 F#5 | Eb5 F#5 Eb5 D5:3 | A5 G5 F#5 G5 F#5 Eb5 | F#5:2 Eb5 D5:3 | A4 Bb4 C5 D5:2 C5 | Bb4 C5 D5 Eb5:3 | F#5 Eb5 D5 C5 Bb4 C5 | D5:3 -:3', a='D5:48',
    C='A5:3 Bb5:2 A5 | G5 A5 G5 F#5:3 | G5:2 F#5 Eb5:2 F#5 | D5:6 | C5 D5 Eb5 F#5 G5 A5 | Bb5:2 A5 G5:2 F#5 | Eb5 F#5 Eb5 D5 C5 Eb5 | D5:3 D5:2 -', c='D5:48'),
 'co': dict(u=4, comp='cumbia', bat='cumbia', perc=1.25, voz=[(21, 0, 1, 7), (71, 0, .8, 0), (73, 1, .3, 0)], arm=24, bajo=33, grito=('hey', 15),
    A='E5:.5 E5:.5 D5:.5 E5:.5 C5 A4 | B4:.5 C5:.5 D5:.5 B4:.5 C5 A4 | E5:.5 E5:.5 D5:.5 E5:.5 F5 D5 | C5:.5 B4:.5 A4:.5 B4:.5 A4 -', a='Am:4 G:2 Am:4 Dm:2 E7:2 Am:2',
    C='A5 G5:.5 E5 D5:.5 E5 | G5 E5:.5 D5 C5:.5 D5 | E5:.5 G5:.5 E5:.5 D5:.5 C5:.5 D5:.5 E5 | D5:.5 C5:.5 B4:.5 G#4:.5 A4 -', c='Am:4 G:4 C:4 E7:2 Am:2'),
 'sc': dict(u=4, comp='dron', bat='gaitas', perc=1.1, voz=[(109, 0, 1, 0), (109, 0, .9, 11), (109, 0, .7, -8)], arm=109, bajo=109, grito=('hey', 15),
    A='A4:.75 A4:.25 E5 C#5:.5 E5:.5 A5 | G5:.25 E5:.75 D5:.5 B4:.5 G4 B4:.5 D5:.5 | A4:.75 A4:.25 E5 C#5:.5 E5:.5 A5 | E5:.25 F#5:.75 E5:.5 C#5:.5 A4 A4', a='A5:16',
    C='E5:.5 A5:.5 A5:.25 G5:.75 E5:.5 F#5:.5 G5 | E5:.5 D5:.5 B4:.25 D5:.75 G4 B4 | C#5:.5 E5:.5 A5:.5 E5:.5 F#5:.5 G5:.5 A5 | G5:.25 E5:.75 D5:.5 B4:.5 A4 -', c='A5:16'),
 'no': dict(u=4, comp='epico', bat='vikingo', perc=1.6, voz=[(110, 0, 1, 0), (110, 0, .7, 8), (60, -1, .6, 0)], arm=60, bajo=58, grito=('hu', 15),
    A='D5:.5 F#5:.5 A5:.5 F#5:.5 G#5:.5 A5:.5 F#5 | E5:.5 F#5:.5 G#5:.5 E5:.5 F#5 D5 | D5:.5 F#5:.5 A5:.5 F#5:.5 G#5:.5 A5:.5 B5 | A5:.5 G#5:.5 F#5:.5 E5:.5 D5 -', a='D5:4 E5:2 D5:6 E5:2 D5:2',
    C='A4 D5 E5 F#5 | G5 F#5:.5 E5:.5 F#5:2 | B4 E5 F#5 G5 | F#5:.5 E5:.5 C#5:.5 E5:.5 D5 -', c='D:4 G:2 D:2 Em:4 A7:2 D:2'),
 'pl': dict(u=3, comp='vals', bat='oberek', voz=[(40, 0, 1, 0), (71, 0, .8, 0), (21, 0, .4, 5)], arm=21, bajo=32, grito=('hey', 23),
    A='D5 G5:.5 F#5:.5 E5:.5 D5:.5 | C#5 D5 B4 | D5 G5:.5 F#5:.5 E5:.5 D5:.5 | E5:2 A4 | C5 E5:.5 D5:.5 C5:.5 B4:.5 | A4 C5 F#5 | E5:.5 D5:.5 C5:.5 B4:.5 A4:.5 F#4:.5 | G4:2 -', a='G:9 Am:6 D7:6 G:3',
    C='B5 G5:.5 B5:.5 A5:.5 G5:.5 | F#5 A5 D5 | A5 F#5:.5 A5:.5 G5:.5 F#5:.5 | G5 B5 D5 | E5 G5:.5 F#5:.5 E5:.5 D5:.5 | C5 E5 A5 | G5:.5 F#5:.5 E5:.5 D5:.5 C5:.5 A4:.5 | G4 G5 -', c='G:3 D7:6 G:3 C:3 Am:3 D7:3 G:3'),
}
ESCALA = {'': (0, 2, 4, 5, 7, 9, 11), 'm': (0, 2, 3, 5, 7, 8, 10)}
def tercera(k, tono):
    e = sorted((NOTA[tono[0][0]] + i) % 12 for i in ESCALA[tono[1]]); j = [x for x in range(k - 5, k) if x % 12 in e]; return j[-2] if len(j) > 1 else k - 3

def nz(x):
    e = np.sqrt((x ** 2).mean(1)); a = e > e.max() * .02; return x / (np.sqrt((x[a] ** 2).mean()) + 1e-9) if a.any() else x

def tema(cod, salida):
    """dos vueltas y pico; se queda con la segunda, que ya lleva la cola de la anterior"""
    p = P[cod]; u = {4: 60 / 144, 6: 60 / 432, 3: 60 / 216}[p['u']]; bpm = 60 / u; L = {4: 16, 6: 48, 3: 24}[p['u']]
    partes = [('A', 'a')] + ([('C', 'c')] if salida else []); mel, ac, t0 = [], [], 0.
    for x, y in partes:
        nt, l = notas(p[x], t0); ch, la = acordes(p[y]); assert abs(l - L) < 1e-6 and abs(la - L) < 1e-6, (cod, x, l, la); mel += nt; ac += [(t0 + a, d, r, q) for a, d, r, q in ch]; t0 += L
    T = t0; V = 3; seg = 2 * T * u + 3 * HOLGURA; comp, bj, arp = COMP[p['comp']]; mel3 = [(t + T * v, d, k) for v in range(V) for t, d, k in mel]; pistas = {}
    def pon(nombre, nt, prog, g, banco='ms', **k): pistas[nombre] = (nt, prog, g, banco, k)
    corto = .82 if p['u'] != 6 else .9
    for i, (prog, o, g, dz) in enumerate(p['voz']):
        nt = [(t, d * corto, k + 12 * o, 104 if (t % comp) < .01 else 94) for t, d, k in mel3]
        if p.get('trem') and prog == 25:                          # mandolina o tamburica: trémolo en las largas
            x = .25 if p['u'] == 4 else .5; nt = [(t + j * x, x * .9, k, v - (0 if j == 0 else 14)) for t, d, k, v in nt for j in range(max(1, int(round(d / corto / x))) if d / corto > x * 2.5 else 1)]
        pon(f'v{i}', nt, prog, .62 * g, desafina=dz, azar=.006 * p['u'] / 4, semilla=i + 3)
    if p.get('terc'): pon('terc', [(t, d * corto, tercera(k, p['terc']), 92) for t, d, k in mel3], p['voz'][0][0], .4, semilla=8, azar=.006)
    bajo, arm = [], []; c = 0
    while c * comp < 2 * T + 2:
        for t, d, q in bj:
            a = en(ac, (c * comp + t) % T); r = grave(a[2]); r += (6 if q == 7 and 6 in a[3] else q) if not (q == 7 and c % 2 and p['comp'] == 'vals') else 0
            bajo.append((c * comp + t, d, r if p['comp'] != 'vals' or c % 2 == 0 else r + (7 if r < 40 else -5), 104))
        for t, d in arp:
            a = en(ac, (c * comp + t) % T); arm += [(c * comp + t, d, k, 88) for k in cerrado(a[2], a[3], p.get('armo', 62))]
        c += 1
    if cod == 'sc': bajo = [(t, d, 45 + (12 if q else 0), 90) for t in np.arange(0, 2 * T + 4, 4) for d, q in ((4.02, 0), (4.02, 1))]
    if cod == 'jp': arm = [(t + j * .06, 1.5, k, 84) for t in np.arange(0, 2 * T + 2, 4) for j, k in enumerate((57, 59, 60, 64, 65, 69))]
    pon('bajo', bajo, p['bajo'], .5 if cod != 'sc' else .3, azar=.004)
    if arm: pon('arm', arm, p['arm'], .3, azar=.006)
    if salida:
        if p['comp'] not in ('dron', 'dron6'): pon('metal', [(c * comp + t, .3, k, 104) for c in range(int((2 * T + 2) // comp) + 1) for t in ((0, 1.5, 3) if p['u'] == 4 else (0, 3) if p['u'] == 6 else (0,)) if (c // 2) % 2 for k in cerrado(*en(ac, (c * comp + t) % T)[2:], 67)], 61, .3, azar=.005)
        pon('trompas', [(t, d * .9, k - 12, 100) for t, d, k in mel3], 57, .28, azar=.01, desafina=-6); pon('banda', [(t, d * .85, k, 100) for t, d, k in mel3], 61, .34, azar=.01, desafina=5)
        pon('sub', [(t, d * .9, k if k > 33 else k + 12, 100) for t, d, k, _ in bajo], 38, .3)
    tab = [p['bat']] + ([f"fiesta{p['u']}"] if salida else []); bats = bateria([p['bat']], comp, 2 * T + 1); fuera = []
    pon('bat', bats, 0, .5 * p.get('perc', 1), bat=True, azar=.003)
    if salida: pon('fiesta', bateria([tab[1]], comp, 2 * T + 1), 0, .5, bat=True, azar=.002)
    x = np.zeros((n(seg), 2)); perc = np.zeros_like(x)
    for k, (nt, prog, g, banco, kw) in pistas.items():
        y = nz(toca([q for q in nt if q[0] * u < seg], prog, bpm, seg, banco, **kw)) * g; (perc if k in ('bat', 'fiesta') else x)[:] += y
    def coloca(y, g, cada=T):                                      # lo que no es midi, repetido en cada vuelta
        for v in range(-1, V):
            z = y if v * T * u >= 0 else y[n(-v * T * u):]; mete(x_g, z, max(0, v * T * u), g)
    x_g = np.zeros((n(seg) + n(6), 2)); base = np.sqrt((x ** 2).mean())
    if p.get('grito'):
        q, t = p['grito']
        for h in range(len(partes)): gr = grito(q, T * u + 2.5, (t + h * L) * u, 9 + h); coloca(gr / (np.abs(gr).max() + 1e-9), base * 3.2)
    if p.get('silbato'):
        t, pat = p['silbato']; y = np.zeros((n(T * u + 1), 2))
        for h in range(len(partes)): [mete(y, S.pito(.13), (t + h * L + i * .5) * u, .6) for i, q in enumerate(pat) if q == 'x']
        coloca(y / np.abs(y).max(), base * 1.1)
    if p.get('gabber'):
        K = np.tanh(bombo(52, .3) * 5) * np.exp(-tt(.3) / .12)[:, None]; y = np.zeros((n(T * u + 1), 2)); [mete(y, K, i * u, 1) for i in range(int(T))]; coloca(y, base * (1.3 if salida else .9))
    if salida:
        co = canta(T * u + 1, mel, u, 'oa', .03, 9, 21); coloca(co / (np.sqrt((co ** 2).mean()) + 1e-9), base * .42)
        K, X = bombo(48), crash(); y = np.zeros((n(T * u + 2), 2)); [mete(y, K, i * comp * (.25 if p['u'] == 4 else .5 if p['u'] == 6 else 1) * u, 1) for i in range(int(round(T / comp)) * (4 if p['u'] == 4 else 2 if p['u'] == 6 else 1))]; mete(y, X, 0, .5); mete(y, X, L * u, .35); coloca(y, base * 1.1)
    mix = sala(x + x_g[:n(seg)], 1.0, .2) + sala(perc, .7, .12, 5); mix = pb(np.tanh(mix / (np.sqrt((mix ** 2).mean()) * 5)) * 5, 45)
    a = T * u - HOLGURA; y = S.cierra(mix[n(a):n(a) + n(T * u + 2 * HOLGURA)].copy(), HOLGURA, HOLGURA + T * u, .045); f = n(HOLGURA + T * u); y[f:] = y[n(HOLGURA):][:len(y) - f]; return y

# ---------- himnos ----------
# (pulsaciones por minuto, anacrusa, tónica, melodía); el compás es de 4 salvo «tres»
H = {
 'es': (96, 0, 'C', 'C5 G4 E5 C5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 | C5 D5 E5:1.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 G5:2'),
 'fr': (108, 1.25, 'Bb', 'F4:.25 F4:.75 F4:.25 | Bb4 Bb4 C5 C5 | F5:1.5 D5:.5 Bb4:.75 Bb4:.25 D5:.75 Bb4:.25 | G4 Eb5:2 C5:.75 A4:.25 | Bb4:4'),
 'en': (108, 0, 'G', 'G4 G4 A4 | F#4:1.5 G4:.5 A4 | B4 B4 C5 | B4:1.5 A4:.5 G4 | A4 G4 F#4 | G4:3', 3),
 'de': (108, 2, 'Eb', 'Eb4:1.5 F4:.5 | G4 F4 Ab4 G4 | F4:.5 D4:.5 Eb4 C5 Bb4 | Ab4 G4 F4 G4:.5 Eb4:.5 | Bb4:4'),
 'it': (144, 2.25, 'Eb', 'G4:.25 G4 G4:.75 F4:.25 | Ab4 G4:.75 Bb4:.25 Bb4 Bb4:.75 A4:.25 | C5 Bb4:.75 Bb4:.25 Bb4 C5:.75 D5:.25 | Eb5 G4:.75 Ab4:.25 C5 Bb4:.75 G4:.25 | Ab4 F4:.75 F4:.25 F4 F4:.75 E4:.25 | G4 F4:.75 Ab4:.25 Ab4 Ab4:.75 G4:.25 | Bb4 Ab4:.75'),
 'nl': (150, 1, 'G', 'D4 | G4 G4 A4:.5 B4:.5 C5:.5 A4:.5 | B4 A4:.5 B4:.5 C5 B4 | A4:.5 G4:.5 A4 G4 D4 | G4 G4 A4:.5 B4:.5 C5:.5 A4:.5 | B4 A4:.5 B4:.5 C5 B4 | A4:.5 G4:.5 A4 G4:2'),
 'hr': (96, 0, 'Bb', 'D5 D5 D5:1.5 C5:.5 | C5:.5 Bb4:.5 Bb4 F4:2 | Eb4:.5 D4:.5 Eb4:.5 F4:.5 G4:2 | F4:.5 Eb4:.5 D4:.5 Eb4:.5 F4:2'),
 'mx': (150, 1, 'Eb', 'Eb4:.75 G4:.25 | Bb4 Bb4:.75 Bb4:.25 Bb4 Bb4:.333 C5:.334 D5:.333 | Eb5:2 Bb4 G4:.75 G4:.25 | F4 G4:.75 G4:.25 Ab4 Bb4:.75 Bb4:.25 | G4 Eb4:2 Eb5:.75 Eb5:.25 | D5 C#5:.75 C#5:.25 C5 B4:.75 B4:.25 | Bb4 Eb5:3'),
 'jp': (96, 0, 'G', 'D4 C4 D4 E4 | G4 E4 D4:2 | E4 G4 A4 G4:.5 A4:.5 | D5 B4 A4 G4'),
 'pl': (144, 0, 'F', 'A4:.75 Bb4:.25 C5 C5 | C5:.75 A4:.25 D5:.5 C5:.5 Bb4:.5 A4:.5 | G4:.75 G4:.25 C5:1.5 Bb4:.5 | Bb4 A4:2 | A4:.75 Bb4:.25 C5 C5 | C5:.75 A4:.25 D5:.5 C5:.5 Bb4:.5 A4:.5 | G4:.75 G4:.25 C5:1.5 E4:.5 | G4 F4:2', 3),
 'br': (147, .5, 'F', 'C4:.5 | F4:1.5 E4:.5 F4:1.5 G4:.5 | A4:1.5 G4:.5 A4:1.5 Bb4:.5 | B4:1.5 C5:.5 F5:1.5 C4:.5 | F4:1.5 E4:.5 F4:1.5 G4:.5 | A4:1.5 G4:.5 A4:1.5 Bb4:.5 | A4:1.5 F#4:.5 G4:2'),
 'no': (96, 0, 'Bb', 'F5:1.5 Eb5:.5 D5 C5 | C5:1.5 D5:.5 Bb4:2 | Eb5:1.5 F5:.5 G5 F5 | Eb5 D5:3'),
 'sc': (144, 0, 'G', 'G4:1.5 A4:.5 B4:.75 G4:.25 B4:.75 D5:.25 | G5:1.5 G5:.5 G5:.75 F#5:.25 E5:.75 D5:.25 | E5:.75 C5:.25 E5:.75 G5:.25 D5:.75 B4:.25 G4 | A4 A4 D5:.75 C5:.25 B4:.75 A4:.25 | G4:1.5 A4:.5 B4:.75 G4:.25 B4:.75 D5:.25 | G5:1.5 G5:.5 G5:2'),
 # inventados
 'ar': (108, 1, 'C', 'G4:.75 G4:.25 | C5:1.5 E5:.5 D5 C5 | G5:1.5 F5:.5 E5:2 | D5:.75 D5:.25 E5 F5 D5 | E5:1.5 G5:.5 C5:2'),
 'pt': (108, 1, 'C', 'G4:.75 G4:.25 | E5:2 C5 G4 | A4:1.5 B4:.5 C5:2 | D5:.75 E5:.25 F5 E5 D5 | G5:1.5 B4:.5 C5:2'),
 'uy': (108, 1, 'Bb', 'F4 | D5 D5:.5 Eb5:.5 F5 D5 | C5 Bb4 A4 C5 | Eb5 Eb5:.5 D5:.5 C5 A4 | Bb4 D5 Bb4:2'),
 'co': (108, 1, 'Eb', 'Bb4:.75 Bb4:.25 | Eb5:1.5 D5:.5 C5 Bb4 | Ab4:1.5 C5:.5 Bb4:2 | G4:.75 Ab4:.25 Bb4 C5 D5 | F5 D5 Eb5:2'),
 'ma': (108, 1, 'Bb', 'F4:.75 F4:.25 | Bb4 Bb4 C5:.75 D5:.25 Eb5 | D5:1.5 C5:.5 Bb4 F4 | G4:.75 A4:.25 Bb4 C5:.75 Bb4:.25 A4 | C5 F5 Bb4:2'),
}
def armoniza(nt, ini, fin, ton, paso):
    """acorde por tramo que menos choca con la melodía (Viterbi sobre I ii II7 IV V7 vi)"""
    K = [(0, ''), (2, 'm'), (2, '7'), (5, ''), (7, '7'), (9, 'm')]; pri = [0, .55, .6, .2, .12, .55]; cam = lambda a, b: 0 if a == b else .12 + (.5 if (a, b) in ((4, 1), (4, 3), (2, 0)) else 0)
    tr = np.arange(ini, fin - 1e-6, paso); C = []
    for t in tr:
        f = []
        for (r, q), pr in zip(K, pri):
            pcs = {(ton + r + i) % 12 for i in CUAL[q]}; c = pr * paso * .5
            for a, d, k in nt:
                l = min(a + d, t + paso) - max(a, t)
                if l > 0 and k % 12 not in pcs: c += l * (1.6 if abs(a - t) < .01 else 1)
            f.append(c)
        C.append(f)
    C[-1] = [c + (0 if i in (0, 4) else 3) for i, c in enumerate(C[-1])]; C[0] = [c + (0 if i in (0, 4) else 1.5) for i, c in enumerate(C[0])]
    D = [C[0]]; B = []
    for f in C[1:]:
        z = [min((D[-1][a] + cam(a, b), a) for a in range(6)) for b in range(6)]; D.append([z[b][0] + f[b] for b in range(6)]); B.append([q[1] for q in z])
    j = int(np.argmin(D[-1])); R = [j]
    for b in B[::-1]: j = b[j]; R.append(j)
    return [(t, paso, (ton + K[j][0]) % 12, CUAL[K[j][1]]) for t, j in zip(tr, R[::-1])]

def himno(cod):
    """charanga de fiesta mayor: dos trompetas que no se han afinado juntas, saxo, clarinete, bombo con platillo y la grada"""
    bpm, ana, ton, txt, *r = H[cod]; comp = r[0] if r else 4; u = 60 / bpm; seg = 11.2; nt, L = notas(txt); r = np.random.default_rng(sum(map(ord, cod))); ton = NOTA[ton[0]] - (ton[1:] == 'b')
    fin = min(L, 10 / u); ac = armoniza(nt, ana, L, ton, comp if comp == 3 else 2); lento = bpm < 120 and comp == 4
    bajo, arm = [], []
    for t, d, pc, q in ac:
        g = grave(pc, 34); x = cerrado(pc, q, 61)
        if comp == 3: bajo.append((t, .8, g, 112)); arm += [(t + j, .35, k, 92) for j in (1, 2) for k in x]
        elif lento: bajo += [(t, .5, g, 112), (t + 1, .5, g + 7 if g < 41 else g - 5, 106)]; arm += [(t + j, .28, k, 92) for j in (.5, 1.5) for k in x]
        else: bajo.append((t, .8, g if t % 4 < 2 or len(ac) < 3 else (g + 7 if g < 41 else g - 5), 112)); arm += [(t + 1, .4, k, 94) for k in x]
    bajo = [q for q in bajo if q[0] < fin - .3]; arm = [q for q in arm if q[0] < fin - .3]; mel = [q for q in nt if q[0] < fin - .1]; gallo = int(r.integers(len(mel) // 3, len(mel) - 2))
    met = lambda o, v, corto=.88, falla=False: [(t, max(.1, d * corto), k + o + (1 if falla and i == gallo else 0), v + (10 if (t - ana) % 2 < .01 else 0)) for i, (t, d, k) in enumerate(mel)]
    Q = [(met(0, 104), 56, 'ms', 17, .02, .62), (met(0, 100, .8, True), 56, 'fl', -24, .045, .5), (met(-12, 100), 66, 'ms', 21, .04, .42), (met(12 if max(k for *_, k in mel) < 77 else 0, 88), 71, 'ms', -14, .03, .3), (met(-12, 104), 57, 'fl', -19, .035, .42),
         (bajo, 58, 'ms', -12, .015, .62), (arm, 61, 'ms', 13, .02, .25), (arm, 57, 'fl', -16, .03, .16)]
    bt = bateria([f'charanga{comp}'], comp, fin - .3, ana % comp if ana else 0); bt += [(i * .125, .1, 38, 50 + 50 * i * .125 / max(ana, .5)) for i in range(int(ana / .125))] + [(ana, 2, 49, 116), (ana, 2, 57, 100)]
    x = np.zeros((n(seg), 2))
    for a, pr, b, dz, az, g in Q: x += nz(toca([q for q in a], pr, bpm, seg, b, azar=az, desafina=dz, semilla=int(r.integers(99)))) * g
    p = nz(toca(bt, 0, bpm, seg, 'ms', bat=True, azar=.02, semilla=4)) * .62; base = np.sqrt((x ** 2).mean()); K = bombo(55, .4); [mete(p, K, (ana + i * (2 if not lento and comp == 4 else comp if comp == 3 else 1)) * u, base * 1.2) for i in range(int((fin - ana) / (2 if not lento and comp == 4 else comp if comp == 3 else 1)))]
    N1 = lambda y: y / (np.sqrt((y ** 2).mean()) + 1e-9)
    co = N1(canta(seg, mel, u, 'oaoe', .045, 15, 31, .07)); so = N1(solista(seg, mel, u, 40 + len(mel)))
    mix = sala(x, 1.3, .24) + sala(p[:n(seg)], 1.1, .2, 5) + sala(co, 1.6, .3, 8) * base * .85 + sala(so, 1.0, .16, 9) * base * .5
    mix = pb(np.tanh(mix / (np.sqrt((mix ** 2).mean()) * 4.6)) * 4.6, 45); return mix * np.minimum(1, (seg - tt(seg)) / .35)[:, None]

def haz(a):
    que, cod = a; x = himno(cod) if que == 'himno' else tema(cod, que == 'salida'); x = np.asarray(x).mean(1, keepdims=True).repeat(2, 1)
    x = S.nivela(x, -14, -2.0); r = os.path.join(SAL, f'{que}-{cod}.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', r], input=x[:, 0].astype(np.float32).tobytes(), check=True)
    return f'{que}-{cod}: {len(x) / SR:.4f} s · {S.lufs(x):.1f} LUFS · {os.path.getsize(r) / 1024:.0f} KB'

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('paises', nargs='*'); ap.add_argument('--solo', choices=('entrada', 'himno', 'salida')); a = ap.parse_args()
    T = [(q, c) for c in (a.paises or P) for q in ('entrada', 'himno', 'salida') if (not a.solo or q == a.solo) and (q, c) != ('salida', 'es')]
    with ProcessPoolExecutor() as ex:
        for l in ex.map(haz, T): print(l, flush=True)
