// Alto Aragón a última hora de la tarde: relieve real de Ordesa y Monte Perdido, prado con espolón, castillo románico y cielo.
// Metros, X = este, Z = sur, Y arriba (relieve × 1,25), origen en el prado, al borde del cañón. Lo hornean tools/ana_paisaje.py, ana_castillo.py y ana_abeto.py
import { clamp, lerp, rng, m4, trs, wobble } from '../engine/math.js';
import { sphere, smoothNormals } from '../engine/shapes.js';

const URLS = { sol: new URL('../assets/ana-sol.webp', import.meta.url).href, capas: new URL('../assets/ana-capas.webp', import.meta.url).href, cielo: new URL('../assets/ana-cielo.webp', import.meta.url).href, roca: new URL('../assets/ana-roca.webp', import.meta.url).href, rocaN: new URL('../assets/ana-roca-n.webp', import.meta.url).href, estrato: new URL('../assets/ana-estrato.webp', import.meta.url).href, hierba: new URL('../assets/ana-hierba.webp', import.meta.url).href, sillar: new URL('../assets/ana-sillar.webp', import.meta.url).href, sillarN: new URL('../assets/ana-sillar-n.webp', import.meta.url).href, relieve: new URL('../assets/ana-relieve.bin', import.meta.url).href, castillo: new URL('../assets/ana-castillo.pack', import.meta.url).href, abeto: new URL('../assets/ana-abeto.webp', import.meta.url).href };
const bitmap = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('falta ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const SOL = [3.15, 2.18, 1.26], D0 = 1500;        // irradiancia del sol en el prado y distancia a la que se pone el foco que hace de sol

// ── GLSL común: luz del cielo, bruma con perspectiva aérea y el monte visto de lejos ──
const COMUN = `
uniform sampler2D uSolT,uCapas,uCielo,uRoca,uEstrato,uHierba; uniform vec3 uSolD,uSolC,uSolP; uniform vec4 uMapa;
vec3 cieloEn(vec3 d,float lod){ float az=atan(d.x,-d.z)-atan(uSolD.x,-uSolD.z); float g=mod(az-2.0594885+3.1415927,6.2831853)-3.1415927,b=abs(g); g=.5+sign(g)*(b<1.3962634?b*.26857:.375+(b-1.3962634)*.0716197); vec3 t=textureLod(uCielo,vec2(g,clamp((1.5707963-asin(clamp(d.y,-1.,1.)))/1.6406095,.002,.985)),lod).rgb; return t*t*8.*.50; }
vec3 brumaC(vec3 rd){ vec3 h=normalize(vec3(rd.x,.075,rd.z)); vec3 c=cieloEn(h,4.); float mu=max(dot(rd,uSolD),0.); c=mix(c,vec3(.42,.52,.68),.35); return c*vec3(1.02,1.,1.02)+vec3(1.1,.62,.28)*(pow(mu,5.)*.35+pow(mu,28.)*.8); }
vec3 aire(vec3 c,vec3 ro,vec3 p,float k){ vec3 rd=p-ro; float t=length(rd); rd/=t;
  float b=1./900., q=rd.y*b, h=exp(-clamp((ro.y+700.)*b,-2.,20.)); float od=h*(abs(q*t)<1e-3?t:(1.-exp(-clamp(q*t,-30.,30.)))/q);      // bruma de valle
  vec3 T=exp(-(vec3(.42,.62,1.)*.95e-4*t+vec3(.85,.95,1.1)*1.9e-4*od)*k); return c*T+brumaC(rd)*(1.-T); }
vec3 ambiente(vec3 n){ vec3 c=mix(vec3(.17,.145,.115),vec3(.36,.47,.68),n.y*.5+.5); return c+vec3(.30,.20,.12)*max(dot(n,normalize(vec3(uSolD.x,.25,uSolD.z))),0.); }
float vn(vec2 p){ return noise(p); }
vec3 tri(sampler2D t,vec3 p,vec3 n,float e){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec2 a=p.zy/e,b=p.xz/e,c=p.xy/e; return texture(t,a).rgb*w.x+texture(t,b).rgb*w.y+texture(t,c).rgb*w.z; }
// color de la caliza: bandas horizontales claras y ocres, chorretones y grano
#ifdef FRAG
vec3 relieve(vec3 n,vec3 p,float h,float k){ vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k); }
#endif
vec3 desnivel(sampler2D t,vec2 uv,float e){ float a=texture(t,uv).g; return vec3(texture(t,uv+vec2(e,0.)).g-a,texture(t,uv+vec2(0.,e)).g-a,a); }
vec3 caliza(vec3 p,vec3 n,float dist,out float det,out float hm){
  float y=p.y+26.*vn(p.xz/260.)+7.*vn(p.xz/61.), e=dist; vec3 q=p; q.y*=1.;
  float s1=vn(vec2(y/34.,p.x*.0009+p.z*.0011)), s2=vn(vec2(y/9.5,(p.x+p.z)*.0031)), s3=vn(vec2(y/3.1,(p.x-p.z)*.009));
  vec3 A1=tri(uEstrato,q*vec3(1.,1.15,1.),n,96.)-.5, A2=tri(uEstrato,q+31.,n,27.)-.5, A3=tri(uRoca,q,n,9.)-.5; float n1=smoothstep(3500.,900.,e),n2=smoothstep(900.,220.,e);
  det=A1.g*1.15+A2.g*.95*mix(.35,1.,n1)+A3.g*.9*n2; hm=A1.g*9.+A2.g*3.*n1+A3.g*.7*n2+(s2*1.6+s3*.5)*n1; float chor=vn(vec2((p.x*n.z-p.z*n.x)/11.,y/90.))*vn(vec2((p.x*n.z-p.z*n.x)/37.,y/160.));
  vec3 c=mix(vec3(.335,.300,.255),vec3(.50,.415,.305),smoothstep(.3,.75,s1)); c=mix(c,vec3(.245,.235,.225),smoothstep(.45,.8,s2)*.6); c=mix(c,vec3(.52,.36,.20),smoothstep(.58,.85,s1*.5+s3*.5)*.55); c*=1.-.42*smoothstep(.22,.55,chor);
  c*=mix(vec3(1.),1.+(A1+A2*.6),.55); return max(c*(1.+det*1.25)*(1.-.30*smoothstep(.62,.9,s3)),vec3(.015)); }
#ifdef FRAG
// copas del pinar visto desde arriba: a la más cercana, y cuánto
vec4 copa(vec3 p){ vec3 i=floor(p-.5),b=vec3(0.); float m=9.; for(int k=0;k<8;k++){ vec3 c=i+vec3(k&1,(k>>1)&1,k>>2); float h=hash21(c.xz+c.y*37.); vec3 q=c+vec3(h,fract(h*7.31),hash21(c.zy+c.x*11.3+17.3))*.9+.05-p; float d=dot(q,q)/(.6+.8*fract(h*13.7)); if(d<m){ m=d; b=q; } } return vec4(b,m); }
float gSol=1.;   // cuánto sol le llega al último punto: en la umbría la bruma brilla menos
vec3 montana(vec3 p,vec3 n,vec3 ro){
  vec2 m=(p.xz-uMapa.xy)/uMapa.z; m=clamp(m,.0006,.9994); float dist=length(p-ro); vec3 c1=texture(uCapas,vec2(m.x,m.y*.5)).rgb,c2=texture(uCapas,vec2(m.x,.5+m.y*.5)).rgb; float sol=texture(uSolT,m).r; sol*=sol; gSol=sol; float ao=c2.r;
  float det,hm; vec3 roca=caliza(p,n,dist,det,hm); float esc=1.-n.y; float g1=vn(p.xz/47.),g2=vn(p.xz/13.),g3=vn(p.xz/4.1); float n1=smoothstep(4200.,700.,dist);
  // canchal, hierba agostada, pinar y neveros
  vec3 can=vec3(.40,.365,.315)*(.82+.36*g2)*(1.+(texture(uRoca,p.xz/17.).g-.5)*.9*n1); vec3 a=mix(roca,can,c2.g*smoothstep(.75,.45,esc));
  vec3 hie=mix(vec3(.30,.235,.095),vec3(.165,.170,.062),smoothstep(.35,.75,g1*.6+g2*.4))*(1.+(texture(uHierba,p.xz/38.).g-.5)*1.5)*(.86+.28*g3); float kh=smoothstep(.34,.62,c1.g+(g2-.5)*.5-det*.25)*smoothstep(.50,.25,esc); a=mix(a,hie,kh);
  float t1=vn(p.xz/8.5+3.),t2=vn(p.xz/3.7+9.); float cop=t1*.6+t2*.4; float kb=smoothstep(.36,.54,c1.r+(cop-.5)*.45*smoothstep(3500.,400.,dist)+(g1-.5)*.25); vec3 bos=mix(vec3(.020,.030,.013),vec3(.072,.088,.030),smoothstep(.3,.75,cop)); float luzc=1.; if(kb>.02){ float f1=smoothstep(5200.,2000.,dist); vec4 k=copa(p/8.); float hu=smoothstep(.62,.08,k.w); vec3 nc=normalize(n*.35-k.xyz+vec3(0.,.25,0.)); bos*=mix(1.,.32+1.05*hu,f1)*(.72+.6*g1); luzc=mix(1.,clamp(dot(nc,uSolD)*2.1+.25,.12,1.9),f1); } a=mix(a,bos,kb); sol*=mix(1.,luzc,kb);
  float kn=smoothstep(.40,.60,c1.b+(g2-.5)*.35-det*.3)*smoothstep(.72,.45,esc); a=mix(a,vec3(.80,.83,.88),kn);
  float mod_=clamp(1.+det*1.5*(1.-kh)*(1.-kb)*(1.-kn),.25,1.8); vec3 nb=relieve(n,p,hm*(1.-kh)*(1.-kb)*(1.-kn),.8); float n0=max(dot(n,uSolD),0.)+.10; sol*=clamp((max(dot(nb,uSolD),0.)+.10)/n0,.25,1.9); vec3 l=uSolC*sol*mod_+ambiente(n)*ao*mix(1.,.8,kb)*clamp(1.+det*.7,.4,1.4); return a*l; }
#endif
`;
const LEJOS = `void surf(inout Surface s){ vec3 n=normalize(vN); vec3 c=montana(vWP,n,uCam); s.emissive=aire(c,uCam,vWP,mix(.68,1.,gSol)); s.albedo=vec3(0.); }`;
// suelo cercano: lo ilumina el motor (con sombras) y en el borde se funde con el monte lejano
const SUELO_G = `
float roquedo(vec3 p,vec3 n){ float rc=length((p.xz-uCast.xz)*vec2(.82,1.)); float r=smoothstep(.80,.62,n.y+(vn(p.xz/3.1)-.5)*.16+(vn(p.xz/.9)-.5)*.07); r=max(r,smoothstep(.70,.84,vn(p.xz/8.7+20.)*.55+vn(p.xz/2.3)*.45+uRocoso*smoothstep(34.,8.,length((p.xz-vec2(1.,-42.))*vec2(1.,.9)))*.12+smoothstep(52.,36.,rc+vn(p.xz/5.)*9.)*.36)); return r; }
float comp(vec3 p){ vec3 d=uSolP-p; return dot(d,d)/(${D0}.*${D0}.); }
`;
const SUELO = `void surf(inout Surface s){ vec3 p=vWP,n=normalize(vN); float dist=length(p-uCam); float lej=smoothstep(.80,.985,max(abs(p.x-10.)/238.,abs(p.z)/128.)); lej=max(lej,smoothstep(-46.,-95.,p.y));
  float cer=smoothstep(60.,12.,dist),med=smoothstep(260.,60.,dist); float r=roquedo(p,n); float det,hm; vec3 roca=caliza(p*vec3(1.,1.6,1.),n,min(dist,300.),det,hm)*.95;
  vec3 r1=tri(uRoca,p,n,3.4)-.5,r2=tri(uRoca,p+5.,n,.83)-.5; roca*=1.+r1*1.15*med+r2*.8*cer; roca=mix(roca,roca*vec3(.62,.60,.42),smoothstep(.55,.8,vn(p.xz/1.7+p.y*.6))*.55*smoothstep(.35,.8,n.y));
  if(r>.01){ vec2 e1=vec2(vn(p.xz/6.),vn(p.zx/6.+3.))*5.; float k0=vn(p.xz/1.9+11.),k1=abs(fbm(vec2(p.x*.8+p.z*.6,p.y*1.6+p.z*.3)/4.3+e1*.25)-.5),k2=abs(vn(p.zx/.62+e1*1.7+p.y*.9)-.5); float gri=smoothstep(.035,.0,k1)*.42*smoothstep(.25,.6,k0)+smoothstep(.14,.0,k2)*.26*med; roca=mix(roca,vec3(lum(roca))*vec3(1.03,1.,.94),.45)*(.82+.5*vn(p.xz/2.9+p.y*.5+e1))*(1.-gri); }
  vec3 h1=texture(uHierba,p.xz/11.).rgb-.5,h2=texture(uHierba,p.zx/2.7+.3).rgb-.5; float g1=vn(p.xz/19.),g2=vn(p.xz/5.3),g3=vn(p.xz/1.1);
  vec2 w2=p.xz+vec2(vn(p.xz/9.),vn(p.zx/9.+4.))*2.2; vec3 h0=texture(uHierba,mat2(.8,.6,-.6,.8)*w2/43.).rgb-.5; float g0=fbm(w2/37.),gm=vn(w2/2.3)*.5+vn(p.zx/.83+7.)*.5;
  vec3 hie=mix(vec3(.335,.238,.112),vec3(.198,.172,.080),smoothstep(.36,.66,g0+h0.g*.5)); hie=mix(hie,vec3(.43,.330,.180),smoothstep(.50,.72,g1*.5+h1.g*.9+.22)*.55); hie*=(1.+h0*.7)*(1.+h1*1.25*mix(.5,1.,med)+h2*1.2*cer); hie*=mix(1.,mix(.62,1.12,smoothstep(.25,.65,gm)),mix(.25,1.,med));
  vec3 a=mix(hie,roca,r); s.rough=mix(.95,.82,r); vec3 nn=n;
  if(r>.01){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec3 x=texture(uRocaN,p.zy/3.4).xyz*2.-1.,y=texture(uRocaN,p.xz/3.4).xyz*2.-1.,z=texture(uRocaN,p.xy/3.4).xyz*2.-1.; vec3 y2=texture(uRocaN,p.xz/.95+.4).xyz*2.-1.; nn=normalize(n+(vec3(0.,x.y,x.x)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z.x,z.y,0.)*w.z)*2.2*r*med+vec3(y2.x,0.,y2.y)*w.y*1.2*r*cer); }
  vec2 q2=mat2(.8,.6,-.6,.8)*w2/43.; vec3 d0=desnivel(uHierba,q2,.006),d1=desnivel(uHierba,p.xz/11.,.007),d2=desnivel(uHierba,p.zx/2.7+.3,.008); vec2 gg=(d0.xy*mat2(.8,.6,-.6,.8))*2.6+d1.xy*2.4*mix(.4,1.,med)+d2.yx*1.5*cer; nn=normalize(nn-vec3(gg.x,0.,gg.y)*(1.-r));
  vec3 V=normalize(uCam-p); nn=normalize(nn+vec3(V.x,0.,V.z)*.35*(1.-r)*(1.-V.y)); s.normal=nn; float k=comp(p);
  s.albedo=max(a,vec3(.01))*k*(1.-lej); s.ao=mix(.86+.2*g3,1.,r)/k; s.sheen=.25*(1.-r)*(1.-lej); s.emissive=vec3(0.); if(lej>0.) { vec3 c=montana(p,n,uCam); s.emissive=aire(c,uCam,p,mix(.68,1.,gSol))*lej; } else s.emissive=vec3(0.); }`;
const CIELO = `void surf(inout Surface s){ vec3 d=normalize(vOP); vec3 c=cieloEn(d,0.); float mu=dot(d,uSolD); vec3 h=brumaC(d); c=mix(c,h,smoothstep(.16,-.01,d.y)*.85);
  float r=acos(clamp(mu,-1.,1.)); c+=vec3(1.,.72,.42)*(40.*smoothstep(.0062,.0046,r)+1.6*exp(-r*r*260.)+.55*exp(-r*7.)); s.emissive=c; s.albedo=vec3(0.); }`;
// matas de hierba seca que rodean el foco del plano
const HIERBA_V = `
uniform sampler2D uAlt; uniform vec4 uRej; uniform vec4 uFoco; /*x,z, lado x, lado z*/ uniform float uAltoH;
vec4 alt(vec2 p){ vec2 q=(p-uRej.xy)/uRej.z; ivec2 i=ivec2(floor(q)); vec2 f=q-vec2(i); ivec2 M=textureSize(uAlt,0)-2; i=clamp(i,ivec2(0),M); vec4 a=texelFetch(uAlt,i,0),b=texelFetch(uAlt,i+ivec2(1,0),0),c=texelFetch(uAlt,i+ivec2(0,1),0),d=texelFetch(uAlt,i+ivec2(1,1),0); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
`;
const HIERBA_VERT = `out vec4 vH;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
  vec2 c=uFoco.xy,L=uFoco.zw; vec2 r=c+(fract(iData.xy-c/L)-.5)*L; vec2 b=(r-c)/L; float fade=smoothstep(.5,.40,max(abs(b.x),abs(b.y))); vec4 h=alt(r); vec3 n=vec3(h.y,h.z,h.w); vec3 g=vec3(r.x,h.x,r.y);
  float roc=roquedo(g,normalize(n)); float dens=smoothstep(.18,.5,vn(r/2.6)*.6+vn(r/7.)*.55); float viva=(1.-smoothstep(.25,.6,roc))*fade*mix(.35,1.,dens)*step(uCast.w,length((r-uCast.xz)*vec2(.82,1.)))*smoothstep(1.3,3.2,distance(r,uCam.xz)); float a=iData.z*6.2832,s=mix(.65,1.35,iData.w)*viva; float ca=cos(a),sa=sin(a); vec3 q=aPos; q.xz=mat2(ca,sa,-sa,ca)*q.xz;
  float t=aUV.y; float H=uAltoH*s; float v=sin(uTime*1.9+r.x*.35+r.y*.22)*.5+sin(uTime*3.7+r.x*1.1-r.y*.7+aUV.x*4.)*.22+.45; vec2 vi=vec2(.80,-.35)*v*t*t*.30;
  P=g+vec3(q.x*(.6+.4*s),q.y*H,q.z*(.6+.4*s))+vec3(vi.x,-.35*dot(vi,vi),vi.y)*H; if(viva<.04) P=vec3(g.x,g.y-3.,g.z); N=normalize(vec3(aNrm.x*ca-aNrm.z*sa,.0,aNrm.x*sa+aNrm.z*ca)*.55+vec3(0.,1.,0.)+vec3(vi.x,0.,vi.y)); vH=vec4(t,aUV.x,iData.w,vn(r/3.3)); uv=r; }`;
const HIERBA_S = `in vec4 vH;
void surf(inout Surface s){ float t=vH.x; vec3 V=normalize(uCam-vWP); vec3 a=mix(vec3(.46,.345,.155),vec3(.300,.262,.115),smoothstep(.35,.8,vH.w)); a=mix(a,vec3(.62,.51,.27),smoothstep(.45,1.,t)*(.35+.5*vH.y)); a*=mix(.42,1.12,t)*(.76+.46*vH.y); if(s.normal.y<0.) s.normal=-s.normal; float k=comp(vWP);
  s.albedo=a*k; s.rough=.72; s.ao=mix(.25,1.,t)/k; s.sss=.9; s.sheen=.2; float tr=pow(max(dot(-V,uSolD),0.),3.); s.emissive=a*uSolC*tr*.55*t; }`;
const PIEDRA = `void surf(inout Surface s){ vec3 p=vWP,n=normalize(vN); float det,hm; vec3 c=caliza(p*vec3(1.3,2.2,1.3)+vInst.x*90.,n,200.,det,hm)*.95; vec3 o=vOP*vInst.y; vec3 a=tri(uRoca,o+vInst.x*7.,n,2.1)-.5,b=tri(uRoca,o,n,.55)-.5; c*=1.+a*1.4+b*.9; c=mix(c,vec3(.20,.19,.075),smoothstep(.55,.85,vn(o.xz*1.7+vInst.x*30.))*.5*smoothstep(.2,.8,n.y));
  vec3 y=texture(uRocaN,o.xz/1.6).xyz*2.-1.,x=texture(uRocaN,o.zy/1.6).xyz*2.-1.; vec3 w=abs(n); s.normal=normalize(n+vec3(y.x,0.,y.y)*w.y*1.3+vec3(0.,x.y,x.x)*w.x*1.3); float k=comp(p); s.albedo=max(c,vec3(.01))*k; s.rough=.85; s.ao=smoothstep(-.5,.35,vOP.y)*.75/k+.25/k; }`;
// sillería: textura de sillares, manchas de siglos, chorretones bajo las almenas y aristas gastadas
const SILLAR = `
void surf(inout Surface s){ vec3 p=vOP,n=normalize(vN); float tipo=vCol.r,tono=vCol.g,filo=vCol.b,oc=vCol.a; vec2 uv=vUV*1.36; float dist=length(uCam-vWP);
  vec3 t=mix(texture(uSillar,uv).rgb,texture(uSillar,uv+vec2(.43,.5)).rgb,smoothstep(.42,.58,vn(vec2(p.x+p.z,p.y)/2.7))); vec3 t2=texture(uSillar,uv*.37+.21).rgb; vec3 tn=texture(uSillarN,uv).xyz*2.-1.; tn.y=-tn.y; tn.xy*=1.5;
  float g1=vn(p.xy/3.1+p.z/2.7),g2=vn(vec2(p.x+p.z,p.y)/1.1),g3=vn(vec2((p.x*n.z-p.z*n.x)*1.3,p.y*.16)); float gr=fbm(vec2(p.x*n.z-p.z*n.x,p.y)/6.5+p.x*.05); vec3 a=mix(t,vec3(lum(t)),.35)*mix(vec3(.86,.75,.57),vec3(.98,.88,.70),tono)*1.08; a*=.80+.44*(t2.g-.35)*1.5; a*=mix(.74,1.22,smoothstep(.28,.68,gr))*vec3(1.10,1.13,1.17); a=mix(a,a*vec3(1.10,.88,.66),smoothstep(.5,.85,g2)*.4); a=mix(a,vec3(lum(a))*vec3(.80,.78,.72),smoothstep(.35,.75,g1)*smoothstep(4.,12.,p.y)*.45);
  float ch=smoothstep(.52,.85,g3)*smoothstep(.45,.0,abs(n.y)); a*=1.-.46*ch; a=mix(a,vec3(.20,.185,.14)*(.7+.6*t.g),smoothstep(.62,.9,vn(p.xz/1.3+p.y/2.2))*.45); a=mix(a,vec3(.155,.165,.075),smoothstep(2.6,-1.,p.y)*smoothstep(.4,.7,g1)*.6);
  a=mix(a,a*1.35+.03,filo*filo*.55*smoothstep(.3,.7,g2)); a=mix(a,a*.55,smoothstep(.4,.9,n.y)*.5);
  if(tipo>.25&&tipo<.75){ float f=fract(uv.y*5.5+vn(uv*3.)*.35), h=hash21(vec2(floor(uv.y*5.5),floor(uv.x*7.+hash21(vec2(floor(uv.y*5.5),3.))*5.))); a=mix(vec3(.22,.195,.16),vec3(.34,.285,.205),h)*(.55+.75*smoothstep(0.,.25,f))*(.7+.6*t.g); a=mix(a,vec3(.19,.17,.07),smoothstep(.5,.8,g1)*.4); tn.xy*=.4; }
  if(tipo>.75){ a=vec3(.012,.010,.009); tn=vec3(0.,0.,1.); oc*=.3; }
  s.normal=perturb(n,vWP,uv,tn); float k=comp(vWP); s.albedo=a*k; s.rough=.9; s.ao=oc*mix(1.,.55+.6*t.g,.5)/k; s.emissive=a*oc*vec3(.17,.125,.08); }`;
// abetos: cartas que miran a la cámara, con normal de copa inventada
const ABETO_V = `out vec3 vL; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=(iMat*vec4(0.,0.,0.,1.)).xyz; vec3 v=uCam-c; v.y=0.; v=normalize(v); vec3 r=vec3(v.z,0.,-v.x); if(iData.y>.5) r*=1.; P=r*aPos.x*iData.w+vec3(0.,aPos.y*iData.w,0.)+r*sin(uTime*1.1+iData.z*30.)*.0035*aPos.y*aPos.y/19.; N=v; vL=c; uv=vec2((iData.x+(iData.y>.5?1.-aUV.x:aUV.x))*.25,aUV.y); }`;
const ABETO_S = `in vec3 vL; uniform sampler2D uAbeto; void surf(inout Surface s){ vec4 t=texture(uAbeto,vUV); s.alpha=t.a; float px=length(fwidth(vUV))*512.; s.alpha*=1.+min(px*.25,1.2); if(s.alpha<.42) discard; vec3 a=s2l(t.rgb)*vec3(2.5,2.2,1.5)*mix(.8,1.25,vInst.z); vec3 v=normalize(vN),r=vec3(v.z,0.,-v.x); float x=(fract(vUV.x*4.)-.5)*(vInst.y>.5?-1.:1.)*5.,y=1.-vUV.y; vec3 n=normalize(r*x+v*.55+vec3(0.,.25,0.)); float l=max(dot(n,uSolD)*.75+.25,0.); l*=smoothstep(.0,.35,y)*.5+.5; float tr=pow(max(dot(-v,uSolD),0.),2.); vec3 c=a*(uSolC*(l+tr*.5)+ambiente(n)*.8); s.emissive=aire(c,uCam,vWP,1.); s.albedo=vec3(0.); }`;
const BANDERA_V = `vec3 on(vec3 p){ float x=p.x/7.2; float a=x*(1.3-.35*x); p.z+=a*(.80*sin(x*7.2-uTime*5.6)+.30*sin(x*12.5-uTime*8.7+p.y*1.1)+.16*sin(p.y*2.4+x*5.-uTime*4.1)); p.y+=a*(.22*sin(x*5.1-uTime*4.4)-.34*x); p.x-=x*x*.42; return p; }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P=on(aPos); vec3 a=on(aPos+vec3(.05,0.,0.))-P,b=on(aPos+vec3(0.,.05,0.))-P; N=normalize(cross(a,b)); }`;
const BANDERA_S = `void surf(inout Surface s){ float b=floor(clamp(vUV.y,0.,.9999)*9.); bool roja=mod(b,2.)>.5; vec3 c=roja?vec3(.52,.018,.022):vec3(.86,.50,.035); vec2 u=vUV*vec2(7.2,4.8); float hilo=.93+.07*sin(u.x*190.)*sin(u.y*190.); c*=hilo*(.9+.2*vn(u*1.4)); c*=1.-.3*smoothstep(.03,.0,vUV.x); float k=comp(vWP); s.albedo=c*k; s.rough=.78; s.ao=1./k; s.sheen=.35; vec3 L=normalize(uSolD); s.emissive=c*uSolC*max(-dot(s.normal,L),0.)*.42; }`;

// ── decodificación del relieve ──
async function relieve() {
  const r = await fetch(URLS.relieve); if (!r.ok) throw new Error('falta el relieve'); let ab = await r.arrayBuffer(); const s = new Uint8Array(ab, 0, 2); if (s[0] === 0x1f && s[1] === 0x8b) ab = await new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(ab).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))), U = new Uint8Array(ab); let o = 4 + n;
  const lee = (w, h, k, y0) => { const N = w * h, H = new Float32Array(N), I = new Int32Array(N); for (let j = 0, i = 0; j < h; j++) for (let x = 0; x < w; x++, i++) { const z = U[o + i] | (U[o + N + i] << 8), e = z & 1 ? -((z + 1) >> 1) : z >> 1, p = j ? (x ? I[i - 1] + I[i - w] - I[i - w - 1] : I[i - w]) : x ? I[i - 1] : 0; I[i] = p + e; H[i] = I[i] * k + y0; } o += N * 2; return H; };
  const C = J.cerca, F = J.lejos; C.H = lee(C.nx, C.nz, C.k, C.y0); F.na = F.den + F.resto; F.H = lee(F.na, F.r.length, F.k, F.y0); F.ve = U.subarray(o); return J;
}

export async function buildPaisaje(E, { q = 1 } = {}) {
  const hi = q >= .6, root = E.group(), [J, PC, ...im] = await Promise.all([relieve(), E.pack(URLS.castillo), ...['sol', 'capas', 'cielo', 'roca', 'rocaN', 'estrato', 'hierba', 'sillar', 'sillarN', 'abeto'].map((k) => bitmap(URLS[k]))]);
  const lin = { srgb: false }, [tSol, tCapas, tCielo, tRoca, tRocaN, tEstrato, tHierba, tSillar, tSillarN] = [E.tex(im[0], { ...lin, wrap: 'clamp' }), E.tex(im[1], { ...lin, wrap: 'clamp', mips: false }), E.tex(im[2], lin), ...im.slice(3, 7).map((b) => E.tex(b, lin)), E.tex(im[7], { srgb: true }), E.tex(im[8], lin)], tAbeto = E.tex(im[9], { ...lin, wrap: 'clamp' }); im.forEach((b) => b.close?.());
  const D = J.sol, C = J.cerca, F = J.lejos, K = J.castillo;
  const solP = [D[0] * D0, D[1] * D0, D[2] * D0], U = { uSolT: tSol, uCapas: tCapas, uCielo: tCielo, uRoca: tRoca, uEstrato: tEstrato, uHierba: tHierba, uSolD: D, uSolC: SOL, uSolP: solP, uMapa: J.mapa, uRocaN: tRocaN, uRocoso: 1, uCast: [K[0], K[1], K[2], 27] };
  const mat = (o) => E.mat({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, glsl: COMUN + (o.glsl || '') });

  // altura del suelo cercano
  const H = C.H, nx = C.nx, nz = C.nz;
  const height = (x, z) => { const u = clamp((x - C.x0) / C.paso, 0, nx - 1.001), v = clamp((z - C.z0) / C.paso, 0, nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + nx] * (1 - a) + H[k + nx + 1] * a) * b; };

  // ---- suelo cercano ----
  { const p = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6); let n = 0; for (let j = 0, i = 0; j < nz; j++) for (let x = 0; x < nx; x++, i++) { p[i * 3] = C.x0 + x * C.paso; p[i * 3 + 1] = H[i]; p[i * 3 + 2] = C.z0 + j * C.paso; }
    for (let j = 0; j < nz - 1 && C.z0 + j * C.paso < 108; j++) for (let x = 0; x < nx - 1; x++) { const a = j * nx + x, b = a + 1, c = a + nx, d = c + 1; if (Math.abs(H[a] - H[d]) < Math.abs(H[b] - H[c])) { ix[n++] = a; ix[n++] = c; ix[n++] = d; ix[n++] = a; ix[n++] = d; ix[n++] = b; } else { ix[n++] = a; ix[n++] = c; ix[n++] = b; ix[n++] = b; ix[n++] = c; ix[n++] = d; } }
    root.add(E.obj({ geo: E.geo({ position: p, index: ix.subarray(0, n) }), mat: mat({ name: 'ana-suelo', glsl: SUELO_G, surf: SUELO }), order: -2 })); }
  // ---- montes: rejilla polar, solo las caras que alguna cámara ve ----
  { const na = F.na, nr = F.r.length, id = new Int32Array(na * nr).fill(-1), P = [], I = []; const v = (j, i) => { const k = j * na + i; if (id[k] < 0) { id[k] = P.length / 3; const a = (i < F.den ? -95 + i / F.den * 190 : 95 + (i - F.den) / F.resto * 170) * Math.PI / 180; P.push(Math.sin(a) * F.r[j], F.H[k], -Math.cos(a) * F.r[j]); } return id[k]; };
    for (let j = 0, b = 0; j < nr - 1; j++) for (let i = 0; i < na; i++, b++) if (F.ve[b >> 3] & (128 >> (b & 7))) { const i2 = (i + 1) % na, a = v(j, i), c = v(j, i2), d = v(j + 1, i), e = v(j + 1, i2); I.push(a, c, d, c, e, d); }
    root.add(E.obj({ geo: E.geo({ position: new Float32Array(P), index: new Uint32Array(I) }), mat: mat({ name: 'ana-montes', unlit: true, cast: false, side: 'double', surf: LEJOS }), order: -1, cull: false })); }
  // ---- cielo ----
  root.add(E.obj({ geo: E.geo(sphere(1, 48, 32)), mat: mat({ name: 'ana-cielo', unlit: true, side: 'double', cast: false, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
#ifdef CAPTURE
    P=uCam+aPos*2700.;
#else
    P=uCam+aPos*26000.;
#endif
    }`, surf: CIELO }), order: 60, cull: false, bounds: [0, 0, 0, 1e6] }));

  // ---- hierba seca ----
  const alt = new Float32Array(nx * nz * 4); for (let j = 0, i = 0; j < nz; j++) for (let x = 0; x < nx; x++, i++) { const l = H[x ? i - 1 : i], r = H[x < nx - 1 ? i + 1 : i], t = H[j ? i - nx : i], b = H[j < nz - 1 ? i + nx : i], a = (l - r) / (2 * C.paso), c = (t - b) / (2 * C.paso), k = 1 / Math.hypot(a, 1, c); alt[i * 4] = H[i]; alt[i * 4 + 1] = a * k; alt[i * 4 + 2] = k; alt[i * 4 + 3] = c * k; }
  const tAlt = E.tex({ width: nx, height: nz, data: alt, format: 'rgba32f' }, { mips: false, filter: 'nearest', wrap: 'clamp' }), foco = [0, 0, 40, 30]; let R = rng(31);
  const mata = () => { const p = [], n = [], u = [], ix = []; for (let b = 0; b < 8; b++) { const a = R() * 6.283, r = Math.sqrt(R()) * .17, x = Math.cos(a) * r, z = Math.sin(a) * r, d = R() * 6.283, le = .12 + R() * .5, h = .55 + R() * .6, w = .0045 + R() * .004, cx = Math.cos(d), cz = Math.sin(d), t = R(), o = p.length / 3;
    for (const [k, f] of [[0, 1], [.38, .95], [.74, .62]]) for (const s of [-1, 1]) { p.push(x + cx * le * k * k * .55 - cz * w * f * s, h * k * (1 - .12 * k), z + cz * le * k * k * .55 + cx * w * f * s); n.push(cx, .3, cz); u.push(t, k); } p.push(x + cx * le * .55, h * .88, z + cz * le * .55); n.push(cx, .3, cz); u.push(t, 1); ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5, o + 4, o + 5, o + 6); } return { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), index: new Uint16Array(ix) }; };
  const nm = Math.round(3700 * (hi ? 1 : .4)), hd = new Float32Array(nm * 4), hm = new Float32Array(nm * 16); for (let i = 0; i < nm; i++) { hd[i * 4] = R(); hd[i * 4 + 1] = R(); hd[i * 4 + 2] = R(); hd[i * 4 + 3] = R(); hm[i * 16] = hm[i * 16 + 5] = hm[i * 16 + 10] = hm[i * 16 + 15] = 1; }
  const mHierba = mat({ name: 'ana-hierba', side: 'double', cast: false, uniforms: { uAlt: tAlt, uRej: [C.x0, C.z0, C.paso, 0], uFoco: foco, uAltoH: .42 }, glsl: SUELO_G + HIERBA_V, vert: HIERBA_VERT, surf: HIERBA_S }), oHierba = E.obj({ geo: E.geo(mata()), mat: mHierba, instances: hm, inst: hd, bounds: [0, 0, 0, 1e5], cull: false }); root.add(oHierba);

  // ---- peñas sueltas ---- (semilla propia: no cambian de sitio con la calidad)
  R = rng(77);
  { const g = piedra(), L = [], D_ = []; const pon = (x, z, s, a = .55) => { const k = clamp(((x - 1) * -6.2 + (z + 36) * 11.2) / 163.9, 0, 1.15); if (Math.hypot(x - 1 + 6.2 * k, z + 36 - 11.2 * k) < 2.2 + s * 1.6 || Math.hypot(x + 12.5, z + 7) < 4.5 + s || (z > 23 && z < 60 && x > -80 && x < 34 && s > .4)) return;   // ni ante la cresta, ni ante el primer plano, ni tapando el galope
      const m = trs(m4(), [x, height(x, z) - s * .22, z], [(R() - .5) * .7, R() * 6.28, (R() - .5) * .7], [s * (1 + R() * .6), s * (a + R() * .35), s * (.8 + R() * .5)]); L.push(m); D_.push(R(), s, 0, 0); };
    for (let i = 0; i < 130; i++) { const x = -90 + R() * 190, e = -14 + 7 * Math.sin(x / 43 + .6) + 4 * Math.sin(x / 17.3 + 2) - 33 * Math.exp(-(((x - 2) / 15) ** 2)); const s = .25 + R() ** 3 * 1.7, z = e + 2 + R() ** 2 * 16; if (Math.hypot(x - 1, z + 36) < 4.2 + s || Math.hypot(x - 8, z + 28) < 3 + s * 1.5) continue; pon(x, z, s); }
    for (let i = 0; i < 70; i++) { const a = R() * 6.28, r = 33 + R() * 24; pon(K[0] + Math.cos(a) * r * 1.22, K[2] + Math.sin(a) * r, .5 + R() ** 2 * 3.2, .6); }
    for (let i = 0; i < 60; i++) { const x = -180 + R() * 230, z = 6 + R() * 90, s = .18 + R() ** 3 * .9; if (Math.abs(z - zGalope(x)) < 3.5) continue; pon(x, z, s); }
    const M = new Float32Array(L.length * 16); L.forEach((m, i) => M.set(m, i * 16)); root.add(E.obj({ geo: E.geo(g), mat: mat({ name: 'ana-piedras', glsl: SUELO_G, surf: PIEDRA }), instances: M, inst: new Float32Array(D_) })); }

  // ---- abetos ----
  R = rng(5);
  { const L = [], pon = (x, z, k = 1) => { const y = height(x, z) - .25; L.push([x, y, z, Math.floor(R() * 3), R(), R(), k * (.62 + R() * .5)]); }, corro = (x, z, r, n, k) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r; pon(x + Math.cos(a) * d, z + Math.sin(a) * d * .7, k); } };
    for (const c of ARBOLES) corro(...c);
    const g = { position: new Float32Array([-4.8, 0, 0, 4.8, 0, 0, 4.8, 19.2, 0, -4.8, 19.2, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }, M = new Float32Array(L.length * 16), d = new Float32Array(L.length * 4);
    L.forEach((t, i) => { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; M.set(t.slice(0, 3), i * 16 + 12); d.set(t.slice(3), i * 4); });
    root.add(E.obj({ geo: E.geo(g), mat: mat({ name: 'ana-abetos', unlit: true, side: 'double', alphaTest: .42, uniforms: { uAbeto: tAbeto }, vert: ABETO_V, surf: ABETO_S }), instances: M, inst: d, bounds: [0, 0, 0, 1e4], cull: false })); }

  // ---- castillo y señera ----
  const cast = E.group({ pos: K }); root.add(cast); cast.add(E.obj({ geo: PC.geo.castillo, mat: mat({ name: 'ana-castillo', glsl: SUELO_G, uniforms: { uSillar: tSillar, uSillarN: tSillarN }, surf: SILLAR }) }));
  { const [mx, my, mz] = PC.extras.mastil, p = [], u = [], ix = [], a = 30, b = 14; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { p.push(i / a * 7.2, -j / b * 4.8, 0); u.push(i / a, j / b); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = j * (a + 1) + i; ix.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2); }
    cast.add(E.obj({ geo: E.geo({ position: new Float32Array(p), uv: new Float32Array(u), index: new Uint16Array(ix) }), mat: mat({ name: 'ana-senera', side: 'double', glsl: SUELO_G, vert: BANDERA_V, surf: BANDERA_S }), pos: [mx, my, mz], rot: [0, -.55, 0], bounds: [3.6, -2.5, 0, 7] })); }

  // ---- luz, revelado y foco de sombra ----
  const kc = (D0 / 100) ** 2, sol = { pos: solP, target: [0, 0, 0], color: SOL.map((c) => c * kc), angle: 24, soft: .25, size: 12, shadow: true, focus: { c: [0, 0, 0], r: 60 }, on: 1 };
  const look = { lights: [sol], points: [], halos: [], fog: { color: [.45, .5, .6], density: 0, falloff: .01, base: 0 }, ambient: [.02, .025, .035], envSpec: .8, envDiff: 1, clear: [.4, .45, .55], capture: [4, height(4, -30) + 4, -30], shadowFocus: sol.focus,
    post: { exposure: .92, bloom: .06, streak: 0, vignette: .38, contrast: .23, sat: 1.06, tint: [1.03, 1, .965], lift: [.004, .005, .010], grain: .022 } };
  // el sol y su sombra siguen al sujeto del plano; giro lo desplaza en azimut (en la cresta, para el contraluz)
  const D2 = [0, 0, 0], apunta = (x, y, z, r, giro = 0) => { const c = Math.cos(giro), s = Math.sin(giro); D2[0] = D[0] * c - D[2] * s; D2[1] = D[1]; D2[2] = D[0] * s + D[2] * c; sol.focus.c[0] = sol.target[0] = x; sol.focus.c[1] = sol.target[1] = y; sol.focus.c[2] = sol.target[2] = z; sol.focus.r = r; solP[0] = x + D2[0] * D0; solP[1] = y + D2[1] * D0; solP[2] = z + D2[2] * D0; };
  const siembra = (x, z, lx, lz, h = .42) => { foco[0] = x; foco[1] = z; foco[2] = lx; foco[3] = lz; mHierba.u.uAltoH = h; };

  // ---- sitios ----
  const PX = 1, PZ = -36, spots = { cresta: { pos: [PX, height(PX, PZ), PZ], yaw: -1.8 }, primer: { pos: [-13, height(-13, -9), -9], yaw: -.35 },
    galope(s, out) { const x = 24 - 13 * s, z = zGalope(x), e = 1.3; out.pos[0] = x; out.pos[1] = (height(x - .9, z) + height(x, z) + height(x + .9, z)) / 3; out.pos[2] = z; const dz = zGalope(x - e) - zGalope(x + e); out.yaw = Math.atan2(-2 * e, dz); out.pitch = Math.atan2(height(x - e, z) - height(x + e, z), 2 * e); return out; } };
  // ---- cámaras: cada una reutiliza su objeto ----
  const cam = (o) => ({ pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .5, far: 60000, ...o }), ca = cam(), cc = cam(), cr = cam({ near: .12 }), cg = cam({ near: .3 }), cp = cam({ near: .15 }), g0 = { pos: [0, 0, 0], yaw: 0, pitch: 0 }, ease = (k) => k * k * (3 - 2 * k);
  const mira = (c, az, el, d = 1000) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; c.target[0] = c.pos[0] + Math.sin(a) * Math.cos(e) * d; c.target[1] = c.pos[1] + Math.sin(e) * d; c.target[2] = c.pos[2] - Math.cos(a) * Math.cos(e) * d; };
  const cams = {
    aerea(u, k) { const e = k * .8 + ease(k) * .2; ca.pos[0] = lerp(-66, 26, e); ca.pos[2] = lerp(104, -48, e); ca.pos[1] = lerp(16, 58, e) + wobble(u * .5, 1) * .5; mira(ca, lerp(45, 38, e), lerp(-2.5, -6, e)); ca.fov = 36; ca.roll = lerp(.018, -.012, e); apunta(70, 6, 0, 110); siembra(ca.pos[0] + 14, ca.pos[2] - 26, 56, 46); return ca; },
    castillo(u, k) { const e = k * .85 + ease(k) * .15, a = lerp(236, 212, e) * Math.PI / 180, r = lerp(94, 84, e); cc.pos[0] = K[0] + Math.sin(a) * r; cc.pos[2] = K[2] - Math.cos(a) * r; cc.pos[1] = K[1] + lerp(13, 24, e) + wobble(u * .5, 2) * .3; cc.target[0] = K[0] + 2; cc.target[1] = K[1] + 10.5; cc.target[2] = K[2] - 4; cc.fov = 33; apunta(K[0], K[1] + 6, K[2], 52); siembra(cc.pos[0] + 8, cc.pos[2] - 28, 60, 44, .4); return cc; },
    cresta(u, k) { const p = spots.cresta.pos, a = lerp(29, 35, k) * Math.PI / 180, r = lerp(12.8, 10.9, ease(k)); cr.pos[0] = p[0] - Math.sin(a) * r; cr.pos[2] = p[2] + Math.cos(a) * r; cr.pos[1] = height(cr.pos[0], cr.pos[2]) + .8 + wobble(u * .7, 3) * .015; cr.target[0] = p[0]; cr.target[1] = p[1] + 1.95; cr.target[2] = p[2]; cr.fov = 23.5; cr.focus = r; cr.aperture = .008; cr.roll = wobble(u * .4, 5) * .004; apunta(p[0], p[1] + 1, p[2], 15, 1.4); siembra(lerp(p[0], cr.pos[0], .45), lerp(p[2], cr.pos[2], .45), 26, 26, .36); return cr; },
    galope(u, k) { const g = spots.galope(u, g0).pos, cx = lerp(4, -56, k); cg.pos[0] = cx; cg.pos[2] = 21 + 33; cg.pos[1] = height(cx, cg.pos[2]) + 1.75 + wobble(u * 1.3, 4) * .05; cg.target[0] = g[0] - .9; cg.target[1] = g[1] + 1.75 + wobble(u * 1.6, 7) * .05; cg.target[2] = g[2]; cg.fov = 11; cg.focus = Math.hypot(g[0] - cx, g[2] - cg.pos[2]); cg.aperture = .02; apunta(g[0], g[1] + 1, g[2], 14); siembra(g[0], g[2] + 7, 54, 32, .40); return cg; },
    primer(u, k) { const p = spots.primer.pos, y = p[1] + 2.65, a = lerp(346, 341, k) * Math.PI / 180, r = lerp(3.9, 3.45, ease(k)); cp.pos[0] = p[0] - Math.sin(a) * r; cp.pos[2] = p[2] + Math.cos(a) * r; cp.pos[1] = y - .16 + wobble(u * .8, 6) * .012; cp.target[0] = p[0] + .05; cp.target[1] = y - .06; cp.target[2] = p[2]; cp.fov = 16.2; cp.focus = r; cp.aperture = .05; apunta(p[0], p[1] + 1.6, p[2], 5); siembra(p[0], p[2] - 6, 30, 30, .4); return cp; },
  };
  apunta(0, 0, 0, 60);
  return { root, look, height, cams, spots, sol, update() {} };
}
// corros de abetos: x, z, radio, cuántos, tamaño
const ARBOLES = [[-150, -12, 16, 14, .8], [-88, -6, 10, 6, .75], [-205, 30, 22, 18, .9], [98, 44, 13, 9, .85], [226, 34, 18, 22, .95], [212, -40, 16, 16, .9], [84, -24, 8, 5, .7], [60, 92, 18, 9, .9], [-20, 118, 26, 10, .9], [130, 78, 14, 9, .85], [-120, -62, 30, 16, .7], [60, -78, 30, 16, .75]];
const zGalope = (x) => 21 + 5 * Math.sin(x / 52 + .5);
// canto rodado irregular: esfera deformada con ruido y facetas
function piedra() { const g = sphere(1, 12, 7), P = g.position, R = rng(5), F = Array.from({ length: 11 }, () => { const a = R() * 6.28, y = R() * 2 - 1, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s, .62 + R() * .3]; }); for (let i = 0; i < P.length; i += 3) { let k = 1; for (const f of F) { const d = P[i] * f[0] + P[i + 1] * f[1] + P[i + 2] * f[2]; if (d > f[3]) k = Math.min(k, f[3] / d); } P[i] *= k; P[i + 1] *= k; P[i + 2] *= k; } return smoothNormals(g, 38); }
