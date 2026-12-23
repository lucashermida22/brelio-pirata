// python escenas.py [marco] [nombres] | node esculpe.mjs <carpeta de trabajo>    → <toma>.f32: 10 números por píxel (normal con relieve fino x y, altura, claridad, normal lisa x y, pieza, color de la foto)
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'; import { abre } from './motor.mjs';
const T = JSON.parse(readFileSync(0)), a = process.argv[2]; mkdirSync(a, { recursive: true }); const { p, cierra } = await abre();
for (const [n, t] of Object.entries(T)) { writeFileSync(`${a}/${n}.f32`, Buffer.from(await p.evaluate((t) => saca(t), t), 'base64')); console.log(n); }
await cierra();
