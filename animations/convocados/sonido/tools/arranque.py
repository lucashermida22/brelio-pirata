#!/usr/bin/env python3
"""El cambio del principio: un juego cutre, con su musiquilla de móvil, que en cuatro golpes se vuelve la película. La melodía es la misma: primero en pitidos y luego con la orquesta entera.

  python arranque.py --salida /tmp/arr          # transformacion.wav, estéreo a 48 kHz, y sus pistas

Los segundos, en ../arranque.json. Los golpes caen en su instante exacto; entre uno y otro todo baja, para que el siguiente se note.
"""
import json, os, sys
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
from scipy import signal
import convocados as C, partitura as P, efectos as X, sagrada_sonido as B, sonido as S, ana_musica as O
from ana_efectos import golpe, inverso, corazon, lento
from ana_musica import Parte, redoble
from musica import m
from sonido import SR, n, tt, est, mono, pa, pb, pbanda, db, paneo, momento, barrido
from sagrada_sonido import soplo, tin
from partitura import ac, notas, MAYOR
A = json.load(open(os.path.join(C.CASA, 'arranque.json'))); DUR = A['dur']; N = n(DUR); t = np.arange(N) / SR
X.FUENTES.update(juguete=('musica_cutre', 0, None), lata=('musica_cutre', 0, None), pecho=('criatura', 0, None), golpes=('efectos', 0, None), piel=('criatura', 3, [[2.85, -2.5, 0, -2.5], [3.65, 2.5, .3, -2.5]]), esquirlas=('efectos', 0, None), catarata=('ambiente', 0, None), fiera=('criatura', 12, [[4.35, 0, 2, -12], [5.1, 0, 1.5, -9]]), roca=('efectos', 30, [[0, -14, 8, -34]]), cielo_=('efectos', 0, None))

def lata(x, k=5): x = np.tanh(pbanda(mono(x), 620, 3600, 3) * k / (np.abs(x).max() + 1e-9)); return x      # el altavoz de un móvil: sin graves, sin brillo y saturado
def cuadrada(f, d, vib=0): u = tt(d); return signal.square(2 * np.pi * np.cumsum(f * (1 + vib * np.sin(2 * np.pi * 7 * u))) / SR, duty=.35) * np.interp(u, [0, .004, d - .02, d], [0, 1, .7, 0])
hz = lambda k: 440 * 2 ** ((m(k) if isinstance(k, str) else k) / 12 - 69 / 12)
def musiquilla():
    """un teclado de juguete: la melodía, el chimpún y una caja de ritmos de tres sonidos"""
    z = A['cuelga']; q = z / 6.1; y = np.zeros((n(z + .4), 2)); r = np.random.default_rng(3); pon = lambda x, a, g: C.mete(y, x, a, g) if a < z else None
    for a, d, k in MAYOR:
        if a < 7: pon(cuadrada(hz(k), d * q * .92, .012), a * q, .5)
    for i in range(7): c = (38, 57, 38, 57, 45, 57, 45)[i]; pon(cuadrada(hz(c + 12), q * .3), i * q, .28); [pon(cuadrada(hz(k), q * .16), (i + .5) * q, .14) for k in ((62, 66, 69) if i < 4 else (61, 64, 69))]
    for i in range(13): x = tt(.05); pon(pb(r.standard_normal(len(x)), 3500) * np.exp(-x / .012), i * q / 2, .22 if i % 2 else .1)
    for i in range(1, 7, 2): x = tt(.09); pon(r.standard_normal(len(x)) * np.exp(-x / .025), i * q, .28)
    y = lata(y[:n(z)], 3); y[-n(.0006):] *= np.linspace(1, 0, n(.0006)); return y

def orquesta():
    """tres acordes sueltos, re, la y re, que son las tres primeras notas de la musiquilla; un falso final y, al abrirse el cielo, la melodía entera"""
    a, g1, g2, g3, f, g4, z = (A[k] for k in ('sube', 'escamas', 'agua', 'rugido', 'falso', 'cielo', 'dur')); p = Parte(a, z + .6, -12, .1, 3.2, .34, 31)
    p.toca('bajos', [(a, g1 - a, 26, 100), (a, g1 - a, 27, 70)], -21, 0, [(a, 2), (g1 - .1, 100), (g1 - .02, 127)]); p.toca('tremolo', [(a + .1, g1 - a - .1, k, 90) for k in (62, 69, 73)], -24, .2, [(a, 0), (g1 - .02, 120)])
    for i, (h, fin, c, k, v) in enumerate(((g1, g2, 'Dm', 62, 108), (g2, g3, 'Am', 69, 116), (g3, f, 'Bb', 74, 124))):      # cada golpe, más alto y más ancho; entre ellos se apaga
        d = fin - h; e = [(h, 127), (h + .16, 96), (fin - .12, 34 + 8 * i), (fin - .02, 24)]; p.toca('trompas', [(h, d * .9, x, v) for x in (k, k - 12)], -15 + i, -.25, e); p.toca('cuerda', ac(c, h, d * .95, 50, 72 + 5 * i, v), -18 + i, -.3, e); p.toca('trombones', [(h, d * .7, P.bajo(c, 38) + x, v) for x in (0, 7)], -17 + i, .3, e); p.toca('bajos', [(h, d * .9, P.bajo(c, 26), v)], -18, .1, e)
        p.toca('taiko', [(h, .8, 33, 116 + 5 * i), (h, .8, 38, 110)], -15 + i)
        if i: p.toca('coro', ac(c, h, d * .95, 57, 77 + 4 * i, v), -18 + i, .1, e)
    p.toca('timbal', redoble(g3 - .28, g3 - .02, 38, 20, 116), -19); p.toca('violin', [(f + .05, .45, 93, 60)], -30, .3, [(f, 70), (f + .5, 0)])
    q = (z - g4) / 8.2; M = [(g4 + u * q, (d if u < 5 else 2.7) * q * .97, k, 122) for u, d, k in MAYOR if u < 7]; H = [(0, 2, 'D'), (2, 2, 'Bm'), (4, 1.5, 'G'), (5.5, 2.7, 'D')]; e = [(g4, 127), (g4 + 5.4 * q, 116), (z, 127)]
    p.toca('trompas', M, -12.5, -.2); p.toca('trompetas', M, -14.5, .3); p.toca('violin', [(u, d, k + 12, v) for u, d, k, v in M], -15.5, -.4); p.toca('glock', [(u, .4, k + 12, 92) for u, d, k, v in M], -24, .35)
    for u, d, c in H: u = g4 + u * q; d *= q; p.toca('coro', ac(c, u, d * .97, 50, 79, 124), -13.5, .05, e); p.toca('cuerda', ac(c, u, d * .97, 55, 76, 114), -17, .3, e); p.toca('trombones', [(u, d * .95, P.bajo(c, 38) + x, 120) for x in (0, 7, 12)], -16, .35); p.toca('organo', ac(c, u, d * .97, 38, 66, 110), -21); p.toca('bajos', [(u, d * .95, P.bajo(c, 26), 120)], -16.5, .1); p.toca('chelos', [(u + j * q / 2, q * .45, P.bajo(c, 38) + (0, 7, 12, 7)[j % 4], 112) for j in range(int(d / q * 2))], -17, .3); p.toca('taiko', [(u, .8, 33, 127), (u + q, .5, 38, 100), (u + 1.5 * q, .4, 36, 108)], -14.5)
    p.bate([(g4, 49, 124), (g4, 57, 120), (g4 + 5.5 * q, 49, 120)], -18); p.toca('arpa', [(g4 + i * .03, .8, k, 104) for i, k in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90))], -20, .3)
    with ThreadPoolExecutor(4) as ex: y = p.suena(ex)
    y = y[:n(z - a)] * db(-10.5 - momento(y)); y = np.pad(y, ((n(a), max(0, N - n(a) - len(y))), (0, 0)))[:N]
    return y * np.interp(t, [A['cuelga'], a, g4 - .45, g4 - .22, g4 - .004, g4, z], [1.5, 1.5, 1.5, 0, 0, 1.7, 2.1])[:, None]      # antes del cielo, nada: ni la cola

def poligonos(sem, brillo=1.):
    """el plástico que se suelta a trozos: cristal pequeño, cartas y chispas, medio segundo"""
    r = np.random.default_rng(sem); y = np.zeros((n(.75), 2))
    for i in range(46):
        a = r.beta(1., 2.6) * .5; k = i % 3; x = tin(r.uniform(2300, 6200) * brillo, .16, .3) * .3 if k == 0 else X.naipe(sem + i)[n(.07):n(.18)] * .35 if k == 1 else pb(r.standard_normal(n(.02)), 5000) * np.exp(-tt(.02) / .003) * .5; C.mete(y, paneo(x, r.uniform(-.95, .95)), a, r.uniform(.3, 1) * (1 - a))
    y[:n(.09)] += paneo(pb(r.standard_normal(n(.09)), 1800) * np.exp(-tt(.09) / .012), 0) * .7; return y
def monta(FD):
    E = X.E; c, s, g1, g2, g3, f, g4, z = (A[k] for k in ('cuelga', 'sube', 'escamas', 'agua', 'rugido', 'falso', 'cielo', 'dur')); r = np.random.default_rng(7); w = lambda k: r.standard_normal(n(k))
    corta = [[0, 1], [c - .001, 1], [c, 0]]; E('juguete', 'musiquilla', est(musiquilla()), 0, -19, curva=corta, eco=0, ent=.001, sal=.001)
    # el juego: un ala que hace «fiu», un salto y un rugido que parece un pato
    for i, a in enumerate(A['alas']): u = tt(.13); E('lata', f'fiu{i % 2}', est(lata(signal.square(2 * np.pi * np.cumsum(np.interp(u, [0, .13], [(420, 520)[i % 2], 1500])) / SR) * np.exp(-u / .06), 2)), a, -25, curva=corta, eco=0)
    u = tt(.42); f0 = np.interp(u, [0, .07, .3, .42], [300, 430, 330, 210]) * (1 + .09 * signal.square(2 * np.pi * 27 * u)); pato = signal.sawtooth(2 * np.pi * np.cumsum(f0) / SR) * np.interp(u, [0, .02, .3, .42], [0, 1, .8, 0]) + w(.42) * .25 * np.interp(u, [0, .05, .42], [0, 1, 0]); E('lata', 'rugido-tonto', est(lata(np.round(pato * 6) / 6, 3)), A['ridiculo'], -16, curva=corta, eco=0)
    # se cuelga: nada. Un latido, y algo que sube
    E('pecho', 'latido', corazon(), s, -17, eco=.2)
    u = tt(g1 - s); E('golpes', 'sube-grave', est(np.sin(2 * np.pi * np.cumsum(36.7 * 2 ** (u / u[-1])) / SR) * (u / u[-1]) ** 1.6 + pa(w(g1 - s), 220) * (u / u[-1]) ** 3 * 2)[:n(g1 - s)], s, -21, eco=0, sal=.012); E('golpes', 'aspira', inverso(.42, 2600), g1 - .42, -22, eco=0, sal=.006)
    # 1 · escamas: seco y cerca. El cuero que se tensa, mil escamas que corren de un lado a otro, y el animal respira a cámara lenta
    E('golpes', 'golpe1', golpe(0, .25, 1.1, 101, .8), g1, -12, eco=.35, sal=.4); E('esquirlas', 'poligonos1', poligonos(1), g1, -19, eco=.2)
    esc = np.zeros((n(.62), 2)); [C.mete(esc, X.bloque(q, 300 + i, .04) * .4 + tin(q * 9, .04, .8) * .16, a, g) for i, (a, q, g) in enumerate(zip(np.sort(r.beta(1.3, 1.6, 70) * .56), r.uniform(240, 700, 70), r.uniform(.3, 1, 70)))]; E('piel', 'escamas', esc, g1 + .03, -16, eco=.3); E('piel', 'cuero', pa(X.goma(.5), 1300), g1 + .1, -24, eco=.3)
    E('fiera', 'respira', pa(lento(X.trozo('bufido', 0, .8), .62), 1500), g1 + .1, -19, eco=.4, curva=[[g1 + .1, 0], [g1 + .3, 1], [g2 - .1, .6], [g2 - .02, 0]])
    # 2 · agua: revienta y nos cae encima
    E('golpes', 'golpe2', golpe(0, .8, 1.1, 102, .8), g2, -12, eco=.35, sal=.4); E('esquirlas', 'poligonos2', poligonos(2, .8), g2, -19, eco=.2); E('golpes', 'revienta', est(FD['zambullida'])[n(.02):n(.9)], g2, -11, golpe=0, eco=.3, sal=.3)
    E('catarata', 'catarata', est(FD['agua'])[:n(5.4)], g2, -13, curva=[[g2, 1], [g2 + .3, .8], [g3 - .02, .45], [g3, .2], [f, .15], [f + .45, .03], [g4 - .02, 0], [g4, .35], [z, .2]], eco=0)
    # 3 · el rugido, el más bestia: la boca sigue abierta hasta el falso final. Contesta la roca
    rug = est(FD['rugido']); i = X.ataque(mono(rug), .6); E('golpes', 'golpe3', golpe(0, .9, 1.7, 103, 1.2), g3, -9, eco=.4, sal=.6); E('esquirlas', 'poligonos3', poligonos(3, .65), g3, -20, eco=.2)
    E('fiera', 'rugido', rug, g3, -7.5, golpe=i, eco=.6, curva=[[g3 - .012, 0], [g3, 1], [f - .06, 1], [f + .1, 0]]); E('fiera', 'rugido-hondo', lento(rug, .6), g3, -11, golpe=i / .6, eco=.4, curva=[[g3 - .01, 0], [g3, 1], [f - .06, .9], [f + .1, 0]]); E('roca', 'cascotes', X.derrumbe(26, .6, 9), g3 + .12, -19, eco=.6)
    # falso final: la cámara gira y el cielo sigue siendo de dibujo. Vuelve una nota tonta de la musiquilla, sola y desafinada
    E('golpes', 'gira', soplo(.4, 2400, 500, .4), f, -24, eco=.3); u = tt(.2); E('juguete', 'nota-tonta', est(lata(cuadrada(hz('A5') * .972, .2, .03), 2)), A['tonta'], -23, eco=0)
    # 4 · se rompe el cielo: el cristal más grande, el marcador del juego que salta en pedazos y todo el aire que entra
    E('golpes', 'golpe4', golpe(0, 1., 1.8, 104, 2.2), g4, -11, eco=.5, sal=1.); E('cielo_', 'rompe-cielo', X.trozo('cristal', .19, 1.6), g4, -13, eco=.5, sal=.6); E('esquirlas', 'poligonos4', poligonos(4), g4, -16, eco=.4)
    mar = np.zeros((n(.6), 2)); [C.mete(mar, cuadrada(hz(k), .05), i * .055, .5 * (1 - i / 12)) for i, k in enumerate((93, 90, 86, 81, 78, 74, 69, 66, 62, 57))]; E('lata', 'marcador', paneo(lata(mar, 2), -.6), g4 + .05, -25, eco=.3); E('cielo_', 'aire', soplo(1.8, 500, 6000, .15), g4, -22, golpe=.05, eco=.5, sal=.6)
    E('fiera', 'aletazo', mono(FD['ala2']), g4 + 1.25, -20, golpe=.4, eco=.5)

def main():
    FD = {k: C.leer(f) for k, f in dict(rugido='rugido', agua='agua-2', zambullida='zambullida', ala2='aletazo-2').items()}; monta(FD)
    G = {g: np.zeros((N, 2)) for g in ('musica_cutre', 'ambiente', 'efectos', 'criatura')}; ecos = {'valle': np.zeros((N, 2))}
    for ev in X.EVENTOS: C.pinta(ev, G, ecos, 'valle')
    S.rng = np.random.default_rng(5); eco = (S.reverb(ecos['valle'], 2.4, 1., 180, 5200, .05)[:N] - ecos['valle']) * .5; mus = orquesta()
    nada = np.interp(t, [A['cuelga'] - .0005, A['cuelga'], A['sube'] - .002, A['sube'], A['cielo'] - .06, A['cielo'] - .03, A['cielo'] - .002, A['cielo']], [1, 0, 0, 1, 1, 0, 0, 1])[:, None]
    m2, f2 = B.aparta(mus, G['efectos'] + G['criatura'], np.zeros((N, 2))); y = (m2 + f2 + G['ambiente'] + eco) * nada + G['musica_cutre']; y *= np.interp(t, [0, DUR - .1, DUR - .004], [1, 1, 0])[:, None]; y = np.tanh(y * .9) / .9
    y = C.techo(y * db(min(4, -13 - S.lufs(y))), -1.5); os.makedirs(C.A.salida, exist_ok=True); z = signal.resample_poly(y, 160, 147, axis=0)[:round(DUR * 48000)]; z = np.pad(z, ((0, round(DUR * 48000) - len(z)), (0, 0)))
    sf.write(os.path.join(C.A.salida, 'transformacion.wav'), z, 48000, subtype='PCM_24'); os.makedirs(os.path.join(C.A.salida, 'pistas'), exist_ok=True)
    for k, x in dict(musica=m2, eco=eco, **G).items(): sf.write(os.path.join(C.A.salida, 'pistas', k + '.flac'), np.clip(x * (1 if k == 'musica_cutre' else nada) * .5, -1, 1), SR, subtype='PCM_16')
    print('mezcla', len(z) / 48000, 's ·', round(S.lufs(y), 1), 'LUFS · pico', round(O.pico_real(y), 2)); q = lambda x, a, b: 20 * np.log10(np.sqrt((x[n(a):n(b)] ** 2).mean()) + 1e-6)
    print('   seg  cutre musica ambien efecto criatu    eco mezcla'); [print('%6.2f ' % a + ' '.join('%6.1f' % q(x, a, a + .1) for x in (G['musica_cutre'], m2, G['ambiente'], G['efectos'], G['criatura'], eco, y))) for a in np.arange(.05, DUR - .1, .1)]
if __name__ == '__main__': main()
