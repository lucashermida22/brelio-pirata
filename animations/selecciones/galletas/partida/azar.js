/** Azar con semilla: la misma semilla da siempre la misma partida, y así se puede probar. */
export function creaAzar(semilla = 1) {
  let s = semilla >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.de = (L) => L[Math.floor(r() * L.length)];
  r.peso = (L, p) => { let k = r() * L.reduce((n, x) => n + p(x), 0); for (const x of L) if ((k -= p(x)) < 0) return x; return L[L.length - 1]; };
  return r;
}
