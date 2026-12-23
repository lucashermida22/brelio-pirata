// Compara el registro de atajos (app/atajos.js) con las palabras que escuchan de verdad las animaciones. Falla si no cuadran.
//   npm run atajos      (y lo pasa solo cada `vite build`, así que una palabra sin registrar no se publica)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const ficheros = (d) => fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'tools' ? [] : ficheros(`${d}/${e.name}`)) : /\.m?js$/.test(e.name) ? [`${d}/${e.name}`] : []));

// el texto entre el paréntesis de `(` y el suyo, sin confundirse con los de dentro de cadenas y comentarios
function dentro(s, i) {
  let n = 0, q = '';
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = ''; continue; }
    if (c === '/' && s[j + 1] === '/') { j = s.indexOf('\n', j); if (j < 0) break; continue; }
    if (c === '/' && s[j + 1] === '*') { j = s.indexOf('*/', j) + 1; if (!j) break; continue; }
    if (c === "'" || c === '"' || c === '`') q = c; else if (c === '(') n++; else if (c === ')' && !--n) return s.slice(i + 1, j);
  }
  return s.slice(i + 1, i + 200);
}

export async function revisa() {
  const { ATAJOS, CARTAS, FONDO } = await import(pathToFileURL(path.join(RAIZ, 'app/atajos.js'))), { SECRETOS } = await import(pathToFileURL(path.join(RAIZ, 'animations/selecciones/secretos/index.js')));
  const mal = [], oye = new Map(), anota = (anim, k, donde) => oye.set(`${anim}/${k}`, donde), clave = (a) => `${a.anim}/${a.jugador ? '*' : a.palabra}`;

  // 1 · qué escucha el código: ctx.onType('palabra', …), ctx.onType(nombre, …, { jugador: true }) y las escenas de Noche de Selecciones
  for (const f of ficheros('animations')) {
    const s = lee(f), anim = f.split('/')[1];
    for (const m of s.matchAll(/\.onType\s*\(/g)) {
      const a = dentro(s, m.index + m[0].length - 1), k = /^\s*(['"`])([^'"`$]+)\1\s*,/.exec(a)?.[2], donde = `${f}:${s.slice(0, m.index).split('\n').length}`;
      if (k) anota(anim, k.toLowerCase(), donde);
      else if (/\{\s*jugador:\s*true\s*\}\s*$/.test(a)) anota(anim, '*', donde);
      else if (f !== 'animations/selecciones/play.js' || !/^k, \(\) => secreto\(d, k\)$/.test(a)) mal.push(`${donde}: onType con una palabra que no se puede leer aquí. Escríbela entre comillas o, si es el nombre de un jugador, añade { jugador: true } al final`);
    }
  }
  for (const d of SECRETOS) for (const k of d.teclas) anota('selecciones', k, 'animations/selecciones/secretos/index.js');

  // 2 · lo que se escucha está registrado, y lo registrado se escucha
  const lista = new Set(ATAJOS.map(clave));
  for (const [k, donde] of oye) if (!lista.has(k)) { const [anim, p] = k.split('/'); mal.push(`${donde}: «${p === '*' ? 'nombre de jugador' : p}» no está en app/atajos.js. Añade su línea: { anim: '${anim}', palabra: '${p === '*' ? 'su nombre' : p}', ${p === '*' ? 'jugador: true, ' : ''}que: 'qué pasa' }, o secreta: true si es sorpresa`); }
  for (const a of ATAJOS) if (!oye.has(clave(a))) mal.push(`app/atajos.js: «${a.palabra}» (${a.anim}) no la escucha nadie. Quítala o conéctala en animations/${a.anim}/`);

  // 3 · cada línea está bien escrita
  const vistas = new Set(), ids = new Set(SECRETOS.map((d) => d.id));
  for (const a of ATAJOS) {
    const di = (t) => mal.push(`app/atajos.js: «${a.palabra}» (${a.anim}) ${t}`), otra = (k) => ATAJOS.some((b) => b.anim === a.anim && b.palabra === k && !b.jugador);
    if (vistas.has(clave(a))) di('está dos veces'); vistas.add(clave(a));
    if (!a.jugador && !/^[a-zñ0-9]{2,16}$/.test(a.palabra)) di('tiene que ir en minúsculas, sin acentos ni espacios, de 2 a 16 letras');
    if (a.igual && !otra(a.igual)) di(`dice ser igual que «${a.igual}», que no está`);
    if (a.prefijo && !(otra(a.prefijo) && a.prefijo.startsWith(a.palabra))) di(`no es el principio de «${a.prefijo}»`);
    if (a.carta && !CARTAS.some((c) => c.id === a.carta)) di(`va a una carta que no existe: ${a.carta}`);
    if (a.carta && a.carta !== 'demas' && !a.que && !a.secreta) di('necesita su frase (que)');
    if (a.escena && !ids.has(a.escena)) di(`apunta a una escena que no está en secretos/index.js: ${a.escena}`);
    // una palabra que lleva otra dentro despierta a las dos («alvaro» lleva «var»), salvo que un prefijo se adelante
    for (const b of ATAJOS) if (b !== a && b.anim === a.anim && !a.jugador && !b.jugador && a.palabra.includes(b.palabra) && a.igual !== b.palabra && a.prefijo !== b.palabra && b.prefijo !== a.palabra
      && !ATAJOS.some((p) => p.anim === a.anim && p.prefijo === a.palabra && p.palabra.length < a.palabra.indexOf(b.palabra) + b.palabra.length)) di(`lleva dentro «${b.palabra}» y saltarían las dos. Cambia una, o registra un prefijo`);
  }

  // 4 · los memes: cada palabra suya tiene escenas que enseñar
  const memes = lee('animations/selecciones/memes/index.js').match(/const ESCENAS = \{(.*)\};/)?.[1] || '', cortos = [...lee('animations/selecciones/memes/cortos.js').matchAll(/^ {2}(\w+): \[\{/gm)].map((m) => m[1]);
  for (const a of ATAJOS) if (a.escena === 'memes' && !cortos.includes(a.palabra) && !new RegExp(`(^|[\\s,])${a.palabra}\\s*[,:]`).test(memes)) mal.push(`app/atajos.js: «${a.palabra}» va a los memes, pero no tiene escena en memes/index.js (ESCENAS) ni en memes/cortos.js`);
  // 5 · las secretas dicen en qué asalto se ganan, y las sorpresas de fondo son las que hay
  for (const a of ATAJOS) if (a.secreta && !([2, 3].includes(a.asalto) && a.que)) mal.push(`app/atajos.js: «${a.palabra}» es secreta: necesita su asalto (2 o 3) y su frase (que)`);
  const gags = ['rayas', ...[...lee('animations/selecciones/world/gags.js').matchAll(/^ {4}(\w+): \{ corto:/gm)].map((m) => m[1])], fondo = FONDO.map((f) => f.id);
  for (const g of gags) if (!fondo.includes(g)) mal.push(`animations/selecciones/world/gags.js: «${g}» no está en FONDO, en app/atajos.js`);
  for (const f of fondo) if (!gags.includes(f)) mal.push(`app/atajos.js: la sorpresa de fondo «${f}» no existe en world/gags.js`);
  return { mal, total: ATAJOS.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { mal, total } = await revisa();
  if (mal.length) { console.error(`Atajos: ${mal.length} sin cuadrar\n- ${mal.join('\n- ')}`); process.exit(1); }
  console.log(`Atajos: ${total} en el registro, y todos cuadran con el código`);
}
