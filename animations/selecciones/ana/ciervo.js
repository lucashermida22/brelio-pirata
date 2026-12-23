// Los ciervos del foso de la Ciudadela: uno para primer plano y la manada. Malla, esqueleto y movimientos: tools/ciervo.py.
// La luz es la de jaca.js (aire, pinta, luz), así que los materiales se hacen con su mat(). El pelo son capas de la propia piel, y solo lo llevan los que están cerca de la cámara.
import { m4, clamp, lerp } from '../engine/math.js';
export const PACK = new URL('../assets/ciervo.pack', import.meta.url).href;

// Color sobre la postura de reposo (vOP). vCol = cuerna, pezuña/morro, largo del pelo, oclusión
export const PELAJE = `
uniform vec3 uCab,uEje,uArr,uOjo; uniform float uMacho;
vec3 enCara(vec3 p){ vec3 q=p-uCab; return vec3(abs(p.x),dot(q,uEje),dot(q,uArr)); }
float tira(float v,float a,float b,float s){ return smoothstep(a-s,a+s,v)*(1.-smoothstep(b-s,b+s,v)); }
vec3 pelaje(vec3 p,float tono,float ao){ float n=noise(p*9.)-.5,n2=noise(p*vec3(44.,44.,20.))-.5; vec3 q=p+.03*n; float x=abs(p.x);
  vec3 par=vec3(.165,.100,.056),gri=vec3(.150,.112,.076),osc=vec3(.050,.032,.021),cre=vec3(.46,.35,.22),bla=vec3(.36,.30,.22);
  float lomo=smoothstep(.86,1.08,q.y); vec3 c=mix(gri,par,smoothstep(.72,.95,q.y)); c=mix(c,par*.62,lomo*(1.-smoothstep(.03,.12,x))*.75); c*=1.+.22*tono;
  c=mix(c,vec3(.10,.072,.050),smoothstep(.80,.66,q.y)*tira(q.z,-.30,.36,.05)*(1.-smoothstep(.10,.16,x))*.8);
  float pata=1.-smoothstep(.52,.72,q.y); c=mix(c,mix(vec3(.120,.082,.052),vec3(.175,.130,.088),smoothstep(.11,.09,x)),pata);
  float cu=smoothstep(.40,.54,q.z)*smoothstep(.74,.86,q.y); c=mix(c,mix(par*.95,osc*1.25,uMacho*(.55+.45*smoothstep(1.32,.95,q.y))),cu*.85);
  float cul=smoothstep(-.600,-.655,q.z)*tira(q.y,.74,1.03,.03)*(1.-smoothstep(.085,.125,x)); float bor=smoothstep(-.52,-.60,q.z)*tira(q.y,.70,1.06,.04)*(1.-smoothstep(.12,.17,x)); c=mix(c,osc,bor*.65*(1.-cul)); c=mix(c,cre,cul); c=mix(c,par*1.2,smoothstep(-.675,-.70,q.z)*step(x,.04)*step(.86,q.y));
  vec3 f=enCara(p+.006*n); float cara=smoothstep(-.06,.0,f.y)*smoothstep(1.20,1.36,p.y+.05*n)*smoothstep(.72,.77,p.z);
  if(cara>0.){ vec3 k=mix(vec3(.175,.118,.072),vec3(.20,.155,.112),smoothstep(.05,.22,f.y)); k=mix(k,vec3(.115,.070,.040),smoothstep(.030,.055,f.z)*(1.-smoothstep(.20,.27,f.y))*.75);
    float oj=length(vec3(x,p.yz)-uOjo); k=mix(k,vec3(.26,.19,.125),tira(oj,.030,.044,.008)*.35); k=mix(k,vec3(.25,.19,.13),smoothstep(-.015,-.060,f.z)*.7);
    k=mix(k,osc*.9,tira(f.y,.262,.300,.012)*smoothstep(-.040,-.018,f.z)*.7); k=mix(k,bla,smoothstep(.255,.300,f.y)*smoothstep(-.022,-.040,f.z)*.95); k=mix(k,bla*.7,tira(f.y,.288,.306,.006)*smoothstep(.004,.018,x)*.5);
    float la=length((f-vec3(.0555,.143,.000))*vec3(1.,1.,2.6)); k=mix(k,osc*.35,1.-smoothstep(.010,.020,la)); c=mix(c,k,cara); }
  float ore=smoothstep(.062,.085,x)*smoothstep(1.485,1.51,p.y)*step(p.z,.86); c=mix(c,mix(vec3(.135,.090,.056),cre*1.1,smoothstep(.80,.52,ao)),ore);
  c*=1.+.30*n+.34*n2; return max(c,vec3(.003)); }
`;
// luz del pelo: la de la escena y, a contraluz, el borde encendido
const LUCES = `vec3 pelada(vec3 a,vec3 n,vec3 p,float ao,float k){ vec3 v=normalize(uCam-p); vec2 l=luz(p,vec3(0.,1.,0.)); float w=.35,nl=max((dot(n,uSolD)+w)/(1.+w),0.); vec3 c=a*(uSolC*nl*l.x*mix(.55,1.,ao)+ambiente(n)*l.y*ao+vec3(.10,.15,.05)*(1.-n.y)*l.y*ao);
  float r=1.-abs(dot(n,v)),con=pow(max(dot(-v,uSolD),0.),2.); return c+(a+.03)*uSolC*l.x*(r*r*con*(.5+1.5*k)+pow(r,4.)*.25*max(dot(n,uSolD)+.3,0.)); }
vec3 brillo(vec3 n,vec3 p,float g){ vec3 v=normalize(p-uCam),r=reflect(v,n); float f=.04+.96*pow(1.-max(dot(-v,n),0.),5.); return cieloEn(vec3(r.x,abs(r.y),r.z),g)*f*.8+uSolC*pow(max(dot(r,uSolD),0.),mix(900.,60.,g/5.))*mix(9.,.5,g/5.)*luz(p,vec3(0.,1.,0.)).x; }`;
const PIEL = `${LUCES}
void surf(inout Surface s){ vec3 p=vOP,n=normalize(vN); float cr=smoothstep(.4,.6,vCol.r),pe=smoothstep(.35,.65,vCol.g),w=1.-smoothstep(.0008,.004,length(fwidth(p))),ao=vCol.a; vec3 c=pelaje(p,vInst.x,ao); float he=noise(p*vec3(300.,300.,110.))*.6+noise(p*vec3(640.,640.,230.))*.4; c*=1.+w*.5*(he-.5); c*=mix(1.,uHondo,vCol.b); vec3 e=vec3(0.);
  if(cr>0.){ float a=noise(p*vec3(70.,26.,70.)),b=noise(p*190.); vec3 h=mix(vec3(.105,.066,.038),vec3(.25,.175,.105),a*.7+b*.3); h=mix(h,vec3(.46,.38,.27),smoothstep(.55,.9,noise(p*13.))*.35); h=mix(h,vec3(.50,.43,.32),(1.-ao)*1.6); h*=.66+.6*b*w; c=mix(c,h,cr); ao=mix(ao,1.,cr); }
  if(pe>0.){ float g=noise(p*420.); c=mix(c,vec3(.016,.013,.012)*(1.+.8*g*w),pe); if(p.y>.5) e+=brillo(normalize(n+(g-.5)*.35*w),vWP,3.5)*pe*.7; }
  float o=0.; vec3 d=vec3(abs(p.x),p.yz)-uOjo; float r=length(d); if(p.y>1.2){ c*=mix(.10,1.,smoothstep(.0172,.0215,r)); o=1.-smoothstep(.0170,.0178,r); }
  if(o>0.){ vec3 q=enCara(p)-enCara(uOjo); float pa=abs(q.z+.0012)/(.0108*max(1.-pow(abs(q.y)/.0195,2.),.02)); o*=1.-smoothstep(.94,1.04,pa); c=mix(c,vec3(.016,.011,.009),(1.-smoothstep(1.0,1.75,pa))*(1.-o)); c*=mix(1.,.45,step(0.,q.z)*(1.-smoothstep(.6,1.,pa))); float pu=(1.-smoothstep(.0036,.0046,abs(q.z)))*(1.-smoothstep(.0082,.0095,abs(q.y))); float iris=1.-smoothstep(.0112,.0128,length(q.yz)); vec3 k=mix(vec3(.010,.006,.005),mix(vec3(.026,.012,.006),vec3(.0012),pu),iris); c=mix(c,k,o); ao=mix(ao,1.,o); e+=(brillo(n,vWP,.5)*.45+vec3(1.,.93,.82)*((1.-smoothstep(.0016,.0030,length((q.yz-vec2(.0035,.0048))*vec2(.8,1.))))*1.5+(1.-smoothstep(.004,.010,length((q.yz-vec2(.001,.0065))*vec2(.6,1.6))))*.10))*o; }
  vec3 col=mix(pelada(c,n,vWP,ao,0.),pinta(c,n,vWP)*ao,max(o,max(cr,pe))); s.emissive=aire(col+e,vWP); s.albedo=vec3(0.); }`;
const LARGO = '.050';
const PELO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=aUV.x,l=aCol.b*${LARGO}; vec3 g=P.y>1.36&&P.z>.78?-uEje:vec3(0.,-.75,-.66); g-=N*dot(g,N); P+=(N*k*.72+g*k*k*.95)*l; N=normalize(N+g*k*.35); }`;
const PELO_S = `${LUCES}
void surf(inout Surface s){ vec3 p=vOP; float k=vUV.x,l=vCol.b*${LARGO}; if(l<.0014||vCol.r>.5) discard; vec3 q=p*(p.y>1.36&&p.z>.74?vec3(430.):vec3(250.,250.,210.)); q+=1.3*noise(p*62.); vec3 i=floor(q),f=fract(q); float m=9.,id=0.; for(int a=0;a<8;a++){ vec3 o=vec3(a&1,(a>>1)&1,a>>2)-step(f,vec3(.5)); vec3 r=hash33(i+o); float d=length(o+.2+.6*r-f); if(d<m){ m=d; id=r.x; } }
  float alto=.35+.65*id; if(k>alto||m>mix(.80,.17,k/alto)) discard; vec3 c=pelaje(p,vInst.x,vCol.a)*(p.y>1.3&&p.z>.8?mix(.62,1.10,k)*(.88+.24*id):mix(.45,1.30,k)*(.74+.52*id)); s.emissive=aire(pelada(c,normalize(vN),vWP,vCol.a*mix(.5,1.,k),k),vWP); s.albedo=vec3(0.); }`;
const SOMBRA = `void surf(inout Surface s){ vec2 l=luz(vWP,vec3(0.,1.,0.)); if(l.x<.35||vCol.r>1.5) discard; vec3 a=cesped(vec3(.15),vWP.xz,1.,length(vWP-uCam)); s.emissive=aire(a*(ambiente(vec3(0.,1.,0.))*l.y*.9+uSolC*uSolD.y*.08),vWP); s.albedo=vec3(0.); }`;

// por dónde corren: hacia el oeste, por delante de la cámara, y a la vuelta del baluarte
const VIA = [[-70, -187.6], [-100, -193.7], [-167, -207.3], [-186, -209.5], [-195, -205], [-199.5, -192], [-201, -150], [-216, -112], [-226, -60]];
const TR = []; { let s = 0; for (let i = 0; i < VIA.length - 1; i++) { const l = Math.hypot(VIA[i + 1][0] - VIA[i][0], VIA[i + 1][1] - VIA[i][1]); TR.push([s, l]); s += l; } }
export const via = (s, o) => { let i = 0; while (i < TR.length - 1 && s > TR[i][0] + TR[i][1]) i++; const [a, b] = [VIA[i], VIA[i + 1]], t = (s - TR[i][0]) / TR[i][1], dir = (k) => { const p = VIA[clamp(k, 0, VIA.length - 2)], q = VIA[clamp(k, 0, VIA.length - 2) + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, d0 = dir(i), e = t < .5 ? dir(i - 1) : dir(i + 1), w = Math.abs(t - .5) * clamp(6 / TR[i][1] * 4, 0, 1) * (Math.min(t, 1 - t) * TR[i][1] < 6 ? 1 - Math.min(t, 1 - t) * TR[i][1] / 6 : 0), dx = lerp(d0[0], e[0], w), dz = lerp(d0[1], e[1], w), l = Math.hypot(dx, dz); return [a[0] + (b[0] - a[0]) * t - dz / l * o, a[1] + (b[1] - a[1]) * t + dx / l * o, Math.atan2(dx, dz)]; };
const cae = (x, z) => { let m = 1e9, r = null; VIA.slice(0, -1).forEach((a, i) => { const b = VIA[i + 1], l = TR[i][1], dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, t = clamp((x - a[0]) * dx + (z - a[1]) * dz, 0, l), o = -(x - a[0]) * dz + (z - a[1]) * dx, d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < m) { m = d; r = [TR[i][0] + t, o]; } }); return r; };

/** lista: [{ x, z, yaw, modo: 'pace'|'mira'|'anda', macho, escala, fase, tono }]; el primero es el del primer plano. */
export async function ponCiervos(E, { root, mat, piso, D, lista, hi }) {
  const P = await E.pack(PACK), X = P.extras, U = { uCab: X.cabeza, uEje: X.eje, uArr: X.arr, uOjo: X.ojo }, CAPAS = hi ? 14 : 8;
  const piel = (n, m, h) => mat({ name: n, glsl: PELAJE, uniforms: { ...U, uMacho: m, uHondo: h }, surf: PIEL }), pelo = (m) => mat({ name: 'ciervo-pelo' + m, glsl: PELAJE, uniforms: { ...U, uMacho: m }, vert: PELO_V, surf: PELO_S });
  const capas = (g) => { const G = P.data[g], n = G.position.length / 3, m = G.index.length, rep = (a, T) => { const o = new T(a.length * CAPAS); for (let k = 0; k < CAPAS; k++) o.set(a, k * a.length); return o; }, uv = new Float32Array(n * CAPAS * 2), nor = new Float32Array(n * 3), ix = []; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) nor[i * 3 + j] = G.normal[i * 4 + j] / 32767; const T = []; for (let i = 0; i < m; i += 3) if (G.color[G.index[i] * 4] < 128 && G.color[G.index[i] * 4 + 2] + G.color[G.index[i + 1] * 4 + 2] + G.color[G.index[i + 2] * 4 + 2] > 24) T.push(G.index[i], G.index[i + 1], G.index[i + 2]); for (let k = 0; k < CAPAS; k++) { for (let i = 0; i < n; i++) uv[(k * n + i) * 2] = (k + 1) / CAPAS; for (const i of T) ix.push(i + k * n); }
    return E.geo({ position: rep(G.position, Float32Array), normal: rep(nor, Float32Array), uv, color: rep(G.color, Uint8Array), joints: rep(G.joints, Uint8Array), weights: rep(G.weights, Uint8Array), index: new Uint32Array(ix) }); };
  const n = lista.length, GR = [['macho', 'machol', 1, 2], ['hembra', 'hembral', 0, 5]].map(([g, l, m, c]) => ({ m, cupo: c, cerca: E.crew(P, { count: c, meshes: [{ geo: g, mat: piel('ciervo' + m, m, .5) }, { geo: capas(g), mat: pelo(m), cast: false }] }), lejos: E.crew(P, { count: n, meshes: [{ geo: l, mat: piel('ciervo-lejos' + m, m, .85) }] }), sombra: E.crew(P, { count: n, meshes: [{ geo: l, mat: mat({ name: 'ciervo-sombra', side: 'double', surf: SOMBRA }) }] }) }));
  // la sombra cercana usa la malla buena, para que la cuerna se lea en la hierba
  for (const g of GR) root.add(g.sombra, g.lejos, g.cerca);
  const est = lista.map((a) => { const [s, o] = cae(a.x, a.z); return { ...a, s, o, y: piso(a.x, a.z), pos: [a.x, 0, a.z], ang: a.yaw, d: 0 }; }), heroe = { cabeza: null, t: null }; let susto = null;
  const S = m4(), mundo = (e) => { const c = Math.cos(e.ang) * e.escala, s = Math.sin(e.ang) * e.escala, y0 = e.pos[1] + .025, kx = D[0] / D[1], kz = D[2] / D[1]; S.set([c, 0, -s, 0, -kx * e.escala, .002, -kz * e.escala, 0, s, 0, c, 0, e.pos[0], y0, e.pos[2], 1]); return S.slice(); };
  const pon = (t) => {
    const C = E.cam.pos;
    est.forEach((e, i) => {
      let q = { clip: e.modo, t: t + e.fase * 3, clip2: null, blend: 0 }; let x = e.x, z = e.z, ang = e.yaw; const v = X.vPaso * e.escala;
      if (e.modo === 'anda') { x += Math.sin(ang) * v * t; z += Math.cos(ang) * v * t; q.t = t + e.fase; }
      if (i === 0 && heroe.cabeza !== null) { const k = clamp(heroe.cabeza), u = heroe.t ?? t; q = { clip: 'alza', t: k, clip2: k < .5 ? 'pace' : 'mira', t2: k < .5 ? u : u * .8, blend: k < .5 ? clamp(1 - k / .10) : clamp((k - .90) / .10) }; }
      if (susto !== null) { const r = i === 0 ? .05 : .10 + e.fase * .35, u = susto - r; if (u > 0) { const gi = clamp(u / .38), vg = X.vGalope * e.escala * (.92 + .16 * e.fase), s0 = cae(x, z), a = clamp(u / .75), ds = vg * (a < 1 ? .75 * a * a * a * .5 + .0 : .375 + (u - .75)), o = i === 0 ? lerp(s0[1], 2.1, clamp(ds / 3)) : s0[1], [px, pz, pa] = via(s0[0] + ds, o), da = Math.atan2(Math.sin(pa - ang), Math.cos(pa - ang)); x = px; z = pz; ang += da * gi * gi * (3 - 2 * gi); q = { clip: q.clip, t: q.t, clip2: 'galopa', t2: u * (.92 + .16 * e.fase) + e.fase * .5, blend: clamp(u / .22) }; if (i === 0 && heroe.cabeza !== null) q.clip = 'mira'; } else if (susto > -.1 && i) { q = { clip: q.clip, t: q.t, clip2: 'mira', t2: t, blend: clamp((susto + .1) / .25) }; } }
      e.pos[0] = x; e.pos[2] = z; e.pos[1] = piso(x, z); e.ang = ang; e.q = q; const X_ = x - C[0], Y = e.pos[1] + .9 - C[1], Z = z - C[2]; e.d = X_ * X_ + Y * Y + Z * Z; });
    for (const g of GR) { const L = est.filter((e) => !!e.macho === !!g.m).sort((a, b) => a.d - b.d); let a = 0, b = 0; for (const e of L) { const s = { ...e.q, pos: e.pos, yaw: e.ang, scale: e.escala, matrix: null, visible: true, data: [e.tono, 0, 0, 0] }; if (a < g.cupo && e.d < 22 * 22) g.cerca.set(a++, s); else g.lejos.set(b++, s); }
      L.forEach((e, i) => g.sombra.set(i, { ...e.q, matrix: mundo(e), visible: true })); for (const [c, k] of [[g.cerca, a], [g.lejos, b], [g.sombra, L.length]]) { c.visible = k > 0; for (const o of c.objs) o.count = Math.max(1, k); for (let i = k; i < c.count; i++) if (c.state[i].visible) c.set(i, { visible: false }); c.flush(); for (const o of c.objs) if (o.bounds) o.bounds = [o.bounds[0], o.bounds[1], o.bounds[2], o.bounds[3] + 6]; } }
  };
  pon(0);
  return { pon, est, ciervo: { est: est[0], set(o) { if ('cabeza' in o) heroe.cabeza = o.cabeza; if ('t' in o) heroe.t = o.t; if ('yaw' in o) est[0].yaw = o.yaw ?? lista[0].yaw; if ('escala' in o) est[0].escala = o.escala ?? lista[0].escala; } }, huye(s) { susto = s > 0 ? s : null; } };
}
