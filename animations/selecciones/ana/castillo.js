// Castillo de Loarre: material de sillería y plano. La malla la hornea tools/ana_castillo.py sobre la planta real.
const lerp = (a, b, t) => a + (b - a) * t, ease = (k) => k * k * (3 - 2 * k);

// dron que entra por la muralla con el ábside de frente; escribe en c sin crear objetos
export function camCastillo(c, K, k) {
  const e = k * .8 + ease(k) * .2, a = lerp(216, 203, e) * Math.PI / 180, r = lerp(150, 128, e);
  c.pos[0] = K[0] + Math.sin(a) * r; c.pos[2] = K[2] - Math.cos(a) * r; c.pos[1] = K[1] + lerp(17, 31, e);
  c.target[0] = K[0] - 9; c.target[1] = K[1] + 5.5; c.target[2] = K[2] + 12; c.fov = 34;
}

// hiladas de 36 cm con piezas de largo irregular, juntas comidas, manchas de siglos y chorretones; tipo .5 = losa de tejado, 1 = hueco
export const SILLAR = `
vec4 pieza(vec2 m,out vec2 id,out vec2 g){ float hil=m.y/.36+vn(vec2(m.x*.16,m.y*.5))*.5, j=floor(hil), f=hil-j, w=mix(.42,.95,hash21(vec2(j,7.))), x=m.x/w+hash21(vec2(j,3.))*9., i=floor(x), c=x-i, d=(hash21(vec2(i,j))-.5)*.5, d2=(hash21(vec2(i+1.,j))-.5)*.5;
  if(c<d*.5+.25-.25&&d>0.){ i-=1.; c+=1.; d2=d; d=(hash21(vec2(i,j))-.5)*.5; } id=vec2(i,j); float l=(c-max(d,0.)*.5)*w,r=(1.+max(d2,0.)*.5-c)*w,b=f*.36,t=(1.-f)*.36; float e=min(min(l,r),min(b,t)); g=vec2(l<r?1.:-1.,b<t?1.:-1.)*vec2(step(min(l,r),min(b,t)),step(min(b,t),min(l,r))); return vec4(e,l,b,0.); }
void surf(inout Surface s){ vec3 p=vOP,n=normalize(vN); float tipo=vCol.r,tono=vCol.g,filo=vCol.b,oc=vCol.a; vec2 m=vUV*2.6; float px=length(fwidth(m)), cer=smoothstep(.16,.03,px);
  vec2 id,g; vec4 z=pieza(m,id,g); float h1=hash21(id+3.7),h2=hash21(id*1.7+11.); vec2 uv=vUV*1.7; vec3 t=texture(uSillar,uv+h1*3.).rgb; float gr=lum(t)/.36;
  float zona=fbm(vec2(p.x*n.z-p.z*n.x,p.y)/8.+p.zx*.03), zona2=vn(vec2(p.x+p.z,p.y*1.3)/3.3+7.); vec3 a=mix(vec3(.385,.300,.205),vec3(.475,.400,.300),smoothstep(.3,.7,zona)); a=mix(a,vec3(.420,.285,.195),smoothstep(.60,.88,zona2)*.45); a=mix(a,vec3(.365,.335,.285),smoothstep(6.,16.,p.y+zona2*7.)*.40);
  a*=mix(1.,.66+.44*h1,mix(.5,1.,cer))*.84; a=mix(a,vec3(lum(a))*vec3(1.02,1.,.95),.35*step(.45,h2)*step(h2,.75)); a=mix(a,a*vec3(1.06,.90,.76),step(.90,h2)*.6); a*=mix(1.,.62+.38*gr,.75); a*=.9+.2*tono;
  float junta=1.-smoothstep(.006,.022+px*.6,z.x+(vn(m*9.)-.5)*.014); a*=1.-junta*mix(.08,.34,cer);
  // paños rehechos, mechinales de los andamios, y la humedad que sube del suelo
  float l=p.x*n.z-p.z*n.x,llano=smoothstep(.45,.15,abs(n.y))*(1.-step(.25,tipo)); float reh=smoothstep(.56,.60,vn(vec2(l,p.y*1.4)/5.5+31.)+(h1-.5)*.12); a=mix(a,a*vec3(1.16,1.15,1.13),reh*.7*llano);
  vec2 me=vec2(l/2.7+vn(vec2(floor(p.y/1.8),3.))*2.,p.y/1.8),mi=floor(me); vec2 mf=(fract(me)-.5)*vec2(2.7,1.8)+(hash22(mi)-.5)*.5; float mech=step(max(abs(mf.x),abs(mf.y)),.085)*step(.42,hash21(mi+5.))*llano; float cae=smoothstep(.16,.0,abs(mf.x+.03*sin(p.y*3.)))*smoothstep(.0,.1,-mf.y)*smoothstep(1.1,.1,-mf.y)*step(.42,hash21(mi+5.))*llano; a*=1.-.22*cae; oc*=1.-.85*mech; a*=1.-.9*mech;
  a*=mix(.72,1.,smoothstep(-.6,2.6,p.y+zona2*2.));
  float ch=smoothstep(.50,.85,vn(vec2((p.x*n.z-p.z*n.x)*1.1,p.y*.13)))*smoothstep(.45,0.,abs(n.y)); a*=1.-.34*ch; a=mix(a,vec3(.17,.165,.135)*(.6+.5*gr),smoothstep(.60,.88,vn(p.xz/1.3+p.y/2.2))*.38); a=mix(a,a*1.3+.02,filo*filo*.45);
  a=mix(a,mix(a*.62,vec3(.30,.255,.150),.45)*(.8+.4*vn(p.xz*2.1)),smoothstep(.5,.9,n.y)*(1.-step(.25,tipo))*.8);
  vec3 tn=texture(uSillarN,uv+h1*3.).xyz*2.-1.; tn.y=-tn.y; tn.xy=tn.xy*.8+(vec2(h1,h2)-.5)*.22-g*smoothstep(.035,.0,z.x)*.75*cer;
  if(tipo>.25&&tipo<.75){ float v=m.y/.42+vn(m*1.2)*.4,j=floor(v),f=v-j,i=floor(m.x/.55+hash21(vec2(j,3.))*5.); float h=hash21(vec2(i,j)); a=mix(vec3(.285,.245,.195),vec3(.44,.375,.285),h)*(.62+.45*smoothstep(0.,.22,f))*(.65+.4*gr); a=mix(a,vec3(.25,.21,.09),smoothstep(.55,.8,vn(p.xz/2.3))*.4); tn=vec3((vec2(h,hash21(vec2(j,i)))-.5)*.5,1.); }
  if(tipo>.75){ a=vec3(.012,.010,.009); tn=vec3(0.,0.,1.); oc*=.3; }
  s.normal=perturb(n,vWP,m,normalize(tn)); float k=comp(vWP); s.albedo=max(a,vec3(.004))*k; s.rough=.92; s.ao=oc*(1.-junta*.5*cer)/k; s.emissive=a*oc*vec3(.17,.125,.08); }`;

// matas de boj y erizón que trepan por el cerro: p.x, p.y, p.z, alto
export const MATA_V = `out vec4 vH; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P=aPos; P.x+=sin(uTime*1.6+aPos.y*3.+iData.z*20.)*.03*aPos.y; vH=vec4(iData.x,iData.y,aCol.g,0.); }`;
export const MATA_S = `in vec4 vH; void surf(inout Surface s){ vec2 q=vUV*4.,i=floor(q),f=fract(q)-.5; float r=hash21(i+vH.x*31.); vec2 o=(hash22(i+vH.x*17.)-.5)*.5; if(length((f-o)*vec2(1.,1.6))>.44*(.55+.65*r)||length(vUV-.5)>.5) discard;
  vec3 a=mix(vec3(.060,.075,.024),vec3(.175,.170,.060),r*.6+vH.x*.4); a=mix(a,vec3(.30,.235,.105),step(.62,vH.y)*.65); float k=comp(vWP),ao=mix(.2,1.,vH.z); s.albedo=a*k; s.normal=normalize(vN); s.rough=.85; s.ao=ao/k; s.sss=.4; s.emissive=a*ao*vec3(.16,.14,.10); }`;
export function matas(R, K, height) {
  const M = [], D = [], pon = (x, z, h) => { const a = R() * 6.283, w = h * (1.1 + R() * .9), c = Math.cos(a) * w, s = Math.sin(a) * w; M.push(c, 0, -s, 0, 0, h, 0, 0, s, 0, c, 0, x, height(x, z) - h * .22, z, 1); D.push(R(), R(), R(), 0); };
  for (let i = 0; i < 125; i++) { const a = R() * 6.283, d = 26 + R() * 40, x = K[0] + Math.cos(a) * d, z = K[2] + Math.sin(a) * d; for (let k = 2 + R() * 6 | 0; k--;) pon(x + (R() - .5) * 6, z + (R() - .5) * 6, .7 + R() ** 2 * 2.4); }
  return { instances: new Float32Array(M), inst: new Float32Array(D) };
}
