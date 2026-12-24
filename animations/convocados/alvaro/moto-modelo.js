// La moto de Álvaro, diseño propio, hecha solo con código. Metros, Y arriba, frente a +Z, origen en el suelo entre los ejes.
//   creaMoto() → { nodos: [{ nombre, padre, pos, rot, partes: [{ mat, geo }] }], MATES }
// Los nodos que se mueven: moto > chasis > (direccion > rueda_del) y (basculante > rueda_tras). La dirección gira sobre su propia Y.
import { box, cylinder, sphere, lathe, tube, torus, extrude, grid, merge, pon, espejo, dos, palo, curva, bloque, carcasa, cierra, apunta } from './formas.js';

const PI = Math.PI, DER = PI / 2, { sin, cos, abs, sqrt, pow, min, max } = Math;
// Apoyos del cuerpo. Acordados con los personajes: no mover sin avisar.
export const MEDIDAS = { radio: .32, ejes: [.73, -.73], cadera: [0, .80, -.24], puno: [.37, 1.03, .30], punoAtras: 12 * PI / 180, estribera: [.24, .36, -.16], faro: [0, .93, .62], pivote: [0, .95, .41], lanza: 24 * PI / 180 };
export const MATES = {
  goma: { color: [.018, .018, .020], rough: .62, metal: 0 }, llanta: { color: [.030, .030, .034], rough: .32, metal: .6 }, disco: { color: [.56, .56, .58], rough: .26, metal: 1 },
  cromo: { color: [.74, .74, .76], rough: .10, metal: 1 }, oro: { color: [.86, .54, .17], rough: .24, metal: 1 }, pintura: { color: [.030, .008, .052], rough: .22, metal: .35, clear: 1 },
  filo: { color: [.95, .62, .20], rough: .28, metal: 1 }, motor: { color: [.36, .36, .38], rough: .40, metal: 1 }, negro: { color: [.020, .020, .022], rough: .46, metal: .3 },
  cuero: { color: [.055, .026, .015], rough: .50, metal: 0 }, cristal: { color: [.9, .93, 1], rough: .04, metal: 0, alpha: .16 }, reflector: { color: [.92, .92, .95], rough: .08, metal: 1 },
  luz: { color: [1, 1, 1], rough: .3, metal: 0, emite: [1, .86, .66] }, piloto: { color: [.4, 0, 0], rough: .2, metal: 0, emite: [1, .02, .01] }, cuadro: { color: [.01, .01, .01], rough: .1, metal: 0, emite: [.30, .55, 1] }, matricula: { color: [.8, .8, .78], rough: .4, metal: 0 },
};

const tapa = (v) => sqrt(max(0, 1 - pow(abs(2 * v - 1), 24)));      // cierra los extremos de una carcasa
const acostado = (g, x = 0, y = 0, z = 0) => pon(g, [x, y, z], [0, 0, DER]);          // eje Y → eje X
const perno = (p, d, r = .007, h = .006) => apunta(cylinder(r, r, h, 6), p, d);

function rueda(ancho, delante) {
  const R = MEDIDAS.radio, r0 = .216, P = { goma: [], llanta: [], disco: [], cromo: [], oro: [], negro: [] }, H = R - r0;
  // neumático con el dibujo hecho en la malla: surcos en flecha y dos canales
  const nu = 420, nv = 44, W = ancho / 2;
  P.goma.push(cierra(grid(nu, nv, (u, v) => {
    const a = u * 2 * PI, b = (v - .5) * 2, k = abs(b), ang = b * 1.95; let x = W * sin(min(1.57, abs(ang))) * Math.sign(b), r = r0 + H * (k < .80 ? pow(cos(min(1.52, ang * .80 * Math.sign(ang))), .42) : pow(cos(1.248), .42) * (1 - (k - .80) / .2) ** .9);
    if (k > .80) x = W * Math.sign(b) * (1 - .26 * ((k - .80) / .2) ** 1.6);
    const f = ((u * 26 + k * 1.5) % 1 + 1) % 1, g = ((u * 26 + .5 + k * 1.1) % 1 + 1) % 1, s = (q, w) => max(0, 1 - pow(abs(q - .5) / w, 4)); let d = 0;
    if (k > .16 && k < .66) d = max(d, s(f, .075)); if (k > .30 && k < .74) d = max(d, .8 * s(g, .05)); if (abs(k - .10) < .028) d = max(d, .9); r -= .0055 * d;
    return [x, cos(a) * r, sin(a) * r];
  }, { closeU: true })));
  // llanta: garganta, labios y cinco radios dobles
  const L = W * .80; P.llanta.push(acostado(cierra(lathe([[.206, -L], [.222, -L], [.222, -L + .006], [.205, -L + .012], [.196, -L * .5], [.190, 0], [.196, L * .5], [.205, L - .012], [.222, L - .006], [.222, L], [.206, L], [.186, L * .6], [.178, 0], [.186, -L * .6], [.206, -L]], 96))));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a = i / 5 * 2 * PI, b = a + s * .19, c = a + s * .10; P.llanta.push(pon(carcasa(14, 14, (v) => ({ c: [0, 0, v * .148], w: .017 - .006 * v, up: .012 + .004 * (1 - v), down: .012 + .004 * (1 - v), e: 3 })), [0, sin(c) * .042, cos(c) * .042], [-b, 0, 0])); }
  P.llanta.push(acostado(cylinder(.050, .050, .075, 40))); P.oro.push(acostado(torus(.2165, .0022, 96, 8), W * .8 + .001), acostado(torus(.2165, .0022, 96, 8), -W * .8 - .001));
  P.cromo.push(acostado(cylinder(.016, .016, delante ? .235 : .27, 24)), acostado(cylinder(.024, .024, .012, 6), delante ? .118 : .135), acostado(cylinder(.024, .024, .012, 6), delante ? -.118 : -.135));
  // discos de freno con el borde ondulado y taladros
  const nd = 180, D = (x, Rd, Ri) => { const g = []; for (const s of [-1, 1]) g.push(grid(nd, 6, (u, v) => { const a = u * 2 * PI, e = Rd * (1 + .012 * cos(a * 10)); return [x + s * .0024, cos(a) * (Ri + (e - Ri) * v), sin(a) * (Ri + (e - Ri) * v)]; }, { flip: s < 0 })); g.push(grid(nd, 1, (u, v) => { const a = u * 2 * PI, e = Rd * (1 + .012 * cos(a * 10)); return [x + (v - .5) * .0048, cos(a) * e, sin(a) * e]; })); return merge(g.map((q) => { const N = q.normal; let o = 0; for (let i = 0; i < N.length; i += 3) o += N[i] * (q.position[i] - x) + .02 * (N[i + 1] * q.position[i + 1] + N[i + 2] * q.position[i + 2]); if (o < 0) { const I = q.index.slice(); for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; return { ...q, index: I, normal: N.map((n) => -n) }; } return q; })); };
  const Rd = delante ? .155 : .115; for (const x of delante ? [-.072, .072] : [-.098]) {
    P.disco.push(D(x, Rd, Rd - .042)); for (let r = 0; r < 3; r++) for (let i = 0; i < 20; i++) { const a = (i + r * .33) / 20 * 2 * PI, q = Rd - .010 - r * .011; P.negro.push(acostado(cylinder(.0032, .0032, .0054, 8), x, cos(a) * q, sin(a) * q)); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; P.oro.push(pon(bloque(.006, .040, .010, .003, 2), [x * .97, cos(a) * (Rd - .058), sin(a) * (Rd - .058)], [a, 0, 0])); } P.negro.push(acostado(cylinder(Rd - .072, Rd - .072, .008, 32), x * .94));
  }
  if (!delante) { const n = 42, C = []; for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * 2 * PI, q = [.100, .107, .107, .100][i % 4]; C.push([cos(a) * q, sin(a) * q]); } P.oro.push(pon(extrude(C, .006), [.105, 0, 0], [0, DER, 0])); }
  return P;
}

// ---- lo que gira con el manillar. Ejes propios: Y sigue la horquilla; el origen está en el pivote ----
function direccion() {
  const P = { cromo: [], oro: [], negro: [], motor: [], goma: [], pintura: [], cristal: [], reflector: [], luz: [], cuadro: [], filo: [] }, L = MEDIDAS.lanza, C = cos(L), S = sin(L), pv = MEDIDAS.pivote;
  const loc = (p) => { const y = p[1] - pv[1], z = p[2] - pv[2]; return [p[0], y * C - z * S, y * S + z * C]; }, dir = (d) => [d[0], d[1] * C - d[2] * S, d[1] * S + d[2] * C], eje = loc([0, .32, .73]), z = eje[2];
  for (const s of [-1, 1]) {
    const x = s * .108; P.oro.push(palo([x, .075, z], [x, -.36, z], .0275, .0275, 32)); P.negro.push(palo([x, -.350, z], [x, -.378, z], .031, .029, 32)); P.cromo.push(palo([x, -.37, z], [x, eje[1] + .05, z], .0205, .0205, 28));
    P.negro.push(pon(carcasa(16, 20, (v) => ({ c: [0, .010 * sin(v * PI), (v - .5) * .13], w: .022 * sqrt(max(0, 1 - (2 * v - 1) ** 6)), up: .030, down: .026, e: 3 })), [x, eje[1] + .015, z], [DER, 0, 0])); P.cromo.push(palo([x, .078, z], [x, .086, z], .017, .017, 6)); P.filo.push(palo([x, .074, z], [x, .079, z], .0285, .0285, 32));
    // pinza radial con cuatro pistones
    const q = [s * .078, eje[1] + .105, z - .100]; P.oro.push(pon(bloque(.052, .105, .044, .010, 4), q, [-.62, 0, 0])); for (const k of [-.026, .026]) P.negro.push(pon(acostado(cylinder(.0145, .0145, .008, 20)), [q[0] + s * .027, q[1] + k * .8, q[2] + k * .58])); P.negro.push(palo([x, eje[1] + .09, z - .02], [s * .082, eje[1] + .115, z - .095], .010, .010, 10));
    P.goma.push(curva([[q[0], q[1] + .05, q[2] - .01], [x + s * .012, -.42, z - .045], [x + s * .010, -.2, z - .040], [s * .05, -.03, z - .03], [s * .03, .06, z - .01]], .0042, 8));
  }
  // tijas
  for (const [y, h] of [[.045, .030], [-.135, .036]]) { P.negro.push(pon(carcasa(20, 24, (v) => ({ c: [0, 0, (v - .5) * .30], w: (.043 - .012 * sin(v * PI)) * tapa(v), up: h / 2 * tapa(v), down: h / 2 * tapa(v), e: 5 })), [0, y, z * .55 + .0], [0, DER, 0])); for (const s of [-1, 1]) P.negro.push(palo([s * .108, y - h / 2, z], [s * .108, y + h / 2, z], .039, .039, 32)); }
  P.cromo.push(palo([0, .058, 0], [0, .070, 0], .022, .022, 6)); P.negro.push(palo([0, .05, 0], [0, -.15, 0], .026, .026, 24));
  // manillar ancho, puños, manetas, retrovisores de punta
  const g = MEDIDAS.puno, at = MEDIDAS.punoAtras, G = loc(g), e = dir([cos(at), 0, -sin(at)]), en = (k) => [G[0] + e[0] * k, G[1] + e[1] * k, G[2] + e[2] * k], esp = (a) => [-a[0], a[1], a[2]];
  P.negro.push(curva([esp(en(.07)), esp(en(-.09)), [-.13, .108, .030], [0, .100, .036], [.13, .108, .030], en(-.09), en(.07)], .0128, 16, 72)); P.negro.push(pon(bloque(.030, .055, .040, .008), [-.045, .080, .034]), pon(bloque(.030, .055, .040, .008), [.045, .080, .034]));
  const lado = []; const add = (m, q) => lado.push([m, q]);
  add('goma', palo(en(-.06), en(.06), .0172, .0172, 28)); for (let i = 0; i < 16; i++) add('goma', apunta(torus(.0168, .0016, 24, 6), en(-.052 + i * .0069), e)); add('negro', apunta(torus(.0195, .0045, 28, 8), en(-.064), e)); add('oro', palo(en(.062), en(.078), .0165, .013, 24)); add('negro', pon(bloque(.050, .034, .034, .010), en(-.092)));
  const pm = en(-.098), fr = dir([0, 0, 1]); add('oro', curva([[pm[0], pm[1], pm[2] + .022], [pm[0] + .02, pm[1] - .004, pm[2] + .052], [G[0] - .02, G[1] - .012, G[2] + .056], [G[0] + .055, G[1] - .014, G[2] + .046]], .0048, 10)); add('oro', pon(sphere(.0075, 16, 10), [G[0] + .055, G[1] - .014, G[2] + .046])); add('negro', palo([pm[0] - .02, pm[1] + .012, pm[2] + .012], [pm[0] - .034, pm[1] + .044, pm[2] + .010], .017, .017, 20)); add('negro', palo([pm[0] - .034, pm[1] + .044, pm[2] + .010], [pm[0] - .0345, pm[1] + .049, pm[2] + .010], .019, .019, 20));
  const pe = en(.072), pr = [pe[0] + .022, pe[1] - .058, pe[2] - .008]; add('negro', palo(pe, [pr[0], pr[1] + .03, pr[2]], .005, .005, 10)); add('negro', apunta(cylinder(.036, .033, .014, 40), pr, fr)); add('reflector', apunta(cylinder(.032, .032, .002, 40), [pr[0] - fr[0] * .0078, pr[1] - fr[1] * .0078, pr[2] - fr[2] * .0078], fr));
  for (const [m, q] of lado) P[m].push(q, espejo(q));
  // faro redondo: carcasa, aro, parábola, aro de luz y lente
  const F = loc(MEDIDAS.faro), J = [], far = (m, pts, s = 64) => J.push([m, cierra(lathe(pts, s))]);
  far('pintura', [[0, -.135], [.030, -.132], [.062, -.112], [.084, -.070], [.092, -.020], [.093, .010], [.088, .010], [.086, -.02], [0, -.12]]); J.push(['filo', pon(torus(.0915, .0052, 80, 12), [0, .012, 0])]); far('reflector', [[.022, -.052], [.040, -.040], [.060, -.022], [.076, .000], [.084, .008], [.085, .006], [.061, -.026], [.022, -.056]]);
  J.push(['luz', pon(torus(.066, .0040, 80, 10), [0, .004, 0])], ['luz', pon(sphere(.024, 32, 16), [0, -.030, 0], [0, 0, 0], [1, .55, 1])], ['negro', pon(cylinder(.0045, .0045, .13, 12), [0, .010, 0], [0, 0, DER])]); far('cristal', [[.086, .010], [.070, .018], [.045, .024], [.020, .027], [.0005, .028], [.0005, .0255], [.045, .0215], [.084, .008]]);
  for (const [m, q] of J) P[m].push(apunta(q, F, fr)); for (const s of [-1, 1]) P.negro.push(palo([s * .108, F[1] + .01, z], [s * .090, F[1], F[2] - .03], .010, .009, 12), apunta(cylinder(.017, .017, .010, 6), [s * .097, F[1], F[2] - .028], [s, 0, 0]));
  // reloj y guardabarros corto
  const rj = loc([0, 1.052, .505]), nr = dir([0, .80, -.60]); P.negro.push(apunta(cylinder(.040, .043, .028, 48), rj, nr)); P.cromo.push(apunta(torus(.0405, .003, 48, 8), rj.map((v, i) => v + nr[i] * .014), nr)); P.cuadro.push(apunta(cylinder(.0375, .0375, .002, 48), rj.map((v, i) => v + nr[i] * .0145), nr));
  const gb = (q) => { const g = grid(60, 16, (u, v) => { const a = -.95 + u * 1.50, b = (v - .5) * 2, r = .338 + .010 * (1 - b * b) - q; return [b * .064 * (1 - .25 * abs(u - .5)), cos(a) * r - (abs(b) > .86 ? .010 : 0), sin(a) * r]; }), k = (8 * 61 + 30) * 3, fuera = g.normal[k + 1] > 0; if (fuera === !q) return g; const I = g.index.slice(); for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; return { ...g, index: I, normal: g.normal.map((n) => -n) }; };
  P.pintura.push(pon(gb(0), eje), pon(gb(.0025), eje)); for (const s of [-1, 1]) P.negro.push(palo([s * .108, eje[1] + .20, z], [s * .056, eje[1] + .335, z - .045], .006, .006, 10), palo([s * .108, eje[1] + .10, z - .01], [s * .058, eje[1] + .235, z - .24], .006, .006, 10));
  return P;
}

// ---- chasis, motor, depósito, asiento y escape ----
function chasis() {
  const P = Object.fromEntries(Object.keys(MATES).map((k) => [k, []])), pv = MEDIDAS.pivote;
  // multitubular
  const N = { a: [.045, 1.00, .385], b: [.05, .80, .465], c: [.135, .80, .12], d: [.115, .60, .20], e: [.145, .74, -.16], f: [.150, .52, -.10], g: [.135, .33, -.20], h: [.13, .775, -.42], i: [.12, .79, -.70] }, T = [['a', 'c'], ['b', 'd'], ['a', 'b'], ['b', 'c'], ['c', 'd'], ['c', 'e'], ['d', 'e'], ['d', 'f'], ['e', 'f'], ['f', 'g'], ['e', 'h'], ['f', 'h'], ['h', 'i']];
  for (const [x, y] of T) P.oro.push(dos(palo(N[x], N[y], x === 'h' || y === 'h' ? .011 : .015, undefined, 18))); for (const k in N) P.oro.push(dos(pon(sphere(k === 'h' || k === 'i' ? .012 : .0175, 16, 10), N[k])));
  P.oro.push(palo([-.13, .33, -.20], [.13, .33, -.20], .02, .02, 20), palo([-.12, .79, -.70], [.12, .79, -.70], .011, .011, 14), pon(palo([0, .085, 0], [0, -.165, 0], .040, .040, 32), pv, [MEDIDAS.lanza * -1, 0, 0]));
  // motor en V: cárter, cilindros con aletas y culatas
  P.motor.push(pon(bloque(.225, .20, .40, .055, 8), [0, .385, .05]), pon(bloque(.20, .13, .22, .040, 8), [0, .49, -.06]), pon(bloque(.15, .06, .30, .025, 6), [0, .275, .06]));
  for (const [ang, z0, y0] of [[.78, .13, .47], [-.42, .02, .52]]) {
    const d = [0, cos(ang), sin(ang)], en = (k) => [0, y0 + d[1] * k, z0 + d[2] * k], r = [ang, 0, 0]; P.motor.push(palo(en(-.02), en(.15), .058, .058, 40));
    for (let i = 0; i < 10; i++) P.motor.push(pon(bloque(.162, .0042, .150, .0020, 3), en(.008 + i * .0128), r)); P.negro.push(pon(bloque(.150, .062, .140, .016, 5), en(.168), r)); P.motor.push(pon(bloque(.170, .036, .095, .012, 5), en(.212), r)); for (const x of [-.066, .066]) for (const q of [-.032, .032]) P.cromo.push(pon(cylinder(.006, .006, .008, 6), [x, y0 + d[1] * .232 - d[2] * q, z0 + d[2] * .232 + d[1] * q], r));
    P.goma.push(curva([[.05, en(.2)[1], en(.2)[2]], [.10, en(.24)[1] + .01, en(.24)[2]], [.09, .80, .10], [.04, .82, .06]], .0055, 8));
  }
  // tapas laterales con tornillos: embrague a la derecha (−X), alternador a la izquierda
  for (const [s, z, r] of [[-1, -.035, .092], [1, .08, .078]]) { const x = s * .112; P.negro.push(apunta(cierra(lathe([[0, .034], [r * .70, .034], [r * .84, .029], [r * .92, .018], [r, .012], [r, -.02], [0, -.02]], 56)), [x, .385, z], [s, 0, 0])); P.filo.push(apunta(torus(r * .72, .0024, 56, 8), [x + s * .034, .385, z], [s, 0, 0])); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; P.cromo.push(perno([x + s * .017, .385 + cos(a) * r * .96, z + sin(a) * r * .96], [s, 0, 0], .0055, .010)); } }
  P.negro.push(apunta(cierra(lathe([[0, .024], [.034, .024], [.048, .014], [.050, -.02], [0, -.02]], 40)), [.112, .40, -.10], [1, 0, 0]));
  // radiador curvo delante, que es lo que ve la cámara
  P.negro.push(pon(bloque(.30, .20, .030, .010, 4), [0, .575, .395], [-.22, 0, 0])); for (let i = 0; i < 22; i++) P.motor.push(pon(bloque(.265, .0022, .012, .001, 2), [0, .49 + i * .0078, .413 - (i * .0078 - .085) * -.22 - .0], [-.22, 0, 0])); for (const s of [-1, 1]) P.negro.push(pon(bloque(.022, .21, .042, .008, 4), [s * .155, .575, .395], [-.22, 0, 0])); P.goma.push(curva([[.145, .50, .385], [.17, .46, .30], [.13, .42, .22]], .014, 14));
  P.negro.push(pon(carcasa(20, 24, (v) => ({ c: [0, 0, (v - .5) * .34], w: .105 * sqrt(max(0, 1 - pow(abs(2 * v - 1), 5))), up: .030, down: .042, e: 3.2 })), [0, .232, .08]));       // quilla
  // depósito
  const tanque = (inf = 0) => carcasa(56, 64, (v) => { const z = .425 - v * .455, c = pow(max(0, 1 - pow(abs(2 * v - 1), v < .5 ? 3.6 : 4.5)), .5), rod = 1 - .24 * Math.exp(-(((v - .80) / .17) ** 2)); return { c: [0, .815 - .03 * v, z], w: (.150 + inf) * c * rod * (1 - .10 * (1 - v) ** 2), up: (.140 + inf) * c * (1 - .28 * v * v), down: (.070 + inf) * c, e: 2.75 }; });
  P.pintura.push(tanque()); const tp = [0, .952, .245]; P.cromo.push(apunta(cierra(lathe([[0, .010], [.026, .010], [.031, .006], [.033, -.012], [0, -.012]], 48)), tp, [0, 1, .10])); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; P.negro.push(perno([sin(a) * .0265, tp[1] + .0105 - cos(a) * .0026, tp[2] + cos(a) * .0265], [0, 1, .1], .0026, .002)); }
  for (const s of [-1, 1]) for (const [k, w] of [[.030, .0022], [.040, .0012]]) P.filo.push(tube(Array.from({ length: 41 }, (_, i) => { const v = .10 + i / 40 * .80, z = .425 - v * .455, c = pow(max(0, 1 - pow(abs(2 * v - 1), v < .5 ? 3.6 : 4.5)), .5), rod = 1 - .24 * Math.exp(-(((v - .80) / .17) ** 2)), W = .150 * c * rod * (1 - .10 * (1 - v) ** 2), U = .140 * c * (1 - .28 * v * v), y = min(.92, (k + .02 * v) / U); return [s * W * pow(1 - pow(y, 2.75), 1 / 2.75), .815 - .03 * v + y * U, z]; }), w, 6));
  // asiento con costuras y colín
  const asiento = (v) => { const z = -.005 - v * .50, c = pow(max(0, 1 - pow(abs(2 * v - 1), 5)), .5), hundido = .022 * Math.exp(-(((v - .47) / .24) ** 2)); return { c: [0, .772 + .035 * v * v, z], w: (.092 + .050 * Math.sin(min(1, v * 1.7) * DER)) * c * (1 - .30 * max(0, v - .6) / .4), up: (.052 - hundido + .012 * v) * c, down: .030 * c, e: 2.9 }; }; P.cuero.push(carcasa(60, 48, asiento));
  for (let i = 0; i < 11; i++) { const s = asiento(.16 + i * .062); P.cuero.push(tube(Array.from({ length: 21 }, (_, j) => { const a = .28 + j / 20 * (PI - .56), k = 2 / 2.9; return [s.w * Math.sign(cos(a)) * abs(cos(a)) ** k, s.c[1] + s.up * sin(a) ** k + .0006, s.c[2]]; }), .0032, 6)); }
  P.pintura.push(carcasa(40, 40, (v) => { const z = -.40 - v * .40, c = pow(max(0, 1 - pow(abs(2 * v - 1), 5)), .5); return { c: [0, .795 + .050 * v, z], w: (.112 - .045 * v) * c, up: (.050 + .012 * sin(v * PI)) * c, down: .034 * c, e: 2.6 }; })); P.piloto.push(pon(bloque(.105, .016, .012, .005, 4), [0, .852, -.797])); P.negro.push(palo([0, .80, -.74], [0, .64, -.90], .010, .010, 12)); P.matricula.push(pon(bloque(.20, .125, .003, .0012, 3), [0, .605, -.925], [-.35, 0, 0]));
  // escape doble a la derecha (−X), corto y con la punta cortada
  const col = [[[-.02, .60, .34], [-.03, .50, .43], [-.10, .34, .38], [-.150, .26, .22], [-.165, .262, .02], [-.180, .33, -.18], [-.198, .385, -.30]], [[-.045, .72, -.09], [-.12, .72, -.15], [-.175, .62, -.12], [-.195, .50, -.16], [-.205, .455, -.30]]]; for (const c of col) P.cromo.push(curva(c, .0215, 22, 70)); for (const [a, b] of [[[-.198, .385, -.29], [-.236, .455, -.70]], [[-.205, .455, -.29], [-.243, .545, -.69]]]) { P.negro.push(palo(a, b, .038, .043, 36)); const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), q = b.map((v, i) => v + d[i] / l * .012); P.cromo.push(apunta(cierra(lathe([[.044, -.014], [.045, .010], [.034, .012], [.031, -.05], [.029, -.05], [.031, .004], [.040, .002], [.042, -.014]], 36)), q, d), palo(a.map((v, i) => v - d[i] / l * .014), a, .024, .039, 32)); P.negro.push(palo(b.map((v, i) => v - d[i] / l * .035), b.map((v, i) => v - d[i] / l * .03), .034, .034, 24)); P.filo.push(apunta(torus(.0405, .002, 40, 8), a.map((v, i) => v + d[i] * .5), d)); }
  // estriberas y pedales
  const es = MEDIDAS.estribera; for (const s of [-1, 1]) { P.motor.push(palo([s * .185, es[1] - .012, es[2]], [s * .285, es[1] - .012, es[2]], .0115, .0115, 16)); for (let i = 0; i < 9; i++) P.goma.push(pon(torus(.0118, .0022, 16, 6), [s * (.200 + i * .0095), es[1] - .012, es[2]], [0, 0, DER])); P.negro.push(palo([s * .15, .40, -.21], [s * .188, es[1] - .012, es[2]], .013, .011, 14), curva([[s * .17, .35, -.12], [s * .20, .335, -.03], [s * .215, .345, .03], [s * .245, .348, .035]], .006, 10)); }
  // amortiguador trasero lateral con muelle
  const am = [[.155, .735, -.33], [.155, .42, -.50]]; for (const s of [-1, 1]) { const a = [s * am[0][0], am[0][1], am[0][2]], b = [s * am[1][0], am[1][1], am[1][2]], d = b.map((v, i) => v - a[i]), h = Math.hypot(...d), u = d.map((v) => v / h), n1 = [0, -u[2], u[1]]; P.negro.push(palo(a, a.map((v, i) => v + d[i] * .55), .017, .017, 20)); P.cromo.push(palo(a.map((v, i) => v + d[i] * .5), b, .008, .008, 14)); P.oro.push(tube(Array.from({ length: 181 }, (_, i) => { const k = .10 + i / 180 * .78, w = i / 180 * 8 * 2 * PI; return a.map((v, j) => v + d[j] * k + .029 * (n1[j] * cos(w) + (j === 0 ? sin(w) : 0))); }), .0050, 8)); }
  return P;
}

function basculante() {
  const P = { negro: [], cromo: [], oro: [], motor: [] }, piv = [0, .37, -.20], ej = [0, .32, -.73], l = (p) => p.map((v, i) => v - piv[i]);
  for (const s of [-1, 1]) { P.negro.push(pon(carcasa(24, 18, (v) => ({ c: [s * .012 * sin(v * PI), .012 * sin(v * PI), -v * .56], w: .017, up: .034 - .010 * v, down: .030 - .008 * v, e: 4 })), l([s * .142, .372, -.18]), [-.094, 0, 0])); P.motor.push(pon(bloque(.012, .036, .075, .005, 4), l([s * .155, .322, -.735]))); }
  P.negro.push(palo([-.14, 0, .0], [.14, 0, 0], .028, .028, 24));
  // cadena: eslabones por fuera del piñón
  const R = .104, r = .042, A = l([.105, .32, -.73]), B = l([.105, .395, -.115]), dz = B[2] - A[2], dy = B[1] - A[1], L = Math.hypot(dz, dy), t = Math.atan2(dy, dz), f = Math.asin((R - r) / L), pts = []; const arco = (c, q, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([.105, c[1] + sin(a) * q, c[2] + cos(a) * q]); } };
  arco(B, r, t + DER - f, t - DER + f, 14); arco(A, R, t - DER + f, t + DER - f - 2 * PI, 40); pts.push(pts[0]); const D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2])); const T = D.at(-1), n = Math.round(T / .0159), en = (s) => { s = ((s % T) + T) % T; let i = 1; while (D[i] < s) i++; const k = (s - D[i - 1]) / (D[i] - D[i - 1]); return [0, 1, 2].map((j) => pts[i - 1][j] + (pts[i][j] - pts[i - 1][j]) * k); };
  for (let i = 0; i < n; i++) { const a = en(i / n * T), b = en((i + 1) / n * T), m = a.map((v, j) => (v + b[j]) / 2), g = Math.atan2(b[1] - a[1], b[2] - a[2]); for (const x of i % 2 ? [-.0055, .0055] : [-.0085, .0085]) P.oro.push(pon(bloque(.0018, .012, .0235, .0008, 2), [m[0] + x, m[1], m[2]], [-g, 0, 0])); }
  P.oro.push(pon(bloque(.030, .090, .040, .010, 4), l([-.112, .42, -.655]), [.7, 0, 0])); return P;
}

export function creaMoto() {
  const pv = MEDIDAS.pivote, L = MEDIDAS.lanza, C = cos(L), S = sin(L), ejeD = [0, (.32 - pv[1]) * C - (.73 - pv[2]) * S, (.32 - pv[1]) * S + (.73 - pv[2]) * C];
  const N = (nombre, padre, pos, rot, P) => ({ nombre, padre, pos, rot, partes: Object.entries(P || {}).filter(([, g]) => g.length).map(([mat, g]) => ({ mat, geo: merge(g.map(({ position, normal, index }) => ({ position, normal, index }))) })) });
  return { MATES, nodos: [N('moto', null, [0, 0, 0], [0, 0, 0]), N('chasis', 'moto', [0, 0, 0], [0, 0, 0], chasis()), N('direccion', 'chasis', pv, [-L, 0, 0], direccion()), N('rueda_del', 'direccion', ejeD, [L, 0, 0], {}), N('giro_del', 'rueda_del', [0, 0, 0], [0, 0, 0], rueda(.120, true)), N('basculante', 'chasis', [0, .37, -.20], [0, 0, 0], basculante()), N('giro_tras', 'basculante', [0, -.05, -.53], [0, 0, 0], rueda(.180, false))] };
}
