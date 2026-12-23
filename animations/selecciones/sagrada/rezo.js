// Una mujer mayor que reza en la nave: el momento de calma de la Sagrada Família. Es una persona inventada; los chistes nunca van con ella.
//   const R = await buildRezo(E, { q, vidrio });  scene.add(R.root)
//      vidrio: lo que da la nave (De.vidrio), para que el sol le llegue de color a través de las vidrieras; sin él también funciona
//   R.set({ pos, yaw, t, visible })   pos: el suelo bajo sus caderas (el asiento va a 0,45 m) · yaw 0 mira a +Z, Math.PI a -Z · t: 0..23 s (aprieta los dedos hacia el 4 y el 15,5; levanta la cabeza del 18 al 22,5)
//   R.update()   después de set, una vez por fotograma
//   R.manos      [x, y, z] del mundo, centro de las manos, para apuntar la cámara (se actualiza solo)
// Todo se ilumina con la luz de la nave que trae cocida en los vértices (ver LUZ), así que está pensada para yaw ≈ Math.PI en la nave.
// Modelo y movimiento: tools/sagrada_rezo.py
import { RUIDO } from '../ana/jinete.js';
import { m4 } from '../engine/math.js';
const U = { pack: new URL('../assets/sagrada-rezo.pack', import.meta.url).href, c: new URL('../assets/sagrada-rezo-c.webp', import.meta.url).href, pelo: new URL('../assets/ana-jinete-pelo.webp', import.meta.url).href, cc: new URL('../assets/sagrada-rezo-cc.webp', import.meta.url).href, cn: new URL('../assets/sagrada-rezo-cn.webp', import.meta.url).href, n: new URL('../assets/sagrada-rezo-n.webp', import.meta.url).href, p: new URL('../assets/sagrada-rezo-p.webp', import.meta.url).href };
const pausa = () => new Promise((r) => setTimeout(r));      // las texturas se suben de una en una, con el partido aún en pantalla
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// ---- luz de la nave: vCol trae cocido cuánto ve cada punto de las vidrieras de poniente (r), de las de levante (g), de todo (b) y cuánta luz atraviesa la carne (a) ----
const LUZ = (v) => `
uniform float uFilo;
vec3 nave(vec3 n,vec3 alb){ float a=dot(n,uPon),b=dot(n,uLev),fe=${v ? '1.-.75*uFeria' : '1.'}; gAmb=.10; gTinte=${v ? 'cristal(vWP,0.)' : 'vec3(.85,.55,.32)'}*vCol.r;
 return alb*fe*(vec3(1.02,.72,.45)*vCol.r*smoothstep(uFilo,1.,a)+vec3(.15,.23,.42)*vCol.g*smoothstep(-.45,1.,b)+vec3(.25,.195,.14)*vCol.b*vCol.b*(.72+.28*n.y)); }
vec3 relieve(vec3 n,vec3 t,float k){ vec2 q=(t.xy*2.-1.)*k; return perturb(n,vWP,vUV,normalize(vec3(q.x,-q.y,1.))); }`;
const MANOS = `void surf(inout Surface s){ vec4 t=texture(uNor,vUV); float una=t.b,f=length(fwidth(vOP)),w=1.-smoothstep(.00025,.0012,f); vec3 g=normalize(vN); s.albedo=texture(uCol3,vUV).rgb;
 vec3 n=relieve(g,t.rgb,2.1); n=bulto(n,vOP*1500.,.30*w*(1.-una)); n=bulto(n,vOP*3600.,.22*(1.-smoothstep(.0001,.0004,f))*(1.-una)); s.normal=n; float cav=smoothstep(.0,.9,dot(n,g));
 vec3 blanda=normalize(mix(n,g,.55)); vec3 e=nave(n,s.albedo)*vec3(.52,.68,.80)+nave(blanda,s.albedo)*vec3(.34,.17,.10);      // el rojo se reparte más bajo la piel que el azul
 float tr=vCol.a; s.emissive=e*mix(.75,1.,cav)+vec3(1.05,.20,.055)*tr*tr*.55*(.35+.65*smoothstep(.5,-.6,dot(g,uPon)));
 s.sss=.75; s.rough=mix(.50+.10*noise(vOP*700.),.24,una); s.clear=.30*una; s.ao=vCol.b*cav; }`;
const CABEZA = `void surf(inout Surface s){ float f=length(fwidth(vOP)),w=1.-smoothstep(.0003,.0014,f); vec3 g=normalize(vN),n=relieve(g,texture(uNor,vUV).rgb,1.1); n=bulto(n,vOP*1100.,.26*w); s.normal=n; s.albedo=texture(uCol3,vUV).rgb; s.sss=.7; s.rough=.50+.10*noise(vOP*400.); s.ao=vCol.b*smoothstep(.0,.9,dot(n,g)); s.emissive=nave(n,s.albedo)*vec3(.64,.82,.92)+nave(normalize(mix(n,g,.6)),s.albedo)*vec3(.44,.20,.10); }`;
const PELO = `void surf(inout Surface s){ vec4 t=texture(uPelo,vUV); s.alpha=t.a*1.15*smoothstep(.0,.38,vCol.r)>.05+.93*ign(gl_FragCoord.xy+fract(uFrame*.618)*37.)?1.:0.; if(s.alpha<.5) return; float he=t.r-.45; vec3 V=normalize(uCam-vWP),n=normalize(vN); if(!gl_FrontFacing) n=-n; float nv=dot(n,V); if(nv<.05) n=normalize(n+(.05-nv)*V);
 vec3 al=mix(vec3(.17,.158,.145),vec3(.52,.50,.465),clamp(.35+(vCol.g-.6)*1.1+he*1.3,0.,1.)); float ao=vCol.b; s.albedo=al; s.normal=n; s.rough=.8; s.ao=ao; gAmb=.1; gTinte=\${T}*vCol.a; vec3 dx=dFdx(vWP),dy=dFdy(vWP); vec2 ux=dFdx(vUV),uy=dFdy(vUV); vec3 T=dy*ux.x-dx*uy.x; T=dot(T,T)>1e-20?normalize(T):vec3(0.,1.,0.);
 vec3 H=normalize(V+uPon),H2=normalize(V+uLev); float a=dot(normalize(T+n*(.08+he*.5)),H),b=dot(normalize(T+n*(.05+he*.5)),H2); s.emissive=(al*(.55+.5*he)+.30*pow(max(1.-a*a,0.),30.))*vec3(1.05,.68,.37)*vCol.a*smoothstep(-.3,.9,dot(n,uPon))+(al+.25*pow(max(1.-b*b,0.),30.))*vec3(.15,.22,.38)*ao*smoothstep(-.3,.9,dot(n,uLev))+al*vec3(.23,.185,.14)*ao; }`;
const LISO = (c, r, extra = '') => `void surf(inout Surface s){ vec3 g=normalize(vN); if(!gl_FrontFacing) g=-g; s.normal=g; s.albedo=vec3(${c}); s.rough=float(${r}); s.ao=vCol.b; ${extra} s.emissive=nave(s.normal,s.albedo); }`;
const BLUSA = LISO('.40,.385,.36', '.8', 'float w=1.-smoothstep(.0003,.0012,length(fwidth(vOP))); s.normal=bulto(g,vOP*1400.,.22*w); s.sheen=.15; s.sss=.25;'), MONO = LISO('.21,.20,.185', '.85');
const BOTON = LISO('.030,.024,.020', '.22', 'float d=9.; for(int i=0;i<4;i++) d=min(d,length(vUV-vec2(i<2?-.2:.2,i%2==0?-.2:.2))); float hu=smoothstep(.13,.09,d),hi=smoothstep(.09,.05,abs(vUV.x-.2*sign(vUV.x)))*step(abs(vUV.y),.2); s.albedo=mix(s.albedo*(1.+.7*noise(vUV*vec2(3.,9.)+floor(vOP.y*40.))),vec3(.012),hu); s.albedo=mix(s.albedo,vec3(.05,.07,.11),hi); s.rough=mix(.22,.8,max(hu,hi)); s.clear=.5*(1.-max(hu,hi));');
const PUNTO = `void surf(inout Surface s){ vec2 u=vUV; bool manga=u.x>500.; if(manga) u.x-=1000.; float px=max(length(dFdx(u)),length(dFdy(u))),w=1.-smoothstep(.35,.9,px); vec3 g=normalize(vN); if(!gl_FrontFacing) g=-g;
 float elas=manga?1.-smoothstep(20.,21.,u.y):max(1.-smoothstep(19.,20.,u.y),0.),tira=manga?0.:1.-smoothstep(4.,4.4,abs(u.x));      // elástico en puños y bajo; tira de los botones
 vec2 q=tira>.5?vec2(u.y*1.25,u.x*1.1):u; vec3 t=texture(uPun,q*.25).rgb; vec2 d=(t.xy*2.-1.)*(tira>.5?vec2(1.):vec2(1.)); float h=t.b;
 float ca=cos(q.x*3.14159),el=max(elas*(1.-tira),tira); float val=smoothstep(-.5,.6,ca*.5+.2); d.x+=el*sin(q.x*3.14159)*.85; h*=mix(1.,.25+.75*val,el); if(tira>.5) d=d.yx*vec2(1.,1.);
 vec3 n=perturb(g,vWP,vUV,normalize(vec3(d.x,-d.y,1.)*vec3(vec2(1.05*w),1.))); s.normal=n; float mo=noise(vOP*34.)*.5+noise(vOP*170.)*.5; vec3 c=mix(uCol*.82,uCol*1.22,mo); c=mix(c,c*vec3(1.25,1.2,1.12),.35*noise(vec3(u*vec2(2.3,.7),1.)));
 float hueco=mix(.62,h,w); s.albedo=c*(.28+.86*hueco); if(!manga&&tira>.5) s.albedo*=1.-.45*smoothstep(3.5,4.1,abs(u.x)); s.rough=.92; s.sheen=.35; s.sss=.12; s.ao=vCol.b*mix(1.,.45+.55*hueco,w);
 vec3 V=normalize(uCam-vWP); float pelusa=pow(1.-abs(dot(g,V)),3.); s.emissive=nave(n,s.albedo)*(.35+.75*hueco)+nave(g,c)*pelusa*1.1; }`;
const FALDA = `void surf(inout Surface s){ vec3 g=normalize(vN); if(!gl_FrontFacing) g=-g; vec2 u=vUV*vec2(1.,1.)*900.; float px=length(fwidth(u)),w=1.-smoothstep(.5,1.6,px); float e=abs(fract(u.x/46.)-.5)*2.; float s1=sin((u.x+u.y*(fract(u.x/92.)<.5?1.:-1.))*2.2); vec3 c=vec3(.052,.050,.056)*(.8+.4*noise(vOP*40.)); c*=1.+.35*s1*w; c+=vec3(.02)*noise(vOP*900.)*w; s.normal=bulto(g,vOP*700.,.35*w); s.albedo=c; s.rough=.9; s.sheen=.25; s.ao=vCol.b; s.emissive=nave(s.normal,c); }`;
const PIERNAS = `void surf(inout Surface s){ float z=1.-smoothstep(.070,.074,vOP.y); s.albedo=mix(vec3(.17,.105,.075),vec3(.018,.016,.016),z); s.rough=mix(.6,.35,z); s.sheen=.4*(1.-z); s.ao=vCol.b; s.emissive=nave(s.normal,s.albedo); }`;

export async function buildRezo(E, { q = 1, vidrio = null } = {}) {
  const [P, iC, iN, iP, iCC, iCN, iPe] = await Promise.all([E.pack(U.pack), bmp(U.c), bmp(U.n), bmp(U.p), bmp(U.cc), bmp(U.cn), bmp(U.pelo)]), X = P.extras, root = E.group(), uMap = E.tex(iC, { wrap: 'clamp' }); await pausa(); const uNor = E.tex(iN, { srgb: false, wrap: 'clamp' }); await pausa(); const uPun = E.tex(iP, { srgb: false }); await pausa(); const cC = E.tex(iCC, { wrap: 'clamp' }); await pausa(); const cN = E.tex(iCN, { srgb: false, wrap: 'clamp' }); await pausa(); const uPelo = E.tex(iPe, { srgb: false, wrap: 'clamp' });
  const uPon = [0, 1, 0], uLev = [0, 1, 0], glsl = (vidrio ? vidrio.glsl : '') + RUIDO + LUZ(vidrio), com = { uPon, uLev, uFilo: -.35 }, mat = (name, surf, u = {}, o = {}) => { const m = E.mat({ name: 'rezo-' + name, glsl, surf, uniforms: { ...com, ...u }, ...o }); if (vidrio) Object.assign(m.u, vidrio.uniforms); return m; };
  const M = { manos: mat('manos', MANOS, { uCol3: uMap, uNor, uFilo: -.12 }), cabeza: mat('cabeza', CABEZA, { uCol3: cC, uNor: cN }), pelo: mat('pelo', PELO.replace('${T}', vidrio ? 'cristal(vWP,0.)' : 'vec3(.85,.55,.32)'), { uPelo }, { side: 'double', alphaTest: .5 }), mono: mat('mono', MONO), blusa: mat('blusa', BLUSA, {}, { side: 'double' }), botones: mat('botones', BOTON), rebeca: mat('rebeca', PUNTO, { uPun, uCol: [.075, .105, .165] }, { side: 'double' }), falda: mat('falda', FALDA, {}, { side: 'double' }), piernas: mat('piernas', PIERNAS) };
  const crew = E.crew(P, { count: 1, meshes: Object.keys(M).map((geo) => ({ geo, mat: M[geo] })) }); root.add(crew);
  const pos = [0, 0, 0], manos = [0, 0, 0], est = { pos, yaw: 0, t: 0, visible: true }, W = m4(), [mx, my, mz] = X.manos, sit = { pos, yaw: 0, clip: 'reza', t: 0, clip2: null, blend: 0 };
  const coloca = () => { const c = Math.cos(est.yaw), s = Math.sin(est.yaw); manos[0] = pos[0] + c * mx + s * mz; manos[1] = pos[1] + my; manos[2] = pos[2] - s * mx + c * mz; };
  const gira = (l, o) => { const c = Math.cos(est.yaw), s = Math.sin(est.yaw), n = Math.hypot(...l); o[0] = (c * l[0] + s * l[2]) / n; o[1] = l[1] / n; o[2] = (c * l[2] - s * l[0]) / n; };
  const R = {
    root, manos, crew, dur: X.dur,
    set(s) { if (s.pos) { pos[0] = s.pos[0]; pos[1] = s.pos[1]; pos[2] = s.pos[2]; } if (s.yaw !== undefined) est.yaw = s.yaw; if (s.t !== undefined) est.t = s.t; if (s.visible !== undefined) root.visible = s.visible; coloca(); gira(X.luces[0], uPon); gira(X.luces[1], uLev); sit.yaw = est.yaw; sit.t = Math.min(Math.max(est.t, 0), X.dur - .001); crew.set(0, sit); },
    joint: (n, o = W) => crew.joint(0, n, o), update() { if (root.visible !== false) crew.flush(); },
  };
  R.set({}); return R;
}
