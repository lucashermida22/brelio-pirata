// Página para girar a Mati en 3D: /animations/selecciones/tools/ver-mati.html. Arrastrar gira, la rueda acerca, y con cada clic en «Pose» o «Colores» pasa a lo siguiente.
import { createEngine } from '../engine/index.js';
import { creaMati } from '../sagrada/mati3d.js';
import { REVEAL } from '../sagrada/mati3d-stand.js';
import { sphere } from '../engine/shapes.js';
import { m4, trs, clamp, lerp, smooth, hex, norm, sub, cross } from '../engine/math.js';

const POSE = [['planta', 'De pie'], ['heroe', 'Muleta al sol'], ['trio', 'La pose'], ['camina', 'Andando'], ['caida', 'Cayendo'], ['stand', 'Brazos abiertos'], ['poder', 'Todo el poder'], ['puños', '¡Mati Mati Mati!'], ['dedos', 'Dos dedos'], ['listo', '«Listo»']];
// nombre de paleta, texto y los dos colores del fondo
const COLOR = [['normal', 'Normal', '#f3d24a', '#f0a08a'], ['magenta', 'Magenta', '#f2a03c', '#e23a6a'], ['cian', 'Cian', '#3cc8d8', '#b083cf'], ['naranja', 'Naranja', '#f58a1c', '#7a4a86'], ['noche', 'Noche', '#3a2a8a', '#17123f'], ['sepia', 'Sepia', '#c79c58', '#b98c48']], ORO = ['#6a1f96', '#a8348f'];
const TAU = Math.PI * 2, $ = (id) => document.getElementById(id), c = $('c'), aviso = $('aviso');
const E = createEngine(c, { quality: 'high' }), mide = () => E.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
const V = { yaw: .45, alt: .06, dist: 5.2, cara: 0, solo: true }, S = { pose: 'planta', ant: null, t0: 0, color: 0, stand: false, careta: 1, show: -1 };
// el reveal, en segundos: careta fuera (REVEAL), el Stand sale detrás y la cámara se aleja para que quepa
const SHOW = { stand: [1.25, 2.9], lejos: [1.0, 2.7], grande: 3.4 }, GO = [[8, 16, 1], [78, 10, 1.2], [86, 44, .8], [4, 52, .7], [70, 66, .6]];
let t = 0, antes = 0, vYaw = .45, vAlt = .06, vDist = 5.2, vCara = 0;

const fondo = E.mat({ name: 'rayos', unlit: true, side: 'double', cast: false, uniforms: { uA: [0, 0, 0], uB: [0, 0, 0], uDer: [1, 0, 0], uArr: [0, 1, 0], uAde: [0, 0, 1] }, surf: `void surf(inout Surface s){ vec3 d=normalize(vWP-uCam); vec2 p=vec2(dot(d,uDer),dot(d,uArr))/max(dot(d,uAde),.05); float r=length(p),a=atan(p.y,p.x)*20./6.2832+uTime*.12,f=abs(fract(a)-.5)*2.,w=fwidth(a)*2.; vec3 c=mix(uB,uA,smoothstep(.5-w,.5+w,f)); vec2 q=mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/max(uRes.y*.011,5.); float g=length(fract(q)-.5),k=smoothstep(.25,1.05,r)*.62; c=mix(c,c*.62,1.-smoothstep(k-.08,k+.08,g)); s.albedo=c; }` });
const suelo = E.mat({ name: 'suelo', unlit: true, blend: 'alpha', cast: false, side: 'double', uniforms: { uB: [0, 0, 0], uPie: [0, 0, 0, 0] }, surf: `void surf(inout Surface s){ vec2 p=vWP.xz; float r=length(p); vec2 u=p-uPie.xy,v=p-uPie.zw; float m=1.-smoothstep(.10,.34,min(length(u),length(v))); float anillo=smoothstep(.02,.0,abs(r-1.32)-.012); s.albedo=mix(uB*.42,uB*.10,max(m,anillo)); s.alpha=max((1.-smoothstep(1.30,1.34,r))*.55,max(m*.9,anillo)); }` });

const boton = (caja, txt, fn, extra = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.className = extra; b.onclick = fn; caja.append(b); return b; }, fila = () => { const d = document.createElement('div'); $('nav').append(d); return d; };
const marca = () => { bPose.textContent = 'Pose: ' + (POSE.find((p) => p[0] === S.pose)?.[1] ?? 'El gigante') + ' ›'; bColor.textContent = 'Colores: ' + COLOR[S.color][1] + ' ›'; pulsa(bStand, S.stand); pulsa(bCara, V.cara > 0); pulsa(bCareta, !!S.careta); pulsa(bShow, S.show >= 0); }, pulsa = (b, ya) => { b.classList.toggle('ya', ya); b.setAttribute('aria-pressed', ya); };
const pon = (p) => { S.show = -1; S.ant = S.pose; S.tAnt = t - S.t0; S.pose = p; S.t0 = t; marca(); };
let bPose, bColor, bStand, bCara, bCareta, bShow, G, O;

function cuadro(ms) {
  requestAnimationFrame(cuadro); const dt = Math.min(.05, (ms - antes) / 1000); antes = ms; pinta(dt); E.frame(t);
}
function pinta(dt) {
  t += dt; if (V.solo) V.yaw += dt * .35; const s = 1 - Math.exp(-dt * 10); vYaw += (V.yaw - vYaw) * s; vAlt += (V.alt - vAlt) * s; vDist += (V.dist - vDist) * s; vCara += (V.cara - vCara) * s;
  const M = S.stand ? O : G, k = smooth(0, .32, t - S.t0), pal = S.stand ? ORO : COLOR[S.color].slice(2); if (O) O.set({ visible: S.stand }); G.set({ visible: !S.stand });
  if (S.show >= 0) { show(dt); return; } $('nav').classList.remove('calla'); G.poder(S.pose === 'poder' ? smooth(.1, .5, t - S.t0) : 0); G.careta(S.careta); G.look({ ojos: S.pose === 'poder' && !S.careta ? 1 : 0 }); O.poder(.8).nace(1); letras(0);
  if (k < 1 && S.ant) { M.pose(S.ant, 1, S.tAnt + t - S.t0); M.pose(S.pose, k, t - S.t0); } else M.pose(S.pose, 1, t - S.t0);
  M.set({ pos: [0, 0, 0], yaw: 0, scale: 1, visible: true }); if (!S.stand) M.paleta(COLOR[S.color][0]);
  escena(M, pal, vCara, vDist, 1.02);
}
function escena(M, pal, vCara, vDist, alto) {
  const cab = M.hueso('Head'), mira = [lerp(0, cab[12], vCara), lerp(alto, cab[13] - .05, vCara), lerp(0, cab[14] + .06, vCara)], d = lerp(vDist, vDist * .24, vCara), h = Math.cos(vAlt);
  E.cam.pos = [mira[0] + Math.sin(vYaw) * h * d, Math.max(.08, mira[1] + Math.sin(vAlt) * d), mira[2] + Math.cos(vYaw) * h * d]; E.cam.target = [mira[0], mira[1] - .10 * d * (1 - vCara) * .6, mira[2]]; E.cam.fov = innerWidth < innerHeight ? 44 : 30; E.cam.near = .05;
  const f = norm(sub(E.cam.target, E.cam.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f); fondo.u.uAde = f; fondo.u.uDer = r; fondo.u.uArr = u; const [cA, cB] = pal.map((q) => (typeof q === 'string' ? hex(q) : q)); fondo.u.uA = cA; fondo.u.uB = cB; suelo.u.uB = cB; if (S.show < 0) E.post.flash = null;
  const a = M.hueso('L Foot'), b = M.hueso('R Foot'), lejos = Math.min(a[13], b[13]) > .3 ? 99 : 0; suelo.u.uPie = [a[12] + lejos, a[14] + .06, b[12] + lejos, b[14] + .06];
  M.flush(E.cam); bola.visible = S.show < 0 && (S.pose === 'dedos' || S.pose === 'listo'); if (bola.visible) { const p = S.pose === 'dedos' ? M.pinza('R').map((v, j) => v + (j === 2 ? .1 : 0)) : M.palma('R', .11); bola.matrix = trs(m4(), p, [t, t * 1.6, 0], .11); }
}
function show(dt) {
  const w = S.show += dt; $('nav').classList.toggle('calla', w < SHOW.stand[1] + .9); const saca = smooth(REVEAL.tira[1] - .05, REVEAL.tira[1] + .12, w), l = smooth(...SHOW.lejos, w), sale = smooth(...SHOW.stand, w), cerca = 1 - l; G.set({ pos: [0, 0, 0], yaw: 0, visible: true }).paleta(['noche', 'normal', saca]).pose('reveal', 1, w);
  O.set({ pos: [0, -.02, -2.7], yaw: 0, scale: SHOW.grande, visible: w > SHOW.stand[0] }).pose('gigante', 1, w).nace(sale).poder(sale); if (w > SHOW.stand[0]) O.flush(E.cam);
  const A = COLOR[4], mez = (i) => hex(A[2 + i]).map((v, j) => lerp(v, hex(ORO[i])[j], saca)); escena(G, [0, 1].map(mez), cerca * .85, lerp(5.2, 19.5, l) * V.dist / 5.2, lerp(1.5, 3.7, l)); O.flush(E.cam);
  E.post.flash = [1, .95, .8, .6 * Math.exp(-Math.max(0, w - REVEAL.suelta) * 13) * (w > REVEAL.suelta ? 1 : 0)]; const tiembla = (smooth(.7, .8, w) - smooth(1.2, 3.2, w)) * .02 * lerp(1, 6, l); E.cam.target = E.cam.target.map((v, i) => v + Math.sin(w * (61 + i * 13)) * tiembla); letras(w > .85 ? 1 : 0);
}
const letras = (k) => { [...$('go').children].forEach((s, i) => { s.style.opacity = k; s.style.transform = `translate(${Math.sin(t * 9 + i * 2) * 5}px,${Math.cos(t * 11 + i) * 5}px) rotate(${-8 + i * 5}deg)`; }); };
// arrastrar, rueda y pellizco
const dedos = new Map(); let pellizco = 0;
c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); V.solo = false; $('guia').hidden = true; });
c.addEventListener('pointermove', (e) => { const a = dedos.get(e.pointerId); if (!a) return; if (dedos.size === 1) { V.yaw -= (e.clientX - a[0]) * .008; V.alt = clamp(V.alt + (e.clientY - a[1]) * .006, -.35, 1.3); } dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size === 2) { const [p, q] = [...dedos.values()], l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pellizco) V.dist = clamp(V.dist * pellizco / l, 1.6, 12); pellizco = l; } });
for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, (e) => { dedos.delete(e.pointerId); pellizco = 0; });
c.addEventListener('wheel', (e) => { e.preventDefault(); V.dist = clamp(V.dist * Math.exp(e.deltaY * .0012), 1.6, 12); }, { passive: false });
addEventListener('keydown', (e) => { const d = { ArrowLeft: -.25, ArrowRight: .25 }[e.key]; if (d) { V.yaw += d; V.solo = false; } });
addEventListener('resize', mide);

let bola;
try {
  mide(); const pack = await E.pack(new URL('../assets/players.pack', import.meta.url).href); G = await creaMati(E, { pack }); O = await creaMati(E, { pack, stand: true });
  bola = E.obj({ geo: E.geo(sphere(1, 32, 20)), mat: E.mat({ name: 'balón', unlit: true, surf: `void surf(inout Surface s){ vec3 p=normalize(vOP); float d=0.; const float g=1.618; for(int i=0;i<12;i++){ float a=(i&1)==0?1.:-1.,b=(i&2)==0?g:-g; vec3 v=normalize(i<4?vec3(0.,a,b):i<8?vec3(a,b,0.):vec3(b,0.,a)); d=max(d,dot(p,v)); } float l=dot(normalize(vN),normalize(vec3(-.5,.75,.6))); vec3 c=mix(vec3(.62,.60,.72),vec3(1.),step(.05,l)); c=mix(c,vec3(.02,.02,.04),step(.945,d)); s.albedo=mix(c,vec3(.02,.01,.03),step(dot(normalize(vN),normalize(uCam-vWP)),.22)); }` }) });
  const disco = E.obj({ geo: E.geo({ position: new Float32Array([-1.5, 0, -1.5, 1.5, 0, -1.5, -1.5, 0, 1.5, 1.5, 0, 1.5]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array(8), index: new Uint32Array([0, 2, 1, 1, 2, 3]) }), mat: suelo, order: -5 });
  E.scene.add(E.obj({ geo: E.geo(sphere(60, 32, 20)), cull: false, mat: fondo }), disco, G.root, O.root, bola);
  E.lights = []; E.points = []; E.halos = []; E.fog.density = 0; Object.assign(E.post, { exposure: 1, bloom: .02, streak: 0, vignette: .1, grain: 0, ca: 0, shutter: 0 });
  const f0 = fila(), f3 = fila();
  bShow = boton(f0, '¡Que se quite la careta!', () => { S.stand = false; S.show = 0; S.careta = 0; V.cara = 0; V.solo = false; V.yaw = Math.round(V.yaw / TAU) * TAU + .12; V.alt = -.02; V.dist = 5.2; marca(); }, 'gordo'); for (const [x, y, k] of GO) { const g = document.createElement('span'); g.textContent = 'ゴ'; g.style.cssText = `left:${x}%;top:${y}%;font-size:clamp(${40 * k}px,${9 * k}vw,${130 * k}px)`; $('go').append(g); }
  bPose = boton(f3, '', () => pon(POSE[S.show >= 0 ? 0 : (POSE.findIndex((p) => p[0] === S.pose) + 1) % POSE.length][0]));
  bColor = boton(f3, '', () => { if (S.stand || S.show >= 0) { S.stand = false; pon('planta'); } else S.color = (S.color + 1) % COLOR.length; marca(); });
  bStand = boton(f3, 'Su Stand dorado', () => { S.stand = !S.stand; pon(S.stand ? 'gigante' : 'planta'); }); bCara = boton(f3, 'Ver la cara', () => { V.cara = V.cara ? 0 : 1; V.solo = false; if (V.cara) { V.yaw = Math.round(V.yaw / (2 * Math.PI)) * 2 * Math.PI + .2; V.alt = .02; V.dist = 5.2; } marca(); });
  bCareta = boton(f3, 'Careta', () => { S.careta = S.careta ? 0 : 1; if (S.show >= 0) pon('planta'); marca(); });

  marca(); pinta(0); await E.calienta(E.scene, { tope: 20000 }); window.VER = { E, S, V, G, O, pon, foto: (o, n = 4) => { Object.assign(V, o); vYaw = V.yaw; vAlt = V.alt; vDist = V.dist; vCara = V.cara; pinta(o.dt ?? 0); E.still(t, n); } };
  aviso.hidden = true; if (!new URLSearchParams(location.search).has('quieto')) { antes = performance.now(); requestAnimationFrame(cuadro); }
} catch (e) { aviso.textContent = 'No ha podido arrancar: ' + e.message; console.error(e); }
