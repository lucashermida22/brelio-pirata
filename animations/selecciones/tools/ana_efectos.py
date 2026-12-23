"""Sonido de cine del especial de Ana: todo lo que no es música ni voz, en el reloj de ana/tiempos.json.

Va por capas, y cada una sale en su pista: ambiente (el sitio), cuerpo (lo que se toca: hierba, cuero, hierro, piedra), bestias (ciervos, caballos,
burro), camara (el aire que mueve el plano y lo que crece antes de un corte), golpes (lo grave y lo grande), estadio y locuras (ana_locuras_sonido.py).
Reglas: nunca más de dos ideas y media a la vez, contando la voz; antes de cada golpe grande, un silencio; y nada de relleno.

Los tiempos se piden al reloj: T['hierba'] principio de plano, F['cresta'] instante fuerte, C['cresta'][0] corte, v(33.42) segundo del primer guion.
Casi todo es síntesis con numpy. Las tomas grabadas (ElevenLabs, una sola de cada) están fuera del repo: ver ana/CREDITOS-sonido.txt.
"""
import os, sys
sys.dont_write_bytecode = True
import numpy as np
from scipy import signal
import sonido as S
from sonido import SR, n, tt, est, mono, pa, pb, pbanda, db, momento, barrido, paneo
from ana_reloj import T, F, C, FIN, nuevo as v
TOMAS = '/mnt/project-files/selecciones/ana/sonido/tomas'          # galope, relincho, bufido, cota, muralla…; ana_musica.py la cambia con --tomas-ana
def mete(y, x, t, g=1.): S.mete(y, x, max(0., t), g)
def causal(x, tipo, f, o=1): return signal.sosfilt(signal.butter(o, f, tipo, fs=SR, output='sos'), x, axis=0)      # sin preeco: el silencio de antes de un golpe es silencio
def sin_sub(x): return causal(x, 'highpass', 32, 3)
def recorta(y, t0, *pts):
    """automatización: puntos (segundo, ganancia)"""
    t = np.arange(len(y)) / SR + t0; a, b = zip(*pts); return y * np.interp(t, a, b)[:, None]
def golpe(t, brillo=.5, peso=1., semilla=1, cola=3.):
    """el golpe grande, afinado en re: sub, bombo, parche y aire. El ataque, en la primera milésima"""
    S.rng = np.random.default_rng(semilla); y = S.tono_re(cola) * .34 * peso; x = tt(cola)
    y += est(barrido(150, 43, cola, .05) * np.exp(-x / .28)) * .8 * peso + pa(S.ruido(cola), 1500) * (np.exp(-x / .045))[:, None] * .5 + pb(S.ruido(cola), 3000) * (np.exp(-x / .5) * .16 + np.exp(-x / .006) * .4)[:, None] * brillo
    return np.tanh(y * 1.1)
def inverso(seg, corte=3000, semilla=2):
    """plato al revés: crece y se corta"""
    S.rng = np.random.default_rng(semilla); x = np.linspace(0, 1, n(seg)); return pb(S.ruido(seg), corte) * (x ** 3.2)[:, None] * .5

# ---------- sintes ----------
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

# ---------- tomas ----------
_T = {}
def toma(k, a=0., b=None, grave=None):
    """trozo de una toma del especial (segundos de la toma); grave: quita el retumbe de fondo por debajo de esos Hz"""
    if k not in _T:
        c = S.CRUDO; S.CRUDO = TOMAS; x = S.leer(k); S.CRUDO = c; assert x is not None, f'falta la toma {k} en {TOMAS}'; _T[k] = x
    x = _T[k][n(a):n(b) if b else None].copy(); return S.bordes(pb(x, grave) if grave else x, .004, .03)
def lento(x, k):
    """la toma a otra velocidad, tono incluido: k = .4, cámara lenta"""
    N = int(len(x) / k); i = np.linspace(0, len(x) - 1, N); return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
PISADAS = (3.127, 3.341, 3.447, 3.552, 3.798, 3.899, 3.991, 4.420, 4.557, 5.399)                                    # cascos limpios de la toma «galope»
def pisada(r=R, peso=1.):
    """un casco de verdad: el golpe grabado y, debajo, el peso que la grabación no tiene"""
    a = PISADAS[r.integers(len(PISADAS))]; x = mono(toma('galope', a - .010, a + .105)); x = lento(est(x), r.uniform(.86, 1.04))[:, 0]; x = x / (np.abs(x).max() + 1e-9); y = casco(peso, .8, r) * .6; y[:len(x)] += x[:len(y)] * 1.1; return y
def caballo(t0, t1, dist, pan, zancadas=2.1, arnes=.5, sem=5, sala=.35):
    """un caballo al galope con todo lo que lleva encima. dist(t) en metros; pan(t); zancadas por segundo, número o función.
    Tres golpes y suspensión: posterior, diagonal que cae doble, anterior de mano. En cada zancada, un tirón de cuero y malla"""
    r = np.random.default_rng(sem); y = np.zeros((n(t1 - t0 + .6), 2)); lej = np.zeros_like(y); z = zancadas if callable(zancadas) else (lambda t: zancadas); t = t0
    while t < t1:
        P = 1 / max(.2, z(t))
        for f, w in ((0, .82), (.195, .74), (.225, .42), (.40, 1.12)):
            u = t + f * P + r.normal(0, .004)
            if u > t1: break
            d = max(1.2, dist(u)); x = pisada(r, w * r.uniform(.9, 1.1)); x = x if d < 6 else pa(x, max(300, 11000 / d)); mete(y, paneo(x, np.clip(pan(u) + r.uniform(-.06, .06), -1, 1)), u - t0, w * min(1.6, 3 / d)); mete(lej, paneo(x, pan(u) * .5), u - t0, min(1.6, 3 / d) ** .6 * .35)
        d = max(1.2, dist(t))
        if arnes and d < 25: a = r.choice([1.05, 1.42, 2.78, 3.98, 4.7]); x = toma('cota', a, a + min(.42, P * .8), 500); mete(y, paneo(x, np.clip(pan(t) + .1, -1, 1)), t - t0 + .3 * P, 9 * arnes * min(1.4, 3 / d))
        t += P
    return S.reverb(lej, 1.6, .9, 120, 2500, .03)[:len(y)] * sala + y

# ---------- bichos y hierba ----------
def grillo(seg, f=4700, cada=.42, sem=1, pulsos=4):
    """grillo campestre: cri de tres o cuatro pulsos, dos o tres por segundo, siempre en la misma nota"""
    r = np.random.default_rng(sem); y = np.zeros(n(seg + .3)); t = r.uniform(0, .2)
    while t < seg - .15:
        for i in range(pulsos): x = tt(.017); s = np.sin(2 * np.pi * f * (1 + .012 * x / .017) * x) * np.sin(np.pi * x / .017) ** .8; j = n(t + i * .030); y[j:j + len(s)] += s * (.55 + .15 * i)
        t += cada * r.uniform(.93, 1.09)
    return y[:n(seg)]
def saltamontes(seg, sem=1, golpes=17):
    """roza la pata contra el ala: zumbido seco a 17 rasguños por segundo, que arranca flojo y se planta"""
    r = np.random.default_rng(sem); x = tt(seg); u = x / seg; a = pbanda(r.standard_normal(len(x)), 5200, 13000); w = np.abs(np.sin(np.pi * np.cumsum(golpes * (1 + .04 * np.sin(2 * np.pi * .7 * x))) / SR)) ** 3
    return a * w * env(u, (0, 0), (.25, .5), (.7, 1), (.93, .9), (1, 0))
def abeja(seg=1.8, f=215, sem=1, lado=1):
    """una abeja que cruza rozando el micro: Doppler, volumen y sitio salen de la misma trayectoria"""
    r = np.random.default_rng(sem); x = tt(seg); p = (x / seg - .5) * 9 * lado; d = np.sqrt(p ** 2 + .16); vr = np.gradient(d, 1 / SR); g = f * (1 - vr / 343) * (1 + .02 * np.sin(2 * np.pi * 5.3 * x) + .006 * np.interp(x, np.linspace(0, seg, int(seg * 40)), r.normal(0, 1, int(seg * 40)))); ph = np.cumsum(g) / SR
    s = signal.sawtooth(2 * np.pi * ph, .35) * .7 + signal.sawtooth(4.02 * np.pi * ph) * .35; s = pbanda(s, 180, 3800) * np.minimum(3, .42 / d); a = (np.clip(p / 2.2, -1, 1) + 1) * np.pi / 4; return np.stack([s * np.cos(a), s * np.sin(a)], 1)
def pajaro(k=1, sem=1):
    """tres pájaros de prado, lejos: carbonero (dos notas), escribano (redoble y nota larga) y uno que solo dice tsip"""
    r = np.random.default_rng(sem); y = np.zeros(n(2.4))
    def nota(t, d, f0, f1, g=1.): x = tt(d); s = np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, len(x))) / SR) * np.sin(np.pi * x / d) ** .7; i = n(t); y[i:i + len(s)] += s * g
    if k == 1:
        for i in range(3): nota(i * .30, .10, 5900, 5600, .8); nota(i * .30 + .13, .12, 4300, 4150)
    elif k == 2:
        for i in range(7): nota(i * .095, .05, 5200 + 40 * i, 4700, .4 + .08 * i)
        nota(.72, .38, 6400, 6250, .8)
    else: nota(0, .06, 7200, 5600); nota(.31, .06, 7000, 5500, .7)
    return y
def roce(seg, porseg=26, sem=1, f=(2200, 9500)):
    """briznas contra el micro: muchos roces cortos, cada uno en su sitio, y algún chasquido de tallo"""
    r = np.random.default_rng(sem); y = np.zeros((n(seg + .3), 2)); q = porseg if callable(porseg) else (lambda u: porseg); t = 0.
    while t < seg:
        d = r.uniform(.03, .16); x = tt(d); c = r.uniform(*f); s = r.standard_normal(len(x)) * np.sin(np.pi * x / d) ** 1.5 * r.uniform(.15, 1) ** 2; s = pbanda(s, c * .55, min(c * 1.7, 19000), 1); mete(y, paneo(s, r.uniform(-.9, .9)), t)
        if r.random() < .06: x = tt(.012); mete(y, paneo(pb(r.standard_normal(len(x)), 1800) * np.exp(-x / .0016), r.uniform(-.7, .7)), t, .8)
        t += r.exponential(1 / max(.5, q(t)))
    return y[:n(seg)]
def terrones(seg=1.6, cuantos=46, sem=1):
    """la tierra que ha saltado vuelve a caer sobre la hierba"""
    r = np.random.default_rng(sem); y = np.zeros((n(seg + .2), 2))
    for _ in range(cuantos):
        u = r.gamma(2.2, seg / 7); 
        if u > seg: continue
        x = tt(.07); g = r.uniform(.1, 1) ** 2; s = pa(r.standard_normal(len(x)), r.uniform(500, 1800)) * np.exp(-x / r.uniform(.006, .016)) * 2 + pbanda(r.standard_normal(len(x)), 2500, 8000) * np.exp(-x / .01) * .25; mete(y, paneo(s, r.uniform(-1, 1)), u, g)
    return y
def viento(seg, silba=0., sem=1, a=0.):
    """la toma de viento, con rachas nuevas y, si se pide, el silbido de la cresta"""
    r = np.random.default_rng(sem); x = S.leer('viento'); i = n(a); x = x[i:] if len(x) - i > n(seg) else np.concatenate([x[i:], x]); x = np.concatenate([x] * (1 + n(seg) // len(x)))[:n(seg)]; t = tt(seg); k = max(4, int(seg * 1.2)); racha = np.interp(t, np.linspace(0, seg, k), r.uniform(.55, 1, k)); y = x * racha[:, None]
    if silba:
        f = 620 * 2 ** (.35 * np.interp(t, np.linspace(0, seg, k), r.normal(0, 1, k))); w = r.standard_normal(len(t)); s = np.zeros(len(t))
        for c in np.geomspace(380, 1100, 12): s += pbanda(w, c * .97, c * 1.03) * np.exp(-(np.log2(f / c) / .10) ** 2)
        y = y + est(s * racha ** 2) * silba
    return y
def piedra_sala(seg, sem=1): r = np.random.default_rng(sem); x = np.stack([r.standard_normal(n(seg)), r.standard_normal(n(seg))], 1); return pa(x, 170) * 2 + pbanda(x, 300, 700, 1) * .06      # el aire de una sala de piedra
def valle(x, seg=3.4, mz=.8):
    """eco de monte: dos rebotes tardíos y una cola larga y oscura"""
    x = est(x); y = np.zeros((len(x) + n(1.6 + seg), 2)); mete(y, x, 0)
    for d, g, f in ((.43, .34, 2400), (.91, .19, 1500)): mete(y, pa(x, f)[:, ::-1], d, g)
    return S.reverb(y, seg, mz, 180, 3600, .06)[:len(y)]
def tren():
    """silbato de vapor de tres tubos: arranca escupiendo agua, se planta en su acorde y cae al cerrar"""
    seg = 1.5; x = tt(seg); r = np.random.default_rng(1865); y = np.zeros((len(x), 2)); d = env(x, (0, .93), (.10, 1), (1.15, 1), (1.5, .90)); e = env(x, (0, 0), (.05, .8), (.2, 1), (1.12, .95), (1.5, 0))
    for f, g in ((466, 1), (587, .8), (740, .65)):
        for c in (0, 1): ph = 2 * np.pi * np.cumsum(f * d * (1 + (c * 2 - 1) * .0012 + .003 * np.sin(2 * np.pi * 6.5 * x))) / SR; y[:, c] += g * (np.sin(ph) + .32 * np.sin(2 * ph) + .22 * np.sin(3 * ph))
    y += pbanda(np.stack([r.standard_normal(len(x))] * 2, 1), 900, 6000) * .9 * env(x, (0, 1.4), (.12, .5), (1.5, .4))[:, None]; return S.reverb(y * e[:, None], 2.2, .5, 200, 4500, .05)
def vapor(seg, cada=.24):
    """la locomotora parada, resoplando"""
    r = np.random.default_rng(9); x = tt(seg); w = np.exp(-((x % cada) / .055)); return est(pbanda(r.standard_normal(len(x)), 250, 2600, 1) * w)
def corazon(peso=1.): return S.bordes(pa(S.latido(), 220), .006, .05) * peso

# ---------- las capas ----------
CAPAS = ('ambiente', 'cuerpo', 'bestias', 'camara', 'golpes', 'locuras')
def capas(solo_jaca=False):
    """{capa: pista} en el reloj de ahora. solo_jaca: la versión corta de la tecla «jaca», que se queda en la vista del pueblo"""
    P = {k: np.zeros((n(FIN) + n(8), 2)) for k in CAPAS}; r = np.random.default_rng(1134)
    def ef(capa, x, t, niv, pan=None, ent=0., sal=0., hasta=None):
        """un sonido en el segundo t, con su mejor momento a niv LUFS; hasta: se corta ahí, en seco, con el plano"""
        x = est(np.asarray(x, float)); x = paneo(x, pan) if pan is not None else x
        if hasta is not None and t + len(x) / SR > hasta: x = x[:max(1, n(hasta - t))]; sal = max(sal, .02)
        if ent or sal: x = S.bordes(x, max(ent, .0005), max(sal, .01))
        g = db(niv - momento(x))
        if t < 0: x, t = x[n(-t):], 0
        mete(P[capa], x * g, t)
    cama = lambda x, *pts: x * env(tt(len(x) / SR), *pts)[:, None]

    # ===== el foso de Jaca · un documental de naturaleza: aire, dos pájaros y un ciervo que mastica pegado al micro =====
    t0, tj, tr = T['ciervo'], T['jaca'], T['foco'] - .1; tapia = T['jaca'] + 1.2; vista = F['jaca']; oye = F['ciervo']
    def foso(t0, oye, sigue):
        """lo que suena en el foso; se oye igual al principio y al final, y ahí está la gracia. oye: cuándo deja de masticar"""
        d = sigue - t0; x = toma('prado', 1., 1. + min(11, d), 90); ef('ambiente', x, t0, -37, ent=.02, sal=.5)
        for t, k, p, g in ((.30, 1, -.55, -33), (1.30, 3, .6, -36), (1.72, 2, .25, -37)):
            if t0 + t + .6 < oye + .3: ef('ambiente', S.reverb(paneo(pa(pajaro(k, k), 7500), p), 1.5, .55, 900, 6500, .03), t0 + t, g)
        x = toma('pasta', .52, .52 + min(oye - t0 - .12, 5.3), 120); x = x + pb(x, 2500) * .8; ef('cuerpo', x, t0 + .12, -25.5, sal=.05)                                                # muerde, arranca, mastica
        ef('cuerpo', roce(min(1.6, oye - t0), 7, 3, (1800, 6000)), t0 + .5, -36, -.1)
    foso(t0, oye, tapia)
    ef('bestias', toma('bufido', 2.55, 3.6, 250), oye + .12, -34, -.1, .05, .3)                                                        # levanta la cabeza: toma aire, y ni un pájaro
    ef('cuerpo', din(91), oye + .72, -27, .15)                                                                                       # rótulo: ANA. De Jaca.
    # la cámara se levanta: del foso, tapado, al aire abierto; al pasar la muralla se oye el pueblo
    x = aire(3.0, 120, 1500, .62, .8, 41); ef('camara', x, tj - .3, -27); ef('cuerpo', roce(1.1, lambda t: 30 * np.exp(-t / .5), 5), tj, -32)
    fin_vista = tr if not solo_jaca else 11.8; d = fin_vista - tapia + .6; x = viento(d + .1, 0, 3, 2.); ef('ambiente', cama(x, (0, 0), (.9, 1), (d - .3, .8), (d, 0 if solo_jaca else .8)), tapia - .5, -31, hasta=fin_vista + .02)
    c = valle(toma('campanas', 1.46, 7.9, 260), 3.2, .5); ef('ambiente', c, vista - .02, -22.5, -.25, sal=.2, hasta=None if not solo_jaca else 11.8)
    if solo_jaca:
        y = P['ambiente']; y[n(11.8):] = 0; return {k: x[:n(11.8)] for k, x in P.items()}
    P['ambiente'][n(tr - .01):] *= 0                                                                                                # tiembla el suelo y se calla el monte entero

    # ===== tiembla, corren, salta =====
    s0, h0, pam = T['salto'], T['hierba'], F['hierba']; calla = h0 - .3
    x = golpe(0, .1, .9, 51, 2.4); ef('golpes', pa(x, 240), tr, -19); ef('golpes', pa(golpe(0, .1, .9, 52, 2.), 200), tr + .62, -20.5)
    x = tt(s0 - tr); S.rng = np.random.default_rng(4); ef('golpes', pa(S.ruido(s0 - tr), 90) * (1 + .4 * np.sin(2 * np.pi * 7.5 * x))[:, None] * env(x, (0, .2), (1.2, .5), (s0 - tr, 1.3))[:, None], tr, -21)
    ef('cuerpo', terrones(1.7, 60, 7), tr + .08, -29)                                                                               # caen piedrecitas de la muralla
    x = np.zeros((n(1.7), 2))                                                                                                     # la estampida: pezuñas ligeras, de izquierda a derecha y por delante
    for i in range(6):
        q, p0 = r.uniform(3.0, 3.7), r.uniform(-.9, .1)
        for j in range(5):
            for z in (0, .06, .15, .20):
                u = r.uniform(0, .12) + i * .07 + (j + z * 3) / q
                if u < 1.5: mete(x, paneo(pb(pisada(r, .4), 170), np.clip(p0 + u * .9, -1, 1)), u, r.uniform(.3, 1) * np.exp(-((u - .55) / .6) ** 2))
    ef('bestias', x, tr + .12, -20.5); ef('bestias', toma('ciervos', .6, 3., 120), tr + .1, -27, .2, sal=.6); ef('cuerpo', roce(1.3, 40, 11), tr + .15, -29)
    # el caballo: primero se nota en el suelo, luego se oye, luego está encima
    d_ = lambda t: env(t, (T['foco'], 34), (F['foco'], 15), (s0 - .35, 5), (s0, 1.3)); g = caballo(tr + .35, s0 - .02, d_, lambda t: env(t, (tr, .35), (s0, 0)), 2.15, .6, 21); ef('bestias', g, tr + .35, -13.5)
    ef('bestias', lejos(paneo(cuerno()[:n(2.2)], .25), 3.2, .8), tr + .30, -21.5, sal=.7); ef('bestias', toma('bufido', .66, 1.5, 120), s0 - .52, -19, 0, .02, .1)
    z = np.zeros((n(.7), 2)); mete(z, est(pisada(r, 1.5)), 0); mete(z, est(pisada(r, 1.9)), .06); mete(z, terrones(.6, 24, 3), .03, .5); ef('bestias', z, s0 - .06, -13)
    # el salto, a cámara lenta: el mundo se queda sin agudos, y pasan por encima quinientos kilos de caballo
    L = calla - s0; ef('camara', aire(L + .15, 80, 620, .74, 1., 5), s0 + .02, -19, hasta=calla); ef('bestias', lento(toma('relincho', .28, 1.5), .42), s0 + .10, -23, -.15, .15, .4, calla); ef('cuerpo', lento(toma('cota', .9, 1.9, 200), .5), s0 + .25, -27, .1, .1, .3, calla)
    for i, (t, q) in enumerate(((s0 + .42, -18.5), (s0 + 1.36, -17.5))): ef('golpes', corazon(), t, q, hasta=calla)
    ef('camara', inverso(1.35, 1400, 6), calla - 1.35, -19, hasta=calla); x = tt(1.7); ef('camara', est(np.sin(2 * np.pi * np.cumsum(np.geomspace(41, 98, len(x))) / SR) * (x / 1.7) ** 2.4), calla - 1.7, -20, hasta=calla)

    # ===== PAM · el casco en la hierba, a un metro. Y luego, nada: hierba, bichos y un caballo que se va =====
    z = np.zeros((n(6), 2)); m = S.recorta(toma('mazazo'), -9, .002); mete(z, m / np.abs(m).max(), 0, .9); mete(z, golpe(0, .9, 1.5, 61, 4.), 0, 1.); x = tt(.5); mete(z, est(barrido(300, 48, .5, .03) * np.exp(-x / .12)), 0, 1.2); mete(z, est(pisada(r, 2.2)), 0, 1.1); ef('golpes', cama(np.tanh(z * 1.15), (0, 1), (.9, 1), (1.6, .3), (2.6, .06), (6, 0)), pam, -8)
    ef('cuerpo', terrones(1.9, 90, 12), pam + .10, -23); ef('cuerpo', roce(.6, 70, 13), pam + .02, -20, sal=.3)
    k, a, w_ = .30, .55, .75; ritmo = lambda t: 2 * (k + (1 - k) * (lambda w: 3 * w * w - 2 * w ** 3)(np.clip((t - h0 - a) / w_, 0, 1)))                     # el rey cae a cámara lenta y recupera el paso: la misma curva que en camaras.js
    ts = np.linspace(h0, h0 + 8, 1601); S_ = np.concatenate([[0], np.cumsum(ritmo(ts[:-1]) / 2 * np.diff(ts))]); lejania = lambda t: .55 + 12.5 * np.interp(t, ts, S_)
    g = caballo(pam + .62, h0 + 5.6, lejania, lambda t: env(t, (pam, .05), (h0 + 3, .28)), ritmo, .5, 31); ef('bestias', g, pam + .62, -22, sal=1.2)
    ef('bestias', lento(toma('bufido', .66, 1.5, 100), .8), pam + 1.0, -25, .15, .05, .3)
    sube, abre = h0 + 1.9, h0 + 3.8
    x = toma('prado', 0, 6, 200); ef('ambiente', cama(x, (0, 0), (.8, 1), (6, 0)), pam + .5, -36)
    ef('ambiente', paneo(grillo(3.4, 4650, .43, 2), -.55), pam + 1.05, -33, ent=.05, sal=.8); ef('ambiente', paneo(grillo(2.6, 5150, .37, 5, 3), .6), pam + 1.5, -36, ent=.05, sal=.8); ef('ambiente', saltamontes(1.1, 2), pam + 1.28, -33, .35)      # vuelven de uno en uno
    ef('ambiente', abeja(1.7, 212, 3), pam + 1.55, -23)                                                                             # y a esta le da igual la historia
    ef('cuerpo', roce(abre - h0 - .9, lambda t: env(t, (0, 9), (1, 16), (2, 60), (2.9, 8)), 17), h0 + .9, -27, sal=.4)            # la cámara aparta la hierba al avanzar y al subir
    # se abre el valle
    ef('camara', aire(3.0, 90, 1900, .66, .9, 42), abre - 1.98, -19); ef('camara', inverso(1.5, 2200, 7), abre - 1.5, -21, hasta=abre); x = viento(T['castillo'] - abre + .7, 0, 5); ef('ambiente', cama(x, (0, 0), (.6, 1), (3.4, .7), (len(x) / SR, .5)), abre - .5, -26, hasta=T['castillo'] + .02)
    ef('bestias', valle(paneo(toma('aguila', .4, 3.4, 600), .5), 3.4, .6), abre + .32, -21.5); ef('bestias', pa(valle(paneo(aguila(), -.6)), 5200), v(11.95), -32)
    ef('ambiente', aire(2.3, 240, 2600, .42, .8, 44), v(10.75), -20)                                                                # el cierzo: se lleva el rótulo

    # ===== Loarre =====
    tc = T['castillo']; ef('camara', aire(1.0, 90, 900, .5, .9, 11), tc - .5, -20); ef('golpes', pa(golpe(0, .1, .8, 53, 1.8), 160), tc + .02, -21); ef('cuerpo', toma('bandera', 0, 4.6, 90), tc + .15, -27, .45, .3, .8, T['nobles']); ef('ambiente', viento(T['nobles'] - tc, .05, 6), tc, -29, hasta=T['nobles'] + .02)
    ef('cuerpo', S.reverb(toma('muralla', .60, 4.0), 2.6, .3, 60, 3500), F['castillo'] - .55, -17, ent=.02, sal=.5)                     # se desencaja del monte

    # ===== la sala de los nobles y la campana =====
    tn, tb = T['nobles'], T['campana']; bong = v(22.70); ef('ambiente', piedra_sala(T['mesa'] - tn, 7), tn, -37, hasta=v(29.87)); ef('camara', aire(.8, 1600, 300, .5, .5, 12), tn - .4, -26)
    b = S.recorta(S.leer('balon'), -26, .001)[:n(.35)]
    for t, p, h, q in ((16.62, -.6, .30, -25), (17.62, .5, .25, -26), (18.72, -.2, .28, -25), (19.74, .7, .22, -24)):                 # los doce balones: botan cuando no deben
        d, g = h, 0
        for i in range(5): ef('cuerpo', S.reverb(S.bordes(b, .0005, .1), 1.6, .25), v(t), q - g, p); t += d; d *= .74; g += 3.2
    for t, p in ((17.2, -.4), (18.35, .35), (19.35, -.1)): a = r.choice([1.05, 2.78, 3.98]); ef('cuerpo', S.reverb(toma('cota', a, a + .5, 400), 1.5, .3), v(t), -32, p, .02, .15)
    # dentro de la campana: el bronce ya zumba antes del golpe, y la cuerda cruje
    c = campana(); x = pb(c[::-1], 60)[-n(bong - tb - .12):]; ef('camara', cama(pa(x, 1500), (0, .3), (len(x) / SR, 1)), tb, -25, ent=.4, hasta=bong - .10); x = tt(.5)
    for t, f, p in ((tb + .5, 74, -.3), (tb + 1.7, 61, .25)): s = signal.sawtooth(2 * np.pi * np.cumsum(f * (1 + .5 * x) * (1 + .1 * np.sin(2 * np.pi * 9 * x))) / SR); ef('cuerpo', S.reverb(pbanda(s, 300, 2400) * np.sin(np.pi * x / .5) ** 2, 1.4, .4), t, -31, p)
    ef('golpes', recorta(c, 22.7, (22.7, 1), (22.94, .95), (23.2, .26), (23.8, .17), (24.75, .13), (25.0, .10), (25.5, 0), (99, 0)), bong, -9.5)
    # Petronila: la lumbre, el chupete
    tp, tm = T['petronila'], T['mesa']; ef('camara', aire(.9, 3200, 1300, .5, .5, 14), tp - .45, -31); x = S.leer('crepitar')
    if x is not None: ef('ambiente', pb(np.concatenate([x, x])[:n(tm - tp)], 300), tp, -36, .5, .3, .3)
    for t in (26.98, 27.13, 28.62, 28.76): k = tt(.07); f = env(k, (0, 520), (.03, 900), (.07, 640)); ef('cuerpo', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * k / .07) ** 2 + pbanda(R.standard_normal(len(k)), 900, 3000) * np.exp(-((k - .05) / .008) ** 2) * .8, v(t), -28, .15)
    # la mesa: cae la corona; la playa
    ef('camara', aire(.55, 500, 4200, .7, .5, 15), tm - .38, -28); z = np.zeros((n(1.8), 2)); mete(z, corona(), 0); mete(z, pa(golpe(0, .1, .7, 54, 1.2), 180), 0, .5); ef('cuerpo', z, v(29.90), -13)
    pl = v(31.0); ef('ambiente', toma('playa', .9, 2.6, 150), pl, -20, ent=.01, sal=.1, hasta=T['cresta']); ef('ambiente', gaviota(2, 2), pl + .16, -25, sal=.1, hasta=T['cresta'])

    # ===== «Y entonces llega él» · todo se va callando; cada corte está más cerca y suena a menos cosas =====
    tk, (c1, c2, c3), grito = T['cresta'], C['cresta'], F['cresta']; ef('camara', aire(.7, 2600, 200, .45, .7, 16), tk - .3, -23)
    x = viento(grito - tk + .1, .9, 8, 3.); ef('ambiente', cama(x, (0, .5), (.8, 1), (c1 - tk, .8), (c3 - tk, .45), (grito - tk + .1, .4)), tk, -26, hasta=grito - .002)
    g = caballo(tk + .15, c1, lambda t: env(t, (tk, 30), (c1, 12)), lambda t: -.1, 1.6, .3, 41); ef('bestias', pa(g, 1500), tk + .15, -25, hasta=c1)
    z = np.zeros((n(2.2), 2)); mete(z, est(pisada(r, 2.)), 0); mete(z, pa(golpe(0, .1, 1., 55, 2.), 200), 0, .9); mete(z, terrones(.8, 40, 5), .03, .7); mete(z, roce(.5, 60, 6), 0, .5); ef('golpes', z, c1 + .16, -14.5)
    ef('cuerpo', toma('cota', 1.0, 1.9, 250), c1 + .30, -26, .1, .05, .2); ef('bestias', lento(toma('bufido', .62, 1.7, 90), .72), c2 + .05, -21, .05, .08, .4, grito - .12); ef('golpes', corazon(), c2 + .12, -20.5); ef('cuerpo', toma('bandera', 1., 1.6, 120), c3, -31, -.3, .05, .1, grito - .06)
    # ¡JAIME!
    z = np.zeros((n(5), 2)); m = S.recorta(toma('mazazo'), -9, .002); mete(z, m / np.abs(m).max(), 0, .6); mete(z, golpe(0, .8, 1.2, 62, 3.), 0); ef('golpes', np.tanh(z), grito, -10)
    x = np.zeros((n(3.), 2)); a = toma('relincho', .28, 2.05); mete(x, a / np.abs(a).max(), 0); mete(x, relincho(1.75, 1180, 21, 1.1), .02, .22); ef('bestias', valle(x, 2.8, .4), grito + .06, -13, .08); ef('cuerpo', S.reverb(toma('espada', .02, 2.4), 1.8, .25), v(34.40) - .40, -20, .1, sal=.5)
    alza = grito - .9; z = np.zeros((n(1.2), 2)); mete(z, est(pisada(r, 1.7)), 0); mete(z, est(pisada(r, 1.9)), .09); mete(z, terrones(.8, 30, 8), .04, .6); ef('bestias', z, alza + 2.66, -19); ef('cuerpo', toma('cota', 2.6, 3.5, 250), alza + 2.70, -27)      # baja
    ef('ambiente', viento(T['mapa'] - grito, .1, 9), grito, -31, ent=.4, sal=.3, hasta=T['mapa'])
    # el rey de cinco años: el casco le baila
    ef('camara', aire(.6, 700, 5000, .6, .4, 17), T['nino'] - .36, -29); ef('bestias', toma('bufido', .7, 1.35, 200), v(36.42), -28, .3, .02, .2); ef('bestias', toma('bufido', .7, 1.2, 150), v(39.0), -21, .2, .02, .2); ef('cuerpo', din(91), v(39.80), -20, .1)
    for i, t in enumerate((1.25, 1.62, 1.86)): ef('cuerpo', metal(((1310, .5, .05), (2260, .4, .07), (3920, .3, .05)), .3, .3), T['nino'] + t, -30 - 2 * i, -.1 + .1 * i)

    # ===== los mapas: vuelo sobre un pergamino que por dentro es mar =====
    def mapa(a, b, sem): x = np.concatenate([ola(3.2, sem), ola(3.6, sem + 1), ola(3.4, sem + 2)])[:n(b - a)]; ef('ambiente', x, a, -33, ent=.3, sal=.2, hasta=b); ef('cuerpo', S.bordes(pbanda(roce(.9, 50, sem, (900, 3800)), 500, 5000), .1, .4), a + .02, -29)
    ta, tf, ti, tz, tg = T['mapa'], T['flecha'], T['imperio'], T['pez'], T['galope']; mapa(ta, tf, 8); mapa(ti, tg, 18)
    ef('camara', aire(1.1, 160, 1900, .6, .6, 18), ta - .66, -22); ef('camara', aire(2.6, 130, 520, .5, .8, 45), ta + .3, -28)
    for t in (41.2, 42.6): k = tt(.12); ef('cuerpo', est(barrido(900, 260, .12, .006) * np.exp(-k / .02) + pbanda(R.standard_normal(len(k)), 1500, 6000) * np.exp(-k / .004)), v(t), -20); ef('golpes', pa(golpe(0, .1, .9, 56, 1.4), 220), v(t), -18)
    k = tt(.03); ef('cuerpo', est(pbanda(R.standard_normal(len(k)), 1800, 6500) * np.exp(-k / .004)), v(45.04), -26); ef('cuerpo', din(86), v(45.10), -19, -.1); ef('cuerpo', terrones(.6, 26, 9), v(43.55), -29, .3)

    # ===== la flecha · micro pegado al casco: hierro, resuello y cascos =====
    f1, f2 = C['flecha']; zas = F['flecha']; man = v(49.95); fin_f = ti - .02; x = viento(ti - f1, 0, 11, 1.); ef('ambiente', x, f1, -29, ent=.05, hasta=ti)
    g = caballo(f1 - .15, ti + .02, lambda t: 2.6 if t < f2 else (1.7 if t < f2 + 1.8 else 3.), lambda t: .25 * np.sin(t * .9), 2.1, .8, 51); t_ = tt(len(g) / SR) + f1 - .15; g *= env(t_, (f1 - .15, .5), (f1 + .3, 1), (zas - .02, 1), (zas + .02, .35), (man - .1, .5), (man + .1, 1), (f2 + 1.8, 1.05), (f2 + 2.0, .5), (ti - .1, .4), (ti, 0))[:, None]; ef('bestias', g, f1 - .15, -17.5)
    ef('camara', aire(.7, 180, 3200, .75, .5, 19), f1 - .52, -23); ef('camara', aire(.55, 2600, 180, .35, .6, 46), f2 - .16, -23); ef('cuerpo', roce(1.7, 55, 21), f2 + .05, -25)
    for t in (f1 + .15, f1 + .38): ef('bestias', toma('bufido', .7, 1.05, 200), t, -27, -.1, .03, .12)
    z = dardo(); a = toma('flecha'); i = np.argmax(np.abs(a).max(1)); mete(z, a[max(0, i - n(.004)):] / np.abs(a).max(), .446, .9); ef('golpes', z, zas - .45, -12)                                  # el virote; el golpe, en su sitio
    x = tt(1.0); ef('cuerpo', est(np.sin(2 * np.pi * 3150 * x) * np.exp(-x / .4) * np.minimum(1, x / .05)), zas + .05, -31)                 # le pitan los oídos
    ef('golpes', manotazo(), man, -12.5)

    # ===== el imperio y el pez =====
    ef('camara', aire(.9, 2200, 240, .5, .6, 20), ti - .45, -24)
    for i, t in enumerate((54.5, 55.4, 56.2, 56.7)): ef('golpes', pa(golpe(0, .1, .9, 70 + i, 1.2), 240), v(t), -18 + .6 * i); ef('cuerpo', roce(.3, 80, 30 + i, (900, 4000)), v(t), -29, (-.4, -.1, .1, .5)[i])
    ef('cuerpo', crudo('chapoteo', -20)[:n(.9)], v(57.992), -19, -.15, sal=.4); ef('cuerpo', crudo('chapoteo', -20)[:n(1.1)], v(59.292), -16, .15, sal=.5); ef('camara', aire(1.2, 500, 1900, .5, .4, 47), v(58.02), -30)

    # ===== el último galope: burro, tren, sillas… y Zaragoza =====
    tz_, ve, para, quieto = T['pilar'], F['pilar'], T['pilar'] + 2.1, T['pilar'] + 2.9; ef('camara', aire(1.1, 150, 1500, .6, .7, 21), tg - .66, -22); x = viento(tz_ - tg + .3, 0, 12, 1.); ef('ambiente', x, tg - .1, -29, ent=.3, sal=.3)
    g = caballo(tg + .05, quieto, lambda t: env(t, (tg, 9), (tg + 2.4, 4), (tz_, 5), (ve, 3), (quieto, 3.5)), lambda t: env(t, (tg, .5), (tz_, 0), (quieto, .45)), lambda t: env(t, (para - .2, 2.1), (quieto, 1.3)), .7, 61); t_ = tt(len(g) / SR) + tg + .05; g *= env(t_, (tg, 1), (para, .9), (quieto, .55))[:, None]; ef('bestias', g, tg + .05, -17.5)
    ef('locuras', lejos(paneo(tren(), .55), 2., .3), tg + .25, -19); ef('locuras', vapor(tz_ - tg, .24), tg, -31, .5, .2, .1, tz_); ef('locuras', paneo(toma('burro', .02, 1.5, 200), -.35), tz_ - 1.30, -17.5, sal=.1, hasta=tz_ + .03)
    # la orilla del Ebro
    te = T['foso']; x = toma('rio', 0, 4., 120); x = np.concatenate([S.bucle(x, 3.1, .8)] * 6); d = te - tz_; ef('ambiente', cama(x[:n(d)], (0, .7), (1.2, 1), (T['ana'] - tz_ - .2, .8), (T['ana'] - tz_ + .1, .42), (T['corona'] - tz_, .5), (d - 3.5, 1), (d, 1)), tz_, -31, ent=.05, hasta=te)
    ef('camara', aire(1.5, 200, 1700, .7, .7, 48), ve - 1.05, -21); ef('cuerpo', roce(1.0, 70, 23), tz_ + .05, -26, sal=.4); ef('golpes', pa(golpe(0, .1, 1.1, 58, 2.6), 170), ve, -15)            # sale de los árboles, y se abre
    c = toma('campanas', 1.46, 7.9, 220); ef('ambiente', recorta(valle(c, 3.4, .5), ve, (ve, 1), (T['ana'] - .7, .8), (T['ana'] + .15, .06), (T['ana'] + 2, 0)), ve, -22.5, .2)
    ef('bestias', toma('bufido', .66, 1.6, 120), quieto - .15, -23, .45, .03, .3); ef('cuerpo', toma('cota', 3.9, 4.9, 300), quieto - .05, -28, .4, .02, .3)
    # Ana: otra vez abajo, en la hierba, y otra vez nada
    tA, dice, tC = T['ana'], F['ana'], T['corona']; ef('ambiente', paneo(grillo(2.6, 4650, .43, 2), -.55), tA - .3, -35, ent=.3, sal=1.); ef('ambiente', saltamontes(.8, 4), tA + .12, -37, .5); ef('cuerpo', roce(1.5, lambda t: env(t, (0, 5), (.8, 28), (1.5, 4)), 27), tA + .1, -34, sal=.3)
    ef('camara', aire(1.5, 90, 800, .8, .8, 49), dice - 1.25, -30); ef('golpes', pa(golpe(0, .1, .6, 57, 1.8), 120), tA + .8, -27); ef('cuerpo', S.leer('brillo'), dice, -26, sal=.6)
    # la corona
    cae = F['corona']; ef('camara', aire(.8, 5200, 900, .92, .5, 50), cae - .75, -25, hasta=cae); z = np.zeros((n(3), 2)); mete(z, corona(), 0, .8); mete(z, tintin(), 0, .5); mete(z, golpe(0, .6, 1.2, 63, 2.4), 0, .9); ef('golpes', np.tanh(z), cae, -13)
    # se abre el plano: campanas, confeti y el rey de manos
    tF, pies = T['final'], F['final']; ef('camara', aire(1.8, 140, 2600, .55, .8, 51), tF - .95, -19); ef('golpes', golpe(0, .8, 1.1, 64, 2.4), tF, -13)
    for k in range(3): ef('ambiente', valle(toma('campanas', (1.46, 3.52, 1.46)[k], (3.4, 6.2, 6.)[k], 240), 3., .4), tF + (0, .8, 1.6)[k], -20.5, (-.5, .5, 0)[k], hasta=te)
    for t, p, a in ((tF + .05, -.6, 0), (tF + .30, .6, 0), (te - 1.7, 0, 0)): ef('cuerpo', S.leer('confeti')[:n(2.2)], t, -21, p, sal=.4, hasta=te)
    a = toma('relincho', .28, 2.05); ef('bestias', valle(a, 2.4, .35), pies + .15, -15, .4, hasta=te); z = np.zeros((n(1.), 2)); mete(z, est(pisada(r, 1.8)), 0); mete(z, est(pisada(r, 1.9)), .09); mete(z, terrones(.8, 30, 14), .03, .6); ef('bestias', z, pies + 1.6, -16, .35, hasta=te); ef('cuerpo', toma('espada', .02, 2.), pies + .75, -20, .4, hasta=te)
    for q in P: P[q][n(te) - n(.005):n(te)] *= np.linspace(1, 0, n(.005))[:, None]; P[q][n(te):] = 0                                                                                                   # CORTE: y como si no hubiera pasado nada

    # ===== el foso, otra vez =====
    papel = te + 1.8; foso(te + .12, papel + .12, FIN); x = tt(.5); s = pbanda(R.standard_normal(len(x)), 1800, 7500) * (np.exp(-((x - .1) / .03) ** 2) + .5 * np.exp(-((x - .26) / .03) ** 2) + .8 * np.exp(-((x - .40) / .012) ** 2)); ef('cuerpo', s, papel - .30, -33, .1)
    ef('bestias', toma('bufido', 2.6, 3.4, 300), papel + .75, -36, -.1, .05, .3)
    pi = S.recorta(S.leer('silbato'), -28, .001, -32)[:n(.24)]; ef('locuras', S.bordes(pi, .001, .04), F['foso'], -18, .1); ef('locuras', S.bordes(S.recorta(S.leer('silbato_largo'), -28, .001, -32)[:n(.5)], .001, .2), F['foso'] + .27, -18, .1)

    # ===== las locuras: su pista va en el reloj viejo; se corta por escenas y cada una se lleva a su sitio =====
    import ana_locuras_sonido as K
    x = K.pista(); fin_sillas = 59.8 + (tz_ - tg)
    for a, b in ((10.55, 14.55), (14.55, 18.2), (27.3, 28.75), (28.75, 30.6), (46.8, 49.2), (59.7, fin_sillas)): z = S.bordes(x[n(a):n(b)], .01, .25 if b != fin_sillas else .1); mete(P['locuras'], z * db(-1), v(a))
    for q in P: P[q] = sin_sub(P[q][:n(FIN)])
    P['ambiente'][-n(.4):] *= np.linspace(1, 0, n(.4))[:, None]
    return P
