// Suelo: calles de cada manzana, avenidas, rondas, explanada del estadio, mar, montañas y el titán del fondo
import { Malla } from './malla.js';
import { GLSL, GLSL_AVENIDAS, GLSL_PLAZA, U_PLAZA, PASO, RONDA, RONDA2, costa, nivel, falda } from './plano.js';

const TAU = Math.PI * 2;
const SMIN = GLSL + `
uniform float uBrillo;
float cGrano(vec2 p){ return cN(p*7.)*.6+cN(p*23.)*.4; }
// coches aparcados pintados en el suelo (solo se usan de lejos): devuelve máscara y color
vec4 cAparcados(float a,float d,float s){ float n=floor(a/5.3); vec2 q=vec2(fract(a/5.3)*5.3-2.65,d-1.); vec3 h=cH3(vec2(n,s)); if(h.x>.8) return vec4(0.);
  float m=step(abs(q.x),2.05)*step(abs(q.y),.86); vec3 c=h.y<.35?vec3(.35):h.y<.6?vec3(.02):h.y<.75?vec3(.12):h.y<.87?vec3(.22,.015,.01):vec3(.015,.05,.2); float v=step(abs(q.x+.15),1.25)*step(abs(q.y),.72); return vec4(mix(c,vec3(.012),v*(1.-step(abs(q.x+.2),.65))),m); }
`;
// una sola malla con el trozo de suelo de todas las manzanas
export function calles(E, plano) {
  const m = new Malla(), T = { ensanche: 0, viejo: 1, moderno: 2, suelto: 3 };
  for (const t in T) { const [px, pz] = PASO[t], a = px / 2, b = pz / 2;
    for (const q of plano[t]) { const c = Math.cos(q.g), s = Math.sin(q.g), y = nivel(q.r) + .25, o = m.nv;
      for (const [u, w] of [[-a, b], [a, b], [a, -b], [-a, -b]]) m.v(q.x + c * u + s * w, y, q.z - s * u + c * w, 0, 1, 0, u, w, T[t], q.seed * .5 + (q.luz > .45 ? .5 : 0)); m.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  const mat = E.mat({ name: 'calles', roughness: .8, cast: false, uniforms: { uBrillo: 1 }, glsl: SMIN, surf: `void surf(inout Surface s){
    s.ao=1.; int T=int(vUV2.x+.5); float sd=vUV2.y; vec3 far=mix(cSodio,cLed,step(.5,sd)); vec2 p=vUV, fw=max(fwidth(p),vec2(1e-4));
    vec2 cel=T==0?vec2(59.):T==1?vec2(36.,29.):T==2?vec2(56.,46.):vec2(19.); vec2 B=T==0?vec2(49.):T==1?vec2(32.,25.):T==2?vec2(47.,38.):vec2(15.); float ac=T==1?1.6:3.6;
    vec2 q=abs(p)-B; float d=max(q.x,q.y); if(T==0) d=max(d,(q.x+q.y+15.)*.7071);
    float g=cF(p*.35+sd*50.); vec3 c=vec3(.055)*(.7+.7*g); s.rough=.62+.25*g; 
    bool ex=q.x>q.y; float a=ex?p.y:p.x, borde=ex?cel.x-abs(p.x):cel.y-abs(p.y), dc=max(ex?q.x:q.y,0.);
    float cruce=ex?max(q.y,0.):max(q.x,0.);                      // cuánto se mete en el cruce
    vec3 em=vec3(0.);
    if(d<0.){ c=mix(vec3(.10,.09,.075),vec3(.02,.045,.012),step(.5,cN(p*.12+sd*9.)))*(.5+g); em=c*vec3(.10,.09,.10)+c*vec3(1.,.62,.3)*2.*cPozo(dot(p-vec2(4.,3.),p-vec2(4.,3.)),6.); }
    else if(d<ac){ vec2 l=fract(p/vec2(.6))-.5; c=vec3(.20,.185,.165)*(.75+.5*g)*(1.-.25*(1.-smoothstep(.1,.35,fw.x))*step(.44,max(abs(l.x),abs(l.y)))); s.rough=.7; }
    else { if(T!=1&&T!=3){ float ln=cBox(borde,0.,.09,fw.x+fw.y)*step(fract(a/7.),.5)*step(d,cel.x-B.x-.2)*step(cruce,.5); 
        float ze=cBox(d,ac+.0,ac+5.8,fw.x)*0.; float ce=abs(a)-(ex?B.y:B.x)+15.; float cb=step(1.5,ce)*step(ce,5.)*step(.5,fract((ex?p.x:p.y)*.95)); if(T==0) c=mix(c,vec3(.42),cb*.8*step(cruce,.1)); c=mix(c,vec3(.45),ln*.8); }
      vec4 co=T==1?vec4(0.):cAparcados(a+sd*30.,d-ac-.1,sd*77.+(ex?sign(p.x):3.+sign(p.y))); if(d<ac+2.1&&co.a>.5&&cruce<.01){ c=co.rgb; s.rough=.14; } s.rough=mix(s.rough,.10,smoothstep(.56,.7,cF(p*.13+7.))*step(co.a,.5)); }
    if(d>-1.){ float la=(fract(a/24.+.5)-.5)*24.; float P=cPozo(la*la+(dc-ac)*(dc-ac),6.5); float la2=(fract(a/24.)-.5)*24., d2=2.*(ex?cel.x-B.x:cel.y-B.y)-dc-ac; P+=cPozo(la2*la2+d2*d2,6.5); em+=(c+.02)*far*(P*8.+.75); }
    s.albedo=c; s.emissive=em*uBrillo; }` });
  return E.obj({ geo: E.geo(m.datos()), mat, static: true });
}

const DIBUJO = GLSL_AVENIDAS + `
// calzada genérica: l = distancia al eje, a = metros a lo largo, w = ancho. Devuelve color; em = luz
vec3 cCalzada(float l,float a,float w,vec2 p,inout float ro,inout vec3 em,float fw,float med,float dist){
  float g=cF(p*.22), al=abs(l); vec3 c=vec3(.05)*(.65+.7*g); ro=.5+.3*g; ro=mix(ro,.09,smoothstep(.5,.66,cF(p*.09+3.))*.85);
  float ac=w*.5-4.5;
  if(al>ac){ c=vec3(.19,.175,.16)*(.7+.5*g); ro=.7; }
  else { float k=al-med; float r=abs(fract(k/3.4+.5)-.5)*3.4; if(k>1.&&k<ac-med-1.) c=mix(c,vec3(.5),(1.-smoothstep(.07,.07+fw,r))*step(fract(a/12.),.42)*.85); c=mix(c,vec3(.45),(cBox(al,ac-.35,ac-.2,fw)+cBox(al,med+.3,med+.45,fw))*.8);
    float rod=.5+.5*cos(k/3.4*6.283*2.); c*=1.-.16*rod; }
  if(al<med) { c=mix(vec3(.17,.15,.13),vec3(.018,.04,.012),step(.8,med)*step(al,med-.8)*step(.45,cN(p*.3)))*(.6+.7*g); ro=.85; }
  float la=(fract(a/28.+.5)-.5)*28.; float P=cPozo(la*la+(al-ac)*(al-ac),9.); if(med>.8) P+=cPozo(la*la+al*al,9.); em=(c+.015)*cSodio*(P*10.+.9); return c; }
`;
export function terreno(E) {
  const m = new Malla(), rs = [262, 300, 360, 440, 560, 700, 850, 1050, 1300, 1600, 2000, 2500, 3100, 3900, 4700], N = 128;
  m.rejilla(rs.length, N + 1, (i, j) => { const a = j / N * TAU, r = rs[i]; return [Math.cos(a) * r, nivel(r), Math.sin(a) * r]; });
  const mat = E.mat({ name: 'terreno', roughness: .8, cast: false, uniforms: { uBrillo: 1 }, glsl: SMIN + DIBUJO, surf: `void surf(inout Surface s){
    s.ao=1.; vec2 p=vWP.xz; float cs=cCosta(p.y)-p.x; if(cs<0.) discard; float r=length(p), dist=length(vWP-uCam); vec2 f2=fwidth(p); float fw=max(max(f2.x,f2.y),1e-3); vec3 em=vec3(0.); float ro=.8;
    float g=cF(p*.05); vec3 c=mix(vec3(.018,.036,.012),vec3(.12,.105,.085),step(.5,cN(p*.04+4.)))*(.5+g);   // parques y solares
    vec2 q=fract(p/26.+vec2(.3*sin(floor(p.y/26.)),0.))-.5; em=c*mix(cSodio,cLed,.4)*(6.*cPozo(dot(q,q)*676.,6.)*step(.35,cH(floor(p/26.)))+.25);
    float ang=atan(p.y,p.x);
    if(cs<58.){ if(cs<14.) { c=vec3(.21,.19,.165)*(.6+.8*cF(p*.4)); em=c*cLed*(5.*cPozo(pow(fract(p.y/22.)*22.-11.,2.)+(cs-9.)*(cs-9.),7.)+.08); } else c=cCalzada(cs-36.,p.y,44.,p,ro,em,fw,5.,dist); }
    else { for(int i=0;i<cNA;i++){ float a=dot(p,cAv[i].xy), l=p.x*cAv[i].y-p.y*cAv[i].x; if(a>280.&&abs(l)<cAv[i].z*.5) { c=cCalzada(l,a,cAv[i].z,p,ro,em,fw,i==0?5.:2.2,dist); } }
      float l1=r-${RONDA}., l2=r-${RONDA2}.; if(abs(l1)<13.) c=cCalzada(l1,ang*${RONDA}.,26.,p,ro,em,fw,1.,dist); else if(abs(l2)<16.) c=cCalzada(l2,ang*${RONDA2}.,32.,p,ro,em,fw,1.6,dist); }
    s.albedo=c; s.rough=ro; s.emissive=em*uBrillo; }` });
  return E.obj({ geo: E.geo(m.datos()), mat, static: true });
}

// explanada: anillo desde el pie del estadio hasta la ronda, mojada, con charcos de luz y aparcamiento pintado
export function explanada(E) {
  const m = new Malla(), N = 160, F = 14;
  m.rejilla(F, N + 1, (i, j) => { const a = j / N * TAU, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c) / 138, 2.3) + Math.pow(Math.abs(s) / 115, 2.3), -1 / 2.3), r = k + (281 - k) * i / (F - 1); return [c * r, -.02 - .33 * Math.max(0, (r - 262) / 19), s * r]; });
  const mat = E.mat({ name: 'explanada', roughness: .5, cast: false, uniforms: U_PLAZA(), glsl: SMIN.replace('uniform float uBrillo;', '') + GLSL_PLAZA, surf: `void surf(inout Surface s){
    s.ao=1.; vec2 p=vWP.xz; float r=length(p), ang=atan(p.y,p.x), dist=length(vWP-uCam); vec2 f2=fwidth(p); float fw=max(max(f2.x,f2.y),1e-3); float cerca=1.-smoothstep(.03,.14,fw);
    float g=cF(p*.18), fino=cGrano(p);
    // losas en abanico
    float an=floor(r/1.2), ar=ang*floor(r/14.+1.)*14.; vec2 lo=vec2(fract(r/1.2),fract(ar/1.8+.5*mod(an,2.))); vec3 h=cH3(vec2(an,floor(ar/1.8+.5*mod(an,2.))));
    float junta=max(step(lo.x,.012+fw),step(lo.y,.01+fw*.6))*cerca; vec3 c=mix(vec3(.17,.155,.14),vec3(.105,.10,.10),step(.5,fract(r/14.)))*(.82+.3*h.x*cerca+.1)*(.6+.7*g)*(1.-.12*fino*cerca)*(1.-.55*junta);
    float ro=.42+.25*g+.1*fino;
    bool parking=ang>-.72&&ang<.92&&r>178.&&r<277.;               // aparcamiento al este
    bool feria=ang>2.2&&ang<3.05&&r>172.&&r<280.;
    if(parking||feria){ c=vec3(.045)*(.6+.8*g)*(.85+.3*fino); ro=.48+.3*g; if(parking){ float k=r-181., f=mod(k,16.); float raya=(1.-smoothstep(.05,.05+fw,abs(fract(ang*(r-f+8.)/2.6)-.5)*2.6))*step(3.,f)*step(f,13.); c=mix(c,vec3(.5),raya*.75*min(1.,.12/fw)); } }
    // charcos
    float ch=smoothstep(.50,.60,cF(p*.075+11.))*(.75+.25*g); ch*=1.-.5*junta; ro=mix(ro,.045,ch); c*=1.-.45*ch;
    if(ch>.05&&cerca>0.){ vec2 o=vec2(cN(p*3.+uTime*.7)-.5,cN(p*3.+9.-uTime*.6)-.5); s.normal=normalize(vN+vec3(o.x,0.,o.y)*.02); } else s.normal=normalize(vN+vec3(cN(p*5.)-.5,0.,cN(p*5.+7.)-.5)*.10*cerca);
    vec3 luz=cLuzPlaza(p);
    s.albedo=c; s.rough=ro; s.emissive=(c+.012)*(luz*3.+vec3(.05,.055,.07))*uBrillo; }` });
  return E.obj({ geo: E.geo(m.datos()), mat, static: true });
}

// mar con reflejos analíticos del paseo, del puerto y de la luna
export function mar(E, barco) {
  const m = new Malla(), N = 60;
  m.rejilla(N + 1, 7, (i, j) => { const z = 5200 - i / N * 13000, x = costa(z) - 1 + [0, 60, 220, 700, 1900, 4500, 9000][j]; return [x, -3.2, z]; });
  const d = m.datos(); for (let k = 0; k < d.index.length; k += 3) { const t = d.index[k + 1]; d.index[k + 1] = d.index[k + 2]; d.index[k + 2] = t; }
  const mat = E.mat({ name: 'mar', roughness: .1, side: 'double', cast: false, uniforms: { uBrillo: 1, uLuna: [.52, .33, -.79], uBarco: [barco.x, barco.z, Math.cos(barco.g), Math.sin(barco.g)] }, glsl: SMIN, surf: `
  float cOla(vec2 p){ float t=uTime; return cN(p*.045+vec2(t*.22,t*.1))*1.6+cN(p*.13-vec2(t*.35,-t*.2))*.62+cN(p*.42+vec2(t*.6,t*.4))*.2+cN(p*1.3-t*.8)*.055; }
  void surf(inout Surface s){ s.ao=1.; vec2 p=vWP.xz; float dist=length(vWP-uCam), e=max(.35,dist*.0016); float o=cOla(p), ox=cOla(p+vec2(e,0.)), oz=cOla(p+vec2(0.,e)); float at=1./(1.+dist*.0012);
    vec3 n=normalize(vec3((o-ox)/e*.32,1.,(o-oz)/e*.32)); s.normal=n; s.albedo=vec3(.004,.010,.014); s.rough=mix(.09,.32,1.-at);
    vec3 V=normalize(vWP-uCam), R=reflect(V,n); R.y=abs(R.y)+.02; float fr=.02+.98*pow(1.-clamp(-dot(V,n),0.,1.),5.); vec3 em=vec3(0.);
    // luces de la costa: se corta el rayo reflejado con la fachada marítima
    if(R.x<-.02){ float cs=cCosta(p.y)-22.; float t=(cs-p.x)/R.x; t=(cCosta(p.y+R.z*t)-22.-p.x)/R.x; vec3 h=vWP+R*t; float u=h.z; if(t>0.&&t<9000.){
      float f=fract(u/22.)-.5; float a=exp(-f*f*30.)*exp(-pow(max(h.y-7.,0.)/7.,2.)); em+=cLed*a*3.2; vec3 q=cH3(vec2(floor(u/13.),floor(h.y/9.)));
      em+=mix(vec3(1.,.62,.3),vec3(.8,.9,1.),step(.8,q.y))*step(q.x,.5)*step(h.y,34.)*q.z*1.25; q=cH3(vec2(floor(u/70.),5.)); em+=step(q.x,.22)*(.5+.5*cos(6.28*(q.y+vec3(0.,.33,.67))))*2.4*smoothstep(46.,30.,h.y)*step(abs(fract(u/70.)-.5),.2); } }
    // el crucero
    { vec2 c=uBarco.zw; vec2 rp=vec2(c.x*(p.x-uBarco.x)-c.y*(p.y-uBarco.y), c.y*(p.x-uBarco.x)+c.x*(p.y-uBarco.y)), rd=vec2(c.x*R.x-c.y*R.z,c.y*R.x+c.x*R.z); float t=(sign(rp.y)*17.-rp.y)/rd.y; if(t>0.){ float x=rp.x+rd.x*t, y=vWP.y+R.y*t; float ma=smoothstep(166.,150.,abs(x))*step(9.,y)*smoothstep(62.,44.,y); em+=ma*vec3(1.,.76,.45)*(.7+.9*step(.5,cH(floor(vec2(x/4.,y/3.2))))); } }
    vec3 L=normalize(uLuna); float md=max(dot(R,L),0.); em+=vec3(.75,.86,1.)*(pow(md,900.)*26.+pow(md,60.)*.35);
    s.emissive=em*fr*uBrillo+vec3(.0015,.003,.0045); }` });
  const g = E.group(); g.add(E.obj({ geo: E.geo(d), mat, static: true }));
  // muelle: pared vertical y escollera
  const q = new Malla(); q.tinta('#6d675e', 0, 0, .8);
  for (let i = 0; i < 150; i++) { const a = 4200 - i * 50, b = a - 50; q.quad([costa(a), -4, a], [costa(b), -4, b], [costa(b), nivel(Math.hypot(costa(b), b)) + .6, b], [costa(a), nivel(Math.hypot(costa(a), a)) + .6, a], [a, 0, b, 5], [1, 0, 0]); }
  g.add(E.obj({ geo: E.geo(q.datos()), mat: E.mat({ name: 'muelle', color: [.16, .145, .125], roughness: .8, side: 'double', cast: false, surf: `void surf(inout Surface s){ s.ao=1.; s.albedo=vec3(.16,.145,.125)*(.6+.5*fbm(vWP.zy*.3)); s.emissive=s.albedo*vec3(1.,.8,.55)*(.12+.5*pow(.5+.5*cos(vWP.z*.2856),3.)); }` }), static: true }));
  return g;
}

export function montes(E) {
  const m = new Malla(), N = 220, K = 16, ruido = (a, s) => Math.sin(a * 5 + s) * .5 + Math.sin(a * 11 + s * 2.3) * .28 + Math.sin(a * 23 + s * 5.1) * .15 + Math.sin(a * 47 + s * 1.7) * .08;
  m.rejilla(K, N + 1, (i, j) => { const a = j / N * TAU, k = i / (K - 1), r = falda(a) + k * 3300; // más altos al oeste y al norte, nada sobre el mar
    const alto = 210 + 230 * Math.max(0, -Math.cos(a - .5)) + 120 * Math.max(0, -Math.sin(a)), x = Math.cos(a) * r, z = Math.sin(a) * r, tierra = Math.min(1, Math.max(0, (costa(z) - x + 200) / 900));
    const h = alto * tierra * (Math.pow(k, .85) * (.9 + .5 * ruido(a, k * 1.6)) + .35 * k * (1 - k) * (ruido(a * 2.3, 9 + k * 5) + .4)) - 4.5 - (1 - tierra) * 40; return [x, h, z, a, k]; });
  const d = m.datos(); delete d.normal;
  const mat = E.mat({ name: 'montes', roughness: .95, cast: false, uniforms: { uBrillo: 1 }, glsl: SMIN, surf: `void surf(inout Surface s){ s.ao=1.; vec2 p=vWP.xz; float g=cF(p*.012); s.albedo=mix(vec3(.014,.022,.012),vec3(.05,.042,.03),smoothstep(.45,.7,g)); s.normal=normalize(vN+vec3(cN(p*.03)-.5,0.,cN(p*.03+9.)-.5)*.5);
    vec3 em=vec3(0.); float al=vWP.y; for(int i=0;i<2;i++){ float k=i==0?46.:110.; vec2 c=floor(p/k),f=fract(p/k)-.5; vec3 h=cH3(c+float(i)*37.); float zona=smoothstep(.52,.66,cN(c*k*.0021+float(i)*3.))*smoothstep(330.,40.,al); f-=(h.yz-.5)*.7; float fw=max(length(fwidth(p))/k,.02); float d=length(f); float R=max(3.2/k,fw*.8); em+=step(h.x,.75*zona)*smoothstep(R,0.,d)*mix(vec3(1.,.55,.2),vec3(1.,.85,.6),h.y)*min(6.,4.*pow(3.2/k/R,2.)+.25); }
    float ca=abs(fract((al+18.*cN(p*.004))/95.)-.5); em+=vec3(1.,.5,.16)*.6*smoothstep(.02,0.,ca)*step(.55,fract(p.x*.021+p.y*.017))*step(al,260.)*.5;
    s.emissive=em*uBrillo; }` });
  return E.obj({ geo: E.geo(d), mat, static: true });
}

// El titán: silueta colosal que camina despacio detrás de la sierra (Ataque a la pachanga). Un cartel con un cuerpo hecho de cápsulas.
export function titan(E) {
  const H = 560, W = 460, m = new Malla(); m.quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, H, 0], [-W / 2, H, 0], [-W / H, 0, W / H, 2]);
  const mat = E.mat({ name: 'titan', unlit: true, side: 'double', blend: 'alpha', depthWrite: false, cast: false, glsl: `
  float tC(vec2 p,vec2 a,vec2 b,float r,float q){ vec2 d=b-a,e=p-a; float k=clamp(dot(e,d)/dot(d,d),0.,1.); return length(e-d*k)-mix(r,q,k); }
  float tU(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
  float tCuerpo(vec2 p,float t){ float w=t*.85, s=sin(w), c=cos(w), b=.018*abs(c); p.y-=b; p.x-=.02*s;
    vec2 cad=vec2(0.,.93), pe=vec2(.03+.012*s,1.45), cu=vec2(.05,1.60), ca=vec2(.085+.01*s,1.76);
    float d=tC(p,cad,pe,.105,.165); d=tU(d,tC(p,vec2(-.13,1.5)+pe-vec2(.03,1.45),vec2(.17,1.5)+pe-vec2(.03,1.45),.085,.085),.09); d=tU(d,tC(p,cu,ca,.06,.095),.05); d=tU(d,length((p-ca-vec2(.035,-.055))*vec2(1.,1.2))-.06,.03);
    for(int i=0;i<2;i++){ float q=i==0?1.:-1.; float a=s*q*.42, f=max(0.,c*q)*.55; vec2 r=cad+vec2(sin(a),-cos(a))*.44, o=r+vec2(sin(a-f),-cos(a-f))*.45; d=tU(d,tC(p,cad,r,.098,.07),.05); d=tU(d,tC(p,r,o,.066,.04),.03); d=tU(d,tC(p,o,o+vec2(.11,-.015),.035,.03),.03);
      float e=-s*q*.38; vec2 ho=pe+vec2(-.02+.13*q*.35,.05), co=ho+vec2(sin(e),-cos(e))*.36, ma=co+vec2(sin(e+.35),-cos(e+.35))*.36; d=tU(d,tC(p,ho,co,.068,.05),.05); d=tU(d,tC(p,co,ma,.052,.036),.03); d=tU(d,length(p-ma-vec2(.01,-.04))-.045,.03); }
    return d; }`, surf: `void surf(inout Surface s){ vec2 p=vUV; float t=uTime; float d=tCuerpo(p,t), e=.012; float w=max(fwidth(d),.0015); s.alpha=smoothstep(w,-w,d);
    vec2 g=vec2(tCuerpo(p+vec2(e,0.),t)-d,tCuerpo(p+vec2(0.,e),t)-d)/e; float in1=clamp(-d/.075,0.,1.); vec3 n=normalize(vec3(g*(1.-in1),.35+in1)); float borde=pow(max(dot(n,normalize(vec3(.75,.5,.1))),0.),2.5);
    float mus=.7+.6*fbm(p*vec2(16.,9.)); vec3 c=vec3(.0045,.005,.0075)*mus+vec3(.055,.07,.10)*borde*mus+vec3(.05,.024,.01)*smoothstep(1.,.2,p.y);
    vec2 oj=p-vec2(.145+.03*sin(t*.85),1.765+.018*abs(cos(t*.85))); c+=vec3(1.4,.35,.06)*(smoothstep(.011,.004,length(oj))+.10*exp(-length(oj)*42.));
    float vap=fbm(vec2(p.x*4.-t*.10,p.y*3.-t*.35)); float nub=smoothstep(.13,0.,d)*smoothstep(.45,.8,vap)*smoothstep(.9,1.6,p.y)*.35; c=mix(vec3(.05,.055,.07),c,s.alpha); s.alpha=max(s.alpha,nub*(1.-s.alpha));
    s.albedo=c; s.emissive=vec3(0.); }` });
  const o = E.obj({ geo: E.geo(m.datos()), mat, pos: [-1750, 60, -4350], rot: [0, .32, 0], static: false, order: 1 });
  return o;
}
