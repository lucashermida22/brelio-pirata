// El paso del prado de verdad a la partida dibujada y la vuelta: quién se ve en cada segundo del tablero y desde dónde.
//   const Q = creaPaso(E, { G, EN, PA, J, P, C, Ji, Tb })     EN, PA: entrada y partida de tiempos.json · J: buildPartida · P: paisaje · C, Ji: caballo y jinete
//   Q.juego(u, { Pe, N, real }) → cámara     real(w): el tablero de verdad en su segundo w (para la foto del final) · Q.sal(): lo deja todo como estaba
// Entrada (32,2 a 37,3): corren hacia la izquierda, las pisadas encienden casillas, todo va a cámara lenta y una raya de luz los va alcanzando por detrás: a su derecha ya son dibujos. Ana es la última.
// Lo dibujado sale con la misma cámara que lo real y en el mismo sitio (J.planta), así que la raya parte por la mitad a quien pille.
import { clamp, easeInOut, easeOut, lerp, smooth } from '../engine/math.js';
import { AN, FILA, RH } from './partida-laminas.js';

const NC = 90, PAPEL = { exposure: .98, contrast: .10, sat: 1.10, vignette: .22, bloom: .05, grain: 0, ca: 0, ao: 0, streak: 0, pelicula: 0, black: 0 };
export function creaPaso(E, { G, EN, PA, J, P, C, Ji, Tb }) {
  const [CX, YB, CZ] = Tb.centro, H = G.congela, K = J.K, O = [0, 0, 0], c = { pos: [0, 0, 0], target: [0, 0, 0], fov: 38, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] }, d = { pos: [0, 0, 0], target: [0, 0, 0], fov: 38 };
  // ---- casillas de luz sobre la hierba de verdad, bajo sus patas ----
  const gh = { position: [0, 0, 0], normal: [0, 1, 0], uv: [0, 0], index: [] }; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; gh.position.push(Math.sin(a) * RH, 0, Math.cos(a) * RH); gh.normal.push(0, 1, 0); gh.uv.push(1, 0); gh.index.push(0, i + 1, (i + 1) % 6 + 1); }
  const MH = new Float32Array(NC * 16), DH = new Float32Array(NC * 4), huellas = E.obj({ geo: E.geo({ position: new Float32Array(gh.position), normal: new Float32Array(gh.normal), uv: new Float32Array(gh.uv), index: new Uint16Array(gh.index) }), instances: MH, inst: DH, cull: false, bounds: [0, 0, 0, 1e5], static: false, order: -30, mat: E.mat({ name: 'paso-huella', unlit: true, side: 'double', cast: false, blend: 'add', surf: 'void surf(inout Surface s){ float e=vUV.x,l=smoothstep(.80,.88,e)*(1.-smoothstep(.95,1.,e)); s.albedo=vec3(0.); s.emissive=vec3(.05,.62,.52)*(l*1.25+.04+.22*e*e*e)*vInst.x+vec3(1.,.62,.14)*(l*.8+.12)*vInst.y; s.alpha=1.; }' }) }); huellas.visible = false; P.root.add(huellas);
  const xAna = (w) => -15 + 12 * (H - w), lento = (u) => { const a = u - EN.linea; if (a <= 0) return u; const b = Math.max(0, u - EN.cruza + .1); return EN.linea + .30 * a + .175 * (1 - Math.exp(-a * 4)) + .7 * b * clamp(b / .3); };
  function pisa(w, u) {
    const c0 = Math.floor((xAna(w) - 4) / AN) + 3; let n = 0; for (let k = 0; k < 15; k++) for (let f = -1; f < 5; f++) { const co = c0 + k, x = (co - 3) * AN + (f % 2 ? .25 : -.25) * AN, z = (1.5 - f) * FILA, lejos = f === 1 || f === 2 ? 0 : f === 0 || f === 3 ? .10 : .22, v = w - (H - (x + 13.5) / 12) - lejos, s = u - EN.huellas - lejos * 6 - .1; const on = v > 0 && s > 0 && x < xAna(EN.huellas) + 6 ? 1 : 0; if (!on || n >= NC) continue;
      const X = CX + x, Z = CZ + z, e = .7, y = P.height(X, Z), sx = (P.height(X + e, Z) - P.height(X - e, Z)) / (2 * e), sz = (P.height(X, Z + e) - P.height(X, Z - e)) / (2 * e), m = n * 16; MH[m] = 1; MH[m + 1] = sx; MH[m + 2] = 0; MH[m + 4] = -sx; MH[m + 5] = 1; MH[m + 6] = -sz; MH[m + 8] = 0; MH[m + 9] = sz; MH[m + 10] = 1; MH[m + 3] = MH[m + 7] = MH[m + 11] = 0; MH[m + 15] = 1; MH[m + 12] = X; MH[m + 13] = y + .16; MH[m + 14] = Z; DH[n * 4] = (.45 + .1 * Math.sin(u * 5 + x)) * (1 - lejos); DH[n * 4 + 1] = 1.9 * Math.exp(-v * 7); n++; }
    huellas.visible = n > 0; if (n) huellas.setInstances(MH, n, DH);
  }
  // ---- los que corren, dibujados: ficha, tamaño y dónde va respecto a Ana ----
  // x, z: metros detrás de Ana y hacia el fondo · k: por cuánto se agranda el dibujo
  const REAL = [[36, -84], [50, -62], [9.4, -1.8], [5.6, 3.2]], porN = (n) => J.F.filter((f) => f.n === n), una = (n) => porN(n)[0], CI = porN('ciervo'), SI = porN('silla'), D = [['castillo', una('castillo'), 11], ['cabeza', una('cabezon'), 9], ['rey', una('rey'), .78], ['gnomo', una('gnomo'), .92]], e0 = { x: 0, y: 0, z: 0, pos: 2, vuelta: 1, sq: 0, inc: 0, golpe: 0, brillo: 0, alfa: 1 }, BASE = J.F.map((f) => f.alto);
  const alto = new Map(J.F.map((f, i) => [f, BASE[i]])), pone = (f, k, u) => { f.alto = alto.get(f) * k; f.pon(e0, u); };
  function mueve(m, x, z) { const X = x + CX, Z = z + CZ, dy = P.height(X, Z) - P.height(m[12] + CX, m[14] + CZ); m[13] += dy; m[12] = x; m[14] = z; }
  function mueveRey(x, z) { const m = C.root.matrix, dx = CX + x - m[12], dz = CZ + z - m[14], dy = P.height(CX + x, CZ + z) - P.height(m[12], m[14]); for (const o of [C.root, Ji.root]) { o.matrix[12] += dx; o.matrix[13] += dy; o.matrix[14] += dz; o.dirty = true; } }
  const enX = (x, y, z) => { let zx = c.pos[0] - c.target[0], zy = c.pos[1] - c.target[1], zz = c.pos[2] - c.target[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l; const h = Math.hypot(zx, zz), px = x - c.pos[0], py = y - c.pos[1], pz = z - c.pos[2], a = (px * zz - pz * zx) / h, p = -(px * zx + py * zy + pz * zz); return .5 + .5 * a / (p * Math.tan(c.fov * Math.PI / 360) * E.canvas.width / Math.max(1, E.canvas.height)); };
  const TOMA = [[EN.huellas - .2, 1.8, .75, 8.2, .6, 1.0, 0, 40], [EN.mira - .35, 2.6, .85, 8.6, 1.2, 1.15, 0, 40], [EN.linea + .45, 4.6, 1.5, 15.2, 5.2, 3.3, -2, 42], [EN.frena, 4.2, 1.6, 14.6, 4.7, 3.2, -2, 42], [EN.sola + .5, 1.3, 2.0, 9.6, 1.5, 2.5, 0, 38], [EN.cruza, 1.0, 2.1, 9.0, 1.2, 2.55, 0, 38], [H + .1, .4, 2.2, 8.4, .6, 2.5, 0, 40]];
  const llano = (x, z) => { let s = 0; for (let i = -3; i <= 3; i++) s += P.height(x + i * 1.5, z); return s / 7; }, ancho = (f) => { const as = E.canvas.width / Math.max(1, E.canvas.height), ab = Math.max(1, 1.62 / as); return Math.min(76, 2 * Math.atan(Math.tan(f * Math.PI / 360) * ab) * 180 / Math.PI); };

  function entrada(u, { Pe, N }) {
    const w = lento(u), mira = 2.1 * smooth(EN.mira, EN.mira + .3, u) * (1 - smooth(EN.sola - .1, EN.sola + .25, u)), V = Pe.corre(w, { brazos: u < EN.mira ? 'arriba' : 'regazo', mira }), A = xAna(w), frena = easeOut(clamp((u - EN.frena) / 1.3)) * 9;
    O[0] = CX + A; O[2] = CZ; O[1] = llano(O[0], CZ);
    REAL.forEach(([x, z], i) => { const X = A + x + (i === 0 ? frena : 0); if (i === 2) mueveRey(X, z); else { const F = Tb.F[i]; mueve(F.m, X, z); if (i < 2) F.m[13] = O[1] - YB - 2 + Math.abs(Math.sin(w * 6.5 + i)) * 1.6; F.g.dirty = true; } const m = i === 2 ? C.root.matrix : Tb.F[i].m, p = V[D[i][0]].pos, r = i === 2 ? 0 : 1; p[0] = m[12] + CX * r; p[1] = m[13] + YB * r; p[2] = m[14] + CZ * r; });
    Tb.sillas.pos[0] = -6.4; Tb.sillas.dirty = true;
    let i = 0; while (i < TOMA.length - 2 && u >= TOMA[i + 1][0]) i++; const a = TOMA[i], b = TOMA[i + 1], k = easeInOut(clamp((u - a[0]) / (b[0] - a[0]))), t = .028 * (u < EN.linea ? 1 : .35), v = (j) => lerp(a[j], b[j], k); c.pos[0] = O[0] + v(1); c.pos[1] = Math.max(O[1] + v(2), P.height(O[0] + v(1), O[2] + v(3)) + .5) + t * Math.sin(u * 53); c.pos[2] = O[2] + v(3); c.target[0] = O[0] + v(4); c.target[1] = O[1] + v(5) + t * .7 * Math.sin(u * 61 + 1); c.target[2] = O[2] + v(6); c.fov = ancho(v(7)); c.roll = 0; c.focus = 0; c.aperture = 0; c.near = .1;
    P.apunta(O[0] + 4, O[1] + 1, CZ, 16); P.siembra(O[0] + v(4), CZ + 6, 54, 32, .42, false); P.revela(c); pisa(w, u);
    // por dónde va la raya: entra por la derecha, se para en mitad del rey, sigue hasta la espalda de Ana y espera
    const m = C.root.matrix, xr = enX(m[12], O[1] + 1.6, m[14]), xa = enX(O[0], O[1] + 2, CZ) + .15 * (c.fov > 50 ? 1.7 : 1), L = u < EN.rey - .2 ? lerp(1.12, xr + .02, easeOut(clamp((u - EN.linea) / (EN.rey - .2 - EN.linea)))) : u < EN.rey + .25 ? xr + .02 - .03 * (u - EN.rey + .2) : u < EN.cruza - .12 ? lerp(xr + .006, xa + .008 * Math.sin(u * 9), easeInOut(clamp((u - EN.rey - .25) / (EN.sola - EN.rey - .25)))) : lerp(xa, -.12, smooth(0, .24, u - EN.cruza + .12) ** 1.5);
    if (u < EN.linea) { J.root.visible = false; return c; }
    for (let j = 0; j < 3; j++) { d.pos[j] = c.pos[j] - O[j]; d.target[j] = c.target[j] - O[j]; } d.fov = c.fov; dibuja(u, w, A, V); J.mirada(d, u); J.planta(c, d); if (L < -.1) J.corta(); else J.corta(L, 1, 1 + 1.2 * Math.exp(-Math.abs(u - EN.rey) * 5) + 1.5 * smooth(EN.cruza - .15, EN.cruza, u), u); return c;
  }
  function dibuja(u, w, A, V) {
    const zan = u * 13; J.vacia(); K.fondo.visible = K.hierba.visible = true; K.arena.visible = false; K.fondo.mat.u.uPaso = A * .004; K.hierba.mat.u.uPaso = A; K.hierba.mat.u.uMalla = smooth(EN.linea, EN.linea + .4, u); let n = 0, m = 0;
    const pon = (f, k, p, i, o = {}) => { e0.x = p[0] - O[0]; e0.z = p[2] - O[2]; e0.y = Math.max(0, p[1] - O[1]) * (o.suelta ? 1 : .0) + (o.y || 0); e0.pos = o.pos ?? 2; e0.inc = o.inc ?? .04 * Math.sin(zan + i); e0.sq = .05 * Math.cos(zan * 2 + i); e0.brillo = o.brillo || 0; e0.golpe = o.golpe || 0; pone(f, k, u); K.corros.pon(n++, e0.x, 0, e0.z, Math.min(1, k)); };
    const q = u - EN.frena, fr = q > 0 ? Math.exp(-q * 2.2) : 0; D.forEach(([id, f, k], i) => pon(f, k, V[id].pos, i * 2, { y: Math.abs(Math.sin(zan * (i < 2 ? .5 : 1) + i)) * (i < 2 ? 1.6 : .3), inc: i === 0 && q > 0 ? -.22 * fr : undefined, pos: i === 0 && q > 0 && q < .9 ? 5 : 2, brillo: i === 2 ? .35 * Math.exp(-Math.abs(u - EN.rey) * 4) : 0 }));
    SI.forEach((f, i) => { p3[0] = O[0] + 13 + i * 2.6; p3[1] = O[1]; p3[2] = O[2] + [2.6, -3.6, 1.2][i]; pon(f, .8, p3, i * 3, { y: Math.abs(Math.sin(zan * 1.2 + i * 2)) * .4 }); });
    { const h = K.uY, r = D[2][1], v = u - EN.rey; if (v > -.05) { const f = r.o.pos, y = r.alto * .95 + .25; K.barras.pon(m++, f[0] + h[0] * y, h[1] * y, f[2] + h[2] * y, clamp((v + .05) / .3), clamp((v + .05) / .3), .3, 0); } const g = D[3][1]; if (u > EN.rey + .5) { const f = g.o.pos, y = g.alto * .95 + .2; K.barras.pon(m++, f[0] + h[0] * y, h[1] * y, f[2] + h[2] * y, 1, 1, .2, 0); } }
    // la manada y Ana encima: solo se ven cuando la raya la alcanza
    if (u > EN.cruza - .3) { CI.forEach((f, i) => { p3[0] = O[0] + [-2.2, .1, 2.3, -.9][i % 4]; p3[1] = O[1]; p3[2] = O[2] + [.4, 1.3, .2, -1.2][i % 4]; pon(f, i ? 1.15 : .66, p3, i * 2, { y: Math.abs(Math.sin(zan + i)) * .25 }); }); p3[0] = O[0]; p3[1] = O[1]; p3[2] = O[2] - .2; pon(una('ana'), .72, p3, 0, { y: 1.45 + .12 * Math.sin(zan), pos: 4, inc: 0, brillo: .9 * Math.exp(-Math.max(0, u - EN.cruza) * 3) }); }
    K.corros.cierra(n); K.barras.cierra(m);
  }
  const p3 = [0, 0, 0];

  // ---- con todo dibujado no hace falta el mundo de verdad: se apaga y se apunta cómo estaba ----
  const oculto = [], post = {}, esc = Object.keys(PAPEL); let papel = false; post.tint = [1, 1, 1]; post.lift = [0, 0, 0];
  function apaga(N) { for (const o of [...P.root.children, N?.root, C.root, Ji.root]) if (o && o !== J.root && o.visible) { oculto.push(o); o.visible = false; } }
  function revela() { if (!papel) { papel = true; for (const k of esc) post[k] = E.post[k]; for (let j = 0; j < 3; j++) { post.tint[j] = E.post.tint[j]; post.lift[j] = E.post.lift?.[j] ?? 0; } } for (const k of esc) if (post[k] !== undefined) E.post[k] = PAPEL[k]; for (let j = 0; j < 3; j++) { E.post.tint[j] = 1; if (E.post.lift) E.post.lift[j] = 0; } }
  let luz = 0; const destello = (k) => { luz = Math.max(0, k); };      // lo pone la dirección, junto a los suyos
  const real = { pos: [0, YB + 60, 0], target: [0, YB + 60, -10], fov: 38, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] };

  function juego(u, o) {
    huellas.visible = false; if (Tb.sillas.pos[0]) { Tb.sillas.pos[0] = 0; Tb.sillas.dirty = true; }
    if (u < H) { const r = entrada(u, o); if (u > EN.cruza + .14) { apaga(o.N); revela(); } destello(.5 * Math.exp(-Math.abs(u - EN.cruza - .02) * 14) + .95 * smooth(H - .12, H, u)); return r; }
    const va = u >= PA.vuelve, w = G.listos + .6 + (u - PA.vuelve) * .8, rc = va ? o.real(w) : null; K.fondo.visible = K.hierba.visible = K.arena.visible = true; K.hierba.mat.u.uPaso = K.hierba.mat.u.uMalla = 0; K.fondo.mat.u.uPaso = 0;
    if (va && u > PA.vuelve + 1.5) { J.root.visible = false; destello(0); return rc; }
    const jc = u < PA.combate - 1.05 ? J.compra(u, Tb.coloca(u), Tb, u - H - 1.1) : J.combate(u);
    if (va) { for (let j = 0; j < 3; j++) { d.pos[j] = rc.pos[j] - Tb.centro[j]; d.target[j] = rc.target[j] - Tb.centro[j]; } d.fov = rc.fov; J.mirada(d, u); J.planta(rc, d); J.corta(lerp(-.12, 1.14, easeInOut(clamp((u - PA.vuelve) / 1.4))), 1, 1.3, u); destello(.30 * Math.exp(-(u - PA.vuelve) * 9)); return rc; }
    apaga(o.N); revela(); J.corta(); for (let j = 0; j < 3; j++) { real.pos[j] = jc.pos[j]; real.target[j] = jc.target[j]; } real.fov = jc.fov; J.planta(real, jc, 1); const g = Math.max(.95 * Math.exp(-(u - H) * 7), .40 * Math.exp(-Math.abs(u - PA.ulti - .62) * 16), .22 * (u > PA.mazazo ? Math.exp(-(u - PA.mazazo) * 14) : 0), .30 * smooth(PA.vuelve - .08, PA.vuelve, u)); destello(g); return real;
  }
  function sal() { luz = 0; for (const o of oculto) o.visible = true; oculto.length = 0; if (papel) { papel = false; for (const k of esc) if (post[k] !== undefined) E.post[k] = post[k]; for (let j = 0; j < 3; j++) { E.post.tint[j] = post.tint[j]; if (E.post.lift) E.post.lift[j] = post.lift[j]; } } J.root.visible = huellas.visible = false; }
  return { juego, sal, lento, get destello() { return luz; } };
}
