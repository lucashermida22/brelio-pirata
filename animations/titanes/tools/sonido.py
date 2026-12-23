#!/usr/bin/env python3
"""Efectos de «Ataque a la pachanga»: media/titanes/efectos.mp3 (una tira) y animations/titanes/mapa-sonido.js.

Sin voces. Síntesis propia (hojas por modos de vibración excitados con ruido, gargantas por formantes, ruido
filtrado) mezclada con texturas de las tomas de «Noche de Selecciones» (viento, petardos, chapoteo, respiración…;
nada de público). La sala no va grabada: la pone el bus de eco de sonido.js. Uso: python3 sonido.py
Necesita numpy, scipy y ffmpeg.
"""
import json, os, re, subprocess
import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, uniform_filter1d
SR = 44100; tau = 2 * np.pi; AQ = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(AQ, '..', '..', '..'))
MED = os.path.join(RAIZ, 'media'); BAR = 1.6552; r = np.random.default_rng(145)

# ---------- utilidades ----------
def n(s): return int(round(s * SR))
def tt(s): return np.arange(n(s)) / SR
def db(x): return 10 ** (x / 20)
def st(x): return x if x.ndim == 2 else np.stack([x, x], 1)
def mono(x): return x if x.ndim == 1 else x.mean(1)
def ru(s, c=1): return r.standard_normal(n(s)) if c == 1 else r.standard_normal((n(s), 2))
def f_(x, f, tipo='low', o=2): return signal.sosfilt(signal.butter(o, f, tipo, fs=SR, output='sos'), x, axis=0)
def env(t, *K): return np.interp(t, [k[0] for k in K], [k[1] for k in K])
def e2(x, e): return x * (e if x.ndim == 1 else e[:, None])
def fase(f): return np.cumsum(f) / SR * tau
def uno(x): return x / (np.abs(x).max() + 1e-9)
def sat(x, k): return np.tanh(uno(x) * k) / np.tanh(k)
def suma(*P):                       # (sonido, instante, volumen[, posición])
    P = [(st(p[0]), n(p[1]), p[2], p[3] if len(p) > 3 else 0) for p in P]; y = np.zeros((max(i + len(x) for x, i, _, _ in P), 2))
    for x, i, g, p in P: y[i:i + len(x)] += x * g * np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * 1.414
    return y
def barrido(x, f, q=2.):            # resonador cuya frecuencia se mueve
    if x.ndim == 2: return np.stack([barrido(x[:, i], f, q) for i in (0, 1)], 1)
    y = np.zeros_like(x); z = np.zeros(2)
    for i in range(0, len(x), 128): b, a = signal.iirpeak(float(np.clip(f[i], 30, 18000)), q, fs=SR); y[i:i + 128], z = signal.lfilter(b, a, x[i:i + 128], zi=z)
    return y
def tono(x, k):                     # cambia de velocidad (k<1: más grave y más largo)
    m = int(len(x) / k); i = np.arange(m) * k; return np.stack([np.interp(i, np.arange(len(x)), st(x)[:, c]) for c in (0, 1)], 1)
def bucle(x, s, c=.6):              # bucle sin costura: la cola se funde con lo de antes del principio
    L, c = n(s), n(c); x = st(x); y = x[c:c + L].copy(); k = np.linspace(0, np.pi / 2, c)[:, None]; y[-c:] = y[-c:] * np.cos(k) + x[:c] * np.sin(k); return y
def tomas():                        # tiras de Selecciones, ya cortadas por su mapa
    s = open(os.path.join(RAIZ, 'animations/selecciones/audio/mapa.js')).read(); T = {}
    for nom, tira, a, d in re.findall(r'"(\w+)": \{\s*"tira": "(\w+)",\s*"ini": ([\d.]+),\s*"dur": ([\d.]+)', s): T[nom] = (tira, float(a), float(d))
    B = {k: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{MED}/selecciones/{k}.mp3', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float) for k in ('ambientes', 'efectos')}
    return lambda k: uno(B[T[k][0]][n(T[k][1]):n(T[k][1] + T[k][2])])
toma = tomas()

# ---------- piezas ----------
def hoja(s, f0=900, dur=1., br=.6):
    """respuesta de una hoja de acero: modos de flexión (k²) y de torsión (k), con batidos; los agudos mueren antes"""
    t = tt(s); y = np.zeros((len(t), 2)); fs = [f0 / 3.4 * ((2 * i + 3) / 3) ** 1.92 for i in range(14)] + [f0 * .83 * (i + 1) ** 1.04 for i in range(14)]
    for f in fs:
        f *= r.uniform(.96, 1.04)
        if f > 16500 or f < f0 * .3: continue
        d = (2.2 + (f / 1700) ** 1.1 + 5 * max(0, 1 - f / f0)) / dur * r.uniform(.8, 1.5); a = r.uniform(.35, 1) * min(1, (f / f0) ** 1.5) * max(1, f / f0) ** (br - 1)
        for c in (0, 1): y[:, c] += a * np.sin(tau * f * (1 + r.uniform(-.0016, .0016)) * t + r.uniform(0, 6)) * np.exp(-t * d)
    return uno(y)
def tin(s=1.2, f0=900, dur=1., br=.6):   # golpe de hoja: chasquido + canto
    t = tt(.03); return suma((hoja(s, f0, dur, br), 0, .8), (f_(ru(.03), 3000, 'high') * np.exp(-t * 160), 0, .35))
def rasca(s, e, f0=1500, br=.8):         # acero contra acero: el ruido del roce, a tirones, hace cantar dos hojas que cambian de apoyo
    x = ru(s, 2) * (np.abs(f_(ru(s), 60)) * 14 + .2)[:, None]; t = tt(s); y = np.zeros((n(s), 2)); m = 4
    for j in range(m):
        h = hoja(.12, f0 * r.uniform(.78, 1.3), .35, br); v = np.clip(1 - np.abs(t / s * (m - 1) - j), 0, 1); y += np.stack([signal.fftconvolve(x[:, c] * e * v, h[:, c])[:n(s)] for c in (0, 1)], 1)
    b = barrido(ru(s, 2), f0 * (2.2 + 1.1 * uno(f_(ru(s), 7))), 2.2); return uno(uno(y) + .55 * uno(e2(b * (np.abs(f_(ru(s), 90)) * 12 + .2)[:, None], e)) + .35 * uno(e2(f_(ru(s, 2), 5000, 'high'), e)))
def grave(s=1., a=170, b=38, v=22, d=5): t = tt(s); q = np.sin(fase(b + (a - b) * np.exp(-t * v))); return (np.tanh(2.6 * q + .5) - .3) * .9 * np.exp(-t * d) * np.minimum(1, t / .002)   # saturado: los armónicos se oyen también en el altavoz de un móvil
def estallido(s, lp, d, k=3): t = tt(s); return np.tanh(uno(f_(ru(s, 2), lp)) * k) * np.exp(-t * d)[:, None]
def humedo(s=.7, f=700, d=8):            # carne: burbujas de ruido resonante
    P = []; t = tt(s)
    for i in range(int(26 * s / .7)): u = r.uniform(.03, .09); q = tt(u); g = r.uniform(.5, 1.7) * f; P.append((barrido(ru(u), g * (1 + 1.2 * q / u), 5) * np.hanning(len(q)), (s - .1) * r.random() ** 2.2, r.uniform(.3, 1), r.uniform(-.7, .7)))
    return uno(suma((uno(suma(*P)), 0, 1), (e2(uno(f_(ru(s, 2), [180, 2400], 'band')), np.exp(-t * d) * (1 + .8 * np.sin(tau * 23 * t))), 0, .5)))
def aire(s, f, e, q=1.1, g=1.): return e2(uno(barrido(ru(s, 2), f, q)) * .8 + uno(f_(ru(s, 2), 500)) * .3 * g, e)
def doppler(s, m, f0, f1, ancho, izq, q=1.3):   # algo pasa rozando la cámara en el instante m
    t = tt(s); u = (t - m) / ancho; e = 1 / (1 + u ** 2) ** 1.3; e *= env(t, (0, 0), (.04, 1), (s - .08, 1), (s, 0)); f = f1 + (f0 - f1) / (1 + np.exp(u * 2.2)); p = np.clip(izq * np.tanh(-u * .8), -1, 1)
    y = aire(s, f, e, q); return np.stack([mono(y) * np.cos((p + 1) * np.pi / 4), mono(y) * np.sin((p + 1) * np.pi / 4)], 1) * 1.414
def garganta(s, f0, forms, vib=5, aspera=.5, ro=.5, q=4):
    """cuerdas enormes: pulso irregular + subarmónico + aire, por formantes que se mueven"""
    t = tt(s); f = f0(t) * (1 + .025 * np.sin(tau * vib * t) + .05 * uno(f_(ru(s), 18))); a = signal.sawtooth(fase(f)); b = signal.sawtooth(fase(f * .5) + 1.1); c = signal.sawtooth(fase(f * 1.007 + 3))
    x = (a + .8 * b + .6 * c + ro * ru(s)) * (1 + aspera * signal.sawtooth(fase(f * .25), .5)) * (1 + .5 * uno(f_(ru(s), 45)))
    return uno(sum(barrido(x, fr(t), q) * g for fr, g in forms))
def cascote(s, k, f=900, e=1.6): # piedras que caen
    P = []
    for i in range(k): u = r.uniform(.04, .16); q = tt(u); g = f * r.uniform(.4, 2.6); P.append(((barrido(ru(u), np.full(len(q), g), 3) * 2 + np.sin(tau * g * .6 * q) * .5) * np.exp(-q * r.uniform(30, 70)), (s - .2) * r.random() ** e, r.uniform(.15, 1) * (1 - .5 * i / k), r.uniform(-.8, .8)))
    return uno(suma(*P))
def crujido(s, f=420, k=16):     # madera
    P = []
    for i in range(k): u = r.uniform(.05, .14); q = tt(u); g = f * r.uniform(.6, 3); P.append(((np.sin(tau * g * q) + .6 * np.sin(tau * g * 2.31 * q) + .8 * barrido(ru(u), np.full(len(q), g * 1.6), 4)) * np.exp(-q * 45), (s - .15) * r.random() ** 1.9, r.uniform(.2, 1), r.uniform(-.6, .6)))
    return uno(suma(*P))
def petardo(i, k=.6): return tono(toma(f'petardo{i}'), k)
def corta(x, s, d=.15): x = st(x)[:n(s)].copy(); m = min(len(x), n(d)); x[-m:] *= np.linspace(1, 0, m)[:, None] ** 2; return x

# ---------- efectos: nombre → (sonido, sonoridad máxima en LUFS momentáneos, eco, {bajada de la canción}) ----------
E = {}
def pon(k, x, L=-12, eco=.2, baja=None, bucle=False): E[k] = (st(np.asarray(x)), L, eco, baja, bucle)

# acero
pon('choque', suma((tin(2.6, 640, 1.7, .75), 0, 1, -.3), (tin(2.2, 910, 1.5, .8), .011, .9, .35), (tin(1.4, 1730, 1, .8), .028, .5), (grave(1.3, 230, 34, 20, 6), 0, .75), (estallido(.35, 4200, 20), 0, .9), (corta(petardo(1, .62), 1.8, .8), 0, .55), (rasca(.5, env(tt(.5), (0, 1), (.5, 0)), 2100), .05, .3)), -7.5, .4, [.3, .7])
for i, f in enumerate((1020, 1340, 1190)): pon(f'acero{i + 1}', suma((tin(1.3, f, 1., .75), 0, 1), (tin(.9, f * 1.47, .9, .8), .008, .55), (grave(.25, 320, 90, 30, 16), 0, .5)), -12, .25)
t = tt(1.5); pon('roce', rasca(1.5, env(t, (0, 0), (.12, .8), (.5, .5), (.95, 1), (1.3, .8), (1.5, 0)) * (.75 + .25 * np.sin(tau * 7.3 * t)), 1650), -13, .22)
P = [(tin(1.5, 760, 1.2, .8), 0, 1), (tin(1., 1480, .8, .9), .006, .8), (grave(1., 260, 36, 22, 6.5), 0, .75), (estallido(.25, 6000, 26, 4), 0, 1), (corta(petardo(3, .8), 1.2, .6), 0, .45)]
for i in range(26): a = .06 + 1.7 * r.random() ** 1.5; P.append((tin(.35 + .5 * r.random(), r.uniform(1700, 4200), .7, .7), a, r.uniform(.08, .32) * (1 - .3 * a), r.uniform(-.9, .9)))
pon('rotura', suma(*P), -7.5, .35, [.28, .8])
t = tt(.95); pon('desenfunda', suma((rasca(.62, env(tt(.62), (0, .2), (.1, .5), (.5, 1), (.62, 0)), 1250), 0, .55, -.2), (rasca(.6, env(tt(.6), (0, .2), (.45, 1), (.6, 0)), 1420), .035, .5, .3), (hoja(1.5, 1180, 1.5, .55), .56, .5, -.25), (hoja(1.5, 1390, 1.5, .55), .6, .45, .3)), -12, .25)
pon('funda', suma((rasca(.42, env(tt(.42), (0, .8), (.3, .6), (.42, 0)), 1100, .6), 0, .5), (barrido(ru(.08), np.full(n(.08), 900.), 2) * np.exp(-tt(.08) * 45), .41, 2.2, -.2), (tin(.3, 700, .3, .4), .415, .6), (grave(.2, 200, 80, 30, 22), .42, .9), (barrido(ru(.05), np.full(n(.05), 1500.), 2) * np.exp(-tt(.05) * 70), .52, 1.4, .3)), -13, .15)

# cielo
def rayo():
    P = [(estallido(.12, 9000, 34, 5), 0, 1.2)]
    for i in range(22): P.append((estallido(.05, r.uniform(3000, 11000), 90, 4), .006 + .26 * r.random() ** 1.6, r.uniform(.3, 1), r.uniform(-.9, .9)))
    t = tt(4.6); rod = f_(ru(4.6, 2), 170, o=3) * (np.exp(-t * .8) * (1 + 1.3 * np.abs(uno(f_(ru(4.6), 4)))))[:, None]
    return corta(suma((uno(suma(*P)), 0, 1), (uno(rod), .03, .95), (petardo(2, .42), .02, .8), (petardo(4, .33), .35, .5), (grave(2.2, 110, 26, 9, 1.8), .02, 1)), 4.6, 1.5)
pon('rayo', rayo(), -8.5, .3, [.45, .6])
t = tt(4.5); pon('trueno', f_(suma((e2(f_(ru(4.5, 2), 190, o=3), env(t, (0, 0), (.4, 1), (1, .5), (1.6, .9), (4.5, 0))) * 6, 0, 1), (tono(petardo(4, .4), .8)[:n(4)], .3, .9)), 700), -15, .3)
def bengala():
    t = tt(2.6); return suma((grave(.35, 340, 80, 30, 9), 0, 1), (estallido(.12, 3500, 30), 0, .7), (corta(tono(toma('cohete'), .85), 1.7, .6), .02, .9), (e2(uno(barrido(ru(2.6, 2), 1200 + 2600 * (1 - np.exp(-t * 2)), 4)), np.exp(-t * 1.5)), .02, .6), (corta(toma('crepitar'), 2., 1), .5, .35))
pon('bengala', bengala(), -13, .35)

# titanes
pon('impacto', suma((grave(1.8, 150, 27, 14, 3.4), 0, .9), (estallido(.5, 2400, 12), 0, 1.1), (f_(corta(petardo(3, .5), 2., 1), 90, 'high'), 0, 1.3), (cascote(1.3, 26, 800), .05, .5)), -7.5, .35, [.45, .35])
def pisada(lej=False):
    x = suma((grave(1.9, 92, 23, 11, 3.2), 0, .95), (grave(.5, 190, 60, 26, 9), .0, .7), (estallido(.4, 1500, 14), 0, .7), (f_(corta(petardo(2, .45), 2.2, 1.2), 80, 'high'), 0, 1.2), (e2(f_(ru(1.9, 2), 260), np.exp(-tt(1.9) * 3.2)) * 3, .015, .5), (cascote(1.5, 38, 900, 1.3), .05, .55), (e2(f_(ru(1.6, 2), [500, 3200], 'band'), env(tt(1.6), (0, 0), (.09, 1), (1.6, 0)) ** 2), .03, .16))
    return f_(x, 340, o=2) if lej else x
pon('pisada', pisada(), -8.5, .3); pon('pisada_lejos', corta(pisada(True), 2.2, .8), -16, .45)
def marcha():
    L = 4 * BAR; P = [(np.zeros(n(L + 3.2)), 0, 0)]; fs = [corta(tono(pisada(True), k), 1.7, .8) for k in (.85, 1., 1.15, 1.3)]
    for i in range(16):
        for j in range(3): P.append((fs[r.integers(4)], max(0, i * BAR / 4 + r.normal(0, .035) + j * .07), (1 if i % 4 == 0 else .6) * r.uniform(.35, .8), r.uniform(-.9, .9)))
    y = uno(suma(*P)) ; m = n(L); y[:len(y) - m] += y[m:]; y = y[:m]; ro = uno(bucle(f_(ru(L + .8, 2), [40, 220], 'band'), L)); pi = uno(bucle(cascote(L + 1, 200, 600, 1), L)); return y + ro * .28 + pi * .1
pon('marcha', marcha(), -17, .2, bucle=True)
F = lambda a, *K: (lambda t: a * env(t, *K))
t = tt(3.6); R1 = garganta(3.6, lambda t: 52 * env(t, (0, .8), (.35, 1.7), (1.2, 1.55), (2.4, 1.2), (3.6, .6)), [(F(430, (0, .7), (.4, 1.5), (2, 1.3), (3.6, .7)), 1), (F(1050, (0, .8), (.5, 1.25), (3.6, .8)), .8), (F(2500, (0, 1), (3.6, .85)), .4), (F(170, (0, 1), (3.6, .8)), .7)], 5, .7, .9)
def bestia(g, s, k, e): return corta(suma((e2(sat(g, 3.2), e), 0, 1), (e2(sat(tono(g, .74), 2.6)[:n(s)], e), .02, .75), (e2(tono(toma('respiracion'), .42)[:n(s)], e[:len(tono(toma('respiracion'), .42))]) if s <= 3.6 else np.zeros(9), 0, .5), (e2(uno(f_(ru(s, 2), 90)), e), 0, .75), (e2(uno(f_(ru(s, 2), [1500, 6000], 'band')), e * np.abs(uno(f_(ru(s), 40)))), 0, .3)), s + .3, .4)
pon('rugido', bestia(R1, 3.6, 1, env(t, (0, 0), (.1, .6), (.4, 1), (2., .95), (2.8, .6), (3.6, 0))), -8, .45, [.5, 1.3])
t = tt(2.2); R2 = garganta(2.2, lambda t: 78 * env(t, (0, 1), (.15, 2.1), (.8, 1.8), (2.2, .75)), [(F(620, (0, .8), (.2, 1.5), (2.2, .7)), 1), (F(1500, (0, 1), (.3, 1.3), (2.2, .8)), .9), (F(3100, (0, 1), (2.2, .9)), .5)], 8, .9, 1.1)
pon('rugido2', bestia(R2, 2.2, 1, env(t, (0, 0), (.04, .9), (.2, 1), (1.1, .8), (2.2, 0))), -8.5, .45, [.6, .6])
t = tt(2.4); pon('gemido', suma((e2(garganta(2.4, lambda t: 88 * env(t, (0, .8), (.5, 1.15), (2.4, .7)), [(F(380, (0, .8), (.8, 1.2), (2.4, .7)), 1), (F(760, (0, 1), (2.4, .8)), .6), (F(2200, (0, 1), (2.4, 1)), .12)], 3, .35, .35), env(t, (0, 0), (.35, 1), (1.6, .7), (2.4, 0))), 0, 1), (e2(uno(f_(ru(2.4, 2), 140)), env(t, (0, 0), (.4, 1), (2.4, 0))), 0, .4)), -13, .5)
def jadeo():
    L = 4 * BAR; P = [(np.zeros(n(L)), 0, 0)]; b = tono(toma('respiracion'), .5); b = corta(b, 6.2, .6)
    P.append((b, .1, .8, -.3))
    for i in range(6):
        s = r.uniform(.9, 1.3); u = tt(s); g = garganta(s, lambda t: r.uniform(62, 84) * env(t, (0, .9), (.3, 1.1), (s, .8)), [(F(340 * r.uniform(.8, 1.3), (0, .8), (.4, 1.2), (s, .8)), 1), (F(900, (0, 1), (s, .9)), .5)], 4, .6, 1.6)
        P.append((g * np.sin(np.pi * u / s) ** 1.4, i * (L - 1.4) / 5, r.uniform(.4, .9), r.uniform(-.8, .8)))
    return corta(suma(*P), L, .1)
pon('jadeo', jadeo(), -19, .4, bucle=True)
def desplome():
    p = corta(tono(toma('tropezon'), .5), 2.2, .8); return suma((p, 0, .8), (grave(2.2, 105, 22, 9, 2.8), .10, .95), (estallido(.6, 1700, 9), .10, .9), (f_(corta(petardo(1, .5), 2.4, 1.2), 80, 'high'), .10, 1.2), (cascote(2.2, 52, 750, 1.5), .16, .6), (humedo(.6, 480), .1, .5), (grave(1.2, 80, 26, 12, 4), .62, .5), (e2(f_(ru(2.4, 2), [300, 2600], 'band'), env(tt(2.4), (0, 0), (.25, 1), (2.4, 0)) ** 2), .12, .22))
pon('desplome', desplome(), -8, .35, [.6, .35])
t = tt(1.3); pon('manotazo', suma((doppler(1.3, .55, 620, 190, .2, 1, .9), 0, 1), (e2(uno(f_(ru(1.3, 2), 150)), np.exp(-((t - .55) / .17) ** 2)), 0, .9)), -10.5, .25)

# vapor
def vapor(s, e, lo=900, hi=9500):
    x = f_(ru(s, 2), [lo, hi], 'band') + .5 * barrido(ru(s, 2), 2600 + 900 * uno(f_(ru(s), 3)), 1.2) + 2.4 * f_(ru(s, 2), 320); return e2(uno(x), e * (1 + .25 * uno(f_(ru(s), 9))))
t = tt(3.4); pon('vapor', suma((vapor(3.4, env(t, (0, 0), (.02, 1), (.35, .6), (1.4, .34), (3.4, 0))), 0, 1), (corta(tono(toma('llama'), .8), 2.6, 1), 0, .35), (grave(.5, 120, 45), 0, .5)), -12, .2)
t = tt(3.6); fz = uno((r.random(len(t)) > .9965) * r.standard_normal(len(t))); pon('evapora', suma((vapor(3.6, env(t, (0, 0), (.7, .8), (1.3, 1), (3.6, 0)) ** 1.3, 1400, 12000), 0, 1), (e2(f_(fz, [1500, 9000], 'band'), env(t, (0, .2), (1, 1), (3.4, 0))) * 2.2, 0, .5), (corta(toma('crepitar'), 2.8, 1.4), .3, .3)), -15, .25)

# equipo de maniobras
pon('gancho', suma((estallido(.07, 7000, 60, 4), 0, .9), (grave(.22, 420, 110, 40, 18), 0, 1), (tin(.4, 1500, .4, .6), .004, .5), (corta(tono(toma('cohete'), 1.5), .7, .5), .01, .5), (aire(.75, 6200 * np.exp(-tt(.75) * 3) + 900, np.exp(-tt(.75) * 4.5), 2.2), .015, .9), (rasca(.6, np.exp(-tt(.6) * 4), 2600), .02, .25)), -11, .22)
pon('clava_piedra', suma((estallido(.06, 5000, 70, 4), 0, 1), (tin(.7, 1650, .8, .7), 0, .7), (grave(.3, 260, 75, 34, 15), 0, 1.1), (cascote(.8, 18, 1300), .02, .45)), -12, .35)
pon('clava_carne', suma((humedo(.5, 620, 12), 0, 1), (grave(.3, 210, 62, 30, 13), 0, 1.1), (tin(.3, 1300, .4, .5), 0, .22), (estallido(.05, 2200, 70), 0, .7)), -12.5, .15)
def carrete(s, f, e):               # torno: zumbido del motor, clics de trinquete y cable que silba
    p = fase(f); y = signal.sawtooth(p) * .35 + signal.square(p * .5) * .2; y = f_(y, [220, 3800], 'band'); c = np.maximum(0, np.sin(p / 6)) ** 30 * ru(s); return e2(suma((uno(y), 0, .5), (uno(f_(c, 1800, 'high')), 0, .6), (uno(barrido(ru(s, 2), f * 9, 6)), 0, .55)), e)
t = tt(1.4); pon('cable', suma((carrete(1.4, 170 + 420 * np.minimum(1, t / .5) ** .7, env(t, (0, 0), (.05, 1), (1.05, .8), (1.4, 0))), 0, 1), (tin(.25, 1700, .4), 1.3, .3)), -14, .15)
L = 2.; pon('cable_bucle', bucle(carrete(L + .6, 560 + 14 * np.sin(tau * 1.5 * tt(L + .6)), np.ones(n(L + .6))), L, .5), -19, .12, bucle=True)
def gas(s, e, sube=1.): t = tt(s); return suma((estallido(.05, 6000, 60, 3), 0, .5), (e2(uno(barrido(ru(s, 2), 2300 + 3200 * sube * np.minimum(1, t / .5), .8)) + .5 * uno(f_(ru(s, 2), 5000, 'high')) + .55 * uno(f_(ru(s, 2), 260)), e), 0, 1), (corta(tono(toma('llama'), 1.25), min(s, 1.7), .5), 0, .3))
t = tt(.75); pon('gas', gas(.75, env(t, (0, 0), (.012, 1), (.2, .6), (.75, 0))), -12, .15)
t = tt(2.4); pon('gas_largo', gas(2.4, env(t, (0, 0), (.02, 1), (.4, .75), (1.5, .7), (2.4, 0)), .8), -12.5, .18)
for i, (s, m, a, b, w, iz) in enumerate(((.95, .36, 3000, 1050, .085, 1), (1.15, .48, 2200, 800, .12, -1), (.8, .3, 4000, 1500, .065, 1))):
    pon(f'pasada{i + 1}', suma((doppler(s, m, a, b, w, iz), 0, 1), (doppler(s, m, a * 2.6, b * 2.4, w * .7, iz, 3), 0, .4), (doppler(s, m, 520, 300, w * 1.4, iz, 1), 0, .5)), -12.5, .18)

# tajos
pon('carne', suma((humedo(.95, 560, 7), 0, 1), (corta(tono(toma('chapoteo'), .8), 1., .5), .02, .55), (grave(.5, 150, 48, 22, 9), 0, .9)), -10.5, .15)
for i, (a, f) in enumerate(((3800, 1180), (3000, 980), (4600, 1420))):
    q = tt(.34); pon(f'tajo{i + 1}', suma((doppler(.34, .11, a * 1.5, a * .6, .045, 1 - 2 * (i % 2), 1.6), 0, .8), (rasca(.16, np.exp(-tt(.16) * 14), f * 1.7), .09, .45), (hoja(.9, f, 1., .5), .09, .3), (humedo(.55, 640 + 90 * i, 10), .10, 1), (grave(.3, 190, 60, 28, 13), .10, .9), (estallido(.04, 3500, 80), .098, .7)), -10.5, .2)
t = tt(1.7); pon('chorro', suma((e2(uno(barrido(ru(1.7, 2), 900 + 700 * np.exp(-t * 3) + 260 * uno(f_(ru(1.7), 13)), 1.6)), env(t, (0, 0), (.03, 1), (.5, .7), (1.7, 0)) * (1 + .5 * uno(f_(ru(1.7), 16)))), 0, 1), (corta(tono(toma('chapoteo'), 1.1), 1.5, .5), .25, .5), (humedo(1.5, 900, 4), .1, .5)), -14, .15)

# escenario
pon('madera', suma((corta(tono(toma('ataud'), .75), 1.4, .6), 0, .8), (crujido(1.3, 420, 26), 0, 1), (grave(.5, 180, 55, 24, 9), 0, .9), (estallido(.12, 2600, 32), 0, .6)), -11, .3)
pon('piedra', suma((estallido(.25, 3000, 18), 0, 1), (grave(1.2, 130, 32, 16, 4.5), 0, .7), (corta(petardo(4, .6), 1.8, 1), 0, .6), (cascote(2., 64, 1000, 1.5), .02, 1.1), (cascote(1.6, 14, 320, 1.2), .1, .6)), -9.5, .35)
def campana():
    t = tt(4.2); y = np.zeros((len(t), 2)); f = 196
    for k, a, d in ((.5, .7, .55), (1, 1, .8), (1.19, .8, 1.), (1.5, .5, 1.3), (2, .9, 1.5), (2.52, .4, 2.2), (2.66, .35, 2.4), (3.01, .4, 2.8), (4.17, .3, 4), (5.43, .22, 5.5), (6.8, .15, 7)):
        for c in (0, 1): y[:, c] += a * np.sin(tau * f * k * (1 + (c - .5) * .0016) * t + k) * np.exp(-t * d) * (1 + .15 * np.sin(tau * (.8 + .4 * k) * t))
    return corta(suma((uno(y), 0, 1), (estallido(.03, 4200, 110), 0, .4)), 4.2, 1.2)
pon('campana', campana(), -15, .5)
pon('viento', bucle(np.concatenate([toma('viento'), toma('viento')])[n(.0):n(7.0)] * 1. + .35 * uno(barrido(ru(7., 2), 480 + 260 * np.sin(tau * tt(7.) / 3.2), 5)), 6.2, .8), -19, .1, bucle=True)
def tela(s, k, f=1400):
    P = []
    for i in range(k): u = r.uniform(.05, .11); q = tt(u); P.append((barrido(ru(u), np.full(len(q), f * r.uniform(.5, 1.6)), 1.2) * np.exp(-q * 40) * np.minimum(1, q / .004), i * s / k * r.uniform(.85, 1.1), r.uniform(.4, 1), r.uniform(-.5, .5)))
    return uno(f_(suma(*P), 6000)) + .0
pon('capa', suma((tela(.9, 9), 0, 1), (aire(1., 700 + 300 * np.sin(tau * 3 * tt(1.)), np.sin(np.pi * tt(1.)) ** 1.5, .9), 0, .4)), -16, .15)
pon('botas', suma((grave(.35, 170, 58, 30, 12), 0, 1.2), (corta(tono(toma('paso'), .85), .5, .2), 0, 1), (grave(.3, 150, 60, 30, 14), .07, .8), (corta(tono(toma('paso'), .95), .45, .2), .07, .7), (cascote(.7, 14, 1700), .03, .25), (tela(.4, 4), .05, .3)), -12, .3)
pon('saludo', suma((grave(.3, 180, 72, 34, 16), 0, .8), (estallido(.09, 1500, 40), 0, 1), (tela(.35, 4, 1000), 0, .7), (tin(.25, 2100, .3), .01, .1)), -12, .35)

# tensión
def latido():
    y = []
    for a, g, f in ((0, 1, 50), (.2, .62, 62)): u = tt(.42); y.append((np.sin(fase(f + f * 1.1 * np.exp(-u / .03))) * np.exp(-u / .085) * (1 - np.exp(-u / .003)) + f_(ru(.42), 200) * np.exp(-u / .03) * 1.2, a, g))
    return sat(suma(*y), 2.2)
pon('latido', latido(), -13, .12)
def silencio():     # todo se apaga: caída grave, oídos que zumban y sala vacía
    t = tt(3.2); z = sum(a * np.sin(tau * f * t + f) for f, a in ((3150, 1), (3163, .7), (4720, .25))) * env(t, (0, 0), (.12, 1), (1.4, .5), (3.2, 0)); return suma((uno(z), 0, .22), (e2(uno(f_(ru(3.2, 2), 110)), env(t, (0, 0), (.2, 1), (2.2, .6), (3.2, 0))), 0, .5), (grave(1.4, 95, 24, 4, 2.6), 0, .9))
pon('silencio', silencio(), -15, .1, [.25, 1.2])
t = tt(1.4); k = (t / 1.4) ** 2.6; pon('subida', suma((e2(uno(barrido(ru(1.4, 2), 500 + 6500 * k, 1.6)), k), 0, 1), (e2(hoja(1.4, 1000, 9, .5)[::-1], k), 0, .35), (np.sin(fase(50 + 90 * k)) * k, 0, .6)), -13, .2)

# huevos
t = tt(.5); pon('ascua', f_(uno((r.random(len(t)) > .996) * r.standard_normal(len(t))), 1200, 'high') * np.exp(-t * 3), -20, .1)
pon('pop', suma(*[(e2(barrido(ru(.05), np.full(n(.05), 700. + 130 * i), 7) * 6 + np.sin(fase(260 + 90 * i + 900 * tt(.05) / .05)) * .5, np.exp(-tt(.05) * 60)), .085 * i + .05 * r.random(), .7, r.uniform(-.7, .7)) for i in range(8)]), -14, .2)
pon('balon', suma((toma('balon'), 0, 1), (grave(.3, 260, 105, 30, 18), 0, .4), (estallido(.05, 2600, 60), 0, .5)), -12, .2)
def trompa(m, s):
    t = tt(s); y = 0
    for d in (-.004, .0, .0037, .5, ): f = 440 * 2 ** ((m - 69) / 12) * ((1 + d) if d < .4 else .5) * (1 + .004 * np.sin(tau * 5 * t) * np.minimum(1, t / .4) - .02 * np.exp(-t * 30)); y = y + signal.sawtooth(fase(f) + r.uniform(0, 6))
    e = env(t, (0, 0), (.05, 1), (.16, .75), (s - .1, .8), (s, 0)); return e2(np.stack([f_(barrido(y, 500 + 1500 * e, .6), 4200)] * 2, 1), e) * .5
pon('fanfarria', suma(*[(trompa(m, d), a, 1, p) for m, a, d, p in ((50, 0, .3, -.3), (50, .3, .15, .3), (57, .45, .55, 0), (55, 1.0, .3, -.3), (57, 1.3, .3, .3), (62, 1.6, 1.4, .2), (57, 1.6, 1.4, -.2), (50, 1.6, 1.4, 0))], (grave(.8, 120, 40), 0, .9), (grave(1.2, 120, 34), 1.6, 1.2)), -12, .35)
def baile():        # 16 negras a 145: bombo, palmas y un bajo de trompas; el pie lo ponen los titanes
    B0 = 60 / 145; P = [(np.zeros(n(16 * B0)), 0, 0)]
    for i in range(16):
        P.append((grave(.45, 160, 46, 30, 9), i * B0, 1.3)); P.append((e2(f_(ru(.05, 2), 6500, 'high'), np.exp(-tt(.05) * 70)), (i + .5) * B0, .3))
        if i % 2: P += [(estallido(.12, 2400, 38), i * B0 + d, .3, p) for d, p in ((0, -.4), (.012, .4), (.021, 0))]
    for i, m in enumerate([38, 0, 41, 43, 0, 41, 38, 36, 38, 0, 45, 43, 41, 0, 36, 38] * 2):
        if m: P.append((trompa(m, .2) , i * B0 / 2, .8, .15 * (-1) ** i))
    return suma(*P)[:n(16 * B0)]
pon('baile', baile(), -11, .1)

# ---------- nivelado y tira ----------
def pondera(x):     # ponderación K (BS.1770)
    x = signal.resample_poly(np.pad(x, ((0, n(.4)), (0, 0))), 160, 147, axis=0); return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0), axis=0)
def moment(x): p = np.cumsum(np.concatenate([[0], (pondera(x) ** 2).sum(1)])); w = 19200; return -.691 + 10 * np.log10(((p[w:] - p[:-w]) / w).max() + 1e-12)
def limita(x, c=db(-1.2), ms=3): w = n(ms / 1000) * 2 + 1; g = np.minimum(1, c / (np.abs(x).max(1) + 1e-9)); return x * uniform_filter1d(minimum_filter1d(g, w), w)[:, None]
y = []; M = {}; a = 0
def mete(x):
    global a
    y.append(x); a += len(x)
clic = np.zeros((n(.3), 2)); clic[n(.05):n(.05) + 8] = .7; mete(clic)      # marca de sincronía: cada navegador recorta el mp3 a su manera
print(f'{"efecto":14}{"dur":>6}{"mom.":>7}{"pico":>7}')
for k, (x, L, eco, baja, bu) in E.items():
    x = f_(x, 24, 'high') if not bu else f_(np.concatenate([x, x]), 24, 'high')[len(x):]
    for _ in range(4): x = limita(x * db(np.clip(L - moment(x), -60, 60)))
    if not bu:
        q = np.abs(x).max(1); fin = len(x) - np.argmax(q[::-1] > db(-50)); x = x[:fin].copy(); m = min(n(.04), fin); x[-m:] *= np.linspace(1, 0, m)[:, None]
    else: mete(x[-n(.12):])
    M[k] = [round(a / SR, 4), round(len(x) / SR, 4), eco] + ([baja] if baja else [1] if bu else []); mete(x); mete(x[:n(.12)] if bu else np.zeros((n(.12), 2))); mete(np.zeros((n(.08), 2)))
    print(f'{k:14}{len(x) / SR:6.2f}{moment(x):7.1f}{20 * np.log10(np.abs(x).max()):7.1f}')
sal = f'{MED}/titanes/efectos.mp3'; os.makedirs(os.path.dirname(sal), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-b:a', '128k', sal], input=np.concatenate(y).astype(np.float32).tobytes(), check=True)
open(os.path.join(AQ, '..', 'mapa-sonido.js'), 'w').write('// Lo escribe tools/sonido.py. nombre: [segundo en la tira, duración, eco, [a cuánto baja la canción, segundos] | 1 si es bucle]\nexport const MARCA = .05;\nexport const MAPA = {\n' + ',\n'.join(f'  {k}: {json.dumps(v)}' for k, v in M.items()) + ',\n};\n')
print(len(E), 'efectos', round(a / SR, 1), 's', os.path.getsize(sal) // 1024, 'KB')
