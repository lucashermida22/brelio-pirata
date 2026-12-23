// =====================================================================
//  Boxeadores: el cuerpo se esculpe con una función de distancia (músculos
//  fundidos entre sí), se malla una sola vez y se anima con esqueleto.
//  Todos comparten geometría; cada uno tiene sus huesos, colores y cara.
// =====================================================================
import { emojiFor } from '@kit';
const { sqrt, abs, min, max, hypot, exp } = Math;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  x -= cx; y -= cy; z -= cz;
  const k0 = hypot(x / rx, y / ry, z / rz), k1 = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-6 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
const cone = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => {   // cápsula de radio variable
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ra - (rb - ra) * t;
};

const HEAD = [0, 1.725, .015];
function body(X, y, z) {
  const x = abs(X);
  let d = 9;
  if (y > .72) {
    d = ell(x, y, z, 0, .96, 0, .15, .13, .11);
    d = smin(d, ell(x, y, z, 0, 1.12, 0, .132, .17, .096), .07);
    d = smin(d, ell(x, y, z, 0, 1.285, -.005, .18, .175, .12), .06);
    d = smin(d, ell(x, y, z, .125, 1.24, -.035, .075, .15, .08), .05);          // dorsal
    d = smin(d, ell(x, y, z, .086, 1.335, .078, .094, .066, .05), .022);        // pectoral
    d = smin(d, cone(x, y, z, .03, 1.5, -.03, .17, 1.435, -.02, .05, .045), .05); // trapecio
    d = smin(d, cone(x, y, z, 0, 1.43, -.01, 0, 1.6, .005, .07, .066), .04);
    if (z > 0) {
      for (let i = 0; i < 3; i++) d = smin(d, ell(x, y, z, .04, 1.205 - i * .066, .086 + (i === 0 ? .008 : 0), .034, .028, .024), .012);
      d = smin(d, cone(x, y, z, .125, 1.2, .05, .1, 1.03, .075, .024, .022), .03); // oblicuo
    }
    d = smin(d, ell(x, y, z, .215, 1.408, 0, .088, .08, .083), .035);             // deltoides
    if (x > .15) {
      d = smin(d, cone(x, y, z, .2, 1.4, 0, .47, 1.4, 0, .054, .043), .03);
      d = smin(d, ell(x, y, z, .34, 1.412, .026, .1, .046, .044), .02);           // bíceps
      d = smin(d, ell(x, y, z, .33, 1.394, -.03, .11, .044, .042), .02);          // tríceps
      d = smin(d, cone(x, y, z, .47, 1.4, 0, .74, 1.4, 0, .046, .034), .025);
      d = smin(d, ell(x, y, z, .55, 1.405, .004, .1, .053, .05), .025);
    }
    d = smin(d, ell(x, y, z, HEAD[0], HEAD[1], HEAD[2] - .01, .165, .19, .165), .03);
  }
  if (y < 1.12) {
    let l = cone(x, y, z, .095, .9, 0, .112, .5, .005, .092, .056);
    l = smin(l, ell(x, y, z, .125, .72, .032, .066, .16, .058), .03);
    l = smin(l, ell(x, y, z, .08, .72, .03, .05, .13, .055), .03);
    l = smin(l, ell(x, y, z, .085, .93, -.06, .09, .09, .085), .05);
    l = smin(l, ell(x, y, z, .112, .5, .018, .05, .055, .048), .025);
    l = smin(l, cone(x, y, z, .112, .47, 0, .112, .1, -.01, .048, .038), .03);
    l = smin(l, ell(x, y, z, .122, .36, -.028, .045, .11, .046), .025);
    l = smin(l, ell(x, y, z, .095, .36, -.028, .036, .1, .042), .025);
    d = smin(d, l, .03);
  }
  return d;
}
function shorts(X, y, z) {
  const x = abs(X), fold = Math.sin(Math.atan2(z, x - .11) * 7 + y * 9) * .0045 * max(0, min(1, (.95 - y) * 5));
  let leg = cone(x, y, z, .1, .94, 0, .135, .6, .004, .125, .15) + fold;
  let d = smin(ell(x, y, z, 0, .97, 0, .178, .15, .142), leg, .04);
  d = smax(d, y - 1.015, .015); d = smax(d, .63 - y, .012);
  return y < .86 ? smax(d, min(.014 - x, .8 - y + .06), .012) : d;     // perneras separadas
}
const belt = (X, y, z) => { const q = ell(X, 1.0, z, 0, 1.0, 0, .17, .5, .132); return hypot(max(abs(q) - .014, 0), max(abs(y - 1.015) - .03, 0)) - .006; };
function boots(X, y, z) {
  const x = abs(X);
  let d = cone(x, y, z, .112, .3, -.012, .112, .09, -.012, .062, .052);
  d = smax(d, y - .31, .01);
  d = smin(d, cone(x, y, z, .112, .062, -.03, .118, .05, .125, .056, .048), .03);
  return smax(d, .004 - y, .01);
}
const sole = (X, y, z) => { const x = abs(X), q = cone(x, 0, z, .112, 0, -.03, .118, 0, .125, .066, .058); return smax(q, abs(y - .016) - .014, .006); };
const cuffT = (X, y, z) => { const x = abs(X); return hypot(max(abs(hypot(y - 1.4, z) - .05) - .01, 0), max(abs(x - .69) - .032, 0)) - .006; };
function glove(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, .835, 1.402, .004, .118, .092, .098);
  d = smin(d, ell(x, y, z, .87, 1.375, .03, .085, .07, .078), .03);
  d = smin(d, cone(x, y, z, .775, 1.42, .075, .86, 1.425, .098, .036, .034), .022);   // pulgar
  return smin(d, cone(x, y, z, .7, 1.4, 0, .77, 1.4, 0, .058, .072), .025);
}
function helmet(X, y, z) {
  const x = abs(X), qy = y - HEAD[1], qz = z - HEAD[2];
  let d = ell(x, qy, qz, 0, .008, -.012, .212, .232, .222);
  d = smin(d, ell(x, qy, qz, 0, .165, .115, .15, .05, .075), .025);      // frente
  d = smin(d, ell(x, qy, qz, .165, -.075, .085, .048, .1, .08), .025);   // pómulos
  d = smin(d, ell(x, qy, qz, .195, .0, -.02, .038, .06, .055), .02);     // orejeras
  const o = (hypot(x / .172, (qy + .012) / .19) - 1) * .172;
  return smax(d, -max(o, .02 - qz), .034);
}

// ---- vestuario de explorador: capucha, cazadora, botas altas, correajes y puños desnudos ----
function hood(X, y, z) {
  const x = abs(X), qy = y - HEAD[1], qz = z - HEAD[2];
  let d = ell(x, qy, qz, 0, .012, -.02, .208, .236, .222);
  d = smin(d, ell(x, qy, qz, 0, .06, -.17, .12, .13, .12), .09);         // pico trasero
  d = smin(d, ell(x, qy, qz, 0, -.2, -.06, .15, .09, .14), .06);
  const o = (hypot(x / .174, (qy + .012) / .192) - 1) * .174;
  return smax(d, -max(o, .02 - qz), .03);
}
const cowl = (X, y, z) => smin(ell(X, y, z, 0, 1.475, -.015, .2, .062, .135), ell(abs(X), y, z, .15, 1.45, -.02, .1, .05, .1), .05);
const jacket = (X, y, z) => smax(smax(smax(body(X, y, z) - .017, y - 1.5, .012), 1.08 - y, .01), abs(X) - .705, .008);
const slacks = (X, y, z) => smax(smax(body(X, y, z) - .004, y - 1.2, .01), abs(X) - .3, .01);
const headS = (X, y, z) => smax(body(X, y, z), 1.44 - y, .01);
// titán: cuerpo desollado (fibras de músculo) y calavera de hueso con dientes
const grin = (x, y, z) => { const q = y + .078 - x * x * 1.2; return max(abs(q) - .036 + x * .12, x - .115, .05 - z); };
function titanHead(X, y, z) {
  const x = abs(X), qy = y - HEAD[1], qz = z - HEAD[2];
  let d = ell(x, qy, qz, 0, .045, -.02, .152, .165, .175);
  d = smin(d, ell(x, qy, qz, 0, -.1, .04, .1, .1, .11), .03);
  d = smin(d, ell(x, qy, qz, .055, .075, .125, .062, .022, .032), .02);
  d = smin(d, cone(x, qy, qz, .07, -.012, .13, .145, .005, .03, .026, .02), .02);          // pómulo
  d = smax(d, -ell(x, qy, qz, .058, .032, .155, .042, .034, .06), .012);
  d = smax(d, -cone(x, qy, qz, 0, .0, .17, .014, -.03, .165, .008, .019), .008);           // hueco de la nariz
  d = smax(d, -ell(x, qy, qz, .135, -.06, .05, .03, .05, .05), .02);
  d = smax(d, -grin(x, qy, qz), .008);
  return smax(d, 1.52 - y, .02);
}
const titanTeeth = (X, y, z) => { const x = abs(X), qy = y - HEAD[1], qz = z - HEAD[2]; const f = abs(((X * 30 + 50) % 1) - .5); return max(ell(x, qy, qz, 0, -.09, .03, .118, .1, .118), abs(qy + .075 - x * x * 1.6) - .04, .055 - qz, (f - .43) * .03, .004 - abs(qy + .075 - x * x * 1.6)); };
function titanFoot(X, y, z) {      // pie descalzo, con dedos
  const x = abs(X); let d = cone(x, y, z, .112, .34, -.012, .112, .1, -.012, .05, .042);
  d = smin(d, cone(x, y, z, .112, .062, -.04, .118, .038, .105, .05, .04), .035);
  for (let i = 0; i < 5; i++) d = smin(d, ell(x, y, z, .083 + i * .018, .024, .142 - i * i * .004 + (i ? .002 : .006), i ? .0105 : .015, .02, .026), .008);
  return smax(d, .004 - y, .008);
}
const titanBody = (X, y, z) => smax(body(X, y, z), y - 1.56, .02);
// ---- familia de titanes: cada variante cambia cabeza, cuerpo, hueso y pelo ----
const inHead = (f) => (X, y, z) => f(abs(X), y - HEAD[1], z - HEAD[2], X);
const eyeHoles = (d, x, y, z, ex, ey, r) => smax(d, -ell(x, y, z, ex, ey, .15, r, r * .92, .05), .01);
const gaps = (v, n) => (abs(((v * n + 50) % 1) - .5) - .43) * .03;      // huecos entre dientes
// oreja: pabellón echado hacia atrás, con su hueco
const ear = (d, x, y, z, ex, ey) => smax(smin(d, cone(x, y, z, ex + .012, ey + .034, -.03, ex + .004, ey - .036, -.006, .026, .014), .008), -cone(x, y, z, ex + .042, ey + .03, -.016, ex + .034, ey - .012, -.002, .022, .014), .008);
const TITAN = [
  { raw: 1, head: titanHead, bone: titanTeeth },
  { // sonriente: carne pálida, ojos saltones, melena lacia y una sonrisa de oreja a oreja
    head: inHead((x, y, z) => { let d = ell(x, y, z, 0, .03, -.015, .135, .185, .158); d = smin(d, ell(x, y, z, 0, -.105, .03, .108, .095, .108), .05); d = smin(d, cone(x, y, z, 0, .045, .14, 0, -.03, .19, .017, .034), .022); d = ear(d, x, y, z, .136, .0); d = smin(d, ell(x, y, z, .055, .088, .125, .05, .014, .03), .02);
      d = eyeHoles(d, x, y, z, .056, .036, .036); return smax(smax(d, -max(abs(y + .088 - x * x * 3.4) - .036 + x * .1, x - .128, .02 - z), .008), -.2 - y, .02); }),
    bone: inHead((x, y, z, X) => max(ell(x, y, z, 0, -.085, .02, .123, .1, .125), abs(y + .088 - x * x * 3.4) - .042, .03 - z, gaps(X, 34), .003 - abs(y + .088 - x * x * 3.4))),
    hair: inHead((x, y, z, X) => { const st = Math.sin(X * 90) * .005 + Math.sin(X * 41 + 2) * .006; let d = ell(x, y, z, 0, .045, -.03, .158, .19, .172) + st; d = smax(d, -max(ell(x, y, z, 0, -.06, .15, .118, .19, .16), -9), .01); return smax(d, -.13 - y + st * 4, .01); }), eye: [.056, .036, .118, .031],
    body: (d) => d + .012 },
  { // gordo: cabeza redonda, mofletes, ojillos y una barriga enorme
    head: inHead((x, y, z) => { let d = ell(x, y, z, 0, .0, -.005, .172, .17, .165); d = smin(d, ell(x, y, z, .085, -.06, .1, .062, .052, .052), .03); d = smin(d, ell(x, y, z, 0, -.14, .07, .09, .05, .07), .04); d = smin(d, ell(x, y, z, 0, -.005, .165, .024, .02, .022), .016); d = ear(d, x, y, z, .17, -.01);
      d = eyeHoles(d, x, y, z, .056, .042, .023); return smax(smax(d, -ell(x, y, z, 0, -.078, .16, .05, .026, .06), .012), -.2 - y, .02); }),
    bone: inHead((x, y, z, X) => max(ell(x, y, z, 0, -.07, .05, .06, .05, .095), abs(y + .078) - .02, .1 - z, gaps(X, 48), .003 - abs(y + .078))),
    hair: inHead((x, y, z, X) => smax(ell(x, y, z, 0, .055, -.02, .165, .14, .165) + Math.sin(X * 120) * .003, max(.115 - y - z * .12, 0) + (.1 - y), .01)), eye: [.056, .042, .132, .021],
    body: (d, x, y, z) => { d = smin(d, ell(x, y, z, 0, 1.07, .075, .235, .215, .19), .06); d = smin(d, ell(x, y, z, .08, 1.3, .085, .12, .085, .08), .04); d = smin(d, ell(x, y, z, 0, .93, -.02, .21, .14, .17), .06); return d - (y < .95 ? .014 * max(-.6, min(1, (y - .3) / .2)) : .008); } },
  { // sin rostro: cráneo liso y una boca vertical llena de agujas
    head: inHead((x, y, z) => { let d = ell(x, y, z, 0, .04, -.01, .122, .205, .15); d = smin(d, ell(x, y, z, 0, -.11, .02, .095, .1, .11), .05); d = smin(d, cone(x, y, z, .03, .22, .02, .02, .1, .135, .012, .014), .025); return smax(smax(d, -max(x - .034 * (1 - Math.pow(abs(y + .02) / .15, 2)), abs(y + .02) - .15, .03 - z), .012), -.2 - y, .02); }),
    bone: inHead((x, y, z) => { const t = abs(((y * 34 + 50) % 1) - .5) * 2, w = .036 * (1 - Math.pow(abs(y + .02) / .15, 2)); return max(ell(x, y, z, 0, .02, -.01, .115, .2, .148), abs(y + .02) - .142, .05 - z, (w * (.12 + t * .75) - x) * .6, x - w - .012); }),
    body: (d, x, y, z) => { if (z < -.05 && y > .95) d = smin(d, max(ell(x, (y * 14 % 1) / 14 + .5, z, 0, .536, -.115, .022, .024, .03), y - 1.5), .02); return d + .016; } },
  { raw: 1, dark: 1, head: titanHead, bone: (X, y, z) => min(titanTeeth(X, y, z), horns(X, y, z, 0), plates(X, y, z)) },
  { beast: 1, head: inHead(beastHead), bone: inHead(beastHorns), claws: 1,
    body: (d, x, y, z) => { d = smin(d, ell(x, y, z, 0, 1.41, -.085, .235, .15, .165), .08); d = smin(d, cone(x, y, z, 0, 1.4, -.03, 0, 1.6, .02, .15, .115), .05); d = smin(d, ell(x, y, z, .24, 1.41, 0, .115, .105, .11), .04); d = smin(d, ell(x, y, z, .6, 1.4, 0, .17, .072, .07), .04); d = smin(d, ell(x, y, z, .12, .78, .01, .1, .19, .105), .04); return d - .008; } },
];
function beastHead(x, y, z) {
  let d = ell(x, y, z, 0, .035, -.03, .13, .135, .16);
  d = smin(d, cone(x, y, z, 0, .02, .08, 0, -.03, .315, .092, .05), .05);              // hocico
  d = smin(d, ell(x, y, z, 0, -.02, .335, .036, .03, .03), .02); d = smin(d, cone(x, y, z, .035, .1, .13, .115, .06, .06, .03, .034), .025);      // trufa y arco de la ceja
  d = smin(d, cone(x, y, z, .06, -.02, .16, .12, -.035, .02, .032, .04), .03);
  d = smax(d, -ell(x, y, z, .066, .05, .132, .031, .019, .036), .012); d = smax(d, -ell(x, y, z, .019, -.014, .366, .0095, .013, .018), .005);      // cuencas rasgadas y ollares
  return smax(smax(d, z > .02 ? -.068 - y : -.2 - y, .012), -.2 - y, .02);
}
function beastHorns(x, y, z) {      // cuernos en caracol y colmillos de arriba
  let d = x > .02 && y > .02 ? cone(x, y, z, .05, .07, -.05, .1, .187, .018, .062, .05) : 9;
  if (x > .06 && y > -.2) for (let i = 0; i < 13; i++) { const f = (q) => { const a = 1.9 - q * 5.4, R = .15 - q * .075; return [.1 + .13 * Math.pow(q, .8) + .03 * q, .045 + Math.sin(a) * R, -.03 + -Math.cos(a) * R]; }, a = f(i / 13), b = f((i + 1) / 13), r = .05 * (1 - i / 13 * .84), r2 = .05 * (1 - (i + 1) / 13 * .84); d = min(d, cone(x, y, z, ...a, ...b, r * (i % 2 ? 1 : .93), r2 * (i % 2 ? .93 : 1))); }
  for (let i = 0; i < 6; i++) { const q = i / 5, tz = .325 - q * .2, tx = .024 + q * .044, L = i === 1 ? .075 : .036 - q * .008; d = min(d, cone(x, y, z, tx, -.055, tz, tx * 1.02, -.07 - L, tz + .004, .0125, .002)); }
  return d;
}
const fingers = (x, y, z, tip) => { let d = 9; for (let i = 0; i < 5; i++) { const th = i === 4, k = i - 1.5, b = th ? [.795, 1.392, .06] : [.862, 1.4, k * .037], m = th ? [.835, 1.372, .112] : [.93, 1.408 - abs(k) * .004, k * .052], e = th ? [.872, 1.335, .135] : [.982, 1.372, k * .06], c = th ? [.905, 1.29, .14] : [1.022, 1.305, k * .062];
  if (tip) d = min(d, cone(x, y, z, ...e, ...c, .0135, .002)); else { d = min(d, smin(cone(x, y, z, ...b, ...m, .0225, .019), cone(x, y, z, ...m, ...e, .02, .014), .008)); d = smin(d, ell(x, y, z, ...m, .022, .021, .02), .006); } } return d; };
const clawHand = (X, y, z) => { const x = abs(X); return smin(smin(ell(x, y, z, .81, 1.4, .0, .07, .034, .076), fingers(x, y, z, false), .018), cone(x, y, z, .68, 1.4, 0, .78, 1.4, 0, .05, .045), .03); };
const clawTips = (X, y, z) => fingers(abs(X), y, z, true);
const beastFur = (X, y, z, m) => { const x = abs(X), c = (v) => max(0, min(1, v)); if (m === 3) return c((.05 - z) / .07) * (.75 + .55 * c((y - 1.6) * 6)) + .5 * c((.12 - z) / .06) * c((1.7 - y) * 12) ; return max(.0, (1 + 1.5 * c((y - 1.22) / .16) * c((.12 - z) / .1) * c((.34 - x) / .1)) * c((.78 - x) / .08) * c((y - .06) / .08) * (z > .07 && y > 1 && y < 1.36 ? .55 : 1)); };
// mandíbula suelta, para que pueda abrir la boca: el origen es la bisagra
export function beastJaw(T) {
  const jaw = (X, y, z) => { const x = abs(X); let d = cone(x, y, z, .055, -.02, .0, .03, -.045, .26, .034, .024); d = smin(d, cone(x, y, z, 0, -.055, .1, 0, -.055, .27, .045, .034), .03); return smax(d, y + .022 - z * .02, .008); };
  const tongue = (X, y, z) => smin(ell(abs(X), y, z, 0, -.03, .12, .034, .018, .12), ell(abs(X), y, z, 0, -.018, .2, .028, .012, .05), .02), teeth = (X, y, z) => { const x = abs(X); let d = 9; for (let i = 0; i < 6; i++) { const q = i / 5, tz = .265 - q * .19, tx = .022 + q * .034, L = i === 1 ? .062 : .032; d = min(d, cone(x, y, z, tx, -.03, tz, tx, -.02 + L, tz + .006, .011, .002)); } return d; };
  const P = [], N = [], C = [], I = []; [[jaw, .009, (n, y) => (n > .6 ? [.2, .03, .03] : [.8, .74, .62])], [tongue, .009, () => [.42, .06, .06]], [teeth, .0065, () => [1, .95, .82]]].forEach(([f, h, col]) => { const g = mesh(f, [-.12, -.13, -.06], [.12, .08, .33], h), o = P.length / 3; for (let i = 0; i < g.P.length; i += 3) { P.push(g.P[i], g.P[i + 1], g.P[i + 2]); N.push(g.N[i], g.N[i + 1], g.N[i + 2]); C.push(...col(g.N[i + 1], g.P[i + 1])); } g.I.forEach((v) => I.push(v + o)); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
function horns(X, y, z, crown) {
  const x = abs(X), qy = y - HEAD[1], qz = z - HEAD[2]; if (qy < -.16) return 9;
  let d = smin(cone(x, qy, qz, .1, .12, .02, .2, .2, .0, .04, .031), cone(x, qy, qz, .2, .2, .0, .235, .33, .07, .031, .006), .02);
  d = min(d, smin(cone(x, qy, qz, .075, -.13, .1, .1, -.09, .165, .02, .016), cone(x, qy, qz, .1, -.09, .165, .095, .0, .2, .016, .003), .015));      // colmillos
  if (crown) for (let i = 0; i < 4; i++) { const a = -.5 + i * .62, cx = Math.cos(a) * .1, cz = -Math.sin(a) * .12; d = min(d, cone(x, qy, qz, cx, .15, cz, cx * 1.35, .3 + (i === 1 ? .09 : 0), cz * 1.35 - .02, .028, .004)); }
  return d;
}
function plates(X, y, z) {      // hombreras, rodilleras y espinas de la espalda
  const x = abs(X); let d = 9;
  if (y > 1.25 && x > .1) d = max(ell(x, y, z, .225, 1.415, 0, .108, .096, .105), 1.395 - y - (x - .2) * .25), d = smin(d, cone(x, y, z, .26, 1.47, 0, .33, 1.6, -.02, .03, .004), .02);
  if (y < .62) d = min(d, max(ell(x, y, z, .112, .5, .02, .066, .075, .068), .02 - z));
  if (z < -.04 && y > 1 && x < .08) for (let i = 0; i < 5; i++) d = min(d, cone(x, y, z, 0, 1.06 + i * .095, -.1, 0, 1.1 + i * .095, -.2, .026, .004));
  return d;
}
const ribs = (X, y, z) => { const x = abs(X); if (y < 1.06 || y > 1.42 || x > .22) return 9; const v = (y + x * .28 - z * .18) / .062; return max(abs(body(X, y, z) - .012) - .011, (abs(v - Math.round(v)) - .22) * .06, 1.08 - y, y - 1.4, x - .19) - .002; };
function bootsT(X, y, z) {
  const x = abs(X);
  let d = cone(x, y, z, .112, .45, -.004, .112, .09, -.012, .074, .054);
  d = smin(d, ell(x, y, z, .112, .47, .004, .083, .04, .08), .02);
  d = smax(d, y - .5, .01);
  d = smin(d, cone(x, y, z, .112, .062, -.03, .118, .05, .125, .056, .048), .03);
  return smax(d, .004 - y, .01);
}
function straps(X, y, z) {
  const x = abs(X), b = body(X, y, z), sh = (d) => abs(d) - .007, slab = (v, c, w) => abs(v - c) - w;
  let d = max(sh(b - .012), min(slab(y, .6, .013), slab(y, .73, .013)));                 // muslos
  if (y > 1.0) d = min(max(sh(b - .024), max(1.02 - y, min(slab(x, .095, .014), slab(y, 1.23, .014)), y - 1.43, x - .19)), d);
  d = min(d, max(sh(b - .02), slab(y, 1.03, .028)));                                        // cinturón
  return max(d, x - .3) - .003;
}
function fist(X, y, z) {
  const x = abs(X);
  let d = ell(x, y, z, .815, 1.4, .004, .066, .056, .064);
  for (let i = 0; i < 4; i++) d = smin(d, ell(x, y, z, .862, 1.4 + .008, -.044 + i * .031, .024, .03, .019), .012);   // nudillos
  d = smin(d, cone(x, y, z, .79, 1.375, .058, .845, 1.372, .05, .021, .019), .014);       // pulgar
  return smin(d, cone(x, y, z, .68, 1.4, 0, .77, 1.4, 0, .036, .042), .02);
}

// ---- mallado (surface nets) con descarte por bloques y normales analíticas ----
function mesh(f, lo, hi, h) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / h) + 1), [nx, ny, nz] = n, B = 6;
  const V = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k);
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const c = (B * .5) * h, dc = f(lo[0] + bi * h + c, lo[1] + bj * h + c, lo[2] + bk * h + c);
    if (abs(dc) > B * h * 1.35) { if (dc < 0) for (let k = bk; k < min(nz, bk + B); k++) for (let j = bj; j < min(ny, bj + B); j++) for (let i = bi; i < min(nx, bi + B); i++) V[at(i, j, k)] = -1; continue; }
    for (let k = bk; k < min(nz, bk + B); k++) for (let j = bj; j < min(ny, bj + B); j++) for (let i = bi; i < min(nx, bi + B); i++) V[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { cv[c] = V[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (cv[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, q = 0;
    for (const [a, b] of E) { if ((cv[a] < 0) === (cv[b] < 0)) continue; const t = cv[a] / (cv[a] - cv[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; q++; }
    let x = lo[0] + (i + sx / q) * h, y = lo[1] + (j + sy / q) * h, z = lo[2] + (k + sz / q) * h, gx, gy, gz; const e = h * .35;
    for (let it = 0; it < 2; it++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (!it) { const d = max(-h * .5, min(h * .5, f(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    if (!(gx * gx + gy * gy + gz * gz > .5)) { gx = gy = 0; gz = 1; }     // sin gradiente (piezas finísimas): normal de relleno
    id[at(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz);
  }
  const quad = (a, b, c, d) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const s = (uy * vz - uz * vy) * N[a * 3] + (uz * vx - ux * vz) * N[a * 3 + 1] + (ux * vy - uy * vx) * N[a * 3 + 2];
    s >= 0 ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[at(i, j, k)] < 0;
    if (s !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j, k)], id[at(i, j - 1, k)], id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)]);
    if (s !== V[at(i, j + 1, k)] < 0) quad(id[at(i, j, k)], id[at(i - 1, j, k)], id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)]);
    if (s !== V[at(i, j, k + 1)] < 0) quad(id[at(i, j, k)], id[at(i - 1, j, k)], id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)]);
  }
  return { P, N, I };
}

// ---- esqueleto (posición de reposo: brazos en cruz) ----
const J = [['hips', -1, 0, .95, 0], ['spine', 0, 0, 1.08, 0], ['chest', 1, 0, 1.24, 0], ['neck', 2, 0, 1.47, 0], ['head', 3, 0, 1.58, 0],
  ['uaL', 2, .19, 1.4, 0], ['faL', 5, .47, 1.4, 0], ['haL', 6, .73, 1.4, 0], ['uaR', 2, -.19, 1.4, 0], ['faR', 8, -.47, 1.4, 0], ['haR', 9, -.73, 1.4, 0],
  ['thL', 0, .1, .9, 0], ['shL', 11, .112, .48, 0], ['ftL', 12, .112, .09, 0], ['thR', 0, -.1, .9, 0], ['shR', 14, -.112, .48, 0], ['ftR', 15, -.112, .09, 0]];
const SEG = [[0, .9, 0, 0, 1.0, 0], [0, 1.05, 0, 0, 1.18, 0], [0, 1.22, 0, 0, 1.4, 0], [0, 1.47, 0, 0, 1.55, 0], [0, 1.62, 0, 0, 1.8, 0],
  [.245, 1.4, 0, .45, 1.4, 0], [.49, 1.4, 0, .74, 1.4, 0], null, [-.245, 1.4, 0, -.45, 1.4, 0], [-.49, 1.4, 0, -.74, 1.4, 0], null,
  [.1, .84, 0, .11, .52, 0], [.112, .46, 0, .112, .1, 0], null, [-.1, .84, 0, -.11, .52, 0], [-.112, .46, 0, -.112, .1, 0], null];
function weights(x, y, z, fix) {
  if (fix != null) return [[fix, 1]];
  const w = [];
  SEG.forEach((s, b) => {
    if (!s || (b >= 5 && s[0] * x < 0 && abs(x) > .02) || (b >= 5 && b <= 10 && y < 1.22) || (b >= 11 && y > 1.05) || (b < 5 && b > 0 && y < .86)) return;
    let d = max(.004, cone(x, y, z, ...s, 0, 0));
    if (b === 2) d = min(d, max(.004, cone(x, y, z, -.13, 1.35, 0, .13, 1.35, 0, 0, 0)));
    w.push([b, 1 / (d * d * d * d)]);
  });
  w.sort((a, b) => b[1] - a[1]); w.length = min(4, w.length);
  const s = w.reduce((a, b) => a + b[1], 0); w.forEach((e) => { e[1] /= s; });
  return w;
}

const cache = {};
// Geometría única con 5 grupos de material. Boxeador: piel · equipo · negro · blanco · calzón.
// Explorador: piel · equipo (capucha) · cuero · pantalón y camisa · cazadora. Titán: solo cuerpo.
export function boxerGeometry(T, hi = true, kind = 'boxer') {
  if (cache[kind]) return cache[kind];
  const h = hi ? .0145 : .02, small = hi ? .0095 : .014, isT = kind.startsWith('titan'), Q = isT ? TITAN[+kind[5] || 0] : null, bodyV = Q && Q.body ? (X, y, z) => smax(smax(Q.body(body(X, y, z), abs(X), y, z), y - 1.56, .02), .09 - y, .01) : titanBody, L = isT ? [
    [0, mesh(bodyV, [-.8, .05, -.3], [.8, 1.62, .32], Q.beast ? .0215 : .026)], [3, mesh(Q.head, [-.24, 1.48, -.27], [.24, 1.98, Q.beast ? .42 : .27], Q.beast ? .0105 : .0135), () => 4], [1, mesh(Q.bone, [-.42, Q.beast ? 1.5 : .4, -.3], [.42, 2.14, Q.beast ? .4 : .3], Q.beast ? .009 : Q.dark ? .0115 : .0085), (x, y) => (Q.beast ? 4 : y > 1.545 && abs(x) < .3 && !(abs(x) > .235 && y < 1.62) ? 4 : y > 1.38 && abs(x) > .13 ? (x > 0 ? 5 : 8) : y > .9 ? 2 : x > 0 ? 12 : 15)],
    ...(Q.hair ? [[2, mesh(Q.hair, [-.22, 1.5, -.27], [.22, 1.99, .24], .011), () => 4]] : []), ...(Q.eye ? [-1, 1].map((e) => [1, mesh((x, y, z) => hypot(x - e * Q.eye[0], y - HEAD[1] - Q.eye[1], z - HEAD[2] - Q.eye[2]) - Q.eye[3], [e * Q.eye[0] - .05, HEAD[1] + Q.eye[1] - .05, HEAD[2] + Q.eye[2] - .05], [e * Q.eye[0] + .05, HEAD[1] + Q.eye[1] + .05, HEAD[2] + Q.eye[2] + .05], .0045), () => 4, 'eye']) : []),
    ...(Q.beast ? [...[1, -1].flatMap((e) => { const q = e > 0 ? 7 : 10, lo = (a, b) => (e > 0 ? a : -b); return [[0, mesh(clawHand, [lo(.62, 1.06), 1.24, -.15], [lo(1.06, .62), 1.5, .2], .0095), () => q], [1, mesh(clawTips, [lo(.84, 1.06), 1.26, -.14], [lo(1.06, .84), 1.4, .18], .0065), () => q]]; })] : [[0, mesh(fist, [.6, 1.3, -.12], [.95, 1.5, .12], .02), () => 7], [0, mesh(fist, [-.95, 1.3, -.12], [-.6, 1.5, .12], .02), () => 10]]),
    [0, mesh(titanFoot, [-.24, -.03, -.14], [.24, .4, .22], .014), (x, y) => (y > .13 ? (x > 0 ? 12 : 15) : (x > 0 ? 13 : 16))],
  ] : kind === 'scout' ? [
    [0, mesh(headS, [-.2, 1.42, -.2], [.2, 1.95, .22], h)],
    [0, mesh(fist, [.66, 1.3, -.1], [.92, 1.48, .1], small), () => 7], [0, mesh(fist, [-.92, 1.3, -.1], [-.66, 1.48, .1], small), () => 10],
    [1, mesh(hood, [-.25, 1.4, -.34], [.25, 2.0, .25], hi ? .011 : .016), () => 4], [1, mesh(cowl, [-.28, 1.37, -.18], [.28, 1.57, .15], h), () => 2],
    [2, mesh(bootsT, [-.24, -.03, -.14], [.24, .54, .22], h), (x, y) => (y > .13 ? (x > 0 ? 12 : 15) : (x > 0 ? 13 : 16))], [2, mesh(straps, [-.3, .56, -.2], [.3, 1.46, .2], small)],
    [3, mesh(slacks, [-.32, .4, -.2], [.32, 1.23, .2], h)], [4, mesh(jacket, [-.74, 1.04, -.2], [.74, 1.53, .2], h)],
  ] : null, parts = L || [
    [0, mesh(body, [-.8, .05, -.2], [.8, 1.95, .22], h)],
    [1, mesh(helmet, [-.27, 1.44, -.27], [.27, 2.0, .27], hi ? .0105 : .016), () => 4],
    [1, mesh(glove, [.6, 1.24, -.15], [1.0, 1.55, .18], hi ? .0125 : .018), () => 7],
    [1, mesh(glove, [-1.0, 1.24, -.15], [-.6, 1.55, .18], hi ? .0125 : .018), () => 10],
    [2, mesh(boots, [-.24, -.03, -.14], [.24, .36, .22], h), (x, y) => (y > .13 ? (x > 0 ? 12 : 15) : (x > 0 ? 13 : 16))],
    [3, mesh(sole, [-.24, -.03, -.14], [.24, .06, .22], .011), (x) => (x > 0 ? 13 : 16)],
    [3, mesh(cuffT, [.62, 1.3, -.1], [.76, 1.5, .1], .0125), () => 7],
    [3, mesh(cuffT, [-.76, 1.3, -.1], [-.62, 1.5, .1], .0125), () => 10],
    [3, mesh(belt, [-.22, .94, -.18], [.22, 1.09, .18], .0125), () => 0],
    [4, mesh(shorts, [-.32, .55, -.2], [.32, 1.06, .2], h)],
  ];
  const full = isT ? (x, y, z) => min(bodyV(x, y, z), y > 1.45 ? Q.head(x, y, z) : 9) : kind === 'scout' ? (x, y, z) => min(y > 1.05 ? jacket(x, y, z) : slacks(x, y, z), y > 1.36 ? min(hood(x, y, z), cowl(x, y, z), fist(x, y, z)) : 9, y < .55 ? bootsT(x, y, z) : 9)
    : (x, y, z) => min(body(x, y, z), helmet(x, y, z), glove(x, y, z), y < 1.1 ? min(shorts(x, y, z), boots(x, y, z)) : 9);
  const P = [], N = [], C = [], U = [], SI = [], SW = [], I = [], FU = [], geo = new T.BufferGeometry();
  for (let m = 0; m < 5; m++) {
    const start = I.length;
    parts.filter((p) => p[0] === m).forEach(([, g, fix, tag]) => {
      const o = P.length / 3;
      for (let i = 0; i < g.P.length; i += 3) {
        const x = g.P[i], y = g.P[i + 1], z = g.P[i + 2], nx = g.N[i], ny = g.N[i + 1], nz = g.N[i + 2];
        P.push(x, y, z); N.push(nx, ny, nz);
        let a = 0; for (let s = 1; s <= 4; s++) { const r = s * .017; a += max(0, r - full(x + nx * r, y + ny * r, z + nz * r)) / r / s; }   // oclusión ambiental esculpida en los vértices
        const ao = max(m === 1 ? .55 : .25, 1 - a * .62); if (tag === 'eye') { const r = nz > 0 ? hypot(nx, ny) : 1, e = (a, b) => max(0, min(1, (r - a) / (b - a))), q = e(.2, .3), w = e(.46, .56); C.push(.02 + q * (.42 + w * .8), .02 + q * (.26 + w * .94), .02 + q * (.1 + w * 1.05)); } else if (isT && Q.beast && m !== 1 && !(m === 0 && y > 1.545 && abs(x) < .12)) { const fu = beastFur(x, y, z, m), q = min(1, fu * 2), in_ = m === 3 && ny < -.55 && z > .06 && y < 1.68, ex = m === 3 ? max(0, 1 - hypot((abs(x) - .072) / .05, (y - 1.775) / .032)) : 0, k = ao * ao * (z > .1 ? 1 - min(1, ex * 2) * .94 : 1); FU.push(fu); in_ ? C.push(.2 * k, .025 * k, .03 * k) : C.push(k * (1 - q * .95), k * (.96 - q * .915), k * (.88 - q * .84)); }
        else if (isT && !Q.raw && m !== 1 && !(m === 0 && y > 1.545 && abs(x) < .1)) { const k = ao * (.9 + .1 * Math.sin(x * 31 + y * 23) * Math.sin(z * 27 - y * 17)), rd = max(0, Math.sin(y * 19 + x * 5)) * .1; C.push(k, k * (.94 - rd), k * (.9 - rd)); }      // piel: manchas y rojeces
        else if (isT && m === 1) { const k = max(.3, ao); C.push(k, k * .95, k * .86); }
        else if (isT && m === 0) {                                        // fibras: vetas claras a lo largo de cada músculo
          if (y > 1.545 && abs(x) < .1) { const bone = hypot(x, z + .01) < .02; C.push(...(bone ? [1.3, 1.6, 1.5] : [.5, .02, .03])); } else {
          const arm = abs(x) > .2 && y > 1.25, v = arm ? Math.atan2(z, y - 1.4) * 11 + x * 6 : y < .92 ? Math.atan2(z, abs(x) - .11) * 11 + y * 5 : Math.atan2(z, x) * 26 + y * 11 * Math.sign(x || 1), f = Math.pow(.5 + .5 * Math.sin(v), 3);
          C.push(ao * (.62 + f * .5), ao * (.2 + f * .62), ao * (.15 + f * .5)); }
        } else if (isT) { const h = abs(x), e = max(0, 1 - hypot((h - .058) / .046, (y - HEAD[1] - .032) / .038)), k = ao * ao * (z > .1 ? 1 - min(1, e * 2.2) * .93 : 1); const mu = min(1, max(0, (-.005 - z + (y - 1.7) * .12) / .035)), f = .45 + .55 * Math.pow(.5 + .5 * Math.sin(Math.atan2(x, y - 1.5) * 30), 2); C.push(k * (1 - mu * .3), k * (.97 - mu * (.97 - f * .3)), k * (.9 - mu * (.9 - f * .22))); }   // cuencas negras
        else C.push(ao, ao, ao);
        if (FU.length < C.length / 3) FU.push(0);
        U.push((Math.atan2(z, abs(x) - .11) / (Math.PI * 2) + 1) % 1, (y - .6) / .45);
        const w = weights(x, y, z, fix ? fix(x, y, z) : null);
        if (isT && m === 0) w.forEach((e) => { if (e[0] === 4) e[0] = 3; });       // el cuello no tira de la cabeza
        for (let c = 0; c < 4; c++) { SI.push(w[c] ? w[c][0] : 0); SW.push(w[c] ? w[c][1] : 0); }
      }
      g.I.forEach((v) => I.push(v + o));
    });
    geo.addGroup(start, I.length - start, m);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4));
  geo.setIndex(I); if (Q && Q.beast) geo.setAttribute('fur', new T.Float32BufferAttribute(FU, 1));
  return (cache[kind] = geo);
}

// cara: casquete suave con la foto, encajado en el hueco del casco
export function faceGeometry(T) {
  const g = new T.CircleGeometry(.186, 48, 0, Math.PI * 2), rg = new T.RingGeometry(0, .186, 48, 8); g.dispose();
  const p = rg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x, y * 1.06, .172 - (x * x * 2.3 + y * y * .9)); }
  rg.computeVertexNormals(); return rg;
}

export function faceTexture(name, img, tex) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#e9b890'; g.fillRect(0, 0, 512, 512);
  let skin = '#d9a077';
  if (img) {
    const s = Math.min(img.width, img.height); g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 512, 512);
    try {                                          // el cuerpo toma el tono de la piel de la foto (si parece piel)
      const d = g.getImageData(176, 230, 160, 110).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i += 16) { a[0] += d[i]; a[1] += d[i + 1]; a[2] += d[i + 2]; }
      const [r, gg, b] = a.map((v) => v / (d.length / 16)); if (r > gg * 1.06 && gg > b * 1.02 && r > 60 && r < b * 3) skin = `rgb(${r * .85 + 22 | 0},${gg * .85 + 16 | 0},${b * .85 + 12 | 0})`;
    } catch (e) { /* lienzo no legible */ }
  } else { g.font = '390px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emojiFor(name), 256, 284); }
  const v = g.createRadialGradient(256, 256, 170, 256, 256, 262); v.addColorStop(0, 'rgba(20,6,4,0)'); v.addColorStop(1, 'rgba(20,6,4,.6)'); g.fillStyle = v; g.fillRect(0, 0, 512, 512);   // sombra del casco
  return { map: tex(c), skin };
}

// ---- poses. Direcciones en el espacio del personaje: mira a +z, su izquierda es +x ----
// [altura, pegado al suelo, cadera(3), tronco(3), pecho(3), brazoIzq(6), brazoDcho(6), piernaIzq(6), piernaDcha(6), pies(2)]
const V = (y, g, hip, sp, ch, aL, aR, lL, lR, ft = [0, 0]) => Float32Array.from([y, g, ...hip, ...sp, ...ch, ...aL, ...aR, ...lL, ...lR, ...ft]);
export const POSE = {
  sit: V(-.425, 0, [.12, 0, 0], [.3, 0, 0], [.3, 0, 0], [.3, -.72, .62, -.28, -.42, .86], [-.3, -.72, .62, .28, -.42, .86], [.3, .02, 1, .02, -1, .02], [-.3, .02, 1, -.02, -1, .02]),
  ready: V(-.425, 0, [.05, 0, 0], [.14, 0, 0], [.1, 0, 0], [.34, -.86, .4, -.42, .3, .85], [-.34, -.86, .4, .42, .3, .85], [.34, .02, 1, .04, -1, .04], [-.34, .02, 1, -.04, -1, .04]),
  guard: V(0, 1, [.06, -.3, 0], [.08, -.1, 0], [.1, -.1, 0], [.25, -.75, .55, -.25, .85, .5], [-.3, -.85, .3, .2, .9, .42], [.12, -.95, .32, .02, -1, -.12], [-.2, -.95, -.1, -.08, -.95, -.32]),
  crouch: V(0, 1, [.55, 0, 0], [.3, 0, 0], [.15, 0, 0], [.4, -.45, -.8, .15, -.5, -.85], [-.4, -.45, -.8, -.15, -.5, -.85], [.25, -.45, .86, .05, -.75, -.66], [-.25, -.62, .72, -.05, -.6, -.8], [.1, .5]),
  leap: V(0, 0, [-.05, -.35, .06], [-.12, -.35, 0], [-.18, -.45, 0], [.12, .12, 1, -.05, .3, .95], [-.72, .3, -.62, .1, .62, -.45], [.12, .12, 1, .02, -.86, -.5], [-.2, -.72, -.68, -.05, -.25, -.97], [.5, .9]),
  freeze: V(0, 0, [.05, -.12, .04], [0, -.15, 0], [0, -.28, 0], [.25, -.1, .95, -.25, .55, .8], [-.86, -.1, -.3, .3, .12, .95], [.12, 0, 1, .02, -.8, -.6], [-.2, -.72, -.68, -.05, -.25, -.97], [.5, .9]),
  strike: V(0, 0, [.18, .4, 0], [.15, .3, 0], [.1, .38, 0], [.55, -.6, -.35, -.1, .5, .8], [-.05, .02, 1, .12, .0, 1], [.15, -.45, .85, .02, -.75, -.7], [-.15, -.8, -.6, -.03, -.2, -.98], [.4, .9]),
  hit: V(0, 0, [-.25, .2, .1], [-.35, .3, 0], [-.4, .35, .1], [.75, .25, .55, .35, .55, .7], [-.8, .1, .5, -.4, .4, .75], [.2, -.25, .95, .05, -.55, .8], [-.22, -.5, .82, -.05, -.45, .85], [.4, .4]),
  down: V(0, 0, [0, 0, 0], [.12, .1, 0], [.15, .1, 0], [.95, -.1, -.12, .8, .3, -.1], [-.9, .25, -.12, -.6, .7, -.1], [.3, -.85, .42, .05, -.85, -.5], [-.25, -1, .05, -.1, -1, .05], [.5, .5]),
  land: V(0, 1, [.5, 0, 0], [.4, 0, 0], [.3, 0, 0], [.75, -.1, -.6, .35, .1, -.9], [-.2, -.85, .5, .0, -1, .2], [.45, -.05, .9, .1, -.95, -.1], [-.4, -.78, .4, -.1, -.3, -.95], [0, .9]),
  fly: V(0, 0, [.12, 0, 0], [-.05, 0, 0], [-.22, 0, 0], [.5, -.62, -.42, .12, -.62, .72], [-.5, -.62, -.42, -.12, -.62, .72], [.18, -.5, .82, .04, -.55, -.85], [-.2, -.95, -.3, -.05, -.62, -.8], [.6, .8]),
  // duelo a espada: estocada, parada con el peso atrás, tajo desde arriba, bloqueo de rodillas, barrido bajo y salto atrás
  duelo1: V(0, 1, [.22, .3, 0], [.12, .18, 0], [0, -.12, 0], [.3, -.2, .93, -.3, .32, .9], [-.3, -.12, .95, .28, .26, .92], [.24, -.6, .77, .04, -1, -.12], [-.3, -.7, -.65, -.06, -.52, -.85], [0, .55]),
  duelo2: V(0, 1, [-.14, -.25, 0], [-.06, -.12, 0], [.06, .12, 0], [.4, .05, .9, -.38, .5, .78], [-.38, -.15, .92, .3, .55, .78], [.3, -.86, .42, .06, -.97, -.25], [-.36, -.66, -.45, -.1, -.85, -.5], [0, .3]),
  duelo3: V(0, 0, [.35, 0, .06], [.22, 0, 0], [-.15, 0, 0], [.25, .72, .65, -.12, .4, .9], [-.25, .78, .58, .12, .45, .88], [.22, -.1, .97, .06, -.9, -.42], [-.18, -.72, -.67, -.05, -.25, -.97], [.6, .9]),
  duelo4: V(0, 1, [.02, .1, 0], [-.06, 0, 0], [-.28, 0, 0], [.55, .66, .5, -.4, .72, .55], [-.55, .66, .5, .4, .72, .55], [.3, -.32, .9, .06, -1, -.08], [-.28, -.93, .22, -.06, -.12, -1], [0, .75]),
  duelo5: V(0, 1, [.55, .45, 0], [.28, .25, 0], [-.25, -.4, 0], [.1, -.5, .86, -.4, -.2, .9], [-.66, -.5, .55, .1, -.2, .97], [.5, -.45, .74, .1, -1, -.12], [-.6, -.5, -.62, -.22, -.55, -.8], [0, .6]),
  duelo6: V(0, 0, [-.12, .25, .12], [-.08, .12, 0], [.05, .1, 0], [.4, -.25, .88, -.35, .3, .88], [-.62, .1, .78, .2, .5, .84], [.3, .05, .95, .1, -.75, .35], [-.28, -.35, .9, -.06, -.85, -.5], [.8, .8]),
  // esgrima del adarve (los brazos los lleva duelo.js con sus manos calculadas; aquí mandan tronco y piernas)
  carga: V(0, 1, [-.02, -.75, 0], [.02, -.35, 0], [.0, -.45, 0], [.35, -.35, .8, -.2, .25, .9], [-.75, .4, -.45, .1, .8, -.5], [.35, -.86, .5, .06, -1, -.1], [-.42, -.72, -.2, -.12, -.8, -.6], [0, .35]),
  cargaI: V(0, 1, [.12, .7, 0], [.08, .35, 0], [.05, .5, 0], [.6, -.6, -.3, .2, -.5, .7], [.25, -.2, .9, .75, .1, .4], [.3, -.8, .5, .05, -1, -.1], [-.4, -.75, -.35, -.1, -.8, -.6], [0, .4]),
  fondo: V(0, 1, [.3, .55, 0], [.16, .28, 0], [.02, .12, 0], [.6, -.35, -.6, .5, .1, -.8], [-.1, 0, 1, .1, .02, 1], [.22, -.42, .9, .02, -1, .02], [-.32, -.62, -.8, -.08, -.6, -.82], [0, .7]),
  traba: V(0, 1, [.2, .12, 0], [.14, .05, 0], [.02, 0, 0], [.4, -.3, .85, -.4, .4, .8], [-.4, -.3, .85, .4, .4, .8], [.26, -.66, .7, .05, -1, -.15], [-.3, -.68, -.65, -.06, -.62, -.78], [0, .65]),
  frena: V(0, 1, [.5, -.35, 0], [.26, -.15, 0], [-.18, -.2, 0], [.5, -.75, .3, .1, -.8, .5], [-.8, -.1, -.5, -.6, .2, -.7], [.62, -.38, .72, .3, -.9, .2], [-.5, -.42, -.35, -.3, -.55, -.8], [.1, .7]),
  patada: V(.04, 0, [-.3, .5, .28], [-.12, .2, .1], [.1, .1, 0], [.8, -.2, .3, .3, .3, .8], [-.8, -.1, -.4, -.5, .4, -.5], [.05, -1, -.12, .02, -.9, -.35], [-.12, .12, 1, -.04, .06, 1], [.1, -.4]),
  rueda: V(0, 0, [.5, 0, 0], [.6, 0, 0], [.5, 0, 0], [.3, -.6, .7, -.2, -.2, .9], [-.3, -.6, .7, .2, -.2, .9], [.2, .1, .95, .05, -.9, -.3], [-.2, .05, .95, -.05, -.85, -.4], [.5, .5]),
  perch: V(0, 1, [.42, 0, 0], [.2, 0, 0], [.05, 0, 0], [.42, -.85, .1, -.1, -.5, .85], [-.42, -.85, .1, .1, -.5, .85], [.3, -.62, .72, .04, -.82, -.55], [-.32, -.8, .35, -.05, -.72, -.66], [.05, .5]),
  sword: V(0, 1, [.22, 0, 0], [.1, 0, 0], [0, 0, 0], [.72, -.66, -.05, .5, -.55, .6], [-.72, -.66, -.05, -.5, -.55, .6], [.32, -.9, .3, .06, -.95, -.2], [-.32, -.92, -.1, -.06, -.9, -.35], [0, .2]),
  spin: V(0, 0, [0, 0, 0], [-.05, 0, 0], [-.1, 0, 0], [1, .1, .1, 1, .05, .3], [-1, .1, .1, -1, .05, .3], [.1, -1, -.05, .02, -1, -.25], [-.1, -1, .05, -.02, -.95, -.35], [.9, .9]),
  swatA: V(0, 1, [.2, -.5, 0], [.1, -.4, 0], [.1, -.5, 0], [.4, -.9, .2, .1, -.7, .7], [-.95, .35, -.1, -.5, .45, .7], [.2, -.9, .4, .02, -1, -.1], [-.2, -.95, -.2, -.04, -.9, -.4], [0, .3]),
  swatB: V(0, 1, [.25, .4, 0], [.15, .35, 0], [.1, .5, 0], [.5, -.8, -.3, .2, -.8, .5], [.25, .05, .95, .75, .05, .6], [.2, -.9, .4, .02, -1, -.1], [-.2, -.95, -.2, -.04, -.9, -.4], [0, .3]),
  roar: V(0, 1, [-.1, 0, 0], [-.12, 0, 0], [-.2, 0, 0], [.85, -.35, .25, .45, .55, .7], [-.85, -.35, .25, -.45, .55, .7], [.3, -.95, .15, .08, -1, -.05], [-.3, -.95, .15, -.08, -1, -.05]),
  kneel: V(0, 1, [.28, 0, 0], [.2, 0, 0], [.15, 0, 0], [.6, -.8, .2, .1, -.75, .7], [-.6, -.8, .2, -.1, -.75, .7], [.25, -.9, .4, .06, -.12, -1], [-.25, -.9, .4, -.06, -.12, -1], [.8, .8]),
  reach: V(0, 1, [.3, .35, 0], [.15, .3, 0], [.1, .45, 0], [.8, -.6, -.2, .5, -.75, .45], [-.12, -.02, 1, .03, .06, 1], [.35, -.88, .5, .1, -1, -.15], [-.38, -.85, -.35, -.1, -.85, -.55], [0, .4]),
  howl: V(0, 1, [.12, 0, 0], [-.05, 0, 0], [-.22, 0, 0], [.86, -.5, .1, .62, -.45, .65], [-.86, -.5, .1, -.62, -.45, .65], [.42, -.88, .35, .12, -1, -.2], [-.42, -.88, .35, -.12, -1, -.2]),
  hand: V(0, 1, [.25, -.2, 0], [.1, -.2, 0], [.05, -.3, 0], [.75, -.7, .2, .4, -.7, .6], [-.62, -.1, .75, .35, .75, .55], [.4, -.88, .4, .12, -1, -.2], [-.4, -.9, .2, -.12, -1, -.25]),
  limp: V(0, 1, [.1, 0, 0], [.16, 0, 0], [.2, 0, 0], [.34, -.94, .02, .1, -.98, .16], [-.34, -.94, .02, -.1, -.98, .16], [.2, -.94, .26, .08, -.95, -.3], [-.2, -.95, .12, -.08, -.93, -.36], [0, .1]),
  salute: V(0, 1, [0, 0, 0], [-.05, 0, 0], [-.1, .06, 0], [.42, -.78, -.42, -.62, -.12, -.72], [-.62, -.62, .42, .82, .34, .40], [.12, -1, .02, .03, -1, -.04], [-.12, -1, .02, -.03, -1, -.04], [0, 0]),
  slam: V(0, 1, [.75, -.15, 0], [.25, -.1, 0], [.2, -.2, 0], [.7, -.75, .1, .3, -.8, .5], [-.3, -.35, .9, .02, -.32, .95], [.4, -.88, .4, .12, -1, -.2], [-.4, -.9, .2, -.12, -1, -.25]),
  fours: V(-.3, 0, [1.0, 0, 0], [.18, 0, 0], [.1, 0, 0], [.42, -.85, .35, .12, -.95, .25], [-.42, -.85, .35, -.12, -.95, .25], [.28, -.72, .62, .05, -.35, -.95], [-.28, -.72, .62, -.05, -.35, -.95], [.7, .7]),
  cross: V(0, 0, [.1, .5, 0], [.1, .35, 0], [.05, .45, 0], [-.25, -.1, .95, -.75, .1, .65], [.35, -.35, .85, .85, -.2, .5], [.35, -.75, .6, .1, -.9, -.45], [-.4, -.8, -.45, -.12, -.6, -.8], [.1, .5]),
  ready2: V(0, 1, [.3, -.4, 0], [.15, -.25, 0], [.1, -.4, 0], [.35, .55, .75, -.55, .75, .35], [-.75, -.45, -.5, -.5, -.3, -.82], [.55, -.68, .5, .15, -1, -.12], [-.62, -.62, -.3, -.35, -.75, -.6], [0, .35]),
  walkL: V(0, 1, [.12, .1, 0], [.12, 0, 0], [.1, -.15, 0], [.3, -.95, -.35, .05, -.9, .3], [-.3, -.95, .35, -.05, -.8, .6], [.08, -.86, .5, .02, -1, -.05], [-.08, -.95, -.28, -.02, -.85, -.5], [0, .3]),
  walkR: V(0, 1, [.12, -.1, 0], [.12, 0, 0], [.1, .15, 0], [.3, -.95, .35, .05, -.8, .6], [-.3, -.95, -.35, -.05, -.9, .3], [.08, -.95, -.28, .02, -.85, -.5], [-.08, -.86, .5, -.02, -1, -.05], [.3, 0]),
  win0: V(0, 1, [-.06, 0, 0], [-.08, 0, 0], [-.14, 0, 0], [.7, .7, .05, .05, 1, .05], [-.7, .7, .05, -.05, 1, .05], [.24, -.97, .05, .1, -1, -.03], [-.24, -.97, .05, -.1, -1, -.03]),
  win1: V(0, 1, [-.04, .15, .05], [-.06, 0, .05], [-.1, 0, .08], [.55, -.8, .2, -.6, -.55, .4], [-.32, .95, .05, .02, 1, .02], [.22, -.97, .1, .1, -1, -.05], [-.24, -.97, -.03, -.1, -1, -.05]),
  win2: V(0, 1, [0, 0, 0], [-.05, 0, 0], [-.1, 0, 0], [1, .12, .05, -.25, 1, .15], [-1, .12, .05, .25, 1, .15], [.24, -.97, .05, .1, -1, -.03], [-.24, -.97, .05, -.1, -1, -.03]),
};
export const mixPose = (a, b, k, out = new Float32Array(a.length)) => { for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; };

// ---- un boxeador ----
export function makeBoxer(T, geo, mats, faceMat, faceGeo) {     // sin faceMat (titanes) va sin cara
  const root = new T.Group(), pivot = new T.Group();     // pivot: gira a la altura de la cadera (volteretas y caídas)
  root.add(pivot); pivot.position.y = .95; pivot.rotation.order = 'YXZ';
  const inner = new T.Group(); inner.position.y = -.95; pivot.add(inner);
  const bones = J.map(([name, par, x, y, z]) => { const b = new T.Bone(); b.name = name; const q = par < 0 ? [0, 0, 0, 0, 0] : J[par]; b.position.set(x - q[2], y - q[3], z - q[4]); return b; });
  J.forEach(([, par], i) => (par < 0 ? inner : bones[par]).add(bones[i]));
  const m = new T.SkinnedMesh(geo, mats); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; inner.add(m);
  root.updateMatrixWorld(true); m.bind(new T.Skeleton(bones));
  const face = faceMat ? new T.Mesh(faceGeo, faceMat) : new T.Object3D(); face.position.set(0, HEAD[1] - 1.58 - .008, HEAD[2]); bones[4].add(face);
  const B = Object.fromEntries(J.map(([n], i) => [n, bones[i]]));
  const e = new T.Euler(0, 0, 0, 'YXZ'), qs = {}, d = new T.Vector3(), q = new T.Quaternion(), qi = new T.Quaternion(), qc = new T.Quaternion();
  const bind = { L: new T.Vector3(1, 0, 0), R: new T.Vector3(-1, 0, 0), D: new T.Vector3(0, -1, 0) };
  const limb = (a, b, p, i, b0, parentQ) => {   // dos segmentos orientados por dirección
    q.setFromUnitVectors(b0, d.set(p[i], p[i + 1], p[i + 2]).normalize().applyQuaternion(qi.copy(parentQ).invert())); a.quaternion.copy(q);
    qc.copy(parentQ).multiply(q);
    b.quaternion.setFromUnitVectors(b0, d.set(p[i + 3], p[i + 4], p[i + 5]).normalize().applyQuaternion(qi.copy(qc).invert()));
  };
  const hq = new T.Quaternion(), cq = new T.Quaternion(), hp = new T.Vector3(), fw = new T.Vector3(), M = new T.Matrix4(), up = new T.Vector3(), O = new T.Vector3(), pq = new T.Quaternion();
  return {
    root, pivot, inner, bones: B, mesh: m, face,
    pose(p) {
      const eul = (b, i) => b.quaternion.setFromEuler(e.set(p[i], p[i + 1], p[i + 2]));
      const nY = (i) => p[i + 1] / hypot(p[i], p[i + 1], p[i + 2]);
      const foot = min(.42 * nY(23) + .39 * nY(26), .42 * nY(29) + .39 * nY(32));
      B.hips.position.y = .95 + p[0] * (1 - p[1]) + (-.81 - foot) * p[1];
      eul(B.hips, 2); eul(B.spine, 5); eul(B.chest, 8);
      hq.copy(B.hips.quaternion); cq.copy(hq).multiply(B.spine.quaternion).multiply(B.chest.quaternion);
      limb(B.uaL, B.faL, p, 11, bind.L, cq); limb(B.uaR, B.faR, p, 17, bind.R, cq);
      limb(B.thL, B.shL, p, 23, bind.D, hq); B.ftL.quaternion.setFromEuler(e.set(p[35], 0, 0));
      limb(B.thR, B.shR, p, 29, bind.D, hq); B.ftR.quaternion.setFromEuler(e.set(p[36], 0, 0));
    },
    // la cabeza mira hacia delante, pero girada hacia la cámara lo justo para que se reconozca la cara
    look(camPos, w, nod = 0) {
      root.updateMatrixWorld(true);
      B.neck.getWorldPosition(hp); B.neck.getWorldQuaternion(pq);
      pivot.getWorldQuaternion(qc); fw.set(0, -nod, 1).normalize().applyQuaternion(qc); up.set(0, 1, 0).applyQuaternion(qc);
      d.copy(camPos).sub(hp).normalize(); const ang = fw.angleTo(d);
      fw.lerp(d, min(1, w * (ang > 2.6 ? max(0, (3.14 - ang) / .54) : 1))).normalize();
      M.lookAt(fw, O.set(0, 0, 0), up); q.setFromRotationMatrix(M);
      B.head.quaternion.copy(pq.invert().multiply(q));
      B.head.updateMatrixWorld(true);
    },
    fist: (side, out) => B[side > 0 ? 'haL' : 'haR'].localToWorld(out.set(side * .12, 0, 0)),
    headPos: (out) => B.head.localToWorld(out.set(0, .14, 0)),
  };
}
