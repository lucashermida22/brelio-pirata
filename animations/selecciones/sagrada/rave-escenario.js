// «Sagrada Ravemilia»: el espacio del dominio de Álvaro. La nave no se toca: se dibuja su misma malla con otros materiales y, al acabar, se esconde todo.
//   const D = await buildDominio(E, { q, nave: De });   E.scene.add(D.root)
//   D.pon(u, { mando })   todo el decorado en el segundo u de la rave (R en rave-tiempos.js). Es función de u: se puede saltar a cualquier sitio. mando: −1…1, inclina los láseres
//   D.look, D.captura     como en las demás piezas (luces, niebla, revelado). Se mueven solas con pon
//   D.salon / D.esfera / D.cristales / D.llamas / D.cable   piezas sueltas; dominio.js decide cuándo se ve cada una
//   D.bandera({ w, h, palo }) → { root, viento }   otra bandera alemana, para quien la quiera llevar
// Los golpes de luz van con el bombo (2,4 por segundo): no subir de 3 por segundo, que es donde una imagen que parpadea empieza a ser peligrosa.
import { m4, trs, lerp, clamp, smooth, rng, spline } from '../engine/math.js';
import { box, card, sphere, torus, tube, lathe, cylinder, merge, transform, paint } from '../engine/shapes.js';
import { buildBeams } from '../world/beams.js';
import { R, RAVE, SALE, golpe, pulso } from './rave-tiempos.js';

const PI = Math.PI, f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };
const T_ = RAVE.torre, [CW, CH, CD] = T_.caja, TA = RAVE.tarima, FRENTE = T_.pos[2] + CD / 2, ALTO = T_.filas.length * CH;
const at = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s)), zona = (g, z, k = 0) => paint(g, [z * 16 / 255, k, 0]);
// salto con rebote corto: 0 → 1 en `d` segundos
const brinco = (x, d = .26) => { const k = clamp(x / d); return x <= 0 ? 0 : 1 - (1 - k) ** 3 + .10 * Math.sin(k * PI) * (1 - k); };

// ---- GLSL común: ritmo, colores de neón, columnas-ecualizador y vidrieras-pantalla. uF = pulsos, bombo, energía, hasta dónde ha llegado la luz (m) · uG = Mati, corriente, estribillo, mando ----
const RITMO = `
uniform vec4 uF,uG;
const vec3 VI=vec3(.30,.05,1.),CI=vec3(.03,.70,1.),RO=vec3(1.,.04,.34),LI=vec3(.40,1.,.04),AM=vec3(1.,.48,.03);
vec3 neon(float k){ k=fract(k)*5.; float g=smoothstep(.25,.75,fract(k)); int i=int(k); vec3 a=i==0?VI:i==1?RO:i==2?AM:i==3?LI:CI,b=i==0?RO:i==1?AM:i==2?LI:i==3?CI:VI; return mix(a,b,g); }
float llega(vec3 p){ return smoothstep(uF.w,uF.w-3.5,distance(p.xz,vec2(0.,14.)))*uG.y; }
vec3 tono(vec3 c){ return mix(c,vec3(1.,.62,.05)*dot(c,vec3(.4,.4,.2)),uG.x*.85); }
`, FIESTA = RITMO + `
uniform sampler2D uTexto;
float nivel(vec2 c){ float h=hash21(floor(c/3.75+.5)+7.),b=floor(uF.x*2.),q=fract(uF.x*2.); float a=hash21(vec2(b,h*91.)),z=hash21(vec2(b+1.,h*91.)); return clamp((.24+.50*mix(a,z,q*q)+.34*uF.y*(.55+.45*h)+.12*uG.z)*uF.z,0.,1.); }
vec3 barra(float y,float niv,float px){ float Y=(y-1.)/13.5; if(Y<0.||Y>1.) return vec3(0.); float i=floor(Y*27.),g=fract(Y*27.),b=.06+px*2.,on=smoothstep(-.012,.012,niv-(i+.5)/27.); vec3 c=mix(mix(vec3(.24,.05,1.),RO,smoothstep(.22,.50,Y)),AM,smoothstep(.62,.80,Y)); return tono(c)*smoothstep(.10-b*.5,.16+b,g)*smoothstep(.90+b*.5,.84-b,g)*(on*1.15+.012); }
// pantalla: q en metros (a lo largo, altura); cen: dónde nacen los anillos; d: 1 dibuja los puntos de luz, 0 no (reflejos)
vec3 pantalla(vec2 q,float cen,float lado,float d){ float C=.28; vec2 i=floor(q/C),g=fract(q/C)-.5,m=(i+.5)*C; float pa=mod(floor(uF.x/8.)+lado,4.),b=uF.x; vec3 o;
  float r=length(m-vec2(cen,13.)),an=step(.52,fract(r*.17-b*.5));
  if(pa<.5) o=neon(r*.045-b*.125)*(.10+an);
  else if(pa<1.5){ float t=textureLod(uTexto,vec2(m.x/72.+b*.028,.5-(m.y-13.)/9.),0.).r*step(abs(m.y-13.),4.4); o=mix(VI*.16+RO*.22*step(.8,fract(m.y*.12+b*.25)),LI*1.15,t); }
  else if(pa<2.5){ float k=floor(m.x/2.24),h=hash21(vec2(k,floor(b*2.))),h2=hash21(vec2(k,floor(b*2.)+1.)),y=(m.y-1.)/27.; float n=.15+.6*mix(h,h2,fract(b*2.))+.2*uF.y; o=(y<n?mix(CI,RO,smoothstep(.2,.75,y)):VI*.08)*step(.14,fract(m.x/2.24)); }
  else { float z=step(.5,fract((abs(mod(m.x-cen,14.)-7.)+m.y)*.13-b*.5)); o=mix(VI*.22,neon(.4+floor(b)*.2),z); }
  float p=mix(1.,smoothstep(.50,.26,length(g))*1.7,d); return tono(o)*p*(.55+.6*uF.y); }
`;
const PIEL_V = (W, H) => `
#ifdef VERTEX
uniform sampler2D uLuz; out vec3 vLuz; out vec3 vFer;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
#ifndef DEPTH
  int i=int(iData.x+.5)+gl_VertexID; ivec2 c=ivec2(i%${W},i/${W}); vec3 a=texelFetch(uLuz,c,0).rgb,b=texelFetch(uLuz,c+ivec2(0,${H}),0).rgb; vLuz=a*a; vFer=b*b;
#endif
}
#endif
#ifdef FRAG
in vec3 vLuz; in vec3 vFer; uniform sampler2D uGrano;
#endif
`;
// piedra a oscuras: la luz cocida solo se usa para saber dónde hay huecos; el color lo ponen los bañadores que recorren la nave
const PIEDRA_S = `void surf(inout Surface s){ int t=int(vCol.r*12.75+.5); vec3 p=vWP; float px=length(fwidth(p)),b=uF.x,L=llega(p); vec2 m=vUV; float gr=texture(uGrano,m/1.1).g,oc=clamp(sqrt(lum(vLuz))*2.1,0.,1.);
  vec3 a=vec3(.30,.27,.31)*(.45+.95*gr); s.rough=.62; s.ao=oc; vec3 e=VI*.012*oc*uG.y;
  float on=pow(.5+.5*sin(p.z*.20-b*.785+abs(p.x)*.12),3.),on2=pow(.5+.5*sin(p.y*.16-b*.39+p.z*.11+2.),4.); e+=a*(neon(floor(b/4.)*.2+p.z*.012)*on*(.35+.9*uF.y)+neon(.5+floor(b/4.)*.2)*on2*.5)*oc*L*uF.z*.75; e+=a*sqrt(vFer)*L*uF.z*(.35+.8*uF.y)*1.3;
  if(t<=3&&p.y<14.6){ float n=nivel(p.xz)*L; vec3 q=barra(p.y,n,px); float col=smoothstep(.30,.42,abs(fract(m.x/.16)-.5)); q*=mix(1.,.35+.9*(1.-col),smoothstep(.09,.02,px)); e=e*.6+q*L; s.rough=.35; a*=.35; }
  else if(t<=3){ float v=smoothstep(.06+px,.0,abs(fract(p.y*.28-b*.5)-.5)*2.-.06); e+=CI*v*.9*L*uF.z; }
  else if(t==5){ float r=vUV.y,pl=abs(fract(vUV.x)*2.-1.),w=max(px*.35,.05),ln=smoothstep(w,.0,min(pl,1.-pl)); float o=pow(.5+.5*cos((r*.55-b*.5)*6.2832),6.); e+=neon(r*.10-b*.125)*(ln*(.35+2.6*o)+.10*o)*L*uF.z*(.6+.6*uG.z); }
  s.albedo=a; s.emissive=tono(e); gAmb=.4; }`;
const SUELO_S = (n) => `uniform vec4 uCols[${n}]; uniform vec3 uTorre;
vec3 refleja(vec3 p,vec3 Q,float esp){ float hh=max(length(Q.xz),1e-4); vec2 d=Q.xz/hh; float tx=(Q.x>0.?22.8-p.x:22.8+p.x)/max(abs(Q.x),1e-4),tz=(Q.z>0.?48.-p.z:p.z+24.)/max(abs(Q.z),1e-4),ty=40./max(Q.y,1e-3),t=min(tx,min(tz,ty)); vec3 q=p+Q*t,c=VI*.02;
  if(t==tx&&q.y>1.&&q.y<30.) c=pantalla(vec2(q.x>0.?q.z:-q.z,q.y),q.x>0.?16.:-16.,q.x>0.?1.:0.,0.)*1.3*llega(vec3(q.x*.5,0.,q.z)); else if(t==ty) c=neon(q.z*.05-uF.x*.125)*.12*uF.z; else if(t==tz) c=VI*.06+pantalla(vec2(q.x,q.y),0.,3.,0.)*.4*uF.z*uG.y;
  if(Q.z<0.){ float tt=(p.z-uTorre.z)/-Q.z; vec3 h=p+Q*tt; if(tt>0.&&tt<t){ float y=h.y-1.2; float f=floor(y/${f(CH)}),nb=f<2.?4.:f<3.?3.:2.; if(y<0.&&abs(h.x)<6.6){ c=tono(LI*.16+VI*.10)*smoothstep(.2,1.6,uTorre.y)*uG.y*uF.z; t=tt; } else if(y<uTorre.y&&abs(h.x)<nb*${f(CW / 2)}){ vec2 g=vec2(fract(h.x/${f(CW)}+nb*.5),fract(y/${f(CH)}))-.5; float ed=smoothstep(.40,.48,max(abs(g.x),abs(g.y))),an=smoothstep(.09,.0,abs(length(g+vec2(0.,.08))-.30)); c=tono(vec3(.62,.10,1.)*ed*1.6+LI*an*1.8)*(.5+uF.y)*uG.y; t=tt; } } }
  float tb=t; for(int i=0;i<${n};i++){ vec4 C=uCols[i]; vec2 o=C.xy-p.xz; float al=dot(o,d); if(al<=0.) continue; float pe=abs(o.x*d.y-o.y*d.x),tt=al/hh,bl=.03+tt*esp,k=smoothstep(C.z+bl,C.z-bl,pe); if(k>0.&&tt<tb+1.){ float y=p.y+Q.y*tt; vec3 cc=y<14.6?barra(y,nivel(C.xy)*llega(vec3(C.x,0.,C.y)),.10+tt*esp)*llega(vec3(C.x,0.,C.y))*.9:vec3(.01,.005,.02); c=mix(c,cc,k); if(k>.6) tb=tt; } }
  return c; }
void surf(inout Surface s){ vec3 p=vWP; float px=length(fwidth(p.xz)); vec2 q=p.xz/1.5,i=floor(q),g=fract(q); float h=hash21(i),b=uF.x,L=llega(p); float gr=texture(uGrano,p.xz/1.25).g,man=fbm(p.xz*.7);
  float j=max(smoothstep(.016+px,.004,min(g.x,1.-g.x)*1.5),smoothstep(.016+px,.004,min(g.y,1.-g.y)*1.5))*clamp(.03/max(px,.008),.25,1.); float D=distance(p.xz,vec2(0.,14.)),o=pow(.5+.5*cos((D*.10-b*.5)*6.2832),5.);
  vec3 a=vec3(.050,.044,.058)*(.6+.8*gr); vec3 V=normalize(uCam-p); float ro=.018+.045*smoothstep(.35,.75,man)+.02*gr; vec2 w=(vec2(noise(p.xz*1.9+h*9.),noise(p.xz*1.9+40.))-.5)*.012+(hash22(i)-.5)*.008; vec3 n=normalize(vec3(w.x,1.,w.y)); float nv=max(dot(n,V),.02),F=(.06+.94*pow(1.-nv,5.))*(.75+.35*man);
  vec3 Q=reflect(-V,n); Q.y=abs(Q.y); vec3 e=neon(D*.02-b*.125)*j*(.05+2.4*o)*uF.z*L; float lz=step(.86,hash21(i+floor(b)*3.1))*smoothstep(.5,.30,max(abs(g.x-.5),abs(g.y-.5))); e+=neon(h+floor(b)*.2)*lz*uF.y*.55*uF.z*L*smoothstep(26.,12.,D);
  s.albedo=a; s.normal=n; s.rough=.32; s.emissive=tono(e)+refleja(p,Q,ro)*F*1.15; gAmb=.3; }`;
const CRISTAL_S = `uniform sampler2D uVidrio;
void surf(inout Surface s){ vec3 p=vWP,v=texture(uVidrio,vUV).rgb; float pl=smoothstep(.015,.10,lum(v)); bool lat=abs(p.x)>8.&&p.z>-16.; vec3 c; if(lat) c=pantalla(vec2(p.x>0.?p.z:-p.z,p.y),p.x>0.?16.:-16.,p.x>0.?1.:0.,smoothstep(.14,.05,length(fwidth(p)))); else c=pantalla(vec2(p.x,p.y),0.,p.z>40.?2.:3.,smoothstep(.14,.05,length(fwidth(p))));
  s.albedo=vec3(0.); s.emissive=(c*(.35+1.1*v/max(max(v.r,max(v.g,v.b)),.05))*.9*uF.z+VI*.03)*mix(.05,1.,pl)*llega(vec3(p.x*.5,0.,p.z)); }`;

// ---- altavoz: una caja; el cono late con el bombo ----
const CAJA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float z=floor(aCol.r*255./16.+.5); if(z>0.&&z<4.) P.z+=(.10*uF.y+.012*sin(uTime*90.+iData.x))*aCol.g*uG.y; }`;
const CAJA_S = `void surf(inout Surface s){ int z=int(vCol.r*255./16.+.5); vec3 o=vOP; s.ao=1.; float L=uG.y*(.45+1.25*uF.y)*vInst.y;
  if(z==0){ float n=noise(o*210.),r=noise(o*7.); s.albedo=vec3(.020,.019,.022)*(.7+.7*n); s.rough=.62+.2*r; s.normal=normalize(s.normal+.28*(vec3(n,noise(o*210.+5.),noise(o*210.+9.))-.5)); }
  else if(z==1){ s.albedo=vec3(.013); s.rough=.42; } else if(z==2){ float r=length(o.xy-vec2(0.,.80)); s.albedo=vec3(.045,.043,.050)*(.8+.3*noise(vec2(atan(o.x,o.y-.8)*40.,r*30.))); s.rough=.5; s.emissive=tono(LI)*smoothstep(.02,.0,abs(r-.40))*1.6*L; }
  else if(z==3){ s.albedo=vec3(.02); s.rough=.16; s.clear=1.; } else if(z==4){ s.albedo=vec3(.02); s.emissive=tono(vec3(.62,.10,1.))*3.4*L; } else if(z==5){ s.albedo=vec3(.55,.55,.60); s.metal=1.; s.rough=.24; } else { s.albedo=vec3(.02); s.emissive=tono(LI)*3.6*L; } }`;
function altavoz(hi) {
  const w = CW / 2 - .035, h = CH - .06, z1 = CD / 2, z0 = z1 - .30, cy = .80, r0 = .69, n = hi ? 44 : 24, G = [], p = [], nn = [], ix = [];
  G.push(zona(at(box(w * 2, h, CD - .30), [0, h / 2 + .03, -.15]), 0)); for (const [bw, bh, x, y] of [[.07, h, -w + .035, h / 2], [.07, h, w - .035, h / 2], [w * 2, .07, 0, .035], [w * 2, .07, 0, h - .035]]) G.push(zona(at(box(bw, bh, .33), [x, y + .03, z1 - .165]), 0));
  // tapa delantera con su agujero: del círculo al rectángulo
  for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = Math.min(w / Math.max(1e-6, Math.abs(c)), (s > 0 ? h - cy : cy) / Math.max(1e-6, Math.abs(s))); p.push(c * r0, cy + s * r0 + .03, z1 - .05, c * k, cy + s * k + .03, z1 - .05); nn.push(0, 0, 1, 0, 0, 1); if (i < n) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  G.push(zona({ position: new Float32Array(p), normal: new Float32Array(nn), uv: new Float32Array(p.length / 3 * 2), index: new Uint32Array(ix) }, 0));
  const cara = (g, y = cy) => at(g, [0, y + .03, z1 - .05], [PI / 2, 0, 0]); G.push(zona(cara(torus(.625, .068, n, 8)), 1, .6), zona(cara(lathe([[.17, -.20], [.40, -.10], [.585, .01]], n)), 2, 1), zona(at(sphere(.185, 20, 10), [0, cy + .03, z1 - .22], [0, 0, 0], [1, 1, .6]), 3, 1), zona(cara(torus(.712, .017, n, 6)), 6));
  for (const x of [-.55, .55]) G.push(zona(at(torus(.15, .022, 24, 8), [x, h - .22, z1 - .04], [PI / 2, 0, 0]), 5), zona(at(sphere(.11, 16, 8), [x, h - .22, z1 - .05], [0, 0, 0], [1, 1, .5]), 3, 0));
  for (const x of [-w + .1, w - .1]) for (const y of [.14, h - .08]) G.push(zona(at(cylinder(.024, .024, .02, 8), [x, y, z1 - .04], [PI / 2, 0, 0]), 5));
  const e = z1 + .008, m = .02; G.push(zona(tube([[-w + m, .05, e], [w - m, .05, e], [w - m, h + .01, e], [-w + m, h + .01, e], [-w + m, .05, e]], .017, 6), 4));
  return merge(G);
}

// ---- banderas: tela colgada del borde de arriba. vInst = tipo (0 franjas tumbadas, 1 estandarte, 2 con palo), fase, desplegada, vuelo ----
const TELA_V = `
vec3 tela(vec2 q,vec2 a,float t,vec4 d){ vec3 P; if(d.x>1.5){ float x=q.x,k=x/a.x; P=vec3(x-.06*k*k*a.x,q.y-.10*k*k*a.y+.03*sin(k*7.-t*5.+d.y),a.x*.13*k*sin(k*6.5-t*6.+d.y+q.y*1.2)); return P; }
  float y=-q.y,k=y/a.y; P=vec3(q.x*(1.-.03*k),-y*d.z,0.); P.z=d.w*(k*k*.55*sin(t*1.7+d.y)+.16*k*sin(q.x*2.1+t*2.3+d.y)+.10*sin(q.x*4.4-t*1.9+k*5.+d.y)*(.25+k))+.05*sin(q.x*9.+d.y)*(1.-.5*k); return P; }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 q=P.xy; float e=.02,t=uTime; vec3 c=tela(q,uTam,t,iData),x=tela(q+vec2(e,0.),uTam,t,iData)-c,y=tela(q+vec2(0.,e),uTam,t,iData)-c; P=c; N=normalize(cross(x,y)+vec3(0.,0.,1e-6)); }`;
// sin luz de escena a propósito: con los focos de colores encima, la franja negra salía verde
const TELA_S = `void surf(inout Surface s){ float k=vInst.x>.5&&vInst.x<1.5?vUV.x:vUV.y; vec3 c=k<.3333?vec3(.010,.010,.011):k<.6667?vec3(.70,.004,.006):vec3(1.,.60,.004); vec2 q=vOP.xy; float px=length(fwidth(q)),hi=1.-smoothstep(.0007,.003,px); float tr=(sin(q.x*2600.)*sin(q.y*2600.))*.5+.5; float dob=smoothstep(.022,.018,min(min(vUV.x,1.-vUV.x)*uTam.x,min(vUV.y,1.-vUV.y)*uTam.y)); float d=abs(dot(normalize(s.normal),normalize(vec3(.35,.45,.82)))); s.albedo=vec3(0.); s.emissive=c*uBrillo*(1.-.25*hi*tr)*(1.-.18*dob)*(.92+.12*noise(q*3.))*(.25+.75*d*d)*mix(.05,1.,uG.y)*(.35+.5*uF.z+.25*uF.y); }`;

// ---- llamas: tarjetas que miran a la cámara. vInst = fase, fuerza, paleta (0 fuego, 1 violeta), ladeo ----
const LLAMA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 o=vec3(iMat[3]),u=normalize(vec3(iMat[1])),v=normalize(uCam-o),r=normalize(cross(u,v)); float a=length(vec3(iMat[0])),h=length(vec3(iMat[1])); mat3 m=mat3(iMat); vec3 w=r*P.x*a+u*(P.y+.5)*h*mix(.35,1.,iData.y); P=inverse(m)*w; }`;
const LLAMA_S = `void surf(inout Surface s){ vec2 q=vec2(vUV.x*2.-1.,1.-vUV.y); float t=uTime*2.6+vInst.x*17.,y=q.y; float n=fbm(vec2(q.x*2.2+vInst.x*9.,y*2.6-t*1.6)),n2=noise(vec2(q.x*6.+3.,y*5.-t*3.1)); float x=q.x+(n-.5)*1.1*y+.18*sin(y*5.-t*2.)*y; float w=.62*pow(max(y+.02,0.),.35)*pow(max(1.-y,0.),.8)*(1.1+.5*n2); float d=smoothstep(w,w*.12,abs(x))*smoothstep(0.,.30,y); float al=d*smoothstep(1.,.45,y+(n2-.4)*.7); float nu=pow(al,2.2)*(1.-y*.8);
  vec3 c=vInst.z<.5?mix(vec3(1.4,.16,.02),vec3(5.,2.4,.5),nu):mix(vec3(.16,.015,.85),vec3(1.7,.75,4.6),nu*.9); s.albedo=vec3(0.); s.emissive=c*al*vInst.y*uFuego; s.alpha=1.; }`;

// ---- láseres: una cinta por rayo, colocada entera en el sombreador ----
const LASER_V = `
#ifdef VERTEX
out vec4 vRayo;
float sale(vec3 o,vec3 d){ vec3 a=(vec3(-22.6,0.,-20.)-o)/(d+vec3(1e-6)),b=(vec3(22.6,43.,48.)-o)/(d+vec3(1e-6)),m=max(a,b); return min(m.x,min(m.y,m.z)); }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float g=iData.y,j=iData.z,b=uF.x,sg=iData.w,M=uG.w; vec3 o,d; float com=floor(b/4.),on=1.,pal=com*.2;
  if(g<.5){ o=vec3(sg*2.05,9.35,13.2); float ab=.35+.55*(.5+.5*sin(b*.785)); float az=j*ab+sg*.16*sin(b*.39)+M*.55,el=.05+.17*sin(b*.785+j*2.2)-.06; d=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)); on=step(.22,hash21(vec2(iData.x,floor(b*2.)))); }
  else if(g<1.5){ o=vec3(sg*6.55,14.9,22.5+7.5*floor(j+.001)); float r=fract(j)*3.-1.; d=normalize(vec3(-sg*(.75+.35*sin(b*.785+r)),-.72+.30*r,.55*sin(b*.39+j*1.7)+r*.35+M*.6)); pal+=.4; on=step(.12,hash21(vec2(iData.x*1.7,floor(b)))); }
  else if(g<2.5){ o=vec3(0.,38.,20.); float a=j*6.28318+b*.196*(1.+uG.z)+M*.8,r=.34+.16*sin(b*.39); d=normalize(vec3(sin(a)*r,-1.,cos(a)*r+.12)); pal+=.8; }
  else { o=vec3(sg*6.3,1.35,16.8); float az=-sg*(.15+.5*(j*.5+.5))+M*.4,el=.32+.25*(j*.5+.5)+.12*sin(b*.785+sg); d=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)); pal+=.6; on=step(.3,fract(b*.5+j*.5)); }
  float L=sale(o,d); vec3 c=o+d*L*(P.y+.5),v=c-uCam; float D=length(v),w=.016+.0013*D; vec3 k=cross(d,v); k/=max(length(k),1e-4); P=c+k*P.x*2.*w*3.; vRayo=vec4(pal,on*uLas*(.018/(w*.55+.008)),L*(P.y*0.+uv.y),g); uv.y=aPos.y+.5; }
#endif
#ifdef FRAG
in vec4 vRayo;
#endif
`;
const LASER_S = `void surf(inout Surface s){ float x=(vUV.x*2.-1.)*3.; vec3 p=vWP; float hu=noise(p*.55+vec3(uTime*.25,-uTime*.1,uTime*.18)),h2=noise(p*3.1-vec3(0.,uTime*.4,0.)); float nu=exp(-x*x*2.6),ha=exp(-x*x*.45)*.10; vec3 c=tono(neon(vRayo.x)); s.albedo=vec3(0.); s.emissive=(c*(nu*1.7+ha*1.2)+vec3(1.)*pow(nu,5.)*.5)*(.25+1.05*hu*(.55+.9*h2))*vRayo.y*uF.z*uG.y*(.65+.6*uF.y)*soft(.12); s.alpha=1.; }`;
// lámina: el láser que barre tan deprisa que dibuja un techo de humo
const LAMINA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=P.x*1.7+uG.w*.4,r=(P.y+.5)*42.,e=iData.x*.055+.07*sin(uF.x*.39+iData.x*2.)-.055; P=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e))*r+vec3(0.,8.9,13.2); }`;
const LAMINA_S = `void surf(inout Surface s){ vec3 p=vWP; float r=length(p.xz-vec2(0.,13.2)); vec2 q=p.xz*.16; float h=fbm(q+vec2(uTime*.10,-uTime*.16)+1.8*fbm(q*1.7-uTime*.07)),h2=fbm(p.xz*.9+uTime*.2); float v=smoothstep(.32,.72,h)*(.35+h2),bo=smoothstep(.5,.485,abs(vUV.x-.5)); vec3 c=tono(neon(floor(uF.x/4.)*.2+.2)); s.albedo=vec3(0.); s.emissive=c*(v*.10+.003)*bo*smoothstep(1.,4.,r)*smoothstep(42.,18.,r)*uLas*uF.z*uG.y*(.55+.6*uF.y)*soft(.5); s.alpha=1.; }`;

// ---- la esfera: por fuera, tinta negra con el borde encendido; por dentro, vacío con agua en el suelo ----
const ESF_S = `void surf(inout Surface s){ vec3 d=normalize(vOP),V=normalize(uCam-vWP); float t=uTime,nv=abs(dot(d,V)); s.albedo=vec3(0.); vec3 q=d*3.2+vec3(0.,-t*.55,t*.2); float n=fbm(q+1.6*fbm(q*1.6+t*.3)),ve=1.-abs(2.*n-1.);
  if(gl_FrontFacing){ float bo=pow(1.-nv,3.2),ra=smoothstep(.90,.99,ve); s.emissive=vec3(.30,.05,1.)*(bo*7.+ra*(1.2+6.*bo))+vec3(1.6,1.2,2.6)*pow(1.-nv,14.)*3.; }
  else { float al=smoothstep(-.1,.5,d.y); s.emissive=vec3(.16,.02,.55)*(pow(ve,9.)*.22*(1.-al)+.004)*uDentro; } }`;
const AGUA_S = `void surf(inout Surface s){ vec3 p=vWP; vec2 q=p.xz-vec2(${f(RAVE.centro[0])},${f(RAVE.centro[2])}); float r=length(q); if(r>uRad*.999) discard; float t=uTime,o=0.; vec2 g=vec2(0.); for(int i=0;i<3;i++){ float f0=float(i)*1.7,w=r*(3.4+f0)-t*(4.5+f0),a=exp(-r*.10)/(3.4+f0); g+=q/max(r,.1)*cos(w)*a*.35; } vec3 V=normalize(uCam-p),n=normalize(vec3(g.x,1.,g.y)); vec3 Q=reflect(-V,n); Q.y=abs(Q.y); float F=.05+.95*pow(1.-max(dot(n,V),0.),5.);
  vec3 c=vec3(0.),L=uLuna.xyz-p; float al=dot(L,Q); if(al>0.){ float e=length(L-Q*al); c+=vec3(.42,.06,1.5)*(smoothstep(uLuna.w,uLuna.w*.9,e)*1.6+exp(-max(e-uLuna.w,0.)*1.1)*.55); } float bo=smoothstep(.10+.02*r,.0,uRad-r); s.albedo=vec3(0.); s.emissive=c*F*uDentro+vec3(.9,.35,3.)*bo*3.*(1.-uDentro)*step(uRad,33.); }`;
const LUNA_S = `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q)*1.9,t=uTime,a=atan(q.y,q.x); float n=fbm(vec3(q*2.4,t*.35)),d=smoothstep(1.02,.94,r),h=exp(-max(r-.95,0.)*4.2)*step(.94,r)*smoothstep(1.9,1.2,r); float ra=pow(noise(vec2(a*5.,t*.8-r*1.4)),3.); vec3 c=vec3(.26,.035,.95)*d*(.75+.7*n)+vec3(1.,.55,2.3)*smoothstep(.10,.0,abs(r-.97))*.9+vec3(.30,.05,1.1)*h*(.5+1.6*ra); s.albedo=vec3(0.); s.emissive=c*uDentro; s.alpha=1.; }`;

// ---- la última imagen, hecha pedazos ----
const TROZO_V = `
#ifdef VERTEX
flat out vec4 vTr;
vec3 gira(vec3 p,vec3 e,float a){ float c=cos(a),s=sin(a); return p*c+cross(e,p)*s+e*dot(e,p)*(1.-c); }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 c=aNrm.xy; float h=aNrm.z,h2=fract(h*17.31),h3=fract(h*43.7),t=max(uT-.05-.16*length(c-uImp.xy)*(.6+.6*h),0.); vec2 A=uImp.zw; vec3 e=normalize(vec3(h-.5,h2-.5,h3-.5)); vec3 l=vec3((P.xy-c)*A,0.); l=gira(l,e,t*(2.+7.*h2)); vec2 r=c-uImp.xy; vec3 o=vec3(c*A+r*A*t*(.5+1.1*h)+vec2(0.,-2.3*t*t),t*(.9*h3+.25)*1.4-1.35*t*t*h2); vec3 q=l+o; float z=1.-min(o.z,.86); N=gira(vec3(0.,0.,1.),e,t*(2.+7.*h2)); vec3 n=N; N=normalize(uX*n.x+uY*n.y+uZ*n.z); P=uCam+(uX*q.x+uY*q.y)-uZ*(z-l.z); vTr=vec4(t,h,h2,step(2.2,t)); }
#endif
#ifdef FRAG
flat in vec4 vTr;
#endif
`;
const TROZO_S = `void surf(inout Surface s){ if(vTr.w>.5) discard; float e=vUV2.x,px=fwidth(e); vec3 c=texture(uFoto,vUV).rgb; float gi=smoothstep(0.,.1,vTr.x); vec3 V=normalize(uCam-vWP); float esp=pow(max(dot(reflect(-V,s.normal),normalize(uY+uX*.4+uZ*.5)),0.),18.); if(!gl_FrontFacing) c=c*.35+vec3(.02,.01,.05); float g=smoothstep(1.6,.2,e/max(px,1e-5)); c=mix(c*uK,vec3(1.5,1.3,2.1)*uK2,g*(.35+.45*gi)*smoothstep(0.,.02,uT)); s.albedo=vec3(0.); s.emissive=c+vec3(1.3,1.2,1.5)*esp*gi*uK2; }`;
// pantalla partida por un golpe en (ix, iy): anillos y radios torcidos que comparten vértices, así que al principio no se nota nada
function trozos(ix, iy, nr, na) {
  const Q = rng(71), p = [], n = [], u = [], u2 = [], id = [], P = []; for (let r = 0; r <= nr; r++) { P.push([]); for (let a = 0; a < na; a++) { const k = r === 0 ? 0 : Math.pow(r / nr, 1.7) * 3.1, t = (a + (r && r < nr ? (Q() - .5) * .75 : 0) + (r % 2) * .5) / na * 2 * PI, q = k * (r && r < nr ? .82 + .36 * Q() : 1); P[r].push([ix + Math.cos(t) * q, iy + Math.sin(t) * q]); } }
  const tri = (a, b, c) => { const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3], h = Q(), A = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), al = (d, e) => A / Math.max(1e-5, Math.hypot(e[0] - d[0], e[1] - d[1])), o = p.length / 3, H = [al(b, c), al(c, a), al(a, b)]; if (Math.min(...[a, b, c].map((v) => Math.abs(v[0]))) > 1.02 && Math.sign(a[0]) === Math.sign(b[0]) && Math.sign(b[0]) === Math.sign(c[0])) return; if (Math.min(...[a, b, c].map((v) => Math.abs(v[1]))) > 1.02 && Math.sign(a[1]) === Math.sign(b[1]) && Math.sign(b[1]) === Math.sign(c[1])) return; if (A < 1e-7) return;
    // cada triángulo se parte en tres hacia su centro: así vUV2.x mide lo cerca que está el borde
    [[a, b], [b, c], [c, a]].forEach(([d, e], i) => { const z = o + i * 3; for (const [v, k] of [[d, 0], [e, 0], [m, 1]]) { p.push(v[0], v[1], 0); n.push(m[0], m[1], h); u.push(v[0] * .5 + .5, v[1] * .5 + .5); u2.push(k * H[2 - i] / 3, 0); } id.push(z, z + 1, z + 2); }); };
  for (let r = 0; r < nr; r++) for (let a = 0; a < na; a++) { const b = (a + 1) % na, A = P[r][a], B = P[r][b], C = P[r + 1][a], D = P[r + 1][b]; if (r === 0) tri(A, C, D); else if (Q() > .5) { tri(A, C, D); tri(A, D, B); } else { tri(A, C, B); tri(B, C, D); } }
  return { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), uv2: new Float32Array(u2), index: new Uint32Array(id) };
}

export async function buildDominio(E, { q = 1, nave } = {}) {
  const hi = E.hi && q >= .6, root = E.group(), salon = E.group(), F = [0, 0, 0, 0], G = [0, 1, 0, 0], busca = (n) => nave.root.children.find((o) => o.mat?.name === n), pausa = () => new Promise((r) => setTimeout(r)); root.add(salon);
  // ---- la nave, otra vez: mismas mallas y copias, sin gastar memoria, con materiales de fiesta. Sin bancos, altar ni velas ----
  const suelo0 = busca('sagrada-suelo'), i0 = nave.root.children.indexOf(suelo0), piedra0 = busca('sagrada-piedra'), tL = piedra0.mat.u.uLuz, uni = { uF: F, uG: G };
  const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 512; { const g = cv.getContext('2d'); await Promise.race([document.fonts?.load('400 200px Anton'), new Promise((r) => setTimeout(r, 800))])?.catch?.(() => {}); g.fillStyle = '#000'; g.fillRect(0, 0, 4096, 512); g.fillStyle = '#fff'; g.font = '400 400px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SAGRADA RAVEMILIA', 1300, 276, 2500); g.fillText('144 AÑOS', 3340, 276, 1300); }
  const texto = E.tex(cv, { srgb: false }), gemelo = (o, mat) => { const n = E.obj({ geo: o.geo, mat, order: o.order, cull: o.cull }); if (o.imat) { n.imat = o.imat; n.icap = o.icap; n.count = o.count; n.idata = o.idata; } n.bounds = o.bounds; n.pos = [...o.pos]; salon.add(n); return n; };
  const comun = { ...uni, uTexto: texto }, V = PIEL_V(tL.w, tL.h / 2), VAC = '#ifdef VERTEX_NUNCA\n#endif\n', tG = piedra0.mat.u.uGrano, cols = suelo0.mat.u.uCols, uTorre = [0, 0, FRENTE];
  const mPiedra = E.mat({ name: 'dominio-piedra', vert: VAC, glsl: FIESTA + V, surf: PIEDRA_S, cast: false, uniforms: { ...comun, uLuz: tL, uGrano: tG } }), mSuelo = E.mat({ name: 'dominio-suelo', vert: VAC, glsl: FIESTA + V, surf: SUELO_S(cols.length / 4), cast: false, uniforms: { ...comun, uLuz: tL, uGrano: tG, uCols: cols, uTorre } });
  for (let i = 0; i <= i0; i++) gemelo(nave.root.children[i], i === i0 ? mSuelo : mPiedra); await pausa();
  const cristal0 = busca('sagrada-cristal'); gemelo(cristal0, E.mat({ name: 'dominio-cristal', side: 'double', unlit: true, cast: false, glsl: FIESTA, surf: CRISTAL_S, uniforms: { ...comun, uVidrio: cristal0.mat.u.uVidrio } }));
  gemelo(busca('sagrada-medallon'), E.mat({ name: 'dominio-medallon', side: 'double', unlit: true, cast: false, glsl: RITMO, uniforms: uni, surf: `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q); if(r>1.) discard; float o=smoothstep(.10,.03,abs(r-fract(uF.x*.5+vInst.x)))+smoothstep(.06,.02,abs(r-.93)); s.albedo=vec3(0.); s.emissive=tono(neon(vInst.x+floor(uF.x)*.2))*(o*3.+.15)*uF.z*llega(vWP); }` }));
  gemelo(busca('sagrada-claraboya'), E.mat({ name: 'dominio-claraboya', side: 'double', unlit: true, cast: false, glsl: RITMO, uniforms: uni, surf: `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q); if(r>1.) discard; s.albedo=vec3(0.); s.emissive=tono(neon(floor(uF.x)*.2+vWP.z*.02))*(4.5*exp(-r*r*3.)*uF.y+smoothstep(.12,.04,abs(r-.9)))*uF.z*llega(vWP); }` }));
  const oscuro = E.mat({ name: 'dominio-marco', cast: false, glsl: RITMO, uniforms: uni, surf: 'void surf(inout Surface s){ s.albedo=vec3(.12,.11,.13); s.rough=.6; gAmb=.4; float k=pow(max(dot(s.normal,normalize(uCam-vWP)),0.),6.); s.emissive=tono(neon(floor(uF.x/2.)*.2+vWP.y*.05))*k*(.25+1.6*uF.y)*uF.z*llega(vWP); }' }); gemelo(busca('sagrada-aro'), oscuro); gemelo(busca('sagrada-marco'), oscuro);
  { const hojas = nave.root.children.find((o) => !o.isObj && o.children.length === 2 && o.children[0].mat?.name === 'sagrada-puerta'), m = E.mat({ name: 'dominio-puerta', cast: false, surf: 'void surf(inout Surface s){ s.albedo=vec3(.10,.06,.035); s.metal=.7; s.rough=.45; gAmb=.4; }' }); for (const o of hojas?.children || []) { const n = gemelo(o, m); n.rot = [0, 0, 0]; } }
  await pausa();

  // ---- torre de altavoces, tarima, tubos ----
  const torre = E.group(), tarima = E.group(); salon.add(torre, tarima);
  { const M = [], D = []; T_.filas.forEach((n, j) => { for (let i = 0; i < n; i++) { M.push(...trs(m4(), [(i - (n - 1) / 2) * CW, T_.pos[1] + j * CH, T_.pos[2]], [0, 0, 0], 1)); D.push(i * 3 + j * 7, 1, 0, 0); } });
    torre.add(E.obj({ geo: altavoz(hi), instances: new Float32Array(M), inst: new Float32Array(D), mat: E.mat({ name: 'altavoces', glsl: RITMO, uniforms: uni, vert: CAJA_V, surf: CAJA_S }) }));
    const w = TA.x[1] - TA.x[0], d = TA.z[1] - TA.z[0], zc = (TA.z[0] + TA.z[1]) / 2, g = [zona(at(box(w, TA.y, d), [0, TA.y / 2, zc]), 0)], L = (y) => [[TA.x[0], y, TA.z[0]], [TA.x[0], y, TA.z[1]], [TA.x[1], y, TA.z[1]], [TA.x[1], y, TA.z[0]]]; for (const y of [.05, TA.y]) g.push(zona(tube(L(y), .028, 6), 1));
    tarima.add(E.obj({ geo: merge(g), mat: E.mat({ name: 'tarima', glsl: FIESTA, uniforms: comun, surf: `void surf(inout Surface s){ vec3 p=vWP; s.ao=1.; if(vCol.r*255./16.>.5){ s.albedo=vec3(.02); s.emissive=tono(RO)*(1.2+3.4*uF.y)*uG.y; return; } s.albedo=vec3(.022,.02,.026)*(.7+.6*noise(p*60.)); s.rough=.34; if(vN.z>.5){ vec2 q=vec2(p.x,vOP.y),C=vec2(.06),i=(floor(q/C)+.5)*C,g=fract(q/C)-.5; float t=texture(uTexto,vec2(i.x/9.2+uF.x*.06,.5-(i.y-.6)/1.15)).r; s.emissive=tono(mix(VI*.10,LI*3.2,t))*mix(1.,smoothstep(.5,.25,length(g))*1.8,smoothstep(.05,.02,length(fwidth(p))))*uF.z*uG.y; } else if(vN.y>.5){ vec2 g=abs(fract(p.xz/1.1)-.5); float j=smoothstep(.485,.495,max(g.x,g.y)); s.albedo*=1.-.6*j; } }` }) })); }
  const tubos = [], bocas = []; { const m = E.mat({ name: 'tubos de escape', surf: 'void surf(inout Surface s){ float k=clamp(vUV2.x,0.,1.); s.albedo=mix(vec3(.72,.72,.75),mix(vec3(.55,.38,.20),vec3(.26,.20,.50),smoothstep(.55,.95,k)),smoothstep(.3,.6,k)); s.metal=1.; s.rough=.16+.10*noise(vOP*9.); s.ao=1.; }' });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const y = 1.75 + i * 1.75, L = 1.5 + .22 * i, x0 = i < 2 ? 2 * CW : 1.5 * CW, c = spline([[0, 0, 0], [s * .55 * L, .02, .10], [s * L, .25, .22], [s * (L + .30), 1.0, .30], [s * (L + .42), 2.1, .34]]), pts = Array.from({ length: 33 }, (_, k) => c(k / 32)), g = merge([0, .24, -.24].map((d) => at(tube(pts, .15, 14), [0, d * .25, d]))), B = lathe([[.15, 0], [.16, .10], [.235, .26], [.215, .27], [.14, .10]], 18); const p1 = pts[32], dir = Math.atan2(-(p1[0] - pts[29][0]), p1[1] - pts[29][1]);
        const G2 = merge([g, ...[0, .24, -.24].map((d) => at(B, [p1[0], p1[1] + d * .25 - .03, p1[2] + d], [0, 0, dir]))]), n = G2.position.length / 3, u2 = new Float32Array(n * 2); for (let k = 0; k < n; k++) u2[k * 2] = G2.position[k * 3 + 1] / 2.1; const o = E.obj({ geo: { ...G2, uv2: u2 }, mat: m }); o.pos = [s * (x0 - .12), y, T_.pos[2] + .35]; o.lado = s; torre.add(o); tubos.push(o); for (const d of [0, .24, -.24]) bocas.push({ i, s, dir, p: [o.pos[0] + p1[0], y + p1[1] + d * .25 + .2, o.pos[2] + p1[2] + d] }); } }
  // llamas: 18 en los tubos y 26 violetas para la mano; se colocan por separado
  const mLlama = (n) => E.mat({ name: n, blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uFuego: 1 }, vert: LLAMA_V, surf: LLAMA_S }), geoLl = card(1, 1, 1, 4);
  const llM = new Float32Array(bocas.length * 16), llD = new Float32Array(bocas.length * 4), fuego = E.obj({ geo: geoLl, instances: llM, inst: llD, static: false, cull: false, order: 4, mat: mLlama('fuego') }); salon.add(fuego); bocas.forEach((b, i) => { trs(llM.subarray(i * 16, i * 16 + 16), b.p, [0, 0, b.dir], [.95, 2.5, 1]); llD.set([i * .37 % 1, 0, 0, 0], i * 4); }); fuego.setInstances(llM);
  const NV = 26, viM = new Float32Array(NV * 16), viD = new Float32Array(NV * 4), llamas = E.obj({ geo: geoLl, instances: viM, inst: viD, static: false, cull: false, order: 4, mat: mLlama('llama violeta') }); llamas.visible = false; root.add(llamas); llamas.coloca = (c, k, tam = 1) => { const Q = rng(8); for (let i = 0; i < NV; i++) { const a = Q() * 2 * PI, r = (.12 + .30 * Math.sqrt(Q())) * tam, h = (.45 + .8 * Q()) * tam; trs(viM.subarray(i * 16, i * 16 + 16), [c[0] + Math.sin(a) * r, c[1] - .10 * tam, c[2] + Math.cos(a) * r * .5 - .12 * tam], [0, 0, (Q() - .5) * .3 - Math.sin(a) * r * .4], [h * .55, h, 1]); viD.set([Q(), k * (.35 + .5 * Q()), 1, 0], i * 4); } llamas.setInstances(viM, NV, viD); };

  // ---- banderas alemanas: dos grandes colgadas a los lados de la torre y ocho estandartes entre las columnas ----
  const mTela = (w, h, b) => E.mat({ name: 'bandera', side: 'double', unlit: true, glsl: RITMO, uniforms: { ...uni, uTam: [w, h], uBrillo: b * 10 }, vert: TELA_V, surf: TELA_S }), tela = (w, h, nx, ny, centro = true) => at(card(w, h, nx, ny), [centro ? 0 : w / 2, centro ? -h / 2 : 0, 0]), grandes = [], barras = [];
  const cuelga = (w, h, L, tipo, b) => { const M = new Float32Array(L.length * 16), D = new Float32Array(L.length * 4); L.forEach(([p, yaw, fase], i) => { trs(M.subarray(i * 16, i * 16 + 16), p, [0, yaw, 0], 1); D.set([tipo, fase, 0, tipo ? .5 : .8], i * 4); barras.push(at(tube([[-w / 2 - .25, 0, 0], [w / 2 + .25, 0, 0]], .04, 8), p, [0, yaw, 0])); for (const s of [-1, 1]) barras.push(at(tube([[s * w / 2, 0, 0], [s * w / 2, 22, 0]], .009, 4), p, [0, yaw, 0])); }); const o = E.obj({ geo: tela(w, h, 30, 18), instances: M, inst: D, static: false, cull: false, mat: mTela(w, h, b) }); o.D = D; salon.add(o); grandes.push(o); };
  cuelga(5.4, 3.24, [[[-7.0, 13.6, 17.4], .16, 0], [[7.0, 13.6, 17.4], -.16, 2.1]], 0, .10); cuelga(1.7, 5.2, [26.25, 33.75, 41.25].flatMap((z, i) => [[[-7.5, 11.5, z], PI / 2, i * 1.3], [[7.5, 11.5, z], -PI / 2, i * 1.7 + 1]]), 1, .07);
  const percha = E.obj({ geo: merge(barras), mat: E.mat({ name: 'percha', color: [.03, .03, .035], roughness: .4, metalness: .6 }) }); salon.add(percha);
  const bandera = ({ w = 1.5, h = .9, palo = 2, fase = 0, brillo = .10 } = {}) => { const g = E.group(), t = E.obj({ geo: tela(w, h, 22, 12, false), instances: m4(), inst: new Float32Array([2, fase, 1, 1]), static: false, bounds: [w / 2, 0, 0, w], mat: mTela(w, h, brillo) }); t.pos = [.012, palo - h / 2 - .03, 0]; g.add(t, E.obj({ geo: merge([at(cylinder(.013, .015, palo, 10), [0, palo / 2, 0]), at(sphere(.026, 10, 8), [0, palo, 0])]), mat: E.mat({ name: 'palo de bandera', color: [.55, .42, .26], roughness: .5 }) })); return { root: g }; };

  // ---- láseres, lámina de humo y cañones de luz ----
  const uLas = { uLas: 0 }, mLas = E.mat({ name: 'láseres', blend: 'add', unlit: true, side: 'double', cast: false, glsl: RITMO + LASER_V, uniforms: { ...uni, ...uLas }, vert: VAC, surf: LASER_S }), mLam = E.mat({ name: 'lámina', blend: 'add', unlit: true, side: 'double', cast: false, glsl: RITMO, uniforms: { ...uni, ...uLas }, vert: LAMINA_V, surf: LAMINA_S });
  { const L = [], n0 = hi ? 9 : 5; for (const s of [-1, 1]) { for (let i = 0; i < n0; i++) L.push([0, i / (n0 - 1) * 2 - 1, s]); for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) L.push([1, k + i / 3 + .01, s]); for (let i = 0; i < 4; i++) L.push([3, i / 3 * 2 - 1, s]); } const n2 = hi ? 14 : 8; for (let i = 0; i < n2; i++) L.push([2, i / n2, 1]);
    const M = new Float32Array(L.length * 16), D = new Float32Array(L.length * 4); L.forEach(([g, j, s], i) => { trs(M.subarray(i * 16, i * 16 + 16), [0, 0, 0], [0, 0, 0], 1); D.set([i, g, j, s], i * 4); }); salon.add(E.obj({ geo: card(1, 1, 1, 14), instances: M, inst: D, mat: mLas, cull: false, order: 9 }));
    const M2 = new Float32Array(32); trs(M2.subarray(0, 16), [0, 0, 0], [0, 0, 0], 1); trs(M2.subarray(16, 32), [0, 0, 0], [0, 0, 0], 1); salon.add(E.obj({ geo: card(1, 1, 28, 20), instances: M2, inst: new Float32Array([-1, 0, 0, 0, 1.4, 0, 0, 0]), mat: mLam, cull: false, order: 8 })); }
  const NH = hi ? 8 : 4, haces = buildBeams(E, { count: NH, steps: hi ? 6 : 4, name: 'cañones de luz' }), hz = Array.from({ length: NH }, (_, i) => ({ pos: [(i % 2 ? 1 : -1) * 6.3, 15.2, 20 + (i >> 1) * 7.5], dir: [0, -1, 0], color: [1, 1, 1], gain: 0, angle: 5, len: 26, r0: .16 })); salon.add(haces.root);

  // ---- el cable: del costado de la torre, por la nave lateral, hasta el cuadro de obra junto al capataz ----
  const cable = E.group(), CB = RAVE.pavo, cuadro = [CB[0] + 1.25, 0, CB[2] + .15], toma = [cuadro[0] - .27, .52, cuadro[2] + .06], uTira = [0, 0, 0]; salon.add(cable);
  { const Q = rng(4), pts = [[-4.7, 1.9, 12.6], [-5.6, 1.5, 12.8], [-7.0, .06, 13.4], [-9.2, .05, 16], [-9.6, .05, 21], [-9.2, .05, 27], [-9.7, .05, 32.5], [-7.2, .05, 36.9], [-3.4, .05, 37.9], [.4, .05, 37.2], [1.6, .05, 37.5], [cuadro[0] - 1.05, .10, cuadro[2] + .45], [cuadro[0] - .62, .42, cuadro[2] + .12], [toma[0] - .16, toma[1], toma[2]]], c = spline(pts.map((v, i) => (i > 2 && i < 11 ? [v[0] + (Q() - .5) * .6, v[1], v[2]] : v))), n = 220, L = Array.from({ length: n + 1 }, (_, i) => c(i / n)), g = tube(L, .034, 8), N = g.position.length / 3, u2 = new Float32Array(N * 2), w = N / (n + 1); for (let i = 0; i < N; i++) u2[i * 2] = Math.floor(i / w) / n;
    cable.add(E.obj({ geo: { ...g, uv2: u2 }, cull: false, mat: E.mat({ name: 'cable', uniforms: { uTira }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=smoothstep(.80,.995,aUV2.x); P+=uTira*k*k; }', surf: 'void surf(inout Surface s){ s.albedo=vec3(.85,.30,.02)*(.8+.2*noise(vOP*40.)); s.rough=.42; s.ao=1.; }' }) }));
    const clav = E.group(), goma = E.mat({ name: 'clavija', color: [.03, .035, .05], roughness: .45 }), lat = E.mat({ name: 'patillas', color: [.85, .68, .35], metalness: 1, roughness: .25 }); clav.add(E.obj({ geo: merge([at(cylinder(.062, .075, .13, 18), [-.02, 0, 0], [0, 0, -PI / 2]), at(cylinder(.036, .058, .10, 14), [-.13, 0, 0], [0, 0, -PI / 2])]), mat: goma }), E.obj({ geo: merge([-.022, .022].map((z) => at(cylinder(.010, .010, .085, 10), [.085, 0, z], [0, 0, -PI / 2]))), mat: lat })); clav.pos = toma; cable.add(clav); cable.clavija = clav;
    const cx = E.obj({ geo: merge([zona(at(box(.52, .72, .34), [0, .56, 0]), 0), zona(at(box(.56, .05, .38), [0, .94, 0]), 1), ...[-.2, .2].map((x) => zona(at(box(.05, .22, .30), [x, .10, 0]), 1)), zona(at(cylinder(.085, .085, .03, 20), [-.27, .52, .06], [0, 0, PI / 2]), 1), zona(at(sphere(.030, 12, 8), [.14, .78, .175]), 2), zona(at(box(.30, .16, .01), [-.05, .72, .175]), 3)]), mat: E.mat({ name: 'cuadro de obra', uniforms: { uLed: 1 }, surf: 'void surf(inout Surface s){ int z=int(vCol.r*255./16.+.5); s.ao=1.; float n=noise(vOP*30.); if(z==0){ s.albedo=vec3(.92,.50,.02)*(.8+.25*n); s.rough=.42; } else if(z==1){ s.albedo=vec3(.03); s.rough=.55; } else if(z==2){ s.albedo=vec3(.03); s.emissive=mix(vec3(.3,.0,.0),vec3(.2,5.,.6),uLed); } else { vec2 q=vOP.xy; float r=step(.5,fract((q.x+q.y)*12.)); s.albedo=mix(vec3(.02),vec3(.9,.55,.02),r); } }' }) }); cx.pos = cuadro; cable.add(cx); cable.cuadro = cx; }
  // p: punto del mundo donde va la clavija, o nada si sigue enchufada
  cable.lleva = (p, rot = [0, 0, 0]) => { const c = cable.clavija, o = p || toma; c.pos = [o[0], o[1], o[2]]; c.rot = rot; c.dirty = true; for (let i = 0; i < 3; i++) uTira[i] = o[i] - toma[i]; cable.cuadro.mat.u.uLed = p ? 0 : 1; };

  // ---- la esfera ----
  const esfera = E.group(), C = RAVE.centro, uD = { uDentro: 0 }, uL = [C[0], 2.6, C[2] - 9, 2.9], mE = E.mat({ name: 'esfera', side: 'double', unlit: true, cast: false, uniforms: { ...uD }, surf: ESF_S }), mA = E.mat({ name: 'agua negra', unlit: true, cast: false, uniforms: { ...uD, uRad: 1, uLuna: uL }, surf: AGUA_S }), mL = E.mat({ name: 'luna violeta', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { ...uD }, surf: LUNA_S });
  const bolaE = E.obj({ geo: sphere(1, hi ? 72 : 40, hi ? 48 : 26), mat: mE, cull: false }), agua = E.obj({ geo: at(card(2, 2), [0, 0, 0], [-PI / 2, 0, 0]), mat: mA, cull: false }), luna = E.obj({ geo: card(2, 2), mat: mL, cull: false, order: 1 }); luna.pos = uL.slice(0, 3); luna.scale = uL[3] * 1.9; bolaE.pos = [C[0], 0, C[2]]; agua.pos = [C[0], .012, C[2]]; esfera.add(bolaE, agua, luna); esfera.visible = false; root.add(esfera);
  esfera.pon = (r, dentro, suelo = true) => { agua.visible = suelo; bolaE.scale = r; bolaE.dirty = true; agua.scale = r; agua.dirty = true; mA.u.uRad = r; mE.u.uDentro = mA.u.uDentro = mL.u.uDentro = dentro; luna.visible = dentro > .01 && r > 13; };

  // ---- la rotura ----
  const ejes = { uX: [1, 0, 0], uY: [0, 1, 0], uZ: [0, 0, 1] }, mT = E.mat({ name: 'cristales', unlit: true, side: 'double', cast: false, glsl: 'uniform sampler2D uFoto;\n' + TROZO_V, uniforms: { ...ejes, uFoto: E.white, uT: 0, uImp: [.30, -.42, 1, 1], uK: 1, uK2: 1 }, vert: VAC, surf: TROZO_S }), cristales = E.obj({ geo: trozos(.30, -.42, hi ? 9 : 6, hi ? 26 : 16), mat: mT, cull: false, order: 50 }); cristales.visible = false; root.add(cristales); let expo = 1;
  // guarda la última imagen; hay que llamarlo antes de cambiar de decorado
  cristales.guarda = () => { mT.u.uFoto = E.copiaPantalla?.() || E.white; expo = E.post.exposure; };
  // t: segundos desde el golpe; cam: la cámara de este fotograma; exposicion: la del decorado que hay detrás
  cristales.pon = (t, cam, exposicion = 1) => { const z = [0, 1, 2].map((i) => cam.pos[i] - cam.target[i]), l = Math.hypot(...z), Z = z.map((v) => v / l), h = Math.hypot(Z[0], Z[2]) || 1, x = [Z[2] / h, 0, -Z[0] / h], y = [Z[1] * x[2] - Z[2] * x[1], Z[2] * x[0] - Z[0] * x[2], Z[0] * x[1] - Z[1] * x[0]], r = cam.roll || 0, c = Math.cos(r), s = Math.sin(r); for (let i = 0; i < 3; i++) { ejes.uX[i] = x[i] * c + y[i] * s; ejes.uY[i] = y[i] * c - x[i] * s; ejes.uZ[i] = Z[i]; } const ty = Math.tan(cam.fov * PI / 360); mT.u.uImp[2] = ty * E.canvas.width / E.canvas.height * 1.003; mT.u.uImp[3] = ty * 1.003; mT.u.uT = t; mT.u.uK = expo / exposicion; mT.u.uK2 = 1 / exposicion; };

  // ---- luces ----
  const cen = [0, 1.2, 24], foco = { pos: [-5, 24, 33], target: [0, 1, 22], color: [0, 0, 0], angle: 34, soft: .6, size: 1.2, shadow: true, on: 1 }, contra = { pos: [3.5, 12, 10], target: [0, .5, 27], color: [0, 0, 0], angle: 46, soft: .5, size: 1.5, shadow: false, on: 1 }, alto = { pos: [0, 5.5, 28], target: [0, 10.4, 12], color: [0, 0, 0], angle: 24, soft: .5, size: 1, shadow: false, on: 1 }, tel = [-1, 1].map((s) => ({ pos: [s * 3, 6, 29], target: [s * 7, 12, 17.4], color: [0, 0, 0], angle: 14, soft: .5, size: 1, shadow: false, on: 1 }));
  const pts = [[-4.6, 3.2, 18.4], [4.6, 3.2, 18.4], [-6, 4.4, 28], [6, 4.4, 24], [0, 5.2, 33]].map((pos) => ({ pos, color: [0, 0, 0], radius: 15, soft: 1.2, on: 1 })), NE = [[.30, .05, 1], [1, .04, .34], [1, .48, .03], [.40, 1, .04], [.03, .70, 1]];
  const look = { lights: [foco, contra, alto, ...tel], points: pts, halos: [], ambient: [.010, .007, .020], envSpec: .7, envDiff: .35, shadowFocus: { c: cen, r: 13 }, clear: [.002, .001, .004], fog: { color: [.020, .006, .052], density: .009, falloff: .05, base: 0 }, capture: [0, 3, 27],
    post: { pelicula: 1, exposure: 1, contrast: .52, sat: 1.22, bloom: .12, streak: .05, vignette: .34, grain: .016, ca: .003, sharpen: .35, tint: [1, 1, 1], lift: [0, 0, 0], ao: .6, aoRadius: .9, contacto: [0, 0], rebote: .25, aoSombra: .5, shutter: .5, flash: [1, 1, 1, 0], black: 0, bar: 0 } };
  const pinta = (o, c, k) => { for (let i = 0; i < 3; i++) o[i] = c[i] * k; };
  function pon(u, { mando = 0 } = {}) {
    const p = pulso(u), sube = smooth(R.decora, golpe(8), u), mt = smooth(R.mati, R.mati + .15, u) * (1 - smooth(R.dj - .1, R.dj, u)), co = u < R.tiron ? 1 : Math.max(0, 1 - (u - R.tiron) / .16) * (Math.sin(u * 190) > -.2 ? 1 : .3), dr = u >= R.drop && u < R.pavo ? 1 : 0;
    F[0] = Math.max(0, p.b); F[1] = p.k * co; F[2] = lerp(.55 + .45 * sube, .16, mt) * co; F[3] = u < R.decora ? 0 : 6 + 58 * smooth(R.decora - .05, golpe(6), u); G[0] = mt; G[1] = co; G[2] = dr; G[3] = mando;
    let y = -ALTO; for (const t of SALE.filas) y += CH * brinco(u - t); torre.pos = [0, y - .001, 0]; torre.dirty = true; tarima.pos = [0, -TA.y * (1 - brinco(u - R.decora, .2)) - .002, 0]; tarima.dirty = true; uTorre[1] = Math.max(0, y + ALTO); D.cima = RAVE.cima[1] + y;
    tubos.forEach((o, i) => { const k = brinco(u - SALE.tubos[i >> 1], .3); o.visible = k > 0; o.scale = Math.max(.001, k); o.rot = [0, 0, o.lado * (1 - k) * 1.4]; o.dirty = true; });
    let fu = 0; for (let i = 0; i < bocas.length; i++) { const b = bocas[i], v = u - SALE.tubos[b.i], g = v > .2 && co > .5 && !mt ? Math.max(1.5 * Math.exp(-(v - .2) * 2.2), dr ? 1 : (Math.floor(p.b) % 4 === b.i ? .9 : .12)) * (.25 + p.k) : 0; llD[i * 4 + 1] = Math.min(1.3, g); fu += g; } fuego.visible = fu > .01; if (fuego.visible) fuego.setData(llD);
    grandes.forEach((o, j) => { for (let i = 0; i < o.D.length / 4; i++) { const k = brinco(u - SALE.banderas - (j ? .12 * (i >> 1) : 0), .45); o.D[i * 4 + 2] = Math.max(.004, k); } o.setData(o.D); o.visible = u > SALE.banderas; }); percha.visible = u > SALE.banderas - .02;
    mLas.u.uLas = mLam.u.uLas = u < SALE.laseres || mt > .5 ? 0 : (.75 + .35 * dr) * smooth(SALE.laseres, SALE.laseres + .1, u); cable.visible = u > golpe(8);
    const com = Math.floor(F[0] / 4), eh = F[2] * (.35 + .9 * F[1]) * (mt > .5 ? 0 : 1) * smooth(golpe(2), golpe(3), u); for (let i = 0; i < NH; i++) { const h = hz[i], s = i % 2 ? 1 : -1, a = F[0] * .393 + (i >> 1) * 1.3; h.dir[0] = -s * (.55 + .35 * Math.sin(a)); h.dir[1] = -1; h.dir[2] = .5 * Math.sin(a * .8 + i) + mando * .5; h.color = NE[(com + (i >> 1)) % 5]; h.gain = 6 * eh; haces.set(i, h); } haces.update();
    // luz de verdad para la gente: un cenital suave con sombra, un contra desde la torre y cinco puntos de color que se turnan
    const j = mt > .5; pinta(foco.color, j ? [1, .78, .35] : [.74, .66, 1], (j ? .10 : .16 + .16 * F[1]) * (co > .1 ? co : .04) * .5); pinta(contra.color, NE[(com + 1) % 5], (.10 + .55 * F[1]) * F[2]); pinta(alto.color, [1, .86, .95], .05 * co * sube); for (const t of tel) pinta(t.color, [1, .92, .85], .022 * co * smooth(SALE.banderas, SALE.banderas + .3, u)); pts.forEach((l, i) => pinta(l.color, NE[(com + i) % 5], (2 + 9 * F[1] * ((Math.floor(F[0]) + i) % 2 ? 1 : .4)) * F[2] * (j ? .15 : 1)));
    pinta(look.ambient, [.010, .007, .020], co); look.post.streak = .05 * F[2]; const n = .35 + .65 * F[2]; look.fog.color[0] = .020 * n; look.fog.color[1] = .006 * n; look.fog.color[2] = .052 * n;
  }
  const D = { root, salon, esfera, cristales, llamas, cable, torre, haces, bandera, look, captura: look.capture, pon, cima: RAVE.cima[1], cuadro, toma, uF: F, uG: G }; pon(R.alex); return D;
}
