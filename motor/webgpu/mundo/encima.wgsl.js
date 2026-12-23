// La luz de un valle con bosque sobre lo que vuela por él, para `creaDragon(k, dr, { ambiente: ENCIMA_MONTE })`: arriba, el cielo; a los lados, las paredes de granito al sol; abajo, el bosque.
export const ENCIMA_MONTE = /* wgsl */`
fn monteLuz() -> vec3f { return vec3f(.085, .092, .055) * (ESOL * max(M.sol.y, 0.) * .8 + cielo(vec3f(0., 1., 0.), 7.)); }
fn ambiente(p: vec3f, N: vec3f) -> vec3f { let u = smoothstep(-.7, .7, N.y); let pared = ESOL * vec3f(.040, .037, .032) * (1. - abs(N.y)); return cielo(normalize(vec3f(N.x * .7, max(N.y, 0.) + .3, N.z * .7)), 6.) * u * 1.1 + monteLuz() * (1. - u) * 1.3 + pared; }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return mix(monteLuz(), cielo(normalize(vec3f(d.x, max(d.y, .02), d.z)), 1. + rug * 6.), smoothstep(-.12 - rug * .4, .06 + rug * .4, d.y)); }
fn piel(c: vec3f, o: vec3f, N: vec3f, ala: bool) -> vec3f {      // menos color que en el estudio y algo de polvo de roca arriba
  let l = dot(c, vec3f(.2126, .7152, .0722)); let n = textureSampleLevel(tRui, sRep, o / 2.3, 0.).b * .6 + textureSampleLevel(tRui, sRep, o / .55, 0.).b * .4;
  let seca = mix(vec3f(l) * vec3f(1.08, 1., .88), c, select(.6, .55, ala)); let polvo = .05 + select(.2, .12, ala) * smoothstep(0., .9, N.y) * smoothstep(.35, .65, n); return mix(seca, vec3f(.21, .195, .165), polvo);
}
`;
