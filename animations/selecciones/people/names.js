// Del nombre del amigo al futbolista internacional: camiseta, dorsal y la ficha para el rótulo.
// Todo sale de un hash del nombre: mismo nombre, mismo país e índice → mismo resultado.

export function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; }
const pick = (list, h) => list[h % list.length];
const strip = (s) => s.normalize('NFD').replace(/(?!\u0303)[\u0300-\u036f]/g, '').normalize('NFC');   // sin tildes, pero con ñ (y ã)
const VOW = 'AEIOUÁÉÍÓÚÀÈÌÒÙÂÊÎÔÛÄËÏÖÜÃÕ';
const isV = (c) => !!c && VOW.includes(c);
const MAX = 14;   // letras que caben en la espalda

// «José Luis» → JOSELU, «Juan Carlos» → JUANCAR, «ana» → ANA, «🔥Pepe🔥» → PEPE
const DOUBLE = /^(JOSE|JUAN|MARIA|ANA|LUIS|MIGUEL|FRANCISCO|CARLOS|JESUS|VICTOR)$/;
const SHORT = { FRANCISCO: 'FRAN', MIGUEL: 'MIGUE', CARLOS: 'CARLOS', MARIA: 'MARI' };
export function baseName(name) {
  const words = String(name ?? '').toUpperCase().replace(/[^\p{L}\p{M}\s'’-]/gu, ' ').split(/[\s'’-]+/).filter((w) => w && !/^(DE|DEL|LA|LAS|LOS|EL|DA|DI|VON|VAN|Y)$/.test(w)).map(strip);
  if (!words.length) return 'FULANO';
  let [a, b] = words;
  if (b && DOUBLE.test(a)) {
    const m = /^[^AEIOU]*[AEIOU]([RLN](?![AEIOU]))?/.exec(b);
    if (m && m[0].length > 1 && m[0].length < b.length) return (SHORT[a] || a) + m[0];
  }
  if (a.length < 3 && b) a += b;   // «J. Luis», «Al Pacino»
  return a.length > 10 ? trimLong(a) : a;
}
function trimLong(a) { let n = 8; while (n > 5 && isV(a[n - 1])) n--; return a.slice(0, n); }   // MAXIMILIANO → MAXIMIL

const fem = (n) => /A$/.test(n);
const stem = (n) => { let s = n; if (s.length > 4 && /[AEO]S$/.test(s)) s = s.slice(0, -2); else while (s.length > 2 && isV(s[s.length - 1])) s = s.slice(0, -1); return s; };   // MARIO → MAR, LUCAS → LUC
const stem1 = (n) => (n.length > 3 && isV(n[n.length - 1]) ? n.slice(0, -1) : n);
// pega el sufijo cuidando la ortografía: LUC+INHO → LUQUINHO, DIEG+ITO → DIEGUITO
function glue(s, suf, it) {   // it: 1 = italiano (CH/GH), 2 = del norte (K/G)
  const l = s[s.length - 1], e = /^[EIÉÍ]/.test(suf);
  if (it === 2) return (l === suf[0] ? s.slice(0, -1) : e && l === 'C' ? s.slice(0, -1) + 'K' : s) + suf;
  if (e && l === 'C') return it ? s + 'H' + suf : s.slice(0, -1) + 'QU' + suf;
  if (e && l === 'G') return it ? s + 'H' + suf : s + 'U' + suf;
  if (e && l === 'Z' && !it) return s.slice(0, -1) + 'C' + suf;
  if (l && l === suf[0]) return s + suf.slice(1);
  return s + suf;
}
const st = (suf, it) => (n) => glue(stem(n), suf, it);
const full = (suf) => (n) => (isV(suf[0]) ? glue(stem(n), suf) : glue(n, suf));
const pre = (p) => (n) => p + n;
const gen = (m, f) => (n) => glue(stem(n), fem(n) ? f : m);

// La primera regla de cada país es la «buena»; el índice en el equipo va rotando el resto
const R = {
  es: [full('IESTA'), pre('DON '), gen('ITO', 'ITA'), pre('LAMINE '), pre('CUCU'), (n) => n + ' RAMOS', pre('SAN '), (n) => glue(stem1(n), 'DRI')],
  ar: [full('CHU'), pre('DIBU '), pre('EL KUN '), (n) => n + ' DEL SUR', pre('EL PIBE '), full('CHITO'), pre('CHE '), (n) => n + 'DONA'],
  br: [gen('INHO', 'INHA'), st('ÃO'), (n) => n + ' JÚNIOR', (n) => n + ' DA BOLA', st('UCHO'), pre('REI '), (n) => n + ' SANTOS'],
  fr: [pre('LE '), full('PPÉ'), pre('GRIEZ'), pre('ZIZOU '), st('EAU'), (n) => 'JEAN-' + n, st('OGBA')],
  pt: [st('ALDO'), (n) => n + ' DA SILVA', (n) => n + ' FÉLIX', pre('CR '), (n) => n + ' DIAS', st('INHA'), pre('DOM ')],
  en: [pre('SIR '), st('INGHAM', 2), pre('LORD '), pre('HARRY '), st('INGTON', 2), (n) => n + 'SON', pre('BIG ')],
  de: [pre('VON '), full('MEISTER'), full('STEIGER'), pre('KAISER '), st('ENBAUER', 2), pre('DER '), pre('HERR ')],
  it: [st('ELLI', 1), st('INI', 1), st('OTELLI', 1), pre('DEL '), st('UCCI', 1), pre('DON '), (n) => n + ' TOTTI'],
  nl: [pre('VAN DER '), pre('VAN '), full('KAMP'), pre('DE '), pre('VAN DE '), st('INK', 2), st('ERS', 2)],
  hr: [st('OVIĆ', 2), st('IĆ', 2), st('EVIĆ', 2), full('KOVIĆ'), st('UŠIĆ', 2), st('ANIĆ', 2)],
  uy: [full('VANI'), pre('EL LORO '), pre('LUCHO '), (n) => n + ' FORLÁN', pre('DON '), (n) => n + ' DEL MATE', pre('PATO ')],
  mx: [(n) => 'EL ' + full('CHO')(n), pre('CHARRO '), full('CHOA'), pre('MEMO '), pre('DON '), pre('CHICHA'), (n) => n + ' LÓPEZ'],
  jp: [st('AMOTO'), (n) => n + '-SAN', st('AWA'), pre('TSUBA'), st('ASHI'), (n) => n + '-SAMA', st('IDA')],
  ma: [(n) => 'EL ' + st('I')(n), (n) => 'EL ' + st('AOUI')(n), pre('BEN '), pre('AIT '), pre('HAKI'), (n) => 'EL ' + n],
  co: [full('CHITO'), pre('EL TIGRE '), pre('PIBE '), pre('JAMES '), pre('CUCHO '), (n) => n + ' FALCAO', pre('PARCE ')],
  sc: [pre('Mc'), pre('Mac'), pre('McTOMI'), (n) => n + ' O’KILT', pre('BRAVE '), pre('Mc')],
  no: [full('LAND'), pre('ØDE'), st('SEN', 2), pre('THOR '), st('GAARD'), pre('ODÍN ')],
  pl: [st('OWSKI', 2), pre('LEWAN'), st('EWICZ', 2), st('IŃSKI', 2), st('OŃCZYK', 2), st('ECKI', 2)],
};

export function shirtName(name, country, i = 0) {
  const n = baseName(name), rules = R[country?.id] || R.es, k = i === 0 ? 0 : 1 + ((hash(n + (country?.id || '')) + i) % (rules.length - 1));
  for (let j = 0; j < rules.length; j++) { const s = rules[(k + j) % rules.length](n); if (s.length <= MAX) return s; }
  return n.slice(0, MAX);
}

// ---- dorsales ---------------------------------------------------------------
const CLASSIC = ['10', '9', '7', '1', '4', '8', '11', '5', '6', '3', '2', '21', '14', '23', '17', '19'];
const JOKE = ['33', '69', '404', '99', '112', '13', 'π', '0,5', '38,5', '061', '3x2', '1,5', '22', '15', '500', '-1', '00', '90+', '66', '1/2', '1000', '24h', '7,5'];
export const NUMBER_JOKE = {
  33: 'Diga treinta y tres', 69: 'Sin comentarios', 404: 'Piernas no encontradas', 99: 'Contracturas en su haber', 112: 'Por si acaso', 13: 'Mal fario certificado', π: 'Irracional en defensa', '0,5': 'Medio jugador', '38,5': 'Juega con fiebre',
  '061': 'Marcación rápida', '3x2': 'En oferta', '1,5': 'Litros por descanso', 22: 'Los dos patitos', 15: 'La niña bonita', 500: 'Miligramos cada 8 horas', '-1': 'Suma cuando no juega', '00': 'Licencia para fallar', '90+': 'Aparece en el descuento', 66: 'Kilos (hace años)', '1/2': 'Pensión', 1000: 'Excusas distintas', '24h': 'Como la farmacia', '7,5': 'Pádel, tenis y rodilla',
  10: 'El de los buenos', 9: 'Delantero centro (de salud)', 7: 'Pone caras al tirar faltas', 1: 'Porque llegó el primero', 4: 'Reparte', 8: 'Corre por dos cafés', 11: 'Uno al lado del otro', 5: 'Mariscal de campo', 6: 'Barre lo que ve', 3: 'Lateral que sube. Y no baja', 2: 'Segundo plato', 21: 'IVA incluido', 14: 'Se cree Cruyff', 23: 'Se equivocó de deporte', 17: 'Mala suerte en Italia', 19: 'Y quinientas noches',
};
export function shirtNumber(name, i = 0, used = new Set()) {
  const h = hash('n' + baseName(name)), list = (h + i) % 5 < 2 ? JOKE : CLASSIC, other = list === JOKE ? CLASSIC : JOKE;
  for (const l of [list, other]) for (let k = 0; k < l.length; k++) { const n = l[(h + k * 7) % l.length]; if (!used.has(n)) { used.add(n); return n; } }   // 7 es primo con ambos largos
  let n = 24; while (used.has(String(n))) n++; used.add(String(n)); return String(n);
}

// ---- la ficha del rótulo ------------------------------------------------------
const POS = ['Lateral que no vuelve', 'Mediapunta de sofá', 'Portero automático', 'Extremo… dolor', 'Falso nueve, falso siete y falso todo', 'Central de llamadas', 'Pivote de terraza', 'Carrilero de carril bici', 'Delantero centro de salud', 'Líbero de impuestos', 'Interior con vistas', 'Medio centro, medio derecha, medio dormido', 'Segundo punta, tercer café', 'Defensa personal', 'Media punta, medio punta', 'Extremo opuesto', 'Ancla. Literal', 'Tapón de botella', 'Cazagoles con licencia caducada', 'Organizador de la cena', 'Lateral izquierdo de la cama', 'Stopper de cubatas', 'Todocampista (pero poco campo)', 'Pichichi del grupo de WhatsApp', 'Recogepelotas titular', 'Enganche de grúa', 'Boya', 'Suplente vocacional', 'Volante sin carné', 'Central nuclear', 'Portero de discoteca', 'Box to bar', 'Tres cuartos y mitad de cuarto', 'Capitán sin barco', 'Regista de la siesta'];
const NICK = ['El Cirujano', 'La Ambulancia', 'Tobillos de Cristal', 'El Míster de Sí Mismo', 'Pulmón Único', 'La Tortuga Ninja', 'Pies de Yeso', 'El Mago (desaparece)', 'Rodilla de Mantequilla', 'El Káiser del Karaoke', 'La Muralla Portátil', 'Flecha Lenta', 'El Halcón Miope', 'Turbo Diésel', 'El Tractor', 'Doctor Caño', 'La Pantera Rosada', 'El Emperador del Descuento', 'Manos de Bizcocho', 'El Fenómeno (paranormal)', 'Relámpago en Diferido', 'La Bestia Parda', 'El Pulpo a la Gallega', 'Bota de Cartón', 'El Jeque del Rebote', 'Agujetas', 'La Cobra Asustada', 'El Arquitecto en Prácticas', 'Míster Ibuprofeno', 'El Búfalo Cansado', 'Pelusa', 'Siete Vidas (quedan dos)', 'El Expreso de las 15:47', 'Látigo de Seda'];
const STAT = ['Rodilla', 'Excusas', 'Ritmo', 'Protestar', 'Físico', 'Caños recibidos', 'Pase', 'Tercer tiempo', 'Puntería', 'Teatro', 'Fondo', 'Tortilla', 'Regate', 'Siesta', 'Pundonor', 'Flexibilidad', 'Karaoke', 'Pedirla al pie', 'Bajar a defender', 'Zumo de naranja'];
const HIGH = new Set(['Excusas', 'Protestar', 'Caños recibidos', 'Tercer tiempo', 'Teatro', 'Tortilla', 'Siesta', 'Karaoke', 'Pedirla al pie', 'Pundonor']);
const VALUE = ['2 cañas y una tapa', '1 bocata de calamares', 'Cesión con opción de devolución', '35 € y una nevera', 'Gratis, y aun así caro', '3 Bizum pendientes', '1 sudadera y un cargador', 'Cláusula: 1 paella', '0,99 € (con cupón)', '12 € y pone él las cervezas', 'Un táper devuelto', '½ kilo de gambas', 'Se cambia por portero', 'Media pizza fría', '2 entradas para el teleférico', '1 plaza de garaje (compartida)', 'Lo que marque la voluntad', '400 puntos de la gasolinera'];
const MINUTES = ['11 min sin pedir el cambio', '4 min hasta el primer flato', '90 min… en el bar', '7 min y mira al banquillo', '23 min con la misma excusa', '2 min corriendo, 88 señalando', '0 min de calentamiento', '16 min buscando la lentilla', '45 min atándose las botas', '31 min en fuera de juego', '1 sprint por temporada', '6 min discutiendo el saque'];
const INJURY = ['Rotura del ligamento cruzado de brazos', 'Tendinitis de mando a distancia', 'Esguince de orgullo, grado III', 'Sobrecarga de croquetas', 'Contractura por aparcar', 'Menisco en paradero desconocido', 'Flato crónico', 'Agujetas desde 2009', 'Uñero de competición', 'Luxación de agenda', 'Pubalgia del sofá', 'Lumbago preventivo', 'Tirón… de orejas', 'Alergia a bajar a defender', 'Fascitis de tanto mirar', 'Rotura de fibras… textiles'];
const FACTS = ['Celebra los goles del rival «por educación»', 'Calienta con mechero', 'Una vez tocó el balón en Cuenca', 'Convocado por ser el del coche', 'Tiene un póster de sí mismo', 'Juega con las botas de su primo', 'Trae la nevera, nunca el balón', 'Dice que en su época era distinto', 'Sigue esperando el pase de 2014', 'Pide falta antes de caerse', 'Ha avisado de que se va a las nueve', 'Nunca ha visto un fuera de juego', 'Debutó porque faltaba uno', 'Promesa del fútbol desde hace 20 años', 'Su fisio conduce un descapotable', 'Se borra del grupo cada verano'];
export const COACHES = ['el del bar', 'un señor que pasaba', 'el fisio de guardia', 'tu cuñado', 'la abuela de alguien', 'el que trajo el balón', 'una app gratuita', 'el que grita más', 'el de mantenimiento', 'nadie, y se nota'];

export const nickname = (name, i = 0) => pick(NICK, hash('k' + name) + i);
export const position = (name, i = 0) => pick(POS, hash('p' + name) + i);

// Ficha completa. `dx` es el diagnóstico que ya reparte la app; si no hay, uno de los nuestros
export function profile(name, i = 0, dx = null) {
  const h = hash('f' + name), stats = [];
  for (let k = 0; stats.length < 3; k++) { const s = STAT[(h + i * 3 + k * 7) % STAT.length]; const r = hash(name + s) % 100; stats.push({ label: s, value: HIGH.has(s) ? 82 + (r % 18) : 4 + (r % 58) }); }
  return { nick: nickname(name, i), pos: position(name, i), stats, value: pick(VALUE, (h >>> 3) + i), minutes: pick(MINUTES, (h >>> 5) + i), injury: dx || pick(INJURY, (h >>> 7) + i), fact: pick(FACTS, (h >>> 9) + i) };
}

// Convierte los equipos de la app en convocatorias: una entrada por jugador, sin repetir dorsal ni camiseta dentro del equipo.
// `media` = { photo(name) → url|null, emoji(name) → '🐸' } (photoFor / emojiFor de '@kit')
export function buildPeople(teams, countries, media = {}) {
  const out = [];
  teams.forEach((team, ti) => {
    const country = countries[ti % countries.length], used = new Set(), shirts = new Set();
    (team.members || []).forEach((m, i) => {
      let shirt = shirtName(m.name, country, i);
      for (let k = 1; shirts.has(shirt) && k < 9; k++) shirt = shirtName(m.name, country, i + k);
      shirts.add(shirt);
      const number = shirtNumber(m.name, i, used);
      out.push({ name: m.name, shirt, number, team: ti, i, country, captain: i === 0, role: m.role || null, photoUrl: media.photo?.(m.name) || null, emoji: media.emoji?.(m.name) || '⚽', numberJoke: NUMBER_JOKE[number] || '', ...profile(m.name, i, m.dx) });
    });
  });
  return out;
}
