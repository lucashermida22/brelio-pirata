// La nave de la Sagrada Familia por dentro. Malla, vidrieras y luz indirecta las hornea tools/sagrada_dentro.py; aquí se ponen el sol directo
// (el shader mira qué trozo de vidriera cruza cada rayo, así las manchas de color caen donde toca), los rayos en el aire, el reflejo del suelo,
// la puerta de bronce que se abre y las luces de feria. Metros, Y arriba, origen en el crucero, +Z hacia la Gloria, +X hacia el Nacimiento.
//
//   const N = await buildDentro(E, { q });   E.scene.add(N.root);
//   N.look      luces, niebla, entorno y revelado. rompe y feria cambian en vivo las luces, ambient y fog (se asignan una vez) y también post.exposure: copia N.look.post.exposure a E.post en cada fotograma
//   N.captura   punto desde el que conviene hacer E.captureEnv (reflejos de los coches y de la gente)
//   N.calma(k)  el sol se mueve despacio: 0 al entrar, 1 al final de la calma. Las manchas de color cruzan columnas y suelo
//   N.abre(k)   la puerta de la Gloria: 0 cerrada, 1 con las dos hojas abiertas hacia dentro; entra una franja de luz que crece por el suelo. Dale 3 s o más
//   N.feria(k)  0 tarde de verdad, 1 feria: bajan las guirnaldas y la bola de espejos y el sol casi se va
//   N.camaras   encuadres probados, como (u 0–1) → { pos, target, fov }
//   N.update(t, dt)
import { m4, trs, mulM, clamp, lerp, smooth, rng, easeOut } from '../engine/math.js';
import { card, sphere, torus, tube, merge, extrude, cylinder, transform } from '../engine/shapes.js';

const URLS = { pack: new URL('../assets/sagrada-dentro.pack', import.meta.url).href, vidrio: new URL('../assets/sagrada-vidrio.webp', import.meta.url).href, luz: new URL('../assets/sagrada-luz.webp', import.meta.url).href, piedra: new URL('../assets/sagrada-grano.webp', import.meta.url).href };
const bitmap = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('falta ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; }, v3 = (a) => `vec3(${a.map(f).join(',')})`;
const BOLA = [0, 13.2, 30], PUERTA = [5.2, 6.4, 48], D0 = 3000;
const TEXTO = 'PARE NOSTRE QUE ESTEU EN EL CEL SIGUI SANTIFICAT EL VOSTRE NOM VINGUI A NOSALTRES EL VOSTRE REGNE FACI’S LA VOSTRA VOLUNTAT AIXÍ A LA TERRA COM ES FA EN EL CEL EL NOSTRE PA DE CADA DIA DONEU-NOS SENYOR EL DIA D’AVUI ';

// ---- GLSL común ----
const comun = (X) => `
uniform sampler2D uVidrio; uniform float uFeria,uPuerta,uHueco; uniform vec3 uSol;
#define SOL uSol
vec4 reg(int k){ return k==0?vec4(0.,0.,1.,${f(976 / 4096)}):k==1?vec4(0.,${f(976 / 4096)},1.,${f(976 / 4096)}):k==2?vec4(0.,${f(1952 / 4096)},1.,.125):vec4(0.,${f(2464 / 4096)},1.,.125); }
// vidriera lateral: a = metros desde z=-15, y = altura; k: 0 Pasión, 1 Nacimiento, 2 y 3 las altas
vec3 vidrio(int k,float a,float y,float lod){ vec4 r=reg(k); vec2 q=k<2?vec2(a/63.,1.-y/30.):vec2(a/63.,1.-(y-30.25)/15.75); if(q.x<0.||q.x>1.||q.y<.002||q.y>.998) return vec3(0.); return textureLod(uVidrio,r.xy+q*r.zw,lod).rgb; }
vec3 gloria(float x,float y,float lod){ vec2 q=vec2((23.-x)/46.,1.-y/46.); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return vec3(0.); return textureLod(uVidrio,vec2(q.x*.5,${f(2976 / 4096)}+q.y*.25),lod).rgb; }
// color del sol en un punto: qué cristal cruza el rayo. El disco del sol difumina la mancha con la distancia
// luz de la calle que pasa entre las hojas: casi de frente, un poco desde arriba; la penumbra crece con la distancia
float calle(vec3 p){ float d=47.9-p.z; if(uHueco<=0.||d<0.) return 0.; float x=abs(p.x-d*.045),y=p.y+d*.25,b=.03+d*.035; return smoothstep(uHueco+b,uHueco-b,x)*min(1.,uHueco/b)*smoothstep(6.3+b,6.-b,y+max(x-.6,0.)*.9); }
const vec3 CALLE=vec3(-.045,.243,.969);
vec3 cristal(vec3 p,float mas){ float t=(-8.66-p.x)/SOL.x,y=p.y+t*SOL.y; if(p.x>-8.6&&y>30.6) return vidrio(2,p.z+t*SOL.z+15.,y,log2(1.+t*.30)+mas); t=(-23.-p.x)/SOL.x; return vidrio(0,p.z+t*SOL.z+15.,p.y+t*SOL.y,log2(1.+t*.30)+mas); }
`;
const LUZ_V = (X) => `
#ifdef VERTEX
uniform sampler2D uLuz; out vec3 vLuz; out vec3 vFer;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
#ifndef DEPTH
  int i=int(iData.x+.5)+gl_VertexID; ivec2 c=ivec2(i%${X.W},i/${X.W}); vec3 a=texelFetch(uLuz,c,0).rgb,b=texelFetch(uLuz,c+ivec2(0,${X.H}),0).rgb; vLuz=a*a*${f(X.lmax)}; vFer=b*b*${f(X.lmax)};
#endif
}
#endif
`;
const FERIA_G = (X) => `
const vec3 FC[5]=vec3[5](${X.feria.map(v3).join(',')});
// bola de espejos: motas que giran por toda la nave
vec3 motas(vec3 p,vec3 n){ vec3 d=p-${v3(BOLA)}; float L=length(d); d/=L; float a=atan(d.x,d.z)/6.28318+uTime*.035,b=asin(clamp(d.y,-1.,1.))/3.14159+.5; float fi=floor(b*22.),m=max(floor(44.*cos((b-.5)*3.14159)),3.); vec2 q=vec2(a*m,b*22.),i=vec2(floor(q.x),fi),g=fract(q)-.5; float h=hash21(vec2(mod(i.x,m),fi)); float r=length(g*vec2(1.,.9)); return FC[int(h*4.99)]*smoothstep(.20,.10,r)*step(.35,h)*(3.4/(1.+L*L*.0035))*clamp(.25-dot(n,d),0.,1.); }
vec3 indirecta(vec3 dia,vec3 fer,vec3 p,vec3 n){ vec3 c=mix(vec3(1.06,1.,.90)*lum(dia),dia,.66)*(1.-.88*uFeria);
  if(uFeria>0.) c+=uFeria*(fer*.6*(.85+.15*sin(uTime*5.+p.z*.4))+motas(p,n));
  if(uPuerta>0.){ vec3 L=vec3(clamp(p.x,-2.2,2.2),clamp(p.y,.6,4.6),48.6)-p; float d2=dot(L,L); c+=vec3(5.0,4.4,3.6)*calle(p)*max(dot(n,CALLE),0.)+uPuerta*vec3(1.5,1.3,1.0)*max(dot(n,L)/sqrt(d2)*.95+.05,0.)*clamp((48.3-p.z)*2.,0.,1.)*13./(6.+d2); }
  { vec3 L=vec3(6.9,1.15,clamp(p.z,9.6,12.9))-p; float d2=dot(L,L); if(d2<90.) c+=vec3(1.0,.46,.15)*(.93+.07*sin(uTime*7.3+sin(uTime*3.1)*2.))*clamp(dot(n,L)/sqrt(d2)*.8+.2,0.,1.)*1.5/(.35+d2)*(1.-d2/90.); }
  return c; }
`;
const PIEDRA_S = `
#ifdef FRAG
in vec3 vLuz; in vec3 vFer; uniform sampler2D uGrano;
// relieve de la piedra: inclina la normal con la pendiente del grano (q en baldosas, dx y dy sus derivadas sin saltos)
float grano(vec2 q,vec2 dx,vec2 dy,vec3 m){ return dot(textureGrad(uGrano,q,dx,dy).rgb,m); }
vec3 bulto(vec3 n,vec2 q,vec2 dx,vec2 dy,vec3 m,float h,float f){ float e=1./700.,gx=grano(q+vec2(e,0.),dx,dy,m)-h,gy=grano(q+vec2(0.,e),dx,dy,m)-h; vec3 px=dFdx(vWP),py=dFdy(vWP); float D=dx.x*dy.y-dx.y*dy.x; if(abs(D)<1e-12) return n; vec3 T=normalize((px*dy.y-py*dx.y)*sign(D)),B=normalize((py*dx.x-px*dy.x)*sign(D)); return normalize(n-(T*gx+B*gy)*f); }
float junta(float x,float a,float px){ float d=min(x,1.-x)*a; return smoothstep(.012+px,.003,d)*clamp(.018/max(px,.004),0.,1.); }
void surf(inout Surface s){
  int t=int(vCol.r*12.75+.5); vec3 p=vWP,n=s.normal; vec2 m=vUV; float px=length(fwidth(p)),cer=smoothstep(.05,.008,px),med=smoothstep(.30,.05,px); vec3 a,n0=n; float rug=.82,g=vCol.g,b=vCol.b,gr=.5; vec2 dx=dFdx(m),dy=dFdy(m);
  float man=fbm(p*.42),fino=mix(.5,noise(p*34.),cer),gra=mix(.5,noise(p*vec3(13.,9.,13.)),med);
  if(t<=3){       // fuste: tambores de un metro largo, cada uno de su veta
    float al=t==0?.95:t==1?1.05:t==2?.9:1.2,k=vWP.y/al,h=hash21(vec2(floor(k),floor(vInst.x*.013)+float(t)*7.)); float j=junta(fract(k),al,px); float R=t==0?.525:t==1?.7:t==2?.875:1.05,es=floor(6.28318*R/.9+.5)/(6.28318*R); vec2 q=m*vec2(es,1./.9)+vec2(h*7.3,floor(k)*.37); vec3 mk=t==0?vec3(0.,1.,0.):vec3(1.,0.,0.); gr=grano(q,dx*es,dy*es,mk); n=bulto(n,q,dx*es,dy*es,mk,gr,t==0?1.6:1.1);
    float hoyo=0.; if(t==0){ float po=dot(textureGrad(uGrano,q*1.31+.37,dx*es*1.31,dy*es*1.31).rgb,vec3(0.,0.,1.)); hoyo=smoothstep(.40,.14,po); n=bulto(n,q*1.31+.37,dx*es*1.31,dy*es*1.31,vec3(0.,0.,1.),po,1.0); }
    float ve=1.-abs(2.*fbm(vec3(p.x*1.1,p.y*.55,p.z*1.1)+h*19.)-1.); ve=smoothstep(.965,.995,ve)*step(.35,h);
    if(t==0) a=mix(vec3(.47,.375,.265),vec3(.56,.465,.345),h*.7+man*.4); else if(t==1) a=mix(vec3(.33,.325,.32),vec3(.46,.445,.425),h*.7+man*.35); else if(t==2) a=mix(vec3(.135,.137,.145),vec3(.215,.215,.22),h*.6+man*.45); else a=mix(vec3(.285,.155,.125),vec3(.40,.25,.21),h*.6+man*.45);
    a*=mix(1.,.34+1.32*gr,t==0?1.:.9)*(1.-.48*hoyo); a=mix(a,a*1.35+.03,ve*.55); if(t==0) a*=.95+.10*sin(p.y*46.+fbm(p*1.7)*22.)*med*.6; a*=.93+.14*gra; a*=1.-.10*smoothstep(.55,.85,noise(vec3(p.x*2.6,p.y*.22,p.z*2.6))); a*=mix(.80,1.06,smoothstep(0.,.75,g)); a*=1.-.42*j; a*=mix(.82,1.,smoothstep(0.,1.3,p.y)); rug=t==2||t==3?.55+.2*fino:.62+.2*fino;
    float bi=smoothstep(.055,.0,min(fract(k),1.-fract(k))*al)*med; n=normalize(n+vec3(0.,fract(k)<.5?-.5:.5,0.)*bi); rug-=.12*smoothstep(.55,.8,gr);
  } else if(t==5){   // bóveda: hojas de palma plegadas; junto a la garganta, trencadís verde y dorado
    float r=vUV.y,pl=abs(fract(vUV.x)*2.-1.); a=mix(vec3(.62,.575,.49),vec3(.72,.685,.60),man*.8+.1); a*=.95+.1*gra; float ar=smoothstep(.045,.0,min(pl,1.-pl)-px*.1)*med; a*=1.-.10*ar; float hoja=smoothstep(.0,.04,(1.-pl)*.98-smoothstep(.15,2.5,r)*.92-.03)*smoothstep(.02,.10,r);
    vec2 q=vec2(vUV.x*26.,r*9.); float te=hash21(floor(q)); vec2 fq=abs(fract(q)-.5); float bo=mix(1.,smoothstep(.5,.40,max(fq.x,fq.y)),med); vec3 oro=te<.45?vec3(.62,.42,.10):te<.72?vec3(.50,.50,.14):te<.9?vec3(.20,.36,.13):vec3(.70,.60,.38); a=mix(a,mix(a*.7,oro,bo),hoja*.85); rug=mix(.8,.28,hoja*bo); s.metal=0.;
    float cu=fract(r*1.35); a*=1.-.16*junta(cu,.74,px)*(1.-hoja);
  } else if(t==9){ a=vec3(.62,.43,.16)*(.70+.6*man)*(.85+.3*noise(p*vec3(9.,3.,9.))); s.metal=.7; rug=.30+.25*man; if(vInst.y>8.){ a=vec3(.12,.085,.055)*(.7+.6*man); rug=.45; } }
  else if(t==8){ bool v=abs(n.x)>.7; vec3 w=v?p.zyx:p; float ta=hash21(floor(vec2(w.x/2.3,w.y*6.+w.z*5.))),ve=fbm(vec3(w.x*.8,w.y*22.,w.z*22.)+ta*30.),fi=noise(vec3(w.x*6.,w.y*170.,w.z*170.)); a=mix(vec3(.20,.105,.050),vec3(.46,.265,.135),ve*.85+ta*.2)*(.86+.28*mix(.5,fi,cer)); rug=.30+.22*ve; n=normalize(n+(vec3(0.,ve,fi)-.5)*.05*cer); }
  else {            // sillares y piedra blanca
    vec2 c=t==6?vec2(1.25,.52):vec2(1.9,.95); float fi=floor(m.y/c.y),x=m.x/c.x+.5*mod(fi,2.),h=hash21(vec2(floor(x),fi)+floor(vInst.x*.01)); float j=max(junta(fract(x),c.x,px),junta(fract(m.y/c.y),c.y,px))*(1.-b);
    a=t==6?mix(vec3(.50,.435,.335),vec3(.62,.555,.45),h*.55+man*.5):mix(vec3(.575,.53,.455),vec3(.655,.615,.54),h*.4+man*.6); vec2 q=m/1.1+h*vec2(5.3,9.7); vec3 mk=t==6?vec3(0.,.8,.2):vec3(0.,.25,.75); gr=grano(q,dx/1.1,dy/1.1,mk); n=bulto(n,q,dx/1.1,dy/1.1,mk,gr,1.1); a*=.92+.16*gra; a*=.60+.80*gr; a*=1.-.12*smoothstep(.5,.85,noise(vec3(p.x*1.8,p.y*.16,p.z*1.8)))*step(abs(n.y),.5); a*=1.-.38*j; a*=mix(.78,1.,smoothstep(0.,1.6,p.y)); 
  }
  s.albedo=a; s.normal=n; s.rough=rug; gAmb=0.; gTinte=cristal(p+n0*.05,0.); vec3 e=indirecta(t==8?vLuz*1.25+.045*vec3(1.1,.9,.7):vLuz,vFer,p,n); e*=clamp(1.+dot(n-n0,vec3(p.x>0.?-1.1:1.1,.8,.35)),.35,1.7); s.emissive=a*(1.-s.metal*.5)*e; s.ao=clamp(lum(e)*.9,0.,1.);
}
#endif
`;
// suelo de piedra pulida: el reflejo se calcula a mano (paredes, vidrieras, bóveda y cada fuste), más borroso cuanto más lejos está lo reflejado
const SUELO_S = (n) => `
#ifdef FRAG
in vec3 vLuz; in vec3 vFer; uniform vec4 uCols[${n}]; uniform sampler2D uGrano;
vec2 cajaT(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 i=1./(d+vec3(1e-5)),u=(a-o)*i,v=(b-o)*i,m=min(u,v),M=max(u,v); return vec2(max(m.x,max(m.y,m.z)),min(M.x,min(M.y,M.z))); }
vec3 pared(vec3 q,int k,float lod){ float a=q.z+15.; vec3 v=vidrio(k,a,q.y,lod); vec3 w=k==0?vec3(.10,.065,.04):vec3(.12,.10,.08); return w*(1.-.75*uFeria)+v*(k==0?vec3(3.6,3.0,2.2):vec3(1.35,1.5,1.7))*(1.-.7*uFeria); }
vec3 refleja(vec3 p,vec3 R,float esp,vec3 luz){ float hh=max(length(R.xz),1e-4); vec2 d=R.xz/hh; float tx=abs(R.x>0.?22.8-p.x:-22.8-p.x)/max(abs(R.x),1e-4),tz=abs(R.z>0.?48.-p.z:-31.-p.z)/max(abs(R.z),1e-4),ty=30./max(R.y,1e-3); if(abs(p.x+R.x*ty)<8.2) ty=44./max(R.y,1e-3); float t=min(tx,min(tz,ty)); vec3 q=p+R*t,c; float lod=clamp(log2(1.+t*esp*20.),0.,7.);
  if(t==ty) c=vec3(.30,.25,.18)*(1.-.8*uFeria); else if(t==tx) c=pared(q,R.x>0.?1:0,lod); else if(R.z>0.) c=vec3(.085,.065,.045)+gloria(q.x,q.y,max(lod-1.,0.))*1.6+step(.001,uHueco)*vec3(1.7,1.5,1.2)*smoothstep(uHueco+.08+t*esp*2.,uHueco-.08-t*esp*2.,abs(q.x)+max(q.y-3.,0.)*max(q.y-3.,0.)*.21); else c=mix(vec3(.16,.115,.07),vec3(.7,.5,.27),smoothstep(4.,26.,q.y))*(1.-.7*uFeria)*(.65+.35*smoothstep(12.,2.,abs(q.x)));
  if(uFeria>0.) c+=uFeria*(.25*vFer+motas(q,-R)*.8);
  c=mix(c,(q.x<0.?vec3(.40,.15,.085):vec3(.17,.145,.12))*(1.-.8*uFeria),1.-exp(-t*.022));
  float tb=t,kb=0.; vec4 Cb=vec4(0.); for(int i=0;i<${n};i++){ vec4 C=uCols[i]; vec2 o=C.xy-p.xz; float al=dot(o,d); if(al<=0.) continue; float pe=abs(o.x*d.y-o.y*d.x),tt=al/hh,bl=.03+tt*esp; float k=smoothstep(C.z+bl,C.z-bl,pe)*smoothstep(C.w+3.,C.w-1.,R.y*tt+p.y); if(k>0.&&tt<tb+2.){ float lado=clamp((o.x*d.y-o.y*d.x)/C.z*.5+.5,0.,1.); vec3 cc=(C.z>1.1?vec3(.36,.22,.18):C.z>.85?vec3(.19,.19,.2):C.z>.65?vec3(.40,.39,.37):vec3(.52,.43,.32))*(luz*.75+vec3(.05))*mix(1.25,.7,lado); c=mix(c,cc,k); if(k>.6) tb=tt; kb*=1.-k; if(k>kb){ kb=k; Cb=vec4(C.xyz,tt); } } }
  if(kb>.02){ vec3 h=p+R*max(Cb.w-Cb.z*.8,.05),nn=normalize(vec3(h.xz-Cb.xy,0.).xzy); vec3 v=cristal(h+nn*.1,1.5+lod*.5); float l=max(dot(nn,SOL),0.); if(l>0.&&lum(v)>.004) c+=kb*v*l*solVis1(h+nn*.15)*vec3(1.55,1.30,.97)*(Cb.z>1.1?.75:1.)*(1.-.86*uFeria); }
  for(int s=-1;s<2;s+=2){ vec3 a=vec3(float(s)*3.6-2.3,.0,.7),b=vec3(float(s)*3.6+2.3,.98,16.5); vec2 T=cajaT(p,R,a,b); if(T.y>max(T.x,.02)&&T.x<tb){ vec3 h=p+R*max(T.x,.02); float bl=.02+T.x*esp,k=smoothstep(b.y+bl,b.y-bl,h.y); c=mix(c,vec3(.17,.09,.045)*(luz*.8+.04)*(.6+.4*smoothstep(.2,.9,h.y)),k); } }
  for(int i=0;i<2;i++){ vec3 L=vec3(7.35,1.12,i==0?10.2:12.3)-p; float al=dot(L,R); if(al>0.){ vec3 e=L-R*al; float w=.10+al*esp*1.5; c+=vec3(3.2,1.45,.42)*exp(-e.y*e.y/(w*w)-max(abs(e.z)-.7,0.)*max(abs(e.z)-.7,0.)/(w*w)-e.x*e.x/(w*w+.06))*(.12/w); } }
  return c; }
void surf(inout Surface s){ vec3 p=vWP; float px=length(fwidth(p.xz)),med=smoothstep(.12,.015,px); vec2 c=vec2(1.5,1.5),q=p.xz/c,i=floor(q),g=fract(q); float h=hash21(i),man=fbm(p.xz*.55),ve=fbm(p.xz*vec2(2.1,1.3)+h*30.);
  float eje=smoothstep(.02+px,.0,abs(abs(p.x)-6.0)-.28); vec3 a=mix(vec3(.30,.245,.20),vec3(.40,.335,.275),h*.55+man*.5); vec2 qg=p.xz/1.25+h*vec2(3.7,8.1); float gr=dot(textureGrad(uGrano,qg,dFdx(p.xz)/1.25,dFdy(p.xz)/1.25).rg,vec2(.7,.3)); a*=.62+.76*gr; float vt=1.-abs(2.*fbm(p.xz*vec2(1.3,.8)+h*41.)-1.); a=mix(a,vec3(.52,.47,.40),smoothstep(.95,.995,vt)*.35); a=mix(a,vec3(.235,.165,.135),eje*.75); a*=.74+.18*ve; a*=mix(1.,.92+.16*noise(p.xz*60.),med); float j=max(smoothstep(.007+px,.002,min(g.x,1.-g.x)*c.x),smoothstep(.007+px,.002,min(g.y,1.-g.y)*c.y))*clamp(.012/max(px,.004),0.,1.); a*=1.-.45*j;
  vec3 V=normalize(uCam-p); float ro=.022+.05*smoothstep(.40,.8,man)+.025*h+.02*gr; vec2 ond=(vec2(noise(p.xz*1.9+h*9.),noise(p.xz*1.9+40.))-.5)*.010+(hash22(i)-.5)*.006; vec3 n=normalize(vec3(ond.x,1.,ond.y)); float nv=max(dot(n,V),.02),F=.045+.955*pow(1.-nv,5.); F*=.80*(1.-.7*j)*(.75+.25*ve);
  vec3 e=indirecta(vLuz,vFer,p,vec3(0.,1.,0.)); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 rf=refleja(p,R,ro,e); s.albedo=a*(1.-F); s.normal=n; s.rough=.30; gAmb=0.; gTinte=cristal(p,0.); s.emissive=a*e*(1.-F)+rf*F; s.ao=0.; }
#endif
`;
// cristales: la misma foto que tiñe el sol, encendida por el cielo de detrás; mirando hacia el sol se enciende más
const CRISTAL_S = `void surf(inout Surface s){ vec3 c=texture(uVidrio,vUV).rgb; vec3 d=normalize(vWP-uCam); float k=max(dot(d,SOL),0.); s.albedo=vec3(0.); vec3 L=vCol.rgb*6.; s.emissive=c*L*(1.-.82*uFeria)*(1.+vCol.a*(2.2*pow(k,12.)+16.*pow(k,300.)))*(.92+.16*noise(vWP*7.)); }`;
const CLARA_S = `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q),a=atan(q.y,q.x); if(r>1.) discard; float al=abs(fract(a/6.28318*12.)-.5)*2.; float b=smoothstep(.30,.22,r),e=smoothstep(.12,.3,al*r)*smoothstep(.98,.86,r); s.albedo=vec3(0.); s.emissive=(vec3(1.,.80,.52)*b*9.+mix(vec3(.16,.11,.06),vec3(3.6,3.0,2.2),e)*(1.-b))*(1.-.85*uFeria); }`;
const AIRE_S = (N) => `void surf(inout Surface s){ vec3 rd=vWP-uCam; float L=length(rd); rd/=L; float z=texture(uLinZ,gl_FragCoord.xy*uRes.zw).r,T=min(L,z*L*gl_FragCoord.w); vec3 c=vec3(0.); float ca=0.,dt=T/float(${N}),j=fract(ign(gl_FragCoord.xy)+uFrame*.618034);
  for(int i=0;i<${N};i++){ vec3 p=uCam+rd*dt*(float(i)+j); if(abs(p.x)>22.4) continue; vec3 v=cristal(p,2.7); if(lum(v)>.002) c+=v*solVis1(p); if(uHueco>0.) ca+=calle(p); }
  c*=.75+.5*noise(rd*7.+vec3(uTime*.05,-uTime*.03,0.)); float mu=dot(rd,SOL),g=.55,f=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5); s.albedo=vec3(0.); s.emissive=c*dt*f*${v3([17 * .0021, 14.2 * .0021, 10.6 * .0021])}*(1.-uFeria)+ca*dt*vec3(.0085,.0076,.0062)*(.5+.9*pow(max(rd.z,0.),4.)); s.alpha=1.; }`;

// puerta de bronce con letras en relieve
function letras() {
  const c = document.createElement('canvas'); c.width = 832; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 832, 1024); g.fillStyle = '#fff'; let k = 0; const R = rng(9);
  for (let y = 34; y < 1024; y += 40) { let x = -R() * 30; const h = 30 + R() * 14; while (x < 832) { const ch = TEXTO[k++ % TEXTO.length]; g.font = `700 ${h}px Georgia, 'Times New Roman', serif`; if (ch !== ' ') g.fillText(ch, x, y); x += g.measureText(ch).width + 1; } }
  g.fillStyle = '#000'; g.fillRect(412, 0, 8, 1024); return c;
}
const CALLE_S = `
float vent(float x,float w,float b){ x=abs(fract(x)-.5); return smoothstep(w+b,w-b,x); }
void surf(inout Surface s){ vec3 d=normalize(vWP-uCam),o=vWP; d.z=max(d.z,.02); s.albedo=vec3(0.); vec3 cielo=mix(vec3(2.5,2.45,2.3),vec3(1.25,1.7,2.3),smoothstep(0.,.55,d.y)),c;
  float t=(76.-o.z)/d.z; vec3 p=o+d*t; float casa=floor((p.x+4.)/14.),h=hash21(vec2(casa,3.)),alto=18.5+4.*h,b=.10; c=cielo;
  if(p.y>0.){ vec3 f=mix(vec3(1.75,1.30,.88),vec3(1.65,1.45,1.15),h)*(.88+.24*hash21(vec2(casa,8.))); f=mix(f,vec3(1.45,.90,.62),step(.68,hash21(vec2(casa,5.)))); float py=p.y-4.6,pi=fract(py/3.5),v=vent((p.x+4.)/2.8,.19,b)*smoothstep(.12-b,.12+b,pi)*smoothstep(.80+b,.80-b,pi)*step(0.,py); f=mix(f,vec3(.34,.33,.32),v*.85); f*=1.-.38*smoothstep(.0,.05,pi)*smoothstep(.16,.10,pi)*step(0.,py)*vent((p.x+4.)/2.8,.32,.08); float bajo=smoothstep(.4,-.4,py); f=mix(f,mix(vec3(.42,.33,.26),vec3(1.0,.45,.25),vent((p.x+1.)/5.6,.36,.05)*step(3.,p.y)),bajo*.85); c=mix(f,cielo,smoothstep(alto-.35,alto+.35,p.y)); }
  if(d.y<-.001){ float tg=-o.y/d.y; vec3 g=o+d*tg; if(g.z<76.) { float ac=smoothstep(57.5,58.2,g.z)*smoothstep(71.2,70.5,g.z); c=mix(vec3(1.35,1.18,.95),vec3(.52,.50,.49),ac)*mix(.38,1.,smoothstep(.42,.60,fbm(g.xz*.45))); } }
  for(int i=0;i<2;i++){ float z=i==0?72.:56.; vec3 q=o+d*((z-o.z)/d.z); float x=q.x+(i==0?2.5:4.6),n=floor(x/7.+.5); vec2 e=vec2(x-n*7.,q.y); float hh=hash21(vec2(n,z)); e.x+=(hh-.5)*1.5; float tr=smoothstep(.24,.10,abs(e.x+sin(q.y)*.08))*smoothstep(5.,4.,q.y)*step(0.,q.y); c=mix(c,vec3(.32,.26,.20),tr); vec2 u=(e-vec2(0.,6.6+hh))/vec2(3.1,2.7); float r=length(u)+.55*(fbm(q.xy*.9+hh*20.)-.5),k=smoothstep(1.02,.80,r); vec3 v=mix(vec3(.16,.24,.07),vec3(1.05,1.10,.34),smoothstep(.35,.72,fbm(q.xy*1.3+7.)+.18*u.y)); c=mix(c,v,k*(.72+.28*smoothstep(.35,.5,fbm(q.xy*2.1)))); }
  s.emissive=c*.62*(1.-.35*uFeria); }`;
const PUERTA_S = `void surf(inout Surface s){ vec2 q=vUV,dq1=dFdx(q),dq2=dFdy(q); vec3 px=dFdx(vWP),py=dFdy(vWP); float ca=step(.3,vCol.g),e=.0016,h=texture(uLetras,q).r*ca,hx=texture(uLetras,q+vec2(e,0.)).r*ca-h,hy=texture(uLetras,q+vec2(0.,e)).r*ca-h; float man=fbm(vOP.xy*2.2),fi=noise(vOP*vec3(60.,60.,60.)),pat=smoothstep(.40,.70,fbm(vOP.xy*vec2(5.,1.6)+9.)); vec3 a=mix(vec3(.070,.040,.022),vec3(.40,.235,.095),h*(.65+.5*man)); a=mix(a,vec3(.055,.115,.090),pat*.6*(1.-h*.8)); a*=.8+.3*man+.15*(fi-.5); s.albedo=a; s.metal=.75; s.rough=.38+.25*man+.12*pat;
  float D=dq1.x*dq2.y-dq1.y*dq2.x; if(ca>.5&&abs(D)>1e-12){ vec3 T=normalize((px*dq2.y-py*dq1.y)*sign(D)),B=normalize((py*dq1.x-px*dq2.x)*sign(D)); s.normal=normalize(s.normal-(T*hx+B*hy)*1.2); }
  s.emissive=a*(vec3(.36,.30,.22)*(1.-.7*uFeria)+uPuerta*vec3(1.1,.95,.75)*(.25+.75*max(s.normal.z,0.))); }`;
const VIVO_S = `void surf(inout Surface s){ float k=.55+.45*sin(uTime*7.+vInst.y); s.albedo=vec3(.02); s.emissive=vInst.w<.5?FC[int(vInst.x+.5)]*(2.+9.*k*k)*uFeria:vec3(.05); }`;

const pausa = () => new Promise((r) => setTimeout(r));      // deja respirar al partido, que sigue en pantalla mientras se monta esto
export async function buildDentro(E, { q = 1 } = {}) {
  const [P, bv, bl, bp] = await Promise.all([E.pack(URLS.pack), bitmap(URLS.vidrio), bitmap(URLS.luz), bitmap(URLS.piedra)]), X = P.extras, hi = E.hi && q >= .6;
  const tV = E.tex(bv, { wrap: 'clamp', aniso: 8 }), tL = E.tex(bl, { filter: 'nearest', mips: false, srgb: false, wrap: 'clamp' }), tG = E.tex(bp, { srgb: false, aniso: 8 }), root = E.group(), COM = comun(X), U = { uVidrio: tV, uFeria: 0, uPuerta: 0, uHueco: 0, uSol: X.sol.slice() }, mats = [];
  const mat = (o) => { const m = E.mat(o); mats.push(m); return m; }, VERT = '#ifdef VERTEX_NUNCA\n#endif\n';
  // ---- piedra: cada prototipo se copia con su matriz y el sitio de su luz ----
  const cols = [];
  for (const [k, w] of [['col12', 1.17], ['col10', .97], ['col10b', .97], ['col8', .77], ['col6', .58], ['colabs', .77]]) for (const c of X.copias[k]) cols.push(c[12], c[14], w, w * 17);
  const uCols = new Float32Array(cols), GL = COM + LUZ_V(X) + FERIA_G(X), piedra = mat({ name: 'sagrada-piedra', vert: VERT, glsl: GL + PIEDRA_S, surf: ' ', uniforms: { ...U, uLuz: tL, uGrano: tG } }), suelo = mat({ name: 'sagrada-suelo', vert: VERT, glsl: GL + SUELO_S(cols.length / 4), surf: ' ', cast: false, uniforms: { ...U, uLuz: tL, uGrano: tG, uCols } });
  for (const k in X.copias) { await pausa(); const L = X.copias[k], M = new Float32Array(L.length * 16), D = new Float32Array(L.length * 4); L.forEach((c, i) => { M.set(c.slice(0, 16), i * 16); D[i * 4] = c[16]; D[i * 4 + 1] = k === 'velas' ? 9 : c[17]; });
    // en grupos cercanos, para no dibujar los que quedan detrás de la cámara
    root.add(E.obj({ geo: P.geo[k], mat: k === 'suelo' ? suelo : piedra, instances: M, inst: D })); delete P.data[k]; }

  await pausa();
  // ---- vidrieras ----
  { const Q = [], pon = (a, b, y0, y1, uv, rad, sol) => Q.push([a, b, y0, y1, uv, rad, sol]), R = X.reg, uv = (n) => { const [x, y, w, h] = R[n]; return [x / 2048, (y + h) / 4096, (x + w) / 2048, y / 4096]; };
    pon([-23, -15], [-23, 48], 0, 30, uv('pasion'), [3.9, 3.2, 2.35], 1); pon([23, -15], [23, 48], 0, 30, uv('nacimiento'), [1.45, 1.6, 1.8], 0); pon([-8.66, -15], [-8.66, 48], 30.25, 46, uv('altopas'), [3.6, 3.0, 2.2], 1); pon([8.66, -15], [8.66, 48], 30.25, 46, uv('altonac'), [1.3, 1.5, 1.8], 0); pon([23, 48.75], [-23, 48.75], 0, 46, uv('gloria'), [1.7, 1.55, 1.3], 0);
    const ap = 3.75 / Math.tan(Math.PI / 14) + .5, l = ap * Math.tan(Math.PI / 14), [ax, ay, aw, ah] = R.abside; for (let i = 0; i < 7; i++) { const a = (i - 3) * Math.PI / 7, c = [Math.sin(a) * ap, -15 - Math.cos(a) * ap], t = [Math.cos(a) * l, Math.sin(a) * l]; pon([c[0] - t[0], c[1] - t[1]], [c[0] + t[0], c[1] + t[1]], 0, 50, [(ax + aw * i / 7) / 2048, (ay + ah) / 4096, (ax + aw * (i + 1) / 7) / 2048, (ay + ah * (1 - 50 / 52.5)) / 4096], [2.7, 2.1, 1.35], 0); }
    const alt = uv('altopas'); for (const [a, b] of [[[-11.7, 11.75], [11.7, 11.75]], [[-11.7, -11.75], [11.7, -11.75]], [[11.75, -11.7], [11.75, 11.7]], [[-11.75, -11.7], [-11.75, 11.7]]]) pon(a, b, 44.85, 60.6, [22.5 / 63, alt[1], 45.9 / 63, alt[3]], [3.2, 2.6, 1.8], 0);
    const p = [], n = [], u = [], c = [], ix = []; Q.forEach(([a, b, y0, y1, w, r, s], i) => { p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]); for (let k = 0; k < 4; k++) { n.push(0, 0, 1); c.push(...r.map((v) => v / 6 * 255), s * 255); } u.push(w[0], w[1], w[2], w[1], w[2], w[3], w[0], w[3]); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    root.add(E.obj({ geo: { position: p, normal: n, uv: u, color: new Uint8Array(c), index: ix }, mat: mat({ name: 'sagrada-cristal', side: 'double', unlit: true, cast: false, glsl: COM, surf: CRISTAL_S, uniforms: U }) }));
    // claraboyas: un cristal con rayos de piedra y su lámpara en cada garganta
    const M = new Float32Array(X.cielo.length * 16), g = card(2, 2); X.cielo.forEach(([x, y, z, r], i) => trs(M.subarray(i * 16, i * 16 + 16), [x, y - .35, z], [Math.PI / 2, 0, 0], r * 1.12)); root.add(E.obj({ geo: g, mat: mat({ name: 'sagrada-claraboya', side: 'double', unlit: true, cast: false, glsl: COM, surf: CLARA_S, uniforms: U }), instances: M })); }
  // medallones encendidos en los nudos
  { const L = []; for (const c of X.copias.col8) L.push([c[12] - Math.sign(c[12]) * 1.0, 15.75, c[14], c[12] > 0 ? -1 : 1, 0, .46, .68]); for (const c of X.copias.col12) { const s = [-Math.sign(c[12]), -Math.sign(c[14])]; L.push([c[12] + s[0] * 1.02, 23.3, c[14] + s[1] * 1.02, s[0], s[1], .72, 1.05]); }
    const M = new Float32Array(L.length * 16), M2 = M.slice(); L.forEach(([x, y, z, nx, nz, a, b], i) => { const g = Math.atan2(nx, nz); trs(M.subarray(i * 16, i * 16 + 16), [x + nx * .05, y, z + nz * .05], [0, g, 0], [a, b, 1]); trs(M2.subarray(i * 16, i * 16 + 16), [x, y, z], [0, g, 0], [a, b, .8]); }); const D = new Float32Array(L.length * 4).map((_, i) => (i % 4 === 0 ? i / 4 * .37 % 1 : 0));
    root.add(E.obj({ geo: card(2, 2), inst: D, instances: M, mat: mat({ name: 'sagrada-medallon', side: 'double', unlit: true, cast: false, glsl: COM, uniforms: U, surf: `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q); if(r>1.) discard; vec3 c=texture(uVidrio,vec2(.12+vInst.x*.7+q.x*.012,.205-q.y*.009)).rgb; c=mix(vec3(1.,.72,.30),c*2.2,smoothstep(.45,.75,r)*.75); float g=abs(fract(atan(q.y,q.x)*1.9099+.5)-.5); c*=smoothstep(1.,.93,r)*smoothstep(.03,.06,abs(r-.60))*mix(1.,smoothstep(.03,.07,g*r),step(.6,r)); s.albedo=vec3(0.); s.emissive=c*vec3(3.4,2.6,1.7)*(1.-.6*uFeria); }` }) }));
    const tor = torus(1.08, .12, 28, 8); root.add(E.obj({ geo: transform(tor, trs(m4(), [0, 0, 0], [Math.PI / 2, 0, 0], 1)), instances: M2, mat: mat({ name: 'sagrada-aro', cast: false, glsl: COM, uniforms: U, surf: 'void surf(inout Surface s){ s.albedo=vec3(.44,.40,.33); s.rough=.7; gAmb=0.; gTinte=cristal(vWP,0.); s.emissive=s.albedo*vec3(.75,.62,.44)*(1.-.75*uFeria)*(.7+.3*s.normal.y); }' }) })); }

  await pausa();
  // ---- la puerta: dos hojas de bronce que giran hacia dentro sobre sus goznes ----
  const puerta = E.group(), hojas = [], fuera = E.obj({ geo: card(9, 9), mat: mat({ name: 'sagrada-calle', unlit: true, side: 'double', cast: false, glsl: COM, uniforms: U, surf: CALLE_S }) }); fuera.pos = [0, 3.4, 48.6]; fuera.visible = false;
  { const w = PUERTA[0] / 2 + .06, H = PUERTA[1] + .1, r = PUERTA[0] * .95, arco = [], am = Math.acos((r - 2.6) / r), yb = 6.4 - r * Math.sin(am); for (let i = 0; i <= 12; i++) { const a = am * i / 12; arco.push([(2.6 - r + r * Math.cos(a)) * w / 2.6, yb + r * Math.sin(a) + .06]); }
    for (const lado of [1, -1]) { const P2 = [[.006, .015], [w, .015], ...arco.slice(0, -1), [.006, H - .02]].map(([x, y]) => [x * lado, y]); if (lado < 0) P2.reverse(); const g = extrude(P2.map((v) => [v[0] - w * lado, v[1]]), .12), n = g.position.length / 3, uv = new Float32Array(n * 2), col = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { uv[i * 2] = .5 - (g.position[i * 3] + w * lado) / 2 / w; uv[i * 2 + 1] = 1 - g.position[i * 3 + 1] / H; col[i * 4 + 1] = Math.abs(g.normal[i * 3 + 2]) > .5 ? 255 : 0; if (g.normal[i * 3 + 2] > .5) uv[i * 2] = 1 - uv[i * 2]; }
      const o = E.obj({ geo: { ...g, uv, color: col }, mat: null }); o.pos = [w * lado, 0, PUERTA[2] - .18]; o.lado = lado; hojas.push(o); }
    const m = mat({ name: 'sagrada-puerta', glsl: COM, surf: PUERTA_S, uniforms: { ...U, uLetras: E.tex(letras(), { wrap: 'clamp' }) } }); for (const o of hojas) { o.mat = m; puerta.add(o); } }
  // marco: tres arquivoltas de piedra blanca alrededor de la puerta
  { const g = [], w = PUERTA[0] / 2, r = PUERTA[0] * .95, am = Math.acos((r - w) / r), yb = PUERTA[1] - r * Math.sin(am); for (const [d, a, z] of [[.24, .17, .02], [.62, .15, -.02], [.98, .19, .05]]) { const p = [[w + d, 0, z], [w + d, yb * .5, z]], R = r + d, c = w - r, tope = Math.acos(-c / R); for (let i = 0; i <= 14; i++) { const t = tope * i / 14; p.push([c + R * Math.cos(t), yb + R * Math.sin(t), z]); } g.push(tube(p, a, 9), tube(p.map((v) => [-v[0], v[1], v[2]]), a, 9)); }
    const o = E.obj({ geo: merge(g), mat: mat({ name: 'sagrada-marco', glsl: COM + FERIA_G(X), uniforms: U, surf: 'void surf(inout Surface s){ vec3 p=vWP; float j=smoothstep(.03,.0,abs(fract(p.y/.62)-.5)*.62-.001); s.albedo=mix(vec3(.50,.45,.375),vec3(.61,.56,.48),fbm(p*2.3))*(.92+.16*noise(p*30.))*(1.-.35*j); s.rough=.75; gAmb=0.; gTinte=cristal(p,0.); float o=.45+.55*max(-s.normal.z,0.)+.25*s.normal.y; vec3 e=indirecta(vec3(.36,.24,.145)*o,vec3(.05,.03,.05),p,s.normal); s.emissive=s.albedo*e; }' }) }); o.pos = [0, 0, PUERTA[2] - .06]; root.add(o); }
  root.add(puerta, fuera);
  let kr = -1; const abre = (k) => { k = clamp(k); if (k === kr) return; kr = k; const a = k * k * (3 - 2 * k) * 1.68, w = PUERTA[0] / 2 + .06; U.uHueco = k > 0 ? Math.max(.004, Math.min(2.6, w * (1 - Math.cos(a)))) : 0; U.uPuerta = smooth(0, 2.4, U.uHueco); fuera.visible = k > 0; for (const m of mats) { if ('uPuerta' in m.u) m.u.uPuerta = U.uPuerta; if ('uHueco' in m.u) m.u.uHueco = U.uHueco; } luzP.on = U.uPuerta; for (const o of hojas) { o.rot[1] = o.lado * -a; o.dirty = true; } };

  // ---- feria: guirnaldas entre columnas y bola de espejos ----
  const fer = E.group(); { const g = [], B = [], D = []; let n = 0; const X_ = [-22, -15, -7.5, 0, 7.5, 15, 22]; for (let j = 0; j < 4; j++) { const z = 18.75 + j * 7.5; for (let i = 0; i < 6; i++) { const a = X_[i], b = X_[i + 1], y = 9.4 + (j % 2) * .5, com = [], N = 14; for (let k = 0; k <= N; k++) { const u = k / N, Y = y - 1.15 * 4 * u * (1 - u); com.push([lerp(a, b, u), Y, z + Math.sin(u * 3.1416) * .4 * (i % 2 ? 1 : -1)]); if (k < N) { B.push(lerp(a, b, u), Y - .16, com[k][2]); D.push((n * 2 + j) % 5, n * 1.9, 0, 0); n++; } } g.push(tube(com, .022, 5)); } }
    const M = new Float32Array(n * 16); for (let i = 0; i < n; i++) trs(M.subarray(i * 16, i * 16 + 16), B.slice(i * 3, i * 3 + 3), [0, 0, 0], [1, 1.25, 1]); const vivo = mat({ name: 'sagrada-bombilla', unlit: true, cast: false, glsl: COM + FERIA_G(X), surf: VIVO_S, uniforms: U }); fer.add(E.obj({ geo: sphere(.115, 8, 6), mat: vivo, instances: M, inst: new Float32Array(D) }), E.obj({ geo: merge(g), mat: E.mat({ name: 'sagrada-cable', color: [.02, .02, .02], roughness: .6, cast: false }) })); }
  const bola = E.group(); bola.add(E.obj({ geo: sphere(1.05, 40, 26), mat: mat({ name: 'sagrada-bola', cast: false, glsl: COM + FERIA_G(X), uniforms: U, surf: 'void surf(inout Surface s){ vec3 d=normalize(vOP); vec2 q=vec2(atan(d.x,d.z)*6.3662,asin(clamp(d.y,-1.,1.))*8.2),i=floor(q),g=abs(fract(q)-.5); vec3 h=hash33(vec3(i,2.)); s.normal=normalize(s.normal+(h-.5)*.35); s.albedo=vec3(.9)*step(max(g.x,g.y),.45); s.metal=1.; s.rough=.12; s.emissive=FC[int(h.x*4.99)]*step(.72,fract(h.y+uTime*.35))*5.*uFeria; }' }) }), E.obj({ geo: cylinder(.03, .03, 30, 6, false), mat: E.mat({ color: [.03, .03, .03], cast: false }) })); bola.children[1].pos = [0, 16, 0]; fer.add(bola); fer.visible = false; root.add(fer);

  // ---- velas y lamparitas del baldaquino ----
  { const Rv = rng(12), L = []; for (const [x, , z] of X.velas) for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) if (Rv() > .16) L.push([x - .2 + j * .2, .79 + j * .17, z - .77 + i * .14, Rv()]);
    const M = new Float32Array(L.length * 16), F = M.slice(), D = new Float32Array(L.length * 4); L.forEach(([x, y, z, h], i) => { const a = .055 + h * .035; trs(M.subarray(i * 16, i * 16 + 16), [x, y, z], [0, h * 6, 0], [1, a / .08, 1]); trs(F.subarray(i * 16, i * 16 + 16), [x, y + a + .022, z], [0, 0, 0], 1); D[i * 4] = h; });
    root.add(E.obj({ geo: transform(cylinder(.03, .033, .08, 12, true), trs(m4(), [0, .04, 0], [0, 0, 0], 1)), instances: M, inst: D, mat: mat({ name: 'sagrada-vela', cast: false, glsl: COM, uniforms: U, surf: 'void surf(inout Surface s){ vec3 c=vInst.x<.62?vec3(.62,.035,.02):vec3(.75,.36,.07); float y=clamp(vOP.y/.08,0.,1.); s.albedo=c*.5; s.rough=.12; gAmb=0.; gTinte=vec3(0.); s.emissive=c*mix(.35,3.6,y*y)*(.9+.1*sin(uTime*(6.+vInst.x*5.)+vInst.x*40.)); }' }) }));
    root.add(E.obj({ geo: card(.05, .075), instances: F, inst: D, order: 2, mat: mat({ name: 'sagrada-llama', blend: 'add', unlit: true, side: 'double', cast: false, depthWrite: false, glsl: COM, uniforms: U, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=(P-vec3(0.)); vec3 o=vec3(iMat[3]); vec3 f=normalize(vec3(uCam.x-o.x,0.,uCam.z-o.z)); P=vec3(f.z*c.x,c.y,-f.x*c.x); }', surf: 'void surf(inout Surface s){ vec2 q=vUV*2.-1.; q.y=-q.y; float v=vInst.x*50.; q.x+=(sin(uTime*5.+v)*.10+sin(uTime*11.+v)*.05)*(q.y+1.)*.5; float w=.34*sqrt(max(q.y+.95,0.))*max(.95-q.y,0.)*.95,b=smoothstep(w,w*.35,abs(q.x))*step(abs(q.y),.95); s.albedo=vec3(0.); s.emissive=(mix(vec3(9.,3.2,.55),vec3(14.,9.5,4.2),smoothstep(.5,-.4,q.y))*b+vec3(.9,.38,.08)*exp(-dot(q,q)*3.)*smoothstep(1.,.6,length(q))); s.alpha=1.; }' }) }));
    const LB = new Float32Array(X.lamparas.length * 16); X.lamparas.forEach((p, i) => trs(LB.subarray(i * 16, i * 16 + 16), p, [0, 0, 0], [1, 1.35, 1])); root.add(E.obj({ geo: sphere(.075, 10, 7), instances: LB, mat: mat({ name: 'sagrada-lampara', unlit: true, cast: false, glsl: COM, uniforms: U, surf: 'void surf(inout Surface s){ s.albedo=vec3(0.); s.emissive=vec3(5.2,3.3,1.5)*(1.-.5*uFeria); }' }) })); }
  // ---- motas de polvo que flotan: solo se ven donde las toca el sol. Van con la cámara, en una caja que se repite ----
  { const n = hi ? 1500 : 700, D = new Float32Array(n * 4), M = new Float32Array(n * 16), Rm = rng(5); for (let i = 0; i < n; i++) { trs(M.subarray(i * 16, i * 16 + 16), [0, 0, 0], [0, 0, 0], 1); for (let j = 0; j < 4; j++) D[i * 4 + j] = Rm(); }
    root.add(E.obj({ geo: card(2, 2), instances: M, inst: D, order: 6, cull: false, mat: mat({ name: 'sagrada-motas', blend: 'add', unlit: true, side: 'double', cast: false, depthWrite: false, defines: { SOMBRA: 1 }, uniforms: U, vert: VERT, glsl: COM + `
#ifdef VERTEX
out vec4 vMota;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 K=vec3(9.,7.,9.),d=iData.xyz*K+vec3(sin(uTime*.21+iData.w*30.)*.35,-uTime*(.012+.02*iData.w)+sin(uTime*.3+iData.x*20.)*.12,cos(uTime*.17+iData.y*30.)*.35); vec3 r=mod(d-uCam+K*.5,K)-K*.5,c=uCam+r; float L=length(r),t=.0016+.0022*iData.w*iData.w,m=max(t,L*.00085); vec3 f=r/max(L,.01),e=normalize(cross(f,vec3(0.,1.,0.))),u=cross(e,f); P=c+(e*P.x+u*P.y)*m; vMota=vec4(c,(t*t)/(m*m)*smoothstep(4.5,2.5,L)*smoothstep(.25,.7,L)); }
#endif
#ifdef FRAG
in vec4 vMota;
#endif
`, surf: 'void surf(inout Surface s){ float r=length(vUV*2.-1.); vec3 p=vMota.xyz; s.albedo=vec3(0.); s.emissive=(p.y<.02?0.:1.)*smoothstep(1.,.3,r)*vMota.w*(cristal(p,1.5)*solVis1(p)*vec3(3.4,2.9,2.2)*(1.-uFeria)+calle(p)*vec3(1.6,1.4,1.1))*(.4+1.6*pow(max(dot(normalize(p-uCam),SOL),0.),3.)); s.alpha=1.; }' }) })); }

  // ---- aire ----
  const aire = E.obj({ geo: { position: [-22.4, 0, -33, 22.4, 0, -33, 22.4, 0, 48, -22.4, 0, 48, -22.4, 46, -33, 22.4, 46, -33, 22.4, 46, 48, -22.4, 46, 48], normal: new Float32Array(24).fill(.577), index: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 2, 7, 3, 2, 6, 7, 0, 3, 7, 0, 7, 4, 1, 6, 2, 1, 5, 6] }, order: -5, cull: false, mat: mat({ name: 'sagrada-aire', blend: 'add', unlit: true, side: 'double', depthTest: false, cast: false, defines: { SOMBRA: 1 }, glsl: COM, surf: AIRE_S(hi ? 18 : 12), uniforms: U }) }); aire.mat.side = 'back'; root.add(aire);

  // ---- luces ----
  const foco = [0, 20, 20], r = 44, kS = (D0 / 100) ** 2, sol = { pos: foco.map((v, i) => v + X.sol[i] * D0), target: foco, color: X.esol.map((v) => v * kS), angle: 3, soft: .1, size: 15, shadow: true, reach: 1.5, on: 1 }, luzP = { pos: [0, 3.2, 47.7], color: [8, 7, 5.6], radius: 18, soft: 4, on: 0 };
  const pts = [[-7.5, 8.2, 41], [7.5, 8.6, 37], [-4, 8.4, 30], [4, 8.2, 26], [0, 8.6, 34], [0, 8.4, 20]].map((pos, i) => ({ pos, color: X.feria[i % 5].map((v) => v * 12), radius: 24, soft: 2, on: 0, i }));
  const look = { lights: [sol], points: [luzP, ...pts], halos: [], ambient: [.52, .42, .30], envSpec: 1, envDiff: .15, shadowFocus: { c: foco, r }, clear: [.02, .016, .012], fog: { color: [.60, .47, .31], density: .0016, falloff: 0, base: 0 }, capture: [0, 4, 30],
    post: { pelicula: 1, exposure: 1.42, contrast: .42, sat: 1.12, bloom: .07, streak: 0, vignette: .28, grain: .014, ca: .003, sharpen: .4, tint: [1, 1, 1], lift: [0, 0, 0], ao: .8, aoRadius: 1.4, contacto: [.5, .6], rebote: .35, aoSombra: .8, shutter: .5, flash: [1, 1, 1, 0], black: 0, bar: 0 } };
  const az0 = Math.atan2(X.sol[0], X.sol[2]), al0 = Math.asin(X.sol[1]), calma = (k) => { const az = az0 + (k - .5) * .20, al = al0 + (.5 - k) * .05, S = U.uSol; S[0] = Math.sin(az) * Math.cos(al); S[1] = Math.sin(al); S[2] = Math.cos(az) * Math.cos(al); for (let i = 0; i < 3; i++) sol.pos[i] = foco[i] + S[i] * D0; };
  let kf = -1; const feria = (k) => { k = clamp(k); if (k === kf) return; kf = k; U.uFeria = k; for (const m of mats) if ('uFeria' in m.u) m.u.uFeria = k; sol.on = 1 - .86 * k; for (const p of pts) p.on = k; fer.visible = k > .001;  fer.pos[1] = (1 - easeOut(k)) * 14; fer.dirty = true; look.post.exposure = lerp(1.42, .66, k); look.ambient[0] = lerp(.52, .20, k); look.ambient[1] = lerp(.42, .13, k); look.ambient[2] = lerp(.30, .22, k); look.fog.color[0] = lerp(.60, .30, k); look.fog.color[1] = lerp(.47, .12, k); look.fog.color[2] = lerp(.31, .30, k); };
  abre(0); calma(.5); feria(0);
  const suave = (u) => { const k = clamp(u); return k * k * k * (k * (k * 6 - 15) + 10); }, mezcla = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), cam = (a, b, c, d, f0, f1 = f0) => (u) => { const k = u * u * (3 - 2 * u); return { pos: mezcla(a, b, k), target: mezcla(c, d, k), fov: lerp(f0, f1, k), near: .2, far: 400 }; };
  return {
    vidrio: { glsl: COM, uniforms: U },      // para quien venga de fuera: con este glsl y `gTinte=cristal(vWP,0.)` en su surf, el sol le llega a través de las vidrieras y no en blanco
    root, look, abre, calma, feria, captura: look.capture, bola: BOLA,
    // silencio: sube del suelo a las bóvedas · suelo: a ras · piedra: una columna de muy cerca · reza: general hacia el altar, con sitio para alguien en el banco (-2.4, 13) · puerta: contraplano de la Gloria
    camaras: {
      silencio: (u) => { const k = suave(u), p = lerp(-.16, .98, smooth(.12, 1, u) * .5 + k * .5), g = lerp(-.22, -.03, k), pos = [lerp(3.4, .5, k), lerp(1.0, 1.9, k), lerp(41, 34.5, k)]; return { pos, target: [pos[0] + Math.sin(g) * Math.cos(p) * 10, pos[1] + Math.sin(p) * 10, pos[2] - Math.cos(g) * Math.cos(p) * 10], fov: lerp(52, 64, k), near: .1, far: 400 }; },
      suelo: cam([-18.4, .26, 43.6], [-17.4, .34, 41.2], [-5.5, 2.3, 26.5], [-5.0, 2.5, 25.5], 54), piedra: cam([-16.55, 1.85, 38.45], [-16.7, 2.45, 38.2], [-14.9, 1.95, 37.25], [-14.9, 2.6, 37.15], 44), reza: cam([-1.9, 2.5, 30], [-1.2, 2.1, 25.5], [-.9, 10.5, -12], [-.8, 9.5, -12], 58),
      puerta: cam([1.6, 1.2, 29], [1.0, 1.3, 31.5], [0, 5.6, 48], [0, 4.6, 48], 52), color: cam([9.5, 1.5, 36], [8, 1.4, 33], [-10, 7, 22], [-11, 8, 18], 50), bovedas: cam([0, 1.6, 34], [0, 1.6, 31], [0, 40, 22], [0, 42, 21], 70) },
    listo: Promise.resolve(),
    update(t) { bola.pos[0] = BOLA[0]; bola.pos[1] = BOLA[1]; bola.pos[2] = BOLA[2]; bola.rot[1] = t * .22; bola.dirty = fer.visible; for (const p of pts) p.pos[0] += (Math.sin(t * .9 + p.i * 2.1) * 9 - p.pos[0]); },
  };
}
