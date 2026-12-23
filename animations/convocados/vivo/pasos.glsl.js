// Las transiciones de la película, una por corte. Cada una tiene dos mitades y se escribe como dos funciones de GLSL:
//   vec4 antes(vec2 u, float x)   hasta el corte: x va de 0 a 1. Solo existe A, la escena que sale, viva
//   vec4 tras(vec2 u, float x)    desde el corte: B, la que entra, ya viva; A se queda en su último fotograma
// En el corte justo hay que tapar la pantalla entera (o parecerse las dos mitades), y con x = 1 en `tras` hay que ver B limpia.
// Devuelven color ya multiplicado por su opacidad: lo transparente deja ver la escena y sus letras debajo. u va de 0 a 1, con el cero abajo a la izquierda.
export const COMUN = `#version 300 es
precision highp float;
uniform sampler2D A, B, R; uniform float aC, aA, aB, x, fase, t, vistos; out vec4 sale; in vec2 u;
const float PI = 3.14159265;
float az(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 az2(vec2 p) { float n = az(p); return vec2(n, az(p + n + 7.1)); }
float ru(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1, 0)), f.x), mix(az(i + vec2(0, 1)), az(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ru(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s / .97; }
float sua(float a, float b, float v) { return smoothstep(a, b, v); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec2 gira(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
// las escenas pueden tener otra forma que la pantalla: mandan los lados, y lo que falte arriba y abajo es negro. Fuera, espejo
vec3 mira(sampler2D q, vec2 p, float a) { p = 1. - abs(1. - mod(p, 2.)); p.y = (p.y - .5) * a / aC + .5; return abs(p.y - .5) > .5 ? vec3(0) : texture(q, p).rgb; }
vec3 vA(vec2 p) { return mira(A, p, aA); }
vec3 vB(vec2 p) { return mira(B, p, aB); }
// acercarse a c dejando estela: z es cuánto queda de la imagen
vec3 lanzaA(vec2 p, vec2 c, float z, float e) { vec3 s = vec3(0); float d = az(p * 917. + t); for (int i = 0; i < 12; i++) s += vA(c + (p - c) * z * (1. - e * (float(i) + d) / 12.)); return s / 12.; }
vec3 lanzaB(vec2 p, vec2 c, float z, float e) { vec3 s = vec3(0); float d = az(p * 917. + t); for (int i = 0; i < 12; i++) s += vB(c + (p - c) * z * (1. - e * (float(i) + d) / 12.)); return s / 12.; }
vec4 opaco(vec3 c) { return vec4(c, 1); }
vec4 capa(vec3 c, float a) { a = clamp(a, 0., 1.); return vec4(c * a, a); }
`;
export const FIN = `void main() { sale = fase < .5 ? antes(u, x) : tras(u, x); }`;

export const PASOS = {
  // valle a ojo: la sombra del dragón se echa encima; de lo negro sale la piel, primero lo que brilla
  sombra: `
float bicho(vec2 q, float s) { float w = abs(q.x), k = 1. - w, ab = .22 * sin(s * 11.);
  float alto = .16 + w * (.55 + ab) - w * w * .42, bajo = -.1 + w * (.42 + ab) - .22 * abs(sin(w * 8.5)) * k - .16 * k;
  float ala = max(max(q.y - alto, bajo - q.y), w - 1.), cuerpo = length(q * vec2(4.6, 1.35) - vec2(0, .05)) - .62; return min(ala, cuerpo * .4); }
vec4 antes(vec2 u, float x) { vec2 c = vec2(.47, .5); float k = x * x; vec3 a = lanzaA(u, c, mix(1., .42, k), .28 * k);
  vec2 q = gira((u - c) * vec2(aC, 1.), .22 * (1. - x)) / mix(.05, 5.2, pow(x, 2.7)); float m = 1. - sua(-.03, .1 - .05 * x, bicho(q, t)); m = max(m, sua(.86, 1., x));
  return opaco(a * (1. - m * mix(.72, 1., k)) * (1. - .35 * k)); }
vec4 tras(vec2 u, float x) { vec3 b = vB(.5 + (u - .5) * mix(.86, 1., 1. - pow(1. - x, 3.))); float l = lum(b) * 1.6 + .25 * fb(u * 5.); return opaco(b * sua(1. - x * 1.25, 1.35 - x * 1.35, l + x * .4)); }`,

  // ojo a cascada: se entra por la pupila; la rendija se abre y dentro cae el agua
  pupila: `
vec4 antes(vec2 u, float x) { vec2 c = vec2(.507, .47); float z = pow(.035, x * x), k = x * x; vec3 a = lanzaA(u, c, z, .35 * x); return opaco(a * (1. - sua(.72, 1., x)) * (1. - .5 * k * sua(.2, .8, length((u - c) * vec2(aC, 1.))))); }
vec4 tras(vec2 u, float x) { vec2 q = (u - .5) * vec2(aC, 1.); float e = x * x * (3. - 2. * x), h = mix(.3, 2.6, sqrt(e)), w = mix(.004, 2.9, e * e) ;
  float d = w * (1. - q.y * q.y / (h * h)) - abs(q.x), an = atan(q.y, q.x) * 26., m = sua(-.004, .02 + .1 * e, d);
  vec3 iris = mix(vec3(1., .66, .12), vec3(.5, .2, .02), sua(0., .5, -d)) * (.35 + .95 * fb(vec2(an, length(q) * 3.))) * exp(-max(0., -d) * 5.) * (1. - e) * sua(-.6, .0, h - abs(q.y));
  return opaco(mix(iris, lanzaB(u, vec2(.5), mix(.45, 1., e), .3 * (1. - e)), m)); }`,

  // cascada a nubes: el sol lo llena todo de oro, y el oro se deshace en jirones de niebla
  oro: `
vec4 antes(vec2 u, float x) { vec2 q = (u - vec2(.42, .62)) * vec2(aC, 1.); float r = length(q), an = atan(q.y, q.x), ray = .6 + .4 * fb(vec2(an * 7., t * 2.)); return capa(mix(vec3(1., .8, .46), vec3(1., .95, .8), x), pow(x, 1.6) * (1.3 * ray * exp(-r * (2.2 - 2. * x)) + x * x)); }
vec4 tras(vec2 u, float x) { vec2 p = u * vec2(aC, 1.) * 2.1; p += .5 * vec2(fb(p + t * .6), fb(p + 9. - t * .5)); float n = fb(p + vec2(-t * .7, 0)), a = 1. - sua(x * 1.25 - .42, x * 1.25, 1. - n);
  a = sua(x * 1.3 - .36, x * 1.3, n + .1); return capa(mix(vec3(1., .93, .74), vec3(.98, .9, .97), sua(0., .6, x)) * (.86 + .2 * n), a); }`,

  // nubes a desierto: un aletazo. El ala tapa el sol, a contraluz, y al apartarse es la del desierto
  aletazo: `
vec4 ala(vec2 u, float s, vec3 sol) { vec2 m = vec2(1.5 - s * 1.7, 1.3), q = (u - m) * vec2(aC, 1.); float r = length(q), an = atan(q.x, -q.y) + .12 * sin(r * 1.7), k = an * 1.55 + .35, hu = abs(fract(k) - .5) * 2., g = (.05 + .02 * sin(r * 9.)) / (.3 + r);
  float bo = 1. - hu, hueso = 1. - sua(g * .5, g * 2.2, bo), canto = sua(g * 3.5, g * 1.4, bo) * (1. - hueso), v = abs(fb(vec2(k * 2.6, r * 2.2) + .4 * fb(u * 7.)) - .5), vena = (1. - sua(0., .05, v)) * .5; v = abs(fb(vec2(k * 8., r * 7.) + 4.) - .5); vena = max(vena, (1. - sua(0., .07, v)) * .25);
  float centro = exp(-2.6 * dot((u - vec2(.52, .6)) * vec2(1.3, 1.), (u - vec2(.52, .6)) * vec2(1.3, 1.))), piel = .55 + .75 * fb(vec2(k * 5., r * 1.3)) * fb(u * vec2(aC, 1.) * 9.); vec3 c = sol * (.16 + 1.25 * centro * centro) * piel * (1. - .35 * sua(.5, .0, bo)); c += vec3(1., .62, .3) * pow(centro, 5.) * .22; c *= 1. - vena * .55; return vec4(mix(c, vec3(.05, .022, .018) * (1. + 3. * canto), hueso), hu); }
vec4 antes(vec2 u, float x) { float k = x * x * (3. - 2. * x); vec4 w = ala(u, k * .5, vec3(.78, .17, .07)); float f = mix(1.35, -.3, k) + .1 * (w.a - .5) + .12 * (u.y - .5); return capa(w.rgb, sua(-.02, .035, u.x - f)); }
vec4 tras(vec2 u, float x) { float k = x * x * (3. - 2. * x); vec4 w = ala(u, .5 + k * .5, mix(vec3(.78, .17, .07), vec3(.86, .4, .15), sua(0., .4, x))); float f = mix(1.3, -.35, k) + .12 * (w.a - .5) - .2 * (u.y - .5); return capa(w.rgb, 1. - sua(-.02, .035, u.x - f)); }`,

  // desierto a sierra: la arena que levanta barre la pantalla de derecha a izquierda, y donde ha pasado es la sierra
  arena: `
vec4 banco(vec2 u, float d) { vec2 p = vec2(u.x * aC + t * 3.4, u.y); float n = fb(vec2(p.x * 1.3, p.y * 4.) + fb(p * 3.)), g = ru(vec2(p.x * 40., p.y * 260.)); vec3 c = mix(vec3(.55, .34, .18), vec3(.96, .74, .47), n) * (.88 + .2 * g); return vec4(c, sua(-.16, .16, d + (n - .5) * .75 + (g - .5) * .07)); }
vec4 antes(vec2 u, float x) { vec4 b = banco(u, u.x - mix(1.6, -.62, x * x * (2. - x))); return capa(b.rgb, b.a); }
vec4 tras(vec2 u, float x) { vec4 b = banco(u, mix(1.62, -.6, x * (2. - x)) - u.x); return capa(b.rgb, b.a); }`,

  // sierra a pueblo: latigazo de cámara hacia la izquierda; en el borrón se hace de noche
  latigazo: `
vec4 antes(vec2 u, float x) { float k = x * x * x, e = .75 * x * x; vec3 s = vec3(0); float d = az(u * 717. + t); for (int i = 0; i < 20; i++) s += vA(vec2(u.x - k * 1.4 - e * (float(i) + d) / 20., u.y + .02 * k)); s /= 20.; return opaco(mix(s, vec3(.07, .08, .2) + s * vec3(.3, .28, .5), sua(.35, 1., x))); }
vec4 tras(vec2 u, float x) { float q = 1. - x, k = q * q * q, e = .75 * q * q; vec3 s = vec3(0); float d = az(u * 717. + t); for (int i = 0; i < 20; i++) s += vB(vec2(u.x + k * 1.4 - .05 * sin(x * PI) * q + e * (float(i) + d) / 20., u.y + .02 * k)); s /= 20.; return opaco(mix(s, vec3(.07, .08, .2) + s * vec3(.7, .65, .85), sua(.6, 1., q))); }`,

  // pueblo a Alex: el chapuzón nos salpica la lente; el agua resbala y, al aclararse, es la poza
  agua: `
float gotas(vec2 p, float n, float c) { vec2 i = floor(p * n), f = fract(p * n) - .5, h = az2(i + n); float r = .16 + .34 * h.x; return h.y < c ? sua(r, r * .2, length((f - (h - .5) * .5) * vec2(1., .85))) : 0.; }
float capaDe(vec2 u, float c) { vec2 p = u * vec2(aC, 1.); return max(gotas(p, 2.3, c), max(gotas(p + .37, 4.7, c * .9) * .7, gotas(p + 2.1, 12., c * .6) * .35)); }
float chorro(vec2 u, float s) { vec2 p = vec2(u.x * aC * 2.6, u.y * 1.1 + s * 1.5); return fb(p + vec2(fb(p * 2.) * .8, 0)); }
vec2 pend(vec2 u, float c, float s, float k) { vec2 e = vec2(.004, 0); float o = capaDe(u, c) * (1. - k) + chorro(u, s) * k * 2.2; return vec2(capaDe(u + e, c) * (1. - k) + chorro(u + e, s) * k * 2.2 - o, capaDe(u + e.yx, c) * (1. - k) + chorro(u + e.yx, s) * k * 2.2 - o) / .004; }
vec4 antes(vec2 u, float x) { float k = sua(.35, 1., x); vec2 n = pend(u, x * 1.5, t, k); float l = pow(max(0., dot(normalize(vec3(-n * .12, 1.)), normalize(vec3(.4, .7, .6)))), 24.); vec3 a = vA(u - n * .014 * (1. + 2. * k)); a = mix(a, vec3(.36, .47, .62) * (.65 + .7 * chorro(u, t)), sua(.45, 1., x) * .85); return opaco(a + l * vec3(.75, .85, 1.) * .7 * sua(0., .2, x) * step(.001, dot(n, n))); }
vec4 tras(vec2 u, float x) { float q = 1. - x, w = chorro(u, t), libre = sua(-.1, .3, x * 1.75 - (1. - u.y) * .75 - w * .45), k = q * (1. - libre); vec2 n = pend(u, q * .7, t, k); float l = pow(max(0., dot(normalize(vec3(-n * .12, 1.)), normalize(vec3(.4, .7, .6)))), 24.);
  vec3 b = vB(u - n * .02 * q); b = mix(b, vec3(.36, .47, .62) * (.65 + .7 * w), (1. - libre) * .85 * sua(0., .3, q)); return opaco(b + l * vec3(.7, .8, 1.) * .6 * q * step(.001, dot(n, n))); }`,

  // Alex a Minecraft: sube una ola, las gotas se cuajan en cubos y la pantalla se voltea bloque a bloque
  cubos: `
const float N = 24.; vec2 malla() { return vec2(N, floor(N / aC + .5)); }
vec4 antes(vec2 u, float x) { vec2 m = malla(), i = floor(u * m), f = fract(u * m), c = (i + .5) / m; float y = x * 1.7 - .35, on = y + .09 * sin(u.x * 9. + t * 5.) + .1 * fb(vec2(u.x * 6., t * 2.)), oc = y + .09 * sin(c.x * 9. + t * 5.) + .1 * fb(vec2(c.x * 6., t * 2.)) - .3;
  vec3 a = vA(u); float d = on - u.y, w = sua(0., .012, d); vec3 h = vA(u + vec2(.02 * sin(u.y * 40. + t * 9.), .05 * exp(-max(d, 0.) * 8.))); h = mix(h, vec3(.3, .5, .72), .42) + .55 * exp(-abs(d) * 45.); a = mix(a, h, w);
  float salta = az(i + 3.), alta = c.y - oc - .3; if (alta > 0. && salta > .82 + alta * .5 && x > .15) { vec2 g = abs(f - .5); if (max(g.x, g.y) < .3) a = mix(vec3(.55, .76, .95), vec3(1), step(.12, f.y - .3) * .5); }
  if (c.y < oc) { vec3 b = mix(vA(c), vec3(.3, .5, .72), .35 * (1. - x)); a = b * (.8 + .3 * az(i)) * (f.y > .84 ? 1.22 : f.x > .9 || f.y < .1 ? .74 : 1.); } return opaco(a); }
vec4 tras(vec2 u, float x) { vec2 m = malla(), i = floor(u * m), f = fract(u * m) - .5, c = (i + .5) / m; float r = length((c - vec2(.5, .3)) * vec2(aC, 1.)) * .42 + .12 * az(i), k = clamp((x * 1.5 - r) / .32, 0., 1.), g = k * PI, co = cos(g), an = max(.02, abs(co)); vec2 q = vec2(f.x / an, f.y); if (abs(q.x) > .5) return opaco(vec3(.03, .02, .04));
  if (co > 0.) return opaco(vA(c) * (.8 + .3 * az(i)) * (q.y > .34 ? 1.22 : q.x > .4 || q.y < -.4 ? .74 : 1.) * (.45 + .55 * co)); vec2 p = (i + .5 + q) / m; float fino = sua(.9, 1., k); vec3 b = mix(vB(c) * (q.y > .34 ? 1.2 : q.y < -.4 ? .78 : 1.), vB(p), fino); return opaco(b * mix(.45 - .55 * co, 1., fino)); }`,

  // Minecraft a Álvaro: la carta viene a cámara y lo llena todo de oro; el oro se encoge hasta ser el faro
  carta: `
vec3 oro(vec2 p) { float r = fb(p * vec2(3., 40.)), s = pow(.5 + .5 * sin(p.x * 3. + p.y * 5. - t * 9.), 8.); return mix(vec3(.78, .5, .12), vec3(1., .82, .4), r) + s * .35; }
vec4 antes(vec2 u, float x) { float k = pow(x, 2.4), e = mix(.045, 2.4, k); vec2 c = mix(vec2(.6, .86), vec2(.5, .5), sua(0., .8, x)), q = gira((u - c) * vec2(aC, 1.), (1. - x) * (1. - x) * 7.) / e; q.x /= max(.12, abs(cos((1. - x) * 13.)));
  vec2 g = abs(q) - vec2(.5, .74); float d = max(g.x, g.y), m = 1. - sua(-.01, .012, d), ma = sua(-.09, -.075, d) * (1. - sua(-.06, -.045, d)), h = exp(-max(d, 0.) * 5.) * .75; vec3 o = oro(q * .5) * (1. - ma * .45); o = mix(o, vec3(1., .9, .62), sua(.75, 1., x)); float a = max(m, h * (.4 + .6 * x)); return capa(mix(vec3(1., .78, .32), o, m), max(a, sua(.9, 1., x))); }
vec4 tras(vec2 u, float x) { vec2 c = vec2(.475, .425), q = (u - c) * vec2(aC, 1.); float r = length(q), k = 1. - pow(1. - x, 3.6), R = mix(1.9, .008, k), an = atan(q.y, q.x), d = r - R; float a = 1. - sua(-R * .55, R * .12 + .006, d); a = max(a, .85 * exp(-max(d, 0.) * mix(2., 9., k)) * (.7 + .3 * fb(vec2(an * 5., t * 2.)))); a = max(a, .5 * exp(-abs(q.y) * 60.) * exp(-abs(q.x) * 2.5) * k); return capa(mix(vec3(1., .9, .62), vec3(1., .95, .84), x), a * sua(1., .72, x)); }`,

  // Álvaro a Mati: se va la luz, el último instante se congela y se entinta como un manga, y la página pasa sola
  tinta: `
vec3 manga(vec2 p) { vec2 e = vec2(.0016, .0016 * aC); float g[9]; for (int i = 0; i < 9; i++) g[i] = lum(vA(p + e * vec2(i % 3 - 1, i / 3 - 1))); float gx = g[2] + 2. * g[5] + g[8] - g[0] - 2. * g[3] - g[6], gy = g[6] + 2. * g[7] + g[8] - g[0] - 2. * g[1] - g[2], ra = sua(.12, .34, length(vec2(gx, gy)) * 1.7), l = pow(g[4], .6) * 1.35;
  vec2 q = gira(p * vec2(aC, 1.), .785) * 105.; float pu = length(fract(q) - .5), tr = sua(.52, .44, pu / max(.05, 1.25 - l * 1.5)); vec3 c = mix(vec3(.97, .94, .88), vec3(.44, .2, .62), tr * step(l, .8)); c = mix(c, vec3(.05, .02, .09), step(l, .24)); return mix(c, l < .24 ? vec3(.93, .88, .95) : vec3(.05, .02, .09), ra); }
vec4 antes(vec2 u, float x) { vec3 a = vA(.5 + (u - .5) * (1. - .05 * x)); float ap = sua(.04, .1, x) * (1. - .9 * sua(.1, .16, x) * (1. - sua(.16, .24, x))); float m = sua(-.05, .05, sua(.26, .8, x) * 1.9 - .3 - (u.x * .6 + u.y * .4) - .35 * ru(vec2((u.x - u.y) * 60., (u.x + u.y) * 3.))); return opaco(mix(a * (1. - ap), manga(.5 + (u - .5) * (1. - .05 * x)), m)); }
vec4 tras(vec2 u, float x) { float k = x * x * (3. - 2. * x), r = .13, p = mix(1.32, -.55, k), d = u.x + (u.y - .5) * .22 - p; vec2 o; if (d > r) { float s = sua(0., .28, d - r); return opaco(vB(u) * mix(.45, 1., s)); }
  float at = d > 0. ? r * (PI - asin(d / r)) : PI * r - d, de = d > 0. ? r * asin(d / r) : d, xb = u.x - d + at, xf = u.x - d + de; if (xb < 1.) { float z = d > 0. ? .62 + .4 * (1. - d / r) : 1.; return opaco(vec3(.95, .92, .85) * z * (.97 + .05 * fb(vec2(xb, u.y) * 40.)) - .1 * (1. - sua(0., .5, lum(manga(vec2(xb, u.y)))))); }
  if (xf > 1.) return opaco(vB(u) * mix(.45, 1., sua(0., .28, d - r + .13))); float so = xb < 1.25 && d < 0. ? mix(.6, 1., sua(1., 1.25, xb)) : 1.; return opaco(manga(.5 + (vec2(xf, u.y) - .5) * .95) * so * (d > 0. ? 1. - .35 * d / r : 1.)); }`,

  // Mati a los cuatro mundos: la viñeta estalla desde el golpe y por las grietas, de oro, se ve lo siguiente
  rota: `
const vec2 G = vec2(5., 3.); vec2 cen(vec2 i) { return (i + .5 + (az2(i + 11.) - .5) * .82) / G; }
vec3 trozo(vec2 p) { vec2 i = floor(p * G), b = i; float m = 9., n = 9.; for (int j = 0; j < 9; j++) { vec2 k = i + vec2(j % 3 - 1, j / 3 - 1); vec2 c = (cen(k) - p) * vec2(aC, 1.); float d = dot(c, c); if (d < m) { n = m; m = d; b = k; } else n = min(n, d); } return vec3(b, sqrt(n) - sqrt(m)); }
vec4 antes(vec2 u, float x) { vec2 c = vec2(.5, .5); float g = exp(-x * 9.) * .035; vec2 s = g * vec2(sin(t * 90.), cos(t * 77.)); vec3 q = trozo(u); float r = length((u - c) * vec2(aC, 1.)), ll = sua(0., .12, x * 2.1 - r - .25 * az(q.xy)), w = ll * (.006 + .035 * x * x); vec2 e = (az2(q.xy) - .5) * .03 * ll * x; vec3 a = vA(u + s + e) * (1. + .3 * (az(q.xy + 5.) - .5) * ll);
  float gr = 1. - sua(w * .75, w, q.z), oro = 1. - sua(0., w * .6 + .001, q.z); a = mix(a, vec3(.05, .02, .07), gr * step(.001, ll)); a = mix(a, vec3(1., .78, .3) * (1. + x), oro * ll * sua(.25, .8, x)); return opaco(a + exp(-x * 14.) * .7); }
vec4 tras(vec2 u, float x) { vec3 b = vB(.5 + (u - .5) * mix(.9, 1., 1. - pow(1. - x, 3.))); float k = x * x * .8 + x * .25, mejor = -1.; vec3 f = b; vec2 i0 = floor(u * G);
  for (int j = 0; j < 49; j++) { vec2 i = i0 + vec2(j % 7 - 3, j / 7 - 3); if (i.x < -1. || i.y < -1. || i.x > G.x || i.y > G.y) continue; vec2 c = cen(i), h = az2(i + 3.); float cerca = 1. + k * (.5 + 2.2 * h.x); if (cerca < mejor) continue; vec2 v = normalize((c - .5) * vec2(aC, 1.) + .001) * k * (.25 + .5 * h.y) / vec2(aC, 1.); v.y -= k * k * .5;
    vec2 q = gira((u - c - v) * vec2(aC, 1.), (h.x - .5) * k * 5.); q.x /= max(.1, cos(k * (h.y - .5) * 4.)); q = q / cerca / vec2(aC, 1.) + c; if (q.x < -.05 || q.y < -.05 || q.x > 1.05 || q.y > 1.05) continue; vec3 z = trozo(q); if (distance(z.xy, i) > .1 || z.z < .012) continue; mejor = cerca; f = mix(vA(q) * (1. + .5 * (h.x - .3) * k), vec3(1., .8, .34) * 1.2, 1. - sua(.012, .03, z.z)); f = mix(f, b, sua(.6, 1., x)); }
  return opaco(f + .25 * exp(-x * 10.) * vec3(1., .8, .4)); }`,

  // los cuatro mundos a todos: el dragón se posa, el polvo sube, tapa y, al asentarse, están todos
  polvo: `
vec4 nube(vec2 u, float d) { vec2 p = u * vec2(aC, 1.) * 1.9; p.x += (u.x - .5) * t * .5; vec2 w = vec2(fb(p + vec2(0, -t * .8)), fb(p + 5.2 - t * .3)); float n = fb(p + w * 1.3 + vec2(0, -t * .5)); return vec4(mix(vec3(.4, .34, .27), vec3(.84, .75, .62), n * .8 + u.y * .25), sua(-.18, .22, d + (n - .5) * .9)); }
vec4 antes(vec2 u, float x) { vec4 n = nube(u, mix(-.75, 1.75, x * (1.6 - .6 * x)) - u.y - .5 * abs(u.x - .5) * (1. - x)); return capa(n.rgb, n.a); }
vec4 tras(vec2 u, float x) { vec4 n = nube(u, mix(1.7, -.75, x * (1.5 - .5 * x)) - u.y); return capa(n.rgb, n.a * (1. - sua(.75, 1., x))); }`,

  // todos al móvil: la película entera corre hacia atrás y se encoge hasta caber en la pantalla
  rebobina: `
float cz(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
vec2 dentro(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d) { vec2 e = b - a, f = d - a, g = a - b + c - d, h = p - a; float k2 = cz(g, f), k1 = cz(e, f) + cz(h, g), k0 = cz(h, e), v; if (abs(k2) < .0001) v = -k0 / k1; else { float w = max(0., k1 * k1 - 4. * k0 * k2); w = sqrt(w); v = (-k1 - w) / (2. * k2); if (v < -.0001 || v > 1.0001) v = (-k1 + w) / (2. * k2); } vec2 q = e + g * v; return vec2(abs(q.x) > abs(q.y) ? (h.x - f.x * v) / q.x : (h.y - f.y * v) / q.y, v); }
vec3 cinta(vec2 q, float g) { float l = ru(vec2(q.y * 9., t * 30.)), sa = sua(.72, .95, l); q.x += (sa * .05 + .003 * sin(q.y * 300. + t * 200.)) * (1. - .6 * g); vec3 c; if (vistos < 4.) c = vA(q); else { float n = floor((1. - g) * (vistos - 1.) + .5); q = clamp(q, .004, .996); vec2 b = vec2(mod(n, 8.), floor(n / 8.)); vec2 o = vec2(.0035, 0); c = vec3(texture(R, (b + clamp(q + o, .004, .996)) / 8.).r, texture(R, (b + q) / 8.).g, texture(R, (b + clamp(q - o, .004, .996)) / 8.).b); }
  c += sa * .22; return c * (.88 + .12 * sin(q.y * 540.)); }
vec4 antes(vec2 u, float x) { if (x < .12) return opaco(vA(u) + sua(.05, .12, x) * .5); return opaco(cinta(u, (x - .12) * .72 * x) + .5 * exp(-(x - .12) * 14.)); }
vec4 tras(vec2 u, float x) { float k = 1. - pow(1. - min(1., x * 1.35), 3.), z = clamp(x, 0., 1.); vec2 a = mix(vec2(.265, .235), vec2(.215, .13), z), b = mix(vec2(.59, .14), vec2(.625, .06), z), c = mix(vec2(.635, .775), vec2(.67, .87), z), d = mix(vec2(.406, .79), vec2(.4, .89), z);
  vec2 q = dentro(u, mix(vec2(0, 0), a, k), mix(vec2(1, 0), b, k), mix(vec2(1, 1), c, k), mix(vec2(0, 1), d, k)); vec3 f = vB(u) * mix(.15, 1., k); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return opaco(f); float y = (q.y - .5) / mix(1., .29, k) + .5; vec3 p = y < 0. || y > 1. ? vec3(.012) : cinta(vec2(q.x, y), .63 + .37 * x); return opaco(mix(p, f, sua(.82, 1., x))); }`,

  // móvil a Lucas: por la ventana, detrás de la carta; las luces de la ciudad acaban siendo las de la Tierra
  ventana: `
vec3 luces(vec2 u, float s, float k) { vec2 q = (u - vec2(.53, .55)) * vec2(aC, 1.); vec3 c = vec3(0); for (int j = 0; j < 4; j++) { float z = fract(s + float(j) * .25); vec2 p = q * mix(9., .7, z), i = floor(p), f = fract(p) - .5, h = az2(i + float(j) * 17.); vec2 d = f - (h - .5) * .6, r = normalize(q + .0001); float la = dot(d, r), tr = length(d - r * la), lar = .02 + k * .3 * z; float b = sua(.075, .02, tr) * sua(lar + .07, lar, abs(la)); c += b * step(.62, h.x) * z * (1. - z) * 4. * mix(vec3(1., .72, .35), vec3(.75, .85, 1.), h.y); } return c; }
vec4 antes(vec2 u, float x) { float k = x * x; vec3 a = lanzaA(u, vec2(.555, .64), pow(.13, k), .3 * x); a = mix(a, vec3(.03, .05, .14) + .1 * vec3(.2, .3, .7) * (1. - u.y), sua(.55, 1., x)); return opaco(a + luces(u, t * .9, x) * sua(.3, .9, x)); }
vec4 tras(vec2 u, float x) { float q = 1. - x, e = q * q * q; vec3 b = lanzaB(u, vec2(.53, .55), 1. - .55 * e, .5 * e); return opaco(mix(vec3(.03, .05, .14) + .1 * vec3(.2, .3, .7) * (1. - u.y), b, sua(0., .5, x)) + luces(u, t * .9, q) * sua(.35, 1., q)); }`,

  // Lucas a Jordi: caída desde la órbita; las nubes suben, pasa el toldo y frenamos en Mallorca
  caida: `
vec4 cielo(vec2 u, float d) { vec2 p = vec2(u.x * aC * 1.5, u.y * .75 - t * 4.2); float n = fb(p + fb(p * 1.7)); return vec4(mix(vec3(.5, .69, .92), vec3(1.), sua(.3, .62, n)), sua(-.2, .2, d + (n - .5) * .9)); }
vec4 antes(vec2 u, float x) { float k = x * x * x; vec3 a = vec3(0); float d = az(u * 717. + t); for (int i = 0; i < 16; i++) a += vA(.5 + gira((u - .5) * vec2(aC, 1.), .5 * k) / vec2(aC, 1.) * (1. + .8 * k) - vec2(0, k * 1.3 + .5 * x * x * (float(i) + d) / 16.)); a /= 16.; vec4 n = cielo(u, sua(.3, 1., x) * 1.7 - 1.05 + .3 * (1. - u.y) * (1. - x)); if (x > .97) n.a = 1.; return opaco(mix(a, n.rgb, n.a)); }
vec4 tras(vec2 u, float x) { float q = 1. - x, e = pow(q, 4.), re = .035 * sin(x * 22.) * q * q; vec3 b = vec3(0); float d = az(u * 717. + t); for (int i = 0; i < 16; i++) b += vB(u - vec2(0, e * 1.6 + re + .5 * q * q * q * (float(i) + d) / 16.)); b /= 16.;
  float y = u.y + 1.1 - x * 5.2, on = .06 * abs(sin(u.x * aC * 9.42)); if (y > -on && y < .75) { float r = step(.5, fract(u.x * aC * 1.5)); b = mix(b, mix(vec3(.82, .12, .1), vec3(.98, .95, .9), r) * (.75 + .3 * y), sua(-on, -on + .03, y) * sua(.75, .6, y)); } vec4 n = cielo(u, .95 - x * 4.4 + (u.y - .5) * .3); return opaco(mix(b, n.rgb, x < .02 ? 1. : n.a)); }`,
};
