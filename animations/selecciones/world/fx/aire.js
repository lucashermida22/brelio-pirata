// Lo que flota en el aire: confeti metálico, llovizna a contraluz, destellos de los focos y cabezas móviles.
import { hex, rng, smooth, lerp } from '../../engine/math.js';
import { buildBeams } from '../beams.js';
import { quads, strips, table, V, esWin, HIDE } from './base.js';

// Confeti: papel metalizado que sale de los cañones y llueve de la cubierta. La trayectoria entera (tiro, freno del aire, aleteo y aterrizaje) sale de una fórmula.
export function confetti(E, { S, q = 1, led, count = 60000, center = [0, 0, 0], stage = [4.5, 1.5, .62], cannons, wind = [.35, 0, .12] } = {}) {
  const n = Math.round(count * q), col = led || S?.led || [hex('#c8102e'), hex('#ffc400')], C = new Float32Array(16); [[1, .66, .22], col[0], col[1] || col[0], col[2] || [.9, .9, .92]].forEach((c, i) => C.set(c, i * 4));
  const K = cannons || [[-6.4, 1.2, 1.9], [6.4, 1.2, 1.9], [-7.4, 1.2, -2.6], [7.4, 1.2, -2.6], [-3.4, 1.2, -3.6], [3.4, 1.2, -3.6], [-11, 1.2, 4.5], [11, 1.2, 4.5]], P = new Float32Array(32); K.slice(0, 8).forEach((p, i) => P.set(p, i * 4));
  const mat = E.mat({
    name: 'confeti', side: 'double', cast: false, roughness: .25, metalness: 1, uniforms: { uT: 0, uC: C, uK: P, uCen: center, uSt: stage, uWd: wind }, glsl: V('flat vec4 fC; flat float fS;'),
    vert: `vec3 vuelo(vec3 o,vec3 v,vec3 w,float k,float t){ return o+w*t+(v-w)*(1.-exp(-k*t))/k; }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float id=aPos.z; vec3 h=hash33(vec3(id*.137,id*.071,1.7)),g=hash33(vec3(id*.053,3.1,id*.191)),f=hash33(vec3(9.3,id*.087,id*.029)); float T=reloj(uT); ${HIDE} fC=vec4(0.); fS=0.;
  vec3 o,v,w=vec3(uWd.x,-(.95+.85*g.x),uWd.z); float k=2.1+g.y,t0; int c=int(h.x*8.);
  if(id<uN*.42){ o=uK[c].xyz; vec3 a=normalize(vec3(-o.x*.045,1.,-o.z*.05+.02)); t0=(c>5?.45:c>3?.22:0.)+h.y*h.y*.38+(h.z>.62?2.7:0.); v=a*(17.+17.*f.x)+(vec3(f.y,f.z,g.z)-.5)*vec3(9.,5.,9.); }
  else { float a=h.x*6.2831853,r=sqrt(h.y)*24.; o=uCen+vec3(cos(a)*r,13.+15.*h.z,sin(a)*r*.8); t0=-2.+f.x*16.-h.z*1.5; if(t0<.3) { t0=.3+f.y*.6; o.y-=3.*f.z; } v=vec3((f.y-.5)*3.,-.5,(f.z-.5)*3.); }
  float t=T-t0; if(t<0.) return; o.xz+=0.;
  float suelo=.012+.012*g.z,tl=(o.y-suelo+(v.y-w.y)/k)/(-w.y); vec3 e=vuelo(o,v,w,k,tl); vec2 st=abs(e.xz-uCen.xz); if(st.x<uSt.x&&st.y<uSt.y){ suelo+=uSt.z; tl=(o.y-suelo+(v.y-w.y)/k)/(-w.y); }
  float x=min(t,tl),q=clamp((tl-t)*2.5,0.,1.),fl=2.2+2.6*f.y,sway=.12+.30*f.z; vec3 p=vuelo(o,v,w,k,x); float ph=h.z*6.28; float ak=smoothstep(.25,1.4,x); p+=vec3(sin(x*fl+ph),.18*sin(x*fl*2.+ph),cos(x*fl*.83+ph))*sway*ak*(.25+.75*q); p.y=max(p.y,suelo);
  float a1=x*(5.+13.*f.x)*(f.y>.5?1.:-1.)+ph,a2=x*(1.+3.*g.y)+ph*2.,a3=h.y*6.28+x*.8*(g.z-.5); a1=mix(1.5708+(h.x-.5)*.55,a1,step(t,tl)); a2=t<tl?a2:(h.y-.5)*.4;      // en el suelo queda plano, con las esquinas algo levantadas
  vec2 sz=(g.z>.22?vec2(.0085,.0265):vec2(.0155,.0165))*(.85+.4*f.z); vec3 l=vec3(aPos.x*sz.x,aPos.y*sz.y,0.),m=vec3(0.,0.,1.); l.z+=(abs(aPos.y)-.5)*sz.y*.25; m=normalize(vec3(0.,-aPos.y*.35,1.)); float c1=cos(a1),s1=sin(a1),c2=cos(a2),s2=sin(a2),c3=cos(a3),s3=sin(a3);
  mat3 M=mat3(c3,0.,-s3,0.,1.,0.,s3,0.,c3)*mat3(c2,s2,0.,-s2,c2,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,c1,s1,0.,-s1,c1); float gr=max(1.,px(p)*.9/sz.x);
  vec3 eje=uCen+vec3(0.,2.,0.)-uCam,pc=p-uCam; float de=length(eje),dp=length(pc),la=length(cross(eje/de,pc))*de/max(dp,.1); if(fract(id*.618034)>.12) gr*=max(smoothstep(2.6,5.2,la),smoothstep(de-2.,de,dp));      // claro delante de los campeones: el confeti no tapa las caras
  P=p+M*l*gr; N=M*m; int ci=g.x<.36?0:g.x<.64?1:g.x<.88?2:3; fC=vec4(uC[ci].rgb,ci==0||f.x>.5?1.:0.); fS=f.z; }`.replaceAll('uN*', n.toFixed(1) + '*'),
    surf: `void surf(inout Surface s){ s.albedo=fC.rgb*(.85+.3*fS); s.metal=fC.a; s.rough=mix(.5,.20+.12*fS,fC.a); vec3 V=normalize(uCam-vWP),R=reflect(-V,s.normal); float az=atan(R.x,R.z); float foco=smoothstep(.12,.0,abs(R.y-.55))*smoothstep(.2,.42,abs(fract(az*1.9099)-.5)); s.emissive=s.albedo*(foco*(fC.a>.5?7.:.6)+.05); }`,
  });
  return { root: E.obj({ geo: quads(n), mat, order: 3, cull: false }), mat, update(t) { mat.u.uT = t; } };
}

// Llovizna: solo se ve delante de los focos. Las gotas viven en una caja que sigue a la cámara y se repite.
export function mist(E, { S, q = 1, lamps = [], count = 9000, gain = 1, box = [26, 16, 26], wind = [1.5, 0, .6] } = {}) {
  const n = Math.round(count * q), P = new Float32Array(48), N = Math.min(12, lamps.length), pick = lamps.length > 12 ? Array.from({ length: 12 }, (_, i) => lamps[Math.floor(i * lamps.length / 12)]) : lamps; pick.forEach((l, i) => P.set([...l.pos, l.key ? 1 : .5], i * 4));
  const mat = E.mat({
    name: 'llovizna', blend: 'add', unlit: true, side: 'double', cast: false, color: [0, 0, 0], defines: { NF: Math.max(1, N) }, uniforms: { uT: 0, uLa: P, uBx: box, uWd: wind, uG: gain }, glsl: V('float fC;'),
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float id=aPos.z,T=reloj(uT); vec3 h=hash33(vec3(id*.131,id*.077,2.3)),v=vec3(uWd.x,-(3.4+2.2*h.x),uWd.z); vec3 o=h*uBx*2.+v*T+vec3(sin(T*1.3+id),0.,cos(T*1.1+id*1.7))*.12; o=uCam+mod(o-uCam+uBx,uBx*2.)-uBx; vec3 d=o-uCam; float r=length(d); d/=r; float g=.012;
  for(int i=0;i<NF;i++){ vec3 L=uLa[i].xyz-uCam; float D=length(L); float c=max(dot(d,L/D),0.); g+=uLa[i].w*(1.6*pow(c,220.)+.22*pow(c,18.)); } vec3 S=normalize(cross(v,d)); float w=max(.0016,px(o)*.55); P=o+S*aPos.x*w-normalize(v)*aPos.y*.075; if(P.y<.02) g=0.; fC=g*uG*.55*(.4+.9*h.y)*smoothstep(.5,2.,r)*smoothstep(uBx.x,uBx.x*.5,r)*min(1.,.0022/w+.25); }`,
    surf: `void surf(inout Surface s){ float e=1.-abs(vUV.x*2.-1.),f=vUV.y*(1.-vUV.y)*4.; s.albedo=vec3(0.); s.emissive=vec3(.86,.93,1.)*fC*e*f; s.alpha=1.; }`,
  });
  return { root: E.obj({ geo: strips(n, 1), mat, order: 14, cull: false }), mat, update(t) { mat.u.uT = t; } };
}

// Destellos: resplandor, puntas y raya horizontal de cada foco. Se apagan si algo lo tapa (mira la profundidad en 9 puntos).
export function flares(E, { S, q = 1, lamps = [], gain = 1, color = [1, .97, .9] } = {}) {
  const n = Math.max(1, lamps.length), T = table(E, 2, n); lamps.forEach((l, i) => { const t = l.target || [0, 0, 0], d = [t[0] - l.pos[0], t[1] - l.pos[1], t[2] - l.pos[2]], m = Math.hypot(...d) || 1; T.row(i, l.pos, l.key ? 1 : .55, d.map((v) => v / m), l.size || 1); }); T.send();
  const mat = E.mat({
    name: 'destellos', blend: 'add', unlit: true, side: 'double', cast: false, depthTest: false, color: [0, 0, 0], uniforms: { uF: T.tex, uG: gain, uCol: color, uAsp: 1.78 }, glsl: V('flat vec2 fC;').replace('uniform vec4 uRes;', 'uniform vec4 uRes; uniform sampler2D uLinZ;'),
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ int i=int(aPos.z+.5); vec4 A=texelFetch(uF,ivec2(0,i),0),B=texelFetch(uF,ivec2(1,i),0); ${HIDE} fC=vec2(0.); vec4 c=uVP*vec4(A.xyz,1.); if(c.w<.5) return; vec2 s=c.xy/c.w; if(max(abs(s.x),abs(s.y))>1.15) return;
  float o=0.; for(int k=0;k<9;k++){ vec2 u=s*.5+.5+vec2(float(k%3)-1.,float(k/3)-1.)*uRes.zw*4.; o+=step(c.w-3.,textureLod(uLinZ,u,0.).r); } o/=9.; vec3 V=uCam-A.xyz; float d=length(V); V/=d; float f=pow(max(dot(V,B.xyz),0.),2.2)*.9+.1; float g=o*A.w*f*smoothstep(1.15,.9,max(abs(s.x),abs(s.y))); if(g<.004) return;
  vec3 X=normalize(vec3(uVP[0][0],uVP[1][0],uVP[2][0])),Y=normalize(vec3(uVP[0][1],uVP[1][1],uVP[2][1])); float R=px(A.xyz)/uRes.w*.17; P=A.xyz+(X*aPos.x*2.2+Y*aPos.y)*R; fC=vec2(g*uG,fract(A.x*.37+A.z*.11)); }`,
    surf: `void surf(inout Surface s){ vec2 p=(vUV*2.-1.)*vec2(2.2,1.); float r=length(p),a=atan(p.y,p.x)+fC.y; float b=smoothstep(1.,.0,r); float g=.010/(r*r+.004)*b*b*.5; float pu=pow(abs(cos(a*3.)),60.)*.05/(r+.05)*b*b; float ra=exp(-abs(p.y)*70.)*pow(max(1.-abs(p.x)/2.2,0.),2.5)*.16; float an=smoothstep(.06,0.,abs(r-.62))*.006*b;
  s.albedo=vec3(0.); s.emissive=(uCol*(g+pu)+vec3(.55,.75,1.)*ra+vec3(.9,.6,.4)*an)*fC.x; s.alpha=1.; }`,
  });
  return { root: E.obj({ geo: quads(n), mat, order: 21, cull: false }), mat, set({ on }) { mat.u.uG = gain * on; }, update() { if (S?.lights !== undefined) mat.u.uG = gain * (S.lights || 0); } };
}

// Cabezas móviles: coreografía propia; con set(i, {...}) alguien de fuera toma el mando de un haz
export function beams(E, { S, q = 1, led, win, count = 28, lamps } = {}) {
  const W = esWin(S, win), n = Math.round(count * (q < 1 ? .5 : 1)), B = buildBeams(E, { count: n, steps: q < 1 ? 4 : 6, name: 'cabezas' }), col = led || S?.led || [[1, 1, 1]], own = new Set(), H = [];
  for (let i = 0; i < n; i++) { const up = i < n * .7, u = up ? i / Math.ceil(n * .7) : 0; if (up) { const a = u * Math.PI * 2 + .11; H.push({ pos: [Math.cos(a) * 66, 37, Math.sin(a) * 50], a, up }); } else { const k = i - Math.ceil(n * .7), s = k % 2 ? 1 : -1, j = Math.floor(k / 2); H.push({ pos: W ? [s * (6 + j * 2.6), .3, -4.4 - j * .5] : [s * (19 + j * 5), .3, -33], a: k, s, j, up: false }); } }
  const c = [0, 0, 0], d = [0, 0, 0], o = {}, set = B.set;
  B.set = (i, b) => { own.add(i); set.call(B, i, b); }; B.libre = (i) => own.delete(i);
  const up = B.update; B.update = (t) => {
    const T0 = W ? 5.9 : 16.667, u = t - T0, hit = Math.exp(-Math.max(0, u) * 2.2) * (u >= 0 ? 1 : 0), show = W ? lerp(.45, 1, smooth(2.6, 3.4, t)) : S?.cut === 'salida' || S?.cut === 'final' || !S?.cut ? 1 : .22;
    for (let i = 0; i < n; i++) {
      if (own.has(i)) continue; const h = H[i], k = col[(i + Math.floor(t / (10 / 3))) % Math.min(col.length, 3)], bl = i % 3 === 0 ? .85 : .25; let x, y, z;
      if (h.up) { const con = W ? smooth(2.7, 4.6, t) * (1 - smooth(6, 7.2, t)) : 0, r = 20 + 9 * Math.sin(t * .7 + h.a * 2); x = lerp(Math.cos(h.a + Math.sin(t * .55) * .9) * r, 0, con); z = lerp(Math.sin(h.a + Math.sin(t * .55) * .9) * r * .7, 0, con); y = lerp(0, 2.3, con); }
      else { const f = Math.sin(t * 1.15 + h.j * .55); x = h.pos[0] + h.s * (9 + 16 * f * f + h.j * 4); y = 40; z = h.pos[2] - 14 + 12 * Math.sin(t * .8 + h.j); }
      d[0] = x - h.pos[0]; d[1] = y - h.pos[1]; d[2] = z - h.pos[2]; for (let j = 0; j < 3; j++) c[j] = lerp(Math.min(1, k[j] * 1.1 + .04), 1, bl); o.pos = h.pos; o.dir = d; o.color = c; o.angle = h.up ? .8 : .7; o.len = h.up ? 74 : 60; o.r0 = .24; o.gain = (h.up ? 46 : 40) * show * (1 + 2.4 * hit); set.call(B, i, o); }
    up.call(B);
  };
  return B;
}
