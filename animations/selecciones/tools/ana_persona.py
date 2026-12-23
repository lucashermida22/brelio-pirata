"""Ana en el comienzo de su especial: cuerpo genérico Female_Adult_08 de Microsoft Rocketbox (MIT), con camiseta blanca y el escudo de las barras. No retrata a nadie: la cara va en una careta con su foto.
Escribe assets/ana-persona.pack y assets/ana-persona-{c,n}.webp.
uso: python ana_persona.py <Microsoft-Rocketbox> <carpeta con ana.npz y los clips f_*.npz de players_extract>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pack import write_pack
import players_rig as G, players_clips as C
from players_rig import KEEP, IX, loop, resample
TX, EX = sys.argv[1] + '/Assets/Avatars/Adults/Female_Adult_08/Textures/f008_', sys.argv[2]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); FPS = 24
g = lambda n, m, s: Image.open(f'{TX}{n}.tga').convert(m).resize((s, s), Image.LANCZOS)

def escudo(w):
    k = 6; W, H = w * k, int(w * 1.18) * k; im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im); m = Image.new('L', (W, H)); q = ImageDraw.Draw(m); y = int(H * .52)
    q.rectangle((0, 0, W, y), fill=255); q.pieslice((0, y - (H - y), W, H), 0, 180, fill=255)
    for i in range(9): d.rectangle((W * i / 9, 0, W * (i + 1) / 9, H), fill=(198, 24, 38, 255) if i % 2 else (247, 198, 30, 255))
    im.putalpha(m); b = Image.new('RGBA', (W + 8 * k, H + 8 * k)); n = Image.new('L', b.size); n.paste(m, (4 * k, 4 * k)); b.paste((26, 20, 18, 255), mask=n.filter(ImageFilter.MaxFilter(6 * k + 1 if (6 * k) % 2 == 0 else 6 * k))); b.alpha_composite(im, (4 * k, 4 * k)); return b.resize((b.width // k, b.height // k), Image.LANCZOS)

def texturas():
    b = g('body_color', 'RGB', 2048); a = np.asarray(b, np.float32).copy(); x0, x1, y1 = 690, 1358, 1545
    # la camiseta, sin su estampado y en blanco: se tapa con la tela de debajo y se conservan las arrugas
    s = a[:y1, x0:x1].mean(-1); m = Image.new('L', (x1 - x0, y1)); ImageDraw.Draw(m).ellipse((905 - x0 - 22, 975, 1140 - x0 + 22, 1262), fill=255); m = np.asarray(m.filter(ImageFilter.GaussianBlur(12)), np.float32) / 255
    tela = np.roll(s, -245, 0); s = s * (1 - m) + tela * m; s = np.clip(s / np.median(s), .3, 1.25) ** .8; a[:y1, x0:x1] = np.clip(s[..., None] * np.array([222, 219, 212]), 0, 246); b = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    e = escudo(150); cx, cy = 1022, 1085; r = np.asarray(e, np.float32).copy(); l = s[cy - e.height // 2:cy - e.height // 2 + e.height, cx - x0 - e.width // 2:cx - x0 - e.width // 2 + e.width]; r[..., :3] *= np.clip(l, .5, 1.1)[..., None]; b.alpha_composite(Image.fromarray(np.clip(r, 0, 255).astype(np.uint8)), (cx - e.width // 2, cy - e.height // 2))
    A = Image.new('RGBA', (1536, 1024), (0, 0, 0, 255)); A.paste(b.convert('RGB').resize((1024, 1024), Image.LANCZOS), (0, 0)); A.paste(g('head_color', 'RGB', 512), (1024, 0)); A.paste(g('opacity_color', 'RGBA', 512), (1024, 512)); A.save(f'{OUT}/ana-persona-c.webp', quality=82, method=6)
    B = Image.new('RGB', (1536, 1024), (128, 128, 255)); B.paste(g('body_normal', 'RGB', 1024), (0, 0)); B.paste(g('head_normal', 'RGB', 512), (1024, 0)); B.resize((768, 512), Image.LANCZOS).save(f'{OUT}/ana-persona-n.webp', quality=80, method=6)

def malla(rig):                 # como en alex_people.py: tres materiales en un atlas de 1536×1024
    d = np.load(f'{EX}/ana.npz'); names = [str(m).lower() for m in d['mats']]; kind = np.array([2 if 'opac' in n else 1 if 'head' in n else 0 for n in names])[d['mat']]
    uv = d['uv'] % 1.00001; at = np.where(kind[:, None] == 0, uv * [1024, 1024], np.where(kind[:, None] == 1, uv * 512 + [1024, 0], uv * 512 + [1024, 512])) / [1536, 1024]; W = np.zeros((len(uv), len(KEEP)))
    for i, n in enumerate(d['wn']): W[:, rig.to[str(n).replace(G.B, '')]] += d['wt'][:, i]
    key = np.concatenate([d['vi'][:, None], np.round(at * 8192), kind[:, None], np.round(d['nrm'] * 60)], 1); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    j = np.argsort(-W[f], 1)[:, :4]; w = np.take_along_axis(W[f], j, 1); col = np.zeros((len(f), 4), np.uint8); col[:, 0] = kind[f] * 100; col[:, 3] = 255
    return dict(position=d['pos'][f], normal=d['nrm'][f], uv=at[f], color=col, joints=j, weights=w, index=inv.ravel())

texturas(); rig = G.Rig(f'{EX}/ana.npz'); C.find_curl(rig); clips, info = {}, {}
def pon(n, src, a, m, x=12):
    R, T = rig.clip(f'{EX}/{src}.npz'); a = min(a, max(x, len(R) - m - 1)); R, T = loop(R, T, a, m, x); R, T = resample(R, T, round(m * FPS / 30)); p = C.Pose(rig, R, T); p.T[:, [0, 2]] -= p.T[:, [0, 2]].mean(0); p.up()
    y = np.minimum(p.W[:, IX['L Foot'], 1, 3], p.W[:, IX['R Foot'], 1, 3]).min(); p.T[:, 1] += min(rig.bind[IX['L Foot']][1, 3], rig.bind[IX['R Foot']][1, 3]) - y; p.up(); clips[n] = dict(fps=FPS, loop=True, world=rig.fk(p.R, p.T)); info[n] = dict(dur=round(len(p.R) / FPS, 4))
pon('idle', 'f_idle_neutral_01', 20, 120); pon('anima', 'f_cheer_04', 40, 90)
M = malla(rig); write_pack(f'{OUT}/ana-persona.pack', {'cuerpo': M}, dict(names=KEEP, bind=rig.bind), clips, dict(clips=info, cabeza=[round(float(v), 4) for v in rig.bind[IX['Head']][:3, 3]]))
h = M['position'][M['color'][:, 0] == 100]; print('altura', M['position'][:, 1].max().round(3), 'cara z', h[(np.abs(h[:, 0]) < .02)][:, 2].max().round(3), 'cabeza', rig.bind[IX['Head']][:3, 3].round(3), 'hombro', rig.bind[IX['L UpperArm']][:3, 3].round(3), 'tris', len(M['index']) // 3)
nz = h[np.argmax(np.where(np.abs(h[:, 0]) < .02, h[:, 2], -9))]; print('nariz', nz.round(3))
