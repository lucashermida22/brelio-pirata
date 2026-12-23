// Shaders del motor. Referencias (ver docs/MOTOR-SELECCIONES.md): GGX/Smith/Schlick y tejido «Charlie» (Filament),
// env-BRDF analítica (Karis 2014), PCSS (Fernando 2005), halo de luz en niebla (Sun 2005), bloom y TAA (Jimenez 2014, Karis 2014).
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube; precision highp sampler2DArray; precision highp sampler2DArrayShadow;
#define PI 3.14159265
`;
export const LIB = `
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float hash31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 s2l(vec3 c){ return pow(max(c,vec3(0.)),vec3(2.2)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
`;

export const VERT = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUV; layout(location=3) in vec2 aUV2; layout(location=4) in vec4 aCol;
#ifdef SKIN
layout(location=5) in uvec4 aJ; layout(location=6) in vec4 aW; layout(location=12) in vec4 iAnim; uniform sampler2D uBones;
#endif
#ifdef INST
layout(location=7) in mat4 iMat;
#else
const mat4 iMat=mat4(1.);
#endif
#ifdef INSTD
layout(location=11) in vec4 iData;
#else
const vec4 iData=vec4(0.);
#endif
uniform mat4 uVP,uVPn,uVPp,uModel,uModelP; uniform float uTimeC,uTimeP; uniform vec3 uCam;
float uTime;
out vec3 vWP; out vec3 vOP; out vec3 vN; out vec2 vUV; out vec2 vUV2; out vec4 vCol; flat out vec4 vInst; out vec4 vCur; out vec4 vPrv;
/*USER_UNIFORMS*/
/*USER_GLSL*/
/*USER_VERT*/
#ifdef SKIN
void bone(float row,uint j,out vec4 q,out vec3 t){ int y=int(row); float f=row-float(y); int x=int(j)*2; vec4 a=texelFetch(uBones,ivec2(x,y),0); vec3 ta=texelFetch(uBones,ivec2(x+1,y),0).xyz;
  vec4 b=texelFetch(uBones,ivec2(x,y+1),0); vec3 tb=texelFetch(uBones,ivec2(x+1,y+1),0).xyz; if(dot(a,b)<0.) b=-b; q=normalize(mix(a,b,f)); t=mix(ta,tb,f); }
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void skin(inout vec3 P,inout vec3 N){ vec3 p=vec3(0.),n=vec3(0.);
  for(int i=0;i<4;i++){ float w=aW[i]; if(w<=0.) continue; vec4 q; vec3 t; bone(iAnim.x,aJ[i],q,t); if(iAnim.z>0.){ vec4 q2; vec3 t2; bone(iAnim.y,aJ[i],q2,t2); if(dot(q,q2)<0.) q2=-q2; vec3 c=texelFetch(uBones,ivec2(int(aJ[i])*2+1,textureSize(uBones,0).y-1),0).xyz,j=mix(qrot(q,c)+t,qrot(q2,c)+t2,iAnim.z); q=normalize(mix(q,q2,iAnim.z)); t=j-qrot(q,c); } p+=w*(qrot(q,P)+t); n+=w*qrot(q,N); }
  P=p; N=n; }
#endif
void main(){
  uTime=uTimeC; vec3 P=aPos,N=aNrm; vec2 uv=aUV;
#ifdef HAS_VERT
  vert(P,N,uv);
#endif
  vOP=aPos;
#ifdef SKIN
  if(iAnim.w<.5){ gl_Position=vec4(0.,0.,-2.,1.); return; }
  skin(P,N);
#endif
  mat4 M=uModel*iMat; vec4 w=M*vec4(P,1.); vWP=w.xyz; mat3 m=mat3(M); vN=m*(N/max(vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])),vec3(1e-9)));
  vUV=uv; vUV2=aUV2; vCol=aCol; vInst=iData; gl_Position=uVP*w;
#ifndef DEPTH
  vCur=uVPn*w;
#ifdef MOVES
  uTime=uTimeP; vec3 P2=aPos,N2=aNrm; vec2 u2=aUV; vert(P2,N2,u2);
#ifdef SKIN
  skin(P2,N2);
#endif
  vPrv=uVPp*(uModelP*iMat*vec4(P2,1.));
#else
  vPrv=uVPp*(uModelP*iMat*vec4(P,1.));
#endif
#endif
}`;

export const FRAG_COMMON = `
in vec3 vWP; in vec3 vOP; in vec3 vN; in vec2 vUV; in vec2 vUV2; in vec4 vCol; flat in vec4 vInst; in vec4 vCur; in vec4 vPrv;
layout(location=0) out vec4 oCol; layout(location=1) out vec2 oVel;
uniform float uTimeC; uniform vec3 uCam; uniform vec4 uColor; uniform vec4 uPBR; /*rough,metal,normalScale,alphaTest*/ uniform vec3 uEmis; uniform vec4 uRes; uniform float uFrame;
#define uTime uTimeC
struct Surface{ vec3 albedo; float rough; float metal; vec3 normal; vec3 emissive; float alpha; float ao; float sheen; float sss; float clear; };
uniform sampler2D uMap,uNormalMap,uOrm,uEmisMap; uniform sampler2D uLinZ;
vec3 perturb(vec3 n,vec3 wp,vec2 uv,vec3 tn){ vec3 q0=dFdx(wp),q1=dFdy(wp); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,n),b=cross(n,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return normalize(T*k*tn.x+B*k*tn.y+n*tn.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float gDir=0.;      // qué parte de la luz de este píxel es sol directo (0–1); la usan la sombra de contacto y la oclusión. Un material unlit puede ponerla en surf
// sol sin tapar en un punto (0–1), para materiales unlit que se iluminan solos: hace falta defines: { SOMBRA: 1 }
// solVis1: lo mismo con una sola muestra, para recorrer rayos de luz en el aire
#if defined(SOMBRA)&&!defined(DEPTH)
float solVis(vec3 wp,vec3 n); float solVis1(vec3 wp);
#else
float solVis(vec3 wp,vec3 n){ return 1.; } float solVis1(vec3 wp){ return 1.; }
#endif
vec3 gTinte=vec3(1.);   // color que toma el primer foco en este píxel (el sol a través de una vidriera); se pone en surf
float gAmb=1.;          // cuánta luz ambiente general recibe; 0 si el material ya trae la suya cocida
// partículas y humo: distancia (m) hasta lo que hay detrás, suavizada
float soft(float m){ return clamp((texture(uLinZ,gl_FragCoord.xy*uRes.zw).r-1./gl_FragCoord.w)/m,0.,1.); }
/*USER_UNIFORMS*/
/*USER_GLSL*/
/*USER_SURF*/
Surface makeSurface(){
  Surface s; s.albedo=uColor.rgb; s.alpha=uColor.a; s.rough=uPBR.x; s.metal=uPBR.y; s.emissive=uEmis; s.ao=1.; s.sheen=0.; s.sss=0.; s.clear=0.;
#ifdef MAP
  vec4 t=texture(uMap,vUV); s.albedo*=t.rgb; s.alpha*=t.a;
#endif
#ifdef VCOL
  s.albedo*=vCol.rgb; s.ao*=vCol.a;
#endif
#ifdef ORM
  vec3 o=texture(uOrm,vUV).rgb; s.ao*=o.r; s.rough*=o.g; s.metal*=o.b;
#endif
#ifdef EMAP
  s.emissive*=texture(uEmisMap,vUV).rgb;
#endif
  vec3 n=normalize(vN);
#ifdef DOUBLE
  if(!gl_FrontFacing) n=-n;
#endif
#ifdef NMAP
  vec3 tn=texture(uNormalMap,vUV).xyz*2.-1.; tn.xy*=uPBR.z; tn.y=-tn.y; n=perturb(n,vWP,vUV,tn);
#endif
  s.normal=n;
#ifdef HAS_SURF
  surf(s);
#endif
  return s;
}
`;
export const FRAG_DEPTH = `void main(){
#ifdef ATEST
  Surface s=makeSurface(); if(s.alpha<uPBR.w) discard;
#endif
}`;

export const LIGHT = `
#define NS 8
#define NP 8
uniform vec4 uSP[NS]; uniform vec4 uSD[NS]; uniform vec4 uSC[NS]; uniform vec2 uSR[NS]; uniform int uNS; uniform mat4 uSM[4]; uniform vec4 uSF[4];
uniform vec4 uPP[NP]; uniform vec4 uPC[NP]; uniform int uNP;
uniform highp sampler2DArrayShadow uShadow; uniform highp sampler2DArray uShadowD; uniform samplerCube uEnv; uniform samplerCube uIrr; uniform vec3 uEnvI; /*spec,diff,mips*/ uniform vec3 uAmb;
uniform vec4 uFogC; uniform vec4 uFogP; uniform vec4 uGP[6]; uniform vec4 uGC[6]; uniform int uNG;
const vec2 VD[8]=vec2[8](vec2(.17678,0.),vec2(-.2258,.2068),vec2(.0345,-.3937),vec2(.2843,.3712),vec2(-.5231,-.0927),vec2(.4954,-.3143),vec2(-.1655,.6155),vec2(-.3152,-.6076));
float shadow(int i,vec3 wp,vec3 n,vec3 L){
  vec4 F=uSF[i]; if(dot(wp-F.xyz,wp-F.xyz)>F.w*F.w*1.02) return 1.;
  vec4 c=uSM[i]*vec4(wp+n*(.012+.03*(1.-max(dot(n,L),0.)))*F.w*.12,1.); vec3 p=c.xyz/c.w*.5+.5; if(any(lessThan(p.xy,vec2(.004)))||any(greaterThan(p.xy,vec2(.996)))||p.z>1.) return 1.;
  float a=6.2832*fract(ign(gl_FragCoord.xy)+uFrame*.618034); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); float px=1./float(textureSize(uShadowD,0).x);
  float bl=0.,nb=0.; for(int k=0;k<8;k+=2){ float d=texture(uShadowD,vec3(p.xy+R*VD[k]*px*9.,float(i))).r; if(d<p.z-.00005){ bl+=d; nb+=1.; } }
  float pen=nb>0.?clamp((p.z-bl/nb)*uSR[i].y,1.2,11.):1.6; float s=0.;
  for(int k=0;k<8;k++) s+=texture(uShadow,vec4(p.xy+R*VD[k]*px*pen*1.4,float(i),p.z-.00003));
  float e=length(wp-F.xyz)/F.w; return mix(s/8.,1.,smoothstep(.85,1.,e)); }
#ifdef SOMBRA
float solVis(vec3 wp,vec3 n){ return uNS>0&&uSP[0].w>=0.?shadow(int(uSP[0].w),wp,n,normalize(uSP[0].xyz-wp)):1.; }
float solVis1(vec3 wp){ if(uNS<1||uSP[0].w<0.) return 1.; int i=int(uSP[0].w); vec4 c=uSM[i]*vec4(wp,1.); vec3 p=c.xyz/c.w*.5+.5; return any(lessThan(p.xy,vec2(.004)))||any(greaterThan(p.xy,vec2(.996)))||p.z>1.?1.:texture(uShadow,vec4(p.xy,float(i),p.z-.00003)); }
#endif
float D_GGX(float nh,float a){ float a2=a*a,f=(nh*a2-nh)*nh+1.; return a2/(PI*f*f+1e-7); }
float V_Smith(float nv,float nl,float a){ float a2=a*a; return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5); }
vec3 envBRDF(vec3 F0,float r,float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04); vec4 q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; vec2 AB=vec2(-1.04,1.04)*a+q.zw; return F0*AB.x+AB.y*clamp(50.*F0.g,0.,1.); }
vec3 lightOne(Surface s,vec3 V,vec3 L,vec3 E,float size,vec3 F0,vec3 diff,float a,float nv){
  float nlr=dot(s.normal,L); vec3 r=vec3(0.);
  if(s.sss>0.){ vec3 w=clamp((nlr+s.sss*vec3(.55,.28,.18))/(1.+s.sss*vec3(.55,.28,.18)),0.,1.); r+=diff*w*E; } else r+=diff*max(nlr,0.)*E;
  float nl=max(nlr,0.); if(nl<=0.) return r;
  vec3 H=normalize(V+L); float nh=max(dot(s.normal,H),0.),vh=max(dot(V,H),0.); float ae=min(1.,a+size); float k=a/ae; k*=k; float f5=pow(1.-vh,5.); vec3 F=F0+(1.-F0)*f5;
  vec3 sp=min(D_GGX(nh,ae)*V_Smith(nv,nl,ae),60.)*k*F*PI;
  if(s.sheen>0.){ float iv=1./.35; float sn=sqrt(1.-nh*nh); float d=(2.+iv)*pow(sn,iv)/(2.*PI); sp+=s.sheen*mix(vec3(1.),s.albedo,.6)*d/(4.*(nl+nv-nl*nv)+.01)*PI*.35; }
  r+=sp*nl*E;
  if(s.clear>0.){ float ac=min(1.,.02+size); float fc=(.04+.96*f5)*s.clear; r=r*(1.-fc)+min(D_GGX(nh,ac)*V_Smith(nv,nl,ac),200.)*pow(.02/ac,2.)*fc*PI*nl*E; }
  return r; }
vec3 shade(Surface s){
  vec3 V=normalize(uCam-vWP); float nv=clamp(abs(dot(s.normal,V)),.02,1.); vec3 dn1=dFdx(s.normal),dn2=dFdy(s.normal); float va=.25*(dot(dn1,dn1)+dot(dn2,dn2)); float r2=s.rough*s.rough; float a=clamp(sqrt(r2*r2+min(2.*va,.18)),.002,1.); float rough=sqrt(a);
  vec3 F0=mix(vec3(.04),s.albedo,s.metal),diff=s.albedo*(1.-s.metal)/1.; vec3 c=vec3(0.);
  for(int i=0;i<uNS;i++){ vec3 L=uSP[i].xyz-vWP; float d2=dot(L,L),d=sqrt(d2); L/=d; float cs=dot(-L,uSD[i].xyz); float att=smoothstep(uSD[i].w,uSC[i].w,cs)*1e4/d2; if(att<=.0005) continue; int si=int(uSP[i].w);
    if(si>=0&&RECEIVE) att*=shadow(si,vWP,normalize(vN),L); if(att>.0005) c+=lightOne(s,V,L,uSC[i].rgb*att*(i==0?gTinte:vec3(1.)),uSR[i].x/(d*3.),F0,diff,a,nv); if(i==0) gDir=lum(c); }
  for(int i=0;i<uNP;i++){ vec3 L=uPP[i].xyz-vWP; float d2=dot(L,L),R=uPP[i].w; if(d2>R*R) continue; float d=sqrt(d2); float w=1.-d2*d2/(R*R*R*R); c+=lightOne(s,V,L/d,uPC[i].rgb*w*w/(d2+uPC[i].w),.02,F0,diff,a,nv); }
  vec3 R=reflect(-V,s.normal); vec3 irr=(texture(uIrr,s.normal).rgb*uEnvI.y+uAmb)*gAmb; float so=clamp(pow(nv+s.ao,exp2(-16.*rough-1.))-1.+s.ao,0.,1.); float hz=clamp(1.+1.2*dot(R,normalize(vN)),0.,1.); so*=hz*hz;
  vec3 spec=envBRDF(F0,rough,nv); c+=diff*irr*s.ao*(1.-spec)+textureLod(uEnv,R,rough*uEnvI.z).rgb*uEnvI.x*spec*so;
  if(s.sheen>0.) c+=irr*s.sheen*pow(1.-nv,3.)*.5*mix(vec3(1.),s.albedo,.6)*s.ao;
  if(s.clear>0.){ float fc=(.04+.96*pow(1.-nv,5.))*s.clear; c=c*(1.-fc)+textureLod(uEnv,R,.12*uEnvI.z).rgb*uEnvI.x*fc*so; }
  c+=s.emissive; gDir=clamp(gDir/max(lum(c),1e-4),0.,1.); return c; }
float fogOD(vec3 ro,vec3 rd,float t){ float b=uFogP.y,k=rd.y*b; float h=uFogP.x*exp(-max(ro.y-uFogP.z,-50.)*b); return h*(abs(k)<1e-4?t:(1.-exp(-clamp(k*t,-30.,80.)))/k); }
vec3 halo(vec3 ro,vec3 rd,float t){ vec3 c=vec3(0.); for(int i=0;i<uNG;i++){ vec3 q=ro-uGP[i].xyz; float b=dot(rd,q),h2=max(dot(q,q)-b*b,0.)+uGP[i].w*uGP[i].w; float s=inversesqrt(h2); c+=uGC[i].rgb*s*(atan((t+b)*s)-atan(b*s)); } return c; }
`;
export const FRAG_MAIN = `
void main(){
  Surface s=makeSurface();
#ifdef ATEST
  if(s.alpha<uPBR.w) discard;
#endif
#ifdef UNLIT
  vec3 c=s.albedo+s.emissive;
#else
  vec3 c=shade(s);
#endif
#ifdef BLEND
  vec3 rd=vWP-uCam; float t=length(rd); float od=fogOD(uCam,rd/t,t); c*=exp(-od);
#ifdef ADD
  c*=s.alpha; oCol=vec4(c,0.);
#else
  c+=uFogC.rgb*(1.-exp(-od)); oCol=vec4(c*s.alpha,s.alpha);
#endif
  oVel=vec2(0.);
#else
  oCol=vec4(min(c,vec3(20000.)),1.-gDir); oVel=(vCur.xy/vCur.w-vPrv.xy/vPrv.w)*.5;
#endif
}`;

export const FSV = `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const F = (body) => `in vec2 uv; layout(location=0) out vec4 o;\n${body}`;

export const LINZ = F(`uniform sampler2D uDepth; uniform vec2 uNF; void main(){ float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy)*DS,0).r*2.-1.; o=vec4(2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)),0.,0.,1.); }`);
// oclusión ambiental por horizontes (idea de GTAO, Jimenez 2016) a media resolución
// con REBOTE, además recoge el color de lo que tapa: una luz indirecta de corto alcance (la tela roja tiñe la hierba)
export const AO = F(`uniform sampler2D uZ;
#ifdef REBOTE
uniform sampler2D uC;
#endif
 uniform vec4 uProj; uniform float uFrame; uniform vec2 uAOP; /*radio m, fuerza*/
vec3 vp(ivec2 q){ ivec2 S=textureSize(uZ,0); q=clamp(q,ivec2(0),S-1); float z=texelFetch(uZ,q,0).r; vec2 n=(vec2(q)+.5)/vec2(S)*2.-1.; return vec3(n*uProj.xy*z,-z); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec3 P=vp(q); float z=-P.z; if(z>300.){ o=vec4(1.); return; }
 vec3 r=vp(q+ivec2(1,0))-P,l=P-vp(q-ivec2(1,0)),u=vp(q+ivec2(0,1))-P,d=P-vp(q-ivec2(0,1)); ivec2 E=textureSize(uZ,0)-1; if(q.x>=E.x) r=l; if(q.x<=0) l=r; if(q.y>=E.y) u=d; if(q.y<=0) d=u; vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d)); vec3 V=normalize(-P);
 float n0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.618034); float R=clamp(uAOP.x/(z*uProj.y*2.)*float(textureSize(uZ,0).y),3.,64.); float occ=0.; vec3 gi=vec3(0.);
 for(int i=0;i<3;i++){ float a=(float(i)+n0)*PI/3.; vec2 D=vec2(cos(a),sin(a)); for(int s=0;s<2;s++){ vec2 dd=s==0?D:-D; float h=0.; for(int k=1;k<=4;k++){ float t=(float(k)-fract(n0*7.13))/4.; vec3 S=vp(q+ivec2(dd*(1.+t*t*R)))-P; float L=length(S); float w=clamp(1.-L/uAOP.x,0.,1.); float h1=max(h,(dot(S/max(L,1e-4),N)-.06)*w);
#ifdef REBOTE
 if(h1>h){ vec3 e=texelFetch(uC,clamp((q+ivec2(dd*(1.+t*t*R)))*2,ivec2(0),textureSize(uC,0)-1),0).rgb; gi+=min(e,vec3(6.))*(h1*h1-h*h); }
#endif
 h=h1; } occ+=h; } }
 float a_=clamp(1.-occ/6.*uAOP.y,0.,1.);
#ifdef REBOTE
 o=vec4(gi/6.,a_);
#else
 o=vec4(a_);
#endif
 }`);
export const AOBLUR = F(`uniform sampler2D uA,uZ; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); float z0=texelFetch(uZ,q,0).r,w=0.; vec4 s=vec4(0.); for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ ivec2 p=clamp(q+ivec2(x,y),ivec2(0),textureSize(uZ,0)-1); float z=texelFetch(uZ,p,0).r,k=max(0.,1.-abs(z-z0)/(z0*.04+.02)); s+=texelFetch(uA,p,0)*k; w+=k; } o=w>0.?s/w:texelFetch(uA,q,0); }`);
// niebla exponencial con altura + halos alrededor de los focos, a pantalla completa
export const FOG = F(`uniform sampler2D uC,uDepth,uAOt; uniform mat4 uIVP; uniform vec3 uCam; uniform vec4 uFogC,uFogP; uniform vec4 uGP[6],uGC[6]; uniform int uNG; uniform float uAOK; uniform float uFar;
#ifdef FINO
uniform sampler2D uZ; uniform mat4 uVPc; uniform vec4 uSolW; /*hacia el sol, fuerza*/ uniform vec3 uFino; /*alcance m, rebote, oclusión solo de lo indirecto*/ uniform float uFrame;
// sombra de contacto: un rayo corto hacia el sol por la profundidad de la pantalla; pone la que el mapa de sombras no alcanza a dibujar
float contacto(vec3 p,float z){ float len=max(uFino.x,z*.016),bi=.006+z*.003+3.*max(abs(texture(uZ,uv+vec2(1.,0.)/vec2(textureSize(uZ,0))).r-texture(uZ,uv-vec2(1.,0.)/vec2(textureSize(uZ,0))).r),abs(texture(uZ,uv+vec2(0.,1.)/vec2(textureSize(uZ,0))).r-texture(uZ,uv-vec2(0.,1.)/vec2(textureSize(uZ,0))).r))*.5,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.618034),s=0.; for(int i=0;i<9;i++){ float k=(float(i)+j)/9.; vec4 c=uVPc*vec4(p+uSolW.xyz*len*k*k,1.); vec2 u=c.xy/c.w*.5+.5; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) break; float d=c.w-textureLod(uZ,u,0.).r; if(d>min(bi,len*.3)&&d<len*.55+.05) s=max(s,1.-k*k*.7); } return s; }
#endif
float fogOD(vec3 ro,vec3 rd,float t){ float b=uFogP.y,k=rd.y*b; float h=uFogP.x*exp(-max(ro.y-uFogP.z,-50.)*b); return h*(abs(k)<1e-4?t:(1.-exp(-clamp(k*t,-30.,80.)))/k); }
vec3 halo(vec3 ro,vec3 rd,float t){ vec3 c=vec3(0.); for(int i=0;i<uNG;i++){ vec3 q=ro-uGP[i].xyz; float b=dot(rd,q),h2=max(dot(q,q)-b*b,0.)+uGP[i].w*uGP[i].w; float s=inversesqrt(h2); c+=uGC[i].rgb*s*(atan((t+b)*s)-atan(b*s)); } return c; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uC,q,0); float d=texelFetch(uDepth,q,0).r; vec4 w=uIVP*vec4(uv*2.-1.,d*2.-1.,1.); vec3 rd=w.xyz/w.w-uCam; float t=length(rd); rd/=t; bool sky=d>=1.; if(sky) t=uFar;
#ifdef FINO
 if(!sky){ vec4 g=texture(uAOt,uv); float di=clamp(1.-c.a,0.,1.); if(uSolW.w>0.&&di>.02&&t<50.) c.rgb*=1.-di*uSolW.w*contacto(uCam+rd*t,texture(uZ,uv).r)*smoothstep(50.,18.,t);
  c.rgb*=mix(1.,g.a,uAOK*mix(1.,1.-di,uFino.z)); c.rgb+=g.rgb*uFino.y*smoothstep(110.,30.,t)*c.rgb/max(dot(c.rgb,vec3(.2126,.7152,.0722)),.02)*.26; }
#else
 if(uAOK>0.&&!sky){ float a=texture(uAOt,uv).r; c.rgb*=mix(1.,a,uAOK*(1.-smoothstep(1.5,5.,max(c.r,max(c.g,c.b))))); }
#endif
 float od=fogOD(uCam,rd,sky?min(t,6000.):t); float f=exp(-od); c.rgb=c.rgb*f+uFogC.rgb*(1.-f)+halo(uCam,rd,t); o=vec4(c.rgb,1.); }`);
export const TAA = F(`uniform sampler2D uC,uV,uDepth,uH; uniform vec2 uJit; uniform vec2 uIn,uOut; uniform float uBlend;
vec3 w(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } vec3 iw(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b)),1e-4); }
vec3 yc(vec3 c){ return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,-.25*c.r+.5*c.g-.25*c.b); } vec3 iy(vec3 c){ float t=c.x-c.z; return vec3(t+c.y,c.x+c.z,t-c.y); }
vec3 hist(vec2 u){ vec2 S=uOut,p=u*S-.5,f=fract(p),c=floor(p)+.5; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2; vec2 t0=(c-1.)/S,t3=(c+2.)/S,t12=(c+w2/w12)/S;
 vec3 r=w(texture(uH,vec2(t12.x,t0.y)).rgb)*w12.x*w0.y+w(texture(uH,vec2(t0.x,t12.y)).rgb)*w0.x*w12.y+w(texture(uH,t12).rgb)*w12.x*w12.y+w(texture(uH,vec2(t3.x,t12.y)).rgb)*w3.x*w12.y+w(texture(uH,vec2(t12.x,t3.y)).rgb)*w12.x*w3.y;
 float k=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y; return max(r/k,vec3(0.)); }
void main(){ vec2 p=uv*uIn; ivec2 ip=ivec2(p),mx=ivec2(uIn)-1; vec3 m1=vec3(0.),m2=vec3(0.),c=vec3(0.); float ws=0.,bd=2.; ivec2 bq=ip;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 q=clamp(ip+ivec2(x,y),ivec2(0),mx); vec3 s=yc(w(texelFetch(uC,q,0).rgb)); vec2 d=vec2(q)+.5-uJit-p; float k=exp(-2.6*dot(d,d)); c+=s*k; ws+=k; m1+=s; m2+=s*s; float z=texelFetch(uDepth,q,0).r; if(z<bd){ bd=z; bq=q; } }
 c/=ws; m1/=9.; m2=sqrt(max(m2/9.-m1*m1,vec3(0.))); vec2 v=texelFetch(uV,bq,0).xy,hu=uv-v; float sp=length(v*uOut);
 if(uBlend>=1.||any(lessThan(hu,vec2(0.)))||any(greaterThan(hu,vec2(1.)))){ o=vec4(iw(clamp(iy(c),vec3(0.),vec3(.985))),1.); return; }
 vec3 h=yc(hist(hu)); if(uBlend<0.){ h=yc(w(texelFetch(uH,ivec2(gl_FragCoord.xy),0).rgb)); o=vec4(iw(clamp(iy(mix(h,c,-uBlend)),vec3(0.),vec3(.985))),1.); return; }
 float g=mix(1.35,.85,clamp(sp/12.,0.,1.)); vec3 lo=m1-m2*g,hi=m1+m2*g; vec3 ce=.5*(lo+hi),ex=.5*(hi-lo)+1e-4,dv=h-ce,ts=abs(dv/ex); float mt=max(ts.x,max(ts.y,ts.z)); if(mt>1.) h=ce+dv/mt;
 float a=mix(uBlend,.22,clamp(sp/40.,0.,1.)); o=vec4(iw(clamp(iy(mix(h,c,a)),vec3(0.),vec3(.985))),1.); }`);
// profundidad de campo en una pasada (espiral áurea, Gustafsson) sobre la imagen ya reducida a la mitad; las luces muy fuertes se
// comprimen antes de promediar y se devuelven después, para que los bordes de un foco no chisporroteen
export const DOF = F(`uniform sampler2D uC,uZ; uniform vec4 uD; /*foco, apertura, max px, aspecto*/ uniform vec2 uPx;
float coc(float z){ return clamp(abs(uD.y*(z-uD.x)/z),0.,uD.z); }
vec3 cp(vec3 s){ return s/(1.+.12*max(s.r,max(s.g,s.b))); }
void main(){ float cz=texture(uZ,uv).r,cs=coc(cz); vec3 c=cp(min(texture(uC,uv).rgb,vec3(60.))); float tot=1.,r=.8,a=.7;
 for(int i=0;i<DOFN;i++){ a+=2.39996323; r+=.9*uD.z/(float(DOFN)*.5)*(uD.z/r)*.5; if(r>uD.z) break; vec2 t=uv+vec2(cos(a),sin(a))*uPx*r; vec3 s=cp(min(texture(uC,t).rgb,vec3(60.))); float z=texture(uZ,t).r,k=coc(z); if(z>cz) k=clamp(k,0.,cs*2.); float m=smoothstep(r-.6,r+.6,k); c+=mix(c/tot,s,m); tot+=1.; }
 c/=tot; o=vec4(c/max(1.-.12*max(c.r,max(c.g,c.b)),.1),cs); }`);
// desenfoque de movimiento por píxel + mezcla de la profundidad de campo
export const MBLUR = F(`uniform sampler2D uC,uV,uDf,uZ; uniform vec4 uD; uniform float uShut,uUseD,uFrame; uniform vec2 uOut;
vec3 S(vec2 t){ vec3 c=texture(uC,t).rgb; if(uUseD>0.){ vec4 d=texture(uDf,t); float z=texture(uZ,t).r; float k=max(d.a,clamp(abs(uD.y*(z-uD.x)/z),0.,uD.z)*.0+d.a); c=mix(c,d.rgb,smoothstep(.55,1.5,k)); } return c; }
void main(){ vec2 v=texture(uV,uv).xy*uShut; float L=length(v*uOut); vec3 c=S(uv); if(L>1.){ v*=min(1.,uOut.y*.05/L); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.618034)-.5; float w=1.; for(int i=1;i<=MBN;i++){ float t=(float(i)+j)/float(MBN+1)-.5; vec2 q=clamp(uv+v*t,vec2(.001),vec2(.999)); c+=S(q); w+=1.; } c/=w; } o=vec4(c,1.); }`);
export const DOWN = F(`uniform sampler2D uC; uniform vec2 uPx; uniform float uFirst; float kw(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))); }
void main(){ vec3 a=texture(uC,uv+uPx*vec2(-2,2)).rgb,b=texture(uC,uv+uPx*vec2(0,2)).rgb,c=texture(uC,uv+uPx*vec2(2,2)).rgb,d=texture(uC,uv+uPx*vec2(-2,0)).rgb,e=texture(uC,uv).rgb,f=texture(uC,uv+uPx*vec2(2,0)).rgb,g=texture(uC,uv+uPx*vec2(-2,-2)).rgb,h=texture(uC,uv+uPx*vec2(0,-2)).rgb,i=texture(uC,uv+uPx*vec2(2,-2)).rgb,j=texture(uC,uv+uPx*vec2(-1,1)).rgb,k=texture(uC,uv+uPx*vec2(1,1)).rgb,l=texture(uC,uv+uPx*vec2(-1,-1)).rgb,m=texture(uC,uv+uPx*vec2(1,-1)).rgb;
 if(uFirst>0.){ vec3 A=(a+b+d+e)*.25,B=(b+c+e+f)*.25,C=(d+e+g+h)*.25,D=(e+f+h+i)*.25,E=(j+k+l+m)*.25; float wa=kw(A)*.125,wb=kw(B)*.125,wc=kw(C)*.125,wd=kw(D)*.125,we=kw(E)*.5; o=vec4((A*wa+B*wb+C*wc+D*wd+E*we)/(wa+wb+wc+wd+we),1.); }
 else o=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.); }`);
export const UP = F(`uniform sampler2D uC,uP; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=texture(uC,uv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i<2?-1:1,i%2==0?-1:1)*uPx; s+=texture(uC,uv+d).rgb; s+=texture(uC,uv+vec2(i<2?(i==0?-1:1):0,i<2?0:(i==2?-1:1))*uPx).rgb*2.; } o=vec4(texture(uP,uv).rgb+s/16.*uK,1.); }`);
export const STREAK = F(`uniform sampler2D uC; uniform float uStep,uTh; uniform vec2 uPx; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)*.09); vec3 c=texture(uC,uv+vec2(float(i)*uStep*uPx.x,0.)).rgb; if(uTh>0.) c=c*smoothstep(uTh,uTh*3.,max(c.r,max(c.g,c.b))); s+=c*k; w+=k; } o=vec4(s/w,1.); }`);
export const FINAL = F(`uniform sampler2D uC,uB,uS; uniform vec4 uG; /*exposición, bloom, viñeta, grano*/ uniform vec4 uG2; /*aberración, negro, nitidez, destello*/ uniform vec3 uTint,uLift; uniform vec2 uGS; /*contraste, saturación*/ uniform float uFrame; uniform vec2 uOut; uniform vec4 uFlash; uniform float uBar,uBN;
vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
#ifdef PELICULA
// revelado de cámara de cine: AgX (Troy Sobotka), ajuste polinómico de la curva; con abre el contraste alrededor del gris medio. Los colores fuertes pierden saturación al sobreexponerse, como en la película
vec3 agx(vec3 v,float con,float sat){ v=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956)*max(v,vec3(0.)); v=mat3(.856627153,.137318973,.111898213,.095121241,.761241991,.076799419,.048251606,.101439037,.811302368)*v;
 v=clamp(.606+(log2(max(v,vec3(1e-10)))+2.474)*(1.+con)/16.5,0.,1.); vec3 a=v*v,b=a*a; v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232; v=max(v,vec3(0.)); v=mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,sat);
 v=mat3(1.127100582,-.141329763,-.141329763,-.110606643,1.157823702,-.110606643,-.016493939,-.016493939,1.251936407)*v; v=pow(max(v,vec3(0.)),vec3(2.2)); return clamp(mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187)*v,0.,1.); }
#endif
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 T(vec2 u){ return min(texture(uC,u).rgb,vec3(400.)); }
void main(){ vec2 d=uv-.5; float r2=dot(d,d); vec2 k=d*r2*uG2.x; vec3 c=vec3(T(uv+k).r,T(uv).g,T(uv-k).b);
 if(uG2.z>0.){ vec2 p=1./uOut; vec3 n=T(uv+vec2(0,p.y)),s=T(uv-vec2(0,p.y)),e=T(uv+vec2(p.x,0)),w=T(uv-vec2(p.x,0)); vec3 mn=min(c,min(min(n,s),min(e,w))),mx=max(c,max(max(n,s),max(e,w))); vec3 a=(n+s+e+w)*.25; c=clamp(c+(c-a)*uG2.z,mn,mx); }
 c=mix(c,texture(uB,uv).rgb*uBN,uG.y); c+=texture(uS,uv).rgb*vec3(.55,.75,1.25)*uG2.w; c+=uFlash.rgb*uFlash.a;
 c*=uG.x*uTint; c*=mix(1.,smoothstep(.95,.12,r2*1.55),uG.z);
#ifdef PELICULA
 c+=texture(uB,uv).rgb*uBN*vec3(.030,.009,.002)*uG.x; c=agx(c,uGS.x,uGS.y);
#else
 c=aces(c*1.35);
#endif
 float l=dot(c,vec3(.2126,.7152,.0722));
#ifndef PELICULA
 c=mix(vec3(l),c,uGS.y); c=mix(c,c*c*(3.-2.*c),uGS.x);
#endif
 c=c+uLift*(1.-c)*(1.-c);
 c=mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,c)); float g=h(gl_FragCoord.xy+fract(uFrame*.7548)*917.)+h(gl_FragCoord.xy*1.7+fract(uFrame*.5698)*531.)-1.; c+=g*uG.w*(1.-.6*l); c*=1.-uG2.y; if(abs(uv.y-.5)>.5-uBar) c=vec3(0.); o=vec4(c+(h(gl_FragCoord.xy)-.5)/255.,1.); }`);

// ---- entorno: cielo analítico para arrancar, prefiltrado GGX e irradiancia ----
export const ENVSKY = F(`uniform mat3 uFace; uniform int uKind; void main(){ vec3 d=normalize(uFace*vec3(uv*2.-1.,1.)); vec3 c;
 if(uKind==0){ c=mix(vec3(.05,.045,.05),vec3(.006,.010,.022),smoothstep(-.02,.5,d.y)); c+=vec3(.5,.28,.12)*exp(-abs(d.y)*22.)*(.5+.5*sin(atan(d.x,d.z)*37.)*sin(atan(d.x,d.z)*11.)); if(d.y<0.) c=vec3(.03,.027,.028); c+=vec3(1.6,1.9,2.4)*smoothstep(.995,.999,dot(d,normalize(vec3(.4,.6,-.7)))); }
 else if(uKind==1){ c=mix(vec3(.055,.06,.075),vec3(.012,.016,.028),smoothstep(.25,.8,d.y)); if(d.y<0.) c=vec3(.035,.075,.022); float a=atan(d.x,d.z); float band=smoothstep(.36,.38,d.y)*smoothstep(.47,.45,d.y); c+=vec3(1.,.97,.92)*6.*band*step(.35,fract(a*4.5)); c+=vec3(.12,.11,.12)*smoothstep(.0,.1,d.y)*smoothstep(.4,.3,d.y)*(.6+.8*fract(sin(floor(a*90.)*12.9+floor(d.y*60.)*78.2)*43758.5)); }
 else { c=vec3(.18); c+=vec3(6.)*smoothstep(.93,.96,dot(d,normalize(vec3(.5,.8,.6))))+vec3(2.,2.3,3.)*smoothstep(.9,.95,dot(d,normalize(vec3(-.9,.2,.2)))); if(d.y<0.) c=vec3(.08); }
 o=vec4(c,1.); }`);
export const PREFILTER = F(`uniform samplerCube uE; uniform mat3 uFace; uniform float uR; uniform float uSize; vec2 ham(uint i,uint n){ uint b=i; b=(b<<16u)|(b>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u); b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); return vec2(float(i)/float(n),float(b)*2.3283064365386963e-10); }
 void main(){ vec3 N=normalize(uFace*vec3(uv*2.-1.,1.)); vec3 U=abs(N.y)<.99?vec3(0,1,0):vec3(1,0,0),T=normalize(cross(U,N)),B=cross(N,T); vec3 c=vec3(0.); float w=0.,a=uR*uR; const uint n=48u;
 for(uint i=0u;i<n;i++){ vec2 x=ham(i,n); float ph=6.2831853*x.x; if(uR>1.5){ float ct=sqrt(1.-x.y),st=sqrt(x.y); vec3 L=T*st*cos(ph)+B*st*sin(ph)+N*ct; c+=min(textureLod(uE,L,3.5).rgb,vec3(80.)); w+=1.; }
  else { float ct=sqrt((1.-x.y)/(1.+(a*a-1.)*x.y)),st=sqrt(1.-ct*ct); vec3 H=T*st*cos(ph)+B*st*sin(ph)+N*ct; vec3 L=2.*dot(N,H)*H-N; float nl=dot(N,L); if(nl>0.){ float d=(ct*a*a-ct)*ct+1.; float D=a*a/(PI*d*d); float pdf=D*.25+1e-4; float sa=4.*PI/(6.*uSize*uSize); float lod=.5*log2(1./(float(n)*pdf)/sa)+.6; c+=min(textureLod(uE,L,max(lod,0.)).rgb,vec3(200.))*nl; w+=nl; } } }
 o=vec4(c/max(w,1e-3),1.); }`);
