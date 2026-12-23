// De un bloque de la casa a sus cajas. Medidas en dieciseisavos, como los dibujos. Los nombres son los que trae casa.js; las formas y los dibujos, propios.
//   cajas(estado) → [{ c: [x0, y0, z0, x1, y1, z1], t: dibujo | [abajo, arriba, norte, sur, oeste, este] }] o { aspa: dibujo, alto, hasta }
const LADOS = ['north', 'east', 'south', 'west'];
/** Gira una caja pensada mirando al norte para que mire a otro lado */
const gira = (c, f) => { for (let n = Math.max(0, LADOS.indexOf(f)); n > 0; n--) c = [16 - c[5], c[1], c[0], 16 - c[2], c[4], c[3]]; return c; };
const giraT = (t, f) => { if (!Array.isArray(t)) return t; let [a, b, n, s, o, e] = t; for (let k = Math.max(0, LADOS.indexOf(f)); k > 0; k--) [n, e, s, o] = [o, n, e, s]; return [a, b, n, s, o, e]; };
const columna = (lado, tapa) => [tapa, tapa, lado, lado, lado, lado];
const MADERA = { oak: 'tabla', spruce: 'tabla-abeto', pale_oak: 'tabla-palida', jungle: 'tabla-jungla', stone_brick: 'ladrillo', diorite: 'diorita', polished_diorite: 'diorita-pulida', bamboo: 'bambu', mossy_cobblestone: 'adoquin', cobblestone: 'adoquin', dark_oak: 'tabla-oscura', mangrove: 'tabla-mangle', acacia: 'tabla-acacia', warped: 'tabla-torcida', cobbled_deepslate: 'pizarra', deepslate_brick: 'pizarra', andesite: 'andesita', polished_andesite: 'andesita-pulida', smooth_stone: 'losa-lisa', mud_brick: 'ladrillo-barro', brick: 'ladrillo-barro', prismarine: 'prisma', dark_prismarine: 'prisma-oscuro', mossy_stone_brick: 'ladrillo-musgo', nether_brick: 'ladrillo-rojo', waxed_cut_copper: 'cobre-cortado' };
const TRAMPILLA = { oak: 'trampilla', spruce: 'trampilla-abeto', pale_oak: 'trampilla-palida', jungle: 'trampilla-jungla', dark_oak: 'tabla-oscura', mangrove: 'tabla-mangle', acacia: 'tabla-acacia', warped: 'tabla-torcida' };
const LLENO = { grass_block: ['tierra', 'hierba', 'hierba-lado', 'hierba-lado', 'hierba-lado', 'hierba-lado'], oak_planks: 'tabla', stripped_oak_log: columna('tronco-pelado', 'tronco-pelado-tapa'), oak_log: columna('tronco', 'tronco-tapa'), spruce_log: columna('tronco-abeto', 'tronco-tapa'), stone_bricks: 'ladrillo', cracked_stone_bricks: 'ladrillo-roto', mossy_stone_bricks: 'ladrillo-musgo', chiseled_stone_bricks: 'cincelado', chiseled_tuff_bricks: 'toba', calcite: 'calcita', moss_block: 'musgo', glass: 'cristal', oak_leaves: 'hojas-roble', spruce_leaves: 'hojas-abeto', azalea_leaves: 'hojas-azalea', flowering_azalea_leaves: 'hojas-flor', orange_leaves: 'hojas-otono', cherry_leaves: 'hojas-cerezo', chiseled_bookshelf: 'libros', barrel: columna('barril', 'barril-tapa'), smoker: 'horno', ochre_froglight: 'luminosa', waxed_oxidized_chiseled_copper: 'cobre-verde',
  stone: 'piedra', cobblestone: 'adoquin', mossy_cobblestone: 'ladrillo-musgo', andesite: 'andesita', polished_andesite: 'andesita-pulida', diorite: 'diorita', polished_diorite: 'diorita-pulida', tuff: 'toba', smooth_basalt: 'basalto', polished_basalt: columna('basalto-lado', 'basalto'), blue_terracotta: 'teja', light_blue_terracotta: 'teja-clara', light_gray_terracotta: 'teja-parda', gray_glazed_terracotta: 'teja', mushroom_stem: 'tallo', red_mushroom_block: 'lana-roja', packed_mud: 'barro-seco', polished_deepslate: 'pizarra-pulida', light_gray_wool: 'lana-gris', light_gray_concrete_powder: 'cemento', amethyst_block: 'amatista', obsidian: 'obsidiana', dark_prismarine: 'prisma-oscuro',
  spruce_planks: 'tabla-abeto', dark_oak_planks: 'tabla-oscura', warped_planks: 'tabla-torcida', stripped_spruce_log: 'abeto-pelado', stripped_mangrove_wood: 'mangle-pelado', stripped_warped_hyphae: 'tabla-torcida', cherry_log: 'cerezo', mangrove_log: 'parra-tronco', mangrove_leaves: 'hojas-mangle', loom: columna('tabla', 'lana-blanca'), smithing_table: 'mesa', crafting_table: 'mesa', composter: 'compost', blast_furnace: 'horno', furnace: 'horno', flowering_azalea: 'hojas-flor', glowstone: 'luminosa', shroomlight: 'luminosa', pearlescent_froglight: 'luz-rosa', verdant_froglight: 'luz-verde', snow_block: 'nieve',
  nether_bricks: 'ladrillo-rojo', chiseled_nether_bricks: 'cincelado-rojo', netherrack: 'infierno', crimson_hyphae: 'hifa', crimson_stem: 'hifa', crimson_nylium: ['infierno', 'nilio', 'infierno', 'infierno', 'infierno', 'infierno'], nether_wart_block: 'verruga', red_stained_glass: 'cristal-rojo', waxed_exposed_copper_bulb: 'bombilla', waxed_copper_bulb: 'bombilla', lava: 'lava', copper_block: 'cobre-bloque', waxed_cut_copper: 'cobre-cortado', lana: 'punto' };
const ASPA = { short_grass: 'mata', cornflower: 'aciano', dandelion: 'amarilla', blue_orchid: 'orquidea', poppy: 'amapola', oxeye_daisy: 'margarita', allium: 'morada', fern: 'helecho', firefly_bush: 'luciernaga', cave_vines: 'colgante', cave_vines_plant: 'colgante', crimson_fungus: 'seta', crimson_roots: 'raices', red_tulip: 'amapola', pink_tulip: 'tulipan-rosa', rose_bush: 'amapola', lilac: 'morada', cactus_flower: 'tulipan-rosa' };
const MACETA = { white_tulip: 'tulipan-blanco', pink_tulip: 'tulipan-rosa', orange_tulip: 'tulipan-naranja', fern: 'helecho', allium: 'morada', azure_bluet: 'margarita', oxeye_daisy: 'margarita', lily_of_the_valley: 'campanilla' };
const BRILLAN = /froglight$|^(glowstone|shroomlight|lava|crimson_(hyphae|stem)|.*copper_bulb)$/, NADA = /^(dead_.*|.*_bed|black_wall_banner|.*glazed.*|nether_portal|.*_button)/;
const LUZ = [[/^(lava|glowstone|shroomlight|.*froglight|.*copper_bulb|end_rod)/, 15], [/^crimson_(hyphae|stem)/, 7], [/^red_candle/, 11], [/^(lantern|waxed_exposed_copper_lantern|ochre_froglight|campfire.*lit=true)/, 15], [/^torch/, 14], [/berries=true/, 13], [/^candle.*lit=true/, 11], [/^sea_pickle/, 8], [/^firefly_bush/, 3], [/^smoker/, 6]];
export const lleno = (e) => !!LLENO[e.split('|')[0]] || /type=double/.test(e);
export const luzDe = (e) => LUZ.find(([r]) => r.test(e))?.[1] || 0;
export const hoja = (e) => /_leaves$/.test(e.split('|')[0]);
export const cristal = (e) => /glass/.test(e);

export function cajas(estado) {
  const [n, ps] = estado.split('|'), p = Object.fromEntries((ps || '').split(',').filter(Boolean).map((q) => q.split('='))), f = p.facing || 'north', r = []; let m;
  const pon = (c, t) => r.push({ c: gira(c, f), t: giraT(t, f) });
  if (NADA.test(n)) return [];      // no se echa en falta, o la pinta otra pieza
  if (LLENO[n]) return [{ c: [0, 0, 0, 16, 16, 16], t: LLENO[n], luce: BRILLAN.test(n) ? 1 : 0 }];
  if (n === 'vine') { for (const l of LADOS) if (p[l] === 'true') r.push({ c: gira([0, 0, 0.6, 16, 16, 1.2], l), t: 'parra' }); if (p.up === 'true') r.push({ c: [0, 14.8, 0, 16, 15.4, 16], t: 'parra' }); return r; }
  if (n === 'end_rod') return [{ c: [7, 1, 7, 9, 16, 9], t: 'vara', luce: 1 }, { c: [6, 0, 6, 10, 1, 10], t: 'tallo' }];
  if (n === 'iron_chain') return [{ c: p.axis === 'x' ? [0, 7, 7, 16, 9, 9] : p.axis === 'z' ? [7, 7, 0, 9, 9, 16] : [7, 0, 7, 9, 16, 9], t: 'hierro' }];
  if (n === 'pointed_dripstone') return [{ c: [5, 0, 5, 11, 16, 11], t: 'piedra-parda' }];
  if (n === 'anvil') { pon([2, 0, 2, 14, 4, 14], 'yunque'); pon([5, 4, 5, 11, 10, 11], 'yunque'); pon([3, 10, 0, 13, 16, 16], 'yunque'); return r; }
  if (/_fence_gate$/.test(n)) { const t = MADERA[n.replace('_fence_gate', '')]; pon([0, 5, 7, 2, 16, 9], t); pon([14, 5, 7, 16, 16, 9], t); for (const y of [6, 12]) pon([2, y, 7, 14, y + 3, 9], t); return r; }
  if (ASPA[n]) return [{ aspa: p.berries === 'true' ? 'colgante-luz' : ASPA[n], alto: 16 }];
  if (n === 'tall_grass') return [{ aspa: p.half === 'upper' ? 'alta-arriba' : 'alta-abajo', alto: 16 }];
  if (n === 'wildflowers') return [{ plano: 'silvestres', y: 1.2 }];
  if (n === 'pink_petals') return [{ plano: 'petalos', y: 1 }];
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
  if (/glass_pane$/.test(n)) { const t = /blue/.test(n) ? 'cristal-azul' : /gray/.test(n) ? 'cristal-gris' : /green/.test(n) ? 'cristal-verde' : 'cristal', k = 'cristal-canto'; for (const [a, b, eje] of [['north', 'south', 2], ['west', 'east', 0]]) { const i = p[a] === 'true', j = p[b] === 'true'; if (!i && !j) continue; const c = eje ? [7.4, 0, i ? 0 : 7, 8.6, 16, j ? 16 : 9] : [i ? 0 : 7, 0, 7.4, j ? 16 : 9, 16, 8.6]; r.push({ c, t: eje ? [k, k, k, k, t, t] : [k, k, t, t, k, k] }); } return r.length ? r : [{ c: [7, 0, 7, 9, 16, 9], t: k }]; }
  if (/shelf$/.test(n)) { const t = MADERA[n.split('_')[0]]; pon([0, 0, 13, 16, 16, 16], t); pon([0, 12, 11, 16, 16, 13], t); pon([0, 0, 11, 16, 4, 13], t); return r; }
  if (/_wall_banner$/.test(n)) { pon([1, -12, 14.4, 15, 15, 15.4], /yellow/.test(n) ? 'lana-amarilla' : 'lana-blanca'); return r; }
  if (/_banner$/.test(n)) return [{ c: [7.3, 0, 7.3, 8.7, 29, 8.7], t: 'tabla' }, { c: [1, 27.6, 7, 15, 29, 8.4], t: 'tabla' }, { c: [1, 2, 6.2, 15, 28, 7.2], t: /yellow/.test(n) ? 'lana-amarilla' : 'lana-blanca' }];
  if (/_bed$/.test(n)) { pon([0, 3, 0, 16, 9, 16], ['tabla', 'lana-blanca', 'lana-blanca', 'lana-blanca', 'lana-blanca', 'lana-blanca']); if (p.part === 'head') pon([1.5, 9, 1, 14.5, 10.5, 7], 'nieve'); for (const x of [0, 13]) pon(p.part === 'head' ? [x, 0, 0, x + 3, 3, 3] : [x, 0, 13, x + 3, 3, 16], 'tabla'); return r; }
  if (/_carpet$/.test(n)) return [{ c: [0, 0, 0, 16, 1, 16], t: n === 'moss_carpet' ? 'musgo' : n === 'pink_petals' ? 'petalos' : /brown/.test(n) ? 'lana-marron' : 'lana-blanca' }];
  if (/lantern$/.test(n)) { const y = p.hanging === 'true' ? 1 : 0, t = /copper/.test(n) ? 'farol-verde' : 'farol', k = /copper/.test(n) ? 'cobre' : 'hierro'; r.push({ c: [5, y, 5, 11, y + 7, 11], t: [k, k, t, t, t, t], luce: 1 }, { c: [6, y + 7, 6, 10, y + 9, 10], t: k }); if (y) r.push({ c: [7.3, 10, 7.3, 8.7, 16, 8.7], t: k }); return r; }
  if (n === 'torch' || n === 'wall_torch') return [{ c: [7, 0, 7, 9, 10, 9], t: ['tronco', 'llama', 'antorcha', 'antorcha', 'antorcha', 'antorcha'], luce: 1, uv: 1 }];
  if (/candle$/.test(n)) return [[7, 7, 6], [10, 8, 5], [6, 10, 3], [9, 5, 4]].slice(0, +(p.candles || 1)).map(([x, z, h]) => ({ c: [x - 1, 0, z - 1, x + 1, h, z + 1], t: n === 'red_candle' ? 'cera-roja' : 'cera', luce: 1, uv: 1 }));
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
