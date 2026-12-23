// Marcadores del tablero de Ana: la tienda, el oro, los rasgos, las estrellas y el cursor. DOM por encima del lienzo; todo sale del reloj u, sin estado, y solo se toca lo que cambia.
//   const m = creaMarcador(ctx.fx, datos); m.paso(u, sitioBarra) después de cada E.frame; m.fuera() al acabar
// El reparto (cinco huecos, probabilidades de nivel 7, tres iguales suben de estrella, el rasgo cuenta piezas distintas) es el del juego; el dibujo es todo nuestro.
import './tablero.css';
const CARTAS = new URL('../assets/galletas-cartas.webp', import.meta.url).href;

const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sale = (x) => 1 - (1 - lim(x)) ** 3, entra = (x) => lim(x) ** 3, suave = (x) => (x = lim(x)) * x * (3 - 2 * x), rebota = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2), f2 = (x) => x.toFixed(2);
const h = (cls, ...hijos) => { const [tag, c = ''] = cls.split('.'), e = document.createElement(tag || 'div'); if (c) e.className = c; e.append(...hijos); return e; };
const pon = (e, k, v) => { const c = (e._c ||= {}); if (c[k] !== v) e.style[k] = c[k] = v; }, op = (e, v) => { pon(e, 'opacity', v <= 0 ? '0' : v >= 1 ? '1' : v.toFixed(2)); pon(e, 'visibility', v <= 0 ? 'hidden' : 'visible'); }, mueve = (e, v) => pon(e, 'transform', v), texto = (e, v) => { if (e._t !== v) e.textContent = e._t = v; }, clase = (e, k, si) => { const c = (e._k ||= {}); if (c[k] !== si) { c[k] = si; e.classList.toggle(k, si); } };
const svg = (cls, d, caja = '0 0 24 24') => { const e = h('i.' + cls); e.innerHTML = `<svg viewBox="${caja}" aria-hidden="true">${d}</svg>`; return e; };
// dibujos de los rasgos: pañoleta, cuatro barras, galleta mordida, hoja y sombrilla
const ICONO = {
  scout: '<path d="M1 3.200 2.300 1.500C6.500 5 9 6 12 6s5.500-1 9.700-4.500L23 3.200C19 8 15.500 10 14.200 10.800H9.800C8.500 10 5 8 1 3.200zM9.600 11.800h4.800v3H9.600zM10 15.800h1.700l-.2 5.200-5 1.500zM14 15.800h-1.700l.2 5.200 5 1.500z"/>',
  aragon: '<path d="M3 3h3v18H3zM8 3h3v18H8zM13 3h3v18h-3zM18 3h3v18h-3z"/>',
  hambre: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-4.800-3.900A4 4 0 0 1 13.500 2.100 10 10 0 0 0 12 2zM8 7.500a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zm5.500 4a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM8.200 14a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z"/>',
  jardin: '<path d="M20.500 3C10 3 4 8 4 14.500c0 1.600.4 3 1 4.200L3.500 21l1.700 1 1.600-2.300C16.500 21 21 14 20.500 3zM7.500 17C10 12 13 9.500 16.500 7.500 14 11 11 13.500 7.500 17z"/>',
  terraza: '<path d="M12 2C6 2 2 6.500 1.500 12H11v7.500a1.500 1.500 0 0 1-3 0H6a3.500 3.500 0 0 0 7 0V12h9.500C22 6.500 18 2 12 2z"/>',
};
const RASGO = { scout: ['Scout', [2, 4, 6]], aragon: ['Aragón', [2, 4]], hambre: ['Hambre', [3, 6, 9]], jardin: ['Jardín', [2]], terraza: ['Terraza', [2]] }, METAL = ['', 'bronce', 'plata', 'oro'];
const hexa = (r, cls = '') => h('span.tb-hex' + (cls && ' ' + cls), svg('tb-ic', ICONO[r])), moneda = () => h('i.tb-mon'), estrella = '<path d="M12 1.500l3.200 6.900 7.500.9-5.500 5.200 1.400 7.400L12 18.200l-6.600 3.700 1.400-7.400L1.300 9.300l7.500-.9z"/>';
const PROB = [[1, 19], [2, 30], [3, 40], [4, 10], [5, 1]], MESA = [['Ana', 100], ['Mati', 71], ['Lucas', 58], ['Álvaro', 44], ['Alex', 27], ['Pol', 12], ['Joan', 1]];

export function creaMarcador(capa, { PIEZAS, G, T0, T1, HIELO, BOTE, ANUDA, CAE, oroEn }) {
  const raiz = h('.tb'); raiz.setAttribute('aria-hidden', 'true'); raiz.hidden = true;
  // ---- barras de vida: las cinco, Ana y el ciervo ----
  const barras = [...PIEZAS.map((p, i) => ({ t: G.compra[i] + BOTE[1], est: p.est, vida: 1 })), { t: T0 + 1.45, est: 3, suya: true }, { t: T0 + 1.55, est: 1 }].map((b) => { const es = h('p.tb-es e' + b.est, ...Array.from({ length: b.est }, () => svg('tb-e', estrella))), e = h('.tb-b' + (b.suya ? ' tb-suya' : ''), es, h('.tb-v', h('i'), h('b'))); raiz.append(e); return { ...b, e, es, m: e.querySelector('b') }; });
  // ---- fase, rasgos y mesa ----
  const seg = h('b'), tira = h('i'), fase = h('.tb-f', h('span.tb-r', '3-2'), h('p', h('span', 'Planificación'), h('.tb-ti', tira)), seg); raiz.append(fase);
  const filas = Object.keys(RASGO).map((r) => { const n = h('b'), x = hexa(r), c = h('small', ...RASGO[r][1].flatMap((v, i) => [...(i ? ['›'] : []), h('span', String(v))])), e = h('.tb-ra', x, n, h('p', h('span', RASGO[r][0]), c)); return { r, n, x, e, pasos: [...c.children] }; }), rasgos = h('.tb-rs', ...filas.map((f) => f.e)); raiz.append(rasgos);
  const mesa = h('ol.tb-m', ...MESA.map(([n, v]) => { const a = h('i'); a.style.setProperty('--v', v); return h('li' + (n === 'Ana' ? '.tb-yo' : ''), h('span', n), a, h('b', String(v))); })); raiz.append(mesa);
  // ---- tienda ----
  const oro = h('b'), oroC = h('.tb-o', moneda(), oro), cartas = PIEZAS.map((p, i) => { const f = h('.tb-fo'); f.style.backgroundImage = `url(${CARTAS})`; f.style.backgroundPosition = i * 25 + '% 0'; const c = h(`.tb-c c${p.coste}`, f, h('.tb-cr', ...p.rasgos.map((r) => h('p', hexa(r), RASGO[r][0]))), h('.tb-n', h('span', p.nombre), moneda(), h('b', String(p.coste)))); if (p.copias) c.append(h('p.tb-su', svg('tb-e', estrella), svg('tb-e', estrella))); return { p, c, hueco: h('.tb-hu', c) }; });
  const tienda = h('.tb-t', h('.tb-ca', h('p.tb-ni', 'Nivel ', h('b', '7'), h('i')), h('p.tb-pr', ...PROB.map(([c, v]) => h(`span.c${c}`, v + '%'))), oroC, svg('tb-ll', '<path d="M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z"/>')), h('.tb-cu', h('.tb-bo', h('p.tb-ex', h('span', 'Comprar EXP'), h('b', moneda(), '4')), h('p.tb-ac', h('span', 'Actualizar'), h('b', moneda(), '2'))), ...cartas.map((c) => c.hueco))); raiz.append(tienda);
  const dedo = svg('tb-de', '<path d="M3 1.500 20.500 13l-7.600 1.300 4.400 7.300-3.300 1.900-4.300-7.400L4.500 21z"/>'), pulso = h('i.tb-pu'); raiz.append(pulso, dedo);
  // ---- letreros ----
  const letras = (t) => [...t].map((c) => h('span', c === ' ' ? '\u00a0' : c)), LS = letras('SCOUT 6'), si = h('.tb-si', hexa('scout', 'oro'), h('h2', ...LS), h('p', 'Todos con pañoleta. Nadie vende galletas.')), LL = h('h2.tb-li', '¡LISTOS!'); raiz.append(si, LL);

  let puesto = false, ancho = 0, alto = 0; const huecos = [0, 0, 0, 0, 0].map(() => [0, 0]), mide = () => { const R = raiz.getBoundingClientRect(); ancho = R.width; alto = R.height; const t = tienda._c?.transform; tienda.style.transform = 'translateX(-50%)'; cartas.forEach((c, i) => { const r = c.hueco.getBoundingClientRect(); huecos[i] = [r.left - R.left + r.width * .58, r.top - R.top + r.height * .55]; }); tienda.style.transform = t || ''; };
  const SC = [G.compra.map((t) => t + ANUDA + .22)][0];
  function paso(u, sitio) {
    if (!puesto) { capa.append(raiz); puesto = true; } const ve = u >= T0 && u < T1; if (raiz.hidden === ve) raiz.hidden = !ve; if (!ve) return; if (raiz.clientWidth !== Math.round(ancho) || raiz.clientHeight !== Math.round(alto)) mide();
    const fin = 1 - suave((u - G.listos + .42) / .32), a = sale((u - HIELO - .85) / .45), en = Math.min(a, fin), w = u - G.sinergia;
    mueve(tienda, `translateX(-50%) translateY(${f2((1 - en) * 115)}%)`); op(tienda, en > 0 ? 1 : 0); op(fase, en); mueve(fase, `translateX(-50%) translateY(${f2((en - 1) * 120)}%)`); op(rasgos, en); mueve(rasgos, `translateX(${f2((en - 1) * 60)}%)`); op(mesa, en); mueve(mesa, `translateX(${f2((1 - en) * 60)}%)`);
    const quedan = Math.max(0, G.listos - u); texto(seg, String(Math.ceil(quedan))); mueve(tira, `scaleX(${f2(quedan / (G.listos - HIELO))})`);
    // oro: baja de uno en uno
    let k = 50; for (let i = 0; i < 5; i++) { const v = u - G.compra[i] - .04; if (v > 0) k -= Math.min(PIEZAS[i].coste, Math.ceil(v / .22 * PIEZAS[i].coste)); } texto(oro, String(k)); { let z = 1; for (const t of G.compra) { const v = u - t; if (v > 0 && v < .3) z = 1 + .28 * Math.sin(v / .3 * Math.PI); } mueve(oroC, `scale(${f2(z)})`); } void oroEn;
    // cartas: se dan la vuelta al llegar; al comprarlas, salen disparadas hacia arriba
    cartas.forEach(({ c, p }, i) => { const e = lim((u - HIELO - .95 - i * .09) / .38), v = u - G.compra[i], cerca = suave((v + .20) / .14) * (v < 0 ? 1 : 0); if (v < 0) { mueve(c, `perspective(40em) rotateY(${f2((1 - sale(e)) * -100)}deg) translateY(${f2(-3 * cerca)}%) scale(${f2(1 + .035 * cerca)})`); op(c, e > 0 ? 1 : 0); } else { const q = v / .24; mueve(c, `translateY(${f2(-70 * entra(q))}%) scale(${f2(q < .25 ? .94 : 1 + .10 * q)})`); op(c, 1 - suave((q - .35) / .65)); } clase(c, 'tb-cer', cerca > .5); clase(c, 'tb-dos', !!p.copias && v < 0 && u > HIELO + 1.7); });
    // cursor: va de carta en carta y pulsa
    { const Q = G.compra, lejos = [ancho * .66, alto * .62]; let i = 0; while (i < 5 && u > Q[i] + .10) i++; const de = i ? huecos[i - 1] : lejos, hasta = i < 5 ? huecos[i] : lejos, t0 = i ? Q[i - 1] + .10 : Q[0] - .55, t1 = i < 5 ? Q[i] - .09 : Q[4] + .9, m = suave((u - t0) / (t1 - t0)), x = de[0] + (hasta[0] - de[0]) * m, y = de[1] + (hasta[1] - de[1]) * m - Math.sin(m * Math.PI) * alto * .035; let pi = 0, z = 9; for (const t of Q) { const v = u - t; if (v > -.07 && v < .10) pi = 1 - Math.abs(v) / .10; if (v >= 0 && v < .4) z = v; } mueve(dedo, `translate(${f2(x)}px,${f2(y)}px) scale(${f2(1 - .16 * Math.max(0, pi))})`); op(dedo, Math.min(suave((u - Q[0] + .75) / .2), 1 - suave((u - Q[4] - .8) / .3))); op(pulso, z < .4 ? 1 - z / .4 : 0); if (z < .4) mueve(pulso, `translate(${f2(x)}px,${f2(y)}px) scale(${f2(.3 + 1.5 * sale(z / .4))})`); }
    // rasgos: cuentan piezas distintas, y Scout sube al atarse la pañoleta
    const caidas = G.compra.map((t) => u >= t + BOTE[1]), son = (r) => PIEZAS.reduce((n, p, i) => n + (caidas[i] && p.rasgos.includes(r) ? 1 : 0), 0), CU = { scout: 1 + SC.filter((t) => u >= t).length, aragon: 1 + son('aragon'), hambre: 1 + son('hambre'), jardin: son('jardin'), terraza: son('terraza') };
    for (const f of filas) { const n = CU[f.r], pa = RASGO[f.r][1], j = pa.filter((x) => n >= x).length, met = !j ? '' : j === pa.length && pa.length > 2 ? 'oro' : METAL[Math.min(j, 2)]; texto(f.n, String(n)); for (const x of METAL) if (x) clase(f.x, x, x === met); clase(f.e, 'tb-on', !!j); f.pasos.forEach((e, i) => clase(e, 'tb-ya', n >= pa[i] && (i === pa.length - 1 || n < pa[i + 1]))); op(f.e, n ? 1 : 0); const ts = f.r === 'scout' ? SC : G.compra.filter((_, i) => PIEZAS[i].rasgos.includes(f.r)).map((t) => t + BOTE[1]); let z = 0; for (const t of ts) { const v = u - t; if (v > 0 && v < .35) z = Math.sin(v / .35 * Math.PI); } mueve(f.e, `scale(${f2(1 + .13 * z + (f.r === 'scout' && w > 0 ? .22 * Math.exp(-w * 2.5) : 0))})`); }
    // barras
    barras.forEach((b, i) => { const v = u - b.t, o = Math.min(lim(v / .12), 1 - suave((u - G.listos - .15) / .3)); op(b.e, o); if (o <= 0) return; const [x, y, z] = sitio(i, ancho, alto); if (z < 0) { op(b.e, 0); return; } mueve(b.e, `translate(${f2(x)}px,${f2(y)}px) translate(-50%,-100%)`); const n = rebota((v - .05) / .35); mueve(b.es, `scale(${f2(n + (w > 0 && i !== 6 ? .5 * Math.exp(-w * 4) : 0))})`); mueve(b.m, `scaleX(${f2(w > 0 && i !== 6 ? 1 - .0 * w : .18 + .10 * (i % 4))})`); });
    // SCOUT 6 y ¡LISTOS!
    { const o = Math.min(lim(w / .06), 1 - suave((w - 1.45) / .28)); op(si, o); if (o > 0) { mueve(si, `translate(-50%,-50%) scale(${f2(1 + 1.1 * (1 - sale(w / .24)) + .03 * w)})`); LS.forEach((e, i) => mueve(e, `translateY(${f2(-.10 * Math.sin(lim((w - .16 - i * .035) / .3) * Math.PI))}em)`)); op(si.lastChild, suave((w - .30) / .2)); } }
    { const v = u - G.listos, o = Math.min(lim(v / .05), 1 - suave((v - 1.5) / .35)); op(LL, o); if (o > 0) mueve(LL, `translate(-50%,-50%) rotate(-4deg) scale(${f2(1 + 1.3 * (1 - sale(v / .20)) + .025 * v)})`); }
    void CAE;
  }
  return { raiz, paso, mide() { ancho = 0; }, fuera() { raiz.remove(); raiz.hidden = true; puesto = false; } };
}
