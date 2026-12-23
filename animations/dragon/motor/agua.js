// Pieza del motor propio: el agua que revienta y la que escurre (../agua/agua.js), con la bruma y el suavizado de aquí.
// La cascada grande la hacen también los puntos; con ajustes.cortinaPuntos = false vuelve la de CORTINA (agua.wgsl.js).
import { creaAgua } from '../agua/agua.js';
import { creaRotura } from '../agua/rotura.js';
import { COMUN } from './comun.wgsl.js';
import { ambienteEn } from './luz.js';

export async function crea({ Lbase, G, url, baja, foto, ajustes, grupo, plano, enT, datos }) {
  const PRE = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, PREV = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } };
  // La cascada está entera a la sombra de la montaña, y por eso sale gris. ajustes.solAgua (0 a 1) deja pasar esa parte del sol en el rugido, como si entrara por detrás del labio
  const wgsl = COMUN.replaceAll('@group(0)', '@group(2)') + /* wgsl */`fn solAgua(p: vec3f) -> f32 { return max(solMontana1(p), ${(ajustes.solAgua ?? (datos.ag.rompe > 1e3 ? 0 : 0.12)).toFixed(3)}) * solDragon1(p); }
fn sale(c: vec4f, uv: vec2f, z: f32) -> Sale { let b = bruma(uv, z); return Sale(vec4f(c.rgb * b.a + b.rgb * c.a, c.a), vec4f(0., 0., 0., c.a * .9)); }
fn saleM(c: vec4f, uv: vec2f, z: f32, p: vec3f, v: vec3f) -> Sale { var s = sale(c, uv, z); s.v = vec4f(vel(p, p - v * M.t.z), 0., c.a); return s; }\n`;
  const hoja = ajustes.trozos === false ? null : await createImageBitmap(await (await fetch(url('agua-salpica.webp'))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const agua = await creaAgua(G, { rotura: hoja && creaRotura(hoja), datos: await baja(url('agua.bin')), espuma: await foto(url('agua-espuma.webp')), ancho: 960, alto: 402, calidad: ajustes.agua ?? .7, escala: ajustes.escalaAgua ?? .75, invertida: true, cortina: ajustes.cortinaPuntos !== false, laminas: ajustes.laminas !== false, estallido: ajustes.estallido !== false, anfitrion: { wgsl, grupos: [Lbase], objetivos: [{ format: 'rgba16float', blend: PRE }, { format: 'rgba16float', blend: PREV }] } });
  const [cx, cy, cz] = datos.ag.centro, delante = (p) => (datos.ag.rompe > 1e3 || p[2] > cz + 10 ? p : [cx, cy, cz + 10]), BLANCA = [2.2, 2.25, 2.35];      // hasta que rompe el agua, el dragón está en la cueva: la luz se mide por fuera de la cortina. BLANCA: la luz rebota muchas veces entre gotas y sale por delante; aquí solo se cuenta una
  return {
    medio(e, f) { agua.medida(f.w, f.h); agua.calcula(e, { t: f.t, vp: f.cam.vp, ojo: f.cam.pos, prof: f.prof, sol: { dir: f.sol, color: f.luz.esol }, cielo: ambienteEn(datos.lu.sondas, delante(enT(plano.dragon.pos, f.t))).map((x, i) => x * BLANCA[i] * f.luz.indirecta[i]), grupo: f.gBase, mide: f.mide('puntos') }); },
    agua(q, f) { q.setBindGroup(2, f.gBase); agua.dibuja(q, { prof: f.prof, fondo: f.fondo }); },
    fuera: agua.destruye,
  };
}
