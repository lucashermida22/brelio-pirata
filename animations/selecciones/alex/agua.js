// Agua del jacuzzi: superficie con ondas, burbujas y espuma, salpicaduras balísticas y vapor. Los chapuzones se dan como lista [{ t, x, z, f }].
import { grid, card } from '../engine/shapes.js';
import { rng, trs, m4 } from '../engine/math.js';
import { GLSL, AGUA, R } from './decorado.js';
const NE = 12;
const ONDA = `
uniform float uT,uChorro; 
float alt(vec2 p){ float h=0.; vec2 q=p*3.1; h+=(noise(q+vec2(uT*.9,uT*.4))+noise(q*1.9-vec2(uT*.7,-uT*1.1))*.6-.8)*.022*(.6+uChorro); h+=(noise(p*11.+vec2(uT*2.7,-uT*2.1))-.5)*.010*(.4+1.6*uChorro);
 for(int i=0;i<${NE};i++){ vec4 e=uEv[i]; float a=uT-e.z; if(e.w<=0.||a<0.||a>3.) continue; float d=length(p-e.xy),w=d-a*1.75; h+=sin(w*13.)*exp(-w*w*7.)*exp(-a*1.25)*e.w*.055; h-=.10*e.w*exp(-d*d*6.)*exp(-a*7.); } return h; }`;
const COLOR = `
vec3 tono(){ return mix(vec3(.05,.62,.66),.12+.88*tinta(uRit.w+.10*sin(uT*.8)),uRit.x*.72); }`;

export function buildAgua(E, comun) {
  const root = E.group(), ev = new Float32Array(NE * 4), U = Object.assign(comun, {}), r = rng(77), own = { uEv: ev, uT: 0, uChorro: .35 };
  const mat = E.mat({ name: 'agua', blend: 'alpha', depthWrite: false, roughness: .045, cast: false, receive: false, glsl: GLSL + ONDA + COLOR, uniforms: { ...comun, ...own }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P.y+=alt(P.xz); }',
    surf: `void surf(inout Surface s){ vec2 p=vWP.xz; float e=.018,h=alt(p); vec3 n=normalize(vec3(h-alt(p+vec2(e,0.)),e,h-alt(p+vec2(0.,e)))); s.normal=n; vec3 V=normalize(uCam-vWP); float fr=pow(1.-max(dot(n,V),0.),4.); float g=soft(1.15),c=1.-soft(.045);
    float bur=fbm(p*5.+vec2(uT*.5,-uT*.35)); float jet=0.; for(int i=0;i<5;i++){ float a=float(i)*1.2566+.5; jet+=exp(-dot(p-vec2(sin(a),cos(a))*1.55,p-vec2(sin(a),cos(a))*1.55)*5.5); } float cel=noise(p*46.+uT*1.7)*noise(p*31.-uT*1.3); float esp=smoothstep(.66-.20*uChorro,1.06,bur+jet*.62*(.6+uChorro))*(.25+1.6*cel);
    for(int i=0;i<${NE};i++){ vec4 q=uEv[i]; float a=uT-q.z; if(q.w<=0.||a<0.||a>3.) continue; float d=length(p-q.xy),w=d-a*1.5; esp+=q.w*(1.-.5*uRit.x)*exp(-a*1.5)*(exp(-w*w*26.)*.8+exp(-d*d*3.)*.9)*smoothstep(.25,.7,noise(p*17.+q.z*9.)); }
    esp=clamp(esp+c*(.35+.9*noise(p*40.+uT*3.)),0.,1.); vec3 T=tono(); vec3 luz=T*(.34+.75*caustica(p*1.6+n.xz*2.,uT)*(1.-g*.4))*(1.+uRit.x*(uRit.y*.55-.1)); s.albedo=mix(T*.05,vec3(.86),esp); s.rough=mix(.045,.6,esp); s.emissive=luz*mix(.34,1.,g)*(1.-esp*.6)+esp*T*.30*(1.+uRit.x); s.emissive+=s.albedo*bola(vWP,n)*.8; s.alpha=clamp(mix(.30,.74,g)+fr*.6+esp*.7,0.,1.); s.clear=0.; }` });
  root.add(E.obj({ geo: grid(110, 30, (u, v) => { const a = u * Math.PI * 2, d = R * Math.sqrt(v) * .998 + .002; return [Math.sin(a) * d, 0, Math.cos(a) * d]; }, { flip: true }), mat, pos: [0, AGUA, 0], order: 2, cull: false }));

  // gotas: cada una pertenece a un chapuzón y cae por su cuenta
  const N = E.hi === false ? 1400 : 3200, I = new Float32Array(N * 16), D = new Float32Array(N * 4); for (let i = 0; i < N; i++) { trs(I.subarray(i * 16, i * 16 + 16), [0, 0, 0], [0, 0, 0], 1); for (let k = 0; k < 4; k++) D[i * 4 + k] = r(); }
  const gota = E.mat({ name: 'gotas', blend: 'alpha', depthWrite: false, unlit: true, side: 'double', cast: false, glsl: GLSL + 'uniform float uT;' + COLOR, uniforms: { ...comun, uEv: ev, uT: 0 }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec4 d=iData; int k=int(d.x*${NE}.); vec4 e=uEv[k]; float w=fract(d.x*${NE}.),t=uTime-uTimeC+uT; float a=t-e.z-d.w*.10; float f=sqrt(max(e.w,0.)); float ang=d.y*6.2832; float vr=(.25+1.7*d.z*d.z)*f, vy=(1.3+4.1*w*(1.-.55*d.z))*f; float y=vy*a-4.9*a*a; if(e.w<=0.||a<0.||y<-.02){ P=vec3(0.,-9e4,0.); return; }
     vec3 dir=vec3(sin(ang),0.,cos(ang)),c=vec3(e.x,${AGUA.toFixed(3)},e.y)+dir*(.16*f+vr*a)+vec3(0.,y,0.); vec3 v=dir*vr+vec3(0.,vy-9.8*a,0.); vec3 F=normalize(uCam-c),L=normalize(v-F*dot(v,F)),S=cross(F,L); float sz=(.0035+.0095*d.w*d.w*d.w)*(.8+.5*f); P=c+S*P.x*sz+L*P.y*sz*(1.+min(length(v)*.42,2.6)); }`,
    surf: `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q); if(r>1.) discard; float b=smoothstep(.55,.98,r),h=smoothstep(.5,.0,length(q-vec2(-.25,-.45))); s.albedo=mix(vec3(.45,.55,.62),tono()*1.3,uRit.x*.7)*(.45+.5*b)+h*vec3(1.6,1.35,1.1); s.alpha=.45+.4*b+h; s.alpha=min(s.alpha,1.); }` });
  root.add(E.obj({ geo: card(2, 2), instances: I, inst: D, mat: gota, cull: false, order: 6, bounds: [0, 1, 0, 6] }));

  // vapor
  const nV = 16, IV = new Float32Array(nV * 16), DV = new Float32Array(nV * 4); for (let i = 0; i < nV; i++) { trs(IV.subarray(i * 16, i * 16 + 16), [0, 0, 0], [0, 0, 0], 1); for (let k = 0; k < 4; k++) DV[i * 4 + k] = (i + r()) / nV * (k === 0 ? 1 : 0) + (k ? r() : 0); }
  const vapor = E.mat({ name: 'vapor', blend: 'alpha', depthWrite: false, unlit: true, side: 'double', cast: false, glsl: GLSL, uniforms: { ...comun, uVapor: .5 }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec4 d=iData; float k=fract(uTime*.11*(.7+.6*d.w)+d.x); float a=d.y*6.2832; vec3 c=vec3(sin(a)*(.4+1.5*d.z),.05+k*1.5,cos(a)*(.4+1.5*d.z))+vec3(k*.5,0.,k*.2); vec3 F=normalize(uCam-c),S=normalize(cross(vec3(0.,1.,0.),F)),Q=cross(F,S); float z=.45+k*.9; P=c+(S*P.x+Q*P.y)*z; uv=uv; }`,
    surf: `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float k=fract(uTime*.11*(.7+.6*vInst.w)+vInst.x); float r=length(q); float n=fbm(vec3(q*1.7+vInst.y*20.,uTime*.25+vInst.x*9.)); s.alpha=smoothstep(1.,.1,r)*smoothstep(.38,.8,n)*sin(k*3.1416)*uVapor*.42*soft(.35)*smoothstep(1.,2.6,length(uCam-vWP)); s.albedo=mix(vec3(.62,.46,.44),.12+tinta(uRit.w+vInst.x*.3)*.45,uRit.x); }` });
  root.add(E.obj({ geo: card(2, 2), instances: IV, inst: DV, mat: vapor, cull: false, order: 7, bounds: [0, 1, 0, 4] }));

  return { root, mat, vapor, set(u, L, chorro) { let k = 0; for (let i = L.length - 1; i >= 0 && k < NE; i--) { const e = L[i]; if (e.t <= u && u - e.t < 3) { const j = (i % NE) * 4; ev[j] = e.x; ev[j + 1] = e.z; ev[j + 2] = e.t; ev[j + 3] = e.f; k++; } } for (let j = 0; j < NE; j++) if (u - ev[j * 4 + 2] > 3 || u < ev[j * 4 + 2]) ev[j * 4 + 3] = 0; mat.u.uT = gota.u.uT = u; mat.u.uChorro = chorro; } };
}
