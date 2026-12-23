// Cuerpos con volumen: cada titán es un puñado de cápsulas pegadas a sus huesos y cada jugador, unas bolas. Con esto nadie
// atraviesa a nadie, los pies y las espaldas apoyan en el suelo y la cámara no se mete dentro de una cabeza.
//   sacar(p, H, r)            empuja el punto p fuera del titán H (r = radio de quien está en p); devuelve cuánto lo ha movido
//   sacarDeTodos(p, L, r)     lo mismo contra una lista
//   apoya(b, y)               sube al jugador lo justo para que ninguna parte quede por debajo de y
//   suelo(x, z)               altura del suelo fijo: adarve, calle o llanura
//   casas                 (casas.js) edificios y muralla como cajas: asignar CU.casas = W.casas para que cuenten
//   auditoria(...)            lista de errores de un fotograma (para tools/choques.cjs)
const CAPS = [['head', [0, .13, .0], [0, .02, .03], .115, .10], ['neck', [0, .08, 0], [0, 0, 0], .06, .07], ['chest', [0, .16, 0], [0, 0, 0], .13, .15], ['spine', [0, .1, 0], [0, -.05, 0], .14, .14], ['hips', [0, .05, 0], [0, -.05, 0], .14, .14],
  ['uaL', 'faL', null, .055, .045], ['uaR', 'faR', null, .055, .045], ['faL', 'haL', null, .045, .035], ['faR', 'haR', null, .045, .035], ['haL', [.03, -.01, 0], [.15, -.02, 0], .04, .035], ['haR', [-.03, -.01, 0], [-.15, -.02, 0], .04, .035],
  ['thL', 'shL', null, .085, .06], ['thR', 'shR', null, .085, .06], ['shL', 'ftL', null, .06, .045], ['shR', 'ftR', null, .06, .045]];
// la Bestia tiene su propia hechura: hocico y cuernos, espalda ancha y brazos de poste. Quien traiga H.caps usa esa lista
export const CAPS_BESTIA = [['head', [0, .20, -.02], [0, .16, .04], .14, .125], ['head', [0, .09, .06], [0, .05, .10], .085, .06], ['head', [.10, .275, 0], [.26, .33, -.04], .045, .04], ['head', [-.10, .275, 0], [-.26, .33, -.04], .045, .04], ['head', [.27, .36, -.04], [.23, .55, .09], .036, .012], ['head', [-.27, .36, -.04], [-.23, .55, .09], .036, .012], ['neck', [0, .1, -.03], [0, 0, -.05], .16, .17], ['chest', [0, .14, -.04], [0, -.02, -.04], .185, .185], ['spine', [0, .1, 0], [0, -.05, 0], .15, .15], ['hips', [0, .05, 0], [0, -.08, 0], .14, .15],
  ['uaL', 'faL', null, .11, .09], ['uaR', 'faR', null, .11, .09], ['faL', 'haL', null, .085, .075], ['faR', 'haR', null, .085, .075], ['haL', [0, -.02, .01], [.2, -.03, .02], .065, .05], ['haR', [0, -.02, .01], [-.2, -.03, .02], .065, .05],
  ['thL', 'shL', null, .12, .1], ['thR', 'shR', null, .12, .1], ['shL', 'ftL', null, .08, .06], ['shR', 'ftR', null, .08, .06], ['ftL', [0, -.04, 0], [0, -.05, .13], .05, .045], ['ftR', [0, -.04, 0], [0, -.05, .13], .05, .045]];
export function makeCuerpos(T) {
  const v = () => new T.Vector3(), a = v(), b_ = v(), d = v(), q = v(), m = v();
  // extremos de una cápsula en el mundo (las matrices tienen que estar al día)
  const lado = (H, c, A, B) => { const X = H.bones[c[0]]; if (!X) return false; if (typeof c[1] === 'string') { const Y = H.bones[c[1]]; if (!Y) return false; A.setFromMatrixPosition(X.matrixWorld); B.setFromMatrixPosition(Y.matrixWorld); } else { A.set(...c[1]).applyMatrix4(X.matrixWorld); B.set(...c[2]).applyMatrix4(X.matrixWorld); } return true; };
  const hondo = (p, H, r = 0, fuera = null, partes = null) => { let peor = 0; const s = H.root.scale.x; for (const c of H.caps || CAPS) { if (partes && !partes.includes(c[0])) continue; if (!lado(H, c, a, b_)) continue; d.subVectors(b_, a); const k = Math.max(0, Math.min(1, q.subVectors(p, a).dot(d) / Math.max(1e-9, d.lengthSq()))), R = (c[3] + (c[4] - c[3]) * k) * s + r; q.copy(a).addScaledVector(d, k); const l = q.distanceTo(p); if (R - l > peor) { peor = R - l; if (fuera) { fuera.subVectors(p, q); if (l < 1e-4) fuera.set(0, 1, 0); else fuera.multiplyScalar(1 / l); } } } return peor; };
  const sacar = (p, H, r = 0, partes = null) => { let tot = 0; for (let i = 0; i < 4; i++) { const h = hondo(p, H, r, m, partes); if (h <= 1e-3) break; p.addScaledVector(m, h + 1e-3); tot += h; } return tot; };
  const sacarDeTodos = (p, L, r = 0) => { let t = 0; for (const H of L) if (H.root.visible) t += sacar(p, H, r); return t; };
  // con la postura ya puesta: cabeza, pecho y cadera fuera de todos, moviendo el cuerpo entero
  const l0 = v(), l1 = v(), libre = (b, L) => { const s = b.root.scale.x; for (let i = 0; i < 3; i++) { let m = 0; b.root.updateMatrixWorld(true); for (const n of ['head', 'chest', 'hips']) { l0.setFromMatrixPosition(b.bones[n].matrixWorld); l1.copy(l0); m += sacarDeTodos(l1, L, .17 * s); b.root.position.add(l1.sub(l0)); b.root.updateMatrixWorld(true); } if (m < .02) break; } };
  const suelo = (x, z) => (Math.abs(z) < 4.9 ? 0 : -30);
  const BOLAS = [['head', [0, .15, .02], .17], ['chest', [0, .1, 0], .15], ['hips', [0, 0, 0], .15], ['haL', [.05, 0, 0], .05], ['haR', [-.05, 0, 0], .05], ['shL', [0, 0, 0], .06], ['shR', [0, 0, 0], .06], ['ftL', [0, -.03, .05], .055], ['ftR', [0, -.03, .05], .055]];
  const bajo = (b) => { let y = 1e9; const s = b.root.scale.x; for (const [n, o, r] of BOLAS) { a.set(...o).applyMatrix4(b.bones[n].matrixWorld); y = Math.min(y, a.y - r * s); } return y; };
  const apoya = (b, y = 0) => { b.root.updateMatrixWorld(true); const f = y - bajo(b); if (f > 0) { b.root.position.y += f; b.root.updateMatrixWorld(true); } return f; };
  const p1 = v(), p2 = v(), p3 = v(), ant = new Map(); let camA = null, casas = null;
  function auditoria(t, { B, titanes, cam }) {
    const E = [], vis = B.filter((b) => b.root.visible), ti = titanes.filter((H) => H.root.visible), mal = (tipo, quien, n) => E.push([tipo, quien, +(+n).toFixed(2)]);
    B.forEach((b) => b.root.updateMatrixWorld(true)); ti.forEach((H) => H.root.updateMatrixWorld(true)); const corte = !camA || camA.distanceTo(cam.position) > 6; camA = (camA || v()).copy(cam.position);
    vis.forEach((b) => { const s = b.root.scale.x; for (const n of ['head', 'chest', 'hips']) { p1.setFromMatrixPosition(b.bones[n].matrixWorld); if (!Number.isFinite(p1.x + p1.y + p1.z)) { mal('nan', b.id, 0); break; } if (b.agarrado) continue; for (const H of ti) { const h = hondo(p1, H, .1 * s); if (h > .12 * s + .05) { mal('dentro-de-titan', b.id + '>' + (H.key || H.id), h); break; } } }
      if (casas && !b.agarrado) for (const n of ['head', 'chest', 'hips', 'shL', 'shR']) { p1.setFromMatrixPosition(b.bones[n].matrixWorld); const h = casas.hondo(p1, 0); if (h > .12 * s) { mal('dentro-de-casa', b.id, h); break; } }
      p1.setFromMatrixPosition(b.bones.hips.matrixWorld); const y = suelo(p1.x, p1.z), h = y - bajo(b); if (h > .09 * s && p1.y > y - 6) mal('enterrado', b.id, h);
      const o = ant.get(b); if (o && !corte && o.t < t && t - o.t < .12) { const l = o.p.distanceTo(p1); if (l / (t - o.t) > 260) mal('salto', b.id, l); } ant.set(b, { p: p1.clone(), t });
      if (b.hoja) b.blades.forEach((m) => { if (!m.visible || m.scale.z < .5) return; const g = m.geometry.boundingBox, z = g.max.z > -g.min.z ? g.max.z : g.min.z; m.updateWorldMatrix(true, false); vis.forEach((c) => { let h = 0; for (let k = .25; k < 1.01; k += .125) h = Math.max(h, hondo(p2.set(0, 0, z * k).applyMatrix4(m.matrixWorld), c, 0, null, ['head', 'chest', 'spine', 'hips'])); if (h > .035) mal('hoja-en-cuerpo', b.id + '>' + c.id, h); }); });
      vis.forEach((c) => { if (c.id <= b.id) return; p2.setFromMatrixPosition(c.bones.hips.matrixWorld); const l = p1.distanceTo(p2); if (l < .34 * s) mal('jugadores-juntos', b.id + '+' + c.id, l); }); });
    ti.forEach((H, i) => { p1.setFromMatrixPosition(H.bones.chest.matrixWorld); if (!Number.isFinite(p1.x)) mal('nan-titan', H.key || H.id, 0); ti.slice(i + 1).forEach((G) => { p2.setFromMatrixPosition(G.bones.chest.matrixWorld); const l = p1.distanceTo(p2), R = .24 * (H.root.scale.x + G.root.scale.x) / 2 * 1; if (l < R) mal('titanes-solapados', (H.id ?? H.key) + '+' + (G.id ?? G.key), R - l); }); const h = hondo(cam.position, H, .12); if (h > 0 && !H.camaraDentro) mal('camara-en-titan', H.key || H.id, h); });
    if (casas) { ti.forEach((H) => { const sc = H.root.scale.x; for (const c of CAPS) { if (!lado(H, c, a, b_)) continue; const mano = c[0] === 'haL' || c[0] === 'haR' || c[0] === 'faL' || c[0] === 'faR'; let m = 0; for (const k of [0, .5, 1]) { p3.lerpVectors(a, b_, k); if (casas.roto(p3, 1.3) || (Math.abs(p3.z) < 6 && mano && p3.y > -3)) continue; m = Math.max(m, casas.hondo(p3, 0)); } if (m > .06 * sc) { mal('titan-en-casa', (H.key || H.id) + ':' + c[0], m); break; } } }); const h = casas.hondo(cam.position, .12); if (h > 0) mal('camara-en-casa', '', h); }
    if (cam.position.y < suelo(cam.position.x, cam.position.z) + .05) mal('camara-bajo-suelo', '', cam.position.y);
    return E; }
  return { set casas(c) { casas = c; }, get casas() { return casas; }, hondo, sacar, sacarDeTodos, libre, apoya, bajo, suelo, auditoria, CAPS };
}
