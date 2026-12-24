#!/usr/bin/env python3
"""De plano.json y dragon.glb a assets/rutas.json: por dónde van la cámara y cada parte del dragón que suena, 30 veces por segundo, y cuándo bate cada ala.
  python3 rutas.py [--trailer /mnt/project-files/lerelio-trailer]      hay que repetirlo si cambian el plano o el clip. Usa sonido/dragon_reloj.py de esa carpeta."""
import argparse, json, os, sys
sys.dont_write_bytecode = True
ap = argparse.ArgumentParser(); ap.add_argument('--trailer', default='/mnt/project-files/lerelio-trailer'); A = ap.parse_args(); os.environ['LERELIO_TRAILER'] = A.trailer; sys.path.insert(0, f'{A.trailer}/sonido')
import numpy as np, dragon_reloj as D
from scipy.spatial.transform import Rotation as R
K = D.carga(); P = K['P']; ts = K['ts']; g, b = D.lee_glb(f'{A.trailer}/plano-01/dragon.glb'); H, _ = D.huesos(g, b, P['clip'], ts, ['cabeza', 'pecho', 'dedo1cI', 'dedo1cD', 'hombroI', 'hombroD', 'cola7'])
o = np.array(P['dragon']['pos']); q = R.from_quat(P['dragon']['quat']); en = lambda v: o + q.apply(v); cam = np.array(P['camara']['pos']); tg = np.array(P['camara']['target'])
ala = lambda s: en(H['hombro' + s] * .55 + H['dedo1c' + s] * .45)       # el empujón del aire sale de media ala, no de la punta
S = {'cabeza': en(H['cabeza']), 'cuerpo': en(H['pecho']), 'alaI': ala('I'), 'alaD': ala('D'), 'cola': en(H['cola7'])}; l = lambda v: np.round(v, 2).tolist()
J = dict(fps=P['fps'], dur=P['dur'], camara=dict(pos=l(cam), target=l(tg)), sitios={k: l(v) for k, v in S.items()}, ritmo=l(K['ritmo']), boca=l(K['boca'] / max(1, K['boca'].max())), aletazos=[[round(float(t), 3), round(float(v), 1)] for t, v in K['aletazos']], agua=dict(sombra=K['sombra'], rompe=K['rompe'], escurre=K['escurre'], centro=P['agua']['centro']), pasa=dict(cabeza=round(K['paso_cabeza'], 3), cuerpo=round(K['paso'], 3), cola=round(K['paso_cola'], 3)))
f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/rutas.json'); json.dump(J, open(f, 'w'), separators=(',', ':')); print(os.path.getsize(f) // 1024, 'KB', J['aletazos'], J['pasa'], {k: float(np.linalg.norm(v - cam, axis=1).min().round(1)) for k, v in S.items()})
