// Cielo de la noche: degradado con resplandor de ciudad, estrellas, luna, velo de nubes y los jirones que atraviesa el helicóptero
import { Malla, azar, Copias } from './city/malla.js';
import { GLSL } from './city/plano.js';

export const LUNA = [.503, .30, -.811];       // hacia el mar, al fondo a la derecha visto desde la cámara principal
const RADIO = 9000;

export function buildSky(E, { q = 1 } = {}) {
  const root = E.group(), m = new Malla(); m.torno(0, 0, 0, Array.from({ length: 13 }, (_, i) => { const a = -.16 + i / 12 * (Math.PI / 2 + .16); return [Math.cos(a) * RADIO, Math.sin(a) * RADIO]; }), 32);
  const u = { uLuna: LUNA, uCiudad: [.105, .058, .036], uClaro: 1 };
  const glsl = GLSL + `
  uniform vec3 uLuna,uCiudad; uniform float uClaro;
  float cNube(vec2 p){ float a=0.,k=.5; mat2 r=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ a+=k*cN(p); p=r*p+vec2(uTime*.004,0.); k*=.5; } return a; }`;
  const domo = E.mat({ name: 'cielo', unlit: true, side: 'double', depthWrite: false, cast: false, uniforms: u, glsl, surf: `void surf(inout Surface s){ vec3 d=normalize(vWP-uCam); float y=max(d.y,0.); vec3 L=normalize(uLuna); float mu=dot(d,L);
    float sur=.55+.45*sin(atan(d.z,d.x)*2.+.8);
    vec3 c=mix(vec3(.0085,.0125,.026),vec3(.0016,.0028,.0085),smoothstep(0.,.75,y)); c+=uCiudad*(.65+.5*sur)*exp(-y*7.5)+uCiudad*vec3(1.1,.75,.55)*.8*exp(-y*28.);
    c+=vec3(.030,.040,.060)*pow(max(mu,0.),10.)+vec3(.10,.125,.165)*pow(max(mu,0.),220.);
    // estrellas: pocas y desiguales
    vec3 a=abs(d); vec2 e=a.y>max(a.x,a.z)?d.xz/a.y:a.x>a.z?d.yz/a.x+9.:d.xy/a.z+19.; e*=95.; vec2 g=floor(e),f=fract(e)-.5; vec3 h=cH3(g); float b=smoothstep(.975,1.,h.x); f-=(h.yz-.5)*.6; float tw=.75+.25*sin(uTime*(3.+5.*h.y)+h.z*40.); float es=b*smoothstep(.11,.0,length(f))*tw*(.25+2.2*pow(h.z,6.)); c+=es*mix(vec3(1.,.82,.65),vec3(.7,.85,1.),h.y)*smoothstep(.06,.4,y);
    // luna con mares y borde suave
    float r=acos(clamp(mu,-1.,1.))/.0135; vec3 U=normalize(cross(vec3(0.,1.,0.),L)),V=cross(L,U); vec2 q=vec2(dot(d,U),dot(d,V))/.0135; float disco=smoothstep(1.,.93,r); float mares=.62+.5*smoothstep(.35,.7,cF(q*1.7+4.)); float lim=pow(max(1.-r*r,0.),.22);
    // velo de nubes en una capa plana, iluminado por la luna y desde abajo por la ciudad
    vec2 p=d.xz/(d.y+.10)*1.15+vec2(uTime*.0035,0.); float n=cNube(p*1.3+cN(p*2.)*.35); float den=smoothstep(.47,.80,n)*smoothstep(.0,.10,d.y); vec2 lp=L.xz*.12; float n2=cNube(p*1.3+lp+cN(p*2.+lp)*.35); float ilu=clamp(.55+(n-n2)*3.2,0.,1.6);
    vec3 nb=vec3(.036,.045,.066)*ilu*(.45+2.6*pow(max(mu,0.),6.)+7.*pow(max(mu,0.),90.))+uCiudad*.55*exp(-y*3.5);
    c+=disco*mares*lim*vec3(1.5,1.42,1.25)*3.4*(1.-den*.8); c=mix(c,nb,den*.85); s.albedo=c*uClaro; s.emissive=vec3(0.); }` });
  const cupula = E.obj({ geo: E.geo(m.datos()), mat: domo, static: false, cull: false, order: 50 }); root.add(cupula);

  // jirones de nube a la altura del helicóptero
  const R = azar(21), C = new Copias(), c = new Malla(); { const o = c.nv; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.v(0, 0, 0, 0, 0, 1, a, b); c.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const n = q < 1 ? 16 : 34; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = 250 + R() * 1500; C.add(Math.cos(a) * r * .8, 215 + R() * 190 + (i < 6 ? 60 : 0), Math.sin(a) * r * .8 + 450, 0, 1, R(), 110 + R() * 190, .20 + R() * .2, R()); }
  const jiron = E.mat({ name: 'jirones', unlit: true, blend: 'alpha', depthWrite: false, side: 'double', cast: false, uniforms: { ...u, uJiron: 1 }, glsl: glsl + 'uniform float uJiron;',
    vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ vec3 c=(iMat*vec4(0.,0.,0.,1.)).xyz; vec3 v=normalize(uCam-c), a=normalize(cross(vec3(0.,1.,0.),v)), b=cross(v,a); P=vec3(uTime*3.,0.,uTime*.8)+a*uv.x*iData.y+b*uv.y*iData.y*.34; }`,
    surf: `void surf(inout Surface s){ vec2 q=vUV; float r=length(q*vec2(1.,1.05)); float e=vInst.x*90.; float n=cNube(q*vec2(2.1,1.25)+e+cN(q*3.+e)*.5); float n2=cNube(q*vec2(2.1,1.25)+e+vec2(.16,.2)+cN(q*3.+e)*.5); float d=smoothstep(.36,.78,n*(1.25-r*.75))*smoothstep(1.,.45,r); float dist=length(vWP-uCam); vec3 V=normalize(vWP-uCam); float mu=max(dot(V,normalize(uLuna)),0.);
      s.alpha=d*vInst.z*2.0*smoothstep(12.,130.,dist)*smoothstep(3200.,1500.,dist)*uJiron; float il=clamp(.6+(n-n2)*2.6,0.,1.5); s.albedo=vec3(.055,.068,.095)*il*(.7+1.6*pow(mu,5.))+uCiudad*1.5*(.55-.45*q.y); s.emissive=vec3(0.); }` });
  const nubes = E.obj({ geo: E.geo(c.datos()), mat: jiron, instances: C.inst, inst: C.data, count: C.n, static: true, bounds: [0, 300, 450, 2400], order: 3 }); root.add(nubes);
  if (E.cam.far < 12000) E.cam.far = 12000;
  return { root, luna: LUNA, domo, jiron, update(t, dt, S) {
    const p = (S && S.cam && S.cam.pos) || E.cam.pos; cupula.pos[0] = p[0]; cupula.pos[1] = Math.min(p[1], 60) - 40; cupula.pos[2] = p[2]; cupula.dirty = true; nubes.visible = p[1] > 40;
  } };
}
