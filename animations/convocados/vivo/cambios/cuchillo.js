// De Jordi a la arena: el cuchillo cruza el cuadro de lado a lado y, detrás del filo, ya es la arena.
// El corte lo hace la escena de Jordi, que deja transparente lo que el filo va soltando (jordi/escena.js, tajo). Aquí solo se pone la arena debajo.
export const glsl = `
float hay(vec2 p) { p.y = (p.y - .5) * aA / aC + .5; return abs(p.y - .5) > .5 ? 1. : texture(A, p).a; }
vec4 mezcla(vec2 u, float x) { return opaco(mix(vB(u), vA(u), hay(u))); }`;
