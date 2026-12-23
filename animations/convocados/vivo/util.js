export const pinza = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const crea = (que, clase, dentro) => { const e = document.createElement(que); if (clase) e.className = clase; if (dentro) dentro.append(e); return e; };
