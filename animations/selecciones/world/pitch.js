// Césped del «Lerelio Arena»: loseta horneada de briznas reales + siega, líneas FIFA, desgaste y rocío en el shader,
// briznas 3D alrededor de la cámara cuando baja, porterías con red que se hincha, banderines y la lona del círculo central.
import { rng, hex } from '../engine/math.js';
import { cylinder, sphere, box, merge, transform, tube } from '../engine/shapes.js';
import { m4, trs } from '../engine/math.js';
import { loadBitmap, buildPeople } from './crowd.js';

const URL_A = new URL('../assets/grass_a.webp', import.meta.url).href, URL_N = new URL('../assets/grass_n.webp', import.meta.url).href;
const TAU = Math.PI * 2, at = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));

// ── Lo que comparten suelo y briznas ─────────────────────────
const FIELD = `
float sdB(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float ring(float d){ return abs(d+.06)-.06; }
// distancia a la línea pintada más cercana (<0 dentro). Medidas reglamentarias, líneas de 12 cm
float lineD(vec2 p){
  vec2 q=abs(p); float d=ring(sdB(p,vec2(52.5,34.)));
  d=min(d,max(q.x-.06,q.y-34.)); d=min(d,ring(length(p)-9.15)); d=min(d,length(p)-.12);
  d=min(d,max(ring(sdB(vec2(q.x-44.25,q.y),vec2(8.25,20.16))),q.x-52.5)); d=min(d,max(ring(sdB(vec2(q.x-49.75,q.y),vec2(2.75,9.16))),q.x-52.5));
  vec2 e=q-vec2(41.5,0.); d=min(d,length(e)-.12); d=min(d,max(ring(length(e)-9.15),q.x-36.));
  vec2 c=q-vec2(52.5,34.); d=min(d,max(ring(length(c)-1.),max(c.x,c.y)));
  // áreas técnicas, a trazos, y marcas de 9,15 m
  if(p.y>34.6){ vec2 a=vec2(q.x-15.,p.y-37.); float r=ring(sdB(a,vec2(6.3,2.))); float s=abs(a.y+2.)<.2?a.x:a.y; d=min(d,max(max(r,abs(fract(s*1.25)-.5)*.8-.2),p.y-38.7)); }
  d=min(d,max(max(abs(q.x-43.35)-.04,q.y-34.75),34.35-q.y)); d=min(d,max(max(abs(q.y-24.85)-.04,q.x-53.25),52.85-q.x));
  return d; }
float grassZone(vec2 p){ return sdB(p,vec2(55.6,36.6)); }          // <0 césped natural
// siega: franjas a lo largo de Z y, más suaves, a lo largo de X. Devuelve hacia dónde está peinada la hierba
vec2 mow(vec2 p){ float a=sin(p.x*3.14159/5.25+1.5708*0.), b=sin(p.y*3.14159/5.667); a=clamp(a*18.+noise(p*3.)*1.2-.6,-1.,1.); b=clamp(b*18.+noise(p*3.+7.)*1.2-.6,-1.,1.); return vec2(b*.45,a); }
float worn(vec2 p){ vec2 q=abs(p); float w=smoothstep(1.,.15,length((q-vec2(50.6,0.))/vec2(2.9,4.6)))*.95; w=max(w,smoothstep(1.,.1,length(q-vec2(41.5,0.))/1.1)*.6); w=max(w,smoothstep(1.,.2,length(p)/1.5)*.45); w=max(w,smoothstep(.9,.2,abs(p.y-34.9)/.8)*step(q.x,50.)*.32); if(w<.004) return 0.;
  float n=fbm(p*1.7)*.65+noise(p*7.)*.35; return clamp(w*1.9*smoothstep(.34,.72,n*.75+w*.35),0.,.85); }
// color del césped visto a lo grande: tono, peinado según desde dónde se mira y zonas gastadas. V = del punto a la cámara
vec3 grassTone(vec2 p,vec3 V){ vec2 m=mow(p); float gr=length(V.xz); float k=dot(-V.xz,m)*(.34+.10*(1.-V.y))+m.y*.05; float big=noise(p*.11+3.)*.62+noise(p*.31+9.)*.38-.5,mid=noise(p*.9)-.5;
  vec3 c=vec3(.050,.128,.026)*(1.+k)*(1.+big*.34+mid*.10); c.r*=1.+big*.35-k*.12; c.b*=1.+k*.25; return c; }
`;
const GROUND = `
void surf(inout Surface s){
  vec2 p=vWP.xz; vec3 T=uCam-vWP; float dist=length(T); vec3 V=T/dist; float zone=grassZone(p); float near=smoothstep(26.,5.,dist);
  // paralaje de un paso: la hierba tapa el suelo al mirarla de lado
  vec2 q=p/1.28; float h0=texture(uGN,q).z; vec2 pp=p-V.xz/max(V.y,.3)*(h0-.30)*.022*near; vec2 u1=pp/1.28, u2=mat2(.829,.559,-.559,.829)*pp/2.17+.37;
  vec3 a1=texture(uGA,u1).rgb, a2=texture(uGA,u2).rgb, n1=texture(uGN,u1).xyz, n2=texture(uGN,u2).xyz; float sw=mix(.5,smoothstep(.35,.65,noise(p*.8)),near); 
  vec3 a=mix(a1,a2,sw), n=mix(n1,n2,sw); float hgt=n.z; vec3 det=a/vec3(.149,.285,.057); det=mix(vec3(dot(det,vec3(.25,.6,.15))),det,.55); det=mix(vec3(1.),det,mix(.55,1.,near));
  vec3 g=grassTone(p,V)*det; float w=worn(p); vec3 soil=vec3(.098,.074,.040)*(.55+.9*hgt+.5*noise(p*23.)); g=mix(g,mix(soil,g*vec3(1.7,1.15,.8),.35),w*smoothstep(.55,.15,hgt-w*.35));
  float rough=mix(.92,.7,near); vec2 xy=(n.xy*2.-1.)*vec2(1.,-1.)*mix(.35,.95,near);
  // césped artificial entre el campo y las vallas; detrás, moqueta oscura
  float syn=smoothstep(-.03,.03,zone+(noise(p*9.)-.5)*.05); float back=smoothstep(-.02,.02,max(abs(p.x)-57.7,abs(p.y)-38.7));
  vec3 tu=vec3(.026,.082,.034)*(.55+.75*dot(a2,vec3(1.6)))*(1.-.35*smoothstep(.03,.0,abs(fract(p.x/4.)-.5)*4.-1.97)); tu=mix(tu,vec3(.020,.026,.034)*(.8+.4*noise(p*60.)),back); g=mix(g,tu,syn); xy*=1.-.6*syn;
  // pintura: agarra en las puntas y se desvanece al suelo
  float d=lineD(p), px=max(fwidth(d),.002); float cov=clamp(.5-(d+(.32-hgt)*.05*near+(noise(p*31.)-.5)*.018*near)/px,0.,1.)*mix(1.,.86,smoothstep(.12,.5,px)); float paint=cov*mix(.93,smoothstep(.02,.26,hgt)*.95,near)*(1.-w*.35);
  g=mix(g,vec3(.78,.80,.76)*mix(.92,.62+.42*hgt,near),paint);
  s.albedo=g; s.normal=normalize(vec3(xy.x,1.,xy.y)+vec3(V.x,0.,V.z)*(1.-V.y)*.62);      // de lado se ven las caras de las briznas, no el suelo
  s.rough=mix(rough,.8,max(syn*.4,paint*.6)); s.ao=mix(1.,.45+.75*min(hgt*1.6,1.),near); s.sheen=.12*near*(1.-paint)*(1.-syn);
  // rocío: gotas que chispean al moverse la cámara
  float dn=smoothstep(9.,1.5,dist)*(1.-syn*.7); if(dn>0.){ vec2 c=floor(p*170.); float r=hash21(c); if(r>.955){ vec2 f=fract(p*170.)-.5; vec3 L=normalize(vec3(hash22(c)-.5,.6).xzy); float tw=pow(max(0.,sin(dot(V,vec3(63.,41.,57.))+r*913.)),14.); s.emissive+=vec3(.95,1.,1.05)*tw*dn*smoothstep(.5,.12,length(f))*2.6*uLit*L.y; } }
}`;

const BLADES = `
vec3 wrapRoot(){ vec2 r=aPos.xz*uB.w+iData.xy; vec2 c=uB.xy; return vec3(c.x+(fract((r.x-c.x)/uB.w)-.5)*uB.w,0.,c.y+(fract((r.y-c.y)/uB.w)-.5)*uB.w); }
`;
const BLADE_VERT = `
out vec4 vB; flat out vec3 vTone;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
  vec3 r=wrapRoot(); float t=aUV.y,sd=aUV.x,h=aCol.r,rn=fract(aCol.g+iData.z),an=fract(aCol.b+iData.w)*6.2832; float D=distance(r.xz,uB.xy)/uB.w;
  float fade=smoothstep(.5,.40,D)*smoothstep(uIn*.72,uIn,D)*step(grassZone(r.xz),0.); vec2 m=mow(r.xz); float w=worn(r.xz); fade*=1.-smoothstep(.25,.7,w+rn*.25);
  float H=mix(.024,.043,h)*fade, wd=mix(.0021,.0037,rn)*uB.z*(1.-t*t*.88); vec2 dir=vec2(cos(an),sin(an)); vec2 lean=dir*mix(.25,.85,rn)+vec2(m.x*.3,m.y)*.55+vec2(sin(uTime*1.7+r.x*2.+r.z),cos(uTime*1.3+r.z*2.))*.05;
  vec2 sdv=vec2(-dir.y,dir.x); vec3 V=normalize(uCam-r); vec2 pv=normalize(vec2(-V.z,V.x)+1e-4); sdv=normalize(mix(sdv,pv*sign(dot(sdv,pv)+1e-4),.55));
  P=r+vec3(lean.x*H*t*t,H*t*(1.-.18*t),lean.y*H*t*t)+vec3(sdv.x,0.,sdv.y)*(sd-.5)*wd; if(fade<=.01) P=vec3(0.,-5.,0.);
  vec3 bn=normalize(vec3(-lean.x*t*1.1,1.,-lean.y*t*1.1)+vec3(sdv.x,0.,sdv.y)*(sd-.5)*.9); N=normalize(mix(vec3(0.,1.,0.),bn,.75)); vB=vec4(t,rn,h,D); vTone=grassTone(r.xz,V); uv=r.xz; }`;
const BLADE_SURF = `
in vec4 vB; flat in vec3 vTone;
void surf(inout Surface s){ vec2 p=vUV; vec3 T=uCam-vWP; vec3 V=normalize(T); vec3 g=vTone; float t=vB.x; g*=mix(.42,1.75,t)*mix(.78,1.25,vB.y); g=mix(g,g*vec3(1.55,1.12,.9),vB.z*.45*t); if(vB.y>.965) g=vec3(.21,.175,.07)*mix(.5,1.,t);
  float d=lineD(p); float k=smoothstep(.012,-.012,d+(vB.y-.5)*.03); g=mix(g,vec3(.80,.82,.78)*mix(.45,1.,t),k*.94*smoothstep(.1,.4,t));
  if(s.normal.y<0.) s.normal=-s.normal; s.normal=normalize(s.normal+vec3(V.x,0.,V.z)*.35);
  s.albedo=g; s.rough=mix(.58,.85,clamp(length(T)*.12,0.,1.)); s.ao=mix(.3,1.,t); s.sheen=.12*smoothstep(6.,1.5,length(T)); }`;

// ── Red ──────────────────────────────────────────────────────
const NET_VERT = `
vec3 net(vec3 p){ vec3 q=p; float free=aCol.r; // 0 = atado al marco
  vec2 w=vec2(sin(uTime*1.1+p.z*1.3+p.y),cos(uTime*.8+p.z*.7)); q.x+=free*(.012*w.x); q.y+=free*.01*w.y;
  float a=uHitP.w; if(a>=0.){ float D=distance(p,uHitP.xyz); float A=(1.-exp(-a*17.))*(.30+.70*exp(-a*1.5))*(1.+.10*sin(a*11.)*exp(-a*2.)); float g=exp(-D*D/(.10+.50*min(a*4.,1.)));
    q+=uHitD.xyz*uHitD.w*A*g*mix(.15,1.,free); q+=normalize(uHitD.xyz+vec3(.001))*sin(D*8.-a*24.)*.085*exp(-a*2.6)*exp(-D*.75)*smoothstep(0.,.06,a)*free; q.y-=A*g*.10*free; }
  return q; }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P=net(aPos); }`;
const NET_SURF = `
void surf(inout Surface s){ vec2 p=vUV/.125; const vec2 H=vec2(1.,1.7320508); vec2 a=mod(p,H)-H*.5,b=mod(p-H*.5,H)-H*.5; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 q=abs(g); float d=(.5-max(dot(q,vec2(.5,.8660254)),q.x))*.125;
  float px=length(fwidth(vUV))*.7071+1e-5, w=.0026; float c=clamp((w+px*.5-d)/px,0.,1.)*min(1.,(2.*w+px*.42)/px); c=mix(c,.13,smoothstep(.35,.9,px/.0625)); s.alpha=c; s.albedo=vec3(.86,.87,.88); s.rough=.45; s.normal=normalize(mix(s.normal,normalize(uCam-vWP),.45)+vec3(0.,.35,0.)); }`;

function netGeo() {         // coordenadas locales: x hacia fuera del campo, z a lo ancho; uv en metros
  const p = [], u = [], c = [], ix = [], W = 3.66, D = 2.05, HT = 2.44;
  const sheet = (nu, nv, f, free) => { const o = p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [q, uv] = f(i / nu, j / nv); p.push(...q); u.push(...uv); c.push(Math.round(255 * free(i / nu, j / nv)), 0, 0, 255); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } };
  const hat = (a, k = 4) => Math.min(1, Math.min(a, 1 - a) * k);
  const back = (a, v) => { const sag = Math.sin(a * Math.PI * 4) ** 2 * .04; return D + .02 + .10 * Math.sin(v * Math.PI) - sag * (1 - v); };
  sheet(56, 22, (a, v) => [[back(a, v), 2.32 * (1 - v) - .05 * Math.sin(a * Math.PI) * (1 - v), (a - .5) * 2 * W], [a * 2 * W, v * 2.32]], (a, v) => hat(a) * Math.min(1, v * 5) * Math.min(1, (1 - v) * 6));       // fondo
  sheet(56, 14, (a, v) => [[v * back(a, 0), HT - .02 - v * .10 - Math.sin(v * Math.PI) * .13 * (.4 + .6 * Math.sin(a * Math.PI)) - .05 * Math.sin(a * Math.PI) * v, (a - .5) * 2 * W], [a * 2 * W, v * D + 5]], (a, v) => hat(a) * hat(v));       // techo
  for (const s of [-1, 1]) sheet(14, 18, (a, v) => [[a * (D + .02 + .10 * Math.sin(v * Math.PI)), (HT - .02 - a * .10) * (1 - v), s * (W + .05 * Math.sin(v * Math.PI) * Math.sin(a * Math.PI))], [a * D + 20, v * 2.35]], (a, v) => hat(a) * hat(v));   // lados
  return { position: new Float32Array(p), uv: new Float32Array(u), color: new Uint8Array(c), index: new Uint16Array(ix) };
}

// ── Lona del círculo central ─────────────────────────────────
function clothCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), B = '#1a5ddc'; x.translate(512, 512);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 520, 0, TAU); x.fill(); x.fillStyle = B; x.beginPath(); x.arc(0, 0, 512, 0, TAU); x.arc(0, 0, 432, 0, TAU, true); x.fill();
  for (let i = 0; i < 12; i++) { x.save(); x.rotate(i / 12 * TAU); x.fillStyle = i % 2 ? '#e7eefb' : '#d6e2fa'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 432, -TAU / 24, TAU / 24); x.fill(); x.restore(); }
  x.fillStyle = '#e01e37'; const r = 26, cross = (w, l) => { x.beginPath(); x.roundRect(-w / 2, -l / 2, w, l, r); x.roundRect(-l / 2, -w / 2, l, w, r); x.fill(); }; x.save(); x.translate(0, -120); cross(112, 330); x.restore();
  x.fillStyle = '#18181b'; x.textAlign = 'center'; x.font = '800 178px "Plus Jakarta Sans", system-ui, sans-serif'; x.fillText('lerelio', 0, 200, 700); x.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif'; x.fillStyle = B; x.fillText('CLÍNICA OFICIAL DE LA PACHANGA', 0, 268, 640);
  x.fillStyle = '#fff'; x.font = '800 50px "Plus Jakarta Sans", system-ui, sans-serif'; const s = 'NOCHE DE SELECCIONES  ✚  NOCHE DE SELECCIONES  ✚  NOCHE DE SELECCIONES  ✚  '; for (let i = 0; i < s.length; i++) { x.save(); x.rotate(i / s.length * TAU); x.fillText(s[i], 0, -455); x.restore(); }
  return c;
}
const CLOTH_VERT = `
vec3 cl(vec2 a){ float r=a.x,th=a.y; float R=r*uR; float t=uTime*uShake.y; float e=smoothstep(.0,1.,r); float amp=uShake.x;
  float hand=1.12+.17*amp*sin(t*7.+mod(floor(th*4.4563+.5),28.)*2.4); float y=mix(.62,hand,pow(r,2.2)); y+=amp*(.24*sin(R*1.9-t*7.+sin(th*3.)*1.3)+.13*sin(R*3.3-t*10.+th*5.))*smoothstep(1.,.75,r)*smoothstep(0.,.25,r+.1)+amp*.10*(noise(vec2(cos(th),sin(th))*R*1.4+t*1.5)-.5); y+=.035*cos(th*28.)*smoothstep(.8,1.,r);
  return vec3(sin(th)*R,max(y,.05),cos(th)*R); }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 a=vec2(aPos.x,aPos.z); P=cl(a); vec2 b=vec2(max(a.x,.02),a.y); vec3 p0=cl(b),A=cl(b+vec2(.012,0.))-p0,B=cl(b+vec2(0.,.03))-p0; N=normalize(cross(A,B)); if(N.y<0.) N=-N; }`;

/**
 * buildPitch(E, { q }) → { root, update, flagCentre, goals, blades }
 *  goals[0] en -X, goals[1] en +X: hit([x,y,z] en mundo, t0, { power, dir }) hincha la red desde t0 (mismo reloj que update); reset() la deja quieta.
 *  flagCentre: grupo con la lona (radio 6,2 m) y sus voluntarios; flagCentre.shake 0..1. Ponlo visible=false cuando estorbe.
 */
export async function buildPitch(E, { q = E.hi === false ? .5 : 1, colors, cloth = true, extras = true } = {}) {
  const [ga, gn] = await Promise.all([loadBitmap(URL_A), loadBitmap(URL_N)]), R = rng(3), root = E.group({});
  const tA = E.tex(ga, { srgb: true, mips: true, wrap: 'repeat', aniso: 16 }), tN = E.tex(gn, { srgb: false, mips: true, wrap: 'repeat', aniso: 8 });

  // suelo
  const gm = E.mat({ name: 'cesped', roughness: .62, cast: false, receive: true, uniforms: { uGA: tA, uGN: tN, uLit: 1 }, glsl: FIELD, surf: GROUND });
  root.add(E.obj({ geo: E.geo({ position: new Float32Array([-61.2, 0, -42.2, -61.2, 0, 42.02, 61.2, 0, 42.02, 61.2, 0, -42.2]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array(8), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }), mat: gm }));

  // briznas: un trozo de 2.400 repetido con desplazamientos, siempre enrollado alrededor de la cámara
  const NB = 2400, NI = Math.round(96 * Math.max(.35, Math.min(1.2, q))), bp = new Float32Array(NB * 15), bu = new Float32Array(NB * 10), bc = new Uint8Array(NB * 20), bi = new Uint16Array(NB * 9);
  for (let i = 0; i < NB; i++) {
    const x = R(), z = R(), c = [R() * 255, R() * 255, R() * 255];
    [[0, 0], [1, 0], [0, .5], [1, .5], [.5, 1]].forEach(([s, t], k) => { const v = i * 5 + k; bp[v * 3] = x; bp[v * 3 + 2] = z; bu[v * 2] = s; bu[v * 2 + 1] = t; bc.set([...c, 255], v * 4); });
    const o = i * 5; bi.set([o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4], i * 9);
  }
  const uB = [0, 0, 1, 6], bm = E.mat({ name: 'briznas', side: 'double', cast: false, receive: true, roughness: .55, uniforms: { uB, uIn: 0 }, glsl: FIELD + '\n#ifdef VERTEX\n' + BLADES + '#endif\n', vert: BLADE_VERT, surf: BLADE_SURF });
  const mats = new Float32Array(16 * NI), bd = new Float32Array(4 * NI); for (let i = 0; i < NI; i++) { mats[i * 16] = mats[i * 16 + 5] = mats[i * 16 + 10] = mats[i * 16 + 15] = 1; bd.set([R() * 40, R() * 40, R(), R()], i * 4); }
  // dos anillos: uno denso junto a la cámara y otro ancho, de briznas más gruesas, que lo funde con la textura
  const bg = E.geo({ position: bp, normal: new Float32Array(NB * 15), uv: bu, color: bc, index: bi }), n1 = Math.round(NI * .62), uF = [0, 0, 1, 20], blades = E.group({});
  const b1 = E.obj({ geo: bg, mat: bm, instances: mats, inst: bd, count: n1, cull: false, order: 1 }), b2 = E.obj({ geo: bg, mat: bm, instances: mats, inst: bd, count: NI - n1, cull: false, order: 1 });
  b1.u = { uB, uIn: 0 }; b2.u = { uB: uF, uIn: .1 }; blades.add(b1, b2); blades.visible = false; root.add(blades);

  // porterías
  const white = E.mat({ name: 'postes', color: [.84, .85, .86], roughness: .22, metalness: 0, surf: 'void surf(inout Surface s){ s.clear=.6; s.albedo*=.93+.07*noise(vWP*9.); s.ao=smoothstep(-.05,.25,vWP.y)*.5+.5; }' }), dark = E.mat({ name: 'soportes', color: [.05, .055, .06], roughness: .45, metalness: .6 });
  const r = .06, H = 2.44, W = 3.66, frame = E.geo(merge([at(cylinder(r, r, H + r * 2, 28), [-r, H / 2 + r, -W - r]), at(cylinder(r, r, H + r * 2, 28), [-r, H / 2 + r, W + r]), at(cylinder(r, r, W * 2 + r * 2, 28), [-r, H + r, 0], [Math.PI / 2, 0, 0])]));
  const back = E.geo(merge([-1, 1].flatMap((s) => [at(cylinder(.035, .035, 2.5, 14), [2.25, 1.25, s * (W + .35)]), at(sphere(.05, 12, 8), [2.25, 2.5, s * (W + .35)]), tube([[2.25, 2.46, s * (W + .35)], [2.12, 2.37, s * W]], .006, 6), tube([[0, .02, s * W], [2.05, .02, s * W]], .016, 8)]).concat([tube([[2.05, .02, -W], [2.05, .02, W]], .016, 8), tube([[2.25, 2.46, -W - .35], [2.10, 2.33, -W], [2.10, 2.27, 0], [2.10, 2.33, W], [2.25, 2.46, W + .35]], .007, 6)])));
  const ng = E.geo(netGeo()), goals = [];
  const nm = E.mat({ name: 'red', blend: 'alpha', side: 'double', depthWrite: false, cast: false, receive: true, roughness: .45, uniforms: { uHitP: [0, 0, 0, -1], uHitD: [1, 0, 0, .75] }, vert: NET_VERT, surf: NET_SURF });
  for (const s of [-1, 1]) {
    const g = E.group({ pos: [s * 52.5, 0, 0], rot: [0, s < 0 ? Math.PI : 0, 0] }), net = E.obj({ geo: ng, mat: nm, order: 1, bounds: [1, 1.2, 0, 5.2] }), P = [0, 0, 0, -1], D = [1, 0, 0, .75]; net.u = { uHitP: P, uHitD: D };
    g.add(E.obj({ geo: frame, mat: white }), E.obj({ geo: back, mat: dark }), net); root.add(g);
    let t0 = null;
    goals.push({ group: g, net, hit(p, t = 0, { power = .8, dir } = {}) { t0 = t; P[0] = (p[0] - s * 52.5) * s; P[1] = p[1]; P[2] = p[2] * s; const d = dir ? [dir[0] * s, dir[1], dir[2] * s] : [1, .05, 0], l = Math.hypot(...d) || 1; D[0] = d[0] / l; D[1] = d[1] / l; D[2] = d[2] / l; D[3] = power; },
      reset() { t0 = null; P[3] = -1; }, update(t) { P[3] = t0 === null || t < t0 ? -1 : t - t0; } });
  }

  // banderines de córner
  const cols = colors || [hex('#ffd21f'), hex('#e01e37')], pole = merge([at(cylinder(.0125, .0125, 1.5, 10), [0, .75, 0]), at(sphere(.022, 10, 6), [0, 1.51, 0])]), pg = E.geo(pole);
  const pm = E.mat({ name: 'banderin-palo', color: [.85, .8, .1], roughness: .4 }), cg = (() => { const p = [], u = [], ix = []; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 10; i++) { p.push(i / 10 * .46, 1.12 + j / 6 * .36, 0); u.push(i / 10, 1 - j / 6); if (i < 10 && j < 6) { const a = j * 11 + i; ix.push(a, a + 1, a + 12, a, a + 12, a + 11); } } return E.geo({ position: new Float32Array(p), uv: new Float32Array(u), index: new Uint16Array(ix) }); })();
  const cm = E.mat({ name: 'banderin', side: 'double', roughness: .6, uniforms: { uA: cols[0], uC: cols[1], uPh: 0 }, vert: `vec3 bf(vec3 p){ float w=p.x/.46; p.z+=sin(w*7.-uTime*9.+uPh)*.05*w+sin(w*13.-uTime*14.+uPh*2.+p.y*4.)*.018*w; p.y-=w*w*.07; p.x*=.95; return p; }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P=bf(aPos); N=normalize(cross(bf(aPos+vec3(.01,0.,0.))-P,bf(aPos+vec3(0.,.01,0.))-P)); }`, surf: `void surf(inout Surface s){ s.albedo=mix(uA,uC,step(1.,vUV.x+vUV.y))*.9; s.sheen=.4; }` });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const g = E.group({ pos: [x * 52.5, 0, z * 34], rot: [0, x * .6 + z * .4, 0] }), f = E.obj({ geo: cg, mat: cm, bounds: [.2, 1.3, 0, .5] }); f.u = { uPh: x * 2.1 + z * 3.7 }; g.add(E.obj({ geo: pg, mat: pm }), f); root.add(g); }

  // lona central con voluntarios
  const flagCentre = E.group({}); flagCentre.shake = 1; let clm = null;
  if (cloth) {
    const nr = 34, na = 112, p = [], u = [], ix = []; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * TAU, k = j / nr; p.push(k, 0, a); u.push(.5 + Math.sin(a) * k * .5, .5 + Math.cos(a) * k * .5); if (j < nr && i < na) { const o = j * (na + 1) + i; ix.push(o, o + na + 1, o + 1, o + 1, o + na + 1, o + na + 2); } }
    clm = E.mat({ name: 'lona', map: E.tex(clothCanvas(), { srgb: true, mips: true, wrap: 'clamp', aniso: 8 }), side: 'double', roughness: .42, cast: true, receive: true, uniforms: { uR: 6.2, uShake: [1, 1] }, vert: CLOTH_VERT, surf: 'void surf(inout Surface s){ s.sheen=.5; s.albedo*=.9; s.emissive=s.albedo*.03; }' });
    flagCentre.add(E.obj({ geo: E.geo({ position: new Float32Array(p), normal: new Float32Array(p.length), uv: new Float32Array(u), index: new Uint16Array(ix) }), mat: clm, bounds: [0, .8, 0, 6.6] }));
    const V = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return { pos: [Math.sin(a) * 6.42, 0, Math.cos(a) * 6.42], yaw: a + Math.PI, seed: i * 2311 + 5 }; });
    flagCentre.add(await buildPeople(E, V, { pose: 2, tint: hex('#1a5ddc'), q, cast: true })); root.add(flagCentre);
  }
  // fotógrafos tras las vallas y personal de pista con chaleco
  if (extras) {
    const ph = [], ph2 = [], st = []; for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const z = (i - 7) * 2.1 + (R() - .5) * .8; if (Math.abs(z) < 3.4) continue; (i % 3 ? ph2 : ph).push({ pos: [s * (59.2 + R() * .5), 0, z], yaw: -s * Math.PI / 2, seed: (R() * 65535) | 0 }); }
    for (let i = 0; i < 22; i++) { const x = (i - 10.5) * 4.6; st.push({ pos: [x, 0, -40.4], yaw: Math.PI + (R() - .5) * .5, seed: (R() * 65535) | 0 }); if (Math.abs(x) > 25) st.push({ pos: [x, 0, 40.4], yaw: (R() - .5) * .5, seed: (R() * 65535) | 0 }); }
    root.add(await buildPeople(E, ph, { pose: 0, tint: hex('#ff7a1a'), q }), await buildPeople(E, ph2, { pose: 7, tint: hex('#ff7a1a'), q }), await buildPeople(E, st, { pose: 1, tint: hex('#d8f01c'), q }));
  }

  const shake = [1, 1];
  return {
    root, flagCentre, goals, blades, mats: { ground: gm, net: nm, cloth: clm },
    update(t, dt, S = {}) {
      gm.u.uLit = S.lights ?? 1; for (const g of goals) g.update(t);
      if (clm) { shake[0] = flagCentre.shake; clm.u.uShake = shake; }
      const c = S.cam, y = c ? c.pos[1] : 9; blades.visible = y < 2.6 && Math.abs(c.pos[0]) < 60 && Math.abs(c.pos[2]) < 41;
      if (blades.visible) {      // cuadro de briznas delante de la cámara: más pequeño y denso cuanto más abajo está
        const dx = c.target[0] - c.pos[0], dz = c.target[2] - c.pos[2], dy = c.target[1] - c.pos[1], l = Math.hypot(dx, dz) || 1, s = 3.2 + Math.min(1, y / 1.6) * 5.5, f = Math.min(s * .42, dy < 0 ? l * (y / Math.max(.05, -dy)) : 99);
        uB[0] = c.pos[0] + dx / l * f; uB[1] = c.pos[2] + dz / l * f; uB[2] = .9 + s * .11; uB[3] = s;
        const S2 = s * 3.4, f2 = f + S2 * .22; uF[0] = c.pos[0] + dx / l * f2; uF[1] = c.pos[2] + dz / l * f2; uF[2] = 2.6 + s * .22; uF[3] = S2;
      }
    },
  };
}
