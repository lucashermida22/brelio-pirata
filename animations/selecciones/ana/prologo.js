// Ana en su especial: aparece en el foso de la Ciudadela de Jaca, detrás de un ciervo, como los demás del grupo en sus memes: rótulo, careta y señera de capa. Hasta que tiembla el suelo.
// Cuerpo genérico de Rocketbox (tools/ana_persona.py). La cara es su foto, tal cual y solo encuadrada, en una careta de cartón plana.
//   const N = await buildPrologo(E, { sitio: { pos, yaw }, T: { foco, salto }, url, capa })
//   N.paso(u, rey)       principio, de 0 a T.hierba. rey: dónde está el caballo ([x, y, z]), para que lo mire
//   N.calma(v)           final: otra vez en el foso, como si nada (v: segundos desde el corte)
//   N.cabeza()           centro de su careta en el mundo, para el foco
//   N.fuera()            quita los rótulos y la esconde
import '../memes/memes.css';
import { m4, clamp, lerp, smooth } from '../engine/math.js';
import { grid } from '../engine/shapes.js';
import { posador } from '../memes/cuerpos.js';
import { careta, alHueso, mueve } from '../secretos/lucas-cosas.js';
import { ropaScout, sombreroScout } from '../galletas/scout.js';

const FOTO = 'selecciones/ana-foto.jpg';      // recorte cuadrado de la foto que dio Joan, sin la franja derecha (hay otra gente): el troquel no llega hasta ahí
const RT = { asoma: 3.12, grito: 3.7, poder: 4.35, quita: 5.75, quita2: 6.35 };      // segundos del principio; lo demás sale de la tabla
const U = { p: new URL('../assets/ana-persona.pack', import.meta.url).href, c: new URL('../assets/ana-persona-c.webp', import.meta.url).href, n: new URL('../assets/ana-persona-n.webp', import.meta.url).href };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
const imagen = (src) => new Promise((r) => { if (!src) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

const PIEL = `void surf(inout Surface s){ int k=int(vCol.r*2.55+.5); vec3 a=texture(uMap,vUV).rgb,q=vOP;
 if(uScout>.5&&k==0){ // de scout: camisa azul con tapeta y bolsillos, pantalón azul marino
  if(vUV.x>.224&&vUV.x<.443&&vUV.y<.753){ float l=clamp(a.r/.72,.35,1.25),x=abs(q.x),ta=smoothstep(.0165,.0155,x)*step(0.,q.z),bo=0.; vec2 b=vec2(x-.078,q.y-1.262); if(q.z>0.){ vec2 d=abs(b)-vec2(.039,.044); float e=max(d.x,d.y),so=abs(b.y-.030)-.014; bo=smoothstep(.0022,.0,abs(e))*.5+smoothstep(.002,.0,abs(so))*step(e,0.)*.4; }
   float pe=smoothstep(.0012,.0004,abs(x-.0135))*step(.4,fract(q.y/.0055))*step(0.,q.z); a=vec3(.225,.385,.560)*l*(1.-.35*bo)*(1.-.35*smoothstep(.0025,.0,abs(x-.0165))*step(0.,q.z)); a=mix(a,vec3(.42,.56,.70)*l,pe*.6); }
  else if(abs(q.x)<.20&&q.y>.90&&q.y<1.02&&a.r>a.b*1.5&&a.r<.30){ a=vec3(.016,.022,.050)*(.5+.5*sin(q.y*2600.))*(.7+3.*a.r)+.004; }
  else if(q.y<1.02&&q.y>.14){ float l=dot(a,vec3(.3,.5,.2)); if(a.b>a.r*1.05||(q.y>.25&&q.y<.80)) a=vec3(.020,.030,.066)*(.35+pow(clamp(l,0.,.16)/.10,.7)); } }
 s.albedo=a; s.ao=1.; float piel=smoothstep(1.12,1.32,a.r/max(a.g,.004))*smoothstep(1.02,1.18,a.g/max(a.b,.004))*smoothstep(.03,.10,a.r); if(k==2||vOP.y<.95) piel=0.;
 s.sss=.5*piel; s.rough=mix(.8,.47,piel); s.sheen=(1.-piel)*.3; if(k==2){ s.sheen=.35; s.rough=.46; } }`;
const CARTON = `void surf(inout Surface s){ s.ao=1.; if(vCol.r>.5){ vec3 c=mix(texture(uF,vUV).rgb,vec3(.82),smoothstep(.925,.94,vCol.g)); s.albedo=c*.10; s.emissive=c*.80; s.rough=1.; } else { s.albedo=vec3(.42,.27,.145)*(.8+.4*noise(vOP*240.)); s.rough=.92; } }`;
// telas: se calculan enteras en la tarjeta a partir de los hombros o de la mano
const TELA = (f) => ({
  vert: `vec3 tela(vec2 q){ ${f} }
void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 q=aPos.xy; vec3 a=tela(q),b=tela(q+vec2(.012,0.)),c=tela(q+vec2(0.,.012)); P=a; vec3 n=cross(b-a,c-a); float l=length(n); N=l>1e-9?n/l:vec3(0.,0.,1.); uv=q; }`,
});
const CAPA = TELA(`float x=q.x,v=q.y,w=mix(.185,.60,smoothstep(0.,.5,v)),z=.085+.10*smoothstep(0.,.25,v)+uV.x*v*v*.85; vec3 X=uR-uL; float h=length(X); X/=max(h,1e-4); vec3 M=(uL+uR)*.5;
 z+=v*(.050*sin(x*8.5+1.3)+.022*sin(x*17.+v*3.))+v*uV.y*(.075*sin(v*5.2-uV.z*7.1+x*2.3)+.045*sin(v*9.-uV.z*10.7-x*4.1)); z-=.13*x*x*smoothstep(.16,0.,v);
 vec3 p=M+X*(x*w+v*uV.y*.05*sin(v*4.-uV.z*5.3))+uB*z+vec3(0.,.065-.03*x*x-1.24*v*(1.-.30*uV.x*v),0.); float suelo=uV.w+.03,bajo=max(0.,suelo-p.y); p.y=max(p.y,suelo+.012*sin(x*20.+v*13.)); return p+uB*bajo*.8;`);
const PANO = TELA(`float s=q.x,w=q.y*s,a=uG.x-s*1.25; vec3 r=vec3(cos(a),0.,sin(a)),g=uM+r*(.04+.60*s)+vec3(0.,.07+.045*sin(s*7.-uG.x*2.)-.10*s*s+w*.16,0.)+vec3(-r.z,0.,r.x)*w*.20,c=uM+vec3(w*.24+.02*sin(s*6.+uG.z*3.),-.05-.55*s,.05*sin(w*9.+uG.z*2.)*s+.03); return mix(c,g,uG.y);`);
const S_CAPA = `void surf(inout Surface s){ float f=(vUV.x*.5+.5)*9.,k=mod(floor(f),2.),b=fract(f); vec3 c=k>.5?vec3(.56,.012,.022):vec3(.93,.52,.018); float t=sin(vUV.x*900.)*sin(vUV.y*1300.); s.albedo=c*(.93+.07*t); s.rough=.8; s.sheen=.12; s.sss=.12; s.ao=1.; if(!gl_FrontFacing) s.albedo*=.8; }`;
const S_PANO = `void surf(inout Surface s){ vec2 g=vec2(vUV.x,vUV.y*vUV.x*.8)*11.,c=step(.5,fract(g)); float n=(c.x+c.y)*.5; s.albedo=mix(vec3(.50,.010,.016),vec3(.010,.009,.010),n); s.rough=.9; s.sheen=.12; s.ao=1.; }`;

function dibuja(cv, im) {        // la foto, tal cual; si no cargara, careta de peña
  const g = cv.getContext('2d'), S = cv.width; g.imageSmoothingQuality = 'high'; g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, S, S);
  if (im) { g.drawImage(im, 0, 0, S * im.naturalWidth / im.naturalHeight, S); return; }
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#c60b2a' : '#f8c630'; g.fillRect(S * (.1 + i * .8 / 9), 0, S * .8 / 9 + 1, S); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 400 ${Math.round(S * .36)}px Anton,Impact,"Arial Black",sans-serif`; g.lineJoin = 'round'; g.lineWidth = S * .07; g.strokeStyle = '#120612'; g.strokeText('ANA', S / 2, S / 2); g.fillStyle = '#ffe14d'; g.fillText('ANA', S / 2, S / 2);
}

// el cuerpo de Ana con su foto en la careta. scout: lo que devuelve cargaScout(E), para ponerle el uniforme. → { C: tropel de uno, B: posador, P, conFoto }
export async function montaAna(E, { url = null, scout = null } = {}) {
  const [P, c, n, im] = await Promise.all([E.pack(U.p), bmp(U.c), bmp(U.n), imagen(url && url(FOTO))]), cv = document.createElement('canvas'); cv.width = cv.height = 512; dibuja(cv, im);
  const K = 1.42, molde = mueve(careta(), [0, 1.61 - K * 1.628, .108 - K * .178], [0, 0, 0], K);
  const piel = E.mat({ name: 'ana', side: 'double', alphaTest: .45, map: E.tex(c, { wrap: 'clamp' }), normalMap: E.tex(n, { srgb: false, wrap: 'clamp' }), uniforms: { uScout: scout ? 1 : 0 }, surf: PIEL }), carton = E.mat({ name: 'careta de Ana', uniforms: { uF: E.tex(cv, { wrap: 'clamp' }) }, surf: CARTON });
  const ropa = scout && ropaScout(E, scout), C = E.crew(P, { count: 1, live: true, meshes: [{ geo: 'cuerpo', mat: piel }, { geo: alHueso(molde, P, 'Head'), mat: carton }, ...(ropa ? [ropa, sombreroScout(P, ropa.mat, E, -.066)] : [])] });
  return { C, B: posador(P, C.pose(0)), P, conFoto: !!im };
}

export async function buildPrologo(E, { sitio: { pos: SITIO, yaw: YAW } = { pos: [0, 0, 0], yaw: 0 }, T = { foco: 9.4, salto: 11.6 }, url = null, capa = null, scout = null } = {}) {
  const { C, B, conFoto } = await montaAna(E, { url, scout }), root = E.group(); root.add(C);
  const plano = (nx, ny, x0) => { const g = grid(nx, ny, (a, b) => [lerp(x0, 1, a), x0 ? b : b * 2 - 1, 0]); return g; };
  const uC = { uL: [0, 0, 0], uR: [0, 0, 0], uB: [0, 0, -1], uV: [0, 1, 0, SITIO[1]] }, uP = { uM: [0, 0, 0], uG: [0, 1, 0] }, caja = [0, 0, 0, 1e4];
  const bandera = E.obj({ geo: E.geo(plano(44, 40, -1)), cull: false, mat: E.mat({ name: 'señera', side: 'double', uniforms: uC, ...CAPA, surf: S_CAPA }), bounds: caja }), pano = E.obj({ geo: E.geo(plano(26, 12, 0)), cull: false, mat: E.mat({ name: 'cachirulo', side: 'double', uniforms: uP, ...PANO, surf: S_PANO }), bounds: caja }); root.add(bandera, pano); if (scout) bandera.visible = false;

  const M = m4(), hombro = [m4(), m4()], cab = [SITIO[0], SITIO[1] + 1.6, SITIO[2]], st = { pos: [...SITIO], yaw: 0, visible: true }; let grito = null, poder = null;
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
  function rotulos(u) {
    if (!capa) return; const pon = (cls, ...t) => { let m = capa.querySelector('.mm.de-ana'); if (!m) { m = document.createElement('div'); m.className = 'mm de-ana'; capa.append(m); } const e = document.createElement('div'); e.className = 'mm-r ' + cls; for (const x of t) { const b = document.createElement('b'); b.textContent = x; e.append(b); } m.append(e); return e; };
    const pide = (e, t0, t1, ...q) => { const si = u >= t0 && u < t1; if (si === !!e) return e; e?.remove(); return si ? pon(...q) : null; };
    grito = pide(grito, RT.grito, RT.quita, 'grito', '¡ANA!', 'DE JACA'); poder = pide(poder, RT.poder, RT.quita2, 'poder', 'NIVEL DE ARAGONESA', '9.000');
    if (poder) { const v = u - RT.poder, x = v > 1.2 ? '∞' : Math.floor(9000 * 10 ** (v * 4.4)).toLocaleString('es-ES'); if (poder.lastChild.textContent !== x) poder.lastChild.textContent = x; }
    for (const [e, t] of [[grito, RT.quita], [poder, RT.quita2]]) if (e) { const k = smooth(t - .25, t, u); e.style.opacity = (1 - k).toFixed(3); e.style.transform = k ? `scale(${(1 + .08 * k).toFixed(3)})` : ''; }
  }

  const api = {
    root, sitio: SITIO, conFoto, cabeza: () => cab,
    paso(u, rey = null) {
      root.visible = u > RT.asoma - .15; rotulos(u); let o;
      if (u < T.foco) {                // el meme: agachada detrás del ciervo, se levanta de golpe con la señera al vuelo y agita el cachirulo
        const a = smooth(RT.asoma, RT.asoma + .34, u), k = smooth(RT.grito - .30, RT.grito + .06, u), bote = Math.max(0, Math.sin(clamp((u - RT.asoma - .22) / .30) * Math.PI)) * .10; jefa(u, k);
        if (a < 1) { B.gira('Spine', [1, 0, 0], .75 * (1 - a)).gira('Head', [1, 0, 0], .25 * (1 - a)); piernas(.60 * (1 - a), .12 * (1 - a)); } B.mueve([0, bote, 0]);
        o = { alza: .12 + .75 * Math.exp(-(((u - RT.asoma - .42) / .26) ** 2)) + .12 * k, viento: 1, giro: k };
      } else {                         // el rey llega por detrás: se queda tiesa, mira por encima del hombro y al suelo
        const v = u - T.foco, a = smooth(T.salto - .18, T.salto + .16, u), q = YAW + .18; let h = (rey ? Math.atan2(rey[0] - SITIO[0], rey[2] - SITIO[2]) : q + 2.2) - q; while (h > Math.PI) h -= 2 * Math.PI; while (h < -Math.PI) h += 2 * Math.PI; h = Math.abs(h) > 2.6 ? 1.9 : clamp(h, -1.9, 1.9);
        const k = smooth(.45, .95, v) * (1 - .85 * a), tb = Math.sin(u * 55) * .010 * (1 - a) * smooth(0, .25, v); B.clip('idle', u); B.gira('Spine1', [0, 1, 0], h * .24 * k).gira('Head', [0, 1, 0], h * .52 * k); B.mueve([tb, Math.abs(tb) * .5, 0]);
        if (a > 0) { B.gira('Spine', [1, 0, 0], .55 * a).gira('Spine1', [1, 0, 0], .32 * a).gira('Head', [1, 0, 0], .18 * a); piernas(.44 * a, .10 * a); const c = B.pos('Head'); for (const s of ['L', 'R']) { const z = s === 'L' ? 1 : -1, m = B.pos(s + ' Hand'); B.alcanza(s, [lerp(m[0], c[0] + z * .06, a), lerp(m[1], c[1] + .235, a), lerp(m[2], c[2] + .02, a)], [z, .25, .45]); } } B.puño('R', .8).puño('L', .3 + .3 * a);
        const pasa = Math.exp(-(((u - T.salto - 1) / .55) ** 2)); o = { alza: .10 + .9 * pasa, viento: .35 + 2.2 * pasa, giro: 0 };
      }
      planta(u, SITIO, YAW + (u < T.foco ? -.2 * smooth(3.3, 4.2, u) : .18), o);
    },
    calma(v) {                         // y, al final, se encoge de hombros
      root.visible = true; rotulos(99); B.clip('idle', v + 3); const k = smooth(.9, 1.15, v) * (1 - smooth(1.75, 2.1, v)); B.gira('Head', [0, 0, 1], .12 * k);
      for (const s of ['L', 'R']) { const z = s === 'L' ? 1 : -1, m = B.pos(s + ' Hand'), c = s + ' Clavicle'; B.gira(c, [0, 0, 1], z * .20 * k); if (k) B.alcanza(s, [lerp(m[0], z * .42, k), lerp(m[1], 1.12, k), lerp(m[2], .20, k)], [z * .3, -1, -.3]); B.puño(s, s === 'R' ? .8 : .35 * (1 - k)); }
      planta(v, SITIO, YAW - .2, { alza: .10, viento: .55, giro: 0 });
    },
    fuera() { root.visible = false; grito = poder = null; capa?.querySelectorAll('.mm.de-ana').forEach((e) => e.remove()); },
  };
  api.paso(0); return api;
}
