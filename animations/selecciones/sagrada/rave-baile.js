// El público de la rave: gente de verdad (assets/gente.pack) que baila a 144 pulsos por minuto. Los bailes se escriben hueso a hueso al montar la escena
// y luego cada uno copia su fotograma, así que cien personas cuestan casi lo mismo que diez.
//   const P = createPublico(E, PK, { mapa, normal }, { n, sitios });   P.root
//   P.paso(b, { agacha, salto, para })   b: pulsos desde el primer bombo · agacha 0–1: todos al suelo · salto: pulsos desde el estribillo (<0, aún no)
import { m4, clamp, lerp, smooth, rng } from '../engine/math.js';
import { cylinder, sphere, merge, at, paint } from '../engine/shapes.js';
import { posador } from '../memes/cuerpos.js';

const TAU = Math.PI * 2, COMPAS = 2, FOTOS = 32;      // cada baile dura dos pulsos

// ---- los pasos: φ va de 0 a 2 pulsos; todos caen al suelo en el golpe ----
const bote = (p, h, hunde = .07) => { const f = ((p % 1) + 1) % 1, a = clamp((f - .22) / .70); return 4 * a * (1 - a) * h - hunde * Math.max(0, 1 - f / .22) - hunde * smooth(.92, 1, f); };
const vaiven = (p, d = 0) => Math.sin((p + d) * Math.PI);
const PASOS = {
  // a botar con los dos brazos arriba
  bota: (p) => ({ y: bote(p, .17), aire: 1, inclina: .05, cabeza: -.18, L: [.26, 1.92 + .10 * vaiven(p * 2), .16], R: [-.24, 1.94 + .10 * vaiven(p * 2), .18] }),
  // un puño al cielo en cada bombo
  puño: (p) => { const k = .5 + .5 * Math.cos(p * TAU); return { y: bote(p, .05, .06), inclina: .10, giro: .22 * vaiven(p), cabeza: .16 * k - .08, L: [.34, 1.02, .24], R: [-.20 - .04 * k, lerp(1.90, 1.52, k), .16 + .24 * k], cierra: 'LR' }; },
  // brazos de lado a lado
  olas: (p) => { const w = vaiven(p); return { y: bote(p, .04, .05), x: .07 * w, ladea: -.13 * w, inclina: .02, cabeza: -.15, L: [.22 + .26 * w, 1.90 - .05 * w, .10], R: [-.22 + .26 * w, 1.90 + .05 * w, .10] }; },
  // machaca: rodillas alternas y codos pegados
  machaca: (p) => { const f = ((p % 2) + 2) % 2, i = f < 1 ? 1 : 0, h = Math.sin((f % 1) * Math.PI); return { y: -.05 + .05 * h, inclina: .20, giro: .30 * (i ? 1 : -1) * h, cabeza: .10 + .14 * Math.cos(p * TAU), pieL: i * h * .30, pieR: (1 - i) * h * .30, L: [.30, 1.18 + .20 * (1 - i) * h, .34 - .16 * i * h], R: [-.30, 1.18 + .20 * i * h, .34 - .16 * (1 - i) * h], cierra: 'LR' }; },
  // palmas por encima de la cabeza
  palmas: (p) => { const k = Math.pow(.5 + .5 * Math.cos(p * TAU), 2), d = lerp(.26, .035, k); return { y: bote(p, .06, .05), inclina: .02, cabeza: -.10, L: [d, 1.92, .20], R: [-d, 1.92, .20] }; },
  // sube el techo
  techo: (p) => { const k = .5 - .5 * Math.cos(p * TAU); return { y: bote(p, .08, .06), inclina: .04, cabeza: -.20, L: [.36, lerp(1.62, 1.92, k), .12], R: [-.36, lerp(1.62, 1.92, k), .12] }; },
  // sostiene al que va por encima
  lleva: (p) => ({ y: -.03 + .03 * vaiven(p * 2), inclina: 0, cabeza: -.38, L: [.19, 1.93, .06], R: [-.19, 1.93, .06] }),
};
const BAILES = ['bota', 'bota', 'puño', 'olas', 'machaca', 'palmas', 'techo'];

const rota = (o, j, x, y, z, s) => { const i = j * 8, a = o[i], b = o[i + 1], c = o[i + 2], w = o[i + 3], u = b * z - c * y + w * x, v = c * x - a * z + w * y, t = a * y - b * x + w * z; s[0] = x + 2 * (b * t - c * v); s[1] = y + 2 * (c * u - a * t); s[2] = z + 2 * (a * v - b * u); };
/** out = mezcla de dos poses (transformaciones de piel) girando cada hueso alrededor de su articulación, para que nada se separe */
const pa = [0, 0, 0], pb = [0, 0, 0], pm = [0, 0, 0];
export function mezcla(PK, out, A, B, k) {
  const n = PK.skel.names.length, C = PK.skel.bind;
  for (let j = 0; j < n; j++) {
    const i = j * 8, x = C[j * 16 + 12], y = C[j * 16 + 13], z = C[j * 16 + 14]; rota(A, j, x, y, z, pa); rota(B, j, x, y, z, pb);
    const s = A[i] * B[i] + A[i + 1] * B[i + 1] + A[i + 2] * B[i + 2] + A[i + 3] * B[i + 3] < 0 ? -k : k, r = 1 - k, a = A[i] * r + B[i] * s, b = A[i + 1] * r + B[i + 1] * s, c = A[i + 2] * r + B[i + 2] * s, d = A[i + 3] * r + B[i + 3] * s, l = Math.sqrt(a * a + b * b + c * c + d * d) || 1;
    const X = (pa[0] + A[i + 4]) * r + (pb[0] + B[i + 4]) * k, Y = (pa[1] + A[i + 5]) * r + (pb[1] + B[i + 5]) * k, Z = (pa[2] + A[i + 6]) * r + (pb[2] + B[i + 6]) * k;
    out[i] = a / l; out[i + 1] = b / l; out[i + 2] = c / l; out[i + 3] = d / l; rota(out, j, x, y, z, pm); out[i + 4] = X - pm[0]; out[i + 5] = Y - pm[1]; out[i + 6] = Z - pm[2];
  }
}

/** Escribe un paso en X. Los pies se quedan donde estaban salvo que el paso diga otra cosa. */
export function escribe(PK, X, s) {
  const I = PK.skel.index, C = PK.skel.bind; for (let i = 0; i < X.length; i++) X[i] = i % 8 === 3 ? 1 : 0;
  const B = posador(PK, X), pie = (S) => { const o = I[S + ' Foot'] * 16; return [C[o + 12], C[o + 13], C[o + 14]]; }, y = s.y || 0, sube = s.aire ? Math.max(0, y) : 0;
  B.mueve([s.x || 0, y, s.z || 0]); if (s.inclina) B.gira('Spine', [1, 0, 0], s.inclina); if (s.giro) B.gira('Spine1', [0, 1, 0], s.giro); if (s.ladea) B.gira('Spine', [0, 0, 1], s.ladea); if (s.cabeza) B.gira('Head', [1, 0, 0], s.cabeza);
  for (const [S, k] of [['L', 1], ['R', -1]]) {
    const p = pie(S), h = (S === 'L' ? s.pieL : s.pieR) || 0; B.alcanza(S, [p[0] + k * (s.abre ?? .05), p[1] + sube + h, p[2] + (h ? h * .35 : 0)], [k * .18, 0, 1], true);
    const q = B.pos(S + ' Foot'); for (const n of [' Foot', ' Toe0']) { const j = I[S + n] * 8; X[j] = X[j + 1] = X[j + 2] = 0; X[j + 3] = 1; for (let c = 0; c < 3; c++) X[j + 4 + c] = q[c] - p[c]; }      // la suela, plana
    if (s[S]) { const alto = smooth(1.3, 1.85, s[S][1]); B.gira(S + ' Clavicle', [0, 0, 1], k * .42 * alto).alcanza(S, [s[S][0], s[S][1] + y, s[S][2]], [k * lerp(1, .55, alto), -.25, lerp(.15, .75, alto)]); } if (s.cierra?.includes(S)) B.puño(S, .9);
  }
  return B;
}

// ropa de fiesta, en lineal: colores vivos entre mucho negro. vInst = [ropa, tono de luz, semilla, barra de luz]
const ROPA = `
const vec3 TELA[8]=vec3[8](vec3(.70,.05,.28),vec3(.03,.42,.60),vec3(.86,.62,.03),vec3(.030,.028,.036),vec3(.74,.72,.70),vec3(.30,.06,.62),vec3(.22,.62,.05),vec3(.80,.20,.03));
const vec3 NEON[4]=vec3[4](vec3(.16,1.,.10),vec3(1.,.08,.42),vec3(.06,.62,1.),vec3(1.,.52,.03));
uniform vec4 uRopa; uniform float uMorado,uGolpe; uniform sampler2D uNor;`;
const PIEL = `void surf(inout Surface s){ s.ao=1.; s.albedo=texture(uMap,vUV).rgb; float k=floor(vCol.r*255./16.+.5); int q=int(vInst.x+.5);
 if(vCol.b<.02&&k>8.){ vec3 c=NEON[int(vInst.y+.5)]; s.albedo=vec3(0.); s.emissive=c*(5.+4.*uGolpe)*(1.-uMorado); return; }
 if(k==1.){ float L=lum(s.albedo)/uRopa[int(vUV.x*4.)]; s.albedo=TELA[q]*clamp(L,.25,1.5); s.rough=.78; s.sheen=.25; if(q==3||q==4){ float d=length(vOP.xy-vec2(0.,1.27)); if(vOP.z>0.&&d<.085){ vec3 c=NEON[int(vInst.y+.5)]; float a=abs(d-.062); s.albedo=vec3(.02); s.emissive=c*smoothstep(.012,.006,min(a,abs(d-.022)))*(.6+1.1*uGolpe)*(1.-uMorado); } } }
 if(k==0.){ s.rough=.50; s.albedo*=1.1; s.sss=.4; } if(k==2.) s.rough=.85;
 if(uMorado>.001){ float l=lum(s.albedo); s.albedo=mix(s.albedo,vec3(.17,.075,.36)*(.25+1.5*sqrt(l)),uMorado); s.emissive=mix(s.emissive,s.albedo*.34,uMorado); s.rough=mix(s.rough,.9,uMorado); } }`;

// barra de luz en la mano: va soldada a la malla, en la postura de reposo, y se esconde en quien no la lleva
function barra(PK) {
  const I = PK.skel.index, C = PK.skel.bind, j = I['R Hand'], a = I['R Finger2'], g = [0, 1, 2].map((i) => C[j * 16 + 12 + i] * .35 + C[a * 16 + 12 + i] * .65), L = cylinder(.013, .013, .30, 10), t = merge([at(L, 0, .10, 0), at(sphere(.013, 10, 6), 0, .25, 0)]), n = t.position.length / 3, P = t.position;
  for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; P[i * 3 + 1] = P[i * 3 + 2]; P[i * 3 + 2] = y; for (let c = 0; c < 3; c++) P[i * 3 + c] += g[c]; }      // sale hacia delante de la palma
  const o = paint(t, [1, 1, 0]); o.joints = new Uint8Array(n * 4); o.weights = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { o.joints[i * 4] = j; o.weights[i * 4] = 255; } return o;
}

// pasillo = [x0, z0, x1, z1, radio al principio, radio al final]: la gente que taparía la cámara no sale en ese plano
const estorba = (p, [a, b, c, d, r0, r1]) => { const x = c - a, z = d - b, k = clamp(((p[0] - a) * x + (p[2] - b) * z) / (x * x + z * z || 1)); return Math.hypot(p[0] - a - x * k, p[2] - b - z * k) < lerp(r0, r1, k); };

// la misma malla con menos triángulos, para quien está lejos: se juntan los vértices que caen en el mismo dado de `c` metros y en el mismo trozo de la foto
function aligera(g, c) {
  const P = g.position, U = g.uv, n = P.length / 3, V = new Map(), Q = new Map(), de = new Uint16Array(n), pos = new Float32Array(P), I = [];
  for (let i = 0; i < n; i++) { const d = `${Math.round(P[i * 3] / c)},${Math.round(P[i * 3 + 1] / c)},${Math.round(P[i * 3 + 2] / c)},${g.color[i * 4]}`, k = `${d},${Math.floor(U[i * 2] * 24)},${Math.floor(U[i * 2 + 1] * 24)}`; if (!Q.has(d)) Q.set(d, i); if (!V.has(k)) { V.set(k, i); const q = Q.get(d); for (let j = 0; j < 3; j++) pos[i * 3 + j] = P[q * 3 + j]; } de[i] = V.get(k); }
  for (let t = 0; t < g.index.length; t += 3) { const a = de[g.index[t]], b = de[g.index[t + 1]], d = de[g.index[t + 2]]; if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  return { ...g, position: pos, index: new Uint16Array(I) };
}

export function createPublico(E, PK, { mapa, normal }, { n = 150, sitios, cerca = 6.5 }) {
  const nb = PK.skel.names.length, W = nb * 8, foto = {}, R = rng(144);
  for (const [k, f] of Object.entries(PASOS)) { const D = foto[k] = new Float32Array(W * (FOTOS + 1)); for (let i = 0; i <= FOTOS; i++) escribe(PK, D.subarray(i * W, (i + 1) * W), f((i % FOTOS) / FOTOS * COMPAS)); }
  const quieto = new Float32Array(W * 3); escribe(PK, quieto.subarray(0, W), { y: -.52, abre: .10, inclina: .55, cabeza: .12, L: [.30, .98, .46], R: [-.30, .98, .46] }); escribe(PK, quieto.subarray(W, 2 * W), { y: .1, aire: 1, inclina: -.12, cabeza: -.30, abre: .09, L: [.40, 1.93, .04], R: [-.40, 1.93, .04] }); escribe(PK, quieto.subarray(2 * W), { y: -.02, inclina: -.10, cabeza: -.12, L: [.30, 1.50, .32], R: [-.30, 1.46, .32] });
  const agachado = quieto.subarray(0, W), arriba = quieto.subarray(W, 2 * W), pasmado = quieto.subarray(2 * W), tmp = new Float32Array(W);
  const mat = E.mat({ name: 'público de la rave', side: 'double', map: mapa, normalMap: normal, roughness: .7, cast: false, glsl: ROPA, uniforms: { uRopa: PK.extras.ropa, uMorado: 0, uGolpe: 0 }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=floor(aCol.r*255./16.+.5); if(k==3.||k==4.||(k>8.&&aCol.b<.02&&iData.w<.5)) P=vec3(0.,1.2,0.); }`, surf: PIEL });
  const vara = E.geo(barra(PK)), L = [], crews = [[], [], [], []], root = E.group();
  for (let i = 0; i < Math.min(n, sitios.length); i++) { const c = i % 4, p = sitios[i], d = { c, i: crews[c].length, pos: [p[0], 0, p[1]], yaw: Math.PI + (R() - .5) * .5 + p[0] * .02, baile: BAILES[Math.floor(R() * BAILES.length)], fase: (R() - .5) * .16 + (R() < .5 ? 1 : 0), talla: .95 + R() * .10, alto: .75 + R() * .7, tarde: R(), barra: R() < .30 ? 1 : 0, tela: Math.floor(R() * 8), neon: Math.floor(R() * 4), lleva: 0, bandera: false }; crews[c].push(d); L.push(d); }
  // dos cuadrillas por cuerpo, la de cerca y la ligera; en cada fotograma se compactan para dibujar solo a los que salen
  const cuadrilla = (l, geo) => { if (!l.length) return null; const c = E.crew(PK, { count: l.length, live: true, meshes: [{ geo, mat, cast: false }, { geo: vara, mat, cast: false }] }); root.add(c); return c; };
  const C = crews.map((l, k) => [cuadrilla(l, 'g' + k), cuadrilla(l, l.length && E.geo(aligera(PK.data['g' + k], .026)))]);
  return {
    root, mat, gente: L, foto, W,
    /** mano derecha de alguien, en el mundo */
    mano(d, o) { return d.crew.joint(d.i, 'R Finger2', o); },
    paso(b, { agacha = 0, salto = -1, para = 0, golpe = 0, pasillo = null, ojo = pasillo || [0, 34] } = {}) {
      mat.u.uMorado = para; mat.u.uGolpe = golpe;
      for (const p of C) for (const c of p) if (c) c.van = 0;
      for (const d of L) {
        d.sale = !(pasillo && estorba(d.pos, pasillo)); if (!d.sale) continue;
        const cr = d.crew = C[d.c][Math.hypot(d.pos[0] - ojo[0], d.pos[2] - ojo[1]) < cerca ? 0 : 1]; d.i = cr.van++; d.pose = cr.pose(d.i);
        const f = ((((b + d.fase) / COMPAS) % 1) + 1) % 1 * FOTOS, i = Math.floor(f), k = d.bandera ? 'puño' : d.baile, D = foto[k]; mezcla(PK, d.pose, D.subarray(i * W, (i + 1) * W), D.subarray((i + 1) * W, (i + 2) * W), f - i);
        if (d.lleva > .01) { tmp.set(d.pose); const Q = foto.lleva; mezcla(PK, d.pose, tmp, Q.subarray(i * W, (i + 1) * W), d.lleva); }
        const g = smooth(d.tarde * .35, .55 + d.tarde * .45, agacha); let y = 0;
        if (g > .001) { tmp.set(d.pose); mezcla(PK, d.pose, tmp, agachado, g); }
        if (salto >= 0 && salto < 4) { const v = salto - d.tarde * .12, s = smooth(-.12, .22, v) * (1 - smooth(1.5, 2.4, v)); tmp.set(d.pose); mezcla(PK, d.pose, tmp, arriba, s); const a = clamp(v / 1.75); y = 4 * a * (1 - a) * .62 * d.alto; }      // el salto del estribillo dura casi dos pulsos
        if (para > .001) { tmp.set(d.pose); mezcla(PK, d.pose, tmp, pasmado, smooth(0, 1, para) * (.55 + .45 * d.tarde)); }
        d.pos[1] = y; cr.set(d.i, { pos: d.pos, yaw: d.yaw, scale: d.talla, visible: true, data: [d.tela, d.neon, d.tarde, d.barra] });
      }
      for (const p of C) for (const c of p) { if (!c) continue; c.visible = c.van > 0; if (!c.van) continue; for (let i = c.van; i < c.count; i++) c.state[i].visible = false; for (const o of c.objs) o.count = c.van; c.flush(); }
    },
  };
}

/** Sitios de la pista: rejilla movida, sin pisar columnas, ni el claro del jacuzzi, ni la puerta. Delante primero, que es donde se mira. */
export function reparte({ x: [x0, x1], z: [z0, z1], claro: [cx, , cz, cr] }, n, puerta) {
  const R = rng(26), L = []; const paso = .80;
  for (let z = z0 + .3, f = 0; z < z1; z += paso, f++) for (let x = x0 + (f % 2) * paso * .5; x <= x1; x += paso) {
    const p = [x + (R() - .5) * .34, z + (R() - .5) * .34]; if (Math.hypot(p[0] - cx, p[1] - cz) < cr + .1) continue; if ([22.5, 30].some((c) => Math.hypot(Math.abs(p[0]) - 7.5, p[1] - c) < 1.2)) continue; if (puerta && Math.hypot(p[0] - puerta[0], p[1] - puerta[2]) < 3.4) continue; if (p[0] < -8.7) continue; L.push(p);
  }
  // si no caben todos, se aclara lo de detrás y los lados
  const peso = (p) => Math.abs(p[0]) * .35 + Math.max(0, p[1] - 28) * 1.2 + R() * 5; return L.map((p) => [peso(p), p]).sort((a, b) => a[0] - b[0]).slice(0, n).map((e) => e[1]);
}
