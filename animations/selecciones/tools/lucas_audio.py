#!/usr/bin/env python3
"""Banda sonora de la escena «lucas» (secretos/lucas.js), de una pieza y con sus mismos tiempos: media/selecciones/lucas.mp3.

Voces: ElevenLabs («Juanjo Energico», eleven_v4), en <tomas>/lucas/v1..v4.mp3. Público, apagón y golpe: tomas de tools/sonido.py. Todo lo demás es síntesis.
  python lucas_audio.py /mnt/project-files/selecciones/audio/tomas
"""
import os, subprocess, sys
import numpy as np
from scipy import signal
SR = 44100; TOMAS = sys.argv[1]; SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'media', 'selecciones', 'lucas.mp3')
BOTON, TUNEL, ANILLO, MACRO, CHOQUE, CORAZON, SIGMA, ABRAZO, CAE, HOMBROS, FIN = 5.1, 6.1, 9.9, 12.4, 14.2, 15.6, 18.9, 22.2, 23.95, 25.4, 29.0      # los de T en lucas.js
N = int((FIN + .6) * SR); mezcla = np.zeros((N, 2)); voz = np.zeros((N, 2)); r = np.random.default_rng(7); tau = 2 * np.pi

def lee(f, tempo=1): b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{TOMAS}/{f}.mp3', '-af', f'atempo={tempo}', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; return np.frombuffer(b, np.float32).reshape(-1, 2).astype(float)
t_ = lambda s: np.arange(int(s * SR)) / SR
def env(t, *K): return np.interp(t, [k[0] for k in K], [k[1] for k in K])
def pon(x, a, g=1., pan=0., donde=None):
    d = mezcla if donde is None else donde; x = x[:, None] * [np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414] if x.ndim == 1 else x; i = int(a * SR); k = min(len(x), N - i); d[i:i + k] += x[:k] * g
def filtro(x, f, tipo='low', o=2): return signal.sosfilt(signal.butter(o, f, tipo, fs=SR, output='sos'), x, axis=0)
def ruido(s): return r.standard_normal(int(s * SR))
def barrido(x, f, q=2.):      # paso banda con la frecuencia f(t) cambiando: variable de estado por bloques
    y = np.zeros_like(x); z = None
    for i in range(0, len(x), 256):
        c = float(np.clip(f[i], 30, 18000)); b, a = signal.iirpeak(c, q, fs=SR); z = signal.lfilter_zi(b, a) * 0 if z is None else z; y[i:i + 256], z = signal.lfilter(b, a, x[i:i + 256], zi=z)
    return y
def fase(f): return np.cumsum(f) / SR * tau
def sala(x, s=1.8, mz=.3, lp=5200):
    x = x if x.ndim == 2 else np.stack([x, x], 1); n = int(s * SR); h = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / n * 6.5)[:, None]; h = filtro(filtro(h, lp), 180, 'high'); h /= np.sqrt((h ** 2).sum(0)); w = signal.fftconvolve(np.pad(x, ((0, n), (0, 0))), h, axes=0)[:len(x) + n]; return np.pad(x, ((0, n), (0, 0))) * (1 - mz * .5) + w * mz
mid = lambda m: 440 * 2 ** ((m - 69) / 12)
def campana(m, s=1.6, br=1.): t = t_(s); f = mid(m); return sum(a * np.sin(tau * f * k * t) * np.exp(-t * d) for k, a, d in ((1, 1, 3), (2, .5 * br, 4.5), (3.01, .3 * br, 7), (5.4, .12 * br, 12))) * np.minimum(1, t * 400)
def colchon(ms, s, br=1400):
    t = t_(s); x = np.zeros((len(t), 2))
    for m in ms:
        for d, p in ((-.09, 0), (.0, 1), (.08, 0), (-.05, 1)): x[:, p] += signal.sawtooth(tau * mid(m + d) * t + r.uniform(0, 6))
    return filtro(x, br) * env(t, (0, 0), (.12, 1), (s - .25, .9), (s, 0))[:, None] / len(ms)
def bombo(s=.45, f0=150, f1=46): t = t_(s); return np.sin(fase(f1 + (f0 - f1) * np.exp(-t * 28))) * np.exp(-t * 8) + filtro(ruido(s), 3000, 'high') * np.exp(-t * 250) * .3
def caja(s=.3): t = t_(s); return (filtro(ruido(s), [900, 9000], 'band') * np.exp(-t * 17) * .8 + np.sin(tau * 190 * t) * np.exp(-t * 24)) * .7

# --- a: apagón, intriga y botón ---
pon(lee('focos_off'), 0, .55); m = lee('publico_murmullo'); m = np.tile(m, (6, 1))[:int(6.2 * SR)]; pon(m * env(np.arange(len(m)) / SR, (0, 0), (.4, .5), (5, .7), (6.05, .9), (6.2, 0))[:, None], 0, .45)
t = t_(6.1); x = filtro(signal.sawtooth(tau * 36.7 * t) + signal.sawtooth(tau * 36.9 * t) + .5 * signal.sawtooth(tau * 55 * t), 260) * env(t, (0, 0), (1, .5), (5, 1), (5.1, 1.4), (6.1, 0)); pon(x, 0, .20)
for i, a in enumerate((.6, 1.4, 2.2, 3.0, 3.6, 4.1, 4.5, 4.8)): pon(bombo(.35, 90, 42), a, .30 + i * .04); pon(bombo(.3, 80, 40), a + .17, .18 + i * .02)
for i in range(24): pon(campana(62 + [0, 3, 7, 11, 7, 3][i % 6], .5, .6), .4 + i * .19, .035, .5 * np.sin(i))      # pizzicato de laboratorio
pon(lee('impacto'), BOTON - .02, .75); t = t_(.09); pon(filtro(ruido(.09), 1800, 'high') * np.exp(-t * 70), BOTON - .005, .6)
for k in range(2): t = t_(.24); pon(filtro(signal.square(tau * (740 if k else 587) * t), 2600) * env(t, (0, 0), (.01, 1), (.2, 1), (.24, 0)), BOTON + .32 + k * .27, .15)
t = t_(1.05); pon(barrido(ruido(1.05), 250 * 2 ** (t * 4.6), 1.2) * (t / 1.05) ** 2, BOTON + .02, 1.1)
# --- b: túnel, con frenazo por vaca ---
S = 3.8; t = t_(S + .15); sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1)); V = 9 + 58 * sm(0, 1.35, t) * sm(1.62, 1.42, t) - 6.6 * sm(1.42, 1.62, t) + 82 * sm(2.7, 3.2, t); V = np.maximum(V, 1.5); q = np.clip(V / 70, 0, 1.2)
x = barrido(ruido(S + .15), 260 + 1900 * q, 1.0) * (.10 + q) + filtro(ruido(S + .15), 190) * q * .8; d = np.cumsum(V) / SR; x += .5 * np.sin(fase(60 + 210 * q)) * q * .6 + .35 * filtro(signal.sawtooth(fase(90 + 330 * q)), 1500) * q * .5; x *= 1 + .9 * np.exp(-(((d % 7) - 3.5) / 1.) ** 2) * q; pon(sala(x * env(t, (0, 0), (.06, 1), (3.8, 1), (3.95, 0)), 1.1, .3), TUNEL, .80)
s = 1.12; t = t_(s); f = env(t, (0, 128), (.25, 172), (.7, 160), (1.12, 104)) * (1 + .012 * np.sin(tau * 5.5 * t)); g = signal.sawtooth(fase(f)) + .18 * ruido(s); ab = env(t, (0, 0), (.22, .25), (.45, 1), (.85, .8), (1.12, .1)); mu = sum(barrido(g, fr, qq) * a for fr, qq, a in ((230 + 0 * t, 3, 1.1), (330 + 330 * ab, 5, 1.2), (760 + 380 * ab, 7, .7), (2300 + 0 * t, 8, .12))); pon(sala(mu * env(t, (0, 0), (.08, .8), (.5, 1), (.95, .8), (1.12, 0)), 1.6, .5), TUNEL + 1.72, 1.05, -.2)
for a, p in ((1.55, .8), (1.86, .5), (2.62, .7)): t = t_(.7); pon(sala(sum(np.sin(tau * f * t) * np.exp(-t * k) for f, k in ((610, 7), (977, 9), (1433, 13), (2210, 18))), 1.2, .35), TUNEL + a, .17 * p, -.3)      # cencerro
# --- c y d: el anillo coge velocidad, láseres y silencio antes del golpe ---
P0 = [50, 57, 62, 65, 69, 74, 77, 81]; a, k = ANILLO, 0
while a < CHOQUE - .12: h = (a - ANILLO) / (CHOQUE - ANILLO); t = t_(.2); x = filtro(signal.sawtooth(tau * mid(P0[k % 8] + (12 if h > .6 else 0)) * t), 900 + 5200 * h) * np.exp(-t * 15); pon(sala(x, .8, .35), a, .10 + .12 * h, .7 * np.sin(k * 1.3)); a += .125 - .065 * h; k += 1
t = t_(CHOQUE - ANILLO); h = t / t[-1]; pon(filtro(signal.sawtooth(fase(73.4 * 2 ** (h * 2))) + signal.sawtooth(fase(73.9 * 2 ** (h * 2))), 1400) * (.25 + h * .75) * env(t, (0, 0), (.3, 1), (t[-1], 1)), ANILLO, .10); pon(barrido(ruido(len(t) / SR), 300 * 2 ** (h * 4.8), 1.3)[:len(t)] * h ** 3, ANILLO, .9)
for i in range(5): t = t_(.42); pon(sala(np.sin(fase(420 + 3600 * np.exp(-t * 17))) * np.exp(-t * 9) + .3 * filtro(ruido(.42), 3000, 'high') * np.exp(-t * 26), 1.2, .3), ANILLO + 1.36 + i * .075, .20, (-1) ** i * .7)
for i in range(4): pon(bombo(.5, 95, 38), MACRO + .1 + i * .42, .5 + i * .08)
# --- e: choque y corazón (75 pulsos por minuto, como el latido de la imagen: los tiempos caen en múltiplos de 0,8 s) ---
t = t_(3.2); pon(np.sin(fase(28 + 95 * np.exp(-t * 5))) * np.exp(-t * 1.5), CHOQUE, 1.0); pon(np.stack([filtro(ruido(3.2), 5200), filtro(ruido(3.2), 5200)], 1) * np.exp(-t * 3.2)[:, None], CHOQUE, .34); pon(lee('impacto'), CHOQUE - .01, 1.1); pon(lee('petardo2'), CHOQUE + .02, .7); pon(lee('publico_uh'), CHOQUE + .25, .55)
for i in range(46): pon(campana(74 + [0, 2, 4, 7, 9][r.integers(5)] + 12 * r.integers(0, 2), .7, .5), CHOQUE + .15 + 1.5 * r.random() ** 1.5, .05 * r.random(), r.uniform(-.9, .9))
for i in range(22): pon(campana(62 + [0, 2, 4, 7, 9][i % 5] + 12 * (i // 5), 1.2), CORAZON + i * .087, .055 + .002 * i, -.8 + i * .075)      # arpa que teje el corazón
AC = [(16.0, [50, 57, 62, 66, 69]), (17.6, [45, 57, 61, 64, 69]), (19.2, [47, 59, 62, 66, 71]), (20.8, [43, 55, 59, 62, 71])]; ME = [(17.6, 78, .4), (18.0, 76, .4), (18.4, 73, .4), (18.8, 76, .4), (19.2, 78, .6), (19.8, 79, .2), (20.0, 78, .4), (20.4, 76, .4), (20.8, 74, .8), (21.6, 76, .3), (21.9, 78, .35)]
for a, c in AC:
    fu = .5 if a < 17 else 1; pon(sala(colchon(c[1:], 1.65, 900 if a < 17 else 2600), 1.4, .3), a, .38 * fu); t = t_(1.6); pon(filtro(signal.sawtooth(tau * mid(c[0] - 12) * t) + np.sin(tau * mid(c[0] - 12) * t), 420) * env(t, (0, 0), (.02, 1), (1.5, .8), (1.6, 0)), a, .20 * fu)
    for i in range(8): pon(campana(c[1 + i % 4] + 12, .6, .6), a + i * .2, .045 * fu, .6 * np.sin(i * 1.7))
    if a > 17:
        for i, (b, k) in enumerate(((0, 1), (.4, 2), (.6, 1), (.8, 1), (1.2, 2), (1.4, 1))): pon(bombo() if k == 1 else sala(caja(), .7, .25), a + b, .55 if k == 1 else .34)
        for i in range(8): t = t_(.06); pon(filtro(ruido(.06), 7500, 'high') * np.exp(-t * 80), a + i * .2, .10 if i % 2 else .06, .3)
for a, m, s in ME: t = t_(s + .15); vb = 1 + .006 * np.sin(tau * 5.6 * t) * np.minimum(1, t * 3); x = filtro(signal.sawtooth(fase(mid(m) * vb)) + signal.sawtooth(fase(mid(m) * vb * 1.004)) + .6 * signal.sawtooth(fase(mid(m - 12) * vb)), 3600) * env(t, (0, 0), (.03, 1), (s, .8), (s + .15, 0)); pon(sala(x, 1.4, .3), a, .115)
pon(lee('publico_gol') * env(np.arange(len(lee('publico_gol'))) / SR, (0, 0), (.3, 1), (4.2, .9), (5.2, .25), (7, 0))[:, None], 17.4, .55); pon(lee('confeti'), SIGMA, .5)
# --- g: cajita de música, silueta al suelo, grillos y redoble ---
for i, m in enumerate((78, 81, 86, 85, 81, 78, 76, 78)): pon(sala(campana(m, 1.4, .8), 1.5, .3), ABRAZO + .12 + i * .2, .22, .3 * np.sin(i))
t = t_(.98); pon(np.sin(fase(620 * 2 ** (-t * 1.5))) * env(t, (0, 0), (.05, .8), (.9, 1), (.98, 0)), CAE + .02, .17)      # silbido de caída
t = t_(.35); pon(sala(filtro(ruido(.35), [300, 5200], 'band') * np.exp(-t * 26) + np.sin(tau * 105 * t) * np.exp(-t * 20), .8, .25), CAE + 1.02, .75); pon(filtro(ruido(.35), [500, 4000], 'band') * np.exp(-t * 30), CAE + 1.17, .25)
for a in (24.0 + 1.25, 26.35, 27.4): t = t_(.42); pon(np.sin(tau * 4350 * t) * (np.sin(tau * 27 * t) > 0) * env(t, (0, 0), (.05, 1), (.35, 1), (.42, 0)), a, .035, .6)
pon(caja(), 28.12, .5, -.2); pon(bombo(), 28.27, .7); pon(caja(), 28.27, .3); t = t_(.9); pon(filtro(ruido(.9), 5200, 'high') * np.exp(-t * 5), 28.46, .42, .3); pon(lee('palmas'), 28.4, .25)
# --- narrador por encima, con la cama agachada ---
for f, a, g, v in (('lucas/v1', .45, 1., 1.07), ('lucas/v2', 9.28, 1.05, 1), ('lucas/v3', 15.7, 1.05, 1), ('lucas/v4', 25.6, 1., 1)):      # la primera deja medio segundo de margen: el fichero puede tardar en decodificarse
    x = filtro(lee(f, v), 90, 'high'); x /= np.abs(x).max(); x = np.tanh(x * 2.6) / np.tanh(2.6); pon(sala(x, .9, .09), a, g * .74, donde=voz)
e = np.sqrt(filtro((voz ** 2).mean(1), 6, o=1).clip(0)); duck = 1 - .50 * np.clip(e / .16, 0, 1); mezcla = filtro(mezcla, 28, 'high') * duck[:, None] * .62 + voz; mezcla[:, :] = np.tanh(mezcla * 1.05) * .82; f = np.ones(N); f[-int(.35 * SR):] = np.linspace(1, 0, int(.35 * SR)); mezcla *= f[:, None]
if __name__ == '__main__':
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-b:a', '128k', SAL], input=mezcla.astype(np.float32).tobytes(), check=True); print(os.path.getsize(SAL) // 1024, 'KB', round(len(mezcla) / SR, 2), 's')
