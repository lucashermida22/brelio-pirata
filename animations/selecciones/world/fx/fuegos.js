// Fuegos artificiales, llamaradas y chispas frías. Un dibujo por efecto.
import { rng, hex } from '../../engine/math.js';
import { strips, quads, table, atlas, V, luces, esWin, HIDE } from './base.js';

const ORO = [1, .62, .22], BLANCO = [1, .92, .8], claro = (c) => { const m = Math.max(...c, .001); return c.map((v) => Math.min(1, v / m * .94 + .06)); };
const LIFE = [2.1, 4, 1.9, 2.6, 3, 2.4, 2.7, 2.3], TL = 1.5;

// tipos: 0 peonía · 1 sauce dorado · 2 anillo · 3 palmera · 4 crepitante · 5 corazón · 6 crisantemo · 7 volcán desde el suelo
export function plan(win, cols, R = rng(win ? 91 : 47)) {
  const [a, b] = [claro(cols[0]), claro(cols[1] || cols[0])], L = [], pick = () => (R() < .4 ? a : R() < .6 ? b : R() < .7 ? ORO : BLANCO);
  const add = (pos, t, type, c1, c2, r, from) => L.push({ pos, t, type, c1, c2, r, from: from || [pos[0] * .82, win ? 0 : 40, pos[2] * (win ? .9 : .72)] });
  if (win) {
    for (const [t0, w, r] of [[.02, 4, 19], [.7, 6, 15], [1.7, 5, 21], [3.1, 6, 18], [5.2, 5, 20], [8, 6, 20]]) for (let i = 0; i < w; i++) { const x = (i / (w - 1) - .5) * 44; add([x, .1, -15 - Math.abs(x) * .12], t0 + Math.abs(i - (w - 1) / 2) * .07, 7, i % 2 ? a : b, ORO, r * (.92 + R() * .16), [x, 0, -16]); }
    const T = [5, 1, 0, 6, 2, 4, 1, 3, 0, 5, 1, 6, 4, 0, 3, 1, 2, 6, 1, 5, 0, 4]; T.forEach((ty, i) => { const s = i % 2 ? 1 : -1, x = i === 0 ? -11 : s * (7 + R() * 24); add([x, 15 + R() * 10, -25 - R() * 10], .3 + i * .46 + R() * .2, ty, ty === 1 ? ORO : ty === 5 ? [1, .05, .1] : pick(), ty === 1 ? BLANCO : ty === 5 ? [1, .2, .3] : pick(), ty === 1 ? 12 : 6.5 + R() * 3.5); });
  } else {
    for (const [t0, w] of [[.0, 6], [1.2, 5], [2.4, 7]]) for (let i = 0; i < w; i++) { const x = (i / (w - 1) - .5) * 120; add([x, 41, -76 + Math.abs(x) * .22], t0 + i * .04, 7, i % 2 ? a : b, ORO, 34, [x, 39, -76]); }
    const T = [1, 0, 6, 5, 2, 0, 3, 4, 6, 1, 0, 2, 6, 3, 1, 5, 0, 4, 6, 1, 0, 2, 3, 6, 1, 0]; T.forEach((ty, i) => { const far = i % 4 !== 3, x = i === 0 ? 0 : (i % 2 ? 1 : -1) * (14 + R() * 82), z = far ? -98 - R() * 45 : 96 + R() * 30; add([x, 68 + R() * 38, z], i < 5 ? .12 + i * .1 : .7 + (i - 5) * .42 + R() * .25, ty, ty === 1 ? ORO : ty === 5 ? [1, .05, .1] : pick(), ty === 1 ? BLANCO : pick(), (ty === 1 ? 34 : 22) + R() * 10); });
  }
  return L;
}

export function fireworks(E, { S, q = 1, led, win, shells, stars = 170 } = {}) {
  const W = esWin(S, win), cols = led || S?.led || [hex('#ffc400'), hex('#c8102e')], NS = Math.round(stars * (q < 1 ? .55 : 1)), L = shells || plan(W, W ? cols : [cols[0], cols[2] || cols[1]]), n = L.length, T = table(E, 4, n);
  L.forEach((s, i) => T.row(i, s.pos, s.t, s.c1, s.type, s.c2, s.r, s.from, i * 1.713 + .5)); T.send();
  const mat = E.mat({
    name: 'fuegos', blend: 'add', unlit: true, side: 'double', cast: false, color: [0, 0, 0], defines: { NEST: NS }, uniforms: { uF: T.tex, uT: 0, uGan: W ? 1.9 : 2.6 }, glsl: V('vec3 fC;'),
    vert: `
#define Q(x) (A.xyz+d*R*v0*(1.-exp(-k*(x)))-vec3(-.6*(x),g*((x)-(1.-exp(-k*(x)))/k)/k,0.))
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ int id=int(aPos.z+.5),sh=id/NEST,st=id-sh*NEST; vec4 A=texelFetch(uF,ivec2(0,sh),0),B=texelFetch(uF,ivec2(1,sh),0),C=texelFetch(uF,ivec2(2,sh),0),D=texelFetch(uF,ivec2(3,sh),0);
  float T=reloj(uT)-A.w,s=float(st),v=aPos.y,R=C.w; int ty=int(B.w+.5); vec3 h=hash33(vec3(s*.731,D.w*17.1,s*1.37+D.w)),a,b,c=B.rgb; float w=.035,br=1.; fC=vec3(0.); ${HIDE}
  if(T<0.){ if(ty==7||st>8) return; float u=1.+T/${TL.toFixed(1)}; if(u<=0.) return;      // el cohete sube con su cola de chispas
    float l=st==0?.09:.10+.16*h.x, x=max(u-v*l-(st==0?0.:h.y*.05),0.), y=max(x-.01,0.); a=mix(D.xyz,A.xyz,vec3(x,1.-(1.-x)*(1.-x),x)); b=mix(D.xyz,A.xyz,vec3(y,1.-(1.-y)*(1.-y),y)); a+=(h-.5)*(st==0?0.:v+.2)*1.4+vec3(sin(x*31.+D.w),0.,cos(x*27.+D.w))*.22; b+=(h-.5)*(st==0?0.:v+.2)*1.4+vec3(sin(y*31.+D.w),0.,cos(y*27.+D.w))*.22; c=vec3(1.,.58,.24); br=(1.-v)*(1.-v)*(st==0?.6:.3)*smoothstep(1.,.9,u*.9); }
  else { float n=float(NEST),zz=1.-2.*(s+.5)/n,an=2.39996323*s,rr=sqrt(max(0.,1.-zz*zz)),k=2.,g=3.2,tl=.24,life=2.1,v0=.90+.14*h.x; vec3 d=normalize(vec3(rr*cos(an),zz,rr*sin(an))+(h-.5)*.16);
    if(ty==1){ k=1.45; g=5.2; tl=1.25; life=4.; v0=.62+.4*h.x; }
    else if(ty==2){ life=1.9; tl=.16; vec3 ax=normalize(vec3(sin(D.w*3.1)*.7,1.,cos(D.w*2.3)*.7)),e1=normalize(cross(ax,vec3(0,0,1))),e2=cross(ax,e1); if(st<NEST*3/5){ float q=s/(n*.6)*6.2831853; d=e1*cos(q)+e2*sin(q); v0=1.; } else { v0=.42+.05*h.x; c=C.rgb; } }
    else if(ty==3){ float m=float(st%13); float z2=.95-1.45*(m+.5)/13.,a2=2.39996*m+D.w; d=normalize(vec3(sqrt(1.-min(z2*z2,1.))*cos(a2),z2,sqrt(1.-min(z2*z2,1.))*sin(a2))+(h-.5)*.09); v0=.45+.62*pow(h.z,.6); g=4.6; tl=.75; life=2.6; k=1.7; }
    else if(ty==4){ tl=.3; life=3.; g=2.4; }
    else if(ty==5){ float q=(s+h.x*.3)/n*6.2831853,si=sin(q); vec2 H=vec2(16.*si*si*si,13.*cos(q)-5.*cos(2.*q)-2.*cos(3.*q)-cos(4.*q))/17.; vec3 to=normalize(uCam-A.xyz),e1=normalize(cross(vec3(0,1,0),to)); d=(e1*H.x+vec3(0,1,0)*H.y)*(st%4==0?.62:1.)+(h-.5)*.03; v0=1.; g=1.3; tl=.15; life=2.4; }
    else if(ty==6){ tl=.55; life=2.7; g=2.8; }
    else if(ty==7){ d=normalize(vec3((h.x-.5)*.42,1.,(h.y-.5)*.42)); v0=.35+.75*sqrt(h.z); k=1.35; g=9.; tl=.13+.12*h.y; life=2.3; T-=h.x*.45+.12*h.y; if(T<0.) return; }
    if(T>life) return; float x=max(T-v*tl,0.); a=Q(x); b=Q(x+.012); float fin=life*(.72+.28*h.y); br=smoothstep(fin,fin*.5,T)*pow(1.-v,1.5)*(1.+4.*exp(-T*9.))*(.55+.75*h.z);
    c=c*c*.55+c*.45; c=mix(c,C.rgb*C.rgb*.55+C.rgb*.45,smoothstep(.55,.95,T+h.x*.25-(ty==1?1.4:0.))); c=mix(c,vec3(1.,.93,.82),clamp(.7*exp(-T*9.)+.30*pow(1.-v,14.)*smoothstep(1.4,.3,T),0.,1.));
    float tk=hash21(vec2(s,floor(T*24.+h.z*9.)+D.w)); if(ty==4&&T>.8){ c=vec3(1.,.86,.6); br*=step(.62,tk)*3.4; tl=.05; } if(ty==1||ty==3) br*=mix(1.,step(.45,tk)*1.9,smoothstep(1.5,2.6,T)); if(ty==7) br*=.75; w=ty==1?.055:.075; if(ty==7) w=.035; }
  vec3 t=normalize(b-a+vec3(1e-5,2e-5,0.)),S=normalize(cross(t,uCam-a)); float p=px(a),ww=max(w,p*1.25); P=a+S*aPos.x*ww; fC=c*br*uGan*mix(1.,w/ww,.35); }`,
    surf: `void surf(inout Surface s){ float e=1.-abs(vUV.x*2.-1.); s.albedo=vec3(0.); s.emissive=fC*(e*e*.8+e*.5); s.alpha=1.; }`,
  });
  const root = E.obj({ geo: strips(n * NS, 5), mat, order: 12, cull: false }), LZ = luces(E), pts = [0, 1, 2].map(() => ({ pos: [0, 50, 0], color: [0, 0, 0], radius: 190, on: 1 })), points = [], flash = [0, 0, 0], best = [];
  return {
    root, shells: L, flash, points, end: Math.max(...L.map((s) => s.t + LIFE[s.type])),
    update(t) {
      mat.u.uT = t; flash[0] = flash[1] = flash[2] = 0; points.length = best.length = 0;
      for (const s of L) { const d = t - s.t; if (d < 0 || d > 1.6) continue; const k = Math.exp(-d * 3.6) * (s.type === 7 ? .4 : 1) * (s.r / (W ? (s.type === 7 ? 18 : 9) : 28)); s.k = k; for (let j = 0; j < 3; j++) flash[j] += (s.c1[j] * .6 + .4) * k; let i = 0; while (i < best.length && best[i].k > k) i++; if (i < 3) { best.splice(i, 0, s); if (best.length > 3) best.length = 3; } }
      for (let i = 0; i < 3; i++) { const s = best[i]; if (!s || s.k < .03) { LZ.off(i); continue; } const p = pts[i], g = s.k * (W ? 260 : 2600); p.pos[0] = s.pos[0]; p.pos[1] = s.pos[1] + (s.type === 7 ? s.r * .4 : 0); p.pos[2] = s.pos[2]; for (let j = 0; j < 3; j++) p.color[j] = (s.c1[j] * .7 + .3) * g; points.push(p); LZ.set(i, p.pos, p.color, 1.6); }
    },
  };
}

// Llamaradas a pie de campo (atlas simulado + detalle fino). shots: [{pos, t, h (altura), dur}]
export function flames(E, { S, q = 1, win, shots } = {}) {
  const W = esWin(S, win); let L = shots;
  if (!L) { L = []; const jets = W ? [-13, -9.5, -6.5, 6.5, 9.5, 13].map((x) => [x, 0, -5.5 - Math.abs(x) * .12]) : [-1, 1].flatMap((s) => [28, 18, 8, -4, -16, -28].map((z) => [s * 15, 0, z]));
    const R = rng(5), T = W ? [[3.32, 0], [3.95, 2], [5.4, 1], [7.4, 0], [9.6, 1]] : [[.02, 1], [1.25, 0], [2.5, 1], [3.7, 0]];      // 0 a la vez · 1 en ola
    for (const [t, m] of T) jets.forEach((p, i) => { const o = W ? Math.abs(Math.abs(p[0]) - (m === 2 ? 13 : 6.5)) * .022 : Math.floor(i % 6) * .075; L.push({ pos: p, t: (W ? t - 3.3 : t) + (m ? o * 1.6 : 0) + R() * .02, h: (W ? 6.2 : 7.4) * (.9 + R() * .25), dur: 1.5 + R() * .3 }); }); if (W) L = L.filter((s) => q === 1 || Math.abs(s.pos[0]) !== 9.5); }
  const n = L.length, T = table(E, 2, n); L.forEach((s, i) => T.row(i, s.pos, s.t, s.h, s.dur, i * .377 % 1, 0)); T.send(); const LZ = luces(E), at = atlas(E, 'llama');
  const mat = E.mat({
    name: 'llamaradas', blend: 'alpha', unlit: true, side: 'double', cast: false, color: [0, 0, 0], uniforms: { uF: T.tex, uT: 0, uLP: LZ.P, uLC: LZ.C, ...at.u }, glsl: V('flat vec4 fD; vec2 fH;'),
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ int i=int(aPos.z+.5); vec4 A=texelFetch(uF,ivec2(0,i),0),B=texelFetch(uF,ivec2(1,i),0); float T=reloj(uT)-A.w; ${HIDE} fD=vec4(0.); fH=vec2(0.); if(T<0.||T>B.y*1.9) return;
  vec3 f=uCam-A.xyz; f.y=0.; f=normalize(f+vec3(1e-4)); vec3 r=vec3(f.z,0.,-f.x); float H=B.x*1.55; P=A.xyz+r*aPos.x*H*.5*(B.z>.5?-1.:1.)+vec3(0.,H*(aPos.y*.5+.5)-H*.045,0.); P.x+=(aPos.y*.5+.5)*(aPos.y*.5+.5)*.35*H*.2; fD=vec4(T/B.y*40.,B.z*37.,T,B.x); fH=vec2(aPos.x*H*.5,(aPos.y*.5+.5)*H); }`,
    surf: `void surf(inout Surface s){ if(uListo<.5) discard; vec2 q=fH*vec2(1.5,.9); float t=fD.z; vec2 w=vec2(noise(vec3(q*1.3-vec2(0.,t*9.),fD.y+t*2.)),noise(vec3(q*1.3-vec2(0.,t*9.),fD.y+9.+t*2.)))-.5; w+=.5*(vec2(noise(vec3(q*3.4-vec2(0.,t*17.),fD.y+t*4.)),noise(vec3(q*3.4-vec2(0.,t*17.),fD.y+4.+t*4.)))-.5);
  vec2 u=vUV+w*.05*smoothstep(1.,.72,vUV.y); vec4 a=libro(uAt,u,fD.x); float h=a.r*a.r; float d=fbm(vec3(q*2.6-vec2(0.,t*13.),fD.y+t*3.)); d=smoothstep(.22,.72,d); h*=.18+1.15*d; float cr=smoothstep(.02,.7,h);
  vec3 fuego=(vec3(1.,.20,.018)*h*2.6+vec3(1.,.42,.08)*max(h-.25,0.)*4.5+vec3(1.,.72,.34)*pow(max(h-.62,0.),1.4)*12.)*1.05; float al=clamp(a.a*(1.-.75*cr),0.,1.)*.55; vec3 hu=(a.g*vec3(.20,.20,.22)+a.b*vec3(.15,.155,.18))*.55+vec3(1.,.35,.08)*(a.g+a.b)*.25*smoothstep(48.,20.,fD.x);
  float so=soft(.12)*smoothstep(0.,.05,vUV.x)*smoothstep(1.,.95,vUV.x)*smoothstep(0.,.06,vUV.y); s.albedo=vec3(0.); s.alpha=max(al*so,1e-3); s.emissive=(fuego*so+hu*.55*so)/s.alpha; }`,
  });
  mat.depthWrite = false; at.mat = mat; const root = E.obj({ geo: quads(n), mat, order: 11, cull: false }), listo = at.listo, pts = [0, 1, 2, 3].map(() => ({ pos: [0, 3, 0], color: [0, 0, 0], radius: 45, on: 1 })), points = [];
  return {
    root, listo, points, shots: L,
    update(t) {      // las llamas alumbran por zonas: cuatro luces que reúnen los surtidores cercanos
      mat.u.uT = t; points.length = 0; for (const p of pts) { p.pos[0] = p.pos[2] = p.w = 0; }
      for (const s of L) { const d = (t - s.t) / s.dur; if (d < 0 || d > 1) continue; const k = Math.min(1, d * 9) * Math.pow(1 - d, 1.4) * (.86 + .14 * Math.sin(t * 61 + s.pos[0])), p = pts[(s.pos[0] > 0 ? 1 : 0) + (s.pos[2] > (W ? -6 : 0) ? 2 : 0)]; p.pos[0] += s.pos[0] * k; p.pos[2] += s.pos[2] * k; p.w += k; }
      let j = 3; for (const p of pts) { if (p.w < .02) continue; p.pos[0] /= p.w; p.pos[2] /= p.w; p.pos[1] = 3.2; const g = p.w * 17; p.color[0] = g; p.color[1] = g * .42; p.color[2] = g * .10; points.push(p); if (j < 6) LZ.set(j++, p.pos, p.color, .8); } for (; j < 6; j++) LZ.off(j);
    },
  };
}

// Surtidores de chispas frías alrededor del podio. jets: [[x,y,z]…]; on: [desde, hasta] segundos
export function sparks(E, { q = 1, jets, on = [0, 7.5], h = 4.2, per = 1100, color = [1, .72, .36] } = {}) {
  const J = jets || [-5.6, -4.9, 4.9, 5.6].flatMap((x) => [[x, .02, 1.7], [x * 1.02, .02, -1.7]]).concat([[-3.6, .02, -2.1], [-1.2, .02, -2.1], [1.2, .02, -2.1], [3.6, .02, -2.1]]), P = Math.round(per * q), T = table(E, 1, J.length); J.forEach((p, i) => T.row(i, p, i)); T.send();
  const mat = E.mat({
    name: 'chispas', blend: 'add', unlit: true, side: 'double', cast: false, color: [0, 0, 0], defines: { PJ: P }, uniforms: { uF: T.tex, uT: 0, uOn: on, uCol: color, uV: Math.sqrt(2 * 9.8 * h) * 1.12 }, glsl: V('vec3 fC;'),
    vert: `vec3 tiro(vec3 o,vec3 v,float t){ float k=.55; vec3 p=o+v*(1.-exp(-k*t))/k-vec3(0.,9.8*(t-(1.-exp(-k*t))/k)/k,0.); return p; }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ int id=int(aPos.z+.5),j=id/PJ; float s=float(id); vec3 o=texelFetch(uF,ivec2(0,j),0).xyz,h=hash33(vec3(s*.37,s*1.13,7.)); fC=vec3(0.); ${HIDE} float life=.55+.75*h.x,T=reloj(uT)-h.y*life; float n=floor(T/life),a=T-n*life,t0=T-a+h.y*life; if(t0<uOn.x||t0>uOn.y) return;
  vec3 g=hash33(vec3(s*.71,n,3.)); float an=g.x*6.2831853,sp=.17*sqrt(g.y); vec3 v=vec3(cos(an)*sp,1.,sin(an)*sp)*uV*(.5+.5*g.z); float x=max(a-aPos.y*.016,0.); vec3 p=tiro(o,v,x),q=tiro(o,v,x+.004); if(p.y<o.y+.01){ p.y=o.y+.02+abs(p.y-o.y)*.12; q.y=p.y; }
  vec3 t=normalize(q-p+vec3(1e-5,1e-5,0.)),S=normalize(cross(t,uCam-p)); float w=max(.004,px(p)*.62); P=p+S*aPos.x*w; float u=a/life; fC=mix(vec3(1.,.74,.38),uCol*vec3(1.,.55,.30),smoothstep(.0,.8,u))*(1.-u)*(1.-aPos.y*.8)*3.*smoothstep(0.,.10,a+.02)*(.2+1.6*g.x*g.x)*mix(1.,.004/w,.55); }`,
    surf: `void surf(inout Surface s){ float e=1.-abs(vUV.x*2.-1.); s.albedo=vec3(0.); s.emissive=fC*(.3+e); s.alpha=1.; }`,
  });
  const p0 = { pos: [0, 1.6, -2], color: [0, 0, 0], radius: 16, on: 1 }, points = [p0];
  return { root: E.obj({ geo: strips(J.length * P, 2), mat, order: 13, cull: false }), points, update(t) { mat.u.uT = t; const k = t > on[0] && t < on[1] + .6 ? 5 + Math.sin(t * 47) * .6 : 0; p0.on = k ? 1 : 0; p0.color[0] = k; p0.color[1] = k * .7; p0.color[2] = k * .38; } };
}
