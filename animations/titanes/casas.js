// La ciudad como volumen: casas, torres, iglesia y muralla son cajas (con su tejado a dos aguas) contra las que se puede
// chocar, apoyarse o clavar un gancho. Las roturas son esferas (`hoyos`): el shader de las casas borra lo que cae dentro
// y hunde y sacude lo de alrededor; aquí sirven para que un hueco deje de contar como pared.
//   techo(x, z)          altura del tejado (o la azotea) más alto en ese punto, o null si es calle
//   hondo(p, r, fuera)   cuánto está metido p en un edificio (0 = nada); `fuera` recibe la salida más corta
//   sacar(p, r)          lo empuja fuera
//   ancla(p, dir, lado)  punto de una fachada por delante y a ese lado (1 = izquierda), bajo el alero, donde clavar el cable
export function makeCasas(T, L, GROUND) {
  const v = () => new T.Vector3(), V = [], q = v(), n = v(); let hoyos = [];
  const mete = (x, z, ry, w, d, y1, rh = 0, y0 = GROUND, tipo = 'casa') => V.push({ x, z, c: Math.cos(ry), s: Math.sin(ry), w, d, y0, y1, rh, tipo, R: Math.hypot(w, d) });
  L.casas.forEach((h) => mete(h.x, h.z, h.ry, 4.08, 4.32, GROUND + h.HT * h.sy, h.rh * h.sy)); L.cajas.forEach((c) => mete(...c));
  const loc = (h, x, z, o) => { const a = x - h.x, b = z - h.z; o.x = a * h.c - b * h.s; o.z = a * h.s + b * h.c; return o; }, tope = (h, lz) => h.y1 + h.rh * Math.max(0, 1 - Math.abs(lz) / h.d), roto = (p, m = 1) => hoyos.some((o) => { const k = (o.r * 1.12 + .8) * m; return ((p.x - o.p.x) ** 2 + ((p.y - o.p.y) * .6) ** 2 + (p.z - o.p.z) ** 2) < k * k; });
  const C = { V, set hoyos(l) { hoyos = l; }, get hoyos() { return hoyos; }, roto,
    techo(x, z, m = .25) { let y = null; for (const h of V) { if (Math.abs(x - h.x) > h.R + m || Math.abs(z - h.z) > h.R + m) continue; loc(h, x, z, q); if (Math.abs(q.x) > h.w + m || Math.abs(q.z) > h.d + m) continue; const t = tope(h, q.z) + (h.rh ? .3 : 0); if (y === null || t > y) y = t; } return y; },
    hondo(p, r = 0, fuera = null) { let peor = 0; for (const h of V) { if (Math.abs(p.x - h.x) > h.R + r || Math.abs(p.z - h.z) > h.R + r || p.y < h.y0 - r) continue; loc(h, p.x, p.z, q); const ax = h.w + r - Math.abs(q.x), az = h.d + r - Math.abs(q.z), cs = h.rh ? h.d / Math.hypot(h.d, h.rh) : 1, ay = (tope(h, q.z) - p.y) * cs + r; if (ax <= 0 || az <= 0 || ay <= 0) continue; const m = Math.min(ax, az, ay); if (m <= peor || (h.tipo === 'casa' && roto(p))) continue; peor = m; if (fuera) { if (m === ay) { const k = h.rh ? h.rh / h.d * Math.sign(q.z) : 0; n.set(0, 1, k).normalize(); } else if (m === ax) n.set(Math.sign(q.x) || 1, 0, 0); else n.set(0, 0, Math.sign(q.z) || 1); fuera.set(n.x * h.c + n.z * h.s, n.y, -n.x * h.s + n.z * h.c); } } return peor; },
    sacar(p, r = 0) { let t = 0; const f = v(); for (let i = 0; i < 5; i++) { const h = C.hondo(p, r, f); if (h < 1e-3) break; p.addScaledVector(f, h + .004); t += h; } return t; },
    ancla(p, dir, lado = 1) { let best = null, c0 = 1e9; const ix = dir.z * lado, iz = -dir.x * lado; for (const h of V) { if (h.tipo === 'muralla') continue; const a = h.x - p.x, b = h.z - p.z, f = a * dir.x + b * dir.z, l = a * ix + b * iz; if (f < 4 || f > 34 || l < 3 || l > 26) continue; const c = Math.abs(f - 15) + l * 1.5; if (c < c0) { c0 = c; best = h; } } if (!best) return null; const h = best, o = v(); loc(h, p.x + dir.x * 12, p.z + dir.z * 12, q); const cx = Math.max(-h.w + .5, Math.min(h.w - .5, q.x)), cz = Math.max(-h.d, Math.min(h.d, q.z)); let x = cx, z = cz; if (Math.abs(cz) < h.d && Math.abs(q.x) > h.w) x = Math.sign(q.x) * h.w; o.set(h.x + x * h.c + z * h.s, h.y1 - 1.3, h.z - x * h.s + z * h.c); return o; } };
  return C;
}
