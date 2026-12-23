#!/usr/bin/env python3
"""Las fuentes secas del hilo de sonido (WAV) a lo que se descarga en la web (MP3), y sus datos a assets/fuentes.json.
  python3 fuentes.py [--trailer /mnt/project-files/lerelio-trailer]
Los bucles llevan 0,15 s de más por cada lado: el MP3 añade silencio en las puntas, y así el bucle da la vuelta por dentro y no se oye el corte."""
import argparse, json, os, subprocess
import numpy as np, soundfile as sf
ap = argparse.ArgumentParser(); ap.add_argument('--trailer', default='/mnt/project-files/lerelio-trailer'); A = ap.parse_args(); D = f'{A.trailer}/sonido/fuentes'; aqui = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets')
J = json.load(open(f'{D}/fuentes.json')); M = .15; sale = {}; total = 0
def mp3(ent, nombre, kb, pre=()):
    global total; f = f'{aqui}/{nombre}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', ent, *pre, '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-map_metadata', '-1', f], check=True); total += os.path.getsize(f)
for k, v in J['fuentes'].items():
    L = []
    for x in v['variantes']:
        y, sr = sf.read(f"{D}/{x['archivo']}", always_2d=True); n = x['archivo'][:-4]; ent = '/tmp/f.wav'; q = dict(golpe=x['golpe_s'], nivel=x['nivel_db'], dura=x['dura_s'])
        if x.get('bucle'): m = int(M * sr); y = np.concatenate([y[-m:], y, y[:m]]); q['bucle'] = [M, round(M + x['dura_s'], 4)]
        if 'en_plano_s' in x: q['en'] = x['en_plano_s']
        sf.write(ent, y, sr, subtype='PCM_24'); mp3(ent, n, 192 if y.shape[1] == 2 else 128); L.append(q)
    sale[k] = dict(variantes=L, **({'distancia': v['distancia_m']} if 'distancia_m' in v else {}))
json.dump(sale, open(f'{aqui}/fuentes.json', 'w'), separators=(',', ':')); mp3(f'{A.trailer}/sonido/dragon-cascada.wav', 'mezcla-unica', 192); print(total // 1024, 'KB')
