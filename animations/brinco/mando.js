// Teclado y dedos. Se lee con mando.lee() en cada paso; quien usa esto llama a fuera() al acabar.
const TECLAS = { KeyW: 'w', ArrowUp: 'w', KeyA: 'a', ArrowLeft: 'a', KeyS: 's', ArrowDown: 's', KeyD: 'd', ArrowRight: 'd', Space: 'e' };
export function creaMando(donde, { alPrimero = () => {}, alSalir = () => {}, alRepetir = () => {} } = {}) {
  const on = {}, corta = new AbortController(), o = { signal: corta.signal, capture: true }; let palo = null, dedo = null, primero = true;
  const toca = () => { if (primero) { primero = false; alPrimero(); } }, suelta = () => { for (const k in on) on[k] = false; palo = dedo = null; };
  addEventListener('keydown', (ev) => { if (ev.metaKey || ev.ctrlKey || ev.altKey) return; if (ev.code === 'Escape') return alSalir(); if (ev.code === 'KeyR') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) alRepetir(); return; } const k = TECLAS[ev.code]; if (!k) return; ev.preventDefault(); ev.stopPropagation(); on[k] = true; toca(); }, o);
  addEventListener('keyup', (ev) => { const k = TECLAS[ev.code]; if (k) on[k] = false; }, o); addEventListener('blur', suelta, o); document.addEventListener('visibilitychange', () => { if (document.hidden) suelta(); }, o);
  donde.style.touchAction = 'none';
  donde.addEventListener('pointerdown', (ev) => { toca(); if (ev.pointerType === 'mouse') return; if (ev.clientX < innerWidth / 2 && !palo) palo = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: 0, z: 0 }; else dedo = ev.pointerId; }, o);
  donde.addEventListener('pointermove', (ev) => { if (palo?.id !== ev.pointerId) return; const q = (a) => { const v = Math.max(-1, Math.min(1, a / 55)); return Math.abs(v) < 0.15 ? 0 : v; }; palo.x = q(ev.clientX - palo.x0); palo.z = q(palo.y0 - ev.clientY); }, o);
  for (const t of ['pointerup', 'pointercancel']) donde.addEventListener(t, (ev) => { if (palo?.id === ev.pointerId) palo = null; if (dedo === ev.pointerId) dedo = null; }, o);
  return { lee: () => ({ x: palo ? palo.x : (on.d ? 1 : 0) - (on.a ? 1 : 0), z: palo ? palo.z : (on.w ? 1 : 0) - (on.s ? 1 : 0), salta: !!on.e || dedo !== null }), fuera: () => corta.abort() };
}
