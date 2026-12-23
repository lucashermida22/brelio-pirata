// La luz del desierto sobre lo que vuela por él, para `creaDragon(k, dr, { ambiente: ENCIMA })`: arriba, el cielo; abajo, la arena encendida. Y la arena que se queda en la piel.
export const ENCIMA = /* wgsl */`
fn arenaLuz() -> vec3f { return vec3f(.52, .30, .145) * (ESOL * max(M.sol.y, 0.) * .85 + cielo(vec3f(0., 1., 0.), 7.)); }
fn ambiente(p: vec3f, N: vec3f) -> vec3f { let u = smoothstep(-.75, .75, N.y); return cielo(normalize(vec3f(N.x * .7, max(N.y, 0.) + .3, N.z * .7)), 6.) * u + arenaLuz() * (1. - u) * 1.35; }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return mix(arenaLuz(), cielo(normalize(vec3f(d.x, max(d.y, .02), d.z)), 1. + rug * 6.), smoothstep(-.12 - rug * .4, .06 + rug * .4, d.y)); }
fn piel(c: vec3f, o: vec3f, N: vec3f, ala: bool) -> vec3f {
  let l = dot(c, vec3f(.2126, .7152, .0722)); let n = textureSampleLevel(tRui, sRep, o / 2.3, 0.).b * .6 + textureSampleLevel(tRui, sRep, o / .55, 0.).b * .4;
  let seca = mix(vec3f(l) * vec3f(1.12, 1., .80), c, select(.42, .6, ala)); let polvo = select(.16, .10, ala) + select(.42, .25, ala) * smoothstep(.0, .9, N.y) * smoothstep(.35, .65, n); return mix(seca, vec3f(.42, .27, .155), polvo);
}
`;
