// Rótulos del especial de Ana: DOM por encima del lienzo. Todo sale del reloj u de la escena (segundos), sin estado: se puede saltar y rebobinar.
//   const r = crearRotulos(ctx.fx); r.paso(u) en cada fotograma; r.fuera() al acabar
//   pantalla('senyera' | 'marcador', rival) → lienzo de 1024×576 para los videomarcadores del estadio
import './ana.css';
import { font } from '../people/kits.js';

const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sale = (x) => 1 - (1 - lim(x)) ** 3, suave = (x) => (x = lim(x)) * x * (3 - 2 * x), azar = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const rebota = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);      // se pasa un poco y vuelve
const h = (cls, ...hijos) => { const [tag, c = ''] = cls.split('.'), e = document.createElement(tag || 'div'); if (c) e.className = c; e.append(...hijos); return e; };
const svg = (cls, caja, d) => { const e = h('i.' + cls); e.innerHTML = `<svg viewBox="${caja}" aria-hidden="true"><path d="${d}"/></svg>`; return e; };      // dibujados: algunos móviles los cambian por un emoji
const visto = () => svg('an-ok', '0 0 24 24', 'M3 13.2 6.4 10l3.9 4.3C13 9.2 16.6 5.3 21.6 2.500l.6 1C17.4 8 13.8 13.6 11 20.600z');
const corazon = () => svg('an-co', '0 0 24 22', 'M12 21C5 15 1 11.4 1 6.9 1 3.5 3.6 1 6.8 1 9 1 11 2.2 12 4.1 13 2.2 15 1 17.2 1 20.4 1 23 3.5 23 6.9 23 11.4 19 15 12 21z');
const pon = (e, k, v) => { const c = (e._c ||= {}); if (c[k] !== v) e.style[k] = c[k] = v; };      // solo toca el DOM si cambia
const op = (e, v) => pon(e, 'opacity', v <= 0 ? '0' : v >= 1 ? '1' : v.toFixed(3)), mueve = (e, v) => pon(e, 'transform', v), f2 = (x) => x.toFixed(2);

// ---- subtítulos: [entra, sale, texto]; «/» salta de línea y «@t» descubre lo que sigue en el segundo t ----
const SUB = [
  [5.42, 7.85, 'Interrumpimos este partido/por algo más importante.'], [8.24, 9.68, 'Esto es el Alto Aragón:'], [9.72, 12.1, 'montañas, frío@10.88  y gente cabezona.'], [12.16, 13, 'Con razón.'],
  [13.12, 14.58, 'Año mil treinta y cinco:'], [14.62, 16.38, 'Ramiro Primero estrena reino.'], [16.44, 17.86, 'Su nieto, Ramiro el Monje,'], [17.9, 18.96, 'tiene doce nobles'], [19, 20.05, 'que no le hacen caso.'],
  [20.23, 22.53, 'Cuenta la leyenda que hizo una campana'], [22.57, 23, 'con sus cabezas.'], [23.04, 25.15, 'Nadie volvió a llegar tarde/a una reunión.'],
  [25.3, 26.46, 'Luego promete a su hija Petronila,'], [26.5, 27.36, 'de un añito,'], [27.4, 28.78, 'al conde de Barcelona.'], [28.91, 30.22, 'Aragón pone la corona.'], [30.3, 30.98, 'Barcelona,'], [31.02, 31.76, 'la playa.'],
  [31.82, 33.2, 'Y entonces llega él.'], [33.38, 34.5, '¡JAIME Primero!'], [34.58, 36.05, 'Jaume, para los de la playa.'], [36.22, 37.46, 'Rey a los cinco años,'], [37.5, 39.1, 'criado por templarios en Monzón.'], [39.19, 40.1, 'Huesca, claro.'],
  [40.21, 41.86, 'Con veintiuno conquista Mallorca.'], [41.91, 43.2, 'Con treinta, Valencia.'], [43.38, 44.06, '¿Y Cataluña?'], [44.12, 45.66, 'No hizo falta:@44.98  venía de serie,'], [45.7, 46.95, 'herencia de su padre.'],
  [47.05, 49.05, 'En Valencia le clavan/una flecha en la cabeza.'], [49.12, 51.2, 'Se la quita de un manotazo/y vuelve riéndose,'], [51.26, 52.18, 'para no preocupar.'], [52.24, 52.91, 'Cabezón,'], [52.95, 53.75, 'pero de verdad.'],
  [53.85, 57.12, 'Después,@54.46  Cerdeña,@55.35  Sicilia,/@56.13 Nápoles,@56.65  Atenas.'], [57.2, 59.75, '¡Ni los peces salían del agua/sin las cuatro barras!'],
  [59.94, 63.3, 'Casi mil años de reyes,/castillos y batallas.'], [63.58, 64.26, 'Todo…'], [64.31, 65.75, 'para llegar a ella.'], [66.65, 68.75, 'De Aragón, ¿vale? Súper aragonesa.'], [68.95, 69.94, '¡Final del partido!'], [70, 71.75, '¡Gana la Corona de Aragón!'],
];
function subtitulos() {
  const e = h('.an-sub'), P = h('p'); let i = -1, tramos = []; e.append(P); e.hidden = true;
  return [e, (u) => {
    if (!(i >= 0 && u >= SUB[i][0] && u < SUB[i][1])) {
      const j = SUB.findIndex((s) => u >= s[0] && u < s[1]); if (j === i) return; i = j; e.hidden = j < 0; tramos = []; if (j < 0) return;
      P.replaceChildren(...SUB[j][2].split('/').map((l) => h('span', ...l.split(/(?=@)/).map((t) => { const m = /^@([\d.]+) (.*)/.exec(t), b = h('b', m ? m[2] : t); if (m) tramos.push([+m[1], b]); return b; }))));
    }
    for (const [t, b] of tramos) op(b, u < t ? 0 : 1);
  }];
}

// ---- piezas: [entra, sale, elemento, (t, falta, u) => pinta] ----
// Título de documental. lado: '' centrado abajo · izq · der · tercio (faldón con las barras delante)
function titulo(a, b, lado, tit, sub, nota, extra) {
  const T = h('h2', ...[tit].flat()), L = h('i.an-l'), S = h('p', ...[sub].flat()), N = nota && h('small', nota), e = h('.an-t ' + lado, h('.an-c', T, L, S, ...(N ? [N] : [])));
  return [a, b, e, (t, r, u) => { op(e, Math.min(lim(t / .35), lim(r / .28))); mueve(T, `translateY(${f2((1 - sale(t / .6)) * .5)}em)`); mueve(L, `scale${lado.startsWith('tercio') ? 'Y' : 'X'}(${f2(sale(t / .7))})`); op(S, lim((t - .3) / .35)); if (N) op(N, lim((t - .95) / .35)); extra?.(t, r, u); }];
}
const letras = (txt, L) => txt.split(' ').flatMap((p, i) => [i ? ' ' : '', h('span.an-pal', ...[...p].map((c) => { const s = h('b', c); L.push(s); return s; }))]);

function cierzo() {      // «Alto Aragón» dura lo que tarda en levantarse el viento. La primera A de ARAGÓN, cabezona, aguanta un poco más
  const A = [], B = [], tit = letras('ALTO ARAGÓN', A), sub = letras('Aquí hace frío y se dice que hace fresco', B), TERCA = 4;
  const [a, b, e, base] = titulo(8.3, 13.05, 'izq cierzo', tit, sub), linea = e.querySelector('.an-l');
  const L = [...A.map((s, i) => [s, 11.2 + (1 - i / A.length) * .3 + azar(i) * .1, i]), ...B.map((s, i) => [s, 11.26 + (1 - i / B.length) * .36 + azar(i + 40) * .1, i + 40])]; L[TERCA][1] = 11.97;
  const vuela = (s, k, i, m = 1) => { const r = azar(i + 7), q = azar(i + 71), v = azar(i + 133);
    mueve(s, `translate(${f2((k * 26 + k * k * (74 + 60 * r)) * m)}cqw,${f2(-Math.sin(k * (2.6 + 2 * q)) * (6 + 20 * r) + k * k * 24 * (q - .45) + Math.sin(k * 15 + i) * 1.6 * lim(k * 5))}cqh) perspective(9em) rotateZ(${f2(k * (240 + 620 * v))}deg) rotateY(${f2(k * (q - .3) * 700)}deg) rotateX(${f2(k * r * 420)}deg) scale(${f2(1 + k * (r - .25) * .9)})`); };
  return [a, b, e, (t, r, u) => {
    base(t, r, u); const pre = lim((u - 10.7) / .5) ** 2;
    for (const [s, sal, i] of L) {
      if (u > sal) vuela(s, u - sal, i);
      else if (!pre) mueve(s, 'none');
      else { const terca = i === TERCA ? lim((u - 11.35) / .4) : 0; mueve(s, `translate(${f2(terca * (.25 + .05 * Math.sin(u * 71)))}em,${f2(-terca * .12 * (1 + Math.sin(u * 53)))}em) skewX(${f2(-pre * (11 + 5 * Math.sin(u * 38 + i * 1.7)) - terca * (16 + 7 * Math.sin(u * 61)))}deg) rotate(${f2(terca * (14 + 5 * Math.sin(u * 47)))}deg)`); }
    }
    if (u > 11.42) vuela(linea, u - 11.42, 3, .9);
  }];
}
function rafagas() {
  const e = h('.an-viento'), R = Array.from({ length: 11 }, (_, i) => { const s = h('i'); s.style.top = f2(16 + 66 * azar(i + 3)) + 'cqh'; s.style.width = f2(26 + 34 * azar(i + 31)) + 'cqw'; e.append(s); return [s, i * .115 + azar(i) * .06, .36 + .2 * azar(i + 9)]; });
  return [10.95, 12.95, e, (t) => { for (const [s, d, T] of R) { const k = lim((t - d) / T); op(s, Math.sin(k * Math.PI) * .8); mueve(s, `translateX(${f2(-60 + 165 * k)}cqw) rotate(${f2(-1.5 + 3 * k)}deg)`); } }];
}
function cierzoGana() {
  const e = h('.an-t izq gana', h('.an-c', h('p', 'Cierzo: 1 – Rótulo: 0'))), p = e.querySelector('p');
  return [11.8, 13.05, e, (t, r, u) => { op(e, lim(t / .2)); mueve(p, `skewX(${f2(-3 - 2.5 * Math.sin(u * 23) * Math.exp(-t * 1.5))}deg)`); }];
}

function alerta() {
  const caballo = h('em', ' A caballo.'), punto = h('i.an-pu'), caja = h('.an-ac', h('.an-ta', punto, 'Última hora'), h('.an-tx', h('h2', 'INTERRUMPIMOS EL PARTIDO'), h('p', 'Alguien ha entrado al campo.', caballo))), e = h('.an-al', caja);
  return [.6, 5.25, e, (t, r) => { const k = sale(t / .45), s = 1 - suave(r / .3); mueve(caja, `translateX(${f2(-115 * (1 - k) - 115 * s)}%)`); op(caja, lim(t / .12)); op(punto, t % 1 < .6 ? 1 : .15); op(caballo, lim((t - 2.1) / .12)); }];
}
function etiqueta(a, lado, tit, sub) {      // cartela de museo
  const c = h('.an-ca', h('b', tit), h('span', sub)), e = h('.an-et ' + lado, c); return [a, 31.72, e, (t) => { op(c, lim(t / .1)); mueve(c, `translateY(${f2((1 - rebota(t / .32)) * 60)}%)`); }];
}
function jaime() {
  const T = h('h2', 'JAIME I'), L = h('i.an-l'), S = h('p', 'El Conquistador'), J = h('span.an-pe', 'Jaume I (edición playa)'), C = h('.an-c', h('.an-gr', T, J), L, S), e = h('.an-t jaime', C);
  return [33.38, 36.08, e, (t, r) => {
    const g = 1 + 1.9 * (1 - sale(t / .15)) + .014 * t, z = Math.exp(-8 * t) * lim((t - .08) / .05); op(C, Math.min(lim(t / .05), lim(r / .12))); mueve(C, `translate(${f2(z * 1.1 * Math.sin(t * 74))}cqw,${f2(z * 1.7 * Math.cos(t * 61))}cqh) scale(${g.toFixed(4)})`);
    mueve(L, `scaleX(${f2(sale((t - .15) / .5))})`); op(S, lim((t - .3) / .25)); const k = t - 1.2; op(J, lim(k / .06)); mueve(J, `rotate(${f2(-7 + 16 * Math.exp(-6 * Math.max(0, k)) * Math.cos(k * 22))}deg) scale(${f2(k < 0 ? 0 : rebota(k / .25))})`);
  }];
}
function monzon() {
  const V = visto(), raya = h('i.an-ra'), claro = h('em', 'claro'), H = h('span.an-hu', 'HUESCA', raya, V, claro);
  return titulo(36.3, 40.1, 'tercio', ['MONZÓN, ', H], '5 años. Profesión: rey. Guardería: los templarios.', '', (t, r, u) => { const k = u - 39.74; if (r < .3) op(raya.closest('.an-t'), lim(r / .05)); mueve(raya, `scaleX(${f2(sale((u - 39.19) / .3))})`); op(V, lim(k / .04)); op(claro, lim((k - .03) / .06)); mueve(V, `rotate(${f2(-12 * (1 - lim(k / .12)))}deg) scale(${f2(k < 0 ? 0 : 1.9 - .9 * sale(k / .14))})`); });
}
function tareas() {      // la lista de la conquista, en un papel: [aparece, se tacha, tierra, coletilla]
  const D = [[0, 41.2, 'Mallorca', '1229'], [0, 42.6, 'Valencia', '1238'], [43.38, 45.1, 'Cataluña', 'venía de serie']].map(([a, b, n, c]) => { const V = visto(), C = h('em', c), f = h('li', h('i.an-cu', V), h('span', n), C); return [a, b, V, C, f]; });
  const papel = h('.an-pa', h('h3', 'Cosas que hacer'), h('ul', ...D.map((d) => d[4]))), e = h('.an-li', papel);
  return [40.35, 46.85, e, (t, r, u) => {
    let golpe = 0; for (const [a, b, V, C, f] of D) { const k = u - b; op(f, a ? lim((u - a) / .12) : 1); op(V, lim(k / .04)); mueve(V, `scale(${f2(k < 0 ? 0 : 2.6 - 1.6 * sale(k / .13))}) rotate(${f2(-6 + 14 * (1 - sale(k / .2)))}deg)`); op(C, lim((k - .08) / .1)); if (k > 0) golpe = Math.max(golpe, Math.exp(-9 * k) * Math.sin(k * 40)); }
    op(papel, Math.min(lim(t / .2), lim(r / .2))); mueve(papel, `translateY(${f2(-30 * (1 - sale(t / .45)))}%) rotate(${f2(1.6 + 2 * golpe)}deg) scale(${f2(1 + .03 * golpe)})`);
  }];
}
function clonc() { const b = h('b', '¡CLONC!'), e = h('.an-cl', b); return [48.75, 49.48, e, (t, r) => { op(b, Math.min(lim(t / .03), lim(r / .15))); mueve(b, `rotate(${f2(-7 + 9 * Math.exp(-7 * t) * Math.sin(t * 46))}deg) scale(${f2(1.7 - .7 * sale(t / .12) + t * .06)})`); }]; }
function plazas() {
  const N = [[54.5, 'CERDEÑA'], [55.4, 'SICILIA'], [56.2, 'NÁPOLES'], [56.7, 'ATENAS']].map(([t, n]) => { const s = h('span', h('b', n)); return [t, s, s.firstChild]; }), S = h('p', 'Los peces, con la equipación oficial'), L = h('i.an-l'), e = h('.an-t plazas', h('.an-c', h('.an-fi', ...N.map((n) => n[1])), L, S));
  return [54.45, 59.72, e, (t, r, u) => { op(e, lim(r / .25)); N.forEach(([a, m, s], i) => { const k = u - a; op(m, lim(k / .05)); mueve(s, `scale(${f2(1 + 1.3 * (1 - sale(k / .15)))}) rotate(${f2((i % 2 ? 5 : -5) * (1 - sale(k / .25)))}deg)`); }); mueve(L, `scaleX(${f2(sale((u - 57.1) / .5))})`); op(S, lim((u - 57.3) / .3)); mueve(S, `translateY(${f2(1.2 * (1 - rebota((u - 57.3) / .4)))}em)`); }];
}
function nombre() { const b = h('b', 'Ana.'), e = h('.an-an', b); return [66, 68.75, e, (t, r) => { op(e, Math.min(suave(t / .4), lim(r / .25))); mueve(b, `scale(${(.96 + .04 * sale(t / 1.6)).toFixed(4)})`); }]; }
function marcador() {
  const uno = h('b', '1'), G = h('.an-go', h('i.an-se'), h('span', 'Gol: '), h('b', 'Ana'), h('span', ' (minuto 90 y toda la vida)')), F = h('.an-fa', h('.an-eq', h('i.an-se'), h('span', 'CORONA DE ARAGÓN')), h('.an-nu', uno, h('i', '–'), h('b', '0')), h('.an-eq', h('span', 'RESTO DEL MUNDO'), svg('an-mu', '-12 -12 24 24', 'M0-11A11 11 0 1 0 0 11 11 11 0 1 0 0-11zM-11 0H11M0-11V11M0-11C-7-5-7 5 0 11 7 5 7-5 0-11M-9.5-5.500H9.500M-9.5 5.500H9.5'))), T = h('.an-fn', 'FINAL'), e = h('.an-ma', T, F, G);
  return [70, 75.1, e, (t) => { op(e, 1); mueve(F, `scaleX(${f2(sale((t - .1) / .5))})`); op(F, lim(t / .15)); op(T, lim((t - .3) / .2)); mueve(T, `translateY(${f2(60 * (1 - sale((t - .3) / .35)))}%)`); mueve(uno, `scale(${f2(1 + 1.4 * Math.exp(-6 * Math.max(0, t - .5)) * lim(t / .5))})`); op(G, lim((t - 1.2) / .3)); mueve(G, `translateY(${f2(-70 * (1 - sale((t - 1.2) / .45)))}%)`); }];
}
function paraAna() {
  const T = h('h2', 'Para Ana'), L = h('i.an-l'), K = corazon(), e = h('.an-t final', h('.an-c', T, L, K));
  return [77.6, 81.6, e, (t, r) => { op(e, Math.min(suave(t / .7), suave(r / .6))); mueve(T, `translateY(${f2(.35 * (1 - sale(t / 1.1)))}em)`); mueve(L, `scaleX(${f2(sale((t - .25) / .9))})`); const k = t - .9; op(K, lim(k / .2)); mueve(K, `scale(${f2(rebota(k / .5) * (1 + .13 * Math.max(0, Math.sin(k * 6.3)) ** 6))})`); }];
}

export function crearRotulos(host) {
  const root = h('.ana'), up = h('i.an-b sup'), down = h('i.an-b inf'), [sub, habla] = subtitulos(); root.setAttribute('aria-hidden', 'true'); root.hidden = true;
  const P = [
    alerta(), rafagas(), cierzo(), cierzoGana(),
    titulo(13.1, 16.36, 'izq cifra', '1035', 'Ramiro I, primer rey de Aragón', 'Reino a estrenar. Exterior. Muy buenas vistas.'),
    titulo(16.6, 19.95, 'tercio', 'RAMIRO II, EL MONJE', 'Quería paz. Le tocaron doce nobles.'), titulo(22.75, 25.15, 'izq', 'HUESCA', 'La reunión más puntual de la historia'),
    titulo(25.4, 28.76, 'izq', 'PETRONILA', '1 año. Un reino y cuatro dientes.'), etiqueta(29.9, 'iz', 'Aragón', 'la corona'), etiqueta(31.02, 'de', 'Barcelona', 'la playa'),
    jaime(), monzon(), tareas(), clonc(), titulo(50.4, 52.15, 'tercio', 'PARTE DEL REY', 'Está bien. Que no llaméis.'), plazas(), titulo(62.55, 65.5, 'izq', 'JACA', 'Primera capital del Reino de Aragón', 'Lo mejor de Aragón sale de aquí.'), nombre(), titulo(75.2, 77.15, 'tercio libre', 'ZARAGOZA', 'Ya se han enterado.'), marcador(), paraAna(),
  ];
  for (const p of P) p[2].hidden = true; root.append(...P.map((p) => p[2]), up, down, sub); host?.append(root); let antes = NaN;
  return {
    paso(u) {
      if (u === antes) return; antes = u; if (root.hidden) root.hidden = false;
      const c = suave((u - 7.6) / .55) * (1 - suave((u - 68.7) / .5)); mueve(up, `translateY(${f2(-101 * (1 - c))}%)`); mueve(down, `translateY(${f2(101 * (1 - c))}%)`);
      for (const [a, b, e, f] of P) { const on = u >= a && u < b; if (e.hidden === on) e.hidden = !on; if (on) f(u - a, b - u, u); }
      habla(u);
    },
    fuera() { root.hidden = true; antes = NaN; },
  };
}

// ---- videomarcadores del estadio ----
export function pantalla(cual, equipoRival) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = c.width = 1024, H = c.height = 576, ORO = '#f9c62f', ROJO = '#c60b2a';
  const barras = (x, y, w, h) => { g.fillStyle = ORO; g.fillRect(x, y, w, h); g.fillStyle = ROJO; for (let i = 1; i < 9; i += 2) g.fillRect(x + (w * i) / 9, y, w / 9, h); };
  const pinta = (t, x, y, px, max, w = 800, col = '#fff') => { g.font = font(px, w); const m = g.measureText(t).width; if (m > max) g.font = font((px * max) / m, w); g.fillStyle = col; g.fillText(t, x, y); }; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (cual !== 'marcador') {
    barras(0, 0, W, H); for (let x = 0; x < W; x += 4) { const v = Math.sin(x * .012 + .6) * .6 + Math.sin(x * .031) * .4; g.fillStyle = v > 0 ? `rgba(255,255,255,${v * .13})` : `rgba(50,0,0,${-v * .2})`; g.fillRect(x, 0, 4, H); }      // ondea un poco
    g.fillStyle = 'rgba(12,6,8,.86)'; g.fillRect(0, H - 92, W, 92); g.fillStyle = ORO; g.fillRect(0, H - 96, W, 4); pinta('SEÑAL INTERVENIDA POR LA CORONA DE ARAGÓN', W / 2, H - 44, 50, W - 60); return c;
  }
  const f = g.createRadialGradient(W / 2, H * .45, 40, W / 2, H * .45, W * .62); f.addColorStop(0, '#5c1020'); f.addColorStop(1, '#17060c'); g.fillStyle = f; g.fillRect(0, 0, W, H); barras(0, 0, W, 34); barras(0, H - 34, W, 34);
  const rival = typeof equipoRival === 'string' ? equipoRival : equipoRival?.name;
  pinta('FINAL', W / 2, 92, 58, 400, 800, ORO); pinta('CORONA', 200, 218, 84, 330, 800, ORO); pinta('DE ARAGÓN', 200, 300, 84, 330, 800, ORO); pinta('RESTO', 824, 218, 84, 330); pinta('DEL MUNDO', 824, 300, 84, 330);
  pinta('1', 443, 262, 190, 110, 900, ORO); pinta('–', 508, 254, 90, 50, 700, '#e9b9a8'); pinta('0', 577, 262, 190, 110, 900); if (rival) pinta(`(incluye a ${rival})`, 824, 366, 36, 330, 600, '#e9b9a8');
  g.fillStyle = 'rgba(249,198,47,.16)'; g.fillRect(60, 418, W - 120, 82); pinta('Gol: Ana (minuto 90 y toda la vida)', W / 2, 460, 52, W - 170, 700); return c;
}
