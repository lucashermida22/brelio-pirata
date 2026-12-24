// El ojo del dragón para el motor propio (contrato en motor/webgpu/index.js). El segundo de la zona va de 0 a guion.DUR.
//   crea({ canvas, zona: ojo() })      ojo({ claro: true }) repite el plano de Blender, para compararlos; ojo({ letra: false }), sin el rótulo
import { descanso } from '../../../../motor/webgpu/descanso.js';
import { ALTURA, OJO, LENTE, CHISPA, LETRA, JUNTA, VERTICES, FILAS } from './ojo.wgsl.js';
import { FICHEROS } from './ficheros.js';
import { pintaIcono } from '../../llamada/icono.js';
import { estado, camara, DUR, LETRERO } from './guion.js';

const LETRA_TTF = new URL('../../vivo/assets/cinzel.ttf', import.meta.url).href;
const ALTO = [1350, 800], BASE = [676, 400], CIELO = [1024, 512], NIVELES = 7, BRASAS = 26;
// la luz mate de la misma foto 360, en nueve armónicos (los da hornea.py)
const MATE = [[1.3135, 1.5006, 2.1761], [0.7561, 0.8948, 1.4263], [0.1363, 0.1166, 0.0347], [0.1241, 0.0473, -0.1568], [0.1049, 0.0731, -0.0089], [0.0922, 0.0808, 0.0484], [-0.0024, -0.0151, -0.0625], [0.102, 0.0975, 0.0905], [-0.0615, -0.0703, -0.1308]];
const dado = (n) => { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

async function letrero() {
  const f = new FontFace('Cinzel Ojo', `url(${LETRA_TTF})`); await f.load(); document.fonts.add(f);
  const c = new OffscreenCanvas(2048, 256), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 256); x.fillStyle = '#fff'; x.font = '400 150px "Cinzel Ojo"'; x.letterSpacing = '34px'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(LETRERO.texto.toUpperCase(), 1024 + 117, 136); pintaIcono(x, 300, 128, 72, '#fff', '#000'); document.fonts.delete(f);
  return createImageBitmap(c);
}

export function ojo({ claro = false, letra: rotula = true } = {}) {
  return {
    id: 'convocados-ojo', base: import.meta.url.replace(/[^/]*$/, ''),
    async carga({ baja, foto }) {
      const F = FICHEROS, bin = async (u, T) => { const b = await baja(u); return new T(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b); };
      const [piel, relX, relY, aspera, altura, base, cielo, iris, irX, irY, irH, letra] = await Promise.all([foto(F.piel), foto(F.relieveX), foto(F.relieveY), foto(F.aspera), bin(F.altura, Uint16Array), bin(F.base, Uint16Array), bin(F.cielo, Uint32Array), foto(F.iris), foto(F.irisX), foto(F.irisY), foto(F.irisAlto), letrero()]);
      const n = DUR * 30 + 1, L = Array.from({ length: n }, (_, i) => camara(i / 30, claro));
      return { piel, relX, relY, aspera, altura, base, cielo, iris, irX, irY, irH, letra, esol: [0, 0, 0], lejos: 60, camara: Object.assign((t) => camara(t, claro), { blanco: [1, 1, 1], auto: 0, sombras: 0, luces: 0, color: 1.0, grano: 0.018 }), diafragma: [[0, 1.46], [1, 1.46]],
        solar: { X: [1, 0, 0], Y: [0, 1, 0], L: [0, 0, 1], x: [-1, 1], y: [-1, 1], z: [-1, 1] }, plano: { fps: 30, camara: { pos: L.map((c) => c.pos), target: L.map((c) => c.target), fov: L.map((c) => c.fov), near: 1, far: 60 } } };
    },
    async monta(k) {
      const { G, datos: D, HDR, MOV, PRO } = k, B = GPUBufferUsage, T = GPUTextureUsage, X = T.TEXTURE_BINDING | T.COPY_DST;
      // ---------- mapas ----------
      const sube = (w, h, formato, d, fila, niveles = 1) => { const t = k.tex(w, h, formato, X, { niveles }); let o = 0; for (let i = 0; i < niveles; i++) { const a = w >> i, b = h >> i; G.queue.writeTexture({ texture: t, mipLevel: i }, d, { offset: o, bytesPerRow: a * fila }, [a, b]); o += a * b * fila; } return t; };
      const pausa = descanso(); await pausa.foto(); const tZ = sube(...ALTO, 'r16float', D.altura, 2), tBase = sube(...BASE, 'rg16float', D.base, 4); k.pon('cielo', sube(...CIELO, 'rgb9e5ufloat', D.cielo, 4, NIVELES));
      await pausa.foto(); const tPiel = k.pila([D.piel], 'rgba8unorm-srgb'); await pausa.foto(); const tIris = k.pila([D.iris], 'rgba8unorm-srgb'), tLetra = k.pila([D.letra], 'rgba8unorm');
      const junta = (a, b, c) => {      // tres fotos grises en una, con sus niveles
        const w = a.width, h = a.height, n = Math.floor(Math.log2(Math.max(w, h))) + 1, t = G.createTexture({ size: [w, h], format: 'rgba8unorm', mipLevelCount: n, usage: X | T.STORAGE_BINDING | T.RENDER_ATTACHMENT }), sueltas = [a, b, c].map((im) => { const q = G.createTexture({ size: [im.width, im.height], format: 'rgba8unorm', usage: X | T.RENDER_ATTACHMENT }); G.queue.copyExternalImageToTexture({ source: im }, { texture: q }, [im.width, im.height]); im.close(); return q; });
        k.una(JUNTA, [...sueltas, k.sFij, t.createView({ mipLevelCount: 1 })], Math.ceil(w / 8), Math.ceil(h / 8)); k.niveles(t, 'rgba8unorm', n); sueltas.forEach((q) => q.destroy()); return k.aprieta(t);
      };
      await pausa.foto(); const tRel = junta(D.relX, D.relY, D.aspera); await pausa.foto(); const tIRel = junta(D.irX, D.irY, D.irH);
      const nA = 8, tAlt = k.tex(...ALTO, 'rg16float', X | T.RENDER_ATTACHMENT, { niveles: nA }), pAlt = k.tex(...ALTO, 'depth16unorm', T.RENDER_ATTACHMENT);
      // ---------- datos y pases ----------
      const dO = new Float32Array(4 * 14), uO = k.bufer(dO, B.UNIFORM), dAb = new Float32Array(256), bAb = k.bufer(dAb, B.STORAGE), dBr = new Float32Array((BRASAS + 2) * 8), bBr = k.bufer(dBr, B.STORAGE);
      MATE.forEach((c, i) => dO.set(c, 20 + i * 4));
      const Lo = k.forma('b t t', 3), Lm = k.forma('t t t t t r', 2), Lp = k.forma('t p', 2), Lb = k.forma('r', 3), Lt = k.forma('t', 2), base = [k.Lbase, Lo];
      const gO = k.grupo(Lo, [uO, tZ, tBase]), gM = k.grupo(Lm, [tPiel, tRel, tAlt, tIris, tIRel, bAb]), gB = k.grupo(Lb, [bBr]), gT = k.grupo(Lt, [tLetra]);
      const mA = k.modulo(k.comun + ALTURA, 'ojo, altura'), altura = (vs, fs, topology, depthCompare) => G.createRenderPipelineAsync({ layout: k.capa(...base), vertex: { module: mA, entryPoint: vs }, fragment: { module: mA, entryPoint: fs, targets: [{ format: 'rg16float' }] }, primitive: { topology }, depthStencil: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare } });
      const suma = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, luces = (code, layout, topology) => { const m = k.modulo(k.comun + code, 'ojo, luces'); return G.createRenderPipelineAsync({ layout, vertex: { module: m }, fragment: { module: m, targets: [{ format: HDR, blend: suma }] }, primitive: { topology } }); };
      const mL = k.modulo(k.comun + LENTE, 'ojo, lente');
      const [aPiel, aGlobo, piel, cor, lente, chispas, letra] = await Promise.all([altura('vs', 'fs', 'triangle-strip', 'greater'), altura('vsG', 'fsG', 'triangle-list', 'greater'),
        k.pinta(OJO, k.capa(...base, Lm), { n: 'ojo, piel', vs: 'vsPiel', fs: 'fsPiel', tira: true, pro: 'si' }), k.pinta(OJO, k.capa(...base, Lm), { n: 'ojo, córnea', vs: 'vsCor', fs: 'fsCor', tira: true, pro: 'si' }),
        G.createRenderPipelineAsync({ layout: k.capa(...base, Lp), vertex: { module: mL }, fragment: { module: mL, targets: [{ format: HDR }] } }), luces(CHISPA, k.capa(...base, Lb), 'triangle-strip'), luces(LETRA, k.capa(...base, Lt), 'triangle-strip')]);
      let tCol = null, gL = null, dePro = null, hecho = -1, E = estado(0, claro), viejas = [];
      const R = dado(5), N = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(6.2832 * R()), brasas = Array.from({ length: BRASAS }, () => ({ u: 0.6 + 0.8 * R(), f: [N(), N(), N() * 0.4], t: R() }));
      function pasaAltura(g0) {
        const e = G.createCommandEncoder(), q = e.beginRenderPass({ colorAttachments: [{ view: tAlt.createView({ mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store' }], depthStencilAttachment: { view: pAlt.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } });
        q.setBindGroup(0, g0); q.setBindGroup(1, gO); q.setPipeline(aGlobo); q.draw(3); q.setPipeline(aPiel); q.draw(VERTICES, FILAS); q.end(); G.queue.submit([e.finish()]); k.niveles(tAlt, 'rg16float', nA);
      }
      return [{
        prepara(f) {
          E = estado(f.t, claro); if (!rotula) E.letra = 0; const A = f.corte ? E : estado(f.tAnt, claro), [x, y, z] = E.chispa, oro = E.oro * E.titila;
          dO.set([E.cierre, A.cierre, ...E.iris, E.ambiente, E.frio, oro, E.letra, x, y, z, 95 / (4 * Math.PI * Math.PI) * oro, 1, 0.56, 0.16, f.t, 10.1, 0.17, 0, 0]); G.queue.writeBuffer(uO, 0, dO);
          // el iris con la pupila de ahora: para cada distancia al centro, qué distancia era con la pupila en reposo
          for (let i = 0, a = 0; i < 256; i++) { const X = (i / 255) * 1.2, va = (q) => q * (1 + (E.pupila - 1) * Math.exp(-((q / 0.22) ** 1.5))); while (a < 1.3 && va(a) < X) a += 0.002; dAb[i] = a; } G.queue.writeBuffer(bAb, 0, dAb);
          // [sitio, tamaño, color]: el halo, la chispa y las brasas que se quedan atrás
          dBr.set([x, y, z, 1.6, 0.9 * oro, 0.36 * oro, 0.07 * oro, 0, x, y, z, 0.028, 12 * oro, 7 * oro, 2.4 * oro, 0]);
          brasas.forEach((b, i) => { const q = E.sitio(f.t - 0.022 * (i + 1) * b.u), l = 0.016 * (i + 2) ** 0.8, c = 3.5 * (1 - i / 27) * E.oro; dBr.set([q[0] + b.f[0] * l, q[1] + b.f[1] * l - 0.01 * i, q[2] + b.f[2] * l, 0.009 + 0.006 * b.t, c, 0.6 * c, 0.22 * c, 0], (i + 2) * 8); }); G.queue.writeBuffer(bBr, 0, dBr);
          if (E.cierre !== hecho) { hecho = E.cierre; pasaAltura(f.gBase); }
          f.luz.sol = [0, 0, 1];
        },
        acaba(e, f) {
          if (dePro !== f.prof) { dePro = f.prof; if (tCol) viejas.push(tCol); tCol = G.createTexture({ size: [f.w, f.h], format: HDR, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING }); gL = k.grupo(Lp, [tCol, f.prof]); } else while (viejas.length) viejas.pop().destroy();
          const pon = (q) => { q.setBindGroup(0, f.gBase); q.setBindGroup(1, gO); };
          { const q = e.beginRenderPass({ colorAttachments: [tCol, f.mov].map((t) => ({ view: t.createView(), loadOp: 'clear', storeOp: 'store' })), depthStencilAttachment: { view: f.prof.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...f.mide('agua') }); pon(q); q.setBindGroup(2, gM); q.setPipeline(cor); q.draw(522, 190); q.setPipeline(piel); q.draw(VERTICES, FILAS); q.end(); f.cuenta(VERTICES * FILAS); }
          { const q = e.beginRenderPass({ colorAttachments: [{ view: f.color.createView(), loadOp: 'clear', storeOp: 'store' }], ...f.mide('puntos') }); pon(q); q.setBindGroup(2, gL); q.setPipeline(lente); q.draw(3);
            if (E.oro > 0) { q.setBindGroup(2, gB); q.setPipeline(chispas); q.draw(4, BRASAS + 2); } if (E.letra > 0) { q.setBindGroup(2, gT); q.setPipeline(letra); q.draw(4); } q.end(); }
        },
        fuera() { tCol?.destroy(); viejas.forEach((t) => t.destroy()); },
      }];
    },
  };
}
