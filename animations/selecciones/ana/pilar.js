// El Pilar de Zaragoza visto desde el Ebro. La basílica la hornea tools/ana_pilar.py; río, paseo, puente de Piedra y manzanas siguen la ortofoto PNOA.
// Metros, Y arriba, origen en el centro de la basílica: x = eje largo hacia la Seo, z = hacia la plaza (el río queda en -z). Alturas estimadas.
import { clamp, lerp, smooth, rng, wobble } from '../engine/math.js';
import { sphere } from '../engine/shapes.js';
import { arbol } from './arbol.js';
import { buildPrado } from './prado.js';

const URL_ = { pilar: new URL('../assets/ana-pilar.pack', import.meta.url).href, cielo: new URL('../assets/ana-cielo.webp', import.meta.url).href };
const bitmap = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('falta ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const AGUA = -7.2, D0 = 3000, SOL = [3.9, 2.55, 1.36], DS = [-.846, .292, -.446];   // licencia: el sol entra algo más al norte de lo que puede, para dorar la fachada del río
// calles y orillas sobre la foto, como [x, z]
const MURO = [[-900, 330], [-420, 75], [-275, 6], [-90, -50], [0, -53], [70, -55], [210, -49], [450, -56], [900, -120]], SUR = [[-900, 320], [-420, 68], [-275, 1], [-150, -36], [-90, -57], [-50, -68], [0, -73], [50, -80], [95, -91], [130, -80], [205, -70], [300, -76], [450, -92], [900, -160]], NORTE = [[-900, 110], [-350, -104], [-250, -145], [-150, -176], [-50, -196], [0, -206], [100, -235], [180, -265], [260, -278], [330, -252], [450, -276], [900, -340]];
const en = (L, x) => { for (let i = 1; i < L.length; i++) if (x <= L[i][0]) { const [a, b] = [L[i - 1], L[i]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1)); } return L[L.length - 1][1]; };

const COMUN = `
uniform sampler2D uCielo; uniform vec3 uSolD,uSolC,uSolP;
vec3 cieloEn(vec3 d,float lod){ float az=atan(d.x,-d.z)-atan(uSolD.x,-uSolD.z); float g=mod(az-2.0594885+3.1415927,6.2831853)-3.1415927,b=abs(g); g=.5+sign(g)*(b<1.3962634?b*.26857:.375+(b-1.3962634)*.0716197); float el=asin(clamp(d.y,-1.,1.)),v=el<.6981317?1.-(el+.0698132)*.976684:(1.5707963-el)*.286479; vec3 t=textureLod(uCielo,vec2(g,clamp(v,.002,.99)),lod).rgb; return t*t*mix(1.6,3.,smoothstep(.0,.9,dot(d,uSolD)))*vec3(.88,1.,1.08); }
vec3 cielo(vec3 d,float lod){ d.y=abs(d.y); vec3 c=cieloEn(normalize(d+vec3(0.,.03,0.)),lod); float mu=max(dot(d,uSolD),0.); return mix(c,vec3(1.05,.78,.54)+vec3(.9,.45,.15)*pow(mu,6.),smoothstep(.17,0.,d.y)*.6); }
vec3 ambiente(vec3 n){ return mix(vec3(.21,.165,.12),vec3(.34,.42,.60),n.y*.5+.5)+vec3(.34,.21,.11)*max(dot(n,normalize(vec3(uSolD.x,.25,uSolD.z))),0.); }
#ifdef FRAG
vec3 punto(){ vec3 p=vWP;
#ifdef ESPEJO
  p.y=2.*(${AGUA})-p.y;
#endif
  return p; }
vec3 normalV(){ vec3 n=normalize(vN);
#ifdef ESPEJO
  n.y=-n.y;
#endif
  return n; }
// la copia del reflejo se alumbra sola, sin sombras; lo demás lo alumbra el motor, y k quita la caída del foco que hace de sol
void fin(inout Surface s,vec3 a,vec3 n,float ao,float rug){ a=max(a,vec3(.004));
#ifdef ESPEJO
  if(vWP.y>${AGUA}+.05) discard; s.albedo=vec3(0.); s.normal=n; s.emissive=a*(uSolC*max(dot(n,uSolD),0.)*.62*smoothstep(.2,.8,ao)+ambiente(n)*ao*.9);
#else
  vec3 d=uSolP-vWP; float k=dot(d,d)/(${D0}.*${D0}.); s.albedo=a*k; s.normal=n; s.ao=ao/k; s.rough=rug; s.emissive=a*ao*ambiente(n)*.42;
#endif
}
#endif
`;
const ONDA = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float h=max(aPos.y+7.,0.); float w=sin(aPos.y*1.15+uTime*1.7)*.6+sin(aPos.y*2.7-uTime*2.3+aPos.x*.05)*.4; P.x+=w*(.10+h*.006); P.z+=w*(.05+h*.003); }`;
// los huecos van a ras de muro: se adelantan un palmo para que no parpadeen con la cámara lejos y near pequeño
const HUECO = 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ if(aCol.r>.9) P+=N*.14; }';
const BASILICA = `
float hilada(vec2 m,vec2 t,float px,out float h){ float j=floor(m.y/t.y),x=m.x/t.x+.5*mod(j,2.),i=floor(x); h=hash21(vec2(i,j)); vec2 f=vec2(fract(x)*t.x,fract(m.y/t.y)*t.y); f=min(f,t-f); return (1.-smoothstep(.004,.012+px,min(f.x,f.y)))*smoothstep(t.y*.6,t.y*.15,px); }
void surf(inout Surface s){ vec3 p=vOP,n=normalV(); float tipo=vCol.r,tono=vCol.g,filo=vCol.b,ao=vCol.a,rug=.9; vec2 m=vUV*2.6; float px=length(fwidth(m)); vec3 a; float h=.5,l=p.x*n.z-p.z*n.x;
  float man=fbm(vec2(l,p.y)/7.+p.zx*.02),cho=smoothstep(.5,.85,noise(vec2(l*.9,p.y*.12)))*smoothstep(.4,0.,abs(n.y));
  if(tipo<.08){ float j=hilada(m,vec2(.30,.075),px,h); a=mix(vec3(.42,.275,.165),vec3(.54,.385,.245),man)*(.86+.28*mix(.5,h,smoothstep(.09,.02,px)))*(.88+.24*noise(m*1.3)); a=mix(a,vec3(.60,.50,.37),j*.55); a*=1.-.25*cho; }
  else if(tipo<.22){ float j=hilada(m,vec2(1.1,.5),px,h); a=mix(vec3(.52,.435,.315),vec3(.63,.545,.415),man)*(.9+.2*h); a*=1.-.35*j; a*=1.-.34*cho; }
  else if(tipo<.38){ float v=fract(p.x/.24),u=fract(p.z/.42),q=smoothstep(.20,.04,px); h=hash21(floor(vec2(p.x/.24,p.z/.42))); a=mix(vec3(.50,.33,.19),vec3(.64,.47,.30),man*.6+h*.4*q)*mix(1.,.55+.6*sin(v*3.14159),q)*mix(1.,.75+.35*u,q); }
  else if(tipo<.52){ // azulejo como en la foto aérea: estrella blanca de ocho puntas y un rombo en cada paño, sobre teselas verdes, azules y amarillas
    float g=vUV.x,y=clamp(vUV.y,0.,1.),c=(fract(g)-.5)*2.,ac=abs(c),w=length(fwidth(vec2(c*.5,y)))*.8+.004; vec2 te=vec2(g*22.,y*40.); h=hash21(floor(te)); float h2=hash21(floor(te)+77.),lej=smoothstep(.35,1.1,length(fwidth(te)));
    vec3 bl=vec3(.70,.67,.58),az=vec3(.055,.135,.34),am=vec3(.60,.39,.09),ve=vec3(.085,.25,.17); float st=mix(.70,.26,ac),e=(y-st)*.92;                       // >0 dentro de la estrella
    float aj=step(.5,fract((floor(te.x)+floor(te.y))*.5)); vec3 den=mix(mix(az,vec3(.30,.38,.44),aj*.75),am,step(.90,h)*.8),fu=mix(ve,mix(am,bl,.25),aj*.62); den=mix(den,mix(az,vec3(.30,.38,.44),.40),lej); fu=mix(fu,mix(ve,am,.36),lej);
    vec3 t=mix(fu,den,smoothstep(-w,w,e)); float ro=ac/.52+abs(y-.33)/.23,rw=w*4.; t=mix(t,bl,smoothstep(1.+rw,1.-rw,ro)); t=mix(t,mix(am,az,step(.5,h2)*.35),smoothstep(.74+rw,.74-rw,ro)); t=mix(t,bl,smoothstep(.36+rw,.36-rw,ro));
    t=mix(t,bl,smoothstep(.030+w,.030-w,abs(e))); t=mix(t,bl,smoothstep(.012+w,.012-w,abs(e-.085))); float zz=abs(fract(g*4.)-.5)*.09; t=mix(t,bl,smoothstep(.012+w,.012-w,abs(y-.045-zz))); t=mix(t,az,smoothstep(.02+w,.02-w,y-.0)); a=mix(t,vec3(.52,.47,.36),smoothstep(.93,.96,ac));
    a*=.84+.30*h; a*=.86+.26*man; rug=.30+.25*h; n=normalize(n+(hash33(vec3(floor(te),3.))-.5)*.07); }
  else if(tipo<.68){ float j=floor(p.y/.34),an=atan(p.z+6.,p.x)*36.; h=hash21(vec2(floor(an+.5*mod(j,2.)),j)); a=mix(vec3(.155,.185,.225),vec3(.255,.285,.32),h*.6+man*.4)*(.72+.4*fract(p.y/.34)); rug=.42; }
  else if(tipo<.85){ a=mix(vec3(.13,.27,.215),vec3(.27,.43,.34),man); a=mix(a,vec3(.12,.10,.07),cho*.55); a*=.85+.3*noise(vec2(l*3.,p.y*.7)); rug=.55; }
  else { vec2 q=vec2(l,p.y); float b=max(smoothstep(.40,.46,abs(fract(q.x/.55)-.5)),smoothstep(.42,.47,abs(fract(q.y/.8)-.5)))*step(p.y,46.),w=length(fwidth(q)); a=mix(vec3(.030,.028,.028),vec3(.10,.085,.065),mix(b*.7,.22*step(p.y,46.),smoothstep(.04,.14,w))); rug=.75; }
  if(tipo<.38){ a=mix(a,a*1.25,filo*filo*.35); a*=mix(vec3(1.),vec3(.80,.78,.76),smoothstep(.55,.85,noise(vec2(l,p.y)/2.7+9.))*.35); a*=mix(.75,1.,smoothstep(-1.,3.,p.y)); }
  fin(s,a,n,ao,rug); }`;
// manzanas, paseo, muro, ribera y puente: el tipo va en vCol.r (décimas), vUV en metros
const CIUDAD = `
void surf(inout Surface s){ vec3 p=punto(),n=normalV(); float t=floor(vCol.r*10.+.5),h=vCol.g,ao=vCol.a,rug=.9; vec2 m=vUV; float px=length(fwidth(m)),q=smoothstep(1.2,.2,px); vec3 a; float man=fbm(p.xz/9.+p.y*.1);
  if(t<.5){ a=h<.35?vec3(.56,.40,.26):h<.6?vec3(.66,.56,.42):h<.8?vec3(.50,.30,.19):vec3(.62,.52,.36); a*=.85+.3*man; vec2 c=vec2(3.1,3.5),i=floor(m/c),f=(fract(m/c)-.5)*c; float r=hash21(i+h*91.); a*=mix(1.,.93+.14*noise(m*vec2(.9,.35)+h*50.),1.)*mix(.72,1.,smoothstep(0.,3.2,m.y)); float v=step(abs(f.x),.55)*step(abs(f.y+.1),1.05)*step(.4,i.y+.5),b=step(abs(f.x),.85)*step(abs(f.y+.1),1.3)*(1.-v); a=mix(a,a*1.22,b*q); a=mix(a,r>.55?vec3(.17,.12,.075):vec3(.03,.032,.036),v*mix(.55,1.,q)); a*=1.-.3*step(abs(f.y+1.35),.09)*q; rug=mix(.9,.35,v*q); }
  else if(t<1.5){ float u=fract(m.x/.26),k=smoothstep(.22,.05,px); a=mix(vec3(.36,.19,.105),vec3(.52,.315,.19),fbm(p.xz/3.)*.8+h*.3)*mix(1.,.55+.6*sin(u*3.14159),k); }
  else if(t<2.5){ a=vec3(.40,.35,.29)*(.8+.4*man); float d=p.z; a*=.9+.2*noise(p.xz*1.7); }
  else if(t<3.5){ float j=floor(m.y/.55); vec2 f=vec2(fract(m.x/1.3+.5*mod(j,2.))*1.3,fract(m.y/.55)*.55); float e=min(min(f.x,1.3-f.x),min(f.y,.55-f.y)); a=mix(vec3(.46,.37,.27),vec3(.58,.48,.35),hash21(vec2(floor(m.x/1.3+.5*mod(j,2.)),j)))*(.75+.4*man); a*=1.-.4*smoothstep(.05,.01,e)*q; a*=1.-.38*smoothstep(.45,.8,noise(vec2(m.x*.8,m.y*.10+3.))); a=mix(a,vec3(.12,.13,.07),smoothstep(-4.,-7.2,p.y)*.6); }
  else if(t<4.5){ a=mix(vec3(.075,.095,.030),vec3(.24,.20,.095),fbm(p.xz/2.3)); a*=.6+.8*noise(p.xz*2.3); a=mix(a,vec3(.33,.28,.20),smoothstep(-6.2,-7.1,p.y)*.7); }
  else if(t<5.5){ a=mix(vec3(.60,.50,.36),mix(vec3(.40,.265,.165),vec3(.50,.37,.24),noise(vec2(m.x*.9,p.y*.5))),step(9.,p.y)*step(.16,fract(p.y/7.3)))*(.85+.3*man); a*=1.-.22*step(9.,p.y)*step(.5,fract((m.x+p.y)*.6))*step(.55,fract(p.y/7.3)); }
  else if(t<6.5){ a=vec3(.13,.22,.18)*(.8+.4*man); }
  else { a=vec3(.025); rug=.3; }
  fin(s,a,n,ao,rug); }`;
const COPA_V = `out vec4 vH; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=iData.z*6.283,c=cos(a),s=sin(a); P=aPos; vec3 q=normalize(aNrm); P.x+=sin(uTime*1.3+aPos.y+iData.z*20.)*.04; vH=vec4(iData.x,iData.y,aCol.g,aCol.r); }`;
const COPA_S = `in vec4 vH; void surf(inout Surface s){ vec3 p=punto(); vec3 n=normalize(vN);
#ifdef ESPEJO
  n.y=-n.y;
#endif
  if(!gl_FrontFacing) n=n; vec3 a; float ao=1.; if(vH.w>.5){ a=vec3(.10,.075,.05); } else { vec2 q=vUV*5.; vec2 i=floor(q),f=fract(q)-.5; float r=hash21(i+vH.x*31.); vec2 o=(hash22(i+vH.x*17.)-.5)*.5; if(length((f-o)*vec2(1.,1.5))>.42*(.6+.6*r)||length(vUV-.5)>.5) discard; a=mix(vec3(.060,.085,.022),vec3(.20,.19,.055),r*.6+vH.x*.5); a=mix(a,vec3(.36,.22,.05),step(.86,vH.y)*.45); ao=mix(.22,1.,vH.z); }
  fin(s,a,n,ao,.8); s.sss=.5; }`;
const AGUA_S = `void surf(inout Surface s){ vec2 p=vWP.xz; vec3 V=normalize(uCam-vWP); float d=length(uCam-vWP),k=smoothstep(700.,40.,d); vec2 w=vec2(uTime*.35,uTime*.12);
  vec2 g=(vec2(noise(p*.35+w),noise(p*.35-w+9.))-.5)*.05+(vec2(noise(p*1.3+w*2.),noise(p*1.3-w*2.+5.))-.5)*.06*k+(vec2(noise(p*vec2(3.7,5.1)+w*4.),noise(p*vec2(3.7,5.1)-w*4.+3.))-.5)*.07*k*k; float bri=smoothstep(.42,.72,fbm(p*vec2(.012,.035)+w*.03)); g*=mix(.35,1.7,bri);
  vec3 n=normalize(vec3(g.x,1.,g.y)); float nv=max(dot(n,V),.02),F=.02+.98*pow(1.-nv,5.); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 fondo=mix(vec3(.030,.040,.032),vec3(.060,.062,.040),noise(p*.02)); vec3 cie=cielo(R,2.);
  float t=.05+.20*bri*F*k; float al=clamp(1.-F*.95+t,0.,1.); s.albedo=vec3(0.); s.emissive=(fondo*(1.-F)+cie*F*t)/max(al,.05); s.alpha=al; }`;
const CIELO_S = `void surf(inout Surface s){ vec3 d=normalize(vOP); vec3 c=cielo(d,0.); float r=acos(clamp(dot(vec3(d.x,abs(d.y),d.z),uSolD),-1.,1.)); c+=vec3(1.,.72,.42)*(40.*smoothstep(.0062,.0046,r)+1.4*exp(-r*r*260.)+.4*exp(-r*7.)); s.emissive=c; s.albedo=vec3(0.); }`;

// ── mallas del entorno: caras sueltas con normal propia ──
function taller() {
  const P = [], N = [], U = [], C = [], I = [];
  const cara = (a, b, c, d, tipo, tono = .5, uv = null, ao = [1, 1, 1, 1], hacia = null) => { let u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); let inv = hacia && n[0] * hacia[0] + n[1] * hacia[1] + n[2] * hacia[2] < 0; if (inv) n = n.map((x) => -x);
    const o = P.length / 3, L = Math.hypot(...u), H = Math.hypot(...v); uv = uv || [[0, 0], [L, 0], [L, H], [0, H]]; [a, b, c, d].forEach((p, i) => { P.push(...p); N.push(...n); U.push(...uv[i]); C.push(tipo * 25.5, tono * 255, 0, ao[i] * 255); }); I.push(...(inv ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3])); };
  // prisma sobre una planta convexa [[x,z]…]; tejado a cuatro aguas si alero > 0
  const casa = (pl, y0, y1, tono, { tipo = 0, tejado = 4, cub = 1 } = {}) => { const n = pl.length, c = [0, 1].map((k) => pl.reduce((s, p) => s + p[k], 0) / n); let x = 0; pl.forEach((p, i) => { const q = pl[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = [(p[0] + q[0]) / 2 - c[0], 0, (p[1] + q[1]) / 2 - c[1]]; cara([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], tipo, tono, [[x, 0], [x + L, 0], [x + L, y1 - y0], [x, y1 - y0]], [.45, .45, 1, 1], m); x += L;
      const e = 1 + 1.4 / Math.hypot(m[0], m[2]), al = (r) => [c[0] + (r[0] - c[0]) * e, y1, c[1] + (r[1] - c[1]) * e], cu = (r) => [c[0] + (r[0] - c[0]) * .38, y1 + tejado, c[1] + (r[1] - c[1]) * .38]; cara(al(p), al(q), cu(q), cu(p), cub, tono, null, [1, 1, 1, 1], [m[0] * .01, 1, m[2] * .01]); if (i === 0) cara(...pl.slice(0, 4).map(cu), cub, tono, null, [1, 1, 1, 1], [0, 1, 0]); }); };
  const rect = (x, z, X, Z) => [[x, z], [X, z], [X, Z], [x, Z]];
  const geo = () => ({ position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), color: new Uint8Array(C.map((v) => clamp(Math.round(v), 0, 255))), index: new Uint32Array(I) });
  return { cara, casa, rect, geo };
}
function entorno() {
  const T = taller(), { cara, casa, rect } = T, R = rng(12), UP = [0, 1, 0];
  // ---- suelo, pretil, muro y ribera ----
  const xs = []; for (let x = -900; x <= 900; x += x > -300 && x < 460 ? 10 : 40) xs.push(x);
  for (let i = 1; i < xs.length; i++) { const a = xs[i - 1], b = xs[i], w = [en(MURO, a), en(MURO, b)], s = [en(SUR, a), en(SUR, b)], uv = (h) => [[a, 0], [b, 0], [b, h], [a, h]], tira = (z0, y0, z1, y1, t, h, hacia) => cara([a, y0, z0[0]], [b, y0, z0[1]], [b, y1, z1[1]], [a, y1, z1[0]], t, .5, uv(h), undefined, hacia), mas = (z, d) => z.map((v) => v + d), F = [0, 0, -1];
    tira(w, 0, [1400, 1400], 0, 2, 50, UP); tira(mas(w, -.05), .95, mas(w, .45), .95, 5, .5, UP); tira(mas(w, .45), 0, mas(w, .45), .95, 3, 1, [0, 0, 1]); tira(mas(w, -.05), -4.6, mas(w, -.05), .95, 3, 5.5, F); tira(s, AGUA - .3, w, -4.4, 4, 10, UP); }
  // ---- edificios que rodean la basílica, por su planta en la foto ----
  casa([[-200, 18], [-90, -20], [-84, 40], [-190, 42]], 0, 15.4, .2); casa(rect(80, -22, 152, 40), 0, 23, .1, { tejado: 5 }); casa(rect(170, 2, 212, 34), 0, 19, .1, { tejado: 5 }); casa(rect(228, -26, 340, 34), 0, 20, .7); casa(rect(262, 40, 320, 96), 0, 24, .1, { tejado: 6 }); casa([[345, -30], [400, -34], [402, 0], [350, 22]], 0, 17, .5); casa([[410, -34], [470, -40], [474, 0], [412, 12]], 0, 18, .9);
  const torre = (x, z, w, h, t) => { let y = 0; for (const [k, H] of [[1, .42], [.88, .2], [.74, .16]]) { const a = w * k / 2; casa(rect(x - a, z - a, x + a, z + a), y, y + h * H, t, { tipo: 5, tejado: .6, cub: 5 }); y += h * H; cara([x - a * .4, y - h * .12, z - a - .06], [x + a * .4, y - h * .12, z - a - .06], [x + a * .4, y - h * .03, z - a - .06], [x - a * .4, y - h * .03, z - a - .06], 9, 0, null, undefined, [0, 0, -1]); cara([x - a - .06, y - h * .12, z - a * .4], [x - a - .06, y - h * .12, z + a * .4], [x - a - .06, y - h * .03, z + a * .4], [x - a - .06, y - h * .03, z - a * .4], 9, 0, null, undefined, [-1, 0, 0]); } // remate: tambor octogonal, bulbo de cobre y aguja
    const oct = (r0, y0, r1, y1, tipo) => { for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, b = a + Math.PI / 4, p = (g, r, Y) => [x + Math.sin(g) * r, y + Y * h, z + Math.cos(g) * r], m = (a + b) / 2; cara(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), tipo, t, null, undefined, [Math.sin(m), r0 > r1 ? .3 : -.1, Math.cos(m)]); } }, k = w * .5;
    for (const [r0, y0, r1, y1, tipo] of [[k * .74, 0, k * .74, .012, 5], [k * .52, .01, k * .52, .075, 5], [k * .62, .07, k * .62, .085, 5], [k * .60, .085, k * .50, .115, 6], [k * .50, .115, k * .26, .15, 6], [k * .22, .15, k * .22, .175, 5], [k * .27, .175, k * .15, .20, 6], [k * .10, .20, .04, .29, 6]]) oct(r0, y0, r1, y1, tipo); };
  torre(262, 58, 12, 88, .5); torre(-420, 260, 11, 66, .4); torre(430, 330, 10, 58, .4); torre(-60, 420, 10, 62, .4);
  for (let z = 88; z < 620; z += 44) for (let x = -760; x < 820; ) { const w = 22 + R() * 30, d = 26 + R() * 12; if (z > en(MURO, x) + 30 && z > en(MURO, x + w) + 30) casa(rect(x, z, x + w, z + d), 0, 15 + R() * 9 + (z > 300 ? R() * 14 : 0), R(), { tejado: 2.5 + R() * 2 }); x += w + (R() < .3 ? 8 : .6); }
  for (let x = 480; x < 860; x += 40) casa(rect(x, en(MURO, x) + 24, x + 36, en(MURO, x) + 60), 0, 16 + R() * 10, R());
  // ---- puente de Piedra: siete arcos entre los tajamares de la foto ----
  const A = [217, -48], B = [189, -284], L = Math.hypot(B[0] - A[0], B[1] - A[1]), e = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], o = [-e[1], e[0]], pil = [0, 21, 56, 98, 128, 163, 198, L], pt = (s, y, l) => [A[0] + e[0] * s + o[0] * l, y, A[1] + e[1] * s + o[1] * l], an = 5.2, alto = (s) => 1.2 + 3.2 * Math.sin(Math.PI * s / L);
  for (let i = 1; i < pil.length; i++) { const a = pil[i - 1] + 2.6, b = pil[i] - 2.6, m = 18, arco = (k) => { const c = k / m * 2 - 1; return AGUA + (alto((a + b) / 2) - 1.6 - AGUA) * Math.sqrt(Math.max(0, 1 - c * c)); };
    for (let k = 0; k < m; k++) { const s0 = lerp(a, b, k / m), s1 = lerp(a, b, (k + 1) / m), y0 = arco(k), y1 = arco(k + 1); for (const l of [-an, an]) cara(pt(s0, y0, l), pt(s1, y1, l), pt(s1, alto(s1) + 1.1, l), pt(s0, alto(s0) + 1.1, l), 3, .5, [[s0, y0], [s1, y1], [s1, alto(s1)], [s0, alto(s0)]], [.8, .8, 1, 1], [o[0] * l, 0, o[1] * l]); cara(pt(s0, y0, -an), pt(s1, y1, -an), pt(s1, y1, an), pt(s0, y0, an), 3, .5, null, [.4, .4, .4, .4], [0, -1, 0]); }
    for (const c of [pil[i - 1], pil[i]]) for (const l of [-an, an]) { cara(pt(c - 2.6, AGUA - 1, l), pt(c + 2.6, AGUA - 1, l), pt(c + 2.6, alto(c) + 1.1, l), pt(c - 2.6, alto(c) + 1.1, l), 3, .5, null, undefined, [o[0] * l, 0, o[1] * l]); const g = Math.sign(l) * 6; for (const d of [-1, 1]) { cara(pt(c + d * 3.4, AGUA - 1, l), pt(c, AGUA - 1, l + g), pt(c, alto(c) - 2.2, l + g * .75), pt(c + d * 3.4, alto(c) - 2.2, l), 3, .5, null, undefined, pt(d, 0, g * .3).map((v, j) => v - [A[0], 0, A[1]][j])); cara(pt(c + d * 3.4, alto(c) - 2.2, l), pt(c, alto(c) - 2.2, l + g * .75), pt(c, alto(c) - .4, l), pt(c, alto(c) - .4, l), 3, .5, null, undefined, UP); } } }
  for (let k = 0; k < 24; k++) { const s0 = k / 24 * L, s1 = (k + 1) / 24 * L; cara(pt(s0, alto(s0) + 1.1, -an), pt(s1, alto(s1) + 1.1, -an), pt(s1, alto(s1) + 1.1, an), pt(s0, alto(s0) + 1.1, an), 2, .5, null, undefined, UP); }
  for (const s of [-3, L + 3]) for (const l of [-6.5, 6.5]) { const [x, , z] = pt(s, 0, l); casa(rect(x - .8, z - .8, x + .8, z + .8), 0, 7, .5, { tipo: 5, tejado: 1.6, cub: 5 }); }
  return T.geo();
}
export async function buildPilar(E) {
  const [PK, bc] = await Promise.all([E.pack(URL_.pilar), bitmap(URL_.cielo)]), root = E.group(), tc = E.tex(bc, { srgb: false }); bc.close?.();
  const solP = DS.map((v) => v * D0), U = { uCielo: tc, uSolD: DS, uSolC: SOL, uSolP: solP }, mat = (o, glsl = '') => E.mat({ ...o, uniforms: { ...U, ...o.uniforms }, glsl: COMUN + glsl });
  const prado = await buildPrado(E, { mat, bitmap, orilla: (x) => en(NORTE, x) }), { height } = prado; root.add(prado.root);
  // cada pieza lleva su copia boca abajo bajo el agua
  const pon = (nombre, geo, o, ex = {}, vert = o.vert) => { root.add(E.obj({ geo, mat: mat({ name: nombre, ...o, vert }), ...ex })); root.add(E.obj({ geo, mat: mat({ name: nombre + '-reflejo', ...o, vert: o.vert || ONDA, unlit: true, cast: false, receive: false, side: 'double', defines: { ESPEJO: 1 } }), ...ex, pos: [0, 2 * AGUA, 0], scale: [1, -1, 1], order: 1 })); };
  pon('pilar', PK.geo.pilar, { surf: BASILICA }, {}, HUECO); pon('pilar-ciudad', E.geo(entorno()), { surf: CIUDAD });
  { const R = rng(9), M = [], D = [], p = (x, y, z, h, k = 1) => { const a = R() * 6.283, c = Math.cos(a), s = Math.sin(a), w = h * k * (.8 + R() * .5); M.push(c * w, 0, -s * w, 0, 0, h, 0, 0, s * w, 0, c * w, 0, x, y, z, 1); D.push(R(), R(), R(), 0); };
    for (let x = -300; x < 440; x += 8.5) if (Math.abs(x - 214) > 9) p(x + R() * 1.5, 0, en(MURO, x) + 3.4, 8 + R() * 3.5);
    for (let x = -260; x < 700; x += 2.1) { const a = en(SUR, x), b = en(MURO, x), k = R(); if (Math.abs(x - 214) < 10 || (x < 60 && x > -45 && R() < .3)) continue; p(x, lerp(AGUA, -4.6, k) - (x > 105 ? .6 : 1.3), lerp(a, b, k * .9), (x > 105 ? 6 : 3.6) * (.6 + R() * .7), 1.5); }
    for (let x = -860; x < -290; x += 9) p(x, -2, en(MURO, x) - 6 + R() * 5, 8 + R() * 6, 1.2); for (let x = 60; x < 860; x += 4.5) { p(x, -5.5, en(NORTE, x) - 5 - R() * 14, 8 + R() * 6, 1.2); }
    // orilla norte: chopos a los lados del prado
    for (let x = -250; x < 60; x += 4.2) if (x < -116 || x > 18) p(x + R() * 2, -7, en(NORTE, x) - 2 - R() * 5, 7 + R() * 6, .8);
    for (let i = 0; i < 9; i++) p(168 + R() * 44, 0, -34 + R() * 16, 13 + R() * 4);
    pon('pilar-arboles', E.geo(arbol()), { surf: COPA_S, vert: COPA_V, side: 'double' }, { instances: new Float32Array(M), inst: new Float32Array(D), bounds: [0, 0, 0, 1e4], cull: false }); }
  { const g = { position: new Float32Array([-1600, 0, -1600, 1600, 0, -1600, 1600, 0, 1600, -1600, 0, 1600]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array(8), index: new Uint16Array([0, 2, 1, 0, 3, 2]) }; root.add(E.obj({ geo: E.geo(g), pos: [0, AGUA, 0], mat: mat({ name: 'pilar-agua', unlit: true, cast: false, blend: 'alpha', side: 'double', surf: AGUA_S }), cull: false })); }
  root.add(E.obj({ geo: E.geo(sphere(1, 48, 32)), mat: mat({ name: 'pilar-cielo', unlit: true, side: 'double', cast: false, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
#ifdef CAPTURE
    P=uCam+aPos*2700.;
#else
    P=uCam+aPos*26000.;
#endif
    }`, surf: CIELO_S }), order: 60, cull: false, bounds: [0, 0, 0, 1e6] }));

  const kc = (D0 / 100) ** 2, sol = { pos: solP, target: [0, 25, 0], color: SOL.map((c) => c * kc), angle: 10, soft: .25, size: 12, shadow: true, focus: { c: [0, 25, 0], r: 105 }, on: 1 };
  const look = { lights: [sol], points: [], halos: [], fog: { color: [.95, .72, .52], density: .00026, falloff: .008, base: 0 }, ambient: [.02, .025, .035], envSpec: .8, envDiff: .75, clear: [.4, .45, .55], capture: [-60, 20, -130], shadowFocus: sol.focus,
    post: { exposure: .62, bloom: .045, streak: 0, vignette: .24, contrast: .8, sat: 1, tint: [.95, 1, 1.08], lift: [.001, .001, .002], grain: .018, sharpen: .15, contacto: [.45, .8], rebote: .8, aoSombra: .8, pelicula: 1 } };
  const c = { pos: [0, 0, 0], target: [0, 0, 0], fov: 36, roll: 0, focus: 0, aperture: 0, near: .5, far: 60000 }, ease = (k) => k * k * (3 - 2 * k);
  // dron a ras de río que se acerca y sube; en el especial dura 2,1 s, así que recorre poco
  const cams = { rio(u, k) { const e = k * .8 + ease(k) * .2; c.pos[0] = lerp(-196, -172, e); c.pos[1] = lerp(1.5, 8.5, e) + wobble(u * .5, 2) * .25; c.pos[2] = lerp(-163, -166, e); c.target[0] = lerp(8, 10, e); c.target[1] = lerp(34, 37, e); c.target[2] = lerp(-26, -18, e); c.fov = lerp(38.5, 40.5, e); return c; } };
  // ---- el final del especial: el rey llega por el prado y las letras suben a su lado, de espaldas a la basílica ----
  const oro = { pos: [-66, 0, -204], yaw: -2.828 }, sn = Math.sin(oro.yaw), cs = Math.cos(oro.yaw); oro.pos[1] = height(oro.pos[0], oro.pos[2]) - .12;
  // punto en metros de las letras (x hacia la derecha de quien las lee, z hacia quien las lee) → mundo
  oro.mundo = (a, b) => { const x = a[0], y = a[1], z = a[2]; b[0] = x * cs + z * sn + oro.pos[0]; b[1] = y + oro.pos[1]; b[2] = -x * sn + z * cs + oro.pos[2]; return b; };
  const META = oro.mundo([7.2, 0, -1.2], [0, 0, 0]), VA = 12, TF = 2.1, TP = 2.9, LG = VA * (TF + (TP - TF) / 2), DX = .9806, DZ = -.1961;
  // v = segundos desde que empieza el plano; frena (0..1) de TF a TP y se queda parado en META
  const spots = { oro, galope(v, o) { const w = clamp((v - TF) / (TP - TF)), s = v < TF ? v * VA : VA * (TF + (TP - TF) * (w - w * w / 2)), l = LG - s; o.pos[0] = META[0] - DX * l; o.pos[2] = META[2] - DZ * l; o.pos[1] = height(o.pos[0], o.pos[2]); o.yaw = Math.atan2(DX, DZ); o.pitch = 0; o.s = s; o.frena = smooth(.45, 1, w); return o; } };
  // la sombra nítida se lleva a donde pasa la acción; el sol se mueve con ella para no cambiar de ángulo
  const apunta = (x, y, z, r) => { const f = sol.focus; f.c[0] = sol.target[0] = x; f.c[1] = sol.target[1] = y; f.c[2] = sol.target[2] = z; f.r = r; for (let i = 0; i < 3; i++) solP[i] = f.c[i] + DS[i] * D0; };
  const siembra = (x, z, lx, lz = lx) => { prado.foco[0] = x; prado.foco[1] = z; prado.foco[2] = lx; prado.foco[3] = lz; };
  const g0 = { pos: [0, 0, 0] };
  { const rio = cams.rio; cams.rio = (u, k) => { c.near = .5; c.focus = c.aperture = c.roll = 0; apunta(0, 25, 0, 105); return rio(u, k); }; }
  Object.assign(cams, {
    // el rey entra por la derecha, sale de detrás de las cañas (1,1 s) y frena (2,1 a 2,9 s); k 0..1 = 3,7 s: la cámara corre con él, baja, con la basílica entera detrás
    llegada(u, k) { const v = k * 3.7, g = spots.galope(v, g0).pos, q = ease(clamp(v / TP)); c.pos[0] = g[0] + lerp(4.6, 2.2, q); c.pos[2] = g[2] - lerp(14.5, 13.2, q); c.pos[1] = height(c.pos[0], c.pos[2]) + lerp(.55, .95, q) + wobble(u * 2.2, 3) * .03 * (1 - q * .7); const a = Math.atan2(-c.pos[0], -c.pos[2]) - .20; c.target[0] = c.pos[0] + Math.sin(a) * 50; c.target[1] = c.pos[1] + 9.4; c.target[2] = c.pos[2] + Math.cos(a) * 50; c.fov = 36; c.focus = Math.hypot(g[0] - c.pos[0], g[2] - c.pos[2]); c.aperture = .007; c.roll = wobble(u * 1.1, 5) * .006; c.near = .05; siembra(g[0] + 3, g[2] - 5, 38, 34); apunta(g[0], g[1] + 1.5, g[2], 14); return c; },
  });
  return { root, look, cams, sol, spots, height, siembra, apunta, torres: PK.extras.torres, update() {} };
}
