#!/usr/bin/env python3
"""Vídeos de «supremo»: python3 supremo_video.py <grabaciones> <easter-eggs>  →  media/selecciones/supremo-{cortes,pantalla}.mp4 y assets/supremo-pantalla.jpg

grabaciones/   una carpeta por animación de la app (approved, boda, bruh…) con sus fotogramas y un l.txt para «ffmpeg -f concat»
easter-eggs/   alex.mp4, ana.mp4, sarrio.mp4, dep.mp4 y lucas.jpg, los que en el muro salen junto a las demás
Los tiempos de cada corte se leen de supremo/tiempos.js.
"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
AQ = os.path.dirname(os.path.abspath(__file__)); SEL = os.path.join(AQ, '..'); RAIZ = os.path.join(SEL, '..', '..'); MED = os.path.join(RAIZ, 'media'); OUT = os.path.join(MED, 'selecciones')
G, H = sys.argv[1:3]; TMP = tempfile.mkdtemp(prefix='supremo-'); FPS = 30
T = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"const m=await import('file://{SEL}/supremo/tiempos.js');console.log(JSON.stringify({{C:m.CORTES,cola:m.COLA}}))"]))
def ff(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)
FRANJA = {'feria': 'crop=iw:ih*.72:0:ih*.19', 'furious': 'crop=iw:ih*.76', 'ring': 'crop=iw:ih*.82', 'titanes': 'crop=iw:ih*.82'}      # quita las bandas negras de cine
VID = {'novia': ('boda/boda.mp4', None), 'sao': ('sao/clips.mp4', None), 'despedida': ('despedida/video.mp4', 'crop=iw:ih*.74')}
def fuente(n, desde, dura):
    if n in VID: return ['-ss', desde, '-t', dura, '-i', os.path.join(MED, VID[n][0])], VID[n][1]
    if n == 'lucas': return ['-loop', 1, '-t', dura, '-i', os.path.join(H, 'lucas.jpg')], None
    if n in ('alex', 'ana', 'sarrio', 'dep'): return ['-ss', desde, '-t', dura, '-i', os.path.join(H, n + '.mp4')], None
    return ['-f', 'concat', '-safe', 0, '-ss', desde, '-t', dura, '-i', os.path.join(G, n, 'l.txt')], FRANJA.get(n)
def trozo(n, desde, dura, w, h, extra=None, crf=14):
    """un trozo de una animación, ya al tamaño que hace falta"""
    f = os.path.join(TMP, f'{n}-{desde}-{w}.mp4'.replace('/', '_')); i, c = fuente(n, desde, dura); v = [c] if c else []
    v += [f'scale={w}:{h}:force_original_aspect_ratio=increase:flags=bicubic', f'crop={w}:{h}', 'setsar=1', f'fps={FPS}', 'tpad=stop_mode=clone:stop_duration=2'] + ([extra] if extra else [])
    ff(*i, '-an', '-vf', ','.join(v), '-t', dura, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf, '-pix_fmt', 'yuv420p', f); return f
def rejilla(fs, cols, w, h, dura, out, extra=''):
    lay = '|'.join(f'{(i % cols) * w}_{(i // cols) * h}' for i in range(len(fs)))
    ff(*sum((['-i', f] for f in fs), []), '-filter_complex', ''.join(f'[{i}:v]' for i in range(len(fs))) + f'xstack=inputs={len(fs)}:layout={lay}{extra}', '-t', dura, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 16, '-pix_fmt', 'yuv420p', out); return out
W, HH, COLA = 1280, 720, T['cola']; D = {c['n']: c['d'] + COLA for c in T['C']}
OTRAS = ['approved', 'boda', 'bruh', 'cine', 'feria', 'furious', 'jojo', 'ggez', 'mati', 'ring', 'perreo', 'titanes', 'smash', 'kawaii', 'three', 'cineclassic', 'tinder']
PANT = OTRAS[:10] + ['novia'] + OTRAS[10:] + ['sao', 'despedida']                                                   # 5 × 4, detrás del cristal roto
MURO = ['approved', 'boda', 'bruh', 'cine', 'alex', 'furious', 'jojo', 'ggez', 'mati', 'ring', 'perreo', 'ana', 'feria', 'dep', 'titanes', 'smash', 'kawaii', 'three', 'cineclassic', 'novia', 'tinder', 'sarrio', 'sao', 'lucas', 'despedida']      # 5 × 5
INI = {'novia': 58, 'sao': 38, 'despedida': 8, 'alex': 6, 'ana': 4, 'sarrio': 6, 'dep': 6, 'approved': 0, 'smash': 0, 'three': 2.2, 'cine': .3, 'cineclassic': .5, 'ring': .5, 'feria': 1, 'tinder': 1.5}
def seq(nombre, *p):
    """une trozos (animación, desde, dura) uno tras otro; el último se alarga con la cola"""
    p = [list(x) for x in p]; p[-1][2] = round(p[-1][2] + COLA, 3); return [trozo(n, a, d, W, HH) for n, a, d in p]
def dos(a, b, dura):
    o = os.path.join(TMP, 'dos.mp4'); x, y = trozo(*a, dura, 640, HH), trozo(*b, dura, 640, HH); return [rejilla([x, y], 2, 640, HH, dura, o)]
def muro():
    d = D['muro']; fs = [trozo(n, INI.get(n, .4), 9.9 if n not in ('approved',) else 9.9, 512, 288) for n in MURO]; g = rejilla(fs, 5, 512, 288, d, os.path.join(TMP, 'muro5.mp4')); o = os.path.join(TMP, 'muro.mp4')
    # se empieza dentro de los coches de choque (casilla central) y se va abriendo a golpes hasta que caben todas
    z = "if(lt(it,.7),5,if(lt(it,1.7),5-3.333*(1-pow(1-(it-.7),3)),if(lt(it,3.2),1.667-.03*(it-1.7),if(lt(it,4),1.622-.622*(1-pow(1-(it-3.2)/.8,3)),if(lt(it,5.4),1,1+.6*pow((it-5.4)/2.4,2))))))"; tem = "if(gt(it,5.4),sin(it*61)*14*(it-5.4)/2,0)"
    ff('-i', g, '-vf', f"zoompan=z='{z}':x='iw/2-iw/zoom/2+{tem}':y='ih/2-ih/zoom/2+{tem.replace('61', '47')}':d=1:s={W}x{HH}:fps={FPS}", '-t', d, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 14, '-pix_fmt', 'yuv420p', o); return [o]
def cuatro():
    d = D['bailan']; return [rejilla([trozo(n, a, d, 640, 360) for n, a in (('perreo', .4), ('novia', 60), ('ggez', 3), ('kawaii', .4))], 2, 640, 360, d, os.path.join(TMP, 'bailan.mp4'))]
def pantalla():
    fs = [trozo(n, INI.get(n, 0) if n in VID or n in ('three', 'tinder') else 0, 8, 320, 180) for n in PANT]; o = os.path.join(TMP, 'pant.mp4'); rejilla(fs, 5, 320, 180, 8, o, ',fps=24')
    ff('-i', o, '-c:v', 'libx264', '-preset', 'slow', '-crf', 27, '-pix_fmt', 'yuv420p', '-g', 48, '-movflags', '+faststart', os.path.join(OUT, 'supremo-pantalla.mp4')); ff('-ss', 3, '-i', o, '-frames:v', 1, '-q:v', 5, os.path.join(SEL, 'assets', 'supremo-pantalla.jpg')); return []
Q = {'cine': lambda: seq('cine', ('cine', .4, 1.6), ('cineclassic', .7, 1.6)), 'adios': lambda: seq('adios', ('despedida', 6, 3)), 'muro': muro, 'jojo': lambda: dos(('jojo', .3), ('mati', .3), D['jojo']), 'sao': lambda: seq('sao', ('sao', 42, 1.1)), 'agujero': lambda: seq('agujero', ('three', 3, 2.2)),
     'bruh': lambda: seq('bruh', ('bruh', .9, 1.3)), 'tinder': lambda: seq('tinder', ('tinder', 1.9, 2.4)), 'boda': lambda: seq('boda', ('novia', .3, 1), ('novia', 5.6, 1.8), ('novia', 15.8, 1)), 'bailan': cuatro, 'kawaii': lambda: seq('kawaii', ('kawaii', .2, 1.2))}
with ThreadPoolExecutor(3) as ex: R = {**{k: ex.submit(f) for k, f in Q.items()}, 'pantalla': ex.submit(pantalla)}; R = {k: v.result() for k, v in R.items()}
fs = [f for c in T['C'] for f in R[c['n']]]; n = len(fs)
ff(*sum((['-i', f] for f in fs), []), '-filter_complex', ''.join(f'[{i}:v]setsar=1[v{i}];' for i in range(n)) + ''.join(f'[v{i}]' for i in range(n)) + f'concat=n={n}:v=1[o]', '-map', '[o]', '-c:v', 'libx264', '-preset', 'medium', '-crf', 26, '-pix_fmt', 'yuv420p', '-g', 15, '-movflags', '+faststart', os.path.join(OUT, 'supremo-cortes.mp4'))
