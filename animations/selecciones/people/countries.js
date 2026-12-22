// Selecciones de verdad: banderas, colores y la ficha de tela de cada equipación (local, Mundial 2026).
// Los escudos son nuestros (parodia de clínica): aquí no hay marcas ni escudos de federaciones.

const TAU = Math.PI * 2;
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const disc = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };

export function star(g, x, y, r, inner = 0.382, rot = -Math.PI / 2, n = 5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}
const bandsH = (g, w, h, cs, ks = cs.map(() => 1)) => { const s = ks.reduce((a, b) => a + b, 0); let y = 0; cs.forEach((c, i) => { const q = (h * ks[i]) / s; rect(g, c, 0, y, w, q + 0.6); y += q; }); };
const bandsV = (g, w, h, cs, ks = cs.map(() => 1)) => { const s = ks.reduce((a, b) => a + b, 0); let x = 0; cs.forEach((c, i) => { const q = (w * ks[i]) / s; rect(g, c, x, 0, q + 0.6, h); x += q; }); };

function sun(g, x, y, r, c = '#f6b40e', dark = '#85340a') {   // sol de Mayo: 16 rectos y 16 ondulados
  g.fillStyle = c;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU, b = 0.075, wav = i % 2;
    g.beginPath(); g.moveTo(x + Math.cos(a - b) * r * 0.98, y + Math.sin(a - b) * r * 0.98);
    if (wav) {
      g.quadraticCurveTo(x + Math.cos(a + 0.11) * r * 1.5, y + Math.sin(a + 0.11) * r * 1.5, x + Math.cos(a) * r * 2.25, y + Math.sin(a) * r * 2.25);
      g.quadraticCurveTo(x + Math.cos(a + 0.16) * r * 1.5, y + Math.sin(a + 0.16) * r * 1.5, x + Math.cos(a + b) * r * 0.98, y + Math.sin(a + b) * r * 0.98);
    } else { g.lineTo(x + Math.cos(a) * r * 2.45, y + Math.sin(a) * r * 2.45); g.lineTo(x + Math.cos(a + b) * r * 0.98, y + Math.sin(a + b) * r * 0.98); }
    g.fill();
  }
  disc(g, c, x, y, r); g.lineWidth = r * 0.07; g.strokeStyle = dark; g.beginPath(); g.arc(x, y, r * 0.96, 0, TAU); g.stroke();
  g.fillStyle = dark; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r * 0.34, y - r * 0.16, r * 0.13, r * 0.08, 0, 0, TAU); g.fill(); }
  g.beginPath(); g.arc(x, y + r * 0.2, r * 0.3, 0.25, Math.PI - 0.25); g.stroke();
}
function shieldPath(g, x, y, w, h) {   // escudo español: recto arriba, redondo abajo
  g.beginPath(); g.moveTo(x - w / 2, y - h / 2); g.lineTo(x + w / 2, y - h / 2); g.lineTo(x + w / 2, y + h * 0.12);
  g.bezierCurveTo(x + w / 2, y + h * 0.42, x + w * 0.2, y + h * 0.5, x, y + h / 2); g.bezierCurveTo(x - w * 0.2, y + h * 0.5, x - w / 2, y + h * 0.42, x - w / 2, y + h * 0.12); g.closePath();
}
function crown(g, x, y, w, c = '#c8a02c') {
  poly(g, c, [[x - w / 2, y], [x - w * 0.62, y - w * 0.42], [x - w * 0.3, y - w * 0.22], [x, y - w * 0.58], [x + w * 0.3, y - w * 0.22], [x + w * 0.62, y - w * 0.42], [x + w / 2, y]]);
}

const F = {
  es(g, w, h) {
    bandsH(g, w, h, ['#aa151b', '#f1bf00', '#aa151b'], [1, 2, 1]);
    const x = w * 0.335, y = h * 0.52, s = h * 0.27;
    for (const k of [-1, 1]) { rect(g, '#e9e9e9', x + k * s * 0.72 - s * 0.07, y - s * 0.42, s * 0.14, s * 0.92); rect(g, '#c8a02c', x + k * s * 0.72 - s * 0.12, y - s * 0.52, s * 0.24, s * 0.12); rect(g, '#aa151b', x + k * s * 0.72 - s * 0.13, y - s * 0.02, s * 0.26, s * 0.14); }
    g.save(); shieldPath(g, x, y, s, s * 1.2); g.clip();
    rect(g, '#aa151b', x - s, y - s, s, s); rect(g, '#f4f1e8', x, y - s, s, s); rect(g, '#f1bf00', x - s, y, s, s); rect(g, '#aa151b', x, y, s, s);
    for (let i = 0; i < 4; i++) rect(g, '#aa151b', x - s * 0.45 + i * s * 0.12, y, s * 0.06, s);
    rect(g, '#d8b13a', x - s * 0.34, y - s * 0.44, s * 0.18, s * 0.28); disc(g, '#8b3a78', x + s * 0.24, y - s * 0.28, s * 0.11);
    g.strokeStyle = '#f1bf00'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(x, y + s * 0.02); g.lineTo(x + s * 0.5, y + s * 0.5); g.moveTo(x + s * 0.5, y); g.lineTo(x, y + s * 0.5); g.stroke();
    g.restore(); disc(g, '#1d3f94', x, y, s * 0.1); crown(g, x, y - s * 0.62, s * 0.5);
  },
  ar(g, w, h) { bandsH(g, w, h, ['#74acdf', '#fff', '#74acdf']); sun(g, w / 2, h / 2, h * 0.062); },
  br(g, w, h) {
    rect(g, '#009739', 0, 0, w, h); poly(g, '#fedd00', [[w * 0.085, h / 2], [w / 2, h * 0.12], [w * 0.915, h / 2], [w / 2, h * 0.88]]);
    const r = h * 0.25, x = w / 2, y = h / 2; disc(g, '#012169', x, y, r);
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.17; g.beginPath(); g.arc(x - r * 0.35, y + r * 2.05, r * 2.2, 0, TAU); g.stroke();
    g.fillStyle = '#fff'; [[-0.1, 0.45, 0.07], [0.1, 0.62, 0.05], [0.42, 0.42, 0.07], [0.3, 0.2, 0.05], [0.55, 0.62, 0.05], [-0.4, 0.4, 0.06], [-0.55, 0.15, 0.05], [0.1, 0.32, 0.04], [0.2, -0.45, 0.06], [-0.2, 0.75, 0.04], [0.68, 0.25, 0.04]].forEach(([a, b, q]) => { star(g, x + a * r, y + b * r, q * r); g.fill(); });
    g.restore();
  },
  fr(g, w, h) { bandsV(g, w, h, ['#002654', '#fff', '#ce1126']); },
  pt(g, w, h) {
    rect(g, '#046a38', 0, 0, w * 0.4 + 1, h); rect(g, '#da291c', w * 0.4, 0, w * 0.6, h);
    const x = w * 0.4, y = h / 2, r = h * 0.24; g.strokeStyle = '#ffe900'; g.lineWidth = r * 0.17;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = r * 0.11;
    g.beginPath(); g.ellipse(x, y, r * 0.42, r, 0, 0, TAU); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x - r * 0.85, y - r * 0.5); g.lineTo(x + r * 0.85, y + r * 0.5); g.stroke();
    g.fillStyle = '#fff'; shieldPath(g, x, y, r * 1.16, r * 1.4); g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = '#da291c'; g.stroke();
    for (const [a, b] of [[0, -0.3], [-0.26, 0], [0, 0], [0.26, 0], [0, 0.3]]) rect(g, '#003da5', x + a * r - r * 0.08, y + b * r - r * 0.1, r * 0.16, r * 0.2);
  },
  en(g, w, h) { rect(g, '#fff', 0, 0, w, h); rect(g, '#ce1124', w / 2 - h * 0.1, 0, h * 0.2, h); rect(g, '#ce1124', 0, h * 0.4, w, h * 0.2); },
  de(g, w, h) { bandsH(g, w, h, ['#111', '#dd0000', '#ffce00']); },
  it(g, w, h) { bandsV(g, w, h, ['#008c45', '#f4f5f0', '#cd212a']); },
  nl(g, w, h) { bandsH(g, w, h, ['#ae1c28', '#fff', '#21468b']); },
  hr(g, w, h) {
    bandsH(g, w, h, ['#ff0000', '#fff', '#171796']); const x = w / 2, y = h * 0.52, s = h * 0.42;
    g.save(); shieldPath(g, x, y, s * 0.9, s); g.clip(); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) rect(g, (i + j) % 2 ? '#fff' : '#e00', x - s * 0.45 + i * s * 0.18, y - s * 0.5 + j * s * 0.2, s * 0.18 + 0.5, s * 0.2 + 0.5); g.restore();
    ['#5aa3dc', '#171796', '#5aa3dc', '#171796', '#5aa3dc'].forEach((c, i) => { const q = s * 0.2, cx = x + (i - 2) * q, cy = y - s * 0.6 + Math.abs(i - 2) * s * 0.03; poly(g, c, [[cx - q / 2, cy - q * 0.6], [cx, cy - q], [cx + q / 2, cy - q * 0.6], [cx + q / 2, cy + q * 0.4], [cx - q / 2, cy + q * 0.4]]); });
  },
  uy(g, w, h) { for (let i = 0; i < 9; i++) rect(g, i % 2 ? '#0038a8' : '#fff', 0, (i * h) / 9, w, h / 9 + 0.6); rect(g, '#fff', 0, 0, w * 0.37, (h * 5) / 9); sun(g, w * 0.185, h * 0.278, h * 0.088, '#fcd116', '#6b3a00'); },
  mx(g, w, h) {
    bandsV(g, w, h, ['#006341', '#fff', '#c8102e']); const x = w / 2, y = h / 2, s = h * 0.15;
    g.strokeStyle = '#5b8a2b'; g.lineWidth = s * 0.16; g.beginPath(); g.arc(x, y + s * 0.15, s * 1.05, 0.35, Math.PI - 0.35); g.stroke();
    g.fillStyle = '#7a4a1e'; g.beginPath(); g.moveTo(x - s * 0.9, y - s * 0.5); g.quadraticCurveTo(x - s * 0.2, y - s * 1.3, x + s * 0.25, y - s * 0.75); g.lineTo(x + s * 0.7, y - s * 0.6); g.lineTo(x + s * 0.3, y - s * 0.4); g.quadraticCurveTo(x + s * 0.7, y + s * 0.2, x + s * 0.1, y + s * 0.6); g.quadraticCurveTo(x - s * 0.8, y + s * 0.5, x - s * 0.9, y - s * 0.5); g.fill();
    g.fillStyle = '#3f7d2a'; g.beginPath(); g.ellipse(x, y + s * 0.78, s * 0.5, s * 0.2, 0, 0, TAU); g.fill();
    g.strokeStyle = '#4f9a3a'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(x + s * 0.62, y - s * 0.55); g.quadraticCurveTo(x + s * 1.1, y - s * 0.1, x + s * 0.6, y + s * 0.15); g.stroke();
  },
  jp(g, w, h) { rect(g, '#fff', 0, 0, w, h); disc(g, '#bc002d', w / 2, h / 2, h * 0.3); },
  ma(g, w, h) {
    rect(g, '#c1272d', 0, 0, w, h); const x = w / 2, y = h * 0.52, r = h * 0.29; g.strokeStyle = '#006233'; g.lineWidth = h * 0.045; g.lineJoin = 'miter'; g.beginPath();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * TAU) / 5; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke();
  },
  co(g, w, h) { bandsH(g, w, h, ['#ffcd00', '#003087', '#c8102e'], [2, 1, 1]); },
  sc(g, w, h) { rect(g, '#005eb8', 0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = h * 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); },
  no(g, w, h) { rect(g, '#ba0c2f', 0, 0, w, h); const u = w / 22, v = h / 16; rect(g, '#fff', 6 * u, 0, 4 * u, h); rect(g, '#fff', 0, 6 * v, w, 4 * v); rect(g, '#00205b', 7 * u, 0, 2 * u, h); rect(g, '#00205b', 0, 7 * v, w, 2 * v); },
  pl(g, w, h) { bandsH(g, w, h, ['#fff', '#dc143c']); },
};
const flagFn = (id) => (ctx, x, y, w, h) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); F[id](ctx, w, h); ctx.restore(); };

// kit: base/sleeve/side = telas · pat = dibujo de la tela (ver kits.js) · collar = [forma, color, filo, interior] · cuff = [color, filo]
//      tape = cinta de los hombros [fondo, hilo] · num = [relleno, contorno, ancho de letra, peso, línea interior] · shorts/socks = [tela, ribete, filo]
const C = [
  { id: 'es', name: 'España', tv: 'ESP', adj: 'española', stars: 2, led: ['#c8102e', '#ffc400', '#0b1b4d'],
    crest: ['syringe', '#b3122a', '#ffc400', '#0d1c4e', 'R.F.E.L.'], fed: 'Real Federación Española de Lesionados', neck: 'ESPAÑA',
    kit: { base: '#b90f2a', sleeve: '#0f1b45', side: '#0f1b45', pat: 'pin', ink: '#f7c21c', collar: ['round', '#0f1b45', '#f7c21c', '#0a1433'], cuff: ['#b90f2a', '#f7c21c'], tape: ['#b90f2a', '#f7c21c'], num: ['#ffd23c', '#7d0a1b', 'condensed', 800], shorts: ['#101d4c', '#b90f2a', '#f7c21c'], socks: ['#101d4c', '#b90f2a', '#f7c21c'], boots: '#f7c21c' } },
  { id: 'ar', name: 'Argentina', tv: 'ARG', adj: 'argentina', stars: 3, led: ['#6cb4ee', '#ffffff', '#f6b40e'],
    crest: ['bone', '#6cb4ee', '#ffffff', '#11131c', 'A.F.A.'], fed: 'Asociación de Fisios Argentinos', neck: '1896 PLANTAS',
    kit: { base: '#f7f8fa', sleeve: '#f7f8fa', side: '#f7f8fa', pat: 'albi', ink: '#5aa9e2', ink2: '#2f7fc4', collar: ['round', '#14161f', '#c9a24a', '#0d0f16'], cuff: ['#14161f', '#c9a24a'], tape: ['#14161f', '#c9a24a'], num: ['#14161f', '#ffffff', 'semi-condensed', 800], shorts: ['#14161f', '#5aa9e2', '#ffffff'], socks: ['#f4f5f8', '#14161f', '#5aa9e2'], boots: '#ffffff' } },
  { id: 'br', name: 'Brasil', tv: 'BRA', adj: 'brasileña', stars: 5, led: ['#ffdf00', '#009739', '#1c4fc4'],
    crest: ['crutch', '#0a8f45', '#ffdf00', '#17409c', 'C.B.F.'], fed: 'Confederação Brasileira de Fisioterapia', neck: 'VAI, RODILLA',
    kit: { base: '#ffd91a', sleeve: '#ffd91a', side: '#0c8a45', pat: 'canary', ink: '#e8b900', collar: ['notch', '#0c8a45', '#0a6d37', '#0a6d37'], cuff: ['#0c8a45', '#2bb3a3'], tape: ['#ffd91a', '#0c8a45'], num: ['#0b7a3d', null, 'condensed', 800], shorts: ['#1c49b8', '#ffffff', '#2bb3a3'], socks: ['#f6f7f4', '#0c8a45', '#ffd91a'], boots: '#22c2ad' } },
  { id: 'fr', name: 'Francia', tv: 'FRA', adj: 'francesa', stars: 2, led: ['#1f3fbf', '#ffffff', '#e1142c'],
    crest: ['thermo', '#1b2f9a', '#d98a5b', '#0d1748', 'F.F.F.'], fed: 'Fédération Française de la Fièvre', neck: 'OH LÀ LÀ',
    kit: { base: '#1f3aa8', sleeve: '#1f3aa8', side: '#141f5c', pat: 'gallic', ink: '#111b52', collar: ['polo', '#f5f6fb', '#c96f4a', '#141f5c'], cuff: ['#141f5c', '#c96f4a'], tape: ['#141f5c', '#c96f4a'], num: ['#ffffff', null, 'condensed', 700, '#c96f4a'], shorts: ['#f4f5fa', '#1f3aa8', '#d3162f'], socks: ['#c8142c', '#ffffff', '#1f3aa8'], boots: '#d98a5b' } },
  { id: 'pt', name: 'Portugal', tv: 'POR', adj: 'portuguesa', stars: 0, led: ['#c8102e', '#046a38', '#ffd200'],
    crest: ['icebag', '#b1112a', '#f2c230', '#075b35', 'F.P.F.'], fed: 'Federação Portuguesa de Fracturas', neck: 'SIUUU-TURA',
    kit: { base: '#a80f27', sleeve: '#a80f27', side: '#a80f27', pat: 'waves', ink: '#7a0a1c', collar: ['round', '#0b6b3c', '#e3b341', '#07482a'], cuff: ['#0b6b3c', '#e3b341'], tape: ['#8d0b20', '#e3b341'], num: ['#ffffff', '#d9a62e', 'semi-condensed', 700], shorts: ['#a80f27', '#0b6b3c', '#e3b341'], socks: ['#0b6b3c', '#a80f27', '#e3b341'], boots: '#e3b341' } },
  { id: 'en', name: 'Inglaterra', tv: 'ING', adj: 'inglesa', stars: 1, led: ['#ffffff', '#d3122e', '#1a2a63'],
    crest: ['tea', '#f5f6fa', '#d3122e', '#16224f', 'THE F.A.'], fed: 'The Fractured Association', neck: 'IT’S COMING LAME',
    kit: { base: '#f6f7fa', sleeve: '#f6f7fa', side: '#e9ebf2', pat: 'roses', ink: '#d9dde8', collar: ['vee', '#f6f7fa', '#cf1430', '#17234f'], cuff: ['#cf1430', '#17234f'], tape: ['#f6f7fa', '#cf1430'], num: ['#cf1430', null, 'condensed', 800], shorts: ['#17234f', '#cf1430', '#ffffff'], socks: ['#f6f7fa', '#cf1430', '#17234f'], boots: '#cf1430' } },
  { id: 'de', name: 'Alemania', tv: 'ALE', adj: 'alemana', stars: 4, led: ['#ffffff', '#dd0000', '#ffce00'],
    crest: ['wrench', '#f4f4f2', '#dd0000', '#15151a', 'D.F.B.'], fed: 'Deutsches Fussbruch-Büro', neck: 'KAPUTT',
    kit: { base: '#f8f8f6', sleeve: '#f8f8f6', side: '#f8f8f6', pat: 'chevron', ink: '#15151a', collar: ['vee', '#15151a', '#ffce00', '#15151a'], cuff: ['#15151a', '#dd0000'], tape: ['#15151a', '#ffce00'], num: ['#15151a', null, 'semi-condensed', 800, '#f8f8f6'], shorts: ['#15151a', '#ffffff', '#dd0000'], socks: ['#f8f8f6', '#15151a', '#dd0000'], boots: '#ffce00' } },
  { id: 'it', name: 'Italia', tv: 'ITA', adj: 'italiana', stars: 4, led: ['#1b5fd0', '#ffffff', '#d9b04c'],
    crest: ['pizza', '#1a4fb8', '#dcb455', '#0d2a6b', 'F.I.G.C.'], fed: 'Federazione Italiana Gessi e Cerotti', neck: 'MAMMA MIA',
    kit: { base: '#1c50b4', sleeve: '#1c50b4', side: '#1c50b4', pat: 'laurel', ink: '#143c8f', collar: ['polo', '#1c50b4', '#d9b04c', '#0f2f73'], cuff: ['#143c8f', '#d9b04c'], tape: ['#143c8f', '#d9b04c'], num: ['#ffffff', '#d9b04c', 'condensed', 700], shorts: ['#f6f7fa', '#1c50b4', '#d9b04c'], socks: ['#1c50b4', '#d9b04c', '#ffffff'], boots: '#d9b04c' } },
  { id: 'nl', name: 'Países Bajos', tv: 'PBA', adj: 'neerlandesa', stars: 0, led: ['#ff6a13', '#ffffff', '#15151a'],
    crest: ['tulip', '#f36a12', '#ffffff', '#15151a', 'K.N.V.B.'], fed: 'Koninklijke Noodhulp Voor Benen', neck: 'NARANJITO',
    kit: { base: '#f8620c', sleeve: '#f8620c', side: '#15151a', pat: 'plain', ink: '#e25200', collar: ['notch', '#15151a', '#f8620c', '#15151a'], cuff: ['#15151a', '#f8620c'], tape: ['#f8620c', '#15151a'], num: ['#15151a', null, 'semi-condensed', 700], shorts: ['#f8620c', '#15151a', '#15151a'], socks: ['#f8620c', '#15151a', '#ffffff'], boots: '#15151a' } },
  { id: 'hr', name: 'Croacia', tv: 'CRO', adj: 'croata', stars: 0, led: ['#e3122b', '#ffffff', '#1f3aa8'],
    crest: ['chess', '#e3122b', '#ffffff', '#1b2f86', 'H.N.S.'], fed: 'Hospital Nacional del Sóleo', neck: 'JAQUE MATE',
    kit: { base: '#f8f8fa', sleeve: '#f8f8fa', side: '#f8f8fa', pat: 'checks', ink: '#dc1530', collar: ['round', '#1f3390', '#dc1530', '#141f5c'], cuff: ['#1f3390', '#dc1530'], tape: ['#f8f8fa', '#1f3390'], num: ['#1f3390', '#ffffff', 'condensed', 800], shorts: ['#f8f8fa', '#dc1530', '#1f3390'], socks: ['#1f3390', '#dc1530', '#ffffff'], boots: '#dc1530' } },
  { id: 'uy', name: 'Uruguay', tv: 'URU', adj: 'uruguaya', stars: 4, led: ['#6fbfeb', '#ffffff', '#15151a'],
    crest: ['mate', '#6fbfeb', '#ffffff', '#14161f', 'A.U.F.'], fed: 'Asociación Uruguaya de Fisuras', neck: 'GARRA Y GASA',
    kit: { base: '#74bfe8', sleeve: '#74bfe8', side: '#74bfe8', pat: 'plain', ink: '#5fb0dd', collar: ['polo', '#15161d', '#ffffff', '#15161d'], cuff: ['#15161d', '#ffffff'], tape: ['#74bfe8', '#ffffff'], num: ['#15161d', null, 'condensed', 700], shorts: ['#15161d', '#74bfe8', '#ffffff'], socks: ['#15161d', '#74bfe8', '#ffffff'], boots: '#74bfe8' } },
  { id: 'mx', name: 'México', tv: 'MEX', adj: 'mexicana', stars: 0, led: ['#0a7a4b', '#ffffff', '#d3122e'],
    crest: ['cactus', '#0a6b43', '#ffffff', '#c1142c', 'F.M.F.'], fed: 'Federación Mexicana del Fémur', neck: 'SOMOS MÁRTIRES',
    kit: { base: '#0a7347', sleeve: '#0a7347', side: '#0a7347', pat: 'aztec', ink: '#064d30', collar: ['round', '#f5f6f2', '#c8142e', '#064d30'], cuff: ['#c8142e', '#f5f6f2'], tape: ['#f5f6f2', '#c8142e'], num: ['#ffffff', '#c8142e', 'semi-condensed', 800], shorts: ['#f5f6f2', '#0a7347', '#c8142e'], socks: ['#c8142e', '#0a7347', '#ffffff'], boots: '#ffffff' } },
  { id: 'jp', name: 'Japón', tv: 'JPN', adj: 'japonesa', stars: 0, led: ['#1f3fb0', '#ffffff', '#e0122e'],
    crest: ['sushi', '#1a2f8f', '#ffffff', '#c3102c', 'J.F.A.'], fed: 'Japan Fisio Association', neck: 'GAMBARE',
    kit: { base: '#1b2f8c', sleeve: '#1b2f8c', side: '#152470', pat: 'haze', ink: '#9fb4cf', collar: ['round', '#152470', '#e8ebf2', '#0e1a54'], cuff: ['#152470', '#e0122e'], tape: ['#152470', '#c5d2e2'], num: ['#ffffff', null, 'normal', 700, '#1b2f8c'], shorts: ['#f5f6fa', '#1b2f8c', '#e0122e'], socks: ['#1b2f8c', '#ffffff', '#e0122e'], boots: '#e0122e' } },
  { id: 'ma', name: 'Marruecos', tv: 'MAR', adj: 'marroquí', stars: 0, led: ['#c1272d', '#0b8a4b', '#ffffff'],
    crest: ['tagine', '#a8152a', '#e4c26a', '#0a6137', 'F.R.M.F.'], fed: 'Federación Real de Meniscos Fatigados', neck: 'DIMA AGUJETAS',
    kit: { base: '#a01327', sleeve: '#a01327', side: '#a01327', pat: 'zellige', ink: '#0c6a3d', collar: ['notch', '#0c6a3d', '#f0ead8', '#08482a'], cuff: ['#0c6a3d', '#f0ead8'], tape: ['#8a0f21', '#0c6a3d'], num: ['#ffffff', '#0c6a3d', 'condensed', 700], shorts: ['#0c6a3d', '#a01327', '#f0ead8'], socks: ['#a01327', '#0c6a3d', '#f0ead8'], boots: '#f0ead8' } },
  { id: 'co', name: 'Colombia', tv: 'COL', adj: 'colombiana', stars: 0, led: ['#ffd400', '#1f3f9f', '#d3122e'],
    crest: ['coffee', '#ffd400', '#c8142e', '#14296b', 'F.C.F.'], fed: 'Federación Colombiana del Fisio', neck: 'QUÉ CHIMBA DE CAÍDA',
    kit: { base: '#ffd31a', sleeve: '#ffd31a', side: '#ffd31a', pat: 'butterfly', ink: '#efb500', collar: ['vee', '#162d78', '#cc1730', '#0e1f56'], cuff: ['#162d78', '#cc1730'], tape: ['#162d78', '#cc1730'], num: ['#162d78', null, 'semi-condensed', 800], shorts: ['#162d78', '#ffd31a', '#cc1730'], socks: ['#cc1730', '#162d78', '#ffd31a'], boots: '#ffd31a' } },
  { id: 'sc', name: 'Escocia', tv: 'ESC', adj: 'escocesa', stars: 0, led: ['#1d3a8a', '#ffffff', '#f2c230'],
    crest: ['bagpipe', '#14245c', '#ffffff', '#5a1f6b', 'S.F.A.'], fed: 'Scottish Falda Association', neck: 'NO SCOTLAND NO PUPA',
    kit: { base: '#142250', sleeve: '#142250', side: '#142250', pat: 'saltire', ink: '#26397c', collar: ['polo', '#142250', '#e9ecf4', '#0c1638'], cuff: ['#0c1638', '#e9ecf4'], tape: ['#0c1638', '#e9ecf4'], num: ['#ffffff', null, 'condensed', 700, '#142250'], shorts: ['#f5f6fa', '#142250', '#f2c230'], socks: ['#142250', '#c8142e', '#ffffff'], boots: '#f2c230' } },
  { id: 'no', name: 'Noruega', tv: 'NOR', adj: 'noruega', stars: 0, led: ['#d0112e', '#ffffff', '#14265e'],
    crest: ['axe', '#c4142f', '#ffffff', '#11214f', 'N.F.F.'], fed: 'Norsk Fysio Forbund', neck: 'VIKINGOS DE BAJA',
    kit: { base: '#c8142f', sleeve: '#c8142f', side: '#c8142f', pat: 'nordic', ink: '#14265e', collar: ['round', '#14265e', '#ffffff', '#0c1840'], cuff: ['#14265e', '#ffffff'], tape: ['#c8142f', '#ffffff'], num: ['#ffffff', '#14265e', 'semi-condensed', 700], shorts: ['#f6f7fa', '#c8142f', '#14265e'], socks: ['#14265e', '#ffffff', '#c8142f'], boots: '#ffffff' } },
  { id: 'pl', name: 'Polonia', tv: 'POL', adj: 'polaca', stars: 0, led: ['#ffffff', '#dc143c', '#9aa4b8'],
    crest: ['pierogi', '#f5f6fa', '#d3122e', '#8a1022', 'P.Z.P.N.'], fed: 'Polski Związek Pierna Nula', neck: 'AJ, KOLANO',
    kit: { base: '#f7f8fb', sleeve: '#f7f8fb', side: '#d0142f', pat: 'plain', ink: '#e4e7ef', collar: ['vee', '#d0142f', '#f7f8fb', '#8a1022'], cuff: ['#d0142f', '#f7f8fb'], tape: ['#f7f8fb', '#d0142f'], num: ['#d0142f', null, 'condensed', 700], shorts: ['#d0142f', '#ffffff', '#ffffff'], socks: ['#f7f8fb', '#d0142f', '#d0142f'], boots: '#d0142f' } },
];
C.forEach((c) => { c.flag = flagFn(c.id); });
export const COUNTRIES = C;

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ALIAS = { holanda: 'nl', 'reino unido': 'en' };
export function countryByName(name) {
  const f = fold(name);
  return C.find((c) => c.id === f || fold(c.name) === f || c.tv.toLowerCase() === f) || C.find((c) => c.id === ALIAS[f]) || null;
}

// n selecciones: España y Argentina siempre (repiten la final); el resto, barajadas con `random` (por defecto Math.random)
export function pickCountries(n, random = Math.random) {
  const rest = C.slice(2);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const list = [C[0], C[1], ...rest], out = [];
  for (let i = 0; i < n; i++) out.push(list[i % list.length]);
  return out;
}

const flags = new Map();
export function flagCanvas(country, w = 96, h = 64) {   // bandera ya pintada (cacheada)
  const k = country.id + w + 'x' + h; if (flags.has(k)) return flags.get(k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; country.flag(c.getContext('2d'), 0, 0, w, h); flags.set(k, c); return c;
}
