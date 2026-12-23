// La Sagrada Familia por fuera, terminada (14 torres), y su barrio. La basílica la hornea tools/sagrada_fuera.py; el Eixample se monta aquí.
// Metros, Y arriba, origen en el crucero: +Z fachada de la Gloria, +X Nacimiento, −X Pasión. Sitios comunes en tiempos.js.
// buildFuera(E, { q, url }) → { root, look, update(u, dt), torres, entera, hueco(k), enciende(k), crac(k), plano(k), puerta(k), luz(k), grua(a), apunta(x, y, z, r) }
//   entera: lo que despega (basílica, andamio, grúas y la roca que arranca). Su piedra la alumbran las luces del motor, así que sirve también dentro del estadio.
import { clamp, lerp, rng, wobble } from '../engine/math.js';
import { sphere } from '../engine/shapes.js';
import { arbol } from '../ana/arbol.js';
import { buildBall } from '../world/ball.js';
import { SITIO } from './tiempos.js';

const URL_ = { pack: new URL('../assets/sagrada-fuera.pack', import.meta.url).href, piedra: new URL('../assets/sagrada-piedra.webp', import.meta.url).href, cielo: new URL('../assets/ana-cielo.webp', import.meta.url).href };
const bitmap = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('falta ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const D0 = 3000, SOL = [3.9, 2.4, 1.18], DS = [-.823, .242, .514];                   // licencia: el sol de la tarde roza la Gloria para que se lea el relieve
const PASO = 133.3, CZ = -3.5, FA = 56.6, AC = 61.6, CH = 14.7;                       // manzana: eje a eje, centro en z, línea de fachada, bordillo y chaflán
const [HX, HY, HZ] = SITIO.hueco, PX = 97, PZ = 6;                                    // hueco del balón y centro del estanque

// ── piedra de la basílica: el tipo va en vCol.r (×12,75), tono en g, canto en b y oclusión en a ──
const PIEDRA = `
uniform sampler2D uPie; uniform float uLuz,uCrac,uPlano;
vec3 tono3(float h){ return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); }
vec3 tri(vec3 p,vec3 w,float k){ return texture(uPie,p.zy*k).rgb*w.x+texture(uPie,p.xz*k).rgb*w.y+texture(uPie,p.xy*k).rgb*w.z; }
float junta(vec2 m,vec2 t,float px,out float h){ float j=floor(m.y/t.y),x=m.x/t.x+.5*mod(j,2.),i=floor(x); h=hash21(vec2(i,j)); vec2 f=vec2(fract(x)*t.x,fract(m.y/t.y)*t.y); f=min(f,t-f); return (1.-smoothstep(.004,.012+px,min(f.x,f.y)))*smoothstep(t.y*.6,t.y*.12,px); }
float quiebro(float x,float k){ float i=floor(x); return mix(hash21(vec2(i,k)),hash21(vec2(i+1.,k)),x-i); }
void surf(inout Surface s){ vec3 p=vOP,n=s.normal,q=p+vInst.xyz*37.; float t=floor(vCol.r*12.75+.5),to=vCol.g,filo=vCol.b,ao=vCol.a,d=length(uCam-vWP),rug=.88; vec3 a,w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; float l=abs(n.x)>abs(n.z)?q.z:q.x; vec2 m=vec2(l,p.y); float px=length(fwidth(m)),h=.5,met=0.; vec3 em=vec3(0.);
  // uPlano: con el estilo JoJo encima la piedra se queda en tres tintas, así que se ahorra el detalle que no se ve
  bool pl=uPlano>.5; float man=.5*noise(q*.21)+(pl?.22:.25*noise(q*.4263+7.1)+.09); vec2 mc=vec2(l*1.1,p.y*.13)+7.; float man2=.5*noise(mc)+(pl?.22:.25*noise(mat2(1.6,1.2,-1.2,1.6)*mc)+.09),cae=smoothstep(.48,.78,man2)*smoothstep(.75,.2,abs(n.y));
  if(t<1.5||t==4.||t==6.||t==12.){ bool v=t==1.; float j=0.;
    if(t==12.){ float g=fbm(q*vec3(1.5,.55,1.5))+.5*fbm(q*vec3(5.,2.2,5.)); a=mix(vec3(.29,.21,.135),vec3(.66,.54,.39),clamp(g*.75+to*.65-.28,0.,1.)); a=mix(a,vec3(.12,.10,.08),smoothstep(.6,.2,ao)*.55); a=mix(a,vec3(.62,.54,.42),smoothstep(.3,1.,n.y)*.35); vec3 e=vec3(noise(q*3.7),noise(q*3.7+11.),noise(q*3.7+23.))+.6*vec3(noise(q*9.1),noise(q*9.1+11.),noise(q*9.1+23.))-.8; n=normalize(n+e*.42*smoothstep(170.,40.,d)); }
    else
    if(v){ j=junta(m,vec2(.92,.44),px,h); a=mix(vec3(.255,.178,.108),vec3(.50,.385,.255),clamp(man*.75+to*.5+.05,0.,1.)); a=mix(a,vec3(.20,.165,.13),cae*.55); a*=.86+.28*h; a=mix(a,vec3(.105,.085,.065),smoothstep(.62,.22,ao)*.62); a=mix(a,vec3(.60,.50,.36),smoothstep(.4,1.,n.y)*.25); }
    else if(t==4.){ a=vec3(.72,.67,.57)*(.9+.2*man); a*=1.-.22*cae; }
    else { j=junta(m,t==6.?vec2(2.6,1.3):vec2(1.7,.86),px,h); a=mix(vec3(.43,.335,.225),vec3(.66,.555,.415),clamp(to*.75+man*.35,0.,1.)); if(t==6.) a=mix(a,vec3(.40,.38,.35),.75); a*=.93+.14*h; a*=1.-.24*cae; a=mix(a,a*vec3(1.05,.93,.78),smoothstep(.4,.7,noise(q*.09))*.7); if(vInst.z>.5) a=mix(a*vec3(.70,.60,.50),vec3(.20,.165,.13),cae*.4*smoothstep(110.,40.,p.y)); }
    a*=1.-(v?.36:.22)*j; a*=1.+.35*filo*filo;
    float kd=smoothstep(140.,20.,d); if(kd>0.){ vec3 e=tri(q,w,.42),g=d<16.&&!pl?tri(q.yzx,w.yzx,1.9):vec3(.5); a*=mix(1.,.45+1.1*e.b,kd); a*=mix(1.,.5+g.b,smoothstep(16.,4.,d)); vec2 b=(e.xy-.5)*kd*.75+(g.xy-.5)*smoothstep(16.,4.,d)*.7; vec3 T=normalize(cross(vec3(0.,1.,.01),n)+vec3(1e-4)),B=cross(n,T); n=normalize(n+T*b.x+B*b.y); }
    if(uCrac>0.&&p.z>49.){ vec2 c=p.xy-vec2(${HX.toFixed(1)},${HY.toFixed(1)}); float r=length(c),an=atan(c.x,c.y)+(quiebro(r*1.7,floor(atan(c.x,c.y)*1.1141+.3))-.5)*.42+(quiebro(r*7.,5.)-.5)*.22/(1.+r),g=abs(fract(an*1.1141+.3)-.5)*r*.9,L=uCrac*(5.+3.*hash11(floor(an*1.1141+.3)+3.)); float k=smoothstep(L,L-.6,r)*step(.11,r); a=mix(a,vec3(.012),k*smoothstep(.03+px,.004,g-.022*(1.-r/L))); } }
  else if(t==2.){ vec2 c=m*vec2(2.2,1.6); h=hash21(floor(c)+floor(vInst.x*9.)); float plo=max(smoothstep(.42,.48,abs(fract(c.x)-.5)),smoothstep(.42,.48,abs(fract(c.y)-.5)))*smoothstep(.5,.15,px); float ve=hash21(floor(vec2(l/3.1,p.y/7.))); vec3 co=tono3(fract((p.x>0.?.36:.97)+.24*ve+.10*h)); co=mix(co,vec3(1.,.8,.45),.25*h); a=mix(vec3(.018,.02,.026),vec3(.02),plo); em=mix(vec3(1.,.55,.2),co,.62)*(1.-plo)*(.12+.75*h*h)*(.5+.7*ve)*uLuz; rug=.16+.1*h; ao=max(ao,.55); }
  else if(t==3.){ vec2 c=(m+vec2(noise(m*9.),noise(m*9.+5.))*.06)*7.; h=hash21(floor(c)+floor(p.z*3.)); float px7=px*7.; vec3 co=tono3(to*.96); co=mix(vec3(lum(co)),co,.92)*vec3(.62,.50,.46); co=mix(co,vec3(.72,.68,.58),step(.84,h)); a=co*(.65+.6*fract(h*7.1)); vec2 f=abs(fract(c)-.5); a=mix(a,vec3(.42,.36,.28),smoothstep(.43,.49,max(f.x,f.y))*smoothstep(1.,.3,px7)); n=normalize(n+(hash33(vec3(floor(c),2.))-.5)*.22*smoothstep(1.4,.3,px7)); rug=.2; }
  else if(t==5.){ vec2 c=m*vec2(5.,3.); h=hash21(floor(c)); a=mix(vec3(.12,.075,.035),vec3(.26,.17,.085),to*.7+h*.3); a=mix(a,vec3(.09,.17,.13),smoothstep(.5,.75,man)*.5); met=.75; rug=.42; n=normalize(n+(hash33(vec3(floor(m*vec2(14.,9.)),1.))-.5)*.3*smoothstep(.1,.02,px)); }
  else if(t==7.){ a=to>.9?vec3(.62,.36,.02):to>.8?vec3(.55,.30,.03):to>.45?vec3(.36,.37,.38):to>.25?vec3(.10,.105,.11):to>.08?vec3(.19,.085,.04):vec3(.45,.03,.015); a*=.75+.4*noise(q*5.); met=to>.45&&to<.8?.7:0.; rug=.5; }
  else if(t==8.){ a=mix(vec3(.018,.045,.018),vec3(.055,.105,.04),noise(q*3.)*.7+n.y*.3); rug=.8; }
  else if(t==9.){ a=vec3(.012); em=vec3(1.,.6,.25)*uLuz*.10; }
  else if(t==10.){ a=vec3(.70,.69,.64); em=vec3(1.,.86,.62)*(.05+to*.35)*uLuz; rug=.12; ao=max(ao,.7); }
  else { float b=noise(vec2(l*1.3,floor(p.z*3.7))*vec2(1.,7.)),g=noise(vec3(p.x*1.6,p.y*40.,p.z*42.)); a=mix(vec3(.24,.155,.085),vec3(.50,.36,.21),to*.6+b*.4)*(.7+.5*g); a=mix(a,vec3(.55,.52,.47),smoothstep(.74,.80,noise(p.xz*vec2(5.1,6.3))+.12*noise(p.xz*31.))*.45); rug=.8; }
  s.albedo=a; s.rough=rug; s.metal=met; s.ao=ao; s.normal=n; s.emissive=em; }`;

// ── el barrio se alumbra solo: sol con sombra cerca (solVis) y, lejos, la sombra que se dan las casas ──
const COMUN = `
uniform sampler2D uCielo; uniform vec3 uSolD,uSolC; uniform vec4 uFoco; uniform float uFuego;
vec3 cieloEn(vec3 d,float lod){ float az=atan(d.x,-d.z)-atan(uSolD.x,-uSolD.z); float g=mod(az-2.0594885+3.1415927,6.2831853)-3.1415927,b=abs(g); g=.5+sign(g)*(b<1.3962634?b*.26857:.375+(b-1.3962634)*.0716197); float el=asin(clamp(d.y,-1.,1.)),v=el<.6981317?1.-(el+.0698132)*.976684:(1.5707963-el)*.286479; vec3 t=textureLod(uCielo,vec2(g,clamp(v,.002,.99)),lod).rgb; return t*t*mix(1.6,3.,smoothstep(.0,.9,dot(d,uSolD)))*vec3(.92,.98,1.06); }
vec3 cielo(vec3 d,float lod){ d.y=abs(d.y); vec3 c=cieloEn(normalize(d+vec3(0.,.03,0.)),lod); float mu=max(dot(d,uSolD),0.); return mix(c,vec3(1.05,.70,.46)+vec3(1.1,.48,.13)*pow(mu,6.),smoothstep(.20,0.,d.y)*.65); }
vec3 ambiente(vec3 n){ return mix(vec3(.34,.25,.18),vec3(.46,.53,.72),n.y*.5+.5)+vec3(.50,.29,.15)*max(dot(n,normalize(vec3(uSolD.x,.25,uSolD.z))),0.); }
#ifdef FRAG
void fin(inout Surface s,vec3 a,vec3 n,float ao,vec3 em,float alto){ float f=smoothstep(.98,.84,distance(vWP,uFoco.xyz)/uFoco.w),v=mix(smoothstep(alto-8.,alto-3.,vWP.y),1.,f); if(f>0.) v*=mix(1.,solVis(vWP,n),f); vec3 so=uSolC*max(dot(n,uSolD),0.)*v,am=ambiente(n)*ao; vec3 q=vWP-vec3(0.,4.,0.); am+=vec3(1.,.42,.12)*uFuego*900.*max(.3+.7*dot(n,-normalize(q)),0.)/(dot(q,q)+900.); s.albedo=vec3(0.); s.normal=n; s.emissive=a*(so+am)+em; gDir=lum(so)/max(lum(so+am),1e-4); }
#endif
`;
// casas: vUV = (ventanas, metros de alto); r tipo (0 calle, 1 azotea, 2 patio, 3 medianera, 4 monte, 5 vidrio), g color de la casa, b planta alta (alto/64 m)
const CASAS = `
float caja(vec2 p,vec2 b,float e){ vec2 d=abs(p)-b; return 1.-smoothstep(-e,e,max(d.x,d.y)); }
void surf(inout Surface s){ vec3 p=vWP,n=s.normal,em=vec3(0.),a; float t=floor(vCol.r*10.+.5),h=vCol.g,H=vCol.b*64.,ao=vCol.a; vec2 m=vUV; float man=fbm(p.xz*.13+p.y*.11);
  vec3 co=h<.18?vec3(.60,.46,.29):h<.34?vec3(.66,.58,.45):h<.48?vec3(.55,.35,.23):h<.62?vec3(.52,.47,.40):h<.76?vec3(.64,.50,.36):h<.88?vec3(.47,.42,.33):vec3(.44,.48,.40); co*=.88+.24*fract(h*37.);
  if(t<.5||(t>1.5&&t<2.5)){ bool pa=t>1.; float y=m.y-4.7,pl=max(floor(y/3.35),-1.),fy=fract(y/3.35)*3.35,fx=(fract(m.x)-.5)*3.1,e=clamp(length(fwidth(m))*1.6,.015,1.2); vec3 V=normalize(uCam-p); float vn=max(dot(V,n),.15); vec2 vt=vec2(dot(V,cross(vec3(0.,1.,0.),n)),V.y)/vn*.26; float r=hash21(vec2(floor(m.x)+h*91.,pl)),le=smoothstep(1.1,.35,e);
    a=co*(.84+.3*man); a*=1.-.16*smoothstep(.5,.8,noise(vec2(m.x*2.6,p.y*.10+h*9.))); a*=mix(.86,1.,smoothstep(0.,9.,m.y));
    if(y>0.&&m.y<H-1.2){ float al=pa?1.05:1.18,an=pa?.85:.56; vec2 c=vec2(fx,fy-1.42); float hu=caja(c,vec2(an,al),e),mo=caja(c-vec2(0.,.05),vec2(an+.17,al+.2),e)-hu; a=mix(a,a*1.24+.02,mo*le); a*=1.-.3*caja(c-vec2(0.,al+.28),vec2(an+.26,.07),e)*le;
      vec2 g=c+vt; float cr=caja(g,vec2(an,al),e); vec3 R=reflect(-V,n); vec3 vi=vec3(.022,.024,.028)+cieloEn(R,4.)*(.05+.5*pow(1.-vn,4.)); float ma=max(smoothstep(.035+e,.02,abs(g.x)),smoothstep(an-.11,an-.07,abs(g.x))); vi=mix(vi,vec3(.36,.31,.24),ma*le*.8); if(r>.62&&r<.86){ vec3 pc=fract(h*13.)>.5?vec3(.10,.155,.105):vec3(.20,.115,.06); vi=pc*(.6+.5*smoothstep(.3,.7,fract(g.y*9.))*le+.2); } else if(r>.86){ float cu=.5+.5*sin(g.x*21.); em=vec3(1.,.56,.23)*(.55+.35*cu)*hu*cr*.75; }
      vec3 ja=a*.55; a=mix(a,mix(ja,vi,cr),hu); em*=smoothstep(-al,al*.3,g.y)*.6+.4; }
    else if(y<=0.){ vec2 c=vec2(fx,m.y-1.75); float hu=caja(c,vec2(1.22,1.72),e); vec2 g=c+vt*1.6; float cr=caja(g,vec2(1.22,1.72),e); vec3 vi=vec3(.03); if(r>.35){ vec2 e2=vec2(g.x*5.5+r*40.,g.y*2.6),ie=floor(e2),fe=fract(e2); float o=hash21(ie),ob=step(.10,fe.x)*step(fe.x,.9)*step(fe.y,.35+.6*o)*step(.3,o)*le; vec3 li=mix(vec3(1.,.70,.40),vec3(.86,.93,1.),step(.82,r)); vec3 pr=mix(vec3(.55),clamp(abs(fract(o*7.+vec3(0.,.67,.33))*6.-3.)-1.,0.,1.),.45); em=li*mix(vec3(.8),pr*.45,ob)*(.45+.5*smoothstep(-1.7,1.5,g.y))*(1.-.6*step(fe.y,.07)*le)*hu*cr*(pa?.1:.85); } a=mix(a*.86,mix(a*.4,vi,cr),hu); float to=caja(vec2(fx,m.y-3.62),vec2(1.35,.34),e); vec3 ro=fract(r*17.)<.3?vec3(.40,.05,.035):fract(r*17.)<.6?vec3(.05,.16,.10):vec3(.50,.43,.32); a=mix(a,ro,to*step(.25,r)); a*=1.-.35*smoothstep(4.35,4.5,m.y); }
    else { float k=smoothstep(H-1.2,H-1.05,m.y); a*=1.12; a*=1.-.35*smoothstep(.16,0.,abs(m.y-H+1.1)); } }
  else if(t<1.5){ vec2 g=p.xz/.28; float b=max(smoothstep(.42,.48,abs(fract(g.x)-.5)),smoothstep(.42,.48,abs(fract(g.y)-.5)))*smoothstep(.12,.03,length(fwidth(p.xz))); a=mix(vec3(.40,.205,.12),vec3(.52,.36,.24),man*.8+h*.4-.2); a=mix(a,vec3(.44,.40,.35),step(.72,h)); a*=1.-.25*b; a*=.8+.35*noise(p.xz*.7); }
  else if(t<3.5) a=mix(co,vec3(.50,.40,.31),.6)*(.75+.4*man)*(1.-.2*smoothstep(.45,.75,noise(vec2((p.x+p.z)*.6,p.y*.07))));
  else if(t<4.5) a=mix(vec3(.055,.075,.035),vec3(.17,.14,.085),fbm(p.xz*.004+p.y*.01))*(.7+.6*noise(p.xz*.03));
  else { vec2 g=vec2(m.x*2.,m.y*.5); float b=hash21(floor(g)); a=vec3(.05,.06,.08)+.05*b; em=cieloEn(reflect(normalize(p-uCam),n),4.)*.35+vec3(1.,.5,.4)*step(.9,b)*.3; }
  fin(s,a,n,ao,em,t>3.5?0.:t==1.?21.:max(H,18.)); }`;
// suelo: calzada, acera de panot, paso de cebra, plazas y recinto; todo sale de la posición
const SUELO = `
uniform float uCrater;
float est(vec2 p){ vec2 q=p-vec2(${PX}.,${PZ}.); float a=atan(q.y,q.x); return length(q/vec2(1.25,1.))-(13.6+1.5*sin(a*2.+.6)+1.1*sin(a*3.-1.)); }
float arranque(vec2 p){ vec2 q=(p-vec2(0.,-2.))/vec2(47.,54.); q*=q; return sqrt(sqrt(dot(q,q)))-1.+(noise(p*.16)-.5)*.10+(noise(p*.6)-.5)*.035; }
void surf(inout Surface s){ vec3 p=vWP,n=s.normal; float t=floor(vCol.r*10.+.5),px=length(fwidth(p.xz)),ao=vCol.a; if((t<.5||t>4.5)&&p.x>70.&&p.x<125.&&est(p.xz)<0.) discard; if(uCrater>.001&&arranque(p.xz)<0.&&n.y>.5) discard;
  vec2 c=floor(vec2(p.x,p.z+${(-CZ).toFixed(1)})/${PASO}+.5),q=vec2(p.x,p.z+${(-CZ).toFixed(1)})-c*${PASO},b=abs(q); float man=fbm(p.xz*.23),gr=noise(p.xz*19.); vec3 a;
  if(t<.5){ a=vec3(.062,.060,.060)*(.75+.5*man)*(.85+.3*gr); float w=.05+px; vec2 e=66.65-b; float u=min(e.x,e.y),lo=e.x<e.y?b.y:b.x; float bl=0.; bl=max(bl,smoothstep(.07+w,.07,abs(u-1.7))*step(.45,fract(lo/5.))*step(lo,44.)); float ze=step(abs(lo-49.),2.)*smoothstep(.27+w,.27,abs(fract(u/1.05)*1.05-.52)); bl=max(bl,ze*step(u,4.9)); bl=max(bl,smoothstep(.2+w,.2,abs(lo-45.6))*step(u,4.8)); a=mix(a,vec3(.52,.50,.46)*(.7+.4*man),bl*.85); a*=1.-.3*smoothstep(.55,.75,noise(p.xz*.5))*smoothstep(2.,3.4,u); }
  else if(t<1.5){ vec2 g=p.xz/.2,f=fract(g)-.5; float r=length(f),an=atan(f.y,f.x),k=smoothstep(.13,.03,px),fl=smoothstep(.05,.0,abs(r-(.26+.09*cos(an*4.))))+smoothstep(.04,0.,abs(r-.09)); float jo=smoothstep(.44,.49,max(abs(f.x),abs(f.y))); a=vec3(.255,.245,.23)*(.82+.32*man); a*=1.-k*(.32*clamp(fl,0.,1.)+.4*jo); a*=.93+.14*hash21(floor(g)); a*=1.-.16*step(${(AC - .3).toFixed(1)},max(b.x,b.y)); a*=1.-.25*smoothstep(.62,.7,noise(p.xz*2.7)); }
  else if(t<2.5){ vec2 g=vec2(p.x/1.2+.5*mod(floor(p.z/.8),2.),p.z/.8),f=abs(fract(g)-.5); a=vec3(.40,.345,.27)*(.75+.4*man)*(.9+.2*hash21(floor(g))); a*=1.-.35*smoothstep(.46,.495,max(f.x,f.y))*smoothstep(.4,.1,px); a=mix(a,vec3(.33,.27,.19)*(.7+.5*gr),smoothstep(.5,.68,noise(p.xz*.12+3.))*step(30.,p.z)); a*=1.-.3*smoothstep(.6,.75,noise(p.xz*.9)); }
  else { float ca=min(abs(abs(q.x*.7+q.y*.7)-14.),abs(abs(q.x*.7-q.y*.7)-14.)); float bo=max(b.x,b.y),es=t>4.5?est(p.xz):99.; float se=smoothstep(2.3,2.7,ca+man)*smoothstep(50.6,50.,bo)*smoothstep(3.6,4.1,es)*smoothstep(82.6,82.,b.x+b.y); vec3 ar=vec3(.42,.32,.215)*(.8+.35*man)*(.88+.24*gr),ce=mix(vec3(.055,.085,.022),vec3(.13,.135,.045),fbm(p.xz*.6))*(.55+.9*noise(p.xz*vec2(23.,31.))); a=mix(ar,ce,se); a=mix(a,vec3(.40,.35,.28),smoothstep(1.1,1.,es)*.9); }
  fin(s,a,n,ao,vec3(0.),20.); }`;
// el agua deja ver una copia boca abajo de lo que hay en su orilla y el cielo del revés; cuanto más rasante, más espejo
const AGUA = `uniform float uEsp; void surf(inout Surface s){ vec2 p=vWP.xz; vec3 V=normalize(uCam-vWP); float d=length(uCam-vWP),k=smoothstep(120.,6.,d); vec2 w=vec2(uTime*.31,uTime*.17),g=(vec2(noise(p*.9+w),noise(p*.9-w+9.))-.5)*.05+(vec2(noise(p*3.1+w*2.),noise(p*3.1-w*2.+5.))-.5)*.09*k+(vec2(noise(p*9.+w*4.),noise(p*9.-w*4.+3.))-.5)*.05*k*k; vec3 n=normalize(vec3(g.x,1.,g.y)); float F=.05+.95*pow(1.-max(dot(n,V),.02),3.2); vec3 R=reflect(-V,n); R.y=abs(R.y); float t=clamp(.10+length(g)*5.*F,0.,.55); t=mix(1.,t,uEsp); vec3 f=mix(vec3(.030,.050,.036),vec3(.065,.085,.055),noise(p*.35)); float al=clamp(1.-F*(1.-t),.05,1.); s.albedo=vec3(0.); s.emissive=(f*(1.-F)+cielo(R,3.)*F*t)/al; s.alpha=al; }`;
const ESPEJO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float h=aPos.y; P.z+=(sin(h*.9+uTime*1.6)*.6+sin(h*2.3-uTime*2.1+aPos.x*.2)*.4)*(.05+h*.0022); P.x+=sin(h*1.7+uTime*1.9)*(.03+h*.001); }`;
const ESPEJO_S = `void surf(inout Surface s){ vec3 n=normalize(vN); n.y=-n.y; if(!gl_FrontFacing) n=n; float t=floor(vCol.r*12.75+.5),m=fbm(vOP*.4); vec3 a=t==2.||t==9.?vec3(.05,.055,.07):t==8.?vec3(.03,.06,.03):t==3.?vec3(.5,.2,.08):mix(vec3(.22,.16,.105),vec3(.50,.40,.28),m*.6+vCol.g*.4); s.albedo=vec3(0.); s.normal=n; s.emissive=a*(uSolC*max(dot(n,uSolD),0.)*.7*smoothstep(.2,.8,vCol.a)+ambiente(n)*vCol.a); }`;
const VERJA = `void surf(inout Surface s){ float r=vCol.r; vec3 n=s.normal; if(!gl_FrontFacing) n=-n; if(r>.5){ float px=fwidth(vUV.x),b=max(smoothstep(.011+px,.011,abs(fract(vUV.x/.11)-.5)*.11),max(step(.93,vUV.y),step(vUV.y,.06))); if(ign(gl_FragCoord.xy+uFrame*5.6)>mix(b,.28,smoothstep(.03,.09,px))) discard; fin(s,vec3(.022,.024,.026),n,.8,vec3(0.),20.); } else fin(s,vec3(.46,.38,.28),n,vCol.a,vec3(0.),20.); }`;
const COPA_V = `out vec4 vH; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P=aPos; P.x+=sin(uTime*1.1+aPos.y*3.+iData.z*20.)*.006*aPos.y; vH=vec4(iData.x,iData.y,aCol.g,aCol.r); }`;
const COPA_S = `in vec4 vH; void surf(inout Surface s){ vec3 n=normalize(vN),a; float ao=1.; if(vH.w>.5){ a=mix(vec3(.17,.145,.10),vec3(.33,.31,.24),smoothstep(.45,.55,noise(vWP*vec3(6.,3.5,6.)))); a*=.8+.4*noise(vWP*vec3(30.,12.,30.)); ao=.6; } else { vec2 q=vUV*8.; q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=fract(q)-.5; float r=hash21(i+vH.x*31.); vec2 o=(hash22(i+vH.x*17.)-.5)*.3; f-=o; float g=(r-.5)*5.,an=atan(f.x,f.y)+g,px=length(fwidth(q)),rh=.50*(.62+.38*abs(cos(an*2.5)))*(.62+.38*cos(an*.5))*(.75+.35*r); rh=mix(rh,.42,smoothstep(.25,.8,px)); if(length(f)>rh||length(vUV-.5)>.5) discard; a=mix(vec3(.045,.075,.018),vec3(.17,.185,.045),r*.6+vH.x*.45); a=mix(a,vec3(.34,.21,.04),step(.62,vH.y)*r*.6); ao=mix(.2,1.,vH.z); a*=1.-.3*smoothstep(.03,0.,abs(sin(an*2.5))*length(f))*smoothstep(.2,.05,px); }
#ifdef DEPTH
  s.albedo=a;
#else
  fin(s,a,n,ao,a*uSolC*pow(max(dot(normalize(vWP-uCam),uSolD),0.),3.)*.35*vH.z*(1.-vH.w),14.);
#endif
}`;
const CIELO_S = `void surf(inout Surface s){ vec3 d=normalize(vOP); vec3 c=cielo(d,0.); float r=acos(clamp(dot(vec3(d.x,abs(d.y),d.z),uSolD),-1.,1.)); c+=vec3(1.,.66,.34)*(40.*smoothstep(.0062,.0046,r)+1.5*exp(-r*r*260.)+.45*exp(-r*7.)); s.emissive=c; s.albedo=vec3(0.); }`;
// llamas de cohete bajo las torres: carteles verticales que miran a la cámara; el humo sale rodando por el suelo
const FUEGO_V = `out vec3 vF; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=iMat[3].xyz; vec3 o=(uModel*vec4(c,1.)).xyz,f=uCam-o; f.y=0.; f=normalize(f+vec3(1e-4)); vec3 r=vec3(f.z,0.,-f.x); float L=iData.x*uK*(.92+.08*sin(uTime*47.+iData.y*40.)),W=iData.x*.23*(.35+.65*uK); P=r*aPos.x*W*(1.+(1.-aPos.y)*.8)+vec3(0.,(aPos.y-1.)*L,0.); vF=vec3(aPos.x,1.-aPos.y,iData.y); }`;
const FUEGO_S = `in vec3 vF; void surf(inout Surface s){ if(uK<.01) discard; float y=vF.y,x=vF.x; vec2 q=vec2(x*1.7,y*3.4-uTime*7.)+vF.z*50.; float t=fbm(q)*.6+fbm(q*2.3-uTime)*.4,an=mix(.42,.95,smoothstep(0.,.5,y))*(1.-.75*y*y); float d=1.-smoothstep(an*.05,an,abs(x)+(t-.5)*.7*(.2+y)); d*=smoothstep(1.,.45,y+(t-.5)*.7); float nu=smoothstep(.34,.0,abs(x))*exp(-y*3.6),mach=.6+.4*cos(y*42.); s.albedo=vec3(0.); s.emissive=(vec3(1.,.20,.022)*d*1.15+vec3(1.,.50,.12)*d*d*d*1.5+vec3(.8,.88,1.)*nu*mach*4.5)*uK*smoothstep(0.,.03,y); s.alpha=1.; }`;
const HUMO_V = `out vec4 vF; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float x=fract(uTime*(.16+.10*iData.y)+iData.x),a=iData.z*6.2832,R=mix(20.,150.,1.-pow(1.-x,2.2)),r=mix(9.,46.,sqrt(x)); vec3 c=vec3(sin(a)*R,r*.42+x*x*26.*iData.w,cos(a)*R); vec3 f=normalize(uCam-c),e=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,e); P=c+(e*aPos.x+u*(aPos.y-.5)*2.)*r; vF=vec4(aPos.x,(aPos.y-.5)*2.,x,iData.x); }`;
const HUMO_S = `in vec4 vF; void surf(inout Surface s){ float r=length(vF.xy); if(r>1.||uK<.01) discard; float t=fbm(vec3(vF.xy*2.2,vF.w*40.+uTime*.35)); float a=smoothstep(1.,.35,r+(t-.45)*1.1)*smoothstep(0.,.08,vF.z)*smoothstep(1.,.45,vF.z)*uK*.95*soft(6.); if(a<.004) discard; vec3 n=normalize(vec3(vF.x,vF.y+.3,.6)); vec3 c=vec3(.50,.43,.36)*(.55+.8*t)*(.55+.5*n.y)+uSolC*.09*max(-vF.x,0.); c+=vec3(1.,.38,.09)*uK*2.4*exp(-vF.z*5.)*(1.-vF.y)*t; s.albedo=vec3(0.); s.emissive=c; s.alpha=a; }`;

// ── mallas del barrio: caras sueltas con normal hacia fuera ──
function taller() {
  const P = [], N = [], U = [], C = [], I = [];
  const cara = (a, b, c, d, tipo, tono, uv, ao, H = 0) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, o = P.length / 3;
    [a, b, c, d].forEach((p, i) => { P.push(p[0], p[1], p[2]); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0); C.push(tipo * 25.5, tono * 255, H / 64 * 255, (ao ? ao[i] : 1) * 255); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // pared entre dos puntos de planta; su cara buena queda a la derecha de a→b vista desde arriba (+z si va hacia +x)
  const pared = (a, b, y0, y1, tipo, tono, nv, H = y1) => cara([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], tipo, tono, [[0, y0], [nv, y0], [nv, y1], [0, y1]], [.5, .5, 1, 1], H);
  const techo = (a, b, c, d, y, tipo, tono) => cara([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], tipo, tono);
  return { cara, pared, techo, geo: () => ({ position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), color: new Uint8Array(C.map((v) => clamp(Math.round(v), 0, 255))), index: new Uint32Array(I) }) };
}
const octo = (r, ch, cx, cz) => [[-r + ch, r], [r - ch, r], [r, r - ch], [r, -r + ch], [r - ch, -r], [-r + ch, -r], [-r, -r + ch], [-r, r - ch]].map(([x, z]) => [cx + x, cz + z]);      // en el sentido de pared()
// tronco redondo con tres ramas maestras, en lugar de las dos cartas de arbol()
function tronco(g) { const P = [...g.position], N = [...g.normal], U = [...g.uv], C = [...g.color], I = [...g.index], S = 7, tubo = (K) => { const o = P.length / 3; K.forEach(([x, y, z, r]) => { for (let i = 0; i <= S; i++) { const a = i / S * 6.28319; P.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); N.push(Math.cos(a), .1, Math.sin(a)); U.push(i / S, y); C.push(255, 160, 0, 255); } }); for (let j = 0; j < K.length - 1; j++) for (let i = 0; i < S; i++) { const a = o + j * (S + 1) + i, b = a + S + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } };
  tubo([[0, -.01, 0, .021], [.002, .03, 0, .0155], [-.003, .18, .002, .0135], [.004, .34, 0, .012]]); for (let k = 0; k < 3; k++) { const a = k * 2.1 + .4, c = Math.cos(a), s = Math.sin(a); tubo([[.002, .31, 0, .010], [c * .05, .42, s * .05, .0075], [c * .10, .58, s * .10, .004]]); } return { position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), color: new Uint8Array(C), index: new Uint16Array(I) }; }
const especial = (i, j) => j === 0 && Math.abs(i) <= 1;
const pausa = () => new Promise((r) => setTimeout(r));      // deja respirar al partido, que sigue en pantalla mientras se monta esto
async function barrio(hi) {
  const T = taller(), G = taller(), B = [], R = rng(41), M = lerp;
  for (let j = -13; j <= 13; j++) for (let i = -13; i <= 13; i++) {
    if (i === -13 && j % 2) await pausa();
    const cx = i * PASO, cz = CZ + j * PASO, r = Math.max(Math.abs(i), Math.abs(j)), cerca = r <= 3; if (r > 3 && Math.hypot(i, j) > 13.4) continue;
    if (r <= 6) { const o = octo(AC, CH + 1.4, cx, cz), t = especial(i, j) ? (i === 0 ? 2 : i > 0 ? 5 : 3) : 1; const e = octo(FA, CH, cx, cz); for (let k = 0; k < 8; k++) { const a = o[k], b = o[(k + 1) % 8], c = e[(k + 1) % 8], d = e[k]; G.techo(a, b, c, d, 0, 1, .5); G.pared(a, b, -.15, 0, 1, .5, 1); } if (t !== 1) { G.techo(e[0], e[1], e[2], e[7], 0, t, .5); G.techo(e[7], e[2], e[3], e[6], 0, t, .5); G.techo(e[6], e[3], e[4], e[5], 0, t, .5); } }
    if (especial(i, j)) continue;
    const o = octo(FA, CH, cx, cz), dn = octo(FA - 25, 4, cx, cz);
    for (let k = 0; k < 8; k++) { const a = o[k], b = o[(k + 1) % 8], c = dn[(k + 1) % 8], d = dn[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = cerca ? Math.max(1, Math.round(L / (13 + R() * 5))) : L > 30 ? 2 : 1, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, vis = -(nx * (a[0] + b[0]) / 2 + nz * (a[1] + b[1]) / 2) < 0;
      for (let s = 0; s < n; s++) { const at = (p, q, f) => [M(p[0], q[0], f), M(p[1], q[1], f)], p0 = at(a, b, s / n), p1 = at(a, b, (s + 1) / n), q1 = at(d, c, (s + 1) / n), q0 = at(d, c, s / n), pl = 5 + Math.floor(R() * 2.4), H = 4.7 + pl * 3.35 + 1.3, w = L / n, nv = Math.max(2, Math.round(w / 3.1)), tono = R(); T.pared(p0, p1, 0, H, 0, tono, nv); T.techo(p0, p1, q1, q0, H - (cerca ? .9 : 0), 1, R());
        T.pared(q1, q0, 0, H - 1, 2, R(), nv, H);
        if (!cerca) continue; T.pared(p1, q1, 0, H, 3, tono, 1); T.pared(q0, p0, 0, H, 3, tono, 1); { const e0 = [p0[0] + nx * .5, p0[1] + nz * .5], e1 = [p1[0] + nx * .5, p1[1] + nz * .5]; T.cara([p0[0], H, p0[1]], [p1[0], H, p1[1]], [e1[0], H, e1[1]], [e0[0], H, e0[1]], 3, tono); T.pared(e0, e1, H - .9, H, 3, tono, 1); }
        { const u0 = .25 + R() * .3, u1 = u0 + .22 + R() * .2, v0 = .35 + R() * .1, v1 = v0 + .3, g = (u, v) => at(at(p0, p1, u), at(q0, q1, u), v), k4 = [g(u0, v0), g(u1, v0), g(u1, v1), g(u0, v1)], h1 = H + 1.6 + R() * 1.4; for (let z = 0; z < 4; z++) T.pared(k4[z], k4[(z + 1) % 4], H - 1, h1, 3, R(), 1); T.techo(...k4, h1, 1, R()); }
        // balcones de verdad en lo que se ve de cerca
        const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2; if (r <= 2 && vis && Math.hypot(mx, mz) < (hi ? 150 : 100)) for (let f = 0; f < pl; f++) for (let v = 0; v < nv; v++) { const h = (v + .5) / nv, [x, z] = at(p0, p1, h), kk = f === 0 ? 1.25 : 1; B.push((p1[0] - p0[0]) / w * kk, 0, (p1[1] - p0[1]) / w * kk, 0, 0, 1, 0, 0, nx * -1, 0, nz * -1, 0, x, 4.7 + f * 3.35, z, 1); } }
    }
    if (cerca) { const g = octo(FA - 25, 4, cx, cz), h = 5 + R() * 1.5; T.techo(g[7], g[2], g[3], g[6], h, 1, R()); T.techo(g[0], g[1], g[2], g[7], h, 1, R()); T.techo(g[6], g[3], g[4], g[5], h, 1, R()); }
  }
  // ---- horizonte: el Tibidabo detrás, dos torres junto al mar y la torre Glòries ----
  const torre = (x, z, w, h, tipo, red) => { const m = red ? 20 : 4, pf = red ? [[1, 0], [1.06, .35], [.98, .6], [.78, .82], [.45, .95], [.05, 1]] : [[1, 0], [1, 1]]; for (let q = 0; q < pf.length - 1; q++) for (let k = 0; k < m; k++) { const a = (k + .5) / m * 6.2832, b = (k + 1.5) / m * 6.2832, g = (t, [r, y]) => [x + Math.sin(t) * w * r, y * h, z + Math.cos(t) * w * r]; T.cara(g(a, pf[q]), g(b, pf[q]), g(b, pf[q + 1]), g(a, pf[q + 1]), tipo, .5, [[k * 1.5, pf[q][1] * h], [k * 1.5 + 1.5, pf[q][1] * h], [k * 1.5 + 1.5, pf[q + 1][1] * h], [k * 1.5, pf[q + 1][1] * h]]); } if (!red) T.techo([x - w * .7, z + w * .7], [x + w * .7, z + w * .7], [x + w * .7, z - w * .7], [x - w * .7, z - w * .7], h, 1, .8); };
  torre(870, 898, 19, 144, 5, true); torre(-30, 2640, 22, 154, 5); torre(95, 2700, 22, 154, 0);
  const cresta = (x) => { const g = (c, a, s) => a * Math.exp(-(((x - c) / s) ** 2)); return 120 + g(-1800, 330, 1500) + g(-3900, 210, 1500) + g(900, 190, 1500) + g(3600, 150, 1700) + wobble(x * .0021, 4) * 34 + wobble(x * .009, 6) * 10; };
  for (let k = 0; k < 90; k++) { const x0 = -8000 + k * 178, x1 = x0 + 178, f = [[-2300, .0], [-3100, .22], [-3900, .62], [-4700, 1]]; for (let q = 0; q < 3; q++) { const y = (x, i) => cresta(x + i * 190) * f[i][1] * (i < 3 ? .8 + .3 * wobble(x * .006 + i * 5, 8) : 1); T.cara([x0, y(x0, q), f[q][0]], [x1, y(x1, q), f[q][0]], [x1, y(x1, q + 1), f[q + 1][0]], [x0, y(x0, q + 1), f[q + 1][0]], 4, .5); } }
  { const y = cresta(-1800 + 570) , x = -1800, z = -4690; for (const [w, h0, h1] of [[24, -20, 16], [12, 16, 34], [4, 34, 50]]) { const k = [[x - w, z + w], [x + w, z + w], [x + w, z - w], [x - w, z - w]]; for (let i = 0; i < 4; i++) T.pared(k[i], k[(i + 1) % 4], y + h0, y + h1, 3, .3, 1); } }
  G.techo([-9000, 3300], [9000, 3300], [9000, -9000], [-9000, -9000], -.15, 0, .5);
  await pausa(); const casas = T.geo(); await pausa(); return { casas, suelo: G.geo(), balcones: new Float32Array(B) };
}
function balcon() { const T = taller(), w = .95, d = .72; T.techo([-w, d], [w, d], [w, 0], [-w, 0], 0, 0, .5); T.pared([-w, d], [w, d], -.16, 0, 0, .5, 1); T.pared([w, d], [w, 0], -.16, 0, 0, .5, 1); T.pared([-w, 0], [-w, d], -.16, 0, 0, .5, 1); T.cara([-w, -.16, 0], [w, -.16, 0], [w, -.16, d], [-w, -.16, d], 0, .5, null, [.35, .35, .5, .5]); const r = (a, b, L) => T.cara([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1.02, b[1]], [a[0], 1.02, a[1]], 10, .5, [[0, 0], [L, 0], [L, 1], [0, 1]]); r([-w, d - .03], [w, d - .03], 2 * w); r([w - .03, d], [w - .03, 0], d); r([-w + .03, 0], [-w + .03, d], d); return T.geo(); }
// la roca que se lleva pegada al despegar: raíz de tierra y piedra bajo la planta
function raiz(fn, hondo, nu = 72, nv = 14) { const P = [], C = [], I = [], N = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 6.28319, v = j / nv, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.pow(c ** 4 + s ** 4, .25), r = Math.max(0, Math.cos(v * Math.PI / 2)) ** .55, w = i % nu, g = wobble(w * .9 + 3, 3 + j) * .5 + wobble(w * .31, 5 + j * 2) * .8; P.push(...fn(c * k * 47 * r, -hondo * v ** .8 * (1 + .28 * g * Math.min(1, v * 4)) - (v > 0 ? .4 * Math.abs(g) : 0), -2 + s * k * 54 * r, g, v)); C.push(1 * 20, 60 + 60 * Math.abs(g), 0, 255 * (1 - .55 * v)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const n = new Float32Array(P.length); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]].map((x) => x * 3), u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) n[q + k] += m[k]; } for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; N.push(n[i] / l, n[i + 1] / l, n[i + 2] / l); } return { position: new Float32Array(P), normal: new Float32Array(N), color: new Uint8Array(C), index: new Uint16Array(I) }; }
const matriz = (x, y, z, a = 0, sy = 1, sx = 1) => { const c = Math.cos(a), s = Math.sin(a); return [c * sx, 0, -s * sx, 0, 0, sy, 0, 0, s * sx, 0, c * sx, 0, x, y, z, 1]; };

export async function buildFuera(E, { q = 1, url = {} } = {}) {
  const hi = q === 1 && E.quality !== 'low', V = { ...URL_, ...url }, [PK, bp, bc] = await Promise.all([E.pack(V.pack), bitmap(V.piedra), bitmap(V.cielo)]), root = E.group(), entera = E.group(), zona = E.group(), X = PK.extras, G = PK.geo; root.add(entera, zona);
    const espejo = E.group({ visible: false }); let mAg;
  const tp = E.tex(bp, { srgb: false }), tc = E.tex(bc, { srgb: false }); bp.close?.(); bc.close?.();
  await pausa();
  // ---- la basílica ----
  const mP = E.mat({ name: 'sagrada-piedra', side: 'double', surf: PIEDRA, uniforms: { uPie: tp, uLuz: .8, uCrac: 0, uPlano: 0 } }), pon = (n, ex = {}, g = entera) => { const o = E.obj({ geo: G[n], mat: mP, ...ex }); g.add(o); return o; };
  for (const n of ['cuerpo', 'gloria', 'clave', 'nacimiento', 'pasion', 'andamio', 'ferralla', 'jesus', 'maria', 'remates']) if (G[n]) { await pausa(); pon(n, n === 'maria' ? { pos: [0, 0, X.maria[1]] } : {}); }
  const puertas = pon('puertas'), rep = (n, L) => pon(n, { instances: new Float32Array(L.flatMap((l) => l.m)), inst: new Float32Array(L.flatMap((l) => l.d)) });
  rep('apostol', X.apostoles.map(([x, z, h], i) => ({ m: matriz(x, 0, z, i * 1.5708, h / 107), d: [i + 1, i * .37 % 1, i < 4 ? 1 : 0, 0] }))); rep('evangelista', X.evangelistas.map(([x, z], i) => ({ m: matriz(x, 0, z, Math.atan2(x, z) - Math.PI / 4), d: [i + 11, i * .61 % 1, 0, 0] })));
  const GR = [[29, 21, 1, .9], [-25, -34, .86, 3.6]], plumas = GR.map(([x, z, k, a]) => { const g = E.group({ pos: [x, 0, z] }), p = E.group({ pos: [0, 118 * k, 0], rot: [0, a, 0] }); g.add(E.obj({ geo: G.grua, mat: mP, scale: [1, k, 1] }), p); pon('pluma', {}, p); entera.add(g); p.a0 = a; return p; });
  const gR = E.group({ visible: false }); gR.add(E.obj({ geo: E.geo(raiz((x, y, z) => [x, y - .05, z], 17)), mat: mP })); entera.add(gR);
  const bola = buildBall(E, { r: SITIO.balon }), pb = [HX, HY, HZ]; entera.add(bola.root);
  const torres = [...X.apostoles.map(([x, z, h]) => ({ pos: [x, 0, z], r: 4.3, h })), ...X.evangelistas.map(([x, z]) => ({ pos: [x, 0, z], r: 4.4, h: 135 })), { pos: [0, 0, X.maria[1]], r: 6, h: 138 }, { pos: [0, 0, 0], r: 8, h: 172.5 }];

  // ---- el barrio ----
  const solP = DS.map((v) => v * D0), foco = [0, 70, 0, 135], U = { uCielo: tc, uSolD: DS, uSolC: SOL, uFoco: foco, uFuego: 0 }, mats = [], mat = (o, glsl = '') => { const m = E.mat({ ...o, uniforms: { ...U, ...o.uniforms }, glsl: COMUN + glsl }); mats.push(m); return m; }, propio = { unlit: true, defines: { SOMBRA: 1 } };
  await pausa(); const B = await barrio(hi), casas = E.obj({ geo: E.geo(B.casas), mat: mat({ name: 'sagrada-casas', ...propio, surf: CASAS }), cull: false }), mS = mat({ name: 'sagrada-suelo', ...propio, cast: false, surf: SUELO, uniforms: { uCrater: 0 } }); zona.add(casas, E.obj({ geo: E.geo(B.suelo), mat: mS, cull: false }));
  zona.add(E.obj({ geo: E.geo(balcon()), mat: mat({ name: 'sagrada-balcones', ...propio, side: 'double', cast: false, surf: VERJA }), instances: B.balcones, bounds: [0, 0, 0, 400] }));
  await pausa();
  { const R = rng(9), N = [[], []], D = [[], []], arb = (x, z, h) => { const l = Math.hypot(x, z) < (hi ? 118 : 60) ? 0 : 1; N[l].push(...matriz(x, 0, z, R() * 6.283, h, h * (.95 + R() * .3))); D[l].push(R(), R(), R(), 0); };
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (let k = 0; k < 4; k++) for (let s = -42; s <= 42; s += especial(i, j) ? 8.4 : 10.5) { const e = AC - 1.3, x = i * PASO + [s, e, s, -e][k], z = CZ + j * PASO + [e, s, -e, s][k]; if ((i === 0 && k === 0 && (j === 0 || j === 1) || i === 0 && j === 1 && k === 2) && Math.abs(s) < 36 || i === 0 && j === 0 && k % 2 && Math.abs(s) < 27) continue; arb(x + R() * .6, z + R() * .6, 9.5 + R() * 4); }
    for (const sx of [1, -1]) for (let n = 0; n < 60; n++) { const x = sx * PASO + (R() - .5) * 96, z = CZ + (R() - .5) * 96, d = Math.hypot((x - PX) / 1.25, z - PZ), g = Math.abs(z - PZ) < 17 && x > 60 && x < 128; if (d < 21 || g || Math.abs(x - sx * PASO) + Math.abs(z - CZ) > 78) continue; arb(x, z, 8 + R() * 7); }
    await pausa(); const lejos = arbol({ cartas: hi ? 80 : 50 }); for (let c = 0; c < lejos.position.length / 12; c++) { const o = c * 12, P = lejos.position; if (lejos.color[c * 16]) continue; for (let k = 0; k < 3; k++) { const m = (P[o + k] + P[o + 3 + k] + P[o + 6 + k] + P[o + 9 + k]) / 4; for (let v = 0; v < 4; v++) P[o + v * 3 + k] = m + (P[o + v * 3 + k] - m) * 1.7; } }
    const mA = mat({ name: 'sagrada-arboles', ...propio, side: 'double', alphaTest: .5, vert: COPA_V, surf: COPA_S }); [tronco(arbol({ cartas: hi ? 230 : 140, tronco: false })), lejos].forEach((g, l) => N[l].length && zona.add(E.obj({ geo: E.geo(g), mat: mA, instances: new Float32Array(N[l]), inst: new Float32Array(D[l]), bounds: [0, 0, 0, 500] }))); }
  await pausa();
  { // estanque: lámina de agua, vaso y bordillo por la misma curva que el suelo
    const n = 64, T = taller(), r = (a) => 13.6 + 1.5 * Math.sin(a * 2 + .6) + 1.1 * Math.sin(a * 3 - 1), p = (a, e, y) => [PX + Math.cos(a) * r(a) * 1.25 + Math.cos(a) * e, y, PZ + Math.sin(a) * r(a) + Math.sin(a) * e], W = { p: [PX, SITIO.estanque[1], PZ], n: [0, 1, 0], i: [] };
    for (let k = 0; k < n; k++) { const a = k / n * 6.28319, b = (k + 1) / n * 6.28319; T.cara(p(b, 0, .28), p(a, 0, .28), p(a, 0, -1.2), p(b, 0, -1.2), 0, .5, null, [1, 1, .4, .4]); T.cara(p(a, 0, .28), p(b, 0, .28), p(b, .45, .28), p(a, .45, .28), 0, .5); T.cara(p(b, .45, -.1), p(a, .45, -.1), p(a, .45, .28), p(b, .45, .28), 0, .5); W.p.push(...p(a, .02, SITIO.estanque[1])); W.n.push(0, 1, 0); W.i.push(0, 1 + (k + 1) % n, 1 + k); }
    zona.add(E.obj({ geo: E.geo(T.geo()), mat: mat({ name: 'sagrada-bordillo', ...propio, side: 'double', cast: false, surf: `void surf(inout Surface s){ fin(s,vec3(.40,.35,.28)*(.75+.5*noise(vWP.xz*3.)),s.normal,vCol.a,vec3(0.),20.); }` }) }), E.obj({ geo: E.geo({ position: new Float32Array(W.p), normal: new Float32Array(W.n), index: new Uint16Array(W.i) }), mat: mat({ name: 'sagrada-agua', unlit: true, blend: 'alpha', surf: AGUA, cast: false, side: 'double', uniforms: { uEsp: 0 } }) })); mAg = mats[mats.length - 1];
    const mE = mat({ name: 'sagrada-espejo', unlit: true, cast: false, side: 'double', vert: ESPEJO_V, surf: ESPEJO_S }), y2 = 2 * SITIO.estanque[1], em = (geo, ex) => espejo.add(E.obj({ geo, mat: mE, ...ex })); espejo.pos[1] = y2; espejo.scale = [1, -1, 1]; zona.add(espejo);
    espejo.add(E.obj({ geo: E.geo(sphere(270, 32, 20)), pos: [PX, 0, PZ], order: 59, mat: mat({ name: 'sagrada-espejo-cielo', unlit: true, side: 'double', cast: false, surf: `void surf(inout Surface s){ s.albedo=vec3(0.); s.emissive=cielo(normalize(vWP-uCam),1.); if(vWP.y>-.5) discard; }` }) }));      // el cielo del revés, cerca, para que no se lo coma la niebla
    em(G.nacimiento); if (hi) em(G.jesus); const M4 = (L) => new Float32Array(L.flat()); em(G.apostol, { instances: M4(X.apostoles.slice(0, 4).map(([x, z, h], i) => matriz(x, 0, z, i * 1.5708, h / 107))) }); }
  { const g = { position: new Float32Array([-2e4, -.4, 2e4, 2e4, -.4, 2e4, 2e4, -.4, 3300, -2e4, -.4, 3300]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }; zona.add(E.obj({ geo: E.geo(g), cull: false, mat: mat({ name: 'sagrada-mar', unlit: true, cast: false, surf: `void surf(inout Surface s){ vec3 V=normalize(vWP-uCam),n=normalize(vec3(noise(vWP.xz*.02+uTime*.1)-.5,14.,noise(vWP.xz*.03-uTime*.1)-.5)); s.albedo=vec3(0.); s.emissive=mix(vec3(.03,.06,.08),cielo(reflect(V,n),3.),.55); }` }) })); }
  zona.add(E.obj({ geo: E.geo(sphere(1, 48, 32)), mat: mat({ name: 'sagrada-cielo', unlit: true, side: 'double', cast: false, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
#ifdef CAPTURE
    P=uCam+aPos*2700.;
#else
    P=uCam+aPos*26000.;
#endif
    }`, surf: CIELO_S }), order: 60, cull: false, bounds: [0, 0, 0, 1e6] }));
  const crater = E.group({ visible: false }); crater.add(E.obj({ geo: E.geo(raiz((x, y, z) => [x * 1.02, y * .55, z * 1.02], 15)), mat: mat({ name: 'sagrada-crater', ...propio, side: 'double', cast: false, surf: `void surf(inout Surface s){ vec3 n=s.normal; if(n.y<0.) n=-n; float k=fbm(vWP.xz*.35); fin(s,mix(vec3(.12,.075,.04),vec3(.27,.19,.115),k)*(.7+.6*noise(vWP*1.7)),n,vCol.a*.7,vec3(1.,.25,.05)*uFuego*.22*smoothstep(-3.,-9.,vWP.y)*k,20.); }` }) })); zona.add(crater);

  await pausa();
  // ---- despegue: un motor debajo de cada torre y el humo que barre las calles ----
  const cart = { position: new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }, L = torres.map((t, i) => ({ m: matriz(t.pos[0], -6 - (i > 7 ? 7 : 0), t.pos[2]), d: [i === 13 ? 74 : i > 7 ? 50 : 40, i * .618 % 1, 0, 0] }));
  const mF = E.mat({ name: 'sagrada-fuego', unlit: true, blend: 'add', side: 'double', cast: false, vert: FUEGO_V, surf: FUEGO_S, uniforms: { uK: 0 } }), fuego = E.obj({ geo: E.geo(cart), mat: mF, instances: new Float32Array(L.flatMap((l) => l.m)), inst: new Float32Array(L.flatMap((l) => l.d)), order: 12, cull: false }); mF.depthWrite = false; fuego.visible = false; entera.add(fuego);
  const NH = hi ? 90 : 48, R = rng(77), mH = mat({ name: 'sagrada-humo', unlit: true, blend: 'alpha', side: 'double', cast: false, vert: HUMO_V, surf: HUMO_S, uniforms: { uK: 0 } }), humo = E.obj({ geo: E.geo(cart), mat: mH, instances: new Float32Array(Array.from({ length: NH }, () => matriz(0, 0, 0)).flat()), inst: new Float32Array(Array.from({ length: NH }, () => [R(), R(), R(), R()]).flat()), order: 11, cull: false }); mH.depthWrite = false; humo.visible = false; zona.add(humo);

  // ---- luz y mandos ----
  const kc = (D0 / 100) ** 2, sol = { pos: solP, target: [0, 70, 0], color: SOL.map((c) => c * kc), angle: 10, soft: .25, size: 12, shadow: true, focus: { c: [0, 70, 0], r: 135 }, on: 1 };
  const look = { lights: [sol], points: [], halos: [], fog: { color: [1.0, .66, .44], density: .00030, falloff: .006, base: 0 }, ambient: [.24, .225, .25], envSpec: .8, envDiff: .95, clear: [.5, .45, .45], capture: [84, 2.5, 6], shadowFocus: sol.focus,
    post: { exposure: .62, bloom: .05, streak: 0, vignette: .24, contrast: .8, sat: 1.04, tint: [.97, 1, 1.05], lift: [.001, .001, .002], grain: .018, sharpen: .15, contacto: [.45, .8], rebote: .8, aoSombra: .8, pelicula: 1 } };
  const luzF = { pos: [0, -14, 0], color: [0, 0, 0], radius: 260, on: 1 }; let giro = 0, kF = 0;
  const S = {
    root, look, entera, zona, torres, sol, balon: bola, crater,
    // 0: el balón tapa el hueco; hasta 1 sale hacia fuera y desaparece (a partir de ahí lo lleva quien lo haya sacado)
    hueco(k) { bola.root.visible = k < 1; pb[2] = HZ - .035 + k * .5; bola.set(pb, .6 + k * .8); },
    crac(k) { mP.u.uCrac = k; }, plano(k) { mP.u.uPlano = k ? 1 : 0; }, puerta(k) { puertas.pos[1] = 13.5 * k; puertas.dirty = true; puertas.visible = k < 1; }, luz(k) { mP.u.uLuz = k; }, grua(a) { giro = a; },
    // la sombra nítida va donde está la acción y el sol se mueve con ella para no cambiar de ángulo
    apunta(x, y, z, r) { const f = sol.focus; foco[0] = f.c[0] = sol.target[0] = x; foco[1] = f.c[1] = sol.target[1] = y; foco[2] = f.c[2] = sol.target[2] = z; foco[3] = f.r = r; for (let i = 0; i < 3; i++) solP[i] = f.c[i] + DS[i] * D0; },
    enciende(k) { kF = k; fuego.visible = humo.visible = k > .01; mF.u.uK = mH.u.uK = k; for (const m of mats) m.u.uFuego = k; if (k > .01 !== look.points.length > 0) { if (k > .01) look.points.push(luzF); else look.points.length = 0; } },
    update(u) { const cp = E.cam.pos; espejo.visible = entera.pos[1] < .02 && cp[1] < 22 && Math.hypot(cp[0] - PX, cp[2] - PZ) < 62; mAg.u.uEsp = espejo.visible ? 1 : 0;      // el reflejo, solo a la orilla del estanque
      for (let i = 0; i < plumas.length; i++) { const p = plumas[i]; p.rot[1] = p.a0 + giro + wobble(u * .05, 3 + i) * .35; p.dirty = true; }
      const alto = entera.pos[1], sube = alto > .02; if (gR.visible !== sube) { gR.visible = crater.visible = sube; mS.u.uCrater = sube ? 1 : 0; } if (kF > .01) { const f = (.85 + .15 * Math.sin(u * 53)) * kF * 3000; luzF.pos[0] = entera.pos[0]; luzF.pos[1] = alto - 16; luzF.pos[2] = entera.pos[2]; luzF.color[0] = f; luzF.color[1] = f * .4; luzF.color[2] = f * .1; } },
  };
  S.hueco(0); return S;
}
