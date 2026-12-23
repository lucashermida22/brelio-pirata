"""Une los fotogramas del ojo: rellena los que falten, pone la chispa y el resplandor y saca el video.
python3 une.py CARPETA salida.mp4      FUNDE=0 no acaba en negro"""
import sys, os, math, subprocess, numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
D, SAL = sys.argv[1], sys.argv[2]; hay = [i for i in range(120) if os.path.exists(f'{D}/{i:04d}.png')]
W, H = Image.open(f'{D}/{hay[0]:04d}.png').size
SV = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))
def cam(i): k = SV(-1.2, 4.6, i/30); return 3.95-.95*k, .03, .05-.03*k, math.radians(-15+5*k), math.radians(5-2.5*k)
def punto(p, i):
    """de la escena a la pantalla, con la misma camara que escena.py"""
    an, ox, oy, a, e = cam(i); ob = np.array([ox, oy, .7]); z = np.array([math.sin(a)*math.cos(e), math.sin(e), math.cos(a)*math.cos(e)])
    x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x); r = math.radians(-4); x, y = x*math.cos(r)+y*math.sin(r), -x*math.sin(r)+y*math.cos(r)
    q = np.array(p)-ob; f = 10.3/(10.3-q@z); return W/2+(q@x)*f/an*W, H/2-(q@y)*f/an*W, f/an*W
def sitio(s): k = (s-1.0)/1.9; return (-2.3+4.6*k, .95-1.75*k+.95*k*k+.05*math.sin(s*7.3), 1.75+.45*k)
def lleva(j, i):
    """el fotograma j visto desde la camara del i: solo cambia el acercamiento"""
    im = Image.open(f'{D}/{j:04d}.png').convert('RGB')
    if j == i: return im
    A, B = [punto((x, y, .6), j) for x, y in ((-1.5, 0), (1.5, 0))], [punto((x, y, .6), i) for x, y in ((-1.5, 0), (1.5, 0))]
    za, zb = complex(*A[0][:2]), complex(*A[1][:2]); wa, wb = complex(*B[0][:2]), complex(*B[1][:2]); m = (zb-za)/(wb-wa); c = za-m*wa
    return im.transform((W, H), Image.AFFINE, (m.real, -m.imag, c.real, m.imag, m.real, c.imag), Image.BICUBIC)
def hace(i):
    if i in hay: im = lleva(i, i)
    else:
        a = max([j for j in hay if j < i], default=None); b = min([j for j in hay if j > i], default=None)
        im = lleva(b, i) if a is None else lleva(a, i) if b is None else Image.blend(lleva(a, i), lleva(b, i), (i-a)/(b-a))
    s = i/30; oro = SV(.95, 1.35, s)*(1-SV(2.75, 3.15, s)); w, h = W//4, H//4
    p = np.asarray(im.resize((w, h), Image.BILINEAR), np.float32)/255.; luz = p*np.clip((p.max(-1, keepdims=True)-.80)/.2, 0, 1)
    L = Image.fromarray((np.clip(luz, 0, 1)*255).astype(np.uint8)); g = sum(np.asarray(L.filter(ImageFilter.GaussianBlur(w*r)), np.float32)/255.*k for r, k in ((.004, .35), (.02, .30)))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); nuc = None
    if oro > .01:
        # nucleo borroso con el rastro de medio fotograma, brasas que se quedan atras y halo
        tit = 1+.14*math.sin(s*31)*math.sin(s*17); x, y, e = punto(sitio(s), i); x, y, e = x/4, y/4, e/4
        d = np.hypot(xx-x, yy-y)/e; g = g+(np.array([1, .50, .14])*(.62*np.exp(-(d/.085)**1.1)+.20*np.exp(-d/.42))[..., None])*oro*tit
        n = np.zeros((h, w), np.float32)
        for k in range(12):
            a, b, _ = punto(sitio(s-k/12/60), i); n += np.exp(-(np.hypot(xx-a/4, yy-b/4)/e/.020)**2)/12*1.6
        rg = np.random.default_rng(5)
        for k in range(26):
            t = s-.022*(k+1)*rg.uniform(.6, 1.4); f = rg.normal(size=3)*.016*(k+2)**.8; q = np.array(sitio(t))+f*[1, 1, .4]-[0, .010*k, 0]; a, b, _ = punto(q, i)
            n += (1-k/27)*.75*np.exp(-(np.hypot(xx-a/4, yy-b/4)/e/(.0065+.004*rg.random()))**2)
        nuc = np.clip(n, 0, 1)[..., None]*np.array([1, .86, .55])*oro
    G = Image.fromarray((np.clip(g, 0, 1)*255).astype(np.uint8)).resize((W, H), Image.BICUBIC); a = np.asarray(im, np.uint8); r = np.empty_like(a)
    N = None if nuc is None else np.asarray(Image.fromarray((np.clip(nuc, 0, 1)*255).astype(np.uint8)).resize((W, H), Image.BICUBIC)); G = np.asarray(G)
    luz = SV(-.15, .45, s)*(1-SV(3.62, 3.9, s)*(os.environ.get('FUNDE', '1') == '1')); gr = np.random.default_rng(i)
    for q in range(0, H, 135):
        v = 1-(1-a[q:q+135]/255.)*(1-G[q:q+135]/255.)
        if N is not None: v = 1-(1-v)*(1-N[q:q+135]/255.)
        v = v*luz; v += gr.normal(0, .010, v.shape[:2])[..., None]*(.35+v.mean(-1, keepdims=True)); r[q:q+135] = np.clip(v*255+.5, 0, 255)
    Image.fromarray(r).save(f'{D}/f{i:04d}.jpg', quality=97, subsampling=0); return i
if __name__ == '__main__':
    q = list(map(int, sys.argv[3].split(','))) if len(sys.argv) > 3 else range(120)
    with ProcessPoolExecutor(int(os.environ.get('HILOS', 4))) as ex: list(ex.map(hace, q))
    if len(sys.argv) < 4: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', f'{D}/f%04d.jpg', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', SAL], check=True)
