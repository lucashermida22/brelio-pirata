// De un bloque de la casa a sus cajas. Medidas en dieciseisavos, como los dibujos. Los nombres son los que trae casa.js; las formas y los dibujos, propios.
//   cajas(estado) → [{ c: [x0, y0, z0, x1, y1, z1], t: dibujo | [abajo, arriba, norte, sur, oeste, este] }] o { aspa: dibujo, alto, hasta }
const LADOS = ['north', 'east', 'south', 'west'];
/** Gira una caja pensada mirando al norte para que mire a otro lado */
const gira = (c, f) => { for (let n = Math.max(0, LADOS.indexOf(f)); n > 0; n--) c = [16 - c[5], c[1], c[0], 16 - c[2], c[4], c[3]]; return c; };
const giraT = (t, f) => { if (!Array.isArray(t)) return t; let [a, b, n, s, o, e] = t; for (let k = Math.max(0, LADOS.indexOf(f)); k > 0; k--) [n, e, s, o] = [o, n, e, s]; return [a, b, n, s, o, e]; };
const columna = (lado, tapa) => [tapa, tapa, lado, lado, lado, lado];
const MADERA = { oak: 'tabla', spruce: 'tabla-abeto', pale_oak: 'tabla-palida', jungle: 'tabla-jungla', stone_brick: 'ladrillo', diorite: 'diorita', polished_diorite: 'diorita-pulida', bamboo: 'bambu', mossy_cobblestone: 'adoquin', cobblestone: 'adoquin' };
const TRAMPILLA = { oak: 'trampilla', spruce: 'trampilla-abeto', pale_oak: 'trampilla-palida', jungle: 'trampilla-jungla' };
const LLENO = { grass_block: ['tierra', 'hierba', 'hierba-lado', 'hierba-lado', 'hierba-lado', 'hierba-lado'], oak_planks: 'tabla', stripped_oak_log: columna('tronco-pelado', 'tronco-pelado-tapa'), oak_log: columna('tronco', 'tronco-tapa'), spruce_log: columna('tronco-abeto', 'tronco-tapa'), stone_bricks: 'ladrillo', cracked_stone_bricks: 'ladrillo-roto', mossy_stone_bricks: 'ladrillo-musgo', chiseled_stone_bricks: 'cincelado', chiseled_tuff_bricks: 'toba', calcite: 'calcita', moss_block: 'musgo', glass: 'cristal', oak_leaves: 'hojas-roble', spruce_leaves: 'hojas-abeto', azalea_leaves: 'hojas-azalea', flowering_azalea_leaves: 'hojas-flor', orange_leaves: 'hojas-otono', cherry_leaves: 'hojas-cerezo', chiseled_bookshelf: 'libros', barrel: columna('barril', 'barril-tapa'), smoker: 'horno', ochre_froglight: 'luminosa', waxed_oxidized_chiseled_copper: 'cobre-verde' };
const ASPA = { short_grass: 'mata', cornflower: 'aciano', dandelion: 'amarilla', blue_orchid: 'orquidea', poppy: 'amapola', oxeye_daisy: 'margarita', allium: 'morada', fern: 'helecho', firefly_bush: 'luciernaga', cave_vines: 'colgante', cave_vines_plant: 'colgante', crimson_fungus: 'seta' };
const MACETA = { white_tulip: 'tulipan-blanco', pink_tulip: 'tulipan-rosa', orange_tulip: 'tulipan-naranja', fern: 'helecho', allium: 'morada', azure_bluet: 'margarita', oxeye_daisy: 'margarita', lily_of_the_valley: 'campanilla' };
const LUZ = [[/^(lantern|waxed_exposed_copper_lantern|ochre_froglight|campfire.*lit=true)/, 15], [/^torch/, 14], [/berries=true/, 13], [/^candle.*lit=true/, 11], [/^sea_pickle/, 8], [/^firefly_bush/, 3], [/^smoker/, 6]];
export const lleno = (e) => !!LLENO[e.split('|')[0]] || /type=double/.test(e);
export const luzDe = (e) => LUZ.find(([r]) => r.test(e))?.[1] || 0;
export const hoja = (e) => /_leaves$/.test(e.split('|')[0]);
export const cristal = (e) => /glass/.test(e);

export function cajas(estado) {
  const [n, ps] = estado.split('|'), p = Object.fromEntries((ps || '').split(',').filter(Boolean).map((q) => q.split('='))), f = p.facing || 'north', r = []; let m;
  const pon = (c, t) => r.push({ c: gira(c, f), t: giraT(t, f) });
  if (LLENO[n]) return [{ c: [0, 0, 0, 16, 16, 16], t: LLENO[n] }];
  if (ASPA[n]) return [{ aspa: p.berries === 'true' ? 'colgante-luz' : ASPA[n], alto: 16 }];
  if (n === 'tall_grass') return [{ aspa: p.half === 'upper' ? 'alta-arriba' : 'alta-abajo', alto: 16 }];
  if (n === 'wildflowers') return [{ plano: 'silvestres', y: 1.2 }];
  if (n === 'spore_blossom') return [{ plano: 'espora', y: 15.6 }];
  if ((m = /^potted_(.*)/.exec(n))) return [{ c: [5, 0, 5, 11, 6, 11], t: 'barro' }, { aspa: MACETA[m[1]] || 'mata', alto: 11, desde: 5 }];
  if ((m = /^(.*)_slab$/.exec(n))) return [{ c: p.type === 'top' ? [0, 8, 0, 16, 16, 16] : p.type === 'double' ? [0, 0, 0, 16, 16, 16] : [0, 0, 0, 16, 8, 16], t: MADERA[m[1]] }];
  if ((m = /^(.*)_stairs$/.exec(n))) {      // lo alto queda hacia donde mira; la izquierda, girando a la contra
    const t = MADERA[m[1]], s = p.shape || 'straight', alta = p.half === 'top', y = alta ? [0, 8] : [8, 16], iz = /left/.test(s), x = iz ? [0, 8] : [8, 16]; pon([0, alta ? 8 : 0, 0, 16, alta ? 16 : 8, 16], t);
    if (/outer/.test(s)) pon([x[0], y[0], 0, x[1], y[1], 8], t); else { pon([0, y[0], 0, 16, y[1], 8], t); if (/inner/.test(s)) pon([x[0], y[0], 8, x[1], y[1], 16], t); } return r;
  }
  if ((m = /^(.*)_trapdoor$/.exec(n))) { const t = TRAMPILLA[m[1]]; if (p.open === 'true') pon([0, 0, 13, 16, 16, 16], t); else pon(p.half === 'top' ? [0, 13, 0, 16, 16, 16] : [0, 0, 0, 16, 3, 16], t); return r; }
  if ((m = /^(.*)_fence$/.exec(n))) { const t = MADERA[m[1]]; r.push({ c: [6, 0, 6, 10, 16, 10], t }); for (const l of LADOS) if (p[l] === 'true') for (const y of [6, 12]) r.push({ c: gira([7, y, 0, 9, y + 3, 6], l), t }); return r; }
  if ((m = /^(.*)_wall$/.exec(n))) { const t = MADERA[m[1]]; r.push({ c: [4, 0, 4, 12, 16, 12], t }); for (const l of LADOS) if (p[l] && p[l] !== 'none') r.push({ c: gira([5, 0, 0, 11, p[l] === 'tall' ? 16 : 14, 4], l), t }); return r; }
  if (/glass_pane$/.test(n)) { const t = /blue/.test(n) ? 'cristal-azul' : 'cristal', k = 'cristal-canto'; for (const [a, b, eje] of [['north', 'south', 2], ['west', 'east', 0]]) { const i = p[a] === 'true', j = p[b] === 'true'; if (!i && !j) continue; const c = eje ? [7.4, 0, i ? 0 : 7, 8.6, 16, j ? 16 : 9] : [i ? 0 : 7, 0, 7.4, j ? 16 : 9, 16, 8.6]; r.push({ c, t: eje ? [k, k, k, k, t, t] : [k, k, t, t, k, k] }); } return r.length ? r : [{ c: [7, 0, 7, 9, 16, 9], t: k }]; }
  if (/shelf$/.test(n)) { const t = MADERA[n.split('_')[0]]; pon([0, 0, 13, 16, 16, 16], t); pon([0, 12, 11, 16, 16, 13], t); pon([0, 0, 11, 16, 4, 13], t); return r; }
  if (/_wall_banner$/.test(n)) { pon([1, -12, 14.4, 15, 15, 15.4], /yellow/.test(n) ? 'lana-amarilla' : 'lana-blanca'); return r; }
  if (/_banner$/.test(n)) return [{ c: [7.3, 0, 7.3, 8.7, 29, 8.7], t: 'tabla' }, { c: [1, 27.6, 7, 15, 29, 8.4], t: 'tabla' }, { c: [1, 2, 6.2, 15, 28, 7.2], t: /yellow/.test(n) ? 'lana-amarilla' : 'lana-blanca' }];
  if (/_bed$/.test(n)) { pon([0, 3, 0, 16, 9, 16], ['tabla', 'lana-blanca', 'lana-blanca', 'lana-blanca', 'lana-blanca', 'lana-blanca']); if (p.part === 'head') pon([1.5, 9, 1, 14.5, 10.5, 7], 'nieve'); for (const x of [0, 13]) pon(p.part === 'head' ? [x, 0, 0, x + 3, 3, 3] : [x, 0, 13, x + 3, 3, 16], 'tabla'); return r; }
  if (/_carpet$/.test(n)) return [{ c: [0, 0, 0, 16, 1, 16], t: n === 'moss_carpet' ? 'musgo' : /brown/.test(n) ? 'lana-marron' : 'lana-blanca' }];
  if (/lantern$/.test(n)) { const y = p.hanging === 'true' ? 1 : 0, t = /copper/.test(n) ? 'farol-verde' : 'farol', k = /copper/.test(n) ? 'cobre' : 'hierro'; r.push({ c: [5, y, 5, 11, y + 7, 11], t: [k, k, t, t, t, t], luce: 1 }, { c: [6, y + 7, 6, 10, y + 9, 10], t: k }); if (y) r.push({ c: [7.3, 10, 7.3, 8.7, 16, 8.7], t: k }); return r; }
  if (n === 'torch') return [{ c: [7, 0, 7, 9, 10, 9], t: ['tronco', 'llama', 'antorcha', 'antorcha', 'antorcha', 'antorcha'], luce: 1, uv: 1 }];
  if (n === 'candle') return [[7, 7, 6], [10, 8, 5], [6, 10, 3], [9, 5, 4]].slice(0, +(p.candles || 1)).map(([x, z, h]) => ({ c: [x - 1, 0, z - 1, x + 1, h, z + 1], t: 'cera', luce: 1, uv: 1 }));
  if (n === 'campfire') { for (const [c, t] of [[[1, 0, 0, 5, 4, 16], 'tronco'], [[11, 0, 0, 15, 4, 16], 'tronco'], [[0, 3, 1, 16, 7, 5], 'tronco'], [[0, 3, 11, 16, 7, 15], 'tronco']]) pon(c, t); r.push({ c: [5, 0, 0, 11, 1, 16], t: 'brasa', luce: p.lit === 'true' ? 1 : 0 }); if (p.lit === 'true') r.push({ aspa: 'llama', alto: 16, desde: 1, luce: 1 }); return r; }
  if (n === 'chest') { const a = p.type === 'left' ? 16 : 15, b = p.type === 'right' ? 0 : 1; pon([b, 0, 1, a, 14, 15], 'cofre'); return r; }
  if (n === 'scaffolding') { r.push({ c: [0, 14, 0, 16, 16, 16], t: 'bambu' }); for (const x of [0, 14]) for (const z of [0, 14]) r.push({ c: [x, 0, z, x + 2, 14, z + 2], t: 'bambu' }); return r; }
  if (n === 'water_cauldron') { for (const l of LADOS) r.push({ c: gira([0, 3, 0, 16, 16, 2], l), t: 'hierro' }); r.push({ c: [2, 3, 2, 14, 15, 14], t: 'agua' }); return r; }
  if (n === 'decorated_pot') return [{ c: [1, 0, 1, 15, 14, 15], t: 'barro' }, { c: [5, 14, 5, 11, 17, 11], t: 'barro' }];
  if (n === 'sea_pickle') return [{ c: [4, 0, 4, 8, 6, 8], t: 'farol-verde', luce: 1, uv: 1 }, { c: [9, 0, 8, 13, 4, 12], t: 'farol-verde', luce: 1, uv: 1 }];
  if (/pressure_plate$/.test(n)) return [{ c: [1, 0, 1, 15, 1, 15], t: 'bambu' }];
  if (/lightning_rod$/.test(n)) return [{ c: [7, 0, 7, 9, 16, 9], t: 'cobre' }, { c: [6, 0, 6, 10, 4, 10], t: 'cobre' }];
  if (/_door$/.test(n)) return [];      // la puerta se mueve: la pinta vivos.js
  throw Error(`Bloque sin forma: ${n}`);
}
