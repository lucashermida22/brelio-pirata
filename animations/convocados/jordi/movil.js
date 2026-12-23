// El móvil que suena entre la cebolla, de cerca: el fondo es la placa bandeja.webp; el móvil y la cebolla que cae se pintan encima.
import * as THREE from 'three';
import { pintaIcono } from '../llamada/icono.js';

const RAD = Math.PI / 180, TAL = { pos: [.735, 1.205, 1.40], mira: [.77, 1.0, .85], fov: 22 }, MOVIL = { pos: [.77, 1.012, .85], alza: 32, giro: 9, medida: [.154, .0085, .073] };      // iguales en tools/puesto.py
const azar = (n) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); }, suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

function pantalla(encendida) {
  const W = 1024, H = 485, l = new OffscreenCanvas(W, H), c = l.getContext('2d'), f = c.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#1b2238'); f.addColorStop(1, '#0a0d18'); c.fillStyle = '#020203'; c.fillRect(0, 0, W, H);
  if (encendida) {
    c.beginPath(); c.roundRect(14, 14, W - 28, H - 28, 46); c.fillStyle = f; c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffc94d'; c.font = '800 150px system-ui, sans-serif'; c.fillText('ARENITA', W / 2 + 85, 165); pintaIcono(c, W / 2 - c.measureText('ARENITA').width / 2 - 25, 160, 72, '#ffc94d', '#0f1424'); c.fillStyle = '#e8ebf5'; c.font = '500 54px system-ui, sans-serif'; c.fillText('7 llamadas perdidas', W / 2, 282);
    for (const [x, k, g] of [[W / 2 - 190, '#e5484d', 135], [W / 2 + 190, '#30a46c', 0]]) { c.beginPath(); c.arc(x, 388, 46, 0, 7); c.fillStyle = k; c.fill(); c.save(); c.translate(x, 388); c.rotate(g * RAD); c.strokeStyle = '#fff'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(9, -9, 25, 1.75, 2.95 + .6); c.stroke(); c.restore(); }
  }
  const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** desde y hasta: segundos en que cae la cebolla */
export function creaMovil({ fondo, entorno, desde, hasta }) {
  const E = new THREE.Scene(), C = new THREE.PerspectiveCamera(TAL.fov, 1, .05, 10); C.position.set(...TAL.pos); C.lookAt(new THREE.Vector3(...TAL.mira)); C.updateMatrixWorld(); E.environment = entorno; E.environmentIntensity = 1.1;
  const alto = 2 * 3 * Math.tan(TAL.fov * RAD / 2), placa = new THREE.Mesh(new THREE.PlaneGeometry(alto * 16 / 9, alto), new THREE.MeshBasicMaterial({ map: fondo, toneMapped: false, depthWrite: false, depthTest: false })); placa.position.z = -3; placa.renderOrder = -1; C.add(placa); E.add(C);
  const l = new THREE.SpotLight('#ffc890', 5, 0, .8, .8, 2); l.position.set(.35, 2.1, 1.5); l.target.position.set(...MOVIL.pos); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .5; l.shadow.camera.far = 2; l.shadow.bias = -.0004; E.add(l, l.target);

  const movil = new THREE.Group(), [w, g, h] = MOVIL.medida; movil.rotation.set(MOVIL.alza * RAD, MOVIL.giro * RAD, 0, 'YXZ'); E.add(movil);
  const forma = new THREE.Shape(), r = .0095, a = w / 2, b = h / 2; forma.moveTo(-a + r, -b).lineTo(a - r, -b).absarc(a - r, -b + r, r, -Math.PI / 2, 0).lineTo(a, b - r).absarc(a - r, b - r, r, 0, Math.PI / 2).lineTo(-a + r, b).absarc(-a + r, b - r, r, Math.PI / 2, Math.PI).lineTo(-a, -b + r).absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  const cuerpo = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: g - .002, bevelSize: .001, bevelThickness: .001, bevelSegments: 3, curveSegments: 10 }), new THREE.MeshStandardMaterial({ color: '#1a1b1e', metalness: .9, roughness: .32 })); cuerpo.rotation.x = -Math.PI / 2; cuerpo.position.y = -g / 2 + .001; cuerpo.castShadow = cuerpo.receiveShadow = true;
  const luces = [pantalla(false), pantalla(true)], cristal = new THREE.Mesh(new THREE.PlaneGeometry(w - .005, h - .005), new THREE.MeshPhysicalMaterial({ color: '#000', roughness: .12, clearcoat: 1, clearcoatRoughness: .03, emissive: '#fff', emissiveMap: luces[0], emissiveIntensity: 1 })); cristal.rotation.x = -Math.PI / 2; cristal.position.y = g / 2 + .0003; cristal.receiveShadow = true;
  movil.add(cuerpo, cristal); const brillo = new THREE.PointLight('#8fa4e0', 0, .4, 2); brillo.position.y = .05; movil.add(brillo);

  // tiras de cebolla: unas ya encima de los cantos, y las que caen
  const tira = new THREE.PlaneGeometry(.046, .0042, 14, 2); { const P = tira.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setXYZ(i, Math.sin(x * 34) / 34, (1 - Math.cos(x * 34)) / 60 + y * y * 90, y); } tira.computeVertexNormals(); }
  const QUIETAS = 30, CAEN = 640, cebolla = new THREE.InstancedMesh(tira, new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .34, side: THREE.DoubleSide, clearcoat: .5, clearcoatRoughness: .25, emissive: '#6a4a2a', emissiveIntensity: .06 }), QUIETAS + CAEN); cebolla.castShadow = cebolla.receiveShadow = true; cebolla.frustumCulled = false; E.add(cebolla);
  const M = new THREE.Matrix4(), q = new THREE.Vector3(), p = new THREE.Vector3(), Q = new THREE.Quaternion(), e = new THREE.Euler(), k = new THREE.Vector3(), color = new THREE.Color();
  for (let i = 0; i < QUIETAS + CAEN; i++) cebolla.setColorAt(i, color.set(azar(i + 7) < .13 ? '#d2b0a8' : '#e6d2ae').multiplyScalar(.75 + .3 * azar(i * 3)));
  // dónde queda cada una, en el plano del móvil
  const reposa = (i) => { if (i < QUIETAS) { const lado = i % 3; return p.set(lado === 0 ? (azar(i) - .5) * w : (lado === 1 ? 1 : -1) * (w / 2 + .004), .004 + .004 * azar(i + 3), lado === 0 ? h / 2 + .003 : (azar(i + 1) - .5) * h); } const u = azar(i) - .5, v = azar(i + 500) - .5; return p.set(u * w * 1.35, .006 + .020 * (i - QUIETAS) / CAEN * (1.2 - 2 * (u * u + v * v)), v * h * 1.5); };

  function pinta(R, s, ancho) {
    C.aspect = ancho; C.updateProjectionMatrix();
    const t = s - 12.4, vibra = t > 0 && s < 15.6 && t % 1.5 < .85 ? 1 : 0, tapa = suave((s - desde - .3) / (hasta - desde)); movil.position.set(MOVIL.pos[0] + vibra * .0007 * Math.sin(s * 290), MOVIL.pos[1] + vibra * .0004 * Math.sin(s * 410), MOVIL.pos[2]); movil.rotation.z = vibra * .006 * Math.sin(s * 250);
    const on = s >= 12 && s < hasta + .2; cristal.material.emissiveMap = luces[on ? 1 : 0]; cristal.material.emissiveIntensity = on ? 2.2 : 1; brillo.intensity = on ? .02 * (1 - .8 * tapa) : 0; movil.updateMatrixWorld();
    for (let i = 0; i < QUIETAS + CAEN; i++) {
      reposa(i); q.copy(p).applyMatrix4(movil.matrixWorld); e.set((azar(i + 40) - .5) * .8, azar(i + 80) * 6.28, (azar(i + 120) - .5) * .5, 'YXZ'); let n = 1;
      if (i >= QUIETAS) { const llega = desde + .25 + (hasta - desde - .35) * (.55 * (i - QUIETAS) / CAEN + .45 * azar(Math.floor((i - QUIETAS) / 40) + 9) * .6), d = llega - s; if (d > .32) n = 0; else if (d > 0) { q.y += 1.2 * d + 4.9 * d * d; q.x -= d * .12; e.x += d * 14 * (azar(i) - .5); e.z += d * 11; } else { const b = -d; q.y += .004 * Math.exp(-b * 14) * Math.abs(Math.sin(b * 40)); } }
      const L = n * (.65 + .6 * azar(i + 200)); cebolla.setMatrixAt(i, M.compose(q, Q.setFromEuler(e).premultiply(movil.quaternion), k.set(L, L, n)));
    }
    cebolla.instanceMatrix.needsUpdate = true; R.shadowMap.autoUpdate = true; R.clear(); R.render(E, C);
  }
  return { pinta };
}
