// Construcciones scout: troncos de pino pelado y amarres de cuerda de verdad, vuelta a vuelta, calculados sobre los dos palos que atan.
//   const O = obra(7)                                  semilla
//   const p = O.palo([x,y,z], [x,y,z], r0, r1)         tronco de a hasta b (radio abajo y arriba)
//   O.ata(p, q)                                        busca dónde se cruzan y elige el amarre: cuadrado si van en cruz, de tijera si el ángulo es cerrado
//   O.anuda(p, k)                                      dos medios cotes en el palo p a la altura k (0–1)
//   O.objetos(E)                                       [madera, cuerda] listos para añadir
import { cylinder, merge, transform } from '../engine/shapes.js';
import { add, clamp, cross, dot, len, m4, mul, norm, rng, sub } from '../engine/math.js';

export const R_CUERDA = .0085;
const TAU = Math.PI * 2;

// tubo por puntos, suavizado; uv = (vuelta 0–1, metros)
export function soga(P, r = R_CUERDA, { lados = 6, sub: S = 2, tinte = 0 } = {}) {
  const Q = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < S; k++) { const t = k / S; Q.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } } Q.push(P[P.length - 1]);
  const n = Q.length, w = lados + 1, p = new Float32Array(n * w * 3), N = new Float32Array(n * w * 3), u = new Float32Array(n * w * 2), C = new Uint8Array(n * w * 4).fill(255), ix = []; let B = null, L = 0;
  for (let i = 0; i < n; i++) { const T = norm(sub(Q[Math.min(n - 1, i + 1)], Q[Math.max(0, i - 1)])); B = B ? norm(sub(B, mul(T, dot(B, T)))) : norm(cross(Math.abs(T[1]) > .9 ? [1, 0, 0] : [0, 1, 0], T)); const M = cross(T, B); if (i) L += len(sub(Q[i], Q[i - 1]));
    for (let j = 0; j <= lados; j++) { const a = j / lados * TAU, c = Math.cos(a), s = Math.sin(a), o = (i * w + j) * 3; for (let k = 0; k < 3; k++) { N[o + k] = B[k] * c + M[k] * s; p[o + k] = Q[i][k] + N[o + k] * r; } u[(i * w + j) * 2] = j / lados; u[(i * w + j) * 2 + 1] = L; C[(i * w + j) * 4] = tinte * 255; if (i && j) { const q = i * w + j; ix.push(q - w - 1, q - w, q - 1, q - w, q, q - 1); } } }
  return { position: p, normal: N, uv: u, color: C, index: new Uint32Array(ix) };
}

const RUIDO = 'vec3 bulto(vec3 n,vec3 p,float h){ vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }';
export const FRAG = (s) => `\n#ifdef FRAG\n${s}\n#endif\n`;
export const BULTO = FRAG(RUIDO);
// vCol: semilla, testa (corte de sierra), corteza que queda, oclusión
const MADERO = `void surf(inout Surface s){ float sd=vCol.r*61.,di=length(uCam-vWP); s.ao=vCol.a; if(vCol.g>.5){ vec2 q=vUV; float r=length(q),an=atan(q.y,q.x),w=r*11.+1.1*noise(q*2.3+sd); vec3 a=mix(vec3(.50,.345,.19),vec3(.33,.195,.09),smoothstep(.35,.95,fract(w))*smoothstep(12.,3.,di)); a=mix(a,vec3(.30,.16,.07),smoothstep(.35,.1,r)*.5); a*=1.-.6*smoothstep(.05,.0,abs(sin(an*2.5+sd)))*smoothstep(.15,.7,r)*step(.4,noise(vec2(an*3.,sd))); a=mix(a,vec3(.085,.052,.032),smoothstep(.93,.97,r)); s.albedo=a; s.rough=.85; return; }
  float an=vUV.x*6.2832,v=vUV.y+sd; vec3 c=vec3(cos(an),sin(an),0.); float ve=noise(vec3(c.xy*9.,v*1.3))*.6+noise(vec3(c.xy*26.,v*2.6))*.4,fi=noise(vec3(c.xy*70.,v*5.)),ma=fbm(vec3(c.xy*1.2,v*1.1)); vec3 a=mix(vec3(.31,.185,.088),vec3(.53,.365,.20),ve*.75+ma*.35); a*=vec3(.74,.62,.52)*(.80+.34*fi); a=mix(a,vec3(.42,.37,.31)*(.7+.5*ve),smoothstep(.45,.75,ma)*.35); float h=ve*.0016+fi*.0006;
  for(int k=0;k<2;k++){ float ce=.62,i=floor(v/ce+float(k)*.5),q=hash11(i*7.3+float(k)*31.+floor(sd)); float dv=v-(i+.5-float(k)*.5)*ce-(q-.5)*.2,da=abs(mod(an-q*44.+3.1416,6.2832)-3.1416)*.10; float d=length(vec2(da,dv*.62)); float nu=smoothstep(.030,.012,d); a=mix(a,mix(vec3(.13,.065,.03),vec3(.28,.14,.06),.5+.5*sin(d*900.)),nu*.85); a*=1.-.25*smoothstep(.055,.028,d)*(1.-nu); h+=nu*.004; }
  a*=mix(.45,1.,smoothstep(.0,.018,abs(fract(an*.48+.3*noise(vec2(v*.7,sd)))-.5)+.02*step(noise(vec2(v*1.1,sd+4.)),.55)));
  float co=fbm(vec3(c.xy*1.7,v*2.1)+9.),bo=smoothstep(.66,.73,co+vCol.b*.55); float pl=noise(vec3(c.xy*7.,v*8.)),gr=noise(vec3(c.xy*24.,v*24.)); vec3 b=mix(vec3(.075,.045,.030),vec3(.235,.125,.070),pl)*(.65+.6*gr); a=mix(a,b,bo); h+=bo*(.006+.005*pl+.002*gr);
  s.albedo=a; s.rough=mix(.72,.94,bo); s.normal=bulto(s.normal,vWP,h*smoothstep(26.,5.,di)); }`;
// cuerda de tres cabos; vCol.r: 0 sisal, 1 la que diga uTinte
export const SOGA_S = `void surf(inout Surface s){ float di=length(uCam-vWP),w=smoothstep(9.,2.5,di),f=vUV.x*3.+vUV.y*uPaso; float c=abs(fract(f)-.5)*2.,h=sqrt(max(1.-c*c,0.)); float fi=noise(vec2(f*22.,vUV.y*340.)),ma=noise(vec3(vWP*7.)); vec3 k=mix(mix(vec3(.60,.475,.29),vec3(.74,.62,.41),ma),uTinte,step(.5,vCol.r)); if(vCol.r>.5&&fract(f*.33333)<.3334) k=mix(k,uTinte2,.9); k*=mix(.78,mix(.34,1.08,h)*(.78+.36*fi),w); s.albedo=k; s.ao=vCol.a*mix(.85,mix(.45,1.,h),w); s.rough=.9; s.sheen=.3; s.normal=bulto(s.normal,vWP,w*(h*.0030+fi*.0005)); }`;
export const matSoga = (E, o = {}) => E.mat({ name: 'soga', uniforms: { uPaso: 26, uTinte: [.55, .02, .02], uTinte2: [.80, .78, .70], ...o.uniforms }, glsl: BULTO + (o.glsl || ''), surf: SOGA_S, ...(o.vert ? { vert: o.vert } : {}) });
export const matMadero = (E) => E.mat({ name: 'madero', glsl: BULTO, surf: MADERO });

export function obra(semilla = 1) {
  const R = rng(semilla), M = [], C = [], pto = (p, k) => p.a.map((v, i) => v + (p.b[i] - v) * k);
  function palo(a, b, r0 = .10, r1 = r0 * .84, { corteza = .1 + R() * .25, lados = 18, curva = .010 } = {}) {
    const L = len(sub(b, a)), d = norm(sub(b, a)), X = norm(cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), Y = cross(d, X), n = Math.max(2, Math.ceil(L / .22)), w = lados + 1, P = [], N = [], U = [], K = [], ix = [], sd = R(), f = R() * 6;
    for (let i = 0; i <= n; i++) { const k = i / n, r = r0 + (r1 - r0) * k, o = Math.sin(k * Math.PI) * curva * Math.min(1, L / 3), ox = Math.cos(f) * o, oy = Math.sin(f) * o; for (let j = 0; j <= lados; j++) { const t = j / lados * TAU, c = Math.cos(t), s = Math.sin(t), q = r * (1 + .030 * Math.sin(t * 2 + f + k * L * .9) + .018 * Math.sin(t * 3 - k * L * 2.3 + f)); for (let m = 0; m < 3; m++) { P.push(a[m] + d[m] * L * k + X[m] * (c * q + ox) + Y[m] * (s * q + oy)); N.push(X[m] * c + Y[m] * s); } U.push(j / lados, L * k); K.push(sd * 255, 0, corteza * 255, 255); if (i && j) { const e = i * w + j; ix.push(e - w - 1, e - w, e - 1, e - w, e, e - 1); } } }
    for (const [c, r, s] of [[a, r0, -1], [b, r1, 1]]) { const o = P.length / 3; P.push(...c); N.push(...mul(d, s)); U.push(0, 0); K.push(sd * 255, 255, 0, 255); for (let j = 0; j <= lados; j++) { const t = j / lados * TAU; for (let m = 0; m < 3; m++) { P.push(c[m] + (X[m] * Math.cos(t) + Y[m] * Math.sin(t)) * r * .99); N.push(d[m] * s); } U.push(Math.cos(t), Math.sin(t)); K.push(sd * 255, 255, 0, 255); if (j) s > 0 ? ix.push(o, o + j, o + j + 1) : ix.push(o, o + j + 1, o + j); } }
    M.push({ position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), color: new Uint8Array(K), index: new Uint32Array(ix) }); return { a, b, r0, r1, d, L };
  }
  const radio = (p, k) => p.r0 + (p.r1 - p.r0) * clamp(k);
  function ata(p, q, { vueltas = 4, r = R_CUERDA } = {}) {
    // puntos más próximos de los dos ejes
    const w = sub(p.a, q.a), b = dot(p.d, q.d), d = dot(p.d, w), e = dot(q.d, w), D = 1 - b * b || 1e-6, s = clamp((b * e - d) / D, 0, p.L), t = clamp((e - b * d) / D, 0, q.L), A = add(p.a, mul(p.d, s)), B = add(q.a, mul(q.d, t)), rA = radio(p, s / p.L), rB = radio(q, t / q.L); let n = sub(B, A); n = len(n) > 1e-3 ? norm(n) : norm(cross(p.d, q.d)); const c = add(A, mul(n, (len(sub(B, A)) + rA - rB) / 2)), dA = p.d, dB = b < 0 ? mul(q.d, -1) : q.d, sen = Math.sqrt(D), P = [], en = (X, Y, x, y, z) => c.map((v, i) => v + X[i] * x + Y[i] * y + n[i] * z), RR = r * 1.02;
    if (sen > .62) {      // cuadrado: por delante del palo q, por detrás del p, cuatro vueltas y dos de ahorque
      const X = mul(q.d, 1 / sen), Y = mul(dA, 1 / sen), arco = 6;
      { const y = -(rB + RR * (2 * vueltas + 4)); for (let i = 0; i <= 26; i++) { const g = i / 13 * TAU; P.push(en(X, Y, -Math.cos(g) * (rA + RR), y + i / 26 * RR * 4.2, -rA - Math.sin(g) * (rA + RR))); } }
      for (let i = 0; i < vueltas * 4; i++) { const u = i / 4, g = 1 + 2 * u, a = rA + RR * g, h = rB + RR * g, k = i % 4; for (let j = 0; j <= arco; j++) { const f = j / arco * Math.PI, co = Math.cos(f), si = Math.sin(f); P.push(k === 0 ? en(X, Y, -a, -co * (rB + RR), rB + si * (rB + RR)) : k === 1 ? en(X, Y, -co * (rA + RR), h, -rA - si * (rA + RR)) : k === 2 ? en(X, Y, a, co * (rB + RR), rB + si * (rB + RR)) : en(X, Y, co * (rA + RR), -h, -rA - si * (rA + RR))); } }
      const ax = rA + RR * (2 * vueltas + .4), ay = rB + RR * (2 * vueltas + .4); for (let i = 0; i <= 44; i++) { const g = Math.PI * 1.25 + i / 22 * TAU, co = Math.cos(g), si = Math.sin(g), k = Math.pow(co ** 4 + si ** 4, -.25); P.push(en(X, Y, co * k * ax, si * k * ay, (i / 44 - .5) * RR * 3.2)); }
      { const y = -(rB + RR * (2 * vueltas + 2)); for (let i = 0; i <= 30; i++) { const g = i / 13 * TAU; P.push(en(X, Y, -Math.cos(g) * (rA + RR), y - i / 26 * RR * 4.2, -rA - Math.sin(g) * (rA + RR))); } const u = P[P.length - 1]; P.push(add(u, [.02, -.05, .02]), add(u, [.035, -.12, .025])); }
    } else {      // tijera: vueltas alrededor de los dos y dos de ahorque por el medio
      const m = norm(add(dA, dB)), h = cross(n, m), N = vueltas * 2, iA = dot(dA, h) / dot(dA, m), iB = dot(dB, h) / dot(dB, m), sg = 26; let F = null;
      for (let i = 0; i <= N * sg; i++) { const g = i / sg * TAU, y = (i / (N * sg) - .5) * N * RR * 2.06, x = Math.cos(g), z = Math.sin(g), vA = iA * y * x - rA * z + rA, vB = iB * y * x + rB * z + rB; const [ox, oz, ra] = vA > vB ? [iA * y, -rA, rA] : [iB * y, rB, rB]; P.push(en(h, m, ox + x * (ra + RR), y, oz + z * (ra + RR))); }
      const ax = Math.max(rA, rB) + RR * 2.1, ay = N * RR * 1.03 + RR * 1.2; for (let i = 0; i <= 44; i++) { const g = i / 22 * TAU, co = Math.cos(g), si = Math.sin(g), k = Math.pow(co ** 4 + si ** 4, -.25); P.push(en(h, m, co * k * ax, si * k * ay, (i / 44 - .5) * RR * 3)); } const u = P[P.length - 1]; P.push(add(u, [.01, -.05, .03]), add(u, [.02, -.13, .035]));
    }
    C.push(soga(P, r, { lados: 5, sub: 1 })); return c;      // los puntos ya van cada 30° como mucho
  }
  // punto de la superficie del palo y vueltas de cierre
  function anuda(p, k, r = R_CUERDA, vueltas = 3) { const c = pto(p, k), ra = radio(p, k) + r, X = norm(cross(Math.abs(p.d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], p.d)), Y = cross(p.d, X), P = []; for (let i = 0; i <= vueltas * 16; i++) { const g = i / 16 * TAU; P.push(c.map((v, j) => v + (X[j] * Math.cos(g) + Y[j] * Math.sin(g)) * ra + p.d[j] * (i / 16 - vueltas / 2) * r * 2.05)); } C.push(soga(P, r)); return c; }
  return { palo, ata, anuda, pto, R, cuerda(P, r, o) { C.push(soga(P, r, o)); }, mete(g) { M.push(g); }, // tirante con algo de panza
    viento(a, b, panza = .05, r = .005) { C.push(soga(Array.from({ length: 13 }, (_, i) => { const k = i / 12; return a.map((v, j) => v + (b[j] - v) * k - (j === 1 ? Math.sin(k * Math.PI) * panza : 0)); }), r, { sub: 1 })); },
    piqueta(b, hacia) { const d = norm(sub(hacia, b)); palo([b[0] - d[0] * .05, b[1] - .12, b[2] - d[2] * .05].map((v, i) => v), [b[0] - d[0] * .10, b[1] + .20, b[2] - d[2] * .10], .020, .024, { lados: 8, corteza: .5 }); },
    geo: () => [merge(M), merge(C)], objetos(E, mm, mc) { return [E.obj({ geo: E.geo(merge(M)), mat: mm }), C.length && E.obj({ geo: E.geo(merge(C)), mat: mc })].filter(Boolean); } };
}
// rodaja o tocón de pie
export const tocon = (O, x, y, z, r, h) => O.palo([x, y - .05, z], [x, y + h, z], r * 1.06, r, { corteza: 1, lados: 26, curva: 0 });
export { cylinder, transform, m4 };
