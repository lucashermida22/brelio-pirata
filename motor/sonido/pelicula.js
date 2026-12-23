// Una escena con guion sobre el motor de sonido. Todo sale del segundo t, así que se puede saltar a cualquier instante, y se programa por delante: un tirón de la imagen no se oye.
//   const son = await creaPelicula({ motor, guion, reloj, margen });
//   guion = { dur, fuentes: { rugido: { grupo, ref, ... } }, donde(t) → { camara: { pos, target }, zona: { valle: 1 }, rugido: { pos, tapa, vol }, ... }, toques: [...], cortes: [segundos en que la cámara salta], silencios: [[de, a]] }
//   silencios: ahí no suena nada, ni las colas ni el eco. Baja en 0,12 s hasta «de» y vuelve de golpe en «a»
//   toque = { t, fuente, toma, golpe, vel, vol, bucle, dura, azar, clavado, curva(t), ritmo(t) }
//     golpe: segundo de la toma que cae en t · clavado: se adelanta lo que tarda en llegar, para que se oiga justo en t · curva: volumen que cambia (1 = normal) · ritmo: velocidad que cambia
// Lo que devuelve se usa igual que crearPista: listo · entra · paso(u) en cada fotograma · oye · ve · sal · dispose. La imagen va detrás de lo que se oye.
//   vive: [de, a] en una fuente: solo existe alrededor de esos segundos (lo pone montaje.js, que une varios mundos en una película)
// reloj = { latencia, freno, sonando } del reloj de la app, si lo hay. Con OfflineAudioContext: son.entero() lo programa todo.
const PASO = 1 / 40;

export async function creaPelicula({ motor: M, guion, reloj = {}, margen = .6 }) {
  const ac = M.ac, lat = reloj.latencia ? reloj.latencia(ac) : () => Math.min(.6, ac.outputLatency || ac.baseLatency || 0), toques = [...guion.toques].sort((a, b) => a.t - b.t), cortes = guion.cortes || []; let F = null, vivos = [], t0 = 0, hecho = 0, ult = -9, dentro = false, todo = false, mano = 0, inicio = 0, hechos = new Set(), quien = guion.donde, espera = margen;
  const suelta = (f) => { const n = ac.currentTime; for (const x of Object.values(f)) { x.entra.gain.cancelScheduledValues(n); x.entra.gain.setTargetAtTime(0, n, .012); } setTimeout(() => Object.values(f).forEach((x) => x.quita()), 90); };

  // los silencios se programan enteros al arrancar, sobre la salida de la mesa (que va 5 ms por detrás)
  function silencia(t) {
    const g = M.fin?.gain; if (!g) return; const n = ac.currentTime, L = guion.silencios || [], M_ = .005, B = .12; g.cancelScheduledValues(n); g.setValueAtTime(L.some(([a, b]) => t >= a && t < b) ? 0 : 1, n);
    for (const [a, b] of L) { if (b <= t) continue; if (a > t) { g.setValueAtTime(1, Math.max(n, t0 + a - B + M_)); g.linearRampToValueAtTime(0, t0 + a + M_); } g.setValueAtTime(0, Math.max(n, t0 + b - .003 + M_)); g.linearRampToValueAtTime(1, t0 + b - .001 + M_); }
  }

  // cada arranque estrena fuentes: así no queda nada programado de antes
  function arranca(t) {
    if (F) suelta(F); F = {}; vivos = []; hechos = new Set(); const n = ac.currentTime; ult = n; t0 = n + .02 - t; inicio = hecho = t; estrena(); silencia(t); coloca(t, false); prepara();
  }
  // las que tienen vida propia nacen cuando hacen falta, y se quitan al acabar: así los mundos que no se oyen no cuestan
  const estrena = () => { for (const [k, o] of Object.entries(guion.fuentes)) if (!o.vive) F[k] = M.fuente(o); }, hay = (k) => (F[k] ??= M.fuente(guion.fuentes[k]));
  const asoma = (d) => { for (const k in d) if (guion.fuentes[k]?.vive && !F[k] && d[k].vol !== 0) hay(k); };
  // zona: cuánto estamos en cada sitio. Una fuente con zona solo suena allí; en el eco manda el motor
  function coloca(t, rampa) {
    const d = quien(t), en = t0 + t; asoma(d); M.oyente(d.camara, en, rampa); if (d.zona) M.zona(d.zona, en, rampa);
    for (const k in F) { const z = F[k].o.zona, p = d[k]; if (p || (z && d.zona)) F[k].pon(z && d.zona ? { ...p, vol: (p?.vol ?? 1) * Math.sqrt(d.zona[z] ?? 0) } : p, en, rampa); }
  }
  // un corte de cámara: hasta 6 ms antes, lo de antes; después, lo nuevo de golpe
  function corta(c, de) { const a = Math.max(c - .012, de + 1e-4); coloca(a, true); asoma(quien(c + 1e-4)); for (const k in F) F[k].corta(t0 + Math.max(c - .006, a + .002)); coloca(c + 1e-4, false); }
  const avance = (q, a, b) => { if (!q.ritmo) return b - a; let s = 0; const n = Math.max(1, Math.ceil((b - a) * 40)), h = (b - a) / n; for (let i = 0; i < n; i++) s += q.ritmo(a + (i + .5) * h) * h; return s; };
  function nace(q, ahora) {
    const vive = guion.fuentes[q.fuente].vive; if (vive && ahora >= vive[1]) return; const b = M.saca(q.toma); if (!b) return; const f = hay(q.fuente), vel = q.vel ?? 1; let t = q.t - (q.golpe ?? 0) / vel; if (q.clavado) { const p = quien(q.t); if (p[q.fuente]) t -= Math.hypot(...p[q.fuente].pos.map((x, i) => x - p.camara.pos[i])) / 343 * (f.o.retraso ?? 1); }
    const tarde = Math.max(0, ahora - t), desde = avance(q, t, t + tarde) * vel; if (!q.bucle && desde > 0 && desde >= b.duration - .01) return; const dura = Math.min(q.dura || Infinity, vive ? vive[1] + .05 - t : Infinity); if (tarde >= dura) return;
    const v = f.toca(b, { en: t0 + t + tarde, desde, vel, vol: q.vol, bucle: q.bucle, dura: dura < Infinity ? dura - tarde : 0, azar: q.azar, entra: tarde ? .02 : q.entra, sale: q.sale }); if (v && (q.curva || q.ritmo)) {
      v.q = q; v.fin = vive?.[1] + .1; v.nace = t + tarde; if (q.curva) { v.c = ac.createGain(); v.g.disconnect(); v.g.connect(v.c).connect(f.entra); v.c.gain.setValueAtTime(q.curva(v.nace), t0 + v.nace); } if (q.ritmo) v.s.playbackRate.setValueAtTime(Math.max(.01, v.k * q.ritmo(v.nace)), t0 + v.nace); vivos.push(v);
    }
  }
  function prepara(hasta) {
    if (!F) return; const ya = ac.currentTime - t0; if (hecho < ya - .001) { if (cortes.some((x) => x > hecho && x <= ya + .02)) return arranca(ya + .02); /* un atasco se ha comido un corte: se empieza de nuevo en el sitio nuevo */ hecho = ya + .005; coloca(hecho, true); } hasta = Math.min(guion.dur, hasta ?? ya + espera);
    for (const q of toques) if (!hechos.has(q) && q.t - (q.golpe ?? 0) / (q.vel ?? 1) - 1 < hasta) { hechos.add(q); nace(q, Math.max(ya + .003, inicio)); }
    if (!todo) for (const k in F) if (F[k].o.vive && ya > F[k].o.vive[1] + .2) { F[k].quita(); delete F[k]; } vivos = vivos.filter((v) => !v.fin || v.fin > hecho);
    while (hecho < hasta - 1e-6) { const de = hecho; hecho = Math.min(guion.dur, hecho + PASO); const c = cortes.find((x) => x > de && x <= hecho + .014); if (c) { hecho = Math.max(hecho, c + 1e-3); corta(c, de); } coloca(hecho, true); for (const v of vivos) { if (hecho <= v.nace) continue; if (v.c) v.c.gain.linearRampToValueAtTime(v.q.curva(hecho), t0 + hecho); if (v.q.ritmo) v.s.playbackRate.linearRampToValueAtTime(Math.max(.01, v.k * v.q.ritmo(hecho)), t0 + hecho); } }
  }
  const anda = () => dentro && ac.state === 'running', oye = () => (anda() && F ? ac.currentTime - lat() - t0 : null), ve = (u) => { if (anda()) arranca(Math.max(0, u + lat())); }, calla = () => { if (F) suelta(F); F = null; };
  const cama = { duerme() { ac.suspend?.().catch(() => {}); }, despierta() { if (dentro) ac.resume().catch(() => {}); } }; reloj.sonando?.add(cama);
  return {
    listo: Promise.resolve(), oye, ve, motor: M,
    entra() { calla(); dentro = true; ult = -9; if (ac.state === 'suspended') ac.resume().catch(() => {}); clearInterval(mano); mano = setInterval(() => { if (anda()) prepara(); }, 60); },
    paso(u) { if (!anda() || reloj.freno?.puesto) return; if (!F) { if (u < guion.dur) arranca(u > .05 ? u + lat() : u); return; } if (Math.abs(ac.currentTime - lat() - t0 - u) > .5 && ac.currentTime - ult > .5 && u < guion.dur) ve(u); prepara(); },
    // mover los oídos (o cualquier cosa) a mano en vez de por el guion; null vuelve al guion. Con poco margen se nota al momento
    manda(f) { quien = f || guion.donde; espera = f ? .12 : margen; if (anda() && F) ve(oye() ?? 0); },
    entero() { dentro = todo = true; F = {}; inicio = hecho = t0 = 0; ult = 0; estrena(); silencia(0); coloca(0, false); prepara(guion.dur); },
    sal() { dentro = false; clearInterval(mano); calla(); }, dispose() { dentro = false; clearInterval(mano); reloj.sonando?.delete(cama); calla(); setTimeout(() => M.fuera(), 120); },
  };
}
