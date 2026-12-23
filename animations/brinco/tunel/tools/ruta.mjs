// Revisa la curva: que no se cruce consigo misma y cuánto se cierra.  node animations/brinco/tunel/tools/ruta.mjs [plano.svg]
import fs from 'node:fs';
import { forma, curva, estiloEn } from '../forma.js';
import { v } from '../../../../motor/webgpu/mates.js';
const n = forma.largo, P = Array.from({ length: n + 1 }, (_, d) => curva(d)); let junto = [1e9], radio = [1e9];
for (let i = 0; i <= n; i++) for (let j = i + 40; j <= n; j++) { const l = Math.hypot(...v.menos(P[i].p, P[j].p)); if (l < junto[0]) junto = [l, i, j]; }
for (let i = 2; i < n - 2; i++) { const r = 4 / Math.acos(Math.min(1, v.punto(P[i - 2].t, P[i + 2].t)) || 1e-9); if (r < radio[0]) radio = [r, i]; }
console.log('más cerca de sí misma (m, de, a):', junto, '· curva más cerrada (radio, metro):', radio, '· alto de', Math.min(...P.map((q) => q.p[1])).toFixed(0), 'a', Math.max(...P.map((q) => q.p[1])).toFixed(0));
if (junto[0] < 16 || radio[0] < 9) process.exitCode = 1;
for (const d of [125, 160, 178, 184, 196]) console.log(d, estiloEn(d)?.avance.toFixed(3));
if (process.argv[2]) { const l = (a, b) => P.map((q) => `${q.p[a].toFixed(1)},${(-q.p[b]).toFixed(1)}`).join(' '); fs.writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-300 -450 900 600"><rect x="-300" y="-450" width="900" height="600" fill="#fff"/><polyline points="${l(0, 2)}" fill="none" stroke="#c06" stroke-width="3"/><g transform="translate(300 0)"><polyline points="${l(0, 1)}" fill="none" stroke="#06c" stroke-width="3"/></g>${P.filter((_, i) => i % 40 === 0).map((q, i) => `<text font-size="12" x="${q.p[0]}" y="${-q.p[2]}">${i * 40}</text>`).join('')}</svg>`); }
