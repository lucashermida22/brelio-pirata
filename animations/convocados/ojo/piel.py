"""Ojo del dragon en primer plano: mapas de la piel y del iris. Unidades: radio del globo = 1.
Uso: python3 piel.py PX_POR_UNIDAD  -> piel.npz, iris.npz"""
import sys, time, numpy as np
from numba import njit, prange
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, zoom
S = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 500
X0, X1, Y0, Y1 = -2.7, 2.7, -1.6, 1.6
W, H = int((X1-X0)*S), int((Y1-Y0)*S)
T = time.time()
def dice(*a): print(f'{time.time()-T:5.1f}', *a, flush=True)

@njit(cache=True)
def _h(i, j, s):
    n = (i*374761393 + j*668265263 + s*1274126177) & 0xffffffff
    n = ((n ^ (n >> 13))*1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff)/65535.
@njit(parallel=True, cache=True)
def ruido(x, y, f, s, oct, g):
    o = np.empty(x.shape, np.float32)
    for r in prange(x.shape[0]):
        for c in range(x.shape[1]):
            a, F, t = 1., f, 0.
            for k in range(oct):
                u, v = x[r, c]*F+17.3*k, y[r, c]*F-9.1*k
                i, j = int(np.floor(u)), int(np.floor(v)); u -= i; v -= j
                U, V = u*u*u*(u*(u*6-15)+10), v*v*v*(v*(v*6-15)+10)
                q = 0.
                for di in range(2):
                    for dj in range(2):
                        an = 6.2831853*_h(i+di, j+dj, s+k)
                        q += (np.cos(an)*(u-di)+np.sin(an)*(v-dj))*(U if di else 1-U)*(V if dj else 1-V)
                t += a*q*1.5; a *= g; F *= 2.03
            o[r, c] = t
    return o
N = lambda x, y, f, s, o=4, g=.5: ruido(x.astype(np.float32), y.astype(np.float32), float(f), s, o, g)
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
mix = lambda a, b, t: a + (b-a)*t

def parpados(x, ab=1.):
    """borde de arriba y de abajo; comisura delantera (x<0) mas baja"""
    t = np.clip((x+1.0)/1.96, 0, 1)
    eje = mix(-.16, .07, t) - .03*np.sin(t*np.pi)
    arr = np.where((t > 0) & (t < 1), .66*np.power(np.maximum(np.sin(np.pi*np.power(t, .90)), 0), .72), 0)
    aba = np.where((t > 0) & (t < 1), .50*np.power(np.maximum(np.sin(np.pi*np.power(t, 1.08)), 0), .80), 0)
    return eje+arr*ab, eje-aba*ab

@njit(cache=True)
def siembra(R, x0, y0, S, x1, y1, n, sem, fijos, fr):
    np.random.seed(sem); rm = .018; G = rm/1.42
    gw, gh = int((x1-x0)/G)+2, int((y1-y0)/G)+2
    g = -np.ones((gh, gw), np.int32); P = np.empty((400000, 3), np.float32); k = 0
    for i in range(len(fijos)):
        P[k, 0], P[k, 1], P[k, 2] = fijos[i, 0], fijos[i, 1], fr[i]
        g[int((P[k, 1]-y0)/G), int((P[k, 0]-x0)/G)] = k; k += 1
    for it in range(n):
        esc = 1.75 if it < n*.12 else (1.25 if it < n*.4 else .82)
        x, y = x0+np.random.random()*(x1-x0), y0+np.random.random()*(y1-y0)
        r = R[min(int((y1-y)*S), R.shape[0]-1), min(int((x-x0)*S), R.shape[1]-1)]
        if r <= 0: continue
        r = max(r*esc*np.exp(.22*np.random.randn()), rm)
        gi, gj = int((y-y0)/G), int((x-x0)/G); m = int(r*1.9/G)+1; ok = True
        for a in range(max(0, gi-m), min(gh, gi+m+1)):
            for b in range(max(0, gj-m), min(gw, gj+m+1)):
                q = g[a, b]
                if q >= 0 and (P[q, 0]-x)**2+(P[q, 1]-y)**2 < ((r+P[q, 2])*.5)**2: ok = False; break
            if not ok: break
        if ok: P[k, 0], P[k, 1], P[k, 2] = x, y, r; g[gi, gj] = k; k += 1
    return P[:k].copy()

@njit(parallel=True, cache=True)
def celdas(x, y, idx, P, A, K):
    """distancia al borde de la celda, con la junta redondeada; radio de cada una y direccion de estiron"""
    n = x.size; d = np.empty(n, np.float32); q = np.empty(n, np.int32); u = np.empty(n, np.float32); v = np.empty(n, np.float32)
    for i in prange(n):
        b = 1e9; w = 0
        for k in range(K):
            j = idx[i, k]; dx, dy = x[i]-P[j, 0], y[i]-P[j, 1]
            a, c = dx*A[j, 0]+dy*A[j, 1], (-dx*A[j, 1]+dy*A[j, 0])*A[j, 2]
            e = (a*a+c*c) - (P[j, 2]*.5)**2
            if e < b: b = e; w = j
        s = 0.; t = P[w, 2]*.10
        for k in range(K):
            j = idx[i, k]
            if j == w: continue
            dx, dy = x[i]-P[j, 0], y[i]-P[j, 1]
            a, c = dx*A[j, 0]+dy*A[j, 1], (-dx*A[j, 1]+dy*A[j, 0])*A[j, 2]
            e = (a*a+c*c) - (P[j, 2]*.5)**2
            D = np.sqrt((P[j, 0]-P[w, 0])**2+(P[j, 1]-P[w, 1])**2)
            s += np.exp(-min((e-b)/(2*D)/t, 60.))
        d[i] = -t*np.log(s+1e-30); q[i] = w
        u[i] = (x[i]-P[w, 0])/P[w, 2]; v[i] = (y[i]-P[w, 1])/P[w, 2]
    return d, q, u, v

def haz_piel():
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); x = X0+(x+.5)/S; y = Y1-(y+.5)/S
    # borde con pequenas ondas, que un parpado no es una curva limpia
    xo = x+.010*N(x, y, 4, 91, 2); yo = y+.016*N(x, y, 5, 92, 3)
    u, l = parpados(xo); dentro = (yo < u) & (yo > l) & (xo > -1) & (xo < .96)
    d = (edt(~dentro)-edt(dentro)).astype(np.float32)/S; d = gf(d, .006*S)
    gy, gx = np.gradient(gf(d, .03*S)); m = np.hypot(gx, gy)+1e-9; gx, gy = gx/m, -gy/m   # hacia fuera
    arriba = ss(-.35, .35, y-.02*x)
    dice('forma')
    # tamano de escama por zona
    n1 = N(x, y, 1.3, 5, 3)
    ceja = ss(.55, .95, d)*ss(.35, .8, y)*(1-.5*ss(1.2, 2.2, np.abs(x-.1)))
    R = .050+.050*ss(.10, .55, d)+.075*ss(.5, 1.3, d)+.17*ceja
    R *= np.exp(.30*n1); R *= 1-.38*ss(.30, .40, d)*(1-ss(.46, .58, d))*arriba
    R[d < .105] = 0
    # hilera del borde del parpado
    c = np.argwhere(np.abs(d-.052) < .6/S); px, py = X0+(c[:, 1]+.5)/S, Y1-(c[:, 0]+.5)/S
    o = np.argsort(np.arctan2(py, px)); px, py = px[o], py[o]
    rng = np.random.default_rng(4); fij = [(px[0], py[0])]; fr = [.09]; r = .09
    for a, b in zip(px, py):
        if np.hypot(a-fij[-1][0], b-fij[-1][1]) > r and np.hypot(a-fij[0][0], b-fij[0][1]) > .05: fij.append((a, b)); r = rng.uniform(.062, .118); fr.append(r)
    fij = np.array(fij, np.float32); fr = np.array(fr, np.float32)
    P = siembra(R.astype(np.float32), X0, Y0, S, X1, Y1, 900000, 3, fij, fr); dice('escamas', len(P))
    # celdas estiradas a lo largo del parpado
    ii = np.clip(((Y1-P[:, 1])*S).astype(int), 0, H-1); jj = np.clip(((P[:, 0]-X0)*S).astype(int), 0, W-1)
    k = 1+.55*np.exp(-np.maximum(d[ii, jj]-.1, 0)/.35)*np.clip(1+.5*rng.normal(size=len(P)), .1, 2); k[:len(fij)] = .8
    A = np.stack([-gy[ii, jj], gx[ii, jj], k], 1).astype(np.float32)
    wx = x+.011*N(x, y, 9, 21, 3)+.004*N(x, y, 40, 23, 2); wy = y+.011*N(x, y, 9, 22, 3)+.004*N(x, y, 40, 24, 2)
    pts = np.stack([wx.ravel(), wy.ravel()], 1); K = 10
    idx = cKDTree(P[:, :2]).query(pts, K, workers=4)[1].astype(np.int32); dice('vecinos')
    e, q, cu, cv = (a.reshape(H, W) for a in celdas(pts[:, 0], pts[:, 1], idx, P, A, K)); del idx, pts
    n = len(P); r = P[:, 2][q]; al = lambda s: np.random.default_rng(s).random(n).astype(np.float32)[q]
    dice('celdas')
    # --- relieve de cada escama
    e = np.maximum(e, 0); ancho = .09+.16*al(1)**2; t = np.clip(e/(r*ancho), 0, 1)
    perfil = np.sqrt(1-(1-t)**2)                                   # hombro redondo
    tapa = np.clip(1-(cu*cu+cv*cv)*2.6, 0, 1)
    junta = np.exp(-(e/(.004+.030*r*al(13)))**2)
    h = r*(.09+.13*al(2)**1.5)*perfil*(.70+.30*tapa)
    h += r*.10*((al(3)-.5)*cu+(al(4)-.5)*cv)*t                      # cada una inclinada a su manera
    h += np.minimum(r, .11)*.13*N(x, y, 9, 31, 3)*t                                  # bollos
    grande = ss(.13, .24, r)*.8
    # arrugas finas de la piel: dos familias que se cruzan, mas juntas en el parpado
    s1, s2 = gx*x+gy*y, -gy*x+gx*y
    def arr(f, s, ang, w):
        ca, sa = np.cos(ang), np.sin(ang); a = (x*ca+y*sa); b = (-x*sa+y*ca)
        z = N(a*.32+.02*N(x, y, 6, s+3, 2), b, f, s, 2, .55); return np.exp(-np.abs(z)/w)
    fino = .5*arr(46, 41, .5, .055)+.5*arr(52, 42, -.75, .055)+.35*arr(60, 43, 1.5, .05)
    zona = .45+.55*ss(-.25, .35, N(x, y, 3.1, 44, 3))
    h -= .0060*fino*zona*(1-.35*grande)
    med = arr(15, 46, .35, .06)*ss(0, .3, N(x, y, 2.4, 47, 2)+.05)+.8*arr(19, 48, -.9, .05)*ss(.05, .35, N(x, y, 2.9, 49, 2))
    h -= .012*med*(.4+.6*ss(1.1, .2, d))
    # grietas anchas en las placas grandes
    gr = np.exp(-np.abs(N(x+.03*N(x, y, 7, 52, 2), y, 7.5, 51, 3))/.022)*ss(.1, .4, N(x, y, 2.3, 53, 2)+.25)*grande
    h -= .008*gr
    # poros y grano
    poro = N(x, y, 95, 61, 2, .6); poro = ss(.22, .55, poro)*ss(-.2, .3, N(x, y, 6, 62, 2))*t
    h -= .0030*poro; grano = N(x, y, 150, 63, 3, .65); h += .0011*grano
    # granulos sueltos en las juntas anchas
    gn = ss(.0, .5, N(x, y, 58, 64, 2))*junta; h += .004*gn
    # piel levantada: borde de muda en algunas
    mu = ss(.62, .70, al(8))*ss(.02, .08, N(x, y, 14, 71, 3)+.05)*t; h += .0022*mu
    dice('relieve')
    # --- pliegues grandes, a lo largo del parpado
    dw = d+.045*N(x, y, 2.6, 81, 3)+.015*N(x, y, 9, 82, 2)
    ang = np.arctan2(y, x)
    def pliegue(c, w, a, s, lo=-.25, hi=.25):
        k = ss(lo, hi, N(np.cos(ang)*1.6, np.sin(ang)*1.6+d*.4, 1.5, s, 2)+.12); z = (dw-c)/w
        return a*k*(-np.exp(-np.abs(z)**1.3)+.45*np.exp(-((z-1.6)/1.3)**2)+.35*np.exp(-((z+1.7)/1.3)**2))
    B = pliegue(.165, .014, .034, 11)+pliegue(.235, .015, .040, 12)+pliegue(.320, .018, .045, 13)+pliegue(.62, .03, .055, 15)*(1-arriba)+pliegue(.80, .035, .06, 16)*(1-arriba)+pliegue(.50, .024, .055, 17)*(1-arriba)
    B += arriba*(-.10*np.exp(-((dw-.42)/.055)**2))                  # surco del parpado de arriba
    # --- forma general
    rr = np.sqrt(x*x+y*y); globo = np.where(rr < .94, np.sqrt(np.maximum(1-rr*rr, 0)), .34-(rr-.94)*1.6)
    cara = .30-.10*rr+.10*x*0
    cara += .62*np.exp(-(((y-1.12-.10*x)/.36)**2+((x-.05)/1.35)**4))   # ceja
    cara += .16*np.exp(-(((y+1.05)/.34)**2+((x+.1)/1.3)**4))           # bolsa de abajo
    cara += .10*N(x, y, .8, 83, 2)
    kk = .11; suave = kk*np.logaddexp(np.minimum(globo, 1)/kk, cara/kk)
    labio = np.sqrt(np.clip(1-(1-np.clip(d/.050, 0, 1))**2, 0, 1))
    z = suave+.075*labio+B+h*ss(.004, .035, d)
    z = np.where(d > 0, z, suave+d*7-.0)
    dice('forma grande')
    # --- color: oliva y ocre apagados, juntas oscuras con mugre, canto gastado
    C = lambda h: np.array([int(h[i:i+2], 16)/255. for i in (0, 2, 4)])**2.2
    m1 = ss(-.5, .5, N(x, y, 1.7, 101, 4)+.5*(al(5)-.5)); m2 = ss(-.35, .45, N(x, y, 3.3, 102, 4)+.55*(al(6)-.5))
    base = mix(C('2c3029'), C('66614a'), m1[..., None]); base = mix(base, C('443424'), (.50*m2)[..., None])
    base = mix(base, C('8b8064'), (.40*ss(.45, .95, al(7))*t)[..., None])
    base *= (.55+.75*al(9))[..., None]*np.exp(.45*N(x, y, 1.1, 110, 3))[..., None]
    man = ss(.02, .42, N(x, y, 13, 103, 4)+.12*(al(10)-.5)); base = mix(base, C('24211a'), (.62*man)[..., None])
    base *= np.exp(.30*N(x, y, 34, 104, 4, .6))[..., None]
    cano = np.exp(-((t-.75)/.25)**2)*ss(-.1, .5, N(x, y, 5, 105, 3)); base = mix(base, C('b4a98c'), (.30*cano)[..., None])
    mug = np.clip(junta*(.35+.65*ss(-.35, .3, N(x, y, 5, 109, 3)))+.35*med+.35*fino*zona+.8*gr+.5*poro, 0, 1)
    base = mix(base, mix(C('17130e'), C('4a3a28'), ss(-.3, .4, N(x, y, 4, 106, 3))[..., None]), (.80*mug)[..., None])
    polvo = ss(.05, .5, N(x, y, 2.2, 107, 5)+.25*N(x, y, 25, 108, 3))*(1-.6*junta); base = mix(base, C('9b8e74'), (.20*polvo)[..., None])
    fila = ss(0, .012, d)*(1-ss(.05, .12, d)); base = mix(base, C('1c1814'), (.72*fila*(.75+.25*al(12)))[..., None])
    rosa = np.exp(-(d/.012)**2); base = mix(base, C('4a2a22'), (.6*rosa)[..., None])
    # --- rugosidad: cada escama la suya; cantos pulidos, polvo mate, borde mojado
    rg = .50+.20*(al(11)-.5)+.14*N(x, y, 8, 111, 4)+.10*N(x, y, 70, 112, 3)-.08*cano+.20*mug+.16*polvo+.08*mu-.16*ss(.0, .5, N(x, y, 2.0, 113, 4))
    moj = np.exp(-(np.maximum(d, 0)/.040)**2); rg = mix(rg, .13, moj*.85)
    fina = np.exp(-np.maximum(d, 0)/.10)
    agua = np.clip(ss(-.25, .35, N(x, y, 2.4, 121, 4)+.35*(al(14)-.5))*(.55+.45*junta)*(1-.5*polvo), 0, 1)
    np.savez('piel.npz', base=np.maximum(suave, -.5).astype(np.float32), z=z.astype(np.float32), d=d, agua=agua.astype(np.float32), col=np.clip(base, 0, 1).astype(np.float32), rug=np.clip(rg, .08, .95).astype(np.float32), moj=moj.astype(np.float32), fina=fina.astype(np.float32), caja=np.array([X0, X1, Y0, Y1, S]))
    dice('piel')

def haz_iris(n=2048, R=1.0):
    """plano del iris, |x|<R: relieve y color, pupila de rendija"""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); x = (x+.5)/n*2-1; y = 1-(y+.5)/n*2; x *= R; y *= R
    q = .62; w = .105*np.power(np.clip(1-(np.abs(y)/q)**2.0, 0, 1), .85)
    w = w*(1+.10*N(y*0+3, y, 9, 201, 3))+.006*N(x*0+np.sign(x), y, 26, 202, 3)*(w > .004)
    pd = np.abs(x+.008*N(x*0, y, 3, 203, 2))-w; fin = np.abs(y)-q
    pd = np.where(fin > 0, np.hypot(np.maximum(pd, 0), fin), pd); pd = gf(pd, 2)
    r = np.hypot(x, y); rho = np.clip(pd/(pd+np.maximum(.93-r, 1e-3)), 0, 1)
    # angulo que sale de la rendija, no del centro
    yy = y-np.clip(y, -q*.8, q*.8)*.72; th = np.arctan2(yy, x)
    a, b = np.cos(th), np.sin(th); wr = .030*N(x, y, 2.6, 211, 2)+.016*N(x, y, 12, 212, 2)
    def fib(f, s, k): return N(a*1.0*(1+0*rho)+wr*b*.5, b+wr*a*.5+rho*k, f, s, 3, .6)
    f1, f2, f3 = fib(13, 221, .22), fib(36, 222, .09), fib(90, 223, .05)
    red = np.exp(-np.abs(N(x+.10*N(x, y, 4, 231, 3), y+.10*N(x, y, 4, 232, 3), 4.2, 233, 3))/.035)      # venas
    red2 = np.exp(-np.abs(N(x+.06*N(x, y, 8, 234, 2), y+.06*N(x, y, 8, 235, 2), 10, 236, 2))/.05)
    gra = N(x, y, 75, 241, 3, .7); motas = ss(.12, .5, gra)
    col1 = np.exp(-((rho-.13)/.07)**2)
    mod = .45+.55*ss(-.3, .4, N(x, y, 4.5, 271, 3)); f1 = f1*mod*.7; f2 = f2*mod; f3 = f3*(1.4-.6*mod)
    cri = ss(.28, .60, N(x, y, 9, 272, 3))*ss(.18, .4, rho)*(1-ss(.75, .95, rho))
    h = .011*f1+.013*f2+.010*f3-.020*cri+.009*N(x, y, 28, 273, 3)-.008*red-.003*red2+.005*gra+.016*col1-.05*np.exp(-np.maximum(pd, 0)/.012)
    h += .06*rho*(1-rho)
    C = lambda h: np.array([int(h[i:i+2], 16)/255. for i in (0, 2, 4)])**2.2
    c = mix(C('b07a2c'), C('7a6a38'), ss(.25, .8, rho+.25*N(x, y, 2.2, 251, 3))[..., None])
    c = mix(c, C('dcb95a'), (.65*ss(-.05, .55, f1+.6*f2))[..., None]); c = mix(c, C('5a3512'), (.75*ss(.0, .5, -f1-.5*f2-.25*f3))[..., None])
    c = mix(c, C('4a2c12'), (.55*cri)[..., None]); c *= np.exp(.38*N(x, y, 42, 274, 3, .65))[..., None]; c = mix(c, C('6d6a48'), (.45*ss(.0, .5, N(x, y, 3.5, 262, 4)))[..., None]); c = mix(c, C('ead9a4'), (.45*motas*ss(-.2, .4, f1))[..., None])
    c = mix(c, C('2a1508'), (.42*red*ss(-.2,.4,N(x, y, 2, 261, 2))+.12*red2*(1-red))[..., None])
    c = mix(c, C('d9a63c'), (.35*col1)[..., None])
    c = mix(c, C('1a0f07'), (.92*ss(.46, .82, np.hypot(x, y*1.12)+.05*N(x, y, 5, 252, 3)))[..., None])       # limbo
    c = mix(c, C('080503'), np.exp(-np.maximum(pd, 0)/.016)[..., None])
    alfa = ss(-.006, .006, pd)
    np.savez('iris.npz', pd=pd.astype(np.float32), h=h.astype(np.float32), col=np.clip(c, 0, 1).astype(np.float32), alfa=alfa.astype(np.float32), R=R); dice('iris')
if __name__ == '__main__': haz_piel(); haz_iris()
