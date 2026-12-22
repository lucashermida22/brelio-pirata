// La corona de la película (la comparten atrezo.js y oro.js) y el material de oro viejo.
import { smooth } from '../engine/math.js';

// Un octavo del paquete → corona entera, algo ovalada y con las abolladuras de ocho siglos
export function geoCorona(d) {
  const n = d.position.length / 3, m = d.index.length, P = new Float32Array(n * 24), N = new Float32Array(n * 24), C = new Uint8Array(n * 32), I = new Uint32Array(m * 8), r = [0, 0, 0], q = [0, 0, 0];
  const G = [[.55, .020, .0052, .022], [2.45, .034, -.0040, .018], [3.9, .012, .0045, .026], [5.35, .052, .0050, .024], [1.55, .100, .0085, .034], [4.6, .108, -.0095, .034], [2.95, .095, .0060, .030]];     // ángulo, altura, hondura y radio de cada golpe
  const dobla = (x, y, z, o) => { let w = 0; const R = Math.hypot(x, z) || 1; for (const g of G) { const a = x - Math.sin(g[0]) * .103, b = y - g[1], c = z - Math.cos(g[0]) * .103; w += g[2] * Math.exp(-(a * a + b * b + c * c) / (g[3] * g[3])); } const k = -w / R; o[0] = x * (1 + k + .016) + .012 * y * z; o[1] = y + .0016 * Math.sin(Math.atan2(x, z) * 2 + 1) * smooth(0, .05, y); o[2] = z * (1 + k - .016); return o; };
  for (let s = 0; s < 8; s++) {
    const a = s * Math.PI / 4, c = Math.cos(a), e = Math.sin(a);
    for (let i = 0; i < n; i++) {
      const o = (s * n + i) * 3, x = d.position[i * 3], y = d.position[i * 3 + 1], z = d.position[i * 3 + 2], X = x * c + z * e, Z = -x * e + z * c, nx = d.normal[i * 3], ny = d.normal[i * 3 + 1], nz = d.normal[i * 3 + 2], A = nx * c + nz * e, B = -nx * e + nz * c, h = 1e-4;
      dobla(X, y, Z, r); P[o] = r[0]; P[o + 1] = r[1]; P[o + 2] = r[2];
      let f = 0, g = 0, l = 0; for (let k = 0; k < 3; k++) { dobla(X + (k === 0 ? h : 0), y + (k === 1 ? h : 0), Z + (k === 2 ? h : 0), q); const v = ((q[0] - r[0]) * A + (q[1] - r[1]) * ny + (q[2] - r[2]) * B) / h; if (k === 0) f = v; else if (k === 1) g = v; else l = v; }
      // ∇(D·n) sin la parte identidad: n' = 2n − JᵀN (primer orden)
      const U = 2 * A - f, V = 2 * ny - g, W = 2 * B - l, L = Math.hypot(U, V, W) || 1; N[o] = U / L; N[o + 1] = V / L; N[o + 2] = W / L; C.set(d.color.subarray(i * 4, i * 4 + 4), (s * n + i) * 4);
    }
    for (let i = 0; i < m; i++) I[s * m + i] = d.index[i] + s * n;
  }
  return { position: P, normal: N, color: C, index: I };
}

export const BASE = `
#ifdef FRAG
vec3 bulto(vec3 n,vec3 p,float h,float k){ vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k); }
// oro viejo: pulido a mano, huellas, arañazos y suciedad en los rincones. q = posición en metros de joya
void oroViejo(inout Surface s,vec3 q,float ao,float pul){ float f=fbm(q*46.),g=fbm(q*vec3(230.,170.,210.)),r=noise(q*vec3(900.,120.,700.))*noise(q.zxy*vec3(150.,1100.,900.)); float suc=smoothstep(.62,.22,ao+.18*(f-.5));
  s.metal=1.; s.albedo=mix(vec3(1.,.66,.25),vec3(1.,.73,.33),f)*(.94+.12*g); s.albedo=mix(s.albedo,vec3(.20,.085,.028),suc*.85); s.rough=mix(.15,.30,smoothstep(.35,.75,f))+.10*r+.05*g; s.rough=mix(s.rough,.62,suc)*mix(1.,.62,pul); s.ao=ao; s.clear=0.; }
void piedraFina(inout Surface s,vec3 c,float ao,vec3 cam,vec3 wp){ float nv=max(dot(s.normal,normalize(cam-wp)),0.); s.metal=0.; s.albedo=c*(.55+.45*nv); s.rough=.09; s.clear=1.; s.ao=mix(.6,1.,ao); s.emissive=c*(.10+.55*pow(1.-nv,2.))*.35; }
void perla(inout Surface s,vec3 q,float ao,vec3 cam,vec3 wp){ float nv=max(dot(s.normal,normalize(cam-wp)),0.); s.metal=0.; s.albedo=vec3(.80,.745,.67)*(.93+.10*noise(q*300.)); s.albedo=mix(s.albedo,vec3(.80,.62,.66),pow(1.-nv,2.)*.55); s.rough=.26; s.clear=.75; s.sss=.6; s.ao=mix(.5,1.,ao); }
#endif
`;
// versión ligera para verla diminuta: agrupa los vértices en una rejilla
export function aligera(g, c = .005) {
  const n = g.position.length / 3, K = new Map(), R = new Uint32Array(n), P = [], N = [], C = [], I = []; for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(g.position[i * 3 + j] / c)).join() + (g.color[i * 4] >> 5); let v = K.get(k); if (v === undefined) { v = P.length / 3; K.set(k, v); P.push(...g.position.subarray(i * 3, i * 3 + 3)); N.push(...g.normal.subarray(i * 3, i * 3 + 3)); C.push(...g.color.subarray(i * 4, i * 4 + 4)); } R[i] = v; }
  for (let i = 0; i < g.index.length; i += 3) { const a = R[g.index[i]], b = R[g.index[i + 1]], d = R[g.index[i + 2]]; if (a !== b && b !== d && a !== d) I.push(a, b, d); } return { position: new Float32Array(P), normal: new Float32Array(N), color: new Uint8Array(C), index: new Uint32Array(I) };
}
export const REFLECTOR = `
#ifdef FRAG
// panel dorado que el equipo de luces pondría delante: solo existe en los reflejos (uEje = hacia dónde miran las letras, en el mundo)
vec3 reflector(vec3 n,float r,vec3 c){ vec3 R=reflect(normalize(vWP-uCam),n),z=uEje,x=normalize(cross(vec3(0.,1.,0.),z)); vec2 a=vec2(atan(dot(R,x),dot(R,z)),asin(clamp(R.y,-1.,1.))); float b=.10+r*.9; float w=.55+.45*noise(vec3(a*2.3,1.)); float p1=smoothstep(.95+b,.95-b,abs(a.x+.10))*smoothstep(-.42-b,-.42+b,a.y)*smoothstep(1.05+b,.75-b,a.y),p2=smoothstep(.16+b*.5,.16-b*.5,abs(a.x-1.45))*smoothstep(1.2,.2,abs(a.y-.2)); return c*c*(p1*mix(.12,1.25,smoothstep(-.25,.75,a.y+.25*a.x+.3*(noise(vec3(a*1.7,4.))-.5)))*w+p2*1.6)*max(dot(R,z)*.5+.6,0.); }
#endif
`;
// esc: tamaño de la corona respecto al original (.1 m de radio); solo afecta a la fuerza del grano
export const matCorona = (E, { pulido = 0, relleno = [0, 0, 0], eje = [0, 0, 1] } = {}) => E.mat({ name: 'atrezo-corona', roughness: .2, metalness: 1, uniforms: { uPul: pulido, uBrillo: [0, 0, 0, 0], uRelleno: relleno, uEje: eje }, glsl: BASE + REFLECTOR, surf: `void surf(inout Surface s){ vec3 q=vOP; float ao=vCol.a,k=floor(vCol.r*4.+.5); vec3 n=s.normal; float px=length(fwidth(q));
  if(k<.5){ float a=atan(q.x,q.z),R=length(q.xz); float banda=smoothstep(.0135,.0148,q.y)*smoothstep(.0322,.0309,q.y)*smoothstep(.0997,.1001,R)*step(R,.1012); vec2 g=vec2(a*.1,q.y)/.00155; g.x+=mod(floor(g.y),2.)*.5; float pto=smoothstep(.38,.12,length(fract(g)-.5))*banda*clamp(1.6-px*1100.,0.,1.);
    float mart=noise(q*170.)*.00055+noise(q*70.)*.0016; oroViejo(s,q,ao*(1.-.35*pto),uPul); vec3 a1=dFdx(vWP); float esc=length(a1)/max(length(dFdx(q)),1e-7); s.normal=bulto(n,vWP,(mart*mix(1.,.34,uPul)-pto*.00022)*esc,1.); s.rough=mix(s.rough,.45,pto*.6); if(uRelleno.r>0.) s.emissive+=reflector(s.normal,s.rough,s.albedo)*uRelleno*s.ao*1.5; }
  else if(k<1.5) piedraFina(s,vec3(.42,.004,.018),ao,uCam,vWP); else if(k<2.5) perla(s,q,ao,uCam,vWP); else piedraFina(s,vec3(.010,.045,.34),ao,uCam,vWP);
  float d=dot(vWP-uBrillo.xyz,vWP-uBrillo.xyz); s.emissive+=vec3(1.,.8,.45)*uBrillo.w*exp(-d*60.); }` });
