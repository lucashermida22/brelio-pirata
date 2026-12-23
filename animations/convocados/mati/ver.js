// Página de prueba de la escena 5: /animations/convocados/mati/ver.html. ?s=4.2 se queda en ese segundo; ?fila enseña el clip de la escena 7; ?motor=three usa three.js, sin el dragón, en vez del motor de Lerelio (la fila va siempre con three.js).
import * as A from './acto.js';
const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search), fps = 60, GO = [[7, 12, 1], [84, 9, 1.25], [90, 42, .8], [3, 50, .75], [80, 68, .65]];
for (const [x, y, k] of GO) { const e = document.createElement('span'); e.textContent = 'ゴ'; e.style.cssText = `left:${x}%;top:${y}%;font-size:${11 * k}vh`; $('go').append(e); }
let s = +(Q.get('s') ?? 0), corre = !Q.has('s'), ant = 0, sobra = 0;
try {
  const { crea } = await (Q.get('motor') !== 'three' && !Q.has('fila') ? import('./escena-motor.js') : import('./escena-three.js'));
  const M = await crea({ canvas: $('c'), avisa: (t) => { $('aviso').textContent = t; }, fila: Q.has('fila') });
  const pon = async (n) => { M.tam(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); await (corre || !M.quieto ? M.cuadro(s) : M.quieto(s, n)); $('s').value = s; $('n').textContent = s.toFixed(1).replace('.', ',') + ' s'; const k = Q.has('fila') ? 0 : A.suave(A.MARCA.stand, A.MARCA.stand + .2, s) * (s < A.PLANO.frase ? 1 : 0); [...$('go').children].forEach((e, i) => { e.style.opacity = k; e.style.transform = `translate(${Math.sin(s * 9 + i * 2) * .5}vh,${Math.cos(s * 11 + i) * .5}vh) rotate(${-8 + i * 5}deg)`; }); $('frase').textContent = A.FRASE; $('frase').hidden = Q.has('fila') || s < A.MARCA.frase || s > A.MARCA.ofrece + .1; };
  window.PON = async (x) => { corre = false; s = x; await pon(); };
  // ?graba: sin controles y a resolución entera. await GRABA(i) deja puesto el fotograma i, a 30 por segundo; cada uno sale de 24 muestras (o de las que diga ?graba=N) quietas, así que no arrastra nada del anterior
  if (Q.has('graba')) { corre = false; document.querySelector('nav').hidden = true; M.m.escala(1); window.GRABA = async (i) => { s = i / 30; await pon(+Q.get('graba') || 24); }; }
  M.tam(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); if (!Q.has('fila')) for (const x of A.CALIENTA) await M.cuadro(x);
  await pon(); $('aviso').hidden = true; window.LISTO = true;
  const marca = () => { $('para').textContent = corre ? 'Parar' : 'Seguir'; }; marca(); $('para').onclick = () => { corre = !corre; marca(); }; $('s').oninput = (e) => { corre = false; s = +e.target.value; marca(); pon(); };
  addEventListener('resize', () => { if (!corre) pon(); });
  // tope de 60 imágenes por segundo: hay monitores que piden 360 y no se nota
  const bucle = (ms) => { requestAnimationFrame(bucle); if (!corre) { ant = ms; return; } sobra += ms - ant; const d = Math.min(.1, sobra / 1000); ant = ms; if (sobra < 1000 / fps - 1) return; sobra = Math.min(sobra % (1000 / fps), 8); s = (s + d) % (A.DURA + .6); if (s > A.DURA && !Q.has('fila')) { return; } pon(); }; requestAnimationFrame((ms) => { ant = ms; bucle(ms); });
} catch (e) { console.error(e); $('aviso').hidden = false; $('aviso').textContent = 'No ha podido arrancar: ' + e.message; }
