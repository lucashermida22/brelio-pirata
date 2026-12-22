// Del nombre del amigo al futbolista internacional: camiseta, dorsal y la ficha para el rótulo.
// El nombre de la camiseta sale de las reglas de su país; el dorsal, el mote y la ficha se sortean en cada apertura.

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

// Apellidos de la casa: uno por equipo como mucho y solo de vez en cuando
const CASA = [(n) => n + ' MEEEC', pre('LINK '), (n) => n + ' DEMBOW', (n) => 'ZA ' + st('UDO')(n), pre('DJ '), (n) => n + ' ME OPONGO', (n) => n + ' GG EZ', (n) => n + ' APROBADO', (n) => n + ' TIBURÓN'];

// `sal` cambia en cada apertura: el primero de la lista conserva la regla buena de su país y al resto le toca otra
export function shirtName(name, country, i = 0, sal = '') {
  const n = baseName(name), rules = R[country?.id] || R.es, k = i === 0 ? 0 : 1 + ((hash(n + (country?.id || '') + sal) + i) % (rules.length - 1));
  for (let j = 0; j < rules.length; j++) { const s = rules[(k + j) % rules.length](n); if (s.length <= MAX) return s; }
  return n.slice(0, MAX);
}

// ---- dorsales ---------------------------------------------------------------
// Cada dorsal trae su chiste, que sale en el rótulo. Como mucho cinco caracteres, y solo cifras y , . : / + - x % º € ∞ π √ ² ½ h K # ? !
const NORMAL = {   // los que podría llevar un futbolista
  1: 'Llegó antes que nadie. Por error', 2: 'Segundo plato', 3: 'Sube la banda. Bajar, ya tal', 4: 'Reparte. Y no son cartas', 5: 'APROBADO raspado, con sello y todo', 6: 'Barre lo que ve', 7: 'Pone caras al tirar las faltas', 8: 'Corre por dos cafés', 9: 'Nueve de cada diez se lo advirtieron',
  10: 'El de los buenos. Se lo pidió antes', 11: 'Uno al lado del otro y sin hablarse', 12: 'Estaba en la grada y se coló', 13: 'Martes: ni te cases. «Yo me opongo»', 15: 'La niña bonita', 16: 'Los megas que le quedan este mes', 17: 'Minutos lleva. Ya pide el cambio', 18: 'Hoyos. Se equivocó de deporte', 19: 'Y quinientas noches',
  20: 'Euros de Bizum que sigue debiendo', 21: 'IVA incluido', 22: 'Los dos patitos', 23: 'El de Jordan. Falla igual de lejos', 24: 'Fotogramas por segundo. Corre a tres', 25: 'De diciembre, fum, fum, fum', 26: 'El año del Mundial. Fue de público',
  30: 'Y tantos, desde hace diez años', 31: 'De diciembre. Aún no se ha acostado', 33: 'Centilitros. Y bien fríos', 36: 'Fotos del carrete. Movidas, todas', 39: 'Escalones hasta su casa, y sin ascensor',
  40: 'Ladrones. Falta Alí Babá', 42: 'La respuesta a todo', 43: 'Con hielo y una rodajita de lima', 45: 'Minutos atándose las botas', 49: 'Centímetros cúbicos. Trucado', 51: 'Área secreta: lo que pasa en su banda', 60: 'Metros. Asoma por encima de la muralla',
  64: 'Casillas. Pero no es Iker', 66: 'La ruta. Se pierde igual', 69: 'Sin comentarios', 75: 'LINK START. De cien pisos, llegó al 75', 77: 'Dos sietes y sigue de suplente', 80: 'Días tarda en dar la vuelta al campo', 90: 'El abuelo, en el bingo y en el campo', 98: 'Gasolina de la buena. Motor, regular', 99: 'Llamadas perdidas. Estaba en el bar',
};
const RARO = {   // y los que no
  0: 'Goles esta década', '00': 'Al fondo a la derecha', '007': 'Con licencia para fallar', '0,0': 'Como la cerveza: sin', '0,5': 'Medio jugador, entero en el bar', '1,5': 'Litros por descanso', '½': 'Medio centro, literalmente', '1/2': 'Ración, que luego hay cena', '1/4': 'De pollo. Con patatas', '3/4': 'Del partido se lo pasa hablando',
  '-1': 'Suma cuando no juega', '-2': 'Aparcó en el menos dos y no lo encuentra', '+2': 'Cañas, cuando dice «la última»', '+4': 'Así se acaban las amistades', '+99': 'Mensajes sin leer del grupo', '2+2': 'Cinco, según su cuñado',
  '3x2': 'En oferta', '2x1': 'En copas, hasta las doce', '4x4': 'Todoterreno. De asfalto', '1x2': 'La quiniela que nunca echó', '5x5': 'Fútbol sala. Le sobra campo', x1: 'Última vida y sin monedas', x2: 'Ficha doble en los coches de choque. ¡MEEEC!',
  π: 'Irracional en defensa', '3,14': 'Da vueltas y no llega', '√2': 'No se acaba nunca. De quejar', '√9': 'Es un tres, pero se hace el interesante', '√-1': 'Jugador imaginario', '∞': 'Un ocho echándose la siesta', '∞-1': 'Siempre le falta uno', 'x²': 'Despejarla es cosa suya', '2²': 'Reparte al cuadrado', '10²': 'Se multiplica. Los festivos', '1/0': 'Indefinido, como su contrato',
  '1%': 'De batería desde el minuto dos', '50%': 'De descuento y de esfuerzo', '-10%': 'Rebaja por tara', '-50%': 'La segunda parte, a mitad de precio', '70%': 'Agua, dicen. El resto, cañas', '99%': 'Descargando las ganas…', '100%': 'De palabra', '110%': 'Lo que promete. Luego ya vemos', '999%': 'De daño, y sigue en pie',
  '0º': 'Ni frío ni calor', '3º': 'Izquierda, sin ascensor', '4º': 'Vocación frustrada de árbitro', '40º': 'A la sombra. Por eso no sale', '180º': 'Se gira y se marcha', '360º': 'Gira, gira y sigue ahí',
  '0€': 'Traspaso libre. Muy libre', '1€': 'Valor de mercado. De segunda mano', '5€': '«Te hago un Bizum», dijo', '50€': 'De fianza. No se devuelve', '9,99€': 'Gastos de envío aparte',
  '1h': 'Tarde, como siempre', '2h': 'Buscando aparcamiento', '3h': 'De tercer tiempo', '8h': 'De siesta', '24h': 'Abierto, como la gasolinera', '48h': 'Para contestar un wasap', '24/7': 'En línea. En el campo, ausente',
  '0:00': 'ZA WARUDO: ha parado el reloj', '3:00': 'Hora del dembow. Mañana hay partido', '9:00': 'Quedaron a las nueve. Está saliendo', '20:45': 'Hora de Champions. Llegó a las diez', '90+': 'Aparece en el descuento',
  '1K': 'Seguidores. La mitad, su madre', '4K': 'Se le ven los fallos con todo detalle', '10K': 'La carrera que anunció y no corrió', '#1': 'En su casa, a la hora de comer', '?': 'Nadie sabe quién lo convocó', '?!': 'La cara del míster al verlo',
  '1-0': 'De churro, pero cuenta', '3-0': 'GG EZ. Hasta que salió al campo', '0-0': 'Especialista en empatar', '4-4-2': 'Le cabe la táctica en la espalda', '1-1-8': 'Su táctica: todos arriba', '1-2-3': 'Responda otra vez', '3-2-1': 'Y sigue sin despegar',
  '14/2': 'Hizo ¡match! con el linier', '29/2': 'Entrena cada cuatro años', '28/12': 'Fichaje del día de los Inocentes', '5/5': 'Estrellas. Se las puso su madre', '1/5': 'Estrellas: «Llegó tarde y frío»', '3,5': 'Se presenta en septiembre', '4,9': 'Suspenso, y pidió revisión al VAR',
  '0.1': 'Versión de prueba. No apagar', '2.0': 'Versión mejorada. No se nota', '1,21': 'Gigavatios para arrancarlo', '9,75': 'Su andén. Se estampó con la pared', '9,8': 'La gravedad. Nadie le ha tocado', '42,2': 'Kilómetros. Los vio por la tele',
  100: 'Por hora, contando el autobús', 101: 'Dálmatas corriendo detrás', 120: 'En zona de cincuenta', 125: 'Moto en llamas, para la pachanga', 200: 'Por hora. Cuesta abajo', 221: 'Baker Street. Elemental, querido árbitro', 300: 'Espartanos. Le tocó llevar la nevera', 343: 'Velocidad del sonido. Y de sus quejas', 365: 'Días de pretemporada', 366: 'Solo corre en año bisiesto', 404: 'Defensa no encontrada', 451: 'A esa temperatura arde el papel. Y su moto', 500: 'Error interno. Reinicien al lateral', 747: 'Despega y no vuelve a defender', 777: 'Premio gordo en la máquina del bar',
  1000: 'Excusas distintas', 1080: 'Se ve bien. Se mueve regular', 1234: 'Su contraseña. De todo', 1500: 'Metros lisos. Llegó con arrugas', 1975: 'Tiburón. Suena la música y asoma la aleta', 1984: 'El Gran Hermano ve su fuera de juego', 2001: 'Odisea en el espacio entre líneas',
};
const PAIS = {   // los de cada selección: fútbol y costumbres de verdad
  es: { '12+1': 'Como Ángel Nieto: el trece, ni nombrarlo', 2010: 'Iniesta de su vida', 116: 'El minuto de Iniesta. Ya se había ido', '12-1': 'A Malta. Y quiere la revancha', 1964: 'El gol de Marcelino, en blanco y negro', '6-0': 'A Alemania, en Sevilla. Lo lleva enmarcado', 600: 'Seat. Cabe medio equipo' },
  ar: { 10: 'Acá el diez pesa. Pidió ayuda', 86: 'La mano no fue suya', '10,6': 'Segundos duró el Gol del Siglo', '3-3': 'La final de Catar. Envejeció diez años', 2022: 'Muchachos… y se pone a llorar', '2x4': 'Tango. Marca el compás y al rival' },
  br: { '7-1': 'En esta casa no se habla de eso', 5: 'Penta. Lo recuerda cada cinco minutos', 9: 'Fenómeno, por el corte de pelo', 11: 'Como Romário: espera dentro del área', 13: 'El de Zagallo. Aquí da suerte', 1000: 'Goles, como Pelé. Contando el patio', 1970: 'Cinco dieces a la vez. No quedaba sitio' },
  fr: { 98: '«I will survive». Ya veremos', '3-0': 'La final del 98. Zizou, de cabeza', 10: 'El de Platini, el de Zidane y el del pan', 13: 'Goles de Fontaine en un Mundial', '35h': 'Semanales. En el bar, las mismas', '14/7': 'Fuegos artificiales. Hoy no entrena' },
  pt: { 7: 'SIUUU. Se oyó en Badajoz', 109: 'El minuto de Éder', 2016: 'Éder, y nadie lo vio venir', 9: 'Goles de Eusébio en el 66', 365: 'Maneras de hacer bacalao' },
  en: { 66: 'Lo recuerda cada cinco minutos', 3: 'Leones, y ninguno baja a defender', '17:00': 'Hora del té. Que espere el partido', 1863: 'Inventaron esto. Y así les va', '007': 'Con licencia para fallar penaltis', 221: 'Baker Street. Elemental, querido árbitro' },
  de: { '7-1': 'Lo lleva tatuado', '3-2': 'El milagro de Berna', 13: 'El de Müller. El que sea: marca siempre', 5: 'Líbero, como el Káiser. Libre de horario', 1516: 'La ley de la cerveza. Se la sabe entera' },
  it: { 17: 'Aquí da mal fario. Nadie más lo quiso', 82: 'Tardelli aún lo está celebrando', '4-3': 'El partido del siglo. Estaba en el baño', '5-5-5': 'La táctica de Oronzo Canà', '0-0': 'Catenaccio. Un partidazo', '00': 'Harina de la buena. Para la pizza' },
  nl: { 14: 'El de Cruyff. Se lo pidió por WhatsApp', 74: 'La Naranja Mecánica. Le falta aceite', 116: 'Ese minuto. Mejor no le pregunten', '-6,76': 'Metros: lo más bajo del país', '2x2': 'Ruedas: vino en bici y trajo a otro' },
  hr: { 98: 'Šuker, Bota de Oro. Esta es de barro', 10: 'El de Modrić. Le viene grande', 2018: 'Subcampeón. Del mundo y de la barra', 25: 'Cuadros del escudo. Los ha contado', 120: 'Minutos. Sin prórroga no entra en calor' },
  uy: { 50: 'Maracanazo. Lo cuenta como si fuera ayer', '2-1': 'En Maracaná. No hace falta decir más', 1930: 'Los primeros. Después, a tomar mate', 21: 'El de Cavani. El pelo no venía incluido', '80º': 'El agua del mate. Nunca hirviendo', 4: 'Estrellas. Reclamaciones, al mozo' },
  mx: { '5º': 'Partido. El famoso quinto partido', 86: 'La tijera de Negrete. Aún la ensaya', 9: 'Voltereta, como Hugo. Sin querer', 1: 'Portero y delantero, como Jorge Campos', '3x1': 'En tacos. Por eso llega tarde' },
  jp: { 10: 'El de Oliver. Su campo no se acaba nunca', '2-1': 'A Alemania y a España, el mismo Mundial', '1,88': 'Milímetros. Y el VAR dijo dentro', 320: 'Por hora, el tren bala. Perdió el suyo', '0:00': 'ZA WARUDO: ha parado el reloj' },
  ma: { 2022: 'Semifinales. Los primeros de África', 2: 'El de Hakimi. Sube y no vuelve', '0-0': 'Y en los penaltis, panenka', 86: 'Primeros de grupo, con Inglaterra y todo', 3: 'Vasos de té, como mínimo' },
  co: { 10: 'El del Pibe y el de James. Sin presión', '5-0': 'En Buenos Aires. Lo cuenta cada Navidad', '4-4': 'A la URSS, con gol olímpico', 2014: 'Era gol de Yepes', 1: 'Como Higuita: sale. Otra cosa es volver', 6: 'Goles de James en 2014. Bota de Oro' },
  sc: { 78: 'El gol de Gemmill, bailado y todo', '3-2': 'En Wembley, 1967. Se coronaron solos', 18: 'Hoyos. El golf también es suyo', 1872: 'Primer partido entre selecciones: 0-0', '40%': 'Whisky. El resto, lluvia', 28: 'Años esperando el Mundial' },
  no: { 9: 'El de Haaland. Vienen menos goles', 10: 'El de Ødegaard. La O va tachada', '2-1': 'A Brasil, en el 98. Lo tiene enmarcado', '24h': 'De sol en verano. Por eso no duerme', 793: 'Primera salida vikinga. Sin hotel', 28: 'Años sin Mundial. Viene con hambre', '-20º': 'Y en manga corta' },
  pl: { 9: 'El de Lewandowski. Faltan piezas', 5: 'Goles en nueve minutos, como Lewandowski', 74: 'El año de Lato. Siete goles, ninguno suyo', '1-1': 'Wembley, 1973. Lo paró todo Tomaszewski', '3º': 'Dos veces tercero. Ya le vale', 12: 'Platos en Nochebuena. Entra rodando' },
};
const SUYOS = { capitan: ['1º', 'Lleva el brazalete: lo pidió antes'], ultimo: ['+1', 'Vino de acompañante y acabó jugando'], solo: ['1/1', 'Equipo de uno. No puede echar la culpa'], portero: ['1', 'A la portería, por llegar tarde'], letras: 'Letras de su nombre. Las ha contado' };
// Todos los que pueden salir (para comprobar que caben en la camiseta y que la letra tiene los signos)
export const DORSALES = [...new Set([...Object.keys(NORMAL), ...Object.keys(RARO), ...Object.values(PAIS).flatMap(Object.keys), ...[SUYOS.capitan, SUYOS.ultimo, SUYOS.solo, SUYOS.portero].map((x) => x[0]), ...Array.from({ length: 12 }, (_, i) => String(i + 1))])];

// Reparte uno sin repetir en el equipo ni, mientras queden, en todo el partido: { number, numberJoke }
function dorsal(m, i, n, country, equipo, partido, azar) {
  const letras = [...String(m.name ?? '')].filter((c) => /\p{L}/u.test(c)).length, propio = PAIS[country?.id] || {}, prueba = [];
  if (n === 1 && azar() < 0.5) prueba.push(SUYOS.solo);
  if (/porter/i.test(m.role || '')) prueba.push(SUYOS.portero);
  if (i === 0 && n > 1 && azar() < 0.2) prueba.push(SUYOS.capitan);
  if (i === n - 1 && n > 2 && azar() < 0.4) prueba.push(SUYOS.ultimo);
  if (letras > 2 && letras < 13 && azar() < 0.07) prueba.push([String(letras), SUYOS.letras]);
  for (const [num, chiste] of prueba) if (!equipo.has(num) && !partido.has(num)) return pon(num, chiste);
  const q = azar(), orden = q < 0.38 ? [propio, NORMAL, RARO] : q < 0.68 ? [NORMAL, RARO, propio] : [RARO, NORMAL, propio];
  for (const usado of [partido, equipo]) for (const lista of orden) { const libres = Object.keys(lista).filter((x) => !usado.has(x) && !equipo.has(x)); if (libres.length) { const x = libres[Math.floor(azar() * libres.length)]; return pon(x, propio[x] || lista[x]); } }
  let k = 24; while (equipo.has(String(k))) k++; return pon(String(k), 'Ya no quedaban dorsales');
  function pon(number, numberJoke) { equipo.add(number); partido.add(number); return { number, numberJoke }; }
}

// ---- la ficha del rótulo ------------------------------------------------------
const POS = ['Lateral que no vuelve', 'Mediapunta de sofá', 'Portero automático', 'Extremo… de la barra', 'Falso nueve, falso siete y falso todo', 'Central de llamadas', 'Pivote de terraza', 'Carrilero de carril bici', 'Delantero centro comercial', 'Líbero de impuestos', 'Interior con vistas', 'Medio centro, medio derecha, medio dormido', 'Segundo punta, tercer café', 'Defensa personal', 'Media punta, medio punta', 'Extremo opuesto', 'Ancla. Literal', 'Tapón de botella', 'Cazagoles con licencia caducada', 'Organizador de la cena', 'Lateral izquierdo de la cama', 'Stopper de cubatas', 'Todocampista (pero poco campo)', 'Pichichi del grupo de WhatsApp', 'Recogepelotas titular', 'Enganche de grúa', 'Boya', 'Suplente vocacional', 'Volante sin carné', 'Central nuclear', 'Portero de discoteca', 'Box to bar', 'Tres cuartos y mitad de cuarto', 'Capitán sin barco', 'Regista de la siesta', 'Delantero de coche de choque', 'Espadachín por la derecha', 'Guardián de la nevera'];
const NICK = ['El Notario', 'La Sirena de la Feria', 'Aleta de Tiburón', 'El Míster de Sí Mismo', 'Moto en Llamas', 'La Tortuga Ninja', 'Sello de Aprobado', 'El Mago (desaparece)', 'Yo Me Opongo', 'El Káiser del Karaoke', 'La Muralla Portátil', 'Flecha Lenta', 'El Halcón Miope', 'Turbo Diésel', 'El Tractor', 'Doble Espada', 'La Pantera Rosada', 'El Emperador del Descuento', 'Manos de Bizcocho', 'El Fenómeno (paranormal)', 'Relámpago en Diferido', 'La Bestia Parda', 'El Pulpo a la Gallega', 'Bota de Cartón', 'El Jeque del Rebote', 'Dembow', 'La Cobra Asustada', 'El Arquitecto en Prácticas', 'Míster Bizum', 'El Búfalo Cansado', 'Pelusa', 'Siete Vidas (quedan dos)', 'El Expreso de las 15:47', 'Látigo de Seda', 'El Cuñado de Todos', 'Agujero Negro', 'Visto y No Contestado', 'La Nevera Humana'];
const STAT = ['Puntualidad', 'Excusas', 'Ritmo', 'Protestar', 'Calentar', 'Caños recibidos', 'Pase', 'Tercer tiempo', 'Puntería', 'Teatro', 'Fondo', 'Tortilla', 'Regate', 'Siesta', 'Pundonor', 'Pagar el Bizum', 'Karaoke', 'Pedirla al pie', 'Bajar a defender', 'Leer el grupo', 'Perreo', 'Coches de choque'];
const HIGH = new Set(['Excusas', 'Protestar', 'Caños recibidos', 'Tercer tiempo', 'Teatro', 'Tortilla', 'Siesta', 'Karaoke', 'Pedirla al pie', 'Pundonor', 'Perreo', 'Coches de choque']);
const VALUE = ['2 cañas y una tapa', '1 bocata de calamares', 'Cesión con opción de devolución', '35 € y una nevera', 'Gratis, y aun así caro', '3 Bizum pendientes', '1 sudadera y un cargador', 'Cláusula: 1 paella', '0,99 € (con cupón)', '12 € y trae las cervezas', 'Un táper devuelto', '½ kilo de gambas', 'Se cambia por portero', 'Media pizza fría', '2 entradas para el teleférico', '1 plaza de garaje (compartida)', 'Lo que marque la voluntad', '400 puntos de la gasolinera', '6 fichas de coches de choque', 'Un peluche de la feria'];
const MINUTES = ['11 min sin pedir el cambio', '4 min hasta pedir agua', '90 min… en el bar', '7 min y mira al banquillo', '23 min con la misma excusa', '2 min corriendo, 88 señalando', '0 min de calentamiento', '16 min buscando la espinillera', '45 min atándose las botas', '31 min en fuera de juego', '1 sprint por temporada', '6 min discutiendo el saque'];
const EXCUSA = ['El sol le daba en la bota', 'Creía que era a las diez', 'El balón pesaba más de lo normal', 'Venía de otra pachanga', 'Se lo impidió el césped', 'Cenó tarde y cenó mucho', 'Tenía el móvil en silencio', 'Las botas son de su primo', 'Estaba pagando el parking', 'Se le cruzó una paloma', 'Pensó que jugaban a favor de viento', 'Le pasaban balones con mala intención', 'Estaba esperando el Bizum', 'Con la otra camiseta sí marca', 'El GPS lo llevó a otro estadio', 'Tenía una boda. Y se opuso', 'Se quedó sin fichas en la feria', 'Oyó un dembow y se distrajo', 'Su madre no le lavó el pantalón', 'El rival también corría'];
const FACTS = ['Celebra los goles del rival «por educación»', 'Calienta con mechero', 'Una vez tocó el balón en Cuenca', 'Convocado por ser el del coche', 'Tiene un póster de sí mismo', 'Juega con las botas de su primo', 'Trae la nevera, nunca el balón', 'Dice que en su época era distinto', 'Sigue esperando el pase de 2014', 'Pide falta antes de caerse', 'Ha avisado de que se va a las nueve', 'Nunca ha visto un fuera de juego', 'Debutó porque faltaba uno', 'Promesa del fútbol desde hace 20 años', 'Su representante es su tía', 'Se borra del grupo cada verano'];
export const COACHES = ['el del bar', 'un señor que pasaba', 'el DJ del autobús', 'tu cuñado', 'la abuela de alguien', 'el que trajo el balón', 'una app gratuita', 'el que grita más', 'el de mantenimiento', 'nadie, y se nota'];

export const nickname = (name, i = 0, sal = '') => pick(NICK, hash('k' + name + sal) + i);
export const position = (name, i = 0, sal = '') => pick(POS, hash('p' + name + sal) + i);

// Ficha completa. `sal` es la de esta apertura: con otra, el mismo amigo estrena mote, puesto y excusa
export function profile(name, i = 0, sal = '') {
  const h = hash('f' + name + sal), stats = [];
  for (let k = 0; stats.length < 3; k++) { const s = STAT[(h + i * 3 + k * 7) % STAT.length], r = hash(name + s + sal) % 100; stats.push({ label: s, value: HIGH.has(s) ? 82 + (r % 18) : 4 + (r % 58) }); }
  return { nick: nickname(name, i, sal), pos: position(name, i, sal), stats, value: pick(VALUE, (h >>> 3) + i), minutes: pick(MINUTES, (h >>> 5) + i), excusa: pick(EXCUSA, (h >>> 7) + i), fact: pick(FACTS, (h >>> 9) + i) };
}

// Convierte los equipos de la app en convocatorias: una entrada por jugador, sin repetir dorsal ni camiseta dentro del equipo.
// `media` = { photo(name) → url|null, emoji(name) → '🐸' } (photoFor / emojiFor de '@kit').
// Cada llamada es un sorteo nuevo (camisetas, jugadores 3D y rótulos comparten el resultado). Con { seed } sale siempre lo mismo
export function buildPeople(teams, countries, media = {}, { seed = Math.floor(Math.random() * 4294967296) } = {}) {
  let q = seed >>> 0; const azar = () => { q = (q + 0x6d2b79f5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [], sal = '#' + seed, partido = new Set();
  teams.forEach((team, ti) => {
    const country = countries[ti % countries.length], equipo = new Set(), shirts = new Set(), ms = team.members || [], casa = ms.length > 1 && azar() < 0.3 ? 1 + Math.floor(azar() * (ms.length - 1)) : -1;
    ms.forEach((m, i) => {
      let shirt = shirtName(m.name, country, i, sal);
      if (i === casa) { const n = baseName(m.name), l = CASA.map((f) => f(n)).filter((s) => s.length <= MAX); if (l.length) shirt = l[Math.floor(azar() * l.length)]; }
      for (let k = 1; shirts.has(shirt) && k < 9; k++) shirt = shirtName(m.name, country, i + k, sal);
      shirts.add(shirt);
      out.push({ name: m.name, shirt, ...dorsal(m, i, ms.length, country, equipo, partido, azar), team: ti, i, country, captain: i === 0, role: m.role || null, photoUrl: media.photo?.(m.name) || null, emoji: media.emoji?.(m.name) || '⚽', ...profile(m.name, i, sal) });
    });
  });
  return out;
}
