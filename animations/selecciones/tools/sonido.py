#!/usr/bin/env python3
"""Monta el sonido de «Noche de Selecciones».

Lee las tomas crudas (ElevenLabs) de una carpeta, las recorta, nivela, cierra los bucles y añade lo que se
sintetiza aquí (latido, zumbido de focos, pitido del VAR, graves…). Deja en media/selecciones/ tres músicas sueltas
(himno, victoria, dep: se cambian soltando otro mp3 con el mismo nombre) y tres tiras (ambientes, efectos, narrador)
cuyo índice se escribe en animations/selecciones/audio/mapa.js.

  python sonido.py --crudo ~/raw            # todo
  python sonido.py --crudo ~/raw --solo sfx # solo las tiras

Necesita numpy, scipy, soundfile y ffmpeg.
"""
import argparse, json, os, subprocess, sys
import numpy as np
from scipy import signal
import soundfile as sf

SR = 44100
AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(AQUI, '..', '..', '..'))
MEDIA = os.path.join(REPO, 'media', 'selecciones')
MAPA = os.path.join(REPO, 'animations', 'selecciones', 'audio', 'mapa.js')
CRUDO = os.path.expanduser('~/raw')
rng = np.random.default_rng(7)

# ---------- utilidades ----------
def db(x): return 10 ** (x / 20)
def n(seg): return int(round(seg * SR))
def tt(seg): return np.arange(n(seg)) / SR
def est(x): return x if x.ndim == 2 else np.stack([x, x], 1)
def mono(x): return x if x.ndim == 1 else x.mean(1)

def leer(nombre):
    """toma cruda → estéreo float 44,1 kHz (None si no está)"""
    for ext in ('mp3', 'wav', 'flac', 'ogg'):
        p = os.path.join(CRUDO, f'{nombre}.{ext}')
        if os.path.exists(p):
            r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True)
            return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return None

def filt(x, tipo, f, orden=2):
    return signal.sosfiltfilt(signal.butter(orden, f, tipo, fs=SR, output='sos'), x, axis=0)
def pa(x, f, o=2): return filt(x, 'lowpass', f, o)
def pb(x, f, o=2): return filt(x, 'highpass', f, o)
def pbanda(x, a, b, o=2): return filt(x, 'bandpass', [a, b], o)

def bordes(x, ent=.003, sal=.03):
    x = est(x).copy(); a, b = min(n(ent), len(x)), min(n(sal), len(x))
    if a: x[:a] *= np.linspace(0, 1, a)[:, None] ** 2
    if b: x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None] ** 2
    return x

def recorta(x, umbral=-45, antes=.004, despues=None):
    """quita el silencio inicial (y el final por debajo de `despues` dB)"""
    e = np.abs(x).max(1); pico = e.max() + 1e-9
    i = max(0, np.argmax(e > pico * db(umbral)) - n(antes)); f = len(x)
    if despues is not None: f = len(x) - np.argmax(e[::-1] > pico * db(despues))
    return x[i:f]

def pico(x, d=-1.0): return x * (db(d) / (np.abs(x).max() + 1e-9))

def limita(x, techo=-1.0, ms=4):
    """limitador con anticipación (sin recortes)"""
    c = db(techo); e = np.abs(x).max(1); w = n(ms / 1000) * 2 + 1
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = np.minimum(1, c / (e + 1e-9)); g = minimum_filter1d(g, w); g = uniform_filter1d(g, w)
    return np.clip(x * g[:, None], -c, c)

def lufs(x):
    """sonoridad integrada (ITU-R BS.1770, con puertas)"""
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]
    b2, a2 = [1, -2, 1], [1, -1.99004745483398, .99007225036621]
    y = signal.lfilter(b2, a2, signal.lfilter(b1, a1, signal.resample_poly(est(x), 160, 147, axis=0), axis=0), axis=0)
    w, h = 19200, 4800
    if len(y) < w: y = np.pad(y, ((0, w - len(y)), (0, 0)))
    p = np.array([(y[i:i + w] ** 2).mean(0).sum() for i in range(0, len(y) - w + 1, h)])
    L = -.691 + 10 * np.log10(p + 1e-12); q = p[L > -70]
    if not len(q): return -99.
    r = -.691 + 10 * np.log10(q.mean()) - 10; q = q[-.691 + 10 * np.log10(q) > r]
    return float(-.691 + 10 * np.log10(q.mean()))

def nivela(x, objetivo, techo=-1.0):
    x = est(x); x = x * db(objetivo - lufs(x)); return limita(x, techo)

def bucle(x, seg, cruce=.8):
    """bucle sin costura: la cola se funde (potencia constante) con lo que va antes del principio"""
    x = est(x); L, c = n(seg), n(cruce)
    if len(x) < L + c: L = len(x) - c
    y = x[c:c + L].copy(); k = np.linspace(0, np.pi / 2, c)[:, None]
    # el final de y se funde con lo que precede a x[c]
    y[-c:] = y[-c:] * np.cos(k) + x[:c] * np.sin(k)
    return y

def cierra(x, a, b, c=.05):
    """deja el salto b → a sin costura: justo antes de b se funde con lo que hay justo antes de a"""
    a, b, c = n(a), n(b), n(c); k = np.linspace(0, 1, c)[:, None]; x[b - c:b] = x[b - c:b] * (1 - k) + x[a - c:a] * k; return x

def reverb(x, seg=1.8, mezcla=.3, grave=250, agudo=6500, pre=.012):
    """cola de sala sintética, estéreo"""
    t = tt(seg); ir = rng.standard_normal((len(t), 2)) * (10 ** (-3 * t / seg))[:, None]
    ir = pa(pb(ir, grave), agudo); ir[:n(.004)] *= 0; ir /= np.sqrt((ir ** 2).sum(0)); ir = np.pad(ir, ((n(pre), 0), (0, 0)))
    x = est(x); y = signal.fftconvolve(x, ir, axes=0) * mezcla; y[:len(x)] += x
    return y

def paneo(x, p):
    a = (p + 1) * np.pi / 4; return np.stack([mono(x) * np.cos(a), mono(x) * np.sin(a)], 1) * 1.2

def mete(dst, x, en, g=1.0):
    i = n(en); x = est(x); m = min(len(x), len(dst) - i)
    if m > 0: dst[i:i + m] += x[:m] * g

# ---------- síntesis ----------
def ruido(seg): return rng.standard_normal((n(seg), 2))
def barrido(f0, f1, seg, tau):
    t = tt(seg); f = f1 + (f0 - f1) * np.exp(-t / tau); return np.sin(2 * np.pi * np.cumsum(f) / SR)

def latido():
    """un latido a 72 ppm: un compás de 4 → 4 latidos, encaja con el himno"""
    y = np.zeros((n(60 / 72), 2))
    for en, g, f in ((0, 1, 58), (.21, .62, 72)):
        t = tt(.32); k = barrido(f * 1.9, f, .32, .03) * np.exp(-t / .075) * (1 - np.exp(-t / .003))
        k += pa(ruido(.32)[:, 0], 180) * np.exp(-t / .03) * .5
        mete(y, k, en, g)
    return y

def zumbido():
    """zumbido de red (50 Hz → 100 Hz y armónicos) de los focos, bucle de 4 s exactos"""
    t = tt(4); y = np.zeros((len(t), 2))
    for k, a in ((100, 1), (200, .5), (300, .42), (400, .2), (500, .22), (700, .12), (900, .08), (1300, .05), (2100, .03)):
        for c in (0, 1): y[:, c] += a * np.sin(2 * np.pi * (k * t) + rng.uniform(0, 6.28)) * (1 + .12 * np.sin(2 * np.pi * (.5 + .25 * c) * t + k))
    r = pbanda(np.tile(ruido(4), (3, 1)), 3000, 9000)[len(t):2 * len(t)]
    return y + r * .06 * (1 + np.sin(2 * np.pi * 100 * t))[:, None]

def var():
    """tres notas limpias de aviso de realización"""
    y = np.zeros((n(1.3), 2))
    for i, f in enumerate((1174.66, 1174.66, 1760)):
        d = .11 if i < 2 else .6; t = tt(d)
        s = (np.sin(2 * np.pi * f * t) + .28 * np.sin(4 * np.pi * f * t) + .08 * np.sin(6 * np.pi * f * t)) * np.minimum(1, t / .004)
        s *= np.exp(-t / (.25 if i == 2 else .5)) * np.minimum(1, (d - t) / .012); mete(y, s, i * .16, .8)
    return reverb(y, .7, .12)[:n(1.3)]

def bajon():
    """caída de graves"""
    t = tt(2.6); f = 34 + 150 * np.exp(-t / .55); s = np.sin(2 * np.pi * np.cumsum(f) / SR); s = np.tanh(s * 2.2) * np.exp(-t / .95)
    y = est(pa(s, 900)); y += pa(ruido(2.6), 2500) * (np.exp(-t / .05) * .35)[:, None]
    return y

def tono_re(seg=2.8):
    """peso afinado en re (re-la) para el golpe de cada ficha"""
    t = tt(seg); y = np.zeros((len(t), 2))
    for f, a, tau in ((36.71, 1, .7), (73.42, .85, .55), (110, .35, .45), (146.83, .3, .4), (220, .1, .3), (293.66, .08, .3)):
        for c in (0, 1): y[:, c] += a * np.sin(2 * np.pi * f * (1 + (c * 2 - 1) * .0012) * t) * np.exp(-t / tau)
    y += est(barrido(190, 40, seg, .035) * np.exp(-t / .12)) * 1.1
    return y * np.minimum(1, t / .002)[:, None]

# ---------- reservas: si falta la toma grabada, se sintetiza ----------
def bandas_vivas(seg, centros, ancho=.35, vel=3.0, prof=.8):
    """ruido por bandas con vaivén independiente: la base de una grada"""
    y = np.zeros((n(seg), 2)); t = tt(seg)
    for f, a in centros:
        r = pbanda(ruido(seg), f * (1 - ancho), min(f * (1 + ancho), 20000)); r /= r.std() + 1e-9
        k = max(4, int(seg * vel) + 3)
        for c in (0, 1):
            m = np.interp(t, np.linspace(0, seg, k), rng.uniform(1 - prof, 1, k)); y[:, c] += a * r[:, c] * m
    return y

def voces(seg, cuantas, f0=(110, 330), vocal=((700, 1), (1150, .6), (2700, .25)), largo=(.25, .9), subida=0.0, cuando=None):
    """muchas gargantas: dientes de sierra con vibrato, pasados por formantes"""
    y = np.zeros((n(seg) + n(1.2), 2))
    for _ in range(cuantas):
        d = rng.uniform(*largo); t = tt(d); f = np.exp(rng.uniform(np.log(f0[0]), np.log(f0[1])))
        g = f * (1 + subida * t / d + .012 * np.sin(2 * np.pi * rng.uniform(4, 7) * t + rng.uniform(0, 6)))
        s = signal.sawtooth(2 * np.pi * np.cumsum(g) / SR) * np.sin(np.pi * t / d) ** .7
        en = rng.uniform(0, seg - .05) if cuando is None else max(0, cuando + abs(rng.normal(0, .09)))
        mete(y, paneo(s, rng.uniform(-1, 1)), min(en, seg), rng.uniform(.3, 1) ** 2)
    o = np.zeros_like(y)
    for f, a in vocal: o += pbanda(y, f * .82, f * 1.2) * a
    return o

def helice(seg, golpes, brillo=1.0, turbina=1.0):
    """rotor: golpe de pala, aire modulado y silbido de turbina. `golpes` por segundo; seg*golpes entero = bucle exacto"""
    N = n(seg); y = np.zeros((N, 2)); per = N / (seg * golpes); r = np.tile(ruido(seg), (1, 1)); t = np.arange(N) / SR
    k = int(per * .9); tk = np.arange(k) / SR
    for i in range(int(round(seg * golpes))):
        a = 1 + .12 * ((i % 2) * 2 - 1) + rng.normal(0, .03)
        pala = barrido(150, 42, k / SR, .02)[:k] * np.exp(-tk / .028) * 1.2 + pbanda(rng.standard_normal(k), 180, 1400) * np.exp(-tk / .016) * .55 * brillo
        idx = (int(i * per) + np.arange(k)) % N; y[idx] += (pala * a)[:, None]
    fase = (t * golpes) % 1; aire = pbanda(np.tile(r, (3, 1)), 250, 5000)[N:2 * N]
    y += aire * (.12 + .5 * np.exp(-fase * 5))[:, None] * .42 * brillo
    for f, a in ((2310, .05), (3465, .035), (4620, .018), (6930, .012)):
        f = round(f * seg) / seg
        for c in (0, 1): y[:, c] += turbina * a * np.sin(2 * np.pi * f * t + 1.5 * np.sin(2 * np.pi * t * round(1.3 * seg) / seg) + c)
    return y

def estallido(seg=3, grave=60, cuerpo=.35, chispas=0, tau=.5):
    t = tt(seg); y = ruido(seg) * 0
    y += est(barrido(grave * 4, grave * .6, seg, .05) * np.exp(-t / cuerpo)) * 1.2
    y += pa(ruido(seg), 2600) * (np.exp(-t / .06) + .32 * np.exp(-t / tau))[:, None]
    y += pa(ruido(seg), 350) * (np.exp(-t / (tau * 1.4)) * 1.6)[:, None]
    y += pb(ruido(seg), 2500) * (np.exp(-t / .012) * .5)[:, None]
    if chispas: y += chasquidos(seg, chispas) * (np.clip((t - .25) / .25, 0, 1) * np.exp(-np.clip(t - .5, 0, 9) / .8))[:, None] * .8
    return reverb(np.tanh(y * .9), 1.6, .3)[:n(seg)]

def chasquidos(seg, porseg, f=(2500, 9000)):
    y = np.zeros((n(seg), 2))
    for _ in range(int(seg * porseg)):
        d = rng.uniform(.004, .02); t = tt(d); s = rng.standard_normal(len(t)) * np.exp(-t / (d / 4)); s = signal.lfilter([1, -.85], 1, s)
        mete(y, paneo(s, rng.uniform(-1, 1)), rng.uniform(0, seg - .03), rng.uniform(.1, 1) ** 2)
    return pbanda(y, *f)

def campana(parciales, seg, mz=.35):
    t = tt(seg); y = np.zeros((len(t), 2))
    for f, a, tau in parciales:
        for c in (0, 1): y[:, c] += a * np.sin(2 * np.pi * f * (1 + c * .0008) * t + c) * np.exp(-t / tau)
    y += pb(ruido(seg), 4000) * (np.exp(-t / .004) * .3)[:, None]
    return reverb(y, 1.4, mz)[:n(seg)]

def soplido(seg, f0, f1, pic=.45, q=.5):
    """aire que pasa: paso banda que barre"""
    N = n(seg); t = np.linspace(0, 1, N); r = ruido(seg); y = np.zeros((N, 2)); B = 12
    cen = np.geomspace(min(f0, f1) * .7, max(f0, f1) * 1.4, B); f = np.where(t < pic, f0 * (f1 / f0) ** (t / pic), f1 * (f0 / f1) ** ((t - pic) / (1 - pic)))
    for c in cen: y += pbanda(r, c * .82, min(c * 1.2, 19000)) * np.exp(-(np.log2(f / c) / q) ** 2)[:, None]
    e = np.where(t < pic, (t / pic) ** 2.2, (1 - (t - pic) / (1 - pic)) ** 2); p = np.linspace(-.8, .8, N)
    y *= e[:, None]; return y * np.stack([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)], 1) * 1.4

def pito(seg):
    t = tt(seg); v = np.sin(2 * np.pi * 38 * t); f = 2950 + 90 * v; y = np.sin(2 * np.pi * np.cumsum(f) / SR) + .55 * np.sin(2 * np.pi * np.cumsum(f * 1.062) / SR) + .2 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    e = np.minimum(1, t / .012) * np.minimum(1, (seg - t) / .03) * (.72 + .28 * v)
    return reverb(est(y * e) + pbanda(ruido(seg), 2200, 6000) * e[:, None] * .22, 1.1, .16)

GRADA = ((220, .7), (420, 1), (700, 1), (1100, .8), (1800, .45), (3000, .22), (5200, .08))
def r_grito(seg, hype): return bandas_vivas(seg, GRADA, vel=2 + 2 * hype, prof=.45) * .5 + voces(seg, int(seg * 60), (170, 520), subida=.1)[:n(seg)] * (.25 + .5 * hype)
def r_gol():
    y = r_grito(7, 1); t = tt(7); y *= (np.interp(t, [0, .12, .5, 3, 7], [.05, .8, 1, .8, .35]))[:, None]
    return y + voces(7, 160, (220, 620), subida=.25, cuando=.05, largo=(.8, 2.2))[:n(7)] * .8
def r_uh():
    t = tt(3.5); y = voces(3.5, 260, (110, 300), ((350, 1), (750, .5), (2300, .1)), (1.0, 1.9), -.28, .08)[:n(3.5)]
    return y + bandas_vivas(3.5, GRADA) * .12 * np.exp(-t / 1.6)[:, None] * y.std() * 3
def r_campeones():
    s = 60 / 128; y = np.zeros((n(8 * s * 2), 2))
    for i, f in ((0, 196), (1, 196), (2, 247), (3, 220), (4, 196), (5, 196), (6, 262), (7, 220)):
        for m in (.5, 1, 2): mete(y, voces(s * 1.2, 70, (f * m * .97, f * m * 1.03), ((520, 1), (950, .7), (2500, .2)), (s * .8, s * 1.15), 0, 0), i * s * 2)
    for i in range(16): mete(y, palmada(), i * s, .5)
    return y
def palmada():
    y = np.zeros((n(.4), 2))
    for _ in range(60):
        t = tt(.03); s = pbanda(rng.standard_normal(len(t)), rng.uniform(700, 1100), rng.uniform(2200, 4200)) * np.exp(-t / .006); mete(y, paneo(s, rng.uniform(-1, 1)), abs(rng.normal(.02, .016)), rng.uniform(.2, 1))
    return reverb(y, .9, .3)[:n(.4)]
def r_palmas():
    y = np.zeros((n(4), 2))
    for _ in range(1500):
        t = tt(.02); s = pbanda(rng.standard_normal(len(t)), 700, rng.uniform(1800, 4500)) * np.exp(-t / .005); mete(y, paneo(s, rng.uniform(-1, 1)), rng.uniform(0, 3.9), rng.uniform(.1, 1) ** 2)
    return reverb(y, 1, .3)[:n(4)]
def r_respira():
    y = np.zeros((n(3.4), 2)); t = np.linspace(0, 1, n(1.3)); e = np.sin(np.pi * t) ** 1.4
    mete(y, pbanda(ruido(1.3), 900, 4200) * e[:, None], .05, .8); mete(y, pbanda(ruido(1.3), 350, 2400) * e[:, None], 1.65, 1.1); return y
def r_seguridad():
    """los de seguridad corriendo detrás de alguien: pitidos cortos y nerviosos de dos silbatos"""
    y = np.zeros((n(3), 2))
    for t, d, p, g in ((0, .12, -.2, 1), (.19, .12, -.2, 1), (.38, .55, -.2, 1), (.62, .1, .6, .45), (.78, .1, .6, .45), (1.12, .13, -.1, .9), (1.3, .5, -.1, .9), (1.5, .3, .6, .45)): mete(y, paneo(pito(d), p), t, g)
    return y[:n(2.6)]
def r_chapoteo():
    t = tt(1.8); y = pbanda(ruido(1.8), 350, 6500) * (np.exp(-t / .1) + .35 * np.exp(-((t - .28) / .12) ** 2) + .12 * np.exp(-t / .6))[:, None]
    for _ in range(46):                                            # gotas y burbujas
        d = rng.uniform(.03, .09); x = tt(d); f = rng.uniform(350, 1500); s = np.sin(2 * np.pi * np.cumsum(f * (1 + rng.uniform(.3, 1.2) * x / d)) / SR) * np.sin(np.pi * x / d) ** 2; mete(y, paneo(s, rng.uniform(-.8, .8)), rng.gamma(2, .22), rng.uniform(.05, .32))
    mete(y, est(barrido(140, 55, .3, .06) * np.exp(-tt(.3) / .07)), 0, .9); return y
def r_pato():
    y = np.zeros((n(.9), 2))
    for t0, d, a, b, g in ((0, .17, 820, 1330, 1), (.2, .26, 1250, 640, .85)):
        t = tt(d); f = a + (b - a) * (t / d) ** .7; s = signal.sawtooth(2 * np.pi * np.cumsum(f * (1 + .03 * np.sin(2 * np.pi * 70 * t))) / SR); s = pbanda(s, 900, 1700) + pbanda(s, 2400, 4200) * .8 + pbanda(rng.standard_normal(len(t)), 1500, 6000) * .12; mete(y, est(s * np.sin(np.pi * t / d) ** .5), t0, g)
    return y
def r_tropezon():
    """arrastra el pie, manotea y al suelo"""
    y = np.zeros((n(1.6), 2)); t = tt(.22); mete(y, pbanda(ruido(.22), 500, 3500) * (np.sin(np.pi * t / .22) ** 2)[:, None], 0, .6)
    t = tt(.34); mete(y, est(np.sin(2 * np.pi * np.cumsum(300 + 620 * (t / .34)) / SR) * np.sin(np.pi * t / .34)), .14, .3)
    for t0, g in ((.52, 1), (.66, .45)): t = tt(.3); mete(y, est(barrido(150, 48, .3, .03) * np.exp(-t / .07)) * 1.6 + pbanda(ruido(.3), 200, 1800) * np.exp(-t / .03)[:, None], t0, g)
    t = tt(.5); mete(y, pbanda(ruido(.5), 700, 5000) * np.exp(-t / .16)[:, None], .7, .35); return y
def r_ooh():
    t = tt(3.2); y = voces(3.2, 240, (130, 340), ((420, 1), (820, .6), (2400, .12)), (1.1, 2.0), .16, .06)[:n(3.2)]; return y + bandas_vivas(3.2, GRADA) * .12 * np.exp(-t / 1.4)[:, None] * y.std() * 3
def r_risa():
    y = np.zeros((n(4.2), 2)); o = np.zeros_like(y)
    for _ in range(85):                                            # cada uno con su «ja, ja, ja»: ritmo, tono y aguante
        f = np.exp(rng.uniform(np.log(130), np.log(420))); v = rng.uniform(4.3, 6.4); t0 = abs(rng.normal(.1, .35)); p = rng.uniform(-1, 1); g = rng.uniform(.2, 1) ** 2; k = int(rng.uniform(5, 15))
        for i in range(k):
            d = rng.uniform(.075, .11); t = tt(d); s = signal.sawtooth(2 * np.pi * np.cumsum(f * (1.12 - .25 * t / d) * (1 - .3 * i / k)) / SR) + rng.standard_normal(len(t)) * .7 * np.exp(-t / .02); mete(y, paneo(s * np.sin(np.pi * t / d), p), min(4, t0 + i / v), g * (1 - .6 * i / k))
    for q, a in ((760, 1), (1300, .75), (2700, .3)): o += pbanda(y, q * .82, q * 1.2) * a
    return o
def r_bocina():
    t = tt(2.6); y = sum(signal.sawtooth(2 * np.pi * f * t + i) * a for i, (f, a) in enumerate(((233, 1), (311, .8), (466, .4), (235, .7)))); y = pa(y, 2600) * np.minimum(1, t / .03) * np.minimum(1, (2.6 - t) / 1.0) ** 1.5
    return reverb(np.tanh(y * .8), 2.4, .4)[:n(3)]
def r_balon():
    t = tt(.5); return est(barrido(230, 62, .5, .03) * np.exp(-t / .07)) * 1.3 + pbanda(ruido(.5), 500, 3500) * (np.exp(-t / .009) * .9)[:, None] + pa(ruido(.5), 400) * (np.exp(-t / .04) * .8)[:, None]
def r_red():
    t = tt(1.2); y = pbanda(ruido(1.2), 900, 6500) * (np.minimum(1, t / .015) * np.exp(-t / .16) + .3 * np.exp(-((t - .32) / .1) ** 2))[:, None]
    return y + est(barrido(120, 55, 1.2, .04) * np.exp(-t / .08)) * .7 + chasquidos(1.2, 90, (1500, 6000)) * np.exp(-t / .25)[:, None]
def flash():
    y = np.zeros((n(.35), 2))
    for en, g, f in ((0, 1, 3800), (.045, .7, 2600), (.075, .5, 5200)):
        t = tt(.03); mete(y, pbanda(rng.standard_normal(len(t)), f * .6, f * 1.6) * np.exp(-t / .005), en, g)
    t = tt(.3); mete(y, np.sin(2 * np.pi * (5200 + 5200 * t) * t) * .03 * np.exp(-t / .12), .05); return y
def r_flashes():
    y = np.zeros((n(3), 2))
    for i in range(26): mete(y, paneo(flash(), rng.uniform(-1, 1)), rng.beta(1.4, 1.9) * 2.6, rng.uniform(.25, 1))
    return reverb(y, .8, .15)[:n(3)]
def r_llama():
    t = tt(2.4); e = np.minimum(1, t / .05) * np.interp(t, [0, .1, .9, 2.4], [1, 1, .55, 0]); y = pa(ruido(2.4), 1400) * (1 + .5 * np.interp(t, np.arange(0, 2.45, .03), rng.uniform(-1, 1, 82)))[:, None] * 1.3 + pbanda(ruido(2.4), 1500, 7000) * .3
    return y * e[:, None] + est(barrido(140, 38, 2.4, .08) * np.exp(-t / .25)) * 1.1
def r_cohete():
    t = tt(1.7); f = 900 + 1900 * t; y = est(np.sin(2 * np.pi * np.cumsum(f + 60 * np.sin(2 * np.pi * 23 * t)) / SR) * .22) + pbanda(ruido(1.7), 1200, 7000) * .5
    y *= (np.minimum(1, t / .02) * np.exp(-t / .75))[:, None]; return y + est(barrido(200, 60, 1.7, .03) * np.exp(-t / .06)) * .9
def r_confeti():
    t = tt(2.2); return est(barrido(300, 60, 2.2, .025) * np.exp(-t / .07)) * 1.2 + pa(ruido(2.2), 5000) * (np.exp(-t / .05))[:, None] + pbanda(ruido(2.2), 3000, 9000) * (np.exp(-((t - .8) / .55) ** 2) * .09)[:, None] + chasquidos(2.2, 120, (3000, 9000)) * (np.exp(-((t - .9) / .5) ** 2) * .3)[:, None]
def r_focos():
    y = np.zeros((n(3.2), 2)); t = tt(3); s = signal.sawtooth(2 * np.pi * np.cumsum(20 + 220 * np.exp(-t / .55)) / SR); s = pa(s, 1500) * np.exp(-t / .9) * .5
    mete(y, s, .1)
    for en, g in ((0, 1), (.12, .5), (.55, .7), (.62, .4)): tk = tt(.5); mete(y, est(barrido(320, 70, .5, .02) * np.exp(-tk / .05)) * 1.3 + pbanda(ruido(.5), 700, 4000) * (np.exp(-tk / .02) * .8)[:, None], en, g)
    return reverb(y, 2.4, .35)[:n(3.6)]
def r_ataud():
    t = tt(1.2); y = est(barrido(170, 68, 1.2, .02) * np.exp(-t / .09)) * 1.2 + pbanda(ruido(1.2), 250, 1300) * (np.exp(-t / .03))[:, None]
    for f, a in ((212, .4), (377, .3), (590, .18)): y += est(np.sin(2 * np.pi * f * t) * np.exp(-t / .07) * a)
    return reverb(y, .9, .18)[:n(1.2)]
def r_paso():
    t = tt(.45); return est(barrido(120, 48, .45, .02) * np.exp(-t / .05)) + pbanda(ruido(.45), 600, 3800) * (np.exp(-t / .03) * .4 + np.exp(-((t - .09) / .04) ** 2) * .16)[:, None]
def r_tacos():
    y = np.zeros((n(6), 2))
    for j in range(5):
        per = 60 / 104 * (1 + j * .013); en = rng.uniform(0, per); p = rng.uniform(-.8, .8)
        while en < 5.9:
            for d in (0, rng.uniform(.03, .055)):
                t = tt(.06); f = rng.uniform(1800, 3200); s = (np.sin(2 * np.pi * f * t) * .4 + pbanda(rng.standard_normal(len(t)), 1200, 6000)) * np.exp(-t / .006) + np.sin(2 * np.pi * 140 * t) * np.exp(-t / .02) * .6
                mete(y, paneo(s, p), en + d, rng.uniform(.4, 1))
            en += per * rng.uniform(.97, 1.03)
    return reverb(y, 1.3, .45)[:n(6)]
def r_subida():
    N = n(4); t = np.linspace(0, 1, N); y = soplido(4, 180, 9000, .985, .7) * 1.5; f = 73.4 * 2 ** (t * 2)
    y += est(pa(signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) + signal.sawtooth(2 * np.pi * np.cumsum(f * 1.007) / SR), 3500) * t ** 2 * .35); return y
def r_ciudad():
    y = pa(ruido(9), 500) * 1.0 + pbanda(ruido(9), 500, 2500) * .12
    t = tt(9); y *= (1 + .2 * np.sin(2 * np.pi * t / 4.3))[:, None]
    for en, f in ((2.1, 392), (2.45, 392), (6.2, 330)): tk = tt(.28); mete(y, reverb(pa(signal.sawtooth(2 * np.pi * f * tk) + signal.sawtooth(2 * np.pi * f * 1.26 * tk), 1500) * np.minimum(1, tk / .02) * np.minimum(1, (.28 - tk) / .05), 2.5, .8), en, .05)
    return y

def r_brillo():
    y = np.zeros((n(2.6), 2))
    for i, f in enumerate((1174.7, 1480, 1760, 2349, 2960, 3520, 4699, 5920)): mete(y, paneo(campana(((f, .5, .8), (f * 2.76, .25, .4)), 2.0), (-1) ** i * .5), i * .055)
    return y

RESERVA = {
    'heli_cerca': lambda: helice(4, 17), 'heli_lejos': lambda: pa(helice(4, 17, .3, .3), 900), 'heli_pasada': lambda: helice(5, 17) * np.exp(-((tt(5) - 1.7) / .8) ** 2)[:, None] + soplido(5, 200, 2500, .36) * .8,
    'viento': lambda: bandas_vivas(9, ((180, 1), (420, .8), (800, .35), (1600, .12)), vel=1.2, prof=.9), 'ciudad': r_ciudad,
    'publico_murmullo': lambda: bandas_vivas(11, GRADA, vel=2.5, prof=.6) * .5 + voces(11, 900, (95, 260), largo=(.12, .5))[:n(11)] * .4, 'publico_rugido': lambda: r_grito(11, .6),
    'publico_uh': r_uh, 'publico_gol': r_gol, 'campeones': r_campeones, 'palmas': r_palmas, 'tunel': lambda: pa(bandas_vivas(9, ((70, 1.4), (160, 1), (350, .5)), vel=2), 420), 'tacos': r_tacos, 'respiracion': r_respira,
    'bocina': r_bocina, 'silbato': lambda: pito(.38), 'silbato_largo': lambda: pito(1.3), 'balon': r_balon, 'red': r_red, 'flashes': r_flashes, 'llama': r_llama, 'cohete': r_cohete,
    'petardo1': lambda: estallido(3, 55, .4, 0, .6), 'petardo2': lambda: estallido(3, 80, .25, 140, .35), 'petardo3': lambda: estallido(3, 45, .5, 60, .8), 'petardo4': lambda: estallido(3.2, 100, .18, 260, .25),
    'crepitar': lambda: chasquidos(3, 240) * np.interp(tt(3), [0, .3, 1.5, 3], [.1, 1, .8, 0])[:, None], 'confeti': r_confeti,
    'grafico1': lambda: soplido(1.1, 300, 5000, .45), 'grafico2': lambda: soplido(1.4, 4500, 220, .5), 'grafico3': lambda: soplido(1.0, 200, 7000, .9)[:n(.95)], 'impacto': lambda: estallido(2.6, 45, .4, 0, .4),
    'focos_off': r_focos, 'ataud': r_ataud, 'paso': r_paso, 'subida': r_subida,
    'silbato_seguridad': r_seguridad, 'chapoteo': r_chapoteo, 'pato': r_pato, 'tropezon': r_tropezon, 'publico_ooh': r_ooh, 'publico_risa': r_risa,
    'copa': lambda: campana(((1318, 1, .5), (2637, .6, .4), (3520, .5, .3), (5274, .4, .25), (7040, .25, .15)), 1.8), 'brillo': r_brillo,
}

# ---------- tiras ----------
# nombre: (tira, bus, eco, volumen, segundos). Volumen: sonoridad de su momento más fuerte (LUFS, ventana de 400 ms)
AMBIENTES = {
    'heli_cerca': ('mundo', 0, -15, 4), 'heli_lejos': ('mundo', 0, -19, 4), 'viento': ('mundo', 0, -21, 7), 'ciudad': ('mundo', 0, -22, 8),
    'publico_murmullo': ('mundo', 0, -19, 9), 'publico_rugido': ('mundo', 0, -15, 9), 'tunel': ('directo', 0, -19, 6), 'tacos': ('directo', .1, -21, 5),
    'zumbido': ('mundo', 0, -28, 2), 'latido': ('directo', 0, -17, 60 / 72), 'respiracion': ('directo', .05, -25, 3.4),
}
EFECTOS = {
    'heli_pasada': ('mundo', .1, -13, 5), 'publico_uh': ('mundo', .1, -15, 3), 'publico_gol': ('mundo', .1, -12, 6.5), 'campeones': ('mundo', .1, -14, 7.5), 'palmas': ('mundo', .1, -18, 3.5),
    'bocina': ('mundo', .4, -15, 2.8), 'silbato': ('mundo', .35, -16, .7), 'silbato_largo': ('mundo', .35, -16, 1.8), 'silbato_final': ('mundo', .35, -16, 3.2),
    'balon': ('directo', .25, -13, .6), 'red': ('directo', .25, -15, 1.2), 'flashes': ('mundo', .05, -21, 3), 'llama': ('mundo', .25, -13, 2.4),
    'cohete': ('mundo', .2, -18, 1.7), 'petardo1': ('mundo', .35, -12, 3), 'petardo2': ('mundo', .35, -12, 3), 'petardo3': ('mundo', .35, -12, 3), 'petardo4': ('mundo', .35, -13, 3), 'crepitar': ('mundo', .2, -20, 3),
    'confeti': ('mundo', .2, -14, 2), 'grafico1': ('directo', 0, -17, 1.2), 'grafico2': ('directo', 0, -18, 1.4), 'grafico3': ('directo', .1, -14, 1.8), 'carta': ('directo', .12, -11, 2.4),
    'focos_off': ('directo', .35, -13, 3.4), 'ataud': ('directo', .15, -14, 1.1), 'paso': ('directo', .1, -19, .45), 'var': ('directo', .1, -17, 1.3),
    'copa': ('directo', .25, -17, 1.6), 'brillo': ('directo', .2, -20, 2.4), 'bajon': ('directo', 0, -13, 2.4), 'subida': ('directo', 0, -15, 3.333),
    # lo que pasa por detrás: alguien invade el campo, el flotador de pato, un batacazo y lo que opina la grada
    'silbato_seguridad': ('mundo', .3, -17, 2.6), 'chapoteo': ('mundo', .12, -15, 1.8), 'pato': ('directo', .15, -16, .9), 'tropezon': ('mundo', .12, -14, 1.6), 'publico_ooh': ('mundo', .1, -14, 3.2), 'publico_risa': ('mundo', .1, -14, 4),
}
NARRADOR = {k: ('voz', .22, -11, None) for k in ('voz_bienvenida', 'voz_saltan', 'voz_gol', 'voz_campeones', 'voz_var', 'voz_dep')}
MONO = {'heli_cerca', 'heli_lejos', 'latido', 'balon', 'silbato', 'silbato_largo', 'silbato_final', 'paso', 'ataud'}
MARCA, HUECO = .05, .12

def siembra(nombre):
    global rng
    rng = np.random.default_rng(sum(ord(c) * 31 ** i for i, c in enumerate(nombre)) % 2 ** 32)

def crudo(nombre):
    siembra(nombre); x = leer(nombre)
    if x is not None: return x, True
    return (est(RESERVA[nombre]()), False) if nombre in RESERVA else (None, False)

def momento(x):
    """LUFS del tramo de 400 ms más fuerte"""
    y = np.pad(est(x), ((n(.2), n(.2)), (0, 0))); y = signal.sosfilt(signal.butter(2, 60, 'highpass', fs=SR, output='sos'), y, axis=0)
    c = np.concatenate([[0], np.cumsum((y ** 2).sum(1))]); p = (c[n(.4):] - c[:-n(.4)]) / n(.4); return float(-.691 + 10 * np.log10(p.max() + 1e-12))

def prepara(nombre):
    """un sonido listo para la tira: (muestras, de_toma)"""
    en_bucle = nombre in AMBIENTES; bus, eco, vol, seg = (AMBIENTES.get(nombre) or EFECTOS.get(nombre) or NARRADOR[nombre]); real = False
    if nombre == 'latido': x = latido()
    elif nombre == 'zumbido': x = zumbido()[:n(2)]
    elif nombre == 'var': x = var()
    elif nombre == 'bajon': x = bajon()
    elif nombre == 'carta':
        i, real = crudo('impacto'); i = recorta(i, -26, .001); x = tono_re(); x = x / np.abs(x).max()
        i = pb(i, 70); i = i / np.abs(i).max(); m = min(len(x), len(i)); x[:m] += i[:m] * .85
    elif nombre == 'silbato_final':
        a, real = crudo('silbato'); b, _ = crudo('silbato_largo'); a, b = recorta(a, -30, .003, -32), recorta(b, -30, .003, -32); x = np.zeros((n(3.2), 2)); mete(x, a[:n(.45)], 0); mete(x, a[:n(.45)], .5); mete(x, b, 1.0)
    else:
        x, real = crudo(nombre)
        if x is None: return None, False
    if nombre == 'publico_risa' and real:                           # la toma es la masa; las carcajadas sueltas van encima
        y = est(RESERVA[nombre]()); m = min(len(x), len(y)); x = x[:m] / x[:m].std() + y[:m] / y[:m].std() * .75
    if nombre in MONO: x = est(mono(x))
    if nombre not in ('latido', 'bajon', 'carta', 'heli_cerca'): x = pb(x, 32)
    if en_bucle:
        if nombre in ('latido', 'zumbido') or (not real and nombre in ('heli_cerca', 'heli_lejos')): pass     # ya son periódicos
        else: x = bucle(x, seg, min(1.0, len(x) / SR * .2))
        x = x * db(vol - momento(np.concatenate([x, x])[:max(n(1), len(x))])); return limita(x), real
    if nombre in NARRADOR:
        x = recorta(x, -38, .01, -40); x = pb(x, 95); x = x + pbanda(x, 2200, 5200, 1) * .35; x = np.tanh(x / np.abs(x).max() * 1.6)      # voz de radio: presencia y algo de saturación
    elif nombre == 'subida': x = x[-n(seg):]
    elif nombre != 'heli_pasada': x = recorta(x, -34, .002)
    if nombre == 'publico_gol' and real: x = x[n(.55):]             # la toma tarda en arrancar y el gol no espera
    if seg: x = x[:n(seg)]
    x = bordes(x, .002 if nombre != 'heli_pasada' else .15, .01 if nombre == 'subida' else min(.4, len(x) / SR * .3))
    return limita(x * db(vol - momento(x)), -3 if nombre in ('chapoteo', 'tropezon') else -1.8), real     # golpes secos: el mp3 se pasa del pico

def codifica(x, ruta, calidad):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', *calidad, ruta], input=np.asarray(x, np.float32).tobytes(), check=True)

def tira(nombre, tabla, hechos, calidad, mapa):
    y = [np.zeros((n(MARCA), 2)), np.full((44, 2), .7), np.zeros((n(.2), 2))]; pos = sum(map(len, y)); tomas = {}
    for k, (bus, eco, vol, _) in tabla.items():
        x, real = hechos[k]
        if x is None: continue
        if tabla is AMBIENTES: c = n(.07); trozo = np.concatenate([x[-c:], x, np.tile(x, (2, 1))[:c]]); ini = pos + c    # vuelta de más por los dos lados: da igual el relleno del mp3
        else: trozo = x; ini = pos
        mapa['sonidos'][k] = dict(tira=nombre, ini=round(ini / SR, 5), dur=round(len(x) / SR, 5), bus=bus, eco=eco); tomas[k] = (real, momento(x), 20 * np.log10(np.abs(x).max() + 1e-9))
        h = np.zeros((n(HUECO), 2)); y += [trozo, h]; pos += len(trozo) + len(h)
    codifica(np.concatenate(y), os.path.join(MEDIA, nombre + '.mp3'), calidad); return tomas

def haz(k):
    x, real = prepara(k); return k, x, real

# ---------- músicas ----------
# bucle: tramo que se repite al llegar al final. El himno es periódico cada 8 compases (26,667 s)
MUSICA = {'himno': dict(lufs=-14, bucle=[46.6667, 73.3333], kbps=112), 'victoria': dict(lufs=-13, bucle=None, kbps=112, techo=-2.6), 'dep': dict(lufs=-13, bucle=[11.4286, 19.0476], kbps=128)}

def monta_victoria(x):
    """La toma cantada empieza en el estribillo: le pone delante los dos compases de subida escritos a nota (el estribillo
    cae en 3,75 s), acorta el instrumental a 4 compases, repite el estribillo y remata con un golpe tras «gritad otro gol»."""
    C, UNO, y = 60 / 128 * 4, .5677, np.zeros((n(43.6), 2)); x = nivela(x, -13); sub = nivela(leer('victoria_nota'), -13)[:n(3.75)]
    c = lambda k: UNO + k * C                                        # segundo de la toma donde empieza el compás k
    def pon(de, a, en, ent=.004, sal=.004):                          # tramo [de, a) de la toma con su compás en el segundo `en`
        mete(y, bordes(x[n(de):n(a)], ent, sal), en)
    mete(y, bordes(sub, .01, .35), 0, .7)
    pon(.2, c(9), 3.75 - UNO + .2, .03); pon(c(13), c(16), 3.75 + 9 * C); pon(c(0), c(7.75), 3.75 + 12 * C); fin = 3.75 + 20 * C
    cola = reverb(bordes(x[n(c(7.2)):n(c(7.75))], .05, .3), 2.2, .5)[n(.55 * C):]; mete(y, cola, 3.75 + 19.75 * C, .8)
    platos = pb(ruido(2.3), 3200) * np.exp(-tt(2.3) / .6)[:, None]; mete(y, est(platos), fin, .3)
    mete(y, est(tono_re()[:n(2.2)]) / 3, fin, .8); mete(y, bordes(x[n(c(0)):n(c(.24))], .001, .12), fin, .8)
    return bordes(y, .005, .8)
MONTAJE = {'victoria': monta_victoria}

# himno.mp3 y victoria.mp3 son ahora las canciones que trajo Joan (tools/canciones.sh): las nuestras se guardan al lado, sin pisarlas
NUESTRA = {'himno': 'himno-propio', 'victoria': 'victoria-propia'}

def musica(k):
    """por orden: <k>.* ya colocada, <k>_toma.* (la coloca MONTAJE) o la escrita a nota, <k>_nota.wav"""
    siembra(k); x = leer(k); real = x is not None
    if not real and k in MONTAJE and (x := leer(k + '_toma')) is not None: x, real = MONTAJE[k](x), True
    if x is None: x = leer(k + '_nota')
    if x is None: return k, None, False
    m = MUSICA[k]; x = nivela(x, m['lufs'], m.get('techo', -2.2))
    if m['bucle']: cierra(x, *m['bucle'])
    codifica(x, os.path.join(MEDIA, NUESTRA.get(k, k) + '.mp3'), ['-b:a', f"{m['kbps']}k"]); return k, x, real

def medir(ruta):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', ruta, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]
    v = lambda c: float(r.split(c)[1].split()[0]); d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ruta], capture_output=True, text=True).stdout)
    return dict(dur=d, lufs=v('I:'), pico=v('Peak:'), kb=os.path.getsize(ruta) / 1024)

def leeme(inf, mapa):
    """tabla de nombres del README"""
    p = os.path.join(os.path.dirname(MAPA), 'README.md'); s = open(p).read(); a, b = s.index('<!-- tabla:inicio -->'), s.index('<!-- tabla:fin -->')
    f = ['| Nombre | Tira | Segundos | Sonoridad máx. (LUFS, 400 ms) | Pico (dB) | Origen |', '|---|---|--:|--:|--:|---|']
    for k, (r, l, q) in inf.items(): m = mapa['sonidos'][k]; f.append(f"| `{k}` | {m['tira']} | {m['dur']:.2f} | {l:.1f} | {q:.1f} | {'toma' if r else 'síntesis'} |")
    f += ['', '| Fichero | Segundos | LUFS integrados | Pico real (dBTP) | KB |', '|---|--:|--:|--:|--:|']
    for x in sorted(q for q in os.listdir(MEDIA) if q.endswith('.mp3') and '-' not in q): m = medir(os.path.join(MEDIA, x)); f.append(f"| `{x}` | {m['dur']:.2f} | {m['lufs']:.1f} | {m['pico']:.1f} | {m['kb']:.0f} |")
    open(p, 'w').write(s[:a] + '<!-- tabla:inicio -->\n' + '\n'.join(f) + '\n' + s[b:])

def main():
    global CRUDO
    ap = argparse.ArgumentParser(); ap.add_argument('--crudo', default=CRUDO); ap.add_argument('--solo', choices=['sfx', 'musica']); a = ap.parse_args()
    CRUDO = os.path.expanduser(a.crudo); os.makedirs(MEDIA, exist_ok=True)
    from concurrent.futures import ProcessPoolExecutor
    mapa = {'marca': MARCA, 'rms': .16, 'tiras': {'ambientes': 1, 'efectos': 1, 'narrador': 1}, 'musica': {}, 'sonidos': {}}
    if a.solo and os.path.exists(MAPA): mapa = json.loads(open(MAPA).read().split('export const MAPA = ')[1].rstrip().rstrip(';'))
    with ProcessPoolExecutor(4) as ex:
        if a.solo != 'sfx':
            for k, x, real in ex.map(musica, MUSICA):
                if x is None: print('falta', k); continue
                mapa['musica'][k] = dict(dur=round(len(x) / SR, 4), desde=0, bucle=MUSICA[k]['bucle']); print('música', k, 'toma' if real else 'a nota')
        if a.solo != 'musica':
            hechos = {k: (x, r) for k, x, r in ex.map(haz, [*AMBIENTES, *EFECTOS, *NARRADOR])}; mapa['sonidos'] = {}; inf = {}
            inf.update(tira('ambientes', AMBIENTES, hechos, ['-q:a', '7'], mapa)); inf.update(tira('efectos', EFECTOS, hechos, ['-q:a', '7'], mapa))
            if any(hechos[k][0] is not None for k in NARRADOR): inf.update(tira('narrador', NARRADOR, hechos, ['-q:a', '5'], mapa))
            leeme(inf, mapa)
            for k, (r, l, p) in inf.items(): print(f"{k:18s} {mapa['sonidos'][k]['dur']:6.2f} s  {l:6.1f} LUFS  {p:5.1f} dB  {'toma' if r else 'síntesis'}")
    lineas = ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in mapa['sonidos'].items())
    cab = {k: v for k, v in mapa.items() if k != 'sonidos'}
    open(MAPA, 'w').write('// Índice de sonidos. Lo escribe tools/sonido.py: no lo edites a mano.\n// «desde»: segundo donde empieza a sonar una música (útil si cambias el mp3 y quieres entrar en el estribillo)\n'
        + 'export const MAPA = ' + json.dumps(cab, ensure_ascii=False)[:-1] + ', "sonidos": {\n' + lineas + '\n}};\n')
    for f in sorted(q for q in os.listdir(MEDIA) if q.endswith('.mp3') and '-' not in q): print(f, {k: round(v, 2) for k, v in medir(os.path.join(MEDIA, f)).items()})

if __name__ == '__main__': main()
