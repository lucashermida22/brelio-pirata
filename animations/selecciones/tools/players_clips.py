"""Clips de los jugadores: los de Rocketbox recortados en bucle y los hechos a mano (himno, brazos, copa, saltos, chut, estirada)."""
import numpy as np
from players_rig import *

UP = np.array([0., 1, 0])
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def keys(t, *K):                      # K = (instante, valor…): curva suave y monótona (Hermite cúbica), valores escalares o vectores
    X = np.array([k[0] for k in K], float); Y = np.array([np.atleast_1d(k[1]) for k in K], float); d = (Y[1:] - Y[:-1]) / (X[1:] - X[:-1])[:, None]; m = np.zeros_like(Y); m[1:-1] = np.where(d[:-1] * d[1:] > 0, 2 * d[:-1] * d[1:] / np.where(d[:-1] + d[1:] == 0, 1, d[:-1] + d[1:]), 0)
    t = np.clip(t, X[0], X[-1]); i = np.clip(np.searchsorted(X, t, 'right') - 1, 0, len(X) - 2); h = (X[i + 1] - X[i])[:, None]; u = ((t - X[i]) / (X[i + 1] - X[i]))[:, None]; a, b = u * u, u * u * u
    r = (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + u) * h * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m[i + 1]; return r[:, 0] if np.ndim(K[0][1]) == 0 else r
def st(t, a, b): k = np.clip((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)

class Pose:                           # clip editable: rotaciones locales + raíz, con giros en el mundo e IK
    def __init__(s, rig, R, T): s.g, s.R, s.T = rig, R.copy(), T.copy(); s.F = len(R); s.up()
    def up(s): s.W = s.g.fk(s.R, s.T)
    def p(s, b): return s.W[:, IX[b], :3, 3].copy()
    def r(s, b): return s.W[:, IX[b], :3, :3].copy()
    def setr(s, b, M): i = IX[b]; p = s.g.par[i]; s.R[:, i] = M if p < 0 else np.swapaxes(s.W[:, p, :3, :3], 1, 2) @ M; s.up()
    def turn(s, b, ax, a): s.setr(b, rot(ax, np.broadcast_to(np.asarray(a, float), (s.F,))) @ s.r(b))      # giro extra en ejes del mundo
    def limb(s, a, b, c, target, pole, k=1.):   # IK de dos huesos: a-b-c lleva c a target, la articulación b apunta a pole
        A, Bp, Cp = s.p(a), s.p(b), s.p(c); target = Cp + (target - Cp) * np.asarray(k, float).reshape(-1, 1); la, lb = np.linalg.norm(Bp - A, axis=1), np.linalg.norm(Cp - Bp, axis=1); d = target - A; L = np.clip(np.linalg.norm(d, axis=1), abs(la - lb) + 1e-3, (la + lb) * .9985); u = nrm(d)
        x = (la * la - lb * lb + L * L) / (2 * L); h = np.sqrt(np.maximum(la * la - x * x, 0)); q = np.broadcast_to(pole, A.shape); w = nrm(q - (q * u).sum(1, keepdims=True) * u); el = A + u * x[:, None] + w * h[:, None]
        s.setr(a, between(Bp - A, el - A) @ s.r(a)); s.setr(b, between(s.p(c) - s.p(b), A + u * L[:, None] - el) @ s.r(b))
    def hand(s, S, d, palm, k=1.):    # orienta la mano: d = hacia los dedos, palm = hacia donde mira la palma
        P = s.g.bind; h, f, i, m = (P[IX[f'{S} {n}'], :3, 3] for n in ('Hand', 'Finger2', 'Finger1', 'Finger4')); a = nrm(f - h); n = np.cross(a, i - m) * (1 if S == 'L' else -1); n = nrm(n - a * (n @ a)); B0 = np.stack([a, n, np.cross(a, n)], 1)
        d = nrm(np.broadcast_to(np.asarray(d, float), (s.F, 3))); q = np.broadcast_to(np.asarray(palm, float), (s.F, 3)); q = nrm(q - d * (d * q).sum(1, keepdims=True)); B1 = np.stack([d, q, np.cross(d, q)], 2); M = B1 @ B0.T @ P[IX[f'{S} Hand'], :3, :3]; s.setr(f'{S} Hand', mixR(s.r(f'{S} Hand'), M, np.broadcast_to(np.asarray(k, float), (s.F,))))
    def curl(s, S, c, thumb=None, k=1.):   # dobla los dedos: c radianes por falange desde la mano abierta
        i = IX[f'{S} Hand']; sg = 1
        for f in range(5):
            for j, nme in enumerate((f'{S} Finger{f}', f'{S} Finger{f}1')):
                b = IX[nme]; L = (np.linalg.inv(s.g.bind[s.g.par[b]]) @ s.g.bind[b])[:3, :3]; ang = (thumb if thumb is not None and f == 0 else c * (1 if f else .4)) * (1.0 if j == 0 else 1.25); M = L @ rot(CURL[S], ang); s.R[:, b] = mixR(s.R[:, b], np.broadcast_to(M, (s.F, 3, 3)), np.broadcast_to(np.asarray(k, float), (s.F,)))
        s.up()
    def feet(s, y=True):              # plantas al suelo según la altura del clip original
        pass
CURL = {'L': [0, 0, 1], 'R': [0, 0, 1]}

def find_curl(rig):                   # eje local de las falanges que cierra la mano hacia la palma
    for S in 'LR':
        P = rig.bind; h, f, i, m = (P[IX[f'{S} {n}'], :3, 3] for n in ('Hand', 'Finger2', 'Finger1', 'Finger4')); a = nrm(f - h); n = np.cross(a, i - m) * (1 if S == 'L' else -1); ax = np.cross(a, nrm(n)); CURL[S] = P[IX[f'{S} Finger2'], :3, :3].T @ ax

def build(rig, ex, mesh):
    find_curl(rig); clips, info, marks = {}, {}, {}
    def put(n, R, T, fps=30, lp=True, **k): clips[n] = dict(fps=fps, loop=lp, world=rig.fk(R, T)); info[n] = dict(dur=round(len(R) / fps, 4), loop=lp, **k)
    raw = lambda n: rig.clip(f'{ex}/{n}.npz')
    def seg(name, src, a, n, x, fps):
        R, T = raw(src); R, T = loop(R, T, a, n, x) if x else (R[:-1], T[:-1]); m = round(len(R) * fps / 30); R, T = resample(R, T, m); put(name, R, T, fps); return R, T
    seg('idle', 'm_idle_neutral_01', 0, 0, 0, 15); seg('idle2', 'm_idle_look_around_03', 0, 0, 0, 15); seg('idle3', 'm_idle_breathe_02', 0, 0, 0, 15)
    for n, s in (('walk', 'm_walk_neutral'), ('walk2', 'm_walk_cool_01'), ('run', 'm_run_neutral'), ('sprint', 'm_run_fast_01')):
        R, T = raw(s); d = T[-1, 2] - T[0, 2]; F = len(R) - 1; T = T[:-1].copy(); T[:, 2] -= d * np.arange(F) / F; put(n, R[:-1], T, 30, speed=round(float(d / F * 30), 3))
    seg('cheer1', 'm_wave_02', 40, 96, 12, 24); seg('cheer2', 'm_cheer_04', 36, 66, 14, 24); seg('cheer3', 'm_cheer_01', 62, 150, 14, 24); seg('cheer4', 'm_cheer_05', 20, 140, 12, 24)
    seg('clap', 'm_claphands_01', 28, 90, 12, 30); seg('dance', 'm_dancing_cool', 60, 260, 16, 24); seg('dance2', 'm_dancing_silly', 60, 280, 16, 24); seg('wave', 'm_wave_01', 26, 22, 6, 30)

    R0, T0 = raw('m_idle_breathe_01'); F0 = len(R0) - 1; tau = 2 * np.pi
    def base(n, w=0.):                # respiración en bucle de n fotogramas, con un leve balanceo
        R, T = resample(R0[:F0], T0[:F0], n); p = Pose(rig, R, T); u = np.arange(n) / n
        if w: feet = {S: (p.p(f'{S} Foot'), p.r(f'{S} Foot')) for S in 'LR'}; p.T[:, 0] += w * np.sin(tau * u); p.up(); p.turn('Spine', [0, 0, 1], w * 1.1 * np.sin(tau * u)); grips(p, feet)
        return p, u
    def grips(p, feet):               # pies clavados donde estaban
        for S in 'LR': p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', feet[S][0], np.array([.12 if S == 'L' else -.12, 0, 1.])); p.setr(f'{S} Foot', feet[S][1])

    # himno: firme, mano derecha en el corazón
    p, u = base(75, .006); s2 = p.W[:, IX['Spine2']] @ np.linalg.inv(rig.bind[IX['Spine2']]); q = lambda v: (s2 @ np.append(v, 1.))[:, :3]; dr = lambda v: (s2[:, :3, :3] @ np.asarray(v, float))
    d = dr([.93, .30, -.16]); p.turn('Head', [1, 0, 0], -.07); p.limb('R UpperArm', 'R Forearm', 'R Hand', q([-.035, 1.315, .168]), np.array([-.75, -.75, .05])); p.hand('R', d, dr([.05, .0, -1])); p.curl('R', .10, .05); p.curl('L', .35, .2); put('anthem', p.R, p.T, 15)

    # en fila con los brazos por encima de los hombros del vecino (separación .66). armsL y armsR: los de los extremos, con un solo brazo
    for nme, sides in (('arms', 'LR'), ('armsL', 'L'), ('armsR', 'R')):
        p, u = base(75, .016)
        for S, x, y, z, k in (('L', .655, 1.505, -.095, 1), ('R', -.635, 1.375, -.165, -1)):
            if S not in sides: p.curl(S, .35, .2); continue
            p.turn(f'{S} Clavicle', [0, 0, 1], .16 if S == 'L' else -.10); o = np.stack([.016 * np.sin(tau * u), .004 * np.sin(tau * u * 2), 0 * u], 1); p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', np.array([x, y, z]) + o, np.array([.1 * k, -1., -.55])); p.hand(S, [k * .86, -.30 if S == 'L' else .12, .42 if S == 'L' else .20], [k * -.25, -.8, .35] if S == 'L' else [0, -.25, 1]); p.curl(S, .28, .1)
        put(nme, p.R, p.T, 15)

    # gestos de la ficha: brazos cruzados y golpe en el escudo con el puño
    def chest(p): m = p.W[:, IX['Spine2']] @ np.linalg.inv(rig.bind[IX['Spine2']]); return lambda v: (m @ np.append(v, 1.))[:, :3], lambda v: m[:, :3, :3] @ np.asarray(v, float)
    p, u = base(75, .005); p.turn('Spine', [1, 0, 0], -.05); p.turn('Head', [1, 0, 0], -.07); p.turn('Head', [0, 1, 0], .05 * np.sin(tau * u)); q, dr = chest(p)
    p.limb('R UpperArm', 'R Forearm', 'R Hand', q([.070, 1.190, .185]), dr([-.55, -1., .10])); p.hand('R', dr([.86, .38, -.32]), dr([-.2, -.3, -1.])); p.curl('R', .25, .1)
    p.limb('L UpperArm', 'L Forearm', 'L Hand', q([-.075, 1.250, .235]), dr([.55, -1., .10])); p.hand('L', dr([-.90, .30, -.30]), dr([.1, -.35, -1.])); p.curl('L', .32, .15); put('crossed', p.R, p.T, 15)
    n = 54; p, _ = base(n); t = np.arange(n) / 30; p.turn('Spine', [1, 0, 0], -.05); p.turn('Head', [1, 0, 0], -.08); q, dr = chest(p); hit = keys(t, (0, 0), (.30, 1), (.42, .97), (.62, .30), (.80, 1), (.95, .97), (1.12, .30), (1.30, 1), (1.45, .97), (1.8, 0))[:, None]
    on = q([-.010, 1.335, .185]); off = q([-.085, 1.300, .330]); p.limb('R UpperArm', 'R Forearm', 'R Hand', off * (1 - hit) + on * hit, dr([-.8, -.7, .05])); p.hand('R', dr([.90, .22, -.30]), dr([.05, .0, -1.])); p.curl('R', 1.15, .7); p.curl('L', .9, .5); put('badge', p.R, p.T, 30)

    # la copa: de la cintura al cielo en 1.2 s y a sacudirla. El asidero es el punto medio de las manos
    def cup(n, fps, yf, zf, bend, lean, hx, tilt):
        p, _ = base(n); t = np.arange(n) / fps; feet = {}
        for S, k in (('L', 1), ('R', -1)): f = p.p(f'{S} Foot'); f[:, 0] += k * .05; feet[S] = (f, p.r(f'{S} Foot'))
        p.T[:, 1] -= bend(t); p.T[:, 2] -= lean(t) * .10; p.up()
        for b, k in (('Spine', .45), ('Spine1', .35), ('Spine2', .3)): p.turn(b, [1, 0, 0], lean(t) * k)
        p.turn('Head', [1, 0, 0], tilt(t)); up = st(yf(t), 1.3, 1.9); p.turn('L Clavicle', [0, 0, 1], .42 * up); p.turn('R Clavicle', [0, 0, 1], -.42 * up); grips(p, feet)
        for S, k in (('L', 1), ('R', -1)):
            tg = np.stack([k * hx(t), yf(t), zf(t)], 1) + np.stack([.012 * np.sin(t * 9.5), 0 * t, 0 * t], 1) * up[:, None]; p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', tg, np.stack([k * (.75 + .25 * up), -1 + 1. * up, -.25 + .95 * up], 1)); w = np.stack([k * -.10 + 0 * up, .55 + .4 * up, .8 - .75 * up], 1); p.hand(S, w, np.array([-k, .0, .12])); p.curl(S, .42, .25)
        return p
    c = lambda *K: (lambda t: keys(t, *K)); grip = .122
    p = cup(66, 30, c((0, .99), (.22, .93), (.62, 1.42), (1.0, 1.97), (1.2, 2.06), (1.4, 2.02), (1.62, 2.07), (1.85, 2.02), (2.2, 2.04)), c((0, .33), (.3, .36), (.62, .37), (1.0, .17), (1.25, .10), (2.2, .10)), c((0, .02), (.26, .11), (.7, .03), (1.0, -.004), (1.2, 0), (1.4, .03), (1.62, 0), (1.85, .03), (2.2, .01)), c((0, .06), (.26, .20), (.75, 0), (1.15, -.13), (2.2, -.09)), lambda t: grip + 0 * t, c((0, .28), (.4, .22), (1.0, -.38), (2.2, -.34)))
    put('lift', p.R, p.T, 30, False); w = 1 / .8                                # lifthold: dos sacudidas por bucle de 1.6 s
    p = cup(48, 30, lambda t: 2.045 + .028 * np.cos(tau * w * t), lambda t: .10 + .012 * np.sin(tau * w * t), lambda t: .014 - .014 * np.cos(tau * w * t), lambda t: -.09 + .03 * np.sin(tau * w * t), lambda t: grip + 0 * t, lambda t: -.34 + .05 * np.sin(tau * w * t))
    put('lifthold', p.R, p.T, 30); marks['lift'] = dict(top=1.2, grip='punto medio de L Hand y R Hand', width=.216, y0=.99, y1=2.05)

    # saltos de celebración con los puños arriba: .8 s por salto
    n = 48; p, _ = base(n); t = np.arange(n) / 30; ph = (t / .8) % 1; air = np.clip((ph - .28) / .5, 0, 1); hop = 4 * air * (1 - air) * .30; crouch = keys(ph, (0, .10), (.12, .17), (.28, .0), (.78, .0), (.90, .13), (1, .10)); feet = {S: (p.p(f'{S} Foot'), p.r(f'{S} Foot')) for S in 'LR'}; k = np.where(np.arange(n) < n // 2, 1, -1); a = np.sin(np.pi * air)
    p.T[:, 1] += hop - crouch; p.up(); p.turn('Spine', [1, 0, 0], crouch * 1.5 - a * .10); p.turn('Spine1', [0, 1, 0], .16 * k * a); p.turn('Head', [1, 0, 0], -.15 - crouch)
    for S, kk in (('L', 1), ('R', -1)):
        f = feet[S][0] + np.stack([0 * t + kk * .03, hop + a * .05 * (1 + .9 * (k == kk)), -a * (.05 + .13 * (k == kk))], 1); p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', f, np.array([kk * .2, 0, 1.])); p.setr(f'{S} Foot', rot([1, 0, 0], a * .75) @ feet[S][1])
        pump = keys(ph, (0, 0.), (.12, -.10), (.38, 1.), (.7, .8), (1, 0.)); tg = p.p(f'{S} UpperArm') + np.stack([kk * (.17 + .05 * pump), .33 + .17 * pump, .16 - .10 * pump], 1); p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', tg, np.array([kk * 1., -.35, .25])); p.hand(S, np.stack([0 * t - kk * .1, 1 + 0 * t, .1 + 0 * t], 1), np.array([-kk * .55, 0, .85])); p.curl(S, 1.15, .75)
    put('jump', p.R, p.T, 30)

    # chut: llega en carrera (raíz desplazada), planta la izquierda y golpea con el empeine derecho en t = 1.0
    Rr, Tr = raw('m_run_neutral'); N = 58; t = np.arange(N) / 30; hit = 1.0; cyc = len(Rr) - 1; vz = 3.1; toeL = rig.fk(Rr[:-1], Tr[:-1]); toeL = toeL[:, IX['L Foot'], 2, 3] - Tr[:-1, 2]; f0 = int(np.argmax(toeL))   # fotograma con el pie izquierdo más adelantado
    idx = (f0 + (t - .80) * 30) % cyc; i0 = np.floor(idx).astype(int); fr = idx - i0; Rk = mixR(Rr[i0], Rr[(i0 + 1) % cyc], fr); Tk = Tr[i0 % cyc].copy(); z = keys(t, (0, -vz * .8 - .28), (.80, -.28), (1.0, .02), (1.25, .30), (1.6, .52), (1.93, .56)); Tk[:, 2] = z; Tk[:, 0] = 0
    b2, _ = base(N); mixk = st(t, .72, .95); Rm = mixR(Rk, b2.R, mixk); Tm = Tk.copy(); Tm[:, 1] = Tk[:, 1] * (1 - mixk) + (.895 - .06) * mixk + .05 * st(t, 1.35, 1.8); p = Pose(rig, Rm, Tm)
    p.turn('Pelvis', [0, 1, 0], keys(t, (.6, 0), (.86, -.55), (1.0, .10), (1.2, .55), (1.9, .12)) ); p.turn('Spine', [1, 0, 0], keys(t, (.6, 0), (.86, -.22), (1.0, .10), (1.2, .30), (1.9, .05))); p.turn('Spine1', [0, 1, 0], keys(t, (.6, 0), (.86, .65), (1.0, .05), (1.2, -.65), (1.9, -.08))); p.turn('Spine', [0, 0, 1], keys(t, (.7, 0), (.95, .20), (1.2, .14), (1.9, 0)))
    ft = {S: rig.bind[IX[f'{S} Foot']] for S in 'LR'}; own = {S: (p.p(f'{S} Foot'), p.r(f'{S} Foot')) for S in 'LR'}
    plant = np.array([.11, .102, .02]); kl = st(t, .70, .84); p.limb('L Thigh', 'L Calf', 'L Foot', own['L'][0] * (1 - kl[:, None]) + plant * kl[:, None], np.array([.15, 0, 1.])); p.setr('L Foot', mixR(own['L'][1], np.broadcast_to(ft['L'][:3, :3], (N, 3, 3)), kl))
    rf = keys(t, (.60, own['R'][0][18]), (.80, [-.20, .48, -.72]), (.92, [-.17, .24, -.30]), (1.0, [-.10, .135, .30]), (1.10, [-.02, .42, .72]), (1.22, [.07, .82, .80]), (1.45, [.0, .45, .72]), (1.70, [-.10, .102, .60]), (1.93, [-.11, .102, .62])); kr = st(t, .60, .78)[:, None]; p.limb('R Thigh', 'R Calf', 'R Foot', own['R'][0] * (1 - kr) + rf * kr, np.stack([-.25 + 0 * t, .15 + 0 * t, 1 + 0 * t], 1))
    pt = keys(t, (.6, .2), (.80, .95), (.92, 1.0), (1.0, .80), (1.12, .25), (1.25, -.45), (1.5, -.25), (1.72, 0), (1.93, 0)); p.setr('R Foot', mixR(p.r('R Foot'), rot([1, 0, 0], pt) @ ft['R'][:3, :3], st(t, .62, .80)))
    arm = st(t, .62, .84) * (1 - st(t, 1.35, 1.85) * .85)
    for S, kk, K in (('L', 1, ((.6, [.35, -.25, .10]), (.86, [.46, .10, -.02]), (1.0, [.40, .0, .22]), (1.2, [.10, -.16, .42]), (1.93, [.12, -.48, .08]))), ('R', -1, ((.6, [-.3, -.3, -.1]), (.86, [-.30, -.20, .34]), (1.0, [-.42, -.10, .05]), (1.2, [-.38, .02, -.30]), (1.93, [-.12, -.48, .05])))): p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', p.p(f'{S} UpperArm') + keys(t, *K), np.array([kk * .3, -.6, -.8]), arm)
    p.turn('Head', [1, 0, 0], keys(t, (0, 0), (.6, .18), (1.0, .32), (1.25, -.02), (1.93, -.08))); put('kick', p.R, p.T, 30, False); marks['kick'] = dict(contact=hit, ball=[-.10, .11, .47], speed=vz, from_z=round(float(z[0]), 3), end_z=.56)

    # portero: estirada a su izquierda (+X); espejo con scale:[-1,1,1] no vale (texto), así que hay dos
    for nme, k in (('keeper', 1),):
        n = 48; t = np.arange(n) / 30; p, _ = base(n); x = keys(t, (0, 0), (.25, .06), (.45, .35), (.80, 1.45), (1.05, 1.95), (1.6, 2.12)); y = keys(t, (0, .84), (.22, .66), (.42, .92), (.68, 1.12), (.95, .52), (1.10, .24), (1.6, .22)); roll = keys(t, (0, 0), (.25, -.12), (.5, -.75), (.78, -1.42), (1.05, -1.62), (1.6, -1.57)); p.T[:] = np.stack([x, y, 0 * t], 1); p.up(); p.turn('Pelvis', [0, 0, 1], roll); cr = keys(t, (0, .35), (.22, .55), (.5, .05), (1.6, .1)); p.turn('Spine', [1, 0, 0], cr)
        Q = rot([0, 0, 1], roll); loc = lambda v: (Q @ np.asarray(v, float)[..., None])[..., 0]
        for S, kk in (('L', 1), ('R', -1)):
            f = np.stack([kk * .17 - keys(t, (0, 0), (.4, 0), (.8, .10 * kk), (1.6, .05 * kk)), 0 * t - keys(t, (0, .74), (.22, .56), (.45, .82), (.75, .76 if kk > 0 else .62), (1.1, .74), (1.6, .72)), keys(t, (0, .02), (.6, -.05), (.85, -.28 if kk < 0 else -.05), (1.6, -.1))], 1); p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', p.p('Pelvis') + loc(f), loc(np.broadcast_to([kk * .3, 0, 1.], (n, 3))))
            a = keys(t, (0, [kk * .22, -.22, .30]), (.25, [kk * .2, -.2, .25]), (.55, [kk * .10 + .05, .42, .16]), (.8, [kk * .09, .53, .10]), (1.1, [kk * .09, .50, .16]), (1.6, [kk * .09, .42, .24])); p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', p.p(f'{S} UpperArm') + loc(a), loc(np.broadcast_to([kk * .7, -.3, -.4], (n, 3)))); p.hand(S, loc(np.broadcast_to([0, 1., .15], (n, 3))), loc(np.broadcast_to([0, 0, 1.], (n, 3))), st(t, .3, .6)); p.curl(S, .25, .1)
        put(nme, p.R, p.T, 30, False)
    return clips, dict(clips=info, marks=marks)
