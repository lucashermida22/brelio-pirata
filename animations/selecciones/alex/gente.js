// Alex, sus dos colegas y las dos bailarinas: avatares genéricos de Rocketbox (tools/alex_people.py). La cara de Alex es su foto, tal cual, en una careta de cartón plana;
// las bailarinas llevan la de los dos amigos que están con Alex en Tailandia (solo la cabeza, recortada y sin retocar).
import { merge, lathe, sphere, cylinder, torus, tube, box, transform, paint } from '../engine/shapes.js';
import { rng, m4, trs, hex, hash } from '../engine/math.js';
import { GLSL } from './decorado.js';

export const QUIEN = ['alex', 'col1', 'col2', 'chi1', 'chi2'];
const URL_ = Object.fromEntries(QUIEN.map((k) => [k, { p: new URL(`../assets/alex-${k}.pack`, import.meta.url).href, c: new URL(`../assets/alex-${k}-c.webp`, import.meta.url).href, n: new URL(`../assets/alex-${k}-n.webp`, import.meta.url).href }]));
const AMIGOS = { chi1: new URL('../assets/alex-careta1.webp', import.meta.url).href, chi2: new URL('../assets/alex-careta2.webp', import.meta.url).href };
const LUZ = 3.6;   // la foto de los amigos es de noche: la careta se ilumina toda por igual, sin tocar la imagen
const OJO = { h: [1.686, .094, .154], m: [1.612, .029, .076] };                // altura y fondo de los ojos, y punta de la nariz
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
const PIEL = `void surf(inout Surface s){ int k=int(vCol.r*2.55+.5); vec3 a=texture(uMap,vUV).rgb; s.albedo=a; s.ao=1.; float piel=smoothstep(1.12,1.32,a.r/max(a.g,.004))*smoothstep(1.02,1.18,a.g/max(a.b,.004))*smoothstep(.03,.10,a.r); if(k==2) piel=0.;
 s.sss=.5*piel; s.rough=mix(.74,.47,piel)+.07*noise(vUV*700.); s.sheen=(1.-piel)*.2; float agua=smoothstep(uMoja.x+.5,uMoja.x-.1,vWP.y+.25*noise(vWP.xz*9.))*uMoja.y; agua=max(agua,uMoja.z*.8); s.clear=agua*mix(.45,.9,piel); s.albedo*=mix(1.,mix(.62,.9,piel),agua); if(agua>.01){ float g=noise(vOP*230.); s.normal=normalize(s.normal+agua*.22*step(.62,g)*(vec3(noise(vOP*240.),noise(vOP*240.+9.),noise(vOP*240.+17.))-.5)); }
 if(k==2){ s.sheen=.3; s.rough=.5; } s.emissive+=s.albedo*bola(vWP,s.normal); }`;
const COSA = `void surf(inout Surface s){ s.albedo=vCol.rgb; s.ao=1.; float k=vCol.a; s.rough=mix(.12,.75,k); s.clear=(1.-k)*.8; s.sss=.3; s.emissive+=s.albedo*bola(vWP,s.normal); }`;

const pegar = (g, j) => { const n = g.position.length / 3; g.joints = new Uint8Array(n * 4); g.weights = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { g.joints[i * 4] = j; g.weights[i * 4] = 255; } return g; };
const c_ = (g, c, r = .7, p = [0, 0, 0], a = [0, 0, 0], s = 1) => transform(paint(g, hex(c), r), trs(m4(), p, a, s));

// careta de cartón: troquel ovalado, algo curvado, con canto y goma
function careta(y, z, ancho = .142, alto = .176) {
  const C = [0, y, z], R = .27, D = .003, n = 56, rings = 5;
  const pt = (a, r) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 2.35; return [Math.sign(s) * Math.abs(s) ** e * ancho * r, Math.sign(c) * Math.abs(c) ** e * alto * r]; };
  const dobla = (x, y, o) => { const a = x / R, r = R + o; return [Math.sin(a) * r + C[0], y + C[1], C[2] - R + Math.cos(a) * r - y * y * .22]; };
  const hoja = (o, rev, col) => { const p = [], uv = [], nr = [], ix = [], cc = [], S = Math.max(ancho, alto) * 2.02, k = rev ? -1 : 1; for (let j = 0; j <= rings; j++) for (let i = 0; i <= n; i++) { const [x, y] = pt(i / n * Math.PI * 2, j / rings), a = x / R, ny = y * .44 * k, l = Math.hypot(1, ny); p.push(...dobla(x, y, o)); nr.push(Math.sin(a) * k / l, ny / l, Math.cos(a) * k / l); uv.push(.5 + x / S, .5 - y / S); cc.push(col, 255, 0, 255); }
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; rev ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); } return { position: new Float32Array(p), normal: new Float32Array(nr), uv: new Float32Array(uv), index: new Uint32Array(ix), color: new Uint8Array(cc) }; };
  const canto = () => { const p = [], uv = [], nr = [], ix = [], cc = []; for (let i = 0; i <= n; i++) { const [x, y] = pt(i / n * Math.PI * 2, 1), l = Math.hypot(x / ancho / ancho, y / alto / alto); for (const o of [0, -D]) { p.push(...dobla(x, y, o)); nr.push(x / ancho / ancho / l, y / alto / alto / l, 0); uv.push(i / n, o ? 1 : 0); cc.push(128, 255, 0, 255); } } for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } return { position: new Float32Array(p), normal: new Float32Array(nr), uv: new Float32Array(uv), index: new Uint32Array(ix), color: new Uint8Array(cc) }; };
  return merge([hoja(0, false, 255), hoja(-D, true, 128), canto()]);
}
function gafas([y, z], col) { const L = []; for (const q of [1, -1]) { L.push(c_(sphere(1, 22, 12), '#050608', .0, [q * .036, y - .004, z + .036], [0, q * .16, 0], [.033, .025, .006]), c_(torus(.031, .0045, 26, 8), col, .1, [q * .036, y - .004, z + .035], [Math.PI / 2, 0, q * .16], [1.06, 1, .84]), c_(box(.005, .008, .115), col, .1, [q * .073, y + .004, z - .022], [0, q * -.08, 0])); } L.push(c_(cylinder(.0035, .0035, .022, 8), col, .1, [0, y + .004, z + .041], [0, 0, Math.PI / 2])); return merge(L); }
function collar(y, z, r, cols, seed) { const R_ = rng(seed), L = [], n = 34; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = cols[i % cols.length], p = [Math.sin(a) * r, y - .075 * (Math.cos(a) * .5 + .5) - .01, z + Math.cos(a) * r * .92]; for (let k = 0; k < 5; k++) { const b = k / 5 * 6.283 + R_(); L.push(c_(sphere(.013, 6, 4), c, .75, [p[0] * 1.03 + Math.cos(b) * .013, p[1] + Math.sin(b) * .013, p[2] + Math.sin(b * 2) * .006], [0, 0, 0], [1, 1, .6])); } L.push(c_(sphere(.006, 6, 4), '#ffd23a', .6, [p[0] * 1.09, p[1], p[2] * 1.02 + .008])); } return merge(L); }
const corona = (y, z, cols, seed) => { const R_ = rng(seed), L = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, c = cols[i % cols.length], p = [Math.sin(a) * .098, y + .098 + .02 * Math.cos(a), z - .075 + Math.cos(a) * .108]; for (let k = 0; k < 5; k++) { const b = k / 5 * 6.283 + R_(); L.push(c_(sphere(.014, 6, 4), c, .75, [p[0] + Math.cos(a) * Math.cos(b) * .016, p[1] + Math.sin(b) * .016, p[2] - Math.sin(a) * Math.cos(b) * .016])); } } return merge(L); };
// coco con pajita y sombrilla, en el puño
function coco(h, q) { const p = [h[0] + q * .085, h[1] - .015, h[2] + .055], L = [c_(lathe([[.001, -.075], [.05, -.068], [.075, -.035], [.082, 0], [.07, .045], [.052, .058]], 20), '#4f8a2a', .5, p), c_(lathe([[.052, .058], [.044, .058], [.040, .035], [.001, .030]], 20), '#f4efe0', .6, p), c_(cylinder(.004, .004, .17, 8), '#ff3d7f', .3, [p[0] + .015, p[1] + .10, p[2] + .01], [.2, 0, -.25]), c_(cylinder(.0015, .0015, .13, 5), '#caa36a', .7, [p[0] - .02, p[1] + .11, p[2]], [0, 0, .3]), c_(lathe([[.052, 0], [.03, .012], [.001, .026]], 10), '#ffb02e', .7, [p[0] - .038, p[1] + .165, p[2]], [0, 0, .3])]; return merge(L); }

// la foto se imprime tal cual y entera, con un borde blanco ancho para que se vea que es una careta de cartón; sin foto, el emoji a lo grande
export function imprime(cv, foto, emoji, fondo = '#ffd23f') {
  const g = cv.getContext('2d'), S = cv.width; g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, S, S); const w = foto?.naturalWidth || foto?.width, h = foto?.naturalHeight || foto?.height;
  if (w) { const k = Math.min(w, h), q = .87, a = S * .399 * q, b = S * .495 * q, e = 2 / 2.35, z = b * 2.04; g.save(); g.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); g.lineTo(S / 2 + Math.sign(s) * Math.abs(s) ** e * a, S / 2 - Math.sign(c) * Math.abs(c) ** e * b); } g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(foto, (w - k) / 2, (h - k) * .35, k, k, (S - z) / 2, (S - z) / 2, z, z); g.restore(); return; }
  g.fillStyle = fondo; g.fillRect(0, 0, S, S); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(S / 2, S / 2, S * .47, 0, 7); g.fill(); g.font = `${Math.round(S * .68)}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222'; g.fillText(emoji, S / 2, S * .54);
}

// cabeza ya recortada (con transparencia), centrada sobre el cartón blanco
function imprimeCabeza(cv, im) { const g = cv.getContext('2d'), S = cv.width, k = Math.min(S * .72 / im.width, S * .89 / im.height), w = im.width * k, h = im.height * k; g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, S, S); g.imageSmoothingQuality = 'high'; g.drawImage(im, (S - w) / 2, (S - h) / 2, w, h); }

export async function buildGente(E, comun, { foto = null, emoji = '😎', quien = QUIEN } = {}) {      // quien: solo parte del grupo, para otras escenas
  const root = E.group(), G = {}, lienzos = {};
  const cosa = E.mat({ name: 'abalorios', glsl: GLSL, uniforms: comun, surf: COSA });
  await Promise.all(quien.map(async (k) => {
    const [P, c, n, amigo] = await Promise.all([E.pack(URL_[k].p), bmp(URL_[k].c), bmp(URL_[k].n), AMIGOS[k] && bmp(AMIGOS[k]).catch(() => null)]), m = k.startsWith('chi'), ojo = OJO[m ? 'm' : 'h'], J = P.skel.index;
    const moja = [-.05, 1, 0], mat = E.mat({ name: 'gente ' + k, side: 'double', alphaTest: .45, map: E.tex(c, { wrap: 'clamp' }), normalMap: E.tex(n, { srgb: false, wrap: 'clamp' }), glsl: GLSL, uniforms: { ...comun, uMoja: moja }, surf: PIEL }), meshes = [{ geo: 'cuerpo', mat }];
    const FL = [['#ff3d8b', '#ffd6ec'], ['#ffb12e', '#fff1c4'], ['#ff5a36', '#ffd23a'], ['#c44bff', '#ffd6f5'], ['#ffffff', '#ffe27a']][QUIEN.indexOf(k)];
    const adorno = [pegar(collar(m ? 1.455 : 1.555, m ? -.045 : -.005, m ? .098 : .122, FL, 3 + QUIEN.indexOf(k)), J.Neck ?? J.Spine2 ?? J.Spine1)];
    if (m) { if (!amigo) adorno.push(pegar(gafas(ojo, k === 'chi1' ? '#f2f2f2' : '#ff4fa0'), J.Head)); adorno.push(pegar(corona(ojo[0], ojo[1], FL, 9), J.Head)); const h = P.extras.hand.R, g = coco(h, -1); adorno.push(pegar(g, J['R Hand'])); }
    const junta = merge(adorno); { const N = junta.position.length / 3; junta.joints = new Uint8Array(N * 4); junta.weights = new Uint8Array(N * 4); let o = 0; for (const a of adorno) { junta.joints.set(a.joints, o * 4); junta.weights.set(a.weights, o * 4); o += a.position.length / 3; } } meshes.push({ geo: E.geo(junta), mat: cosa });
    if (!m || amigo) { const cv = lienzos[k] = document.createElement('canvas'); cv.width = cv.height = 512; if (amigo) imprimeCabeza(cv, amigo); else imprime(cv, k === 'alex' ? foto : null, { alex: emoji, col1: '🐘', col2: '🐵' }[k], { alex: '#ffd23f', col1: '#7fd1ff', col2: '#ff9f6b' }[k]);
      const tx = E.tex(cv, { wrap: 'clamp' }); meshes.push({ geo: E.geo(pegar(careta(ojo[0] - (m ? .006 : .022), ojo[2] + .016, ...(k === 'alex' ? [.166, .206] : m ? [.150, .186] : [])), J.Head)), mat: E.mat({ name: 'careta ' + k, glsl: GLSL, uniforms: { ...comun, uTx: tx, uLuz: amigo ? LUZ : 1 }, surf: `void surf(inout Surface s){ s.ao=1.; if(vCol.r>.75){ s.albedo=min(texture(uTx,vUV).rgb*uLuz,vec3(.9,.88,.83))*.92; s.rough=uLuz>1.?.7:.38; s.clear=uLuz>1.?0.:.25; } else { float n=noise(vWP*90.); s.albedo=vec3(.36,.24,.14)*(.85+.3*n); s.rough=.9; } s.emissive+=s.albedo*bola(vWP,s.normal)*.5; }` }) }); }
    const crew = E.crew(P, { count: 1, meshes }); root.add(crew.root || crew); G[k] = { crew, mat, moja, clips: P.clips, info: P.extras.clips }; crew.set(0, { pos: [0, 0, 0], yaw: 0, clip: 'idle', t: 0, visible: false }); crew.flush(); }));
  const tmp = m4();
  return { root, G, lienzos, set(k, o) { G[k].crew.set(0, o); }, flush() { for (const k of quien) G[k].crew.flush(); }, joint(k, j, out = [0, 0, 0]) { G[k].crew.joint(0, j, tmp); out[0] = tmp[12]; out[1] = tmp[13]; out[2] = tmp[14]; return out; }, mat4(k, j, o) { return G[k].crew.joint(0, j, o); } };
}
