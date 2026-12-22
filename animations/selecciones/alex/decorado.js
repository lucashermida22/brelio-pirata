// Decorado de Alex: villa en un acantilado tailandés al amanecer. Jacuzzi en el origen (agua a y = -.05), Alex mira a +Z (la tele); a su espalda, el mar.
import { grid, plane, card, box, lathe, cylinder, sphere, torus, sweep, tube, extrude, merge, paint, transform, at } from '../engine/shapes.js';
import { clamp, lerp, smooth, hash, rng, hex, m4, trs, norm, spline } from '../engine/math.js';

export const TELE = { c: [0, 1.7, 4.86], w: 3.2, h: 1.8 }, AGUA = -.05, FONDO = -.95, R = 2.1, SOL = norm([-.30, .046, -1]), BOLA = [0, 3.0, 1.75];
const TAU = Math.PI * 2, K = { MATE: 0, TEKA: 1, GRESITE: 2, PIEDRA: 3, TEJA: 4, ORO: 5, MADERA: 6, ROCA: 7, LUZ: 8, METAL: 9, GOMA: 10, HOJA: 11, SELVA: 12, NEGRO: 13, FRONTON: 14 };
export { K };
export const pieza = (g, c, k = 0, p = [0, 0, 0], r = [0, 0, 0], s = 1) => transform(paint(g, (typeof c === 'string' ? hex(c) : c).map((x) => Math.min(1, x)), (k + .5) / 16), trs(m4(), p, r, s));

// Luz de la bola de espejos y del pulso de la música: la comparten todos los materiales de la escena
export const GLSL = `
uniform vec4 uBola; uniform vec4 uRit; /*fiesta, pulso, giro, tinte*/ uniform vec3 uSol;
vec3 tinta(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); }
vec3 bola(vec3 P,vec3 N){ if(uBola.w<.01) return vec3(0.); vec3 d=P-uBola.xyz; float l=length(d); d/=l; float a=atan(d.x,d.z)/6.2832+uRit.z, e=asin(clamp(d.y,-1.,1.))/3.1416+.5; float f=floor(e*17.), n=max(4.,floor(30.*sin((f+.5)/17.*3.1416))); vec2 q=vec2(a*n+f*.37,e*17.), i=floor(q), g=fract(q)-.5; float r=hash21(i+vec2(0.,f*3.)); float w=n/30.; float k=smoothstep(.30,.16,length(g*vec2(1./max(w,.3)*w,1.)))*step(.35,r); return mix(vec3(1.),tinta(r*7.+uRit.w),.62)*k*uBola.w*9./(l*l+1.5)*max(dot(N,-d),.0); }
// color del cielo sin nubes en una dirección: lo usan la cúpula y la calima de lo lejano
vec3 cieloBase(vec3 d){ float y=max(d.y,0.),mu=max(dot(d,normalize(uSol)),0.),az=.5+.5*dot(normalize(d.xz),normalize(uSol.xz)); vec3 c=mix(vec3(.050,.105,.205),vec3(.010,.024,.075),smoothstep(.05,.7,y)); c=mix(c,vec3(.46,.17,.20),exp(-y*5.)*(.25+.75*az)); c=mix(c,vec3(1.25,.46,.13),exp(-y*11.)*pow(az,2.4)); c+=vec3(1.5,.62,.18)*pow(mu,26.)*.8;
 vec3 n=mix(vec3(.055,.012,.090),vec3(.006,.008,.045),smoothstep(0.,.5,y))+vec3(.30,.03,.20)*exp(-y*7.)*(.4+.6*az)+vec3(.55,.12,.10)*pow(mu,14.)*.6; return mix(c,n,uRit.x); }
#ifdef FRAG
void calima(inout Surface s,vec3 P,float k){ vec3 v=P-uCam; float l=length(v),h=1.-exp(-l*k); vec3 d=v/l; d.y=.03; s.emissive=s.emissive*(1.-h)+mix(vec3(.15,.13,.23)*(1.-.5*uRit.x),cieloBase(normalize(d))*.62,h*h)*h; s.albedo*=1.-h; s.metal*=1.-h; }
#endif
float caustica(vec2 p,float t){ float c=0.; for(int i=0;i<3;i++){ float f=float(i); vec2 q=p*(1.+f*.35)+vec2(sin(t*.7+f*2.1+p.y*1.7),cos(t*.6+f*1.3+p.x*1.9))*.35; float n=noise(q*2.2+f*7.); c+=pow(1.-abs(n*2.-1.),7.); } return c*.5; }
`;
const SURF = `
vec2 loseta(vec2 p,float s,out vec2 id){ p/=s; id=floor(p); vec2 f=abs(fract(p)-.5); return .5-f; }
void surf(inout Surface s){
 int k=int(vCol.a*16.); vec3 c=vCol.rgb; s.ao=1.; s.albedo=c; vec3 P=vWP; float d=length(uCam-P);
 if(k==0){ s.rough=.75; }
 else if(k==1){ float w=.142; float r=P.z/w, id=floor(r), f=fract(r); float gap=smoothstep(.0,.045,f)*smoothstep(1.,.955,f); float seg=floor((P.x+hash11(id)*3.)/2.4); float h=hash21(vec2(id,seg)); float v=noise(vec2(P.x*1.6+h*40.,P.z*34.)); float v2=noise(vec2(P.x*9.+h*9.,P.z*160.)); s.albedo=mix(vec3(.115,.052,.022),vec3(.235,.118,.052),h*.7+v*.45)*(.72+.4*v2); s.albedo*=mix(.12,1.,gap); float rr=length(P.xz); float moja=smoothstep(3.9,2.4,rr+1.3*(noise(P.xz*1.7)-.5))*(.55+.45*noise(P.xz*5.)); s.albedo*=mix(1.,.55,moja); s.rough=mix(.52+.2*v2,.09,moja); s.clear=moja*.6; s.normal=normalize(s.normal+vec3(0.,0.,(f-.5)*.12)*gap+.05*vec3(v2-.5,0.,v-.5)*(1.-moja)); }
 else if(k==2){ vec2 q=abs(s.normal.y)>.6?P.xz:vec2(atan(P.x,P.z)*2.1,P.y); vec2 id; vec2 e=loseta(q,.062,id); float g=smoothstep(.02,.07,min(e.x,e.y)); float h=hash21(id); s.albedo=mix(vec3(.30,.36,.36),mix(vec3(.012,.16,.21),vec3(.05,.42,.44),h*h),g); if(h>.93) s.albedo=mix(s.albedo,vec3(.75,.68,.42),g); s.rough=mix(.7,.12,g); s.normal=normalize(s.normal+g*.10*(vec3(hash21(id+3.),hash21(id+5.),hash21(id+9.))-.5)); float bajo=smoothstep(-.03,-.12,P.y); s.emissive=s.albedo*bajo*(caustica(P.xz*2.2+P.y,uTime)*vec3(.75,1.,.95)*1.5+.10)*mix(vec3(.55,.95,1.),mix(vec3(1.),tinta(uRit.w+.12*floor(atan(P.x,P.z)*2.)),.75)*1.7,uRit.x)*(1.+uRit.x*uRit.y*1.3); }
 else if(k==3){ float n=fbm(P*7.),m=noise(P*60.); s.albedo=mix(vec3(.30,.27,.235),vec3(.52,.48,.42),n)*(.8+.3*m); s.rough=mix(.35,.62,m); s.clear=.35; s.normal=normalize(s.normal+.12*(vec3(noise(P*42.),noise(P*42.+7.),noise(P*42.+13.))-.5)); }
 else if(k==4){ vec2 q=vUV*vec2(1.,1.); float fila=floor(q.y); vec2 t=vec2(q.x+.5*mod(fila,2.),fract(q.y)); float x=fract(t.x)-.5; float borde=smoothstep(.0,.16,t.y-(.5-sqrt(max(.25-x*x,0.)))*.8); float h=hash21(vec2(floor(t.x),fila)); s.albedo=c*(.65+.55*h)*mix(.22,1.,borde); s.rough=.32; s.clear=.5; s.normal=normalize(s.normal+vec3(x*.5,0.,-.15*(t.y-.5))); }
 else if(k==5){ float n=noise(P*26.); s.albedo=vec3(1.,.66,.25)*(.8+.25*n); s.metal=1.; s.rough=.26+.16*n; }
 else if(k==6){ float v=noise(vec3(P.x*5.,P.y*5.,P.z*5.)*vec3(1.,1.,1.)); float w=noise(vOP*vec3(60.,4.,60.)); s.albedo=c*(.7+.5*w)*(.85+.3*v); s.rough=.38+.15*w; s.clear=.25; }
 else if(k==7){ float up=s.normal.y; float n=fbm(P*.055),v=noise(vec3(P.x*.22,P.y*.03,P.z*.22)),v2=noise(vec3(P.x*.9,P.y*.09,P.z*.9)); vec3 roca=mix(vec3(.16,.135,.12),vec3(.40,.34,.29),v*.6+v2*.4); roca=mix(roca,vec3(.10,.06,.045),smoothstep(.6,.8,n)*.7); vec3 verde=mix(vec3(.010,.030,.010),vec3(.045,.085,.020),noise(P*.35)*.6+noise(P*1.3)*.4); float g=smoothstep(.20,.52,up+1.05*(n-.38)+.25*(v2-.5)); s.albedo=mix(roca,verde,g); s.rough=.95; s.normal=normalize(s.normal+mix(.7,1.1,g)*(vec3(noise(P*.5),noise(P*.5+9.),noise(P*.5+17.))-.5)+.8*vec3(noise(vec3(P.x*.16,P.y*.02,P.z*.16))-.5,0.,noise(vec3(P.x*.16+30.,P.y*.02,P.z*.16))-.5)); s.emissive=s.albedo*mix(vec3(.34,.30,.48),vec3(.30,.10,.34),uRit.x)*(.35+.65*max(s.normal.y,0.)+.5*v2)*(.4+.6*smoothstep(-16.,30.,P.y)); }
 else if(k==8){ s.albedo=vec3(.02); s.emissive=c*16.*(.9+.1*sin(uTime*9.+P.x*20.+P.z*13.)); }
 else if(k==9){ float n=noise(vOP*vec3(9.,130.,9.)); s.albedo=c; s.metal=1.; s.rough=.27+.06*n; vec3 V=normalize(P-uCam),Q=reflect(V,s.normal); float az=atan(Q.x,Q.z); float caja=smoothstep(.55,.35,abs(abs(az-.5)-.75))*smoothstep(-.35,.1,Q.y)*smoothstep(.95,.5,Q.y); s.emissive=c*(vec3(.055,.06,.085)*(.6+.6*Q.y)+caja*mix(vec3(.62,.44,.27),tinta(uRit.w+az*.16)*.55+.08,uRit.x)*step(.4,c.r)); }
 else if(k==10){ s.rough=.22; s.clear=.6; s.sss=.25; }
 else if(k==11){ s.rough=.45; s.sss=1.; s.albedo=c*(.7+.6*noise(P*3.)); }
 else if(k==12){ float n=fbm(P*.35); s.albedo=mix(vec3(.010,.022,.008),vec3(.040,.070,.018),n+.25*noise(P*3.)); s.rough=.95; s.emissive=s.albedo*mix(vec3(.20,.24,.42),vec3(.16,.06,.22),uRit.x); s.normal=normalize(s.normal+.55*(vec3(noise(P*1.7),noise(P*1.7+9.),noise(P*1.7+17.))-.5)); }
 else if(k==13){ s.rough=.16; s.clear=.4; }
 else if(k==14){ vec2 q=vUV; float a=atan(q.x,q.y+.02),r=length(q); float p=sin(a*18.)*.5+.5; float g=smoothstep(.35,.6,p*smoothstep(.95,.2,fract(r*7.))+.35*sin(r*60.+a*6.)); s.albedo=mix(vec3(.16,.008,.012),vec3(1.,.66,.25),g); s.metal=g; s.rough=mix(.5,.28,g); }
 s.emissive+=s.albedo*bola(P,s.normal)*(1.-s.metal*.5);
#ifdef LEJOS
 calima(s,P,.00085);
#endif
}`;

const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash(a * 12.7 + b * 78.2); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
const fb = (x, y) => n2(x, y) * .55 + n2(x * 2.1 + 5, y * 2.1) * .3 + n2(x * 4.3, y * 4.3 + 9) * .15;

// ---- piezas ----
const tarima = () => { const X = 5.6, Z0 = -3.7, Z1 = 10; return merge([pieza(grid(96, 10, (u, v) => { const a = u * TAU, s = Math.sin(a), c = Math.cos(a), k = Math.min(X / Math.max(1e-4, Math.abs(s)), (c > 0 ? Z1 : -Z0) / Math.max(1e-4, Math.abs(c))), r = lerp(2.42, k, v); return [s * r, 0, c * r]; }, { flip: true }), '#ffffff', K.TEKA),
  pieza(box(X * 2 + .1, .26, .06), '#3a2010', K.MADERA, [0, -.13, Z0]), pieza(box(.06, .26, Z1 - Z0), '#3a2010', K.MADERA, [X, -.13, (Z0 + Z1) / 2]), pieza(box(.06, .26, Z1 - Z0), '#3a2010', K.MADERA, [-X, -.13, (Z0 + Z1) / 2]), ...[-5, -2.5, 0, 2.5, 5].map((x) => pieza(cylinder(.12, .12, 14, 10), '#2b1809', K.MADERA, [x, -7.2, -3.4]))]); };
const vaso = () => merge([pieza(lathe([[.001, FONDO], [1.18, FONDO], [1.24, FONDO + .02], [1.26, -.44], [1.30, -.40], [2.06, -.40], [2.1, -.36], [2.1, .08]].reverse(), 72), '#ffffff', K.GRESITE), pieza(lathe([[2.1, .06], [2.1, .10], [2.13, .135], [2.20, .15], [2.42, .15], [2.48, .13], [2.5, .09], [2.5, -.05]], 96), '#ffffff', K.PIEDRA)]);

// tejado tailandés: tres faldones escalonados, cóncavos, con hastial dorado, serpientes en los aleros y cuerno (chofa) en la cumbrera
function sala() {
  const L = [], z0 = 4.55, z1 = 10.4, cx = 0;
  const falda = (w, ye, H, a, b, col) => { const f = (s) => ye + H * Math.pow(1 - s, 1.75); for (const q of [1, -1]) L.push(pieza(grid(10, 14, (u, v) => { const s = v; return [cx + q * w * s, f(s), lerp(a, b, u)]; }, { flip: q > 0 }), col, K.TEJA));
    for (let i = L.length - 2; i < L.length; i++) { const uv = L[i].uv; for (let j = 0; j < uv.length; j += 2) { uv[j] *= (b - a) / .22; uv[j + 1] *= Math.hypot(w, H) / .2; } }
    const pr = [[-.05, -.06], [.05, -.06], [.05, .09], [-.05, .09]]; for (const z of [a, b]) for (const q of [1, -1]) { const p = []; for (let i = 0; i <= 16; i++) { const s = i / 16; p.push([cx + q * w * s, f(s) + .03 + .045 * Math.abs(Math.sin(s * 22)), z]); } p.push([cx + q * (w + .16), ye + .10, z], [cx + q * (w + .24), ye + .30, z], [cx + q * (w + .20), ye + .48, z]); L.push(pieza(sweep(pr, p, { scale: (t) => (t > .86 ? lerp(1, .15, (t - .86) / .14) : 1) }), '#ffffff', K.ORO)); }
    for (const [z, d] of [[a, -1], [b, 1]]) { const y = ye + H, p = spline([[cx, y - .05, z], [cx, y + .28, z + d * .10], [cx, y + .52, z + d * .02], [cx, y + .78, z + d * .24], [cx, y + 1.06, z + d * .30]]); const q = []; for (let i = 0; i <= 14; i++) q.push(p(i / 14)); L.push(pieza(sweep([[-.055, -.05], [.055, -.05], [.055, .05], [-.055, .05]], q, { scale: (t) => lerp(1.2, .12, t) }), '#ffffff', K.ORO)); }
    L.push(pieza(box(.09, .09, b - a), '#ffffff', K.ORO, [cx, ye + H + .03, (a + b) / 2])); return f; };
  const f1 = falda(4.3, 2.95, 1.75, z0, z1, '#b8330f'); falda(3.25, 3.55, 1.95, z0 + .55, z1 - .55, '#0c5a34'); falda(2.2, 4.2, 2.05, z0 + 1.2, z1 - 1.2, '#b8330f');
  const front = (w, ye, H, z) => { const g = grid(24, 6, (u, v) => { const x = (u * 2 - 1) * w * .97; return [cx + x, ye + v * H * Math.pow(1 - Math.abs(u * 2 - 1) * .97, 1.75), z]; }, { flip: true }); for (let i = 0; i < g.uv.length; i += 2) { g.uv[i] = (g.uv[i] * 2 - 1); g.uv[i + 1] *= .9; } L.push(pieza(g, '#ffffff', K.FRONTON)); };
  front(4.3, 2.95, 1.75, z0 + .12); front(3.25, 3.55, 1.95, z0 + .67); front(2.2, 4.2, 2.05, z0 + 1.32);
  L.push(pieza(box(8.5, .2, .16), '#ffffff', K.ORO, [cx, 2.94, z0 + .16]), pieza(box(8.2, .16, .2), '#5a1408', K.MADERA, [cx, 2.78, z0 + .22]));
  for (const x of [-3.7, -2.05, 2.05, 3.7]) for (const z of [z0 + .3, z1 - .4]) L.push(pieza(cylinder(.13, .11, 2.75, 16), '#6b1408', K.MADERA, [cx + x, 1.37, z]), pieza(lathe([[.19, 0], [.19, .1], [.14, .16], [.15, .3], [.125, .36]], 16), '#ffffff', K.ORO, [cx + x, 0, z]), pieza(lathe([[.11, 0], [.16, .08], [.13, .16], [.20, .30]], 16), '#ffffff', K.ORO, [cx + x, 2.42, z]));
  // fondo de celosía y sofá bajo con cojines
  L.push(pieza(box(7.4, 2.7, .08), '#2a1206', K.MADERA, [cx, 1.4, z1 - .5])); for (let i = 0; i < 25; i++) L.push(pieza(box(.05, 2.6, .05), '#7a3a16', K.MADERA, [cx - 3.6 + i * .3, 1.4, z1 - .57]));
  L.push(pieza(box(4.6, .34, .9), '#4a2410', K.MADERA, [cx, .2, z1 - 1.2])); ['#d1462f', '#e8a33a', '#1d6f7a', '#c23a72', '#e8a33a'].forEach((c, i) => L.push(pieza(sphere(.5, 18, 12), c, K.MATE, [cx - 1.8 + i * .9, .55, z1 - 1.25], [.3, .2 * i, 0], [.62, .28, .55])));
  return merge(L);
}
const tele = () => merge([pieza(box(TELE.w + .12, TELE.h + .12, .07), '#0a0b0d', K.NEGRO, [0, TELE.c[1], TELE.c[2] + .045]), pieza(box(.5, .02, .03), '#30343a', K.METAL, [0, TELE.c[1] - TELE.h / 2 - .035, TELE.c[2] + .02]), ...[-1.2, 1.2].map((x) => pieza(cylinder(.05, .05, 1.1, 12), '#8a5a22', K.MADERA, [x, .5, TELE.c[2] + .12])), pieza(box(3.0, .08, .5), '#4a2410', K.MADERA, [0, .32, TELE.c[2] + .15]), pieza(box(2.2, .10, .12), '#101114', K.GOMA, [0, .41, TELE.c[2] + .05])]);
const chedi = () => merge([pieza(lathe([[9, 0], [9, 1.2], [8, 1.4], [8, 2.6], [7, 2.8], [7, 4], [6.2, 4.3], [6.4, 5], [5.6, 6.4], [4.6, 8.6], [3.4, 10.8], [2.3, 12], [2.4, 12.6], [2.0, 13], [1.8, 13.4], [1.9, 14], [1.4, 14.6], [1.45, 15.2], [1.0, 16], [.55, 19], [.2, 23], [.02, 26]], 40), '#ffffff', K.ORO), ...[0, 1, 2, 3].map((i) => pieza(lathe([[1.5, 0], [1.4, 1.4], [1.0, 2.6], [.5, 3.6], [.2, 5.4], [.01, 6.6]], 14), '#ffffff', K.ORO, [Math.cos(i * TAU / 4 + .78) * 9, 1.2, Math.sin(i * TAU / 4 + .78) * 9]))]);

// islotes de caliza: torres con paredes verticales y selva encima
function islote(seed, r, h, sq = 1) { const s = seed * 13.7, U = 40, V = 26; return paint(grid(U, V, (u, v) => { const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a); const lob = .62 + .75 * fb(ca * 1.3 + s, sa * 1.3 + s * .7); const y = v < .72 ? v / .72 : 1; const pared = v < .72 ? 1.04 - .16 * y + .10 * Math.sin(y * 9 + lob * 8) * .4 + (y < .08 ? -.10 : 0) : Math.sqrt(Math.max(0, 1 - ((v - .72) / .28) ** 1.7)) * .87; const col = 1 + .16 * (n2(a * 5 + s, y * 1.4) - .5) + .12 * (n2(a * 13 + s, y * 3) - .5); const rr = r * lob * pared * col; const top = .72 + .5 * fb(ca * pared * 1.6 + s + 4, sa * pared * 1.6 + 2); return [ca * rr, h * (v < .72 ? y * .74 * lerp(1, top, y) : (.74 + (v - .72) / .28 * .30) * top) - (v === 0 ? 3 : 0), sa * rr * sq]; }, { closeU: true, flip: true }), [1, 1, 1], (K.ROCA + .5) / 16); }

// palmera: tronco curvo con anillos y corona de hojas (foliolos recortados en el shader)
function palmera(seed) { const r = rng(seed), H = 1, L = [], lean = .22 + r() * .2, top = [lean * 1.0, 1, 0], sp = spline([[0, -.05, 0], [lean * .12, .33, .02], [lean * .45, .68, .01], top]), P = []; for (let i = 0; i <= 18; i++) P.push(sp(i / 18));
  const tr = tube(P, .024 * H, 9); const n = 19, F = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .3, up = .55 - 1.15 * ((i * 7) % n) / n, l = .46 + r() * .12, ca = Math.cos(a), sa = Math.sin(a); F.push(grid(4, 9, (u, v) => { const x = (u * 2 - 1), w = .085 * Math.pow(Math.sin(Math.PI * Math.min(1, v * .93 + .07)), .55), d = l * v, y = up * d - .95 * d * d / l * .9 - Math.abs(x) * w * .75, o = d * Math.cos(up * .8) * (1 - .15 * v); return [top[0] + ca * o - sa * x * w, top[1] + y, top[2] + sa * o + ca * x * w]; })); }
  return { tronco: tr, hojas: merge(F) }; }
const PALMAS = [[-6.3, -.4, 3.6, 6.6, .4], [6.6, -.4, 2.2, 7.4, 2.6], [-8.4, -.5, 7.2, 8.6, 1.2], [8.8, -.5, 8.4, 9.2, 4.0], [-6.6, -1.6, -3.4, 6.4, 5.4], [6.9, -2.2, -4.2, 6.2, 3.6], [-11, -.5, 1, 7.5, 2.2], [12.5, -.4, 4, 9, .7], [-13.5, -.5, 12, 10.5, 5.1], [15, 0, 14, 11, 1.7], [4.6, -.4, 12.5, 9.6, 3.0], [-4.8, -.4, 13, 10.4, .2]];
const HOJA = `void surf(inout Surface s){ s.ao=1.; float x=abs(vUV.x*2.-1.),y=vUV.y; float f=fract(y*24.-x*1.7); s.alpha=x<.08?1.:step(f,.66-.42*x)*step(y,.985); float n=noise(vWP*2.); s.albedo=mix(vec3(.018,.050,.010),vec3(.075,.125,.026),n*.6+.4*y); s.rough=.42; s.sss=1.; s.clear=.2; s.emissive+=s.albedo*bola(vWP,s.normal)*1.4; }`;
const VIENTO = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=smoothstep(.55,1.2,P.y)*.012+length(P.xz)*length(P.xz)*.035; vec3 b=iMat[3].xyz; P.x+=k*sin(uTime*1.3+b.x+P.z*3.); P.z+=k*sin(uTime*1.7+b.z*2.+P.x*4.); P.y+=k*.7*sin(uTime*2.1+P.x*7.+P.z*5.); }`;

const altura = (x, z) => { const c = smooth(-13, -3.1, z + 3 * (n2(x * .13, 3) - .5) - Math.max(0, Math.abs(x) - 8) * .12); const hill = 17 * Math.exp(-((x - 21) ** 2 + (z - 84) ** 2) / 1100) + 10 * Math.exp(-((x + 46) ** 2 + (z - 70) ** 2) / 900) + 6 * smooth(20, 90, z); const fuera = smooth(5.8, 9, Math.max(Math.abs(x), z - 5)); return lerp(-19, -.42, c) + c * (hill + fuera * 1.5 * (fb(x * .22, z * .22) - .35)); };

export function buildDecorado(E, comun) {
  const root = E.group(), U = comun, r = rng(4242);
  const mat = E.mat({ name: 'villa', side: 'double', glsl: GLSL, surf: SURF, uniforms: U }), lejos = E.mat({ name: 'islotes', defines: { LEJOS: 1 }, glsl: GLSL, surf: SURF, uniforms: U, cast: false, receive: false });
  root.add(E.obj({ geo: merge([tarima(), vaso(), sala(), tele()]), mat }));
  // terreno, colina y chedi
  root.add(E.obj({ geo: merge([paint(grid(70, 64, (u, v) => { const x = (u - .5) * 190, z = -14 + v * v * 170; return [x, altura(x, z), z]; }, { flip: true }), [1, 1, 1], (K.SELVA + .5) / 16), transform(chedi(), trs(m4(), [21, 14.5, 84], [0, .3, 0], .8))]), mat: lejos }));
  // islotes
  { const L = [[-132, -205, 30, 92, 1], [62, -250, 38, 118, .8], [138, -185, 26, 74, 1.2], [-250, -330, 60, 150, .9], [24, -560, 70, 130, 1.3], [-62, -760, 70, 150, 1], [185, -480, 75, 170, .8], [-400, -560, 90, 200, 1], [320, -620, 110, 210, 1], [-19, -118, 7, 27, 1], [33, -150, 9, 40, 1]]; root.add(E.obj({ geo: merge(L.map(([x, z, R_, h, q], i) => transform(islote(i + 1, R_, h, q), trs(m4(), [x, -16.5, z], [0, i * 1.7, 0], 1)))), mat: lejos })); }
  // palmeras y matas
  { const P = palmera(3), n = PALMAS.length, I = new Float32Array(n * 16); PALMAS.forEach(([x, y, z, s, a], i) => trs(I.subarray(i * 16, i * 16 + 16), [x, y, z], [0, a, 0], s)); const tronco = E.mat({ name: 'tronco', roughness: .85, vert: VIENTO, surf: 'void surf(inout Surface s){ float a=fract(vOP.y*42.+noise(vOP.xz*90.)*.4); s.albedo=mix(vec3(.085,.062,.043),vec3(.20,.155,.11),smoothstep(.0,.5,a))*(.7+.5*noise(vWP*9.)); s.ao=1.; }' }), hoja = E.mat({ name: 'hoja de palma', side: 'double', alphaTest: .5, glsl: GLSL, uniforms: U, vert: VIENTO, surf: HOJA });
    root.add(E.obj({ geo: P.tronco, mat: tronco, instances: I }), E.obj({ geo: P.hojas, mat: hoja, instances: I }));
    const F = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * .4, up = 1.5 + r() * 1.4, l = .55 + r() * .3; F.push(grid(4, 7, (u, v) => { const x = u * 2 - 1, w = .13 * Math.pow(Math.sin(Math.PI * Math.min(1, v * .9 + .1)), .6), d = l * v; return [Math.cos(a) * d * .75 - Math.sin(a) * x * w, up * d - 1.9 * d * d - Math.abs(x) * w * .4, Math.sin(a) * d * .75 + Math.cos(a) * x * w]; })); }
    const m = 210, J = new Float32Array(m * 16); for (let i = 0; i < m; i++) { let x, z; do { x = (r() * 2 - 1) * (i < 70 ? 9 : 34); z = -5 + r() * (i < 70 ? 17 : 44); } while ((Math.abs(x) < 5.9 && z > -3.9 && z < 10.4) || (Math.abs(x) < 5.2 && z < 0)); trs(J.subarray(i * 16, i * 16 + 16), [x, altura(x, z) - .05, z], [0, r() * 6.3, 0], (i < 70 ? 1.3 : 2.4) + r() * 1.6); } root.add(E.obj({ geo: merge(F), mat: hoja, instances: J, cast: false })); }
  // guirnaldas de bombillas
  { const cat = (a, b, s, n) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - s * 4 * u * (1 - u), lerp(a[2], b[2], u)]; }), A = [-3.9, 3.0, 4.5], B = [3.9, 3.0, 4.5], C = [-5.3, 3.15, -3.4], D = [5.3, 3.15, -3.4], L = [cat(A, C, .55, 22), cat(B, D, .55, 22), cat(A, D, .75, 30), cat(B, C, .75, 30), cat(C, D, .5, 26)], pts = L.flat(), n = pts.length, I = new Float32Array(n * 16), Q = new Float32Array(n * 4); pts.forEach((p, i) => { trs(I.subarray(i * 16, i * 16 + 16), [p[0], p[1] - .06, p[2]], [0, 0, 0], 1); Q[i * 4] = i / n; Q[i * 4 + 1] = i % 4; Q[i * 4 + 2] = hash(i); });
    root.add(E.obj({ geo: merge([...L.map((p) => pieza(tube(p, .008, 4), '#0a0a0a', K.MATE)), ...[C, D].map((p) => pieza(cylinder(.05, .04, 3.3, 10), '#6b3f1a', K.MADERA, [p[0], 1.55, p[2]]))]), mat }), E.obj({ geo: lathe([[.006, .05], [.016, .03], [.032, 0], [.026, -.028], [.001, -.042]].reverse(), 10), instances: I, inst: Q, mat: E.mat({ name: 'bombillas', glsl: GLSL, uniforms: U, unlit: true, cast: false, surf: `void surf(inout Surface s){ float c=mod(vInst.y+floor(uRit.w*8.),4.); vec3 f=tinta(vInst.y*.25+uRit.w)*(.25+2.2*step(c,.5)+.8*uRit.y); s.albedo=mix(vec3(1.,.56,.20)*(.8+.35*vInst.z),f,uRit.x)*9.; }` }) })); }
  // pantalla de la tele (la textura la pone pantallas.js)
  const pant = E.mat({ name: 'tele', unlit: true, cast: false, uniforms: { uTx: null, uK: 1, uGl: 0, uRev: [1, .12, 1.06] }, glsl: `
#ifdef FRAG
// deshace el revelado del motor (saturación, contraste y ACES) para que la foto del partido salga en pantalla igual que se guardó
vec3 crudo(vec3 y){ y=min(y,vec3(.965)); float l=lum(y); y=max(vec3(l)+(y-l)/uRev.z,0.); vec3 c=y; for(int i=0;i<3;i++) c-=(mix(c,c*c*(3.-2.*c),uRev.y)-y)/max(1.-uRev.y+uRev.y*6.*c*(1.-c),.2); c=clamp(c,0.,.965);
 vec3 v=clamp(inverse(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602))*c,0.,.97); vec3 A=1.-.983729*v,B=.0245786-.4329510*v,C=.000090537+.238081*v; v=(-B+sqrt(B*B+4.*A*C))/(2.*A); return max(inverse(mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777))*v,0.)/(1.35*uRev.x); }
#endif`, surf: 'void surf(inout Surface s){ vec2 q=vUV; float b=step(.985-.25*uGl,hash21(vec2(floor(q.y*42.),floor(uTime*22.))))*uGl; q.x+=b*.06*(hash11(floor(uTime*22.))-.5); vec3 c=vec3(texture(uTx,q+vec2(.006*uGl,0.)).r,texture(uTx,q).g,texture(uTx,q-vec2(.006*uGl,0.)).b); float d=length(uCam-vWP); c*=1.-.10*uGl*sin(q.y*900.); c+=uGl*.05*hash21(q*900.+uTime); s.albedo=crudo(c)*uK; }' });
  const pantalla = E.obj({ geo: card(TELE.w, TELE.h), mat: pant, pos: TELE.c, rot: [0, Math.PI, 0] }); root.add(pantalla);

  // ---- cielo y mar ----
  const cielo = E.mat({ name: 'cielo de Tailandia', unlit: true, side: 'double', depthWrite: false, cast: false, glsl: GLSL, uniforms: U, surf: `void surf(inout Surface s){ vec3 d=normalize(vWP-uCam); float y=max(d.y,0.),mu=max(dot(d,normalize(uSol)),0.),f=uRit.x; float az=.5+.5*dot(normalize(d.xz),normalize(uSol.xz));
    vec3 c=cieloBase(d); c+=vec3(2.6,1.4,.55)*pow(mu,220.)*(1.-f); c+=vec3(9.,5.2,2.2)*smoothstep(.99962,.99978,mu)*(1.-f);
    vec2 p=d.xz/(d.y+.12); float n=fbm(p*vec2(1.1,2.1)+uTime*.006),m=fbm(p*vec2(1.1,2.1)+uTime*.006-normalize(uSol.xz)*.22); float den=smoothstep(.44,.78,n)*smoothstep(.0,.07,d.y); float il=clamp(.45+(n-m)*3.4,0.,1.5); vec3 nb=mix(vec3(.075,.075,.13),vec3(1.5,.48,.22),clamp(il*(.25+az*.9)*exp(-y*1.8),0.,1.)); c=mix(c,nb,den*.8);
    vec3 a=abs(d); vec2 e=a.y>max(a.x,a.z)?d.xz/a.y:a.x>a.z?d.yz/a.x+9.:d.xy/a.z+19.; e*=70.; vec2 g=floor(e),q=fract(e)-.5; float h=hash21(g); float st=step(.955,h)*smoothstep(.16,.0,length(q-(hash22(g)-.5)*.6))*smoothstep(.12,.6,y)*(1.-den);
    vec3 noche=c; noche=mix(noche,vec3(.09,.02,.13)*(.4+il),den*.7); noche+=tinta(uRit.w+az*.3)*.035*uRit.y*exp(-y*3.); c=mix(c,noche,f); c+=st*(.10+.9*f)*vec3(.9,.95,1.)*(.6+.4*sin(uTime*(3.+4.*h)+h*90.)); s.albedo=c; }` });
  const domo = E.obj({ geo: sphere(3000, 40, 20), mat: cielo, cull: false, static: false, order: 50 }); root.add(domo);
  const mar = E.mat({ name: 'mar de Andamán', cast: false, receive: false, roughness: .1, glsl: GLSL, uniforms: U, surf: `void surf(inout Surface s){ float d=length(uCam-vWP); vec2 p=vWP.xz; vec2 g=vec2(0.); float t=uTime; for(int i=0;i<4;i++){ float f=pow(2.1,float(i))*.05,k=smoothstep(1.4/f*9.,1.4/f*2.,d*.35); vec2 q=p*f+vec2(t*.22*float(i+1)*.6,t*.17); float e=.35; g+=k*vec2(noise(q+vec2(e,0.))-noise(q-vec2(e,0.)),noise(q+vec2(0.,e))-noise(q-vec2(0.,e)))*.38; } s.normal=normalize(vec3(-g.x,1.,-g.y)); s.albedo=mix(vec3(.004,.050,.062),vec3(.012,.012,.050),uRit.x); s.rough=.13+.22*smoothstep(60.,900.,d); vec3 V=normalize(vWP-uCam),R=reflect(V,normalize(vec3(-g.x,1.,-g.y))); vec3 L=normalize(uSol); float mu=max(dot(R,L),0.); s.emissive=(vec3(3.4,1.5,.5)*pow(mu,260.)+vec3(1.1,.40,.13)*pow(mu,22.)*.5)*(1.-.93*uRit.x)*smoothstep(8.,60.,d); calima(s,vWP,.00075); s.rough=mix(s.rough,1.,smoothstep(300.,1600.,d)); }` });
  root.add(E.obj({ geo: plane(6000, 3400, 1, 1), mat: mar, pos: [0, -16, -1695] }));

  // ---- farolillos voladores (khom loi) ----
  const nF = 90, I = new Float32Array(nF * 16), Q = new Float32Array(nF * 4); for (let i = 0; i < nF; i++) { I[i * 16] = I[i * 16 + 5] = I[i * 16 + 10] = I[i * 16 + 15] = 1; for (let k = 0; k < 4; k++) Q[i * 4 + k] = r(); }
  const farol = E.mat({ name: 'farolillos', unlit: true, side: 'double', cast: false, uniforms: { uN: .35 }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec4 d=iData; float z=-14.-pow(d.x,1.7)*230.,w=26.+(-z)*.75; float y=-15.+mod(d.y*100.+uTime*(1.1+.9*d.w),78.); float x=(d.z*2.-1.)*w; float a=uTime*(.3+d.w)+d.x*40.; P.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*P.xz; P*=step(d.w*.6+d.x*.4,uN); P+=vec3(x+sin(uTime*.31+d.z*30.)*1.6,y,z+cos(uTime*.27+d.y*30.)*1.6); }`, surf: 'void surf(inout Surface s){ float y=vOP.y+.55; float f=.85+.15*sin(uTime*13.+vInst.x*60.)*sin(uTime*7.+vInst.y*50.); s.albedo=mix(vec3(6.5,2.3,.42),vec3(1.5,.32,.05),smoothstep(0.,1.15,y))*f; }' });
  root.add(E.obj({ geo: lathe([[.30, -.55], [.36, -.2], [.42, .25], [.38, .5], [.22, .62], [.01, .66]], 14), instances: I, inst: Q, mat: farol, bounds: [0, 20, -120, 220], cull: false }));

  // ---- bola de espejos ----
  const bola = E.obj({ geo: sphere(.34, 40, 24), pos: [BOLA[0], 9, BOLA[2]], static: false, mat: E.mat({ name: 'bola de espejos', metalness: 1, roughness: .05, color: [.9, .9, .92], glsl: GLSL, uniforms: U, surf: 'void surf(inout Surface s){ vec2 q=vec2(atan(vOP.x,vOP.z)*6.4,asin(clamp(vOP.y/.34,-1.,1.))*7.); vec2 i=floor(q),f=abs(fract(q)-.5); vec2 c=(i+.5)/vec2(6.4,7.); vec3 n=vec3(sin(c.x)*cos(c.y),sin(c.y),cos(c.x)*cos(c.y)); float g=step(max(f.x,f.y),.46); s.normal=normalize(vN*.0+n+.06*(hash33(vec3(i,3.))-.5)); s.albedo=mix(vec3(.02),vec3(.95),g); s.rough=mix(.5,.04,g); float h=hash21(i+floor(uTime*9.)); s.emissive=mix(vec3(1.),tinta(h*5.),.5)*step(.93,h)*g*14.*uBola.w; }' }) });
  const cable = E.obj({ geo: at(cylinder(.006, .006, 8, 5), 0, 4.34, 0), pos: [BOLA[0], 9, BOLA[2]], static: false, mat: E.mat({ name: 'cable', color: .02, cast: false }) }); root.add(bola, cable);
  return { root, mat, pant, farol, bola, cable, cielo, mar, altura, sigue(p) { domo.pos[0] = p[0]; domo.pos[1] = p[1] * .0 - 14; domo.pos[2] = p[2]; domo.dirty = true; } };
}
