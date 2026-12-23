/** Descarga contando los bytes, y dice qué fichero falta en vez de fallar más tarde. */
export async function baja(url, cuenta = () => {}) {
  const r = await fetch(url), f = url.split('/').pop();
  if (!r.ok) throw new Error(`No se pudo leer ${f} (${r.status})`);
  if ((r.headers.get('content-type') || '').includes('text/html')) throw new Error(`Falta el fichero ${f}`);
  cuenta(0, +r.headers.get('content-length') || 0);
  const l = r.body.getReader(), p = []; let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); n += value.length; cuenta(value.length); }
  const b = new Uint8Array(n); n = 0; for (const x of p) { b.set(x, n); n += x.length; } return b;
}
