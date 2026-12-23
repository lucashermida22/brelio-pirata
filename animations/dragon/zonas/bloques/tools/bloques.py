"""De un estado de bloque («oak_stairs|facing=east,half=bottom») a cómo se pinta: cajas en dieciseisavos, dibujo y color.

El color es el medio de cada bloque, escrito a mano; los dibujos son nuestros (texturas.js). No se usa ningún fichero del juego.
"""
import re

TINTES = dict(white='e9ecec', orange='f07613', magenta='bd44b3', light_blue='3aafd9', yellow='f8c527', lime='70b919', pink='ed8dac', gray='3e4447', light_gray='8e8e86', cyan='158991', purple='792aac', blue='35399d', brown='724728', green='546d1b', red='a12722', black='15151a')
HORMIGON = dict(white='cfd5d6', orange='e06101', magenta='a9309f', light_blue='2489c7', yellow='f1af15', lime='5ea918', pink='d6658f', gray='373a3e', light_gray='7d7d73', cyan='157788', purple='64209c', blue='2d2f8f', brown='603c20', green='495b24', red='8e2121', black='080a0f')
BARRO = dict(white='d2b2a1', orange='a15325', magenta='95576c', light_blue='716c8a', yellow='ba8523', lime='677535', pink='a14e4e', gray='3a2a24', light_gray='876b62', cyan='575b5b', purple='764656', blue='4a3b5b', brown='4d3323', green='4c532a', red='8f3d2f', black='251610')
MADERA = dict(oak=('a2834f', '6d5533', 'b19055'), spruce=('735531', '3b2611', '6c5030'), birch=('c0af79', 'd8d8d4', 'c1b37a'), jungle=('a07351', '554319', '96744a'), acacia=('a85a32', '676157', '975937'), dark_oak=('432b14', '3c2e1a', '40291a'), mangrove=('763631', '544329', '672b2c'), poplar=('d8b06a', '8d8a78', 'd2aa66'), cherry=('e3b3ad', '37212d', 'b98f8a'), pale_oak=('e4dad8', '585049', 'c6bab5'), crimson=('653147', '5d1a1e', '703049'), warped=('2b6963', '3a3b4e', '356e6e'), bamboo=('c1ad50', '7f9139', '8c9139'))
HOJAS = dict(oak='4b7430', spruce='3a5a3a', birch='5f7d40', jungle='43802a', acacia='607f33', dark_oak='45702f', mangrove='557a35', cherry='e6b0c8', orange_poplar='d9822b', yellow_poplar='e0b638', red_poplar='b8432a', poplar='8aa23a', pale_oak='757a72', azalea='5d7a2f', flowering_azalea='6f7a45')
# nombre: (dibujo, color[, color de arriba, dibujo de arriba])
FIJO = {
    'stone': ('piedra', '7e7e7e'), 'smooth_stone': ('losa', '9f9f9f'), 'cobblestone': ('adoquin', '807f80'), 'mossy_cobblestone': ('adoquin', '6e775f'), 'stone_bricks': ('sillar', '7b7a7b'), 'mossy_stone_bricks': ('sillar', '737a69'), 'cracked_stone_bricks': ('sillar', '767676'), 'chiseled_stone_bricks': ('losa', '787778'), 'bricks': ('ladrillo', '976253'), 'granite': ('piedra', '956756'), 'polished_granite': ('losa', '9b6b59'), 'diorite': ('piedra', 'bdbcbd'), 'polished_diorite': ('losa', 'c1c1c3'), 'andesite': ('piedra', '888889'), 'polished_andesite': ('losa', '848786'), 'deepslate': ('piedra', '505053'), 'cobbled_deepslate': ('adoquin', '4d4d51'), 'polished_deepslate': ('losa', '484849'), 'deepslate_bricks': ('sillar', '474747'), 'deepslate_tiles': ('sillar', '363637'), 'chiseled_deepslate': ('losa', '363637'), 'tuff': ('piedra', '6c6d67'), 'polished_tuff': ('losa', '61675f'), 'tuff_bricks': ('sillar', '62675f'), 'calcite': ('piedra', 'dfe0dd'), 'dripstone_block': ('piedra', '866b5c'), 'basalt': ('columna', '49494e', '515156'), 'polished_basalt': ('columna', '58585c', '636366'), 'smooth_basalt': ('piedra', '48484e'), 'blackstone': ('piedra', '2a242a'), 'polished_blackstone': ('losa', '353139'), 'polished_blackstone_bricks': ('sillar', '302b32'), 'gilded_blackstone': ('mena', '382b26'), 'bedrock': ('piedra', '555555'), 'obsidian': ('piedra', '100b1a'), 'crying_obsidian': ('mena', '200a3c'),
    'grass_block': ('hierbaLado', 'ffffff', 'ffffff', 'hierba'), 'dirt': ('tierra', '866043'), 'coarse_dirt': ('tierra', '77553b'), 'rooted_dirt': ('tierra', '90684d'), 'podzol': ('tierra', '866043', '5c3f18'), 'mycelium': ('tierra', '866043', '6f6265'), 'farmland': ('tierra', '866043', '52331a'), 'dirt_path': ('tierra', '866043', '947a41'), 'mud': ('tierra', '3c393d'), 'packed_mud': ('tierra', '8e6b50'), 'mud_bricks': ('ladrillo', '89684f'), 'clay': ('arena', 'a1a6b3'), 'gravel': ('tierra', '84807f'), 'sand': ('arena', 'dbcfa3'), 'red_sand': ('arena', 'be6621'), 'snow_block': ('arena', 'f9fefe'), 'snow': ('arena', 'f9fefe'), 'powder_snow': ('arena', 'f9fefe'), 'moss_block': ('hierba2', '596e2d'), 'moss_carpet': ('hierba2', '596e2d'), 'pale_moss_block': ('hierba2', '6b7069'),
    'sandstone': ('sillarLiso', 'd8cb9b', 'e0d6aa', 'losa'), 'chiseled_sandstone': ('losa', 'd8ca9b'), 'cut_sandstone': ('losa', 'dace9f'), 'smooth_sandstone': ('losa', 'e0d6aa'), 'red_sandstone': ('sillarLiso', 'ba631d', 'b5621f', 'losa'), 'smooth_red_sandstone': ('losa', 'b5621f'), 'cut_red_sandstone': ('losa', 'bd6520'),
    'netherrack': ('piedra', '622626'), 'nether_bricks': ('ladrillo', '2c1519'), 'red_nether_bricks': ('ladrillo', '450709'), 'soul_sand': ('tierra', '513e32'), 'soul_soil': ('tierra', '4b392e'), 'nether_wart_block': ('hierba2', '720302'), 'warped_wart_block': ('hierba2', '167779'), 'crimson_nylium': ('tierra', '622626', '821f1f'), 'warped_nylium': ('tierra', '622626', '2b7265'), 'end_stone': ('piedra', 'dbde9e'), 'end_stone_bricks': ('sillar', 'dae0a2'), 'purpur_block': ('sillar', 'a97da9'), 'purpur_pillar': ('columna', 'ab81ab'), 'quartz_block': ('losa', 'ebe5de'), 'smooth_quartz': ('losa', 'ece6df'), 'quartz_bricks': ('sillar', 'eae5dd'), 'quartz_pillar': ('columna', 'ebe6e0'), 'chiseled_quartz_block': ('losa', 'e7e2da'), 'prismarine': ('adoquin', '639c97'), 'prismarine_bricks': ('sillar', '63ab9e'), 'dark_prismarine': ('sillar', '335b4b'),
    'chipped_anvil': ('metal', '484848'), 'damaged_anvil': ('metal', '484848'), 'gold_block': ('metal', 'f6d03d'), 'iron_block': ('metal', 'dcdcdc'), 'diamond_block': ('metal', '62ede4'), 'emerald_block': ('metal', '2acb57'), 'lapis_block': ('metal', '1e438c'), 'redstone_block': ('metal', 'af1805'), 'coal_block': ('metal', '101010'), 'netherite_block': ('metal', '423d3f'), 'copper_block': ('metal', 'c06b4f'), 'exposed_copper': ('metal', 'a17d67'), 'weathered_copper': ('metal', '6c996e'), 'oxidized_copper': ('metal', '52a284'), 'cut_copper': ('sillar', 'bf6a50'), 'exposed_cut_copper': ('sillar', '9a7965'), 'weathered_cut_copper': ('sillar', '6d916b'), 'oxidized_cut_copper': ('sillar', '4f997e'), 'raw_gold_block': ('piedra', 'dda92e'), 'raw_iron_block': ('piedra', 'a6876b'), 'raw_copper_block': ('piedra', '9a694f'), 'amethyst_block': ('piedra', '8561bf'), 'budding_amethyst': ('piedra', '8460ba'), 'ancient_debris': ('piedra', '5f3f37'),
    'chiseled_tuff': ('losa', '5c625a'), 'chiseled_tuff_bricks': ('losa', '656a62'), 'cinnabar': ('piedra', '8f3a34'), 'polished_cinnabar': ('losa', '94403a'), 'cinnabar_bricks': ('sillar', '8f3b35'), 'chiseled_cinnabar': ('losa', '8f3b35'), 'sulfur': ('piedra', 'c9bd52'), 'polished_sulfur': ('losa', 'cdc158'), 'sulfur_bricks': ('sillar', 'c9bd52'), 'resin_block': ('losa', 'd9631a'), 'resin_bricks': ('ladrillo', 'cd5918'), 'decorated_pot': ('liso', '7f4433'), 'sculk_catalyst': ('mena', '0f2025'), 'sculk_sensor': ('mena', '0f3a42'), 'sculk_shrieker': ('mena', 'c7cda9'), 'trial_spawner': ('reja', '3c5260'), 'vault': ('mueble', '37474f'), 'smithing_table': ('mueble', '39343a'), 'cartography_table': ('mueble', '5f4a35'), 'fletching_table': ('mueble', 'c5b485'), 'stonecutter': ('mueble', '7d7770'), 'campfire': ('corteza', '6d5533'), 'soul_campfire': ('corteza', '6d5533'), 'shulker_box': ('mueble', '8b618b'), 'crafter': ('mueble', '706b6d'), 'sticky_piston': ('mueble', '6e685e'), 'scaffolding': ('tablaRecta', 'aa8449'), 'pointed_dripstone': ('piedra', '816759'), 'pale_moss_carpet': ('hierba2', '6b7069'), 'command_block': ('mueble', 'b5886c'), 'structure_block': ('mueble', '594a5a'), 'bee_nest': ('columna', 'c4964d'), 'beehive': ('tabla', 'b4925a'), 'lodestone_block': ('losa', '93959a'),
    'brewing_stand': ('metal', '7a6a50'), 'chiseled_nether_bricks': ('losa', '2f1719'), 'chiseled_polished_blackstone': ('losa', '353037'), 'cracked_deepslate_bricks': ('sillar', '404041'), 'cracked_deepslate_tiles': ('sillar', '343435'), 'cracked_polished_blackstone_bricks': ('sillar', '2c252b'), 'cracked_nether_bricks': ('ladrillo', '281417'), 'creaking_heart': ('corteza', '5b5049'), 'dried_ghast': ('liso', '8a7f78'), 'muddy_mangrove_roots': ('tierra', '463a2e'), 'potent_sulfur': ('mena', 'c9bd52'), 'sulfur_spike': ('piedra', 'c9bd52'),
    'ice': ('hielo', '91b7fd'), 'packed_ice': ('hielo', '8db4fa'), 'blue_ice': ('hielo', '74a7fd'), 'frosted_ice': ('hielo', '8cb5fc'), 'terracotta': ('liso', '985e43'), 'bookshelf': ('libros', '755f3b', 'a2834f', 'tabla'), 'chiseled_bookshelf': ('libros', 'b18a58', 'a2834f', 'tabla'), 'crafting_table': ('mueble', '816a49', '7a4a2b', 'mueble'), 'furnace': ('mueble', '6f6f6f'), 'blast_furnace': ('mueble', '5c5b5c'), 'smoker': ('mueble', '6b5b41'), 'barrel': ('tabla', '87643a'), 'chest': ('mueble', '9c6c26'), 'trapped_chest': ('mueble', '9c6c26'), 'ender_chest': ('mueble', '16282b'), 'enchanting_table': ('mueble', '3b2a34', '812f3a', 'mueble'), 'anvil': ('metal', '484848'), 'beacon': ('hielo', '76ddd7'), 'tnt': ('mueble', 'b6583f'), 'hay_block': ('columna', 'a68826', 'a68b0c'), 'melon': ('columna', '72921e'), 'pumpkin': ('columna', 'c57618'), 'carved_pumpkin': ('columna', 'c57618'), 'sponge': ('arena', 'c4c04b'), 'slime_block': ('hielo', '6fc05b'), 'honey_block': ('hielo', 'fbb93c'), 'honeycomb_block': ('losa', 'e5941d'), 'bone_block': ('columna', 'e5e1cf', 'd1ceb3'), 'dried_kelp_block': ('columna', '26311e', '323b27'), 'target': ('losa', 'e5b0a8'), 'lodestone': ('losa', '93959a'), 'note_block': ('mueble', '593b29'), 'jukebox': ('mueble', '593b29'), 'loom': ('mueble', '94775c'), 'lectern': ('tabla', 'ad8a53'), 'composter': ('tabla', '70462a'), 'cactus': ('columna', '587f2b'), 'brown_mushroom_block': ('liso', '957051'), 'red_mushroom_block': ('liso', 'c82f2d'), 'mushroom_stem': ('columna', 'cbc4b9'), 'sculk': ('mena', '0d1e24'), 'dispenser': ('mueble', '7a7a7a'), 'dropper': ('mueble', '7a7a7a'), 'observer': ('mueble', '626262'), 'piston': ('mueble', '6e685e'), 'spawner': ('reja', '242f3a'), 'respawn_anchor': ('mena', '270d44'),
}
# luz propia: (dibujo, color, fuerza)
LUZ = {'ochre_froglight': ('ranaluz', 'faf5ce', 3.2), 'verdant_froglight': ('ranaluz', 'd3ead0', 3.0), 'pearlescent_froglight': ('ranaluz', 'f5f0ef', 3.0), 'glowstone': ('mena', 'fbda74', 3.4), 'sea_lantern': ('ranaluz', 'acc7be', 3.0), 'shroomlight': ('ranaluz', 'f09246', 3.2), 'jack_o_lantern': ('columna', 'd7982f', 2.2), 'magma_block': ('mena', 'c0531b', 1.6), 'lava': ('mena', 'f07a1c', 5.0), 'redstone_lamp': ('ranaluz', '8f5b34', 0.0)}
PLANTA = dict(bush='6ea83c', firefly_bush='6a8a3a', leaf_litter='8a5a30', wildflowers='f2e6a8', cactus_flower='e86a9a', small_dripleaf='5f7a2f', big_dripleaf='6f8d2f', tall_seagrass='338a1e', open_eyeblossom='f08a3a', closed_eyeblossom='7a7a80', pale_hanging_moss='7a7f75', mangrove_roots='4a3b25', amethyst_cluster='a37fd0', large_amethyst_bud='a37fd0', medium_amethyst_bud='a37fd0', small_amethyst_bud='a37fd0', sea_pickle='5a6a2a', dry_short_grass='c0a668', short_dry_grass='c0a668', tall_dry_grass='c0a668', short_grass='6ea83c', tall_grass='6ea83c', grass='6ea83c', tallgrass='6ea83c', fern='5f9440', large_fern='5f9440', dandelion='f5d431', poppy='d8302a', blue_orchid='2fa8f8', allium='b878e8', azure_bluet='e8ecdf', red_tulip='d3421c', orange_tulip='e0741d', white_tulip='e6eae6', pink_tulip='e8aede', oxeye_daisy='eeeeea', cornflower='466aeb', lily_of_the_valley='eef2ee', sunflower='f8d32a', lilac='c89ac8', rose_bush='c4261c', peony='e8bede', wheat='c8b04a', carrots='3f8a1f', potatoes='4f9a3a', beetroots='5a8a2f', sugar_cane='95c165', dead_bush='8a6a34', sweet_berry_bush='3f6f42', crimson_roots='7e082a', warped_roots='148a7c', crimson_fungus='8d2c1e', warped_fungus='4a6d57', nether_sprouts='14978a', nether_wart='7a1c1c', brown_mushroom='9a755d', red_mushroom='d84b43', wither_rose='2a2c1f', torchflower='f08a24', pink_petals='f7b5db', seagrass='338a1e', kelp='5a8a2a', kelp_plant='5a8a2a', bamboo='6f9a2a', hanging_roots='a1735c', spore_blossom='cf619f', cobweb='e4e9ea', fire='f8a030', soul_fire='3ad6da')
NADA = re.compile(r'(^|_)(air|barrier|light|structure_void|redstone_wire|tripwire|tripwire_hook|button|pressure_plate|lever|repeater|comparator|moving_piston|end_portal|end_gateway|string)$')
F = dict(north=0, east=1, south=2, west=3)      # norte = -z, este = +x


def gira(c, n):
    """Caja girada n cuartos: la de frente al norte pasa a mirar al este, sur u oeste."""
    x0, y0, z0, x1, y1, z1 = c
    for _ in range(n % 4): x0, z0, x1, z1 = 16 - z1, x0, 16 - z0, x1
    return [x0, y0, z0, x1, y1, z1]


def corta(e):
    n, _, p = e.partition('|'); return n, dict(q.split('=', 1) for q in p.split(',') if '=' in q)


def bedrock(n, p):
    """Los nombres de estado de Bedrock, con los de Java."""
    q = {k.split(':')[-1]: str(v).strip("'") for k, v in p.items()}
    if 'weirdo_direction' in q: q['facing'] = ['east', 'west', 'south', 'north'][int(q['weirdo_direction']) & 3]; q['half'] = 'top' if q.get('upside_down_bit') == '1' else 'bottom'
    if 'vertical_half' in q: q['type'] = q['vertical_half']
    if 'top_slot_bit' in q: q['type'] = 'top' if q['top_slot_bit'] == '1' else 'bottom'
    if 'pillar_axis' in q: q['axis'] = q['pillar_axis']
    if 'cardinal_direction' in q: q['facing'] = q['cardinal_direction']
    if 'facing_direction' in q and q['facing_direction'].isdigit(): q['facing'] = ['down', 'up', 'north', 'south', 'west', 'east'][int(q['facing_direction']) % 6]
    if 'torch_facing_direction' in q: q['facing'] = dict(north='south', south='north', east='west', west='east').get(q['torch_facing_direction'], 'up')
    if 'direction' in q and 'facing' not in q: q['facing'] = (['east', 'south', 'west', 'north'] if 'door' in n and 'trap' not in n else ['east', 'west', 'south', 'north'] if 'trapdoor' in n else ['south', 'west', 'north', 'east'])[int(q['direction']) & 3]
    if 'open_bit' in q: q['open'] = 'true' if q['open_bit'] == '1' else 'false'
    if 'upper_block_bit' in q: q['half'] = 'upper' if q['upper_block_bit'] == '1' else 'lower'
    if 'height' in q and 'snow' in n: q['layers'] = int(q['height']) + 1
    if 'hanging' in q: q['hanging'] = 'true' if q['hanging'] in ('1', 'true') else 'false'
    n = {'grass': 'grass_block', 'snow_layer': 'snow', 'snow': 'snow_block', 'grass_path': 'dirt_path', 'brick_block': 'bricks', 'nether_brick': 'nether_bricks', 'stonebrick': 'stone_bricks', 'waterlily': 'lily_pad', 'flowing_water': 'water', 'flowing_lava': 'lava', 'hardened_clay': 'terracotta', 'seaLantern': 'sea_lantern', 'lit_pumpkin': 'jack_o_lantern', 'web': 'cobweb', 'golden_rail': 'rail', 'end_bricks': 'end_stone_bricks', 'quartz_ore': 'nether_quartz_ore', 'lit_redstone_lamp': 'redstone_lamp', 'silver_glazed_terracotta': 'light_gray_glazed_terracotta', 'trip_wire': 'tripwire', 'invisible_bedrock': 'air', 'reeds': 'sugar_cane'}.get(n, n)
    if n == 'redstone_lamp' and 'lit' not in q: q['lit'] = 'false'
    return n, q


def aspecto(n):
    """(dibujo, color, color de arriba, dibujo de arriba, luz) del material del que está hecho un bloque."""
    s = n
    if s in LUZ: d, c, l = LUZ[s]; return d, c, c, d, l
    for a in ('waxed_', 'infested_', 'stripped_'):
        if s.startswith(a) and a != 'stripped_': s = s[len(a):]
    if s in FIJO: f = FIJO[s]; return f[0], f[1], f[2] if len(f) > 2 else f[1], f[3] if len(f) > 3 else f[0], 0
    if s == 'black_wool_stairs' or re.search('_wool_(stairs|slab)$', s): return aspecto(re.sub('_(stairs|slab)$', '', s))
    m = re.match('(exposed_|weathered_|oxidized_)?(chiseled_copper|copper_(bulb|grate|door|trapdoor|chest|bars|lantern|chain|golem_statue)|lightning_rod)$', s)
    if m: c = {None: 'bf6a50', 'exposed_': '9f7a64', 'weathered_': '6b976d', 'oxidized_': '529f82'}[m[1]]; d = 'reja' if 'grate' in s or 'bars' in s else 'metal'; return d, c, c, d, 0
    pel = s.startswith('stripped_'); s2 = s[9:] if pel else s
    for m, (tabla, corteza, corte) in sorted(MADERA.items(), key=lambda q: -len(q[0])):
        if not s2.startswith(m): continue
        r = s2[len(m):]
        if r in ('_log', '_stem', '_block'): c = corte if pel else corteza; return 'tablaRecta' if pel else 'corteza', c, corte, 'troncoCorte', 0
        if r in ('_wood', '_hyphae'): c = corte if pel else corteza; return 'tablaRecta' if pel else 'corteza', c, c, 'corteza', 0
        if r == '_leaves': break
        return 'tabla', tabla, tabla, 'tabla', 0
    if s.endswith('_leaves') or s in ('azalea', 'flowering_azalea'): c = HOJAS.get(s.replace('_leaves', ''), '4f8b2b'); return 'hojaGris', c, c, 'hojaGris', 0
    for t in sorted(TINTES, key=len, reverse=True):
        for a in (t, 'silver' if t == 'light_gray' else t):
            if not s.startswith(a + '_'): continue
            r = s[len(a) + 1:]
            if r in ('wool', 'carpet', 'bed', 'banner', 'wall_banner'): d, c = 'lanaGris', TINTES[t]
            elif r in ('concrete', 'candle'): d, c = 'liso', HORMIGON[t]
            elif r == 'concrete_powder': d, c = 'arena2', TINTES[t]
            elif r in ('terracotta', 'stained_hardened_clay'): d, c = 'liso', BARRO[t]
            elif r == 'glazed_terracotta': d, c = 'azulejo', TINTES[t]
            elif 'glass' in r: d, c = 'cristal', TINTES[t]
            elif r == 'shulker_box': d, c = 'mueble', TINTES[t]
            else: continue
            return d, c, c, d, 0
    if 'glass' in s: return 'cristal', 'dff2f5', 'dff2f5', 'cristal', 0
    if s.endswith('_ore'): b = '5a5a5e' if 'deepslate' in s else '7a3230' if 'nether' in s else '7e7e7e'; return 'mena', b, b, 'mena', 0
    # escaleras, losas y vallas: como el bloque del que salen
    for q in ('_stairs', '_slab', '_double_slab', '_wall', '_fence', '_fence_gate'):
        if s.endswith(q):
            r = s[:-len(q)]
            for k in (r, r + 's', r + '_block', r + '_planks', {'brick': 'bricks', 'stone_brick': 'stone_bricks', 'quartz': 'quartz_block', 'purpur': 'purpur_block', 'normal_stone': 'stone', 'petrified_oak': 'oak_planks'}.get(r, r)):
                if k in FIJO: f = FIJO[k]; return f[0], f[1], f[2] if len(f) > 2 else f[1], f[3] if len(f) > 3 else f[0], 0
    if any(q in s for q in ('iron', 'chain', 'cauldron', 'hopper', 'rail', 'lightning_rod', 'bell', 'grindstone')): c = 'c9a24a' if 'bell' in s else '6a6a6c' if 'iron' not in s else 'c8c8c8'; return 'metal', c, c, 'metal', 0
    return None


CONECTA = ('north', 'east', 'south', 'west')


def pinta(e, de_bedrock=False):
    """Un estado → None (no se ve) o {forma, dibujo, color, arriba, dibujoArriba, luz, cajas}. Formas: cubo, cristal, hoja, agua, cajas, planta."""
    n, p = corta(e)
    if de_bedrock: n, p = bedrock(n, p)
    if n in ('water', 'bubble_column'): return dict(forma='agua')
    if NADA.search(n): return None
    if n in ('attached_pumpkin_stem', 'attached_melon_stem', 'pumpkin_stem', 'melon_stem', 'big_dripleaf_stem', 'resin_clump', 'cocoa'): n = 'short_grass'
    if n in PLANTA or n.endswith(('_sapling', '_propagule', '_coral', '_coral_fan', '_coral_wall_fan')) or n.startswith('potted_') or n == 'flower_pot':
        c = PLANTA.get(n) or ('5a8a35' if 'sapling' in n else 'c86a9a' if 'coral' in n else '6ea83c')
        if n.startswith('potted_') or n == 'flower_pot': return dict(forma='cajas', dibujo='liso', color='7c4535', arriba='7c4535', dibujoArriba='liso', luz=0, cajas=[[5, 0, 5, 11, 6, 11]], planta=c if n != 'flower_pot' else None)
        return dict(forma='planta', color=c, luz=3 if 'fire' in n else 0, alto=16 if n in ('tall_grass', 'large_fern', 'sugar_cane', 'bamboo', 'sunflower', 'lilac', 'rose_bush', 'peony', 'kelp', 'kelp_plant') else 4 + int(p.get('age', p.get('growth', 7))) * 1.4 if n in ('wheat', 'carrots', 'potatoes', 'beetroots') else 11)
    a = aspecto(n); saber = a is not None
    d, c, ca, da, l = a or ('piedra', '8a8580', '8a8580', 'piedra', 0)
    if n.endswith('copper_bulb') and p.get('lit') == 'true': l = 2.4
    if n == 'redstone_lamp' and p.get('lit') == 'true': c = ca = 'c88a4c'; l = 2.6
    if n in ('furnace', 'blast_furnace', 'smoker') and p.get('lit') == 'true': l = 0.3
    b = dict(forma='cubo', dibujo=d, color=c, arriba=ca, dibujoArriba=da, luz=l)
    if not saber: b['raro'] = n
    if d in ('corteza', 'columna', 'tablaRecta') and p.get('axis', 'y') != 'y': b['eje'] = p['axis']
    cajas, f = None, F.get(p.get('facing'), 0)
    if n.endswith('_leaves') or n in ('azalea', 'flowering_azalea'): b['forma'] = 'hoja'
    elif 'pane' in n or n.endswith('_bars'):
        cajas = [[7, 0, 7, 9, 16, 9]] + [gira([7, 0, 0, 9, 16, 7], k) for k, q in enumerate(CONECTA) if p.get(q) == 'true']; b['une'] = 'panel'
    elif d == 'cristal' or d == 'hielo' and n == 'ice': b['forma'] = 'cristal'
    elif n.endswith('_stairs'):
        t = p.get('half') == 'top'; h = [0, 8, 0, 16, 16, 8] if not t else [0, 0, 0, 16, 8, 8]; y0, y1 = h[1], h[4]; s = p.get('shape', 'straight'); cajas = [[0, 8, 0, 16, 16, 16] if t else [0, 0, 0, 16, 8, 16]]
        if s.startswith('outer'): cajas.append(gira([0, y0, 0, 8, y1, 8] if s.endswith('left') else [8, y0, 0, 16, y1, 8], f))
        else:
            cajas.append(gira(h, f))
            if s.startswith('inner'): cajas.append(gira([0, y0, 8, 8, y1, 16] if s.endswith('left') else [8, y0, 8, 16, y1, 16], f))
        b['une'] = 'escalera' if de_bedrock else None
    elif n.endswith('_slab') and 'double' not in n: cajas = None if p.get('type') == 'double' else [[0, 8, 0, 16, 16, 16] if p.get('type') == 'top' else [0, 0, 0, 16, 8, 16]]
    elif n.endswith('_fence'): cajas = [[6, 0, 6, 10, 16, 10]] + [x for k, q in enumerate(CONECTA) if p.get(q) == 'true' for x in (gira([7, 12, 0, 9, 15, 6], k), gira([7, 6, 0, 9, 9, 6], k))]; b['une'] = 'valla'
    elif n.endswith('_wall') and 'banner' not in n: cajas = [[4, 0, 4, 12, 16, 12]] * (p.get('up', 'true') == 'true') + [gira([5, 0, 0, 11, 16 if p.get(q) == 'tall' else 14, 8], k) for k, q in enumerate(CONECTA) if p.get(q, 'none') not in ('none', 'false')]; b['une'] = 'muro'
    elif n.endswith('_fence_gate'): cajas = [gira(x, f) for x in ([[0, 5, 7, 2, 16, 9], [14, 5, 7, 16, 16, 9]] + ([[0, 6, 9, 2, 15, 16], [14, 6, 9, 16, 15, 16]] if p.get('open') == 'true' else [[2, 6, 7, 14, 9, 9], [2, 12, 7, 14, 15, 9], [6, 9, 7, 10, 12, 9]]))]
    elif n.endswith('_trapdoor') or n == 'trapdoor': cajas = [gira([0, 0, 13, 16, 16, 16], f)] if p.get('open') == 'true' else [[0, 13, 0, 16, 16, 16] if p.get('half') == 'top' else [0, 0, 0, 16, 3, 16]]
    elif n.endswith('_door'): k = f if p.get('open') != 'true' else f + (1 if p.get('hinge') != 'right' else 3); cajas = [gira([0, 0, 13, 16, 16, 16], k)]
    elif n.endswith('carpet'): cajas = [[0, 0, 0, 16, 1, 16]]
    elif n == 'snow': cajas = None if int(p.get('layers', 1)) > 7 else [[0, 0, 0, 16, 2 * int(p.get('layers', 1)), 16]]
    elif n in ('dirt_path', 'farmland'): cajas = [[0, 0, 0, 16, 15, 16]]
    elif 'torch' in n:
        w = 'wall' in n or p.get('facing', 'up') in F; cajas = [gira([7, 3, 11, 9, 13, 13], f) if w else [7, 0, 7, 9, 10, 9]]; b.update(dibujo='liso', color='7a5c36', arriba='7a5c36', dibujoArriba='liso', luz=0); b['llama'] = [('ff5a30' if 'redstone' in n else '6af4f0' if 'soul' in n else 'ffd36a'), gira([7, 11, 11, 9, 14, 13], f) if w else [7, 8, 7, 9, 11, 9]]
    elif 'lantern' in n and n != 'jack_o_lantern' and n != 'sea_lantern': h = p.get('hanging') == 'true'; cajas = [[5, 1 if h else 0, 5, 11, 2 if h else 1, 11], [5, 8 if h else 7, 5, 11, 9 if h else 8, 11], [6, 9 if h else 8, 6, 10, 11 if h else 10, 10]] + ([[7, 11, 7, 9, 16, 9]] if h else []); b.update(dibujo='metal', color='454a5c', arriba='454a5c', dibujoArriba='metal', luz=0); b['llama'] = ['6af4f0' if 'soul' in n else 'ffb84a', [5.5, 2 if h else 1, 5.5, 10.5, 8 if h else 7, 10.5]]
    elif n == 'end_rod': cajas = [[6, 0, 6, 10, 1, 10]]; b['llama'] = ['f4ecdc', [7, 1, 7, 9, 16, 9]]
    elif n == 'ladder': cajas = [gira([0, 0, 15, 16, 16, 16], f)]; b.update(dibujo='escalerilla', color='7c6135', arriba='7c6135', dibujoArriba='tabla')
    elif n in ('vine', 'glow_lichen', 'sculk_vein', 'weeping_vines', 'twisting_vines', 'cave_vines', 'cave_vines_plant', 'weeping_vines_plant', 'twisting_vines_plant'):
        c = '4d7a2a' if n == 'vine' or 'cave' in n else '7a0e0e' if 'weeping' in n else '14907e'; v = int(p.get('vine_direction_bits', 0)); q = [gira([0, 0, 0, 16, 16, 0.6], k) for k, x in enumerate(CONECTA) if p.get(x) == 'true' or v >> [2, 3, 0, 1][k] & 1]; cajas = q or [[6, 0, 6, 10, 16, 10]]; b.update(dibujo='hojaGris', color=c, arriba=c, dibujoArriba='hojaGris', luz=0); b.pop('raro', None)
    elif n == 'lily_pad': cajas = [[1, 0, 1, 15, 1, 15]]; b.update(dibujo='hierba2', color='2f7a1f', arriba='2f7a1f', dibujoArriba='hierba2'); b.pop('raro', None)
    elif n in ('campfire', 'soul_campfire'): cajas = [[0, 0, 1, 16, 4, 5], [0, 0, 11, 16, 4, 15], [1, 3, 0, 5, 7, 16], [11, 3, 0, 15, 7, 16]]; b['llama'] = ['6af4f0' if 'soul' in n else 'ff9a3a', [5, 1, 5, 11, 9, 11]] if p.get('lit') != 'false' else None
    elif n.endswith('_shelf'): cajas = [gira([0, 0, 11, 16, 16, 16], f)]
    elif 'chest' in n: cajas = [[1, 0, 1, 15, 14, 15], gira([7, 7, 0, 9, 11, 1], f)]
    elif n == 'bed' or n.endswith('_bed'): cajas = [[0, 3, 0, 16, 9, 16]]; b.update(dibujo='lanaGris', color=c if saber else TINTES['red']); b.pop('raro', None)
    elif 'wall_sign' in n: cajas = [gira([0, 4.5, 14.3, 16, 12.5, 16], f)]; b['cartel'] = 1
    elif 'hanging_sign' in n: cajas = [gira([1, 0, 7, 15, 10, 9], f), [1, 14, 6, 15, 16, 10]]; b['cartel'] = 1
    elif 'sign' in n: r = int(p.get('rotation', p.get('ground_sign_direction', 0))); cajas = [[7.3, 0, 7.3, 8.7, 9.3, 8.7], gira([0, 9.3, 7.3, 16, 17.3, 8.7], round(r / 4))]; b['cartel'] = 1
    elif 'banner' in n: cajas = [gira([1, -12, 14.5, 15, 14, 15.5], f)] if 'wall' in n else [[7.3, 0, 7.3, 8.7, 28, 8.7], gira([1, 2, 6, 15, 28, 7], round(int(p.get('rotation', p.get('ground_sign_direction', 0))) / 4))]
    elif n.endswith('rail'): cajas = [[1, 0, 0, 15, 1, 16]]
    elif n in ('enchanting_table',): cajas = [[0, 0, 0, 16, 12, 16]]
    elif n in ('daylight_detector', 'stonecutter'): cajas = [[0, 0, 0, 16, 6 if n[0] == 'd' else 9, 16]]
    elif n == 'cactus': cajas = [[1, 0, 1, 15, 16, 15]]
    elif n in ('chain', 'iron_chain', 'lightning_rod', 'pointed_dripstone', 'chorus_plant', 'conduit', 'scaffolding'): cajas = [[0, 14, 0, 16, 16, 16], [0, 0, 0, 2, 16, 2], [14, 0, 0, 16, 16, 2], [0, 0, 14, 2, 16, 16], [14, 0, 14, 16, 16, 16]] if n == 'scaffolding' else [[4, 0, 4, 12, 16, 12]] if n == 'chorus_plant' else {'x': [[0, 6.5, 6.5, 16, 9.5, 9.5]], 'z': [[6.5, 6.5, 0, 9.5, 9.5, 16]]}.get(p.get('axis'), [[6.5, 0, 6.5, 9.5, 16, 9.5]])
    elif 'candle' in n and 'cake' not in n: cajas = [[7, 0, 7, 9, 6, 9]]; b['llama'] = ['ffd36a', [7.5, 6, 7.5, 8.5, 8, 8.5]] if p.get('lit') == 'true' else None
    elif n.endswith('_head') or n.endswith('_skull') or n in ('skull', 'player_head'): cajas = [[4, 0, 4, 12, 8, 12]]
    elif n == 'cake': cajas = [[1, 0, 1, 15, 8, 15]]
    elif n in ('hopper', 'cauldron', 'water_cauldron', 'brewing_stand', 'bell', 'grindstone', 'lectern', 'armor_stand'): cajas = {'hopper': [[0, 10, 0, 16, 16, 16], [4, 4, 4, 12, 10, 12], [6, 0, 6, 10, 4, 10]], 'lectern': [[0, 0, 0, 16, 2, 16], [4, 2, 4, 12, 14, 12], [0, 13, 1, 16, 17, 15]], 'bell': [[4, 5, 4, 12, 13, 12], [7, 13, 0, 9, 15, 16]], 'brewing_stand': [[1, 0, 1, 15, 2, 15], [7, 2, 7, 9, 14, 9]]}.get(n, [[0, 3, 0, 16, 16, 16]])
    elif n == 'anvil' or n.endswith('anvil'): cajas = [gira(x, f + 1) for x in ([2, 0, 2, 14, 4, 14], [4, 4, 3, 12, 5, 13], [6, 5, 4, 10, 10, 12], [3, 10, 0, 13, 16, 16])]
    elif n in ('nether_portal', 'portal'): cajas = [[0, 0, 6, 16, 16, 10] if p.get('axis', p.get('portal_axis', 'x')) != 'z' else [6, 0, 0, 10, 16, 16]]; b.update(dibujo='cristal', color='8a3df0', arriba='8a3df0', dibujoArriba='cristal', luz=1.4); b.pop('raro', None)
    if cajas and re.search('torch|lantern|end_rod|ladder|sign|rail|candle|chain|bell|bamboo|head|skull|cake', n): b.pop('raro', None)
    if cajas: b['forma'] = 'cajas'; b['cajas'] = cajas
    if p.get('waterlogged') == 'true': b['mojado'] = 1
    return b
