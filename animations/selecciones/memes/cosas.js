// Atrezo de los memes: la montaña que sale del césped, los terrones, las letras ゴ, la onda del suelo y la moto.
import { m4, trs, mulM, rng, clamp, smooth } from '../engine/math.js';
import { grid, card, merge, transform, sphere, box } from '../engine/shapes.js';
const URL_MOTO = new URL('../assets/memes-moto.pack', import.meta.url).href, TAU = Math.PI * 2;
export const at = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
// posición, guiñada, cabeceo (+ = morro arriba) y alabeo alrededor de un punto propio
const _a = m4(), _b = m4();
export function coloca(o, pos, yaw = 0, cab = 0, ala = 0, piv = [0, 0, 0], s = 1) { trs(_a, [pos[0], pos[1], pos[2]], [0, yaw, 0], s); mulM(o, _a, trs(_b, piv, [-cab, 0, 0], 1)); mulM(o, o, trs(_b, [0, 0, 0], [0, 0, ala], 1)); return mulM(o, o, trs(_b, [-piv[0], -piv[1], -piv[2]], [0, 0, 0], 1)); }
export const desplaza = (m, v) => { const o = m4(); return mulM(o, m, trs(m4(), v, [0, 0, 0], 1)); };

// ruido de valores en 2D para la geometría
const hz = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hz(i, j) * (1 - u) + hz(i + 1, j) * u) * (1 - v) + (hz(i, j + 1) * (1 - u) + hz(i + 1, j + 1) * u) * v; };
const cresta = (x, y) => { let s = 0, a = .55; for (let k = 0; k < 5; k++) { s += a * (1 - Math.abs(vn(x, y) * 2 - 1)); const t = x * 1.7 + y * 1.1; y = y * 1.7 - x * 1.1 + 5; x = t; a *= .5; } return s; };

export const RELLANO = 3.05, REPISA = [0, 2.62, 2.55];      // meseta de la que sale el tiburón y repisa de Mati
const ROCA = `void surf(inout Surface s){ vec3 p=vOP; vec3 n0=normalize(vN); float dist=length(uCam-vWP); float a=fbm(p.xz*1.1+p.y*.4),b=noise(p*5.3),c=noise(p*19.),est=noise(vec3(p.x*.5,p.y*5.+a*2.,p.z*.5));
  float h=a*.9+b*.35+c*.12+est*.35+.5*abs(noise(p*2.3)-.5)+.3*abs(noise(p*6.1+3.)-.5); vec3 dx=dFdx(vWP),dy=dFdy(vWP),r1=cross(dy,n0),r2=cross(n0,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); vec3 n=normalize(abs(det)*n0-g*.16*clamp(1.4-dist*.03,.25,1.));
  vec3 col=mix(vec3(.12,.11,.105),vec3(.34,.31,.285),a*.7+est*.5); col=mix(col,vec3(.30,.17,.08),smoothstep(.62,.75,noise(p*.9+7.))*.5); col*=.34+.62*b; s.rough=.88;
  float nieve=smoothstep(.52,.74,mix(n0.y,n.y,.35)+(a-.5)*.5)*smoothstep(uNieve,uNieve+1.3,p.y+a*1.6); vec3 cs=vec3(.80,.86,.95); col=mix(col,cs,nieve); s.rough=mix(s.rough,.55,nieve); s.sss=nieve*.35; s.sheen=nieve*.3;
  float ces=smoothstep(.58,.74,n0.y+(b-.5)*.2)*smoothstep(1.5,.5,p.y+a*.9); col=mix(col,vec3(.05,.125,.026)*(.6+.8*c),ces); float tier=smoothstep(1.7,.7,p.y+a)*(1.-ces); col=mix(col,vec3(.060,.034,.018)*(.6+.8*b),tier*.8);
  s.normal=normalize(mix(n,n0,nieve*.6)); s.albedo=col*mix(.35,1.,vCol.g); s.ao=vCol.g; }`;
export function createMontana(E) {
  const c = [0, -2], cap = (x, z) => { const r = Math.hypot(x - c[0], z - c[1]); return r; };
  const h = (x, z) => { const r0 = cap(x, z), a = Math.atan2(x, z), r = r0 * (1 + .16 * (vn(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9) - .5) * 2), k = clamp((r - 2.1) / 6.6), cr = cresta(x * .33 + 3, z * .33 + 1); let y = RELLANO * Math.pow(1 - k, 1.25) * (.72 + .5 * cr) + .22 * (cresta(x * 1.1, z * 1.1) - .6) + .95 * (cresta(x * .62 + 5, z * .62) - .72) * smooth(0, .3, k) * smooth(1, .7, k);
    if (r0 < 2.5) y = RELLANO + (cresta(x * .9, z * .9) - .7) * .5 + .9 * smooth(1.5, 2.2, r0) * (hz(Math.floor(a * 3.1), 3) * .7) * smooth(2.5, 2.1, r0);
    const d = Math.hypot(x - REPISA[0], (z - REPISA[2]) * 1.1); y = y + (REPISA[1] - y) * (1 - smooth(.45, 1.15, d)); return y - smooth(8.2, 9.4, r0) * 1.4; };
  const malla = (n, m, R, f, cx = c[0], cz = c[1], p = 1) => { const g = grid(n, m, (u, v) => { const a = u * TAU, r = Math.pow(v, p) * R, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; return [x, f(x, z), z]; }, { closeU: true, flip: true }), N = g.position.length / 3, C = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const x = g.position[i * 3], y = g.position[i * 3 + 1], z = g.position[i * 3 + 2]; let o = 0; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; o += clamp((f(x + Math.sin(a) * .5, z + Math.cos(a) * .5) - y) / .5, 0, 1.6); } C.set([0, 255 * clamp(1 - o / 8 * .8, .15, 1), 0, 255], i * 4); } g.color = C; return g; };
  const HC = 4.6, hc = (x, z) => { const r = cap(x, z), k = clamp(r / 2.75); return RELLANO - .5 + HC * Math.pow(1 - k, .9) * (.62 + .55 * cresta(x * .55 + 8, z * .55 + 2)); };
  const mat = (n) => E.mat({ name: 'montaña', side: 'double', uniforms: { uNieve: n }, surf: ROCA }), root = E.group(), base = E.obj({ geo: E.geo(malla(200, 90, 9.6, h)), mat: mat(2.75), bounds: [0, 1.5, -2, 10.5] }), cumbre = E.obj({ geo: E.geo(malla(120, 48, 2.75, hc)), mat: mat(3.4), bounds: [0, 5, -2, 4.5] }); root.add(base, cumbre);
  return { root, base, cumbre, alto: h };
}

// Terrones y pedruscos que saltan. Todo sale del reloj uT (segundos desde el golpe; negativo = nada)
export function createTrozos(E, { n = 140, origen = [0, 0, 0], radio = 5, vel = [5, 12], abre = 4, tam = [.06, .3], suelo = -.2, color = [.07, .042, .022], cesped = .4, seed = 3, dura = .5 } = {}) {
  const R = rng(seed), g = sphere(1, 7, 5), p = g.position; for (let i = 0; i < p.length; i += 3) { const k = .72 + .5 * hz(Math.round(p[i] * 9) + 3, Math.round(p[i + 1] * 9) + Math.round(p[i + 2] * 9) * 3); p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; }
  const I = new Float32Array(n * 16), D = new Float32Array(n * 4); for (let i = 0; i < n; i++) { I.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], i * 16); D.set([R(), R(), R(), R()], i * 4); }
  const mat = E.mat({ name: 'terrones', uniforms: { uT: -1, uO: origen, uP: [radio, vel[0], vel[1], abre], uQ: [tam[0], tam[1], suelo, dura], uC: [...color, cesped] }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float t=uT-(uTimeC-uTime)-iData.w*uQ.w; vec4 k=iData; if(t<0.||uT<0.){ P=vec3(0.,-900.,0.); return; } float a=k.x*6.2831853,r=sqrt(k.y)*uP.x; vec3 d=vec3(sin(a),0.,cos(a)); float vy=mix(uP.y,uP.z,k.z*k.z); vec3 c=uO+d*r; float ts=(vy+sqrt(vy*vy+2.*9.8*max(c.y-uQ.z,0.)))/9.8,q=min(t,ts); c+=d*uP.w*(.4+k.w)*q; c.y+=vy*q-4.9*q*q; float z=mix(uQ.x,uQ.y,fract(k.z*7.3)*fract(k.z*7.3)); float w=q*(4.+9.*fract(k.y*9.1)); vec3 e=normalize(vec3(k.xzw)-.5); float cs=cos(w),sn=sin(w);
    P=P*cs+cross(e,P)*sn+e*dot(e,P)*(1.-cs); N=N*cs+cross(e,N)*sn+e*dot(e,N)*(1.-cs); P=P*z*vec3(1.)*smoothstep(ts+5.,ts+3.,t)+c; }`,
    surf: `void surf(inout Surface s){ float k=fract(vInst.x*13.7); vec3 a=uC.rgb*(.5+1.1*noise(vOP*4.+vInst.y*30.)); if(k<uC.w&&vOP.y>.12) a=vec3(.05,.13,.026)*(.5+noise(vOP*17.)); s.albedo=a; s.rough=.95; s.normal=normalize(s.normal+.5*(vec3(noise(vOP*7.),noise(vOP*7.+4.),noise(vOP*7.+9.))-.5)); }` });
  const root = E.obj({ geo: E.geo(g), mat, instances: I, inst: D, cull: false }); return { root, set(t) { root.visible = t >= 0 && t < 9; mat.u.uT = t; } };
}

// ゴゴゴ… letras dibujadas a mano, siempre de cara a la cámara y temblando. lista: [{ pos, h, giro, t }]
function letraGo(S = 512) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(5), k = S / 100; g.translate(S / 2, S / 2); g.transform(1, 0, -.22, 1, 0, 0); g.translate(-S / 2, -S / 2);
  const roto = (P) => { g.beginPath(); P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)); for (let j = 0; j < n; j++) { const f = j / n, e = j ? 1.5 : 0; const x = (p[0] + (q[0] - p[0]) * f + (R() - .5) * e * 2) * k, y = (p[1] + (q[1] - p[1]) * f + (R() - .5) * e * 2) * k; i || j ? g.lineTo(x, y) : g.moveTo(x, y); } }); g.closePath(); };
  const T = [[[18, 26], [70, 20], [72, 84], [16, 90], [18, 74], [56, 70], [55, 38], [20, 42]], [[70, 8], [77, 6], [84, 22], [77, 25]], [[82, 4], [89, 2], [96, 18], [89, 21]]];
  g.lineJoin = 'miter'; for (const [w, s] of [[9, '#fff'], [0, '#07060a']]) { const RR = T.map((P) => P); g.lineWidth = w * k * .55; g.strokeStyle = g.fillStyle = s; for (const P of RR) { roto(P); if (w) g.stroke(); g.fill(); } } return c;
}
export function createLetras(E, lista) {
  const tx = E.tex(letraGo(), { srgb: true, wrap: 'clamp' }), n = lista.length, I = new Float32Array(n * 16), D = new Float32Array(n * 4); lista.forEach((l, i) => { I.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...l.pos, 1], i * 16); D.set([l.h, l.giro || 0, l.t || 0, i], i * 4); });
  const mat = E.mat({ name: 'ゴ', blend: 'alpha', unlit: true, side: 'double', cast: false, uniforms: { uL: tx, uT: -1, uFin: 99, uBri: 1.25 }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=(uModel*iMat*vec4(0.,0.,0.,1.)).xyz,f=normalize(uCam-c),e=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,e); float t=uT-iData.z,k=t<0.?0.:1.+.9*exp(-t*9.)*cos(t*16.); k*=smoothstep(uFin+.3,uFin,uT); float j=floor(uTime*13.)+iData.w*7.; float a=iData.y+(fract(sin(j*12.98)*437.5)-.5)*.10; vec2 q=P.xy*iData.x*k*(1.+.05*fract(sin(j*7.3)*91.7)); q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); P=e*q.x+u*q.y; }`,
    surf: `void surf(inout Surface s){ vec4 t=texture(uL,vUV); if(t.a<.02) discard; s.albedo=vec3(0.); s.emissive=t.rgb/max(t.a,.05)*uBri; s.alpha=t.a; }` });
  const root = E.obj({ geo: E.geo(card(1, 1)), mat, instances: I, inst: D, order: 20, cull: false }); return { root, mat, set(t, fin = 99) { root.visible = t >= 0 && t < fin + .4; mat.u.uT = t; mat.u.uFin = fin; } };
}

// Onda de choque pegada al suelo
export function createOnda(E, { color = [1.6, 1.3, .9] } = {}) {
  const mat = E.mat({ name: 'onda', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uT: -1, uR: 30, uV: 26, uCo: color }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float r=uR*(1.-exp(-max(uT,0.)*uV/uR)); float k=length(P.xz); vec2 d=k>0.?P.xz/k:vec2(0.); float w=mix(.55,1.,(k-.5)*2.); P=vec3(d.x*r*w,.05+.5*(w-.55)*2.*(1.-(w-.55)/.45)*exp(-uT*1.4),d.y*r*w); }`,
    surf: `void surf(inout Surface s){ float k=(length(vOP.xz)-.5)*2.; float a=smoothstep(0.,.92,k)*smoothstep(1.,.97,k); s.albedo=vec3(0.); s.emissive=uCo*a*a*exp(-uT*2.2)*(.7+.5*noise(vWP.xz*1.7)); s.alpha=1.; }` });
  const g = grid(96, 10, (u, v) => { const r = .5 + v * .5; return [Math.sin(u * TAU) * r, 0, Math.cos(u * TAU) * r]; }), root = E.obj({ geo: E.geo(g), mat, order: 12, cull: false }); return { root, set(t, o = {}) { root.visible = t >= 0 && t < 3; mat.u.uT = t; if (o.pos) root.pos = o.pos, root.dirty = true; if (o.r) mat.u.uR = o.r; if (o.v) mat.u.uV = o.v; } };
}

// La moto: set(matriz, giro de rueda, { faro })
export async function createMoto(E) {
  const P = await E.pack(URL_MOTO), root = E.group(), mat = E.mat({ name: 'moto', side: 'double', uniforms: { uFaro: 1, uQuem: 0 }, surf: `void surf(inout Surface s){ int z=int(vCol.r*255./16.+.5); s.ao=vCol.g; vec3 o=vOP;
    if(z==0){ vec3 c=vec3(.52,.012,.014); float f=abs(o.x)*1.2+o.y*.9-o.z*.35; if(f>.70&&f<.735) c=vec3(.85); if(f>.745&&f<.80) c=vec3(.015); float h=noise(o*400.); s.albedo=c*(.9+.15*h); s.rough=.26; s.clear=1.; s.metal=.0; }
    else if(z==1){ s.albedo=vec3(.018); s.rough=.55; if(o.z<-.96&&o.y>.55&&o.y<.70&&abs(o.x)<.08) s.albedo=vec3(.75,.74,.68); if(abs(o.x)<.16&&o.y>.33&&o.y<.68&&o.z>-.2&&o.z<.26){ s.albedo=vec3(.09)*(.6+.5*step(.5,fract(o.y*46.))); s.metal=.7; s.rough=.4; } }
    else if(z==2){ s.albedo=vec3(.62,.61,.60); s.metal=1.; s.rough=.26; if(o.z<-.5&&o.x>.12){ s.albedo=mix(vec3(.5,.45,.42),vec3(.35,.22,.42),smoothstep(-.5,-.9,o.z)); } }
    else if(z==3){ s.albedo=vec3(.02,.022,.028); s.rough=.06; s.clear=1.; } else if(z==4){ s.albedo=vec3(.6); s.rough=.1; s.emissive=vec3(16.,14.5,12.)*uFaro; } else if(z==5){ s.albedo=vec3(.3,.0,.0); s.emissive=vec3(7.,.12,.08)*uFaro; }
    else if(z==6){ s.albedo=vec3(.012); s.rough=.8; s.normal=normalize(s.normal+.2*(vec3(noise(o*160.))-.5)); } else { s.albedo=vec3(.014); s.rough=.86; }
    if(uQuem>0.){ float q=smoothstep(.35,.6,noise(o*5.)+uQuem*.5); s.albedo*=mix(1.,.06,q); s.rough=mix(s.rough,.95,q); s.clear*=1.-q; s.emissive+=vec3(5.,1.1,.1)*smoothstep(.06,.0,abs(noise(o*9.+uTime*.2)-.5))*q*uQuem*.6; } }` });
  root.add(E.obj({ geo: P.geo.moto, mat, bounds: [0, .7, 0, 1.4] })); const R = [.70, -.70].map((z) => { const g = E.group({ pos: [0, .31, z] }); g.add(E.obj({ geo: P.geo.rueda, mat, bounds: [0, 0, 0, .4] })); root.add(g); return g; });
  const suelta = E.obj({ geo: P.geo.rueda, mat, bounds: [0, 0, 0, .4] });
  return { root, mat, ruedas: R, suelta, set(m, giro = 0) { root.matrix = m; for (const r of R) { r.rot = [giro, 0, 0]; r.dirty = true; } } };
}

// Rampa de tablones para lo que podría salir mal
export function createRampa(E, { largo = 3.4, alto = 1.45, ancho = 2.2 } = {}) {
  const n = 12, a = Math.atan2(alto, largo), L = Math.hypot(largo, alto), P = []; for (let i = 0; i < n; i++) { const k = (i + .5) / n; P.push(at(box(ancho, .05, L / n * .92), [0, alto * k - .03, largo * (.5 - k)], [a, 0, (hz(i, 3) - .5) * .02])); }
  for (const s of [-1, 1]) { for (const k of [.35, .65, .97]) P.push(at(box(.09, alto * k, .09), [s * (ancho / 2 - .12), alto * k / 2 - .03, largo * (.5 - k)])); P.push(at(box(.07, .12, L), [s * (ancho / 2 - .12), alto / 2 - .11, 0], [a, 0, 0])); }
  const o = E.obj({ geo: E.geo(merge(P)), mat: E.mat({ name: 'rampa', surf: 'void surf(inout Surface s){ float v=noise(vec3(vOP.x*3.,vOP.y*40.,vOP.z*40.))*.6+noise(vOP*vec3(8.,90.,90.))*.4; s.albedo=mix(vec3(.17,.095,.045),vec3(.42,.27,.14),v)*(.7+.5*hash21(floor(vOP.zy*3.4))); s.rough=.85; if(abs(vOP.x)<.10&&vN.y>.5) s.albedo=vec3(.75,.05,.03); }' }), bounds: [0, .6, 0, 2.6] }), g = E.group(); g.add(o); return { root: g };
}
