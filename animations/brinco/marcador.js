// Lo que se lee encima del juego: reloj, madejas, turbo, avisos grandes, la gigante que se acerca y el final.
//   const m = creaMarcador(caja);  m.cuadro(ve);  m.oye(aviso);  m.fuera()
import { enTiempo } from './marca.js';
const CSS = `.br{position:absolute;inset:0;pointer-events:none;overflow:hidden;color:#fff;font:800 clamp(18px,2.4vw,34px)/1.1 ui-rounded,system-ui;text-shadow:0 3px 0 #0005,0 2px 14px #0008;font-variant-numeric:tabular-nums}
.br>*{position:absolute}.br .n{left:26px;top:20px}.br .r{right:26px;top:20px;font-size:1.35em}.br .p{right:26px;top:4.2em;font-size:.8em;transition:opacity .4s}
.br .g{left:0;right:0;top:20%;text-align:center;font-size:clamp(40px,7.5vw,112px);font-weight:900;letter-spacing:-.02em}.br .g.va{animation:br .95s cubic-bezier(.2,1.5,.4,1) both}@keyframes br{0%{transform:scale(.3) rotate(-7deg);opacity:0}22%{transform:scale(1.06) rotate(-3deg);opacity:1}70%{transform:scale(1) rotate(-3deg);opacity:1}100%{transform:scale(1.12) rotate(-3deg);opacity:0}}
.br .t{left:50%;bottom:26px;width:min(420px,46vw);height:16px;margin-left:calc(min(420px,46vw)/-2);border-radius:9px;background:#0005;overflow:hidden}.br .t i{display:block;height:100%;width:0;border-radius:9px;background:linear-gradient(90deg,#ff2d78,#ffb52e)}
.br .v{inset:-20%;opacity:0;background:repeating-conic-gradient(#fff0 0 2.2deg,#fff9 2.5deg 2.8deg,#fff0 3.1deg 5.3deg);-webkit-mask:radial-gradient(closest-side,#0000 58%,#000);mask:radial-gradient(closest-side,#0000 58%,#000)}
.br .b{left:50%;bottom:0;width:46vw;height:46vw;margin-left:-23vw;border-radius:50%;background:repeating-linear-gradient(28deg,#b3122c 0 14px,#8a0b20 14px 20px,#d2324a 20px 30px);box-shadow:inset 0 0 90px #3a0010;transform:translateY(110%)}
.br .s{inset:0;opacity:0;background:radial-gradient(120% 90% at 50% 120%,#1b0008 0 25%,#4a001499 45%,#0000 72%)}
.br .v,.br .b,.br .s{will-change:transform,opacity}.br.calienta *{opacity:.01!important}
.br .a{left:0;right:0;bottom:64px;text-align:center;font-size:.8em;transition:opacity .5s}.br kbd{font:inherit;display:inline-block;min-width:1.1em;padding:.25em .45em;margin:0 3px;border-radius:9px;background:#fff6e2;color:#2a2030;text-shadow:none;box-shadow:0 3px 0 #b9a98a}
.br .q{right:22px;bottom:20px;display:flex;gap:10px;pointer-events:auto}.br .q button{font:inherit;font-size:.72em;padding:.5em .8em;border:0;border-radius:12px;background:#fff6e2;color:#2a2030;box-shadow:0 3px 0 #b9a98a;cursor:pointer}.br .c{inset:0;display:none;place-items:center;align-content:center;gap:.3em;text-align:center;background:#1a102655;font-size:1.1em}.br .c b{font-size:5em;line-height:1}
.br .f{inset:0;display:none;place-items:center;align-content:center;gap:.35em;text-align:center;background:radial-gradient(closest-side,#1a1026cc,#1a102655)}.br .f.va{display:grid}.br .f b{font-size:4em;line-height:1}.br .f small{font-size:.75em;font-weight:700}`;
const TRUCO = ['', '¡Vuelta!', '¡¡Doble!!', '¡¡¡TRIPLE!!!', '¡¡¡¡CUÁDRUPLE!!!!', '¡¡PERO QUÉ!!'], MEDALLA = { oro: '🥇', plata: '🥈', bronce: '🥉' };
export function creaMarcador(caja, { alPausar = () => {}, alModo = () => {} } = {}) {
  const est = document.createElement('style'), el = document.createElement('div'); est.textContent = CSS; el.className = 'br'; el.innerHTML = '<div class="v"></div><div class="s"></div><div class="b"></div><div class="n"></div><div class="r"></div><div class="p"></div><div class="g"></div><div class="t"><i></i></div><div class="a"></div><div class="f"></div><div class="c"><b></b><small></small></div><div class="q"><button type="button" tabindex="-1"></button><button type="button" tabindex="-1">⏸ Pausa (P)</button></div>'; caja.append(est, el);
  const $ = (q) => el.querySelector(q), v = $('.v'), b = $('.b'), som = $('.s'), n = $('.n'), r = $('.r'), p = $('.p'), g = $('.g'), t = $('.t i'), a = $('.a'), f = $('.f'); let calma = false; let quita = 0, quitaP = 0, sabe = false, corre = true, hizo = 0;
  const [bR, bP] = el.querySelectorAll('.q button'), velo = $('.c'); for (const [q, fn] of [[bR, alModo], [bP, alPausar]]) { q.addEventListener('pointerdown', (ev) => ev.preventDefault()); q.addEventListener('click', () => { q.blur(); fn(); }); }
  const grita = (x) => { g.textContent = x; g.classList.remove('va'); void g.offsetWidth; g.classList.add('va'); };
  const ayuda = (html, ms = 5000) => { a.innerHTML = html; a.style.opacity = 1; clearTimeout(quita); quita = setTimeout(() => { a.style.opacity = 0; }, ms); };
  const DICE = {
    entra: (x) => { f.classList.remove('va'); corre = x.corre; if (!corre) ayuda('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> llega a la puerta', 12000); else if (x.tramo === 'prado') { hizo = 0; if (!sabe) ayuda(`<kbd>A</kbd><kbd>D</kbd> ${calma ? 'a los lados' : 'esquiva'} &nbsp; <kbd>Espacio</kbd> salta ${calma ? '&nbsp; <kbd>P</kbd> pausa' : '&nbsp; <kbd>S</kbd> + <kbd>A</kbd><kbd>D</kbd> derrapa'}`, calma ? 9000 : 5000); else a.style.opacity = 0; } },
    salta: (x) => { if (!sabe && corre && x.fuerza === 1) ayuda('¡Mantén <kbd>Espacio</kbd> en el aire y suelta antes de caer!', 2600); },
    truco: (x) => { sabe = ++hizo > 0; grita(TRUCO[Math.min(x.vueltas, 5)]); }, tortazo: () => grita('¡Tortazo!'), rompe: () => grita('¡PUM!'), lia: () => grita('¡Te lio!'), vuelve: () => grita('¡Aaaah!'), aro: () => grita('¡Aro!'), pelo: () => grita('¡Por los pelos!'), derrape: (x) => { if (x.nivel > 1) grita('¡Derrapón!'); },
    parcial: (x) => { p.textContent = `${x.dif > 0 ? '+' : '−'}${Math.abs(x.dif).toFixed(1)}`; p.style.color = x.dif > 0 ? '#ff8f8f' : '#9dff9d'; p.style.opacity = 1; clearTimeout(quitaP); quitaP = setTimeout(() => { p.style.opacity = 0; }, 3500); },
    meta: (x) => { if (calma) { f.innerHTML = `<div>🧶 Has llegado a casa</div><b>${x.total}</b><small>madejas recogidas</small><div><kbd>Espacio</kbd> otra vez</div>`; a.style.opacity = 0; f.classList.add('va'); return; } f.innerHTML = `<div>${x.medalla ? MEDALLA[x.medalla] : '🧶'} ${x.record ? '¡Récord!' : 'Has llegado'}</div><b>${enTiempo(x.tiempo)}</b><small>${enTiempo(x.reloj)} menos ${(x.total * 0.1).toFixed(1)} s por ${x.total} madejas${x.antes ? ` · tu mejor: ${enTiempo(Math.min(x.antes, x.tiempo))}` : ''}</small><small>${x.medalla === 'oro' ? '¡Lo has bordado!' : ((q) => `${MEDALLA[q]} por debajo de ${enTiempo(x.metas[q])}. Más volteretas, más turbo`)(x.medalla === 'plata' ? 'oro' : x.medalla === 'bronce' ? 'plata' : 'bronce')}</small><div><kbd>Espacio</kbd> otra vez</div>`; a.style.opacity = 0; f.classList.add('va'); },
  };
  // lo que sale de golpe se pinta una vez, casi invisible, mientras carga: la primera vez cuesta más de cien milisegundos
  el.classList.add('calienta'); g.textContent = TRUCO.join('') + '¡Tortazo!¡PUM!¡Te lio!¡Aaaah!¡Aro!'; a.innerHTML = '<kbd>A</kbd> esquiva salta ¡Mantén <kbd>Espacio</kbd> en el aire y suelta antes de caer!'; f.classList.add('va'); f.textContent = Object.values(MEDALLA).join('') + '🧶';
  return {
    lista() { el.classList.remove('calienta'); f.classList.remove('va'); g.textContent = a.innerHTML = ''; },
    pausa(x) { velo.style.display = x === null ? 'none' : 'grid'; velo.children[0].textContent = x ?? ''; velo.children[1].textContent = x === '⏸' ? 'Pausa. Pulsa P para seguir' : ''; bP.textContent = x === null ? '⏸ Pausa (P)' : '▶ Seguir (P)'; },
    modo(x) { calma = x; bR.textContent = x ? '🏁 Carrera (V)' : '🐢 Paseo (V)'; for (const q of [r, v, b, som, $('.t')]) q.style.display = x ? 'none' : ''; },
    oye(x) { DICE[x.que]?.(x); },
    cuadro(ve) {
      n.textContent = `🧶 ${ve.total}`; if (calma) return; r.textContent = enTiempo(ve.reloj || 0); t.style.width = `${Math.min(100, (ve.turbo || 0) * 20)}%`; v.style.opacity = ve.turbo > 0 ? Math.min(0.75, ve.turbo) : 0; v.style.transform = `rotate(${(Math.floor(ve.s * 20) * 47) % 360}deg)`;
      const c = ve.caza, k = c && ve.estado !== 'liado' ? Math.min(1, Math.max(0, (12 - c.lejos) / 10)) : 0; b.style.transform = `translate(${k ? Math.sin(ve.s * 50) * 5 * k : 0}px, ${110 - k * 18}%)`; som.style.opacity = k * 0.55; b.style.backgroundPositionY = `${c ? (c.giro * 160).toFixed(0) : 0}px`;
    },
    fuera() { clearTimeout(quita); clearTimeout(quitaP); est.remove(); el.remove(); },
  };
}
