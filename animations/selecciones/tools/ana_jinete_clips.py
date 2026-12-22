"""Jaime I a caballo, paso 2: esqueleto (44 huesos) y clips del cuerpo en el espacio de la silla (origen = asiento, +Z cabeza del caballo, +X su izquierda)."""
import numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import players_rig as G
if 'LEye' not in G.KEEP: G.KEEP += ['LEye', 'REye']; G.IX.update({n: i for i, n in enumerate(G.KEEP)})
import players_clips as C
from players_rig import KEEP, IX, rot, mixR
from players_clips import keys, st, nrm
K, KP, tau = 1.08, 1.10, 2 * np.pi                       # escala del hombre y de las piernas
X_, Y_, Z_ = np.eye(3)
N = lambda a: np.asarray(a, float) / np.linalg.norm(a)

def largo(p, hip=.895):                                  # avatar → Jaime: un 8 % más alto y piernas largas
    q = np.array(p, float) * K; h = hip * K; y = q[..., 1]; q[..., 1] = np.where(y < h, y * KP, y + h * (KP - 1)); return q

def rig(X):
    d = dict(np.load(X + '/av.npz')); b = d['bind'].copy(); b[:, :3, 3] = largo(b[:, :3, 3]); np.savez(X + '/rig.npz', bones=d['bones'], parent=d['parent'], bind=b)
    r = G.Rig(X + '/rig.npz'); C.find_curl(r); return r, d

def base(r, X, n):
    e = np.load(X + '/idle.npz'); names = [str(b).replace('Bip01 ', '') for b in e['bones']]; W = G.rigid(e['world'][5]); R = np.zeros((len(KEEP), 3, 3))
    for i, k in enumerate(KEEP):
        if k in names:
            p = r.par[i]; R[i] = W[names.index(k), :3, :3] if p < 0 else W[names.index(KEEP[p]), :3, :3].T @ W[names.index(k), :3, :3]
        else: R[i] = r.loc[i][:3, :3]
    p = C.Pose(r, np.repeat(R[None], n, 0), np.repeat(np.array([[0, .125, -.03]]), n, 0))
    p.setr('Pelvis', np.broadcast_to(r.bind[0][:3, :3], (n, 3, 3)))
    for b in ('Spine', 'Spine1', 'Spine2', 'Neck', 'Head'): p.setr(b, np.broadcast_to(r.bind[IX[b]][:3, :3], (n, 3, 3)))
    return p

def piernas(p, dz=0., dy=0.):
    for S, s in (('L', 1), ('R', -1)):
        t = np.zeros((p.F, 3)) + [s * .405, -.70, .20]; t[:, 2] += dz; t[:, 1] += dy
        p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', t, np.array([s * 1.2, .5, .55])); B = p.g.bind
        p.setr(f'{S} Foot', np.broadcast_to(rot(Y_, s * .22) @ rot(X_, -.10) @ B[IX[f'{S} Foot']][:3, :3], (p.F, 3, 3))); p.setr(f'{S} Toe0', np.broadcast_to(rot(Y_, s * .22) @ rot(X_, -.16) @ B[IX[f'{S} Toe0']][:3, :3], (p.F, 3, 3)))

def arr(v, n): return np.broadcast_to(np.asarray(v, float), (n, 3)).copy()
def riendas(p, pos, k=1.):                               # mano izquierda con las riendas: puño, pulgar arriba
    pos = arr(pos, p.F); p.limb('L UpperArm', 'L Forearm', 'L Hand', pos, np.array([1., -.75, -.35]), k); p.hand('L', [-.45, -.12, .9], [-.80, -.45, -.35], k)
def espada(p, pos, b, codo=(-1., -.5, -.3)):             # mano derecha en pos con la hoja hacia b
    pos, b = arr(pos, p.F), nrm(arr(b, p.F)); p.limb('R UpperArm', 'R Forearm', 'R Hand', pos, np.array(codo, float)); f = nrm(p.p('R Hand') - p.p('R Forearm')); d = nrm(f - b * (f * b).sum(1, keepdims=True) * 1.0 + b * -.25); d = nrm(d - b * (d * b).sum(1, keepdims=True)); p.hand('R', d, np.cross(b, d))

def galope(r, X, n, fps, bis=False):
    """pasa por la fase con sin/cos exactos: bucle perfecto de medio segundo"""
    t = np.arange(n) / fps; f = tau * t / .5; p = base(r, X, n); s, c = np.sin(f), np.cos(f); pit = np.radians(6) * s
    p.T[:, 1] += .022 * np.sin(f + 2.2) + .012; p.T[:, 2] += .020 * np.sin(f + .7) - .005; p.up(); p.turn('Pelvis', X_, .10 + .35 * pit + .035 * np.sin(f + 1.5))
    lean = .13; p.turn('Spine', X_, lean * .5 + .025 * np.sin(f + 1.1)); p.turn('Spine1', X_, lean * .5 + .02 * np.sin(f + .8)); p.turn('Spine2', X_, .05 + .015 * np.sin(f + .5)); p.turn('Spine1', Y_, .10); p.turn('Spine2', Y_, .06 + .02 * c)
    p.turn('Neck', X_, -.13 - .03 * np.sin(f + .8)); p.turn('Head', X_, -.20 - .5 * pit - .05 * np.sin(f + .7)); p.turn('Head', Y_, -.13)
    piernas(p, .012 * np.sin(f + 1.), .010 * np.sin(f + 2.2)); return p, f

def clips(r, X):
    O = {}
    # ---- galope ----
    p, f = galope(r, X, 30, 60); n = p.F
    riendas(p, np.stack([.05 + 0 * f, .33 + .022 * np.sin(f + 2.4), .43 + .045 * np.sin(f + .3)], 1))
    a = p.p('R UpperArm'); H0 = np.stack([-.12 + .01 * np.sin(f), .25 + .028 * np.sin(f - .5), .40 + .02 * np.sin(f + 1.)], 1); B0 = np.stack([-.10 + .02 * np.sin(f + 1), .80 + .05 * np.sin(f - .9), .60 - .06 * np.sin(f - .9)], 1); m = lambda q: q - q.mean(0) * 0
    espada(p, a.mean(0) + (a - a.mean(0)) * .5 + H0, B0); p.curl('L', 1.15, .7); p.curl('R', 1.2, .8); O['galope'] = (p, 60, True)
    # ---- quieto ----
    n = 90; p = base(r, X, n); u = tau * np.arange(n) / n; br = np.sin(u)
    p.T[:, 1] -= .012; p.up(); p.turn('Pelvis', X_, -.02); p.turn('Spine', X_, .02 + .006 * br); p.turn('Spine1', X_, -.02 - .010 * br); p.turn('Spine2', X_, -.03 - .012 * br); p.turn('Spine1', Y_, .05); p.turn('Neck', X_, .02 + .01 * br); p.turn('Head', X_, .02 + .012 * np.sin(u + 1)); p.turn('Head', Y_, .10 + .07 * np.sin(u + .6)); piernas(p)
    riendas(p, np.stack([.05 + 0 * u, .27 + .004 * br, .36 + .004 * np.sin(u + 1)], 1)); espada(p, np.stack([-.335 + 0 * u, .305 + .006 * br, .30 + 0 * u], 1), np.stack([-.10 + 0 * u, .86 + 0 * u, -.42 + .012 * br], 1), (-1., -.9, -.6)); p.curl('L', 1.15, .7); p.curl('R', 1.2, .8); O['quieto'] = (p, 30, True); q = p
    # ---- encabritado ----
    n = 96; t = np.arange(n) / 30; p = base(r, X, n); k = keys(t, (0, 0.), (.9, 1.), (1.9, 1.), (2.75, 0.), (3.2, 0.)); k2 = keys(t, (0, 0.), (.45, .75), (.95, 1.), (1.95, 1.), (2.6, .15), (2.95, -.25), (3.2, 0.)); g = keys(t, (.35, 0.), (1.0, 1.), (1.75, 1.), (2.7, 0.)); ch = keys(t, (.0, 0.), (.55, .25), (.98, 1.), (1.12, .85), (1.7, .95), (2.4, 0.)); br = np.sin(tau * t / 3)
    p.T[:, 1] += -.012 + .02 * k; p.T[:, 2] += .05 * k; p.up(); p.turn('Pelvis', X_, -.02 + .26 * k2); p.turn('Spine', X_, .02 + .14 * k2); p.turn('Spine1', X_, -.02 + .10 * k2 - .05 * ch); p.turn('Spine2', X_, -.03 + .02 * k2 - .08 * ch); p.turn('Spine1', Y_, .05 + .12 * ch); p.turn('Neck', X_, .02 - .04 * ch); p.turn('Head', X_, .02 + .06 * k2 - .22 * ch); p.turn('Head', Y_, .10 - .16 * ch + .04 * np.sin(5 * t) * k); piernas(p, .03 * k, .0)
    riendas(p, np.array([.05, .27, .36]) + np.stack([0 * t, .12 * k, .10 * k], 1)); a = p.p('R UpperArm'); hq = q.p('R Hand')[0]; tb = np.array([-.10, .86, -.42]); th = np.radians(38) * k
    cielo = np.stack([-.03 + 0 * t, np.cos(th), np.sin(th)], 1); via = keys(t, (.0, 0.), (.55, 1.), (1.0, 0.)); hs = a + cielo * .555 + np.array([-.045, 0, .02]); pos = hq * (1 - ch[:, None]) + hs * ch[:, None] + via[:, None] * np.array([-.10, .0, .12]); bl = nrm(tb * (1 - ch[:, None]) + cielo * ch[:, None])
    espada(p, pos, bl, (-1., -.5, .1)); p.curl('L', 1.15, .7); p.curl('R', 1.2, .8); O['encabritado'] = (p, 30, False)
    # ---- flecha: galope con el virotazo en el casco ----
    n = 150; t = np.arange(n) / 30; p, f = galope(r, X, n, 30); hit = np.where(t < 1.72, 0, np.exp(-np.maximum(t - 1.77, 0) * 3.6) * st(t, 1.72, 1.80)); reb = np.where(t < 1.8, 0, np.sin((t - 1.8) * 13) * np.exp(-(t - 1.8) * 4.)); ris = keys(t, (3.0, 0.), (3.45, 1.), (4.5, .9), (5., .75)); sh = ris * np.sin(tau * 4.6 * t) ; mano = keys(t, (2.02, 0.), (2.35, .30), (2.68, 1.), (3.02, 1.), (3.62, 0.))
    p.turn('Spine1', Z_, -.10 * hit); p.turn('Spine1', X_, .06 * hit - .17 * ris + .012 * sh); p.turn('Spine2', X_, -.10 * ris + .018 * sh); p.turn('Spine2', Y_, -.13 * hit); p.turn('Neck', Z_, -.22 * hit + .05 * reb); p.turn('Neck', X_, -.06 * ris); p.turn('Head', Z_, -.24 * hit + .10 * reb + .09 * mano * (1 - ris)); p.turn('Head', Y_, -.42 * hit + .06 * reb + .16 * ris); p.turn('Head', X_, .10 * hit - .17 * ris + .035 * sh + .05 * mano * (1 - ris))
    Hm = p.W[:, IX['Head']]; loc = lambda v: (Hm @ np.append(r.bind[IX['Head']][:3, :3].T @ np.asarray(v, float), 1.))[:, :3]      # punto fijo a la cabeza, en ejes del mundo de reposo
    rein = np.stack([.05 + 0 * f, .33 + .022 * np.sin(f + 2.4), .43 + .045 * np.sin(f + .3)], 1); P0, P1, P2, P3 = rein, loc([.40, .02, .03]), loc([.36, .16, -.10]), loc([.26, .10, .33]); w = lambda *q: keys(t, *q)[:, None]
    k1, k2, k3, k4 = w((2.05, 0.), (2.5, 1.)), w((2.45, 0.), (2.78, 1.)), w((2.80, 0.), (3.04, 1.)), w((3.08, 0.), (3.75, 1.)); pos = P0 * (1 - k1) + P1 * k1; pos = pos * (1 - k2) + P2 * k2; pos = pos * (1 - k3) + P3 * k3; pos = pos * (1 - k4) + P0 * k4; m = (k1 * (1 - k4))[:, 0]
    p.limb('L UpperArm', 'L Forearm', 'L Hand', pos, np.array([1., -.6, .1])); p.hand('L', [-.45, -.12, .9], [-.80, -.45, -.35]); p.hand('L', nrm(np.array([-.35, .92, .10]) * (1 - k3) + np.array([-.55, .55, .62]) * k3), nrm(np.array([-.9, -.1, .35]) * (1 - k3) + np.array([-.75, -.25, .6]) * k3), m)
    a = p.p('R UpperArm'); s = np.sin; H1 = np.stack([-.20 + .01 * s(f), .07 + .02 * s(f - .5) + .03 * sh * 0, .39 + .02 * s(f + 1.)], 1); B1 = np.stack([-.42 + .02 * s(f + 1), .74 + .04 * s(f - .9), .50 - .04 * s(f - .9)], 1); espada(p, a * .6 + a.mean(0) * .4 + H1, B1); ab = keys(t, (2.1, 0.), (2.5, 1.), (3.1, 1.), (3.6, 0.)); p.curl('L', 1.15, .7); p.curl('L', .22, .12, ab); p.curl('R', 1.2, .8); O['flecha'] = (p, 30, False)
    # ---- gestos por clip: grito, risa, ceño, párpados (0..1) ----
    pest = lambda t, *q: sum(np.exp(-((t - x) / .055) ** 2) for x in q); z = np.zeros; J = {}
    t = np.arange(30) / 60; J['galope'] = np.stack([.10 + 0 * t, .0 * t, .75 + 0 * t, 0 * t], 1); t = np.arange(90) / 30; J['quieto'] = np.stack([0 * t, 0 * t, .15 + 0 * t, pest(t, 1.1, 2.5)], 1)
    t = np.arange(96) / 30; J['encabritado'] = np.stack([keys(t, (0, 0.), (.5, .15), (.95, 1.), (1.2, .85), (1.7, 1.), (2.2, .1), (2.6, 0.)), 0 * k, .15 + .85 * k, pest(t, .35, 2.75)], 1)
    t = np.arange(150) / 30; J['flecha'] = np.stack([.08 + .45 * hit + .0 * t, ris * (.84 + .16 * np.sin(tau * 4.6 * t)), .75 * (1 - ris) + .4 * hit, np.clip(hit * 1.3 + .38 * ris + pest(t, .9, 2.6), 0, 1)], 1)
    return O, {k: np.round(np.clip(v, 0, 1.2), 3) for k, v in J.items()}

if __name__ == '__main__':
    X = sys.argv[1]; r, d = rig(X); O, J = clips(r, X)
    for k, (p, fps, lp) in O.items(): print(k, p.F, 'cabeza', p.p('Head')[[0, p.F // 2]].round(2).tolist(), 'mano D', p.p('R Hand')[[0, p.F // 2]].round(2).tolist(), 'pie', p.p('L Foot')[0].round(3).tolist(), 'rodilla', p.p('L Calf')[0].round(2).tolist())
