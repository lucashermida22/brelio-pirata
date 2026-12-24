// El rollo de carne: se mira desde tres dedos, así que lleva malla con el relieve de verdad, grasa que resbala y la luz de la resistencia.
import * as THREE from 'three';

const ALTO = .74, NX = 640, NY = 448, TAU = Math.PI * 2;
const mezcla = (a, b, k) => a + (b - a) * k, tope = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (x) => { x = tope(x); return x * x * (3 - 2 * x); };
const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// ancho del rollo según la altura (0 abajo, 1 arriba): redondo por arriba y más estrecho por abajo
const PERFIL = [[0, .118], [.03, .134], [.12, .150], [.30, .165], [.55, .176], [.78, .176], [.90, .162], [.96, .138], [.99, .10], [1, .05]];
function perfil(v) { for (let i = 1; i < PERFIL.length; i++) if (v <= PERFIL[i][0]) { const [a, ra] = PERFIL[i - 1], [b, rb] = PERFIL[i]; return mezcla(ra, rb, suave((v - a) / (b - a)) * .35 + .65 * (v - a) / (b - a)); } return PERFIL.at(-1)[1]; }

/** relieve: ImageBitmap de carne-alto.png. mapas: color, normal y orm. rojo: de dónde viene el calor, en el mundo. */
export function creaCarne({ relieve, mapas, rojo }) {
  const l = new OffscreenCanvas(NX, NY).getContext('2d', { willReadFrequently: true }); l.drawImage(relieve, 0, 0); const p = l.getImageData(0, 0, NX, NY).data;
  const alto = (i, j) => { const k = ((j < 0 ? 0 : j >= NY ? NY - 1 : j) * NX + ((i % NX) + NX) % NX) * 4; return (p[k] * 256 + p[k + 1]) / 65535 * .04 - .02; };
  const relieveEn = (u, v) => { const x = u * NX - .5, y = (1 - v) * NY - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; return mezcla(mezcla(alto(i, j), alto(i + 1, j), a), mezcla(alto(i, j + 1), alto(i + 1, j + 1), a), b); };
  const radio = (u, v) => perfil(v) + relieveEn(u, v) * Math.min(1, (1 - v) * 14, .4 + v * 14);
  const sitio = (u, v, fuera, q) => { const r = radio(u, v) + fuera, a = u * TAU; return q.set(Math.sin(a) * r, v * ALTO, Math.cos(a) * r); };

  const n = (NX + 1) * (NY + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ind = new Uint32Array(NX * NY * 6), q = new THREE.Vector3(); let k = 0;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = 1 - j / NY, o = j * (NX + 1) + i; sitio(u, v, 0, q).toArray(pos, o * 3); uv[o * 2] = u; uv[o * 2 + 1] = v; if (i < NX && j < NY) { const b = o + NX + 1; ind[k++] = o; ind[k++] = b; ind[k++] = o + 1; ind[k++] = b; ind[k++] = b + 1; ind[k++] = o + 1; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(ind, 1)); geo.computeVertexNormals();
  const N = geo.attributes.normal; for (let j = 0; j <= NY; j++) { const a = j * (NX + 1), b = a + NX; q.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, q.x, q.y, q.z); N.setXYZ(b, q.x, q.y, q.z); }      // que no se vea la costura

  const U = { uT: { value: 0 }, uRojo: { value: rojo }, uPoro: { value: mapas.poro }, uJugo: { value: mapas.jugo } };
  const mat = new THREE.MeshPhysicalMaterial({ map: mapas.color, normalMap: mapas.normal, normalScale: new THREE.Vector2(.9, .9), roughnessMap: mapas.orm, aoMap: mapas.orm, roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: .16, ior: 1.45, envMap: mapas.calor, envMapIntensity: 1 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vSale;').replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = ( modelMatrix * vec4( transformed, 1. ) ).xyz; vSale = normalize( mat3( modelMatrix ) * objectNormal );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uT; uniform vec3 uRojo; varying vec3 vMundo; varying vec3 vSale; float gDelgado, gMojado;
      uniform sampler2D uPoro, uJugo; vec3 gPoro, gJugo;`)
      .replace('#include <roughnessmap_fragment>', `vec4 orm = texture2D( roughnessMap, vRoughnessMapUv ); gDelgado = orm.b; gPoro = texture2D( uPoro, vMapUv * vec2( 11., 7.4 ) ).xyz;
      vec2 tuerce = ( gPoro.xy - .5 ) * .012; vec3 j1 = texture2D( uJugo, vMapUv * vec2( 5., 3.2 ) + tuerce + vec2( 0., uT * .035 ) ).xyz, j2 = texture2D( uJugo, vMapUv * vec2( 9., 6. ) + tuerce + vec2( .37, uT * .075 ) ).xyz;
      float deja = smoothstep( .78, .30, orm.g ); gJugo = vec3( ( j1.xy - .5 ) * 1.3 + ( j2.xy - .5 ) * .7, max( j1.z, j2.z * .8 ) ) * deja; gMojado = clamp( gJugo.z * 1.25, 0., 1. );
      float roughnessFactor = clamp( mix( orm.g + .42 * ( gPoro.z - .5 ), .13, gMojado * .8 ), .08, 1. ); diffuseColor.rgb *= ( .70 + .60 * gPoro.z ) * mix( .35, 1., orm.r ) * mix( 1., .80, gMojado );`)
      .replace('#include <normal_fragment_maps>', `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2. - 1.; mapN.xy *= normalScale; vec3 capa = mapN;
      mapN.xy += ( gPoro.xy - .5 ) * 1.5 * ( 1. - .75 * gMojado ) + gJugo.xy * .8; normal = normalize( tbn * normalize( mapN ) );
      capa.xy = capa.xy * .7 + ( gPoro.xy - .5 ) * .42 * ( 1. - gMojado ) + gJugo.xy * 1.15;`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normalize( tbn * normalize( capa ) );').replace('#include <clearcoat_normal_fragment_maps>', '')
      .replace('#include <clearcoat_pars_fragment>', '#include <clearcoat_pars_fragment>')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat = clamp( .20 + 1.2 * gMojado + .55 * ( 1. - orm.g ), 0., 1. ) ; material.clearcoatRoughness = mix( .30, .07, gMojado );`)
      // la luz que atraviesa lo fino, y el rojo de la resistencia por el lado que le toca
      .replace('#include <emissivemap_fragment>', `vec3 aRojo = uRojo - vMundo; float dR = length( aRojo ); aRojo /= dR; float ca = dot( vSale, aRojo ); vec3 calor = vec3( 1., .23, .04 ) * .050 / ( dR * dR + .02 );
      totalEmissiveRadiance += diffuseColor.rgb * calor * ( smoothstep( - .15, 1., ca ) * orm.r + gDelgado * .8 * smoothstep( - .75, .5, ca ) ); totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * vec3( 1., .42, .14 ) * gDelgado * .10;`);
  };
  const malla = new THREE.Mesh(geo, mat); malla.castShadow = malla.receiveShadow = true;

  // gotas: siguen el relieve hacia abajo, se frenan en los filetes y las que llegan a un borde caen
  const gota = new THREE.SphereGeometry(1, 20, 14); { const P = gota.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0) { const f = 1 - .32 * y * y; P.setXYZ(i, P.getX(i) * f, y * 1.15, P.getZ(i) * f); } } gota.computeVertexNormals(); }
  // de una gota de grasa se ve el brillo, el borde oscuro y la luz del asador, que la cruza y se le junta abajo: suma eso y solo tapa el borde
  const jugo = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: .05, ior: 1.6, envMap: mapas.calor, envMapIntensity: 1.1, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false });
  jugo.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `float frente = clamp( dot( normal, normalize( vViewPosition ) ), 0., 1. ), abajo = clamp( .25 - normal.y, 0., 1. ); totalEmissiveRadiance += vec3( 1., .50, .13 ) * ( .30 * abajo * abajo * frente + .02 );`)
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4( outgoingLight, .62 * pow( 1. - frente, 1.6 ) + .10 );'); };
  const GOTAS = 60, BURBUJAS = 70, gotas = new THREE.InstancedMesh(gota, jugo, GOTAS), burbujas = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), jugo, BURBUJAS); gotas.frustumCulled = burbujas.frustumCulled = false;
  const g = new THREE.Group(); g.add(malla, gotas, burbujas);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), arriba = new THREE.Vector3(0, 1, 0);
  const normal = (u, v) => { sitio(u + .003, v, 0, a); sitio(u - .003, v, 0, b); a.sub(b); sitio(u, v + .008, 0, c); sitio(u, v - .008, 0, b); c.sub(b); return a.cross(c).negate().normalize(); };

  // Gotas gordas: una cuelga, otra la alcanza por arriba, se juntan, la nueva pesa más, resbala y cae. [segundo en que se juntan, ángulo desde la cámara, altura]
  const PARES = [[1.7, .10, .60], [2.0, -.16, .545], [2.9, .17, .575], [3.2, -.05, .615], [3.7, -.2, .585], [4.2, .06, .55]], CADA = 5.2, gordas = new THREE.InstancedMesh(gota, jugo, PARES.length * 6); gordas.frustumCulled = false; g.add(gordas);
  function juntas(s, giro, haciaCamara) {
    const cero = M.clone().makeScale(0, 0, 0); let k = 0;
    PARES.forEach(([t0, da, v0], i) => { for (let vez = 0; vez < 3; vez++) {
      const junta = t0 + vez * CADA, t = s - junta, u = (haciaCamara + da + vez * 1.9 - giro(junta)) / TAU, r = .0017 + .0010 * azar(i * 3 + vez), ve = t > -2.4 && t < 2.2;
      const pon = (v, fuera, r, estira, baja) => { sitio(u, v, fuera, q); q.y -= baja; gordas.setMatrixAt(k++, M.compose(q, Q.identity(), e.set(r, r * estira, r))); };
      if (!ve) { gordas.setMatrixAt(k++, cero); gordas.setMatrixAt(k++, cero); continue; }
      const resbala = .055 * suave((t - .25) / 1.5) ** 1.5, tiembla = t > 0 ? .3 * Math.exp(-t * 5) * Math.cos(t * 26) : 0, suelta = Math.max(0, t - 1.6), pesa = suave(t / .16);
      pon(v0 - resbala, r * .35, r * mezcla(suave((t + 2.4) / 1.2), 1.3, pesa), 1.15 + tiembla + .35 * suave(t / 1.2), 1.6 * suelta * suelta);
      if (t < .1) pon(v0 + .004 + .05 * (1 - suave((t + 2) / 2)) , r * .3, r * .85 * suave((t + 2.3) * 3) * (1 - suave(t / .1)), 1.5, 0); else gordas.setMatrixAt(k++, cero);
    } });
    gordas.instanceMatrix.needsUpdate = true;
  }

  // la gota que se ve caer: engorda colgada de un filete hasta CAE y se suelta
  const CAE = 2.4, cae = new THREE.Mesh(gota, jugo); g.add(cae);
  function gotaGorda(s, giro, haciaCamara) {
    const u = (haciaCamara - giro(CAE)) / TAU + .012, v = .565, r = .0036 * suave((s - .9) / 1.4), t = s - CAE; cae.visible = s > .9 && t < .45; if (!cae.visible) return;
    sitio(u, v, r * .5, cae.position); cae.scale.set(r, r * (1 + .5 * suave((s - 1.9) / .5)), r); cae.position.y -= .006 * suave((s - 1.6) / .8);
    if (t > 0) { cae.position.y -= 1.6 * t * t; cae.position.applyAxisAngle(arriba, giro(CAE) - giro(s)); cae.scale.y *= 1 + t; }
  }

  function mueve(s) {
    U.uT.value = s;
    for (let i = 0; i < GOTAS; i++) {
      const vida = 5 + 7 * azar(i), f = s / vida + azar(i + 50), vez = Math.floor(f), t = f - vez, z = i * 3.7 + vez * 17.3, u = azar(z) + .004 * Math.sin(t * 9 + i), baja = .05 + .10 * azar(z + 2);
      const v = .08 + .88 * azar(z + 1) - baja * (t + .055 * Math.sin(t * 26 + i) * (1 - t)), r = (.0010 + .0017 * azar(z + 3) ** 2) * suave(t * 6) * suave((1 - t) * 8);
      sitio(u, tope(v, .01, .97), r * .25, q); const nn = normal(u, tope(v, .02, .97)); Q.setFromUnitVectors(arriba, c.copy(arriba).addScaledVector(nn, -arriba.dot(nn) * .85).normalize()); gotas.setMatrixAt(i, M.compose(q, Q, e.set(r, r * (1.2 + .8 * azar(z + 4)), r)));
    }
    for (let i = 0; i < BURBUJAS; i++) {
      const f = s / (.35 + .8 * azar(i + 9)) + azar(i), vez = Math.floor(f), t = f - vez, z = Math.floor(i / 5) * 5.1 + Math.floor(vez / 6) * 3.3, u = azar(z) + .012 * (azar(i * 2 + vez) - .5), v = .1 + .85 * azar(z + 1) + .012 * (azar(i * 3 + vez) - .5), r = (.0005 + .0013 * azar(i + vez * 7)) * Math.sqrt(t);
      sitio(u, v, -r * .2, q); burbujas.setMatrixAt(i, M.compose(q, Q.identity(), e.set(r, r, r)));
    }
    gotas.instanceMatrix.needsUpdate = burbujas.instanceMatrix.needsUpdate = true;
  }
  return { grupo: g, malla, mueve, juntas, gotaGorda, sitio, jugo, gota };
}
