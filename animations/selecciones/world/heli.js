// EC-LOL, el helicóptero de la tele de Lerelio Sport. El modelo sale de tools/heli/ (geometría, pintura y tripulación).
// Morro a +Z, arriba +Y, origen en el eje del rotor a media cabina. Patines a y=-1,55; rotor de 10,4 m de diámetro.
import { buildBeams } from './beams.js';
import { hex } from '../engine/math.js';

// rutas enteras y literales: es la única forma de que Vite las copie al compilar
const PACK = new URL('../assets/heli.pack', import.meta.url).href, IMG = [new URL('../assets/heli_color.webp', import.meta.url).href, new URL('../assets/heli_normal.webp', import.meta.url).href, new URL('../assets/heli_orm.webp', import.meta.url).href, new URL('../assets/heli_crew.webp', import.meta.url).href];
const img = async (u, ancho) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(ancho ? { resizeWidth: ancho, resizeQuality: 'high' } : {}) });

// luz de la cabina: dos tiras frías en el techo y el resplandor de las pantallas en el morro
const CABIN = `
#ifdef VERTEX
out vec3 vON;
#else
in vec3 vON;
#endif
vec3 cabinLight(vec3 p,vec3 n){ vec3 e=vec3(0.);
  for(int i=0;i<2;i++){ vec3 q=vec3(i==0?.34:-.34,.80,clamp(p.z,-.52,.72))-p; float d2=dot(q,q)+.02; e+=vec3(.80,.92,1.10)*(.25+.75*max(dot(n,q)/sqrt(d2),0.))*max(q.y,0.)/sqrt(d2)/(d2+.12); }
  e*=.50*smoothstep(1.75,.9,p.z); vec3 q=vec3(clamp(p.x,-.45,.45),-.10,2.2)-p; float d2=dot(q,q)+.03; e+=vec3(.30,.55,1.)*(.2+.8*max(dot(n,q)/sqrt(d2),0.))*.10/(d2+.05)*smoothstep(.3,1.0,p.z); return e; }`;
const VC = `s.albedo=s2l(vCol.rgb);`;

function screens() {      // pantallas del cuadro, tubo de luz y monitor de realización (7 casillas)
  const c = document.createElement('canvas'); c.width = 896; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#02060a'; g.fillRect(0, 0, 896, 160);
  const T = (s, x, y, z, k = '#9ff', a = 'left') => { g.fillStyle = k; g.font = `700 ${z}px "JetBrains Mono", ui-monospace, monospace`; g.textAlign = a; g.fillText(s, x, y); };
  for (const o of [0, 512]) { g.save(); g.beginPath(); g.rect(o, 0, 128, 160); g.clip(); g.translate(o + 64, 74); g.rotate(-.12); g.fillStyle = '#1e78d8'; g.fillRect(-140, -200, 280, 200); g.fillStyle = '#7a4a1c'; g.fillRect(-140, 0, 280, 200); g.strokeStyle = '#fff'; g.lineWidth = 2; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(-18 - (i % 2 ? 0 : 12), i * 16); g.lineTo(18 + (i % 2 ? 0 : 12), i * 16); g.stroke(); } g.restore(); g.strokeStyle = '#ffd400'; g.lineWidth = 4; g.beginPath(); g.moveTo(o + 30, 76); g.lineTo(o + 52, 76); g.moveTo(o + 76, 76); g.lineTo(o + 98, 76); g.stroke(); T('124', o + 4, 80, 15, '#0f0'); T('0450', o + 124, 80, 13, '#0f0', 'right'); }
  g.save(); g.translate(128, 0); g.fillStyle = '#04140c'; g.fillRect(0, 0, 128, 160); g.strokeStyle = '#1f7a4a'; g.lineWidth = 1; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 18, 0); g.lineTo(i * 18 - 30, 160); g.moveTo(0, i * 20); g.lineTo(128, i * 20 + 12); g.stroke(); } g.strokeStyle = '#f3f'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 150); g.lineTo(60, 90); g.lineTo(88, 40); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.ellipse(90, 34, 15, 10, .2, 0, 7); g.stroke(); T('PACHANGA', 64, 18, 13, '#fff', 'center'); g.restore();
  g.save(); g.translate(256, 0); ['#0f0', '#0f0', '#fc0', '#0f0', '#f33'].forEach((k, i) => { g.fillStyle = '#123'; g.fillRect(12 + i * 22, 20, 14, 90); g.fillStyle = k; const h = [60, 66, 78, 52, 86][i]; g.fillRect(12 + i * 22, 110 - h, 14, h); }); T('EGO 99%', 64, 136, 15, '#f55', 'center'); T('N1  TOT  TQ', 64, 154, 11, '#8cf', 'center'); g.restore();
  g.save(); g.translate(384, 0); g.fillStyle = '#0b0f16'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#1d6b2c'; g.fillRect(8, 24, 112, 70); g.strokeStyle = '#dfe'; g.lineWidth = 1.5; g.strokeRect(14, 30, 100, 58); g.beginPath(); g.moveTo(64, 30); g.lineTo(64, 88); g.arc(64, 59, 13, -1.57, 4.72); g.stroke(); T('FLIR · REC', 8, 16, 11, '#f44'); T('CHUT 112 KM/H', 64, 116, 10, '#fff', 'center'); T('EN DIRECTO', 64, 142, 16, '#5cf', 'center'); g.restore();
  g.save(); g.translate(640, 0); g.fillStyle = '#0a1a10'; g.fillRect(0, 0, 128, 160); T('112.40', 64, 70, 28, '#4f9', 'center'); T('121.50', 64, 120, 28, '#4f9', 'center'); g.restore(); g.fillStyle = '#fff'; g.fillRect(768, 0, 128, 160);
  return c;
}

export async function buildHeli(E, { q = 'hi' } = {}) {
  const [P, color, normal, orm, crewI] = await Promise.all([E.pack(PACK), ...IMG.map((u, i) => img(u, q < .6 && i < 2 ? 2048 : 0))]);      // en el móvil, color y relieve a la mitad: a 4096 eran 85 MB para un helicóptero
  const X = P.extras, hero = q !== 'far', root = E.group(), body = E.group(), near = E.group(), far = E.group(); root.add(body); body.add(near, far);
  const tx = { map: E.tex(color, { srgb: true, aniso: 16, wrap: 'clamp' }), normalMap: E.tex(normal, { srgb: false, aniso: 16, wrap: 'clamp' }), orm: E.tex(orm, { srgb: false, wrap: 'clamp' }) }, tripu = E.tex(crewI, { srgb: true, aniso: 8, wrap: 'clamp' }); [color, normal, orm, crewI].forEach((b) => b.close());      // ya están en la tarjeta: fuera la copia descomprimida
  // --- materiales
  const paint = E.mat({ name: 'heli-pintura', ...tx, color: [.92, .92, .92], roughness: 1, metalness: 1, normalScale: 1, surf: `void surf(inout Surface s){
    s.normal=normalize(s.normal+.012*(vec3(noise(vOP.yz*3.1),noise(vOP.zx*2.7),noise(vOP.xy*3.7))-.5));     // la chapa nunca es perfecta
    s.clear=1.-smoothstep(.34,.62,s.rough); s.ao=mix(1.,s.ao,.9); }` });
  const mech = E.mat({ name: 'heli-metal', roughness: 1, metalness: 1, surf: `void surf(inout Surface s){ ${VC} s.rough=clamp(vUV.x*(.85+.3*noise(vOP*14.)),.03,1.); s.metal=vUV.y; s.albedo*=.86+.22*noise(vOP*5.); s.clear=(vUV.x<.35&&vUV.y<.05)?.9:0.; }` });
  const cab = E.mat({ name: 'heli-cabina', glsl: CABIN, uniforms: { uCab: 1 }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vON=N; }', surf: `void surf(inout Surface s){ ${VC} s.rough=vUV.x; s.metal=vUV.y; vec3 a=mix(s.albedo,s.albedo*.6,s.metal); s.emissive=a*cabinLight(vOP,normalize(vON))*pow(s.ao,.45)*uCab; s.clear=(vUV.x<.3&&vUV.y<.05)?1.:0.; }` });
  const crew = E.mat({ name: 'heli-tripulación', map: tripu, roughness: .78, glsl: CABIN, uniforms: { uCab: 1 },
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vON=N; float k=smoothstep(-.75,.2,P.y); P.x+=.010*k*sin(uTime*9.+P.z*2.); P.y+=.006*k*sin(uTime*13.+P.x*3.); if(P.x<-.55&&P.y>.22&&P.z<1.2){ float a=.30*sin(uTime*5.5); vec2 c=vec2(P.y-.22,P.z-.8); P.z=.8+c.y+c.x*a*.8; } }`,
    surf: `void surf(inout Surface s){ s.sheen=.35; float r=smoothstep(.55,.85,lum(s.albedo)); s.rough=mix(.82,.45,r); s.emissive=s.albedo*cabinLight(vOP,normalize(vON))*pow(s.ao,.45)*uCab; s.ao=mix(s.ao,1.,.25); }` });
  const glassT = E.mat({ name: 'heli-tinte', blend: 'alpha', unlit: true, cast: false, color: [.004, .006, .008], surf: `void surf(inout Surface s){ vec3 v=normalize(uCam-vWP); float f=1.-abs(dot(v,s.normal)); s.alpha=.30+.35*f*f; }` });
  const glass = E.mat({ name: 'heli-cristal', blend: 'add', cast: false, color: [0, 0, 0], roughness: .03, surf: `void surf(inout Surface s){ s.normal=normalize(s.normal+.006*(vec3(noise(vOP.yz*4.),noise(vOP.zx*4.),noise(vOP.xy*4.))-.5)); float d=smoothstep(.45,.9,fbm(vOP.zy*9.))*.5+smoothstep(.62,.7,noise(vOP.zy*vec2(3.,70.)))*.15; s.albedo=vec3(.010)*d; s.rough=.03+.03*d; s.clear=0.; }` });
  const glow = E.mat({ name: 'heli-pantallas', unlit: true, cast: false, uniforms: { uScr: E.tex(screens(), { srgb: true, wrap: 'clamp' }), uCab: 1 }, surf: `void surf(inout Surface s){ vec3 t=texture(uScr,vec2(vUV.x/7.,vUV.y)).rgb; float f=vUV.x>4.&&vUV.x<5.?1.:1.; s.albedo=vec3(0.); s.emissive=t*s2l(vCol.rgb)*vUV2.x*uCab*1.3; }` });
  if (hero) near.add(...['paint', 'mech', 'cabin', 'crew', 'glow'].map((k) => E.obj({ geo: P.geo[k], mat: { paint, mech, cabin: cab, crew, glow }[k] })), E.obj({ geo: P.geo.glass, mat: glassT, order: 1 }), E.obj({ geo: P.geo.glass, mat: glass, order: 2 }));
  far.add(E.obj({ geo: P.geo.farPaint, mat: paint }), E.obj({ geo: P.geo.farMech, mat: mech }), E.obj({ geo: P.geo.farGlass, mat: E.mat({ name: 'heli-cristal-lejos', color: [.01, .012, .016], roughness: .06 }) }));
  const hub = E.obj({ geo: P.geo.hub, mat: mech }), tail = E.obj({ geo: P.geo.tail, mat: mech, pos: X.tail }), ball = E.obj({ geo: P.geo.ball, mat: mech, pos: X.ball }), lamp = E.obj({ geo: P.geo.light, mat: mech, pos: X.light }); near.add(hub, tail, ball, lamp);

  // --- palas borrosas: se integra cuánto rato pasa cada pala por el píxel mientras el obturador está abierto
  const disc = (r0, r1, y0, y1, nr = 6, na = 96) => { const p = [], u = [], n = [], I = []; for (let i = 0; i <= nr; i++) for (let k = 0; k <= na; k++) { const f = i / nr, r = r0 + (r1 - r0) * f, a = k / na * Math.PI * 2; p.push(Math.sin(a) * r, y0 + (y1 - y0) * f * (.6 + .4 * f), Math.cos(a) * r); u.push(r, a); n.push(-Math.sin(a) * .04, 1, -Math.cos(a) * .04); if (i < nr && k < na) { const q0 = i * (na + 1) + k, q1 = q0 + na + 1; I.push(q0, q1, q1 + 1, q0, q1 + 1, q0 + 1); } } return { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), index: new Uint32Array(I) }; };
  const BLUR = `float cov(float a,float r,float n,float ph,float sh,float w){ float st=6.28318/n, d=mod(a-ph,st), c=w/max(r,.05), L=sh+c; float x=smoothstep(0.,c*.9+.01,d)*(1.-smoothstep(max(L-c,.01),L+.02,d)); x+=smoothstep(st-.012,st,d)*.5; return clamp(x*min(1.,c/(sh+c*.35)),0.,1.); }`;
  const rot = E.mat({ name: 'heli-palas', blend: 'alpha', side: 'double', cast: false, roughness: .42, uniforms: { uPh: 0, uSh: .6, uTip: 1 }, glsl: BLUR, surf: `void surf(inout Surface s){
    float r=vUV.x,a=vUV.y, w=r<.95?.13:mix(.33,.27,smoothstep(3.8,5.2,r)), c=cov(a,r,4.,uPh,uSh,w); c=mix(c,min(1.,4.*w/(6.2832*r)),.30); c*=smoothstep(.40,.48,r)*smoothstep(5.215,5.19,r);
    float tip=smoothstep(4.62,4.64,r)*smoothstep(4.80,4.78,r)+smoothstep(4.96,4.98,r); s.albedo=mix(vec3(.030,.032,.036),vec3(.80,.62,.05),tip*.85); s.rough=.40; s.alpha=clamp(c*(1.+tip*.35),0.,.96); s.ao=1.; s.normal=normalize(s.normal);
    float st=1.5708,d=mod(a-uPh,st)/max(uSh,.05); float ring=exp(-pow((r-5.165)/.022,2.)); s.emissive=vec3(.75,1.,.55)*1.5*uTip*ring*(1.-smoothstep(.75,1.15,d))*smoothstep(0.,.1,d)/max(s.alpha,.15); s.alpha=max(s.alpha,ring*.5*uTip*(1.-smoothstep(.75,1.15,d))); }` });
  const rotor = E.obj({ geo: disc(.38, 5.22, 1.952, 2.17), mat: rot, order: 5 }); body.add(rotor);
  const fan = E.mat({ name: 'heli-fenestron', blend: 'alpha', side: 'double', cast: false, roughness: .4, uniforms: { uPh: 0 }, glsl: BLUR, surf: `void surf(inout Surface s){ float r=vUV.x,a=vUV.y; float k=.5+.5*sin(a*10.+uPh); s.albedo=vec3(.05,.053,.058)*(.7+.6*k*k); s.alpha=.62*smoothstep(.49,.47,r)*(.75+.25*k); s.emissive=vec3(0.); }` });
  const FT = E.obj({ geo: disc(.10, .488, 0, 0, 2, 48), mat: fan, pos: [X.tail[0] + .045, X.tail[1], X.tail[2]], rot: [0, 0, Math.PI / 2], order: 3 }); body.add(FT);

  // --- luces: destellos (cuadros que miran a cámara) y haz del foco
  const LN = 8, lp = [[...X.navL], [...X.navR], [...X.tailLight], [...X.strobeT], [...X.strobeB], [X.navL[0], X.navL[1] + .05, X.navL[2] - .12], [X.navR[0], X.navR[1] + .05, X.navR[2] - .12], [0, -.80, 3.0]];
  const gp = new Float32Array(LN * 12), gu = new Float32Array(LN * 8), g2 = new Float32Array(LN * 8), gi = new Uint16Array(LN * 6); lp.forEach((p, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c, k) => { gp.set(p, (i * 4 + k) * 3); gu.set(c, (i * 4 + k) * 2); g2[(i * 4 + k) * 2] = i; }); gi.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6); });
  const LC = new Float32Array(LN * 4), flares = E.mat({ name: 'heli-destellos', blend: 'add', unlit: true, side: 'double', cast: false, color: [0, 0, 0], uniforms: { uL: LC },
    glsl: `
#ifdef VERTEX
flat out vec4 fC;
#else
flat in vec4 fC;
#endif`,
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ fC=uL[int(aUV2.x+.5)]; vec3 c=transpose(mat3(uModel))*(uCam-uModel[3].xyz)-P; float d=length(c); c/=d; vec3 u=normalize(cross(vec3(0,1,.01),c)),v=cross(c,u); float r=fC.w*(.35+.030*d)*step(.0001,fC.r+fC.g+fC.b); P+=c*min(.12,d*.3)+(u*aUV.x+v*aUV.y)*r; }`,
    surf: `void surf(inout Surface s){ float r=length(vUV); if(r>1.) discard; float a=atan(vUV.y,vUV.x); float g=exp(-r*r*90.)*9.+exp(-r*11.)*1.1+pow(1.-r,4.)*.05; g+=exp(-abs(vUV.y)*60.)*pow(1.-r,3.)*.12; g*=smoothstep(1.,.7,r); s.albedo=vec3(0.); s.emissive=fC.rgb*g*soft(.05); s.alpha=1.; }` });
  body.add(E.obj({ geo: { position: gp, normal: new Float32Array(LN * 12), uv: gu, uv2: g2, index: gi }, mat: flares, order: 30, cull: false }));
  const beam = buildBeams(E, { count: 2, steps: 14, name: 'heli-haz' }); root.add(beam.root);
  const st = { pos: [0, 0, 0], rot: [0, 0, 0], rotor: 1, search: { target: [0, 0, 0], on: 0 } }, dir = [0, -.7, .7], sp = [0, 0, 0], W = new Float32Array(16), spot = { pos: [0, 0, 0], target: [0, 0, 0], color: [.0, .0, .0], angle: 5, soft: .5, size: .3, on: 0 }, wash = { pos: [0, 0, 0], color: [1.4, .16, .1], radius: 9, on: 0 };
  // luces de rodaje pegadas al aparato (caen en pocos metros, no ensucian el suelo): contra de luna, relleno cálido de ciudad y principal suave
  const lamp3 = (o, color, size) => ({ off: o, pos: [0, 0, 0], target: st.pos, color, angle: 40, soft: .8, size, on: 1 }), film = [lamp3([-9, 9, -11], [.030, .040, .060], 3), lamp3([10, -8, 6], [.026, .015, .007], 5), lamp3([13, 5, 12], [.016, .017, .020], 5)];
  const cream = hex('#fff2dc');
  const world = (p, o) => { const m = W; o[0] = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]; o[1] = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]; o[2] = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]; return o; };
  const basis = () => {      // giros en orden rumbo (Y) · cabeceo (X) · alabeo (Z), que es como se piensa un vuelo
    const [x, y, z] = st.rot, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    W[0] = cy * cz + sy * sx * sz; W[1] = cx * sz; W[2] = -sy * cz + cy * sx * sz; W[4] = -cy * sz + sy * sx * cz; W[5] = cx * cz; W[6] = sy * sz + cy * sx * cz; W[8] = sy * cx; W[9] = -sx; W[10] = cy * cx; W[12] = st.pos[0]; W[13] = st.pos[1]; W[14] = st.pos[2]; W[15] = 1;
  };
  let forced = 0;
  const H = {
    root, lights: [spot, ...film], points: [wash], halos: [], floor: X.floor, R: X.R, state: st,
    // set({ pos, rot:[cabeceo,rumbo,alabeo], rotor:0..1 (régimen), search:{target,on}, shutter, lod:'near'|'far'|null, cabin:0..1, key:0..1 (luces de rodaje) })
    set(o) { if (o.pos) { st.pos[0] = o.pos[0]; st.pos[1] = o.pos[1]; st.pos[2] = o.pos[2]; } if (o.rot) { st.rot[0] = o.rot[0]; st.rot[1] = o.rot[1]; st.rot[2] = o.rot[2]; } if (o.rotor !== undefined) st.rotor = o.rotor; if (o.search) { if (o.search.target) st.search.target = o.search.target; if (o.search.on !== undefined) st.search.on = o.search.on; } if (o.key !== undefined) st.key = o.key; if (o.shutter) st.shutter = o.shutter; if (o.lod !== undefined) forced = o.lod === 'far' ? 2 : o.lod === 'near' ? 1 : 0; if (o.cabin !== undefined) { cab.u.uCab = crew.u.uCab = glow.u.uCab = o.cabin; } return H; },
    update(t, dt, S) {
      basis(); body.matrix = W; const c = (S && S.cam && S.cam.pos) || E.cam.pos, d = Math.hypot(c[0] - st.pos[0], c[1] - st.pos[1], c[2] - st.pos[2]), lod = !hero || forced === 2 || (!forced && d > 55); near.visible = !lod; far.visible = lod;
      const w = 41 * st.rotor, ph = (t * w) % (Math.PI * 2); rot.u.uPh = ph; rot.u.uSh = Math.max(.03, w * (st.shutter || 1 / 62)); hub.rot[1] = ph; hub.dirty = true; fan.u.uPh = (t * 23) % (Math.PI * 2); tail.rot[0] = (t * 90) % (Math.PI * 2); tail.dirty = true; rot.u.uTip = st.rotor > .5 ? 1 : 0;
      // la bola de la cámara panea sola; el foco sigue a su objetivo
      ball.rot[1] = .35 * Math.sin(t * .7) + .2; ball.rot[0] = .15 + .1 * Math.sin(t * .43); ball.dirty = true;
      world(X.light, sp); const T = st.search.target; let x = T[0] - sp[0], y = T[1] - sp[1], z = T[2] - sp[2], L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L; dir[0] = x; dir[1] = y; dir[2] = z;
      const lx = W[0] * x + W[1] * y + W[2] * z, ly = W[4] * x + W[5] * y + W[6] * z, lz = W[8] * x + W[9] * y + W[10] * z; lamp.rot[1] = Math.atan2(lx, lz); lamp.rot[0] = -Math.asin(Math.max(-1, Math.min(1, ly))); lamp.dirty = true; lamp.rot[2] = 0;
      const on = st.search.on || 0; beam.set(0, { pos: [sp[0] + x * .16, sp[1] + y * .16, sp[2] + z * .16], dir, len: Math.min(L * 1.02, 420), angle: 2.3, r0: .15, color: cream, gain: 26 * on }); beam.update();
      spot.pos = sp; spot.target = T; spot.on = on; spot.color[0] = .30; spot.color[1] = .28; spot.color[2] = .24; spot.angle = 3.4;
      for (const l of film) { const m = l.off, sd = c[0] * W[0] + c[1] * W[1] + c[2] * W[2] - st.pos[0] * W[0] - st.pos[1] * W[1] - st.pos[2] * W[2] < 0 ? -1 : 1; l.on = st.key ?? 1; l.pos[0] = st.pos[0] + W[0] * m[0] * sd + W[8] * m[2]; l.pos[1] = st.pos[1] + m[1]; l.pos[2] = st.pos[2] + W[2] * m[0] * sd + W[10] * m[2]; }   // siempre del lado bueno para la cámara
      // rojo a babor, verde a estribor, blanco en cola, faros rojos que laten y estrobos de doble destello
      const S2 = (o, p, q) => { const k = ((t + o) % 1.15); return (k < .045 || (k > .16 && k < .205)) ? 1 : 0; }, pul = Math.pow(Math.max(0, Math.sin(t * 5.2)), 10), pul2 = Math.pow(Math.max(0, Math.sin(t * 5.2 + 2.6)), 10), f = S2(.2);
      const put = (i, r, g, b, k) => { LC[i * 4] = r; LC[i * 4 + 1] = g; LC[i * 4 + 2] = b; LC[i * 4 + 3] = k; };
      put(0, 9, .5, .25, .8); put(1, .3, 7, 2.2, .8); put(2, 4, 4, 3.8, .6); put(3, 22 * pul, 1.4 * pul, .5 * pul, 1.6); put(4, 22 * pul2, 1.4 * pul2, .5 * pul2, 1.6); put(5, 4.2 * f, 4.8 * f, 6 * f, .75); put(6, 4.2 * f, 4.8 * f, 6 * f, .75); const fr = Math.pow(Math.max(0, ((c[0] - st.pos[0]) * W[8] + (c[1] - st.pos[1]) * W[9] + (c[2] - st.pos[2]) * W[10]) / (d || 1)), 3); put(7, 9 * fr, 8.4 * fr, 7.4 * fr, .9);
      world(X.strobeB, wash.pos); wash.pos[1] -= .05; wash.on = pul2;
    },
  };
  H.set({}); H.update(0, 0); return H;
}
