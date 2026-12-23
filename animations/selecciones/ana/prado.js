// El prado de la orilla norte del Ebro, frente al Pilar: ahí llega el rey al galope y ahí suben las letras de oro.
// La orilla sigue la foto PNOA (es la arboleda de Macanaz); la altura es estimada y aquí la ribera está más despejada que la de verdad.
import { clamp, lerp, smooth, rng } from '../engine/math.js';

const URL_ = { matas: new URL('../assets/ana-matas.webp', import.meta.url).href, pasto: new URL('../assets/ana-pasto.webp', import.meta.url).href };
// d = metros tierra adentro desde el agua. El tramo x -250..100 de la orilla está repetido en GLSL (ALTURA) para plantar la hierba
const PERFIL = [[-30, -9], [0, -7.3], [5, -5.95], [9, -5.62], [45, -5.62], [80, 0], [2000, 0]];
// el pasillo delante de las letras (a, de lado; b, de fondo, en metros desde ellas) es llano, para que la cámara pueda ir a un palmo del suelo
const LETRAS = [-66, -204], liso = (x, z) => { const u = x - LETRAS[0], v = z - LETRAS[1], a = Math.abs(-.951 * u + .309 * v), b = -.309 * u - .951 * v; return 1 - (1 - smooth(9, 14, a)) * smooth(-7, -3, b) * (1 - smooth(36, 42, b)); };
const onda = (x, z) => liso(x, z) * (.10 * Math.sin(x * .21 + z * .13) + .06 * Math.sin(x * .47 - z * .39 + 1.3) + .03 * Math.sin(x * 1.1 + z * .9));
export const altura = (orilla) => (x, z) => { const d = orilla(x) - z; let i = 1; while (i < PERFIL.length - 1 && d > PERFIL[i][0]) i++; const [a, b] = [PERFIL[i - 1], PERFIL[i]]; return lerp(a[1], b[1], clamp((d - a[0]) / (b[0] - a[0]))) + onda(x, z) * smooth(4, 9, d) * (1 - smooth(45, 60, d)); };
const ALTURA = `
float tierra(vec2 p){ return (p.x<-150.?-176.-.31*(p.x+150.):p.x<0.?-176.-.2*(p.x+150.):-206.-.29*p.x)-p.y; }
float liso(vec2 p){ vec2 q=p-vec2(-66.,-204.); float a=abs(dot(q,vec2(-.951,.309))),b=dot(q,vec2(-.309,-.951)); return 1.-smoothstep(14.,9.,a)*smoothstep(-7.,-3.,b)*smoothstep(42.,36.,b); }
float alto(vec2 p){ float d=tierra(p); float y=d<0.?-7.3:d<5.?mix(-7.3,-5.95,d/5.):d<9.?mix(-5.95,-5.62,(d-5.)/4.):-5.62; return y+(.10*sin(p.x*.21+p.y*.13)+.06*sin(p.x*.47-p.y*.39+1.3)+.03*sin(p.x*1.1+p.y*.9))*smoothstep(4.,9.,d)*liso(p); }
float senda(vec2 p){ float d=tierra(p)-29.-1.6*sin(p.x*.06); return smoothstep(2.6,1.7,abs(d)+(noise(p*.9)-.5)*1.1); }
float verdor(vec2 p){ return smoothstep(.30,.68,fbm(p/13.)*.7+noise(p/2.9)*.3); }
`;
const SUELO = `uniform sampler2D uPasto; void surf(inout Surface s){ vec3 p=vWP,n=normalize(vN); float d=length(p-uCam),cer=smoothstep(45.,8.,d),med=smoothstep(200.,40.,d); vec3 a1=texture(uPasto,p.xz/5.3).rgb-.42,a2=texture(uPasto,mat2(.6,-.8,.8,.6)*p.xz/1.6).rgb-.42; float v=verdor(p.xz),t=tierra(p.xz);
  vec3 a=mix(vec3(.225,.205,.085),vec3(.085,.125,.032),v); a*=(1.+a1*1.5*med)*(1.+a2*1.6*cer)*(.72+.5*noise(p.xz*1.3));
  if(d<9.){ float c=smoothstep(9.,2.,d); vec3 a3=texture(uPasto,mat2(.28,.96,-.96,.28)*p.xz/.42).rgb-.42; a*=1.+a3*1.7*c; a=mix(a,a*vec3(.72,.66,.52),.5*c); }
  float se=senda(p.xz); vec3 gr=vec3(.42,.355,.265)*(.82+.3*noise(p.xz*2.1))*(1.+(hash21(floor(p.xz*55.))-.5)*.35*cer); a=mix(a,gr,se);
  vec3 ba=mix(vec3(.17,.135,.09),vec3(.26,.22,.155),noise(p.xz*1.9))*(1.+a2*.8*cer); a=mix(a,ba,smoothstep(5.6,3.,t+noise(p.xz*.8)*2.5)); a*=mix(.5,1.,smoothstep(-7.25,-6.7,p.y));
  float q=noise(p.xz*9.),qx=noise((p.xz+vec2(.03,0.))*9.)-q,qz=noise((p.xz+vec2(0.,.03))*9.)-q; n=normalize(n-vec3(qx,0.,qz)*1.3*cer); fin(s,a,n,mix(.72,1.,se),.95); }`;
const PLANTA = (extra) => `out vec4 vH; ${extra[0]} uniform vec4 uFoco; uniform float uAltoH;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 c=${extra[4] ? 'uCam.xz' : 'uFoco.xy'},L=${extra[4] ? 'vec2(7.)' : 'uFoco.zw'},r=c+(fract(iData.xy-c/L)-.5)*L,b=(r-c)/L; float d=tierra(r),fade=smoothstep(.5,.40,max(abs(b.x),abs(b.y)));
  float den=smoothstep(.16,.5,noise(r/2.6)*.6+noise(r/7.)*.55); float viva=fade*mix(.45,1.,den)*(1.-senda(r))*smoothstep(1.5,4.5,d)*step(d,44.)*step(-250.,r.x)*step(r.x,100.)*smoothstep(${extra[3]},distance(r,uCam.xz)); ${extra[2]} ${extra[4] || ''}
  float a=iData.z*6.2832,s=mix(.6,1.35,iData.w)*viva*mix(1.5,1.,smoothstep(3.,8.,d)),ca=cos(a),sa=sin(a); vec3 q=aPos; ${extra[5] || ''} q.xz=mat2(ca,sa,-sa,ca)*q.xz; float t=aUV.y,H=uAltoH*s,v=sin(uTime*1.7+r.x*.35+r.y*.22)*.5+sin(uTime*3.3+r.x*1.1-r.y*.7+aUV.x*4.)*.2+.4; vec2 vi=vec2(.80,.25)*v*t*t*.26; vec3 g=vec3(r.x,alto(r)-.02,r.y);
  P=g+vec3(q.x*(.6+.4*s),q.y*H,q.z*(.6+.4*s))+vec3(vi.x,-.35*dot(vi,vi),vi.y)*H; if(viva<.05) P=g-vec3(0.,4.,0.); N=normalize(vec3(aNrm.x*ca-aNrm.z*sa,0.,aNrm.x*sa+aNrm.z*ca)*.5+vec3(vi.x,1.,vi.y)); vH=vec4(t,aUV.x,iData.w,verdor(r)); ${extra[1]} uv=${extra[5] ? 'aUV2' : 'r'}; }`;
const LUZ = `vec3 V=normalize(uCam-vWP),n=normalize(vN); n=n.y<0.?-n:n; float som=smoothstep(0.,.6,t),tr=pow(max(dot(-V,uSolD),0.),3.);`;
const HOJA = `in vec4 vH; void surf(inout Surface s){ float t=mix(vH.x,1.,smoothstep(7.,24.,length(uCam-vWP))*.75); ${LUZ} vec3 a=mix(vec3(.29,.285,.110),vec3(.105,.170,.040),vH.w*.9+(vH.z-.5)*.5); a=mix(a,vec3(.42,.42,.20),smoothstep(.5,1.,t)*(.12+.3*vH.y)); float ras=smoothstep(5.,1.,length(uCam-vWP)); a=mix(a,vec3(.095,.185,.036)*mix(.7,1.4,fract(vH.y*3.7)),.55*ras*vH.w); a=mix(a,vec3(.36,.31,.14),ras*.38*smoothstep(.5,.95,fract(vH.y*7.3+vH.z*3.1))); a*=mix(.40,1.15,t)*(.76+.46*vH.y); fin(s,a,n,mix(.25,1.,som),.7); s.sss=.8; s.emissive+=a*uSolC*tr*.5*t; }`;
const CANA_V = `out vec4 vH; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=aCol.r+aUV.y*.12; P.xz+=vec2(.8,.25)*a*a*(sin(uTime*1.9+aUV.x*6.+P.x*.7)*.10+.08); vH=vec4(mix(.45,1.,aUV.y),aUV.x,aUV.x,.55); }`;
const CARTA = `in vec4 vH; in vec2 vC; uniform sampler2D uMatas; void surf(inout Surface s){ vec4 x=texture(uMatas,vC); float px=length(fwidth(vC)*1536.); s.alpha=x.a*(1.+min(px*.18,.7)); if(s.alpha<.4) discard; float t=mix(vH.x,1.,smoothstep(7.,24.,length(uCam-vWP))*.75); ${LUZ} vec3 c=x.rgb*x.rgb; float lu=dot(c,vec3(.3,.6,.1)),k=mix(.35+.65*smoothstep(.01,.16,lu),.95,smoothstep(8.,22.,length(uCam-vWP)));
  vec3 a=mix(vec3(.31,.30,.125),vec3(.115,.180,.046),clamp(vH.w*.9+(vH.z-.5)*.6,0.,1.))*k*mix(.55,1.2,t); fin(s,a,n,mix(.3,1.,som),.75); s.sss=.6; s.emissive+=a*uSolC*tr*.5*t; }`;

export async function buildPrado(E, { mat, orilla, bitmap }) {
  const im = await Promise.all([bitmap(URL_.matas), bitmap(URL_.pasto)]), tMatas = E.tex(im[0], { srgb: false, wrap: 'clamp' }), tPasto = E.tex(im[1], { srgb: false }); im.forEach((b) => b.close?.());
  const root = E.group(), height = altura(orilla), foco = [-70, -208, 30, 30], R = rng(31);
  // ---- suelo: fino donde pasa la acción, basto donde no llega la cámara ----
  { const xs = [], ds = []; for (let x = -900; x < 900; x += x >= -250 && x < 100 ? 1.25 : x >= -300 && x < 400 ? 10 : 50) xs.push(x); xs.push(900); for (let d = 0; d < 48; d += 1.25) ds.push(d); ds.push(52, 60, 70, 80, 120, 400, 1300);
    const W = xs.length, H = ds.length, p = new Float32Array(W * H * 3), n = new Float32Array(W * H * 3), ix = []; for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 3) { const x = xs[i], z = orilla(x) - ds[j], e = .3, a = (height(x + e, z) - height(x - e, z)) / (2 * e), b = (height(x, z + e) - height(x, z - e)) / (2 * e), l = 1 / Math.hypot(a, 1, b); p.set([x, height(x, z), z], o); n.set([-a * l, l, -b * l], o); if (i && j) { const q = j * W + i; ix.push(q, q - W, q - 1, q - 1, q - W, q - W - 1); } }
    root.add(E.obj({ geo: E.geo({ position: p, normal: n, uv: new Float32Array(W * H * 2), index: new Uint32Array(ix) }), mat: mat({ name: 'pilar-prado', side: 'double', surf: SUELO, uniforms: { uPasto: tPasto } }, ALTURA) })); }
  const siembra = (N, geo, o) => { const d = new Float32Array(N * 4), m = new Float32Array(N * 16); for (let i = 0; i < N; i++) { for (let k = 0; k < 4; k++) d[i * 4 + k] = R(); m[i * 16] = m[i * 16 + 5] = m[i * 16 + 10] = m[i * 16 + 15] = 1; } const M = mat({ side: 'double', cast: false, ...o, uniforms: { uFoco: foco, uAltoH: o.h, ...o.uniforms } }, ALTURA); root.add(E.obj({ geo: E.geo(geo), mat: M, instances: m, inst: d, bounds: [0, 0, 0, 1e5], cull: false })); return M; };
  // ---- briznas ----
  // mata de nb briznas de m tramos; uv = (azar, altura), uv2 = (lado, medio ancho)
  const mata = (nb, m, rad) => { const p = [], n = [], u = [], l = [], ix = []; for (let b = 0; b < nb; b++) { const a = R() * 6.283, r = Math.sqrt(R()) * rad, x = Math.cos(a) * r, z = Math.sin(a) * r, d = R() * 6.283, le = .15 + R() * .75, h = .45 + R() * .7, w = .0017 + R() * .0023, cx = Math.cos(d), cz = Math.sin(d), t = R(), o = p.length / 3;
    for (let j = 0; j < m; j++) { const k = j / m, f = Math.min(1, (1 - k) * 1.9) * (.7 + .3 * Math.min(1, k * 6)); for (const s of [-1, 1]) { p.push(x + cx * le * k * k * .5, h * k * (1 - .22 * le * k), z + cz * le * k * k * .5); n.push(cx, .3, cz); u.push(t, k); l.push(s, w * f); } if (j) ix.push(o + j * 2 - 2, o + j * 2 - 1, o + j * 2, o + j * 2, o + j * 2 - 1, o + j * 2 + 1); }
    p.push(x + cx * le * .5, h * (1 - .22 * le), z + cz * le * .5); n.push(cx, .3, cz); u.push(t, 1); l.push(0, 0); ix.push(o + m * 2 - 2, o + m * 2 - 1, o + m * 2); } return { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), uv2: new Float32Array(l), index: new Uint16Array(ix) }; };
  const ANCHO = 'q.xz+=vec2(-aNrm.z,aNrm.x)*aUV2.x*aUV2.y*(1.+distance(r,uCam.xz)*.16);';
  siembra(12000, mata(8, 3, .2), { name: 'pilar-hierba', h: .24, vert: PLANTA(['', '', '', '1.6,3.2', '', ANCHO]), surf: HOJA });
  // corro de briznas finas que va con la cámara; solo sale cuando está a menos de 2,5 m del suelo
  siembra(9000, mata(6, 6, .07), { name: 'pilar-hierba-cerca', h: .22, vert: PLANTA(['', '', '', '.10,.26', 'viva*=smoothstep(2.5,1.6,uCam.y-alto(uCam.xz));', ANCHO]), surf: HOJA });
  // ---- matas fotografiadas ----
  { const p = [], n = [], u = [], ix = []; for (let c = 0; c < 3; c++) { const a = c * 1.047 + .3, x = Math.cos(a) * .4, z = Math.sin(a) * .4, o = p.length / 3; p.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z); for (let k = 0; k < 4; k++) n.push(-z * 2, .3, x * 2); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    siembra(7000, { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), index: new Uint16Array(ix) }, { name: 'pilar-matas', h: .27, alphaTest: .4, uniforms: { uMatas: tMatas }, vert: PLANTA(['out vec2 vC;', 'vC=vec2((floor(iData.w*3.999)+(iData.z>.5?1.-aUV.x:aUV.x))*.25,clamp(1.-aUV.y,.006,.994)*.25);', 'viva*=mix(1.,.5,smoothstep(9.,24.,distance(vec3(r.x,-5.6,r.y),uCam)));', '1.4,2.8']), surf: CARTA }); }
  // ---- cañas de la ribera, pegadas al objetivo: tapan la basílica al arrancar el galope y se acaban de golpe ----
  { const p = [], n = [], u = [], c = [], ix = [], hoja = (x, y, z, d, l, w, cae, t, a) => { const cx = Math.cos(d), cz = Math.sin(d), o = p.length / 3; for (const [k, f] of [[0, .7], [.35, 1], [.7, .7], [1, .05]]) for (const s of [-1, 1]) { p.push(x + cx * l * k * cae - cz * w * f * s, y + l * k * (1 - cae * k * .75), z + cz * l * k * cae + cx * w * f * s); n.push(cx, .4, cz); u.push(t, k); c.push(a * 255, 0, 0, 255); } for (let k = 0; k < 3; k++) { const q = o + k * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } };
    for (let i = 0; i < 620; i++) { const k = R(), x = lerp(-99.5, -87, k), z = lerp(-206.4, -209.2, k) + (R() - .5) * 1.7, y = height(x, z) - .05, h = 2.2 + R() * 1.7, t = R(), d = R() * 6.283; if (k > .84 && R() < (k - .84) * 5) continue; hoja(x, y, z, d, h, .011, .05 + R() * .1, t, 0); for (let j = 0; j < 7; j++) { const q = .18 + j * .115; hoja(x + Math.cos(d) * h * q * .08, y + h * q, z + Math.sin(d) * h * q * .08, d + j * 2.6 + R(), .45 + R() * .35, .020, .55 + R() * .3, t, q); } }
    root.add(E.obj({ geo: E.geo({ position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), color: new Uint8Array(c), index: new Uint32Array(ix) }), mat: mat({ name: 'pilar-canas', side: 'double', cast: false, vert: CANA_V, surf: HOJA }, ALTURA) })); }
  return { root, height, foco };
}
