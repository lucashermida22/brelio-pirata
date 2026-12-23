#!/usr/bin/env python3
"""El principio: un juego de 8 bits que sube de consola con cada rugido hasta que es la película. La melodía es siempre la misma, al mismo paso: pitidos, disco compacto de los 90, épica barata de los 2000, orquesta y, tras un segundo sin nada, la orquesta entera.

  python arranque.py --salida /tmp/arr [--fuentes]          # epocas.wav, estéreo a 48 kHz, y sus pistas; con --fuentes, además ../assets/arranque.mp3, con la cola que cae sobre el valle

Los segundos, en ../arranque.json. Cada rugido cae en su instante exacto y es más grande que el anterior.
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
from scipy import signal
import convocados as C, partitura as P, efectos as X, sagrada_sonido as B, sagrada_bloques as Q, sonido as S, ana_musica as O
from ana_efectos import golpe, inverso, corazon, lento
from ana_musica import Parte, redoble
from sonido import SR, n, tt, est, mono, pa, pb, pbanda, db, paneo, momento
from sagrada_sonido import soplo, tin
from partitura import ac, notas, orquestona, MAYOR
A = json.load(open(os.path.join(C.CASA, 'arranque.json'))); DUR = A['dur']; FIN = DUR + A['cola']; N = n(FIN); t = np.arange(N) / SR; R1, R2, R3, R4 = A['rugidos']; Z = A['encoge']; q = .4
X.FUENTES.update(juego=('efectos', 0, None), pecho=('criatura', 0, None), golpes=('efectos', 0, None), onda=('efectos', 0, None), catarata=('ambiente', 0, None), fiera=('criatura', 0, None), roca=('efectos', 30, [[0, -14, 8, -34]]))

hz = lambda k: 440 * 2 ** (k / 12 - 69 / 12)
def cuadrada(f, d, duty=.25): u = tt(d); return signal.square(2 * np.pi * np.cumsum(f * (1 + .008 * np.sin(2 * np.pi * 6 * u) * (u > .12))) / SR, duty=duty) * np.interp(u, [0, .002, d - .01, d], [0, 1, .6, 0])
def vieja(x, khz, bits):
    """la misma toma con la memoria de entonces: menos muestras por segundo y menos escalones"""
    x = est(x)
    if khz > 30: return x
    p = SR / (khz * 1000); y = pa(x, khz * 450)[(np.floor(np.arange(len(x)) / p) * p).astype(int)]; g = np.abs(y).max() + 1e-9; return pa(np.round(y / g * 2 ** (bits - 1)) / 2 ** (bits - 1) * g, khz * 700)
def suelo(c, lo): return P.bajo(c, lo)
ACORDES = [(0, 4, 'D'), (4, 1.5, 'A')]
def ocho():
    """8 bits: dos pitidos, un triángulo y ruido. En mono"""
    L = R1 + .3; y = np.zeros((n(L + .5), 2)); r = np.random.default_rng(8); pon = lambda x, a, g: C.mete(y, x, a, g) if a < L else None
    for a, d, k, v in notas(MAYOR, q, 0, 0, 100, 0, 6): pon(cuadrada(hz(k), d), a, .4); pon(cuadrada(hz(k), d, .5), a + .09, .1)
    for i in range(10): c = 'D' if i < 8 else 'A'; pon(signal.sawtooth(2 * np.pi * hz(suelo(c, 38) + 12 * (i % 2)) * tt(q * .42), .5) * np.interp(tt(q * .42), [0, .003, q * .4, q * .42], [0, 1, 1, 0]), i * q / 2, .5); x = tt(.05); pon(np.repeat(r.standard_normal(len(x) // 6 + 1), 6)[:len(x)] * np.exp(-x / (.03 if i % 4 == 2 else .008)), i * q / 2, .16)
    return est(mono(vieja(y[:n(L)], 22, 5)))
def noventa(ex):
    """32 bits: bajo de pulgar, cuerda de disquete y trompetas de mentira que tiemblan"""
    a, z = R1, R2 + .3; p = Parte(a, z + .4, -14, .1, 1., .16, 90); M = notas(MAYOR, q, a, 0, 112, 0, 6); H = [(a, 4 * q, 'D')]
    p.toca('trompetas', M, -13, .1); p.toca('sierra', M, -20, -.2); p.toca('neon', ac('D', a, 4.4 * q, 57, 74, 100), -20, .1); p.toca('slap', [(a + i * q / 2, q * .4, 38 + 12 * (i % 2), 116) for i in range(9)], -15); p.bate([(a + i * q / 2, k, v) for i in range(9) for k, v in ([(42, 84)] + ([(36, 118)] if i % 4 == 0 else [(38, 116)] if i % 4 == 2 else []))] + [(a, 49, 110)], -17)
    y = vieja(p.suena(ex)[:n(z - a)], 11, 8); u = np.arange(len(y)); d = u + 26 * np.sin(2 * np.pi * 5.5 * u / SR); return np.stack([np.interp(d, u, y[:, c]) for c in (0, 1)], 1)
def dosmil(ex):
    """128 bits: coro de caja, ritmo roto y mucho brillo. Ya quiere ser épica"""
    a, z = R2, R3 + .3; p = Parte(a, z + .4, -13, .1, 1.8, .3, 128); M = notas(MAYOR, q, a, 0, 116, 0, 6); H = [(a, 4 * q, 'D'), (a + 4 * q, 1. * q, 'A')]
    p.toca('orq', [(t_, .3, x, 116) for t_ in (a, a + 1.5 * q, a + 4 * q) for x in (50, 57, 62, 66)], -17); p.toca('coro', [x for t_, d, c in H for x in ac(c, t_, d, 57, 76, 116)], -16); p.toca('violin', M, -15, -.3); p.toca('trompas', M, -16, .3); p.toca('sierra', [(t_, d, k - 12, v) for t_, d, k, v in M], -20); p.toca('glock', [(t_, .4, k + 12, 100) for t_, d, k, v in M], -21, .4)
    p.toca('chelos', [(a + i * q / 4, q * .22, 38 + (0, 0, 12, 0, 7, 0, 12, 7)[i % 8], 108) for i in range(18)], -17, .2); p.bate([(a + u * q, k, v) for u, k, v in ((0, 36, 124), (.75, 36, 100), (1, 38, 120), (1.75, 38, 70), (2.25, 36, 116), (2.5, 36, 100), (3, 38, 122), (3.75, 38, 84), (4, 36, 122))] + [(a + i * q / 4, 42, 60 + 20 * (i % 2 == 0)) for i in range(18)] + [(a, 49, 116)], -16)
    return vieja(p.suena(ex)[:n(z - a)], 24, 11)
def ultima(ex):
    """la última generación: orquesta de verdad, todavía sin el fondo"""
    a, z = R3, Z; p = Parte(a, z + .4, -12, .1, 2.6, .32, 64); M = notas(MAYOR, q, a, 0, 116, 0, 6); M = [(t_, min(d, z - t_), k, v) for t_, d, k, v in M if t_ < z - .1]; H = [(a, 4 * q, 'D'), (a + 4 * q, z - a - 4 * q, 'A')]
    p.toca('trompas', M, -13, -.2); p.toca('trompetas', M, -16, .3); p.toca('violin', [(t_, d, k + 12, v) for t_, d, k, v in M], -16, -.4); p.toca('coro', [x for t_, d, c in H for x in ac(c, t_, d, 50, 76, 116)], -16, .05); p.toca('cuerda', [x for t_, d, c in H for x in ac(c, t_, d, 55, 74, 108)], -18, .3); p.toca('trombones', [(t_, d, suelo(c, 38) + x, 112) for t_, d, c in H for x in (0, 7)], -18, .3); p.toca('bajos', [(t_, d, suelo(c, 26), 112) for t_, d, c in H], -18); p.toca('taiko', [(a, 1, 33, 122), (a + 2 * q, .6, 38, 100), (a + 4 * q, .6, 33, 112)], -15)
    return p.suena(ex)[:n(z - a)]
def entera(ex):
    a = R4; p = Parte(a, FIN, -9, .1, 4., .42, 65); k = (DUR - a) / 8.2; orquestona(p, a, k, DUR + .35, [(0, 2, 'D'), (2, 2, 'Bm'), (4, 1.5, 'G'), (5.5, 3.2, 'D')]); p.toca('organo', [x for b, d, c in ((0, 2, 'D'), (2, 2, 'Bm'), (4, 1.5, 'G'), (5.5, 2.7, 'D')) for x in ac(c, a + b * k, d * k, 38, 66, 112)], -20); p.toca('timbal', [(a, 1.2, 38, 127)] + redoble(a + 4.5 * k, a + 5.45 * k, 45, 30, 124), -15); p.bate([(a + 5.5 * k, 49, 124), (a + 5.5 * k, 57, 120)], -17)
    y = p.suena(ex)[:n(FIN - a)]; m_ = n(A['cola']); y[-m_:] *= (np.linspace(1, 0, m_) ** 1.4)[:, None]; return y
def musica():
    """cada época entra de golpe con su rugido; la anterior se dobla hacia abajo y se va mientras pasa la onda"""
    y = np.zeros((N, 2))
    with ThreadPoolExecutor(4) as ex: T_ = [(0, ocho(), -21, R1), (R1, noventa(ex), -18.5, R2), (R2, dosmil(ex), -15.5, R3), (R3, ultima(ex), -13, None), (R4, entera(ex), -8.5, None)]
    for a, x, nivel, z in T_:
        x = x * db(nivel - momento(x))
        if z:      # al llegar la onda, como un disco que se frena
            c = n(z - a); g = np.cumsum(np.interp(np.arange(len(x) - c) / SR, [0, .3], [1, .35])); f = np.stack([np.interp(c + g, np.arange(len(x)), x[:, i]) for i in (0, 1)], 1); x = np.concatenate([x[:c], f * np.linspace(.7, 0, len(f))[:, None] ** 1.5])
        if a == R3: x = x * np.interp(np.arange(len(x)) / SR + a, [Z - .5, Z - .02], [1, 1.25])[:, None]
        C.mete(y, x, a)
    # todo se encoge hacia el pecho: el último medio segundo, al revés y cada vez más estrecho
    u = y[n(Z - .75):n(Z)][::-1].copy(); k = np.linspace(1, 0, len(u))[:, None]; C.mete(y, (u * .5 * k ** .5 + est(mono(u)) * (1 - k) * .5) * k ** 1.3 * .8, Z); return y
def monta(FD):
    E = X.E; r = np.random.default_rng(7); w = lambda k: r.standard_normal(n(k)); rug = est(FD['rugido']); i0 = X.ataque(mono(rug), .6); entra = lambda a: [[a - .008, 0], [a, 1]]      # nada del rugido se adelanta a su golpe
    for i, a in enumerate(A['alas']): u = tt(.13); E('juego', f'fiu{i}', est(vieja(signal.square(2 * np.pi * np.cumsum(np.interp(u, [0, .13], [(420, 520)[i], 1500])) / SR) * np.exp(-u / .06), 22, 4)), a, -31, eco=0)
    E('juego', 'moneda', est(np.concatenate([cuadrada(hz(83), .07), cuadrada(hz(88), .28) * np.exp(-tt(.28) / .1)])), .72, -31, eco=0)
    # el mismo rugido en cuatro consolas: un pato, una grabación metida en un disco, la de los 2000 con su coro, y el dragón
    E('fiera', 'rugido-8', X.pato(w(.42)), R1, -15, eco=.05); x = vieja(X.cinta(rug, 1.5), 8, 5)[:n(1.1)]; E('fiera', 'rugido-32', x, R2, -13, golpe=i0 / 1.5, eco=.15, sal=.3, curva=entra(R2)); x = vieja(X.cinta(rug, 1.2), 22, 10); x = x[:n(1.5)]; x = x + np.pad(x, ((n(.018), 0), (0, 0)))[:len(x)] * .6; E('fiera', 'rugido-128', x, R3, -11, golpe=i0 / 1.2, eco=.3, sal=.4, curva=entra(R3))
    E('fiera', 'rugido', rug, R4, -7, golpe=i0, eco=.6, curva=entra(R4) + [[R4 + 1.1, 1], [R4 + 1.9, .15], [R4 + 2.4, 0]]); E('fiera', 'rugido-hondo', lento(rug, .6), R4, -10, golpe=i0 / .6, eco=.5, curva=entra(R4) + [[R4 + .9, 1], [R4 + 1.8, .1], [R4 + 2.2, 0]])
    # la onda: dobla el aire hacia abajo, cruza de un lado a otro lo que tarda en cruzar la pantalla y deja ecos
    for i, (a, d) in enumerate(zip(A['rugidos'], A['ondas'])):
        u = tt(d); f = 900 * (.09 ** (u / d)) * (1 + .06 * np.sin(2 * np.pi * 11 * u)); y = (np.sin(2 * np.pi * np.cumsum(f) / SR) * .5 + pbanda(w(d), 300, 2500 + 1200 * i) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(28 * (1 - .7 * u / d)) / SR)) + mono(soplo(d, 5200, 400, .12))[:n(d)] * .8) * np.interp(u, [0, .01, d * .4, d], [0, 1, .6, 0]); y = vieja(y, (22, 11, 24, 40)[i], (5, 8, 11, 15)[i])[:n(d)]; pan = np.linspace(0, 1, len(y))[:, None] * (.25 + .25 * i); y = y * (1 - pan) + y * np.stack([np.sin(2 * np.pi * u / d * 1.5 + s) for s in (0, np.pi)], 1)[:len(y)] * pan
        for j in range(i + 1): E('onda', f'onda{i + 1}', y, a + j * d * .36, (-22, -19, -17, -14)[i] - 5.5 * j, eco=.1 + .12 * i, sal=.08)
        E('golpes', f'golpe{i + 1}', vieja(golpe(0, .3 + .2 * i, .6 + .35 * i, 101 + i, .8 + .5 * i), (22, 14, 30, 44)[i], (6, 9, 12, 16)[i]), a, (-17, -14, -11.5, -7.5)[i], eco=.1 * i, sal=.25)
        chis = np.zeros((n(.8), 2)); [C.mete(chis, paneo(tin(r.uniform(2300, 6500), .16, .3) * .3 if i > 1 else cuadrada(r.uniform(1200, 4200), .03) * .2, r.uniform(-.9, .9)), r.beta(1, 2.4) * .6, r.uniform(.3, 1)) for _ in range(16 + 8 * i)]; E('juego', f'pixeles{i + 1}', chis, a, -25 + i, eco=.15)
    # la última consola ya trae aire y agua, y el segundo de nada: dos latidos en el pecho y algo que sube
    E('catarata', 'catarata', est(FD['agua'])[:n(6.2)], R3 + .1, -25, curva=[[R3 + .1, 0], [R3 + .8, 1], [Z - .1, 1], [Z + .25, 0]], eco=0); E('golpes', 'encoge', soplo(.55, 3800, 250, .75), Z - .1, -21, golpe=.3, eco=.1); [E('pecho', 'latido', corazon(), a, g, eco=.1) for a, g in ((Z + .3, -27), (Z + .66, -24))]
    E('catarata', 'catarata', None, R4, -13, curva=[[R4 - .01, 0], [R4, 1], [R4 + 1., .45], [DUR, .3], [FIN, 0]], eco=0); E('golpes', 'zambullida', est(FD['zambullida'])[n(.02):n(.9)], R4, -13, eco=.4, sal=.3); E('roca', 'cascotes', X.derrumbe(26, .7, 9), R4 + .15, -20, eco=.6); E('fiera', 'aletazo', FD['ala2'], R4 + 1.75, -17, golpe=.4, eco=.5); E('fiera', 'aletazo', None, R4 + 2.9, -18, golpe=.4, eco=.5, vel=.92)

def main():
    FD = {k: C.leer(f) for k, f in dict(rugido='rugido', agua='agua-2', zambullida='zambullida', ala2='aletazo-2').items()}; monta(FD)
    G = {g: np.zeros((N, 2)) for g in ('ambiente', 'efectos', 'criatura')}; ecos = {'valle': np.zeros((N, 2))}
    for ev in X.EVENTOS: C.pinta(ev, G, ecos, 'valle')
    S.rng = np.random.default_rng(5); eco = (S.reverb(ecos['valle'], 2.4, 1., 180, 5200, .05)[:N] - ecos['valle']) * .5; mus = musica()
    nada = np.interp(t, [Z + .92, Z + .94, R4 - .002, R4 - .001], [1, 0, 0, 1])[:, None]      # y justo antes, ni eso
    eco *= np.interp(t, [Z, Z + .3, R4 - .01, R4], [1, .12, .12, 1])[:, None]
    m2, f2 = B.aparta(mus, G['efectos'] + G['criatura'], np.zeros((N, 2))); y = (m2 + f2 + G['ambiente'] + eco) * nada; y *= np.interp(t, [0, .003, FIN - .2, FIN - .004], [0, 1, 1, 0])[:, None]; y = np.tanh(y * .9) / .9
    y = C.techo(y * db(min(4, -13 - S.lufs(y[:n(DUR)]))), -1.5); os.makedirs(os.path.join(C.A.salida, 'pistas'), exist_ok=True)
    corto = y[:n(DUR)] * np.interp(t[:n(DUR)], [0, DUR - .1, DUR - .004], [1, 1, 0])[:, None]; z = signal.resample_poly(corto, 160, 147, axis=0); k = round(DUR * 48000); z = np.pad(z, ((0, max(0, k - len(z))), (0, 0)))[:k]; sf.write(os.path.join(C.A.salida, 'epocas.wav'), z, 48000, subtype='PCM_24'); sf.write(os.path.join(C.A.salida, 'epocas-con-cola.wav'), y, SR, subtype='PCM_24')
    for k, x in dict(musica=m2, eco=eco, **G).items(): sf.write(os.path.join(C.A.salida, 'pistas', k + '.flac'), np.clip(x * nada * .5, -1, 1), SR, subtype='PCM_16')
    if C.A.fuentes: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(C.A.salida, 'epocas-con-cola.wav'), '-c:a', 'libmp3lame', '-b:a', '192k', os.path.join(C.CASA, 'assets/arranque.mp3')], check=True)
    print('mezcla', len(z) / 48000, 's ·', round(S.lufs(corto), 1), 'LUFS · pico', round(O.pico_real(corto), 2)); lv = lambda x, a, b: 20 * np.log10(np.sqrt((x[n(a):n(b)] ** 2).mean()) + 1e-6)
    print('   seg musica ambien efecto criatu    eco mezcla'); [print('%6.2f ' % a + ' '.join('%6.1f' % lv(x, a, a + .1) for x in (m2, G['ambiente'], G['efectos'], G['criatura'], eco, y))) for a in np.arange(0, FIN - .1, .1)]
if __name__ == '__main__': main()
