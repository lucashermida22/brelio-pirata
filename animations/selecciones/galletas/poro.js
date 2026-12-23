// Los ciervos de «No vendemos galletas»: el que come y se hincha como un poro hasta que revienta, la manada con pañoleta y los pequeños que salen de dentro.
// Malla, esqueleto y pelaje son los de ana/ciervo.js; aquí reciben la luz normal del motor (sirven en cualquier mundo) y se deforman en la tarjeta, cada uno con sus datos:
//   data = [tono, hinchado, cabezón, estado]    hinchado: 0 normal, 1 globo · cabezón: 0 normal, 1 cría de poro · estado: 0 pelo suyo, 1 de oro
//   const C = await buildPoros(E)               una vez por escena
//   const G = C.gloton()                        el del primer plano, con hueso a hueso: G.pon({ pos, yaw, escala, hincha, cabezon, clip, t, mastica, baja, lengua, oro, panuelo, sube, gira })  G.boca() [x, y, z]
//   const M = C.manada(n, { macho, panuelo, largo })   n ciervos por clips (largo: capas de pelo, que son casi todos los triángulos; a la carrera bastan 3): M.set(i, { pos, yaw, scale, clip, t, … }, { tono, hincha, cabezon, oro }) y M.sube()
//   const L = C.lluvia(n)                       los que salen volando: L.pon(v, { boca, suelo(x, z), radio })   v: segundos desde el ¡PUM!
//   buildGalleta(E)                             { root, muerde(k) } galleta con pepitas · buildCoronita(E) el dulce de Santa Orosia
import { PELAJE, PACK } from '../ana/ciervo.js';
import { grid, lathe, merge, sphere, transform, tube } from '../engine/shapes.js';
import { m4, trs, rng, lerp, smooth, clamp } from '../engine/math.js';
import { PANOLETA, RUIDOS } from './scout.js';
const TAU = Math.PI * 2;

// hincharse: el tronco va hacia un globo con las patas y el cuello fuera; la cabeza de cría crece desde la nuca
const DEFORMA = `
#ifdef VERTEX
void hincha(inout vec3 P,inout vec3 N){ float f=iData.y,c=iData.z;
#ifdef SKIN
  if(c>0.){ if(aCol.r<.4&&P.y>1.40&&P.z>.80){ vec3 e=vec3(sign(P.x)*uOjo.x,uOjo.yz),d=P-e; P+=d*.85*c*(1.-smoothstep(.0185,.036,length(d)))+vec3(sign(P.x)*.004*c*(1.-smoothstep(.018,.03,length(d))),0.,0.); } float h=0.; for(int i=0;i<4;i++) if(aJ[i]==5u||aJ[i]==6u||aJ[i]==8u||aJ[i]==17u) h+=aW[i]; vec3 q=vec3(0.,1.43,.80); float cu=smoothstep(.4,.6,aCol.r); P=mix(P,q+(P-q)*(1.+mix(.95,.10,cu)*c)+vec3(0.,.05,.02)*c+vec3(0.,.06,0.)*cu*c,h); }
#endif
  if(f>0.){ vec3 q=P-vec3(0.,.87,-.10),R=vec3(.17,.20,.52); float m=smoothstep(.62,.80,P.y)*smoothstep(.66,.36,P.z)*smoothstep(-.78,-.60,P.z)*(1.-smoothstep(1.16,1.28,P.y)); vec3 d=q/R; float l=max(length(d),.001); vec3 g=vec3(0.,.87+.10*f,-.10)+d/l*(R+(vec3(.60,.56,.66)-R)*f);
    P=mix(P,g,m*min(f*3.,1.)*smoothstep(.25,.8,l)); vec3 e=d/l/(R+(vec3(.60,.56,.66)-R)*f); N=normalize(mix(N,normalize(e),m*min(f*2.5,.92))); P.x+=sign(P.x)*.26*f*(1.-m)*smoothstep(.80,.60,P.y)*step(P.z,.60); P.y+=0.; } }
#endif
`;
const PIEL = `void surf(inout Surface s){ vec3 p=vOP,n=normalize(vN); float cr=smoothstep(.4,.6,vCol.r),pe=smoothstep(.35,.65,vCol.g),w=1.-smoothstep(.0008,.004,length(fwidth(p))),ao=vCol.a,oro=step(.5,vInst.w); vec3 c=pelaje(p,vInst.x,ao)*vec3(1.72,1.60,1.42); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.70); float he=noise(p*vec3(300.,300.,110.))*.6+noise(p*vec3(700.,700.,260.))*.4; c*=1.+(he-.5)*.55*w; s.rough=.82; s.sheen=.18; s.sss=.12; s.clear=0.;
  if(cr>0.){ float a=noise(p*vec3(70.,26.,70.)),b=noise(p*190.); vec3 h=mix(vec3(.105,.066,.038),vec3(.25,.175,.105),a*.7+b*.3); h=mix(h,vec3(.50,.43,.32),clamp((1.-ao)*1.6,0.,1.)); h*=.66+.6*b*w; c=mix(c,h,cr); s.rough=mix(s.rough,.6,cr); s.sheen*=1.-cr; ao=mix(ao,1.,cr); }
  if(pe>0.){ float g=noise(p*420.); c=mix(c,vec3(.016,.013,.012)*(1.+.8*g*w),pe); s.rough=mix(s.rough,p.y>.5?.22:.5,pe); s.clear=p.y>.5?.5*pe:0.; s.sheen*=1.-pe; }
  float o=0.; vec3 d=vec3(abs(p.x),p.yz)-uOjo; float r=length(d); if(p.y>1.2){ c*=mix(.10,1.,smoothstep(.0172,.0215,r)); o=1.-smoothstep(.0170,.0178,r); }
  if(oro>0.){ float g=dot(c,vec3(.3,.5,.2)); c=vec3(1.,.70,.22)*(.62+.5*smoothstep(.02,.22,g)+.25*(he-.5)*w); s.metal=1.; s.rough=mix(.30,.20,cr)+.12*he*w; s.sheen=0.; s.sss=0.; }
  if(o>0.){ c=mix(c,vec3(.004,.003,.003),o); s.metal*=1.-o; s.rough=mix(s.rough,.06,o); s.clear=max(s.clear,o); s.sheen*=1.-o; ao=mix(ao,1.,o); vec3 q=enCara(p)-enCara(uOjo); s.emissive+=vec3(1.,.95,.85)*(1.-smoothstep(.0022,.0034,length((q.yz-vec2(.0035,.0056)))))*o*1.1; }
  s.albedo=c; s.ao=mix(.45,1.,ao); }`;
const LARGO = '.046';
const PELO_V = `
#ifdef VERTEX
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=aUV.x,l=aCol.b*${LARGO}*(1.-step(.5,iData.w)); vec3 P0=P,oj=vec3(abs(P.x),P.yz)-uOjo; if(P.y>1.36) l*=mix(1.,smoothstep(.030,.060,length(oj))*.8,iData.z); hincha(P,N); vec3 g=P0.y>1.36&&P0.z>.78?-uEje:vec3(0.,-.75,-.66); g-=N*dot(g,N); P+=(N*k*.72+g*k*k*.95)*l; N=normalize(N+g*k*.35); }
#endif`;
const PELO_S = `void surf(inout Surface s){ vec3 p=vOP; float k=vUV.x,l=vCol.b*${LARGO}; if(l<.0014||vCol.r>.5||vInst.w>.5) discard; vec3 q=p*(p.y>1.36&&p.z>.74?vec3(430.):vec3(250.,250.,210.)); q+=1.3*noise(p*62.); vec3 i=floor(q),f=fract(q); float m=9.,id=0.; for(int a=0;a<8;a++){ vec3 o=vec3(a&1,(a>>1)&1,a>>2)-step(f,vec3(.5)); vec3 r=hash33(i+o); float d=length(o+.2+.6*r-f); if(d<m){ m=d; id=r.x; } }
  float alto=.35+.65*id; if(k>alto||m>mix(.80,.17,k/alto)) discard; s.albedo=vec3(1.40,1.30,1.15)*pelaje(p,vInst.x,vCol.a)*(p.y>1.3&&p.z>.8?mix(.75,1.35,k)*(.88+.24*id):mix(.55,1.65,k)*(.74+.52*id)); s.albedo=mix(vec3(dot(s.albedo,vec3(.3,.6,.1))),s.albedo,.72); s.rough=.75; s.sheen=.35*k; s.sss=.35; s.ao=vCol.a*mix(.5,1.,k); }`;
const VERT = `
#ifdef VERTEX
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ hincha(P,N); }
#endif`;
const S_PANO = `${RUIDOS} void surf(inout Surface s){ float ma=fbm(vOP*23.),ce=1.-smoothstep(.0105,.0116,vUV.x); vec3 c=mix(uPano,uCenefa,vCol.g>.6?ce:vCol.g>.4?smoothstep(.55,.62,fract(vUV.x*3.))*(1.-smoothstep(.88,.94,fract(vUV.x*3.))):0.); if(vCol.g<.2) c=vec3(.17,.066,.022); vec2 g=vUV/.0016; float w=1.-smoothstep(.3,.8,length(fwidth(g))); s.albedo=c*(.78+.35*ma)*(1.-.25*w*(.5+.5*sin(g.x*6.283))*(.5+.5*sin(g.y*6.283)))*mix(.45,1.,vCol.a); s.rough=.8; s.sheen=.3; s.sss=.15; s.ao=vCol.a; if(vInst.y<.5) discard; }`;
const S_LENGUA = `void surf(inout Surface s){ s.albedo=vec3(.62,.13,.15)*(.8+.3*noise(vOP*300.))*mix(.7,1.,smoothstep(.0,.004,abs(vOP.x))); s.rough=.28; s.clear=.5; s.sss=.8; s.ao=1.; if(vInst.x<.5) discard; }`;

// la pañoleta del ciervo se mide sobre su propio cuello: para cada ángulo, lo que sobresale la piel
function pañoleta(G, capa) {
  const c = [0, 1.115, .565], ax = [0, .785, .619], up = [0, -.619, .785], P = G.position, N = 40, R = new Float32Array(N).fill(.06), L = []; const n = P.length / 3;
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1] - c[1], z = P[i * 3 + 2] - c[2], h = y * ax[1] + z * ax[2]; if (Math.abs(h) > .045 || Math.hypot(x, y, z) > .30) continue; const f = y * up[1] + z * up[2], a = Math.atan2(x, f), k = Math.round((a / TAU + 1) * N) % N; R[k] = Math.max(R[k], Math.hypot(x, f)); }
  const r0 = (a) => { let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const q = ((a / TAU + 2) * N + k * .8), i = Math.floor(q), f = q - i, g = [1, 3, 4, 3, 1][k + 2]; s += g * lerp(R[i % N], R[(i + 1) % N], f); w += g; } return s / w + capa; };
  // a = 0 es la garganta (delante). El aro cae hacia el pecho
  const en = (a, r, h) => { const R_ = r0(a) + r, x = Math.sin(a) * R_, f = Math.cos(a) * R_, q = h - .035 * (.5 + .5 * Math.cos(a)); return [x, c[1] + up[1] * f + ax[1] * q, c[2] + up[2] * f + ax[2] * q]; };
  const mete = (g, d) => { const m = g.position.length / 3, C = new Uint8Array(m * 4); for (let i = 0; i < m; i++) { C[i * 4 + 1] = (typeof d === 'function' ? d(i) : d) * 255; C[i * 4 + 3] = 235; } g.color = C; L.push(g); };
  mete(grid(72, 14, (u, v) => { const a = u * TAU, b = v * TAU, g = .020 + .003 * Math.sin(b * 3 + a * 9); return en(a, .010 + g * Math.cos(b), g * 1.25 * Math.sin(b)); }), .5);
  // pico por la cruz y dos puntas por el pecho
  mete(grid(24, 14, (u, v) => { const a = Math.PI + (u - .5) * 1.7 * (1 - v), p = en(a, .012 + .004 * Math.sin(u * 20) * (1 - v), -.02 - .215 * v); return [p[0], p[1], p[2]]; }), 1); { const g = L[1]; for (let j = 0; j <= 14; j++) for (let i = 0; i <= 24; i++) { const k = (j * 25 + i) * 2; g.uv[k] = (.5 - Math.abs(i / 24 - .5)) * .30 * (1 - j / 14) + (j > 13 ? 0 : .0); g.uv[k + 1] = j / 14 * .2; } }
  const nudo = en(0, .026, -.012); mete(transform(sphere(.024, 20, 14), trs(m4(), nudo, [.6, 0, 0], [1.15, .95, .85])), .1);
  for (const s of [-1, 1]) { const g = grid(8, 16, (u, v) => { const an = .006 + .036 * Math.sin(Math.min(1, v * 1.35) * Math.PI) ** .8 * (1 - v * .2) * (v > .97 ? .1 : 1), x = s * (.012 + .045 * v) + (u - .5) * 2 * an, y = nudo[1] - .012 - .185 * v, z = nudo[2] + .012 + .020 * v - .30 * Math.max(0, v - .5) ** 2 + .006 * Math.cos(u * 7); return [x, y, z]; }); for (let i = 0; i < g.uv.length / 2; i++) { const u = g.uv[i * 2], v = g.uv[i * 2 + 1]; g.uv[i * 2] = (.5 - Math.abs(u - .5)) * .07 * Math.sin(Math.min(1, v * 1.2) * Math.PI * .95); g.uv[i * 2 + 1] = v * .2; } mete(g, 1); }
  return merge(L);
}
const pega = (g, h) => { const n = g.position.length / 3; g.joints = new Uint8Array(n * 4); g.weights = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { g.joints[i * 4] = h; g.weights[i * 4] = 255; } return g; };
const lengua = () => { const g = grid(8, 14, (u, v) => { const a = (u - .5) * 2, w = .017 * (1 - .15 * v) * Math.sqrt(Math.max(.02, 1 - Math.max(0, v - .72) ** 2 / .079)); return [a * w, 1.334 - .086 * v * v - .004 * a * a * -1, 1.050 + .078 * v - .022 * v * v]; }); return g; };

export async function buildPoros(E) {
  const P = await E.pack(PACK), X = P.extras, IX = P.skel.index, U = { uCab: X.cabeza, uEje: X.eje, uArr: X.arr, uOjo: X.ojo }, glsl = PELAJE + DEFORMA, mats = {};
  const piel = (m) => (mats['p' + m] ||= E.mat({ name: 'poro' + m, glsl, uniforms: { ...U, uMacho: m }, vert: VERT, surf: PIEL })), pelo = (m) => (mats['l' + m] ||= E.mat({ name: 'poro-pelo' + m, side: 'double', cast: false, glsl, uniforms: { ...U, uMacho: m }, vert: PELO_V, surf: PELO_S }));
  const pano = E.mat({ name: 'pañoleta de ciervo', side: 'double', uniforms: { uPano: PANOLETA.pano, uCenefa: PANOLETA.cenefa }, surf: S_PANO }), carne = E.mat({ name: 'lengua', side: 'double', surf: S_LENGUA }), geos = {};
  const capas = (g, K) => (geos[g + K] ||= (() => { const G = P.data[g], n = G.position.length / 3, m = G.index.length, rep = (a, T) => { const o = new T(a.length * K); for (let k = 0; k < K; k++) o.set(a, k * a.length); return o; }, uv = new Float32Array(n * K * 2), ix = new Uint32Array(m * K), e = G.normal.length / n === 4 ? 4 : 3, f = G.normal instanceof Int16Array ? 1 / 32767 : G.normal instanceof Int8Array ? 1 / 127 : 1, nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) nor[i * 3 + j] = G.normal[i * e + j] * f; for (let k = 0; k < K; k++) { for (let i = 0; i < n; i++) uv[(k * n + i) * 2] = (K - k) / K;      // de fuera adentro: lo que ya tapa una capa no se vuelve a pintar
      for (let i = 0; i < m; i++) ix[k * m + i] = G.index[i] + k * n; }
    return E.geo({ position: rep(G.position, Float32Array), normal: rep(nor, Float32Array), uv, color: rep(G.color, Uint8Array), joints: rep(G.joints, Uint8Array), weights: rep(G.weights, Uint8Array), index: ix }); })());
  const cuello = (g) => (geos['c' + g] ||= E.geo(pega(pañoleta(P.data[g], g === 'macho' ? .020 : .012), IX.cuello)));
  // la pañoleta y la lengua llevan su propio tropel con los mismos clips, porque sus datos son otros
  const doble = (meshes, n, live, extra) => ({ C: E.crew(P, { count: n, live, meshes }), Z: extra && E.crew(P, { count: n, live, meshes: extra }) });

  function gloton() {
    const root = E.group(), { C, Z } = doble([{ geo: 'macho', mat: piel(1) }, { geo: capas('macho', 12), mat: pelo(1), cast: false }, { geo: capas('macho', 5), mat: pelo(1), cast: false }], 1, true, [{ geo: cuello('macho'), mat: pano }]), B = E.crew(P, { count: 1, live: true, meshes: [{ geo: E.geo(pega(lengua(), IX.mand)), mat: carne }] }); root.add(C, Z, B); for (const k of [C, Z, B]) for (const o of k.objs) o.cull = false;      // gigante no cabe en la caja que calcula el tropel
   
    const x = [C.pose(0), Z.pose(0), B.pose(0)], H = posa(P, x[0]), st = { pos: [0, 0, 0], yaw: 0, scale: 1, visible: true, data: [0, 0, 0, 0] }, s2 = { ...st, data: [0, 0, 0, 0] }, s3 = { ...st, data: [0, 0, 0, 0] }, bo = m4(), v = [0, 0, 0];
    return {
      root, boca() { C.joint(0, 'morro' in IX ? 'morro' : 'cabeza', bo); return v; },
      /** fino: pelo de 12 capas, para verlo de cerca; sin él, 5 · mastica: abre y cierra la boca (0–1) · baja: agacha la cabeza (rad) · ladea: mira a un lado (rad) · sube: despega del suelo */
      pon({ pos, yaw = 0, escala = 1, hincha = 0, cabezon = 0, clip = 'mira', t = 0, clip2 = null, t2 = 0, blend = 0, mastica = 0, baja = 0, ladea = 0, oro = 0, panuelo = 0, saca = 0, fino = true, visible = true }) {
        C.objs[1].visible = fino; C.objs[2].visible = !fino; H.clip(clip, t, 1); if (clip2 && blend > 0) H.clip(clip2, t2, blend); if (baja || ladea) H.cabeza(baja, ladea); if (mastica || saca) H.mandibula(.30 * mastica + .16 * saca, .03 * Math.sin(t * 17) * mastica);
        x[1].set(x[0]); x[2].set(x[0]); for (const s of [st, s2, s3]) { for (let i = 0; i < 3; i++) s.pos[i] = pos[i]; s.yaw = yaw; s.scale = escala; s.visible = visible; }
        st.data[0] = .1; st.data[1] = hincha; st.data[2] = cabezon; st.data[3] = oro; s2.data[1] = panuelo; s2.visible = visible && panuelo > 0; s3.data[0] = saca > .05 ? 1 : 0; s3.visible = visible && saca > .05; C.set(0, st); Z.set(0, s2); B.set(0, s3); C.flush(); Z.flush(); B.flush();
        const e = typeof escala === 'number' ? [escala, escala, escala] : escala, m = H.punto('cabeza', X.eje.map((q, i) => X.cabeza[i] + q * .31)), c = Math.cos(yaw), s = Math.sin(yaw); v[0] = pos[0] + m[0] * e[0] * c + m[2] * e[2] * s; v[1] = pos[1] + m[1] * e[1]; v[2] = pos[2] - m[0] * e[0] * s + m[2] * e[2] * c; return v;
      },
    };
  }

  // Un macho son 31.000 triángulos por capa de pelo, y la manada se come la tarjeta si se dibuja entera. Cada fotograma se reparte: de cerca, piel buena y pelo; de lejos, el modelo ligero sin pelo;
  // y el pelo de los que no salen en cámara no se dibuja (la piel sí, que su sombra puede asomar). «De cerca» es por el tamaño en pantalla, así que un gigante o un teleobjetivo cuentan como cerca.
  const PELO_HASTA = 7.5, PIEL_HASTA = 11;
  function manada(n, { macho = 1, panuelo = false, pelos = true, lejos = false, largo = macho ? 7 : 6 } = {}) {
    const root = E.group(), g = macho ? 'macho' : 'hembra', d = [0, 0, 0, 0], e = [0, 1, 0, 0], tropel = (geo, mat, o) => { const c = E.crew(P, { count: n, meshes: [{ geo, mat, ...o }] }); root.add(c); return c; };
    const C = tropel(lejos ? g + 'l' : g, piel(macho)), Z = panuelo ? tropel(cuello(g), pano) : null, L = pelos && !lejos ? tropel(g + 'l', piel(macho)) : null, F = L && tropel(capas(g, largo), pelo(macho), { cast: false }), Q = L && C.state.map((s) => ({ ...s, pos: [0, 0, 0], data: [0, 0, 0, 0] })), v = [0, 0, 0], k = [0, 0, 0];
    const cierra = (c, j) => { for (let i = j; i < n; i++) if (c.state[i].visible) c.set(i, { visible: false }); c.objs[0].count = j; c.flush(); };
    // el grupo viaja con el primer ciervo y los demás van medidos desde él: así el motor sabe cuánto se ha movido la manada y no le borra los cuernos con el desenfoque cuando la cámara corre a su lado
    const o = [0, 0, 0], ancla = (p) => { for (let j = 0; j < 3; j++) o[j] = p[j]; root.pos = [...o]; root.dirty = true; }, va = (c, i, s) => { for (let j = 0; j < 3; j++) v[j] = s.pos[j] - o[j]; c.set(i, { ...s, pos: [v[0], v[1], v[2]] }); };
    function reparte() {
      const guia = Q.find((s) => s.visible); if (guia) ancla(guia.pos);
      const c = E.cam, w = E.gl.canvas, tv = Math.tan(c.fov * Math.PI / 360), th = tv * Math.max(1, w.width / w.height), ab = Math.atan(Math.hypot(tv, th)) * 1.12; let a = 0, b = 0, f = 0, m = 0; for (let j = 0; j < 3; j++) m += (k[j] = c.target[j] - c.pos[j]) ** 2; m = Math.sqrt(m) || 1;
      for (const s of Q) { if (!s.visible) continue; const t = typeof s.scale === 'number' ? s.scale : s.scale[1]; let D = 0, h = 0; for (let j = 0; j < 3; j++) { v[j] = s.pos[j] + (j === 1 ? .9 * t : 0) - c.pos[j]; D += v[j] * v[j]; h += v[j] * k[j] / m; } D = Math.sqrt(D); const q = D * tv / t, r = 2 * t;
        if (q > PIEL_HASTA) { va(L, b++, s); continue; } va(C, a++, s); if (q < PELO_HASTA && (D < r || Math.acos(clamp(h / D, -1, 1)) < ab + Math.asin(Math.min(1, r / D)))) va(F, f++, s); }
      cierra(C, a); cierra(L, b); cierra(F, f); if (Z) Q.forEach((s, i) => va(Z, i, { ...s, data: [0, s.cuello, 0, 0], visible: s.visible && s.cuello > 0 }));
    }
    return { root, crew: C, n, set(i, s, { tono = ((i * .618) % 1) * 2 - 1, hincha = 0, cabezon = 0, oro = 0, panuelo: p = 1 } = {}) { d[0] = tono; d[1] = hincha; d[2] = cabezon; d[3] = oro; if (Q) { const q = Q[i]; for (const x in s) if (s[x] !== undefined && x !== 'pos') q[x] = s[x]; if (s.pos) for (let j = 0; j < 3; j++) q.pos[j] = s.pos[j]; for (let j = 0; j < 4; j++) q.data[j] = d[j]; q.cuello = p; } else C.set(i, { ...s, data: d }); if (Z && !Q) { e[1] = p; Z.set(i, { ...s, data: e, visible: s.visible !== false && p > 0 }); } }, sube() { if (Q) reparte(); else C.flush(); Z?.flush(); } };
  }

  // los pequeños: salen del centro en todas direcciones, dan vueltas, botan dos veces y se quedan mirando
  function lluvia(n, { semilla = 5 } = {}) {
    const root = E.group(), M = manada(n, { macho: 1, lejos: true, pelos: false }), R = rng(semilla), Q = Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + R() * .5, k = Math.sqrt((i + .5) / n); return { a, k, up: .55 + .75 * R(), e: .8 + .5 * R(), g: [R() * 6, R() * 6, R() * 6], w: [(R() - .5) * 9, (R() - .5) * 7, (R() - .5) * 9], d: R() * .22, f: R(), y: R() * TAU }; }), mt = m4(), p = [0, 0, 0], r = [0, 0, 0]; root.add(M.root); for (const o of M.crew.objs) o.cull = false;
    return { root, pon(v, { boca, suelo, radio = 60, escala = .5, alto = 40, dura = 3.4, base = 0, estorba = null }) {
      root.visible = v > 0; if (v <= 0) return; Q.forEach((q, i) => {
        const T = dura * (.72 + .5 * q.up) , u = Math.max(0, v - q.d), k = Math.min(u / T, 1), x1 = boca[0] + Math.sin(q.a) * radio * q.k, z1 = boca[2] + Math.cos(q.a) * radio * q.k, y1 = q.x1 === x1 && q.z1 === z1 ? q.y1 : (q.x1 = x1, q.z1 = z1, q.y1 = suelo(x1, z1)), s = escala * q.e * smooth(0, .25, u); let y, gi = 1;
        if (k < 1) { const e = 1 - (1 - k) ** 1.35; p[0] = lerp(boca[0], x1, e); p[2] = lerp(boca[2], z1, e); y = lerp(boca[1], y1, k) + alto * q.up * 4 * k * (1 - k); } else { const b = u - T, h = b < .55 ? .9 * escala * 4 * (b / .55) * (1 - b / .55) : b < .9 ? .35 * escala * 4 * ((b - .55) / .35) * (1 - (b - .55) / .35) : 0; p[0] = x1; p[2] = z1; y = y1 + h; gi = 0; }
        p[1] = y + base; for (let j = 0; j < 3; j++) r[j] = gi ? q.g[j] * (1 - smooth(.72, .98, k)) + q.w[j] * u * (1 - smooth(.72, .98, k)) : 0; r[1] = gi ? r[1] + q.y : q.y; trs(mt, p, r, s); M.set(i, { matrix: mt, clip: gi ? 'galopa' : 'mira', t: gi ? u * 1.6 + q.f : v + q.f * 9, visible: u > 0 && !estorba?.(x1, z1) }, { hincha: .32, cabezon: 1 }); });
      M.sube(); } };
  }
  return { P, gloton, manada, lluvia, deja: pega };
}

// poses del ciervo sobre la textura de huesos: mezcla de clips, cabeza y mandíbula
function posa(P, x) {
  const I = P.skel.index, B = P.skel.bind, nb = P.skel.names.length, A = P.anim, rot = (q, v) => { const [a, b, c, w] = q, i = b * v[2] - c * v[1] + w * v[0], j = c * v[0] - a * v[2] + w * v[1], k = a * v[1] - b * v[0] + w * v[2]; return [v[0] + 2 * (b * k - c * j), v[1] + 2 * (c * i - a * k), v[2] + 2 * (a * j - b * i)]; }, mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const pos = (j) => { const o = j * 8, v = rot([x[o], x[o + 1], x[o + 2], x[o + 3]], [B[j * 16 + 12], B[j * 16 + 13], B[j * 16 + 14]]); return [v[0] + x[o + 4], v[1] + x[o + 5], v[2] + x[o + 6]]; };
  const gira = (L, q, p) => { for (const n of L) { const o = I[n] * 8, r = mul(q, [x[o], x[o + 1], x[o + 2], x[o + 3]]), v = rot(q, [x[o + 4] - p[0], x[o + 5] - p[1], x[o + 6] - p[2]]); for (let i = 0; i < 4; i++) x[o + i] = r[i]; for (let i = 0; i < 3; i++) x[o + 4 + i] = v[i] + p[i]; } }, eje = (a, k) => { const s = Math.sin(k / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(k / 2)]; };
  const CAB = ['cabeza', 'mand', 'orejaI', 'orejaD'];
  return {
    clip(n, t, k) { const c = P.clips[n], f = t * c.fps, r = c.row + (c.loop ? ((f % c.frames) + c.frames) % c.frames : clamp(f, 0, c.frames - 1.001)), y = Math.floor(r), w = r - y; for (let j = 0; j < nb; j++) { const p = (y * nb + j) * 8, m = p + nb * 8, o = j * 8; let d = 0, e = 0; for (let i = 0; i < 4; i++) d += A[p + i] * A[m + i]; const q = [0, 1, 2, 3].map((i) => A[p + i] * (1 - w) + A[m + i] * w * (d < 0 ? -1 : 1)); if (k < 1) { for (let i = 0; i < 4; i++) e += q[i] * x[o + i]; for (let i = 0; i < 4; i++) q[i] = q[i] * k * (e < 0 ? -1 : 1) + x[o + i] * (1 - k); } const l = Math.hypot(...q) || 1; for (let i = 0; i < 4; i++) x[o + i] = q[i] / l; for (let i = 0; i < 3; i++) { const v = A[p + 4 + i] * (1 - w) + A[m + 4 + i] * w; x[o + 4 + i] = k < 1 ? v * k + x[o + 4 + i] * (1 - k) : v; } } },
    cabeza(b, l) { gira(['cuello', 'nuca', ...CAB], eje([1, 0, 0], b * .5), pos(I.cuello)); gira(['nuca', ...CAB], mul(eje([0, 1, 0], l * .5), eje([1, 0, 0], b * .3)), pos(I.nuca)); gira(CAB, mul(eje([0, 1, 0], l * .5), eje([1, 0, 0], b * .2)), pos(I.cabeza)); },
    mandibula(a, l) { const o = I.cabeza * 8, q = [x[o], x[o + 1], x[o + 2], x[o + 3]], e = rot(q, [1, 0, 0]), z = rot(q, [0, 1, 0]); gira(['mand'], mul(eje(z, l), eje(e, a)), pos(I.mand)); },
    punto(n, p) { const o = I[n] * 8, v = rot([x[o], x[o + 1], x[o + 2], x[o + 3]], p); return [v[0] + x[o + 4], v[1] + x[o + 5], v[2] + x[o + 6]]; },
  };
}

// ── lo que se come ──
const S_GALLETA = `${RUIDOS} uniform float uMuerde;
void surf(inout Surface s){ vec3 q=vOP; float n=fbm(q*140.),g=noise(q*900.),r=length(q.xz); for(int i=0;i<4;i++){ if(float(i)>=uMuerde*4.+.001) break; float a=.55+float(i)*.62; vec2 c=vec2(sin(a),cos(a))*(.047-.0035*float(i)); vec2 d=q.xz-c; float an=atan(d.x,d.y); if(length(d)<.0175+.0018*sin(an*7.)+.001*n) discard; }
  float ch=vCol.r; vec3 c=mix(vec3(.60,.33,.115),vec3(.36,.155,.045),smoothstep(.026,.040,r+.006*n)); c*=.72+.5*n+.18*g; float gr=smoothstep(.62,.68,fbm(q*75.+4.)); c*=1.-.45*gr*step(.002,q.y); if(ch>.5){ c=vec3(.040,.014,.006)*(.8+.4*g); } s.albedo=c; s.rough=ch>.5?.34:.82; s.clear=ch>.5?.25:0.; s.sss=.12; s.ao=vCol.a; s.normal=bulto(s.normal,vWP,(ch>.5?.0004:.0022)*n+.0003*g-.0012*gr,1.); if(!gl_FrontFacing){ s.albedo=vec3(.66,.42,.18)*(.7+.5*n); s.emissive=s.albedo*.35; s.clear=0.; s.rough=.9; } }`;
export function buildGalleta(E) {      // 8,8 cm de galleta con pepitas, tumbada en XZ
  const L = [], R = rng(8), cuerpo = lathe([[.0005, 0], [.036, .0002], [.0425, .0024], [.0440, .0058], [.0415, .0092], [.034, .0118], [.020, .0132], [.0005, .0138]], 56); const n = cuerpo.position.length / 3; cuerpo.color = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) { const x = cuerpo.position[i * 3], z = cuerpo.position[i * 3 + 2], a = Math.atan2(x, z), k = 1 + .028 * Math.sin(a * 5 + 1) + .018 * Math.sin(a * 11 + 2); cuerpo.position[i * 3] *= k; cuerpo.position[i * 3 + 2] *= k; cuerpo.color[i * 4] = 0; } L.push(cuerpo);
  for (let i = 0; i < 17; i++) { const a = i * 2.4 + R() * .6, r = Math.sqrt((i + .6) / 17) * .037, g = transform(sphere(.0046 + R() * .0022, 14, 10), trs(m4(), [Math.sin(a) * r, .0135 - r * r * 2.6, Math.cos(a) * r], [R() - .5, R() * 6, R() - .5], [1, .72, 1.1])); g.color = new Uint8Array(g.position.length / 3 * 4).fill(255); L.push(g); }
  const root = E.group(), mat = E.mat({ name: 'galleta', side: 'double', uniforms: { uMuerde: 0 }, glsl: '', surf: S_GALLETA.replace(' uniform float uMuerde;', '') }); root.add(E.obj({ geo: E.geo(merge(L)), mat })); return { root, mat, muerde(k) { mat.u.uMuerde = clamp(k); } };
}
const S_CORONITA = `${RUIDOS}
void surf(inout Surface s){ vec3 q=vOP; float n=fbm(q*120.),g=noise(q*700.),z=vCol.r; if(uMuerde>.5){ vec2 d=q.xz-vec2(0.,.040); float an=atan(d.x,d.y); if(length(d)<.0225+.0015*sin(an*8.)+.001*n) discard; }
  if(z<.25){ s.albedo=vec3(.66,.36,.11)*(.70+.45*n+.2*g); s.rough=.7; s.normal=bulto(s.normal,vWP,.0016*n+.0003*g,1.); float ye=smoothstep(.45,.6,s.normal.y+.5*n-.10); s.albedo=mix(s.albedo,vec3(.93,.50,.040)*(.85+.2*n),ye); s.rough=mix(s.rough,.16,ye); s.clear=.7*ye; s.sss=.5*ye; }
  else { s.albedo=mix(vec3(.72,.50,.27),vec3(.46,.24,.09),smoothstep(.3,.8,n))*(.85+.25*g); s.rough=.6; s.sss=.2; } s.ao=vCol.a; if(!gl_FrontFacing) s.albedo=vec3(.80,.56,.25)*(.7+.5*n); }`;
export function buildCoronita(E) {      // corona de Santa Orosia: aro de almendra con yema glaseada y almendras alrededor
  const L = [], R = rng(3), aro = grid(72, 20, (u, v) => { const a = u * TAU, b = v * TAU, k = 1 + .04 * Math.sin(a * 9 + 1) + .03 * Math.sin(a * 17); return [Math.sin(a) * (.031 + .0135 * k * Math.cos(b)), .0095 + .0098 * k * Math.sin(b), Math.cos(a) * (.031 + .0135 * k * Math.cos(b))]; }, { closeU: true }); const c = (g, z) => { g.color = new Uint8Array(g.position.length / 3 * 4).fill(255); for (let i = 0; i < g.color.length; i += 4) g.color[i] = z * 255; L.push(g); }; c(aro, 0);
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, g = sphere(.0074, 16, 12); for (let k = 0; k < g.position.length; k += 3) { const x = g.position[k + 2] / .0074; g.position[k] *= .62 * (1 - .35 * x); g.position[k + 1] *= .42; g.position[k + 2] *= 1.25; } c(transform(g, trs(m4(), [Math.sin(a) * .031, .0200, Math.cos(a) * .031], [(R() - .5) * .3, a + .5 + R() * .3, (R() - .5) * .3], 1)), 1); }
  const root = E.group(), mat = E.mat({ name: 'coronita', side: 'double', uniforms: { uMuerde: 0 }, surf: S_CORONITA }); root.add(E.obj({ geo: E.geo(merge(L)), mat })); return { root, muerde(k) { mat.u.uMuerde = k; } };
}
