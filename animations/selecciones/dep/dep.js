// Huevo de pascua «dep»: se va la luz, un foco de seguimiento y los portadores se llevan bailando a la selección que pierde.
// createDep(E, { teams, loser, short, stadium, pitch }) → { root, update(t, dt, S), camera(t), shots, enter(), leave(), dur }   (t = 0: se apagan las torres; el tema rompe en t = 3,81 s)
import { createCoreo, BEAT, N } from './coreo.js';
import { buildCoffin, EPITAFIOS } from './coffin.js';
import { cylinder, sphere, merge, at as move, lathe, grid } from '../engine/shapes.js';
import { clamp, lerp, smooth, curve, hash, rng, hex, m4, mulM, quatM, qAxis, qMul, wobble } from '../engine/math.js';
import { at, TIERS, rowY, rowD } from '../world/seats.js';

const TAU = Math.PI * 2;
const URLS = { pack: new URL('../assets/dep.pack', import.meta.url).href, c: [new URL('../assets/dep-0c.webp', import.meta.url).href, new URL('../assets/dep-1c.webp', import.meta.url).href, new URL('../assets/dep-2c.webp', import.meta.url).href], n: [new URL('../assets/dep-0n.webp', import.meta.url).href, new URL('../assets/dep-1n.webp', import.meta.url).href, new URL('../assets/dep-2n.webp', import.meta.url).href] };
const MAN = [0, 1, 2, 1, 0, 2, 2];                                         // qué hombre hace de cada bailarín
const strHash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none' });

const PEOPLE_GLSL = `
uniform float uFlood; uniform vec3 uKey;
// torres de luz reflejadas en las gafas: cuatro bancos de lámparas, el foco de seguimiento y un horizonte de móviles
vec3 gafas(vec3 R){ vec3 c=vec3(.004,.006,.011)*smoothstep(-.3,.6,R.y); float az=atan(R.x,R.z),el=asin(clamp(R.y,-1.,1.));
 for(int i=0;i<2;i++){ float e=i==0?.10:.36,n=floor(az/.30+.5+.5*float(i)); vec2 q=vec2(az-(n-.5*float(i))*.30,el-e-.02*sin(n*2.4))/vec2(.115,.07); if(abs(q.x)<1.&&abs(q.y)<1.){ vec2 f=fract(q*vec2(3.,2.))-.5; c+=uFlood*vec3(1.,.96,.88)*(smoothstep(.42,.12,length(f))+.08); } }
 c+=uFlood*vec3(.5,.62,.9)*.12*smoothstep(.016,.0,abs(el+.05));
 vec2 m=vec2(az*46.,el*70.); vec2 id=floor(m); if(abs(el-.05)<.26) c+=vec3(.75,.85,1.)*1.1*step(.86,hash21(id))*smoothstep(.3,.05,length(fract(m)-.5));
 c+=vec3(1.,.95,.85)*22.*smoothstep(.9975,.9992,dot(R,uKey)); return c; }`;
const PEOPLE_SURF = `void surf(inout Surface s){
 int k=int(vCol.r*15.9375+.5); vec3 a=texture(uMap,vUV).rgb; vec3 V=normalize(uCam-vWP); s.albedo=a; s.ao=1.;
 if(k==0){ float w=sin((vUV.x+vUV.y)*2600.)*.5+.5; float d=length(uCam-vWP); s.albedo=a*vec3(.40,.41,.46)*(1.+.5*w*smoothstep(3.,1.,d)); s.rough=.7; s.sheen=.22; }
 else if(k==1){ float l=lum(a); float hair=1.-smoothstep(.02,.055,l); s.albedo=a*mix(.92,.8,hair); s.sss=.4*(1.-hair); s.rough=mix(.46,.62,hair)+.08*noise(vUV*700.); }
 else if(k==2){ s.albedo=a*.95; s.rough=.78; s.sheen=.15; }
 else if(k==3){ s.albedo=a*1.2; s.rough=.36+.1*sin((vUV.x-vUV.y)*3000.); s.sheen=.3; }
 else if(k==4){ s.albedo=a*.8; s.rough=.3; s.clear=.9; }
 else if(k==5){ s.albedo=a*.98; s.rough=.88; s.sheen=.3; }
 else if(k==6){ float g=noise(vOP*900.)*.6+noise(vOP*260.)*.4; s.albedo=vec3(.80,.775,.71)*(.9+.14*g); s.rough=.93; s.sheen=.5; s.normal=normalize(s.normal+.09*(vec3(noise(vOP*620.),noise(vOP*620.+5.),noise(vOP*620.+9.))-.5)); }
 else if(k==7){ s.albedo=vec3(.012); s.rough=.42+.12*sin(vOP.y*5200.); s.sheen=.4; }
 else if(k==8){ s.albedo=vec3(.003); s.rough=.05; s.clear=1.; vec3 R=reflect(-V,s.normal); float f=.09+.9*pow(1.-max(dot(s.normal,V),0.),4.); s.emissive=gafas(R)*f*3.2; }
 else if(k==9){ s.albedo=vec3(.009); s.rough=.2; s.clear=.7; }
 else if(k==10){ s.albedo=vec3(.52,.012,.022)*(.7+.6*noise(vOP*520.)); s.rough=.7; s.sss=.8; s.sheen=.3; }
 else { s.albedo=vec3(.03,.11,.025); s.rough=.6; } }`;

export async function createDep(E, { teams = [], loser = null, short = false, stands = true, stadium = null, pitch = null } = {}) {
  const lose = typeof loser === 'number' ? teams[loser] : loser || (teams.length ? teams[strHash(teams.map((q) => q.name).join()) % teams.length] : null);
  const ct = lose?.country?.flag ? lose.country : lose?.flag ? lose : null, name = ct?.name || lose?.country?.name || lose?.name || 'La defensa', hs = strHash(name + (lose?.members || []).map((m) => m.name).join());
  const mem = (lose?.members || []).map((m) => m.name).filter(Boolean), sub = mem.length ? (mem.length > 6 ? mem.slice(0, 5).join(', ') + ' y otros' : mem.length > 1 ? mem.slice(0, -1).join(', ') + ' y ' + mem.at(-1) : mem[0]) : 'min. 1 – min. 90';
  const [P, ...im] = await Promise.all([E.pack(URLS.pack), ...URLS.c.map(bmp), ...URLS.n.map(bmp)]);
  const C = createCoreo(P.skel), root = E.group(), led = (ct?.led || ['#c8102e', '#ffc400', '#75aadb']).map((h) => hex(h));

  // ---- portadores: tres mallas, siete bailarines ----
  const uni = { uFlood: 5, uKey: [0, .6, .8] }, slot = [], cnt = [0, 0, 0]; for (let i = 0; i < N; i++) slot.push(cnt[MAN[i]]++);
  const crews = [0, 1, 2].map((k) => { const mat = E.mat({ name: 'portador ' + k, map: E.tex(im[k]), normalMap: E.tex(im[3 + k], { srgb: false }), normalScale: 1, glsl: PEOPLE_GLSL, surf: PEOPLE_SURF, uniforms: uni });
    const c = E.crew(P, { meshes: [{ geo: 'man' + k, mat }], count: cnt[k], live: true, bounds: [0, 1.1, -.5, 9] }); c.mat = mat; for (let i = 0; i < cnt[k]; i++) c.set(i, { visible: true, data: [hash(k * 7 + i), 0, 0, 0] }); root.add(c); return c; });

  // ---- ataúd y bastón ----
  const box = buildCoffin(E, { country: ct, name, sub, epitafio: EPITAFIOS[hs % EPITAFIOS.length] }); root.add(box);
  const cb = new Float64Array(6), bm = m4(); box.matrix = bm;
  const cane = E.group(); { const dark = E.mat({ name: 'bastón', color: [.012, .011, .012], roughness: .22, surf: 'void surf(inout Surface s){ s.clear=1.; }' }), tip = E.mat({ name: 'puño', color: [.93, .9, .82], roughness: .18, metalness: 1 }); cane.add(E.obj({ geo: move(cylinder(.0095, .012, .86, 14), 0, -.4, 0), mat: dark }), E.obj({ geo: merge([move(sphere(.026, 24, 14), 0, .075, 0), move(cylinder(.0135, .0135, .05, 16), 0, .035, 0), move(cylinder(.0105, .0105, .05, 14), 0, -.82, 0)]), mat: tip })); }
  const cm = m4(); cane.matrix = cm; root.add(cane);

  // ---- haces de luz en la bruma ----
  const beamGeo = E.geo(lathe([[.055, 0], [.29, .25], [.527, .5], [.763, .75], [1, 1]], 40));
  const beam = (color, k) => { const m = E.mat({ name: 'haz', blend: 'add', unlit: true, side: 'back', cast: false, uniforms: { uC: color, uK: k, uT: 0, uP: [0, 0, 0], uX: [0, 1, 0] }, surf: `void surf(inout Surface s){ vec3 V=normalize(uCam-vWP),d=vWP-uP; vec3 R=normalize(d-uX*dot(d,uX)),W=V-uX*dot(V,uX); float w=max(length(W),.02); float f=abs(dot(R,W/w)); float y=vOP.y; float n=.75+.5*fbm(vec3(vWP*.11)+vec3(uT*.12,-uT*.06,uT*.05)); float g=f*f*min(1./w,2.2)*(.10+.9*pow(1.-y,1.7)); s.albedo=uC*uK*g*n*soft(1.6)*smoothstep(1.,.9,y); s.alpha=1.; }` });
    const o = E.obj({ geo: beamGeo, mat: m, cull: false, static: false, order: 2 }); o.matrix = m4(); root.add(o); return o; };
  const aim = (o, p, q, ang, over = 1.02) => { let x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2]; const L = Math.hypot(x, y, z) * over, r = Math.tan(ang * Math.PI / 180) * L; x /= L / over; y /= L / over; z /= L / over; let ax = z, az = -x; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; const bx = y * az, by = z * ax - x * az, bz = -y * ax, m = o.matrix; m[0] = ax * r; m[1] = 0; m[2] = az * r; m[4] = x * L; m[5] = y * L; m[6] = z * L; m[8] = -bx * r; m[9] = -by * r; m[10] = -bz * r; m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; const u = o.mat.u; u.uP[0] = p[0]; u.uP[1] = p[1]; u.uP[2] = p[2]; u.uX[0] = x; u.uX[1] = y; u.uX[2] = z; o.dirty = true; };
  const beams = [beam([1, .93, .8], 0), beam([.55, .72, 1], 0), beam([.55, .72, 1], 0), beam(led[0], 0), beam(led[1] || led[0], 0)];
  const FAN = 8, fan = Array.from({ length: FAN }, (_, i) => beam(i % 2 ? [.8, .9, 1] : led[(i >> 1) % led.length].map((x) => x * .9 + .06), 0));   // cañones de luz tras los portadores, a compás

  // ---- pétalos ----
  { const n = 340, I = new Float32Array(n * 16), D = new Float32Array(n * 4), r = rng(5); for (let i = 0; i < n; i++) { I[i * 16] = I[i * 16 + 5] = I[i * 16 + 10] = I[i * 16 + 15] = 1; for (let k = 0; k < 4; k++) D[i * 4 + k] = r(); }
    var petals = E.obj({ geo: grid(4, 5, (u, v) => { const w = Math.sin(Math.PI * Math.min(1, v * .86 + .1)) ** .7; return [(u - .5) * .042 * w, .012 * ((u - .5) ** 2 * 4 + v * v), (v - .5) * .052]; }), instances: I, inst: D, bounds: [0, 3, 0, 14], mat: E.mat({ name: 'pétalos', side: 'double', roughness: .6, cast: false, uniforms: { uO: [0, 0], uA: 0 },
      vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec4 d=iData; float t=uTime*(.55+.35*d.w)+d.y*40.; float y=6.4-mod(t,6.6); float g=smoothstep(.03,.0,y); y=max(y,.012); float a=uTime*(1.6+2.*d.z)*(1.-g)+d.x*40.,b=uTime*(1.1+2.4*d.w)*(1.-g)+d.y*30.; if(g>.5){ b=.2*d.x; a=d.y*6.; } mat3 ry=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)),rx=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b)); P=ry*rx*P*(.8+.6*d.w)*step(d.z,uA); N=ry*rx*N; P+=vec3(uO.x+(d.x-.5)*9.+.28*sin(uTime*1.3+d.z*20.),y,uO.y+(d.z*7.31-floor(d.z*7.31)-.5)*10.+.25*cos(uTime*1.1+d.w*20.)); }`,
      surf: 'void surf(inout Surface s){ s.albedo=vInst.w>.72?vec3(.78,.74,.70):mix(vec3(.42,.006,.018),vec3(.6,.02,.05),vInst.x); s.sss=.9; s.sheen=.3; }' }) }); root.add(petals); }

  // ---- móviles encendidos en la grada ----
  let phones = null;
  if (stands) { const n = 1500, I = new Float32Array(n * 16), D = new Float32Array(n * 4), r = rng(11), o = { x: 0, z: 0, phi: 0, nx: 0, nz: 1, s: 0 }; for (let i = 0; i < n; i++) { const T = TIERS[r() < .5 ? 0 : r() < .4 ? 1 : 2], k = Math.floor(r() * T.rows); at(r(), rowD(T, k) + .3, o); I[i * 16] = I[i * 16 + 5] = I[i * 16 + 10] = I[i * 16 + 15] = 1; I[i * 16 + 12] = o.x; I[i * 16 + 13] = rowY(T, k) + 1.45 + r() * .4; I[i * 16 + 14] = o.z; for (let q = 0; q < 4; q++) D[i * 4 + q] = r(); }
    phones = E.obj({ geo: { position: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], normal: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [-1, -1, 1, -1, 1, 1, -1, 1], index: [0, 1, 2, 0, 2, 3] }, instances: I, inst: D, cull: false, order: 1, mat: E.mat({ name: 'móviles', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uOn: 0, uB: 0 },
      vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=(uModel*iMat)[3].xyz,f=uCam-c; float d=length(f); f/=d; vec3 r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); float s=max(.09,d*.0017); P=(r*P.x+u*P.y)*s; P+=vec3(cos(atan(c.z,c.x)+1.5708),0.,sin(atan(c.z,c.x)+1.5708))*.22*sin(uB*3.14159+iData.x*.6); }`,
      surf: 'void surf(inout Surface s){ float r=length(vUV); float on=smoothstep(vInst.y*.8,vInst.y*.8+.12,uOn); float tw=.65+.35*sin(uTime*(1.+3.*vInst.z)+vInst.x*40.); s.albedo=mix(vec3(.75,.87,1.),vec3(1.,.9,.72),step(.8,vInst.w))*(smoothstep(.55,.1,r)*9.+.5*exp(-r*r*5.))*on*tw*(.4+.9*vInst.x); s.alpha=1.; }' }) }); root.add(phones); }

  // ---- luces propias (el huevo manda en toda la iluminación mientras dura) ----
  const foc = { c: [0, .9, 0], r: 3.4 }, K = [-17, 37, 47], BL = [-13, 27, -50], BR = [15, 27, -50];
  const lights = [
    { pos: K, target: [0, .8, 0], color: [.76, .70, .60], angle: 3.6, soft: .14, size: .7, shadow: true, focus: foc, on: 0 },
    { pos: BL, target: [0, .8, 0], color: [.62, .78, 1.06], angle: 8, soft: .5, size: .9, shadow: true, focus: foc, on: 0 },
    { pos: BR, target: [0, .8, 0], color: [.62, .78, 1.06], angle: 8, soft: .5, size: .9, shadow: true, focus: foc, on: 0 },
    { pos: [-46, 24, 8], target: [0, 0, 0], color: led[0].map((x) => x * .8 + .02), angle: 6, soft: .7, size: 1, on: 0 },
    { pos: [46, 24, 4], target: [0, 0, 0], color: (led[1] || led[0]).map((x) => x * .8 + .02), angle: 6, soft: .7, size: 1, on: 0 },
    { pos: [-3, 4, 8], target: [0, 1.6, 1], color: [.0042, .0038, .0031], angle: 9, soft: .8, size: .5, on: 0 },   // la placa, justo antes de romper
  ];
  const halos = [{ pos: BL, color: [.045, .058, .08], radius: .7, on: 0 }, { pos: BR, color: [.045, .058, .08], radius: .7, on: 0 }, { pos: K, color: [.05, .046, .04], radius: .7, on: 0 }];
  const screens = stadium ? [...new Set([...Object.values(stadium.mats || {}), ...(Array.isArray(stadium.screens) ? stadium.screens.map((q) => q.mat) : [])])].filter((m) => m?.u?.uGain != null) : [];   // vallas y videomarcadores: apagados hasta el golpe
  let saved = null;
  const KEYS = ['exposure', 'bloom', 'streak', 'vignette', 'grain', 'contrast', 'sat', 'bar', 'tint', 'lift'];
  const LOOK = { exposure: 1.12, bloom: .075, streak: .2, vignette: .55, grain: .028, contrast: .16, sat: 1.05, bar: .06, tint: [1, 1, 1.02], lift: [0, .001, .004] }, FOG = { color: [.0028, .0038, .0072], density: .0038, falloff: .035, base: 0 }, NADA = [];
  const rig = () => { E.lights = lights; E.points = NADA; E.halos = halos; E.shadowFocus = foc; foc.r = 3.4; Object.assign(E.fog, FOG); Object.assign(E.post, LOOK); };   // se reafirma en cada fotograma: la película pone el suyo antes
  function enter() {
    if (saved) return; const p = E.post; saved = { lights: E.lights, points: E.points, halos: E.halos, fog: { ...E.fog }, ambient: E.ambient, envSpec: E.envSpec, envDiff: E.envDiff, focus: E.shadowFocus, post: Object.fromEntries(KEYS.map((k) => [k, p[k]])) };
    saved.cloth = pitch?.flagCentre?.visible; if (pitch?.flagCentre) pitch.flagCentre.visible = false;   // la lona central taparía a los portadores
    saved.gain = screens.map((m) => m.u.uGain); rig(); root.visible = true; E.cut?.();
  }
  function leave() { if (!saved) return; screens.forEach((m, i) => { m.u.uGain = saved.gain[i]; }); stadium?.boards?.show(null); if (pitch?.flagCentre) pitch.flagCentre.visible = saved.cloth; E.lights = saved.lights; E.points = saved.points; E.halos = saved.halos; Object.assign(E.fog, saved.fog); E.ambient = saved.ambient; E.envSpec = saved.envSpec; E.envDiff = saved.envDiff; E.shadowFocus = saved.focus; Object.assign(E.post, saved.post); saved = null; root.visible = false; shotNow = -1; E.cut?.(); }

  // ---- cámaras: todo cortado a compás ----
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, shot: 0 }, hp = [0, 0, 0];
  const headOf = (i, b, o) => { C.pose(i, b * BEAT, null); const p = C.P[C.joints.Head]; o[0] = p[0]; o[1] = p[1] + .1; o[2] = p[2]; return o; };
  const set = (px, py, pz, tx, ty, tz, fov, roll = 0, focus = 0, ap = 0) => { cam.pos[0] = px; cam.pos[1] = py; cam.pos[2] = pz; cam.target[0] = tx; cam.target[1] = ty; cam.target[2] = tz; cam.fov = fov; cam.roll = roll; cam.focus = focus; cam.aperture = ap; };
  const cB = new Float64Array(6), dist = () => Math.hypot(cam.pos[0] - cam.target[0], cam.pos[1] - cam.target[1], cam.pos[2] - cam.target[2]);
  const SH = [
    // siluetas a contraluz, teleobjetivo a ras de césped
    [0, 4.5, (b, k) => { set(lerp(.55, .2, k), .34, 6.6, 0, 1.06, cB[2], 24, 0); cam.focus = dist() - 1; cam.aperture = .006; }],
    // zapatos pisando el césped
    [4.5, 7, (b, k) => { set(cB[0] + 1.75, .16, cB[2] + 1.55 + .15 * k, cB[0] + .1, .24, cB[2] + .35, 30, .02); cam.focus = 1.55; cam.aperture = .02; }],
    // los guantes y la placa justo antes de romper
    [7, 8, (b, k) => { set(cB[0] + lerp(.5, .3, k), 1.36, cB[2] + 2.05, cB[0], cB[1] + .14, cB[2] + .9, 30, -.03); cam.focus = 1.1; cam.aperture = .016; }],
    // rompe el tema: gran angular bajo, la cámara recula con ellos
    [8, 12, (b, k) => { const z = lerp(cB[2], -1.1, .25); set(lerp(-2.5, -1.7, k), lerp(.36, .5, k), z + lerp(4.9, 5.1, k), .05 + cB[0] * .3, 1.12, z + .7, 41, lerp(-.05, -.02, k)); }],
    // travelling lateral con las rodillas por turnos
    [12, 16, (b, k) => { set(cB[0] * .3 + 4.6, .8, cB[2] + lerp(1.5, .35, k), cB[0] * .3, 1.02, cB[2] + lerp(.5, .2, k), 38, .015); cam.focus = 4.2; cam.aperture = .008; }],
    // cenital del giro
    [16, 22, (b, k) => { const h = lerp(10.4, 7.8, smooth(0, 1, k)); cam.up = [Math.sin(k * -.7), 0, -Math.cos(k * -.7)]; set(cB[0] + .02, h, cB[2] + .3, cB[0], .6, cB[2] + .3, 36, 0); }],
    // cae la caja
    [22, 24.25, (b, k) => { set(-1.9, .62, cB[2] + 4.0, -.05, lerp(1.35, .85, smooth(.2, .6, k)), cB[2] + .5, 38, .04); }],
    // gafas con las torres reflejadas
    [24.25, 26, (b, k) => { headOf(1, 25.1, hp); const hd = C.D[C.joints.Head], a = Math.atan2(2 * (hd[0] * hd[2] + hd[3] * hd[1]), 1 - 2 * (hd[0] * hd[0] + hd[1] * hd[1])) - lerp(.7, .4, k), y = hp[1]; headOf(1, b, hp); const q = lerp(hp[1], y, .5); set(hp[0] + Math.sin(a) * .74, q, hp[2] + Math.cos(a) * .74, hp[0], q + .035, hp[2], 27, -.05); cam.focus = .64; cam.aperture = .018; }],
    // paso del pato a ras de suelo
    [26, 30, (b, k) => { set(cB[0] - 3.4, .42, cB[2] + lerp(2.4, 2.9, k), cB[0], .72, cB[2] + .55, 40, -.03); }],
    // ¡arriba!
    [30, 33, (b, k) => { set(2.25, lerp(.34, .26, k), cB[2] + 3.6, .1, lerp(.7, 1.62, smooth(.12, .5, k)), cB[2] + .5, 54, .05); }],
    // el maestro, con la caja botando detrás
    [33, 35, (b, k) => { headOf(6, Math.floor(b) + .5, hp); set(hp[0] - .75, 1.42, hp[2] + 2.0, lerp(hp[0], cB[0], .3), 1.52, hp[2], 36, -.02); cam.focus = 2.05; cam.aperture = .012; }],
    // grúa: el estadio a oscuras lleno de móviles
    [35, 36.5, (b, k) => { set(lerp(5.5, 6.6, k), lerp(3, 4, k), cB[2] + lerp(12.5, 14, k), 0, 1.75, cB[2] - 4, 27, 0); }],
    // saludo final y apagón
    [36.5, 60, (b, k) => { const q = smooth(36.5, 38, b); set(lerp(-.5, -.35, q), lerp(.85, .95, q), cB[2] + lerp(5.0, 4.5, q), 0, 1.32, cB[2] + .9, 36, .02); }],
  ];
  const map = short ? (t) => (t < 4 * BEAT * 2 ? t + 8 * BEAT : t - 8 * BEAT + 30 * BEAT) : (t) => t, dur = short ? 7 : 18;
  const shotAt = (b) => { let i = 0; while (i < SH.length - 1 && b >= SH[i + 1][0]) i++; return i; };
  function camera(t) {
    const b = map(clamp(t, 0, dur)) / BEAT, i = shotAt(b), [a, z, f] = SH[i]; C.coffin(b, cB); cam.up = undefined; f(b, clamp((b - a) / (z - a)), t); cam.shot = i;
    const w = i === 7 ? .0035 : i === 5 ? .012 : .014, hit = b > 8 ? Math.exp(-((b % 1) * 5)) * (i === 5 || i === 7 ? .002 : .008) : 0; cam.pos[0] += wobble(t * 1.1, 1) * w; cam.pos[1] += wobble(t * 1.3, 2) * w - hit; cam.target[0] += wobble(t * .9, 3) * w; cam.target[1] += wobble(t * 1.2, 4) * w - hit; return cam;
  }
  const shots = (short ? [[8, 12], [12, 16], [30, 33], [33, 60]] : SH).map(([a, z]) => ({ t0: a * BEAT, t1: Math.min(z * BEAT, 18), cam: camera }));

  // ---- fotograma ----
  let shotNow = -1; const qc = [0, 0, 0, 1], jm = m4(), off = m4(), amb = [0, 0, 0];
  const ax = [0, 0, 0], fp = [0, 0, 0], fq = [0, 0, 0], pulse = (b) => .5 + .5 * Math.cos(b * TAU);
  function update(t, dt, S) {
    if (saved) rig();
    const u = map(clamp(t, 0, dur)), b = u / BEAT, out = 1 - smooth(dur - .28, dur - .2, t);
    C.coffin(b, cb); quatM(bm, qMul(qMul(qAxis([0, 1, 0], cb[3]), qAxis([0, 0, 1], cb[5])), qAxis([1, 0, 0], cb[4])), [cb[0], cb[1], cb[2]]); box.dirty = true;
    for (let i = 0; i < N; i++) { C.pose(i, u, crews[MAN[i]].pose(slot[i])); if (i === 6) poseCane(b); } for (const c of crews) c.flush();
    // luces: a oscuras y a contraluz; el foco entra en el golpe
    const x = cb[0], z = cb[2], drop = smooth(7.96, 8.03, b), back = smooth(.25, 1.6, b), pre = 1 - smooth(7.4, 7.9, b) * (1 - drop), p = Math.pow(.5 + .5 * Math.cos(b * TAU), 3), hi = smooth(30.9, 31.4, b), close = shotAt(b) === 7;
    const cx = lerp(x, x * .5, .5), cz = z + (b > 30 ? .75 : .55); lights[0].target[0] = cx; lights[0].target[2] = cz; lights[0].on = drop * out * (1 + .14 * p); foc.c[0] = cx; foc.c[2] = cz; foc.c[1] = 1 + hi * .25;
    for (const i of [1, 2]) { lights[i].target[0] = cx; lights[i].target[2] = cz; lights[i].on = back * pre * out * lerp(.42, .7, drop); halos[i - 1].on = back * pre * out * lerp(1, .75, drop); }
    halos[2].on = drop * out; const sw = Math.sin(b * Math.PI / 2) * 2.6; lights[3].target[0] = cx - 1 + sw; lights[3].target[2] = cz; lights[4].target[0] = cx + 1 - sw; lights[4].target[2] = cz; lights[3].on = lights[4].on = drop * out * (.35 + .65 * p) * (close ? .3 : .8);
    const pl = lights[5], sh = shotAt(b); pl.pos[0] = cb[0] - 2.6; pl.pos[2] = cb[2] + 7; pl.target[0] = cb[0]; pl.target[1] = cb[1]; pl.target[2] = cb[2] + 1; pl.on = sh === 2 ? out * smooth(7, 7.2, b) : 0;
    const bk = [drop * .5, back * pre * lerp(.6, .2, drop), back * pre * lerp(.6, .2, drop), drop * (.2 + .5 * p) * .35, drop * (.2 + .5 * p) * .35]; beams.forEach((o, i) => { const l = lights[i]; aim(o, l.pos, l.target, i === 0 ? 3.4 : i < 3 ? 3 : 3.4); o.mat.u.uK = bk[i] * out * (close ? .3 : sh === 5 ? .15 : 1); o.mat.u.uT = u; o.visible = bk[i] > .001; });
    fan.forEach((o, i) => { const q = i - (FAN - 1) / 2, sw2 = Math.sin(b * Math.PI / 4 + (i % 2) * Math.PI) * .32 + q * .1, k = drop * out * (.35 + .65 * Math.pow(pulse(b + (i % 2) * .5), 2)); fp[0] = q * 7.5; fp[1] = .3; fp[2] = -31 + Math.abs(q) * .9; fq[0] = fp[0] + Math.sin(sw2) * 40; fq[1] = Math.cos(sw2) * 38; fq[2] = fp[2] + 7; aim(o, fp, fq, 1.15); o.mat.u.uK = k * .9 * (close ? .5 : 1); o.mat.u.uT = u; o.visible = k > .002; });
    const a = lerp(.0035, .011, drop) * out; amb[0] = a * .8; amb[1] = a * .95; amb[2] = a * 1.35; if (saved) { E.ambient = amb; E.envSpec = lerp(.05, .16, drop) * out; E.envDiff = lerp(.02, .05, drop) * out; }
    uni.uFlood = close ? 6 : 3.2; const kl = Math.hypot(K[0] - cx, K[1] - 1, K[2] - cz); for (const c of crews) { const q = c.mat.u; q.uFlood = uni.uFlood * drop * out; q.uKey[0] = (K[0] - cx) / kl; q.uKey[1] = (K[1] - 1) / kl; q.uKey[2] = (K[2] - cz) / kl; }
    petals.mat.u.uO[0] = x; petals.mat.u.uO[1] = z + .4; petals.mat.u.uA = smooth(7.9, 9, b); petals.visible = b > 7.8;
    if (phones) { phones.mat.u.uOn = smooth(1, 14, b) * 1.1 * out; phones.mat.u.uB = b; }
    if (saved && stadium) { screens.forEach((m, i) => { m.u.uGain = saved.gain[i] * out * lerp(.012, .3 + .22 * p, drop); }); stadium.boards?.show(drop > .5 ? 'dep' : null); }
    if (saved) E.post.exposure = LOOK.exposure * (sh === 5 ? .74 : 1);
    if (S) { S.lights = 0; S.hype = lerp(.15, .9, drop); }
    const s = shotAt(b); if (s !== shotNow) { shotNow = s; E.cut?.(); }
  }
  function poseCane(b) {                                                     // en el puño derecho; durante los giros da vueltas entre los dedos
    const h = C.joints['R Hand'], f = C.joints['R Finger2'], p = C.P[h], q = C.P[f], D = C.D[h], o = C.side[1]; const rv = (v) => { const [a, c, d, w] = D, tx = 2 * (c * v[2] - d * v[1]), ty = 2 * (d * v[0] - a * v[2]), tz = 2 * (a * v[1] - c * v[0]); return [v[0] + w * tx + c * tz - d * ty, v[1] + w * ty + d * tx - a * tz, v[2] + w * tz + a * ty - c * tx]; };
    const nn = rv(o.n0), kn = rv(o.kn), ff = rv(o.f0), tw = smooth(14, 16, b) * TAU * 2 + smooth(20, 22, b) * TAU * 2 + smooth(33, 34, b) * TAU, walk = 1 - smooth(7.6, 8.2, b), up = smooth(30.9, 31.4, b) * (1 - smooth(35.9, 36.3, b)), sg = Math.sign(p[0] - C.P[C.joints.Head][0]) || -1;
    // eje del bastón: por el hueco del puño (nudillos), más vertical al andar
    let ux = kn[0], uy = kn[1], uz = kn[2]; if (uy < 0 && walk > .5) { ux = -ux; uy = -uy; uz = -uz; } ax[0] = lerp(ux, .12, walk * .85); ax[1] = lerp(uy, 1, walk * .85); ax[2] = lerp(uz, .18, walk * .85); if (up) { ax[0] = lerp(ax[0], -sg * .3, up); ax[1] = lerp(ax[1], -1, up); ax[2] = lerp(ax[2], .1, up); } let l = Math.hypot(...ax); ax[0] /= l; ax[1] /= l; ax[2] /= l;
    if (tw) { const c = Math.cos(tw), s = Math.sin(tw), g = [ax[1] * nn[2] - ax[2] * nn[1], ax[2] * nn[0] - ax[0] * nn[2], ax[0] * nn[1] - ax[1] * nn[0]]; const d = nn[0] * ax[0] + nn[1] * ax[1] + nn[2] * ax[2]; for (let k = 0; k < 3; k++) ax[k] = ax[k] * c - g[k] * s + nn[k] * d * (1 - c); l = Math.hypot(...ax); for (let k = 0; k < 3; k++) ax[k] /= l; }
    const r = Math.abs(ax[1]) < .95 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; l = Math.hypot(...r); r[0] /= l; r[1] /= l; r[2] /= l; const e = [r[1] * ax[2] - r[2] * ax[1], r[2] * ax[0] - r[0] * ax[2], r[0] * ax[1] - r[1] * ax[0]];
    cm[0] = r[0]; cm[1] = r[1]; cm[2] = r[2]; cm[4] = ax[0]; cm[5] = ax[1]; cm[6] = ax[2]; cm[8] = e[0]; cm[9] = e[1]; cm[10] = e[2]; for (let k = 0; k < 3; k++) cm[12 + k] = p[k] + ff[k] * .085 + nn[k] * .032; cane.dirty = true;
  }
  root.visible = false;
  return { root, loser: lose ? { ...lose, country: ct || lose.country } : null, update, camera, shots, enter, leave, dur, lights, halos };
}
export default createDep;
