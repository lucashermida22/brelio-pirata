// Las madejas del prado: ovillos con un hilo suelto que cuelga. Al cogerlos se deshacen: el hilo da una vuelta alrededor de Brinco y se le mete en la cola.
//   const p = await creaMadejas(k, juego, { sitios });   sitios: [{ pos, color }], en el orden de forma.madejas.  p es una pieza del motor
import { LANA } from '../lana.js';
import { creaCosas, creaHilos } from './index.js';

const TAM = 0.84, DURA = 0.8, N = 16, SUELTOS = 6, LAZOS = 4, ESTELA = 6, LARGA = 11, suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mezcla = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const gira = (a, b, tam) => { const c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); return [c * d * tam, e * tam, -s * d * tam, 0, -c * e * tam, d * tam, s * e * tam, 0, s * tam, 0, c * tam, 0]; };

export async function creaMadejas(k, juego, { sitios, alcance = 90 } = {}) {
  const [bolas, hilos] = await Promise.all([creaCosas(k, { tope: sitios.length }), creaHilos(k, { tope: 44 + 8 * (1 + SUELTOS) + LAZOS + ESTELA, nudos: N, trozos: 150, lados: 9 })]);
  const idas = [], antes = new Map(); let reloj = 0, turbo = 0, lio = 0, huella = [];
  const calla = juego.oye?.((e) => { if (e.que !== 'madeja') return; const i = e.i ?? sitios.findIndex((m) => Math.hypot(m.pos[0] - e.pos[0], m.pos[1] - e.pos[1], m.pos[2] - e.pos[2]) < 0.6); if (i >= 0) { idas.push({ i, t: 0 }); if (idas.length > 8) idas.shift(); } });
  return {
    nombre: 'madejas', bolas, hilos,
    prepara(f) {
      const ve = juego.ve, dt = Math.min(f.dt, 0.05), l = [], h = [], C = f.cam.pos; reloj += dt; const ahora = new Map(), t = reloj;
      // pegada a la cámara no pinta nada: se encoge, para no tapar a Brinco
      const bola = (clave, i, pos, a, b, tam) => { tam *= suave(1.4, 3.8, Math.hypot(pos[0] - C[0], pos[1] - C[1], pos[2] - C[2])); if (tam < 0.01) return; const m = [...gira(a, b, tam), ...pos, 1]; l.push({ que: 'ovillo', m, antes: f.corte ? m : antes.get(clave) || m, color: LANA[sitios[i].color], azar: azar(i), capa: 1 }); ahora.set(clave, m); };
      const lista = []; sitios.forEach((m, i) => { if (juego.cogida?.(i) || m.d < (juego.ve.d ?? -1e3) - 1.2) return; const d = Math.hypot(m.pos[0] - C[0], m.pos[1] - C[1], m.pos[2] - C[2]); if (d < alcance) lista.push([d, i]); }); lista.sort((a, b) => a[0] - b[0]);
      lista.forEach(([d, i], j) => {
        const m = sitios[i], g = azar(i) * 6.28, y = m.pos[1] + Math.sin(t * 2.3 + i) * 0.10, a = t * 1.1 + g, b = 0.35 + Math.sin(t * 1.3 + i) * 0.12; bola(i, i, [m.pos[0], y, m.pos[2]], a, b, TAM); if (j >= 44 || d > 45) return;
        // el cabo suelto: sale por un lado, cae por delante y acaba en rizo
        const A = a * 1, cx = Math.cos(A), cz = -Math.sin(A), R = TAM * 0.5, largo = 0.62 + 0.3 * azar(i + 9), p = []; for (let q = 0; q < N; q++) { const u = q / (N - 1), s = Math.max(0, (u - 0.28) / 0.72), an = 1.25 - Math.min(u / 0.28, 1) * 1.45, ro = R * 1.03 + 0.02, va = Math.sin(t * 2.6 + i - s * 2.4) * 0.11 * s, ri = suave(0.55, 1, s), w = s * 13; const x = Math.cos(an) * ro + ri * Math.cos(w) * 0.075, z = va + ri * Math.sin(w) * 0.075; p.push([m.pos[0] + cx * x - cz * z, y + Math.sin(an) * ro - s * largo, m.pos[2] + cz * x + cx * z]); }
        h.push({ p, r: 0.0335, color: LANA[m.color], clave: i });
      });
      // las que se están deshaciendo, contadas desde Brinco: así van con él aunque corra
      for (let j = idas.length - 1; j >= 0; j--) if ((idas[j].t += dt / DURA) >= 1.25) idas.splice(j, 1);
      const P = ve.pos, ar = ve.arriba || [0, 1, 0], de = ve.adelante || [Math.sin(ve.giro), 0, Math.cos(ve.giro)], la = [ar[1] * de[2] - ar[2] * de[1], ar[2] * de[0] - ar[0] * de[2], ar[0] * de[1] - ar[1] * de[0]], loc = (x, y, z) => P.map((q, i) => q + la[i] * x + ar[i] * y + de[i] * z);
      for (const o of idas) {
        if (!o.rel) { o.rel = sitios[o.i].pos.map((x, i) => x - P[i]); const d = Math.hypot(...o.rel); if (d > 2.2) o.rel = o.rel.map((x) => (x * 2.2) / d); }
        const c = LANA[sitios[o.i].color], x = o.t, lado = o.rel[0] * la[0] + o.rel[1] * la[1] + o.rel[2] * la[2] < 0 ? -1 : 1, cola = loc(0, 1.35, -1.15), nace = P.map((q, i) => q + o.rel[i]);
        // el camino: de donde estaba, por el costado de Brinco sin tocarlo, hasta la cola. Primero sale el cabo; la bola va detrás, cada vez más pequeña
        const donde = (e) => { const a = lado * (0.35 + e * 2.75), r = 1.3 + 0.15 * Math.sin(e * 3.14); return mezcla(mezcla(nace, loc(Math.sin(a) * r, 0.85 + 0.35 * Math.sin(e * 3.14), Math.cos(a) * r), suave(0, 0.35, e)), cola, suave(0.72, 1, e)); };
        const cab = suave(0, 0.3, x), bo = suave(0.12, 1.1, x), gordo = 1 - suave(0.02, 0.62, x), sitio = donde(bo); if (gordo > 0.04) bola(`x${o.i}`, o.i, sitio, x * 20 * lado, 0.4 + x * 9, TAM * gordo ** 0.6 * (1 + 0.3 * Math.sin(Math.min(1, x * 7) * 3.14)));
        const p = [], r = []; for (let q = 0; q < N; q++) { const u = q / (N - 1), y = donde(bo + (cab - bo) * u), w = u * 19 - x * 24, rz = 0.20 * Math.sin(3.14 * u) * (1 - bo); p.push(y.map((q, i) => q + la[i] * Math.cos(w) * rz + ar[i] * Math.sin(w) * rz)); r.push(0.032 * (1 - 0.8 * suave(0.9, 1.25, x)) * (q === N - 1 && cab < 1 ? 0.3 : 1)); }
        h.push({ p, r, color: c, clave: `h${o.i}` });
        // y un puñado de hebras cortas que saltan
        if (x < 1) for (let s = 0; s < SUELTOS; s++) { const a = azar(o.i * 7 + s) * 6.28, su = 0.4 + azar(s + o.i * 3) * 0.9, v0 = 1.1 + azar(s * 5 + o.i) * 1.3, T = x * DURA, ce = [nace[0] + Math.cos(a) * v0 * T * 1.7, nace[1] + (su * 3.2 * T - 4.5 * T * T), nace[2] + Math.sin(a) * v0 * T * 1.7], pp = [], gi = a + T * 9; for (let q = 0; q < N; q++) { const u = q / (N - 1) - 0.5, w = u * 8 + gi; pp.push([ce[0] + Math.cos(w) * 0.09 + u * 0.34 * Math.cos(gi), ce[1] + Math.sin(w) * 0.09 + u * 0.30 * Math.sin(gi * 0.7), ce[2] + Math.sin(w + 1) * 0.06 + u * 0.3 * Math.sin(gi)]); } h.push({ p: pp, r: 0.017 * (1 - x ** 3), color: c.map((q) => q * (0.8 + 0.4 * azar(s))), clave: `s${o.i}.${s}` }); }
      }
      // liado: vueltas de hilo de la madeja alrededor de la tripa, que se aprietan al pegarse y se sueltan al salir
      lio += ((ve.estado === 'liado' ? 1 : 0) - lio) * Math.min(1, dt * 9);
      if (lio > 0.05) for (let j = 0; j < LAZOS; j++) { const z = (j - 1.5) * 0.42, ho = 1 + (1 - lio) * 1.4, p = []; for (let q = 0; q < N; q++) { const a = (q / (N - 1)) * 6.9 + j * 1.9 + t * 3; p.push(loc(Math.cos(a) * 0.74 * ho, 0.30 + Math.sin(a) * 0.78 * ho, z + 0.22 * Math.sin(a * 0.5 + j) + (q / N - 0.5) * 0.2)); } h.push({ p, r: 0.05 * lio, color: LANA[(j * 2) % 6], clave: `l${j}` }); }
      // con turbo, una estela: seis hebras que se quedan por donde ha pasado, trenzadas y abriéndose
      const nace = loc(0, 0.95, -1.35); if (f.corte || (huella[0] && Math.hypot(...nace.map((x, i) => x - huella[0].p[i])) > 5)) huella = [];
      if (!huella[0] || Math.hypot(...nace.map((x, i) => x - huella[0].p[i])) > 0.12) { huella.unshift({ p: nace, la, ar }); if (huella.length > 110) huella.pop(); }
      turbo += ((ve.turbo > 0 && ve.estado !== 'liado' ? 1 : 0) - turbo) * Math.min(1, dt * (ve.turbo > 0 ? 6 : 3));
      if (turbo > 0.03 && huella.length > 2) {
        const nudos = []; let q = 0, va = 0; for (let j = 0; j < N; j++) { const meta = (j / (N - 1)) * LARGA * turbo; for (;;) { const a = q ? huella[q - 1].p : nace, b = huella[q]; const d = Math.hypot(...b.p.map((x, i) => x - a[i])); if (va + d >= meta || q === huella.length - 1) { const e = d ? Math.min(1, (meta - va) / d) : 0; nudos.push({ ...b, p: mezcla(a, b.p, e), u: j / (N - 1) }); break; } va += d; q++; } }
        for (let j = 0; j < ESTELA; j++) h.push({ p: nudos.map((x) => { const a = (j / ESTELA) * 6.28 + x.u * 5 - t * 9, ro = 0.10 + 0.55 * x.u; return x.p.map((y, i) => y + x.la[i] * Math.cos(a) * ro + x.ar[i] * (Math.sin(a) * ro * 0.7 - 0.25 * x.u)); }), r: nudos.map((x) => 0.055 * turbo * (1 - x.u ** 2 * 0.9)), color: LANA[j], clave: `e${j}` });
      }
      antes.clear(); for (const [q, m] of ahora) antes.set(q, m); bolas.pon(l.slice(0, sitios.length)); hilos.pon(h); bolas.prepara(f);
    },
    fuera() { calla?.(); },
    sombra(q) { bolas.sombra(q); hilos.sombra(q); }, opaco(q, f) { bolas.opaco(q, f); hilos.opaco(q, f); },
  };
}
