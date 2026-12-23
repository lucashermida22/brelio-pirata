// «ANA» en oro macizo, con su corona, confeti y cuatro estandartes. No trae luces propias: refleja lo que haya en E.env.
// Metros; las letras están de pie en y = 0, en el origen, mirando a +Z. letras(k), corona(k), banderas(k) y confeti(u,on) son funciones puras de k/u.
import { clamp, lerp, smooth, m4, rng, wobble } from '../engine/math.js';
import { cylinder, lathe, merge, at } from '../engine/shapes.js';
import { abrePaquete } from './atrezo-paquete.js';
import { geoCorona, matCorona, BASE, REFLECTOR } from './atrezo-corona.js';
const URL_ORO = new URL('../assets/ana-atrezo-oro.pack', import.meta.url).href;
export const ANCHO = 8.7, ALTO = 3, X_LETRA = [-2.90, 0, 2.90];

// distancia al borde de la letra para incrustar el esmalte (0–255 = 0–34 cm)
function campo({ caja, anillos }, W = 256, H = 272) {
  const [x0, y0, x1, y1] = caja, S = []; for (const R of anillos) for (let i = 0, k = R.length - 1; i < R.length; k = i++) S.push(R[k][0], R[k][1], R[i][0], R[i][1]); const F = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = lerp(x0, x1, (i + .5) / W), y = lerp(y0, y1, (j + .5) / H); let m = 1e9, d = false;
    for (let q = 0; q < S.length; q += 4) { const ax = S[q], ay = S[q + 1], bx = S[q + 2], by = S[q + 3], dx = bx - ax, dy = by - ay; let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - ax - dx * t, ey = y - ay - dy * t, e = ex * ex + ey * ey; if (e < m) m = e; if ((ay > y) !== (by > y) && x < dx * (y - ay) / dy + ax) d = !d; }
    F[j * W + i] = Math.round(clamp(d ? Math.sqrt(m) / .34 : 0) * 255);
  }
  return { width: W, height: H, data: F, format: 'r8' };
}
const LETRA = `
vec4 esmalte(float d,float w){ float a=smoothstep(.146-w,.146+w,d)*smoothstep(.194+w,.194-w,d)+smoothstep(.236-w,.236+w,d)*smoothstep(.284+w,.284-w,d); float f=min(abs(d-.170),abs(d-.260)); return vec4(a,f,0.,0.); }
void surf(inout Surface s){ vec2 q=vUV; float ao=vCol.a; vec3 n0=normalize(vN),p=vec3(q,vOP.z); float d=texture(uCampo,(q-uCaja.xy)/(uCaja.zw-uCaja.xy)).r*.34; float cara=smoothstep(.985,.998,normalize(vNO).z)*step(.29,vOP.z);
  float f=fbm(p*1.7),g=fbm(p*7.),ray=noise(vec3(p.x*3.+p.y*.6,p.y*140.,p.z*140.))*noise(p*vec3(60.,4.,60.)); float suc=smoothstep(.55,.12,ao); s.metal=1.; s.albedo=mix(vec3(1.,.645,.235),vec3(1.,.72,.315),f); s.albedo=mix(s.albedo,vec3(.24,.10,.03),suc*.75); s.rough=mix(.115+.10*smoothstep(.35,.75,g)+.05*ray,.235+.09*g+.10*ray,cara); s.rough=mix(s.rough,.55,suc); s.ao=ao; s.clear=0.;
  float on=noise(p*1.35)*.0085+noise(p*3.7+3.)*.0016; float w=max(fwidth(d),.0012); vec4 e=esmalte(d,w); float a=e.x*cara; float borde=(smoothstep(.034,.026,e.y)-smoothstep(.026,.022,e.y)); s.normal=bulto(s.normal,vWP,on*uEsc+(-a*.010+borde*cara*.004)*uEsc*smoothstep(.013,.004,w),1.);
  if(a>.5){ float c=smoothstep(.024,.0,e.y),h=fbm(p*23.); vec3 V=normalize(uCam-vWP); s.metal=0.; s.albedo=mix(vec3(.23,.002,.006),vec3(.60,.010,.016),.35+.65*c)*(.82+.36*h); s.rough=.09+.05*g; s.clear=1.; s.ao=.9; s.normal=normalize(mix(s.normal,normalize(vWN),.75)); s.emissive=vec3(.05,.0006,.001)*(1.+2.*pow(1.-max(dot(s.normal,V),0.),2.)); }
  s.emissive+=reflector(s.normal,s.rough,mix(s.albedo,vec3(.10),a))*uRelleno*s.ao; float y=vOP.y; float fr=exp(-abs(y-uFrente.x)*uFrente.z)*uFrente.y; float bar=exp(-pow((q.x+q.y*.45-uBarre.x)*3.2,2.))*uBarre.y; s.emissive+=vec3(1.,.56,.16)*(fr*3.2+bar*1.1*(1.-a*.6)); }`;
const LETRA_V = 'out vec3 vNO; out vec3 vWN; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vNO=aNrm; vWN=N; }';
const TELA_V = `out vec2 vT; vec3 pano(vec2 a,float t,float f,float k){ float s=a.x*uTam.x,L=k*uTam.x,r=.055+.05*(1.-k); float x=min(s,L),z=0.; if(s>L){ float g=(s-L)/r; x=L+r*sin(g)*.9; z=r*(1.-cos(g)); }
    float m=x/uTam.x,y=a.y*uTam.y,w=k*uViento.x; float A=w*pow(m,.85)*(.55+.45*smoothstep(1.,.1,a.y)); float q=x*2.6-t*3.6+y*.52+f*5.; z+=A*(.30*sin(q)+.11*sin(q*1.9+y*1.3+f)+.045*sin(q*3.7-y*2.3)); x-=A*.17*(1.+cos(q*2.))*m; x+=A*.05*sin(y*2.+t*2.); y-=.20*m*m*(.5+.5*uViento.y)+A*.05*sin(q*.5); return vec3(x,y,z); }
  void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float t=uTime,f=iData.x,k=uK; vec2 a=aUV; vec3 p=pano(a,t,f,k),px=pano(a+vec2(.01,0.),t,f,k),py=pano(a+vec2(0.,.01),t,f,k); P=p; N=normalize(cross(px-p,py-p)); vT=a; }`;
const TELA_S = `in vec2 vT; void surf(inout Surface s){ float x=vT.x,y=vT.y; float b=floor(clamp(x,0.,.9999)*9.),r=mod(b,2.),e=abs(fract(x*9.+.5)-.5)/9.; float h=(.5+.5*sin(x*1900.))*(.5+.5*sin(y*7600.)),f=fbm(vec2(x*7.,y*22.)); vec3 c=r>.5?vec3(.43,.009,.016):vec3(.80,.445,.040); float cost=smoothstep(.0,.0016,e); c*=mix(.74,1.,cost)*(.82+.30*f)*mix(1.,.86+.2*h,smoothstep(12.,4.,distance(uCam,vWP)));
  float bor=max(smoothstep(.985,.988,x),max(smoothstep(.012,.008,x),smoothstep(.0045,.0035,y))); c=mix(c,vec3(.58,.33,.07),bor); if(y<.012){ float fl=fract(x*46.); if(y<.0095&&abs(fl-.5)>.34) discard; c=vec3(.78,.46,.10)*(.6+.6*sin(fl*3.14)); }
  s.albedo=c; s.rough=.62; s.sheen=.35; s.sss=.45; vec3 V=normalize(uCam-vWP); float tr=max(dot(-s.normal*sign(dot(s.normal,V)),uContraD.xyz),0.); s.emissive=c*uContra.rgb*tr*.42*(.85+.3*h); }`;
// confeti: todo sale de u y de una semilla por papel
const CONF_V = `out vec3 vC; mat3 gira(vec3 a,float g){ float c=cos(g),s=sin(g),o=1.-c; return mat3(a.x*a.x*o+c,a.x*a.y*o+a.z*s,a.x*a.z*o-a.y*s,a.x*a.y*o-a.z*s,a.y*a.y*o+c,a.y*a.z*o+a.x*s,a.x*a.z*o+a.y*s,a.y*a.z*o-a.x*s,a.z*a.z*o+c); }
  void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float u=uU+(uTime-uT0); vec4 h=iData; vec3 h2=hash33(h.xyz*91.7+h.w*13.); float v=1.15+.95*h2.x,y0=uCaida.x+h.y*uCaida.y,t=u; float y=y0-v*t,yt=y; float susp=smoothstep(uCaida.z,uCaida.z+.25,y); y=max(y,uCaida.z+.012+h2.z*.02); float tc=min(t,(y0-uCaida.z)/v);
    float w=2.2+3.2*h2.y,fa=h.w*6.2832; vec3 c=vec3((h.x-.5)*uArea.x,y,(h.z-.5)*uArea.y); c.x+=.42*sin(tc*w*.5+fa)+.18*sin(tc*w*1.1+fa*3.)+uAire.x*tc; c.z+=.36*cos(tc*w*.43+fa*2.)+uAire.y*tc; c.y+=.10*sin(tc*w+fa)*susp;
    vec3 e=normalize(h2-.5+vec3(.001,.6*(h.w-.5),0.)); mat3 R=gira(e,fa+tc*w*(1.4+h.x))*gira(vec3(0.,0.,1.),fa*3.); vec3 lp=aPos; float tipo=step(.86,h2.z); vec2 tam=tipo>.5?vec2(.105,.075):mix(vec2(.040,.075),vec2(.055,.055),step(.5,h2.x)); lp.xy*=tam; float cu=(aPos.y*aPos.y-.3)*.022*(h2.y*2.-1.+.4*sin(t*w*2.)); lp.z+=cu; vec3 ln=normalize(vec3(0.,-aPos.y*.044*(h2.y*2.-1.)/tam.y*.5,1.)); vec3 q=R*lp,n=R*ln; vec3 q2=vec3(lp.x*cos(fa)-lp.y*sin(fa),lp.z*.6,lp.x*sin(fa)+lp.y*cos(fa)); q=mix(q2,q,susp); n=normalize(mix(vec3(0.,1.,0.),n,susp));
    float ve=step(h2.y*.999,uOn)*step(-.2,u); P=(c+q*1.15*uTamC)*ve+vec3(0.,-500.,0.)*(1.-ve); N=n; vC=vec3(tipo,h.w,h2.x); uv=aUV; }`;
const CONF_S = `in vec3 vC; void surf(inout Surface s){ vec3 c; if(vC.x>.5){ float b=mod(floor(clamp(vUV.x,0.,.999)*9.),2.); c=b>.5?vec3(.50,.010,.018):vec3(.92,.56,.06); } else c=vC.y<.46?vec3(.60,.012,.020):vC.y<.92?vec3(.95,.60,.10):vec3(.92,.88,.80); s.albedo=c*(.9+.2*vC.z); bool or_=vC.x<.5&&vC.y>=.46&&vC.y<.80; s.metal=or_?.85:0.; s.rough=or_?.28:.55; s.sss=.7; s.clear=vC.y<.46?.4:0.; vec3 V=normalize(uCam-vWP); s.emissive=c*uContra.rgb*max(dot(-s.normal*sign(dot(s.normal,V)),uContraD.xyz),0.)*.30; }`;
const GLINT_V = 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=uDonde.xyz,f=normalize(c-uCam),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f); c-=f*.35; float g=.35+uDonde.w*.5; vec2 q=vec2(aPos.x*cos(g)-aPos.y*sin(g),aPos.x*sin(g)+aPos.y*cos(g)); P=c+(r*q.x+u*q.y)*(uTamG*min(1.,distance(c,uCam)*.075)*(.35+.65*uDonde.w)); N=-f; uv=aPos.xy; }';
const GLINT_S = 'void surf(inout Surface s){ vec2 p=abs(vUV); float r=length(vUV); float e=.0016/(p.y*p.y+.0009)*smoothstep(1.,.0,p.x)*smoothstep(1.,.2,r)+.0016/(p.x*p.x+.0009)*smoothstep(.75,.0,p.y); vec2 d=abs(vec2(vUV.x+vUV.y,vUV.x-vUV.y))*.707; e+=.35*(.0010/(d.x*d.x+.0008)*smoothstep(.45,.0,d.y)+.0010/(d.y*d.y+.0008)*smoothstep(.45,.0,d.x)); e+=1.6*exp(-r*r*70.)+.22*exp(-r*r*9.); s.albedo=vec3(0.); s.emissive=vec3(1.,.86,.60)*e*uDonde.w*uDonde.w*2.6; s.alpha=1.; }';

export async function buildOro(E, { q = 1, confeti: nC = 2500 } = {}) {
  const hi = q >= .6, root = E.group(), PO = await abrePaquete(E, URL_ORO), dyn = { static: false };
  // ---- letras ----
  const relleno = [.34, .27, .19], eje = [0, 0, 1], mat = {}; for (const L of ['A', 'N']) { mat[L] = E.mat({ name: 'oro-letra', uniforms: { uCampo: E.tex(campo(PO.extras[L]), { srgb: false, wrap: 'clamp', mips: false }), uCaja: PO.extras[L].caja, uEsc: 1, uRelleno: relleno, uEje: eje, uFrente: [0, 0, 3], uBarre: [0, 0] }, glsl: BASE + REFLECTOR, vert: LETRA_V, surf: 'in vec3 vNO; in vec3 vWN;\n' + LETRA }); }
  const let_ = X_LETRA.map((x, i) => { const L = i === 1 ? 'N' : 'A', g = E.group({ pos: [x, 0, 0] }), o = E.obj({ geo: PO.geo['letra' + L], mat: mat[L], ...dyn }); o.u = { uFrente: [0, 0, 3], uBarre: [0, 0] }; g.add(o); root.add(g); return { g, o }; });
  // ---- corona sobre la última A ----
  const ESC = 7.6, gC = E.group(), oC = E.obj({ geo: E.geo(geoCorona(PO.datos.corona)), mat: matCorona(E, { pulido: 1, relleno, eje }), ...dyn }); gC.add(oC); root.add(gC); gC.scale = ESC;
  const donde = [0, 0, 0, 0], oG = E.obj({ geo: E.geo({ position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array(8), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }), mat: E.mat({ name: 'oro-destello', blend: 'add', unlit: true, side: 'double', cast: false, depthTest: false, uniforms: { uDonde: donde, uTamG: 1.5 }, vert: GLINT_V, surf: GLINT_S }), cull: false, order: 9, ...dyn }); root.add(oG); oG.visible = false;
  // ---- estandartes ----
  const TW = 1.7, TH = 6, LZ = 8.4, SITIO = [[-7.8, -1.2, .2], [-3.75, -2.5, .06], [3.75, -2.5, -.06], [10.6, -1.6, -.2]], nx = hi ? 34 : 18, ny = hi ? 56 : 28, gp = (nx + 1) * (ny + 1), g = { position: new Float32Array(gp * 3), normal: new Float32Array(gp * 3), uv: new Float32Array(gp * 2), index: new Uint16Array(nx * ny * 6) };
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { g.uv[k * 2] = i / nx; g.uv[k * 2 + 1] = j / ny; g.position[k * 3] = i / nx * TW; g.position[k * 3 + 1] = j / ny * TH; g.normal[k * 3 + 2] = 1; } for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; g.index[k++] = a; g.index[k++] = a + 1; g.index[k++] = a + nx + 2; g.index[k++] = a; g.index[k++] = a + nx + 2; g.index[k++] = a + nx + 1; }
  const contra = [0, 0, 0], contraD = [0, 0, 1], uK = { uTam: [TW, TH], uViento: [1, .5], uK: 0, uContra: contra, uContraD: contraD }, mT = E.mat({ name: 'oro-estandarte', side: 'double', uniforms: uK, vert: TELA_V, surf: TELA_S });
  const MB = new Float32Array(64), ML = new Float32Array(64), DB = new Float32Array(16); const banda = E.group(); root.add(banda); SITIO.forEach(([x, z, r], i) => { const c = Math.cos(r), s = Math.sin(r), b = i * 16; for (const M of [MB, ML]) { M[b] = c; M[b + 2] = -s; M[b + 5] = 1; M[b + 8] = s; M[b + 10] = c; M[b + 15] = 1; } DB[i * 4] = .21 + i * .37; });
  const pLan = [[0, 0], [.034, 0], [.034, .1], [.028, 1], [.024, LZ - .62], [.046, LZ - .60], [.046, LZ - .54], [.026, LZ - .50], [.030, LZ - .42], [.075, LZ - .26], [.050, LZ - .12], [0, LZ + .10]].map(([r, y]) => [Math.max(r, .0005), y]);
  const oB = E.obj({ geo: E.geo(g), mat: mT, instances: MB, inst: DB, cull: false, bounds: [0, 4, 0, 14], ...dyn }), oL = E.obj({ geo: E.geo(merge([lathe(pLan, 14), at(cylinder(.013, .013, TW + .16, 8), 0, 0, 0)].slice(0, 1))), mat: E.mat({ name: 'oro-lanza', glsl: BASE, surf: `void surf(inout Surface s){ float y=vOP.y; if(y>${(LZ - .65).toFixed(2)}){ s.metal=1.; s.albedo=vec3(1.,.68,.27); s.rough=.2+.1*noise(vOP*40.); } else { float v=noise(vec3(vOP.xz*60.,y*2.5)); float t=step(.5,fract(y*.9+atan(vOP.x,vOP.z)/6.2832)); s.albedo=mix(vec3(.42,.02,.02),vec3(.72,.42,.06),t)*(.7+.5*v); s.rough=.5; s.clear=.3; } s.ao=1.; }` }), instances: ML, bounds: [0, 4, 0, 14], ...dyn }); banda.add(oB, oL);
  // ---- confeti ----
  const R = rng(91), n = Math.round(nC * (hi ? 1 : .5)), MC = new Float32Array(n * 16), DC = new Float32Array(n * 4); for (let i = 0; i < n; i++) { MC[i * 16] = MC[i * 16 + 5] = MC[i * 16 + 10] = MC[i * 16 + 15] = 1; for (let k = 0; k < 4; k++) DC[i * 4 + k] = R(); }
  const cg = { position: new Float32Array(30), normal: new Float32Array(30), uv: new Float32Array(20), index: new Uint16Array(24) }; for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) { const k = j * 2 + i; cg.position[k * 3] = i * 2 - 1; cg.position[k * 3 + 1] = j / 2 - 1; cg.normal[k * 3 + 2] = 1; cg.uv[k * 2] = i; cg.uv[k * 2 + 1] = j / 4; if (j < 4 && !i) cg.index.set([k, k + 1, k + 3, k, k + 3, k + 2], j * 6); }
  const uC = { uU: 0, uT0: 0, uOn: 0, uCaida: [3.5, 20, 0], uArea: [40, 30], uAire: [.18, .05], uTamC: 1, uContra: contra, uContraD: contraD }, mC = E.mat({ name: 'oro-confeti', side: 'double', cast: false, uniforms: uC, vert: CONF_V, surf: CONF_S }), oConf = E.obj({ geo: E.geo(cg), mat: mC, instances: MC, inst: DC, cull: false, bounds: [0, 8, 0, 60], ...dyn }); root.add(oConf); oConf.visible = false;

  // ── gestos ──
  const back = (x, s = 1.15) => { const t = clamp(x) - 1; return 1 + t * t * ((s + 1) * t + s); };
  function letras(k) {
    for (let i = 0; i < 3; i++) { const e = clamp((k - i * .17) / .66), { g, o } = let_[i], y = back(e, 1.0); g.pos[1] = -3.35 * (1 - y); g.rot[1] = (i - 1 || .4) * -.55 * (1 - smooth(0, 1, e)); g.rot[0] = -.10 * Math.sin(e * Math.PI) * (1 - e); g.dirty = true; g.visible = e > .002; o.u.uFrente[0] = -g.pos[1]; o.u.uFrente[1] = e < 1 ? .9 * Math.pow(1 - e, .7) : 0; o.u.uBarre[1] = k > .62 && k < 1 ? Math.sin((k - .62) / .38 * Math.PI) : 0; o.u.uBarre[0] = lerp(-3.4, 5.4, smooth(.60, 1, k)) - i * .9; }
  }
  const COR = { x: X_LETRA[2] + .13, y: 2.70, z: .02, rx: .07, rz: -.235 };
  function corona(k) {
    gC.visible = k > 0; const f = clamp(k / .66), v = clamp((k - .66) / .34), baja = 1 - Math.pow(1 - f, 2.1) * (1 + .0 * f), y = 7.5 * (1 - baja), w = v > 0 ? Math.exp(-4.6 * v) * smooth(1, .8, v) : 0, bota = v > 0 && v < .24 ? .9 * v * (.24 - v) * 4 : 0;
    gC.pos[0] = COR.x + .10 * (1 - f); gC.pos[1] = COR.y + y + bota; gC.pos[2] = COR.z; gC.rot[0] = COR.rx * smooth(.45, .72, k) + w * .085 * Math.sin(v * 21) + .05 * Math.sin(f * 5) * (1 - f); gC.rot[2] = COR.rz * smooth(.40, .74, k) + w * .10 * Math.cos(v * 21) * smooth(0, .08, v); gC.rot[1] = 0; oC.rot[1] = -.10 - 2.4 * Math.pow(1 - clamp(k / .8), 2); oC.dirty = gC.dirty = true;
    const b = k > .80 && k < 1 ? Math.sin((k - .80) / .20 * Math.PI) : 0; oG.visible = b > .01; donde[0] = COR.x - .13; donde[1] = COR.y + 1.28; donde[2] = COR.z + .74; donde[3] = b; oG.dirty = true;
  }
  let t0 = 0;
  function banderas(k) { banda.visible = k > 0; const e = clamp(k); mT.u.uK = Math.max(.02, 1 - Math.pow(1 - clamp((e - .25) / .75), 2.4)); const y = -LZ * (1 - (1 - Math.pow(1 - clamp(e / .42), 3))); for (let i = 0; i < 4; i++) { ML[i * 16 + 12] = SITIO[i][0]; ML[i * 16 + 13] = y; ML[i * 16 + 14] = SITIO[i][1]; const c = Math.cos(SITIO[i][2]), s = Math.sin(SITIO[i][2]); MB[i * 16 + 12] = SITIO[i][0] + c * .035; MB[i * 16 + 13] = y + LZ - .75 - TH; MB[i * 16 + 14] = SITIO[i][1] - s * .035; } oL.setInstances(ML, 4); oB.setInstances(MB, 4); }
  function confeti(u, on = 1) { const o = on === true ? 1 : +on || 0; oConf.visible = o > 0 && u > -.2; mC.u.uU = u; mC.u.uT0 = t0; mC.u.uOn = o; }
  // sol a contraluz: enciende la tela y el papel vistos por el lado contrario. dir = del sujeto hacia el sol, en el mundo; color = irradiancia
  function contraluz(dir, color) { const l = Math.hypot(dir[0], dir[1], dir[2]) || 1; for (let i = 0; i < 3; i++) { contraD[i] = dir[i] / l; contra[i] = color[i]; } }
  const c = () => ({ pos: [0, 0, 0], target: [0, 0, 0], fov: 32, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000 }), a1 = c(), a2 = c(), a3 = c(), ps = (a, x, y, z) => { a[0] = x; a[1] = y; a[2] = z; };
  const cams = {
    heroe(u, k = u / 4) { ps(a1.pos, lerp(-3.6, -1.6, k), lerp(.75, 1.05, k), lerp(11.8, 10.6, k)); ps(a1.target, .15, 2.05, 0); a1.fov = 36; a1.focus = 11; a1.aperture = .012; return a1; },
    corona(u, k = u / 2.5) { ps(a2.pos, lerp(1.0, 1.5, k), lerp(2.1, 2.3, k), lerp(5.4, 5.0, k)); ps(a2.target, 2.85, 2.95, 0); a2.fov = 34; a2.focus = 5.2; a2.aperture = .02; return a2; },
    lejos(u, k = u / 5) { ps(a3.pos, lerp(2.2, -1.2, k), lerp(1.5, 2.1, k), lerp(16.5, 18.5, k)); ps(a3.target, 0, 3.1, 0); a3.fov = 36; a3.focus = 0; return a3; },
  };
  letras(1); corona(1); banderas(1); confeti(0, 0);
  return { root, xCorona: X_LETRA[2], letras, corona, banderas, confeti, contraluz, relleno: (rgb, giro = 0) => { for (let i = 0; i < 3; i++) relleno[i] = rgb[i]; eje[0] = Math.sin(giro); eje[2] = Math.cos(giro); }, cams, capture: [0, 2.2, 5.5], opciones: { confeti: mC.u, viento: mT.u.uViento }, update(t) { t0 = t; } };
}
