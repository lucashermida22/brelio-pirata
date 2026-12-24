#!/usr/bin/env node
// Prepara el sitio del plano 3 sobre una copia del mundo: allana el prado, abre el estanque y hace otra losa con el suelo ya roto.
//   node plano-cubos.mjs <mundo> <recursos> <salida de malla.mjs> [carpeta con sheep.png y sheep_wool.png]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Recursos } from './modelos.mjs'
import { FONDO, SITIO, TIERRA, bloque, hoyo } from '../cubos-sitio.js'
const [mundo, recursos, salida, oveja] = process.argv.slice(2), aqui = path.dirname(fileURLToPath(import.meta.url))
if (!salida) { console.log('Uso: node plano-cubos.mjs <mundo> <recursos> <salida> [oveja]'); process.exit(1) }
const L = [], pon = (a, b, e) => { const p = bloque(...a), q = bloque(...b); L.push([...[0, 1, 2].map(i => Math.min(p[i], q[i])), ...[0, 1, 2].map(i => Math.max(p[i], q[i])), e]) }
const G = 'grass_block|snowy=false', D = [-15, -11, 20, 25]      // x0, z0, x1, z1 de lo que se allana
pon([D[0], 2, D[1]], [D[2], 12, D[3]], 'air'); pon([-13, 1, 8], [9, 1, 17], 'air')      // sin matas donde se posa
pon([D[0], -18, D[1]], [D[2], -4, D[3]], 'stone'); pon([D[0], -3, D[1]], [D[2], -1, D[3]], 'dirt'); pon([D[0], 0, D[1]], [D[2], 0, D[3]], G)
pon([-8, 1, -8], [7, 1, 7], 'air'); pon([-8, 0, -8], [7, 0, 7], 'air'); pon([-8, -16, -8], [7, -1, 7], 'water|level=0')
for (const [x, z, e] of [[-12, 19, 'poppy'], [12, 9, 'dandelion'], [14, 12, 'poppy'], [11, 3, 'short_grass'], [13, 5, 'short_grass'], [10, 11, 'short_grass'], [-10, -4, 'short_grass'], [-11, 1, 'dandelion'], [-9, -9, 'cornflower'], [3, -10, 'short_grass'], [9, -6, 'cornflower'], [12, -2, 'short_grass'], [-3, 20, 'short_grass'], [2, 21, 'dandelion'], [6, 20, 'short_grass'], [-7, 18, 'cornflower'], [15, 16, 'short_grass'], [9, 0, 'short_grass']]) { pon([x, 1, z], [x, 1, z], e) }
const roto = [...L]; for (let x = -12; x <= 12; x++) for (let z = 8; z <= 20; z++) if (hoyo(x, z)) { const p = bloque(x, FONDO, z), q = bloque(x, 1, z); roto.push([...p, ...q, 'air']) }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cubos-'))
for (const [nombre, l] of [['plano3', L], ['plano3-roto', roto]]) { const f = path.join(tmp, nombre + '.json'); fs.writeFileSync(f, JSON.stringify(l)); execFileSync('node', [path.join(aqui, 'malla.mjs'), mundo, recursos, salida, '--parche', f, '--nombre', nombre], { stdio: 'inherit' }) }
const cap = new Recursos(recursos).capa; fs.writeFileSync(path.join(salida, 'plano3-capas.json'), JSON.stringify(Object.fromEntries([...cap].filter(([n]) => /^(dirt|stone|grass_block_\w+|destroy_stage_\d)$/.test(n)))))
if (oveja) for (const f of ['sheep.png', 'sheep_wool.png']) fs.copyFileSync(path.join(oveja, f), path.join(salida, f))
console.log('Sitio del plano 3 en', Object.values(SITIO).join(', '))
