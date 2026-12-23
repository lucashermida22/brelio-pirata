// Acabado con luz de cine para el mundo de cubos: sol y luna con sombras suaves, cielo y nubes con volumen, rebote, agua, rayos de luz,
// luces de color y resplandor. Hecho desde la técnica, sin código de ningún pack. Dos aspectos: «suave» y «calido». WebGL2.
//
// Pasos: sombras en cascada → mundo en HDR (color, normal) → oclusión y rebote a media resolución → agua y cristales → aire con luz a media →
// mezcla → antialias en el tiempo → resplandor → tono.

// Alturas del sol y colores (en lineal). sol: dirección; luz: color del sol; amb: luz del cielo; arriba, borde: cielo; halo: resplandor del sol; aire: niebla
const HORAS = {
  dia: { sol: [-.50, .66, .46], luz: [4.4, 3.75, 2.9], amb: [.50, .70, 1.10], arriba: [.055, .19, .62], borde: [.42, .68, 1.02], halo: [1, .82, .52], aire: .00035, rayos: .45, expo: .80, estrellas: 0 },
  tarde: { sol: [-.33, .26, -.91], luz: [6.6, 3.15, 1.05], amb: [.52, .60, .95], arriba: [.085, .20, .58], borde: [1.02, .60, .35], halo: [1.7, .72, .22], aire: .00045, rayos: 1.1, expo: .70, estrellas: .04 },
  noche: { sol: [-.53, .31, -.79], luz: [.15, .21, .36], amb: [.030, .048, .098], arriba: [.0035, .008, .026], borde: [.016, .032, .075], halo: [.05, .08, .15], aire: .00035, rayos: .8, expo: 2.0, estrellas: 1 },
}
const ASPECTOS = {
  suave: { luz: [.96, 1.06, 1.22], amb: [1, 1, 1], sat: 1.16, contraste: 1.04, resplandor: .045, aire: .8, rayos: .75, nube: 0, lampara: 1, tinte: [1, 1, 1], vin: .12, ola: 1, blando: 1 },
  calido: { luz: [1.12, .98, .86], amb: [1.10, .98, .96], sat: 1.26, contraste: 1.10, resplandor: .115, aire: 1.35, rayos: 1.35, nube: 1, lampara: 1.35, tinte: [1.05, 1, .93], vin: .28, ola: 1.7, blando: 1.8 },
}

const COMUN = `
uniform vec3 sol,luz,amb,arriba,borde,halo;uniform float seg,nether,estrellas,ruido;uniform vec3 ojo;uniform sampler2D nubes;
const float PI=3.14159265;
float az2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p+ruido*5.588238,vec2(.06711056,.00583715))));}
vec3 cielo(vec3 d){if(nether>.5)return borde*(.7+.5*max(-d.y,0.));float y=max(d.y,0.),h=exp(-y*4.6),c=max(dot(d,sol),0.);
 float lado=.5+.5*dot(normalize(d.xz+1e-4),normalize(sol.xz));vec3 b=mix(mix(borde,arriba*2.2+amb*.12,.35),borde,mix(1.,lado,estrellas>.5?0.:clamp(1.3-sol.y*2.,0.,1.)));
 vec3 q=mix(arriba,b,h);q+=halo*(pow(c,6.)*.16+pow(c,40.)*.30+pow(c,300.)*.7)*(.35+.65*h);return q;}
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.25;}`

const SOM = `uniform mat4 MS[3];uniform sampler2DShadow S0,S1,S2;
vec3 en(int i,vec3 p){return (MS[i]*vec4(p,1.)).xyz*.5+.5;}
float una(vec3 p){vec3 a=en(0,p);if(max(abs(a.x-.5),abs(a.y-.5))<.48)return texture(S0,a);a=en(1,p);if(max(abs(a.x-.5),abs(a.y-.5))<.49)return texture(S1,a);a=en(2,p);return max(abs(a.x-.5),abs(a.y-.5))<.495?texture(S2,a):1.;}
float nubSom(vec3 p){if(nether>.5)return 1.;vec3 w=p+ojo;float t=(236.-w.y)/max(sol.y,.12);if(t<0.)return 1.;vec2 q=(w.xz+sol.xz*t+vec2(seg*1.1,0.))/(12.*256.);return 1.-.55*smoothstep(.2,.8,textureLod(nubes,q,1.5).r);}`

const V = `out vec2 uv;void main(){uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(uv*2.-1.,0.,1.);}`

const MUNDO_V = c => c + `uniform mat4 M;uniform float viento;out vec3 vT,vW;out vec2 vQ;flat out vec3 vK,vN,vH;flat out vec4 vL,vA;flat out int vF;out float vPie;
vec3 rafaga(vec3 p,vec3 w,int fl,float pie){float g=.35+.65*pow(.5+.5*sin(w.x*.045+w.z*.03-seg*.9),2.);if((fl&8)!=0)p.xz+=pie*viento*g*vec2(.13*sin(seg*2.1+w.x*.7+w.z*.4)+.06,.09*cos(seg*1.7+w.x*.4+w.z*.8));else if((fl&16)!=0)p+=viento*g*.045*vec3(sin(seg*1.9+w.y*1.3+w.z),.6*sin(seg*1.5+w.x*1.1),cos(seg*1.7+w.y+w.x));return p;}
void main(){lee();int fl=int(aK.w);vec2 q=e();vec3 p=(aP+aU*q.x+aV*q.y)/64.+base;vPie=(fl&8)!=0?1.-q.y:1.;p=rafaga(p,p+ojo,fl,vPie);
 if((fl&4)!=0&&aV.y>-.5&&aU.y==0.){vec3 w=p+ojo;p.y+=.035*(sin(w.x*.9+seg*1.3)+sin(w.z*1.1+seg*1.1+w.x*.5))-.03;}
 vT=vec3(tex(q),aC);vQ=q;vK=pow(aK.rgb/255.,vec3(2.2));vN=normalize(cross(aV,aU));vL=aL;vA=aA;vF=fl;vW=p;int h=int(aH);vH=pow(vec3(h>>11,(h>>5)&63,h&31)/vec3(31.,63.,31.),vec3(2.2));gl_Position=M*vec4(p,1.);}`
// lo que se mueve lleva además su sitio del fotograma anterior
const VIVO_V = c => MUNDO_V(c).replace('out float vPie;', 'out float vPie;uniform highp usampler2D Q0;uniform mat4 antes,MA0;uniform vec3 paso0;out vec3 vC,vD;').replace(/}$/, 'vC=(MA0*vec4(p,1.)).xyw;ivec2 c=ivec2(((ini+gl_VertexID/6)&2047)*2,(ini+gl_VertexID/6)>>11);uvec4 a=texelFetch(Q0,c,0);vec3 P=vec3(cor(a.x),cor(a.x>>16),cor(a.y)),A=vec3(bay(a.y,16),bay(a.y,24),bay(a.z,0)),B=vec3(bay(a.z,8),bay(a.z,16),bay(a.z,24));vec3 w0=(P+A*q.x+B*q.y)/64.+base+paso0;vD=P.y<-20000.?(antes*vec4(p+paso0,1.)).xyw:(antes*vec4(w0,1.)).xyw;}')
const MUNDO_IN = `in vec3 vT,vW;in vec2 vQ;flat in vec3 vK,vN,vH;flat in vec4 vL,vA;flat in int vF;in float vPie;uniform sampler2DArray T;uniform float lampara,blando;
float bil(vec4 c){return mix(mix(c.x,c.y,vQ.x),mix(c.z,c.w,vQ.x),vQ.y);}
float sombra(vec3 p,vec3 n,float d){if(nether>.5)return 0.;p+=n*(.05+d*.0008);float a=ign(gl_FragCoord.xy)*6.2832,s=0.,r=(.055+d*.0011)*blando;vec3 x=normalize(cross(sol,vec3(.3,.9,.2))),y=cross(x,sol);for(int i=0;i<6;i++){float k=sqrt((float(i)+.5)/6.),b=a+float(i)*2.39996;s+=una(p+(x*cos(b)+y*sin(b))*k*r);}return s/6.;}`
const MUNDO_F = COMUN + SOM + MUNDO_IN + `layout(location=0)out vec4 o;layout(location=1)out vec4 oN;layout(location=2)out vec4 oM;
void main(){oM=vec4(0.);vec4 t=pixel(T,vT);if((vF&32)!=0){vec2 q=vT.xy*16.;float lod=.5*log2(max(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q))),1.));if(t.a*(1.+lod*.25)<.35+.25*ign(gl_FragCoord.xy+7.))discard;}
 vec3 al=t.rgb*vK,n=vN;vec4 ci=floor(vL/16.),la=vL-ci*16.;float c=bil(ci)/15.,l=bil(la)/15.,ao=bil(vA)/255.;ao=mix(ao*ao,ao,.55);float d=length(vW);vec3 dir=vW/d;bool pl=(vF&8)!=0,ho=(vF&16)!=0;
 float cc=c*c*(.35+.65*c),nl=max(dot(n,sol),0.);if(pl)nl=.60+.25*sol.y;else if(ho)nl=mix(nl,.6,.5);
 float sh=nl>0.?sombra(vW,pl?vec3(0,1,0)*.4:n,d)*nubSom(vW)*smoothstep(0.,.25,c):0.;
 vec3 S=luz*nl*sh;if(pl||ho){float tr=pow(max(dot(dir,sol),0.),5.);S+=luz*sh*tr*(pl?1.5:1.1)*vec3(1.05,1.,.45);if(pl)ao*=.55+.45*vPie;}
 vec3 A;if(nether>.5)A=vec3(.40,.17,.12)*(.62+.25*n.y+.12*abs(n.x))*ao;else{vec3 cup=mix(amb*.62+borde*.30,amb*1.05+arriba*.5,.5+.5*n.y);cup+=halo*.10*max(dot(n,normalize(vec3(sol.x,.15,sol.z))),0.);A=cup*cc*ao;A+=luz*max(sol.y,.12)*vec3(.17,.16,.09)*cc*(.62-.38*n.y)*ao;A+=vec3(.010,.012,.018)*ao;}
 vec3 L=vH*(l*l*l*l*3.4+l*l*.42)*lampara*(.3+.7*ao);
 vec3 col=al*(S+A+L);
 if((vF&64)!=0&&(vF&32)==0){vec3 r=reflect(dir,n);float F=.05+.55*pow(1.-max(dot(-dir,n),0.),5.);float lu=dot(t.rgb,vec3(.33));col+=(cielo(r)*cc*F*.8+luz*sh*pow(max(dot(r,sol),0.),90.)*2.*max(nl,.15))*smoothstep(.02,.35,lu);}
 float em=0.;if((vF&2)!=0){float lu=max(t.r,max(t.g,t.b));em=smoothstep(.30,.85,lu);col+=al*(vH*.5+.6)*em*em*(2.6*lampara);}
 float f=dot(al*(A+L),vec3(1.))/max(dot(col,vec3(1.)),1e-4);o=vec4(min(col,vec3(60.)),clamp(f,0.,1.)*(1.-em));oN=vec4(n*.5+.5,c);}`

const VIVO_F = MUNDO_F.replace('void main(){oM=vec4(0.);', 'in vec3 vC,vD;void main(){oM=vec4((vC.xy/vC.z-vD.xy/vD.z)*.5,1.,1.);')

// posición relativa al ojo a partir de la profundidad
const REC = `uniform mat4 MI;vec3 pos(vec2 u,float z){vec4 p=MI*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}`

const AGUA_F = COMUN + SOM + MUNDO_IN + REC + `uniform mat4 M;uniform sampler2D tC,tZ;uniform vec2 px;uniform float olas;layout(location=0)out vec4 o;
float ond(vec2 p){float s=0.,a=.5;mat2 m=mat2(.8,.6,-.6,.8);vec2 q=p*.55;for(int i=0;i<5;i++){s+=a*sin(q.x+seg*(.9+.35*float(i))+sin(q.y*.8+seg*.6)*1.3);q=m*q*1.83+1.7;a*=.55;}return s;}
float causa(vec2 p){float a=ond(p*2.2),b=ond(p.yx*2.4+4.);return pow(clamp(1.-abs(a+b)*.55,0.,1.),4.);}
vec3 ssr(vec3 p,vec3 r,vec3 fondo){float t=.25,j=ign(gl_FragCoord.xy);t*=1.+j;vec2 u=vec2(0);for(int i=0;i<26;i++){vec3 q=p+r*t;vec4 h=M*vec4(q,1.);if(h.w<=0.)break;u=h.xy/h.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=textureLod(tZ,u,0.).r;if(z<1.){float dz=length(pos(u,z)),dq=length(q);if(dq>dz&&dq-dz<t*.45+.6){float a=t/1.32,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;vec4 g=M*vec4(p+r*m,1.);vec2 w=g.xy/g.w*.5+.5;if(length(p+r*m)>length(pos(w,textureLod(tZ,w,0.).r)))b=m;else a=m;u=w;}vec2 e=smoothstep(vec2(0.),vec2(.08),u)*smoothstep(vec2(0.),vec2(.08),1.-u);return mix(fondo,textureLod(tC,u,0.).rgb,e.x*e.y);}}t*=1.32;}return fondo;}
void main(){vec4 t=texture(T,vT);vec4 ci=floor(vL/16.),la=vL-ci*16.;float c=bil(ci)/15.,l=bil(la)/15.;float d=length(vW);vec3 dir=vW/d,n=vN;if(dot(n,dir)>0.)n=-n;float cc=c*c;vec2 u=gl_FragCoord.xy*px;
 float sh=sombra(vW,n,d)*nubSom(vW)*smoothstep(0.,.3,c);vec3 L=vH*(l*l*l*2.4+l*l*.4)*lampara;
 if((vF&4)!=0){vec3 w=vW+ojo;float e=.10;if(abs(n.y)>.5){float s0=ond(w.xz),k=olas*.20/(1.+d*.012);n=normalize(vec3((s0-ond(w.xz+vec2(e,0.)))/e*k*.25,n.y,(s0-ond(w.xz+vec2(0.,e)))/e*k*.25));}
  vec2 ru=u+n.xz*vec2(.035,-.035)/(1.+d*.05)*olas;float z=texture(tZ,ru).r;vec3 p=pos(ru,z);if(length(p)<d){ru=u;z=texture(tZ,u).r;p=pos(u,z);}
  float ho=max(length(p)-d,0.),hz=max(vW.y-p.y,0.);vec3 fo=textureLod(tC,ru,0.).rgb;vec2 cw=(p+ojo).xz+sol.xz/max(sol.y,.2)*hz;fo*=1.+causa(cw)*2.2*sh*exp(-hz*.22)*smoothstep(0.,.4,hz)*step(z,.99999);
  vec3 ab=exp(-ho*vec3(.30,.085,.055));vec3 tinte=mix(vK,vec3(.02,.20,.30),.45);vec3 dif=tinte*((amb*.8+borde*.25)*cc+luz*max(sol.y,.15)*sh*.32+L*.6)*(.75+.35*t.r);
  vec3 dentro=fo*ab+dif*(1.-exp(-ho*.17))*.75;
  float F=.02+.98*pow(1.-max(dot(-dir,n),0.),5.);vec3 r=reflect(dir,n);r.y=abs(r.y)+.005;vec3 re=cielo(r)*smoothstep(0.,.5,c);if(F>.03&&abs(vN.y)>.5)re=ssr(vW,r,re);
  float sp=pow(max(dot(r,sol),0.),700.)*60.+pow(max(dot(r,sol),0.),90.)*1.2;sp*=1.-.8*step(.5,estrellas);vec3 col=mix(dentro,re,F)+luz*sh*sp*(F+.05);float es=(1.-smoothstep(0.,.45,hz))*smoothstep(.35,.9,.5+.5*ond(w.xz*2.6)+.3*t.r)*step(.5,abs(vN.y));col=mix(col,(amb*cc+luz*sh*.4+L)*.75,es*.45);o=vec4(min(col,vec3(60.)),1.);return;}
 float a=max(t.a,.10);vec3 E=(amb*.8+borde*.3)*cc+luz*sh*(.35+.65*max(dot(n,sol),0.))+L;if(nether>.5)E+=vec3(.3,.13,.1);vec3 r=reflect(dir,n);float F=.04+.8*pow(1.-max(dot(-dir,n),0.),5.);vec3 col=t.rgb*vK*E*a+(cielo(r)*cc*F*.7+luz*sh*pow(max(dot(r,sol),0.),300.)*3.);if((vF&2)!=0)col+=t.rgb*vK*2.*a;o=vec4(col,min(a+F*.5,1.));}`

const CIELO_F = COMUN + `uniform vec3 F,R,U;uniform float nube,lejos;in vec2 uv;layout(location=0)out vec4 o;layout(location=1)out vec4 oN;layout(location=2)out vec4 oM;
float den(vec3 p){vec2 q=(p.xz+vec2(seg*1.1,0.))/12./256.;float dur=textureLod(nubes,(floor(q*256.)+.5)/256.,0.).r,bl=textureLod(nubes,q,1.2).r;float v=(p.y-228.)/16.;if(v<0.||v>1.)return 0.;return mix(step(.5,dur)*step(v,.62),smoothstep(.36+.30*abs(v-.4),.80,bl),nube);}
void main(){oM=vec4(0.);vec2 v=uv*2.-1.;vec3 d=normalize(F+R*v.x+U*v.y);vec3 c=cielo(d);if(nether<.5){
 if(estrellas>.01&&d.y>0.){vec3 a=abs(d);vec2 q=(a.y>max(a.x,a.z)?d.xz/a.y:a.x>a.z?d.yz/a.x+9.:d.xy/a.z+19.)*90.;vec2 g=floor(q);float h=az2(g);vec2 f=abs(fract(q)-.5);c+=step(.972,h)*step(max(f.x,f.y),.13+.12*fract(h*77.))*vec3(.8,.9,1.2)*estrellas*(.25+.75*fract(h*313.))*smoothstep(0.,.25,d.y)*.55;float vl=dot(d,normalize(vec3(.5,.35,.8)));c+=vec3(.020,.024,.045)*exp(-vl*vl*14.)*estrellas*smoothstep(0.,.3,d.y);}
 vec3 sx=normalize(cross(sol,vec3(0,1,0))),sy=cross(sx,sol);vec2 q=vec2(dot(d,sx),dot(d,sy))/max(dot(d,sol),.001);if(dot(d,sol)>0.){float m=max(abs(q.x),abs(q.y));if(estrellas>.5){float k=step(m,.050);vec2 g=floor((q/.05*.5+.5)*8.);c=mix(c,vec3(1.5,1.7,2.1)*(.75+.35*az2(g+3.)),k);}else c+=step(m,.050)*vec3(34.,24.,12.)*(.6+.4*normalize(luz).gbb.x);}
 float lo=228.,hi=244.,s=sign(d.y),t0=(ojo.y<lo?lo-ojo.y:ojo.y>hi?hi-ojo.y:0.)/d.y,t1=((s>0.?hi:lo)-ojo.y)/d.y;if(t1>0.&&t0>=0.&&t0<3400.){t1=min(t1,t0+420.);float pa=(t1-t0)/14.,t=t0+pa*ign(gl_FragCoord.xy),T=1.;vec3 L=vec3(0);float co=dot(d,sol),fa=hg(co,.55)*1.5+.32;
  for(int i=0;i<14&&T>.03;i++,t+=pa){vec3 p=ojo+d*t;float e=den(p);if(e<=0.)continue;float od=0.;for(int k=1;k<4;k++)od+=den(p+sol*float(k)*4.5);float v2=clamp((p.y-lo)/12.,0.,1.);float be=exp(-od*mix(.55,.85,nube));vec3 E=luz*be*fa*.62+(amb*.55+arriba*.5)*(.55+.6*v2)+borde*.22;float a=1.-exp(-e*pa*mix(.40,.16,nube));L+=T*a*E*.62;T*=1.-a;}
  float fd=exp(-t0*.00075);c=mix(c,c*T+L,fd);}}
 o=vec4(min(c,vec3(60.)),0.);oN=vec4(.5,.5,.5,1.);}`

// oclusión y rebote de color en pantalla, a media resolución
const REBOTE_F = REC + `uniform sampler2D tC,tN,tZ;uniform mat4 M;uniform float ruido;in vec2 uv;out vec4 o;
void main(){float z=texture(tZ,uv).r;if(z>=1.){o=vec4(0,0,0,1);return;}vec3 p=pos(uv,z),n=normalize(texture(tN,uv).xyz*2.-1.);float d=length(p),r=clamp(1.3+d*.012,1.3,5.);p+=n*(.02+d*.002);float a=fract(52.9829189*fract(dot(gl_FragCoord.xy+ruido*5.588238,vec2(.06711056,.00583715))))*6.2832,oc=0.;vec3 L=vec3(0);vec3 x=normalize(cross(n,abs(n.y)>.5?vec3(1,0,0):vec3(0,1,0))),y=cross(n,x);
 for(int i=0;i<9;i++){float k=(float(i)+.5)/9.,b=a+float(i)*2.39996,q=sqrt(k);vec3 v=x*cos(b)*q+y*sin(b)*q+n*sqrt(1.-k);vec3 s=p+v*r*(.12+.88*fract(float(i)*.618+a*.159));vec4 h=M*vec4(s,1.);vec2 u=h.xy/h.w*.5+.5;if(h.w<=0.||u!=clamp(u,0.,1.))continue;float zs=textureLod(tZ,u,0.).r;vec3 g=pos(u,zs);float dif=length(s)-length(g);if(dif>.0&&dif<r*1.4){oc+=1.;vec3 c=textureLod(tC,u,0.).rgb;L+=min(c,vec3(4.));}}
 o=vec4(L/9.,1.-oc/9.);}`
const BLUR_F = REC + `uniform sampler2D tE,tN,tZ;uniform vec2 paso;in vec2 uv;out vec4 o;void main(){float z=texture(tZ,uv).r;if(z>=1.){o=vec4(0,0,0,1);return;}vec3 p=pos(uv,z),n=texture(tN,uv).xyz*2.-1.;vec4 s=vec4(0);float w=0.;for(int i=-3;i<=3;i++){vec2 u=uv+paso*float(i);float zz=textureLod(tZ,u,0.).r;vec3 q=pos(u,zz);float k=exp(-abs(dot(q-p,n))*4./(1.+length(p)*.03))*step(.8,dot(n,textureLod(tN,u,0.).xyz*2.-1.))*exp(-float(i*i)*.12)+1e-5;s+=textureLod(tE,u,0.)*k;w+=k;}o=s/w;}`

// aire con luz: rayos de sol a través de las sombras
const AIRE_F = COMUN + SOM + REC + `uniform sampler2D tZ;uniform float aire,rayos,VER;in vec2 uv;out vec4 o;
void main(){float z=texture(tZ,uv).r;vec3 p=pos(uv,min(z,.99999));float d=min(length(p),VER);vec3 dir=normalize(p);if(nether>.5){float T=exp(-pow(d/120.,1.5));o=vec4(borde*(1.-T),T);return;}
 const int N=14;float j=ign(gl_FragCoord.xy),T=1.,co=dot(dir,sol);vec3 L=vec3(0);float fs=hg(co,.72)*.75+hg(co,.15)*.35;vec3 ac=amb*.16+borde*.20;float ta=0.;
 for(int i=0;i<N;i++){float k=(float(i)+j)/float(N);float t=d*k*k,dt=2.*d*(float(i)+j)/float(N*N)+1e-3;vec3 q=dir*t;float y=q.y+ojo.y;float de=aire*(.35+3.2*exp(-max(y-62.,0.)*.028));float s=una(q);float a=1.-exp(-de*dt);L+=T*a*(ac+luz*s*fs*rayos);T*=1.-a;}
 o=vec4(L,T);}`

const FIN_AIRE = COMUN + REC + `uniform sampler2D tC,tZ,tA;uniform vec2 pm;uniform float VER;in vec2 uv;out vec4 o;
void main(){vec3 c=texture(tC,uv).rgb;float z=texture(tZ,uv).r;vec3 p=pos(uv,z);float d=length(p);vec4 a=vec4(0);float w=0.;for(int i=0;i<4;i++){vec2 u=uv+(vec2(i&1,i>>1)-.5)*pm*1.5;float dd=length(pos(u,textureLod(tZ,u,0.).r)),k=1./(.02+abs(dd-d)/d);a+=textureLod(tA,u,0.)*k;w+=k;}a/=w;
 if(z<1.&&nether<.5){vec3 dir=p/d;float f=1.-exp(-pow(d/(VER*.86),4.5));c=mix(c,cielo(normalize(vec3(dir.x,max(dir.y,0.)*.6+.015,dir.z))),f);}o=vec4(c*a.a+a.rgb,1.);}`

const APLICA_F = COMUN + `uniform sampler2D tC,tE;in vec2 uv;out vec4 o;uniform sampler2D tN;void main(){vec4 c=texture(tC,uv);vec4 e=texture(tE,uv);float oc=mix(1.,pow(e.a,1.5),.85);vec3 b=c.rgb*mix(1.,oc,c.a);o=vec4(b+e.rgb*c.rgb/(c.rgb+.35)*.9,1.);}`

const TAA_F = REC + `uniform sampler2D tC,tZ,tH,tM;uniform mat4 MA;uniform vec2 px,jit;uniform float mezcla;in vec2 uv;out vec4 o;
vec3 a(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 b(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
void main(){vec3 c=a(texture(tC,uv).rgb),m=c,s=c*c;float zm=texture(tZ,uv).r;for(int i=0;i<8;i++){int k=i<4?i:i+1;vec2 u=uv+vec2(k%3-1,k/3-1)*px;vec3 q=a(textureLod(tC,u,0.).rgb);m+=q;s+=q*q;zm=min(zm,textureLod(tZ,u,0.).r);}m/=9.;s=sqrt(max(s/9.-m*m,0.));
 vec4 h=MA*vec4(pos(uv,zm),1.);vec2 u=h.xy/h.w*.5+.5;vec4 mv=texture(tM,uv);if(mv.z>.5)u=uv-mv.xy;if(mezcla>=1.||h.w<=0.||u!=clamp(u,0.,1.)){o=vec4(b(c),1.);return;}
 vec2 q=u/px,f=fract(q-.5),e=floor(q-.5)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(e-1.)*px,t3=(e+2.)*px,t12=(e+w2/w12)*px;
 vec3 H=texture(tH,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture(tH,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+texture(tH,t12).rgb*w12.x*w12.y+texture(tH,vec2(t3.x,t12.y)).rgb*w3.x*w12.y+texture(tH,vec2(t12.x,t3.y)).rgb*w12.x*w3.y;float W=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;H=a(max(H/W,vec3(0.)));H=clamp(H,m-s*1.4,m+s*1.4);o=vec4(b(mix(H,c,mezcla)),1.);}`

const BAJA_F = `uniform sampler2D tC;uniform vec2 px;uniform float corte;in vec2 uv;out vec4 o;void main(){vec3 s=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=texture(tC,uv+vec2(x,y)*px).rgb;float k=(x==0?2.:1.)*(y==0?2.:1.);if(corte>0.)k/=1.+max(c.r,max(c.g,c.b))*.25;s+=c*k;w+=k;}s/=w;o=vec4(s,1.);}`
const SUBE_F = `uniform sampler2D tC;uniform vec2 px;in vec2 uv;out vec4 o;void main(){vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(tC,uv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);o=vec4(s/16.,1.);}`
const TONO_F = `uniform sampler2D tC,tB;uniform vec2 px;uniform float expo,sat,contraste,resplandor,vin,nitidez;uniform vec3 tinte;in vec2 uv;out vec4 o;
vec3 ton(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;}
void main(){vec3 c=texture(tC,uv).rgb;vec3 v=(texture(tC,uv+vec2(px.x,0)).rgb+texture(tC,uv-vec2(px.x,0)).rgb+texture(tC,uv+vec2(0,px.y)).rgb+texture(tC,uv-vec2(0,px.y)).rgb)*.25;c=max(c+(c-v)*nitidez/(1.+dot(abs(c-v),vec3(2.))),0.);c=mix(c,texture(tB,uv).rgb,resplandor);c*=expo*tinte*1.55;vec2 q=uv-.5;c*=1.-vin*dot(q,q)*1.6;c=clamp(ton(c),0.,1.);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.27,.62,.11));c=mix(vec3(l),c,sat);c=clamp((c-.5)*contraste+.5,0.,1.);c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;o=vec4(c,1.);}`

export class Sombreado {
  constructor(x) {
    Object.assign(this, x); this.trozos = { COMUN, SOM }; this.dragon = null; this.gente = []; const { gl, programa, CARA } = this; if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('sin color en coma flotante')
    this.P = { mundo: programa(MUNDO_V(CARA), x.PIXEL + MUNDO_F), vivo: programa(VIVO_V(CARA), x.PIXEL + VIVO_F), agua: programa(MUNDO_V(CARA), AGUA_F), cielo: programa(V.replace(',0.,1.)', ',.999999,1.)'), CIELO_F), rebote: programa(V, REBOTE_F), blur: programa(V, BLUR_F), aire: programa(V, AIRE_F), finAire: programa(V, FIN_AIRE), aplica: programa(V, APLICA_F), taa: programa(V, TAA_F), baja: programa(V, BAJA_F), sube: programa(V, SUBE_F), tono: programa(V, TONO_F) }
    this.va = gl.createVertexArray(); this.cas = [42, 130, 420].map(r => { const LS = x.LADO || 2048, t = this.tex(LS, LS, gl.DEPTH_COMPONENT24, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return { r, LS, t, f: this.fbo([], t), c: null } })
    // mapa de nubes: manchas de cuadros
    const N = 256, d = new Uint8Array(N * N), h = (x, y, p) => { x = (x % p + p) % p; y = (y % p + p) % p; let q = Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263) ^ p * 7919; q = Math.imul(q ^ q >>> 13, 1274126177); return ((q ^ q >>> 16) >>> 0) / 4294967296 }, s = t => t * t * (3 - 2 * t), r = (x, y, p) => { x *= p / N; y *= p / N; const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j); return (h(i, j, p) * (1 - u) + h(i + 1, j, p) * u) * (1 - v) + (h(i, j + 1, p) * (1 - u) + h(i + 1, j + 1, p) * u) * v }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = r(x, y, 16) * .5 + r(x, y, 40) * .36 + r(x, y, 100) * .14 > .565 ? 255 : 0
    this.nubes = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.nubes); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.n = 0; this.W = 0
  }
  /** Corte de plano: el siguiente fotograma no se mezcla con el anterior */
  /** Los que tienen esqueleto y ya tienen postura: el dragón y la gente */
  get cuerpos() { return [this.dragon, ...this.gente].filter(d => d?.vivo) }
  corta() { this.pas = null; this.cas.forEach(c => { c.c = null }) }
  tex(w, h, f, q) { const { gl } = this, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, q], [gl.TEXTURE_MAG_FILTER, q], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t }
  fbo(cs, z) { const { gl } = this, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (z) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0); gl.drawBuffers(cs.length ? cs.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f }
  medida(w, h) {
    if (w === this.W && h === this.H) return; const { gl } = this; for (const o of this.cosas || []) o.t ? gl.deleteTexture(o.t) : gl.deleteFramebuffer(o.f); this.cosas = []; this.W = w; this.H = h; this.pas = null
    const H = gl.RGBA16F, t = (a, b, f = H, q = gl.LINEAR) => { const v = this.tex(a, b, f, q); this.cosas.push({ t: v }); return v }, f = (c, z) => { const v = this.fbo(c, z); this.cosas.push({ f: v }); return v }, hw = w + 1 >> 1, hh = h + 1 >> 1
    const b = { c: t(w, h), n: t(w, h, gl.RGBA8, gl.NEAREST), m: t(w, h, H, gl.NEAREST), z: t(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST), c2: t(w, h), z2: t(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST), c3: t(w, h), e: t(hw, hh), e2: t(hw, hh), a: t(hw, hh), h: [t(w, h), t(w, h)] }
    Object.assign(b, { hw, hh, fA: f([b.c, b.n, b.m], b.z), fB: f([b.c2], b.z2), fB0: f([b.c2]), f3: f([b.c3]), fe: f([b.e]), fe2: f([b.e2]), fa: f([b.a]), fh: b.h.map(q => f([q])), bl: [] }); let x = hw, y = hh; for (let i = 0, k = 6 + Math.max(0, Math.round(Math.log2(h / 720))); i < k && x > 4 && y > 4; i++) { const q = t(x, y); b.bl.push({ t: q, f: f([q]), x, y }); x = x + 1 >> 1; y = y + 1 >> 1 } this.b = b
  }
  usa(n, tx = {}, un = {}) {
    const { gl } = this, { p, u } = typeof n === 'string' ? this.P[n] : n, e = this.e; gl.useProgram(p); let k = 0; const pon = (nom, t, tipo = gl.TEXTURE_2D) => { if (!u[nom]) return; gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(tipo, t); gl.uniform1i(u[nom], k++) }
    pon('T', this.T, gl.TEXTURE_2D_ARRAY); this.cas.forEach((c, i) => pon('S' + i, c.t)); pon('nubes', this.nubes); for (const q in tx) pon(q, tx[q])
    for (const q in e) if (u[q]) this.pone(u[q], e[q]); for (const q in un) if (u[q]) this.pone(u[q], un[q]); if (u.MS) gl.uniformMatrix4fv(u.MS, false, this.MS); return u
  }
  pone(l, v) { const { gl } = this; if (typeof v === 'number') gl.uniform1f(l, v); else if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else gl['uniform' + v.length + 'fv'](l, v) }
  pasa(f, w, h) { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.bindVertexArray(this.va); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  pinta({ seg, quieta, C, VER, nether, aspecto, hora, cuenta, f, escala, w, h }) {
    const { gl, mul, uni, pro } = this, X = ASPECTOS[aspecto], K = HORAS[hora], o = C.p, li = gl.canvas, W = Math.round(w * escala), H = Math.round(h * escala); if (li.width !== W || li.height !== H) { li.width = W; li.height = H } this.medida(W, H); const b = this.b, n = this.n++, sol = uni(K.sol), dd = (a, c) => a.map((v, i) => v * c[i])
    const V = this.vista(f), [R, U] = this.ejes(f), P = this.persp(C.f * Math.PI / 180, W / H, .1, VER * 1.7), hal = (i, q) => { let r = 0, g = 1; while (i) { g /= q; r += g * (i % q); i = Math.floor(i / q) } return r }, jx = hal(n % 16 + 1, 2) - .5, jy = hal(n % 16 + 1, 3) - .5, M0 = mul(P, V), Pj = Float32Array.from(P); Pj[8] += jx * 2 / W; Pj[9] += jy * 2 / H
    const M = mul(Pj, V), MI = inversa(M), clave = [aspecto, hora, nether].join(), salto = this.clave !== clave || !this.pas || Math.hypot(...o.map((v, i) => v - this.pas.o[i])) > 30; if (this.clave !== clave) this.cas.forEach(c => { c.c = null }); this.clave = clave
    this.e = { sol, luz: nether ? [0, 0, 0] : dd(K.luz, X.luz), amb: nether ? [0, 0, 0] : dd(K.amb, X.amb), arriba: K.arriba, borde: nether ? [.16, .030, .018] : dd(K.borde, X.amb), halo: dd(K.halo, X.luz), seg, nether: nether ? 1 : 0, estrellas: K.estrellas, ruido: n % 64, ojo: o, M, MI, px: [1 / W, 1 / H], pm: [1 / b.hw, 1 / b.hh], viento: X.ola, olas: X.ola, lampara: X.lampara * (nether ? 1.15 : 1), blando: X.blando, VER, aire: K.aire * X.aire, rayos: K.rayos * X.rayos, nube: X.nube }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    const dibuja = (u, g, d, k) => this.caja(u, g, o, d, k)
    // sombras: la de cerca siempre, las otras cuando hace falta
    if (!nether) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 2); const { p, u } = this.SOMBRA; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.T); gl.uniform1i(u.T, 0); gl.uniform1f(u.seg, seg); gl.uniform3fv(u.ojo, o)
      this.cas.forEach((s, k) => { const c = [0, 1, 2].map(i => o[i] + f[i] * s.r * .66), pas = s.c ? Math.hypot(...c.map((v, i) => v - s.c[i])) : 1e9; const cr = this.cuerpos.length && k < 2; if (k && pas < s.r * .07 && s.n === cuenta && !cr) return
        const haciaSol = this.HACIA_SOL(sol), L = sol.map(v => -v), VS = this.vista(L), [r, up] = this.ejes(L), t = 2 * s.r / s.LS, a = Math.round(pro(c, r) / t) * t, e = Math.round(pro(c, up) / t) * t, d = pro(c, L); s.c = c; s.n = cuenta; s.q = [0, 1, 2].map(i => r[i] * a + up[i] * e + L[i] * d); s.B = mul(this.orto(s.r, -700, 700), VS)
        const m = this.mover(s.B, o, s.q); gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.LS, s.LS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.M, false, m); this.empieza(u); for (const g of this.visibles(m, o)) { if (g.n) for (const [v, q] of this.tramos(g, haciaSol | (k === 2 ? 0 : 128))) dibuja(u, g, v, q) } if (cr) { for (const d of this.cuerpos) d.sombra(m, o); gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.T) } }); gl.disable(gl.POLYGON_OFFSET_FILL) }
    this.MS = Float32Array.from(this.cas.flatMap(s => [...(s.B ? this.mover(s.B, o, s.q) : M)]))
    // mundo
    const vs = [...this.visibles(M0, o)]; for (const g of vs) g.d = Math.hypot(g.x + 16 - o[0], (g.y0 + g.y1) / 2 - o[1], g.z + 16 - o[2]); vs.sort((a, c) => a.d - c.d)
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.fA); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); for (const d of this.cuerpos) d.opaco(o, M0, salto ? null : this.pas); let u = this.usa('mundo'); this.empieza(u); for (const g of vs) if (g.n && !g.vivo) for (const [v, q] of this.tramos(g, this.seVe(g, o))) dibuja(u, g, v, q)
    for (const g of vs) if (g.vivo && g.n) { const a = salto || g.nuevo ? null : this.pas; u = this.usa('vivo', { Q0: a ? g.b0 : g.b }, { antes: a ? a.M : M0, MA0: M0, paso0: a ? o.map((v, i) => v - a.o[i]) : [0, 0, 0] }); this.empieza(u); dibuja(u, g, 0, g.n) }
    const tf = Math.tan(C.f * Math.PI / 360), jj = f.map((v, i) => v + R[i] * tf * W / H * jx * 2 / W + U[i] * tf * jy * 2 / H); gl.disable(gl.CULL_FACE); gl.depthMask(false); this.usa('cielo', {}, { F: jj, R: R.map(q => q * tf * W / H), U: U.map(q => q * tf) }); this.pasa(b.fA, W, H); gl.depthMask(true)
    // oclusión y rebote
    gl.disable(gl.DEPTH_TEST); this.usa('rebote', { tC: b.c, tN: b.n, tZ: b.z }); this.pasa(b.fe, b.hw, b.hh); this.usa('blur', { tE: b.e, tN: b.n, tZ: b.z }, { paso: [1 / b.hw, 0] }); this.pasa(b.fe2, b.hw, b.hh); this.usa('blur', { tE: b.e2, tN: b.n, tZ: b.z }, { paso: [0, 1 / b.hh] }); this.pasa(b.fe, b.hw, b.hh)
    this.usa('aplica', { tC: b.c, tE: b.e }); this.pasa(b.f3, W, H); this.pasa(b.fB0, W, H)
    // agua y cristales, sobre una copia
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, b.fA); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.fB); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, b.fB); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    u = this.usa('agua', { tC: b.c3, tZ: b.z }); this.empieza(u); for (let i = vs.length - 1; i >= 0; i--) if (vs[i].nt) dibuja(u, vs[i], vs[i].n, vs[i].nt)
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
    this.usa('aire', { tZ: b.z2 }); this.pasa(b.fa, b.hw, b.hh); this.usa('finAire', { tC: b.c2, tZ: b.z2, tA: b.a }); this.pasa(b.f3, W, H)
    // antialias en el tiempo
    const q = n & 1, dm = this.pas ? this.mover(this.pas.M, o, this.pas.o) : M0; if (salto) this.nq = 0; this.nq++; this.usa('taa', { tC: b.c3, tZ: b.z2, tH: b.h[1 - q], tM: b.m }, { MA: dm, mezcla: salto ? 1 : Math.max(quieta ? .05 : .1, 1 / this.nq) }); this.pasa(b.fh[q], W, H); this.pas = { M: M0, o: [...o] }
    // resplandor
    let an = b.h[q], ax = W, ay = H; b.bl.forEach((l, i) => { this.usa('baja', { tC: an }, { px: [1 / ax, 1 / ay], corte: i ? 0 : 1 }); this.pasa(l.f, l.x, l.y); an = l.t; ax = l.x; ay = l.y }); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, .55); for (let i = b.bl.length - 1; i > 0; i--) { const l = b.bl[i], k = b.bl[i - 1]; this.usa('sube', { tC: l.t }, { px: [1 / l.x, 1 / l.y] }); this.pasa(k.f, k.x, k.y) } gl.disable(gl.BLEND)
    this.usa('tono', { tC: b.h[q], tB: b.bl[0].t }, { expo: nether ? 1.25 : K.expo, sat: X.sat, contraste: X.contraste, resplandor: X.resplandor * (hora === 'noche' || nether ? 1.7 : 1), vin: X.vin, tinte: X.tinte, nitidez: .35 }); this.pasa(null, W, H)
  }
}
function inversa(m) { const r = new Float32Array(16), a = Array.from({ length: 4 }, (_, i) => [m[i], m[4 + i], m[8 + i], m[12 + i], +(i === 0), +(i === 1), +(i === 2), +(i === 3)]); for (let c = 0; c < 4; c++) { let p = c; for (let i = c; i < 4; i++) if (Math.abs(a[i][c]) > Math.abs(a[p][c])) p = i;[a[c], a[p]] = [a[p], a[c]]; const d = a[c][c]; for (let j = 0; j < 8; j++) a[c][j] /= d; for (let i = 0; i < 4; i++) if (i !== c) { const k = a[i][c]; for (let j = 0; j < 8; j++) a[i][j] -= k * a[c][j] } } for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i][4 + j]; return r }
