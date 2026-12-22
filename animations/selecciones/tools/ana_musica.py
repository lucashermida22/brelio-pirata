#!/usr/bin/env python3
"""Banda sonora del especial de Ana: partitura original, efectos, narración y mezcla (82,0 s).

Un solo tema, una jota en re escrita aquí nota a nota (TEMA + CODA), que se va disfrazando: trompas de documental sobre los
Pirineos, pizzicato de los nobles, caja de música, marcha de juguete, ukelele de playa, batalla, cuerda ancha al galope,
susurro en «Ana» y, en el estadio, por fin entera: rondalla, castañuelas, metales, coro y palmas.

  python ana_musica.py [--pistas /tmp/son] [--narracion …/narracion-toma.mp3] [--tomas …/audio/tomas]

Los tiempos son segundos del reloj u de la escena (u = 0 al teclear «ana»); la narración entra en u = 5,40 sin estirarla.
Deja media/selecciones/ana.mp3 y, en --pistas, musica.wav, efectos.wav, voz.wav y mezcla.wav.
Orquesta: FluidSynth con MuseScore General y FluidR3 (MIT), a través de musica.py. Rondalla, ukelele, castañuelas y efectos: numpy.
"""
import argparse, hashlib, os, pickle, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode = True
import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, maximum_filter1d
import sonido as S, musica as M
from sonido import SR, n, tt, est, mono, pa, pb, pbanda, db, momento, barrido, paneo
from musica import m, acorde, sala, AC

DUR, VOZ0 = 82.0, 5.40
ap = argparse.ArgumentParser()
ap.add_argument('--pistas', default='/tmp/son'); ap.add_argument('--narracion', default='/mnt/project-files/selecciones/ana/narracion-toma.mp3')
ap.add_argument('--tomas', default='/mnt/project-files/selecciones/audio/tomas'); ap.add_argument('--salida', default=os.path.join(S.MEDIA, 'ana.mp3'))
A = ap.parse_args(); S.CRUDO = A.tomas; CACHE = os.path.join(A.pistas, 'cache'); os.makedirs(CACHE, exist_ok=True)
AC.update({'Dm': ['D', 'F', 'A'], 'Bb': ['Bb', 'D', 'F'], 'C': ['C', 'E', 'G'], 'F': ['F', 'A', 'C'], 'Gm': ['G', 'Bb', 'D'], 'F#': ['F#', 'A#', 'C#'], 'D5': ['D', 'A'], 'Ddis': ['D', 'F', 'G#', 'B'], 'G7': ['G', 'B', 'D', 'F']})
def mete(y, x, t, g=1.): S.mete(y, x, max(0., t), g)
def acorde(nombre, lo, hi):                                       # el de musica.py no entiende bemoles
    pc = {(M.NOTA[x[0]] + x.count('#') - x.count('b')) % 12 for x in AC[nombre]}; return [k for k in range(lo, hi + 1) if k % 12 in pc]

def guarda(f):
    """memoria en disco: lo ya tocado no se vuelve a tocar"""
    def g(*a, **k):
        h = os.path.join(CACHE, f.__name__ + hashlib.md5(pickle.dumps((a, sorted(k.items())))).hexdigest() + '.npy')
        if os.path.exists(h): return np.load(h).astype(np.float64)
        x = f(*a, **k); np.save(h + '.tmp.npy', x.astype(np.float32)); os.replace(h + '.tmp.npy', h); return x
    return g
@guarda
def toca(notas, prog, bpm, seg, banco='ms', expr=None, semilla=1, **k):
    """musica.toca con entrada en falso: el sinte se reutiliza y sus primeras muestras arrastran la nota anterior, así que se tiran.
    Todo en bloques de 64 muestras y siempre a 60 ppm (negra = segundo)"""
    P = 160 * 441; N = -(-(n(seg) + P) // (64 * 441)) * 64 * 441; p = P / SR
    return M.toca([(t + p, d, q, v) for t, d, q, v in notas], prog, bpm, N / SR, banco, expr=[(0, expr[0][1])] + [(t + p, v) for t, v in expr] if expr else None, semilla=semilla, **k)[P:P + n(seg)]

# ---------- el tema ----------
def frase(s):
    """«compás.tiempo dur nota»: tiempos en negras desde el primer compás (la anacrusa va en negativo)"""
    r = []
    for x in s.split('|'): t, d, k = x.split(); r.append((eval(t), eval(d), m(k)))
    return r
TEMA = frase('-1 1 A4|0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2 A5|5 1 F#5|6 1/3 F#5|6+1/3 1/3 G5|6+2/3 1/3 F#5|7 1 E5|8 1 D5|9 2 E5|11 1 A4|'
             '12 1.5 C#5|13.5 .5 D5|14 1 E5|15 2 G5|17 1 E5|18 1/3 E5|18+1/3 1/3 F#5|18+2/3 1/3 E5|19 1 D5|20 1 C#5|21 2.6 D5')
CODA = frase('0 1.5 B5|1.5 .5 C#6|2 1 D6|3 2 A5|5 1 F#5|6 1/3 E5|6+1/3 1/3 F#5|6+2/3 1/3 E5|7 1 D5|8 1 C#5|9 3 D5')
CORTO = frase('-1 1 A4|0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2 A5|5 1 F#5|6 1/3 E5|6+1/3 1/3 F#5|6+2/3 1/3 E5|7 1 D5|8 1 C#5|9 2 D5')     # el tema en cuatro compases
TERCERA = {74: 69, 76: 73, 78: 74, 79: 76, 81: 78, 83: 79, 85: 81, 86: 83, 73: 69, 69: 64}                              # segunda voz de la rondalla, por terceras
def menor(mel): return [(t, d, k - (1 if k % 12 in (6, 1, 11) and k != 73 else 0)) for t, d, k in mel]                  # re mayor → re menor (la sensible se queda)
def pon(mel, q, t0=0., tr=0, vel=100, liga=.94, desde=-9, hasta=99):
    """melodía en negras → notas en segundos"""
    return [(t0 + t * q, d * q * liga, k + tr, vel + (9 if t % 3 == 0 else 0)) for t, d, k in mel if desde <= t < hasta]

# ---------- orquesta ----------
#         (programa, banco, desafinación, ganancia)…, adelanto del ataque
INST = {
    'cuerda': ([(48, 'ms', -5, 1), (48, 'fl', 6, .8), (48, 'ms', 4, .8)], .018), 'cuerda_lenta': ([(49, 'ms', -5, 1), (49, 'fl', 5, .7), (48, 'ms', 3, .6)], .03),
    'chelos': ([(42, 'ms', 0, .8), (48, 'ms', -4, 1), (43, 'fl', 3, .6)], .01), 'bajos': ([(43, 'ms', 0, 1), (48, 'fl', 0, .8)], .008), 'tremolo': ([(44, 'ms', -4, 1), (44, 'fl', 5, .8)], .015),
    'pizz': ([(45, 'ms', -3, 1), (45, 'fl', 3, .7)], .005), 'violin': ([(40, 'ms', -3, .8), (40, 'fl', 4, .5), (48, 'ms', 0, .9)], .02), 'chelo': ([(42, 'ms', 0, 1), (42, 'fl', 3, .6)], .02),
    'trompas': ([(60, 'ms', -5, 1), (60, 'fl', 5, .9), (60, 'ms', 7, .8), (61, 'ms', 0, .35)], .012), 'trompetas': ([(56, 'ms', -3, 1), (56, 'fl', 5, .7), (61, 'fl', 0, .5)], .006),
    'trombones': ([(57, 'ms', -4, 1), (57, 'fl', 5, .8), (58, 'ms', 0, .4)], .008), 'tuba': ([(58, 'ms', 0, 1), (58, 'fl', 3, .6)], .008), 'sordina': ([(59, 'ms', 0, 1), (59, 'fl', 0, .6)], .006),
    'coro': ([(52, 'ms', -7, 1), (52, 'fl', 8, .8), (52, 'ms', 5, .8), (53, 'fl', -4, .5)], .036), 'coro_u': ([(53, 'ms', -5, 1), (53, 'fl', 6, .8)], .036),
    'timbal': ([(47, 'ms', 0, 1), (47, 'fl', 0, .5)], .008), 'taiko': ([(116, 'ms', 0, 1), (116, 'fl', -8, .8)], .008), 'flautin': ([(72, 'ms', 0, 1), (72, 'fl', 4, .5)], .02), 'flauta': ([(73, 'ms', 0, 1), (73, 'fl', 4, .5)], .015),
    'oboe': ([(68, 'ms', 0, 1)], .01), 'clarinete': ([(71, 'ms', 0, 1), (71, 'fl', 4, .5)], .01), 'fagot': ([(70, 'ms', 0, 1), (70, 'fl', -4, .5)], .01), 'caja_musica': ([(10, 'ms', 6, .7), (10, 'fl', 0, 1)], .004), 'celesta': ([(8, 'ms', 0, 1)], .004),
    'glock': ([(9, 'ms', 0, 1), (9, 'fl', 3, .4)], .006), 'xilofono': ([(13, 'ms', 0, 1), (13, 'fl', 0, .5)], .004), 'campanas': ([(14, 'ms', 0, 1), (14, 'fl', 3, .5)], .003), 'arpa': ([(46, 'ms', 0, 1), (46, 'fl', 3, .6)], .004), 'organo': ([(19, 'ms', 0, 1)], .02),
}
class Parte:
    """un trozo de música con su sala: se toca entero, se nivela cada pista (LUFS de su mejor momento) y se corta donde toque"""
    def __init__(s, t0, t1, nivel, cola=2.2, seg=2.4, mz=.3, semilla=1):
        s.t0, s.t1, s.nivel, s.cola, s.seg, s.mz, s.sem = t0, t1, nivel, cola, seg, mz, semilla; s.p = []; s.N = n(t1 - t0 + cola)
    def toca(s, inst, notas, niv, pan=0., expr=None, azar=.006, eco=1., corta=False):
        """notas con el tiempo del reloj u; niv en dB relativos entre pistas"""
        capas, ad = INST[inst]; no = [(max(0, t - s.t0 - ad), d, k, v) for t, d, k, v in notas]; ex = [(max(0, t - s.t0), v) for t, v in expr] if expr else None
        s.p.append(('m', capas, no, ex, niv, pan, 0 if inst in ('timbal', 'taiko') else azar, eco)); return s
    def bate(s, notas, niv, pan=0., eco=1.):
        s.p.append(('b', None, [(max(0, t - s.t0 - .004), 1.5, k, v) for t, k, v in notas], None, niv, pan, 0, eco)); return s
    def pon(s, x, t, niv, eco=1.):
        """audio ya hecho (rondalla, castañuelas…) en el segundo u"""
        y = np.zeros((s.N, 2)); mete(y, x, max(0, t - s.t0)); s.p.append(('a', y, None, None, niv, 0, 0, eco)); return s
    def _pista(s, i, q):
        tipo, capas, no, ex, niv, pan, azar, _ = q; seg = s.N / SR
        if tipo == 'a': x = capas
        else:
            if tipo == 'b': x = toca(no, 48, 60, seg, 'ms', bat=True, semilla=i)
            else: x = sum(toca(no, pr, 60, seg, b, expr=ex, azar=azar, desafina=dz, semilla=s.sem * 100 + i * 7 + j) * g for j, (pr, b, dz, g) in enumerate(capas))
            a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; x = (x * .45 + est(x.mean(1)) * .55) * np.array([np.cos(a), np.sin(a)]) * 1.41
        return x * db(niv - momento(x))
    def suena(s, ex):
        R = list(ex.map(lambda a: s._pista(*a), enumerate(s.p))); seco = np.zeros((s.N, 2)); cerca = np.zeros((s.N, 2))
        for q, x in zip(s.p, R): seco += x * q[-1]; cerca += x * (1 - q[-1])
        y = sala(seco, s.seg, s.mz, s.sem, pre=.022) + cerca; y = y - pbanda(y, 230, 430, 1) * .18 + pb(y, 6000, 1) * .25; return y
def recorta(y, t0, *pts):
    """automatización: puntos (segundo u, ganancia)"""
    t = np.arange(len(y)) / SR + t0; a, b = zip(*pts); return y * np.interp(t, a, b)[:, None]

# ---------- cuerda pulsada (Karplus-Strong) ----------
def pulsa(f, seg, brillo=.6, t60=1.6, pua=.13, r=None):
    r = r or np.random.default_rng(1); P = SR / f; s = .5 * (1 - brillo) ** 1.3; N = int(P - s); fr = P - s - N; L = n(seg); e = np.zeros(L); k = min(int(P) + 1, L)
    e[:k] = r.uniform(-1, 1, k); e = signal.lfilter([1 - .55 * (1 - brillo)], [1, -.55 * (1 - brillo)], e); d = max(1, int(P * pua)); e[d:] -= e[:-d].copy() * .9
    a = np.zeros(N + 3); a[0] = 1; a[N:N + 3] -= 10 ** (-3 / (f * t60)) * np.convolve([1 - s, s], [1 - fr, fr]); return signal.lfilter([1], a, e)
def caja(x, picos):
    """la madera: resonancias sumadas a la cuerda"""
    y = x.copy()
    for f, g in picos: y += pbanda(x, f * .86, f * 1.16, 1) * g
    return y
CAJAS = dict(bandurria=((420, .7), (900, .8), (2600, .5)), laud=((230, .9), (520, .7), (1500, .4)), guitarra=((105, 1.), (215, .9), (430, .4)), uke=((290, .9), (560, .8), (1200, .4)))
def toque(f, seg, vel, tipo, r):
    """una pulsación; bandurria y laúd llevan cuerdas dobles de acero"""
    b, t60 = dict(bandurria=(.93, 1.3), laud=(.88, 1.9), guitarra=(.74, 1.7), uke=(.6, .75))[tipo]; b = min(.98, b * (.82 + .2 * vel)); y = np.zeros(n(seg))
    for c in ((-1, 1) if tipo in ('bandurria', 'laud') else (0,)):
        x = pulsa(f * 2 ** (c * 3.5 / 1200), seg, b, t60, r.uniform(.09, .16), r); i = n(r.uniform(0, .003)) if c > 0 else 0; y[i:] += x[:len(y) - i]
    k = min(n(.006), len(y)); y[-k:] *= np.linspace(1, 0, k); y[:12] *= np.linspace(0, 1, 12); return y * vel
@guarda
def punteo(notas, seg, tipo, pan=0., trem=14.5, semilla=1):
    """notas (t, dur, midi, vel 0..127): las largas se tremolan con la púa, como se toca la bandurria"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + 1.2), 2))
    for t, d, k, v in notas:
        f = 440 * 2 ** ((k - 69) / 12); g = v / 110; j = max(1, int(round(d * trem))) if trem and d > .2 else 1; p = d / j
        for i in range(j):
            cola = .35 if i == j - 1 else .012; x = toque(f, p + cola, g * (1 if i == 0 else r.uniform(.5, .68) + .1 * (i % 2 == 0)), tipo, r)
            if i == j - 1: x *= np.interp(np.arange(len(x)) / SR, [0, p, p + cola], [1, .8, 0])
            mete(y, paneo(x, pan), max(0, t + i * p + r.normal(0, .0025 if i else .001)))
    return caja(y, CAJAS[tipo])
@guarda
def rasgueo(golpes, seg, tipo='guitarra', pan=0., semilla=1, paso=.0075):
    """golpes (t, [midis], vel, dirección, dura): la mano cruza las cuerdas una a una"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + 1), 2))
    for t, ks, v, di, d in golpes:
        for i, k in enumerate(ks if di > 0 else ks[::-1]):
            x = toque(440 * 2 ** ((k - 69) / 12), d + .05, v * r.uniform(.75, 1) * (1 if di > 0 else .8), tipo, r); x *= np.interp(np.arange(len(x)) / SR, [0, d, d + .05], [1, .7, 0]); mete(y, paneo(x, pan), max(0, t + i * paso * r.uniform(.8, 1.2)))
    return caja(y, CAJAS[tipo])
def guit(nombre):
    """postura de guitarra: seis notas del acorde"""
    base = {'D': [38, 45, 50, 57, 62, 66], 'A7': [40, 45, 52, 55, 61, 64], 'G': [43, 47, 50, 55, 59, 67], 'Bm': [42, 47, 54, 59, 62, 66], 'Em': [40, 47, 52, 55, 59, 64], 'F#m': [42, 49, 54, 57, 61, 66], 'Dm': [38, 45, 50, 57, 62, 65]}; return base[nombre]
@guarda
def castanuelas(golpes, seg, semilla=3):
    """dos pares (macho y hembra): madera seca, 1,2 y 2,6 kHz"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + .3), 2))
    for i, (t, v) in enumerate(golpes):
        k = i % 2; x = tt(.09); f = (1230, 1480)[k] * r.uniform(.985, 1.015); s = np.zeros(len(x))
        for h, a, tau in ((1, 1, .011), (2.13, .8, .008), (3.4, .45, .005), (4.9, .25, .003)): s += a * np.sin(2 * np.pi * f * h * x + r.uniform(0, 6)) * np.exp(-x / tau)
        s += pbanda(r.standard_normal(len(x)), 1500, 9000) * np.exp(-x / .0035) * .9; mete(y, paneo(s * v, (-.35, .3)[k]), max(0, t + r.normal(0, .0015)))
    return y
def palmas(ts, seg, semilla=5, gente=70, desorden=.016):
    """una grada dando palmas a compás"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + .5), 2))
    for t, v in ts:
        for _ in range(gente):
            x = tt(.035); s = pbanda(r.standard_normal(len(x)), r.uniform(600, 1100), r.uniform(1900, 4200)) * np.exp(-x / r.uniform(.004, .009)); mete(y, paneo(s, r.uniform(-1, 1)), max(0, t + r.normal(0, desorden)), v * r.uniform(.15, 1))
    return y

# ---------- la partitura ----------
def redoble(t0, t1, k, v0, v1, paso=.055, p=1.7):
    N = max(2, int((t1 - t0) / paso)); return [(t0 + (t1 - t0) * i / N, .09, k, v0 + (v1 - v0) * (i / N) ** p) for i in range(N)]
def ostinato(cs, t0, bar, lo=38, vel=88, dibujo=(0, 0, 1, 0, 2, 1)):
    """seis corcheas por compás en la cuerda grave: raíz, quinta, octava"""
    r = []
    for i, c in enumerate(cs):
        b = min(k for k in range(lo, lo + 12) if k % 12 == m(AC[c][0] + '3') % 12); q = [b, b + (6 if c == 'Ddis' else 7), b + 12]
        r += [(t0 + (i + j / 6) * bar, bar / 6 * .8, q[d], vel + (20 if j == 0 else 11 if j == 3 else 0)) for j, d in enumerate(dibujo)]
    return r
def colchon(cs, t0, bar, lo, hi, vel=88, liga=.98): return [(t0 + i * bar, bar * liga, k, vel) for i, c in enumerate(cs) for k in acorde(c, lo, hi)]
def raices(cs, t0, bar, lo=33, vel=100, d=.9): return [(t0 + i * bar, bar * d, min(k for k in range(lo, lo + 12) if k % 12 == m(AC[c][0] + '3') % 12), vel) for i, c in enumerate(cs)]

def golpe(t, brillo=.5, peso=1., semilla=1, cola=3.):
    """el golpe grande, afinado en re: sub, bombo, parche y aire. El ataque, en la primera milésima"""
    S.rng = np.random.default_rng(semilla); y = S.tono_re(cola) * .34 * peso; x = tt(cola)
    y += est(barrido(150, 43, cola, .05) * np.exp(-x / .28)) * .8 * peso + pa(S.ruido(cola), 1500) * (np.exp(-x / .045))[:, None] * .5 + pb(S.ruido(cola), 3000) * (np.exp(-x / .5) * .16 + np.exp(-x / .006) * .4)[:, None] * brillo
    return np.tanh(y * 1.1)
def inverso(seg, corte=3000, semilla=2):
    """plato al revés: crece y se corta"""
    S.rng = np.random.default_rng(semilla); x = np.linspace(0, 1, n(seg)); return pb(S.ruido(seg), corte) * (x ** 3.2)[:, None] * .5

def partes():
    """[(Parte, automatización, LUFS de su mejor momento)]"""
    P = []
    # 0,0 – 7,9 · algo se acerca al estadio y salta por encima de la cámara
    p = Parte(0, 7.9, -19, .4, 3.2, .4, 1); e = [(0, 25), (1, 45), (3.6, 80), (5.3, 118), (5.45, 48), (6.8, 70), (7.8, 122)]
    p.toca('bajos', [(0, 7.85, 26, 80), (0, 7.85, 38, 80), (2.4, 5.45, 33, 80)], -18, .1, e); p.toca('tremolo', [(1.8, 3.6, 50, 80), (1.8, 3.6, 57, 80), (3.4, 2, 62, 85), (4.4, 1, 63, 90)], -22, -.3, e)
    p.toca('taiko', [(t, .5, 38, v) for t, v in ((2.4, 50), (3.3, 62), (4.05, 74), (4.65, 86), (5.05, 96), (5.23, 104), (5.40, 124))], -17); p.toca('coro_u', [(5.5, 2.35, 50, 80), (5.5, 2.35, 57, 80), (6.1, 1.75, 62, 84), (6.7, 1.15, 69, 90)], -24, 0, e)
    p.toca('violin', [(5.5, 2.35, 81, 70), (6.3, 1.55, 86, 76)], -27, -.4, e); p.pon(inverso(1.7), 6.14, -24, .3)
    P.append((p, ((0, 1), (7.82, 1), (7.86, 0)), -19))

    # 7,9 – 13,12 · Pirineos: el tema en las trompas
    b = 5.22 / 6; q = b / 3; t0 = 7.9; cs = ['D', 'F#m', 'G', 'A', 'G', 'A7']; p = Parte(t0, 13.12, -14, 1.2, 3.2, .36, 2)
    mel = [x for x in TEMA if 0 <= x[0] < 11] + frase('11 1 A4|12 1.5 B4|13.5 .5 C#5|14 1 D5|15 2.9 E5')
    p.toca('trompas', pon(mel, q, t0, -12, 106), -14.5, -.2); p.toca('trombones', pon(mel, q, t0, -12, 92, desde=9) + raices(cs, t0, b, 38, 84), -22, .35)
    p.toca('bajos', ostinato(cs, t0, b, 26), -20, .3); p.toca('chelos', ostinato(cs, t0, b, 38), -18.5, .35); p.toca('cuerda', ostinato(cs, t0, b, 50, 78, (1, 2, 1, 2, 1, 2)), -23, -.1)
    p.toca('violin', [(t0, 3 * b, 81, 82), (t0 + 3 * b, b, 81, 90), (t0 + 3 * b, b, 85, 90), (t0 + 4 * b, b, 83, 94), (t0 + 5 * b, b * .98, 85, 104), (t0 + 5 * b, b * .98, 88, 104)], -21, -.55)
    p.toca('coro', colchon(cs, t0, b, 50, 62, 96), -19.5, 0, [(t0, 90), (t0 + 4 * b, 100), (t0 + 6 * b, 127)])
    p.toca('timbal', [(t0 + i * b, .8, k, v) for i, k, v in ((0, 38, 124), (1, 42, 92), (2, 43, 96), (3, 45, 104), (4, 43, 100))] + [(t0 + (i + 5 / 6) * b, .2, 45, 82) for i in range(4)] + redoble(t0 + 5 * b, 13.08, 45, 60, 118), -15, .1)
    p.toca('taiko', [(t0 + (i + z) * b, .5, 36, v) for i in range(6) for z, v in ((0, 118), (.5, 86), (5 / 6, 76))], -16); p.bate([(t0, 49, 118), (t0, 57, 105), (t0 + 3 * b, 49, 80)], -20); p.pon(golpe(0, .6), t0, -13, .15); p.pon(inverso(1.), 12.1, -24, .3)
    P.append((p, ((7.8, 1), (13.09, 1), (13.4, 0)), -13.2))

    # 13,12 – 16,4 · el castillo: la misma cabeza, en si menor y con monjes
    b = .83; q = b / 3; t0 = 13.12; cs = ['Bm', 'G', 'Em', 'F#']; p = Parte(t0, 16.4, -16, 1.2, 3.6, .42, 3); mel = frase('0 1.5 B3|1.5 .5 C#4|2 1 D4|3 2 F#4|5 1 D4|6 1/3 D4|6+1/3 1/3 E4|6+2/3 1/3 D4|7 1 C#4|8 1 B3|9 2.8 C#4')
    p.toca('trompas', pon(mel, q, t0, 0, 100), -17, -.2); p.toca('coro', pon(mel, q, t0, 0, 96) + colchon(cs, t0, b, 42, 55, 88), -17, .1); p.toca('organo', raices(cs, t0, b, 35, 90, .98) + raices(cs, t0, b, 47, 84, .98), -23)
    p.toca('chelos', ostinato(cs, t0, b, 40, 80), -20, .35); p.toca('bajos', raices(cs, t0, b, 28), -20, .2); p.toca('campanas', [(t0, 2, 59, 115), (t0, 2, 47, 110), (t0 + 2 * b, 2, 64, 80)], -20, -.3)
    p.toca('timbal', [(t0, .8, 47 - 12, 124), (t0 + b, .6, 43, 80), (t0 + 2 * b, .6, 40, 84), (t0 + 3 * b, .6, 42, 88), (t0 + 3.67 * b, .2, 42, 70)], -16); p.bate([(t0, 57, 104)], -23); p.pon(golpe(0, .4, .9, 2), t0, -14, .2)
    P.append((p, ((13., 1), (16.2, 1), (16.42, .12), (17, 0)), -15))

    # 16,44 – 20,2 · doce nobles que no hacen caso: pizzicato con fagot
    q = 3.76 / 12; b = 3 * q; t0 = 16.44; p = Parte(t0 - .35, 20.2, -20, .5, 1.1, .2, 4)
    p.toca('pizz', pon(TEMA, q, t0, 0, 100, .5, -1, 11), -20, -.25); p.toca('pizz', [(t0 + (i + z / 3) * b, .1, k, 74) for i, c in enumerate(('D', 'D', 'D')) for z in (1, 2) for k in acorde(c, 57, 67)], -25, .3)
    p.toca('fagot', [(t0 + i * b, .16, k, 104) for i, k in enumerate((38, 45, 38))] + [(t0 + 9 * q, .2, 45, 104), (19.78, .13, 46, 92), (19.95, .22, 45, 100)], -21, .35); p.toca('clarinete', pon(TEMA, q, t0, 0, 70, .4, 3, 9), -27, .1)
    p.toca('xilofono', [(t0 + 8 * q, .1, 74, 84), (t0 + 9 * q, .1, 76, 84)], -28, .5)
    P.append((p, ((16, 1), (20.12, 1), (20.3, 0)), -19))

    # 20,2 – 22,55 · cuenta la leyenda: la cabeza del tema, oscura, y se corta antes de la campana
    q = .33; t0 = 20.62; p = Parte(20.15, 22.55, -20, .3, 2.6, .4, 5); e = [(20.15, 50), (21.3, 75), (22.5, 124)]
    p.toca('tremolo', [(20.15, 2.4, k, 84) for k in (38, 45, 50, 53)], -21, -.2, e); p.toca('coro_u', [(20.15, 2.4, k, 84) for k in (50, 57)] + [(21.3, 1.25, 65, 90), (21.9, .65, 68, 100)], -21, .2, e)
    p.toca('clarinete', pon(menor(CORTO), q, t0, -12, 86, .95, -1, 5), -22, .2); p.toca('fagot', pon(menor(CORTO), q, t0, -24, 86, .95, -1, 5), -23, -.2); p.toca('timbal', redoble(21.5, 22.52, 38, 30, 116), -18); p.pon(inverso(.8), 21.75, -25, .2)
    P.append((p, ((20, 1), (22.53, 1), (22.55, 0)), -18.5))

    # 25,25 – 28,7 · Petronila, un añito: caja de música que se queda sin cuerda
    t0 = 25.27; q0 = .262; tiempo = lambda t: t0 + (t * q0 if t <= 6 else 6 * q0 + (t - 6) * q0 + .021 * (t - 6) ** 2); mel = [x for x in TEMA if 0 <= x[0] < 11]
    p = Parte(25.2, 28.75, -21, .8, 1.3, .22, 6); p.toca('caja_musica', [(tiempo(t), .5, k + 5, 92 + 8 * (t % 3 == 0)) for t, d, k in mel], -20, .1, azar=.004)
    p.toca('caja_musica', [(tiempo(i * 3 + z), .4, k, 60) for i, (r, c) in enumerate(((67, (71, 74)), (67, (71, 74)), (67, (71, 74)), (62, (72, 78)))) for z, ks in ((0, (r,)), (1, c), (2, c)) for k in ks], -26, -.15, azar=.004); p.toca('celesta', [(tiempo(t), .4, k + 17, 60) for t, d, k in mel], -31, .3)
    P.append((p, ((25, 1), (28.55, 1), (28.95, 0)), -20))

    # 28,85 – 29,87 · redoble y metales: la corona cae (el golpe es de los efectos)
    p = Parte(28.8, 29.87, -19, .4, 1.8, .3, 7); e = [(28.8, 60), (29.86, 124)]; p.toca('trompas', [(28.95, .9, k, 96) for k in (57, 62, 66)], -19, -.2, e); p.toca('trombones', [(28.95, .9, k, 92) for k in (38, 50)], -21, .3, e)
    p.bate([(28.85 + i * .05, 38, 26 + 62 * (i / 20) ** 1.6) for i in range(20)], -22, .1); p.toca('timbal', redoble(28.9, 29.85, 45, 40, 118), -18); P.append((p, ((28, 1), (29.85, 1), (29.88, 0)), -18.5))

    # 31,02 y 35,5 · la playa
    def playa(p, t, corto=False):
        u = [57 + 12, 62, 66, 69]; a = [67, 61, 64, 69]; g = [(0, u, 1, 1, .16), (.17, u, .55, 1, .07), (.25, u, .8, -1, .1), (.36, a, .9, 1, .07), (.44, a, .6, -1, .06), (.52, u, 1.1, 1, .5)]
        if corto: g = [(0, u, 1, 1, .1), (.12, u, .6, -1, .07), (.21, a, .8, 1, .08), (.31, a, .6, -1, .06), (.40, u, 1.1, 1, .45)]
        p.pon(rasgueo([(z, k, v, d, s) for z, k, v, d, s in g], 1.1, 'uke', -.1, 4, .006), t, -19, .2); w = ((0, 74), (.17, 76), (.25, 78), (.36, 81), (.52, 86)) if not corto else ((0, 74), (.12, 76), (.21, 78), (.31, 81), (.40, 86)); r = tt(.5)
        for i, (z, k) in enumerate(w):                                 # y alguien silba el tema
            d = (w[i + 1][0] - z if i < 4 else .3) ; x = tt(d); f = 440 * 2 ** ((k - 69 + 12) / 12); s = np.sin(2 * np.pi * np.cumsum(f * (1 - .05 * np.exp(-x / .02) + .006 * np.sin(2 * np.pi * 6 * x))) / SR) * np.minimum(1, x / .015) * np.minimum(1, (d - x) / .03); s += pbanda(np.random.default_rng(i).standard_normal(len(x)), f * .9, f * 1.1) * .12; p.pon(paneo(s, .2), t + z, -25, .5)
    p = Parte(31.0, 31.72, -16, .3, .9, .14, 8); playa(p, 31.02); P.append((p, ((30, 1), (31.66, 1), (31.8, 0)), -15.5))
    p = Parte(35.4, 36.1, -17, .3, .9, .14, 9); playa(p, 35.50, True); P.append((p, ((35, 1), (36.12, 1), (36.28, 0)), -16.5))

    # 31,8 – 33,23 · y entonces llega él… silencio de 0,15 s
    p = Parte(31.75, 33.23, -16, .3, 2.6, .35, 10); e = [(31.75, 30), (32.6, 70), (33.2, 127)]
    p.toca('tremolo', [(31.8, .75, k, 90) for k in (46, 53, 58, 62, 65)] + [(32.55, .7, k, 100) for k in (48, 55, 60, 64, 67)], -18, -.1, e); p.toca('coro', [(31.8, .75, k, 90) for k in (58, 62, 65)] + [(32.55, .7, k, 104) for k in (60, 64, 67, 72)], -18, .1, e)
    p.toca('trombones', [(31.8, .75, 46, 90), (32.55, .7, 48, 104), (32.55, .7, 55, 104)], -20, .3, e); p.toca('timbal', redoble(31.9, 33.21, 45, 22, 122, p=2.2), -17); p.bate([(32.3 + i * .045, 38, 20 + 80 * (i / 20) ** 2) for i in range(20)], -22); p.pon(inverso(1.45), 31.78, -18, .3)
    P.append((p, ((31, 1), (33.215, 1), (33.235, 0)), -14.5))

    # 33,38 · ¡JAIME!: todo a la vez; la cabeza del tema en los metales y freno en seco antes de «Jaume»
    t0 = 33.38; q = .2; p = Parte(t0, 34.55, -11, 1., 3., .34, 11); D = lambda ks, v=120, d=1.15: [(t0, d, k, v) for k in ks]; h = frase('0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2.9 A5')
    p.toca('trompetas', pon(h, q, t0, 0, 118), -15.5, -.25); p.toca('trompas', pon(h, q, t0, -12, 118), -14.5, -.1); p.toca('trombones', D((38, 45, 50, 54), 118), -17, .35); p.toca('tuba', D((26, 38)), -19, .2); p.toca('coro', D((50, 57, 62, 66), 122, .58) + [(t0 + .6, .58, k, 124) for k in (50, 57, 62, 66, 69, 74)], -14.5)
    p.toca('cuerda', D((62, 66, 69, 74, 78, 81), 118), -18, -.4); p.toca('chelos', ostinato(['D', 'D'], t0, .6, 38, 100), -18.5, .4); p.toca('organo', D((38, 50, 57, 62), 110), -22); p.toca('timbal', [(t0, .5, 38, 127), (t0 + .3, .2, 38, 90), (t0 + .4, .2, 38, 96), (t0 + .5, .2, 45, 100), (t0 + .6, .55, 38, 122)], -12)
    p.toca('taiko', [(t0, .8, 33, 127), (t0, .8, 38, 127), (t0 + .3, .3, 38, 88), (t0 + .6, .5, 36, 118), (t0 + .9, .2, 38, 90), (t0 + 1.0, .2, 38, 100)], -13); p.bate([(t0, 49, 127), (t0, 57, 127), (t0, 36, 127), (t0 + .6, 49, 104)], -15); p.pon(golpe(0, .9, 1.3, 3, 2.6), t0, -9.5, .12)
    P.append((p, ((33, 1), (34.5, 1), (34.62, .28), (35.4, 0)), -8.8))

    # 36,15 – 38,95 · el rey de cinco años: marcha de juguete en sol
    b = .70; q = b / 3; t0 = 36.18; p = Parte(36.1, 39.0, -20, .3, 1., .16, 12); mel = [x for x in CORTO if x[0] >= 0]
    p.toca('flautin', pon(mel, q, t0, 5 + 12, 100, .7), -20.5, .15, azar=.004); p.toca('glock', pon(mel, q, t0, 17, 90, .6), -26, -.2); p.toca('fagot', [(t0 + (i + z) * b, .11, k, 100) for i, (k1, k2) in enumerate(((43, 38), (43, 38), (38, 45))) for z, k in ((0, k1), (.5, k2))] + [(t0 + 3 * b, .12, 43, 108), (t0 + 3.5 * b, .12, 38, 100), (38.95, .16, 31 + 12, 118)], -22, -.3)
    p.toca('pizz', [(t0 + (i + z) * b, .1, k, 80) for i, c in enumerate(('G', 'G', 'D', 'G')) for z in (1 / 3, 5 / 6) for k in acorde(c, 59, 71)], -26, .3)
    ta = [(t0 + (i + z / 6) * b, 38, v) for i in range(4) for z, v in ((0, 84), (1, 40), (2, 52), (3, 74), (4, 44), (4.5, 40), (5, 58))]; p.bate([x for x in ta if x[0] < 38.8] + [(38.95, 38, 96)], -26, .25); p.bate([(38.95, 49, 60)], -29); p.toca('tuba', [(38.95, .18, 31, 110)], -24)
    P.append((p, ((36, 1), (39.08, 1), (39.3, 0)), -19))

    # 40,15 – 43,38 · el mapa: golpe en Mallorca (41,2), golpe en Valencia (42,6) y corte seco a punto de llegar a la nota
    b = .7; p = Parte(40.1, 43.38, -17, .2, 1.8, .26, 13); cs = ['Dm', 'D', 'D', 'G']; T = [40.5, 41.2, 41.9, 42.6]; dr = []
    for i, t in enumerate(T): bb = .7 if i < 3 else .78; dr += [(t + z * bb, .3, 38, v) for z, v in ((0, 104), (1 / 3, 70), (.5, 92), (2 / 3, 72), (5 / 6, 84))]
    p.toca('taiko', [(40.15, .3, 38, 92), (40.27, .3, 38, 70), (40.383, .3, 38, 82)] + dr, -16); p.toca('chelos', ostinato(['D', 'D', 'D'], 40.5, .7, 38, 88) + ostinato(['G'], 42.6, .78, 38, 98), -19, .3); p.toca('bajos', ostinato(['D', 'D', 'D'], 40.5, .7, 26, 88) + ostinato(['G'], 42.6, .78, 26, 98), -20, .3)
    h = frase('0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2.6 A5'); h2 = frase('0 1.5 G5|1.5 .5 A5|2 1 B5'); p.toca('trompas', pon(h, .7 / 3, 41.2, -12, 110) + pon(h2, .26, 42.6, -12, 116), -16.5, -.2); p.toca('trompetas', pon(h, .7 / 3, 41.2, -12, 96, desde=0) + pon(h2, .26, 42.6, 0, 112), -20, -.35)
    p.toca('trombones', [(41.2, .5, k, 118) for k in (38, 45, 50, 54)] + [(42.6, .7, k, 118) for k in (43, 50, 55, 59)], -18, .35); p.toca('coro', [(42.6, .8, k, 110) for k in (55, 59, 62, 67)], -20); p.toca('timbal', [(41.2, .5, 38, 124), (42.6, .5, 43, 124)] + redoble(42.95, 43.38, 45, 60, 122, .045), -15); p.bate([(41.2, 49, 100), (42.6, 49, 108), (42.6, 57, 100)] + [(42.95 + i * .043, 38, 40 + 80 * (i / 10)) for i in range(10)], -20)
    p.pon(golpe(0, .5, .8, 4, 1.4), 41.2, -14, .15); p.pon(golpe(0, .5, .9, 5, 1.2), 42.6, -13, .15); P.append((p, ((40, 1), (43.372, 1), (43.382, 0)), -13.8))

    # 46,0 – 48,75 · batalla en menor hasta el virotazo; suspense; 49,95 ¡zas! y vuelve en mayor, riéndose, hasta el corte de 52,2
    b = .6; q = .2; t0 = 46.95; p = Parte(46., 52.2, -17, .25, 1.7, .24, 14); cs = ['Dm', 'Bb', 'Gm']
    p.toca('taiko', [(46.0 + i * .1583, .3, 38, 62 + 7 * i) for i in range(6)] + [(t0 + (i + z) * b, .3, k, v) for i in range(3) for z, k, v in ((0, 36, 118), (1 / 3, 38, 78), (.5, 38, 100), (2 / 3, 38, 80), (5 / 6, 38, 90))] + [(49.95 + (i + z) * .5625, .3, k, v) for i in range(3) for z, k, v in ((0, 36, 118), (.5, 38, 96), (5 / 6, 38, 84))], -16)
    p.toca('chelos', [(46.0, .9, 38, 90)] + ostinato(cs, t0, b, 38, 98, (0, 0, 0, 1, 0, 1)) + ostinato(['D', 'D', 'A'], 49.95, .5625, 38, 92), -18, .35); p.toca('bajos', [(46.0, .9, 26, 90)] + ostinato(cs, t0, b, 26, 98, (0, 0, 0, 1, 0, 1)) + ostinato(['D', 'D', 'A'], 49.95, .5625, 26, 92), -19, .3)
    p.toca('trompas', pon(menor(TEMA), q, t0, -12, 112, desde=-1, hasta=9) + pon(CORTO, .1875, 49.95, -12, 114, desde=0), -16, -.15); p.toca('trompetas', pon(menor(TEMA), q, t0, 0, 96, desde=3, hasta=9) + pon(CORTO, .1875, 49.95, 0, 108, desde=0), -17.5, -.3); p.toca('trombones', [(t0 + i * b, .3, k, 108) for i, c in enumerate(cs) for k in acorde(c, 45, 57)] + [(49.95 + i * .5625, .3, k, 108) for i, c in enumerate(('D', 'D', 'A', 'D')) for k in acorde(c, 45, 57)], -19, .35)
    p.toca('cuerda', [(t0 + (i + j / 12) * b, .045, k, 84 + 12 * (j % 3 == 0)) for i, c in enumerate(cs) for j in range(12) for k in acorde(c, 69, 78)[-2:]], -22, -.4); p.toca('tremolo', [(48.78, 1.14, k, 92) for k in (56, 62, 65, 71)], -21, 0, [(46, 110), (48.7, 60), (49.9, 127)])
    p.toca('timbal', [(t0 + i * b, .5, k, 112) for i, k in enumerate((38, 46, 43))] + redoble(48.95, 49.9, 44, 24, 90) + [(49.95, .5, 38, 122), (50.51, .3, 45, 96), (51.075, .3, 45, 100), (51.6375, .3, 38, 118), (51.92, .15, 45, 108)], -15); p.bate([(t0, 49, 104), (49.95, 49, 108), (49.95, 57, 96), (51.6375, 49, 96)] + [(49.95 + (i + z) * .5625, 38, v) for i in range(3) for z, v in ((0, 74), (1 / 3, 50), (.5, 66), (5 / 6, 62))], -21)
    p.toca('coro', [(t0 + i * b, b, k, 104) for i, c in enumerate(cs) for k in acorde(c, 57, 69)], -21); p.toca('flautin', pon(CORTO, .1875, 49.95, 12, 96, .7, desde=0), -25, .4); p.toca('trombones', [(51.92, .12, k, 112) for k in (45, 52, 55, 61)] + [(52.06, .13, k, 118) for k in (38, 50, 54, 57)], -18, .3); p.pon(golpe(0, .5, .8, 6, 1.4), 49.95, -14, .15)
    P.append((p, ((45.9, 1), (48.735, 1), (48.75, .8), (48.95, .55), (49.7, .8), (49.94, 1), (52.17, 1), (52.2, 0)), -14))

    # 53,65 – 59,6 · el imperio: cuatro islas a golpes y el pez a ritmo de jota
    p = Parte(53.6, 59.45, -17, 1., 2., .28, 15); H = [(54.5, 'G', 43, .85), (55.4, 'A', 45, .75), (56.2, 'Bm', 47, .46), (56.7, 'A7', 49, .46)]; pr = [(53.72, 'D', 38, .7)] + H
    p.toca('tremolo', [(t, d, k, 86) for t, c, r, d in pr for k in acorde(c, 57, 71)], -22, -.2, [(53.6, 50), (54.4, 100), (54.6, 90), (57.2, 124)]); p.toca('trombones', [(t, d * .8, k, 118) for t, c, r, d in H for k in [r] + acorde(c, 50, 62)], -16.5, .3); p.toca('trompas', [(t, d * .9, k, 112) for t, c, r, d in H for k in acorde(c, 57, 71)[-3:]], -17, -.2)
    p.toca('trompetas', [(t, d * .7, k, 110) for (t, c, r, d), k in zip(H, (74, 76, 78, 79))], -20, -.35); p.toca('coro', [(t, d, k, 110) for t, c, r, d in H for k in acorde(c, 57, 73)], -20); p.toca('timbal', [(t, .4, r - 5 if r > 45 else r, 122) for t, c, r, d in H] + redoble(53.8, 54.46, 38, 24, 84) + redoble(54.95, 55.37, 43, 40, 90) + redoble(55.8, 56.17, 45, 50, 96) + redoble(56.9, 57.18, 45, 70, 112), -15)
    p.toca('taiko', [(t, .5, 36, 122) for t, *_ in H] + [(57.2, .4, 38, 100)], -15); p.bate([(t, 49, 104) for t, *_ in H], -20); p.toca('chelos', [(53.72 + i * .13, .1, 38, 80 + 3 * i) for i in range(6)] + [(t + i * .15, .12, r, 90) for t, c, r, d in H for i in range(int(d / .15))], -20, .35)
    for i, (t, *_ ) in enumerate(H): p.pon(golpe(0, .5, .75, 20 + i, 1.), t, -15, .15)
    b = .7; q = b / 3; t0 = 57.2; mel = pon(CORTO, q, t0, 0, 100, .8, desde=0); p.toca('xilofono', mel, -23, .3); p.toca('pizz', mel + pon(CORTO, q, t0, -12, 90, .8, desde=0), -22, -.2); p.toca('fagot', [(t0 + i * b, .14, k, 100) for i, k in enumerate((38, 45, 45, 38))], -23, .2); p.toca('flauta', pon(CORTO, q, t0, 12, 86, .7, desde=0), -26, -.4)
    p.pon(rasgueo([(i * b + z * q, guit(c), v, d, .12) for i, c in enumerate(('D', 'D', 'A7')) for z, v, d in ((0, .9, 1), (1, .6, 1), (1.5, .5, -1), (2, .8, 1))] + [(3 * b, guit('D'), 1.1, 1, .5)], 3, 'guitarra', .35, 7), t0, -23, .4); p.pon(castanuelas([(i * b + z * q, v) for i in range(3) for z, v in ((0, 1), (1, .5), (1 + 1 / 3, .5), (1 + 2 / 3, .6), (2, .8))] + [(3 * b, 1)], 3), t0, -26, .4)
    P.append((p, ((53, 1), (59.5, 1), (60., 0)), -14.5))

    # 59,8 – 66 · al galope, en fa y con toda la cuerda; se va quedando en un solo la
    b = .85; q = b / 3; t0 = 59.85; p = Parte(59.6, 66., -17, .5, 3., .36, 16); mel = pon(TEMA, q, t0, 3, 100, 1., 0, 9) + [(t0 + 9 * q, 2 * q, 79, 98)]; cs = ['F', 'Dm', 'Bb', 'C']; e = [(59.6, 105), (62.2, 118), (62.9, 96), (63.4, 40), (63.8, 0)]
    p.toca('cuerda', mel, -14, -.35, e); p.toca('violin', mel, -17, -.2, e); p.toca('violin', [(t, d, k - 12, v) for t, d, k, v in mel], -17, -.1, e); p.toca('trompas', [(t0 + i * b, b, k, 92) for i, c in enumerate(cs) for k in acorde(c, 53, 65)] + [(t0 + 4 * b, .8, k, 80) for k in (53, 57, 60)], -20, .1, e); p.toca('chelo', [(t0, b, 45, 96), (t0 + b, b, 50, 96), (t0 + 2 * b, b, 46, 98), (t0 + 3 * b, .5 * b, 48, 96), (t0 + 3.5 * b, .5 * b, 52, 96), (t0 + 4 * b, .9, 53, 90)], -18, .4, e)
    p.toca('bajos', raices(cs + ['F'], t0, b, 29, 92, .96), -19, .3, e); p.toca('chelos', ostinato(cs, t0, b, 41, 80, (0, 1, 1, 2, 1, 1)), -22, .45, e); p.toca('coro_u', colchon(cs + ['F'], t0, b, 55, 67, 88), -24, 0, e); p.toca('arpa', [(t0 + (i + j / 6) * b, .5, (acorde(c, 53, 84) * 2)[j], 78) for i, c in enumerate(cs) for j in range(6)], -28, .5, e)
    p.toca('timbal', [(t0, .8, 41, 90), (t0 + 2 * b, .6, 46 - 12 + 12, 76), (t0 + 3 * b, .6, 48, 84)], -20)
    P.append((p, ((59, .7), (59.85, 1), (63, 1), (65.9, 1), (66.4, 0)), -14.8))
    p = Parte(62.7, 66.1, -24, .6, 3., .4, 17); p.toca('violin', [(t0 + 11 * q, 66.15 - t0 - 11 * q, 81, 92)], -22, -.15, [(62.7, 70), (63.6, 104), (64.6, 84), (65.6, 46), (66.1, 24)], azar=0); P.append((p, ((62.7, 1), (66.0, 1), (66.4, 0)), -22))

    # 66,0 – 68,9 · Ana
    t0 = 66.0; p = Parte(65.95, 68.85, -20, .25, 3.4, .42, 18); e = [(65.95, 92), (66.5, 112), (67.8, 96), (68.8, 50)]
    p.toca('cuerda_lenta', [(t0, 2.8, k, 84) for k in (50, 57, 62, 66, 69)], -20, -.2, e); p.toca('chelo', [(t0, 2.8, 38, 84), (t0, 2.8, 45, 80)], -22, .3, e); p.toca('coro_u', [(t0, 2.8, k, 80) for k in (54, 62, 66, 69)], -23, .1, e)
    p.toca('arpa', [(t0 + i * .055, 2, k, 88 - 2 * i) for i, k in enumerate((38, 45, 50, 54, 57, 62, 66, 69, 74, 78, 81, 86))], -20, .25, azar=.002); q = .36; h = frase('0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2 A5|5 1.6 F#5')
    p.toca('caja_musica', pon(h, q, 66.36, 0, 84), -24, -.1); p.toca('violin', pon(h, q, 66.36, 0, 76, 1.), -23, -.3, e); p.toca('celesta', [(66.0 + i * .11, .5, k, 60) for i, k in enumerate((86, 90, 93, 98))], -29, .4)
    P.append((p, ((65, 1), (68.6, 1), (68.88, 0)), -18.5))

    # 68,95 – 80,0 · la jota entera: 3 compases de arranque bajo la voz, el tema (8), la coda (3) y el acorde final en el 80,0
    b = 11.05 / 14; q = b / 3; t0 = 68.95; tA = t0 + 3 * b; tC = tA + 8 * b; F = 80.0; p = Parte(t0, 82., -13, .2, 2.7, .27, 19)
    cs = ['D', 'D', 'A7'] + ['D', 'D', 'D', 'A7', 'A7', 'A7', 'A7', 'D'] + ['G', 'D', 'A7']; ln = [38, 45, 45, 38, 42, 38, 45, 40, 45, 49, 50, 43, 42, 45]; mel = pon(TEMA, q, tA, 0, 112) + pon(CODA, q, tC, 0, 116, hasta=9); fin = lambda ks, v=122, d=1.7: [(F, d, k, v) for k in ks]
    seg2 = lambda ns: [(t, d, TERCERA[k], v - 8) for t, d, k, v in ns]; rel = lambda ns: [(t - t0, d, k, v) for t, d, k, v in ns]; TR = [(F, 1.6, 74, 118), (F, 1.6, 81, 118), (F, 1.6, 86, 118)]
    # rondalla: dos bandurrias, laúd y tres guitarras
    p.pon(punteo(rel(mel + TR), 12.9, 'bandurria', -.55, 14.5, 1), t0, -14.8, .6); p.pon(punteo(rel(seg2(mel) + [(F, 1.6, 78, 110)]), 12.9, 'bandurria', .5, 15.2, 2), t0, -18.5, .6); p.pon(punteo(rel([(t, d, k - 12, v) for t, d, k, v in mel] + [(F, 1.6, 62, 118)]), 12.9, 'laud', .15, 13.6, 3), t0, -18, .6)
    for g, (pan, sem, niv) in enumerate(((-.8, 11, -19), (.8, 12, -19), (0, 13, -21))):
        gs = [(i * b + z * q, guit(c)[(0 if z == 0 else 2):], v * (1.15 if i % 4 == 0 and z == 0 else 1), d, s) for i, c in enumerate(cs) for z, v, d, s in ((0, 1, 1, .2), (1, .7, 1, .07), (1 + 1 / 3, .55, -1, .07), (1 + 2 / 3, .6, 1, .07), (2, .85, 1, .16))]; p.pon(rasgueo(gs + [(F - t0, guit('D'), 1.3, 1, 1.9)], 12.9, 'guitarra', pan, sem), t0, niv, .5)
    ca = []
    for i in range(14): ca += [(i * b + z * q, v) for z, v in ((0, 1), (1, .5), (1 + 1 / 3, .5), (1 + 2 / 3, .62), (2, .85))] if i % 4 != 3 else [(i * b, 1)] + [(i * b + (1 + j / 5) * q, .42 + .05 * j) for j in range(5)] + [(i * b + 2 * q, .8), (i * b + 2.5 * q, .7)]
    p.pon(castanuelas(ca + [(F - t0, 1.2)], 12), t0, -18, .5); p.pon(palmas([(i * b, 1) for i in range(1, 14)] + [((i + 2 / 3) * b, .55) for i in range(3, 14)] + [(F - t0, 1.2)], 12), t0, -17.5, .8)
    # orquesta y coro
    p.toca('trompetas', [(t0, .5, k, 118) for k in (69, 74, 78)] + mel + fin((74, 78, 81), 120, 1.5), -14.5, -.25); p.toca('trompas', [(t0, 1.2, k, 112) for k in (57, 62, 66)] + [(t, d, k - 12, v) for t, d, k, v in mel] + fin((57, 62, 66)), -17, -.05); p.toca('cuerda', [(t, d, k + 12 if k < 81 else k, v) for t, d, k, v in mel] + [(t0, 2 * b, 81, 100), (t0 + 2 * b, .9 * b, 79, 100)] + fin((81, 86, 90)), -18, -.5)
    p.toca('cuerda', [(t0 + (i + z / 3) * b, q * .7, k, 92) for i, c in enumerate(cs) for z in (1, 2) for k in acorde(c, 55, 70)] + fin((62, 66, 69)), -23.5, .3); p.toca('trombones', [(t0 + i * b, q * (1.6 if i % 4 else 2.4), k, 112) for i, c in enumerate(cs) for k in acorde(c, 45, 58)] + [(F - q, q * .7, k, 120) for k in (45, 52, 55, 61)] + fin((38, 45, 50, 54, 57)), -19, .35)
    p.toca('tuba', [(t0 + i * b, q * 1.5, k - 12 if k > 40 else k, 112) for i, k in enumerate(ln)] + [(F - q, q * .7, 33, 116)] + fin((26, 38)), -19, .2); p.toca('chelos', [(t0 + (i + z / 3) * b, q * .85, k + o, v) for i, k in enumerate(ln) for z, o, v in ((0, 0, 112), (1, 7 if k in (38, 43, 45) else 0, 84), (2, 12 if k < 45 else 0, 90))] + fin((38, 50)), -18.5, .4)
    p.toca('coro', [(t0, 2.9 * b, k, 100) for k in (57, 62, 66)] + [(tA + i * b, b * .98, k, 114) for i, c in enumerate(cs[3:]) for k in acorde(c, 50, 69)] + fin((57, 62, 66, 69, 74, 78), 124, 1.8), -17.5, 0, [(t0, 96), (tA, 108), (tC, 118), (F, 127)])
    p.toca('timbal', [(t0 + i * b, .5, 45 if c == 'A7' else 43 if c == 'G' else 38, 120) for i, c in enumerate(cs)] + [(t0 + (i + 2 / 3) * b, .25, 45, 88) for i in range(14) if i % 4 != 3] + redoble(tA - b * .95, tA - .04, 45, 50, 116) + redoble(F - b * .64, F - .03, 45, 80, 122) + [(F, 1.5, 38, 127)] + redoble(F + .12, F + 1.0, 38, 96, 40, .06, 1), -14.5, .1)
    p.toca('taiko', [(t0 + i * b, .5, 36, 116) for i in range(14)] + [(t0 + (i + .5) * b, .3, 38, 76) for i in range(3, 14)] + [(F, 1, 33, 127), (F, 1, 38, 127)], -15.5); p.bate([(t0, 49, 122), (tA, 49, 122), (tA, 57, 110), (tA + 4 * b, 49, 100), (tC, 49, 118), (tC, 57, 104), (F, 49, 127), (F, 57, 127)] + [(t0 + (i + z / 3) * b, 38, v) for i in range(2, 14) for z, v in ((0, 70), (1, 46), (4 / 3, 40), (5 / 3, 44), (2, 62))], -19)
    p.toca('campanas', [(tA, 2, 74, 104), (tA + 4 * b, 2, 69, 96), (tC, 2, 79, 100), (F, 2, 74, 118), (F, 2, 62, 118)], -22, .3); p.toca('glock', [(t, d, k + 12, v - 10) for t, d, k, v in mel if t >= tA + 4 * b] + fin((98, 102)), -25, -.3); p.toca('flautin', [(t, d * .8, k + 12, v - 10) for t, d, k, v in mel if t >= tC - .01], -23, .5)
    p.pon(golpe(0, .8, 1.1, 30, 2.4), t0, -12.5, .12); p.pon(golpe(0, .5, .8, 31, 1.6), tA, -14, .12); p.pon(golpe(0, .9, 1.3, 32, 2.), F, -10.5, .12)
    P.append((p, ((68, 1), (81.2, 1), (81.97, 0)), -10.8)); return P

def repisa(x, f, d):
    """sube o baja d dB lo que queda por encima de f"""
    return x + causal(x, 'highpass', f) * (db(d) - 1)
def causal(x, tipo, f, o=1): return signal.sosfilt(signal.butter(o, f, tipo, fs=SR, output='sos'), x, axis=0)      # sin preeco: el silencio de antes de un golpe es silencio
def sin_sub(x): return causal(x, 'highpass', 38, 3)
def musica():
    y = np.zeros((n(DUR), 2)); inf = []
    with ThreadPoolExecutor(3) as ex:
        for p, auto, nivel in partes():
            x = sin_sub(p.suena(ex)); x = x + causal(x, 'bandpass', [70, 190]) * .35
            if p.t0 == 68.95: x = repisa(repisa(x + causal(x, 'bandpass', [110, 330]) * .45, 2600, -3.5), 7500, -4)
            x = recorta(x, p.t0, *auto); g = nivel - momento(x)
            if p.t0 == 68.95: g = -13.2 - S.lufs(x[n(2.4):n(11)]); x = S.limita(x * db(g), -3.2, 7); g = 0       # la jota, sola, a -13 LUFS; los picos del parche se doman aquí
            mete(y, x, p.t0, db(g)); inf.append((p.t0, p.t1, round(g, 1)))
    return y

# ---------- efectos ----------
R = np.random.default_rng(1200)                                   # año arriba, año abajo
def env(t, *pts): a, b = zip(*pts); return np.interp(t, a, b)
def casco(peso=1., hierba=1., r=R):
    """un casco sobre césped: el cuerpo en 55-110 Hz, el crujido de la tierra y la brizna que salta"""
    x = tt(.26); f = r.uniform(.93, 1.07); y = barrido(170 * f, 52 * f, .26, .018) * np.exp(-x / .05) * 1.5 * peso + barrido(330 * f, 120 * f, .26, .008) * np.exp(-x / .018) * .8
    y += pa(r.standard_normal(len(x)), 520) * np.exp(-x / .032) * 1.6 * peso; y += pbanda(r.standard_normal(len(x)), 700, 2600) * (np.exp(-x / .012) * .55 + np.exp(-((x - .05) / .022) ** 2) * .22) * hierba
    return y * np.minimum(1, x / .0008)
def galope(t0, t1, dist, pan, zancadas=2.1, r=R, arneses=.05):
    """tres golpes y suspensión (posterior, diagonal que cae doble, anterior de mano), 2,1 zancadas por segundo.
    dist(t) en metros: volumen, brillo y sala; pan(t); zancadas puede ser función de t"""
    y = np.zeros((n(t1 - t0 + .6), 2)); lej = np.zeros_like(y); t = t0; z = zancadas if callable(zancadas) else (lambda t: zancadas)
    while t < t1:
        T = 1 / z(t)
        for f, w in ((0, .82), (.195, .74), (.225, .42), (.40, 1.12)):
            u = t + f * T + r.normal(0, .004)
            if u > t1: break
            d = max(1.2, dist(u)); g = min(1.6, 3 / d); x = casco(w * r.uniform(.9, 1.1), r=r); x = x * .9 if d < 6 else pa(x, max(260, 9000 / d))
            mete(y, paneo(x, np.clip(pan(u) + r.uniform(-.06, .06), -1, 1)), u - t0, g); mete(lej, paneo(x, pan(u) * .5), u - t0, g ** .6 * .35)
            if arneses: k = tt(.12); s = sum(np.sin(2 * np.pi * q * r.uniform(.98, 1.02) * k + r.uniform(0, 6)) for q in (3150, 4720, 6900, 8800)) * np.exp(-k / .025); mete(y, paneo(s, pan(u)), u - t0 + .012, g * arneses * r.uniform(.2, 1))
        t += T
    return S.reverb(lej, 1.6, .9, 120, 2500, .03)[:len(y)] * .5 + y

def relincho(seg=1.7, f0=1080, sem=1, brio=1.):
    """relincho: arranque que sube, meseta chillada y bajada a golpes de glotis (de 13 a 8 por segundo; cada golpe entra agudo y cae).
    Dos voces a la vez que no casan, la aguda silbada y la grave rota, por los formantes de una cabeza larga, con el aire de los ollares"""
    r = np.random.default_rng(sem); N = n(seg); x = np.arange(N) / SR; u = x / seg; rizo = lambda por_s: np.interp(x, np.linspace(0, seg, int(seg * por_s)), r.normal(0, 1, int(seg * por_s)))
    base = f0 * env(u, (0, .40), (.04, .58), (.11, .97), (.27, 1.06), (.42, .97), (.6, .76), (.8, .57), (1, .40)); ritmo = env(u, (0, 13), (.4, 12.5), (1, 8.2)); w = np.cumsum(ritmo * (1 + .10 * rizo(9))) / SR % 1
    golpe_ = (1 - np.exp(-w * 22)) * np.exp(-w * 2.1); golpe_ /= golpe_.max(); golpe_ = pa(golpe_, 70, 1); tiembla = env(u, (0, 0), (.22, .06), (.38, .35), (.55, .85), (1, 1))
    f = base * (1 + tiembla * .17 * (golpe_ - .55) + .013 * rizo(170) + .02 * rizo(14)); aire = r.standard_normal(N); ph = 2 * np.pi * np.cumsum(f) / SR; y = np.zeros(N)
    for h in range(1, 13): y += np.sin(h * ph + r.uniform(0, 6)) * h ** -.7 * (f * h < 15000)
    ronco = 1 + .55 * np.clip(rizo(620), -1.6, 1.6); g = 2 * np.pi * np.cumsum(f * .413 * (1 + .03 * rizo(200))) / SR; rota = signal.sawtooth(g) * (1 + .9 * np.clip(rizo(430), -1.5, 1.5))
    y = np.tanh(y * ronco * .75 + rota * env(u, (0, 1.7), (.10, .8), (.35, .7), (.6, 1.2), (1, 1.8))); am = 1 - tiembla * .93 * (1 - golpe_); y = y * am
    y += pbanda(aire, 1100, 7500) * (env(u, (0, .3), (.4, .28), (.7, .1)) + .34 * am) * env(u, (0, 1.), (.1, .6), (.5, .6), (1, 1.1)); o = y * .10
    for q, a_, a in ((720, .24, 1.1), (1420, .22, 1.05), (2550, .2, .85), (3800, .2, .55), (6000, .25, .25)): o += pbanda(y, q * (1 - a_), q * (1 + a_), 1) * a
    o *= env(u, (0, 0), (.02, .5), (.11, 1), (.45, .95), (.75, .7), (.95, .35), (1, 0)) * brio; z = np.zeros((N + n(.3), 2)); mete(z, est(pb(o, 300)), 0); mete(z, bufido(.42, sem + 1) * .55, seg - .14); return z
def bufido(seg=.55, sem=1):
    """resoplido: chorro de aire por los ollares con el belfo batiendo a unos 24 Hz"""
    r = np.random.default_rng(sem); N = n(seg); x = np.arange(N) / SR; u = x / seg; a = r.standard_normal(N); f = 2 * np.pi * np.cumsum(env(u, (0, 30), (1, 17))) / SR; b = np.clip(.5 + .5 * np.sin(f), 0, 1) ** 1.6
    y = pbanda(a, 350, 1300, 1) * 1.2 + pbanda(a, 1700, 5200, 1) * .6; y = y * (.25 + .9 * b * env(u, (0, .2), (.3, 1), (1, 1))) * env(u, (0, 0), (.06, 1), (.35, .8), (1, 0)); return est(y + barrido(140, 80, seg, .1) * b * .25 * env(u, (0, 0), (.2, 1), (1, 0)))
def cuerno():
    """cuerno de guerra: la y re, una cuarta arriba: las dos primeras notas del tema"""
    seg = 2.6; x = tt(seg); f = env(x, (0, 104), (.07, 110), (.36, 110), (.43, 146.8), (2.2, 146.8), (2.6, 141)); f = f * (1 + .006 * np.sin(2 * np.pi * 5.1 * x) * np.clip((x - .8) / .6, 0, 1)); ph = 2 * np.pi * np.cumsum(f) / SR
    fz = env(x, (0, 0), (.05, .7), (.30, .75), (.38, .5), (.5, .9), (1.6, 1), (2.2, .8), (2.6, 0)); y = np.zeros((len(x), 2))
    for c in (0, 1):
        for h in range(1, 26): y[:, c] += np.sin(h * ph * (1 + (c * 2 - 1) * .0007) + h * h * .7) * np.exp(-h / (1.2 + 7 * fz ** 2)) * (1 + .8 * np.exp(-((h * 146 - 560) / 260) ** 2))
    y = np.tanh(y * fz[:, None] * .7) + pbanda(np.stack([R.standard_normal(len(x))] * 2, 1), 300, 1800) * (fz * .05)[:, None]; return S.reverb(y, 3.4, .75, 90, 3800, .05)
def metal(parc, seg, golpe_=.4, r=R):
    """chapa: parciales sueltos, cada uno con su muerte"""
    x = tt(seg); y = np.zeros((len(x), 2))
    for f, a, tau in parc:
        for c in (0, 1): y[:, c] += a * np.sin(2 * np.pi * f * (1 + c * .0011) * x + r.uniform(0, 6.28)) * np.exp(-x / tau)
    return (y + pb(np.stack([r.standard_normal(len(x))] * 2, 1), 2500) * (np.exp(-x / .003) * golpe_)[:, None]) * np.minimum(1, x / .0004)[:, None]
def espada():
    x = tt(.42); f = env(x, (0, 1900), (.3, 5200), (.42, 7400)); roce = np.zeros(len(x)); a = R.standard_normal(len(x)); 
    for c in np.geomspace(1500, 9500, 12): roce += pbanda(a, c * .88, min(c * 1.13, 18000)) * np.exp(-(np.log2(f / c) / .3) ** 2)
    roce *= env(x, (0, 0), (.04, .5), (.3, 1), (.42, 0)) * (1 + .4 * np.sin(2 * np.pi * 190 * x)); y = np.zeros((n(2.2), 2)); mete(y, paneo(roce, .1), 0, .9)
    mete(y, metal(((2210, .45, .30), (3480, .5, .42), (5170, .45, .45), (6930, .35, .36), (8820, .3, .28), (11300, .15, .2)), 1.8, .2), .30, .5); return S.reverb(y, 1.6, .25, 1500, 11000)[:n(2.2)]
def campana():
    """la campana de Huesca, en re: zumbido, prima, tercera menor, quinta, nominal y las que chirrían, por parejas que baten"""
    seg = 6.5; x = tt(seg); y = np.zeros((len(x), 2)); P = ((36.7, .5, 1.6), (73.6, 1.0, 5.2), (147.1, .85, 3.4), (175.4, .75, 2.7), (221.8, .42, 1.9), (294.6, .8, 2.0), (371.5, .3, 1.2), (442.7, .42, 1.1), (590.9, .45, .8), (748, .25, .55), (893, .25, .45), (1214, .2, .3), (1570, .14, .22), (2010, .1, .16), (2660, .08, .11))
    for i, (f, a, tau) in enumerate(P):
        for c in (0, 1):
            for d in (-1, 1): y[:, c] += .5 * a * np.sin(2 * np.pi * (f + d * (.22 + .012 * i * i ** .5)) * x + c * .8 * d + i) * np.exp(-x / tau)
    y += (pa(R.standard_normal(len(x)), 900) * np.exp(-x / .02) * .8 + barrido(120, 40, seg, .05) * np.exp(-x / .22) * 1.2)[:, None]; return S.reverb(np.tanh(y * .45) * 1.6, 4.5, .32, 70, 3500, .03)
def dardo():
    """el virote: chasquido de la nuez, silbido que se acerca… y a los 0,45 s, el casco"""
    y = np.zeros((n(2.2), 2)); k = tt(.05); mete(y, paneo(pbanda(R.standard_normal(len(k)), 700, 4000) * np.exp(-k / .008), .8), 0, .9); x = tt(.44); f = env(x, (0, 3300), (.34, 2900), (.44, 1700)); a = R.standard_normal(len(x)); s = np.zeros(len(x))
    for c in np.geomspace(1300, 5000, 14): s += pbanda(a, c * .94, c * 1.06) * np.exp(-(np.log2(f / c) / .12) ** 2)
    s = s * 1.4 + np.sin(2 * np.pi * np.cumsum(f) / SR) * .12; s *= (x / .44) ** 2.4; p = env(x, (0, .9), (.44, 0)); mete(y, np.stack([s * np.cos((p + 1) * np.pi / 4), s * np.sin((p + 1) * np.pi / 4)], 1) * 1.3, .008)
    z = tt(.5); toc = barrido(420, 95, .5, .012) * np.exp(-z / .045) * 1.5 + pa(R.standard_normal(len(z)), 1800) * np.exp(-z / .007); mete(y, est(toc), .45, 1.2); mete(y, metal(((612, .5, .10), (1385, .55, .16), (2290, .4, .22), (3120, .35, .2), (5230, .3, .16), (7650, .2, .1)), 1., .5), .45, .55)
    v = tt(.62); fr = env(v, (0, 31), (.62, 15)); vib = signal.sawtooth(2 * np.pi * np.cumsum(118 + 34 * np.sin(2 * np.pi * np.cumsum(fr) / SR)) / SR, .5); vib = pbanda(vib, 140, 1500) * (.55 + .45 * np.sin(2 * np.pi * np.cumsum(fr) / SR)) * np.exp(-v / .2); mete(y, est(vib), .462, .75); return y      # el astil se queda vibrando
def manotazo():
    y = np.zeros((n(1.6), 2)); x = tt(.2); mete(y, est(pbanda(R.standard_normal(len(x)), 500, 3800) * np.exp(-x / .014) * 1.3 + barrido(260, 85, .2, .015) * np.exp(-x / .035)), 0); mete(y, metal(((540, .6, .12), (1210, .6, .2), (1985, .5, .26), (2870, .4, .28), (4410, .35, .22), (6240, .3, .16), (8900, .2, .1)), 1.2, .6), 0, .6)
    v = tt(.75); f = env(v, (0, 1500), (.2, 2500), (.75, 900)); a = R.standard_normal(len(v)); s = np.zeros(len(v))                       # y el virote se va dando vueltas
    for c in np.geomspace(700, 4200, 14): s += pbanda(a, c * .93, c * 1.07) * np.exp(-(np.log2(f / c) / .16) ** 2)
    s *= (.35 + .65 * np.clip(np.sin(2 * np.pi * np.cumsum(env(v, (0, 17), (.75, 11))) / SR), 0, 1)) * env(v, (0, 0), (.05, 1), (.75, 0)); p = env(v, (0, 0), (.75, -1)); mete(y, np.stack([s * np.cos((p + 1) * np.pi / 4), s * np.sin((p + 1) * np.pi / 4)], 1) * 1.3, .03, .9); return y
def corona():
    """oro macizo sobre roble: golpe y se queda bailando"""
    y = np.zeros((n(1.6), 2)); P = ((655, .5, .22), (1130, .6, .34), (1790, .55, .4), (2540, .5, .42), (3610, .4, .34), (4880, .3, .26), (6720, .22, .18), (9100, .12, .1)); z = tt(.3); mete(y, est(barrido(240, 88, .3, .02) * np.exp(-z / .06) * 1.6 + pa(R.standard_normal(len(z)), 700) * np.exp(-z / .02)), 0)
    t, d, g = 0, .135, 1.
    for i in range(9): mete(y, metal([(f * R.uniform(.995, 1.005), a, u * (1 if i == 0 else .35)) for f, a, u in P], 1.2 if i == 0 else .4, .4), t, .55 * g); t += d; d *= .80; g *= .62
    return S.reverb(y, 1.2, .22, 300, 9000)[:n(1.6)]
def tintin(seg=1.4): return S.reverb(metal(((2093, .5, .5), (3140, .35, .35), (5270, .4, .32), (8370, .25, .2)), seg, .15), 1.2, .25, 900, 11000)[:n(seg)]
def din(k=91): return S.reverb(metal([(440 * 2 ** ((k - 69) / 12) * h, a, u) for h, a, u in ((1, 1, .55), (2.76, .35, .3), (5.4, .2, .14))], 1.6, .12), 1.1, .2, 600, 10000)[:n(1.6)]
def ola(seg=1.6, sem=1):
    S.rng = np.random.default_rng(sem); x = np.linspace(0, 1, n(seg)); r = S.ruido(seg); e = env(x, (0, 0), (.16, 1), (.35, .7), (1, 0)); return pa(r, 700) * (e ** 1.5)[:, None] + pbanda(r, 900, 9000) * (e * env(x, (0, .3), (.2, 1), (1, .5)) * .55)[:, None]
def gaviota(k=3, sem=1):
    r = np.random.default_rng(sem); y = np.zeros((n(.27 * k + .4), 2))
    for i in range(k):
        d = r.uniform(.17, .23); x = tt(d); f = env(x / d, (0, 1250), (.18, 1900), (.45, 1650), (1, 1020)) * (1 + .02 * np.sin(2 * np.pi * 38 * x)); ph = 2 * np.pi * np.cumsum(f) / SR; s = sum(np.sin(h * ph) * a for h, a in ((1, .7), (2, 1), (3, .7), (4, .4), (5, .25))); s = np.tanh(s) * np.sin(np.pi * np.minimum(1, x / d)) ** .6 * (1 + .3 * r.standard_normal(len(x))); mete(y, paneo(s, -.4 + .25 * i), i * .25, .8 - .12 * i)
    return S.reverb(y, 1.4, .3, 500, 7000)[:len(y)]
def aguila():
    seg = .95; x = tt(seg); u = x / seg; f = env(u, (0, 2300), (.08, 3150), (.3, 2900), (1, 1950)) * (1 + .012 * np.sin(2 * np.pi * 46 * x)); ph = 2 * np.pi * np.cumsum(f) / SR; s = np.tanh((np.sin(ph) + .5 * np.sin(2 * ph) + .2 * np.sin(3 * ph)) * (1 + .5 * pa(R.standard_normal(len(x)), 300) * 6)) * env(u, (0, 0), (.06, 1), (.6, .7), (1, 0)); return S.reverb(paneo(s, .55), 3.2, .9, 700, 6000, .09)
def lejos(x, seg=1.8, mz=.7, agudo=4200): return S.reverb(pa(x, 6500), seg, mz, 200, agudo, .045)
def aire(seg, f0, f1, pic, q, sem): S.rng = np.random.default_rng(sem); return S.soplido(seg, f0, f1, pic, q)
def crudo(k, d=-30): return S.recorta(S.leer(k), d, .002)

def efectos():
    y = np.zeros((n(DUR) + n(6), 2))
    def ef(x, t, niv, pan=None, ent=0., sal=0., dst=y):
        """un sonido en el segundo u, con su mejor momento a niv LUFS"""
        x = est(np.asarray(x, float)); x = paneo(x, pan) if pan is not None else x
        if ent or sal: x = S.bordes(x, max(ent, .0005), max(sal, .01))
        if t < 0: x, t = x[n(-t):], 0
        mete(dst, x * db(niv - momento(x)), t)
    murm = S.leer('publico_murmullo'); rug = S.leer('publico_rugido')
    # estadio
    x = murm[:n(6.2)].copy(); x *= env(tt(6.2), (0, 0), (.12, 1), (1.1, .9), (3, .55), (5.2, .5), (5.45, .22), (6.2, 0))[:, None]; ef(pa(x, 3800), 0, -23); ef(S.leer('publico_uh')[n(.1):n(2.6)], .95, -27, sal=.8); x = S.leer('publico_ooh')[:n(2.6)]; ef(x, 4.25, -24, ent=.5, sal=1.)
    x = tt(5.6); S.rng = np.random.default_rng(4); tr = pa(S.ruido(5.6), 95) * (1 + .35 * np.sin(2 * np.pi * 7.5 * x))[:, None] * env(x, (0, .15), (3, .5), (5.3, 1.2), (5.6, 0))[:, None]; ef(tr, 0, -20)
    ef(cuerno(), .60, -17.5); g = galope(1.2, 5.3, lambda t: env(t, (1.2, 60), (3, 26), (4.4, 9), (5.3, 1.6)), lambda t: env(t, (1.2, -.75), (3.4, -.45), (5.3, .05)), 2.1); ef(g, 1.2, -13.5)
    z = np.zeros((n(.7), 2)); mete(z, est(casco(1.2)), 0); mete(z, est(casco(1.9)), .06); mete(z, pbanda(S.ruido(.5), 400, 3500) * np.exp(-tt(.5) / .09)[:, None], .05, .35); ef(z, 5.34, -13); ef(lejos(paneo(relincho(1.4, 1060, 7), -.25)), 3.9, -17.5); ef(bufido(.42, 3), 4.92, -23, 0)
    # el salto, a cámara lenta
    x = aire(2.55, 90, 900, .3, .9, 5); ef(x, 5.42, -18); ef(aire(1.5, 260, 3600, .97, .55, 6), 6.42, -23); lat = S.latido()
    for t, v in ((5.98, -19), (6.98, -18)): ef(S.bordes(pa(lat, 220), .006, .05), t, v)
    # cambios de plano: cada soplido, distinto; el pico, en el corte
    for t, seg, a, b, pc, q, v, s in ((13.0, .75, 260, 2600, .72, .5, -25, 11), (16.4, .5, 900, 5200, .6, .45, -29, 12), (20.0, .95, 1500, 160, .55, .6, -26, 13), (25.2, .6, 3500, 8000, .5, .4, -33, 14), (28.8, .55, 500, 4200, .7, .5, -28, 15), (31.7, .45, 3000, 420, .5, .5, -26, 16), (36.1, .5, 700, 6000, .6, .4, -28, 17), (40.1, .8, 200, 1900, .7, .6, -25, 18), (46.9, .7, 180, 3200, .75, .5, -24, 19), (53.6, .85, 2200, 240, .5, .6, -26, 20), (59.8, 1.1, 150, 1300, .6, .7, -24, 21), (65.6, 1.2, 1800, 7000, .55, .5, -33, 22), (68.9, .7, 260, 6500, .9, .6, -21, 23)): ef(aire(seg, a, b, pc, q, s), t - seg * pc, v)
    # Pirineos y castillo
    v = S.leer('viento')[:n(8.9)]; v = v * env(tt(len(v) / SR), (0, 0), (.3, 1), (4.8, .9), (5.6, .5), (8.4, 0))[:, None]; ef(v, 7.9, -25); ef(aguila(), 9.36, -27); ef(aguila()[:n(2.4)], 11.75, -31, sal=.5)
    # nobles: balones botando, cada uno a lo suyo
    b = S.recorta(S.leer('balon'), -26, .001)[:n(.35)]
    for t, p, h, v in ((16.62, -.6, .30, -26), (17.62, .5, .25, -27), (18.72, -.2, .28, -26), (19.74, .7, .22, -25)):
        d, g = h, 0
        for i in range(5): ef(S.bordes(b, .0005, .1), t, v - g, p); t += d; d *= .74; g += 3.2
    # campana de Huesca: BONG, y la cola se aparta para que «Nadie volvió…» suene en seco
    c = campana(); ef(recorta(c, 22.7, (22.7, 1), (22.94, .95), (23.2, .24), (23.8, .15), (24.75, .12), (25.0, .09), (25.5, 0), (99, 0)), 22.70, -10.5)
    # Petronila: el chupete
    for t in (26.98, 27.13, 28.62, 28.76): k = tt(.07); f = env(k, (0, 520), (.03, 900), (.07, 640)); ef(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * k / .07) ** 2 + pbanda(R.standard_normal(len(k)), 900, 3000) * np.exp(-((k - .05) / .008) ** 2) * .8, t, -29, .15)
    ef(corona(), 29.90, -13)
    # la playa
    ef(ola(1.0, 2), 31.0, -19, sal=.12); ef(gaviota(2, 2), 31.16, -24, sal=.1); x = ola(.9, 3); ef(x, 35.47, -20, sal=.15); ef(gaviota(2, 5), 35.62, -25, sal=.1)
    # Jaime
    ef(relincho(1.75, 1180, 21, 1.1), 33.42, -13.5, .12); ef(espada(), 34.40 - .30, -21.5, .1, sal=.7); ef(bufido(.4, 9), 36.42, -28, .3); ef(bufido(.34, 12), 39.0, -21, .2); ef(din(91), 39.80, -20, .1)
    # mapa: chincheta y «venía de serie»
    for t, v in ((41.2, -21), (42.6, -21)): k = tt(.12); ef(est(barrido(900, 260, .12, .006) * np.exp(-k / .02) + pbanda(R.standard_normal(len(k)), 1500, 6000) * np.exp(-k / .004)), t, v)
    k = tt(.03); ef(est(pbanda(R.standard_normal(len(k)), 1800, 6500) * np.exp(-k / .004)), 45.04, -27); ef(din(86), 45.10, -19, -.1)
    # la flecha: el galope sigue aunque la música se calle
    g = galope(46.75, 53.55, lambda t: 2.6, lambda t: .25 * np.sin(t * .9), 2.1); g *= env(tt(len(g) / SR) + 46.75, (46.75, .5), (47.3, 1), (52.1, 1), (52.3, .5), (53.2, .4), (53.6, 0))[:, None]; ef(g, 46.75, -20)
    ef(dardo(), 48.30, -13.5); ef(manotazo(), 49.95, -13)
    # islas y peces
    ef(crudo('chapoteo', -20)[:n(.9)], 57.992, -20, -.15, sal=.4); ef(crudo('chapoteo', -20)[:n(1.1)], 59.292, -17, .15, sal=.5); x = ola(3.8, 8); ef(x, 53.7, -28)
    # al galope hacia el sol, y se va parando
    z = lambda t: env(t, (59.8, 2.1), (62.2, 2.05), (65, 1.15)); g = galope(59.85, 64.6, lambda t: env(t, (59.8, 14), (62.4, 5), (65, 4)), lambda t: env(t, (59.8, .5), (63, 0)), z); g *= env(tt(len(g) / SR) + 59.85, (59.85, 1), (62.4, .9), (63.2, .4), (64.7, 0))[:, None]; ef(pa(g, 4200), 59.85, -20); v = S.leer('viento')[n(1):n(7.6)]; v = v * env(tt(len(v) / SR), (0, 0), (1, 1), (4, .8), (6.6, 0))[:, None]; ef(v, 59.8, -30)
    # Ana
    ef(S.leer('brillo'), 66.0, -26, sal=.6); ef(tintin(), 68.20, -21, .1)
    # estadio: pitido final, rugido, palmas, confeti
    pi = S.recorta(S.leer('silbato'), -28, .001, -32)[:n(.22)]; pl = S.recorta(S.leer('silbato_largo'), -28, .001, -32); ef(S.bordes(pi, .001, .04), 68.95, -15, .15); ef(S.bordes(pi, .001, .04), 69.24, -15, .15); ef(pl[:n(1.1)], 69.55, -15.5, .15, sal=.2)
    x = S.leer('publico_gol')[n(.45):]; ef(x, 68.98, -15, sal=1.5); L = 12.9; x = np.zeros((n(L), 2)); r2 = S.bordes(rug, .8, 1.5); mete(x, r2, 0); mete(x, r2[::1], len(r2) / SR - 1.4); x *= env(tt(L), (0, .8), (2.5, .8), (4.5, .5), (10.4, .55), (11.0, 1), (12.0, .7), (12.95, 0))[:, None]; ef(x, 69.05, -18.5)
    ef(S.leer('confeti'), 69.10, -20, -.5, sal=.4); ef(S.leer('confeti'), 69.32, -21, .5, sal=.4); ef(S.leer('confeti')[:n(1.6)], 80.02, -22, sal=.5); ef(S.leer('publico_gol')[n(.55):n(2.6)], 79.98, -17, sal=1.1); ef(relincho(1.6, 1130, 33), 72.0, -15.5, .35); ef(espada(), 73.0 - .30, -19, -.2, sal=.7)
    y = sin_sub(y[:n(DUR)]); f = n(.5); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5; return y

# ---------- voz y mezcla ----------
FRASES = (  # principio y fin de cada frase en u, y a qué altura va (dB sobre la normal)
    (5.40, 7.95, 0), (8.25, 9.55, 0), (9.65, 11.85, 0), (12.08, 12.75, -1), (13.05, 14.40, .5), (14.55, 16.15, 0), (16.38, 19.85, 0), (20.15, 22.6, -.5), (22.98, 24.95, -1), (25.22, 28.62, 0), (28.85, 30.1, 0), (30.22, 30.95, 0), (30.96, 31.45, -.5), (31.75, 33.1, 0), (33.34, 34.45, 3.6), (34.5, 35.03, -.5), (35.04, 35.95, -1), (36.15, 39.05, 0), (39.12, 39.58, 0), (39.59, 39.95, -1),
    (40.13, 41.8, 0), (41.84, 43.15, 0), (43.3, 44.02, 0), (44.1, 46.85, 0), (46.95, 49.06, .5), (49.07, 51.18, 0), (51.2, 52.05, -.5), (52.18, 52.89, -.5), (52.9, 53.68, -.5), (53.78, 59.65, 0), (59.88, 61.75, 0), (61.76, 62.98, -.5), (63.5, 64.02, -1), (64.2, 65.05, -1), (65.94, 66.35, -1.5), (66.58, 68.8, 0), (68.90, 71.45, 3.4))
def nivel_voz(x):
    """altura de una frase: percentil 90 de su RMS de 40 ms"""
    k = n(.04); e = np.sqrt(np.convolve(mono(x) ** 2, np.ones(k) / k, 'same')[::200]); return 20 * np.log10(np.percentile(e[e > e.max() * .03], 90) + 1e-9)
def voz():
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', A.narracion, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True); v = np.frombuffer(r.stdout, np.float32).astype(np.float64); v = pb(v, 80); v = v + pbanda(v, 2400, 5600, 1) * .22 - pbanda(v, 220, 420, 1) * .10
    x = np.zeros(n(DUR)); i = n(VOZ0); x[i:i + len(v)] = v[:len(x) - i]; t = np.arange(len(x)) / SR; pts = []
    for a, b, d in FRASES: g = np.clip(-17 + d - nivel_voz(x[n(a):n(b)]), -12, 11); pts += [(a + .02, g), (b - .02, g)]
    tp, gp = zip(*pts); x = x * db(np.interp(t, tp, gp))
    e = np.sqrt(signal.sosfiltfilt(signal.butter(1, 12, 'low', fs=SR, output='sos'), x ** 2).clip(1e-12)); L = 20 * np.log10(e); red = np.maximum(0, L + 17) * .45; x = x * db(-red)                   # compresor suave 1,8:1
    y = est(x); s = S.reverb(y * .5, .8, .10, 300, 5000, .018)[:len(y)] - y * .5; y = y + s; return y * db(-11 - momento(y))

def presencia(x, k=.12):
    """energía de 300 a 4000 Hz, suavizada"""
    b = signal.sosfiltfilt(signal.butter(4, [300, 4000], 'band', fs=SR, output='sos'), x, axis=0); w = n(k); return np.convolve((b ** 2).mean(1), np.hanning(w) / np.hanning(w).sum(), 'same')
# (segundo, cuánto dura, cuánto se libra de agacharse): el ataque de los golpes que coinciden con la voz, y la música justo antes de callarse
ASOMA = ((5.30, .12, 1), (7.86, .3, 1), (12.80, .24, .8), (13.09, .045, .8), (22.46, .09, 1), (22.69, .22, 1), (29.89, .08, .6), (33.04, .19, 1), (33.36, .085, 1), (34.38, .10, .8), (35.49, .05, .5), (39.79, .05, .5), (41.19, .05, .7), (42.59, .05, .7), (43.14, .24, 1), (48.74, .06, .7), (49.94, .06, .7), (51.97, .23, 1), (54.49, .05, .7), (55.39, .05, .7), (56.19, .05, .7), (56.69, .05, .7), (57.99, .05, .5), (59.29, .05, .5), (66.30, .24, .85), (68.19, .06, .5), (68.93, .06, 1))
def agacha(cama, v, margen=10.5, fondo=-26):
    """lo que suene bajo la voz queda margen dB por debajo de la frase entre 300 y 4000 Hz; los graves y los agudos bajan mucho menos"""
    N = len(v); t = np.arange(N) / SR; pv = presencia(v, .05); obj = np.full(N, 1.0); hay = np.zeros(N, bool)
    for a, b, d_ in FRASES:
        q = pv[n(a):n(b)]; on = np.flatnonzero(q > q.max() * .012); i, j = n(a) + on[0] - n(.03), n(a) + on[-1] + n(.05); u = 10 * np.log10(np.mean(q[on])); obj[i:j] = u - margen - (1.5 if d_ > 3 else 0); hay[i:j] = True
    c = 10 * np.log10(presencia(cama, .10) + 1e-12); c = maximum_filter1d(c, n(.06)); g = np.where(hay, np.clip(obj - c, fondo, 0), 0.)
    g = np.minimum(g, .6 * minimum_filter1d(g, n(.46)))                                                   # en los huecos cortos entre frases la música no sube del todo: que no bombee
    h = n(.13); g = minimum_filter1d(g, h); k = np.hanning(h); g = np.convolve(np.pad(g, h, 'edge'), k / k.sum(), 'same')[h:-h]
    asoma = np.zeros(N)
    for a, d, q in ASOMA: asoma = np.maximum(asoma, q * np.interp(t, [a - .012, a, a + d, a + d + .045], [0, 1, 1, 0])); graves = np.convolve(np.pad(maximum_filter1d(asoma, n(.22)), h, 'edge'), k / k.sum(), 'same')[h:-h]
    g = g * (1 - asoma)
    g2 = np.maximum(g * .42, -8) * (1 - .6 * graves); f = lambda x: (lambda q: q * db(g)[:, None] + (x - q) * db(g2)[:, None])(pbanda(x, 260, 4600)); return f, g

def pico_real(x):
    return 20 * np.log10(max(np.abs(signal.resample_poly(x[i:i + SR * 5], 4, 1, axis=0)).max() for i in range(0, len(x), SR * 5)) + 1e-9)
def main():
    import soundfile as sf
    mus, fx, v = musica(), efectos(), voz(); sale = lambda k, x: sf.write(os.path.join(A.pistas, k + '.wav'), x.astype(np.float32), SR, subtype='FLOAT')
    e = 10 * np.log10(presencia(fx, .06) + 1e-9); fuerte = signal.sosfiltfilt(signal.butter(1, 6, 'low', fs=SR, output='sos'), np.clip((e + 27) / 12, 0, 1)); mus = mus * db(-3.0 * np.clip(fuerte, 0, 1))[:, None]     # la música se aparta un poco de los golpes
    k, g = agacha(mus + fx, v); cama = k(mus + fx)
    mz = cama + v; mz = S.limita(mz, -1.9, 5); mz[-n(.02):] *= np.linspace(1, 0, n(.02))[:, None]
    sale('musica', k(mus)); sale('efectos', k(fx)); sale('voz', v); sale('cama', cama); sale('musica_sola', mus); sale('efectos_solos', fx); sale('mezcla', mz); np.save(os.path.join(A.pistas, 'agacha.npy'), g[::441].astype(np.float32))
    assert len(mz) == n(DUR); r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '192k', '-metadata', 'title=Ana de Aragón', A.salida], input=mz.astype(np.float32).tobytes(), check=True)
    print(A.salida, os.path.getsize(A.salida) // 1024, 'KB ·', round(S.lufs(mz), 1), 'LUFS · pico real', round(pico_real(mz), 2), 'dBTP · voz', round(momento(v), 1))
if __name__ == '__main__': main()
