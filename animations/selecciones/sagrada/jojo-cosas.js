// Lo que usa Mati en modo JoJo: su figura con las poses, las letras ゴ de metal, la corona y la grúa del Stand, los mil puños y las palomas.
import { m4, trs, norm, sub, cross, lerp3, mulM, invert, xform, rng } from '../engine/math.js';
import { extrude, merge, box, lathe, cylinder, sphere, transform } from '../engine/shapes.js';
import { apoyo, qrot } from '../memes/cuerpos.js';
import { coloca } from '../memes/cosas.js';
const L_ = [['L', 1], ['R', -1]];

// ---- la figura ----
// Todos los planos pasan por aquí: fig.pose(nombre, t, k), fig.pon({ pos, yaw, … }) y fig.muleta(dirección). Para cambiar de muñeco basta con otra función que devuelva lo mismo.
// Las poses dan la dirección de cada brazo desde su hombro y cuánto se estira (1 = recto), sin medidas del cuerpo: valen para cualquier talla.
export function poses(P) {
  const largo = (a, b, c) => Math.hypot(...sub(P.pos(b), P.pos(a))) + Math.hypot(...sub(P.pos(c), P.pos(b)));
  const brazo = (S, dir, est = .98, polo = [0, -1, -.4]) => { const l = largo(S + ' UpperArm', S + ' Forearm', S + ' Hand') * est, h = P.pos(S + ' UpperArm'), d = norm(dir); return P.alcanza(S, [0, 1, 2].map((i) => h[i] + d[i] * l), polo); };
  const pierna = (S, dir, est = .98, polo = [0, .2, 1]) => { const l = largo(S + ' Thigh', S + ' Calf', S + ' Foot') * est, h = P.pos(S + ' Thigh'), d = norm(dir); return P.alcanza(S, [0, 1, 2].map((i) => h[i] + d[i] * l), polo, true); };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const api = {
    brazo, pierna,
    // cae a lo loco, dando manotazos
    caida(t) { P.clip('jump', .5); for (const [S, s] of L_) { brazo(S, [s * 1, .5 + .55 * Math.sin(t * 13 + s), .25 + .4 * Math.cos(t * 11 + s * 2)], .93, [0, -.4, -1]); pierna(S, [s * .45, -1, .55 * Math.sin(t * 11 + (s > 0 ? 0 : 3.1))], .86); } P.gira('Head', X, -.25); },
    // la pose absurda: cadera fuera, pecho girado, rodilla cruzada, mano en la cara y la muleta al sol
    absurda(t = 0) { P.clip('idle', 0); P.gira('Pelvis', Z, .30).gira('Spine', Z, -.34).gira('Spine1', Y, -.30).gira('Spine2', Z, -.22).gira('Spine2', X, -.20).gira('Head', Y, .30).gira('Head', Z, .24);
      pierna('L', [.62, -1, -.22], .99); pierna('R', [-.12, -.62, .55], .78, [-.5, .5, 1]); P.gira('R Foot', X, .7).gira('L Foot', X, .5);
      brazo('L', [1, .62, .10], .99, [0, -1, -.2]); P.puño('L'); brazo('R', [.42, .30, .62], .56, [-1, .1, .2]); P.gira('R Hand', Y, .5); P.gira('Spine2', X, .03 * Math.sin(t * 2)); },
    // plantado, de medio lado, con la muleta en el suelo y la otra mano en la cadera
    planta(t = 0) { P.clip('idle', t); P.gira('Spine1', Y, .22).gira('Spine2', X, -.14).gira('Head', X, .10).gira('Head', Y, -.2); pierna('R', [-.24, -1, .05], .985); pierna('L', [.20, -1, .12], .985); P.gira('L Foot', Y, .5).gira('R Foot', Y, -.35); brazo('L', [.62, -.80, .28], .86, [.7, 0, -1]); P.puño('L'); brazo('R', [-.42, -.72, .30], .74, [-1, .1, -.7]); P.puño('R', .7); },
    // andar con la muleta; t en segundos
    anda(t) { P.clip('walk2', t); P.gira('Spine1', X, -.08).gira('Head', X, .10); brazo('L', [.55, -.80, .42], .84, [.7, 0, -1]); },
    // el Stand: pecho fuera y brazos abiertos; k los sube
    stand(k = 0) { P.clip('idle', 0); P.gira('Spine1', X, -.14).gira('Head', X, .22); for (const [S, s] of L_) brazo(S, [s, -.62 + 1.1 * k, .42], .97, [0, -.3, -1]); P.puño('L'); pierna('L', [.25, -1, 0], .99); pierna('R', [-.25, -1, 0], .99); },
    // de pie frente a la pared, con la muleta plantada
    frente(t = 0) { P.clip('idle', t); P.gira('Head', X, .06); brazo('L', [.55, -.80, .30], .86, [.7, 0, -1]); },
  };
  return api;
}
// M: lo que devuelve creaMati (mati3d.js). Se encadena pose → pon → muleta o toca, y se acaba con fin(cámara)
// Ca: la careta de cartón (crearCareta). fig.careta(true) se la pone; con una matriz, está suelta por el aire; con false, no está
export function crearFigura(M, K, Ca = null) {
  const { P } = M, po = poses(P), inv = m4(); let m = m4(), llevaCareta = false;
  const cuerpo = (d) => norm([0, 1, 2].map((k) => m[k * 4] * d[0] + m[k * 4 + 1] * d[1] + m[k * 4 + 2] * d[2]));      // dirección del mundo vista desde el cuerpo
  const fig = {
    root: M.root, M, P, poses: po,
    pose(n, t = 0) { M.muleta(null); llevaCareta = false; po[n] ? po[n](t) : M.pose(n, 1, t); return fig; },
    pon({ pos, yaw = 0, cab = 0, ala = 0, piv = [0, 1, 0], s = 1, visible = true }) { m = coloca(m4(), pos, yaw, cab, ala, piv, s); M.set({ matrix: m, visible }); K.ve(M, visible); return fig; },
    hueso: (b) => { const h = M.hueso(b); return [h[12], h[13], h[14]]; },
    cara() { const h = fig.hueso('Head'), n = fig.hueso('Neck'), d = norm(sub(h, n)); return [h[0] + d[0] * .10, h[1] + d[1] * .10, h[2] + d[2] * .10, .235]; },
    // muleta agarrada por la empuñadura con la punta hacia `punta` (en el mundo)
    muleta(punta = [0, -1, 0], mano = 'L') { const d = norm(punta).map((v) => -v); P.agarra(mano, cuerpo(d)); M.muleta({ mano, dir: d }); return fig; },
    // lleva la mano a un punto del mundo; k 0…1, de donde estuviera a él
    toca(S, p, k = 1, polo = [S === 'L' ? 1 : -1, -.4, -.2]) { invert(inv, m); const q = xform(inv, p), a = P.pos(S + ' Hand'); P.alcanza(S, lerp3(a, q, k), polo); return fig; },
    careta(v) { llevaCareta = v; return fig; },
    fin(cam) { M.flush(cam); if (Ca) { const v = llevaCareta; K.ve(Ca, !!v && M.root.visible); if (v) { Ca.matrix = v === true ? mulM(m4(), M.hueso('Head'), Ca.sitio) : v; Ca.dirty = true; } } return fig; },
    // cubo que lo contiene entero: es lo que el estilo deja tal cual
    caja(aire = .3) { const p = ['Head', 'L Hand', 'R Hand', 'L Foot', 'R Foot', 'Pelvis', 'L Forearm', 'R Forearm', 'L Calf', 'R Calf'].map(fig.hueso); return [[0, 1, 2].map((k) => Math.min(...p.map((q) => q[k])) - aire), [0, 1, 2].map((k) => Math.max(...p.map((q) => q[k])) + aire)]; },
  };
  return fig;
}

// La careta de cartón de siempre, con su imagen tal cual, a la medida del Mati 3D. A: los amigos de los memes; de ellos salen el molde y la foto
export function crearCareta(E, A, pack, oro = false) {
  const o = A.crews[0].objs[1], b = pack.skel.bind, j = pack.skel.index.Head * 16, mat = E.mat({ name: 'careta de Mati', unlit: true, side: 'double', uniforms: { uFoto: o.mat.u.uFoto, uOro: oro ? 1 : 0 }, surf: `void surf(inout Surface s){ vec3 c=vCol.r>.75?texture(uFoto,vec3(vUV,0.)).rgb:vCol.r>.25?vec3(.42,.27,.145):vec3(.8); s.albedo=c; }` });
  const r = E.obj({ geo: o.geo, mat, static: false, cull: false }); const h = [b[j + 12], b[j + 13], b[j + 14]], B = m4(); B.set(b.subarray(j, j + 16)); r.sitio = mulM(m4(), invert(m4(), B), trs(m4(), [h[0] * -.16, h[1] * -.16 + .01, h[2] * -.16 + .035], [0, 0, 0], 1.16)); r.centro = [h[0], h[1] + .10, h[2] + .10]; return r;
}

// ---- ゴ ----
// letras macizas de un metro de alto; pon(i, matriz, color) y sube()
const TRAZOS = [[[18, 26], [70, 20], [72, 84], [16, 90], [18, 74], [56, 70], [55, 38], [20, 42]], [[70, 8], [77, 6], [84, 22], [77, 25]], [[82, 4], [89, 2], [96, 18], [89, 21]]].map((P) => P.map(([x, y]) => [(x - 54) / 88 - (.5 - y / 92) * -.16, .5 - (y - 2) / 88]));
export function crearLetras(E, n = 12) {
  const M = new Float32Array(n * 16), D = new Float32Array(n * 4), geo = E.geo(merge(TRAZOS.map((P) => extrude(P, .20))));
  const mat = E.mat({ name: 'letra ゴ', surf: 'void surf(inout Surface s){ vec3 n=abs(normalize(cross(dFdx(vWP),dFdy(vWP)))); float f=smoothstep(.09,.099,abs(vOP.z)); s.albedo=vInst.rgb*mix(.28,1.,f); s.emissive=vInst.rgb*vInst.a*mix(.12,.9,f); s.rough=.38; s.clear=.6; s.ao=1.; }' });
  const root = E.obj({ geo, mat, instances: M, inst: D, static: false, cull: false }), cero = m4(); cero.fill(0); const api = {
    root, n, vacia() { for (let i = 0; i < n; i++) M.set(cero, i * 16); }, pon(i, m, c, luz = 1) { M.set(m, i * 16); D.set([...c, luz], i * 4); }, sube() { root.setInstances(M, n, D); },
    // de cara a `ojo`, temblando a saltos como en el papel
    flota(i, p, h, ojo, t, c, giro = 0, luz = 1) { const j = Math.floor(t * 12) + i * 7, r = (k) => { const s = Math.sin(j * k) * 437.5; return s - Math.floor(s) - .5; }, y = Math.atan2(ojo[0] - p[0], ojo[2] - p[2]); api.pon(i, coloca(m4(), [p[0] + r(3.1) * .04 * h, p[1] + r(5.7) * .04 * h, p[2]], y + .35 * Math.sin(i * 2.4), 0, giro + r(9.3) * .10, [0, 0, 0], h * (1 + .06 * r(7.7))), c, luz); },
  };
  api.vacia(); return api;
}

// ---- el Stand ----
const pieza = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
const ORO = `vec3 oro(vec3 n,vec3 v,vec3 claro,vec3 osc){ float d=dot(n,normalize(vec3(-.5,.75,.6)))*.5+.5,f=pow(1.-max(dot(n,v),0.),2.); return mix(osc,claro,step(.52,d))*1.25+vec3(1.,.72,.25)*f*1.1; }`;
// corona: ocho torres de la basílica en corro. Origen en el centro, medidas del cuerpo en metros
export function crearCorona(E) {
  const L = [pieza(cylinder(.128, .134, .035, 28, false), [0, .01, 0])]; for (let i = 0; i < 9; i++) { const a = i * 6.2832 / 9, h = i % 3 ? .15 : .21; L.push(pieza(lathe([[.030, 0], [.030, h * .25], [.026, h * .55], [.015, h * .85], [.006, h]], 10), [Math.sin(a) * .128, .02, Math.cos(a) * .128])); for (const r of [[0, 0, 0], [0, 0, 1.571]]) L.push(pieza(box(.009, .034, .009), [Math.sin(a) * .128, .02 + h + .012, Math.cos(a) * .128], r)); }
  return E.obj({ geo: E.geo(merge(L)), static: false, cull: false, mat: E.mat({ name: 'corona de torres', unlit: true, side: 'double', cast: false, glsl: ORO, surf: `void surf(inout Surface s){ vec3 n=normalize(vN),v=normalize(uCam-vWP); if(!gl_FrontFacing) n=-n; vec3 c=oro(n,v,vec3(1.,.86,.42),vec3(.62,.20,.04)); float a=atan(vOP.x,vOP.z); c*=mix(1.,.45,step(.5,fract(vOP.y*42.))*step(.045,vOP.y)); s.albedo=c; }` }) });
}
// grúa de obra por muleta: la empuñadura en el origen, la punta hacia -Y y la pluma a un lado
export function crearGrua(E) {
  const L = [], palo = (a, b, g = .006) => { const d = sub(b, a), l = Math.hypot(...d), M_ = apoyo([0, 1, 2].map((k) => (a[k] + b[k]) / 2), d, Math.abs(d[2]) > l * .9 ? [1, 0, 0] : [0, 0, 1]); L.push(transform(box(g, l, g), M_)); }, w = .026;
  for (const [x, z] of [[-w, -w], [w, -w], [w, w], [-w, w]]) palo([x, -1.25, z], [x, .30, z], .009);
  for (let i = 0; i < 24; i++) { const y = -1.25 + i * .0646, z = y + .0646, s = i % 2 ? 1 : -1; for (const q of [-w, w]) { palo([-w * s, y, q], [w * s, z, q]); palo([q, y, -w * s], [q, z, w * s]); } }
  for (const z of [-w, w]) palo([-.36, .30, z], [1.02, .30, z], .010); palo([-.10, .37, 0], [1.02, .335, 0], .009); for (let i = 0; i < 17; i++) { const x = -.02 + i * .061; palo([x, .30, i % 2 ? w : -w], [x + .061, .36 - .0015 * i, 0]); palo([x + .061, .36 - .0015 * i, 0], [x + .1, .30, i % 2 ? -w : w]); }
  palo([0, .30, 0], [0, .52, 0], .014); palo([0, .52, 0], [.72, .345, 0], .005); palo([0, .52, 0], [-.34, .305, 0], .005); L.push(pieza(box(.10, .09, .06), [-.30, .255, 0]), pieza(box(.07, .07, .06), [.06, .245, 0])); palo([.80, .30, 0], [.80, .06, 0], .004); L.push(pieza(box(.03, .035, .03), [.80, .05, 0]));
  return E.obj({ geo: E.geo(merge(L)), static: false, cull: false, mat: E.mat({ name: 'grúa por muleta', unlit: true, side: 'double', cast: false, glsl: ORO, surf: 'void surf(inout Surface s){ vec3 n=normalize(vN),v=normalize(uCam-vWP); if(!gl_FrontFacing) n=-n; s.albedo=oro(n,v,vec3(1.,.74,.16),vec3(.70,.26,.03)); }' }) });
}

// ---- los mil puños ----
// El antebrazo del Stand con el puño cerrado, recortado de su malla. lista: [{ p, d, s, f, g }] nudillos en el mundo, hacia dónde pega, tamaño, fase 0…1 y hueco al frenar en metros
export function crearPunos(E, M, lista) {
  const { P, PK } = M, D = PK.data.mati, X = M.crew.pose(0), nom = PK.skel.names; P.clip('idle', 0); poses(P).brazo('R', [0, 0, 1], 1); P.puño('R');
  const o = P.pos('R Finger2'), f = norm(sub(o, P.pos('R Forearm'))), z = f, x = norm(cross([0, 1, 0], z)), y = cross(z, x), gira = (v) => [x[0] * v[0] + x[1] * v[1] + x[2] * v[2], y[0] * v[0] + y[1] * v[1] + y[2] * v[2], z[0] * v[0] + z[1] * v[1] + z[2] * v[2]];
  const n = D.position.length / 3, vale = new Uint8Array(n), nuevo = new Int32Array(n).fill(-1), p = [], q = [], c = [], I = [], kn = D.normal ? D.normal.length / n : 0;
  for (let i = 0; i < n; i++) { let w = 0, b = 0; for (let k = 0; k < 4; k++) if (D.weights[i * 4 + k] > w) { w = D.weights[i * 4 + k]; b = D.joints[i * 4 + k]; } vale[i] = /^R (Forearm|Hand|Finger)/.test(nom[b]) ? 1 : 0; }
  const mete = (i) => { if (nuevo[i] >= 0) return nuevo[i]; const v = [0, 1, 2].map((k) => D.position[i * 3 + k]), u = kn ? [0, 1, 2].map((k) => D.normal[i * kn + k] / (D.normal instanceof Int16Array ? 32767 : 1)) : [0, 0, 1], a = [0, 0, 0], e = [0, 0, 0]; let W = 0; for (let k = 0; k < 4; k++) { const w = D.weights[i * 4 + k] / 255; if (!w) continue; W += w; const j = D.joints[i * 4 + k] * 8, Q = [X[j], X[j + 1], X[j + 2], X[j + 3]], r = qrot(Q, v), s = qrot(Q, u); for (let h = 0; h < 3; h++) { a[h] += w * (r[h] + X[j + 4 + h]); e[h] += w * s[h]; } } p.push(...gira(sub(a.map((t) => t / W), o))); q.push(...gira(norm(e))); c.push(D.color[i * 4], 0, 0, 255); return nuevo[i] = p.length / 3 - 1; };
  for (let i = 0; i < D.index.length; i += 3) { const [a, b, e] = [D.index[i], D.index[i + 1], D.index[i + 2]]; if (vale[a] && vale[b] && vale[e]) I.push(mete(a), mete(b), mete(e)); }
  // estela: un cono que se afina hacia atrás
  const est = pieza(cylinder(.004, .046, 1.5, 9, false), [0, 0, -.98], [Math.PI / 2, 0, 0]), n0 = p.length / 3; p.push(...est.position); q.push(...est.normal); for (let i = 0; i < est.position.length / 3; i++) c.push(255, 0, 0, 255); for (const i of est.index) I.push(i + n0);
  const N = lista.length, IM = new Float32Array(N * 16), ID = new Float32Array(N * 4); lista.forEach((l, i) => { const zz = norm(l.d), g = l.g_ || 0, xx = norm(cross([Math.sin(g), Math.cos(g), 0], zz)), yy = cross(zz, xx); IM.set([...xx.map((v) => v * l.s), 0, ...yy.map((v) => v * l.s), 0, ...zz.map((v) => v * l.s), 0, ...l.p, 1], i * 16); ID.set([l.f, l.g / l.s, l.s, i], i * 4); });
  // uT: segundos desde que empieza la lluvia · uPara: cuándo frenan · uDa: cuándo llegan todos de golpe
  const mat = E.mat({ name: 'puños de luz', unlit: true, side: 'double', cast: false, uniforms: { uT: 0, uPara: 1.9, uDa: 99 }, glsl: ORO,
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float f=iData.x,sale=smoothstep(f*.75,f*.75+.12,uT); float c=fract(uT*(3.1+1.3*fract(f*7.3))+f*9.); float at=c<.35?1.-c/.35:(c-.35)/.65; at=at*at*7./iData.z+.02; float fr=smoothstep(uPara-.16,uPara,uT); float ent=max(0.,1.-(uT-f*.75)*5.)*30./iData.z; at=mix(at+ent,iData.y,fr); if(uT>uDa){ float k=uT-uDa; at=mix(iData.y,-.06,min(1.,k*16.)); sale*=1.-smoothstep(.16,.42,k); } bool est=P.z<-.30&&aCol.r>.9; if(est){ P.xy*=mix(1.,.55,fr); P.z*=mix(1.,.55,fr); } P*=sale; P.z-=at; }`,
    surf: 'void surf(inout Surface s){ vec3 n=normalize(vN),v=normalize(uCam-vWP); if(!gl_FrontFacing) n=-n; int z=int(vCol.r*255./16.+.5); if(vCol.r>.9) s.albedo=vec3(1.,.70,.20)*1.3; else s.albedo=z==3?vec3(1.3,1.2,.9):oro(n,v,vec3(1.,.70,.22),vec3(.72,.24,.05)); }' });
  const root = E.obj({ geo: E.geo({ position: new Float32Array(p), normal: new Float32Array(q), color: new Uint8Array(c), index: new Uint32Array(I) }), mat, instances: IM, inst: ID, cull: false }); return { root, tris: I.length / 3, set(t, para = 1.9, da = 99) { mat.u.uT = t; mat.u.uPara = para; mat.u.uDa = da; } };
}

// ---- palomas ----
// lista: [{ pos, yaw, s }]; set(t) mueve las alas, y con t quieto se quedan quietas
export function crearPalomas(E, lista) {
  const cuerpo = pieza(sphere(1, 12, 8), [0, 0, 0], [0, 0, 0], [.055, .055, .15]), cabeza = pieza(sphere(1, 10, 6), [0, .05, .14], [0, 0, 0], [.034, .036, .042]), pico = pieza(cylinder(.010, .001, .04, 6), [0, .045, .19], [Math.PI / 2, 0, 0]), cola = pieza(box(.075, .008, .13), [0, .005, -.19]), ala = (s) => { const P = [[s * .03, .02, .08], [s * .20, .02, .10], [s * .36, .02, -.03], [s * .19, .02, -.09], [s * .03, .02, -.08]]; return { position: new Float32Array(P.flat()), normal: new Float32Array(P.flatMap(() => [0, 1, 0])), uv: new Float32Array(10), index: new Uint32Array(s > 0 ? [0, 1, 3, 1, 2, 3, 0, 3, 4] : [0, 3, 1, 1, 3, 2, 0, 4, 3]) }; };
  const n = lista.length, IM = new Float32Array(n * 16), ID = new Float32Array(n * 4), R = rng(4); lista.forEach((l, i) => { IM.set(coloca(m4(), l.pos, l.yaw, .1, (R() - .5) * .6, [0, 0, 0], l.s || 1.5), i * 16); ID.set([R(), R(), 0, 0], i * 4); });
  const mat = E.mat({ name: 'paloma', side: 'double', uniforms: { uT: 0 }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=sin(uT*24.+iData.x*6.283)*.95,k=max(abs(P.x)-.03,0.); if(k>.03){ P.y+=k*sin(a); P.x=sign(P.x)*(.03+k*cos(a)); } P+=vec3(0.,.12*sin(uT*2.+iData.y*6.),uT*3.2); }', surf: 'void surf(inout Surface s){ vec3 o=vOP; vec3 c=mix(vec3(.30,.32,.37),vec3(.62,.64,.68),vInst.y); if(o.z>.09) c=vec3(.10,.16,.15); if(abs(o.x)>.24||o.z<-.22) c=vec3(.07); s.albedo=c; s.rough=.7; s.ao=1.; }' });
  const root = E.obj({ geo: E.geo(merge([cuerpo, cabeza, pico, cola, ala(1), ala(-1)])), mat, instances: IM, inst: ID, cull: false }); return { root, set(t) { mat.u.uT = t; } };
}
