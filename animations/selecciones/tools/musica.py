#!/usr/bin/env python3
"""Músicas propias de «Noche de Selecciones», escritas a nota.

  himno     arreglo nuestro, a la manera de «Zadok the Priest» de Händel (1727, dominio público): arpegios de cuerda
            que crecen durante 5 compases y coro + metales + timbales en el segundo 16,667. 72 ppm, re mayor.
  victoria  pop de estadio, 128 ppm, entra en el estribillo.
  dep       electrónica de entierro con cachondeo, 126 ppm, 8 tiempos de tensión y caída en 3,810 s.

  python musica.py himno victoria dep --crudo ~/raw    # deja <nombre>.wav en la carpeta de tomas

Orquesta con FluidSynth (MuseScore General, licencia MIT; FluidR3, MIT) por familias sueltas y mezclada aquí; sintes y batería, numpy.
"""
import argparse, ctypes, ctypes.util, io, os, threading
from concurrent.futures import ThreadPoolExecutor
import numpy as np, mido, soundfile as sf
from scipy import signal
import sonido as S
from sonido import SR, n, tt, est, mete, paneo, pa, pb, pbanda, reverb, db

SF = {'ms': '/usr/share/sounds/sf3/MuseScore_General_Full.sf3', 'fl': '/usr/share/sounds/sf2/FluidR3_GM.sf2'}

class Sinte:
    """libfluidsynth sin tarjeta de sonido; cada hilo guarda sus bancos abiertos, que cargarlos cuesta más que tocarlos"""
    def __init__(self):
        L = self.L = ctypes.CDLL(ctypes.util.find_library('fluidsynth')); self.t = threading.local(); V, I, D = ctypes.c_void_p, ctypes.c_int, ctypes.c_double
        for f, r, a in (('new_fluid_settings', V, []), ('fluid_settings_setnum', I, [V, ctypes.c_char_p, D]), ('fluid_settings_setint', I, [V, ctypes.c_char_p, I]), ('new_fluid_synth', V, [V]), ('fluid_synth_sfload', I, [V, ctypes.c_char_p, I]), ('fluid_synth_system_reset', I, [V]),
                        ('new_fluid_player', V, [V]), ('fluid_player_add_mem', I, [V, ctypes.c_char_p, ctypes.c_size_t]), ('fluid_player_play', I, [V]), ('fluid_player_stop', I, [V]), ('delete_fluid_player', None, [V]), ('fluid_synth_write_float', I, [V, I, V, I, I, V, I, I])): g = getattr(L, f); g.restype = r; g.argtypes = a
    def __call__(self, banco, midi, seg):
        L = self.L; s = getattr(self.t, banco, None)
        if s is None:
            c = L.new_fluid_settings(); L.fluid_settings_setnum(c, b'synth.sample-rate', SR); L.fluid_settings_setnum(c, b'synth.gain', .35)
            for k in (b'synth.reverb.active', b'synth.chorus.active'): L.fluid_settings_setint(c, k, 0)
            s = L.new_fluid_synth(c); assert L.fluid_synth_sfload(s, SF[banco].encode(), 1) >= 0, SF[banco]; setattr(self.t, banco, s)
        L.fluid_synth_system_reset(s); p = L.new_fluid_player(s); L.fluid_player_add_mem(p, midi, len(midi)); L.fluid_player_play(p); N = n(seg); x = np.zeros((N, 2), np.float32)
        for i in range(0, N, 64): d = x.ctypes.data + i * 8; L.fluid_synth_write_float(s, min(64, N - i), d, 0, 2, d, 1, 2)
        L.fluid_player_stop(p); L.delete_fluid_player(p); return x
SINTE = Sinte()

def toca(notas, prog, bpm, seg, banco='ms', bat=False, expr=None, azar=0., desafina=0, semilla=1):
    """notas: [(tiempo, dur, midi, vel)] en negras → estéreo. expr: [(tiempo, 0..127)] (CC11)"""
    r = np.random.default_rng(semilla); ch = 9 if bat else 0; T = 960; ev = []
    ev.append((0, 0, mido.Message('program_change', channel=ch, program=prog))); ev.append((0, 0, mido.Message('control_change', channel=ch, control=7, value=110)))
    if desafina: ev.append((0, 0, mido.Message('pitchwheel', channel=ch, pitch=int(desafina / 200 * 8192))))
    for t, v in expr or []: ev.append((int(t * T), 0, mido.Message('control_change', channel=ch, control=11, value=int(max(0, min(127, v))))))
    for t, d, m, v in notas:
        a = max(0, t + r.uniform(-azar, azar)); v = int(max(1, min(127, v + r.uniform(-5, 5))))
        ev.append((int(a * T), 2, mido.Message('note_on', channel=ch, note=int(m), velocity=v))); ev.append((int((a + d) * T), 1, mido.Message('note_off', channel=ch, note=int(m), velocity=0)))
    ev.sort(key=lambda e: (e[0], e[1])); mf = mido.MidiFile(ticks_per_beat=T); tr = mido.MidiTrack(); mf.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm))); u = 0
    for t, _, m in ev: tr.append(m.copy(time=t - u)); u = t
    b = io.BytesIO(); mf.save(file=b); x = SINTE(banco, b.getvalue(), seg)
    N = n(seg); x = x[:N]; return np.pad(x, ((0, N - len(x)), (0, 0)))

def sala(x, seg, mz, semilla=3, grave=130, agudo=7500, pre=.02):
    S.rng = np.random.default_rng(semilla); return reverb(x, seg, mz, grave, agudo, pre)[:len(x)]

NOTA = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def m(s):
    a = NOTA[s[0]]; i = 1
    while s[i] in '#b': a += 1 if s[i] == '#' else -1; i += 1
    return a + 12 * (int(s[i:]) + 1)
AC = {'D': ['D', 'F#', 'A'], 'A': ['A', 'C#', 'E'], 'A7': ['A', 'C#', 'E', 'G'], 'Bm': ['B', 'D', 'F#'], 'G': ['G', 'B', 'D'], 'E7': ['E', 'G#', 'B', 'D'], 'Em': ['E', 'G', 'B'], 'As': ['A', 'D', 'E'], 'F#m': ['F#', 'A', 'C#']}
def acorde(nombre, lo, hi):
    pc = {(NOTA[x[0]] + (1 if '#' in x else 0)) % 12 for x in AC[nombre]}; return [k for k in range(lo, hi + 1) if k % 12 in pc]

def himno():
    BPM, COMP, SEG = 72, 23, 76.0
    # medio compás: (acorde, bajo, soprano, contralto, tenor, bajo coral)
    intro = [('D', 'D2'), ('D', 'D2'), ('Bm', 'D2'), ('Bm', 'B1'), ('G', 'B1'), ('Em', 'G1'), ('E7', 'G#1'), ('E7', 'E2'), ('As', 'A1'), ('A7', 'A1')]
    frase = [('D', 'D2', 'F#5', 'D5', 'A4', 'D3'), ('D', 'F#2', 'A5', 'D5', 'A4', 'F#3'), ('A', 'A1', 'E5', 'C#5', 'A4', 'A3'), ('A', 'C#2', 'A5', 'E5', 'C#5', 'A3'),
             ('Bm', 'B1', 'F#5', 'D5', 'B4', 'B3'), ('F#m', 'A1', 'A5', 'C#5', 'A4', 'F#3'), ('G', 'G1', 'G5', 'D5', 'B4', 'G3'), ('E7', 'G#1', 'E5', 'D5', 'B4', 'G#3'),
             ('A', 'A1', 'E5', 'C#5', 'A4', 'A3'), ('D', 'F#2', 'F#5', 'D5', 'A4', 'D3'), ('G', 'G1', 'B5', 'D5', 'G4', 'G3'), ('Em', 'E2', 'G5', 'E5', 'B4', 'E3'),
             ('D', 'A1', 'F#5', 'D5', 'A4', 'A3'), ('A7', 'A1', 'E5', 'C#5', 'G4', 'A2'), ('D', 'D2', 'D5', 'A4', 'F#4', 'D3'), ('A7', 'C#2', 'E5', 'C#5', 'G4', 'A3')]
    arm = intro + frase + frase + frase[:6]; ENT = 5 * 4
    medios = [(i * 2, a) for i, a in enumerate(arm)]
    crece = [(t, 62 + 56 * (t / 19.5) ** 1.6) for t in np.arange(0, 19.6, .25)] + [(20, 120)]
    v1, v2, vas, bajos, oboe, orgT, orgP = [], [], [], [], [], [], []
    for t, a in medios:
        f = 1 if t >= ENT else 0; hi = acorde(a[0], 62 if f else 57, 90 if f else 81); lo = acorde(a[0], 52, 74)
        base = min(range(len(hi)), key=lambda k: abs(hi[k] - (69 if f else 62 + t / 20 * 8)))
        for k in range(8):                                    # el arpegio de semicorcheas de Zadok: sube, vuelve y sube
            j = min(len(hi) - 1, base + (0, 1, 2, 3, 2, 1, 2, 3)[k]); v1.append((t + k / 4, .27, hi[j], 84 + (12 if k % 4 == 0 else 0)))
            j = min(len(hi) - 1, max(0, base - 1 + (0, 1, 2, 1, 2, 1, 0, 1)[k])); v2.append((t + k / 4, .27, hi[j], 74 + (10 if k % 4 == 0 else 0)))
        for k in range(4):
            for q in lo[1:4]: vas.append((t + k / 2, .46, q, 70 + (12 if k == 0 else 0)))
            bajos.append((t + k / 2, .47, m(a[1]) + 12, 80 + (14 if k == 0 else 0)))
        bajos.append((t, 1.95, m(a[1]), 86)); c = acorde(a[0], 66, 79)
        for q in c[-3:-1]: oboe.append((t, 1.98, q, 66))
        if f:
            for q in a[2:]: orgT.append((t, 1.98, m(q), 92))
            orgP.append((t, 1.98, m(a[1]), 100)); orgP.append((t, 1.98, m(a[1]) - 12 if m(a[1]) > 33 else m(a[1]), 100))
    # coro: ritmo declamado, a cuatro voces
    vocs = [[], [], [], []]; tpt, tpt2, tbn, cor, tuba = [], [], [], [], []
    for i, a in enumerate(frase * 2 + frase[:6]):
        t = ENT + i * 2; par = i % 2 == 0
        pat = [(0, 1.45), (1.5, .48)] if par else [(0, .97), (1, .97)]
        if i % 16 in (14,): pat = [(0, 1.95)]
        for d, l in pat:
            for v in range(4): vocs[v].append((t + d, l, m(a[2 + v]), 104 if d == 0 else 94))
            for q, dst in ((a[2], tpt), (a[3], tpt2)): dst.append((t + d, l * .92, m(q) - (12 if m(q) > 79 else 0), 98 if d == 0 else 84))
            tbn.append((t + d, l * .95, m(a[4]) - 12 if m(a[4]) > 69 else m(a[4]), 96)); tbn.append((t + d, l * .95, m(a[5]), 98)); cor.append((t + d, l, m(a[3]) - 12, 90)); cor.append((t + d, l, m(a[4]), 86))
        tuba.append((t, 1.9, m(a[1]) if m(a[1]) >= 33 else m(a[1]) + 12, 104))
    for c in range((COMP - 5)):                                 # llamada de trompetas que contesta en los compases pares
        if c % 2 == 1:
            for d, l, q in ((2.5, .22, 'A5'), (2.75, .22, 'A5'), (3, .45, 'D6' if c % 4 == 1 else 'E5'), (3.5, .45, 'A5')):
                if (c % 8) not in (7,): tpt.append((ENT + c * 4 + d, l, m(q) - 12, 92))
    timp, bat = [], []
    for k in range(60): u = k / 60; timp.append((16.5 + u * 3.45, .08, m('A2'), 22 + 82 * u ** 1.6))
    for c in range(COMP - 5):
        t = ENT + c * 4; b = 'D2' if c % 8 not in (1, 6) else 'A2'
        timp += [(t, 1, m(b), 122), (t + 1.5, .4, m(b), 84), (t + 2, .9, m('A2' if b == 'D2' else 'D2'), 104), (t + 3, .4, m(b), 84), (t + 3.5, .22, m(b), 78), (t + 3.75, .22, m(b), 88)]
        bat.append((t, 3, 36, 118)); bat.append((t, 3, 35, 110))
        if c % 2 == 0: bat.append((t, 4, 49, 112 if c % 8 == 0 else 78))
        if c % 8 == 0: bat.append((t, 4, 57, 118))
    camp = [(ENT + c * 4 + d, 1.8, m(q), 74) for c in range(COMP - 5) if c % 4 == 0 for d, q in ((0, 'D5'), (2, 'A4'))]
    P = {}
    def pista(nom, *a, g=1., pan=0., **k): P[nom] = (a, k, g, pan)
    for i, (b, dz, pn) in enumerate((('ms', -5, -.75), ('fl', 6, -.4), ('ms', 3, -.55))): pista(f'v1{i}', v1, 48 if b == 'fl' else 48, BPM, SEG, b, expr=crece, azar=.012, desafina=dz, semilla=i, g=.8, pan=pn)
    for i, (b, dz, pn) in enumerate((('ms', 5, .15), ('fl', -6, .4))): pista(f'v2{i}', v2, 48, BPM, SEG, b, expr=crece, azar=.014, desafina=dz, semilla=10 + i, g=.7, pan=pn)
    pista('vas', vas, 48, BPM, SEG, 'ms', expr=crece, azar=.01, g=.62, pan=.35); pista('cb', bajos, 48, BPM, SEG, 'ms', expr=crece, azar=.006, g=.95, pan=.3); pista('vc', bajos, 42, BPM, SEG, 'fl', expr=crece, azar=.008, g=.45, pan=.45)
    pista('ob', oboe, 68, BPM, SEG, 'ms', expr=crece, g=.2, pan=.1); pista('org', orgT, 19, BPM, SEG, 'ms', g=.3); pista('orgp', orgP, 19, BPM, SEG, 'fl', g=.55)
    for v, pn in enumerate((-.6, .55, .25, -.25)):               # cada cuerda del coro, tres veces: bancos, afinación y entrada distintas
        for i, (b, pr, dz) in enumerate((('ms', 52, -7), ('fl', 52, 8), ('ms', 52, 4), ('fl', 53, -4))):
            pista(f'c{v}{i}', vocs[v], pr, BPM, SEG, b, azar=.022, desafina=dz, semilla=20 + v * 5 + i, g=(1.25, .95, 1, 1.15)[v] * (1 if pr == 52 else .5), pan=pn + (i - 1.5) * .25)
    pista('tp', tpt, 56, BPM, SEG, 'ms', azar=.006, g=.5, pan=-.3); pista('tpb', tpt, 56, BPM, SEG, 'fl', azar=.008, desafina=5, semilla=2, g=.32, pan=-.15); pista('tp2', tpt2, 56, BPM, SEG, 'ms', azar=.007, g=.4, pan=-.4)
    pista('tb', tbn, 57, BPM, SEG, 'ms', azar=.007, g=.55, pan=.45); pista('hn', cor, 60, BPM, SEG, 'ms', azar=.01, g=.6, pan=-.1); pista('tu', tuba, 58, BPM, SEG, 'ms', g=.5, pan=.3)
    pista('ti', timp, 47, BPM, SEG, 'ms', g=1.5, pan=.1); pista('ba', bat, 48, BPM, SEG, 'ms', bat=True, g=.9); pista('ca', camp, 14, BPM, SEG, 'ms', g=.35, pan=.2)
    with ThreadPoolExecutor(4) as ex: R = dict(zip(P, ex.map(lambda q: toca(*q[0], **q[1]), P.values())))
    N = n(SEG); seco = np.zeros((N, 2)); coro = np.zeros((N, 2)); perc = np.zeros((N, 2))
    for k, (_, _, g, pan) in P.items():
        x = R[k]; a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; x = (x * .45 + est(x.mean(1)) * .55) * np.array([np.cos(a), np.sin(a)]) * 1.41 * g
        (coro if k[0] == 'c' and k[1:].isdigit() else perc if k in ('ti', 'ba', 'ca') else seco)[:] += x
    coro = coro + pbanda(coro, 2300, 4800, 1) * .5                # algo de aire a las aes
    mix = sala(seco, 2.8, .34, 3) + sala(pb(coro, 110), 3.4, .6, 4, pre=.03) * 1.5 + sala(perc, 3.0, .3, 5)
    mix = mix - pbanda(mix, 240, 480, 1) * .22 + pb(mix, 6000, 1) * .35
    return mix[:n(75)]

# ---------- electrónica ----------
def oscila(f, seg, voc=7, ancho=.012, corte=6000, semilla=1):
    """supersierra estéreo"""
    r = np.random.default_rng(semilla); t = tt(seg); y = np.zeros((len(t), 2))
    for i in range(voc):
        d = (i / max(1, voc - 1) - .5) * 2; s = signal.sawtooth(2 * np.pi * f * (1 + d * ancho) * t + r.uniform(0, 6.28)); a = (d * .8 + 1) * np.pi / 4
        y += s[:, None] * np.array([np.cos(a), np.sin(a)])
    return pa(y / np.sqrt(voc), min(corte, 20000)) if corte < 18000 else y / np.sqrt(voc)
def adsr(N, a=.004, d=.1, s=.7, r=.04):
    t = np.arange(N) / SR; T = N / SR; return (np.minimum(1, t / a) * (s + (1 - s) * np.exp(-t / d)) * np.minimum(1, np.maximum(0, T - t) / r))[:, None]
def hz(k): return 440 * 2 ** ((k - 69) / 12)
def bombo(f=50, d=.34):
    t = tt(d); return est(np.tanh((np.sin(2 * np.pi * np.cumsum(f + 230 * np.exp(-t / .018)) / SR) * np.exp(-t / .13)) * 1.9)) + pb(S.ruido(d), 3000) * (np.exp(-t / .003) * .25)[:, None]
def palma(): return S.palmada() * 1.4 + np.pad(pbanda(S.ruido(.2), 900, 5000) * np.exp(-tt(.2) / .045)[:, None] * .7, ((0, n(.4) - n(.2)), (0, 0)))
def plato(d=.05, seg=.12): return pb(S.ruido(seg), 7500) * np.exp(-tt(seg) / d)[:, None]
def crash(): return pb(S.ruido(2.4), 3500) * (np.exp(-tt(2.4) / .7))[:, None]
def bombeo(N, beat, ini, prof=.7):
    """la compresión lateral del bombo"""
    t = np.arange(N) / SR - ini; f = (t % beat) / beat; g = 1 - prof * np.exp(-f * 5.5); g[t < 0] = 1; return g[:, None]

def victoria():
    B = 60 / 128; ENT = 8 * B; COMP = 18; FIN = ENT + COMP * 4 * B; SEG = FIN + 2.6; N = n(SEG); S.rng = np.random.default_rng(11)
    ch = [('A', [57, 61, 64, 69], 33), ('E', [56, 59, 64, 68], 28), ('F#m', [57, 61, 66, 69], 30), ('D', [57, 62, 66, 69], 26)]
    q = lambda *a: [(t, d, m(k)) for t, d, k in a]
    mel = [q((0, .5, 'E5'), (.5, .5, 'E5'), (1, .5, 'C#5'), (1.5, 1.2, 'E5'), (3, .5, 'F#5'), (3.5, .5, 'E5')), q((0, 1, 'B4'), (1, .5, 'C#5'), (1.5, 1.2, 'B4'), (3, .5, 'G#4'), (3.5, .5, 'B4')),
           q((0, .5, 'C#5'), (.5, .5, 'C#5'), (1, .5, 'A4'), (1.5, 1.2, 'C#5'), (3, .5, 'E5'), (3.5, .5, 'C#5')), q((0, 1, 'D5'), (1, .5, 'C#5'), (1.5, 1.4, 'B4'), (3, .5, 'C#5'), (3.5, .5, 'D5')),
           q((0, .5, 'E5'), (.5, .5, 'E5'), (1, .5, 'C#5'), (1.5, 1.2, 'E5'), (3, .5, 'F#5'), (3.5, .5, 'A5')), q((0, 1, 'G#5'), (1, .5, 'F#5'), (1.5, 1.2, 'E5'), (3, .5, 'B4'), (3.5, .5, 'E5')),
           q((0, .5, 'F#5'), (.5, .5, 'F#5'), (1, .5, 'E5'), (1.5, 1.2, 'C#5'), (3, .5, 'A4'), (3.5, .5, 'C#5')), q((0, 1, 'D5'), (1, 1, 'C#5'), (2, 1, 'B4'), (3, 1, 'C#5'))]
    notas = [(8 + c * 4 + t, d, k) for c in range(16) for t, d, k in mel[c % 8]] + [(8 + 64 + i, .9, m(k)) for i, k in enumerate(('E5', 'E5', 'F#5', 'F#5', 'G#5', 'G#5', 'B5', 'B5'))] + [(80, 3, m('A5'))]
    y = np.zeros((N, 2)); bat = np.zeros((N, 2)); K, C, H, X = bombo(48), palma(), plato(.035), crash()
    pads = np.zeros((N, 2)); bajo = np.zeros((N, 2))
    for c in range(COMP):
        _, v, b = ch[c % 4] if c < 16 else ch[(c - 16) * 2 + 1 if c == 16 else 1]; t0 = ENT + c * 4 * B
        for j, k in enumerate(v): x = oscila(hz(k + 12), 4 * B, 7, .011, 7500, c * 7 + j); mete(pads, x * adsr(len(x), .01, .3, .8, .05), t0, .2)
        for e in range(8): x = oscila(hz(b + 12), B * .46, 3, .006, 900, e); s = est(np.sin(2 * np.pi * hz(b + (12 if b < 30 else 0)) * tt(B * .46))); mete(bajo, (x * .5 + s * .8) * adsr(len(x), .004, .12, .7, .03), t0 + e * B / 2, .6)
        for e in range(4):
            mete(bat, K, t0 + e * B, .95); mete(bat, H, t0 + (e + .5) * B, .5)
            if e % 2: mete(bat, C, t0 + e * B - .012, .75)
            for z in (.25, .75): mete(bat, H, t0 + (e + z) * B, .17)
        for z in (.75, 1.5, 2.75, 3.25, 3.5): mete(bat, S.palmada(), t0 + z * B, .3)      # palmas a contratiempo
        if c % 8 == 0 or c == 16: mete(bat, X, t0, .4)
    for i in range(32): mete(bat, pbanda(S.ruido(.12), 300, 7000) * np.exp(-tt(.12) / .035)[:, None], i * B / 4 if i < 32 else 0, .06 + .5 * (i / 32) ** 2)   # redoble de entrada
    mete(y, S.soplido(ENT, 220, 9000, .985, .7), 0, .55); [mete(bat, S.voces(B * .8, 120, (230, 480), ((620, 1), (1900, .5), (2700, .2)), (B * .5, B * .8), 0, 0), (2 + i * 2 / 1) * B, .02) for i in range(3)]
    mete(bat, K, FIN, 1.1); mete(bat, X, FIN, .6); mete(bat, C, FIN, .8)
    for j, k in enumerate((45, 57, 61, 64, 69, 73, 76)): x = oscila(hz(k), 2.4, 7, .01, 6500, j); mete(pads, x * np.exp(-tt(2.4) / .8)[:, None], FIN, .22)
    J = [(notas, 61, 'ms', 0, 1), (notas, 56, 'ms', 4, 2), (notas, 61, 'fl', -5, 3), ([(t, d, k - 12) for t, d, k in notas], 57, 'ms', 0, 4), ([(t, d, k) for t, d, k in notas], 52, 'ms', 6, 5), ([(t, d, k) for t, d, k in notas], 52, 'fl', -6, 6)]
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(lambda a: toca([(t, d * .92, k, 108) for t, d, k in a[0]], a[1], 128, SEG, a[2], azar=.01, desafina=a[3], semilla=a[4]), J))
    metal = R[0] * .9 + R[1] * .6 + R[2] * .7 + R[3] * .8; coro = R[4] + R[5]
    gente = np.zeros((N + n(2), 2))                                # la grada tararea el estribillo
    for t, d, k in notas:
        for o, g in ((-12, 1), (0, .5), (-24, .5)): f = hz(k + o); mete(gente, S.voces(d * B, 14, (f * .975, f * 1.025), ((560, 1), (980, .6), (2500, .22)), (d * B * .8, d * B * 1.05), 0, 0), max(0, t * B - .03), g)
    lead = np.zeros((N, 2))
    for t, d, k in notas: x = oscila(hz(k), d * B, 5, .007, 5200, int(t * 4)); mete(lead, x * adsr(len(x), .006, .15, .6, .04), t * B, .22)
    nz = lambda x: x / (np.sqrt((x ** 2).mean()) + 1e-9)
    g = bombeo(N, B, ENT)
    y += (nz(pads) * .085 + nz(bajo) * .1) * g + nz(bat) * .15 + sala(nz(metal) * .075 + nz(lead) * .04, 1.1, .22) + sala(nz(gente[:N]) * .06 + nz(coro) * .03, 1.8, .35, 8)
    return np.tanh(pb(y, 30) * 1.5)

def dep():
    B = 60 / 126; ENT = 8 * B; COMP = 9; SEG = ENT + 8 * 4 * B + .95; N = n(SEG); S.rng = np.random.default_rng(12); s16 = B / 4
    raiz = [41, 37, 39, 36]; ac = [[65, 68, 72], [61, 65, 68], [63, 67, 70], [60, 64, 67, 70]]
    fr = [[(0, 'F5', 2), (3, 'C5', 2), (6, 'Db5', 1.5), (8, 'C5', 1.5), (10, 'Ab4', 1.5), (12, 'Bb4', 1.5), (14, 'C5', 1.5)], [(0, 'F5', 2), (3, 'Ab5', 2), (6, 'G5', 1.5), (8, 'F5', 3), (12, 'Db5', 1.5), (14, 'Eb5', 1.5)],
          [(0, 'G5', 2), (3, 'Eb5', 2), (6, 'F5', 1.5), (8, 'Eb5', 1.5), (10, 'Bb4', 1.5), (12, 'C5', 1.5), (14, 'Db5', 1.5)], [(0, 'C5', 3), (4, 'E5', 1.5), (6, 'G5', 1.5), (8, 'Bb5', 2), (10, 'G5', 1.5), (12, 'E5', 1.5), (14, 'C5', 1.5)]]
    lead, plk, bajo, bat = (np.zeros((N, 2)) for _ in range(4)); K, C, H, X = bombo(46, .36), palma(), plato(.03), crash()
    def toque(k, d):                                               # metal sintético: sierra + cuadrada con el filtro que se abre
        f = hz(k); x = oscila(f, d, 5, .008, 20000, k) + est(signal.square(2 * np.pi * f * tt(d), .32)) * .5
        return (pa(x, 1700) + pa(pb(x, 1500), 6000) * np.exp(-tt(d) / .07)[:, None] * 1.3) * adsr(len(x), .004, .09, .55, .03)
    for c in range(COMP):
        t0 = ENT + c * 4 * B
        for p, k, d in fr[c % 4]:
            mete(lead, toque(m(k), d * s16), t0 + p * s16, .5)
            if c >= 4: mete(lead, toque(m(k) - 12, d * s16), t0 + p * s16, .35)
        for e in range(4):
            mete(bat, K, t0 + e * B, 1)
            if e % 2: mete(bat, C, t0 + e * B - .01, .6)
            for z, g in ((.25, .16), (.5, .5), (.75, .2)): mete(bat, H, t0 + (e + z + (.03 if z != .5 else 0)) * B, g)
            for z, o in ((.5, 0), (.75, 12)): f = hz(raiz[c % 4] + o - 12); d = B * (.23 if z == .75 else .24); x = pa(est(signal.sawtooth(2 * np.pi * f * 2 * tt(d))) * .5 + oscila(f * 2, d, 3, .01, 1600, e) * .5, 1500) + est(np.sin(2 * np.pi * f * tt(d))) * .9; mete(bajo, x * adsr(len(x), .003, .1, .8, .02), t0 + (e + z) * B, .8)
        for k in ac[c % 4]:
            for z in (1.5, 3.5): x = oscila(hz(k), B * .4, 5, .01, 4200, k); mete(plk, x * adsr(len(x), .003, .08, .3, .05), t0 + z * B, .22)
        if c % 4 == 0: mete(bat, X, t0, .5)
    for c in range(2):
        for p, k, d in fr[c * 3]: x = oscila(hz(m(k)), .16, 3, .006, 2600, p) + est(np.sin(2 * np.pi * hz(m(k) + 12) * tt(.16))) * .5; mete(plk, sala(x * np.exp(-tt(.16) / .05)[:, None], .4, .2), c * 4 * B + p * s16, .42 + .3 * c)
    for i in range(44):                                            # redoble que se acelera y un hueco antes de la caída
        t = ENT * (1 - (1 - i / 44) ** 1.7) * .96; mete(bat, pbanda(S.ruido(.1), 250, 6500) * np.exp(-tt(.1) / .03)[:, None], t, .05 + .5 * (i / 44) ** 2)
    sub = np.zeros((N, 2)); mete(sub, S.soplido(ENT * .97, 200, 9500, .985, .7), 0, .8)
    t = tt(ENT * .96); mete(sub, est(pa(signal.sawtooth(2 * np.pi * np.cumsum(87.3 * 2 ** (2 * (t / ENT) ** 2)) / SR), 2500)) * ((t / ENT) ** 2)[:, None], 0, .35)
    mete(sub, S.bajon(), ENT, .5); g = bombeo(N, B, ENT, .75)
    y = (bajo * .42 + plk * .8 + sala(lead * .55, .9, .18)) * g + bat * .52 + sub * .6 + plk * .35 * (np.arange(N) < n(ENT))[:, None]
    return np.tanh(pb(y, 30) * 1.35)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('que', nargs='+'); ap.add_argument('--crudo', default='~/raw'); a = ap.parse_args()
    for q in a.que:
        x = globals()[q](); x = S.nivela(x, -14); os.makedirs(os.path.expanduser(a.crudo), exist_ok=True)
        sf.write(os.path.join(os.path.expanduser(a.crudo), q + '_nota.wav'), x.astype(np.float32), SR); print(q, len(x) / SR, 's', round(S.lufs(x), 1), 'LUFS')
