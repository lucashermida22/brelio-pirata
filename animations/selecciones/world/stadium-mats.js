// Materiales del estadio. Las superficies (hormigón, chapa, vinilo…) comparten un solo shader para gastar pocas llamadas.

// Paleta de equipos: hasta 4 colores a la vez (con más equipos, stadium.js los va rotando).
export const PAL = `
vec3 pal(float i){ i=mod(floor(i+.5),max(uNC,1.)); return i<.5?uC0:i<1.5?uC1:i<2.5?uC2:uC3; }
`;
const FRAG = PAL + `
// raya filtrada: 1 dentro de una junta de ancho w cada p metros; se apaga sola a lo lejos
float joint(float x,float p,float w){ float fw=fwidth(x)+1e-5; float d=abs(fract(x/p+.5)-.5)*p; return clamp((w*.5-d)/fw+.5,0.,1.)*min(1.,w/fw); }
float near(float s){ return clamp(1.5-fwidth(vUV.y+vUV.x)/s,0.,1.); } // 1 si un detalle de s metros se distingue
vec3 bump(vec3 n,float h,float k){ vec3 dx=dFdx(vWP),dy=dFdy(vWP); vec3 r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-k*g); }
`;

export const STRUCT = FRAG + `
float estrella(vec2 p,float r){ const vec2 k1=vec2(.809017,-.587785),k2=vec2(-k1.x,k1.y); p.x=abs(p.x); p-=2.*max(dot(k1,p),0.)*k1; p-=2.*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=r; vec2 ba=.45*vec2(-k1.y,k1.x)-vec2(0.,1.); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }
float crest(vec2 p){ // trama del túnel: estrella dentro de un rombo
  vec2 q=abs(p); float fw=fwidth(p.x)+fwidth(p.y)+1e-4; float ring=clamp((.03-abs(q.x+q.y-.62))/fw+.5,0.,1.); return max(ring,clamp(-estrella(p,.3)/fw+.5,0.,1.)); }
// recorta la distancia al óvalo de la fachada (0 en el pórtico, crece hacia fuera)
float oval(vec2 p){ return length(max(abs(p)-vec2(47.,28.),0.))-90.; }
void base(inout Surface s){
  int id=int(vUV2.x+.5); float k=vUV2.y; vec3 col=vCol.rgb*vCol.rgb; float ao=vCol.a; vec2 uv=vUV; vec3 wp=vWP; vec3 n=normalize(vN); s.normal=gl_FrontFacing?n:-n;
  s.ao=ao; s.metal=0.; s.emissive=vec3(0.); s.clear=0.;
#ifdef FUERA
  const float uWaves=2.; float fd=oval(wp.xz); float fa=atan(wp.x,wp.z)/6.2832; vec3 fg=mix(pal(floor(fa*uNC*2.+uTime*.045+.05)),vec3(1.,.95,.9),.25)*(fd>0.?1.1*exp(-fd*.05)*max(n.y*.55+.45,.12):.10)*clamp(1.3-wp.y*.022,.15,1.);
  float und=exp(-abs(fd+3.)*.28)*step(wp.y,6.6); fg+=vec3(1.,.74,.48)*und*(.62+.35*abs(n.y)); vec2 sp=wp.xz-vec2(31.,127.); if(wp.y>3.4&&dot(sp,sp)<9.){ float up=0.; for(int i=0;i<4;i++){ vec3 L=vec3(31.+(i<2?-1.8:1.8),1.7,127.+((i&1)==0?-1.5:1.5))-wp; up+=max(dot(n,normalize(L)),0.)*6./dot(L,L); } fg+=vec3(1.,.82,.56)*up*3.2; } fg*=uBounce*ao;
#define ADDG s.emissive+=s.albedo*fg*(1.-.45*s.metal);
#else
#define ADDG
#endif
  if(id==3){ s.albedo=vec3(0.); s.emissive=col*k; s.rough=.5; return; }
  if(id==4){ float a=atan(wp.x,wp.z)/6.2832; float w=smoothstep(.42,.58,fract(a*uNC*2.+uTime*.05+(abs(wp.x)<4.5&&wp.z>40.&&wp.y<5.?(wp.z*.045-uTime*.35):0.))); s.albedo=vec3(0.); float pulse=.75+.25*sin(uTime*3.+a*60.); s.emissive=mix(pal(floor(a*uNC*2.)),pal(floor(a*uNC*2.)+1.),w)*k*pulse; return; }
  float g=fbm(wp.xz*.35+wp.y*.21), f=noise(uv*7.);
  if(id==0||id==5||id==8){
    float fine=noise(uv*38.)*.5+noise(uv*90.)*.5; float nr=near(.05);
    vec3 c=(id==0?col:vec3(.27,.268,.26))*mix(.72,1.16,g)*(1.+(fine-.5)*.28*nr);
    s.rough=.78-.2*g;
    if(id==0){
      float j=max(joint(uv.x,2.4,.018),joint(uv.y,1.25,.014)); c*=1.-.55*j;
      vec2 h=(fract(uv/vec2(1.2,.625))-.5)*vec2(1.2,.625); c*=1.-.6*smoothstep(.026,.016,length(h))*near(.04);
      float st=smoothstep(.5,.86,noise(vec2(uv.x*2.6,uv.y*.16+wp.y*.1)))*(.45+.55*g); c*=1.-.34*st; s.rough+=.08*st;
      s.normal=bump(s.normal,(fine*.0016+f*.002)*nr-j*.004,1.);
    } else if(id==5&&k<.5){ // huella: suciedad, chicles, papeles y manchas de bebida
      float b=smoothstep(.62,.8,noise(uv*vec2(1.7,3.1)+7.)); c*=1.-.35*b; s.rough=mix(s.rough,.3,b*.8);
      float gum=smoothstep(.93,.96,hash21(floor(uv*9.)))*near(.08); c=mix(c,vec3(.04),gum*.6);
      float pap=step(.985,hash21(floor(uv*vec2(4.,5.))+3.))*near(.15); vec2 pq=fract(uv*vec2(4.,5.)); pap*=step(max(abs(pq.x-.5),abs(pq.y-.5)),.3); c=mix(c,vec3(.7),pap);
      c*=.75+.25*smoothstep(0.,.05,uv.y);
    } else if(id==5){ c*=.82; }
    if(id==8){ float e=smoothstep(.07,.05,uv.y); float worn=smoothstep(.25,.6,noise(uv*vec2(5.,40.))); c=mix(c,vec3(.75,.42,.02),e*(.45+.55*worn)); }
    if(id!=0) c*=.12+.88*clamp(fract(k)*2.5,0.,1.); s.albedo=c; ADDG return; }
  if(id==1){ s.albedo=col*(.9+.2*g); s.metal=k>.05?1.:0.; s.rough=mix(.55,.22,k)+.12*noise(uv*vec2(3.,.7)); ADDG return; }
  if(id==2){ float j=max(joint(uv.x,1.5,.012),joint(uv.y,.9,.01)); s.albedo=col*(1.-.75*j)*(.9+.2*g); s.rough=.32+.18*f+.3*j; s.clear=.25; 
    float sm=smoothstep(.55,.9,fbm(uv*vec2(.8,.25)+3.)); s.rough+=.12*sm; s.normal=bump(s.normal,-j*.004,1.); ADDG return; }
  if(id==6){ // suelo del túnel: vinilo brillante, césped artificial en el centro y flechas al campo
    float x=uv.x, z=uv.y; float mid=smoothstep(1.24,1.22,abs(x)); float ed=smoothstep(.03,.015,abs(abs(x)-1.27));
    float blade=noise(vec2(x*160.,z*42.))*.6+noise(vec2(x*70.,z*90.))*.4; float nb=near(.03); vec3 turf=mix(vec3(.022,.075,.012),vec3(.055,.16,.022),mix(.5,blade,nb))*(.85+.3*g);
    vec3 vin=vec3(.012,.013,.017)*(1.+.6*f); float ar=0.; vec2 q=vec2(abs(x),fract(z/6.4)*6.4-3.2); ar=step(abs(q.y-q.x*.9),.16)*step(q.x,.86);
    turf=mix(turf,vec3(.62),ar*.8*(.7+.3*blade));
    float scuff=smoothstep(.62,.8,fbm(vec2(x*1.8,z*.9)))*.5; s.albedo=mix(vin,turf,mid)+ed*vec3(.7); s.rough=mix(mix(.09,.3,scuff+.15*f),.86,mid); s.clear=0.; s.ao=mix(1.,.5,smoothstep(2.9,3.5,abs(x)));
    vec3 V=normalize(uCam-wp), nn=normalize(vec3((noise(vec2(x*3.,z*3.))-.5)*.022,1.,(noise(vec2(x*3.+9.,z*3.))-.5)*.022)); vec3 r=reflect(-V,nn); float bl=.03+s.rough*.55; float tc=3.19/max(r.y,1e-3), tw=((r.x>0.?3.5:-3.5)-wp.x)/(abs(r.x)<1e-4?1e-4:r.x); vec3 rc=vec3(0.);
    float th=min(tc,tw), hz=wp.z+r.z*th; float tm=r.z<0.?(42.-wp.z)/r.z:1e5;
    if(tm<th){ float el=r.y/max(-r.z,1e-3); vec2 pq=vec2((wp.x+r.x*tm)*2.+r.x/max(-r.z,.01)*90.,el*70.); float cr=noise(pq)*.7+noise(pq*2.7)*.5; rc=mix(vec3(.05,.10,.035),vec3(.13,.13,.15)*(.35+1.1*cr),smoothstep(.0,.05,el))*uLights*(1.25-.8*smoothstep(.1,.36,el)); rc+=vec3(1.)*1.5*uLights*smoothstep(.13,.0,abs(el-.44))*pow(.5+.5*cos(pq.x*.5),10.); rc+=mix(pal(0.),vec3(1.),.3)*1.2*smoothstep(.012,.0,abs(el-.03)); } else if(tc<tw){ float hx=abs(wp.x+r.x*tc); float dz=abs(mod(hz-42.7-hx*.615+1.6,3.2)-1.6)*.85; float w=.045+bl*tc*.5; rc=vec3(.9,.95,1.)*15.*(.045/w)*smoothstep(w*1.5,0.,dz)*smoothstep(2.65,2.5,hx)*step(43.,hz)*step(hz,71.); rc+=vec3(.02); }
    else { float hy=wp.y+r.y*tw, w=.02+bl*tw*.4; vec3 pc=pal(r.x<0.?1.:0.); float bay=abs(fract((hz-42.4)/3.2)-.5)*2.; rc=pc*.42*smoothstep(.75-w,.75+w,hy)*smoothstep(2.55+w,2.55-w,hy)*smoothstep(1.,.9,bay); rc+=pal(floor(hz*.1))*4.*(.05/(.05+w))*smoothstep(.1+w,0.,abs(hy-.255)); rc+=pal(1.)*4.*(.02/(.02+w))*smoothstep(1.-.05-w,1.,bay)*step(hy,2.86); }
    float F=.045+.95*pow(1.-max(dot(V,nn),0.),5.); s.emissive+=rc*F*(1.-mid)*(1.-ed)*(1.-.6*scuff)*step(wp.z,71.9)*step(42.,wp.z); s.emissive+=(pal(1.)*step(x,0.)+pal(0.)*step(0.,x))*exp(-(3.5-abs(x))*3.2)*.05; if(mid<.5) s.rough=max(s.rough,.22);
    s.normal=mix(s.normal,normalize(s.normal+vec3(blade-.5,0.,f-.5)*.5*nb),mid); return; }
  if(id==7){ // podio y peldaños: losas grandes, algo mojadas
    if(k<.5) uv=wp.xz; float row=floor(uv.y/1.2); vec2 q=vec2(uv.x+row*.7,uv.y); float j=k>.5?joint(uv.x,2.,.012):max(joint(q.x,1.8,.012),joint(q.y,1.2,.012)); float t=hash21(vec2(floor(q.x/1.8),row)+.5); float wet=smoothstep(.38,.68,fbm(wp.xz*.16+3.));
    s.albedo=col*(.86+.14*mix(.5,t,near(1.)))*(1.-.6*j)*(1.-.45*wet)*(.8+.4*g); s.rough=mix(.62-.1*t,.08,wet*.9); s.normal=bump(s.normal,(noise(wp.xz*60.)*.0012*(1.-wet)-j*.003)*near(.05),1.); ADDG
#ifdef FUERA
    if(n.y>.9){ vec3 V=normalize(uCam-wp), nn=normalize(vec3((noise(wp.xz*1.7)-.5)*.05,1.,(noise(wp.xz*1.7+9.)-.5)*.05)); vec3 r=reflect(-V,nn); vec3 h=wp; float tt=0.; for(int i=0;i<7;i++){ float d=oval(h.xz)-2.5; if(d<.05||tt>120.) break; tt+=max(d,.3); h=wp+r*tt; } float hit=step(oval(h.xz),3.2);
      float fa2=atan(h.x,h.z)/6.2832; float ph=fa2*uNC*uWaves+uTime*.045+.10*sin((h.y-7.)/45.*7.+fa2*31.4+uTime*.5); vec3 fc=mix(pal(floor(ph)),pal(floor(ph)+1.),smoothstep(.93,1.,fract(ph))); float up=smoothstep(6.6,7.8,h.y)*smoothstep(46.,34.,h.y); vec2 dg=vec2(fa2*112.,(h.y-7.35)/5.4); float cell=max(joint(dg.x+dg.y,1.,.09),joint(dg.x-dg.y,1.,.09)); vec3 rc=fc*.85*up*(1.-.7*cell)+vec3(1.,.75,.5)*.75*(1.-smoothstep(5.6,6.3,h.y))*step(.2,h.y);
      float F=.04+.96*pow(1.-max(dot(V,nn),0.),5.); s.emissive+=rc*hit*F*uBounce*(.18+.82*wet)*(1.-.6*j); }
#endif
    return; }
  if(id==9){ // panel retroiluminado del túnel con trama de escudos
    vec2 q=vec2(uv.x*1.35,(uv.y-.75)*1.35); float r=floor(q.y); vec2 c=vec2(fract(q.x+r*.5)-.5,fract(q.y)-.5); float l=crest(c*1.25);
    float bay=fract((uv.x-42.4)/3.2); float vg=smoothstep(0.,.13,bay)*smoothstep(1.,.87,bay); vec3 tc=pal(k<0.?1.:0.); float sweep=.65+.5*smoothstep(.75,1.,sin(uv.x*.42+uTime*2.2));
    float yy=(uv.y-.75)/1.8; float edge=.42+.85*(exp(-yy*7.)+exp(-(1.-yy)*7.)); float hot=.8+.2*sin(uv.x*13.)*exp(-min(yy,1.-yy)*9.); vec3 em=tc*(.16+.42*l)*vg*sweep*edge*hot*2.; em+=mix(tc,vec3(1.),.6)*l*.12*vg*edge; em*=1.-.10*noise(uv*vec2(1.3,4.));
    vec3 V=normalize(uCam-wp); vec3 rv=reflect(-V,s.normal); float tt=(3.19-wp.y)/max(rv.y,1e-3); vec2 hh=wp.xz+rv.xz*tt; float dz=abs(mod(hh.y-42.7-abs(hh.x)*.615+1.6,3.2)-1.6)*.85; float F=.04+.96*pow(1.-max(dot(V,s.normal),0.),5.); float rr=rv.y>0.?smoothstep(.2,0.,dz)*smoothstep(2.65,2.5,abs(hh.x)):0.;
    s.albedo=vec3(.015); s.rough=.16; s.clear=0.; s.emissive=em*.72+vec3(.9,.95,1.)*7.*rr*F; return; }
  if(id==10){ s.albedo=col*(.85+.3*f); s.rough=.42+.2*f; s.clear=.2; s.normal=bump(s.normal,noise(uv*220.)*.0006*near(.01),1.); return; }
  s.albedo=col; s.rough=.6;
}
#ifdef TUNEL
// El túnel lleva su propia luz calculada (tubos en flecha, boca y rebotes): los focos del campo no entran aquí.
vec3 luz(vec3 p,vec3 n){ vec3 e=vec3(0.); float c0=floor((p.z-43.6)/3.2+.5);
  for(int i=-1;i<=1;i++){ float zk=43.6+3.2*(c0+float(i)); if(zk<43.||zk>71.) continue; for(int j=0;j<4;j++){ float u=(float(j)-1.5)*1.3; vec3 L=vec3(u,3.16,zk-.9+abs(u)*.615)-p; float d2=dot(L,L); e+=vec3(.88,.94,1.)*max(dot(n,L),0.)/(sqrt(d2)*(d2+.12)); } }
  vec3 M=vec3(p.x*.4,1.9,42.)-p; float m2=dot(M,M); e=e*.62+vec3(.75,.86,1.)*uLights*max(dot(n,M)/sqrt(m2),0.)*9./(m2+9.);
  float side=smoothstep(.2,3.4,abs(p.x)); e+=(p.x>0.?pal(0.):pal(1.))*.05*side; e+=vec3(1.,.98,.94)*uLights*.95*max(n.y*.75+.25*max(-n.z,0.),0.)*smoothstep(46.5,41.8,p.z-p.y*.4); return e+vec3(.018,.02,.024); }
#endif
void surf(inout Surface s){
  base(s);
#ifdef TUNEL
  int id=int(vUV2.x+.5); if(id==3||id==4) return; vec3 n=s.normal; float c=s.ao; c*=mix(.45,1.,smoothstep(0.,.5,abs(n.y)>.5?3.5-abs(vWP.x):vWP.y)); vec3 V=normalize(uCam-vWP); float F=.04+.5*pow(1.-max(dot(V,n),0.),5.)*(1.-s.rough);
  vec3 e=luz(vWP,n)*c; s.emissive+=s.albedo*e*mix(1.,.35,s.metal); vec3 r=reflect(-V,n); s.emissive+=mix(vec3(F),s.albedo,s.metal)*luz(vWP,normalize(mix(n,r,.8)))*c*.9; s.albedo=vec3(0.);
#endif
}`;

// Butacas: una cinta por fila recortada en asientos sueltos.
export const SEATS = FRAG + `
void surf(inout Surface s){
  float fw=fwidth(vUV.x); float cell=floor(vUV.x), x=fract(vUV.x)-.5, v=vUV.y; float nearK=1.-smoothstep(.25,.6,fw);
  float a; if(v<1.){ vec2 q=abs(vec2(x,(v-.42)*.86))-vec2(.33,.27); a=length(max(q,0.))+min(max(q.x,q.y),0.)-.13; } else { vec2 q=abs(vec2(x,(v-1.4)*.62))-vec2(.35,.32); a=length(max(q,0.))+min(max(q.x,q.y),0.)-.09; }
  if(a>0.&&nearK>.5) discard;
  float h=hash21(vec2(cell,floor(vWP.y*3.1))); float sec=noise(vWP.xz*.09); vec3 c=mix(vec3(.012,.035,.16),vec3(.02,.075,.33),h);
  c=mix(c,vec3(.34,.36,.40),step(.93,fract(h*7.13+sec*.6))); c=mix(c,pal(floor(h*37.))*.42,step(.93,fract(h*3.7)));
  c*=.10+.90*vUV2.y; s.albedo=c*(.85+.3*noise(vUV*vec2(3.,9.))); s.rough=.38+.15*noise(vWP.xz*9.); s.clear=.2; s.ao=vCol.a*(1.-.35*smoothstep(-.12,0.,a)*nearK);
  if(v<1.){ float sl=smoothstep(.018,.0,abs(abs(x)-.09)-.0)*step(abs(v-.3),.13)*nearK; s.albedo*=1.-.8*sl; float num=step(abs(x),.06)*step(abs(v-.62),.05); s.albedo=mix(s.albedo,vec3(.7),num*nearK*.8*step(.3,hash21(floor(vUV*vec2(26.,36.))))); }
  vec3 up=vec3(0.,1.,0.); vec3 T=normalize(cross(up,s.normal)); s.normal=normalize(s.normal-T*x*1.1*nearK*sign(vUV.y<1.?1.:-.4));
}`;

// Cojines de ETFE con LED dentro: ondas de color de equipo y un rótulo gigante difuminado.
export const FACADE = FRAG + `
void surf(inout Surface s){
  vec2 q=vUV; float cu=vUV2.x-(q.x-q.y)*.5, cv=vUV2.y-(q.x+q.y-1.)/HALF; vec3 rnd=vCol.rgb; float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y))*4.7; float fw=fwidth(e)+1e-4;
  float a=cu/CELLS; float t=uTime;
  // color: sectores que giran, con el límite mordido cojín a cojín
  float ph=a*uNC*uWaves+t*.045+.10*sin(cv*7.+a*31.4+t*.5)+(rnd.r-.5)*.09; float i=floor(ph), f=fract(ph); vec3 c0=pal(i), c1=pal(i+1.); vec3 col=mix(c0,c1,smoothstep(.93,1.,f));
  float wave=.5+.5*sin(a*6.2832*6.-t*1.3+cv*5.); float wave2=smoothstep(.7,1.,sin(a*6.2832*3.+t*.9-cv*9.+rnd.g*1.4)); float tw=step(.985,fract(rnd.b+t*.11+rnd.g*3.));
  float b=.42+.5*wave+.75*wave2; col=mix(col,vec3(1.,.97,.92),.55*wave2*.6+.8*tw);
  // rótulo: máscara dibujada en un lienzo, centrada en cada lado
  float L=885.; float sd=fract(vUV2.x/CELLS*4.+.5)-.5; float side=mod(floor(vUV2.x/CELLS*4.+.5),4.); float sidx=side<.5?1.:mod(side,2.)>.5?0.:mod(floor(t/6.),2.); vec2 tq=vec2(sd*L/4./118.+.5,1.-(vUV2.y-.32)/.32); vec2 tin=step(abs(tq-.5),vec2(.495)); float m=textureLod(uText,vec2(clamp(tq.x,0.,1.),(clamp(tq.y,.01,.99)+sidx)*.5),1.).r*tin.x*tin.y*uTextK;
  float txt=smoothstep(.12,.88,m); b*=1.-.55*uTextK*smoothstep(.62,.5,abs(tq.x-.5))*smoothstep(.75,.5,abs(tq.y-.5)); col=mix(col,vec3(1.,.98,.94),txt); b=mix(b,1.55,txt);
  // el LED va en el vértice de abajo: degradado dentro del cojín, más costuras y puntos serigrafiados
  float low=1.-(q.x+q.y)*.5; float grad=mix(.5,1.35,low*low)+1.4*exp(-14.*dot(q,q)); float rim=smoothstep(.0,.9,e); float frame=clamp((e-.11)/fw+.5,0.,1.); float seam=1.-.30*clamp((.022-abs(e-.42))/fw+.5,0.,1.); seam*=1.-.45*smoothstep(.34,.12,e); float clip=clamp((.028-e)/fw+.5,0.,1.)*clamp(.6/fw*.05,0.,1.); float bolt=step(length(vec2(fract((q.x-q.y)*9.)-.5,(e-.07)*3.)),.10)*clamp(1.3-fw*18.,0.,1.);
  vec2 dq=fract(q*78.)-.5; float dots=mix(.92,1.-.28*smoothstep(.36,.28,length(dq)),clamp(1.4-fwidth(q.x*78.)*1.6,0.,1.));
  float wr=noise(vec2((q.x-q.y)*26.,e*2.5))*smoothstep(1.1,.1,e);
  s.albedo=mix(mix(vec3(.06,.062,.068),vec3(.42),max(clip,bolt)),vec3(.33,.34,.36)*dots,frame); s.metal=(1.-frame)*.8; s.rough=mix(.42,.2,frame); s.clear=frame; s.ao=vCol.a;
  s.emissive=col*b*grad*mix(.55,1.,rim)*seam*dots*frame*uGlow*(.75+.5*vCol.a*.5)*(.9+.2*rnd.r)*(1.-.18*wr);
  // cada 3.º cojín de la banda superior es traslúcido oscuro: respira y rompe la repetición
  float roof=smoothstep(.72,.95,cv); s.emissive*=1.-.72*roof; 
  s.normal=bump(s.normal,wr*.05*near(.25)+(frame-1.)*.03,1.);
}`;

// Lona del techo: deja pasar la luz del interior, con la sombra de las cerchas y los cables.
export const ROOF = FRAG + `
void surf(inout Surface s){
  float bay=fract(vUV.x), v=vUV.y, d=vUV2.x; bool top=dot(normalize(vN),uCam-vWP)>0.; if(!gl_FrontFacing) s.normal=normalize(vN)*-1.; 
  float cab=min(bay,1.-bay); float w=6.2; float fw=fwidth(vUV.x)*w+1e-4; float cable=clamp((.09-cab*w)/fw+.5,0.,1.); float half2=abs(fract(vUV.x*.5+.25)-.5); float tr=smoothstep(.30,.0,abs(half2)*2.*w/2.4);
  float pur=joint(d,5.4,.16); float seam=joint(vUV.x*w,w/3.,.05)*.35; float dirt=fbm(vec2(vUV.x*5.,d*.22))*.6+.4*noise(vec2(vUV.x*17.,d*.05)); float str=smoothstep(.45,.9,noise(vec2(vUV.x*22.,d*.08)));
  s.albedo=vec3(.62,.63,.65)*(.62+.45*dirt)*(1.-.25*str)*(1.-.5*cable); s.rough=.5+.2*dirt; s.sss=.0;
  float inner=smoothstep(34.,17.,d); // la franja interior es policarbonato: brilla más
  float glow=mix(.055,.55,inner*inner)*(1.-.55*pur)*(1.-.6*tr)*(1.-seam)*(1.-.8*cable)*(.75+.35*dirt); s.emissive=vec3(.86,.94,1.)*glow*uLights*(top?1.:1.5);
  s.emissive+=pal(floor(vUV.x/88.*uNC*2.+uTime*.05))*.05*(1.-inner)*(1.-.6*pur);
  s.ao=top?1.:.8;
}`;

// Lentes de los focos: matriz de LED con reflector, legible incluso deslumbrando.
export const LENS = FRAG + `
void surf(inout Surface s){
  vec2 q=(vUV-.5)*2.; float r=length(q); vec3 V=normalize(uCam-vWP); float face=max(dot(V,normalize(vN)),0.);
  vec2 h=q*4.6; h.x+=mod(floor(h.y),2.)*.5; vec2 c=fract(h)-.5; float px=fwidth(h.x); float led=mix(.55,smoothstep(.40,.12,length(c))*1.55+.06,clamp(1.2-px*1.5,0.,1.))*smoothstep(1.,.93,r);
  float id=vUV2.x+vWP.x*3.1+vWP.z*7.7; float dead=step(.985,hash11(floor(id)+.5)); float beam=.30+1.5*face*face;
  float on=clamp(uLights*1.35-.35*hash11(floor(vWP.x*.7)+floor(vWP.z*.7)*13.),0.,1.); on*=on; s.albedo=vec3(.05); s.rough=.12; s.clear=1.; s.emissive=mix(vec3(.90,.95,1.),vec3(1.,.93,.82),hash11(floor(id)+3.)*.35)*uLamp*led*beam*on*(1.-dead);
}`;

// LED de publicidad: 0 vallas, 1 cintas de las gradas, 2 cinta exterior. Un texel = un diodo.
export const LED = FRAG + `
void surf(inout Surface s){
  int kind=int(vUV2.y+.5); float x=kind==2?vUV.x:-vUV.x, y=clamp(vUV.y,0.,1.); float W=9.6, t=uTime; float H=kind==0?.9:.94;
  float slot=kind==0?7.:9.; float n=floor(t/slot), f=fract(t/slot)*slot; float cell=floor(x/W); 
  float wipe=step(fract(cell*.137)*.55+fract(x/W)*.45,f); // barrido que cambia el anuncio panel a panel
  float base=kind==2?16.:0., cnt=kind==2?4.:15.; float k=mod((wipe>.5?n:n-1.)+(kind==1?cell*4.:kind==2?cell:floor(cell/6.)*7.),cnt)+base; if(kind<2&&k>12.5) k+=9.;
  if(kind==1&&mod(cell+n,4.)<1.) k=15.; if(uForce>=0.&&kind<2) k=uForce;
  float sx=kind==2?x+t*1.6:x; if(kind==2){ cell=floor(sx/W); k=mod(cell,cnt)+base; } if(uForce>=0.) sx=x-t*2.4;
  vec2 uv=vec2(fract(sx/W),(k+clamp(y,.03,.97))/24.); vec2 px=vec2(sx,y*H)*1024./W; vec2 gx=vec2(dFdx(x),dFdy(x))/W, gy=vec2(dFdx(vUV.y),dFdy(vUV.y))/24.;
  vec3 c=textureGrad(uAtlas,uv,vec2(gx.x,gy.x),vec2(gx.y,gy.y)).rgb;
  if(kind==1&&uForce<0.&&k==15.){ float a=atan(vWP.x,vWP.z)/6.2832; float ch=fract(x*.35+abs(y-.5)*.9-t*1.1); c=mix(pal(floor(a*uNC*2.)),pal(floor(a*uNC*2.)+1.),step(.5,ch))*(.5+.5*step(.12,fract(ch*2.))); }
  if(uHype>.6&&uForce<0.&&kind==1){ float a=atan(vWP.x,vWP.z)/6.2832; float ch=step(.5,fract(x*.18-t*2.2+abs(y-.5)*.8)); c=mix(c,mix(pal(floor(a*uNC*2.))*.9,pal(floor(a*uNC*2.)+1.)*.12+.02,ch),smoothstep(.6,.9,uHype)*step(.35,fract(t*.11+cell*.13))); }
  float pw=fwidth(px.x)+1e-4; float dk=clamp(1.3-pw*1.6,0.,1.); vec2 d=fract(px)-.5; float dot1=smoothstep(.46,.26,length(d)); c*=mix(1.,dot1*2.1+.03,dk);
  float mod1=1.-.35*joint(x,.96,.006); float scan=.94+.06*sin(y*40.-t*9.);
  s.albedo=vec3(.012); s.rough=.35; s.clear=.15; s.emissive=c*uGain*mod1*scan*(kind==1?.52:kind==2?1.:.85); s.ao=1.;
}`;

// Cristaleras con habitaciones falsas detrás (interior mapping): palcos, prensa y vestíbulo.
export const ROOMS = FRAG + `
float ppl(vec2 p,float cell,float seed){ // siluetas de gente
  float i=floor(p.x/cell); float r=hash21(vec2(i,seed)); if(r>.62) return 0.; float x=p.x-(i+.5+(hash21(vec2(i,seed+3.))-.5)*.45)*cell; float h=1.52+.26*hash21(vec2(i,seed+7.)); x+=.02*sin(uTime*(.6+r)+i*3.);
  float hd=length(vec2(x,(p.y-h+.12)*.8))-.088; float yy=p.y/h; float ww=yy<.48?.155:mix(.15,.225,smoothstep(.5,.78,yy)); ww*=.88+.3*r; float bd=max(abs(x)-ww,yy-.845); if(yy<.44) bd=max(bd,.018-abs(x+.012*sin(i))); hd=max(hd,-1.); return step(min(hd*1.12,bd),0.); }
void surf(inout Surface s){
  int kind=int(vUV2.y+.5); vec3 N=s.normal; vec3 T=normalize(cross(vec3(0.,1.,0.),N)); vec3 V=normalize(vWP-uCam); vec3 rd=vec3(dot(V,T),V.y,max(-dot(V,N),.02));
  float x=kind==3?vUV.x+6.:-vUV.x, y=vUV.y; float cw=kind==0?6.:kind==1?9.:kind==2?14.:12.; float ch=kind==3?4.2:kind==2?3.:2.45; float dp=kind==3?7.5:kind==2?2.5:4.;
  float cell=floor(x/cw); vec2 q=vec2(x-cell*cw,y); float r=hash21(vec2(cell,float(kind)+.5)), r2=hash21(vec2(cell,float(kind)+9.5));
  vec3 inv=1./(rd+1e-5*sign(rd+1e-9)); float tx=(rd.x>0.?cw-q.x:-q.x)*inv.x, ty=(rd.y>0.?ch-q.y:-q.y)*inv.y, tz=dp*inv.z; float t=min(tx,min(ty,tz)); vec3 h=vec3(q,0.)+rd*t; float px=t*fwidth(vUV.x);
  vec3 warm=mix(vec3(1.,.62,.32),vec3(1.,.78,.54),r2); if(kind==1) warm=mix(vec3(1.,.72,.44),vec3(.82,.92,1.),step(.7,r2)); if(kind==2) warm=vec3(.5,.6,.8);
  float li=(.35+.65*r)*(kind==2?.25:kind==3?1.:1.9); vec3 c;
  if(t==ty){ if(rd.y>0.){ vec2 l=abs(fract(vec2(h.x/1.5,h.z/1.6))-.5); c=vec3(.42)*warm+warm*7.*smoothstep(.2,.12,max(l.x,l.y)*(kind==3?1.:1.25)); } else { float ck=mod(floor(h.x*1.2)+floor(h.z*1.2),2.); c=(kind==3?mix(vec3(.30,.28,.25),vec3(.38,.36,.33),ck):vec3(.16,.05,.05))*warm*1.1; } }
  else if(t==tz){ c=mix(vec3(.55,.47,.38),vec3(.2,.24,.36),step(.5,r2))*warm*(.55+.45*h.y/ch); vec2 tv=abs(h.xy-vec2(cw*.5,ch*.62))-vec2(.95,.52); if(max(tv.x,tv.y)<0.){ vec2 f2=h.xy-vec2(cw*.5,ch*.62)+vec2(sin(uTime*.4+r*9.)*.3,0.); c=mix(vec3(.05,.24,.06),vec3(.07,.32,.08),step(.5,fract(f2.x*2.2+f2.y*.5))); c=mix(c,vec3(.7),step(abs(f2.x),.012)); vec2 fc=floor(f2*9.); c=mix(c,pal(floor(hash21(fc)*4.)),step(.86,hash21(fc+floor(uTime*.7)))*step(length(fract(f2*9.)-.5),.24)); if(tv.y>-.13&&h.y<ch*.62) c=mix(vec3(.02,.03,.08),pal(1.),step(h.x,cw*.5)); c*=1.5; } float dr=abs(h.x-cw*.86)-.45; if(dr<0.&&h.y<2.05) c*=.35; if(kind==3){ vec2 sq=vec2(fract(h.x/.52)-.5,fract(h.y/1.25)-.5)*vec2(.52,1.25); float si=hash21(floor(vec2(h.x/.52,h.y/1.25))+cell*7.); float sh=step(max(abs(sq.x)-.13,abs(sq.y+.02)-.27),0.)+step(max(abs(sq.x)-.21,abs(sq.y-.17)-.08),0.); c*=.8; if(h.y<3.7&&h.y>.2&&r>.45) c=mix(c,(si>.8?vec3(.7):pal(floor(si*9.)))*warm*.55,min(sh,1.)); c+=warm*.5*smoothstep(.05,.0,abs(h.y-3.75)); } }
  else { c=vec3(.42,.37,.32)*warm*(.5+.5*h.y/ch); }
  c*=1.15-.45*h.z/dp;
  // barra y gente en dos planos de profundidad
  for(int i=2;i>=1;i--){ float zz=dp*(i==2?.62:.24); float tt=zz*inv.z; if(tt<t){ vec2 p=vec2(q.x+cell*cw,q.y)+rd.xy*tt; float off=kind==3?0.:-.25; float m=ppl(vec2(p.x,p.y-off),kind==3?.95:.72,float(i)*17.+float(kind)); if(q.x+rd.x*tt>0.&&q.x+rd.x*tt<cw&&m>0.){ float hh=hash21(vec2(floor(p.x/(kind==3?.95:.72)),float(i)*5.)); vec3 pc=mix(vec3(.05,.05,.07),pal(floor(hh*7.)),step(.45,hh)*.6); c=mix(pc,vec3(.35,.2,.13),step(1.3,p.y-off))*warm*(i==1?.4:.65); } if(kind!=3&&i==1&&p.y<.95) c=vec3(.13,.07,.035)*warm*(.6+.5*step(.88,p.y)); } }
  float off1=step(.9,r)*(kind==3?0.:1.); c*=1.-.93*off1;
  // carpintería, puertas y suciedad del vidrio
  float mul=max(joint(vUV.x,kind==3?2.:1.5,.07),kind==3?joint(vUV.y-3.1,4.2,.12):0.); float door=0.; if(kind==3){ float dq=abs(mod(vUV.x+12.,24.)-12.); door=step(dq,3.); mul=max(mul,door*joint(vUV.x,1.,.05)*step(vUV.y,3.1)); }
  float fr=clamp(mul,0.,1.); s.albedo=mix(vec3(.01),vec3(.05,.052,.058),fr); s.metal=fr*.8; s.rough=mix(.04,.4,fr); s.clear=0.; s.ao=1.; s.emissive=c*li*uRooms*(1.-fr)*(.92+.08*noise(vUV*3.));
}`;

// Pantalla gigante: diodos visibles de cerca, juntas entre módulos.
export const SCREENM = FRAG + `
void surf(inout Surface s){
  vec2 uv=vUV; vec3 c=texture(uMapS,uv).rgb; vec2 g=uv*vec2(672.,378.); float pw=fwidth(g.x)+1e-4; float dk=clamp(1.25-pw*1.6,0.,1.); vec2 d=fract(g)-.5; 
  c*=mix(1.,smoothstep(.5,.24,length(d))*1.9+.04,dk); vec2 m=uv*vec2(21.,11.8); c*=1.-.3*max(joint(m.x,.96,.008),joint(m.y,.96,.008)); vec3 V=normalize(uCam-vWP); c*=.55+.45*max(dot(V,s.normal),0.);
  s.albedo=vec3(.01); s.rough=.4; s.emissive=c*uGain; s.ao=1.;
}`;

export const SIGN = FRAG + `
void surf(inout Surface s){ vec4 t=texture(uAtlas,vUV); if(vUV2.x>.5&&t.a<.5) discard; float k=vUV2.y; s.albedo=t.rgb*(k>1.5?.2:.75); s.rough=.35; s.emissive=t.rgb*(k>1.5?k:k*.35); s.clear=.4; s.ao=1.; }`;

// Letras corpóreas: láminas apiladas con recorte; la primera es la cara luminosa.
export const LETTERS = FRAG + `
void surf(inout Surface s){ float a=texture(uText,vec2(vUV.x,vUV.y*.5)).r; float lay=vInst.x; if(a<.5) discard; float fw=fwidth(a)+1e-3; float edge=smoothstep(.98,.75,a);
  s.albedo=vec3(.3); s.metal=.7; s.rough=.35; s.emissive=lay>.5?vec3(1.,.975,.93)*uSignK*(1.-.35*edge):vec3(1.,.9,.8)*(.05+.05*lay); s.ao=1.; }`;

export const FLAG = PAL + `
float estrella(vec2 p,float r){ const vec2 k1=vec2(.809017,-.587785),k2=vec2(-k1.x,k1.y); p.x=abs(p.x); p-=2.*max(dot(k1,p),0.)*k1; p-=2.*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=r; vec2 ba=.45*vec2(-k1.y,k1.x)-vec2(0.,1.); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }
void surf(inout Surface s){ float id=vInst.x; vec3 c=pal(id); vec2 q=vUV; if(vInst.y>.5){ vec2 p=(vec2(.5)-q)*vec2(2.7,1.75); c=mix(vec3(.75),pal(id+1.),step(estrella(p,.55),0.)); } else if(vInst.y<-.5){ c=mix(c,pal(id+1.),step(.5,q.y)); }
  s.albedo=c*.75+.02; s.rough=.7; s.sheen=.5; s.sss=.3; s.emissive=c*.10; s.ao=1.; }`;
export const FLAGV = `
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=uv.x, t=uTime*(5.2+iData.z)+iData.w*40.; float w=sin(P.x*3.1-t)*.30+sin(P.x*5.3-t*1.37+P.y)*.13; P.z+=w*a; P.y-=a*a*(.32+.1*sin(t*.31)); P.x*=.94; float dz=(cos(P.x*3.1-t)*.93+cos(P.x*5.3-t*1.37+P.y)*.7)*a; N=normalize(vec3(-dz,0.,1.)); }`;

export const GLASS = FRAG + `
void surf(inout Surface s){ vec3 V=normalize(uCam-vWP); float f=pow(1.-abs(dot(V,s.normal)),5.); float j=joint(vUV.x,1.5,.02); float d=fbm(vUV*vec2(1.3,2.1)); s.albedo=vec3(.10,.115,.12)+.10*d; s.rough=.06+.2*d; s.alpha=clamp(.09+.10*d+.75*f+.5*j,0.,1.); s.ao=1.; }`;

// Destello de cada batería de focos en la bruma: tarjeta que mira a la cámara, más viva si el foco la apunta.
export const FLAREV = `
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=iMat[3].xyz, d=normalize(uCam-c), r=normalize(cross(vec3(0.,1.,0.),d)), u=cross(d,r); P=(r*aPos.x+u*aPos.y)*uSize+d*2.; N=d; uv=vec2(aUV.x,aUV.y); }`;
export const FLARE = `
void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q); vec3 c=vWP; float face=max(dot(normalize(uCam-c),vInst.xyz),0.); float g=exp(-r*r*9.)*.55+exp(-r*4.5)*.25; g+=exp(-abs(q.y)*42.)*exp(-abs(q.x)*3.2)*.22+exp(-abs(q.x)*60.)*exp(-abs(q.y)*5.)*.08; g*=smoothstep(1.,.65,r);
  s.albedo=vec3(0.); s.emissive=vec3(.86,.93,1.)*g*uFlare*uLights*uLights*(.12+.88*face*face*face); s.alpha=1.; }`;
