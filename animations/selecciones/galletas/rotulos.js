// Rótulos de «No vendemos galletas»: DOM por encima del lienzo. Los de texto salen del reloj u, sin estado: se puede saltar y rebobinar.
//   const R = crearRotulos(E, capa); en cada fotograma: R.empieza() · R.aviso(id, [x, y, z], v, tipo) para lo que va pegado al mundo · R.paso(u, { barra, pantalla: false }) · R.fuera() al acabar
// Los iconos son dibujos nuestros.
import './galletas.css';
import { G, ES, rebota, entre } from './reloj.js';
const h = (cls, ...hijos) => { const [t, c = ''] = cls.split('.'), e = document.createElement(t || 'div'); if (c) e.className = c.replace(/_/g, ' '); e.append(...hijos); return e; };
const svg = (caja, d) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${caja}" aria-hidden="true">${d}</svg>`; return t.content.firstChild; };
const pon = (e, k, v) => { const c = (e._c ||= {}); if (c[k] !== v) e.style[k] = c[k] = v; };      // solo toca el DOM si cambia
const op = (e, v) => pon(e, 'opacity', v <= 0 ? '0' : v >= 1 ? '1' : v.toFixed(3)), f = (x) => x.toFixed(3), TINTA = '#160d08';
const ESTRELLA = (x, c) => `<path transform="translate(${x} 0)" d="M22 3l5.6 12.6 13.700 1.4-10.300 9.200 3 13.500L22 32.700 10 39.700l3-13.500L2.700 17l13.700-1.400z" fill="${c}" stroke="${TINTA}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/>`;
const TIPOS = {
  duda: () => h('.gl-p', svg('0 0 50 62', `<path d="M5 6l20-3 20 3v32L25 58 5 38z" fill="#ffd21f" stroke="${TINTA}" stroke-width="4.500" stroke-linejoin="round"/><path d="M17.500 19.500c0-5 3.400-8 8-8s8 2.900 8 7.200c0 6.300-6.700 6.300-6.700 12.300" fill="none" stroke="${TINTA}" stroke-width="5.500" stroke-linecap="round"/><circle cx="26.700" cy="39.500" r="3.600" fill="${TINTA}"/>`)),
  corazon: () => h('.gl-p_cor', svg('0 0 44 40', `<path d="M22 37C9 27 3 20.500 3 13 3 7 7.500 3 13 3c4 0 7.200 2.300 9 5.700C23.800 5.300 27 3 31 3c5.500 0 10 4 10 10 0 7.500-6 14-19 24z" fill="#ff4d6a" stroke="${TINTA}" stroke-width="4" stroke-linejoin="round"/><path d="M10 12c.5-2.600 2-4 4.200-4.300" fill="none" stroke="#ffd0d8" stroke-width="3" stroke-linecap="round"/>`)),
  plata: () => h('.gl-p_est', svg('0 0 132 44', ESTRELLA(22, '#d5e0ec') + ESTRELLA(66, '#d5e0ec'))),
  oro: () => h('.gl-p_est', svg('0 0 132 44', ESTRELLA(0, '#ffce2e') + ESTRELLA(44, '#ffce2e') + ESTRELLA(88, '#ffce2e'))),
  ojo: () => h('.gl-p', svg('0 0 50 62', `<path d="M25 3l22 40H3z" fill="#ff3d2a" stroke="${TINTA}" stroke-width="4.500" stroke-linejoin="round"/><path d="M25 16v13" stroke="#fff" stroke-width="5.500" stroke-linecap="round"/><circle cx="25" cy="37" r="3.200" fill="#fff"/><path d="M19 50h12l-6 9z" fill="#ff3d2a" stroke="${TINTA}" stroke-width="3.500" stroke-linejoin="round"/>`)),
  mas: () => h('.gl-p_mas', '+1'),
};

// ---- textos: [entra, sale, clase, alto (cqh desde arriba), texto, segunda línea] ----
const TEXTOS = [
  [G.habla, ES.pregunta[1] - .1, 'chico', 80, '¿Eso son galletas?'],
  [G.grito, G.frase - .15, '', 8, '¡ANA!', 'scout de Jaca'],
  [G.frase, ES.ana[1] - .1, 'medio', 76, 'No vendemos galletas.'],
  [ES.regala[0] + .7, G.muerde1 - .5, 'chico', 80, 'No la vendo.'], [G.muerde1 - .45, G.avisos - .15, 'chico', 80, 'Te la doy.'],
  [G.jaca, G.ultimaHora + 2.2, 'titulo', 10, 'JACA'],
  [G.galletaaas, ES.persecucion[1] - .15, '', 8, '¡GALLETAAAAAS!'],
  [G.siempreListos, ES.campamento[1] - .2, 'medio', 78, '¡Siempre listos!'],
  [G.lata, ES.mochila[1] - 4.9, 'chico rojo', 80, '¡LA LATA!'], [G.saca[2], ES.mochila[1] - 1.7, 'chico', 80, '¿Pero cuánta cuerda llevas?'],
  [G.hilos, ES.hilos[1] - .15, 'titulo', 12, 'Hilos.'], [G.nooo, ES.hilos[1] - .15, 'chico rojo', 82, '¡NOOOOO!'],
  [G.pum, G.pum + 1.5, 'titulo rojo', 34, '¡PUM!'],
  [G.crac, G.coronita - .05, 'rojo', 14, '¡CRAC!'], [G.coronita - .75, G.coronita - .05, 'chico', 82, '¡Eso es una…!'], [G.coronita, G.base + .4, 'medio', 80, 'Es una coronita.'],
];
const LETRA = ['No vendemos galletas, | no vendemos, no señor;', 'que esta lata que tú miras | es la caja del hilador.', 'Sal, Anica, a la ventana, | que ha venido la ronda ya:', 'si no tienes tú galletas, | ¡coronitas nos darás!'];
const NUM = 49458678;

export function crearRotulos(E, capa) {
  const R = h('.gl'), T = TEXTOS.map(([a, b, c, y, t, s]) => { const e = h('.gl-g' + (c ? '_' + c.replace(' ', '_') : ''), h('b', t), ...(s ? [h('small', s)] : [])); e.style.top = y + 'cqh'; e.hidden = true; R.append(e); return [a, b, e]; });
  const num = h('b', '0'), cuenta = h('.gl-n', h('small', 'VECES QUE LO HA DICHO HOY'), num), n = h('b', '0 / 10'), celdas = Array.from({ length: 10 }, () => h('i')), barra = h('.gl-b', h('p', 'GALLETAS', n), h('div', ...celdas));
  const hora = h('.gl-u', h('small', 'ÚLTIMA HORA'), h('b', 'SE LLEVAN A UNA SCOUT EN JACA'), h('p', 'Móvil: unas galletas que no vende · Los sospechosos huyen al trote · Se busca a un ciervo de unos cien kilos'));
  const letra = h('.gl-l'), marca = h('.gl-m', h('b', 'C. DE ARAGÓN'), h('b', '1 - 0'), h('b', 'GALLETAS')); for (const e of [cuenta, barra, hora, letra, marca]) { e.hidden = true; R.append(e); } capa.append(R); let verso = -1, palabras = [];
  const P = new Map(); let w = 0, alto = 0;
  // entra de golpe, se va creciendo un pelo
  const anima = (e, u, a, b, de = 2.1) => { const si = u >= a && u < b; if (e.hidden === si) e.hidden = !si; if (!si) return false; const i = rebota((u - a) / .26), o = entre(u, b - .16, b); op(e, Math.min(1, (u - a) / .07) * (1 - o)); pon(e, 'transform', `scale(${f((de + (1 - de) * i) * (1 + .06 * o))})`); return true; };
  return {
    root: R,
    empieza() { for (const p of P.values()) p.vivo = false; w = R.clientWidth; alto = R.clientHeight; },
    /** algo pegado a un punto del mundo. v: segundos desde que sale (negativo: aún no); dura: cuándo se va */
    aviso(id, p, v, tipo = 'duda', { dura = 99, sube = 0, talla = 1, gira = 0 } = {}) {
      if (v < 0 || v >= dura) return; let o = P.get(id); if (!o || o.tipo !== tipo) { o?.e.remove(); o = { e: TIPOS[tipo](), tipo }; R.append(o.e); P.set(id, o); }
      const [x, y, z] = E.project(p, w, alto); if (!(z > 0)) return; o.vivo = true; const k = rebota(v / .24) * talla, s = v > dura - .2 ? (dura - v) / .2 : 1; op(o.e, s); pon(o.e, 'transform', `translate(${x.toFixed(1)}px,${(y - sube * v * alto * .1).toFixed(1)}px) rotate(${f(gira + (tipo === 'duda' ? 5 * Math.sin(v * 9) * Math.exp(-v * 1.5) : 0))}deg) scale(${f(k)})`);
    },
    /** barra: null o { n, v } galletas comidas y segundos desde la última */
    paso(u, { barra: b = null, limpio = false } = {}) {
      if (R.hidden !== limpio) R.hidden = limpio; if (limpio) return;
      for (const p of P.values()) if (p.e.hidden === p.vivo) p.e.hidden = !p.vivo;
      for (const [a, z, e] of T) anima(e, u, a, z);
      if (anima(cuenta, u, G.contador, ES.ana[1] - .1, 1.4)) { const k = Math.min(1, (u - G.contador) / 1.7), x = Math.floor(NUM * k ** 4).toLocaleString('es-ES'); if (num.textContent !== x) num.textContent = x; }
      barra.hidden = !b; if (b) { const t = b.n + ' / 10'; if (n.textContent !== t) { n.textContent = t; celdas.forEach((c, i) => c.classList.toggle('si', i < b.n)); barra.classList.toggle('lleno', b.n >= 10); } const g = 1 + .10 * Math.exp(-b.v * 9), t2 = b.n >= 10 ? Math.sin(u * 61) * .5 : 0; pon(barra, 'transform', `translate(${f(t2)}cqw,0) scale(${f(g)})`); op(barra, b.op ?? 1); }
      { const a = G.ultimaHora, z = ES.seLaLlevan[1] + .1, si = u >= a && u < z; if (hora.hidden === si) hora.hidden = !si; if (si) { const k = 1 - (1 - Math.min(1, (u - a) / .4)) ** 3; pon(hora, 'transform', `translateX(${f((k - 1) * 110)}%)`); } }
      { let i = -1; G.canta.forEach((t, k) => { if (u >= t) i = k; }); if (u >= ES.ronda[1]) i = -1; const si = i >= 0; if (letra.hidden === si) letra.hidden = !si; if (si) { if (i !== verso) { verso = i; const L = LETRA[i].split(' '), t0 = G.canta[i], d = 2.35 / LETRA[i].length; let c = 0; palabras = []; letra.replaceChildren(...L.map((x) => { if (x === '|') return h('br'); const e = h('b', x); palabras.push([t0 + c * d, e]); c += x.length + 1; return e; })); } for (const [t, e] of palabras) { const y = u >= t; if (e._y !== y) { e._y = y; e.classList.toggle('si', y); } } } }
      { const a = G.marcador, si = u >= a; if (marca.hidden === si) marca.hidden = !si; if (si) { const k = rebota((u - a) / .3); pon(marca, 'transform', `translate(-50%,${f((1 - k) * 220)}%)`); } }
    },
    fuera() { R.hidden = true; for (const p of P.values()) p.e.remove(); P.clear(); }, quita() { R.remove(); },
  };
}
