// Los jugadores: cuerpo de futbolista con la equipación pintada, seis cabezas distintas y careta de cartón con la foto (o el emoji) de cada amigo.
// Una sola llamada de dibujo para todos los cuerpos, otra para las caretas y una por cada cabeza distinta. El pack sale de tools/players_*.py (Rocketbox, MIT).
import { merge } from '../engine/shapes.js';
import { rng, m4, invert, mulM } from '../engine/math.js';
import * as KITS from './kits.js';

const FILES = { pack: new URL('../assets/players.pack', import.meta.url).href, body: new URL('../assets/players-body.webp', import.meta.url).href, bodyN: new URL('../assets/players-body-n.webp', import.meta.url).href, headsN: new URL('../assets/players-heads-n.webp', import.meta.url).href, hair: new URL('../assets/players-hair.webp', import.meta.url).href,
  heads: [new URL('../assets/players-head0.webp', import.meta.url).href, new URL('../assets/players-head1.webp', import.meta.url).href, new URL('../assets/players-head2.webp', import.meta.url).href, new URL('../assets/players-head3.webp', import.meta.url).href, new URL('../assets/players-head4.webp', import.meta.url).href, new URL('../assets/players-head5.webp', import.meta.url).href] };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Dónde caen cuello, hombros y sisas en esta malla (820 px por metro)
Object.assign(KITS.FIT, { neckW: 50, neckFront: 40, neckBack: 11, shoulderX: 184, shoulderY: 46 });

const TELA = `
const vec4 ZR[9]=vec4[9](vec4(0.,0.,8.,8.),vec4(0.,0.,512.,576.),vec4(512.,0.,512.,576.),vec4(0.,576.,256.,256.),vec4(256.,576.,256.,256.),vec4(512.,576.,256.,256.),vec4(768.,576.,256.,256.),vec4(0.,832.,256.,192.),vec4(256.,832.,256.,192.));
vec3 kit(int z,vec2 p){ vec4 r=ZR[z]; vec2 a=dFdx(p)/1024.,b=dFdy(p)/1024.; if(z==7) p.x=mod(p.x,256.); else { p.x=abs(p.x); p.x=r.z-abs(r.z-p.x); } p=clamp(p,vec2(1.),r.zw-1.); return textureGrad(uKit,vec3((r.xy+p)/1024.,vInst.x),a*.8,b*.8).rgb; }`;

function materials(E, tx, tones) {
  const T = new Float32Array(24); tones.forEach((c, i) => T.set([...c, 0], i * 4));
  const body = E.mat({ name: 'jugador', color: [1, 1, 1], side: 'double', roughness: .7, uniforms: { uKit: tx.kits, uBody: tx.body, uBodyN: tx.bodyN, uTone: T }, glsl: TELA, surf: `void surf(inout Surface s){
    int z=int(vCol.r*255./16.+.5); vec4 n4=texture(uBodyN,vUV); vec3 d=texture(uBody,vUV).rgb; vec2 t=n4.xy*2.-1.; t.y=-t.y; float ao=vCol.g; s.ao=ao;
    float dist=length(uCam-vWP);
    if(z==0){            // piel: tono de cada uno, poros, vello y un poco de sudor
      vec3 tone=uTone[int(vInst.y+.5)].rgb; s.albedo=d*tone*mix(.75,1.,ao); float sw=smoothstep(.42,.72,noise(vOP*vec3(23.,17.,23.)+vInst.z*7.)); s.rough=mix(.56,.34,sw*.8+n4.z*.35); s.sss=.65;
      float near=clamp(2.6-dist*.6,0.,1.); if(near>0.){ float g=noise(vOP*620.); t+=near*.10*(vec2(noise(vOP*900.),noise(vOP*900.+31.))-.5); s.rough-=near*.12*smoothstep(.78,.9,g)*sw; }
      s.normal=perturb(s.normal,vWP,vUV,vec3(t*1.1,sqrt(max(0.,1.-dot(t,t)))));
    } else if(z==8){     // botas: el dibujo de la bota original teñido con el color del país
      vec3 c=textureLod(uKit,vec3((256.+236.)/1024.,(832.+160.)/1024.,vInst.x),2.).rgb; float w=dot(d,vec3(.3333)); s.albedo=mix(d,c*w*1.25,smoothstep(.04,.3,w))*mix(.6,1.,ao); s.rough=mix(.48,.3,n4.z); s.clear=.35; s.normal=perturb(s.normal,vWP,vUV,vec3(t,sqrt(max(0.,1.-dot(t,t)))));
    } else {             // tela: atlas de la equipación × pliegues
      vec3 c=kit(z,vUV2); float f=d.g/.2159; f=pow(f,z==7?.45:.62); s.albedo=c*f*mix(.55,1.,ao); s.rough=z==7?.92:.66; s.sheen=z==7?.7:.45;
      float near=clamp(1.-dist*.32,0.,1.); if(near>0.){ vec2 q=vUV2*3.14159*.8; t+=near*.11*vec2(sin(q.x)*cos(q.y*.5),cos(q.x*.5)*sin(q.y)); }
      s.normal=perturb(s.normal,vWP,vUV,vec3(t*1.25,sqrt(max(.05,1.-dot(t,t)))));
      if(!gl_FrontFacing){ s.albedo*=.30; s.ao*=.35; s.sheen=0.; s.rough=.95; }      // el revés de la tela, por dentro del cuello y las mangas
    }
  }` });
  const HEAD = `void surf(inout Surface s){ float k=floor(vCol.b*255.+.5); vec4 c=texture(uHead,vec3(vUV,k)); vec3 n4=texture(uHeadN,vec3(vUV,k)).rgb; vec2 t=n4.xy*2.-1.; t.y=-t.y; vec3 d=c.rgb;
    float sk=smoothstep(.012,.05,d.r-d.b)*smoothstep(.03,.12,d.r); s.albedo=d; s.ao=vCol.g; s.sss=.65*sk; s.rough=mix(.82,mix(.52,.36,n4.b),sk); s.albedo*=mix(.8,1.,sk); s.sheen=0.;
    if(vUV.y>.8&&vUV.x>.18&&vUV.x<.36){ s.rough=.12; s.clear=1.; s.sss=0.; }
    s.normal=perturb(s.normal,vWP,vUV,vec3(t,sqrt(max(.05,1.-dot(t,t)))));`;
  const head = E.mat({ name: 'cabeza', color: [1, 1, 1], uniforms: { uHead: tx.heads, uHeadN: tx.headsN }, surf: HEAD + ' }' });
  const hair = E.mat({ name: 'rastas', color: [1, 1, 1], side: 'double', alphaTest: .42, uniforms: { uHair: tx.hair }, surf: `void surf(inout Surface s){ vec4 c=texture(uHair,vec3(vUV,step(2.,vCol.b*255.))); s.albedo=c.rgb/max(c.a,.35); s.alpha=c.a; s.rough=.74; s.sheen=.04; s.ao=.8*clamp(.35+length(vOP.xz-vec2(0.,-.01))*5.,.3,1.); }` });
  // careta: vCol.r = 1 lámina impresa, .5 cartón (canto y reverso), 0 goma elástica
  const mask = E.mat({ name: 'careta', color: [1, 1, 1], uniforms: { uFoto: tx.fotos }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ if(iData.w<.5) P=vec3(0.,1.6,0.); }`, surf: `void surf(inout Surface s){ s.ao=vCol.g;
    if(vCol.r>.75){ s.albedo=texture(uFoto,vec3(vUV,vInst.x)).rgb; s.rough=.46; s.normal=normalize(s.normal+.012*(vec3(noise(vOP*60.),noise(vOP*60.+9.),noise(vOP*60.+17.))-.5)); }
    else if(vCol.r>.25){ float w=noise(vOP*vec3(900.,60.,900.))*.5+noise(vOP*240.)*.5; s.albedo=vec3(.42,.27,.145)*(.72+.5*w); s.rough=.92; }
    else { s.albedo=vec3(.82,.82,.80)*(.75+.25*sin(vUV.x*900.)); s.rough=.8; s.sheen=.3; } }` });
  // sombra: silueta ligera del cuerpo entero; en el pase de color no se ve
  const shade = E.mat({ name: 'jugador (silueta)', color: [0, 0, 0], surf: `void surf(inout Surface s){
#ifndef DEPTH
    discard;
#endif
  }` });
  return { body, head, hair, mask, shade };
}

// Careta troquelada: óvalo de cartón de 3 mm con curva suave y goma alrededor de la cabeza; todo pegado al hueso de la cabeza
export function maskGeo(P) {
  const HX = .142, HY = .176, C = [0, 1.672, .172], R = .27, D = .003, n = 56, rings = 5, parts = [];
  const pt = (a, r) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 2.35, x = Math.sign(s) * Math.abs(s) ** e * HX * r, y = Math.sign(c) * Math.abs(c) ** e * HY * r * (c < 0 ? 1.02 : .98); return [x, y]; };
  const bend = (x, y, o) => { const a = x / R, r = R + o; return [Math.sin(a) * r + C[0], y + C[1] - (y * y) * .0, C[2] - R + Math.cos(a) * r - y * y * .22 - .006 * Math.sin(y * 9 + 1)]; };
  const sheet = (o, flip, col) => { const p = [], uv = [], nr = [], ix = [], cc = []; const S = Math.max(HX, HY) * 2.02;
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= n; i++) { const [x, y] = pt(i / n * Math.PI * 2, j / rings), q = bend(x, y, o), a = x / R, k = flip ? -1 : 1, ny = y * .44 * k, l = Math.hypot(1, ny); p.push(...q); nr.push(Math.sin(a) * k / l, ny / l, Math.cos(a) * k / l); uv.push(.5 + x / S, .5 - y / S); cc.push(col, 255, 0, 255); }
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); }
    return { position: new Float32Array(p), normal: new Float32Array(nr), uv: new Float32Array(uv), index: new Uint32Array(ix), color: new Uint8Array(cc) }; };
  const edge = () => { const p = [], uv = [], nr = [], ix = [], cc = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, [x, y] = pt(t, 1), l = Math.hypot(x / HX / HX, y / HY / HY); for (const o of [0, -D]) { p.push(...bend(x, y, o)); nr.push(x / HX / HX / l, y / HY / HY / l, 0); uv.push(i / n, o ? 1 : 0); cc.push(128, 255, 0, 255); } } for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } return { position: new Float32Array(p), normal: new Float32Array(nr), uv: new Float32Array(uv), index: new Uint32Array(ix), color: new Uint8Array(cc) }; };
  // goma: de sien a sien por detrás de la cabeza
  const band = () => { const p = [], uv = [], nr = [], ix = [], cc = [], m = 32, z0 = bend(HX * .93, 0, -D)[2]; for (let i = 0; i <= m; i++) { const u = i / m, a = Math.PI * u, x = Math.cos(a) * .128 * (1 - .22 * Math.sin(a) ** 2), z = lerpz(z0, -.128, Math.sin(a)), y = C[1] + .012 + .012 * Math.sin(a), l = Math.hypot(x, z * .8 - .02) || 1; for (const o of [.0045, -.0045]) { p.push(x, y + o, z); nr.push(x / l, 0, (z * .8 - .02) / l); uv.push(u, o > 0 ? 0 : 1); cc.push(0, 230, 0, 255); } } for (let i = 0; i < m; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } return { position: new Float32Array(p), normal: new Float32Array(nr), uv: new Float32Array(uv), index: new Uint32Array(ix), color: new Uint8Array(cc) }; };
  const lerpz = (a, b, s) => a + (b - a) * Math.min(1, s * 1.05);
  const g = merge([sheet(0, false, 255), sheet(-D, true, 128), edge(), band()]), N = g.position.length / 3, h = P.skel.index.Head; g.joints = new Uint8Array(N * 4); g.weights = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { g.joints[i * 4] = h; g.weights[i * 4] = 255; } return g;
}
// La foto se imprime tal cual, recortada al cuadrado (el óvalo lo hace el troquel); sin foto, el emoji a lo grande
function printMask(cv, p) {
  const g = cv.getContext('2d'), S = cv.width; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, S, S); const im = p.photo;
  if (im && (im.naturalWidth || im.width)) { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(im, (w - k) / 2, (h - k) * .35, k, k, 0, 0, S, S); }
  else { const c = p.country?.led || ['#ffd23f']; g.fillStyle = c[1] || c[0]; g.fillRect(0, 0, S, S); g.fillStyle = 'rgba(255,255,255,.82)'; g.beginPath(); g.arc(S / 2, S / 2, S * .47, 0, 7); g.fill(); g.font = `${Math.round(S * .66)}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222'; g.fillText(p.emoji || '⚽', S / 2, S * .54); }
}
export const HEADS = 6, SPACING = .66;   // separación entre jugadores para que los brazos por los hombros encajen

export async function createPlayers(E, { people = [], paintKit = KITS.paintKit, q = 1, masks = true, seed = 7 } = {}) {
  const n = Math.max(1, people.length), size = q < .7 ? 512 : 1024, photo = q < .7 ? 256 : 512;
  const [P, body, bodyN, headsN, hair, ...hs] = await Promise.all([E.pack(FILES.pack), ...[FILES.body, FILES.bodyN, FILES.headsN, FILES.hair, ...FILES.heads].map(bmp), KITS.loadFont()]); hs.length = HEADS;
  const tx = { body: E.tex(body, { srgb: true, wrap: 'clamp' }), bodyN: E.tex(bodyN, { srgb: false, wrap: 'clamp' }), heads: E.tex({ width: hs[0].width, height: hs[0].height, layers: HEADS, format: 'rgba8' }, { srgb: true, wrap: 'clamp' }), headsN: E.tex({ width: headsN.width, height: headsN.width, layers: HEADS, format: 'rgba8' }, { srgb: false, wrap: 'clamp' }),
    kits: E.tex({ width: size, height: size, layers: n, format: 'rgba8' }, { srgb: true, wrap: 'clamp', aniso: 8 }), fotos: E.tex({ width: photo, height: photo, layers: n, format: 'rgba8' }, { srgb: true, wrap: 'clamp' }) };
  const w = headsN.width, c0 = mk(w), g0 = c0.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < HEADS; i++) { await E.turno?.(); tx.heads.layer(i, hs[i], i === HEADS - 1); await E.respira(); g0.drawImage(headsN, 0, -i * w); tx.headsN.layer(i, c0, i === HEADS - 1); }      // turno: montada por adelantado, de una en una
  const hw = hair.width, c1 = mk(hw), g1 = c1.getContext('2d', { willReadFrequently: true }); tx.hair = E.tex({ width: hw, height: hw, layers: 2, format: 'rgba8' }, { srgb: true, wrap: 'clamp' }); for (let i = 0; i < 2; i++) { g1.clearRect(0, 0, hw, hw); g1.drawImage(hair, 0, -i * hw); tx.hair.layer(i, c1, i === 1); } [body, bodyN, headsN, hair, ...hs].forEach((b) => b.close());
  const kc = mk(size), kg = kc.getContext('2d'), fc = mk(photo);
  for (let i = 0; i < people.length; i++) { const p = people[i]; await E.respira(); paintKit(kg, p.country, { name: p.shirt || p.name, number: p.number, captain: !!p.captain, keeper: !!p.keeper }, size); await E.respira(); tx.kits.layer(i, kc, i === n - 1); await E.respira(); printMask(fc, p); tx.fotos.layer(i, fc, i === n - 1); }
  await E.respira(); const M = materials(E, tx, P.extras.tones), root = E.group(), R = rng(seed), state = [];
  // reparto de cabezas: barajadas y sin repetir la del vecino
  const bag = []; const headOf = people.map((p, i) => { if (p.head !== undefined) return p.head; if (!bag.length) { bag.push(0, 1, 2, 3, 4, 5); bag.sort(() => R() - .5); } return bag.pop(); });
  const mg = E.geo(maskGeo(P)), bodies = E.crew(P, { count: n, meshes: [{ geo: 'body', mat: M.body, cast: false }, { geo: mg, mat: M.mask }, { geo: 'shadow', mat: M.shade, order: 9 }] }); root.add(bodies);
  const crews = [], slot = []; for (let k = 0; k < HEADS; k++) { const L = headOf.map((h, i) => (h === k ? i : -1)).filter((i) => i >= 0); if (!L.length) continue; const meshes = [{ geo: 'head' + k, mat: M.head, cast: false }]; if (P.geo['hair' + k]) meshes.push({ geo: 'hair' + k, mat: M.hair }); const c = E.crew(P, { count: L.length, meshes }); root.add(c); crews.push(c); L.forEach((i, j) => { slot[i] = [c, j]; }); }
  for (let i = 0; i < n; i++) state.push({ mask: masks && !people[i]?.nomask, scale: people[i]?.scale || .965 + R() * .07, seed: R() });
  const tmp = m4(), a = m4(), b = m4(), inv = m4(); let trophyOn = null, trophy = null, peana = 0;      // peana: altura del agarre respecto al origen de la copa
  const api = {
    root, count: n, pack: P, clips: P.clips, info: P.extras.clips, marks: P.extras.marks || {}, spacing: SPACING, bodies,
    // estado de un jugador: { pos, yaw, clip, t, clip2, t2, blend, visible, scale, mask }
    set(i, s) { const st = state[i]; if (s.mask !== undefined) st.mask = s.mask; const o = { ...s, scale: s.scale ?? st.scale, data: [i, headOf[i], st.seed, st.mask ? 1 : 0] }; bodies.set(i, o); if (slot[i]) slot[i][0].set(slot[i][1], o); },
    flush() { bodies.flush(); for (const c of crews) c.flush(); if (trophyOn !== null && trophy) placeTrophy(); },
    headPos(i, out = [0, 0, 0]) { bodies.joint(i, 'Head', tmp); out[0] = tmp[12]; out[1] = tmp[13] + .1; out[2] = tmp[14]; return out; },
    joint: (i, name, out) => bodies.joint(i, name, out),
    // entre las palmas, vertical según el cuerpo: donde se agarra la copa (por la peana)
    grip(i, out = m4()) {
      const L = palm(i, 'L', [0, 0, 0]), Q = palm(i, 'R', [0, 0, 0]), y = bodies.state[i].yaw, X = unit(L.map((v, k) => v - Q[k])), F = [Math.sin(y), 0, Math.cos(y)], U = unit(cross(F, X)), Z = cross(X, U);
      out.set([...X, 0, ...U, 0, ...Z, 0, (L[0] + Q[0]) / 2, (L[1] + Q[1]) / 2, (L[2] + Q[2]) / 2, 1]); return out;
    },
    // dónde poner al que chuta para que en t = marks.kick.contact la bota toque un balón que está en `ball` = [x, y, z]
    kickPos(ball, yaw = 0, scale = 1) { const [bx, , bz] = api.marks.kick.ball, c = Math.cos(yaw), s = Math.sin(yaw); return [ball[0] - (bx * c + bz * s) * scale, ball[1] - .11, ball[2] - (bz * c - bx * s) * scale]; },
    setTrophy(i, node) { trophyOn = i; if (node) { trophy = node.cup || node.trophy || node; peana = (node.grip ? node.grip[2][1] + .012 : 0) - (node.cup ? node.gripY || 0 : 0); } },
    repaint(i, p) { paintKit(kg, p.country, { name: p.shirt || p.name, number: p.number, captain: !!p.captain }, size); tx.kits.layer(i, kc, true); printMask(fc, p); tx.fotos.layer(i, fc, true); },
    update() {},
  };
  const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, cross = (p, r) => [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]];
  function palm(i, S, out) { bodies.joint(i, S + ' Hand', a); bodies.joint(i, S + ' Finger2', b); for (let k = 0; k < 3; k++) out[k] = a[12 + k] * .35 + b[12 + k] * .65; return out; }
  function placeTrophy() { const o = trophy.root || trophy, M4 = api.grip(trophyOn, inv); for (let k = 0; k < 3; k++) M4[12 + k] -= M4[4 + k] * peana; o.matrix = M4; o.dirty = true; }
  for (let i = 0; i < n; i++) api.set(i, { pos: [(i - (n - 1) / 2) * SPACING, 0, 0], yaw: 0, clip: 'idle', t: R() * 9 }); api.flush();
  return api;
}
// Trío arbitral para el VAR: mismo cuerpo, equipación negra y sin careta
export const referees = () => ['Mateu', 'Línea 1', 'Línea 2'].map((name, i) => ({ name, shirt: i ? 'LÍNEA' : 'ÁRBITRO', number: '', team: -1, country: KITS.REFEREE, nomask: true, head: [2, 5, 0][i] }));
