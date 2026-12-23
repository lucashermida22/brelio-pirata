// La ciudad alrededor del estadio: barrios, avenidas, tráfico, puerto, montañas, explanada y feria.
// Guiños a las otras animaciones: feria con coches de choque, carrera de Fast & Furious, ring del último asalto, crucero de la boda y el titán.
import { una } from './city/malla.js';
import { trazar, sectores, nivel, delVuelo, enVuelo } from './city/plano.js';
import { PROTOS, LEJOS, matEdificios, torres } from './city/edificios.js';
import { calles, terreno, explanada, mar, montes, muelle, titan } from './city/suelo.js';
import { matLuces } from './city/luces.js';
import { matCoche, trafico, carrera, CARRERA } from './city/coches.js';
import { materiales, feria, hitos, NORIA, BARCO, RING } from './city/feria.js';
import { gente, arboles } from './city/gente.js';
import { aficion } from './city/aficion.js';
import { patrulla, taxis } from './city/patrulla.js';
import { farolas } from './city/farolas.js';

const h21 = (x, y) => { const f = v => v - Math.floor(v); let a = f(x * .1031), b = f(y * .1031), c = f(x * .1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return f((a + b) * c); };
// altura de la casa 1 de una manzana (la misma cuenta que el shader)
const alturaDe = b => 4.2 + 3.15 * Math.min(18, Math.max(2, Math.floor(b.pisos + (h21(7.31 + 1, b.seed * 913.7) - .45) * b.v + .5)));

// el estadio aviva así los colores de cada selección (stadium.js)
const viva = c => { const hi = Math.max(...c, 1e-3), lo = Math.min(...c), k = Math.min(1 / hi, 6); return hi < .03 ? [.25, .27, .32] : c.map(v => Math.max(.004, (v - lo * .25) * k)); };

export async function buildCity(E, { q = 1, carreraOpts, teams, S: estado } = {}) {
  const c = { ...CARRERA, ...carreraOpts }, root = E.group(), lejana = E.group(), plaza = E.group(), P = trazar(), mE = matEdificios(E), mF = (await E.respira(), materiales(E)), mC = matCoche(E, c), mL = matLuces(E, c), mats = [mE, mF, mC, mL];
  // manzanas en tres detalles según lo cerca que pasa el helicóptero: balcones y trastos en la azotea, solo volúmenes, y cajas peladas a partir de 900 m
  const EST = { ensanche: 1, viejo: 0, moderno: 2, suelto: 1 }, VAR = { ensanche: 2 }, SECT = { ensanche: [1, 4], moderno: [1, 2], suelto: [1, 2], viejo: [1, 1] }, CERCA = q < 1 ? 210 : 300; let nt = 0;
  const manzanas = async (m, l, k) => { if (!l.length) return; await E.respira(); const geo = E.geo(m.datos()); for (const C of sectores(l, k)) { lejana.add(E.obj({ geo, mat: mE, instances: C.inst, inst: C.data, count: C.n, static: true, bounds: C.esfera(95, 10) })); nt += m.tris * C.n; } };
  for (const tipo in PROTOS) {
    const L = P[tipo], fino = [], medio = [], lejos = [], v = VAR[tipo] || 1; for (const b of L) { b.estilo = EST[tipo]; (enVuelo(b.x, b.z, CERCA) ? fino : !LEJOS[tipo] || delVuelo(b.x, b.z) < 900 ? medio : lejos).push(b); }
    for (let i = 0; i < v; i++) await manzanas(PROTOS[tipo](i + 1, 1), fino.filter((_, j) => j % v === i), 1);
    await manzanas(PROTOS[tipo](1, 0), medio, SECT[tipo][0]); if (lejos.length) await manzanas(LEJOS[tipo](), lejos, SECT[tipo][1]);
  }
  lejana.add(E.obj({ geo: E.geo(torres().datos()), mat: mE, static: true, ...una() }));
  const aire = async (f) => { await E.respira(); return f(); };      // cada barrio en su hueco, si se monta con la portada delante
  const suelos = []; for (const f of [() => calles(E, P), () => terreno(E), () => mar(E, BARCO), () => montes(E)]) suelos.push(await aire(f)); const tit = await aire(() => titan(E)), hm = await aire(() => hitos(E, P, alturaDe)); muelle(hm); await E.respira();
  lejana.add(...suelos, tit, E.obj({ geo: E.geo(hm.datos()), mat: mF, static: true, cull: false, ...una(0, 0, 0, 5) }));
  const [exp, tr, ca, ge, ar, fe, pa, fa] = [await aire(() => explanada(E)), await aire(() => trafico(E, P, mC, mL, taxis)), await aire(() => carrera(E, mC, mL)), await aire(() => gente(E)), await aire(() => arboles(E)), await aire(() => feria(E, mF)), await aire(() => patrulla(E, mC, mL)), await aire(() => farolas(E, P, mL, mF))], af = await aficion(E, { teams, people: estado?.people });
  plaza.add(exp, ge.g, af.g, fe.g, pa.g); lejana.add(tr.g, ca.g, ar.g, fa.g); root.add(lejana, plaza);
  mats.push(exp.mat, ...ge.mats, ...ar.mats, ...af.mats, ...suelos.slice(0, 2).map(o => o.mat), suelos[3].mat); suelos[2].children.forEach(o => mats.push(o.mat));
  let led = null, apagon = -1, desdeArriba = null; const aPie = [af.g, ge.calle, fe.calle, fa.calle];
  return {
    root, lejana, plaza, noria: NORIA, barco: BARCO, ring: RING, titan: tit, datos: { edificios: nt, coches: tr.g.n, farolas: fa.n, gente: ge.g.n, manzanas: P.ensanche.length + P.viejo.length + P.moderno.length + P.suelto.length }, nivel,
    // posiciones de las sirenas por si la dirección quiere poner luces de verdad
    sirenas: pa.sirenas,
    update(t, dt, S) {
      // desde el aire no se dibujan ni la afición, ni los puestos, ni los postes: quedan sus siluetas
      const alto = S && S.cut ? S.cut === 'cielo' || S.cut === 'persecucion' : E.cam.pos[1] > 34; if (alto !== desdeArriba) { desdeArriba = alto; for (const o of aPie) o.visible = !alto; ge.aire.visible = alto; } if (!alto) af.update(t);
      if (S && S.led && S.led.length && S.led !== led) { led = S.led; const pal = [0, 1, 2, 3].flatMap(i => [...viva(led[i % led.length]), 1]); for (const m of mats) if (m.u.uPal) { m.u.uPal = pal; m.u.uTinte = pal.slice(0, 3); m.u.uTinte2 = pal.slice(8, 11); } }
      const on = S && S.apagon ? 1 : 0; if (on !== apagon) { apagon = on; for (const m of mats) if (m.u.uBrillo !== undefined) m.u.uBrillo = on ? .12 : 1; }
    },
  };
}
