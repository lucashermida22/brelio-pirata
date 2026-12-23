// Deja hecho lo caro de las consolas viejas: qué triángulos se quedan de la roca y del dragón al quitarles detalle.
//   npm i meshoptimizer --prefix /tmp/meshopt && MESHOPT=/tmp/meshopt/node_modules/meshoptimizer/index.js node hornea.mjs
// Sale ../recortes.pack: listas de vértices de valle.pack, acantilados.pack y dragon.glb. Si cambia alguno de los tres, hay que repetirlo.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const { MeshoptSimplifier: S } = await import(process.env.MESHOPT || 'meshoptimizer'); await S.ready;
globalThis.fetch = async (u) => new Response(fs.readFileSync(fileURLToPath(u))); globalThis.createImageBitmap = async () => ({});
const { valle, dragon } = await import('../../../dragon/motor/carga.js'), de = new URL('../../../dragon/assets/', import.meta.url).href;
const plano = JSON.parse(fs.readFileSync(new URL('plano.json', de))), [va, ac, dr] = [await valle(`${de}valle.pack`), await valle(`${de}acantilados.pack`), await dragon(`${de}dragon.glb`, plano)];

// Junta los vértices que están en el mismo sitio (las costuras de la textura), para poder quitar triángulos sin abrir grietas.
function junta(p, ix, paso = 1e-4) {
  const m = new Map(), a = new Uint32Array(p.length / 3), o = [];
  for (let i = 0; i < a.length; i++) { const k = `${Math.round(p[i * 3] / paso)},${Math.round(p[i * 3 + 1] / paso)},${Math.round(p[i * 3 + 2] / paso)}`; if (!m.has(k)) m.set(k, i); a[i] = m.get(k); }
  for (let t = 0; t < ix.length; t += 3) { const [x, y, z] = [a[ix[t]], a[ix[t + 1]], a[ix[t + 2]]]; if (x !== y && y !== z && x !== z) o.push(x, y, z); }
  return Uint32Array.from(o);
}
const listas = {}, pocos = (p, ix, n, paso) => S.simplifySloppy(junta(p, ix, paso), p, 3, null, n * 3, 1)[0];
[va, ac].forEach((m, i) => {
  const w = new Uint16Array(m.vb.buffer), p = new Float32Array(m.nv * 3); for (let v = 0; v < m.nv; v++) for (let k = 0; k < 3; k++) p[v * 3 + k] = m.lo[k] + w[v * 10 + k] / 65535 * m.s[k];
  listas[`roca${i}`] = pocos(p, m.ib, [16000, 26000][i], .02); listas[`foto${i}`] = pocos(p, m.ib, [70000, 110000][i], .02);
});
const V = new Float32Array(dr.vb), p = new Float32Array(dr.nv * 3); for (let i = 0; i < dr.nv; i++) p.set([V[i * 16], V[i * 16 + 1], V[i * 16 + 2]], i * 3);
for (const [n, q, a, b] of [['cuerpo', dr.partes.find((x) => !x.ala), 1500, 9000], ['ala', dr.partes.find((x) => x.ala), 220, 1600]]) { const ix = dr.ib.subarray(q.i, q.i + q.n); listas[`${n}0`] = pocos(p, ix, a); listas[`${n}1`] = S.simplify(ix, p, 3, b * 3, .02)[0]; }

const cab = [], trozos = []; for (const [nombre, l] of Object.entries(listas)) { cab.push([nombre, l.length]); const b = new Uint8Array(l.length * 4); let a = 0; l.forEach((x, i) => { const d = x - a, z = ((d << 1) ^ (d >> 31)) >>> 0; a = x; for (let k = 0; k < 4; k++) b[l.length * k + i] = z >>> (8 * k); }); trozos.push(b); }
const j = Buffer.from(JSON.stringify(cab)), n = Buffer.alloc(4); n.writeUInt32LE(j.length); const f = zlib.gzipSync(Buffer.concat([n, j, ...trozos]), { level: 9 });
fs.writeFileSync(new URL('../recortes.pack', import.meta.url), f); console.log(cab.map(([a, b]) => `${a} ${b / 3}`).join(' · '), `${(f.length / 1e6).toFixed(2)} MB`);
