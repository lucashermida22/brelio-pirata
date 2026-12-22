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
  float zona=fbm(vec2(p.x*n.z-p.z*n.x,p.y)/8.+p.zx*.03), zona2=vn(vec2(p.x+p.z,p.y*1.3)/3.3+7.); vec3 a=mix(vec3(.400,.285,.180),vec3(.475,.385,.275),smoothstep(.3,.7,zona)); a=mix(a,vec3(.420,.262,.180),smoothstep(.55,.85,zona2)*.55); a=mix(a,vec3(.365,.335,.285),smoothstep(6.,16.,p.y+zona2*7.)*.40);
  a*=mix(1.,.52+.62*h1,mix(.5,1.,cer))*.80; a=mix(a,a*vec3(1.10,.88,.72),step(.86,h2)*.7); a*=mix(1.,.62+.38*gr,.75); a*=.9+.2*tono;
  float junta=1.-smoothstep(.006,.022+px*.6,z.x+(vn(m*9.)-.5)*.014); a*=1.-junta*mix(.10,.40,cer);
  float ch=smoothstep(.50,.85,vn(vec2((p.x*n.z-p.z*n.x)*1.1,p.y*.13)))*smoothstep(.45,0.,abs(n.y)); a*=1.-.34*ch; a=mix(a,vec3(.17,.165,.135)*(.6+.5*gr),smoothstep(.60,.88,vn(p.xz/1.3+p.y/2.2))*.38); a=mix(a,a*1.3+.02,filo*filo*.45);
  a=mix(a,mix(a*.62,vec3(.30,.255,.150),.45)*(.8+.4*vn(p.xz*2.1)),smoothstep(.5,.9,n.y)*(1.-step(.25,tipo))*.8);
  vec3 tn=texture(uSillarN,uv+h1*3.).xyz*2.-1.; tn.y=-tn.y; tn.xy=tn.xy*.8+(vec2(h1,h2)-.5)*.22-g*smoothstep(.035,.0,z.x)*.75*cer;
  if(tipo>.25&&tipo<.75){ float v=m.y/.42+vn(m*1.2)*.4,j=floor(v),f=v-j,i=floor(m.x/.55+hash21(vec2(j,3.))*5.); float h=hash21(vec2(i,j)); a=mix(vec3(.285,.245,.195),vec3(.44,.375,.285),h)*(.62+.45*smoothstep(0.,.22,f))*(.65+.4*gr); a=mix(a,vec3(.25,.21,.09),smoothstep(.55,.8,vn(p.xz/2.3))*.4); tn=vec3((vec2(h,hash21(vec2(j,i)))-.5)*.5,1.); }
  if(tipo>.75){ a=vec3(.012,.010,.009); tn=vec3(0.,0.,1.); oc*=.3; }
  s.normal=perturb(n,vWP,m,normalize(tn)); float k=comp(vWP); s.albedo=max(a,vec3(.004))*k; s.rough=.92; s.ao=oc*(1.-junta*.5*cer)/k; s.emissive=a*oc*vec3(.17,.125,.08); }`;
