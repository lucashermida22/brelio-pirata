// ¿Lo ha puesto una persona? 1 = seguro (el juego no lo genera ahí); entre medias = también sale en aldeas, minas y demás; 0 = natural.
const RARA = '(cherry|pale_oak|mangrove|crimson|warped|bamboo)', PIEZA = '(planks|mosaic|stairs|slab|fence|fence_gate|door|trapdoor|button|pressure_plate|sign|wall_sign|hanging_sign|wall_hanging_sign|shelf)'
const SEGURO = new RegExp(`concrete|froglight|shulker_box|_glazed_terracotta$|stained_glass$|_(sign|head)$|^(${RARA}_(mosaic_)?${PIEZA}|stripped_${RARA}_\\w+|bamboo_block|beacon|conduit|scaffolding|hopper|observer|comparator|piston|dropper|crafter|note_block|jukebox|enchanting_table|ender_chest|lodestone|respawn_anchor|target|redstone_lamp|tinted_glass|slime_block|honey_block|honeycomb_block|dried_kelp_block|end_rod|(chipped_|damaged_)?anvil|lightning_rod|daylight_detector|smooth_quartz\\w*|quartz_\\w+|chiseled_quartz_block|purpur_\\w+|end_stone_brick\\w*|(diamond|emerald|netherite|lapis|redstone|iron|coal)_block|red_nether_brick\\w*|sea_pickle_block)$`)
const QUIZA = /_(planks|stairs|slab|fence|fence_gate|door|trapdoor|wall|bricks|tiles|wool|carpet|bed|banner|pane|candle|terracotta)$|^(bricks|glass|glass_pane|\w*torch|\w*lantern|\w*bookshelf|\w*chest|barrel|crafting_table|\w*furnace|smoker|ladder|iron_bars|\w*chain|\w*rail|polished_\w+|stripped_\w+|smooth_\w+|chiseled_\w+|cut_\w+|gold_block|glowstone|prismarine|hay_block|farmland|wheat|carrots|potatoes|beetroots|composter|lectern|loom|cauldron|bell|flower_pot|potted_\w+|campfire|netherrack|soul_sand|nether_bricks|end_stone|obsidian|packed_ice|blue_ice|snow_block)$/
const DE_MESA = /^((orange|yellow|white|red|brown|light_gray)_)?terracotta$|^smooth_basalt$/, HIELO = /^(packed_ice|blue_ice|snow_block)$/, DEL_NETHER = /nether|blackstone|basalt|soul_|glowstone|obsidian|^gold_block$|quartz|^magma|chain$|lantern$/
const DE_FUERA = /^(cobblestone|stone|dirt|grass_block|sand|andesite|diorite|granite|deepslate|cobbled_deepslate|ice|(oak|spruce|birch|jungle|acacia|dark_oak)_(log|wood|leaves))$/
const memo = { normal: new Map(), nether: new Map() }

export function peso(estado, dim) {
  const m = memo[dim]; let v = m.get(estado)
  if (v === undefined) {
    const i = estado.indexOf('|'), n = i < 0 ? estado : estado.slice(0, i)
    v = SEGURO.test(n) ? 1 : 0
    if (dim === 'nether') { if (!v) v = DE_FUERA.test(n) || QUIZA.test(n) && !DEL_NETHER.test(n) ? 1 : QUIZA.test(n) && !/^(netherrack|soul_sand|glowstone|obsidian)$/.test(n) ? 0.4 : 0 }
    else if (!v) v = DE_MESA.test(n) || HIELO.test(n) || /moss_carpet$|^(netherrack|obsidian)$/.test(n) ? 0 : QUIZA.test(n) ? 0.6 : n === 'cobblestone' || n === 'mossy_cobblestone' ? 0.2 : n.endsWith('_leaves') && estado.includes('persistent=true') ? 0.3 : 0
    m.set(estado, v)
  }
  return v
}

const HONDO = /mineshaft|stronghold|trial|ancient|buried|monument|fossil/
/** Cuánto vale lo dudoso de un trozo según las construcciones que puso el juego ahí. → (y) => factor */
export function duda(estructuras, dim) {
  if (!estructuras.length) return () => 1
  return estructuras.every(e => HONDO.test(e)) && dim === 'normal' ? y => y >= 60 ? 1 : 0 : () => 0
}
