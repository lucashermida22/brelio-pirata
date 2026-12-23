"""Hornea agua.bin: dónde y cuándo golpea el dragón cada trozo de la cortina, con qué velocidad sale,
hilos que escurren, bulto del dragón para su sombra y sol que deja pasar la montaña.
Uso: python3 agua_hornea.py dragon.glb plano.json relieve.bin valle.json agua.bin"""
import sys, json, struct, gzip
import numpy as np
from scipy import ndimage as nd
from agua_dragon import Dragon
glb, plano, relieve, valle, salida = sys.argv[1:6]
D = Dragon(glb, plano); pl = D.pl; V = json.load(open(valle)); rng = np.random.default_rng(3)
G, K = 9.81, .25                       # gravedad y freno del aire de la cortina (1/s)
C = V['cascadas'][0]; X0, X1 = C['x']-C['ancho']/2-2, C['x']+C['ancho']/2+2
YL, ZL = C['y'], C['z']
tau_a = np.linspace(0, 12, 6001); fall = lambda s: G/K*(s-(1-np.exp(-K*s))/K)
tau = lambda y: np.interp(YL-y, fall(tau_a), tau_a)
VZ = 5.4*K/(1-np.exp(-K*tau(74.)))      # sale del labio hacia delante y pasa por z = -424,6 a y = 74, como la cortina en volumen del motor
zc = lambda s: ZL+VZ*(1-np.exp(-K*s))/K
r = np.array(pl['ritmo']); TW = np.r_[0, np.cumsum((r[1:]+r[:-1])/60)]   # reloj del agua, 30 por segundo
tw = lambda t: np.interp(t, np.arange(361)/30, TW); inv = lambda w: np.interp(w, TW, np.arange(361)/30)
# --- golpes -------------------------------------------------------------------------------------
NX, NS = 256, 512; w0, w1 = tw(3.3), tw(7.2); ys = np.arange(64., 92., .1); ts = tau(ys)
S0, S1 = w0-ts.max()-.05, w0-ts.max()+1.5; ds = (S1-S0)/NS
golpe = np.full((NS, NX), np.inf, np.float32); vel = np.zeros((NS, NX, 3), np.float32)
xs = X0+(np.arange(NX)+.5)*(X1-X0)/NX
T = D.T; bar = rng.dirichlet([1, 1, 1], 3).astype(np.float32)
paso = .008; ant = D.malla(inv(w0)); w = w0
while w < w1:
    w += paso; m = D.malla(inv(w)); v = (m-ant)/paso; ant = m
    tz = m[T]; cz = tz[:, :, 2].mean(1); cerca = np.abs(cz+424.6) < 3
    if cz.min() > -421.5: break
    if not cerca.any(): continue
    tz = tz[cerca]; tv = v[T[cerca]]; n = np.cross(tz[:, 1]-tz[:, 0], tz[:, 2]-tz[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-9
    for b in bar:
        p = np.einsum('i,nij->nj', b, tz); q = np.einsum('i,nij->nj', b, tv); s = tau(p[:, 1]); ok = np.abs(p[:, 2]-zc(s)) < .55
        p, q, nn, s = p[ok], q[ok], n[ok], s[ok]
        ix = ((p[:, 0]-X0)/(X1-X0)*NX).astype(int); js = ((w-s-S0)/ds).astype(int); g = (ix >= 0) & (ix < NX) & (js >= 0) & (js < NS)
        p, q, nn, s, ix, js = (a[g] for a in (p, q, nn, s, ix, js))
        vw = np.stack([0*s, -G/K*(1-np.exp(-K*s)), VZ*np.exp(-K*s)], 1); u = vw-q
        nn = nn*np.where((nn*u).sum(1) > 0, -1, 1)[:, None]; un = -(nn*u).sum(1, keepdims=True); ut = u+nn*un
        c = m[::50].mean(0); ro = np.c_[p[:, 0]-c[0], p[:, 1]-c[1]+.6, 0*s]; ro /= np.linalg.norm(ro, axis=1, keepdims=True)+1e-6
        sal = q*np.array([.8, .8, .46])+ut*.6+un*(.32*nn+.42*ro)
        for dx in (0, 1):
            a, bb = np.clip(ix+dx, 0, NX-1), js; nuevo = golpe[bb, a] > w
            golpe[bb[nuevo], a[nuevo]] = w; vel[bb[nuevo], a[nuevo]] = sal[nuevo]
print('golpeado %.0f%%' % (100*np.isfinite(golpe).mean()), 'vz0 %.2f' % VZ, 's', S0, S1, 'fin', inv(w))
# huecos sueltos y borde: el agua vecina recibe el empujón más tarde y más flojo
dy = 29*ds; dx = (X1-X0)/NX
dist, (iy, ix) = nd.distance_transform_edt(~np.isfinite(golpe), (dy, dx), return_indices=True)
yy, xx = np.mgrid[:NS, :NX]; tg = golpe[iy, ix]+dist/22; vg = vel[iy, ix]
em = S0+(yy+.5)*ds; s = np.maximum(tg-em, .05); vw = np.stack([0*s, -G/K*(1-np.exp(-K*s)), VZ*np.exp(-K*s)], -1)
f = np.exp(-(dist/1.7)**1.4)[..., None]; vg = vg*f+vw*(1-f)
vive = (dist < 5.5) & (s < 9)
suave = lambda a: nd.gaussian_filter(a, (2.2, 1.3))
for i in range(3): vg[..., i] = suave(vg[..., i])
print('vel salida p5/50/95', np.percentile(vg[vive], [5, 50, 95], axis=0).round(1).tolist())
tq = np.where(vive, np.clip((tg-w0)/1.6*65000, 0, 65000), 65535).astype('<u2'); vq = np.clip(np.round(vg/60*127), -127, 127).astype(np.int8)
# --- hilos ---------------------------------------------------------------------------------------
P = D.P; ala = np.zeros(len(P), bool); ala[np.unique(T[D.ala])] = True; el = []
for lado in (-1, 1):
    I = np.where(ala & (P[:, 0]*lado > 1.2))[0]; b = np.floor(np.abs(P[I, 0])/.075).astype(int)
    for k in np.unique(b): J = I[b == k]; el.append(J[P[J, 2].argmin()])
NALA = len(el)
cu = np.where(~ala)[0]; abajo = cu[np.argsort(P[cu, 1]+rng.random(len(cu))*1.6)[:6000]]; el += list(rng.choice(abajo, 130, False)); el += list(rng.choice(np.where(ala)[0], 90, False))
cab = np.where(P[:, 2] > P[:, 2].max()-2.6)[0]; el += list(rng.choice(cab, 40, False)); el = np.array(el)
TH = np.arange(3.5, 8.51, 1/30); cam = np.stack([D.malla(t)[el] for t in TH])
# --- bulto ---------------------------------------------------------------------------------------
A = P[T]; ar = np.linalg.norm(np.cross(A[:, 1]-A[:, 0], A[:, 2]-A[:, 0]), axis=1); tri = rng.choice(len(T), 480, p=ar/ar.sum()); BT = np.arange(1.5, 8.51, 1/15)
bul = np.stack([D.malla(t)[T[tri]].mean(1) for t in BT])
O = np.array([-18., 74., -420.]); q16 = lambda a: np.clip(np.round((a-O)*400), -32767, 32767).astype('<i2')
# --- sol de la montaña ----------------------------------------------------------------------------
H = np.fromfile(relieve, '<f4').reshape(2048, 2048); cj = V['caja']; sd = np.array(V['sol']['dir']); sd /= np.linalg.norm(sd)
LO, HI = np.array([-60., 0., -462.]), np.array([24., 190., -350.]); N3 = (42, 64, 48)
g = np.stack(np.meshgrid(*[LO[i]+(np.arange(N3[i])+.5)*(HI[i]-LO[i])/N3[i] for i in range(3)], indexing='ij'), -1).reshape(-1, 3); cl = np.full(len(g), 9.)
for d in np.r_[np.arange(6, 60, 1.5), np.arange(60, 700, 5)]:
    p = g+sd*d; h = nd.map_coordinates(H, [(p[:, 2]-cj[1])/(cj[3]-cj[1])*2048-.5, (p[:, 0]-cj[0])/(cj[2]-cj[0])*2048-.5], order=1, mode='nearest'); cl = np.minimum(cl, (p[:, 1]-h)/(.012*d+1.2))
sol = (np.clip(cl*.5+.5, 0, 1)*255).astype(np.uint8).reshape(N3).transpose(2, 1, 0)
print('sol medio en la cortina', sol[14:18].mean(axis=(0, 2))[::6].round())
# --- fichero ----------------------------------------------------------------------------------------
B = {'golpe': tq, 'vel': vq, 'hilos': np.diff(q16(cam).astype(np.int32), axis=0, prepend=0).astype('<i2').transpose(2, 1, 0), 'bulto': np.diff(q16(bul).astype(np.int32), axis=0, prepend=0).astype('<i2').transpose(2, 1, 0), 'sol': sol}
cab = {'g': G, 'k': K, 'vz': VZ, 'labio': [C['x'], YL, ZL], 'ancho': C['ancho'], 'x': [X0, X1], 's': [S0, S1], 'w': [w0, 1.6], 'vmax': 60, 'origen': O.tolist(), 'q': 400,
       'reloj': TW.round(5).tolist(), 'hilos_ala': int(NALA), 'hilos_t': [3.5, 30], 'bulto_t': [1.5, 15], 'sol_lo': LO.tolist(), 'sol_hi': HI.tolist(), 'bloques': {}}
o = 0; cuerpo = b''
for k, a in B.items():
    d = a.tobytes(); d += b'\0'*(-len(d) % 4); cab['bloques'][k] = {'o': o, 'n': a.size, 'tipo': a.dtype.str, 'forma': list(a.shape)}; cuerpo += d; o += len(d); print(k, a.shape, len(d)//1024, 'KB ->', len(gzip.compress(d))//1024)
h = json.dumps(cab, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4)
z = gzip.compress(struct.pack('<I', len(h))+h+cuerpo, 9); open(salida, 'wb').write(z); print('total', len(z)//1024, 'KB')
from PIL import Image
im = np.where(vive, (tg-w0)/1.6, 0); Image.fromarray(np.hstack([(np.clip(im, 0, 1)*255), np.clip(vg[..., 0]*4+128, 0, 255), np.clip(vg[..., 1]*3+128, 0, 255), np.clip(vg[..., 2]*4+100, 0, 255)]).astype(np.uint8)).save('/tmp/golpe.png')
