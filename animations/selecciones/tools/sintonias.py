#!/usr/bin/env python3
"""Sintonías cortas de «Noche de Selecciones», escritas a nota: la del VAR y sus veredictos, los primeros planos, la ola
y la de cada invasor de campo cuando la realización lo pincha al final de un himno (2,4 s, con un rayón de disco delante).

  ~/venv/bin/python sintonias.py      → media/selecciones/sintonias.mp3 y audio/mapa-sintonias.js

Son melodías originales. Mismos instrumentos y ayudas que paises.py.
"""
import json, os
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy import signal
import sonido as S
from sonido import SR, n, tt, est, mete, pa, pb, pbanda
from musica import toca, sala, bombo, palma, crash
from paises import notas, acordes, en, grave, cerrado, COMP, bateria, gente, grito, nz

AQUI = os.path.dirname(os.path.abspath(__file__)); MEDIA = os.path.join(AQUI, '../../../media/selecciones'); MAPA = os.path.join(AQUI, '../audio/mapa-sintonias.js')
CORTE, RAYON = 2.4, .16                                             # lo que dura el plano del invasor · el rayón de disco

def rayon():
    x = tt(.2); f = 500 + 1900 * np.abs(np.sin(2 * np.pi * 7 * x)); S.siembra('rayon')
    y = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR)[:, None] * .35 + pbanda(S.ruido(.2), 900, 5200)
    return y * (np.abs(np.sin(2 * np.pi * 7 * x)) ** .6 * np.minimum(1, (.2 - x) / .03))[:, None]

def pieza(seg, bpm, voces, arm='', comp=None, bat=(), bajo=None, prog_bajo=33, prog_arm=24, g_arm=.3, g_bat=.5, extra=(), eco=.2):
    """voces: [(notación, programa, octava, ganancia, legato)]. arm: acordes; comp: acompañamiento de COMP; bajo: línea propia"""
    u = 60 / bpm; x = np.zeros((n(seg), 2)); total = seg / u + 1; suma = lambda nt, prog, g, **k: x.__iadd__(nz(toca([q for q in nt if q[0] * u < seg], prog, bpm, seg, azar=.005, **k)) * g)
    for i, (txt, prog, o, g, leg) in enumerate(voces): suma([(t, d * leg, k + 12 * o, 108 if t % 1 < .01 else 96) for t, d, k in notas(txt)[0]], prog, g, semilla=i + 3)
    if arm:
        ac, T = acordes(arm); c, B, A = COMP[comp or 'marcha']; lin, blo = [], []
        for k in range(int(np.ceil(T / c))):
            if not bajo: lin += [(k * c + t, d, grave(en(ac, k * c + t)[2]) + q, 104) for t, d, q in B if k * c + t < T - 1.01]
            blo += [(k * c + t, d, p, 90) for t, d in A if k * c + t < T - 1.01 for p in cerrado(*en(ac, k * c + t)[2:], 62)]
        fin = ac[-1]; blo += [(T - 1, .8, p, 104) for p in cerrado(*fin[2:], 62)]                                     # remate
        if not bajo: lin.append((T - 1, .8, grave(fin[2]), 112))
        if lin: suma(lin, prog_bajo, .5)
        suma(blo, prog_arm, g_arm, semilla=9)
    if bajo: suma([(t, d * .85, k, 110) for t, d, k in notas(bajo)[0]], prog_bajo, .62)
    if bat:
        T = acordes(arm)[1] if arm else total; suma([q for q in bateria(bat, 4, T - 1) ] + [(T - 1, .3, 36, 118), (T - 1, .3, 49, 104), (T - 1, .3, 38, 108)], 0, g_bat, bat=True)
    for y, t, g in extra: mete(x, y / (np.abs(y).max() + 1e-9), t * u, g * 3)
    return pb(np.tanh(sala(x, .9, eco) * .7), 45)

def invasor(pulsos, voces, **k):
    """la sintonía cabe justo en el plano: rayón y, detrás, tantos pulsos como tenga"""
    s = CORTE - RAYON; y = np.zeros((n(CORTE + .25), 2)); z = pieza(s + .25, pulsos * 60 / s, voces, **k); z = z / np.abs(z).max(); mete(y, z, RAYON); r = rayon(); mete(y, r / np.abs(r).max(), 0, .8); return y

GAGS = {
    # saxo de cabaré
    'g_flotador': lambda: invasor(6, [('G4:.5 A4:.5 Bb4 B4:.5 C5 Eb5:.5 C5:.5 | A4:.5 C5', 66, 0, 1, .9)], arm='C7:4 F7:1 C7:1', comp='marcha', prog_bajo=32, prog_arm=61, g_arm=.34, bat=('pub',)),
    # telecomedia: bajo a pellizcos
    'g_sofa': lambda: invasor(4, [('-:3 G4:.5 C5:.5', 61, 0, .5, .7), ('-:3 Eb4:.5 E4:.5', 61, 0, .4, .7)], bajo='C2:.5 C3:.25 Bb2:.25 G2:.5 Bb2:.25 C3:.25 C2:.5 Eb3:.25 F3:.25 G3:.5 C3:.5', prog_bajo=36, arm='C7:4', comp='paso', prog_arm=7, g_arm=.2, bat=('pub',)),
    # cancioncilla de guardería
    'g_pato': lambda: invasor(6, [('C5:.5 E5:.5 G5:.5 E5:.5 A5:.5 G5 E5:.5 F5:.5 D5:.5 C5', 74, 0, .7, .8), ('C5:.5 E5:.5 G5:.5 E5:.5 A5:.5 G5 E5:.5 F5:.5 D5:.5 C5', 13, 0, .5, .8)], arm='C:2 F:.5 C:1.5 G:1 C:1', comp='polca', prog_bajo=58, prog_arm=24, bat=('bier',), g_bat=.3),
    # conjunto de los sesenta
    'g_abbey': lambda: invasor(4, [('E4:.5 G4:.25 A4:.25 B4:.5 A4:.25 G4:.25 E4:.5 D4:.5 E4', 27, 0, .9, .95), ('E4:.5 G4:.25 A4:.25 B4:.5 A4:.25 G4:.25 E4:.5 D4:.5 E4', 26, -1, .4, .95)], arm='E:2 A:1 E:1', comp='marcha', prog_bajo=33, prog_arm=16, g_arm=.22, bat=('pub',)),
    # funk de bola de espejos
    'g_oso': lambda: invasor(5, [('-:.5 A4:.25 -:.75 C5:.25 -:.75 A4:.25 -:.75 G4:.5 A4', 62, 0, .5, .6)], bajo='A1:.5 A1:.5 C2:.5 D2:.5 | E2:.5 D2:.25 C2:.25 D2:.5 C2:.5 | A1', prog_bajo=38, arm='Am7:5', comp='samba', prog_arm=7, g_arm=.26, bat=('fiesta4',)),
    # bossa de ascensor
    'g_cesped': lambda: invasor(5, [('G4:1.5 B4:.5 A4 F#4:.5 D4:.5 | E4', 73, 1, .8, .97)], arm='G:2 D:2 Em7:1', comp='samba', prog_bajo=32, prog_arm=24, g_arm=.4, bat=('samba',), g_bat=.22),
    # tablao
    'g_croqueta': lambda: invasor(6, [('E4:.5 F4:.5 G#4:.5 A4:.25 G#4:.25 F4:.5 E4:.5 | F4:.5 D4:.5 E4:2', 24, 0, .9, 1)], arm='E:2 F:1 E:1 F:1 E:1', comp='paso', prog_bajo=32, prog_arm=24, g_arm=.55, bat=('paso',), g_bat=.45, extra=((palma(), 1, .5), (palma(), 1.5, .4), (palma(), 3, .5), (palma(), 3.5, .4), (grito('ole', 1.2, 0), 4.3, .9))),
    # galop de circo
    'g_oca': lambda: invasor(7, [('G5:.5 F#5:.5 G5:.5 E5:.5 C5:.5 E5:.5 G5:.5 E5:.5 | A5:.5 G5:.5 F5:.5 D5:.5 C5', 71, 0, .8, .7), ('G5:.5 F#5:.5 G5:.5 E5:.5 C5:.5 E5:.5 G5:.5 E5:.5 | A5:.5 G5:.5 F5:.5 D5:.5 C5', 72, 0, .35, .7)], arm='C:4 F:1 G:1 C:1', comp='polca', prog_bajo=58, prog_arm=61, g_arm=.3, bat=('bier',)),
    # verbena de paseo marítimo
    'g_parapente': lambda: invasor(6, [('E5:.5 E5:.5 E5:.5 F5:.5 G5 E5:.5 C5:.5 | D5:.5 E5:.5 C5', 21, 0, .7, .85), ('E5:.5 E5:.5 E5:.5 F5:.5 G5 E5:.5 C5:.5 | D5:.5 E5:.5 C5', 56, 0, .5, .8)], arm='C:4 G:1 C:1', comp='polca', prog_bajo=38, prog_arm=62, g_arm=.28, bat=('fiesta4',)),
    # anuncio de móvil
    'g_selfi': lambda: invasor(5, [('A4:.5 C5:.25 E5:.25 D5:.5 C5:.5 | A4:.5 C5:.25 E5:.25 G5:.5 E5:.5 | A5', 80, 0, .5, .7), ('A4:.5 C5:.25 E5:.25 D5:.5 C5:.5 | A4:.5 C5:.25 E5:.25 G5:.5 E5:.5 | A5', 11, 0, .6, .9)], arm='Am:2 F:2 Am:1', comp='polca', prog_bajo=38, prog_arm=81, g_arm=.2, bat=('fiesta4',)),
}

def var_tension():
    """8 s en bucle: cuerda a corcheas, reloj y timbal, sin resolver nunca"""
    bpm, seg = 120, 8; ost = lambda v: [(v * 16 + i * .5, .3, k, 104 if i % 8 == 0 else 84) for i in range(32) for k in ((38, 50) if i // 8 % 2 == 0 else (37, 49) if i // 8 == 1 else (41, 53))]
    L = 3 * seg; x = np.zeros((n(L), 2)); suma = lambda nt, prog, g, **k: x.__iadd__(nz(toca(nt, prog, bpm, L, azar=.003, **k)) * g)
    suma([q for v in range(3) for q in ost(v)], 45, .6); suma([q for v in range(3) for q in ost(v)], 42, .35, semilla=4)
    suma([(v * 16 + t, 3.9, k, 76) for v in range(3) for t, ks in ((0, (62, 65)), (4, (61, 64)), (8, (62, 65)), (12, (65, 68))) for k in ks], 44, .3, expr=[(t, 40 + 80 * ((t % 4) / 4) ** 2) for t in np.arange(0, 48, .25)])
    suma([(v * 16 + i, .1, 76 if i % 2 == 0 else 77, 88) for v in range(3) for i in range(16)], 0, .22, bat=True); suma([(v * 16 + t, .8, 38, 112) for v in range(3) for t in (0, 3.5, 4, 8, 11.5, 12, 15, 15.5)], 47, .45)
    y = pb(np.tanh(sala(x, 1.2, .25) * .6), 40); c = n(.04); z = y[n(seg):n(2 * seg)].copy(); w = np.linspace(0, 1, c)[:, None]; z[:c] = z[:c] * w + y[n(2 * seg):n(2 * seg) + c] * (1 - w); return z
def bien(): return pieza(2.6, 144, [('G4:.333 G4:.333 G4:.334 C5:.5 G4:.5 C5:2.5', 56, 0, .8, .85), ('E4:.333 E4:.333 E4:.334 E4:.5 E4:.5 E4:2.5', 56, 0, .5, .85), ('C3:.333 C3:.333 C3:.334 C3:.5 G2:.5 C3:2.5', 57, 0, .6, .9), ('-:2 C5:2.5', 52, 0, .4, 1), ('C2:.333 C2:.333 C2:.334 C2:.5 G2:.5 C2:1', 47, 0, .5, 1)], extra=((crash(), 2, .3),), eco=.3)
def mal():
    x = pieza(2.7, 120, [('Bb3:.7 A3:.7 Ab3:.7 G3:2.6', 57, 0, 1, .95), ('Db3:.7 C3:.7 B2:.7 Bb2:2.6', 57, 0, .5, .95), ('-:4.4 C2:.5', 58, 0, .8, .9)], eco=.25); t = tt(len(x) / SR)[:len(x)]
    k = np.clip((t - 1.05) / .2, 0, 1)[:, None] * (.5 + .5 * np.sin(2 * np.pi * 5.2 * t))[:, None]; return x * (1 - k * .7) + pa(x, 700) * k * .7      # sordina a mano: gua, gua, gua
def estrella(voz, bajo, tono):
    c = (([(0, 57), (0, 62), (0, 66)]), ([(0, 57), (0, 62), (0, 65)]))[tono]; larga = ' '.join
    return pieza(3.4, 120, [(voz, 56, 0, .7, .95), (voz, 60, -1, .6, .97), ('-:1.5 ' + larga([('F#5' if tono == 0 else 'A4') + ':4']), 52, 0, .5, 1), ('-:1.5 ' + ('D4' if tono == 0 else 'F4') + ':4', 48, 0, .5, 1), (bajo, 47, 0, .6, 1), ('-:1.5 D2:4', 43, 0, .5, 1)], extra=((crash(), 1.5, .35), (bombo(46, .5), 0, .5), (bombo(46, .5), 1.5, .7)), eco=.35)
def ola():
    """9 s: el bombo de la grada acelera y el grito da la vuelta al estadio de izquierda a derecha, tres veces"""
    L = 9; x = np.zeros((n(L + 2), 2)); t, p = 0., .62
    while t < L - .6: mete(x, bombo(58, .4), t, 1); mete(x, bombo(58, .4), t + p * .5, .8); [mete(x, palma(), t + p + j * .03, .35) for j in range(3)]; t += 2 * p; p = max(.33, p * .9)
    for i, a in enumerate((.2, 3.2, 6.1)):
        S.siembra('ola' + str(i)); y = gente(3.2, [(0, 1.7, 'u', 120, 260, .5, .7), (.7, 1.7, 'o', 170, 380, .35, 1.1), (1.3, 1.5, 'e', 220, 460, -.1, 1)], 26, 31 + i); q = np.linspace(-1, 1, len(y))[:, None]; m = y.mean(1, keepdims=True); m = m / np.abs(m).max()
        mete(x, np.concatenate([m * np.cos((q + 1) * np.pi / 4), m * np.sin((q + 1) * np.pi / 4)], 1), a, 2.4)
    return pb(np.tanh(sala(x[:n(L)], 1.4, .3) * .8), 40)

# nombre: (función, volumen de su momento más fuerte en LUFS, eco, cuánto baja la música mientras suena, en bucle)
SINT = {
    'var_tension': (var_tension, -17, 0, 0, True), 'var_bien': (bien, -12, .15, .7, False), 'var_mal': (mal, -13, .1, .7, False), 'ola': (ola, -13, .1, .45, False),
    'estrella1': (lambda: estrella('A4:.5 D5:.5 F#5:.5 A5:4', 'D2:.5 D2:.5 A2:.5 D2:2', 0), -12, .15, .85, False), 'estrella2': (lambda: estrella('D4:.5 A4:.5 D5:.5 F5 E5:3', 'D2:.5 D2:.5 D2:.5 D2:2', 1), -12, .15, .85, False),
    **{k: (f, -12.5, .06, .9, False) for k, f in GAGS.items()},
}
def haz(k):
    S.siembra(k); f, vol, *_, en_bucle = SINT[k]; x = est(f())
    if not en_bucle: x = S.bordes(x, .001, .22)
    return k, S.limita(x * S.db(vol - S.momento(np.concatenate([x, x]) if en_bucle else x)), -2)

def main():
    with ProcessPoolExecutor(4) as ex: H = dict(ex.map(haz, SINT))
    y = [np.zeros((n(S.MARCA), 2)), np.full((44, 2), .7), np.zeros((n(.2), 2))]; pos = sum(map(len, y)); M = {}
    for k, (_, vol, eco, baja, en_bucle) in SINT.items():
        x = H[k]; c = n(.07) if en_bucle else 0; tr = np.concatenate([x[-c:], x, x[:c]]) if c else x; h = np.zeros((n(S.HUECO), 2))
        M[k] = dict(tira='sintonias', ini=round((pos + c) / SR, 5), dur=round(len(x) / SR, 5), bus='directo', eco=eco, baja=baja); y += [tr, h]; pos += len(tr) + len(h); print(f"{k:14s} {len(x) / SR:5.2f} s  {S.momento(x):6.1f} LUFS  {20 * np.log10(np.abs(x).max()):5.1f} dB")
    S.codifica(np.concatenate(y), os.path.join(MEDIA, 'sintonias.mp3'), ['-b:a', '112k'])
    open(MAPA, 'w').write('// Índice de sintonías. Lo escribe tools/sintonias.py: no lo edites a mano. baja: cuánto se agacha la música mientras suena.\nexport const SINTONIAS = {\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in M.items()) + ',\n};\n')
if __name__ == '__main__': main()
