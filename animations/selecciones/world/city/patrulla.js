// Furgones de policía con sirenas, taxis en la parada y coches de los que se quedan mirando
import { Malla, Copias, azar } from './malla.js';
import { coche, matCoche } from './coches.js';
import { polar } from './feria.js';

const VAN = [[268, 78, .4], [266, 104, -.5], [150, 72, 1.9], [214, 121, .2]], TAXI = [[272, 82.5], [272, 84.2], [272, 85.9], [272, 95.5], [272, 97.2], [272, 98.9], [272, 100.6]];
export function patrulla(E) {
  const g = E.group(), R = azar(8), mv = matCoche(E, { nombre: 'policia', uniforms: { uFija: 1, uPintura: [.42, .44, .47] }, rayas: 's.albedo=mix(s.albedo,vec3(.004,.02,.16),step(abs(P.y-.92),.17)); s.albedo=mix(s.albedo,vec3(.75,.55,.0),step(abs(P.y-.70),.04));' }), mt = matCoche(E, { nombre: 'taxi', uniforms: { uFija: 1, uPintura: [.62, .62, .60] }, rayas: 's.albedo=mix(s.albedo,vec3(.35,.004,.004),step(.45,abs(P.x))*step(abs(P.z-.15-P.y*.35),.22)*step(P.y,.95));' });
  const A = new Copias(), T = new Copias(), sirenas = [];
  for (const [r, a, y] of VAN) { const [x, z] = polar(r, a), ry = Math.atan2(-x, -z) + y; A.add(x, 0, z, ry, 1, R(), 0, 0, 1); sirenas.push([x, 2.7, z]); }
  for (const [r, a] of TAXI) { const [x, z] = polar(r, a); T.add(x, 0, z, a / 57.2958 > 1.6 ? -a / 57.2958 : -a / 57.2958 + Math.PI, 1, R(), 0, 0, 1); }
  g.add(E.obj({ geo: E.geo(coche('furgon', 1)), mat: mv, instances: A.inst, inst: A.data, count: A.n, static: true, bounds: [0, 0, 0, 290] }), E.obj({ geo: E.geo(coche('berlina', 1)), mat: mt, instances: T.inst, inst: T.data, count: T.n, static: true, bounds: [0, 0, 0, 290] }));
  // puentes de luces azules, resplandor alrededor y luz verde de taxi libre
  const m = new Malla(); const z = k => { m.col = [k, 0, 0, 255]; };
  for (const s of [-1, 1]) { z(s < 0 ? 0 : 1); m.caja(s * .42, 2.4, .9, .62, .17, .28); } z(2); { const o = m.nv; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.v(0, 2.5, .9, 0, 0, 1, u, v); m.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } z(3); m.quad([-9, .06, 9], [9, .06, 9], [9, .06, -9], [-9, .06, -9], [-1, -1, 1, 1]);
  const ms = E.mat({ name: 'sirena', unlit: true, blend: 'add', depthWrite: false, side: 'double', cast: false, uniforms: { uBrillo: 1 }, glsl: `uniform float uBrillo; float cSir(float t,float f){ float x=fract(t*1.9+f); return step(x,.07)+step(.13,x)*step(x,.20)+step(.26,x)*step(x,.33); }`,
    vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ if(aCol.r*255.>1.5&&aCol.r*255.<2.5){ vec3 C=normalize(transpose(mat3(iMat))*(uCam-iMat[3].xyz)-P), a=normalize(cross(vec3(0.,1.,0.),C)), b=cross(C,a); P+=(a*uv.x+b*uv.y)*2.4+C*.4; } }`,
    surf: `void surf(inout Surface s){ float k=floor(vCol.r*255.+.5), f=vInst.x*7.; float a=cSir(uTime,f), b=cSir(uTime,f+.5); s.alpha=1.; vec3 az=vec3(.02,.16,1.); float r=length(vUV); s.albedo=az*uBrillo*(k<.5?a*34.+.3:k<1.5?b*34.+.3:k<2.5?(a+b)*(exp(-r*r*9.)*2.6+exp(-r*3.)*.35)*smoothstep(1.,.6,r):(a+b)*.32*exp(-r*r*5.)); }` });
  g.add(E.obj({ geo: E.geo(m.datos()), mat: ms, instances: A.inst, inst: A.data, count: A.n, static: true, bounds: [0, 0, 0, 290], order: 6 }));
  return { g, mats: [mv, mt, ms], sirenas, update() {} };
}
