// Humo iluminado por direcciones (atlas con luz desde la izquierda, la derecha y detrás), chorros de CO₂ y el viento del rotor.
import { rng } from '../../engine/math.js';
import { quads, table, atlas, V, luces, NL, esWin, HIDE } from './base.js';

// nube de bocanadas. puffs: [{pos, t, life, vel, r0, r1, a (opacidad), tint, f0 (fotograma inicial)}]
export function puffs(E, L, { name = 'humo', wind = [.5, .02, .15], amb = [.13, .135, .15], order = 9 } = {}) {
  const n = L.length, T = table(E, 4, n), LZ = luces(E), at = atlas(E, 'humo'); const put = (s, i) => T.row(i, s.pos, s.t, s.vel || [0, .3, 0], s.life, s.r0, s.r1, s.a ?? .5, s.seed ?? (i * .618034) % 1, s.tint || [1, 1, 1], s.f0 ?? 8); L.forEach(put); T.send();
  const mat = E.mat({
    name, blend: 'alpha', unlit: true, side: 'double', cast: false, depthWrite: false, color: [0, 0, 0], defines: { NL }, uniforms: { uF: T.tex, uT: 0, uW: wind, uAmbH: amb, uLP: LZ.P, uLC: LZ.C, ...at.u }, glsl: V('flat vec3 fL; flat vec3 fR; flat vec3 fB; flat vec3 fD;'),
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ int i=int(aPos.z+.5); vec4 A=texelFetch(uF,ivec2(0,i),0),B=texelFetch(uF,ivec2(1,i),0),C=texelFetch(uF,ivec2(2,i),0),D=texelFetch(uF,ivec2(3,i),0); float T=reloj(uT)-A.w; ${HIDE} fL=fR=fB=fD=vec3(0.); if(T<0.||T>B.w) return; float x=T/B.w,r=mix(C.x,C.y,1.-exp(-3.2*x))*1.35;
  vec3 c=A.xyz+B.xyz*(1.-exp(-1.3*T))/1.3+uW*T; c.y=max(c.y,r*.32); vec3 f=normalize(uCam-c),e=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,e); float an=C.w*6.2831853+T*.12*(C.w-.5); vec3 X=e*cos(an)+u*sin(an),Y=u*cos(an)-e*sin(an); P=c+(X*aPos.x+Y*aPos.y)*r;
  fL=fR=uAmbH*(.8+.4*Y.y); fB=uAmbH*.5; for(int k=0;k<NL;k++){ vec3 L=uLP[k].xyz-c; float d2=dot(L,L); vec3 q=uLC[k].rgb/(d2+r*r+1.)*.32; if(q.r+q.g+q.b<1e-4) continue; L/=sqrt(d2)+1e-4; float lx=dot(L,X),fr=max(dot(L,f),0.); fL+=q*(max(-lx,0.)+.45*fr+.12); fR+=q*(max(lx,0.)+.45*fr+.12); fB+=q*(max(-dot(L,f),0.)*1.5+.1); }
  fL*=D.rgb; fR*=D.rgb; fB*=D.rgb; fD=vec3(mix(D.w,62.,pow(x,.85)),C.z*smoothstep(0.,.04,x)*smoothstep(.15,.9,distance(uCam,c)/r),r); }`,
    surf: `void surf(inout Surface s){ if(uListo<.5) discard; vec4 t=libro(uAt,vUV,fD.x); float a=t.a*fD.y; if(a<.002) discard; a*=soft(fD.z*.45)*smoothstep(.2,1.6,1./gl_FragCoord.w); s.albedo=vec3(0.); s.emissive=(t.r*fL+t.g*fR+t.b*fB)/max(t.a,.03); s.alpha=a; }`,
  });
  at.mat = mat; return { root: E.obj({ geo: quads(n), mat, order, cull: false }), mat, listo: at.listo, set(i, s) { put(s, i); T.dirty = true; }, update(t) { if (T.dirty) { T.send(); T.dirty = false; } mat.u.uT = t; } };
}

// Humo del espectáculo: chorros de CO₂, neblina baja junto al podio y el humo que dejan los fuegos
export function smoke(E, { S, q = 1, win, shells } = {}) {
  const W = esWin(S, win), R = rng(23), L = [], m = (a, b) => a + R() * (b - a);
  const co2 = W ? [-7.4, -6.6, 6.6, 7.4].map((x) => [x, .1, -1]) : [-1, 1].flatMap((s) => [36, 27, 18].map((z) => [s * 6.5, .1, z]));
  for (const t0 of W ? [0, 3.6] : [0, 1.7]) for (const p of co2) for (let i = 0; i < (q < 1 ? 5 : 9); i++) L.push({ pos: [p[0], .3, p[2]], t: t0 + i * .07, life: m(1.6, 2.3), vel: [m(-.5, .5), m(8, 11) - i * .35, m(-.5, .5)], r0: .22, r1: m(1.3, 2), a: W ? .4 : .62, tint: W ? [2, 2.08, 2.2] : [5.2, 5.4, 5.7], f0: 3 });
  const low = q < 1 ? 12 : 26; for (let i = 0; i < low; i++) { const a = i / low * Math.PI * 2, x = W ? Math.cos(a) * m(5.4, 7.5) : (i % 2 ? 1 : -1) * m(9, 24), z = W ? Math.sin(a) * m(2.6, 4.6) - .5 : m(-30, 34); L.push({ pos: [x, .5, z], t: m(-9, 5), life: m(11, 16), vel: [Math.cos(a) * .25, .05, Math.sin(a) * .2], r0: m(.9, 1.5), r1: m(2.4, 3.8), a: W ? .17 : .12, tint: [2.4, 2.45, 2.6], f0: 14 }); }
  if (shells) for (const s of shells) { const k = s.type === 7 ? .22 : .42; for (let i = 0; i < (s.type === 7 ? 1 : 3); i++) L.push({ pos: [s.pos[0] + m(-.2, .2) * s.r, s.pos[1] + (s.type === 7 ? s.r * .35 : m(-.2, .2) * s.r), s.pos[2] + m(-.2, .2) * s.r], t: s.t + .02, life: m(5, 8), vel: [m(-.6, .6), m(-.3, .2), 0], r0: s.r * .22, r1: s.r * k * 2.1, a: W ? .18 : .27, tint: W ? [.45, .45, .48] : [.8, .8, .85], f0: 12 }); }
  L.sort((a, b) => a.pos[2] - b.pos[2]); return puffs(E, L);
}

// Viento del rotor contra el suelo: corona de polvo y humedad. set({pos (del helicóptero), ground, k})
export function downwash(E, { q = 1, count = 48, tint = [.9, .92, 1] } = {}) {
  const n = Math.round(count * q), R = rng(71), D = Array.from({ length: n }, (_, i) => ({ a: R() * 6.283, p: i / n, s: .8 + R() * .5 })), P = puffs(E, D.map((d) => ({ pos: [0, -900, 0], t: 0, life: 1, r0: 1, r1: 2, a: 0, tint })), { name: 'rotor', wind: [0, 0, 0] }), c = { pos: [0, 0, 0], ground: 0, k: 0 }, V3 = {};
  return { root: P.root, listo: P.listo, set(o) { Object.assign(c, o); }, update(t) {
    const h = Math.max(1.5, c.pos[1] - c.ground), k = c.k * Math.max(0, 1 - h / 34); P.root.visible = k > .01; if (!P.root.visible) return;
    for (let i = 0; i < n; i++) { const d = D[i], life = 1.7 * d.s, u = t / life + d.p, m = Math.floor(u), x = u - m, a = d.a + m * 2.39996, r = 3 + Math.sqrt(x) * 13; V3.pos = [c.pos[0] + Math.cos(a) * r, c.ground + .5 + x * x * 2.4, c.pos[2] + Math.sin(a) * r]; V3.t = t - x * life; V3.life = life; V3.vel = [0, 0, 0]; V3.r0 = 1.1; V3.r1 = 4.6; V3.a = k * .5; V3.tint = tint; V3.f0 = 10; V3.seed = (d.a * 9 + m * .37) % 1; P.set(i, V3); } P.update(t);
  } };
}
