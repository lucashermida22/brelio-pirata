// Escena 5 con three.js (WebGPU). El dibujo es el de mati.wgsl.js, el guion acto.js y el movimiento el clip «escena5» de assets/mati.glb.
//   const M = await crea({ canvas }); M.tam(ancho, alto, densidad); await M.cuadro(s)
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as A from './acto.js';
import { colores, lineal } from './paletas.js';
import * as W from './mati.wgsl.js';
import { creaAzotea } from './azotea.js';
const { uniform, uniformArray, attribute, positionGeometry, positionLocal, positionWorld, normalLocal, normalWorld, cameraPosition, uv, vec2, vec3, vec4, float, int, mix, step, texture, wgslFn, output, frontFacing, normalize, varying } = S;
const GLB = new URL('./assets/mati.glb', import.meta.url).href, CARA = new URL('../../selecciones/assets/mati3d-cara.webp', import.meta.url).href, FOTO = new URL('../../../media/mati/hero.jpg', import.meta.url).href;
const comun = S.wgsl(W.COMUN), fn = (c) => wgslFn(c, [comun]);
const imagen = async (u, srgb, recorta) => { const b = await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(recorta ? {} : {}) }, ...[]); let f = b; if (recorta) { f = new OffscreenCanvas(512, 512); const g = f.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, ...recorta, 0, 0, 512, 512); } const t = recorta ? new T.CanvasTexture(f) : new T.Texture(f); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };

export async function crea({ canvas, avisa = () => {}, fila = false }) {
  if (!navigator.gpu) throw new Error('este navegador no tiene WebGPU');
  const R = new T.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); await R.init(); R.toneMapping = T.NoToneMapping;
  avisa('Descargando a Mati…'); const [G, tCara, tFoto] = await Promise.all([new GLTFLoader().loadAsync(GLB), imagen(CARA), imagen(FOTO, true, [200, 8, 170, 170])]);
  const E = new T.Scene(), cam = new T.PerspectiveCamera(30, 16 / 9, .05, 900), U = { s: uniform(0), onda: uniform(new T.Vector4()), px: uniform(1 / 1080), asp: uniform(16 / 9), gr: uniform(.003), ojos: uniform(0), gafas: uniform(0), nace: uniform(0), poder: uniform(0), centro: uniform(new T.Vector2()), rayos: uniform(0), giro: uniform(0), lineas: uniform(0), ca: uniform(new T.Color()), cb: uniform(new T.Color()), sol: uniform(new T.Vector3(-.5, .75, .6).normalize()), destello: uniform(0) };
  E.add(G.scene); const mix_ = new T.AnimationMixer(G.scene), clip = T.AnimationClip.findByName(G.animations, fila ? 'fila' : 'escena5'), acc = mix_.clipAction(clip); acc.play();
  const mati = G.scene.getObjectByName('Mati'), stand = G.scene.getObjectByName('Stand'), nCarta = G.scene.getObjectByName('Carta'); stand.position.set(...A.ESTANTE.pos); stand.scale.setScalar(A.ESTANTE.talla);
  // foto o anime: dentro de la esfera, anime
  const anime = step(positionWorld.sub(U.onda.xyz).length(), U.onda.w), tono = (c) => c.mul(1.25).div(c.add(.55)), sale = (c) => vec4(mix(tono(output.rgb), c, anime), output.a);
  const F = Object.fromEntries([['cuerpo', W.CUERPO], ['ropa', W.ROPA], ['lentes', W.LENTES], ['careta', W.CARETA], ['nace', W.NACE], ['aura', W.AURA], ['cielo', W.CIELO.slice(0, W.CIELO.indexOf('fn matiLineas'))], ['lineas', W.CIELO.slice(W.CIELO.indexOf('fn matiLineas'))]].map(([k, c]) => [k, k === 'aura' ? wgslFn(c.slice(c.indexOf('fn matiAura')), [S.wgsl(c.slice(0, c.indexOf('fn matiAura'))), comun]) : fn(c)]));
  const plie = wgslFn('fn matiPliega(p: vec3f, d: vec4f) -> f32 { return mPliegue(p, d); }', [comun]);
  function viste(g, oro) {
    const pal = uniformArray(Array.from({ length: 21 }, () => new T.Vector4())), dobla = uniform(new T.Vector4()), Z = attribute('_zona', 'vec4'), z = int(Z.x.mul(255 / 16).add(.5)), li = pal.element(z).rgb, os = pal.element(z.add(10)).rgb, tin = pal.element(int(20)).rgb, or = pal.element(int(3)).rgb, inv = uniform(new T.Matrix4());
    const n = normalize(normalWorld), v = normalize(cameraPosition.sub(positionWorld)), nn = n, p = varying(positionGeometry), q = inv.mul(vec4(positionWorld, 1)).xyz, k = float(oro ? .3 : 0);
    // el Stand solo existe dibujado, y nace de abajo arriba
    const acaba = (m, c, venas = 0, a = 1) => { if (oro) { const x = F.nace(c, p, q, U.nace, U.s, float(venas)); m.outputNode = vec4(x.rgb, a); m.maskNode = x.a.greaterThan(.5); } else m.outputNode = sale(c); return m; };
    const lit = (o) => new T.MeshStandardNodeMaterial({ vertexColors: true, ...o }), inflado = (o, gr, mas = vec3(0)) => { const m = new T.MeshBasicNodeMaterial({ side: T.BackSide }); m.positionNode = positionLocal.add(normalLocal.mul(gr)).add(mas); const c = tin; if (oro) { const x = F.nace(c, p, q, U.nace, U.s, float(0)); m.outputNode = vec4(x.rgb, 1); m.maskNode = x.a.greaterThan(.5); } else { m.outputNode = vec4(c, 1); m.maskNode = anime.greaterThan(.5); } const t = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, m) : new T.Mesh(o.geometry, m); if (o.isSkinnedMesh) t.bind(o.skeleton, o.bindMatrix); t.frustumCulled = false; (o.isSkinnedMesh ? o.parent : o).add(t); return t; };
    const L = []; g.traverse((o) => { if (o.isMesh) L.push(o); }); const gr = Z.w.mul(1.275).mul(U.gr).div(oro ? A.ESTANTE.talla : 1);
    for (const o of L) {
      const de = o.material.name, r = o.material.roughness, me = o.material.metalness; o.frustumCulled = false;
      if (de === 'piel' || de === 'pelo' || de === 'metal') { const u = uv(); o.material = acaba(lit({ side: T.DoubleSide, roughness: r, metalness: me }), F.cuerpo(z, u, Z, p, nn, v, U.sol, li, os, tin, or, texture(tCara, u), oro ? float(1) : U.ojos, float(1), k), de === 'piel' ? 1 : 0); inflado(o, gr); }
      else if (de === 'ropa') { const m = lit({ side: T.DoubleSide, roughness: r }), f = plie(positionGeometry, dobla).mul(step(1, uv(1).x)).mul(step(uv(1).x, 1.9)); m.positionNode = positionLocal.add(normalLocal.mul(f)); o.material = acaba(m, F.ropa(z, uv(), uv(1), Z, p, positionWorld, nn, v, U.sol, li, os, tin, or, dobla, frontFacing.not(), float(1), k)); inflado(o, gr.add(f)); }
      else if (de === 'lentes') { const c = F.lentes(uv(), li, os, oro ? float(.6) : U.gafas), m = new T.MeshBasicNodeMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false }); if (oro) acaba(m, c.rgb, 0, .6); else m.outputNode = c; o.material = m; o.renderOrder = 2; }
      else if (de === 'careta') { const m = lit({ side: T.DoubleSide, roughness: r, vertexColors: false }), c = F.careta(Z.x, p, texture(tFoto, uv()).rgb), marco = step(.6, Z.x).mul(step(Z.x, .7)); m.colorNode = c; m.outputNode = sale(c.mul(1.05)); o.material = m; if (!oro) inflado(o, U.gr.mul(.8).mul(step(.25, Z.x)).mul(marco.mul(.8).add(1)), vec3(0, 0, -.004).mul(marco)); }
      else if (de === 'corona') { o.material = acaba(new T.MeshBasicNodeMaterial({ side: T.DoubleSide }), F.cuerpo(int(3), vec2(-1, 0), vec4(0, 1, 0, 1), p, nn, v, U.sol, or, pal.element(int(13)).rgb, tin, or, vec4(0), float(0), float(0), float(.4))); inflado(o, U.gr.mul(.8).div(A.ESTANTE.talla)); }
    }
    const h = Object.fromEntries(['Pelvis', 'L Thigh', 'R Thigh', 'L Calf', 'R Calf'].map((b) => [b, g.getObjectByName(T.PropertyBinding.sanitizeNodeName(`${g.name} ${b}`))])), q0 = Object.fromEntries(Object.entries(h).map(([b, x]) => [b, x.quaternion.clone()]));
    const giro = (b) => h[b].quaternion.angleTo(q0[b]), tope = (a, d, e) => Math.min(1, Math.max(0, (a - d) / (e - d)));
    // aura: una tarjeta detrás, siempre de cara a la cámara
    const ma = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }), ca = F.aura(vec2(uv().x, uv().y.oneMinus()), U.s, oro ? U.nace.mul(.95) : U.poder, float(oro ? 1 : 0)); ma.outputNode = ca; const au = new T.Mesh(new T.PlaneGeometry(3.5, 3.9).translate(0, 1.8, 0), ma); au.renderOrder = oro ? -2 : -1; au.frustumCulled = false; E.add(au);
    return { g, pon(a, b, x) { const c = colores(a, b, x); pal.array.forEach((w, i) => w.set(c[i * 4], c[i * 4 + 1], c[i * 4 + 2], 1)); }, sigue(on) { dobla.value.set(tope(giro('L Calf'), .12, 1.5), tope(giro('R Calf'), .12, 1.5), tope(giro('L Thigh'), .15, 1.4), tope(giro('R Thigh'), .15, 1.4)); inv.value.copy(g.matrixWorld).invert(); const e = g.scale.x, f = new T.Vector3(cam.position.x - g.position.x, 0, cam.position.z - g.position.z).normalize(); au.visible = on; au.scale.setScalar(e); au.position.copy(g.position).addScaledVector(f, -e * .75); au.position.y -= .06 * e; au.rotation.y = Math.atan2(f.x, f.z); } };
  }
  const MA = viste(mati, false), ST = viste(stand, true); ST.pon('oro');

  // la carta: de momento, una lámina dorada lisa; la buena es la del hilo del tráiler y cuelga del mismo nodo
  const mC = new T.MeshStandardNodeMaterial({ color: 0xffc44d, metalness: 1, roughness: .28, emissive: 0x9a5a10, emissiveIntensity: .8, side: T.DoubleSide }), dC = varying(positionGeometry), n0 = normalize(normalWorld), bC = step(.5, dC.x.abs().div(A.CARTA.ancho / 2).max(dC.y.abs().div(A.CARTA.alto / 2)).sub(.86).mul(1e3)), reC = S.dot(S.reflect(normalize(positionWorld.sub(cameraPosition)), n0), U.sol), oroC = mix(mix(vec3(.85, .38, .04), vec3(1.05, .68, .10), step(-.2, reC)), vec3(1.2, 1.1, .75), step(.72, S.fract(dC.x.add(dC.y).mul(5).add(U.s.mul(.5))).mul(step(.0, reC.add(.6)))));
  mC.outputNode = sale(mix(oroC, vec3(.55, .16, .02), bC.mul(step(.93, dC.x.abs().div(A.CARTA.ancho / 2).max(dC.y.abs().div(A.CARTA.alto / 2))).oneMinus()))); const carta = new T.Group(), hoja = new T.Mesh(new T.BoxGeometry(A.CARTA.ancho, A.CARTA.alto, A.CARTA.grueso), mC); carta.add(hoja); nCarta.add(carta);
  const mB = new T.MeshBasicNodeMaterial({ side: T.BackSide }); mB.outputNode = vec4(.03, .008, .0, 1); mB.maskNode = anime.greaterThan(.5); mB.positionNode = positionLocal.add(S.sign(positionLocal).mul(U.gr.mul(.8))); hoja.add(new T.Mesh(hoja.geometry, mB));
  const rotos = new T.Group(); { const nx = 5, ny = 7, P = (i, j) => { const b = i === 0 || i === nx || j === 0 || j === ny ? 0 : .7; return new T.Vector2(((i + b * (A.azar(i * 9 + j) - .5)) / nx - .5) * A.CARTA.ancho, ((j + b * (A.azar(i * 5 + j * 13 + 3) - .5)) / ny - .5) * A.CARTA.alto); }; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const t of [[P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]]) { const c = t.reduce((a, p) => [a[0] + p.x / 3, a[1] + p.y / 3], [0, 0]), g = new T.ShapeGeometry(new T.Shape(t.map((p) => new T.Vector2(p.x - c[0], p.y - c[1])))), m = new T.Mesh(g, mC); m.userData.c = c; m.frustumCulled = false; rotos.add(m); } } nCarta.add(rotos);

  // cielo dibujado, a pantalla completa y detrás de todo; y las rayas de velocidad, delante
  const enPantalla = () => S.screenUV.sub(.5).mul(vec2(U.asp, -1)), dd = enPantalla().sub(U.centro), pleno = (orden, m) => { m.vertexNode = vec4(positionGeometry.xy.mul(2), orden < 0 ? 1 : 0, 1); const q = new T.Mesh(new T.PlaneGeometry(1, 1), m); q.frustumCulled = false; q.renderOrder = orden; E.add(q); return q; };
  const mCi = new T.MeshBasicNodeMaterial({ depthWrite: false, depthTest: false }), rad = U.onda.w, dirS = normalize(S.cameraWorldMatrix.mul(vec4(S.cameraProjectionMatrixInverse.mul(vec4(S.screenUV.mul(vec2(2, -2)).add(vec2(-1, 1)), 1, 1)).xyz, 0)).xyz), esAnime = step(60, rad), noche = mix(vec3(.030, .014, .055), vec3(.004, .005, .012), S.smoothstep(-.05, .45, dirS.y));
  const cieC = F.cielo(dd, U.ca, U.cb, U.rayos, U.giro, U.lineas, U.s, U.px); mCi.outputNode = vec4(mix(noche, cieC, esAnime), 1); pleno(-10, mCi);
  const mL = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false }), li = F.lineas(dd, U.lineas, U.s); mL.outputNode = vec4(mix(li.rgb, vec3(1, .96, .84), U.destello.max(li.a.oneMinus().mul(step(.001, U.destello))).min(1)), S.max(li.a, U.destello)); const raya = pleno(20, mL);

  const AZ = creaAzotea({ T, S, U, anime, tono }); if (!fila) E.add(AZ.grupo);
  const lu = new T.DirectionalLight(0xb9a4ff, 2.2); lu.position.set(-5, 7, 6); const lu2 = new T.DirectionalLight(0xff4fb0, 2.4); lu2.position.set(6, 3, -5); E.add(lu, lu2, new T.HemisphereLight(0x5a5fa8, 0x140a20, 1.1)); const luC = new T.PointLight(0xffb040, 3, 6); nCarta.add(luC);
  // la imagen se pinta siempre aparte: cambiar de destino a mitad obliga a preparar otra vez todos los materiales, y se nota. Al final se rompe con la carta y se enseña a trozos. Detrás irá la escena siguiente; aquí, negro
  const RT = new T.RenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), v2 = new T.Vector2(), mR = new T.NodeMaterial(); U.rotura = uniform(0);
  { const r = wgslFn(W.ROTURA.slice(W.ROTURA.indexOf('fn matiRotura')), [S.wgsl(W.ROTURA.slice(0, W.ROTURA.indexOf('fn matiRotura'))), comun])(S.screenUV, U.asp, vec2(.42, .36), U.rotura).toVar(); mR.fragmentNode = vec4(mix(texture(RT.texture, r.xy).level(0).rgb, vec3(1, .97, .86), r.z).mul(r.w), 1); }
  const romper = new T.QuadMesh(mR);
  const v3 = new T.Vector3(), up = new T.Vector3(); let an = 0, al = 0, de = 0;
  if (fila) U.onda.value.set(0, 0, 0, 1e4);
  return {
    R, E, cam, U,
    tam(w, h, d) { if (w === an && h === al && d === de) return; an = w; al = h; de = d; R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w / h; U.asp.value = w / h; U.px.value = 1 / (h * d); },
    async cuadro(s) {
      s = fila ? s % clip.duration : Math.min(s, A.DURA); acc.time = Math.min(s, clip.duration - 1e-5); mix_.update(0);
      const c = fila ? { pos: [.4, 1.25, 5.2], target: [0, 1.02, 0], fov: 26, giro: 0 } : A.camara(s); cam.fov = A.abre(c.fov, cam.aspect); cam.position.set(...c.pos); up.set(Math.sin(c.giro), Math.cos(c.giro), 0); cam.up.copy(up); cam.lookAt(...c.target); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); G.scene.updateMatrixWorld(true);
      U.s.value = s; if (!fila) { const o = A.onda(s); U.onda.value.set(...o.centro, o.radio); } const p = fila ? ['normal', 'normal', 0] : A.paleta(s); MA.pon(...p); const ci = fila ? A.cielo(9) : A.cielo(s); U.ca.value.setRGB(...lineal(ci.a)); U.cb.value.setRGB(...lineal(ci.b)); U.rayos.value = ci.rayos; U.giro.value = ci.giro; U.lineas.value = fila ? 0 : ci.lineas;
      v3.set(...ci.centro).project(cam); U.centro.value.set(v3.x / 2 * cam.aspect, v3.y / 2); U.ojos.value = fila ? 0 : A.ojos(s); U.gafas.value = fila ? 0 : A.gafas(s); U.poder.value = fila ? 0 : A.poder(s); U.nace.value = fila ? 0 : A.nace(s); U.destello.value = fila ? 0 : A.destello(s); raya.visible = U.lineas.value > .002 || U.destello.value > .002;
      const cerca = cam.position.distanceTo(v3.set(0, 1.2, 0)); U.gr.value = Math.min(.02, Math.max(.0008, cerca * Math.tan(cam.fov * Math.PI / 360) * .0030));
      MA.sigue(U.poder.value > .01); stand.visible = U.nace.value > 0; ST.sigue(stand.visible); AZ.pon(s, ci); AZ.grupo.visible = ci.tapa < 1;
      const roto = !fila && s >= A.MARCA.rompe; carta.visible = !roto && !fila; rotos.visible = roto; luC.visible = !fila; if (roto) rotos.children.forEach((m, i) => { const o = A.trozo(i, m.userData.c, s); m.position.set(...o.pos); m.rotation.set(...o.giro); });
      R.getDrawingBufferSize(v2); RT.setSize(v2.x, v2.y); U.rotura.value = fila ? 0 : A.rotura(s); R.setRenderTarget(RT); R.render(E, cam); R.setRenderTarget(null); romper.render(R);
    },
  };
}
