// La parte instalable del build: huellas de media/, lista de descargas por animación y service worker.
//   __MEDIA_V__      { clave: huella } → app/api.js pide /media/<clave>?v=<huella>. Cambiar un fichero cambia su URL: nunca suena el viejo
//   descargas.json   qué ficheros necesita cada animación y cada escena que se teclea (app/pwa/descargas.js)
//   sw.js            app/pwa/sw.js con lo imprescindible para abrir la portada sin conexión
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const huella = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 12);      // la misma que scripts/precarga.mjs: así las dos listas nombran igual cada fichero
const ficheros = (d, rel = '') => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? ficheros(path.join(d, e.name), `${rel}${e.name}/`) : [`${rel}${e.name}`])) : []);
const urlMedia = (k, v) => `/media/${k.split('/').map(encodeURIComponent).join('/')}?v=${v}`;
const PORTADA = ['comun/hero.jpg', 'mati/hero.jpg'], ICONOS = ['/favicon.svg', '/icono-192.png', '/icono-512.png', '/app.webmanifest'];

export function pwa(root, { activo = true } = {}) {
  const MEDIA = path.join(root, 'media'), media = {}, peso = {};
  let salida = path.join(root, 'dist'), base = null;
  return {
    name: 'lerelio-pwa',
    apply: 'build',
    config() {
      for (const k of ficheros(MEDIA)) { const b = fs.readFileSync(path.join(MEDIA, k)); media[k] = huella(b); peso[k] = b.length; }
      return { define: { __MEDIA_V__: JSON.stringify(media), __PWA__: JSON.stringify(!!activo) } };
    },
    configResolved(c) { salida = path.resolve(c.root, c.build.outDir); },
    // al final: Vite quita antes los trozos que solo traían CSS
    generateBundle: { order: 'post', async handler(_, bundle) {
      const { SECRETOS } = await import(pathToFileURL(path.join(root, 'animations/selecciones/secretos/index.js'))), { ATAJOS } = await import(pathToFileURL(path.join(root, 'app/atajos.js')));
      const trozos = Object.values(bundle).filter((c) => c.type === 'chunk'), de = new Map();
      for (const c of trozos) for (const m of c.moduleIds) de.set(path.relative(root, m.split('?')[0]).split(path.sep).join('/'), c.fileName);
      const entrada = trozos.find((c) => c.isEntry && c.facadeModuleId?.endsWith('index.html'));
      if (!entrada) this.error('pwa: no encuentro la entrada (index.html)');

      // todo lo que arrastra un trozo de código: lo que importa, su CSS y sus ficheros. Con `perezosos`, también lo que carga después, salvo `corta`.
      // De la portada no se sigue: ya está bajada, y desde ella se llega a todas las animaciones
      let raiz = new Set();
      const arrastra = (f, perezosos, corta = new Set(), visto = new Set()) => {
        const c = bundle[f]; if (!c || visto.has(f) || (visto.size && raiz.has(f))) return visto; visto.add(f);
        if (c.type !== 'chunk') return visto;
        for (const a of [...(c.viteMetadata?.importedAssets || []), ...(c.viteMetadata?.importedCss || [])]) visto.add(a);
        for (const i of c.imports) arrastra(i, perezosos, corta, visto);
        if (perezosos) for (const i of c.dynamicImports) if (!corta.has(i)) arrastra(i, true, corta, visto);
        return visto;
      };
      // claves de media/ que nombra el código: enteras ('sao/opening.mp3') o por su nombre suelto dentro de su carpeta ('sagrada')
      // (sin los trozos con la tabla de huellas o el registro de atajos, que las nombran todas)
      const claves = Object.keys(media), tablas = new Set([de.get('app/api.js'), de.get('app/atajos.js'), entrada.fileName]), nombra = (fs_) => {
        const s = [...fs_].filter((f) => !tablas.has(f)).map((f) => (bundle[f].type === 'chunk' ? bundle[f].code : '')).join('\n'), sueltas = new Set([...s.matchAll(/["'`]([\w-]{3,40})["'`]/g)].map((m) => m[1]));
        return claves.filter((k) => s.includes(k) || (k.startsWith('selecciones/') && k.endsWith('.mp3') && sueltas.has(path.basename(k, '.mp3'))));
      };
      const lista = [], num = new Map(), apunta = (u, n) => { if (!num.has(u)) { num.set(u, lista.length); lista.push([u, n]); } return num.get(u); };
      const bytes = (f) => { const x = bundle[f]; return Buffer.byteLength(x.code ?? x.source); };
      const grupo = (fs_, ks) => [...[...fs_].map((f) => apunta('/' + f, bytes(f))), ...ks.map((k) => apunta(urlMedia(k, media[k]), peso[k]))];

      const anims = [...de.keys()].filter((m) => /^animations\/[^/]+\/index\.js$/.test(m)), indices = anims.map((m) => de.get(m));
      const portada = arrastra(entrada.fileName, false); for (const f of indices) arrastra(f, false, undefined, portada);
      // las escenas que se teclean en Noche de Selecciones van cada una en su grupo: las de secretos/index.js y las sueltas (<palabra>/<palabra>.js)
      const S = 'animations/selecciones', escenas = SECRETOS.map((d) => [d.id, path.posix.join(S, 'secretos', /import\(\s*['"]([^'"]+)/.exec(String(d.cargar))[1])]);
      for (const a of ATAJOS) if (a.anim === 'selecciones' && !a.escena && !a.jugador && de.has(`${S}/${a.palabra}/${a.palabra}.js`)) escenas.push([a.palabra, `${S}/${a.palabra}/${a.palabra}.js`]);
      for (const [id, m] of escenas) if (!de.has(m)) this.error(`pwa: la escena «${id}» no sale en el build (${m})`);
      const corta = new Set(escenas.map(([, m]) => de.get(m)));
      raiz = portada;

      const grupos = { portada: grupo(portada, PORTADA.filter((k) => media[k])) };
      for (const m of anims) {
        const id = m.split('/')[1], todo = arrastra(de.get(m), true, corta), suyos = [...todo].filter((f) => !portada.has(f));
        const fuente = id === 'selecciones' ? '' : ficheros(path.join(root, 'animations', id)).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(root, 'animations', id, f), 'utf8')).join('\n');
        grupos[id] = grupo(suyos, [...new Set([...nombra(todo), ...claves.filter((k) => fuente && (k.startsWith(`${id}/`) || fuente.includes(k)))])].filter((k) => id !== 'selecciones' || !escenas.some(([e]) => k === `selecciones/${e}.mp3`)));
      }
      const partido = new Set(grupos.selecciones), inicio = new Set(grupos.portada);
      for (const [id, m] of escenas) { const f = arrastra(de.get(m), true, corta); grupos[`selecciones/${id}`] = grupo(f, nombra([...f].filter((x) => !partido.has(num.get('/' + x)) && !inicio.has(num.get('/' + x))))).filter((i) => !partido.has(i) && !inicio.has(i)); }
      // lo que carga la portada por su cuenta: librerías 3D (las usan casi todas) y la chuleta
      const sueltos = entrada.dynamicImports.filter((f) => !portada.has(f)), esLib = (f) => bundle[f].moduleIds.length && bundle[f].moduleIds.every((m) => m.includes('node_modules') || m.startsWith('\0'));
      grupos.motor = grupo(new Set(sueltos.filter(esLib).flatMap((f) => [...arrastra(f, true, corta)])), []);
      grupos.chuleta = (() => { const f = de.get('app/chuleta/panel.js'), t = f ? arrastra(f, true, corta) : new Set(); return grupo(t, claves.filter((k) => k.startsWith('chuleta/'))); })();
      // canciones de selecciones que no son de ninguna escena (himnos, saludos de cada país…): se piden con nombres compuestos
      { const ya = new Set(Object.values(grupos).flat()); grupos.selecciones.push(...grupo([], claves.filter((k) => k.startsWith('selecciones/'))).filter((i) => !ya.has(i))); }
      const vistos = new Set(Object.values(grupos).flat());
      grupos.resto = grupo(Object.keys(bundle).filter((f) => f.startsWith('assets/')), claves).filter((i) => !vistos.has(i));

      base = { v: '/' + entrada.fileName, ficheros: lista, grupos };
      this.emitFile({ type: 'asset', fileName: 'descargas.json', source: JSON.stringify(base) });
      const nucleo = ['/', ...ICONOS, ...grupos.portada.map((i) => lista[i][0])];
      const sw = fs.readFileSync(path.join(root, 'app/pwa/sw.js'), 'utf8').replace('/*NUCLEO*/[]', () => JSON.stringify(nucleo)).replace("/*VERSION*/''", () => JSON.stringify(entrada.fileName)).replace('/*ACTIVO*/true', String(!!activo));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    } },
    closeBundle() {
      if (!base) return;
      // con uno que falte, el service worker no se instalaría
      const mal = base.ficheros.filter(([u]) => u.startsWith('/assets/') && !fs.existsSync(path.join(salida, u))).map(([u]) => u);
      if (mal.length) throw new Error(`pwa: en descargas.json y no en el build: ${mal.join(', ')}`);
      const mb = (g) => (base.grupos[g].reduce((a, i) => a + base.ficheros[i][1], 0) / 1e6).toFixed(1);
      console.log(`Descargas (MB): ${Object.keys(base.grupos).map((g) => `${g} ${mb(g)}`).join(' · ')} · total ${(base.ficheros.reduce((a, f) => a + f[1], 0) / 1e6).toFixed(1)}`);
    },
  };
}
