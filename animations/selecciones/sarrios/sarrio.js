// El sarrio: pelaje de invierno del rebeco pirenaico pintado en el sombreador, pelo por capas de cerca y una malla ligera de lejos.
//   const T = await buildSarrios(E, { cerca: 12, total: 150 });  scene.add(T.root)
//   T.pon(i, { pos, yaw, clip, t, clip2, t2, blend, scale, matrix, data }) y, con todos puestos, T.manda(cámara): reparte quién sale con pelo y quién no.
// Malla, esqueleto y movimientos: tools/sarrio.py. data = [tono −1…1, humedad de barro 0…1, 0, 0]
import { m4 } from '../engine/math.js';
const PACK = new URL('../assets/sarrio.pack', import.meta.url).href, CAPAS = 9;

// Color sobre la postura de reposo (vOP). vCol = cuerno, pezuña/morro, largo del pelo, oclusión
const PELAJE = `
vec3 enCara(vec3 p){ vec3 q=p-uCab; return vec3(abs(p.x),dot(q,uEje),dot(q,uArr)); }
float franja(float v,float a,float b,float s){ return smoothstep(a-s,a+s,v)*(1.-smoothstep(b-s,b+s,v)); }
vec3 pelaje(vec3 p,float tono,float barro){
  float n=noise(p*17.)-.5,n2=noise(p*vec3(60.,60.,28.))-.5; vec3 q=p; q+=.016*n; float x=abs(p.x);
  vec3 osc=vec3(.034,.018,.010),par=vec3(.118,.060,.028),cre=vec3(.52,.37,.205),bla=vec3(.66,.56,.42);
  par*=1.+.30*tono; float flanco=smoothstep(.42,.60,q.y)*(1.-smoothstep(.66,.745,q.y));
  vec3 c=mix(osc*1.25,par*1.30,flanco); c=mix(c,osc,smoothstep(.715,.750,q.y)*(1.-smoothstep(.02,.055,x))*step(q.z,.40));      // raya del lomo
  // paletilla e ijada claras, y la banda oscura que las separa y baja por la mano
  float ij=franja(q.z,-.36,-.20,.045)*franja(q.y,.50,.655,.04); c=mix(c,par*2.1,ij*.75);
  float cu=dot(vec2(q.z-.34,q.y-.68),vec2(.48,.877)),ad=dot(vec2(q.z-.34,q.y-.68),vec2(.877,-.48));      // a lo largo del cuello y hacia la garganta
  float mancha=smoothstep(-.06,.02,cu)*(1.-smoothstep(.235,.275,cu))*franja(ad,-.055,.052,.020); c=mix(c,cre,mancha*.92*smoothstep(.012,.035,x));
  float ban=franja(q.z,.235,.335,.03)*franja(q.y,.40,.665,.03); c=mix(c,osc*.9,ban*.7);
  c=mix(c,par*1.5,(1.-smoothstep(.43,.475,q.y))*step(.40,q.y)*(1.-smoothstep(.05,.085,x))*.8);      // vientre
  float pata=1.-smoothstep(.36,.46,q.y); c=mix(c,osc*.95,pata); c=mix(c,par*1.2,pata*franja(q.y,.10,.20,.03)*.25);
  float cul=smoothstep(-.375,-.415,q.z)*franja(q.y,.53,.70,.02)*(1.-smoothstep(.045,.065,x)); c=mix(c,bla,cul);      // espejo blanco
  c=mix(c,osc*.6,smoothstep(-.440,-.455,q.z)*step(x,.03)*step(.6,q.y));      // cola negra
  // cara clara con el antifaz oscuro del cuerno al hocico
  vec3 f=enCara(p+.004*n); float cara=smoothstep(-.050,-.020,f.y)*smoothstep(.845,.875,p.y+.09*smoothstep(.02,.10,f.y));
  if(cara>0.){ vec3 k=mix(cre*1.05,bla,smoothstep(.06,.20,f.y)); k=mix(k,bla*1.05,smoothstep(-.010,-.035,f.z));
    float eje=.016-.018*smoothstep(.06,.21,f.y),an=.0135-.004*smoothstep(.08,.2,f.y); float ma=franja(f.z,eje-an,eje+an,.005)*smoothstep(-.03,.0,f.y)*(1.-smoothstep(.185,.205,f.y))*smoothstep(.014,.022,x); k=mix(k,osc*.8,ma*.95);
    k=mix(k,osc*1.1,smoothstep(.030,.050,f.z)*(1.-smoothstep(.035,.055,f.y))*.85);      // coronilla
    float re=smoothstep(.055,.075,x)*step(.985,p.y); k=mix(k,par*1.4,re); c=mix(c,k,cara); }
  c*=1.+.35*n+.30*n2; c=mix(c,vec3(.085,.060,.032),barro*smoothstep(.42,.05,p.y+.12*n)*.7); return max(c,vec3(.003)); }`;
const PIEL = `
void surf(inout Surface s){ vec3 p=vOP; float cr=smoothstep(.4,.6,vCol.r),pe=smoothstep(.35,.65,vCol.g),f=length(fwidth(p)); vec3 c=pelaje(p,vInst.x,vInst.y),n=s.normal; float w=1.-smoothstep(.0008,.004,f);
  vec3 h=p*vec3(330.,330.,120.); float hebra=noise(h)*.6+noise(h*2.1)*.4; c*=1.+w*.55*(hebra-.5); s.rough=.74; s.sheen=.16; s.sss=.10; s.ao=vCol.a; float ho=vCol.b; c*=mix(1.,uHondo,ho);
  if(cr>0.){ float a=sin(p.y*560.+5.*noise(p*60.))*.5+.5; c=mix(c,vec3(.016,.013,.011)*(1.+1.4*a*w),cr); s.rough=mix(s.rough,.40,cr); s.sheen*=1.-cr; s.clear=.15*cr; }
  if(pe>0.){ c=mix(c,vec3(.014,.011,.010),pe); s.rough=mix(s.rough,.36,pe); s.sheen*=1.-pe; s.clear=max(s.clear,.25*pe*step(.5,p.y)); }
  vec3 d=vec3(abs(p.x),p.yz)-uOjo; float r=length(d); c*=mix(.22,1.,smoothstep(.0105,.0165,r)*step(.5,p.y)+step(p.y,.5)); if(r<.0135&&p.y>.5){ float o=1.-smoothstep(.0112,.0124,r); vec3 q=enCara(p); float pu=1.-smoothstep(.0030,.0036,abs(q.z-uOj2.y)); pu*=1.-smoothstep(.0060,.0070,abs(q.y-uOj2.x)); c=mix(c,mix(vec3(.115,.050,.012),vec3(.002),pu),o); s.rough=mix(s.rough,.04,o); s.clear=max(s.clear,o); s.sheen*=1.-o; s.ao=mix(s.ao,1.,o); }
  s.albedo=c; s.normal=n; }`;
// Pelo: CAPAS copias de la piel, cada una un poco más fuera y más peinada; en cada una solo quedan las hebras que llegan
const PELO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=aUV.x,l=aCol.b*.034; vec3 g=vec3(0.,-.55,-.85); g-=N*dot(g,N); P+=(N*k+g*k*k*.85)*l; N=normalize(N+g*k*.35); }`;
const PELO_S = `void surf(inout Surface s){ vec3 p=vOP; float k=vUV.x; if(vCol.b*.034<.0025) discard; vec3 q=p*(p.y>.86?520.:360.); q+=1.2*noise(p*90.); vec3 i=floor(q),f=fract(q); float m=9.,id=0.; for(int a=0;a<8;a++){ vec3 o=vec3(a&1,(a>>1)&1,a>>2)-step(f,vec3(.5)); vec3 r=hash33(i+o); float d=length(o+.2+.6*r-f); if(d<m){ m=d; id=r.x; } }
  float alto=.35+.65*id; s.alpha=(k<alto&&m<mix(.78,.16,k/alto))?1.:0.; if(s.alpha<.5) return; vec3 c=pelaje(p,vInst.x,vInst.y); c*=mix(.42,1.28,k)*(.78+.44*id); s.albedo=c; s.rough=.62; s.sheen=.22; s.sss=.35*k; s.ao=vCol.a*mix(.55,1.,k); }`;

export async function buildSarrios(E, { cerca = 12, total = 150 } = {}) {
  const P = await E.pack(PACK), X = P.extras, root = E.group(), d = X.ojo.map((v, i) => v - X.cabeza[i]), pr = (e) => d[0] * 0 + d[1] * e[1] + d[2] * e[2], U = { uCab: X.cabeza, uEje: X.eje, uArr: X.arr }, UO = { uOjo: X.ojo, uOj2: [pr(X.eje), pr(X.arr)] };
  const piel = (n, hondo) => E.mat({ name: n, glsl: PELAJE, uniforms: { ...U, ...UO, uHondo: hondo }, surf: PIEL });
  // las capas van en una sola malla: el número de capa viaja en uv.x
  const G = P.data.cerca, n = G.position.length / 3, m = G.index.length, rep = (a, T) => { const o = new T(a.length * CAPAS); for (let k = 0; k < CAPAS; k++) o.set(a, k * a.length); return o; }, uv = new Float32Array(n * CAPAS * 2), ix = new Uint32Array(m * CAPAS); for (let k = 0; k < CAPAS; k++) { for (let i = 0; i < n; i++) uv[(k * n + i) * 2] = (k + 1) / CAPAS; for (let i = 0; i < m; i++) ix[k * m + i] = G.index[i] + k * n; }
  const nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) nor[i * 3 + j] = G.normal[i * 4 + j] / 32767;
  const capas = E.geo({ position: rep(G.position, Float32Array), normal: rep(nor, Float32Array), uv, color: rep(G.color, Uint8Array), joints: rep(G.joints, Uint8Array), weights: rep(G.weights, Uint8Array), index: ix });
  const pelo = E.mat({ name: 'pelo de sarrio', alphaTest: .5, cast: false, glsl: PELAJE, uniforms: U, vert: PELO_V, surf: PELO_S });
  const A = E.crew(P, { count: cerca, meshes: [{ geo: 'cerca', mat: piel('sarrio', .55) }, { geo: capas, mat: pelo, cast: false }] }), B = E.crew(P, { count: total, meshes: [{ geo: 'lejos', mat: piel('sarrio lejos', .92) }] }); root.add(A, B);
  const L = Array.from({ length: total }, (_, i) => ({ i, pos: [0, 0, 0], yaw: 0, clip: 'mira', t: 0, clip2: null, t2: 0, blend: 0, scale: 1, matrix: null, visible: false, data: [0, 0, 0, 0], d: 0 })), O = L.slice();
  let na = 0, nb = 0;
  return {
    root, P, L, X, dur: Object.fromEntries(Object.entries(P.clips).map(([k, c]) => [k, c.dur])),
    vacia() { for (const s of L) s.visible = false; },
    pon(i, s) { const q = L[i]; q.visible = true; q.clip2 = null; q.blend = 0; q.matrix = null; q.scale = 1; q.cerca = false; q.pos = s.pos; Object.assign(q, s); return q; },
    hueso(i, n, o = m4()) { const q = L[i]; B.set(i, q); return B.joint(i, n, o); },
    // los más cercanos a la cámara (hasta «radio» m) van con pelo; se compactan para no dibujar huecos
    manda(cam, radio = 11) {
      for (const s of L) { const x = s.pos[0] - cam.pos[0], y = s.pos[1] + .5 - cam.pos[1], z = s.pos[2] - cam.pos[2]; s.d = s.visible && s.cerca ? 0 : s.visible ? x * x + y * y + z * z : 1e9; } O.sort((a, b) => a.d - b.d);
      let a = 0, b = 0; for (const s of O) { if (s.d >= 1e9) break; if (a < cerca && s.d < radio * radio) A.set(a++, s); else B.set(b++, s); }
      for (let i = a; i < na; i++) A.set(i, { visible: false }); for (let i = b; i < nb; i++) B.set(i, { visible: false }); na = a; nb = b; for (const o of A.objs) o.count = Math.max(1, a); for (const o of B.objs) o.count = Math.max(1, b); A.visible = a > 0; B.visible = b > 0; A.flush(); B.flush();
    },
  };
}
