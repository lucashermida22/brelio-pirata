// Plugin de Vite: escribe dist/precarga.json, la lista de todo lo que pueden pedir las animaciones, para el botón «Precargar todo» (app/precarga).
// Sale del propio build (dist/assets) y de media/: una animación nueva entra sola, sin apuntarla en ningún sitio.
//   { v, archivos: [[ruta, bytes, bytes que viajan (js y css van comprimidos), grupo, huella (solo media)]] }
//   grupo = carpeta de animations/ que lo usa; '' si lo usan varias o es de la propia web
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const lista = (dir, rel = '') => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []).flatMap((e) => (e.name[0] === '.' ? [] : e.isDirectory() ? lista(path.join(dir, e.name), rel + e.name + '/') : [rel + e.name]));

export function precarga(raiz) {
  const deQuien = new Map(), anota = (f, id) => deQuien.set(f, deQuien.has(f) && deQuien.get(f) !== id ? '' : id);
  return {
    name: 'lerelio-precarga',
    apply: 'build',
    // recorre cada animación desde su index.js y apunta los trozos, estilos y recursos a los que llega
    generateBundle(_, bundle) {
      const trozos = Object.values(bundle).filter((c) => c.type === 'chunk'), entradas = new Set(trozos.filter((c) => c.isEntry).map((c) => c.fileName));
      const deAnim = (c) => c.moduleIds.map((m) => /\/animations\/([^/]+)\/index\.js$/.exec(m)?.[1]).filter(Boolean), portadas = new Set(trozos.filter((c) => deAnim(c).length).map((c) => c.fileName));
      for (const c of trozos) for (const id of deAnim(c)) {
        const vistos = new Set(portadas), cola = [c.fileName]; vistos.delete(c.fileName);      // hay animaciones que abren otras: ahí se para
        while (cola.length) {
          const f = cola.pop(), t = bundle[f]; if (!t || vistos.has(f) || entradas.has(f)) continue; vistos.add(f); anota(f, id);
          for (const a of [...(t.viteMetadata?.importedAssets || []), ...(t.viteMetadata?.importedCss || [])]) if (!vistos.has(a)) { vistos.add(a); anota(a, id); }
          cola.push(...t.imports, ...t.dynamicImports);
        }
      }
    },
    writeBundle(op) {
      const anims = fs.readdirSync(path.join(raiz, 'animations'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
      const codigo = anims.map((id) => [id, lista(path.join(raiz, 'animations', id)).filter((f) => f.endsWith('.js') && !f.startsWith('tools/')).map((f) => fs.readFileSync(path.join(raiz, 'animations', id, f), 'utf8')).join('\n')]);
      const deCarpeta = (c) => { if (anims.includes(c)) return c; const q = codigo.filter(([, s]) => new RegExp(`['"\`]${c}/`).test(s)); return q.length === 1 ? q[0][0] : ''; }, memo = {};
      const archivos = lista(path.join(op.dir, 'assets')).filter((f) => !f.endsWith('.map')).map((f) => {
        const b = fs.readFileSync(path.join(op.dir, 'assets', f)); return [`/assets/${f}`, b.length, /\.(js|css)$/.test(f) ? gzipSync(b).length : b.length, deQuien.get(`assets/${f}`) || ''];
      });
      for (const f of lista(path.join(raiz, 'media'))) {
        const b = fs.readFileSync(path.join(raiz, 'media', f)), c = f.split('/')[0];
        archivos.push(['/media/' + f.split('/').map(encodeURIComponent).join('/'), b.length, b.length, memo[c] ??= deCarpeta(c), createHash('sha256').update(b).digest('hex').slice(0, 12)]);
      }
      fs.writeFileSync(path.join(op.dir, 'precarga.json'), JSON.stringify({ v: createHash('sha256').update(JSON.stringify(archivos)).digest('hex').slice(0, 12), archivos }));
    },
  };
}
