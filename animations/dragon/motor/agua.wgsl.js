// Cascada en volumen y cuánta bruma hay en cada punto del valle.
export const DENSIDAD = /* wgsl */`
fn densidad(p: vec3f) -> f32 {
  let T = M.t.y; let CA = CAIDAS; var d = .00014 * exp(-max(p.y, 0.) / 90.) + .00035 * exp(-max(p.y, 0.) / 14.);
  let n = textureSampleLevel(tRui, sRep, vec3f(p.x, p.y - T * 2.2, p.z - T * 1.3) / 74., 0.); let m = textureSampleLevel(tRui, sRep, vec3f(p.x + T, p.y - T * 4.5, p.z - T * 2.6) / 27., 0.); let nu = sat((n.b * .6 + n.a * .3 + m.a * .35 - .42) * 2.6);
  for (var i = 0; i < 5; i++) { let c = CA[i]; let H = c.d.z; let dir = vec3f(c.d.x, 0., c.d.y); let ca = clamp(H - p.y, 0., H); let q = p - vec3f(c.p.x, 0., c.p.z) - dir * (c.d.w * tCae(ca) + 1.5); let s = c.p.w / 26.; if (abs(q.x) + abs(q.z) > 220. * s + 40.) { continue; }
    let la = q.x * dir.z - q.z * dir.x; let fu = dot(q, dir); let baj = ca / H;
    // penacho al pie, que rueda hacia fuera
    let R = (17. + 26. * s) * (.55 + s * .45); let y = max(p.y, 0.); let f2 = max(fu, 0.) * .5 + max(-fu, 0.) * 1.4; d += .013 * exp(-(la * la) / (R * R * 1.1) - (f2 * f2) / (R * R) - y / (13. + 17. * s)) * (.18 + 1.5 * nu * nu);
    // velo que acompaña a la caída
    let an = c.p.w * .55 + 2. + 9. * s * baj; let pr = 2.5 + 7. * s * baj; d += .0045 * smoothstep(.04, .5, baj) * exp(-pow(abs(la) / an, 3.) - (fu * fu) / (pr * pr)) * (.15 + 1.7 * nu * nu) * step(p.y, H); }
  // nube que revienta al salir el dragón
  let e = M.t.y - ROMPE; if (e > 0. && e < 6.) { let q = (p - vec3f(M.boca.xy, -422. + min(e, 3.) * 2.6)) / vec3f(1.25, 1., .9); let r = 4. + 13. * (1. - exp(-e * 1.3)); let l = length(q + (m.gba - .5) * 7.); d += .03 * exp(-e * .9) * sat(e * 4.) * smoothstep(r, r * .35, l) * (.1 + 1.6 * nu); }
  // agua en suspensión alrededor de la caída grande: también hay aire mojado entre la cámara y el dragón, y es lo que lo mete en el sitio
  let q0 = (p - vec3f(CA[0].p.x, 72., CA[0].p.z)) / vec3f(1.2, 1.1, 1.); d += .0005 * exp(-dot(q0, q0) / 2600.) * (.35 + 1.1 * nu);
  return d * cuantaCascada() * mix(.35, 1., smoothstep(10., 110., distance(p, M.cam.xyz)));      // pegado a la lente, algo más limpio
}
`;

export const CORTINA = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) @interpolate(flat) i: u32 };
@vertex fn vs(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V {      // caja de la caída, por su cara de atrás
  let CA = CAIDAS; let c = CA[i]; let b = array<u32, 36>(0u,1u,3u,0u,3u,2u, 4u,7u,5u,4u,6u,7u, 0u,5u,1u,0u,4u,5u, 2u,3u,7u,2u,7u,6u, 0u,2u,6u,0u,6u,4u, 1u,7u,3u,1u,5u,7u)[k]; let q = vec3f(vec3u(b & 1u, (b >> 1u) & 1u, b >> 2u)); let H = c.d.z; let dir = vec3f(c.d.x, 0., c.d.y); let la = vec3f(dir.z, 0., -dir.x);
  let zz = c.d.w * tCae(H) + 7.; let p = vec3f(c.p.x, 0., c.p.z) + la * (q.x - .5) * (c.p.w * 1.35 + 5.) + vec3f(0., q.y * (H + .6), 0.) + dir * mix(-3., zz, q.z); return V(M.vp * vec4f(p, 1.), i);
}
struct Pt { d: f32, dist: f32 };
fn agua(p: vec3f, c: Caida, fino: bool) -> Pt {
  let H = c.d.z; let d = H - p.y; let dir = vec3f(c.d.x, 0., c.d.y); let q = p - vec3f(c.p.x, 0., c.p.z); let la = q.x * dir.z - q.z * dir.x; let s = c.p.w / 26.; let fina = step(c.p.w, 25.); var o: Pt;
  let tc = tCae(d); let T = M.t.y; let nace = T - tc; let rom = smoothstep(2., 46., d); let esc = mix(.55, 1., s);
  let bal = textureSampleLevel(tRui, sRep, vec3f(la / 90., nace * mix(.11, .23, fina), c.p.x), 0.).b - .5; let zc = c.d.w * tc + bal * 5. * rom * esc; let gr = (.45 + 2.9 * smoothstep(0., 120., d) + 1.4 * smoothstep(120., 182., d)) * esc; let w = (dot(q, dir) - zc) / gr;
  o.dist = abs(dot(q, dir) - zc) - gr * 1.75; if (o.dist > 0.) { return o; }
  let an = c.p.w * .5 * (1. + .12 * d / H); let ru = textureSampleLevel(tRui, sRep, vec3f(la / 34., nace * .19, .31), 0.); let bor = an * (1. - .2 * fina * smoothstep(0., 25., d)) - abs(la + bal * (6. + 5. * fina) * rom * esc) + (ru.a - .5) * (6. + 5. * fina) * rom * esc; if (bor < 0.) { return o; }
  let e = vec3f(1. / 30., .27, 1. / 13.) / vec3f(esc, 1., esc) * mix(vec3f(1.), vec3f(2., 1.3, 1.4), fina); let u = vec3f(la + bal * 9. * rom, nace, w * gr) * e;
  let g = textureSampleLevel(tRui, sRep, u, 0.); var x = g.r * .72 + g.g * .34; if (fino) { let f = textureSampleLevel(tRui, sRep, u * vec3f(3.7, 2.9, 2.3) + .17, 0.); x += (f.g - .32) * .42 + (f.r - .35) * .16; } else { x += .02; }
  let nu = textureSampleLevel(tRui, sRep, vec3f(la / 21., nace * .42, w * .12), 0.).a; x += (nu - .5) * .55 * rom;
  // al salir, lámina entera; luego se rompe en cometas y al final es casi bruma
  let um = mix(-.25 + .25 * fina, .36 - .1 * fina, max(rom, fina * smoothstep(0., 14., d))) + .06 * smoothstep(110., 182., d); let ab = mix(.35, .30, rom) + .3 * smoothstep(90., 182., d); var k = smoothstep(um, um + ab, x + (1. - w * w) * .16);
  k *= exp(-w * w * 1.5) * smoothstep(0., 1.2 + 2.6 * rom, bor); var ro = k * mix(4.2 - 2.4 * fina, 1.25 - .35 * fina, smoothstep(0., 70., d)) / esc + .035 * rom * exp(-w * w) * nu;
  // el agujero: donde está el dragón no hay agua, y por debajo sigue faltando la que no pasó
  if (c.p.w > 25.) { let dh = H - M.boca.y; let dx = la - (M.boca.x - c.p.x) + (ru.b - .5) * 5.; let r0 = M.boca.w * (1. + (g.b - .5) * .7); if (r0 > .05) { ro *= smoothstep(.72, 1.12, length(vec2f(dx * .82, d - dh)) / r0); }
    if (d > dh) { let r = huecoEn(nace + tCae(dh)) * (1. - .35 * sat((d - dh) / 90.)); ro *= mix(1., smoothstep(.45, 1.15, abs(dx) / max(r, .01)), sat(r)); } }
  o.d = ro; return o;
}
@fragment fn fs(v: V) -> Sale {
  let CA = CAIDAS; let c = CA[v.i]; let D = rayo(v.s.xy); let ln = length(D); let R = D / ln; let ze = zEscena(v.s.xy) * ln; let O = M.cam.xyz;
  // entrada y salida en la caja
  let H = c.d.z; let dir = vec3f(c.d.x, 0., c.d.y); let la = vec3f(dir.z, 0., -dir.x); let q = O - vec3f(c.p.x, 0., c.p.z); let o3 = vec3f(dot(q, la), q.y, dot(q, dir)); let d3 = vec3f(dot(R, la), R.y, dot(R, dir)); let hx = c.p.w * .675 + 2.5; let mn = vec3f(-hx, 0., -3.); let mx = vec3f(hx, H + .6, c.d.w * tCae(H) + 7.);
  let a = (mn - o3) / d3; let b = (mx - o3) / d3; let lo = min(a, b); let hi = max(a, b); var t = max(max(lo.x, max(lo.y, lo.z)), 0.); let t1 = min(min(hi.x, min(hi.y, hi.z)), ze); if (t >= t1) { discard; }
  let g = grano(v.s.xy); let mu = dot(R, M.sol.xyz); let f0 = fase(mu, .78) * .6 + fase(mu, .1) * .4; let f1 = fase(mu, .4); let f2 = 1. / (4. * PI);
  var tr = 1.; var L = vec3f(0.); var zm = 0.; var pm = 0.; let pa = .42; t += g * pa; let n3 = normalize(M.sol.xyz);
  for (var i = 0; i < 46; i++) {
    if (t > t1 || tr < .015) { break; } let p = O + R * t; let m = agua(p, c, true); if (m.dist > 0.) { t += max(m.dist * .85, pa); continue; }
    if (m.d > .004) {
      let so = solMontana1(p) * solDragon1(p); var ta = 0.; if (so > .01) { ta += agua(p + n3 * .5, c, false).d * .9; ta += agua(p + n3 * 1.7, c, false).d * 1.6; ta += agua(p + n3 * 4.2, c, false).d * 3.; }
      let luz = f0 * exp(-ta) + f1 * .55 * exp(-ta * .35) + f2 * .5 * exp(-ta * .1); let am = agua(p + dir * 1.1 + vec3f(0., .6, 0.), c, false).d;
      let S = ESOL * PI * luz * so * 1.25 + luzMedia(p) * factorInd() * (.45 + .8 * exp(-am * 1.5)); let e = exp(-m.d * pa); L += tr * S * (1. - e); zm += tr * (1. - e) * t; pm += tr * (1. - e); tr *= e; }
    t += pa * (1. + f32(i) * .02);
  }
  if (pm < .003) { discard; } zm /= pm; let al = 1. - tr; let z = zm / ln; let p = O + R * zm; let bb = bruma(v.s.xy * M.tam.zw, z); let va = vCae(H - p.y) * M.t.z;
  return Sale(vec4f(L * bb.a + bb.rgb * al, al), vec4f(vel(p, p + vec3f(0., va, 0.)), 0., al * .85));
}`;
