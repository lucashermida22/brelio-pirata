// Todas las luces sueltas de la ciudad con un solo material aditivo: faros y pilotos del tráfico, estelas de la carrera, sirenas y farolas.
// El tipo va en el rojo del vértice: 1-2 charcos de faros · 3-4 faro y piloto · 11-15 estelas · 20-23 sirenas · 30 farola.
import { GLSL, RONDA } from './plano.js';

// Dónde está cada vehículo, resuelto en la GPU. Familia = entero de iData.w más el verde del vértice:
// 0 aparcado · 1 policía · 2 taxi · 3 muscle · 4 tuneado · 5 avenida · 6/7 ronda (en un sentido y en el otro) · 8 calle
export const RUTA = GLSL + `
uniform float uBrillo; uniform vec3 uCarrera; // carrera: ángulo de salida, segundo de salida y velocidad
float cFam(vec4 I,vec4 c){ return floor(I.w+.001)+floor(c.g*255.+.5); }
#ifdef VERTEX
void cRuta(float k,inout vec3 P,inout vec3 N){
  if(k<2.5) return;
  if(k<4.5){ float q=k-3., R=${RONDA}.+1.75-3.5*q, d=q*1.7, t=uTime, a=uCarrera.x-((t-uCarrera.y)*uCarrera.z+sin(t*1.15+d)*2.4)/${RONDA}., h=atan(sin(a),-cos(a))+sin(t*1.7+d*2.)*.035, c=cos(h), s=sin(h);
    P=vec3(cos(a)*R+c*P.x+s*P.z,P.y-.33,sin(a)*R-s*P.x+c*P.z); N=vec3(c*N.x+s*N.z,N.y,c*N.z-s*N.x); }
  else if(k>5.5&&k<7.5){ float R=iData.x, a=iData.y*6.28318+uTime*iData.z/R; vec2 e=vec2(cos(a),sin(a)); vec3 f=vec3(-e.y,0.,e.x)*(k<6.5?1.:-1.), der=vec3(-f.z,0.,f.x);
    float y=P.y+cNivel(R)+.02; P=vec3(e.x*R,0.,e.y*R)+f*P.z-der*P.x; P.y=y; N=f*N.z-der*N.x+vec3(0.,N.y,0.); }
  else { float u=fract(iData.y+uTime*iData.z/iData.x), b=min(u,1.-u)*iData.x; P.z+=u*iData.x; P.y+=cNivel(length((iMat*vec4(P,1.)).xz))+(k<5.5?.02:.32)-(b<3.?30.:0.); }
}
// abre un cartelito de radio r de cara a la cámara y lo adelanta f metros
vec3 cCartel(vec3 P,vec2 e,float r,float f){ vec3 C=normalize(transpose(mat3(iMat))*(uCam-iMat[3].xyz)-P), a=normalize(cross(vec3(0.,1.,0.),C)); return P+(a*e.x+cross(C,a)*e.y)*r+C*f; }
#endif
`;
export const U_RUTA = c => ({ uBrillo: 1, uCarrera: [c.a0 * Math.PI / 180, c.t0, c.v] });

export const matLuces = (E, c) => E.mat({ name: 'luces', unlit: true, blend: 'add', depthWrite: false, side: 'double', cast: false, uniforms: U_RUTA(c), glsl: RUTA + `
float cSir(float t,float f){ float x=fract(t*1.9+f); return step(x,.07)+step(.13,x)*step(x,.20)+step(.26,x)*step(x,.33); }`,
  vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ float k=floor(aCol.r*255.+.5);
    if(k>29.){ P=cCartel(P,uv,max(.55,length(uCam-iMat[3].xyz)*.00135),.6); return; }
    if(k>19.){ if(k==22.) P=cCartel(P,uv,2.4,.4); return; }
    float fa=cFam(iData,aCol);
    if(k>10.){ vec3 o=vec3(0.), n=o; cRuta(fa,o,n); float d=length(uCam-o); if(k==11.) P.x=sign(P.x)*.7+uv.x*max(.1,d*.0032); if(k==14.) P.x*=max(1.,d*.004); P.x+=P.z*P.z/584.; cRuta(fa,P,N); return; }
    cRuta(fa,P,N); if(k>2.5){ float d=length(transpose(mat3(iMat))*(uCam-iMat[3].xyz)-P); P=cCartel(P,uv,k<3.5?max(.30,d*.00125):max(.24,d*.0010),.5); } }`,
  surf: `void surf(inout Surface s){ float k=floor(vCol.r*255.+.5), dist=length(uCam-vWP); vec2 q=vUV; vec3 c; s.alpha=1.; s.emissive=vec3(0.);
    if(k>29.) c=mix(cSodio*1.15,cLed,vInst.x)*max(exp(-dot(q,q)*4.2)-.015,0.)*5.5/(1.+pow(dist*.0011,2.));
    else if(k>19.){ float f=vInst.x*7., a=cSir(uTime,f), b=cSir(uTime,f+.5), r=length(q); c=vec3(.02,.16,1.)*(k<20.5?a*34.+.3:k<21.5?b*34.+.3:k<22.5?(a+b)*(exp(-r*r*9.)*2.6+exp(-r*3.)*.35)*smoothstep(1.,.6,r):(a+b)*.32*exp(-r*r*5.)); }
    else if(k>10.){ vec3 ne=vCol.g<.002?vec3(1.,.08,.75):vec3(.06,.75,1.); float e=exp(-q.x*q.x*4.), v=q.y; k-=10.; c=k>4.5?ne*7.*exp(-dot(q,q)*3.2):k<1.5?mix(vec3(1.,.05,.03),ne,smoothstep(0.,.12,v))*13.*e*pow(1.-v,1.3):k<2.5?mix(vec3(.25,.5,1.),vec3(1.,.35,.9),v)*9.*e*(1.-v)*(.6+.4*sin(uTime*90.+v*9.)):k<3.5?vec3(1.,.93,.8)*.55*e*pow(1.-v,2.)*smoothstep(0.,.08,v):ne*2.6*e*pow(1.-v,1.4); }
    else if(k<1.5) c=vec3(1.,.90,.74)*.20*exp(-q.x*q.x*3.)*smoothstep(0.,.12,q.y)*pow(1.-q.y,1.6);
    else if(k<2.5) c=vec3(1.,.03,.01)*.075*exp(-q.x*q.x*3.)*(1.-q.y);
    else { float m=max(exp(-dot(q,q)*3.6)-.027,0.)/(1.+pow(dist*.0016,2.)), f=dot(normalize(uCam-vWP),normalize(vN)); c=k<3.5?vec3(1.,.92,.80)*(9.*pow(max(f,0.),2.)+.22)*m:vec3(1.,.035,.015)*(3.6*max(-f,0.)+.14)*m; }
    s.albedo=c*uBrillo; }` });
