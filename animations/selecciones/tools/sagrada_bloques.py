#!/usr/bin/env python3
"""Las partes nuevas de «sagrada», cada una un bloque suelto con su reloj a cero: Mati modo JoJo (mati1, mati2) y la rave de Álvaro (rave).

  python sagrada_bloques.py rave --salida /tmp/rave.mp3      # un bloque solo, para probarlo
  python sagrada_bloques.py mati2 --marcas                   # sus golpes finos

sagrada_sonido.py los coloca en la escena. Son independientes: quitar uno no cambia ni una nota de lo demás.
Rave: techno propio a 144 pulsaciones por minuto (los 144 años de obra); cada corte cae en compás. El órgano y los acordes salen del TEMA de la escena.
Mati: su canción es media/jojo/vento.mp3, que ya estaba en la app (un golpe cada 0,4444 s, el primero en 0,10).
"""
import os, subprocess, sys
if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser(); ap.add_argument('bloque', choices=('mati1', 'mati2', 'rave')); ap.add_argument('--salida'); ap.add_argument('--marcas', action='store_true'); ap.add_argument('--pistas', default='/tmp/sagrada'); ap.add_argument('--tomas', default='/mnt/project-files/selecciones')
    A = ap.parse_args(); sys.argv = [sys.argv[0], '--pistas', A.pistas, '--tomas', A.tomas]
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy import signal
import sagrada_sonido as B
from sagrada_sonido import F, G, O, Parte, S, SR, acorde, bajo, db, est, golpe, inverso, momento, n, pa, paneo, pb, pbanda, plop, recorta, soplo, silbido, suelta, tema, tin, toma, tt

# ---------- relojes de cada bloque, en segundos desde que empieza ----------
PULSO = 60 / 144
MARCAS = dict(
    mati1=dict(cae=0, frena=1.78, ficha=2.5, sigue=4.5, bicho=4.75, flecha=5.35, fin=7.5),
    mati2=dict(corta=0, muleta=[.5, 1.3, 2.1], letras=[.9, 1.7, 2.5], poses=[3., 3.89, 4.78], stand=5.67, arriba=7., mano=7.02, careta=7.59, ficha=7.97, lineas=8.22, helado=11.56, warudo=10.11, onda=12.2, golpes=12.5, frenan=14.4, plop=15.9, gira=17., listo=17.5, llegan=18.1, silencio=19.8, fin=21.),
    rave=dict(moto=0, basta=1.95, senal=3., llama=3.9, esfera=6., bombo=8.5, alex=8.5 + 8 * PULSO, banderas=8.5 + 5 * PULSO, espuma=8.5 + 12 * PULSO, resto=8.5 + 16 * PULSO, mati=8.5 + 28 * PULSO, dj=8.5 + 32 * PULSO, drop=8.5 + 36 * PULSO, pavo=25.5, tiron=26.3, rompe=26.55, balon=27.1, fin=28.))

# ---------- la canción de Mati ----------
GOLPE = .4444
def vento(desde, dur):
    """un trozo de la canción desde su golpe nº `desde`"""
    k = ('vento',)
    if k not in B._leido: B._leido[k] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(S.MEDIA, '..', 'jojo', 'vento.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    i = n(.10 + desde * GOLPE); return B._leido[k][i:i + n(dur)].copy()
def frenazo(x, t, seg):
    """la mano en el plato: desde el segundo t la canción se frena hasta pararse"""
    i, L = n(t), n(seg); pos = i + np.cumsum(np.linspace(1, 0, L) ** .8); q = np.arange(len(x)); g = np.stack([np.interp(pos, q, x[:, c]) for c in (0, 1)], 1) * np.linspace(1, .5, L)[:, None]; return np.concatenate([x[:i], g])
def deprisa(x, k):
    """más rápido sin subir el tono"""
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-af', f'atempo={k}', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).astype(np.float64)
class Mesa:
    """donde cae la música de un bloque; t0: su sitio en la escena"""
    def __init__(s, t0, dur): s.t0 = t0; s.y = np.zeros((n(dur), 2))
    def pon(s, x, t, nivel, ent=.002, sal=.004):
        x = S.bordes(est(x), ent, sal); x = x * db(nivel - momento(x)); i = n(t); m = min(len(x), len(s.y) - i); s.y[i:i + m] += x[:m]
def metal(f, seg=1.6):
    """una letra de hierro que cae sobre el andamio"""
    x = tt(seg); r = np.random.default_rng(int(f)); y = sum(np.sin(2 * np.pi * f * h * x + r.uniform(0, 6)) * np.exp(-x / tau) * a for h, tau, a in ((1, .5, 1), (1.47, .35, .8), (2.09, .3, .7), (2.56, .2, .6), (3.9, .12, .5), (5.3, .07, .4)))
    return np.tanh(y * .8 + pb(r.standard_normal(len(x)), 1200) * np.exp(-x / .012) * 2) + S.barrido(140, 48, seg, .03) * np.exp(-x / .12) * 1.4
def baston(): x = tt(.5); r = np.random.default_rng(4); return tin(620, .5, .8) * .5 + pbanda(r.standard_normal(len(x)), 500, 2600) * np.exp(-x / .009) * 2 + S.barrido(240, 110, .5, .015) * np.exp(-x / .03)
def amenaza(seg):
    """ゴゴゴ: el aire que tiembla"""
    x = tt(seg); r = np.random.default_rng(5); p = (np.maximum(0, np.sin(2 * np.pi * 4.5 * x)) ** 2 * .8 + .2); return (pa(signal.sawtooth(2 * np.pi * 49 * x) + signal.sawtooth(2 * np.pi * 51.9 * x), 320) + pa(r.standard_normal(len(x)), 160) * 3) * p * np.linspace(.35, 1, len(x))
def aura(seg):
    """luz que se levanta: quintas que suben y un coro de sierras"""
    x = tt(seg); u = x / seg; f = 73.4 * 2 ** (2 * u ** 1.3); fa = 2 * np.pi * np.cumsum(f) / SR; y = sum(signal.sawtooth(fa * k * d) for k in (1, 1.5, 2, 3) for d in (.996, 1.004)); return pbanda(y, 120, 5200) * (.15 + .85 * u ** 1.5)

def mati1(t0, K):
    """cae del cielo con su canción; se para en el aire; el bicho… y CONTINUARÁ"""
    m = Mesa(t0, K['fin']); fl = K['flecha']; m.pon(frenazo(vento(0, fl + .5), fl, .4), K['cae'], -12.5)
    x = pbanda(vento(12, K['fin'] - fl - .45), 420, 2600); r = np.random.default_rng(3); x = x * (1 + .05 * np.sin(2 * np.pi * .9 * tt(len(x) / SR)))[:, None] + est(pb(r.standard_normal(len(x)), 2500) * (r.random(len(x)) < .002)) * 1.2      # sepia: su canción en un gramófono viejo
    m.pon(x * np.linspace(1, .25, len(x))[:, None], fl + .45, -23, .1, .3)
    F('memes-caida', t0 + K['cae'], -21, en=.15, d=K['frena'], sal=.03); suelta(inverso(.35, 1500), t0 + K['frena'] - .35, -21, sal=.004); suelta(golpe(0, .8, .8, 21, .9), t0 + K['frena'], -14, sal=.3); F('brillo', t0 + K['frena'] + .1, -20, d=1., sal=.5); suelta(soplo(.3, 700, 3500, .8), t0 + K['ficha'] - .25, -20, pan=.4)
    suelta(silbido(K['bicho'] - K['sigue'] + .1, 1500, 800), t0 + K['sigue'], -22, sal=.01); F('splash', t0 + K['bicho'], -18, en=.1, d=fl - K['bicho'], sal=.01); F('memes-rugido', t0 + K['bicho'], -13.5, en=.1, d=fl - K['bicho'], sal=.006)
    suelta(golpe(0, .3, .8, 22, 1.2), t0 + fl, -14, ent=.0005, sal=.4); suelta(soplo(.4, 3500, 500, .3), t0 + fl + .25, -20, pan=-.4); suelta(tin(1320, .8, .1) + tin(1980, .8, .1) * .6, t0 + fl + .62, -23, nave=.2)
    return m

def mati2(t0, K):
    """la muleta en el silencio, la canción entera, el Stand, el tiempo parado y los mil golpes que llegan de una vez"""
    m = Mesa(t0, K['fin']); a, w = K['poses'][0], K['warudo']; T = lambda k: t0 + K[k]
    for i, t in enumerate(K['muleta']): suelta(baston(), t0 + t, -16 + i, pan=.35 - .15 * i, nave=.5, ent=.0004)
    for i, t in enumerate(K['letras']): suelta(metal((196, 165, 131)[i]), t0 + t, -15 + i * .8, pan=(-.6, .5, -.1)[i], nave=.2, ent=.0004, sal=.3)
    suelta(amenaza(a - .5), t0 + .3, -23, ent=.4, sal=.01); suelta(inverso(.4, 1000), t0 + a - .4, -20, sal=.003)
    # la canción se hunde mientras la mano va a la careta, y vuelve entera cuando se la arranca
    x = vento(43, w - a + .5); u = np.arange(len(x)) / SR + a; k = np.interp(u, [K['mano'], K['mano'] + .12, K['careta'] - .19, K['careta'] - .18, K['careta'] - .002, K['careta']], [0, 1, 1, 1, 1, 0])[:, None]; h = np.interp(u, [K['mano'], K['mano'] + .12, K['careta'] - .19, K['careta'] - .18, K['careta'] - .002, K['careta']], [1, .6, .4, 0, 0, 1])[:, None]
    m.pon(frenazo((x * (1 - k) + pa(x, 300) * k) * h, w - a, .45), a, -10.5)
    for i, t in enumerate(K['poses']): suelta(golpe(0, .8, 1., 30 + i, 1.), t0 + t, -13, ent=.0004, sal=.3); suelta(soplo(.3, 900, 4500, .85), t0 + t - .26, -21, pan=(-.6, .6, 0)[i])
    s, c = K['stand'], K['careta']; L = K['arriba'] - s; suelta(aura(L), t0 + s, -17, ent=.05, sal=.05); suelta(golpe(0, .6, 1.4, 34, .45), T('arriba'), -15, ent=.0005, sal=.25); suelta(metal(98, .5), T('arriba'), -22, sal=.3)
    # se arranca la careta y sube de poder: es el golpe gordo del plano
    L = c - K['mano']; suelta(amenaza(L - .18), T('mano'), -25, ent=.1, sal=.004); suelta(inverso(L - .18, 900), T('mano'), -25, sal=.003)
    suelta(B.crac(), t0 + c, -13, ent=.0003, sal=.2); F('cristal', t0 + c, -17, en=.19, d=.9, ent=.0004, sal=.4); suelta(golpe(0, .9, 1.6, 37, 2.6), t0 + c, -8.5, ent=.0004, sal=1.); suelta(aura(1.3)[::-1], t0 + c, -16, ent=.002, sal=.3); suelta(soplo(1.1, 5500, 250, .06), t0 + c, -18); [suelta(tin(f, .9, .3), t0 + c + .05, -24, pan=q_, nave=.5) for f, q_ in ((1760, -.25), (2217, .25))]
    suelta(soplo(.3, 700, 3500, .8), T('ficha') - .25, -21, pan=.45)
    for i in range(5): suelta(tin(880 * 2 ** ((0, 2, 4, 7, 12)[i] / 12), .3, .5), T('lineas') + .25 * i, -20, pan=.45, ent=.0005)
    # ¡za warudo!: la canción se para en seco, la onda cruza la ciudad y solo queda un reloj muy lento
    F('memes-tiempo', T('warudo') - .02, -11.5, en=.28, d=2.6, sal=.8); suelta(tin(3100, .7, .4), T('helado'), -26, nave=.7); suelta(golpe(0, .4, 1.3, 35, 2.2), T('warudo'), -13, sal=.8); suelta(soplo(K['onda'] - w, 5000, 130, .12), T('warudo'), -16); suelta(pa(vento(10, 3.)[::-1], 420), T('warudo') + .3, -25, ent=.3, sal=.2)
    # la lluvia de puñetazos frena a un milímetro
    g, f = K['golpes'], K['frenan']; L = f - g; m.pon(vento(63, L), g, -13, sal=.003); F('mil_golpes', t0 + g, -15, en=.24, d=L, sal=.003, ent=.01); k = 1.4
    v = est(B.mono(toma('voz_mati'))).mean(1); i0 = 2.084; v = deprisa(v[n(i0):n(i0 + L * k + .05)], k)[:n(L)]; v = v / np.abs(v).max(); d = np.zeros((len(v), 2))
    for q, pan, c in ((0, 0, 1.), (.021, -.7, .6), (.034, .7, .6)): S.mete(d, paneo(v, pan) * c, q)
    suelta(pb(d, 120), t0 + g, -10.5, sal=.004, bus=B.voz); suelta(tin(2600, .5, .3), t0 + f, -30, nave=.6)
    suelta(plop(), T('plop'), -15, nave=.3, ent=.001); suelta(soplo(.35, 500, 1600, .6), T('gira') - .1, -25); F('brillo', T('listo'), -20, d=.9, sal=.4)
    # llegan todos a la vez
    z = T('llegan'); suelta(golpe(0, .9, 1.5, 36, 2.6), z, -8.5, ent=.0004, sal=1.); [F('mil_golpes', z + u, -13 - i * 1.5, en=.24, d=.5, vel=1.5 + .3 * i, pan=(-.6, .6, 0)[i], sal=.25) for i, u in enumerate((0, .04, .11))]; F('impacto', z, -13); F('muralla', z + .05, -18, d=1.5, sal=.6); F('tropezon', z + .5, -18, d=.8)
    for i, (f0, p) in enumerate(((900, -.7), (1150, .6), (760, 0), (1350, .3), (1000, -.3))): suelta(silbido(1.1 - .06 * i, f0, f0 * 2.6) * np.linspace(1, .1, n(1.1 - .06 * i)), z + .08 + .06 * i, -23, pan=p, sal=.05)
    F('publico_ooh', z + .15, -20, en=.4, d=K['silencio'] - K['llegan'] - .2, sal=.35)
    return m

# ---------- la rave ----------
def bombo(duro=1.): x = tt(.36); y = S.barrido(230, 49, .36, .022) * np.exp(-x / .15); return np.tanh(y * 3.2 * duro) * np.interp(x, [0, .28, .36], [1, .7, 0]) + pb(np.random.default_rng(1).standard_normal(len(x)), 3000) * np.exp(-x / .003) * .35
def plato(seg, r): x = tt(seg); return pb(r.standard_normal(len(x)), 7500) * np.exp(-x / (seg * .3))
def palma(r): x = tt(.22); y = pbanda(r.standard_normal(len(x)), 900, 3800); return y * (np.exp(-x / .07) * .7 + sum(np.exp(-np.maximum(0, x - k) / .004) * (x >= k) for k in (0, .011, .023)))
def acido(notas, seg, c0, c1):
    """el bajo que chilla: sierra con un filtro resonante que se abre; notas (t, dur, midi, acento)"""
    N = n(seg); f = np.zeros(N); a = np.zeros(N); e = np.zeros(N); x = tt(seg)
    for t, d, k, ac in notas: i, j = n(t), min(N, n(t + d)); u = np.arange(j - i) / SR; f[i:] = 440 * 2 ** ((k - 69) / 12); a[i:j] = np.minimum(1, u / .002) * np.minimum(1, (d - u) / .008); e[i:j] = np.exp(-u / .09) * (1 + ac)
    f = signal.lfilter([.004], [1, -.996], f); s = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR); fc = np.minimum(7000, np.interp(x, [0, seg], [c0, c1]) * (1 + 2.2 * e)); g = np.tan(np.pi * fc / SR); k = .16; y = np.zeros(N); l1 = l2 = 0.
    for i, (v, h) in enumerate(zip(s.tolist(), g.tolist())): b = (v - l1 * (k + h) - l2) / (1 + h * (h + k)); q = l1 + h * b; l1 = q + h * b; w = l2 + h * q; l2 = w + h * q; y[i] = w
    return np.tanh(y * a * 1.4)
def fuera_sub(x): return pb(x, 34)
def rave(t0, K):
    m = Mesa(t0, K['fin']); b = PULSO; r = np.random.default_rng(144); T = lambda k: t0 + K[k]; A0, al, es, re_, ma, dj, dr, ca = (K[k] for k in ('bombo', 'alex', 'espuma', 'resto', 'mati', 'dj', 'drop', 'tiron'))
    # la moto entra derrapando; BASTA; todo se para
    F('derrape', T('moto'), -12, en=.35, d=2.2, nave=.35, sal=.1); F('memes-moto', T('moto'), -20, d=1.5, sal=.4, nave=.2); suelta(golpe(0, .3, .8, 41, 1.), T('basta'), -14, nave=.5, sal=.3)
    # la señal: solo una voz muy baja y la llama
    suelta(pb(est(B.mono(toma('voz_dominio')[n(.08):])), 90), T('senal') + .15, -19, nave=.35, bus=B.voz); F('llama', T('llama'), -36, d=2.3, vel=.6, ent=.8, sal=.4)
    # la esfera se traga la basílica
    s = T('esfera'); suelta(golpe(0, .2, 1.6, 42, 2.4), s, -11, ent=.0005, sal=.8); x = tt(A0 - K['esfera']); suelta(pa(signal.sawtooth(2 * np.pi * np.cumsum(31 + 40 * (x / x[-1]) ** 2) / SR), 500) * (.3 + .7 * x / x[-1]), s, -20, ent=.2, sal=.003); suelta(inverso(A0 - K['esfera'] - .06, 600), s, -16, sal=.003)
    coro = Parte(0, x[-1], -20, .1, 4., .5, 41); coro.toca('coro', [(0, x[-1], k, 110) for k in (47, 54, 59, 62, 66)], -18, 0, [(0, 10), (x[-1], 127)]); coro.toca('organo', [(0, x[-1], k, 110) for k in (35, 47)], -22, 0, [(0, 20), (x[-1], 127)])
    # --- techno ---
    N = n(ca - A0); seco = np.zeros((N, 2)); kik = np.zeros(N); q = lambda t: t - A0
    def d(x, t, g=1., pan=0.): S.mete(seco, paneo(x, pan), q(t), g)
    golpes = [A0 + i * b for i in range(8)] + [es + i * b for i in range(4)] + [re_ + i * b for i in range(10)] + [dj + i * b for i in range(3)] + [dr + i * b for i in range(7)]
    for t in golpes: y = bombo(1.5 if t >= dr - .01 else 1.); i = n(q(t)); kik[i:i + len(y)] += y[:N - i]
    for t in golpes:
        d(plato(.16, r), t + b / 2, .34, .15)
        if t >= A0 + 4 * b - .01: [d(plato(.05, r), t + k * b / 4, .13 + .05 * (k == 3), -.3) for k in (1, 3)]
    for t in golpes[1::2]: d(palma(r), t, .5)
    for t in (A0, es, re_, dr, dr + 4 * b): d(plato(1.6, r), t, .5, -.2); d(plato(1.6, r), t, .5, .3)
    # redobles: antes de la espuma y antes de que se abra la puerta
    for a, z, k in ((al + 2 * b, es, 12), (ma - 2 * b, ma, 16), (dj, dr - b / 2, 14)):
        for i in range(k): u = tt(.09); d(pbanda(r.standard_normal(len(u)), 300, 5000) * np.exp(-u / .03) + S.barrido(260, 180, .09, .02) * np.exp(-u / .03) * .7, a + (z - a) * i / k, .12 + .4 * (i / k) ** 1.5)
    # el retumbar que deja el bombo, y el hueco que abre en lo demás
    S.rng = np.random.default_rng(6); eco = pa(S.reverb(est(np.roll(kik, n(b / 2))), .8, .8, 30, 200, .01)[:N], 120)
    e = np.zeros(N)
    for t in golpes: i = n(q(t)); w = np.interp(np.arange(n(b)) / SR, [0, .01, b * .55, b], [0, 1, .15, 0]); e[i:i + len(w)] = np.maximum(e[i:i + len(w)], w[:N - i])
    hueco = (1 - .85 * e)[:, None]
    # ácido: entra con Alex y se va abriendo
    esc = (35, 35, 47, 35, 38, 35, 50, 47, 35, 42, 35, 47, 45, 35, 33, 34); ac = lambda a, z, c0, c1: (acido([((i * b / 4), b / 4 * (.95 if i % 5 == 2 else .6), esc[i % 16], (i % 3 == 0) * 1.) for i in range(int(round((z - a) / b * 4)))], z - a, c0, c1), a)
    aci = np.zeros((N, 2)); [S.mete(aci, paneo(x, .1), q(a), g) for (x, a), g in ((ac(al, ma, 180, 1500), 1.), (ac(dj, dr - b / 2, 300, 2600), .9), (ac(dr, ca, 900, 2200), 1.1))]
    # órgano de iglesia a golpes: el dominio es una basílica
    p = Parte(A0, ca, -14, .1, 1.6, .22, 42); p.toca('organo', [(dj + i * b / 2, b * .4, k + i, 96 + 3 * i) for i in range(7) for k in (59, 66, 71)], -15); X = [(A0, 'Bm'), (A0 + 4 * b, 'G'), (al, 'Bm'), (es, 'G'), (re_, 'Bm'), (re_ + 4 * b, 'G'), (re_ + 8 * b, 'A7')]; RIT = (0, .75, 1.5, 2.25, 2.75, 3.5)
    st = [(t + k * b, b * .3, x, 118) for t, c in X for k in RIT for x in acorde(c, 59, 78)]; p.toca('organo', st, -15, -.1, [(A0, 70), (es, 100), (ma, 127), (dr, 127)]); p.toca('distor', [(t + k * b, b * .25, x, 100) for t, c in X[4:] for k in RIT for x in acorde(c, 59, 71)], -22, .4)
    p.toca('chip', tema([5, 6], re_, re_ + 8 * b, 0, 104, .6), -18, .3); p.toca('sierra', tema([5, 6], re_, re_ + 8 * b, 0, 108, .7), -18, -.3); p.toca('sierra', [(re_ + 8 * b + i * b / 4, b / 5, 71 + i // 2, 84 + 3 * i) for i in range(16)], -19)
    # el drop de Gaudí: órgano a pleno pulmón, coro y el tema al doble
    D = [(dr, 'Bm'), (dr + 2 * b, 'G'), (dr + 4 * b, 'D'), (dr + 6 * b, 'A7')]; M = tema([5, 7], dr, dr + 8 * b, 0, 122, .8); p.toca('organo', [(t, 2 * b * .95, k, 125) for t, c in D for k in acorde(c, 50, 79)], -13.5); p.toca('organo', [(t, 2 * b * .95, bajo(c, 31), 127) for t, c in D], -15); p.toca('coro', [(t, 2 * b, k, 120) for t, c in D for k in acorde(c, 57, 79)], -16)
    p.toca('sierra', M, -13.5, -.25); p.toca('sierra', [(t, d_, k + 12, v) for t, d_, k, v in M], -17, .3); p.toca('trompetas', M, -16, .15); p.toca('distor', [(t, d_, k - 24, v) for t, d_, k, v in M], -19, 0); p.toca('campanas', [(dr, 2.5, 74, 120), (dr + 4 * b, 2., 78, 116)], -22, .5)
    with ThreadPoolExecutor(4) as ex: tonos = p.suena(ex)[:N]; cor = coro.suena(ex)
    B.mete(m.y, cor[:n(A0 - K['esfera'])] * db(-20 - momento(cor)), K['esfera'])
    niv = lambda x, l: x * db(l - momento(x)); t_ = np.arange(N) / SR + A0
    mez = niv(est(kik), -12.5) + niv(eco, -21) * hueco + niv(seco, -17) * (1 - .3 * e)[:, None] + niv(aci, -19.5) * hueco + niv(tonos, -14.5) * (1 - .7 * e)[:, None]
    # Alex: ocho golpes bajo el agua hasta que aterriza el jacuzzi
    sorda = pa(mez, 380) * 1.1; k = np.interp(t_, [al - .01, al, es - .3, es - .02, es, dj - .01, dj, dr - b / 2, dr - .01], [0, 1, .55, .55, 0, 0, .95, .2, 0])[:, None]; mez = mez * (1 - k) + sorda * k
    mez = np.tanh(mez * 1.5) / 1.5; mez = mez * np.interp(t_, [ma - .004, ma, dj - .002, dj, dr - b / 2 - .01, dr - b / 2, dr - .002, dr], [1, 0, 0, 1, 1, 0, 0, 1])[:, None]
    # el pavo tira del cable: el plato se muere solo
    cola = frenazo(np.concatenate([mez[-n(b):], mez[n(q(dr)):n(q(dr) + 1)]]), b, .5)[n(b):]; B.mete(m.y, np.concatenate([fuera_sub(mez), fuera_sub(cola)]) * db(-9.5 - momento(mez)), A0)
    # gente, jacuzzi, caballo, sarrios
    F('publico_rave', T('bombo'), -21, en=.3, d=al - A0, ent=.1, sal=.4, nave=.3); F('bandera', T('banderas'), -17, en=.2, d=1., pan=-.4, nave=.2, sal=.3); F('bandera', T('banderas') + .04, -17, en=.25, d=1., pan=.4, vel=.9, nave=.2, sal=.3); suelta(soplo(es - al, 2600, 200, .8), T('alex'), -22, pan=-.2); F('splash', T('espuma'), -13.5, en=.1, d=1.6, nave=.2, sal=.4); F('publico_rave', T('espuma') + .1, -20, en=.4, d=2., nave=.3, sal=.5)
    F('relincho', T('resto') + .3, -18, en=.3, d=1.2, pan=-.6, nave=.3, sal=.2); F('balido', T('resto') + 4 * b, -19, en=.2, d=.4, pan=.3, nave=.3); F('balido', T('resto') + 6 * b, -19, en=.2, d=.4, vel=1.25, pan=.5, nave=.3); F('pato', T('resto') + 7 * b, -20, pan=.7, nave=.3); suelta(inverso(4 * b, 1500), T('mati') - 4 * b, -20, sal=.003)
    # se abre una puerta: Mati. Se cierra, y Gaudí se hace de rogar un compás antes del estribillo
    m.pon(vento(0, dj - ma - .14), ma, -10.5, sal=.003); suelta(golpe(0, .7, .8, 43, .7), T('mati'), -15, ent=.0004); F('brillo', T('mati') + .9, -21, d=.8, sal=.3); F('portazo', T('dj') - .14, -13, en=.19, d=.13, ent=.001, sal=.01)
    suelta(golpe(0, .8, 1.5, 44, 2.), T('drop'), -11, ent=.0004, sal=.8); F('publico_rave', T('drop') + .05, -17, en=.3, d=ca - dr, vel=1.05, nave=.3, sal=.1); suelta(soplo(1.4, 6000, 300, .05), T('drop'), -20)
    # licencia
    u = tt(.3); suelta(pb(r.standard_normal(len(u)), 1800) * np.exp(-u / .05) * (r.random(len(u)) < .2), T('tiron'), -15, pan=.4, ent=.0003); suelta(baston(), T('tiron') + .01, -16, pan=.4, ent=.0004); F('pavo', T('pavo') + .05, -12.5, en=.3, d=.5, pan=.4, nave=.35, sal=.05)
    F('cristal', T('rompe'), -11.5, en=.19, d=1.5, ent=.0004, nave=.2, sal=.5); F('tacos', T('balon') + .15, -18, en=.5, d=K['fin'] - K['balon'] - .15, ent=.1, nave=.2, sal=.02)
    return m
BLOQUES = dict(mati1=mati1, mati2=mati2, rave=rave)

if __name__ == '__main__':
    import json, soundfile as sf
    K = MARCAS[A.bloque]
    if A.marcas: print(json.dumps(K, ensure_ascii=False, default=float)); sys.exit()
    D = K['fin']; B.fx, B.voz = np.zeros((n(D + 6), 2)), np.zeros((n(D + 6), 2)); m = BLOQUES[A.bloque](0, K); mus, f = B.aparta(m.y[:n(D)], B.fx[:n(D)], B.voz[:n(D)]); y = S.limita(mus + f + B.voz[:n(D)], -2.6, 5); y[-n(.01):] *= np.linspace(1, 0, n(.01))[:, None]
    for q, x in (('musica', mus), ('efectos', f), ('voz', B.voz[:n(D)]), ('mezcla', y)): sf.write(os.path.join(A.pistas, f'{A.bloque}-{q}.wav'), x.astype(np.float32), SR, subtype='FLOAT')
    fin = A.salida or os.path.join(A.pistas, A.bloque + '.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '192k', fin], input=y.astype(np.float32).tobytes(), check=True)
    print(fin, round(len(y) / SR, 2), 's ·', round(S.lufs(y), 1), 'LUFS · pico', round(O.pico_real(y), 2))
