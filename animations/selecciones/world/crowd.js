// Público del «Lerelio Arena»: unas 50.000 personas. Cada una es una carta que mira a la cámara con una foto horneada
// (15 personas x 8 posturas x 4 vistas, ver tools/bake_crowd.py): color sin luz + normal + máscara de camiseta, así los
// focos les dan de verdad y cada camiseta se tiñe del color de su selección. Todo se anima en la GPU.
import { rng, hex } from '../engine/math.js';
import * as SEATS from './seats.js';
import { tifoTiburon, tifoBalon, pancartas, banderaAleta, LARGAS, CORTAS } from './pancartas.js';

const URL_A = new URL('../assets/crowd_a.webp', import.meta.url).href, URL_N = new URL('../assets/crowd_n.webp', import.meta.url).href;
const { seatPlan, TIERS, SECTIONS, rowY, rowD, ROW, at } = SEATS, TAU = Math.PI * 2;

export async function loadBitmap(url, scale = 1, size = 0) {
  const b = await (await fetch(url)).blob(), o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  if (scale !== 1 && size) { o.resizeWidth = Math.round(size * scale); o.resizeQuality = 'high'; }
  return createImageBitmap(b, o);
}
const cache = new WeakMap();
/** Texturas del público (una sola vez por motor). */
export function crowdTextures(E, q = 1) {
  if (!cache.has(E)) cache.set(E, Promise.all([loadBitmap(URL_A, q < .6 ? .5 : 1, 4096), loadBitmap(URL_N)]).then(([a, n]) => {
    const t = { a: E.tex(a, { srgb: true, mips: true, wrap: 'clamp', aniso: 4 }), n: E.tex(n, { srgb: false, mips: true, wrap: 'clamp', aniso: 2 }) };
    a.close(); n.close(); return t;      // la copia descomprimida ya no hace falta
  }));
  return cache.get(E);
}

// ── Colores ──────────────────────────────────────────────────
const FALLBACK = [['#c60b1e', '#ffc400', '#ffffff'], ['#1f4fd8', '#ffffff', '#e0202a'], ['#0b8a3e', '#ffdf1b', '#1b3f94'], ['#74acdf', '#ffffff', '#f6b40e']];
/** Colores lineales de cada selección: [principal, segundo, tercero]. Admite el país como objeto, `colors` a mano o nada. */
export function teamColors(teams = [], colors) {
  const n = Math.max(teams.length, colors?.length || 0) || 2;
  return Array.from({ length: n }, (_, i) => {
    const t = teams[i], l = colors?.[i] || t?.led || t?.country?.led || FALLBACK[i % FALLBACK.length];
    const c = l.map((x) => (typeof x === 'string' ? hex(x) : x));
    return [c[0], c[1] || [.8, .8, .8], c[2] || c[0]];
  });
}
/** Textura 16x3: columna = equipo, fila = color (en raíz cuadrada, para no perder los oscuros). */
function colorTex(E, cols) {
  const data = new Uint8Array(16 * 3 * 4);
  const put = (C) => { for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) { const c = C[i % C.length][k], o = (k * 16 + i) * 4; for (let j = 0; j < 3; j++) data[o + j] = Math.round(Math.sqrt(Math.min(1, c[j])) * 255); data[o + 3] = 255; } };
  put(cols);
  const src = { width: 16, height: 3, data, format: 'rgba8' }, tex = E.tex(src, { srgb: false, mips: false, filter: 'nearest', wrap: 'clamp' });
  return { tex, set(C) { put(C); tex.update(src); } };
}

// ── Shader de las personas ───────────────────────────────────
// iData = posición de los pies + (giro·65536 + luz·256 + semilla); la luz es cuánto llega a esa fila (seatShade)
export const PEOPLE_GLSL = `
vec3 teamCol(float i,int k){ vec3 c=texelFetch(uTeams,ivec2(int(i),k),0).rgb; return c*c; }
float h1(float s,float k){ return fract(sin(s*12.9898+k*78.233)*43758.5453); }
float teamAt(vec3 p){ float u=.5-atan(p.x,-p.z)/6.2831853; u=fract(u); return min(floor(u*uNTeams),uNTeams-1.); }
`;
const PEOPLE_VERT = `
flat out vec4 vTint; flat out vec4 vTint2; flat out vec4 vVar;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
  vec3 p=iData.xyz; float yaw=floor(iData.w/65536.)/256.*6.2831853, lit=floor(mod(iData.w,65536.)/256.)/255., sd=mod(iData.w,256.)+fract(sin(dot(p.xz,vec2(12.9898,78.233))+p.y)*43758.5453)*911.;
  float r1=h1(sd,1.),r2=h1(sd,2.),r3=h1(sd,3.),r4=h1(sd,4.),r5=h1(sd,5.),r6=h1(sd,6.);
  float person=floor(r1*14.999);
  // ── estado de ánimo: cada uno se anima a su manera y cambia de postura cada pocos segundos ──
  float ultra=smoothstep(56.,64.,abs(p.x))*step(p.y,9.)*step(abs(p.z),30.);
  float slot=floor(uTime/(3.5+3.*r2)+r3*7.), rs=h1(sd+slot*3.7,7.);
  float e=clamp(uHype+(r4-.5)*.45+ultra*.25,0.,1.3), pose, hop=0.;
  float bar=uTime*uBeat; 
  if(uForce>=0.){ pose=uForce; if(pose==8.) pose=rs<.5?2.:3.; }
  else if(e<.22) pose=r5<.72?0.:(rs<.12?7.:1.);
  else if(e<.52){ float c=fract(uTime*(1.7+r2*.7)+r3); pose=rs<.62?(c<.45?2.:3.):rs<.72?7.:rs<.8?6.:rs<.9?1.:0.; }
  else { float c=fract(bar*.5+r3*.35*(1.-ultra)); pose=rs<.12?7.:rs<.2+uScarf*.3+ultra*.12?6.:rs<.34?(fract(uTime*2.1+r3)<.45?2.:3.):(c<.5?4.:5.);
    if(pose>=4.&&pose<7.){ float a=smoothstep(.55,1.,e); hop=abs(sin((bar*.5+r3*.3*(1.-ultra))*3.14159))*(.10+.16*r2)*a; } }
  if(uForce<0.&&rs<uScarf*.75&&r6<.55) pose=6.;
  // ola mexicana
if(uWave.y>0.&&uForce<0.){ float u=fract(.5-atan(p.x,-p.z)/6.2831853), d=fract(u-uWave.x+.5)-.5+(r3-.5)*.012; float w=smoothstep(.060,.022,abs(d))*uWave.y;
    if(w>.3){ pose=4.; hop=max(hop,w*.30); } else if(rs<uWave.y*.8){ pose=abs(d)<.085?1.:0.; hop=0.; } }
  // ── carta ──
  vec3 V=uCam-p-vec3(0.,1.1,0.); float dist=length(V); V/=dist; vec2 Fh=normalize(V.xz+1e-5); vec2 face=vec2(sin(yaw),cos(yaw)); vec3 R=vec3(Fh.y,0.,-Fh.x);
  float c=dot(face,Fh), side=dot(face,R.xz)>=0.?1.:-1.; float view=c>.93?0.:c>.4?1.:c>-.5?2.:3.;
  if(view==0.) side=r6<.5?1.:-1.;
  vec3 F; vec2 cell; vec3 U; float tall=mix(.93,1.06,r5); vec3 q=p;
  if(V.y>.60+r2*.12){ F=V; U=normalize(cross(F,R)); cell=vec2(person*2.+(c>0.?0.:1.),15.); q+=vec3(0.,1.05+hop,0.)+(R*aPos.x*1.2+U*(aPos.y-.5)*2.4)*tall*1.08; }
  else { float k=clamp(V.y*.75,-.35,.45); F=normalize(vec3(Fh.x,0.,Fh.y)+vec3(0.,k,0.)); U=normalize(cross(F,R)); cell=vec2(pose*4.+view,person);
    float sway=sin(uTime*(1.+r2)+r3*6.28)*.035*step(.5,pose)+sin(bar*1.5708+r3*.6)*.05*uScarf*step(5.5,pose);
    q+=vec3(0.,hop-.06,0.)+(R*(aPos.x*1.2+sway*aPos.y*2.)+U*aPos.y*2.4)*tall; }
  P=q; N=F; float ux=side>0.?aUV.x:1.-aUV.x; uv=(cell+vec2(mix(.012,.988,ux),mix(.004,.996,aUV.y)))/vec2(32.,16.);
  // ── ropa ──
  float tm=uTeam>=0.?uTeam:teamAt(p); if(uTeam<0.&&r6>.965) tm=mod(tm+1.,uNTeams);
  vec3 A=teamCol(tm,0),B=teamCol(tm,1),C=teamCol(tm,2),T; float s=h1(sd,8.);
  float fan=uTeam>=0.?1.:mix(.68,.97,ultra);
  if(s<fan*.78) T=A; else if(s<fan*.93) T=B; else if(s<fan) T=C;
  else { float g=h1(sd,9.); T=g<.24?vec3(.018,.02,.026):g<.42?vec3(.03,.045,.10):g<.56?vec3(.22,.22,.23):g<.70?vec3(.62,.61,.58):g<.8?vec3(.09,.035,.03):g<.9?vec3(.07,.085,.05):vec3(.33,.25,.16); }
  T*=mix(.72,1.08,h1(sd,10.)); vTint=vec4(max(T,vec3(.012)),pose); vTint2=vec4(dot(A-B,A-B)<.02?C:B,dist); vVar=vec4(side,mix(.7,1.12,h1(sd,11.)),.15+.85*lit,ultra);
}`;
const PEOPLE_SURF = `
flat in vec4 vTint; flat in vec4 vTint2; flat in vec4 vVar;
void surf(inout Surface s){
  vec4 a=texture(uAtlas,vUV); vec2 px=fwidth(vUV)*vec2(4096.); float lod=max(px.x,px.y); s.alpha=clamp(a.a*(1.+.22*max(log2(max(lod,1.)),0.)),0.,1.); if(s.alpha<.45) discard;
  vec3 n=texture(uNorm,vUV).xyz; vec2 xy=(n.xy*2.-1.)*vec2(vVar.x,1.); vec3 F=normalize(vN),R=normalize(vec3(F.z,0.,-F.x)),U=cross(F,R);
  s.normal=normalize(R*xy.x+U*xy.y+F*sqrt(max(.04,1.-dot(xy,xy))));
  vec2 c=fract(vUV*vec2(32.,16.)); float h=(1.-c.y)*2.4; vec3 al=a.rgb*vVar.y; float m=smoothstep(.3,.7,n.z);
  vec3 tint=vTint.rgb; if(vTint.a==6.&&h>1.74){ float b=step(.5,fract(c.x*7.)); tint=mix(vTint.rgb,vTint2.rgb,b); }
  al=mix(al,tint*min(dot(a.rgb,vec3(.333))*1.75,1.6),m);
  float occ=mix(.34,1.,smoothstep(.15,1.25,h)); al*=.76*vVar.z; s.albedo=al*mix(1.,occ,.7); s.ao=occ; s.rough=.82; s.metal=0.; s.sheen=m*.25; s.sss=(1.-m)*.35;
  s.emissive=al*occ*uFill*(.62+.38*s.normal.y);
  vec3 g=vWP-vec3(sign(vWP.x)*70.,8.,0.); s.emissive+=al*occ*uGlow.rgb*uGlow.w*exp(-dot(g,g)/260.);
}`;

function cardGeo(E) {
  return E.geo({ position: new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) });
}
const idents = (n) => { const m = new Float32Array(n * 16); for (let i = 0; i < n; i++) m[i * 16] = m[i * 16 + 5] = m[i * 16 + 10] = m[i * 16 + 15] = 1; return m; };
const packW = (yaw, seed) => { let y = Math.round((yaw / TAU - Math.floor(yaw / TAU)) * 256) % 256; return y * 65536 + (seed & 65535); };

// luz que llega a una plaza según su grada y su fila (0..255)
function shadeOf(y) {
  if (!SEATS.seatShade) return 255;
  const t = TIERS[y < 11 ? 0 : y < 23 ? 1 : 2]; let k = 0; while (k < t.rows - 1 && rowY(t, k) < y - .05) k++;
  let v; try { v = SEATS.seatShade(t, t.d0 + k * ROW); } catch { v = SEATS.seatShade(t.id, t.d0 + k * ROW); }
  return v >= 0 ? Math.round(255 * Math.min(1, v)) : 255;
}

/**
 * Personas sueltas con el mismo sistema (voluntarios de la lona, fotógrafos…).
 * list: [{ pos:[x,y,z], yaw, seed? }] · pose fija (0 sentado, 1 de pie, 2-3 palmas, 8 alterna, 4-5 brazos arriba, 6 bufanda, 7 móvil) · tint: [r,g,b] de la ropa
 */
export async function buildPeople(E, list, { pose = 1, tint = null, q = 1, cast = false } = {}) {
  const tx = await crowdTextures(E, q), ct = colorTex(E, [tint ? [tint, tint, tint] : FALLBACK[0].map((x) => hex(x))]);
  const mat = E.mat({ name: 'gente', roughness: .8, alphaTest: .45, side: 'double', cast, receive: true,
    uniforms: { uAtlas: tx.a, uNorm: tx.n, uTeams: ct.tex, uNTeams: 1, uTeam: 0, uHype: 0, uScarf: 0, uBeat: 2, uForce: pose, uWave: [0, 0], uFill: [.03, .035, .045], uGlow: [0, 0, 0, 0] },
    glsl: PEOPLE_GLSL, vert: PEOPLE_VERT, surf: PEOPLE_SURF });
  const d = new Float32Array(list.length * 4);
  list.forEach((o, i) => { d.set(o.pos, i * 4); d[i * 4 + 3] = packW(o.yaw || 0, 65280 + ((o.seed ?? i * 37 + 13) & 255)); });
  return E.obj({ geo: cardGeo(E), mat, instances: idents(list.length), inst: d, count: list.length, cull: false });
}

// ── Banderas, tifo, bengalas y flashes ───────────────────────
function flagAtlas(teams, cols) {      // 8 banderas en un lienzo de 1024x512
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  const css = (v) => `rgb(${v.map((k) => Math.round(255 * Math.min(1, k) ** (1 / 2.2))).join(',')})`;
  for (let i = 0; i < 8; i++) {
    const X = (i % 4) * 256, Y = (i >> 2) * 256, t = i % cols.length, ctry = teams[t]?.country;
    x.save(); x.beginPath(); x.rect(X, Y, 256, 256); x.clip();
    if (typeof ctry?.flag === 'function') ctry.flag(x, X, Y, 256, 256);
    else { const [a, b, d] = cols[t], k = i % 2 ? [a, b, a] : [a, d, b]; k.forEach((q, j) => { x.fillStyle = css(q); x.fillRect(X, Y + j * 256 / 3, 256, 86); }); }
    x.restore();
  }
  return c;
}
function flagGeo(E) {                  // tela (color.a=1) + mástil (color.a=0)
  const p = [], u = [], c = [], ix = [], W = 14, H = 7;
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { p.push(i / W, j / H, 0); u.push(i / W, 1 - j / H); c.push(255, 255, 255, 255); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i; ix.push(a, a + 1, a + W + 2, a, a + W + 2, a + W + 1); }
  const o = p.length / 3; for (let k = 0; k <= 1; k++) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; p.push(Math.sin(a), k, Math.cos(a)); u.push(0, 0); c.push(255, 255, 255, 0); }
  for (let i = 0; i < 4; i++) { const a = o + i, b = o + (i + 1) % 4; ix.push(a, b, b + 4, a, b + 4, a + 4); }
  return E.geo({ position: new Float32Array(p), uv: new Float32Array(u), color: new Uint8Array(c), index: new Uint16Array(ix) });
}
const FLAG_VERT = `
flat out float vPole;
vec3 place(vec2 a,float pole,float s,float t){
  float big=mix(mix(1.,2.1,step(.82,h1(s,1.))),1.8,uSolo), ph=h1(s,2.)*6.283, sp=1.5+h1(s,3.)*1.1, am=.25+.75*uHype; float len=1.5*big+.6;
  float sw=sin(t*sp+ph)*.55*am, fw=sin(t*sp*2.+ph)*.22*am+.12; vec3 up=normalize(vec3(sw,1.,fw)); vec3 ri=normalize(cross(up,vec3(0.,0.,1.)));
  if(pole>.5) return up*(a.y*len)+vec3(a.x,0.,0.);
  float dir=-cos(t*sp+ph)>=0.?1.:-1.; float k=clamp(abs(cos(t*sp+ph))*2.,0.,1.); float L=1.35*big, Hh=.9*big;
  float w=a.x; float a1=w*5.-t*7.+ph, a2=w*9.-t*11.+a.y*2.; float dz=(sin(a1)*.13+sin(a2)*.05)*w*big; float droop=mix(.75,.12,k*am+.1)*w*w*Hh;
  vec3 e=normalize(mix(vec3(ri.x*dir,-.55,.25),ri*dir,k));
  return up*(len-Hh+a.y*Hh)+e*w*L*mix(.72,1.,k)+vec3(0.,-droop,dz)+cross(e,up)*dz*.6;
}
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
  float yaw=floor(iData.w/65536.)/256.*6.2831853,s=mod(iData.w,65536.)*.137; mat3 Y=mat3(cos(yaw),0.,-sin(yaw),0.,1.,0.,sin(yaw),0.,cos(yaw));
  float pole=1.-aCol.a; vPole=pole; vec3 q; 
  if(pole>.5){ float r=max(.014,distance(uCam,iData.xyz)*.00035); q=place(vec2(aPos.x*r,aPos.y),1.,s,uTime)+vec3(0.,0.,aPos.z*r); N=Y*aNrm; }
  else { q=place(aPos.xy,0.,s,uTime); vec3 qx=place(aPos.xy+vec2(.05,0.),0.,s,uTime)-q,qy=place(aPos.xy+vec2(0.,.05),0.,s,uTime)-q; N=Y*normalize(cross(qx,qy)); }
  P=iData.xyz+vec3(0.,1.35,0.)+Y*q; float k=mod(teamAt(iData.xyz),8.); uv=(vec2(mod(k,4.),floor(k/4.))+mix(vec2(.01),vec2(.99),aUV))/vec2(4.,2.); if(uSolo>.5) uv=aUV;
}`;
const FLAG_SURF = `
flat in float vPole;
void surf(inout Surface s){ if(vPole>.5){ s.albedo=vec3(.5); s.rough=.4; } else { vec3 a=texture(uFlags,vUV).rgb; s.albedo=a*.9; s.rough=.55; s.sheen=.4; s.emissive=a*uFill*1.2; } }`;

// Pancartas: sábana entre dos palos. iData = pies + (giro·65536 + luz·256 + dibujo·16 + semilla)
function bannerGeo(E) {
  const p = [], u = [], c = [], ix = [], W = 18, H = 3;
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { p.push(i / W - .5, j / H, 0); u.push(i / W, 1 - j / H); c.push(255, 255, 255, 255); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i; ix.push(a, a + 1, a + W + 2, a, a + W + 2, a + W + 1); }
  for (const s of [0, 255]) { const o = p.length / 3; for (let k = 0; k <= 1; k++) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; p.push(Math.sin(a), k, Math.cos(a)); u.push(0, 0); c.push(s, 255, 255, 0); } for (let i = 0; i < 4; i++) { const a = o + i, b = o + (i + 1) % 4; ix.push(a, b, b + 4, a, b + 4, a + 4); } }
  return E.geo({ position: new Float32Array(p), uv: new Float32Array(u), color: new Uint8Array(c), index: new Uint16Array(ix) });
}
const BANNER_VERT = `
flat out float vPole; flat out float vLit;
vec3 pole(float side,float y,float s,float t){ float a=sin(t*(1.3+s*.09)+s*2.+side*1.7)*(.03+.07*uHype); return vec3(side*uSize.x*.5+sin(a)*y,y*cos(a)+max(0.,sin(t*5.2+s*3.+side))*.10*uHype,cos(t*1.1+s+side*2.)*.05*y*(.3+uHype)); }
vec3 cloth(vec2 a,float s,float t){ float y0=uSize.z+a.y*uSize.y; vec3 p=mix(pole(-1.,y0,s,t),pole(1.,y0,s,t),a.x+.5); float m=1.-4.*a.x*a.x;
  p.y-=m*(.05+.05*(1.-a.y)); p.z+=m*(sin(a.x*9.-t*3.1+s)*.09+sin(a.x*17.+t*4.3+a.y*2.+s*2.)*.035); return p; }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
  float w=iData.w,yaw=floor(w/65536.)/256.*6.2831853,low=mod(w,256.),id=floor(low/16.),s=mod(low,16.); vLit=floor(mod(w,65536.)/256.)/255.;
  mat3 Y=mat3(cos(yaw),0.,-sin(yaw),0.,1.,0.,sin(yaw),0.,cos(yaw)); vPole=1.-aCol.a; vec3 q;
  if(vPole>.5){ float r=max(.018,distance(uCam,iData.xyz)*.00035); q=pole(aCol.r*2.-1.,aPos.y*(uSize.y+uSize.z+.06),s,uTime)+vec3(aPos.x*r,0.,aPos.z*r); N=Y*aNrm; }
  else { q=cloth(aPos.xy,s,uTime); vec3 a=cloth(aPos.xy+vec2(.02,0.),s,uTime)-q,b=cloth(aPos.xy+vec2(0.,.1),s,uTime)-q; N=Y*normalize(cross(a,b)); }
  P=iData.xyz+Y*q; uv=(vec2(mod(id,2.),floor(id*.5))+mix(vec2(.004,.02),vec2(.996,.98),aUV))/vec2(2.,uRows);
}`;
const BANNER_SURF = `
flat in float vPole; flat in float vLit;
void surf(inout Surface s){ float l=.2+.8*vLit; if(vPole>.5){ s.albedo=vec3(.42,.27,.14)*l; s.rough=.7; } else { vec3 a=texture(uDib,vUV).rgb*l; if(!gl_FrontFacing) a=mix(a,vec3(.5)*l,.55); s.albedo=a*.85; s.rough=.75; s.sheen=.3; s.emissive=a*uFill*1.2; } }`;

const TIFO_VERT = `
float tierY(float d){ float k=max(0.,(d-uTier.x)/.8); return uTier.y+k*uTier.z+uTier.w*k*(k-1.); }
vec3 tif(vec2 a){ // a.x 0..1 izquierda-derecha · a.y 0 abajo … 1 arriba (se despliega de arriba abajo)
  float o=clamp(uOpen,0.,1.); float y=1.-(1.-a.y)*o; float d=mix(uTB.x,uTB.y,y); float x=(a.x-.5)*uTB.z; float t=uTime;
  float hands=noise(vec2(x*1.15,d*1.2)+vec2(0.,t*.35))*.34+noise(vec2(x*.32-t*.55,d*.4+t*.2))*.62+sin(x*.5-t*2.4+d*.35)*.10*uHype;
  float edge=smoothstep(0.,.05,a.x)*smoothstep(1.,.95,a.x); float roll=(1.-smoothstep(0.,.03,a.y))*(1.-o)*1.1;
  return vec3(-uSide*(x+noise(vec2(d*.7,t*.6))*.12),tierY(d)+1.72+hands*mix(.4,1.,edge)+roll,uSide*(42.+d)); }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 a=vec2(aUV.x,1.-aUV.y); P=tif(a); vec3 X=tif(a+vec2(.004,0.))-P,Y=tif(a+vec2(0.,.008))-P; N=normalize(cross(X,Y)); uv=vec2(aUV.x,aUV.y*clamp(uOpen,0.,1.)); }`;   // el dibujo no se estira: va saliendo

const FLASH_VERT = `
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
  float s=mod(iData.w,65536.)*.137,r=h1(s,1.); float rate=2.5+5.*h1(s,2.); float k=floor(uTime/rate+r*9.),f=fract(uTime/rate+r*9.);
  float fl=(h1(s+k,3.)<uFlash.x)?exp(-f*rate*16.)*step(0.,f):0.; float torch=step(h1(s,4.),uFlash.y)*(.55+.45*sin(uTime*1.3+r*6.28)*sin(uTime*.9+s));
  float I=fl+torch*.24; vec3 p=iData.xyz+vec3(sin(uTime*1.1+s)*.12*uFlash.y,1.62+.35*step(.01,uFlash.y),0.); vec3 V=uCam-p; float d=length(V); V/=d; vec3 R=normalize(cross(vec3(0.,1.,0.),V)),U=cross(V,R);
  float sz=I<.002?0.:max(.22*(fl>.05?2.6:1.),d*.0046); P=p+V*.6+(R*(aPos.x)+U*(aPos.y-.5))*sz; N=vec3(I*min(1.,60./d+.25),h1(s,6.),0.);
}`;
const FLASH_SURF = `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=dot(q,q); float g=exp(-r*9.)*1.4+exp(-abs(q.x)*22.)*exp(-abs(q.y)*3.)*.35+exp(-abs(q.y)*22.)*exp(-abs(q.x)*3.)*.35; s.albedo=vec3(0.); s.emissive=mix(vec3(.80,.90,1.),vec3(1.,.95,.86),vN.y)*46.*abs(vN.x)*g*smoothstep(1.,.5,r); s.alpha=1.; }`;

const FLARE_VERT = `
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float s=mod(iData.w,65536.)*.137; float smoke=step(.5,uKind); vec3 p=iData.xyz+vec3(0.,2.05,0.); vec3 V=normalize(uCam-p); vec3 R=normalize(cross(vec3(0.,1.,0.),V)),U=cross(V,R); float a=h1(s,3.),sz;
  if(smoke>.5){ float life=fract(uTime*.13+a); p+=vec3(sin(s+life*4.)*life*1.7+life*2.2*uWind,life*7.5+sqrt(life)*1.6,cos(s*2.+life*3.)*life*1.2); sz=mix(.7,6.4,sqrt(life)); N=vec3(life,a,1.); float an=a*6.28+life*1.6; vec3 R2=R*cos(an)+U*sin(an); U=cross(V,R2); R=R2; }
  else { sz=mix(1.6,2.3,h1(s+floor(uTime*24.),4.)); p+=vec3(sin(uTime*2.+s)*.25,cos(uTime*1.7+s)*.12,0.); N=vec3(0.,a,0.); }
  P=p+(R*aPos.x+U*(aPos.y-.5))*sz*uOn; }`;
const FLARE_SURF = `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q);
  if(uKind>.5){ float life=vN.x; float n=fbm(vUV*2.6+vN.y*19.+vec2(0.,-uTime*.12)); float d=smoothstep(1.,.15,r+(.5-n)*.9)*smoothstep(0.,.06,life)*(1.-life); s.albedo=vec3(.62); s.alpha=clamp(d*.42*uOn,0.,1.); s.emissive=uCol*(1.-life)*(1.-life)*1.5+vec3(.05); s.rough=1.; s.normal=vec3(0.,1.,0.); }
  else { float n=noise(q*9.+uTime*23.); s.albedo=vec3(0.); s.emissive=(uCol*7.*exp(-r*r*7.)+vec3(1.,.75,.6)*60.*exp(-r*r*190.)+vec3(1.,.6,.4)*9.*exp(-r*15.)*n)*smoothstep(1.,.6,r)*uOn; s.alpha=1.; } }`;

/**
 * buildCrowd(E, { seats, teams, colors, q }) → { root, update, tifo, wave(t), torches, people, flags, flares, setTeams }
 *  S.hype 0..1 manda (sentados → palmas → brazos y saltos). Opcionales en S: scarf 0..1 (bufandas en alto), wave 0..1 (ola), flares 0..1 (bengalas), torches 0..1 (linternas de móvil).
 *  tifo.open 0..1 lo despliega; tifo.mat.u.uMap cambia el dibujo.
 */
export async function buildCrowd(E, { seats, teams = [], colors, q = E.hi === false ? .5 : 1, tifo: tifoOn = true } = {}) {
  const tx = await crowdTextures(E, q), S0 = seats || seatPlan(), n = S0.length / 4, R = rng(11), cols = teamColors(teams, colors), ct = colorTex(E, cols);
  const root = E.group({}), geo = cardGeo(E), nT = cols.length;
  const shared = { uTeams: ct.tex, uNTeams: nT };
  const people = E.mat({ name: 'publico', roughness: .8, alphaTest: .45, side: 'double', cast: false, receive: false,
    uniforms: { ...shared, uAtlas: tx.a, uNorm: tx.n, uTeam: -1, uHype: .5, uScarf: 0, uBeat: 2.4, uForce: -1, uWave: [0, 0], uFill: [.05, .055, .07], uGlow: [1, .16, .05, 0] },
    glsl: PEOPLE_GLSL, vert: PEOPLE_VERT, surf: PEOPLE_SURF });
  // por sectores, para que lo que queda a la espalda de la cámara no cueste nada
  const NS = 14, bin = Array.from({ length: NS }, () => []), keep = Math.round(n * Math.min(1, .55 + .45 * q));
  for (let i = 0; i < keep; i++) { const a = Math.atan2(S0[i * 4], S0[i * 4 + 2]) / TAU + .5; bin[Math.min(NS - 1, (a * NS) | 0)].push(i); }
  for (const b of bin) {
    if (!b.length) continue;
    const d = new Float32Array(b.length * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    b.sort((i, j) => S0[i * 4 + 1] - S0[j * 4 + 1]);
    b.forEach((i, k) => { for (let c = 0; c < 3; c++) { const v = S0[i * 4 + c]; d[k * 4 + c] = v; lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); } d[k * 4 + 3] = packW(S0[i * 4 + 3], shadeOf(S0[i * 4 + 1]) * 256 + ((R() * 256) | 0)); });
    const c = lo.map((v, k) => (v + hi[k]) / 2);
    root.add(E.obj({ geo, mat: people, instances: idents(b.length), inst: d, count: b.length, bounds: [c[0], c[1] + 1, c[2], Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 3] }));
  }
  await E.respira();
  const pick = (N, ok) => { const r = []; for (let i = 0; i < n && r.length < N; i++) { const o = i * 4; if (ok(S0[o], S0[o + 1], S0[o + 2])) r.push(i); } return r; };
  const inst = (ids) => { const d = new Float32Array(ids.length * 4); ids.forEach((i, k) => { d[k * 4] = S0[i * 4]; d[k * 4 + 1] = S0[i * 4 + 1]; d[k * 4 + 2] = S0[i * 4 + 2]; d[k * 4 + 3] = packW(S0[i * 4 + 3], (R() * 65536) | 0); }); return d; };

  await E.respira();
  // banderas: muchas en los fondos, sueltas en el resto
  const fTex = E.tex(flagAtlas(teams, cols), { srgb: true, mips: true, wrap: 'clamp' });
  const ends = pick(Math.round(110 * q), (x, y, z) => Math.abs(x) > 62 && y < 10 && Math.abs(z) < 32), rest = pick(Math.round(120 * q), (x, y, z) => y > 1.5 && !(z < 0 && Math.abs(x) < 33 && y < 12));
  const fm = E.mat({ name: 'banderas', side: 'double', cast: false, receive: false, uniforms: { ...shared, uFlags: fTex, uSolo: 0, uHype: .5, uFill: [.05, .055, .07] }, glsl: PEOPLE_GLSL, vert: FLAG_VERT, surf: FLAG_SURF });
  const fd = inst([...ends, ...rest]), flags = E.obj({ geo: flagGeo(E), mat: fm, instances: idents(fd.length / 4), inst: fd, count: fd.length / 4, cull: false }); root.add(flags);

  await E.respira();
  // banderas negras con la aleta del tiburón, a los lados del tifo y en los fondos
  const am = E.mat({ name: 'banderas-tiburon', side: 'double', cast: false, receive: false, uniforms: { ...shared, uFlags: E.tex(banderaAleta(), { srgb: true, mips: true, wrap: 'clamp' }), uSolo: 1, uHype: .5, uFill: [.05, .055, .07] }, glsl: PEOPLE_GLSL, vert: FLAG_VERT, surf: FLAG_SURF });
  const ad = inst([-34, -25, 25, 36].flatMap((X, i) => pick(1, (x, y, z) => z < 0 && Math.abs(x - X) < 1 && y > 2.5 + i % 2 * 2 && y < 9)).concat([-1, 1].flatMap((k) => [-14, 9].flatMap((Z) => pick(1, (x, y, z) => x * k > 63 && Math.abs(z - Z) < 1 && y > 3 && y < 9)))));
  root.add(E.obj({ geo: flags.geo || flagGeo(E), mat: am, instances: idents(ad.length / 4), inst: ad, count: ad.length / 4, cull: false }));

  await E.respira();
  // pancartas: ORA en un fondo y MUDA en el de enfrente; el resto, repartidas
  const L = [], C = [], put = (list, id, k, t, r) => { const T = TIERS[t], o = at(k / SECTIONS, rowD(T, r) + .25), y = rowY(T, r); list.push([o.x, y, o.z, packW(o.phi + Math.PI, shadeOf(y) * 256 + id * 16 + (list.length * 7 & 15))]); };
  for (const [id, k0] of [[0, 11], [1, 33]]) for (const [k, r] of [[-1.1, 5], [-.36, 9], [.36, 4], [1.1, 8]]) put(L, id, k0 + k, 0, r);
  const ancho = (k, T) => { const a = at((k - .5) / SECTIONS, T.d0), b = at((k + .5) / SECTIONS, T.d0); return Math.hypot(a.x - b.x, a.z - b.z); };   // metros que mide ahí un sector
  const resto = LARGAS.map((_, i) => i).slice(2); let nl = 0, nc = 0;
  for (const [t, ks, rows] of [[0, [2.3, 3.1, 4, 6.5, 8.6, 13.4, 16, 18.2, 19, 25, 25.8, 28, 30.6, 35.4, 38, 40, 41, 41.7], [7, 3, 9, 5]], [1, [3, 7, 10, 13, 17, 20, 22, 24, 27, 31, 34, 38, 41], [3, 7, 5]], [2, [2, 6, 11, 15, 19, 23, 26, 30, 33, 37, 42], [11, 14, 10]]])
    ks.forEach((k, i) => { if (q < .75 && i % 2) return; put(L, resto[(nl++ * 3) % resto.length], k, t, rows[i % rows.length]); if (i % 2 === 0) put(C, nc++ % CORTAS.length, k + 5.4 / ancho(k, TIERS[t]), t, rows[(i + 1) % rows.length]); });
  const bGeo = bannerGeo(E), bMats = []; for (const [list, cortas, dib, size] of [[L, false, LARGAS, [6.6, .84, 1.78]], [C, true, CORTAS, [2.3, 1.15, 1.75]]]) {
    await E.respira();
    const m = E.mat({ name: cortas ? 'pancartas-cortas' : 'pancartas', side: 'double', cast: false, receive: false, uniforms: { uDib: E.tex(pancartas(cortas, rng(5)), { srgb: true, mips: true, wrap: 'clamp', aniso: 8 }), uSize: size, uRows: Math.ceil(dib.length / 2), uHype: .5, uFill: [.05, .055, .07] }, vert: BANNER_VERT, surf: BANNER_SURF });
    root.add(E.obj({ geo: bGeo, mat: m, instances: idents(list.length), inst: new Float32Array(list.flat()), count: list.length, cull: false })); bMats.push(m);
  }
  await E.respira();
  // tifos: el tiburón en la grada baja del fondo (-Z) y el del balón enfrente, en la segunda, para no tapar el túnel
  let tifo = null; const tifos = [];
  if (tifoOn) {
    const gx = 110, gy = 48, p = new Float32Array((gx + 1) * (gy + 1) * 3), u = new Float32Array((gx + 1) * (gy + 1) * 2), ix = [];
    for (let j = 0, k = 0; j <= gy; j++) for (let i = 0; i <= gx; i++, k++) { p[k * 3] = (i / gx - .5) * 40; p[k * 3 + 1] = 5; p[k * 3 + 2] = -50; u[k * 2] = i / gx; u[k * 2 + 1] = j / gy; if (i < gx && j < gy) ix.push(k, k + gx + 1, k + 1, k + 1, k + gx + 1, k + gx + 2); }
    const g = E.geo({ position: p, uv: u, index: new Uint32Array(ix) });
    for (const [dib, side, t, d0, d1, w] of [[tifoTiburon, -1, 0, 1.6, 21.6, 40], [tifoBalon, 1, 1, 20.2, 30.6, 23]]) {
      await E.respira(); const T = TIERS[t], m = E.mat({ name: 'tifo', map: E.tex(dib(), { srgb: true, mips: true, wrap: 'clamp', aniso: 8 }), side: 'double', cast: false, receive: false, roughness: .7,
        uniforms: { uOpen: 0, uHype: .5, uSide: side, uTier: [T.d0, T.y0, T.rise, T.acc / 2], uTB: [d0, d1, w], uFill: [.05, .055, .07] }, vert: TIFO_VERT,
        surf: `void surf(inout Surface s){ vec2 w=vUV*vec2(900.,450.); s.albedo*=.86+.14*noise(vUV*vec2(60.,30.)); s.normal=normalize(s.normal+(vec3(noise(w*.12),noise(w*.12+9.),noise(w*.12+31.))-.5)*.35); s.rough=.6; s.sheen=.35; s.emissive=s.albedo*uFill*(.6+.4*s.normal.y); }` });
      const o = E.obj({ geo: g, mat: m, cull: false }); o.visible = false; root.add(o); tifos.push({ obj: o, mat: m });
    }
    tifo = { ...tifos[0], open: 0, aspect: 40 / 21.5 };
  }

  await E.respira();
  // flashes y linternas
  const fl = inst(pick(Math.round(2600 * Math.max(.4, q)), () => true));
  const flashM = E.mat({ name: 'flashes', blend: 'add', side: 'double', depthWrite: false, cast: false, unlit: true, uniforms: { ...shared, uFlash: [0, 0] }, glsl: PEOPLE_GLSL, vert: FLASH_VERT, surf: FLASH_SURF });
  const flashes = E.obj({ geo, mat: flashM, instances: idents(fl.length / 4), inst: fl, count: fl.length / 4, cull: false, order: 5 }); root.add(flashes);

  await E.respira();
  // bengalas y humo en los dos fondos
  const seeds = []; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) seeds.push([s * (65 + (i % 3) * 3.1), 0, (i - 3) * 5.2 + R() * 2]);
  for (const s of seeds) { const d = Math.abs(s[0]) - 61; s[1] = rowY(TIERS[0], Math.max(0, Math.round((d - TIERS[0].d0) / .8))); }
  const mk = (kind, per) => { const d = new Float32Array(seeds.length * per * 4); seeds.forEach((s, i) => { for (let k = 0; k < per; k++) d.set([s[0], s[1], s[2], (((i * 4099 + k * 7001) & 65535))], (i * per + k) * 4); });
    const m = E.mat({ name: kind ? 'humo' : 'bengalas', blend: kind ? 'alpha' : 'add', side: 'double', depthWrite: false, cast: false, receive: false, unlit: !kind, uniforms: { ...shared, uKind: kind, uOn: 0, uWind: .6, uCol: [1, .13, .035] }, glsl: PEOPLE_GLSL, vert: FLARE_VERT, surf: FLARE_SURF });
    const o = E.obj({ geo, mat: m, instances: idents(d.length / 4), inst: d, count: d.length / 4, cull: false, order: kind ? 3 : 4 }); o.visible = false; root.add(o); return { o, m }; };
  const smoke = mk(1, Math.round(9 * Math.max(.5, q))), flare = mk(0, 1);

  const fill = [0, 0, 0], waveU = [0, 0], flashU = [0, 0], glow = [1, .16, .05, 0];
  let lastLed = null;
  const api = {
    root, tifo, people, flags, flares: flare.m, smoke: smoke.m,
    setTeams(t, c) { const C = teamColors(t, c); ct.set(C); people.u.uNTeams = fm.u.uNTeams = C.length; fTex.update(flagAtlas(t || [], C)); },
    update(t, dt, S = {}) {
      const L = S.lights ?? 1, h = S.hype ?? .5, pu = people.u;
      const f = .012 + .075 * L; fill[0] = f; fill[1] = f * 1.03; fill[2] = f * 1.12;
      pu.uHype = h; pu.uFill = fill; pu.uScarf = S.scarf ?? 0; for (const m of [fm, am, ...bMats]) { m.u.uHype = h; m.u.uFill = fill; }
      const w = S.wave ?? 0; waveU[0] = (t / 13) % 1; waveU[1] = w; pu.uWave = waveU;
      const fr = S.flares ?? Math.max(0, (h - .72) * 3.6), on = Math.min(1, fr); smoke.o.visible = flare.o.visible = on > .01; smoke.m.u.uOn = flare.m.u.uOn = on;
      glow[3] = on * (.5 + .12 * Math.sin(t * 31) + .08 * Math.sin(t * 47.3)); pu.uGlow = glow;
      flashU[0] = Math.min(1, .05 + h * h * .75) * (S.flash ?? 1); flashU[1] = S.torches ?? Math.max(0, .55 - L * 1.6); flashM.u.uFlash = flashU;
      if (tifo) { const o = tifo.open; for (const k of tifos) { k.obj.visible = o > .004; k.mat.u.uOpen = o; k.mat.u.uHype = h; k.mat.u.uFill = fill; } }
      if (!teams.length && S.led && S.led !== lastLed && !colors) { lastLed = S.led; const C = S.led.map((c) => [c, [.75, .75, .75], c]); ct.set(C); fTex.update(flagAtlas([], C)); pu.uNTeams = fm.u.uNTeams = C.length; }
    },
  };
  return api;
}
