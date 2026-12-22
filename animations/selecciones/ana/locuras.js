// Locuras del especial de Ana: cosas sin ningún sentido que nadie explica mientras el narrador sigue tan serio.
// ana.js llama a paso(u, plano) después de poner su cámara. Los modelos los empaqueta tools/ana_locuras.py; los sonidos, tools/ana_locuras_sonido.py
import { clamp, lerp, smooth, easeInOut, easeOut, rng, m4, trs, wobble } from '../engine/math.js';
import { box, cylinder, lathe, torus, merge, paint, transform, at, tube, card, sphere } from '../engine/shapes.js';

const LOARRE = new URL('../assets/ana-castillo.pack', import.meta.url).href;
const URLS = { pack: new URL('../assets/ana-loc.pack', import.meta.url).href, busto: new URL('../assets/ana-loc-busto.webp', import.meta.url).href, bustoN: new URL('../assets/ana-loc-busto-n.webp', import.meta.url).href, silla: new URL('../assets/ana-loc-silla.webp', import.meta.url).href, sillaN: new URL('../assets/ana-loc-silla-n.webp', import.meta.url).href, sillaO: new URL('../assets/ana-loc-silla-o.webp', import.meta.url).href, enano: new URL('../assets/ana-loc-enano.webp', import.meta.url).href, enanoN: new URL('../assets/ana-loc-enano-n.webp', import.meta.url).href, enanoO: new URL('../assets/ana-loc-enano-o.webp', import.meta.url).href, micro: new URL('../assets/ana-loc-micro.webp', import.meta.url).href, microN: new URL('../assets/ana-loc-micro-n.webp', import.meta.url).href, microO: new URL('../assets/ana-loc-micro-o.webp', import.meta.url).href };
const bitmap = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('falta ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };

// Cuándo pasa cada cosa, en el reloj de ana.js. Los tres cortes sustituyen el plano; el resto ocurre dentro de él
export const TL = { coloso: [10.7, 13], castillo: [14.62, 16.4], enano: [27.42, 28.4], micro: [28.8, 29.62], cepo: [46.9, 48.15], sillas: [59.8, 65.6], jota: [71.318, 82], grada: [77.24, 82] };

// ── el coloso está a kilómetros: se ilumina a mano y se hunde en la misma bruma que los montes ──
const LEJOS = `
vec3 luzL(vec3 a,vec3 n,float oc){ float d=max(dot(n,uSolD),0.); vec3 V=normalize(uCam-vWP); return a*(uSolC*d+uAmbL*(.55+.45*n.y)*oc+uSolC*.14*max(dot(n,normalize(vec3(-uSolD.x,.1,-uSolD.z))),0.)); }
vec3 bruma(vec3 c){ float t=length(vWP-uCam); vec3 T=exp(-vec3(.55,.75,1.1)*uBru*t); vec3 rd=(vWP-uCam)/t; float mu=max(dot(rd,uSolD),0.); return c*T+(uAireC+vec3(.9,.5,.22)*pow(mu,6.)*.3)*(1.-T); }`;
const BUSTO_S = `void surf(inout Surface s){ vec3 a=s.albedo; float l=dot(a,vec3(.3,.6,.1)); a=mix(a,vec3(l),.35)*1.25; float g=fbm(vOP.xy*70.+vOP.z*40.); a*=.82+.36*g; float ch=noise(vec2(atan(vOP.x,vOP.z)*26.,vOP.y*9.)); a*=1.-.35*smoothstep(.55,.9,ch)*smoothstep(.45,.25,vOP.y); float oc=mix(.45,1.,smoothstep(-.6,.5,s.normal.y+.4)); s.emissive=bruma(luzL(a,s.normal,oc)); s.albedo=vec3(0.); }`;
// cachirulo: cuadros rojos y negros tejidos, con el hilo mezclado en los cruces
const CUADROS = `vec3 cuadros(vec2 uv){ vec2 q=uv/.0152,f=abs(fract(q)-.5),w=fwidth(q)*.7+.012; vec2 b=smoothstep(.25-w,.25+w,f); vec3 r=vec3(.42,.012,.016),n=vec3(.012,.010,.012); vec3 c=mix(r,n,b.x*.5+b.y*.5); return c*(.9+.2*noise(uv*900.)); }`;
const PANUELO_S = `void surf(inout Surface s){ vec3 n=s.normal; float pl=noise(vUV*vec2(60.,420.)); s.emissive=bruma(luzL(cuadros(vUV)*(.75+.5*pl),n,.75)+vec3(.006)); s.albedo=vec3(0.); }`;

// ── ropa de baturro a escala de castillo ──
const PIERNA_S = `void surf(inout Surface s){
#if PARTE==0
  float h=noise(vUV*vec2(420.,300.)),f=noise(vOP.xy*.8+vOP.z); s.albedo=vec3(.022,.019,.020)*(.6+.8*h)*(.8+.5*f); s.rough=.86; s.sheen=.5; float p=smoothstep(-6.,-14.,vOP.y); s.albedo=mix(s.albedo,vec3(.20,.16,.11),smoothstep(.55,.95,noise(vOP*.9)+.25*(1.-p)-.2)*.35);
#elif PARTE==1
  s.albedo=vec3(.36,.010,.018)*(.8+.3*noise(vUV*vec2(40.,6.))); s.rough=.42; s.sheen=.8;
#elif PARTE==2
  vec2 q=vUV*vec2(3.2,3.); float hilo=sin(q.x*6.2832)*.5+.5, v=abs(fract(q.y+abs(fract(q.x)-.5))-.5)*2.; float lej=smoothstep(90.,25.,length(uCam-vWP)); s.albedo=vec3(.70,.665,.60)*mix(.92,.62+.45*hilo*v,lej)*(.86+.2*noise(vOP*1.1)); s.rough=.9; s.sheen=.35; s.sss=.15; float mugre=smoothstep(-5.5,-9.6,vOP.y); s.albedo=mix(s.albedo,vec3(.42,.32,.21),mugre*.45*smoothstep(.3,.8,noise(vOP*2.3)));
#elif PARTE==3
  float h=noise(vOP.xz*vec2(26.,26.)),k=sin(vOP.x*30.)*sin(vOP.z*30.); s.albedo=vec3(.018,.017,.021)*(1.+.5*k)*(.7+.6*h); s.rough=.9; s.albedo=mix(s.albedo,vec3(.33,.26,.17),smoothstep(.45,.85,noise(vOP*1.7))*.30);
#elif PARTE==4
  float t=fract(vUV.y),c=fract(vUV.x+vUV.y*.0+t*.9); float r=pow(sin(t*3.1416),.5)*(.55+.45*sin(c*3.1416)); s.albedo=vec3(.52,.385,.20)*r*(.75+.5*noise(vUV*vec2(3.,9.))); if(abs(vN.y)>.7) s.albedo=vec3(.40,.29,.15)*(.7+.6*noise(vOP.xz*3.)); s.rough=.95; s.ao=mix(.5,1.,r);
#else
  s.albedo=vec3(.014)*(.7+.6*noise(vUV*vec2(3.,200.))); s.rough=.6;
#endif
}`;
const TERRON_S = `void surf(inout Surface s){ vec3 p=vOP; float f=fbm(p.xz*.35+p.y*.6),g=noise(p*2.6),h=noise(p*9.); vec3 c=mix(vec3(.17,.105,.055),vec3(.30,.21,.12),f); c=mix(c,vec3(.42,.38,.31),smoothstep(.66,.74,g)); s.albedo=c*(.55+.7*h); s.normal=normalize(s.normal+(vec3(g,h,f)-.5)*1.1); s.rough=.97; s.ao=.7; }`;
// polvo: bocanadas que crecen y se deshacen; iData = nacimiento, semilla, tamaño, vida
const POLVO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float e=(uU-iData.x)/iData.w,k=clamp(e,0.,1.); float r=iData.z*(.35+1.1*sqrt(k))*step(0.,e)*step(e,1.); vec3 c=vec3(0.,k*iData.z*.55,0.)+vec3(sin(iData.y*37.),0.,cos(iData.y*37.))*iData.z*1.1*sqrt(k); P=c+(uEjeX*aPos.x+uEjeY*aPos.y)*r; N=cross(uEjeX,uEjeY); uv=vec2(aPos.x,aPos.y); }`;
const POLVO_S = `void surf(inout Surface s){ float e=clamp((uU-vInst.x)/vInst.w,0.,1.); vec2 p=vUV; float r=length(p); float n=fbm(p*1.6+vInst.y*19.+vec2(0.,-e*.8)); float a=smoothstep(1.,.25,r+(n-.5)*.9)*smoothstep(0.,.08,e)*pow(1.-e,1.4); s.albedo=vec3(0.); vec3 l=mix(vec3(.62,.46,.30),vec3(1.08,.86,.58),clamp(p.x*uLado*.45+p.y*.4+.5+(n-.5),0.,1.)); s.emissive=l*uLuz; s.alpha=a*uDens*soft(uBlando); }`;
// silla al galope: las patas van y vienen y el respaldo cimbrea. iData = fase, brío, tono, giro del respaldo
const SILLA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float f=iData.x,b=iData.y,k=clamp((.44-aPos.y)/.44,0.,1.),d=aPos.z>-.02?1.:0.; float an=(d>.5?sin(f):sin(f+2.3))*.95*b*k*k*(3.-2.*k)*.55+k*.02*b*sin(f*2.+aPos.x*9.); float c=cos(an),s=sin(an); vec2 q=vec2(P.y-.44,P.z); float up=max(0.,(d>.5?cos(f):cos(f+2.3)))*b*.12*k; if(k>0.){ P.y=.44+q.x*c+up; P.z=q.y-q.x*s; vec2 n=vec2(N.y,N.z); N.y=n.x*c-n.y*s; N.z=n.x*s+n.y*c; } float h=max(0.,aPos.y-.46); P.z+=h*h*sin(f+1.)*.55*b; P.x+=h*iData.w; }`;
const SILLA_S = `void surf(inout Surface s){ vec3 a=s.albedo; float l=dot(a,vec3(.33)); s.albedo=mix(a,vec3(l)*1.12,.4)*mix(vec3(1.),vec3(.96,.93,.84),vInst.z)*1.08; s.rough=clamp(s.rough*.85,.25,.8); s.sss=.35; s.clear=.12; }`;
const PINTADO_S = `void surf(inout Surface s){ vec3 c=vCol.rgb; float am=step(.5,c.r)*step(.4,c.g)*step(c.b,.2); float g=noise(vOP*46.),d=fbm(vOP.xy*13.+vOP.z*17.); s.albedo=c*c*(.88+.2*d); s.rough=mix(.34,.5,am)+.25*(d-.4); float des=smoothstep(.80,.84,g*.6+d*.5)*am; s.albedo=mix(s.albedo,vec3(.16,.13,.115),des); s.metal=vCol.a<.6?1.:des*.6; if(vCol.a<.6) s.rough=.32+.3*g; s.clear=am*.35*(1.-des); }`;

const lona = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
// placa de prohibido aparcar caballos
function pintaSenal(g, W) {
  const R = W / 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(R, R, R * .985, 0, 7); g.fill(); g.fillStyle = '#b3121d'; g.beginPath(); g.arc(R, R, R * .95, 0, 7); g.fill(); g.fillStyle = '#17408f'; g.beginPath(); g.arc(R, R, R * .75, 0, 7); g.fill();
  g.strokeStyle = '#b3121d'; g.lineWidth = R * .17; g.beginPath(); g.moveTo(R - R * .6, R - R * .6); g.lineTo(R + R * .6, R + R * .6); g.stroke();
}
function pintaPlaca(g, W, H) {
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, W, H); g.strokeStyle = '#15161a'; g.lineWidth = 9; g.strokeRect(12, 12, W - 24, H - 24); g.fillStyle = '#15161a'; g.textAlign = 'center'; const f = 'Barlow Condensed, "Arial Narrow", Arial, sans-serif'; g.font = `800 92px ${f}`; g.fillText('EXCEPTO BURROS', W / 2, 112, W - 60); g.font = `700 58px ${f}`; g.fillText('LABORABLES Y CRUZADAS', W / 2, 186, W - 60); g.font = `700 58px ${f}`; g.fillText('DE 9 A 14 H', W / 2, 252, W - 60);
}
function pintaMulta(g, W, H) {
  g.fillStyle = '#fbf3b9'; g.fillRect(0, 0, W, H); g.fillStyle = '#b3121d'; g.fillRect(0, 0, W, 92); g.fillStyle = '#fff'; g.textAlign = 'center'; const f = 'Barlow Condensed, "Arial Narrow", Arial, sans-serif'; g.font = `800 74px ${f}`; g.fillText('MULTA', W / 2, 72); g.fillStyle = '#22242c'; g.textAlign = 'left'; g.font = `700 40px ${f}`;
  ['Titular: JAIME I', 'Vehículo: caballo', 'Matrícula: 1213-ARA', 'Motivo: doble fila', 'Importe: 200 sueldos', '50 % si paga hoy'].forEach((t, i) => { g.fillText(t, 28, 152 + i * 62, W - 56); g.fillStyle = '#c9bf80'; g.fillRect(28, 166 + i * 62, W - 56, 2); g.fillStyle = '#22242c'; }); g.strokeStyle = '#24439c'; g.lineWidth = 5; g.beginPath(); g.moveTo(210, 566); for (let i = 0; i < 40; i++) g.lineTo(210 + i * 5, 556 + Math.sin(i * 1.3) * 22 * Math.sin(i * .2)); g.stroke();
}

export async function buildLocuras(E, { P, A, C, J, q = 1 }) {
  const n = Object.keys(URLS).slice(1), [K, ...im] = await Promise.all([E.pack(URLS.pack), ...n.map((k) => bitmap(URLS[k]))]), X = {}; n.forEach((k, i) => { X[k] = E.tex(im[i], { srgb: !/[NO]$/.test(k) }); im[i].close?.(); });
  const G = K.geo, dyn = { static: false }, monte = E.group(), sala = E.group(), campo = E.group(), v3 = [0, 0, 0], r3 = [0, 0, 0], mm = m4(); P.root.add(monte); A.root.add(sala);

  // ---- coloso con cachirulo ----
  const SOL = [...P.look.lights[0].pos], ls = Math.hypot(...SOL); const uL = { uSolD: SOL.map((x) => x / ls), uSolC: [2.9, 2.0, 1.2], uAmbL: [.40, .47, .62], uBru: 1.05e-4, uAireC: [.50, .58, .68] };
  const mB = E.mat({ name: 'loc-busto', unlit: true, cast: false, map: X.busto, normalMap: X.bustoN, normalScale: 1.2, uniforms: uL, glsl: LEJOS, surf: BUSTO_S }), mPa = E.mat({ name: 'loc-cachirulo', unlit: true, cast: false, side: 'double', uniforms: uL, glsl: LEJOS + CUADROS, surf: PANUELO_S });
  const coloso = E.group(), oBu = E.obj({ geo: G.busto, mat: mB, cull: false, ...dyn }), oPa = E.obj({ geo: G.cachirulo, mat: mPa, cull: false, ...dyn }); coloso.add(oBu, oPa); monte.add(coloso);
  const coloso2 = E.group({ pos: [-1, 0, -27], scale: 40 }); campo.add(coloso2); coloso2.add(E.obj({ geo: G.busto, mat: E.mat({ name: 'loc-busto2', map: X.busto, normalMap: X.bustoN, normalScale: 1.2, roughness: .55, surf: 'void surf(inout Surface s){ float l=dot(s.albedo,vec3(.3,.6,.1)); s.albedo=mix(s.albedo,vec3(l),.35)*1.3*(.82+.36*fbm(vOP.xy*70.+vOP.z*40.)); s.sss=.25; }' }), ...dyn }), E.obj({ geo: G.cachirulo, mat: E.mat({ name: 'loc-cachirulo2', side: 'double', roughness: .8, glsl: CUADROS, surf: 'void surf(inout Surface s){ s.albedo=cuadros(vUV)*(.75+.5*noise(vUV*vec2(60.,420.))); s.sheen=.6; }' }), ...dyn }));

  // ---- castillo con piernas ----
  const YAW = 1.45, cy = Math.cos(YAW), sy = Math.sin(YAW), PASO = .46, ZAN = 16, TALLA = 1.45, BOTA = 3.5 * TALLA;
  // se levanta el núcleo de Loarre; la muralla, la torre albarrana y las peñas se quedan en el suelo
  const cast = P.root.children.find((g) => g.children?.some((o) => o.mat?.name === 'ana-castillo')), base = [...cast.pos], pz = (k) => cast.children.find((o) => o.mat?.name === 'ana-' + k), cuerpo = E.group(), resto = E.group({ pos: [...base] }), piernas = E.group({ scale: TALLA });
  { const d = (await E.pack(LOARRE)).data.castillo, Q = d.position, I = d.index, nu = [], mu = []; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = (Q[a] + Q[b] + Q[c]) / 3, z = (Q[a + 2] + Q[b + 2] + Q[c + 2]) / 3; (x > -27 && z < 32 && !(x > 22 && z > 27.5) ? nu : mu).push(I[i], I[i + 1], I[i + 2]); }
    const parte = (L) => { const M = new Map(), ix = new Uint32Array(L.length); L.forEach((v, i) => { if (!M.has(v)) M.set(v, M.size); ix[i] = M.get(v); }); const o = { index: ix }; for (const k of ['position', 'normal', 'uv', 'color']) { const n = d[k].length / (Q.length / 3), A = new d[k].constructor(M.size * n); for (const [v, w] of M) for (let j = 0; j < n; j++) A[w * n + j] = d[k][v * n + j]; o[k] = A; } return E.geo(o); };
    const pi = pz('castillo'), se = pz('senera'), pe = pz('pena'); cuerpo.add(E.obj({ geo: parte(nu), mat: pi.mat, ...dyn }), E.obj({ geo: se.geo, mat: se.mat, pos: [...se.pos], rot: [...se.rot], bounds: se.bounds, ...dyn })); resto.add(E.obj({ geo: parte(mu), mat: pi.mat, ...dyn }), E.obj({ geo: pe.geo, mat: pe.mat, ...dyn })); monte.add(resto); }
  monte.add(piernas);
  const mp = ['calzon', 'cinta', 'media', 'alpargata', 'suela', 'tiras'].map((k, i) => E.mat({ name: 'loc-' + k, side: 'double', defines: { PARTE: i }, surf: PIERNA_S })), pieza = (k, i) => E.obj({ geo: G[k], mat: mp[i], ...dyn });
  const pata = () => { const cadera = E.group(), rodilla = E.group({ pos: [0, -9.6, 0] }), tobillo = E.group({ pos: [0, -9.6, 0] }); cadera.add(pieza('calzon', 0), pieza('cinta', 1), rodilla); const alta = pieza('tirasc', 5); alta.pos = [0, -9.6, 0]; rodilla.add(pieza('media', 2), alta, tobillo); tobillo.add(pieza('tiras', 5), pieza('empeine', 2), pieza('alpargata', 3), pieza('suela', 4)); piernas.add(cadera); return { cadera, rodilla, tobillo }; }, L1 = pata(), L2 = pata();
  // el terrón arrancado calca la planta del núcleo
  { const R = rng(9), fa = Array.from({ length: 6 }, () => R() * 6.28), B = [[-24.5, -34.5], [-10, -29], [12, -27], [13, -30], [19.5, -25.5], [16, -17], [25, 0], [28.5, 12], [17, 31], [-5, 28], [-13, 21], [-17, 20.5], [-23, 17], [-24.5, 10]], NA = 144, NR = 18, pos = [], ix = [];
    for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) { const t = i / NA * B.length, a = B[Math.floor(t)], b = B[(Math.floor(t) + 1) % B.length], f = t % 1, r = j / NR, ang = i / NA * 6.2832, w = r * (1.035 + .03 * Math.sin(ang * 5 + fa[0]) * r + .02 * Math.sin(ang * 17 + fa[1])), x = lerp(a[0], b[0], f) * w, z = lerp(a[1], b[1], f) * w; pos.push(x, -1.2 - 8 * (1 - r ** 2.4) + (Math.sin(ang * 7 + r * 9 + fa[3]) * 1.1 + Math.sin(ang * 19 - r * 21 + fa[4]) * .7 + Math.sin(ang * 31 + r * 40) * .45) * Math.min(1, r * 3) * (r > .99 ? .5 : 1), z); }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA; ix.push(a, b, a + NA, b, b + NA, a + NA); }
    cuerpo.add(E.obj({ geo: E.geo({ position: new Float32Array(pos), index: new Uint32Array(ix) }), mat: E.mat({ name: 'loc-terron', side: 'double', surf: TERRON_S }), ...dyn })); monte.add(cuerpo); }
  // dos huesos en el plano de la marcha: tobillo en (z, y) visto desde la cadera
  function pisa(L, x, hy, tz, ty, punta) { const d = Math.min(19.15, Math.hypot(tz, ty)), a = Math.atan2(tz, -ty), b = Math.acos(clamp(d / 2 / 9.6, -1, 1)); L.cadera.pos[0] = x; L.cadera.pos[1] = hy; L.cadera.rot[0] = -(a + b); L.rodilla.rot[0] = 2 * b; L.tobillo.rot[0] = -(b - a) + punta; L.cadera.dirty = L.rodilla.dirty = L.tobillo.dirty = true; }

  // ---- polvo: una nube por uso ----
  const carta = E.geo({ position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) });
  function nube(L, dens, luz, blando) { const M = new Float32Array(L.length * 16), D = new Float32Array(L.length * 4); L.forEach((p, i) => { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; M[i * 16 + 12] = p[0]; M[i * 16 + 13] = p[1]; M[i * 16 + 14] = p[2]; D.set(p.slice(3), i * 4); });
    return E.obj({ geo: carta, mat: E.mat({ name: 'loc-polvo', blend: 'alpha', unlit: true, side: 'double', cast: false, uniforms: { uU: 0, uDens: dens, uLuz: luz, uLado: 1, uBlando: blando, uEjeX: [1, 0, 0], uEjeY: [0, 1, 0] }, vert: POLVO_V, surf: POLVO_S }), instances: M, inst: D, cull: false, order: 5, bounds: [0, 0, 0, 1e5], ...dyn }); }

  // las cartas miran a la cámara: los ejes se calculan una vez por fotograma
  function sopla(o, u, c) { const m = o.mat.u, x = c.pos[0] - c.target[0], y = c.pos[1] - c.target[1], z = c.pos[2] - c.target[2], l = Math.hypot(x, y, z), h = Math.hypot(x, z); m.uU = u; m.uEjeX[0] = z / h; m.uEjeX[2] = -x / h; m.uEjeY[0] = -x * y / (l * h); m.uEjeY[1] = h / l; m.uEjeY[2] = -z * y / (l * h); }
  let polvoC, polvoS;
  { const R = rng(41), L = [], t0 = TL.castillo[0]; for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = 20 + R() * 9, x = base[0] + Math.sin(a) * r * 1.1, z = base[2] + Math.cos(a) * r * .9; L.push([x, P.height(x, z) + 1, z, t0 + R() * .22, R(), 4 + R() * 6, 1.1 + R() * .8]); }
    for (let n = 0; n < 4; n++) for (let i = 0; i < 9; i++) { const d = n ? (n + .5) * ZAN * .5 : 0, s = n % 2 ? 1 : -1, x = base[0] + sy * d + cy * 9.5 * s + (R() - .5) * 6, z = base[2] + cy * d - sy * 9.5 * s + (R() - .5) * 6; L.push([x, P.height(x, z) + .6, z, t0 + .52 + n * PASO + R() * .05, R(), 2.4 + R() * 3, .7 + R() * .6]); }
    polvoC = nube(L, .85, 1, 5); monte.add(polvoC); }

  // ---- sillas ----
  const NS = 30, MS = new Float32Array(NS * 16), DS = new Float32Array(NS * 4), mSi = E.mat({ name: 'loc-silla', side: 'double', map: X.silla, normalMap: X.sillaN, orm: X.sillaO, roughness: 1, metalness: 0, vert: SILLA_V, surf: SILLA_S });
  const sillasM = E.obj({ geo: G.silla, mat: mSi, instances: MS, inst: DS, cull: false, bounds: [0, 0, 0, 1e5], ...dyn }), NJ = 14, MJ = new Float32Array(NJ * 16), DJ = new Float32Array(NJ * 4), sillasJ = E.obj({ geo: G.silla, mat: mSi, instances: MJ, inst: DJ, cull: false, bounds: [0, 1, 0, 14], ...dyn }); monte.add(sillasM); campo.add(sillasJ);
  let R = rng(23); const HATO = Array.from({ length: NS }, (_, i) => { const del = i % 6 === 5; return { dz: del ? 2.6 + R() * 1.6 : -1.9 - R() * 9.5, x0: 3 + R() * 14, v: 5.2 + R() * 2.8, f: R() * 6.28, w: 15 + R() * 4, s: 1.18 + R() * .22, tono: R(), h: .22 + R() * .20 }; }); HATO[0] = { ...HATO[0], dz: 2.7, x0: 6.5, v: 6.2, s: 1.35 };
  { const R2 = rng(5), L = []; for (let i = 0; i < 70; i++) { const k = i / 70, v = .1 + k * 4.4, x = 24 - 13 * v + 5 - R2() * 9; P.spots.galope((24 - x) / 13, (nube.g ||= { pos: [0, 0, 0], yaw: 0, pitch: 0 })); const z = nube.g.pos[2] - 1.5 - R2() * 8; L.push([x, P.height(x, z) + .1, z, 59.8 + v, R2(), .7 + R2() * .9, .9 + R2() * .8]); } polvoS = nube(L, .42, .95, 1.2); monte.add(polvoS); }
  const pie = { pos: [0, 0, 0], yaw: 0, pitch: 0 };

  // ---- sala: el enano y el microondas, sobre el paño del altar ----
  const AX = -1, AY = .921, AZ = -1.55, enano = E.obj({ geo: G.enano, mat: E.mat({ name: 'loc-enano', map: X.enano, normalMap: X.enanoN, orm: X.enanoO, roughness: 1, metalness: 1, surf: 'void surf(inout Surface s){ s.albedo*=.86; s.metal*=.0; s.clear=.35; s.rough=clamp(s.rough*.75,.2,1.); }' }), pos: [AX, AY, AZ + .02], rot: [0, .06, 0], ...dyn }); sala.add(enano);
  const micro = E.group({ pos: [AX, AY, AZ - .02] }), luzM = { pos: [AX + .10, AY + .38, AZ + .20], color: [.0, .0, .0], radius: 1.6, on: 1 }; sala.add(micro);
  micro.add(E.obj({ geo: G.micro, mat: E.mat({ name: 'loc-micro', side: 'double', map: X.micro, normalMap: X.microN, orm: X.microO, roughness: 1, metalness: 1, surf: 'void surf(inout Surface s){ vec2 q=abs(vOP.xy-vec2(-.10,.285))-vec2(.262,.118); if(vOP.z>.24&&length(max(q,0.))<.016) discard; }' }), ...dyn }));
  micro.add(E.obj({ geo: G.cristal, mat: E.mat({ name: 'loc-cristal', blend: 'alpha', side: 'double', color: [.02, .02, .02], roughness: .06, surf: 'void surf(inout Surface s){ vec2 m=abs(fract(vOP.xy*190.)-.5); s.alpha=mix(.16,.34,smoothstep(.30,.42,max(m.x,m.y))); }' }), order: 3, ...dyn }));
  // la cavidad: una caja vista por dentro, con su bombilla
  micro.add(E.obj({ geo: E.geo(box(.60, .31, .52)), mat: E.mat({ name: 'loc-cavidad', side: 'back', cast: false, color: [.55, .50, .42], roughness: .4, surf: 'void surf(inout Surface s){ vec3 p=vOP-vec3(.26,.11,-.05); float l=.020/(dot(p,p)+.030); vec2 g=abs(fract(vOP.xy*55.)-.5); float r=vOP.z<-.255&&length(vOP.xy-vec2(.17,.05))<.055?smoothstep(.2,.3,length(g)):1.; s.normal=-s.normal; s.emissive=vec3(1.25,.80,.36)*l*mix(.15,1.,r)*(.85+.3*noise(vOP.xy*9.))*smoothstep(-.17,-.10,vOP.y+.03); s.albedo*=r; }' }), pos: [-.10, .285, .03], ...dyn }));
  const plato = E.obj({ geo: E.geo(lathe([[.001, 0], [.13, 0], [.142, .010], [.146, .012], [.142, .006], [.13, -.004], [.001, -.004]], 64)), mat: E.mat({ name: 'loc-plato', side: 'double', color: [.55, .60, .58], roughness: .08, surf: 'void surf(inout Surface s){ s.clear=1.; s.emissive=vec3(.10,.065,.03); }' }), pos: [-.10, .158, .06], ...dyn }); micro.add(plato);
  const puntos = [...A.look.points.slice(0, 7), luzM], lookSala = A.look, motas = A.root.children.find((o) => o.mat?.name === 'atrezo-motas') || {};

  // ---- cepo, señal y multa ----
  const cepo = E.group(); monte.add(cepo);
  { const am = [.93, .67, .03], ne = [.06, .06, .07], ac = [.62, .62, .64], M = (p, r = [0, 0, 0], s = 1) => trs(m4(), p, r, s), T = (g, c, p, r, s, a) => paint(transform(g, M(p, r, s)), c, a);
    const L = []; for (const sg of [1, -1]) L.push(T(torus(.115, .024, 40, 14), am, [0, .13 + sg * .034, 0]));          // argolla doble en la cuartilla
    L.push(T(lathe([[.001, .035], [.10, .035], [.165, .012], [.178, -.012], [.172, -.022], [.16, -.012], [.10, .012], [.001, .012]], 56), am, [.21, .15, .02], [0, 0, -Math.PI / 2]));      // plato
    L.push(T(box(.13, .085, .085), am, [.13, .15, .02])); L.push(T(cylinder(.030, .030, .06, 24), ac, [.262, .15, .02], [0, 0, -Math.PI / 2], 1, .4)); L.push(T(cylinder(.011, .011, .064, 16), ne, [.263, .15, .02], [0, 0, -Math.PI / 2]));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; L.push(T(cylinder(.011, .011, .022, 6), ac, [.232, .15 + Math.cos(a) * .125, .02 + Math.sin(a) * .125], [0, 0, -Math.PI / 2], 1, .4)); }
    const ca = []; for (let i = 0; i <= 11; i++) { const t = i / 11; ca.push([-.10 - t * .62, .10 - Math.sin(t * 3.1) * .055 - t * .06, .05 + t * .30]); } ca.slice(0, -1).forEach((p, i) => { const b = ca[i + 1], d = [b[0] - p[0], b[1] - p[1], b[2] - p[2]]; L.push(T(torus(.021, .0075, 16, 8), ac, [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2, (p[2] + b[2]) / 2], [i % 2 ? Math.PI / 2 : .15, Math.atan2(d[0], d[2]) * 0 - .45, 0], [1.75, 1, 1], .4)); });     // cadena
    L.push(T(cylinder(.016, .010, .30, 12), ac, [-.73, .02, .36], [.10, 0, .14], 1, .4)); L.push(T(torus(.03, .008, 20, 8), ac, [-.75, .15, .36], [Math.PI / 2, 0, 0], 1, .4));
    cepo.add(E.obj({ geo: E.geo(merge(L)), mat: E.mat({ name: 'loc-cepo', surf: PINTADO_S }) })); }
  const senal = E.group(); monte.add(senal);
  { const gris = E.mat({ name: 'loc-poste', color: [.42, .43, .44], metalness: .9, roughness: .42 }), disco = E.tex(lona(512, 512, pintaSenal), { aniso: 8 }), placa = E.tex(lona(768, 288, pintaPlaca), { aniso: 8 }), chapa = (map) => E.mat({ name: 'loc-chapa', map, roughness: .32, side: 'double', surf: 'void surf(inout Surface s){ float d=fbm(vOP.xy*9.); s.albedo*=.80+.3*d; s.clear=.4; if(!gl_FrontFacing){ s.albedo=vec3(.42); s.metal=.8; } }' });
    senal.add(E.obj({ geo: E.geo(cylinder(.032, .032, 2.5, 20)), mat: gris, pos: [0, 1.15, 0] })); const g = { position: [], normal: [], uv: [], index: [] }; g.position.push(0, 0, 0); g.normal.push(0, 0, 1); g.uv.push(.5, .5); for (let i = 0; i <= 56; i++) { const a = i / 56 * 6.2832; g.position.push(Math.cos(a) * .32, Math.sin(a) * .32, 0); g.normal.push(0, 0, 1); g.uv.push(.5 + Math.cos(a) * .5, .5 - Math.sin(a) * .5); if (i) g.index.push(0, i, i + 1); }
    senal.add(E.obj({ geo: E.geo({ position: new Float32Array(g.position), normal: new Float32Array(g.normal), uv: new Float32Array(g.uv), index: new Uint16Array(g.index) }), mat: chapa(disco), pos: [0, 2.12, .04] }), E.obj({ geo: E.geo(card(.66, .25)), mat: chapa(placa), pos: [0, 1.62, .04] })); }
  const multa = E.obj({ scale: 1.7, geo: E.geo(card(.17, .21, 8, 10)), mat: E.mat({ name: 'loc-multa', side: 'double', map: E.tex(lona(512, 632, pintaMulta), { aniso: 8 }), roughness: .85, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=.5-P.y/.21; P.z+=k*k*.03*(1.+.7*sin(uTime*9.+P.x*12.)); N=normalize(vec3(0.,.25*k,1.)); }', surf: 'void surf(inout Surface s){ s.sss=.3; }' }), ...dyn }); monte.add(multa);

  // ════ qué hace cada una en cada instante ════
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .05, far: 60 }, en = (k, u) => u >= TL[k][0] && u < TL[k][1];
  const pon = (px, py, pz, tx, ty, tz, fov, focus, aperture, near, far) => { cam.pos[0] = px; cam.pos[1] = py; cam.pos[2] = pz; cam.target[0] = tx; cam.target[1] = ty; cam.target[2] = tz; cam.fov = fov; cam.focus = focus; cam.aperture = aperture; cam.near = near; cam.far = far; cam.roll = 0; return cam; };
  const AZI = [37.2, 3900], CO = { x: 0, z: 0, y: -1010, s: 3150 }; CO.x = Math.sin(AZI[0] * Math.PI / 180) * AZI[1]; CO.z = -Math.cos(AZI[0] * Math.PI / 180) * AZI[1];

  function haceColoso(u) {
    const w = u - TL.coloso[0], y = easeOut(w / 1.1), g = smooth(.75, 1.75, w); v3[0] = CO.x; v3[1] = CO.y - CO.s * .30 * (1 - y); v3[2] = CO.z; r3[0] = .05 * Math.sin(w * 2) * (1 - g); r3[1] = lerp(1.15, -.60, g); r3[2] = 0; trs(mm, v3, r3, CO.s); if (!coloso.matrix) coloso.matrix = m4(); coloso.matrix.set(mm); coloso.dirty = true;
  }
  function haceCastillo(u, c) {
    const w = u - TL.castillo[0], sube = easeOut((w - .06) / .52), an = Math.max(0, (w - .52) / PASO), av = an * ZAN * .5 * smooth(0, 1, an), alto = 38 * sube + Math.abs(Math.sin(an * Math.PI)) * 1.1 * smooth(0, .6, an) - .8 * Math.sin(Math.PI * clamp((w - .5) / .22)), tem = Math.sin(w * 70) * .10 * (1 - smooth(.1, .5, w));
    v3[0] = base[0] + sy * av + tem; v3[1] = base[1] + alto; v3[2] = base[2] + cy * av; const bal = Math.sin(an * Math.PI) * .045 * smooth(0, .6, an), cab = .03 * Math.sin(an * Math.PI * 2) + .05 * smooth(.3, .8, w) * (1 - smooth(.8, 1.4, w));
    { const g = cuerpo; for (let i = 0; i < 3; i++) g.pos[i] = v3[i]; g.rot[0] = cab * cy + bal * -sy; g.rot[2] = -cab * sy - bal * cy; g.dirty = true; }
    piernas.pos[0] = v3[0]; piernas.pos[1] = 0; piernas.pos[2] = v3[2]; piernas.rot[1] = YAW; piernas.dirty = true; const hy = v3[1] - 8.5;
    // pies: uno apoyado (se queda en el suelo) y otro en el aire, por turnos
    for (let s = 0; s < 2; s++) { const f = an - s, n = Math.floor(f / 2) * 2, k = f - n, aire = an > 0 && f >= 0 && k < 1, de = Math.max(0, (n + s) * ZAN * .5 - ZAN * .5), a = Math.max(0, (n + s + 2) * ZAN * .5 - ZAN * .5), z = an <= 0 ? 0 : f < 0 ? 0 : aire ? lerp(s + n === 0 ? 0 : de, a, easeInOut(k)) : a, x = (s ? 1 : -1) * 9.5, wx = base[0] + sy * z + cy * x, wz = base[2] + cy * z - sy * x, suelo = Math.min(P.height(wx, wz), base[1] + 1), ty = suelo + BOTA + (aire ? Math.sin(k * Math.PI) * 4.2 : 0) - (1 - sube) * 18;
      pisa(s ? L2 : L1, x / TALLA, hy / TALLA, (z - av) / TALLA, (ty - hy) / TALLA, aire ? .55 * Math.sin(k * Math.PI * 1.1) - .25 * smooth(.6, 1, k) : 0); }
    if (c) { const k = smooth(0, .62, w); const dx = c.pos[0] - base[0], dz = c.pos[2] - base[2]; c.pos[0] += dx * .20 * k; c.pos[2] += dz * .20 * k; c.pos[1] += 4 * k; c.fov = lerp(34, 41, k); c.target[1] += 23 * k; c.target[0] += 5 * k; c.target[0] += sy * av * .55; c.target[2] += cy * av * .55; const pis = Math.max(0, Math.floor(an)), e = an > .9 ? Math.exp(-(an - pis) * 5) : 0, t0 = Math.exp(-Math.max(0, w) * 5) * (w > 0 ? 1 : 0); c.pos[1] += (e * .35 + t0 * .22) * Math.sin(w * 62); c.roll = (e * .006 + t0 * .004) * Math.sin(w * 51); const f = P.sol.focus; f.r = 66; sopla(polvoC, u, c); }
  }
  function haceSillas(u, c) {
    const v = u - T0G; for (let i = 0; i < NS; i++) { const h = HATO[i], gx = 24 - 13 * v, x = gx + h.x0 - h.v * v, f = u * h.w + h.f; P.spots.galope((24 - x) / 13, pie); const z = pie.pos[2] + h.dz + .35 * Math.sin(u * 2 + h.f), y = Math.max(P.height(x, z), P.height(x - .4, z), P.height(x + .4, z)) - .02 + Math.max(0, Math.sin(f + .6)) * h.h; v3[0] = x; v3[1] = y; v3[2] = z; r3[0] = .20 * Math.cos(f + .4); r3[1] = 0; r3[2] = 0; giro(MS, i, v3, pie.yaw + .10 * Math.sin(u * 3 + h.f), r3[0], .05 * Math.sin(f * .5), h.s); DS[i * 4] = f; DS[i * 4 + 1] = 1; DS[i * 4 + 2] = h.tono; DS[i * 4 + 3] = .05 * Math.sin(f * .5 + 1); }
    sillasM.setInstances(MS, NS); if (c) { const f = P.sol.focus; f.r = 17; sopla(polvoS, u, c); }
  }
  const T0G = 59.8;
  // guiñada, luego cabeceo y balanceo en su propio eje
  function giro(M, i, p, yaw, ca, ba, s) { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(ca), d = Math.sin(ca), e = Math.cos(ba), f = Math.sin(ba), o = i * 16; M[o] = (a * e + b * d * f) * s; M[o + 1] = c * f * s; M[o + 2] = (-b * e + a * d * f) * s; M[o + 3] = 0; M[o + 4] = (-a * f + b * d * e) * s; M[o + 5] = c * e * s; M[o + 6] = (b * f + a * d * e) * s; M[o + 7] = 0; M[o + 8] = b * c * s; M[o + 9] = -d * s; M[o + 10] = a * c * s; M[o + 11] = 0; M[o + 12] = p[0]; M[o + 13] = p[1]; M[o + 14] = p[2]; M[o + 15] = 1; }
  // jota: corro alrededor de las letras, a saltos, con una vuelta entera cada ocho pasos
  function haceJota(u) {
    const w = u - TL.jota[0], b = w / JOTA; for (let i = 0; i < NJ; i++) {
      const ent = easeOut((w - (i % 7) * .07) / .9), a = .90 + i / (NJ - 1) * 4.483 + .07 * Math.sin(b * Math.PI / 4), k = b % 1, pa = Math.floor(b), sg = (pa + i) % 2 ? 1 : -1, sal = Math.sin(Math.PI * k), rx = lerp(34, 11.6, ent), rz = lerp(26, 9.4, ent), kv = smooth(6, 8, b % 8) * 6.2832;
      v3[0] = Math.sin(a) * rx; v3[1] = sal * .55 * (.8 + .4 * ((i * 7) % 5) / 5); v3[2] = Math.cos(a) * rz; giro(MJ, i, v3, Math.sin(a) * .5 + kv + sg * .28 * sal, -.22 * sal + .1, sg * .34 * sal, 1.6); DJ[i * 4] = b * Math.PI * 2 + i; DJ[i * 4 + 1] = .75 * sal + .1; DJ[i * 4 + 2] = i % 3 / 3; DJ[i * 4 + 3] = sg * .22 * sal; }
    sillasJ.setInstances(MJ, NJ);
  }
  const JOTA = 11.05 / 28, CAS = [-.17, .14], MUL = [-.40, 1.52, .66];
  // el coloso otra vez, ahora de dieciocho metros: sale del césped detrás de las letras y sigue el compás con la cabeza
  function haceGrada(u) { const w = u - TL.grada[0], y = easeOut(w / 1.5), b = w / JOTA; coloso2.pos[1] = -21 * (1 - y) - 3; coloso2.rot[1] = lerp(1.0, .12, smooth(.7, 1.7, w)); coloso2.rot[2] = Math.sin(b * Math.PI / 2) * .07 * smooth(1.6, 2.2, w); coloso2.dirty = true; }

  const poseQ = { clip: 'quieto', t: 0, clip2: null, t2: 0, blend: 0 }, mH = m4(), poPri = P.spots.primer; let estabaJ = null, previo = '';
  /** después de poner la cámara: c = la de ana.js. Devuelve la que toca; .corte cambia cuando hay que avisar con E.cut() */
  function paso(u, c) {
    const col = en('coloso', u), gr = en('grada', u), cas = en('castillo', u), ce = en('cepo', u), en_ = en('enano', u), mi = en('micro', u), si = en('sillas', u), jo = en('jota', u); let r = c;
    coloso.visible = col; coloso2.visible = gr; cuerpo.visible = resto.visible = piernas.visible = polvoC.visible = cas; cast.visible = !cas; sillasM.visible = polvoS.visible = si; sillasJ.visible = jo; cepo.visible = senal.visible = multa.visible = ce; enano.visible = en_; micro.visible = mi;
    if (col) haceColoso(u); if (gr) haceGrada(u); if (cas) haceCastillo(u, c); if (si) haceSillas(u, c); if (jo) haceJota(u);
    if (estabaJ !== null && !ce) { J.root.visible = estabaJ; estabaJ = null; }
    if (en_) { A.set('mesa'); A.anima.mesa(0); A.corona.visible = false; const v = u - TL.enano[0]; r = pon(AX + .02, AY + .27, AZ + lerp(1.86, 1.66, v), AX, AY + .315, AZ, 24, lerp(1.75, 1.56, v), .022, .05, 60); }
    if (mi) { A.set('mesa'); A.anima.mesa(0); const v = u - TL.micro[0], g = A.corona; g.visible = true; g.matrix = null; g.pos[0] = AX - .10; g.pos[1] = AY + .172; g.pos[2] = AZ + .04; motas.visible = false; g.scale = .90; g.rot[0] = g.rot[2] = 0; g.rot[1] = v * 3.2; g.dirty = true; plato.rot[1] = v * 3.2; plato.dirty = true; const f = 1 + .06 * Math.sin(u * 91); luzM.color[0] = .34 * f; luzM.color[1] = .22 * f; luzM.color[2] = .095 * f; E.points = puntos; r = pon(AX + lerp(-.16, -.10, v), AY + .37, AZ + lerp(1.42, 1.26, v), AX - .035, AY + .272, AZ, 28.5, 1.30, .012, .05, 60); }
    else if (previo === 'micro') { A.corona.visible = motas.visible = true; E.points = lookSala.points; } if (previo === 'enano' && !en_) A.corona.visible = true;
    if (ce) {
      if (estabaJ === null) estabaJ = J.root.visible; J.root.visible = false; const p = sitioCepo, v = u - TL.cepo[0]; r3[0] = r3[2] = 0; r3[1] = p.yaw; trs(C.root.matrix, p.pos, r3, .94); poseQ.t = u; C.root.dirty = true; C.set(poseQ); C.monta(J); C.hueso(PATA, mH);
      const px = mH[12], pz = mH[14], yaw = p.yaw; cepo.pos[0] = p.casco[0]; cepo.pos[1] = P.height(p.casco[0], p.casco[1]) - .02; cepo.pos[2] = p.casco[1]; cepo.rot[1] = yaw + .0; cepo.scale = 1.12; cepo.dirty = true; senal.pos[0] = p.senal[0]; senal.pos[2] = p.senal[1]; senal.pos[1] = P.height(...p.senal) - .1; senal.rot[1] = p.cam + .12; senal.rot[2] = .035; senal.dirty = true;
      multa.pos[0] = p.multa[0]; multa.pos[1] = p.multa[1]; multa.pos[2] = p.multa[2]; multa.rot[1] = p.cam; multa.dirty = true; void px; void pz;
      P.cams.primer(0, 0); const f = P.sol.focus; f.r = 4.5; const a = p.cam, d = lerp(6.6, 6.1, v), y = p.pos[1]; r = pon(p.pos[0] + Math.sin(a) * d + p.mira[0], y + 1.0, p.pos[2] + Math.cos(a) * d + p.mira[1], p.pos[0] + p.mira[0], y + 1.22, p.pos[2] + p.mira[1], 28, d - .4, .010, .1, 60000);
    }
    previo = cas ? 'castillo' : mi ? 'micro' : en_ ? 'enano' : ce ? 'cepo' : ''; api.corte = r === cam ? previo : ''; return r;
  }
  const sitioCepo = { pos: [-13, P.height(-13, -9), -9], yaw: -.35 + Math.PI / 2 + .2, cam: .1, casco: [0, 0], senal: [0, 0], multa: [0, 0, 0], mira: [0, 0] }, PATA = 'Cabeza';
  { const p = sitioCepo, a = Math.sin(p.yaw), b = Math.cos(p.yaw), l = (x, z) => [p.pos[0] + b * x + a * z, p.pos[2] - a * x + b * z]; p.casco = l(CAS[0], CAS[1]); p.senal = l(1.0, 2.35); const m = l(MUL[0], MUL[2]); p.multa = [m[0], p.pos[1] + MUL[1], m[1]]; p.mira = [a * .62, b * .62]; }

  function sal() { cast.visible = true; motas.visible = true; if (E.points === puntos) E.points = lookSala.points; if (estabaJ !== null) { J.root.visible = estabaJ; estabaJ = null; } A.corona.visible = true; previo = ''; api.corte = ''; }
  const api = { monte, sala, campo, paso, sal, corte: '', CO, sitioCepo, coloso };
  return api;
}
