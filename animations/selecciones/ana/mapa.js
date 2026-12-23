// El mapa de la Corona de Aragón: maqueta en relieve tallada en nogal, con el mar de resina. Datos horneados con tools/ana_mapa.py.
// Unidades: 1 = 1 grado de longitud. X = lon − 10,5 · Z = 43,36 − mercator(lat) · Y arriba (relieve exagerado, máx. ≈ .5).
import { clamp, lerp, smooth, curve, norm, m4, trs, rng } from '../engine/math.js';
import { box, lathe, cylinder, sphere, grid, merge, transform, paint, plane } from '../engine/shapes.js';
import { geoPin, geoGalera, geoPez } from './mapa-piezas.js';

const URLS = { gn: new URL('../assets/ana-mapa-gn.webp', import.meta.url).href, gd: new URL('../assets/ana-mapa-gd.webp', import.meta.url).href, on: new URL('../assets/ana-mapa-on.webp', import.meta.url).href, od: new URL('../assets/ana-mapa-od.webp', import.meta.url).href, en: new URL('../assets/ana-mapa-en.webp', import.meta.url).href, ed: new URL('../assets/ana-mapa-ed.webp', import.meta.url).href, an: new URL('../assets/ana-mapa-an.webp', import.meta.url).href, ad: new URL('../assets/ana-mapa-ad.webp', import.meta.url).href, t: new URL('../assets/ana-mapa-t.webp', import.meta.url).href };
const M0 = 43.36, LON0 = 10.5;
export const enMapa = (lon, lat) => [lon - LON0, M0 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI];
const REG = { g: [-15.5, 15.5, -7.15, 7.15], o: [-13.5, -5.5, enMapa(0, 43.75)[1], enMapa(0, 37.55)[1]], e: [-2.9, 8.3, enMapa(0, 42.95)[1], enMapa(0, 36)[1]], a: [9.9, 14.7, enMapa(0, 40.05)[1], enMapa(0, 36.35)[1]] };
const LUZ = norm([-.82, .45, -.36]);                     // hacia la lámpara: la misma dirección que las sombras horneadas

// orden = índice en los uniformes. canal de la textura, barras (x0, ancho), foco desde el que se extiende, radio y chincheta (capital)
const T = [
  ['aragon', -12.662, 2.922, [-.88, 41.65], 2.6], ['mallorca', -8.181, 1.150, [2.65, 39.62], 1.75], ['sicilia', 1.930, 3.194, [13.6, 37.95], 2.9], ['atenas', 11.133, 2.452, [23.62, 38.05], 2.2],
  ['cataluna', -10.285, 3.072, [2.10, 41.45], 2.6], ['menorca', -6.698, .515, [4.08, 39.97], .55], ['cerdena', -2.369, 1.695, [9.13, 39.38], 2.4],
  ['valencia', -11.996, 1.998, [-.45, 39.5], 2.6], ['napoles', 2.520, 5.480, [14.40, 40.95], 5.0],
];
const CENTRO = { aragon: [-11.158, -2.37], cataluna: [-8.847, -2.874], valencia: [-11.043, .423], mallorca: [-7.545, .145], menorca: [-6.424, -.307], cerdena: [-1.464, -.5], sicilia: [3.654, 2.733], napoles: [5.013, -1.405], atenas: [12.244, 1.403] };

async function grises(url) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const d = new Uint32Array(x.getImageData(0, 0, c.width, c.height).data.buffer), o = new Uint8Array(d.length); for (let i = 0; i < d.length; i++) o[i] = d[i] & 255;
  const r = { w: c.width, h: c.height, d: o }; c.width = c.height = 0; b.close?.(); return r;
}
const normales = (g) => { const n = g.w * g.h / 2, o = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { o[i * 2] = g.d[i]; o[i * 2 + 1] = g.d[n + i]; } return { width: g.w, height: g.h / 2, data: o, format: 'rg8' }; };
function datos(g) {      // cuatro cuadrantes: costa | oclusión / sombra | altura → RGBA
  const w = g.w / 2, h = g.h / 2, o = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, a = j * g.w + i, b = a + h * g.w; o[k] = g.d[a]; o[k + 1] = g.d[a + w]; o[k + 2] = g.d[b]; o[k + 3] = g.d[b + w]; }
  return { width: w, height: h, data: o, format: 'rgba8' };
}

const GLSL = /* glsl */`
uniform sampler2D uGN,uGD,uON,uOD,uEN,uED,uAN,uAD,uTT; uniform vec4 uRG,uRO,uRE,uRA; uniform vec4 uTer[9]; uniform vec4 uBar[9]; uniform vec4 uNave[3]; uniform vec4 uNaveK; uniform vec4 uOnda; uniform vec4 uOnda2; uniform vec3 uLuz;
float dentro(vec2 p,vec4 r){ vec2 a=(p-r.xy),b=1./r.zw-a; float d=min(min(a.x,a.y),min(b.x,b.y)); return smoothstep(.02,.16,d); }
void lee(vec2 p,vec2 dx,vec2 dy,out vec2 n,out vec4 d){
  float wo=dentro(p,uRO),we=dentro(p,uRE),wa=dentro(p,uRA),w=max(max(wo,we),wa); n=vec2(0.); d=vec4(0.);
  if(w<1.){ vec2 u=(p-uRG.xy)*uRG.zw,a=dx*uRG.zw,b=dy*uRG.zw; n=textureGrad(uGN,u,a,b).rg; d=textureGrad(uGD,u,a,b); }
  if(wo>0.){ vec2 u=(p-uRO.xy)*uRO.zw,a=dx*uRO.zw,b=dy*uRO.zw; n=mix(n,textureGrad(uON,u,a,b).rg,wo); d=mix(d,textureGrad(uOD,u,a,b),wo); }
  else if(we>0.){ vec2 u=(p-uRE.xy)*uRE.zw,a=dx*uRE.zw,b=dy*uRE.zw; n=mix(n,textureGrad(uEN,u,a,b).rg,we); d=mix(d,textureGrad(uED,u,a,b),we); }
  else if(wa>0.){ vec2 u=(p-uRA.xy)*uRA.zw,a=dx*uRA.zw,b=dy*uRA.zw; n=mix(n,textureGrad(uAN,u,a,b).rg,wa); d=mix(d,textureGrad(uAD,u,a,b),wa); }
  n=n*2.-1.; }
vec3 gnoise(vec2 p){ float e=.35,a=noise(p),b=noise(p+vec2(e,0.)),c=noise(p+vec2(0.,e)); return vec3(a,(b-a)/e,(c-a)/e); }
// rayas: 5 de oro y 4 rojas del mismo ancho
vec3 gOro=vec3(0.);
struct Ter{ float in_,rev,rojo,borde,frente,canto; };
void territorio(int i,float t,float costa,vec2 p,float alt,float px,inout Ter r){
  vec4 a=uTer[i]; if(a.x<=0.) return; float sd=(t-.5)*.60,d=min(sd,costa); if(d<-.40) return;
  float rag=(noise(p*5.+float(i)*7.)-.5)*.34+(noise(p*17.)-.5)*.10, dist=length(p-a.yz)+rag-alt*.35;
  float f=min(1.,a.x*1.35)*(a.w+.35)-dist-.05, rv=smoothstep(0.,.05,f); if(f<-.7) return;
  float m=smoothstep(-px,px,d);
  vec4 b=uBar[i]; float u=(p.x-b.x)*b.y*9.,fr=fract(u),q=mod(floor(u),2.),w=1./(9.*b.y),ds=min(fr,1.-fr)*w*(q>.5?1.:-1.);
  float kb=smoothstep(.10,.85,f); ds+=(kb-1.)*w*.52; float ro=smoothstep(-px,px,ds)*step(.001,kb);
  if(m*rv>r.in_){ r.in_=m*rv; r.rojo=ro; r.canto=ds; }
  float vivo=a.x<1.?1.:0.; r.frente=max(r.frente,exp(-abs(f)*22.)*smoothstep(-.02,.02,d)*(1.-smoothstep(.70,.98,a.x)));
  float g=exp(-abs(d)/max(.0053,px*1.1))+exp(-max(-d,0.)*17.-max(d,0.)*40.)*.075; r.borde=max(r.borde,g*rv*(1.+b.w*2.5)); }
`;
const SURF = /* glsl */`
void surf(inout Surface s){
  vec2 p=vWP.xz,dx=dFdx(p),dy=dFdy(p); float pxl=length(vec2(length(dx),length(dy)))*.7; vec2 n; vec4 d; lee(p,dx,dy,n,d);
  float costa=(d.r*2.-1.)*.16,ao=d.g,som=d.b,alt=d.a>.5?pow((d.a-.5)*2.,2.)*.6:0.; float px=max(pxl*.6,.0012);
  vec3 V=normalize(uCam-vWP); float tierra=smoothstep(-px,px,costa);
  vec3 tt=textureGrad(uTT,(p-uRG.xy)*uRG.zw,dx*uRG.zw,dy*uRG.zw).rgb; Ter r=Ter(0.,0.,0.,0.,0.,0.);
  territorio(p.x<-9.6?0:p.x<-5.?1:p.x<8.?2:3,tt.r,costa,p,alt,px,r); territorio(p.x<-6.95?4:p.x<-4.?5:6,tt.g,costa,p,alt,px,r); territorio(p.x<-4.?7:8,tt.b,costa,p,alt,px,r);
  vec3 cM=vec3(0.),cT=vec3(0.),nM=vec3(0.,1.,0.),nT; float rM=.05,rT=.5,aoM=1.,met=0.,clr=0.;
  if(tierra<1.){       // ---- resina: se ve el fondo tallado a través, desplazado por la refracción
    vec3 I=refract(-V,vec3(0.,1.,0.),1./1.5); vec2 k=I.xz/max(-I.y,.2); float h=clamp((.5-d.a)*2.,0.,1.); vec2 q=p+k*h*.42; vec2 n2; vec4 d2;
    lee(q,dx,dy,n2,d2); h=clamp((.5-d2.a)*2.,0.,1.); q=p+k*h*.42; lee(q,dx,dy,n2,d2); h=mix(clamp((.5-d2.a)*2.,0.,1.),h,.35);
    vec3 nb=vec3(n2.x,sqrt(max(1.-dot(n2,n2),.05)),n2.y); float lz=clamp(dot(nb,normalize(uLuz+vec3(0.,.55,0.)))*1.15,0.,1.6);
    float rem=fbm(q*1.1+fbm(q*2.3)*1.6),veta=smoothstep(.42,.62,rem)*smoothstep(.86,.62,rem);
    vec3 somero=vec3(.014,.112,.126),medio=vec3(.0028,.030,.056),hondo=vec3(.0008,.0052,.0130);
    cM=mix(somero,medio,smoothstep(.0,.21,h)); cM=mix(cM,hondo,smoothstep(.16,.66,h)); cM*=(.35+lz*.9)*mix(.6,1.,d2.g); cM+=vec3(.002,.013,.017)*veta*(.35+.65*h);
    // rizos lentos de la resina
#ifdef MOVIL
    vec3 g1=gnoise(p*3.1+vec2(uTime*.10,uTime*.06)); vec2 w=g1.yz*.045;
#else
    float c1=clamp(1.-pxl*9.,0.,1.),c2=clamp(1.-pxl*38.,0.,1.); vec3 g1=gnoise(p*3.1+vec2(uTime*.10,uTime*.06)),g2=gnoise(p*8.5+vec2(-uTime*.16,uTime*.13)+g1.xy*.6),g3=gnoise(p*26.+vec2(uTime*.3,-uTime*.2)); vec2 w=g1.yz*.036+g2.yz*.034*c1+g3.yz*.016*c2;
#endif
    // menisco en la orilla
    vec2 gc=vec2(dFdx(costa),dFdy(costa)); float men=exp(costa*70.); w*=1.-men*.7;
    // estelas de las galeras
    float esp=0.; for(int i=0;i<3;i++){ vec4 b=uNave[i]; float K=uNaveK[i]; if(K<=0.) continue; vec2 e=p-b.xy; float a=-dot(e,b.zw),l=dot(e,vec2(-b.w,b.z)); if(a<-.2||a>2.4||abs(l)>.9) continue; float ab=abs(l),ar=.035+max(a,0.)*.20,env=smoothstep(-.16,.02,a)*exp(-max(a,0.)*1.5)*K;
      float z=(ab-ar)/(.016+a*.035),br=exp(-z*z)*(.4+.9*noise(vec2(a*14.,l*22.))); w+=(b.zw*.4+vec2(-b.w,b.z)*sign(l))*br*env*.075*sin(a*58.-ab*34.); float cen=exp(-pow(ab/(.018+a*.012),2.))*smoothstep(-.02,.05,a)*exp(-max(a,0.)*2.6)*K; esp+=(br*.16*exp(-max(a,0.)*3.5)*smoothstep(-.1,.05,a)*K+cen)*(.35+.9*noise(p*90.)); w+=(vec2(noise(p*60.),noise(p*60.+9.))-.5)*cen*.5; }
    // anillos del pez
    for(int i=0;i<2;i++){ vec4 o=i==0?uOnda:uOnda2; if(o.w<=0.) continue; vec2 e=p-o.xy; float l=length(e)+1e-4,z=(l-o.z)/.13; float on=exp(-z*z)*sin((l-o.z)*42.)+exp(-l*4.5)*.8*sin(l*52.-o.z*60.); w+=e/l*on*o.w; esp+=exp(-pow((l-o.z)/.045,2.))*o.w*.35*noise(p*50.); }
    nM=normalize(vec3(-w.x,1.,-w.y)); cM=mix(cM,vec3(.55,.62,.60),clamp(esp,0.,1.)*.55); rM=mix(.045,.35,clamp(esp,0.,1.)); aoM=mix(.75,1.,smoothstep(0.,-.05,costa));
    // línea de costa a la antigua: hilos de latón bajo la resina
    float hl=0.; for(int i=0;i<3;i++){ float c=.030+float(i)*.030+float(i*i)*.006; hl+=smoothstep(px*1.3+.0011,.0006,abs(costa+c))*(.55-.16*float(i)); } cM=mix(cM,vec3(.36,.21,.075),hl*.55*smoothstep(.030,.006,pxl));
  }
  // ---- tierra: nogal macizo tallado (anillos en 3D, así que la talla los descubre como curvas de nivel)
  nT=normalize(vec3(n.x,sqrt(max(1.-dot(n,n),.03)),n.y));
  if(tierra>0.){
    float tabla=floor((p.y+20.)/2.35),lz=fract((p.y+20.)/2.35),h1=hash11(tabla*3.7+1.),h2=hash11(tabla*9.1+4.); vec3 w3=vec3(p.x*.30+h1*40.,alt*3.4,(lz-.5)*2.35);
    float wa=(noise(vec2(p.x*.55+h2*30.,p.y*1.3))-.5)*.42+(noise(vec2(p.x*1.9,p.y*4.+h1*9.))-.5)*.08; float rr=length(vec2(w3.z-(h1-.5)*1.6+wa,w3.y+1.1+h2*1.2+wa*.5))*15.; float fa=clamp(1.2-fwidth(rr)*1.4,0.,1.); float an=fract(rr),ani=smoothstep(0.,.72,an)*smoothstep(1.,.93,an);
    float fib=noise(vec2(p.x*7.,p.y*150.+wa*60.)),fibA=clamp(1.-pxl*110.,0.,1.); float poro=smoothstep(.70,.95,noise(vec2(p.x*14.+h1*50.,p.y*260.)))*clamp(1.-pxl*200.,0.,1.);
    vec3 claro=vec3(.250,.138,.074),osc=vec3(.082,.040,.021); cT=mix(claro,osc,mix(.42,ani,fa*.85)); cT*=mix(.82,1.18,h1)*(1.+(fib-.5)*.30*fibA); cT*=1.-poro*.55; cT*=mix(.75,1.15,noise(p*1.7+3.));
    cT=mix(cT,cT*vec3(1.55,1.45,1.35)+vec3(.05,.045,.04),smoothstep(.20,.42,alt)*.65); cT*=mix(.45,1.,smoothstep(.45,.95,ao));
    float junta=smoothstep(.0035,.001,min(lz,1.-lz)); cT*=1.-junta*.55*clamp(1.-pxl*60.,0.,1.);
    rT=mix(.80,.90,ani)-.05*fib; clr=.0;
    if(r.in_>0.){      // pan de oro y esmalte rojo, con tabique de oro entre medias
      vec2 ho=p/.155+vec2(noise(p*3.),noise(p*3.+5.))*.12,hi=floor(ho),hf=abs(fract(ho)-.5); float hh=hash21(hi); vec3 g=gnoise(p*34.),g2=gnoise(p*120.); float lej=clamp(1.-pxl*70.,0.,1.);
      vec3 oro=mix(vec3(1.,.60,.19),vec3(1.,.69,.28),hh)*mix(.86,1.,noise(p*9.)); float ro=mix(.24,.36,hh)+.10*g.x*lej; vec3 nO=normalize(nT+vec3(g.y*.085+g2.y*.035,0.,g.z*.085+g2.z*.035)*lej+vec3(hh-.5,0.,hash21(hi+7.)-.5)*.11); oro*=1.-.35*smoothstep(.485,.5,max(hf.x,hf.y))*lej;
      vec3 rojo=mix(vec3(.215,.0025,.0060),vec3(.125,.0014,.0040),noise(p*6.)*.7); float bis=exp(-pow(r.canto/.0065,2.))*clamp(1.-pxl*60.,0.,1.); vec3 nE=normalize(mix(nT,vec3(0.,1.,0.),.16));
      vec3 cE=mix(oro,rojo,r.rojo); float mE=.93*(1.-r.rojo); vec3 nn=normalize(mix(nO,nE,r.rojo)); nn=normalize(nn+vec3(0.,bis*.9,0.)); float rE=mix(ro,.16,r.rojo); cE*=mix(.55,1.,smoothstep(.35,.9,ao));
      vec3 rr3=reflect(-V,nn); float bx=smoothstep(.12,.50,rr3.y)*smoothstep(1.02,.66,rr3.y); gOro=oro*vec3(.36,.180,.058)*(.05+.94*bx*mix(.55,1.25,hh))*(1.-r.rojo)*r.in_*mix(.25,1.,som)*mix(.3,1.,ao)+vec3(.10,.045,.02)*pow(bx,3.)*.25*r.rojo*r.in_;
      cT=mix(cT,cE,r.in_); nT=normalize(mix(nT,nn,r.in_)); rT=mix(rT,rE,r.in_); met=mE*r.in_; clr=mix(clr,r.rojo,r.in_); }
    cT*=mix(.16,1.,som);
  }
  s.albedo=mix(cM,cT,tierra); s.normal=normalize(mix(nM,nT,tierra)); s.rough=mix(rM,rT,tierra); s.metal=met*tierra; s.clear=clr*tierra; s.ao=mix(aoM,ao*mix(.55,1.,som),tierra);
  // oro encendido en las lindes y en el frente que avanza
  vec3 luzO=vec3(1.,.50,.13); s.emissive=gOro*tierra+luzO*(r.borde*1.8+r.frente*(5.+9.*pow(noise(p*42.+uTime*3.),3.)));
}`;

// ---- resto de materiales: madera, latón, cera, tela… por color de vértice; uv2.x = tipo ----
const SURF_PIEZA = /* glsl */`
void surf(inout Surface s){ float k=vUV2.x; vec3 V=normalize(uCam-vWP);
  if(k<.5){ float g=noise(vec2(vOP.x*9.,vOP.y*140.+vOP.z*90.)); s.albedo*=.75+.5*g; s.rough=.55; s.clear=.08; }                     // madera
  else if(k<1.5){ s.metal=1.; s.rough=.20+.12*noise(vOP*60.); s.albedo*=.85+.15*noise(vOP*25.); }                                 // latón dorado
  else if(k<2.5){                                                                                                              // tela con las barras
    float u=vUV.y*9.,q=mod(floor(clamp(u,0.,8.999)),2.),fr=fract(u),w=fwidth(u)*.7,m=smoothstep(-w,w,min(fr,1.-fr)*(q>.5?1.:-1.)); s.albedo=mix(vec3(.95,.47,.055),vec3(.46,.009,.014),m); float h=noise(vUV*vec2(170.,130.)); s.albedo*=.82+.3*h; s.rough=.72; s.sheen=.5; s.albedo*=mix(.8,1.,noise(vUV*4.)); s.emissive=s.albedo*vec3(1.,.72,.42)*(.16+.9*max(0.,dot(-s.normal,uLuz))); }
  else if(k<3.5){ s.rough=.35; s.sss=.7; }                                                                                      // cera
  else if(k<4.5){ s.rough=1.; s.albedo*=.8+.4*noise(vOP.xz*24.); }                                                              // paño
  else { s.albedo=vec3(0.); s.emissive=vCol.rgb*uBrillo; }                                                                      // luz
}`;

export async function buildMapa(E, { q = 1 } = {}) {
  const obj = (o) => Object.assign(E.obj(o), { u: o.u || null });      // con uniformes propios de cada objeto
  const root = E.group(), [gn, gd, on, od, en, ed, an, ad, tt] = await Promise.all(['gn', 'gd', 'on', 'od', 'en', 'ed', 'an', 'ad', 't'].map((k) => grises(URLS[k])));
  const D = { g: datos(gd), o: datos(od), e: datos(ed), a: datos(ad) }, op = { srgb: false, wrap: 'clamp', aniso: q < 1 ? 4 : 8 }, rect = (r) => [r[0], r[2], 1 / (r[1] - r[0]), 1 / (r[3] - r[2])];
  const nt = tt.w * tt.h / 3, tdat = new Uint8Array(nt * 4); for (let i = 0; i < nt; i++) { tdat[i * 4] = tt.d[i]; tdat[i * 4 + 1] = tt.d[nt + i]; tdat[i * 4 + 2] = tt.d[nt * 2 + i]; tdat[i * 4 + 3] = 255; }

  // ---- altura en la CPU: para la malla, las chinchetas y las cámaras ----
  const lee1 = (r, d, x, z) => { const u = clamp((x - r[0]) / (r[1] - r[0]) * d.width - .5, 0, d.width - 1.001), v = clamp((z - r[2]) / (r[3] - r[2]) * d.height - .5, 0, d.height - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j;
    const f = (X, Y) => { const c = d.data[(Y * d.width + X) * 4 + 3] / 255; return c > .515 ? ((c - .5) * 2) ** 2 * .6 : 0; }; return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b; };
  const peso = (x, z, r) => smooth(.02, .16, Math.min(x - r[0], r[1] - x, z - r[2], r[3] - z));
  const alto = (x, z) => { const a = peso(x, z, REG.o), b = peso(x, z, REG.e), c = peso(x, z, REG.a), w = Math.max(a, b, c); let h = w < 1 ? lee1(REG.g, D.g, x, z) : 0; if (a > 0) h = lerp(h, lee1(REG.o, D.o, x, z), a); else if (b > 0) h = lerp(h, lee1(REG.e, D.e, x, z), b); else if (c > 0) h = lerp(h, lee1(REG.a, D.a, x, z), c);
    return h * smooth(0, .45, Math.min(x + 15.5, 15.5 - x, z + 7.15, 7.15 - z)); };

  // ---- malla: más densa donde se acerca la cámara; el mar liso va en bloques de dos triángulos ----
  const pasos = (tr) => { const L = [tr[0][0]]; for (const [a, b, s] of tr) { const n = Math.max(1, Math.round((b - a) / (s / (q < 1 ? .6 : 1)) / 12) * 12); for (let i = 1; i <= n; i++) L.push(a + (b - a) * i / n); } return L; };
  const XS = pasos([[-15.5, -13.2, .06], [-13.2, -6, .0225], [-6, -2.6, .06], [-2.6, 8.2, .034], [8.2, 11, .05], [11, 14, .036], [14, 15.5, .06]]), ZS = pasos([[-7.15, -4.6, .06], [-4.6, 2.6, .0255], [2.6, 4.2, .036], [4.2, 7.15, .065]]);
  const nx = XS.length, nz = ZS.length, HH = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) HH[j * nx + i] = alto(XS[i], ZS[j]);
  const mapa = E.mat({ name: 'mapa', glsl: GLSL, surf: SURF, cast: false, roughness: .5, defines: q < 1 ? { MOVIL: 1 } : {}, uniforms: {
    uGN: E.tex(normales(gn), op), uON: E.tex(normales(on), op), uEN: E.tex(normales(en), op), uGD: E.tex(D.g, op), uOD: E.tex(D.o, op), uED: E.tex(D.e, op), uAN: E.tex(normales(an), op), uAD: E.tex(D.a, op), uRA: rect(REG.a), uTT: E.tex({ width: tt.w, height: tt.h / 3, data: tdat, format: 'rgba8' }, op),
    uRG: rect(REG.g), uRO: rect(REG.o), uRE: rect(REG.e), uTer: new Float32Array(36), uBar: new Float32Array(36), uNave: new Float32Array(12), uNaveK: [0, 0, 0, 0], uOnda: [0, 0, 0, 0], uOnda2: [0, 0, 0, 0], uLuz: LUZ } });
  const BL = 12, CB = (nx - 1) / BL, tiras = 8;
  for (let s = 0; s < tiras; s++) {
    const c0 = Math.round(CB * s / tiras), c1 = Math.round(CB * (s + 1) / tiras), id = new Map(), P = [], I = [], v = (i, j) => { const k = j * nx + i; let r = id.get(k); if (r === undefined) { r = P.length / 3; id.set(k, r); P.push(XS[i], HH[k], ZS[j]); } return r; };
    for (let b = 0; b < nz - 1; b += BL) for (let c = c0; c < c1; c++) { const i0 = c * BL, j0 = b; let mar = true; for (let j = j0; mar && j <= j0 + BL; j++) for (let i = i0; i <= i0 + BL; i++) if (HH[j * nx + i] > 0) { mar = false; break; }
      const st = mar ? BL : 1; for (let j = j0; j < j0 + BL; j += st) for (let i = i0; i < i0 + BL; i += st) { const A = v(i, j), B = v(i + st, j), C = v(i, j + st), F = v(i + st, j + st); if ((i / st + j / st) & 1) I.push(A, C, B, B, C, F); else I.push(A, C, F, A, F, B); } }
    root.add(obj({ geo: E.geo({ position: new Float32Array(P), index: new Uint32Array(I) }), mat: mapa }));
  }

  // ---- marco de latón y nogal, mesa y cuarto a oscuras con velas ----
  const pieza = E.mat({ name: 'pieza-mapa', glsl: 'uniform vec3 uLuz;\n', surf: SURF_PIEZA, uniforms: { uLuz: LUZ, uBrillo: 1 }, side: 'double' });
  const tipo = (g, k, c) => { const n = g.position.length / 3; g = paint(g, c); g.uv2 = new Float32Array(n * 2); for (let i = 0; i < n; i++) g.uv2[i * 2] = k; return g; };
  const pon = (g, x, y, z, s = 1, r = [0, 0, 0]) => transform(g, trs(m4(), [x, y, z], r, s)), NOG = [.12, .055, .028], LAT = [.95, .66, .28];
  const lado = (w, y, h, a, k, c) => [[0, -7.15 - a, 31 + 2 * a + w, w], [0, 7.15 + a, 31 + 2 * a + w, w], [-15.5 - a, 0, w, 14.3 + 2 * a + w], [15.5 + a, 0, w, 14.3 + 2 * a + w]].map(([x, z, lx, lz]) => tipo(pon(box(lx, h, lz), x, y, z), k, c));
  const rnd = rng(11), cuarto = [...lado(.10, .015, .09, .05, 1, LAT), ...lado(.75, -.02, .16, .475, 0, NOG), ...lado(.06, .03, .10, .88, 1, LAT), tipo(pon(plane(90, 60), 0, -.12, -6), 4, [.012, .0065, .0050])];
  const velas = [[-15.6, -10.2, .55], [-13.9, -9.4, .12], [-12.2, -11.4, .8], [-9.6, -9.9, .10], [-8.3, -10.6, .42], [-5.6, -12.2, 1.1], [-3.0, -9.6, .14], [-.6, -10.6, .5], [2.2, -9.8, .12], [3.6, -11.8, .95], [6.8, -10.0, .3], [9.4, -11.2, .75], [11.2, -9.5, .12], [14.6, -10.8, .6], [17.6, -7.4, .35], [19.2, -3.4, .8], [17.9, .4, .15], [-18.4, -6.4, .4]];
  for (const [x, z, h] of velas) { cuarto.push(tipo(pon(lathe([[0, 0], [.36, 0], [.42, .05], [.40, .07], [.24, .05], [.0, .05]], 18), x, -.12, z), 1, LAT), tipo(pon(cylinder(.17, .16, h, 14), x, -.08 + h / 2, z), 3, [.75, .58, .38]), tipo(pon(sphere(1, 12, 10), x, h + .13, z, [.062, .20, .062]), 5, [1, .50, .16])); }
  // libros y estantes al fondo, siempre desenfocados
  for (let i = 0, x = -34; x < 34; i++) { const w = .5 + rnd() * .7, h = 3 + rnd() * 2, t = rnd(); cuarto.push(tipo(pon(box(w * .94, h, 2.6), x, 1.6 + h / 2, -33 - rnd()), 0, t < .35 ? [.10, .018, .012] : t < .6 ? [.03, .045, .03] : t < .8 ? [.13, .075, .03] : [.03, .035, .06])); x += w; }
  cuarto.push(tipo(pon(box(72, .5, 4), 0, 1.3, -33), 0, NOG));
  root.add(obj({ geo: E.geo(merge(cuarto)), mat: pieza }));
  pieza.u.uBrillo = 34;
  // ventana de luna (se ve borrosa) y pantallas que solo salen en los reflejos
  const paneles = E.mat({ name: 'paneles', unlit: true, side: 'double', cast: false, surf: `void surf(inout Surface s){
#ifndef CAPTURE
    if(vCol.a<.5) discard;
#endif
    vec2 u=vUV; if(vCol.a>.5){ vec2 g=abs(fract(u*vec2(3.,5.))-.5); s.albedo*=step(max(g.x,g.y),.455)*(.45+.55*u.y); } else { vec2 c=u-.5; s.albedo*=smoothstep(.5,.12,length(c)); } }` });
  const panel = (w, h, pos, rot, c, a) => { const g = paint(pon(plane(w, h), ...pos, 1, rot), [1, 1, 1], a); return obj({ geo: E.geo(g), mat: paneles, u: { uColor: [...c, 1] } }); };
  root.add(panel(13, 20, [15, 13, -36], [Math.PI / 2, 0, 0], [.44, .56, .82], 1), panel(13, 20, [-17, 13, -36], [Math.PI / 2, 0, 0], [.44, .56, .82], 1), panel(80, 3.4, [0, 6.4, -40], [Math.PI / 2, 0, 0], [2.6, 1.55, .78], 0), panel(26, 26, [LUZ[0] * 50, LUZ[1] * 50, LUZ[2] * 50], [Math.PI / 2 - .4, 0, 0], [9, 5.2, 2.5], 0), panel(80, 60, [0, 34, 8], [0, 0, 0], [.62, .40, .22], 0), panel(50, 30, [6, 14, 44], [Math.PI / 2, 0, 0], [1.5, .92, .46], 0), panel(40, 30, [46, 12, -8], [0, 0, Math.PI / 2], [1.1, .66, .32], 0));

  // ---- chinchetas con la señera ----
  const U = mapa.u, est = {}, pins = {}, marks = {}, pinPos = {}, gPin = E.geo(geoPin());
  const tela = E.mat({ name: 'chincheta', side: 'double', glsl: 'uniform vec3 uLuz;\n', uniforms: { uLuz: LUZ, uBrillo: 0, uFase: 0, uCaida: 0 }, surf: SURF_PIEZA,
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ if(aUV2.x>1.5){ float a=aUV2.y,t=uTime*5.2+uFase; float w=a*.055; P.z+=sin(a*7.-t)*w+sin(a*12.-t*1.7+P.y*9.)*w*.35; P.y+=sin(a*5.-t*.8)*w*.35-a*a*.03+uCaida*a*.22; P.x-=a*a*.015; N=normalize(vec3(-cos(a*7.-t)*.42,0.,1.)*(N.z<0.?-1.:1.)); } }` });
  T.forEach(([n, x0, w, ll, rad], i) => {
    const [x, z] = enMapa(...ll), y = alto(x, z), c = CENTRO[n]; U.uTer.set([0, x, z, rad], i * 4); U.uBar.set([x0, 1 / w, 0, 0], i * 4); est[n] = 0;
    const s = n === 'menorca' ? .62 : n === 'mallorca' ? .85 : 1; pins[n] = obj({ geo: gPin, mat: tela, pos: [x, y, z], rot: [0, 0, 0], scale: s, static: false, visible: false, u: { uFase: i * 1.7, uCaida: 0 }, bounds: [.15, .4, 0, .6] }); pins[n].y0 = y; pins[n].s0 = s; root.add(pins[n]);
    marks[n] = [c[0], alto(c[0], c[1]) + .04, c[1]]; pinPos[n] = [x, y + .78 * s, z];
  });
  const IDX = Object.fromEntries(T.map((t, i) => [t[0], i]));
  let gordo = 1;       // en los planos lejanos las chinchetas crecen un poco para que se lean
  function clava(n) {
    const k = est[n], o = pins[n], v = k > .24; o.visible = v; if (!v) return; const a = clamp((k - .24) / .26), b = clamp((k - .5) / .30), y = k < .5 ? 2.6 * (1 - a * a) : Math.abs(Math.sin(b * Math.PI * 2)) * .17 * (1 - b) ** 1.6 + 0;
    o.pos[1] = o.y0 + y; o.rot[2] = k < .5 ? -.10 * (1 - a) : Math.sin(b * 16) * .07 * (1 - b); o.scale = o.s0 * gordo; o.u.uCaida = k < .5 ? 1.3 * a : Math.sin(b * 11 + 1.57) * 1.3 * (1 - b) ** 2; o.dirty = true;
  }
  function set(n, k) { const i = IDX[n]; if (i === undefined) return; k = clamp(k); est[n] = k; U.uTer[i * 4] = k; U.uBar[i * 4 + 3] = k >= .5 ? Math.exp(-(k - .5) * 9) : 0; clava(n); }

  // ---- galeras de Salou a Mallorca ----
  const barco = E.mat({ name: 'galera', side: 'double', glsl: 'uniform vec3 uLuz;\n', uniforms: { uLuz: LUZ, uBrillo: 0, uFase: 0 }, surf: SURF_PIEZA,
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ if(aUV2.y>.5){ float s=sign(P.z),a=uTime*7.+uFase+P.x*1.2; vec3 h=vec3(floor(P.x*24.+.5)/24.,.075,s*.075); float l=length(P.xz-h.xz); P.x+=l*sin(a)*.55; P.y+=l*max(0.,cos(a))*.55; } }` });
  const gGal = E.geo(geoGalera()), naves = [0, 1, 2].map((i) => { const o = obj({ geo: gGal, mat: barco, scale: [.56, .47, .44][i], static: false, visible: false, u: { uFase: i * 2.1 }, bounds: [0, .3, 0, .85] }); root.add(o); return o; });
  const A0 = enMapa(1.17, 40.98), A1 = enMapa(1.95, 40.25), A2 = enMapa(2.34, 39.50), OFF = [[0, 0], [-.46, .14], [.40, .40]], ruta = (f, i, o) => { const a = 1 - f, X = a * a * A0[0] + 2 * a * f * A1[0] + f * f * A2[0], Z = a * a * A0[1] + 2 * a * f * A1[1] + f * f * A2[1], c = smooth(0, .25, f) * (1 - .35 * smooth(.8, 1, f)); o[0] = X + OFF[i][0] * c; o[1] = Z - OFF[i][1] * 1.0 * c; return o; };
  const ra = [0, 0], rb = [0, 0]; let kNav = -1, tNow = 0;
  function barcos(k) {
    kNav = k; for (let i = 0; i < 3; i++) { const o = naves[i], v = k > 0 && k < 1.2; o.visible = v; if (!v) { U.uNaveK[i] = 0; continue; } const f = clamp(k - i * .035, 0, 1); ruta(f, i, ra); ruta(Math.min(1.01, f + .01), i, rb); let dx = rb[0] - ra[0], dz = rb[1] - ra[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      o.pos[0] = ra[0]; o.pos[1] = -.004 + Math.sin(tNow * 2.1 + i * 2) * .004; o.pos[2] = ra[1]; o.rot[1] = Math.atan2(-dz, dx); o.rot[2] = Math.sin(tNow * 2.3 + i) * .035; o.rot[0] = Math.sin(tNow * 1.7 + i * 3) * .05; o.dirty = true; const N = U.uNave, j = i * 4; N[j] = ra[0] - dx * .1; N[j + 1] = ra[1] - dz * .1; N[j + 2] = dx; N[j + 3] = dz; U.uNaveK[i] = smooth(0, .06, f) * (1 - smooth(1, 1.2, k)); }
  }

  // ---- los peces de Roger de Lauria ----
  const pezM = E.mat({ name: 'pez', side: 'double', roughness: .2, uniforms: { uFlex: [0, 0, 0, 0] }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float x=P.x,b=uFlex.x*(x*x*.9-.05)+sin(x*4.2-uFlex.y)*uFlex.z*(.35+max(0.,-x)*1.6); float db=uFlex.x*1.8*x+cos(x*4.2-uFlex.y)*4.2*uFlex.z*(.35+max(0.,-x)*1.6); P.z+=b; N=normalize(N-vec3(db*N.z,0.,0.)); P.x*=1.-.12*abs(uFlex.x); }`,
    surf: `void surf(inout Surface s){ float k=vUV2.x,a=vUV2.y; vec3 V=normalize(uCam-vWP); if(k<.5){ // cuerpo: franjas a lo largo, como una salema de verdad pero con la señera
      float u=(a*.5+.5)*9.6-.3,fr=fract(u),q=mod(floor(clamp(u,0.,8.99)),2.),w=fwidth(u)*.8+.05,cab=smoothstep(.30,.36,vOP.x); float m=smoothstep(-w,w,min(fr,1.-fr)*(q>.5?1.:-1.))*(1.-cab)*smoothstep(-.47,-.40,vOP.x);
      vec2 e=vec2(vOP.x*64.,a*19.); e.x+=mod(floor(e.y),2.)*.5; vec2 c=fract(e)-vec2(.35,.5); float esc=smoothstep(.62,.30,length(c*vec2(.9,1.1))); float lej=clamp(1.4-fwidth(e.x)*1.3,0.,1.)*(1.-cab);
      float man=noise(vec2(vOP.x*34.,a*9.)); vec3 oro=mix(vec3(.62,.34,.075),vec3(.66,.60,.50),smoothstep(-.45,-.92,a)); oro=mix(oro,vec3(.16,.115,.045),smoothstep(.55,.98,a)*.85); s.albedo=mix(oro,vec3(.26,.0045,.007),m*.96); s.albedo*=mix(1.,.42+.62*esc,lej)*(.78+.40*man);
      s.albedo=mix(s.albedo,mix(vec3(.42,.27,.10),vec3(.13,.085,.035),smoothstep(-.1,.8,a+(vOP.x-.4)*3.))*(.7+.6*noise(vOP.xy*26.)),cab*.9); s.metal=mix(.68,.40,m); s.rough=mix(.24,.34,man); s.ao=mix(.55,1.,smoothstep(-1.1,-.1,a)); s.clear=1.; s.normal=perturb(s.normal,vWP,vec2(vOP.x,a*.17),normalize(vec3(-c.x*.55*lej,-c.y*.35*lej,1.)));
      float op=smoothstep(.006,.0,abs(length((vec2(vOP.x,vOP.y)-vec2(.335,-.005))*vec2(1.,.62))-.075))*step(vOP.x,.335); s.albedo*=1.-op*.7; s.albedo+=vec3(.30,.17,.05)*smoothstep(.03,.0,abs(length((vec2(vOP.x,vOP.y)-vec2(.315,-.005))*vec2(1.,.62))-.075))*step(vOP.x,.315)*.25; float boca=smoothstep(.006,.001,abs(vOP.y+.030+(.5-vOP.x)*.25))*step(.435,vOP.x); s.albedo*=1.-boca*.85; }
    else if(k<1.5){ float r=noise(vec2(a*46.,vUV.y*3.)); s.albedo=mix(vec3(.42,.19,.045),vec3(.24,.016,.010),smoothstep(.25,.95,vUV.y))*(.5+.7*r); s.rough=.3; s.metal=.1; s.sss=.35; s.clear=.8; s.emissive=s.albedo*vec3(.9,.55,.3)*.55; }
    else { float d=length(vUV-.5)*2.; s.albedo=mix(vec3(.004),mix(vec3(.95,.70,.22),vec3(.02),smoothstep(.80,.95,d)),smoothstep(.50,.55,d)); s.metal=smoothstep(.5,.55,d)*.6; s.rough=.05; s.clear=1.; } }` });
  const gPez = E.geo(geoPez()), PZ = [[0, 1.05, 0, 0, 1], [.16, .52, -.75, .10, .62], [.24, .44, .62, -.16, .55]];      // retraso, tamaño, desvío, giro, altura
  const peces = PZ.map(([, s]) => { const o = obj({ geo: gPez, mat: pezM, scale: s, static: false, visible: false, u: { uFlex: [0, 0, 0, 0] }, bounds: [0, 0, 0, .8] }); root.add(o); return o; });
  const P0 = [1.38, 1.30], P1 = [.62, 3.45], DIR = norm([P1[0] - P0[0], 0, P1[1] - P0[1]]), ALT = 1.05, LAR = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
  const NG = 240, gd_ = new Float32Array(NG * 4), gm = new Float32Array(NG * 16), rg = rng(5); for (let i = 0; i < NG; i++) { gd_.set([rg(), rg(), rg(), i % 13 < 8 ? 0 : 1], i * 4); const s = .003 + .012 * rg() ** 3; gm[i * 16] = gm[i * 16 + 5] = gm[i * 16 + 10] = s; gm[i * 16 + 15] = 1; }
  const gotaM = E.mat({ name: 'gotas', color: [.004, .022, .028], roughness: .04, uniforms: { uSale: [0, 0, 0, 0], uCae: [0, 0, 0, 0], uDir: DIR }, surf: 'void surf(inout Surface s){ s.clear=1.; vec3 V=normalize(uCam-vWP),r=refract(-V,s.normal,.75); float f=pow(1.-abs(dot(s.normal,V)),3.); s.emissive=mix(vec3(.006,.022,.026),vec3(.115,.070,.034),smoothstep(-.45,.55,-r.y))+vec3(.30,.19,.09)*f; }',
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec4 o=iData.w<.5?uSale:uCae; float t=o.z-iData.z*.12; if(o.w<=0.||t<=0.){ P*=0.; return; } float a=iData.x*6.2832,v=.35+iData.y*1.1; vec3 p=vec3(cos(a)*v*.62,2.1+1.9*iData.z-v*.6,sin(a)*v*.62)+uDir*(.5*iData.y+.25); float y=p.y*t-4.6*t*t; float k=smoothstep(-.02,.03,y); vec3 q=vec3(p.x*t+cos(a)*.1,y,p.z*t+sin(a)*.1); P*=k*(1.+.35*sin(t*30.+a)); float s=length(iMat[0].xyz); P+=(q+vec3(o.x,0.,o.y))/max(s,1e-4); }` });
  const gotas = obj({ geo: E.geo(sphere(1, 10, 7)), mat: gotaM, instances: gm, inst: gd_, visible: false, cull: false, bounds: [0, 0, 0, 100] }); root.add(gotas);
  // corona de resina que levanta el pez al salir y al caer
  const coronaM = E.mat({ name: 'corona', side: 'double', color: [.004, .024, .030], roughness: .05, uniforms: { uCor: [0, 0, 0, 0] }, surf: 'void surf(inout Surface s){ float b=.22+.50*noise(vec2(vUV.x*26.,uCor.z*3.))+.30*pow(noise(vec2(vUV.x*74.,uCor.z*5.)),2.); if(vUV.y>b) discard; s.clear=1.; s.emissive=vec3(.20,.125,.06)*smoothstep(.16,.0,b-vUV.y); vec2 g=vec2(noise(vec2(vUV.x*70.,vUV.y*9.-uCor.z*20.)),noise(vec2(vUV.x*70.+30.,vUV.y*9.-uCor.z*20.)))-.5; s.normal=normalize(s.normal+vec3(g.x,0.,g.y)*1.1); s.emissive+=vec3(.003,.012,.014); }',
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float t=uCor.z,a=uv.x*6.2832,h=max(0.,t*2.6-t*t*5.6)*uCor.w,y=uv.y,n=.65+.55*noise(vec2(uv.x*17.,3.))*1.; float r=.13+t*.55+y*y*.16*(1.+t); P=vec3(cos(a)*r,y*h*n*.55-.01,sin(a)*r)+vec3(uCor.x,0.,uCor.y); N=normalize(vec3(cos(a),.35,sin(a))); }` });
  const gCor = E.geo(grid(96, 10, (u, v) => [u, v, 0])), coronas = [0, 1].map(() => { const o = obj({ geo: gCor, mat: coronaM, visible: false, cull: false, u: { uCor: [0, 0, 0, 0] }, bounds: [0, 0, 0, 100] }); root.add(o); return o; });
  // k 0..1 = unos 1,7 s: sale (.06), punto más alto (.42) y cae (.78)
  const luzPez = { pos: [0, 1.4, 0], color: [1.5, 1.0, .56], radius: 3.2, soft: .2, on: 0 };      // acompaña al pez para que se lean las barras también desde el sur
  function pez(k) {
    const on_ = k > 0 && k < 1, fl = clamp((k - .06) / .72); luzPez.on = on_ ? smooth(0, .12, k) * (1 - smooth(.8, 1, k)) : 0; luzPez.pos[0] = P0[0] + DIR[0] * LAR * fl + .95; luzPez.pos[2] = P0[1] + DIR[2] * LAR * fl + .75; gotas.visible = on_; for (let i = 0; i < 3; i++) { const [d, s, lat, gir, al] = PZ[i], o = peces[i], f = (k - .06 - d) / .72, v = on_ && f > -.10 && f < 1.10; o.visible = v; if (!v) continue;
      const y = 4 * f * (1 - f) * ALT * al - .10, vy = 4 * (1 - 2 * f) * ALT * al, L = LAR * (.55 + .45 * al), x = P0[0] + DIR[0] * L * f - DIR[2] * lat, z = P0[1] + DIR[2] * L * f + DIR[0] * lat; o.pos[0] = x; o.pos[1] = y; o.pos[2] = z; o.rot[1] = Math.atan2(-DIR[2], DIR[0]) + gir; o.rot[2] = Math.atan2(vy, L); o.rot[0] = .32 * Math.sin(f * 5 + i) + .25;
      const ry = o.rot[1], pz = o.rot[2], M = o._m || new Float32Array(16), rx = o.rot[0], cy = Math.cos(ry), sy = Math.sin(ry), cp = Math.cos(pz), sp = Math.sin(pz), cr = Math.cos(rx), sr = Math.sin(rx);      // guiñada · cabeceo · alabeo
      M[0] = cy * cp * s; M[1] = sp * s; M[2] = -sy * cp * s; M[4] = (-cy * sp * cr + sy * sr) * s; M[5] = cp * cr * s; M[6] = (sy * sp * cr + cy * sr) * s; M[8] = (cy * sp * sr + sy * cr) * s; M[9] = -cp * sr * s; M[10] = (-sy * sp * sr + cy * cr) * s; M[12] = x; M[13] = y; M[14] = z; M[15] = 1; o.matrix = M;
      o.u.uFlex[0] = Math.sin(f * 7.5 + i) * .62; o.u.uFlex[1] = f * 26; o.u.uFlex[2] = .07; }
    const t0 = (k - .05) * 1.7, t1 = (k - .76) * 1.7, xf = P1[0], zf = P1[1]; U.uOnda[0] = P0[0]; U.uOnda[1] = P0[1]; U.uOnda[2] = Math.max(0, t0) * .95; U.uOnda[3] = on_ && t0 > 0 ? .5 * Math.exp(-t0 * 1.6) * (1 - smooth(.9, 1, k)) : 0; U.uOnda2[0] = xf; U.uOnda2[1] = zf; U.uOnda2[2] = Math.max(0, t1) * .95; U.uOnda2[3] = on_ && t1 > 0 ? .5 * Math.exp(-t1 * 1.6) * (1 - smooth(.93, 1, k)) : 0;
    const g = gotaM.u; g.uSale[0] = P0[0]; g.uSale[1] = P0[1]; g.uSale[2] = t0; g.uSale[3] = on_ ? 1 : 0; g.uCae[0] = xf; g.uCae[1] = zf; g.uCae[2] = t1; g.uCae[3] = on_ ? 1 : 0;
    for (let i = 0; i < 2; i++) { const t = i ? t1 : t0, c = coronas[i]; c.visible = on_ && t > 0 && t < .46; const w = c.u.uCor; w[0] = i ? xf : P0[0]; w[1] = i ? zf : P0[1]; w[2] = t; w[3] = 1; }
  }

  // ---- luz: una lámpara cálida rasante que sigue a la cámara (siempre con la misma dirección), relleno frío y velas ----
  const DL = 60, KC = [3.3 * .36, 2.25 * .36, 1.28 * .36], llave = { pos: [0, 0, 0], target: [0, 0, 0], color: [3.3 * .36, 2.25 * .36, 1.28 * .36], angle: 9, soft: .75, size: 2.2, shadow: true, focus: { c: [0, 0, 0], r: 5 } };
  const frio = { pos: [40, 22, 30], target: [0, 0, 0], color: [.035, .055, .095], angle: 40, soft: .6, size: 8 };
  const look = {
    lights: [llave, frio], points: velas.filter((_, i) => i % 3 === 0).map(([x, z, h]) => ({ pos: [x, h + .25, z], color: [1.5, .78, .30], radius: 10, soft: .12 })).concat(luzPez), halos: velas.filter((_, i) => i % 3 === 2).map(([x, z, h]) => ({ pos: [x, h + .15, z], color: [.050, .026, .010], radius: .6 })),
    fog: { color: [.010, .0068, .0050], density: .008, falloff: .10, base: 0 }, ambient: [.010, .009, .010], envSpec: 1, envDiff: .75,
    post: { exposure: .9, bloom: .035, streak: .0, vignette: .30, contrast: .55, sat: .98, tint: [.97, 1, 1.05], lift: [.001, .001, .002], grain: .020, sharpen: .15, ao: .9, aoRadius: .12, contacto: [.08, .7], rebote: .7, aoSombra: .5, pelicula: 1 },
    clear: [.0045, .0032, .0028], capture: [-2, 2.2, 1.5], shadowFocus: { c: [0, 0, 0], r: 5 },
  };
  function alumbra(x, z, dist) { const r = clamp(dist * .85, 2.4, 20); for (let i = 0; i < 3; i++) { const c = i === 0 ? x : i === 1 ? 0 : z; llave.target[i] = c; llave.pos[i] = c + LUZ[i] * DL; llave.focus.c[i] = c; look.shadowFocus.c[i] = c; } llave.focus.r = look.shadowFocus.r = r; llave.angle = Math.atan(clamp(dist * 1.6, 5.5, 24) / DL) * 180 / Math.PI; for (let i = 0; i < 3; i++) llave.color[i] = KC[i] * (1 + .30 * smooth(8, 20, dist)); frio.target[0] = x; frio.target[2] = z; frio.pos[0] = x + 40; frio.pos[2] = z + 30; const g = 1 + smooth(7, 24, dist) * 1.2; if (Math.abs(g - gordo) > .01) { gordo = g; for (const n in est) clava(n); } }
  alumbra(-9, -1, 5);

  // ---- cámaras ----
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 34, roll: 0, focus: 5, aperture: .04, near: .08, far: 160 };
  const ejes = (K, j) => [0, 1, 2].map((e) => curve(...K.flatMap((k) => [k[0], k[j][e]])));      // una curva por eje: sin crear arrays en cada fotograma
  const via = (K) => ({ p: ejes(K, 1), o: ejes(K, 2), f: curve(...K.flatMap((k) => [k[0], k[3]])), r: curve(...K.flatMap((k) => [k[0], k[4] || 0])), a: curve(...K.flatMap((k) => [k[0], k[5] || .045])) });
  const vuela = (V, u) => { const p = cam.pos, o = cam.target; for (let i = 0; i < 3; i++) { p[i] = V.p[i](u); o[i] = V.o[i](u); } p[1] = Math.max(p[1], alto(p[0], p[2]) + .25); cam.fov = V.f(u); cam.roll = V.r(u); cam.aperture = V.a(u); const d = Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); cam.focus = d; alumbra(o[0], o[2], d); return cam; };
  const JAIME = via([
    [0, [-12.9, .85, -.35], [-11.25, .10, -2.75], 33, -.02], [1.2, [-12.0, 1.0, .15], [-10.6, .08, -2.3], 33, .02], [2.1, [-9.55, .80, 1.30], [-8.50, .13, -.50], 34, .035], [3.05, [-7.25, .92, 2.70], [-7.70, .06, .10], 33, .02], [3.7, [-7.55, 1.0, 2.95], [-7.85, .06, .05], 33, .0],
    [5, [-9.35, 1.15, 2.95], [-10.85, .10, .35], 34, -.05], [5.7, [-9.85, 1.35, 3.0], [-10.95, .10, .05], 34, -.02], [7.2, [-9.75, 2.45, 2.0], [-10.0, .05, -2.0], 38, 0], [11, [-9.35, 2.25, 1.35], [-9.95, .05, -2.35], 38, .015]]);
  const IMPERIO = via([
    [0, [-6.4, 1.25, 2.6], [-3.4, .1, .1], 34, .04], [1.2, [-2.75, 1.35, 2.75], [-1.45, .08, -.25], 35, .03], [2.3, [2.2, 1.35, 5.35], [3.35, .06, 2.55], 36, -.01], [3.2, [4.7, 2.0, 3.2], [5.1, .08, -.6], 38, .03],
    [4.2, [13.95, 1.02, 4.25], [12.75, .10, 1.55], 35, -.03], [4.65, [13.7, 1.22, 4.45], [12.5, .08, 1.5], 35, -.02], [5.4, [8.6, 6.2, 10.0], [6.4, 0, .9], 39, -.01], [6.25, [1.2, 12.2, 15.6], [.8, 0, .5], 43, 0], [7, [.55, 12.9, 16.3], [.45, 0, .45], 43, 0]]);
  const PEZ = via([[0, [-1.95, .36, 1.75], [1.3, .47, 2.35], 34, .02], [2.6, [-1.80, .50, 2.05], [1.2, .44, 2.70], 34, -.02]]);
  const cams = {
    jaime(u) { barcos(clamp((u + .9) / 4.6) + Math.max(0, u - 3.7) * .1); return vuela(JAIME, u); },
    imperio(u) { return vuela(IMPERIO, u); },
    pez(u) { return vuela(PEZ, u); },
  };
  const shotTimes = { jaime: { aragon: .4, mallorca: 3.2, menorca: 3.4, valencia: 5.2, cataluna: 8, final: 11 }, imperio: { cerdena: 1.2, sicilia: 2.3, napoles: 3.2, atenas: 4.4, final: 6.4 } };

  // luz(x, z, distancia): para cámaras ajenas a cams, lleva la lámpara y su sombra adonde se mira
  const sis = { root, look, set, cams, marks, pinPos, shotTimes, pez, barcos, luz: alumbra, alto, enMapa,
    update(t) { tNow = t; const f = 1 + .05 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + .03 * Math.sin(t * 17); pieza.u.uBrillo = 34 * f; if (kNav > 0) barcos(kNav); } };
  return sis;
}
