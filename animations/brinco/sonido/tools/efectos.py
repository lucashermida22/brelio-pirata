#!/usr/bin/env python3
"""Los efectos y las voces de Brinco → ../assets/*.mp3 (uno por toma, mono salvo ambientes).

  python3 efectos.py [--tomas /mnt/project-files/brinco/sonido/tomas]

Casi todo es síntesis (numpy). Solo parten de una toma de ElevenLabs el cencerro, el desgarro, las galletas, el crujido del muelle, el balido, la ballena,
el prado y las quejas (voz de catálogo «Candela», no imita a nadie). Las tomas crudas no van al repositorio.
Todas quedan al mismo nivel (−20 LUFS en su mejor momento): cuánto suena cada una se decide en index.js.
"""
import argparse, json, os, subprocess, sys
sys.dont_write_bytecode = True
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(AQUI, '../../../selecciones/tools'))
import numpy as np, soundfile as sf
from scipy import signal
import sonido as S
from sonido import SR, n, est, mono, pa, pb, pbanda, db, momento, limita, bordes
ap = argparse.ArgumentParser(); ap.add_argument('--tomas', default='/mnt/project-files/brinco/sonido/tomas'); A = ap.parse_args(); S.CRUDO = A.tomas; SAL = os.path.join(AQUI, '../assets'); D = {}
r = np.random.default_rng(5); T = lambda s: np.arange(n(s)) / SR; ruido = lambda s: r.standard_normal(n(s)); barre = lambda f: 2 * np.pi * np.cumsum(f) / SR
def suma(*p, dura=None):
    """[(audio, segundo, ganancia)]"""
    y = np.zeros(n(dura or max(t + len(x) / SR for x, t, _ in p)))
    for x, t, g in p: i = n(t); x = mono(est(x)) if x.ndim == 1 else mono(x); x = x[:len(y) - i]; y[i:i + len(x)] += x * g
    return y
def env(s, sube, baja): t = T(s); return np.minimum(1, t / sube) * np.exp(-t / baja) * np.clip((s - t) / .02, 0, 1)
def saca(nombre, x, kb=96, bucle=None, nivel=-20):
    x = est(x) if x.ndim == 1 else x; x = limita(x * db(nivel - momento(x)), -1.5); m = len(x[0]) == 1 or np.allclose(x[:, 0], x[:, 1]); q = {}
    if bucle: k = n(.15); x = np.concatenate([x[-k:], x, x[:k]]); q = {'bucle': [.15, round(.15 + bucle, 4)]}
    sf.write('/tmp/e.wav', x[:, 0] if m else x, SR, subtype='PCM_24'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/e.wav', '-c:a', 'libmp3lame', '-b:a', f'{kb if m else 128}k', '-map_metadata', '-1', f'{SAL}/{nombre}.mp3'], check=True); D[nombre] = dict(dura=round(len(x) / SR, 3), **q)
def vuelta(x, s, c=.6):
    """bucle: el final se funde con lo que va antes del principio"""
    return S.bucle(est(x), s, c)

# ---------- lana ----------
for i in range(4):      # la pezuña forrada: un golpe blando, el roce de la fibra y un punto de casco
    f = 92 * 2 ** (i * .07 - .1); s = .2; t = T(s); g = np.sin(barre(f * (1 + .7 * np.exp(-t / .018)))) * env(s, .002, .042); fib = pbanda(ruido(s), 900, 4200) * env(s, .012, .035) * (.6 + .4 * np.sin(2 * np.pi * (61 + 9 * i) * t)); casco = pbanda(ruido(.03), 1100 + 180 * i, 2300 + 180 * i) * env(.03, .001, .006)
    saca(f'pisa-{i + 1}', suma((g, 0, 1), (fib, .003, .22), (casco, 0, .5)))
s = .7; t = T(s); saca('cae-lana', suma((np.sin(barre(46 + 75 * np.exp(-t / .05))) * env(s, .003, .13), 0, 1), (pa(ruido(.35), 700) * env(.35, .004, .07), 0, 1.6), (pbanda(ruido(.4), 1500, 6000) * env(.4, .03, .09), .02, .25)))
for i in range(3):      # coger una madeja: el hilo que se enrolla de golpe
    s = .26; t = T(s); f = np.linspace(700, 2600 + 300 * i, len(t)); z = signal.lfilter(*signal.butter(2, [900, 5200], 'bandpass', fs=SR), ruido(s)) * (.5 + .5 * signal.square(barre(f / 22))) * env(s, .05, .12); saca(f'madeja-{i + 1}', suma((z, 0, .8), (np.sin(barre(240 + 500 * t / s)) * env(s, .003, .05), 0, .7)))
# la nota de la madeja: una lengüeta de kalimba en sol4 (392 Hz); index.js la sube o la baja al acorde que suene
s = 1.6; t = T(s); f = 391.995; saca('nota', suma((sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d) for k, a, d in ((1, 1, .5), (2, .22, .3), (5.42, .16, .07), (8.9, .07, .03))) * np.clip((s - t) / .2, 0, 1), 0, 1), (pbanda(ruido(.02), 1500, 5000) * env(.02, .001, .004), 0, .4)))
for i in range(3):      # agujas de punto
    s = .09; t = T(s); f = 2350 * 2 ** (i * .12); saca(f'aguja-{i + 1}', suma((sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d) for k, a, d in ((1, 1, .012), (2.76, .5, .007), (.41, .5, .01))), 0, 1), (pb(ruido(.01), 3000) * env(.01, .0005, .002), 0, .6)))

# ---------- muelles ----------
s = 1.2; t = T(s); y = np.zeros(len(t))      # tensión: bucle que index.js acelera con ve.muelle
for k, f in enumerate((118, 236, 351, 590, 944, 1534)): y += np.sin(2 * np.pi * np.round(f * s) / s * t + k) * (1 + .5 * np.sin(2 * np.pi * np.round((5 + k * 3) * s) / s * t + k)) / (k + 1.5)
tic = np.zeros(len(t))
for k in range(14): i = int(k * len(t) / 14); c = np.sin(2 * np.pi * (1700 + 90 * (k % 3)) * T(.03)) * env(.03, .0005, .005); tic[i:i + len(c)] += c[:len(tic) - i]
saca('muelle-tensa', y * .35 + tic * .9, bucle=s)
def boing(f0, s, sube, temb, prof):
    """cuerda de acero que se suelta: el tono sube, tiembla y se va parando"""
    t = T(s); w = f0 * (1 + sube * (1 - np.exp(-t / .06))) * (1 + prof * np.exp(-t / (s * .3)) * np.sin(barre(temb * (1 + .9 * t / s)))); fase = barre(w); return sum(a * np.sin(k * fase + 1.3 * np.exp(-t / .2) * np.sin(2.01 * k * fase)) * np.exp(-t * (1.2 + k * .8) / (s * .42)) for k, a in ((1, 1), (2, .55), (3, .4), (5, .22), (8, .1))) * np.clip((s - t) / .08, 0, 1) * np.minimum(1, t / .002)
for i, (f, s, temb) in enumerate(((150, 1.0, 15), (132, 1.15, 13.5), (168, .95, 16.5))): saca(f'muelle-suelta-{i + 1}', suma((boing(f, s, .55, temb, .22), 0, 1), (boing(f * 2.98, s * .5, .3, temb, .1), 0, .22), (pbanda(ruido(.09), 500, 5000) * env(.09, .001, .015), 0, .9)))
saca('muelle-rebota', suma((boing(205, .45, -.2, 21, .16), 0, 1)))
x = mono(S.leer('muelle')); saca('muelle-cruje', bordes(x[n(.4):n(2.6)], .05, .2))
s = .9; t = T(s); saca('sale-volando', pbanda(ruido(s), 350, 2600, 1) * np.interp(t, [0, .12, .4, s], [0, 1, .35, 0]) + pbanda(ruido(s), 2500, 7000, 1) * np.interp(t, [0, .08, .25, s], [0, .4, .1, 0]))

# ---------- cencerro y campanas ----------
x = mono(S.leer('cencerro')); i = np.argmax(np.abs(x) > .25 * np.abs(x).max()); x = x[max(0, i - n(.002)):]; s = 5.; t = T(s); L = signal.resample(x, int(len(x) * 1.9))[:n(s)]; L = np.pad(L, (0, n(s) - len(L)))      # el mismo, once semitonos más abajo: uno de treinta metros
gor = sum(a * np.sin(2 * np.pi * f * t + 1.5 * np.sin(2 * np.pi * b * t)) * np.exp(-t / d) for f, a, d, b in ((61.7, 1, 1.5, .9), (98, .8, 1.3, 1.3), (146.8, .5, 1., 1.7), (233, .3, .7, 2.1))) * np.minimum(1, t / .002)
tie = pa(ruido(2.5), 90) * env(2.5, .05, .7); saca('tolon', bordes(suma((x[:n(s)] / np.abs(x).max(), 0, .55), (L / np.abs(L).max(), 0, .8), (gor, 0, .42), (tie, 0, 1.6), dura=s), .001, 1.2), 128)
s = 1.1; t = T(s); w = suma((L[:n(s)][::-1] / np.abs(L).max(), 0, 1), dura=s) * (t / s) ** 2 + pbanda(ruido(s), 200, 1800, 1) * (t / s) ** 3 * .8 + np.sin(barre(60 + 340 * (t / s) ** 3)) * (t / s) ** 2 * .3; saca('chupa', bordes(w, .05, .01))
s = 3.2; t = T(s); f = 783.99      # campana en sol5 con sus parciales de verdad (nota grave, prima, tercera menor, quinta, nominal)
saca('campana', sum(a * np.sin(2 * np.pi * f * k * t + j) * np.exp(-t / d) for j, (k, a, d) in enumerate(((.5, .5, 1.4), (1, 1, .9), (1.003, .5, .9), (1.189, .3, .6), (1.5, .3, .5), (2, .7, .5), (2.52, .25, .25), (3.01, .2, .16), (4.1, .12, .09)))) * np.clip((s - t) / .6, 0, 1) * np.minimum(1, t / .001))
s = 2.4; t = T(s); saca('luna', pbanda(ruido(s), 250, 1400, 1) * np.exp(-((t - .9) / .3) ** 2) + sum(np.sin(barre(f * (1.06 - .12 / (1 + np.exp(-(t - .9) / .12))))) for f in (196, 293.7, 392, 587.3)) * np.exp(-((t - .9) / .38) ** 2) * .35)

# ---------- galletas, balido, ballena ----------
x = mono(S.leer('galleta')); e = np.convolve(np.abs(x), np.ones(n(.01)) / n(.01), 'same'); pk = signal.find_peaks(e, distance=n(.22), height=e.max() * .22)[0][:4]
for i, k in enumerate(pk): saca(f'galleta-{i + 1}', bordes(x[max(0, k - n(.03)):k + n(.3)], .003, .1))
D['galletas'] = len(pk); x = mono(S.leer('balido')); saca('balido', bordes(x[n(.55):n(1.45)], .01, .1)); x = mono(S.leer('ballena')); saca('ballena', bordes(x[n(1.7):n(6.6)], .3, 1.6))
# ---------- la web se descose, volver tirando del hilo ----------
x = mono(S.leer('rasga')); k = [bordes(x[n(a):n(b)], .01, .05) for a, b in ((.85, 1.35), (2.7, 3.45), (5., 5.9))]; k = [q / np.abs(q).max() for q in k]; saca('rasga', suma((k[0], 0, .6), (k[1], .42, .8), (k[2], 1.05, 1), (k[0], 1.6, .9), (k[1], 1.75, 1), (pa(ruido(.5), 160) * env(.5, .003, .13), 1.95, 3)), 112)
s = .75; t = T(s); saca('vuelve', suma((signal.lfilter(*signal.butter(2, [600, 3800], 'bandpass', fs=SR), ruido(s)) * (.5 + .5 * signal.square(barre(30 + 90 * t / s))) * (t / s), 0, .9), (np.sin(barre(180 + 700 * (t / s) ** 2)) * (t / s) * .5, 0, 1), (boing(330, .4, .1, 24, .1), s - .02, .6)))
# ---------- viento de la carrera y ambientes ----------
s = 6.; x = np.stack([pbanda(ruido(s + 1), 180, 1500, 1) * (1 + .3 * np.interp(T(s + 1), np.arange(0, s + 2, .7), r.uniform(-1, 1, len(np.arange(0, s + 2, .7))))) for _ in (0, 1)], 1); saca('viento', vuelta(x, s), bucle=s)
x = S.leer('prado'); saca('prado', vuelta(x[n(1):n(19)], 14, 2), bucle=14)
s = 8.; t = T(s); x = np.stack([sum(a * np.sin(2 * np.pi * np.round(f * s) / s * t + c * 2 + j) * (1 + .6 * np.sin(2 * np.pi * np.round(s * v) / s * t + c + j)) for j, (f, a, v) in enumerate(((49, 1, .25), (98, .6, .375), (147, .4, .5), (392, .1, .625), (587, .08, .75), (1176, .04, .875)))) for c in (0, 1)], 1); saca('tunel', x + vuelta(np.stack([pbanda(ruido(s + 1), 2500, 6000, 1) for _ in (0, 1)], 1), s) * .06, bucle=s)
s = 6.; x = np.stack([pa(ruido(s + 1), 420, 1) * .5 for _ in (0, 1)], 1)      # la chimenea: fuego bajo y chasquidos
for _ in range(46): i = r.integers(0, len(x) - 900); c = pb(ruido(.012), 1800) * env(.012, .0004, .002) * r.uniform(.4, 2.2); x[i:i + len(c)] += c[:, None] * r.uniform(.3, 1, 2)
saca('fuego', vuelta(x, s), bucle=s)
# ---------- cambios de dibujo ----------
s = 1.; t = T(s); saca('a-tinta', suma((pbanda(ruido(.5), 300, 3200) * env(.5, .02, .1), 0, 1), (np.sin(barre(700 * np.exp(-t / .12) + 90)) * env(s, .004, .12), .02, .8), *[(np.sin(barre(900 + 900 * T(.05) / .05)) * env(.05, .002, .014), .25 + .11 * k + .03 * (k % 2), .35 / (k + 1)) for k in range(4)]))
s = .9; t = T(s); saca('a-neon', suma((signal.sawtooth(barre(110 * 2 ** (3 * np.minimum(1, t / .25)))) * env(s, .01, .25) * .6 * (1 + .5 * signal.square(2 * np.pi * 50 * t) * np.exp(-t / .1)), 0, .6), (np.sin(barre(1568 + 0 * t)) * env(s, .002, .2), .25, .4), (np.sin(barre(60 + 0 * t)) * env(s, .01, .2), .24, .8)))
s = 1.4; t = T(s); saca('a-grabado', suma((np.sin(barre(66 + 60 * np.exp(-t / .03))) * env(s, .002, .3), 0, 1), (pbanda(ruido(.06), 300, 2500) * env(.06, .001, .012), 0, .8), *[(np.sin(2 * np.pi * 1050 * T(.12)) * env(.12, .001, .02) + np.sin(2 * np.pi * 2700 * T(.12)) * env(.12, .001, .008) * .5, .28 * (1 - .78 ** k) / .22, .5 * .85 ** k) for k in range(8)]))
s = 1.6; t = T(s); saca('a-lana', suma(*[(np.sin(2 * np.pi * f * T(1.)) * env(1., .004, .3), .045 * k, .5) for k, f in enumerate((392, 494, 587, 784, 988, 1175, 1568))], (pbanda(ruido(.6), 800, 5000) * env(.6, .2, .12), 0, .3)))
# ---------- cubos ----------
for i in range(4): s = .12; t = T(s); f = 300 * 2 ** (i * .16); q = signal.square(barre(f * (1 + .8 * t / s))) * env(s, .001, .03); saca(f'cubo-{i + 1}', suma((np.round(q * 6) / 6, 0, .5), (np.repeat(r.uniform(-1, 1, n(.05) // 9), 9) * np.linspace(1, 0, n(.05) // 9 * 9) ** 2, 0, .7)))
for i in range(4): s = .13; k = n(s) // 7; g = np.repeat(r.uniform(-1, 1, k), 7) * np.exp(-np.arange(k * 7) / SR / .02) * (r.uniform(.4, 1, k).repeat(7)); saca(f'pisa-cubo-{i + 1}', suma((pa(g, 3200), 0, 1), (np.sin(barre(140 + 60 * np.exp(-T(s) / .01))) * env(s, .001, .025), 0, .9)))
s = 1.7; t = T(s); f = 1100 * np.exp(-t * .9) + 140; caen = [(pa(ruido(.12), 900) * env(.12, .002, .03), .25 + .19 * k + .05 * (k % 3), .9) for k in range(7)]; saca('chimenea', suma((np.sin(barre(f * (1 + .02 * np.sin(2 * np.pi * 7 * t)))) * np.clip((s - t) / .2, 0, 1) * .35, 0, 1), *caen))
s = .9; t = T(s); saca('cae-cubo', suma((np.sin(barre(42 + 90 * np.exp(-t / .04))) * env(s, .002, .17), 0, 1), *[(np.sin(barre(f + 200 * np.exp(-T(.1) / .01))) * env(.1, .001, .025), .03 + .055 * k, .5 * .8 ** k) for k, f in enumerate((310, 240, 280, 200, 230, 170, 190))]))
# ---------- la puerta: dos golpes en la rejilla de la música (una negra con puntillo) ----------
toc = lambda f: suma((sum(a * np.sin(2 * np.pi * f * k * T(.25)) * np.exp(-T(.25) / d) for k, a, d in ((1, 1, .035), (2.3, .5, .018), (3.9, .3, .01))), 0, 1), (pa(ruido(.03), 1800) * env(.03, .0008, .006), 0, .9)); BAR = 76800 / SR
saca('toc-toc', suma((toc(196), 0, .85), (toc(196), BAR / 4, 1)))
# ---------- la carrera ----------
s = 4.; t = T(s); raso = []      # la madeja gigante rodando: un trueno blando que da vueltas. index.js la acelera y la acerca
for c in (0, 1): x = pa(ruido(s + 1), 150, 2) * 5 + pbanda(ruido(s + 1), 150, 420, 1) * 1.1 + pbanda(ruido(s + 1), 700, 2600, 1) * .16; q = T(s + 1); raso.append(x * (.6 + .4 * np.sin(2 * np.pi * 2 * q + c * .5) ** 2) * (1 + .25 * np.sin(2 * np.pi * 9 * q + c)))
saca('gigante-rueda', vuelta(np.stack(raso, 1), s), 112, bucle=s)
for i in range(3): s = .6; t = T(s); saca(f'gigante-bote-{i + 1}', suma((np.sin(barre(36 + 4 * i + 60 * np.exp(-t / .05))) * env(s, .006, .16), 0, 1), (pa(ruido(.4), 260 + 60 * i) * env(.4, .008, .09), 0, 2.2), (pbanda(ruido(.4), 900, 3500) * env(.4, .03, .08), .02, .16)))
s = 2.2; t = T(s); saca('gigante-cae', suma((np.sin(barre(30 + 110 * np.exp(-t / .07))) * env(s, .002, .5), 0, 1.2), (pa(ruido(1.2), 500) * env(1.2, .002, .2), 0, 2.4), (pbanda(ruido(.08), 400, 4000) * env(.08, .001, .015), 0, 1), *[(pa(ruido(.3), 700) * env(.3, .003, .05), .35 + .13 * k + .04 * (k % 3), .9 * .8 ** k) for k in range(8)]), 112)
s = 1.5; t = T(s); cu = sum(signal.sawtooth(barre(f * (1 + .03 * t / s) * (1 + .012 * np.sin(2 * np.pi * 11 * t + j)))) for j, f in enumerate((82.4, 87.3, 123.5, 130.8, 185))); saca('peligro-aviso', pa(cu, 1500) * np.minimum(1, t / .35) ** 1.5 * np.clip((s - t) / .3, 0, 1) + np.sin(barre(55 + 0 * t)) * env(s, .01, .5) * 3)
for i in range(2): s = .3; t = T(s); saca(f'vuelta-{i + 1}', suma((pbanda(ruido(s), 500, 3200, 1) * np.sin(np.pi * np.clip(t / .24, 0, 1)) ** 2, 0, 1), (np.sin(barre(420 + 900 * (t / s) ** 1.5)) * np.sin(np.pi * t / s) ** 2, 0, .35)))
s = 1.1; t = T(s); saca('truco', suma(*[(sum(a * np.sin(2 * np.pi * 783.99 * 2 ** (st / 12) * k * T(.6)) * np.exp(-T(.6) / d) for k, a, d in ((1, 1, .16), (2, .4, .1), (3, .25, .05))) * np.clip((.6 - T(.6)) / .1, 0, 1), .055 * j, .7) for j, st in enumerate((0, 12, 24))], (pbanda(ruido(.5), 4000, 11000, 1) * env(.5, .02, .12), .16, .5), dura=s))
s = 1.3; t = T(s); saca('tortazo', suma((pa(ruido(.3), 900) * env(.3, .001, .05), 0, 2.4), (np.sin(barre(50 + 130 * np.exp(-t / .03))) * env(s, .002, .1), 0, 1.2), (pbanda(ruido(.12), 800, 5000) * env(.12, .001, .025), 0, .8), (np.sin(barre(760 * np.exp(-T(.6) * 1.9) * (1 + .04 * np.sin(2 * np.pi * 13 * T(.6))))) * env(.6, .01, .3), .08, .45), (boing(120, .7, -.35, 9, .25), .12, .5)))
for i in range(3):      # el muro que revienta: piedra seca, un golpe y los cascotes
    p = [(pa(ruido(.35), 1600) * env(.35, .001, .07), 0, 1.8), (np.sin(barre(55 + 120 * np.exp(-T(.4) / .02))) * env(.4, .001, .09), 0, 1.2), (pb(ruido(.05), 1500) * env(.05, .0005, .01), 0, 1.2)]
    for k in range(16): f = r.uniform(380, 1900); d = r.uniform(.03, .09); p.append(((np.sin(2 * np.pi * f * T(d)) + np.sin(2 * np.pi * f * 1.71 * T(d)) * .6) * env(d, .0008, d / 4) + pbanda(ruido(d), f, min(9000, f * 3)) * env(d, .0008, d / 5), .04 + r.gamma(2, .13), r.uniform(.15, .6)))
    saca(f'rompe-{i + 1}', suma(*p, dura=1.4), 112)
for i in range(2): f = 210 + 40 * i; saca(f'choca-{i + 1}', suma((sum(a * np.sin(2 * np.pi * f * k * T(.3)) * np.exp(-T(.3) / d) for k, a, d in ((1, 1, .05), (2.7, .5, .025), (5.2, .25, .012))), 0, 1), (pa(ruido(.15), 1200) * env(.15, .001, .03), 0, 1.6), (np.sin(barre(60 + 60 * np.exp(-T(.3) / .03))) * env(.3, .002, .07), 0, 1)))
s = .5; t = T(s); saca('paja', suma((pbanda(ruido(s), 1400, 9000, 1) * env(s, .006, .09) * (.4 + .6 * np.abs(np.interp(t, np.arange(0, s + .01, .012), r.uniform(-1, 1, len(np.arange(0, s + .01, .012)))))), 0, 1), (pa(ruido(.2), 300) * env(.2, .003, .05), 0, 2)))
s = 1.; t = T(s); saca('turbo', suma((pbanda(ruido(s), 300, 6000, 1) * np.interp(t, [0, .05, .3, s], [0, 1, .5, 0]), 0, 1), (signal.sawtooth(barre(90 * 2 ** (2.6 * np.minimum(1, t / .4) ** .7))) * np.interp(t, [0, .02, .4, s], [0, .8, .3, 0]), 0, .3), (np.sin(barre(48 + 50 * np.exp(-t / .05))) * env(s, .002, .16), 0, 1.2)))
s = 2.; t = T(s); fase = 2 * np.pi * t; saca('turbo-corre', vuelta(np.stack([pbanda(ruido(s + 1), 900, 5200, 1) * (.55 + .45 * signal.sawtooth(2 * np.pi * 24 * T(s + 1) + c, .3)) for c in (0, 1.2)], 1), s) + est(sum(np.sin(fase * f) / (j + 1) for j, f in enumerate((147, 294, 440, 587)))) * .06, bucle=s)
s = 1.4; t = T(s); saca('aro', suma(*[(sum(a * np.sin(2 * np.pi * 783.99 * 2 ** (st / 12) * k * T(.9)) * np.exp(-T(.9) / d) for k, a, d in ((1, 1, .3), (2.76, .35, .12), (5.4, .15, .05))) * np.clip((.9 - T(.9)) / .2, 0, 1), .035 * j, .6) for j, st in enumerate((0, 12, 24))], (pbanda(ruido(.4), 1500, 8000, 1) * np.sin(np.pi * T(.4) / .4) ** 2, 0, .5), dura=s))
s = 1.35; t = T(s); v = 3 + 5 * t / s; saca('lia', suma((pbanda(ruido(s), 160, 1100, 1) * np.abs(np.sin(barre(v))) ** 1.5 * np.minimum(1, t / .05), 0, 1.6), (np.sin(barre(170 + 130 * np.sin(barre(v * 2)))) * np.sin(np.pi * t / s) * .4, 0, 1), (pa(ruido(.3), 400) * env(.3, .004, .07), 0, 2.4)))
saca('escupe', suma((np.sin(barre(130 + 620 * (T(.09) / .09) ** 2)) * np.sin(np.pi * T(.09) / .09), 0, 1.2), (pbanda(ruido(.12), 600, 5000) * env(.12, .002, .025), .06, 1.2), (boing(190, .8, .5, 17, .2), .08, .8)))
s = 1.6; t = T(s); saca('portal', suma((sum(np.sin(barre(f * 2 ** (1.5 * np.sin(np.pi * np.minimum(1, t / 1.1)) ** 2) * (1 + .01 * np.sin(2 * np.pi * 6 * t + j)))) for j, f in enumerate((110, 164.8, 220, 331))) * np.sin(np.pi * np.minimum(1, t / s)) ** 1.2 * .4, 0, 1), (pbanda(ruido(s), 400, 7000, 1) * np.exp(-((t - .75) / .28) ** 2), 0, .9), (np.sin(barre(38 + 70 * np.exp(-T(.6) / .05))) * env(.6, .002, .15), .85, 1.3)), 112)
for q, (k, L) in enumerate((('bronce', (0, 4, 7)), ('plata', (0, 4, 7, 12, 16)), ('oro', (0, 4, 7, 12, 16, 19, 24, 28)))): saca('medalla-' + k, suma(*[(sum(a * np.sin(2 * np.pi * 783.99 * 2 ** (st / 12) * h * T(1.4)) * np.exp(-T(1.4) / d) for h, a, d in ((1, 1, .5), (2, .5, .3), (2.76, .3, .12), (5.4, .12, .05))) * np.clip((1.4 - T(1.4)) / .4, 0, 1), BAR / 24 * j if q == 2 else BAR / 12 * j, .5) for j, st in enumerate(L)], *([(pb(ruido(.03), 5000) * env(.03, .0005, .006), .6 + .05 * k, .25 * r.uniform(.4, 1)) for k in range(26)] if q == 2 else [])))
# ---------- quejas ----------
V = dict(avisa=(.76, 3.), galletas=(.1, 2.12), alto=(.08, 4.1), bruto=(.02, 2.45), cafe=(0, 2.1), esa=(0, 2.25), jersey=(.08, 2.0), miras=(.1, 1.95), no=(.74, 3.45), mapa=(0, 2.05), luna=(.1, 2.35), colores=(.05, 2.), mano=(.12, 2.1), casa=(0, 2.45), llaves=(.1, 3.4),
         viene=(0, 2.4), corre=(0, 2.), toma=(0, 3.2), culo=(0, 9), perdona=(0, 2.4), liado=(0, 2.6), oro=(0, 2.), calor=(0, 9))      # el 9 es «hasta el final»
for k, (a, b) in V.items():
    x = mono(S.leer('voz-' + k))[n(a):n(b)]; e = np.where(np.convolve(np.abs(x), np.ones(441) / 441, 'same') > .01)[0]; x = x[max(0, e[0] - n(.02)):e[-1] + n(.06)]; x = pb(x, 120); x = x + pbanda(x, 2500, 5500, 1) * .35
    if k == 'mano': q = np.round(x[::7] * 24) / 24; y = np.repeat(q, 7)[:len(x)]; m = np.clip((np.arange(len(x)) / SR - .55) / .7, 0, 1); x = x * (1 - m) + pa(y, 7000) * m      # se va volviendo de ocho bits
    saca('voz-' + k, bordes(x, .008, .05), 80)
open(f'{SAL}/efectos.js', 'w').write('// lo escribe tools/efectos.py\nexport default ' + json.dumps(D, separators=(',', ':')) + ';\n'); print(len(D), 'efectos', sum(os.path.getsize(f'{SAL}/{f}') for f in os.listdir(SAL)) // 1024, 'KB en total')
