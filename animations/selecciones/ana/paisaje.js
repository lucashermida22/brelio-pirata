// Alto Aragón a última hora de la tarde: relieve real de Ordesa y Monte Perdido, prado con espolón, castillo románico y cielo.
// Metros, X = este, Z = sur, Y arriba (relieve × 1,25), origen en el prado, al borde del cañón. Lo hornean tools/ana_paisaje.py, ana_castillo.py y ana_vegetacion.py
import { BOJ_S, BOJ_V, SILLAR, bojes, camCastillo } from './castillo.js';
import { arbol } from './arbol.js';
import { clamp, lerp, rng, m4, trs, wobble } from '../engine/math.js';
import { sphere, smoothNormals } from '../engine/shapes.js';
import { SOL, TOPE, ARM } from './luz-monte.js';

const URLS = { sol: new URL('../assets/ana-sol.webp', import.meta.url).href, capas: new URL('../assets/ana-capas.webp', import.meta.url).href, cielo: new URL('../assets/ana-cielo.webp', import.meta.url).href, rebote: new URL('../assets/ana-rebote.webp', import.meta.url).href, roca: new URL('../assets/ana-roca.webp', import.meta.url).href, rocaN: new URL('../assets/ana-roca-n.webp', import.meta.url).href, pared: new URL('../assets/ana-pared.webp', import.meta.url).href, paredN: new URL('../assets/ana-pared-n.webp', import.meta.url).href, orto: new URL('../assets/ana-orto.webp', import.meta.url).href, bosque: new URL('../assets/ana-bosque.webp', import.meta.url).href, matas: new URL('../assets/ana-matas.webp', import.meta.url).href, pasto: new URL('../assets/ana-pasto.webp', import.meta.url).href, hierba: new URL('../assets/ana-hierba.webp', import.meta.url).href, sillar: new URL('../assets/ana-sillar.webp', import.meta.url).href, sillarN: new URL('../assets/ana-sillar-n.webp', import.meta.url).href, relieve: new URL('../assets/ana-relieve.bin', import.meta.url).href, castillo: new URL('../assets/ana-castillo.pack', import.meta.url).href, arboles: new URL('../assets/ana-arboles.webp', import.meta.url).href, arbolesN: new URL('../assets/ana-arboles-n.webp', import.meta.url).href, matasN: new URL('../assets/ana-matas-n.webp', import.meta.url).href };
const bitmap = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('falta ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const D0 = 1500;        // distancia a la que se pone el foco que hace de sol
const V3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;

// ── GLSL común: luz del cielo, bruma con perspectiva aérea y el monte visto de lejos ──
const COMUN = `
uniform sampler2D uPasto,uSolT,uCapas,uCielo,uRoca,uPared,uParedN,uHierba,uOrto,uRebote; uniform vec3 uSolD,uSolC,uSolP; uniform vec4 uMapa;
vec3 cieloEn(vec3 d,float lod){ float az=atan(d.x,-d.z)-atan(uSolD.x,-uSolD.z); float g=mod(az-2.0594885+3.1415927,6.2831853)-3.1415927,b=abs(g); g=.5+sign(g)*(b<1.3962634?b*.26857:.375+(b-1.3962634)*.0716197); float el=asin(clamp(d.y,-1.,1.)),v=el<.6981317?1.-(el+.0698132)*.976684:(1.5707963-el)*.286479; vec3 t=textureLod(uCielo,vec2(g,clamp(v,.002,.99)),lod).rgb; return t*t*${TOPE.toFixed(2)}; }
// a lo lejos el aire tiene el color del horizonte; hacia el sol, la calima brilla
vec3 brumaC(vec3 rd){ vec3 c=cieloEn(normalize(vec3(rd.x,.055,rd.z)),4.5); float mu=max(dot(rd,uSolD),0.); c=mix(vec3(lum(c)),c,.8); return c*vec3(.36,.37,.40)+vec3(.42,.32,.20)*(pow(mu,5.)*.30+pow(mu,28.)*.8); }
// cuánto sol hay en el aire entre la cámara y el punto: la sombra del relieve también cruza el valle (tools/ana_luz.py hornea su altura)
float aireSol(vec3 ro,vec3 rd,float t){
#ifdef FRAG
  if(t<500.) return 1.; float s=0.,j=ign(gl_FragCoord.xy+uFrame*5.588238); t=min(t,9000.); for(int i=0;i<5;i++){ vec3 p=ro+rd*t*(float(i)+j)*.2; vec2 m=(p.xz-uMapa.xy)/uMapa.z; float h=textureLod(uRebote,vec2(clamp(m.x,.001,.999),.5+clamp(m.y,.002,.998)*.5),0.).g*4000.-2000.; s+=smoothstep(-50.,90.,p.y-h); } return s*.2;
#else
  return 1.;
#endif
}
vec3 aire(vec3 c,vec3 ro,vec3 p,float k){ vec3 rd=p-ro; float t=length(rd); rd/=t;
  float b=1./900., q=rd.y*b, h=exp(-clamp((ro.y+700.)*b,-2.,20.)); float od=h*(abs(q*t)<1e-3?t:(1.-exp(-clamp(q*t,-30.,30.)))/q);      // bruma de valle
  vec3 T=exp(-(vec3(6.0,12.5,26.0)*.9e-6*t+vec3(.93,.97,1.03)*.9e-4*od)); return c*T+brumaC(rd)*mix(vec3(.26,.30,.35),vec3(1.),aireSol(ro,rd,t))*(1.-T); }
// luz del cielo y rebote del suelo según la orientación, medidos en la foto HDR (nueve armónicos esféricos)
vec3 ambiente(vec3 n){ return max(${V3(ARM[0])}*.282095+${V3(ARM[1])}*(.488603*n.y)+${V3(ARM[2])}*(.488603*n.z)+${V3(ARM[3])}*(.488603*n.x)+${V3(ARM[4])}*(1.092548*n.x*n.y)+${V3(ARM[5])}*(1.092548*n.y*n.z)+${V3(ARM[6])}*(.315392*(3.*n.z*n.z-1.))+${V3(ARM[7])}*(1.092548*n.x*n.z)+${V3(ARM[8])}*(.546274*(n.x*n.x-n.y*n.y)),vec3(.02)); }
// lo mismo en un punto del monte lejano: cuenta el trozo de cielo que tapa el relieve y la luz que devuelven las paredes soleadas. n0, normal del relieve; n, con el grano
vec3 indirecta(vec3 p,vec3 n0,vec3 n){ vec2 m=clamp((p.xz-uMapa.xy)/uMapa.z,.001,.998); vec3 e=textureLod(uRebote,vec2(m.x,m.y*.5),0.).rgb; vec3 r=e*e*2.1*clamp(ambiente(n)/ambiente(n0),.4,2.2); return mix(vec3(lum(r)),r,.7); }
float vn(vec2 p){ return noise(p); }
vec3 tri(sampler2D t,vec3 p,vec3 n,float e){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec2 a=p.zy/e,b=p.xz/e,c=p.xy/e; return texture(t,a).rgb*w.x+texture(t,b).rgb*w.y+texture(t,c).rgb*w.z; }
// color de la caliza: bandas horizontales claras y ocres, chorretones y grano
#ifdef FRAG
vec3 relieve(vec3 n,vec3 p,float h,float k){ vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k); }
#endif
vec3 desnivel(sampler2D t,vec2 uv,float e){ float a=texture(t,uv).g; return vec3(texture(t,uv+vec2(e,0.)).g-a,texture(t,uv+vec2(0.,e)).g-a,a); }
vec3 gN=vec3(0.);   // relieve fino de la pared (se suma a la normal)
float gL=0.;      // log2 de lo que mide un píxel en el suelo (m): da el nivel de textura sin derivadas dentro de las ramas
float niv(float e){ return max(gL+log2(1024./e)-.5,0.); }
// una capa de pared fotografiada, proyectada por los dos costados; el color sale centrado en 0. paredT la tumba: las grietas quedan como estratos
vec3 pared(vec3 p,vec3 w,float e,float k){ float l=niv(e); vec3 r=vec3(0.); if(w.x>.08){ vec2 a=vec2(p.z,-p.y)/e; vec3 m=textureLod(uParedN,a,l).xyz*2.-1.; gN+=vec3(0.,m.y,m.x)*w.x*k; r+=(textureLod(uPared,a,l).rgb-.5)*w.x; } if(w.z>.08){ vec2 c=vec2(p.x,-p.y)/e+.37; vec3 m=textureLod(uParedN,c,l).xyz*2.-1.; gN+=vec3(m.x,m.y,0.)*w.z*k; r+=(textureLod(uPared,c,l).rgb-.5)*w.z; } return r; }
vec3 paredT(vec3 p,vec3 w,float e,float k){ float l=niv(e); vec3 r=vec3(0.); if(w.x>.08){ vec2 a=vec2(p.y,p.z*.55)/e; vec3 m=textureLod(uParedN,a,l).xyz*2.-1.; gN+=vec3(0.,m.x,-m.y*.5)*w.x*k; r+=(textureLod(uPared,a,l).rgb-.5)*w.x; } if(w.z>.08){ vec2 c=vec2(p.y,p.x*.55)/e+.37; vec3 m=textureLod(uParedN,c,l).xyz*2.-1.; gN+=vec3(-m.y*.5,m.x,0.)*w.z*k; r+=(textureLod(uPared,c,l).rgb-.5)*w.z; } return r; }
vec3 caliza(vec3 p,vec3 n,float dist,out float det,out float hm){
  float y=p.y+26.*vn(p.xz/260.)+7.*vn(p.xz/61.),e=dist; float s1=vn(vec2(y/34.,p.x*.0009+p.z*.0011)),s2=vn(vec2(y/9.5,(p.x+p.z)*.0031)),s3=vn(vec2(y/3.1,(p.x-p.z)*.009));
  vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; gN=vec3(0.); float n1=smoothstep(3800.,1300.,e),n2=smoothstep(1100.,250.,e); vec3 q=p+vec3(vn(p.yz/23.),0.,vn(p.xy/23.))*5.;
  vec3 A1=paredT(vec3(p.x,y,p.z),w,118.,1.5),A2=n1>0.?pared(q*vec3(1.,1.3,1.)+31.,w,53.,.8*n1)*n1:vec3(0.); vec3 A3=n2>.0?(textureLod(uRoca,p.zy/6.,niv(6.)).rgb*w.x+textureLod(uRoca,p.xy/6.,niv(6.)).rgb*w.z+textureLod(uRoca,p.xz/6.,niv(6.)).rgb*w.y-.5)*n2:vec3(0.);
  det=A1.g*1.15+A2.g*.6+A3.g*.6; hm=(s2*1.6+s3*.5)*n1+A3.g*.6; float la=p.x*n.z-p.z*n.x,chor=vn(vec2(la/9.,y/120.))*vn(vec2(la/31.,y/170.));
  vec3 c=mix(vec3(.365,.340,.300),vec3(.500,.440,.350),smoothstep(.3,.75,s1)); c=mix(c,vec3(.265,.260,.250),smoothstep(.45,.8,s2)*.5); c=mix(c,vec3(.50,.36,.215),smoothstep(.60,.86,s1*.5+s3*.5)*.5); c*=1.-.50*smoothstep(.24,.5,chor);
  return max(c*(1.+(A1*1.35+A2*.8+A3*.8))*(1.-.28*smoothstep(.62,.9,s3)*n1),vec3(.015)); }
#ifdef FRAG
float gSol=1.;   // cuánto sol le llega al último punto: en la umbría la bruma brilla menos
vec3 montana(vec3 p,vec3 n,vec3 ro){
  vec2 m=(p.xz-uMapa.xy)/uMapa.z; m=clamp(m,.0006,.9994); float dist=length(p-ro); vec3 c1=texture(uCapas,vec2(m.x,m.y*.5)).rgb,c2=texture(uCapas,vec2(m.x,.5+m.y*.5)).rgb; float sol=texture(uSolT,m).r; sol*=sol; gSol=sol; float ao=c2.r;
  float nub=smoothstep(.50,.68,vn(p.xz/vec2(1900.,1300.)+uTime*.006)*.7+vn(p.xz/510.+uTime*.011)*.3)*smoothstep(500.,1500.,dist); sol*=1.-.62*nub;      // sombras de nube que pasan
  float esc=1.-n.y,det=0.,hm=0.; vec3 roca=vec3(.4); gN=vec3(0.); if(esc>.22) roca=caliza(p,n,dist,det,hm); float n1=smoothstep(4200.,900.,dist),n2=smoothstep(1500.,300.,dist); float g2=vn(p.xz/13.),g3=vn(p.xz/4.1);
  // el color del monte es el de verdad, tomado desde el satélite; las fotos de cerca le ponen el grano
  vec3 o=texture(uOrto,m).rgb; o*=o; float verde=smoothstep(.02,.16,(o.g-o.r)/max(o.g,.01)),osc=smoothstep(.16,.05,lum(o)); o=max(mix(vec3(lum(o)),o,1.75),vec3(.004)); o=o*vec3(1.52,1.34,1.06); o=o/(1.+o*1.05); float lo=lum(o);
  // el satélite da 10 m por píxel; lo que falta lo reparten las fotos: donde la mancha es clara asoma más caliza, donde es oscura más pasto, con borde nítido
  mat2 gi=mat2(.8,.6,-.6,.8); vec3 t0=texture(uRoca,gi*p.xz/173.).rgb-.5,t1=texture(uPared,vec2(p.y*2.2+p.x*.25,(p.x-p.z)*.55)/131.).rgb-.5,t2=texture(uHierba,p.xz/47.).rgb-.5,t3=texture(uRoca,p.xz/17.).rgb-.5;
  float gm=vn(p.xz/47.)*.6+g2*.4,hie=smoothstep(.34,.20,lo); o=mix(o,mix(vec3(.270,.215,.095),vec3(.145,.155,.058),smoothstep(.35,.7,gm+verde*.35)),hie*.35*(1.-osc)); lo=lum(o);
  float gra=t0.g*1.0+t1.g*1.1+t2.g*.9*n1+t3.g*.7*n2,rq=smoothstep(.40,.60,(lo-.17)/.26+gra)*(1.-osc*.8);
  vec3 a=mix(o*vec3(.70,.74,.58),mix(o,vec3(lo)*vec3(1.10,1.,.85),.45)*.90,rq); a*=(1.+gra*mix(.55,.8,rq))*(1.+(g3-.5)*.4*n2);
  float kb=verde*osc; a=mix(a,a*mix(.45,1.35,vn(p.xz/6.3)*.6+vn(p.xz/2.9)*.4),kb*n1);      // el pinar que no se planta
  float ce=smoothstep(.30,.52,esc+(g2-.5)*.10+det*.05); a=mix(a,roca*mix(vec3(1.),o/max(lo,.02),.30)*mix(.85,1.12,smoothstep(.1,.45,lo)),ce);
  // matorral en corros y resaltes de roca: lo que a 10 m por píxel no se ve
  float bajo=smoothstep(950.,350.,p.y),mt=vn(p.xz/31.)*.45+vn(p.xz/9.5)*.35+g3*.20*n1+.10*(1.-n1); mt=smoothstep(.45,.56,mt+verde*.10-.06*smoothstep(.25,.5,lo))*bajo*(1.-ce)*(1.-osc); a=mix(a,mix(a*vec3(.40,.47,.33),vec3(.075,.085,.036),.5),mt*.8);
  float re=vn(vec2((p.y+14.*vn(p.xz/70.))/8.5,(p.x+p.z)/160.)),re2=vn(vec2((p.y+6.*vn(p.xz/23.))/2.9,(p.x-p.z)/70.)); float rs=smoothstep(.07,.20,esc)*(1.-ce)*(1.-mt); a*=1.+rs*((re-.5)*.9+(re2-.5)*.6*n1); hm+=rs*re*2.;
  float vi=vn(p.xz/vec2(23.,9.))*.6+vn(p.xz/vec2(5.,2.3))*.4*n1; float kn=smoothstep(.42,.54,c1.b+(vi-.5)*.45-det*.35*ce)*smoothstep(.66,.42,esc); a=mix(a,vec3(.80,.83,.88)*(1.-.10*vi),kn);
  float roc=ce*(1.-kn); vec3 nb=normalize(n+gN*roc*1.1+vec3(gra,0.,t0.r+t1.b-t2.g*n1)*1.15*(1.-ce)*(1.-kn)+vec3(mt*.35*(g2-.5),0.,(re-.5)*rs*.5)+vec3(vi-.5,0.,g2-.5)*.22*kn); float n0=max(dot(n,uSolD),0.)+.12; sol*=clamp((max(dot(nb,uSolD),0.)+.12)/n0,.18,2.0); float mod_=clamp(1.+det*.9*roc,.35,1.6);
  vec3 l=uSolC*sol*mod_+indirecta(p,n,nb)*mix(1.,ao,.4)*clamp(1.+det*.8*roc,.4,1.4); a=mix(vec3(lum(a)),a,.72)*vec3(.92,.92,.95); return a*l; }      // sin tanta bruma delante, el color del satélite pide menos fuerza
#endif
`;
const LEJOS = `void surf(inout Surface s){ gL=log2(max(sqrt(length(dFdx(vWP))*length(dFdy(vWP))),1e-4)); vec3 n=normalize(vN); vec3 c=montana(vWP,n,uCam); s.emissive=aire(c,uCam,vWP,mix(.68,1.,gSol)); s.albedo=vec3(0.); }`;
// suelo cercano: lo ilumina el motor (con sombras) y en el borde se funde con el monte lejano
const SUELO_G = `
float roquedo(vec3 p,vec3 n){ float rc=length((p.xz-uCast.xz)*vec2(.82,1.)); float r=smoothstep(.80,.62,n.y+(vn(p.xz/3.1)-.5)*.16+(vn(p.xz/.9)-.5)*.07); r=max(r,smoothstep(.70,.84,vn(p.xz/8.7+20.)*.55+vn(p.xz/2.3)*.45+uRocoso*smoothstep(34.,8.,length((p.xz-vec2(1.,-42.))*vec2(1.,.9)))*.12+smoothstep(52.,36.,rc+vn(p.xz/5.)*9.)*.36)); return r; }
// color del prado: lo comparten el suelo y la hierba, y por eso la hierba se funde con el suelo a lo lejos sin que se note dónde acaba
uniform sampler2D uSombra; uniform vec4 uPrado;
vec3 pradoC(vec2 x){ vec2 w=x+vec2(vn(x/9.),vn(x.yx/9.+4.))*2.2; float h=textureLod(uHierba,mat2(.8,.6,-.6,.8)*w/43.,2.).g-.5,g=fbm(w/37.)+h*.5+.34*smoothstep(46.,8.,length(x-vec2(-58.,96.))),m=vn(w/2.3)*.5+vn(x.yx/.83+7.)*.5;
  vec3 c=mix(vec3(.250,.200,.085),vec3(.108,.118,.043),smoothstep(.30,.62,g)); c=mix(c,vec3(.128,.150,.050),smoothstep(.55,.8,vn(w/6.7+3.))*.5); c=mix(c,vec3(.215,.140,.058),smoothstep(.62,.82,vn(w/15.+7.)*.6+m*.4)*.5); return c*mix(.72,1.18,m); }
// sombra de árboles y matas sobre el prado, dibujada una vez con sus siluetas
float sombraP(vec2 x){ return 1.-textureLod(uSombra,(x-uPrado.xy)/uPrado.zw,0.).a; }
const vec3 UMBRIA=vec3(.24,.29,.40);
float comp(vec3 p){ vec3 d=uSolP-p; return dot(d,d)/(${D0}.*${D0}.); }
`;
const SUELO = `void surf(inout Surface s){ gL=log2(max(sqrt(length(dFdx(vWP))*length(dFdy(vWP))),1e-4)); vec3 p=vWP,n=normalize(vN); float dist=length(p-uCam); float lej=smoothstep(.80,.985,max(abs(p.x-10.)/238.,abs(p.z)/128.)); lej=max(lej,smoothstep(-46.,-95.,p.y));
  float cer=smoothstep(60.,12.,dist),med=smoothstep(260.,60.,dist); float r=roquedo(p,n); float det=0.,hm=0.; vec3 roca=vec3(.4); if(r>.002) roca=caliza(p*vec3(1.,1.6,1.),n,min(dist,300.),det,hm)*.95;
  vec3 r1=tri(uRoca,p,n,3.4)-.5,r2=tri(uRoca,p+5.,n,.83)-.5; roca*=1.+r1*1.15*med+r2*.8*cer; roca=mix(roca,roca*vec3(.62,.60,.42),smoothstep(.55,.8,vn(p.xz/1.7+p.y*.6))*.55*smoothstep(.35,.8,n.y));
  if(r>.01){ vec2 e1=vec2(vn(p.xz/6.),vn(p.zx/6.+3.))*5.; float k0=vn(p.xz/1.9+11.),k1=abs(fbm(vec2(p.x*.8+p.z*.6,p.y*1.6+p.z*.3)/4.3+e1*.25)-.5),k2=abs(vn(p.zx/.62+e1*1.7+p.y*.9)-.5); float gri=smoothstep(.035,.0,k1)*.42*smoothstep(.25,.6,k0)+smoothstep(.14,.0,k2)*.26*med; roca=mix(roca,vec3(lum(roca))*vec3(1.03,1.,.94),.45)*(.82+.5*vn(p.xz/2.9+p.y*.5+e1))*(1.-gri); }
  vec3 h1=texture(uHierba,p.xz/11.).rgb-.5,h2=texture(uHierba,p.zx/2.7+.3).rgb-.5; float g1=vn(p.xz/19.),g2=vn(p.xz/5.3),g3=vn(p.xz/1.1);
  vec2 w2=p.xz+vec2(vn(p.xz/9.),vn(p.zx/9.+4.))*2.2; vec3 h0=texture(uHierba,mat2(.8,.6,-.6,.8)*w2/43.).rgb-.5; 
  vec3 h3=texture(uPasto,p.xz/6.3).rgb-.5,h4=texture(uPasto,mat2(.6,-.8,.8,.6)*p.xz/1.7).rgb-.5; vec3 hie=pradoC(p.xz)*mix(.80,1.,smoothstep(10.,90.,dist)); float tie=smoothstep(.70,.84,g1*.45+h1.g*.8+vn(w2/6.1)*.42); hie=mix(hie,vec3(.30,.255,.170),tie*.5);
  hie*=(1.+h0*.6)*(1.+h1*1.2*mix(.6,1.,med))*(1.+h3*1.5*med+h2*.7*cer+h4*1.4*cer);
  if(dist<9.){ float c=smoothstep(9.,2.,dist); vec3 h5=texture(uPasto,mat2(.28,.96,-.96,.28)*p.xz/.42).rgb-.5; hie*=1.+h5*1.7*c; hie=mix(hie,hie*vec3(.62,.52,.42),.6*c); }
  vec3 a=mix(hie,roca,r)*mix(UMBRIA,vec3(1.),sombraP(p.xz)); s.rough=mix(.95,.82,r); vec3 nn=n;
  if(r>.01){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec3 x=texture(uRocaN,p.zy/3.4).xyz*2.-1.,y=texture(uRocaN,p.xz/3.4).xyz*2.-1.,z=texture(uRocaN,p.xy/3.4).xyz*2.-1.; vec3 y2=texture(uRocaN,p.xz/.95+.4).xyz*2.-1.; nn=normalize(n+(vec3(0.,x.y,x.x)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z.x,z.y,0.)*w.z)*2.2*r*med+vec3(y2.x,0.,y2.y)*w.y*1.2*r*cer); }
  vec2 q2=mat2(.8,.6,-.6,.8)*w2/43.; vec3 d0=desnivel(uHierba,q2,.006),d1=desnivel(uHierba,p.xz/11.,.007),d2=desnivel(uHierba,p.zx/2.7+.3,.008); vec2 gg=(d0.xy*mat2(.8,.6,-.6,.8))*2.6+d1.xy*2.4*mix(.4,1.,med)+d2.yx*1.5*cer; nn=normalize(nn-vec3(gg.x,0.,gg.y)*(1.-r));
  vec3 V=normalize(uCam-p); nn=normalize(nn+vec3(V.x,0.,V.z)*.35*(1.-r)*(1.-V.y)); s.normal=nn; float k=comp(p);
  s.albedo=max(a,vec3(.01))*k*(1.-lej); s.ao=mix(.86+.2*g3,1.,r)/k; s.sheen=.25*(1.-r)*(1.-lej); s.emissive=vec3(0.); if(lej>0.) { vec3 c=montana(p,n,uCam); s.emissive=aire(c,uCam,p,mix(.68,1.,gSol))*lej; } else s.emissive=vec3(0.); }`;
const CIELO = `void surf(inout Surface s){ vec3 d=normalize(vOP); vec3 c=cieloEn(d,0.); float mu=dot(d,uSolD); vec3 h=brumaC(d); c=mix(c,h,smoothstep(.10,-.01,d.y)*.8);
  float r=acos(clamp(mu,-1.,1.)); c+=vec3(1.,.72,.42)*(40.*smoothstep(.0062,.0046,r)+1.6*exp(-r*r*260.)+.55*exp(-r*7.)); s.emissive=c; s.albedo=vec3(0.); }`;
// matas de hierba seca que rodean el foco del plano
const HIERBA_V = `
uniform sampler2D uAlt; uniform vec4 uRej; uniform vec4 uFoco; /*x,z, lado x, lado z*/ uniform float uAltoH;
vec4 alt(vec2 p){ vec2 q=(p-uRej.xy)/uRej.z; ivec2 i=ivec2(floor(q)); vec2 f=q-vec2(i); ivec2 M=textureSize(uAlt,0)-2; i=clamp(i,ivec2(0),M); vec4 a=texelFetch(uAlt,i,0),b=texelFetch(uAlt,i+ivec2(1,0),0),c=texelFetch(uAlt,i+ivec2(0,1),0),d=texelFetch(uAlt,i+ivec2(1,1),0); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
`;
// uFoco.z = 0: corro de briznas finas pegado a la cámara (uCerca = lado), para los planos a ras de suelo
const HIERBA_VERT = `out vec4 vH; out vec3 vC3; out float vSo; uniform float uCerca;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
  bool ce=uCerca>0.; vec2 c=ce?uCam.xz:uFoco.xy,L=ce?vec2(uCerca):uFoco.zw; vec2 r=c+(fract(iData.xy-c/L)-.5)*L; vec2 b=(r-c)/L; float fade=smoothstep(.5,.40,max(abs(b.x),abs(b.y))); vec4 h=alt(r); vec3 n=vec3(h.y,h.z,h.w); vec3 g=vec3(r.x,h.x,r.y); float dc=distance(r,uCam.xz);
  float roc=roquedo(g,normalize(n)); float dens=smoothstep(.12,.42,vn(r/2.6)*.6+vn(r/7.)*.55),lejosC=ce?smoothstep(.10,.26,dc):uCerca<0.?smoothstep(2.,4.,dc):smoothstep(1.3,3.2,dc); float viva=step(0.,h.z)*(1.-smoothstep(.25,.6,roc))*fade*mix(.6,1.,dens)*step(uCast.w,length((r-uCast.xz)*vec2(.82,1.)))*lejosC*smoothstep(15.,8.,uCam.y-h.x); float a=iData.z*6.2832,s=mix(.55,1.35,iData.w*iData.w)*viva; float ca=cos(a),sa=sin(a); vec3 q=aPos; q.xz+=vec2(-aNrm.z,aNrm.x)*aUV2.x*aUV2.y*(1.+dc*.16); q.xz=mat2(ca,sa,-sa,ca)*q.xz;
  float t=aUV.y; float H=uAltoH*s*mix(.75,1.25,vn(r/4.7+9.)); float raf=vn(r/9.-vec2(uTime*.9,-uTime*.4)); float v=(sin(uTime*1.9+r.x*.35+r.y*.22)*.35+sin(uTime*3.7+r.x*1.1-r.y*.7+aUV.x*4.)*.18+.15)*(.35+raf)+raf*.55; vec2 vi=vec2(.80,-.35)*v*t*t*.36;
  P=g+vec3(q.x*(.6+.4*s),q.y*H,q.z*(.6+.4*s))+vec3(vi.x,-.35*dot(vi,vi),vi.y)*H; if(viva<.04) P=vec3(g.x,g.y-3.,g.z); N=normalize(vec3(aNrm.x*ca-aNrm.z*sa,.0,aNrm.x*sa+aNrm.z*ca)*.55+vec3(0.,1.,0.)+vec3(vi.x,0.,vi.y)); vH=vec4(t,aUV.x,iData.w,vn(r/3.3)); vC3=pradoC(r); vSo=sombraP(r); uv=aUV2; }`;
const HIERBA_S = `in vec4 vH; in vec3 vC3; in float vSo;
void surf(inout Surface s){ float t=vH.x; vec3 V=normalize(uCam-vWP); float seca=smoothstep(.45,.95,fract(vH.y*7.3+vH.z*3.1)); vec3 a=vC3*mix(1.15,1.9,vH.y); float ras=smoothstep(5.,1.,length(uCam-vWP)); a=mix(a,vec3(.095,.190,.034)*mix(.7,1.4,fract(vH.y*3.7)),.62*ras*smoothstep(.10,.055,vC3.r-vC3.g+.06)); a=mix(a,vec3(.40,.33,.15),seca*mix(.25,.42,ras)); a=mix(a,vec3(.46,.40,.18),smoothstep(.55,1.,t)*(.12+.4*vH.y)); a*=mix(mix(.75,.38,ras),1.15,t);
  float x=vUV.x; a*=1.-.22*smoothstep(.22,.0,abs(x))+.10*sin(x*23.)*step(abs(x),1.); vec3 n=s.normal; if(n.y<0.) n=-n; vec3 T=normalize(cross(n,vec3(V.x,0.,V.z)+1e-4)); s.normal=normalize(n+T*x*.35); float k=comp(vWP);
  a*=mix(UMBRIA,vec3(1.),vSo); s.albedo=a*k; s.rough=.55; s.ao=mix(.25,1.,t)/k; float tr=pow(max(dot(-V,uSolD),0.),3.)*.7+max(-dot(s.normal,uSolD),0.)*.45+.10; s.emissive=a*vec3(.95,1.05,.55)*uSolC*tr*t*vSo; }`;
const PIEDRA = `void surf(inout Surface s){ gL=log2(max(sqrt(length(dFdx(vWP))*length(dFdy(vWP))),1e-4)); vec3 p=vWP,n=normalize(vN); float det,hm; vec3 c=caliza(p*vec3(1.3,2.2,1.3)+vInst.x*90.,n,200.,det,hm)*.95; vec3 o=vOP*vInst.y; vec3 a=tri(uRoca,o+vInst.x*7.,n,2.1)-.5,b=tri(uRoca,o,n,.55)-.5; c*=1.+a*1.4+b*.9; c=mix(c,vec3(.20,.19,.075),smoothstep(.55,.85,vn(o.xz*1.7+vInst.x*30.))*.5*smoothstep(.2,.8,n.y));
  vec3 y=texture(uRocaN,o.xz/1.6).xyz*2.-1.,x=texture(uRocaN,o.zy/1.6).xyz*2.-1.; vec3 w=abs(n); s.normal=normalize(n+vec3(y.x,0.,y.y)*w.y*1.3+vec3(0.,x.y,x.x)*w.x*1.3); float k=comp(p); s.albedo=max(c,vec3(.01))*k; s.rough=.85; s.ao=smoothstep(-.5,.35,vOP.y)*.75/k+.25/k; }`;
// árboles, matorral y césped: cartas que miran a la cámara, con la normal de cada hoja horneada. iData: celda, espejo, azar, tamaño. En el pase de sombra miran al sol
const CARTA_V = (mece, tumba = 0, prado = false) => `out vec4 vL; out float vS; out float vF; ${prado ? 'out vec3 vC3; out vec3 vG;' : ''} void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=(iMat*vec4(0.,0.,0.,1.)).xyz;
#ifdef DEPTH
  vec3 v=uSolD;
#else
  vec3 v=uCam-c;
#endif
  float el=clamp(v.y/length(v),0.,.95); v.y=0.; float dc=length(v); v/=dc; vec3 r=vec3(v.z,0.,-v.x); float w=iData.w; P=r*aPos.x*w+(vec3(0.,1.,0.)*(1.-el*el*${tumba.toFixed(2)})-v*el*${tumba.toFixed(2)})*aPos.y*w+r*(sin(uTime*1.3+iData.z*30.)*.6+sin(uTime*2.9+iData.z*70.+c.x*.3)*.4)*${mece}*aPos.y*aPos.y*w; N=v; float ce=floor(iData.x+.5); vL=vec4(c,ce); vF=dc;
  vec2 m=clamp((c.xz-uMapa.xy)/uMapa.z,.0006,.9994); float s=textureLod(uSolT,m,0.).r; vS=smoothstep(.06,.30,s); ${prado ? 'vS*=sombraP(c.xz); vC3=pradoC(c.xz); vec4 g=alt(c.xz); vG=normalize(g.yzw); P*=smoothstep(2.5,5.,dc);' : ''} uv=vec2(aUV.x,aUV.y); }`;
const CARTA_N = `vec3 florC(vec3 a,float c){ float l=lum(a); if(c<12.5) return a*1.45; if(c<13.5) return a.r>a.g*1.25&&a.r>.12?vec3(a.r*1.3,a.r*1.02,a.b*.5):a*vec3(1.2,1.4,.9); if(c<14.5) return a*1.5; return a.b>a.g*.9?a*vec3(1.6,1.2,2.6):vec3(.75,1.05,.38)*l*1.5; }
vec3 hojaN(vec3 t,vec3 v,float esp){ t=t*2.-1.; t.x*=esp>.5?-1.:1.; vec3 r=vec3(v.z,0.,-v.x); return r*t.x+vec3(0.,t.y,0.)+v*t.z; }`;
// monte: de lejos, los árboles y las matas llevan el mismo revelado que la ladera (ver el final de montana); si no, salen más amarillos y claros que ella
const MONTE_S = `vec3 monteC(vec3 a,float k){ return mix(a,mix(vec3(lum(a)),a,.74)*vec3(.82,.87,.89),k); }
vec3 monteA(vec3 p,vec3 n,float k){ vec3 c=ambiente(n); if(k<=0.) return c; vec3 i=indirecta(p,n,n); return mix(c,mix(vec3(lum(i)),i,.55)*.5,k); }`;
const ARBOL_S = `in vec4 vL; in float vS; in float vF; uniform sampler2D uArboles,uArbolesN; ${CARTA_N} ${MONTE_S} void surf(inout Surface s){ vec2 q=vec2((vL.w+clamp(vInst.y>.5?1.-vUV.x:vUV.x,.004,.996))*.125,vUV.y); vec4 t=texture(uArboles,q); float px=length(fwidth(vUV)*vec2(384.,768.)); s.alpha=t.a*(1.+min(px*.16,1.4)); if(s.alpha<.42) discard;
#ifndef DEPTH
  vec3 a=s2l(t.rgb)*vec3(1.75,1.70,1.05)*mix(.65,1.35,vInst.z); if(vL.w>5.5&&vInst.w>.42){ float h=fract(vInst.z*7.13); a=lum(a)*mix(mix(vec3(1.15,.74,.19),vec3(1.10,.44,.13),smoothstep(.2,.6,h)),vec3(.66,.74,.24),step(.62,h)); } else a=mix(a,vec3(lum(a))*vec3(1.05,1.05,.75),.2); float le=smoothstep(260.,800.,vF); a=monteC(a,le);
  vec3 v=normalize(vN),r=vec3(v.z,0.,-v.x); float x=(vUV.x-.5)*2.2,y=1.-vUV.y; vec3 n=normalize(normalize(r*x+v*.55+vec3(0.,.35,0.))+hojaN(texture(uArbolesN,q).rgb,v,vInst.y)*smoothstep(6.,1.,px)*.9); float so=vS*mix(.35,1.,smoothstep(.0,.30,y)),l=max(dot(n,uSolD)*.85+.15,0.)*so; float tr=pow(max(dot(-v,uSolD),0.),2.)*vS*(.4+.6*x*x); vec3 c=a*(uSolC*(l*1.2+tr*.55)+monteA(vWP,n,le)*mix(.26,.72,smoothstep(0.,.6,y))); s.emissive=aire(c,uCam,vWP,mix(.68,1.,vS)); s.albedo=vec3(0.);
#endif
}`;
// matas: la celda se redondea porque llega interpolada, y con 3,9999 en vez de 4 el píxel saltaría a otra foto. Tono por celda (0–3 hierba, 4–5 erizón, 6–7 boj, 8 abeto, 9 pino, 10 helecho, 11 enebro, 12–15 flores)
const MATA_S = `in vec4 vL; in float vS; in float vF; uniform sampler2D uMatas,uMatasN; ${CARTA_N} ${MONTE_S} void surf(inout Surface s){ float c0=floor(vL.w+.5); vec2 q=vec2((mod(c0,4.)+clamp(vInst.y>.5?1.-vUV.x:vUV.x,.006,.994))*.25,(floor(c0/4.)+clamp(vUV.y,.006,.994))*.25); vec4 t=texture(uMatas,q); float px=length(fwidth(vUV)*384.); s.alpha=t.a*(1.+min(px*.2,1.2)); if(s.alpha<.42) discard;
  float z=fract(vInst.z*5.7); vec3 a=s2l(t.rgb)*mix(1.5,2.5,vInst.z); if(c0<5.5) a=lum(a)*mix(vec3(1.25,1.25,.45),vec3(1.7,1.25,.55),z)*1.5; else if(c0<7.5) a*=mix(vec3(.62,.66,.34),vec3(.36,.48,.25),z); else if(c0<9.5) a*=vec3(.95,.98,.62); else if(c0<10.5) a=mix(a*.8,lum(a)*vec3(2.0,1.05,.34),step(.45,z)); else if(c0<11.5) a*=vec3(.90,1.02,.80); else a=florC(a*.6,c0); float le=smoothstep(260.,800.,vF); a=monteC(a,le);
  vec3 v=normalize(vN),r=vec3(v.z,0.,-v.x); float x=(vUV.x-.5)*2.3,y=1.-vUV.y; vec3 n=normalize(normalize(r*x+v*.45+vec3(0.,.2+y*1.5,0.))+hojaN(texture(uMatasN,q).rgb,v,vInst.y)*smoothstep(6.,1.,px)*.8); float som=smoothstep(.0,.30,y);
  float l=max(dot(n,uSolD)*.85+.15,0.)*mix(.30,1.,som)*vS,tr=pow(max(dot(-v,uSolD),0.),3.)*vS; vec3 c=a*(uSolC*(l*1.15+tr*.5)+monteA(vWP,n,le)*mix(.3,.95,som)); s.emissive=aire(c,uCam,vWP,1.); s.albedo=vec3(0.); }`;
// césped de media distancia: matas de hierba del color del suelo que pisan
const CESPED_S = `in vec4 vL; in float vS; in float vF; in vec3 vC3; in vec3 vG; uniform sampler2D uMatas; void surf(inout Surface s){ vec2 q=vec2((vL.w+clamp(vInst.y>.5?1.-vUV.x:vUV.x,.006,.994))*.25,clamp(vUV.y,.006,.994)*.25); vec4 t=texture(uMatas,q); float px=length(fwidth(vUV)*384.); s.alpha=t.a*(1.+min(px*.12,.8)); if(s.alpha<.4) discard;
  float y=(1.-vUV.y)*1.7,lu=clamp(lum(s2l(t.rgb))/.10,.3,1.8); vec3 a=vC3*mix(.88,1.2,vInst.z)*mix(1.,lu,.6*smoothstep(5.,1.5,px)); float jun=smoothstep(70.,14.,vF); a=mix(a,vec3(.36,.30,.14),smoothstep(.25,.9,y)*.45*fract(vInst.z*9.7)*jun); a=mix(vC3,a,.35+.65*jun); vec3 V=normalize(vN); float som=mix(mix(.95,.70,jun),1.06,smoothstep(0.,.5,y)),tr=pow(max(dot(-V,uSolD),0.),3.);
  vec3 c=a*(uSolC*(max(dot(vG,uSolD),0.)*.9+.12+tr*.5*y)*vS+ambiente(vG)*.85)*som; s.emissive=aire(c,uCam,vWP,1.); s.albedo=vec3(0.); }`;
// hierba y flores fotografiadas: tres cartas cruzadas por mata, repartidas alrededor del foco igual que las briznas
const PASTO_VERT = HIERBA_VERT.replace('vec4 vH;', 'vec4 vH; out vec2 vC; flat out float vFl;').replace('uv=aUV2; }', `float fl=step(.60,vn(r/3.7+21.)*.7+iData.w*.3)*step(.45,fract(iData.w*37.)); float ce_=fl>.5?12.+floor(fract(vn(r/8.+5.)*2.3+iData.z*.35)*3.999):floor(fract(iData.w*13.)*3.999); vFl=ce_; vC=vec2((mod(ce_,4.)+clamp(iData.z>.5?1.-aUV.x:aUV.x,.006,.994))*.25,(floor(ce_/4.)+clamp(1.-aUV.y,.006,.994))*.25); uv=r; }`);
const PASTO_S = `${CARTA_N} in vec4 vH; in vec2 vC; flat in float vFl; in vec3 vC3; in float vSo; uniform sampler2D uMatas; void surf(inout Surface s){ vec4 x=texture(uMatas,vC); float px=length(fwidth(vC)*1536.); s.alpha=x.a*(1.+min(px*.08,.35)); if(s.alpha<.4) discard; float t=vH.x; vec3 V=normalize(uCam-vWP),al=s2l(x.rgb); float lu=mix(1.,clamp(pow(lum(al)/.07,1.3),.12,2.6),.75); vec3 a=vC3*mix(.9,1.5,vH.z)*lu*mix(.7,1.3,t); a=mix(a,vec3(.44,.37,.17)*lu,smoothstep(.2,.8,t)*.5*fract(vH.z*9.7));
  if(vFl>11.5) a=florC(al,vFl);
  vec3 L=normalize(uSolP-vWP),n=normalize(vN); n=n.y<0.?-n:n; float som=smoothstep(0.,.5,t),tr=pow(max(dot(-V,L),0.),3.); s.emissive=a*(uSolC*((max(dot(n,L),0.)*.8+.15)*mix(.4,1.,som)+tr*.6*t)*vSo+ambiente(n)*mix(.35,.9,som)); s.albedo=vec3(0.); }`;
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

// libre: [[x, z, radio], …] en metros; ahí no crece nada ni caen piedras (pies de monumentos)
export async function buildPaisaje(E, { q = 1, libre = [] } = {}) {
  const hi = q >= .6, root = E.group(), [J, PC, ...im] = await Promise.all([relieve(), E.pack(URLS.castillo), ...['sol', 'capas', 'cielo', 'roca', 'rocaN', 'pared', 'hierba', 'sillar', 'sillarN', 'arboles', 'paredN', 'orto', 'pasto', 'matas', 'bosque', 'arbolesN', 'matasN', 'rebote'].map((k) => bitmap(URLS[k]))]);
  const lin = { srgb: false }, [tSol, tCapas, tCielo, tRoca, tRocaN, tPared, tHierba, tSillar, tSillarN] = [E.tex(im[0], { ...lin, wrap: 'clamp' }), E.tex(im[1], { ...lin, wrap: 'clamp', mips: false }), E.tex(im[2], lin), ...im.slice(3, 7).map((b) => E.tex(b, lin)), E.tex(im[7], { srgb: true }), E.tex(im[8], lin)], tArboles = E.tex(im[9], { ...lin, wrap: 'clamp' }), tParedN = E.tex(im[10], lin), tOrto = E.tex(im[11], { ...lin, wrap: 'clamp' }), tPasto = E.tex(im[12], lin), tMatas = E.tex(im[13], { ...lin, wrap: 'clamp' }), tArbolesN = E.tex(im[15], { ...lin, wrap: 'clamp' }), tMatasN = E.tex(im[16], { ...lin, wrap: 'clamp' }), tRebote = E.tex(im[17], { ...lin, wrap: 'clamp', mips: false }), [espesura, broza] = canales(im[14]), arte = [im[9], im[13]]; im.forEach((b) => arte.includes(b) || b.close?.());
  const D = J.sol, C = J.cerca, F = J.lejos, K = J.castillo;
  const solP = [D[0] * D0, D[1] * D0, D[2] * D0], U = { uSolT: tSol, uCapas: tCapas, uCielo: tCielo, uRebote: tRebote, uRoca: tRoca, uPared: tPared, uParedN: tParedN, uOrto: tOrto, uPasto: tPasto, uHierba: tHierba, uSolD: D, uSolC: SOL, uSolP: solP, uMapa: J.mapa, uRocaN: tRocaN, uRocoso: 1, uSombra: E.tex(null, { ...lin, wrap: 'clamp', mips: false }), uPrado: PRADO, uCast: [K[0], K[1], K[2], 27] };
  const mat = (o) => E.mat({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, glsl: COMUN + (o.glsl || '') });

  await E.respira();
  // altura del suelo cercano
  const H = C.H, nx = C.nx, nz = C.nz;
  const height = (x, z) => { const u = clamp((x - C.x0) / C.paso, 0, nx - 1.001), v = clamp((z - C.z0) / C.paso, 0, nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + nx] * (1 - a) + H[k + nx + 1] * a) * b; };

  const despejado = (x, z, m = 0) => !libre.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2] + m) && !(alTramo(x, z, MURO) < 5 + m);
  // altura del monte lejano, sobre la misma rejilla polar que se dibuja; donde no se dibuja cara no hay suelo (NaN), y nada se planta en el aire
  const lejos = (x, z) => { const d = Math.hypot(x, z), R_ = F.r, nr = R_.length; if (d <= R_[0] || d >= R_[nr - 1]) return NaN; let a = 0, b = nr - 1; while (b - a > 1) { const c = (a + b) >> 1; if (R_[c] <= d) a = c; else b = c; } let g = Math.atan2(x, -z) * 180 / Math.PI; if (g < -95) g += 360; const t = g < 95 ? (g + 95) / 190 * F.den : F.den + (g - 95) / 170 * F.resto, i = Math.floor(t), u = t - i, v = (d - R_[a]) / (R_[b] - R_[a]), i0 = i % F.na, i1 = (i + 1) % F.na, cara = a * F.na + i0, h = (j, k) => F.H[j * F.na + k], A = [h(a, i0), h(a, i1), h(b, i0), h(b, i1)]; if (!(F.ve[cara >> 3] & (128 >> (cara & 7))) || Math.max(...A) - Math.min(...A) > 2.4 * Math.max(R_[b] - R_[a], d * .006) + 6) return NaN; return (h(a, i0) * (1 - u) + h(a, i1) * u) * (1 - v) + (h(b, i0) * (1 - u) + h(b, i1) * u) * v; };

  // hay esquinas de la rejilla sin hornear (las que no ve nadie): si la altura no casa con la de alrededor, ahí no se planta
  const firme = (x, z) => { const y = lejos(x, z); return y > -3000 && y < 640 && [[24, 0], [-24, 0], [0, 24], [0, -24]].every(([a, b]) => Math.abs(lejos(x + a, z + b) - y) < 48) ? y : NaN; };

  await E.respira();
  // ---- suelo cercano ----
  { const p = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6); let n = 0; for (let j = 0, i = 0; j < nz; j++) for (let x = 0; x < nx; x++, i++) { p[i * 3] = C.x0 + x * C.paso; p[i * 3 + 1] = H[i]; p[i * 3 + 2] = C.z0 + j * C.paso; }
    for (let j = 0; j < nz - 1 && C.z0 + j * C.paso < 108; j++) for (let x = 0; x < nx - 1; x++) { const a = j * nx + x, b = a + 1, c = a + nx, d = c + 1; if (Math.abs(H[a] - H[d]) < Math.abs(H[b] - H[c])) { ix[n++] = a; ix[n++] = c; ix[n++] = d; ix[n++] = a; ix[n++] = d; ix[n++] = b; } else { ix[n++] = a; ix[n++] = c; ix[n++] = b; ix[n++] = b; ix[n++] = c; ix[n++] = d; } }
    root.add(E.obj({ geo: E.geo({ position: p, index: ix.subarray(0, n) }), mat: mat({ name: 'ana-suelo', glsl: SUELO_G, surf: SUELO }), order: -2 })); }
  await E.respira();
  // ---- montes: rejilla polar, solo las caras que alguna cámara ve ----
  { const na = F.na, nr = F.r.length, id = new Int32Array(na * nr).fill(-1), P = [], I = []; const v = (j, i) => { const k = j * na + i; if (id[k] < 0) { id[k] = P.length / 3; const a = (i < F.den ? -95 + i / F.den * 190 : 95 + (i - F.den) / F.resto * 170) * Math.PI / 180; P.push(Math.sin(a) * F.r[j], F.H[k], -Math.cos(a) * F.r[j]); } return id[k]; };
    for (let j = 0, b = 0; j < nr - 1; j++) for (let i = 0; i < na; i++, b++) if (F.ve[b >> 3] & (128 >> (b & 7))) { const i2 = (i + 1) % na, a = v(j, i), c = v(j, i2), d = v(j + 1, i), e = v(j + 1, i2); I.push(a, c, d, c, e, d); }
    root.add(E.obj({ geo: E.geo({ position: new Float32Array(P), index: new Uint32Array(I) }), mat: mat({ name: 'ana-montes', unlit: true, cast: false, side: 'double', surf: LEJOS }), order: -1, cull: false })); }
  await E.respira();
  // ---- cielo ----
  root.add(E.obj({ geo: E.geo(sphere(1, 48, 32)), mat: mat({ name: 'ana-cielo', unlit: true, side: 'double', cast: false, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
#ifdef CAPTURE
    P=uCam+aPos*2700.;
#else
    P=uCam+aPos*26000.;
#endif
    }`, surf: CIELO }), order: 60, cull: false, bounds: [0, 0, 0, 1e6] }));

  await E.respira();
  // ---- hierba seca ----
  const alt = new Float32Array(nx * nz * 4); for (let j = 0, i = 0; j < nz; j++) for (let x = 0; x < nx; x++, i++) { const l = H[x ? i - 1 : i], r = H[x < nx - 1 ? i + 1 : i], t = H[j ? i - nx : i], b = H[j < nz - 1 ? i + nx : i], a = (l - r) / (2 * C.paso), c = (t - b) / (2 * C.paso), k = 1 / Math.hypot(a, 1, c); alt[i * 4] = H[i]; alt[i * 4 + 1] = a * k; alt[i * 4 + 2] = k; alt[i * 4 + 3] = c * k; if (libre.length && !despejado(C.x0 + x * C.paso, C.z0 + j * C.paso)) alt[i * 4 + 2] = -9; }
  const tAlt = E.tex({ width: nx, height: nz, data: alt, format: 'rgba32f' }, { mips: false, filter: 'nearest', wrap: 'clamp' }), foco = [0, 0, 40, 30]; let R = rng(31);
  await E.respira();
  // una mata de n briznas de m tramos; uv = (azar, altura), uv2 = (lado, medio ancho)
  const mata = (nb, m, rad) => { const p = [], n = [], u = [], l = [], ix = []; for (let b = 0; b < nb; b++) { const a = R() * 6.283, r = Math.sqrt(R()) * rad, x = Math.cos(a) * r, z = Math.sin(a) * r, d = R() * 6.283, le = .15 + R() * .75, h = .45 + R() * .7, w = .0017 + R() * .0023, cx = Math.cos(d), cz = Math.sin(d), t = R(), o = p.length / 3;
    for (let j = 0; j < m; j++) { const k = j / m, f = Math.min(1, (1 - k) * 1.9) * (.7 + .3 * Math.min(1, k * 6)); for (const s of [-1, 1]) { p.push(x + cx * le * k * k * .5, h * k * (1 - .22 * le * k), z + cz * le * k * k * .5); n.push(cx, .3, cz); u.push(t, k); l.push(s, w * f); } if (j) ix.push(o + j * 2 - 2, o + j * 2 - 1, o + j * 2, o + j * 2, o + j * 2 - 1, o + j * 2 + 1); }
    p.push(x + cx * le * .5, h * (1 - .22 * le), z + cz * le * .5); n.push(cx, .3, cz); u.push(t, 1); l.push(0, 0); ix.push(o + m * 2 - 2, o + m * 2 - 1, o + m * 2); } return { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), uv2: new Float32Array(l), index: new Uint16Array(ix) }; };
  const azares = (n) => { const d = new Float32Array(n * 4), m = new Float32Array(n * 16); for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) d[i * 4 + k] = R(); m[i * 16] = m[i * 16 + 5] = m[i * 16 + 10] = m[i * 16 + 15] = 1; } return { instances: m, inst: d, bounds: [0, 0, 0, 1e5], cull: false }; };
  const uH = (h, ce) => ({ uAlt: tAlt, uRej: [C.x0, C.z0, C.paso, 0], uFoco: foco, uAltoH: h, uCerca: ce }), briz = (n, nb, m, rad, ce) => { const M = mat({ name: 'ana-hierba' + (ce ? '-cerca' : ''), side: 'double', cast: false, uniforms: uH(.42, ce), glsl: SUELO_G + HIERBA_V, vert: HIERBA_VERT, surf: HIERBA_S }), o = E.obj({ geo: E.geo(mata(nb, m, rad)), mat: M, order: -4, ...azares(Math.round(n * (hi ? 1 : .2))) }); root.add(o); return [M, o]; };
  const [mHierba, oHierba] = briz(10000, 9, 3, .2, 0), [mCerca, oCerca] = briz(9000, 5, 6, .07, 7);
  await E.respira();
  // ---- hierba y flores fotografiadas ----
  const [mPasto, oPasto] = (() => { const p = [], n = [], u = [], ix = []; for (let c = 0; c < 3; c++) { const a = c * 1.047 + .3, x = Math.cos(a) * .5, z = Math.sin(a) * .5, o = p.length / 3; p.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z); for (let k = 0; k < 4; k++) n.push(-z * 2, .3, x * 2); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const M = mat({ name: 'ana-pasto', unlit: true, side: 'double', cast: false, alphaTest: .4, uniforms: { ...uH(.62, 0), uMatas: tMatas }, glsl: SUELO_G + HIERBA_V, vert: PASTO_VERT, surf: PASTO_S }); const o = E.obj({ geo: E.geo({ position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), index: new Uint16Array(ix) }), mat: M, order: -4, ...azares(Math.round(5600 * (hi ? 1 : .35))) }); root.add(o); return [M, o]; })();

  await E.respira();
  // ---- peñas sueltas ---- (semilla propia: no cambian de sitio con la calidad)
  R = rng(77);
  { const g = piedra(), L = [], D_ = []; const pon = (x, z, s, a = .55) => { if (!despejado(x, z, s) || enPaso(x, z) < 1.6 + s) return; const k = clamp(((x - 1) * -6.2 + (z + 36) * 11.2) / 163.9, 0, 1.15); if (Math.hypot(x - 1 + 6.2 * k, z + 36 - 11.2 * k) < 2.2 + s * 1.6 || Math.hypot(x + 12.5, z + 7) < 4.5 + s || (z > 23 && z < 60 && x > -80 && x < 34 && s > .4)) return;   // ni ante la cresta, ni ante el primer plano, ni tapando el galope
      const m = trs(m4(), [x, height(x, z) - s * .22, z], [(R() - .5) * .7, R() * 6.28, (R() - .5) * .7], [s * (1 + R() * .6), s * (a + R() * .35), s * (.8 + R() * .5)]); L.push(m); D_.push(R(), s, 0, 0); };
    for (let i = 0; i < 130; i++) { const x = -90 + R() * 190, e = -14 + 7 * Math.sin(x / 43 + .6) + 4 * Math.sin(x / 17.3 + 2) - 33 * Math.exp(-(((x - 2) / 15) ** 2)); const s = .25 + R() ** 3 * 1.7, z = e + 2 + R() ** 2 * 16; if (Math.hypot(x - 1, z + 36) < 4.2 + s || Math.hypot(x - 8, z + 28) < 3 + s * 1.5) continue; pon(x, z, s); }
    for (let i = 0; i < 70; i++) { const a = R() * 6.28, r = 33 + R() * 24; pon(K[0] + Math.cos(a) * r * 1.22, K[2] + Math.sin(a) * r, .5 + R() ** 2 * 3.2, .6); }
    for (let i = 0; i < 60; i++) { const x = -180 + R() * 230, z = 6 + R() * 90, s = .18 + R() ** 3 * .9; if (Math.abs(z - zGalope(x)) < 3.5) continue; pon(x, z, s); }
    const M = new Float32Array(L.length * 16); L.forEach((m, i) => M.set(m, i * 16)); root.add(E.obj({ geo: E.geo(g), mat: mat({ name: 'ana-piedras', glsl: SUELO_G, surf: PIEDRA }), instances: M, inst: new Float32Array(D_) })); }

  await E.respira();
  // ---- árboles, matorral y césped ----
  R = rng(5);
  { const carta = (a, b) => E.geo({ position: new Float32Array([-a, 0, 0, a, 0, 0, a, b, 0, -a, b, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) });
    // L: x, y, z, celda, espejo, azar, tamaño. Con trozo > 0 se parte en baldosas, y las que no salen en cuadro no se dibujan
    const planta = (L, geo, m, trozo = 0, alto = 16, order = 0) => { const B = new Map(); for (let o = 0; o < L.length; o += 7) { const k = trozo ? Math.floor(L[o] / trozo) * 1000 + Math.floor(L[o + 2] / trozo) : 0; let b = B.get(k); if (!b) B.set(k, b = []); b.push(o); }
      for (const b of B.values()) { const n = b.length, M = new Float32Array(n * 16), d = new Float32Array(n * 4), a = [1e9, 1e9, 1e9], z = [-1e9, -1e9, -1e9]; b.forEach((o, i) => { const e = i * 16; M[e] = M[e + 5] = M[e + 10] = M[e + 15] = 1; for (let k = 0; k < 3; k++) { M[e + 12 + k] = L[o + k]; a[k] = Math.min(a[k], L[o + k]); z[k] = Math.max(z[k], L[o + k]); } for (let k = 0; k < 4; k++) d[i * 4 + k] = L[o + 3 + k]; }); root.add(E.obj({ geo, mat: m, instances: M, inst: d, order, bounds: [...a.map((v, k) => (v + z[k]) / 2), Math.hypot(...a.map((v, k) => z[k] - v)) / 2 + alto] })); } };
    const ola = (x, z) => Math.sin(x / 210 + Math.sin(z / 130) * 1.7) * Math.sin(z / 170 + 1 + Math.sin(x / 95)), espejo = () => (R() < .5 ? 0 : 1), conifera = () => { const a = R(); return a < .30 ? 0 : a < .52 ? 1 : a < .60 ? 2 : a < .76 ? 3 : a < .90 ? 4 : 5; };
    await E.respira();
    // el bosque de Ordesa: donde lo ve el satélite, cerrado; en repisas y laderas verdes, suelto, con matorral entre medias
    const L = [], T = [], B = BOSQUE, pasa = hi ? 1 : .34, tam = hi ? 1 : 1.35;
    for (let j = 0, k = 0; j < B[4]; j++) { if (!(j & 15)) await E.respira(); for (let i = 0; i < B[3]; i++, k++) { const e = espesura[k] / 252, m = broza[k] / 252; if (!e && !m) continue; const cx = B[0] + i * B[2], cz = B[1] + j * B[2], di = Math.hypot(cx, cz), veces = hi && di < 2600 ? 2 : 1;
      for (let v = 0; v < veces; v++) { if (R() > e * pasa) continue; const x = cx + (R() * 1.3 - .15) * B[2], z = cz + (R() * 1.3 - .15) * B[2], y = firme(x, z); if (y !== y) continue; const haya = R() < .10 + .42 * Math.max(0, ola(x, z)); L.push(x, y - .8, z, haya ? 6 + (R() * 2 | 0) : conifera(), espejo(), R(), (haya ? .78 : 1) * tam * (.5 + R() ** 1.5 * .75)); }
      if (m && hi) for (let v = di < 900 ? 4 : 2; v--;) { if (R() > m) continue; const x = cx + R() * B[2], z = cz + R() * B[2], y = firme(x, z); if (y === y) T.push(x, y - .5, z, [6, 7, 7, 11, 11, 9][R() * 6 | 0], espejo(), R(), 2.2 + R() * 3); } } }
    await E.respira();
    const cerca = [], pon = (x, z, k = 1) => { if (!despejado(x, z, 2) || alTramo(x, z, VISTA) < 26 || enPaso(x, z) < 5 || enFlecha(x, z) < 9 || Math.hypot(height(x + 2, z) - height(x, z), height(x, z + 2) - height(x, z)) > 1.6) return; const haya = R() < .22; cerca.push(x, height(x, z) - .4, z, haya ? 6 + (R() * 2 | 0) : conifera(), espejo(), R(), Math.max(.44, k * (haya ? .55 : .5 + R() * .6))); }; for (const [x, z, r, n, k] of ARBOLES) for (let i = 0; i < n * 1.6; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r * 1.15; pon(x + Math.cos(a) * d, z + Math.sin(a) * d * .7, k); }
    const uA = { uArboles: tArboles, uArbolesN: tArbolesN }, gA = carta(3.9, 15.6), mA = (cast) => mat({ name: 'ana-arboles' + (cast ? '-cerca' : ''), unlit: true, side: 'double', cast, alphaTest: .42, uniforms: uA, vert: CARTA_V('.0004'), surf: ARBOL_S });
    await E.respira();
    planta(L, gA, mA(false), 700, 20); planta(cerca, gA, mA(false), 0, 20, -3);
    await E.respira();
    // el prado: rodales mezclados de boj, enebro, erizón, helecho, pino joven y flores
    const libreP = (x, z, alta) => !(enPaso(x, z) < (alta ? 1.6 : .7) || Math.abs(z - zGalope(x)) < (alta ? 5.5 : 3.5) || Math.hypot(x - PX_, z - PZ_) < (alta ? 13 : 6) || enFlecha(x, z) < (alta ? 6 : 2) || Math.hypot((x - K[0]) / 1.22, z - K[2]) < 31 || (alta && z > 24 && z < 56 && x > -75 && x < 34) || !despejado(x, z, .8));
    const brota = (x, z, c, s) => { if (x < -226 || x > 246 || z < -112 || z > 106 || !libreP(x, z, c > 5.5 && c < 11.5 || s > .7)) return; const h = height(x, z); if (Math.hypot(height(x + 1, z) - h, height(x, z + 1) - h) > .9) return; T.push(x, h - .05 * s, z, c, espejo(), R(), s); }, dado = (v) => v[R() * v.length | 0], g2 = () => (R() + R() + R() - 1.5) * .9;
    for (let i = 0; i < (hi ? 2300 : 700); i++) { if (!(i & 127)) await E.respira(); const x = -228 + R() * 472, z = -110 + R() * 214, a = R(), r = 2.5 + R() ** 2 * 11, n = Math.round((5 + R() * 9) * (r / 5)); for (let k = 0; k < n; k++) { const u = g2(), v = g2(), bx = x + u * r, bz = z + v * r * .8, cen = 1 - Math.min(1, Math.hypot(u, v) * 1.1), q = R();
      if (a < .42) brota(bx, bz, q < .62 ? dado([6, 7]) : q < .82 ? 11 : q < .93 ? 9 : 10, (.7 + R() * .9) * (.7 + cen * 1.1)); else if (a < .60) brota(bx, bz, q < .7 ? 11 : q < .85 ? 8 : 7, (.8 + R() * 1.1) * (.7 + cen)); else if (a < .74) brota(bx, bz, q < .8 ? dado([4, 5]) : 6, .5 + R() * .7); else if (a < .86) brota(bx, bz, q < .8 ? 10 : 6, .6 + R() * .6); else brota(bx, bz, q < .6 ? dado([8, 9]) : 7, 1.2 + R() ** 2 * 2.6); } }
    for (let i = 0; i < (hi ? 700 : 140); i++) { const x = -200 + R() * 400, z = -60 + R() * 160, c = dado([12, 12, 13, 14, 15]), r = 1.5 + R() * 5; for (let k = 6 + R() * 16 | 0; k--;) brota(x + g2() * r, z + g2() * r, c, .28 + R() * .22); }
    await E.respira();
    planta(T, carta(.5, 1), mat({ name: 'ana-matorral', unlit: true, side: 'double', cast: false, alphaTest: .42, uniforms: { uMatas: tMatas, uMatasN: tMatasN }, vert: CARTA_V('.02', .3), surf: MATA_S }), 160, 6, -3);
    await E.respira();
    // césped de media distancia por todo el prado
    const G = [], nG = hi ? 75000 : 14000; for (let i = 0; i < nG; i++) { if (!(i & 8191)) await E.respira(); const x = -226 + R() * 470, z = -114 + R() * 222; if (Math.hypot((x - K[0]) / 1.22, z - K[2]) < 27 || !despejado(x, z)) continue; const y = height(x, z), p = Math.hypot(height(x + 1, z) - y, height(x, z + 1) - y); if (p > .7) continue; G.push(x, y - .03, z, R() * 3.999 | 0, espejo(), R(), (hi ? .7 : 1.2) + R() * .6 + (R() < .13 ? .5 + R() * .8 : 0)); }
    await E.respira();
    planta(G, carta(.62, .72), mat({ name: 'ana-cesped', unlit: true, side: 'double', cast: false, alphaTest: .4, uniforms: { uMatas: tMatas, uAlt: tAlt, uRej: [C.x0, C.z0, C.paso, 0] }, glsl: SUELO_G + HIERBA_V, vert: CARTA_V('.05', .45, true), surf: CESPED_S }), 60, 2, -3);       // lo de cerca se dibuja antes que el suelo y el monte: lo que tapa ya no se calcula
    await E.respira();
    // las sombras del prado: cada silueta, tumbada según el sol
    const S_ = document.createElement('canvas'), w = S_.width = hi ? 2048 : 1024, h = S_.height = Math.round(w * PRADO[3] / PRADO[2]), g = S_.getContext('2d'), e = w / PRADO[2], hz = Math.hypot(D[0], D[2]), sx = -D[0] / hz, sz = -D[2] / hz, larga = hz / D[1]; g.setTransform(1, 0, 0, 1, 0, 0);
    const silueta = (im) => { const c = document.createElement('canvas'); c.width = im.width / 4; c.height = im.height / 4; const q = c.getContext('2d'); q.drawImage(im, 0, 0, c.width, c.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#000'; q.fillRect(0, 0, c.width, c.height); return c; }, sA = silueta(arte[0]), sM = silueta(arte[1]);
    const tumba = (im, u, v, cu, cv, L, a, b, tope) => { for (let o = 0; o < L.length; o += 7) { const x = L[o], z = L[o + 2]; if (Math.abs(x - 10) > 260 || Math.abs(z) > 150) continue; const s = L[o + 6], H = Math.min(b * s * larga, tope), an = a * 2 * s, i = L[o + 3]; g.setTransform(-sz * e, sx * e, -sx * e, -sz * e, (x - PRADO[0]) * e, (z - PRADO[1]) * e); g.drawImage(im, i % u * cu, Math.floor(i / u) * cv, cu, cv, -an / 2, -H, an, H); } };
    await E.respira();
    g.globalAlpha = .9; tumba(sM, 4, 4, sM.width / 4, sM.height / 4, T, .5, 1, 14); tumba(sA, 8, 1, sA.width / 8, sA.height, cerca, 3.9, 15.6, 60); arte.forEach((b) => b.close?.()); U.uSombra.update(S_); }

  await E.respira();
  // ---- castillo y señera ----
  const cast = E.group({ pos: K }); root.add(cast); cast.add(E.obj({ geo: PC.geo.pena, mat: mat({ name: 'ana-pena', glsl: SUELO_G, surf: SUELO }) })); cast.add(E.obj({ geo: PC.geo.castillo, mat: mat({ name: 'ana-castillo', glsl: SUELO_G, uniforms: { uSillar: tSillar, uSillarN: tSillarN }, surf: SILLAR }) }));
  await E.respira();
  root.add(E.obj({ geo: E.geo(arbol({ cartas: hi ? 170 : 80, tronco: false })), mat: mat({ name: 'ana-bojes', side: 'double', glsl: SUELO_G, vert: BOJ_V, surf: BOJ_S }), ...bojes(rng(41), K, height) }));
  { const [mx, my, mz] = PC.extras.mastil, p = [], u = [], ix = [], a = 30, b = 14; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { p.push(i / a * 7.2, -j / b * 4.8, 0); u.push(i / a, j / b); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = j * (a + 1) + i; ix.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2); }
    cast.add(E.obj({ geo: E.geo({ position: new Float32Array(p), uv: new Float32Array(u), index: new Uint16Array(ix) }), mat: mat({ name: 'ana-senera', side: 'double', glsl: SUELO_G, vert: BANDERA_V, surf: BANDERA_S }), pos: [mx, my, mz], rot: [0, -.55, 0], bounds: [3.6, -2.5, 0, 7] })); }

  // ---- luz, revelado y foco de sombra ----
  const kc = (D0 / 100) ** 2, sol = { pos: solP, target: [0, 0, 0], color: SOL.map((c) => c * kc), angle: 24, soft: .25, size: 12, shadow: true, focus: { c: [0, 0, 0], r: 60 }, on: 1 };
  const look = { lights: [sol], points: [], halos: [], fog: { color: [.45, .5, .6], density: 0, falloff: .01, base: 0 }, ambient: [0, 0, 0], envSpec: 1, envDiff: 1, clear: [.4, .45, .55], capture: [4, height(4, -30) + 4, -30], shadowFocus: sol.focus,
    post: { exposure: .74, bloom: .045, streak: 0, vignette: .22, contrast: .68, sat: .94, tint: [.98, .965, 1.13], lift: [.001, .001, .002], grain: .018, sharpen: .15, aoRadius: 1.6, contacto: [.45, .8], rebote: .8, aoSombra: .8, pelicula: 1 } };
  // el sol y su sombra siguen al sujeto del plano; giro lo desplaza en azimut (en la cresta, para el contraluz)
  const D2 = [0, 0, 0], apunta = (x, y, z, r, giro = 0) => { const c = Math.cos(giro), s = Math.sin(giro); D2[0] = D[0] * c - D[2] * s; D2[1] = D[1]; D2[2] = D[0] * s + D[2] * c; sol.focus.c[0] = sol.target[0] = x; sol.focus.c[1] = sol.target[1] = y; sol.focus.c[2] = sol.target[2] = z; sol.focus.r = r; solP[0] = x + D2[0] * D0; solP[1] = y + D2[1] * D0; solP[2] = z + D2[2] * D0; };
  // reparte la hierba de detalle alrededor de un punto; cerca = briznas finas pegadas a la cámara (planos a ras de suelo); null = nada de detalle (desde más de 15 m de alto se encoge hasta desaparecer). lx y lz no deben cambiar dentro de un plano: las matas saltarían
  const siembra = (x, z, lx, lz, h = .42, cerca = true) => { foco[0] = x; foco[1] = z; foco[2] = lx; foco[3] = lz; mHierba.u.uAltoH = h; mCerca.u.uAltoH = h * .8; mPasto.u.uAltoH = h * 1.25; oCerca.visible = !!cerca; oHierba.visible = oPasto.visible = cerca !== null; };

  // ---- sitios ----
  const PX = 1, PZ = -36, spots = { cresta: { pos: [PX, height(PX, PZ), PZ], yaw: -1.8 }, primer: { pos: [-13, height(-13, -9), -9], yaw: -.35 }, entrada: { pos: [ENTRADA[0], height(...ENTRADA), ENTRADA[1]], az: 45 },
    galope(s, out) { const x = 24 - 13 * s, z = zGalope(x), e = 1.3; out.pos[0] = x; out.pos[1] = (height(x - .9, z) + height(x, z) + height(x + .9, z)) / 3; out.pos[2] = z; const dz = zGalope(x - e) - zGalope(x + e); out.yaw = Math.atan2(-2 * e, dz); out.pitch = Math.atan2(height(x - e, z) - height(x + e, z), 2 * e); return out; } };
  // ---- cámaras: cada una reutiliza su objeto ----
  const cam = (o) => ({ pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .5, far: 60000, ...o }), ca = cam(), cc = cam(), cr = cam({ near: .12 }), cg = cam({ near: .3 }), cp = cam({ near: .15 }), g0 = { pos: [0, 0, 0], yaw: 0, pitch: 0 }, ease = (k) => k * k * (3 - 2 * k);
  const mira = (c, az, el, d = 1000) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; c.target[0] = c.pos[0] + Math.sin(a) * Math.cos(e) * d; c.target[1] = c.pos[1] + Math.sin(e) * d; c.target[2] = c.pos[2] - Math.cos(a) * Math.cos(e) * d; };
  // cada plano se mide como lo haría el cámara: a ras de suelo manda el prado; desde lo alto, la nieve y las paredes al sol. Es continuo, para que una grúa no salte
  const revela = (c) => { const h = c.pos[1] - height(c.pos[0], c.pos[2]), k = clamp((h - 3) / 9); E.post.exposure = look.post.exposure = lerp(.86, .60, k * k * (3 - 2 * k)); return c; };
  const cams = {
    aerea(u, k) { const e = k * .8 + ease(k) * .2; ca.pos[0] = lerp(-66, 26, e); ca.pos[2] = lerp(104, -48, e); ca.pos[1] = lerp(16, 58, e) + wobble(u * .5, 1) * .5; mira(ca, lerp(45, 38, e), lerp(-2.5, -6, e)); ca.fov = 36; ca.roll = lerp(.018, -.012, e); apunta(70, 6, 0, 110); siembra(ca.pos[0] + 14, ca.pos[2] - 26, 56, 46, .42, null); return revela(ca); },
    castillo(u, k) { camCastillo(cc, K, k); cc.pos[1] += wobble(u * .5, 2) * .3; apunta(K[0] - 22, K[1] + 4, K[2] + 24, 86); siembra(cc.pos[0] + 16, cc.pos[2] - 26, 60, 44, .4, cc.pos[1] - height(cc.pos[0], cc.pos[2]) > 15 ? null : false); return revela(cc); },
    cresta(u, k) { const p = spots.cresta.pos, a = lerp(29, 35, k) * Math.PI / 180, r = lerp(12.8, 10.9, ease(k)); cr.pos[0] = p[0] - Math.sin(a) * r; cr.pos[2] = p[2] + Math.cos(a) * r; cr.pos[1] = height(cr.pos[0], cr.pos[2]) + .8 + wobble(u * .7, 3) * .015; cr.target[0] = p[0]; cr.target[1] = p[1] + 1.95; cr.target[2] = p[2]; cr.fov = 23.5; cr.focus = r; cr.aperture = .008; cr.roll = wobble(u * .4, 5) * .004; apunta(p[0], p[1] + 1, p[2], 15, 1.4); siembra(lerp(p[0], cr.pos[0], .45), lerp(p[2], cr.pos[2], .45), 26, 26, .36, false); return revela(cr); },
    galope(u, k) { const g = spots.galope(u, g0).pos, cx = lerp(4, -56, k); cg.pos[0] = cx; cg.pos[2] = 21 + 33; cg.pos[1] = height(cx, cg.pos[2]) + 1.75 + wobble(u * 1.3, 4) * .05; cg.target[0] = g[0] - .9; cg.target[1] = g[1] + 1.75 + wobble(u * 1.6, 7) * .05; cg.target[2] = g[2]; cg.fov = 11; cg.focus = Math.hypot(g[0] - cx, g[2] - cg.pos[2]); cg.aperture = .02; apunta(g[0], g[1] + 1, g[2], 14); siembra(g[0], g[2] + 7, 54, 32, .40, false); return revela(cg); },
    primer(u, k) { const p = spots.primer.pos, y = p[1] + 2.65, a = lerp(346, 341, k) * Math.PI / 180, r = lerp(3.9, 3.45, ease(k)); cp.pos[0] = p[0] - Math.sin(a) * r; cp.pos[2] = p[2] + Math.cos(a) * r; cp.pos[1] = y - .16 + wobble(u * .8, 6) * .012; cp.target[0] = p[0] + .05; cp.target[1] = y - .06; cp.target[2] = p[2]; cp.fov = 16.2; cp.focus = r; cp.aperture = .05; apunta(p[0], p[1] + 1.6, p[2], 5); siembra(p[0], p[2] - 6, 30, 30, .4, false); return revela(cp); },
  };
  apunta(0, 0, 0, 60);
  return { root, look, height, cams, spots, sol, siembra, apunta, revela, update() {} };
}
const PX_ = 1, PZ_ = -36, PRADO = [-250, -140, 520, 280], ENTRADA = [-66, 104],      // PRADO: x, z, ancho y fondo de la textura de sombras
  enPaso = (x, z) => { const t = clamp((x - ENTRADA[0] - z + ENTRADA[1]) / 2, -2, 40); return Math.hypot(x - ENTRADA[0] - t, z - ENTRADA[1] + t); }, enFlecha = (x, z) => { const t = clamp(((x + 13) * .343 - (z + 9) * .939), -2, 24); return Math.hypot(x + 13 - .343 * t, z + 9 + .939 * t); },
  BOSQUE = [-3200, -4400, 10, 640, 500];      // cresta · rejilla del arbolado (la de tools/ana_paisaje.py)
const canales = (b) => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, b.width, b.height).data, o = [0, 1].map((k) => { const v = new Uint8Array(b.width * b.height); for (let i = 0; i < v.length; i++) v[i] = d[i * 4 + k]; return v; }); return o; };
// lo que se deja sin plantar: el recinto exterior de Loarre y la vista de su plano (líneas quebradas x, z)
const MURO = [[158, -14], [175, 45], [137, 68], [89, 56], [82, -9]], VISTA = [[70, 107], [158, -14], [108, 104]];
const alTramo = (x, z, L) => { let m = 1e9; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], u = L[i][0] - a, v = L[i][1] - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1); m = Math.min(m, Math.hypot(x - a - u * t, z - b - v * t)); } return m; };
// corros de árboles junto al prado: x, z, radio, cuántos, tamaño
const ARBOLES = [[-56, 14, 5, 5, .7], [-104, 30, 14, 16, .85], [-34, 8, 4, 4, .65], [26, 2, 7, 7, .7], [44, 26, 8, 8, .75], [2, 82, 9, 9, .8], [-44, 62, 4, 4, .6], [52, 66, 9, 9, .8], [66, 20, 7, 7, .75], [22, -20, 5, 4, .6], [-30, -40, 9, 8, .65], [-72, -4, 9, 9, .8], [-40, -3, 6, 6, .75], [40, -14, 7, 7, .7], [54, 6, 8, 7, .8], [-14, 68, 8, 8, .8], [16, 62, 5, 5, .7], [38, 44, 7, 6, .8], [-88, 84, 9, 9, .8], [-70, 66, 6, 4, .75], [-24, 100, 7, 5, .7], [-150, -12, 18, 22, .8], [-92, -8, 12, 12, .8], [-52, -6, 7, 6, .7], [-205, 30, 24, 28, .9], [-130, 60, 16, 14, .85], [98, 44, 13, 9, .85], [226, 34, 18, 26, .95], [212, -40, 18, 22, .9], [84, -24, 8, 7, .7], [44, -52, 9, 8, .6], [60, 92, 18, 12, .9], [22, 74, 8, 6, .7], [-20, 124, 26, 10, .9], [130, 78, 14, 11, .85], [-120, -62, 34, 34, .75], [-60, -70, 22, 18, .7], [60, -84, 34, 30, .75], [130, -70, 26, 22, .8]];
const zGalope = (x) => 21 + 5 * Math.sin(x / 52 + .5);
// canto rodado irregular: esfera deformada con ruido y facetas
function piedra() { const g = sphere(1, 12, 7), P = g.position, R = rng(5), F = Array.from({ length: 11 }, () => { const a = R() * 6.28, y = R() * 2 - 1, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s, .62 + R() * .3]; }); for (let i = 0; i < P.length; i += 3) { let k = 1; for (const f of F) { const d = P[i] * f[0] + P[i + 1] * f[1] + P[i + 2] * f[2]; if (d > f[3]) k = Math.min(k, f[3] / d); } P[i] *= k; P[i + 1] *= k; P[i + 2] *= k; } return smoothNormals(g, 38); }
