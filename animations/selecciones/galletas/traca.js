// El final del campamento: la décima galleta en silencio, el ¡PUM! con todos por los aires y la lluvia de migas. Lo dirige acampada.js.
//   const Tr = buildTraca(E, kit)   kit: las piezas de acampada.js ya hechas → Tr.escenas { decima, traca, fin }(u, v, R) → cámara · Tr.limpia()
// Metros de la pista de baile.js: el ciervo en el origen, de cara a la cámara (+z).
import { clamp, lerp, smooth, easeOut, rng, trs } from '../engine/math.js';
import { card, grid, sphere } from '../engine/shapes.js';
import { buildGalletas } from './poro.js';
import { polvos } from './trastos.js';
import { PUESTO, TALLA } from './baile.js';
import { G, ES, muelle } from './reloj.js';

const PI = Math.PI, TAU = PI * 2, GRANDE = TALLA[TALLA.length - 1], NG = 170, ASIENTO = .47;
const D = ES.decima[0], P = G.pum, F = ES.fin[0];
const LUZ_S = 'void surf(inout Surface s){ float b=abs(dot(normalize(vN),normalize(uCam-vWP))); s.albedo=vec3(0.); s.emissive=mix(vec3(1.,.30,.04),vec3(1.,.86,.55),b*b)*uA*pow(b,1.4); s.alpha=1.; }';
const RAYO_S = 'void surf(inout Surface s){ float x=1.-abs(vUV.x*2.-1.),y=vUV.y; s.albedo=vec3(0.); s.emissive=vec3(1.,.78,.36)*uA*x*x*pow(1.-y,1.5); s.alpha=1.; }';
const ONDA_S = 'void surf(inout Surface s){ float r=length(vOP.xz),d=(r-uR)/(.35+uR*.07); s.albedo=vec3(0.); s.emissive=vec3(1.,.80,.46)*uA*(exp(-d*d*(d>0.?9.:1.6))+.5*exp(-pow((r-uR*.62)/(.3+uR*.05),2.)))*(.8+.4*noise(vOP.xz*.8)); s.alpha=1.; }';

export function buildTraca(E, { root, Jc, K, N, Am, Ct, cab, gno, Si, NS, ciervo, M, NC, g1, rey, pon, luz, poros, Ba, cam, YAW }) {
  const { W, PISTA } = Ba, Ga = buildGalletas(E, NG), Mi = buildGalletas(E, NG, true), L = poros.lluvia(260, { semilla: 7 }), R = rng(31), sin = { static: false, cull: false, bounds: [0, 0, 0, 1e4] }, luzMat = (name, surf, mas = {}) => E.mat({ name, blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uA: 0, ...mas }, surf });
  const bola = E.obj({ geo: E.geo(sphere(1, 48, 28)), mat: luzMat('traca-bola', LUZ_S), order: 7, ...sin }), onda = E.obj({ geo: E.geo(grid(1, 1, (u, v) => [(u - .5) * 120, 0, (v - .5) * 120])), mat: luzMat('traca-onda', ONDA_S, { uR: 0 }), order: 6, ...sin });
  // rayos de luz: cuchillas desde el centro, cada una con su rumbo
  const rayos = (() => { const n = 34, p = [], q = [], uv = [], ix = []; for (let i = 0; i < n; i++) { const a = i * 2.39996, y = lerp(-.25, 1, (i + .5) / n), r = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * r, y, Math.sin(a) * r], l = .6 + .9 * R(), w = .035 + .06 * R(), t = [-Math.sin(a) * w, 0, Math.cos(a) * w]; for (const [s, k] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { for (let j = 0; j < 3; j++) p.push(d[j] * l * k + t[j] * s * (k ? 2.2 : .25)); q.push(0, 0, 1); uv.push(s * .5 + .5, k); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    return E.obj({ geo: E.geo({ position: new Float32Array(p), normal: new Float32Array(q), uv: new Float32Array(uv), index: new Uint16Array(ix) }), mat: luzMat('traca-rayos', RAYO_S), order: 7, ...sin }); })();
  // polvo: lo que levanta cada caída [x, z, segundo, tamaño, cuánto dura]; el del ¡PUM! va con el reloj frenado
  const cae = [], pum = []; for (const [x, z, t, r, n] of [[-2.6, .9, G.clonc, .35, 2], [1.7, 1.5, G.clonc, .35, 2], [2.9, .7, G.clonc, .35, 2], [-5.4, -2.4, G.clonc, .8, 4], [-3.2, -8.8, G.clonc, 2.2, 6], [0, 0, G.clonc, .9, 6], [4.6, 2.6, G.clonc, .5, 3], [-1.35, 3.0, G.aterriza, .5, 7]]) for (let i = 0; i < n; i++) cae.push([...W(x + (R() - .5) * r * 1.6, .1, z + (R() - .5) * r * 1.6), t + R() * .06, R(), r, .9]);
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, r = i % 2 ? 4.6 : 3.0; pum.push([...W(Math.sin(a) * r, .2, Math.cos(a) * r), .02 + R() * .05 + r * .02, R(), 1.1 + .8 * R(), 1.1]); }
  const polvo = polvos(E, cae), humo = polvos(E, pum); root.add(Ga.o, Mi.o, L.root, bola, rayos, onda, polvo, humo);

  // confeti con los colores de las pañoletas: cartulinas que revolotean
  const NF = 420, MF = new Float32Array(NF * 16), DF = new Float32Array(NF * 4), CF = Array.from({ length: NF }, (_, i) => { const a = R() * TAU, y = R() * 1.15 - .15, s = Math.sqrt(1 - Math.min(1, Math.abs(y)) ** 2); DF[i * 4] = i % 5; DF[i * 4 + 1] = R(); return { d: [Math.cos(a) * s, y, Math.sin(a) * s], v: 6 + 17 * R(), g: [R() * 6, R() * 6, R() * 6], w: 4 + 9 * R(), k: [R(), R(), R()], e: .7 + .8 * R() }; });
  const confeti = E.obj({ geo: E.geo(card(.17, .11)), mat: E.mat({ name: 'confeti', side: 'double', surf: 'void surf(inout Surface s){ float k=vInst.x; s.albedo=(k<.5?vec3(.78,.03,.03):k<1.5?vec3(.95,.62,.03):k<2.5?vec3(.85,.84,.80):k<3.5?vec3(.05,.22,.62):vec3(.10,.45,.14))*(.85+.3*vInst.y); s.rough=.5; s.sss=.4; s.ao=1.; }' }), instances: MF, inst: DF, ...sin }), rC = [0, 0, 0];
  const papel = (i, p, t) => { const q = CF[i]; rC[0] = q.g[0] + q.w * t; rC[1] = q.g[1] + q.w * .3 * t; rC[2] = q.g[2]; trs(MF.subarray(i * 16, i * 16 + 16), p, rC, q.e); }, sube = () => { confeti.visible = true; confeti.setInstances(MF, NF, DF); }; root.add(confeti);

  const S = (u, x, y, z, a, h, c, f, o = {}) => cam([x + PISTA[0], y, z + PISTA[1]], [a + PISTA[0], h, c + PISTA[1]], f, { u, ...o, foco: o.foco && [o.foco[0] + PISTA[0], o.foco[1], o.foco[2] + PISTA[1]] });
  const boca = [0, 0, 0], q0 = [0, 0, 0], q1 = [0, 0, 0], ejeX = (() => { const a = W(0, 0, 0), b = W(1, 0, 0), l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; })(), piso = (x, z) => Jc.piso(x, z), al = (x, z) => YAW + Math.atan2(-x, -z);      // al: de cara al ciervo
  const alto = (x, h, z, o = [0, 0, 0]) => { W(x, 0, z, o); o[1] = W(0, 0, 0, q1)[1] + h; return o; };      // altura desde el suelo del ciervo, no desde la hierba de debajo
  const AMI = PUESTO.amigos, FILA = Array.from({ length: NS - 1 }, (_, i) => [(i - (NS - 2) / 2) * 1.12, PUESTO.sillas]);
  function enciende() { for (const x of [Am.root, Ct.g, cab, gno, M.root, g1.root, N.root]) x.visible = true; polvo.visible = humo.visible = false; }
  const amigo = (i, x, h, z, yaw, clip, t, o) => Am.set(i, { pos: alto(x, h, z, q0), yaw, clip, t, visible: true, ...o });

  // ---- la décima ---- la música se corta en seco: los que estaban en el aire caen, dan dos pasos atrás y miran
  function publico(u, w, { atras = 0, susto = 0, uf = 0 }) {
    const c = (i) => { const k = clamp((w - i * .02) / .25); return [(1 - k * k) * .75, w - i * .02 > .25 ? muelle(w - i * .02 - .25, 20, 9) : 0]; }, lejos = 1 + .15 * atras, bota = .30 * Math.sin(clamp(susto) * PI);
    AMI.forEach(([x, z], i) => { const [y] = c(i), cs = w < .25 ? 'jump' : uf > .02 ? 'idle3' : 'idle'; amigo(i, x * lejos, y + bota * (.8 + .1 * i), z * lejos + (z < 0 ? .3 : 0), al(x, z) + (x > 0 ? .5 : -.5), cs, w < .25 ? .6 : u + i * 1.3, { cabeceo: -.10 * clamp(susto) * (1 - uf) + .16 * uf, estira: w < .5 ? -.16 * Math.exp(-(w - .25) * 9) * (w > .25) : -.05 * uf}); }); Am.flush();
    { const [x, z] = PUESTO.rey, [y] = c(1); rey(alto(x * lejos, y * 1.2 + bota * .7, z, q0), YAW + .85, 'quieto', u, { cabeceo: .05 * uf - .06 * clamp(susto) }); }
    { const [x, z] = PUESTO.gnomo, [y, a] = c(2); pon(gno, alto(x * lejos, y + bota, z * lejos, q0), al(x, z) + .35, 3.3, { aplasta: w > .25 ? .20 * Math.exp(-(w - .27) * 7) * Math.cos((w - .27) * 26) : 0 }); }
    { const [x, z] = PUESTO.cabezon; pon(cab, W(x, -.3 + bota * .6, z, q0), YAW - .42, 9, { cabeceo: .05 + .10 * uf }); }
    { const [x, z] = PUESTO.castillo, y = 1.15 * (1 - clamp(w / .25) ** 2), k = w > .25 ? Math.exp(-(w - .25) * 5) * Math.cos((w - .25) * 15) : 0; Ct.pon({ pos: W(x, y + bota * 1.4, z - .8 * atras, q0), yaw: YAW + .12, talla: .145, fase: null, agacha: clamp(.45 * Math.max(0, k) + .16 * uf), ladeo: 0 }); }
    PUESTO.ciervos.forEach(([x, z], i) => { const [y] = c(i); ciervo(i, alto(x * lejos * 1.1, y + bota * .8, z * lejos, q0), al(x, z), u + i * 1.9, { talla: .95 }); }); M.set(NC - 1, { visible: false }); M.sube();
  }
  function decima(u) {
    const w = u - D, m = u - G.decima, h = u - G.hipo, uf = smooth(0, .22, u - G.alivio), llena = smooth(G.alivio + .75, P, u), atras = smooth(.50, .60, w) + smooth(.75, .85, w) + .8 * smooth(0, .12, h), tie = smooth(.6, 1.55, m) * (1 - smooth(-.05, .02, h)) + llena * 1.4; enciende();
    publico(u, w, { atras, susto: h > 0 ? h / .32 : 0, uf });
    // el ciervo: cae sentado en su barriga, se la come, se queda pensando, hipa y se hincha
    const e = GRANDE * (1 + .05 * muelle(m, 16, 6)), y = .7 * (1 - clamp(w / .25) ** 2) + (h > 0 ? .34 * Math.sin(clamp(h / .3) * PI) : 0), fl = w > .25 ? .13 * Math.exp(-(w - .25) * 5) * Math.cos((w - .25) * 20) : 0, fh = h > 0 ? .10 * Math.exp(-h * 6) * Math.cos(h * 26) : 0, tb = .012 * tie * Math.sin(u * 71), pide = smooth(.95, 1.5, w) * (1 - smooth(-.02, .1, m));
    const b = g1.pon({ pos: alto(.02 * tie * Math.sin(u * 83), y, 0, q0), yaw: YAW, escala: [e * (1 + fl + fh + tb + .10 * llena), e * (1 - fl - fh - tb + .06 * llena), e * (1 + fl + fh + .06 * llena)], hincha: .60 + .10 * smooth(.5, 2, m) + .42 * llena, cabezon: .55 * llena, t: u * .5, baja: .10 + .20 * pide - .12 * smooth(.5, .7, m) + .05 * uf, ladea: .10 * pide, mastica: m > 0 && m < .55 ? Math.abs(Math.sin(m * 21)) : .5 * pide * smooth(-.5, -.1, m) + (h > 0 && h < .16 ? 1 : 0), saca: pide * smooth(-1.1, -.9, m) + .7 * uf * (1 - llena), panuelo: 1 }); for (let i = 0; i < 3; i++) boca[i] = b[i];
    // Ana, encima de una torre de sillas, con la última. La torre mide lo que haga falta para que la mano llegue a la boca
    let nG = 0; if (w > .95) {
      const da = 1 - smooth(.12, .5, m), sus = smooth(0, .1, h) * (1 - uf), th = -.75; if (sus > .02) N.pose('susto', u, { k: sus }); else if (uf > .02) N.pose('saludo', u, { k: 0 }); else N.pose('da', u, { k: da, meta: [-.46, 1.38, .34], mira: -.5 });
      const lej = lerp(.62, .06, smooth(.95, 2.36, w)), base = W(0, 0, 0, q1)[1]; if (m < 0) { N.pon([0, 0, 0], YAW + th, { mochila: false }); const a = N.mano('R'); sitio[0] = boca[0] - a[0] + ejeX[0] * lej; sitio[1] = boca[1] - a[1] - .03; sitio[2] = boca[2] - a[2] + ejeX[1] * lej; }
      const tamb = .035 * Math.sin(u * 5.3) + .06 * (h > 0 ? Math.exp(-h * 4) * Math.sin(h * 22) : 0), H = sitio[1] - base - ASIENTO, paso = H / (NS - 2); N.pon([sitio[0] + ejeX[0] * tamb, sitio[1] + .10 * Math.sin(clamp(h / .3) * PI), sitio[2] + ejeX[1] * tamb], YAW + th, { mochila: false });
      for (let i = 0; i < NS - 1; i++) { const k = i / (NS - 2), t = tamb * k * k; Si.set(i, { pos: [sitio[0] + ejeX[0] * t, base + i * paso, sitio[2] + ejeX[1] * t], yaw: YAW + th + [.1, -.35, .5, -.15, .3, 0][i % 6] + PI * (i % 2), talla: 1.05, ladeo: .035 * Math.sin(i * 2.4) - t * .8, fase: 0, vivo: 0 }); }
      if (m < .02) { const a = N.mano('R'); Ga.set(nG++, [a[0] - ejeX[0] * .03, a[1] + .06, a[2] - ejeX[1] * .03], [1.25, YAW, .1], 2.1); }
    } else { FILA.forEach(([x, z], i) => { const k = clamp(w / .25); Si.set(i, { pos: alto(x, .5 * (1 - k * k), z + .4 * atras, q0), yaw: YAW, talla: 1.08, fase: 0, vivo: 0, cabeceo: w > .25 ? .10 * Math.exp(-(w - .25) * 7) * Math.sin((w - .25) * 30) : 0 }); }); N.pose('sentada', u, { alto: ASIENTO, brazos: 'regazo' }); N.pon(alto(0, 1.17 * e + y - .42, -.15, q0), YAW, { mochila: false }); }
    // las migas del último bocado
    if (m > 0 && m < 1.2) for (let i = 0; i < 12; i++) { const a = i * 2.4, g = m + .02; Ga.set(nG++, [boca[0] + Math.sin(a) * .5 * g, boca[1] + (.6 + .5 * Math.sin(i * 5)) * g - 4.9 * g * g, boca[2] + Math.cos(a) * .5 * g], [a + m * 9, a, 0], .45); }
    Si.sube(NS - 1); Ga.sube(nG); polvo.visible = true; polvo.mat.u.uU = u; K.apunta(4.6 + PISTA[0], 8.2 + PISTA[1] - 1.5, 13);
    if (w < .95) { const g = w > .25 ? Math.exp(-(w - .25) * 9) * .08 * Math.sin(w * 90) : 0; return S(u, .3, 2.0, 9.9, 0, 2.9 + g, -4, 54); }
    if (m < .30) { const q = smooth(.95, 2.5, w); return S(u, lerp(-.9, -.4, q), lerp(2.0, 2.5, q), lerp(8.2, 7.0, q), .75, lerp(2.55, 2.9, q), 1.6, 40, { foco: [.4, 3.1, 2.3], ap: .006 }); }      // queda una
    if (m < .98) return S(u, .30, 3.25, 6.6 - .5 * (m - .3), .02, 3.42, 2, 32, { foco: [0, 3.2, 2.1], ap: .010, mano: .3 });      // deja de masticar. Mira a cámara
    if (m < 1.30) { const q = (m - .98) / .32; return S(u, -1.75 + .25 * q, 1.45, 3.7 - .4 * q, -.05, 1.72, -.2, 34, { mano: 1 + 3 * q }); }      // la barriga
    if (h < -.02) return S(u, 1.9, 1.62, 5.3, 3.75, 1.42, .6, 44, { mano: .4 });      // y los demás, que lo han oído
    if (llena <= 0) return S(u, -1.3, 1.0, 10.4, .2, 2.0, 0, 48, { mano: .5 });      // hip. Uf.
    return S(u, .25, 3.35, lerp(6.4, 5.6, llena), .02 + .02 * Math.sin(u * 77) * llena, lerp(3.35, 3.85, llena) + .02 * Math.sin(u * 91) * llena, 2, lerp(34, 44, llena), { roll: .05 * llena });
  }
  const sitio = [0, 0, 0];

  // ---- ¡PUM! ---- primero casi parado, desde el suelo; luego, todos volando por encima de Jaca
  const tau = (w) => (w < .13 ? w * 1.2 : w < .95 ? .156 + (w - .13) * .27 : .377 + (w - .95) * .27 + 1.6 * (w - .95) ** 2), FL = Array.from({ length: NG }, (_, i) => { const a = R() * TAU, c = i < 40 ? .35 + .5 * R() : R() * 1.3 - .2, s = Math.sqrt(Math.max(0, 1 - Math.min(1, c) ** 2)); return { d: i < 40 ? [(R() - .5) * .9, .12 + .5 * R(), 1] : [Math.cos(a) * s, Math.max(.05, c), Math.sin(a) * s], v: 9 + 16 * R(), g: [R() * 6, R() * 6, R() * 6], w: 5 + 9 * R(), s: 1.6 + 2.2 * R(), k: R(), k2: R(), k3: R() }; });
  const lanza = (x, z, h0, t, sale, sube) => { const l = Math.hypot(x, z) || 1; return [x + x / l * sale * t, h0 + sube * t - 3.2 * t * t, z + z / l * sale * t]; };
  function boom(u, w) {
    const t = tau(w), en = (p) => alto(...p, q0); enciende(); g1.root.visible = false;
    AMI.forEach(([x, z], i) => { const p = lanza(x * 1.3, z * 1.3, .1, t, 7 + i, 8 + 2 * (i % 3)), g = 2.2 + i * .4; amigo(i, p[0], p[1], p[2], al(x, z) + g * t, ['jump', 'cheer4', 'cheer1', 'dance2', 'cheer3'][i], 1 + t * 2 + i, { cabeceo: -(2.0 + .5 * i) * t, ladeo: (i % 2 ? 1 : -1) * 1.6 * t }); }); Am.flush();
    { const [x, z] = PUESTO.rey; rey(en(lanza(x, z, 0, t, 7, 7)), YAW + .7 - t, 'encabritado', .8 + t * 1.2, { cabeceo: -1.1 * t, ladeo: -.7 * t }); } { const [x, z] = PUESTO.gnomo; pon(gno, en(lanza(x, z, 0, t, 5, 11)), YAW - .6 + t * 5, 3.3, { ladeo: -3 * t, cabeceo: -2 * t, aplasta: -.12 * Math.exp(-t * 5) }); }
    { const [x, z] = PUESTO.cabezon; pon(cab, en(lanza(x, z, -.3, t, 5, 8)), YAW - .42 + t, 9, { ladeo: -1.2 * t, cabeceo: -.6 * t }); } { const [x, z] = PUESTO.castillo; Ct.pon({ pos: en(lanza(x, z, 0, t, 5, 9)), yaw: YAW + .1 - .8 * t, talla: .145, fase: t * 9, patada: .9, ladeo: .5 * t }); }
    PUESTO.ciervos.forEach(([x, z], i) => { const p = i === 1 ? [.9 + 1.6 * t, 1.2 + 4.6 * t - 3 * t * t, 1 + 11 * t] : lanza(x * 1.2, z * 1.2, 0, t, 8, 8 + i); ciervo(i, en(p), al(x, z) + t * 2, u + i, { clip: 'galopa', talla: .95, pie: -1.6 * t }); }); M.set(NC - 1, { visible: false }); M.sube();
    for (let i = 0; i < NS - 1; i++) { const p = lanza(1.6 + .2 * (i % 2), 2.4 + .1 * i, i * .33, t, 6 + i * 1.3, 5 + i * 1.6); Si.set(i, { pos: en(p), yaw: YAW + i + t * 3, talla: 1.05, ladeo: (i % 2 ? 1 : -1) * 3 * t, cabeceo: -2.4 * t, fase: t * 20, vivo: .6 }); } Si.sube(NS - 1);
    N.pose('susto', u, { k: 1 }); N.pon(en(lanza(1.4, 2.4, 1.9, t, 5, 10)), YAW - .3 + .5 * t, { mochila: false });
    // lo que lleva dentro: ciervos pequeños y galletas
    alto(0, 1.9, 0, boca); L.pon(t + .16, { boca, suelo: piso, radio: 34, escala: .95, alto: 7, dura: 2.0, cuantos: 120 });
    FL.forEach((q, i) => { const r = q.v * (1 - Math.exp(-t * 2.2)) / 1.6, p = alto(q.d[0] * r, 2 + q.d[1] * r - 2.4 * t * t, q.d[2] * r, q0); Ga.set(i, p, [q.g[0] + q.w * t, q.g[1], q.g[2] + q.w * .6 * t], q.s * smooth(0, .05, t)); }); Ga.sube(NG);
    CF.forEach((q, i) => { const r = q.v * (1 - Math.exp(-t * 2.6)) / 1.5; papel(i, alto(q.d[0] * r, 2 + q.d[1] * r - 1.2 * t * t, q.d[2] * r, q0), t * 2 + w * .4); }); sube();
    const lu = Math.exp(-w * 1.7); bola.visible = rayos.visible = onda.visible = true; bola.pos = [...boca]; bola.scale = .8 + 4.2 * (1 - Math.exp(-t * 7)); bola.mat.u.uA = 4 * Math.exp(-w * 4.2); bola.dirty = true; rayos.pos = [...boca]; rayos.rot = [0, w * .25, 0]; rayos.scale = 3 + 17 * (1 - Math.exp(-t * 5)); rayos.mat.u.uA = 1.5 * Math.exp(-w * 2.6) * (1 - smooth(.8, 1.4, w)); rayos.dirty = true;
    alto(0, .75, 0, q0); onda.pos = [...q0]; onda.dirty = true; onda.mat.u.uR = 1 + 30 * (1 - Math.exp(-t * 2.4)); onda.mat.u.uA = 1.1 * Math.exp(-w * 1.6) * (1 - smooth(.7, 1.5, w)); humo.visible = true; humo.mat.u.uU = t * 1.15; luz.pos = [...boca]; luz.radius = 26; luz.color[0] = 48 * lu; luz.color[1] = 27 * lu; luz.color[2] = 8 * lu; K.apunta(4.6 + PISTA[0], 8.2 + PISTA[1] - 1, 14);
    const g = .14 * Math.exp(-w * 3.2); return S(u, .9 - .5 * w, .45, 9.6 + .8 * w, .1 + g * Math.sin(u * 83), lerp(2.6, 5.4, smooth(.9, 1.5, w)) + g * Math.sin(u * 97), 0, 64, { roll: .04 + g * .3 * Math.sin(u * 61) });
  }
  // en lo más alto: sin prisa, cada uno a lo suyo
  function vuelan(u, x) {
    const H = 27 + 5.5 * (1 - (1 - clamp(x / 1.9)) ** 2) - 1.6 * smooth(1.9, 2.7, x), en = (a, h, c) => alto(a, H + h, c, q0), q = x / 2.7; enciende(); g1.root.visible = false;
    N.pose('sentada', u, { alto: ASIENTO, brazos: 'regazo' }); if (x > 1.35) { N.B.gira('Head', [0, 1, 0], -.5 * smooth(1.35, 1.6, x)); } const gi = .20 * Math.sin(x * 1.6), an = en(.35, -.3 + .12 * Math.sin(x * 2), 5.6), AN = [...an]; N.pon(AN, YAW + .1 + gi, { mochila: false }); Si.set(NS - 1, { pos: AN, yaw: YAW + .1 + gi, talla: 1.05, fase: 0, vivo: 0 });
    for (let i = 0; i < NS - 1; i++) Si.set(i, { pos: en([-3.4, 3.1, -1.6, 5.4, -6.2, 1.5][i] + .5 * x, [1.4, -1.6, 2.6, 2.2, -.8, 3.4][i] + (i % 2 ? .8 : -.5) * x, [3.4, 3.8, -1, -2, 0, -4][i]), yaw: i * 2 + x * (1 + i * .3), cabeceo: i + x * 1.8, ladeo: x * (i % 2 ? 1.4 : -1.1), talla: 1.05, fase: x * 16, vivo: .6 }); Si.sube(NS);
    [[-2.5, .6, 2.6], [2.9, 1.2, 1.4], [-4.4, -1.7, 1.5], [4.7, -1.4, 2.4], [.2, 2.7, -.6]].forEach(([a, h, c], i) => { en(a + (i % 2 ? .35 : -.35) * x, h + .3 * Math.sin(x * 2 + i), c); Am.set(i, { pos: q0, yaw: YAW + [.4, -.5, .8, -.6, 0][i] + .35 * x * (i % 2 ? 1 : -1), clip: ['dance', 'cheer3', 'jump', 'cheer4', 'dance2'][i], t: u * 1.1 + i, cabeceo: [-.5, -.3, -1.3, .5, -.2][i] - .35 * x, ladeo: [.5, -.6, .2, .7, -2.7][i] + .3 * x * (i % 2 ? 1 : -1), visible: true }); }); Am.flush();
    rey(en(-8.2 + 1.6 * x, 1.0 + .3 * x, -4.5), YAW + 1.15, 'galope', u * .9, { cabeceo: -.28 + .10 * Math.sin(x * 3), ladeo: .12 }); pon(gno, en(1.75 - .5 * x, -3.2 + 2.9 * x, 7.3 - .2 * x), YAW - .3 + x * 1.2, 3.3 * .62, { ladeo: .5 - x * 1.2, cabeceo: .3 * Math.sin(x * 2) });
    pon(cab, en(10.5, .5 + .4 * x, -9), YAW - .6 + .25 * x, 9, { ladeo: .45 + .28 * x, cabeceo: -.2 }); Ct.pon({ pos: en(-6.5, -1.8 + .6 * x, -19), yaw: YAW + .35 - .15 * x, talla: .145, fase: x * 3.4, patada: 1, ladeo: -.22 + .12 * x });
    [[-1.0, -2.3, 1.0], [6.6, 2.7, -3], [-7.4, 4.2, -5], [2.2, -3.0, -4]].forEach(([a, h, c], i) => ciervo(i, en(a + .7 * x * (i % 2 ? -1 : 1), h + .2 * Math.sin(x * 3 + i), c), YAW + [1.2, -1.1, .9, -1.4][i], u * 1.1 + i * .3, { clip: 'galopa', talla: .98, pie: [-.3, .35, -.5, .2][i] })); M.set(NC - 1, { visible: false }); M.sube();
    alto(0, 4, 2, boca); L.pon(1.05 + x * .42, { boca, suelo: piso, radio: 62, escala: .66, alto: 40, dura: 3.1, estorba: tapan });
    FL.forEach((f, i) => { const p = en((f.k - .5) * 26, (f.k2 - .5) * 17 + (f.k3 - .4) * 1.6 * x, 10 - f.k3 * 26); Ga.set(i, p, [f.g[0] + f.w * .3 * x, f.g[1], f.g[2] + f.w * .2 * x], f.s * .8); }); Ga.sube(NG); CF.forEach((f, i) => papel(i, en((f.k[0] - .5) * 24, (f.k[1] - .5) * 15 - 1.1 * x * f.e, 9.5 - f.k[2] * 22), x)); sube(); K.apunta(4.6 + PISTA[0], 8.2 + PISTA[1], 18, H);
    const y = H + lerp(1.9, 1.1, q), z = lerp(12.2, 11.0, q); return S(u, lerp(-1.5, 1.3, q), y - .5, z - 1.6, lerp(.2, .35, q), y - 1.35, 4, 52, { roll: lerp(-.07, .05, q), foco: null });
  }
  // los que caerían entre la cámara y Ana no salen
  const tapan = (x, z) => { const a = W(0, 0, 0, q1), dx = x - a[0], dz = z - a[2], lx = dx * ejeX[0] + dz * ejeX[1], lz = -dx * ejeX[1] + dz * ejeX[0]; return lz > 0 && Math.abs(lx) < 9 + .5 * lz; };
  const traca = (u) => (u < G.vuelan ? boom(u, u - P) : vuelan(u, u - G.vuelan));

  // ---- llueven migas ---- todos por el suelo, cada uno como ha caído, y Ana sentada. El gnomo cae el último, de pie y con la cuenta hecha
  const ANA = [1.0, 2.7], GNO = [-1.35, 3.0], MIGA = Array.from({ length: NG - 1 }, (_, i) => ({ x: (R() - .5) * 13, z: 7.5 - R() * 14, t: -1 + R() * 4.2, s: .35 + .75 * R() * R(), g: R() * TAU, w: 3 + 6 * R(), y: R() * TAU, i }));
  const libre = (x, z) => { const a = W(0, 0, 0, q1), dx = x - a[0], dz = z - a[2], lx = dx * ejeX[0] + dz * ejeX[1], lz = -dx * ejeX[1] + dz * ejeX[0]; return Math.abs(lz) < 9.5 && Math.abs(lx) < 6 && (Math.abs(lz) > 2.2 || lz > 0) && Math.abs(lx) < 3.6; };
  function fin(u) {
    const w = u - F, g = u - G.aterriza, d = u - G.faltan, z = u - G.cierre, k = u - G.toc; enciende();
    // tumbados: dos boca arriba, uno clavado de cabeza, uno de lado y uno sentado en el suelo sin entender nada
    const TB = [[-3.1, 1.2, -1.2, 'idle', -1.50, 0, .13], [3.3, .9, 0, 'cheer4', 0, PI, 1.62], [-2.3, -1.5, .6, 'idle3', -1.52, 0, .13], [2.3, -1.2, -.4, 'idle', -1.45, .5, .16], [4.5, 2.2, -1.9, 'crossed', -1.50, 0, .13]]; TB.forEach(([x, zz, y, c, ca, la, h], i) => { const b = Math.max(0, .5 - w) * .25; amigo(i, x, 0, zz, YAW + y, c, i === 1 ? u * 1.4 : u * .5 + i, { cabeceo: ca, ladeo: la + (i === 1 ? .06 * Math.sin(u * 5) : 0), bota: h + b, pos: W(x, 0, zz, q0) }); }); Am.flush();
    rey(W(-5.6, .42, -2.8, q0), YAW + 1.1, 'quieto', u, { ladeo: 1.42 }); pon(cab, W(6.2, 3.6, -6.6, q0), YAW - .3, 9, { ladeo: PI - .22 }); { const b = w < .9 ? Math.exp(-w * 5) * Math.cos(w * 13) * .25 : 0; Ct.pon({ pos: W(-3.0, 0, -10, q0), yaw: YAW + .22, talla: .145, fase: null, agacha: 1.6 - Math.max(0, b), ladeo: .05 }); }
    [[-4.6, 3.0, 1.9], [3.0, -4.2, -.6], [-1.2, -4.6, .4], [6.2, .6, -1.3]].forEach(([x, zz, y], i) => ciervo(i, W(x, 0, zz, q0), YAW + y, u + i * 2, { talla: .95 })); M.set(NC - 1, { visible: false }); M.sube();
    { const S_ = [[-4.0, 2.7, 1.5, 0], [2.4, 3.9, PI / 2, .2], [-.7, -.6, 0, PI], [4.0, -2.0, -1.4, 0], [-3.1, 4.6, 0, -PI / 2], [5.6, 3.6, .8, 0]]; S_.forEach(([x, zz, a, l], i) => Si.set(i, { pos: W(x, a && !l ? .32 : l > 3 ? .86 : Math.abs(l) > 1 ? .28 : .3, zz, q0), yaw: YAW + i * 1.7, cabeceo: a, ladeo: l, talla: 1.05, fase: 0, vivo: 0 })); }
    // Ana, en su silla
    const [ax, az] = ANA, giro = smooth(.15, .4, d) * (1 - smooth(-.25, .0, z)), no = Math.sin(z * 8) * .14 * smooth(0, .15, z) * (1 - smooth(.9, 1.2, z)); W(ax, 0, az, q0); const A0 = [...q0], ya = YAW - .12; Si.set(NS - 1, { pos: A0, yaw: ya, talla: 1.05, fase: 0, vivo: 0 }); Si.sube(NS); N.pose('sentada', u, { alto: ASIENTO + .10, brazos: 'regazo' }); N.B.gira('Head', [0, 1, 0], -.75 * giro + no); if (k > 0) N.B.gira('Head', [1, 0, 0], .16 * Math.exp(-k * 6) * Math.cos(k * 20)); N.pon(A0, ya, { mochila: false });
    // el ciervo de siempre, otra vez pequeño
    g1.pon({ pos: W(ax - 1.0, .05 * Math.abs(Math.sin(u * 7)) * smooth(.3, .6, d), az + .10, q0), yaw: YAW + .95, escala: .50, hincha: .32, cabezon: 1, t: u, ladea: .15 * Math.sin(u * 1.7), saca: smooth(.6, .9, w), panuelo: 1, fino: z >= 0 });
    // el gnomo
    { const y = g < 0 ? 26 * Math.min(1, -g / .55) : 0, a = g > 0 ? .30 * Math.exp(-g * 7) * Math.cos(g * 24) : -.12, habla = d > .05 && d < .75; gno.visible = g > -.55; if (g > -.55) pon(gno, W(GNO[0], y, GNO[1], q0), YAW + lerp(.25, .75, smooth(-.15, .1, d)), 3.3, { aplasta: a + (habla ? .05 * Math.sin(u * 42) : 0), bota: habla ? .06 * Math.abs(Math.sin(u * 21)) : 0, ladeo: habla ? .05 * Math.sin(u * 21) : 0 }); }
    alto(0, 2, 0, boca); L.pon(3.4 + w, { boca, suelo: piso, radio: 17, escala: .46, alto: 9, dura: 2.2, estorba: libre });
    // migas: caen despacio y se quedan en la hierba. La última, entera, en el sombrero
    let n = 0; for (const q of MIGA) { const t = w - q.t, y = Math.max(.02, 9.5 - 5.2 * t); if (t < 0) continue; const s = y <= .02 ? 1 : 0; Mi.set(n++, W(q.x, y, q.z, q0), s ? [.1, q.y, .1] : [q.g + q.w * t, q.y, q.g * .5 + q.w * .5 * t], q.s); }
    { const h = N.B.pos('Head'), a = N.sitio.yaw, c = Math.cos(a), s = Math.sin(a), lz = h[2] - .02, top = h[1] + .407, cy = k < 0 ? 5.0 * -k : .10 * Math.max(0, Math.sin(clamp(k / .22) * PI)) * (k < .22); if (k > -.6) Ga.set(0, [A0[0] + h[0] * c + lz * s, A0[1] + top + cy, A0[2] - h[0] * s + lz * c], [k < 0 ? k * 9 : .08, 0, k < 0 ? k * 5 : .05], 1.7); } Mi.sube(n); Ga.sube(k > -.6 ? 1 : 0);
    CF.forEach((f, i) => { const y = Math.max(.02, 1 + f.k[1] * 13 - (1.5 + f.e) * w); W((f.k[0] - .5) * 15 + (y > .02 ? .25 * Math.sin(w * 2 + i) : .25 * Math.sin(i)), y, 7.6 - f.k[2] * 17, q0); if (y > .02) papel(i, q0, w * .7); else { rC[0] = -PI / 2; rC[1] = f.g[1]; rC[2] = 0; trs(MF.subarray(i * 16, i * 16 + 16), q0, rC, f.e); } }); sube();
    polvo.visible = true; polvo.mat.u.uU = u; K.apunta(4.6 + PISTA[0], 8.2 + PISTA[1], z > 0 ? 6 : 12);
    if (d < -.02) { const q = easeOut(clamp(w / 1.8)), t = g > 0 ? .05 * Math.exp(-g * 8) * Math.sin(g * 60) : 0; return S(u, .1, lerp(2.3, 1.95, q), lerp(9.6, 9.0, q), .1, 1.35 + t, 0, 50, { mano: .5 }); }
    if (z < 0) return S(u, -.10, 1.15, 7.2 - .2 * d, -.18, 1.02, 2.8, 38, { foco: [-.2, 1, 2.9], ap: .006, mano: .5 });
    return S(u, ax + .10, 1.32, 5.05 - .12 * z, ax + .05, 1.22, az, 30, { foco: [ax, 1.3, az + .1], ap: .012, mano: .4 });
  }
  function limpia() { for (const o of [L.root, bola, rayos, onda, polvo, humo, confeti]) o.visible = false; Ga.sube(0); Mi.sube(0); luz.radius = 4; }
  limpia(); return { escenas: { decima, traca, fin }, limpia };
}
