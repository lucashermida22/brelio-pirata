import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const entrada = path.resolve(root, 'animations/convocados/vivo/ver.html');

// Este build es deliberadamente una isla: solo empaqueta la película y sus
// imports. No instala la PWA de la portada, no enumera media/ y no copia
// recursos privados al resultado.
function rutaPublica() {
  return {
    name: 'la-ultima-arenita-ruta-publica',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const html = Object.values(bundle).find((item) => item.type === 'asset' && item.fileName.endsWith('/ver.html'));
        if (html) { delete bundle[html.fileName]; html.fileName='index.html'; bundle['index.html']=html; }
      },
    },
  };
}

export default defineConfig({
  root,
  publicDir:false,
  base: '/la-ultima-arenita/',
  resolve: { alias: { '@kit': path.join(root, 'app/versus/kit.js') } },
  worker: { format: 'es' },
  plugins: [rutaPublica()],
  build: {
    target: 'esnext',
    outDir: path.resolve(root, 'dist/la-ultima-arenita'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: { 'la-ultima-arenita/index': entrada },
    },
  },
});
