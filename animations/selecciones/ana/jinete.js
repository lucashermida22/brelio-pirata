// Jaime I de Aragón a caballo (solo el jinete, su silla y sus estribos). Generado con tools/ana_jinete*.py; licencias en CREDITOS-jinete.txt.
//   const J = await buildJinete(E, { q });  scene.add(J.root)      q: calidad 0..1 (por debajo de .5 quita parte de los mechones)
//   J.root.matrix = m                      espacio de la SILLA: origen = donde se sienta, +Z cabeza del caballo, +Y arriba, +X su izquierda. Ponla cada fotograma.
//   J.set({ clip, t, clip2, t2, blend })   pose. t en segundos de cada clip. Sube huesos y telas: una llamada por fotograma.
//      'galope'       bucle; el cuerpo repite cada 0,5 s (una zancada: fase = t / .5) y las telas cada 1,5 s. Cabeceo supuesto de la silla: +6°·sin(2π·fase), + = morro arriba
//      'quieto'       bucle de 3 s, espada al hombro
//      'encabritado'  3,2 s, una vez: 0–,9 sube, 1,0 espada al cielo y grito, 1,9–2,8 baja; acaba en la pose de 'quieto'
//      'flecha'       5 s a galope: 1,75 virotazo en el casco, 2,95 manotazo, 3,3–5 se ríe. El virote aparece y sale volando solo
//      opcionales: gesto:[grito, risa, ceño, párpados] 0..1 para mandar sobre el gesto del clip
//   J.flecha(k)                            'auto' (por defecto: solo en el clip 'flecha'), 0 = sin virote, 0..1 entrando, 1 = clavado en el casco
//   J.nino(si)                             el rey niño: sin barba ni dragón, con corona
//   J.joint(nombre, out)                   matriz (16) de un hueso en el espacio de la silla: 'L Hand', 'R Hand', 'Head', 'Pelvis', 'Spine2'… · J.jointW lo mismo ya en el mundo (con root.matrix)
//   J.puno(out) → [x,y,z]                  centro del puño izquierdo, por donde pasan las riendas (espacio de la silla) · J.punta(out) punta de la espada
//   J.partes: { cara, tela, malla, metal, dragon, pelo, barba, virote } para esconder piezas · J.dur: duración de cada clip
import { m4, mulM } from '../engine/math.js';

const URLS = { pack: new URL('../assets/ana-jinete.pack', import.meta.url).href, cara: new URL('../assets/ana-jinete-cara.webp', import.meta.url).href, caraN: new URL('../assets/ana-jinete-cara-n.webp', import.meta.url).href, pelo: new URL('../assets/ana-jinete-pelo.webp', import.meta.url).href };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// ---- GLSL ----
// Telas: superficies B-spline cúbicas; sus puntos de control viajan en la textura de huesos, detrás del esqueleto
export const PARCHE = `
#ifdef VERTEX
#ifdef SKIN
vec4 bsp(float t,out vec4 d){ float a=1.-t; d=vec4(-a*a,3.*t*t-4.*t,-3.*t*t+2.*t+1.,t*t)*.5; return vec4(a*a*a,3.*t*t*t-6.*t*t+4.,-3.*t*t*t+3.*t*t+3.*t+1.,t*t*t)/6.; }
void parche(vec4 q,vec2 u,out vec3 P,out vec3 Tu,out vec3 Tv){ int o=int(q.x),nu=int(q.y),nv=int(q.z),y=int(iAnim.x); vec2 s=clamp(u,0.,1.)*vec2(nu-3,nv-3); ivec2 c=ivec2(min(floor(s),vec2(nu-4,nv-4))); vec2 t=s-vec2(c); vec4 du,dv,bu=bsp(t.x,du),bv=bsp(t.y,dv); P=Tu=Tv=vec3(0.);
  for(int j=0;j<4;j++){ vec3 a=vec3(0.),b=vec3(0.); int r=o+(c.y+j)*nu+c.x; for(int i=0;i<4;i++){ vec3 k=texelFetch(uBones,ivec2(r+i,y),0).xyz; a+=bu[i]*k; b+=du[i]*k; } P+=bv[j]*a; Tu+=bv[j]*b; Tv+=dv[j]*a; } Tu*=float(nu-3); Tv*=float(nv-3); }
#endif
#endif
`;
export const RUIDO = `
#ifdef FRAG
float pie(vec2 p){ return max(length(dFdx(p)),length(dFdy(p))); }
vec3 bulto(vec3 n,vec3 p,float e){ float a=noise(p),b=noise(p+vec3(17.3,0.,5.1)),c=noise(p+vec3(3.7,29.1,0.)); return normalize(n+e*(vec3(a,b,c)-.5)); }
#endif
`;
const MORFO = `
#ifdef VERTEX
void gesto(inout vec3 P,inout vec3 N){ int y0=gl_VertexID>>11,x=gl_VertexID&2047; int f=int(uFilas); for(int k=0;k<4;k++){ float g=uGesto[k]; if(g<.004) continue; P+=g*texelFetch(uMorf,ivec2(x,y0+k*f),0).xyz; N+=g*texelFetch(uMorf,ivec2(x,y0+(k+4)*f),0).xyz; } N=normalize(N); }
#endif
`;
const PIEL_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ gesto(P,N); if(uNino>.5&&(aCol.r<.7||aCol.r>.9)){ float d=uOjo.y-P.y,b=smoothstep(.0,.09,d)*smoothstep(.20,.12,d); P.x*=1.-.13*b; P.y+=.16*min(max(d,0.),.11)*smoothstep(.24,.13,d); float nz=smoothstep(.034,.010,abs(P.x))*smoothstep(-.012,.018,d)*smoothstep(.085,.045,d); P.z-=.011*nz; P.x*=1.-.12*nz; P.z-=.006*b; P.x*=1.+.05*smoothstep(.02,.05,d)*smoothstep(.10,.06,d); }
 if(uNino>.5){ vec2 e=vec2(abs(P.x)-abs(uOjo.x),P.y-uOjo.y); if(P.z>uOjo.z-.03) P.xy+=vec2(e.x*sign(P.x),e.y)*.24*smoothstep(.036,.014,length(e*vec2(.9,1.))); } }`;
const PIEL_S = `void surf(inout Surface s){ float z=vCol.r*2.55; vec3 V=normalize(uCam-vWP);
 if(z>2.3){ float ce=step(.2,vUV.y); s.albedo=ce>.5?mix(vec3(.115,.058,.022),vec3(.36,.21,.085),vUV.x*.7+.5*(vUV.y-.5)):vec3(.030,.017,.010); s.rough=.5; s.sss=.4; s.ao=.75; return; }
 if(z>1.6){ vec2 q=(vUV-.5)*2.; float d=length(q),an=atan(q.y,q.x); float fib=noise(vec2(an*14.,d*9.))*.6+noise(vec2(an*37.,d*4.))*.4; vec3 iris=mix(vec3(.045,.066,.095),vec3(.145,.195,.245),fib)*(1.-.35*smoothstep(.20,.42,d)); iris=mix(iris,vec3(.26,.20,.10),smoothstep(.26,.15,d)*.6); iris*=1.-.80*smoothstep(.385,.435,d);
  float ven=smoothstep(.62,.90,noise(vec2(an*9.,d*7.)+noise(q*9.)*2.))*smoothstep(.45,.95,d); vec3 esc=mix(vec3(.60,.565,.53),vec3(.52,.20,.16),ven*.45+.22*smoothstep(.55,1.,d)); vec3 c=mix(iris,esc,smoothstep(.41,.455,d)); c=mix(vec3(.004),c,smoothstep(.155,.185,d)); s.albedo=c*mix(.42,1.,smoothstep(.62,.05,q.y)); s.rough=.16; s.clear=1.; s.sss=.2; s.ao=mix(.35,1.,smoothstep(.75,.1,abs(q.y)))*smoothstep(1.05,.5,abs(q.x)); return; }
 if(z>.5){ float hondo=smoothstep(uBoca.x-.045,uBoca.x+.008,vOP.z); if(z>1.2){ s.albedo=mix(vec3(.74,.66,.52),vec3(.60,.46,.30),noise(vOP*170.)*.5)*mix(.10,1.,hondo*hondo); s.rough=.16; s.clear=.7; s.sss=.6; } else { s.albedo=vec3(.34,.085,.070)*(.75+.5*noise(vOP*260.))*mix(.04,1.,hondo*hondo); s.rough=.24; s.clear=.5; s.sss=.6; s.normal=bulto(s.normal,vOP*420.,.25); } s.ao=mix(.15,.9,hondo); return; }
 vec3 a=texture(uCara,vUV).rgb;
 vec2 o=vec2(.22,.06)+vUV*.56; float bar=smoothstep(.350,.392,o.y)*smoothstep(.185,.15,abs(o.x-.4995));
 if(uNino>.5&&o.y>.345&&o.y<.545&&abs(o.x-.5)<.17){ vec3 b=texture(uCara,vec2(.25+(o.x-.325)/.35*.625,.75+(o.y-.34)/.21*.25)).rgb; a=mix(a,b,smoothstep(.345,.356,o.y)*smoothstep(.17,.15,abs(o.x-.5))); bar=0.; }
 vec3 tn=texture(uCaraN,vUV*vec2(1.,1./.75)).xyz*2.-1.; tn.y=-tn.y; tn.xy*=1.15; vec3 n=perturb(s.normal,vWP,vUV,tn); float pf=1.-smoothstep(.35,1.1,pie(vUV*620.)); if(pf>0.){ vec2 h=vUV*620.; float e=.6,p0=noise(h),px=noise(h+vec2(e,0.))-p0,py=noise(h+vec2(0.,e))-p0; n=perturb(n,vWP,vUV,vec3(-px*.30*pf,-py*.30*pf,1.)); }
 float gra=1.-smoothstep(.0,.075,abs(o.x-.4995)); float lab=exp(-pow(abs(o.x-.4995)/.036,4.)-pow(abs(o.y-.407)/.011,4.)); a=mix(vec3(lum(a)),a,.78)*1.16; s.albedo=a; s.rough=mix(mix(.50,.40,gra),.72,bar*(1.-lab))-.10*lab+.08*(noise(vUV*160.)-.5); s.sss=mix(.50,.25,bar); if(uNino>.5){ float me=smoothstep(.055,.02,length((vec2(abs(o.x-.4995),o.y)-vec2(.075,.395))*vec2(1.,1.3))); vec3 pl=vec3(.66,.43,.33); s.albedo=mix(mix(s.albedo,pl*(.55+.75*lum(s.albedo)/.42),.55),vec3(.72,.33,.26),.32*me); n=normalize(mix(n,s.normal,.72)); s.sss=.6; } s.normal=n; s.ao=mix(1.,.62,bar*(1.-uNino)*(1.-lab)); s.clear=.10*(1.-bar)+.25*lab; }`;

// Cota de malla 4 en 1: el eslabón más alto de los nueve vecinos; de lejos se funde con su valor medio
const MALLA_S = `
void surf(inout Surface s){ vec2 p=vUV/vec2(.0088,.0088*.60); float f=pie(p),k=1.-smoothstep(.34,.95,f); vec3 q=vOP*9.; float ronya=fbm(vOP*14.),man=noise(vOP*31.); vec3 ac=mix(vec3(.66,.655,.64),vec3(.40,.335,.27),smoothstep(.46,.72,ronya)*.7); float mz=-1.; vec3 n=vec3(0.,0.,1.); float id=0.;
 if(k>0.){ vec2 b=floor(p); for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){ vec2 c=b+vec2(i,j); float par=mod(c.y,2.); vec2 d=p-c; d.x-=par*.5; d.y*=.60; float sg=par*2.-1.,r=length(d*vec2(1.,1.10)),t=(r-.50)/.135; if(abs(t)<1.){ float a=sqrt(1.-t*t),z=a*.135+d.y*sg*.62-d.x*.10; if(z>mz){ mz=z; vec2 e=d/max(r,1e-3); n=normalize(vec3(e*t*1.05-vec2(-.10,sg*.62)*.55,a*.9+.12)); id=hash21(c+3.7); } } } }
 float hay=step(-.9,mz)*k; float alt=clamp((mz+.30)/.70,0.,1.); vec3 g=normalize(s.normal);
 vec3 cc=ac*mix(.75,1.15,id); float ao=mix(.30,1.,alt); vec2 w2=vUV/vec2(.030,.019); float f2=pie(w2),k2=1.-smoothstep(.30,.9,f2),fila=noise(w2)-.5+.55*sin(w2.y*6.2832); vec3 lejos=ac*(.60+.16*fila*k2); s.albedo=mix(lejos,mix(vec3(.012,.010,.009),cc,hay),k); s.metal=mix(.88,hay,k); s.rough=mix(.60,mix(.95,.27+.16*man,hay),k); s.ao=mix(.80,ao*mix(.25,1.,hay),k); g=bulto(g,vec3(w2*1.3,vOP.z*30.),.42*k2); if(k>0.) s.normal=normalize(mix(g,perturb(g,vWP,vUV,vec3(n.xy*hay,max(n.z,.15))),k)); else s.normal=g; }`;

// Sobrevesta y capa. aCol = zona, giro de la normal (2) y separación que la superficie no recoge
const TELA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ int z=int(aCol.r*255./40.+.5); if(z>0){ vec3 a,b; vec4 q=uPar[z-1]; parche(q,aUV2,P,a,b); float la=length(a),lb=length(b); a/=max(la,1e-5); b/=max(lb,1e-5); vec3 n=normalize(cross(a,b))*q.w; vec3 e=(aCol.gba*255.-128.)/127.; float m=z==3?uPliegue:1.; P+=n*(e.z*.025*m+(z==3?.024*smoothstep(.42,.04,aUV2.y):.004)); vec2 g=e.xy*m; N=normalize(n*sqrt(max(1.-dot(g,g),.08))+(a*g.x+b*g.y)); } }`;
// Desde detrás, los pliegues que se meten bajo la capa se pintan de rojo (tras) para que no asome el forro
const TELA_S = `void surf(inout Surface s){ int z=int(vCol.r*255./40.+.5); vec2 u=vUV; vec3 c; float borde=0.,dentro=gl_FrontFacing?0.:1.,tras=0.; if(z==3){ tras=dentro*smoothstep(.15,-.25,dot(normalize(uCam-vWP),uEje)); dentro-=tras; } vec3 n=s.normal; float lejos=pie(u);
 if(z==3){ c=mix(vec3(.330,.0075,.012),vec3(.215,.0045,.009),fbm(u*5.)); c=mix(c,mix(vec3(.40,.20,.035),vec3(.30,.13,.022),fbm(u*7.+3.)),dentro); vec2 w=vec2(vUV2.x*(.72+1.33*vUV2.y),vUV2.y*1.28); float d=min(min(w.x,.72+1.33*vUV2.y-w.x),1.28-w.y); borde=(1.-smoothstep(.0525,.0535,d))*(1.-tras); float l1=smoothstep(.0045,.0035,abs(d-.0495))+smoothstep(.0035,.0025,abs(d-.0065)); vec2 g=vec2(abs(d-.028)/.0165,(d==1.28-w.y?w.x:w.y)/.034); g.y=abs(fract(g.y)-.5)*2.; float rom=1.-smoothstep(.86,.94,g.x+g.y),flo=smoothstep(.34,.28,length(vec2(g.x,g.y))); vec3 oro=vec3(.86,.50,.13); c=mix(c,mix(vec3(.25,.006,.010),oro,clamp(l1+rom-flo*.9,0.,1.)),borde); s.metal=borde*clamp(l1+rom-flo,0.,1.)*.75; }
 else { float q=z==0?vUV2.x:1.-abs(2.*vUV2.x-1.); float v=z==0?vUV2.y:.56+vUV2.y*.70; float k=q/.86*4.5+.012*(noise(u*60.)-.5); float w=max(fwidth(k),.012); float r=smoothstep(.5-w,.5+w,k)-smoothstep(1.5-w,1.5+w,k)+smoothstep(2.5-w,2.5+w,k)-smoothstep(3.5-w,3.5+w,k); float dk=min(min(abs(k-.5),abs(k-1.5)),min(abs(k-2.5),abs(k-3.5))); vec3 am=mix(vec3(.80,.43,.030),vec3(.62,.30,.018),fbm(u*6.)); vec3 ro=mix(vec3(.43,.012,.010),vec3(.30,.006,.007),fbm(u*6.+9.)); c=mix(am,ro,r); float cos_=smoothstep(.05,.025,dk)*(1.-smoothstep(.004,.02,lejos)); c*=1.-.30*cos_*step(.45,fract(u.y*190.));
  float dob=smoothstep(1.244,1.246,v); borde=dob; c=mix(c,vec3(.60,.33,.05),dob*.8); if(dentro>.5) c*=vec3(.42,.38,.34); float barro=smoothstep(.95,1.28,v+.22*(fbm(u*9.)-.5)); c=mix(c,vec3(.105,.070,.040),barro*.42); c*=1.-.28*smoothstep(.52,.72,fbm(vOP*7.+3.)); }
 float t=1.-smoothstep(.00035,.0011,lejos); if(t>0.){ vec2 h=u/.00115; float tr=sin(h.x*6.2832)*sin(h.y*6.2832),ta=cos(h.x*6.2832)*sin(h.y*6.2832),tb=sin(h.x*6.2832)*cos(h.y*6.2832); n=perturb(n,vWP,u,vec3(-ta*.35*t,-tb*.35*t,1.)); c*=1.+.22*tr*t; } float t2=1.-smoothstep(.004,.02,lejos); c*=1.+.16*(noise(u*vec2(420.,90.))-.5)*t2+.16*(noise(u*vec2(80.,460.))-.5)*t2;
 float a0=fbm(u*17.),a1=fbm(u*17.+vec2(.09,0.)),a2=fbm(u*17.+vec2(0.,.09)); n=perturb(n,vWP,u,vec3((a0-a1)*1.5,(a0-a2)*1.5,1.)); s.normal=n; s.albedo=max(c,vec3(0.)); s.rough=mix(.80,.42,s.metal); s.sheen=z==3?.55*(1.-borde):.38; s.sss=z==3?.55:.35; s.ao=1.-.4*dentro; }`;

const METAL_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ }`;
const METAL_S = `void surf(inout Surface s){ int k=int(vCol.a*255.+.5); vec3 a=vCol.rgb*vCol.rgb; s.albedo=a; s.ao=1.; vec3 n=s.normal; float f=length(fwidth(vOP)); float m=fbm(vOP*38.),g=noise(vOP*160.);
 if(k<25){ float ray=noise(vOP*vec3(900.,60.,900.))*noise(vOP*vec3(70.,800.,300.)); float mancha=smoothstep(.50,.78,fbm(vOP*23.+4.)); s.metal=1.; s.albedo=mix(a*1.05,vec3(.20,.155,.115),mancha*.55); s.rough=.20+.16*m+.22*mancha+.25*ray; n=bulto(n,vOP*45.,.050); n=bulto(n,vOP*170.,.05*(1.-smoothstep(.0015,.006,f))); }
 else if(k<55){ float hueco=smoothstep(.45,.75,m); s.metal=1.; s.albedo=mix(a,a*vec3(.42,.32,.24),hueco*.55); s.rough=.24+.14*g+.20*hueco; n=bulto(n,vOP*115.,.13*(1.-smoothstep(.002,.010,f))); n=bulto(n,vOP*420.,.07*(1.-smoothstep(.0005,.003,f))); }
 else if(k<85){ float gr=noise(vOP*430.)*.6+noise(vOP*900.)*.4; float w=1.-smoothstep(.0008,.004,f); s.albedo=a*(.72+.5*m)*(1.-.25*w*gr); float uso=smoothstep(.55,.8,fbm(vOP*11.+7.)); s.albedo=mix(s.albedo,a*1.7+.012,uso*.45); s.rough=.50+.18*m; s.clear=.18; n=bulto(n,vOP*430.,.42*w); n=bulto(n,vOP*52.,.10); }
 else if(k<115){ s.albedo=a*(.6+.7*noise(vOP*vec3(60.,400.,60.))); s.rough=.62; }
 else if(k<145){ s.rough=.06; s.clear=1.; s.sss=.6; s.emissive+=a*.10*pow(max(dot(n,normalize(uCam-vWP)),0.),3.); }
 else if(k<175){ s.rough=.9; s.ao=.35; }
 else { float b=abs(fract(vUV.x*26.+vUV.y*2.2)-.5); s.albedo=a*(.72+.5*b)*mix(1.,.45,step(.42,vUV.x)*step(vUV.x,.52)); s.rough=.75; s.sss=.5; s.sheen=.3; }
 s.normal=n; }`;
const VIROTE_V = `mat3 giro(vec3 a,float t){ float c=cos(t),s=sin(t); vec3 k=a*(1.-c); return mat3(k.x*a.x+c,k.x*a.y+a.z*s,k.x*a.z-a.y*s,k.y*a.x-a.z*s,k.y*a.y+c,k.y*a.z+a.x*s,k.z*a.x+a.y*s,k.z*a.y-a.x*s,k.z*a.z+c); }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ mat3 g=giro(normalize(vec3(.35,.80,-.48)),uGiro); vec3 c=uVir+uDir*uPivote; P=g*(P-c)+c+uSale; N=g*N; }`;

// Pelo y barba en tiras. Textura: gris = brillo del mechón, alfa = cobertura; la pendiente sale de comparar dos muestras
const PELO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 a,b; parche(uParP,aUV2,P,a,b); vec3 n=normalize(cross(a,b))*uParP.w; float v=aUV2.y,k=smoothstep(.10,.60,v),f=v*17.+aCol.b*46.,g=fract(uv.x*4.)-.5; vec3 l=normalize(a); P+=n*(aCol.r*.06+.0075*k*sin(f))+l*.0085*k*cos(f*.93+1.); N=normalize(n+l*(g*.40-.18*k*sin(f*.93+1.))+normalize(b)*-.20*k*cos(f)); }`;
const BARBA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 n=N; gesto(P,N); N=n; float t=aCol.r; P+=t*t*uVuelo*(vec3(.35,.15,-1.)*.006+.0035*vec3(sin(uTime*21.+P.x*60.),cos(uTime*17.+P.y*70.),sin(uTime*25.+P.x*90.))); }`;
// dirección y fuerza del sol en el sitio de la figura, para el brillo del pelo
export function sol(E, m, solD, solC) { const L = E.lights && E.lights[0]; if (L) { const x = L.pos[0] - (m ? m[12] : 0), y = L.pos[1] - (m ? m[13] : 0), z = L.pos[2] - (m ? m[14] : 0), d = Math.hypot(x, y, z) || 1, k = (100 / d) ** 2 * (L.on ?? 1); solD[0] = x / d; solD[1] = y / d; solD[2] = z / d; for (let c = 0; c < 3; c++) solC[c] = L.color[c] * k; } }
// hebras al ancho del píxel: dos octavas de rayas vecinas en tamaño, para que el pelo se vea pelo a cualquier distancia
export const HEBRAS = `
#ifdef FRAG
float hebras(vec2 u,float tope){ float l=min(log2(1.15/max(length(vec2(dFdx(u.x),dFdy(u.x))),1e-6)),tope),a=floor(l),k=l-a; float e=exp2(a); return mix(noise(vec2(u.x*e+a*7.3,u.y*5.)),noise(vec2(u.x*e*2.+a*7.3+7.3,u.y*5.)),k); }
#endif
`;
// oscuro, claro y brillo: los tres tonos del pelo
export const peloS = (a, b, c) => `void surf(inout Surface s){ vec4 t=texture(uPelo,vUV); float r=ign(gl_FragCoord.xy+fract(uFrame*.618)*37.); float nt=uClaro>.5?8.:4.,he=hebras(vUV,uClaro>.5?10.5:9.8),bo=abs(fract(vUV.x*nt)-.5)*2.,pu=uClaro>.5?(vUV.y-.70)/.30:vUV.y/.70; float cor=max(smoothstep(.45,1.,bo)*.75,smoothstep(.45,1.,pu)*.72); s.alpha=t.a>.16+.30*r&&he>cor?1.:0.; if(s.alpha<.5) return; float br=.45+vCol.b*.70,raiz=vCol.a,gx=texture(uPelo,vUV+vec2(.0016,0.)).r-texture(uPelo,vUV-vec2(.0016,0.)).r,ho=smoothstep(-.05,.60,t.r)*(.72+.28*smoothstep(.2,.6,he)); vec3 V=normalize(uCam-vWP); float l=mix(mix(.42,t.r,.7),smoothstep(.05,.95,he),.52)*br; vec3 c=mix(${a},${b},smoothstep(.08,.85,l)); c=mix(c,${c},smoothstep(.62,1.,l)*.6); s.albedo=c*mix(.58+.25*uClaro,1.,raiz)*mix(.62,1.,ho); vec3 n=perturb(normalize(s.normal),vWP,vUV,vec3(gx*-.8+(he-.5)*.7,(noise(vUV*vec2(300.,40.))-.5)*.9,1.)); if(dot(n,V)<0.) n=normalize(n-1.6*dot(n,V)*V); s.normal=n; s.rough=.50; s.metal=0.; s.sss=.45; s.sheen=.0; s.ao=mix(.35+.35*uClaro,1.,raiz*mix(.6,1.,ho)); vec3 dx=dFdx(vWP),dy=dFdy(vWP); vec2 ux=dFdx(vUV),uy=dFdy(vUV); vec3 tg=dy*ux.x-dx*uy.x; tg=dot(tg,tg)>1e-20?normalize(tg):vec3(0.,1.,0.); vec3 hh=normalize(V+uSolD); float sm=(he-.5)*.55,th1=dot(normalize(tg+n*(.10+sm)),hh),th2=dot(normalize(tg+n*(-.12+sm)),hh),luz=smoothstep(-.1,.45,dot(normalize(s.normal),uSolD)); s.emissive+=uSolC*luz*raiz*ho*(vec3(.014)*pow(max(1.-th1*th1,0.),70.)+c*.05*pow(max(1.-th2*th2,0.),16.)); float con=pow(clamp(dot(-V,uSolD),0.,1.),3.); s.emissive+=s.albedo*uSolC*con*.20*raiz; }`;

// mallas comprimidas (tools/ana_jinete_mini.py): índices por distancia al siguiente vértice nuevo y predicción del paralelogramo
function mallas(B, X) {
  const D = {}, zz = (o, L, k) => { const u = B[o + k] | (B[o + L + k] << 8); return (u >>> 1) ^ -(u & 1); };
  for (const k in X.mallas) {
    const h = X.mallas[k], { n, m } = h, I = new (n < 65536 ? Uint16Array : Uint32Array)(m); let o = h.i; for (let r = 0; r < 6; r++) { const L = Math.ceil((m - r) / 6); for (let i = 0; i < L; i++) I[i * 6 + r] = zz(o, L, i); o += L * 2; } for (let i = 0, a = 0; i < m; i++) { const v = a - I[i]; I[i] = v; if (v >= a) a = v + 1; }
    const op = new Int32Array(n * 3).fill(-1); for (let t = 0, a = 0; t < m; t += 3) for (let c = 0; c < 3; c++) { const i = I[t + c]; if (i < a) continue; a = i + 1; const p = I[t + (c + 1) % 3], q = I[t + (c + 2) % 3]; if (p < i && q < i) for (let r = t - 3; r >= 0 && r > t - 75; r -= 3) { const x = I[r], y = I[r + 1], z = I[r + 2]; if ((x === p || y === p || z === p) && (x === q || y === q || z === q)) { op[i * 3] = p; op[i * 3 + 1] = q; op[i * 3 + 2] = x + y + z - p - q; break; } } }
    const pred = (o, c, paso, lo) => { const A = new Float32Array(n * c), V = new Int32Array(n); for (let j = 0; j < c; j++) for (let i = 0; i < n; i++) { const z = op[i * 3 + 2], v = zz(o + j * n * 2, n, i) + (z >= 0 ? V[op[i * 3]] + V[op[i * 3 + 1]] - V[z] : i ? V[i - 1] : 0); V[i] = v; A[i * c + j] = v * paso + (lo ? lo[j] : 0); } return A; }, bytes = (o) => { const A = new Uint8Array(n * 4); for (let j = 0; j < 4; j++) for (let i = 0, v = 0; i < n; i++) A[i * 4 + j] = v = (v + B[o + j * n + i]) & 255; return A; };
    const d = D[k] = { index: I, position: pred(h.p, 3, h.s, h.lo) }; for (const a of ['uv', 'uv2']) if (h[a]) d[a] = pred(h[a], 2, 1 / 4096); if (h.normal) d.normal = pred(h.normal, 3, .01); for (const a of ['color', 'joints', 'weights']) if (h[a]) d[a] = bytes(h[a]);
    if (h.mor) for (let g = 0; g < 4; g++) { const A = new Float32Array(n * 3); for (let j = 0; j < 3; j++) for (let i = 0, v = 0; i < n; i++) A[i * 3 + j] = (v += zz(h.mor + (g * 3 + j) * n * 2, n, i)) * 1e-4; D[`${k}_${g}`] = { position: A }; }
  }
  return D;
}
// normales por índice y después soldadas entre vértices que comparten sitio (costuras de uv) si no hay arista viva
function normales(d) {
  const P = d.position, I = d.index, n = P.length / 3, N = new Float32Array(n * 3);
  for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
  for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  const H = new Map(), S = new Float32Array(N); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 8e3)},${Math.round(P[i * 3 + 1] * 8e3)},${Math.round(P[i * 3 + 2] * 8e3)}`, l = H.get(k); if (l) l.push(i); else H.set(k, [i]); }
  for (const l of H.values()) if (l.length > 1) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > .6) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; } const m = Math.hypot(x, y, z) || 1; S[i * 3] = x / m; S[i * 3 + 1] = y / m; S[i * 3 + 2] = z / m; }
  return S;
}
// gestos: textura de 2048 de ancho con cuatro desplazamientos y cuatro diferencias de normal
function morfos(E, P, n, base) {
  const d = P[n], N = d.position.length / 3, f = Math.ceil(N / 2048), D = new Float32Array(2048 * f * 8 * 4), Q = { position: new Float32Array(N * 3), index: d.index };
  for (let k = 0; k < 4; k++) { const m = P[`${n}_${k}`].position; for (let i = 0; i < N * 3; i++) Q.position[i] = d.position[i] + m[i]; const q = base ? normales(Q) : null, o = k * f * 2048 * 4, o2 = (k + 4) * f * 2048 * 4; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { D[o + i * 4 + j] = m[i * 3 + j]; if (q) D[o2 + i * 4 + j] = q[i * 3 + j] - base[i * 3 + j]; } }
  return { tex: E.tex({ width: 2048, height: f * 8, data: D, format: 'rgba32f' }, { mips: false, filter: 'nearest', wrap: 'clamp', srgb: false }), f };
}

export async function buildJinete(E, { q = 1 } = {}) {
  const [P, iC, iN, iP] = await Promise.all([E.pack(URLS.pack), bmp(URLS.cara), bmp(URLS.caraN), bmp(URLS.pelo)]), X = P.extras, b_ = P.data.datos.index, B = new Uint8Array(b_.buffer, b_.byteOffset, b_.byteLength), DM = mallas(B, X), nb = X.huesos, nc = X.ctrl, root = E.group();
  // ---- animación: bytes → números ----
  const lee = (o, F, n, paso) => { const L = F * n, A = new Float32Array(L); for (let i = 0; i < n; i++) { let v = 0; for (let f = 0; f < F; f++) { const k = f * n + i, u = B[o + k] | (B[o + L + k] << 8); v += (u >>> 1) ^ -(u & 1); A[k] = v * paso; } } return A; };
  const C = {}, nk = nb - 1; for (const k in X.clips) { const c = X.clips[k]; C[k] = { ...c, Q: lee(c.q, c.n, nk * 4, 1 / 16384), T: lee(c.t, c.n, nk * 3, 1 / 4096), dur: c.n / c.fps }; if (c.tela) C[k].tela = { ...c.tela, A: lee(c.tela.o, c.tela.n, nc * 3, 1 / 2048) }; }
  C.flecha.tela = C.galope.tela;
  const sk = P.skel, names = [...sk.names], extra = Math.ceil(nc / 2), bind = new Float32Array((nb + extra) * 16); bind.set(sk.bind); for (let i = nb; i < nb + extra; i++) { names.push('_' + i); for (const k of [0, 5, 10, 15]) bind[i * 16 + k] = 1; } const IX = Object.fromEntries(names.map((n, i) => [n, i]));

  // ---- materiales ----
  const g = {}; for (const k of ['cara', 'tela', 'malla', 'metal', 'dragon', 'virote']) { const d = DM[k]; g[k] = E.geo({ ...d, normal: d.normal || normales(d) }); } g.barba = E.geo(DM.barba); { const d = DM.pelo, N = new Float32Array(d.position.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.pelo = E.geo({ ...d, normal: N }); }
  const tCara = E.tex(iC, { wrap: 'clamp' }), tCaraN = E.tex(iN, { srgb: false, wrap: 'clamp' }), tPelo = E.tex(iP, { srgb: false, wrap: 'clamp' }), nor = normales(DM.cara), mc = morfos(E, DM, 'cara', nor), mb = morfos(E, DM, 'barba', null);
  const o0 = nb * 2, par = X.parches.map((p) => [o0 + p.o, p.nu, p.nv, p.s ?? 1]), gesto = [0, 0, 0, 0], solD = [0, 1, 0], eje = [0, 0, 1], solC = [0, 0, 0], dV = [.86, .30, .42].map((v, i, a) => v / Math.hypot(...a));
  const M = {
    cara: E.mat({ name: 'jin-cara', side: 'double', glsl: RUIDO + MORFO, uniforms: { uCara: tCara, uCaraN: tCaraN, uMorf: mc.tex, uFilas: mc.f, uGesto: gesto, uNino: 0, uOjo: X.ojos[0], uBoca: [X.ojos[0][2] + .012, 0] }, vert: PIEL_V, surf: PIEL_S }),
    tela: E.mat({ name: 'jin-tela', side: 'double', glsl: PARCHE + RUIDO, uniforms: { uPar: new Float32Array(par.slice(0, 3).flat().concat([0, 4, 4, 1, 0, 4, 4, 1])), uPliegue: 1, uEje: eje }, vert: TELA_V, surf: TELA_S }),
    malla: E.mat({ name: 'jin-malla', side: 'double', glsl: RUIDO, surf: MALLA_S }),
    metal: E.mat({ name: 'jin-metal', side: 'double', glsl: RUIDO, surf: METAL_S }),
    pelo: E.mat({ name: 'jin-pelo', side: 'double', alphaTest: .5, glsl: PARCHE + RUIDO + HEBRAS, uniforms: { uPelo: tPelo, uParP: par[3], uClaro: 0, uSolD: solD, uSolC: solC }, vert: PELO_V, surf: peloS('vec3(.25,.160,.080)', 'vec3(.66,.49,.27)', 'vec3(.86,.72,.48)') }),
    barba: E.mat({ name: 'jin-barba', side: 'double', alphaTest: .5, glsl: MORFO + RUIDO + HEBRAS, uniforms: { uPelo: tPelo, uMorf: mb.tex, uFilas: mb.f, uGesto: gesto, uVuelo: 0, uClaro: 1, uSolD: solD, uSolC: solC }, vert: BARBA_V, surf: peloS('vec3(.34,.215,.105)', 'vec3(.74,.54,.30)', 'vec3(.86,.72,.48)') }),
    virote: E.mat({ name: 'jin-virote', side: 'double', glsl: RUIDO, uniforms: { uVir: X.virote, uDir: dV, uPivote: 0, uGiro: 0, uSale: [0, 0, 0] }, vert: VIROTE_V, surf: METAL_S }),
  };
  const orden = ['cara', 'tela', 'malla', 'metal', 'dragon', 'pelo', 'barba', 'virote'], crew = E.crew({ skel: { names, bind, index: IX }, clips: {}, geo: g }, { live: true, count: 1, bounds: [0, .25, -.45, 2.4], meshes: orden.map((k) => ({ geo: g[k], mat: M[k === 'dragon' ? 'metal' : k] })) }), partes = Object.fromEntries(orden.map((k, i) => [k, crew.objs[i]]));
  root.add(crew); partes.virote.visible = false;

  // ---- pose ----
  const pose = crew.pose(0), piv = new Float32Array(nb * 3); for (let j = 0; j < nb; j++) for (let k = 0; k < 3; k++) piv[j * 3 + k] = bind[j * 16 + 12 + k];
  const buf = () => ({ Q: new Float32Array(nk * 4), P: new Float32Array(nk * 3), K: new Float32Array(nc * 3), g: [0, 0, 0, 0] }), a = buf(), b = buf(), aux = buf(), v3 = [0, 0, 0], T_ = [0, 0, 0];
  const rota = (Q, o, x, y, z, r) => { const a_ = Q[o], b_ = Q[o + 1], c_ = Q[o + 2], w = Q[o + 3], u = b_ * z - c_ * y + w * x, v = c_ * x - a_ * z + w * y, t = a_ * y - b_ * x + w * z; r[0] = x + 2 * (b_ * t - c_ * v); r[1] = y + 2 * (c_ * u - a_ * t); r[2] = z + 2 * (a_ * v - b_ * u); return r; };
  // huesos: cuaternión y posición de la articulación (para mezclar sin que se despeguen)
  function huesos(c, t, o) {
    let f = t * c.fps; const n = c.n; if (c.loop) f = ((f % n) + n) % n; else f = Math.min(Math.max(f, 0), n - 1); const i = Math.floor(f), k = f - i, j = c.loop ? (i + 1) % n : Math.min(i + 1, n - 1), Q = c.Q, T = c.T, ia = i * nk, ib = j * nk;
    for (let h = 0; h < nk; h++) { const p = (ia + h) * 4, q_ = (ib + h) * 4, r = h * 4; let d = 0, l = 0; for (let m = 0; m < 4; m++) d += Q[p + m] * Q[q_ + m]; const s = d < 0 ? -k : k; for (let m = 0; m < 4; m++) { const v = Q[p + m] * (1 - k) + Q[q_ + m] * s; o.Q[r + m] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let m = 0; m < 4; m++) o.Q[r + m] *= l;
      const x = piv[h * 3], y = piv[h * 3 + 1], z = piv[h * 3 + 2]; rota(Q, p, x, y, z, v3); const e0 = v3[0], e1 = v3[1], e2 = v3[2]; rota(Q, q_, x, y, z, v3); const p3 = (ia + h) * 3, q3 = (ib + h) * 3; o.P[h * 3] = (e0 + T[p3]) * (1 - k) + (v3[0] + T[q3]) * k; o.P[h * 3 + 1] = (e1 + T[p3 + 1]) * (1 - k) + (v3[1] + T[q3 + 1]) * k; o.P[h * 3 + 2] = (e2 + T[p3 + 2]) * (1 - k) + (v3[2] + T[q3 + 2]) * k; }
    for (let m = 0; m < 4; m++) o.g[m] = c.g[i * 4 + m] * (1 - k) + c.g[j * 4 + m] * k;
  }
  // telas: Catmull-Rom en el tiempo
  function telas(c, t, o) {
    const s = c.tela, n = s.n, A = s.A, L = nc * 3; let f = t * s.fps; if (s.loop) f = ((f % n) + n) % n; else f = Math.min(Math.max(f, 0), n - 1.001); const i = Math.floor(f), k = f - i, w = (j) => (s.loop ? ((j % n) + n) % n : Math.min(Math.max(j, 0), n - 1)) * L, a0 = w(i - 1), a1 = w(i), a2 = w(i + 1), a3 = w(i + 2), k2 = k * k, k3 = k2 * k, c0 = -.5 * k3 + k2 - .5 * k, c1 = 1.5 * k3 - 2.5 * k2 + 1, c2 = -1.5 * k3 + 2 * k2 + .5 * k, c3 = .5 * k3 - .5 * k2;
    for (let j = 0; j < L; j++) o.K[j] = A[a0 + j] * c0 + A[a1 + j] * c1 + A[a2 + j] * c2 + A[a3 + j] * c3;
  }
  // en «flecha» las telas son las del galope: la capa sigue al pecho y el pelo a la cabeza
  const qr = new Float32Array(4), cruza = (o, r, h, x, y, z, out) => { const p = h * 4, m = h * 3; v3[0] = x - r.P[m]; v3[1] = y - r.P[m + 1]; v3[2] = z - r.P[m + 2]; const ax = -r.Q[p], ay = -r.Q[p + 1], az = -r.Q[p + 2], aw = r.Q[p + 3], bx = o.Q[p], by = o.Q[p + 1], bz = o.Q[p + 2], bw = o.Q[p + 3]; qr[0] = bw * ax + bx * aw + by * az - bz * ay; qr[1] = bw * ay - bx * az + by * aw + bz * ax; qr[2] = bw * az + bx * ay - by * ax + bz * aw; qr[3] = bw * aw - bx * ax - by * ay - bz * az; rota(qr, 0, v3[0], v3[1], v3[2], out); out[0] += o.P[m]; out[1] += o.P[m + 1]; out[2] += o.P[m + 2]; return out; };
  const lag = buf(); function sigue(o, t) {
    huesos(C.galope, t, aux); huesos(C.flecha, Math.max(0, t - .085), lag); const pc = X.parches[2], pp = X.parches[3], S2 = IX.Spine2, H = IX.Head, K = o.K;
    for (let j = 0; j < pc.nv; j++) { const v = j / (pc.nv - 1), w = 1 - .72 * v * v * (3 - 2 * v); for (let i = 0; i < pc.nu; i++) { const k = (pc.o + j * pc.nu + i) * 3; cruza(o, aux, S2, K[k], K[k + 1], K[k + 2], T_); for (let m = 0; m < 3; m++) K[k + m] += (T_[m] - K[k + m]) * w; } }
    for (let j = 0; j < pp.nv; j++) { const v = Math.max(0, (j - 1.5) / (pp.nv - 2.5)), w = 1 - .35 * v; for (let i = 0; i < pp.nu; i++) { const k = (pp.o + j * pp.nu + i) * 3, x = K[k], y = K[k + 1], z = K[k + 2]; cruza(o, aux, H, x, y, z, T_); const d0 = T_[0], d1 = T_[1], d2 = T_[2]; cruza(lag, aux, H, x, y, z, T_); K[k] += ((d0 * (1 - v) + T_[0] * v) - x) * w; K[k + 1] += ((d1 * (1 - v) + T_[1] * v) - y) * w; K[k + 2] += ((d2 * (1 - v) + T_[2] * v) - z) * w; } }
  }
  const saca = (n, t, o) => { const c = C[n]; if (!c) throw new Error('jinete: clip ' + n); huesos(c, t, o); telas(c, t, o); if (n === 'flecha') sigue(o, t); };
  let modoF = 'auto', fk = -1, est = { clip: 'quieto', t: 0 };
  // el virote en el clip: entra en 3 fotogramas, vibra, y con el manotazo sale girando hacia delante
  function virote(k, vib, sale) { const u = M.virote.u, o = partes.virote; o.visible = k > 0; if (!o.visible) return; const l = (1 - Math.min(k, 1)) * 2.6; if (sale > 0) { u.uPivote = .12; u.uGiro = sale * 17; u.uSale[0] = .55 * sale + .1 * Math.sin(sale * 9); u.uSale[1] = 1.3 * sale - 4.9 * sale * sale; u.uSale[2] = 2.1 * sale; } else { u.uPivote = 0; u.uGiro = .10 * vib; for (let m = 0; m < 3; m++) u.uSale[m] = dV[m] * l; } }
  function set(s) {
    est = s; const w = s.clip2 && s.blend > 0 ? Math.min(s.blend, 1) : 0; saca(s.clip, s.t, a); if (w > 0) { saca(s.clip2, s.t2 || 0, b); for (let h = 0; h < nk; h++) { const r = h * 4; let d = 0, l = 0; for (let m = 0; m < 4; m++) d += a.Q[r + m] * b.Q[r + m]; const k = d < 0 ? -w : w; for (let m = 0; m < 4; m++) { a.Q[r + m] = a.Q[r + m] * (1 - w) + b.Q[r + m] * k; l += a.Q[r + m] ** 2; } l = 1 / Math.sqrt(l || 1); for (let m = 0; m < 4; m++) a.Q[r + m] *= l; } for (let i = 0; i < nk * 3; i++) a.P[i] += (b.P[i] - a.P[i]) * w; for (let i = 0; i < nc * 3; i++) a.K[i] += (b.K[i] - a.K[i]) * w; for (let m = 0; m < 4; m++) a.g[m] += (b.g[m] - a.g[m]) * w; }
    for (let h = 0; h < nk; h++) { const r = h * 4, o = h * 8, x = piv[h * 3], y = piv[h * 3 + 1], z = piv[h * 3 + 2]; rota(a.Q, r, x, y, z, v3); for (let m = 0; m < 4; m++) pose[o + m] = a.Q[r + m]; pose[o + 4] = a.P[h * 3] - v3[0]; pose[o + 5] = a.P[h * 3 + 1] - v3[1]; pose[o + 6] = a.P[h * 3 + 2] - v3[2]; }
    { const o = nk * 8; pose[o] = pose[o + 1] = pose[o + 2] = pose[o + 4] = pose[o + 5] = pose[o + 6] = 0; pose[o + 3] = 1; } for (let k = 0, o = nb * 8; k < nc; k++, o += 4) { pose[o] = a.K[k * 3]; pose[o + 1] = a.K[k * 3 + 1]; pose[o + 2] = a.K[k * 3 + 2]; }
    for (let m = 0; m < 4; m++) gesto[m] = s.gesto ? s.gesto[m] || 0 : a.g[m];
    const enG = (n) => (n === 'galope' || n === 'flecha' ? 1 : .15); M.barba.u.uVuelo = enG(s.clip) * (1 - w) + (w ? enG(s.clip2) * w : 0);
    if (modoF === 'auto') { const t = s.clip === 'flecha' ? s.t : -1, d = t - 1.75; if (t < 1.66 || t > 3.9) virote(0); else virote(Math.min(1, (t - 1.66) / .09), d > 0 ? Math.exp(-d * 6) * Math.sin(d * 75) : 0, t - 2.96); } else virote(modoF, 0, 0);
    { const m = root.matrix; if (m) { const k = 1 / (Math.hypot(m[8], m[9], m[10]) || 1); eje[0] = m[8] * k; eje[1] = m[9] * k; eje[2] = m[10] * k; } } sol(E, root.matrix, solD, solC);
    crew.flush();
  }
  const tmp = m4(), pt = (n, x, y, z, out) => { crew.joint(0, n, tmp); out[0] = tmp[0] * x + tmp[4] * y + tmp[8] * z + tmp[12]; out[1] = tmp[1] * x + tmp[5] * y + tmp[9] * z + tmp[13]; out[2] = tmp[2] * x + tmp[6] * y + tmp[10] * z + tmp[14]; return out; };
  const loc = (n, p) => { const h = IX[n] * 16, x = p[0] - bind[h + 12], y = p[1] - bind[h + 13], z = p[2] - bind[h + 14]; return [0, 4, 8].map((c) => x * bind[h + c] + y * bind[h + c + 1] + z * bind[h + c + 2]); };   // punto en reposo → ejes del hueso
  const pI = loc('L Hand', X.puno || [0, 0, 0]), pE = loc('R Hand', X.punta || [0, 0, 0]);
  if (q < .5) partes.pelo.range = [Math.floor(g.pelo.count * .4 / 3) * 3, g.pelo.count - Math.floor(g.pelo.count * .4 / 3) * 3];
  set({ clip: 'quieto', t: 0 });
  return { root, crew, partes, mats: M, dur: Object.fromEntries(Object.keys(C).map((k) => [k, C[k].dur])), set, flecha(k) { modoF = k; set(est); }, nino(si) { partes.barba.visible = partes.dragon.visible = !si; M.cara.u.uNino = si ? 1 : 0; },
    joint: (n, out = m4()) => crew.joint(0, n, out), jointW: (n, out = m4()) => { crew.joint(0, n, out); return root.matrix ? mulM(out, root.matrix, out) : out; }, puno: (out = [0, 0, 0]) => pt('L Hand', ...pI, out), punta: (out = [0, 0, 0]) => pt('R Hand', ...pE, out) };
}
