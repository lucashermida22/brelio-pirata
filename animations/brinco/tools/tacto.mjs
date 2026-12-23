// Mide cómo se siente la carrera, sin gráfica:  node animations/brinco/tools/tacto.mjs
// Falla si el mando se vuelve lento o si vuelve a ganar quien no juega. Los porqués, en «Cómo se siente» de CONTRATO.md.
import { creaCarrera } from '../carrera.js';
import { creaMando } from '../mando.js';
const MS = 1000 / 60, TRAMOS = ['prado', 'tunel', 'torre', 'nether', 'casa'], formas = await Promise.all(TRAMOS.map((t) => import(`../${t}/forma.js`).then((x) => x.forma)));
let mal = 0; const mira = (que, vale, bien) => { if (!bien) mal++; console.log(`${bien ? '✓' : '✗'} ${que}: ${typeof vale === 'number' ? Math.round(vale * 100) / 100 : vale}`); };

const llano = { id: 'llano', largo: 4000, punta: 18, curva: (d) => ({ p: [0, 0, d], t: [0, 0, 1], n: [0, 1, 0] }), ancho: () => 60 };
const prueba = (teclas, n, forma = llano) => { const p = creaCarrera(forma), r = []; for (let k = 0; k < 90; k++) p.paso({}); for (let k = 0; k < n; k++) { p.paso(teclas(k)); r.push({ ...p.e }); } return r; }, lateral = (r) => r.map((e, i) => (i ? e.lado - r[i - 1].lado : e.lado) / (MS / 1000));
const v = lateral(prueba(() => ({ x: 1 }), 60)), top = v.at(-1); mira('ms hasta ir casi a tope de lado', (v.findIndex((x) => x > top * 0.9) + 1) * MS, v[8] > top * 0.9);
const g = lateral(prueba((k) => ({ x: k < 30 ? 1 : -1 }), 90)).slice(30); mira('ms en cambiar de lado', (g.findIndex((x) => x < 0) + 1) * MS, g[7] < 0);
for (const [q, m, a, b] of [['de un toque', 4, 1.8, 0.75], ['mantenido', 40, 3.2, 1.05]]) { const r = prueba((k) => ({ salta: k < m }), 100), aire = (r.filter((e) => !e.suelo).length * MS) / 1000; mira(`salto ${q}: metros`, Math.max(...r.map((e) => e.alto)), Math.max(...r.map((e) => e.alto)) > a); mira(`salto ${q}: segundos en el aire`, aire, aire < b); }
const con = (teclas) => { let s = 0, madejas = 0; for (const f of formas) { const p = creaCarrera(f); for (let k = 0; k < 7200 && !p.acabado; k++) p.paso(teclas(k)); s += p.e.s; madejas += p.e.total; } return s - madejas * 0.1; };
const nada = con(() => ({})), aporrea = con((k) => ({ salta: k % 30 < 14 })), nominal = formas.reduce((a, f) => a + f.largo / (f.punta || 24), 0);
mira('tiempo final sin tocar nada', nada, nada > nominal * 0.88); mira('tiempo final aporreando ESPACIO sin mirar', aporrea, aporrea > nominal * 0.7);
{ const r = prueba((k) => ({ x: 1, z: k < 80 ? -1 : 0 }), 90); mira('derrapar segundo y pico y soltar da turbo', r.at(-1).turbo, r.at(-1).turbo > 0.8); }
{ // nada se pierde entre dos lecturas del teclado
  const oye = {}; globalThis.addEventListener = (q, f) => { oye[q] = f; }; globalThis.document = { addEventListener() {}, hidden: false }; const m = creaMando({ style: {}, addEventListener() {} }), tecla = (q, code) => oye[q]({ code, preventDefault() {}, stopPropagation() {} });
  tecla('keydown', 'Space'); tecla('keyup', 'Space'); const t = m.lee().salta; mira('un toque más corto que un fotograma salta', String(t), t); const s = m.lee().salta; mira('y luego se suelta', String(s), !s);
  tecla('keydown', 'Space'); m.lee(); tecla('keyup', 'Space'); tecla('keydown', 'Space'); const a = m.lee().salta, b = m.lee().salta; mira('soltar y volver a pulsar cuenta como dos', `${a}, ${b}`, !a && b); tecla('keyup', 'Space');
  tecla('keydown', 'KeyA'); tecla('keydown', 'KeyD'); mira('con A y D a la vez manda la última', m.lee().x, m.lee().x === 1); tecla('keyup', 'KeyD'); mira('y al soltarla vuelve la otra', m.lee().x, m.lee().x === -1);
}
if (mal) { console.error(`${mal} fuera de sitio`); process.exit(1); }
