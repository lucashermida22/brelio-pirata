// Lo que se ve en las dos pantallas (la tele y el portátil), las pegatinas, el letrero de la cafetera y los rótulos sobre la imagen
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const F = 'SairaSel,"Plus Jakarta Sans",system-ui,sans-serif', M = 'ui-monospace,"JetBrains Mono","DejaVu Sans Mono",Menlo,monospace';
const cabe = (g, im, W, H, w, h, cubre) => { const k = (cubre ? Math.max : Math.min)(W / w, H / h); g.drawImage(im, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); };

export function crearTele(E) {
  const W = 1280, H = 720, [c, g] = lienzo(W, H), [f, fg] = lienzo(W, H), tx = E.tex(c, { wrap: 'clamp' }); let hoja = null, n = 16, cols = 4, w = 256, h = 144, modo = '', ult = -1, ancho = 1;
  const letras = (s, y, px, col, k = 1) => { g.save(); g.translate(W / 2, y); g.scale(k, k); g.font = `900 ${px}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * .16; g.strokeStyle = 'rgba(4,8,24,.92)'; g.strokeText(s, 0, 0); g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); };
  const vivo = (u) => { if (!hoja) return g.drawImage(f, 0, 0); const i = Math.floor(u * 10) % n; g.drawImage(hoja, (i % cols) * w, Math.floor(i / cols) * h, w, h, 0, 0, W, H); };
  return { c, tx,
    congela(cv) { const cw = cv.width, ch = cv.height; ancho = Math.min(1, cw / ch * H * .9 / 790); fg.fillStyle = '#000'; fg.fillRect(0, 0, W, H); if (Math.abs(cw / ch - W / H) > .01) { fg.filter = 'blur(26px) brightness(.55)'; cabe(fg, cv, W, H, cw, ch, true); fg.filter = 'none'; } cabe(fg, cv, W, H, cw, ch, false); modo = ''; },
    hoja(cv, o) { hoja = cv; ({ n, cols, w, h } = o); },
    pinta(m, u) {      // pausa · vivo · gol · fiesta · limpia
      const q = Math.floor(u * (m === 'pausa' || m === 'limpia' ? 0 : 15)); if (m === modo && q === ult) return; modo = m; ult = q; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      if (m === 'pausa' || m === 'limpia') { g.drawImage(f, 0, 0); if (m === 'pausa') { g.fillStyle = 'rgba(4,8,24,.45)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(W / 2 - 62, H / 2 - 92, 42, 130); g.fillRect(W / 2 + 20, H / 2 - 92, 42, 130); letras('EL PARTIDO, EN PAUSA', H / 2 + 104, 64 * ancho, '#fff'); } }
      else if (m === 'vivo') { vivo(u); g.fillStyle = '#d3122a'; g.fillRect(48, 44, 168, 48); g.fillStyle = '#fff'; g.font = `800 32px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DIRECTO', 132, 70); }
      else if (m === 'gol') { vivo(u); g.fillStyle = q % 2 ? 'rgba(255,210,58,.30)' : 'rgba(211,18,42,.30)'; g.fillRect(0, 0, W, H); letras('¡GOOOOL!', H / 2 - 20, 250, q % 2 ? '#ffd23a' : '#fff', 1 + .06 * Math.sin(u * 22)); letras('No sabemos de quién, pero gol', H - 120, 54, '#fff'); }
      else { vivo(u); g.globalCompositeOperation = 'overlay'; g.fillStyle = `hsl(${(u * 260) % 360} 95% 55%)`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; const t = ['ALEX', 'JACUZZI', 'CAFÉ', 'NO DUERMO', 'ALEX', 'TAILANDIA', 'OTRO CAFÉ', 'SAWASDEE'][Math.floor(u / .9375) % 8]; letras(t, H / 2, Math.min(250, 1500 / t.length), '#fff', 1 + .10 * Math.exp(-((u / .46875) % 1) * 5)); }
      tx.update(c); }, dispose() { tx.dispose(); } };
}

export function crearPortatil(E) {
  const W = 1024, H = 640, [c, g] = lienzo(W, H), tx = E.tex(c, { wrap: 'clamp' }); let ult = -1;
  // [segundo, tipo, texto]; el tipo 'tecleo' aparece letra a letra
  const L = [[-9, 'nada', ''], [-9, 'gris', '~/pachanga · rama playa'], [0, 'tecleo', 'Claude, gáname la pachanga desde el jacuzzi'], [1.15, 'coral', '✻ Flotando… (4 s)'], [1.45, 'punto', 'Editar(partido.js)'], [1.55, 'menos', "13 - const alex = 'convocado'"], [1.65, 'mas', "13 + const alex = 'en remoto, muy en remoto'"], [1.75, 'mas', "14 + portero.rival = { siesta: true }"], [1.95, 'punto', 'Hecho. Van 14 a 0. Échate crema.']];
  return { c, tx, pinta(u) {
    const q = Math.floor(u * 24); if (q === ult) return; ult = q; g.fillStyle = '#17150f'; g.fillRect(0, 0, W, H); g.fillStyle = '#26231b'; g.fillRect(0, 0, W, 52); ['#ff5f57', '#febc2e', '#28c840'].forEach((k, i) => { g.fillStyle = k; g.beginPath(); g.arc(32 + i * 30, 26, 9, 0, 7); g.fill(); }); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#a59f8e'; g.font = `500 22px ${M}`; g.fillText('claude · alex@jacuzzi', W / 2, 27); g.textAlign = 'left';
    g.strokeStyle = '#d97757'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(30, 78, W - 60, 92, 12); g.stroke(); g.fillStyle = '#d97757'; g.font = `700 34px ${M}`; g.fillText('✻', 54, 124); g.fillStyle = '#f3efe4'; g.fillText('Claude Code', 98, 112); g.fillStyle = '#a59f8e'; g.font = `400 21px ${M}`; g.fillText('Temperatura del agua: 38 grados. Ganas de volver: 0', 98, 147);
    let y = 208; for (const [t, k, s] of L) { if (u < t) break; if (k === 'nada') continue; g.font = `500 28px ${M}`; let x = 40, r = s; if (k === 'gris') { g.fillStyle = '#8d8776'; g.font = `400 22px ${M}`; } else if (k === 'tecleo') { g.fillStyle = '#2a271e'; g.fillRect(30, y - 24, W - 60, 48); g.fillStyle = '#f3efe4'; r = '> ' + s.slice(0, Math.max(0, Math.floor((u - t) * 42))) + (q % 12 < 7 ? '▌' : ''); } else if (k === 'coral') g.fillStyle = '#e58a68'; else if (k === 'punto') { g.fillStyle = '#7fd67a'; g.beginPath(); g.arc(50, y, 8, 0, 7); g.fill(); x = 72; g.fillStyle = '#f3efe4'; g.font = `700 28px ${M}`; } else { g.fillStyle = k === 'mas' ? '#173a1c' : '#4a1a1c'; g.fillRect(62, y - 22, W - 92, 44); g.fillStyle = k === 'mas' ? '#a5eba0' : '#ff9d97'; x = 76; g.font = `500 25px ${M}`; } g.fillText(r, x, y); y += k === 'gris' ? 48 : 50; }
    tx.update(c); }, dispose() { tx.dispose(); } };
}

export function tapa(E) { const [c, g] = lienzo(768, 512); const sol = (x, y, r, col) => { g.save(); g.translate(x, y); g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = r * .17; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, r * .10); g.lineTo(0, r * (i % 2 ? .92 : 1)); g.stroke(); } g.restore(); };
  sol(384, 250, 88, '#d97757'); const peg = (x, y, r, fn) => { g.save(); g.translate(x, y); g.rotate(r); fn(); g.restore(); }; const E_ = '"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, y, r, s, px] of [[120, 120, -.25, '🐘', 110], [655, 390, .2, '🥥', 100], [640, 110, .15, '🌴', 110], [130, 400, .1, '☕', 90]]) peg(x, y, r, () => { g.font = `${px}px ${E_}`; g.fillText(s, 0, 0); });
  peg(384, 430, -.05, () => { g.fillStyle = '#ffd23a'; g.beginPath(); g.roundRect(-190, -34, 380, 68, 14); g.fill(); g.fillStyle = '#16120a'; g.font = `800 40px ${F}`; g.fillText('MODO AVIÓN: NUNCA', 0, 3); }); return E.tex(c, { wrap: 'clamp' }); }
export function letrero(E) { const [c, g] = lienzo(512, 768); g.fillStyle = '#7a1420'; g.fillRect(0, 0, 512, 768); g.strokeStyle = '#ffd98a'; g.lineWidth = 12; g.strokeRect(22, 22, 468, 724); g.lineWidth = 3; g.strokeRect(38, 38, 436, 692); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9bd'; g.font = `800 60px ${F}`; g.fillText('CAFÉ', 256, 120); g.font = `900 124px ${F}`; g.fillText('EN', 256, 236); g.fillText('VENA', 256, 360); g.font = '150px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText('☕', 256, 540); g.font = `700 34px ${F}`; g.fillText('40 LITROS', 256, 656); g.font = `600 27px ${F}`; g.fillText('una sola pajita', 256, 696); return E.tex(c, { wrap: 'clamp' }); }

// ---- rótulos ----
const CSS = `.nh-alex{position:absolute;isolation:isolate}.nh-alex h2,.nh-alex p{display:block;overflow:hidden;text-wrap:balance}.nh-alex span{display:block;animation:nhUp .55s cubic-bezier(.16,1,.3,1) both}.nh-alex p span{animation-delay:.12s}
.nh-alex.centro{inset:auto 0 calc(var(--u)*6);padding:0 calc(var(--u)*6);text-align:center}.nh-alex.centro::before{content:"";position:absolute;z-index:-1;inset:calc(var(--u)*-8) 0 calc(var(--u)*-7);background:linear-gradient(rgba(6,5,22,0),rgba(6,5,22,.66) 55%,rgba(6,5,22,.84));animation:nhIn .4s ease both}
.nh-alex.centro h2{font-size:max(calc(var(--u)*5.6),25px);font-weight:900;font-stretch:87.5%;line-height:1}.nh-alex.centro p{margin-top:calc(var(--u)*.9);font-size:max(calc(var(--u)*2.1),14px);line-height:1.2;color:#ffe2bd}
.nh-alex.lado{left:calc(var(--u)*5);right:calc(var(--u)*5);bottom:calc(var(--u)*5.5);padding-left:calc(var(--u)*1.6);border-left:calc(var(--u)*.5) solid #ff8a4c;text-shadow:0 0 calc(var(--u)*1.2) rgba(6,5,22,.9),0 1px 3px rgba(6,5,22,.8)}.nh-alex.lado h2{font-size:max(calc(var(--u)*6.4),28px);font-weight:900;line-height:.95}.nh-alex.lado p{margin-top:calc(var(--u)*.6);font-size:max(calc(var(--u)*2.2),14px);line-height:1.2}
.nh-alex.out{animation:nhOut .22s ease both}`;
export function crearRotulos(host) {
  if (!host) return { pon() {}, dispose() {} }; const r = document.createElement('div'); r.className = 'nh'; r.style.zIndex = 6; const st = document.createElement('style'); st.textContent = CSS; r.appendChild(st); host.appendChild(r); let k = '', el = null;
  return { pon(id, clase, tit, sub) { if (id === k) return; k = id; if (el) { const v = el; v.classList.add('out'); setTimeout(() => v.remove(), 230); el = null; } if (!id) return; el = document.createElement('div'); el.className = 'nh-alex ' + clase; for (const [t, s] of [['h2', tit], ['p', sub]]) { if (!s) continue; const h = document.createElement(t), sp = document.createElement('span'); sp.textContent = s; h.appendChild(sp); el.appendChild(h); } r.appendChild(el); }, dispose() { r.remove(); } };
}
