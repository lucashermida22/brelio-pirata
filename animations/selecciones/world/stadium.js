// «Lerelio Arena»: estadio completo (fachada, gradas, techo, focos, pantallas, vallas y túnel).
// stadiumParts() da solo la geometría (sirve para exportarla); buildStadium() la monta en el motor.
import * as G from './stadium-geo.js';
import * as M from './stadium-mats.js';
import * as Art from './stadium-art.js';
import { at, uOfS, seatPlan, SECTIONS } from './seats.js';

const { every, frames, frame } = G;
// videomarcadores: 0 y 1 en las esquinas del fondo (-Z), 2 y 3 en las del lado de la cámara (+Z)
const CORNER = [0.5 - 0.118, 0.5 + 0.118, 0.118, 1 - 0.118], SCR_D = 15, SCR_Y = 32.2;
const BANKS = every(52, 0.5);
// 34 puertas; la principal queda en u=0
const gateUs = () => { const n = Math.floor(at(0.9999999, 70).s / 24), r = []; for (let i = 0; i < n; i++) r.push(uOfS(i * 24, 70)); return r; };

/** Todas las piezas (promesa): [{ name, group:'ext'|'int'|'tunnel', mat, data:{position,normal,uv,uv2,color,index}, instances?, inst?, order? }]. */
export async function stadiumParts({ q = 1, respira = () => {} } = {}) {
  const L = [], put = async (group, name, mesh, mat, o = {}) => { await respira(); L.push({ name, group, mat, data: mesh.data(), ...o }); await respira(); };
  // ── interior ──
  const t = G.terraces(); await put('int', 'gradas', t.m, 'structI'); await put('int', 'butacas', t.seats, 'seat');
  const ring = G.innerRings(); await put('int', 'anillos', ring.m, 'structI'); await put('int', 'cintas', ring.led, 'led'); await put('int', 'palcos', ring.glass, 'rooms'); await put('int', 'petos', ring.clear, 'glass', { order: 5 });
  for (const tier of [0, 2]) { const h = G.HOLES.filter(x => x.kind === 'vom' && x.tier === tier); await put('int', 'bocas' + tier, G.vomitory(tier, h[0].r0, h[0].r1), 'structI', { instances: frames(h.map(x => x.u)) }); }
  const gap = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 1 - d); };
  for (const tier of [0, 1, 2]) {
    const us = every(SECTIONS, 0.5).filter(u => !G.HOLES.some(h => h.tier === tier && gap(h.u, u) < (h.kind === 'vom' ? 1e-6 : 0.013)));
    await put('int', 'pasamanos' + tier, G.aisleRail(tier), 'structI', { instances: frames(us) });
  }
  const pb = G.pitchBoards(); await put('int', 'vallas-chapa', pb.m, 'structT'); await put('int', 'vallas', pb.led, 'led');
  await put('int', 'techo-anillos', G.roofRings(), 'structI'); await put('int', 'lona', G.membrane(), 'roof');
  await put('int', 'cerchas', G.truss(), 'structI', { instances: frames(every(44, 0.25)) });
  const bk = G.lampBank(), bankM = frames(BANKS, 17.2, 39.5, 0, 1.42); await put('int', 'focos-chapa', bk.m, 'structI', { instances: bankM }); await put('int', 'focos', bk.lens, 'lens', { instances: bankM });
  // un destello por batería: matriz sin giro y la dirección del foco en inst
  const fm0 = new Float32Array(BANKS.length * 16), fn = new Float32Array(BANKS.length * 4); BANKS.forEach((u, i) => { const p = at(u, 16.4); fm0.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p.x, 39.3, p.z, 1], i * 16); fn.set([-p.nx * 0.8, -0.6, -p.nz * 0.8, 0], i * 4); });
  await put('int', 'destellos', new G.Mesh().quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], { uv: [0, 0, 1, 1] }), 'flare', { instances: fm0, inst: fn, order: 20, cull: false });
  await put('int', 'altavoces', G.speakers(), 'structI', { instances: frames(every(20, 0.5), 23, 38.6, Math.PI) });
  await put('int', 'pantallas-marco', G.screenFrame(), 'structI', { instances: frames(CORNER, SCR_D, SCR_Y) });
  // ── túnel y banquillos ──
  const tn = G.tunnelMesh(), sm = new G.Mesh(); await put('tunnel', 'tunel', tn.m, 'tunel'); await put('tunnel', 'tunel-boca', tn.out, 'structT');
  for (const { name, a, b, h, k, back } of tn.slots) {
    const r = Art.signRect(name), uv = [r[0], r[3], r[2], r[1]], up = (p, z = 0, y = 0) => [p[0], p[1] + y, p[2] + z];
    sm.quad(a, b, up(b, 0, h), up(a, 0, h), { id: 0, k, uv }); if (back) sm.quad(up(b, -0.12), up(a, -0.12), up(a, -0.12, h), up(b, -0.12, h), { id: 0, k, uv });
  }
  await put('tunnel', 'tunel-rotulos', sm, 'sign');
  const dg = G.dugout(), du = [1, -1].map(s => uOfS(s * 15, 0)); await put('int', 'banquillos', dg.m, 'structT', { instances: frames(du) }); await put('int', 'banquillos-cristal', dg.clear, 'glass', { instances: frames(du), order: 6 });
  const cam = new Float32Array(48); [[8.4, 40.6, 0.1], [-8.4, 40.9, Math.PI - 0.15], [-24.6, 40.6, 0.05]].forEach(([x, z, a], i) => { const c = Math.cos(a), s = Math.sin(a); cam.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, 0, z, 1], i * 16); });
  await put('int', 'coches-choque', G.bumperCar(), 'structT', { instances: cam });
  // ── exterior ──
  const or = G.outerRings(), gates = gateUs(); await put('ext', 'podio', or.m, 'struct'); await put('ext', 'cinta-exterior', or.led, 'led'); await put('ext', 'vestibulo', or.glass, 'rooms');
  await put('ext', 'fachada', G.cushions(q), 'facade');
  await put('ext', 'pilares', G.vColumn(), 'struct', { instances: frames(every(112, 0.5)) });
  await put('ext', 'tornos', G.turnstiles(), 'struct', { instances: frames(gates) });
  await put('ext', 'barandillas', G.stairRail(), 'struct', { instances: frames(every(88, 0.5)) });
  await put('ext', 'mastiles', G.mast(), 'struct', { instances: frames([0.125, 0.375, 0.625, 0.875].flatMap(u => [u - 0.028, u + 0.028])) });
  await put('ext', 'entrada', G.mainGate(), 'struct');
  const pedestal = new Float32Array([0.94, 0, -0.34, 0, 0, 1, 0, 0, 0.34, 0, 0.94, 0, 31, 1.2, 127, 1]); await put('ext', 'espinilla', G.statue(), 'struct', { instances: pedestal });
  const fu = every(72, 0.5).filter(u => Math.min(u, 1 - u) > 0.03), fi = new Float32Array(fu.length * 4), fm = frames(fu, 85.6, 0, i => Math.sin(i * 2.4) * 0.25);
  fu.forEach((u, i) => fi.set([i % 4, i % 5 === 2 ? 1 : i % 2 ? -1 : 0, Math.sin(i * 7.3), (i * 0.618) % 1], i * 4));
  await put('ext', 'astas', G.flagPole(), 'struct', { instances: fm }); await put('ext', 'banderas', G.flagCloth(), 'flag', { instances: fm, inst: fi });
  // letras de la entrada: láminas apiladas (la de fuera, encendida)
  const w = 21, N = 9, li = new Float32Array(N * 16), ld = new Float32Array(N * 4), lp = new G.Mesh().quad([-w, 0, 0], [w, 0, 0], [w, 5.25, 0], [-w, 5.25, 0], { uv: [0, 1, 1, 0] });
  for (let i = 0; i < N; i++) { li.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 9, 131.35 + i * 0.07, 1], i * 16); ld[i * 4] = i === N - 1 ? 1 : 0; }
  await put('ext', 'letras', lp, 'letters', { instances: li, inst: ld });
  const gm = new G.Mesh(); gates.forEach((u, i) => { const r = Art.signRect('gate' + i % 8); gm.add(new G.Mesh().quad([-0.62, 5.53, 70.1], [0.62, 5.53, 70.1], [0.62, 6.15, 70.1], [-0.62, 6.15, 70.1], { id: 0, k: 2.6, uv: [r[0], r[3], r[2], r[1]] }), frame(u)); });
  const pr = Art.signRect('placa'); gm.add(new G.Mesh().quad([-1.3, 0.78, 1.012], [1.3, 0.78, 1.012], [1.3, 1.93, 1.012], [-1.3, 1.93, 1.012], { id: 0, k: 1.3, uv: [pr[0], pr[3], pr[2], pr[1]] }), pedestal);
  await put('ext', 'puertas-numeros', gm, 'sign');
  return L;
}

export async function buildStadium(E, { teams = [], q = 1 } = {}) {
  const root = E.group({}), ext = E.group({}), int = E.group({}), tunnel = E.group({}), groups = { ext, int, tunnel }; root.add(ext, int, tunnel);
  const pal = { uC0: [0.75, 0.02, 0.03], uC1: [1, 0.62, 0.02], uC2: [0.05, 0.2, 0.9], uC3: [0.9, 0.9, 0.9], uNC: 2 }, mats = {};
  const mat = (key, o, uniforms = {}) => (mats[key] = E.mat({ name: 'estadio-' + key, cast: false, ...o, uniforms: { ...pal, ...uniforms } }));
  const tex = (c, o) => E.tex(c, { srgb: true, mips: true, wrap: 'clamp', filter: 'linear', aniso: 8, ...o });
  const atlas = tex(await Art.ledAtlas(E.respira), { wrap: 'repeat' }); await E.respira(); const text = tex(Art.facadeText()); await E.respira(); const signs = tex(Art.signAtlas()); await E.respira(); const board = tex(Art.scoreboard(teams)); await E.respira();

  mat('struct', { surf: M.STRUCT, defines: { FUERA: 1 } }, { uBounce: 1, uLights: 1 }); mat('structI', { surf: M.STRUCT }, { uLights: 1 }); mat('structT', { surf: M.STRUCT, cast: true }, { uLights: 1 });
  mat('tunel', { surf: M.STRUCT, unlit: true, cast: true, defines: { TUNEL: 1 } }, { uLights: 1 });
  mat('seat', { surf: M.SEATS, side: 'double' });
  mat('facade', { surf: M.FACADE, defines: { CELLS: G.CELLS + '.', HALF: G.HALF + '.' } }, { uText: text, uTextK: 1, uGlow: 1.5, uWaves: 2 });
  mat('roof', { surf: M.ROOF, side: 'double' }, { uLights: 1 }); mat('lens', { surf: M.LENS }, { uLights: 1, uLamp: 120 });
  mat('flare', { surf: M.FLARE, vert: M.FLAREV, blend: 'add', side: 'double', depthWrite: false, unlit: true }, { uLights: 1, uFlare: 0.9, uSize: 5 });
  mat('led', { surf: M.LED }, { uAtlas: atlas, uForce: -1, uHype: 0, uGain: 3.2 }); mat('rooms', { surf: M.ROOMS }, { uRooms: 1 });
  mat('sign', { surf: M.SIGN, side: 'double' }, { uAtlas: signs }); mat('letters', { surf: M.LETTERS, side: 'double' }, { uText: text, uSignK: 7 });
  mat('flag', { surf: M.FLAG, vert: M.FLAGV, side: 'double' }); mat('glass', { surf: M.GLASS, blend: 'alpha', side: 'double', depthWrite: false });

  const parts = {};
  for (const { name, group, mat: k, data, ...o } of await stadiumParts({ q, respira: E.respira })) { groups[group].add(parts[name] = E.obj({ geo: E.geo(data), mat: mats[k], static: true, ...o })); await E.respira(); }

  // pantallas: cada una con su material → screens[i].mat.u.uMap = tex
  const { w, h } = G.SCREEN, a = w / 2, b = h / 2, fg = E.geo(new G.Mesh().quad([a, -b, -0.2], [-a, -b, -0.2], [-a, b, -0.2], [a, b, -0.2], { uv: [0, 1, 1, 0] }).data());
  const screens = CORNER.map((u, i) => {
    const m = mat('pantalla' + i, { surf: M.SCREENM }, { uMapS: board, uGain: 3 });
    Object.defineProperty(m.u, 'uMap', { get: () => m.u.uMapS, set: v => { m.u.uMapS = v; }, enumerable: false });
    const p = at(u, SCR_D), o = E.obj({ geo: fg, mat: m, pos: [p.x, SCR_Y, p.z], rot: [0, p.phi, 0], static: true }); int.add(o); return o;
  });

  // focos: 4 de esquina (luces principales, key:true) y después las 52 baterías del borde del techo
  const lamps = CORNER.map((u, i) => { const p = at(u + (i % 2 ? 0.025 : -0.025), 17); return { pos: [p.x, 39.4, p.z], target: [p.x * -0.12, 0, p.z * -0.12], key: true }; });
  for (const u of BANKS) { const p = at(u, 16.9); lamps.push({ pos: [p.x, 39.7, p.z], target: [p.x * 0.25, 0, p.z * 0.25], key: false }); }

  // luz del túnel para quien pasa por él; solo cuenta cuando la cámara está cerca
  const points = [46, 53, 60, 67].map(z => ({ pos: [0, 2.95, z], color: [5.2, 5.5, 5.9], radius: 8.5, on: 0 }));

  // colores de equipo: hasta cuatro a la vez; si hay más, van rotando
  const C = [0, 1, 2, 3].map(() => [0, 0, 0]), all = Object.values(mats); let turn = -1, src = null, seats = null;
  const vivid = (c, o) => { const hi = Math.max(c[0], c[1], c[2], 1e-3), lo = Math.min(c[0], c[1], c[2]), k = Math.min(1 / hi, 6); if (hi < 0.03) { o[0] = 0.25; o[1] = 0.27; o[2] = 0.32; } else for (let i = 0; i < 3; i++) o[i] = Math.max(0.004, (c[i] - lo * 0.25) * k); };
  const setCols = list => { for (let i = 0; i < 4; i++) vivid(list[(i + Math.max(0, turn)) % list.length], C[i]); for (const m of all) { m.u.uC0 = C[0]; m.u.uC1 = C[1]; m.u.uC2 = C[2]; m.u.uC3 = C[3]; m.u.uNC = Math.max(1, Math.min(4, list.length)); } };

  return {
    root, ext, int, tunnel, screens, lamps, points, mats, parts,
    boards: { mat: mats.led, /** 'gol' | 'campeones' | 'dep' | 'var' | null */ show(v) { mats.led.u.uForce = v == null ? -1 : typeof v === 'number' ? v : Art.LED_ROW[v] ?? -1; } },
    get seats() { return (seats ||= seatPlan()); },
    /** Rótulo gigante de la fachada, 0..1. */
    setText(k) { mats.facade.u.uTextK = k; },
    update(time, dt, S) {
      if (S.led && S.led.length) { const k = S.led.length > 4 ? Math.floor(time / 6) : 0; if (S.led !== src || k !== turn) { src = S.led; turn = k; setCols(S.led); } }
      const L = S.lights ?? 1; mats.lens.u.uLights = mats.flare.u.uLights = mats.roof.u.uLights = mats.structT.u.uLights = mats.tunel.u.uLights = L; mats.led.u.uHype = S.hype ?? 0;
      const c = S.cam?.pos, near = tunnel.visible && c && c[2] > 24 && c[2] < 76 && Math.abs(c[0]) < 14 && c[1] < 6 ? 1 : 0; for (const p of points) p.on = near;
    },
  };
}
