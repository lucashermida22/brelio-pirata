"""Pintura del helicóptero: el arte se dibuja en alzado lateral y se proyecta sobre las cartas del atlas; líneas de panel y remaches van directos a la carta."""
import cv2
from PIL import Image, ImageDraw, ImageFont
from model import *

INTER = '/usr/share/fonts/opentype/inter/'
F = lambda n, s: ImageFont.truetype(INTER + n + '.otf', s)
SX, Z0, Z1, Y0, Y1 = 400., 3.62, -8.12, -.95, 2.62        # px/m y límites del alzado
SW, SH = int((Z0 - Z1) * SX), int((Y1 - Y0) * SX)
CW, CB, CDB, CR = (233, 236, 238), (13, 74, 168), (9, 38, 96), (211, 23, 42)


def side_art(sg):
    """alzado visto desde ese costado (texto siempre legible)"""
    X = (lambda z: (Z0 - z) * SX) if sg > 0 else (lambda z: (z - Z1) * SX); Y = lambda y: (Y1 - y) * SX
    im = Image.new('RGB', (SW, SH), CW); d = ImageDraw.Draw(im); z = np.linspace(3.62, -6.7, 260)
    yc = curve(z, [(3.62, -.40), (3.0, -.42), (2.2, -.42), (1.2, -.41), (-.8, -.40), (-1.5, -.27), (-2.1, .02), (-2.7, .33), (-3.3, .49), (-4.2, .535), (-6.7, .56)], 5); hb = curve(z, [(3.62, .02), (3.0, .10), (2.3, .16), (1.2, .19), (-1, .19), (-2, .165), (-3, .135), (-4, .118), (-6.7, .118)], 5)
    def band(a, b, c): d.polygon([(X(q), Y(u)) for q, u in zip(z, yc + a)] + [(X(q), Y(u)) for q, u in zip(z[::-1], (yc + b)[::-1])], fill=c)
    band(hb, -hb, CB); band(hb + .028, hb + .028 + .03 * np.clip(hb / .15, .3, 1), CR); band(-hb - .02, -hb - .034, CDB)
    # deriva azul con corte en diagonal y dos filos
    P = lambda *a: [(X(u), Y(v)) for u, v in a]
    d.polygon(P((-6.45, .2), (-6.45, .74), (-6.72, 1.02), (-8.2, 1.02), (-8.2, .05)), fill=CB) ; d.polygon(P((-6.2, 1.10), (-8.2, 1.40), (-8.2, 2.7), (-6.2, 2.7)), fill=CB); d.polygon(P((-6.2, 1.02), (-8.2, 1.32), (-8.2, 1.38), (-6.2, 1.08)), fill=CR)
    def text(s, z, y, cap, f, col, anchor='mm', sp=0):
        px = int(cap * SX / .727 * 2); ft = F(f, px); w = int(sum(ft.getlength(c) for c in s) + sp * px * len(s)) + 40; t = Image.new('L', (w, int(px * 1.5)), 0); dd = ImageDraw.Draw(t); x = 20
        if sp:
            for c in s: dd.text((x, px * .75), c, font=ft, fill=255, anchor='lm'); x += ft.getlength(c) + sp * px
        else: dd.text((x, px * .75), s, font=ft, fill=255, anchor='lm')
        t = t.resize((w // 2, t.height // 2), Image.LANCZOS); im.paste(Image.new('RGB', t.size, col), (int(X(z) - (t.width / 2 if anchor == 'mm' else 0)), int(Y(y) - t.height / 2)), t)
    text('LERELIO', .31, -.41, .245, 'InterDisplay-BlackItalic', (255, 255, 255)); text('LERELIO SPORT · EN DIRECTO', -4.22, .535, .092, 'InterDisplay-ExtraBold', (255, 255, 255), sp=.03)
    text('EC-LOL', -.46, 1.10, .155, 'InterDisplay-Black', CDB, sp=.02); text('EC-LOL', -7.72, 2.30, .062, 'InterDisplay-Bold', (255, 255, 255))
    text('GOLES · POLÉMICA · PIPAS', -.96, -.655, .026, 'Inter-SemiBold', CDB); text('FÚTBOL 24 H', 2.02, -.655, .034, 'Inter-Bold', CDB)
    for s, a, b, c in (('NO PISAR', -2.2, .74, CR), ('NO PISAR', -5.95, .72, CR), ('RESCATE', 1.52, -.275 + .0, (90, 96, 104)), ('QUEROSENO (SIN GASEOSA)', -2.02, .285, (90, 96, 104)), ('TIBURÓN DE MONTAÑA A BORDO', -1.72, .60, CR), ('PELIGRO · ROTOR DE COLA', -6.22, .70, CR)): text(s, a, b, .020, 'Inter-SemiBold', c)
    # emblema: un balón clásico con aro rojo
    def mark(z, y, r):
        k = 4; R = int(r * SX * k); t = Image.new('RGBA', (2 * R, 2 * R), (0, 0, 0, 0)); q = ImageDraw.Draw(t); q.ellipse((0, 0, 2 * R - 1, 2 * R - 1), fill=(255, 255, 255, 255)); q.ellipse((R * .05, R * .05, R * 1.95, R * 1.95), outline=CR + (255,), width=int(R * .09))
        b = Image.new('RGBA', t.size, (0, 0, 0, 0)); q = ImageDraw.Draw(b); C = lambda a, u: (R + R * u * np.sin(a), R - R * u * np.cos(a)); A = [2 * np.pi * i / 5 for i in range(5)]; navy = CDB + (255,); q.polygon([C(a, .30) for a in A], fill=navy)
        for a in A:
            q.line([C(a, .30), C(a, .56)], fill=navy, width=int(R * .055)); q.polygon([C(a, .56), C(a + .30, .66), C(a + .22, .95), C(a - .22, .95), C(a - .30, .66)], fill=navy); q.line([C(a + .30, .66), C(a + np.pi / 5, .60), C(a + 2 * np.pi / 5 - .30, .66)], fill=navy, width=int(R * .05)); q.line([C(a + np.pi / 5, .60), C(a + np.pi / 5, .60)], fill=navy, width=1)
        m = Image.new('L', t.size, 0); ImageDraw.Draw(m).ellipse((R * .20, R * .20, R * 1.80, R * 1.80), fill=255); t.paste(b, (0, 0), Image.fromarray(np.minimum(np.asarray(m), np.asarray(b)[..., 3]))); ImageDraw.Draw(t).ellipse((R * .19, R * .19, R * 1.81, R * 1.81), outline=navy, width=int(R * .045))
        t = t.resize((2 * R // k, 2 * R // k), Image.LANCZOS); im.paste(t, (int(X(z) - R / k), int(Y(y) - R / k)), t)
    mark(2.02, -.42, .205); mark(-7.63, 1.80, .19)
    return np.asarray(im)


def charts():
    """por texel: z, y, x, ny y costado (0 = vacío), a media resolución"""
    H, W = AH // 2, AW // 2; u, v = np.meshgrid((np.arange(W) + .5) * 2, (np.arange(H) + .5) * 2); out = np.zeros((H, W, 5), 'f')
    def put(m, L, s, t):
        P, N = L.at(np.stack([s, t], -1)); out[m] = np.stack([P[:, 2], P[:, 1], P[:, 0], N[:, 1], np.where(t >= 0, 1, -1)], 1)
    s, t = (u - 12) / PX, (v - AH / 2) / PX; m = (s < FUS.s[-1] + .06) & (np.abs(t) < np.interp(s, FUS.s, FUS.per) + .05); put(m, FUS, s[m], t[m])
    s = (u - 2310) / PX / CS; L = COW.s[-1]
    for sg, tt in ((1, (AH - 16 - v) / PX / CS), (-1, (v - 16) / PX / CS)):
        m = (s > -.04) & (s < L + .04) & (tt > -.05) & (tt < 1.62) & (out[..., 4] == 0); put(m, COW, s[m], np.minimum(np.maximum(tt[m], 1e-3), np.interp(s[m], COW.s, COW.per)) * sg)
    for sg in (1, -1):
        z = -6.28 - (u - 3490) / 325; y = 1. + ((1.6 if sg < 0 else 4.65) * 325 - 40 + (30 if sg > 0 else 0) - v) / 325; m = (z < -6.20) & (z > -8.14) & (y > 0.02) & (y < 2.64) & (out[..., 4] == 0); out[m] = np.stack([z[m], y[m], np.full(m.sum(), sg * .15), np.zeros(m.sum()), np.full(m.sum(), sg)], 1)
    return out


def bake(outdir):
    ch = charts(); full = cv2.resize(ch[..., :4], (AW, AH), interpolation=cv2.INTER_LINEAR); sd = cv2.resize(ch[..., 4], (AW, AH), interpolation=cv2.INTER_NEAREST); z, y, x, ny = [full[..., i] for i in range(4)]
    alb = np.full((AH, AW, 3), CW, np.uint8)
    for sg in (1, -1):
        art = side_art(sg); mx = ((Z0 - z) if sg > 0 else (z - Z1)) * SX - .5; my = (Y1 - y) * SX - .5; r = cv2.remap(art, mx.astype('f'), my.astype('f'), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); m = sd == sg; alb[m] = r[m]
    # --- relieve: 128 = chapa; ranuras hacia abajo y remaches hacia arriba
    h = np.full((AH, AW), 128, np.uint8); K = 16
    def fpx(st): a = uv_fus(np.asarray(st)) * [AW, AH]; return a
    def line(p, w=2, v=70, closed=False): cv2.polylines(h, [np.round(p * K).astype(np.int32)], closed, int(v), w, cv2.LINE_AA, 4)
    def rivets(p, gap=.042, r=1.9, closed=False):
        p = np.concatenate([p, p[:1]]) if closed else p; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); n = max(int(L[-1] / (gap * PX)), 1)
        for e in np.linspace(0, L[-1], n, endpoint=not closed): c = (int(round(np.interp(e, L, p[:, 0]) * K)), int(round(np.interp(e, L, p[:, 1]) * K))); cv2.circle(h, c, int((r + .9) * K), 104, -1, cv2.LINE_AA, 4); cv2.circle(h, c, int(r * K), 152, -1, cv2.LINE_AA, 4)
    def off(o, d): t = np.roll(o, -1, 0) - np.roll(o, 1, 0); n = np.stack([t[:, 1], -t[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); c = o.mean(0); n *= 1 if ((o - c) * n).sum() > 0 else -1; return o + n * d
    dens = lambda a, n=60: np.stack([np.interp(np.linspace(0, len(a) - 1, n * (len(a) - 1) + 1), np.arange(len(a)), np.array(a, float)[:, k]) for k in (0, 1)], 1)
    for sg, n in ((1, 'L'), (-1, 'R')):
        S_ = lambda a: fpx(FUS.side(dens(a, 24), sg))
        door = fpx(FUS.side(fillet([(2.84, -.24), (2.40, .47), (2.06, .655), (1.31, .69), (1.31, -.715), (2.66, -.715)], [.05, .3, .12, .06, .06, .10], .02), sg)); line(door, 3, 40, True)
        for k in ('ws', 'cw', 'rw', 'ch', 'rf'): rivets(off(fpx(OUT[k + n]), 8.5), .045, 1.7, True)
        rivets(off(fpx(DW[n]), 8.5), .045, 1.7, True); line(off(fpx(OUT['do' + n]), 5), 2, 60, True); rivets(off(fpx(OUT['do' + n]), 13), .05, 1.7, True); rivets(off(fpx(OUT['do' + n]), -9), .06, 1.6, True); line(off(fpx(OUT['do' + n]), -14), 1, 108, True)
        for a in ([(2.95, -.655), (3.28, -.30), (3.40, -.05)], [(-1.62, .80), (-1.62, -.66)], [(1.31, .76), (-2.6, .76)], [(-1.62, .56), (-2.55, .62)], [(-1.68, -.18), (-2.52, .16)]): p = S_(a); line(p); rivets(p + [0, 7]); rivets(p - [0, 7]) if a[0][0] < 0 else None
        cap = FUS.side([(-2.02, .13)], sg); a = np.linspace(0, 2 * np.pi, 40, endpoint=False); c = fpx(cap)[0]; ci = lambda r: c + r * PX * np.stack([np.cos(a), np.sin(a)], 1); line(ci(.075), 3, 50, True); line(ci(.045), 2, 160, True); rivets(ci(.095), .05, 1.6, True)
    for zz, dbl in ((-2.62, 1), (-3.38, 1), (-4.35, 1), (-5.30, 1), (-6.10, 1), (-1.62, 0)):
        s = FUS.s_of_z(zz); w = np.interp(s, FUS.s, FUS.per); p = fpx(np.stack([np.full(80, s), np.linspace(-w, w, 80)], 1)); line(p) if dbl else None
        for o in (-9, 9, 16) if dbl else (): rivets(p + [o, 0], .038)
    for f in (.36, -.36, .74, -.74): s = np.linspace(FUS.s_of_z(-2.62), FUS.s_of_z(-6.5), 60); p = fpx(np.stack([s, f * np.interp(s, FUS.s, FUS.per)], 1)); rivets(p, .038); (line(p + [0, 6], 1, 95) if abs(f) > .5 else None)
    for zz in (2.2, 1.2, .3, -.6, -1.5): s = FUS.s_of_z(zz); w = np.interp(s, FUS.s, FUS.per); [(line(p), rivets(p + [8, 0], .045)) for p in (fpx(np.stack([np.full(40, s), np.linspace(w * .80, w, 40) * k], 1)) for k in (1, -1))]
    cow = lambda st, sg: uv_cow(np.asarray(st), sg) * [AW, AH]
    for sg, n in ((1, 'L'), (-1, 'R')):
        for zz in (1.00, -.02, -1.02, -1.95): s = COW.s_of_z(zz); p = cow(np.stack([np.full(50, s), sg * np.linspace(0, .74 * np.interp(s, COW.s, COW.per), 50)], 1), sg); line(p, 2, 50); rivets(p + [7, 0], .04 / CS * .8, 1.6)
        s = np.linspace(COW.s_of_z(1.00), COW.s_of_z(-1.95), 60); p = cow(np.stack([s, sg * .20 * np.interp(s, COW.s, COW.per)], 1), sg); line(p, 2, 50)
        for q in (.1, .35, .6, .85): c = p[int(q * 59)]; cv2.rectangle(h, tuple(int(k) for k in c - [7, 4]), tuple(int(k) for k in c + [7, 4]), 90, -1); cv2.rectangle(h, tuple(int(k) for k in c - [5, 2]), tuple(int(k) for k in c + [5, 2]), 170, -1)
        g = cow(GRILL[n], sg); rivets(off(g, 9), .045, 1.6, True); mk = np.zeros((AH, AW), np.uint8); cv2.fillPoly(mk, [np.round(g * K).astype(np.int32)], 255, cv2.LINE_AA, 4); mk = cv2.dilate(mk, np.ones((3, 3))) ; b = mk > 0; yy, xx = np.nonzero(b); row = yy // 6; hexa = (((xx + (row % 2) * 4) % 8 - 3.5) ** 2 + ((yy % 6) - 2.5) ** 2) < 6.3; alb[yy, xx] = np.where(hexa[:, None], [8, 9, 10], [96, 101, 108]); h[yy, xx] = np.where(hexa, 60, 150)
        fin = lambda q: uv_fin(np.asarray(q, float), sg) * [AW, AH]; ring = lambda r: fin(FC + (FR + r) * np.stack([np.cos(a_), np.sin(a_)], 1)); line(ring(.105), 2, 60, True); rivets(ring(.125), .045, 1.7, True)
        for a in ([(-6.62, 1.42), (-7.9, 1.42)], [(-7.05, 2.02), (-7.95, 2.02)], [(-7.66, 1.46), (-7.86, 2.5)]): p = fin(dens(a, 20)); line(p); rivets(p + [0, 7], .045)
    # --- suciedad: churretes a favor del viento, hollín tras los escapes, mosquitos en el morro
    rs = np.random.default_rng(7); n1 = cv2.resize(rs.random((AH // 6, AW // 90), 'f'), (AW, AH), interpolation=cv2.INTER_CUBIC); n2 = cv2.resize(rs.random((AH // 24, AW // 24), 'f'), (AW, AH), interpolation=cv2.INTER_CUBIC); n3 = cv2.resize(rs.random((AH // 3, AW // 3), 'f'), (AW, AH), interpolation=cv2.INTER_LINEAR)
    st = lambda a, b, q: np.clip((q - a) / (b - a), 0, 1); soot = st(-1.7, -2.4, z) * st(-6.6, -2.6, z) * st(.52, .84, y) * (y < 1.6) * (.35 + .9 * n1) * .62
    belly = st(-.35, -.8, y) * (z > -3) * .30 * (.4 + n1); fine_ = (n1 * .5 + n2 * .5 - .42).clip(0) * .22; bugs = (n3 > .9935) * st(2.4, 3.3, z) * .8; bugs = cv2.GaussianBlur(bugs.astype('f'), (0, 0), .8); duct = (np.hypot(z + 7.26, y - .86) < FR + .3) * (.3 * n2) * (z < -6.3); dirt = np.clip(soot + belly + fine_ + bugs + duct, 0, .85)
    hf = h.astype('f'); gro = np.clip((112 - cv2.GaussianBlur(hf, (0, 0), .7)) / 60, 0, 1); wide = np.clip((124 - cv2.GaussianBlur(hf, (0, 0), 5)) / 30, 0, 1) * .22 * (.5 + n2)
    a = alb.astype('f'); grime = np.array([52, 47, 42], 'f'); k = np.clip(dirt + wide, 0, 1)[..., None]; a = a * (1 - k) + grime * k; a *= (1 - .80 * gro)[..., None]; a *= (.985 + .03 * n2)[..., None]; alb = np.clip(a, 0, 255).astype(np.uint8)
    hs = cv2.GaussianBlur(hf, (0, 0), .75) / 255 * 3.4; gx = cv2.Sobel(hs, cv2.CV_32F, 1, 0, ksize=3) / 8 * 2; gy = cv2.Sobel(hs, cv2.CV_32F, 0, 1, ksize=3) / 8 * 2; l = 1 / np.sqrt(gx * gx + gy * gy + 1); nrm = np.stack([-gx * l, gy * l, l], -1); nrm = np.clip(np.round(nrm * 127.5 + 127.5), 0, 255).astype(np.uint8)
    rough = np.clip(.24 + .55 * dirt + .5 * gro + .10 * n2 + .12 * wide, 0, 1); orm = np.stack([1 - .5 * gro, rough, np.zeros_like(rough)], -1); orm = cv2.resize(orm.astype('f'), (AW // 2, AH // 2), interpolation=cv2.INTER_AREA); orm = np.clip(orm * 255, 0, 255).astype(np.uint8)
    Image.fromarray(alb).save(outdir + '/heli_color.webp', quality=82, method=6); Image.fromarray(nrm).save(outdir + '/heli_normal.webp', quality=88, method=4); Image.fromarray(orm).save(outdir + '/heli_orm.webp', quality=74, method=4)
    return alb, nrm, orm


if __name__ == '__main__':
    import sys, time, os; t = time.time(); d = sys.argv[1]; bake(d); print('texturas', round(time.time() - t, 1), 's', {f: os.path.getsize(d + '/' + f) // 1024 for f in os.listdir(d) if f.startswith('heli_')})
