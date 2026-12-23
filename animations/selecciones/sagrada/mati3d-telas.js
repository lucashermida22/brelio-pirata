// La ropa del Mati 3D: assets/mati3d-ropa.pack (tools/mati3d_telas.py) con telas dibujadas a tinta, pero con hilo, costura y pliegue.
//   const R = await ropa(E, { com, sol, stand })   R.meshes van al crew de Mati; R.mats, a sus materiales
//   R.actualiza(pose, indice)                      una vez por fotograma: cuánto doblan rodillas, caderas y hombros, para los pliegues
// De dónde sale cada cosa:
//   · los pliegues de reposo son una simulación de tela guardada en la malla (Müller y Chentanez 2010, «Wrinkle Meshes»)
//   · los que aparecen al doblarse son el pandeo en rombos de un tubo de tela comprimido (Decaudin y otros 2006, «Virtual Garments»), aquí con una fórmula
//   · la pelusa del algodón brilla a contraluz: distribución «Charlie» (Estevez y Kulla 2017, «Production Friendly Microfacet Sheen BRDF»)
//   · el hilo se ve a cualquier distancia: la escala del dibujo se elige por el tamaño del píxel (Praun y otros 2001, «Real-Time Hatching»)
//   · relieve sin tangentes: Mikkelsen 2010, «Bump Mapping Unparametrized Surfaces on the GPU»
const URL_ = new URL('../assets/mati3d-ropa.pack', import.meta.url).href;

// pliegues que dependen de la postura. p: punto en reposo (m, pies en y = 0). Devuelve metros hacia fuera
const PLIEGUES = `
float tubo(float d,float a,float paso){ return .5+.5*cos(6.2832*d/paso+1.5*sin(a*2.)+.8*sin(a*3.+1.)); }
float pliegue(vec3 p){
 int k=p.x>0.?0:1; float sx=abs(p.x),h=0.; vec2 q=vec2(sx-.150,p.z-.006); float a=atan(q.x,q.y);
 float ro=uDobla[k],ca=uDobla[2+k]; float dy=p.y-.605;
 h+=ro*.013*exp(-dy*dy/.0121)*smoothstep(.35,-.75,cos(a))*tubo(dy,a,.044);                               // corva
 h+=ro*.005*exp(-dy*dy/.03)*smoothstep(.0,.8,abs(sin(a)))*tubo(dy+.35*q.y,a,.060);                      // lados de la rodilla
 float t=(p.y-1.005)-.55*(sx-.12); h+=ca*.012*exp(-t*t/.0072)*smoothstep(.0,.09,p.z)*tubo(t,sx*9.,.046);  // ingle
 return h; }
`;
const GLSL = `
uniform float uDobla[6];
${PLIEGUES}
#ifdef FRAG
float px;      // metros de tela que ocupa un píxel
vec3 relieve(vec3 N,vec2 g){ vec3 x=dFdx(vWP),y=dFdy(vWP),a=cross(y,N),b=cross(N,x); float d=dot(x,a); return normalize(abs(d)*N-sign(d)*(g.x*a+g.y*b)); }
// tafetán (lino): 0..1 de luz de hilo en q (metros), con el hilo de grosor p. Hilos irregulares, como los de verdad
float tafetan(vec2 q,float p){ vec2 u=q/p,i=floor(u),f=fract(u)-.5; vec2 gr=vec2(.80+.35*hash21(vec2(i.x,3.)),.80+.35*hash21(vec2(7.,i.y))); float c=mod(i.x+i.y,2.); float ur=(1.-pow(min(abs(f.x)*2./gr.x,1.),2.))*(.55+.45*cos(f.y*3.1416)),tr=(1.-pow(min(abs(f.y)*2./gr.y,1.),2.))*(.55+.45*cos(f.x*3.1416)); return c<.5?max(ur,tr*.45):max(tr,ur*.45); }
// punto de camiseta: columnas de uves
float punto(vec2 q,float p){ vec2 u=vec2(q.x/p,q.y/(p*.8)); float f=fract(u.x)-.5; float v=fract(u.y+abs(f)*1.1); return (1.-pow(abs(v-.5)*2.,3.))*smoothstep(.0,.16,abs(f))*smoothstep(.5,.36,abs(f)); }
float asarga(vec2 q,float p){ return .5+.5*sin(6.2832*(q.x+q.y)/p); }
// dos escalas del mismo dibujo según el tamaño del píxel. x: valor medio 0, y: cuánto se nota
#define ESCALA(FN,q,base,medio,res) { float e_=max(log2(max(px*5.5,base)/base),0.),n_=floor(e_),t_=e_-n_; res=mix(FN(q,base*exp2(n_)),FN(q,base*exp2(n_+1.)),smoothstep(.3,.9,t_))-medio; res*=1.-.55*smoothstep(1.,4.,e_); }
// pespunte: puntadas a lo largo de l, a distancia d de la línea
float pespunte(float l,float d){ float w=max(.0009,px*.6); return smoothstep(w,w*.35,abs(d))*smoothstep(.16,.24,abs(fract(l/.0070)-.5)*1.+.10); }
#endif
`;
const VERT = (b) => `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ if(aUV2.x>=1.&&aUV2.x<1.9) P+=N*pliegue(aPos); ${b ? 'P+=N*uGrueso*aCol.a*1.275;' : ''} }`;
const SURF = `void surf(inout Surface s){ gDir=1.; int z=int(vCol.r*255./16.+.5),g=int(vUV2.x+.001); float borde=(vUV2.x-float(g))*.5; vec3 N=normalize(vN),V=normalize(uCam-vWP); bool dentro=!gl_FrontFacing; if(dentro) N=-N;
 // entre: con las piernas abiertas, la sombra guardada en reposo (piernas juntas) parecería una mancha en la entrepierna
 vec3 li=uClaro[z].rgb,os=uOscuro[z].rgb,tin=uClaro[10].rgb,c; vec2 uv=vUV; px=max(length(fwidth(vOP))*.7,1e-6); float entre=z==2?smoothstep(.16,.07,abs(vOP.x))*smoothstep(.62,.80,vOP.y)*smoothstep(1.06,.99,vOP.y):0.,ao=mix(vCol.g,1.,entre),val=(vCol.b-.5)*2.;
 if(g==1){ float h=pliegue(vOP),hx=pliegue(vOP+dFdx(vOP)),hy=pliegue(vOP+dFdy(vOP)); N=relieve(N,vec2(hx-h,hy-h)); val+=smoothstep(.004,.0,h)*0.; }
 // tejido: hilo (−..+) y mancha larga de hilos gruesos
 float hilo=0.,veta=0.; vec2 q=uv;
 if(g==1){ q.x=fract(uv.x*.5)*2.*.95; ESCALA(tafetan,q,.0016,.62,hilo) veta=noise(vec2(q.x/.0045,q.y/.055))+noise(vec2(q.x/.060,q.y/.0040))-1.; }
 else if(g==0){ ESCALA(punto,q,.0021,.45,hilo) veta=(noise(vec3(vOP*70.))-.5)*.6; }
 else if(g==3){ ESCALA(asarga,q,.0028,.5,hilo) hilo*=.6; }
 else if(g==8){ hilo=.5*sin(6.2832*uv.x/max(.0032,px*3.))*(1.-smoothstep(.0011,.0026,px)); }
 else if(g==2) { hilo=(noise(uv*vec2(900.,60.))-.5)*.5*(1.-smoothstep(.0006,.0016,px)); }
 else if(g==7) { hilo=(noise(vOP*900.)-.5)*(1.-smoothstep(.0004,.0014,px)); }
 float d=dot(N,uSol)*.5+.5+.22*entre,nv=max(dot(N,V),0.),r=dot(reflect(-V,N),normalize(uSol+vec3(0.,.4,0.))); float hu=smoothstep(.10,.85,ao);
 float m=d*mix(.52,1.,hu)-(g==1?.34:.16)*max(val,0.)+.05*max(-val,0.);
 if(g==1){       // lino: tres tonos lavados, borde de sombra que se deshilacha con el hilo, y tinta en el fondo de los pliegues
  float mm=m+hilo*.045+veta*.045,e=max(fwidth(m),.006)+.012; vec3 me=mix(os,li,.62); c=mix(os,me,smoothstep(.46-e,.46+e,mm)); c=mix(c,li,smoothstep(.625-e*1.6,.625+e*1.6,mm)); c=mix(c,vec3(1.)*max(li.r,max(li.g,li.b)),smoothstep(.86,.90,mm)*.55);
  c=mix(c,os*.62,smoothstep(.30,.18,mm)); c*=1.+hilo*.20+veta*.085; c*=mix(.80,1.,smoothstep(.0,.35,ao));
  float si=uv.x>1.5?uv.x-2.:uv.x,cl=abs(si-.5)*.95; float y=uv.y;
  float cos_=smoothstep(max(.0012,px),.0,cl)*.8; float pe=pespunte(y,cl-.006); // costado
  float arr=step(.93,y); float bra=min(si,1.-si)*.62; cos_=max(cos_,arr*step(si,.5)*smoothstep(max(.0012,px),.0,abs(bra-.001))*.7); pe=max(pe,arr*step(si,.5)*pespunte(y,bra-.030));
  vec2 A=vec2(.285,1.135),B=vec2(.455,.985),D=B-A; float k=clamp(dot(vec2(si,y)-A,D)/dot(D,D),0.,1.); vec2 R=(vec2(si,y)-A-D*k)*vec2(.72,1.); float bo=length(R)*sign(D.x*(y-A.y)-D.y*(si-A.x)); cos_=max(cos_,smoothstep(max(.0022,px*1.3),.0006,abs(bo))); pe=max(pe,max(pespunte(k*.21,bo+.007),pespunte(k*.21,bo+.012))*step(.02,k)*step(k,.98)); c*=1.-.25*smoothstep(.014,.0,bo)*step(0.,bo);
  pe=max(pe,pespunte(q.x,borde-.022)); c*=1.-.16*smoothstep(.004,.0,abs(borde-.0235)); c=mix(c,tin,smoothstep(max(.0010,px*.8),.0,abs(borde-.0245))*.35);
  c=mix(c,os*.75,cos_*.75); c=mix(c,mix(os,li,.35),pe*.75);
 } else if(g==0||g==3){      // algodón negro mate y lona: casi sin luz de frente; la pelusa se enciende en los cantos y en las crestas
  vec3 H=normalize(uSol+V); float sh=pow(clamp(1.-pow(max(dot(N,H),0.),2.),0.,1.),1.6)*(d*1.3); float ri=pow(1.-nv,2.2);
  float mm=m+hilo*.05+veta*.05,e=max(fwidth(m),.006)+.010; vec3 al=li*1.45+vec3(.012,.011,.013); li=mix(os,mix(li,vec3(dot(li,vec3(.33))),.45),.42); c=mix(os,li,smoothstep(.50-e,.50+e,mm)); c=mix(c,mix(li,al,.55),smoothstep(.70-e*2.,.70+e*2.,mm-.02+max(-val,0.)*.10)); c=mix(c,al,smoothstep(.40,.48,(ri*(.35+d)+sh*.10)*mix(.4,1.,hu)+hilo*.05));
  c=mix(c,al,smoothstep(.45,.80,-val)*smoothstep(.45,.62,d)*.55); c*=1.+hilo*(g==0?.55:.45)+veta*.18; c=mix(c,os*.35,smoothstep(.35,.85,val)*.85);
  if(g==0){ float an=vUV2.y; if(an>-.19){ c=mix(c,os*.25,smoothstep(max(.0016,px),.0,abs(an))*.9); c=mix(c,al*1.1,pespunte(q.x,an+.005)*.55); } c=mix(c,os*.3,smoothstep(max(.0012,px*.8),.0,abs(borde-.0215))*.7); c=mix(c,al*1.2,max(pespunte(q.x,borde-.0165),pespunte(q.x,borde-.0130))*.6); if(dentro) c=os*(.8+hilo*.4); }
  else c=mix(c,uClaro[3].rgb*.75,pespunte(uv.x+uv.y,borde-.0135)*.9);
 } else if(g==4){     // forro de seda: brillo ancho, dibujo tejido de aletas
  vec2 u=vec2(uv.x,uv.y)/.030; float f=floor(u.y); u.x+=.5*mod(f,2.); vec2 w=fract(u)-.5; float al=step(abs(w.x+w.y*.25-.05*sin(w.y*6.)),.26-(w.y+.28)*.42)*step(-.28,w.y)*step(w.y,.32); float br=smoothstep(.35,.75,abs(r)); float mm=m+al*.10*(br*2.-.6); c=mix(os,li,smoothstep(.40,.46,mm)); c=mix(c,li*1.7+.03,smoothstep(.62,.68,br*.6+al*.16)*.8); c=mix(c,mix(os,li,.5),al*.35); c*=mix(.55,1.,hu);
 } else if(g==2){     // cuero: grano, lomo brillante y doble pespunte dorado
  float a=abs(fract(uv.y+.25)-.5),t=sin(uv.y*6.2832); c=mix(os,li,smoothstep(.50,.53,m+hilo*.12)); c=mix(c,li*3.2+vec3(.03,.03,.05),smoothstep(.70,.74,r+hilo*.12)); vec2 k=vec2(cos(uv.y*6.2832),sin(uv.y*6.2832)); float al=k.y*.023; c=mix(c,uClaro[3].rgb*.85,(pespunte(uv.x,al-.0165)+pespunte(uv.x,al+.0165))*.95); c*=mix(.6,1.,hu);
 } else if(g==5){     // cordón de oro trenzado
  float t=uv.x/.0135+uv.y*2.,f=fract(t)-.5; float som=smoothstep(.5,.30,abs(f)); vec3 T=normalize(cross(N,vec3(0.,1.,.01))); vec3 M=normalize(N+T*f*1.5); float mm=dot(M,uSol)*.5+.5,rr=dot(reflect(-V,M),normalize(uSol+vec3(0.,.4,0.))); float le=1.-smoothstep(.003,.008,px); c=mix(os,li,smoothstep(.48,.52,mix(m,mm,le))); c=mix(c,vec3(1.,.98,.86)*max(li.r,.6),smoothstep(.70,.75,mix(r,rr,le))); c=mix(c,os*.35,(1.-som)*le*.85); c*=1.+.12*le*sin(uv.x*4200.+uv.y*30.)*(1.-smoothstep(.0004,.001,px));
 } else if(z==3){ c=mix(os,li,smoothstep(.49,.51,m)); c=mix(c,vec3(1.,.98,.86)*max(li.r,.6),smoothstep(.72,.76,r)); c=mix(c,os*.5,smoothstep(.12,.06,abs(r+.05))); }
 else if(g==7||g==8){ c=mix(os,li,smoothstep(.49,.53,m+hilo*.14)); c=mix(c,li*2.6+.01,smoothstep(.80,.85,d+hilo*.10)*.8); c*=1.+hilo*.6; if(g==8) c=mix(c,uClaro[3].rgb*.7,smoothstep(.10,.04,abs(abs(fract(uv.y)-.25)-.0))*0.); }
 else { c=mix(os,li,step(.5,m)); c=mix(c,li*2.4,smoothstep(.72,.76,r)*.7); }
 // tinta: el fondo de cada pliegue, y trama que sigue el hilo de la tela
 if(g==1){ float f=smoothstep(.55,.80,val+.25*(1.-hu))*smoothstep(.75,.45,d); c=mix(c,tin,f*.75); float hondo=smoothstep(.45,.20,m),w=max(px*2./.0105,.02),ray=abs(fract((q.y+q.x*.55)/.0105+.10*veta)-.5)*2.,tr=1.-smoothstep(hondo*.55-w,hondo*.55+w,ray); c=mix(c,tin,tr*uTrama*step(.02,hondo)*(1.-smoothstep(.5,1.2,w))*.62); if(dentro) c=os*.6; }
 if(uLuzOro>0.){ float f=pow(1.-nv,2.); c=c*(1.+uLuzOro*.6)+uClaro[3].rgb*f*uLuzOro*1.4; }
 s.albedo=c*uBrillo; }`;

// para el colmillo y lo poco negro o blanco que queda en la malla del cuerpo
export const TELA = `
void tela(int z,inout vec3 c,vec3 N,vec3 V,vec3 li,vec3 os,vec3 tin,float m,float corte,float ao){ if(z==2){ float e=max(fwidth(m),.004); c=mix(c,vec3(1.),smoothstep(.90-e,.90+e,m)*.7); } }`;
export async function ropa(E, { com, sol, stand = false, tinta }) {
  const PR = await E.pack(URL_), dobla = new Float32Array(6), u = { ...com, uSol: sol, uTrama: 1, uLuzOro: stand ? 1 : 0, uDobla: dobla };
  const mat = E.mat({ name: 'mati3d-ropa', unlit: true, side: 'double', glsl: GLSL, vert: VERT(false), surf: SURF, uniforms: u }), borde = E.mat({ name: 'mati3d-ropa-tinta', unlit: true, side: 'back', cast: false, glsl: 'uniform float uDobla[6];\n' + PLIEGUES, vert: VERT(true), surf: tinta, uniforms: { ...com, uGrueso: .003, uDobla: dobla } });
  // ángulo entre dos huesos: la pose guarda el giro de cada uno respecto al reposo
  const giro = (X, a, b) => { const p = a * 8, q = b * 8; return 2 * Math.acos(Math.min(1, Math.abs(X[p] * X[q] + X[p + 1] * X[q + 1] + X[p + 2] * X[q + 2] + X[p + 3] * X[q + 3]))); }, tope = (a, d, h) => Math.min(1, Math.max(0, (a - d) / (h - d)));
  return { mats: [mat, borde], mat, meshes: [{ geo: PR.geo.ropa, mat }, { geo: PR.geo.ropa, mat: borde }], actualiza(X, I) { ['L', 'R'].forEach((S, k) => { dobla[k] = tope(giro(X, I[S + ' Thigh'], I[S + ' Calf']), .12, 1.5); dobla[2 + k] = tope(giro(X, I.Pelvis, I[S + ' Thigh']), .15, 1.4); dobla[4 + k] = tope(giro(X, I.Spine2, I[S + ' UpperArm']), .3, 1.8); }); } };
}
