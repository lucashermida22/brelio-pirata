"""Gente de la escena «alex» (Tailandia): cinco avatares de Microsoft Rocketbox (MIT), cada uno con su esqueleto y sus clips.
Escribe assets/alex-{alex,col1,col2,chi1,chi2}.pack y assets/alex-*-{c,n}.webp.
uso: python alex_people.py <Microsoft-Rocketbox> <carpeta con los .npz de players_extract (avatar y clip)> [tex]
Los avatares salen de players_extract.avatar con AV = alex: Sports_Male_01, col1: Male_Adult_01, col2: Sports_Male_04, chi1: Female_Party_01, chi2: Female_Party_02."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from pack import write_pack
import players_rig as G, players_clips as C
from players_rig import IX, KEEP, loop, resample, mixR, rot
RB, EX = sys.argv[1] + '/Assets/Avatars', sys.argv[2]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
WHO = {'alex': ('Professions/Sports_Male_01', 'm021', 0), 'col1': ('Adults/Male_Adult_01', 'm002', 1), 'col2': ('Professions/Sports_Male_04', 'm026', 0), 'chi1': ('Adults/Female_Party_01', 'f010', 1), 'chi2': ('Adults/Female_Party_02', 'f022', 1)}
FPS, tau = 24, 2 * np.pi

def banador(A):
    """El pantalón caqui de col1 parecía piel dentro del agua: se tiñe de rojo, como un bañador."""
    for x0, x1 in ((0, 314), (710, 1024)):
        c = np.asarray(A.crop((x0, 0, x1, 257)).convert('L'), np.float32)[..., None] / 128
        A.paste(Image.fromarray(np.clip(c * (196, 30, 38), 0, 255).astype(np.uint8)), (x0, 0))


def textures(k):
    d, t, op = WHO[k]; g = lambda n: Image.open(f'{RB}/{d}/Textures/{t}_{n}.tga')
    A = Image.new('RGBA', (1536, 1024), (0, 0, 0, 255)); A.paste(g('body_color').convert('RGB').resize((1024, 1024), Image.LANCZOS), (0, 0)); A.paste(g('head_color').convert('RGB').resize((512, 512), Image.LANCZOS), (1024, 0))
    if op: A.paste(g('opacity_color').convert('RGBA').resize((512, 512), Image.LANCZOS), (1024, 512))
    if k == 'col1': banador(A)
    A.save(f'{OUT}/alex-{k}-c.webp', quality=80, method=6)
    B = Image.new('RGB', (1536, 1024), (128, 128, 255)); B.paste(g('body_normal').convert('RGB').resize((1024, 1024), Image.LANCZOS), (0, 0)); B.paste(g('head_normal').convert('RGB').resize((512, 512), Image.LANCZOS), (1024, 0)); B.resize((768, 512), Image.LANCZOS).save(f'{OUT}/alex-{k}-n.webp', quality=78, method=6)

def mesh(k, rig):
    d = np.load(f'{EX}/{k}.npz'); names = [str(m).lower() for m in d['mats']]; mt = d['mat']; kind = np.array([2 if 'opac' in names[m] else 1 if 'head' in names[m] else 0 for m in range(len(names))])[mt]
    uv = d['uv'] % 1.00001; at = np.where(kind[:, None] == 0, uv * [1024, 1024], np.where(kind[:, None] == 1, uv * 512 + [1024, 0], uv * 512 + [1024, 512])) / [1536, 1024]
    W = np.zeros((len(uv), len(KEEP)));
    for i, n in enumerate(d['wn']): W[:, rig.to[str(n).replace(G.B, '')]] += d['wt'][:, i]
    key = np.concatenate([d['vi'][:, None], np.round(at * 8192), kind[:, None], np.round(d['nrm'] * 60)], 1); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    j = np.argsort(-W[f], 1)[:, :4]; w = np.take_along_axis(W[f], j, 1); col = np.zeros((len(f), 4), np.uint8); col[:, 0] = kind[f] * 100; col[:, 3] = 255
    return dict(position=d['pos'][f], normal=d['nrm'][f], uv=at[f], color=col, joints=j, weights=w, index=inv.ravel())

def beat_of(p, fps):              # periodo del baile: autocorrelación de la altura de la pelvis y del giro del tronco
    y = p.W[:, IX['Pelvis'], 1, 3]; z = np.concatenate([p.W[:, IX[b], :3, 3] for b in ('Pelvis', 'L Hand', 'R Hand', 'Head')], 1); v = np.gradient(z, axis=0); e = np.linalg.norm(v, axis=1); s = []
    for x in (y - y.mean(), e - e.mean()):
        a = np.correlate(x, x, 'full')[len(x) - 1:]; s.append(a / a[0])
    lo, hi = int(.36 * fps), int(.85 * fps); q = s[0][lo:hi] + s[1][lo:hi]; return (lo + int(np.argmax(q))) / fps

def build(k):
    rig = G.Rig(f'{EX}/{k}.npz'); C.find_curl(rig); clips, info = {}, {}; hip = rig.bind[0][1, 3]
    def raw(n):
        R, T = rig.clip(f'{EX}/{n}.npz'); h = np.load(f'{EX}/{n}.npz')['world'][0]; return R, T
    def put(n, p, lp=True, **q): clips[n] = dict(fps=FPS, loop=lp, world=rig.fk(p.R, p.T)); info[n] = dict(dur=round(len(p.R) / FPS, 4), **q)
    def seg(src, a, n, x=12):
        R, T = raw(src); a = min(a, max(x, len(R) - n - 1)); n = min(n, len(R) - a - 1); R, T = loop(R, T, a, n, x); m = round(n * FPS / 30); R, T = resample(R, T, m); return C.Pose(rig, R, T)
    def baile(n, src, a, m=130):
        p = seg(src, a, m, 14); b = beat_of(p, FPS); p.T[:, [0, 2]] -= p.T[:, [0, 2]].mean(0); p.up(); put(n, p, beat=round(b, 4)); print('  ', k, n, 'pulso', round(b, 3), 's')
    chica = k.startswith('chi')
    def suelo(p):                  # los pies tocan el suelo aunque las piernas midan distinto
        y = np.minimum(p.W[:, IX['L Foot'], 1, 3], p.W[:, IX['R Foot'], 1, 3]).min(); y0 = min(rig.bind[IX['L Foot']][1, 3], rig.bind[IX['R Foot']][1, 3]); p.T[:, 1] += y0 - y; p.up(); return p
    put('idle', suelo(seg('m_idle_neutral_01', 20, 120)))
    if chica:
        for n, s, a in (('baila', 'f_dancing_cool', 120), ('baila2', 'f_dancing_neutral', 200), ('baila3', 'f_dancing_silly', 300)): baile(n, s, a)
        put('grita', seg('f_cheer_01', 90, 110))
        # brindis: baile con la copa en alto (mano derecha)
        p = seg('f_dancing_cool', 120, 130, 14); n = len(p.R); u = np.arange(n) / n; b = beat_of(p, FPS); p.T[:, [0, 2]] -= p.T[:, [0, 2]].mean(0); p.up()
        tg = p.p('R UpperArm') + np.stack([-.10 + .03 * np.sin(tau * 6 * u), .30 + .035 * np.cos(tau * 6 * u), .22 + 0 * u], 1); p.limb('R UpperArm', 'R Forearm', 'R Hand', tg, np.array([-1, -.6, .1])); p.hand('R', [-.25, .45, .85], [.9, .2, .2]); p.curl('R', .75, .5); put('brinda', p, beat=round(b, 4))
        return rig, clips, info
    if k != 'alex':
        baile('baila', 'm_dancing_aggressive', 120); baile('baila2', 'm_dancing_silly', 80); baile('baila3', 'm_dancing_cool', 80); put('grita', seg('m_cheer_01', 62, 150, 14))
        # bomba: hecho una bola, agarrado a las rodillas
        p = seg('m_idle_neutral_01', 20, 30); n = len(p.R); p.T[:] = [0, hip, 0]; p.up(); p.turn('Pelvis', [1, 0, 0], .35); p.turn('Spine', [1, 0, 0], .30); p.turn('Spine1', [1, 0, 0], .28); p.turn('Head', [1, 0, 0], .25)
        for S, s in (('L', 1), ('R', -1)):
            h = p.p('Pelvis'); p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', h + [s * .10, -.24, .30], np.array([s * .25, 1.2, 1.])); kn = p.p(f'{S} Calf'); p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', kn + [-s * .02, -.10, .10], np.array([s * 1., -.2, -.1])); p.hand(S, [-s * .9, -.3, .1], [0, 0, -1]); p.curl(S, .6, .3)
        put('bomba', p); return rig, clips, info
    # ---- Alex ----
    baile('baila', 'm_dancing_silly', 80); baile('baila2', 'm_dancing_aggressive', 120); baile('baila3', 'm_dancing_cool', 80); put('grita', seg('m_cheer_01', 62, 150, 14)); put('grita2', seg('m_cheer_04', 36, 66, 14))
    # sentado en el banco del jacuzzi, tecleando. El suelo de la piscina es y = 0 y el portátil flota delante: teclado en (0, 1.01, .47)
    TY, TZ, SEAT = 1.035, .475, .70; n = 96; t = np.arange(n) / n; H0 = {}
    def sentado(head, lean, manos=1.):
        p = seg('m_sit_table_breathe_01', 20, 126); R, T = resample(p.R, p.T, n); p = C.Pose(rig, R, T); p.T[:, [0, 2]] -= p.T[:, [0, 2]].mean(0); p.T[:, 1] += SEAT - p.T[:, 1].mean(); p.up(); p.turn('Spine', [1, 0, 0], lean); p.turn('Spine1', [1, 0, 0], lean * .5)
        for S, s in (('L', 1), ('R', -1)):
            p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', p.p('Pelvis') + [s * .13, -.56, .42], np.array([s * .25, .6, 1.])); w = np.stack([s * (.092 + .012 * np.sin(tau * (3 * t + s * .2))), TY + .006 * np.sin(tau * 7 * t + s), TZ - .085 + .012 * np.sin(tau * (2 * t + .3 * s))], 1)
            p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', w, np.array([s * .75, -.8, -.35]), manos); p.hand(S, [-s * .22, -.10, 1.], [0, -1., -.12], manos)
            i = IX[f'{S} Hand']; p.curl(S, .28, .25)
            for f in range(1, 5):                                             # cada dedo a su ritmo
                b = IX[f'{S} Finger{f}']; q = np.maximum(0, np.sin(tau * ((5 + f * 2 + (s > 0)) * t + f * .37 + s * .21))) ** 3 * .34; L = p.R[:, b]; p.R[:, b] = L @ rot(C.CURL[S], q)
            p.up()
        p.turn('Head', [1, 0, 0], head + .02 * np.sin(tau * t)); return p
    put('teclea', sentado(.18, .10)); put('mira', sentado(-.22, .16))
    # pajita: de pie, agarrándola con las dos manos a la altura de la boca y hombros arriba
    p = seg('m_idle_neutral_01', 20, 60); n = len(p.R); u = np.arange(n) / n; hd = p.p('Head'); p.turn('Spine', [1, 0, 0], .08); p.turn('Head', [1, 0, 0], -.06)
    for S, s, dy in (('L', 1, -.03), ('R', -1, .05)): p.turn(f'{S} Clavicle', [0, 0, 1], s * .16); p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', p.p('Head') + [s * .055, dy - .06, .27 + (.05 if s > 0 else 0)], np.array([s * 1., -.7, .2])); p.hand(S, [-s * .7, .55, .35], [-s * .3, -.2, -1]); p.curl(S, 1.0, .7)
    put('chupa', p)
    # señala la tele (delante) con el brazo derecho y la otra mano en la cabeza
    p = seg('m_idle_neutral_01', 20, 60); n = len(p.R); u = np.arange(n) / n; k_ = .02 * np.sin(tau * 3 * u); p.turn('Spine', [1, 0, 0], .10); a = p.p('R UpperArm'); p.limb('R UpperArm', 'R Forearm', 'R Hand', a + np.stack([.10 + 0 * u, .10 + k_, .56 + 0 * u], 1), np.array([-1, -.5, 0])); p.hand('R', [.1, .06, 1], [.6, -.7, 0]); p.curl('R', 1.2, .6)
    for nme in ('R Finger1', 'R Finger11'): b = IX[nme]; p.R[:, b] = (np.linalg.inv(rig.bind[rig.par[b]]) @ rig.bind[b])[:3, :3]
    p.up(); p.limb('L UpperArm', 'L Forearm', 'L Hand', p.p('Head') + [.12, .16, .02], np.array([1, .3, .1])); p.hand('L', [-.7, .5, -.1], [-.5, -.8, 0]); p.curl('L', .35, .2); put('senala', p)
    return rig, clips, info

for k in WHO:
    if len(sys.argv) > 3 or not os.path.exists(f'{OUT}/alex-{k}-c.webp'): textures(k)
    rig, clips, info = build(k); ex = dict(clips=info, head=[round(float(v), 4) for v in rig.bind[IX['Head']][:3, 3]], hand={S: [round(float(v), 4) for v in rig.bind[IX[f'{S} Hand']][:3, 3]] for S in 'LR'})
    write_pack(f'{OUT}/alex-{k}.pack', {'cuerpo': mesh(k, rig)}, dict(names=KEEP, bind=rig.bind), clips, ex)
