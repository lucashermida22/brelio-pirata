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
// El mapa es un esquema: lo de dentro va al doble de su sitio, para que los puntos no se pisen
export function mapa({ circulos, dragon, vacio, medios = [39, 31], ventana = [0, 4, 23, 16] }) {
  const N = 'http://www.w3.org/2000/svg', [a, b] = medios, d = Array.from({ length: 48 }, (_, i) => { const q = (i / 48) * Math.PI * 2, r = i % 2 ? 1.28 : 1.22; return `${i ? 'L' : 'M'}${(Math.cos(q) * a * r).toFixed(1)} ${(Math.sin(q) * b * r).toFixed(1)}`; }).join('') + 'Z', e = pon('pa-mapa', `<svg viewBox="-54 -45 108 90"><defs><radialGradient id="pa-ar"><stop offset="0" stop-color="#e9c994"/><stop offset="1" stop-color="#b98a5c"/></radialGradient></defs><rect x="-54" y="-45" width="108" height="90" fill="#1c1430"/><path d="${d}" fill="#6d4b57" stroke="#2a1630" stroke-width="1"/><ellipse rx="${a}" ry="${b}" fill="url(#pa-ar)" stroke="#ffd98a" stroke-width="1"/><g fill="none" stroke="#2f5f83" stroke-width="2.4"><circle r="13.4"/><circle r="24"/></g><path d="M0-5.6L1.6-1.6 5.6 0 1.6 1.6 0 5.6-1.6 1.6-5.6 0-1.6-1.6Z" fill="#2f5f83"/><path d="M${ventana[0] - ventana[2]} ${ventana[1] - ventana[3]}h${ventana[2] * 2}l-2 ${ventana[3] * 2}h${4 - ventana[2] * 2}Z" fill="none" stroke="#fff" stroke-width=".9"/></svg>`), g = e.firstChild;
  const nodo = (t, at) => { const n = document.createElementNS(N, t); for (const k in at) n.setAttribute(k, at[k]); g.append(n); return n; };
  circulos.forEach(([x, z], i) => nodo('circle', { cx: x * 2.1, cy: z * 1.9, r: 2.3, fill: i === vacio ? '#1c1430' : '#6ff08a', stroke: i === vacio ? '#8ff4ff' : '#12351f', 'stroke-width': 0.8 })); if (dragon) nodo('path', { d: `M${dragon[0]} ${dragon[1] * 1.9 - 5}l4 3 5-2-3 6-6 4-6-4-3-6 5 2Z`, fill: '#ff5b45', stroke: '#3b0d18', 'stroke-width': 0.8 });
  const aro = nodo('circle', { fill: 'none', stroke: '#ff7a2e', 'stroke-width': 1.6, visibility: 'hidden' });
  e.anillo = (r, x = 0, z = 0) => { if (r) { aro.setAttribute('r', r); aro.setAttribute('cx', x); aro.setAttribute('cy', z); } aro.setAttribute('visibility', r ? 'visible' : 'hidden'); }; e.ping = (x, z) => { const p = pon('pa-ping', '<i></i><i></i>'); p.style.left = `${((x * 2.1 + 54) / 108) * 100}%`; p.style.top = `${((z * 1.9 + 45) / 90) * 100}%`; e.append(p); return p; }; return e;
}
export function aviso(t, cuenta) { const e = pon('pa-aviso'); e.append(texto('', t)); if (cuenta) e.append(texto('', cuenta, 'em')); return e; }
export function frase(quien, t) { const e = pon('pa-frase'); e.append(texto('', `${quien}: `, 'b'), t); return e; }
