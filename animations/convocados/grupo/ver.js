// Página suelta del chat. ?t=12 enseña ese segundo quieto; ?final, el chat de cuando acaba la película
import { grupo } from './grupo.js';
import { FINAL, MARCAS_FINAL } from './marcas.js';
const $ = (s) => document.querySelector(s), c = $('#c'), q = new URLSearchParams(location.search), caja = () => { const w = Math.min(innerWidth, innerHeight * 16 / 9); c.style.width = `${w}px`; c.style.height = `${w * 9 / 16}px`; return [w, w * 9 / 16, Math.min(devicePixelRatio, 2)]; };
const [ancho, alto, dpr] = caja(), e = await grupo(c, { ancho, alto, dpr }); window.escena = e;
const cero = q.has('final') ? FINAL : 0, dur = cero ? FINAL + MARCAS_FINAL.fin : e.dur; let s = cero + +(q.get('t') || 0), antes = 0, corre = false; const va = (t) => { if (!corre) return; requestAnimationFrame(va); if (antes && t - antes < 15) return; s += antes ? Math.min(0.1, (t - antes) / 1000) : 0; antes = t; if (s >= dur) { corre = false; s = dur; $('#v').textContent = 'Otra vez'; $('#v').hidden = false; } e.pinta(s); };
$('#v').addEventListener('click', () => { s = cero; antes = 0; corre = true; $('#v').hidden = true; requestAnimationFrame(va); });
addEventListener('resize', () => { e.tam(...caja()); e.pinta(s); }); e.pinta(s); $('#v').hidden = q.has('t');
