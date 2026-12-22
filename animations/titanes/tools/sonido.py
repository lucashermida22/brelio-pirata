#!/usr/bin/env python3
"""Voces y efectos de «Ataque a la pachanga»: media/titanes/{voces,efectos}.mp3 y animations/titanes/mapa-sonido.js.

Voces: Kokoro-82M (Apache 2.0, voces genéricas em_alex / em_santa / ef_dora, no imitan a nadie), con kokoro-onnx.
Efectos: síntesis propia (modos de metal, ruido filtrado). Uso: python3 sonido.py <carpeta con kokoro.onnx y voices.bin>
"""
import json, os, subprocess, sys
import numpy as np
from scipy import signal
from kokoro_onnx import Kokoro
SR = 44100; D = sys.argv[1]; AQ = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.join(AQ, '..', '..', '..'); r = np.random.default_rng(3); tau = 2 * np.pi
t_ = lambda s: np.arange(int(s * SR)) / SR
def f_(x, f, tipo='low', o=2): return signal.sosfilt(signal.butter(o, f, tipo, fs=SR, output='sos'), x, axis=0)
def ru(s): return r.standard_normal(int(s * SR))
def env(t, *K): return np.interp(t, [k[0] for k in K], [k[1] for k in K])
def fase(f): return np.cumsum(f) / SR * tau
def st(x): return x if x.ndim == 2 else np.stack([x, x], 1)
def sala(x, s=1.6, mz=.3, lp=5000):
    x = np.concatenate([st(x), np.zeros((int(s * SR * .7), 2))]); n = int(s * SR); h = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / n * 6.5)[:, None]; h = f_(f_(h, lp), 200, 'high'); h /= np.sqrt((h ** 2).sum(0))
    return x + mz * np.stack([signal.fftconvolve(x[:, i], h[:, i])[:len(x)] for i in (0, 1)], 1)
def suma(*P, dur=None):      # (sonido, instante, volumen)
    n = max(int(a * SR) + len(st(x)) for x, a, g in P); y = np.zeros((n, 2))
    for x, a, g in P: x = st(x); i = int(a * SR); y[i:i + len(x)] += x * g
    return y
def barrido(x, f, q=2.):
    y = np.zeros_like(x); z = np.zeros(2)
    for i in range(0, len(x), 256): b, a = signal.iirpeak(float(np.clip(f[i], 30, 18000)), q, fs=SR); y[i:i + 256], z = signal.lfilter(b, a, x[i:i + 256], zi=z)
    return y
def acero(s=1.8, f0=1180, br=1.):      # hoja que canta: modos inarmónicos con batido
    t = t_(s); y = 0
    for i, (k, a, d) in enumerate(((1, .7, 2.2), (1.62, .9, 2.8), (2.41, 1, 3.4), (3.37, .8, 4.6), (4.28, .7, 5.5), (5.63, .5, 7), (7.1, .4, 9), (9.2, .3, 13))):
        for dt in (-1, 1): y = y + a * br ** i * np.sin(tau * f0 * k * (1 + dt * .0011 * (1 + i * .3)) * t + r.uniform(0, 6)) * np.exp(-t * d)
    return y * .12 + f_(ru(s), 5200, 'high') * np.exp(-t * 60) * .9
def golpe(s=.9, a=170, b=38): t = t_(s); return np.sin(fase(b + (a - b) * np.exp(-t * 22))) * np.exp(-t * 5)
E = {}
t = t_(.5); E['choque'] = sala(suma((acero(2.2, 1010), 0, 1), (acero(2, 1370), .012, .8), (acero(1.6, 1890), .03, .5), (golpe(1.2, 210, 34), 0, 1.5), (np.tanh(f_(ru(.5), 2600) * 3) * np.exp(-t * 22), 0, .9)), 2.2, .35)
t = t_(1.5); E['roce'] = barrido(ru(1.5), 3600 + 1500 * np.sin(tau * 2.3 * t) + 900 * f_(ru(1.5), 14) * 12, 9) * (.7 + .5 * signal.square(tau * 31 * t)) * env(t, (0, 0), (.1, .8), (1.3, 1), (1.5, 0)) * 2.2 + .15 * np.sin(fase(2900 + 260 * np.sin(tau * 3 * t))) * env(t, (0, 0), (.3, 1), (1.5, 0))
P = [(golpe(.7, 240, 40), 0, 1.2), (acero(.9, 1650, .95), 0, 1.0), (np.tanh(ru(.09) * 2) * np.exp(-t_(.09) * 50), 0, .9)]
for i in range(15): P.append((acero(.5 + .5 * r.random(), r.uniform(1900, 4600), .8), .10 + 1.25 * r.random() ** 1.4, r.uniform(.12, .36)))
E['rotura'] = sala(suma(*P), 1.8, .3, 8000)
def trueno(s=4.2):
    t = t_(s); c = np.zeros(len(t))
    for i in range(26): k = int((.012 * i + .02 * r.random()) * SR); n = int(.03 * SR); c[k:k + n] += ru(.03)[:n] * np.exp(-np.arange(n) / n * 5) * r.uniform(.4, 1.5)
    return np.tanh(f_(c, 900, 'high') * 1.6) * 1.0 + f_(ru(s), 210) * np.exp(-t * .95) * (1 + .7 * f_(ru(s), 5) * 14) * 2.6 + golpe(s, 120, 26) * 1.3 + f_(ru(s), 1500) * np.exp(-t * 5) * .8
E['rayo'] = sala(trueno(), 2.6, .3)
t = t_(3.2); E['vapor'] = np.stack([f_(ru(3.2), [1500, 9500], 'band'), f_(ru(3.2), [1400, 9000], 'band')], 1) * (env(t, (0, 0), (.03, 1), (.5, .55), (1.6, .3), (3.2, 0)))[:, None] * 1.1
t = t_(1.6); E['pisada'] = sala(golpe(1.6, 88, 24) * 1.6 + f_(ru(1.6), 300) * np.exp(-t * 5) * 1.6 + f_(ru(1.6), [900, 4000], 'band') * np.exp(-t * 9) * .22, 1.8, .3, 1800)
def gancho():
    t = t_(.8); return suma((np.tanh(ru(.05) * 2) * np.exp(-t_(.05) * 70), 0, .8), (barrido(ru(.8), 5200 * np.exp(-t * 2.6) + 900, 3) * np.exp(-t * 5), 0, 1.6), (acero(.5, 2600, .8), .20, .5), (golpe(.25, 300, 90), .20, .7))
E['gancho'] = sala(gancho(), .9, .2, 7000)
t = t_(1.1); E['gas'] = np.stack([barrido(ru(1.1), 2600 + 3600 * t, .8), barrido(ru(1.1), 2500 + 3700 * t, .8)], 1) * env(t, (0, 0), (.02, 1), (.3, .7), (1.1, 0))[:, None] * 1.5
t = t_(1.5); E['cable'] = sala(np.sin(fase(420 + 2600 * np.exp(-t * 6))) * np.exp(-t * 4.5) * .7 + barrido(ru(1.5), 700 + 5200 * np.exp(-t * 3), 6) * np.exp(-t * 4) * 1.6 + np.sin(tau * 96 * t) * np.exp(-t * 5) * .5, 1.2, .25)
t = t_(1.0); E['carne'] = sala(f_(np.tanh(ru(1.0) * 1.5), 1500) * np.exp(-t * 11) * 1.2 + barrido(ru(1.0), 380 + 900 * np.exp(-t * 8) + 200 * np.sin(tau * 17 * t), 4) * np.exp(-t * 6) * 2.2 + golpe(1.0, 130, 45) * .8, .7, .15, 3000)
def garganta(s, f0, vib=5, forms=((520, 1), (980, .7), (2300, .35)), ro=.7):
    t = t_(s); f = f0(t) * (1 + .03 * np.sin(tau * vib * t) + .05 * f_(ru(s), 22) * 9); x = signal.sawtooth(fase(f)) + .7 * signal.sawtooth(fase(f * .503)) + ro * ru(s); return sum(barrido(x, np.full(len(t), a) * (1 + .12 * np.sin(tau * .7 * t)), 3.2) * g for a, g in forms)
t = t_(3.4); E['rugido'] = sala(np.tanh(garganta(3.4, lambda t: 58 + 46 * env(t, (0, 0), (.5, 1), (1.8, .8), (3.4, 0))) * 2.4) * env(t, (0, 0), (.12, .7), (.5, 1), (2.2, .9), (3.4, 0)) + f_(ru(3.4), 120) * env(t, (0, 0), (.4, 1), (3.4, 0)) * 1.2, 2.6, .35, 3200)
t = t_(2.2); E['gemido'] = sala(garganta(2.2, lambda t: 92 - 22 * t, 3, ((430, 1), (820, .5)), .3) * env(t, (0, 0), (.3, 1), (1.5, .7), (2.2, 0)), 2.2, .4, 2400)
t = t_(1.5); E['bengala'] = sala(suma((golpe(.3, 260, 70), 0, .9), (barrido(ru(1.5), 1400 + 2600 * t, 5) * np.exp(-t * 1.6), .03, 1.2), (np.sin(fase(900 + 900 * t)) * np.exp(-t * 2) * .2, .03, 1)), 1.8, .35)
t = t_(.5); E['ascua'] = f_(ru(.5) * (r.random(len(t)) > .996) * 6, 1200, 'high') * np.exp(-t * 3)
t = t_(.9); E['pop'] = sala(suma(*[(np.sin(fase(300 + 700 * t_(.09) / .09)) * np.exp(-t_(.09) * 24), .1 * i + .05 * r.random(), .6) for i in range(7)]), .5, .15)
t = t_(.5); E['balon'] = suma((golpe(.4, 230, 82), 0, 1.2), (f_(ru(.05), 2400) * np.exp(-t_(.05) * 60), 0, .8))
# trompa de guerra, para los huevos
def trompa(m, s): t = t_(s); f = 440 * 2 ** ((m - 69) / 12) * (1 + .004 * np.sin(tau * 5 * t)); return f_(signal.sawtooth(fase(f)) + signal.sawtooth(fase(f * 1.004)), 900 + 0 * m) * env(t, (0, 0), (.09, 1), (s - .15, .8), (s, 0)) * .5
E['fanfarria'] = sala(suma(*[(trompa(m, d), a, 1) for m, a, d in ((50, 0, .3), (50, .3, .15), (57, .45, .55), (55, 1.0, .3), (57, 1.3, .3), (62, 1.6, 1.3), (57, 1.6, 1.3), (50, 1.6, 1.3))]), 2., .3)
B0 = 60 / 145; P = []
for i in range(16): P.append((golpe(.4, 150, 48), i * B0, 1.3)); P.append((f_(ru(.06), 6000, 'high') * np.exp(-t_(.06) * 60), (i + .5) * B0, .5))
for i, m in enumerate([50, 0, 53, 55, 0, 53, 50, 48, 50, 0, 57, 55, 53, 0, 48, 50] * 2): 
    if m: tt = t_(.24); P.append((f_(signal.square(tau * 440 * 2 ** ((m - 57) / 12) * tt), 1800) * np.exp(-tt * 9) * .5, i * B0 / 2, .8))
E['baile'] = suma(*P)[:int(16 * B0 * SR)]
# ---- voces ----
K = Kokoro(f'{D}/kokoro.onnx', f'{D}/voices.bin')
def voz(txt, v='em_alex', vel=1., tono=0, grito=0., eco=.18, s=1.2):
    a, sr = K.create(txt, voice=v, speed=vel / 2 ** (tono / 12), lang='es'); a = np.trim_zeros(a); a = signal.resample_poly(a, 441, 240).astype(float); n = len(a); a = np.interp(np.arange(0, n, 2 ** (tono / 12)), np.arange(n), a); a = f_(a, 90, 'high'); a /= np.abs(a).max()
    if grito: a = np.tanh(a * (1 + 5 * grito)); a = a + .5 * grito * f_(a, [1800, 4200], 'band') * 1.6
    return sala(a, s, eco)
def coro(txt, n=9, vel=1.): return suma(*[(voz(txt, ['em_alex', 'em_santa', 'ef_dora'][i % 3], vel * r.uniform(.96, 1.05), r.uniform(-3, 3), .8, .35, 2.), r.uniform(0, .07), .5) for i in range(n)])
V = {'narra1': (lambda: voz('Las murallas aguantaron cien años. La pachanga de los jueves, no tanto.', 'em_santa', .92, -2, .05, .25), 'Las murallas aguantaron cien años. La pachanga de los jueves, no tanto.'),
 'ganchos': (lambda: voz('¡Ganchos fuera! ¡Conmigo!', 'em_alex', 1.12, 1, .8), '¡Ganchos fuera! ¡Conmigo!'), 'masgas': (lambda: voz('¡Más gas, que nos quitan el campo!', 'ef_dora', 1.15, 0, .7), '¡Más gas, que nos quitan el campo!'),
 'titanes': (lambda: voz('¡Titanes en la banda!', 'em_alex', 1.15, 2.5, .8), '¡Titanes en la banda!'), 'carga': (lambda: coro('¡Por la pachanga!', 10, 1.02), '¡Por la pachanga!'),
 'partido': (lambda: voz('¡Les hemos partido el acero!', 'em_alex', 1.1, 1, .8), '¡Les hemos partido el acero!'), 'nuca': (lambda: voz('¡A la nuca! ¡Un metro por diez!', 'em_santa', 1.1, 2, .8), '¡A la nuca! ¡Un metro por diez!'),
 'queeseso': (lambda: voz('Eso... no estaba en la convocatoria.', 'ef_dora', .92, 0, .05, .3), 'Eso... no estaba en la convocatoria.'), 'todos': (lambda: coro('¡Todos a la vez!', 8, 1.08), '¡Todos a la vez!'),
 'fin': (lambda: voz('La muralla resiste. El tercer tiempo, también.', 'em_santa', .92, -2, .05, .25), 'La muralla resiste. El tercer tiempo, también.'),
 'patata': (lambda: voz('¿De verdad? ¿Una patata? ¿Ahora?', 'em_santa', 1., 0, .2), '¿De verdad? ¿Una patata? ¿Ahora?'), 'limpia': (lambda: voz('Esto está hecho un asco. Otra vez, desde el principio.', 'em_alex', .95, -2, .05), 'Esto está hecho un asco. Otra vez, desde el principio.'),
 'gol': (lambda: voz('¡Goool! ¡De cabeza! ¡Pero la de él!', 'em_alex', 1.2, 2, .8, .3), '¡Gol! ¡De cabeza! ¡Pero la de él!'), 'baile': (lambda: voz('¡Venga, titanes, esas caderas!', 'ef_dora', 1.1, 1, .5), '¡Venga, titanes, esas caderas!'),
 'pago': (lambda: voz('Aquí falta alguien por pagar el campo.', 'em_santa', .92, -5, .5, .5, 2.4), 'Aquí falta alguien por pagar el campo.'), 'fichaje': (lambda: voz('Nuevo fichaje. Quince metros. No defiende.', 'em_alex', 1., 0, .1), 'Nuevo fichaje. Quince metros. No defiende.')}
def tira(nombre, S, nivel):
    y = []; M = {}; a = .06; y.append(np.zeros((int(a * SR), 2)))
    for k, x in S.items():
        x = st(np.asarray(x)); w = int(.4 * SR); rm = np.sqrt(np.max(np.convolve((x ** 2).mean(1), np.ones(w) / w, 'same'))) + 1e-9; x = x * (nivel / rm); p = np.abs(x).max(); x = np.tanh(x / max(1, p / .97) * 1.0) if p > .97 else x; fin = int(.02 * SR); x[-fin:] *= np.linspace(1, 0, fin)[:, None]
        M[k] = [round(a, 4), round(len(x) / SR, 4)]; y += [x, np.zeros((int(.22 * SR), 2))]; a += len(x) / SR + int(.22 * SR) / SR
    y = np.concatenate(y).astype(np.float32); sal = os.path.join(RAIZ, 'media', 'titanes', nombre + '.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-b:a', '112k', sal], input=y.tobytes(), check=True); print(nombre, round(a, 1), 's', os.path.getsize(sal) // 1024, 'KB'); return M
m = {'efectos': tira('efectos', E, .19), 'voces': tira('voces', {k: f() for k, (f, _) in V.items()}, .2)}
open(os.path.join(AQ, '..', 'mapa-sonido.js'), 'w').write('// Lo escribe tools/sonido.py: [segundo en la tira, duración]\nexport const MAPA = ' + json.dumps(m) + ';\nexport const TEXTO = ' + json.dumps({k: t for k, (_, t) in V.items()}, ensure_ascii=False) + ';\n')
