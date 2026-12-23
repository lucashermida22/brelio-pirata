"""La música de «Convocados», original, escrita a nota. Un trozo por escena, para que mover una no obligue a tocar las demás.

La idea: siete amigos, siete notas. Cada carta canta la suya: Alex re, Pol la, Ana re, Joan fa, Álvaro mi, Mati la… y la de Lucas, el re que cierra la frase,
sale torcida y desafinada en el segundo 3,9. Desde ahí el tema suena siempre con seis notas, y en el título se queda colgado. La séptima llega cuando su carta
le da en la visera, y la frase se cierra con el negro.

El mismo tema va cambiando de traje: koto en las termas, aventura de cubos sobre los tejados, tecno a 144 con Álvaro, bajo y guitarra con Mati, y un compás de cada en las cuatro franjas.
"""
import numpy as np
from scipy import signal
import sagrada_sonido as B, ana_musica as O, sonido as S
from ana_musica import Parte, acorde, redoble
from ana_efectos import golpe, inverso
from musica import m
from sonido import SR, n, tt, est, pa, pb, pbanda, db, momento, paneo
import sagrada_bloques as Q
O.AC.update({'Am': ['A', 'C', 'E'], 'Asus': ['A', 'D', 'E'], 'E': ['E', 'G#', 'B'], 'F#m': ['F#', 'A', 'C#']})
O.INST.update({'koto': ([(107, 'ms', 0, 1), (107, 'fl', 3, .7)], .004), 'shaku': ([(77, 'ms', 0, 1), (77, 'fl', 4, .4)], .03), 'slap': ([(36, 'ms', 0, 1), (37, 'fl', 0, .6)], .004), 'kalimba': ([(108, 'ms', 0, 1), (108, 'fl', 0, .5)], .004), 'orq': ([(55, 'ms', 0, 1), (55, 'fl', 0, .7)], .008), 'pad': ([(89, 'ms', -5, 1), (89, 'fl', 6, .8)], .03), 'neon': ([(90, 'ms', -6, 1), (81, 'fl', 7, .5)], .01)})
SEIS = ['D5', 'A4', 'D5', 'F5', 'E5', 'A5']; SEPTIMA = 'D6'
MENOR = O.frase('0 1.5 D5|1.5 .5 A4|2 1 D5|3 1 F5|4 1.5 E5|5.5 2.4 A5|8 1.5 G5|9.5 .5 F5|10 1 E5|11 1 C5|12 1.5 F5|13.5 .5 G5|14 2 E5'); CMEN = ['Dm', 'Am', 'C', 'F']
MAYOR = O.frase('0 1.5 D5|1.5 .5 A4|2 1 D5|3 1 F#5|4 1.5 E5|5.5 2.4 A5|8 1.5 G5|9.5 .5 F#5|10 1 E5|11 1 B4|12 1.5 F#5|13.5 .5 G5|14 2 E5'); CMAY = ['D', 'A', 'G', 'D']
def notas(mel, q, t0, tr=0, vel=104, de=0, a=99, liga=.94): return [(t0 + (t - de) * q, d * q * liga, k + tr, vel + (9 if t % 2 == 0 else 0)) for t, d, k in mel if de <= t < a]
def ac(c, t, d, lo, hi, v): return [(t, d, k, v) for k in acorde(c, lo, hi)]
def bajo(c, lo=36): r = m(O.AC[c][0] + '1'); return next(k for k in range(lo, lo + 12) if (k - r) % 12 == 0)

def boton(T):
    a, z = 0, T['escenas']['alex']; p = Parte(a, z, -20, .8, 3., .4, 1); c0, c1 = T['cartas'][0], T['torcida']
    p.toca('pad', [(.1, c0 - .1, k, 70) for k in (38, 45, 50)] + ac('Dm', c0, z - c0, 50, 65, 92), -26, 0, [(0, 20), (T['pulsa'], 60), (c1 - .2, 110), (z, 118)])
    p.toca('bajos', [(T['pulsa'], z - T['pulsa'], 26, 90), (T['pulsa'], z - T['pulsa'], 38, 84)], -27, .1)
    p.toca('arpa', [(t + j * .06, .6, m(k) - 12 + (0, 7)[j], 84) for t, k in zip(T['cartas'], SEIS) for j in (0, 1)], -25, .2)
    p.toca('cuerda_lenta', ac('Dm', c0, c1 - c0, 62, 77, 90) + ac('Asus', c1, z - c1, 62, 81, 100), -21, -.2, [(c0, 10), (c1 - .1, 100), (c1 + .1, 60), (z, 124)]); p.toca('violin', [(c1 + .1, z - c1 - .1, 81, 90)], -25, .2, [(c1, 30), (z, 110)])
    return p, -19, z + .05, .3                                  # nivel, cuándo se corta y en cuánto se apaga

def alex(T):
    a, z = T['escenas']['alex'], T['tapa']; p = Parte(a, z, -20, .5, 3.4, .38, 2); q = lambda t: a + t
    K = [(.3, 38), (.3, 50), (.36, 57), (.95, 74), (1.4, 69), (1.62, 70), (1.85, 69), (2.5, 62), (2.95, 63), (3.3, 62), (3.3, 45)]; V = [(5.35, 50), (5.35, 57), (5.75, 69), (6.05, 70), (6.35, 69), (6.75, 63), (7.2, 62), (7.2, 38)]
    p.toca('koto', [(q(t), 1.6, k, 92 + 10 * (k > 72)) for t, k in K + V], -18, -.25); p.toca('koto', [(q(3.62 + i * .05), .5, k, 60 + 3 * i) for i, k in enumerate((57, 62, 63, 67, 69, 70, 74))], -25, .3)
    d = T['dragon']; e = [(d - .9, 5), (d + .15, 122), (d + 1.2, 10)]                                       # algo enorme cruza por detrás; el koto ni se inmuta
    p.toca('shaku', [(q(1.9), .9, 69, 80), (T['cafe'] + .35, .9, 74, 92), (T['cafe'] + 1.2, .5, 75, 88), (T['cafe'] + 1.6, 1.7, 74, 84)], -21, .3)
    p.toca('bajos', [(d - .8, 2., 26, 116), (d - .8, 2., 33, 104)], -20, 0, e); p.toca('coro_u', [(d - .8, 2., k, 112) for k in (50, 57, 63)], -21, .1, e); p.toca('trombones', [(d - .3, 1.2, k, 96) for k in (38, 39)], -25, .2, e); p.toca('taiko', [(d - .02, 1, 33, 120), (d + .5, 1, 33, 84)], -19)
    return p, -18.5, z, .02

def vuelo(T):
    a, z = T['escenas']['vuelo'], T['escenas']['nether']; q = .5; p = Parte(a, z, -14, .1, 2.4, .3, 3); G = [a + 2 * i for i in range(5)]; C = CMAY + ['A']
    fin = z - G[4]; D = [2, 2, 2, 2, fin]; mel = notas(MAYOR, q, a, 0, 104) + [(G[4] + i * .125, .12, k, 90 + 4 * i) for i, k in enumerate((69, 71, 73, 76, 78, 81, 83, 85))]
    p.toca('piano', [(t + i * .25, .3, x, 78 + 12 * (i % 4 == 0)) for t, c, d in zip(G, C, D) for i in range(int(d * 4)) for x in [acorde(c, 57, 81)[(0, 2, 4, 2, 5, 4, 2, 1)[i]]]], -19, -.3); p.toca('marimba', [(t + i * .25 + .125, .2, acorde(c, 62, 86)[(1, 3, 2, 4)[i % 4]], 74) for t, c, d in zip(G, C, D) for i in range(int(d * 4))], -23, .4)
    p.toca('violin', mel, -16, -.2); p.toca('trompas', [(t, d, k - 12, v) for t, d, k, v in mel], -18.5, .2); p.toca('chip', mel, -26, .35, eco=.4); p.toca('glock', [(t, .3, k + 12, v - 14) for t, d, k, v in mel], -25, .3)
    p.toca('cuerda', [x for t, c, d in zip(G, C, D) for x in ac(c, t, d * .97, 55, 72, 92)], -20, .1, [(a, 90), (z, 122)]); p.toca('bajos', [(t + i * .5, .42, bajo(c), 100 + 12 * (i % 2 == 0)) for t, c, d in zip(G, C, D) for i in range(int(d * 2))], -18, .15)
    p.toca('taiko', [(t + u, .5, k, v) for t, d in zip(G, D) for u, k, v in ((0, 36, 112), (.75, 38, 80), (1, 36, 96), (1.5, 38, 84), (1.75, 38, 92)) if u < d], -20); p.bate([(t + i * .25, 42, 50 + 22 * (i % 2)) for t, d in zip(G, D) for i in range(int(d * 4))] + [(a, 49, 104)], -29, .3); p.toca('timbal', redoble(z - .6, z - .02, 45, 40, 118), -21)
    # la cara en el cielo: la canción se frena, un coro que no afina (la nota torcida de Lucas) y sigue como si nada, sin perder el compás
    c0, c1, c2, c3 = (T[k] for k in ('cielo', 'cara', 'vuelve', 'sigue')); o = Parte(c1, c2, -13, .05, 2.6, .4, 11); o.toca('coro', ac('D', c1, c2 - c1, 57, 86, 120), -13); o.toca('coro_u', ac('A', c1, c2 - c1, 57, 88, 100), -16); o.toca('campanas', [(c1, .5, 86, 112)], -20); o.toca('arpa', [(c1 + i * .03, .4, k, 90) for i, k in enumerate((62, 66, 69, 74, 78, 81, 86))], -20)
    def junta(ex):
        y = p.suena(ex); niv = momento(y); f = Q.frenazo(y[n(c0 - a) - n(.4):n(c0 - a) + n(.5)], .4, .22)[n(.4):]; u = np.arange(len(y)) / SR + a; y = y * np.interp(u, [c0 - .001, c0, c3 - .004, c3], [1, 0, 0, 1])[:, None]; y[n(c0 - a):n(c0 - a) + len(f)] += f
        g = o.suena(ex); g = np.stack([np.interp(np.arange(0, len(g) - 1, 2 ** (-60 / 1200)), np.arange(len(g)), g[:, i]) for i in (0, 1)], 1); g = g[:n(c3 - c1 - .02)] * db(niv - 1 - momento(g)); g *= np.interp(np.arange(len(g)) / SR, [0, c2 - c1, c3 - c1 - .03], [1, .8, 0])[:, None]; y[n(c1 - a):n(c1 - a) + len(g)] += g; return y
    return junta, -14, z, .003

def nether(T):
    """tierra roja, calor y un fagot que se aburre"""
    a, z = T['escenas']['nether'], T['escenas']['ciervo']; p = Parte(a, z, -20, .1, 3., .4, 4); x = tt(z - a); p.pon(est(Q.amenaza(z - a)), a, -25)
    p.toca('fagot', [(t, .17, k, 100) for t, k in zip(np.arange(a, z - .1, .25), (38, 0, 39, 0, 38, 0, 33, 0, 38, 0, 39, 41)) if k], -18, -.2); p.toca('pizz', [(t + .0, .15, 26 + 12, 88) for t in T['picos']], -24, .2); p.toca('coro_u', [(a, z - a, k, 80) for k in (38, 44)], -27, .1)
    return p, -20.5, z, .003

def ciervo(T):
    a, z = T['escenas']['ciervo'], T['aterriza_carta']; pum = T['pum']; p = Parte(a, T['escenas']['alvaro'], -16, .4, 1.8, .24, 5); g = T['galletas']; tr = [(a, g[0], 0), (g[0], g[1], 2), (g[1], g[2], 4), (g[2], z, 6)]
    for i, (s, e, k) in enumerate(tr):                                  # cada galleta sube un tono, como el ciervo
        q = (e - s) / 4; v = 88 + 9 * i; p.toca('pizz', [(s, q, 38 + k, v), (s + q, q * .6, 62 + k, v - 12), (s + q, q * .6, 66 + k, v - 12), (s + 2 * q, q, 45 + k, v), (s + 3 * q, q * .6, 62 + k, v - 12), (s + 3 * q, q * .6, 69 + k, v - 12)], -18 + i * .6, .2)
        p.toca('clarinete', [(s + t * q, d * q, m(x) + k, v) for t, d, x in ((0, .9, 'D5'), (1, .4, 'A4'), (1.5, .4, 'D5'), (2, .9, 'F#5'), (3, .8, 'E5'))], -18 + i * .6, -.25); p.toca('marimba', [(s + t * q, .15, m(x) + 12 + k, v - 8) for t, x in ((0, 'D4'), (1, 'A3'), (1.5, 'D4'), (2, 'F#4'), (3, 'E4'))], -22 + i * .6, .3)
    p.toca('tremolo', [(g[2], z - g[2], k, 110) for k in (68, 72, 75, 80)], -20, -.3, [(g[2], 10), (z, 127)]); p.toca('tuba', [(s, .3, 26 + k, 100 + 5 * i) for i, (s, e, k) in enumerate(tr)], -19, .1)
    f = T['escenas']['alvaro']; p.toca('orq', [(pum, .5, k, 127) for k in (38, 50, 57, 62, 66)], -11); p.toca('trombones', [(pum, .5, k, 124) for k in (38, 45, 50)], -14, .3); p.toca('trompetas', [(pum + i * .055, .06, 86 - i, 110 - 3 * i) for i in range(16)], -18, -.3); p.bate([(pum, 49, 124), (pum, 57, 120)], -17); p.toca('taiko', [(pum, 1., 33, 127)], -13)
    p.toca('tuba', [(T['puerta'] + .02, .3, 26, 110)], -20); return p, -13.5, f + .3, .4

# ---------- Álvaro: neón a medio tiempo y, al cruzar los dedos, tecno ----------
def alvaro(T):
    a, c, d, z = T['escenas']['alvaro'], T['dedos'], T['rave'], T['corte_rave']; b = 60 / 144; r = np.random.default_rng(144); N = n(z - a); q = lambda t: t - a
    mez = {k: np.zeros((N, 2)) for k in ('kik', 'seco', 'aci')}; e = np.zeros(N)
    def pon(donde, x, t, g=1., pan=0.):
        if a - .001 <= t < z: S.mete(mez[donde], paneo(x, pan), max(0, q(t)), g)
    atras = [d - i * b for i in range(1, 12)]; lentos = [t for i, t in enumerate(atras, 1) if i % 4 == 0 and t > a]; claps = [t for i, t in enumerate(atras, 1) if i % 4 == 2 and a < t < c]; gordos = [d + i * b for i in range(11) if d + i * b < z - .02]
    for t in lentos + gordos:
        pon('kik', Q.bombo(1.5 if t >= d - .01 else .8), t, 1. if t >= d - .01 else .75); i = n(q(t)); w = np.interp(np.arange(n(b)) / SR, [0, .01, b * .55, b], [0, 1, .15, 0])[:N - i]; e[i:i + len(w)] = np.maximum(e[i:i + len(w)], w)
    for t in claps + gordos[1::2]: pon('seco', Q.palma(r), t, .6)
    for t in atras: [pon('seco', Q.plato(.05, r), t + k * b / 2, .12 + .05 * k, .3) for k in (0, 1) if t + k * b / 2 < c]
    for t in gordos: pon('seco', Q.plato(.16, r), t + b / 2, .36, .15); [pon('seco', Q.plato(.05, r), t + k * b / 4, .14, -.3) for k in (1, 3)]
    for t in (d, d + 8 * b): pon('seco', Q.plato(1.6, r), t, .5, -.2); pon('seco', Q.plato(1.6, r), t, .5, .3)
    for i in range(10): u = tt(.09); pon('seco', pbanda(r.standard_normal(len(u)), 300, 5000) * np.exp(-u / .03), d + 8 * b + (z - d - 8 * b) * i / 10, .15 + .3 * i / 10)
    esc = (38, 38, 50, 38, 41, 38, 53, 50, 38, 45, 38, 50, 48, 38, 36, 37); S.mete(mez['aci'], paneo(Q.acido([(i * b / 4, b / 4 * (.95 if i % 5 == 2 else .6), esc[i % 16], (i % 3 == 0) * 1.) for i in range(int((z - d) / b * 4))], z - d, 380, 2600), .1), q(d))
    p = Parte(a, z, -14, .1, 1.8, .24, 6); X = [(d, 'Dm'), (d + 4 * b, 'C'), (d + 8 * b, 'Bb')]
    p.toca('neon', ac('Dm', a, d - 4 * b - a, 50, 69, 96) + ac('Bb', d - 4 * b, c - d + 4 * b, 50, 70, 104), -18, -.2, [(a, 50), (c - .1, 122), (c, 0), (d - .02, 0), (d, 110)]); p.toca('bajosin', [(t, 3.6 * b, k, 118) for t, k in ((d - 8 * b, 26), (d - 8 * b, 38))] + [(d - 4 * b, c - d + 4 * b, k, 118) for k in (34, 22 + 12)], -17)
    p.toca('sierra', [(d - 8 * b + t * b, l * b, k, 96) for t, l, k in MENOR if t < 6 and d - 8 * b + t * b < c - .1], -21, .25)
    RIT = (0, .75, 1.5, 2.25, 2.75, 3.5); p.toca('sierra', [(t + k * b, b * .3, x, 116) for t, h in X for k in RIT if t + k * b < z - .1 for x in acorde(h, 57, 77)], -16, -.1); p.toca('organo', [(t + k * b, b * .3, x, 118) for t, h in X for k in RIT if t + k * b < z - .1 for x in acorde(h, 59, 74)], -18, .2)
    M = notas(MENOR, b / 2, d, 0, 118, 0, 16) + [(d + 8 * b + i * b / 4, b / 5, 74 + i, 96 + 2 * i) for i in range(12)]; p.toca('sierra', [(t, l, k + 12, v) for t, l, k, v in M], -15, -.25); p.toca('trompetas', M, -18, .2); p.toca('coro', [x for t, h in X for x in ac(h, t, min(4 * b, z - t), 57, 77, 118)], -19)
    def junta(ex):
        niv = lambda x, l: x * db(l - momento(x)); tonos = p.suena(ex)[:N]; tonos = np.pad(tonos, ((0, N - len(tonos)), (0, 0))); y = niv(mez['kik'], -12.5) + niv(mez['seco'], -18) * (1 - .3 * e)[:, None] + niv(mez['aci'], -20) * (1 - .85 * e)[:, None] + niv(tonos, -14) * (1 - .65 * e)[:, None]
        y = np.tanh(y * 1.5) / 1.5; u = np.arange(N) / SR + a; g = np.interp(u, [c - .02, c + .02, d - .003, d], [1, 0, 0, 1])[:, None]; antes = np.interp(u, [a, a + .3, d - .01, d], [.5, .62, .62, 1])[:, None]; return y * g * antes
    return junta, -10.5, z, .003

def mati(T):
    a, z = T['anime'], T['rompe']; c, k_, s, l = T['caza'], T['careta'], T['stand'], T['tarde']; b = .5; p = Parte(a, z, -11, .1, 1.7, .2, 7)
    # la caza: golpe de orquesta, bajo de pulgar y guitarra. Nada de esto es de JoJo: es el tema en su traje
    R = ((0, 38), (.375, 50), (.5, 38), (.75, 48), (1, 50), (1.375, 38), (1.5, 41), (1.75, 43)); br = lambda t0, t1: [(t0 + i * 2 * b + u * b, .11, k, 112 + 12 * (u in (0, 1))) for i in range(4) for u, k in R if t0 + (i * 2 + u) * b < t1 - .05]
    st = [(c, 'Dm'), (c + 1.5 * b, 'Dm'), (c + 2.5 * b, 'F'), (k_, 'Bb'), (k_ + 1.5 * b, 'C'), (k_ + 2.5 * b, 'C')]; p.toca('slap', br(c, k_ - .5) + br(k_, s), -15, 0, eco=.5); p.toca('orq', [(t, .3, x, 124) for t, h in st for x in acorde(h, 50, 74)], -16); p.toca('distor', [(t, .32, x, 116) for t, h in st for x in (bajo(h, 38), bajo(h, 38) + 7, bajo(h, 38) + 12)], -17, -.35)
    p.toca('trompetas', [(t, .25, x, 118) for t, h in st for x in acorde(h, 65, 78)], -18, .3); p.toca('piano', [(c + i * b / 2, .12, x, 104) for i in range(6) for x in (50 + 12 * (i % 2), 62 + 12 * (i % 2))], -20, .2)
    ba = [(t0 + i * b / 2, k, v) for t0, t1 in ((c, k_ - .5), (k_, s)) for i in range(8) if t0 + i * b / 2 < t1 - .03 for k, v in (((36, 124),) if i % 4 == 0 else ((38, 122),) if i % 4 == 2 else ((36, 84),)) + ((42, 84),)]
    # el Stand: coro, órgano y metales, las seis notas a lo ancho
    L = l - s; ts = [0, .5, .75, 1.25, 1.75, 2.0]; six = [(s + t, (ts + [L])[i + 1] - t, m(x), 122) for i, (t, x) in enumerate(zip(ts, SEIS))]; H = [(s, 1.25, 'Dm'), (s + 1.25, .5, 'F'), (s + 1.75, L - 1.75, 'A')]
    p.toca('trompas', six, -14.5, -.2); p.toca('trompetas', six, -15, .25); p.toca('cuerda', [(t, d, k + 12, v) for t, d, k, v in six], -18, -.35); p.toca('coro', [x for t, d, h in H for x in ac(h, t, d, 50, 76, 124)], -14); p.toca('organo', [x for t, d, h in H for x in ac(h, t, d, 50, 74, 120)] + [(t, d, bajo(h, 26), 120) for t, d, h in H], -16.5); p.toca('trombones', [(t, d, bajo(h, 38) + x, 122) for t, d, h in H for x in (0, 7, 12)], -16, .35)
    p.toca('distor', [(t + i * .125, .1, bajo(h, 38) + x, 112) for t, d, h in H for i in range(int(d / .125)) for x in (0, 7)], -19.5, -.4); p.toca('taiko', [(s, 1, 33, 127), (s + 1.25, .6, 36, 116), (s + 1.75, .6, 33, 122)], -14.5); p.bate(ba + [(s, 49, 124), (s, 57, 120), (c, 49, 120), (k_, 57, 122)] + [(s + i * .25, 36, 110) for i in range(10)] + [(s + .5 + i, 38, 122) for i in range(2)], -15.5); p.toca('timbal', redoble(l - .5, l - .02, 45, 40, 124), -18)
    # el aire que tiembla, antes y debajo de la frase
    p.pon(est(Q.amenaza(c - a - .12)), a, -27); p.pon(est(Q.amenaza(z - l)), l, -24); p.toca('tremolo', [(l, z - l, k, 100) for k in (62, 63, 69)], -24, -.2, [(l, 20), (z, 127)])
    return p, -11, z, .003

def juntan(T):
    """un compás por franja: orquesta, cubos, neón y tinta. Debajo, la orquesta va sumando"""
    F = T['franjas']; f, z = T['funde'], T['aterriza']; b = (f - F[0]) / 16; p = Parte(F[0], z, -11, .1, 2.2, .28, 8); C = CMEN; M = [notas(MENOR, b, t, 0, 112, 4 * i, 4 * i + 4) for i, t in enumerate(F)]; T4 = lambda x, o: [(t, d, k + o, v) for t, d, k, v in x]
    p.toca('trompas', M[0], -13.5, -.6); p.toca('violin', T4(M[0], 12), -16, -.5); p.toca('coro', [x for x in ac('Dm', F[0], 4 * b, 57, 74, 116)], -16, -.4)
    p.toca('chip', T4(M[1], 12), -16, -.2, eco=.3); p.toca('marimba', M[1] + T4(M[1], 12), -14.5, -.15); p.toca('piano', [(F[1] + i * b / 2, b * .4, acorde('Am', 57, 81)[(0, 2, 4, 3)[i % 4]], 100) for i in range(8)], -18, -.3)
    p.toca('sierra', T4(M[2], 12), -13.5, .25); p.toca('neon', ac('C', F[2], 4 * b, 52, 72, 116), -17, .2); [p.pon(Q.bombo(1.3), F[2] + i * b, -15) for i in range(4)]; [p.pon(paneo(Q.palma(np.random.default_rng(i)), .3), F[2] + i * b, -19) for i in (1, 3)]
    p.toca('distor', M[3] + T4(M[3], -12), -15, .5); p.toca('trompetas', M[3], -14, .55); p.toca('slap', [(F[3] + i * b / 2, b * .4, 41 + 12 * (i % 2) if i < 4 else 36 + 12 * (i % 2), 118) for i in range(8)], -16, .4)
    cu = [x for i, c in enumerate(C) for x in ac(c, F[i], 4 * b * .97, 50, 69, 100 + 6 * i)]; p.toca('cuerda', cu, -20, 0, [(F[0], 80), (f, 120)]); p.toca('chelos', [(F[i] + j * b / 2, b * .42, bajo(c, 38) + (0, 0, 7, 0, 12, 0, 7, 12)[j], 104 + 12 * (j % 4 == 0)) for i, c in enumerate(C) for j in range(8)], -17, .3); p.toca('bajos', [(F[i] + j * b, b * .8, bajo(c, 26), 112) for i, c in enumerate(C) for j in range(4)], -18, .1)
    p.toca('taiko', [(F[i] + u * b, .4, k, v) for i in range(4) for u, k, v in ((0, 33, 124), (1.5, 38, 92), (2, 36, 108), (3, 38, 96), (3.5, 38, 104))], -16); p.bate([(t, 49, 104) for t in F] + [(f, 57, 120)], -21)
    h = z - .16; e = [(f, 80), (h, 127)]; p.toca('coro', ac('G', f, .75, 55, 79, 118) + ac('A', f + .75, h - f - .75, 57, 81, 124), -14, 0, e); p.toca('cuerda', ac('G', f, .75, 62, 83, 112) + ac('A', f + .75, h - f - .75, 64, 85, 120), -16.5, -.3, e); p.toca('trompas', ac('G', f, .75, 50, 67, 116) + ac('A', f + .75, h - f - .75, 52, 69, 122), -15.5, .2, e); p.toca('timbal', redoble(f, h, 45, 26, 127), -15); p.pon(inverso(1.3), h - 1.3, -19)
    p.toca('bajos', [(f, h - f, 33, 122)], -17); return p, -10.5, h, .02

def todos(T):
    a, z = T['aterriza'], T['escenas']['lucas']; v, t0 = T['paraque'], T['titulo']; p = Parte(a, z, -12, .1, 3.4, .42, 9); e = [(a, 127), (a + .9, 92), (v - .15, 8), (v, 0), (t0 - .02, 0), (t0, 118), (z, 127)]
    H = lambda t, d, v_: ac('D', t, d, 50, 81, v_); p.toca('coro', H(a, 1.6, 124), -13, 0, e); p.toca('cuerda', H(a, v - a, 116), -14.5, -.2, e); p.toca('trompas', ac('D', a, 1.4, 50, 69, 122), -14, .25); p.toca('trombones', [(a, 1.2, k, 122) for k in (38, 45, 50)], -15.5, .35); p.toca('trompetas', [(a, .9, k, 120) for k in (69, 74, 78)], -16, -.3); p.toca('taiko', [(a, 1, 33, 127), (a, 1, 38, 124)], -12); p.toca('timbal', [(a, 1.2, 38, 127)], -13); p.bate([(a, 49, 124), (a, 57, 122)], -18)
    p.toca('flauta', [(a + 1.1, .55, 81, 84), (a + 1.65, .7, 78, 76)], -23, .3)
    # el título: las seis notas y se queda colgado del acorde de la, esperando a la séptima
    ts = [0, .45, .68, .95, 1.4, 1.8]; L = z - t0; six = [(t0 + t, (ts + [L])[i + 1] - t, m(x), 122) for i, (t, x) in enumerate(zip(ts, ['D5', 'A4', 'D5', 'F#5', 'E5', 'A5']))]; C = [(t0, .95, 'D'), (t0 + .95, .45, 'Bm'), (t0 + 1.4, L - 1.4, 'Asus')]
    p.toca('trompas', six, -13, -.2); p.toca('trompetas', six, -14.5, .25); p.toca('violin', [(t, d, k + 12, v_) for t, d, k, v_ in six], -16, -.4); p.toca('coro', [x for t, d, c in C for x in ac(c, t, d, 50, 79, 122)], -13.5, 0, [(t0, 116), (t0 + 1.4, 100), (z, 127)]); p.toca('chelos', [x for t, d, c in C for x in ac(c, t, d, 45, 62, 112)], -17, .3); p.toca('bajos', [(t, d, bajo('A' if c == 'Asus' else c, 26), 120) for t, d, c in C], -16)
    p.toca('organo', [x for t, d, c in C for x in ac(c, t, d, 50, 74, 104)], -20); p.toca('taiko', [(t0, 1, 33, 127), (t0 + .95, .5, 36, 104), (t0 + 1.4, .8, 33, 116)], -14); p.toca('timbal', [(t0, .8, 38, 126)] + redoble(z - .9, z - .02, 45, 30, 122), -16); p.bate([(t0, 49, 122), (t0, 57, 118)], -18); p.toca('campanas', [(t0, 2.4, 74, 116), (t0 + 1.4, 1.1, 76, 108)], -20, .4)
    return p, -9.5, z - .01, .006

def lucas(T):
    """en órbita: una nota tenida y, después de su carta, la frase entera en celesta. El re cae con el negro"""
    a, w, z = T['escenas']['lucas'], T['visera'], T['negro']; p = Parte(a, z, -22, .5, 3.6, .5, 10); p.toca('pad', [(a + .2, z - a - .2, k, 80) for k in (45, 57, 64)], -27, 0, [(a, 5), (a + 1, 90), (z - .1, 60), (z, 0)]); d = .125; c = z - 6 * d - .02
    p.toca('celesta', [(c + i * d, .3, m(x), 92 + 3 * i) for i, x in enumerate(['D5', 'A4', 'D5', 'F#5', 'E5', 'A5'])] + [(z, .45, 86, 120), (z, .45, 74, 108)], -19, .1); p.toca('pizz', [(z, .3, k, 120) for k in (38, 50, 57, 62, 66)], -17); p.toca('timbal', [(z, .3, 38, 96)], -22); p.toca('glock', [(z, .45, 86, 110)], -22)
    return p, -17, T['escenas']['jordi'], .22
TROZOS = dict(boton=boton, alex=alex, vuelo=vuelo, nether=nether, ciervo=ciervo, alvaro=alvaro, mati=mati, juntan=juntan, todos=todos, lucas=lucas)

def toca(k, T, ex):
    """(segundo en que empieza, audio): la cola se corta donde dice cada trozo"""
    x, nivel, fin, sale = TROZOS[k](T); t0 = T['escenas'][k] if k != 'mati' else T['anime']; y = x.suena(ex) if isinstance(x, Parte) else x(ex); y = y[:n(fin - t0)].copy(); y *= db(nivel - momento(y)); c = min(n(sale), len(y)); y[-c:] *= np.cos(np.linspace(0, np.pi / 2, c))[:, None] ** 2
    if k == 'alex':                                             # la imagen se cierra en cubos y la cola del koto también: cada vez menos muestras
        L = T['escenas']['vuelo'] - T['tapa']; q = y[-n(L * 1.0):].copy(); i = np.arange(len(q)); paso = (2 ** np.interp(i, [0, len(q)], [2, 7])).astype(int); q = q[(i // paso) * paso] * db(6); q = np.round(q * 24) / 24; y = np.concatenate([y, pa(q, 9000) * np.linspace(1, .3, len(q))[:, None]])
    return t0, y
