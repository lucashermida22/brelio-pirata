// Lo que usa Mati en modo JoJo: su figura con las poses, y las letras ゴ de metal.
import { m4, trs, norm, sub, lerp3, clamp } from '../engine/math.js';
import { extrude, merge } from '../engine/shapes.js';
import { apoyo } from '../memes/cuerpos.js';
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
    heroe(t = 0) { P.clip('idle', 0); P.gira('Pelvis', Z, .30).gira('Spine', Z, -.34).gira('Spine1', Y, -.30).gira('Spine2', Z, -.22).gira('Spine2', X, -.20).gira('Head', Y, .30).gira('Head', Z, .24);
      pierna('L', [.62, -1, -.22], .99); pierna('R', [-.12, -.62, .55], .78, [-.5, .5, 1]); P.gira('R Foot', X, .7).gira('L Foot', X, .5);
      brazo('L', [1, .62, .10], .99, [0, -1, -.2]); P.puño('L'); brazo('R', [.42, .30, .62], .56, [-1, .1, .2]); P.gira('R Hand', Y, .5); P.gira('Spine2', X, .03 * Math.sin(t * 2)); },
    // plantado, de medio lado, con la muleta en el suelo y la otra mano en la cadera
    planta(t = 0) { P.clip('idle', t); P.gira('Spine1', Y, .22).gira('Spine2', X, -.14).gira('Head', X, .10).gira('Head', Y, -.2); pierna('R', [-.24, -1, .05], .985); pierna('L', [.20, -1, .12], .985); P.gira('L Foot', Y, .5).gira('R Foot', Y, -.35); brazo('L', [.62, -.80, .28], .86, [.7, 0, -1]); P.puño('L'); brazo('R', [-.42, -.72, .30], .74, [-1, .1, -.7]); P.puño('R', .7); },
  };
  return api;
}
export function figuraDeSiempre(K, A, Mu, i = 0) {
  const P = A.P[i], po = poses(P); let m = m4(), mano = 'L';
  const fig = {
    root: A.root, P, alto: 1.86, poses: po,
    pose(n, t = 0) { po[n](t); mano = 'L'; return fig; },
    pon({ pos, yaw = 0, cab = 0, ala = 0, piv = [0, .95, 0], s = 1.08, visible = true }) { m = coloca(m4(), pos, yaw, cab, ala, piv, s); A.set(1 - i, { visible: false }); A.set(i, { matrix: m, visible }); K.ve(A, visible); if (!visible) K.ve(Mu, false); A.flush(); return fig; },
    hueso: (b) => { const h = A.hueso(i, b); return [h[12], h[13], h[14]]; },
    // la cara, para el estilo: [x, y, z, radio]
    cara() { const h = fig.hueso('Head'), n = fig.hueso('Neck'), d = norm(sub(h, n)); return [h[0] + d[0] * .10, h[1] + d[1] * .10, h[2] + d[2] * .10, .235]; },
    // muleta agarrada por la empuñadura con la punta hacia `punta` (en el mundo)
    muleta(punta = [0, -1, 0]) { const h = fig.hueso(mano + ' Finger2'), d = norm(punta); K.ve(Mu, true); Mu.matrix = apoyo([h[0] - d[0] * .015, h[1] - d[1] * .015, h[2] - d[2] * .015], [-d[0], -d[1], -d[2]], Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1]); Mu.dirty = true; return fig; },
    // cubo que lo contiene entero, con aire para la muleta: es lo que el estilo deja en color
    caja(aire = .75) { const p = ['Head', 'L Hand', 'R Hand', 'L Foot', 'R Foot', 'Pelvis'].map(fig.hueso); return [[0, 1, 2].map((k) => Math.min(...p.map((q) => q[k])) - aire), [0, 1, 2].map((k) => Math.max(...p.map((q) => q[k])) + aire)]; },
  };
  return fig;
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
