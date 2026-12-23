import sys, os, json, gzip, math; sys.path.insert(0,'/home/claude/tit')
from mh import *; import bpy, bmesh, cv2
from scipy.spatial import cKDTree
OUTD='/home/claude/tit/out/'; os.makedirs(OUTD,exist_ok=True)
X='expression/units/caucasian/'; M_='macrodetails/universal-male-'; RES=int(os.environ.get('RES',2048)); RN=int(os.environ.get('RN',2048))
def mus(age,m,w,k=1): return {M_+f'{age}-{m}muscle-{w}weight':k}
EY='eyes/*-eye-'
# ---- reparto: cuerpos corrientes con algo que no cuadra ----
SAVE=(lambda *a:0) if os.environ.get('NOBAKE') else cv2.imwrite
CAST=dict(
 a=dict(t={'macrodetails/caucasian-male-young':.7,'macrodetails/caucasian-male-old':.3,**mus('young','max','min',.85),**mus('young','average','average',.3),'torso/torso-muscle-pectoral-incr':.5,X+'mouth-corner-puller':1.25,X+'mouth-upward-retraction':1.1,X+'mouth-retraction':1,X+'mouth-depression-retraction':.75,X+'eye-@-opened-up':1.3,'nose/nose-scale-vert-incr':.6,'head/head-scale-vert-incr':.6,'chin/chin-height-incr':.7,'cheek/*-cheek-bones-incr':1,'neck/neck-scale-vert-incr':.6,X+'eyebrows-@-up':.8,'ears/*-ear-scale-incr':.8,'ears/*-ear-wing-incr':.8},
   rad=dict(head=(1.62,1.55,1.62),neck=1.12,ha=1.2,ft=1.15,ua=.95,fa=.95,th=.98,sh=.95,chest=1.0),grin=(1.62,.018),jaw=2,ribs=.5,abs=.8,skin=(.80,.60,.50),hair='flequillo',hc=(.34,.20,.10),eye=(.30,.42,.44)),
 b=dict(t={'macrodetails/caucasian-male-young':1,**mus('young','min','max',1.15),'stomach/stomach-pregnant-incr':.9,'stomach/stomach-tone-decr':1,X+'mouth-open':.35,X+'mouth-parling':.6,X+'eyebrows-@-inner-up':1,X+'eye-@-opened-up':.7,'head/head-fat-incr':1,'head/head-round':.8,'nose/nose-scale-vert-decr':.6,'nose/nose-volume-incr':.8,'cheek/*-cheek-volume-incr':1,'eyes/*-eye-scale-decr':.6,'neck/neck-double-incr':1},
   rad=dict(head=(1.62,1.6,1.5),neck=1.3,ha=1.12,ft=1.1,sh=.92,th=1.0,fa=.98,chest=1.06,hips=1.08,spine=1.1),grin=(1.05,0),jaw=5,skin=(.84,.64,.55),hair='corto',hc=(.10,.075,.06),eye=(.26,.20,.13)),
 c=dict(t={'macrodetails/caucasian-male-old':1,**mus('old','min','min',1.1),'head/head-age-incr':.8,'head/head-fat-decr':1,X+'mouth-open':.75,X+'mouth-upward-retraction':.7,X+'mouth-depression-retraction':.8,'eyes/*-eye-bag-incr':1,'cheek/*-cheek-inner-decr':1,'cheek/*-cheek-bones-incr':1,'cheek/*-cheek-volume-decr':1,'forehead/forehead-scale-vert-incr':1,'neck/neck-scale-vert-incr':1,'torso/torso-scale-depth-decr':.6,X+'eyebrows-@-inner-up':1,X+'neck-platysma':1,X+'eye-@-opened-up':1.7},
   rad=dict(head=(1.78,1.7,1.7),neck=.98,ha=1.32,ft=1.2,ua=.82,fa=.86,th=.82,sh=.84,chest=.96),grin=(1.12,0),jaw=10,ribs=1.3,skin=(.74,.60,.52),hair='calvo',hc=(.42,.38,.33),eye=(.46,.48,.46)),
 d=dict(t={'macrodetails/caucasian-male-young':1,**mus('young','max','average',1.3),'armslegs/*-upperarm-muscle-incr':1,'armslegs/*-upperleg-muscle-incr':1,'head/head-square':1,'chin/chin-width-incr':1,'chin/chin-prominent-incr':.8,'chin/chin-bones-incr':1,'torso/torso-muscle-pectoral-incr':.8,'torso/torso-muscle-dorsi-incr':1,'neck/neck-scale-horiz-incr':.8,X+'mouth-depression-retraction':1,X+'mouth-upward-retraction':1,X+'mouth-eversion':.4,X+'eyebrows-@-down':1,'nose/nose-hump-incr':.8,X+'nose-@-elevation':.8,'forehead/forehead-nubian-incr':.5},
   rad=dict(head=(1.36,1.36,1.32),neck=1.12,ha=1.22,ft=1.15,ua=1.04,fa=1.06,chest=1.04),grin=(1.28,-.004),jaw=2,abs=1,skin=(.74,.56,.47),hair='greñas',hc=(.13,.075,.045),beard=1,eye=(.20,.30,.36)),
 e=dict(t={'macrodetails/caucasian-male-old':.8,'macrodetails/caucasian-male-young':.2,**mus('old','max','min',.7),**mus('old','min','max',.45),'nose/nose-scale-vert-incr':1,'nose/nose-scale-horiz-incr':1,'nose/nose-scale-depth-incr':1,'nose/nose-point-down':1,'ears/*-ear-scale-incr':1.4,'ears/*-ear-wing-incr':1,'head/head-oval':1,'head/head-scale-vert-incr':1,X+'mouth-corner-puller':.9,X+'mouth-parling':.4,'mouth/mouth-laugh-lines-in':1,'eyes/*-eye-bag-incr':.8,'eyes/*-eye-corner2-down':1,'stomach/stomach-pregnant-incr':.4,'neck/neck-scale-vert-incr':1},
   rad=dict(head=(1.5,1.55,1.68),neck=1.0,ha=1.28,ft=1.2,ua=.9,fa=.92,th=.9,sh=.9),grin=(1.35,.008),jaw=1,ribs=.5,skin=(.80,.62,.53),hair='corona',hc=(.62,.58,.52),eye=(.36,.44,.50)),
 f=dict(t={'macrodetails/caucasian-male-young':.6,'macrodetails/caucasian-male-old':.5,**mus('young','max','average',.7),**mus('old','average','max',.4),'head/head-round':1,'head/head-scale-horiz-incr':1,X+'mouth-open':.4,X+'mouth-corner-puller':1.3,X+'mouth-upward-retraction':1.1,X+'mouth-depression-retraction':.7,X+'eye-@-opened-up':1.8,'stomach/stomach-pregnant-incr':.7,'cheek/*-cheek-volume-incr':.6,'mouth/mouth-laugh-lines-in':1,'forehead/forehead-scale-vert-incr':.8,'eyes/*-eye-bag-incr':.8,'nose/nose-scale-horiz-decr':1,'nose/nose-nostrils-width-decr':1,'nose/nose-volume-decr':.6,'nose/nose-scale-vert-incr':.6},
   rad=dict(head=(1.86,1.9,1.95),neck=1.25,ha=1.3,ft=1.25,ua=1.02,fa=1.05,th=1.04,sh=1.02,chest=1.08,hips=1.04),grin=(1.5,.016),jaw=5,ribs=.0,skin=(.80,.61,.52),abs=.7,hair='flequillo2',hc=(.22,.15,.09),eye=(.33,.24,.14)),
)
def prune(t):
    r={}
    for k,v in t.items():
        n=k.replace('*','l').replace('@','left')
        if os.path.exists(D+'targets/'+n+'.target'): r[k]=v
        else: print('falta',k)
    return r
def norm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def bl(V): V=np.asarray(V); return np.c_[V[:,0],-V[:,2],V[:,1]]
def ub(V): V=np.asarray(V); return np.c_[V[:,0],V[:,2],-V[:,1]]
def build(name,cfg):
    print('==',name); V=morph(prune(cfg['t'])); J=joints(V)
    # sonrisa ensanchada: estira en horizontal alrededor de la boca y sube las comisuras
    T=np.unique(F[np.isin(G,['helper-upper-teeth','helper-lower-teeth'])]); mc=V[T].mean(0); mc[2]=V[T][:,2].max(); kx,up=cfg['grin']; hd=WO[:,4]
    d=V-mc; w=np.exp(-((d[:,1]/.42)**2+(d[:,0]/.62)**2+((d[:,2])/.75)**2))*hd; V[:,0]+=d[:,0]*(kx-1)*w; V[:,1]+=up*10*np.minimum(1,(d[:,0]/.33)**2)*w; V[:,2]-=np.maximum(0,np.abs(d[:,0])-.2)*(kx-1)*.55*w
    R={}; s=math.radians
    for S,q in(('L',1),('R',-1)):
        R['upperarm01.'+S]=rotm([0,0,1],q*s(46))
        for fi in range(2,6):
            for k in(1,2,3): R[f'finger{fi}-{k}.{S}']=rotm([.7,.7*q*-1,0],0)      # se rellena abajo
        for fi in range(1,6):
            for k in(1,2,3):
                b=f'finger{fi}-{k}.{S}'; B=SK['bones'][b]; dr=norm(J[B['tail']]-J[B['head']]); side=norm(np.cross(dr,[0,1,0])*1.); R[b]=rotm(side,-s([0,7,13,10][k] if fi>1 else 5))
    for S in 'L','R':
        for fi in range(2,6): pass
    jaw=s(cfg['jaw']); R['jaw']=rotm([1,0,0],jaw); V=pose(V,R); JJ=joints(V)
    P=retarget(V,cfg['rad']); jo=retarget_pts=None
    jw=W[:,BN.index('jaw')]+sum(W[:,BN.index(b)] for b in BN if b.startswith('tongue') or b in('oris05','oris06','oris06.L','oris06.R','oris07.L','oris07.R')); jw=np.clip(jw,0,1)
    low=np.isin(np.arange(len(V)),np.unique(F[G=='helper-lower-teeth'])); jw[low]=1
    # pelvis lisa: se recoge hacia arriba y se alisa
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
    q=SK['joints'][SK['bones']['jaw']['head']]; pj=P[q].mean(0)
    base=dict(head=P,jw=jw)
    # ---- malla de piel con corte limpio en el cuello ----
    b=G=='body'; f=F[b]; ft=FT[b]; use=np.unique(f); re=-np.ones(len(P),int); re[use]=np.arange(len(use))
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    me=bpy.data.meshes.new('low'); me.from_pydata(bl(P[use]).tolist(),[],[list(dict.fromkeys(re[r])) for r in f]); uv=me.uv_layers.new(name='uv')
    k=0
    for r,rt in zip(f,ft):
        n=len(dict.fromkeys(r)); 
        for j in range(n): uv.data[k].uv=VT[rt[j]]; k+=1
    WL=WO[use]; JL=jw[use]
    for i in range(17): me.attributes.new('w%d'%i,'FLOAT','POINT').data.foreach_set('value',WL[:,i].astype(np.float32))
    me.attributes.new('jw','FLOAT','POINT').data.foreach_set('value',JL.astype(np.float32))
    me.shade_smooth(); lo=bpy.data.objects.new('low',me); sc.collection.objects.link(lo)
    hi=lo.copy(); hi.data=me.copy(); hi.name='hi'; sc.collection.objects.link(hi); m=hi.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=3
    dg=bpy.context.evaluated_depsgraph_get(); ev=hi.evaluated_get(dg); hm=bpy.data.meshes.new_from_object(ev); hi.modifiers.clear(); hi.data=hm; hm.shade_smooth()
    n=len(hm.vertices); H=np.empty(n*3,np.float32); hm.vertices.foreach_get('co',H); H=ub(H.reshape(-1,3)); N=np.empty(n*3,np.float32); hm.vertices.foreach_get('normal',N); N=ub(N.reshape(-1,3)); hw=np.empty((17,n),np.float32)
    for i in range(17): hm.attributes['w%d'%i].data.foreach_get('value',hw[i])
    # costillas, clavículas y tableta, esculpidas en la malla fina
    ax=np.abs(H[:,0]); tor=np.clip(hw[2]+hw[1]+hw[0]*.4,0,1)*(1-np.clip(hw[5]+hw[8],0,1)); fz=N[:,2]; dsp=np.zeros(n)
    if cfg.get('ribs'):
        yy=H[:,1]+ax*.42-np.where(fz>-.2,0,.02); wv=np.sin(yy*2*math.pi/.034); m=np.clip((yy-1.12)/.05,0,1)*np.clip((1.375-yy)/.05,0,1)*np.clip((ax-.018)/.02,0,1); dsp+=cfg['ribs']*.0034*wv*m*tor; dsp-=cfg['ribs']*.004*np.exp(-((H[:,1]-1.09+ax*.55)/.03)**2)*(fz>.2)*tor
        dsp+=cfg['ribs']*.0045*np.exp(-((H[:,1]-(1.405+.12*(ax-.02)))/.008)**2)*(fz>.0)*np.clip((.19-ax)/.03,0,1)*tor
        dsp+=cfg['ribs']*.004*np.exp(-(H[:,0]/.008)**2)*(np.sin(H[:,1]*2*math.pi/.032)*.6+.4)*(fz<-.3)*np.clip((1.5-H[:,1])/.05,0,1)*tor
    if cfg.get('abs'):
        m=np.clip((1.2-H[:,1])/.03,0,1)*np.clip((H[:,1]-.95)/.03,0,1)*(fz>.35); gr=np.exp(-((((H[:,1]-.965)/.062+.5)%1-.5)/.09)**2)*np.clip((.075-ax)/.03,0,1)+.8*np.exp(-((ax-.078-.02*(H[:,1]-1.05))/.009)**2); dsp-=cfg['abs']*.0042*m**.5*gr*np.clip((.11-ax)/.02,0,1); dsp-=.004*np.exp(-(H[:,0]/.006)**2)*(fz>.35)*np.clip((H[:,1]-.98)/.05,0,1)*np.clip((1.37-H[:,1])/.03,0,1)*tor
    H=H+N*dsp[:,None]; hm.vertices.foreach_set('co',bl(H).astype(np.float32).ravel()); hm.update()
    # ---- marcas de color, medidas sobre la malla fina ----
    eyes=[P[np.unique(F[G==g])].mean(0) for g in('helper-l-eye','helper-r-eye')]; er=np.ptp(P[np.unique(F[G=='helper-l-eye'])][:,0])/2; mouth=P[T].mean(0); headw=hw[4]; zf=H[:,2]
    g=lambda c,sx,sy,sz=None:np.exp(-(((H[:,0]-c[0])/sx)**2+((H[:,1]-c[1])/sy)**2+(((H[:,2]-c[2])/(sz or sx))**2)))
    fr=headw>.6; hi_f=H[fr]; nose=hi_f[np.argmax(hi_f[:,2]-9*np.abs(hi_f[:,0]))] ; hs=cfg['rad']['head'][0]*.1
    red=g(nose,.2*hs,.2*hs,.3*hs)*.9*headw
    for e in eyes: red+=.5*g(e,er*2.1,er*1.9,er*3)*headw; red+=.55*g(e+np.array([np.sign(e[0])*er*.9,-er*2.6,-.1*hs]),er*2,er*1.4,er*3)*headw
    ear=(np.abs(H[:,0])>np.abs(H[fr][:,0]).max()*.86)&fr; red+=.7*ear
    for i,(jx,rr) in {6:(.47,.07),9:(-.47,.07),12:(.48,.09),15:(.48,.09)}.items():
        c=JO[i]; red+=.6*np.exp(-(((H-c)**2).sum(1))/rr**2)
    hand=hw[7]+hw[10]; ax=np.abs(H[:,0]); tip=np.clip((ax-(ax.max()-.075))/.07,0,1)*hand; red+=.7*tip+.35*hand; feet=hw[13]+hw[16]; toe=np.clip((zf-(zf[feet>.5].max()-.05))/.05,0,1)*feet; red+=.7*toe+.3*feet
    lips=np.zeros(n); 
    # los labios: banda alrededor del borde de la boca
    te=P[np.unique(F[G=='helper-upper-teeth'])]; tl=P[np.unique(F[G=='helper-lower-teeth'])]; my=(te[:,1].min()+tl[:,1].max())/2; gap=max(.004,te[:,1].min()-tl[:,1].max()); hwid=np.abs(P[T][:,0]).max()*1.25
    ell=np.sqrt((H[:,0]/hwid)**2+((H[:,1]-my-up*.6*np.minimum(1,(H[:,0]/hwid)**2))/(gap*.5+.105*hs))**2); lips=np.clip((1.12-ell)/.22,0,1)*(zf>mouth[2]-.12*hs)*headw
    brow=np.zeros(n)
    for e in eyes: 
        u=(H[:,0]-e[0])*np.sign(e[0])/er; v=(H[:,1]-e[1])/er; yb=1.75+.28*np.clip(u,-2,2)*.6-.17*u*u; brow+=np.clip(1-np.abs(v-yb)/(.42-.09*u),0,1)*np.clip((2.1-np.abs(u-.15))/.5,0,1)*(zf>e[2]-1.4*er)*headw
    ch=(hw[2]+hw[1]>.5)&(N[:,2]>.5); 
    nip=np.zeros(n)
    for sx in(1,-1): nip=np.maximum(nip,np.clip(1.25-np.hypot(H[:,0]-sx*.095,H[:,1]-1.27)/.0165,0,1)*ch)
    top=H[fr][:,1].max(); hs_=(top-1.58); sty=cfg['hair']
    # nacimiento del pelo: altura mínima según lo atrás que estés
    zc=(H[:,2]-H[fr][:,2].mean())/hs_; yn=(H[:,1]-1.58)/hs_
    line={'flequillo':.80+.0*zc,'flequillo2':.78+0*zc,'corto':.80+0*zc,'calvo':9+0*zc,'greñas':.78+0*zc,'corona':9+0*zc}[sty]; line=np.where(zc<.05,np.minimum(line,.30+.9*np.clip(zc+.35,0,1)),line)
    if sty in('corona','calvo'): line=np.where((zc<.12)&(yn<(.80 if sty=='corona' else .66)),.22+.8*np.clip(zc+.3,0,1),9)
    scalp=np.clip((yn-line)/.05,0,1)*fr*(~ear)
    beard=np.zeros(n)
    if cfg.get('beard'): beard=np.clip((my+.42*hs-H[:,1])/(.2*hs),0,1)*fr*(H[:,2]>H[fr][:,2].mean()-.25*hs_)*np.clip(1-lips*2,0,1)*np.clip((H[:,1]-(1.545))/.02,0,1)
    def att(nm,a): hm.attributes.new(nm,'FLOAT','POINT').data.foreach_set('value',np.asarray(a,np.float32))
    att('red',np.clip(red,0,1)); att('lips',lips); att('dark',np.clip(brow,0,1)); att('scalp',np.maximum(scalp,beard)); att('nip',nip); att('hd',headw); att('ext',np.clip(hand+feet,0,1))
    # ---- material de horneado ----
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'
    mt=bpy.data.materials.new('hi'); mt.use_nodes=True; nt=mt.node_tree; nd=nt.nodes; L=nt.links.new; bs=nd['Principled BSDF']; out=nd['Material Output']
    def add(t,**k):
        o=nd.new(t)
        for a,v in k.items(): setattr(o,a,v)
        return o
    geo=add('ShaderNodeNewGeometry'); tc=add('ShaderNodeTexCoord')
    def noise(sc_,det=4,rough=.6,vec=None): o=add('ShaderNodeTexNoise'); o.inputs['Scale'].default_value=sc_; o.inputs['Detail'].default_value=det; o.inputs['Roughness'].default_value=rough; L(vec or tc.outputs['Object'],o.inputs['Vector']); return o.outputs[0]
    def math_(op,a,b=None,c=None):
        o=add('ShaderNodeMath',operation=op)
        for i,x in enumerate((a,b,c)):
            if x is None: continue
            if isinstance(x,(int,float)): o.inputs[i].default_value=x
            else: L(x,o.inputs[i])
        return o.outputs[0]
    def attr(n): o=add('ShaderNodeAttribute',attribute_name=n); return o.outputs['Fac']
    vo=add('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value=150; L(tc.outputs['Object'],vo.inputs['Vector']); cell=math_('MINIMUM',vo.outputs[0],.12)
    vo2=add('ShaderNodeTexVoronoi'); vo2.inputs['Scale'].default_value=420; L(tc.outputs['Object'],vo2.inputs['Vector'])
    mp=add('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(14,14,60); L(tc.outputs['Object'],mp.inputs['Vector']); wr=noise(1,6,.65,mp.outputs[0])
    vein=noise(16,2,.5); vn=math_('ABSOLUTE',math_('SUBTRACT',vein,.5)); vn=math_('SUBTRACT',1,math_('MINIMUM',math_('MULTIPLY',vn,26),1)); ext=attr('ext'); vn=math_('MULTIPLY',vn,math_('ADD',.12,math_('MULTIPLY',ext,.5)))
    hgt=math_('ADD',math_('ADD',math_('MULTIPLY',cell,2.2),math_('MULTIPLY',vo2.outputs[0],.22)),math_('ADD',math_('MULTIPLY',wr,1.5),math_('ADD',math_('MULTIPLY',noise(38,5),1.4),math_('MULTIPLY',vn,1.6))))
    bp=add('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.0022; L(hgt,bp.inputs['Height']); L(bp.outputs[0],bs.inputs['Normal'])
    hm.materials.clear(); hm.materials.append(mt)
    lm=bpy.data.materials.new('lo'); lm.use_nodes=True; img=lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active=img; me.materials.append(lm)
    def bake(kind,res,samples,flt=False):
        if os.environ.get('NOBAKE'): return np.zeros((res,res,3),np.float32)
        im=bpy.data.images.new(kind,res,res,alpha=False,float_buffer=flt); im.colorspace_settings.name='Non-Color'; img.image=im; sc.cycles.samples=samples
        for o in bpy.context.selected_objects: o.select_set(False)
        hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active=lo; hi.hide_render=False
        bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.006,max_ray_distance=.014,margin=10)
        a=np.empty(res*res*4,np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(res,res,4)[::-1,:,:3]
    nor=bake('NORMAL',RN,4)
    em=add('ShaderNodeEmission'); cb=add('ShaderNodeCombineColor'); L(cb.outputs[0],em.inputs[0]); L(em.outputs[0],out.inputs[0])
    def ch(a,b_,c):
        for i,x in enumerate((a,b_,c)):
            for l in list(cb.inputs[i].links): nt.links.remove(l)
            L(x,cb.inputs[i])
        return bake('EMIT',RES,1,True)
    ao=add('ShaderNodeAmbientOcclusion',samples=10); ao.inputs['Distance'].default_value=.16; ao2=add('ShaderNodeAmbientOcclusion',samples=8); ao2.inputs['Distance'].default_value=.02
    sc.cycles.samples=6; 
    for i,x in enumerate((ao.outputs['AO'],ao2.outputs['AO'],geo.outputs['Pointiness'])): L(x,cb.inputs[i])
    A=bake('EMIT',RES,int(os.environ.get('AO',10)),True); B=ch(attr('red'),attr('lips'),attr('dark')); C=ch(attr('scalp'),attr('nip'),attr('hd')); Dn=ch(noise(9,6,.62),noise(70,4,.7),vn); E_=ch(wr,vo.outputs[0],noise(3.2,3))
    # ---- revelado del color ----
    def lerp(a,b,k): return a+(b-a)*k[...,None]
    s2l=lambda c:np.array(c)**2.2
    skin=s2l(cfg['skin']); c=np.ones((RES,RES,3))*skin; n1=Dn[...,0]; n2=Dn[...,1]
    c*=(1+(n1[...,None]-.5)*np.array([.35,.55,.6])); c=lerp(c,c*np.array([1.0,.55,.5])*1.02,np.clip(B[...,0],0,1)*.62*np.clip(.55+n1*.9,0,1)); c=lerp(c,c*np.array([.8,.86,.98]),np.clip((E_[...,2]-.52)*4,0,1)*.35)
    c=lerp(c,s2l((.46,.44,.48))*np.ones(3),np.clip(Dn[...,2],0,1)*.22); c=lerp(c,s2l((.62,.30,.27)),np.clip(B[...,1],0,1)*.62); c=lerp(c,s2l((.55,.30,.25)),np.clip(C[...,1],0,1)*.75)
    hc=s2l(cfg['hc']); strand=np.clip((n2-.38)*3.5,0,1); c=lerp(c,hc*.6,np.clip(B[...,2],0,1)*(.62+.38*strand)*(1. if name!='e' else .7)); c=lerp(c,hc*.45,np.clip(C[...,0],0,1)*(.55+.45*strand))
    c*=(.86+.24*np.clip(E_[...,1]*9,0,1))[...,None]      # poro
    # trazo de tinta en los pliegues: así dibuja el músculo el anime
    aoF=np.clip(A[...,0],0,1); fine=np.clip(A[...,1],0,1); pt=A[...,2]; cav=np.clip((.495-pt)*44,0,1); ink=np.clip(cav*1.0+np.clip((.86-fine)*2.6,0,1)*.9,0,1)
    c=lerp(c,c*np.array([.24,.12,.11]),ink*.94); edge=np.clip((pt-.512)*22,0,1); c=lerp(c,np.minimum(1,c*1.35+.03),edge*.5); c*=np.array([.0,.0,.0])+((.34+.66*aoF)[...,None]**np.array([.8,1.15,1.2]))
    srgb=np.clip(c,0,1)**(1/2.2); SAVE(OUTD+f'titan-{name}-c.webp',(srgb[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,int(os.environ.get('Q',84))])
    # normal: xy; en el azul, la oclusión, que ahorra una textura
    nn=nor.copy(); nn[...,2]=cv2.resize(aoF.astype(np.float32)*(.5+.5*(1-ink)).astype(np.float32),(RN,RN)); SAVE(OUTD+f'titan-{name}-n.webp',(np.clip(nn[...,::-1],0,1)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
    # ---- malla baja: corte del cuello y triángulos ----
    bm=bmesh.new(); bm.from_mesh(me); ge=bm.verts[:]+bm.edges[:]+bm.faces[:]; r=bmesh.ops.bisect_plane(bm,geom=ge,plane_co=(0,0,1.545),plane_no=(0,0,1)); ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
    ed=[e for e in ed if max(abs(v.co.x) for v in e.verts)<.16]; bmesh.ops.split_edges(bm,edges=ed); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.verts.ensure_lookup_table()
    uvl=bm.loops.layers.uv.active; wl=[bm.verts.layers.float['w%d'%i] for i in range(17)]; jl=bm.verts.layers.float['jw']; cen=cKDTree(P[use]); Nb=norm_v=None
    me2=me; nv={}; PV=[];PN=[];PU=[];PW=[];PJ=[];PP=[];I=[]
    loN=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('normal',loN); loN=ub(loN.reshape(-1,3))
    comp={}      # parte: 1 = cabeza (por encima del corte)
    for fa in bm.faces:
        cz=fa.calc_center_median(); up_=1 if abs(cz.x)<.3 and (cz.z>1.545 or (cz.z>1.36 and sum(v[wl[4]] for v in fa.verts)/len(fa.verts)>.62)) else 0
        for lp in fa.loops:
            u=lp[uvl].uv; k=(lp.vert.index,round(u.x,5),round(u.y,5),up_)
            if k not in nv:
                co=lp.vert.co; p=np.array([co.x,co.z,-co.y]); dd,ii=cen.query(p,k=3); wv=1/(dd+1e-5); nv[k]=len(PV); PV.append(p); PN.append(norm((loN[ii]*wv[:,None]).sum(0))); PU.append((u.x,1-u.y)); PW.append([lp.vert[w_] for w_ in wl]); PJ.append(lp.vert[jl]); PP.append(up_)
            I.append(nv[k])
    groups=[[I,0]]
    parts=dict(P=PV,N=PN,U=PU,W=PW,J=PJ,H=PP)
    def addmesh(gid,V_,N_,U_,F_,jv,col=None):
        o=len(parts['P']); parts['P']+=list(V_); parts['N']+=list(N_); parts['U']+=list(U_); e=[0]*17; e[4]=1; parts['W']+=[e]*len(V_); parts['J']+=list(jv if hasattr(jv,'__len__') else [jv]*len(V_)); parts['H']+=[1]*len(V_); groups.append([[int(i)+o for i in np.asarray(F_).ravel()],gid])
    # ---- dentadura: pieza a pieza sobre el arco ----
    TV=[];TN=[];TU=[];TF=[];TJ=[]
    def tooth(c,rt,ou,w_,h_,d_,jj,dirn,tone):
        o=len(TV); up=np.array([0,1.,0])*dirn; prof=[(0,1.0,1.0),(.35,1.05,1.0),(.8,1.0,.82),(1,.72,.5)]; ring=10
        for (yy,sx,sz) in prof:
            for a in range(ring):
                t=a/ring*2*math.pi; cx=np.sign(math.cos(t))*abs(math.cos(t))**.55; cz=np.sign(math.sin(t))*abs(math.sin(t))**.7; TV.append(c+rt*cx*w_/2*sx+ou*cz*d_/2*sz+up*h_*yy); TN.append(norm(rt*cx+ou*cz*1.2+up*(.1 if yy<.9 else .8))); TU.append((.02+.46*(1-yy)*.98,tone)); TJ.append(jj)
        TV.append(c+up*h_*1.03); TN.append(up); TU.append((.02,tone)); TJ.append(jj)
        for k_ in range(3):
            for a in range(ring): b_=(a+1)%ring; q=o+k_*ring; TF.extend([(q+a,q+b_,q+ring+a),(q+b_,q+ring+b_,q+ring+a)] if dirn>0 else [(q+a,q+ring+a,q+b_),(q+b_,q+ring+a,q+ring+b_)])
        for a in range(ring): b_=(a+1)%ring; q=o+3*ring; TF.append((q+a,q+b_,o+4*ring) if dirn>0 else (q+b_,q+a,o+4*ring))
    rs=np.random.RandomState(hash(name)%99 if False else ord(name))
    for hv,dirn,jj in((te,-1,0),(tl,1,1)):
        zb=hv[:,2].min(); zt=hv[:,2].max(); ax_=np.abs(hv[:,0]).max()*1.0; root=hv[:,1].max() if dirn<0 else hv[:,1].min(); hh=np.ptp(hv[:,1]); dz=(zt-zb)*.98; nT=16
        ts=np.linspace(-1.38,1.38,801); cx=ax_*np.sin(ts); cz=zb+dz*np.cos(ts)**.8 if False else zb+dz*np.cos(ts); sl=np.r_[0,np.cumsum(np.hypot(np.diff(cx),np.diff(cz)))]; tot=sl[-1]; ww=np.array([1.22 if i in(7,8) else .98 if i in(6,9) else 1.0 if i in(5,10) else 1.05 for i in range(nT)]) if dirn<0 else np.ones(nT); ww=ww/ww.sum()*tot; at=np.cumsum(ww)-ww/2
        cur=lambda x:up*np.minimum(1,(x/ax_)**2)*.9 if False else 0
        for i in range(nT):
            t=np.interp(at[i],sl,ts); c=np.array([ax_*math.sin(t),root,zb+dz*math.cos(t)]); c[2]-=.0025*hs/.16; near=hv[np.argsort(np.abs(hv[:,0]-c[0]))[:8]][:,1]; c[1]=(near.max() if dirn<0 else near.min())+dirn*hh*(.04 if dirn<0 else .30); ou=norm(np.array([math.sin(t)/ax_,0,math.cos(t)/dz])); rt=np.cross([0,1,0],ou)
            tooth(c-ou*.004*0,rt,ou,ww[i]*.97,hh*(.93 if dirn<0 else .66)*(1.0+(.12 if i in(5,10) else 0))*rs.uniform(.95,1.05),.34*ww[i]+.006,jj,dirn,rs.uniform(.1,.9))
        # encía
        o=len(TV); K_=24
        for i in range(K_+1):
            t=-1.45+2.9*i/K_; ou=norm(np.array([math.sin(t)/ax_,0,math.cos(t)/dz])); c=np.array([ax_*1.0*math.sin(t),0,zb+dz*math.cos(t)]); near=hv[np.argsort(np.abs(hv[:,0]-c[0]))[:8]][:,1]; ro=(near.max() if dirn<0 else near.min())+dirn*hh*(.04 if dirn<0 else .30)
            for (oy,oo) in((-.04,-.010),(.06,.0035),(-.1,.0035),(-.24,-.006)): c2=c.copy(); c2[1]=ro+dirn*hh*oy; c2+=ou*oo*(hs/.16); TV.append(c2); TN.append(ou*1.0); TU.append((.75,.5)); TJ.append(jj)
        for i in range(K_):
            for k_ in range(3): a=o+i*4+k_; TF.extend([(a,a+4,a+1),(a+4,a+5,a+1)])
    addmesh(1,TV,TN,TU,TF,TJ)
    # lengua y fondo de la boca
    tg=G=='helper-tongue'; q=np.unique(F[tg]); r_=-np.ones(len(P),int); r_[q]=np.arange(len(q)); fq=r_[F[tg]]; tri=np.r_[fq[:,[0,1,2]],fq[:,[0,2,3]]]; Vt=P[q]; nt_=np.zeros_like(Vt); fn=np.cross(Vt[tri[:,1]]-Vt[tri[:,0]],Vt[tri[:,2]]-Vt[tri[:,0]])
    for i in range(3): np.add.at(nt_,tri[:,i],fn)
    addmesh(1,Vt,norm(nt_),[(.9,.5)]*len(Vt),tri,1.)
    # ---- ojos ----
    EV=[];EN=[];EU=[];EF=[]
    for e_,gg in zip(eyes,('helper-l-eye','helper-r-eye')):
        r0=er*1.0; o=len(EV); nu,nw=18,12
        for i in range(nw+1):
            th=i/nw*math.pi*.75
            for a in range(nu): t=a/nu*2*math.pi; dv=np.array([math.sin(th)*math.cos(t),math.sin(th)*math.sin(t),math.cos(th)]); bul=1+.06*max(0,1-(th/.42)**2); EV.append(e_+dv*r0*bul); EN.append(dv); EU.append((.5+.5*th/(math.pi*.75)*math.cos(t),.5+.5*th/(math.pi*.75)*math.sin(t)))
        for i in range(nw):
            for a in range(nu): b_=(a+1)%nu; q=o+i*nu; EF+=[(q+a,q+nu+a,q+b_),(q+b_,q+nu+a,q+nu+b_)]
    addmesh(3,EV,EN,EU,EF,0.)
    # ---- pelo: mechones que caen con la gravedad y resbalan por el cráneo ----
    HV=[];HN=[];HU=[];HF=[]; hd_i=np.where(fr)[0]; kd=cKDTree(H[hd_i]); 
    def lock(p,n_,L_,w_,comb,gr,seg=8,lift=.004,curl=0,jj=0):
        dr=norm(n_*.55+comb); pts=[];nr=[]; st=L_/seg; p=p-n_*.003; ph=rs.uniform(0,6)
        for i in range(seg+1):
            pts.append(p.copy()); dd,ii=kd.query(p); ii=hd_i[ii]; nn_=N[ii]; nr.append(nn_ if dd<.03*hs/.16 else norm(nn_+nr[-1]*2 if nr else nn_))
            dr=norm(dr+np.array([0,-1,0])*gr+comb*.25+np.array([math.sin(ph+i*1.3),0,math.cos(ph+i*1.7)])*curl); p=p+dr*st; dd,ii=kd.query(p); ii=hd_i[ii]; h_=(p-H[ii])@N[ii]; tg_=lift*(1+1.2*math.sin(i/seg*3))
            if dd<.05*hs/.16 and h_<tg_: p=p+N[ii]*(tg_-h_); dr=norm(dr-N[ii]*min(0,dr@N[ii]))
        o=len(HV); pts=np.array(pts); tn=norm(np.gradient(pts,axis=0)); tw=rs.uniform(-.5,.5)
        for i in range(seg+1):
            t=i/seg; wd=w_*(.55+.45*min(1,t*4))*(1-t**2.6)**.9+.0003; sd=norm(np.cross(tn[i],nr[i])); sd=norm(sd+nr[i]*tw*.5); no=norm(np.cross(sd,tn[i])); no=no if no@nr[i]>0 else -no
            for x,yy in((-1,-.18),(0,.34),(1,-.18)): HV.append(pts[i]+sd*x*wd+no*yy*wd); HN.append(norm(no+sd*x*.75)); HU.append((.5+x*.5,t))
        s_=rs.uniform(0,1)
        for i in range(seg):
            for k_ in range(2): a=o+i*3+k_; HF.extend([(a,a+1,a+3),(a+1,a+4,a+3)])
    ce=H[fr].mean(0)
    if sty!='calvo' or True:
        cand=np.where((scalp>.5)&(N[:,1]>-.6))[0]; m_={'flequillo':620,'flequillo2':560,'corto':620,'greñas':760,'corona':340,'calvo':170}[sty]; S_=hs/.16
        pick=[]; 
        if len(cand):      # reparto uniforme por la superficie
            pool=rs.choice(cand,min(len(cand),6000),replace=False); tr=[]; md=.62*math.sqrt(.12*S_*S_/m_); kk=[]
            for i in pool:
                if len(kk)<m_ and (not kk or np.min(((np.array(kk)-H[i])**2).sum(1))>md*md): kk.append(H[i]); pick.append(i)
        for i in pick:
            p=H[i]; n_=N[i]; rel=(p-ce); back=norm(np.array([rel[0]*.6,-.2,-1.])); fwd=norm(np.array([rel[0]*.8,-.25,1.])); side=norm(np.array([np.sign(rel[0]+1e-6),-.5,.0]))
            if sty in('flequillo','flequillo2'): comb=norm(np.array([rel[0]*5,-.3,.9 if rel[2]>-.02*S_ else -.7])); L_=(.12 if rel[2]>0 else .15)*S_*rs.uniform(.75,1.15); lock(p,n_,L_,.0125*S_*rs.uniform(.8,1.2),comb,.34,lift=.006*S_,curl=.10)
            elif sty=='corto': lock(p,n_,.052*S_*rs.uniform(.7,1.25),.0105*S_,norm(np.array([rel[0]*3,.1,.55])+rs.normal(0,.35,3)),.12,seg=5,lift=.005*S_,curl=.1)
            elif sty=='greñas': comb=norm(np.array([rel[0]*6,-.25,-.7])+rs.normal(0,.2,3)); lock(p,n_,.23*S_*rs.uniform(.6,1.1),.0125*S_*rs.uniform(.7,1.2),comb,.42,seg=10,lift=.008*S_,curl=.16)
            else: comb=norm(np.array([rel[0]*4,-.5,-.5])+rs.normal(0,.3,3)); lock(p,n_,(.13 if sty=='corona' else .2)*S_*rs.uniform(.4,1.1),.0075*S_,comb,.4,seg=8,lift=.005*S_,curl=.22)
        if cfg.get('beard'):
            cb_=np.where((beard>.6))[0]; 
            for i in rs.choice(cb_,min(420,len(cb_)),replace=False): lock(H[i],N[i],.075*S_*rs.uniform(.5,1.15),.0085*S_,norm(np.array([0,-1,.35])+rs.normal(0,.2,3)),.3,seg=5,lift=.005*S_,curl=.12)
    if HV:
        addmesh(2,HV,HN,HU,HF,0.)
        if cfg.get('beard'): pass
    # ---- empaquetado ----
    P_=np.array(parts['P'],np.float32); N_=np.array(parts['N'],np.float32); U_=np.array(parts['U'],np.float32); W_=np.array(parts['W'],np.float32); o4=np.argsort(-W_,1)[:,:4]; w4=np.take_along_axis(W_,o4,1); w4/=np.maximum(w4.sum(1,keepdims=True),1e-6); w8=np.round(w4*255).astype(int); w8[:,0]+=255-w8.sum(1)
    lo_=P_.min(0); hi_=P_.max(0); idx=np.concatenate([np.array(g_[0],np.uint32) for g_ in groups]); gr=[]; s0=0
    for g_ in groups: gr.append([s0,len(g_[0]),g_[1]]); s0+=len(g_[0])
    hdr=dict(n=len(P_),ni=int(len(idx)),lo=lo_.tolist(),hi=hi_.tolist(),groups=gr,jaw=pj.tolist(),eyes=[e.tolist() for e in eyes],er=float(er),top=float(top),mouth=mouth.tolist(),nose=nose.tolist(),hair=list(cfg['hc']),iris=list(cfg['eye']))
    js=json.dumps(hdr).encode(); js+=b' '*(-len(js)%4); raw=len(js).to_bytes(4,'little')+js+idx.astype(np.uint32).tobytes()+np.round((P_-lo_)/(hi_-lo_)*65535).astype(np.uint16).tobytes()+np.round(np.clip(U_,0,1)*65535).astype(np.uint16).tobytes()+np.round(np.c_[np.clip(N_,-1,1),np.zeros(len(P_))]*127).astype(np.int8).tobytes()+o4.astype(np.uint8).tobytes()+np.clip(w8,0,255).astype(np.uint8).tobytes()+np.round(np.clip(np.array(parts['J']),0,1)*255).astype(np.uint8).tobytes()+np.array(parts['H'],np.uint8).tobytes()
    open(OUTD+f'titan-{name}.pack','wb').write(gzip.compress(raw,9)); print(name,'verts',len(P_),'tris',len(idx)//3,'jaw',pj,'top',top,'er',er)
    np.savez(OUTD+f'{name}.npz',P=P_,N=N_,U=U_,I=idx,g=np.array(gr))
if __name__=='__main__':
    for k in sys.argv[1:]: build(k,CAST[k])
