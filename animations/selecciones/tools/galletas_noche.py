#!/usr/bin/env python3
"""Pieza tranquila para una escena de noche de «No vendemos galletas»: guitarra sola, cuerdas muy bajas y cuatro notas de celesta.

Es el tema GALLETAS dicho despacio y con huecos, en 3/4 y re mayor. Diez compases: dos de entrada, la pregunta, un compás vacío, la respuesta y un acorde
que se apaga solo. La duración se elige: cambian el pulso y la cola, no las notas.

  python galletas_noche.py --dur 24 --sale /tmp/noche.wav
  desde otro programa (con ana_musica ya importado): pieza(24.) → estéreo a 44,1 kHz; reloj(24.) → segundos de cada momento
"""
import argparse, sys
sys.dont_write_bytecode = True
if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('--dur', type=float, default=24.); ap.add_argument('--sale', default='/tmp/noche.wav'); ap.add_argument('--pistas', default='/tmp/galletas')
    A = ap.parse_args(); sys.argv = [sys.argv[0], '--pistas', A.pistas]       # ana_musica.py lee sus opciones al importarse
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
import sonido as S
from sonido import SR, n, db, momento, pa, paneo
from ana_musica import CAJAS, Parte, caja, frase, mete, pulsa

COMPASES = 10
MELODIA = frase('6 2 A4|8 1 A4|9 3 D5|13 1 D5|14 1 A4|15 3 B4|21 2 E5|23 1 F#5|24 1 D5|25 2 C#5|27 3 D5')
#          compás: bajo y acompañamiento (tiempo en negras, nota); el 6 va vacío
GUITARRA = {0: '0 D3|1 A3|2 E4', 1: '0 G2|1 D4|2 F#4', 2: '0 D3|1 A3|1.5 F#4', 3: '0 B2|1 F#3|2 D4', 4: '0 G2|1 D4', 5: '0 A2|1 E3|2 G3', 7: '0 G2|1 D3|1.5 B3', 8: '0 A2|1.5 G3', 9: '0 D3|.5 A3|1 E4|2 F#4'}
CUERDAS = {3: 'D3 F#3 B3', 4: 'D3 G3 B3', 5: 'E3 A3 D4', 8: 'E3 G3 A3', 9: 'D3 A3 F#4'}
CELESTA = '18 A5|19.5 E6|28.5 A5|30 D6'

def reloj(dur):
    """segundos de lo que se puede usar para cuadrar la imagen"""
    ini = .035 * dur; q = .8 * dur / (COMPASES * 3); t = lambda b: round(ini + b * q, 3)
    return dict(entra=t(0), melodia=t(6), hueco=t(18), respuesta=t(21), acorde=t(27), ultima=t(30), negra=round(q, 4), fin=dur)

def yema(notas, seg, pan=0., semilla=1):
    """guitarra de nailon tocada con la yema: ataque redondo y la cuerda sonando hasta que se apaga sola. notas (t, dur, midi, vel 0..127)"""
    g = np.random.default_rng(semilla); y = np.zeros((n(seg + 1), 2))
    for t, d, k, v in notas:
        f = 440 * 2 ** ((k - 69) / 12); x = pulsa(f, d + .25, .8, float(np.interp(k, [40, 78], [6.5, 3.6])), g.uniform(.2, .3), g); x = pa(x, 900 + 14 * v, 1); x[:n(.006)] *= np.sin(np.linspace(0, np.pi / 2, n(.006))) ** 2
        x *= np.interp(np.arange(len(x)) / SR, [0, d, d + .25], [1, .8, 0]); mete(y, paneo(x / (np.sqrt((x[:n(.3)] ** 2).mean()) + 1e-9) * v / 110, pan), t)
    return caja(y, CAJAS['guitarra'])

def pieza(dur=24., nivel=-23.):
    """nivel: LUFS de su mejor momento"""
    r = reloj(dur); t0, q = r['entra'], r['negra']; g = np.random.default_rng(9); p = Parte(0, dur, nivel, .1, 3.6, .3, 77); de = lambda s: [(float(x.split()[0]), frase(x.split()[0] + ' 1 ' + x.split()[1])[0][2]) for x in s.split('|')]
    freno = lambda b: t0 + q * (b + .012 * max(0, b - 22) ** 2 * (b < 27) + (.3 if b >= 27 else 0))                    # se va parando antes del acorde
    ac = [(freno(c * 3 + b) + g.normal(0, .008), 5.4 - b * q if c == 9 else (3.2 - b) * q, k, 62 if b else 74) for c, s in GUITARRA.items() for b, k in de(s)]
    me = [(freno(b) + g.normal(0, .006), 5.2 if b == 27 else (freno(b + d) - freno(b)) * .98, k, 92 if b not in (8, 14, 23) else 78) for b, d, k in MELODIA]
    p.pon(yema(ac, dur, -.12, 41), 0, -24, .75); p.pon(yema(me, dur, .1, 42), 0, -20, .7)
    for c, s in CUERDAS.items(): a = freno(c * 3); d = 3 * q if c < 9 else 3.4 * q; p.toca('cuerda_lenta', [(a, d, frase('0 1 ' + k)[0][2], 58) for k in s.split()], -33 if c < 9 else -31, .2 if c % 2 else -.2)
    p.toca('celesta', [(freno(b), 1.6, k, 58) for b, k in de(CELESTA)], -31, .35, azar=0)
    with ThreadPoolExecutor(3) as ex: x = p.suena(ex)[:n(dur)]
    u = np.arange(len(x)) / SR; x *= np.interp(u, [0, dur - 2.2, dur - .15, dur], [1, 1, 0, 0])[:, None] ** 1.5
    return S.limita(x * db(nivel - momento(x)), -6, 6)

if __name__ == '__main__': x = pieza(A.dur); sf.write(A.sale, x.astype(np.float32), SR, subtype='FLOAT'); print(reloj(A.dur))
