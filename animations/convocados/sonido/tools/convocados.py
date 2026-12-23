#!/usr/bin/env python3
"""Sonido de «Convocados», el tráiler de Lerelio: música original, efectos y voces, con los segundos de ../tiempos.json.

  python convocados.py --salida /tmp/conv [--solo mati,arena]     # mezcla para escuchar (mp3 y wav), pistas por grupos y tabla de niveles
  python convocados.py --salida /tmp/conv --sueltas DIR              # pistas secas para mezclarlo en otro sitio (5.1): una por fuente, música por partes, sitios y segundos
  python convocados.py --salida /tmp/conv --fuentes                 # además, ../assets/*.mp3 y ../assets/guion.json para el motor de sonido

Si una escena cambia de tiempos, se tocan sus segundos en tiempos.json y se vuelve a lanzar: cada escena lleva su trozo de música y el resto sale de la caché.
Necesita numpy, scipy, soundfile, mido, ffmpeg y, de apt: fluidsynth musescore-general-soundfont fluid-soundfont-gm.
Tomas grabadas (ElevenLabs), fuera del repo: /mnt/project-files/lerelio-trailer/sonido-convocados/tomas y las de las otras escenas.
"""
import argparse, json, os, subprocess, sys
sys.dont_write_bytecode = True
AQUI = os.path.dirname(os.path.abspath(__file__)); CASA = os.path.dirname(AQUI); REPO = os.path.abspath(os.path.join(CASA, '../../..'))
ap = argparse.ArgumentParser(); ap.add_argument('--salida', default='/tmp/conv'); ap.add_argument('--fuentes', action='store_true'); ap.add_argument('--sueltas', help='carpeta para las pistas sin mezclar: una por fuente, la música por partes, y sitios.json'); ap.add_argument('--solo'); ap.add_argument('--proyecto', default='/mnt/project-files'); A = ap.parse_args()
sys.path[:0] = [AQUI, os.path.join(REPO, 'animations/selecciones/tools')]; sys.argv = [sys.argv[0], '--pistas', os.path.join(A.salida, 'cache'), '--tomas', os.path.join(A.proyecto, 'selecciones')]; os.makedirs(os.path.join(A.salida, 'cache'), exist_ok=True)
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
import sagrada_sonido as B, sonido as S, ana_musica as O
B.CARPETAS[:0] = [os.path.join(A.proyecto, 'lerelio-trailer/sonido-convocados/tomas')]; B.CARPETAS += [os.path.join(A.proyecto, 'selecciones/ana/galletas/tomas'), os.path.join(A.proyecto, 'lerelio-trailer/sonido/tomas')]
import partitura as P, efectos as X
from sonido import SR, n, est, mono, db, momento, pbanda
T = json.load(open(os.path.join(CASA, 'tiempos.json'))); DUR = T['dur'] + T['cola']; N = n(DUR)      # la cola: el último golpe, en negro; t = np.arange(N) / SR

def mete(y, x, en, g=1.):
    x = est(x); i = n(en)
    if i < 0: x = x[-i:]; i = 0
    k = min(len(x), len(y) - i)
    if k > 0: y[i:i + k] += x[:k] * g
def leer(f, sr=48000): x, h = sf.read(os.path.join(A.proyecto, 'lerelio-trailer/sonido/fuentes', f + '.wav'), always_2d=True); from scipy.signal import resample_poly; return est(resample_poly(x, SR // 300, h // 300, axis=0) if x.shape[1] == 2 else resample_poly(x[:, 0], SR // 300, h // 300))
def camino(f, u):
    """dónde está la fuente: posición y distancia en cada instante"""
    c = np.array(CAMINOS[f], float); p = np.stack([np.interp(u, c[:, 0], c[:, k]) for k in (1, 2, 3)], 1); return p, np.sqrt((p ** 2).sum(1))
def pinta(ev, buses, ecos, zona):
    x = X.TOMAS[ev['toma']] * db(ev['nivel'] + 20); g, ref, cam = X.FUENTES[ev['fuente']]
    if ev['vel'] != 1: x = X.cinta(x, ev['vel']) if x.ndim == 2 else mono(X.cinta(x, ev['vel']))
    t0 = ev['t'] - ev['golpe'] / ev['vel']; u = t0 + np.arange(len(x)) / SR
    if ev['curva']: a, b = zip(*ev['curva']); k = np.interp(u, a, b); x = x * (k if x.ndim == 1 else k[:, None])
    if cam: p, d = camino(ev['fuente'], u); v = (ref / np.maximum(ref, d)) ** .85; a = (np.clip(p[:, 0] / np.maximum(d, .1) * .85, -1, 1) + 1) * np.pi / 4; seco = x * v; y = np.stack([seco * np.cos(a), seco * np.sin(a)], 1) * 2 ** .5; e = x * np.sqrt(v)
    else: y, e = est(x), mono(x)
    mete(buses[g], y, t0); mete(ecos[zona], est(e), t0, ev['eco'])
def techo(x, tope, ms=5):
    """limitador que mira el pico de verdad, entre muestra y muestra"""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    from scipy.signal import resample_poly
    e = np.abs(resample_poly(x, 4, 1, axis=0)).max(1)[:len(x) * 4].reshape(-1, 4).max(1); w = n(ms / 1000) * 2 + 1; g = np.minimum(1, db(tope) / (np.maximum(e, np.roll(e, -1)) + 1e-9)); return x * uniform_filter1d(minimum_filter1d(g, w), w)[:, None]
CAMINOS = {}; ZONAS = [[a, X.ESTA[k]] for k, a in T['escenas'].items()]; silencios = lambda: [[T['escenas'][k] + a, T['escenas'][q] + b, k, q] for k, a, q, b in X.silencios(T)]
# canciones que ha puesto Joan: nunca van al repo. Suenan en lugar de la pieza que se dice; si el archivo no está en media/convocados/, suena la pieza. `golpe`: dónde empieza el archivo, en tiempos.json; `a`: cuándo calla, contando su cola
FUERA = {'alvaro_rave': dict(toma='cancion-alvaro-corta', archivo='lerelio-trailer/convocados/alvaro-baile/cancion-alvaro-corta.wav', golpe='cancion', nivel=-10.5)}
def cancion(k):
    f = FUERA[k]; w = os.path.join(A.proyecto, f['archivo'])
    if not os.path.exists(w): print('falta', w); return None
    from scipy.signal import resample_poly
    x, h = sf.read(w, always_2d=True); y = est(resample_poly(x, SR // 300, h // 300, axis=0)); return dict(f, x=y, vol=f['nivel'] - momento(y), dura=len(y) / SR)
def zona_en(s): return [z for a, z in ZONAS if a <= s + .06][-1]

def main():
    FD = {k: leer(f) for k, f in dict(paso_golpe='paso-golpe', rugido='rugido', agua='agua-2', pueblo='pueblo-cama', farolillos='farolillos', zambullida='zambullida', cubos='cubos-cama', salida='salida-agua', garra1='garra-1', aletazo='aletazo-1', **{f'ala{i}': f'aletazo-{i}' for i in range(1, 5)}, **{f'gota{i}': f'gota-{i}' for i in range(1, 5)}).items()}; FD['rugido2'] = B.toma('rugido2'); P.DRAGON['musica'] = leer('musica'); [FD.__setitem__('cascada-' + k, sf.read(os.path.join(A.proyecto, 'lerelio-trailer/sonido/pistas', k + '.flac'), always_2d=True)[0] * 2) for k in ('agua', 'presencia', 'estallido', 'alas', 'rugido', 'paso')]; solo = A.solo.split(',') if A.solo else list(P.TROZOS)
    with ThreadPoolExecutor(4) as ex: mus = {k: P.toca(k, T, ex) for k in solo}
    X.monta(T, FD); cam, de_quien = X.coloca(T); CAMINOS.update(cam)
    for e in X.EVENTOS: k = T['escenas'][e['e']]; e['t'] += k; e['curva'] = e['curva'] and [[round(k + a, 3), round(float(v), 3)] for a, v in e['curva']]
    G = {g: np.zeros((N, 2)) for g in ('ambiente', 'efectos', 'criatura', 'voz', 'tinta')}; ecos = {z: np.zeros((N, 2)) for z in X.ZONAS}
    for ev in X.EVENTOS: pinta(ev, G, ecos, zona_en(ev['t']))
    eco = np.zeros((N, 2))
    for i, (z, (dura, pre, br)) in enumerate(X.ZONAS.items()):
        if np.abs(ecos[z]).max() > 0: S.rng = np.random.default_rng(100 + i); eco += (S.reverb(ecos[z], dura, 1., 180, 1800 + 7000 * br, pre)[:N] - ecos[z]) * .5
    calla, t = np.ones(N), np.arange(N) / SR
    for a, b, *_ in silencios(): calla *= np.interp(t, [a - .12, a, b - .003, b - .001], [1, 0, 0, 1])
    m_ = np.zeros((N, 2))
    for q in mus.values(): L = q['a'] - q['de']; x = q['x'][:n(L)] * np.interp(np.arange(n(L)) / SR, [0, L - q['sale'], L], [1, 1, 0])[:len(q['x']), None]; mete(m_, x, T['escenas'][q['e']] + q['de'])
    # la mezcla de escuchar lleva la canción, si está: por eso no sale de los archivos del proyecto
    for k in FUERA:
        c = cancion(k) if k in mus else None
        if c: q = mus[k]; L = q['a'] - q['de']; x = q['x'][:n(L)] * np.interp(np.arange(n(L)) / SR, [0, L - q['sale'], L], [1, 1, 0])[:len(q['x']), None]; a = T['escenas'][q['e']]; mete(m_, -x, a + q['de']); mete(m_, c['x'] * db(c['vol']), a + T['golpes'][q['e']][c['golpe']]); print('canción', k, 'a', round(c['vol'], 2), 'dB')
    f = G['efectos'] + G['criatura']; m2, resto = B.aparta(m_, f, G['voz']); d = resto - f; amb = G['ambiente']; mz = (m2 + amb + resto + eco + G['voz']); mz = mz * calla[:, None] + G['tinta']; fin = np.interp(t, [0, .02, DUR - .012, DUR - .004], [0, 1, 1, 0])[:, None]; mz = mz * fin; mz = np.tanh(mz * .9) / .9
    mz = techo(mz * db(min(3, -14 - S.lufs(mz))), -1.5); os.makedirs(os.path.join(A.salida, 'pistas'), exist_ok=True); w = os.path.join(A.salida, 'convocados.wav'); sf.write(w, mz, SR, subtype='PCM_16')
    for k, x in dict(musica=m2, eco=eco, **G).items(): sf.write(os.path.join(A.salida, 'pistas', k + '.flac'), np.clip(x * (1 if k == 'tinta' else calla[:, None]) * fin * .5, -1, 1), SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', '256k', '-metadata', 'title=Convocados', os.path.join(A.salida, 'convocados.mp3')], check=True); print('mezcla', round(len(mz) / SR, 3), 's ·', round(S.lufs(mz), 1), 'LUFS · pico', round(O.pico_real(mz), 2))
    q = lambda x, a, b: 20 * np.log10(np.sqrt((x[n(a):n(b)] ** 2).mean()) + 1e-6); print('  seg   musica  ambien  efecto  criatu     voz     eco  mezcla')
    for a in np.arange(0, DUR - 1, 1.): print('%5.0f ' % a + ' '.join('%7.1f' % q(x, a, a + 1) for x in (m2, amb, G['efectos'], G['criatura'], G['voz'], eco, mz)))
    if A.fuentes: exporta(mus, de_quien)
    if A.sueltas: sueltas(mus, m_, m2, f, resto, eco)

def sueltas(mus, m_, m2, f, resto, eco):
    """todo sin mezclar, para quien tenga más altavoces: cada fuente seca en su pista, la música por partes y el eco común aparte. Se vuelve a sumar aquí para comprobar que no falta nada"""
    D, BAJA = A.sueltas, -12.; [os.makedirs(os.path.join(D, k), exist_ok=True) for k in ('musica', 'fuentes', 'eco')]; R = lambda v: round(float(v), 3); fuentes, musica = {}, []
    def graba(k, x): x = x * db(BAJA); assert np.abs(x).max() < .99, (k, np.abs(x).max()); sf.write(os.path.join(D, k + '.flac'), x, SR, subtype='PCM_24'); return sf.read(os.path.join(D, k + '.flac'))[0] * db(-BAJA)
    suma_m, buses = np.zeros((N, 2)), {g: np.zeros((N, 2)) for g in ('ambiente', 'efectos', 'criatura', 'voz', 'tinta')}
    for k, q in mus.items():
        a = T['escenas'][q['e']] + q['de']; x = q['x'];
        if 'a' in q: L = q['a'] - q['de']; x = x[:n(L)] * np.interp(np.arange(n(L)) / SR, [0, L - q['sale'], L], [1, 1, 0])[:len(x), None]
        y = graba('musica/' + k, x); mete(suma_m, y, a); musica.append(dict(archivo=f'musica/{k}.flac', t=R(a), dura=R(len(x) / SR)))
    for k, (g, ref, _) in X.FUENTES.items():
        cam = CAMINOS.get(k); L = [e for e in X.EVENTOS if e['fuente'] == k]
        if not L: continue
        toques = []; x = np.zeros((N, 2)) if not cam else np.zeros(N)
        for e in L:
            q = X.TOMAS[e['toma']] * db(e['nivel'] + 20); q = q if e['vel'] == 1 else (X.cinta(q, e['vel']) if q.ndim == 2 else mono(X.cinta(q, e['vel']))); t0 = e['t'] - e['golpe'] / e['vel']; u = t0 + np.arange(len(q)) / SR
            if e['curva']: a, b = zip(*e['curva']); w = np.interp(u, a, b); q = q * (w if q.ndim == 1 else w[:, None])
            i = n(t0); q = q[max(0, -i):]; i = max(0, i); q = q[:N - i]; x[i:i + len(q)] += q if q.ndim == x.ndim else est(q); toques.append(dict(t=R(e['t']), empieza=R(max(0, t0)), acaba=R(min(DUR, i / SR + len(q) / SR)), toma=e['toma'], eco=e['eco'], zona=zona_en(e['t'])))
        a, b = min(q['empieza'] for q in toques), max(q['acaba'] for q in toques); i = n(a); y = graba('fuentes/' + k, x[i:n(b)]); d = dict(archivo=f'fuentes/{k}.flac', grupo=g, canales=x.ndim, t=R(i / SR), dura=R(len(y) / SR), toques=toques)
        if cam:
            d.update(ref_m=ref, camino=cam); u = i / SR + np.arange(len(y)) / SR; p, r = camino(k, u); v = y * (ref / np.maximum(ref, r)) ** .85; h = (np.clip(p[:, 0] / np.maximum(r, .1) * .85, -1, 1) + 1) * np.pi / 4; y = np.stack([v * np.cos(h), v * np.sin(h)], 1) * 2 ** .5
        buses[g][i:i + len(y)] += est(y); fuentes[k] = d
    e_ = graba('eco/eco-comun', eco); paso = n(.01); dB = lambda a, b: [round(float(v), 2) for v in 20 * np.log10(np.clip((np.abs(a).sum(1)[::paso] + 1e-7) / (np.abs(b).sum(1)[::paso] + 1e-7), 1e-3, 1))]
    json.dump(dict(dur=DUR, frecuencia=SR, los_archivos_van_a_db=BAJA, escenas=T['escenas'], tiempos=T, silencios=[q[:2] for q in silencios()], zonas=ZONAS, ecos={k: dict(dura=a, primero=b, brillo=q) for k, (a, b, q) in X.ZONAS.items()}, musica=musica, fuentes=fuentes, apartarse=dict(cada_s=.01, musica_db=dB(m2, m_), efectos_y_criatura_db=dB(resto, f))), open(os.path.join(D, 'sitios.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    f2 = buses['efectos'] + buses['criatura']; m3, r3 = B.aparta(suma_m, f2, buses['voz']); s = m3 + r3 + buses['ambiente'] + e_ + buses['voz']; s0 = m2 + resto + eco + (buses['ambiente'] + buses['voz']); print('sueltas', len(fuentes), 'fuentes ·', len(musica), 'músicas · lo que se pierde al volver a sumarlas', round(20 * np.log10(np.sqrt(((m3 + r3 - m2 - resto) ** 2).mean()) / np.sqrt((s0 ** 2).mean()) + 1e-9), 1), 'dB')

def exporta(mus, de_quien):
    """las tomas secas, en mono si tienen sitio, y el guion con lo que hay que tocar. Cada cosa dice de qué escena es (`e`), para moverla con ella"""
    D = os.path.join(CASA, 'assets'); os.makedirs(D, exist_ok=True); [os.remove(os.path.join(D, f)) for f in os.listdir(D) if f.endswith('.mp3')]
    def graba(k, x, kb): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(1 if x.ndim == 1 else 2), '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', kb, os.path.join(D, k + '.mp3')], input=x.astype(np.float32).tobytes(), check=True)
    def una(k): x = X.TOMAS[k]; g = min(1, .89 / np.abs(x).max()); graba(k, x * g, '96k' if x.ndim == 1 else '128k'); return k, round(-20 + 20 * float(np.log10(g)), 2)
    def pieza(k): q = mus[k]; g = min(1, .89 / np.abs(q['x']).max()); graba('musica-' + k, q['x'] * g, '192k'); return dict(e=q['e'], t=round(T['escenas'][q['e']] + q['de'], 3), toma='musica-' + k, vol=round(-20 * float(np.log10(g)), 2), dura=round(q['a'] - q['de'], 3), sale=q['sale'])
    with ThreadPoolExecutor(4) as ex: niv = dict(ex.map(una, X.TOMAS)); musica = [dict(q, **({'si_falta': FUERA[k]['toma']} if k in FUERA else {})) for k, q in zip(mus, ex.map(pieza, mus))]
    for k in FUERA: c = cancion(k); e = mus[k]['e']; assert c, 'sin la canción no se sabe a qué volumen va'; musica.append(dict(e=e, t=round(T['escenas'][e] + T['golpes'][e][c['golpe']], 3), toma=c['toma'], vol=round(c['vol'], 2), dura=round(c['dura'], 3), sale=.05, fuera=True))
    limpia = lambda e: {k: v for k, v in dict(e=e['e'], t=round(e['t'], 3), fuente=e['fuente'], toma=e['toma'], vol=round(e['nivel'] - niv[e['toma']], 2), golpe=round(e['golpe'], 3), vel=round(e['vel'], 4), curva=e['curva'], eco=e['eco']).items() if v is not None and not (k == 'golpe' and v == 0) and not (k == 'vel' and v == 1)}
    json.dump(dict(dur=DUR, tiempos=T, silencios=silencios(), zonas=ZONAS, ecos={k: dict(dura=a, primero=b, brillo=c) for k, (a, b, c) in X.ZONAS.items()}, fuentes={k: dict(e=de_quien[k], grupo=g, ref=r, camino=CAMINOS.get(k)) for k, (g, r, _) in X.FUENTES.items() if k in de_quien},
                   toques=[limpia(e) for e in X.EVENTOS], segundos={k: round(len(x) / SR, 2) for k, x in X.TOMAS.items()}, musica=musica), open(os.path.join(D, 'guion.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('fuentes', len(niv), '· música', len(musica), '·', sum(os.path.getsize(os.path.join(D, f)) for f in os.listdir(D)) // 1024, 'KB')
if __name__ == '__main__': main()
