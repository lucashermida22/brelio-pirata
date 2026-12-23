import fs from 'node:fs';
globalThis.createImageBitmap = async () => ({}); 
const G = process.argv[2]; const buf = fs.readFileSync(G);
globalThis.fetch = async () => new Response(buf, { headers: { 'content-length': String(buf.length) } });
const { dragon } = await import('../eng/animations/dragon/motor/carga.js');
const n0 = 20 + 0, g = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)));
const a = g.animations.find((x) => x.name === 'vuela'); const dur = Math.max(...a.samplers.map((s) => g.accessors[s.input].max[0]));
const fps = 30, nf = Math.round(dur * fps) + 1;
const d = await dragon('x', { dragon: { pos: Array(nf).fill([0, 0, 0]), quat: Array(nf).fill([0, 0, 0, 1]) }, fps, clip: 'vuela' });
fs.writeFileSync('vb.bin', Buffer.from(d.vb)); fs.writeFileSync('ib.bin', Buffer.from(d.ib.buffer)); fs.writeFileSync('h.bin', Buffer.from(d.H.buffer));
let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < d.nv; i += 7) { const p = d.pose(i, 0); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
const J = { nv: d.nv, ni: d.ib.length, nh: d.nh, nf, fps, dur, partes: d.partes.map((p) => [p.i, p.n, p.nombre]), lo, hi }; fs.writeFileSync('m.json', JSON.stringify(J)); console.log(J);
setTimeout(() => process.exit(0), 100);
