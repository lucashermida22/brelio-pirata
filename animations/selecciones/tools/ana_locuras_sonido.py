#!/usr/bin/env python3
"""Efectos de las locuras de Ana (ana/locuras.js): 82 s en el reloj u, para sonar encima de media/selecciones/ana.mp3.

  python ana_locuras_sonido.py [salida.mp3]

Todo es síntesis con numpy; no hay ninguna toma grabada. Los tiempos son los de TL en ana/locuras.js.
Va por debajo del narrador: cada efecto se nivela por su cuenta y lo que coincide con la voz se queda en los graves.
"""
import os, subprocess, sys
sys.dont_write_bytecode = True
import numpy as np
import sonido as S
from sonido import SR, n, tt, pa, pb, pbanda, db, paneo, reverb

DUR = 82.0
R = np.random.default_rng(1035)
ruido = lambda seg: R.standard_normal(n(seg))
def env(t, *pts): a, b = zip(*pts); return np.interp(t, a, b)
def fase(f): return 2 * np.pi * np.cumsum(f) / SR
def normal(x, d): return x * db(d) / (np.abs(x).max() + 1e-9)
def modos(seg, fs, taus, gs): t = tt(seg); return sum(g * np.sin(2 * np.pi * f * t + i) * np.exp(-t / k) for i, (f, k, g) in enumerate(zip(fs, taus, gs)))

def piedra(seg, f0, f1):
    """piedra enorme que gira: rozamiento a tirones, con el tirón cada vez más lento"""
    t = tt(seg); ph = fase(np.linspace(f0, f1, len(t)) * (1 + .12 * np.interp(t, np.arange(0, seg + .1, .07), R.standard_normal(len(np.arange(0, seg + .1, .07))))))
    tiron = (1 - (ph / (2 * np.pi)) % 1) ** 3; x = pa(ruido(seg), 420) * tiron * 3 + pbanda(ruido(seg), 60, 190) * 1.6 + .5 * np.sin(ph * 2) * tiron
    return x * env(t, (0, 0), (.18, 1), (seg * .7, .8), (seg, 0))
def pisoton(peso=1.):
    t = tt(1.1); f = 30 + 55 * np.exp(-t / .045); x = np.sin(fase(f)) * np.exp(-t / .26) + pa(ruido(1.1), 300) * np.exp(-t / .09) * 1.1 + pbanda(ruido(1.1), 500, 2600) * np.exp(-t / .16) * .10
    return x * peso * env(t, (0, 0), (.003, 1), (1.1, 1))
def clac(f=1., r=R):
    """pata de silla de plástico contra el suelo: hueca, corta y un poco ridícula"""
    fs = np.array([310, 540, 905, 1480, 2350]) * f * r.uniform(.96, 1.04, 5); t = tt(.16)
    return modos(.16, fs, [.030, .022, .016, .010, .006], [1, .8, .6, .4, .25]) + pb(ruido(.16), 1800) * np.exp(-t / .004) * .25
def cepo():
    t = tt(1.5); golpe = modos(1.5, [412, 987, 1622, 2710, 3904, 5230], [.10, .22, .16, .12, .07, .05], [1, .7, .6, .45, .3, .2]) + pb(ruido(1.5), 900) * np.exp(-t / .006); x = golpe.copy()
    for i, a in enumerate((.10, .15, .19, .22)): k = n(a); x[k:] += .35 * np.roll(golpe, 0)[:-k] * (.8 ** i)           # trinquete
    cadena = np.zeros(len(t))
    for a in R.uniform(.25, .75, 16): k = n(a); g = modos(.09, R.uniform(2600, 6200, 3), [.02, .014, .01], [1, .7, .5]); cadena[k:k + len(g)] += g * R.uniform(.05, .2)
    return x + cadena
def micro():
    z = tt(.80); zum = sum(np.sin(2 * np.pi * f * z) * g for f, g in ((100, 1), (200, .5), (300, .28), (400, .12))) * (1 + .12 * np.sin(2 * np.pi * 2.5 * z)) + pbanda(ruido(.80), 300, 1400) * .25
    t = tt(1.4); din = modos(1.4, [2093, 4190, 5617], [.38, .20, .10], [1, .28, .14]); return normal(zum * env(z, (0, 0), (.03, 1), (.74, 1), (.78, 0)), -23), normal(din * env(t, (0, 0), (.001, 1), (1.4, 1)), -15)
def gnomo():
    """aparece el conde: descorche y muelle"""
    t = tt(.5); f = 260 * (1 + .5 * np.exp(-t / .03)) + 60 * np.sin(2 * np.pi * 11 * t) * np.exp(-t / .15); return (np.sin(fase(f)) + .3 * np.sin(2 * fase(f))) * np.exp(-t / .12) * env(t, (0, 0), (.002, 1), (.5, 1))

def pista():
    y = np.zeros((n(DUR), 2)); pon = lambda x, t, d, p=0., rev=0., seg=1.6: S.mete(y, reverb(paneo(normal(x, d), p), seg, rev) if rev else paneo(normal(x, d), p), t)
    # coloso: sale, y en 11,45 gira la cabeza hacia nosotros
    pon(piedra(1.0, 26, 20), 10.70, -17, -.15, .35, 2.6); pon(piedra(1.05, 21, 9), 11.45, -14, -.1, .35, 2.6); pon(pisoton(), 12.45, -17, 0, .3, 2.6)
    # castillo: tiembla, se levanta y echa a andar (una zancada cada .46 s desde 15,14)
    t = tt(.7); pon((pa(ruido(.7), 160) * 2 + pbanda(ruido(.7), 200, 900) * .3 * (R.random(len(t)) > .6)) * env(t, (0, 0), (.1, 1), (.5, .9), (.7, 0)), 14.62, -15, 0, .2)
    for i in range(3): pon(pisoton(), 15.14 + .46 * (i + 1), -9 + i * .4, (-.3, .3)[i % 2], .22, 2.)
    for a in R.uniform(15.2, 16.35, 26): pon(clac(R.uniform(1.6, 3.)), a, R.uniform(-38, -29), R.uniform(-.6, .6))     # cascotes
    pon(gnomo(), 27.42, -19, .15, .1); zum, din = micro(); S.mete(y, paneo(zum, .1), 28.80); S.mete(y, paneo(din, .1), 29.56)
    pon(cepo(), 46.95, -11, .1, .14, .8)
    # estampida: treinta sillas, cuatro patas cada una; crece hasta 61,4 y se va antes de «Todo… para llegar a ella»
    for _ in range(30):
        f, p, v = R.uniform(.8, 1.25), R.uniform(-.8, .8), R.uniform(2.4, 3.1); a = 59.8 + R.uniform(0, .4)
        while a < 63.3:
            g = np.interp(a, (59.8, 61.2, 62.2, 63.3), (-38, -24, -25, -46))
            for k in (0, .045, .13, .175): pon(clac(f * R.uniform(.95, 1.05)), a + k + R.uniform(0, .008), g + R.uniform(-4, 1), p)
            a += 1 / v
    # jota: dos saltos por compás, a tiempo con la rondalla
    paso = 11.05 / 28
    for i in range(1, 22):
        a = 71.318 + i * paso
        for _ in range(9): pon(clac(R.uniform(.85, 1.2)), a + abs(R.normal(0, .010)), -21 + R.uniform(-5, 0) + (1.5 if i % 2 == 0 else 0), R.uniform(-.8, .8))
    pon(piedra(1.4, 24, 14), 77.24, -16, -.05, .2); pon(pisoton(), 78.6, -13, -.05, .2)
    y = pb(y, 28) * db(4); y[-n(.4):] *= np.linspace(1, 0, n(.4))[:, None]; return S.limita(y, -3)

if __name__ == '__main__':
    fin = sys.argv[1] if len(sys.argv) > 1 else os.path.join(S.MEDIA, 'ana-locuras.mp3'); y = pista()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '128k', fin], input=y.astype(np.float32).tobytes(), check=True)
    print(fin, os.path.getsize(fin) // 1024, 'KB, pico %.1f dB' % (20 * np.log10(np.abs(y).max())))
