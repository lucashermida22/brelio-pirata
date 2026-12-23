// Graba la escena de «Convocados» fotograma a fotograma, sin prisa y a la máxima calidad:  /?graba=0-540
//   Pinta a 3840×2160, varias pasadas por fotograma, y manda cada uno a tools/sirve.mjs, que lo guarda. Al encoger a 1920×1080 salen los bordes limpios.
//   Otros ajustes: lado=3840x2160, pasadas=4, lejos=600 y sombras=4096 (los dos últimos los lee volar.js). Los que ya están guardados no se repiten.
const FPS = 30
export async function graba(V, Q, lienzo) {
  const di = s => { document.title = s; console.log(s) }, [ini, fin] = Q.get('graba').split('-').map(Number), [w, h] = (Q.get('lado') || '3840x2160').split('x').map(Number), pasadas = +(Q.get('pasadas') || 4)
  Object.assign(lienzo.style, { width: `${w}px`, height: `${h}px` })
  const P = await fetch(`${V.base}plano-2.json`).then(r => r.json()), K = await V.convocados(V, P), cortes = K.cortes.map(c => Math.round(c * FPS)), mundo = i => P.tramos.find(q => i / FPS >= q.desde - 1e-6 && i / FPS < q.hasta - 1e-6).mundo
  const espera = async () => { for (; ;) { V.reparte(); if (V.listo()) return; await new Promise(r => setTimeout(r, 50)) } }, pon = async (i, n) => { const t = i / FPS + 1e-4; K.pon(t); await espera(); for (let k = 0; k < n; k++) { K.pon(t); V.pinta(20 + t) } }
  const hechos = new Set(await fetch('fotogramas/').then(r => r.json())); let ant = -9; const t0 = performance.now(); let n = 0
  for (let i = ini; i < fin; i++) {
    const nombre = `${String(i).padStart(4, '0')}.jpg`; if (hechos.has(nombre)) continue
    const corte = cortes.filter(c => c <= i).pop(); if (corte === i || ant !== i - 1) { V.ve({ desde: V.C.p, hacia: [0, 0, 0], f: 60, dim: mundo(i) }); for (let k = Math.max(corte, i - 8); k < i; k++) await pon(k, 1); if (corte === i) await pon(i, 12) }
    await pon(i, pasadas); const foto = await new Promise(r => lienzo.toBlob(r, 'image/jpeg', .97)), r = await fetch(`fotogramas/${nombre}`, { method: 'POST', body: foto }); if (!r.ok) throw Error(`No se ha guardado ${nombre}`)
    ant = i; n++; di(`Grabado ${i + 1 - ini} de ${fin - ini} · ${((performance.now() - t0) / n / 1000).toFixed(1)} s cada uno`)
  }
  di(`Terminado: ${fin - ini} fotogramas`)
}
