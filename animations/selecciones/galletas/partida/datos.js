// La partida jugable de «No vendemos galletas»: piezas, rasgos, objetos y tablas. Solo datos, sin gráficos: se puede importar desde node.
// Las tablas de la tienda, la experiencia y el daño al jugador son las del set 19 de TFT (consultadas el 23-12-2026). Nombres, dibujos y personajes son nuestros.
// Lo que va en [a, b, c] cambia con las estrellas: 1, 2 y 3.

// ── economía ──
export const PROB = { 1: [100, 0, 0, 0, 0], 2: [100, 0, 0, 0, 0], 3: [75, 25, 0, 0, 0], 4: [55, 30, 15, 0, 0], 5: [45, 33, 20, 2, 0], 6: [30, 40, 25, 5, 0], 7: [16, 30, 43, 10, 1], 8: [15, 20, 32, 30, 3], 9: [10, 17, 25, 33, 15] };
export const EXP = { 3: 6, 4: 10, 5: 20, 6: 36, 7: 60, 8: 68 }, NIVEL_MAX = 9;      // lo que falta para pasar de ese nivel al siguiente
export const BOLSA = [30, 25, 18, 10, 9];      // copias de cada pieza según su coste
export const DANO_FASE = [0, 0, 2, 6, 7, 10, 12, 17];      // daño base al jugador por fase; se suma 1 por pieza rival viva
export const PRECIO = { tirada: 2, exp: 4, expDa: 4, expRonda: 2, interes: 10, interesMax: 5, victoria: 1 };
export const racha = (n) => (n >= 6 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0);
/** Lo que devuelven al vender: a una estrella, todo; las demás pierden una moneda, salvo las de coste 1. */
export const venta = (coste, est) => coste * 3 ** (est - 1) - (est > 1 && coste > 1 ? 1 : 0);

// ── nuestra partida corta ── (una de verdad dura más de media hora; aquí se empieza con ventaja para que haya decisiones desde la primera ronda)
export const CORTA = { vida: 25, nivel: 4, oro: 12, ingreso: 7, banquillo: 9, huecos: 5, prepara: 30, primera: 40, llegada: 3.2, prorroga: 30, tope: 45, recoge: 4 };
/** La ronda n (desde 0): fase, número y si es contra galletas sueltas. */
export const RONDAS = ['1-1', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3', '4-1', '4-2', '4-3', '5-1', '5-2', '5-3', '6-1', '6-2', '6-3', '7-1'].map((id) => ({ id, fase: +id[0], monte: id === '1-1' || id === '3-1' }));

// ── rasgos ── pasos: con cuántas piezas distintas se activa cada escalón
export const RASGOS = {
  aragon: { nombre: 'Aragón', pasos: [2, 4], v: [.15, .38], txt: 'Las piezas de Aragón ganan ataque y poder.', cada: ['+15 %', '+38 %'] },
  scout: { nombre: 'Scout', pasos: [2, 3, 4], v: [150, 260, 450], txt: 'Siempre listos: todo el equipo empieza con un escudo.', cada: ['150', '260', '450'] },
  hambre: { nombre: 'Hambre', pasos: [2, 3], v: [.15, .35], txt: 'Se curan con parte del daño que hacen.', cada: ['15 %', '35 %'] },
  horno: { nombre: 'Horno', pasos: [2], v: [220], txt: 'Recién hechas: al caer, estallan en migas y queman a los que tienen al lado.', cada: ['220 de daño'] },
  muro: { nombre: 'Muro', pasos: [2, 3, 4], v: [25, 45, 80], txt: 'Los muros ganan aguante; el resto del equipo, 10.', cada: ['+25', '+45', '+80'] },
  escandalo: { nombre: 'Escándalo', pasos: [2, 3, 4], v: [2, 4, 7], txt: 'Ganan maná cada segundo por armar ruido.', cada: ['+2', '+4', '+7'] },
  carga: { nombre: 'Carga', pasos: [2, 3], v: [.2, .5], txt: 'Atacan más deprisa.', cada: ['+20 %', '+50 %'] },
};

// ── piezas ── vida, ataque (ad), ataques por segundo (as), aguante (res), alcance en casillas y maná [inicial, máximo]
// papel: 'muro' gana 5 de maná por golpe y también al recibir · 'carga', 10 por golpe · 'lejos', 7 por golpe y 2 por segundo
export const PIEZAS = {
  gnomo: { nombre: 'Gnomo', coste: 1, rasgos: ['hambre', 'escandalo'], papel: 'lejos', vida: 500, ad: 38, as: .7, res: 20, alcance: 4, mana: [0, 45], hab: 'Farolazo', dano: [190, 285, 460], quema: [0, 1, 2],
    txt: 'Lanza su farol encendido: {dano} de daño al objetivo y a los de al lado.', sube: ['', 'El suelo queda ardiendo.', 'Lanza tres faroles.'] },
  silla: { nombre: 'Silla', coste: 1, rasgos: ['scout', 'muro'], papel: 'muro', vida: 700, ad: 45, as: .6, res: 40, alcance: 1, mana: [30, 80], hab: 'Siesta plegable', dano: [110, 165, 280], escudo: [220, 310, 480], aturde: [1.4, 1.7, 2.4],
    txt: 'Se cierra encima de un rival: {dano} de daño y {aturde} s de siesta. Gana {escudo} de escudo.', sube: ['', 'Más siesta y más escudo.', 'Pilla también a los de al lado.'] },
  galleta: { nombre: 'Galleta', coste: 1, rasgos: ['horno', 'carga'], papel: 'carga', vida: 560, ad: 50, as: .75, res: 30, alcance: 1, mana: [0, 40], hab: 'Crujiente', fuerza: [2.4, 2.5, 3.2], cura: [120, 180, 320],
    txt: 'Muerde ella: {fuerza} de su ataque y recupera {cura} de vida.', sube: ['', 'Golpea también al de al lado.', 'La primera vez que cae, se levanta con media vida.'] },
  sarrio: { nombre: 'Sarrio', coste: 2, rasgos: ['aragon', 'carga'], papel: 'carga', vida: 620, ad: 56, as: .8, res: 30, alcance: 1, mana: [0, 50], hab: 'De peña en peña', fuerza: [1.9, 1.9, 2.4], botes: [2, 3, 6],
    txt: 'Empieza saltando a la espalda del rival. Al lanzarla, bota sobre {botes} rivales: {fuerza} de su ataque a cada uno.', sube: ['', 'Un bote más.', 'Seis botes.'] },
  tambor: { nombre: 'Tambor', coste: 2, rasgos: ['aragon', 'escandalo'], papel: 'lejos', vida: 620, ad: 40, as: .65, res: 25, alcance: 3, mana: [20, 70], hab: 'Rompida de la hora', dano: [130, 195, 340], ritmo: [.25, .35, .7], radio: [2, 2, 9],
    txt: 'Redoble alrededor: {dano} de daño a los rivales y {ritmo} de velocidad de ataque a los suyos durante 4 s.', sube: ['', 'Más ritmo.', 'Se oye en todo el tablero.'] },
  rey: { nombre: 'Rey', coste: 3, rasgos: ['aragon', 'carga'], papel: 'carga', vida: 850, ad: 66, as: .75, res: 45, alcance: 1, mana: [0, 60], hab: '¡Por Aragón!', fuerza: [2.4, 2.5, 3.4], aturde: [.9, 1.1, 1.6],
    txt: 'Cruza el tablero al galope: {fuerza} de su ataque a los que pilla y los levanta {aturde} s.', sube: ['', 'Más tiempo por los aires.', 'Hace dos cargas seguidas.'] },
  ciervo: { nombre: 'Ciervo', coste: 3, rasgos: ['scout', 'hambre'], papel: 'muro', vida: 950, ad: 58, as: .6, res: 45, alcance: 1, mana: [40, 90], hab: 'Merienda', dano: [260, 390, 750], traga: [.15, .2, .35], crece: [220, 330, 700],
    txt: 'Bocado de {dano}. Si al rival le queda menos del {traga} de vida, se lo come entero. Crece {crece} de vida en lo que queda de combate.', sube: ['', 'Traga antes.', 'Traga a casi cualquiera.'] },
  cabezon: { nombre: 'Cabezón', coste: 4, rasgos: ['aragon', 'hambre', 'escandalo'], papel: 'lejos', vida: 750, ad: 45, as: .7, res: 30, alcance: 4, mana: [0, 75], hab: 'Mirada de piedra', dano: [320, 480, 1500], aturde: [1, 1.25, 3],
    txt: 'Rayo por los ojos que atraviesa la fila: {dano} de daño y {aturde} s de piedra.', sube: ['', 'Más piedra.', 'Barre todo lo que tiene delante.'] },
  galleton: { nombre: 'Galletón', coste: 4, rasgos: ['horno', 'muro'], papel: 'muro', vida: 1150, ad: 70, as: .6, res: 60, alcance: 1, mana: [50, 110], hab: 'Rodillazo', dano: [220, 330, 1300], escudo: [320, 480, 1600], aturde: [1.2, 1.5, 3],
    txt: 'Rodillo contra los que tiene delante: {dano} de daño y {aturde} s aplastados. Gana {escudo} de escudo.', sube: ['', 'Más escudo.', 'Alisa a todos los de alrededor.'] },
  castillo: { nombre: 'Castillo', coste: 5, rasgos: ['aragon', 'muro'], papel: 'muro', vida: 1250, ad: 85, as: .55, res: 60, alcance: 1, mana: [50, 120], hab: 'Zapateado', dano: [320, 480, 3000], aturde: [1.4, 1.8, 4], radio: [2, 2, 3],
    txt: 'Salta donde hay más rivales y cae a plomo: {dano} de daño y todos por los aires {aturde} s.', sube: ['', 'Más tiempo por los aires.', 'La onda llega el doble de lejos.'] },
  ana: { nombre: 'Ana', coste: 5, rasgos: ['scout', 'escandalo'], papel: 'lejos', vida: 900, ad: 52, as: .8, res: 35, alcance: 4, mana: [30, 95], hab: '¡NO VENDEMOS GALLETAS!', dano: [260, 390, 3000], escudo: [160, 240, 1000], aturde: [.5, .75, 2],
    txt: 'Un grito que cruza el tablero: {dano} de daño a todos los rivales, el doble a las galletas, y {escudo} de escudo a los suyos.', sube: ['', 'Los deja sordos más rato.', 'No queda nadie en pie.'] },
};
/** Por estrella: la vida se multiplica por 1,8 y el ataque por 1,5. */
export const ESTRELLA = { vida: [1, 1.8, 3.24], ad: [1, 1.5, 2.25] };

// ── objetos ── ad, ap, as y roba van en tanto por uno; mana es por segundo; el resto, en puntos. `e` es el efecto especial que entiende combate.js
export const COMPONENTES = {
  navaja: { nombre: 'Navaja', da: { ad: .1 }, txt: '+10 % de ataque' },
  castanuelas: { nombre: 'Castañuelas', da: { as: .1 }, txt: '+10 % de velocidad de ataque' },
  cencerro: { nombre: 'Cencerro', da: { ap: .1 }, txt: '+10 % de poder' },
  adoquin: { nombre: 'Adoquín', da: { res: 20 }, txt: '+20 de aguante' },
  bocadillo: { nombre: 'Bocadillo', da: { vida: 150 }, txt: '+150 de vida' },
  cantimplora: { nombre: 'Cantimplora', da: { mana: 1 }, txt: '+1 de maná por segundo' },
  panoleta: { nombre: 'Pañoleta', da: {}, txt: 'Con otra pieza, da un rasgo' },
};
const o = (receta, nombre, da, txt, e = null, emblema = null) => ({ receta, nombre, da, txt, e, emblema });
export const OBJETOS = {
  espada: o(['navaja', 'navaja'], 'Espada de Jaime I', { ad: .55 }, '+55 % de ataque.'),
  gigantes: o(['navaja', 'castanuelas'], 'Matagigantes y cabezudos', { ad: .15, as: .15 }, '+20 % de daño a quien tenga más de 1.500 de vida.', 'gigantes'),
  filo: o(['navaja', 'cencerro'], 'Navaja de compartir', { ad: .15, ap: .15 }, 'El 20 % del daño que hace cura al compañero más tocado.', 'comparte'),
  noche: o(['navaja', 'adoquin'], 'Noche en Ordesa', { ad: .2, res: 20 }, 'Al 40 % de vida desaparece un momento y se cura el 20 % de lo perdido.', 'noche'),
  cachirulo: o(['navaja', 'bocadillo'], 'Cachirulo de hierro', { ad: .15, vida: 300 }, 'Al 60 % de vida, escudo del 40 % de su vida.', 'cachirulo'),
  lanza: o(['navaja', 'cantimplora'], 'Lanza de San Jorge', { ad: .15, ap: .1, mana: 1 }, 'Cada golpe da 5 de maná más.', 'lanza'),
  tamborrada: o(['castanuelas', 'castanuelas'], 'Tamborrada', { as: .4 }, 'Sus golpes queman un 1 % de vida por segundo y dejan curarse un 33 % menos.', 'quema'),
  jotera: o(['castanuelas', 'cencerro'], 'Furia jotera', { as: .1, ap: .1 }, '+7 % de velocidad de ataque cada segundo.', 'furia'),
  tozudez: o(['castanuelas', 'adoquin'], 'Tozudez aragonesa', { as: .1, res: 20 }, 'Cada golpe dado o recibido: +2 % de ataque y poder, hasta 25 veces.', 'tozudo'),
  ternasco: o(['castanuelas', 'bocadillo'], 'Costilla de ternasco', { as: .15, vida: 150, ap: .1 }, 'Cada golpe da 3 de maná más.', 'ternasco'),
  cierzo: o(['castanuelas', 'cantimplora'], 'Cierzo embotellado', { as: .15, ap: .2, mana: 1 }, 'Sus golpes y habilidades quitan un 30 % de aguante durante 5 s.', 'cierzo'),
  campana: o(['cencerro', 'cencerro'], 'Campana de Huesca', { ap: .65 }, '+65 % de poder.'),
  corona: o(['cencerro', 'adoquin'], 'Corona de Aragón', { ap: .2, res: 20, vida: 150 }, 'Empieza con un escudo del 20 % de su vida durante 8 s.', 'corona'),
  migas: o(['cencerro', 'bocadillo'], 'Migas a la pastora', { ap: .2, vida: 150, mana: 1 }, 'Sus habilidades queman un 1 % de vida por segundo durante 10 s y dejan curarse un 33 % menos.', 'migas'),
  baculo: o(['cencerro', 'cantimplora'], 'Báculo del Moncayo', { ap: .2, mana: 1 }, '+20 % de poder cada 5 s.', 'baculo'),
  muralla: o(['adoquin', 'adoquin'], 'Foso de la Ciudadela', { res: 60 }, '+6 % de vida. Al recibir un golpe, 100 de daño a los de al lado (cada 2 s).', 'pincha'),
  hoguera: o(['adoquin', 'bocadillo'], 'Hoguera de campamento', { res: 20, vida: 150 }, '+8 % de vida. Cada 2 s prende a un rival cercano.', 'hoguera'),
  voto: o(['adoquin', 'cantimplora'], 'Voto de Santa Orosia', { res: 30, mana: 1 }, 'Empieza con 20 de maná más. Al 40 % de vida, escudo del 20 %.', 'voto'),
  jamon: o(['bocadillo', 'bocadillo'], 'Jamón de Teruel', { vida: 550 }, '+18 % de vida.', 'jamon'),
  caldo: o(['bocadillo', 'cantimplora'], 'Caldo de la abuela', { vida: 300, mana: 2 }, 'Recupera cada segundo un 2 % de la vida perdida.', 'caldo'),
  ibon: o(['cantimplora', 'cantimplora'], 'Ibón azul', { mana: 5, ap: .2, ad: .2 }, 'Empieza con 10 de maná más.', 'ibon'),
  eCarga: o(['panoleta', 'navaja'], 'Pañoleta de Carga', { ad: .1, vida: 150 }, 'Cuenta como Carga.', null, 'carga'),
  eEscandalo: o(['panoleta', 'castanuelas'], 'Pañoleta de Escándalo', { as: .15 }, 'Cuenta como Escándalo.', null, 'escandalo'),
  eAragon: o(['panoleta', 'cencerro'], 'Pañoleta de Aragón', { ap: .1, vida: 150 }, 'Cuenta como Aragón.', null, 'aragon'),
  eMuro: o(['panoleta', 'adoquin'], 'Pañoleta de Muro', { res: 30 }, 'Cuenta como Muro.', null, 'muro'),
  eHambre: o(['panoleta', 'bocadillo'], 'Pañoleta de Hambre', { vida: 250 }, 'Cuenta como Hambre.', null, 'hambre'),
  eScout: o(['panoleta', 'cantimplora'], 'Pañoleta de Scout', { mana: 1, vida: 150 }, 'Cuenta como Scout.', null, 'scout'),
  coronita: o(['panoleta', 'panoleta'], 'Coronita de Santa Orosia', { vida: 150 }, 'Cabe una pieza más en el tablero.', 'coronita'),
};
const RECETA = new Map(Object.entries(OBJETOS).map(([id, x]) => [[...x.receta].sort().join('+'), id]));
export const combina = (a, b) => RECETA.get([a, b].sort().join('+')) || null, esComponente = (id) => id in COMPONENTES, objeto = (id) => COMPONENTES[id] || OBJETOS[id];
export const SUELTOS = Object.keys(COMPONENTES).filter((k) => k !== 'panoleta');

// ── sorpresas de la tienda ── salen de vez en cuando en el sitio de una carta
export const SORPRESAS = {
  lata: { nombre: 'Lata azul', coste: 0, peso: 4, txt: 'No está en venta.' },      // hay que insistir tres veces: «¡No vendemos galletas!»… y a la tercera regala un componente
  coronitas: { nombre: 'Coronitas', coste: 2, peso: 3, txt: 'Bollo de Jaca. Recuperas 5 de vida.', vida: 5 },
  tombola: { nombre: 'Tómbola', coste: 3, peso: 3, txt: 'Un componente. El que toque.' },
  cierzo: { nombre: 'Cierzo', coste: 2, peso: 2, txt: 'En el próximo combate, el viento frena a los rivales 6 s.', dura: 6, frena: .35 },
};
export const PROB_SORPRESA = .16;      // por tirada

// ── builds ── las que busca la IA y las que propone la ayuda. `quiere`: objetos, por orden
export const BUILDS = [
  { id: 'corona', nombre: 'Corona de Aragón', piezas: ['sarrio', 'tambor', 'rey', 'cabezon', 'castillo', 'galleta', 'silla', 'gnomo'], lleva: ['rey', 'cabezon'], quiere: { rey: ['cachirulo', 'espada', 'tozudez'], cabezon: ['ibon', 'baculo', 'campana'], castillo: ['muralla', 'jamon'] } },
  { id: 'jaleo', nombre: 'Jaleo en el monte', piezas: ['gnomo', 'tambor', 'cabezon', 'ana', 'silla', 'ciervo', 'castillo', 'galleton'], lleva: ['gnomo', 'cabezon', 'ana'], quiere: { gnomo: ['ibon', 'baculo', 'campana'], cabezon: ['ibon', 'migas', 'campana'], ana: ['ibon', 'campana'], ciervo: ['jamon', 'muralla'], silla: ['muralla', 'hoguera'] } },
  { id: 'horneada', nombre: 'Horneada', piezas: ['galleta', 'galleton', 'sarrio', 'rey', 'silla', 'castillo', 'ciervo', 'tambor'], lleva: ['galleta', 'sarrio'], quiere: { galleta: ['cachirulo', 'tamborrada', 'tozudez'], sarrio: ['espada', 'gigantes', 'noche'], galleton: ['jamon', 'muralla', 'hoguera'] } },
  { id: 'campamento', nombre: 'Campamento', piezas: ['silla', 'ciervo', 'ana', 'gnomo', 'galleton', 'tambor', 'cabezon', 'castillo'], lleva: ['ciervo', 'ana', 'gnomo'], quiere: { ciervo: ['jamon', 'caldo', 'muralla'], ana: ['ibon', 'campana', 'baculo'], silla: ['muralla', 'voto'], gnomo: ['baculo', 'lanza'] } },
];

// ── tablero ── 8 filas por 7 columnas. La fila 0 es la del fondo del rival y la 7, la nuestra más cercana a la cámara; las pares van media casilla a la derecha, como las dibuja partida-laminas.js
export const FILAS = 8, COLS = 7;
const cubo = (f, c) => { const q = c - (f + (f & 1)) / 2; return [q, f, -q - f]; };
export const dist = (a, b) => { const p = cubo(a.f, a.c), q = cubo(b.f, b.c); return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])); };
export const vecinas = (f, c) => { const d = f & 1 ? 0 : 1; return [[f, c - 1], [f, c + 1], [f - 1, c - 1 + d], [f - 1, c + d], [f + 1, c - 1 + d], [f + 1, c + d]].filter(([y, x]) => y >= 0 && y < FILAS && x >= 0 && x < COLS); };
export const enPlano = (f, c) => [c + (f & 1 ? 0 : .5), f * Math.sqrt(3) / 2];
export const espejo = (f, c) => [FILAS - 1 - f, COLS - 1 - c];
