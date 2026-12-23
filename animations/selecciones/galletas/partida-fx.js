// Los efectos de la partida, pintados: formas con borde duro, un golpe de luz corto y fuera. Todo nace de una lista hecha al construir la escena, así que cada fotograma solo depende del reloj.
//   const X = creaFx(E)   X.pon({ t, d, p, v, r, c, k })…   X.cierra() → objetos   X.paso(u, cam)
// k: 0 chispa · 1 estrella de impacto · 2 brasa · 3 anillo en el suelo · 4 proyectil recto · 5 proyectil en arco · 6 tajo · 7 mancha de fuego en el suelo · 8 polvo · 9 migaja · 10 confeti · 11 columna de luz
import { rng } from '../engine/math.js';
import { CORTE, LIN } from './partida-laminas.js';
const OPACA = new Set([8, 9, 10]);
const FX_V = `flat out vec4 vK; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=floor(aCol.a*255.+.5),v=uU-aUV2.x,q=v/aUV2.y,e=floor(aUV.x),az=fract(aUV.x),R=aUV.y; vec2 c=vec2(e==1.||e==2.?1.:-1.,e>1.?1.:-1.); uv=c; vK=vec4(k,q,az,v);
  if(v<0.||q>=1.){ P=vec3(0.,-900.,0.); return; } vec3 o=aPos,D=aNrm,s; vec3 X=uX,Y=uY; float so=1.-pow(1.-q,3.);
  if(k==0.||k==2.||k==9.||k==10.){ float fr=k==10.?1.6:k==9.?.7:2.6,g=k==0.?6.:k==9.?15.:k==10.?2.2:-1.2; o+=D*(1.-exp(-v*fr))/fr; o.y-=g*v*v*.5; if(k==9.||k==10.) o.y=max(o.y,.07+az*.05); }
  if(k==0.){ vec3 w=D*exp(-v*2.6)-vec3(0.,6.*v,0.); vec2 h=vec2(dot(w,uX),dot(w,uY)); float l=length(h); h=l>1e-4?h/l:vec2(0.,1.); s=(X*h.x+Y*h.y)*c.y*R*(1.+l*.22)*(1.-q*.6)+(X*h.y-Y*h.x)*c.x*R*.30*(1.-q); }
  else if(k==1.){ float z=R*(.35+.65*so),a=az*6.283; s=(X*(c.x*cos(a)-c.y*sin(a))+Y*(c.x*sin(a)+c.y*cos(a)))*z; }
  else if(k==2.) s=(X*c.x+Y*c.y)*R*(1.-q);
  else if(k==3.||k==7.) s=vec3(c.x,0.,-c.y)*R*(k==3.?so:min(1.,v*7.));
  else if(k==4.||k==5.){ o+=D*q; float al=k==5.?length(D)*.30:0.; o.y+=al*4.*q*(1.-q); vec3 w=D/aUV2.y; w.y+=al*4.*(1.-2.*q)/aUV2.y; vec2 h=vec2(dot(w,uX),dot(w,uY)); h/=max(length(h),1e-4); s=(X*h.x+Y*h.y)*(c.y*2.1-1.3)*R*min(1.,v*9.)+(X*h.y-Y*h.x)*c.x*R; }
  else if(k==6.){ float a=az*6.283; s=(X*(c.x*cos(a)-c.y*sin(a))+Y*(c.x*sin(a)+c.y*cos(a)))*R*(.8+.3*so); }
  else if(k==8.){ o+=D*(1.-exp(-v*3.)); s=(X*c.x+Y*c.y)*R*(.45+.8*so); }
  else if(k==9.||k==10.){ float a=az*40.+v*(k==9.?9.:6.)*(az>.5?1.:-1.)*(o.y>.13?1.:0.),b=k==10.?cos(v*8.+az*30.):1.; s=((X*cos(a)+Y*sin(a))*c.x*b+(Y*cos(a)-X*sin(a))*c.y*(k==10.?.55:1.))*R*(1.-smoothstep(.8,1.,q)); }
  else { s=X*c.x*R*(1.-q*.7)+vec3(0.,(c.y*.5+.5)*(6.+7.*so),0.); }
  P=o+s; N=vec3(0.,1.,0.); }`;
const FX = `flat in vec4 vK; void surf(inout Surface s){ float k=vK.x,q=vK.y,z=vK.z,v=vK.w; vec2 p=vUV; float r=length(p),a=0.; vec3 c=pow(vCol.rgb,vec3(2.2)),f=c*1.5; vec3 bl=mix(c,vec3(1.),.45)*1.9;
  if(k==0.){ a=smoothstep(1.,.55,abs(p.x)+p.y*p.y*.9); f=mix(f,bl,smoothstep(.6,.1,abs(p.x))); }
  else if(k==1.){ vec2 g=abs(p); float e=pow(g.x,.42)+pow(g.y,.42),n=max(1.-e*.82,0.); vec2 h=abs(vec2(p.x+p.y,p.x-p.y))*.9; float e2=max(1.-(pow(h.x,.42)+pow(h.y,.42))*.95,0.); a=smoothstep(0.,.05,max(n,e2))*(1.-smoothstep(.55,1.,q)); f=mix(f,bl*1.2,smoothstep(.04,.30,max(n,e2))); a=max(a,.35*exp(-r*r*6.)*(1.-q)); }
  else if(k==2.){ a=smoothstep(1.,.5,r); f=mix(f,bl,smoothstep(.55,.2,r)); }
  else if(k==3.){ float n=noise(vec2(atan(p.x,p.y)*5.,z*30.))*.6+noise(vec2(atan(p.x,p.y)*13.,z*60.+q*3.))*.4,g=.20*(1.-q)*(.5+n); a=smoothstep(1.,.985,r)*smoothstep(1.-g-.03,1.-g,r)*(1.-q*q)+smoothstep(1.,.4,1.-r+.0)*.22*step(r,1.)*(1.-q)*r; f=mix(f,bl,smoothstep(.93,.99,r)*(1.-q)); }
  else if(k==4.||k==5.){ vec2 g=vec2(p.x,(p.y-.62)*(p.y>.62?2.63:.62)); float n=noise(vec2(p.x*3.,p.y*4.-v*14.)+z*40.); float e=length(g)+(p.y<.62?(n-.4)*.55*(.62-p.y):0.); a=smoothstep(1.,.86,e)*(p.y>.0?1.:.75); f=mix(f,bl*1.3,smoothstep(.62,.40,e)); }
  else if(k==6.){ float g=length(p-vec2(0.,-.16)),e=smoothstep(.98,.95,r)*smoothstep(.76,.80,g+.10*noise(p*9.+z*9.)); float t=atan(p.x,p.y)/3.1416,w=q*2.6-1.; e*=smoothstep(w-1.1,w-.2,t)*(1.-smoothstep(w+.0,w+.06,t))*step(abs(t),.72); a=e*(1.-smoothstep(.6,1.,q)); f=mix(f,bl,smoothstep(.86,.95,r)); }
  else if(k==7.){ float n=fbm(p*3.+z*20.+vec2(0.,v*.7)),e=r+(n-.5)*.8; float y=(1.-smoothstep(.6,1.,q)); a=smoothstep(.85,.80,e)*y; f=mix(c*.8,bl,smoothstep(.45,.30,e)*(.4+.6*n)); f=mix(f*.55,f*1.2,step(.52,noise(p*6.-vec2(0.,v*3.)+z*9.))); }
  else if(k==11.){ float y=p.y*.5+.5,b=abs(p.x),n=noise(vec2(p.x*5.+z*30.,y*2.-v*5.)); a=smoothstep(1.,.7,b+n*.35)*pow(1.-y,1.2)*(1.-q)*min(1.,v*12.)*.8; f=mix(f,bl,smoothstep(.45,.2,b)); }
  s.albedo=vec3(0.); s.emissive=f*uFac; s.alpha=a; if(a<.004) discard; }`;
const FXO = `flat in vec4 vK; void surf(inout Surface s){ float k=vK.x,q=vK.y,z=vK.z,v=vK.w; vec2 p=vUV; float r=length(p),a=1.; vec3 c=pow(vCol.rgb,vec3(2.2));
  if(k==8.){ float n=noise(p*2.2+z*30.)*.6+noise(p*5.+z*70.)*.4,e=r+(n-.5)*.65; a=smoothstep(.80,.72,e)*(1.-smoothstep(.45,1.,q)); c*=mix(.62,1.25,smoothstep(-.5,.5,p.y+(n-.5)*.9)); }
  else if(k==9.){ float t=atan(p.y,p.x),e=r/(.72+.18*sin(t*3.+z*40.)+.10*sin(t*5.+z*90.)); a=smoothstep(1.,.93,e); c*=mix(.55,1.35,smoothstep(-.4,.5,p.y-p.x*.5)); c=mix(c,vec3(.055,.020,.010),step(.78,noise(p*3.4+z*50.))); }
  s.albedo=vec3(0.); s.emissive=c*uFac; s.alpha=a; if(a<.01) discard; }`;
const RAYO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float s=aPos.z; vec3 a=mix(uA0,uA1,s),d=uB-a; vec3 w=normalize(cross(d,uOjo-(a+uB)*.5)); P=a+d*aPos.y+w*aPos.x*uW*(.55+.75*aPos.y); uv=vec2(aPos.x,aPos.y*length(d)); }`;
const S_RAYO = `void surf(inout Surface s){ float n=noise(vec2(vUV.x*3.,vUV.y*1.4-uU*26.))*.6+noise(vec2(vUV.x*7.,vUV.y*3.-uU*44.))*.4,e=abs(vUV.x)+(n-.5)*.55; float a=smoothstep(.86,.78,e); s.albedo=vec3(0.); s.emissive=(mix(vec3(1.7,.38,.03),vec3(2.4,1.7,.7),smoothstep(.42,.22,e))+vec3(1.4,.3,.02)*exp(-e*e*3.)*.4)*uFac; s.alpha=max(a,.25*smoothstep(1.,.2,abs(vUV.x))); }`;
// el grito: arcos que se abren desde Ana. aPos.x: lado (−1…1), y: alto, z: nº de arco
const GRITO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float v=uV-aPos.z*.085,r=max(v,0.)*17.; float a=uYaw+aPos.x*1.05; P=uO+vec3(sin(a)*r,(aPos.y-.12)*(1.0+r*.13),cos(a)*r); if(v<0.||v>.95) P=vec3(0.,-900.,0.); uv=vec2(aPos.x,aPos.y); }`;
const S_GRITO = `void surf(inout Surface s){ float n=noise(vec2(vUV.x*9.,vUV.y*3.+uV*6.)),e=abs(vUV.y-.5)*2.+pow(abs(vUV.x),4.)*.7+(n-.5)*.7,k=1.-smoothstep(.45,.95,uV); float a=smoothstep(.75,.66,e)*k; s.albedo=vec3(0.); s.emissive=mix(vec3(1.25,.50,.05),vec3(1.7,1.25,.55),smoothstep(.35,.1,e))*uFac; s.alpha=a*.42; }`;

/** Los dibujos, para quien lance efectos en directo (partida/fx.js) */
export const PINTURA = { FX_V, FX, FXO, RAYO_V, S_RAYO, GRITO_V, S_GRITO, OPACA };
export function creaFx(E) {
  const L = [], R = rng(41), uX = [1, 0, 0], uY = [0, 1, 0], uF = { uU: 0, uX, uY, uFac: 1 }, root = E.group();
  const pon = (q) => L.push({ v: [0, 0, 0], r: .2, c: [1, .8, .3], ...q });
  // ---- recetas ----
  const X = { root, R, pon, uF,
    chispas(t, p, c, n = 10, f = 5, r = .17) { for (let i = 0; i < n; i++) { const a = R() * 6.283, w = f * (.45 + .75 * R()); pon({ t, d: .28 + .30 * R(), p, v: [Math.sin(a) * w, f * (.25 + .9 * R()), Math.cos(a) * w], r: r * (.7 + .6 * R()), c, k: 0 }); } },
    impacto(t, p, c, r = .9) { pon({ t, d: .20, p, r, c, k: 1 }); X.chispas(t, p, c, 6, 4.5 * Math.sqrt(r), .13 * Math.sqrt(r) + .03); },
    anillo(t, p, c, r, d = .5) { pon({ t, d, p: [p[0], .07 + R() * .03, p[2]], r, c, k: 3 }); },
    polvo(t, p, n, r, c = [.80, .70, .52]) { for (let i = 0; i < n; i++) { const a = (i + R()) / n * 6.283; pon({ t: t + R() * .05, d: .5 + .4 * R(), p: [p[0] + Math.sin(a) * r * .35, .25 + .2 * R(), p[2] + Math.cos(a) * r * .35], v: [Math.sin(a) * r, .3 + .5 * R(), Math.cos(a) * r], r: .35 + .13 * r * (.6 + R()), c, k: 8 }); } },
    migas(t, p, n, f, r = .16) { for (let i = 0; i < n; i++) { const a = R() * 6.283, w = f * (.2 + .9 * R()); pon({ t, d: .8 + .9 * R(), p: [p[0], p[1] + (R() - .3) * .5, p[2]], v: [Math.sin(a) * w, f * (.5 + 1.1 * R()), Math.cos(a) * w], r: r * (.5 + 1.1 * R()), c: [.88, .63 + .1 * R(), .33], k: 9 }); } } };
  const mk = (Q, mat, order) => { const n = Q.length, p = new Float32Array(n * 12), N = new Float32Array(n * 12), a = new Float32Array(n * 8), b = new Float32Array(n * 8), c = new Uint8Array(n * 16), ix = new Uint32Array(n * 6); Q.forEach((q, i) => { const z = R() * .98; for (let e = 0; e < 4; e++) { const j = i * 4 + e; p.set(q.p, j * 3); N.set(q.v, j * 3); a[j * 2] = e + (q.az ?? z); a[j * 2 + 1] = q.r; b[j * 2] = q.t; b[j * 2 + 1] = q.d; for (let h = 0; h < 3; h++) c[j * 4 + h] = q.c[h] * 255; c[j * 4 + 3] = q.k; } ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }); const o = E.obj({ geo: E.geo({ position: p, normal: N, uv: a, uv2: b, color: c, index: ix }), mat, cull: false, bounds: [0, 0, 0, 1e4], order }); root.add(o); return o; };
  const mat = (o) => E.mat({ ...o, glsl: CORTE.glsl, surf: CORTE.abre(o.surf), uniforms: (o.uniforms.uLin = LIN, o.uniforms) }), ve = { unlit: true, side: 'double', cast: false }, rayoU = { uA0: [0, 0, 0], uA1: [0, 0, 0], uB: [0, 0, 1], uW: .3, uOjo: [0, 10, 10], uU: 0, uFac: 1 }, gritoU = { uO: [0, 0, 0], uYaw: Math.PI, uV: 9, uFac: 1 };
  X.cierra = () => {
    X.luces = mk(L.filter((q) => !OPACA.has(q.k)), mat({ name: 'partida-fx', ...ve, blend: 'add', uniforms: uF, vert: FX_V, surf: FX }), 9); X.cosas = mk(L.filter((q) => OPACA.has(q.k)), mat({ name: 'partida-fx2', ...ve, blend: 'alpha', uniforms: uF, vert: FX_V, surf: FXO }), 8);
    const rp = [], ri = []; for (const s of [0, 1]) for (let i = 0; i <= 1; i++) rp.push(-1, i, s, 1, i, s); for (const s of [0, 4]) ri.push(s, s + 1, s + 3, s, s + 3, s + 2); X.rayo = E.obj({ geo: E.geo({ position: new Float32Array(rp), normal: new Float32Array(rp.length), uv: new Float32Array(16), index: new Uint16Array(ri) }), mat: mat({ name: 'partida-rayo', ...ve, blend: 'add', uniforms: rayoU, vert: RAYO_V, surf: S_RAYO }), cull: false, bounds: [0, 0, 0, 1e4], order: 10 });
    const gp = [], gi = [], n = 28; for (let j = 0; j < 4; j++) for (let i = 0; i <= n; i++) { const o = gp.length / 3; gp.push(i / n * 2 - 1, 0, j, i / n * 2 - 1, 1, j); if (i < n) gi.push(o, o + 1, o + 3, o, o + 3, o + 2); } X.grito = E.obj({ geo: E.geo({ position: new Float32Array(gp), normal: new Float32Array(gp.length), uv: new Float32Array(gp.length / 3 * 2), index: new Uint16Array(gi) }), mat: mat({ name: 'partida-grito', ...ve, blend: 'add', uniforms: gritoU, vert: GRITO_V, surf: S_GRITO }), cull: false, bounds: [0, 0, 0, 1e4], order: 11 });
    root.add(X.rayo, X.grito); X.rayo.visible = X.grito.visible = false; X.n = L.length; return root;
  };
  X.paso = (u, cam, fac) => { const x = cam.pos[0] - cam.target[0], y = cam.pos[1] - cam.target[1], z = cam.pos[2] - cam.target[2], l = Math.hypot(x, y, z), h = Math.hypot(x, z) || 1e-4; uX[0] = z / h; uX[2] = -x / h; uY[0] = -x * y / (l * h); uY[1] = h / l; uY[2] = -z * y / (l * h); for (const o of [X.luces, X.cosas]) { o.mat.u.uU = u; o.mat.u.uFac = fac; } X.rayo.mat.u.uU = u; X.rayo.mat.u.uOjo = cam.pos; X.rayo.mat.u.uFac = X.grito.mat.u.uFac = fac; };
  return X;
}
