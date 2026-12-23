// La entrada de Mati con la chuleta, con el motor de «Noche de Selecciones» y su modelo 3D. Los tiempos los sigue el sonido (tools/chuleta_sonido.py).
import { cadencia } from '../versus/cadencia.js';
import { createEngine } from '../../animations/selecciones/engine/index.js';
import { creaMati, POSES } from '../../animations/selecciones/sagrada/mati3d.js';
import { createCalidad } from '../../animations/selecciones/calidad.js';
import { m4, mulM, trs, clamp, lerp, smooth, hex, norm, sub, cross } from '../../animations/selecciones/engine/math.js';
import { sphere } from '../../animations/selecciones/engine/shapes.js';
import { urlOf } from '../media.js';
import { creaMesa } from './pulso-mesa.js';

export const FICHEROS = [new URL('../../animations/selecciones/assets/mati3d.pack', import.meta.url).href, new URL('../../animations/selecciones/assets/mati3d-ropa.pack', import.meta.url).href, new URL('../../animations/selecciones/assets/mati3d-cara.webp', import.meta.url).href, new URL('../../animations/selecciones/assets/players.pack', import.meta.url).href];
export const GUION = { suelo: .55, careta: 1.0, baraja: 2.4, lanza: 3.45, coloca: 3.5, fin: 4.6 };
// nombre de paleta de Mati → los dos colores del fondo
export const TONOS = { normal: ['#f3d24a', '#f0a08a'], cian: ['#3cc8d8', '#b083cf'], magenta: ['#f2a03c', '#e23a6a'], naranja: ['#f58a1c', '#7a4a86'], noche: ['#3a2a8a', '#17123f'] };

// las dos poses que solo usa la chuleta: enseña el abanico de cartas y lo lanza hacia la cámara
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
POSES.baraja = { mul: [.04, 1, .05], suelo: true, f(P, t) { const r = .008 * Math.sin(t * 2.4); P.clip('idle', 0); P.gira('Spine', X, -.06).gira('Spine1', Y, .22).gira('Spine1', X, -.10 - r).gira('Head', Y, -.24).gira('Head', X, .10); P.alcanza('L', [.44, 1.13, .10], [.7, -.1, -.8]).agarra('L', [.04, 1, .05]); P.alcanza('R', [-.40, 1.50 + r, .50], [-1, -.7, -.1]); P.palma('R', [-.10, .55, 1], [1, -.1, .1]); P.puño('R', 1, [.42, .8, .95, 1.05], .55); } };
POSES.lanza = { mul: [.04, 1, .05], suelo: true, f(P) { P.clip('idle', 0); P.gira('Spine', Y, .20).gira('Spine1', Y, .34).gira('Spine1', X, .10).gira('Spine1', Z, -.06).gira('Head', Y, -.42); P.alcanza('L', [.46, 1.13, .02], [.7, -.1, -.8]).agarra('L', [.04, 1, .05]); P.alcanza('R', [.16, 1.52, .80], [-1, -.2, .1]); P.palma('R', [.7, .15, 1], [.3, -1, .1]); P.puño('R', 1, [.05, .08, .12, .18], .1); } };

const NUM = ['I', 'II', 'III', 'IV', '?'], TINTA = '#14081c';
function naipe(i, foto) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), col = ['#f3d24a', '#3cc8d8', '#ff6fb5', '#f58a1c', '#6a26c0'][i]; c.width = 256; c.height = 384;
  g.fillStyle = TINTA; g.fillRect(0, 0, 256, 384); g.fillStyle = '#fdf0cf'; g.fillRect(12, 12, 232, 360); g.fillStyle = col; g.fillRect(24, 24, 208, 336); g.save(); g.beginPath(); g.rect(24, 24, 208, 336); g.clip(); g.translate(128, 192);
  g.fillStyle = '#ffffff55'; for (let k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(-34, -300); g.lineTo(34, -300); g.fill(); } g.restore();
  g.lineWidth = 8; g.strokeStyle = TINTA; g.strokeRect(24, 24, 208, 336); g.beginPath(); g.arc(128, 172, 82, 0, 7); g.save(); g.fillStyle = '#fdf0cf'; g.fill(); g.clip(); if (foto) g.drawImage(foto, 205, 0, 185, 185, 128 - 82, 172 - 82, 164, 164); g.restore(); g.stroke();
  g.font = '92px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeText(NUM[i], 128, 342); g.fillStyle = '#fff'; g.fillText(NUM[i], 128, 342); return c;
}

// Monta la escena. alMesa(): Mati ya se ha quitado la careta y toca pulso (solo con `pulso`). alLanzar(x, y): las cartas salen de la mano, en ese punto de la pantalla (px CSS). alAcabar(): Mati ya está en su sitio
export async function crea(canvas, { mob, pulso, alMesa, alLanzar, alAcabar }) {
  const E = createEngine(canvas, { quality: mob ? 'low' : 'high', maxPixels: mob ? 1280 * 800 : 2560 * 1440 }), foto = new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = urlOf('mati/hero.jpg'); });
  let vivo = true, raf = 0; const mide = () => E.resize(innerWidth, innerHeight); mide(); E.setScale(Math.min(1, Math.sqrt((mob ? 900 * 600 : 1920 * 1080) / (canvas.width * canvas.height)))); const calidad = createCalidad(E, mob ? E.scale : 1);
  let G, mesa = null; try { G = await creaMati(E); if (pulso) mesa = await creaMesa(E, G); } catch (e) { E.dispose(); throw e; }
  const im = await foto, parar = () => { vivo = false; cancelAnimationFrame(raf); removeEventListener('resize', mide); E.dispose(); };

  const fondo = E.mat({ name: 'chuleta fondo', unlit: true, side: 'double', cast: false, uniforms: { uA: [0, 0, 0], uB: [0, 0, 0], uDer: [1, 0, 0], uArr: [0, 1, 0], uAde: [0, 0, 1], uFoco: [0, 0], uCae: 0 }, surf: `void surf(inout Surface s){ vec3 d=normalize(vWP-uCam); vec2 q=vec2(dot(d,uDer),dot(d,uArr))/max(dot(d,uAde),.05),p=q-uFoco; float r=length(p),a=atan(p.y,p.x)*20./6.2832+uTime*.12,f=abs(fract(a)-.5)*2.,w=fwidth(a)*2.; vec3 c=mix(uB,uA,smoothstep(.5-w,.5+w,f));
 float x=q.x*110.,n=fract(sin(floor(x)*91.7)*4375.5),h=fract(q.y*(.7+n)-uTime*(5.+n*4.)+n*7.),l=step(.45,n)*smoothstep(.5,.3,abs(fract(x)-.5))*step(h,.6); c=mix(c,mix(uB*.35,vec3(1.),l*.9),uCae);
 vec2 g=mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/max(uRes.y*.011,5.); float k=smoothstep(.25,1.05,r)*.62,t=length(fract(g)-.5); c=mix(c,c*.62,1.-smoothstep(k-.08,k+.08,t)); s.albedo=c; }` });
  const suelo = E.mat({ name: 'chuleta suelo', unlit: true, blend: 'alpha', cast: false, side: 'double', uniforms: { uB: [0, 0, 0], uPie: [0, 0, 0, 0], uOnda: 0 }, surf: `void surf(inout Surface s){ vec2 p=vWP.xz; float r=length(p); float m=1.-smoothstep(.10,.34,min(length(p-uPie.xy),length(p-uPie.zw))); float o=uOnda*3.4,b=(1.-uOnda)*.5; float onda=smoothstep(b+.02,b-.02,abs(r-o))*step(.001,uOnda)*step(uOnda,.999); float base=1.-smoothstep(1.30,1.34,r); s.albedo=mix(uB*.30,vec3(1.),onda); s.alpha=max(max(base*.5,m*.9*base),onda); }` });
  const R = 3.5, disco = E.obj({ geo: E.geo({ position: new Float32Array([-R, 0, -R, R, 0, -R, -R, 0, R, R, 0, R]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array(8), index: new Uint32Array([0, 2, 1, 1, 2, 3]) }), mat: suelo, order: -5 });
  // abanico: cinco naipes de 17 × 26 cm, girados alrededor del punto por donde los sujeta
  const W = .17, H = .255, hoja = E.geo({ position: new Float32Array([-W / 2, 0, 0, W / 2, 0, 0, -W / 2, H, 0, W / 2, H, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]), index: new Uint32Array([0, 1, 2, 1, 3, 2]) });
  const mazo = E.group(), naipes = NUM.map((_, i) => { const o = E.obj({ geo: hoja, bounds: [0, H / 2, 0, .2], mat: E.mat({ name: 'chuleta naipe', unlit: true, side: 'double', cast: false, uniforms: { uNaipe: E.tex(naipe(i, im), { srgb: true, wrap: 'clamp' }) }, surf: 'void surf(inout Surface s){ gDir=1.; s.albedo=texture(uNaipe,vUV).rgb*1.15; }' }) }); mazo.add(o); return o; });
  E.scene.add(E.obj({ geo: E.geo(sphere(60, 32, 20)), cull: false, mat: fondo }), disco, G.root, mazo);
  E.lights = []; E.points = []; E.halos = []; E.fog.density = 0; Object.assign(E.post, { exposure: 1, bloom: .02, streak: 0, vignette: .1, grain: 0, ca: 0, shutter: 0 });

  let t = 0, plano = -1, lanzado = false, acabado = false, tono = ['normal', 'normal'], tk = 1, rt = 0, conPulso = false, pausa = false, pelea = null; const Q = GUION;      // pelea(dt) → cómo va el pulso, en cada fotograma (pulso.js)
  const alto = () => innerWidth < 900;      // en vertical, Mati va arriba y las cartas, debajo
  // planos: desde dónde se mira, qué, con qué lente y en qué punto de la pantalla (−1…1) cae lo que se mira
  const cae = () => ({ yaw: .30, alt: -.10, d: alto() ? 7.6 : 6.0, m: [0, 1.25, 0], s: [0, 0] });
  const cara = () => ({ yaw: .14, alt: -.03, d: alto() ? 3.2 : 2.1, m: [0, 1.62, 0], s: [0, 0] });
  const mano = () => ({ yaw: -.16, alt: -.10, d: alto() ? 3.6 : 2.7, m: [-.12, 1.52, .1], s: [0, 0] });
  const sitio = () => (alto() ? { yaw: .12, alt: -.02, d: 5.2, m: [0, 1.58, 0], s: [0, .58] } : { yaw: .10, alt: .02, d: 5.9, m: [0, 1.08, 0], s: [Math.max(-.67, -1 + .60 / (innerWidth / innerHeight)), 0] });
  const mezcla = (a, b, k) => ({ yaw: lerp(a.yaw, b.yaw, k), alt: lerp(a.alt, b.alt, k), d: lerp(a.d, b.d, k), m: a.m.map((v, i) => lerp(v, b.m[i], k)), s: a.s.map((v, i) => lerp(v, b.s[i], k)) });
  function mira(p, tiembla) {
    const h = Math.cos(p.alt), c = E.cam, dir = [Math.sin(p.yaw) * h, Math.sin(p.alt), Math.cos(p.yaw) * h], f = dir.map((v) => -v), r = norm(cross(f, [0, 1, 0])), u = cross(r, f); c.fov = 30; c.near = .05; const T = Math.tan(c.fov * Math.PI / 360), a = innerWidth / innerHeight, v = [0, 1, 2].map((i) => -r[i] * p.s[0] * T * a * p.d - u[i] * p.s[1] * T * p.d + Math.sin(t * (61 + i * 13)) * tiembla);
    c.target = p.m.map((q, i) => q + v[i]); c.pos = c.target.map((q, i) => q + dir[i] * p.d); c.pos[1] = Math.max(.04, c.pos[1]); c.roll = 0; mide_(p.s[0] * T * a, p.s[1] * T);
  }
  function mide_(fx, fy) {      // el fondo se dibuja con los ejes de la cámara
    const c = E.cam, F = norm(sub(c.target, c.pos)), D = norm(cross(F, [0, 1, 0])); fondo.u.uAde = F; fondo.u.uDer = D; fondo.u.uArr = cross(D, F); fondo.u.uFoco = [fx, fy];
  }
  const enPantalla = (p) => { const m = E.viewProj, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5, .5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5]; };
  // el pulso: manda pulso.js, aquí solo se dibuja
  function enMesa(dt) {
    t += dt; const j = pelea(dt); if (!j || !pelea) return; disco.visible = mazo.visible = false; E.cam.roll = mesa.cuadro(t, dt, j).roll; mide_(0, .05);
    const col = j.bis ? 'magenta' : 'normal'; G.paleta(col); fondo.u.uA = hex(TONOS[col][0]); fondo.u.uB = hex(TONOS[col][1]); fondo.u.uCae = j.gana ? 0 : Math.min(.3, j.golpe * .12); E.post.flash = [1, .95, .8, j.flash]; G.flush(E.cam);
  }
  async function preparaMesa() { mesa ||= await creaMesa(E, G); if (!vivo) return; pausa = true; pelea = () => ({ x: 0, golpe: 0, flash: 0 }); coloca(0); await E.calienta(E.scene, { tope: 2500 }); pelea = null; pausa = false; if (vivo) recoge(); }
  function recoge() { pelea = null; mesa.esconde(); disco.visible = true; plano = -1; }
  function coloca(dt) {
    if (pelea) return enMesa(dt); if (conPulso && t + dt >= Q.baraja) { conPulso = false; t = Q.baraja; E.cut(); alMesa(); if (pelea) return enMesa(0); }
    t += dt; const n = t < Q.careta - .05 ? 0 : t < Q.baraja ? 1 : 2; if (n !== plano) { plano = n; E.cut(); }
    const c = clamp(t / Q.suelo), aire = t < Q.suelo, y = aire ? 7.5 * (1 - c * c) : 0, tr = t - Q.careta, golpe = (a, k) => (t > a ? Math.exp(-(t - a) * k) : 0);
    let pal = 'noche', sube = 1; G.set({ pos: [0, y, 0], yaw: 0, visible: true });
    if (aire) { G.careta(1); G.poder(0); G.pose('caida', 1, t); }
    else if (t < Q.careta) { G.careta(1); G.poder(0); G.pose('caida', 1, Q.suelo); G.pose('planta', smooth(0, .22, t - Q.suelo), t); }
    else if (t < Q.baraja) { G.pose('reveal', 1, tr); sube = smooth(.70, .85, tr); }
    else { G.careta(0); G.look({ ojos: 0 }); G.poder(.85); const l = 1 - (1 - clamp((t - Q.lanza) / .16)) ** 2, s = smooth(Q.coloca + .35, Q.fin, t); if (l < 1) { G.pose('poder', 1, tr); G.pose('baraja', smooth(0, .22, t - Q.baraja), t); } if (l > 0) { G.pose('lanza', l, t); } if (s > 0) G.pose('trio', s, t); pal = null; }
    // colores: del azul de noche a los de siempre al quitarse la careta; después, los de la carta que se esté mirando
    tk = Math.min(1, tk + dt * 5); const A = TONOS[tono[0]], B = TONOS[tono[1]], mz = (i, a, b, k) => hex(a[i]).map((v, j) => lerp(v, hex(b[i])[j], k)); if (pal) { G.paleta(['noche', 'normal', t < Q.careta ? 0 : sube]); const k = t < Q.careta ? 0 : sube; fondo.u.uA = mz(0, TONOS.noche, TONOS.normal, k); fondo.u.uB = mz(1, TONOS.noche, TONOS.normal, k); } else { G.paleta([tono[0], tono[1], tk]); fondo.u.uA = mz(0, A, B, tk); fondo.u.uB = mz(1, A, B, tk); }
    suelo.u.uB = fondo.u.uB; fondo.u.uCae = aire ? 1 : golpe(Q.suelo, 14); suelo.u.uOnda = aire ? 0 : clamp((t - Q.suelo) / .5) ** .6;
    const p = plano === 0 ? { ...cae(), m: [0, 1.25 + y * .86, 0] } : plano === 1 ? mezcla(cara(), { ...cara(), d: cara().d * 1.12 }, smooth(.6, 1.4, tr)) : mezcla(mezcla(mano(), { ...mano(), d: mano().d * .92 }, smooth(Q.baraja, Q.lanza, t)), sitio(), smooth(Q.coloca, Q.fin, t)); mira(p, .07 * golpe(Q.suelo, 6) + .03 * golpe(Q.careta + .77, 5) + .03 * golpe(Q.lanza + .05, 8));
    const a = G.hueso('L Foot'), b = G.hueso('R Foot'); suelo.u.uPie = aire ? [99, 99, 99, 99] : [a[12], a[14] + .06, b[12], b[14] + .06];
    // el abanico: se abre en la mano, siempre de cara a la cámara
    mazo.visible = t >= Q.baraja && t < Q.lanza + .10; if (mazo.visible) { const q = G.pinza('R'), z = norm(sub(E.cam.pos, q)), x = norm(cross([0, 1, 0], z)), yy = cross(z, x), M = m4(); M.set([...x, 0, ...yy, 0, ...z, 0, ...q, 1]); const ab = smooth(.12, .5, t - Q.baraja), sale = smooth(.02, .14, t - Q.baraja); naipes.forEach((o, i) => { const g = (2 - i) * .27 * ab + .12, e = Math.max(.01, sale); o.matrix = mulM(m4(), M, mulM(m4(), trs(m4(), [0, 0, .03 + i * .004], [0, 0, g], e), trs(m4(), [0, -.035, 0], [0, 0, 0], 1))); }); }
    E.post.flash = [1, .95, .8, Math.min(.85, .8 * golpe(Q.suelo, 12) + .6 * golpe(Q.careta + .77, 13) + .32 * golpe(Q.lanza + .06, 12))]; G.flush(E.cam);
    if (!lanzado && t >= Q.lanza + .08) { lanzado = true; rt = 1; } if (!acabado && t >= Q.fin) { acabado = true; alAcabar(); }
  }
  const toca = cadencia(); let antes = 0; const cuadro = (ms) => { if (!vivo) return; raf = requestAnimationFrame(cuadro); if (document.hidden || pausa) { antes = 0; return; } if (!toca(ms)) return; const real = antes ? ms - antes : 16; antes = ms; calidad(real - toca.sobra, E.cortes); pinta(Math.min(.05, real / 1000)); };
  const pinta = (dt) => { coloca(dt); E.frame(t); if (rt) { rt = 0; const [x, y] = enPantalla(G.pinza('R')); alLanzar(clamp(x, .1, .9) * innerWidth, clamp(y, .1, .9) * innerHeight); } };
  addEventListener('resize', mide); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); if (vivo) { vivo = false; canvas.hidden = true; if (!lanzado) alLanzar(innerWidth / 2, innerHeight / 2); if (!acabado) alAcabar(); } });
  // un fotograma de cada plano, para que lo que falte por preparar no dé el tirón a media entrada
  for (const q of [0, Q.careta + .9, Q.baraja + .5]) { t = q; coloca(0); await E.calienta(E.scene, { tope: 2500 }); if (!vivo) return null; } t = 0; plano = -1; lanzado = acabado = false; rt = 0;
  if (pulso) { await preparaMesa(); if (!vivo) return null; }
  return {
    // con pulso, la entrada se para al quitarse la careta y avisa con alMesa; sin él, sigue hasta dar las cartas
    arranca(desde = 0) { t = desde; conPulso = pulso; pinta(0); raf = requestAnimationFrame(cuadro); },
    pelea(fn) { pelea = fn; plano = -1; lanzado = acabado = false; E.cut(); },
    async mesa() { await preparaMesa(); return vivo; },      // para la revancha, si se entró sin pulso
    get enPulso() { return !!pelea; },
    premia() { recoge(); t = Q.baraja; E.cut(); },
    adelanta() { if (!conPulso) return false; t = Q.baraja - .001; return true; },      // directo al pulso, si queda por jugar
    salta() { conPulso = false; if (pelea) recoge(); if (t < Q.fin) { t = Q.fin; plano = 2; E.cut(); } },
    tono(n) { if (n === tono[1]) return; tono = [tk > .5 ? tono[1] : tono[0], n]; tk = 0; },
    foto(s) { cancelAnimationFrame(raf); vivo = true; plano = -1; t = s; coloca(0); E.still(t, 6); if (rt) pinta(0); },      // para las pruebas
    paso(dt) { coloca(dt); }, falta: mesa?.falta, foto2() { cancelAnimationFrame(raf); E.still(t, 4); },      // para las pruebas
    dispose: parar,
  };
}
