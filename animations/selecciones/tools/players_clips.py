"""Clips de los jugadores: los de Rocketbox recortados en bucle y los hechos a mano (himno, brazos, copa, saltos, chut, estirada)."""
import numpy as np
from players_rig import *

def build(rig, ex, mesh):
    clips, info = {}, {}
    def put(n, R, T, fps=30, lp=True, **k): clips[n] = dict(fps=fps, loop=lp, world=rig.fk(R, T)); info[n] = dict(dur=round(len(R) / fps, 4), loop=lp, **k)
    raw = lambda n: rig.clip(f'{ex}/{n}.npz')
    def seg(name, src, a, n, x, fps):
        R, T = raw(src); R, T = loop(R, T, a, n, x) if x else (R[:-1], T[:-1]); m = round(len(R) * fps / 30); R, T = resample(R, T, m); put(name, R, T, fps)
    seg('idle', 'm_idle_neutral_01', 0, 0, 0, 15); seg('idle2', 'm_idle_look_around_03', 0, 0, 0, 15); seg('idle3', 'm_idle_breathe_02', 0, 0, 0, 15)
    for n, s in (('walk', 'm_walk_neutral'), ('walk2', 'm_walk_cool_01'), ('run', 'm_run_neutral'), ('sprint', 'm_run_fast_01')):
        R, T = raw(s); d = T[-1, 2] - T[0, 2]; F = len(R) - 1; T = T[:-1].copy(); T[:, 2] -= d * np.arange(F) / F; put(n, R[:-1], T, 30, speed=round(float(d / F * 30), 3))
    seg('cheer1', 'm_wave_02', 40, 96, 12, 24); seg('cheer2', 'm_cheer_04', 36, 66, 14, 24); seg('cheer3', 'm_cheer_01', 62, 150, 14, 24); seg('cheer4', 'm_cheer_05', 20, 140, 12, 24)
    seg('clap', 'm_claphands_01', 28, 90, 12, 30); seg('dance', 'm_dancing_cool', 60, 260, 16, 24); seg('dance2', 'm_dancing_silly', 60, 280, 16, 24); seg('wave', 'm_wave_01', 26, 22, 6, 30)
    return clips, dict(clips=info)
