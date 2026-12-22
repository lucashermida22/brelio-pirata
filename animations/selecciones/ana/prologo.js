// El comienzo del especial de Ana: sale al campo como los demás del grupo, con su rótulo de meme, su careta y la señera de capa… hasta que tiembla el suelo.
// Cuerpo genérico de Rocketbox (tools/ana_persona.py). La cara es su foto, tal cual, en una careta de cartón plana; sin foto, una careta con las cuatro barras.
//   const N = await buildPrologo(E, { people, foto, url, capa })
//   N.paso(u, { ojo, rey })   ojo: dónde está la cámara · rey: dónde está el caballo ([x, y, z]), para que mire
//   N.cabeza()                centro de su careta en el mundo, para el foco
//   N.celebra(t, pos, yaw)    otra vez en pie, animando (para el final)
//   N.fuera()                 quita el rótulo y la esconde
import '../memes/memes.css';
import { m4, clamp, lerp, smooth } from '../engine/math.js';
import { grid } from '../engine/shapes.js';
import { posador } from '../memes/cuerpos.js';
import { careta, alHueso, mueve } from '../secretos/lucas-cosas.js';

const FOTO = '';                       // si algún día hay un fichero suyo en media/, su ruta (p. ej. 'jugadores/ana.jpg'); manda sobre la de la app
const NOMBRE = /(^|\s)(ana|nana|xiovni)(\s|$)/i, SITIO = [10, 0, 0];
const TP = { gira: .92, grito: 1.2, poder: 2.35, calla: 4, tiembla: 4.3, corte: 4.7, agacha: 6.75, fin: 9.4 };
const U = { p: new URL('../assets/ana-persona.pack', import.meta.url).href, c: new URL('../assets/ana-persona-c.webp', import.meta.url).href, n: new URL('../assets/ana-persona-n.webp', import.meta.url).href };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
const imagen = (src) => new Promise((r) => { if (!src) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

const PIEL = `void surf(inout Surface s){ int k=int(vCol.r*2.55+.5); vec3 a=texture(uMap,vUV).rgb; s.albedo=a; s.ao=1.; float piel=smoothstep(1.12,1.32,a.r/max(a.g,.004))*smoothstep(1.02,1.18,a.g/max(a.b,.004))*smoothstep(.03,.10,a.r); if(k==2||vOP.y<.95) piel=0.;
 s.sss=.5*piel; s.rough=mix(.8,.47,piel); s.sheen=(1.-piel)*.3; if(k==2){ s.sheen=.35; s.rough=.46; } }`;
const CARTON = `void surf(inout Surface s){ s.ao=1.; if(vCol.r>.5){ vec3 c=mix(texture(uF,vUV).rgb,vec3(.82),smoothstep(.925,.94,vCol.g)); s.albedo=c; s.emissive=c*.10; s.rough=.55; } else { s.albedo=vec3(.42,.27,.145)*(.8+.4*noise(vOP*240.)); s.rough=.92; } }`;
// telas: se calculan enteras en la tarjeta a partir de los hombros o de la mano
const TELA = (f) => ({
  vert: `vec3 tela(vec2 q){ ${f} }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 q=aPos.xy; vec3 a=tela(q),b=tela(q+vec2(.012,0.)),c=tela(q+vec2(0.,.012)); P=a; vec3 n=cross(c-a,b-a); float l=length(n); N=l>1e-9?n/l:vec3(0.,0.,1.); uv=q; }`,
});
const CAPA = TELA(`float x=q.x,v=q.y,w=mix(.185,.60,smoothstep(0.,.5,v)),z=.085+.10*smoothstep(0.,.25,v)+uV.x*v*v*.85; vec3 X=uR-uL; float h=length(X); X/=max(h,1e-4); vec3 M=(uL+uR)*.5;
 z+=v*(.050*sin(x*8.5+1.3)+.022*sin(x*17.+v*3.))+v*uV.y*(.075*sin(v*5.2-uV.z*7.1+x*2.3)+.045*sin(v*9.-uV.z*10.7-x*4.1)); z-=.13*x*x*smoothstep(.16,0.,v);
 vec3 p=M+X*(x*w+v*uV.y*.05*sin(v*4.-uV.z*5.3))+uB*z+vec3(0.,.065-.03*x*x-1.24*v*(1.-.30*uV.x*v),0.); float bajo=max(0.,.03-p.y); p.y=max(p.y,.03+.012*sin(x*20.+v*13.)); return p+uB*bajo*.8;`);
const PANO = TELA(`float s=q.x,w=q.y*s,a=uG.x-s*1.25; vec3 r=vec3(cos(a),0.,sin(a)),g=uM+r*(.04+.60*s)+vec3(0.,.07+.045*sin(s*7.-uG.x*2.)-.10*s*s+w*.16,0.)+vec3(-r.z,0.,r.x)*w*.20,c=uM+vec3(w*.24+.02*sin(s*6.+uG.z*3.),-.05-.55*s,.05*sin(w*9.+uG.z*2.)*s+.03); return mix(c,g,uG.y);`);
const S_CAPA = `void surf(inout Surface s){ float f=(vUV.x*.5+.5)*9.,k=mod(floor(f),2.),b=fract(f); vec3 c=k>.5?vec3(.56,.012,.022):vec3(.93,.52,.018); float t=sin(vUV.x*900.)*sin(vUV.y*1300.); s.albedo=c*(.93+.07*t); s.rough=.72; s.sheen=.5; s.sss=.35; s.ao=1.; if(!gl_FrontFacing) s.albedo*=.8; }`;
const S_PANO = `void surf(inout Surface s){ vec2 g=vec2(vUV.x,vUV.y*vUV.x*.8)*11.,c=step(.5,fract(g)); float n=(c.x+c.y)*.5; s.albedo=mix(vec3(.50,.010,.016),vec3(.010,.009,.010),n); s.rough=.85; s.sheen=.5; s.ao=1.; }`;

function dibuja(cv, im, emoji) {        // la foto, tal cual y al cuadrado; sin foto, careta de peña
  const g = cv.getContext('2d'), S = cv.width, w = im?.naturalWidth || im?.width, h = im?.naturalHeight || im?.height; g.imageSmoothingQuality = 'high';
  if (w) { const k = Math.min(w, h); g.drawImage(im, (w - k) / 2, (h - k) * .35, k, k, 0, 0, S, S); return; }
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#c60b2a' : '#f8c630'; g.fillRect(S * (.1 + i * .8 / 9), 0, S * .8 / 9 + 1, S); }
  g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(S / 2, S * .43, S * .30, 0, 7); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222'; g.font = `${Math.round(S * .46)}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.fillText(emoji, S / 2, S * .455);
  g.font = `italic 400 ${Math.round(S * .19)}px Anton,Impact,"Arial Black",sans-serif`; g.lineJoin = 'round'; g.lineWidth = S * .045; g.strokeStyle = '#120612'; g.strokeText('ANA', S / 2, S * .83); g.fillStyle = '#ffe14d'; g.fillText('ANA', S / 2, S * .83);
}

export async function buildPrologo(E, { people = [], foto = () => null, url = null, capa = null } = {}) {
  const ficha = people.find((p) => NOMBRE.test(p.name || '')), [P, c, n, im] = await Promise.all([E.pack(U.p), bmp(U.c), bmp(U.n), (async () => (FOTO && url && await imagen(url(FOTO))) || ficha?.photo || await imagen(ficha?.photoUrl || foto(ficha?.name || 'Ana') || foto('Nana')))()]);
  const root = E.group(), cv = document.createElement('canvas'); cv.width = cv.height = 512; dibuja(cv, im, ficha?.emoji || '😎');
  const K = 1.12, molde = mueve(careta(), [0, 1.592 - K * 1.628, .108 - K * .178], [0, 0, 0], K);
  const piel = E.mat({ name: 'ana', side: 'double', alphaTest: .45, map: E.tex(c, { wrap: 'clamp' }), normalMap: E.tex(n, { srgb: false, wrap: 'clamp' }), surf: PIEL }), carton = E.mat({ name: 'careta de Ana', uniforms: { uF: E.tex(cv, { wrap: 'clamp' }) }, surf: CARTON });
  const C = E.crew(P, { count: 1, live: true, meshes: [{ geo: 'cuerpo', mat: piel }, { geo: alHueso(molde, P, 'Head'), mat: carton }] }); root.add(C); const B = posador(P, C.pose(0));
  const plano = (nx, ny, x0) => { const g = grid(nx, ny, (a, b) => [lerp(x0, 1, a), x0 ? b : b * 2 - 1, 0]); return g; };
  const uC = { uL: [0, 0, 0], uR: [0, 0, 0], uB: [0, 0, -1], uV: [0, 1, 0] }, uP = { uM: [0, 0, 0], uG: [0, 1, 0] }, sitio = [0, 1, 0, 60];
  const bandera = E.obj({ geo: E.geo(plano(44, 40, -1)), mat: E.mat({ name: 'señera', side: 'double', uniforms: uC, ...CAPA, surf: S_CAPA }), bounds: sitio }), pano = E.obj({ geo: E.geo(plano(26, 12, 0)), mat: E.mat({ name: 'cachirulo', side: 'double', uniforms: uP, ...PANO, surf: S_PANO }), bounds: sitio }); root.add(bandera, pano);

  const M = m4(), hombro = [m4(), m4()], cab = [SITIO[0], 1.6, SITIO[2]], st = { pos: [...SITIO], yaw: 0, visible: true }; let grito = null, poder = null;
  // coloca el cuerpo ya posado y cuelga de él las telas. alza: vuelo de la capa · viento · giro: 0 el cachirulo cuelga, 1 da vueltas
  function planta(t, pos, yaw, { alza = .15, viento = 1, giro = 1 } = {}) {
    for (let i = 0; i < 3; i++) st.pos[i] = pos[i]; st.yaw = yaw; C.set(0, st); C.flush();
    ['L', 'R'].forEach((s, i) => { C.joint(0, s + ' UpperArm', hombro[i]); }); const e = B.pos('Spine2'), s = Math.sin(yaw), co = Math.cos(yaw), L = B.pos('L Clavicle'), R = B.pos('R Clavicle'), hx = .165, al = (p, q, o) => { const x = p[0] + q * hx, y = p[1] + .02, z = p[2]; o[0] = pos[0] + x * co + z * s; o[1] = pos[1] + y; o[2] = pos[2] - x * s + z * co; };
    al(L, 1, uC.uL); al(R, -1, uC.uR); uC.uB[0] = -s; uC.uB[2] = -co; uC.uV[0] = alza; uC.uV[1] = viento; uC.uV[2] = t;
    C.joint(0, 'R Finger2', M); uP.uM[0] = M[12]; uP.uM[1] = M[13]; uP.uM[2] = M[14]; uP.uG[0] = t * 8.4; uP.uG[1] = giro; uP.uG[2] = t;
    const h = B.pos('Head'); cab[0] = pos[0] + h[0] * co + (h[2] + .1) * s; cab[1] = pos[1] + h[1] + .07; cab[2] = pos[2] - h[0] * s + (h[2] + .1) * co; return e;
  }
  // brazo en alto dando vueltas al cachirulo y el otro en jarras. k: de los brazos caídos (0) a la pose entera (1)
  function jefa(t, k) {
    B.clip('idle', t); if (k < .02) { B.puño('R', .7).puño('L', .5); return; }
    const o = Math.sin(t * 8.4), q = Math.cos(t * 8.4); B.gira('Spine1', [1, 0, 0], -.09 * k).gira('Spine', [0, 0, 1], -.05 * k).gira('Head', [1, 0, 0], -.07 * k);
    const r = B.pos('R Hand'), l = B.pos('L Hand'); B.alcanza('R', [lerp(r[0], -.27 + o * .035, k), lerp(r[1], 1.84, k) + .25 * Math.sin(k * Math.PI), lerp(r[2], .06 + q * .035, k) + .22 * Math.sin(k * Math.PI)], [-1, -.1, -.25]); B.alcanza('L', [lerp(l[0], .205, k), lerp(l[1], 1.045, k), lerp(l[2], .045, k)], [1, .1, -.7]); B.puño('R', 1).puño('L', .8);
  }
  function piernas(baja, atras = 0) { const f = ['L', 'R'].map((s) => B.pos(s + ' Foot')); B.mueve([0, -baja, -atras]); ['L', 'R'].forEach((s, i) => { B.alcanza(s, [f[i][0] * 1.25, f[i][1], f[i][2] + (i ? -.09 : .07)], [i ? -.35 : .35, .1, 1], true); }); }
  const giroA = (de, a) => { let d = a - de; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  function rotulos(u) {
    if (!capa) return; const pon = (cls, ...t) => { let m = capa.querySelector('.mm.de-ana'); if (!m) { m = document.createElement('div'); m.className = 'mm de-ana'; capa.append(m); } const e = document.createElement('div'); e.className = 'mm-r ' + cls; for (const x of t) { const b = document.createElement('b'); b.textContent = x; e.append(b); } m.append(e); return e; };
    const si = u >= TP.grito && u < 5.15, sp = u >= TP.poder && u < 5.05; if (si !== !!grito) { grito?.remove(); grito = si ? pon('grito', '¡ANA!', 'HA LLEGADO LA JEFA') : null; } if (sp !== !!poder) { poder?.remove(); poder = sp ? pon('poder ana-poder', 'NIVEL DE ARAGONESA', '9.000') : null; }
    if (poder) { const v = u - TP.poder, x = v > 1.25 ? '∞' : Math.floor(9000 * 10 ** (v * 4.2)).toLocaleString('es-ES'); if (poder.lastChild.textContent !== x) poder.lastChild.textContent = x; }
    // el suelo tiembla y los rótulos del meme se caen: esto ya no es un meme
    const cae = (e, t0, g, dx) => { if (!e) return; const w = u - TP.tiembla, v = Math.max(0, u - t0), j = w > 0 ? Math.min(1, w * 3) : 0; e.style.transition = 'none'; e.style.transformOrigin = g > 0 ? '12% 50%' : '88% 50%'; e.style.transform = j ? `translate(${(Math.sin(u * 61) * .35 * j + dx * v).toFixed(2)}vw,${(Math.sin(u * 47) * .5 * j + 330 * v * v).toFixed(2)}vh) rotate(${(g * Math.min(9, 60 * v) + 40 * g * v * v).toFixed(2)}deg)` : ''; };
    cae(grito, 4.42, 1, 4); cae(poder, 4.5, -1, -6);
  }

  const api = {
    root, T: TP, sitio: SITIO, conFoto: !!im, cabeza: () => cab,
    paso(u, { ojo = null, rey = null } = {}) {
      root.visible = true; rotulos(u);
      const dir = (p, d) => (p ? Math.atan2(p[0] - SITIO[0], p[2] - SITIO[2]) : d), susto = smooth(TP.calla, TP.calla + .45, u), sube = smooth(TP.gira + .05, TP.grito + .12, u) * (1 - .999 * smooth(TP.calla + .12, TP.calla + .7, u)); let yaw = 0, o;
      if (u < TP.corte) {              // el meme: de espaldas con la señera, se gira y levanta el cachirulo
        yaw = Math.PI * (1 - smooth(TP.gira, TP.gira + .34, u)); const g = Math.sin(clamp((u - TP.gira) / .5) * Math.PI);
        jefa(Math.min(u, TP.calla + .08), sube); if (g > 0) B.gira('Spine', [0, 1, 0], -.28 * g); if (susto) { const w = u - TP.tiembla, m = w > 0 ? Math.sin(u * 58) * .012 * Math.min(1, w * 3) : 0; B.gira('Head', [0, 1, 0], -.55 * smooth(TP.calla + .15, TP.calla + .5, u)); B.mueve([m, Math.abs(m) * .6, 0]); }
        o = { alza: .10 + .5 * g + .16 * sube, viento: lerp(1, .25, susto), giro: smooth(TP.gira + .1, TP.grito + .1, u) * (1 - smooth(TP.calla, TP.calla + .3, u)) };
      } else {                         // el rey llega por detrás: ella mira a cámara, luego por encima del hombro, y al suelo
        const v = u - TP.corte, a = smooth(TP.agacha, TP.agacha + .32, u); yaw = dir(ojo, 0) + .22; api.fijo ??= yaw; if (u > TP.agacha - .1) yaw = api.fijo; else api.fijo = yaw;
        const hacia = clamp(giroA(yaw, dir(rey, yaw + 2.2)), -1.9, 1.9), k = smooth(.55, 1.0, v) * (1 - .8 * a), tb = Math.sin(u * 55) * .010 * (1 - a) * smooth(0, .8, v); B.clip('idle', u);
        B.gira('Spine1', [0, 1, 0], hacia * .22 * k).gira('Head', [0, 1, 0], hacia * .52 * k); B.mueve([tb, Math.abs(tb) * .5, 0]);
        if (a > 0) { B.gira('Spine', [1, 0, 0], .55 * a).gira('Spine1', [1, 0, 0], .32 * a).gira('Head', [1, 0, 0], .18 * a); piernas(.44 * a, .10 * a); const h = B.pos('Head'); for (const s of ['L', 'R']) { const q = s === 'L' ? 1 : -1, m = B.pos(s + ' Hand'); B.alcanza(s, [lerp(m[0], h[0] + q * .06, a), lerp(m[1], h[1] + .235, a), lerp(m[2], h[2] + .02, a)], [q, .25, .45]); } } B.puño('R', .8).puño('L', .3 + .3 * a);
        const pasa = Math.exp(-(((u - 7.9) / .55) ** 2)); o = { alza: .10 + .9 * pasa, viento: .35 + 2.2 * pasa, giro: 0 };
      }
      planta(u, SITIO, yaw, o);
    },
    celebra(t, pos, yaw = 0) { root.visible = true; jefa(t, 1); B.mueve([0, .05 * Math.abs(Math.sin(t * 4.2)), 0]); planta(t, pos, yaw, { alza: .28, viento: 1, giro: 1 }); },
    fuera() { root.visible = false; grito = poder = null; api.fijo = undefined; capa?.querySelectorAll('.mm.de-ana').forEach((e) => e.remove()); },
  };
  api.paso(0); return api;
}
