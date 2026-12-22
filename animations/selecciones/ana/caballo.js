// El caballo de Jaime I: tordo, con gualdrapa de tela de las cuatro barras, crin, cola, cabezada y riendas. Generado con tools/ana_caballo*.py; licencias en CREDITOS-caballo.txt.
//   const C = await buildCaballo(E);  scene.add(C.root)
//   C.root.matrix = m                      suelo bajo el caballo: +Z hacia donde va, +Y arriba, +X su izquierda. Ponla cada fotograma (admite escala).
//   C.set({ clip, t, clip2, t2, blend })   'galope' (zancada de .5 s), 'quieto' (3 s, piafa con la mano derecha), 'encabritado' (3,2 s, una vez, va con el del jinete)
//   C.monta(J, escala = 1)                 después de set() y de poner la matriz: sienta al jinete de ana/jinete.js, y si ya tiene pose le da las riendas
//   C.fase                                 a sumar (× .5 s) al tiempo del galope del jinete para que bote con la silla · C.hueso(nombre, out) matriz de un hueso en el mundo
import { m4, mulM } from '../engine/math.js';
import { PARCHE, RUIDO } from './jinete.js';

const URLS = { pack: new URL('../assets/ana-caballo.pack', import.meta.url).href, n: new URL('../assets/ana-caballo-n.webp', import.meta.url).href, pelo: new URL('../assets/ana-jinete-pelo.webp', import.meta.url).href };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// Pelaje, cascos, ojos y cabezada: todo sobre la posición en reposo. aCol = crin, casco, pata, cabeza
const CUERPO_S = `
float correa(float d,float w,float f){ return 1.-smoothstep(w-f,w+f,abs(d)); }
void surf(inout Surface s){ vec3 p=vOP; float cr=smoothstep(.35,.65,vCol.r),ca=smoothstep(.35,.65,vCol.g),pa=vCol.b,cz=step(.5,vCol.a); vec3 n=s.normal,V=normalize(uCam-vWP); float f=length(fwidth(p));
 vec3 q=p-uO; q=vec3(dot(q,uM),dot(q,uF),dot(q,uU));
 vec3 tn=texture(uN,vUV).xyz*2.-1.; tn.xy*=mix(.9,1.5,cr); n=perturb(n,vWP,vUV,tn);
 float ma=fbm(p*3.1+5.),lun=1.-smoothstep(.16,.42,abs(noise(p*13.)+.35*noise(p*27.)-.68)); float zona=smoothstep(1.0,1.5,p.y)*smoothstep(2.5,1.9,p.y);
 vec3 c=mix(vec3(.62,.585,.54),vec3(.42,.405,.395),ma*.8); c=mix(c,vec3(.255,.25,.255),lun*zona*.42); c=mix(c,vec3(.115,.108,.108),pa*.80);
 float hoc=cz*smoothstep(uL*.70,uL*1.02,q.y+.05*noise(p*20.)); c=mix(c,vec3(.070,.058,.055),hoc*.9);
 float w=1.-smoothstep(.0012,.007,f); vec3 h=p*vec3(150.,42.,150.); float pel=noise(h)*.6+noise(h*2.3)*.4; c*=1.+.34*(pel-.5)*w; n=bulto(n,h*.8,.12*w);
 s.rough=.56-.10*lun; s.sheen=.22; s.sss=.12; s.ao=1.;
 if(cr>0.){ float he=noise(vec3(p.x*24.,p.y*24.,p.z*150.))*.5+noise(vec3(p.x*190.,p.y*22.,p.z*60.))*.5; vec3 m=mix(vec3(.20,.185,.175),vec3(.78,.74,.68),smoothstep(.2,.8,he)); c=mix(c,m,cr); s.rough=mix(s.rough,.46,cr); s.sss=mix(s.sss,.45,cr); n=normalize(mix(n,bulto(n,vec3(p.x*110.,p.y*20.,p.z*110.),.55),cr)); }
 if(ca>0.){ float a=noise(vec3(p.x*8.,p.y*150.,p.z*8.)); vec3 m=mix(vec3(.050,.042,.036),vec3(.115,.095,.075),a); c=mix(c,m,ca); s.rough=mix(s.rough,.34,ca); s.clear=.25*ca; s.sheen*=1.-ca; }
 if(cz>.5){ float ho=min(distance(p,uNar[0].xyz),distance(p,uNar[1].xyz)); c*=mix(.10,1.,smoothstep(.010,.030,ho));
  for(int i=0;i<2;i++){ vec3 d=p-uOjo[i].xyz; float r=length(d*vec3(1.,1.15,1.)); c*=mix(.30,1.,smoothstep(.018,.046,r)); float o=1.-smoothstep(.0165,.0185,r); if(o>0.){ c=mix(c,mix(vec3(.030,.014,.007),vec3(.002),smoothstep(.011,.007,r)),o); s.rough=mix(s.rough,.05,o); s.clear=max(s.clear,o); s.sheen*=1.-o; n=normalize(mix(n,normalize(s.normal+d*18.),o)); } }
  // cabezada: muserola, frontalera, carrilleras y testera
  float e=max(f*.7,.0012),lado=abs(q.x); float mu=correa(q.y-uL*.665-.05*q.z,.0135,e); float fr=correa(q.y-.055+.10*q.z,.0115,e)*step(-.155,q.z); float ca2=correa((q.z+.105)-(q.y-uL*.9)*-.02,.0115,e)*step(.02,lado)*step(.0,q.y)*step(q.y,uL*.95); float te=correa(q.y+.022,.0135,e)*step(-.2,q.z); float k=clamp(max(max(mu,fr),max(ca2,te)),0.,1.);
  if(k>0.){ float a=mu>.5||fr>.5||te>.5?atan(q.x,q.z+.10)*.12:q.y; float t=abs(fract(a/.030)-.5)*.030,b=mu>.5?q.y-uL*.665-.05*q.z:fr>.5?q.y-.055+.10*q.z:te>.5?q.y+.022:q.z+.105; float r=length(vec2(t-.0,b)); float oro=1.-smoothstep(.0050,.0062,r); vec3 cu=mix(vec3(.26,.012,.012),vec3(.17,.008,.008),noise(p*90.)); cu=mix(cu,vec3(.78,.47,.13),oro); cu*=1.-.55*smoothstep(.0085,.0125,abs(b)); c=mix(c,cu,k); s.rough=mix(s.rough,mix(.42,.25,oro),k); s.metal=k*oro; s.sheen*=1.-k; s.clear=max(s.clear*(1.-k),.25*k); n=normalize(mix(n,normalize(s.normal+.55*oro*(uF*b+uM*(t))*90.),k*.8)); } }
 float ab=smoothstep(.2,-.9,s.normal.y); s.albedo=c; s.normal=n; s.ao=mix(1.,.72,ab); }`;

// Gualdrapa: aUV2 = sitio en la superficie, aUV = metros (a lo largo del borde, desde el lomo)
const PANO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 a,b; parche(uQ,aUV2,P,a,b); vec3 n=normalize(cross(a,b))*uQ.w; float on=noise(vec2(uv.x*7.,uv.y*3.)); P+=n*(.010+.004*on); N=n; }`;
const PANO_S = `void surf(inout Surface s){ vec2 u=vUV; float v=vUV2.y,lejos=pie(u),dentro=gl_FrontFacing?0.:1.; vec3 n=s.normal;
 float fle=smoothstep(.962,.966,v),x=(u.x+.004*sin(u.y*60.))/.0072; if(fle>.5){ float h=hash11(floor(x)+3.),k=abs(fract(x)-.5)*2.; float r=ign(gl_FragCoord.xy); s.alpha=(k<mix(.80,1.1,smoothstep(.002,.006,lejos))&&v<.985+.015*h)?1.:0.; if(s.alpha<.5) return; }
 float k=u.x/.118+.5+.02*(noise(u*40.)-.5),w=max(fwidth(k),.012),t=abs(fract(k*.5)-.5)*2.; float r=smoothstep(.5-w,.5+w,t); vec3 am=mix(vec3(.80,.43,.030),vec3(.62,.30,.018),fbm(u*5.)),ro=mix(vec3(.43,.012,.010),vec3(.28,.006,.007),fbm(u*5.+9.)); vec3 c=mix(am,ro,r);
 float cos_=smoothstep(.03,.012,abs(t-.5))*(1.-smoothstep(.004,.02,lejos)); c*=1.-.30*cos_*step(.45,fract(u.y*170.));
 float cen=smoothstep(.905,.908,v)*(1.-fle); float g=abs(fract(u.x/.075)-.5)*2.,vv=abs(v-.936)/.022,rom=1.-smoothstep(.80,.90,g*.8+vv*.8); float oro=clamp(cen*(rom+smoothstep(.022,.0245,abs(v-.936)))+fle,0.,1.); c=mix(c,vec3(.25,.006,.010),cen); c=mix(c,vec3(.84,.50,.13),oro); s.metal=oro*.62*(1.-fle*.5);
 float cue=1.-smoothstep(.022,.026,v)*uCuello-(1.-uCuello); cue=clamp(cue,0.,1.); c=mix(c,vec3(.80,.46,.11),cue); s.metal=max(s.metal,cue*.6);
 if(dentro>.5) c*=vec3(.40,.36,.32); float barro=smoothstep(.70,1.02,v+.35*(fbm(u*6.)-.5)); c=mix(c,vec3(.115,.078,.045),barro*.34); c*=1.-.22*smoothstep(.52,.72,fbm(u*4.+3.));
 float tj=1.-smoothstep(.00035,.0011,lejos); if(tj>0.){ vec2 h=u/.0013; n=perturb(n,vWP,u,vec3(-cos(h.x*6.2832)*.35*tj,-cos(h.y*6.2832)*.35*tj,1.)); } float t2=1.-smoothstep(.004,.02,lejos); c*=1.+.16*(noise(u*vec2(380.,80.))-.5)*t2+.16*(noise(u*vec2(70.,420.))-.5)*t2;
 float a0=fbm(u*11.),a1=fbm(u*11.+vec2(.09,0.)),a2=fbm(u*11.+vec2(0.,.09)); n=perturb(n,vWP,u,vec3((a0-a1)*1.9,(a0-a2)*1.9,1.)); if(fle>.5) n=perturb(n,vWP,u,vec3((fract(x)-.5)*1.6,0.,1.));
 s.normal=n; s.albedo=max(c,vec3(0.)); s.rough=mix(.78,.42,s.metal); s.sheen=.38; s.sss=.35; s.ao=1.-.45*dentro; }`;

const COLA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 a,b; float v=aUV2.y; parche(uQ,aUV2,P,a,b); a=normalize(a); b=normalize(b); vec3 n=normalize(cross(a,b)); float g=(aCol.r*2.-1.)*(.35+.65*aCol.g),cu=sin(min(v*3.6,1.5708))*mix(1.,.55,smoothstep(.5,1.,v)); P+=n*g*.085*cu; vec3 l=normalize(a*aCol.r+n*.35*sign(g+.001)); float s=aCol.a*2.-1.,on=sin(v*11.+aCol.b*40.+uTime*3.); P+=a*(s*.052*(.55+.45*cu)+.012*on*v)+n*.012*v*cos(v*9.+aCol.b*30.); N=normalize(n*(g>0.?1.:-1.)+a*s*.6); }`;
const COLA_S = `void surf(inout Surface s){ vec4 t=texture(uPelo,vUV); float r=ign(gl_FragCoord.xy+fract(uFrame*.618)*37.); s.alpha=t.a>.22+.45*r?1.:0.; if(s.alpha<.5) return; float br=vCol.b; vec3 V=normalize(uCam-vWP); float l=t.r*(.6+.6*br); vec3 c=mix(vec3(.16,.145,.135),vec3(.74,.70,.64),smoothstep(.08,.8,l)); s.albedo=c*mix(.45,1.,smoothstep(0.,.25,vUV2.y))*mix(.55,1.,vCol.g); vec3 n=normalize(s.normal); if(dot(n,V)<0.) n=normalize(n-1.6*dot(n,V)*V); s.normal=n; s.rough=.46; s.sss=.8; s.ao=mix(.5,1.,vCol.g); }`;

// Riendas: dos correas de la boca al puño, por fuera del cuello
const RIENDA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float t=aPos.x,l=aPos.z; vec3 a=l<.5?uBocaI:uBocaD,b=uMano,m=mix(a,b,.5)+vec3((l<.5?1.:-1.)*uAncho,-uCae,0.); float q=1.-t; vec3 p=a*q*q+m*2.*q*t+b*t*t,d=normalize((m-a)*q+(b-m)*t),x=normalize(cross(d,vec3(0.,1.,0.))),y=cross(x,d); float an=aPos.y*6.2832; vec3 r=x*cos(an)*.0032+y*sin(an)*.0115; P=p+r; N=normalize(x*cos(an)*3.+y*sin(an)); uv=vec2(t*length(b-a),aPos.y); }`;
const RIENDA_S = `void surf(inout Surface s){ vec3 c=mix(vec3(.26,.012,.012),vec3(.16,.008,.008),noise(vUV*vec2(300.,20.))); float o=step(.86,fract(vUV.x/.09))*step(.25,abs(sin(vUV.y*6.2832))); s.albedo=mix(c,vec3(.78,.47,.13),o*.0); s.rough=.45; s.clear=.2; }`;

export async function buildCaballo(E) {
  const [P, iN, iP] = await Promise.all([E.pack(URLS.pack), bmp(URLS.n), bmp(URLS.pelo)]), X = P.extras, root = E.group(), NA = 9, nc = X.ctrl, tot = nc + NA * 4, nb = 1 + Math.ceil(tot / 2);
  root.matrix = m4();
  // ---- cuerpo: clips empaquetados ----
  const H = X.cabeza, mCuerpo = E.mat({ name: 'caballo', side: 'double', glsl: RUIDO, uniforms: { uN: E.tex(iN, { srgb: false }), uO: H.o, uM: H.m, uF: H.f, uU: H.up, uL: H.largo, uOjo: new Float32Array(X.ojos.flatMap((p) => [...p, 0])), uNar: new Float32Array([.14, 2.655, .862, 0, .222, 2.588, .832, 0]) }, surf: CUERPO_S });
  const cuerpo = E.crew(P, { count: 1, bounds: [0, 1.5, .4, 2.6], meshes: [{ geo: 'cuerpo', mat: mCuerpo }] }); root.add(cuerpo);
  // ---- telas y cola: puntos de control en la textura de huesos (hueso 0 = quieto) ----
  const b_ = P.data.datos.index, B = new Uint8Array(b_.buffer, b_.byteOffset, b_.byteLength), T = {};
  for (const k in X.tela) { const c = X.tela[k], n = nc * 3, L = c.n * n, A = new Float32Array(L); for (let i = 0; i < n; i++) { let v = 0; for (let f = 0; f < c.n; f++) { const j = f * n + i, u = B[c.o + j] | (B[c.o + L + j] << 8); v += (u >>> 1) ^ -(u & 1); A[j] = v * X.paso; } } T[k] = { ...c, A }; }
  const names = Array.from({ length: nb }, (_, i) => 'c' + i), bind = new Float32Array(nb * 16); for (let i = 0; i < nb; i++) for (const k of [0, 5, 10, 15]) bind[i * 16 + k] = 1;
  const q = X.parches.map((p) => [2 + p.o, p.nu, p.nv, p.s]), pano = (n, i) => ({ geo: P.geo[n], mat: E.mat({ name: 'gualdrapa ' + n, side: 'double', alphaTest: .5, glsl: PARCHE + RUIDO, uniforms: { uQ: q[i], uCuello: i }, vert: PANO_V, surf: PANO_S }) });
  const telas = E.crew({ skel: { names, bind, index: {} }, clips: {}, geo: P.geo }, { live: true, count: 1, bounds: [0, 1.3, .3, 2.6], meshes: [pano('grupa', 0), pano('pecho', 1), { geo: P.geo.cola, mat: E.mat({ name: 'cola', side: 'double', alphaTest: .5, glsl: PARCHE + RUIDO, uniforms: { uQ: [2 + nc, 4, NA, 1], uPelo: E.tex(iP, { srgb: false, wrap: 'clamp' }) }, vert: COLA_V, surf: COLA_S }) }] }); root.add(telas);
  const pose = telas.pose(0), K = new Float32Array(nc * 3), K2 = new Float32Array(nc * 3);
  // ---- riendas ----
  const ns = 28, nl = 6, rp = [], ri = []; for (let l = 0; l < 2; l++) for (let i = 0; i <= ns; i++) for (let j = 0; j <= nl; j++) rp.push(i / ns, j / nl, l); for (let l = 0; l < 2; l++) for (let i = 0; i < ns; i++) for (let j = 0; j < nl; j++) { const a = (l * (ns + 1) + i) * (nl + 1) + j, b = a + nl + 1; ri.push(a, b, a + 1, a + 1, b, b + 1); }
  const mR = E.mat({ name: 'riendas', side: 'double', uniforms: { uBocaI: [0, 0, 0], uBocaD: [0, 0, 0], uMano: [0, 0, 0], uAncho: .16, uCae: .10 }, vert: RIENDA_V, surf: RIENDA_S }), riendas = E.obj({ geo: E.geo({ position: new Float32Array(rp), normal: new Float32Array(rp.length).fill(1), uv: new Float32Array(rp.length / 3 * 2), index: new Uint16Array(ri) }), mat: mR, cull: false, static: false }); riendas.visible = false; root.add(riendas);

  // Catmull-Rom en el tiempo
  function tela(k, t, o) { const c = T[k], n = c.n, A = c.A, L = nc * 3; let f = t * c.fps; if (c.loop) f = ((f % n) + n) % n; else f = Math.min(Math.max(f, 0), n - 1.001); const i = Math.floor(f), x = f - i, w = (j) => (c.loop ? ((j % n) + n) % n : Math.min(Math.max(j, 0), n - 1)) * L, a = w(i - 1), b = w(i), d = w(i + 1), e = w(i + 2), x2 = x * x, x3 = x2 * x, c0 = -.5 * x3 + x2 - .5 * x, c1 = 1.5 * x3 - 2.5 * x2 + 1, c2 = -1.5 * x3 + 2 * x2 + .5 * x, c3 = .5 * x3 - .5 * x2; for (let j = 0; j < L; j++) o[j] = A[a + j] * c0 + A[b + j] * c1 + A[d + j] * c2 + A[e + j] * c3; }
  // cola: cada tramo cuelga de donde estaba la grupa un poco antes
  const cl = X.cola, nh = P.skel.names.length, pz = [P.skel.bind[12], P.skel.bind[13], P.skel.bind[14]], grupa = (k, t, o) => { const c = P.clips[k]; let f = t * c.fps; f = c.loop ? ((f % c.frames) + c.frames) % c.frames : Math.min(Math.max(f, 0), c.frames - 1.001); const i = Math.floor(f), x = f - i, a = (c.row + i) * nh * 8, b = a + nh * 8, A = P.anim, Q = [0, 1, 2, 3, 4, 5, 6].map((j) => A[a + j] * (1 - x) + A[b + j] * x), l = Math.hypot(Q[0], Q[1], Q[2], Q[3]), [u, v, w, s] = [Q[0] / l, Q[1] / l, Q[2] / l, Q[3] / l], p = cl, e = v * p[2] - w * p[1] + s * p[0], g = w * p[0] - u * p[2] + s * p[1], h = u * p[1] - v * p[0] + s * p[2]; o[0] = p[0] + 2 * (v * h - w * g) + Q[4]; o[1] = p[1] + 2 * (w * e - u * h) + Q[5]; o[2] = p[2] + 2 * (u * g - v * e) + Q[6]; return o; };
  const g0 = [0, 0, 0], g1 = [0, 0, 0]; function cola(k, t, o, peso) {
    const gal = k === 'galope'; grupa(k, t, g0); let y = 0, z = 0, x = 0; for (let j = 0; j < NA; j++) { grupa(k, t - j * (gal ? .028 : .045), g1); const v = Math.max(0, j - 1) / (NA - 2), a = gal ? .05 + .75 * v + .22 * Math.sin(t * 12.566 - v * 4.2) * v : Math.min(1.5, .55 + 1.9 * v), s = j ? 1.05 / (NA - 1) : 0; if (j) { y -= Math.sin(a) * s; z -= Math.cos(a) * s; x += s * (gal ? .20 * Math.sin(t * 6.283 - v * 3) : .16 * Math.sin(t * 2.094 - v * 2.2)); }
      const w = .5 * v * v * (3 - 2 * v), an = .055 + .11 * Math.sin(Math.min(1, v * 1.35) * 2.2), cx = g0[0] + (g1[0] - g0[0]) * w + x, cy = g0[1] + (g1[1] - g0[1]) * w + y + .02, cz = g0[2] + (g1[2] - g0[2]) * w + z + (j ? 0 : .05); for (let i = 0; i < 4; i++) { const r = (j * 4 + i) * 3; o[r] += (cx + (i - 1.5) * an) * peso; o[r + 1] += cy * peso; o[r + 2] += cz * peso; } } }
  const KC = new Float32Array(NA * 12), est = { clip: 'quieto', t: 0, clip2: null, t2: 0, blend: 0 };
  function set(s) {
    est.clip = s.clip; est.t = s.t || 0; est.clip2 = s.clip2 || null; est.t2 = s.t2 || 0; est.blend = est.clip2 ? s.blend || 0 : 0; const w = est.blend; cuerpo.set(0, est); cuerpo.flush(); tela(est.clip, est.t, K); if (w > 0) { tela(est.clip2, est.t2, K2); for (let i = 0; i < K.length; i++) K[i] += (K2[i] - K[i]) * w; }
    KC.fill(0); cola(est.clip, est.t, KC, 1 - w); if (w > 0) cola(est.clip2, est.t2, KC, w); let o = 8; for (let i = 0; i < nc; i++, o += 4) { pose[o] = K[i * 3]; pose[o + 1] = K[i * 3 + 1]; pose[o + 2] = K[i * 3 + 2]; } for (let i = 0; i < NA * 4; i++, o += 4) { pose[o] = KC[i * 3]; pose[o + 1] = KC[i * 3 + 1]; pose[o + 2] = KC[i * 3 + 2]; } telas.flush();
  }
  const mj = m4(), ms = m4(), mw = m4(), pc = P.skel.index.Cabeza * 16 + 12, enCabeza = (p, o) => { const a = p[0] - P.skel.bind[pc], b = p[1] - P.skel.bind[pc + 1], c = p[2] - P.skel.bind[pc + 2]; for (let k = 0; k < 3; k++) o[k] = mj[k] * a + mj[4 + k] * b + mj[8 + k] * c + mj[12 + k]; }, hu = [0, 0, 0];
  function monta(J, escala = 1) {
    cuerpo.joint(0, 'silla', ms); mulM(mw, root.matrix, ms); if (!J.root.matrix) J.root.matrix = m4(); const R = J.root.matrix; for (let c = 0; c < 3; c++) { const l = escala / Math.hypot(mw[c * 4], mw[c * 4 + 1], mw[c * 4 + 2]); for (let k = 0; k < 3; k++) R[c * 4 + k] = mw[c * 4 + k] * l; R[c * 4 + 3] = 0; } for (let k = 0; k < 3; k++) R[12 + k] = mw[12 + k]; R[15] = 1;
    riendas.visible = !!J.puno && J.root.visible; if (!riendas.visible) return; J.puno(hu); const e = escala / Math.hypot(mw[0], mw[1], mw[2]), u = mR.u; for (let k = 0; k < 3; k++) u.uMano[k] = (ms[k] * hu[0] + ms[4 + k] * hu[1] + ms[8 + k] * hu[2]) * e + ms[12 + k]; cuerpo.joint(0, 'Cabeza', mj); enCabeza(X.boca[0], u.uBocaI); enCabeza(X.boca[1], u.uBocaD);
  }
  const hueso = (n, o = m4()) => { cuerpo.joint(0, n, mj); return mulM(o, root.matrix, mj); };
  set({ clip: 'quieto', t: 0 });
  return { root, set, monta, hueso, fase: X.fase, riendas, partes: { cuerpo, telas }, dur: { galope: .5, quieto: 3, encabritado: 3.2 } };
}
