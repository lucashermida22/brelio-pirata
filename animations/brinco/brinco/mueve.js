// La postura de Brinco y de Ana en cada paso. Sin gráfica: se puede probar solo.
//   const mv = creaMueve(huesos);  mv.paso(ve, dt);  mv.mat (huesos × 12, ya con la postura de reposo descontada), mv.hilos (cuernos y cola), mv.gesto
// La postura sale de ve (animations/brinco/CONTRATO.md). Lo que cuelga y rebota (orejas, trenza, mochila, cola) son muelles a pasos fijos de 1/120 s.
import { de, por, punto, rumbo, vuelta, suave, mez, muelle, M, G } from './huesos.js';

/** Metros por zancada según lo deprisa que va, y en qué punto de ella pisa cada pata: 0 y 1 delante (+x, -x), 2 y 3 detrás. */
export const metros = (r) => mez(1.05, 3.1, suave(0.5, 8, r));
export const PISA = [0.52, 0.64, 0.02, 0.14];
const PASEO = [0.75, 0.25, 0.5, 0];
export const NC = 28, HEBRAS = 12, CURVAS = 2 + HEBRAS, VUELTAS = 30;      // nudos por curva; los dos cuernos y las hebras de la cola

const vuelve = (x) => x - Math.floor(x), seno = (x) => Math.sin(x * 2 * Math.PI);
const azar = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

export function creaMueve(huesos) {
  const nh = huesos.length, I = Object.fromEntries(huesos.map(([n], i) => [n, i])), sitio = huesos.map((h) => h[2]), padre = huesos.map((h) => h[1]);
  const R = huesos.map(() => ({ t: [0, 0, 0], r: [0, 0, 0], e: [1, 1, 1] })), mundo = huesos.map(() => new M(12)), mat = new Float32Array(nh * 12), hilos = new Float32Array(CURVAS * NC * 8);
  const loc = new M(12), quita = new M(12), H = (n) => R[I[n]];
  const s = {      // lo que tiene memoria
    fase: 0, zAnt: null, velAnt: null, corre: muelle(1.6, 1), rap: muelle(2, 1), ladea: muelle(2.2, 0.6), bota: muelle(3.4, 0.28), empuja: muelle(2.4, 0.4), carga: muelle(3.4, 0.66), trop: muelle(3.6, 0.42), lio: muelle(3, 0.6), cuerno: muelle(5, 0.3), largo: muelle(7, 0.16), aplasta: muelle(3.6, 0.24), aire: muelle(4, 0.8), sube: muelle(2.5, 0.7),
    oreja: [muelle(3.2, 0.2), muelle(3.5, 0.2)], orejaZ: [muelle(2.8, 0.22), muelle(3, 0.22)], trenza: [0, 1, 2].map((i) => [muelle(2.6 - i * 0.4, 0.16), muelle(2.4 - i * 0.4, 0.16)]), ana: muelle(3, 0.3), anaZ: muelle(2.2, 0.35), mochila: muelle(4, 0.2), testa: muelle(2.6, 0.4), bufanda: muelle(3, 0.2),
    mareo: 0, giros: 0, estado: '', antes: '', brazo: muelle(3, 0.5), susto: muelle(4, 0.7), risa: muelle(4, 0.7), enfado: muelle(3, 0.8), boca: muelle(5, 0.7), viento: [0, 0, 0], cola: null, mira: [0, 0], planta: [0, 0, 0, 0], queja: 0, cuando: 0,
  };
  const gesto = { ojos: [0, 0, 1, 0], ojosAna: [0, 0, 1, 0], viento: [0, 0, 0], carga: 0, mareo: 0 };      // hacia dónde miran (x, y), tamaño de la pupila, cuánto son espirales
  let tiempo = 0;

  function paso(ve, dt) {
    tiempo += dt; const t = tiempo, est = ve.estado || 'quieto', vuela = est === 'vuela' || est === 'cae', lia = est === 'liado';
    if (est !== s.estado) { s.antes = s.estado; if (est === 'posa' || (!vuela && (s.antes === 'cae' || s.antes === 'vuela'))) { const f = Math.min(1, s.caida || 0.4); s.aplasta.v -= 7 * f; s.ana.v -= 5 * f; if (s.dioVuelta) { s.mareo = (ve.rapidez || 0) > 9 ? 0 : 1; s.dioVuelta = false; } else if (f > 0.75) s.queja = 1; } if (est === 'tropieza') { s.mareo = 0.75; s.trop.v += 9; s.ana.v += 6; s.largo.v += 8; } if (s.antes === 'liado') s.mareo = 1; if (est === 'vuela') { s.salto = ve.salto || 0; s.largo.v += 9 * (0.3 + s.salto); } s.estado = est; }
    const vel = ve.vel || [0, 0, 0]; if (vuela) s.caida = Math.min(1, Math.max(0.15, -vel[1] / 11)); if ((ve.voltereta || 0) > 4.5) s.dioVuelta = true;
    if (ve.mareo !== undefined) s.mareo = ve.mareo; else s.mareo = lia ? 1 : Math.max(0, s.mareo - dt / 2.2); s.queja = Math.max(0, s.queja - dt / 1.6);
    const dz = s.zAnt === null ? 0 : ve.zancada - s.zAnt; s.zAnt = ve.zancada; const rap = Math.max(0, s.rap.va(ve.rapidez || 0, dt)); if (Math.abs(dz) < 2) s.fase += dz / metros(rap);
    const F = ve.fase ?? s.fase, an = suave(0.15, 1.2, rap), co = suave(3, 6, rap), enSuelo = 1 - s.aire.va(vuela || lia ? 1 : 0, dt), A = 1 - enSuelo, w = an * enSuelo;
    const ac = s.velAnt ? vel.map((x, i) => (x - s.velAnt[i]) / dt) : [0, 0, 0]; s.velAnt = [...vel];
    const cg = Math.min(1.12, Math.max(0, s.carga.va(est === 'carga' ? 1 : 0, dt))), ap = ve.muelle || 0;
    const tr = Math.max(-0.2, Math.min(1.25, s.trop.va(est === 'tropieza' ? 1 : 0, dt))), li = Math.min(1.1, Math.max(0, s.lio.va(lia ? 1 : 0, dt))), fu = suave(11, 20, rap) * enSuelo * (1 - Math.max(0, Math.min(1, tr))), tu = suave(20, 28, rap);      // de bruces, pegado a la madeja, a toda velocidad, con turbo

    // ---- dónde está y hacia dónde mira ----
    const gi = ve.giro || 0, ar = ve.arriba || [0, 1, 0], d0 = ve.adelante || [Math.sin(gi), 0, Math.cos(gi)], k0 = d0[0] * ar[0] + d0[1] * ar[1] + d0[2] * ar[2], dl = d0.map((x, i) => x - ar[i] * k0), l0 = Math.hypot(...dl) || 1, d = dl.map((x) => x / l0), x0 = [ar[1] * d[2] - ar[2] * d[1], ar[2] * d[0] - ar[0] * d[2], ar[0] * d[1] - ar[1] * d[0]];
    const base = Float64Array.of(x0[0], ar[0], d[0], ve.pos[0], x0[1], ar[1], d[1], ve.pos[1], x0[2], ar[2], d[2], ve.pos[2]);
    const acL = vuelta(base, ac.map((x) => Math.max(-60, Math.min(60, x)))), velL = vuelta(base, vel), lad = s.ladea.va(ve.ladea || 0, dt), adelante = s.empuja.va(Math.max(-1, Math.min(1, acL[2] / 14)), dt);

    // ---- cuerpo ----
    const respira = seno(t * 0.33), al = 2 * Math.PI * F, trote = (1 - co) * w, gal = co * w;
    const bote = trote * 0.045 * Math.cos(al * 2) + gal * (0.13 * Math.sin(al + 2.6)) - 0.02 * an, cabeceo = gal * 9.5 * Math.sin(al + 0.9) + trote * 1.6 * Math.sin(al * 2);
    const apl = s.aplasta.va(0, dt), est2 = Math.max(-0.32, Math.min(0.28, apl + gal * 0.055 * Math.sin(al + 2.4) + A * Math.max(-0.05, Math.min(0.13, Math.abs(vel[1]) * 0.012)))), an2 = 1 / Math.sqrt(1 + est2);
    const volt = ve.voltereta || 0, ini = s.inicio ?? 0; if (est === 'carga') s.inicio = 130 * cg; else if (vuela) s.inicio = volt > 0.01 ? ini : Math.max(0, ini - dt * 520); else s.inicio = Math.max(0, ini - dt * 700);
    const gira = est === 'carga' ? 130 * cg : volt > 0.01 ? s.inicio + (360 - s.inicio) * (volt / (2 * Math.PI)) : s.inicio, tum = suave(20, 90, gira) * suave(350, 300, gira);
    const caeCab = A * Math.max(-26, Math.min(24, -vel[1] * 2.4)) * (volt > 0.01 ? 0 : 1);
    // el muelle se apoya en el suelo: el cuerpo sube lo que miden los cuernos
    const LM = mez(1.3, 0.62, suave(0, 1, ap)) + s.cuerno.va(0, dt) * 0.03 + (ap > 0.97 ? 0.012 * Math.sin(t * 60) : 0), eje = [0, 0.95, 0];
    const cuerno0 = [0, 1.77 - eje[1], 0.8], gr = gira * G, yC = cuerno0[1] * Math.cos(gr) - cuerno0[2] * Math.sin(gr), alza = est === 'carga' ? Math.max(0, (LM - (eje[1] + yC)) * suave(0.25, 1, cg)) + 0.35 * Math.sin(Math.PI * Math.min(1, cg)) * (cg < 0.98 ? 1 : 0) : 0;
    const zc = est === 'carga' ? -(cuerno0[1] * Math.sin(gr) + cuerno0[2] * Math.cos(gr)) * suave(0.2, 1, cg) * 0.6 : 0; s.alza = est === 'carga' ? alza : Math.max(0, (s.alza || 0) - dt * 4); s.zc = est === 'carga' ? zc : (s.zc || 0) * Math.exp(-dt * 9);
    { const r = H('raiz'); r.r = [0, 0, 0]; const m = por(de([0, eje[1] + s.alza, s.zc], [gira, 0, 0]), de([0, -eje[1], 0])); por(base, m, mundo[0]); }
    { const h = H('cuerpo'); h.t = [lad * 0.05, bote + respira * 0.004 * (1 - an) + est2 * 0.42 * (enSuelo), 0]; h.r = [cabeceo + caeCab - adelante * 5 + apl * 6, -lad * 4, -lad * 13 + trote * 2.2 * Math.sin(al) + (s.mareo > 0 ? 4 * s.mareo * Math.sin(t * 5) : 0)]; h.e = [an2 * (1 + 0.006 * respira), 1 + est2, an2 * (1 + gal * 0.03 * Math.sin(al + 0.4))]; }
    H('cuerpo').t[1] -= 0.10 * fu + 0.20 * tr + 0.80 * li; H('cuerpo').r[0] += 27 * tr + 3 * fu; H('cuerpo').r[2] += tr * 9 * Math.sin(t * 21) + li * 7 * Math.sin(t * 13); H('cuerpo').e[2] *= 1 + 0.07 * fu + 0.05 * tu + 0.08 * li; H('cuerpo').e[1] *= 1 - 0.04 * fu - 0.10 * li;
    H('culo').r = [-gal * 9 * Math.sin(al + 0.4) + A * 6, trote * 2.5 * Math.sin(al), 0]; H('pecho').r = [gal * 6 * Math.sin(al + 1.4), 0, 0];
    H('culo').r[0] -= 16 * tr; H('pecho').e = [1 + 0.012 * respira, 1 + 0.008 * respira, 1];

    // ---- cuello y cabeza: van en contra del cuerpo para que la mirada aguante ----
    const mira = Math.floor(t / 2.6), miraX = an > 0.3 ? 0 : (azar(mira) - 0.5) * 46 * (azar(mira + 40) > 0.45 ? 1 : 0), miraY = an > 0.3 ? 0 : (azar(mira + 9) - 0.6) * 14; s.mira[0] += (miraX - s.mira[0]) * Math.min(1, dt * 5); s.mira[1] += (miraY - s.mira[1]) * Math.min(1, dt * 5);
    const ma = s.mareo * s.mareo, cuello = H('cuello'), cabeza = H('cabeza');
    cuello.r = [-cabeceo * 0.7 - caeCab * 0.55 + gal * 7 * Math.sin(al + 2.2) + 5 * co - cg * 26 - apl * 38, lad * 12 + s.mira[0] * 0.4 + ma * 14 * Math.sin(t * 4.2), ma * 12 * Math.cos(t * 4.2)];
    cabeza.r = [-cabeceo * 0.35 - gal * 5 * Math.sin(al + 2.6) + s.mira[1] - cg * 14 + A * 5 + ma * 10 * Math.cos(t * 4.2) - 4 * co, lad * 16 + s.mira[0] * 0.6 + ma * 12 * Math.sin(t * 4.2 + 0.6), lad * 7 + s.mira[0] * 0.12 + ma * 16 * Math.sin(t * 4.2 - 0.8)];
    cuello.r[0] += 14 * fu + 6 * tu + 20 * tr - 24 * li; cabeza.r[0] -= 9 * fu + 4 * tu + 34 * tr - 10 * li; cuello.r[1] += li * 26 * Math.sin(t * 11); cabeza.r[2] += li * 18 * Math.sin(t * 11 + 1) + tr * 14 * Math.sin(t * 24);
    // orejas: péndulos
    for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, z = s.oreja[i].va(Math.max(-55, Math.min(62, -acL[1] * 0.55 + velL[1] * -5 * A - tum * 20 + 6 * co)), dt), y = s.orejaZ[i].va(Math.max(-10, Math.min(48, rap * 4.4 + acL[2] * 0.5)), dt), tic = an < 0.2 && azar(Math.floor(t * 1.3) + i * 7) > 0.86 ? 14 * seno(t * 7) : 0; H(`oreja${i}`).r = [0, g * (y + tic + 14 * fu + 20 * tr), g * (z + bote * 60 + li * 30 * Math.sin(t * 17 + i * 2))]; }

    // ---- patas ----
    for (let i = 0; i < 4; i++) {
      const del = i < 2, g = i % 2 ? -1 : 1, p = vuelve(F - mez(PASEO[i], PISA[i], co)), apoya = mez(0.62, 0.36, co), amp = mez(17, 36, co) * (0.55 + 0.45 * suave(0, 5, rap));
      s.planta[i] = suave(0, 0.07, p) * suave(apoya + 0.05, apoya - 0.02, p) * w; let ang, sube; if (p < apoya) { ang = mez(-1, 1, p / apoya); sube = 0; } else { const u = (p - apoya) / (1 - apoya); ang = Math.cos(u * Math.PI); sube = Math.sin(u * Math.PI); }
      const lento = seno(t * 0.33 + i * 0.25), aireA = del ? -34 - 9 * Math.sin(t * 9 + i) : 32 + 9 * Math.sin(t * 9 + i * 2), patalea = 26 * Math.sin(t * 15 + i * 1.7) * cg, pa = H(`pata${i}`), ca = H(`cana${i}`);
      pa.r = [ang * amp * w + aireA * A * (1 - tum * 0.4) + cg * (del ? -20 : 20) + patalea, 0, g * (4 * A + cg * 12 + tum * 8) + lad * 9 * w]; const enc = sube * w * mez(0.09, 0.2, co);
      pa.t = [0, enc * 0.9 - Math.min(0, est2) * 0.12 - bote * 0.55 * enSuelo - (est2 * 0.42) * enSuelo * 0.85, 0]; pa.e = [1, 1 + Math.min(0, est2) * 0.35 * enSuelo - enc * 0.6 + A * 0.05, 1];
      // de bruces las de delante patinan estiradas y las de atrás corren en el aire; en la madeja, las cuatro en aspa y pataleando
      if (tr > 0.01) { const q = Math.min(1, tr); pa.r[0] = mez(pa.r[0], del ? -58 + 16 * Math.sin(t * 34 + i * 3) : 30 + 34 * Math.sin(t * 30 + i * 3), q); pa.r[2] += g * (del ? 20 : 9) * q; }
      if (li > 0.01) { const q = Math.min(1, li); pa.r[0] = mez(pa.r[0], (del ? -38 : 38) + 22 * Math.sin(t * 19 + i * 1.9), q); pa.r[2] = mez(pa.r[2], g * (58 + 12 * Math.sin(t * 16 + i)), q); }
      pa.r[0] += ang * (11 * fu + 5 * tu) * w;
      ca.r = [sube * w * (del ? 46 : 34) + A * (del ? 26 : 22) + cg * 18 + 0.4 * lento, 0, 0]; ca.t = [0, 0, 0];
    }
    // ---- boca, cejas y párpados de Brinco ----
    const pest = (n) => { const q = t * 0.37 + n * 0.31, i = Math.floor(q), f = (q - i) / 0.37 - azar(i + n * 13) * 1.6; return Math.max(0, 1 - Math.abs(f - 0.08) / 0.075); };
    const susto = s.susto.va(lia || est === 'tropieza' ? 1 : est === 'carga' ? 0.35 + 0.65 * ap : est === 'cae' && vel[1] < -5 ? 1 : 0, dt), risa = s.risa.va(est === 'vuela' && susto < 0.1 ? 1 : an * (0.45 + 0.35 * co), dt), enfado = s.enfado.va(s.queja > 0.05 && !vuela ? 1 : 0, dt);
    const ab = s.boca.va(est === 'carga' ? 0.12 : Math.min(1, 0.1 + 0.9 * Math.max(risa, susto)) * (1 - 0.45 * enfado), dt); H('boca').e = [mez(0.8, 1.04, ab) * (1 - 0.18 * susto), Math.max(0.1, ab * (1 + 0.1 * Math.sin(al * 2) * w)), 1];
    const pl = Math.max(pest(0), est === 'carga' ? 0.25 * ap : 0), lado = (n) => (n ? -1 : 1);
    for (let i = 0; i < 2; i++) { H(`parpado${i}`).r = [mez(-84, 6, Math.min(1, pl + ma * 0.38 + (i ? 0.1 : 0) * ma)) + 18 * Math.max(0, -susto), 0, lado(i) * -8]; H(`ceja${i}`).t = [0, 0.022 * susto + 0.012 * risa - 0.012 * cg, 0.004]; H(`ceja${i}`).r = [0, 0, lado(i) * (-14 * susto + 20 * enfado + 16 * cg * ap - 3)]; }
    gesto.ojos = [s.mira[0] / 60 + lad * 0.32 + (est === 'carga' ? 0 : 0), s.mira[1] / 40 + (est === 'carga' ? -0.25 : A * -0.12), 1 - 0.32 * susto, ma > 0.03 ? Math.min(1, s.mareo * 4) : 0];

    // ---- Ana ----
    const an3 = s.ana.va(Math.max(-1, Math.min(1, -acL[1] / 30)), dt), anZ = s.anaZ.va(Math.max(-1, Math.min(1, adelante * 0.8 + co * 0.5 - A * 0.2)), dt), sen = trote * 0.018 * Math.sin(al * 2 - 0.8) + gal * 0.05 * Math.sin(al + 1.4), despega = Math.max(0, sen + 0.03 * A + an3 * 0.05) + tum * 0.05;
    H('silla').e = [1 / an2, 1 / (1 + est2), 1 / an2]; H('cadera').t = [0, despega, 0]; H('cadera').r = [-cabeceo * 0.55, 0, lad * 5];
    const brinda = s.brazo.va(est === 'vuela' && s.salto > 0.3 && gira < 60 | (est === 'vuela' && s.salto > 0.3 && gira > 300) ? 1 : 0, dt), idle = 1 - an;
    H('torso').r = [anZ * 17 - cabeceo * 0.4 - caeCab * 0.6 + trote * 2.5 * Math.sin(al * 2 - 1) + gal * 5 * Math.sin(al + 2.2) - tum * 10 + idle * respira * 0.8 + enfado * -6, lad * 8, lad * 10 + idle * 1.5 * seno(t * 0.17)]; H('torso').e = [1, 1 + 0.006 * respira, 1];
    const tz = s.testa.va(anZ * -8 + an3 * -12, dt), ref = Math.floor(t / 3.4), oj = idle > 0.6 ? (azar(ref + 70) - 0.5) * 60 : 0; s.oja = (s.oja || 0) + (oj - (s.oja || 0)) * Math.min(1, dt * 4);
    H('torso').r[0] += 20 * fu + 8 * tu + 30 * tr - 26 * li; H('torso').r[2] += li * 14 * Math.sin(t * 9) + tr * 10 * Math.sin(t * 19); H('cadera').t[1] += 0.10 * Math.max(0, tr) + 0.05 * li;
    H('testa').r = [tz - 4 * co + cabeceo * -0.3 + tum * 12 + enfado * 8 + ma * 7 * Math.cos(t * 4.6), lad * 20 + s.oja * 0.7 + enfado * 9 * Math.sin(t * 13), lad * -6 + ma * 11 * Math.sin(t * 4.6) + s.oja * 0.1];
    H('testa').r[0] -= 15 * fu + 6 * tu + 12 * tr - 14 * li; H('testa').r[2] += li * 16 * Math.sin(t * 11 + 2);
    for (let i = 0; i < 2; i++) {
      const g = lado(i), arriba = Math.max(i === 0 ? brinda : brinda * suave(0.75, 1, s.salto || 0), Math.min(1, li), 0.8 * Math.min(1, Math.max(0, tr)) * (i === 0 ? 1 : 0)), sac = 13 * Math.sin(t * 11 + i) * arriba, tira = trote * 3 * Math.sin(al * 2) + gal * 7 * Math.sin(al + 2);
      H(`brazo${i}`).r = [mez(tira - anZ * 14 + enfado * (i ? 0 : -20), -140 + sac, arriba), g * mez(0, 10, arriba), g * mez(tum * 10, 26, arriba)]; H(`mano${i}`).r = [mez(-tira * 1.3 + anZ * 10, 46 + sac, arriba) + (i ? 0 : enfado * (-30 + 26 * Math.sin(t * 14))), 0, 0];
      H(`pierna${i}`).r = [gal * 5 * Math.sin(al + 1) - 10 * A, 0, g * (A * 12 + despega * 160 + tum * 10)]; H(`pie${i}`).r = [gal * -12 * Math.sin(al + 1.6) + A * 24 * Math.sin(t * 8 + i * 3) + 9 * an3 + idle * 7 * seno(t * 0.4 + i * 0.5), 0, g * (A * 8 + trote * 3 * Math.sin(al * 2))];
      H(`palpebra${i}`).r = [mez(-58, 6, Math.min(1, pest(1) + 0.3 * risa * (est === 'vuela' ? 1.6 : 0.3) + 0.36 * enfado + ma * 0.3)) - 18 * susto, 0, g * -7]; H(`arco${i}`).t = [0, 0.011 * susto + 0.006 * risa - 0.007 * enfado, 0]; H(`arco${i}`).r = [0, 0, g * (24 * enfado - 13 * susto - 3)];
    }
    const grita = Math.max(susto, brinda, est === 'vuela' ? 0.7 : 0), hab = enfado * (0.3 + 0.5 * Math.abs(Math.sin(t * 17) * Math.sin(t * 7.3))); H('labios').e = [mez(1.02, 0.72, susto) * (1 - 0.3 * enfado) * (1 + 0.1 * brinda), Math.max(0.12, mez(0.62 + 0.4 * risa, 1.3, grita) * (1 - enfado) + hab), 1];
    gesto.ojosAna = [s.oja / 55 + lad * 0.35, (est === 'carga' ? 0.3 : 0) - A * 0.1, 1 - 0.25 * susto, ma > 0.03 ? Math.min(1, s.mareo * 4) * 0.0 : 0];
    H('mochila').t = [0, s.mochila.va(Math.max(-0.05, Math.min(0.09, -acL[1] * 0.0016)), dt) + sen * 0.4, 0]; H('mochila').r = [sen * 90 + tum * 8, 0, lad * -5];
    for (let i = 0; i < 3; i++) { const [a, b] = s.trenza[i]; H(`trenza${i}`).r = [a.va(Math.max(-40, Math.min(130, rap * 7.5 + acL[2] * 0.7 - velL[1] * 9 * A + tum * 30)) * [0.5, 0.32, 0.3][i], dt), 0, b.va(-lad * 18 + acL[0] * 0.6 + (rap > 2 ? 7 * Math.sin(t * 9 - i) : 0), dt)]; }
    H('cola').r = [gal * -16 * Math.sin(al) - 14 * co - A * 14, an < 0.3 ? 22 * seno(t * 0.9) : 14 * Math.sin(al), 0];
    s.viento = s.viento.map((x, i) => x + (Math.max(-1.4, Math.min(1.4, -vel[i] * 0.075 - ac[i] * 0.012)) - x) * Math.min(1, dt * 9)); gesto.viento = s.viento; gesto.carga = cg; gesto.mareo = s.mareo;

    // ---- encadena ----
    for (let i = 0; i < nh; i++) {
      const p = padre[i], a = sitio[i]; if (p >= 0) { const q = sitio[p], h = R[i]; por(mundo[p], de([a[0] - q[0] + h.t[0], a[1] - q[1] + h.t[1], a[2] - q[2] + h.t[2]], h.r, h.e, loc), mundo[i]); }
      const m = mundo[i]; quita.set(m); for (let j = 0; j < 12; j += 4) quita[j + 3] = m[j + 3] - (m[j] * a[0] + m[j + 1] * a[1] + m[j + 2] * a[2]); mat.set(quita, i * 12);
    }
    // la pata que apoya llega al suelo aunque el cuerpo bote, y ninguna lo atraviesa
    if (w > 0.01) for (let i = 0; i < 4; i++) {
      const p = I[`pata${i}`], c = I[`cana${i}`], alto = punto(mundo[c], [0, -sitio[c][1], 0]).reduce((z, x, j) => z + (x - ve.pos[j]) * ar[j], 0), q = alto < 0 ? -alto * w : -alto * s.planta[i];
      for (const [h, k] of [[p, 0.45], [c, 1]]) for (let j = 0; j < 3; j++) { mundo[h][j * 4 + 3] += ar[j] * q * k; mat[h * 12 + j * 4 + 3] += ar[j] * q * k; }
    }
    // sobre los muelles: la base de los cuernos queda justo a LM del suelo, tenga la cabeza como la tenga
    if (est === 'carga') { const c0 = sitio[I.cabeza], b = punto(mundo[I.cabeza], [-c0[0], 1.75 - c0[1], 0.75 - c0[2]]), alto = b.reduce((z, x, j) => z + (x - ve.pos[j]) * ar[j], 0), k = suave(0.55, 0.98, cg); s.apoyo = (LM - alto) * k; } else s.apoyo = Math.abs(s.apoyo || 0) < 1e-3 ? 0 : s.apoyo * Math.exp(-dt * 14);
    if (s.apoyo) for (let i = 0; i < nh; i++) for (let j = 0; j < 3; j++) { mundo[i][j * 4 + 3] += ar[j] * s.apoyo; mat[i * 12 + j * 4 + 3] += ar[j] * s.apoyo; }
    cuernos(cg, LM, est, A, t, ma, ar, dt, ve.pos); cola(ve, dt, t, ar); return api;
  }

  // Cuernos: enroscados, o rectos y apoyados en el suelo. Cada nudo: sitio, radio, y hacia dónde queda su costado.
  function cuernos(cg, LM, est, A, t, ma, ar, dt, suelo) {
    const m = mundo[I.cabeza], c0 = sitio[I.cabeza]; const est1 = s.largo.va(0, dt), k = suave(0.25, 0.95, cg), tiembla = Math.max(-0.35, Math.min(0.5, est1));
    for (let c = 0; c < 2; c++) {
      const g = c ? -1 : 1, b = [0.1 * g - c0[0], 1.74 - c0[1], 0.74 - c0[2]]; let p = [...b], an = 62, ab = 10, vu = 0; const ds = 1.34 * (1 + tiembla * 0.35) / (NC - 1), r0 = punto(m, b), x0 = x0c(m, g), alto = r0.reduce((z, x, j) => z + (x - suelo[j]) * ar[j], 0), pie = r0.map((x, i) => x - ar[i] * alto + x0[i] * 0.26);
      const radio = (u) => mez(0.09, 0.02, u ** 1.1), paso1 = (u) => 1 / (radio(u) + 0.045); let suma = 0; for (let i = 0; i < NC - 1; i++) suma += paso1((i + 0.5) / (NC - 1));
      for (let i = 0; i < NC; i++) {
        const u = i / (NC - 1), q = punto(m, p), rec = r0.map((x, j) => x + (pie[j] - x) * u), o = ((c * NC + i) * 8), lad = rumbo(m, [g * Math.cos(ab * G), Math.sin(ab * G) * -1, 0]), ll = Math.hypot(...lad) || 1;
        const grueso = mez((ds * suma) / paso1(u) / VUELTAS / 2 * 1.02, 0.0105, k);      // el alambre, tan gordo que cada vuelta toca a la siguiente; de muelle, fino
        for (let j = 0; j < 3; j++) { hilos[o + j] = mez(q[j], rec[j], k); hilos[o + 4 + j] = (lad[j] / ll) * grueso; }
        hilos[o + 3] = mez(radio(u), 0.085, k); hilos[o + 7] = mez(vu / suma, u, k); vu += paso1((i + 0.5) / (NC - 1));
        const e = Math.cos(an * G), f = Math.sin(an * G); p = [p[0] + ds * g * (0.16 + 0.34 * u), p[1] + ds * f * 0.95, p[2] + ds * e * 0.95]; an += (6.2 + 15 * u * u) * (1 - tiembla * 0.8) * (24 / (NC - 1)) + ma * 2 * Math.sin(t * 9 + i * 0.4);
      }
    }
  }
  const x0c = (m, g) => { const v = rumbo(m, [g, 0, 0]); return v; };

  // Cola: hebras que cuelgan de la borla. Verlet con pocos nudos y largo fijo; luego se afinan a NC.
  const NN = 9;
  function cola(ve, dt, t, ar) {
    const m = mundo[I.cola], c = sitio[I.cola], n = Math.max(3, Math.min(HEBRAS, 3 + Math.round((ve.total || 0) / 3.2)));
    const raiz = punto(m, [0, 1.3 - c[1], -1.2 - c[2]]), atras = rumbo(m, [0, 0.1, -1]);
    if (!s.cola || Math.hypot(...raiz.map((x, i) => x - s.cola[0][0].p[i])) > 3) s.cola = Array.from({ length: HEBRAS }, (_, h) => Array.from({ length: NN }, (_, i) => { const p = raiz.map((x, j) => x + atras[j] * i * 0.05 - ar[j] * i * 0.05); return { p, a: [...p] }; }));
    for (let h = 0; h < HEBRAS; h++) {
      const l = s.cola[h], a0 = azar(h) * 6.28, r = 0.048 * Math.sqrt(azar(h + 20)), L = (0.82 + 0.2 * azar(h + 5) + 0.012 * n) / (NN - 1), of = rumbo(m, [Math.cos(a0) * r, Math.sin(a0) * r, 0]), ab = rumbo(m, [Math.cos(a0) * 0.35, Math.sin(a0) * 0.3 + 0.1, -1]);
      l[0].p = raiz.map((x, j) => x + of[j]); const l1 = Math.hypot(...ab); l[1].p = l[0].p.map((x, j) => x + (ab[j] / l1) * L);
      for (let i = 2; i < NN; i++) { const q = l[i], on = 5 * Math.sin(t * (6 + h * 0.31) + i * 0.9 + h * 1.7) * Math.min(1, (ve.rapidez || 0) / 5 + 0.08); for (let j = 0; j < 3; j++) { const v = (q.p[j] - q.a[j]) * Math.exp(-dt * 2.6); q.a[j] = q.p[j]; q.p[j] += v + (-ar[j] * 8.5 + ab[j] * 2.2 + (j === 1 ? on * 0.5 : on) + s.viento[j] * 7) * dt * dt; } }
      for (let v = 0; v < 6; v++) for (let i = 2; i < NN; i++) { const a = l[i - 1], b = l[i], q = b.p.map((x, j) => x - a.p[j]), d = Math.hypot(...q) || 1e-6, k = (d - L) / d; for (let j = 0; j < 3; j++) { if (i > 2) { a.p[j] += q[j] * k * 0.5; b.p[j] -= q[j] * k * 0.5; } else b.p[j] -= q[j] * k; } }
      for (let i = 2; i < NN; i++) { const y = l[i].p.reduce((z, x, j) => z + (x - ve.pos[j]) * ar[j], 0); if (y < 0.03 && ve.suelo !== false) for (let j = 0; j < 3; j++) l[i].p[j] += ar[j] * (0.03 - y); }
      for (let i = 0; i < NC; i++) {
        const u = (i / (NC - 1)) * (NN - 1), a = Math.min(NN - 2, Math.floor(u)), f = u - a, P = [Math.max(0, a - 1), a, a + 1, Math.min(NN - 1, a + 2)].map((x) => l[x].p), o = ((2 + h) * NC + i) * 8;
        for (let j = 0; j < 3; j++) { const [p0, p1, p2, p3] = P.map((x) => x[j]); hilos[o + j] = 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); hilos[o + 4 + j] = of[j] / (r || 1); }
        hilos[o + 3] = h < n ? 0.025 : 0; hilos[o + 7] = i / (NC - 1);
      }
    }
  }
  const api = { I, nh, mat, hilos, gesto, mundo, paso, get tiempo() { return tiempo; }, get mareo() { return s.mareo; } };
  return api;
}
