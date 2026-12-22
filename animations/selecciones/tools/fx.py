# Atlas de efectos 8x8 para el motor: simulación de fluidos 3D propia (numba) y luz por absorción desde tres lados.
# Uso: python fx.py humo|llama|vaho|cohete [salida.webp]
import sys, time, numpy as np, scipy.fft as fft
from numba import njit, prange
from PIL import Image
NX, NY, NZ, CELL = 160, 72, 160, 256
F = np.float32

@njit(parallel=True, fastmath=True, cache=True)
def advect(q, u, v, w, dt):
    nx, ny, nz = q.shape; out = np.empty_like(q)
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                x = min(max(i - dt*u[i,j,k], 0.), nx-1.001); y = min(max(j - dt*v[i,j,k], 0.), ny-1.001); z = min(max(k - dt*w[i,j,k], 0.), nz-1.001)
                a, b, c = int(x), int(y), int(z); x -= a; y -= b; z -= c
                out[i,j,k] = ((q[a,b,c]*(1-z)+q[a,b,c+1]*z)*(1-y)+(q[a,b+1,c]*(1-z)+q[a,b+1,c+1]*z)*y)*(1-x)+((q[a+1,b,c]*(1-z)+q[a+1,b,c+1]*z)*(1-y)+(q[a+1,b+1,c]*(1-z)+q[a+1,b+1,c+1]*z)*y)*x
    return out

@njit(parallel=True, fastmath=True, cache=True)
def clampmc(q, q1, q2, u, v, w, dt):   # corrección de MacCormack con límites: conserva el detalle fino
    nx, ny, nz = q.shape; out = np.empty_like(q)
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                a = int(min(max(i - dt*u[i,j,k], 0.), nx-1.001)); b = int(min(max(j - dt*v[i,j,k], 0.), ny-1.001)); c = int(min(max(k - dt*w[i,j,k], 0.), nz-1.001))
                lo = 1e9; hi = -1e9
                for d in range(2):
                    for e in range(2):
                        for f in range(2):
                            s = q[a+d,b+e,c+f]; lo = min(lo, s); hi = max(hi, s)
                out[i,j,k] = min(max(q1[i,j,k] + .5*(q[i,j,k]-q2[i,j,k]), lo), hi)
    return out

def mac(q, U, dt):
    a = advect(q, *U, dt); return clampmc(q, a, advect(a, *U, -dt), *U, dt)

KX, KY, KZ = np.meshgrid(2*np.pi*np.fft.fftfreq(NX), 2*np.pi*np.fft.fftfreq(NY), 2*np.pi*np.fft.rfftfreq(NZ), indexing='ij')
K2 = KX**2+KY**2+KZ**2; K2[K2 < 1e-9] = 1e9
LOW = np.exp(-(np.where(K2 > 1e8, 0, K2)/(2.3**2))**4).astype(F)   # quita el damero de la frecuencia más alta
KX, KY, KZ, K2 = (a.astype(F) for a in (KX, KY, KZ, K2))
def project(U, grow=None):   # grow: divergencia deseada (gas que se expande)
    h = [fft.rfftn(a, workers=4)*LOW for a in U]; d = KX*h[0]+KY*h[1]+KZ*h[2]
    if grow is not None: d = d+1j*fft.rfftn(grow, workers=4)
    d = d/K2
    return [fft.irfftn(a-k*d, s=(NX, NY, NZ), workers=4).astype(F) for a, k in zip(h, (KX, KY, KZ))]

@njit(parallel=True, fastmath=True, cache=True)
def confine(u, v, w, eps, dt):
    nx, ny, nz = u.shape; ox = np.zeros_like(u); oy = np.zeros_like(u); oz = np.zeros_like(u); m = np.zeros_like(u)
    for i in prange(1, nx-1):
        for j in range(1, ny-1):
            for k in range(1, nz-1):
                ox[i,j,k] = .5*(w[i,j+1,k]-w[i,j-1,k]-v[i,j,k+1]+v[i,j,k-1]); oy[i,j,k] = .5*(u[i,j,k+1]-u[i,j,k-1]-w[i+1,j,k]+w[i-1,j,k]); oz[i,j,k] = .5*(v[i+1,j,k]-v[i-1,j,k]-u[i,j+1,k]+u[i,j-1,k])
                m[i,j,k] = (ox[i,j,k]**2+oy[i,j,k]**2+oz[i,j,k]**2)**.5
    for i in prange(2, nx-2):
        for j in range(2, ny-2):
            for k in range(2, nz-2):
                a = m[i+1,j,k]-m[i-1,j,k]; b = m[i,j+1,k]-m[i,j-1,k]; c = m[i,j,k+1]-m[i,j,k-1]; l = (a*a+b*b+c*c)**.5+1e-5; a /= l; b /= l; c /= l
                u[i,j,k] += dt*eps*(b*oz[i,j,k]-c*oy[i,j,k]); v[i,j,k] += dt*eps*(c*ox[i,j,k]-a*oz[i,j,k]); w[i,j,k] += dt*eps*(a*oy[i,j,k]-b*ox[i,j,k])

X, Y, Z = np.meshgrid(np.arange(NX, dtype=F), np.arange(NY, dtype=F), np.arange(NZ, dtype=F), indexing='ij')
edge = lambda a, n, s: np.clip(np.minimum(a, n-1-a)/s, 0, 1)
WALL = (edge(X, NX, 12)*edge(Y, NY, 8)*np.clip(Z/4, 0, 1)).astype(F)
TOP = (WALL*np.clip((NZ-6-Z)/26, 0, 1)**.12).astype(F)   # techo abierto: el humo se disipa, no se aplasta
rs = np.random.default_rng(11)
def noise(s):   # ruido suave normalizado
    h = fft.rfftn(rs.standard_normal((NX, NY, NZ)).astype(F), workers=4); n = fft.irfftn(h*np.exp(-K2*np.float32(s*s)/2), s=(NX, NY, NZ), workers=4).astype(F); return n/n.std()

def shade(d, k, g=.0):   # transmitancia desde izquierda, derecha y detrás; cámara mirando a +Y
    c = lambda a, ax: np.cumsum(a, axis=ax)-a*.5
    tl = np.exp(-k*c(d, 0)); tr = np.exp(-k*c(d[::-1], 0))[::-1]; tb = np.exp(-k*c(d[:, ::-1], 1))[:, ::-1]
    tv = np.exp(-k*(np.cumsum(d, axis=1)-d)); a = (1-np.exp(-k*d))*tv
    amb = .10
    return [np.sum(a*(amb+(1-amb)*(.75*t+.25*np.sqrt(t))), axis=1) for t in (tl, tr, tb)]+[np.sum(a, axis=1)], a, tv

SOFT = np.clip((NZ-6-Z)/44, 0, 1)*edge(X, NX, 30)*np.clip((Z+4)/8, 0, 1); SOFT = (SOFT*SOFT*(3-2*SOFT)).astype(F)   # el humo nunca toca el borde de la celda
BALL = np.clip((78-np.sqrt((X-NX/2)**2+(Z-74)**2))/34, 0, 1); BALL = (BALL*BALL*(3-2*BALL)).astype(F)
def cell(ch): # a imagen: arriba = +Z
    im = np.stack([c.T[::-1] for c in ch], -1); return np.stack([np.asarray(Image.fromarray(im[..., i].astype(F)).resize((CELL, CELL), Image.BICUBIC)) for i in range(4)], -1)

def fluid(kind):
    U = [np.zeros((NX, NY, NZ), F) for _ in range(3)]; D = np.zeros((NX, NY, NZ), F); T = D.copy(); out = []; cx, cy = NX/2, NY/2
    n1, n2 = noise(3.), noise(7.); sub = 3
    if kind == 'humo':
        r = np.sqrt((X-cx)**2+(Y-cy)**2+(Z-58)**2); D = np.clip((15+4.5*n2+2.2*n1-r)/3, 0, 1).astype(F); T = D*.9
        m = [noise(6.) for _ in range(3)]; U = [((X-cx)*.05*D+1.5*m[0]*D).astype(F), ((Y-cy)*.05*D+1.1*m[1]*D).astype(F), ((Z-58)*.05*D+1.5*m[2]*D+.3*D).astype(F)]
    for f in range(64):
        for s in range(sub):
            t = f+s/sub; dt = 1.
            if kind == 'llama':
                on = np.clip(t/2, 0, 1)*np.clip((30-t)/5, 0, 1); r = np.sqrt((X-cx)**2+(Y-cy)**2)
                src = (np.clip((7.5+2.2*np.roll(n1, int(t*9), 2)-r)/2, 0, 1)*(Z < 13)*(Z > 3)).astype(F)*F(on)
                D = np.maximum(D, src); T = np.maximum(T, src*1.6); U[2] = U[2]*(1-src)+src*F(3.6); U[0] += src*F(.5*np.sin(t*1.7)); U[1] += src*F(.3*np.sin(t*2.3))
                buoy, cool, fade, eps = .05, .962, .984, .38
            elif kind == 'vaho':
                on = np.clip(t/3, 0, 1)*np.clip((16-t)/8, 0, 1); r = np.sqrt((Y-cy)**2+(Z-62)**2)
                src = (np.clip((5+1.2*np.roll(n1, int(t*7), 0)-r)/3, 0, 1)*(X < 24)*(X > 14)).astype(F)*F(on)
                D = np.maximum(D, src*.55); T = np.maximum(T, src*.35); U[0] = U[0]*(1-src)+src*F(2.7); U[2] += src*F(.25*np.sin(t*1.3)-.1)
                buoy, cool, fade, eps = .035, .985, .984, .22
            else: buoy, cool, fade, eps = .016, .985, .989, .26
            U[2] = U[2]+F(buoy)*T; confine(*U, eps, dt)
            U = [a*WALL for a in project(U, (F(.045*np.exp(-t/5))*D) if kind == 'humo' else None)]
            U = [mac(a, U, dt)*F(.997) for a in U]; D = np.maximum(mac(D, U, dt)*F(fade), 0)*TOP; T = np.maximum(mac(T, U, dt)*F(cool), 0)*TOP
        end = float(np.clip((63-f)/22, 0, 1))**1.3
        if kind == 'llama':
            heat = np.clip(T-.12, 0, None); smoke = D*SOFT*np.clip(1-T*1.2, 0, 1)*.5
            ch, a, tv = shade(smoke, .10); e = 1-np.exp(-np.sum(heat**1.6*tv, axis=1)*.075)
            al = np.maximum(ch[3]*end, np.clip(e*1.15, 0, 1)); out.append(cell([np.sqrt(e), ch[0]*end, ch[1]*end, al]))
        else:
            ch, _, _ = shade(D*BALL if kind == 'humo' else D, .16 if kind == 'humo' else .05); out.append(cell([c*end for c in ch]))
    return out

def firework():   # estrellas con rozamiento, gravedad, estela y chisporroteo
    S = 2; n = 210; N = CELL*S; g = rs.standard_normal((n, 3)); g /= np.linalg.norm(g, axis=1)[:, None]; sp = 1+.10*rs.standard_normal(n); br = rs.uniform(.6, 1, n); life = rs.uniform(.68, 1., n)
    pos = lambda t: (g*sp[:, None]*(1-np.exp(-3.1*t))[..., None, None] if np.ndim(t) else g*sp[:, None]*(1-np.exp(-3.1*t)))-np.array([0, 0, .30*t*t])
    from scipy.ndimage import gaussian_filter
    out = []
    for f in range(64):
        t = (f+.6)/64*1.15; head = np.zeros((N, N), F); trail = head.copy(); glit = head.copy()
        for k in range(70):
            tk = t-k*.0042
            if tk < 0: break
            p = pos(tk); a = br*np.clip((life*1.12-t)/.28, 0, 1)*np.exp(-k/22)
            q = 1.0+.10*p[:, 1]; x = (N/2+p[:, 0]*q*N*.415); y = (N*.47-p[:, 2]*q*N*.415); i = x.astype(int); j = y.astype(int); fx = x-i; fy = y-j
            ok = (i > 0) & (j > 0) & (i < N-2) & (j < N-2) & (a > .002)
            for dx in (0, 1):
                for dy in (0, 1):
                    wgt = a*np.where(dx, fx, 1-fx)*np.where(dy, fy, 1-fy); np.add.at(trail, (j[ok]+dy, i[ok]+dx), wgt[ok])
                    if k < 2: np.add.at(head, (j[ok]+dy, i[ok]+dx), wgt[ok]*2.4)
            if k > 12 and t > .32:
                sel = ok & (rs.random(n) < .10); np.add.at(glit, (j[sel], i[sel]), 1.7*np.exp(-k/45)*np.clip((1.1-t)/.3, 0, 1))
        flash = np.exp(-(t/.035)**2)*1.6; yy, xx = np.mgrid[0:N, 0:N]; r2 = ((xx-N/2)**2+(yy-N*.47)**2)/N**2
        head = gaussian_filter(head, 1.1)*3.2+gaussian_filter(head, 5)*3+flash*np.exp(-r2*160); trail = gaussian_filter(trail, .9)*.9+gaussian_filter(trail, 4)*.5; glit = gaussian_filter(glit, .8)*3
        c = [1-np.exp(-1.5*v.reshape(CELL, S, CELL, S).mean((1, 3))) for v in (head, trail, glit)]; out.append(np.stack([np.sqrt(v) for v in c]+[np.ones_like(c[0])], -1))
    return out

if __name__ == '__main__':
    kind = sys.argv[1]; t0 = time.time(); fr = firework() if kind == 'cohete' else fluid(kind)
    e = np.minimum(np.arange(CELL), np.arange(CELL)[::-1]); m = np.clip((np.minimum(e[:, None], e[None])-1)/10, 0, 1)[..., None]   # margen limpio entre celdas
    A = np.concatenate([np.concatenate([fr[r*8+c]*(np.concatenate([m, m, m, m*0+1], -1) if kind == 'cohete' else m) for c in range(8)], 1) for r in range(8)], 0)
    im = Image.fromarray((np.clip(A, 0, 1)*255+.5).astype('u1'), 'RGBA'); p = sys.argv[2] if len(sys.argv) > 2 else f'fx-{kind}.webp'
    q = 88
    while True:
        im.save(p, quality=q, alpha_quality=90, method=6, exact=True)
        import os
        if os.path.getsize(p) < 700_000 or q < 45: break
        q -= 7
    print(kind, round(time.time()-t0), 's', os.path.getsize(p)//1000, 'KB q', q)
    a = np.asarray(im.convert('RGBA')).astype(F)/255; bg = np.array([.03, .04, .07])
    if kind in ('llama', 'cohete'):
        h = a[..., 0:1]**2; col = np.array([1., .38, .07])*h*4+np.array([1., .75, .35])*np.clip(h-.45, 0, 1)*5 if kind == 'llama' else np.array([1., .9, .7])*h*3+np.array([1., .55, .15])*a[..., 1:2]**2*2+a[..., 2:3]**2*2
        L = bg*(1-a[..., 3:]*(.6 if kind == 'llama' else 0))+col+(a[..., 1:2]*np.array([.2, .22, .3]) if kind == 'llama' else 0)
    else: L = bg*(1-a[..., 3:])+a[..., 0:1]*np.array([1., .8, .6])*.8+a[..., 1:2]*np.array([.25, .4, .9])*.5+a[..., 2:3]*.15
    Image.fromarray((np.clip(1-np.exp(-L*1.6), 0, 1)**(1/2.2)*255).astype('u1')).save(f'/tmp/fx-{kind}.jpg', quality=88)
