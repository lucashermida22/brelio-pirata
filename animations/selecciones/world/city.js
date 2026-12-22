// La ciudad alrededor del estadio: barrios, avenidas, tráfico, puerto, montañas, explanada y feria.
// Guiños a las otras animaciones: feria con coches de choque, carrera de Fast & Furious, ring del último asalto, crucero de la boda y el titán.
import { trazar, sectores, nivel } from './city/plano.js';
import { PROTOS, matEdificios, torres } from './city/edificios.js';
import { calles, terreno, explanada, mar, montes, titan } from './city/suelo.js';
import { aparcamiento, trafico, carrera } from './city/coches.js';
import { materiales, feria, hitos, NORIA, BARCO, RING } from './city/feria.js';
import { gente, arboles } from './city/gente.js';
import { aficion } from './city/aficion.js';
import { patrulla } from './city/patrulla.js';
import { farolas } from './city/farolas.js';

const h21 = (x, y) => { const f = v => v - Math.floor(v); let a = f(x * .1031), b = f(y * .1031), c = f(x * .1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return f((a + b) * c); };
// altura de la casa 1 de una manzana (la misma cuenta que el shader)
const alturaDe = b => 4.2 + 3.15 * Math.min(18, Math.max(2, Math.floor(b.pisos + (h21(7.31 + 1, b.seed * 913.7) - .45) * b.v + .5)));

// el estadio aviva así los colores de cada selección (stadium.js)
const viva = c => { const hi = Math.max(...c, 1e-3), lo = Math.min(...c), k = Math.min(1 / hi, 6); return hi < .03 ? [.25, .27, .32] : c.map(v => Math.max(.004, (v - lo * .25) * k)); };

export async function buildCity(E, { q = 1, carreraOpts, teams, S: estado } = {}) {
  const root = E.group(), lejana = E.group(), plaza = E.group(), P = trazar(), mE = matEdificios(E), M = materiales(E), mats = [mE, M.fijo, M.lejos, M.noria, M.sillas, M.choque];
  // manzanas: cerca con balcones y trastos en la azotea, lejos solo volúmenes
  const EST = { ensanche: 1, viejo: 0, moderno: 2, suelto: 1 }, VAR = { ensanche: 2, viejo: 1, moderno: 2, suelto: 1 }; let nt = 0;
  for (const tipo in PROTOS) {
    const L = P[tipo]; for (const b of L) b.estilo = EST[tipo]; const CERCA = q < 1 ? 380 : 560;
    const dc = b => Math.min(b.r + 40, Math.hypot(b.x + 330, b.z - 430) + 130);   // el vuelo entra por el suroeste
    for (const [fino, sel, k] of [[1, L.filter(b => dc(b) < CERCA), 4], [0, L.filter(b => dc(b) >= CERCA), 5]]) for (let v = 0; v < (fino ? VAR[tipo] : 1); v++) {
      const l = fino ? sel.filter((_, i) => i % VAR[tipo] === v) : sel; if (!l.length) continue; const m = PROTOS[tipo](v + 1, fino), geo = E.geo(m.datos());
      for (const C of sectores(l, k)) { lejana.add(E.obj({ geo, mat: mE, instances: C.inst, inst: C.data, count: C.n, static: true, bounds: C.esfera(95, 10) })); nt += m.tris * C.n; }
    }
  }
  lejana.add(E.obj({ geo: E.geo(torres().datos()), mat: mE, static: true }));
  const barco = BARCO, suelos = [calles(E, P), terreno(E), mar(E, barco), montes(E)], tit = titan(E); lejana.add(...suelos, tit);
  const hit = E.obj({ geo: E.geo(hitos(E, M, P, alturaDe).datos()), mat: M.lejos, static: true, cull: false }); lejana.add(hit);
  const exp = explanada(E), ap = aparcamiento(E), tr = trafico(E, P), ca = carrera(E, carreraOpts), ge = gente(E), ar = arboles(E), fe = feria(E, M), pa = patrulla(E), fa = farolas(E, P), af = await aficion(E, { teams, people: estado?.people });
  plaza.add(exp, ap.g, ge.g, af.g, fe, pa.g); lejana.add(tr.g, ca.g, ar.g, fa.g); root.add(lejana, plaza);
  mats.push(exp.mat, ...ap.mats, ...tr.mats, ...ca.mats, ...ge.mats, ...ar.mats, ...pa.mats, ...fa.mats, ...af.mats); for (const o of [suelos[0], suelos[1], suelos[3]]) mats.push(o.mat); suelos[2].children.forEach(o => mats.push(o.mat));
  let led = null, apagon = -1, desdeArriba = null;
  return {
    root, lejana, plaza, noria: NORIA, barco: BARCO, ring: RING, titan: tit, carrera: ca, datos: { edificios: nt, coches: ap.g.n + tr.g.n, farolas: fa.n, gente: ge.g.n, manzanas: P.ensanche.length + P.viejo.length + P.moderno.length + P.suelto.length }, nivel,
    // posiciones de las sirenas por si la dirección quiere poner luces de verdad
    sirenas: pa.sirenas,
    update(t, dt, S) {
      ca.update(t); const alto = E.cam.pos[1] > 34; if (alto !== desdeArriba) { desdeArriba = alto; ap.detalle(alto); ge.detalle(alto); af.g.visible = !alto; } if (!alto) af.update(t);
      if (S && S.led && S.led.length && S.led !== led) if (S.led !== led) { led = S.led; const pal = [0, 1, 2, 3].flatMap(i => [...viva(led[i % led.length]), 1]); for (const m of mats) if (m.u.uPal) { m.u.uPal = pal; m.u.uTinte = pal.slice(0, 3); m.u.uTinte2 = pal.slice(8, 11); } }
      const on = S && S.apagon ? 1 : 0; if (on !== apagon) { apagon = on; for (const m of mats) if (m.u.uBrillo !== undefined) m.u.uBrillo = on ? .12 : 1; }
    },
  };
}
