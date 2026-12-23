// Lleva a nuestro motor los modelos de las otras animaciones para «supremo»: coche de choque (feria), coche de Fast & Furious, boxeador (ring) y dos titanes.
//   node animations/selecciones/tools/supremo_modelos.mjs [python]   →  assets/supremo-coches.pack, supremo-boxeador.pack, supremo-titan{A,B}.pack
// Abre la web con Vite, coge las mallas de Three.js tal cual, funde cada figura en una malla (el material va en el alfa del color, ver MAT) y empaqueta con pack.py.
import { createRequire } from 'node:module';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..'), { chromium } = createRequire(path.join(root, 'x.js'))('playwright');
const vite = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } }); await vite.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', (e) => console.log(e.message));
await p.goto(`http://127.0.0.1:${vite.httpServer.address().port}/`); await p.waitForTimeout(1500);
const datos = await p.evaluate(async () => {
  const kit = await import('/app/versus/kit.js'), T0 = await kit.loadThree(), T = T0.THREE || T0, out = {};
  // alfa del color: 255 pintura (la tiñe cada copia) · 200 mate · 150 metal · 100 cristal o barniz · 50 luz
  const alfa = (m, tinte) => (tinte ? 255 : m.type === 'MeshBasicMaterial' ? 50 : m.metalness > .6 ? 150 : m.transparent || m.clearcoat > .3 ? 100 : 200);
  const funde = (o3, { tinte = () => false, omite = () => false } = {}) => {
    const R = { position: [], normal: [], color: [], index: [] }; o3.updateMatrixWorld(true); const inv = o3.matrixWorld.clone().invert(), v = new T.Vector3();
    o3.traverse((m) => { if (!m.isMesh || !m.visible || omite(m)) return; const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, M = inv.clone().multiply(m.matrixWorld), NM = new T.Matrix3().getNormalMatrix(M), b0 = R.position.length / 3, t = tinte(m), a = alfa(m.material, t), c = m.material.color.clone(), k = Math.max(1, c.r, c.g, c.b);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); R.position.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); R.normal.push(v.x, v.y, v.z); R.color.push(...(t ? [255, 255, 255] : [c.r / k, c.g / k, c.b / k].map((x) => Math.round(255 * Math.sqrt(x)))), a); }
      const I = g.index ? Array.from(g.index.array) : [...Array(P.count).keys()], flip = M.determinant() < 0; for (let i = 0; i < I.length; i += 3) R.index.push(b0 + I[i], b0 + I[i + (flip ? 2 : 1)], b0 + I[i + (flip ? 1 : 2)]); });
    return R; };

  // coche de choque: se captura de la animación en marcha
  const vistas = new Set(), base = T.Object3D.prototype.updateMatrixWorld; T.Scene.prototype.updateMatrixWorld = function (f) { vistas.add(this); return base.call(this, f); };
  const Rt = await import('/app/versus/runtime.js'); if (!Object.keys(Rt.registry).length) await Rt.loadAnimations(); const eq = [0, 1].map((i) => ({ name: 'E' + i, bar: '#ff0000', color: '#ff0000', members: [{ name: 'A' + i }, { name: 'B' + i }] }));
  Rt.play(eq, () => {}, { anim: 'feria', win: false, all: eq, winIdx: 0 }); let coche = null;
  for (let i = 0; i < 200 && !coche; i++) { await new Promise((r) => setTimeout(r, 200)); for (const s of vistas) for (const c of s.children) if (c.type === 'Group' && c.children[0]?.type === 'Group' && c.children[0].children.some((m) => m.geometry?.type === 'LatheGeometry')) coche = c; }
  if (!coche) throw new Error('no aparece el coche de choque'); const chapa = coche.children[0].children[0].material; coche.position.set(0, 0, 0); coche.rotation.set(0, 0, 0); coche.scale.setScalar(1);
  out.choque = funde(coche, { tinte: (m) => m.material === chapa, omite: (m) => m.material.blending === T.AdditiveBlending });

  // Fast & Furious: carrocería, detalles y las cuatro ruedas
  const F = await import('/animations/furious/models.js'), K = F.carKit(T), pint = F.carPaint(T, 0xffffff), car = F.buildCar(T, K, pint); car.roof.visible = true;
  for (const [s, z] of [[-1, 1.48], [1, 1.48], [-1, -1.48], [1, -1.48]]) for (const [g, m] of [[K.tyreG, K.mats.tyre], [s > 0 ? K.rimG : K.rimL, K.mats.rim], [s > 0 ? K.discG : K.discL, K.mats.disc], [s > 0 ? K.caliperG : K.caliperL, K.mats.caliper]]) { const o = new T.Mesh(g, m); o.position.set(s * .92, .43, z); car.g.add(o); }
  const giro = new T.Group(); car.g.rotation.y = Math.PI; giro.add(car.g); out.veloz = funde(giro, { tinte: (m) => m.material === pint });      // aquí también mira hacia +Z

  // personas: el mismo esqueleto para boxeadores y titanes
  const B = await import('/animations/ring/boxer.js'), S = Math.sin, PO = B.POSE, mz = (a, b2, k) => B.mixPose(PO[a], PO[b2], k), sua = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const CL = { boxeador: { guardia: [1.2, true, (t) => mz('guard', 'crouch', .12 + .1 * S(t / 1.2 * 6.2832))], gancho: [1, false, (t) => (t < .3 ? mz('guard', 'swatA', sua(t / .3)) : t < .5 ? mz('swatA', 'swatB', sua((t - .3) / .14)) : mz('swatB', 'guard', sua((t - .62) / .38)))], gana: [.9, true, (t) => mz('win0', 'win1', .5 + .5 * S(t / .9 * 6.2832))] },
    titan: { asoma: [2.4, true, (t) => mz('limp', 'walkL', .3 + .3 * S(t / 2.4 * 6.2832))], ruge: [1.6, false, (t) => mz('limp', 'roar', sua(t / .5))], baila: [1, true, (t) => mz('win0', 'win1', .5 + .5 * S(t * 6.2832))], camina: [2, true, (t) => mz('walkL', 'walkR', .5 + .5 * S(t / 2 * 6.2832))] } };
  const figura = (kind, clips, col, cab = 1) => {
    const g = B.boxerGeometry(T, false, kind), b2 = B.makeBoxer(T, g, col.map(() => new T.MeshBasicMaterial()), null, null), n = g.attributes.position.count, C = g.attributes.color, m = new Uint8Array(n); g.groups.forEach((q) => { for (let i = q.start; i < q.start + q.count; i++) m[g.index.array[i]] = q.materialIndex; });
    const color = []; for (let i = 0; i < n; i++) { const c = new T.Color(col[m[i]]); color.push(...[c.r * C.getX(i), c.g * C.getY(i), c.b * C.getZ(i)].map((x) => Math.round(255 * Math.sqrt(Math.min(1, x)))), kind === 'boxer' && (m[i] === 1 || m[i] === 4) ? 255 : 200); }
    const H = b2.mesh.skeleton.bones, mat = () => { b2.root.updateMatrixWorld(true); return H.map((h) => { const e = h.matrixWorld.elements; return [0, 1, 2, 3].map((r) => [e[r], e[4 + r], e[8 + r], e[12 + r]]); }); }, bind = mat(), cl = {};
    for (const k in clips) { const [d, loop, f] = clips[k], nf = Math.round(d * 24); cl[k] = { world: [...Array(nf).keys()].map((i) => { b2.pose(f(i / 24)); return mat(); }), fps: 24, loop }; }
    return { mesh: { position: [...g.attributes.position.array], normal: [...g.attributes.normal.array], color, joints: [...g.attributes.skinIndex.array], weights: [...g.attributes.skinWeight.array], index: [...g.index.array] }, names: H.map((h) => h.name), bind, clips: cl }; };
  out.boxeador = figura('boxer', CL.boxeador, ['#d9a077', '#ffffff', '#15151a', '#eeeeee', '#ffffff']); const fg = B.faceGeometry(T), y0 = 1.725 - .008, z0 = .015, P = fg.attributes.position, nf = P.count;
  out.boxeador.cara = { position: [...Array(nf).keys()].flatMap((i) => [P.getX(i), P.getY(i) + y0, P.getZ(i) + z0]), normal: [...fg.attributes.normal.array], uv: [...Array(nf).keys()].flatMap((i) => [fg.attributes.uv.getX(i), 1 - fg.attributes.uv.getY(i)]), joints: [...Array(nf)].flatMap(() => [4, 0, 0, 0]), weights: [...Array(nf)].flatMap(() => [1, 0, 0, 0]), index: [...fg.index.array] };
  out.titanA = figura('titan0', CL.titan, ['#c98a6a', '#e8dcc0', '#2a1a10', '#c98a6a', '#c98a6a']); out.titanB = figura('titan1', CL.titan, ['#b9785a', '#e8dcc0', '#5a3a18', '#b9785a', '#b9785a']);
  return out;
});
await b.close(); await vite.close();
const dir = mkdtempSync(path.join(tmpdir(), 'supremo-')), json = path.join(dir, 'm.json'); writeFileSync(json, JSON.stringify(datos));
console.log(execFileSync(process.argv[2] || 'python3', ['-c', `
import sys, json, os, numpy as np
sys.path.insert(0, sys.argv[1]); from pack import write_pack
D = json.load(open(sys.argv[2])); O = os.path.join(sys.argv[1], '..', 'assets')
F = dict(position=3, normal=3, uv=2, color=4, joints=4, weights=4)
M = lambda m: {k: (np.array(v).reshape(-1, F[k]) if k in F else np.array(v)) for k, v in m.items()}
write_pack(O + '/supremo-coches.pack', dict(choque=M(D['choque']), veloz=M(D['veloz'])))
for k in ('boxeador', 'titanA', 'titanB'):
    d = D[k]; G = dict(cuerpo=M(d['mesh']))
    if 'cara' in d: G['cara'] = M(d['cara'])
    write_pack(O + '/supremo-%s.pack' % k, G, dict(names=d['names'], bind=np.array(d['bind'])), {n: dict(world=np.array(c['world']), fps=c['fps'], loop=c['loop']) for n, c in d['clips'].items()})
for f in ('coches', 'boxeador', 'titanA', 'titanB'): print(f, os.path.getsize(O + '/supremo-%s.pack' % f) // 1024, 'KB')
print({k: len((D[k].get('mesh') or D[k])['position']) // 3 for k in D})
`, here, json]).toString()); process.exit(0);
