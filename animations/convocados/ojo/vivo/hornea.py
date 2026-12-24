"""Saca de piel.npz e iris.npz (piel.py) y de la foto 360 los mapas que usa el ojo en directo.
python3 hornea.py CARPETA_CON_LOS_NPZ      escribe en assets/"""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates, zoom
D = sys.argv[1]; SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets')
pasa = lambda g: g/(1+np.abs(g))*.5+.5          # pendientes sin tope, en 0..1
srgb = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.maximum(c, 1e-6)**(1/2.4)-.055)
u8 = lambda a: (np.clip(a, 0, 1)*255+.5).astype(np.uint8)
def foto(n, a, q): Image.fromarray(a).save(f'{SAL}/{n}.webp', quality=q, method=6, exact=True, alpha_quality=92); print(n, os.path.getsize(f'{SAL}/{n}.webp')//1024, 'KB', flush=True)
def talla(a, w, h): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.LANCZOS))
p = np.load(f'{D}/piel.npz'); S = 1000.; W, H = 4096, 2428
z = p['z']; T = lambda a: talla(a, W, H)
moja = T(np.maximum(p['moj'], p['agua']*.55)); foto('piel', np.dstack([*(u8(srgb(T(p['col'][..., i]))) for i in range(3)), u8(moja)]), 90)
zz = gf(z, .5); gy, gx = np.gradient(zz); gx, gy = gx*S, -gy*S; hueco = np.clip(.5+(z-gf(z, 9))*28, 0, 1)      # lo hundido que esta cada punto entre sus vecinos: las juntas de las escamas
# cada pendiente en su foto gris: webp guarda el color a media resolucion, y juntas se emborronan
foto('relieve-x', u8(pasa(T(gx))), 82); foto('relieve-y', u8(pasa(T(gy))), 82); t2 = lambda a: talla(a, W//2, H//2); foto('aspera', np.dstack([u8(t2(p['rug'])), u8(t2(hueco)), u8(t2(p['rug']))]), 88)
talla(gf(z, 1.5), 1350, 800).astype('<f2').tofile(f'{SAL}/altura.bin')
np.dstack([talla(p['base'], 676, 400), talla(p['d'], 676, 400)]).astype('<f2').tofile(f'{SAL}/base.bin')
q = np.load(f'{D}/iris.npz'); h = q['h']; n = h.shape[0]; gy, gx = np.gradient(gf(h, .7)); k = n/2
foto('iris', np.dstack([*(u8(srgb(q['col'][..., i])) for i in range(3)), u8(q['alfa'])]), 92)
foto('iris-x', u8(pasa(gx*k)), 88); foto('iris-y', u8(pasa(-gy*k)), 88); foto('iris-alto', u8((h+.09)/.16), 92)
# ---------- la foto 360, ya desenfocada para cada aspereza (GGX), en rgb9e5
import bpy
im = bpy.data.images.load(os.path.abspath(f'{D}/hdri/sterkspruit_falls.hdr')); w, h = im.size; e = np.empty(w*h*4, np.float32); im.pixels.foreach_get(e); e = e.reshape(h, w, 4)[::-1, :, :3]
ar = lambda a, w, h: a.reshape(h, a.shape[0]//h, w, a.shape[1]//w, 3).mean((1, 3))
def dirs(w, h):
    u, v = np.meshgrid((np.arange(w)+.5)/w, (np.arange(h)+.5)/h); a = (u-.5)*2*np.pi; t = v*np.pi; return np.stack([np.cos(a)*np.sin(t), np.cos(t), np.sin(a)*np.sin(t)], -1).reshape(-1, 3), np.sin(t).ravel()
AS = [0, .06, .14, .28, .45, .70, 1.]; niv = [ar(e, 1024, 512), ar(e, 512, 256)]; f = ar(e, 256, 128); fd, fp = dirs(256, 128); F = f.reshape(-1, 3)
for i in range(2, 7):
    w, h = 1024 >> i, 512 >> i; d, _ = dirs(w, h); a2 = AS[i]**4; o = np.zeros((w*h, 3), np.float32)
    for j in range(0, w*h, 1024):
        c = np.clip(d[j:j+1024]@fd.T, -1, 1); nh2 = (1+c)/2; g = a2/((nh2*(a2-1)+1)**2)*np.maximum(c, 0)*fp; o[j:j+1024] = g@F/g.sum(1, keepdims=True)
    niv.append(o.reshape(h, w, 3).astype(np.float32))
def e5(a):
    a = np.clip(a, 0, 65408); m = a.max(-1); x = np.maximum(-16, np.floor(np.log2(np.maximum(m, 1e-20))))+16; den = 2.**(x-24); up = np.floor(m/den+.5) == 512; x = x+up; den = 2.**(x-24); r = np.floor(a/den[..., None]+.5).astype(np.uint32); return r[..., 0] | r[..., 1] << 9 | r[..., 2] << 18 | x.astype(np.uint32) << 27
with open(f'{SAL}/cielo.bin', 'wb') as s: [s.write(e5(a).astype('<u4').tobytes()) for a in niv]
# luz de alrededor sobre una superficie mate: nueve armonicos, ya divididos por pi
dd, w_ = dirs(256, 128); w_ = w_*(np.pi/128)*(2*np.pi/256); x, y, zc = dd.T
Y = np.stack([.282095+0*x, .488603*y, .488603*zc, .488603*x, 1.092548*x*y, 1.092548*y*zc, .315392*(3*zc*zc-1), 1.092548*x*zc, .546274*(x*x-y*y)]); A = np.array([1]+[2/3]*3+[.25]*5)
print('armonicos', np.round(((Y*w_)@F)*A[:, None], 4).tolist())
print({f: os.path.getsize(f'{SAL}/{f}')//1024 for f in os.listdir(SAL)})
