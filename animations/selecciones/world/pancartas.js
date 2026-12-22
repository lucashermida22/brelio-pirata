// Dibujos en lienzo del público: tifos, pancartas y la bandera del tiburón. Los chistes salen de las otras animaciones de la web.
const TAU = Math.PI * 2, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

/** Balón clásico de pentágonos: icosaedro truncado proyectado sobre el lienzo. */
export function paintBall(x, cx, cy, r) {
  const F = (1 + Math.sqrt(5)) / 2, N = Math.hypot(1, F), V = [], turn = (a, b, t) => [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)];
  for (const a of [-1, 1]) for (const b of [-F, F]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const P = V.map(([a, b, c]) => { [b, c] = turn(b / N, c / N, Math.atan2(1, F) + .2); [a, c] = turn(a / N, c, .16); return [a, b, c]; });
  const flat = (p) => { const l = Math.hypot(...p), h = Math.hypot(p[0], p[1]), k = p[2] < 0 ? 1.02 / h : 1 / l; return [cx + p[0] * k * r, cy - p[1] * k * r]; }, at = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = '#fff'; x.fill(); x.clip(); x.fillStyle = x.strokeStyle = '#15161c'; x.lineWidth = r * .035; x.lineJoin = 'round';
  P.forEach((p, i) => {
    const near = P.filter((q, j) => j !== i && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1.2);
    for (const q of near) if (p[2] + q[2] > 0) { x.beginPath(); x.moveTo(...flat(p)); x.lineTo(...flat(q)); x.stroke(); }
    if (p[2] < -.3) return; const c = flat(p), k = near.map((q) => flat(at(p, q, .36))).sort((m, n) => Math.atan2(m[1] - c[1], m[0] - c[0]) - Math.atan2(n[1] - c[1], n[0] - c[0]));
    x.beginPath(); k.forEach((m) => x.lineTo(...m)); x.closePath(); x.fill();
  });
  const g = x.createRadialGradient(cx - r * .35, cy - r * .4, r * .2, cx, cy, r); g.addColorStop(0, 'rgba(20,30,70,0)'); g.addColorStop(1, 'rgba(20,30,70,.34)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore();
  x.lineWidth = r * .05; x.strokeStyle = '#15161c'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
}

export function tifoBalon() {    // la ley de toda pachanga; la segunda línea sale al desplegarlo del todo
  const [c, x] = canvas(1536, 768);
  x.fillStyle = '#0a3fb8'; x.fillRect(0, 0, 1536, 768); x.fillStyle = '#ffd21f'; for (let i = 0; i < 24; i++) { x.save(); x.translate(768, 395); x.rotate(i / 24 * TAU); x.beginPath(); x.moveTo(0, 0); x.lineTo(1300, -85); x.lineTo(1300, 85); x.fill(); x.restore(); }
  paintBall(x, 768, 395, 180);
  x.textAlign = 'center'; x.lineJoin = 'round'; x.font = '900 165px system-ui, sans-serif'; x.lineWidth = 32; x.strokeStyle = '#07184a'; x.fillStyle = '#fff';
  for (const [s, y] of [['EL QUE LA TIRA', 180], ['VA A POR ELLA', 720]]) { x.strokeText(s, 768, y, 1440); x.fillText(s, 768, y, 1440); }
  return c;
}

/** ゴ de JoJo a trazos: así no depende de que el ordenador tenga letra japonesa. */
function go(x, X, Y, s, a) {
  x.save(); x.translate(X, Y); x.rotate(a); x.scale(s, s); x.lineJoin = 'miter'; x.beginPath();
  for (const k of [[[-42, -44], [34, -54], [26, 46], [-50, 50], [-46, 26], [4, 24], [10, -30], [-44, -22]], [[42, -72], [54, -76], [60, -46], [50, -44]], [[62, -80], [74, -84], [80, -54], [70, -52]]]) { k.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); }
  x.lineWidth = 14; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#1b0f3a'; x.fill(); x.restore();
}

/** El tiburón de Mati saliendo de la montaña nevada. */
export function tifoTiburon() {
  const [c, x] = canvas(1536, 768), INK = '#0b1024', path = (f) => { x.beginPath(); f(); };
  x.fillStyle = '#ff9d2e'; x.fillRect(0, 0, 1536, 768); x.fillStyle = '#ffd45c'; for (let i = 0; i < 22; i++) { x.save(); x.translate(760, 430); x.rotate(i / 22 * TAU + .07); x.beginPath(); x.moveTo(0, 0); x.lineTo(1300, -92); x.lineTo(1300, 92); x.fill(); x.restore(); }
  // montaña
  path(() => { x.moveTo(-20, 790); x.lineTo(-20, 640); x.lineTo(150, 500); x.lineTo(250, 560); x.lineTo(420, 400); x.lineTo(900, 520); x.lineTo(1080, 590); x.lineTo(1220, 520); x.lineTo(1560, 700); x.lineTo(1560, 790); }); x.fillStyle = '#f4f9ff'; x.fill(); x.lineWidth = 14; x.strokeStyle = INK; x.lineJoin = 'round'; x.stroke();
  x.fillStyle = '#b9d2f2'; for (const p of [[[150, 512], [60, 790], [210, 790], [178, 640], [236, 580]], [[1220, 534], [1130, 790], [1330, 790], [1262, 680], [1330, 620]]]) { path(() => p.forEach((q) => x.lineTo(...q))); x.fill(); }
  // aleta, cuerpo y mandíbula
  path(() => { x.moveTo(500, 330); x.quadraticCurveTo(420, 270, 330, 236); x.quadraticCurveTo(372, 350, 366, 470); x.closePath(); }); x.fillStyle = '#1d2a55'; x.fill(); x.stroke();
  const body = () => { x.moveTo(330, 790); x.bezierCurveTo(330, 520, 430, 290, 690, 236); x.bezierCurveTo(850, 206, 1010, 236, 1112, 318); x.quadraticCurveTo(1128, 352, 1090, 366); x.bezierCurveTo(960, 392, 850, 420, 772, 478); x.quadraticCurveTo(860, 556, 1010, 566); x.quadraticCurveTo(1040, 590, 1008, 618); x.bezierCurveTo(930, 660, 880, 690, 860, 790); x.closePath(); };
  path(body); x.fillStyle = '#1d2a55'; x.fill(); x.save(); x.clip();
  path(() => { x.moveTo(560, 800); x.bezierCurveTo(590, 640, 660, 520, 772, 478); x.lineTo(1120, 520); x.lineTo(1120, 800); }); x.fillStyle = '#f3e6c4'; x.fill();
  path(() => { x.moveTo(772, 478); x.bezierCurveTo(850, 400, 980, 372, 1120, 350); x.lineTo(1120, 384); x.bezierCurveTo(960, 400, 860, 440, 772, 500); }); x.fill();
  x.fillStyle = '#f07a1c'; for (const [X, Y, a, b, r] of [[470, 520, 70, 34, -1], [600, 330, 80, 30, -.5], [430, 680, 50, 30, -1.3], [760, 278, 60, 20, -.15], [560, 440, 46, 24, -.9], [930, 268, 50, 15, .2]]) { x.beginPath(); x.ellipse(X, Y, a, b, r, 0, TAU); x.fill(); }
  x.strokeStyle = INK; x.lineWidth = 11; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(620 - i * 44, 470 + i * 12); x.quadraticCurveTo(570 - i * 44, 540 + i * 12, 584 - i * 44, 610 + i * 12); x.stroke(); }
  x.restore(); path(body); x.lineWidth = 15; x.stroke();
  // boca y dientes
  path(() => { x.moveTo(772, 478); x.bezierCurveTo(850, 420, 960, 392, 1090, 366); x.lineTo(1010, 566); x.quadraticCurveTo(860, 556, 772, 478); }); x.fillStyle = '#a3142a'; x.fill(); x.lineWidth = 10; x.stroke();
  path(() => { x.moveTo(840, 520); x.quadraticCurveTo(930, 470, 1000, 540); x.lineTo(1004, 562); x.quadraticCurveTo(900, 556, 840, 520); }); x.fillStyle = '#ff6f7d'; x.fill();
  x.fillStyle = '#fff'; x.lineWidth = 6; for (let i = 0; i < 8; i++) { const t = i / 8, X = 806 + t * 270, Y = 452 - Math.sin(t * 1.5) * 82, w = 18, h = 34 + 16 * t; path(() => { x.moveTo(X - 2, Y + 5); x.lineTo(X + w + 6, Y + h); x.lineTo(X + w * 2, Y - 9); x.closePath(); }); x.fill(); x.stroke(); }
  for (let i = 0; i < 6; i++) { const X = 830 + i * 29, Y = 519 + Math.sin(i / 6 * 1.6) * 45; path(() => { x.moveTo(X, Y); x.lineTo(X + 20, Y - 38); x.lineTo(X + 30, Y + 7); x.closePath(); }); x.fill(); x.stroke(); }
  // ojo con mala leche
  x.beginPath(); x.ellipse(880, 318, 34, 25, .1, 0, TAU); x.fillStyle = '#ffe14d'; x.fill(); x.lineWidth = 9; x.stroke(); x.beginPath(); x.ellipse(888, 320, 8, 21, .1, 0, TAU); x.fillStyle = INK; x.fill(); x.lineWidth = 17; x.lineCap = 'round'; x.beginPath(); x.moveTo(828, 274); x.lineTo(926, 304); x.stroke(); x.beginPath(); x.arc(1060, 316, 7, 0, TAU); x.fill();
  // nieve que salta
  x.fillStyle = '#fff'; x.lineWidth = 9; for (const [X, Y, r] of [[318, 700, 62], [400, 742, 70], [250, 750, 56], [880, 716, 58], [960, 748, 66], [790, 760, 60], [270, 560, 20], [228, 470, 13], [1130, 640, 20], [1196, 470, 14], [1050, 690, 26]]) { x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); x.stroke(); }
  go(x, 130, 330, 1.25, -.12); go(x, 240, 420, .8, -.06); go(x, 1300, 330, 1.3, .1); go(x, 1420, 450, .9, .16);
  x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = INK; x.fillStyle = '#fff'; x.lineWidth = 32; x.font = '900 138px system-ui, sans-serif'; x.strokeText('SOLO PUEDE QUEDAR UNO…', 768, 168, 1450); x.fillText('SOLO PUEDE QUEDAR UNO…', 768, 168, 1450);
  x.font = '900 160px system-ui, sans-serif'; x.strokeText('¿O NO?', 1240, 708, 540); x.fillStyle = '#ffe14d'; x.fillText('¿O NO?', 1240, 708, 540);
  return c;
}

// ── Pancartas de sábana, pintadas a mano ─────────────────────
/** [texto, tela, pintura, segunda tinta]; las largas van en celdas de 1024×128 (2×5) y las cortas de 512×256 (2×2). */
export const LARGAS = [['ORA ORA ORA', '#f7e04a', '#5a1a9e', '#e0218a'], ['MUDA MUDA MUDA', '#2a1148', '#ffd83a', '#ffd83a'], ['ÁLVARO, BAJA DE LA MOTO', '#f4f1e8', '#c8102e', '#14182b'], ['YO ME OPONGO', '#ffffff', '#111318', '#c8102e'], ['¡VIVAN LOS NOVIOS!', '#fff4f7', '#d6336c', '#b8892b'],
  ['SUPER LIKE AL PORTERO', '#1f6bff', '#ffffff', '#ffe14d'], ['HE VENIDO POR EL PERREO', '#ff3fa4', '#ffffff', '#22053a'], ['PATINETE NO, MOTO SÍ', '#ffd21f', '#14182b', '#c8102e'], ['MAMÁ, SALGO EN LERELIO PICTURES', '#f4f1e8', '#0a3aa8', '#c8102e'], ['DEJAD PASO AL TIBURÓN', '#dff1ff', '#14306e', '#f07a1c']];
export const CORTAS = [['BRUH', '#f4f1e8', '#111318', '#111318'], ['GG EZ', '#0f1420', '#39ff88', '#39ff88'], ['KEKW', '#ffe9a8', '#7a2be0', '#c8102e'], null];
function pancarta(x, X, Y, W, H, [txt, bg, a, b], rnd) {
  x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,255,255'},.05)`; x.fillRect(rnd() * W, 0, 6 + rnd() * 40, H); }   // arrugas de haberla llevado en la mochila
  let s = H * .82; const font = () => { x.font = `900 ${s}px system-ui, sans-serif`; }; font(); const w = x.measureText(txt).width, max = W * .93, sq = Math.min(1, max / w); if (sq < .72) { s *= sq / .72; font(); }
  const ws = [...txt].map((k) => x.measureText(k).width), tot = ws.reduce((p, k) => p + k, 0), k = Math.min(1.25, max / tot); let px = (W - tot * k) / 2, word = 0; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  [...txt].forEach((ch, i) => { if (ch === ' ') word++; const cw = ws[i] * k; x.save(); x.translate(px + cw / 2, H * .53 + (rnd() - .5) * H * .07); x.rotate((rnd() - .5) * .07); x.scale(k, 1 + (rnd() - .5) * .08); x.fillStyle = x.strokeStyle = word % 2 ? b : a; x.lineWidth = s * .035; x.fillText(ch, 0, 0); x.strokeText(ch, 0, 0); if (rnd() < .22 && /[A-ZÁÍÓÚ]/.test(ch)) { x.fillRect((rnd() - .5) * cw * .4, s * .3, s * .035, s * (.05 + rnd() * .16)); } x.restore(); px += cw; });
  x.restore();
}
function aleta(x, X, Y, W, H) {     // negra con la aleta blanca
  x.save(); x.translate(X, Y); x.scale(W / 256, H / 256); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); x.fillStyle = '#08090c'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(62, 178); x.quadraticCurveTo(98, 72, 182, 46); x.quadraticCurveTo(150, 108, 184, 178); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 10; x.lineCap = 'round'; for (const y of [200, 222]) { x.beginPath(); for (let i = 0; i <= 40; i++) x.lineTo(32 + i * 4.8, y + Math.sin(i * .63 + y) * 5); x.stroke(); } x.restore();
}
export function pancartas(cortas, rnd) {
  const W = cortas ? 512 : 1024, H = cortas ? 256 : 128, L = cortas ? CORTAS : LARGAS, [c, x] = canvas(W * 2, H * Math.ceil(L.length / 2));
  L.forEach((p, i) => { const X = (i % 2) * W, Y = (i >> 1) * H; if (p) pancarta(x, X, Y, W, H, p, rnd); else aleta(x, X, Y, W, H); });
  return c;
}
export function banderaAleta() { const [c, x] = canvas(256, 256); aleta(x, 0, 0, 256, 256); return c; }
