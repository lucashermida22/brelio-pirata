// La interfaz de la partida, en piezas sueltas: cada una devuelve un elemento que coloca y mueve quien monta la escena. Dibujo propio; estilos en interfaz.css, con --u, un punto de una pantalla de 1080 de alto.
//   retrato({ foto, nombre, corte })   corte: [x, y, lado] de la foto que se enseña, en tantos por uno; sin foto, la rueda del que falta.   .enciende(1 | 0)
//   barra({ nombre, nivel })           .vida(0..1)   se coloca con left y top, encima de la cabeza
//   mapa({ circulos, dragon, vacio })  .anillo(radio en metros | null)  .ping(x, z)
//   aviso(texto, cuenta) · frase(quien, texto)
import './interfaz.css';
const pon = (clase, dentro = '', tag = 'div') => { const e = document.createElement(tag); e.className = clase; e.innerHTML = dentro; return e; };
const texto = (clase, t, tag = 'span') => { const e = pon(clase, '', tag); e.textContent = t; return e; };

export function retrato({ foto, nombre, corte = [0, 0, 1] }) {
  const e = pon('pa-retrato', '<i class="pa-cara"></i><svg viewBox="0 0 100 100"><path d="M50 2 L62 10 L88 24 L92 50 L88 76 L62 90 L50 98 L38 90 L12 76 L8 50 L12 24 L38 10 Z" class="pa-marco"/><path d="M50 9 L82 27 L85 50 L82 73 L50 91 L18 73 L15 50 L18 27 Z" class="pa-fino"/></svg>');
  if (foto) { const [x, y, l] = corte, c = e.firstChild; c.style.backgroundImage = `url("${foto}")`; c.style.backgroundSize = `${100 / l}% auto`; c.style.setProperty('--x', x / l); c.style.setProperty('--y', y / l); c.style.backgroundPosition = `calc(var(--cara) * ${-x / l}) calc(var(--cara) * ${-y / l})`; } else e.firstChild.append(pon('pa-rueda'));
  e.append(texto('pa-quien', nombre)); e.classList.toggle('falta', !foto); return Object.assign(e, { enciende: (si) => e.classList.toggle('apagado', !si) });
}
export function barra({ nombre, nivel = 18, vida = 1 }) {
  const e = pon('pa-barra', '<b></b><div class="pa-vida"><i></i></div><div class="pa-mana"></div>'); e.firstChild.textContent = nivel; e.prepend(texto('pa-nombre', nombre)); e.vida = (x) => e.style.setProperty('--vida', x); e.vida(vida); return e;
}
// El mapa, a escala: un metro es una unidad. Las cuñas con equipo van en claro
export function mapa({ circulos, dragon, vacio, radio = 17, centro = 6.6, ventana = [0, -2, 20, 13] }) {
  const N = 'http://www.w3.org/2000/svg', p = (a, r) => `${(Math.sin(a) * r).toFixed(2)} ${(Math.cos(a) * r).toFixed(2)}`, g9 = Math.PI * 2 / 9, cunas = Array.from({ length: 8 }, (_, i) => { const a = (i - 4) * g9, viva = i < 2 || i > 5; return `<path d="M${p(a, centro)}L${p(a, radio)}A${radio} ${radio} 0 0 0 ${p(a + g9, radio)}L${p(a + g9, centro)}A${centro} ${centro} 0 0 1 ${p(a, centro)}Z" fill="${viva ? '#9a92b8' : '#574a6b'}" stroke="${viva ? '#7fe9ff' : '#3a6f8f'}" stroke-width=".55"/>`; }).join('');
  const e = pon('pa-mapa', `<svg viewBox="-25.2 -21 50.4 42"><rect x="-26" y="-21" width="52" height="42" fill="#1c1430"/><circle r="20.3" fill="#5b4664"/><circle r="17.7" fill="#d9c9c4"/>${cunas}<path d="M-2.8-6h5.600v-12h-5.600Z" fill="#c9b9bd"/><path d="M-2.8-18.500h5.600v1.900h-5.600Z" fill="#ff4b3e"/><circle r="6.5" fill="#e2b98a" stroke="#fff0cf" stroke-width=".6"/><circle r="4.7" fill="#2f5f83"/><path d="M-3-1.8h6v3.6h-6Z" fill="#d5333b" stroke="#fff0cf" stroke-width=".5"/><path d="M-1.3-1.2h2.6l-.8 2.5h-1Z" fill="#f2b56a"/><path d="M${ventana[0] - ventana[2]} ${ventana[1] - ventana[3]}h${ventana[2] * 2}l-3 ${ventana[3] * 2}h${6 - ventana[2] * 2}Z" fill="none" stroke="#fff" stroke-width=".45" opacity=".85"/></svg>`), g = e.firstChild;
  const nodo = (t, at) => { const n = document.createElementNS(N, t); for (const k in at) n.setAttribute(k, at[k]); g.append(n); return n; };
  circulos.forEach(([x, z], i) => nodo('circle', { cx: x, cy: z, r: 1.35, fill: i === vacio ? '#1c1430' : '#6ff08a', stroke: i === vacio ? '#8ff4ff' : '#12351f', 'stroke-width': 0.45 })); if (dragon) nodo('path', { d: `M${dragon[0]} ${dragon[1] - 2.8}l2.2 1.6 2.8-1.1-1.7 3.3-3.3 2.2-3.3-2.2-1.7-3.3 2.8 1.100Z`, fill: '#ff5b45', stroke: '#3b0d18', 'stroke-width': 0.4 });
  const aro = nodo('circle', { fill: 'none', stroke: '#ff7a2e', 'stroke-width': 0.9, visibility: 'hidden' });
  e.anillo = (r, x = 0, z = 0) => { if (r) { aro.setAttribute('r', r); aro.setAttribute('cx', x); aro.setAttribute('cy', z); } aro.setAttribute('visibility', r ? 'visible' : 'hidden'); }; e.ping = (x, z) => { const q = pon('pa-ping', '<i></i><i></i>'); q.style.left = `${((x + 25.2) / 50.4) * 100}%`; q.style.top = `${((z + 21) / 42) * 100}%`; e.append(q); return q; }; return e;
}
export function aviso(t, cuenta) { const e = pon('pa-aviso'); e.append(texto('', t)); if (cuenta) e.append(texto('', cuenta, 'em')); return e; }
export function frase(quien, t) { const e = pon('pa-frase'); e.append(texto('', `${quien}: `, 'b'), t); return e; }
