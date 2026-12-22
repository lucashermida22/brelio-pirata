// El tiburón de montaña de Mati en 3D: cuerpo esculpido (tools/memes_tiburon.py), mandíbula que se abre, escamas mojadas y musgo de roca.
import { hash } from '../engine/math.js';
const URL_PACK = new URL('../assets/memes-tiburon.pack', import.meta.url).href;

const PIEL = `
uniform float uBoca, uGiro, uOnda, uBrasa, uAsoma; uniform vec3 uPiv, uAura;
// escamas: celdas de Voronoi en el espacio del animal; devuelve (borde, id, bulto)
vec3 escama(vec3 p){ vec3 i=floor(p-.5),f=p-i; float a=9.,b=9.; vec3 id=vec3(0.); for(int z=0;z<2;z++)for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec3 g=vec3(x,y,z),h=hash33(i+g),r=g+.5+(h-.5)*.75-f; r.y*=.8; float d=dot(r,r); if(d<a){ b=a; a=d; id=i+g; } else if(d<b) b=d; } a=sqrt(a); b=sqrt(b); return vec3(b-a,hash21(id.xy+id.z*17.3),1.-a); }
vec3 gx(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); }
vec3 gy(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s); }
`;
const VERT = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
 #ifdef MANDIBULA
  P=gx(P-uPiv,uBoca)+uPiv; N=gx(N,uBoca);
 #else
  float up=smoothstep(3.7,4.1,P.y)*smoothstep(.3,1.2,P.z); P=mix(P,gx(P-uPiv,-uBoca*.28)+uPiv,smoothstep(3.3,3.8,P.y)); N=normalize(mix(N,gx(N,-uBoca*.28),smoothstep(3.3,3.8,P.y)));
 #endif
  float k=smoothstep(2.3,3.7,P.y); vec3 c=vec3(0.,3.1,.2); P=gy(P-c,uGiro*k)+c; N=gy(N,uGiro*k);        // gira el cuello
  float w=(P.y-1.)*uOnda; float s=sin(uTime*1.7+P.y*.9)*uOnda; P.x+=s*smoothstep(0.,4.,P.y)*.35; P*=1.+.012*sin(uTime*2.3)*step(0.,P.y);     // respira y se balancea
  if(P.y<0.){ float q=-P.y; P.z+=q*q*.10*sin(uTime*3.)*uOnda*3.; } }`;
const SURF = `void surf(inout Surface s){ int z=int(vCol.r*255./16.+.5); float ao=vCol.g; s.ao=ao; vec3 V=normalize(uCam-vWP); float dist=length(uCam-vWP),lod=clamp(1.3-dist*.035,0.,1.);
  if(z==0||z==5){
    vec3 q=vOP; float n=fbm(q.xy*1.7+q.z*1.3),n2=noise(q*6.3),man=smoothstep(.52,.66,noise(q*2.6+3.)*.65+n2*.35);
    vec3 a=mix(vec3(.010,.020,.052),vec3(.21,.090,.026),man*.46); a=mix(a,vec3(.035,.05,.075),smoothstep(.5,.75,n)*.5); float vi=vCol.b; a=mix(a,vec3(.42,.33,.21)*(.75+.4*n2),vi);
    vec3 e=escama(q*mix(8.5,6.,vi)),e2=escama(q*vec3(21.,24.,21.)); float h=smoothstep(.0,.22,e.x)*(.6+.4*e.z)+.22*smoothstep(.0,.25,e2.x);
    if(z==5){ float r=fbm(q.zy*5.)*.6+noise(q*17.)*.4; a=mix(vec3(.030,.040,.062),vec3(.11,.125,.155),r)*(.6+.6*n); h=r*1.4+.6*smoothstep(.03,.0,abs(noise(q*4.)-.5)); s.rough=.86; float mus=smoothstep(.45,.65,fbm(q.xz*3.+q.y))*smoothstep(.1,.8,s.normal.y+.4); a=mix(a,vec3(.03,.075,.012),mus*.8); }
    else { a*=.55+.75*e.y; a*=mix(.32,1.,smoothstep(.0,.16,e.x)); s.rough=mix(.30,.52,e2.y)+.25*vi; s.clear=.35*(1.-vi); }
    vec3 dx=dFdx(vWP),dy=dFdy(vWP),r1=cross(dy,s.normal),r2=cross(s.normal,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); s.normal=normalize(abs(det)*s.normal-g*mix(.0,.045,lod)*(z==5?1.3:1.));
    s.albedo=a*mix(.35,1.,ao); s.sss=.12*vi;
    // brasa por dentro: las grietas entre escamas se encienden cuando ruge
    s.emissive=uAura*uBrasa*(1.-smoothstep(.0,.09,e.x))*(z==0?1.:0.)*(1.-vi*.6)*pow(noise(q*1.5-vec3(0.,uTime*1.6,0.)),2.)*.9+uAura*uBrasa*pow(1.-max(dot(s.normal,V),0.),5.)*.10;
  } else if(z==1){ float n=noise(vOP*13.); s.albedo=mix(vec3(.30,.018,.016),vec3(.13,.006,.008),n)*mix(.4,1.,ao); s.rough=.22; s.clear=.9; s.sss=.7; s.emissive=vec3(1.,.16,.02)*uBrasa*.10; }
  else if(z==2){ s.albedo=mix(vec3(.38,.26,.13),vec3(.80,.74,.60),smoothstep(.3,1.,ao)); s.rough=.24; s.clear=.6; s.sss=.35; s.ao=1.; }
  else if(z==3){ s.albedo=vec3(.028,.022,.018); s.rough=.3; s.clear=.5; }
  else { vec3 d=normalize(vN); float f=max(dot(d,V),0.); vec3 side=cross(V,vec3(0.,1.,0.)); float sl=smoothstep(.10,.03,abs(dot(d,normalize(side)))*(1.-.0*f)); s.albedo=vec3(.02); s.rough=.05; s.clear=1.; s.emissive=mix(vec3(1.,.34,.02)*(1.2+6.*uBrasa)*(.35+.65*f),vec3(0.),sl); } }`;

export async function createTiburon(E) {
  const P = await E.pack(URL_PACK), root = E.group(), u = () => ({ uBoca: 0, uGiro: 0, uOnda: .06, uBrasa: 0, uAsoma: 0, uPiv: P.extras.piv, uAura: [1, .52, .06] });
  const M = [['cuerpo', {}], ['mandibula', { MANDIBULA: 1 }]].map(([k, defines]) => { const mat = E.mat({ name: 'tiburón ' + k, side: 'double', roughness: .45, defines, uniforms: u(), glsl: PIEL, vert: VERT, surf: SURF }); root.add(E.obj({ geo: P.geo[k], mat, bounds: [0, .5, .3, 7] })); return mat; });
  const aleta = E.group(), ma = E.mat({ name: 'aleta', side: 'double', uniforms: u(), glsl: PIEL, surf: SURF.replace('float mus=', 'a=mix(a,vec3(.022,.032,.05)*(.7+.6*n),.55); float mus=') }); aleta.add(E.obj({ geo: P.geo.aleta, mat: ma }));
  return { root, aleta, set(o) { for (const m of M) for (const k in o) m.u['u' + k[0].toUpperCase() + k.slice(1)] = o[k]; } };
}
