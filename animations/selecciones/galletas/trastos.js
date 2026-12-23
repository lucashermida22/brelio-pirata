// Lo que sale de la mochila sin fondo, todo de Jaca y alrededores menos la cuerda, que es de scout: cuerda, un cachirulo que no se acaba, los esquís y el hockey, un capitel de la catedral con una gaita de boto encima, el Canfranero y un dolmen con su sarrio.
// Las cosas largas siguen un camino: la boca de la mochila las estruja y se abren al salir (VIA). Las cortas vuelan enteras y botan.
//   const X = await buildTrastos(E, { T, boca, suelo, mundo, yaw })     T: cargaScout(E) · boca [x,y,z] en el sistema del campamento · suelo(x, z) · mundo y yaw: del campamento al mundo, para el sarrio
//   X.cae                                                    segundos en que cada cosa toca el suelo, contados desde que sale
//   X.pon(t, golpes, fin)                                    todo depende de t: se puede rebobinar
import { box, card, cylinder, grid, lathe, merge, paint, transform, tube } from '../engine/shapes.js';
import { add, clamp, cross, dot, len, lerp, lerp3, m4, mul, norm, rng, smooth, spline, sub, trs } from '../engine/math.js';
import { buildMochila, lienzo } from './scout.js';
import { BULTO, matSoga } from './amarres.js';
import { CACHIRULO_S, CACHIRULO_V, GAITA_S, NIEVE_S, PIEDRA_S, capitel, dolmen, esqui, gaita, palo, pastilla, rotulosNieve, tira } from './altoaragon.js';
import { buildSarrios } from '../sarrios/sarrio.js';

const NV = 28, TAU = Math.PI * 2, GORDA = 'Anton,Impact,"Arial Black",sans-serif';

// ── camino: puntos a la misma distancia y su lado, transportado desde el final para que lleguen derechas ──
export function camino(P) {
  const f = spline(P), N = 900, Q = [], S = [0]; for (let i = 0; i <= N; i++) { Q.push(f(i / N)); if (i) S.push(S[i - 1] + len(sub(Q[i], Q[i - 1]))); }
  const L = S[N], V = new Float32Array(NV * 4), W = new Float32Array(NV * 4), T = []; let k = 0; for (let i = 0; i < NV; i++) { const s = i / (NV - 1) * L; while (k < N - 1 && S[k + 1] < s) k++; const t = (s - S[k]) / (S[k + 1] - S[k] || 1); V.set(Q[k].map((v, j) => v + (Q[k + 1][j] - v) * t), i * 4); T.push(norm(sub(Q[Math.min(N, k + 2)], Q[Math.max(0, k - 1)]))); }
  let s = norm(cross([0, 1, 0], T[NV - 1])); for (let i = NV - 1; i >= 0; i--) { s = norm(sub(s, mul(T[i], dot(s, T[i])))); W.set(s, i * 4); } return { L, paso: L / (NV - 1), V, W };
}
const VIA = `
#ifdef VERTEX
void via(float s,out vec3 p,out vec3 T,out vec3 S){ float f=clamp(s/uPasoV,0.,${NV - 1}.-.001); int i=int(f); float t=f-float(i); vec3 b=uVia[i].xyz,c=uVia[i+1].xyz,a=i>0?uVia[i-1].xyz:2.*b-c,d=i<${NV - 2}?uVia[i+2].xyz:2.*c-b; p=.5*(2.*b+(c-a)*t+(2.*a-5.*b+4.*c-d)*t*t+(3.*b-a-3.*c+d)*t*t*t); T=normalize((c-a)+2.*(2.*a-5.*b+4.*c-d)*t+3.*(3.*b-a-3.*c+d)*t*t); S=mix(uLad[i].xyz,uLad[i+1].xyz,t); S=normalize(S-T*dot(S,T)); p+=T*(s-clamp(s,0.,uLargoV-.001)); }
float avance(){ return uSale.x+uSale.y*(uTime-uTimeC); }
#endif
`;
// lo que va por el camino: z a lo largo, y hacia arriba. uSale: por dónde va el centro, velocidad, cuánto tarda en abrirse, giro
const POR_VIA = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float s=avance()+P.z*uEsc; vec3 p,T,S; via(max(s,0.),p,T,S); float ab=smoothstep(0.,uSale.z,s),k=mix(uBocaR,1.,ab)*uEsc; if(s<0.) { p+=T*max(s,-.12); k*=.5; } float g=uSale.w*(1.-smoothstep(.45,1.,s/uLargoV)),c=cos(g),z=sin(g); vec3 A=cross(T,S),X=S*c+A*z,Y=A*c-S*z; P=p+(X*P.x+Y*P.y)*k; N=normalize(X*N.x+Y*N.y+T*N.z); }`;
const uVia = (C, o = {}) => ({ uVia: C.V, uLad: C.W, uPasoV: C.paso, uLargoV: C.L, uSale: [-99, 0, 2, 0], uEsc: 1, uBocaR: .2, ...o });

// ── cuerda: sale culebreando y se aduja sola en el suelo ──
const CUERDA_V = `vec3 donde(float s){ vec3 p,T,S; via(clamp(s,0.,uLargoV),p,T,S); float m=s/uLargoV; if(s<uLargoV){ float e=clamp(m*(1.-m)*4.,0.,1.); return p+S*sin(s*1.9-avance()*.55+uAduja.w)*e*.34+cross(T,S)*sin(s*1.3-avance()*.4+uAduja.w*2.)*e*.22; }
 float d=s-uLargoV,R=uAduja.x,g=d/R,v=g/6.2832; float r=R*(1.+.22*sin(v*2.4+uAduja.w)+.05*sin(g*3.)); vec3 C=p+S*R; return C+(-S*cos(g)+T*sin(g))*r+vec3(.07*sin(v*5.1),uAduja.y*(1.+1.55*v*(.45+.12*sin(g*2.+v))),.07*cos(v*4.3)); }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float s=min(avance(),uAduja.z+uLargoV)-aUV2.x; bool den=s<0.; s=max(s,0.); vec3 a=donde(s),T=normalize(donde(s+.03)-donde(max(s-.03,0.))),B=normalize(cross(abs(T.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.),T)),M=cross(T,B); N=B*aNrm.x+M*aNrm.y; P=a+N*uAduja.y*(den?0.:1.); uv=vec2(aUV.x,aUV2.x); }`;
const mangueraDe = (L, paso = .05, l = 7) => { const n = Math.round(L / paso), p = new Float32Array((n + 1) * (l + 1) * 3), N = new Float32Array(p.length), u = new Float32Array((n + 1) * (l + 1) * 2), v = new Float32Array(u.length), C = new Uint8Array((n + 1) * (l + 1) * 4).fill(255), ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= l; j++) { const o = i * (l + 1) + j, a = j / l * TAU; N[o * 3] = Math.cos(a); N[o * 3 + 1] = Math.sin(a); u[o * 2] = j / l; v[o * 2] = i / n * L; if (i && j) ix.push(o - l - 2, o - 1, o - l - 1, o - l - 1, o - 1, o); } return { position: p, normal: N, uv: u, uv2: v, color: C, index: new Uint32Array(ix) }; };

// ── el Canfranero: dos coches con sus jorobas en el techo ──
const LC = 21.2, HUECO = 1.0, ANCHO = 1.44;
function tren() {
  const G = [], perfil = [[-1.30, .82], [-1.42, 1.05], [-1.44, 1.9], [-1.44, 2.9], [-1.36, 3.35], [-1.12, 3.66], [-.7, 3.84], [0, 3.90]]; for (let i = 6; i >= 0; i--) perfil.push([-perfil[i][0], perfil[i][1]]);
  for (let c = 0; c < 2; c++) {
    const z0 = (c ? -1 : 1) * (LC + HUECO) / 2, d = c ? -1 : 1, testa = (z) => { const k = clamp((d * z - LC / 2 + 1.1) / 1.1); return k; };      // la cabina, hacia fuera
    { const n = 30, g = grid(perfil.length - 1, n, (u, v) => { const p = perfil[Math.round(u * (perfil.length - 1))], z = (v - .5) * LC, k = testa(z); return [p[0] * (1 - .10 * k * k), p[1], z - d * .55 * k * smooth(1.7, 3.9, p[1])]; }, { flip: true }), C = new Uint8Array(g.position.length / 3 * 4).fill(255); for (let i = 0; i < C.length / 4; i++) { C[i * 4] = 0; C[i * 4 + 1] = c * 255; } g.color = C; for (let i = 0; i < g.position.length; i += 3) { g.uv[i / 3 * 2] = g.position[i + 2] * d; g.uv[i / 3 * 2 + 1] = g.position[i + 1]; } G.push(transform(g, trs(m4(), [0, 0, z0], [0, 0, 0], 1))); }
    for (const e of [1, -1]) { const cab = e === d, p = perfil.map((q) => [q[0] * (cab ? .9 : 1), q[1]]), P = [], N = [], U = [], ix = [], ph = (y) => (cab ? .55 * smooth(1.7, 3.9, y) : 0), cen = [0, 2.2]; P.push(cen[0], cen[1], e * (LC / 2 - ph(2.2))); N.push(0, cab ? .22 : 0, e); U.push(0, cen[1]); p.push([p[0][0], p[0][1]]); p.forEach((q, i) => { P.push(q[0], q[1], e * (LC / 2 - ph(q[1]))); N.push(0, cab ? .22 : 0, e); U.push(q[0] * e, q[1]); if (i) e > 0 ? ix.push(0, i + 1, i) : ix.push(0, i, i + 1); }); const g = paint({ position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), index: new Uint32Array(ix) }, [cab ? .2 : .4, c, 0]); G.push(transform(g, trs(m4(), [0, 0, z0], [0, 0, 0], 1))); }
    const pon = (g, p, col, r = [0, 0, 0], s = 1) => G.push(transform(paint(g, col), trs(m4(), [p[0], p[1], z0 + p[2]], r, s)));
    for (const z of [-5.2, 5.2]) { pon(grid(10, 6, (u, v) => { const a = (u - .5) * Math.PI, k = Math.pow(Math.sin(v * Math.PI), .3); return [Math.sin(a) * 1.0 * k, 3.72 + Math.cos(a) * .52 * k, (v - .5) * 4.4]; }, { flip: true }), [0, 0, z], [.6, 0, 0]); }      // las jorobas
    pon(box(2.3, .62, 8.4), [0, .62, 0], [.8, 0, 0]); for (const z of [-7.3, 7.3]) { pon(box(2.2, .28, 3.5), [0, .55, z], [.8, 0, 0]); for (const w of [-1.05, 1.05]) for (const x of [-.75, .75]) { pon(cylinder(.43, .43, .13, 22), [x, .43, z + w], [.8, .5, 0], [0, 0, Math.PI / 2]); } for (const x of [-1.02, 1.02]) pon(box(.10, .22, 3.0), [x, .52, z], [.8, .2, 0]); }
    if (c === 0) { pon(box(1.9, 2.5, HUECO + .3), [0, 2.1, -LC / 2 - HUECO / 2], [.8, 0, 1]); } for (const x of [-.85, .85]) pon(cylinder(.17, .17, .30, 14), [x, 1.02, d * (LC / 2 + .12)], [.8, 0, 0], [Math.PI / 2, 0, 0]);
  } return merge(G);
}
const TREN_S = `float caja(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void surf(inout Surface s){ int k=int(vCol.r*5.+.5); vec2 u=vUV; vec3 az=vec3(.018,.075,.30),am=vec3(.86,.55,.035),cr=vec3(.70,.67,.58); float ma=fbm(vOP*vec3(1.3,2.2,1.3)),su=smoothstep(1.9,.8,vOP.y)*(.35+.9*ma)+smoothstep(.55,.9,noise(vec2(vOP.z*3.,vOP.y*.3)))*.35; s.ao=1.; s.rough=.36; s.clear=.35; vec3 c=az; float vi=0.,luz=0.;
 if(k==0){ s.clear=u.y>3.38?0.:.35; if(u.y>3.38) s.rough=.7; c=u.y>3.38?vec3(.085,.09,.095):u.y>2.02&&u.y<3.0?mix(az,cr,0.):az; c=mix(c,am,smoothstep(.012,.0,abs(u.y-1.78)-.10)); c=mix(c,am,smoothstep(.01,.0,abs(u.y-3.16)-.035));
  float w=fract(u.x/1.62)-.5; bool pu=abs(abs(u.x)-4.9)<.95; if(!pu&&abs(u.x)<8.6){ float d=caja(vec2(w*1.62,u.y-2.5),vec2(.66,.43),.12); vi=smoothstep(.0,-.02,d); c=mix(c,vec3(.03),smoothstep(.05,.03,d)*(1.-vi)); luz=.5+.5*hash11(floor(u.x/1.62)+3.); }
  if(pu){ vec2 p=vec2(abs(u.x)-4.9,u.y-2.1); float h=caja(p,vec2(.68,1.12),.06); c=mix(c,am*.95,smoothstep(.0,-.01,h)*.0); c*=1.-.8*smoothstep(.022,.008,abs(h))-.0; c*=1.-.8*smoothstep(.016,.006,abs(p.x))*step(h,0.); vi=smoothstep(.0,-.02,caja(vec2(abs(p.x)-.34,p.y-.42),vec2(.20,.40),.08)); luz=.9; }
  if(abs(u.x-9.35)<.45){ vi=max(vi,smoothstep(.0,-.02,caja(vec2(u.x-9.35,u.y-2.52),vec2(.34,.40),.08))); luz=.2; }
  vec2 t=vec2((u.x*sign(vOP.x)*(vCol.g>.5?-1.:1.))/6.4+.5,(1.60-u.y)/.42); if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.) c=mix(c,cr,texture(uRot,vec2(t.x,t.y*.25)).r); }
 else if(k==1){ c=az; c=mix(c,am,smoothstep(.012,.0,abs(u.y-1.78+.35*(1.-smoothstep(.0,1.3,abs(u.x))))-.13)); vi=smoothstep(.0,-.02,caja(vec2(abs(u.x)-.62,u.y-2.72),vec2(.52,.40),.10)); luz=.15; float ca=caja(vec2(u.x,u.y-3.38),vec2(.62,.14),.04); if(ca<0.){ c=vec3(.01); float l=texture(uRot,vec2(u.x/1.24+.5,(3.52-u.y)/.28*.25+.25)).r; s.emissive=vec3(1.,.55,.10)*l*2.6; vi=0.; }
  vec2 f=vec2(abs(abs(u.x)-.88),u.y-1.28); float fa=length(f*vec2(1.,1.))-.13; if(fa<.05) c=vec3(.05); if(fa<0.){ s.emissive=vec3(9.,7.6,5.2)*uFaro; c=vec3(.8); } }
 else if(k==2){ c=az*.6; } else if(k==3){ c=vec3(.10,.105,.11); vec2 g=abs(fract(vOP.xz*vec2(6.,9.))-.5); c*=.55+.6*smoothstep(.12,.2,min(g.x,g.y)); s.clear=0.; s.rough=.6; }
 else { c=vCol.b>.5?vec3(.02)*(.5+abs(sin(vOP.z*30.))):vCol.g>.4?vec3(.16,.13,.11):vec3(.055,.05,.047); s.rough=.75; s.clear=0.; s.metal=.2; su=.4*ma; }
 c=mix(c,vec3(.19,.145,.10),clamp(su,0.,1.)*.55); s.albedo=c; if(vi>.5){ s.albedo=vec3(.012,.014,.016); s.rough=.06; s.clear=1.; s.emissive=vec3(1.,.72,.38)*luz*.42*smoothstep(2.1,2.9,vOP.y); } }`;

const rotulos = () => lienzo(1024, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#fff'; g.font = `400 104px ${GORDA}`; g.fillText('EL CANFRANERO', 512, 68, 980); g.font = `400 100px ${GORDA}`; g.fillText('CANFRANC', 512, 196, 940); g.fillText('SIEMPRE LISTA', 512, 324, 900); });

// ── la mochila, abierta: sin esterilla, con la tapa echada atrás y la boca de par en par ──
function abierta(E, T) {
  const M = buildMochila(E, T, { lata: false }), vieja = M.root.children[0], mat = vieja.mat, d = T.P.data.mochila, P = d.position, C = d.color, ix = [], z_ = (i) => Math.round(C[i * 4] / 25), YC = .415, CZ = .10, rad = new Float32Array(48).fill(.09), bajo = new Float32Array(48).fill(.09); vieja.remove();
  for (let i = 0; i < P.length / 3; i++) if (z_(i) === 4 && C[i * 4 + 1] < 20 && P[i * 3 + 1] > .325 && P[i * 3 + 1] < YC + .014) { const a = Math.atan2(P[i * 3], P[i * 3 + 2] - CZ), k = Math.floor((a / TAU + 1) % 1 * 48); const q = Math.hypot(P[i * 3], P[i * 3 + 2] - CZ), R = P[i * 3 + 1] > YC - .014 ? rad : P[i * 3 + 1] < .36 ? bajo : null; if (R) R[k] = Math.max(R[k], q); }
  const quita = (i) => { const z = z_(i), g = C[i * 4 + 1] / 255, x = P[i * 3], y = P[i * 3 + 1], w = P[i * 3 + 2]; return z === 6 || (z === 4 && g > .1 && g < .3) || (z === 4 && g < .1 && y > .352) || ((z === 2 || z === 5) && y > .19 && Math.abs(x) < .145 && w > .01 && g < .45) || ((z === 2 || z === 5) && y > .43 && g < .45); };
  for (let i = 0; i < d.index.length; i += 3) if (!quita(d.index[i]) && !quita(d.index[i + 1]) && !quita(d.index[i + 2])) ix.push(d.index[i], d.index[i + 1], d.index[i + 2]);
  const suave = (a, rad_ = rad) => { const f = (a / TAU + 1) % 1 * 48 - .5; let s = 0, w = 0; for (let j = -3; j <= 3; j++) { const k = Math.exp(-j * j * .3); s += rad_[(Math.round(f) + j + 48) % 48] * k; w += k; } return s / w; }, tinta = (g, z, dato, ao) => { const n = g.position.length / 3, K = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { K[i * 4] = z * 25; K[i * 4 + 1] = dato * 255; K[i * 4 + 3] = 255 * (typeof ao === 'function' ? ao(i) : ao); } g.color = K; return g; }, G = [], H = [];
  // la boca: por fuera tapa el corte del saco, sube al borde fruncido y baja por dentro hasta el fondo
  const boca = grid(160, 24, (u, v) => { const a = u * TAU, r = v < .5 ? lerp(suave(a, bajo) + .004, suave(a), smooth(0, .3, v)) : suave(a), pli = Math.sin(a * 11) * .65 + Math.sin(a * 19 + 1) * .35, [k, y] = v < .5 ? [1.03 + .075 * smooth(.2, .5, v), .335 + v * .296] : [Math.max(.86, 1.105 - (v - .5) * 1.0), YC + .068 - (v - .5) * .56]; const q = r * k + pli * .0055 * Math.min(1, v * 3); return [Math.sin(a) * q, y + .005 * Math.sin(a * 3 + 1) * Math.min(1, v * 3), CZ + Math.cos(a) * q]; }, { closeU: true }); G.push(tinta(boca, 4, 0, (i) => { const v = Math.floor(i / 161) / 24; return v < .52 ? .9 : Math.max(.10, .80 - (v - .5) * 1.4); }));
  const tapa = grid(24, 26, (u, v) => { const x = (u - .5) * .36 * (1 - .12 * v * v), a = v * 2.5; return [x + .006 * Math.sin(v * 9), YC + .02 + Math.sin(a) * .135 + .010 * Math.sin(u * 9 + v * 4) * v, .012 - (1 - Math.cos(a)) * .085 - .012 * Math.cos((u - .5) * 6) * v]; }); H.push(tinta(tapa, 4, .2, .85));
  for (const x of [-.095, .095]) H.push(tinta(grid(4, 24, (u, v) => { const a = .25 + v * 2.5, y = YC + .026 + Math.sin(a) * .139, z = .012 - (1 - Math.cos(a)) * .089; return [x + (u - .5) * .025, v > .92 ? y - (v - .92) * 1.2 : y, z]; }), 2, .3, .9));
  const cordon = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = suave(a) * 1.10 + .008; cordon.push([Math.sin(a) * r, YC + .026 + .004 * Math.sin(a * 5), CZ + Math.cos(a) * r]); } for (let i = 1; i < 16; i++) cordon.push([.012 * Math.sin(i * .8) + .002 * i, YC + .03 - i * .011, cordon[90][2] + .008 + .002 * Math.sin(i)]); G.push(tinta(tube(cordon, .0042, 7), 7, .3, 1));
  const base = { position: P, uv: d.uv, color: C, index: new Uint32Array(ix) }; base.normal = new Float32Array(P.length); for (let i = 0; i < P.length / 3; i++) for (let j = 0; j < 3; j++) base.normal[i * 3 + j] = d.normal[i * 4 + j] / 32767;
  // saco, boca y tapa van aparte: insignias.js cierra la mochila aplastando la boca y pone su propia tapa
  const pieza = (L) => E.obj({ geo: E.geo(merge(L)), mat }), P3 = { saco: pieza([base]), boca_: pieza(G), tapa: pieza(H) }; M.root.add(P3.saco, P3.boca_, P3.tapa); return { root: M.root, piezas: { boca: P3.boca_, tapa: P3.tapa }, boca: [0, YC + .02, CZ], fondo: grid(40, 8, (u, v) => { const a = u * TAU, q = suave(a) * v; return [Math.sin(a) * q, .235, CZ + Math.cos(a) * q]; }, { closeU: true, flip: true }) };
}

// ── polvo de los golpes contra el suelo ──
const POLVO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float e=(uU-iData.x)/iData.w,k=clamp(e,0.,1.),r=iData.z*(.3+1.1*sqrt(k))*step(0.,e)*step(e,1.); vec3 b=iMat[3].xyz,c=normalize(uCam-(uModel*vec4(b,1.)).xyz); c=transpose(mat3(uModel))*c; vec3 X=normalize(cross(vec3(0.,1.,0.),c)),Y=cross(c,X); P=vec3(sin(iData.y*37.),.25+.5*fract(iData.y*7.),cos(iData.y*37.))*iData.z*1.3*sqrt(k)+(X*aPos.x+Y*aPos.y)*r; N=c; uv=aPos.xy*2.; }`;
const POLVO_S = `void surf(inout Surface s){ float e=clamp((uU-vInst.x)/vInst.w,0.,1.); vec2 p=vUV; float n=fbm(p*1.6+vInst.y*19.-vec2(0.,e*.8)),a=smoothstep(1.,.2,length(p)+(n-.5)*.9)*smoothstep(0.,.08,e)*pow(1.-e,1.5); s.albedo=vec3(0.); s.emissive=mix(vec3(.60,.45,.30),vec3(1.10,.86,.58),clamp(p.x*.35+p.y*.4+.5+(n-.5),0.,1.)); s.alpha=a*.55*soft(.4); }`;
export function polvos(E, L) { const M = new Float32Array(L.length * 16), D = new Float32Array(L.length * 4); L.forEach((p, i) => { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; M.set(p.slice(0, 3), i * 16 + 12); D.set(p.slice(3), i * 4); }); return E.obj({ geo: E.geo(card(1, 1)), mat: E.mat({ name: 'polvo del campamento', blend: 'alpha', unlit: true, side: 'double', cast: false, uniforms: { uU: -99 }, vert: POLVO_V, surf: POLVO_S }), instances: M, inst: D, cull: false, order: 5, bounds: [0, 0, 0, 1e4] }); }

export async function buildTrastos(E, { T, boca: B, suelo, pos, mundo, yaw }) {
  const SA = await buildSarrios(E, { cerca: 1, total: 1 }), root = E.group(), mo = abierta(E, T), uRot = E.tex(rotulos(), { wrap: 'clamp', srgb: false }), y = (x, z, h = 0) => [x, suelo(x, z) + h, z], b0 = [B[0], B[1] - .10, B[2]], sube = (h, dx = 0, dz = 0) => [B[0] + dx, B[1] + h, B[2] + dz], sin = { static: false, cull: false, bounds: [0, 0, 0, 1e4] }; mo.root.pos = [...pos]; root.add(mo.root);
  const larga = (geo, m, C, L = 0) => { const n = E.obj({ geo: E.geo(geo), mat: m, ...sin }); n.visible = false; root.add(n); return { n, C, L, u: m.u.uSale }; }, [x, , z] = B, g1 = y(x - 1.75, z - .9), g2 = y(x + 1.85, z - 1.5);
  // 1. la cuerda, que se aduja sola
  const R1 = .011, L1 = 30, C1 = camino([b0, sube(.8, -.05), sube(2.3, -.35, .1), sube(2.6, -1.1, .1), [x - 1.75, g1[1] + 1.3, z - .15], [g1[0] - .02, g1[1] + .02, z - .55], g1]), c1 = larga(mangueraDe(L1), matSoga(E, { uniforms: { ...uVia(C1), uPaso: .30 / R1, uAduja: [.34, R1, L1, 0], uTinte: [.62, .48, .28], uTinte2: [.62, .48, .28] }, glsl: VIA, vert: CUERDA_V }), C1, L1);
  // 2. el cachirulo, que no se acaba: el montón crece mientras siga saliendo
  const L2 = 46, C2 = camino([b0, sube(.9, .05), sube(2.5, .4, .05), sube(2.9, 1.15, -.1), [x + 1.8, g2[1] + 1.7, z - .7], [g2[0] + .02, g2[1] + .25, z - 1.2], add(g2, [0, .04, 0])]), c2 = larga(tira(L2), E.mat({ name: 'cachirulo', side: 'double', uniforms: { ...uVia(C2), uAncho: .50, uMonton: [1.15, .030, L2, 0] }, glsl: VIA + BULTO, vert: CACHIRULO_V, surf: CACHIRULO_S }), C2, L2);
  // 5. el tren sale hacia el cielo, da la vuelta por encima del campamento y se va volando por encima de la Ciudadela, hacia Canfranc
  const C5 = camino([b0, sube(1.3, .02, -.05), sube(3.0, -.7, -.7), sube(4.3, -3.4, -2.6), sube(5.0, -8.5, -6.5), sube(6.4, -14, -14), sube(9, -17, -28), sube(14, -12, -52), sube(20, 2, -90), sube(28, 22, -130), sube(38, 40, -180)]), tr = larga(tren(), E.mat({ name: 'canfranero', side: 'double', uniforms: { ...uVia(C5, { uEsc: .36, uBocaR: .13, uSale: [-99, 0, 3.4, 0] }), uRot, uFaro: 1 }, glsl: VIA + BULTO, vert: POR_VIA, surf: TREN_S }), C5);
  // 3, 4 y 6. lo que vuela entero
  const cosa = (geo, mat) => { const g = E.group(); g.add(E.obj({ geo: E.geo(geo), mat })); g.visible = false; root.add(g); return g; }, mN = E.mat({ name: 'esquís y hockey', side: 'double', uniforms: { uRotN: E.tex(rotulosNieve(), { wrap: 'clamp', srgb: false }) }, surf: NIEVE_S }), mP = E.mat({ name: 'piedra tallada', side: 'double', glsl: BULTO, surf: PIEDRA_S }), mG = E.mat({ name: 'gaita de boto', side: 'double', glsl: BULTO, surf: GAITA_S }), cap = capitel(), dol = dolmen();
  // clava: se queda hincado y vibra · pesa: no bota, se asienta · crece: cuánto tarda en recuperar su tamaño al salir
  const V = {
    esqui1: { g: cosa(esqui(0), mN), n: 2, a: y(x + .98, z - 2.2, -.10), yaw: .12, alto: 2.0, dura: .56, giro: [-TAU, 0, TAU], s: 1.05, clava: [.10, .10] }, esqui2: { g: cosa(esqui(1), mN), n: 2, t: .15, a: y(x + 1.34, z - 2.25, -.12), yaw: -.10, alto: 2.4, dura: .60, giro: [-TAU, 0, -TAU], s: 1.05, clava: [.05, -.12] },
    palo: { g: cosa(palo(), mN), n: 2, t: .30, a: y(x + .60, z - 2.7, -.12), yaw: .25, alto: 2.3, dura: .62, giro: [TAU, 0, TAU], s: 1.0, clava: [-.05, -.14] }, pastilla: { g: cosa(pastilla(), mN), n: 2, t: .44, a: y(x + .62, z - .95), yaw: 0, alto: 1.7, dura: .56, giro: [TAU * 2, 0, 0], s: 1.5 },
    capitel: { g: cosa(cap.geo, mP), n: 3, a: y(x - .98, z - 2.15, -.03), yaw: .32, alto: 1.75, dura: .60, giro: [-TAU, 0, 0], s: 1.12, pesa: 1 }, gaita: { g: cosa(gaita(), mG), n: 3, t: .26, a: y(x - .98, z - 2.12, cap.alto * 1.12 - .05), yaw: 1.05, alto: 1.5, dura: .60, giro: [0, 0, TAU], s: 1.12, sopla: 1 },
    dolmen: { g: cosa(dol.geo, mP), n: 5, a: y(x - 3.15, z - 4.3, -.12), yaw: .30, alto: 3.0, dura: .74, giro: [-TAU, 0, 0], s: 1.12, pesa: 1, crece: .62 },
  }, LOMO = dol.alto * 1.12 - .16, SARRIO = { t: .30, dura: .86 };
  function vuela(o, v) {
    const g = o.g; g.visible = v > 0; if (!g.visible) return; const k = clamp(v / o.dura), w = Math.max(0, v - o.dura), q = 1 - k, e = lerp(k, smooth(0, 1, k), .25), bota = o.clava || o.pesa || o.sopla ? 0 : w < .26 ? Math.sin(w / .26 * Math.PI) * .20 : w < .40 ? Math.sin((w - .26) / .14 * Math.PI) * .05 : 0, ap = !o.clava && w > 0 && w < .6 ? Math.exp(-w * 9) * (o.pesa ? .05 : .16) * Math.cos(w * 26) : 0; let s = o.s * smooth(-.12, o.crece || .26, v);
    for (let i = 0; i < 3; i++) g.pos[i] = lerp(b0[i], o.a[i], e); g.pos[1] += 4 * o.alto * k * q + bota; g.rot[0] = o.giro[0] * q; g.rot[1] = o.yaw + q * 1.5; g.rot[2] = o.giro[2] * q; let sx = 1 + ap * .5, sy = 1 - ap;
    if (o.clava) { const m = w > 0 ? Math.exp(-w * 5) * Math.sin(w * 44) * .16 : 0; g.rot[0] += o.clava[0] * k + m * .4; g.rot[2] += o.clava[1] * k + m; } else if (o.pesa) { const m = w > 0 ? Math.exp(-w * 7) * Math.sin(w * 24) * .05 : 0; g.rot[2] += m; g.rot[0] += m * .5; } else if (w > 0) g.rot[0] += .10 * Math.exp(-w * 6) * Math.sin(w * 19);
    if (o.sopla && w > 0) { const f = Math.exp(-w * 1.6), p = .16 * f * Math.abs(Math.sin(w * 9)); sy *= .80 + .20 * f + p; sx *= 1.04 + p * .5; }      // suelta el aire que le quedaba
    g.scale = [s * sx, s * sy, s * sx]; g.dirty = true;
  }
  const cae = { cuerda: (C1.L) / 13, cachirulo: C2.L / 17 }; for (const k in V) cae[k] = (V[k].t || 0) + V[k].dura; cae.sarrio = SARRIO.t + SARRIO.dura;
  let polvo = null; const levanta = (S) => { const R = rng(4), L = [], c0 = V.capitel.a, d0 = V.dolmen.a; for (const [c, t, n, r, d] of [[g1, S[0] + cae.cuerda, 5, .22, .4], [V.esqui1.a, S[2] + cae.esqui1, 5, .25, .3], [V.esqui2.a, S[2] + cae.esqui2, 5, .25, .3], [c0, S[3] + cae.capitel, 14, .45, 1.0], [d0, S[5] + cae.dolmen, 40, .95, 3.4]]) for (let i = 0; i < n; i++) L.push([c[0] + (R() - .5) * d, c[1] + .10, c[2] + (R() - .5) * d, t + R() * .05, R(), r * (.6 + R() * .8), .7 + R() * .7]); return polvos(E, L); };
  // luz de dentro
  const haz = E.obj({ geo: E.geo(lathe([[.085, 0], [.13, .25], [.21, .7], [.34, 1.35]], 40)), pos: [pos[0], pos[1] + mo.boca[1] - .02, pos[2] + mo.boca[2]], order: 6, ...sin, mat: E.mat({ name: 'luz de la mochila', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uL: 0 }, surf: 'void surf(inout Surface s){ vec3 v=normalize(uCam-vWP),n=normalize(vN); float h=clamp(vOP.y/1.35,0.,1.),f=pow(abs(dot(n,v)),1.6),r=.6+.4*noise(vec2(atan(vOP.x,vOP.z)*5.+uTime*.5,h*1.5-uTime*.2)); s.albedo=vec3(0.); s.emissive=vec3(1.,.74,.30)*f*r*pow(1.-h,1.5)*smoothstep(0.,.14,h)*uL; s.alpha=1.; }' }) });
  const fondo = E.obj({ geo: E.geo(mo.fondo), pos: [...pos], ...sin, mat: E.mat({ name: 'fondo de la mochila', unlit: true, side: 'double', cast: false, uniforms: { uL: 0 }, surf: 'void surf(inout Surface s){ float r=vUV.y; s.albedo=vec3(0.); s.emissive=vec3(1.,.70,.26)*uL*(3.*exp(-r*r*3.)+.25)*(.75+.35*noise(vOP.xz*60.+uTime*.6)); }' }) }), luz = { pos: [B[0], B[1] + .10, B[2]], color: [0, 0, 0], radius: 3, on: 0, soft: .02 }; root.add(haz, fondo);
  const mundos = E.group(); mundos.add(SA.root);
  // el sarrio cae de pie en la cubierta del dolmen, con las cuatro patas juntas, y se queda mirando
  function sarrio(v) {
    SA.vacia(); mundos.visible = v > 0; if (v <= 0) return; const k = clamp(v / SARRIO.dura), w = v - SARRIO.dura, d = V.dolmen.a, q = lerp3(b0, [d[0] + .10, d[1] + LOMO, d[2] + .15], lerp(k, smooth(0, 1, k), .3)); q[1] += 4 * 2.3 * k * (1 - k); const p = mundo(q), D = SA.dur, c = yaw + .85 + (1 - k) * (TAU + .6);
    SA.pon(0, { pos: p, yaw: c, scale: smooth(-.05, .34, v) * 1.12, cerca: true, data: [.1, 0, 0, 0], ...(w < 0 ? { clip: 'salto', t: clamp(k, 0, .999) * D.salto } : { clip: 'cima', t: w % D.cima, clip2: 'salto', t2: D.salto * .999, blend: 1 - smooth(0, .2, w) }) }); SA.manda({ pos: p });
  }
  const mv = (o, v, s, vel) => { o.n.visible = v > 0; o.u[0] = s; o.u[1] = vel; };
  return {
    root, enMundo: mundos, luz, boca: B, cae, sitios: { cuerda: g1, cachirulo: g2, esquis: V.esqui1.a, capitel: V.capitel.a, dolmen: V.dolmen.a }, mochila: mo.root, piezas: mo.piezas,
    pon(t, G, fin) {
      const S = G.saca, t5 = S[4], t6 = S[5]; if (!polvo) root.add(polvo = levanta(S)); polvo.mat.u.uU = t; polvo.visible = t < fin;
      const c = (o, v, vel) => { const s = Math.max(0, v) * vel, tope = o.C.L + o.L; mv(o, v, Math.min(s, tope), s < tope ? vel : 0); }; c(c1, t - S[0], 13); c(c2, t - S[1], 17);
      { const v = t - t5, k = Math.max(0, v), s = -7.9 + 11 * k + 22 * k * k; mv(tr, v, s, 11 + 44 * k); }
      for (const k in V) vuela(V[k], t - S[V[k].n] - (V[k].t || 0)); sarrio(t - t6 - SARRIO.t);
      // la mochila da un brinco con cada cosa, y no para quieta mientras salen el cachirulo y el tren
      let e = 0, w = 0; for (const s of S) if (t > s) { const v = t - s; e += Math.exp(-v * 7) * Math.cos(v * 24) * .20; w += Math.exp(-v * 5) * Math.sin(v * 31) * .06; } for (const [a, d, f] of [[S[1], (C2.L + L2) / 17, .5], [t5, 1.6, 1]]) if (t > a && t < a + d) { const q = f * (1 - smooth(d - .4, d, t - a)); e += .07 * Math.sin(t * 47) * q; w += .05 * Math.sin(t * 39) * q; } const g = mo.root; g.scale = [1 - e * .4, 1 + e, 1 - e * .4]; g.rot[2] = w; g.rot[0] = w * .6; g.dirty = true;
      const l = .10 * smooth(S[0] - .5, S[0], t) + smooth(t6 + 1.3, fin, t) * .42; haz.mat.u.uL = l * 1.5; fondo.mat.u.uL = .3 + l * 2.2; haz.visible = l > .01; luz.on = l > .01 ? 1 : 0; luz.color = [2.2 * l, 1.5 * l, .62 * l];
    },
  };
}
