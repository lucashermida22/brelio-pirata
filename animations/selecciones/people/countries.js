// Selecciones de verdad: banderas, colores y la ficha de tela de cada equipación (local, Mundial 2026).
// Aquí no hay marcas ni logos de federaciones: los escudos salen de las armas de cada país y las marcas de ropa son de broma.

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

// Ficha de costura (cada pieza se dibuja en corte.js; ninguna selección repite combinación):
//   pat/ink = dibujo de la tela · tela = tejido · collar = [forma, color, filo, interior] · manga = corte de la sisa · hombro, costado, puno, bajo = [tipo, colores…]
//   num = dorsal { c: relleno, borde, linea, pespunte, sombra, fx: acabado, a, b } · marca = [nombre, icono] · parche = [forma, línea, línea, fondo, tinta, borde]
//   etiqueta = [forma, línea, línea] · shorts/socks = [tela, ribete, filo, tipo] · culo = letrero trasero del pantalón · boots = [color, dibujo, segundo color]
// crest = casilla en assets/escudos.webp (ver tools/escudos): las armas de cada país redibujadas con un guiño, no los logos de las federaciones
const C = [
  { id: 'es', name: 'España', tv: 'ESP', adj: 'española', stars: 2, led: ['#c8102e', '#ffc400', '#0b1b4d'], crest: 0, fed: 'Real Federación Española de Liantes', neck: 'PARA LA PACHANGA',
    kit: { base: '#b90f2a', sleeve: '#0f1b45', vivo: '#f7c21c', pat: 'pin', ink: '#f7c21c', tela: 'punto', collar: ['cruzado', '#0f1b45', '#f7c21c', '#0a1433'], manga: 'raglan', hombro: ['vivo', '#f7c21c'], costado: ['malla', '#0f1b45', '#f7c21c'], puno: ['canale', '#b90f2a', '#f7c21c'],
      num: { c: '#ffd23c', borde: '#6d0817', fx: 'llama', a: '#ff8a1f', b: '#e2371a' }, marca: ['Siesta', 'luna'], parche: ['redondo', 'BRUM', 'BRUM', '#14161f', '#ffb52e', '#e2371a'], etiqueta: ['recta', 'TALLA', 'POSTRE'],
      shorts: ['#101d4c', '#b90f2a', '#f7c21c', 'panel'], culo: 'SIESTA FC', socks: ['#101d4c', '#b90f2a', '#f7c21c', 'vuelta'], boots: ['#14161f', 'llama', '#e2571a'] } },
  { id: 'ar', name: 'Argentina', tv: 'ARG', adj: 'argentina', stars: 3, led: ['#6cb4ee', '#ffffff', '#f6b40e'], crest: 1, fed: 'Asociación del Fútbol y el Asado', neck: 'ELIJO CREER, BOLUDO',
    kit: { base: '#f7f8fa', sleeve: '#f7f8fa', vivo: '#8fc4e8', pat: 'albi', ink: '#5aa9e2', ink2: '#2f7fc4', tela: 'pique', collar: ['redondo', '#14161f', '#c9a24a', '#0d0f16'], manga: 'recta', hombro: ['nada'], costado: ['vivo', '#c9a24a', '#8a6a22'], puno: ['fino', '#14161f', '#c9a24a'], bajo: ['curvo'],
      num: { c: '#14161f', borde: '#ffffff', linea: '#d8b04e' }, marca: ['Quilombo', 'remolino'], parche: ['escudo', 'OJO', 'TIBURÓN', '#1d4f86', '#ffffff', '#c9a24a'], etiqueta: ['redonda', 'TALLA', 'CHE'],
      shorts: ['#14161f', '#5aa9e2', '#ffffff', 'doble'], culo: 'ANDÁ PAYÁ', socks: ['#f4f5f8', '#14161f', '#5aa9e2', 'fina'], boots: ['#ffffff', 'bandas', '#5aa9e2'] } },
  { id: 'br', name: 'Brasil', tv: 'BRA', adj: 'brasileña', stars: 5, led: ['#ffdf00', '#009739', '#1c4fc4'], crest: 2, fed: 'Confederação Brasileira da Folga', neck: 'VAI, CANARINHO',
    kit: { base: '#ffd91a', sleeve: '#ffd91a', vivo: '#0c8a45', pat: 'canary', ink: '#e8b900', tela: 'gofre', collar: ['muesca', '#0c8a45', '#1c49b8', '#0a6d37'], manga: 'caida', vivoSisa: '#0c8a45', hombro: ['nada'], costado: ['bajo', '#0c8a45', '#1c49b8'], puno: ['doble', '#0c8a45', '#1c49b8'],
      num: { c: '#0b7a3d', fx: 'degradado', a: '#1c49b8' }, marca: ['Chinelo', 'chancla'], parche: ['sello', 'SIN', 'CONSECUENCIAS', '#1c49b8', '#ffd91a'], etiqueta: ['pico', 'TAMANHO', 'PRAIA'],
      shorts: ['#1c49b8', '#ffffff', '#ffd91a', 'vivo'], culo: 'JOGO BONITO, JOGO TARDE', socks: ['#f6f7f4', '#0c8a45', '#ffd91a', 'raya'], boots: ['#22c2ad', 'ola', '#ffd91a'] } },
  { id: 'fr', name: 'Francia', tv: 'FRA', adj: 'francesa', stars: 2, led: ['#1f3fbf', '#ffffff', '#e1142c'], crest: 3, fed: 'Fédération Française de la Flemme', neck: 'OH LÀ LÀ',
    kit: { base: '#1f3aa8', sleeve: '#1f3aa8', vivo: '#c96f4a', pat: 'gallic', ink: '#111b52', tela: 'raso', collar: ['polo', '#f5f6fb', '#c96f4a', '#141f5c'], manga: 'recta', hombro: ['galon', '#f5f6fb', '#c96f4a', '#141f5c'], costado: ['nada'], puno: ['vuelta', '#f5f6fb', '#c96f4a'],
      num: { c: '#ffffff', borde: '#ffffff', linea: '#c96f4a' }, marca: ['Grève', 'megafono'], parche: ['claqueta', 'TOMA 47', 'Y SIN GOL', '#14161f', '#ffffff', '#c96f4a'], etiqueta: ['larga', 'TAILLE', 'CROISSANT'],
      shorts: ['#f4f5fa', '#1f3aa8', '#d3162f', 'bajo'], culo: 'TRÈS CHIC', socks: ['#c8142c', '#ffffff', '#1f3aa8', 'trio'], boots: ['#d98a5b', 'bicolor', '#141f5c'] } },
  { id: 'pt', name: 'Portugal', tv: 'POR', adj: 'portuguesa', stars: 0, led: ['#c8102e', '#046a38', '#ffd200'], crest: 4, fed: 'Federação Portuguesa do Pastel', neck: 'SIUUUUUUU',
    kit: { base: '#a80f27', sleeve: '#a80f27', vivo: '#e3b341', pat: 'waves', ink: '#7a0a1c', tela: 'canale', collar: ['mao', '#0b6b3c', '#e3b341', '#07482a'], manga: 'caida', hombro: ['doble', '#e3b341', '#0b6b3c'], costado: ['vivo', '#0b6b3c', '#e3b341'], puno: ['zigzag', '#0b6b3c', '#e3b341'], bajo: ['abertura', '#0b6b3c', '#e3b341'],
      num: { c: '#ffffff', sombra: '#d9a62e' }, marca: ['Saudade', 'vela'], parche: ['redondo', 'SIUUU', 'CERTIFICADO', '#0b6b3c', '#ffd95a', '#e3b341'], etiqueta: ['alta', 'TAMANHO', 'BACALHAU'],
      shorts: ['#a80f27', '#0b6b3c', '#e3b341', 'diagonal'], culo: 'COM CANELA', socks: ['#a80f27', '#0b6b3c', '#e3b341', 'degradado'], boots: ['#e3b341', 'rayo', '#a80f27'] } },
  { id: 'en', name: 'Inglaterra', tv: 'ING', adj: 'inglesa', stars: 1, led: ['#ffffff', '#d3122e', '#1a2a63'], crest: 5, fed: 'The Fashionably-late Association', neck: 'IT’S COMING LATE',
    kit: { base: '#f6f7fa', sleeve: '#f6f7fa', vivo: '#17234f', pat: 'roses', ink: '#d9dde8', tela: 'melange', collar: ['inserto', '#17234f', '#cf1430', '#f6f7fa'], manga: 'recta', hombro: ['cinta', '#17234f', '#cf1430'], costado: ['nada'], puno: ['fino', '#cf1430', '#17234f'],
      num: { c: '#cf1430', sombra: '#17234f' }, marca: ['Queue', 'cola'], parche: ['escudo', 'TEA', 'TIME', '#cf1430', '#ffffff', '#17234f'], etiqueta: ['recta', 'SIZE', 'BIG BEN'],
      shorts: ['#17234f', '#cf1430', '#ffffff', 'abertura'], culo: 'MIND THE GAP', socks: ['#f6f7fa', '#cf1430', '#17234f', 'trio'], boots: ['#cf1430', 'bandas', '#ffffff'] } },
  { id: 'de', name: 'Alemania', tv: 'ALE', adj: 'alemana', stars: 4, led: ['#ffffff', '#dd0000', '#ffce00'], crest: 6, fed: 'Deutscher Pachanga-Bund', neck: 'SEIT GESTERN',
    kit: { base: '#f8f8f6', sleeve: '#f8f8f6', vivo: '#15151a', pat: 'chevron', ink: '#15151a', tela: 'malla', collar: ['pico', '#15151a', '#ffce00', '#15151a'], manga: 'recta', hombro: ['nada'], costado: ['triangulos', '#15151a', '#d6091a', '#ffc814'], puno: ['trio', '#15151a', '#d6091a', '#ffc814'],
      num: { c: '#15151a', fx: 'mitad', a: '#33343f', linea: '#f8f8f6' }, marca: ['Pünktlich', 'reloj'], parche: ['hex', '7:00', 'EN PUNTO', '#15151a', '#ffce00', '#d6091a'], etiqueta: ['redonda', 'GRÖSSE', 'WURST'],
      shorts: ['#15151a', '#f8f8f6', '#d6091a', 'trio'], culo: 'ORDNUNG', socks: ['#f8f8f6', '#15151a', '#d6091a', 'raya'], boots: ['#ffce00', 'bicolor', '#15151a'] } },
  { id: 'it', name: 'Italia', tv: 'ITA', adj: 'italiana', stars: 4, led: ['#1b5fd0', '#ffffff', '#d9b04c'], crest: 7, fed: 'Federazione Italiana Gesti e Chiacchiere', neck: 'MAMMA MIA',
    kit: { base: '#1c50b4', sleeve: '#1c50b4', vivo: '#d9b04c', pat: 'laurel', ink: '#143c8f', tela: 'diagonal', collar: ['retro', '#f6f7fa', '#d9b04c', '#0f2f73'], manga: 'recta', vivoSisa: '#d9b04c', hombro: ['nada'], costado: ['nada'], puno: ['vuelta', '#f6f7fa', '#d9b04c'], bajo: ['curvo'], escudo: 'centro',
      num: { c: '#ffffff', borde: '#d9b04c', fx: 'marmol', a: '#b98a2c' }, marca: ['Mamma', 'corazon'], parche: ['redondo', 'CHE', 'VUOI', '#f6f7fa', '#143c8f', '#d9b04c'], etiqueta: ['larga', 'TAGLIA', 'NONNA'],
      shorts: ['#f6f7fa', '#1c50b4', '#d9b04c', 'doble'], culo: 'AL DENTE', socks: ['#1c50b4', '#f6f7fa', '#d9b04c', 'vuelta'], boots: ['#d9b04c', 'ola', '#ffffff'] } },
  { id: 'nl', name: 'Países Bajos', tv: 'PBA', adj: 'neerlandesa', stars: 0, led: ['#ff6a13', '#ffffff', '#15151a'], crest: 8, fed: 'Kaas, Nevel, Voetbal en Bier', neck: 'NARANJITO',
    kit: { base: '#f8620c', sleeve: '#f8620c', vivo: '#15151a', pat: 'canales', ink: '#ea5400', tela: 'slub', collar: ['gota', '#15151a', '#ffffff', '#15151a'], manga: 'caida', hombro: ['canesu', '#15151a', '#ffffff'], costado: ['nada'], puno: ['fino', '#15151a', '#ffffff'], bajo: ['franja', '#15151a', '#ffffff'],
      num: { c: '#15151a', fx: 'rayas', a: '#f8620c' }, marca: ['Fiets', 'bici'], parche: ['pildora', 'OJO, BICI', '', '#ffffff', '#15151a', '#1b4fa8'], etiqueta: ['alta', 'MAAT', 'POLDER'],
      shorts: ['#f8620c', '#15151a', '#ffffff', 'bajo'], culo: 'ZONDER HANDEN', socks: ['#f8620c', '#15151a', '#ffffff', 'aros'], boots: ['#15151a', 'puntos', '#f8620c'] } },
  { id: 'hr', name: 'Croacia', tv: 'CRO', adj: 'croata', stars: 0, led: ['#e3122b', '#ffffff', '#1f3aa8'], crest: 9, fed: 'Hrvatski Šahovski Savez', neck: 'JAQUE MATE',
    kit: { base: '#f8f8fa', sleeve: '#f8f8fa', vivo: '#1f3390', pat: 'checks', ink: '#dc1530', tela: 'punto', collar: ['bicolor', '#1f3390', '#dc1530', '#141f5c'], manga: 'recta', hombro: ['nada'], costado: ['nada'], puno: ['damero', '#1f3390', '#f8f8fa', '#dc1530'],
      num: { c: '#1f3390', borde: '#ffffff', fx: 'damero', a: '#dc1530' }, marca: ['Kravata', 'corbata'], parche: ['cuadro', 'JAQUE', 'AL REY', '#1f3390', '#ffffff', '#dc1530'], etiqueta: ['pico', 'VELIČINA', 'TORRE'],
      shorts: ['#f8f8fa', '#1f3390', '#dc1530', 'damero'], culo: 'ENROQUE LARGO', socks: ['#1f3390', '#dc1530', '#ffffff', 'damero'], boots: ['#dc1530', 'damero', '#ffffff'] } },
  { id: 'uy', name: 'Uruguay', tv: 'URU', adj: 'uruguaya', stars: 4, led: ['#6fbfeb', '#ffffff', '#15151a'], crest: 10, fed: 'Asociación Uruguaya de Filetes', neck: 'GARRA Y BOCADO',
    kit: { base: '#74bfe8', sleeve: '#74bfe8', vivo: '#ffffff', pat: 'rayos', ink: '#69b6e2', tela: 'lana', collar: ['cordon', '#ffffff', '#15161d', '#15161d'], manga: 'caida', hombro: ['nada'], costado: ['vivo', '#ffffff'], puno: ['vuelta', '#ffffff', '#15161d'], bajo: ['curvo'], escudo: 'centro',
      num: { c: '#15161d', pespunte: '#ffffff' }, marca: ['Garra', 'garra'], parche: ['pildora', 'ÑAM', '', '#15161d', '#ffffff', '#c9a24a'], etiqueta: ['recta', 'TALLA', '1930'],
      shorts: ['#15161d', '#74bfe8', '#ffffff', 'vivo'], culo: 'CON HAMBRE', socks: ['#15161d', '#74bfe8', '#ffffff', 'vuelta'], boots: ['#5a3a22', 'bicolor', '#2f1c10'] } },
  { id: 'mx', name: 'México', tv: 'MEX', adj: 'mexicana', stars: 0, led: ['#0a7a4b', '#ffffff', '#d3122e'], crest: 11, fed: 'Federación Mexicana de la Fritanga', neck: 'NO ERA PENAL',
    kit: { base: '#0a7347', sleeve: '#0a7347', vivo: '#f5f6f2', pat: 'aztec', ink: '#064d30', tela: 'gofre', collar: ['doble', '#f5f6f2', '#c8142e', '#064d30'], manga: 'raglan', hombro: ['greca', '#c8142e', '#f5f6f2'], costado: ['nada'], puno: ['zigzag', '#c8142e', '#f5f6f2'],
      num: { c: '#ffffff', borde: '#c8142e', fx: 'greca', a: '#0a7347' }, marca: ['Órale', 'chile'], parche: ['sello', 'NO ERA', 'PENAL', '#f5f6f2', '#c8142e', '#0a7347'], etiqueta: ['redonda', 'TALLA', 'AL PASTOR'],
      shorts: ['#f5f6f2', '#0a7347', '#c8142e', 'zigzag'], culo: 'CON TODO', socks: ['#c8142e', '#f5f6f2', '#0a7347', 'zigzag'], boots: ['#ffffff', 'llama', '#c8142e'] } },
  { id: 'jp', name: 'Japón', tv: 'JPN', adj: 'japonesa', stars: 0, led: ['#1f3fb0', '#ffffff', '#e0122e'], crest: 12, fed: 'Japan Fideos Association', neck: 'ZA WARUDO',
    kit: { base: '#1b2f8c', sleeve: '#1b2f8c', vivo: '#c5d2e2', pat: 'haze', ink: '#9fb4cf', tela: 'sashiko', collar: ['kimono', '#f5f6fa', '#e0122e', '#0e1a54'], manga: 'raglan', hombro: ['puntos', '#e8ebf2'], costado: ['nada'], puno: ['fino', '#e0122e', '#f5f6fa'],
      num: { c: '#ffffff', fx: 'trama', a: '#e0122e' }, marca: ['Gomen', 'reverencia'], parche: ['redondo', '0:00', 'TIEMPO PARADO', '#f5f6fa', '#e0122e', '#1b2f8c'], etiqueta: ['alta', 'SAIZU', 'BENTO'],
      shorts: ['#f5f6fa', '#1b2f8c', '#e0122e', 'diagonal'], culo: 'GAMBARE', socks: ['#1b2f8c', '#f5f6fa', '#e0122e', 'fina'], boots: ['#e0122e', 'puntos', '#ffffff'] } },
  { id: 'ma', name: 'Marruecos', tv: 'MAR', adj: 'marroquí', stars: 0, led: ['#c1272d', '#0b8a4b', '#ffffff'], crest: 13, fed: 'Federación Real Marroquí del Fresquito', neck: 'DIMA PACHANGA',
    kit: { base: '#a01327', sleeve: '#a01327', vivo: '#e4c26a', pat: 'zellige', ink: '#0c6a3d', tela: 'pique', collar: ['chilaba', '#0c6a3d', '#e4c26a', '#08482a'], manga: 'caida', hombro: ['cinta', '#0c6a3d', '#e4c26a'], costado: ['nada'], puno: ['azulejo', '#0c6a3d', '#f0ead8'], bajo: ['abertura', '#0c6a3d', '#e4c26a'],
      num: { c: '#ffffff', borde: '#0c6a3d', fx: 'azulejo', a: '#0c6a3d', b: '#c9a24a' }, marca: ['Yalla', 'flechas'], parche: ['estrella', 'TÉ', 'CON HIERBABUENA', '#0c6a3d', '#f0ead8', '#e4c26a'], etiqueta: ['larga', 'TALLA', 'BABUCHA'],
      shorts: ['#0c6a3d', '#a01327', '#e4c26a', 'panel'], culo: 'SIN PRISA', socks: ['#a01327', '#0c6a3d', '#f0ead8', 'azulejo'], boots: ['#f0ead8', 'ola', '#0c6a3d'] } },
  { id: 'co', name: 'Colombia', tv: 'COL', adj: 'colombiana', stars: 0, led: ['#ffd400', '#1f3f9f', '#d3122e'], crest: 14, fed: 'Federación Colombiana de la Farra', neck: 'QUÉ CHIMBA DE GOL',
    kit: { base: '#ffd31a', sleeve: '#ffd31a', vivo: '#162d78', pat: 'butterfly', ink: '#efb500', tela: 'raso', collar: ['triple', '#cc1730', '#162d78', '#ffd31a'], manga: 'recta', hombro: ['trio', '#cc1730', '#162d78', '#ffd31a'], costado: ['aros', '#162d78', '#cc1730', '#ffd31a'], puno: ['trio', '#ffd31a', '#162d78', '#cc1730'],
      num: { c: '#162d78', fx: 'mitad', a: '#cc1730' }, marca: ['Parce', 'cafe'], parche: ['sello', 'PERREO', 'CERTIFICADO', '#2a1450', '#ff7ac8', '#7ad7ff'], etiqueta: ['pico', 'TALLA', 'AREPA'],
      shorts: ['#162d78', '#ffd31a', '#cc1730', 'doble'], culo: 'HASTA ABAJO', socks: ['#cc1730', '#ffd31a', '#162d78', 'aros'], boots: ['#ff7ac8', 'rayo', '#2a1450'] } },
  { id: 'sc', name: 'Escocia', tv: 'ESC', adj: 'escocesa', stars: 0, led: ['#1d3a8a', '#ffffff', '#f2c230'], crest: 15, fed: 'Scottish Falda Association', neck: 'NO SCOTLAND NO PARTY',
    kit: { base: '#142250', sleeve: '#142250', vivo: '#c5cde4', pat: 'saltire', ink: '#26397c', tela: 'lana', tartan: ['#173a5e', '#0b5c43', '#f2c230'], collar: ['panadera', '#f3f1ea', '#142250', '#0c1638'], manga: 'recta', hombro: ['tartan', '', '#f3f1ea'], costado: ['tartan', '', '#f3f1ea'], puno: ['tartan', '', '#f3f1ea'],
      num: { c: '#ffffff', borde: '#0c1638', fx: 'tartan', a: '#5f86b8', b: '#e0a91f' }, marca: ['Och aye', 'cardo'], parche: ['escudo', 'VIENTO', 'EN FALDA', '#f2c230', '#142250', '#142250'], etiqueta: ['redonda', 'SIZE', 'HAGGIS'],
      shorts: ['#f5f6fa', '#142250', '#f2c230', 'tartan'], culo: 'NADA DEBAJO', socks: ['#142250', '#c8142e', '#5f86b8', 'rombos'], boots: ['#f2c230', 'bandas', '#142250'] } },
  { id: 'no', name: 'Noruega', tv: 'NOR', adj: 'noruega', stars: 0, led: ['#d0112e', '#ffffff', '#14265e'], crest: 16, fed: 'Norsk Fisk-Forbund', neck: 'VIKINGOS SIN PRISA',
    kit: { base: '#c8142f', sleeve: '#c8142f', vivo: '#ffffff', pat: 'nordic', ink: '#14265e', tela: 'lana', collar: ['redondo', '#14265e', '#ffffff', '#0c1840'], manga: 'recta', hombro: ['lana', '#14265e', '#ffffff', '#e8465c'], costado: ['nada'], puno: ['lana', '#14265e', '#ffffff'],
      num: { c: '#ffffff', borde: '#14265e' }, marca: ['Koselig', 'candela'], parche: ['cuadro', 'SALMÓN', 'DE GUARDIA', '#f6f7fa', '#c8142f', '#14265e'], etiqueta: ['recta', 'STØRRELSE', 'FIORDO'],
      shorts: ['#f6f7fa', '#14265e', '#ffffff', 'lana'], culo: 'HACE BUENO', socks: ['#c8142f', '#14265e', '#ffffff', 'lana'], boots: ['#ffffff', 'puntos', '#c8142f'] } },
  { id: 'pl', name: 'Polonia', tv: 'POL', adj: 'polaca', stars: 0, led: ['#ffffff', '#dc143c', '#9aa4b8'], crest: 17, fed: 'Pierogi, Zupa, Piwo i Nic', neck: 'KURDE, QUÉ GOL',
    kit: { base: '#f7f8fb', sleeve: '#d0142f', vivo: '#8a1022', pat: 'plumas', ink: '#dfe3ec', tela: 'diagonal', collar: ['tapeta', '#d0142f', '#ffffff', '#8a1022'], manga: 'raglan', hombro: ['nada'], costado: ['malla', '#d0142f', '#ffffff'], puno: ['canale', '#ffffff', '#8a1022'],
      num: { c: '#d0142f', fx: 'perf', pespunte: '#ffffff' }, marca: ['Kurde', 'rayo'], parche: ['hex', 'PIEROGI', 'O NADA', '#f7f8fb', '#d0142f', '#8a1022'], etiqueta: ['larga', 'ROZMIAR', 'SOPA'],
      shorts: ['#d0142f', '#ffffff', '#f7f8fb', 'vivo'], culo: 'JESZCZE JEDNO', socks: ['#f7f8fb', '#d0142f', '#8a1022', 'degradado'], boots: ['#d0142f', 'bicolor', '#ffffff'] } },
];
C.forEach((c) => { c.flag = flagFn(c.id); });
export const COUNTRIES = C;

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ALIAS = { holanda: 'nl', 'reino unido': 'en' };
export function countryByName(name) {
  const f = fold(name).replace(/ b$/, '');      // con más de 18 equipos hay segundos equipos: «Italia B»
  return C.find((c) => c.id === f || fold(c.name) === f || c.tv.toLowerCase() === f) || C.find((c) => c.id === ALIAS[f]) || null;
}

// n selecciones: España siempre; el resto, barajadas con `random` (en la app los rivales los reparte index.js, por el nombre del equipo)
export function pickCountries(n, random = Math.random) {
  const rest = C.slice(1);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const list = [C[0], ...rest], out = [];
  for (let i = 0; i < n; i++) out.push(list[i % list.length]);
  return out;
}

const flags = new Map();
export function flagCanvas(country, w = 96, h = 64) {   // bandera ya pintada (cacheada)
  const k = country.id + w + 'x' + h; if (flags.has(k)) return flags.get(k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; country.flag(c.getContext('2d'), 0, 0, w, h); flags.set(k, c); return c;
}
