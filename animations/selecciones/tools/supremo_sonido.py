#!/usr/bin/env python3
"""Mezcla de «supremo»: python3 supremo_sonido.py <tomas> → media/selecciones/supremo.mp3
<tomas> = carpeta con las tomas sueltas de efectos (cohete.mp3, impacto.mp3, publico_gol.mp3, balido.mp3…). La música son trozos de las canciones que ya usa cada animación; los tiempos, los de supremo/tiempos.js."""
import json, os, subprocess, sys
from functools import lru_cache
import numpy as np
AQ = os.path.dirname(os.path.abspath(__file__)); SEL = os.path.join(AQ, '..'); MED = os.path.join(SEL, '..', '..', 'media'); TOM = sys.argv[1]; SR = 44100
J = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"const m=await import('file://{SEL}/supremo/tiempos.js');console.log(JSON.stringify(m.T))"])); T = J; N = int(T['dur'] * SR); mus = np.zeros((N + SR * 6, 2), np.float32); efe = np.zeros_like(mus)
def ruta(n):
    for r in (os.path.join(MED, n), os.path.join(SEL, 'assets', f'memes-{n}.mp3'), os.path.join(TOM, n + '.mp3')):
        if os.path.exists(r): return r
    raise FileNotFoundError(n)
@lru_cache(None)
def lee(n): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', ruta(n), '-vn', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']), np.float32).reshape(-1, 2)
def fuerte(n, d):
    """dónde empieza el trozo de d segundos con más fuerza"""
    a = (lee(n) ** 2).mean(1); h = SR // 10; e = a[:len(a) // h * h].reshape(-1, h).mean(1); k = max(1, int(d * 10)); return float(np.argmax(np.convolve(e, np.ones(k), 'valid'))) / 10
def pon(pista, n, t, d=None, desde=0, db=-16, ent=.03, sal=.08, vel=1, rev=False):
    """coloca un trozo de n en t; db = nivel medio al que se deja"""
    x = lee(n); 
    if desde == 'fuerte': desde = fuerte(n, d)
    a = x[int(desde * SR):int((desde + (d * vel if d else 1e3)) * SR)]
    if vel != 1: q = np.arange(0, len(a) - 1, vel); a = np.stack([np.interp(q, np.arange(len(a)), a[:, c]) for c in (0, 1)], 1)
    a = a[::-1].copy() if rev else a.copy(); act = np.abs(a).max(1) > .01; r = np.sqrt((a[act] ** 2).mean()) if act.any() else 1; a *= 10 ** (db / 20) / max(r, 1e-4)
    e, s = min(int(ent * SR), len(a) // 2), min(int(sal * SR), len(a) // 2); a[:e] *= np.linspace(0, 1, e)[:, None]; a[len(a) - s:] *= np.linspace(1, 0, s)[:, None]; i = int(t * SR); m = min(len(a), len(pista) - i); pista[i:i + m] += a[:m]
M = lambda *a, **k: pon(mus, *a, **k); F = lambda *a, **k: pon(efe, *a, **{'db': -14, **k})
def golpe(t, k=0): F('impacto', t, 1.2, db=-11 + k); F('balon', t - .02, .6, db=-12 + k)
FERIA, FURI, TITAN, JOJO, SAO, GGEZ, PERREO, TINDER = 'feria/choque.mp3', 'furious/last_ride.mp3', 'titanes/rumbling.mp3', 'jojo/vento.mp3', 'sao/opening.mp3', 'ggez/ggez.mp3', 'perreo/garg.mp3', 'tinder/drown.mp3'

M('cine/uni.mp3', 0, 3.3, 'fuerte', sal=.4)
F('viento', T['boton'], 2.2, db=-30); F('publico_murmullo', T['boton'], 2, db=-28); F('tropezon', T['boton'] + 1.8, .5, db=-14); F('sirena', T['boton'] + 2.1, 3.4, db=-17); M('despegue', T['boton'] + 2.6, 5.4, db=-15); F('cohete', T['despega'], 3, db=-12); F('publico_ooh', T['despega'] + .3, 2.4, db=-18)
M('despedida/video.mp4', T['adios'], 3, 6, db=-13); F('cohete', T['adios'], 2, 1, db=-28)
P = T['pantalla']; F('viento', P, 1.25, db=-18, vel=1.4); F('brillo', P + 1.2, 1.5, db=-10); F('explosion', P + 1.22, 2.6, db=-10); golpe(P + 1.25, 2); F('publico_ooh', P + 1.5, 3, db=-17)
for i, n in enumerate((PERREO, JOJO, GGEZ, FERIA)): M(n, P + 2.4 + i * .5, 3.6 - i * .5, 'fuerte', db=-25 + i * 1.5, sal=.05)
W = T['muro']; Z = [FERIA, TITAN, GGEZ, JOJO, FURI, SAO, PERREO, TINDER]
M(FERIA, W, .75, 'fuerte', db=-14)
for i, n in enumerate(Z[1:]): M(n, W + .72 + i * .66, .7, 'fuerte', db=-14); F('impacto', W + .7 + i * .66, .5, db=-21)
for n in (FERIA, JOJO, TITAN, SAO): M(n, W + 5.3, 2.1, 'fuerte', db=-19, ent=.5)
F('sirena', W + 5.3, 2.1, db=-20); F('explosion', T['suelta'] - .05, 2, db=-12)
S = T['suelta']; M(FERIA, S, 2.35, 'fuerte'); [F('bocina', S + .3 + i * .45, .35, db=-20) for i in range(4)]; [F('impacto', S + .25 + i * .2, .5, db=-17) for i in range(6)]
M(FURI, S + 2.3, 1.55, 'fuerte'); F('moto', S + 2.3, 1.6, db=-15); F('silbato_largo', S + 3.75, .7, db=-18); F('impacto', S + 3.92, .8, db=-10); F('publico_rugido', S + 3.8, 2.8, db=-20)
M(TITAN, S + 4.75, 1.9, 'fuerte', db=-13); F('rugido', S + 4.95, 1.7, db=-13)
R = T['reunios']; M('banda', R, 7.45, 'fuerte', db=-14); F('publico_rugido', R + 3.4, 3.8, db=-19); F('rugido', R + 2.8, 1.8, db=-18); F('explosion', R + 1.6, 1.4, db=-18)
M(FERIA, T['choque'], 3.4, 8); [golpe(T['choque'] + t) for t in (.75, 1.35, 1.95, 2.55)]; [F('bocina', T['choque'] + t, .3, db=-21) for t in (.8, 2)]
M('tema_salto', T['ring'], 2.4, 'fuerte'); golpe(T['ring'] + 1.1, 2); F('publico_uh', T['ring'] + 1.2, 1.4, db=-18)
M(FURI, T['veloz'], 2.6, 'fuerte'); F('moto', T['veloz'], 2.6, db=-17); golpe(T['veloz'] + .75); F('publico_ooh', T['veloz'] + .5, 1.8, db=-20)
M('jota', T['sarrio'], 2.6, 1, db=-15); F('balido', T['sarrio'] + .2, 1.4, db=-14); golpe(T['sarrio'] + 1.25)
M('selecciones/ana.mp3', T['lanza'], 2.7, 'fuerte'); F('manada', T['lanza'], 2.7, db=-19); golpe(T['lanza'] + 1.45); F('brillo', T['lanza'] + 1.4, .8, db=-18)
M('selecciones/dep.mp3', T['caja'], 2.7, 3.81, db=-14); golpe(T['caja'] + 1.2)
M('tema_montana', T['monte'], 4, db=-15); F('montana', T['monte'], 2, db=-15); F('rugido', T['monte'] + .7, 1.2, db=-12); F('publico_rugido', T['monte'] + 2.75, 1.6, db=-17)
t = T['tiempo']; F('publico_uh', t, .9, db=-20); F('tiempo', t + .75, 4, db=-13); M(JOJO, t + .9, 1.45, 'fuerte', db=-13); [F('paso', t + 2.4 + i * .5, .3, db=-20) for i in range(2)]
G = T['golpe']; M(SAO, G - 1.15, 1.15, 12, db=-13); golpe(G, 4); F('explosion', G, 2.4, db=-8); F('publico_rugido', G + .1, 1.4, db=-18)
A = T['agujero']; F('nuclear', A, 2.2, db=-15, rev=True, ent=.5); F('viento', A, 2.2, db=-15, vel=.6)
L = T['luna']; M('tema_cielo', L, 1.9, db=-18, ent=.2); F('explosion', L + 1.85, 2, db=-11); F('voz_gol', L + 1.9, 2, db=-11); F('publico_gol', L + 1.85, 2.1, db=-15); F('petardo1', L + 2.2, 1, db=-16)
F('bruh/bruh.mp3', T['bruh'] + .25, .86, db=-10); M(TINDER, T['tinder'], 2.4, 'fuerte'); F('brillo', T['tinder'] + .5, 1, db=-15)
Q = T['pato']; F('caida', Q, 1.05, db=-13); F('pato', Q + 1, .6, db=-9); F('impacto', Q + 1, .8, db=-14); F('publico_risa', Q + 1.2, 1, db=-17)
B = T['boda']; F('boda/boda.mp4', B, 1, .3, db=-15); F('boda/boda.mp4', B + 1, 1.8, 5.6, db=-12); F('boda/boda.mp4', B + 2.8, 1, 15.8, db=-13)
V = T['var']; F('approved/aprobado-1.mp4', V, db=-13); F('voz_var', V + .1, 1.4, db=-24); F('publico_gol', V + 2.6, 1.5, db=-15); F('silbato_largo', V + 2.55, .8, db=-18)
D = T['fiesta']; M(PERREO, D, 6.5, 'fuerte', db=-12); F('publico_rugido', D, 6.4, db=-23); [F('petardo%d' % (i % 4 + 1), D + .3 + i * .8, 1, db=-18) for i in range(7)]; M('boda/boda.mp4', D + 3, 2.4, 60, db=-22)
M('selecciones/victoria-propia.mp3', T['foto'], 2.6, 'fuerte', db=-14); F('flashes', T['foto'] + 1.1, .5, db=-13); M('kawaii/team.mp3', T['kawaii'], 1.2, 0, db=-12)
K = T['final']; F('viento', K, 2.4, db=-32); [F('paso', K + .15 + i * .24, .2, db=-24) for i in range(6)]; F('pato', K + 1.8, .5, db=-15); F('tropezon', K + 2.23, .3, db=-13); F('sirena', K + 2.3, .55, db=-15, sal=.02)

# la música se aparta un poco debajo de los golpes; luego, limitador suave
h = 441; e = np.abs(efe).max(1); e = e[:len(e) // h * h].reshape(-1, h).max(1); g = np.empty_like(e); c = 0.
for i, x in enumerate(e): c = max(x, c * .93); g[i] = 1 - .45 * min(1, c / .7)
G_ = np.interp(np.arange(len(mus)), np.arange(len(g)) * h, g)[:, None]; x = (mus * G_ + efe)[:N] * 1.25; x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .38 * np.tanh((np.abs(x) - .6) / .38)), x).astype(np.float32); x[-2000:] *= np.linspace(1, 0, 2000)[:, None]
out = os.path.join(MED, 'selecciones', 'supremo.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', out], input=x.tobytes(), check=True)
r = np.sqrt((x[:len(x) // SR * SR].reshape(-1, SR * 2) ** 2).mean(1)); print(len(x) / SR, 's · pico', np.abs(x).max(), '· dB por segundo:', ' '.join(str(int(20 * np.log10(v + 1e-5))) for v in r))
