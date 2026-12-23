// Gaudí, el pavo capataz y los carteles de la Sagrada Família.
//   const G = await buildGente(E, { q });  scene.add(G.root)
//   G.gaudi.set({ pos, yaw, clip, t, clip2, t2, blend, scale, matrix, visible, gesto, lagrimas })   y G.gaudi.flush() no hace falta: lo hace G.update
//      gesto: [llanto, alegría, fuerza, horror, párpado] 0..1; sin él, el del clip
//   G.pavo.set({ …lo mismo, objeto: 'carpeta' | 'libreta' | 'multa' | 'tarjeta' | '' })   sin «objeto», cada clip saca su papel
//   const c = G.cartel('OBRA TERMINADA', { w, h, color, alto, postes });  scene.add(c.root);  c.pon('FALTAN 144\nAÑOS MÁS')
//   G.gaudi.dur[clip] · G.gaudi.info[clip] (golpe, balon, v) · G.gaudi.joint(hueso, out) matriz en el mundo del grupo
// Modelos y movimientos: tools/sagrada_gente.py y tools/sagrada_pavo.py. Licencias en CREDITOS-gente.txt.
import { peloS, sol, RUIDO } from '../ana/jinete.js';
import { m4 } from '../engine/math.js';
import { creaPavo, lienzo } from './pavo.js';
import { box, merge, at, paint } from '../engine/shapes.js';

const U = { gaudi: new URL('../assets/sagrada-gaudi.pack', import.meta.url).href, gc: new URL('../assets/sagrada-gaudi-c.webp', import.meta.url).href, gn: new URL('../assets/sagrada-gaudi-n.webp', import.meta.url).href, pelo: new URL('../assets/ana-jinete-pelo.webp', import.meta.url).href };
const pausa = () => new Promise((r) => setTimeout(r));      // las texturas grandes se suben de una en una, con el partido aún en pantalla
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// ---- gestos: una textura con el desplazamiento de cada vértice para cada gesto (y, en la cara, el de su normal) ----
const NG = 5, MORFO = `
#ifdef VERTEX
void gesto(inout vec3 P,inout vec3 N){ int y0=gl_VertexID>>11,x=gl_VertexID&2047; int f=int(uFilas); for(int k=0;k<5;k++){ float g=k<4?uGesto[k]:uParp; if(g<.004) continue; P+=g*texelFetch(uMorf,ivec2(x,y0+k*f),0).xyz; N+=g*texelFetch(uMorf,ivec2(x,y0+(k+5)*f),0).xyz; } N=normalize(N); }
#endif
`;
function morfos(E, P, n) {
  const N = P.data[n].position.length / 3, f = Math.ceil(N / 2048), D = new Float32Array(2048 * f * NG * 2 * 4);
  for (let k = 0; k < NG; k++) for (const [pre, fila] of [[`${n}_${k}`, k], [`${n}_n${k}`, k + NG]]) { const m = P.data[pre]?.position; if (!m) continue; const o = fila * f * 2048 * 4; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) D[o + i * 4 + j] = m[i * 3 + j]; }
  return { tex: E.tex({ width: 2048, height: f * NG * 2, data: D, format: 'rgba32f' }, { mips: false, filter: 'nearest', wrap: 'clamp', srgb: false }), f };
}

// ---- Gaudí ----
const ROPA_S = `void surf(inout Surface s){ vec3 a=texture(uMap,vUV).rgb; s.albedo=a; s.ao=1.; float piel=smoothstep(1.35,1.75,a.r/max(a.b,.004))*smoothstep(.10,.18,a.r)*step(.79,vUV.y/.8); float zap=(1.-piel)*(1.-smoothstep(.075,.10,vOP.y));
 float f=length(fwidth(vOP)),w=1.-smoothstep(.0006,.003,f); if(piel<.5&&zap<.5){ vec3 h=vOP*vec3(900.,700.,900.); float t=noise(h)*.6+noise(vOP*310.)*.4-.5; s.albedo*=1.+.5*w*t; s.normal=bulto(s.normal,vOP*620.,.30*w); }
 s.sss=.5*piel; s.rough=mix(mix(.88,.46,piel),.42,zap); s.sheen=.30*(1.-piel)*(1.-zap); s.clear=.12*zap; if(piel>.5) s.normal=bulto(s.normal,vOP*900.,.22*w); }`;
const CARA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ gesto(P,N); }`;
const CARA_S = `void surf(inout Surface s){ int k=int(vCol.r*2.55+.5); vec4 t=texture(uMap,vUV); s.ao=1.; if(k==2){ s.alpha=t.a*1.25>.08+.9*ign(gl_FragCoord.xy+fract(uFrame*.618)*37.)?1.:0.; s.albedo=vec3(1.,.98,.95)*lum(t.rgb); s.rough=.7; s.sheen=.1; s.sss=.15; return; }
 vec2 u=vec2(vUV.x*2.-1.,vUV.y*1.25); vec3 a=t.rgb; a=mix(a,vec3(1.,.97,.92)*min(lum(a)*2.6,.78),smoothstep(1.762,1.774,vOP.y+.010*(noise(vOP*90.)-.5))*.85); s.albedo=a;      // el mechón de delante, también cano
 if(u.y>.82&&u.x>.18&&u.x<.36){ s.rough=.10; s.clear=1.; s.sss=.2; s.albedo=a*.92; s.normal=normalize(vN); if(!gl_FrontFacing) s.normal=-s.normal; return; }
 if(u.y>.58&&u.x<.23){ float d=smoothstep(uBoca-.045,uBoca+.004,vOP.z); s.albedo=a*mix(.10,1.,d*d); s.ao=mix(.2,.95,d); s.rough=.22; s.clear=.6; s.sss=.5; return; }
 float blanco=smoothstep(1.55,1.18,a.r/max(a.b,.004)),x=abs(u.x-.5),lab=exp(-pow(x/.055,4.)-pow(abs(u.y-.407)/.013,4.)),grasa=smoothstep(.10,.0,x)*smoothstep(.42,.2,u.y);
 float pf=1.-smoothstep(.0004,.0016,length(fwidth(vOP))); s.normal=bulto(s.normal,vOP*1150.,.42*pf*(1.-blanco)); s.normal=bulto(s.normal,vOP*430.,.16*pf);
 s.sss=mix(.55,.2,blanco); s.rough=mix(.52-.10*grasa-.12*lab,.8,blanco)+.07*(noise(vOP*300.)-.5); s.clear=.10*(1.-blanco)+.2*lab;
 // lágrimas: dos regueros por mejilla que bajan despacio, con una gota gorda delante
 if(uLlanto>.01){ float q=u.x-.5,e=abs(q),y=u.y,on=0.,go=0.; for(int i=0;i<2;i++){ float c=(i==0?.060:.083)+.010*sin(y*46.+float(i)*2.)+(y-.29)*(i==0?.10:.22),fr=fract(uTime*(i==0?.47:.33)+float(i)*.4+step(0.,q)*.27),g=mix(.29,.44,fr); float h=smoothstep(.0052,.0022,abs(e-c)); on=max(on,h*smoothstep(.287,.297,y)*smoothstep(.45,.40,y)); go=max(go,smoothstep(.0085,.003,length(vec2(e-c,(y-g)*.7)))); }
  float w=clamp(on+go,0.,1.)*uLlanto; vec2 g2=vec2(dFdx(w),dFdy(w)); s.rough=mix(s.rough,.06,w); s.clear=max(s.clear,w); s.albedo*=1.-.18*on*uLlanto; s.normal=normalize(s.normal-(dFdx(vWP)*g2.x+dFdy(vWP)*g2.y)/max(dot(fwidth(vWP),fwidth(vWP)),1e-9)*.0035); } }`;
const PELO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 n=N; gesto(P,N); N=n; float t=aCol.r; P+=t*t*(uViento*.02+.0011*vec3(sin(uTime*2.1+P.x*60.),0.,cos(uTime*1.7+P.y*50.))*(1.+20.*length(uViento))); }`;

async function creaGaudi(E) {
  const [P, iC, iN, iP] = await Promise.all([E.pack(U.gaudi), bmp(U.gc), bmp(U.gn), bmp(U.pelo)]), X = P.extras, info = X.clips, map = E.tex(iC, { wrap: 'clamp' }), nor = (await pausa(), E.tex(iN, { srgb: false, wrap: 'clamp' })), pel = (await pausa(), E.tex(iP, { srgb: false, wrap: 'clamp' }));
  await pausa(); const mc = morfos(E, P, 'cara'), mp = morfos(E, P, 'pelo'), gesto = [0, 0, 0, 0], solD = [0, 1, 0], solC = [0, 0, 0], viento = [0, 0, 0], com = { uGesto: gesto, uParp: 0 };
  const M = {
    ropa: E.mat({ name: 'gaudi-ropa', side: 'double', map, normalMap: nor, normalScale: 1.2, glsl: RUIDO, surf: ROPA_S }),
    cara: E.mat({ name: 'gaudi-cara', side: 'double', alphaTest: .5, map, normalMap: nor, normalScale: 1.35, glsl: MORFO + RUIDO, uniforms: { ...com, uMorf: mc.tex, uFilas: mc.f, uLlanto: 0, uBoca: X.cabeza[2] + .10 }, vert: CARA_V, surf: CARA_S }),
    pelo: E.mat({ name: 'gaudi-pelo', side: 'double', alphaTest: .5, glsl: MORFO + RUIDO, uniforms: { ...com, uMorf: mp.tex, uFilas: mp.f, uPelo: pel, uSolD: solD, uSolC: solC, uViento: viento }, vert: PELO_V, surf: peloS('vec3(.40,.385,.355)', 'vec3(.90,.885,.85)', 'vec3(1.,.98,.95)') }),
  };
  const crew = E.crew(P, { count: 1, meshes: [{ geo: 'ropa', mat: M.ropa }, { geo: 'cara', mat: M.cara }, { geo: 'pelo', mat: M.pelo }] }), est = { clip: 'espera', t: 0, clip2: null, t2: 0, blend: 0, gesto: null, lagrimas: null }, g1 = new Float32Array(NG), g2 = new Float32Array(NG), W = m4();
  const lee = (c, t, o) => { const k = info[c], n = k.gesto.length, f = t * 24, a = k.loop ? ((f % n) + n) % n : Math.min(Math.max(f, 0), n - 1), i = Math.floor(a), j = k.loop ? (i + 1) % n : Math.min(i + 1, n - 1), q = a - i; for (let m = 0; m < NG; m++) o[m] = k.gesto[i][m] * (1 - q) + k.gesto[j][m] * q; };
  return {
    crew, info, P, viento, golpe: info.chilena.golpe, balonAbrazo: X.balon, dur: Object.fromEntries(Object.entries(info).map(([k, v]) => [k, v.dur])),
    set(s) { est.clip2 = null; est.blend = 0; est.gesto = null; est.lagrimas = null; Object.assign(est, s); crew.set(0, { clip2: null, blend: 0, ...s }); },
    joint: (n, o = m4()) => crew.joint(0, n, o),
    flush() {
      lee(est.clip, est.t, g1); if (est.clip2 && est.blend > 0) { lee(est.clip2, est.t2, g2); for (let m = 0; m < NG; m++) g1[m] += (g2[m] - g1[m]) * est.blend; } if (est.gesto) for (let m = 0; m < NG; m++) g1[m] = est.gesto[m] ?? g1[m];
      for (let m = 0; m < 4; m++) gesto[m] = g1[m]; M.cara.u.uParp = M.pelo.u.uParp = Math.min(1, g1[4]); M.cara.u.uLlanto = est.lagrimas ?? Math.min(1, g1[0] * 1.6); crew.joint(0, 'Head', W); sol(E, W, solD, solC); crew.flush();
    },
  };
}

// ---- carteles de obra: chapa blanca esmaltada con dos postes; pon(texto) la repinta ----
const CHAPA = `void surf(inout Surface s){ bool cara=vCol.r>.5&&vOP.z>uGrueso*.49; vec2 u=vec2(vOP.x/uLado.x+.5,.5-(vOP.y-uAlto)/uLado.y); float po=smoothstep(.45,.85,fbm(vOP.xy*3.+4.)),cho=smoothstep(.62,.9,noise(vec2(vOP.x*26.,vOP.y*1.3)))*smoothstep(.75,.0,u.y);
 if(cara){ vec3 t=texture(uTexto,u).rgb; s.albedo=t*mix(vec3(1.),vec3(.80,.74,.64),.45*po+.35*cho); s.rough=.30+.35*po; s.clear=.35*(1.-po); vec2 q=abs(abs(vOP.xy-vec2(0.,uAlto))-uLado*.5+vec2(.055)); float r=length(q); if(r<.018){ s.albedo=vec3(.42,.43,.45); s.metal=.8; s.rough=.35; } else s.albedo*=mix(.55,1.,smoothstep(.018,.030,r)); }
 else if(vCol.r>.5){ s.albedo=vec3(.45,.46,.47)*(.8+.3*po); s.metal=.6; s.rough=.45; } else { float v=noise(vOP*vec3(70.,3.,70.)); s.albedo=mix(vec3(.30,.19,.10),vec3(.46,.31,.17),v)*(1.-.3*po); s.rough=.85; } }`;
const TINTA = { verde: '#0b7a34', rojo: '#cf1218' };
// texto: usa \n para partir líneas · w, h: metros de la chapa · color: 'verde' | 'rojo' o un color de CSS (sin él: verde si dice TERMINADA) · alto: centro de la chapa sobre el suelo · postes: false para colgarlo
export function creaCartel(E, texto = '', { w = 3.2, h = 1.15, color = null, alto = 1.75, postes = true } = {}) {
  const W = 1536, H = Math.round(W * h / w), c = lienzo(E, W, H, () => {}), g = c.getContext('2d'), F = '"Arial Black","Helvetica Neue",Impact,Arial,sans-serif', pinta = (t, col) => {
    const tinta = TINTA[col] || col || (/TERMINADA/i.test(t) ? TINTA.verde : TINTA.rojo), L = String(t).split('\n'), m = H * .05; g.fillStyle = '#f6f5ef'; g.fillRect(0, 0, W, H); g.strokeStyle = tinta; g.lineWidth = H * .035; g.strokeRect(m, m, W - 2 * m, H - 2 * m); g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
    let f = (H - 4 * m) / L.length * .92; g.font = `900 ${f}px ${F}`; f *= Math.min(1, (W - 5.5 * m) / Math.max(1, ...L.map((l) => g.measureText(l).width))); g.font = `900 ${f}px ${F}`; L.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (L.length - 1) / 2) * f * 1.12 + f * .05));
  };
  pinta(texto, color); const tx = E.tex(c, { wrap: 'clamp' }), P = [paint(at(box(w, h, .03), 0, alto, 0), [1, 1, 1])]; if (postes) for (const x of [-.36, .36]) P.push(paint(at(box(.09, alto + h * .5 + .12, .07), x * w, (alto + h * .5 + .12) / 2, -.05), [0, 0, 0]));
  const obj = E.obj({ geo: E.geo(merge(P)), mat: E.mat({ name: 'cartel de obra', uniforms: { uTexto: tx, uLado: [w, h], uAlto: alto, uGrueso: .03 }, surf: CHAPA }) }), root = E.group(); root.add(obj); let ult = texto + color;
  return { root, pon(t, col = null) { if (t + col === ult) return; ult = t + col; pinta(t, col); tx.update(c); } };
}

export async function buildGente(E, { q = 1 } = {}) {
  const root = E.group(), [gaudi, pavo] = await Promise.all([creaGaudi(E), creaPavo(E)]); root.add(gaudi.crew, pavo.root);
  return { root, gaudi, pavo, look: {}, cartel: (texto, o) => creaCartel(E, texto, o), update() { gaudi.flush(); pavo.flush(); } };
}
