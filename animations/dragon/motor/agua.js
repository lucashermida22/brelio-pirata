// Pieza del motor propio: el agua que revienta y la que escurre (../agua/agua.js), con la bruma y el suavizado de aquí.
// La cascada grande la hacen también los puntos; con ajustes.cortinaPuntos = false vuelve la de CORTINA (agua.wgsl.js).
import { creaAgua } from '../agua/agua.js';
import { COMUN } from './comun.wgsl.js';
import { ambienteEn } from './luz.js';

export async function crea({ Lbase, G, url, ajustes, grupo, plano, enT, datos }) {
  const PRE = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, PREV = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } };
  const wgsl = COMUN.replaceAll('@group(0)', '@group(2)') + /* wgsl */`fn solAgua(p: vec3f) -> f32 { return solMontana1(p) * solDragon1(p); }
fn sale(c: vec4f, uv: vec2f, z: f32) -> Sale { let b = bruma(uv, z); return Sale(vec4f(c.rgb * b.a + b.rgb * c.a, c.a), vec4f(0., 0., 0., c.a * .9)); }\n`;
  const agua = await creaAgua(G, { base: url(''), ancho: 960, alto: 402, calidad: ajustes.agua ?? .7, escala: ajustes.escalaAgua ?? .75, invertida: true, cortina: ajustes.cortinaPuntos !== false, anfitrion: { wgsl, grupos: [Lbase], objetivos: [{ format: 'rgba16float', blend: PRE }, { format: 'rgba16float', blend: PREV }] } });
  return {
    medio(e, f) { agua.medida(f.w, f.h); agua.calcula(e, { t: f.t, vp: f.cam.vp, ojo: f.cam.pos, prof: f.prof, sol: { dir: f.sol, color: f.luz.esol }, cielo: ambienteEn(datos.lu.sondas, enT(plano.dragon.pos, f.t)).map((x, i) => x * f.luz.indirecta[i]), grupo: f.gBase, mide: f.mide('puntos') }); },
    agua(q, f) { q.setBindGroup(2, f.gBase); agua.dibuja(q, { prof: f.prof, fondo: f.fondo }); },
    fuera: agua.destruye,
  };
}
