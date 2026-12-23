// Teclado y dedos. Se lee con mando.lee() en cada paso, y no se pierde nada entre dos lecturas: ni un toque muy corto ni soltar y volver a pulsar deprisa.
// Con A y D a la vez manda la última, que es como se cambia de lado corriendo; quien usa esto llama a fuera() al acabar.
const TECLAS = { KeyW: 'w', ArrowUp: 'w', KeyA: 'a', ArrowLeft: 'a', KeyS: 's', ArrowDown: 's', KeyD: 'd', ArrowRight: 'd', Space: 'e', ShiftLeft: 's', ShiftRight: 's' };
export function creaMando(donde, { alPrimero = () => {}, alSalir = () => {}, alRepetir = () => {}, alPausar = () => {}, alRitmo = () => {} } = {}) {
  const on = {}, corta = new AbortController(), o = { signal: corta.signal, capture: true }; let palo = null, dedo = null, primero = true, ultima = 0, toque = false, corte = false, vista = false;
  const toca = () => { if (primero) { primero = false; alPrimero(); } }, suelta = () => { toque = corte = false; for (const k in on) on[k] = false; palo = dedo = null; };
  addEventListener('keydown', (ev) => { if (ev.metaKey || ev.ctrlKey || ev.altKey) return; if (ev.code === 'Escape') return alSalir(); if (ev.code === 'KeyR') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) alRepetir(); return; } if (ev.code === 'KeyP' || ev.code === 'KeyV') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) (ev.code === 'KeyP' ? alPausar : alRitmo)(); return; } const k = TECLAS[ev.code]; if (!k) return; ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) { if (k === 'e' || k === 'w') toque = true; if (k === 'a' || k === 'd') ultima = k === 'd' ? 1 : -1; } on[k] = true; toca(); }, o);
  addEventListener('keyup', (ev) => { const k = TECLAS[ev.code]; if (!k) return; on[k] = false; if (k === 'e' || k === 'w') corte = true; }, o); addEventListener('blur', suelta, o); document.addEventListener('visibilitychange', () => { if (document.hidden) suelta(); }, o);
  donde.style.touchAction = 'none';
  donde.addEventListener('pointerdown', (ev) => { toca(); if (ev.pointerType === 'mouse') return; if (ev.clientX < innerWidth / 2 && !palo) palo = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: 0, z: 0 }; else { dedo = ev.pointerId; toque = true; } }, o);
  donde.addEventListener('pointermove', (ev) => { if (palo?.id !== ev.pointerId) return; const q = (a) => { const v = Math.max(-1, Math.min(1, a / 55)); return Math.abs(v) < 0.15 ? 0 : v; }; palo.x = q(ev.clientX - palo.x0); palo.z = q(palo.y0 - ev.clientY); }, o);
  for (const t of ['pointerup', 'pointercancel']) donde.addEventListener(t, (ev) => { if (palo?.id === ev.pointerId) palo = null; if (dedo === ev.pointerId) { dedo = null; corte = true; } }, o);
  const lado = () => (palo ? palo.x : on.a && on.d ? ultima : (on.d ? 1 : 0) - (on.a ? 1 : 0));
  // salta: ESPACIO, W, flecha arriba o el dedo. Si se soltó y se volvió a pulsar desde la última lectura, pasa una lectura suelto para que cuente como otra pulsación
  function pulsa() { const hay = !!on.e || !!on.w || dedo !== null, otra = vista && corte && toque; corte = false; if (otra) return (vista = false); const q = hay || toque; toque = false; return (vista = q); }
  return { lee: () => { const q = pulsa(); return { x: lado(), z: palo ? palo.z : (on.w ? 1 : 0) - (on.s ? 1 : 0), salta: q }; }, fuera: () => corta.abort() };
}
