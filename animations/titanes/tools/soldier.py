import sys, os, json, gzip, math; sys.path.insert(0,'/home/claude/tit')
from mh import *; import bpy, bmesh, cv2
from scipy.spatial import cKDTree
OUTD='/home/claude/tit/out/'; os.makedirs(OUTD,exist_ok=True)
X='expression/units/caucasian/'; M_='macrodetails/universal-male-'; RES=int(os.environ.get('RES',2048)); RN=int(os.environ.get('RN',2048))
def mus(age,m,w,k=1): return {M_+f'{age}-{m}muscle-{w}weight':k}
EY='eyes/*-eye-'
# ---- reparto: cuerpos corrientes con algo que no cuadra ----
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
def soldier(name,cfg):
    print('==',name); V=morph(prune(cfg['t'])); J=joints(V)
    R={}; s=math.radians
    for S,q in(('L',1),('R',-1)):
        for fi in range(1,6):
            for k in(1,2,3):
                b=f'finger{fi}-{k}.{S}'; B=SK['bones'][b]; dr=norm(J[B['tail']]-J[B['head']]); side=norm(np.cross(dr,[0,1,0])*1.); R[b]=rotm(side,-s([0,78,96,62][k])) if fi>1 else rotm(norm(np.array([-.25*q,.35,1.])),-q*s([0,18,34,40][k]))@rotm(side,-s([0,8,14,14][k]))
        R['upperarm01.'+S]=rotm([0,0,1],q*s(46))
    P=retarget(pose(V,R),cfg['rad']); jw=np.zeros(len(V0))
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
    # ---- malla de piel con corte limpio en el cuello ----
    b=(G=='body'); b&=(P[F][:,:,1].mean(1)<1.515)|(np.abs(P[F][:,:,0]).mean(1)>.16); f=F[b]; ft=FT[b]; use=np.unique(f); re=-np.ones(len(P),int); re[use]=np.arange(len(use))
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
        m=np.clip((1.2-H[:,1])/.03,0,1)*np.clip((H[:,1]-.95)/.03,0,1)*(fz>.35)*np.clip((.085-ax)/.02,0,1); dsp+=cfg['abs']*m*(.006*np.abs(np.sin((H[:,1]-.95)*math.pi/.062))**.6*np.abs(np.sin(np.clip(ax/.07,0,1)*math.pi))**.6-.002); dsp-=.004*np.exp(-(H[:,0]/.006)**2)*(fz>.35)*np.clip((H[:,1]-.98)/.05,0,1)*np.clip((1.37-H[:,1])/.03,0,1)*tor
    H=H+N*dsp[:,None]; hm.vertices.foreach_set('co',bl(H).astype(np.float32).ravel()); hm.update()
    ax=np.abs(H[:,0]); y=H[:,1]; z=H[:,2]; rn=np.random.RandomState(5)
    def nz(sc_,o=0):
        q=H*sc_+o; i=np.floor(q).astype(np.int64); t=q-i; t=t*t*(3-2*t); r=0
        for a_ in range(8):
            k=np.array([a_&1,a_>>1&1,a_>>2&1]); c=i+k; h_=np.modf(np.abs(np.sin(c@np.array([127.1,311.7,74.7]))*43758.5453))[0]; r=r+h_*np.prod(np.where(k,t,1-t),1)
        return r
    st=lambda a_,b_,v:np.clip((v-a_)/(b_-a_),0,1); arm=np.clip(hw[5]+hw[6]+hw[7]+hw[8]+hw[9]+hw[10],0,1); leg=np.clip(hw[11]+hw[12]+hw[13]+hw[14]+hw[15]+hw[16],0,1)
    hand=st(.695,.70,ax); boot=(1-st(.452,.456,y))*(leg>.2); open_=(ax<.032+.05*st(1.15,1.42,y)**1.5)&(N[:,2]>.05)&(y<1.47); jack=np.clip(st(1.128,1.132,y),0,1)*(~open_)*(1-hand); jack=np.where(arm>.6,1-hand,jack); trou=(1-st(.985,.99,y))*(1-boot)*(arm<.5)
    fold=1-np.abs(nz(np.array([26,13,26]))*2-1); fold2=1-np.abs(nz(np.array([15,52,40]),7)*2-1); near=lambda c,r_,v:np.exp(-((v-c)/r_)**2)
    armf=1-np.abs(nz(np.array([44,17,17]),3)*2-1); wr_=(.25+.9*near(.47,.09,ax)+.5*near(.24,.06,ax)+.6*near(.68,.04,ax))*(arm>.4)*armf**2+(arm<=.4)*(.35*fold**2+.6*near(1.16,.05,y)*fold2**2+.9*near(.50,.05,y)*fold2**2*(leg>.2)+.7*near(.86,.06,y)*fold2**2)
    legx=np.where(y>.48,.1+.012*st(.9,.48,y),.112); la=np.arctan2(z,(ax-legx)); band=lambda c,w_,v:np.clip(1.6-np.abs(v-c)/w_,0,1)
    strap=np.zeros(n)
    for yy in(.72,.55): strap=np.maximum(strap,band(yy+.012*np.sin(la),.0075,y)*(leg>.6))
    strap=np.maximum(strap,band(0,.10,la)*(leg>.5)*(y>.5)*(y<.95)); strap=np.maximum(strap,band(.985,.017,y)*(arm<.4)); strap=np.maximum(strap,band(1.255,.010,y+.02*ax)*(arm<.35)); vs_=band(.082,.010,ax-.05*st(1.2,1.42,y)*0)*(arm<.45)*(y>.985); strap=np.maximum(strap,vs_)
    strap=np.maximum(strap,band(0,.011,(ax*.9-(1.36-y)*.42))*(N[:,2]<-.2)*(y>1.0)*(arm<.4)); bstr=np.maximum(band(.405,.010,y),band(.30,.009,y))*boot; bstr=np.maximum(bstr,band(.105,.010,y+.25*z)*boot)
    buck=np.clip(1.5-np.maximum(np.abs(ax-.082)/.014,np.abs(y-1.253)/.014),0,1)*(N[:,2]>.2)*(arm<.3); buck=np.maximum(buck,np.clip(1.5-np.maximum(ax/.026,np.abs(y-.985)/.02),0,1)*(N[:,2]>.2))
    cuff=near(.685,.012,ax); hem=near(1.136,.007,y)*(arm<.5); lap=np.clip(1-np.abs(ax-(.032+.05*st(1.15,1.42,y)**1.5)-.012)/.014,0,1)*(N[:,2]>.05)*(y>1.13)*(y<1.45)
    dsp=trou*(.008+.009*wr_)+(arm<.5)*(y>.985)*.008+jack*(.012+.011*wr_+.006*cuff+.005*hem+.005*lap)+boot*(.014+.006*near(.445,.008,y)+.004*fold2**2*near(.16,.06,y))+np.maximum(strap*(jack<.5)*(1-boot),strap*(jack>=.5)*.0)*.006+bstr*.005+buck*.007
    strap*=np.where((jack>.5)&(y>1.13),0,1)*(1-boot)*(1-hand); dsp*=(1-hand)
    H=H+N*dsp[:,None]; hm.vertices.foreach_set('co',bl(H).astype(np.float32).ravel()); hm.update()
    def att(nm,a): hm.attributes.new(nm,'FLOAT','POINT').data.foreach_set('value',np.asarray(a,np.float32))
    for nm,a in dict(red=jack*(1-hand),lips=np.maximum(boot,0),dark=np.maximum(strap,bstr),scalp=buck,nip=hand,hd=trou,ext=arm*0+hand).items(): att(nm,np.clip(a,0,1))
    # la malla baja también se hincha, para que la silueta sea la de la ropa
    q=cKDTree(ub(bl(H-N*dsp[:,None]))); 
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
    bp=add('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.0012; L(hgt,bp.inputs['Height']); L(bp.outputs[0],bs.inputs['Normal'])
    hm.materials.clear(); hm.materials.append(mt)
    lm=bpy.data.materials.new('lo'); lm.use_nodes=True; img=lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active=img; me.materials.append(lm)
    lv=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',lv); lv=ub(lv.reshape(-1,3)); dd_,ii_=q.query(lv,k=6); lv=lv+(N[ii_]*dsp[ii_][...,None]).mean(1); me.vertices.foreach_set('co',bl(lv).astype(np.float32).ravel()); me.update()
    def bake(kind,res,samples,flt=False):
        im=bpy.data.images.new(kind,res,res,alpha=False,float_buffer=flt); im.colorspace_settings.name='Non-Color'; img.image=im; sc.cycles.samples=samples
        for o in bpy.context.selected_objects: o.select_set(False)
        hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active=lo; hi.hide_render=False
        bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.012,max_ray_distance=.03,margin=10)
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
    n1=Dn[...,0]; n2=Dn[...,1]; c=np.ones((RES,RES,3))*s2l((.80,.77,.69)); weave=.9+.2*n2
    c=lerp(c,s2l((.80,.76,.68))*np.ones(3),np.clip(C[...,2],0,1)); c=lerp(c,s2l((.45,.29,.165))*np.ones(3),np.clip(B[...,0],0,1)); c=lerp(c,s2l((.205,.115,.07))*(.7+.7*n1[...,None]),np.clip(B[...,1],0,1)); c=lerp(c,s2l((.24,.135,.08))*np.ones(3),np.clip(B[...,2],0,1)); c=lerp(c,s2l((.80,.60,.50))*np.ones(3),np.clip(C[...,1],0,1)); c=lerp(c,s2l((.62,.60,.56))*np.ones(3),np.clip(C[...,0],0,1)); c*=weave[...,None]; c*=(1-.35*np.clip((E_[...,2]-.5)*3,0,1)*(1-C[...,1]))[...,None]
    # trazo de tinta en los pliegues: así dibuja el músculo el anime
    aoF=np.clip(A[...,0],0,1); fine=np.clip(A[...,1],0,1); pt=A[...,2]; cav=np.clip((.495-pt)*44,0,1); ink=np.clip(cav*1.0+np.clip((.86-fine)*2.6,0,1)*.9,0,1)
    c=lerp(c,c*np.array([.24,.12,.11]),ink*.94); edge=np.clip((pt-.512)*22,0,1); c=lerp(c,np.minimum(1,c*1.35+.03),edge*.5); c*=np.array([.0,.0,.0])+((.34+.66*aoF)[...,None]**np.array([.8,1.15,1.2]))
    srgb=np.clip(c,0,1)**(1/2.2); cv2.imwrite(OUTD+f'{name}-c.webp',(srgb[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,int(os.environ.get('Q',84))])
    # normal: xy; en el azul, la oclusión, que ahorra una textura
    nn=nor.copy(); nn[...,2]=cv2.resize(aoF.astype(np.float32)*(.5+.5*(1-ink)).astype(np.float32),(RN,RN)); cv2.imwrite(OUTD+f'{name}-n.webp',(np.clip(nn[...,::-1],0,1)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
    # ---- malla baja: corte del cuello y triángulos ----
    bm=bmesh.new(); bm.from_mesh(me); ge=bm.verts[:]+bm.edges[:]+bm.faces[:]; r=bmesh.ops.bisect_plane(bm,geom=ge,plane_co=(0,0,9),plane_no=(0,0,1)); ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
    ed=[e for e in ed if max(abs(v.co.x) for v in e.verts)<.16]; bmesh.ops.split_edges(bm,edges=ed); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.verts.ensure_lookup_table()
    uvl=bm.loops.layers.uv.active; wl=[bm.verts.layers.float['w%d'%i] for i in range(17)]; jl=bm.verts.layers.float['jw']; cen=cKDTree(lv); Nb=norm_v=None
    me2=me; nv={}; PV=[];PN=[];PU=[];PW=[];PJ=[];PP=[];I=[]
    loN=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('normal',loN); loN=ub(loN.reshape(-1,3))
    comp={}      # parte: 1 = cabeza (por encima del corte)
    for fa in bm.faces:
        cz=fa.calc_center_median(); up_=0
        for lp in fa.loops:
            u=lp[uvl].uv; k=(lp.vert.index,round(u.x,5),round(u.y,5),up_)
            if k not in nv:
                co=lp.vert.co; p=np.array([co.x,co.z,-co.y]); dd,ii=cen.query(p,k=3); wv=1/(dd+1e-5); nv[k]=len(PV); PV.append(p); PN.append(norm((loN[ii]*wv[:,None]).sum(0))); PU.append((u.x,1-u.y)); PW.append([lp.vert[w_] for w_ in wl]); PJ.append(lp.vert[jl]); PP.append(up_)
            I.append(nv[k])
    groups=[[I,0]]
    parts=dict(P=PV,N=PN,U=PU,W=PW,J=PJ,H=PP)
    def addmesh(gid,V_,N_,U_,F_,jv,col=None):
        o=len(parts['P']); parts['P']+=list(V_); parts['N']+=list(N_); parts['U']+=list(U_); e=[0]*17; e[4]=1; parts['W']+=[e]*len(V_); parts['J']+=list(jv if hasattr(jv,'__len__') else [jv]*len(V_)); parts['H']+=[1]*len(V_); groups.append([[int(i)+o for i in np.asarray(F_).ravel()],gid])
    # ---- empaquetado ----
    P_=np.array(parts['P'],np.float32); N_=np.array(parts['N'],np.float32); U_=np.array(parts['U'],np.float32); W_=np.array(parts['W'],np.float32); o4=np.argsort(-W_,1)[:,:4]; w4=np.take_along_axis(W_,o4,1); w4/=np.maximum(w4.sum(1,keepdims=True),1e-6); w8=np.round(w4*255).astype(int); w8[:,0]+=255-w8.sum(1)
    lo_=P_.min(0); hi_=P_.max(0); idx=np.concatenate([np.array(g_[0],np.uint32) for g_ in groups]); gr=[]; s0=0
    for g_ in groups: gr.append([s0,len(g_[0]),g_[1]]); s0+=len(g_[0])
    hdr=dict(n=len(P_),ni=int(len(idx)),lo=lo_.tolist(),hi=hi_.tolist(),groups=gr,soldado=1)
    js=json.dumps(hdr).encode(); js+=b' '*(-len(js)%4); raw=len(js).to_bytes(4,'little')+js+idx.astype(np.uint32).tobytes()+np.round((P_-lo_)/(hi_-lo_)*65535).astype(np.uint16).tobytes()+np.round(np.clip(U_,0,1)*65535).astype(np.uint16).tobytes()+np.round(np.c_[np.clip(N_,-1,1),np.zeros(len(P_))]*127).astype(np.int8).tobytes()+o4.astype(np.uint8).tobytes()+np.clip(w8,0,255).astype(np.uint8).tobytes()+np.round(np.clip(np.array(parts['J']),0,1)*255).astype(np.uint8).tobytes()+np.array(parts['H'],np.uint8).tobytes()
    open(OUTD+f'{name}.pack','wb').write(gzip.compress(raw,9)); print(name,'verts',len(P_),'tris',len(idx)//3)
    np.savez(OUTD+f'{name}.npz',P=P_,N=N_,U=U_,I=idx,g=np.array(gr))

soldier('soldado',dict(t={'macrodetails/caucasian-male-young':1,**mus('young','average','average',1)},rad=dict(neck=1,ha=1.05,ft=1.05,chest=1.06,ua=1.02),skin=(.8,.6,.5)))
