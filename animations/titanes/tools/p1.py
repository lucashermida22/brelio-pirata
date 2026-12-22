s=open('build.py').read()
def r(a,b):
    global s
    assert a in s,a[:70]; s=s.replace(a,b,1)
# el cabezón es un adulto corriente con la cabeza enorme
i=s.index(" f=dict(t={"); j=s.index("\n)\n",i)
s=s[:i]+""" f=dict(t={'macrodetails/caucasian-male-young':.6,'macrodetails/caucasian-male-old':.5,**mus('young','average','average',.5),**mus('old','average','max',.5),'head/head-round':1,'head/head-scale-horiz-incr':1,X+'mouth-open':.4,X+'mouth-corner-puller':1.3,X+'mouth-upward-retraction':1.1,X+'mouth-depression-retraction':.7,X+'eye-@-opened-up':1.8,'stomach/stomach-pregnant-incr':.7,'cheek/*-cheek-volume-incr':.6,'mouth/mouth-laugh-lines-in':1,'forehead/forehead-scale-vert-incr':.8,'eyes/*-eye-bag-incr':.8},
   rad=dict(head=(2.05,1.95,1.9),neck=1.25,ha=1.3,ft=1.25,ua=1.02,fa=1.05,th=1.04,sh=1.02,chest=1.08,hips=1.04),grin=(1.5,.016),jaw=5,ribs=.0,skin=(.80,.61,.52),hair='flequillo2',hc=(.22,.15,.09),eye=(.33,.24,.14)),"""+s[j:]
r("grin=(1.62,.018),jaw=2,","grin=(1.62,.018),jaw=2,ribs=.55,"); r("grin=(1.12,0),jaw=10,","grin=(1.12,0),jaw=10,ribs=1.3,"); r("skin=(.76,.54,.43)","skin=(.74,.56,.47)"); r("grin=(1.35,.008),jaw=1,","grin=(1.35,.008),jaw=1,ribs=.5,"); r("grin=(1.28,-.004),jaw=2,","grin=(1.28,-.004),jaw=2,abs=1,")
r("[0,14,26,20][k] if fi>1 else 8","[0,7,13,10][k] if fi>1 else 5")
r("    q=SK['joints'][SK['bones']['jaw']['head']]","""    # pelvis lisa: se recoge hacia arriba y se alisa
    b_=G=='body'; q0=np.unique(F[b_]); nb={}
    for f_ in F[b_]:
        for a_ in range(4): nb.setdefault(int(f_[a_]),set()).update((int(f_[(a_+1)%4]),int(f_[a_-1])))
    ax_=np.abs(P[:,0]); sel=[i for i in q0 if ax_[i]<.105 and .66<P[i,1]<.99 and WO[i,11]+WO[i,14]+WO[i,0]>.8]; mid=[i for i in sel if ax_[i]<.022]; low_=P[mid][:,1].min(); y0=.93; k_=(y0-.852)/(y0-low_)
    for i in sel:
        w_=np.exp(-(ax_[i]/.05)**4)
        if P[i,1]<y0: P[i,1]=P[i,1]*(1-w_)+(y0-(y0-P[i,1])*k_)*w_
    Q=P.copy()
    for it in range(46):
        for i in sel:
            w_=.62*np.exp(-(ax_[i]/.062)**4)*np.clip((.97-P[i,1])/.05,0,1); Q[i]=P[i]*(1-w_)+P[list(nb[i])].mean(0)*w_
        P[sel]=Q[sel]
    q=SK['joints'][SK['bones']['jaw']['head']]""")
r("    # ---- marcas de color,","""    # costillas, clavículas y tableta, esculpidas en la malla fina
    ax=np.abs(H[:,0]); tor=np.clip(hw[2]+hw[1]+hw[0]*.4,0,1)*(1-np.clip(hw[5]+hw[8],0,1)); fz=N[:,2]; dsp=np.zeros(n)
    if cfg.get('ribs'):
        yy=H[:,1]+ax*.42-np.where(fz>-.2,0,.02); wv=np.sin(yy*2*math.pi/.034); m=np.clip((yy-1.12)/.05,0,1)*np.clip((1.375-yy)/.05,0,1)*np.clip((ax-.018)/.02,0,1); dsp+=cfg['ribs']*.0034*wv*m*tor; dsp-=cfg['ribs']*.004*np.exp(-((H[:,1]-1.09+ax*.55)/.03)**2)*(fz>.2)*tor
        dsp+=cfg['ribs']*.0045*np.exp(-((H[:,1]-(1.405+.12*(ax-.02)))/.008)**2)*(fz>.0)*np.clip((.19-ax)/.03,0,1)*tor
        dsp+=cfg['ribs']*.004*np.exp(-(H[:,0]/.008)**2)*(np.sin(H[:,1]*2*math.pi/.032)*.6+.4)*(fz<-.3)*np.clip((1.5-H[:,1])/.05,0,1)*tor
    if cfg.get('abs'):
        m=np.clip((1.2-H[:,1])/.03,0,1)*np.clip((H[:,1]-.95)/.03,0,1)*(fz>.35)*np.clip((.085-ax)/.02,0,1); dsp+=m*(.006*np.abs(np.sin((H[:,1]-.95)*math.pi/.062))**.6*np.abs(np.sin(np.clip(ax/.07,0,1)*math.pi))**.6-.002); dsp-=.004*np.exp(-(H[:,0]/.006)**2)*(fz>.35)*np.clip((H[:,1]-.98)/.05,0,1)*np.clip((1.37-H[:,1])/.03,0,1)*tor
    H=H+N*dsp[:,None]; hm.vertices.foreach_set('co',bl(H).astype(np.float32).ravel()); hm.update()
    # ---- marcas de color,""")
r("(-.12,.0065),(-.5,.004))","(-.12,.0045),(-.3,-.004))"); r("zb+dz*math.cos(t)]); near=hv[np.argsort(np.abs(hv[:,0]-c[0]))[:8]][:,1]; c[1]=","zb+dz*math.cos(t)]); c[2]-=.0025*hs/.16; near=hv[np.argsort(np.abs(hv[:,0]-c[0]))[:8]][:,1]; c[1]=")
r("ax=np.abs(H[:,0]); tip=","ax=np.abs(H[:,0]); tip=")
open('build.py','w').write(s)
