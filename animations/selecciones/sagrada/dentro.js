// La nave de la Sagrada Familia por dentro. Malla, vidrieras y luz indirecta las hornea tools/sagrada_dentro.py; aquí se ponen el sol directo
// (el shader mira qué trozo de vidriera cruza cada rayo, así las manchas de color caen donde toca), los rayos en el aire, el reflejo del suelo,
// la puerta que revientan los coches y las luces de feria. Metros, Y arriba, origen en el crucero, +Z hacia la Gloria, +X hacia el Nacimiento.
//
//   const N = await buildDentro(E, { q });   E.scene.add(N.root);
//   N.look      luces, niebla, entorno y revelado. rompe y feria cambian en vivo las luces, ambient y fog (se asignan una vez) y también post.exposure: copia N.look.post.exposure a E.post en cada fotograma
//   N.captura   punto desde el que conviene hacer E.captureEnv (reflejos de los coches y de la gente)
//   N.rompe(k)  la puerta de la Gloria: 0 cerrada, 1 con los trozos ya en el suelo. Un paso de 0 a 1 en 1,8 s queda natural. El golpe es en k = 0
//   N.feria(k)  0 tarde de verdad, 1 feria: bajan las guirnaldas y la bola de espejos y el sol casi se va
//   N.camaras   encuadres probados, como (u 0–1) → { pos, target, fov }
//   N.update(t, dt)
import { m4, trs, mulM, clamp, lerp, smooth, rng, easeOut } from '../engine/math.js';
import { card, sphere, torus, tube, merge, extrude, cylinder, transform } from '../engine/shapes.js';
import { puffs } from '../world/fx.js';

const URLS = { pack: new URL('../assets/sagrada-dentro.pack', import.meta.url).href, vidrio: new URL('../assets/sagrada-vidrio.webp', import.meta.url).href, luz: new URL('../assets/sagrada-luz.webp', import.meta.url).href };
const bitmap = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('falta ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; }, v3 = (a) => `vec3(${a.map(f).join(',')})`;
const BOLA = [0, 13.2, 30], PUERTA = [5.2, 6.4, 48], D0 = 3000;
const TEXTO = 'PARE NOSTRE QUE ESTEU EN EL CEL SIGUI SANTIFICAT EL VOSTRE NOM VINGUI A NOSALTRES EL VOSTRE REGNE FACI’S LA VOSTRA VOLUNTAT AIXÍ A LA TERRA COM ES FA EN EL CEL EL NOSTRE PA DE CADA DIA DONEU-NOS SENYOR EL DIA D’AVUI ';

// ---- GLSL común ----
const comun = (X) => `
uniform sampler2D uVidrio; uniform float uFeria,uPuerta;
const vec3 SOL=${v3(X.sol)};
vec4 reg(int k){ return k==0?vec4(0.,0.,1.,${f(976 / 4096)}):k==1?vec4(0.,${f(976 / 4096)},1.,${f(976 / 4096)}):k==2?vec4(0.,${f(1952 / 4096)},1.,.125):vec4(0.,${f(2464 / 4096)},1.,.125); }
// vidriera lateral: a = metros desde z=-15, y = altura; k: 0 Pasión, 1 Nacimiento, 2 y 3 las altas
vec3 vidrio(int k,float a,float y,float lod){ vec4 r=reg(k); vec2 q=k<2?vec2(a/63.,1.-y/30.):vec2(a/63.,1.-(y-30.25)/15.75); if(q.x<0.||q.x>1.||q.y<.002||q.y>.998) return vec3(0.); return textureLod(uVidrio,r.xy+q*r.zw,lod).rgb; }
vec3 gloria(float x,float y,float lod){ vec2 q=vec2((23.-x)/46.,1.-y/46.); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return vec3(0.); return textureLod(uVidrio,vec2(q.x*.5,${f(2976 / 4096)}+q.y*.25),lod).rgb; }
// color del sol en un punto: qué cristal cruza el rayo. El disco del sol difumina la mancha con la distancia
vec3 cristal(vec3 p,float mas){ float t=(-8.66-p.x)/SOL.x,y=p.y+t*SOL.y; if(p.x>-8.6&&y>30.6) return vidrio(2,p.z+t*SOL.z+15.,y,log2(1.+t*.30)+mas); t=(-23.-p.x)/SOL.x; return vidrio(0,p.z+t*SOL.z+15.,p.y+t*SOL.y,log2(1.+t*.30)+mas); }
`;
const LUZ_V = (X) => `
#ifdef VERTEX
uniform sampler2D uLuz; out vec3 vLuz; out vec3 vFer;
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){
#ifndef DEPTH
  int i=int(iData.x+.5)+gl_VertexID; ivec2 c=ivec2(i%${X.W},i/${X.W}); vec3 a=texelFetch(uLuz,c,0).rgb,b=texelFetch(uLuz,c+ivec2(0,${X.H}),0).rgb; vLuz=a*a*${f(X.lmax)}; vFer=b*b*${f(X.lmax)};
#endif
}
#endif
`;
const FERIA_G = (X) => `
const vec3 FC[5]=vec3[5](${X.feria.map(v3).join(',')});
// bola de espejos: motas que giran por toda la nave
vec3 motas(vec3 p,vec3 n){ vec3 d=p-${v3(BOLA)}; float L=length(d); d/=L; float a=atan(d.x,d.z)/6.28318+uTime*.035,b=asin(clamp(d.y,-1.,1.))/3.14159+.5; float fi=floor(b*22.),m=max(floor(44.*cos((b-.5)*3.14159)),3.); vec2 q=vec2(a*m,b*22.),i=vec2(floor(q.x),fi),g=fract(q)-.5; float h=hash21(vec2(mod(i.x,m),fi)); float r=length(g*vec2(1.,.9)); return FC[int(h*4.99)]*smoothstep(.20,.10,r)*step(.35,h)*(3.4/(1.+L*L*.0035))*clamp(.25-dot(n,d),0.,1.); }
vec3 indirecta(vec3 dia,vec3 fer,vec3 p,vec3 n){ vec3 c=mix(vec3(1.06,1.,.90)*lum(dia),dia,.66)*(1.-.88*uFeria);
  if(uFeria>0.) c+=uFeria*(fer*.6*(.85+.15*sin(uTime*5.+p.z*.4))+motas(p,n));
  if(uPuerta>0.){ vec3 L=vec3(clamp(p.x,-2.2,2.2),clamp(p.y,.6,4.6),48.6)-p; float d2=dot(L,L); c+=uPuerta*vec3(2.6,2.1,1.5)*max(dot(n,L)/sqrt(d2)*.95+.05,0.)*clamp((48.3-p.z)*2.,0.,1.)*13./(6.+d2); }
  return c; }
`;
const PIEDRA_S = `
#ifdef FRAG
in vec3 vLuz; in vec3 vFer;
float junta(float x,float a,float px){ float d=min(x,1.-x)*a; return smoothstep(.012+px,.003,d)*clamp(.018/max(px,.004),0.,1.); }
void surf(inout Surface s){
  int t=int(vCol.r*12.75+.5); vec3 p=vWP,n=s.normal; vec2 m=vUV; float px=length(fwidth(p)),cer=smoothstep(.05,.008,px),med=smoothstep(.30,.05,px); vec3 a; float rug=.82,g=vCol.g,b=vCol.b;
  float man=fbm(p*.42),fino=mix(.5,noise(p*34.),cer),gra=mix(.5,noise(p*vec3(13.,9.,13.)),med);
  if(t<=3){       // fuste: tambores de un metro largo, cada uno de su veta
    float al=t==0?.95:t==1?1.05:t==2?.9:1.2,k=vWP.y/al,h=hash21(vec2(floor(k),floor(vInst.x*.013)+float(t)*7.)); float j=junta(fract(k),al,px);
    if(t==0) a=mix(vec3(.47,.375,.265),vec3(.56,.465,.345),h*.7+man*.4); else if(t==1) a=mix(vec3(.33,.325,.32),vec3(.46,.445,.425),h*.7+man*.35); else if(t==2) a=mix(vec3(.135,.137,.145),vec3(.215,.215,.22),h*.6+man*.45); else a=mix(vec3(.285,.155,.125),vec3(.40,.25,.21),h*.6+man*.45);
    float mota=t==0?.12:.34; a*=1.-mota*.5+mota*fino; a*=.93+.14*gra; a*=1.-.10*smoothstep(.55,.85,noise(vec3(p.x*2.6,p.y*.22,p.z*2.6))); a*=mix(.80,1.06,smoothstep(0.,.75,g)); a*=1.-.42*j; a*=mix(.82,1.,smoothstep(0.,1.3,p.y)); rug=t==2||t==3?.55+.2*fino:.62+.2*fino;
    n=normalize(n+(vec3(noise(p*21.),noise(p*21.+9.),noise(p*21.+17.))-.5)*.10*cer);
  } else if(t==5){   // bóveda: hojas de palma plegadas; junto a la garganta, trencadís verde y dorado
    float r=vUV.y,pl=abs(fract(vUV.x)*2.-1.); a=mix(vec3(.62,.575,.49),vec3(.72,.685,.60),man*.8+.1); a*=.95+.1*gra; float ar=smoothstep(.045,.0,min(pl,1.-pl)-px*.1)*med; a*=1.-.10*ar; float hoja=smoothstep(.0,.04,(1.-pl)*.98-smoothstep(.15,2.5,r)*.92-.03)*smoothstep(.02,.10,r);
    vec2 q=vec2(vUV.x*26.,r*9.); float te=hash21(floor(q)); vec2 fq=abs(fract(q)-.5); float bo=mix(1.,smoothstep(.5,.40,max(fq.x,fq.y)),med); vec3 oro=te<.45?vec3(.62,.42,.10):te<.72?vec3(.50,.50,.14):te<.9?vec3(.20,.36,.13):vec3(.70,.60,.38); a=mix(a,mix(a*.7,oro,bo),hoja*.85); rug=mix(.8,.28,hoja*bo); s.metal=0.;
    float cu=fract(r*1.35); a*=1.-.16*junta(cu,.74,px)*(1.-hoja);
  } else if(t==9){ a=vec3(.62,.43,.16)*(.85+.3*man); s.metal=.7; rug=.34; }
  else if(t==8){ a=vec3(.20,.11,.055)*(.7+.6*noise(p*vec3(3.,30.,3.))); rug=.5; }
  else {            // sillares y piedra blanca
    vec2 c=t==6?vec2(1.25,.52):vec2(1.9,.95); float fi=floor(m.y/c.y),x=m.x/c.x+.5*mod(fi,2.),h=hash21(vec2(floor(x),fi)+floor(vInst.x*.01)); float j=max(junta(fract(x),c.x,px),junta(fract(m.y/c.y),c.y,px))*(1.-b);
    a=t==6?mix(vec3(.50,.435,.335),vec3(.62,.555,.45),h*.55+man*.5):mix(vec3(.575,.53,.455),vec3(.655,.615,.54),h*.4+man*.6); a*=.92+.16*gra; a*=.94+.12*fino; a*=1.-.12*smoothstep(.5,.85,noise(vec3(p.x*1.8,p.y*.16,p.z*1.8)))*step(abs(n.y),.5); a*=1.-.38*j; a*=mix(.78,1.,smoothstep(0.,1.6,p.y)); n=normalize(n+(vec3(noise(p*17.),noise(p*17.+9.),noise(p*17.+17.))-.5)*.09*cer);
  }
  s.albedo=a; s.normal=n; s.rough=rug; gAmb=0.; gTinte=cristal(p+n*.05,0.); vec3 e=indirecta(vLuz,vFer,p,n); s.emissive=a*(1.-s.metal*.5)*e; s.ao=clamp(lum(e)*.9,0.,1.);
}
#endif
`;
// suelo de piedra pulida: el reflejo se calcula a mano (paredes, vidrieras, bóveda y cada fuste), más borroso cuanto más lejos está lo reflejado
const SUELO_S = (n) => `
#ifdef FRAG
in vec3 vLuz; in vec3 vFer; uniform vec4 uCols[${n}];
vec3 pared(vec3 q,int k,float lod){ float a=q.z+15.; vec3 v=vidrio(k,a,q.y,lod); vec3 w=k==0?vec3(.10,.065,.04):vec3(.12,.10,.08); return w*(1.-.75*uFeria)+v*(k==0?vec3(3.6,3.0,2.2):vec3(1.35,1.5,1.7))*(1.-.7*uFeria); }
vec3 refleja(vec3 p,vec3 R,float esp,vec3 luz){ float hh=max(length(R.xz),1e-4); vec2 d=R.xz/hh; float tx=(R.x>0.?22.8-p.x:-22.8-p.x)/(abs(R.x)<1e-4?1e-4:R.x),tz=(R.z>0.?48.-p.z:-31.-p.z)/(abs(R.z)<1e-4?1e-4:R.z),ty=30./max(R.y,1e-3); if(abs(p.x+R.x*ty)<8.2) ty=44./max(R.y,1e-3); float t=min(tx,min(tz,ty)); vec3 q=p+R*t,c; float lod=clamp(log2(1.+t*esp*20.),0.,7.);
  if(t==ty) c=vec3(.30,.25,.18)*(1.-.8*uFeria); else if(t==tx) c=pared(q,R.x>0.?1:0,lod); else if(R.z>0.) c=vec3(.085,.065,.045)+gloria(q.x,q.y,max(lod-1.,0.))*1.6+uPuerta*vec3(2.8,2.4,1.9)*smoothstep(2.75+t*esp*2.,2.4-t*esp*2.,abs(q.x)+max(q.y-3.,0.)*max(q.y-3.,0.)*.21); else c=mix(vec3(.16,.115,.07),vec3(.7,.5,.27),smoothstep(4.,26.,q.y))*(1.-.7*uFeria)*(.65+.35*smoothstep(12.,2.,abs(q.x)));
  if(uFeria>0.) c+=uFeria*(.25*vFer+motas(q,-R)*.8);
  float tb=t; for(int i=0;i<${n};i++){ vec4 C=uCols[i]; vec2 o=C.xy-p.xz; float al=dot(o,d); if(al<=0.) continue; float pe=abs(o.x*d.y-o.y*d.x),tt=al/hh,bl=.03+tt*esp; float k=smoothstep(C.z+bl,C.z-bl,pe)*smoothstep(C.w+3.,C.w-1.,R.y*tt+p.y); if(k>0.&&tt<tb+2.){ float lado=clamp((o.x*d.y-o.y*d.x)/C.z*.5+.5,0.,1.); vec3 cc=(C.z>1.1?vec3(.36,.22,.18):C.z>.85?vec3(.19,.19,.2):C.z>.65?vec3(.40,.39,.37):vec3(.52,.43,.32))*(luz*.75+vec3(.05))*mix(1.25,.7,lado); c=mix(c,cc,k); if(k>.6) tb=tt; } }
  return c; }
void surf(inout Surface s){ vec3 p=vWP; float px=length(fwidth(p.xz)),med=smoothstep(.12,.015,px); vec2 c=vec2(1.5,1.5),q=p.xz/c,i=floor(q),g=fract(q); float h=hash21(i),man=fbm(p.xz*.55),ve=fbm(p.xz*vec2(2.1,1.3)+h*30.);
  float eje=smoothstep(.02+px,.0,abs(abs(p.x)-6.0)-.28); vec3 a=mix(vec3(.30,.245,.20),vec3(.40,.335,.275),h*.55+man*.5); a=mix(a,vec3(.235,.165,.135),eje*.75); a*=.74+.18*ve; a*=mix(1.,.92+.16*noise(p.xz*60.),med); float j=max(smoothstep(.007+px,.002,min(g.x,1.-g.x)*c.x),smoothstep(.007+px,.002,min(g.y,1.-g.y)*c.y))*clamp(.012/max(px,.004),0.,1.); a*=1.-.45*j;
  vec3 V=normalize(uCam-p); float ro=.030+.05*smoothstep(.35,.75,man)+.03*h; vec2 ond=(vec2(noise(p.xz*1.9+h*9.),noise(p.xz*1.9+40.))-.5)*.010+(hash22(i)-.5)*.006; vec3 n=normalize(vec3(ond.x,1.,ond.y)); float nv=max(dot(n,V),.02),F=.045+.955*pow(1.-nv,5.); F*=.80*(1.-.7*j)*(.75+.25*ve);
  vec3 e=indirecta(vLuz,vFer,p,vec3(0.,1.,0.)); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 rf=refleja(p,R,ro,e); s.albedo=a*(1.-F); s.normal=n; s.rough=.30; gAmb=0.; gTinte=cristal(p,0.); s.emissive=a*e*(1.-F)+rf*F; s.ao=0.; }
#endif
`;
// cristales: la misma foto que tiñe el sol, encendida por el cielo de detrás; mirando hacia el sol se enciende más
const CRISTAL_S = `void surf(inout Surface s){ vec3 c=texture(uVidrio,vUV).rgb; vec3 d=normalize(vWP-uCam); float k=max(dot(d,SOL),0.); s.albedo=vec3(0.); vec3 L=vCol.rgb*6.; s.emissive=c*L*(1.-.82*uFeria)*(1.+vCol.a*(2.2*pow(k,12.)+16.*pow(k,300.)))*(.92+.16*noise(vWP*7.)); }`;
const CLARA_S = `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q),a=atan(q.y,q.x); if(r>1.) discard; float al=abs(fract(a/6.28318*12.)-.5)*2.; float b=smoothstep(.30,.22,r),e=smoothstep(.12,.3,al*r)*smoothstep(.98,.86,r); s.albedo=vec3(0.); s.emissive=(vec3(1.,.80,.52)*b*9.+mix(vec3(.16,.11,.06),vec3(3.6,3.0,2.2),e)*(1.-b))*(1.-.85*uFeria); }`;
const AIRE_S = (N) => `void surf(inout Surface s){ vec3 rd=vWP-uCam; float L=length(rd); rd/=L; float z=texture(uLinZ,gl_FragCoord.xy*uRes.zw).r,T=min(L,z*L*gl_FragCoord.w); vec3 c=vec3(0.); float dt=T/float(${N}),j=fract(ign(gl_FragCoord.xy)+uFrame*.618034);
  for(int i=0;i<${N};i++){ vec3 p=uCam+rd*dt*(float(i)+j); if(abs(p.x)>22.4) continue; vec3 v=cristal(p,2.7); if(lum(v)<.002) continue; c+=v*solVis1(p); }
  c*=.75+.5*noise(rd*7.+vec3(uTime*.05,-uTime*.03,0.)); float mu=dot(rd,SOL),g=.55,f=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5); s.albedo=vec3(0.); s.emissive=c*dt*f*${v3([17 * .0021, 14.2 * .0021, 10.6 * .0021])}*(1.-uFeria); s.alpha=1.; }`;

// puerta de bronce con letras en relieve
function letras() {
  const c = document.createElement('canvas'); c.width = 832; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 832, 1024); g.fillStyle = '#fff'; let k = 0; const R = rng(9);
  for (let y = 34; y < 1024; y += 40) { let x = -R() * 30; const h = 30 + R() * 14; while (x < 832) { const ch = TEXTO[k++ % TEXTO.length]; g.font = `700 ${h}px Georgia, 'Times New Roman', serif`; if (ch !== ' ') g.fillText(ch, x, y); x += g.measureText(ch).width + 1; } }
  g.fillStyle = '#000'; g.fillRect(412, 0, 8, 1024); return c;
}
const PUERTA_S = `void surf(inout Surface s){ vec3 p=vOP; vec2 q=vUV; float e=.0016,h=texture(uLetras,q).r,hx=texture(uLetras,q+vec2(e,0.)).r-h,hy=texture(uLetras,q+vec2(0.,e)).r-h; float ca=step(.9,vCol.g); h*=ca; float man=fbm(q*9.),pat=smoothstep(.45,.75,fbm(q*vec2(26.,9.))); vec3 a=mix(mix(vec3(.10,.055,.026),vec3(.36,.215,.09),h),vec3(.06,.12,.095),pat*.55*(1.-h)); a=mix(vec3(.42,.27,.12),a,step(.3,vCol.g)); s.albedo=a*(.8+.4*man); s.metal=.85; s.rough=.42+.2*man; if(ca>.5) s.normal=normalize(s.normal-(uDer*hx-vec3(0.,1.,0.)*hy)*1.1); s.emissive=a*vec3(.40,.33,.24)*(1.-.7*uFeria); }`;
const VIVO_S = `void surf(inout Surface s){ float k=.55+.45*sin(uTime*7.+vInst.y); s.albedo=vec3(.02); s.emissive=vInst.w<.5?FC[int(vInst.x+.5)]*(2.+9.*k*k)*uFeria:vec3(.05); }`;

const pausa = () => new Promise((r) => setTimeout(r));      // deja respirar al partido, que sigue en pantalla mientras se monta esto
export async function buildDentro(E, { q = 1 } = {}) {
  const [P, bv, bl] = await Promise.all([E.pack(URLS.pack), bitmap(URLS.vidrio), bitmap(URLS.luz)]), X = P.extras, hi = E.hi && q >= .6;
  const tV = E.tex(bv, { wrap: 'clamp', aniso: 8 }), tL = E.tex(bl, { filter: 'nearest', mips: false, srgb: false, wrap: 'clamp' }), root = E.group(), COM = comun(X), U = { uVidrio: tV, uFeria: 0, uPuerta: 0 }, mats = [];
  const mat = (o) => { const m = E.mat(o); mats.push(m); return m; }, VERT = '#ifdef VERTEX_NUNCA\n#endif\n';
  // ---- piedra: cada prototipo se copia con su matriz y el sitio de su luz ----
  const cols = [];
  for (const [k, w] of [['col12', 1.17], ['col10', .97], ['col10b', .97], ['col8', .77], ['col6', .58], ['colabs', .77]]) for (const c of X.copias[k]) cols.push(c[12], c[14], w, w * 17);
  const uCols = new Float32Array(cols), GL = COM + LUZ_V(X) + FERIA_G(X), piedra = mat({ name: 'sagrada-piedra', vert: VERT, glsl: GL + PIEDRA_S, surf: ' ', uniforms: { ...U, uLuz: tL } }), suelo = mat({ name: 'sagrada-suelo', vert: VERT, glsl: GL + SUELO_S(cols.length / 4), surf: ' ', cast: false, uniforms: { ...U, uLuz: tL, uCols } });
  for (const k in X.copias) { await pausa(); const L = X.copias[k], M = new Float32Array(L.length * 16), D = new Float32Array(L.length * 4); L.forEach((c, i) => { M.set(c.slice(0, 16), i * 16); D[i * 4] = c[16]; D[i * 4 + 1] = c[17]; });
    // en grupos cercanos, para no dibujar los que quedan detrás de la cámara
    root.add(E.obj({ geo: P.geo[k], mat: k === 'suelo' ? suelo : piedra, instances: M, inst: D })); delete P.data[k]; }

  await pausa();
  // ---- vidrieras ----
  { const Q = [], pon = (a, b, y0, y1, uv, rad, sol) => Q.push([a, b, y0, y1, uv, rad, sol]), R = X.reg, uv = (n) => { const [x, y, w, h] = R[n]; return [x / 2048, (y + h) / 4096, (x + w) / 2048, y / 4096]; };
    pon([-23, -15], [-23, 48], 0, 30, uv('pasion'), [3.9, 3.2, 2.35], 1); pon([23, -15], [23, 48], 0, 30, uv('nacimiento'), [1.45, 1.6, 1.8], 0); pon([-8.66, -15], [-8.66, 48], 30.25, 46, uv('altopas'), [3.6, 3.0, 2.2], 1); pon([8.66, -15], [8.66, 48], 30.25, 46, uv('altonac'), [1.3, 1.5, 1.8], 0); pon([23, 48.75], [-23, 48.75], 0, 46, uv('gloria'), [1.7, 1.55, 1.3], 0);
    const ap = 3.75 / Math.tan(Math.PI / 14) + .5, l = ap * Math.tan(Math.PI / 14), [ax, ay, aw, ah] = R.abside; for (let i = 0; i < 7; i++) { const a = (i - 3) * Math.PI / 7, c = [Math.sin(a) * ap, -15 - Math.cos(a) * ap], t = [Math.cos(a) * l, Math.sin(a) * l]; pon([c[0] - t[0], c[1] - t[1]], [c[0] + t[0], c[1] + t[1]], 0, 50, [(ax + aw * i / 7) / 2048, (ay + ah) / 4096, (ax + aw * (i + 1) / 7) / 2048, (ay + ah * (1 - 50 / 52.5)) / 4096], [2.7, 2.1, 1.35], 0); }
    const alt = uv('altopas'); for (const [a, b] of [[[-11.7, 11.75], [11.7, 11.75]], [[-11.7, -11.75], [11.7, -11.75]], [[11.75, -11.7], [11.75, 11.7]], [[-11.75, -11.7], [-11.75, 11.7]]]) pon(a, b, 44.85, 60.6, [22.5 / 63, alt[1], 45.9 / 63, alt[3]], [3.2, 2.6, 1.8], 0);
    const p = [], n = [], u = [], c = [], ix = []; Q.forEach(([a, b, y0, y1, w, r, s], i) => { p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]); for (let k = 0; k < 4; k++) { n.push(0, 0, 1); c.push(...r.map((v) => v / 6 * 255), s * 255); } u.push(w[0], w[1], w[2], w[1], w[2], w[3], w[0], w[3]); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    root.add(E.obj({ geo: { position: p, normal: n, uv: u, color: new Uint8Array(c), index: ix }, mat: mat({ name: 'sagrada-cristal', side: 'double', unlit: true, cast: false, glsl: COM, surf: CRISTAL_S, uniforms: U }) }));
    // claraboyas: un cristal con rayos de piedra y su lámpara en cada garganta
    const M = new Float32Array(X.cielo.length * 16), g = card(2, 2); X.cielo.forEach(([x, y, z, r], i) => trs(M.subarray(i * 16, i * 16 + 16), [x, y - .35, z], [Math.PI / 2, 0, 0], r * 1.12)); root.add(E.obj({ geo: g, mat: mat({ name: 'sagrada-claraboya', side: 'double', unlit: true, cast: false, glsl: COM, surf: CLARA_S, uniforms: U }), instances: M })); }
  // medallones encendidos en los nudos
  { const L = []; for (const c of X.copias.col8) L.push([c[12] - Math.sign(c[12]) * 1.0, 15.75, c[14], c[12] > 0 ? -1 : 1, 0, .46, .68]); for (const c of X.copias.col12) { const s = [-Math.sign(c[12]), -Math.sign(c[14])]; L.push([c[12] + s[0] * 1.02, 23.3, c[14] + s[1] * 1.02, s[0], s[1], .72, 1.05]); }
    const M = new Float32Array(L.length * 16), M2 = M.slice(); L.forEach(([x, y, z, nx, nz, a, b], i) => { const g = Math.atan2(nx, nz); trs(M.subarray(i * 16, i * 16 + 16), [x + nx * .05, y, z + nz * .05], [0, g, 0], [a, b, 1]); trs(M2.subarray(i * 16, i * 16 + 16), [x, y, z], [0, g, 0], [a, b, .8]); }); const D = new Float32Array(L.length * 4).map((_, i) => (i % 4 === 0 ? i / 4 * .37 % 1 : 0));
    root.add(E.obj({ geo: card(2, 2), inst: D, instances: M, mat: mat({ name: 'sagrada-medallon', side: 'double', unlit: true, cast: false, glsl: COM, uniforms: U, surf: `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=length(q); if(r>1.) discard; vec3 c=texture(uVidrio,vec2(.12+vInst.x*.7+q.x*.012,.205-q.y*.009)).rgb; c=mix(vec3(1.,.72,.30),c*2.2,smoothstep(.45,.75,r)*.75); float g=abs(fract(atan(q.y,q.x)*1.9099+.5)-.5); c*=smoothstep(1.,.93,r)*smoothstep(.03,.06,abs(r-.60))*mix(1.,smoothstep(.03,.07,g*r),step(.6,r)); s.albedo=vec3(0.); s.emissive=c*vec3(3.4,2.6,1.7)*(1.-.6*uFeria); }` }) }));
    const tor = torus(1.08, .12, 28, 8); root.add(E.obj({ geo: transform(tor, trs(m4(), [0, 0, 0], [Math.PI / 2, 0, 0], 1)), instances: M2, mat: mat({ name: 'sagrada-aro', cast: false, glsl: COM, uniforms: U, surf: 'void surf(inout Surface s){ s.albedo=vec3(.44,.40,.33); s.rough=.7; gAmb=0.; gTinte=cristal(vWP,0.); s.emissive=s.albedo*vec3(.75,.62,.44)*(1.-.75*uFeria)*(.7+.3*s.normal.y); }' }) })); }

  await pausa();
  // ---- la puerta: dos hojas de bronce ya partidas en trozos ----
  const puerta = E.group(); let trozos, Mp, objP; const fuera = E.obj({ geo: card(9, 9), mat: mat({ name: 'sagrada-calle', unlit: true, side: 'double', cast: false, glsl: COM, uniforms: U, surf: 'void surf(inout Surface s){ s.albedo=vec3(0.); float b=smoothstep(.02,-.02,vUV.y-.66+.07*fbm(vec2(vUV.x*9.,3.))); vec3 c=mix(mix(vec3(.62,.44,.30),vec3(.42,.40,.22),fbm(vUV*7.)),mix(vec3(3.6,2.7,1.8),vec3(2.5,2.6,2.6),smoothstep(.62,.2,vUV.y)),b); s.emissive=c*(.9+.2*fbm(vUV*4.)); }' }) }); fuera.pos = [0, 3.4, 48.6]; fuera.visible = false;
  { const R = rng(1926), w = PUERTA[0] / 2 + .06, H = PUERTA[1] + .1, L = []; const r = PUERTA[0] * .95, arco = []; { const am = Math.acos((r - 2.6) / r), yb = 6.4 - r * Math.sin(am); for (let i = 0; i <= 8; i++) { const a = am * i / 8; arco.push([(2.6 - r + r * Math.cos(a)) * w / 2.6, yb + r * Math.sin(a) + .06]); } }
    const hoja = [[.012, 0], [w, 0], ...arco.slice(0, -1), [.012, H - .02]], S = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) S.push([(i + .5 + (R() - .5) * .7) * w / 2, (j + .5 + (R() - .5) * .7) * H / 5]);
    const corta = (p, a, b) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = [b[0] - a[0], b[1] - a[1]], s = (v) => (v[0] - m[0]) * d[0] + (v[1] - m[1]) * d[1], o = []; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length], su = s(u), sv = s(v); if (su <= 0) o.push(u); if (su * sv < 0) { const t = su / (su - sv); o.push([lerp(u[0], v[0], t), lerp(u[1], v[1], t)]); } } return o; };
    for (const lado of [1, -1]) for (const a of S) { let p = hoja; for (const b of S) if (b !== a && p.length) p = corta(p, a, b); if (p.length < 3) continue; const P2 = p.map(([x, y]) => [x * lado, y]); if (lado < 0) P2.reverse(); const c = P2.reduce((s, v) => [s[0] + v[0] / P2.length, s[1] + v[1] / P2.length], [0, 0]), g = extrude(P2.map((v) => [v[0] - c[0], v[1] - c[1]]), .14), uv = new Float32Array(g.position.length / 3 * 2), col = new Uint8Array(g.position.length / 3 * 4); for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = .5 - (g.position[i * 3] + c[0]) / 2 / w; uv[i * 2 + 1] = 1 - (g.position[i * 3 + 1] + c[1]) / H; col[i * 4 + 1] = g.normal[i * 3 + 2] < -.5 ? 255 : Math.abs(g.normal[i * 3 + 2]) > .5 ? 120 : 0; }
      const cy = c[1] / H, o = E.obj({ geo: { ...g, uv, color: col }, mat: null }), rad = Math.max(...P2.map((v) => Math.hypot(v[0] - c[0], v[1] - c[1]))); L.push({ o, c, rad, v: [c[0] * (1.6 + R() * 2) + (R() - .5) * 3, 2.2 + R() * 4.6 - cy * 1.2, -(9 + R() * 9) * (1.15 - .45 * cy)], w: [(R() - .5) * 9 - 5, (R() - .5) * 6, (R() - .5) * 6], g: (R() - .5) * 2 }); }
    const m = mat({ name: 'sagrada-puerta', glsl: COM, surf: PUERTA_S, uniforms: { ...U, uLetras: E.tex(letras(), { wrap: 'clamp' }), uDer: [-1, 0, 0] } }); for (const t of L) { t.o.mat = m; puerta.add(t.o); } trozos = L; }
  // marco: tres arquivoltas de piedra blanca alrededor de la puerta
  { const g = [], w = PUERTA[0] / 2, r = PUERTA[0] * .95, am = Math.acos((r - w) / r), yb = PUERTA[1] - r * Math.sin(am); for (const [d, a, z] of [[.24, .17, .02], [.62, .15, -.02], [.98, .19, .05]]) { const p = [[w + d, 0, z], [w + d, yb * .5, z]], R = r + d, c = w - r, tope = Math.acos(-c / R); for (let i = 0; i <= 14; i++) { const t = tope * i / 14; p.push([c + R * Math.cos(t), yb + R * Math.sin(t), z]); } g.push(tube(p, a, 9), tube(p.map((v) => [-v[0], v[1], v[2]]), a, 9)); }
    const o = E.obj({ geo: merge(g), mat: mat({ name: 'sagrada-marco', glsl: COM + FERIA_G(X), uniforms: U, surf: 'void surf(inout Surface s){ vec3 p=vWP; float j=smoothstep(.03,.0,abs(fract(p.y/.62)-.5)*.62-.001); s.albedo=mix(vec3(.50,.45,.375),vec3(.61,.56,.48),fbm(p*2.3))*(.92+.16*noise(p*30.))*(1.-.35*j); s.rough=.75; gAmb=0.; gTinte=cristal(p,0.); float o=.45+.55*max(-s.normal.z,0.)+.25*s.normal.y; vec3 e=indirecta(vec3(.36,.24,.145)*o,vec3(.05,.03,.05),p,s.normal); s.emissive=s.albedo*e; }' }) }); o.pos = [0, 0, PUERTA[2] - .06]; root.add(o); }
  root.add(puerta, fuera);
  // polvo del golpe: chorro hacia dentro y nube baja que se queda
  const Rp = rng(77), nube = Array.from({ length: hi ? 46 : 26 }, (_, i) => { const a = i % 3 === 0, x = (Rp() - .5) * 5; return { pos: [x, .3 + Rp() * (a ? 5 : 2), 47.4], t: Rp() * .12, life: a ? 2 + Rp() : 2.8 + Rp() * 2, vel: [x * 1.3 + (Rp() - .5) * 3, 1 + Rp() * (a ? 4 : 1.2), -4 - Rp() * (a ? 9 : 11)], r0: .55, r1: 2.2 + Rp() * 2.2, a: a ? .42 : .46, tint: [1.9, 1.65, 1.3], f0: 5 }; }), polvo = puffs(E, nube, { name: 'sagrada-polvo', wind: [0, .02, -.1], amb: [.20, .15, .10] }); polvo.root.visible = false; root.add(polvo.root); let t1 = -1;
  let kr = -1; const rompe = (k) => { k = clamp(k); if (k === kr) return; kr = k; const u = k * 1.8; fuera.visible = k > 0; U.uPuerta = smooth(0, .06, k); for (const m of mats) if ('uPuerta' in m.u) m.u.uPuerta = U.uPuerta; luzP.on = U.uPuerta;
    for (const t of trozos) { // vuela, cae, resbala y se queda tumbado
      const [vx, vy, vz] = t.v, y0 = t.c[1], suelo = .08, tc = (vy + Math.sqrt(vy * vy + 2 * 9.8 * Math.max(y0 - suelo, 0))) / 9.8, a = Math.min(u, tc), s = Math.max(0, u - tc), fr = .30 * (1 - Math.exp(-s * 4)), caida = clamp(u / tc), tum = smooth(.45, 1, caida), rx = t.w[0] * a, meta = Math.round((rx - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
      const o = t.o; o.pos[0] = t.c[0] + vx * (a + fr); o.pos[1] = Math.max(suelo, y0 + vy * a - 4.9 * a * a) + (s > 0 ? Math.max(0, Math.sin(Math.min(s * 7, Math.PI))) * .22 * Math.exp(-s * 2) : 0); o.pos[2] = PUERTA[2] - .18 + vz * (a + fr); const lib = Math.max(0, t.rad * Math.abs(Math.cos(lerp(rx, meta, tum))) - o.pos[1]) * (k > 0 ? smooth(.1, .6, caida) : 0); o.pos[1] += lib; o.rot[0] = lerp(rx, meta, tum); o.rot[1] = t.w[1] * a * (1 - tum); o.rot[2] = t.w[2] * a * (1 - tum) + t.g * tum; o.dirty = true; } };

  await pausa();
  // ---- feria: guirnaldas entre columnas y bola de espejos ----
  const fer = E.group(); { const g = [], B = [], D = []; let n = 0; const X_ = [-22, -15, -7.5, 0, 7.5, 15, 22]; for (let j = 0; j < 4; j++) { const z = 18.75 + j * 7.5; for (let i = 0; i < 6; i++) { const a = X_[i], b = X_[i + 1], y = 9.4 + (j % 2) * .5, com = [], N = 14; for (let k = 0; k <= N; k++) { const u = k / N, Y = y - 1.15 * 4 * u * (1 - u); com.push([lerp(a, b, u), Y, z + Math.sin(u * 3.1416) * .4 * (i % 2 ? 1 : -1)]); if (k < N) { B.push(lerp(a, b, u), Y - .16, com[k][2]); D.push((n * 2 + j) % 5, n * 1.9, 0, 0); n++; } } g.push(tube(com, .022, 5)); } }
    const M = new Float32Array(n * 16); for (let i = 0; i < n; i++) trs(M.subarray(i * 16, i * 16 + 16), B.slice(i * 3, i * 3 + 3), [0, 0, 0], [1, 1.25, 1]); const vivo = mat({ name: 'sagrada-bombilla', unlit: true, cast: false, glsl: COM + FERIA_G(X), surf: VIVO_S, uniforms: U }); fer.add(E.obj({ geo: sphere(.115, 8, 6), mat: vivo, instances: M, inst: new Float32Array(D) }), E.obj({ geo: merge(g), mat: E.mat({ name: 'sagrada-cable', color: [.02, .02, .02], roughness: .6, cast: false }) })); }
  const bola = E.group(); bola.add(E.obj({ geo: sphere(1.05, 40, 26), mat: mat({ name: 'sagrada-bola', cast: false, glsl: COM + FERIA_G(X), uniforms: U, surf: 'void surf(inout Surface s){ vec3 d=normalize(vOP); vec2 q=vec2(atan(d.x,d.z)*6.3662,asin(clamp(d.y,-1.,1.))*8.2),i=floor(q),g=abs(fract(q)-.5); vec3 h=hash33(vec3(i,2.)); s.normal=normalize(s.normal+(h-.5)*.35); s.albedo=vec3(.9)*step(max(g.x,g.y),.45); s.metal=1.; s.rough=.12; s.emissive=FC[int(h.x*4.99)]*step(.72,fract(h.y+uTime*.35))*5.*uFeria; }' }) }), E.obj({ geo: cylinder(.03, .03, 30, 6, false), mat: E.mat({ color: [.03, .03, .03], cast: false }) })); bola.children[1].pos = [0, 16, 0]; fer.add(bola); fer.visible = false; root.add(fer);

  // ---- aire ----
  const aire = E.obj({ geo: { position: [-22.4, 0, -33, 22.4, 0, -33, 22.4, 0, 48, -22.4, 0, 48, -22.4, 46, -33, 22.4, 46, -33, 22.4, 46, 48, -22.4, 46, 48], normal: new Float32Array(24).fill(.577), index: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 2, 7, 3, 2, 6, 7, 0, 3, 7, 0, 7, 4, 1, 6, 2, 1, 5, 6] }, order: -5, cull: false, mat: mat({ name: 'sagrada-aire', blend: 'add', unlit: true, side: 'double', depthTest: false, cast: false, defines: { SOMBRA: 1 }, glsl: COM, surf: AIRE_S(hi ? 18 : 12), uniforms: U }) }); aire.mat.side = 'back'; root.add(aire);

  // ---- luces ----
  const foco = [0, 20, 20], r = 44, kS = (D0 / 100) ** 2, sol = { pos: foco.map((v, i) => v + X.sol[i] * D0), target: foco, color: X.esol.map((v) => v * kS), angle: 3, soft: .1, size: 15, shadow: true, reach: 1.5, on: 1 }, luzP = { pos: [0, 3.2, 47.7], color: [34, 28, 21], radius: 24, soft: 4, on: 0 };
  const pts = [[-7.5, 8.2, 41], [7.5, 8.6, 37], [-4, 8.4, 30], [4, 8.2, 26], [0, 8.6, 34], [0, 8.4, 20]].map((pos, i) => ({ pos, color: X.feria[i % 5].map((v) => v * 12), radius: 24, soft: 2, on: 0, i }));
  const look = { lights: [sol], points: [luzP, ...pts], halos: [], ambient: [.52, .42, .30], envSpec: 1, envDiff: .15, shadowFocus: { c: foco, r }, clear: [.02, .016, .012], fog: { color: [.60, .47, .31], density: .0016, falloff: 0, base: 0 }, capture: [0, 4, 30],
    post: { pelicula: 1, exposure: 1.42, contrast: .42, sat: 1.12, bloom: .07, streak: 0, vignette: .28, grain: .014, ca: .003, sharpen: .4, tint: [1, 1, 1], lift: [0, 0, 0], ao: .8, aoRadius: 1.4, contacto: [.5, .6], rebote: .35, aoSombra: .8, shutter: .5, flash: [1, 1, 1, 0], black: 0, bar: 0 } };
  let kf = -1; const feria = (k) => { k = clamp(k); if (k === kf) return; kf = k; U.uFeria = k; for (const m of mats) if ('uFeria' in m.u) m.u.uFeria = k; sol.on = 1 - .86 * k; for (const p of pts) p.on = k; fer.visible = k > .001; aire.visible = k < .995; fer.pos[1] = (1 - easeOut(k)) * 14; fer.dirty = true; look.post.exposure = lerp(1.42, .66, k); look.ambient[0] = lerp(.52, .20, k); look.ambient[1] = lerp(.42, .13, k); look.ambient[2] = lerp(.30, .22, k); look.fog.color[0] = lerp(.60, .30, k); look.fog.color[1] = lerp(.47, .12, k); look.fog.color[2] = lerp(.31, .30, k); };
  rompe(0); feria(0);
  const mezcla = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), cam = (a, b, c, d, f0, f1 = f0) => (u) => { const k = u * u * (3 - 2 * u); return { pos: mezcla(a, b, k), target: mezcla(c, d, k), fov: lerp(f0, f1, k), near: .2, far: 400 }; };
  return {
    root, look, rompe, feria, captura: look.capture, bola: BOLA,
    // silencio: el plano bonito, bajando desde las bóvedas · puerta: contraplano de la Gloria a ras de suelo · color: las manchas del sol en el suelo
    camaras: { silencio: cam([1.6, 5.2, 44], [.6, 1.7, 37], [-1.2, 27, 6], [-.6, 11.5, 0], 62, 56), puerta: cam([1.6, 1.2, 29], [1.0, 1.3, 31.5], [0, 5.6, 48], [0, 4.6, 48], 52), color: cam([9.5, 1.5, 36], [8, 1.4, 33], [-10, 7, 22], [-11, 8, 18], 50), bovedas: cam([0, 1.6, 34], [0, 1.6, 31], [0, 40, 22], [0, 42, 21], 70) },
    listo: polvo.listo,
    update(t) { polvo.root.visible = kr > 0; if (kr < 1) t1 = t; polvo.update(kr * 1.8 + (kr < 1 ? 0 : t - t1)); bola.pos[0] = BOLA[0]; bola.pos[1] = BOLA[1]; bola.pos[2] = BOLA[2]; bola.rot[1] = t * .22; bola.dirty = fer.visible; for (const p of pts) p.pos[0] += (Math.sin(t * .9 + p.i * 2.1) * 9 - p.pos[0]); },
  };
}
